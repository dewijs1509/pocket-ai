import React from 'react';
import {Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import DeviceInfo from 'react-native-device-info';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {formatBytes} from '../../utils/pocketFormat';
import {
  PocketTagline,
  PocketWordmark,
} from '../../components/pocket/PocketLogo';
import {PocketScrollBody} from '../../components/pocket/PocketChrome';
import {
  PocketBadge,
  PocketButton,
  PocketCard,
  PocketHeader,
  PocketNotice,
  PocketScreen,
} from '../../components/pocket/PocketUI';
import {
  POCKET_BASE_VERSION,
  POCKET_LAYER_VERSION,
  pocketStore,
} from '../../store/PocketStore';

const DEPENDENCIES: Array<{
  name: string;
  version: string;
  license: string;
  role: string;
}> = [
  {
    name: 'PocketPal AI',
    version: '1.25.1 (basis)',
    license: 'MIT',
    role: 'Basisapp: chat, engine, opslag, thema',
  },
  {
    name: 'llama.rn / llama.cpp',
    version: '0.13.0-rc.11',
    license: 'MIT',
    role: 'Lokale GGUF-inference (CPU/GPU-backends van de engine)',
  },
  {
    name: 'whisper.rn / whisper.cpp',
    version: '0.7.4',
    license: 'MIT',
    role: 'Lokale spraakherkenning',
  },
  {
    name: 'React Native',
    version: '0.87.1',
    license: 'MIT',
    role: 'Mobiele UI-runtime',
  },
  {name: 'React', version: '19.2.3', license: 'MIT', role: 'UI en hooks'},
  {
    name: 'MobX / mobx-react',
    version: '6.15.0 / 9.2.1',
    license: 'MIT',
    role: 'Reactieve stores',
  },
  {
    name: 'react-native-svg',
    version: '15.16.0',
    license: 'MIT',
    role: 'POCKET-iconen en logo',
  },
  {
    name: 'react-native-linear-gradient',
    version: '2.8.3',
    license: 'MIT',
    role: 'Gradiënten',
  },
  {
    name: 'fflate',
    version: '0.8.2',
    license: 'MIT',
    role: 'PDF FlateDecode-inflatie (toegevoegd voor POCKET)',
  },
  {
    name: 'react-native-keychain',
    version: '10.0.0',
    license: 'MIT',
    role: 'Beveiligde opslag van tokens en PIN-vingerafdruk',
  },
  {
    name: '@react-native-documents/picker',
    version: '11.0.4',
    license: 'MIT',
    role: 'Bestanden kiezen',
  },
  {
    name: '@dr.pogodin/react-native-fs',
    version: '2.36.0',
    license: 'MIT',
    role: 'Lokale bestandsopslag',
  },
  {
    name: 'react-native-share',
    version: '12.2.0',
    license: 'MIT',
    role: 'Export delen via het deelmenu',
  },
  {
    name: 'react-native-device-info',
    version: '14.1.1',
    license: 'MIT',
    role: 'Toestel- en opslaginformatie',
  },
  {
    name: 'react-native',
    version: '0.87.1',
    license: 'MIT',
    role: 'Systeem-UI (niet apart)',
  },
  {
    name: '@pocketpalai/react-native-speech',
    version: '2.11.4',
    license: 'MIT',
    role: 'Systeem-TTS-stemmen',
  },
];

export const PocketAboutScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();
  const version = DeviceInfo.getVersion();
  const build = DeviceInfo.getBuildNumber();

  return (
    <PocketScreen>
      <PocketHeader title="Over POCKET AI" onBack={() => navigation.goBack()} />
      <PocketScrollBody>
        <PocketCard style={{gap: 9, alignItems: 'flex-start'}}>
          <PocketWordmark size="large" />
          <PocketTagline />
          <Text style={{color: p.textSecondary, fontSize: 13, lineHeight: 19}}>
            POCKET AI is een onafhankelijke, lokale mobiele AI- en
            coding-omgeving, gebouwd als fork/afgeleid project bovenop PocketPal
            AI (MIT). Niet de officiële PocketPal-app en niet de officiële
            OpenCode-runtime.
          </Text>
          <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
            <PocketBadge label={`App ${version} (${build})`} tone="accent" />
            <PocketBadge
              label={`POCKET-laag ${POCKET_LAYER_VERSION}`}
              tone="info"
            />
            <PocketBadge label={POCKET_BASE_VERSION} />
            <PocketBadge
              label={
                DeviceInfo.getSystemName() + ' ' + DeviceInfo.getSystemVersion()
              }
            />
          </View>
        </PocketCard>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Wat lokaal werkt
        </Text>
        <PocketCard style={{marginTop: 8}}>
          <Text style={{color: p.textSecondary, fontSize: 13, lineHeight: 20}}>
            • Chatten met lokale GGUF-modellen via de bestaande llama.rn-engine
            (streaming, markdown, codeblokken, vision bij een geschikt model).
            {'\n'}• Model Center: zoeken op Hugging Face, presets,
            grote-downloadbevestiging, geheugenschatting, laden, hernoemen en
            verwijderen.{'\n'}• Agent Studio: eigen agents met prompt,
            parameters, modelkeuze, geheugen en lokale documenttools; testen met
            een echte tool-loop.{'\n'}• Coding-agent en Developer Workspace:
            projecten, bestandsverkenner, editor met highlighted voorbeeld,
            diff-goedkeuring, herstelpunten en statische JS/JSON-controles.
            {'\n'}• Document Center: importeren, lokaal doorzoeken, vragen over
            tekstbestanden en PDF-tekstextractie.{'\n'}• Research: antwoorden
            met echte brondfragmenten en duidelijke labels voor modelkennis.
            {'\n'}• Workflows: stappen voor invoer, document, transcriptie,
            project, prompt, agent, research en opslaan.{'\n'}• Voice Studio:
            Whisper-opname, WAV-import/transcriptie en systeem-TTS.{'\n'}•
            Performance Center: echte TTFT/tokens-per-seconde-metingen waar de
            engine timings levert.{'\n'}• Privacy Center: PIN-vergrendeling,
            export, netwerklog, wissen en optionele netwerkschakelaar.
          </Text>
        </PocketCard>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Eerlijke beperkingen
        </Text>
        <PocketCard style={{marginTop: 8, gap: 7}}>
          <Text style={{color: p.textSecondary, fontSize: 13, lineHeight: 20}}>
            • Deze release is Android-only (arm64-v8a; x86_64 voor emulators).
            De Android-release is gebouwd en op een Android 15-emulator getest,
            niet op een fysiek toestel. iOS wordt in deze release niet
            ondersteund of gebouwd.{'\n'}• Geen shell of terminal. De
            coding-agent voert geen npm/node/tests uit; run_checks compileert
            alleen JavaScript-syntax en parset JSON. TypeScript, builds en
            runtime-gedrag worden niet gecontroleerd.{'\n'}• Git werkt lokaal
            per project met isomorphic-git (geen clone, fetch of push).
            Daarnaast bestaat projectgeschiedenis uit herstelpunten.{'\n'}•
            Code-editor is een eenvoudige tekstbewerker; highlighting is alleen
            in de read-only voorbeeldweergave (regelgebaseerd, geen volledige
            parser).{'\n'}• PDF-tekstextractie is best-effort zonder OCR;
            gescande PDF's en bijzondere fonts kunnen onvolledig zijn. OCR is
            niet lokaal beschikbaar.{'\n'}• Afbeeldingen analyseren kan alleen
            in Chat met een vision-model en projector; POCKET-agents en
            workflows sturen geen afbeeldingen naar het model.{'\n'}• Alleen WAV
            (PCM/float) wordt lokaal gedecodeerd. MP3/M4A en andere formaten
            niet. Opnames worden niet als audiobestand bewaard en er is geen
            audiospeler in Voice Studio.{'\n'}• De native downloader ondersteunt
            geen pauzeren/hervatten; annuleren en opnieuw starten wel.{'\n'}•
            MCP is een optionele Streamable-HTTP-client. De app host zelf geen
            MCP-server; iOS/Android beperken langdurige achtergrondservers en
            inkomende poorten.{'\n'}• OpenCode is alleen als inspiratie
            onderzocht; de volledige runtime vereist een shell/JS-runtime en is
            niet ingebed. POCKET heeft een eigen, beperkte mobiele coding-agent.
            {'\n'}• Alleen de llama.rn-engine is geïntegreerd. Core ML-, ONNX
            Runtime- en Vulkan-specifieke engines zijn niet toegevoegd.{'\n'}•
            Internetresearch (webzoekopdrachten) is niet ingebouwd; Research
            gebruikt alleen lokale documenten en modelkennis.{'\n'}• Systeem-TTS
            kan per stem of toestel netwerk gebruiken; stemmen met het label
            "netwerk" zijn duidelijk gemarkeerd.{'\n'}• Temperatuur van
            SoC/batterij is niet beschikbaar via React Native/llama.rn en wordt
            niet getoond.{'\n'}• De appvergrendeling is een eenvoudige
            PIN-blokkade met Keychain, geen biometrie of versleuteling van de
            hele database.
          </Text>
        </PocketCard>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Architectuur in het kort
        </Text>
        <PocketCard style={{marginTop: 8}}>
          <Text style={{color: p.textSecondary, fontSize: 13, lineHeight: 20}}>
            De bestaande PocketPal-lagen (llama.rn-engine, ChatSessionStore,
            ModelStore, PalStore, WatermelonDB, downloadmanager, ASR/TTS, thema)
            blijven de kern. Daarbovenop ligt een eigen POCKET-laag: PocketStore
            (MobX), diensten voor documenten, projecten, agents, MCP, research
            en workflows, een Stack-navigator met custom tabbar en een eigen
            donker designsysteem. POCKET-modus-chats zijn lokale Pals in de
            bestaande PalStore, zodat streaming, context en instellingen via de
            geteste chatpijplijn lopen.
          </Text>
        </PocketCard>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Opslag op dit toestel
        </Text>
        <PocketCard style={{marginTop: 8, gap: 5}}>
          <Text
            style={{color: p.textSecondary, fontSize: 12.5, lineHeight: 19}}>
            Documenten, projecten en exportbestanden staan in de privémap van de
            app: Documents/pocket-ai/. POCKET-metadata (agents, workflows,
            notities, instellingen) staat in Documents/pocket-ai/store/.
            Bestaande modellen en chats blijven op hun PocketPal-locaties. Vrije
            opslag:{' '}
            {pocketStore.hardware?.freeStorageBytes != null
              ? formatBytes(pocketStore.hardware.freeStorageBytes)
              : 'onbekend'}
            .
          </Text>
        </PocketCard>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Licenties en vermeldingen
        </Text>
        <PocketCard style={{marginTop: 8, gap: 8}}>
          <Text
            style={{color: p.textSecondary, fontSize: 12.5, lineHeight: 19}}>
            Het project behoudt het MIT-licentiebestand en de
            copyrightvermeldingen van PocketPal AI. Nieuwe POCKET-bestanden
            vallen onder dezelfde MIT-licentie. Hieronder staan de belangrijkste
            directe afhankelijkheden; de volledige lijst staat in
            docs/LICENSES.md en in de node_modules-pakketten.
          </Text>
          {DEPENDENCIES.map(dep => (
            <View
              key={dep.name}
              style={{flexDirection: 'row', gap: 8, alignItems: 'flex-start'}}>
              <View style={{flex: 1}}>
                <Text
                  style={{color: p.text, fontSize: 12.5, fontWeight: '700'}}>
                  {dep.name}{' '}
                  <Text style={{color: p.textMuted, fontWeight: '400'}}>
                    {dep.version}
                  </Text>
                </Text>
                <Text
                  style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
                  {dep.role}
                </Text>
              </View>
              <PocketBadge label={dep.license} tone="success" />
            </View>
          ))}
          <Text style={{color: p.textMuted, fontSize: 12, lineHeight: 18}}>
            Referentieprojecten die alleen als technische inspiratie zijn
            onderzocht: OpenCode, llama.cpp, Ollama, Whisper.cpp en Model
            Context Protocol. Er is geen code uit OpenCode of Ollama
            overgenomen. Hugging Face wordt alleen gebruikt voor optionele
            catalogus- en downloadverzoeken wanneer jij die start.
          </Text>
        </PocketCard>

        <View style={{height: 12}} />
        <PocketNotice
          title="Geen verborgen functies"
          message="Knoppen in POCKET doen wat er staat of zijn uitgeschakeld met uitleg. Onbekende of ontbrekende timings, bronnen en hardwarewaarden worden nooit met verzonnen waarden gevuld."
        />
        <View style={{height: 12}} />
        <PocketButton
          label="Terug naar instellingen"
          icon="chevronLeft"
          variant="secondary"
          onPress={() => navigation.goBack()}
        />
      </PocketScrollBody>
    </PocketScreen>
  );
});
