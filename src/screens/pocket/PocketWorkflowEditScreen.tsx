import React from 'react';
import {Alert, ScrollView, Text, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';
import {extractErrorMessage, truncate} from '../../utils/pocketFormat';
import {pocketStore} from '../../store/PocketStore';
import type {
  WorkflowCondition,
  WorkflowStep,
  WorkflowStepKind,
} from '../../services/pocket/types';
import {
  WORKFLOW_CONDITION_LABELS,
  WORKFLOW_STEP_HINTS,
  WORKFLOW_STEP_LABELS,
  newWorkflowStep,
  validateWorkflow,
} from '../../services/pocket/workflows';
import {
  PocketBadge,
  PocketButton,
  PocketCard,
  PocketChip,
  PocketHeader,
  PocketIconButton,
  PocketInput,
  PocketNotice,
  PocketScreen,
} from '../../components/pocket/PocketUI';

const STEP_KINDS: WorkflowStepKind[] = [
  'input',
  'document',
  'transcribe',
  'project',
  'prompt',
  'agent',
  'research',
  'condition',
  'save',
];

const CONDITION_OPERATORS: WorkflowCondition['operator'][] = [
  'contains',
  'not_contains',
  'equals',
  'not_equals',
  'empty',
  'not_empty',
];

export const PocketWorkflowEditScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const routeWorkflowId: string | undefined = route.params?.workflowId;
  const existing = routeWorkflowId
    ? pocketStore.workflows.find(workflow => workflow.id === routeWorkflowId)
    : undefined;

  const [workflowId, setWorkflowId] = React.useState<string | undefined>(
    existing?.id,
  );
  const [name, setName] = React.useState(existing?.name ?? '');
  const [description, setDescription] = React.useState(
    existing?.description ?? '',
  );
  const [steps, setSteps] = React.useState<WorkflowStep[]>(
    existing ? existing.steps.map(step => ({...step})) : [],
  );
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const updateStep = (id: string, updates: Partial<WorkflowStep>) => {
    setSteps(prev =>
      prev.map(step => (step.id === id ? {...step, ...updates} : step)),
    );
  };

  const updateCondition = (
    step: WorkflowStep,
    patch: Partial<WorkflowCondition>,
  ) => {
    updateStep(step.id, {
      condition: {
        operator: step.condition?.operator ?? 'contains',
        value: step.condition?.value ?? '',
        stopOnFalse: step.condition?.stopOnFalse ?? true,
        ...patch,
      },
    });
  };

  const addStep = (kind: WorkflowStepKind) => {
    setSteps(prev => [...prev, newWorkflowStep(kind, prev.length + 1)]);
  };

  const removeStep = (id: string) => {
    setSteps(prev => prev.filter(step => step.id !== id));
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    setSteps(prev => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) {
        return prev;
      }
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const save = async (): Promise<string | null> => {
    if (saving) {
      return workflowId ?? null;
    }
    setError(null);
    const draft = {
      id: workflowId ?? 'draft',
      name: name.trim(),
      description: description.trim(),
      steps,
      builtIn: false,
      createdAt: 0,
      updatedAt: 0,
    };
    const errors = validateWorkflow(draft);
    if (errors.length > 0) {
      setError(errors.join(' '));
      return null;
    }
    setSaving(true);
    try {
      const saved = await pocketStore.saveWorkflow({
        id: workflowId,
        name: name.trim(),
        description: description.trim(),
        steps,
      });
      setWorkflowId(saved.id);
      return saved.id;
    } catch (err) {
      setError(extractErrorMessage(err));
      return null;
    } finally {
      setSaving(false);
    }
  };

  const saveAndClose = async () => {
    const id = await save();
    if (id) {
      navigation.goBack();
    }
  };

  const duplicate = async () => {
    const id = (await save()) ?? workflowId;
    if (!id) {
      return;
    }
    const copy = pocketStore.duplicateWorkflow(id);
    if (copy) {
      navigation.replace(POCKET_ROUTES.WORKFLOW_EDIT, {workflowId: copy.id});
    }
  };

  const deleteWorkflow = () => {
    if (!workflowId) {
      return;
    }
    Alert.alert(
      'Workflow verwijderen?',
      'De workflow wordt verwijderd. Documenten die eerdere runs hebben opgeslagen blijven staan.',
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Verwijderen',
          style: 'destructive',
          onPress: () => {
            pocketStore.deleteWorkflow(workflowId);
            navigation.goBack();
          },
        },
      ],
    );
  };

  const renderStepConfig = (step: WorkflowStep, _index: number) => {
    switch (step.kind) {
      case 'input':
        return (
          <Text style={{color: p.textMuted, fontSize: 12, lineHeight: 18}}>
            Bij het uitvoeren vraagt de workflow om vrije invoertekst. Gebruik{' '}
            {'{{input}}'} in latere stappen om deze tekst in te voegen.
          </Text>
        );
      case 'document':
        return (
          <View style={{gap: 6}}>
            <Text
              style={{color: p.textSecondary, fontSize: 12, fontWeight: '600'}}>
              Document
            </Text>
            <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
              <PocketChip
                label="Bij uitvoering kiezen"
                selected={!step.targetId}
                onPress={() => updateStep(step.id, {targetId: undefined})}
              />
              {pocketStore.documents.map(doc => (
                <PocketChip
                  key={doc.id}
                  label={truncate(doc.name, 26)}
                  selected={step.targetId === doc.id}
                  onPress={() => updateStep(step.id, {targetId: doc.id})}
                />
              ))}
            </View>
            <Text style={{color: p.textFaint, fontSize: 11.5, lineHeight: 16}}>
              Maak je een document vast, dan kan de gebruiker bij uitvoeren geen
              ander bestand kiezen. Tekst uit dit document is beschikbaar als{' '}
              {'{{document}}'} en {'{{previous}}'}.
            </Text>
          </View>
        );
      case 'transcribe':
        return (
          <Text style={{color: p.textMuted, fontSize: 12, lineHeight: 18}}>
            Zet het gekozen WAV-document lokaal om met Whisper. De transcriptie
            wordt de vorige uitvoer voor de volgende stap. Zorg dat er een
            Whisper-model is gedownload in Voice Studio.
          </Text>
        );
      case 'project':
        return (
          <Text style={{color: p.textMuted, fontSize: 12, lineHeight: 18}}>
            Leest de bestanden van het bij uitvoering gekozen project als
            context (beperkt aantal tekstbestanden). Beschikbaar als{' '}
            {'{{document}}'} en {'{{previous}}'}.
          </Text>
        );
      case 'prompt':
        return (
          <PocketInput
            label="Prompt"
            value={step.config}
            onChangeText={config => updateStep(step.id, {config})}
            placeholder="Verwerk {{previous}}…"
            multiline
            minHeight={110}
            hint="Sjablonen: {{input}} (invoertekst), {{previous}} (vorige stap), {{document}} (documenttekst)."
          />
        );
      case 'research':
        return (
          <View style={{gap: 8}}>
            <PocketInput
              label="Onderzoeksvraag"
              value={step.config}
              onChangeText={config => updateStep(step.id, {config})}
              placeholder="{{input}}"
              multiline
              minHeight={70}
              hint="Research gebruikt de documenten uit je Document Center en toont echte bronfragmenten."
            />
            <Text style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
              Beschikbare documenten: {pocketStore.documents.length}. Zonder
              tekst in documenten wordt het antwoord gelabeld als modelkennis.
            </Text>
          </View>
        );
      case 'condition': {
        const condition: WorkflowCondition = step.condition ?? {
          operator: 'contains',
          value: '',
          stopOnFalse: true,
        };
        const needsValue = !['empty', 'not_empty'].includes(condition.operator);
        return (
          <View style={{gap: 8}}>
            <Text
              style={{color: p.textSecondary, fontSize: 12, fontWeight: '600'}}>
              Controleer de laatste uitvoer (of document-/invoertekst)
            </Text>
            <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
              {CONDITION_OPERATORS.map(operator => (
                <PocketChip
                  key={operator}
                  label={WORKFLOW_CONDITION_LABELS[operator]}
                  selected={condition.operator === operator}
                  onPress={() => updateCondition(step, {operator})}
                />
              ))}
            </View>
            {needsValue ? (
              <PocketInput
                label="Vergelijkingswaarde"
                value={condition.value ?? ''}
                onChangeText={value => updateCondition(step, {value})}
                placeholder="Bijvoorbeeld: vertrouwelijk"
                hint="Bevat/en-is-gelijk zijn niet hoofdlettergevoelig."
              />
            ) : null}
            <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
              <PocketChip
                label="Stop workflow bij onwaar"
                selected={condition.stopOnFalse !== false}
                onPress={() => updateCondition(step, {stopOnFalse: true})}
              />
              <PocketChip
                label="Ga door bij onwaar"
                selected={condition.stopOnFalse === false}
                onPress={() => updateCondition(step, {stopOnFalse: false})}
              />
            </View>
            <Text style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
              Bij "Stop workflow" worden alle volgende stappen overgeslagen. Bij
              "Ga door" blijft de vorige uitvoer behouden en gaan de volgende
              stappen gewoon verder.
            </Text>
          </View>
        );
      }
      case 'agent':
        return (
          <View style={{gap: 8}}>
            <Text
              style={{color: p.textSecondary, fontSize: 12, fontWeight: '600'}}>
              Agent
            </Text>
            <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
              {pocketStore.agents.map(agent => (
                <PocketChip
                  key={agent.id}
                  label={agent.name}
                  selected={step.targetId === agent.id}
                  onPress={() => updateStep(step.id, {targetId: agent.id})}
                />
              ))}
            </View>
            <PocketInput
              label="Taakomschrijving"
              value={step.config}
              onChangeText={config => updateStep(step.id, {config})}
              placeholder="{{input}}\n\n{{previous}}"
              multiline
              minHeight={84}
              hint="De agent gebruikt de tools en het model die in Agent Studio zijn ingesteld. Schrijfacties en MCP-aanroepen vragen toestemming."
            />
          </View>
        );
      case 'save':
        return (
          <PocketInput
            label="Bestandsnaam (zonder .md)"
            value={step.config}
            onChangeText={config => updateStep(step.id, {config})}
            placeholder="Workflow resultaat"
            hint="De vorige uitvoer wordt lokaal opgeslagen als Markdown in Document Center."
          />
        );
      default:
        return null;
    }
  };

  return (
    <PocketScreen>
      <PocketHeader
        title={workflowId ? 'Workflow bewerken' : 'Nieuwe workflow'}
        subtitle={
          existing?.builtIn
            ? 'Ingebouwde workflow · wijzigingen worden lokaal bewaard'
            : `${steps.length} stappen`
        }
        onBack={() => navigation.goBack()}
        right={
          <PocketButton
            label="Opslaan"
            icon="check"
            small
            loading={saving}
            onPress={() => void saveAndClose()}
          />
        }
      />
      <ScrollView
        style={{flex: 1}}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 40,
          gap: 12,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {error ? (
          <PocketNotice
            tone="danger"
            title="Controleer de workflow"
            message={error}
          />
        ) : null}
        <PocketCard style={{gap: 10}}>
          <PocketInput
            label="Naam"
            value={name}
            onChangeText={setName}
            placeholder="Bijvoorbeeld: Notulen samenvatten"
            maxLength={70}
          />
          <PocketInput
            label="Omschrijving"
            value={description}
            onChangeText={setDescription}
            placeholder="Wat doet deze workflow?"
            multiline
            minHeight={70}
            maxLength={220}
          />
        </PocketCard>

        <Text style={{color: p.text, fontSize: 15, fontWeight: '700'}}>
          Stappen ({steps.length})
        </Text>
        {steps.length === 0 ? (
          <PocketCard>
            <Text
              style={{color: p.textSecondary, fontSize: 13, lineHeight: 19}}>
              Nog geen stappen. Voeg hieronder stappen toe; ze worden van boven
              naar beneden uitgevoerd. De uitvoer van elke stap is beschikbaar
              als {'{{previous}}'} voor de volgende.
            </Text>
          </PocketCard>
        ) : (
          steps.map((step, index) => (
            <PocketCard key={step.id} style={{gap: 10}}>
              <View
                style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 9,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: p.accentSoft,
                  }}>
                  <Text
                    style={{color: p.accent, fontSize: 12, fontWeight: '800'}}>
                    {index + 1}
                  </Text>
                </View>
                <PocketBadge
                  label={WORKFLOW_STEP_LABELS[step.kind]}
                  tone="accent"
                />
                <View style={{flex: 1}} />
                <PocketIconButton
                  icon="chevronLeft"
                  accessibilityLabel="Stap omhoog"
                  size={30}
                  disabled={index === 0}
                  onPress={() => moveStep(index, -1)}
                />
                <PocketIconButton
                  icon="chevronRight"
                  accessibilityLabel="Stap omlaag"
                  size={30}
                  disabled={index === steps.length - 1}
                  onPress={() => moveStep(index, 1)}
                />
                <PocketIconButton
                  icon="trash"
                  accessibilityLabel="Stap verwijderen"
                  tone="danger"
                  size={30}
                  onPress={() => removeStep(step.id)}
                />
              </View>
              <PocketInput
                label="Titel"
                value={step.title}
                onChangeText={title => updateStep(step.id, {title})}
                placeholder={WORKFLOW_STEP_LABELS[step.kind]}
                maxLength={70}
              />
              <Text
                style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
                {WORKFLOW_STEP_HINTS[step.kind]}
              </Text>
              {renderStepConfig(step, index)}
            </PocketCard>
          ))
        )}

        <Text
          style={{
            color: p.text,
            fontSize: 14,
            fontWeight: '700',
            marginTop: 6,
          }}>
          Stap toevoegen
        </Text>
        <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 7}}>
          {STEP_KINDS.map(kind => (
            <PocketChip
              key={kind}
              label={`+ ${WORKFLOW_STEP_LABELS[kind]}`}
              icon={undefined}
              onPress={() => addStep(kind)}
            />
          ))}
        </View>
        <Text style={{color: p.textFaint, fontSize: 11.5, lineHeight: 17}}>
          Beschikbare sjablonen in prompt- en taakvelden: {'{{input}}'},{' '}
          {'{{previous}}'}, {'{{document}}'}. Sjablonen worden letterlijk
          ingevuld; er wordt geen code uitgevoerd.
        </Text>

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
            marginTop: 8,
          }}>
          <PocketButton
            label="Opslaan"
            icon="check"
            loading={saving}
            onPress={() => void saveAndClose()}
            style={{flexGrow: 1}}
          />
          {workflowId ? (
            <PocketButton
              label="Dupliceren"
              icon="copy"
              variant="secondary"
              onPress={() => void duplicate()}
            />
          ) : null}
          {workflowId ? (
            <PocketButton
              label="Verwijderen"
              icon="trash"
              variant="danger"
              onPress={deleteWorkflow}
            />
          ) : null}
        </View>
        <View style={{height: 8}} />
        <PocketNotice
          icon="info"
          message="Een workflow wordt alleen uitgevoerd wanneer jij op Uitvoeren tikt. Er zijn geen triggers op de achtergrond en er worden geen stappen verborgen uitgevoerd."
        />
      </ScrollView>
    </PocketScreen>
  );
});
