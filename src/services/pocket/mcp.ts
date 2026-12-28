import type {McpServerConfig, PocketTool} from './types';

/**
 * Optional Model Context Protocol (MCP) client over Streamable HTTP.
 *
 * iOS and Android apps are not good hosts for a long-running local MCP server:
 * the OS suspends background sockets and inbound listening ports are blocked
 * or short-lived. POCKET AI therefore acts as an MCP *client*. Built-in local
 * tools work offline; an MCP server is an opt-in extension the user configures.
 */

export const MCP_PROTOCOL_VERSION = '2025-03-26';

export interface McpToolDescriptor {
  name: string;
  title?: string;
  description?: string;
  inputSchema?: Record<string, any>;
}

export class McpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'McpError';
  }
}

/** Normalise a name for OpenAI-style function calling. */
export function toFunctionName(value: string, maxLength = 48): string {
  const clean = value
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maxLength);
  return clean || 'tool';
}

export function makeMcpToolName(serverId: string, remoteName: string): string {
  return `mcp_${toFunctionName(serverId, 12)}_${toFunctionName(remoteName, 40)}`.slice(
    0,
    64,
  );
}

/**
 * Only HTTPS endpoints are accepted, plus HTTP on loopback/private LAN
 * addresses for self-hosted servers on the same network.
 */
export function validateMcpUrl(rawUrl: string): {ok: boolean; reason?: string} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return {ok: false, reason: 'Voer een geldige URL in.'};
  }
  if (parsed.protocol === 'https:') {
    return {ok: true};
  }
  if (parsed.protocol !== 'http:') {
    return {
      ok: false,
      reason:
        'Alleen https:// (of http:// op je eigen netwerk) wordt ondersteund.',
    };
  }
  const host = parsed.hostname.toLowerCase();
  const isLoopback =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]';
  const isPrivateLan =
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^169\.254\./.test(host);
  if (isLoopback || isPrivateLan) {
    return {ok: true};
  }
  return {
    ok: false,
    reason:
      'Onversleutelde http is alleen toegestaan voor localhost of een privé-netwerkadres. Gebruik https voor externe servers.',
  };
}

/** Parse a JSON-RPC response from either JSON or an SSE body. */
export function parseMcpResponseBody(body: string, contentType = ''): any {
  const trimmed = body.trim();
  if (!trimmed) {
    throw new McpError('De MCP-server gaf een leeg antwoord.');
  }
  if (
    !contentType.toLowerCase().includes('text/event-stream') &&
    !trimmed.startsWith('data:') &&
    !trimmed.startsWith('event:')
  ) {
    try {
      return JSON.parse(trimmed);
    } catch {
      throw new McpError(
        'Het antwoord van de MCP-server is geen geldige JSON.',
      );
    }
  }

  // SSE: collect `data:` payloads per event (blank-line separated) and return
  // the last JSON-RPC message that has a result or error.
  const messages: any[] = [];
  const events = trimmed.split(/\r?\n\r?\n/);
  for (const event of events) {
    const dataLines = event
      .split(/\r?\n/)
      .filter(line => line.startsWith('data:'))
      .map(line => line.slice(5).replace(/^ /, ''));
    if (dataLines.length === 0) {
      continue;
    }
    const payload = dataLines.join('\n').trim();
    if (!payload || payload === '[DONE]') {
      continue;
    }
    try {
      messages.push(JSON.parse(payload));
    } catch {
      // Ignore keep-alive or non-JSON event data.
    }
  }
  const withAnswer = messages.filter(
    message =>
      message &&
      typeof message === 'object' &&
      ('result' in message || 'error' in message),
  );
  if (withAnswer.length === 0) {
    throw new McpError('Geen JSON-RPC-antwoord gevonden in de SSE-stream.');
  }
  return withAnswer[withAnswer.length - 1];
}

function errorMessageFrom(error: any): string {
  if (!error) {
    return 'Onbekende MCP-fout.';
  }
  if (typeof error === 'string') {
    return error;
  }
  return error.message || `MCP-fout ${error.code ?? ''}`.trim();
}

export class McpHttpClient {
  private sessions = new Map<string, string>();
  private initialized = new Set<string>();
  private requestId = 1;

  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  private nextId(): number {
    const id = this.requestId;
    this.requestId += 1;
    return id;
  }

  private async post(
    server: McpServerConfig,
    body: Record<string, any>,
    options: {
      notification?: boolean;
      authToken?: string;
      signal?: AbortSignal;
    } = {},
  ): Promise<any> {
    const urlCheck = validateMcpUrl(server.url);
    if (!urlCheck.ok) {
      throw new McpError(urlCheck.reason ?? 'Ongeldige MCP-URL.');
    }
    if (options.authToken && new URL(server.url.trim()).protocol === 'http:') {
      throw new McpError(
        'Bearer-tokens worden niet over onversleutelde http verstuurd. Gebruik https:// of laat het token leeg.',
      );
    }
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': MCP_PROTOCOL_VERSION,
    };
    const sessionId = this.sessions.get(server.id);
    if (sessionId) {
      headers['Mcp-Session-Id'] = sessionId;
    }
    if (options.authToken) {
      headers.Authorization = `Bearer ${options.authToken}`;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    const onExternalAbort = () => controller.abort();
    options.signal?.addEventListener('abort', onExternalAbort, {once: true});

    let response: Response;
    try {
      response = await this.fetchImpl(server.url.trim(), {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (error) {
      throw new McpError(
        options.signal?.aborted
          ? 'MCP-verzoek gestopt.'
          : `Geen verbinding met MCP-server: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      clearTimeout(timeout);
      options.signal?.removeEventListener('abort', onExternalAbort);
    }

    const newSession = response.headers?.get?.('mcp-session-id');
    if (newSession) {
      this.sessions.set(server.id, newSession);
    }

    if (options.notification) {
      if (!response.ok && response.status !== 202 && response.status !== 204) {
        throw new McpError(
          `MCP-server weigerde de melding (HTTP ${response.status}).`,
        );
      }
      return null;
    }

    const text = await response.text();
    if (!response.ok) {
      throw new McpError(
        `MCP-server gaf HTTP ${response.status}${text.trim() ? `: ${text.trim().slice(0, 200)}` : ''}`,
      );
    }
    const parsed = parseMcpResponseBody(
      text,
      response.headers?.get?.('content-type') ?? '',
    );
    if (parsed.error) {
      throw new McpError(errorMessageFrom(parsed.error));
    }
    if (!('result' in parsed)) {
      throw new McpError('MCP-antwoord bevat geen resultaat.');
    }
    return parsed.result;
  }

  async initialize(
    server: McpServerConfig,
    authToken?: string,
    signal?: AbortSignal,
  ): Promise<any> {
    const result = await this.post(
      server,
      {
        jsonrpc: '2.0',
        id: this.nextId(),
        method: 'initialize',
        params: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: {},
          clientInfo: {name: 'POCKET AI', version: '1.0.0'},
        },
      },
      {authToken, signal},
    );
    this.initialized.add(server.id);
    // The initialized notification is optional for stateless servers; ignore
    // failures from servers that do not implement it.
    await this.post(
      server,
      {jsonrpc: '2.0', method: 'notifications/initialized'},
      {notification: true, authToken, signal},
    ).catch(() => undefined);
    return result;
  }

  async listTools(
    server: McpServerConfig,
    authToken?: string,
    signal?: AbortSignal,
  ): Promise<McpToolDescriptor[]> {
    if (!this.initialized.has(server.id)) {
      await this.initialize(server, authToken, signal);
    }
    const result = await this.post(
      server,
      {jsonrpc: '2.0', id: this.nextId(), method: 'tools/list', params: {}},
      {authToken, signal},
    );
    const tools = Array.isArray(result?.tools) ? result.tools : [];
    return tools
      .filter(
        (tool: any) =>
          tool && typeof tool.name === 'string' && tool.name.length > 0,
      )
      .map((tool: any) => ({
        name: tool.name,
        title: typeof tool.title === 'string' ? tool.title : undefined,
        description:
          typeof tool.description === 'string' ? tool.description : undefined,
        inputSchema:
          tool.inputSchema && typeof tool.inputSchema === 'object'
            ? tool.inputSchema
            : {type: 'object', properties: {}},
      }));
  }

  async callTool(
    server: McpServerConfig,
    remoteName: string,
    args: Record<string, any>,
    authToken?: string,
    signal?: AbortSignal,
  ): Promise<string> {
    if (!this.initialized.has(server.id)) {
      await this.initialize(server, authToken, signal);
    }
    const result = await this.post(
      server,
      {
        jsonrpc: '2.0',
        id: this.nextId(),
        method: 'tools/call',
        params: {name: remoteName, arguments: args ?? {}},
      },
      {authToken, signal},
    );
    const text = extractMcpToolText(result);
    if (result?.isError) {
      throw new McpError(text || 'De MCP-tool gaf een fout.');
    }
    return text || 'De MCP-tool gaf geen tekstueel resultaat.';
  }

  resetSession(serverId: string): void {
    this.sessions.delete(serverId);
    this.initialized.delete(serverId);
  }
}

export function extractMcpToolText(result: any): string {
  const parts: string[] = [];
  if (Array.isArray(result?.content)) {
    for (const item of result.content) {
      if (!item || typeof item !== 'object') {
        continue;
      }
      if (item.type === 'text' && typeof item.text === 'string') {
        parts.push(item.text);
      } else if (
        item.type === 'resource' &&
        typeof item.resource?.text === 'string'
      ) {
        parts.push(item.resource.text);
      } else if (
        item.type === 'resource_link' &&
        typeof item.uri === 'string'
      ) {
        parts.push(`[resource] ${item.uri}`);
      } else if (typeof item.type === 'string') {
        parts.push(`[${item.type} inhoud niet als tekst weergegeven]`);
      }
    }
  }
  if (parts.length === 0 && result?.structuredContent !== undefined) {
    try {
      parts.push(JSON.stringify(result.structuredContent));
    } catch {
      // Ignore unserialisable structured content.
    }
  }
  return parts.join('\n').trim();
}

export function descriptorsToPocketTools(
  server: McpServerConfig,
  descriptors: McpToolDescriptor[],
  now = Date.now(),
): PocketTool[] {
  const seen = new Set<string>();
  return descriptors.map(descriptor => {
    let name = makeMcpToolName(server.id, descriptor.name);
    let suffix = 2;
    while (seen.has(name)) {
      name = `${makeMcpToolName(server.id, descriptor.name).slice(0, 58)}_${suffix}`;
      suffix += 1;
    }
    seen.add(name);
    return {
      name,
      title: descriptor.title || descriptor.name,
      description:
        descriptor.description ||
        `MCP-tool ${descriptor.name} op ${server.name}.`,
      parameters:
        descriptor.inputSchema && typeof descriptor.inputSchema === 'object'
          ? descriptor.inputSchema
          : {type: 'object', properties: {}},
      source: 'mcp',
      serverId: server.id,
      remoteName: descriptor.name,
      risk: 'network',
      enabled: true,
      discoveredAt: now,
    };
  });
}

export const mcpHttpClient = new McpHttpClient();
