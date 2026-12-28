import type {AgentDefinition, AgentRunEvent, InferenceMessage} from './types';
import type {InferenceLike} from './inference';

/**
 * Small, engine-agnostic tool loop for POCKET agents (Agent Studio test runs,
 * workflow agent steps and coding-agent tool use). Tools are sent to the local
 * model as OpenAI-style function definitions. If a model does not support
 * tool calls, its plain-text answer is returned unchanged and no tools run.
 */

export interface PocketToolSchema {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, any>;
  };
}

export interface AgentRunOptions {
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
  input: string;
  inference: InferenceLike;
  tools: PocketToolSchema[];
  executeTool: (
    name: string,
    args: Record<string, any>,
    step: number,
  ) => Promise<string>;
  onEvent?: (event: AgentRunEvent) => void;
  onToken?: (token: string) => void;
  signal?: AbortSignal;
  extraContext?: string;
}

export interface PocketAgentRunResult {
  finalText: string;
  steps: number;
  toolCalls: Array<{name: string; arguments: string; result: string}>;
  hitMaxSteps: boolean;
}

export function parseToolArguments(raw: string): Record<string, any> {
  if (!raw || !raw.trim()) {
    return {};
  }
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    // Some small models wrap arguments in extra prose or code fences.
    const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(raw);
    if (fenced) {
      try {
        const parsed = JSON.parse(fenced[1]);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? parsed
          : {};
      } catch {
        return {};
      }
    }
    return {};
  }
}

export function buildAgentSystemPrompt(options: {
  definition: Pick<
    AgentDefinition,
    'name' | 'role' | 'systemPrompt' | 'memoryEnabled' | 'memoryNotes'
  >;
  tools: PocketToolSchema[];
  extraContext?: string;
}): string {
  const {definition, tools, extraContext} = options;
  const parts: string[] = [];
  if (definition.systemPrompt.trim()) {
    parts.push(definition.systemPrompt.trim());
  } else {
    parts.push(
      `Je bent ${definition.name}, een lokale AI-agent. Rol: ${definition.role || 'algemene assistent'}.`,
    );
  }
  parts.push(
    'Je draait volledig lokaal op een smartphone. Wees beknopt en praktisch. Verzin geen bronnen, bestanden of resultaten die je niet hebt gezien.',
  );
  if (tools.length > 0) {
    parts.push(
      'Je kunt tools gebruiken via functieaanroepen. Gebruik een tool alleen als dat nodig is. Als een tool toestemming weigert of een fout geeft, respecteer dat en leg het uit.',
    );
  }
  if (definition.memoryEnabled && definition.memoryNotes.trim()) {
    parts.push(
      `Onthouden context van de gebruiker:\n${definition.memoryNotes.trim()}`,
    );
  }
  if (extraContext && extraContext.trim()) {
    parts.push(extraContext.trim());
  }
  return parts.join('\n\n');
}

export async function runPocketAgent(
  options: AgentRunOptions,
): Promise<PocketAgentRunResult> {
  const {definition, input, inference, tools, executeTool, onEvent, signal} =
    options;
  const maxSteps = Math.max(1, Math.min(20, definition.maxSteps || 6));
  const systemPrompt = buildAgentSystemPrompt({
    definition,
    tools,
    extraContext: options.extraContext,
  });
  const messages: InferenceMessage[] = [
    {role: 'system', content: systemPrompt},
    {role: 'user', content: input},
  ];
  const toolCalls: PocketAgentRunResult['toolCalls'] = [];
  let finalText = '';
  let steps = 0;
  let hitMaxSteps = false;

  onEvent?.({type: 'step', step: 0, message: `${definition.name} denkt na…`});

  for (let step = 1; step <= maxSteps; step += 1) {
    if (signal?.aborted) {
      throw new Error('Agent gestopt.');
    }
    steps = step;
    const result = await inference.complete({
      messages,
      temperature: definition.temperature,
      topP: definition.topP,
      maxTokens: definition.maxTokens,
      tools: tools.length > 0 ? tools : undefined,
      onToken: options.onToken,
      signal,
    });

    const content = result.content.trim();
    if (result.toolCalls.length === 0) {
      finalText = content;
      break;
    }

    const assistantCalls = result.toolCalls.map(call => ({
      id: call.id,
      type: 'function' as const,
      function: {name: call.name, arguments: call.arguments},
    }));
    messages.push({
      role: 'assistant',
      content: content,
      tool_calls: assistantCalls,
    });
    if (content) {
      onEvent?.({type: 'assistant', step, message: content});
    }

    for (const call of result.toolCalls) {
      if (signal?.aborted) {
        throw new Error('Agent gestopt.');
      }
      const args = parseToolArguments(call.arguments);
      onEvent?.({
        type: 'tool_started',
        step,
        toolName: call.name,
        message: `Tool: ${call.name}`,
        detail: call.arguments,
      });
      let toolResult: string;
      try {
        toolResult = await executeTool(call.name, args, step);
      } catch (error) {
        toolResult = `Fout: ${error instanceof Error ? error.message : String(error)}`;
      }
      toolCalls.push({
        name: call.name,
        arguments: call.arguments,
        result: toolResult,
      });
      onEvent?.({
        type: 'tool_finished',
        step,
        toolName: call.name,
        message: `Resultaat: ${call.name}`,
        detail: toolResult.slice(0, 2000),
      });
      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: toolResult,
      });
    }

    if (step === maxSteps) {
      hitMaxSteps = true;
      finalText = content || 'De maximale hoeveelheid stappen is bereikt.';
    }
  }

  onEvent?.({
    type: 'done',
    message: hitMaxSteps ? 'Maximale stappen bereikt.' : 'Klaar.',
  });

  return {
    finalText: finalText || 'De agent gaf geen tekstueel antwoord.',
    steps,
    toolCalls,
    hitMaxSteps,
  };
}
