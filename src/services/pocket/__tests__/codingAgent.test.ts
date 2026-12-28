import {runCodingAgent, formatFileTree, numberLines} from '../codingAgent';
import {createProjectService} from '../projects';
import type {ProjectFs, ProjectFsDirEntry} from '../projects';
import type {InferenceLike} from '../inference';
import type {CodingAgentApproval, PocketInferenceResult} from '../types';
import {
  getChatMode,
  modePalName,
  findModeForPal,
  buildModeSystemPrompt,
} from '../chatModes';
import type {Pal} from '../../../types/pal';

class MemoryFs implements ProjectFs {
  files = new Map<string, string>();
  async exists(path: string) {
    return this.files.has(path) || this.files.has(`${path}/`);
  }
  async mkdir(path: string) {
    this.files.set(`${path}/`, '');
  }
  async readFile(path: string) {
    const value = this.files.get(path);
    if (value === undefined) {
      throw new Error(`ENOENT: ${path}`);
    }
    return value;
  }
  async writeFile(path: string, content: string) {
    for (let i = path.indexOf('/', 1); i > 0; i = path.indexOf('/', i + 1)) {
      this.files.set(`${path.slice(0, i)}/`, '');
    }
    this.files.set(path, content);
  }
  async unlink(path: string) {
    this.files.delete(path);
    this.files.delete(`${path}/`);
  }
  async readDir(path: string): Promise<ProjectFsDirEntry[]> {
    const prefix = `${path}/`;
    const entries = new Map<string, ProjectFsDirEntry>();
    for (const [key] of this.files) {
      if (!key.startsWith(prefix)) {
        continue;
      }
      const rest = key.slice(prefix.length);
      if (!rest) {
        continue;
      }
      if (rest.endsWith('/') && !rest.slice(0, -1).includes('/')) {
        const name = rest.slice(0, -1);
        entries.set(name, {
          name,
          path: `${prefix}${name}`,
          isFile: () => false,
          isDirectory: () => true,
        });
      } else if (!rest.includes('/')) {
        entries.set(rest, {
          name: rest,
          path: key,
          isFile: () => true,
          isDirectory: () => false,
        });
      }
    }
    return [...entries.values()];
  }
  async stat(path: string) {
    const file = this.files.get(path);
    if (file !== undefined) {
      return {size: file.length, isFile: () => true, isDirectory: () => false};
    }
    if (this.files.has(`${path}/`)) {
      return {size: 0, isFile: () => false, isDirectory: () => true};
    }
    throw new Error(`ENOENT: ${path}`);
  }
}

describe('pocket coding agent', () => {
  it('formats file trees and numbered lines', () => {
    const tree = formatFileTree([
      {
        name: 'src',
        path: 'src',
        type: 'directory',
        children: [
          {name: 'app.ts', path: 'src/app.ts', type: 'file', size: 12},
        ],
      },
      {name: 'readme.md', path: 'readme.md', type: 'file'},
    ]);
    expect(tree).toBe('src/\n  app.ts (12 B)\nreadme.md');
    expect(formatFileTree([])).toBe('(leeg project)');
    expect(numberLines('a\nb\nc', 2, 3)).toBe('   2 | b\n   3 | c');
    expect(numberLines('a', 5)).toBe('(geen regels in dit bereik)');
  });

  it('requires approval and writes only approved changes with a checkpoint', async () => {
    const fs = new MemoryFs();
    const service = createProjectService(fs, {
      projectsRoot: '/projects',
      checkpointsRoot: '/checkpoints',
    });
    await service.writeFile('demo', 'app.js', 'const a = 1;\n');
    const scripted: Array<Partial<PocketInferenceResult>> = [
      {
        toolCalls: [
          {
            id: 'c1',
            name: 'read_file',
            arguments: JSON.stringify({path: 'app.js'}),
          },
          {
            id: 'c2',
            name: 'write_file',
            arguments: JSON.stringify({
              path: 'app.js',
              content: 'const a = 2;\n',
            }),
          },
        ],
      },
      {content: 'Aangepast.'},
    ];
    let calls = 0;
    const inference: InferenceLike = {
      async complete() {
        const next = scripted[Math.min(calls, scripted.length - 1)];
        calls += 1;
        return {
          content: next.content ?? '',
          toolCalls: next.toolCalls ?? [],
          durationMs: 1,
          engineLabel: 'test',
        };
      },
    };
    const approvals: CodingAgentApproval[] = [];
    const events: string[] = [];
    const result = await runCodingAgent({
      projectId: 'demo',
      projectName: 'Demo',
      instruction: 'Verhoog a',
      definition: {
        name: 'POCKET Coding Agent',
        role: 'developer',
        systemPrompt: '',
        temperature: 0.2,
        topP: 0.9,
        maxTokens: 512,
        maxSteps: 4,
        memoryEnabled: false,
        memoryNotes: '',
      },
      inference,
      service,
      requestApproval: async request => {
        approvals.push(request);
        return true;
      },
      onEvent: event => events.push(event.type),
    });
    expect(approvals).toHaveLength(1);
    expect(approvals[0].path).toBe('app.js');
    expect(approvals[0].diff).toContain('-const a = 1;');
    expect(approvals[0].diff).toContain('+const a = 2;');
    expect(result.modifiedFiles).toEqual(['app.js']);
    expect(await service.readFile('demo', 'app.js')).toBe('const a = 2;\n');
    expect(await service.listCheckpoints('demo')).toHaveLength(1);
    expect(events).toContain('approval_required');
    expect(result.finalText).toBe('Aangepast.');
  });

  it('does not change a file when approval is refused', async () => {
    const fs = new MemoryFs();
    const service = createProjectService(fs, {
      projectsRoot: '/projects',
      checkpointsRoot: '/checkpoints',
    });
    await service.writeFile('demo', 'app.js', 'const a = 1;\n');
    const inference: InferenceLike = {
      async complete() {
        if (calls > 0) {
          return {
            content: 'Niet aangepast.',
            toolCalls: [],
            durationMs: 1,
            engineLabel: 't',
          };
        }
        calls += 1;
        return {
          content: '',
          toolCalls: [
            {
              id: 'c1',
              name: 'write_file',
              arguments: JSON.stringify({
                path: 'app.js',
                content: 'const a = 9;\n',
              }),
            },
          ],
          durationMs: 1,
          engineLabel: 't',
        };
      },
    };
    let calls = 0;
    const result = await runCodingAgent({
      projectId: 'demo',
      projectName: 'Demo',
      instruction: 'Pas aan',
      definition: {
        name: 'Agent',
        role: 'developer',
        systemPrompt: '',
        temperature: 0.2,
        topP: 0.9,
        maxTokens: 256,
        maxSteps: 3,
        memoryEnabled: false,
        memoryNotes: '',
      },
      inference,
      service,
      requestApproval: async () => false,
    });
    expect(result.modifiedFiles).toEqual([]);
    expect(result.toolCalls[0].result).toMatch(/Geweigerd/);
    expect(await service.readFile('demo', 'app.js')).toBe('const a = 1;\n');
  });
});

describe('pocket chat modes', () => {
  it('exposes seven modes with stable Pal names and custom instructions', () => {
    const general = getChatMode('general');
    expect(modePalName(general)).toBe('POCKET · General AI');
    expect(getChatMode('missing' as any).id).toBe('general');
    expect(findModeForPal({name: 'POCKET · Coding'} as Pal)?.id).toBe('coding');
    expect(findModeForPal(undefined)).toBeUndefined();
    expect(buildModeSystemPrompt(general, '')).toBe(general.systemPrompt);
    expect(
      buildModeSystemPrompt(general, 'Antwoord in het Nederlands'),
    ).toContain('Antwoord in het Nederlands');
  });
});
