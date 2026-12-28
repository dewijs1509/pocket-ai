import React from 'react';
import {ActivityIndicator, Alert, StyleSheet, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {ROUTES} from '../../utils/navigationConstants';
import {
  formatDateTime,
  extractErrorMessage,
  truncate,
} from '../../utils/pocketFormat';
import {withAlpha} from '../../theme/pocket';
import {deepLinkStore} from '../../store';
import {pocketStore} from '../../store/PocketStore';
import type {ResearchNote} from '../../services/pocket/types';
import {PocketIcon} from '../../components/pocket/PocketIcon';
import {PocketScrollBody} from '../../components/pocket/PocketChrome';
import {
  PocketBadge,
  PocketButton,
  PocketCard,
  PocketChip,
  PocketEmpty,
  PocketHeader,
  PocketInput,
  PocketModal,
  PocketNotice,
  PocketScreen,
} from '../../components/pocket/PocketUI';

export const PocketResearchScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();
  const [question, setQuestion] = React.useState('');
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [currentNote, setCurrentNote] = React.useState<ResearchNote | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [detail, setDetail] = React.useState<ResearchNote | null>(null);
  const [deepMode, setDeepMode] = React.useState(false);

  const documents = pocketStore.documents;
  const usableDocs = documents.filter(doc => doc.text.trim().length > 0);
  const running = pocketStore.researchBusy;

  const toggleDoc = (id: string) => {
    setSelectedIds(prev => {
      if (prev.length === 0) {
        return [id];
      }
      if (prev.includes(id)) {
        const next = prev.filter(item => item !== id);
        return next;
      }
      return [...prev, id];
    });
  };

  const ask = async () => {
    if (running) {
      return;
    }
    if (!question.trim()) {
      Alert.alert('Vraag ontbreekt', 'Formuleer eerst een onderzoeksvraag.');
      return;
    }
    if (!pocketStore.isLocalModelReady) {
      Alert.alert(
        'Geen lokaal model',
        'Laad eerst een lokaal model in Model Center.',
      );
      return;
    }
    setError(null);
    setCurrentNote(null);
    try {
      const note = await pocketStore.runResearchQuestion(
        question.trim(),
        selectedIds.length > 0 ? selectedIds : undefined,
        deepMode,
      );
      setCurrentNote(note);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const exportNote = async (note: ResearchNote) => {
    try {
      const doc = await pocketStore.exportResearchNote(note.id);
      if (doc) {
        Alert.alert('Opgeslagen', `"${doc.name}" staat nu in Document Center.`);
      }
    } catch (err) {
      Alert.alert('Exporteren mislukt', extractErrorMessage(err));
    }
  };

  const deleteNote = (note: ResearchNote) => {
    Alert.alert(
      'Notitie verwijderen?',
      'Deze researchnotitie wordt verwijderd.',
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Verwijderen',
          style: 'destructive',
          onPress: () => {
            pocketStore.deleteResearchNote(note.id);
            if (currentNote?.id === note.id) {
              setCurrentNote(null);
            }
            if (detail?.id === note.id) {
              setDetail(null);
            }
          },
        },
      ],
    );
  };

  const sendNoteToChat = (note: ResearchNote) => {
    const sources = note.sources
      .map(
        (source, index) =>
          `[${index + 1}] ${source.docName}, fragment ${source.chunkIndex + 1}: ${source.excerpt}`,
      )
      .join('\n');
    const message = `${note.question}\n\n${note.answer}${sources ? `\n\nBronnen:\n${sources}` : ''}`;
    deepLinkStore.setPendingMessage(message.slice(0, 10000));
    navigation.navigate(ROUTES.CHAT);
  };

  const renderNote = (note: ResearchNote, compact = false) => (
    <View style={{gap: 9}}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
        }}>
        <PocketBadge
          label={
            note.sourceBound
              ? `${note.sources.length} bron(nen) uit documenten`
              : 'Geen brondekking — modelkennis'
          }
          tone={note.sourceBound ? 'success' : 'warning'}
        />
        {note.depth === 'deep' ? (
          <PocketBadge
            label={`Diepgaand · ${
              note.steps?.filter(step => step.kind === 'subquestion').length ??
              0
            } deelvragen`}
            tone="info"
          />
        ) : null}
        {note.modelName ? <PocketBadge label={note.modelName} /> : null}
      </View>
      {!compact ? (
        <Text
          selectable
          style={{color: p.text, fontSize: 13.5, lineHeight: 20}}>
          {note.answer}
        </Text>
      ) : (
        <Text
          numberOfLines={4}
          style={{color: p.textSecondary, fontSize: 13, lineHeight: 19}}>
          {note.answer}
        </Text>
      )}
      {!compact && (note.steps?.length ?? 0) > 0 ? (
        <View style={{gap: 7}}>
          <Text
            style={{color: p.textSecondary, fontSize: 12.5, fontWeight: '700'}}>
            Onderzoeksstappen
          </Text>
          {(note.steps ?? [])
            .filter(step => step.kind !== 'synthesis')
            .map((step, index) => (
              <View
                key={step.id}
                style={{
                  padding: 10,
                  borderRadius: 10,
                  backgroundColor: p.surfaceInset,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: p.border,
                  gap: 5,
                }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    flexWrap: 'wrap',
                  }}>
                  <Text
                    style={{
                      color: p.text,
                      fontSize: 12.5,
                      fontWeight: '700',
                      flex: 1,
                    }}>
                    {index + 1}. {step.title}
                  </Text>
                  <PocketBadge
                    label={
                      step.sourceBound
                        ? `${step.sources.length} fragment(en)`
                        : step.kind === 'plan'
                          ? 'Modelplanning'
                          : 'Modelkennis'
                    }
                    tone={step.sourceBound ? 'success' : 'neutral'}
                  />
                </View>
                {step.question ? (
                  <Text
                    style={{
                      color: p.accent,
                      fontSize: 12,
                      fontWeight: '600',
                      lineHeight: 17,
                    }}>
                    {step.question}
                  </Text>
                ) : null}
                <Text
                  selectable
                  style={{
                    color: p.textSecondary,
                    fontSize: 12.5,
                    lineHeight: 18,
                  }}>
                  {step.answer}
                </Text>
                {step.sources.length > 0 ? (
                  <Text
                    style={{
                      color: p.textMuted,
                      fontSize: 11.5,
                      lineHeight: 16,
                    }}>
                    Fragmenten:{' '}
                    {step.sources
                      .map(
                        source => `${source.docName} #${source.chunkIndex + 1}`,
                      )
                      .join(', ')}
                  </Text>
                ) : null}
              </View>
            ))}
        </View>
      ) : null}
      {note.sources.length > 0 ? (
        <View style={{gap: 7}}>
          <Text
            style={{color: p.textSecondary, fontSize: 12.5, fontWeight: '700'}}>
            Bronfragmenten
          </Text>
          {note.sources.map((source, index) => (
            <View
              key={`${source.docId}-${source.chunkIndex}-${index}`}
              style={{
                padding: 10,
                borderRadius: 10,
                backgroundColor: p.surfaceInset,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: p.border,
                gap: 3,
              }}>
              <Text
                style={{color: p.accent, fontSize: 11.5, fontWeight: '700'}}>
                [{index + 1}] {source.docName} · fragment{' '}
                {source.chunkIndex + 1}
              </Text>
              <Text style={{color: p.textMuted, fontSize: 12, lineHeight: 17}}>
                {source.excerpt}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={{flexDirection: 'row', gap: 8, flexWrap: 'wrap'}}>
        <PocketButton
          label="Exporteren naar Files"
          icon="download"
          variant="secondary"
          small
          onPress={() => void exportNote(note)}
        />
        <PocketButton
          label="Naar chat"
          icon="chat"
          variant="secondary"
          small
          onPress={() => sendNoteToChat(note)}
        />
        <PocketButton
          label="Verwijderen"
          icon="trash"
          variant="danger"
          small
          onPress={() => deleteNote(note)}
        />
      </View>
    </View>
  );

  return (
    <PocketScreen>
      <PocketHeader
        title="Research"
        subtitle="Lokale documenten als bron"
        onBack={() => navigation.goBack()}
      />
      <PocketScrollBody>
        <PocketNotice
          title="Bronnen alleen uit echte fragmenten"
          message="Research zoekt lokaal in je documenten en stuurt de best passende fragmenten naar het lokale model. Elke bron die je ziet, is een echt fragment uit een bestand. Kies 'Diepgaand' voor planning met deelvragen, afzonderlijke antwoorden en een synthese. Zonder bruikbare bronnen wordt het antwoord duidelijk gelabeld als modelkennis. Internetresearch (webzoekopdrachten) is niet ingebouwd."
        />

        <View style={{height: 14}} />
        <PocketInput
          label="Onderzoeksvraag"
          value={question}
          onChangeText={setQuestion}
          placeholder="Bijvoorbeeld: Welke risico's noemt het rapport en welke maatregelen worden aanbevolen?"
          multiline
          minHeight={96}
          editable={!running}
        />

        <View style={{marginTop: 10, gap: 6}}>
          <Text
            style={{color: p.textSecondary, fontSize: 12.5, fontWeight: '600'}}>
            Onderzoeksmodus
          </Text>
          <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 7}}>
            <PocketChip
              label="Snel (één antwoord)"
              selected={!deepMode}
              onPress={() => setDeepMode(false)}
              disabled={running}
            />
            <PocketChip
              label="Diepgaand (meerdere stappen)"
              selected={deepMode}
              onPress={() => setDeepMode(true)}
              disabled={running}
            />
          </View>
          <Text style={{color: p.textFaint, fontSize: 11.5, lineHeight: 16}}>
            {deepMode
              ? 'Het lokale model maakt eerst een plan met deelvragen, beantwoordt elke deelvraag met eigen bronfragmenten en schrijft daarna één synthese. Dit duurt langer (meerdere modelaanroepen).'
              : 'Eén lokale zoekopdracht en één modelantwoord op basis van de best passende fragmenten.'}
          </Text>
        </View>

        <View style={{marginTop: 12, gap: 7}}>
          <Text
            style={{color: p.textSecondary, fontSize: 12.5, fontWeight: '600'}}>
            Documenten (
            {selectedIds.length === 0
              ? 'alle met tekst'
              : `${selectedIds.length} gekozen`}
            )
          </Text>
          {documents.length === 0 ? (
            <PocketCard
              onPress={() => navigation.navigate('PocketFiles')}
              style={{flexDirection: 'row', alignItems: 'center', gap: 9}}>
              <PocketIcon name="files" size={17} color={p.accent} />
              <Text style={{color: p.textSecondary, fontSize: 13, flex: 1}}>
                Nog geen documenten. Importeer bestanden in Document Center.
              </Text>
              <PocketIcon name="chevronRight" size={16} color={p.textFaint} />
            </PocketCard>
          ) : (
            <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 7}}>
              <PocketChip
                label={`Alle (${documents.length})`}
                selected={selectedIds.length === 0}
                onPress={() => setSelectedIds([])}
                disabled={running}
              />
              {documents.map(doc => {
                const noText = !doc.text.trim();
                return (
                  <PocketChip
                    key={doc.id}
                    label={`${doc.name}${noText ? ' (geen tekst)' : ''}`}
                    selected={selectedIds.includes(doc.id)}
                    onPress={() => toggleDoc(doc.id)}
                    disabled={running || noText}
                  />
                );
              })}
            </View>
          )}
          <Text style={{color: p.textFaint, fontSize: 11.5, lineHeight: 16}}>
            Tik op een document om alleen geselecteerde bestanden te gebruiken.{' '}
            {usableDocs.length} van {documents.length} documenten bevatten
            doorzoekbare tekst.
          </Text>
        </View>

        <View style={{height: 12}} />
        <View style={{flexDirection: 'row', gap: 8}}>
          <PocketButton
            label={
              running
                ? 'Research draait…'
                : deepMode
                  ? 'Diepgaand onderzoek starten'
                  : 'Onderzoek starten'
            }
            icon={running ? undefined : 'search'}
            loading={running}
            disabled={running || !pocketStore.isLocalModelReady}
            onPress={() => void ask()}
            style={{flex: 1}}
          />
        </View>
        {!pocketStore.isLocalModelReady ? (
          <View style={{marginTop: 10}}>
            <PocketNotice
              tone="warning"
              title="Geen lokaal model geladen"
              message="Laad een lokaal model in Model Center. Research gebruikt nooit een externe server."
            />
          </View>
        ) : null}
        {error ? (
          <View style={{marginTop: 10}}>
            <PocketNotice
              tone="danger"
              title="Research mislukt"
              message={error}
            />
          </View>
        ) : null}
        {running ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 9,
              marginTop: 12,
            }}>
            <ActivityIndicator size="small" color={p.accent} />
            <Text style={{color: p.textMuted, fontSize: 12.5}}>
              {deepMode
                ? 'Plan maken, deelvragen beantwoorden en synthese schrijven…'
                : 'Fragmenten zoeken en lokaal model laten antwoorden…'}
            </Text>
          </View>
        ) : null}

        {currentNote ? (
          <View style={{marginTop: 16}}>
            <PocketCard
              style={{gap: 10, borderColor: withAlpha(p.accent, 0.4)}}>
              <View
                style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                <PocketIcon name="sparkles" size={17} color={p.accent} />
                <Text
                  style={{
                    color: p.text,
                    fontSize: 14.5,
                    fontWeight: '700',
                    flex: 1,
                  }}>
                  Resultaat
                </Text>
              </View>
              <Text
                style={{
                  color: p.textSecondary,
                  fontSize: 13,
                  fontWeight: '600',
                  lineHeight: 19,
                }}>
                {currentNote.question}
              </Text>
              {renderNote(currentNote)}
            </PocketCard>
          </View>
        ) : null}

        <View style={{marginTop: 22, gap: 9}}>
          <Text style={{color: p.text, fontSize: 15, fontWeight: '700'}}>
            Opgeslagen notities ({pocketStore.researchNotes.length})
          </Text>
          {pocketStore.researchNotes.length === 0 ? (
            <PocketEmpty
              icon="research"
              title="Nog geen notities"
              message="Elke onderzoeksvraag en elk antwoord over een bestand wordt lokaal bewaard. Je kunt notities exporteren naar Markdown in Document Center."
            />
          ) : (
            pocketStore.researchNotes.map(note => (
              <PocketCard
                key={note.id}
                onPress={() => setDetail(note)}
                style={{padding: 13, gap: 7}}>
                <View
                  style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                  <Text
                    numberOfLines={2}
                    style={{
                      color: p.text,
                      fontSize: 13.5,
                      fontWeight: '700',
                      flex: 1,
                    }}>
                    {note.question}
                  </Text>
                  <PocketIcon
                    name="chevronRight"
                    size={17}
                    color={p.textFaint}
                  />
                </View>
                <Text
                  numberOfLines={2}
                  style={{color: p.textMuted, fontSize: 12.5, lineHeight: 18}}>
                  {truncate(note.answer, 180)}
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 7,
                    flexWrap: 'wrap',
                  }}>
                  <PocketBadge
                    label={
                      note.sourceBound
                        ? `${note.sources.length} bron(nen)`
                        : 'Modelkennis'
                    }
                    tone={note.sourceBound ? 'success' : 'warning'}
                  />
                  {note.depth === 'deep' ? (
                    <PocketBadge label="Diepgaand" tone="info" />
                  ) : null}
                  <Text style={{color: p.textFaint, fontSize: 11.5}}>
                    {formatDateTime(note.createdAt)}
                  </Text>
                </View>
              </PocketCard>
            ))
          )}
        </View>
      </PocketScrollBody>

      <PocketModal
        visible={Boolean(detail)}
        onClose={() => setDetail(null)}
        title="Researchnotitie"
        subtitle={detail ? formatDateTime(detail.createdAt) : undefined}>
        {detail ? (
          <View style={{gap: 10}}>
            <Text
              style={{
                color: p.text,
                fontSize: 14.5,
                fontWeight: '700',
                lineHeight: 20,
              }}>
              {detail.question}
            </Text>
            {renderNote(detail)}
          </View>
        ) : null}
      </PocketModal>
    </PocketScreen>
  );
});
