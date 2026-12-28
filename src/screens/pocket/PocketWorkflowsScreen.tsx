import React from 'react';
import {ActivityIndicator, Alert, StyleSheet, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';
import {
  extractErrorMessage,
  formatRelative,
  truncate,
} from '../../utils/pocketFormat';
import {withAlpha} from '../../theme/pocket';
import {pocketStore} from '../../store/PocketStore';
import type {
  WorkflowDefinition,
  WorkflowStepResult,
} from '../../services/pocket/types';
import {
  WORKFLOW_STEP_LABELS,
  defaultWorkflows,
} from '../../services/pocket/workflows';
import {fileExtension} from '../../services/pocket/documents';
import {PocketIcon} from '../../components/pocket/PocketIcon';
import {PocketScrollBody} from '../../components/pocket/PocketChrome';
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
  PocketScreen,
} from '../../components/pocket/PocketUI';

const STATUS_ICON: Record<
  WorkflowStepResult['status'],
  'check' | 'alert' | 'clock'
> = {
  success: 'check',
  error: 'alert',
  skipped: 'clock',
};

export const PocketWorkflowsScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();

  const [runTarget, setRunTarget] = React.useState<WorkflowDefinition | null>(
    null,
  );
  const [inputText, setInputText] = React.useState('');
  const [documentId, setDocumentId] = React.useState<string | undefined>(
    undefined,
  );
  const [projectId, setProjectId] = React.useState<string | undefined>(
    undefined,
  );
  const [localRunning, setLocalRunning] = React.useState(false);
  const [runError, setRunError] = React.useState<string | null>(null);

  const needsInput =
    runTarget?.steps.some(step => step.kind === 'input') ?? false;
  const needsTranscribe =
    runTarget?.steps.some(
      step => step.kind === 'transcribe' && !step.targetId,
    ) ?? false;
  const needsDocument =
    runTarget?.steps.some(step => step.kind === 'document' && !step.targetId) ??
    false;
  const needsProject =
    runTarget?.steps.some(step => step.kind === 'project' && !step.targetId) ??
    false;
  const running =
    localRunning ||
    (Boolean(runTarget) && pocketStore.workflowRunningId === runTarget?.id);
  const liveSteps = pocketStore.workflowRunStepResults;
  const finishedRun =
    pocketStore.workflowRun &&
    runTarget &&
    pocketStore.workflowRun.workflowId === runTarget.id
      ? pocketStore.workflowRun
      : null;
  const savedOutput = Boolean(
    finishedRun?.steps.some(
      step => step.kind === 'save' && step.status === 'success',
    ),
  );

  const openRun = (workflow: WorkflowDefinition) => {
    pocketStore.resetWorkflowRun();
    setRunTarget(workflow);
    setInputText('');
    setRunError(null);
    const hasTranscribe = workflow.steps.some(
      step => step.kind === 'transcribe',
    );
    const docs = pocketStore.documents;
    const preferred = hasTranscribe
      ? docs.find(
          doc => doc.kind === 'audio' && fileExtension(doc.name) === 'wav',
        )
      : (docs.find(doc => doc.text.trim().length > 0) ?? docs[0]);
    setDocumentId(preferred?.id);
    setProjectId(pocketStore.projects[0]?.id);
  };

  const startRun = async () => {
    if (!runTarget || running) {
      return;
    }
    if (needsInput && !inputText.trim()) {
      Alert.alert(
        'Invoer ontbreekt',
        'Vul de invoertekst in voor deze workflow.',
      );
      return;
    }
    if ((needsDocument || needsTranscribe) && !documentId) {
      Alert.alert(
        'Document ontbreekt',
        'Kies een document of importeer eerst een bestand.',
      );
      return;
    }
    if (needsProject && !projectId) {
      Alert.alert(
        'Project ontbreekt',
        'Kies een project of maak er eerst een in Code.',
      );
      return;
    }
    setRunError(null);
    setLocalRunning(true);
    try {
      await pocketStore.runWorkflowById(runTarget.id, {
        text: inputText,
        documentId,
        projectId,
      });
    } catch (error) {
      setRunError(extractErrorMessage(error));
    } finally {
      setLocalRunning(false);
    }
  };

  const confirmDelete = (workflow: WorkflowDefinition) => {
    Alert.alert(
      'Workflow verwijderen?',
      `"${workflow.name}" wordt verwijderd.`,
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Verwijderen',
          style: 'destructive',
          onPress: () => pocketStore.deleteWorkflow(workflow.id),
        },
      ],
    );
  };

  const restoreDefaults = () => {
    Alert.alert(
      'Standaardworkflows herstellen?',
      'Ontbrekende ingebouwde voorbeeldworkflows worden opnieuw toegevoegd. Bestaande workflows blijven staan.',
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Herstellen',
          onPress: async () => {
            const existingNames = new Set(
              pocketStore.workflows.map(item => item.name),
            );
            for (const template of defaultWorkflows()) {
              if (!existingNames.has(template.name)) {
                await pocketStore.saveWorkflow({
                  name: template.name,
                  description: template.description,
                  steps: template.steps,
                });
              }
            }
          },
        },
      ],
    );
  };

  const docsForPicker = pocketStore.documents.filter(doc =>
    needsTranscribe
      ? doc.kind === 'audio' && fileExtension(doc.name) === 'wav'
      : true,
  );

  return (
    <PocketScreen>
      <PocketHeader
        title="Workflows"
        subtitle="Lokale stappen achter elkaar"
        onBack={() => navigation.goBack()}
        right={
          <PocketButton
            label="Nieuw"
            icon="plus"
            small
            onPress={() => navigation.navigate(POCKET_ROUTES.WORKFLOW_EDIT)}
          />
        }
      />
      <PocketScrollBody>
        <PocketNotice
          title="Zo werken workflows"
          message="Een workflow voert stappen op volgorde uit: invoer, document, transcriptie, projectcontext, AI-prompt, agent of research en opslaan. Elke stap gebruikt alleen lokale bestanden en het lokale model; agent-goedkeuringen en MCP-verzoeken blijven zichtbaar. Resultaten worden opgeslagen in Document Center."
        />
        <View style={{height: 14}} />

        {pocketStore.workflows.length === 0 ? (
          <PocketEmpty
            icon="workflows"
            title="Nog geen workflows"
            message="Bouw een workflow uit stappen of herstel de ingebouwde voorbeelden."
            actionLabel="Nieuwe workflow"
            onAction={() => navigation.navigate(POCKET_ROUTES.WORKFLOW_EDIT)}
          />
        ) : (
          <View style={{gap: 10}}>
            {pocketStore.workflows.map(workflow => {
              const isRunning = pocketStore.workflowRunningId === workflow.id;
              return (
                <PocketCard key={workflow.id} style={{gap: 9}}>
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
                        backgroundColor: p.accentSofter,
                      }}>
                      <PocketIcon name="workflows" size={19} color={p.accent} />
                    </View>
                    <View style={{flex: 1}}>
                      <Text
                        style={{
                          color: p.text,
                          fontSize: 14.5,
                          fontWeight: '700',
                        }}>
                        {workflow.name}
                      </Text>
                      <Text
                        style={{
                          color: p.textMuted,
                          fontSize: 12,
                          marginTop: 2,
                        }}>
                        {workflow.steps.length} stappen
                        {workflow.lastRunAt
                          ? ` · laatst ${formatRelative(workflow.lastRunAt)}`
                          : ''}
                      </Text>
                    </View>
                    {isRunning ? (
                      <ActivityIndicator size="small" color={p.accent} />
                    ) : null}
                  </View>
                  {workflow.description ? (
                    <Text
                      style={{
                        color: p.textSecondary,
                        fontSize: 12.5,
                        lineHeight: 18,
                      }}>
                      {workflow.description}
                    </Text>
                  ) : null}
                  <View
                    style={{flexDirection: 'row', flexWrap: 'wrap', gap: 5}}>
                    {workflow.steps.map((step, index) => (
                      <PocketBadge
                        key={step.id}
                        label={`${index + 1}. ${WORKFLOW_STEP_LABELS[step.kind]}`}
                      />
                    ))}
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      gap: 6,
                      alignItems: 'center',
                    }}>
                    {workflow.builtIn ? (
                      <PocketBadge label="Ingebouwd" tone="info" />
                    ) : (
                      <PocketBadge label="Eigen workflow" tone="accent" />
                    )}
                    {workflow.lastRunStatus ? (
                      <PocketBadge
                        label={
                          workflow.lastRunStatus === 'success'
                            ? 'Laatste run geslaagd'
                            : 'Laatste run mislukt'
                        }
                        tone={
                          workflow.lastRunStatus === 'success'
                            ? 'success'
                            : 'danger'
                        }
                      />
                    ) : null}
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      gap: 8,
                      alignItems: 'center',
                    }}>
                    <PocketButton
                      label="Uitvoeren"
                      icon="play"
                      small
                      onPress={() => openRun(workflow)}
                      style={{flex: 1}}
                    />
                    <PocketIconButton
                      icon="edit"
                      accessibilityLabel="Workflow bewerken"
                      size={36}
                      onPress={() =>
                        navigation.navigate(POCKET_ROUTES.WORKFLOW_EDIT, {
                          workflowId: workflow.id,
                        })
                      }
                    />
                    <PocketIconButton
                      icon="copy"
                      accessibilityLabel="Workflow dupliceren"
                      size={36}
                      onPress={() => pocketStore.duplicateWorkflow(workflow.id)}
                    />
                    <PocketIconButton
                      icon="trash"
                      accessibilityLabel="Workflow verwijderen"
                      tone="danger"
                      size={36}
                      onPress={() => confirmDelete(workflow)}
                    />
                  </View>
                </PocketCard>
              );
            })}
          </View>
        )}

        <View style={{height: 14}} />
        <View style={{flexDirection: 'row', gap: 8}}>
          <PocketButton
            label="Nieuwe workflow"
            icon="plus"
            variant="secondary"
            onPress={() => navigation.navigate(POCKET_ROUTES.WORKFLOW_EDIT)}
            style={{flex: 1}}
          />
          <PocketButton
            label="Voorbeelden herstellen"
            icon="refresh"
            variant="ghost"
            small
            onPress={restoreDefaults}
          />
        </View>
      </PocketScrollBody>

      <PocketModal
        visible={Boolean(runTarget)}
        onClose={() => {
          if (!running) {
            setRunTarget(null);
          }
        }}
        title={runTarget?.name ?? 'Workflow'}
        subtitle={runTarget?.description || 'Lokale uitvoering'}
        footer={
          runTarget ? (
            finishedRun ? (
              <View style={{flexDirection: 'row', gap: 8, paddingBottom: 4}}>
                {savedOutput && finishedRun.status === 'success' ? (
                  <PocketButton
                    label="Naar Document Center"
                    icon="files"
                    onPress={() => {
                      setRunTarget(null);
                      navigation.navigate(POCKET_ROUTES.FILES);
                    }}
                    style={{flex: 1}}
                  />
                ) : null}
                <PocketButton
                  label="Sluiten"
                  variant="secondary"
                  onPress={() => setRunTarget(null)}
                  style={{flex: 1}}
                />
              </View>
            ) : running ? (
              <PocketButton
                label="Workflow stoppen"
                icon="stop"
                variant="danger"
                onPress={() => pocketStore.stopWorkflow()}
                style={{marginBottom: 4}}
              />
            ) : (
              <PocketButton
                label="Workflow uitvoeren"
                icon="play"
                loading={localRunning}
                onPress={() => void startRun()}
                style={{marginBottom: 4}}
              />
            )
          ) : undefined
        }>
        {runTarget ? (
          <View style={{gap: 11}}>
            {!finishedRun && !running ? (
              <>
                {!pocketStore.isLocalModelReady &&
                runTarget.steps.some(step =>
                  ['prompt', 'agent', 'research'].includes(step.kind),
                ) ? (
                  <PocketNotice
                    tone="warning"
                    title="Geen lokaal model geladen"
                    message="Deze workflow gebruikt AI-stappen. Laad eerst een lokaal model in Model Center."
                  />
                ) : null}
                {needsInput ? (
                  <PocketInput
                    label="Invoer"
                    value={inputText}
                    onChangeText={setInputText}
                    placeholder="Vraag of opdracht voor deze workflow"
                    multiline
                    minHeight={84}
                  />
                ) : null}
                {needsDocument || needsTranscribe ? (
                  <View style={{gap: 6}}>
                    <Text
                      style={{
                        color: p.textSecondary,
                        fontSize: 12.5,
                        fontWeight: '600',
                      }}>
                      {needsTranscribe ? 'WAV-audiobestand' : 'Document'}
                    </Text>
                    {docsForPicker.length === 0 ? (
                      <PocketNotice
                        tone="warning"
                        message={
                          needsTranscribe
                            ? 'Geen WAV-bestand gevonden. Importeer WAV-audio in Document Center of Voice Studio.'
                            : 'Geen documenten gevonden. Importeer eerst een bestand in Document Center.'
                        }
                      />
                    ) : (
                      <View
                        style={{
                          flexDirection: 'row',
                          flexWrap: 'wrap',
                          gap: 7,
                        }}>
                        {docsForPicker.slice(0, 16).map(doc => (
                          <PocketChip
                            key={doc.id}
                            label={truncate(doc.name, 30)}
                            selected={documentId === doc.id}
                            onPress={() => setDocumentId(doc.id)}
                          />
                        ))}
                      </View>
                    )}
                  </View>
                ) : null}
                {needsProject ? (
                  <View style={{gap: 6}}>
                    <Text
                      style={{
                        color: p.textSecondary,
                        fontSize: 12.5,
                        fontWeight: '600',
                      }}>
                      Project
                    </Text>
                    {pocketStore.projects.length === 0 ? (
                      <PocketNotice
                        tone="warning"
                        message="Geen projecten. Maak eerst een project in Code."
                      />
                    ) : (
                      <View
                        style={{
                          flexDirection: 'row',
                          flexWrap: 'wrap',
                          gap: 7,
                        }}>
                        {pocketStore.projects.slice(0, 12).map(project => (
                          <PocketChip
                            key={project.id}
                            label={truncate(project.name, 28)}
                            selected={projectId === project.id}
                            onPress={() => setProjectId(project.id)}
                          />
                        ))}
                      </View>
                    )}
                  </View>
                ) : null}
                <Text
                  style={{color: p.textMuted, fontSize: 12, lineHeight: 18}}>
                  Stappen:{' '}
                  {runTarget.steps
                    .map(step => step.title || WORKFLOW_STEP_LABELS[step.kind])
                    .join(' → ')}
                </Text>
              </>
            ) : null}

            {runError ? (
              <PocketNotice
                tone="danger"
                title="Workflowfout"
                message={runError}
              />
            ) : null}

            {(running || finishedRun) && liveSteps.length > 0 ? (
              <View style={{gap: 8}}>
                {liveSteps.map(stepResult => (
                  <View
                    key={stepResult.stepId}
                    style={{
                      padding: 11,
                      borderRadius: 12,
                      backgroundColor:
                        stepResult.status === 'error'
                          ? p.dangerSoft
                          : stepResult.status === 'success'
                            ? p.surfaceInset
                            : p.surface,
                      borderWidth: StyleSheet.hairlineWidth,
                      borderColor:
                        stepResult.status === 'error'
                          ? withAlpha(p.danger, 0.4)
                          : p.border,
                      gap: 5,
                    }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 7,
                      }}>
                      <PocketIcon
                        name={STATUS_ICON[stepResult.status]}
                        size={15}
                        color={
                          stepResult.status === 'error'
                            ? p.danger
                            : stepResult.status === 'success'
                              ? p.success
                              : p.textMuted
                        }
                      />
                      <Text
                        style={{
                          color: p.text,
                          fontSize: 13,
                          fontWeight: '700',
                          flex: 1,
                        }}>
                        {stepResult.title ||
                          WORKFLOW_STEP_LABELS[stepResult.kind]}
                      </Text>
                      <PocketBadge
                        label={
                          stepResult.status === 'success'
                            ? 'Klaar'
                            : stepResult.status === 'error'
                              ? 'Fout'
                              : 'Overgeslagen'
                        }
                        tone={
                          stepResult.status === 'success'
                            ? 'success'
                            : stepResult.status === 'error'
                              ? 'danger'
                              : 'neutral'
                        }
                      />
                    </View>
                    {stepResult.error ? (
                      <Text
                        style={{color: p.danger, fontSize: 12, lineHeight: 17}}>
                        {stepResult.error}
                      </Text>
                    ) : (
                      <Text
                        style={{
                          color: p.textSecondary,
                          fontSize: 12,
                          lineHeight: 17,
                        }}>
                        {truncate(stepResult.output, 420)}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            ) : null}

            {running ? (
              <View
                style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                <ActivityIndicator size="small" color={p.accent} />
                <Text style={{color: p.textMuted, fontSize: 12.5}}>
                  Workflow wordt lokaal uitgevoerd…
                </Text>
              </View>
            ) : null}

            {finishedRun ? (
              <PocketNotice
                tone={finishedRun.status === 'success' ? 'success' : 'danger'}
                icon={finishedRun.status === 'success' ? 'check' : 'alert'}
                title={
                  finishedRun.status === 'success'
                    ? 'Workflow afgerond'
                    : 'Workflow gestopt met een fout'
                }
                message={
                  finishedRun.status === 'success'
                    ? `Duur: ${((finishedRun.finishedAt - finishedRun.startedAt) / 1000).toFixed(1)} s. ${
                        savedOutput
                          ? 'Resultaten zijn opgeslagen in Document Center.'
                          : 'Bekijk de stapresultaten hierboven.'
                      }`
                    : 'Bekijk de fout bij de betreffende stap. Volgende stappen zijn overgeslagen en er is niets verborgen uitgevoerd.'
                }
              />
            ) : null}
          </View>
        ) : null}
      </PocketModal>
    </PocketScreen>
  );
});
