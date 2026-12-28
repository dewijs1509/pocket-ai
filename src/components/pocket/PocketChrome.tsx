import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';
import {POCKET_SPACING, withAlpha} from '../../theme/pocket';
import {pocketStore} from '../../store/PocketStore';
import {PocketIcon} from './PocketIcon';
import type {PocketIconName} from './PocketIcon';
import {PocketMark, PocketTagline, PocketWordmark} from './PocketLogo';
import {PocketButton, PocketInput, PocketModal, PocketNotice} from './PocketUI';
import {ROUTES} from '../../utils/navigationConstants';

interface TabDef {
  key: string;
  label: string;
  icon: PocketIconName;
  route: string;
}

const TABS: TabDef[] = [
  {key: 'home', label: 'Home', icon: 'home', route: POCKET_ROUTES.HOME},
  {key: 'chat', label: 'Chat', icon: 'chat', route: ROUTES.CHAT},
  {key: 'models', label: 'Models', icon: 'models', route: ROUTES.MODELS},
  {key: 'code', label: 'Code', icon: 'code', route: POCKET_ROUTES.CODE},
  {key: 'more', label: 'More', icon: 'more', route: POCKET_ROUTES.MORE},
];

export const PocketTabBar: React.FC = observer(() => {
  const p = usePocketTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const route = useRoute();

  const activeKey = TABS.find(tab => tab.route === route.name)?.key ?? '';

  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: p.bgElevated,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: p.border,
        paddingBottom: Math.max(insets.bottom, 6),
        paddingTop: 6,
        paddingHorizontal: 6,
      }}>
      {TABS.map(tab => {
        const active = tab.key === activeKey;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{selected: active}}
            onPress={() => {
              if (!active) {
                navigation.navigate(tab.route);
              }
            }}
            style={({pressed}) => ({
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 4,
              gap: 3,
              opacity: pressed ? 0.7 : 1,
            })}>
            <View
              style={{
                width: 40,
                height: 28,
                borderRadius: 12,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: active ? p.accentSoft : 'transparent',
              }}>
              <PocketIcon
                name={tab.icon}
                size={20}
                color={active ? p.accent : p.textMuted}
                strokeWidth={active ? 2.1 : 1.8}
              />
            </View>
            <Text
              style={{
                color: active ? p.accent : p.textMuted,
                fontSize: 10.5,
                fontWeight: active ? '700' : '500',
              }}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

/** Global approval sheet for agent writes, deletes, restores and network tools. */
export const PocketApprovalSheet: React.FC = observer(() => {
  const p = usePocketTheme();
  const request = pocketStore.pendingApproval;
  if (!request) {
    return null;
  }
  const isNetwork = request.kind === 'network';
  const lines = request.diff ? request.diff.split('\n').slice(0, 220) : [];
  return (
    <PocketModal
      visible
      onClose={() => pocketStore.respondApproval(false)}
      title={request.title}
      subtitle="De agent wacht op jouw toestemming. Er gebeurt niets tot je goedkeurt."
      footer={
        <View style={{flexDirection: 'row', gap: 10, paddingBottom: 4}}>
          <PocketButton
            label="Weigeren"
            variant="secondary"
            onPress={() => pocketStore.respondApproval(false)}
            style={{flex: 1}}
          />
          <PocketButton
            label="Goedkeuren"
            icon="check"
            variant={request.kind === 'delete_file' ? 'danger' : 'primary'}
            onPress={() => pocketStore.respondApproval(true)}
            style={{flex: 1}}
          />
        </View>
      }>
      <PocketNotice
        tone={
          request.kind === 'delete_file'
            ? 'danger'
            : isNetwork
              ? 'warning'
              : 'info'
        }
        icon={
          isNetwork
            ? 'wifi'
            : request.kind === 'delete_file'
              ? 'trash'
              : 'shieldCheck'
        }
        message={request.detail}
      />
      {request.path ? (
        <View
          style={{
            padding: 10,
            borderRadius: 10,
            backgroundColor: p.surfaceInset,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: p.border,
          }}>
          <Text style={{color: p.textMuted, fontSize: 11}}>Pad</Text>
          <Text
            selectable
            style={{
              color: p.text,
              fontSize: 13,
              fontWeight: '600',
              marginTop: 2,
            }}>
            {request.path}
          </Text>
        </View>
      ) : null}
      {lines.length > 0 ? (
        <View
          style={{
            borderRadius: 12,
            backgroundColor: p.surfaceInset,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: p.border,
            padding: 10,
          }}>
          <Text style={{color: p.textMuted, fontSize: 11, marginBottom: 6}}>
            Voorgestelde wijziging
          </Text>
          {lines.map((line, index) => {
            const isAdd = line.startsWith('+') && !line.startsWith('+++');
            const isRemove = line.startsWith('-') && !line.startsWith('---');
            const isHeader =
              line.startsWith('---') ||
              line.startsWith('+++') ||
              line.startsWith('@@');
            return (
              <Text
                key={index}
                style={{
                  color: isAdd
                    ? p.success
                    : isRemove
                      ? p.danger
                      : isHeader
                        ? p.textMuted
                        : p.textSecondary,
                  fontSize: 11,
                  lineHeight: 16,
                  fontFamily: 'Menlo',
                }}>
                {line || ' '}
              </Text>
            );
          })}
          {request.diff && request.diff.split('\n').length > 220 ? (
            <Text style={{color: p.textMuted, fontSize: 11, marginTop: 6}}>
              … diff ingekort voor weergave; de volledige inhoud wordt
              geschreven zoals goedgekeurd.
            </Text>
          ) : null}
        </View>
      ) : null}
      {isNetwork ? (
        <PocketNotice
          tone="warning"
          message="Dit verzoek gaat via internet naar de MCP-server die jij hebt geconfigureerd. Er wordt niets naar andere diensten gestuurd."
        />
      ) : null}
    </PocketModal>
  );
});

export const PocketSplash: React.FC<{label?: string}> = ({label}) => {
  const p = usePocketTheme();
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: p.bg,
        padding: 32,
        gap: 18,
      }}>
      <PocketMark size={82} />
      <View style={{alignItems: 'center', gap: 8}}>
        <PocketWordmark size="large" />
        <PocketTagline />
      </View>
      <Text style={{color: p.textMuted, fontSize: 13, marginTop: 8}}>
        {label ?? 'Lokale AI wordt geladen…'}
      </Text>
    </View>
  );
};

export const PocketLockScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const [pin, setPin] = React.useState('');
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [now, setNow] = React.useState(Date.now());
  const lockedUntil = pocketStore.pinLockedUntil;
  const remainingSeconds = Math.max(0, Math.ceil((lockedUntil - now) / 1000));

  React.useEffect(() => {
    if (lockedUntil <= Date.now()) {
      return;
    }
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  const submit = async () => {
    if (busy || remainingSeconds > 0) {
      return;
    }
    if (!pin) {
      setError('Voer je PIN in.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const ok = await pocketStore.unlock(pin);
      if (!ok) {
        const wait = Math.max(
          0,
          Math.ceil((pocketStore.pinLockedUntil - Date.now()) / 1000),
        );
        setError(
          wait > 0
            ? `Te veel onjuiste pogingen. Probeer het over ${wait} seconden opnieuw.`
            : 'Onjuiste PIN.',
        );
        setPin('');
      }
    } catch {
      setError('Vergrendeling kon niet worden gecontroleerd.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: p.bg,
        paddingHorizontal: POCKET_SPACING.xxl,
        justifyContent: 'center',
        gap: 20,
      }}>
      <View style={{alignItems: 'center', gap: 14}}>
        <PocketMark size={64} />
        <PocketWordmark size="medium" />
        <Text style={{color: p.textSecondary, fontSize: 14}}>
          POCKET AI is vergrendeld
        </Text>
      </View>
      <View
        style={{
          backgroundColor: p.surface,
          borderRadius: 20,
          padding: 18,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: p.border,
          gap: 12,
        }}>
        <View style={{alignItems: 'center', gap: 6, marginBottom: 2}}>
          <PocketIcon name="lock" size={26} color={p.accent} />
          <Text
            style={{color: p.textMuted, fontSize: 12.5, textAlign: 'center'}}>
            Voer je PIN in om lokale data te openen.
          </Text>
        </View>
        <PocketInput
          value={pin}
          onChangeText={text => {
            setPin(text.replace(/\D/g, '').slice(0, 8));
            setError('');
          }}
          placeholder="PIN"
          secureTextEntry
          keyboardType="number-pad"
          maxLength={8}
          editable={remainingSeconds === 0 && !busy}
          error={
            remainingSeconds > 0
              ? `Te veel onjuiste pogingen. Wacht ${remainingSeconds} seconden.`
              : error
          }
          onSubmitEditing={submit}
          autoFocus
        />
        <PocketButton
          label={
            remainingSeconds > 0
              ? `Wachten (${remainingSeconds}s)`
              : 'Ontgrendelen'
          }
          icon="lock"
          onPress={submit}
          loading={busy}
          disabled={remainingSeconds > 0}
        />
      </View>
      <Text style={{color: p.textFaint, fontSize: 11, textAlign: 'center'}}>
        De PIN wordt als salted PBKDF2-hash in de beveiligde Keychain van het
        toestel bewaard.
      </Text>
    </View>
  );
});

/** Scrollable page body used by tab screens that sit above the tab bar. */
export const PocketScrollBody: React.FC<{
  children: React.ReactNode;
  contentStyle?: object;
}> = ({children, contentStyle}) => {
  const p = usePocketTheme();
  return (
    <ScrollView
      style={{flex: 1, backgroundColor: p.bg}}
      contentContainerStyle={[
        {paddingHorizontal: POCKET_SPACING.lg, paddingBottom: 36},
        contentStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  );
};

export {withAlpha};
