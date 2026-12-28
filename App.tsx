import * as React from 'react';
import {AppState, StatusBar, StyleSheet, View} from 'react-native';

import {observer} from 'mobx-react';
import {isHydrated} from 'mobx-persist-store';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import {Provider as PaperProvider} from 'react-native-paper';
import {BottomSheetModalProvider} from '@gorhom/bottom-sheet';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {KeyboardProvider} from 'react-native-keyboard-controller';
import {
  GestureHandlerRootView,
  gestureHandlerRootHOC,
} from 'react-native-gesture-handler';

import {asrStore, purchaseStore, ttsStore, uiStore} from './src/store';
import {pocketStore} from './src/store/PocketStore';
import {useTheme} from './src/hooks';
import {usePocketTheme} from './src/hooks/usePocketTheme';
import {useDeepLinking} from './src/hooks/useDeepLinking';
import {useNavigationBarAppearance} from './src/hooks/useNavigationBarAppearance';

import {l10n, initLocale} from './src/locales';
import {L10nContext} from './src/utils';
import {ROUTES} from './src/utils/navigationConstants';
import {POCKET_ROUTES} from './src/navigation/pocketRoutes';

import {
  ModelsHeaderRight,
  PalHeaderRight,
  AppWithMigration,
  TTSSetupSheet,
  DownloadOverlay,
  HubRunSheetHost,
  PlusA11yScope,
  PlusHost,
} from './src/components';
import {
  AutomationBridge,
  BenchmarkRunnerScreen,
  PlusTestFeatureScreen,
  fakeStore,
  plusShipOverride,
} from './src/__automation__';
import {
  ModelsScreen,
  SettingsScreen,
  BenchmarkScreen,
  AboutScreen,
  DevToolsScreen,
} from './src/screens';
import PalsScreen from './src/screens/PalsScreen';

import {
  PocketApprovalSheet,
  PocketLockScreen,
  PocketSplash,
} from './src/components/pocket/PocketChrome';
import {PocketHomeScreen} from './src/screens/pocket/PocketHomeScreen';
import {PocketChatScreen} from './src/screens/pocket/PocketChatScreen';
import {PocketChatSessionsScreen} from './src/screens/pocket/PocketChatSessionsScreen';
import {PocketModelsScreen} from './src/screens/pocket/PocketModelsScreen';
import {PocketCodeScreen} from './src/screens/pocket/PocketCodeScreen';
import {PocketWorkspaceScreen} from './src/screens/pocket/PocketWorkspaceScreen';
import {PocketMoreScreen} from './src/screens/pocket/PocketMoreScreen';
import {PocketAgentsScreen} from './src/screens/pocket/PocketAgentsScreen';
import {PocketAgentEditScreen} from './src/screens/pocket/PocketAgentEditScreen';
import {PocketMcpScreen} from './src/screens/pocket/PocketMcpScreen';
import {PocketVoiceScreen} from './src/screens/pocket/PocketVoiceScreen';
import {PocketFilesScreen} from './src/screens/pocket/PocketFilesScreen';
import {PocketResearchScreen} from './src/screens/pocket/PocketResearchScreen';
import {PocketWorkflowsScreen} from './src/screens/pocket/PocketWorkflowsScreen';
import {PocketWorkflowEditScreen} from './src/screens/pocket/PocketWorkflowEditScreen';
import {PocketPerformanceScreen} from './src/screens/pocket/PocketPerformanceScreen';
import {PocketPrivacyScreen} from './src/screens/pocket/PocketPrivacyScreen';
import {PocketSettingsScreen} from './src/screens/pocket/PocketSettingsScreen';
import {PocketAboutScreen} from './src/screens/pocket/PocketAboutScreen';

const isDebugMode = __DEV__;

if (__E2E__) {
  fakeStore.restore();
  plusShipOverride.restore();
}

const Stack = createStackNavigator<any>();

const DeepLinkHandler = () => {
  useDeepLinking();
  return null;
};

const HydrationHold = () => (
  <View testID="hydration-splash" style={splashStyles.dark} />
);

/**
 * POCKET AI keeps its own first-launch flow (Home hints + optional model
 * download) instead of the PocketPal onboarding stack. The legacy onboarding
 * screens stay in the repository for reference but are not part of the
 * POCKET root.
 */
const PocketRoot = observer(() => {
  const p = usePocketTheme();
  const theme = useTheme();

  if (!isHydrated(uiStore)) {
    return <HydrationHold />;
  }
  if (!pocketStore.hydrated) {
    return <PocketSplash />;
  }
  if (pocketStore.locked) {
    return <PocketLockScreen />;
  }

  const baseNavTheme = theme.dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...baseNavTheme,
    colors: {
      ...baseNavTheme.colors,
      primary: p.accent,
      background: p.bg,
      card: p.surface,
      text: p.text,
      border: p.border,
      notification: p.accent,
    },
  };

  const legacyOptions = (title: string) => ({
    headerShown: true,
    title,
    headerStyle: {backgroundColor: p.bg},
    headerTintColor: p.text,
    headerShadowVisible: false,
    headerTitleStyle: {fontWeight: '700' as const, fontSize: 17},
    cardStyle: {backgroundColor: p.bg},
  });

  return (
    <NavigationContainer theme={navTheme}>
      <DeepLinkHandler />
      <PlusA11yScope>
        <BottomSheetModalProvider>
          <Stack.Navigator
            initialRouteName={POCKET_ROUTES.HOME}
            screenOptions={{
              headerShown: false,
              cardStyle: {backgroundColor: p.bg},
            }}>
            {/* Main tabs (each renders the shared POCKET bottom bar) */}
            <Stack.Screen
              name={POCKET_ROUTES.HOME}
              component={PocketHomeScreen}
            />
            <Stack.Screen name={ROUTES.CHAT} component={PocketChatScreen} />
            <Stack.Screen name={ROUTES.MODELS} component={PocketModelsScreen} />
            <Stack.Screen
              name={POCKET_ROUTES.CODE}
              component={PocketCodeScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.MORE}
              component={PocketMoreScreen}
            />

            {/* POCKET secondary screens */}
            <Stack.Screen
              name={POCKET_ROUTES.CHAT_SESSIONS}
              component={PocketChatSessionsScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.AGENTS}
              component={PocketAgentsScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.AGENT_EDIT}
              component={PocketAgentEditScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.MCP}
              component={PocketMcpScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.WORKSPACE}
              component={PocketWorkspaceScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.VOICE}
              component={PocketVoiceScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.FILES}
              component={PocketFilesScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.RESEARCH}
              component={PocketResearchScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.WORKFLOWS}
              component={PocketWorkflowsScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.WORKFLOW_EDIT}
              component={PocketWorkflowEditScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.PERFORMANCE}
              component={PocketPerformanceScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.PRIVACY}
              component={PocketPrivacyScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.SETTINGS}
              component={PocketSettingsScreen}
            />
            <Stack.Screen
              name={POCKET_ROUTES.ABOUT_POCKET}
              component={PocketAboutScreen}
            />

            {/* Legacy PocketPal routes, kept for deep links and advanced tools */}
            <Stack.Screen
              name={ROUTES.PALS}
              component={gestureHandlerRootHOC(PalsScreen)}
              options={{
                ...legacyOptions(l10n[uiStore.language].screenTitles.pals),
                headerRight: () => <PalHeaderRight />,
              }}
            />
            <Stack.Screen
              name={ROUTES.BENCHMARK}
              component={gestureHandlerRootHOC(BenchmarkScreen)}
              options={legacyOptions(
                l10n[uiStore.language].screenTitles.benchmark,
              )}
            />
            <Stack.Screen
              name={ROUTES.APP_INFO}
              component={gestureHandlerRootHOC(AboutScreen)}
              options={legacyOptions(
                l10n[uiStore.language].screenTitles.appInfo,
              )}
            />
            <Stack.Screen
              name={POCKET_ROUTES.LEGACY_MODELS}
              component={gestureHandlerRootHOC(ModelsScreen)}
              options={{
                ...legacyOptions(l10n[uiStore.language].screenTitles.models),
                headerRight: () => <ModelsHeaderRight />,
              }}
            />
            <Stack.Screen
              name={POCKET_ROUTES.LEGACY_SETTINGS}
              component={gestureHandlerRootHOC(SettingsScreen)}
              options={legacyOptions(
                l10n[uiStore.language].screenTitles.settings,
              )}
            />
            {isDebugMode ? (
              <Stack.Screen
                name={ROUTES.DEV_TOOLS}
                component={gestureHandlerRootHOC(DevToolsScreen)}
                options={legacyOptions('Dev Tools')}
              />
            ) : null}

            {__E2E__ ? (
              <>
                <Stack.Screen
                  name={ROUTES.BENCHMARK_RUNNER}
                  component={gestureHandlerRootHOC(BenchmarkRunnerScreen)}
                  options={legacyOptions('Benchmark Runner')}
                />
                <Stack.Screen
                  name={ROUTES.PLUS_TEST_FEATURE}
                  component={gestureHandlerRootHOC(PlusTestFeatureScreen)}
                  options={legacyOptions('Plus Test Feature')}
                />
              </>
            ) : null}
          </Stack.Navigator>
          <PocketApprovalSheet />
          <TTSSetupSheet />
          <DownloadOverlay />
          <HubRunSheetHost />
        </BottomSheetModalProvider>
      </PlusA11yScope>
      <PlusHost />
    </NavigationContainer>
  );
});

const App = observer(() => {
  const theme = useTheme();
  useNavigationBarAppearance();
  const styles = createStyles(theme);
  const currentL10n = l10n[uiStore.language];

  React.useEffect(() => {
    initLocale(uiStore.language);
  }, []);

  React.useEffect(() => {
    ttsStore.init().catch(() => {
      // init() swallows its own errors; catch to satisfy no-floating-promises.
    });
    asrStore.init().catch(() => {
      // init() swallows its own errors; catch to satisfy no-floating-promises.
    });
    void pocketStore.hydrate();
  }, []);

  React.useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      pocketStore.handleAppStateChange(nextState);
    });
    return () => subscription.remove();
  }, []);

  React.useEffect(() => {
    purchaseStore
      .start(__E2E__ ? {store: fakeStore, beforeInit: fakeStore.restore} : {})
      .catch(error => console.warn('Purchase recovery failed:', error));
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} />
      {__E2E__ ? <AutomationBridge /> : null}
      <SafeAreaProvider>
        <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
          <PaperProvider theme={theme}>
            <L10nContext.Provider value={currentL10n}>
              <PocketRoot />
            </L10nContext.Provider>
          </PaperProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
});

const createStyles = (_theme: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    root: {
      flex: 1,
    },
  });

const splashStyles = StyleSheet.create({
  dark: {flex: 1, backgroundColor: '#07070B'},
});

const AppWithMigrationWrapper = observer(() => {
  if (!isHydrated(uiStore)) {
    return <HydrationHold />;
  }
  return (
    <AppWithMigration>
      <App />
    </AppWithMigration>
  );
});

export default AppWithMigrationWrapper;
