import {chatSessionStore, palStore} from '../../store';
import type {Pal} from '../../types/pal';
import type {ChatMode, ChatModeId} from './types';

/**
 * Chat modes are implemented as local Pals in the existing PalStore. That
 * keeps system-prompt resolution, chat settings and tool selection on the
 * already-tested PocketPal path instead of adding a second chat pipeline.
 * Every mode has its own stable name ("POCKET · <label>") and appears in the
 * normal Pal picker too.
 */

export const CHAT_MODES: ChatMode[] = [
  {
    id: 'general',
    label: 'General AI',
    shortLabel: 'General',
    description: 'Gebalanceerde lokale assistent voor dagelijkse vragen.',
    systemPrompt:
      'Je bent een behulpzame, eerlijke lokale AI-assistent op de smartphone van de gebruiker. Antwoord helder en beknopt. Wees expliciet wanneer je iets niet zeker weet en verzin geen bronnen.',
    temperature: 0.7,
    topP: 0.9,
  },
  {
    id: 'coding',
    label: 'Coding',
    shortLabel: 'Code',
    description:
      'Praktische programmeerhulp met uitleg en veilige voorstellen.',
    systemPrompt:
      'Je bent een senior software-engineer en code-reviewer. Geef werkende, goed getypeerde code. Leg eerst kort je aanpak uit en daarna de wijziging. Benoem aannames, randgevallen en welke controles de gebruiker moet uitvoeren. Verzin geen testresultaten.',
    temperature: 0.2,
    topP: 0.9,
  },
  {
    id: 'research',
    label: 'Research',
    shortLabel: 'Research',
    description:
      'Gestructureerd analyseren, onderscheid maken tussen bron en aanname.',
    systemPrompt:
      'Je bent een zorgvuldige onderzoeksassistent. Structureer je antwoord met duidelijke koppen. Onderscheid feiten uit aangeleverde context, algemene modelkennis en onzekerheden. Verzin nooit bronnen of citaten.',
    temperature: 0.3,
    topP: 0.9,
  },
  {
    id: 'writing',
    label: 'Writing',
    shortLabel: 'Writing',
    description: 'Helder schrijven, herschrijven en redigeren.',
    systemPrompt:
      'Je bent een ervaren tekstredacteur. Schrijf helder, natuurlijk en zonder opvulling. Behoud de bedoeling en toon van de gebruiker. Geef bij redigeren eerst de verbeterde tekst en daarna alleen de belangrijkste wijzigingen.',
    temperature: 0.75,
    topP: 0.95,
  },
  {
    id: 'analysis',
    label: 'Analysis',
    shortLabel: 'Analysis',
    description: 'Ontleden, vergelijken en onderbouwde conclusies trekken.',
    systemPrompt:
      'Je bent een analytische denker. Verdeel complexe vragen in delen, weeg voor- en nadelen en maak je aannames expliciet. Geef een duidelijke conclusie met de belangrijkste onzekerheden.',
    temperature: 0.35,
    topP: 0.9,
  },
  {
    id: 'creative',
    label: 'Creative',
    shortLabel: 'Creative',
    description: 'Ideeën, verhalen en creatieve concepten.',
    systemPrompt:
      'Je bent een creatieve schrijfpartner. Lever originele, concrete ideeën en varianten. Houd rekening met de gewenste toon en lengte. Vraag alleen om verduidelijking als de opdracht echt niet uitvoerbaar is.',
    temperature: 0.9,
    topP: 0.97,
  },
  {
    id: 'assistant',
    label: 'Assistant',
    shortLabel: 'Assistant',
    description: 'Directe, compacte persoonlijke assistent.',
    systemPrompt:
      'Je bent een compacte persoonlijke assistent. Geef directe antwoorden en korte actielijstjes. Stel alleen een wedervraag als dat nodig is om een veilige of juiste keuze te maken.',
    temperature: 0.55,
    topP: 0.9,
  },
];

export function getChatMode(modeId: ChatModeId): ChatMode {
  return CHAT_MODES.find(mode => mode.id === modeId) ?? CHAT_MODES[0];
}

export function modePalName(mode: Pick<ChatMode, 'label'>): string {
  return `POCKET · ${mode.label}`;
}

export function findModeForPal(pal: Pal | undefined): ChatMode | undefined {
  if (!pal) {
    return undefined;
  }
  return CHAT_MODES.find(mode => modePalName(mode) === pal.name);
}

export function buildModeSystemPrompt(
  mode: ChatMode,
  customInstructions: string,
): string {
  const base = mode.systemPrompt;
  const custom = customInstructions.trim();
  if (!custom) {
    return base;
  }
  return `${base}\n\nBlijvende instructies van de gebruiker (volg deze altijd):\n${custom}`;
}

function modeSettings(mode: ChatMode): Record<string, any> {
  return {
    temperature: mode.temperature,
    top_p: mode.topP,
  };
}

async function waitForPalStore(): Promise<void> {
  try {
    await palStore.ready;
  } catch {
    // PalStore.ready never rejects in practice; keep going if it does.
  }
}

export async function ensureModePal(
  mode: ChatMode,
  customInstructions = '',
): Promise<Pal> {
  await waitForPalStore();
  const name = modePalName(mode);
  const existing = palStore.pals.find(
    pal => pal.name === name && (pal.source === 'local' || !pal.source),
  );
  const systemPrompt = buildModeSystemPrompt(mode, customInstructions);
  if (existing) {
    const settings = existing.completionSettings ?? {};
    const needsPrompt = existing.systemPrompt !== systemPrompt;
    const needsSettings =
      settings.temperature !== mode.temperature || settings.top_p !== mode.topP;
    if (needsPrompt || needsSettings) {
      await palStore.updatePal(existing.id, {
        systemPrompt,
        isSystemPromptChanged: true,
        completionSettings: {...settings, ...modeSettings(mode)},
      });
    }
    return palStore.getPalById(existing.id) ?? existing;
  }
  return palStore.createPal({
    type: 'local',
    name,
    description: `${mode.description} (POCKET modus)`,
    systemPrompt,
    isSystemPromptChanged: false,
    useAIPrompt: false,
    parameters: {},
    parameterSchema: [],
    completionSettings: modeSettings(mode),
    color: ['#8B5CF6', '#14131F'],
    source: 'local',
  });
}

/** Create or update the Pal for a mode and bind it to the current/new chat. */
export async function activateChatMode(
  modeId: ChatModeId,
  customInstructions = '',
): Promise<Pal> {
  const mode = getChatMode(modeId);
  const pal = await ensureModePal(mode, customInstructions);
  await chatSessionStore.setActivePal(pal.id);
  if (chatSessionStore.activeSessionId) {
    await chatSessionStore.updateSessionSettingsSource('pal');
  } else {
    chatSessionStore.setNewChatSettingsSource('pal');
  }
  return pal;
}

/** Update existing POCKET mode Pals after custom instructions change. */
export async function syncExistingModePals(
  customInstructions: string,
): Promise<void> {
  await waitForPalStore();
  for (const mode of CHAT_MODES) {
    const name = modePalName(mode);
    const existing = palStore.pals.find(
      pal => pal.name === name && (pal.source === 'local' || !pal.source),
    );
    if (existing) {
      const systemPrompt = buildModeSystemPrompt(mode, customInstructions);
      if (existing.systemPrompt !== systemPrompt) {
        await palStore.updatePal(existing.id, {
          systemPrompt,
          isSystemPromptChanged: true,
        });
      }
    }
  }
}
