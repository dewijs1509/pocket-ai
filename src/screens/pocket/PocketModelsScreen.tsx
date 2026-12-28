import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {keepLocalCopy, pick, types} from '@react-native-documents/picker';
import {v4 as uuidv4} from 'uuid';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';
import {formatBytes, extractErrorMessage} from '../../utils/pocketFormat';
import {withAlpha} from '../../theme/pocket';
import {hfStore, modelStore} from '../../store';
import {pocketStore} from '../../store/PocketStore';
import type {ModelFitEstimate} from '../../services/pocket/hardware';
import {quantLabelFromFilename} from '../../services/pocket/hardware';
import {
  isGgufFilename,
  isGgufMagicBase64,
  nextModelCopyName,
  sanitizeModelFilename,
} from '../../services/pocket/modelImport';
import {excludeModelsFromBackup} from '../../utils/backupExclusion';
import type {HuggingFaceModel, Model, ModelFile} from '../../utils/types';
import {ModelOrigin} from '../../utils/types';
import {PocketIcon} from '../../components/pocket/PocketIcon';
import {
  PocketTabBar,
  PocketScrollBody,
} from '../../components/pocket/PocketChrome';
import {
  PocketBadge,
  PocketButton,
  PocketCard,
  PocketChip,
  PocketEmpty,
  PocketHeader,
  PocketIconButton,
  PocketInput,
  PocketKeyValue,
  PocketModal,
  PocketNotice,
  PocketProgressBar,
  PocketScreen,
  PocketSearchInput,
  PocketSegmented,
} from '../../components/pocket/PocketUI';

const HF_SUGGESTIONS = ['qwen2.5', 'gemma 3', 'llama 3.2', 'smolvlm', 'phi-3'];

function askImportConflict(
  filename: string,
): Promise<'replace' | 'keep' | 'cancel'> {
  return new Promise(resolve => {
    Alert.alert(
      'Model bestaat al',
      `Er staat al een bestand "${filename}" in de modellenmap. Vervangen, beide bewaren of annuleren?`,
      [
        {text: 'Annuleren', style: 'cancel', onPress: () => resolve('cancel')},
        {text: 'Beide bewaren', onPress: () => resolve('keep')},
        {
          text: 'Vervangen',
          style: 'destructive',
          onPress: () => resolve('replace'),
        },
      ],
      {cancelable: true, onDismiss: () => resolve('cancel')},
    );
  });
}

function fitTone(
  fit: ModelFitEstimate,
): 'success' | 'warning' | 'danger' | 'neutral' {
  return fit.verdict === 'good'
    ? 'success'
    : fit.verdict === 'limited'
      ? 'warning'
      : fit.verdict === 'not_recommended'
        ? 'danger'
        : 'neutral';
}

interface PendingDownload {
  kind: 'hf' | 'preset';
  title: string;
  repo?: string;
  file?: string;
  sizeBytes: number;
  fit: ModelFitEstimate;
  hfModel?: HuggingFaceModel;
  modelFile?: ModelFile;
  preset?: Model;
}

export const PocketModelsScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();

  const [tab, setTab] = React.useState<'mine' | 'discover'>('mine');
  const [hfQuery, setHfQuery] = React.useState('');
  const [searching, setSearching] = React.useState(false);
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [detailsLoadingId, setDetailsLoadingId] = React.useState<string | null>(
    null,
  );
  const [selectingId, setSelectingId] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState<PendingDownload | null>(null);
  const [detailModel, setDetailModel] = React.useState<Model | null>(null);
  const [renaming, setRenaming] = React.useState<{
    model: Model;
    name: string;
  } | null>(null);
  const [importing, setImporting] = React.useState(false);
  const [importError, setImportError] = React.useState<string | null>(null);

  const activeModel = modelStore.activeModel;
  const installed = modelStore.models.filter(
    m => m.isDownloaded && m.origin !== ModelOrigin.REMOTE,
  );
  const presets = modelStore.models
    .filter(
      m =>
        !m.isDownloaded &&
        m.origin !== ModelOrigin.REMOTE &&
        m.origin !== ModelOrigin.HF,
    )
    .slice(0, 6);
  const activeDownloads = modelStore.activeDownloads;

  const selectModel = async (model: Model) => {
    setSelectingId(model.id);
    try {
      await modelStore.selectModel(model);
      setDetailModel(null);
    } catch (error) {
      Alert.alert('Model laden mislukt', extractErrorMessage(error));
    } finally {
      setSelectingId(null);
    }
  };

  const importLocalModel = async () => {
    if (importing) {
      return;
    }
    setImportError(null);
    setImporting(true);
    let tempPath: string | null = null;
    try {
      const picked = await pick({
        type: Platform.OS === 'ios' ? 'public.data' : types.allFiles,
      });
      const file = picked[0];
      if (!file) {
        return;
      }
      const pickedName =
        file.name || decodeURIComponent(file.uri.split('/').pop() || '');
      if (!isGgufFilename(pickedName)) {
        throw new Error(
          'Kies een modelbestand met de extensie .gguf (llama.cpp GGUF).',
        );
      }
      const safeName = sanitizeModelFilename(pickedName);
      let sourcePath = file.uri;
      try {
        const copies = await keepLocalCopy({
          files: [{uri: file.uri, fileName: file.name || safeName}],
          destination: 'cachesDirectory',
        });
        const copy = copies[0];
        if (copy?.status === 'success' && copy.localUri) {
          sourcePath = copy.localUri.replace(/^file:\/\//, '');
        } else if (file.uri.startsWith('file://')) {
          sourcePath = file.uri.replace(/^file:\/\//, '');
        } else {
          throw new Error(
            copy?.status === 'error'
              ? copy.copyError
              : 'Kopiëren van het gekozen bestand naar de app is mislukt.',
          );
        }
      } catch (copyError) {
        if (file.uri.startsWith('file://')) {
          sourcePath = file.uri.replace(/^file:\/\//, '');
        } else {
          throw copyError;
        }
      }

      const modelsDir = `${RNFS.DocumentDirectoryPath}/models/local`;
      if (!(await RNFS.exists(modelsDir))) {
        await RNFS.mkdir(modelsDir);
      }
      await excludeModelsFromBackup();

      const pickedSize = Number(file.size) || 0;
      if (pickedSize > 0) {
        try {
          const info = await RNFS.getFSInfo();
          const margin = 25 * 1024 * 1024;
          if (Number(info.freeSpace) < pickedSize + margin) {
            throw new Error(
              `Niet genoeg vrije opslag. Dit model heeft ${formatBytes(
                pickedSize,
              )} nodig plus ongeveer 25 MB werkruimte.`,
            );
          }
        } catch (spaceError) {
          if ((spaceError as Error).message?.startsWith('Niet genoeg')) {
            throw spaceError;
          }
          // If free space cannot be read, the copy step reports OS errors.
        }
      }

      let destination = `${modelsDir}/${safeName}`;
      if (await RNFS.exists(destination)) {
        const choice = await askImportConflict(safeName);
        if (choice === 'cancel') {
          return;
        }
        if (choice === 'keep') {
          let counter = 1;
          let candidate = nextModelCopyName(safeName, counter);
          while (await RNFS.exists(`${modelsDir}/${candidate}`)) {
            counter += 1;
            candidate = nextModelCopyName(safeName, counter);
          }
          destination = `${modelsDir}/${candidate}`;
        }
      }

      tempPath = `${modelsDir}/import-${uuidv4()}.part`;
      await RNFS.copyFile(sourcePath, tempPath);
      const head = await RNFS.read(tempPath, 4, 0, 'base64');
      if (!isGgufMagicBase64(head)) {
        throw new Error(
          'Dit bestand begint niet met de GGUF-magieheader (GGUF). Het is geen geldig llama.cpp GGUF-model.',
        );
      }
      const stat = await RNFS.stat(tempPath);
      if (Number(stat.size) < 16) {
        throw new Error('Het GGUF-bestand is leeg of onvolledig.');
      }

      if (await RNFS.exists(destination)) {
        await RNFS.unlink(destination);
        modelStore.removeModelByFullPath(destination);
      }
      await RNFS.moveFile(tempPath, destination);
      tempPath = null;
      await modelStore.addLocalModel(destination);
      Alert.alert(
        'Model geïmporteerd',
        `"${destination.split('/').pop()}" is lokaal toegevoegd. Tik op Laden om het te gebruiken.`,
      );
    } catch (error) {
      const code = (error as {code?: string} | null)?.code;
      if (code === 'OPERATION_CANCELED') {
        return;
      }
      const message = extractErrorMessage(error);
      setImportError(message);
    } finally {
      if (tempPath) {
        try {
          if (await RNFS.exists(tempPath)) {
            await RNFS.unlink(tempPath);
          }
        } catch {
          // Best-effort cleanup of an unfinished import.
        }
      }
      setImporting(false);
    }
  };

  const confirmDelete = (model: Model) => {
    Alert.alert(
      'Model verwijderen?',
      `"${model.name}" (${formatBytes(model.size)}) wordt van dit toestel verwijderd. Dit kan niet ongedaan worden gemaakt.`,
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Verwijderen',
          style: 'destructive',
          onPress: async () => {
            try {
              await modelStore.deleteModel(model);
              setDetailModel(null);
            } catch (error) {
              Alert.alert('Verwijderen mislukt', extractErrorMessage(error));
            }
          },
        },
      ],
    );
  };

  const saveRename = () => {
    if (!renaming) {
      return;
    }
    const clean = renaming.name.trim();
    if (!clean) {
      return;
    }
    modelStore.updateModelName(renaming.model.id, clean);
    setRenaming(null);
  };

  const runHfSearch = async (override?: string) => {
    const query = (override ?? hfQuery).trim();
    if (!pocketStore.preferences.allowOptionalNetwork) {
      Alert.alert(
        'Optionele netwerktoegang staat uit',
        'Zet "Optionele netwerkfuncties" aan in Privacy om de Hugging Face-catalogus te doorzoeken.',
      );
      return;
    }
    setSearching(true);
    setExpandedId(null);
    try {
      pocketStore.logNetwork(
        'hf-search',
        `Hugging Face-catalogus doorzocht: "${query || '(leeg)'}"`,
        {
          host: 'huggingface.co',
        },
      );
      hfStore.setSearchQuery(query);
      await hfStore.fetchModels();
    } catch (error) {
      Alert.alert('Zoeken mislukt', extractErrorMessage(error));
    } finally {
      setSearching(false);
    }
  };

  const toggleHfModel = async (model: HuggingFaceModel) => {
    if (expandedId === model.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(model.id);
    const needsSizes = (model.siblings || []).some(
      file => /\.gguf$/i.test(file.rfilename) && file.size === undefined,
    );
    if (needsSizes || !model.specs) {
      setDetailsLoadingId(model.id);
      try {
        pocketStore.logNetwork(
          'hf-search',
          `Modeldetails opgehaald: ${model.id}`,
          {
            host: 'huggingface.co',
          },
        );
        await hfStore.fetchModelData(model.id);
      } finally {
        setDetailsLoadingId(null);
      }
    }
  };

  const requestHfDownload = (model: HuggingFaceModel, file: ModelFile) => {
    const sizeBytes = file.size ?? 0;
    const fit = pocketStore.fitForModel({
      sizeBytes,
      maxContextTokens: model.specs?.gguf?.context_length,
      quantization: quantLabelFromFilename(file.rfilename),
      multimodal:
        /mmproj|vision|vl/i.test(model.id) ||
        file.rfilename.toLowerCase().includes('mmproj'),
    });
    setPending({
      kind: 'hf',
      title: model.id,
      repo: model.id,
      file: file.rfilename,
      sizeBytes,
      fit,
      hfModel: model,
      modelFile: file,
    });
  };

  const requestPresetDownload = (model: Model) => {
    const fit = pocketStore.fitForModel({
      sizeBytes: model.size,
      quantization: quantLabelFromFilename(model.filename || model.name),
      multimodal: model.supportsMultimodal,
    });
    setPending({
      kind: 'preset',
      title: model.name,
      repo: `${model.author}/${model.repo ?? ''}`,
      file: model.filename,
      sizeBytes: model.size,
      fit,
      preset: model,
    });
  };

  const startDownload = async () => {
    if (!pending) {
      return;
    }
    if (pending.fit.verdict === 'not_recommended') {
      return;
    }
    if (!pocketStore.preferences.allowOptionalNetwork) {
      Alert.alert(
        'Netwerktoegang staat uit',
        'Zet optionele netwerkfuncties aan in Privacy.',
      );
      return;
    }
    const item = pending;
    setPending(null);
    pocketStore.logNetwork(
      'model-download',
      `Download gestart: ${item.repo}/${item.file}`,
      {host: 'huggingface.co'},
    );
    try {
      if (item.kind === 'hf' && item.hfModel && item.modelFile) {
        await modelStore.downloadHFModel(item.hfModel, item.modelFile, {
          enableVision: true,
        });
      } else if (item.preset) {
        await modelStore.checkSpaceAndDownload(item.preset.id);
      }
      setTab('mine');
    } catch (error) {
      Alert.alert('Download starten mislukt', extractErrorMessage(error));
    }
  };

  const renderModelInfo = (model: Model) => {
    const fit = pocketStore.fitForModel({
      sizeBytes: model.size,
      maxContextTokens: model.hfModel?.specs?.gguf?.context_length,
      quantization: quantLabelFromFilename(model.filename || model.name),
      multimodal: model.supportsMultimodal,
    });
    const context = model.hfModel?.specs?.gguf?.context_length;
    const architecture =
      model.hfModel?.specs?.gguf?.architecture ||
      model.type ||
      'GGUF (niet opgegeven)';
    return (
      <View style={{gap: 2}}>
        <PocketKeyValue label="Naam" value={model.name} />
        <PocketKeyValue label="Maker" value={model.author || 'Onbekend'} />
        <PocketKeyValue label="Architectuur" value={String(architecture)} />
        <PocketKeyValue
          label="Bestandsgrootte"
          value={formatBytes(model.size)}
        />
        <PocketKeyValue
          label="Kwantisering"
          value={
            quantLabelFromFilename(model.filename || model.name) ?? 'Onbekend'
          }
        />
        <PocketKeyValue
          label="Contextlengte"
          value={context ? `${context} tokens` : 'Niet bekend uit metadata'}
        />
        <PocketKeyValue
          label="Modaliteiten"
          value={
            model.supportsMultimodal
              ? 'Tekst + beeld (projector nodig)'
              : 'Tekst'
          }
        />
        <PocketKeyValue label="Runtime" value="llama.cpp via llama.rn" />
        <PocketKeyValue
          label="Status"
          value={model.isDownloaded ? 'Geïnstalleerd' : 'Niet geïnstalleerd'}
        />
        <PocketKeyValue
          label="Compatibiliteit"
          value={`${fit.label} — ${fit.reasons[0] ?? ''}`}
        />
        {fit.recommendedContextTokens ? (
          <PocketKeyValue
            label="Aanbevolen context"
            value={`${fit.recommendedContextTokens} tokens (schatting)`}
          />
        ) : null}
        <PocketKeyValue label="Bestand" value={model.filename || '—'} mono />
        <Text
          style={{
            color: p.textFaint,
            fontSize: 11,
            marginTop: 6,
            lineHeight: 16,
          }}>
          {fit.assumptions}
        </Text>
      </View>
    );
  };

  return (
    <PocketScreen>
      <PocketHeader
        title="Model Center"
        subtitle="Lokale GGUF-modellen via llama.rn"
        right={
          <PocketIconButton
            icon="settings"
            accessibilityLabel="Geavanceerd modelbeheer"
            onPress={() => navigation.navigate(POCKET_ROUTES.LEGACY_MODELS)}
          />
        }
      />
      <View style={{paddingHorizontal: 16, paddingBottom: 10}}>
        <PocketSegmented
          options={[
            {value: 'mine', label: `Mijn modellen (${installed.length})`},
            {value: 'discover', label: 'Ontdekken'},
          ]}
          value={tab}
          onChange={value => setTab(value as 'mine' | 'discover')}
        />
      </View>

      <PocketScrollBody contentStyle={{paddingBottom: 28}}>
        {tab === 'mine' ? (
          <View style={{gap: 12}}>
            <PocketCard style={{gap: 9}}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                }}>
                <PocketIcon name="upload" size={18} color={p.accent} />
                <Text
                  style={{
                    color: p.text,
                    fontSize: 14,
                    fontWeight: '700',
                    flex: 1,
                  }}>
                  Eigen GGUF-model importeren
                </Text>
              </View>
              <Text
                style={{
                  color: p.textSecondary,
                  fontSize: 12.5,
                  lineHeight: 18,
                }}>
                Kies een .gguf-bestand van je toestel. POCKET controleert de
                GGUF-header, kopieert het bestand naar de privémap van de app
                (zonder iCloud-back-up) en leest daarna de metadata uit. Er
                wordt niets geüpload.
              </Text>
              <PocketButton
                label={
                  importing ? 'GGUF importeren…' : 'Importeer GGUF van toestel'
                }
                icon="upload"
                variant="secondary"
                loading={importing}
                disabled={importing}
                onPress={() => void importLocalModel()}
              />
              {importError ? (
                <Text style={{color: p.danger, fontSize: 12, lineHeight: 17}}>
                  {importError}
                </Text>
              ) : null}
            </PocketCard>

            {activeDownloads.length > 0 ? (
              <View style={{gap: 10}}>
                <Text style={{color: p.text, fontSize: 15, fontWeight: '700'}}>
                  Actieve downloads
                </Text>
                {activeDownloads.map(job => (
                  <PocketCard key={job.modelId} style={{gap: 9}}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}>
                      <View style={{flex: 1}}>
                        <Text
                          numberOfLines={1}
                          style={{
                            color: p.text,
                            fontSize: 14,
                            fontWeight: '700',
                          }}>
                          {job.model.name}
                        </Text>
                        <Text
                          style={{
                            color: p.textMuted,
                            fontSize: 12,
                            marginTop: 2,
                          }}>
                          {formatBytes(job.bytesDownloaded)}
                          {job.bytesTotal > 0
                            ? ` / ${formatBytes(job.bytesTotal)}`
                            : ''}
                          {job.speedLabel ? ` · ${job.speedLabel}` : ''}
                          {job.etaLabel ? ` · ${job.etaLabel}` : ''}
                        </Text>
                      </View>
                      <PocketIconButton
                        icon="close"
                        accessibilityLabel="Download annuleren"
                        tone="danger"
                        size={34}
                        onPress={() =>
                          void modelStore.cancelDownload(job.modelId)
                        }
                      />
                    </View>
                    <PocketProgressBar progress={job.progress} />
                    <Text style={{color: p.textMuted, fontSize: 11.5}}>
                      {Math.round(job.progress * 100)}% · annuleren stopt de
                      download; pauzeren en hervatten worden niet door de native
                      downloader ondersteund.
                    </Text>
                  </PocketCard>
                ))}
              </View>
            ) : null}

            {activeModel ? (
              <PocketCard
                style={{
                  borderColor: withAlpha(p.accent, 0.4),
                  backgroundColor: p.accentSofter,
                  gap: 6,
                }}>
                <View
                  style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                  <PocketIcon name="brain" size={18} color={p.accent} />
                  <Text
                    style={{
                      color: p.text,
                      fontSize: 14,
                      fontWeight: '700',
                      flex: 1,
                    }}
                    numberOfLines={1}>
                    {activeModel.name}
                  </Text>
                  <PocketBadge
                    label={
                      activeModel.origin === ModelOrigin.REMOTE
                        ? 'Extern model'
                        : pocketStore.isLocalModelReady
                          ? 'Actief'
                          : 'Laden…'
                    }
                    tone={
                      activeModel.origin === ModelOrigin.REMOTE
                        ? 'warning'
                        : 'success'
                    }
                  />
                </View>
                <Text
                  style={{color: p.textMuted, fontSize: 12.5, lineHeight: 18}}>
                  {activeModel.origin === ModelOrigin.REMOTE
                    ? 'Extern OpenAI-compatibel model. POCKET-tools gebruiken alleen lokale modellen.'
                    : 'Lokaal model geladen in de llama.rn-engine. Chat, agents en research gebruiken dit model.'}
                </Text>
              </PocketCard>
            ) : (
              <PocketNotice
                title="Nog geen model geladen"
                message="Kies een geïnstalleerd model en tik op 'Laden', of download een passend model via Ontdekken. Modelbestanden blijven volledig op dit toestel."
              />
            )}

            {installed.length === 0 ? (
              <PocketEmpty
                icon="models"
                title="Geen lokale modellen"
                message="Download een GGUF-model via het tabblad Ontdekken of importeer een eigen .gguf-bestand van je toestel. De app controleert eerst of het model qua geheugen en opslag bij dit toestel past."
                actionLabel="Modellen ontdekken"
                onAction={() => setTab('discover')}
              />
            ) : (
              installed.map(model => {
                const fit = pocketStore.fitForModel({
                  sizeBytes: model.size,
                  maxContextTokens: model.hfModel?.specs?.gguf?.context_length,
                  quantization: quantLabelFromFilename(
                    model.filename || model.name,
                  ),
                  multimodal: model.supportsMultimodal,
                });
                const isActive = activeModel?.id === model.id;
                const busy = selectingId === model.id;
                return (
                  <PocketCard
                    key={`${model.origin}-${model.id}`}
                    style={{gap: 10}}>
                    <View
                      style={{
                        flexDirection: 'row',
                        gap: 10,
                        alignItems: 'flex-start',
                      }}>
                      <View
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 13,
                          backgroundColor: p.accentSofter,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                        <PocketIcon name="models" size={20} color={p.accent} />
                      </View>
                      <View style={{flex: 1}}>
                        <Text
                          numberOfLines={2}
                          style={{
                            color: p.text,
                            fontSize: 15,
                            fontWeight: '700',
                          }}>
                          {model.name}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={{
                            color: p.textMuted,
                            fontSize: 12,
                            marginTop: 2,
                          }}>
                          {model.author} · {formatBytes(model.size)}
                          {quantLabelFromFilename(model.filename || model.name)
                            ? ` · ${quantLabelFromFilename(model.filename || model.name)}`
                            : ''}
                        </Text>
                      </View>
                      {isActive && pocketStore.isLocalModelReady ? (
                        <PocketBadge label="Actief" tone="success" />
                      ) : null}
                    </View>
                    <View
                      style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
                      <PocketBadge label={fit.label} tone={fitTone(fit)} />
                      {model.supportsMultimodal ? (
                        <PocketBadge label="Vision" tone="info" />
                      ) : null}
                      <PocketBadge
                        label={
                          model.origin === ModelOrigin.LOCAL
                            ? 'Lokaal bestand'
                            : model.origin === ModelOrigin.HF
                              ? 'Hugging Face'
                              : 'Preset'
                        }
                      />
                    </View>
                    <View style={{flexDirection: 'row', gap: 8}}>
                      <PocketButton
                        label={
                          isActive && pocketStore.isLocalModelReady
                            ? 'Opnieuw laden'
                            : 'Laden'
                        }
                        icon="play"
                        small
                        loading={busy}
                        onPress={() => void selectModel(model)}
                        style={{flex: 1}}
                      />
                      <PocketButton
                        label="Info"
                        icon="info"
                        variant="secondary"
                        small
                        onPress={() => setDetailModel(model)}
                      />
                      <PocketIconButton
                        icon="trash"
                        accessibilityLabel="Model verwijderen"
                        tone="danger"
                        size={36}
                        onPress={() => confirmDelete(model)}
                      />
                    </View>
                  </PocketCard>
                );
              })
            )}

            {presets.length > 0 ? (
              <View style={{gap: 10, marginTop: 8}}>
                <Text style={{color: p.text, fontSize: 15, fontWeight: '700'}}>
                  Aanbevolen presets
                </Text>
                <Text
                  style={{color: p.textMuted, fontSize: 12.5, lineHeight: 18}}>
                  Nog niet gedownloade presets uit PocketPal. Grootte en
                  compatibiliteit worden vóór de download getoond.
                </Text>
                {presets.map(model => {
                  const fit = pocketStore.fitForModel({
                    sizeBytes: model.size,
                    multimodal: model.supportsMultimodal,
                  });
                  const downloading = modelStore.isDownloading(model.id);
                  return (
                    <PocketCard key={model.id} style={{gap: 8, padding: 13}}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                        }}>
                        <View style={{flex: 1}}>
                          <Text
                            numberOfLines={1}
                            style={{
                              color: p.text,
                              fontSize: 14,
                              fontWeight: '700',
                            }}>
                            {model.name}
                          </Text>
                          <Text
                            style={{
                              color: p.textMuted,
                              fontSize: 12,
                              marginTop: 2,
                            }}>
                            {model.author} · {formatBytes(model.size)}
                          </Text>
                        </View>
                        <PocketBadge label={fit.label} tone={fitTone(fit)} />
                      </View>
                      <PocketButton
                        label={downloading ? 'Download loopt…' : 'Download…'}
                        icon="download"
                        variant="secondary"
                        small
                        disabled={downloading || !model.downloadUrl}
                        onPress={() => requestPresetDownload(model)}
                      />
                    </PocketCard>
                  );
                })}
              </View>
            ) : null}

            <PocketButton
              label="Lokaal GGUF-bestand toevoegen (geavanceerd)"
              icon="upload"
              variant="ghost"
              small
              onPress={() => navigation.navigate(POCKET_ROUTES.LEGACY_MODELS)}
            />
            <PocketNotice
              icon="info"
              message="De native downloader van PocketPal ondersteunt geen pauzeren/hervatten. Je kunt een download annuleren en opnieuw starten. Voortgang, snelheid en resterende tijd komen uit de echte downloadtaak."
            />
          </View>
        ) : (
          <View style={{gap: 12}}>
            {!pocketStore.preferences.allowOptionalNetwork ? (
              <PocketNotice
                tone="warning"
                title="Optionele netwerkfuncties staan uit"
                message="Zet dit aan in Privacy om Hugging Face te doorzoeken en modellen te downloaden."
              />
            ) : null}
            <PocketSearchInput
              value={hfQuery}
              onChangeText={setHfQuery}
              placeholder="Zoek GGUF-modellen op Hugging Face…"
              onSubmit={() => void runHfSearch()}
            />
            <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 7}}>
              {HF_SUGGESTIONS.map(term => (
                <PocketChip
                  key={term}
                  label={term}
                  selected={hfQuery === term}
                  onPress={() => {
                    setHfQuery(term);
                    void runHfSearch(term);
                  }}
                />
              ))}
            </View>
            <PocketButton
              label={
                searching
                  ? 'Zoeken…'
                  : hfStore.models.length > 0
                    ? 'Opnieuw zoeken'
                    : 'Zoek modellen'
              }
              icon="search"
              loading={searching}
              onPress={() => void runHfSearch()}
            />
            <Text style={{color: p.textMuted, fontSize: 12, lineHeight: 17}}>
              Alleen een zoekopdracht die jij start, stuurt je zoekterm naar
              huggingface.co. Er worden geen prompts of bestanden meegestuurd.
            </Text>
            {hfStore.error ? (
              <PocketNotice
                tone="danger"
                title="Hugging Face-fout"
                message={extractErrorMessage(hfStore.error)}
              />
            ) : null}

            {hfStore.isLoading ? (
              <View style={{paddingVertical: 28, alignItems: 'center', gap: 8}}>
                <ActivityIndicator color={p.accent} />
                <Text style={{color: p.textMuted, fontSize: 12.5}}>
                  Hugging Face doorzoeken…
                </Text>
              </View>
            ) : hfStore.models.length === 0 ? (
              <PocketEmpty
                icon="globe"
                title="Doorzoek de catalogus"
                message="Zoek op modelnaam of kies een snelle suggestie. Resultaten komen rechtstreeks van de openbare Hugging Face API; downloaden is pas mogelijk na jouw bevestiging."
              />
            ) : (
              hfStore.models.map(model => {
                const open = expandedId === model.id;
                const loadingDetails = detailsLoadingId === model.id;
                const files = (model.siblings || [])
                  .filter(
                    file =>
                      /\.gguf$/i.test(file.rfilename) &&
                      !/mmproj/i.test(file.rfilename),
                  )
                  .sort(
                    (a, b) =>
                      (a.size ?? Number.MAX_SAFE_INTEGER) -
                      (b.size ?? Number.MAX_SAFE_INTEGER),
                  );
                const context = model.specs?.gguf?.context_length;
                return (
                  <PocketCard key={model.id} style={{gap: 9, padding: 14}}>
                    <Pressable
                      onPress={() => void toggleHfModel(model)}
                      accessibilityRole="button">
                      <View style={{flexDirection: 'row', gap: 10}}>
                        <View style={{flex: 1}}>
                          <Text
                            numberOfLines={2}
                            style={{
                              color: p.text,
                              fontSize: 14.5,
                              fontWeight: '700',
                            }}>
                            {model.id}
                          </Text>
                          <Text
                            style={{
                              color: p.textMuted,
                              fontSize: 12,
                              marginTop: 3,
                            }}>
                            ↓ {model.downloads ?? 0} · ♥ {model.likes ?? 0}
                            {context ? ` · ${context} tokens context` : ''}
                          </Text>
                        </View>
                        <PocketIcon
                          name={open ? 'chevronDown' : 'chevronRight'}
                          size={18}
                          color={p.textMuted}
                        />
                      </View>
                      {model.specs?.gguf?.architecture ? (
                        <View
                          style={{
                            flexDirection: 'row',
                            flexWrap: 'wrap',
                            gap: 6,
                            marginTop: 8,
                          }}>
                          <PocketBadge
                            label={String(model.specs.gguf.architecture)}
                            tone="accent"
                          />
                          <PocketBadge label="GGUF" />
                          {model.gated ? (
                            <PocketBadge label="Gated" tone="warning" />
                          ) : null}
                        </View>
                      ) : null}
                    </Pressable>
                    {open ? (
                      <View style={{gap: 8, marginTop: 4}}>
                        {loadingDetails ? (
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 8,
                              paddingVertical: 8,
                            }}>
                            <ActivityIndicator size="small" color={p.accent} />
                            <Text style={{color: p.textMuted, fontSize: 12.5}}>
                              Bestandsgroottes en metadata ophalen…
                            </Text>
                          </View>
                        ) : null}
                        {files.length === 0 ? (
                          <Text style={{color: p.textMuted, fontSize: 12.5}}>
                            Geen GGUF-bestanden in deze repository gevonden.
                          </Text>
                        ) : (
                          files.slice(0, 8).map(file => {
                            const quant = quantLabelFromFilename(
                              file.rfilename,
                            );
                            const fit = file.size
                              ? pocketStore.fitForModel({
                                  sizeBytes: file.size,
                                  maxContextTokens: context,
                                  quantization: quant,
                                })
                              : null;
                            return (
                              <Pressable
                                key={file.rfilename}
                                onPress={() => requestHfDownload(model, file)}
                                accessibilityRole="button"
                                style={({pressed}) => ({
                                  padding: 10,
                                  borderRadius: 10,
                                  backgroundColor: p.surfaceInset,
                                  borderWidth: StyleSheet.hairlineWidth,
                                  borderColor: p.border,
                                  opacity: pressed ? 0.75 : 1,
                                  gap: 4,
                                })}>
                                <View
                                  style={{
                                    flexDirection: 'row',
                                    gap: 8,
                                    alignItems: 'center',
                                  }}>
                                  <Text
                                    numberOfLines={1}
                                    style={{
                                      color: p.text,
                                      fontSize: 12.5,
                                      fontWeight: '600',
                                      flex: 1,
                                    }}>
                                    {file.rfilename}
                                  </Text>
                                  {fit ? (
                                    <PocketBadge
                                      label={fit.label}
                                      tone={fitTone(fit)}
                                    />
                                  ) : null}
                                </View>
                                <View
                                  style={{
                                    flexDirection: 'row',
                                    justifyContent: 'space-between',
                                  }}>
                                  <Text
                                    style={{
                                      color: p.textMuted,
                                      fontSize: 11.5,
                                    }}>
                                    {file.size
                                      ? formatBytes(file.size)
                                      : 'Grootte onbekend'}
                                    {quant ? ` · ${quant}` : ''}
                                  </Text>
                                  <Text
                                    style={{
                                      color: p.accent,
                                      fontSize: 11.5,
                                      fontWeight: '700',
                                    }}>
                                    Download…
                                  </Text>
                                </View>
                              </Pressable>
                            );
                          })
                        )}
                        {files.length > 8 ? (
                          <Text style={{color: p.textFaint, fontSize: 11.5}}>
                            {files.length - 8} extra GGUF-bestanden niet
                            getoond.
                          </Text>
                        ) : null}
                      </View>
                    ) : null}
                  </PocketCard>
                );
              })
            )}
          </View>
        )}
      </PocketScrollBody>

      {/* Model detail */}
      <PocketModal
        visible={Boolean(detailModel)}
        onClose={() => setDetailModel(null)}
        title={detailModel?.name ?? 'Model'}
        subtitle="Modelinformatie en compatibiliteit"
        footer={
          detailModel ? (
            <View style={{gap: 8, paddingBottom: 4}}>
              <PocketButton
                label={
                  activeModel?.id === detailModel.id &&
                  pocketStore.isLocalModelReady
                    ? 'Opnieuw laden'
                    : 'Model laden'
                }
                icon="play"
                loading={selectingId === detailModel.id}
                onPress={() => void selectModel(detailModel)}
              />
              <View style={{flexDirection: 'row', gap: 8}}>
                <PocketButton
                  label="Hermoenen"
                  icon="edit"
                  variant="secondary"
                  small
                  onPress={() =>
                    setRenaming({model: detailModel, name: detailModel.name})
                  }
                  style={{flex: 1}}
                />
                <PocketButton
                  label="Verwijderen"
                  icon="trash"
                  variant="danger"
                  small
                  onPress={() => confirmDelete(detailModel)}
                  style={{flex: 1}}
                />
              </View>
            </View>
          ) : undefined
        }>
        {detailModel ? renderModelInfo(detailModel) : null}
      </PocketModal>

      {/* Rename */}
      <PocketModal
        visible={Boolean(renaming)}
        onClose={() => setRenaming(null)}
        title="Model hernoemen"
        footer={
          <PocketButton
            label="Opslaan"
            icon="check"
            onPress={saveRename}
            style={{marginBottom: 4}}
          />
        }>
        <PocketInput
          label="Weergavenaam"
          value={renaming?.name ?? ''}
          onChangeText={name =>
            setRenaming(prev => (prev ? {...prev, name} : prev))
          }
          autoFocus
          maxLength={80}
        />
      </PocketModal>

      {/* Download confirmation */}
      <PocketModal
        visible={Boolean(pending)}
        onClose={() => setPending(null)}
        title="Model downloaden?"
        subtitle={pending?.repo}
        footer={
          pending ? (
            <View style={{gap: 8, paddingBottom: 4}}>
              {pending.fit.verdict === 'not_recommended' ? (
                <PocketNotice
                  tone="danger"
                  title="Niet aanbevolen voor dit toestel"
                  message="Dit model is naar schatting te groot voor het beschikbare geheugen. Kies een kleiner model of een lagere kwantisering om vastlopen te voorkomen."
                />
              ) : null}
              <PocketButton
                label={
                  pending.fit.verdict === 'not_recommended'
                    ? 'Niet aanbevolen — kies een kleiner model'
                    : `Download starten${pending.sizeBytes ? ` (${formatBytes(pending.sizeBytes)})` : ''}`
                }
                icon="download"
                disabled={pending.fit.verdict === 'not_recommended'}
                onPress={() => void startDownload()}
              />
              <PocketButton
                label="Annuleren"
                variant="secondary"
                onPress={() => setPending(null)}
              />
            </View>
          ) : undefined
        }>
        {pending ? (
          <View style={{gap: 10}}>
            <PocketKeyValue label="Model" value={pending.title} />
            <PocketKeyValue label="Bestand" value={pending.file ?? '—'} mono />
            <PocketKeyValue
              label="Grootte"
              value={
                pending.sizeBytes ? formatBytes(pending.sizeBytes) : 'Onbekend'
              }
            />
            <View style={{gap: 6}}>
              <View
                style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                <Text
                  style={{
                    color: p.textSecondary,
                    fontSize: 12.5,
                    fontWeight: '600',
                  }}>
                  Compatibiliteit
                </Text>
                <PocketBadge
                  label={pending.fit.label}
                  tone={fitTone(pending.fit)}
                />
              </View>
              {pending.fit.reasons.map((reason, index) => (
                <Text
                  key={index}
                  style={{color: p.textMuted, fontSize: 12.5, lineHeight: 18}}>
                  • {reason}
                </Text>
              ))}
              <Text
                style={{color: p.textFaint, fontSize: 11.5, lineHeight: 16}}>
                Dit is een inschatting op basis van RAM, vrije opslag en
                bestandsgrootte — geen gemeten prestatie.
              </Text>
            </View>
            <PocketNotice
              icon="wifi"
              message="Hiermee start je een download van huggingface.co naar dit toestel. Pauzeren/hervatten is niet beschikbaar; je kunt wel annuleren. Er wordt niets geüpload."
            />
          </View>
        ) : null}
      </PocketModal>
      <PocketTabBar />
    </PocketScreen>
  );
});
