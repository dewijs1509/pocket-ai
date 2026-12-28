import React from 'react';
import {Alert, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';
import {ROUTES} from '../../utils/navigationConstants';
import {extractErrorMessage, truncate} from '../../utils/pocketFormat';
import {withAlpha} from '../../theme/pocket';
import {modelStore} from '../../store';
import {pocketStore} from '../../store/PocketStore';
import type {AgentRunEvent} from '../../services/pocket/types';
import {BUILTIN_TOOLS} from '../../services/pocket/tools';
import {ModelOrigin} from '../../utils/types';
import {
  PocketBadge,
  PocketButton,
  PocketCard,
  PocketChip,
  PocketHeader,
  PocketInput,
  PocketScreen,
  PocketToggleRow,
} from '../../components/pocket/PocketUI';

function clampNumber(
  value: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Number(value.replace(',', '.'));
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, parsed));
}

export const PocketAgentEditScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const routeAgentId: string | undefined = route.params?.agentId;
  const existing = routeAgentId
    ? pocketStore.agents.find(agent => agent.id === routeAgentId)
    : undefined;

  const [agentId, setAgentId] = React.useState<string | null>(
    existing?.id ?? null,
  );
  const [name, setName] = React.useState(existing?.name ?? '');
  const [role, setRole] = React.useState(
    existing?.role ?? 'Algemene assistent',
  );
  const [description, setDescription] = React.useState(
    existing?.description ?? '',
  );
  const [systemPrompt, setSystemPrompt] = React.useState(
    existing?.systemPrompt ?? '',
  );
  const [temperature, setTemperature] = React.useState(
    String(existing?.temperature ?? 0.4),
  );
  const [topP, setTopP] = React.useState(String(existing?.topP ?? 0.9));
  const [maxTokens, setMaxTokens] = React.useState(
    String(existing?.maxTokens ?? 900),
  );
  const [maxSteps, setMaxSteps] = React.useState(
    String(existing?.maxSteps ?? 6),
  );
  const [modelId, setModelId] = React.useState<string | undefined>(
    existing?.modelId,
  );
  const [tools, setTools] = React.useState<string[]>(
    existing?.tools ?? ['list_documents', 'search_documents', 'read_document'],
  );
  const [memoryEnabled, setMemoryEnabled] = React.useState(
    existing?.memoryEnabled ?? true,
  );
  const [memoryNotes, setMemoryNotes] = React.useState(
    existing?.memoryNotes ?? '',
  );
  const [saving, setSaving] = React.useState(false);
  const [testInput, setTestInput] = React.useState('');
  const [testProjectId, setTestProjectId] = React.useState<string | undefined>(
    undefined,
  );

  const builtIn = existing?.builtIn ?? false;
  const running = pocketStore.runningAgentId === agentId;
  const events: AgentRunEvent[] = pocketStore.agentEvents;
  const lastRun =
    pocketStore.lastAgentRun && pocketStore.lastAgentRun.agentId === agentId
      ? pocketStore.lastAgentRun
      : null;
  const installedLocalModels = modelStore.models.filter(
    m => m.isDownloaded && m.origin !== ModelOrigin.REMOTE,
  );
  const toolOptions = [
    ...BUILTIN_TOOLS,
    ...pocketStore.tools.filter(tool => {
      const server = pocketStore.mcpServers.find(
        item => item.id === tool.serverId,
      );
      return server?.enabled;
    }),
  ];

  const toggleTool = (toolName: string) => {
    setTools(prev =>
      prev.includes(toolName)
        ? prev.filter(item => item !== toolName)
        : [...prev, toolName],
    );
  };

  const save = async (): Promise<string | null> => {
    if (saving) {
      return agentId;
    }
    if (!name.trim()) {
      Alert.alert('Naam ontbreekt', 'Geef de agent een naam.');
      return null;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        role: role.trim() || 'Algemene assistent',
        description: description.trim(),
        systemPrompt: systemPrompt.trim(),
        modelId,
        temperature: clampNumber(temperature, 0.4, 0, 2),
        topP: clampNumber(topP, 0.9, 0.05, 1),
        maxTokens: Math.round(clampNumber(maxTokens, 900, 64, 8192)),
        maxSteps: Math.round(clampNumber(maxSteps, 6, 1, 20)),
        tools,
        memoryEnabled,
        memoryNotes: memoryNotes.trim(),
      };
      if (agentId) {
        await pocketStore.updateAgent(agentId, payload);
        return agentId;
      }
      const created = await pocketStore.createAgent(payload);
      setAgentId(created.id);
      return created.id;
    } catch (error) {
      Alert.alert('Opslaan mislukt', extractErrorMessage(error));
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    const id = await save();
    if (id) {
      Alert.alert('Opgeslagen', 'De agent is lokaal opgeslagen.');
    }
  };

  const runTest = async (overrideId?: string) => {
    const id = overrideId ?? agentId;
    if (!id) {
      Alert.alert('Sla eerst op', 'Sla de agent op voordat je hem test.');
      return;
    }
    if (!testInput.trim()) {
      Alert.alert(
        'Testopdracht ontbreekt',
        'Typ een opdracht om de agent te testen.',
      );
      return;
    }
    try {
      await pocketStore.runAgentTest(id, testInput.trim(), testProjectId);
    } catch (error) {
      Alert.alert('Agent-test mislukt', extractErrorMessage(error));
    }
  };

  const saveAndTest = async () => {
    const id = await save();
    if (id) {
      await runTest(id);
    }
  };

  const openInChat = async () => {
    const id = (await save()) ?? agentId;
    if (!id) {
      return;
    }
    try {
      await pocketStore.activateAgentInChat(id);
      navigation.navigate(ROUTES.CHAT);
    } catch (error) {
      Alert.alert('Openen in chat mislukt', extractErrorMessage(error));
    }
  };

  const duplicate = async () => {
    const id = (await save()) ?? agentId;
    if (!id) {
      return;
    }
    const copy = await pocketStore.duplicateAgent(id);
    if (copy) {
      navigation.replace(POCKET_ROUTES.AGENT_EDIT, {agentId: copy.id});
    }
  };

  const remove = () => {
    if (!agentId || builtIn) {
      return;
    }
    Alert.alert(
      'Agent verwijderen?',
      `"${name}" wordt verwijderd. Een gekoppelde chat-persona wordt ook verwijderd.`,
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Verwijderen',
          style: 'destructive',
          onPress: async () => {
            try {
              await pocketStore.deleteAgent(agentId);
              navigation.goBack();
            } catch (error) {
              Alert.alert('Verwijderen mislukt', extractErrorMessage(error));
            }
          },
        },
      ],
    );
  };

  return (
    <PocketScreen>
      <PocketHeader
        title={agentId ? 'Agent bewerken' : 'Nieuwe agent'}
        subtitle={builtIn ? 'Ingebouwde agent · bewerkbaar' : 'Agent Studio'}
        onBack={() => navigation.goBack()}
        right={
          <PocketButton
            label="Opslaan"
            icon="check"
            small
            loading={saving}
            onPress={() => void handleSave()}
          />
        }
      />
      <ScrollView
        style={{flex: 1}}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 40,
          gap: 12,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <PocketCard style={{gap: 10}}>
          <PocketInput
            label="Naam"
            value={name}
            onChangeText={setName}
            placeholder="Bijvoorbeeld: Mijn code-assistent"
            maxLength={60}
          />
          <PocketInput
            label="Rol"
            value={role}
            onChangeText={setRole}
            placeholder="Software-engineer"
            maxLength={80}
          />
          <PocketInput
            label="Omschrijving"
            value={description}
            onChangeText={setDescription}
            placeholder="Korte omschrijving van wat deze agent doet."
            maxLength={220}
          />
          <PocketInput
            label="System prompt"
            value={systemPrompt}
            onChangeText={setSystemPrompt}
            placeholder="Beschrijf gedrag, toon, grenzen en werkwijze van de agent."
            multiline
            minHeight={130}
            hint="Wees expliciet over eerlijkheid en het niet verzinnen van bronnen of resultaten."
          />
        </PocketCard>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 4,
          }}>
          Model en parameters
        </Text>
        <PocketCard style={{gap: 10}}>
          <View style={{gap: 6}}>
            <Text
              style={{
                color: p.textSecondary,
                fontSize: 12.5,
                fontWeight: '600',
              }}>
              Model
            </Text>
            <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 7}}>
              <PocketChip
                label="Actief model"
                selected={!modelId}
                onPress={() => setModelId(undefined)}
              />
              {installedLocalModels.map(model => (
                <PocketChip
                  key={model.id}
                  label={model.name}
                  selected={modelId === model.id}
                  onPress={() => setModelId(model.id)}
                />
              ))}
            </View>
            <Text style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
              {modelId
                ? 'Voor deze agent wordt het gekozen lokale model geladen als dat nog niet actief is.'
                : `Gebruikt het actief geladen lokale model (${pocketStore.activeModelName ?? 'geen model geladen'}).`}
            </Text>
          </View>
          <View style={{flexDirection: 'row', gap: 8}}>
            <View style={{flex: 1}}>
              <PocketInput
                label="Temperatuur (0–2)"
                value={temperature}
                onChangeText={setTemperature}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={{flex: 1}}>
              <PocketInput
                label="Top-p (0–1)"
                value={topP}
                onChangeText={setTopP}
                keyboardType="decimal-pad"
              />
            </View>
          </View>
          <View style={{flexDirection: 'row', gap: 8}}>
            <View style={{flex: 1}}>
              <PocketInput
                label="Max. tokens"
                value={maxTokens}
                onChangeText={setMaxTokens}
                keyboardType="number-pad"
              />
            </View>
            <View style={{flex: 1}}>
              <PocketInput
                label="Max. stappen (1–20)"
                value={maxSteps}
                onChangeText={setMaxSteps}
                keyboardType="number-pad"
              />
            </View>
          </View>
        </PocketCard>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 4,
          }}>
          Tools
        </Text>
        <PocketCard style={{gap: 8}}>
          <Text style={{color: p.textMuted, fontSize: 12, lineHeight: 17}}>
            Alleen aangevinkte tools worden tijdens testen en workflowstappen
            aan het model aangeboden. MCP-tools vragen per aanroep toestemming.
          </Text>
          <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 7}}>
            {toolOptions.map(tool => (
              <PocketChip
                key={tool.name}
                label={`${tool.source === 'mcp' ? 'MCP · ' : ''}${tool.title}`}
                selected={tools.includes(tool.name)}
                onPress={() => toggleTool(tool.name)}
              />
            ))}
          </View>
          {toolOptions.some(tool => tool.source === 'mcp') ? (
            <Text style={{color: p.textFaint, fontSize: 11.5, lineHeight: 16}}>
              MCP-tools zijn alleen beschikbaar als de server is verbonden en
              optionele netwerktoegang aan staat.
            </Text>
          ) : null}
        </PocketCard>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 4,
          }}>
          Geheugen
        </Text>
        <PocketToggleRow
          title="Onthouden context meesturen"
          subtitle="Voegt de notities hieronder toe aan de system prompt van deze agent."
          value={memoryEnabled}
          onValueChange={setMemoryEnabled}
        />
        {memoryEnabled ? (
          <PocketInput
            label="Geheugennotities"
            value={memoryNotes}
            onChangeText={setMemoryNotes}
            placeholder="Bijvoorbeeld: De gebruiker werkt aan een React Native-app en wil antwoorden in het Nederlands."
            multiline
            minHeight={90}
          />
        ) : null}

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
            marginTop: 6,
          }}>
          <PocketButton
            label="Opslaan"
            icon="check"
            loading={saving}
            onPress={() => void handleSave()}
            style={{flexGrow: 1}}
          />
          <PocketButton
            label="In chat gebruiken"
            icon="chat"
            variant="secondary"
            onPress={() => void openInChat()}
            style={{flexGrow: 1}}
          />
          {agentId ? (
            <PocketButton
              label="Dupliceren"
              icon="copy"
              variant="secondary"
              onPress={() => void duplicate()}
            />
          ) : null}
          {agentId && !builtIn ? (
            <PocketButton
              label="Verwijderen"
              icon="trash"
              variant="danger"
              onPress={remove}
            />
          ) : null}
        </View>
        <Text style={{color: p.textFaint, fontSize: 11.5, lineHeight: 17}}>
          In het reguliere chatscherm is een agent een persona zonder
          POCKET-workspacetools. Gebruik de test hieronder, de Code-workspace of
          een workflow voor toolgebruik.
        </Text>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 8,
          }}>
          Agent testen
        </Text>
        <PocketCard style={{gap: 10}}>
          <PocketInput
            label="Testopdracht"
            value={testInput}
            onChangeText={testInputValue => setTestInput(testInputValue)}
            placeholder="Bijvoorbeeld: vat de documenten over dit onderwerp samen."
            multiline
            minHeight={80}
            editable={!running}
          />
          <View style={{gap: 6}}>
            <Text
              style={{
                color: p.textSecondary,
                fontSize: 12.5,
                fontWeight: '600',
              }}>
              Projectcontext (alleen nodig voor code-tools)
            </Text>
            <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 7}}>
              <PocketChip
                label="Geen project"
                selected={!testProjectId}
                onPress={() => setTestProjectId(undefined)}
                disabled={running}
              />
              {pocketStore.projects.map(project => (
                <PocketChip
                  key={project.id}
                  label={project.name}
                  selected={testProjectId === project.id}
                  onPress={() => setTestProjectId(project.id)}
                  disabled={running}
                />
              ))}
            </View>
            <Text style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
              {testProjectId
                ? 'Met een project krijgt de test de coding-tools (lezen, schrijven met goedkeuring, checkpoints, statische checks).'
                : 'Zonder project gebruikt de agent alleen de geselecteerde document- en datumtools.'}
            </Text>
          </View>
          <View style={{flexDirection: 'row', gap: 8}}>
            {agentId ? (
              <PocketButton
                label={running ? 'Agent bezig…' : 'Test starten'}
                icon="play"
                loading={running}
                disabled={running || !pocketStore.isLocalModelReady}
                onPress={() => void runTest()}
                style={{flex: 1}}
              />
            ) : (
              <PocketButton
                label="Opslaan en testen"
                icon="play"
                loading={saving}
                disabled={!pocketStore.isLocalModelReady}
                onPress={() => void saveAndTest()}
                style={{flex: 1}}
              />
            )}
            {running ? (
              <PocketButton
                label="Stop"
                icon="stop"
                variant="danger"
                onPress={() => pocketStore.stopAgentTest()}
              />
            ) : null}
          </View>
          {!pocketStore.isLocalModelReady ? (
            <Text style={{color: p.warning, fontSize: 12, lineHeight: 17}}>
              Laad eerst een lokaal model in Model Center om de agent te testen.
            </Text>
          ) : null}

          {events.length > 0 ? (
            <View
              style={{
                borderRadius: 12,
                backgroundColor: p.surfaceInset,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: p.border,
                padding: 10,
                gap: 6,
              }}>
              {events.slice(-30).map((event, index) => (
                <Text
                  key={index}
                  style={{
                    color:
                      event.type === 'error'
                        ? p.danger
                        : event.type === 'approval_required'
                          ? p.warning
                          : event.type === 'tool_started'
                            ? p.accent
                            : event.type === 'tool_finished' ||
                                event.type === 'done'
                              ? p.success
                              : p.textMuted,
                    fontSize: 11.5,
                    lineHeight: 17,
                  }}>
                  {event.step ? `[${event.step}] ` : ''}
                  {event.type === 'tool_started'
                    ? `Tool: ${event.toolName} · `
                    : ''}
                  {event.type === 'tool_finished'
                    ? `Klaar: ${event.toolName}`
                    : event.message}
                </Text>
              ))}
            </View>
          ) : null}

          {running && pocketStore.agentStreamText ? (
            <View style={{gap: 5}}>
              <Text
                style={{
                  color: p.textSecondary,
                  fontSize: 12,
                  fontWeight: '700',
                }}>
                Live antwoord
              </Text>
              <Text
                selectable
                style={{color: p.text, fontSize: 13, lineHeight: 19}}>
                {pocketStore.agentStreamText}
              </Text>
            </View>
          ) : null}

          {lastRun ? (
            <View style={{gap: 6}}>
              <View
                style={{
                  flexDirection: 'row',
                  gap: 6,
                  flexWrap: 'wrap',
                  alignItems: 'center',
                }}>
                <PocketBadge label={`${lastRun.steps} stappen`} tone="accent" />
                <PocketBadge
                  label={`${lastRun.toolCalls.length} tool-aanroepen`}
                />
                <PocketBadge
                  label={`${(lastRun.durationMs / 1000).toFixed(1)} s`}
                />
                {lastRun.hitMaxSteps ? (
                  <PocketBadge label="Max. stappen bereikt" tone="warning" />
                ) : null}
              </View>
              <View
                style={{
                  borderRadius: 12,
                  backgroundColor: p.accentSofter,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: withAlpha(p.accent, 0.3),
                  padding: 11,
                }}>
                <Text
                  selectable
                  style={{color: p.text, fontSize: 13, lineHeight: 19}}>
                  {lastRun.finalText}
                </Text>
              </View>
              {lastRun.toolCalls.map((call, index) => (
                <Text
                  key={index}
                  numberOfLines={3}
                  style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
                  {call.name}: {truncate(call.result, 150)}
                </Text>
              ))}
            </View>
          ) : null}
        </PocketCard>
      </ScrollView>
    </PocketScreen>
  );
});
