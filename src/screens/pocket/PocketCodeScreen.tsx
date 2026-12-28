import React from 'react';
import {Alert, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';
import {
  formatRelative,
  extractErrorMessage,
  truncate,
} from '../../utils/pocketFormat';
import {withAlpha} from '../../theme/pocket';
import {pocketStore} from '../../store/PocketStore';
import {PocketIcon} from '../../components/pocket/PocketIcon';
import {
  PocketTabBar,
  PocketScrollBody,
} from '../../components/pocket/PocketChrome';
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
  PocketSegmented,
} from '../../components/pocket/PocketUI';

export const PocketCodeScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();
  const [creating, setCreating] = React.useState(false);
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [template, setTemplate] = React.useState<
    'empty' | 'readme' | 'javascript'
  >('readme');
  const [busy, setBusy] = React.useState(false);

  const workspace = pocketStore.workspace;

  const createProject = async () => {
    if (busy) {
      return;
    }
    if (!name.trim()) {
      Alert.alert('Naam ontbreekt', 'Geef het project een naam.');
      return;
    }
    setBusy(true);
    try {
      const project = await pocketStore.createProject(
        name,
        description,
        template,
      );
      setCreating(false);
      setName('');
      setDescription('');
      setTemplate('readme');
      navigation.navigate(POCKET_ROUTES.WORKSPACE, {projectId: project.id});
    } catch (error) {
      Alert.alert('Project maken mislukt', extractErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PocketScreen>
      <PocketHeader
        title="Code"
        subtitle="Lokale projecten en coding-agent"
        right={
          <PocketButton
            label="Nieuw"
            icon="plus"
            small
            onPress={() => setCreating(true)}
          />
        }
      />
      <PocketScrollBody>
        {workspace.running && workspace.projectId ? (
          <PocketCard
            onPress={() =>
              navigation.navigate(POCKET_ROUTES.WORKSPACE, {
                projectId: workspace.projectId,
              })
            }
            style={{
              borderColor: withAlpha(p.accent, 0.45),
              backgroundColor: p.accentSofter,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              marginBottom: 12,
            }}>
            <PocketIcon name="agents" size={19} color={p.accent} />
            <View style={{flex: 1}}>
              <Text style={{color: p.text, fontSize: 14, fontWeight: '700'}}>
                Coding-agent is bezig
              </Text>
              <Text
                numberOfLines={1}
                style={{color: p.textMuted, fontSize: 12, marginTop: 2}}>
                {pocketStore.getProject(workspace.projectId)?.name ?? 'Project'}{' '}
                · tik om de taak te bekijken
              </Text>
            </View>
            <PocketIcon name="chevronRight" size={18} color={p.accent} />
          </PocketCard>
        ) : null}

        <PocketNotice
          title="Wat de coding-agent wel en niet kan"
          message="De agent leest en doorzoekt projectbestanden, stelt wijzigingen voor met diff en vraagt per bestand toestemming. Voor schrijven maakt hij eerst een herstelpunt. Er is geen terminal of shell: uitgevoerde tests en npm/node-commando's zijn niet beschikbaar. Ingebouwde controles zijn JavaScript-syntax (compile-only) en JSON-parsing."
        />

        <View style={{height: 16}} />
        {pocketStore.projects.length === 0 ? (
          <PocketEmpty
            icon="code"
            title="Nog geen projecten"
            message="Maak een leeg project, een project met README of een klein JavaScript-startproject. Alles staat lokaal in de app-map."
            actionLabel="Nieuw project"
            onAction={() => setCreating(true)}
          />
        ) : (
          <View style={{gap: 10}}>
            {pocketStore.projects.map(project => (
              <PocketCard
                key={project.id}
                onPress={() =>
                  navigation.navigate(POCKET_ROUTES.WORKSPACE, {
                    projectId: project.id,
                  })
                }
                style={{gap: 9}}>
                <View
                  style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: p.accentSofter,
                    }}>
                    <PocketIcon name="terminal" size={19} color={p.accent} />
                  </View>
                  <View style={{flex: 1}}>
                    <Text
                      numberOfLines={1}
                      style={{color: p.text, fontSize: 15, fontWeight: '700'}}>
                      {project.name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{color: p.textMuted, fontSize: 12, marginTop: 2}}>
                      {project.description || project.language} · bijgewerkt{' '}
                      {formatRelative(project.updatedAt)}
                    </Text>
                  </View>
                  <PocketIcon
                    name="chevronRight"
                    size={18}
                    color={p.textFaint}
                  />
                </View>
                {project.lastTask ? (
                  <View
                    style={{
                      padding: 9,
                      borderRadius: 10,
                      backgroundColor: p.surfaceInset,
                      flexDirection: 'row',
                      gap: 8,
                      alignItems: 'center',
                    }}>
                    <PocketIcon name="agents" size={14} color={p.textMuted} />
                    <Text
                      numberOfLines={2}
                      style={{
                        color: p.textSecondary,
                        fontSize: 12,
                        flex: 1,
                        lineHeight: 17,
                      }}>
                      Laatste taak: {truncate(project.lastTask, 120)}
                    </Text>
                  </View>
                ) : null}
                <View style={{flexDirection: 'row', gap: 6, flexWrap: 'wrap'}}>
                  <PocketBadge label={project.language || 'Tekst'} />
                  {workspace.running && workspace.projectId === project.id ? (
                    <PocketBadge label="Agent bezig" tone="accent" />
                  ) : null}
                </View>
              </PocketCard>
            ))}
          </View>
        )}

        <View style={{height: 16}} />
        <PocketButton
          label="Nieuw project"
          icon="plus"
          variant="secondary"
          onPress={() => setCreating(true)}
        />
        <Text
          style={{
            color: p.textFaint,
            fontSize: 11.5,
            lineHeight: 17,
            marginTop: 14,
          }}>
          Projecten staan in de privémap van de app
          (Documents/pocket-ai/projects). Git werkt lokaal per project, zonder
          netwerk, en er worden geen bestanden buiten deze map gelezen of
          geschreven.
        </Text>
      </PocketScrollBody>

      <PocketModal
        visible={creating}
        onClose={() => setCreating(false)}
        title="Nieuw project"
        subtitle="Lokaal in de app-opslag"
        footer={
          <PocketButton
            label="Project maken"
            icon="check"
            loading={busy}
            onPress={() => void createProject()}
            style={{marginBottom: 4}}
          />
        }>
        <PocketInput
          label="Naam"
          value={name}
          onChangeText={setName}
          placeholder="Bijvoorbeeld: mijn-app"
          autoFocus
          maxLength={60}
        />
        <PocketInput
          label="Omschrijving (optioneel)"
          value={description}
          onChangeText={setDescription}
          placeholder="Waar gaat dit project over?"
          maxLength={200}
        />
        <View style={{gap: 6}}>
          <Text
            style={{color: p.textSecondary, fontSize: 12.5, fontWeight: '600'}}>
            Startsjabloon
          </Text>
          <PocketSegmented
            options={[
              {value: 'empty', label: 'Leeg'},
              {value: 'readme', label: 'README'},
              {value: 'javascript', label: 'JavaScript'},
            ]}
            value={template}
            onChange={value =>
              setTemplate(value as 'empty' | 'readme' | 'javascript')
            }
          />
          <Text style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
            {template === 'empty'
              ? 'Een lege projectmap.'
              : template === 'readme'
                ? 'Een projectmap met README.md.'
                : 'README.md, index.js en package.json als startpunt.'}
          </Text>
        </View>
      </PocketModal>
      <PocketTabBar />
    </PocketScreen>
  );
});
