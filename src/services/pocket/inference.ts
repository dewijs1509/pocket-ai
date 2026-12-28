import {modelStore} from '../../store';
import type {
  CompletionEngine,
  CompletionStreamData,
} from '../../utils/completionTypes';
import type {ApiCompletionParams} from '../../utils/completionTypes';
import {ModelOrigin} from '../../utils/types';

import type {
  InferenceMessage,
  PocketInferenceRequest,
  PocketInferenceResult,
} from './types';

/**
 * Local inference abstraction for POCKET AI features (agents, research,
 * workflows, coding). The existing chat pipeline keeps using its own
 * generation lease directly; this adapter adds a narrow, testable surface on
 * top of the same `modelStore` engine and lease.
 *
 * Only local models are allowed here. If the active model is a remote
 * OpenAI-compatible server configured in the legacy Settings screen, POCKET
 * features refuse to run instead of silently sending prompts over the network.
 */

export class PocketInferenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PocketInferenceError';
  }
}

export function assertLocalModelReady(): void {
  const active = modelStore.activeModel;
  if (!active) {
    throw new PocketInferenceError(
      'Er is geen model geladen. Kies of laad een lokaal model in Model Center.',
    );
  }
  if (active.origin === ModelOrigin.REMOTE) {
    throw new PocketInferenceError(
      'POCKET-agentfuncties gebruiken alleen lokale modellen. Selecteer een lokaal model; externe servers zijn hier uitgeschakeld.',
    );
  }
  if (!modelStore.engine) {
    throw new PocketInferenceError(
      'Het geselecteerde model is nog niet geladen. Wacht tot het laden klaar is of laad het opnieuw.',
    );
  }
}

export function buildCompletionParams(
  request: PocketInferenceRequest,
): ApiCompletionParams {
  const params: ApiCompletionParams = {
    messages: request.messages as unknown as ApiCompletionParams['messages'],
    temperature: request.temperature ?? 0.7,
    top_p: request.topP ?? 0.9,
    n_predict: request.maxTokens ?? 512,
    stop: request.stop,
    // POCKET utility tasks do not need chain-of-thought; disabling it on
    // models that support the hint saves time and context. Reasoning models
    // that ignore the hint still return their normal result.
    enable_thinking: false,
  };
  if (request.tools && request.tools.length > 0) {
    params.tools = request.tools as unknown as ApiCompletionParams['tools'];
  }
  return params;
}

function normalizeToolCalls(
  raw:
    | Array<{
        id?: string | null;
        function?: {name?: string; arguments?: unknown};
      }>
    | undefined,
  seed: number,
): Array<{id: string; name: string; arguments: string}> {
  if (!raw || raw.length === 0) {
    return [];
  }
  return raw.map((call, index) => {
    const args = call.function?.arguments;
    return {
      id: call.id || `pocket_call_${seed}_${index}`,
      name: call.function?.name ?? '',
      arguments: typeof args === 'string' ? args : JSON.stringify(args ?? {}),
    };
  });
}

/**
 * Run one completion on an already acquired engine. Exported separately so
 * unit tests can drive it with a fake engine without MobX or native modules.
 */
export async function completeWithEngine(
  engine: CompletionEngine,
  signal: AbortSignal,
  request: PocketInferenceRequest,
  context: {modelName?: string; engineLabel: string; seed?: number},
): Promise<PocketInferenceResult> {
  if (signal.aborted) {
    throw new PocketInferenceError('Generatie gestopt.');
  }
  const params = buildCompletionParams(request);
  const startedAt = Date.now();
  let firstTokenAt: number | undefined;
  let streamedContent = '';
  const onAbort = () => {
    engine.stopCompletion?.().catch(() => {});
  };
  signal.addEventListener('abort', onAbort, {once: true});

  try {
    const result = await engine.completion(
      params,
      (data: CompletionStreamData) => {
        if (signal.aborted || !request.onToken) {
          return;
        }
        // llama.rn reports cumulative `content`; remote engines report chunks.
        // Prefer a true delta and fall back to the token when no cumulative
        // content is available.
        let delta = '';
        const cumulative = data.content ?? '';
        if (cumulative.length > 0) {
          if (cumulative.startsWith(streamedContent)) {
            delta = cumulative.slice(streamedContent.length);
            streamedContent = cumulative;
          } else if (cumulative !== streamedContent) {
            delta = data.token ?? cumulative;
            streamedContent = cumulative;
          }
        } else if (data.token) {
          delta = data.token;
          streamedContent += data.token;
        }
        if (delta.length > 0) {
          if (firstTokenAt === undefined) {
            firstTokenAt = Date.now();
          }
          request.onToken(delta);
        }
      },
    );

    if (signal.aborted) {
      throw new PocketInferenceError('Generatie gestopt.');
    }

    const durationMs = Math.max(0, Date.now() - startedAt);
    const timings = result.timings;
    return {
      content: result.content ?? result.text ?? '',
      reasoning: result.reasoning_content,
      toolCalls: normalizeToolCalls(
        result.tool_calls,
        context.seed ?? Date.now(),
      ),
      durationMs,
      timeToFirstTokenMs:
        firstTokenAt !== undefined ? firstTokenAt - startedAt : undefined,
      promptTokens: timings?.prompt_n ?? result.tokens_evaluated,
      predictedTokens: timings?.predicted_n ?? result.tokens_predicted,
      tokensPerSecond: timings?.predicted_per_second,
      modelName: context.modelName,
      engineLabel: context.engineLabel,
    };
  } catch (error) {
    if (error instanceof PocketInferenceError) {
      throw error;
    }
    if (signal.aborted) {
      throw new PocketInferenceError('Generatie gestopt.');
    }
    throw new PocketInferenceError(
      `Lokale generatie mislukt: ${error instanceof Error ? error.message : String(error)}`,
    );
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}

export class LocalInferenceAdapter {
  get ready(): boolean {
    try {
      assertLocalModelReady();
      return true;
    } catch {
      return false;
    }
  }

  get modelName(): string | undefined {
    return modelStore.activeModel?.name;
  }

  get engineLabel(): string {
    return 'llama.rn · lokaal';
  }

  async complete(
    request: PocketInferenceRequest,
  ): Promise<PocketInferenceResult> {
    assertLocalModelReady();
    const lease = await modelStore.acquireGeneration();
    if (!lease) {
      throw new PocketInferenceError(
        'Geen lokaal model beschikbaar. Laad eerst een model in Model Center.',
      );
    }
    const onAbort = () => lease.abort();
    if (request.signal) {
      if (request.signal.aborted) {
        lease.abort();
      } else {
        request.signal.addEventListener('abort', onAbort, {once: true});
      }
    }
    try {
      return await completeWithEngine(lease.engine, lease.signal, request, {
        modelName: modelStore.activeModel?.name,
        engineLabel: this.engineLabel,
        seed: Date.now(),
      });
    } finally {
      request.signal?.removeEventListener('abort', onAbort);
      lease.end();
    }
  }
}

export const localInference = new LocalInferenceAdapter();

export type InferenceLike = Pick<LocalInferenceAdapter, 'complete'>;

/** Small prompt helper shared by agents, research and workflows. */
export function buildTextMessages(
  systemPrompt: string,
  userPrompt: string,
): InferenceMessage[] {
  const messages: InferenceMessage[] = [];
  if (systemPrompt.trim()) {
    messages.push({role: 'system', content: systemPrompt.trim()});
  }
  messages.push({role: 'user', content: userPrompt});
  return messages;
}
