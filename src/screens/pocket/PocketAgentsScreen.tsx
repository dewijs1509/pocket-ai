import React from 'react';
import {Alert, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';
import {ROUTES} from '../../utils/navigationConstants';
import {extractErrorMessage} from '../../utils/pocketFormat';
import {pocketStore} from '../../store/PocketStore';
import {PocketIcon} from '../../components/pocket/PocketIcon';
import {PocketScrollBody} from '../../components/pocket/PocketChrome';
import {
  PocketBadge,
  PocketButton,
  PocketCard,
  PocketHeader,
  PocketIconButton,
  PocketNotice,
  PocketScreen,
} from '../../components/pocket/PocketUI';

export const PocketAgentsScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();

  const openInChat = async (agentId: string) => {
    try {
      await pocketStore.activateAgentInChat(agentId);
      navigation.navigate(ROUTES.CHAT);
    } catch (error) {
      Alert.alert('Agent in chat openen mislukt', extractErrorMessage(error));
    }
  };

  return (
    <PocketScreen>
      <PocketHeader
        title="Agent Studio"
        subtitle={`${pocketStore.agents.length} lokale agents`}
        onBack={() => navigation.goBack()}
        right={
          <PocketButton
            label="Nieuw"
            icon="plus"
            small
            onPress={() => navigation.navigate(POCKET_ROUTES.AGENT_EDIT)}
          />
        }
      />
      <PocketScrollBody>
        <PocketNotice
          title="Agents werken lokaal"
          message="Een agent combineert een system prompt, parameters, geheugen en tools. Testen en workflowstappen gebruiken alleen het lokale llama.rn-model. MCP-tools vragen per aanroep toestemming en gebruiken internet."
        />
        <View style={{height: 14}} />
        <View style={{gap: 10}}>
          {pocketStore.agents.map(agent => {
            const isDefault =
              pocketStore.preferences.defaultAgentId === agent.id;
            const running = pocketStore.runningAgentId === agent.id;
            return (
              <PocketCard
                key={agent.id}
                onPress={() =>
                  navigation.navigate(POCKET_ROUTES.AGENT_EDIT, {
                    agentId: agent.id,
                  })
                }
                style={{gap: 9}}>
                <View
                  style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 13,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: p.accentSofter,
                    }}>
                    <PocketIcon
                      name={agent.id === 'builtin-coding' ? 'code' : 'agents'}
                      size={20}
                      color={p.accent}
                    />
                  </View>
                  <View style={{flex: 1}}>
                    <Text
                      style={{color: p.text, fontSize: 15, fontWeight: '700'}}>
                      {agent.name}
                    </Text>
                    <Text
                      style={{color: p.textMuted, fontSize: 12, marginTop: 2}}>
                      {agent.role}
                    </Text>
                  </View>
                  <PocketIconButton
                    icon="chat"
                    accessibilityLabel={`${agent.name} in chat gebruiken`}
                    size={34}
                    onPress={() => void openInChat(agent.id)}
                  />
                </View>
                {agent.description ? (
                  <Text
                    style={{
                      color: p.textSecondary,
                      fontSize: 12.5,
                      lineHeight: 18,
                    }}>
                    {agent.description}
                  </Text>
                ) : null}
                <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
                  <PocketBadge
                    label={agent.builtIn ? 'Ingebouwd' : 'Eigen agent'}
                    tone={agent.builtIn ? 'neutral' : 'accent'}
                  />
                  <PocketBadge label={`${agent.tools.length} tools`} />
                  <PocketBadge label={`max ${agent.maxSteps} stappen`} />
                  {isDefault ? (
                    <PocketBadge label="Standaard" tone="success" />
                  ) : null}
                  {running ? (
                    <PocketBadge label="Bezig…" tone="warning" />
                  ) : null}
                  {agent.memoryEnabled && agent.memoryNotes.trim() ? (
                    <PocketBadge label="Geheugen" tone="info" />
                  ) : null}
                </View>
              </PocketCard>
            );
          })}
        </View>
        <View style={{height: 16}} />
        <PocketButton
          label="Nieuwe agent"
          icon="plus"
          variant="secondary"
          onPress={() => navigation.navigate(POCKET_ROUTES.AGENT_EDIT)}
        />
      </PocketScrollBody>
    </PocketScreen>
  );
});
