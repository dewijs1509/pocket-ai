import {runPocketAgent, parseToolArguments} from '../agentRunner';
import {completeWithEngine, buildCompletionParams} from '../inference';
import type {InferenceLike} from '../inference';
import type {PocketInferenceRequest, PocketInferenceResult} from '../types';
import {
  buildResearchPrompt,
  collectSources,
  formatResearchMarkdown,
  mergeSources,
  parseSubQuestions,
  runDeepResearch,
  runResearch,
} from '../research';
import {
  defaultWorkflows,
  evaluateCondition,
  executeWorkflow,
  renderTemplate,
  validateWorkflow,
} from '../workflows';
import type {WorkflowContext} from '../workflows';
import type {PocketDocument, WorkflowDefinition} from '../types';

const doc: PocketDocument = {
  id: 'doc-1',
  name: 'notulen.md',
  kind: 'markdown',
  mime: 'text/markdown',
  uri: '/docs/notulen.md',
  sizeBytes: 100,
  addedAt: 1,
  chunkCount: 1,
  preview: '',
  tags: [],
  text: 'Het budget voor 2027 is vastgesteld op 42.000 euro. De deadline is 1 maart.',
  charCount: 76,

  source: 'import',
};

function fakeInference(
  responses: Array<Partial<PocketInferenceResult> & {throws?: string}>,
): InferenceLike & {requests: PocketInferenceRequest[]} {
  const requests: PocketInferenceRequest[] = [];
  let index = 0;
  return {
    requests,
    async complete(request) {
      requests.push(request);
      const response = responses[Math.min(index, responses.length - 1)];
      index += 1;
      if (response.throws) {
        throw new Error(response.throws);
      }
      return {
        content: '',
        toolCalls: [],
        durationMs: 1,
        modelName: 'test-model',
        engineLabel: 'test-engine',
        ...response,
      };
    },
  };
}

describe('pocket inference adapter', () => {
  it('builds completion params with local defaults', () => {
    const params = buildCompletionParams({
      messages: [{role: 'user', content: 'Hoi'}],
      maxTokens: 100,
    });
    expect(params).toMatchObject({
      temperature: 0.7,
      top_p: 0.9,
      n_predict: 100,
      enable_thinking: false,
    });
  });

  it('streams cumulative content deltas from a fake engine', async () => {
    const tokens: string[] = [];
    const engine = {
      async completion(_params: any, onData: (data: any) => void) {
        onData({token: 'Hal', content: 'Hal'});
        onData({token: 'lo', content: 'Hallo'});
        return {
          content: 'Hallo',
          timings: {prompt_n: 3, predicted_n: 2, predicted_per_second: 12.5},
        };
      },
    };
    const result = await completeWithEngine(
      engine as any,
      new AbortController().signal,
      {
        messages: [{role: 'user', content: 'Hi'}],
        onToken: token => tokens.push(token),
      },
      {modelName: 'demo', engineLabel: 'test'},
    );
    expect(tokens.join('')).toBe('Hallo');
    expect(result.content).toBe('Hallo');
    expect(result.promptTokens).toBe(3);
    expect(result.predictedTokens).toBe(2);
    expect(result.tokensPerSecond).toBe(12.5);
  });

  it('normalizes tool calls and refuses aborted generation', async () => {
    const engine = {
      async completion() {
        return {
          content: '',
          tool_calls: [
            {function: {name: 'list_files', arguments: {path: 'src'}}},
          ],
        };
      },
    };
    const result = await completeWithEngine(
      engine as any,
      new AbortController().signal,
      {messages: [{role: 'user', content: 'x'}]},
      {engineLabel: 'test', seed: 7},
    );
    expect(result.toolCalls[0]).toMatchObject({
      name: 'list_files',
      arguments: '{"path":"src"}',
    });
    const controller = new AbortController();
    controller.abort();
    await expect(
      completeWithEngine(
        engine as any,
        controller.signal,
        {messages: [{role: 'user', content: 'x'}]},
        {engineLabel: 'test'},
      ),
    ).rejects.toThrow('Generatie gestopt');
  });
});

describe('pocket agent runner', () => {
  const definition = {
    name: 'Tester',
    role: 'test',
    systemPrompt: '',
    temperature: 0.2,
    topP: 0.9,
    maxTokens: 256,
    maxSteps: 4,
    memoryEnabled: true,
    memoryNotes: 'Onthoud: project X.',
  };

  it('parses tool arguments and fences', () => {
    expect(parseToolArguments('{"a":1}')).toEqual({a: 1});
    expect(parseToolArguments('')).toEqual({});
    expect(parseToolArguments('```json\n{"b":2}\n```')).toEqual({b: 2});
    expect(parseToolArguments('nonsense')).toEqual({});
  });

  it('runs a tool loop and returns the final answer', async () => {
    const inference = fakeInference([
      {
        toolCalls: [
          {
            id: 'call_1',
            name: 'search_documents',
            arguments: '{"query":"budget"}',
          },
        ],
      },
      {content: 'Het budget is 42.000 euro.'},
    ]);
    const called: string[] = [];
    const events: string[] = [];
    const result = await runPocketAgent({
      definition,
      input: 'Wat is het budget?',
      inference,
      tools: [
        {
          type: 'function',
          function: {
            name: 'search_documents',
            description: 'x',
            parameters: {},
          },
        },
      ],
      executeTool: async (name, args, step) => {
        called.push(`${name}:${args.query}:${step}`);
        return '[1] notulen.md: budget 42.000 euro';
      },
      onEvent: event => events.push(event.type),
    });
    expect(called).toEqual(['search_documents:budget:1']);
    expect(result.finalText).toBe('Het budget is 42.000 euro.');
    expect(result.steps).toBe(2);
    expect(result.toolCalls).toHaveLength(1);
    expect(result.hitMaxSteps).toBe(false);
    expect(events).toContain('tool_started');
    expect(events).toContain('tool_finished');
    const secondRequest = inference.requests[1];
    expect(secondRequest.messages.some(m => m.role === 'tool')).toBe(true);
    expect(secondRequest.messages[0].content).toContain('Onthoud: project X.');
  });

  it('reports max steps and handles tool errors and aborts', async () => {
    const inference = fakeInference([
      {
        toolCalls: [{id: 'c1', name: 'broken', arguments: 'not json'}],
      },
    ]);
    const result = await runPocketAgent({
      definition: {...definition, maxSteps: 2},
      input: 'x',
      inference,
      tools: [],
      executeTool: async () => {
        throw new Error('mislukt');
      },
    });
    expect(result.hitMaxSteps).toBe(true);
    expect(result.toolCalls[0].result).toContain('Fout: mislukt');
    const controller = new AbortController();
    controller.abort();
    await expect(
      runPocketAgent({
        definition,
        input: 'x',
        inference,
        tools: [],
        executeTool: async () => '',
        signal: controller.signal,
      }),
    ).rejects.toThrow('Agent gestopt');
  });
});

describe('pocket research mode', () => {
  it('collects actual document sources and labels source-bound prompts', () => {
    const sources = collectSources([doc], 'Wat is het budget voor 2027?');
    expect(sources.length).toBeGreaterThan(0);
    expect(sources[0].docName).toBe('notulen.md');
    expect(sources[0].excerpt).toContain('42.000');
    const prompt = buildResearchPrompt('Wat is het budget?', sources);
    expect(prompt).toContain('[1] Bestand: notulen.md');
    const emptyPrompt = buildResearchPrompt('Vraag', []);
    expect(emptyPrompt).toContain('Geen brondekking');
  });

  it('runs research and formats a markdown note with sources', async () => {
    const inference = fakeInference([
      {content: 'Het budget is 42.000 euro [1].', modelName: 'lokaal-model'},
    ]);
    const note = await runResearch({
      question: 'Wat is het budget?',
      documents: [doc],
      inference,
    });
    expect(note.sourceBound).toBe(true);
    expect(note.answer).toContain('[1]');
    expect(note.sources.length).toBeGreaterThan(0);
    expect(inference.requests[0].temperature).toBe(0.2);
    const markdown = formatResearchMarkdown(note);
    expect(markdown).toContain('# Wat is het budget?');
    expect(markdown).toContain('## Bronnen');
    expect(markdown).toContain('notulen.md');
    await expect(
      runResearch({question: '  ', documents: [doc], inference}),
    ).rejects.toThrow('onderzoeksvraag');
  });

  it('parses and merges deep research planning output', () => {
    expect(
      parseSubQuestions(
        "1. Wat is het budget?\n2) Welke risico's zijn er?\n- wat is het budget?\n3. Wie beslist?\n4. Extra vraag?",
      ),
    ).toEqual([
      'Wat is het budget?',
      "Welke risico's zijn er?",
      'Wie beslist?',
    ]);
    expect(parseSubQuestions('Deelvragen:\n- A\n- B')).toEqual([]);
    expect(
      parseSubQuestions('1. Eerste vraag? 2. Tweede vraag? 3. Derde vraag?'),
    ).toEqual(['Eerste vraag?', 'Tweede vraag?', 'Derde vraag?']);
    const merged = mergeSources([
      [
        {docId: 'a', docName: 'a.md', chunkIndex: 0, excerpt: 'x', score: 0.4},
        {docId: 'b', docName: 'b.md', chunkIndex: 1, excerpt: 'y', score: 0.9},
      ],
      [
        {docId: 'a', docName: 'a.md', chunkIndex: 0, excerpt: 'x', score: 0.8},
        {docId: 'c', docName: 'c.md', chunkIndex: 0, excerpt: 'z', score: 0.2},
      ],
    ]);
    expect(merged.map(item => `${item.docId}:${item.score}`)).toEqual([
      'b:0.9',
      'a:0.8',
      'c:0.2',
    ]);
  });

  it('runs multi-step deep research with planning, subanswers and synthesis', async () => {
    const inference = fakeInference([
      {
        content:
          '1. Wat is het budget?\n2. Wanneer is de deadline?\n3. Wie beslist er?',
      },
      {content: 'Het budget is 42.000 euro [1].', modelName: 'lokaal-model'},
      {content: 'De deadline is 1 maart [1].'},
      {content: 'Niet in de bronnen; aanvulling uit modelkennis.'},
      {
        content: 'Het budget is 42.000 euro en de deadline is 1 maart [1].',
        modelName: 'lokaal-model',
      },
    ]);
    const note = await runDeepResearch({
      question: 'Wat is het budget en de deadline?',
      documents: [doc],
      inference,
    });
    expect(note.depth).toBe('deep');
    expect(note.sourceBound).toBe(true);
    expect(note.answer).toContain('[1]');
    expect(note.sources.length).toBeGreaterThan(0);
    expect(note.steps?.map(step => step.kind)).toEqual([
      'plan',
      'subquestion',
      'subquestion',
      'subquestion',
      'synthesis',
    ]);
    expect(note.steps?.[0].sourceBound).toBe(false);
    expect(note.steps?.[1].question).toBe('Wat is het budget?');
    expect(note.steps?.[3].sourceBound).toBe(false);
    expect(inference.requests).toHaveLength(5);
    expect(inference.requests[0].maxTokens).toBe(220);
    expect(inference.requests[1].maxTokens).toBe(384);
    expect(inference.requests[4].maxTokens).toBe(768);
    expect(inference.requests[4].messages[1].content).toContain(
      'Tussenantwoorden',
    );
    const markdown = formatResearchMarkdown(note);
    expect(markdown).toContain('Diepgaand lokaal onderzoek');
    expect(markdown).toContain('## Onderzoeksstappen');
    expect(markdown).toContain('### Deelvraag 1');
    expect(markdown).not.toContain('### Synthese');
  });

  it('falls back to the main question when planning output is unusable', async () => {
    const inference = fakeInference([
      {content: 'Deelvragen:'},
      {content: 'Antwoord [1].'},
      {content: 'Synthese [1].'},
    ]);
    const note = await runDeepResearch({
      question: 'Wat is het budget?',
      documents: [doc],
      inference,
    });
    expect(inference.requests).toHaveLength(3);
    expect(
      note.steps?.filter(step => step.kind === 'subquestion'),
    ).toHaveLength(1);
    expect(note.steps?.[0].answer).toMatch(
      /hoofdvraag is als één deelvraag gebruikt/,
    );
    expect(note.steps?.[1].question).toBe('Wat is het budget?');
    expect(note.depth).toBe('deep');
  });

  it('continues deep research after one failed subquestion and reports the failure', async () => {
    const inference = fakeInference([
      {content: '1. Vraag over budget?\n2. Vraag over deadline?'},
      {throws: 'context te groot'},
      {content: 'Deadline is 1 maart [1].'},
      {content: 'Eindantwoord [1].'},
    ]);
    const note = await runDeepResearch({
      question: 'Budget en deadline?',
      documents: [doc],
      inference,
    });
    const subSteps =
      note.steps?.filter(step => step.kind === 'subquestion') ?? [];
    expect(subSteps).toHaveLength(2);
    expect(subSteps[0].title).toMatch(/mislukt/);
    expect(subSteps[0].answer).toMatch(/context te groot/);
    expect(subSteps[0].sourceBound).toBe(false);
    expect(subSteps[1].sourceBound).toBe(true);
    expect(note.answer).toContain('Eindantwoord');
    const allFail = fakeInference([
      {content: '1. Enige deelvraag?'},
      {throws: 'engine kapot'},
      {throws: 'engine kapot'},
    ]);
    await expect(
      runDeepResearch({
        question: 'Vraag?',
        documents: [doc],
        inference: allFail,
      }),
    ).rejects.toThrow(/Geen enkele deelvraag/);
  });

  it('labels notes without sources as model knowledge', async () => {
    const emptyDoc = {...doc, text: 'niets relevants'};
    const inference = fakeInference([{content: 'Geen brondekking: ...'}]);
    const note = await runResearch({
      question: 'xylofoon',
      documents: [emptyDoc],
      inference,
    });
    expect(note.sourceBound).toBe(false);
    expect(formatResearchMarkdown(note)).toContain('Geen brondekking');
  });
});

describe('pocket workflows', () => {
  const baseWorkflow = (): WorkflowDefinition => ({
    id: 'wf',
    name: 'Test workflow',
    description: '',
    builtIn: false,
    createdAt: 1,
    updatedAt: 1,
    steps: [
      {id: 's1', kind: 'input', title: '1. Invoer', config: ''},
      {
        id: 's2',
        kind: 'prompt',
        title: '2. AI',
        config: 'Vat samen: {{previous}}',
      },
      {id: 's3', kind: 'save', title: '3. Opslaan', config: 'Samenvatting'},
    ],
  });

  const makeContext = (): WorkflowContext & {saved: string[]} => {
    const saved: string[] = [];
    return {
      saved,
      getDocumentText: async () => ({
        name: 'doc.md',
        text: 'documenttekst',
        kind: 'markdown',
      }),
      transcribeDocument: async () => 'transcript',
      getProjectContext: async () => 'projectcontext',
      runPrompt: async (instruction, input) =>
        `antwoord op ${input} (${instruction})`,
      runAgent: async (_id, input) => `agent: ${input}`,
      runResearch: async question => `research: ${question}`,
      saveOutput: async (title, content) => {
        saved.push(`${title}:${content}`);
      },
    };
  };

  it('validates workflows and renders templates', () => {
    expect(
      renderTemplate('{{ input }} / {{previous}} / {{document}}', {
        input: 'A',
        previous: 'B',
        document: 'C',
      }),
    ).toBe('A / B / C');
    const errors = validateWorkflow({
      ...baseWorkflow(),
      name: ' ',
      steps: [
        {id: 'a', kind: 'agent', title: 'Agent', config: ''},
        {id: 'b', kind: 'prompt', title: 'Prompt', config: ' '},
        {id: 'c', kind: 'research', title: 'Research', config: ''},
      ],
    });
    expect(errors.length).toBeGreaterThanOrEqual(4);
    expect(defaultWorkflows(5)).toHaveLength(6);
    expect(
      defaultWorkflows(5).find(
        item => item.id === 'builtin-conditional-summary',
      )?.steps[1].condition?.operator,
    ).toBe('contains');
    const conditionErrors = validateWorkflow({
      ...baseWorkflow(),
      steps: [{id: 'c', kind: 'condition', title: 'Check', config: ''}],
    });
    expect(conditionErrors.some(error => /voorwaarde/i.test(error))).toBe(true);
  });

  it('executes steps in order and saves the final output', async () => {
    const context = makeContext();
    const result = await executeWorkflow(
      baseWorkflow(),
      {text: 'Hallo wereld'},
      context,
    );
    expect(result.status).toBe('success');
    expect(result.steps.map(step => step.status)).toEqual([
      'success',
      'success',
      'success',
    ]);
    expect(result.finalOutput).toBe(
      'antwoord op Hallo wereld (Vat samen: Hallo wereld)',
    );
    expect(context.saved).toEqual([`Samenvatting:${result.finalOutput}`]);
  });

  it('stops, marks later steps as skipped and reports the error', async () => {
    const context = makeContext();
    context.runPrompt = async () => {
      throw new Error('model niet geladen');
    };
    const result = await executeWorkflow(
      baseWorkflow(),
      {text: 'iets'},
      context,
    );
    expect(result.status).toBe('error');
    expect(result.steps.map(step => step.status)).toEqual([
      'success',
      'error',
      'skipped',
    ]);
    expect(result.steps[1].error).toBe('model niet geladen');
  });

  it('evaluates condition operators without case sensitivity', () => {
    expect(
      evaluateCondition(
        {operator: 'contains', value: 'geheim'},
        'Dit is GEHEIM',
      ).passed,
    ).toBe(true);
    expect(
      evaluateCondition({operator: 'contains', value: ''}, 'tekst').passed,
    ).toBe(false);
    expect(
      evaluateCondition({operator: 'not_contains', value: 'geheim'}, 'openbaar')
        .passed,
    ).toBe(true);
    expect(
      evaluateCondition({operator: 'equals', value: 'JA'}, ' ja ').passed,
    ).toBe(true);
    expect(
      evaluateCondition({operator: 'not_equals', value: 'ja'}, 'nee').passed,
    ).toBe(true);
    expect(evaluateCondition({operator: 'empty'}, '   ').passed).toBe(true);
    expect(evaluateCondition({operator: 'not_empty'}, 'x').passed).toBe(true);
    expect(evaluateCondition({operator: 'not_empty'}, '').passed).toBe(false);
  });

  it('stops after a false condition and keeps the previous output intact', async () => {
    const flow: WorkflowDefinition = {
      ...baseWorkflow(),
      steps: [
        {id: 'in', kind: 'input', title: 'Invoer', config: ''},
        {
          id: 'check',
          kind: 'condition',
          title: 'Check',
          config: '',
          condition: {
            operator: 'contains',
            value: 'belangrijk',
            stopOnFalse: true,
          },
        },
        {
          id: 'pr',
          kind: 'prompt',
          title: 'Prompt',
          config: 'Vat samen: {{previous}}',
        },
        {id: 'sv', kind: 'save', title: 'Opslaan', config: 'Resultaat'},
      ],
    };
    const stopped = await executeWorkflow(
      flow,
      {text: 'gewone notitie'},
      makeContext(),
    );
    expect(stopped.status).toBe('success');
    expect(stopped.steps.map(step => step.status)).toEqual([
      'success',
      'success',
      'skipped',
      'skipped',
    ]);
    expect(stopped.steps[1].output).toMatch(/onwaar/);
    expect(stopped.steps[1].output).toMatch(/overgeslagen/);

    const passed = await executeWorkflow(
      flow,
      {text: 'dit is belangrijk'},
      makeContext(),
    );
    expect(passed.steps.map(step => step.status)).toEqual([
      'success',
      'success',
      'success',
      'success',
    ]);
    expect(passed.finalOutput).toBe(
      'antwoord op dit is belangrijk (Vat samen: dit is belangrijk)',
    );
  });

  it('continues after a false condition when stopOnFalse is disabled', async () => {
    const flow: WorkflowDefinition = {
      ...baseWorkflow(),
      steps: [
        {id: 'in', kind: 'input', title: 'Invoer', config: ''},
        {
          id: 'check',
          kind: 'condition',
          title: 'Check',
          config: '',
          condition: {
            operator: 'contains',
            value: 'geheim',
            stopOnFalse: false,
          },
        },
        {
          id: 'pr',
          kind: 'prompt',
          title: 'Prompt',
          config: 'Vat samen: {{previous}}',
        },
      ],
    };
    const result = await executeWorkflow(
      flow,
      {text: 'openbaar'},
      makeContext(),
    );
    expect(result.status).toBe('success');
    expect(result.steps.map(step => step.status)).toEqual([
      'success',
      'success',
      'success',
    ]);
    expect(result.steps[1].output).toMatch(/onwaar/);
    expect(result.finalOutput).toBe(
      'antwoord op openbaar (Vat samen: openbaar)',
    );
  });

  it('requires input and readable documents before AI steps', async () => {
    const inputRequired = await executeWorkflow(
      baseWorkflow(),
      {},
      makeContext(),
    );
    expect(inputRequired.status).toBe('error');
    expect(inputRequired.steps[0].error).toMatch(/invoer nodig/);

    const documentFlow: WorkflowDefinition = {
      ...baseWorkflow(),
      steps: [{id: 'd', kind: 'document', title: 'Doc', config: ''}],
    };
    const context = makeContext();
    context.getDocumentText = async () => ({
      name: 'leeg.txt',
      text: ' ',
      kind: 'text',
    });
    const empty = await executeWorkflow(documentFlow, {}, context);
    expect(empty.steps[0].error).toMatch(/geen leesbare tekst/);
  });
});
