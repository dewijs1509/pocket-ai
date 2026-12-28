import {v4 as uuidv4} from 'uuid';

import {buildChunks, searchChunks} from './documents';
import {buildTextMessages} from './inference';
import type {InferenceLike} from './inference';
import type {
  PocketDocument,
  ResearchNote,
  ResearchSource,
  ResearchStep,
} from './types';

/**
 * Research Mode uses deterministic, local lexical retrieval over user-supplied
 * documents. Every displayed source is an actual retrieved chunk; the prompt
 * forbids inventing citations. If no documents are supplied or no chunk
 * matches, the answer is explicitly labelled as model knowledge, not as a
 * source-backed claim.
 */

export const RESEARCH_SYSTEM_PROMPT = `Je bent een voorzichtige onderzoeksassistent die volledig lokaal op een smartphone draait.
Regels:
1. Gebruik voor beweringen over de aangeleverde bronnen uitsluitend de genummerde bronfragmenten hieronder.
2. Verwijs naar een bron met het bronnummer, bijvoorbeeld [1]. Verzin nooit bronnen, citaten of nummers.
3. Als de bronnen het antwoord niet bevatten, zeg dat duidelijk. Je mag daarna aparte algemene modelkennis geven, maar label dat als "Aanvulling uit modelkennis (geen bron)".
4. Maak geen bronvermelding voor iets wat niet in de fragmenten staat.
5. Antwoord in de taal van de vraag. Wees gestructureerd en beknopt.`;

export function buildResearchPrompt(
  question: string,
  sources: ResearchSource[],
): string {
  if (sources.length === 0) {
    return `Er zijn geen bruikbare bronfragmenten gevonden of geselecteerd.
Beantwoord de vraag hieronder met algemene modelkennis. Zet bovenaan: "Geen brondekking: dit antwoord komt uit modelkennis, niet uit je documenten."
Vraag: ${question}`;
  }
  const blocks = sources
    .map(
      (source, index) =>
        `[${index + 1}] Bestand: ${source.docName} · fragment ${source.chunkIndex + 1}\n${source.excerpt}`,
    )
    .join('\n\n');
  return `Bronfragmenten:\n\n${blocks}\n\nVraag: ${question}`;
}

export function collectSources(
  documents: PocketDocument[],
  question: string,
  topK = 5,
): ResearchSource[] {
  const chunks = documents.flatMap(doc => buildChunks(doc));
  return searchChunks(chunks, question, topK).map(hit => ({
    docId: hit.chunk.docId,
    docName: hit.chunk.docName,
    chunkIndex: hit.chunk.index,
    excerpt: hit.excerpt,
    score: Math.round(hit.score * 1000) / 1000,
  }));
}

export interface RunResearchOptions {
  question: string;
  documents: PocketDocument[];
  inference: InferenceLike;
  topK?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export const RESEARCH_PLANNER_SYSTEM_PROMPT = `Je bent een onderzoeksplanner voor een lokale AI-assistent.
Splits de onderzoeksvraag op in precies 3 korte, concrete deelvragen die samen de vraag beantwoorden.
Regels:
1. Gebruik alleen de vraag; doe geen bronclaims en verzin geen feiten.
2. Zet elke deelvraag op een eigen regel, zonder nummering, opsommingstekens of uitleg.
3. Houd elke deelvraag onder 160 tekens en schrijf in dezelfde taal als de vraag.`;

/** Keep only clean, unique subquestions from planner output. */
export function parseSubQuestions(text: string, max = 3): string[] {
  const lines = (text ?? '')
    .split(/\r?\n/)
    .flatMap(line => {
      const inline = line.split(/\s+(?=\d+[.)]\s)/);
      return inline.length > 1 ? inline : [line];
    })
    .map(line =>
      line
        .trim()
        .replace(/^#{1,6}\s+/, '')
        .replace(/^(?:[-*•]+|\d+[.)])\s*/, '')
        .replace(/^["'“”]+|["'“”]+$/g, '')
        .trim(),
    )
    .filter(
      line =>
        line.length >= 5 &&
        line.length <= 240 &&
        !line.endsWith(':') &&
        !/^deelvragen?:?$/i.test(line),
    );
  const seen = new Set<string>();
  const result: string[] = [];
  for (const line of lines) {
    const key = line.toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(line);
    if (result.length >= max) {
      break;
    }
  }
  return result;
}

/** Merge sources from several subquestions, keeping the best score per chunk. */
export function mergeSources(
  sourceLists: ResearchSource[][],
  limit = 10,
): ResearchSource[] {
  const byKey = new Map<string, ResearchSource>();
  const order: string[] = [];
  for (const list of sourceLists) {
    for (const source of list) {
      const key = `${source.docId}::${source.chunkIndex}`;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, source);
        order.push(key);
      } else if (source.score > existing.score) {
        byKey.set(key, source);
      }
    }
  }
  return order
    .map(key => byKey.get(key))
    .filter((source): source is ResearchSource => Boolean(source))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function buildSynthesisPrompt(
  question: string,
  sources: ResearchSource[],
  findings: Array<{question: string; answer: string}>,
): string {
  const findingBlock = findings
    .map(
      (finding, index) =>
        `Deelvraag ${index + 1}: ${finding.question}\nTussenantwoord: ${finding.answer}`,
    )
    .join('\n\n');
  if (sources.length === 0) {
    return `Er zijn geen bruikbare bronfragmenten gevonden in de documenten.
Beantwoord de oorspronkelijke vraag met algemene modelkennis. Zet bovenaan: "Geen brondekking: dit antwoord komt uit modelkennis, niet uit je documenten."
Gebruik de tussenantwoorden alleen als hulpmiddel en doe geen bronclaims.

Tussenantwoorden:
${findingBlock}

Oorspronkelijke vraag: ${question}`;
  }
  const blocks = sources
    .map(
      (source, index) =>
        `[${index + 1}] Bestand: ${source.docName} · fragment ${source.chunkIndex + 1}\n${source.excerpt}`,
    )
    .join('\n\n');
  return `Bronfragmenten:

${blocks}

Tussenantwoorden van deelvragen (hulpmiddel; citeer alleen de genummerde bronfragmenten hierboven):
${findingBlock}

Oorspronkelijke vraag: ${question}

Geef één samenhangend eindantwoord op de oorspronkelijke vraag. Verwijs naar bronfragmenten met [1], [2], enzovoort. Zeg duidelijk wat de bronnen niet dekken.`;
}

export interface RunDeepResearchOptions extends RunResearchOptions {
  /** Number of subquestions to plan (1-4). */
  subQuestionCount?: number;
  /** Token budget per subquestion answer. */
  subMaxTokens?: number;
}

/**
 * Multi-step local research:
 * 1. the model plans up to three subquestions (model knowledge, no sources),
 * 2. each subquestion retrieves its own chunks and is answered separately,
 * 3. the model synthesises one final answer over the merged, de-duplicated sources.
 * All inference and retrieval stay on the device.
 */
export async function runDeepResearch({
  question,
  documents,
  inference,
  topK = 4,
  maxTokens = 768,
  signal,
  subQuestionCount = 3,
  subMaxTokens = 384,
}: RunDeepResearchOptions): Promise<ResearchNote> {
  const cleanQuestion = question.trim();
  if (!cleanQuestion) {
    throw new Error('Typ eerst een onderzoeksvraag.');
  }
  const maxSub = Math.min(4, Math.max(1, Math.trunc(subQuestionCount)));
  const steps: ResearchStep[] = [];
  let planText = '';
  let modelName: string | undefined;
  try {
    const planResult = await inference.complete({
      messages: buildTextMessages(
        RESEARCH_PLANNER_SYSTEM_PROMPT,
        cleanQuestion,
      ),
      temperature: 0.3,
      topP: 0.9,
      maxTokens: 220,
      signal,
    });
    planText = planResult.content.trim();
    modelName = planResult.modelName;
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    planText = '';
  }
  let subQuestions = parseSubQuestions(planText, maxSub);
  let planAnswer = planText;
  if (subQuestions.length === 0) {
    subQuestions = [cleanQuestion];
    planAnswer = `${
      planText ? `${planText}\n\n` : ''
    }Geen geldige deelvragen herkend; de hoofdvraag is als één deelvraag gebruikt.`;
  }
  steps.push({
    id: uuidv4(),
    kind: 'plan',
    title: 'Onderzoeksplan (modelkennis, geen bron)',
    answer: planAnswer || 'Geen plan opgesteld.',
    sources: [],
    sourceBound: false,
  });

  const findings: Array<{question: string; answer: string}> = [];
  const sourceLists: ResearchSource[][] = [];
  let lastError: unknown = null;
  for (let index = 0; index < subQuestions.length; index += 1) {
    const subQuestion = subQuestions[index];
    const sources = collectSources(documents, subQuestion, topK);
    sourceLists.push(sources);
    try {
      const result = await inference.complete({
        messages: buildTextMessages(
          RESEARCH_SYSTEM_PROMPT,
          buildResearchPrompt(subQuestion, sources),
        ),
        temperature: 0.2,
        topP: 0.9,
        maxTokens: subMaxTokens,
        signal,
      });
      const answer = result.content.trim();
      modelName = modelName || result.modelName;
      findings.push({question: subQuestion, answer});
      steps.push({
        id: uuidv4(),
        kind: 'subquestion',
        title: `Deelvraag ${index + 1}`,
        question: subQuestion,
        answer,
        sources,
        sourceBound: sources.length > 0,
      });
    } catch (error) {
      if (signal?.aborted) {
        throw error;
      }
      lastError = error;
      steps.push({
        id: uuidv4(),
        kind: 'subquestion',
        title: `Deelvraag ${index + 1} (mislukt)`,
        question: subQuestion,
        answer: `Deze deelvraag is mislukt: ${
          error instanceof Error ? error.message : String(error)
        }`,
        sources,
        sourceBound: false,
      });
    }
  }
  if (findings.length === 0) {
    throw new Error(
      `Geen enkele deelvraag leverde een antwoord op. ${
        lastError instanceof Error ? lastError.message : ''
      }`.trim(),
    );
  }
  const mergedSources = mergeSources(sourceLists, 10);
  const synthesisResult = await inference.complete({
    messages: buildTextMessages(
      RESEARCH_SYSTEM_PROMPT,
      buildSynthesisPrompt(cleanQuestion, mergedSources, findings),
    ),
    temperature: 0.2,
    topP: 0.9,
    maxTokens,
    signal,
  });
  const finalAnswer = synthesisResult.content.trim();
  modelName = synthesisResult.modelName || modelName;
  steps.push({
    id: uuidv4(),
    kind: 'synthesis',
    title: 'Synthese',
    answer: finalAnswer,
    sources: mergedSources,
    sourceBound: mergedSources.length > 0,
  });
  return {
    id: uuidv4(),
    question: cleanQuestion,
    answer: finalAnswer,
    sources: mergedSources,
    modelName,
    createdAt: Date.now(),
    sourceBound: mergedSources.length > 0,
    depth: 'deep',
    steps,
  };
}

export async function runResearch({
  question,
  documents,
  inference,
  topK = 5,
  maxTokens = 768,
  signal,
}: RunResearchOptions): Promise<ResearchNote> {
  const cleanQuestion = question.trim();
  if (!cleanQuestion) {
    throw new Error('Typ eerst een onderzoeksvraag.');
  }
  const sources = collectSources(documents, cleanQuestion, topK);
  const prompt = buildResearchPrompt(cleanQuestion, sources);
  const result = await inference.complete({
    messages: buildTextMessages(RESEARCH_SYSTEM_PROMPT, prompt),
    temperature: 0.2,
    topP: 0.9,
    maxTokens,
    signal,
  });
  return {
    id: uuidv4(),
    question: cleanQuestion,
    answer: result.content.trim(),
    sources,
    modelName: result.modelName,
    createdAt: Date.now(),
    sourceBound: sources.length > 0,
  };
}

/**
 * Ask a question about one document. Uses the same retrieval path as Research
 * Mode so answers are grounded in actual excerpts from that file.
 */
export async function askDocument(
  document: PocketDocument,
  question: string,
  inference: InferenceLike,
  signal?: AbortSignal,
): Promise<ResearchNote> {
  return runResearch({
    question,
    documents: [document],
    inference,
    topK: 4,
    signal,
  });
}

export function formatResearchMarkdown(note: ResearchNote): string {
  const subCount =
    note.steps?.filter(step => step.kind === 'subquestion').length ?? 0;
  const lines: string[] = [
    `# ${note.question}`,
    '',
    note.sourceBound
      ? '_Antwoord met brondekking uit lokale documenten._'
      : '_Geen brondekking: dit antwoord komt uit modelkennis, niet uit documenten._',
    '',
  ];
  if (note.depth === 'deep') {
    lines.push(
      `_Diepgaand lokaal onderzoek: planning, ${subCount} deelvra${
        subCount === 1 ? 'ag' : 'gen'
      } en synthese._`,
      '',
    );
  }
  lines.push(note.answer, '');
  const visibleSteps = (note.steps ?? []).filter(
    step => step.kind !== 'synthesis',
  );
  if (visibleSteps.length > 0) {
    lines.push('## Onderzoeksstappen', '');
    visibleSteps.forEach(step => {
      lines.push(`### ${step.title}`, '');
      if (step.question) {
        lines.push(`**Deelvraag:** ${step.question}`, '');
      }
      lines.push(step.answer, '');
      if (step.kind === 'subquestion' && step.sources.length > 0) {
        const refs = step.sources
          .map(
            source => `${source.docName} · fragment ${source.chunkIndex + 1}`,
          )
          .join('; ');
        lines.push(`_Lokale fragmenten: ${refs}_`, '');
      }
    });
  }
  if (note.sources.length > 0) {
    lines.push('## Bronnen', '');
    note.sources.forEach((source, index) => {
      lines.push(
        `${index + 1}. **${source.docName}** · fragment ${source.chunkIndex + 1}`,
        `   > ${source.excerpt.replace(/\n/g, ' ')}`,
        '',
      );
    });
  }
  if (note.modelName) {
    lines.push('', `_Lokaal model: ${note.modelName}_`);
  }
  return lines.join('\n');
}
