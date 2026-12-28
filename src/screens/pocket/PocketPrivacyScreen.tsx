import React from 'react';
import {Alert, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';
import {ROUTES} from '../../utils/navigationConstants';
import {
  formatDateTime,
  extractErrorMessage,
  formatRelative,
} from '../../utils/pocketFormat';
import {pocketStore} from '../../store/PocketStore';
import {sharePocketFile} from '../../services/pocket/share';
import type {NetworkEventKind} from '../../services/pocket/types';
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

const NETWORK_LABEL: Record<NetworkEventKind, string> = {
  'hf-search': 'Hugging Face zoeken',
  'model-download': 'Modeldownload',
  'mcp-call': 'MCP-verzoek',
  'optional-web': 'Optioneel webverzoek',
  'update-check': 'Updatecontrole',
};

export const PocketPrivacyScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();
  const [exporting, setExporting] = React.useState(false);
  const [wiping, setWiping] = React.useState(false);
  const [pinMode, setPinMode] = React.useState<'set' | 'disable' | null>(null);
  const [pin, setPin] = React.useState('');
  const [pin2, setPin2] = React.useState('');
  const [pinError, setPinError] = React.useState('');
  const [pinBusy, setPinBusy] = React.useState(false);

  const prefs = pocketStore.preferences;
  const log = pocketStore.networkLog.slice(0, 40);
  const totalDocBytes = pocketStore.documents.reduce(
    (sum, doc) => sum + doc.sizeBytes,
    0,
  );

  const openPinModal = (mode: 'set' | 'disable') => {
    setPin('');
    setPin2('');
    setPinError('');
    setPinMode(mode);
  };

  const submitPin = async () => {
    if (!pinMode || pinBusy) {
      return;
    }
    setPinError('');
    if (!/^\d{4,8}$/.test(pin)) {
      setPinError('Kies een PIN van 4 tot 8 cijfers.');
      return;
    }
    if (pinMode === 'set' && pin !== pin2) {
      setPinError('De twee PIN-codes zijn niet gelijk.');
      return;
    }
    setPinBusy(true);
    try {
      if (pinMode === 'set') {
        await pocketStore.setAppLock(pin);
        setPinMode(null);
        Alert.alert(
          'Appvergrendeling staat aan',
          'Bij de volgende start of wanneer je terugkeert naar de app moet je de PIN invoeren.',
        );
      } else {
        const ok = await pocketStore.disableAppLock(pin);
        if (!ok) {
          setPinError('Onjuiste PIN.');
          return;
        }
        setPinMode(null);
      }
    } catch (error) {
      setPinError(extractErrorMessage(error));
    } finally {
      setPinBusy(false);
    }
  };

  const exportData = async () => {
    if (exporting) {
      return;
    }
    setExporting(true);
    try {
      const {path} = await pocketStore.exportAllPocketDataToFile();
      await sharePocketFile({
        uri: path,
        mime: 'application/json',
        title: 'POCKET AI export',
      });
    } catch (error) {
      const message = extractErrorMessage(error);
      if (!/cancel/i.test(message)) {
        Alert.alert('Exporteren mislukt', message);
      }
    } finally {
      setExporting(false);
    }
  };

  const clearCache = async () => {
    try {
      await pocketStore.clearExportCache();
      Alert.alert(
        'Exportcache gewist',
        'Eerder geëxporteerde JSON-bestanden in de exportmap zijn verwijderd. Documenten, projecten en notities blijven staan.',
      );
    } catch (error) {
      Alert.alert('Cache wissen mislukt', extractErrorMessage(error));
    }
  };

  const wipeData = () => {
    Alert.alert(
      'POCKET-gegevens wissen?',
      'Documenten, projecten, herstelpunten, transcripties, researchnotities, benchmarks, eigen agents/workflows en MCP-servers worden definitief van dit toestel verwijderd. Modellen en chatgeschiedenis blijven staan; die beheer je apart.',
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Alles wissen',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Zeker weten?',
              'Deze actie kan niet ongedaan worden gemaakt. Maak eerst een export als je je gegevens wilt bewaren.',
              [
                {text: 'Annuleren', style: 'cancel'},
                {
                  text: 'Definitief wissen',
                  style: 'destructive',
                  onPress: async () => {
                    setWiping(true);
                    try {
                      await pocketStore.wipePocketData({keepPreferences: true});
                      Alert.alert(
                        'Gegevens gewist',
                        'De POCKET-gegevens zijn van dit toestel verwijderd.',
                      );
                    } catch (error) {
                      Alert.alert('Wissen mislukt', extractErrorMessage(error));
                    } finally {
                      setWiping(false);
                    }
                  },
                },
              ],
            );
          },
        },
      ],
    );
  };

  return (
    <PocketScreen>
      <PocketHeader
        title="Privacy Center"
        subtitle="Lokaal, inzichtelijk en onder jouw controle"
        onBack={() => navigation.goBack()}
      />
      <PocketScrollBody>
        {pocketStore.storageWarning ? (
          <PocketNotice
            tone="warning"
            title="Opslagmelding"
            message={pocketStore.storageWarning}
          />
        ) : null}
        <PocketNotice
          title="Geen account, geen telemetrie"
          message="POCKET AI heeft geen accounts, advertenties of analytische tracking. Chats, documenten, projecten, agents en instellingen staan lokaal op dit toestel en worden niet naar een cloudback-up van de app geüpload. Bij het starten haalt de app een compacte compatibiliteitsregelset op bij cdn.jsdelivr.net. Ander netwerkverkeer gebeurt alleen wanneer jij iets downloadt, Hugging Face of PalsHub gebruikt, een MCP-server aanspreekt, feedback/benchmarkgegevens deelt of de optionele lokale API-server gebruikt."
        />

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Lokale gegevens
        </Text>
        <PocketCard style={{gap: 9, marginTop: 8}}>
          <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
            <PocketBadge
              label={`${pocketStore.documents.length} documenten`}
              tone="accent"
            />
            <PocketBadge
              label={`${pocketStore.documents.reduce((sum, doc) => sum + doc.chunkCount, 0)} fragmenten`}
            />
            <PocketBadge
              label={`${pocketStore.projects.length} projecten`}
              tone="info"
            />
            <PocketBadge
              label={`${pocketStore.transcripts.length} transcripties`}
              tone="success"
            />
            <PocketBadge
              label={`${pocketStore.researchNotes.length} notities`}
            />
            <PocketBadge label={`${pocketStore.agents.length} agents`} />
            <PocketBadge label={`${pocketStore.workflows.length} workflows`} />
            <PocketBadge
              label={`${pocketStore.benchmarks.length} benchmarks`}
            />
            <PocketBadge
              label={`${pocketStore.mcpServers.length} MCP-servers`}
            />
          </View>
          <Text style={{color: p.textMuted, fontSize: 12.5, lineHeight: 18}}>
            Documentbestanden:{' '}
            {`${(totalDocBytes / (1024 * 1024)).toFixed(2)} MB`} aan
            geïmporteerde en gegenereerde bestanden (exclusief projectmappen).
          </Text>
          <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 8}}>
            <PocketButton
              label={exporting ? 'Exporteren…' : 'Alles exporteren'}
              icon="download"
              small
              loading={exporting}
              onPress={() => void exportData()}
            />
            <PocketButton
              label="Exportcache wissen"
              icon="trash"
              variant="secondary"
              small
              onPress={() => void clearCache()}
            />
          </View>
          <Text style={{color: p.textFaint, fontSize: 11.5, lineHeight: 17}}>
            De export bevat POCKET-documenten, agents, workflows, transcripties,
            researchnotities, instellingen en logs als JSON. Modellen en
            chatgeschiedenis zitten er niet in. Het bestand wordt via het
            deelmenu van je toestel gestuurd waar jij kiest; de app uploadt
            niets zelf.
          </Text>
        </PocketCard>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Beveiliging
        </Text>
        <View style={{gap: 9, marginTop: 8}}>
          <PocketToggleRow
            title="Appvergrendeling (PIN)"
            subtitle="Vraagt een PIN bij het starten van de app en bij terugkeer uit de achtergrond."
            value={prefs.appLockEnabled}
            onValueChange={value => openPinModal(value ? 'set' : 'disable')}
          />
          {prefs.appLockEnabled ? (
            <>
              <PocketToggleRow
                title="Vergrendelen op achtergrond"
                subtitle="Vergrendelt zodra de app naar de achtergrond gaat."
                value={prefs.lockOnBackground}
                onValueChange={value =>
                  pocketStore.setPreference('lockOnBackground', value)
                }
              />
              <PocketButton
                label="Nu vergrendelen"
                icon="lock"
                variant="secondary"
                small
                onPress={() => pocketStore.lockNow()}
              />
            </>
          ) : null}
          <Text style={{color: p.textMuted, fontSize: 12.5, lineHeight: 18}}>
            De PIN wordt nooit als platte tekst bewaard. POCKET slaat een salted
            PBKDF2-SHA256-hash (60.000 iteraties) op in de beveiligde Keychain
            van Android; oudere hashes worden bij de volgende ontgrendeling
            automatisch bijgewerkt. Na elke 5 foutieve pogingen volgt een
            tijdelijke wachttijd (30 seconden tot maximaal 5 minuten).
            MCP-tokens en de Hugging Face-token staan eveneens in de Keychain.
            Dit is een lokale app-blokkade, geen biometrische beveiliging.
          </Text>
        </View>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Netwerk en toestemmingen
        </Text>
        <View style={{gap: 9, marginTop: 8}}>
          <PocketToggleRow
            title="Optionele netwerkfuncties"
            subtitle="Hugging Face-catalogus, modeldownloads en MCP-verzoeken. Uit = POCKET-tools blijven volledig offline."
            value={prefs.allowOptionalNetwork}
            onValueChange={value =>
              pocketStore.setPreference('allowOptionalNetwork', value)
            }
          />
          <PocketCard style={{gap: 8}}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
              <PocketIcon name="wifi" size={17} color={p.accent} />
              <Text
                style={{
                  color: p.text,
                  fontSize: 14,
                  fontWeight: '700',
                  flex: 1,
                }}>
                Netwerklog
              </Text>
              <PocketIconButton
                icon="trash"
                accessibilityLabel="Netwerklog wissen"
                size={32}
                disabled={log.length === 0}
                onPress={() => pocketStore.clearNetworkLog()}
              />
            </View>
            <Text style={{color: p.textMuted, fontSize: 12, lineHeight: 17}}>
              Alleen gebeurtenissen die de app zelf start vanuit dit toestel.
              Een MCP-server kan zelf verdere verzoeken doen; die vallen buiten
              dit log.
            </Text>
            {log.length === 0 ? (
              <Text style={{color: p.textMuted, fontSize: 12.5}}>
                Nog geen netwerkgebeurtenissen vastgelegd.
              </Text>
            ) : (
              log.map(entry => (
                <View
                  key={entry.id}
                  style={{
                    padding: 9,
                    borderRadius: 10,
                    backgroundColor: p.surfaceInset,
                    gap: 3,
                  }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 7,
                    }}>
                    <Text
                      style={{
                        color: p.accent,
                        fontSize: 11,
                        fontWeight: '700',
                      }}>
                      {NETWORK_LABEL[entry.kind]}
                    </Text>
                    <Text style={{color: p.textFaint, fontSize: 11, flex: 1}}>
                      {formatRelative(entry.at)}
                    </Text>
                    <PocketBadge
                      label={
                        entry.userInitiated ? 'Door jou gestart' : 'Automatisch'
                      }
                      tone={entry.userInitiated ? 'neutral' : 'warning'}
                    />
                  </View>
                  <Text
                    style={{
                      color: p.textSecondary,
                      fontSize: 12.5,
                      lineHeight: 18,
                    }}>
                    {entry.description}
                  </Text>
                  {entry.host ? (
                    <Text style={{color: p.textMuted, fontSize: 11.5}}>
                      Host: {entry.host} · {formatDateTime(entry.at)}
                    </Text>
                  ) : null}
                </View>
              ))
            )}
          </PocketCard>
        </View>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Chats en modellen
        </Text>
        <View style={{gap: 8, marginTop: 8}}>
          <PocketButton
            label="Chats beheren"
            icon="chat"
            variant="secondary"
            onPress={() => navigation.navigate(POCKET_ROUTES.CHAT_SESSIONS)}
          />
          <PocketButton
            label="Modellen beheren"
            icon="models"
            variant="secondary"
            onPress={() => navigation.navigate(ROUTES.MODELS)}
          />
          <Text style={{color: p.textMuted, fontSize: 12, lineHeight: 17}}>
            Gesprekken en modellen staan in de bestaande PocketPal-opslag.
            Verwijder ze daarom via deze knoppen; de knop hieronder wist alleen
            POCKET-eigen gegevens.
          </Text>
        </View>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Gegevens wissen
        </Text>
        <View style={{gap: 9, marginTop: 8}}>
          <PocketButton
            label={wiping ? 'Wissen…' : 'POCKET-gegevens wissen'}
            icon="trash"
            variant="danger"
            loading={wiping}
            onPress={wipeData}
          />
          <Text style={{color: p.textMuted, fontSize: 12, lineHeight: 17}}>
            Wist documenten, projectmappen, herstelpunten, transcripties,
            researchnotities, benchmarks, netwerklog, exportbestanden, eigen
            agents/workflows, gekoppelde agent-chatpersona's en
            MCP-servers/tokens. Ingebouwde agents en workflows worden opnieuw
            aangemaakt. Modellen, chatgeschiedenis en je PIN-instelling blijven
            staan.
          </Text>
        </View>

        <View style={{height: 12}} />
        <PocketCard style={{gap: 6}}>
          <Text style={{color: p.text, fontSize: 13.5, fontWeight: '700'}}>
            Wat de app nooit doet
          </Text>
          <Text
            style={{color: p.textSecondary, fontSize: 12.5, lineHeight: 19}}>
            • Chatinhoud, prompts of documenten uploaden zonder dat jij een
            externe actie start.{'\n'}• Verborgen netwerkverzoeken namens een
            agent; elke MCP-toolaanroep vraagt toestemming.{'\n'}• Externe
            (remote) modellen gebruiken voor POCKET-agents, research, workflows
            of coding.{'\n'}• API-sleutels of tokens in logs of exportbestanden
            zetten.
          </Text>
        </PocketCard>
      </PocketScrollBody>

      <PocketModal
        visible={Boolean(pinMode)}
        onClose={() => {
          if (!pinBusy) {
            setPinMode(null);
          }
        }}
        title={pinMode === 'set' ? 'PIN instellen' : 'PIN uitschakelen'}
        subtitle={
          pinMode === 'set' ? 'Kies 4 tot 8 cijfers' : 'Voer je huidige PIN in'
        }
        footer={
          <PocketButton
            label={
              pinMode === 'set'
                ? 'Vergrendeling inschakelen'
                : 'Vergrendeling uitschakelen'
            }
            icon="lock"
            loading={pinBusy}
            onPress={() => void submitPin()}
            style={{marginBottom: 4}}
          />
        }>
        <PocketInput
          label="PIN"
          value={pin}
          onChangeText={text => {
            setPin(text.replace(/\D/g, '').slice(0, 8));
            setPinError('');
          }}
          secureTextEntry
          keyboardType="number-pad"
          maxLength={8}
          autoFocus
        />
        {pinMode === 'set' ? (
          <PocketInput
            label="Herhaal PIN"
            value={pin2}
            onChangeText={text => {
              setPin2(text.replace(/\D/g, '').slice(0, 8));
              setPinError('');
            }}
            secureTextEntry
            keyboardType="number-pad"
            maxLength={8}
            error={pinError || undefined}
          />
        ) : pinError ? (
          <Text style={{color: p.danger, fontSize: 12.5}}>{pinError}</Text>
        ) : null}
      </PocketModal>
    </PocketScreen>
  );
});
