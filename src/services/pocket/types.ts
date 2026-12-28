import type {PocketAccentId} from '../../theme/pocket';

export type ChatModeId =
  | 'general'
  | 'coding'
  | 'research'
  | 'writing'
  | 'analysis'
  | 'creative'
  | 'assistant';

export interface ChatMode {
  id: ChatModeId;
  label: string;
  shortLabel: string;
  description: string;
  systemPrompt: string;
  temperature: number;
  topP: number;
}

export type DocumentKind =
  | 'text'
  | 'markdown'
  | 'json'
  | 'csv'
  | 'code'
  | 'pdf'
  | 'image'
  | 'audio'
  | 'other';

export interface PocketDocument {
  id: string;
  name: string;
  mime: string;
  kind: DocumentKind;
  sizeBytes: number;
  uri?: string;
  addedAt: number;
  charCount: number;
  chunkCount: number;
  /** Extracted plain text. Empty for images/audio or when extraction failed. */
  text: string;
  preview: string;
  source: 'import' | 'generated' | 'transcript';
  tags: string[];
  warning?: string;
}

export interface DocumentChunk {
  id: string;
  docId: string;
  docName: string;
  index: number;
  text: string;
}

export interface DocumentSearchHit {
  chunk: DocumentChunk;
  score: number;
  excerpt: string;
}

export interface PocketProject {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  language: string;
  /** Last agent task summary, shown in project history. */
  lastTask?: string;
}

export interface ProjectFileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size?: number;
  children?: ProjectFileNode[];
}

export interface ProjectSearchHit {
  path: string;
  line: number;
  text: string;
}

export interface ProjectCheckpoint {
  id: string;
  projectId: string;
  label: string;
  createdAt: number;
  fileCount: number;
}

export interface ProjectCheckError {
  path: string;
  message: string;
}

export interface ProjectCheckResult {
  ok: boolean;
  checked: number;
  errors: ProjectCheckError[];
  summary: string;
  durationMs: number;
}

export interface FileChange {
  path: string;
  kind: 'created' | 'updated' | 'unchanged' | 'deleted';
  before: string;
  after: string;
  diff: string;
}

export type AgentToolName = string;

export interface AgentDefinition {
  id: string;
  name: string;
  description: string;
  role: string;
  systemPrompt: string;
  modelId?: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  tools: AgentToolName[];
  memoryEnabled: boolean;
  memoryNotes: string;
  maxSteps: number;
  builtIn: boolean;
  createdAt: number;
  updatedAt: number;
  /** Linked Pal id when the agent is available in the regular chat screen. */
  palId?: string;
}

export interface AgentRunEvent {
  type:
    | 'step'
    | 'assistant'
    | 'tool_started'
    | 'tool_finished'
    | 'approval_required'
    | 'done'
    | 'error';
  message: string;
  detail?: string;
  toolName?: string;
  step?: number;
}

export interface AgentRunResult {
  finalText: string;
  steps: number;
  toolCalls: Array<{name: string; arguments: string; result: string}>;
  modifiedFiles: string[];
  hitMaxSteps: boolean;
}

export type WorkflowStepKind =
  | 'input'
  | 'document'
  | 'transcribe'
  | 'project'
  | 'prompt'
  | 'agent'
  | 'research'
  | 'condition'
  | 'save';

export type WorkflowConditionOperator =
  | 'contains'
  | 'not_contains'
  | 'equals'
  | 'not_equals'
  | 'empty'
  | 'not_empty';

export interface WorkflowCondition {
  operator: WorkflowConditionOperator;
  value?: string;
  /** When true (default), a false condition skips all following steps. */
  stopOnFalse?: boolean;
}

export interface WorkflowStep {
  id: string;
  kind: WorkflowStepKind;
  title: string;
  /** Prompt template / instructions. Supports {{input}}, {{previous}}, {{document}}. */
  config: string;
  /** Agent id for `agent` steps, document id for `document` steps. */
  targetId?: string;
  /** Rule for `condition` steps. */
  condition?: WorkflowCondition;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  steps: WorkflowStep[];
  builtIn: boolean;
  createdAt: number;
  updatedAt: number;
  lastRunAt?: number;
  lastRunStatus?: 'success' | 'error';
}

export interface WorkflowStepResult {
  stepId: string;
  title: string;
  kind: WorkflowStepKind;
  status: 'success' | 'error' | 'skipped';
  output: string;
  error?: string;
}

export interface WorkflowRunResult {
  workflowId: string;
  startedAt: number;
  finishedAt: number;
  status: 'success' | 'error';
  steps: WorkflowStepResult[];
  finalOutput: string;
}

export type ToolRisk = 'read' | 'write' | 'network';

export interface PocketTool {
  /** Function name exposed to the model (a-zA-Z0-9_-, max 64 chars). */
  name: string;
  title: string;
  description: string;
  parameters: Record<string, any>;
  source: 'builtin' | 'mcp' | 'coding';
  serverId?: string;
  /** Original tool name on the MCP server. */
  remoteName?: string;
  risk: ToolRisk;
  enabled: boolean;
  discoveredAt?: number;
}

export interface McpServerConfig {
  id: string;
  name: string;
  url: string;
  enabled: boolean;
  /** Extra headers (e.g. for a locally hosted gateway). Tokens belong in Keychain. */
  hasAuthToken?: boolean;
  addedAt: number;
  lastConnectedAt?: number;
  lastError?: string;
}

export interface VoiceTranscript {
  id: string;
  title: string;
  text: string;
  language?: string;
  durationMs?: number;
  source: 'microphone' | 'wav-import' | 'typed';
  createdAt: number;
}

export interface ResearchSource {
  docId: string;
  docName: string;
  chunkIndex: number;
  excerpt: string;
  score: number;
}

export type ResearchStepKind = 'plan' | 'subquestion' | 'synthesis';

export interface ResearchStep {
  id: string;
  kind: ResearchStepKind;
  title: string;
  /** Subquestion for `subquestion` steps; absent for plan/synthesis. */
  question?: string;
  answer: string;
  sources: ResearchSource[];
  sourceBound: boolean;
}

export interface ResearchNote {
  id: string;
  question: string;
  answer: string;
  sources: ResearchSource[];
  modelName?: string;
  createdAt: number;
  /** True when the answer used only supplied document chunks for source claims. */
  sourceBound: boolean;
  /** 'deep' when the note went through planning, subquestions and synthesis. */
  depth?: 'quick' | 'deep';
  /** Intermediate steps of a deep research run. */
  steps?: ResearchStep[];
}

export interface BenchmarkRun {
  id: string;
  createdAt: number;
  modelId: string;
  modelName: string;
  engine: string;
  promptTokens: number | null;
  generatedTokens: number | null;
  durationMs: number;
  timeToFirstTokenMs: number | null;
  tokensPerSecond: number | null;
  modelSizeBytes: number | null;
  peakMemoryBytes: number | null;
  /** Human-readable explanation of how this measurement was taken. */
  method: string;
  note?: string;
}

export type NetworkEventKind =
  | 'hf-search'
  | 'model-download'
  | 'mcp-call'
  | 'optional-web'
  | 'update-check';

export interface NetworkLogEntry {
  id: string;
  at: number;
  kind: NetworkEventKind;
  description: string;
  host?: string;
  /** True when the user explicitly configured or triggered this action. */
  userInitiated: boolean;
}

export interface PocketPreferences {
  accent: PocketAccentId;
  defaultMode: ChatModeId;
  defaultAgentId?: string;
  customInstructions: string;
  appLockEnabled: boolean;
  lockOnBackground: boolean;
  /** When false, optional internet features (HF catalog, MCP HTTP) stay off. */
  allowOptionalNetwork: boolean;
  showOnboardingHints: boolean;
}

export interface CodingAgentApproval {
  kind: 'write_file' | 'delete_file' | 'restore_checkpoint' | 'network';
  title: string;
  detail: string;
  path?: string;
  diff?: string;
}

export type CodingAgentApprovalHandler = (
  request: CodingAgentApproval,
) => Promise<boolean>;

export type InferenceContentPart =
  | {type: 'text'; text: string}
  | {type: 'image_url'; image_url: {url: string}};

export interface InferenceMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | InferenceContentPart[];
  tool_calls?: Array<{
    id: string;
    type?: 'function';
    function: {name: string; arguments: string};
  }>;
  tool_call_id?: string;
}

export interface PocketInferenceRequest {
  messages: InferenceMessage[];
  temperature?: number;
  topP?: number;
  maxTokens?: number;
  tools?: Array<{
    type: 'function';
    function: {
      name: string;
      description: string;
      parameters: Record<string, any>;
    };
  }>;
  stop?: string[];
  onToken?: (token: string) => void;
  signal?: AbortSignal;
}

export interface PocketInferenceResult {
  content: string;
  reasoning?: string;
  toolCalls: Array<{id: string; name: string; arguments: string}>;
  durationMs: number;
  timeToFirstTokenMs?: number;
  promptTokens?: number;
  predictedTokens?: number;
  tokensPerSecond?: number;
  modelName?: string;
  engineLabel: string;
}
