import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';
import {pick, types} from '@react-native-documents/picker';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {useVoiceCapture} from '../../hooks/useVoiceCapture';
import {ROUTES} from '../../utils/navigationConstants';
import {
  formatDateTime,
  extractErrorMessage,
  truncate,
} from '../../utils/pocketFormat';
import {withAlpha} from '../../theme/pocket';
import {asrStore, deepLinkStore, ttsStore} from '../../store';
import {pocketStore} from '../../store/PocketStore';
import type {AsrTier} from '../../services/asr/types';
import {getSystemVoices} from '../../services/tts';
import type {Voice} from '../../services/tts';
import {l10n} from '../../locales';
import type {VoiceTranscript} from '../../services/pocket/types';
import {PocketIcon} from '../../components/pocket/PocketIcon';
import {
  PocketBadge,
  PocketButton,
  PocketCard,
  PocketChip,
  PocketEmpty,
  PocketHeader,
  PocketIconButton,
  PocketInput,
  PocketModal,
  PocketNotice,
  PocketProgressBar,
  PocketScreen,
  PocketSegmented,
} from '../../components/pocket/PocketUI';

const TIERS: Array<{id: AsrTier; label: string}> = [
  {id: 'base', label: 'Base'},
  {id: 'small', label: 'Small'},
  {id: 'large-turbo', label: 'Large Turbo'},
];

const LANGUAGES: Array<{code: string | null; label: string}> = [
  {code: null, label: 'Auto'},
  {code: 'nl', label: 'NL'},
  {code: 'en', label: 'EN'},
  {code: 'de', label: 'DE'},
  {code: 'fr', label: 'FR'},
  {code: 'es', label: 'ES'},
];

type VoiceTab = 'mic' | 'file' | 'speak';

export const PocketVoiceScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();

  const [tab, setTab] = React.useState<VoiceTab>('mic');
  const [liveTranscript, setLiveTranscript] = React.useState('');
  const [fileBusy, setFileBusy] = React.useState(false);
  const [voices, setVoices] = React.useState<Voice[]>([]);
  const [voicesLoading, setVoicesLoading] = React.useState(false);
  const [voicesError, setVoicesError] = React.useState<string | null>(null);
  const [speakText, setSpeakText] = React.useState(
    'Hallo, dit is POCKET AI. Ik draai lokaal op je toestel.',
  );
  const [playing, setPlaying] = React.useState(false);
  const [detail, setDetail] = React.useState<VoiceTranscript | null>(null);

  const capture = useVoiceCapture({
    onTranscript: text => {
      const clean = text.trim();
      if (!clean) {
        return;
      }
      setLiveTranscript(clean);
      pocketStore.addTranscript({
        title: `Spraakopname ${formatDateTime(Date.now())}`,
        text: clean,
        language: asrStore.spokenLanguage ?? undefined,
        source: 'microphone',
      });
    },
  });

  React.useEffect(() => {
    return () => {
      // The hook cancels only captures it started; calling cancel here is safe
      // while recording and prevents a hot mic after leaving the screen.
      if (asrStore.captureState === 'recording') {
        capture.cancel();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tier = asrStore.selectedTier;
  const tierState = asrStore.selectedTierState;
  const progress = asrStore.downloadProgress[tier] ?? 0;
  const captureState = asrStore.captureState;
  const recording = captureState === 'recording';
  const transcribing = captureState === 'transcribing';
  const levels = asrStore.inputLevels;
  const levelsShown = levels.slice(-26);
  const waveBars = levelsShown.length > 0 ? levelsShown : new Array(26).fill(0);

  const startRecording = () => {
    if (!asrStore.asrAvailable) {
      Alert.alert(
        'Spraakherkenning niet beschikbaar',
        'Op dit toestel is de ASR-engine niet beschikbaar volgens de apparaatcontrole.',
      );
      return;
    }
    if (tierState !== 'ready') {
      Alert.alert(
        'Whisper-model ontbreekt',
        'Download eerst een Whisper-model hierboven.',
      );
      return;
    }
    setLiveTranscript('');
    capture.start();
  };

  const downloadTier = async () => {
    try {
      await asrStore.downloadModel(tier);
    } catch (error) {
      Alert.alert('Download mislukt', extractErrorMessage(error));
    }
  };

  const sendToChat = (text: string) => {
    if (!text.trim()) {
      return;
    }
    deepLinkStore.setPendingMessage(text.trim());
    navigation.navigate(ROUTES.CHAT);
  };

  const importWav = async () => {
    if (fileBusy || pocketStore.transcribingDocId) {
      return;
    }
    try {
      const [file] = await pick({
        type: Platform.OS === 'ios' ? 'public.data' : types.allFiles,
      });
      if (!file) {
        return;
      }
      setFileBusy(true);
      const name = file.name || file.uri.split('/').pop() || 'audio.wav';
      if (!/\.wav$/i.test(name)) {
        Alert.alert(
          'Alleen WAV',
          'Kies een .wav-bestand (16-bit PCM of float). Andere audiobestanden worden niet lokaal gedecodeerd.',
        );
        return;
      }
      const doc = await pocketStore.importDocumentFile({
        uri: file.uri,
        name,
        size: file.size ?? undefined,
        type: file.type ?? undefined,
      });
      const transcript = await pocketStore.transcribeDocumentAudio(doc.id);
      setLiveTranscript(transcript.text);
      Alert.alert(
        'Transcriptie klaar',
        `${transcript.text.split(/\s+/).length} woorden opgeslagen in je transcripties.`,
      );
    } catch (error) {
      const message = extractErrorMessage(error);
      if (!/cancel|dismiss|user canceled/i.test(message)) {
        Alert.alert('WAV transcriberen mislukt', message);
      }
    } finally {
      setFileBusy(false);
    }
  };

  const loadVoices = async () => {
    setVoicesLoading(true);
    setVoicesError(null);
    try {
      const list = await getSystemVoices(l10n.en.voiceAndSpeech);
      setVoices(list);
    } catch (error) {
      setVoicesError(extractErrorMessage(error));
    } finally {
      setVoicesLoading(false);
    }
  };

  const playPreview = async () => {
    if (!ttsStore.isTTSAvailable) {
      return;
    }
    if (!speakText.trim()) {
      Alert.alert('Geen tekst', 'Typ eerst tekst om uit te spreken.');
      return;
    }
    setPlaying(true);
    try {
      await ttsStore.play(
        `pocket-voice-preview-${Date.now()}`,
        speakText.trim(),
      );
    } catch (error) {
      Alert.alert('Uitspraak mislukt', extractErrorMessage(error));
    } finally {
      setPlaying(false);
    }
  };

  const renderAsrSetup = () => (
    <PocketCard style={{gap: 10}}>
      <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
        <PocketIcon name="mic" size={18} color={p.accent} />
        <Text
          style={{color: p.text, fontSize: 14.5, fontWeight: '700', flex: 1}}>
          Lokaal Whisper-model
        </Text>
        <PocketBadge
          label={
            tierState === 'ready'
              ? 'Geïnstalleerd'
              : tierState === 'downloading'
                ? 'Downloaden'
                : tierState === 'error'
                  ? 'Fout'
                  : 'Niet geïnstalleerd'
          }
          tone={
            tierState === 'ready'
              ? 'success'
              : tierState === 'error'
                ? 'danger'
                : tierState === 'downloading'
                  ? 'warning'
                  : 'neutral'
          }
        />
      </View>
      <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 7}}>
        {TIERS.map(item => (
          <PocketChip
            key={item.id}
            label={item.label}
            selected={tier === item.id}
            disabled={tierState === 'downloading' || recording || transcribing}
            onPress={() => asrStore.selectTier(item.id)}
          />
        ))}
      </View>
      {tierState === 'downloading' ? (
        <PocketProgressBar progress={progress} />
      ) : null}
      {tierState !== 'ready' ? (
        <PocketButton
          label={
            tierState === 'downloading'
              ? `Downloaden… ${Math.round(progress * 100)}%`
              : 'Whisper-model downloaden'
          }
          icon="download"
          variant="secondary"
          small
          loading={tierState === 'downloading'}
          disabled={tierState === 'downloading'}
          onPress={() => void downloadTier()}
        />
      ) : null}
      <View style={{gap: 6}}>
        <Text
          style={{color: p.textSecondary, fontSize: 12.5, fontWeight: '600'}}>
          Gesproken taal
        </Text>
        <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 7}}>
          {LANGUAGES.map(language => (
            <PocketChip
              key={language.label}
              label={language.label}
              selected={asrStore.spokenLanguage === language.code}
              onPress={() => asrStore.setSpokenLanguage(language.code)}
            />
          ))}
        </View>
      </View>
      {!asrStore.asrAvailable ? (
        <Text style={{color: p.warning, fontSize: 12, lineHeight: 17}}>
          De ASR-controle meldt dat spraakherkenning op dit toestel niet
          beschikbaar is. WAV-transcriptie kan dan niet starten.
        </Text>
      ) : null}
      <Text style={{color: p.textFaint, fontSize: 11.5, lineHeight: 16}}>
        Whisper draait lokaal via whisper.rn. Het model wordt één keer
        gedownload en daarna offline gebruikt. Grotere tiers zijn nauwkeuriger
        maar gebruiken meer RAM en opslag.
      </Text>
    </PocketCard>
  );

  const renderMic = () => (
    <View style={{gap: 12}}>
      <PocketCard style={{gap: 14, alignItems: 'center', paddingVertical: 20}}>
        <View
          style={{
            width: 78,
            height: 78,
            borderRadius: 39,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: recording
              ? p.dangerSoft
              : transcribing
                ? p.warningSoft
                : p.accentSoft,
            borderWidth: 2,
            borderColor: recording
              ? withAlpha(p.danger, 0.6)
              : withAlpha(p.accent, 0.4),
          }}>
          {transcribing ? (
            <ActivityIndicator color={p.warning} />
          ) : (
            <PocketIcon
              name="mic"
              size={34}
              color={recording ? p.danger : p.accent}
            />
          )}
        </View>
        <View style={{alignItems: 'center', gap: 4}}>
          <Text style={{color: p.text, fontSize: 16, fontWeight: '700'}}>
            {recording
              ? 'Opnemen…'
              : transcribing
                ? 'Transcriberen…'
                : captureState === 'requesting_perm'
                  ? 'Microfoontoestemming vragen…'
                  : captureState === 'error'
                    ? 'Opname mislukt'
                    : 'Klaar om op te nemen'}
          </Text>
          <Text
            style={{
              color: p.textMuted,
              fontSize: 12.5,
              textAlign: 'center',
              lineHeight: 18,
            }}>
            {recording
              ? 'Spreek duidelijk. Tik op Stop om lokaal te transcriberen.'
              : 'De microfoon wordt alleen tijdens opnemen gebruikt. Er wordt niets naar internet gestuurd.'}
          </Text>
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            height: 52,
            gap: 3,
          }}>
          {waveBars.map((level, index) => {
            const value = Math.max(0, Math.min(1, Number(level) || 0));
            const height = recording ? 5 + value * 40 : 5;
            return (
              <View
                key={index}
                style={{
                  width: 4,
                  height,
                  borderRadius: 2,
                  backgroundColor: recording
                    ? withAlpha(p.accent, 0.45 + value * 0.55)
                    : p.borderStrong,
                }}
              />
            );
          })}
        </View>

        <View style={{flexDirection: 'row', gap: 10, width: '100%'}}>
          {!recording && !transcribing ? (
            <PocketButton
              label="Opname starten"
              icon="mic"
              onPress={startRecording}
              disabled={tierState !== 'ready'}
              style={{flex: 1}}
            />
          ) : null}
          {recording ? (
            <>
              <PocketButton
                label="Stop & transcriberen"
                icon="stop"
                onPress={() => capture.stop()}
                style={{flex: 1}}
              />
              <PocketButton
                label="Annuleren"
                variant="danger"
                icon="close"
                onPress={() => capture.cancel()}
              />
            </>
          ) : null}
          {transcribing ? (
            <PocketButton
              label="Annuleren"
              variant="danger"
              icon="close"
              onPress={() => capture.cancel()}
              style={{flex: 1}}
            />
          ) : null}
        </View>
        {captureState === 'error' ? (
          <Text
            style={{
              color: p.danger,
              fontSize: 12,
              textAlign: 'center',
              lineHeight: 17,
            }}>
            De opname of transcriptie is gestopt met een fout. Controleer
            microfoontoestemming en probeer opnieuw.
          </Text>
        ) : null}
      </PocketCard>

      {liveTranscript ? (
        <PocketCard style={{gap: 9, borderColor: withAlpha(p.accent, 0.3)}}>
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 7}}>
            <PocketIcon name="chat" size={16} color={p.accent} />
            <Text
              style={{
                color: p.textSecondary,
                fontSize: 12.5,
                fontWeight: '700',
              }}>
              Laatste transcriptie
            </Text>
          </View>
          <Text
            selectable
            style={{color: p.text, fontSize: 14, lineHeight: 20}}>
            {liveTranscript}
          </Text>
          <PocketButton
            label="Naar chat sturen"
            icon="send"
            small
            variant="secondary"
            onPress={() => sendToChat(liveTranscript)}
          />
        </PocketCard>
      ) : null}

      <PocketNotice
        icon="info"
        message="Opnames worden direct lokaal getranscribeerd en daarna niet als audiobestand bewaard. Audioweergave van opnames en realtime meeluisteren zijn daarom niet inbegrepen."
      />
    </View>
  );

  const renderFile = () => (
    <View style={{gap: 12}}>
      <PocketCard style={{gap: 10}}>
        <Text style={{color: p.text, fontSize: 14.5, fontWeight: '700'}}>
          WAV-audiobestand transcriberen
        </Text>
        <Text style={{color: p.textSecondary, fontSize: 12.5, lineHeight: 19}}>
          Kies een lokaal .wav-bestand. De app decodeert 8/16/24/32-bit PCM of
          32-bit float WAV naar 16 kHz mono, splitst lange audio in stukken van
          25 seconden en transcripeert elk stuk lokaal met Whisper. Het
          audiobestand wordt ook in Document Center opgeslagen.
        </Text>
        <PocketButton
          label={
            fileBusy || pocketStore.transcribingDocId
              ? 'Bezig met importeren en transcriberen…'
              : 'WAV-bestand kiezen'
          }
          icon="upload"
          loading={fileBusy || Boolean(pocketStore.transcribingDocId)}
          disabled={
            tierState !== 'ready' ||
            fileBusy ||
            Boolean(pocketStore.transcribingDocId)
          }
          onPress={() => void importWav()}
        />
        {tierState !== 'ready' ? (
          <Text style={{color: p.warning, fontSize: 12, lineHeight: 17}}>
            Download eerst een Whisper-model in het blok hierboven.
          </Text>
        ) : null}
        <Text style={{color: p.textFaint, fontSize: 11.5, lineHeight: 17}}>
          MP3, M4A, AAC, OGG en FLAC worden niet lokaal gedecodeerd. Converteer
          ze eerst naar WAV (16-bit PCM) met een andere app. De
          audiobestandsgrootte is beperkt tot 25 MB.
        </Text>
      </PocketCard>

      {liveTranscript ? (
        <PocketCard style={{gap: 9, borderColor: withAlpha(p.accent, 0.3)}}>
          <Text
            style={{color: p.textSecondary, fontSize: 12.5, fontWeight: '700'}}>
            Transcriptie
          </Text>
          <Text
            selectable
            style={{color: p.text, fontSize: 14, lineHeight: 20}}>
            {liveTranscript}
          </Text>
          <PocketButton
            label="Naar chat sturen"
            icon="send"
            small
            variant="secondary"
            onPress={() => sendToChat(liveTranscript)}
          />
        </PocketCard>
      ) : null}
    </View>
  );

  const renderSpeak = () => (
    <View style={{gap: 12}}>
      <PocketCard style={{gap: 10}}>
        <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
          <PocketIcon name="speaker" size={18} color={p.accent} />
          <Text
            style={{color: p.text, fontSize: 14.5, fontWeight: '700', flex: 1}}>
            Tekst naar spraak
          </Text>
          <PocketBadge
            label={ttsStore.isTTSAvailable ? 'Beschikbaar' : 'Niet ingesteld'}
            tone={ttsStore.isTTSAvailable ? 'success' : 'warning'}
          />
        </View>
        <Text style={{color: p.textSecondary, fontSize: 12.5, lineHeight: 19}}>
          POCKET gebruikt de bestaande PocketPal TTS-laag. Systeemstemmen worden
          door iOS of Android geleverd; of ze volledig offline werken, verschilt
          per stem en toestel. Stemmen met het label "netwerk" kunnen internet
          gebruiken — kies bij voorkeur een lokale stem.
        </Text>
        {ttsStore.currentVoice ? (
          <View style={{gap: 4}}>
            <Text style={{color: p.textMuted, fontSize: 11.5}}>
              Huidige stem
            </Text>
            <Text style={{color: p.text, fontSize: 13.5, fontWeight: '700'}}>
              {ttsStore.currentVoice.name}
              {ttsStore.currentVoice.language
                ? ` · ${ttsStore.currentVoice.language}`
                : ''}
              {ttsStore.currentVoice.requiresNetwork ? ' · netwerkstem' : ''}
            </Text>
          </View>
        ) : (
          <Text style={{color: p.textMuted, fontSize: 12.5}}>
            Nog geen stem gekozen.
          </Text>
        )}
        <PocketButton
          label={voicesLoading ? 'Stemmen laden…' : 'Systeemstemmen laden'}
          icon="refresh"
          variant="secondary"
          small
          loading={voicesLoading}
          onPress={() => void loadVoices()}
        />
        {voicesError ? (
          <Text style={{color: p.danger, fontSize: 12}}>{voicesError}</Text>
        ) : null}
        {voices.length > 0 ? (
          <View style={{gap: 6, maxHeight: 220}}>
            <ScrollView
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}>
              <View style={{gap: 6}}>
                {voices.slice(0, 40).map(voice => {
                  const selected = ttsStore.currentVoice?.id === voice.id;
                  return (
                    <Pressable
                      key={voice.id}
                      onPress={() => ttsStore.setCurrentVoice(voice)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                        padding: 9,
                        borderRadius: 10,
                        backgroundColor: selected
                          ? p.accentSoft
                          : p.surfaceInset,
                        borderWidth: StyleSheet.hairlineWidth,
                        borderColor: selected
                          ? withAlpha(p.accent, 0.5)
                          : p.border,
                      }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: p.text,
                          fontSize: 12.5,
                          fontWeight: selected ? '700' : '500',
                          flex: 1,
                        }}>
                        {voice.name}
                      </Text>
                      <Text style={{color: p.textMuted, fontSize: 11}}>
                        {voice.language ?? ''}
                      </Text>
                      {voice.requiresNetwork ? (
                        <PocketBadge label="netwerk" tone="warning" />
                      ) : null}
                      {selected ? (
                        <PocketIcon name="check" size={15} color={p.accent} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
            {voices.length > 40 ? (
              <Text style={{color: p.textFaint, fontSize: 11}}>
                Eerste 40 van {voices.length} stemmen getoond.
              </Text>
            ) : null}
          </View>
        ) : null}
        {!ttsStore.isTTSAvailable ? (
          <PocketButton
            label="TTS instellen"
            icon="settings"
            variant="secondary"
            small
            onPress={() => ttsStore.openSetupSheet()}
          />
        ) : null}
      </PocketCard>

      <PocketCard style={{gap: 10}}>
        <PocketInput
          label="Tekst om uit te spreken"
          value={speakText}
          onChangeText={setSpeakText}
          multiline
          minHeight={90}
          maxLength={600}
        />
        <View style={{flexDirection: 'row', gap: 8}}>
          <PocketButton
            label={playing ? 'Uitspreken…' : 'Uitspreken'}
            icon="play"
            loading={playing}
            disabled={!ttsStore.isTTSAvailable || playing || !speakText.trim()}
            onPress={() => void playPreview()}
            style={{flex: 1}}
          />
          <PocketButton
            label="Stop"
            icon="stop"
            variant="secondary"
            onPress={() => {
              setPlaying(false);
              void ttsStore.stop('pocket');
            }}
          />
        </View>
        {!ttsStore.isTTSAvailable ? (
          <Text style={{color: p.warning, fontSize: 12, lineHeight: 17}}>
            TTS is nog niet ingesteld of niet beschikbaar op dit toestel. Open
            TTS-instellingen om een engine of stem in te stellen.
          </Text>
        ) : null}
      </PocketCard>
    </View>
  );

  const deleteTranscript = (item: VoiceTranscript) => {
    Alert.alert(
      'Transcriptie verwijderen?',
      `"${item.title}" wordt verwijderd.`,
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Verwijderen',
          style: 'destructive',
          onPress: () => {
            pocketStore.deleteTranscript(item.id);
            setDetail(null);
          },
        },
      ],
    );
  };

  return (
    <PocketScreen>
      <PocketHeader
        title="Voice Studio"
        subtitle="Lokale spraak naar tekst, WAV en TTS"
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        style={{flex: 1}}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 36,
          gap: 12,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {renderAsrSetup()}

        <PocketSegmented
          options={[
            {value: 'mic', label: 'Microfoon'},
            {value: 'file', label: 'WAV-bestand'},
            {value: 'speak', label: 'Uitspraak'},
          ]}
          value={tab}
          onChange={value => setTab(value as VoiceTab)}
        />

        {tab === 'mic' ? renderMic() : null}
        {tab === 'file' ? renderFile() : null}
        {tab === 'speak' ? renderSpeak() : null}

        <View style={{marginTop: 8, gap: 8}}>
          <Text style={{color: p.text, fontSize: 15, fontWeight: '700'}}>
            Transcriptiegeschiedenis ({pocketStore.transcripts.length})
          </Text>
          {pocketStore.transcripts.length === 0 ? (
            <PocketEmpty
              icon="mic"
              title="Nog geen transcripties"
              message="Neem spraak op of importeer een WAV-bestand. Transcripties worden lokaal bewaard en kun je direct naar de chat sturen."
            />
          ) : (
            pocketStore.transcripts.map(item => (
              <PocketCard
                key={item.id}
                onPress={() => setDetail(item)}
                style={{padding: 13, gap: 6}}>
                <View
                  style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: p.text,
                      fontSize: 13.5,
                      fontWeight: '700',
                      flex: 1,
                    }}>
                    {item.title}
                  </Text>
                  <PocketBadge
                    label={
                      item.source === 'microphone'
                        ? 'Microfoon'
                        : item.source === 'wav-import'
                          ? 'WAV'
                          : 'Getikt'
                    }
                    tone={item.source === 'wav-import' ? 'info' : 'accent'}
                  />
                </View>
                <Text
                  numberOfLines={2}
                  style={{
                    color: p.textSecondary,
                    fontSize: 12.5,
                    lineHeight: 18,
                  }}>
                  {truncate(item.text, 180)}
                </Text>
                <View
                  style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                  <Text style={{color: p.textMuted, fontSize: 11.5, flex: 1}}>
                    {formatDateTime(item.createdAt)}
                    {item.language ? ` · ${item.language}` : ''}
                    {item.durationMs
                      ? ` · ${(item.durationMs / 1000).toFixed(1)} s`
                      : ''}
                  </Text>
                  <PocketIconButton
                    icon="chat"
                    accessibilityLabel="Transcriptie naar chat sturen"
                    size={30}
                    onPress={() => sendToChat(item.text)}
                  />
                  <PocketIconButton
                    icon="trash"
                    accessibilityLabel="Transcriptie verwijderen"
                    tone="danger"
                    size={30}
                    onPress={() => deleteTranscript(item)}
                  />
                </View>
              </PocketCard>
            ))
          )}
        </View>
      </ScrollView>

      <PocketModal
        visible={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.title ?? 'Transcriptie'}
        subtitle={detail ? formatDateTime(detail.createdAt) : undefined}
        footer={
          detail ? (
            <View style={{flexDirection: 'row', gap: 8, paddingBottom: 4}}>
              <PocketButton
                label="Naar chat"
                icon="send"
                onPress={() => {
                  sendToChat(detail.text);
                  setDetail(null);
                }}
                style={{flex: 1}}
              />
              <PocketButton
                label="Verwijderen"
                icon="trash"
                variant="danger"
                onPress={() => deleteTranscript(detail)}
              />
            </View>
          ) : undefined
        }>
        {detail ? (
          <Text
            selectable
            style={{color: p.text, fontSize: 14, lineHeight: 21}}>
            {detail.text}
          </Text>
        ) : null}
      </PocketModal>
    </PocketScreen>
  );
});
