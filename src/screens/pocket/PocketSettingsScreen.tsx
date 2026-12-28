import React from 'react';
import {Alert, Pressable, StyleSheet, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';
import DeviceInfo from 'react-native-device-info';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';
import {ROUTES} from '../../utils/navigationConstants';
import {formatBytes, extractErrorMessage} from '../../utils/pocketFormat';
import {POCKET_ACCENT_LIST} from '../../theme/pocket';
import {
  POCKET_LAYER_VERSION,
  POCKET_TAGLINE,
  pocketStore,
} from '../../store/PocketStore';
import {CHAT_MODES} from '../../services/pocket/chatModes';
import {uiStore} from '../../store';
import {PocketIcon} from '../../components/pocket/PocketIcon';
import {PocketScrollBody} from '../../components/pocket/PocketChrome';
import {
  PocketButton,
  PocketCard,
  PocketChip,
  PocketHeader,
  PocketInput,
  PocketNotice,
  PocketScreen,
  PocketSegmented,
  PocketToggleRow,
} from '../../components/pocket/PocketUI';

export const PocketSettingsScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();

  const prefs = pocketStore.preferences;
  const [instructions, setInstructions] = React.useState(
    prefs.customInstructions,
  );
  const [instructionsDirty, setInstructionsDirty] = React.useState(false);
  const [cacheBusy, setCacheBusy] = React.useState(false);

  const saveInstructions = () => {
    pocketStore.setPreference('customInstructions', instructions.trim());
    setInstructionsDirty(false);
    Alert.alert(
      'Instructies opgeslagen',
      "Bestaande POCKET-moduspersona's zijn bijgewerkt. Nieuwe of gewisselde modi gebruiken de nieuwe instructies.",
    );
  };

  const clearCache = async () => {
    setCacheBusy(true);
    try {
      await pocketStore.clearExportCache();
      Alert.alert(
        'Exportcache gewist',
        'Eerdere JSON-exports in de exportmap zijn verwijderd.',
      );
    } catch (error) {
      Alert.alert('Wissen mislukt', extractErrorMessage(error));
    } finally {
      setCacheBusy(false);
    }
  };

  const appVersion = DeviceInfo.getVersion();
  const buildNumber = DeviceInfo.getBuildNumber();

  return (
    <PocketScreen>
      <PocketHeader
        title="Instellingen"
        subtitle="POCKET AI"
        onBack={() => navigation.goBack()}
      />
      <PocketScrollBody>
        <Text style={{color: p.text, fontSize: 15, fontWeight: '700'}}>
          Weergave
        </Text>
        <PocketCard style={{gap: 12, marginTop: 8}}>
          <View style={{gap: 6}}>
            <Text
              style={{
                color: p.textSecondary,
                fontSize: 12.5,
                fontWeight: '600',
              }}>
              Thema
            </Text>
            <PocketSegmented
              options={[
                {value: 'dark', label: 'Dark (standaard)'},
                {value: 'light', label: 'Light'},
              ]}
              value={uiStore.colorScheme}
              onChange={value =>
                pocketStore.setColorScheme(value as 'dark' | 'light')
              }
            />
            <Text style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
              Het thema geldt voor zowel POCKET-schermen als de bestaande
              PocketPal-schermen.
            </Text>
          </View>
          <View style={{gap: 8}}>
            <Text
              style={{
                color: p.textSecondary,
                fontSize: 12.5,
                fontWeight: '600',
              }}>
              Accentkleur
            </Text>
            <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 10}}>
              {POCKET_ACCENT_LIST.map(accent => {
                const selected = prefs.accent === accent.id;
                return (
                  <Pressable
                    key={accent.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Accent ${accent.label}`}
                    accessibilityState={{selected}}
                    onPress={() => pocketStore.setAccent(accent.id)}
                    style={{alignItems: 'center', gap: 5}}>
                    <View
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 19,
                        backgroundColor: accent.primary,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 2,
                        borderColor: selected ? p.text : 'transparent',
                      }}>
                      {selected ? (
                        <PocketIcon
                          name="check"
                          size={17}
                          color="#FFFFFF"
                          strokeWidth={2.4}
                        />
                      ) : null}
                    </View>
                    <Text
                      style={{
                        color: selected ? p.text : p.textMuted,
                        fontSize: 11,
                        fontWeight: selected ? '700' : '500',
                      }}>
                      {accent.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              padding: 12,
              borderRadius: 12,
              backgroundColor: p.surfaceInset,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: p.border,
            }}>
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                backgroundColor: p.accent,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <PocketIcon name="sparkles" size={16} color={p.onAccent} />
            </View>
            <View style={{flex: 1}}>
              <Text style={{color: p.text, fontSize: 13.5, fontWeight: '700'}}>
                Voorbeeld van je accent
              </Text>
              <Text style={{color: p.textMuted, fontSize: 12, marginTop: 2}}>
                {POCKET_TAGLINE}
              </Text>
            </View>
          </View>
        </PocketCard>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          AI
        </Text>
        <PocketCard style={{gap: 12, marginTop: 8}}>
          <View style={{gap: 7}}>
            <Text
              style={{
                color: p.textSecondary,
                fontSize: 12.5,
                fontWeight: '600',
              }}>
              Standaard chatmodus
            </Text>
            <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 7}}>
              {CHAT_MODES.map(mode => (
                <PocketChip
                  key={mode.id}
                  label={mode.label}
                  selected={prefs.defaultMode === mode.id}
                  onPress={() =>
                    pocketStore.setPreference('defaultMode', mode.id)
                  }
                />
              ))}
            </View>
            <Text style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
              De standaardmodus wordt gebruikt bij een nieuwe chat vanuit Home
              of Gesprekken. Elke modus is een lokale Pal met een eigen system
              prompt en temperatuur.
            </Text>
          </View>
          <View style={{gap: 7}}>
            <Text
              style={{
                color: p.textSecondary,
                fontSize: 12.5,
                fontWeight: '600',
              }}>
              Standaardagent
            </Text>
            <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 7}}>
              <PocketChip
                label="Automatisch"
                selected={!prefs.defaultAgentId}
                onPress={() =>
                  pocketStore.setPreference('defaultAgentId', undefined)
                }
              />
              {pocketStore.agents.map(agent => (
                <PocketChip
                  key={agent.id}
                  label={agent.name}
                  selected={prefs.defaultAgentId === agent.id}
                  onPress={() =>
                    pocketStore.setPreference('defaultAgentId', agent.id)
                  }
                />
              ))}
            </View>
            <Text style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
              Gebruikt door workflowstappen zonder vaste agent. Automatisch
              kiest General Assistant.
            </Text>
          </View>
          <View style={{gap: 7}}>
            <Text
              style={{
                color: p.textSecondary,
                fontSize: 12.5,
                fontWeight: '600',
              }}>
              Actief model
            </Text>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
              <Text
                numberOfLines={1}
                style={{
                  color: p.text,
                  fontSize: 13.5,
                  fontWeight: '700',
                  flex: 1,
                }}>
                {pocketStore.activeModelName ?? 'Geen model geladen'}
              </Text>
              <PocketButton
                label="Model Center"
                icon="models"
                variant="secondary"
                small
                onPress={() => navigation.navigate(ROUTES.MODELS)}
              />
            </View>
          </View>
          <View style={{gap: 7}}>
            <PocketInput
              label="Custom instructions voor POCKET-modi"
              value={instructions}
              onChangeText={text => {
                setInstructions(text);
                setInstructionsDirty(text.trim() !== prefs.customInstructions);
              }}
              placeholder="Bijvoorbeeld: Antwoord altijd in het Nederlands en wees beknopt."
              multiline
              minHeight={84}
              maxLength={1200}
            />
            <PocketButton
              label="Instructies opslaan"
              icon="check"
              small
              disabled={!instructionsDirty}
              onPress={saveInstructions}
            />
          </View>
        </PocketCard>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Modellen en opslag
        </Text>
        <PocketCard style={{gap: 9, marginTop: 8}}>
          <Text style={{color: p.textMuted, fontSize: 12.5, lineHeight: 18}}>
            Vrije opslag:{' '}
            {pocketStore.hardware?.freeStorageBytes != null
              ? formatBytes(pocketStore.hardware.freeStorageBytes)
              : 'onbekend'}{' '}
            · Documenten: {pocketStore.documents.length} (
            {formatBytes(
              pocketStore.documents.reduce(
                (sum, doc) => sum + doc.sizeBytes,
                0,
              ),
            )}
            )
          </Text>
          <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 8}}>
            <PocketButton
              label="Model Center"
              icon="models"
              variant="secondary"
              small
              onPress={() => navigation.navigate(ROUTES.MODELS)}
            />
            <PocketButton
              label="Document Center"
              icon="files"
              variant="secondary"
              small
              onPress={() => navigation.navigate(POCKET_ROUTES.FILES)}
            />
            <PocketButton
              label="Performance"
              icon="performance"
              variant="secondary"
              small
              onPress={() => navigation.navigate(POCKET_ROUTES.PERFORMANCE)}
            />
            <PocketButton
              label={cacheBusy ? 'Wissen…' : 'Exportcache wissen'}
              icon="trash"
              variant="secondary"
              small
              loading={cacheBusy}
              onPress={() => void clearCache()}
            />
          </View>
          <PocketButton
            label="Geavanceerd PocketPal-modelbeheer (lokaal bestand toevoegen)"
            icon="upload"
            variant="ghost"
            small
            onPress={() => navigation.navigate(POCKET_ROUTES.LEGACY_MODELS)}
          />
        </PocketCard>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Privacy en netwerk
        </Text>
        <View style={{gap: 9, marginTop: 8}}>
          <PocketToggleRow
            title="Optionele netwerkfuncties"
            subtitle="Hugging Face-catalogus, modeldownloads en MCP. Uit = POCKET-tools blijven offline."
            value={prefs.allowOptionalNetwork}
            onValueChange={value =>
              pocketStore.setPreference('allowOptionalNetwork', value)
            }
          />
          <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 8}}>
            <PocketButton
              label="Privacy Center"
              icon="privacy"
              variant="secondary"
              small
              onPress={() => navigation.navigate(POCKET_ROUTES.PRIVACY)}
            />
            <PocketButton
              label="MCP & tools"
              icon="globe"
              variant="secondary"
              small
              onPress={() => navigation.navigate(POCKET_ROUTES.MCP)}
            />
            <PocketButton
              label="Gesprekken"
              icon="chat"
              variant="secondary"
              small
              onPress={() => navigation.navigate(POCKET_ROUTES.CHAT_SESSIONS)}
            />
          </View>
        </View>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Over POCKET AI
        </Text>
        <PocketCard style={{gap: 7, marginTop: 8}}>
          <Text
            style={{
              color: p.text,
              fontSize: 15,
              fontWeight: '800',
              letterSpacing: 0.4,
            }}>
            POCKET AI
          </Text>
          <Text
            style={{
              color: p.textMuted,
              fontSize: 11.5,
              fontWeight: '700',
              letterSpacing: 1.2,
            }}>
            {POCKET_TAGLINE}
          </Text>
          <Text
            style={{color: p.textSecondary, fontSize: 12.5, lineHeight: 18}}>
            Versie {appVersion} (build {buildNumber}) · POCKET-laag{' '}
            {POCKET_LAYER_VERSION} · basis: PocketPal AI 1.25.1 (MIT).
          </Text>
          <Text style={{color: p.textMuted, fontSize: 12, lineHeight: 17}}>
            Onafhankelijke fork/afgeleid project. Niet de officiële PocketPal-
            of OpenCode-app.
          </Text>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 8,
              marginTop: 4,
            }}>
            <PocketButton
              label="Over & licenties"
              icon="info"
              small
              onPress={() => navigation.navigate(POCKET_ROUTES.ABOUT_POCKET)}
            />
            <PocketButton
              label="PocketPal-instellingen (legacy)"
              icon="settings"
              variant="secondary"
              small
              onPress={() => navigation.navigate(POCKET_ROUTES.LEGACY_SETTINGS)}
            />
            <PocketButton
              label="Pals (experimenteel)"
              icon="agents"
              variant="secondary"
              small
              onPress={() => navigation.navigate(POCKET_ROUTES.PALS)}
            />
            <PocketButton
              label="PocketPal Benchmark"
              icon="performance"
              variant="secondary"
              small
              onPress={() => navigation.navigate(POCKET_ROUTES.BENCHMARK)}
            />
          </View>
        </PocketCard>
        <View style={{height: 12}} />
        <PocketNotice
          icon="info"
          message="POCKET AI gebruikt alleen lokale modellen voor agents, research, workflows en coding. Een extern OpenAI-compatibel model dat je in de legacy-instellingen configureert, blijft werken in de gewone chat, maar wordt door de POCKET-tools geweigerd."
        />
      </PocketScrollBody>
    </PocketScreen>
  );
});
