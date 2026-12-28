import {runPocketAgent} from './agentRunner';
import type {PocketToolSchema} from './agentRunner';
import {createUnifiedDiff, languageFromFilename} from './projects';
import type {ProjectService} from './projects';
import type {InferenceLike} from './inference';
import type {
  AgentDefinition,
  AgentRunEvent,
  AgentRunResult,
  CodingAgentApprovalHandler,
  FileChange,
  ProjectFileNode,
} from './types';

/**
 * POCKET Coding Agent — an OpenCode-inspired, mobile-safe tool loop.
 *
 * What it can do: inspect the project, read/search files, propose and apply
 * edits with diff + explicit approval, make/restore checkpoints, and run
 * static JavaScript/JSON checks.
 *
 * What it cannot do: start a shell or execute a project's test runner. iOS
 * forbids spawning arbitrary executables, and Android only allows it inside a
 * packaged terminal runtime that this app does not ship. The agent is told this
 * explicitly so it never claims to have run tests.
 */

const MAX_TOOL_OUTPUT = 12000;

export const CODING_TOOL_SCHEMAS: PocketToolSchema[] = [
  {
    type: 'function',
    function: {
      name: 'list_files',
      description:
        'List files and folders in the current project. Use an optional relative folder path.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Relative folder, empty for project root.',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description:
        'Read a UTF-8 text file from the project. Returns numbered lines.',
      parameters: {
        type: 'object',
        properties: {
          path: {type: 'string', description: 'Relative file path.'},
          start_line: {
            type: 'integer',
            description: 'Optional first line (1-based).',
          },
          end_line: {
            type: 'integer',
            description: 'Optional last line (inclusive).',
          },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_project',
      description:
        'Search text in project files. Returns matching lines with path and line number.',
      parameters: {
        type: 'object',
        properties: {query: {type: 'string'}},
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description:
        'Create or replace a project file with full new content. Requires user approval. A checkpoint is made first.',
      parameters: {
        type: 'object',
        properties: {
          path: {type: 'string', description: 'Relative file path.'},
          content: {type: 'string', description: 'Complete new file content.'},
        },
        required: ['path', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_file',
      description:
        'Delete a file or folder. Requires explicit user approval and is irreversible in the workspace.',
      parameters: {
        type: 'object',
        properties: {path: {type: 'string'}},
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_checkpoint',
      description: 'Save the current project state as a named restore point.',
      parameters: {
        type: 'object',
        properties: {label: {type: 'string'}},
        required: ['label'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'restore_checkpoint',
      description:
        'Restore the project to an earlier checkpoint. Requires user approval.',
      parameters: {
        type: 'object',
        properties: {checkpoint_id: {type: 'string'}},
        required: ['checkpoint_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_checks',
      description:
        'Run built-in static checks: JavaScript syntax (compile-only) and JSON parsing. No code is executed and there is no shell.',
      parameters: {type: 'object', properties: {}},
    },
  },
];

export function formatFileTree(
  nodes: ProjectFileNode[],
  maxEntries = 200,
): string {
  const lines: string[] = [];
  let count = 0;
  const visit = (items: ProjectFileNode[], depth: number) => {
    for (const item of items) {
      if (count >= maxEntries) {
        return;
      }
      count += 1;
      const indent = '  '.repeat(depth);
      lines.push(
        item.type === 'directory'
          ? `${indent}${item.name}/`
          : `${indent}${item.name}${item.size !== undefined ? ` (${item.size} B)` : ''}`,
      );
      if (item.children) {
        visit(item.children, depth + 1);
      }
    }
  };
  visit(nodes, 0);
  if (count >= maxEntries) {
    lines.push(`… maximaal ${maxEntries} items getoond.`);
  }
  return lines.join('\n') || '(leeg project)';
}

export function numberLines(
  content: string,
  startLine = 1,
  endLine?: number,
): string {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const from = Math.max(1, startLine);
  const to = Math.min(lines.length, endLine ?? lines.length);
  if (from > to) {
    return '(geen regels in dit bereik)';
  }
  return lines
    .slice(from - 1, to)
    .map((line, index) => `${String(from + index).padStart(4, ' ')} | ${line}`)
    .join('\n');
}

function capOutput(text: string, max = MAX_TOOL_OUTPUT): string {
  if (text.length <= max) {
    return text;
  }
  return `${text.slice(0, max)}\n… afgekapt (${text.length - max} tekens weggelaten).`;
}

function requirePath(args: Record<string, any>): string {
  if (typeof args.path !== 'string' || !args.path.trim()) {
    throw new Error('Parameter "path" ontbreekt.');
  }
  return args.path.trim();
}

function requireString(args: Record<string, any>, key: string): string {
  if (typeof args[key] !== 'string') {
    throw new Error(`Parameter "${key}" ontbreekt of is geen tekst.`);
  }
  return args[key] as string;
}

const BINARY_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'pdf',
  'mp3',
  'wav',
  'm4a',
  'zip',
  'gz',
  'tar',
  'gguf',
  'bin',
  'so',
  'dylib',
  'ttf',
  'otf',
  'woff',
  'woff2',
  'ico',
]);

/** Build a bounded, text-only project snapshot for workflow prompts. */
export async function buildProjectContext(
  service: ProjectService,
  projectId: string,
  maxFiles = 10,
  maxTotalChars = 32000,
): Promise<string> {
  const allFiles: Array<{size?: number; relative: string}> = [];
  const flat = (nodes: ProjectFileNode[]) => {
    for (const node of nodes) {
      if (node.type === 'file') {
        allFiles.push({size: node.size, relative: node.path});
      } else if (node.children) {
        flat(node.children);
      }
    }
  };
  const tree = await service.listFiles(projectId);
  flat(tree);
  const readable = allFiles
    .filter(file => {
      const ext = file.relative.toLowerCase().split('.').pop() ?? '';
      if (BINARY_EXTENSIONS.has(ext)) {
        return false;
      }
      return file.size === undefined || file.size <= 80 * 1024;
    })
    .sort((a, b) => {
      const priority = (path: string) => {
        const lower = path.toLowerCase();
        if (lower === 'readme.md' || lower === 'package.json') {
          return 0;
        }
        if (/^(src|app|lib|source)\//.test(lower)) {
          return 1;
        }
        return 2;
      };
      return (
        priority(a.relative) - priority(b.relative) ||
        a.relative.localeCompare(b.relative)
      );
    })
    .slice(0, maxFiles);

  const blocks: string[] = [
    `Bestanden in project (${allFiles.length} totaal):\n${formatFileTree(tree, 120)}`,
  ];
  let used = blocks[0].length;
  for (const file of readable) {
    let content: string;
    try {
      content = await service.readFile(projectId, file.relative);
    } catch {
      continue;
    }
    if (content.includes('\u0000')) {
      continue;
    }
    const budget = Math.min(6000, maxTotalChars - used);
    if (budget <= 200) {
      break;
    }
    const snippet =
      content.length > budget
        ? `${content.slice(0, budget)}\n… afgekapt`
        : content;
    blocks.push(`--- ${file.relative} ---\n${snippet}`);
    used += snippet.length + file.relative.length + 12;
  }
  return blocks.join('\n\n');
}

export interface RunCodingAgentOptions {
  projectId: string;
  projectName: string;
  instruction: string;
  definition: Pick<
    AgentDefinition,
    | 'name'
    | 'role'
    | 'systemPrompt'
    | 'temperature'
    | 'topP'
    | 'maxTokens'
    | 'maxSteps'
    | 'memoryEnabled'
    | 'memoryNotes'
  >;
  inference: InferenceLike;
  service: ProjectService;
  requestApproval: CodingAgentApprovalHandler;
  onEvent?: (event: AgentRunEvent) => void;
  onToken?: (token: string) => void;
  signal?: AbortSignal;
}

export function buildCodingSystemPrompt(projectName: string): string {
  return `Je bent de POCKET Coding Agent in een mobiele ontwikkelomgeving (project: "${projectName}").

Werkwijze:
1. Verken eerst de relevante bestanden met list_files, read_file en search_project.
2. Maak gerichte wijzigingen met write_file. Geef altijd de volledige nieuwe bestandsinhoud; gebruik diff-context uit eerdere read_file-resultaten.
3. De gebruiker ziet elke wijziging en moet deze goedkeuren. Als een actie wordt geweigerd, probeer niet stiekem een andere route.
4. Maak voor grotere refactors desnoods zelf een checkpoint met create_checkpoint.
5. Controleer na wijzigingen met run_checks (alleen statische JavaScript-syntax en JSON-controle).
6. Sluit af met een korte samenvatting: gewijzigde bestanden, wat je hebt gecontroleerd en wat de gebruiker nog moet testen.

Belangrijke beperkingen (eerlijk blijven):
- Er is GEEN shell of terminal. Voer geen npm-, node-, git- of testcommando's uit en doe niet alsof je dat hebt gedaan.
- run_checks compileert JavaScript alleen op syntaxis en parset JSON; het voert geen code uit en test geen gedrag.
- Schrijf geen bestanden buiten het project en gebruik alleen relatieve paden.
- Verzin geen bestanden, regels of testresultaten.`;
}

export async function runCodingAgent(
  options: RunCodingAgentOptions,
): Promise<AgentRunResult> {
  const {
    projectId,
    projectName,
    instruction,
    definition,
    inference,
    service,
    requestApproval,
    onEvent,
    onToken,
    signal,
  } = options;

  const modifiedFiles: string[] = [];
  let checkpointCreated = false;

  const ensureCheckpoint = async () => {
    if (checkpointCreated) {
      return null;
    }
    const checkpoint = await service.createCheckpoint(
      projectId,
      `Voor agent: ${instruction.slice(0, 48)}`,
    );
    checkpointCreated = true;
    onEvent?.({
      type: 'step',
      message: `Herstelpunt gemaakt (${checkpoint.fileCount} bestanden).`,
    });
    return checkpoint;
  };

  const executeTool = async (
    name: string,
    args: Record<string, any>,
    step: number,
  ): Promise<string> => {
    switch (name) {
      case 'list_files': {
        const dir = typeof args.path === 'string' ? args.path : '';
        return capOutput(
          formatFileTree(await service.listFiles(projectId, dir)),
        );
      }
      case 'read_file': {
        const path = requirePath(args);
        const content = await service.readFile(projectId, path);
        const start = typeof args.start_line === 'number' ? args.start_line : 1;
        const end =
          typeof args.end_line === 'number' ? args.end_line : undefined;
        const numbered = numberLines(content, start, end);
        return capOutput(
          `${path} (${languageFromFilename(path)})\n${numbered}`,
        );
      }
      case 'search_project': {
        const query = requireString(args, 'query');
        const hits = await service.search(projectId, query);
        if (hits.length === 0) {
          return `Geen resultaten voor "${query}".`;
        }
        return capOutput(
          hits.map(hit => `${hit.path}:${hit.line}: ${hit.text}`).join('\n'),
        );
      }
      case 'write_file': {
        const path = requirePath(args);
        const content = requireString(args, 'content');
        let before = '';
        let existed = false;
        try {
          before = await service.readFile(projectId, path);
          existed = true;
        } catch {
          existed = false;
        }
        if (existed && before === content) {
          return `${path} is al gelijk aan de voorgestelde inhoud; niets geschreven.`;
        }
        const diff = createUnifiedDiff(path, before, content);
        onEvent?.({
          type: 'approval_required',
          step,
          toolName: name,
          message: `${existed ? 'Wijzig' : 'Maak'} ${path}`,
          detail: diff.slice(0, 1500),
        });
        const approved = await requestApproval({
          kind: 'write_file',
          title: existed
            ? `Bestand wijzigen: ${path}`
            : `Bestand aanmaken: ${path}`,
          detail: existed
            ? `${content.length} tekens; de volledige diff wordt hieronder getoond.`
            : `Nieuw bestand van ${content.length} tekens.`,
          path,
          diff,
        });
        if (!approved) {
          return `Geweigerd door gebruiker: ${path} is niet gewijzigd.`;
        }
        await ensureCheckpoint();
        const change: FileChange = await service.writeFile(
          projectId,
          path,
          content,
        );
        if (!modifiedFiles.includes(change.path)) {
          modifiedFiles.push(change.path);
        }
        onEvent?.({
          type: 'tool_finished',
          step,
          toolName: name,
          message:
            change.kind === 'created'
              ? `${path} aangemaakt`
              : `${path} bijgewerkt`,
        });
        return `${path} ${change.kind === 'created' ? 'aangemaakt' : 'bijgewerkt'} (${content.length} tekens).`;
      }
      case 'delete_file': {
        const path = requirePath(args);
        onEvent?.({
          type: 'approval_required',
          step,
          toolName: name,
          message: `Verwijder ${path}`,
        });
        const approved = await requestApproval({
          kind: 'delete_file',
          title: `Verwijderen: ${path}`,
          detail:
            'Dit verwijdert het bestand of de map definitief uit de projectmap. Er wordt geen herstelpunt voor verwijderen gemaakt.',
          path,
        });
        if (!approved) {
          return `Geweigerd door gebruiker: ${path} is niet verwijderd.`;
        }
        await ensureCheckpoint();
        await service.deleteFile(projectId, path);
        if (!modifiedFiles.includes(path)) {
          modifiedFiles.push(path);
        }
        return `${path} verwijderd.`;
      }
      case 'create_checkpoint': {
        const label = requireString(args, 'label');
        const checkpoint = await service.createCheckpoint(projectId, label);
        checkpointCreated = true;
        return `Herstelpunt "${checkpoint.label}" gemaakt (${checkpoint.fileCount} bestanden, id ${checkpoint.id}).`;
      }
      case 'restore_checkpoint': {
        const checkpointId = requireString(args, 'checkpoint_id');
        const checkpoints = await service.listCheckpoints(projectId);
        const target = checkpoints.find(item => item.id === checkpointId);
        if (!target) {
          return `Herstelpunt ${checkpointId} niet gevonden.`;
        }
        onEvent?.({
          type: 'approval_required',
          step,
          toolName: name,
          message: `Herstel ${target.label}`,
        });
        const approved = await requestApproval({
          kind: 'restore_checkpoint',
          title: `Herstelpunt terugzetten: ${target.label}`,
          detail:
            'Alle huidige projectbestanden worden vervangen door de inhoud van dit herstelpunt.',
        });
        if (!approved) {
          return 'Geweigerd door gebruiker: herstelpunt niet teruggezet.';
        }
        await service.restoreCheckpoint(projectId, checkpointId);
        return `Project teruggezet naar "${target.label}".`;
      }
      case 'run_checks': {
        const result = await service.runChecks(projectId);
        if (result.errors.length === 0) {
          return result.summary;
        }
        return `${result.summary}\n${result.errors
          .map(error => `- ${error.path}: ${error.message}`)
          .join('\n')}`;
      }
      default:
        throw new Error(`Onbekende tool: ${name}`);
    }
  };

  const result = await runPocketAgent({
    definition,
    input: instruction,
    inference,
    tools: CODING_TOOL_SCHEMAS,
    executeTool,
    onEvent,
    onToken,
    signal,
    extraContext: buildCodingSystemPrompt(projectName),
  });

  return {
    finalText: result.finalText,
    steps: result.steps,
    toolCalls: result.toolCalls,
    modifiedFiles,
    hitMaxSteps: result.hitMaxSteps,
  };
}
