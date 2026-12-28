import React from 'react';
import {Alert, Pressable, StyleSheet, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';
import LinearGradient from 'react-native-linear-gradient';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';
import {ROUTES} from '../../utils/navigationConstants';
import {
  formatBytes,
  formatRelative,
  truncate,
  extractErrorMessage,
} from '../../utils/pocketFormat';
import {withAlpha, POCKET_RADIUS} from '../../theme/pocket';
import {chatSessionStore, modelStore} from '../../store';
import {pocketStore} from '../../store/PocketStore';
import {PocketIcon} from '../../components/pocket/PocketIcon';
import type {PocketIconName} from '../../components/pocket/PocketIcon';
import {
  PocketTagline,
  PocketWordmark,
} from '../../components/pocket/PocketLogo';
import {
  PocketTabBar,
  PocketScrollBody,
} from '../../components/pocket/PocketChrome';
import {
  PocketBadge,
  PocketButton,
  PocketCard,
  PocketHeader,
  PocketIconButton,
  PocketScreen,
  PocketSection,
  PocketStatCard,
} from '../../components/pocket/PocketUI';
import {getChatMode} from '../../services/pocket/chatModes';

const QUICK_ACTIONS: Array<{
  label: string;
  icon: PocketIconName;
  route: string;
  hint: string;
}> = [
  {
    label: 'Nieuwe chat',
    icon: 'chat',
    route: 'new-chat',
    hint: 'Start een gesprek',
  },
  {
    label: 'Model downloaden',
    icon: 'download',
    route: ROUTES.MODELS,
    hint: 'Model Center',
  },
  {
    label: 'Nieuwe agent',
    icon: 'agents',
    route: POCKET_ROUTES.AGENT_EDIT,
    hint: 'Agent Studio',
  },
  {
    label: 'Codeproject',
    icon: 'code',
    route: POCKET_ROUTES.CODE,
    hint: 'Developer workspace',
  },
  {
    label: 'Bestand analyseren',
    icon: 'files',
    route: POCKET_ROUTES.FILES,
    hint: 'Document Center',
  },
  {
    label: 'Spraakopdracht',
    icon: 'mic',
    route: POCKET_ROUTES.VOICE,
    hint: 'Voice Studio',
  },
  {
    label: 'Research',
    icon: 'research',
    route: POCKET_ROUTES.RESEARCH,
    hint: 'Bronnen uit docs',
  },
  {
    label: 'Instellingen',
    icon: 'settings',
    route: POCKET_ROUTES.SETTINGS,
    hint: 'App en AI',
  },
];

export const PocketHomeScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();

  const activeModel = modelStore.activeModel;
  const localReady = pocketStore.isLocalModelReady;
  const remoteActive = activeModel?.origin === 'remote';
  const installedModels = modelStore.models.filter(
    m => m.isDownloaded && m.origin !== 'remote',
  );
  const hardware = pocketStore.hardware;
  const fit = pocketStore.currentHardwareFit;
  const sessions = chatSessionStore.sessions.slice(0, 3);
  const projects = pocketStore.projects.slice(0, 3);
  const defaultMode = getChatMode(pocketStore.preferences.defaultMode);

  const startNewChat = async () => {
    try {
      chatSessionStore.resetActiveSession();
      await pocketStore.useChatMode(pocketStore.preferences.defaultMode);
      navigation.navigate(ROUTES.CHAT);
    } catch (error) {
      Alert.alert('Chat starten mislukt', extractErrorMessage(error));
    }
  };

  const openQuickAction = (route: string) => {
    if (route === 'new-chat') {
      void startNewChat();
      return;
    }
    navigation.navigate(route);
  };

  const openSession = async (id: string) => {
    try {
      await chatSessionStore.setActiveSession(id);
      navigation.navigate(ROUTES.CHAT);
    } catch (error) {
      Alert.alert('Gesprek openen mislukt', extractErrorMessage(error));
    }
  };

  return (
    <PocketScreen>
      <PocketHeader
        left={<PocketWordmark size="small" />}
        right={
          <PocketIconButton
            icon="settings"
            accessibilityLabel="Instellingen"
            onPress={() => navigation.navigate(POCKET_ROUTES.SETTINGS)}
          />
        }
      />
      <PocketScrollBody>
        <LinearGradient
          colors={[withAlpha(p.accent, 0.28), p.surface, p.surface]}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 1}}
          style={{
            borderRadius: POCKET_RADIUS.xl,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: withAlpha(p.accent, 0.3),
            padding: 18,
            gap: 14,
          }}>
          <View style={{gap: 5}}>
            <PocketTagline />
            <Text
              style={{
                color: p.text,
                fontSize: 23,
                fontWeight: '800',
                letterSpacing: -0.6,
                lineHeight: 29,
              }}>
              Jouw lokale AI.{'\n'}Jouw toestel.
            </Text>
          </View>

          <View
            style={{
              backgroundColor: withAlpha(p.bg, 0.55),
              borderRadius: POCKET_RADIUS.lg,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: p.border,
              padding: 14,
              gap: 8,
            }}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: p.accentSoft,
                }}>
                <PocketIcon
                  name={localReady ? 'brain' : 'models'}
                  size={20}
                  color={p.accent}
                />
              </View>
              <View style={{flex: 1}}>
                <Text style={{color: p.textMuted, fontSize: 11.5}}>
                  Geselecteerd model
                </Text>
                <Text
                  numberOfLines={1}
                  style={{color: p.text, fontSize: 16, fontWeight: '700'}}>
                  {activeModel?.name ?? 'Geen model geladen'}
                </Text>
              </View>
              <PocketBadge
                label={
                  localReady
                    ? 'Lokaal actief'
                    : remoteActive
                      ? 'Extern model'
                      : 'Niet geladen'
                }
                tone={
                  localReady ? 'success' : remoteActive ? 'warning' : 'neutral'
                }
              />
            </View>
            {remoteActive ? (
              <Text style={{color: p.warning, fontSize: 12, lineHeight: 17}}>
                Dit is een extern OpenAI-compatibel model. POCKET-agents,
                research en workflows gebruiken alleen lokale modellen.
              </Text>
            ) : null}
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: 8,
                marginTop: 2,
              }}>
              <PocketButton
                label={activeModel ? 'Open chat' : 'Model kiezen'}
                icon={activeModel ? 'chat' : 'models'}
                small
                onPress={() =>
                  navigation.navigate(activeModel ? ROUTES.CHAT : ROUTES.MODELS)
                }
              />
              {activeModel ? (
                <PocketButton
                  label="Wisselen"
                  variant="secondary"
                  icon="refresh"
                  small
                  onPress={() => navigation.navigate(ROUTES.MODELS)}
                />
              ) : null}
            </View>
          </View>
        </LinearGradient>

        <View style={{flexDirection: 'row', gap: 10, marginTop: 12}}>
          <PocketStatCard
            label="Vrije opslag"
            value={
              hardware?.freeStorageBytes != null
                ? formatBytes(hardware.freeStorageBytes)
                : '—'
            }
            icon="hardDrive"
          />
          <PocketStatCard
            label="Modellen"
            value={String(installedModels.length)}
            icon="models"
            tone="accent"
            onPress={() => navigation.navigate(ROUTES.MODELS)}
          />
        </View>
        <View style={{flexDirection: 'row', gap: 10, marginTop: 10}}>
          <PocketStatCard
            label="Documenten"
            value={String(pocketStore.documents.length)}
            icon="files"
            tone="info"
            onPress={() => navigation.navigate(POCKET_ROUTES.FILES)}
          />
          <PocketStatCard
            label="Agents"
            value={String(pocketStore.agents.length)}
            icon="agents"
            tone="success"
            onPress={() => navigation.navigate(POCKET_ROUTES.AGENTS)}
          />
        </View>

        <PocketSection
          title="Snelle acties"
          subtitle={`Standaardmodus: ${defaultMode.label}`}
        />
        <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 10}}>
          {QUICK_ACTIONS.map(action => (
            <Pressable
              key={action.route}
              accessibilityRole="button"
              onPress={() => openQuickAction(action.route)}
              style={({pressed}) => ({
                width: '48%',
                flexGrow: 1,
                flexBasis: '46%',
                backgroundColor: p.surface,
                borderRadius: POCKET_RADIUS.lg,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: p.border,
                padding: 13,
                gap: 10,
                opacity: pressed ? 0.8 : 1,
              })}>
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 11,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: p.accentSofter,
                }}>
                <PocketIcon name={action.icon} size={17} color={p.accent} />
              </View>
              <View>
                <Text
                  style={{color: p.text, fontSize: 13.5, fontWeight: '700'}}>
                  {action.label}
                </Text>
                <Text
                  style={{color: p.textMuted, fontSize: 11.5, marginTop: 2}}>
                  {action.hint}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>

        <PocketSection
          title="Lokale AI-status"
          actionLabel="Performance"
          onAction={() => navigation.navigate(POCKET_ROUTES.PERFORMANCE)}
        />
        <PocketCard style={{gap: 10}}>
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
            <View
              style={{
                width: 9,
                height: 9,
                borderRadius: 5,
                backgroundColor: localReady ? p.success : p.textFaint,
              }}
            />
            <Text
              style={{color: p.text, fontSize: 14, fontWeight: '700', flex: 1}}>
              {localReady
                ? 'Lokale inference is klaar'
                : 'Geen lokaal model geladen'}
            </Text>
            {fit ? (
              <PocketBadge
                label={`RAM-inschatting: ${fit.label}`}
                tone={
                  fit.verdict === 'good'
                    ? 'success'
                    : fit.verdict === 'limited'
                      ? 'warning'
                      : fit.verdict === 'not_recommended'
                        ? 'danger'
                        : 'neutral'
                }
              />
            ) : null}
          </View>
          <Text style={{color: p.textMuted, fontSize: 12.5, lineHeight: 18}}>
            {hardware
              ? `${hardware.deviceName} · ${hardware.chipset ?? hardware.modelLabel} · ${
                  hardware.totalRamBytes
                    ? `${formatBytes(hardware.totalRamBytes)} RAM`
                    : 'RAM onbekend'
                }`
              : 'Systeeminformatie wordt gelezen…'}
          </Text>
          <Text style={{color: p.textMuted, fontSize: 12.5, lineHeight: 18}}>
            Engine: {hardware?.hardwareAcceleration ?? 'llama.cpp via llama.rn'}
          </Text>
          {activeModel?.size && fit ? (
            <Text style={{color: p.textMuted, fontSize: 12.5, lineHeight: 18}}>
              {formatBytes(activeModel.size)} model · {fit.reasons[0]}
            </Text>
          ) : null}
        </PocketCard>

        <PocketSection
          title="Agentstatus"
          actionLabel="Agent Studio"
          onAction={() => navigation.navigate(POCKET_ROUTES.AGENTS)}
        />
        <PocketCard
          onPress={() => navigation.navigate(POCKET_ROUTES.AGENTS)}
          style={{flexDirection: 'row', alignItems: 'center', gap: 12}}>
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor:
                pocketStore.workspace.running || pocketStore.runningAgentId
                  ? p.successSoft
                  : p.surfaceRaised,
            }}>
            <PocketIcon
              name="agents"
              size={19}
              color={
                pocketStore.workspace.running || pocketStore.runningAgentId
                  ? p.success
                  : p.textSecondary
              }
            />
          </View>
          <View style={{flex: 1}}>
            <Text style={{color: p.text, fontSize: 14.5, fontWeight: '700'}}>
              {pocketStore.workspace.running
                ? 'Coding-agent is bezig'
                : pocketStore.runningAgentId
                  ? 'Agent-test is bezig'
                  : 'Agents staan klaar'}
            </Text>
            <Text style={{color: p.textMuted, fontSize: 12.5, marginTop: 2}}>
              {pocketStore.agents.length} agents ·{' '}
              {pocketStore.enabledMcpTools.length} MCP-tools actief
            </Text>
          </View>
          <PocketIcon name="chevronRight" size={18} color={p.textFaint} />
        </PocketCard>

        <PocketSection
          title="Laatste chats"
          actionLabel="Alle chats"
          onAction={() => navigation.navigate(POCKET_ROUTES.CHAT_SESSIONS)}
        />
        {sessions.length === 0 ? (
          <PocketCard
            onPress={() => void startNewChat()}
            style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
            <PocketIcon name="chat" size={18} color={p.accent} />
            <Text style={{color: p.textSecondary, fontSize: 13.5, flex: 1}}>
              Nog geen gesprekken. Start je eerste lokale chat.
            </Text>
            <PocketIcon name="plus" size={18} color={p.accent} />
          </PocketCard>
        ) : (
          <View style={{gap: 8}}>
            {sessions.map(session => (
              <PocketCard
                key={session.id}
                onPress={() => void openSession(session.id)}
                style={{
                  padding: 13,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 11,
                }}>
                <PocketIcon name="message" size={17} color={p.textMuted} />
                <View style={{flex: 1}}>
                  <Text
                    numberOfLines={1}
                    style={{color: p.text, fontSize: 14, fontWeight: '600'}}>
                    {session.title || 'Nieuw gesprek'}
                  </Text>
                  <Text
                    style={{color: p.textMuted, fontSize: 12, marginTop: 2}}>
                    {formatRelative(new Date(session.date).getTime())}
                  </Text>
                </View>
                <PocketIcon name="chevronRight" size={17} color={p.textFaint} />
              </PocketCard>
            ))}
          </View>
        )}

        <PocketSection
          title="Recente projecten"
          actionLabel="Code"
          onAction={() => navigation.navigate(POCKET_ROUTES.CODE)}
        />
        {projects.length === 0 ? (
          <PocketCard
            onPress={() => navigation.navigate(POCKET_ROUTES.CODE)}
            style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
            <PocketIcon name="code" size={18} color={p.accent} />
            <Text style={{color: p.textSecondary, fontSize: 13.5, flex: 1}}>
              Nog geen projecten. Maak een lokaal project in de Code-workspace.
            </Text>
            <PocketIcon name="plus" size={18} color={p.accent} />
          </PocketCard>
        ) : (
          <View style={{gap: 8}}>
            {projects.map(project => (
              <PocketCard
                key={project.id}
                onPress={() =>
                  navigation.navigate(POCKET_ROUTES.WORKSPACE, {
                    projectId: project.id,
                  })
                }
                style={{
                  padding: 13,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 11,
                }}>
                <PocketIcon name="folder" size={17} color={p.textMuted} />
                <View style={{flex: 1}}>
                  <Text
                    numberOfLines={1}
                    style={{color: p.text, fontSize: 14, fontWeight: '600'}}>
                    {project.name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{color: p.textMuted, fontSize: 12, marginTop: 2}}>
                    {project.lastTask
                      ? truncate(project.lastTask, 54)
                      : `Bijgewerkt ${formatRelative(project.updatedAt)}`}
                  </Text>
                </View>
                <PocketIcon name="chevronRight" size={17} color={p.textFaint} />
              </PocketCard>
            ))}
          </View>
        )}

        <Text
          style={{
            color: p.textFaint,
            fontSize: 11,
            textAlign: 'center',
            marginTop: 26,
            lineHeight: 16,
          }}>
          Alles op dit toestel. Geen account, geen telemetrie.{'\n'}Internet
          alleen als jij iets downloadt of een MCP-server koppelt.
        </Text>
      </PocketScrollBody>
      <PocketTabBar />
    </PocketScreen>
  );
});
