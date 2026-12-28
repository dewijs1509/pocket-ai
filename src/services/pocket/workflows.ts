import type {
  WorkflowCondition,
  WorkflowDefinition,
  WorkflowRunResult,
  WorkflowStep,
  WorkflowStepResult,
} from './types';

/**
 * Sequential workflow runner. Steps are explicit, visible and local. Each
 * capability is injected through `WorkflowContext`, so the runner stays pure
 * and unit-testable; the MobX store wires it to documents, inference, agents
 * and research.
 */

export interface WorkflowRuntimeInput {
  text?: string;
  documentId?: string;
  projectId?: string;
}

export interface WorkflowContext {
  getDocumentText(
    documentId?: string,
  ): Promise<{name: string; text: string; kind: string; uri?: string}>;
  transcribeDocument(documentId?: string): Promise<string>;
  getProjectContext(projectId?: string): Promise<string>;
  runPrompt(instruction: string, input: string): Promise<string>;
  runAgent(agentId: string | undefined, input: string): Promise<string>;
  runResearch(question: string): Promise<string>;
  saveOutput(title: string, content: string): Promise<void>;
  onStep?: (result: WorkflowStepResult) => void;
}

export function renderTemplate(
  template: string,
  variables: {input: string; previous: string; document: string},
): string {
  return template
    .replace(/\{\{\s*input\s*\}\}/gi, variables.input ?? '')
    .replace(/\{\{\s*previous\s*\}\}/gi, variables.previous ?? '')
    .replace(/\{\{\s*document\s*\}\}/gi, variables.document ?? '');
}

export const WORKFLOW_STEP_LABELS: Record<WorkflowStep['kind'], string> = {
  input: 'Invoer',
  document: 'Document',
  transcribe: 'Transcriberen',
  project: 'Project',
  prompt: 'AI-prompt',
  agent: 'Agent',
  research: 'Research',
  condition: 'Voorwaarde',
  save: 'Opslaan',
};

export const WORKFLOW_STEP_HINTS: Record<WorkflowStep['kind'], string> = {
  input: 'Vraag of opdracht die de gebruiker bij het starten invult.',
  document: 'Kies een lokaal document of audiobestand.',
  transcribe: 'Zet WAV-audio lokaal om naar tekst met Whisper.',
  project: 'Lees de bestanden van een code-project als context.',
  prompt: 'Stuur de invoer en vorige uitvoer naar het lokale model.',
  agent: 'Laat een Agent Studio-agent de taak uitvoeren.',
  research: 'Beantwoord de vraag met bronnen uit geselecteerde documenten.',
  condition:
    'Controleer de laatste uitvoer (of document-/invoertekst) en stop of ga door.',
  save: 'Bewaar de laatste uitvoer lokaal in Document Center.',
};

export const WORKFLOW_CONDITION_LABELS: Record<
  WorkflowCondition['operator'],
  string
> = {
  contains: 'bevat',
  not_contains: 'bevat niet',
  equals: 'is gelijk aan',
  not_equals: 'is niet gelijk aan',
  empty: 'is leeg',
  not_empty: 'is niet leeg',
};

export interface ConditionEvaluation {
  passed: boolean;
  summary: string;
}

/** Evaluate a workflow condition against the most recent text. */
export function evaluateCondition(
  condition: WorkflowCondition,
  input: string,
): ConditionEvaluation {
  const haystack = input ?? '';
  const trimmed = haystack.trim();
  const needle = (condition.value ?? '').trim();
  let passed = false;
  switch (condition.operator) {
    case 'contains':
      passed =
        needle.length > 0 &&
        trimmed.toLowerCase().includes(needle.toLowerCase());
      break;
    case 'not_contains':
      passed =
        needle.length === 0 ||
        !trimmed.toLowerCase().includes(needle.toLowerCase());
      break;
    case 'equals':
      passed = trimmed.toLowerCase() === needle.toLowerCase();
      break;
    case 'not_equals':
      passed = trimmed.toLowerCase() !== needle.toLowerCase();
      break;
    case 'empty':
      passed = trimmed.length === 0;
      break;
    case 'not_empty':
      passed = trimmed.length > 0;
      break;
    default:
      passed = false;
  }
  const label = WORKFLOW_CONDITION_LABELS[condition.operator] ?? 'voorwaarde';
  const preview = trimmed
    ? trimmed.replace(/\s+/g, ' ').slice(0, 180)
    : '(leeg)';
  return {
    passed,
    summary: `Voorwaarde "${label}${
      ['contains', 'not_contains', 'equals', 'not_equals'].includes(
        condition.operator,
      )
        ? ` ${needle}`
        : ''
    }": ${passed ? 'waar' : 'onwaar'}. Invoer: ${preview}`,
  };
}

function stepError(step: WorkflowStep, message: string): WorkflowStepResult {
  return {
    stepId: step.id,
    title: step.title,
    kind: step.kind,
    status: 'error',
    output: '',
    error: message,
  };
}

export function validateWorkflow(workflow: WorkflowDefinition): string[] {
  const errors: string[] = [];
  if (!workflow.name.trim()) {
    errors.push('Geef de workflow een naam.');
  }
  if (workflow.steps.length === 0) {
    errors.push('Voeg minstens één stap toe.');
  }
  for (const step of workflow.steps) {
    if (step.kind === 'agent' && !step.targetId) {
      errors.push(`Stap "${step.title || 'Agent'}": kies een agent.`);
    }
    if (step.kind === 'prompt' && !step.config.trim()) {
      errors.push(`Stap "${step.title || 'AI-prompt'}": vul een prompt in.`);
    }
    if (step.kind === 'research' && !step.config.trim()) {
      errors.push(
        `Stap "${step.title || 'Research'}": vul een onderzoeksvraag in.`,
      );
    }
    if (step.kind === 'condition') {
      const condition = step.condition;
      const needsValue =
        condition &&
        ['contains', 'not_contains', 'equals', 'not_equals'].includes(
          condition.operator,
        );
      if (!condition) {
        errors.push(
          `Stap "${step.title || 'Voorwaarde'}": kies een voorwaarde.`,
        );
      } else if (needsValue && !(condition.value ?? '').trim()) {
        errors.push(
          `Stap "${step.title || 'Voorwaarde'}": vul een vergelijkingswaarde in.`,
        );
      }
    }
  }
  return errors;
}

export async function executeWorkflow(
  workflow: WorkflowDefinition,
  runtime: WorkflowRuntimeInput,
  context: WorkflowContext,
): Promise<WorkflowRunResult> {
  const startedAt = Date.now();
  const results: WorkflowStepResult[] = [];
  let previous = '';
  let documentText = '';
  let inputText = runtime.text ?? '';
  let documentName = '';
  let hasFailed = false;
  let stoppedByCondition = false;

  for (const step of workflow.steps) {
    if (hasFailed || stoppedByCondition) {
      const skipped: WorkflowStepResult = {
        stepId: step.id,
        title: step.title,
        kind: step.kind,
        status: 'skipped',
        output: '',
      };
      results.push(skipped);
      context.onStep?.(skipped);
      continue;
    }

    let result: WorkflowStepResult;
    let preservePrevious = false;
    try {
      const variables = {input: inputText, previous, document: documentText};
      let output = '';
      switch (step.kind) {
        case 'input': {
          if (!inputText.trim()) {
            throw new Error(
              'Deze workflow heeft invoer nodig. Vul een vraag of opdracht in.',
            );
          }
          output = inputText;
          break;
        }
        case 'document': {
          const doc = await context.getDocumentText(
            step.targetId || runtime.documentId,
          );
          documentName = doc.name;
          if (!doc.text.trim()) {
            if (doc.kind === 'audio') {
              throw new Error(
                `${doc.name} bevat nog geen tekst. Gebruik eerst een "Transcriberen"-stap of importeer een tekstbestand.`,
              );
            }
            throw new Error(`${doc.name} bevat geen leesbare tekst.`);
          }
          documentText = doc.text;
          output = doc.text;
          break;
        }
        case 'transcribe': {
          if (documentName) {
            variables.document = documentName;
          }
          output = await context.transcribeDocument(
            step.targetId || runtime.documentId,
          );
          documentText = output;
          break;
        }
        case 'project': {
          output = await context.getProjectContext(
            runtime.projectId || step.targetId,
          );
          documentText = output;
          break;
        }
        case 'prompt': {
          const instruction = renderTemplate(
            step.config.trim() || 'Verwerk de volgende invoer:\n\n{{previous}}',
            variables,
          );
          output = await context.runPrompt(instruction, previous || inputText);
          break;
        }
        case 'agent': {
          const task = renderTemplate(
            step.config.trim() || '{{input}}\n\n{{previous}}',
            variables,
          ).trim();
          output = await context.runAgent(step.targetId, task || inputText);
          break;
        }
        case 'research': {
          const question = renderTemplate(
            step.config.trim() || '{{input}}',
            variables,
          ).trim();
          output = await context.runResearch(question);
          break;
        }
        case 'condition': {
          const condition: WorkflowCondition = step.condition ?? {
            operator: 'not_empty',
          };
          const conditionInput = previous || documentText || inputText;
          const evaluation = evaluateCondition(condition, conditionInput);
          output = evaluation.summary;
          if (!evaluation.passed && condition.stopOnFalse !== false) {
            stoppedByCondition = true;
            output = `${output} Volgende stappen overgeslagen.`;
          }
          preservePrevious = true;
          break;
        }
        case 'save': {
          if (!previous.trim()) {
            throw new Error('Er is nog geen uitvoer om op te slaan.');
          }
          const title = renderTemplate(
            step.config.trim() || 'Workflow resultaat',
            variables,
          )
            .replace(/\{\{\s*previous\s*\}\}/gi, '')
            .trim();
          await context.saveOutput(title || workflow.name, previous);
          output = previous;
          break;
        }
        default: {
          const exhaustive: never = step.kind;
          throw new Error(`Onbekende stapsoort: ${String(exhaustive)}`);
        }
      }
      result = {
        stepId: step.id,
        title: step.title,
        kind: step.kind,
        status: 'success',
        output,
      };
      if (!preservePrevious) {
        previous = output;
      }
    } catch (error) {
      hasFailed = true;
      result = stepError(
        step,
        error instanceof Error ? error.message : String(error),
      );
    }
    results.push(result);
    context.onStep?.(result);
  }

  const status = hasFailed ? 'error' : 'success';
  return {
    workflowId: workflow.id,
    startedAt,
    finishedAt: Date.now(),
    status,
    steps: results,
    finalOutput: previous,
  };
}

let stepSeed = 0;
export function newWorkflowStep(
  kind: WorkflowStep['kind'],
  order = 1,
): WorkflowStep {
  stepSeed += 1;
  const defaults: Record<
    WorkflowStep['kind'],
    Pick<WorkflowStep, 'title' | 'config'>
  > = {
    input: {title: 'Invoer', config: ''},
    document: {title: 'Document kiezen', config: ''},
    transcribe: {title: 'Audio transcriberen', config: ''},
    project: {title: 'Project lezen', config: ''},
    prompt: {
      title: 'AI-analyse',
      config: 'Verwerk de volgende invoer:\n\n{{previous}}',
    },
    agent: {title: 'Agent uitvoeren', config: '{{input}}\n\n{{previous}}'},
    research: {title: 'Research', config: '{{input}}'},
    condition: {title: 'Voorwaarde', config: ''},
    save: {title: 'Resultaat opslaan', config: 'Workflow resultaat'},
  };
  return {
    id: `step-${Date.now()}-${stepSeed}`,
    kind,
    title: `${order}. ${defaults[kind].title}`,
    config: defaults[kind].config,
    ...(kind === 'condition'
      ? {condition: {operator: 'contains', value: '', stopOnFalse: true}}
      : {}),
  };
}

export function defaultWorkflows(now = Date.now()): WorkflowDefinition[] {
  const make = (
    id: string,
    name: string,
    description: string,
    steps: Array<
      Pick<WorkflowStep, 'kind' | 'title' | 'config' | 'targetId' | 'condition'>
    >,
  ): WorkflowDefinition => ({
    id,
    name,
    description,
    builtIn: true,
    createdAt: now,
    updatedAt: now,
    steps: steps.map((step, index) => ({
      ...step,
      id: `${id}-step-${index + 1}`,
    })),
  });

  return [
    make(
      'builtin-doc-summary',
      'Document samenvatten',
      'Document → lokaal model → samenvatting opslaan.',
      [
        {kind: 'document', title: '1. Document', config: ''},
        {
          kind: 'prompt',
          title: '2. Samenvatten',
          config:
            'Vat het volgende document samen in de taal van het document. Geef eerst 5 kernpunten en daarna een korte alinea. Verzin niets.\n\n{{document}}',
        },
        {kind: 'save', title: '3. Opslaan', config: 'Samenvatting'},
      ],
    ),
    make(
      'builtin-audio-summary',
      'Audio transcriberen en samenvatten',
      'WAV-audio → Whisper → samenvatting.',
      [
        {kind: 'document', title: '1. Audiobestand (WAV)', config: ''},
        {kind: 'transcribe', title: '2. Transcriberen', config: ''},
        {
          kind: 'prompt',
          title: '3. Samenvatten',
          config:
            'Vat het transcript hieronder samen met kernpunten en actiepunten.\n\n{{previous}}',
        },
        {kind: 'save', title: '4. Opslaan', config: 'Audio-samenvatting'},
      ],
    ),
    make(
      'builtin-code-review',
      'Code-project analyseren',
      'Projectbestanden → verbeterpunten.',
      [
        {kind: 'project', title: '1. Project lezen', config: ''},
        {
          kind: 'prompt',
          title: '2. Verbeteringen voorstellen',
          config:
            "Analyseer dit code-project. Beschrijf de structuur kort, noem concrete risico's en geef maximaal 5 verbeteringen met bestandsnamen. Voer niets uit en verzin geen bestanden.\n\n{{document}}",
        },
        {kind: 'save', title: '3. Opslaan', config: 'Code-review'},
      ],
    ),
    make(
      'builtin-research',
      'Research-rapport',
      'Vraag → bronnen uit documenten → rapport.',
      [
        {kind: 'input', title: '1. Onderzoeksvraag', config: ''},
        {kind: 'research', title: '2. Research', config: '{{input}}'},
        {kind: 'save', title: '3. Rapport opslaan', config: 'Research-rapport'},
      ],
    ),
    make(
      'builtin-agent-task',
      'Agent-taak',
      'Invoer → Agent Studio-agent → resultaat opslaan.',
      [
        {kind: 'input', title: '1. Opdracht', config: ''},
        {kind: 'agent', title: '2. Agent', config: '{{input}}'},
        {kind: 'save', title: '3. Opslaan', config: 'Agent-resultaat'},
      ],
    ),
    make(
      'builtin-conditional-summary',
      'Voorwaardelijke samenvatting',
      'Document → voorwaarde (bevat kernwoord) → samenvatting opslaan.',
      [
        {kind: 'document', title: '1. Document', config: ''},
        {
          kind: 'condition',
          title: '2. Voorwaarde',
          config: '',
          condition: {
            operator: 'contains',
            value: 'belangrijk',
            stopOnFalse: true,
          },
        },
        {
          kind: 'prompt',
          title: '3. Samenvatten',
          config:
            'Vat het volgende document samen in maximaal 5 kernpunten. Verzin niets.\n\n{{document}}',
        },
        {
          kind: 'save',
          title: '4. Opslaan',
          config: 'Voorwaardelijke samenvatting',
        },
      ],
    ),
  ];
}
