import React from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {
  extractErrorMessage,
  formatBytes,
  formatDateTime,
  formatDuration,
  formatRelative,
  truncate,
} from '../../utils/pocketFormat';
import {highlightLine} from '../../utils/pocketHighlight';
import {POCKET_RADIUS} from '../../theme/pocket';
import {pocketStore} from '../../store/PocketStore';
import type {
  ProjectCheckResult,
  ProjectCheckpoint,
  ProjectFileNode,
} from '../../services/pocket/types';
import {languageFromFilename} from '../../services/pocket/projects';
import {gitService} from '../../services/pocket/git';
import type {
  GitChange,
  GitCommit,
  GitDiffResult,
  GitStatus,
} from '../../services/pocket/git';
import type {AgentRunEvent} from '../../services/pocket/types';
import {PocketIcon} from '../../components/pocket/PocketIcon';
import {
  PocketBadge,
  PocketButton,
  PocketCard,
  PocketChip,
  PocketEmpty,
  PocketErrorText,
  PocketHeader,
  PocketIconButton,
  PocketInput,
  PocketKeyValue,
  PocketModal,
  PocketNotice,
  PocketScreen,
  PocketSegmented,
} from '../../components/pocket/PocketUI';

const MONO = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

type TabKey = 'files' | 'agent' | 'git' | 'checks' | 'history';

function collectDirPaths(
  nodes: ProjectFileNode[],
  output: string[] = [],
): string[] {
  for (const node of nodes) {
    if (node.type === 'directory') {
      output.push(node.path);
      if (node.children) {
        collectDirPaths(node.children, output);
      }
    }
  }
  return output;
}

function collectFilePaths(
  nodes: ProjectFileNode[],
  output: string[] = [],
): string[] {
  for (const node of nodes) {
    if (node.type === 'file') {
      output.push(node.path);
    } else if (node.children) {
      collectFilePaths(node.children, output);
    }
  }
  return output;
}

function eventColor(
  event: AgentRunEvent,
  tone: {
    accent: string;
    success: string;
    warning: string;
    danger: string;
    muted: string;
    text: string;
  },
): string {
  switch (event.type) {
    case 'tool_started':
      return tone.accent;
    case 'tool_finished':
    case 'done':
      return tone.success;
    case 'approval_required':
      return tone.warning;
    case 'error':
      return tone.danger;
    case 'step':
      return tone.muted;
    default:
      return tone.text;
  }
}

const CodePreview: React.FC<{code: string; language: string}> = ({
  code,
  language,
}) => {
  const p = usePocketTheme();
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const colorFor = (kind: string) => {
    switch (kind) {
      case 'keyword':
        return p.accent;
      case 'string':
        return p.success;
      case 'comment':
        return p.textFaint;
      case 'number':
        return p.info;
      case 'literal':
        return p.warning;
      default:
        return p.text;
    }
  };
  return (
    <ScrollView
      style={{
        flex: 1,
        backgroundColor: p.surfaceInset,
        borderRadius: POCKET_RADIUS.md,
      }}
      contentContainerStyle={{padding: 12}}
      showsVerticalScrollIndicator={false}>
      <Text
        style={{fontFamily: MONO, fontSize: 12.5, lineHeight: 19}}
        selectable>
        {lines.map((line, lineIndex) => (
          <React.Fragment key={lineIndex}>
            {highlightLine(line, language).map((token, tokenIndex) => (
              <Text key={tokenIndex} style={{color: colorFor(token.kind)}}>
                {token.text}
              </Text>
            ))}
            {lineIndex < lines.length - 1 ? '\n' : ''}
          </React.Fragment>
        ))}
      </Text>
    </ScrollView>
  );
};

export const PocketWorkspaceScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const projectId: string = route.params?.projectId;
  const project = pocketStore.getProject(projectId);

  const [tab, setTab] = React.useState<TabKey>('files');
  const [files, setFiles] = React.useState<ProjectFileNode[]>([]);
  const [filesLoading, setFilesLoading] = React.useState(true);
  const [filesError, setFilesError] = React.useState<string | null>(null);
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const [refreshKey, setRefreshKey] = React.useState(0);

  const [openPath, setOpenPath] = React.useState<string | null>(null);
  const [buffer, setBuffer] = React.useState('');
  const [original, setOriginal] = React.useState('');
  const [editorMode, setEditorMode] = React.useState<'edit' | 'preview'>(
    'edit',
  );
  const [fileLoading, setFileLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [savedAt, setSavedAt] = React.useState<number | null>(null);

  const [newFileOpen, setNewFileOpen] = React.useState(false);
  const [newFilePath, setNewFilePath] = React.useState('');
  const [newFileContent, setNewFileContent] = React.useState('');

  const [instruction, setInstruction] = React.useState('');
  const [runningChecks, setRunningChecks] = React.useState(false);
  const [checkResult, setCheckResult] =
    React.useState<ProjectCheckResult | null>(null);
  const [checkpoints, setCheckpoints] = React.useState<ProjectCheckpoint[]>([]);
  const [checkpointOpen, setCheckpointOpen] = React.useState(false);
  const [checkpointLabel, setCheckpointLabel] = React.useState('');
  const [busyCheckpoint, setBusyCheckpoint] = React.useState(false);

  const [gitStatus, setGitStatus] = React.useState<GitStatus | null>(null);
  const [gitLog, setGitLog] = React.useState<GitCommit[]>([]);
  const [gitBranches, setGitBranches] = React.useState<string[]>([]);
  const [gitLoading, setGitLoading] = React.useState(false);
  const [gitBusy, setGitBusy] = React.useState(false);
  const [gitError, setGitError] = React.useState<string | null>(null);
  const [commitMessage, setCommitMessage] = React.useState('');
  const [gitDiff, setGitDiff] = React.useState<GitDiffResult | null>(null);
  const [branchModalOpen, setBranchModalOpen] = React.useState(false);
  const [newBranchName, setNewBranchName] = React.useState('');

  const [projectSettingsOpen, setProjectSettingsOpen] = React.useState(false);
  const [editName, setEditName] = React.useState('');
  const [editDescription, setEditDescription] = React.useState('');
  const [savingProject, setSavingProject] = React.useState(false);

  const refresh = React.useCallback(() => setRefreshKey(key => key + 1), []);

  const loadFiles = React.useCallback(async () => {
    if (!project) {
      setFiles([]);
      setFilesLoading(false);
      return;
    }
    setFilesLoading(true);
    setFilesError(null);
    try {
      const tree = await pocketStore.projectService.listFiles(projectId);
      setFiles(tree);
      setExpanded(prev => {
        const next = new Set(prev);
        collectDirPaths(tree).forEach(path => next.add(path));
        return next;
      });
    } catch (error) {
      setFilesError(extractErrorMessage(error));
    } finally {
      setFilesLoading(false);
    }
  }, [project, projectId]);

  React.useEffect(() => {
    void loadFiles();
  }, [loadFiles, refreshKey]);

  const loadCheckpoints = React.useCallback(async () => {
    if (!project) {
      return;
    }
    try {
      setCheckpoints(await pocketStore.listProjectCheckpoints(projectId));
    } catch {
      setCheckpoints([]);
    }
  }, [project, projectId]);

  React.useEffect(() => {
    if (tab === 'history' || tab === 'checks') {
      void loadCheckpoints();
    }
  }, [tab, loadCheckpoints, refreshKey]);

  const loadGitInfo = React.useCallback(async () => {
    if (!project) {
      setGitStatus(null);
      return;
    }
    setGitLoading(true);
    setGitError(null);
    try {
      const status = await gitService.getStatus(projectId);
      setGitStatus(status);
      if (status.initialized) {
        const [branches, commits] = await Promise.all([
          gitService.branches(projectId),
          gitService.log(projectId, 20),
        ]);
        setGitBranches(branches.branches);
        setGitLog(commits);
      } else {
        setGitBranches([]);
        setGitLog([]);
      }
    } catch (error) {
      setGitError(extractErrorMessage(error));
    } finally {
      setGitLoading(false);
    }
  }, [project, projectId]);

  React.useEffect(() => {
    if (tab === 'git') {
      void loadGitInfo();
    }
  }, [tab, loadGitInfo, refreshKey]);

  const workspace =
    pocketStore.workspace.projectId === projectId
      ? pocketStore.workspace
      : null;
  const runningHere = Boolean(workspace?.running);
  const wasRunningRef = React.useRef(runningHere);
  React.useEffect(() => {
    if (wasRunningRef.current && !runningHere) {
      refresh();
    }
    wasRunningRef.current = runningHere;
  }, [runningHere, refresh]);

  const openFile = async (path: string) => {
    setFileLoading(true);
    try {
      const content = await pocketStore.readProjectFile(projectId, path);
      setOpenPath(path);
      setBuffer(content);
      setOriginal(content);
      setEditorMode('edit');
      setSavedAt(null);
    } catch (error) {
      Alert.alert('Bestand openen mislukt', extractErrorMessage(error));
    } finally {
      setFileLoading(false);
    }
  };

  const closeFile = () => {
    if (buffer !== original) {
      Alert.alert(
        'Niet-opgeslagen wijzigingen',
        'Wil je de wijzigingen weggooien?',
        [
          {text: 'Blijf bewerken', style: 'cancel'},
          {
            text: 'Weggooien',
            style: 'destructive',
            onPress: () => {
              setOpenPath(null);
              setBuffer('');
              setOriginal('');
            },
          },
        ],
      );
      return;
    }
    setOpenPath(null);
    setBuffer('');
    setOriginal('');
  };

  const saveFile = async () => {
    if (!openPath || saving) {
      return;
    }
    setSaving(true);
    try {
      await pocketStore.writeProjectFile(projectId, openPath, buffer);
      setOriginal(buffer);
      setSavedAt(Date.now());
      refresh();
    } catch (error) {
      Alert.alert('Opslaan mislukt', extractErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const createFile = async () => {
    const path = newFilePath.trim().replace(/^\/+/, '');
    if (!path) {
      Alert.alert(
        'Pad ontbreekt',
        'Voer een relatief pad in, bijvoorbeeld src/app.js.',
      );
      return;
    }
    try {
      const existing = collectFilePaths(
        await pocketStore.projectService.listFiles(projectId),
      );
      if (existing.includes(path)) {
        Alert.alert(
          'Bestand bestaat al',
          `"${path}" bestaat al. Open het bestand en bewerk het daar.`,
        );
        return;
      }
      await pocketStore.writeProjectFile(projectId, path, newFileContent);
      setNewFileOpen(false);
      setNewFilePath('');
      setNewFileContent('');
      refresh();
      setTab('files');
      void openFile(path);
    } catch (error) {
      Alert.alert('Bestand maken mislukt', extractErrorMessage(error));
    }
  };

  const deleteCurrentFile = () => {
    if (!openPath) {
      return;
    }
    const path = openPath;
    Alert.alert(
      'Bestand verwijderen?',
      `"${path}" wordt definitief uit het project verwijderd.`,
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Verwijderen',
          style: 'destructive',
          onPress: async () => {
            try {
              await pocketStore.deleteProjectFile(projectId, path);
              setOpenPath(null);
              setBuffer('');
              setOriginal('');
              refresh();
            } catch (error) {
              Alert.alert('Verwijderen mislukt', extractErrorMessage(error));
            }
          },
        },
      ],
    );
  };

  const startAgent = () => {
    if (!instruction.trim()) {
      Alert.alert(
        'Opdracht ontbreekt',
        'Beschrijf wat de coding-agent moet doen.',
      );
      return;
    }
    setTab('agent');
    const text = instruction;
    void pocketStore
      .runWorkspaceTask(projectId, text)
      .then(() => {
        refresh();
      })
      .catch(error => {
        Alert.alert('Agent starten mislukt', extractErrorMessage(error));
      });
  };

  const runChecks = async () => {
    setRunningChecks(true);
    try {
      const result = await pocketStore.runProjectChecks(projectId);
      setCheckResult(result);
    } catch (error) {
      Alert.alert('Controles mislukt', extractErrorMessage(error));
    } finally {
      setRunningChecks(false);
    }
  };

  const createCheckpoint = async () => {
    if (busyCheckpoint) {
      return;
    }
    setBusyCheckpoint(true);
    try {
      await pocketStore.createProjectCheckpoint(
        projectId,
        checkpointLabel.trim() || 'Handmatig herstelpunt',
      );
      setCheckpointOpen(false);
      setCheckpointLabel('');
      await loadCheckpoints();
      refresh();
    } catch (error) {
      Alert.alert('Herstelpunt maken mislukt', extractErrorMessage(error));
    } finally {
      setBusyCheckpoint(false);
    }
  };

  const restoreCheckpoint = (checkpoint: ProjectCheckpoint) => {
    Alert.alert(
      'Herstelpunt terugzetten?',
      `Alle huidige bestanden worden vervangen door "${checkpoint.label}" (${checkpoint.fileCount} bestanden, ${formatDateTime(checkpoint.createdAt)}).`,
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Terugzetten',
          style: 'destructive',
          onPress: async () => {
            try {
              await pocketStore.restoreProjectCheckpoint(
                projectId,
                checkpoint.id,
              );
              setOpenPath(null);
              setBuffer('');
              setOriginal('');
              refresh();
              await loadCheckpoints();
            } catch (error) {
              Alert.alert('Terugzetten mislukt', extractErrorMessage(error));
            }
          },
        },
      ],
    );
  };

  const runGitAction = async (
    action: () => Promise<unknown>,
    options: {refreshFiles?: boolean} = {},
  ) => {
    if (gitBusy) {
      return;
    }
    setGitBusy(true);
    setGitError(null);
    try {
      await action();
      await loadGitInfo();
      if (options.refreshFiles) {
        refresh();
      }
    } catch (error) {
      setGitError(extractErrorMessage(error));
    } finally {
      setGitBusy(false);
    }
  };

  const initGit = () =>
    runGitAction(async () => {
      await gitService.init(projectId);
      setGitStatus(await gitService.getStatus(projectId));
    });

  const toggleStage = (change: GitChange) =>
    runGitAction(() =>
      change.staged
        ? gitService.unstage(projectId, change.path)
        : gitService.stage(projectId, change.path),
    );

  const stageAllGit = () => runGitAction(() => gitService.stageAll(projectId));

  const commitGit = () =>
    runGitAction(async () => {
      await gitService.commit(projectId, commitMessage);
      setCommitMessage('');
    });

  const showGitDiff = async (change: GitChange) => {
    if (gitBusy) {
      return;
    }
    setGitBusy(true);
    setGitError(null);
    try {
      setGitDiff(await gitService.diff(projectId, change.path));
    } catch (error) {
      setGitError(extractErrorMessage(error));
    } finally {
      setGitBusy(false);
    }
  };

  const createGitBranch = () =>
    runGitAction(async () => {
      await gitService.createBranch(projectId, newBranchName);
      setNewBranchName('');
      setBranchModalOpen(false);
    });

  const switchGitBranch = (name: string) => {
    if (!gitStatus?.initialized || gitStatus.branch === name) {
      return;
    }
    if (gitStatus.dirty) {
      Alert.alert(
        'Niet-gecommitte wijzigingen',
        'Commit of stage eerst je wijzigingen voordat je van branch wisselt. Zo gaan er geen bestanden verloren.',
      );
      return;
    }
    Alert.alert(
      'Van branch wisselen?',
      `De projectbestanden worden naar branch "${name}" gezet.`,
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Wisselen',
          onPress: () =>
            void runGitAction(
              () => gitService.checkoutBranch(projectId, name),
              {refreshFiles: true},
            ),
        },
      ],
    );
  };

  const openProjectSettings = () => {
    if (!project) {
      return;
    }
    setEditName(project.name);
    setEditDescription(project.description);
    setProjectSettingsOpen(true);
  };

  const saveProjectSettings = () => {
    if (!project) {
      return;
    }
    if (!editName.trim()) {
      Alert.alert('Naam ontbreekt', 'Geef het project een naam.');
      return;
    }
    setSavingProject(true);
    pocketStore.updateProject(project.id, {
      name: editName.trim(),
      description: editDescription.trim(),
    });
    setSavingProject(false);
    setProjectSettingsOpen(false);
  };

  const deleteProject = () => {
    if (!project) {
      return;
    }
    Alert.alert(
      'Project verwijderen?',
      `"${project.name}" en alle herstelpunten worden definitief van dit toestel verwijderd.`,
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Project verwijderen',
          style: 'destructive',
          onPress: async () => {
            try {
              await pocketStore.deleteProject(project.id);
              navigation.goBack();
            } catch (error) {
              Alert.alert('Verwijderen mislukt', extractErrorMessage(error));
            }
          },
        },
      ],
    );
  };

  if (!project) {
    return (
      <PocketScreen>
        <PocketHeader title="Project" onBack={() => navigation.goBack()} />
        <PocketEmpty
          icon="alert"
          title="Project niet gevonden"
          message="Dit project bestaat niet meer of is verwijderd."
          actionLabel="Terug"
          onAction={() => navigation.goBack()}
        />
      </PocketScreen>
    );
  }

  const hasChanges = buffer !== original;
  const language = openPath ? languageFromFilename(openPath) : 'text';

  const renderTree = (nodes: ProjectFileNode[], depth = 0): React.ReactNode =>
    nodes.map(node => {
      const isDir = node.type === 'directory';
      const isOpen = isDir && expanded.has(node.path);
      const paddingLeft = 10 + depth * 16;
      return (
        <View key={`${node.type}-${node.path}`}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              if (isDir) {
                setExpanded(prev => {
                  const next = new Set(prev);
                  if (next.has(node.path)) {
                    next.delete(node.path);
                  } else {
                    next.add(node.path);
                  }
                  return next;
                });
              } else {
                void openFile(node.path);
              }
            }}
            style={({pressed}) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingVertical: 10,
              paddingRight: 12,
              paddingLeft,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: p.border,
              backgroundColor: pressed ? p.surfaceInset : 'transparent',
            })}>
            <PocketIcon
              name={isDir ? (isOpen ? 'chevronDown' : 'chevronRight') : 'file'}
              size={14}
              color={p.textFaint}
            />
            <PocketIcon
              name={isDir ? 'folder' : 'file'}
              size={16}
              color={isDir ? p.accent : p.textSecondary}
            />
            <Text
              numberOfLines={1}
              style={{
                color: isDir ? p.text : p.textSecondary,
                fontSize: 13.5,
                fontWeight: isDir ? '700' : '500',
                flex: 1,
              }}>
              {node.name}
            </Text>
            {!isDir && node.size !== undefined ? (
              <Text style={{color: p.textFaint, fontSize: 11}}>
                {formatBytes(node.size)}
              </Text>
            ) : null}
          </Pressable>
          {isDir && isOpen && node.children
            ? renderTree(node.children, depth + 1)
            : null}
        </View>
      );
    });

  const renderFilesTab = () => {
    if (openPath) {
      return (
        <KeyboardAvoidingView
          style={{flex: 1}}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 16,
              paddingBottom: 8,
            }}>
            <PocketIconButton
              icon="chevronLeft"
              accessibilityLabel="Terug naar bestanden"
              onPress={closeFile}
              size={34}
            />
            <View style={{flex: 1}}>
              <Text
                numberOfLines={1}
                style={{
                  color: p.text,
                  fontSize: 13.5,
                  fontWeight: '700',
                  fontFamily: MONO,
                }}>
                {openPath}
              </Text>
              <Text
                style={{
                  color: hasChanges ? p.warning : p.textMuted,
                  fontSize: 11.5,
                  marginTop: 1,
                }}>
                {language} ·{' '}
                {hasChanges
                  ? 'niet opgeslagen'
                  : savedAt
                    ? 'opgeslagen'
                    : 'geen wijzigingen'}
              </Text>
            </View>
            <PocketIconButton
              icon="trash"
              accessibilityLabel="Bestand verwijderen"
              tone="danger"
              size={34}
              onPress={deleteCurrentFile}
            />
            <PocketButton
              label="Opslaan"
              icon="check"
              small
              disabled={!hasChanges}
              loading={saving}
              onPress={() => void saveFile()}
            />
          </View>
          <View style={{paddingHorizontal: 16, paddingBottom: 8}}>
            <PocketSegmented
              options={[
                {value: 'edit', label: 'Bewerken'},
                {value: 'preview', label: 'Voorbeeld (highlighting)'},
              ]}
              value={editorMode}
              onChange={value => setEditorMode(value as 'edit' | 'preview')}
            />
          </View>
          <View style={{flex: 1, paddingHorizontal: 16, paddingBottom: 12}}>
            {editorMode === 'edit' ? (
              <TextInput
                value={buffer}
                onChangeText={setBuffer}
                multiline
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                textAlignVertical="top"
                placeholder="Leeg bestand…"
                placeholderTextColor={p.textFaint}
                selectionColor={p.accent}
                style={{
                  flex: 1,
                  color: p.text,
                  backgroundColor: p.surfaceInset,
                  borderRadius: POCKET_RADIUS.md,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: p.border,
                  padding: 12,
                  fontFamily: MONO,
                  fontSize: 12.5,
                  lineHeight: 19,
                }}
              />
            ) : (
              <CodePreview code={buffer} language={language} />
            )}
          </View>
        </KeyboardAvoidingView>
      );
    }

    return (
      <ScrollView
        style={{flex: 1}}
        contentContainerStyle={{paddingHorizontal: 16, paddingBottom: 28}}
        showsVerticalScrollIndicator={false}>
        <View style={{flexDirection: 'row', gap: 8, marginBottom: 10}}>
          <PocketButton
            label="Nieuw bestand"
            icon="plus"
            small
            onPress={() => setNewFileOpen(true)}
            style={{flex: 1}}
          />
          <PocketButton
            label="Herstelpunt"
            icon="shieldCheck"
            variant="secondary"
            small
            onPress={() => setCheckpointOpen(true)}
            style={{flex: 1}}
          />
          <PocketIconButton
            icon="refresh"
            accessibilityLabel="Bestanden verversen"
            size={36}
            onPress={refresh}
          />
        </View>
        {filesError ? <PocketErrorText message={filesError} /> : null}
        {filesLoading ? (
          <View style={{alignItems: 'center', paddingVertical: 30, gap: 8}}>
            <ActivityIndicator color={p.accent} />
            <Text style={{color: p.textMuted, fontSize: 12.5}}>
              Projectbestanden lezen…
            </Text>
          </View>
        ) : files.length === 0 ? (
          <PocketEmpty
            icon="folder"
            title="Leeg project"
            message="Maak een bestand aan of vraag de coding-agent om iets te bouwen. De agent vraagt altijd toestemming voordat hij schrijft."
            actionLabel="Nieuw bestand"
            onAction={() => setNewFileOpen(true)}
          />
        ) : (
          <View
            style={{
              borderRadius: POCKET_RADIUS.md,
              backgroundColor: p.surface,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: p.border,
              overflow: 'hidden',
            }}>
            {renderTree(files)}
          </View>
        )}
        {fileLoading ? (
          <Text style={{color: p.textMuted, fontSize: 12, marginTop: 10}}>
            Bestand openen…
          </Text>
        ) : null}
      </ScrollView>
    );
  };

  const renderAgentTab = () => {
    const ws = workspace;
    const events = ws?.events ?? [];
    const output = ws?.output ?? '';
    const otherBusy = Boolean(pocketStore.workspace.running) && !runningHere;
    return (
      <ScrollView
        style={{flex: 1}}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 32,
          gap: 12,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <PocketNotice
          title="Coding-agent (lokaal)"
          message="De agent gebruikt tools voor lezen, zoeken, schrijven, verwijderen, checkpoints en statische controles. Elke wijziging of netwerkactie vraagt jouw goedkeuring. Er is geen shell of terminal; run_checks controleert alleen JavaScript-syntax en JSON."
        />
        {ws?.error ? (
          <PocketNotice tone="danger" title="Agentfout" message={ws.error} />
        ) : null}
        {otherBusy ? (
          <PocketNotice
            tone="warning"
            message="Er loopt al een coding-taak in een ander project. Stop die eerst of wacht tot hij klaar is."
          />
        ) : null}

        <View style={{gap: 8}}>
          <PocketInput
            label="Opdracht voor de coding-agent"
            value={instruction}
            onChangeText={setInstruction}
            placeholder="Bijvoorbeeld: voeg een functie toe aan index.js die twee getallen optelt en maak de README bij."
            multiline
            minHeight={92}
            editable={!runningHere}
          />
          <View style={{flexDirection: 'row', gap: 8}}>
            <PocketButton
              label={runningHere ? 'Agent bezig…' : 'Start agent'}
              icon="sparkles"
              loading={runningHere}
              disabled={
                runningHere || otherBusy || !pocketStore.isLocalModelReady
              }
              onPress={startAgent}
              style={{flex: 1}}
            />
            {runningHere ? (
              <PocketButton
                label="Stop"
                icon="stop"
                variant="danger"
                onPress={() => pocketStore.stopWorkspaceTask()}
              />
            ) : null}
          </View>
          {!pocketStore.isLocalModelReady ? (
            <Text style={{color: p.warning, fontSize: 12, lineHeight: 17}}>
              Laad eerst een lokaal model in Model Center. Externe modellen zijn
              voor de coding-agent uitgeschakeld.
            </Text>
          ) : null}
        </View>

        {ws && ws.modifiedFiles.length > 0 ? (
          <View style={{gap: 6}}>
            <Text
              style={{
                color: p.textSecondary,
                fontSize: 12.5,
                fontWeight: '700',
              }}>
              Gewijzigde bestanden
            </Text>
            <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
              {ws.modifiedFiles.map(path => (
                <PocketChip
                  key={path}
                  label={path}
                  icon="edit"
                  onPress={() => {
                    setTab('files');
                    void openFile(path);
                  }}
                />
              ))}
            </View>
          </View>
        ) : null}

        {events.length > 0 ? (
          <View style={{gap: 6}}>
            <Text
              style={{
                color: p.textSecondary,
                fontSize: 12.5,
                fontWeight: '700',
              }}>
              Stappen ({ws?.steps ?? 0})
            </Text>
            <View
              style={{
                borderRadius: POCKET_RADIUS.md,
                backgroundColor: p.surface,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: p.border,
                padding: 10,
                gap: 7,
              }}>
              {events.slice(-60).map((event, index) => (
                <View key={index} style={{flexDirection: 'row', gap: 8}}>
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      marginTop: 5,
                      backgroundColor: eventColor(event, {
                        accent: p.accent,
                        success: p.success,
                        warning: p.warning,
                        danger: p.danger,
                        muted: p.textFaint,
                        text: p.text,
                      }),
                    }}
                  />
                  <View style={{flex: 1}}>
                    <Text
                      style={{
                        color: eventColor(event, {
                          accent: p.accent,
                          success: p.success,
                          warning: p.warning,
                          danger: p.danger,
                          muted: p.textMuted,
                          text: p.textSecondary,
                        }),
                        fontSize: 12,
                        lineHeight: 17,
                      }}>
                      {event.step ? `Stap ${event.step} · ` : ''}
                      {event.message}
                    </Text>
                    {event.detail && event.type === 'tool_started' ? (
                      <Text
                        numberOfLines={2}
                        style={{
                          color: p.textFaint,
                          fontSize: 11,
                          lineHeight: 15,
                          fontFamily: MONO,
                        }}>
                        {truncate(event.detail, 180)}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {output || runningHere ? (
          <View style={{gap: 6}}>
            <Text
              style={{
                color: p.textSecondary,
                fontSize: 12.5,
                fontWeight: '700',
              }}>
              {runningHere ? 'Antwoord (live)' : 'Laatste antwoord'}
            </Text>
            <View
              style={{
                borderRadius: POCKET_RADIUS.md,
                backgroundColor: p.surfaceInset,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: p.border,
                padding: 12,
              }}>
              {output ? (
                <Text
                  selectable
                  style={{color: p.text, fontSize: 13, lineHeight: 19}}>
                  {output}
                </Text>
              ) : (
                <View
                  style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                  <ActivityIndicator size="small" color={p.accent} />
                  <Text style={{color: p.textMuted, fontSize: 12.5}}>
                    Model denkt na…
                  </Text>
                </View>
              )}
            </View>
          </View>
        ) : (
          <PocketEmpty
            icon="agents"
            title="Nog geen agenttaak"
            message="Beschrijf een wijziging of vraag om uitleg. De agent leest eerst de relevante bestanden en toont daarna voorstellen voordat hij iets schrijft."
          />
        )}
      </ScrollView>
    );
  };

  const renderChecksTab = () => (
    <ScrollView
      style={{flex: 1}}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingBottom: 32,
        gap: 12,
      }}
      showsVerticalScrollIndicator={false}>
      <PocketNotice
        title="Statische controles"
        message="run_checks compileert JavaScript (.js/.mjs/.cjs) zonder het uit te voeren en controleert of JSON-bestanden parseerbaar zijn. TypeScript, tests, builds en runtime-gedrag worden niet gecontroleerd; er is geen terminal."
      />
      <PocketButton
        label={runningChecks ? 'Controleren…' : 'Statische checks uitvoeren'}
        icon="shieldCheck"
        loading={runningChecks}
        onPress={() => void runChecks()}
      />
      {checkResult ? (
        <PocketCard style={{gap: 9}}>
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
            <PocketIcon
              name={checkResult.ok ? 'check' : 'alert'}
              size={19}
              color={checkResult.ok ? p.success : p.danger}
            />
            <Text
              style={{
                color: p.text,
                fontSize: 14.5,
                fontWeight: '700',
                flex: 1,
              }}>
              {checkResult.ok
                ? 'Geen fouten gevonden'
                : `${checkResult.errors.length} fout(en)`}
            </Text>
            <PocketBadge label={`${checkResult.checked} bestand(en)`} />
          </View>
          <Text
            style={{color: p.textSecondary, fontSize: 12.5, lineHeight: 18}}>
            {checkResult.summary}
          </Text>
          <Text style={{color: p.textMuted, fontSize: 11.5}}>
            Duur: {formatDuration(checkResult.durationMs)}
          </Text>
          {checkResult.errors.map((error, index) => (
            <View
              key={index}
              style={{
                padding: 10,
                borderRadius: 10,
                backgroundColor: p.dangerSoft,
                gap: 3,
              }}>
              <Text
                style={{
                  color: p.danger,
                  fontSize: 12.5,
                  fontWeight: '700',
                  fontFamily: MONO,
                }}>
                {error.path}
              </Text>
              <Text
                style={{color: p.textSecondary, fontSize: 12, lineHeight: 17}}>
                {error.message}
              </Text>
            </View>
          ))}
        </PocketCard>
      ) : null}
      <PocketButton
        label="Herstelpunt maken"
        icon="shieldCheck"
        variant="secondary"
        onPress={() => setCheckpointOpen(true)}
      />
    </ScrollView>
  );

  const renderHistoryTab = () => (
    <ScrollView
      style={{flex: 1}}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingBottom: 32,
        gap: 10,
      }}
      showsVerticalScrollIndicator={false}>
      <PocketCard style={{gap: 2}}>
        <PocketKeyValue label="Project" value={project.name} />
        <PocketKeyValue
          label="Omschrijving"
          value={project.description || '—'}
        />
        <PocketKeyValue
          label="Aangemaakt"
          value={formatDateTime(project.createdAt)}
        />
        <PocketKeyValue
          label="Bijgewerkt"
          value={`${formatDateTime(project.updatedAt)} (${formatRelative(project.updatedAt)})`}
        />
        <PocketKeyValue
          label="Laatste taak"
          value={project.lastTask || 'Nog geen agenttaak'}
        />
      </PocketCard>
      <PocketButton
        label="Nieuw herstelpunt"
        icon="plus"
        variant="secondary"
        onPress={() => setCheckpointOpen(true)}
      />
      <Text
        style={{
          color: p.textSecondary,
          fontSize: 13,
          fontWeight: '700',
          marginTop: 6,
        }}>
        Herstelpunten ({checkpoints.length})
      </Text>
      {checkpoints.length === 0 ? (
        <PocketEmpty
          icon="clock"
          title="Nog geen herstelpunten"
          message="Herstelpunten zijn volledige kopieën van je projectbestanden. De coding-agent maakt er automatisch één voordat hij voor het eerst schrijft of verwijdert."
        />
      ) : (
        checkpoints.map(checkpoint => (
          <PocketCard key={checkpoint.id} style={{gap: 8, padding: 13}}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
              <View style={{flex: 1}}>
                <Text style={{color: p.text, fontSize: 14, fontWeight: '700'}}>
                  {checkpoint.label}
                </Text>
                <Text style={{color: p.textMuted, fontSize: 12, marginTop: 2}}>
                  {formatDateTime(checkpoint.createdAt)} ·{' '}
                  {checkpoint.fileCount} bestanden
                </Text>
              </View>
              <PocketButton
                label="Terugzetten"
                small
                variant="secondary"
                onPress={() => restoreCheckpoint(checkpoint)}
              />
            </View>
          </PocketCard>
        ))
      )}
    </ScrollView>
  );

  const gitTone = (
    change: GitChange,
  ): 'success' | 'warning' | 'danger' | 'neutral' => {
    if (change.status === 'untracked' || change.status === 'added') {
      return 'success';
    }
    if (change.status === 'deleted') {
      return 'danger';
    }
    return 'warning';
  };

  const gitStatusLabel = (change: GitChange) => {
    switch (change.status) {
      case 'untracked':
        return 'Nieuw';
      case 'added':
        return 'Toegevoegd';
      case 'deleted':
        return 'Verwijderd';
      default:
        return 'Gewijzigd';
    }
  };

  const renderGitTab = () => {
    const stagedCount =
      gitStatus?.changes.filter(change => change.staged).length ?? 0;
    const status = gitStatus;
    return (
      <ScrollView
        style={{flex: 1}}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 32,
          gap: 12,
        }}
        showsVerticalScrollIndicator={false}>
        <PocketNotice
          title="Lokale Git"
          message="Git draait volledig lokaal met isomorphic-git. Commits, branches, staging en diffs werken offline. Er is geen clone, fetch of push: er worden nooit projectbestanden naar een server verstuurd."
        />
        {gitError ? <PocketErrorText message={gitError} /> : null}
        {gitLoading && !status ? (
          <View style={{alignItems: 'center', paddingVertical: 24}}>
            <ActivityIndicator color={p.accent} />
          </View>
        ) : null}
        {status && !status.initialized ? (
          <PocketCard style={{gap: 10}}>
            <Text style={{color: p.text, fontSize: 15, fontWeight: '700'}}>
              Nog geen repository
            </Text>
            <Text
              style={{color: p.textSecondary, fontSize: 13, lineHeight: 19}}>
              Initialiseer Git in deze projectmap om wijzigingen per bestand te
              stagen, commits te maken en branches te gebruiken.
            </Text>
            <PocketButton
              label="Git initialiseren"
              icon="git"
              loading={gitBusy}
              onPress={() => void initGit()}
            />
          </PocketCard>
        ) : null}
        {status?.initialized ? (
          <>
            <PocketCard style={{gap: 10}}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                }}>
                <PocketIcon name="git" size={18} color={p.accent} />
                <Text
                  style={{
                    color: p.text,
                    fontSize: 14,
                    fontWeight: '700',
                    flex: 1,
                  }}>
                  Branch: {status.branch || 'detached HEAD'}
                </Text>
                <PocketBadge
                  label={status.dirty ? 'Wijzigingen' : 'Schoon'}
                  tone={status.dirty ? 'warning' : 'success'}
                />
              </View>
              <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
                {gitBranches.map(name => (
                  <PocketChip
                    key={name}
                    label={name}
                    selected={status.branch === name}
                    onPress={() => switchGitBranch(name)}
                  />
                ))}
                <PocketChip
                  label="+ Branch"
                  selected={false}
                  onPress={() => setBranchModalOpen(true)}
                />
              </View>
              <Text
                style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
                Wisselen van branch kan alleen als alle wijzigingen zijn
                gecommit.
              </Text>
            </PocketCard>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
              }}>
              <Text
                style={{
                  color: p.text,
                  fontSize: 15,
                  fontWeight: '700',
                  flex: 1,
                }}>
                Wijzigingen ({status.changes.length})
              </Text>
              {status.changes.some(change => change.unstaged) ? (
                <PocketButton
                  label="Alles stagen"
                  small
                  variant="secondary"
                  disabled={gitBusy}
                  onPress={() => void stageAllGit()}
                />
              ) : null}
            </View>
            {status.changes.length === 0 ? (
              <PocketEmpty
                icon="check"
                title="Geen open wijzigingen"
                message="Alle projectbestanden komen overeen met de laatste commit."
              />
            ) : (
              status.changes.map(change => (
                <PocketCard key={change.path} style={{gap: 8, padding: 12}}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                    }}>
                    <Text
                      numberOfLines={2}
                      style={{
                        color: p.text,
                        fontSize: 13,
                        fontWeight: '700',
                        fontFamily: MONO,
                        flex: 1,
                      }}>
                      {change.path}
                    </Text>
                    <PocketBadge
                      label={gitStatusLabel(change)}
                      tone={gitTone(change)}
                    />
                  </View>
                  <View
                    style={{flexDirection: 'row', gap: 6, flexWrap: 'wrap'}}>
                    {change.staged ? (
                      <PocketBadge label="Gestaged" tone="info" />
                    ) : null}
                    {change.unstaged ? (
                      <PocketBadge label="Niet gestaged" tone="neutral" />
                    ) : null}
                  </View>
                  <View style={{flexDirection: 'row', gap: 8}}>
                    <PocketButton
                      label="Diff"
                      small
                      variant="secondary"
                      disabled={gitBusy}
                      onPress={() => void showGitDiff(change)}
                    />
                    <PocketButton
                      label={change.staged ? 'Unstage' : 'Stage'}
                      small
                      variant={change.staged ? 'secondary' : 'primary'}
                      disabled={gitBusy}
                      onPress={() => void toggleStage(change)}
                    />
                  </View>
                </PocketCard>
              ))
            )}

            <PocketCard style={{gap: 8}}>
              <Text style={{color: p.text, fontSize: 15, fontWeight: '700'}}>
                Commit ({stagedCount} gestaged)
              </Text>
              <PocketInput
                label="Beschrijving"
                value={commitMessage}
                onChangeText={setCommitMessage}
                placeholder="Bijvoorbeeld: voeg donkere modus toe"
                autoCapitalize="sentences"
                maxLength={2000}
                multiline
                minHeight={70}
              />
              <PocketButton
                label="Commit maken"
                icon="check"
                loading={gitBusy}
                disabled={stagedCount === 0 || !commitMessage.trim()}
                onPress={() => void commitGit()}
              />
              <Text
                style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
                Commits worden lokaal opgeslagen onder de auteur POCKET AI
                (pocket-ai@local). Alleen gestagede wijzigingen worden
                meegenomen.
              </Text>
            </PocketCard>

            <Text style={{color: p.text, fontSize: 15, fontWeight: '700'}}>
              Geschiedenis ({gitLog.length})
            </Text>
            {gitLog.length === 0 ? (
              <PocketEmpty
                icon="clock"
                title="Nog geen commits"
                message="Maak je eerste commit om de projectgeschiedenis te starten."
              />
            ) : (
              gitLog.map(commit => (
                <PocketCard key={commit.oid} style={{gap: 4, padding: 12}}>
                  <Text
                    style={{color: p.text, fontSize: 13.5, fontWeight: '700'}}>
                    {commit.message}
                  </Text>
                  <Text style={{color: p.textMuted, fontSize: 11.5}}>
                    {commit.oid.slice(0, 7)} · {commit.authorName} ·{' '}
                    {formatDateTime(commit.timestamp)}
                  </Text>
                </PocketCard>
              ))
            )}
          </>
        ) : null}
      </ScrollView>
    );
  };

  return (
    <PocketScreen>
      <PocketHeader
        title={project.name}
        subtitle={`${project.language || 'Project'} · bijgewerkt ${formatRelative(project.updatedAt)}`}
        onBack={() => navigation.goBack()}
        right={
          <PocketIconButton
            icon="more"
            accessibilityLabel="Projectinstellingen"
            onPress={openProjectSettings}
          />
        }
      />
      <View style={{paddingHorizontal: 16, paddingBottom: 10}}>
        <PocketSegmented
          options={[
            {value: 'files', label: 'Bestanden'},
            {value: 'agent', label: 'Agent'},
            {value: 'git', label: 'Git'},
            {value: 'checks', label: 'Checks'},
            {value: 'history', label: 'Historie'},
          ]}
          value={tab}
          onChange={value => setTab(value as TabKey)}
        />
      </View>
      {tab === 'files' ? renderFilesTab() : null}
      {tab === 'agent' ? renderAgentTab() : null}
      {tab === 'git' ? renderGitTab() : null}
      {tab === 'checks' ? renderChecksTab() : null}
      {tab === 'history' ? renderHistoryTab() : null}

      {/* New file */}
      <PocketModal
        visible={newFileOpen}
        onClose={() => setNewFileOpen(false)}
        title="Nieuw bestand"
        subtitle="Relatief pad binnen het project"
        footer={
          <PocketButton
            label="Bestand maken"
            icon="check"
            onPress={() => void createFile()}
            style={{marginBottom: 4}}
          />
        }>
        <PocketInput
          label="Pad"
          value={newFilePath}
          onChangeText={setNewFilePath}
          placeholder="src/app.js"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
        />
        <PocketInput
          label="Inhoud (optioneel)"
          value={newFileContent}
          onChangeText={setNewFileContent}
          placeholder="// Begin hier…"
          multiline
          minHeight={120}
          autoCapitalize="none"
          autoCorrect={false}
          style={{fontFamily: MONO, fontSize: 12.5}}
        />
      </PocketModal>

      {/* Checkpoint */}
      <PocketModal
        visible={checkpointOpen}
        onClose={() => setCheckpointOpen(false)}
        title="Herstelpunt maken"
        subtitle="Bewaar de huidige projectbestanden"
        footer={
          <PocketButton
            label="Herstelpunt opslaan"
            icon="check"
            loading={busyCheckpoint}
            onPress={() => void createCheckpoint()}
            style={{marginBottom: 4}}
          />
        }>
        <PocketInput
          label="Naam (optioneel)"
          value={checkpointLabel}
          onChangeText={setCheckpointLabel}
          placeholder="Bijvoorbeeld: voor refactor"
          autoFocus
          maxLength={80}
        />
      </PocketModal>

      {/* Git diff */}
      <PocketModal
        visible={Boolean(gitDiff)}
        onClose={() => setGitDiff(null)}
        title={gitDiff ? `Diff: ${gitDiff.path}` : 'Diff'}
        subtitle="Werkmap vergeleken met de laatste commit (HEAD)"
        footer={
          <PocketButton
            label="Sluiten"
            variant="secondary"
            onPress={() => setGitDiff(null)}
            style={{marginBottom: 4}}
          />
        }>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Text
            selectable
            style={{
              color: p.text,
              fontFamily: MONO,
              fontSize: 11.5,
              lineHeight: 17,
            }}>
            {gitDiff?.diff || 'Geen verschillen.'}
          </Text>
        </ScrollView>
      </PocketModal>

      {/* New Git branch */}
      <PocketModal
        visible={branchModalOpen}
        onClose={() => setBranchModalOpen(false)}
        title="Nieuwe branch"
        subtitle="De branch begint bij de huidige commit"
        footer={
          <PocketButton
            label="Branch maken"
            icon="git"
            loading={gitBusy}
            disabled={!newBranchName.trim()}
            onPress={() => void createGitBranch()}
            style={{marginBottom: 4}}
          />
        }>
        <PocketInput
          label="Branchnaam"
          value={newBranchName}
          onChangeText={setNewBranchName}
          placeholder="feature/mijn-idee"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          maxLength={100}
        />
      </PocketModal>

      {/* Project settings */}
      <PocketModal
        visible={projectSettingsOpen}
        onClose={() => setProjectSettingsOpen(false)}
        title="Projectinstellingen"
        footer={
          <View style={{gap: 8, paddingBottom: 4}}>
            <PocketButton
              label="Opslaan"
              icon="check"
              loading={savingProject}
              onPress={saveProjectSettings}
            />
            <PocketButton
              label="Project verwijderen"
              icon="trash"
              variant="danger"
              onPress={deleteProject}
            />
          </View>
        }>
        <PocketInput
          label="Naam"
          value={editName}
          onChangeText={setEditName}
          maxLength={60}
        />
        <PocketInput
          label="Omschrijving"
          value={editDescription}
          onChangeText={setEditDescription}
          multiline
          minHeight={80}
          maxLength={240}
        />
        <Text style={{color: p.textFaint, fontSize: 11.5, lineHeight: 17}}>
          Project-id: {project.id}. Alle bestanden staan lokaal in de privémap
          van de app.
        </Text>
      </PocketModal>
    </PocketScreen>
  );
});
