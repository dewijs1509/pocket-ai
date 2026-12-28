import React from 'react';
import {ActivityIndicator, Alert, StyleSheet, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';
import {extractErrorMessage, formatRelative} from '../../utils/pocketFormat';
import {withAlpha} from '../../theme/pocket';
import {pocketStore} from '../../store/PocketStore';
import {BUILTIN_TOOLS} from '../../services/pocket/tools';
import type {PocketTool} from '../../services/pocket/types';
import {PocketIcon} from '../../components/pocket/PocketIcon';
import {PocketScrollBody} from '../../components/pocket/PocketChrome';
import {
  PocketBadge,
  PocketButton,
  PocketCard,
  PocketHeader,
  PocketIconButton,
  PocketInput,
  PocketModal,
  PocketNotice,
  PocketScreen,
  PocketToggleRow,
} from '../../components/pocket/PocketUI';

const RISK_LABEL: Record<PocketTool['risk'], string> = {
  read: 'Leest data',
  write: 'Schrijft data',
  network: 'Netwerk',
};

export const PocketMcpScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();

  const [addOpen, setAddOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [url, setUrl] = React.useState('');
  const [token, setToken] = React.useState('');
  const [adding, setAdding] = React.useState(false);
  const [connectingId, setConnectingId] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);

  const networkEnabled = pocketStore.preferences.allowOptionalNetwork;

  const addServer = async () => {
    if (adding) {
      return;
    }
    setFormError(null);
    if (!name.trim()) {
      setFormError('Geef de server een naam.');
      return;
    }
    setAdding(true);
    let serverId: string | null = null;
    try {
      const server = await pocketStore.addMcpServer({
        name: name.trim(),
        url: url.trim(),
        authToken: token.trim() || undefined,
      });
      serverId = server.id;
      setAddOpen(false);
      setName('');
      setUrl('');
      setToken('');
    } catch (error) {
      setFormError(extractErrorMessage(error));
    } finally {
      setAdding(false);
    }
    if (serverId) {
      await connectServer(serverId);
    }
  };

  const connectServer = async (id: string) => {
    if (connectingId) {
      return;
    }
    setConnectingId(id);
    try {
      const tools = await pocketStore.connectMcpServer(id);
      Alert.alert(
        'Verbonden',
        `${tools.length} tool(s) gevonden. Elke aanroep vraagt nog steeds jouw toestemming.`,
      );
    } catch (error) {
      Alert.alert('Verbinding mislukt', extractErrorMessage(error));
    } finally {
      setConnectingId(null);
    }
  };

  const removeServer = (id: string, serverName: string) => {
    Alert.alert(
      'MCP-server verwijderen?',
      `"${serverName}" en de bijbehorende tools en eventuele token worden van dit toestel verwijderd.`,
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Verwijderen',
          style: 'destructive',
          onPress: async () => {
            try {
              await pocketStore.removeMcpServer(id);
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
        title="MCP & tools"
        subtitle="Lokale tools en optionele MCP-clients"
        onBack={() => navigation.goBack()}
        right={
          <PocketButton
            label="Server"
            icon="plus"
            small
            onPress={() => setAddOpen(true)}
          />
        }
      />
      <PocketScrollBody>
        <PocketNotice
          title="Hoe MCP werkt op mobiel"
          message="POCKET AI is een MCP-client via Streamable HTTP. Een lokale MCP-server hosten doet de app niet: iOS en Android beperken langdurige achtergrondservers en inkomende poorten. Ingebouwde tools werken volledig offline; een MCP-server is een optionele extensie die jij zelf kiest en configureert."
        />
        {!networkEnabled ? (
          <View style={{marginTop: 10}}>
            <PocketNotice
              tone="warning"
              title="Optionele netwerktoegang staat uit"
              message="Zet 'Optionele netwerkfuncties' aan in Privacy voordat je een MCP-server kunt verbinden of aanroepen."
            />
          </View>
        ) : null}

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 18,
          }}>
          MCP-servers ({pocketStore.mcpServers.length})
        </Text>
        <View style={{gap: 10, marginTop: 8}}>
          {pocketStore.mcpServers.length === 0 ? (
            <PocketCard style={{gap: 8}}>
              <Text
                style={{color: p.textSecondary, fontSize: 13, lineHeight: 19}}>
                Nog geen MCP-servers toegevoegd. Voeg een server-URL toe die
                Streamable HTTP (JSON-RPC 2.0, tools/list en tools/call)
                ondersteunt.
              </Text>
              <PocketButton
                label="MCP-server toevoegen"
                icon="plus"
                variant="secondary"
                small
                onPress={() => setAddOpen(true)}
              />
            </PocketCard>
          ) : (
            pocketStore.mcpServers.map(server => {
              const serverTools = pocketStore.tools.filter(
                tool => tool.serverId === server.id,
              );
              const connecting = connectingId === server.id;
              return (
                <PocketCard key={server.id} style={{gap: 9}}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                    }}>
                    <View
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 12,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: server.enabled
                          ? p.accentSofter
                          : p.surfaceRaised,
                      }}>
                      <PocketIcon
                        name="globe"
                        size={19}
                        color={server.enabled ? p.accent : p.textMuted}
                      />
                    </View>
                    <View style={{flex: 1}}>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: p.text,
                          fontSize: 14.5,
                          fontWeight: '700',
                        }}>
                        {server.name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: p.textMuted,
                          fontSize: 11.5,
                          marginTop: 2,
                        }}>
                        {server.url}
                      </Text>
                    </View>
                    <PocketIconButton
                      icon="trash"
                      accessibilityLabel="MCP-server verwijderen"
                      tone="danger"
                      size={34}
                      onPress={() => removeServer(server.id, server.name)}
                    />
                  </View>
                  <View
                    style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
                    <PocketBadge
                      label={`${serverTools.length} tools`}
                      tone={serverTools.length > 0 ? 'accent' : 'neutral'}
                    />
                    {server.hasAuthToken ? (
                      <PocketBadge label="Token in Keychain" tone="info" />
                    ) : (
                      <PocketBadge label="Geen token" />
                    )}
                    {server.lastConnectedAt ? (
                      <PocketBadge
                        label={`Verbonden ${formatRelative(server.lastConnectedAt)}`}
                        tone="success"
                      />
                    ) : (
                      <PocketBadge label="Niet verbonden" />
                    )}
                  </View>
                  {server.lastError ? (
                    <Text
                      style={{color: p.danger, fontSize: 12, lineHeight: 17}}>
                      Laatste fout: {server.lastError}
                    </Text>
                  ) : null}
                  <View
                    style={{
                      flexDirection: 'row',
                      gap: 8,
                      alignItems: 'center',
                    }}>
                    <PocketButton
                      label={
                        connecting
                          ? 'Verbinden…'
                          : serverTools.length > 0
                            ? 'Opnieuw verbinden'
                            : 'Verbinden en tools ophalen'
                      }
                      icon="refresh"
                      variant="secondary"
                      small
                      loading={connecting}
                      disabled={!networkEnabled || connecting}
                      onPress={() => void connectServer(server.id)}
                      style={{flex: 1}}
                    />
                  </View>
                  <PocketToggleRow
                    title="Server ingeschakeld"
                    subtitle="Uitgeschakelde servers en hun tools worden nooit aangeroepen."
                    value={server.enabled}
                    onValueChange={value =>
                      pocketStore.setMcpServerEnabled(server.id, value)
                    }
                  />
                </PocketCard>
              );
            })
          )}
        </View>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 22,
          }}>
          MCP-tools ({pocketStore.tools.length})
        </Text>
        <View style={{gap: 8, marginTop: 8}}>
          {pocketStore.tools.length === 0 ? (
            <Text style={{color: p.textMuted, fontSize: 12.5, lineHeight: 18}}>
              Verbind een server om tools te ontdekken. Ontdekte tools
              verschijnen hier en kunnen per agent worden geselecteerd.
            </Text>
          ) : (
            pocketStore.tools.map(tool => {
              const server = pocketStore.mcpServers.find(
                item => item.id === tool.serverId,
              );
              return (
                <View
                  key={tool.name}
                  style={{
                    borderRadius: 14,
                    backgroundColor: p.surface,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: withAlpha(
                      tool.enabled ? p.accent : p.border,
                      tool.enabled ? 0.35 : 0.075,
                    ),
                    padding: 12,
                    gap: 8,
                  }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                    }}>
                    <Text
                      style={{
                        color: p.text,
                        fontSize: 14,
                        fontWeight: '700',
                        flex: 1,
                      }}>
                      {tool.title}
                    </Text>
                    <PocketBadge label={RISK_LABEL[tool.risk]} tone="warning" />
                  </View>
                  <Text
                    selectable
                    style={{
                      color: p.textMuted,
                      fontSize: 11.5,
                      fontFamily: 'Menlo',
                    }}>
                    {tool.name}
                  </Text>
                  <Text
                    style={{
                      color: p.textSecondary,
                      fontSize: 12.5,
                      lineHeight: 18,
                    }}>
                    {tool.description}
                  </Text>
                  <Text style={{color: p.textFaint, fontSize: 11.5}}>
                    Server: {server?.name ?? 'onbekend'} ·{' '}
                    {server?.enabled ? 'server aan' : 'server uit'}
                  </Text>
                  <PocketToggleRow
                    title="Tool inschakelen"
                    value={tool.enabled}
                    onValueChange={value =>
                      pocketStore.setToolEnabled(tool.name, value)
                    }
                  />
                </View>
              );
            })
          )}
        </View>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 22,
          }}>
          Ingebouwde lokale tools ({BUILTIN_TOOLS.length})
        </Text>
        <View style={{gap: 8, marginTop: 8}}>
          {BUILTIN_TOOLS.map(tool => (
            <PocketCard key={tool.name} style={{gap: 5, padding: 13}}>
              <View
                style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                <Text
                  style={{
                    color: p.text,
                    fontSize: 13.5,
                    fontWeight: '700',
                    flex: 1,
                  }}>
                  {tool.title}
                </Text>
                <PocketBadge label="Lokaal" tone="success" />
              </View>
              <Text
                selectable
                style={{
                  color: p.textMuted,
                  fontSize: 11.5,
                  fontFamily: 'Menlo',
                }}>
                {tool.name}
              </Text>
              <Text
                style={{
                  color: p.textSecondary,
                  fontSize: 12.5,
                  lineHeight: 18,
                }}>
                {tool.description}
              </Text>
            </PocketCard>
          ))}
        </View>

        <View style={{height: 14}} />
        <PocketButton
          label="Netwerklog bekijken"
          icon="eye"
          variant="secondary"
          onPress={() => navigation.navigate(POCKET_ROUTES.PRIVACY)}
        />
        {connectingId ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              marginTop: 10,
            }}>
            <ActivityIndicator size="small" color={p.accent} />
            <Text style={{color: p.textMuted, fontSize: 12}}>
              MCP-server aanspreken…
            </Text>
          </View>
        ) : null}
        <Text
          style={{
            color: p.textFaint,
            fontSize: 11.5,
            lineHeight: 17,
            marginTop: 12,
          }}>
          Beveiliging: alleen https:// is toegestaan, met http:// uitsluitend
          voor localhost en privé-netwerkadressen. Tokens worden in de Keychain
          bewaard en niet in de POCKET-databestanden of logs gezet.
        </Text>
      </PocketScrollBody>

      <PocketModal
        visible={addOpen}
        onClose={() => {
          setAddOpen(false);
          setFormError(null);
        }}
        title="MCP-server toevoegen"
        subtitle="Streamable HTTP-endpoint"
        footer={
          <PocketButton
            label="Toevoegen en verbinden"
            icon="globe"
            loading={adding}
            onPress={() => void addServer()}
            style={{marginBottom: 4}}
          />
        }>
        {!networkEnabled ? (
          <PocketNotice
            tone="warning"
            message="Optionele netwerktoegang staat uit. Je kunt de server wel opslaan, maar niet verbinden tot je dit aanzet in Privacy."
          />
        ) : null}
        <PocketInput
          label="Naam"
          value={name}
          onChangeText={setName}
          placeholder="Bijvoorbeeld: Mijn thuislab"
          autoFocus
          maxLength={60}
        />
        <PocketInput
          label="Server-URL"
          value={url}
          onChangeText={setUrl}
          placeholder="https://voorbeeld.nl/mcp"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          hint="Alleen https, of http op localhost / 192.168.x.x / 10.x.x.x."
        />
        <PocketInput
          label="Bearer-token (optioneel)"
          value={token}
          onChangeText={setToken}
          placeholder="Wordt versleuteld in de Keychain bewaard"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
        {formError ? (
          <Text style={{color: p.danger, fontSize: 12.5, lineHeight: 18}}>
            {formError}
          </Text>
        ) : null}
        <PocketNotice message="Bij verbinden stuurt de app een initialize-verzoek en tools/list naar deze URL. Er worden geen documenten of chats meegestuurd." />
      </PocketModal>
    </PocketScreen>
  );
});
