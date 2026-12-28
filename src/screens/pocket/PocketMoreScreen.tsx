import React from 'react';
import {Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';
import {
  PocketTagline,
  PocketWordmark,
} from '../../components/pocket/PocketLogo';
import {
  PocketTabBar,
  PocketScrollBody,
} from '../../components/pocket/PocketChrome';
import {
  PocketCard,
  PocketHeader,
  PocketListRow,
  PocketScreen,
} from '../../components/pocket/PocketUI';
import {pocketStore} from '../../store/PocketStore';

export const PocketMoreScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();

  const primary = [
    {
      title: 'Agent Studio',
      subtitle: `${pocketStore.agents.length} agents · eigen prompts, tools en geheugen`,
      icon: 'agents' as const,
      route: POCKET_ROUTES.AGENTS,
    },
    {
      title: 'Voice Studio',
      subtitle: 'Lokale Whisper-spraak naar tekst, WAV-transcriptie en TTS',
      icon: 'voice' as const,
      route: POCKET_ROUTES.VOICE,
    },
    {
      title: 'Document Center',
      subtitle: `${pocketStore.documents.length} bestanden · PDF, tekst, code, audio en afbeeldingen`,
      icon: 'files' as const,
      route: POCKET_ROUTES.FILES,
    },
    {
      title: 'Research',
      subtitle:
        'Vragen beantwoorden met echte brondfragmenten uit je documenten',
      icon: 'research' as const,
      route: POCKET_ROUTES.RESEARCH,
    },
    {
      title: 'Workflows',
      subtitle: `${pocketStore.workflows.length} workflows · stappen achter elkaar uitvoeren`,
      icon: 'workflows' as const,
      route: POCKET_ROUTES.WORKFLOWS,
    },
    {
      title: 'Performance Center',
      subtitle: 'Toestelstatus, echte benchmarks en downloads',
      icon: 'performance' as const,
      route: POCKET_ROUTES.PERFORMANCE,
    },
    {
      title: 'Privacy Center',
      subtitle: 'Appvergrendeling, export, netwerklog en gegevens wissen',
      icon: 'privacy' as const,
      route: POCKET_ROUTES.PRIVACY,
    },
    {
      title: 'MCP & tools',
      subtitle: `${pocketStore.mcpServers.length} servers · ${pocketStore.tools.length} MCP-tools · lokale tools`,
      icon: 'globe' as const,
      route: POCKET_ROUTES.MCP,
    },
    {
      title: 'Instellingen',
      subtitle: 'Thema, accent, standaardmodus, custom instructions en opslag',
      icon: 'settings' as const,
      route: POCKET_ROUTES.SETTINGS,
    },
  ];

  return (
    <PocketScreen>
      <PocketHeader title="More" subtitle="Alle POCKET-onderdelen" />
      <PocketScrollBody>
        <PocketCard
          onPress={() => navigation.navigate(POCKET_ROUTES.ABOUT_POCKET)}
          style={{gap: 8, marginBottom: 14}}>
          <PocketWordmark size="medium" />
          <PocketTagline />
          <Text style={{color: p.textMuted, fontSize: 12.5, lineHeight: 18}}>
            Eén lokale werkbank voor chat, modellen, agents, code, spraak,
            bestanden, research en workflows. Geen account nodig.
          </Text>
        </PocketCard>

        <View style={{gap: 8}}>
          {primary.map(item => (
            <PocketListRow
              key={item.route}
              icon={item.icon}
              title={item.title}
              subtitle={item.subtitle}
              onPress={() => navigation.navigate(item.route)}
            />
          ))}
        </View>

        <Text
          style={{
            color: p.textMuted,
            fontSize: 11.5,
            fontWeight: '700',
            letterSpacing: 1.1,
            marginTop: 22,
            marginBottom: 8,
          }}>
          POCKETPAL-BASIS (BEHOUDEN)
        </Text>
        <View style={{gap: 8}}>
          <PocketListRow
            icon="agents"
            title="Pals (experimenteel)"
            subtitle="Bestaande PocketPal-persona's en persona-editor"
            onPress={() => navigation.navigate(POCKET_ROUTES.PALS)}
          />
          <PocketListRow
            icon="performance"
            title="PocketPal Benchmark"
            subtitle="Bestaande benchmark- en prestatie-tools van de basisapp"
            onPress={() => navigation.navigate(POCKET_ROUTES.BENCHMARK)}
          />
          <PocketListRow
            icon="models"
            title="Geavanceerd modelbeheer"
            subtitle="Lokaal modelbestand toevoegen, presets en gedetailleerde modelkaarten"
            onPress={() => navigation.navigate(POCKET_ROUTES.LEGACY_MODELS)}
          />
          <PocketListRow
            icon="settings"
            title="PocketPal-instellingen"
            subtitle="Alle originele instellingen, inclusief externe OpenAI-compatibele servers"
            onPress={() => navigation.navigate(POCKET_ROUTES.LEGACY_SETTINGS)}
          />
          <PocketListRow
            icon="info"
            title="Over POCKET AI, architectuur en licenties"
            subtitle="Versie, open-sourcevermeldingen en eerlijke beperkingen"
            onPress={() => navigation.navigate(POCKET_ROUTES.ABOUT_POCKET)}
          />
        </View>
      </PocketScrollBody>
      <PocketTabBar />
    </PocketScreen>
  );
});
