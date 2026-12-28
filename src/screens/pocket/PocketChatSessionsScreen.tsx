import React from 'react';
import {Alert, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';

import {ROUTES} from '../../utils/navigationConstants';
import {formatDateTime, extractErrorMessage} from '../../utils/pocketFormat';
import {chatSessionStore} from '../../store';
import {pocketStore} from '../../store/PocketStore';
import {
  exportAllChatSessions,
  exportChatSession,
} from '../../utils/exportUtils';
import {PocketScrollBody} from '../../components/pocket/PocketChrome';
import {
  PocketButton,
  PocketEmpty,
  PocketHeader,
  PocketIconButton,
  PocketInput,
  PocketListRow,
  PocketModal,
  PocketNotice,
  PocketScreen,
  PocketSearchInput,
} from '../../components/pocket/PocketUI';

export const PocketChatSessionsScreen: React.FC = observer(() => {
  const navigation = useNavigation<any>();
  const [query, setQuery] = React.useState('');
  const [renaming, setRenaming] = React.useState<{
    id: string;
    title: string;
  } | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const needle = query.trim().toLowerCase();
  const sessions = chatSessionStore.sessions.filter(session =>
    !needle ? true : (session.title || '').toLowerCase().includes(needle),
  );

  const openSession = async (id: string) => {
    try {
      await chatSessionStore.setActiveSession(id);
      navigation.navigate(ROUTES.CHAT);
    } catch (error) {
      Alert.alert('Gesprek openen mislukt', extractErrorMessage(error));
    }
  };

  const startNew = async () => {
    try {
      chatSessionStore.resetActiveSession();
      await pocketStore.useChatMode(pocketStore.preferences.defaultMode);
      navigation.navigate(ROUTES.CHAT);
    } catch (error) {
      Alert.alert('Nieuw gesprek mislukt', extractErrorMessage(error));
    }
  };

  const confirmDelete = (id: string, title: string) => {
    Alert.alert(
      'Gesprek verwijderen?',
      `"${title || 'Nieuw gesprek'}" wordt definitief van dit toestel verwijderd.`,
      [
        {text: 'Annuleren', style: 'cancel'},
        {
          text: 'Verwijderen',
          style: 'destructive',
          onPress: async () => {
            try {
              await chatSessionStore.deleteSession(id);
            } catch (error) {
              Alert.alert('Verwijderen mislukt', extractErrorMessage(error));
            }
          },
        },
      ],
    );
  };

  const saveRename = async () => {
    if (!renaming) {
      return;
    }
    const title = renaming.title.trim();
    if (!title) {
      return;
    }
    await chatSessionStore.updateSessionTitleBySessionId(renaming.id, title);
    setRenaming(null);
  };

  const exportOne = async (id: string) => {
    setBusyId(id);
    try {
      await exportChatSession(id);
    } catch (error) {
      Alert.alert('Exporteren mislukt', extractErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PocketScreen>
      <PocketHeader
        title="Gesprekken"
        subtitle={`${chatSessionStore.sessions.length} lokaal bewaard`}
        onBack={() => navigation.goBack()}
        right={
          <PocketIconButton
            icon="plus"
            accessibilityLabel="Nieuw gesprek"
            tone="accent"
            onPress={() => void startNew()}
          />
        }
      />
      <PocketScrollBody>
        <PocketButton
          label="Nieuw gesprek"
          icon="plus"
          onPress={() => void startNew()}
        />
        <View style={{height: 12}} />
        <PocketSearchInput
          value={query}
          onChangeText={setQuery}
          placeholder="Zoek op titel…"
        />
        <View style={{height: 12}} />
        {chatSessionStore.sessions.length > 0 ? (
          <PocketButton
            label="Alle gesprekken exporteren"
            icon="download"
            variant="secondary"
            small
            onPress={() => {
              void exportAllChatSessions().catch(error =>
                Alert.alert('Exporteren mislukt', extractErrorMessage(error)),
              );
            }}
          />
        ) : null}
        <View style={{height: 14}} />

        {sessions.length === 0 ? (
          <PocketEmpty
            icon="chat"
            title={needle ? 'Geen gesprekken gevonden' : 'Nog geen gesprekken'}
            message={
              needle
                ? 'Probeer een andere zoekterm. Alleen gesprekstitels worden doorzocht.'
                : 'Gesprekken worden lokaal in de app-database bewaard. Start een nieuw gesprek om te beginnen.'
            }
            actionLabel={needle ? undefined : 'Nieuw gesprek'}
            onAction={startNew}
          />
        ) : (
          <View style={{gap: 8}}>
            {sessions.map(session => (
              <PocketListRow
                key={session.id}
                icon="message"
                title={session.title || 'Nieuw gesprek'}
                subtitle={`${formatDateTime(new Date(session.date).getTime())} · ${
                  session.messages?.length ?? 0
                } berichten`}
                onPress={() => void openSession(session.id)}
                right={
                  <View style={{flexDirection: 'row', gap: 6}}>
                    <PocketIconButton
                      icon="edit"
                      accessibilityLabel="Gesprek hernoemen"
                      size={32}
                      disabled={busyId === session.id}
                      onPress={() =>
                        setRenaming({
                          id: session.id,
                          title: session.title || '',
                        })
                      }
                    />
                    <PocketIconButton
                      icon="download"
                      accessibilityLabel="Gesprek exporteren"
                      size={32}
                      disabled={busyId === session.id}
                      onPress={() => void exportOne(session.id)}
                    />
                    <PocketIconButton
                      icon="trash"
                      accessibilityLabel="Gesprek verwijderen"
                      size={32}
                      tone="danger"
                      disabled={busyId === session.id}
                      onPress={() => confirmDelete(session.id, session.title)}
                    />
                  </View>
                }
              />
            ))}
          </View>
        )}

        <View style={{height: 18}} />
        <PocketNotice
          icon="info"
          message="Alleen gesprekstitels worden lokaal doorzocht. De volledige berichten blijven in de bestaande chatdatabase op dit toestel. Exporteren opent het deelmenu van je toestel."
        />
      </PocketScrollBody>

      <PocketModal
        visible={Boolean(renaming)}
        onClose={() => setRenaming(null)}
        title="Gesprek hernoemen"
        footer={
          <PocketButton
            label="Opslaan"
            icon="check"
            onPress={() => void saveRename()}
            style={{marginBottom: 4}}
          />
        }>
        <PocketInput
          label="Titel"
          value={renaming?.title ?? ''}
          onChangeText={title =>
            setRenaming(prev => (prev ? {...prev, title} : prev))
          }
          placeholder="Gesprekstitel"
          maxLength={80}
          autoFocus
        />
      </PocketModal>
    </PocketScreen>
  );
});
