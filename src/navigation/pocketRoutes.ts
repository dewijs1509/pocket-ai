import {ROUTES} from '../utils/navigationConstants';

/** Route names owned by the POCKET AI layer. */
export const POCKET_ROUTES = {
  HOME: 'PocketHome',
  CHAT_SESSIONS: 'PocketChatSessions',
  CODE: 'PocketCode',
  MORE: 'PocketMore',
  AGENTS: 'PocketAgents',
  AGENT_EDIT: 'PocketAgentEdit',
  MCP: 'PocketMcp',
  WORKSPACE: 'PocketWorkspace',
  VOICE: 'PocketVoice',
  FILES: 'PocketFiles',
  RESEARCH: 'PocketResearch',
  WORKFLOWS: 'PocketWorkflows',
  WORKFLOW_EDIT: 'PocketWorkflowEdit',
  PERFORMANCE: 'PocketPerformance',
  PRIVACY: 'PocketPrivacy',
  SETTINGS: 'PocketSettings',
  ABOUT_POCKET: 'PocketAbout',
  LEGACY_MODELS: 'PocketLegacyModels',
  LEGACY_SETTINGS: 'PocketLegacySettings',
  PALS: ROUTES.PALS,
  BENCHMARK: ROUTES.BENCHMARK,
  ABOUT: ROUTES.APP_INFO,
  DEV_TOOLS: ROUTES.DEV_TOOLS,
} as const;

export type PocketRootParamList = {
  PocketHome: undefined;
  Chat: undefined;
  Models: undefined;
  PocketCode: undefined;
  PocketMore: undefined;
  PocketChatSessions: undefined;
  PocketAgents: undefined;
  PocketAgentEdit: {agentId?: string} | undefined;
  PocketMcp: undefined;
  PocketWorkspace: {projectId: string};
  PocketVoice: undefined;
  PocketFiles: undefined;
  PocketResearch: undefined;
  PocketWorkflows: undefined;
  PocketWorkflowEdit: {workflowId?: string} | undefined;
  PocketPerformance: undefined;
  PocketPrivacy: undefined;
  PocketSettings: undefined;
  PocketAbout: undefined;
  PocketLegacyModels: undefined;
  PocketLegacySettings: undefined;
  'Pals (experimental)': undefined;
  Benchmark: undefined;
  'App Info': undefined;
  'Dev Tools': undefined;
};
