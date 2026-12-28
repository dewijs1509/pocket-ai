import {
  Bot,
  Cpu,
  FileText,
  GitBranch,
  MessageSquare,
  Mic,
  Search,
  ShieldCheck,
  Workflow,
  type LucideIcon,
} from 'lucide-react';

export type FeatureId =
  | 'chat'
  | 'models'
  | 'agents'
  | 'research'
  | 'voice'
  | 'documents'
  | 'git'
  | 'workflows'
  | 'privacy';

export interface Feature {
  id: FeatureId;
  number: string;
  name: string;
  short: string;
  tagline: string;
  description: string;
  points: string[];
  boundary: string;
  icon: LucideIcon;
}

export const FEATURES: Feature[] = [
  {
    id: 'chat',
    number: '01',
    name: 'AI Chat',
    short: 'Local models, streaming answers, Markdown and code.',
    tagline: 'Think out loud, privately.',
    description:
      'A full chat workspace for local GGUF models. Answers stream token by token, render Markdown and code blocks, and can be stopped or copied at any moment. Keep multiple conversations, switch context and tune the assistant with seven built-in modes.',
    points: [
      'Streaming local inference through llama.rn',
      'Markdown rendering, code blocks and copy actions',
      'Separate conversations, temperature and context controls',
      'General, Coding, Research, Writing, Analysis, Creative and Assistant modes',
    ],
    boundary: 'Answer quality and speed depend on the model and your device.',
    icon: MessageSquare,
  },
  {
    id: 'models',
    number: '02',
    name: 'Local AI Models',
    short: 'Import GGUF files. Inspect fit. Load on your terms.',
    tagline: 'Your model. Your memory.',
    description:
      'Import a GGUF file straight from your phone or discover models on Hugging Face. POCKET validates the file header, checks free storage, reads model metadata and suggests whether the model fits your hardware before you load it.',
    points: [
      'Local GGUF import with magic-header and free-space checks',
      'Size, quantisation, context and hardware-fit guidance',
      'Duplicate handling: replace, keep both or cancel',
      'Load, switch and delete models from one place',
    ],
    boundary:
      'Downloads can be cancelled and restarted, not paused. The public build uses CPU inference and has no Hexagon NPU backend.',
    icon: Cpu,
  },
  {
    id: 'agents',
    number: '03',
    name: 'Agent Studio',
    short: 'Custom agents with real tool runs and approval gates.',
    tagline: 'Give an instruction. Get a real run.',
    description:
      'Create agents with their own role, instructions, model, parameters, tools and memory notes. Each run is a real tool loop: POCKET records every step and asks for approval before writing or deleting project files.',
    points: [
      'Create, edit, duplicate and delete custom agents',
      'Per-agent model, temperature, top-p, token and step limits',
      'Local document tools plus MCP tools you connect',
      'Persistent run history and saved results',
    ],
    boundary:
      'Agents never pretend to complete a task. There is no web access or shell; runtime checks validate JavaScript syntax and JSON only.',
    icon: Bot,
  },
  {
    id: 'research',
    number: '04',
    name: 'Research Studio',
    short: 'Local, source-grounded answers with a deep mode.',
    tagline: 'Answers with receipts.',
    description:
      'Ask a question across the documents on your device. Fast mode retrieves the best matching fragments and answers once. Deep mode plans sub-questions, retrieves sources for each, and synthesises one report with every fragment kept alongside it.',
    points: [
      'Real source fragments attached to every grounded answer',
      'Deep research: plan, sub-questions, retrieval and synthesis',
      'Clear “model knowledge” label when no source covers the question',
      'Save research notes, export Markdown or send them to chat',
    ],
    boundary:
      'Research uses local documents only. There is no web search or internet research.',
    icon: Search,
  },
  {
    id: 'voice',
    number: '05',
    name: 'Voice Studio',
    short: 'Record, transcribe with Whisper and listen with TTS.',
    tagline: 'Speak. It listens on-device.',
    description:
      'Capture a voice note and transcribe it with Whisper on your phone. Import WAV recordings for local transcription, keep a searchable transcript history, and read replies aloud with the voices your Android device provides.',
    points: [
      'Microphone capture with explicit permission flow',
      'On-device Whisper transcription and WAV import',
      'System text-to-speech playback',
      'Saved transcripts available to research and agents',
    ],
    boundary:
      'Only PCM/float WAV is decoded locally. Recorded audio cannot be replayed inside Voice Studio, and network-labelled TTS voices may use the internet.',
    icon: Mic,
  },
  {
    id: 'documents',
    number: '06',
    name: 'Document Center',
    short: 'Bring your own sources. Search, ask, share.',
    tagline: 'Bring your own sources.',
    description:
      'Import text, Markdown, JSON, CSV, code and PDF files into a private local library. POCKET extracts and chunks text on-device, ranks relevant passages and lets you ask questions about a single document or share the file through Android’s share sheet.',
    points: [
      'Local text extraction, chunking and keyword-ranked search',
      'Ask questions about a document with source excerpts',
      'Share or export documents through the system share sheet',
      'Delete documents together with their stored files',
    ],
    boundary:
      'PDF extraction is best-effort and there is no local OCR. Scanned PDFs and images need a vision-capable chat model.',
    icon: FileText,
  },
  {
    id: 'git',
    number: '07',
    name: 'Git Studio',
    short: 'Diff, stage, commit and branch without a laptop.',
    tagline: 'Version control, in your pocket.',
    description:
      'Every coding project can become a real local Git repository. Review a unified diff, stage files, commit with a message, create branches and switch branches with a dirty-working-tree guard. Everything runs offline through isomorphic-git.',
    points: [
      'Initialise a repository inside a POCKET project',
      'Unified diffs, per-file stage and unstage actions',
      'Commit history, branch creation and branch switching',
      'Switch protection when uncommitted changes exist',
    ],
    boundary:
      'Local Git only: there is no clone, fetch, pull, push, remote management, merge or rebase. .git is hidden from project editing and preserved by checkpoints.',
    icon: GitBranch,
  },
  {
    id: 'workflows',
    number: '08',
    name: 'Workflow Automation',
    short: 'Chain local steps with conditions that actually decide.',
    tagline: 'Turn steps into systems.',
    description:
      'Build reusable sequences from inputs, documents, local prompts, agents, research, transcription, conditions and save steps. Conditions support six operators and can stop the run or continue with the previous output.',
    points: [
      'Six ready-made workflows and a list-based step editor',
      'Document, prompt, agent, research and transcription steps',
      'Conditions: contains, equals, empty and their inverses',
      'Save results to Document Center and follow live step status',
    ],
    boundary:
      'Workflows run sequentially, not as a drag-and-drop canvas. Long runs require the app to stay active.',
    icon: Workflow,
  },
  {
    id: 'privacy',
    number: '09',
    name: 'Privacy & Local Processing',
    short: 'No account, no ads, no analytics. Clear boundaries.',
    tagline: 'Private by architecture. Honest by default.',
    description:
      'POCKET AI has no account system, no advertising and no analytics. Models, chats, documents, projects, agents and settings live on your device, and app data is excluded from Android cloud backup. Optional network features stay visible and under your control.',
    points: [
      'No account, ads or tracking SDKs in the POCKET layer',
      'PIN lock: salted PBKDF2-SHA256 (60,000 iterations) in the Android Keychain',
      'Brute-force throttling and verified PIN restore safety',
      'Local export, selective wipe and a network log',
    ],
    boundary:
      'POCKET fetches a small device-compatibility rules file from jsDelivr at startup. Network features include Hugging Face, MCP, feedback sharing and system voices; read the privacy policy for the full picture.',
    icon: ShieldCheck,
  },
];

export const featureById = (id: FeatureId) =>
  FEATURES.find(feature => feature.id === id) as Feature;
