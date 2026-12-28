import React from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';

import {pocketStore} from '../../store/PocketStore';
import {palStore, chatSessionStore} from '../../store';
import {CHAT_MODES, findModeForPal} from '../../services/pocket/chatModes';
import type {ChatMode} from '../../services/pocket/types';
import {extractErrorMessage} from '../../utils/pocketFormat';
import {PocketIcon} from '../../components/pocket/PocketIcon';
import {PocketTabBar} from '../../components/pocket/PocketChrome';
import {PocketScreen} from '../../components/pocket/PocketUI';
import {ChatScreen} from '../ChatScreen/ChatScreen';

/**
 * Chat tab: the existing PocketPal chat pipeline (streaming, tools, vision,
 * attachments, export) with a POCKET mode strip above the message list.
 */
export const PocketChatScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const [switching, setSwitching] = React.useState<string | null>(null);

  const activePal = chatSessionStore.activePalId
    ? palStore.pals.find(pal => pal.id === chatSessionStore.activePalId)
    : undefined;
  const activeMode = findModeForPal(activePal);

  const selectMode = async (mode: ChatMode) => {
    if (switching) {
      return;
    }
    setSwitching(mode.id);
    try {
      await pocketStore.useChatMode(mode.id);
    } catch (error) {
      Alert.alert('Modus wisselen mislukt', extractErrorMessage(error));
    } finally {
      setSwitching(null);
    }
  };

  const modeBar = (
    <View style={{paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6}}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          gap: 7,
          alignItems: 'center',
          paddingRight: 12,
        }}>
        <Text
          style={{
            color: p.textFaint,
            fontSize: 10,
            fontWeight: '700',
            letterSpacing: 1.2,
            marginRight: 2,
          }}>
          MODUS
        </Text>
        {CHAT_MODES.map(mode => {
          const selected = activeMode?.id === mode.id;
          return (
            <Pressable
              key={mode.id}
              accessibilityRole="button"
              accessibilityState={{selected}}
              disabled={Boolean(switching)}
              onPress={() => void selectMode(mode)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: selected ? p.accentSoft : p.surface,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: selected ? p.accent : p.border,
                opacity: switching && switching !== mode.id ? 0.55 : 1,
              }}>
              {selected ? (
                <PocketIcon
                  name="sparkles"
                  size={12}
                  color={p.accent}
                  strokeWidth={2}
                />
              ) : null}
              <Text
                style={{
                  color: selected ? p.accent : p.textSecondary,
                  fontSize: 12,
                  fontWeight: selected ? '700' : '500',
                }}>
                {mode.shortLabel}
              </Text>
            </Pressable>
          );
        })}
        {activePal && !activeMode ? (
          <View
            style={{
              paddingHorizontal: 11,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: p.surfaceRaised,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: p.border,
            }}>
            <Text
              numberOfLines={1}
              style={{color: p.textMuted, fontSize: 12, maxWidth: 150}}>
              Pal: {activePal.name}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );

  return (
    <PocketScreen>
      <View style={{flex: 1}}>
        <ChatScreen customContent={modeBar} />
      </View>
      <PocketTabBar />
    </PocketScreen>
  );
});
