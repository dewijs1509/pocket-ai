import {makeAutoObservable, observable, runInAction} from 'mobx';
import * as RNFS from '@dr.pogodin/react-native-fs';
import * as Keychain from 'react-native-keychain';
import {v4 as uuidv4} from 'uuid';
import {strToU8} from 'fflate';

import {
  asrStore,
  chatSessionStore,
  modelStore,
  palStore,
  uiStore,
} from '../store';
import NativeHardwareInfo from '../specs/NativeHardwareInfo';
import {ModelOrigin} from '../utils/types';
import type {Pal} from '../types/pal';
import {simpleHash, extractErrorMessage} from '../utils/pocketFormat';
import {createPinHash, verifyPinHash} from '../utils/pinHash';
import {normalizeAccent} from '../theme/pocket';

import {
  base64ToBytes,
  chunkText,
  decodeWavToPcm16Base64,
  detectDocumentKind,
  extractTextFromBase64,
  fileExtension,
  makePreview,
  normalizeText,
  splitPcm16Base64,
} from '../services/pocket/documents';
import {
  buildProjectContext,
  runCodingAgent,
} from '../services/pocket/codingAgent';
import {runPocketAgent} from '../services/pocket/agentRunner';
import type {PocketToolSchema} from '../services/pocket/agentRunner';
import {
  classifyModelFit,
  readHardwareProfile,
} from '../services/pocket/hardware';
import type {
  FitVerdict,
  HardwareProfile,
  ModelFitEstimate,
} from '../services/pocket/hardware';
import {
  localInference,
  PocketInferenceError,
} from '../services/pocket/inference';
import {
  descriptorsToPocketTools,
  mcpHttpClient,
  validateMcpUrl,
} from '../services/pocket/mcp';
import {createProjectService} from '../services/pocket/projects';
import type {ProjectFs, ProjectService} from '../services/pocket/projects';
import {
  formatResearchMarkdown,
  runDeepResearch as runDeepResearchService,
  runResearch as runResearchService,
} from '../services/pocket/research';
import {defaultWorkflows, executeWorkflow} from '../services/pocket/workflows';
import type {WorkflowContext} from '../services/pocket/workflows';
import {
  BUILTIN_TOOL_NAMES,
  BUILTIN_TOOLS,
  executeBuiltinTool,
  toolToSchema,
} from '../services/pocket/tools';
import {
  CHAT_MODES,
  getChatMode,
  syncExistingModePals,
} from '../services/pocket/chatModes';
import type {
  AgentDefinition,
  AgentRunEvent,
  AgentRunResult,
  BenchmarkRun,
  ChatModeId,
  CodingAgentApproval,
  CodingAgentApprovalHandler,
  McpServerConfig,
  NetworkEventKind,
  NetworkLogEntry,
  PocketDocument,
  PocketPreferences,
  PocketProject,
  PocketTool,
  ProjectCheckpoint,
  ProjectCheckResult,
  ResearchNote,
  VoiceTranscript,
  WorkflowDefinition,
  WorkflowRunResult,
  WorkflowStep,
} from '../services/pocket/types';
import {
  getCheckpointsRoot,
  getExportsRoot,
  getPocketDocumentPath,
  getPocketRoot,
  getProjectsRoot,
  sanitizeFileSegment,
} from '../services/pocket/storage';
import {clearPocketShareCache} from '../services/pocket/share';

export const POCKET_APP_NAME = 'POCKET AI';
export const POCKET_TAGLINE = 'YOUR AI. YOUR MODELS. YOUR WORLD.';
export const POCKET_LAYER_VERSION = '1.0.0';
export const POCKET_BASE_VERSION = 'PocketPal AI 1.25.1';

export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;
const MAX_TEXT_CHARS = 1_500_000;
const MAX_EXTRACT_BYTES = 16 * 1024 * 1024;
const APP_LOCK_SERVICE = 'pocket_ai_app_lock';
const APP_LOCK_USER = 'pocket_pin';
const MCP_TOKEN_SERVICE_PREFIX = 'pocket_mcp_token_';

export const DEFAULT_PREFERENCES: PocketPreferences = {
  accent: 'violet',
  defaultMode: 'general',
  defaultAgentId: undefined,
  customInstructions: '',
  appLockEnabled: false,
  lockOnBackground: true,
  allowOptionalNetwork: true,
  showOnboardingHints: true,
};

const META_FILE = () => `${getPocketRoot()}/store/meta.json`;
const DOCUMENTS_FILE = () => `${getPocketRoot()}/store/documents.json`;

async function ensureDir(dir: string): Promise<void> {
  try {
    if (!(await RNFS.exists(dir))) {
      await RNFS.mkdir(dir);
    }
  } catch {
    // Some platforms throw if the folder already exists; callers try to write
    // and surface a real error if the folder is still unusable.
  }
}

async function readJsonFile<T>(
  path: string,
  onCorrupt?: (backupPath: string) => void,
): Promise<T | null> {
  let raw: string;
  try {
    if (!(await RNFS.exists(path))) {
      return null;
    }
    raw = (await RNFS.readFile(path, 'utf8')) as string;
  } catch {
    return null;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    const backupPath = `${path}.corrupt-${Date.now()}`;
    try {
      await RNFS.writeFile(backupPath, raw, 'utf8');
      onCorrupt?.(backupPath);
    } catch {
      // Keep the corrupt source untouched if a backup cannot be written.
    }
    return null;
  }
}

async function writeJsonFile(path: string, value: unknown): Promise<void> {
  const dir = path.slice(0, path.lastIndexOf('/'));
  await ensureDir(dir);
  const json = JSON.stringify(value);
  const tempPath = `${path}.tmp`;
  await RNFS.writeFile(tempPath, json, 'utf8');
  try {
    await RNFS.moveFile(tempPath, path);
  } catch {
    await RNFS.writeFile(path, json, 'utf8');
    await RNFS.unlink(tempPath).catch(() => undefined);
  }
}

function stripFileScheme(uri: string): string {
  return uri.startsWith('file://') ? decodeURI(uri.slice(7)) : uri;
}

const rnfsProjectFs: ProjectFs = {
  exists: path => RNFS.exists(path),
  mkdir: async path => {
    await RNFS.mkdir(path);
  },
  readFile: async (path, encoding) =>
    RNFS.readFile(
      path,
      encoding === 'utf8' ? 'utf8' : undefined,
    ) as Promise<string>,
  writeFile: async (path, content, encoding) => {
    await RNFS.writeFile(
      path,
      content,
      encoding === 'utf8' ? 'utf8' : undefined,
    );
  },
  unlink: path => RNFS.unlink(path),
  readDir: async path => {
    const entries = await RNFS.readDir(path);
    return entries.map(entry => ({
      name: entry.name,
      path: entry.path,
      isFile: () => entry.isFile(),
      isDirectory: () => entry.isDirectory(),
    }));
  },
  stat: async path => {
    const info = await RNFS.stat(path);
    return {
      size: Number(info.size),
      isFile: () => info.isFile(),
      isDirectory: () => info.isDirectory(),
    };
  },
};

const AGENT_PAL_PREFIX = 'POCKET Agent · ';

export function defaultBenchmarkPrompt(): string {
  return 'Leg in precies drie korte zinnen uit waarom lokale AI op een smartphone privacyvoordelen heeft.';
}

export function defaultAgents(now = Date.now()): AgentDefinition[] {
  const make = (
    id: string,
    name: string,
    role: string,
    description: string,
    systemPrompt: string,
    tools: string[],
    temperature = 0.4,
  ): AgentDefinition => ({
    id,
    name,
    description,
    role,
    systemPrompt,
    temperature,
    topP: 0.9,
    maxTokens: 900,
    tools,
    memoryEnabled: true,
    memoryNotes: '',
    maxSteps: 6,
    builtIn: true,
    createdAt: now,
    updatedAt: now,
  });

  return [
    make(
      'builtin-coding',
      'Coding Agent',
      'Software-engineer',
      'Analyseert code-projecten en stelt beveiligde wijzigingen voor.',
      'Je bent een senior software-engineer. Werk stap voor stap, lees eerst de relevante bestanden en geef complete, goed getypeerde oplossingen. Leg uit welke controles de gebruiker nog moet doen.',
      ['list_documents', 'search_documents', 'read_document'],
      0.2,
    ),
    make(
      'builtin-research',
      'Research Agent',
      'Onderzoeker',
      'Beantwoordt vragen met bronnen uit lokale documenten.',
      'Je bent een zorgvuldige onderzoeker. Gebruik de documenttools om feiten te onderbouwen, verwijs naar bestandsnamen en verzin nooit bronnen. Zeg duidelijk wanneer informatie ontbreekt.',
      ['list_documents', 'search_documents', 'read_document'],
      0.3,
    ),
    make(
      'builtin-file-analysis',
      'File Analysis Agent',
      'Bestandsanalist',
      'Analyseert geïmporteerde documenten en transcripties.',
      'Je bent een bestandsanalist. Structureer je antwoord met kernpunten, opvallende details en open vragen. Baseer je alleen op wat in de documenten staat.',
      ['list_documents', 'search_documents', 'read_document'],
      0.3,
    ),
    make(
      'builtin-writing',
      'Writing Assistant',
      'Redacteur',
      'Helpt bij schrijven, herschrijven en redigeren.',
      'Je bent een ervaren redacteur. Schrijf helder en natuurlijk, behoud de bedoeling van de gebruiker en leg kort uit welke keuzes je hebt gemaakt.',
      ['read_document', 'list_documents'],
      0.7,
    ),
    make(
      'builtin-photography',
      'Photography Assistant',
      'Fotografie-assistent',
      'Denkt mee over compositie, licht en fotografie-workflows.',
      'Je bent een praktische fotografie-assistent. Geef concrete adviezen over compositie, belichting en nabewerking. Je kunt zelf geen afbeeldingen bekijken in deze agent; vraag de gebruiker om een beschrijving als dat nodig is.',
      ['current_datetime'],
      0.6,
    ),
    make(
      'builtin-film',
      'Film Production Assistant',
      'Filmproductie-assistent',
      'Helpt bij scripts, planning en productie.',
      'Je bent een filmproductie-assistent. Denk in scènes, shots, planning en haalbaarheid. Wees concreet en praktisch.',
      ['read_document', 'current_datetime'],
      0.6,
    ),
    make(
      'builtin-general',
      'General Assistant',
      'Algemene assistent',
      'Veelzijdige lokale assistent.',
      'Je bent een behulpzame lokale assistent. Antwoord direct en eerlijk. Gebruik tools wanneer de vraag over lokale documenten of de datum gaat.',
      [
        'list_documents',
        'search_documents',
        'read_document',
        'current_datetime',
      ],
      0.6,
    ),
  ];
}

export interface WorkspaceRunState {
  running: boolean;
  projectId: string | null;
  instruction: string;
  events: AgentRunEvent[];
  output: string;
  error: string | null;
  modifiedFiles: string[];
  steps: number;
  lastRunAt?: number;
}

export interface LastAgentRun {
  agentId: string;
  agentName: string;
  input: string;
  finalText: string;
  steps: number;
  toolCalls: Array<{name: string; arguments: string; result: string}>;
  modifiedFiles: string[];
  hitMaxSteps: boolean;
  durationMs: number;
  projectId?: string;
}

export interface ImportedDocumentInput {
  uri: string;
  name: string;
  size?: number;
  type?: string;
}

function emptyWorkspace(): WorkspaceRunState {
  return {
    running: false,
    projectId: null,
    instruction: '',
    events: [],
    output: '',
    error: null,
    modifiedFiles: [],
    steps: 0,
  };
}

export class PocketStore {
  hydrated = false;
  hydrating = false;
  hydratedAt: number | null = null;
  locked = false;
  pinFailedAttempts = 0;
  pinLockedUntil = 0;
  storageWarning: string | null = null;

  hardware: HardwareProfile | null = null;
  preferences: PocketPreferences = {...DEFAULT_PREFERENCES};

  documents: PocketDocument[] = [];
  projects: PocketProject[] = [];
  agents: AgentDefinition[] = [];
  workflows: WorkflowDefinition[] = [];
  mcpServers: McpServerConfig[] = [];
  tools: PocketTool[] = [];
  transcripts: VoiceTranscript[] = [];
  researchNotes: ResearchNote[] = [];
  benchmarks: BenchmarkRun[] = [];
  networkLog: NetworkLogEntry[] = [];

  researchBusy = false;
  benchmarkBusy = false;
  transcribingDocId: string | null = null;
  importingDocument = false;

  agentEvents: AgentRunEvent[] = [];
  agentStreamText = '';
  runningAgentId: string | null = null;
  lastAgentRun: LastAgentRun | null = null;

  workspace: WorkspaceRunState = emptyWorkspace();

  workflowRunningId: string | null = null;
  workflowRun: WorkflowRunResult | null = null;
  workflowRunStepResults: WorkflowRunResult['steps'] = [];

  pendingApproval: CodingAgentApproval | null = null;

  deviceWriteHashes: Record<string, string> = {};

  persistTimer: ReturnType<typeof setTimeout> | null = null;
  projectServiceInstance: ProjectService | null = null;
  approvalResolver: ((approved: boolean) => void) | null = null;
  agentAbort: AbortController | null = null;
  workspaceAbort: AbortController | null = null;
  workflowAbort: AbortController | null = null;

  constructor() {
    makeAutoObservable(
      this,
      {
        hydrating: false,
        persistTimer: false,
        projectServiceInstance: false,
        approvalResolver: false,
        agentAbort: false,
        workspaceAbort: false,
        workflowAbort: false,
        deviceWriteHashes: observable.ref,
        hardware: observable.ref,
        preferences: observable.ref,
        documents: observable.ref,
        projects: observable.ref,
        agents: observable.ref,
        workflows: observable.ref,
        mcpServers: observable.ref,
        tools: observable.ref,
        transcripts: observable.ref,
        researchNotes: observable.ref,
        benchmarks: observable.ref,
        networkLog: observable.ref,
        agentEvents: observable.ref,
        lastAgentRun: observable.ref,
        workflowRun: observable.ref,
        workflowRunStepResults: observable.ref,
        pendingApproval: observable.ref,
      },
      {autoBind: true},
    );
  }

  // -------------------------------------------------------------------------
  // Getters
  // -------------------------------------------------------------------------

  get isLocalModelReady(): boolean {
    const active = modelStore.activeModel;
    return Boolean(
      active && active.origin !== ModelOrigin.REMOTE && modelStore.engine,
    );
  }

  get activeModelName(): string | null {
    return modelStore.activeModel?.name ?? null;
  }

  get canUseOptionalNetwork(): boolean {
    return this.preferences.allowOptionalNetwork;
  }

  get allBuiltinTools(): PocketTool[] {
    return BUILTIN_TOOLS;
  }

  get enabledMcpTools(): PocketTool[] {
    return this.tools.filter(tool => tool.enabled);
  }

  get availableTools(): PocketTool[] {
    return [...BUILTIN_TOOLS, ...this.tools];
  }

  get installedDocumentCount(): number {
    return this.documents.length;
  }

  get defaultAgent(): AgentDefinition | undefined {
    return (
      this.agents.find(agent => agent.id === this.preferences.defaultAgentId) ||
      this.agents.find(agent => agent.id === 'builtin-general')
    );
  }

  get currentHardwareFit(): ModelFitEstimate | null {
    const active = modelStore.activeModel;
    if (!active || !this.hardware) {
      return null;
    }
    return classifyModelFit(
      {sizeBytes: active.size, multimodal: active.supportsMultimodal},
      this.hardware,
    );
  }

  // -------------------------------------------------------------------------
  // Hydration & persistence
  // -------------------------------------------------------------------------

  async hydrate(): Promise<void> {
    if (this.hydrated || this.hydrating) {
      return;
    }
    this.hydrating = true;
    try {
      let corruptBackup: string | null = null;
      const [meta, docs] = await Promise.all([
        readJsonFile<any>(META_FILE(), backup => {
          corruptBackup = backup;
        }),
        readJsonFile<PocketDocument[]>(DOCUMENTS_FILE(), backup => {
          corruptBackup = backup;
        }),
      ]);
      const now = Date.now();
      const prefs: PocketPreferences = {
        ...DEFAULT_PREFERENCES,
        ...(meta?.preferences && typeof meta.preferences === 'object'
          ? meta.preferences
          : {}),
      };
      prefs.accent = normalizeAccent(prefs.accent);
      if (!CHAT_MODES.some(mode => mode.id === prefs.defaultMode)) {
        prefs.defaultMode = 'general';
      }
      // A restored meta.json without its Keychain PIN entry must never lock
      // the user out permanently. Disable the lock and tell the user instead.
      let lockCredentialPresent = false;
      let lockCleared = false;
      if (prefs.appLockEnabled) {
        try {
          lockCredentialPresent = Boolean(
            await Keychain.getGenericPassword({service: APP_LOCK_SERVICE}),
          );
        } catch {
          lockCredentialPresent = false;
        }
        if (!lockCredentialPresent) {
          prefs.appLockEnabled = false;
          lockCleared = true;
        }
      }
      const agents =
        Array.isArray(meta?.agents) && meta.agents.length > 0
          ? (meta.agents as AgentDefinition[])
          : defaultAgents(now);
      const workflows =
        Array.isArray(meta?.workflows) && meta.workflows.length > 0
          ? (meta.workflows as WorkflowDefinition[])
          : defaultWorkflows(now);
      const validDocs = Array.isArray(docs)
        ? docs.filter(
            doc =>
              doc && typeof doc.id === 'string' && typeof doc.name === 'string',
          )
        : [];
      const pinGuard =
        meta?.pinGuard && typeof meta.pinGuard === 'object'
          ? meta.pinGuard
          : null;
      const storedEvents = Array.isArray(meta?.agentEvents)
        ? meta.agentEvents
            .filter(
              (event: any) =>
                event &&
                typeof event.type === 'string' &&
                typeof event.message === 'string',
            )
            .slice(-100)
        : [];
      const storedLastRun =
        meta?.lastAgentRun &&
        typeof meta.lastAgentRun === 'object' &&
        typeof meta.lastAgentRun.agentId === 'string'
          ? (meta.lastAgentRun as LastAgentRun)
          : null;
      const backupName = corruptBackup
        ? String(corruptBackup).split('/').pop()
        : null;
      runInAction(() => {
        this.preferences = prefs;
        this.agents = agents;
        this.workflows = workflows;
        this.documents = validDocs;
        this.projects = Array.isArray(meta?.projects) ? meta.projects : [];
        this.mcpServers = Array.isArray(meta?.mcpServers)
          ? meta.mcpServers
          : [];
        this.tools = Array.isArray(meta?.tools) ? meta.tools : [];
        this.transcripts = Array.isArray(meta?.transcripts)
          ? meta.transcripts
          : [];
        this.researchNotes = Array.isArray(meta?.researchNotes)
          ? meta.researchNotes
          : [];
        this.benchmarks = Array.isArray(meta?.benchmarks)
          ? meta.benchmarks
          : [];
        this.networkLog = Array.isArray(meta?.networkLog)
          ? meta.networkLog
          : [];
        this.deviceWriteHashes =
          meta?.deviceWriteHashes && typeof meta.deviceWriteHashes === 'object'
            ? meta.deviceWriteHashes
            : {};
        this.agentEvents = storedEvents;
        this.lastAgentRun = storedLastRun;
        this.pinFailedAttempts = Number.isFinite(
          Number(pinGuard?.failedAttempts),
        )
          ? Math.max(0, Math.floor(Number(pinGuard.failedAttempts)))
          : 0;
        this.pinLockedUntil = Number.isFinite(Number(pinGuard?.lockedUntil))
          ? Math.max(0, Number(pinGuard.lockedUntil))
          : 0;
        this.storageWarning = backupName
          ? `Een beschadigd gegevensbestand is apart gezet als ${backupName}. De app is gestart met de laatst geldige of standaardgegevens.`
          : lockCleared
            ? 'De PIN-hash ontbrak in de beveiligde opslag. De appvergrendeling is uitgeschakeld zodat je niet buitengesloten raakt; stel desgewenst een nieuwe PIN in.'
            : null;
        this.hydrated = true;
        this.hydratedAt = now;
        this.locked = Boolean(prefs.appLockEnabled && lockCredentialPresent);
      });
      if (!meta || lockCleared || corruptBackup) {
        await this.persistNow();
      }
      void this.refreshHardware();
      void syncExistingModePals(prefs.customInstructions).catch(
        () => undefined,
      );
    } catch (error) {
      runInAction(() => {
        if (this.agents.length === 0) {
          this.agents = defaultAgents();
        }
        if (this.workflows.length === 0) {
          this.workflows = defaultWorkflows();
        }
        this.hydrated = true;
        this.hydratedAt = Date.now();
      });
      console.warn('[pocket] Hydration failed:', extractErrorMessage(error));
    } finally {
      runInAction(() => {
        this.hydrating = false;
      });
    }
  }

  private metaSnapshot(): Record<string, any> {
    return {
      version: 1,
      savedAt: Date.now(),
      preferences: this.preferences,
      projects: this.projects,
      agents: this.agents,
      workflows: this.workflows,
      mcpServers: this.mcpServers,
      tools: this.tools,
      transcripts: this.transcripts,
      researchNotes: this.researchNotes,
      benchmarks: this.benchmarks,
      networkLog: this.networkLog,
      deviceWriteHashes: this.deviceWriteHashes,
      pinGuard: {
        failedAttempts: this.pinFailedAttempts,
        lockedUntil: this.pinLockedUntil,
      },
      agentEvents: this.agentEvents.slice(-100),
      lastAgentRun: this.lastAgentRun,
    };
  }

  private schedulePersist(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
    }
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.persistNow().catch(error => {
        console.warn('[pocket] Persist failed:', extractErrorMessage(error));
      });
    }, 350);
  }

  async persistNow(): Promise<void> {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    await writeJsonFile(META_FILE(), this.metaSnapshot());
    await writeJsonFile(DOCUMENTS_FILE(), this.documents);
  }

  // -------------------------------------------------------------------------
  // Preferences, appearance & app lock
  // -------------------------------------------------------------------------

  setPreference<K extends keyof PocketPreferences>(
    key: K,
    value: PocketPreferences[K],
  ): void {
    const next = {...this.preferences, [key]: value};
    runInAction(() => {
      this.preferences = next;
    });
    if (key === 'customInstructions') {
      void syncExistingModePals(String(value ?? '')).catch(() => undefined);
    }
    this.schedulePersist();
  }

  setAccent(accent: PocketPreferences['accent']): void {
    this.setPreference('accent', normalizeAccent(accent));
  }

  setColorScheme(scheme: 'dark' | 'light'): void {
    uiStore.setColorScheme(scheme);
  }

  async setAppLock(pin: string): Promise<void> {
    if (!/^\d{4,8}$/.test(pin)) {
      throw new Error('Kies een PIN van 4 tot 8 cijfers.');
    }
    const pinHash = await createPinHash(pin, uuidv4());
    await Keychain.setGenericPassword(APP_LOCK_USER, pinHash, {
      service: APP_LOCK_SERVICE,
    });
    runInAction(() => {
      this.pinFailedAttempts = 0;
      this.pinLockedUntil = 0;
    });
    this.setPreference('appLockEnabled', true);
    this.setPreference('lockOnBackground', true);
  }

  async verifyPin(pin: string): Promise<boolean> {
    if (this.pinLockedUntil > Date.now()) {
      return false;
    }
    let ok = false;
    try {
      const credentials = await Keychain.getGenericPassword({
        service: APP_LOCK_SERVICE,
      });
      if (credentials) {
        const result = await verifyPinHash(pin, credentials.password);
        ok = result.ok;
        if (result.ok && result.needsUpgrade) {
          try {
            const upgraded = await createPinHash(pin, uuidv4());
            await Keychain.setGenericPassword(APP_LOCK_USER, upgraded, {
              service: APP_LOCK_SERVICE,
            });
          } catch {
            // A failed upgrade does not block unlocking; it is retried next time.
          }
        }
      }
    } catch {
      ok = false;
    }
    if (ok) {
      if (this.pinFailedAttempts > 0 || this.pinLockedUntil > 0) {
        runInAction(() => {
          this.pinFailedAttempts = 0;
          this.pinLockedUntil = 0;
        });
        this.schedulePersist();
      }
      return true;
    }
    // Throttle brute-force attempts: after every 5 consecutive failures the
    // lock screen waits 30 s, 60 s, 2 min, 4 min, then at most 5 min.
    const attempts = this.pinFailedAttempts + 1;
    let lockedUntil = this.pinLockedUntil;
    if (attempts >= 5 && attempts % 5 === 0) {
      const minutes = Math.min(
        5,
        0.5 * Math.pow(2, Math.floor(attempts / 5) - 1),
      );
      lockedUntil = Date.now() + Math.round(minutes * 60_000);
    }
    runInAction(() => {
      this.pinFailedAttempts = attempts;
      this.pinLockedUntil = lockedUntil;
    });
    this.schedulePersist();
    return false;
  }

  async unlock(pin: string): Promise<boolean> {
    const ok = await this.verifyPin(pin);
    if (ok) {
      runInAction(() => {
        this.locked = false;
      });
    }
    return ok;
  }

  lockNow(): void {
    if (this.preferences.appLockEnabled) {
      runInAction(() => {
        this.locked = true;
      });
    }
  }

  async disableAppLock(pin: string): Promise<boolean> {
    const ok = await this.verifyPin(pin);
    if (!ok) {
      return false;
    }
    try {
      await Keychain.resetGenericPassword({service: APP_LOCK_SERVICE});
    } catch {
      // The lock flag below still removes the gate even if Keychain had no entry.
    }
    this.setPreference('appLockEnabled', false);
    runInAction(() => {
      this.pinFailedAttempts = 0;
      this.pinLockedUntil = 0;
      this.locked = false;
    });
    return true;
  }

  handleAppStateChange(nextState: string): void {
    if (nextState === 'background' || nextState === 'inactive') {
      if (this.hydrated) {
        void this.persistNow().catch(error => {
          console.warn('[pocket] Persist failed:', extractErrorMessage(error));
        });
      }
      if (
        this.preferences.appLockEnabled &&
        this.preferences.lockOnBackground &&
        !this.locked
      ) {
        runInAction(() => {
          this.locked = true;
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // Hardware & optional network log
  // -------------------------------------------------------------------------

  async refreshHardware(): Promise<HardwareProfile | null> {
    try {
      const profile = await readHardwareProfile();
      runInAction(() => {
        this.hardware = profile;
      });
      return profile;
    } catch {
      return null;
    }
  }

  fitForModel(input: {
    sizeBytes: number;
    maxContextTokens?: number;
    quantization?: string;
    multimodal?: boolean;
  }): ModelFitEstimate {
    return classifyModelFit(
      input,
      this.hardware ?? {
        platform: 'other',
        deviceName: 'Onbekend toestel',
        modelLabel: '',
        osVersion: '',
        totalRamBytes: null,
        availableRamBytes: null,
        freeStorageBytes: null,
        cpuCores: null,
        chipset: null,
        gpuLabel: null,
        gpuBackend: null,
        hardwareAcceleration: 'llama.cpp via llama.rn; CPU-fallback',
      },
    );
  }

  fitLabelFor(verdict: FitVerdict): string {
    return verdict === 'good'
      ? 'Geschikt'
      : verdict === 'limited'
        ? 'Mogelijk beperkt'
        : verdict === 'not_recommended'
          ? 'Niet aanbevolen'
          : 'Onbekend';
  }

  logNetwork(
    kind: NetworkEventKind,
    description: string,
    options: {host?: string; userInitiated?: boolean} = {},
  ): void {
    const entry: NetworkLogEntry = {
      id: uuidv4(),
      at: Date.now(),
      kind,
      description,
      host: options.host,
      userInitiated: options.userInitiated ?? true,
    };
    runInAction(() => {
      this.networkLog = [entry, ...this.networkLog].slice(0, 120);
    });
    this.schedulePersist();
  }

  clearNetworkLog(): void {
    runInAction(() => {
      this.networkLog = [];
    });
    this.schedulePersist();
  }

  hostFromUrl(url: string): string | undefined {
    try {
      return new URL(url).host;
    } catch {
      return undefined;
    }
  }

  // -------------------------------------------------------------------------
  // Documents
  // -------------------------------------------------------------------------

  private async ensureDocumentDir(): Promise<void> {
    await ensureDir(getPocketRoot());
    await ensureDir(`${getPocketRoot()}/documents`);
  }

  async importDocumentFile(
    input: ImportedDocumentInput,
  ): Promise<PocketDocument> {
    if (!input?.uri || !input?.name) {
      throw new Error('Bestand heeft geen geldige naam of locatie.');
    }
    const name = sanitizeFileSegment(input.name, 'bestand') || 'bestand';
    const mime = input.type ?? '';
    const kind = detectDocumentKind(input.name, mime);
    let size = input.size ?? 0;
    if (!size) {
      try {
        size = Number((await RNFS.stat(input.uri)).size) || 0;
      } catch {
        size = 0;
      }
    }
    if (size > MAX_DOCUMENT_BYTES) {
      throw new Error(
        `Bestand is groter dan ${Math.round(MAX_DOCUMENT_BYTES / (1024 * 1024))} MB en wordt niet geïmporteerd.`,
      );
    }

    runInAction(() => {
      this.importingDocument = true;
    });
    try {
      const id = uuidv4();
      await this.ensureDocumentDir();
      const dest = `${getPocketDocumentPath(id)}_${name}`;
      let workingUri = input.uri;
      let copyWarning = '';
      try {
        await RNFS.copyFile(input.uri, dest);
        workingUri = dest;
      } catch (error) {
        copyWarning = `Bestand kon niet naar de app-opslag worden gekopieerd (${extractErrorMessage(
          error,
        )}); de oorspronkelijke locatie wordt gebruikt.`;
      }

      let text = '';
      const warnings: string[] = [];
      if (copyWarning) {
        warnings.push(copyWarning);
      }
      const ext = fileExtension(input.name);
      if (kind === 'image') {
        warnings.push(
          'OCR is lokaal niet beschikbaar. Gebruik een vision-model in Chat om de afbeelding te analyseren.',
        );
      } else if (kind === 'audio') {
        warnings.push(
          ext === 'wav'
            ? 'WAV-bestand klaar voor lokale transcriptie in Voice Studio.'
            : 'Alleen WAV-audio wordt lokaal gedecodeerd. Converteer ander audio naar WAV (16-bit PCM).',
        );
      } else if (kind === 'other') {
        warnings.push('Dit bestandstype wordt niet als tekst ondersteund.');
      } else if (size > MAX_EXTRACT_BYTES) {
        warnings.push(
          'Bestand is te groot voor lokale tekstextractie; het is wel opgeslagen.',
        );
      } else {
        try {
          const base64 = await RNFS.readFile(
            stripFileScheme(workingUri),
            'base64',
          );
          const extracted = extractTextFromBase64(base64, input.name, mime);
          text = normalizeText(extracted.text);
          if (text.length > MAX_TEXT_CHARS) {
            text = text.slice(0, MAX_TEXT_CHARS);
            warnings.push('Tekst is afgekapt op 1,5 miljoen tekens.');
          }
          if (extracted.warning) {
            warnings.push(extracted.warning);
          }
        } catch (error) {
          warnings.push(
            `Tekst kon niet lokaal worden gelezen: ${extractErrorMessage(error)}`,
          );
        }
      }

      const doc: PocketDocument = {
        id,
        name: input.name,
        mime,
        kind,
        sizeBytes: size,
        uri: workingUri,
        addedAt: Date.now(),
        charCount: text.length,
        chunkCount: text ? chunkText(text).length : 0,
        text,
        preview:
          makePreview(text) ||
          (kind === 'audio'
            ? 'Audiobestand'
            : kind === 'image'
              ? 'Afbeelding'
              : 'Geen tekst'),
        source: 'import',
        tags: [],
        warning: warnings.length > 0 ? warnings.join(' ') : undefined,
      };
      runInAction(() => {
        this.documents = [doc, ...this.documents];
      });
      this.schedulePersist();
      return doc;
    } finally {
      runInAction(() => {
        this.importingDocument = false;
      });
    }
  }

  async addGeneratedDocument(
    name: string,
    content: string,
    tags: string[] = [],
    source: PocketDocument['source'] = 'generated',
  ): Promise<PocketDocument> {
    const id = uuidv4();
    const cleanName =
      sanitizeFileSegment(name || 'document.md', 'document.md') ||
      'document.md';
    const text = normalizeText(content);
    let uri: string | undefined;
    try {
      await this.ensureDocumentDir();
      const dest = `${getPocketDocumentPath(id)}_${cleanName}`;
      await RNFS.writeFile(dest, text, 'utf8');
      uri = dest;
    } catch {
      uri = undefined;
    }
    const doc: PocketDocument = {
      id,
      name: cleanName,
      mime: cleanName.endsWith('.md') ? 'text/markdown' : 'text/plain',
      kind: cleanName.endsWith('.json') ? 'json' : 'markdown',
      sizeBytes: strToU8(text).length,
      uri,
      addedAt: Date.now(),
      charCount: text.length,
      chunkCount: text ? chunkText(text).length : 0,
      text,
      preview: makePreview(text),
      source,
      tags,
    };
    runInAction(() => {
      this.documents = [doc, ...this.documents];
    });
    this.schedulePersist();
    return doc;
  }

  async deleteDocument(id: string): Promise<void> {
    const doc = this.documents.find(item => item.id === id);
    if (!doc) {
      return;
    }
    if (doc.uri && stripFileScheme(doc.uri).includes('/pocket-ai/documents/')) {
      try {
        await RNFS.unlink(stripFileScheme(doc.uri));
      } catch {
        // File may already be gone; removing metadata is still correct.
      }
    }
    runInAction(() => {
      this.documents = this.documents.filter(item => item.id !== id);
    });
    this.schedulePersist();
  }

  renameDocument(id: string, name: string): void {
    const clean = name.trim();
    if (!clean) {
      return;
    }
    runInAction(() => {
      this.documents = this.documents.map(doc =>
        doc.id === id ? {...doc, name: clean} : doc,
      );
    });
    this.schedulePersist();
  }

  getDocument(id: string | undefined): PocketDocument | undefined {
    return this.documents.find(doc => doc.id === id);
  }

  buildDocumentAttachPrompt(doc: PocketDocument, question = ''): string {
    const instruction = question.trim()
      ? question.trim()
      : `Analyseer het volgende bestand "${doc.name}" en geef een heldere samenvatting met kernpunten.`;
    if (doc.kind === 'image') {
      return `${instruction}\n\nLet op: het bestand "${doc.name}" is een afbeelding. Gebruik eventueel het beeld dat aan dit gesprek is toegevoegd en zeg het als je het beeld niet kunt zien.`;
    }
    if (!doc.text.trim()) {
      return `${instruction}\n\nLet op: van "${doc.name}" is lokaal geen tekst beschikbaar. ${doc.warning ?? ''}`;
    }
    const maxChars = 9000;
    const excerpt =
      doc.text.length > maxChars
        ? `${doc.text.slice(0, maxChars)}\n… (afgekapt)`
        : doc.text;
    return `${instruction}\n\n--- Bestand: ${doc.name} ---\n${excerpt}\n--- Einde bestand ---`;
  }

  // -------------------------------------------------------------------------
  // Projects & developer workspace
  // -------------------------------------------------------------------------

  get projectService(): ProjectService {
    if (!this.projectServiceInstance) {
      this.projectServiceInstance = createProjectService(rnfsProjectFs, {
        projectsRoot: getProjectsRoot(),
        checkpointsRoot: getCheckpointsRoot(),
      });
    }
    return this.projectServiceInstance;
  }

  async createProject(
    name: string,
    description = '',
    template: 'empty' | 'readme' | 'javascript' = 'empty',
  ): Promise<PocketProject> {
    const cleanName = name.trim();
    if (!cleanName) {
      throw new Error('Geef het project een naam.');
    }
    const now = Date.now();
    const id = `project-${now}-${simpleHash(cleanName + now).slice(0, 6)}`;
    const project: PocketProject = {
      id,
      name: cleanName,
      description: description.trim(),
      createdAt: now,
      updatedAt: now,
      language: template === 'javascript' ? 'JavaScript' : 'Tekst',
    };
    await this.projectService.ensureProject(id);
    if (template === 'readme' || template === 'javascript') {
      await this.projectService.writeFile(
        id,
        'README.md',
        `# ${cleanName}\n\n${project.description || 'Lokaal POCKET AI-project.'}\n`,
      );
    }
    if (template === 'javascript') {
      await this.projectService.writeFile(
        id,
        'index.js',
        `/**\n * ${cleanName}\n * Startpunt van dit lokale project.\n */\nexport function greet(name) {\n  return \`Hallo, \${name || 'wereld'}!\`;\n}\n`,
      );
      await this.projectService.writeFile(
        id,
        'package.json',
        JSON.stringify(
          {
            name: cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            version: '0.1.0',
            private: true,
          },
          null,
          2,
        ) + '\n',
      );
    }
    runInAction(() => {
      this.projects = [project, ...this.projects];
    });
    this.schedulePersist();
    return project;
  }

  getProject(id: string | null | undefined): PocketProject | undefined {
    return this.projects.find(project => project.id === id);
  }

  updateProject(
    id: string,
    updates: Partial<
      Pick<PocketProject, 'name' | 'description' | 'language' | 'lastTask'>
    >,
  ): void {
    runInAction(() => {
      this.projects = this.projects.map(project =>
        project.id === id
          ? {...project, ...updates, updatedAt: Date.now()}
          : project,
      );
    });
    this.schedulePersist();
  }

  touchProject(id: string): void {
    runInAction(() => {
      this.projects = this.projects.map(project =>
        project.id === id ? {...project, updatedAt: Date.now()} : project,
      );
    });
    this.schedulePersist();
  }

  async deleteProject(id: string): Promise<void> {
    await this.projectService.removeProject(id);
    runInAction(() => {
      this.projects = this.projects.filter(project => project.id !== id);
    });
    this.schedulePersist();
  }

  async readProjectFile(projectId: string, path: string): Promise<string> {
    return this.projectService.readFile(projectId, path);
  }

  async writeProjectFile(
    projectId: string,
    path: string,
    content: string,
  ): Promise<void> {
    await this.projectService.writeFile(projectId, path, content);
    this.touchProject(projectId);
  }

  async deleteProjectFile(projectId: string, path: string): Promise<void> {
    await this.projectService.deleteFile(projectId, path);
    this.touchProject(projectId);
  }

  async createProjectCheckpoint(
    projectId: string,
    label: string,
  ): Promise<ProjectCheckpoint> {
    const checkpoint = await this.projectService.createCheckpoint(
      projectId,
      label,
    );
    this.touchProject(projectId);
    return checkpoint;
  }

  async listProjectCheckpoints(
    projectId: string,
  ): Promise<ProjectCheckpoint[]> {
    return this.projectService.listCheckpoints(projectId);
  }

  async restoreProjectCheckpoint(
    projectId: string,
    checkpointId: string,
  ): Promise<void> {
    await this.projectService.restoreCheckpoint(projectId, checkpointId);
    this.touchProject(projectId);
  }

  async runProjectChecks(projectId: string): Promise<ProjectCheckResult> {
    return this.projectService.runChecks(projectId);
  }

  // -------------------------------------------------------------------------
  // Agent Studio
  // -------------------------------------------------------------------------

  async createAgent(input: Partial<AgentDefinition>): Promise<AgentDefinition> {
    const now = Date.now();
    const agent: AgentDefinition = {
      id: uuidv4(),
      name: input.name?.trim() || 'Nieuwe agent',
      description: input.description?.trim() || '',
      role: input.role?.trim() || 'Algemene assistent',
      systemPrompt: input.systemPrompt?.trim() || '',
      modelId: input.modelId,
      temperature: input.temperature ?? 0.4,
      topP: input.topP ?? 0.9,
      maxTokens: input.maxTokens ?? 900,
      tools: input.tools ?? [
        'list_documents',
        'search_documents',
        'read_document',
      ],
      memoryEnabled: input.memoryEnabled ?? true,
      memoryNotes: input.memoryNotes ?? '',
      maxSteps: Math.max(1, Math.min(20, input.maxSteps ?? 6)),
      builtIn: false,
      createdAt: now,
      updatedAt: now,
    };
    runInAction(() => {
      this.agents = [...this.agents, agent];
    });
    this.schedulePersist();
    return agent;
  }

  async updateAgent(
    id: string,
    updates: Partial<AgentDefinition>,
  ): Promise<void> {
    runInAction(() => {
      this.agents = this.agents.map(agent =>
        agent.id === id
          ? {
              ...agent,
              ...updates,
              id: agent.id,
              builtIn: agent.builtIn,
              maxSteps: Math.max(
                1,
                Math.min(20, updates.maxSteps ?? agent.maxSteps),
              ),
              updatedAt: Date.now(),
            }
          : agent,
      );
    });
    this.schedulePersist();
  }

  async deleteAgent(id: string): Promise<void> {
    const agent = this.agents.find(item => item.id === id);
    if (!agent || agent.builtIn) {
      throw new Error(
        'Ingebouwde agents kunnen niet worden verwijderd; dupliceer of bewerk ze.',
      );
    }
    if (agent.palId) {
      try {
        await palStore.deletePal(agent.palId);
      } catch {
        // Pal may already be gone.
      }
    }
    runInAction(() => {
      this.agents = this.agents.filter(item => item.id !== id);
      if (this.preferences.defaultAgentId === id) {
        this.preferences = {...this.preferences, defaultAgentId: undefined};
      }
    });
    this.schedulePersist();
  }

  async duplicateAgent(id: string): Promise<AgentDefinition | null> {
    const source = this.agents.find(agent => agent.id === id);
    if (!source) {
      return null;
    }
    return this.createAgent({
      ...source,
      name: `${source.name} (kopie)`,
      description: source.description,
    });
  }

  /** Create or refresh the chat persona (Pal) linked to an agent. */
  async ensureAgentPal(agentId: string): Promise<Pal> {
    const agent = this.agents.find(item => item.id === agentId);
    if (!agent) {
      throw new Error('Agent niet gevonden.');
    }
    try {
      await palStore.ready;
    } catch {
      // ignore
    }
    const name = `${AGENT_PAL_PREFIX}${agent.name}`;
    const systemPrompt = [
      agent.systemPrompt.trim() ||
        `Je bent ${agent.name}. Rol: ${agent.role || 'algemene assistent'}.`,
      'Je draait lokaal op een smartphone. Wees eerlijk over wat je niet weet.',
      agent.memoryEnabled && agent.memoryNotes.trim()
        ? `Onthouden context:\n${agent.memoryNotes.trim()}`
        : '',
      'Let op: in het reguliere chatscherm is dit een persona zonder de POCKET-workspace- en documenttools. Gebruik Agent Studio of de Code-workspace voor toolgebruik.',
    ]
      .filter(Boolean)
      .join('\n\n');
    const settings = {temperature: agent.temperature, top_p: agent.topP};
    const existing = palStore.pals.find(
      pal => pal.name === name && (pal.source === 'local' || !pal.source),
    );
    let pal: Pal | undefined;
    if (existing) {
      await palStore.updatePal(existing.id, {
        systemPrompt,
        isSystemPromptChanged: true,
        completionSettings: {
          ...(existing.completionSettings ?? {}),
          ...settings,
        },
      });
      pal = palStore.getPalById(existing.id);
    } else {
      pal = await palStore.createPal({
        type: 'local',
        name,
        description: agent.description || `${agent.role} (POCKET agent)`,
        systemPrompt,
        isSystemPromptChanged: false,
        useAIPrompt: false,
        parameters: {},
        parameterSchema: [],
        completionSettings: settings,
        color: ['#6366F1', '#14131F'],
        source: 'local',
      });
    }
    if (pal && agent.palId !== pal.id) {
      await this.updateAgent(agent.id, {palId: pal.id});
    }
    return pal ?? (existing as Pal);
  }

  /** Open an agent persona in the regular chat screen. */
  async activateAgentInChat(agentId: string): Promise<void> {
    const pal = await this.ensureAgentPal(agentId);
    await chatSessionStore.setActivePal(pal.id);
    if (chatSessionStore.activeSessionId) {
      await chatSessionStore.updateSessionSettingsSource('pal');
    } else {
      chatSessionStore.setNewChatSettingsSource('pal');
    }
  }

  async removeAgentPal(agentId: string): Promise<void> {
    const agent = this.agents.find(item => item.id === agentId);
    if (!agent?.palId) {
      return;
    }
    await palStore.deletePal(agent.palId).catch(() => undefined);
    await this.updateAgent(agentId, {palId: undefined});
  }

  private resolveToolSchema(name: string): PocketToolSchema | null {
    const builtin = BUILTIN_TOOLS.find(tool => tool.name === name);
    if (builtin) {
      return toolToSchema(builtin);
    }
    const tool = this.tools.find(item => item.name === name && item.enabled);
    if (!tool) {
      return null;
    }
    const server = this.mcpServers.find(item => item.id === tool.serverId);
    if (!server || !server.enabled) {
      return null;
    }
    return toolToSchema(tool);
  }

  private async requestApprovalInternal(
    request: CodingAgentApproval,
  ): Promise<boolean> {
    if (this.approvalResolver) {
      this.approvalResolver(false);
      this.approvalResolver = null;
    }
    runInAction(() => {
      this.pendingApproval = request;
    });
    return new Promise<boolean>(resolve => {
      this.approvalResolver = resolve;
    });
  }

  requestApproval: CodingAgentApprovalHandler = request =>
    this.requestApprovalInternal(request);

  respondApproval(approved: boolean): void {
    const resolver = this.approvalResolver;
    this.approvalResolver = null;
    runInAction(() => {
      this.pendingApproval = null;
    });
    resolver?.(approved);
  }

  private async getMcpToken(serverId: string): Promise<string | undefined> {
    try {
      const credentials = await Keychain.getGenericPassword({
        service: `${MCP_TOKEN_SERVICE_PREFIX}${serverId}`,
      });
      return credentials ? credentials.password : undefined;
    } catch {
      return undefined;
    }
  }

  private async executeAgentTool(
    name: string,
    args: Record<string, any>,
    _step: number,
  ): Promise<string> {
    if (BUILTIN_TOOL_NAMES.includes(name)) {
      return executeBuiltinTool(name, args, {documents: this.documents});
    }
    const tool = this.tools.find(item => item.name === name && item.enabled);
    if (!tool) {
      throw new Error(`Tool "${name}" is niet beschikbaar of uitgeschakeld.`);
    }
    const server = this.mcpServers.find(item => item.id === tool.serverId);
    if (!server || !server.enabled) {
      throw new Error(`MCP-server voor "${name}" is uitgeschakeld.`);
    }
    const approved = await this.requestApprovalInternal({
      kind: 'network',
      title: `MCP-tool uitvoeren: ${tool.title}`,
      detail: `Server: ${server.name}\nTool: ${tool.remoteName || tool.name}\nArgumenten: ${JSON.stringify(
        args,
      ).slice(0, 1200)}`,
    });
    if (!approved) {
      return 'Geweigerd door gebruiker: geen netwerkverzoek uitgevoerd.';
    }
    return this.callMcpTool(tool, args);
  }

  private async executeAgentInternal(
    agentId: string,
    input: string,
    options: {projectId?: string; signal?: AbortSignal; stream?: boolean} = {},
  ): Promise<AgentRunResult> {
    const agent = this.agents.find(item => item.id === agentId);
    if (!agent) {
      throw new Error('Agent niet gevonden.');
    }
    if (!input.trim()) {
      throw new Error('Typ eerst een opdracht.');
    }
    if (agent.modelId) {
      const target = modelStore.models.find(
        model =>
          model.id === agent.modelId &&
          model.isDownloaded &&
          model.origin !== ModelOrigin.REMOTE,
      );
      if (!target) {
        throw new Error(
          'Het gekozen model voor deze agent is niet geïnstalleerd. Kies een ander model of pas de agent aan.',
        );
      }
      if (modelStore.activeModel?.id !== target.id) {
        await modelStore.selectModel(target);
      }
    }
    const onEvent = (event: AgentRunEvent) => {
      runInAction(() => {
        this.agentEvents = [...this.agentEvents, event].slice(-100);
      });
    };
    const onToken = options.stream
      ? (token: string) => {
          runInAction(() => {
            this.agentStreamText += token;
          });
        }
      : undefined;

    if (options.projectId) {
      const project = this.getProject(options.projectId);
      if (!project) {
        throw new Error('Project niet gevonden.');
      }
      return runCodingAgent({
        projectId: project.id,
        projectName: project.name,
        instruction: input,
        definition: agent,
        inference: localInference,
        service: this.projectService,
        requestApproval: this.requestApproval,
        onEvent,
        onToken,
        signal: options.signal,
      });
    }

    const schemas = agent.tools
      .map(name => this.resolveToolSchema(name))
      .filter((schema): schema is PocketToolSchema => schema !== null);
    const result = await runPocketAgent({
      definition: agent,
      input,
      inference: localInference,
      tools: schemas,
      executeTool: (name, args, step) =>
        this.executeAgentTool(name, args, step),
      onEvent,
      onToken,
      signal: options.signal,
    });
    return {
      finalText: result.finalText,
      steps: result.steps,
      toolCalls: result.toolCalls,
      modifiedFiles: [],
      hitMaxSteps: result.hitMaxSteps,
    };
  }

  async runAgentTest(
    agentId: string,
    input: string,
    projectId?: string,
  ): Promise<LastAgentRun> {
    if (this.runningAgentId) {
      throw new Error('Er loopt al een agent-taak.');
    }
    const agent = this.agents.find(item => item.id === agentId);
    if (!agent) {
      throw new Error('Agent niet gevonden.');
    }
    const controller = new AbortController();
    this.agentAbort = controller;
    runInAction(() => {
      this.runningAgentId = agentId;
      this.agentEvents = [];
      this.agentStreamText = '';
      this.lastAgentRun = null;
    });
    const started = Date.now();
    try {
      const result = await this.executeAgentInternal(agentId, input, {
        projectId,
        signal: controller.signal,
        stream: true,
      });
      const run: LastAgentRun = {
        agentId,
        agentName: agent.name,
        input,
        finalText: result.finalText,
        steps: result.steps,
        toolCalls: result.toolCalls,
        modifiedFiles: result.modifiedFiles,
        hitMaxSteps: result.hitMaxSteps,
        durationMs: Date.now() - started,
        projectId,
      };
      runInAction(() => {
        this.lastAgentRun = run;
      });
      this.schedulePersist();
      if (projectId) {
        this.updateProject(projectId, {lastTask: input.slice(0, 160)});
      }
      return run;
    } catch (error) {
      runInAction(() => {
        this.agentEvents = [
          ...this.agentEvents,
          {type: 'error', message: extractErrorMessage(error)},
        ];
      });
      this.schedulePersist();
      throw error;
    } finally {
      this.agentAbort = null;
      runInAction(() => {
        this.runningAgentId = null;
      });
    }
  }

  stopAgentTest(): void {
    this.agentAbort?.abort();
    this.respondApproval(false);
  }

  // -------------------------------------------------------------------------
  // Coding agent (workspace)
  // -------------------------------------------------------------------------

  async runWorkspaceTask(
    projectId: string,
    instruction: string,
  ): Promise<void> {
    if (this.workspace.running) {
      throw new Error('De coding-agent is al bezig.');
    }
    const project = this.getProject(projectId);
    if (!project) {
      throw new Error('Project niet gevonden.');
    }
    if (!instruction.trim()) {
      throw new Error('Beschrijf eerst wat de coding-agent moet doen.');
    }
    const definition =
      this.agents.find(agent => agent.id === 'builtin-coding') ||
      defaultAgents()[0];
    const controller = new AbortController();
    this.workspaceAbort = controller;
    runInAction(() => {
      this.workspace = {
        running: true,
        projectId,
        instruction,
        events: [{type: 'step', message: 'Coding-agent gestart…'}],
        output: '',
        error: null,
        modifiedFiles: [],
        steps: 0,
      };
    });
    try {
      const result = await runCodingAgent({
        projectId,
        projectName: project.name,
        instruction,
        definition,
        inference: localInference,
        service: this.projectService,
        requestApproval: this.requestApproval,
        onEvent: event => {
          runInAction(() => {
            this.workspace.events = [...this.workspace.events, event].slice(
              -120,
            );
          });
        },
        onToken: token => {
          runInAction(() => {
            this.workspace.output += token;
          });
        },
        signal: controller.signal,
      });
      runInAction(() => {
        this.workspace.output = result.finalText;
        this.workspace.modifiedFiles = result.modifiedFiles;
        this.workspace.steps = result.steps;
        this.workspace.lastRunAt = Date.now();
      });
      this.updateProject(projectId, {lastTask: instruction.slice(0, 160)});
    } catch (error) {
      runInAction(() => {
        this.workspace.error = extractErrorMessage(error);
        this.workspace.events = [
          ...this.workspace.events,
          {type: 'error', message: extractErrorMessage(error)},
        ];
      });
    } finally {
      this.workspaceAbort = null;
      runInAction(() => {
        this.workspace.running = false;
      });
    }
  }

  stopWorkspaceTask(): void {
    this.workspaceAbort?.abort();
    this.respondApproval(false);
  }

  // -------------------------------------------------------------------------
  // MCP & tools
  // -------------------------------------------------------------------------

  async addMcpServer(input: {
    name: string;
    url: string;
    authToken?: string;
  }): Promise<McpServerConfig> {
    const name = input.name.trim();
    if (!name) {
      throw new Error('Geef de MCP-server een naam.');
    }
    const urlCheck = validateMcpUrl(input.url);
    if (!urlCheck.ok) {
      throw new Error(urlCheck.reason ?? 'Ongeldige URL.');
    }
    const token = input.authToken?.trim();
    if (token && new URL(input.url.trim()).protocol === 'http:') {
      throw new Error(
        'Bearer-tokens worden niet over onversleutelde http verstuurd. Gebruik https:// of laat het token leeg.',
      );
    }
    const id = uuidv4();
    if (token) {
      await Keychain.setGenericPassword('token', token, {
        service: `${MCP_TOKEN_SERVICE_PREFIX}${id}`,
      });
    }
    const server: McpServerConfig = {
      id,
      name,
      url: input.url.trim(),
      enabled: true,
      hasAuthToken: Boolean(token),
      addedAt: Date.now(),
    };
    runInAction(() => {
      this.mcpServers = [...this.mcpServers, server];
    });
    this.schedulePersist();
    return server;
  }

  async removeMcpServer(id: string): Promise<void> {
    try {
      await Keychain.resetGenericPassword({
        service: `${MCP_TOKEN_SERVICE_PREFIX}${id}`,
      });
    } catch {
      // No token stored.
    }
    mcpHttpClient.resetSession(id);
    runInAction(() => {
      this.mcpServers = this.mcpServers.filter(server => server.id !== id);
      this.tools = this.tools.filter(tool => tool.serverId !== id);
    });
    this.schedulePersist();
  }

  setMcpServerEnabled(id: string, enabled: boolean): void {
    runInAction(() => {
      this.mcpServers = this.mcpServers.map(server =>
        server.id === id ? {...server, enabled} : server,
      );
    });
    this.schedulePersist();
  }

  setToolEnabled(name: string, enabled: boolean): void {
    runInAction(() => {
      this.tools = this.tools.map(tool =>
        tool.name === name ? {...tool, enabled} : tool,
      );
    });
    this.schedulePersist();
  }

  async connectMcpServer(id: string): Promise<PocketTool[]> {
    const server = this.mcpServers.find(item => item.id === id);
    if (!server) {
      throw new Error('MCP-server niet gevonden.');
    }
    if (!this.preferences.allowOptionalNetwork) {
      throw new Error(
        'Optionele netwerktoegang staat uit. Zet "Optionele netwerkfuncties" aan in Privacy om MCP te gebruiken.',
      );
    }
    const urlCheck = validateMcpUrl(server.url);
    if (!urlCheck.ok) {
      throw new Error(urlCheck.reason ?? 'Ongeldige URL.');
    }
    this.logNetwork('mcp-call', `MCP-server verbinden: ${server.name}`, {
      host: this.hostFromUrl(server.url),
    });
    try {
      const token = server.hasAuthToken
        ? await this.getMcpToken(server.id)
        : undefined;
      const descriptors = await mcpHttpClient.listTools(server, token);
      const discovered = descriptorsToPocketTools(server, descriptors);
      runInAction(() => {
        const otherServers = this.tools.filter(tool => tool.serverId !== id);
        const previous = new Map(
          this.tools
            .filter(tool => tool.serverId === id)
            .map(tool => [tool.name, tool.enabled]),
        );
        this.tools = [
          ...otherServers,
          ...discovered.map(tool => ({
            ...tool,
            enabled: previous.get(tool.name) ?? true,
          })),
        ];
        this.mcpServers = this.mcpServers.map(item =>
          item.id === id
            ? {...item, lastConnectedAt: Date.now(), lastError: undefined}
            : item,
        );
      });
      this.schedulePersist();
      return discovered;
    } catch (error) {
      const message = extractErrorMessage(error);
      runInAction(() => {
        this.mcpServers = this.mcpServers.map(item =>
          item.id === id ? {...item, lastError: message} : item,
        );
      });
      this.schedulePersist();
      throw error;
    }
  }

  async callMcpTool(
    tool: PocketTool,
    args: Record<string, any>,
    signal?: AbortSignal,
  ): Promise<string> {
    if (!this.preferences.allowOptionalNetwork) {
      throw new Error('Optionele netwerktoegang staat uit.');
    }
    const server = this.mcpServers.find(item => item.id === tool.serverId);
    if (!server || !server.enabled) {
      throw new Error('MCP-server is niet beschikbaar of uitgeschakeld.');
    }
    const token = server.hasAuthToken
      ? await this.getMcpToken(server.id)
      : undefined;
    this.logNetwork('mcp-call', `MCP-tool: ${tool.title} (${server.name})`, {
      host: this.hostFromUrl(server.url),
    });
    try {
      return await mcpHttpClient.callTool(
        server,
        tool.remoteName || tool.name,
        args,
        token,
        signal,
      );
    } catch (error) {
      const message = extractErrorMessage(error);
      runInAction(() => {
        this.mcpServers = this.mcpServers.map(item =>
          item.id === server.id ? {...item, lastError: message} : item,
        );
      });
      throw error;
    }
  }

  // -------------------------------------------------------------------------
  // Voice transcripts
  // -------------------------------------------------------------------------

  addTranscript(input: {
    title: string;
    text: string;
    language?: string;
    durationMs?: number;
    source: VoiceTranscript['source'];
  }): VoiceTranscript {
    const transcript: VoiceTranscript = {
      id: uuidv4(),
      title: input.title.trim() || 'Transcriptie',
      text: input.text.trim(),
      language: input.language,
      durationMs: input.durationMs,
      source: input.source,
      createdAt: Date.now(),
    };
    runInAction(() => {
      this.transcripts = [transcript, ...this.transcripts];
    });
    this.schedulePersist();
    return transcript;
  }

  deleteTranscript(id: string): void {
    runInAction(() => {
      this.transcripts = this.transcripts.filter(item => item.id !== id);
    });
    this.schedulePersist();
  }

  renameTranscript(id: string, title: string): void {
    const clean = title.trim();
    if (!clean) {
      return;
    }
    runInAction(() => {
      this.transcripts = this.transcripts.map(item =>
        item.id === id ? {...item, title: clean} : item,
      );
    });
    this.schedulePersist();
  }

  async transcribePcmBase64(
    pcmBase64: string,
    options: {language?: string; signal?: AbortSignal} = {},
  ): Promise<{text: string; language?: string}> {
    if (asrStore.selectedTierState !== 'ready') {
      throw new Error(
        'Het Whisper-model is nog niet geïnstalleerd. Download het model in Voice Studio.',
      );
    }
    const checks: string[] = [];
    for (const chunk of splitPcm16Base64(pcmBase64, 25)) {
      if (options.signal?.aborted) {
        throw new Error('Transcriptie gestopt.');
      }
      const result = await whisperTranscribe(chunk, {
        tier: asrStore.selectedTier,
        language: options.language ?? asrStore.spokenLanguage ?? undefined,
      });
      if (result.text.trim()) {
        checks.push(result.text.trim());
      }
    }
    return {text: checks.join(' ').trim()};
  }

  async transcribeWavBase64(
    base64: string,
    fileName = 'Opname',
  ): Promise<VoiceTranscript> {
    if (asrStore.selectedTierState !== 'ready') {
      throw new Error(
        'Het Whisper-model is nog niet geïnstalleerd. Download het model in Voice Studio.',
      );
    }
    const bytes = base64ToBytes(base64);
    const decoded = decodeWavToPcm16Base64(bytes);
    const chunks = splitPcm16Base64(decoded.pcmBase64, 25);
    const parts: string[] = [];
    let language: string | undefined;
    for (const chunk of chunks) {
      const result = await whisperTranscribe(chunk, {
        tier: asrStore.selectedTier,
        language: asrStore.spokenLanguage ?? undefined,
      });
      if (result.text.trim()) {
        parts.push(result.text.trim());
      }
      if (!language && result.language) {
        language = result.language;
      }
    }
    const text = parts.join(' ').trim();
    if (!text) {
      throw new Error('Geen spraak herkend in dit audiobestand.');
    }
    return this.addTranscript({
      title: fileName,
      text,
      language: language ?? undefined,
      durationMs: decoded.durationMs,
      source: 'wav-import',
    });
  }

  async transcribeDocumentAudio(documentId: string): Promise<VoiceTranscript> {
    const doc = this.documents.find(item => item.id === documentId);
    if (!doc) {
      throw new Error('Audiodocument niet gevonden.');
    }
    if (doc.kind !== 'audio') {
      throw new Error(`${doc.name} is geen audiobestand.`);
    }
    if (fileExtension(doc.name) !== 'wav') {
      throw new Error(
        'Alleen WAV-audio kan lokaal worden gedecodeerd. Converteer het bestand naar WAV.',
      );
    }
    if (!doc.uri) {
      throw new Error('De audiobestandslocatie ontbreekt.');
    }
    if (this.transcribingDocId) {
      throw new Error('Er wordt al een audiobestand getranscribeerd.');
    }
    runInAction(() => {
      this.transcribingDocId = documentId;
    });
    try {
      const base64 = await RNFS.readFile(stripFileScheme(doc.uri), 'base64');
      const transcript = await this.transcribeWavBase64(base64, doc.name);
      runInAction(() => {
        this.documents = this.documents.map(item =>
          item.id === documentId
            ? {
                ...item,
                text: transcript.text,
                charCount: transcript.text.length,
                chunkCount: chunkText(transcript.text).length,
                preview: makePreview(transcript.text),
                source: 'transcript',
                warning: undefined,
              }
            : item,
        );
      });
      this.schedulePersist();
      return transcript;
    } finally {
      runInAction(() => {
        this.transcribingDocId = null;
      });
    }
  }

  // -------------------------------------------------------------------------
  // Research
  // -------------------------------------------------------------------------

  async runResearchQuestion(
    question: string,
    documentIds?: string[],
    deep = false,
  ): Promise<ResearchNote> {
    if (this.researchBusy) {
      throw new Error('Research draait al.');
    }
    if (!question.trim()) {
      throw new Error('Typ eerst een onderzoeksvraag.');
    }
    const selected = documentIds
      ? this.documents.filter(doc => documentIds.includes(doc.id))
      : this.documents;
    runInAction(() => {
      this.researchBusy = true;
    });
    try {
      const note = deep
        ? await runDeepResearchService({
            question,
            documents: selected,
            inference: localInference,
          })
        : await runResearchService({
            question,
            documents: selected,
            inference: localInference,
          });
      runInAction(() => {
        this.researchNotes = [note, ...this.researchNotes];
      });
      this.schedulePersist();
      return note;
    } finally {
      runInAction(() => {
        this.researchBusy = false;
      });
    }
  }

  addResearchNote(note: ResearchNote): void {
    runInAction(() => {
      this.researchNotes = [
        note,
        ...this.researchNotes.filter(item => item.id !== note.id),
      ];
    });
    this.schedulePersist();
  }

  deleteResearchNote(id: string): void {
    runInAction(() => {
      this.researchNotes = this.researchNotes.filter(note => note.id !== id);
    });
    this.schedulePersist();
  }

  async exportResearchNote(id: string): Promise<PocketDocument | null> {
    const note = this.researchNotes.find(item => item.id === id);
    if (!note) {
      return null;
    }
    const markdown = formatResearchMarkdown(note);
    const name = `research-${
      note.question
        .slice(0, 36)
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'notitie'
    }.md`;
    return this.addGeneratedDocument(name, markdown, ['research'], 'generated');
  }

  // -------------------------------------------------------------------------
  // Workflows
  // -------------------------------------------------------------------------

  async saveWorkflow(input: {
    id?: string;
    name: string;
    description?: string;
    steps: WorkflowStep[];
  }): Promise<WorkflowDefinition> {
    const now = Date.now();
    if (input.id) {
      const existing = this.workflows.find(
        workflow => workflow.id === input.id,
      );
      if (!existing) {
        throw new Error('Workflow niet gevonden.');
      }
      const updated: WorkflowDefinition = {
        ...existing,
        name: input.name.trim() || existing.name,
        description: input.description ?? existing.description,
        steps: input.steps,
        updatedAt: now,
      };
      runInAction(() => {
        this.workflows = this.workflows.map(workflow =>
          workflow.id === updated.id ? updated : workflow,
        );
      });
      this.schedulePersist();
      return updated;
    }
    const created: WorkflowDefinition = {
      id: uuidv4(),
      name: input.name.trim() || 'Nieuwe workflow',
      description: (input.description ?? '').trim(),
      steps: input.steps,
      builtIn: false,
      createdAt: now,
      updatedAt: now,
    };
    runInAction(() => {
      this.workflows = [...this.workflows, created];
    });
    this.schedulePersist();
    return created;
  }

  deleteWorkflow(id: string): void {
    runInAction(() => {
      this.workflows = this.workflows.filter(workflow => workflow.id !== id);
    });
    this.schedulePersist();
  }

  duplicateWorkflow(id: string): WorkflowDefinition | null {
    const source = this.workflows.find(workflow => workflow.id === id);
    if (!source) {
      return null;
    }
    const now = Date.now();
    const copy: WorkflowDefinition = {
      ...source,
      id: uuidv4(),
      name: `${source.name} (kopie)`,
      builtIn: false,
      createdAt: now,
      updatedAt: now,
      steps: source.steps.map(step => ({
        ...step,
        id: `${step.id}-copy-${now}`,
      })),
    };
    runInAction(() => {
      this.workflows = [...this.workflows, copy];
    });
    this.schedulePersist();
    return copy;
  }

  async runWorkflowById(
    workflowId: string,
    input: {text?: string; documentId?: string; projectId?: string},
  ): Promise<WorkflowRunResult> {
    if (this.workflowRunningId) {
      throw new Error('Er loopt al een workflow.');
    }
    const workflow = this.workflows.find(item => item.id === workflowId);
    if (!workflow) {
      throw new Error('Workflow niet gevonden.');
    }
    const controller = new AbortController();
    this.workflowAbort = controller;
    runInAction(() => {
      this.workflowRunningId = workflowId;
      this.workflowRun = null;
      this.workflowRunStepResults = [];
    });

    const context: WorkflowContext = {
      getDocumentText: async documentId => {
        const id = documentId || input.documentId;
        const doc = this.documents.find(item => item.id === id);
        if (!doc) {
          throw new Error('Kies een geldig document voor deze workflow.');
        }
        return {name: doc.name, text: doc.text, kind: doc.kind, uri: doc.uri};
      },
      transcribeDocument: async documentId => {
        const id = documentId || input.documentId;
        if (!id) {
          throw new Error('Kies een audiobestand voor transcriptie.');
        }
        const transcript = await this.transcribeDocumentAudio(id);
        return transcript.text;
      },
      getProjectContext: async projectId => {
        const id = projectId || input.projectId || this.projects[0]?.id;
        if (!id) {
          throw new Error('Maak eerst een project aan of kies een project.');
        }
        return buildProjectContext(this.projectService, id);
      },
      runPrompt: async instruction => {
        if (controller.signal.aborted) {
          throw new Error('Workflow gestopt.');
        }
        const result = await localInference.complete({
          messages: [
            {
              role: 'system',
              content:
                'Je bent een lokale workflow-assistent op een smartphone. Voer de opdracht precies uit, verzin geen bronnen of resultaten en antwoord in de taal van de opdracht.',
            },
            {role: 'user', content: instruction},
          ],
          temperature: 0.4,
          topP: 0.9,
          maxTokens: 1000,
          signal: controller.signal,
        });
        return result.content.trim();
      },
      runAgent: async (agentId, task) => {
        const id = agentId || this.defaultAgent?.id;
        if (!id) {
          throw new Error('Kies een agent voor deze stap.');
        }
        runInAction(() => {
          this.agentEvents = [];
          this.agentStreamText = '';
        });
        const result = await this.executeAgentInternal(id, task, {
          signal: controller.signal,
        });
        return result.finalText;
      },
      runResearch: async question => {
        const note = await this.runResearchQuestion(question);
        return formatResearchMarkdown(note);
      },
      saveOutput: async (title, content) => {
        await this.addGeneratedDocument(
          `${title}.md`,
          content,
          ['workflow'],
          'generated',
        );
      },
      onStep: stepResult => {
        runInAction(() => {
          this.workflowRunStepResults = [
            ...this.workflowRunStepResults,
            stepResult,
          ];
        });
      },
    };

    try {
      const result = await executeWorkflow(workflow, input, context);
      runInAction(() => {
        this.workflowRun = result;
        this.workflows = this.workflows.map(item =>
          item.id === workflowId
            ? {
                ...item,
                lastRunAt: Date.now(),
                lastRunStatus: result.status,
              }
            : item,
        );
      });
      this.schedulePersist();
      return result;
    } finally {
      this.workflowAbort = null;
      runInAction(() => {
        this.workflowRunningId = null;
      });
    }
  }

  stopWorkflow(): void {
    this.workflowAbort?.abort();
    this.respondApproval(false);
  }

  /** Clear the last workflow run so a reopened run dialog starts fresh. */
  resetWorkflowRun(): void {
    if (this.workflowRunningId) {
      return;
    }
    runInAction(() => {
      this.workflowRun = null;
      this.workflowRunStepResults = [];
    });
  }

  // -------------------------------------------------------------------------
  // Performance benchmark
  // -------------------------------------------------------------------------

  async runBenchmark(): Promise<BenchmarkRun> {
    if (this.benchmarkBusy) {
      throw new Error('Er loopt al een benchmark.');
    }
    if (!this.isLocalModelReady) {
      throw new PocketInferenceError(
        'Laad eerst een lokaal model. Benchmark gebruikt alleen lokale inference.',
      );
    }
    const active = modelStore.activeModel;
    runInAction(() => {
      this.benchmarkBusy = true;
    });
    try {
      const beforeHardware = await readHardwareProfile();
      const result = await localInference.complete({
        messages: [
          {
            role: 'system',
            content:
              'Je bent een precieze assistent. Antwoord kort en in de taal van de vraag.',
          },
          {role: 'user', content: defaultBenchmarkPrompt()},
        ],
        temperature: 0.2,
        topP: 0.9,
        maxTokens: 160,
      });
      let availableAfter: number | null = null;
      try {
        availableAfter = await NativeHardwareInfo.getAvailableMemory();
      } catch {
        availableAfter = null;
      }
      const totalRam = beforeHardware.totalRamBytes;
      const availableBefore = beforeHardware.availableRamBytes;
      const peakMemoryBytes =
        totalRam && availableBefore != null && availableAfter != null
          ? Math.max(0, totalRam - Math.min(availableBefore, availableAfter))
          : null;
      const run: BenchmarkRun = {
        id: uuidv4(),
        createdAt: Date.now(),
        modelId: active?.id ?? 'onbekend',
        modelName: active?.name ?? result.modelName ?? 'Onbekend model',
        engine: result.engineLabel,
        promptTokens: result.promptTokens ?? null,
        generatedTokens: result.predictedTokens ?? null,
        durationMs: result.durationMs,
        timeToFirstTokenMs: result.timeToFirstTokenMs ?? null,
        tokensPerSecond: result.tokensPerSecond ?? null,
        modelSizeBytes: active?.size ?? null,
        peakMemoryBytes,
        method:
          'Echte lokale generatie met een vaste Nederlandse prompt (max. 160 tokens, temperatuur 0,2). TTFT en totale duur gemeten met de systeemklok; tokens en tokens/s komen uit de timings van de engine (indien beschikbaar). Geheugen is een ruwe schatting: totaal RAM minus het laagst gemeten beschikbare systeem-RAM tijdens de run.',
        note:
          result.predictedTokens !== undefined
            ? 'Tokens/tellen hangt af van de engine; ontbrekende timings blijven leeg.'
            : 'De engine gaf geen token-timings terug; snelheid is niet berekend.',
      };
      runInAction(() => {
        this.benchmarks = [run, ...this.benchmarks].slice(0, 25);
      });
      this.schedulePersist();
      return run;
    } finally {
      runInAction(() => {
        this.benchmarkBusy = false;
      });
    }
  }

  deleteBenchmark(id: string): void {
    runInAction(() => {
      this.benchmarks = this.benchmarks.filter(run => run.id !== id);
    });
    this.schedulePersist();
  }

  // -------------------------------------------------------------------------
  // Privacy: export, wipe, cache
  // -------------------------------------------------------------------------

  buildExportBundle(): Record<string, any> {
    return {
      app: POCKET_APP_NAME,
      layerVersion: POCKET_LAYER_VERSION,
      base: POCKET_BASE_VERSION,
      exportedAt: new Date().toISOString(),
      note: 'Lokale POCKET AI-export. Bevat documenttekst, agents, workflows, transcripties, researchnotities en instellingen. Modellen en chatgeschiedenis staan hier niet in; gebruik daarvoor de bestaande exportfuncties.',
      preferences: this.preferences,
      projects: this.projects,
      agents: this.agents,
      workflows: this.workflows,
      documents: this.documents,
      transcripts: this.transcripts,
      researchNotes: this.researchNotes,
      benchmarks: this.benchmarks,
      networkLog: this.networkLog,
      mcpServers: this.mcpServers.map(server => ({
        ...server,
        authToken: undefined,
      })),
    };
  }

  async exportAllPocketDataToFile(): Promise<{path: string; json: string}> {
    const json = JSON.stringify(this.buildExportBundle(), null, 2);
    const dir = getExportsRoot();
    await ensureDir(getPocketRoot());
    await ensureDir(dir);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const path = `${dir}/pocket-export-${stamp}.json`;
    await RNFS.writeFile(path, json, 'utf8');
    return {path, json};
  }

  async clearExportCache(): Promise<void> {
    const dir = getExportsRoot();
    try {
      if (await RNFS.exists(dir)) {
        const entries = await RNFS.readDir(dir);
        for (const entry of entries) {
          await RNFS.unlink(entry.path);
        }
      }
    } catch {
      // Nothing to clear.
    }
    await clearPocketShareCache();
  }

  async wipePocketData(
    options: {keepPreferences?: boolean; keepProjects?: boolean} = {},
  ): Promise<void> {
    const {keepPreferences = true, keepProjects = false} = options;
    for (const doc of [...this.documents]) {
      if (
        doc.uri &&
        stripFileScheme(doc.uri).includes('/pocket-ai/documents/')
      ) {
        await RNFS.unlink(stripFileScheme(doc.uri)).catch(() => undefined);
      }
    }
    if (!keepProjects) {
      for (const project of [...this.projects]) {
        await this.projectService
          .removeProject(project.id)
          .catch(() => undefined);
      }
    }
    for (const server of [...this.mcpServers]) {
      await Keychain.resetGenericPassword({
        service: `${MCP_TOKEN_SERVICE_PREFIX}${server.id}`,
      }).catch(() => undefined);
      mcpHttpClient.resetSession(server.id);
    }
    try {
      await palStore.ready;
      const linkedPals = new Set(
        this.agents.map(agent => agent.palId).filter(Boolean) as string[],
      );
      for (const pal of palStore.pals ?? []) {
        if (linkedPals.has(pal.id) || pal.name.startsWith(AGENT_PAL_PREFIX)) {
          linkedPals.add(pal.id);
        }
      }
      for (const palId of linkedPals) {
        await palStore.deletePal(palId).catch(() => undefined);
      }
    } catch {
      // Pal cleanup is best-effort; POCKET data is still wiped below.
    }
    await this.clearExportCache();
    const now = Date.now();
    runInAction(() => {
      this.documents = [];
      this.transcripts = [];
      this.researchNotes = [];
      this.benchmarks = [];
      this.networkLog = [];
      this.tools = [];
      this.mcpServers = [];
      this.agents = defaultAgents(now);
      this.workflows = defaultWorkflows(now);
      if (!keepProjects) {
        this.projects = [];
      }
      if (!keepPreferences) {
        this.preferences = {...DEFAULT_PREFERENCES};
      }
      this.lastAgentRun = null;
      this.agentEvents = [];
      this.pinFailedAttempts = 0;
      this.pinLockedUntil = 0;
      this.workflowRun = null;
      this.workflowRunStepResults = [];
      this.workspace = emptyWorkspace();
    });
    await this.persistNow();
  }

  // -------------------------------------------------------------------------
  // Chat helpers
  // -------------------------------------------------------------------------

  async useChatMode(modeId: ChatModeId): Promise<void> {
    const mode = getChatMode(modeId);
    // Lazy import-free call via chatModes to keep this store focused.
    const {activateChatMode} = await import('../services/pocket/chatModes');
    await activateChatMode(mode.id, this.preferences.customInstructions);
  }

  newChatSettings(): {palName: string} {
    const active = chatSessionStore.activeSessionId
      ? chatSessionStore.sessions.find(
          session => session.id === chatSessionStore.activeSessionId,
        )
      : undefined;
    const palId = active?.activePalId ?? chatSessionStore.newChatPalId;
    const pal = palId ? palStore.getPalById(palId) : undefined;
    return {palName: pal?.name ?? ''};
  }
}

/**
 * Thin indirection so tests can mock the whisper engine module if needed and
 * so this file stays decoupled from whisper.rn types.
 */
import {whisperAsrEngine} from '../services/asr/engines/whisper';
import type {AsrTier} from '../services/asr/types';

async function whisperTranscribe(
  pcmBase64: string,
  options: {tier: AsrTier; language?: string},
): Promise<{text: string; language?: string}> {
  try {
    return await whisperAsrEngine.transcribe(pcmBase64, options);
  } finally {
    try {
      await Promise.resolve(whisperAsrEngine.release());
    } catch {
      // Release is best-effort; the next call re-acquires the context.
    }
  }
}

export const pocketStore = new PocketStore();
