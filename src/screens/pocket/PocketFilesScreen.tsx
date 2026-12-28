import React from 'react';
import {Alert, Image, Platform, StyleSheet, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';
import {pick, types} from '@react-native-documents/picker';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {ROUTES} from '../../utils/navigationConstants';
import {
  formatBytes,
  formatDateTime,
  extractErrorMessage,
  truncate,
} from '../../utils/pocketFormat';
import {deepLinkStore} from '../../store';
import {pocketStore} from '../../store/PocketStore';
import {
  buildChunks,
  fileExtension,
  kindLabel,
  searchChunks,
} from '../../services/pocket/documents';
import {localInference} from '../../services/pocket/inference';
import {askDocument} from '../../services/pocket/research';
import {sharePocketFile} from '../../services/pocket/share';
import type {
  DocumentKind,
  PocketDocument,
  ResearchNote,
} from '../../services/pocket/types';
import {PocketIcon} from '../../components/pocket/PocketIcon';
import type {PocketIconName} from '../../components/pocket/PocketIcon';
import {PocketScrollBody} from '../../components/pocket/PocketChrome';
import {
  PocketBadge,
  PocketButton,
  PocketCard,
  PocketEmpty,
  PocketHeader,
  PocketInput,
  PocketModal,
  PocketNotice,
  PocketScreen,
  PocketSearchInput,
} from '../../components/pocket/PocketUI';

const KIND_ICON: Record<DocumentKind, PocketIconName> = {
  text: 'file',
  markdown: 'file',
  json: 'code',
  csv: 'grid',
  code: 'code',
  pdf: 'file',
  image: 'eye',
  audio: 'voice',
  other: 'file',
};

function imageUri(uri: string | undefined): string | undefined {
  if (!uri) {
    return undefined;
  }
  return /^(file|content|https?):\/\//i.test(uri) ? uri : `file://${uri}`;
}

export const PocketFilesScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();
  const [query, setQuery] = React.useState('');
  const [importing, setImporting] = React.useState(false);
  const [detailId, setDetailId] = React.useState<string | null>(null);
  const [question, setQuestion] = React.useState('');
  const [qaBusy, setQaBusy] = React.useState(false);
  const [qaNote, setQaNote] = React.useState<ResearchNote | null>(null);
  const [qaError, setQaError] = React.useState<string | null>(null);
  const [transcribing, setTranscribing] = React.useState(false);

  const documents = pocketStore.documents;
  const detail = pocketStore.getDocument(detailId ?? undefined);
  const needle = query.trim().toLowerCase();

  const filtered = React.useMemo(() => {
    if (!needle) {
      return documents;
    }
    return documents.filter(
      doc =>
        doc.name.toLowerCase().includes(needle) ||
        doc.text.toLowerCase().includes(needle) ||
        doc.tags.some(tag => tag.toLowerCase().includes(needle)),
    );
  }, [documents, needle]);

  const hits = React.useMemo(() => {
    if (!needle) {
      return [];
    }
    const chunks = documents.flatMap(doc => buildChunks(doc));
    return searchChunks(chunks, query, 12);
  }, [documents, needle, query]);

  const totalBytes = documents.reduce((sum, doc) => sum + doc.sizeBytes, 0);

  const importPicked = async () => {
    if (importing) {
      return;
    }
    try {
      const [file] = await pick({
        type: Platform.OS === 'ios' ? 'public.data' : types.allFiles,
      });
      if (!file) {
        return;
      }
      setImporting(true);
      const doc = await pocketStore.importDocumentFile({
        uri: file.uri,
        name: file.name || file.uri.split('/').pop() || 'bestand',
        size: file.size ?? undefined,
        type: file.type ?? undefined,
      });
      Alert.alert(
        'Bestand geïmporteerd',
        doc.warning
          ? `${doc.name}\n\n${doc.warning}`
          : `${doc.name} is lokaal opgeslagen (${formatBytes(doc.sizeBytes)}, ${doc.charCount} tekens tekst).`,
      );
    } catch (error) {
      const message = extractErrorMessage(error);
      if (!/cancel|dismiss|user canceled/i.test(message)) {
        Alert.alert('Importeren mislukt', message);
      }
    } finally {
      setImporting(false);
    }
  };

  const openDetail = (doc: PocketDocument) => {
    setDetailId(doc.id);
    setQuestion('');
    setQaNote(null);
    setQaError(null);
  };

  const attachToChat = (doc: PocketDocument) => {
    deepLinkStore.setPendingMessage(pocketStore.buildDocumentAttachPrompt(doc));
    setDetailId(null);
    navigation.navigate(ROUTES.CHAT);
  };

  const askQuestion = async () => {
    if (!detail) {
      return;
    }
    if (!question.trim()) {
      Alert.alert('Vraag ontbreekt', 'Typ een vraag over dit bestand.');
      return;
    }
    if (!pocketStore.isLocalModelReady) {
      Alert.alert(
        'Geen lokaal model',
        'Laad eerst een lokaal model in Model Center.',
      );
      return;
    }
    setQaBusy(true);
    setQaError(null);
    setQaNote(null);
    try {
      const note = await askDocument(detail, question.trim(), localInference);
      setQaNote(note);
      pocketStore.addResearchNote({
        ...note,
        question: `${detail.name}: ${question.trim()}`,
      });
    } catch (error) {
      setQaError(extractErrorMessage(error));
    } finally {
      setQaBusy(false);
    }
  };

  const transcribeAudio = async () => {
    if (!detail || transcribing) {
      return;
    }
    setTranscribing(true);
    try {
      const transcript = await pocketStore.transcribeDocumentAudio(detail.id);
      Alert.alert(
        'Transcriptie klaar',
        `${transcript.text.split(/\s+/).length} woorden. De tekst staat nu ook in Research en Agent-tools.`,
      );
    } catch (error) {
      Alert.alert('Transcriptie mislukt', extractErrorMessage(error));
    } finally {
      setTranscribing(false);
    }
  };

  const shareDocument = async (doc: PocketDocument) => {
    if (!doc.uri) {
      Alert.alert(
        'Delen niet mogelijk',
        'Voor dit document is geen lokaal bestand beschikbaar.',
      );
      return;
    }
    try {
      await sharePocketFile({
        uri: doc.uri,
        mime: doc.mime || '*/*',
        title: doc.name,
      });
    } catch (error) {
      const message = extractErrorMessage(error);
      if (!/cancel/i.test(message)) {
        Alert.alert('Delen mislukt', message);
      }
    }
  };

  const deleteDoc = (doc: PocketDocument) => {
    Alert.alert(
      'Document verwijderen?',
      `"${doc.name}" wordt uit de app-opslag verwijderd.`,
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Verwijderen',
          style: 'destructive',
          onPress: async () => {
            try {
              await pocketStore.deleteDocument(doc.id);
              setDetailId(null);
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
        title="Document Center"
        subtitle={`${documents.length} bestanden · ${formatBytes(totalBytes)} lokaal`}
        onBack={() => navigation.goBack()}
        right={
          <PocketButton
            label={importing ? 'Importeren…' : 'Importeer'}
            icon="upload"
            small
            loading={importing}
            onPress={() => void importPicked()}
          />
        }
      />
      <PocketScrollBody>
        <PocketSearchInput
          value={query}
          onChangeText={setQuery}
          placeholder="Zoek in namen en tekst…"
        />

        {needle ? (
          <View style={{marginTop: 14, gap: 8}}>
            <Text
              style={{color: p.textSecondary, fontSize: 13, fontWeight: '700'}}>
              Zoekresultaten in tekst ({hits.length})
            </Text>
            {hits.length === 0 ? (
              <Text style={{color: p.textMuted, fontSize: 12.5}}>
                Geen tekstfragmenten gevonden.
              </Text>
            ) : (
              hits.map((hit, index) => {
                const doc = pocketStore.getDocument(hit.chunk.docId);
                return (
                  <PocketCard
                    key={`${hit.chunk.id}-${index}`}
                    onPress={() => {
                      if (doc) {
                        openDetail(doc);
                      }
                    }}
                    style={{padding: 12, gap: 4}}>
                    <Text
                      style={{
                        color: p.accent,
                        fontSize: 12,
                        fontWeight: '700',
                      }}>
                      {hit.chunk.docName} · fragment {hit.chunk.index + 1}
                    </Text>
                    <Text
                      numberOfLines={3}
                      style={{
                        color: p.textSecondary,
                        fontSize: 12.5,
                        lineHeight: 18,
                      }}>
                      {hit.excerpt}
                    </Text>
                  </PocketCard>
                );
              })
            )}
          </View>
        ) : null}

        <View style={{marginTop: 16, gap: 10}}>
          {documents.length === 0 ? (
            <PocketEmpty
              icon="files"
              title="Nog geen documenten"
              message="Importeer PDF, TXT, Markdown, JSON, CSV, code, afbeeldingen of WAV-audio. Tekst wordt lokaal geëxtraheerd en is daarna doorzoekbaar en te gebruiken in Research, agents en workflows."
              actionLabel="Bestand importeren"
              onAction={() => void importPicked()}
            />
          ) : filtered.length === 0 ? (
            <PocketEmpty
              icon="search"
              title="Geen bestanden gevonden"
              message="Probeer een andere zoekterm of wis het zoekveld."
            />
          ) : (
            filtered.map(doc => (
              <PocketCard
                key={doc.id}
                onPress={() => openDetail(doc)}
                style={{padding: 13, gap: 8}}>
                <View
                  style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: p.surfaceRaised,
                    }}>
                    <PocketIcon
                      name={KIND_ICON[doc.kind]}
                      size={19}
                      color={p.accent}
                    />
                  </View>
                  <View style={{flex: 1}}>
                    <Text
                      numberOfLines={1}
                      style={{color: p.text, fontSize: 14, fontWeight: '700'}}>
                      {doc.name}
                    </Text>
                    <Text
                      style={{color: p.textMuted, fontSize: 12, marginTop: 2}}>
                      {kindLabel(doc.kind)} · {formatBytes(doc.sizeBytes)} ·{' '}
                      {formatDateTime(doc.addedAt)}
                    </Text>
                  </View>
                  <PocketIcon
                    name="chevronRight"
                    size={17}
                    color={p.textFaint}
                  />
                </View>
                <Text
                  numberOfLines={2}
                  style={{
                    color: p.textSecondary,
                    fontSize: 12.5,
                    lineHeight: 18,
                  }}>
                  {doc.preview || 'Geen tekstpreview'}
                </Text>
                <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
                  <PocketBadge label={kindLabel(doc.kind)} tone="accent" />
                  {doc.charCount > 0 ? (
                    <PocketBadge label={`${doc.charCount} tekens`} />
                  ) : null}
                  {doc.charCount > 0 ? (
                    <PocketBadge label={`${doc.chunkCount} fragmenten`} />
                  ) : null}
                  {doc.source === 'transcript' ? (
                    <PocketBadge label="Getranscribeerd" tone="success" />
                  ) : null}
                  {doc.source === 'generated' ? (
                    <PocketBadge label="Gegenereerd" tone="info" />
                  ) : null}
                  {doc.warning ? (
                    <PocketBadge label="Aandacht" tone="warning" />
                  ) : null}
                </View>
              </PocketCard>
            ))
          )}
        </View>

        <View style={{height: 18}} />
        <PocketNotice
          title="Lokale verwerking"
          message="Tekst, Markdown, JSON, CSV en code worden direct gelezen. PDF-tekst wordt best-effort geëxtraheerd zonder OCR; gescande PDF's en bijzondere lettertypen kunnen onvolledig zijn. Afbeeldingen hebben geen lokale OCR: gebruik een vision-model in Chat. Alleen WAV-audio kan lokaal met Whisper worden getranscribeerd."
        />
      </PocketScrollBody>

      <PocketModal
        visible={Boolean(detail)}
        onClose={() => setDetailId(null)}
        title={detail?.name ?? 'Document'}
        subtitle={
          detail
            ? `${kindLabel(detail.kind)} · ${formatBytes(detail.sizeBytes)} · ${formatDateTime(detail.addedAt)}`
            : undefined
        }
        footer={
          detail ? (
            <View style={{gap: 8, paddingBottom: 4}}>
              <PocketButton
                label="Aan chat koppelen"
                icon="chat"
                onPress={() => attachToChat(detail)}
              />
              <PocketButton
                label="Delen / exporteren"
                icon="upload"
                variant="secondary"
                small
                disabled={!detail.uri}
                onPress={() => void shareDocument(detail)}
              />
              <View style={{flexDirection: 'row', gap: 8}}>
                {detail.kind === 'audio' &&
                fileExtension(detail.name) === 'wav' ? (
                  <PocketButton
                    label={
                      transcribing ? 'Transcriberen…' : 'Lokaal transcriberen'
                    }
                    icon="mic"
                    variant="secondary"
                    small
                    loading={transcribing}
                    onPress={() => void transcribeAudio()}
                    style={{flex: 1}}
                  />
                ) : null}
                <PocketButton
                  label="Verwijderen"
                  icon="trash"
                  variant="danger"
                  small
                  onPress={() => deleteDoc(detail)}
                  style={{flex: 1}}
                />
              </View>
            </View>
          ) : undefined
        }>
        {detail ? (
          <View style={{gap: 11}}>
            {detail.kind === 'image' && detail.uri ? (
              <Image
                source={{uri: imageUri(detail.uri)}}
                style={{
                  width: '100%',
                  height: 190,
                  borderRadius: 12,
                  backgroundColor: p.surfaceInset,
                }}
                resizeMode="contain"
              />
            ) : null}
            {detail.warning ? (
              <PocketNotice tone="warning" message={detail.warning} />
            ) : null}

            {detail.kind === 'audio' && detail.text ? (
              <View style={{gap: 5}}>
                <Text
                  style={{
                    color: p.textSecondary,
                    fontSize: 12.5,
                    fontWeight: '700',
                  }}>
                  Transcriptie
                </Text>
                <Text
                  selectable
                  style={{
                    color: p.textSecondary,
                    fontSize: 13,
                    lineHeight: 19,
                  }}>
                  {detail.text}
                </Text>
              </View>
            ) : null}

            {detail.kind !== 'image' && detail.kind !== 'audio' ? (
              <View style={{gap: 5}}>
                <Text
                  style={{
                    color: p.textSecondary,
                    fontSize: 12.5,
                    fontWeight: '700',
                  }}>
                  Tekstinhoud
                </Text>
                {detail.text ? (
                  <Text
                    selectable
                    style={{
                      color: p.textSecondary,
                      fontSize: 12.5,
                      lineHeight: 19,
                    }}>
                    {detail.text.length > 1400
                      ? `${detail.text.slice(0, 1400)}\n… (${detail.text.length - 1400} tekens niet getoond)`
                      : detail.text}
                  </Text>
                ) : (
                  <Text style={{color: p.textMuted, fontSize: 12.5}}>
                    Geen tekst beschikbaar.
                  </Text>
                )}
              </View>
            ) : null}

            {detail.text ? (
              <View
                style={{
                  gap: 9,
                  padding: 12,
                  borderRadius: 14,
                  backgroundColor: p.surfaceInset,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: p.border,
                }}>
                <View
                  style={{flexDirection: 'row', alignItems: 'center', gap: 7}}>
                  <PocketIcon name="sparkles" size={15} color={p.accent} />
                  <Text
                    style={{color: p.text, fontSize: 13.5, fontWeight: '700'}}>
                    Vraag over dit bestand
                  </Text>
                </View>
                <PocketInput
                  value={question}
                  onChangeText={setQuestion}
                  placeholder="Bijvoorbeeld: wat zijn de belangrijkste conclusies?"
                  multiline
                  minHeight={70}
                  editable={!qaBusy}
                />
                <PocketButton
                  label={qaBusy ? 'Lokaal model antwoordt…' : 'Vraag stellen'}
                  icon="search"
                  small
                  loading={qaBusy}
                  disabled={qaBusy || !pocketStore.isLocalModelReady}
                  onPress={() => void askQuestion()}
                />
                {!pocketStore.isLocalModelReady ? (
                  <Text style={{color: p.warning, fontSize: 12}}>
                    Laad eerst een lokaal model in Model Center.
                  </Text>
                ) : null}
                {qaError ? (
                  <Text
                    style={{color: p.danger, fontSize: 12.5, lineHeight: 18}}>
                    {qaError}
                  </Text>
                ) : null}
                {qaNote ? (
                  <View style={{gap: 7}}>
                    <PocketBadge
                      label={
                        qaNote.sourceBound
                          ? 'Gebaseerd op brondfragmenten uit dit bestand'
                          : 'Geen bronddekking — modelkennis'
                      }
                      tone={qaNote.sourceBound ? 'success' : 'warning'}
                    />
                    <Text
                      selectable
                      style={{color: p.text, fontSize: 13, lineHeight: 19}}>
                      {qaNote.answer}
                    </Text>
                    {qaNote.sources.map((source, index) => (
                      <Text
                        key={index}
                        style={{
                          color: p.textMuted,
                          fontSize: 11.5,
                          lineHeight: 16,
                        }}>
                        [{index + 1}] {truncate(source.excerpt, 220)}
                      </Text>
                    ))}
                    <Text style={{color: p.textFaint, fontSize: 11}}>
                      Opgeslagen in Research & notities.
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}
      </PocketModal>
    </PocketScreen>
  );
});
