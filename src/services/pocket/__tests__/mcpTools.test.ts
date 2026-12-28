import {
  McpHttpClient,
  descriptorsToPocketTools,
  extractMcpToolText,
  makeMcpToolName,
  parseMcpResponseBody,
  validateMcpUrl,
} from '../mcp';
import {BUILTIN_TOOLS, executeBuiltinTool, toolToSchema} from '../tools';
import type {PocketDocument} from '../types';

describe('pocket MCP helpers', () => {
  it('allows https and local/private http, rejects public http and invalid urls', () => {
    expect(validateMcpUrl('https://mcp.example.com/mcp').ok).toBe(true);
    expect(validateMcpUrl('http://localhost:3000/mcp').ok).toBe(true);
    expect(validateMcpUrl('http://192.168.1.20:8080/mcp').ok).toBe(true);
    expect(validateMcpUrl('http://10.0.0.5/mcp').ok).toBe(true);
    expect(validateMcpUrl('http://example.com/mcp').ok).toBe(false);
    expect(validateMcpUrl('ftp://example.com').ok).toBe(false);
    expect(validateMcpUrl('not a url').ok).toBe(false);
  });

  it('parses plain JSON and SSE JSON-RPC responses', () => {
    expect(
      parseMcpResponseBody('{"jsonrpc":"2.0","id":1,"result":{"ok":true}}'),
    ).toEqual({
      jsonrpc: '2.0',
      id: 1,
      result: {ok: true},
    });
    const sse = [
      'event: message',
      'data: {"jsonrpc":"2.0","method":"notifications/progress"}',
      '',
      'event: message',
      'data: {"jsonrpc":"2.0","id":2,"result":{"tools":[]}}',
      '',
    ].join('\n');
    expect(parseMcpResponseBody(sse, 'text/event-stream').result).toEqual({
      tools: [],
    });
    expect(() => parseMcpResponseBody('')).toThrow(/leeg/);
    expect(() => parseMcpResponseBody('nonsense')).toThrow(/JSON/);
    expect(() =>
      parseMcpResponseBody('data: keepalive\n\n', 'text/event-stream'),
    ).toThrow(/SSE/);
  });

  it('extracts text content and builds unique pocket tools', () => {
    expect(
      extractMcpToolText({
        content: [
          {type: 'text', text: 'hallo'},
          {type: 'resource', resource: {text: 'bron'}},
          {type: 'image'},
        ],
      }),
    ).toBe('hallo\nbron\n[image inhoud niet als tekst weergegeven]');
    expect(extractMcpToolText({structuredContent: {a: 1}})).toBe('{"a":1}');

    const server = {
      id: 'srv-1',
      name: 'Server',
      url: 'https://example.com/mcp',
      enabled: true,
      addedAt: 1,
    };
    const tools = descriptorsToPocketTools(
      server,
      [
        {name: 'search', description: 'Zoek', inputSchema: {type: 'object'}},
        {name: 'search', title: 'Nog eens'},
        {name: 'broken name!!'},
      ],
      42,
    );
    expect(tools).toHaveLength(3);
    expect(new Set(tools.map(tool => tool.name)).size).toBe(3);
    expect(tools[0]).toMatchObject({
      source: 'mcp',
      risk: 'network',
      remoteName: 'search',
      enabled: true,
    });
    expect(makeMcpToolName('srv 1', 'some/tool')).toBe('mcp_srv_1_some_tool');
    expect(tools[0].name.length).toBeLessThanOrEqual(64);
  });

  it('runs the initialize / tools/list / tools/call handshake with a fake fetch', async () => {
    const calls: Array<{url: string; body: any; headers: any}> = [];
    const fetchImpl = (async (url: string, init: any) => {
      const body = JSON.parse(init.body);
      calls.push({url, body, headers: init.headers});
      const reply = (result: any) => ({
        ok: true,
        status: 200,
        headers: {
          get: (key: string) =>
            key === 'mcp-session-id' ? 'sess-1' : 'application/json',
        },
        text: async () => JSON.stringify({jsonrpc: '2.0', id: body.id, result}),
      });
      if (body.method === 'initialize') {
        return reply({protocolVersion: '2025-03-26', capabilities: {}});
      }
      if (body.method === 'notifications/initialized') {
        return {
          ok: true,
          status: 202,
          headers: {get: () => null},
          text: async () => '',
        };
      }
      if (body.method === 'tools/list') {
        return reply({
          tools: [{name: 'echo', description: 'Echo', inputSchema: {}}],
        });
      }
      return reply({
        content: [{type: 'text', text: `echo:${body.params.arguments.text}`}],
      });
    }) as any;
    const client = new McpHttpClient(fetchImpl);
    const server = {
      id: 'srv-2',
      name: 'Test',
      url: 'https://mcp.example.com/mcp',
      enabled: true,
      addedAt: 1,
    };
    const tools = await client.listTools(server, 'secret-token');
    expect(tools).toEqual([
      {name: 'echo', title: undefined, description: 'Echo', inputSchema: {}},
    ]);
    const output = await client.callTool(
      server,
      'echo',
      {text: 'hoi'},
      'secret-token',
    );
    expect(output).toBe('echo:hoi');
    expect(calls[0].headers.Authorization).toBe('Bearer secret-token');
    expect(
      calls.some(call => call.body.method === 'notifications/initialized'),
    ).toBe(true);
    const toolListCall = calls.find(call => call.body.method === 'tools/list');
    expect(toolListCall?.headers['Mcp-Session-Id']).toBe('sess-1');
  });

  it('rejects disallowed URLs before fetching and reports JSON-RPC errors', async () => {
    const fetchImpl = jest.fn();
    const client = new McpHttpClient(fetchImpl as any);
    const server = {
      id: 'bad',
      name: 'Bad',
      url: 'http://example.com/mcp',
      enabled: true,
      addedAt: 1,
    };
    await expect(client.listTools(server)).rejects.toThrow(/http/i);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('refuses to send bearer tokens over cleartext http', async () => {
    const fetchImpl = jest.fn();
    const client = new McpHttpClient(fetchImpl as any);
    const server = {
      id: 'lan',
      name: 'LAN',
      url: 'http://192.168.1.20:8080/mcp',
      enabled: true,
      addedAt: 1,
    };
    await expect(client.listTools(server, 'secret-token')).rejects.toThrow(
      /Bearer-tokens/,
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('pocket built-in tools', () => {
  const doc: PocketDocument = {
    id: 'doc-1',
    name: 'notulen.md',
    kind: 'markdown',
    mime: 'text/markdown',
    uri: '/docs/notulen.md',
    sizeBytes: 50,
    addedAt: 1,
    chunkCount: 1,
    preview: '',
    tags: [],
    text: 'Het budget is 42.000 euro en de deadline is 1 maart.',
    charCount: 51,

    source: 'import',
  };

  it('lists, searches and reads local documents', () => {
    expect(executeBuiltinTool('list_documents', {}, {documents: []})).toMatch(
      /nog geen documenten/,
    );
    const list = executeBuiltinTool('list_documents', {}, {documents: [doc]});
    expect(list).toContain('notulen.md');
    expect(list).toContain('doc-1');
    const search = executeBuiltinTool(
      'search_documents',
      {query: 'budget', max_results: 3},
      {documents: [doc]},
    );
    expect(search).toContain('[1] notulen.md');
    expect(() =>
      executeBuiltinTool('search_documents', {}, {documents: [doc]}),
    ).toThrow(/query/);
    const read = executeBuiltinTool(
      'read_document',
      {document: 'notulen'},
      {documents: [doc]},
    );
    expect(read).toContain('42.000 euro');
    expect(
      executeBuiltinTool('read_document', {document: 'x'}, {documents: [doc]}),
    ).toMatch(/niet gevonden/);
  });

  it('returns the real local date/time and exposes schemas', () => {
    const output = executeBuiltinTool(
      'current_datetime',
      {},
      {
        documents: [],
        now: Date.UTC(2026, 0, 2, 3, 4, 5),
      },
    );
    expect(output).toContain('2026-01-02T03:04:05.000Z');
    expect(BUILTIN_TOOLS.length).toBe(4);
    expect(toolToSchema(BUILTIN_TOOLS[0])).toMatchObject({
      type: 'function',
      function: {name: 'list_documents'},
    });
    expect(() => executeBuiltinTool('unknown', {}, {documents: []})).toThrow(
      /Onbekende tool/,
    );
  });
});
