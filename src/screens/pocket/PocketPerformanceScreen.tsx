import React from 'react';
import {ActivityIndicator, Alert, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {observer} from 'mobx-react';

import {usePocketTheme} from '../../hooks/usePocketTheme';
import {POCKET_ROUTES} from '../../navigation/pocketRoutes';
import {ROUTES} from '../../utils/navigationConstants';
import {
  extractErrorMessage,
  formatBytes,
  formatDateTime,
  formatDuration,
  formatNumber,
  formatRelative,
} from '../../utils/pocketFormat';
import {withAlpha} from '../../theme/pocket';
import {modelStore} from '../../store';
import {pocketStore} from '../../store/PocketStore';
import type {BenchmarkRun} from '../../services/pocket/types';
import {quantLabelFromFilename} from '../../services/pocket/hardware';
import {PocketIcon} from '../../components/pocket/PocketIcon';
import {PocketScrollBody} from '../../components/pocket/PocketChrome';
import {
  PocketBadge,
  PocketButton,
  PocketCard,
  PocketEmpty,
  PocketHeader,
  PocketIconButton,
  PocketKeyValue,
  PocketNotice,
  PocketProgressBar,
  PocketScreen,
} from '../../components/pocket/PocketUI';

const ENGINE_LABEL = 'llama.cpp via llama.rn';

export const PocketPerformanceScreen: React.FC = observer(() => {
  const p = usePocketTheme();
  const navigation = useNavigation<any>();

  const active = modelStore.activeModel;
  const hardware = pocketStore.hardware;
  const fit = pocketStore.currentHardwareFit;
  const latest = pocketStore.benchmarks[0];
  const localReady = pocketStore.isLocalModelReady;
  const activeDownloads = modelStore.activeDownloads;
  const contextTokens =
    (modelStore.context as any)?.n_ctx ??
    (modelStore.context as any)?.contextSize ??
    null;
  const loadError = modelStore.modelLoadError;

  const runBenchmark = async () => {
    try {
      await pocketStore.runBenchmark();
    } catch (error) {
      Alert.alert('Benchmark mislukt', extractErrorMessage(error));
    }
  };

  const renderBenchmarkValues = (run: BenchmarkRun) => (
    <View style={{gap: 1}}>
      <PocketKeyValue label="Model" value={run.modelName} />
      <PocketKeyValue label="Engine" value={run.engine} />
      <PocketKeyValue
        label="Tokens/s"
        value={
          run.tokensPerSecond != null
            ? `${formatNumber(run.tokensPerSecond, 2)} tok/s`
            : 'Niet geleverd door engine'
        }
      />
      <PocketKeyValue
        label="Eerste token (TTFT)"
        value={
          run.timeToFirstTokenMs != null
            ? formatDuration(run.timeToFirstTokenMs)
            : 'Niet gemeten'
        }
      />
      <PocketKeyValue
        label="Totale duur"
        value={formatDuration(run.durationMs)}
      />
      <PocketKeyValue
        label="Tokens"
        value={`${run.promptTokens != null ? run.promptTokens : '—'} prompt · ${
          run.generatedTokens != null ? run.generatedTokens : '—'
        } gegenereerd`}
      />
      <PocketKeyValue
        label="Modelgrootte"
        value={
          run.modelSizeBytes != null
            ? formatBytes(run.modelSizeBytes)
            : 'Onbekend'
        }
      />
      <PocketKeyValue
        label="Geheugen (ruw)"
        value={
          run.peakMemoryBytes != null
            ? `${formatBytes(run.peakMemoryBytes)} totaal RAM in gebruik`
            : 'Niet beschikbaar'
        }
      />
      <PocketKeyValue label="Methode" value={run.method} />
      {run.note ? <PocketKeyValue label="Opmerking" value={run.note} /> : null}
    </View>
  );

  return (
    <PocketScreen>
      <PocketHeader
        title="Performance Center"
        subtitle="Echte metingen en toestelstatus"
        onBack={() => navigation.goBack()}
        right={
          <PocketIconButton
            icon="refresh"
            accessibilityLabel="Systeeminfo verversen"
            onPress={() => void pocketStore.refreshHardware()}
          />
        }
      />
      <PocketScrollBody>
        {loadError ? (
          <View style={{marginBottom: 10}}>
            <PocketNotice
              tone="danger"
              title="Modellaadfout"
              message={extractErrorMessage(loadError)}
            />
          </View>
        ) : null}

        <PocketCard style={{gap: 10}}>
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
            <PocketIcon name="brain" size={18} color={p.accent} />
            <Text
              style={{color: p.text, fontSize: 15, fontWeight: '700', flex: 1}}>
              Actief model
            </Text>
            <PocketBadge
              label={
                localReady
                  ? 'Lokaal actief'
                  : active
                    ? 'Niet geladen'
                    : 'Geen model'
              }
              tone={localReady ? 'success' : 'warning'}
            />
          </View>
          {active ? (
            <View style={{gap: 1}}>
              <PocketKeyValue label="Naam" value={active.name} />
              <PocketKeyValue
                label="Grootte"
                value={formatBytes(active.size)}
              />
              <PocketKeyValue
                label="Kwantisering"
                value={
                  quantLabelFromFilename(active.filename || active.name) ??
                  'Onbekend'
                }
              />
              <PocketKeyValue label="Inference-engine" value={ENGINE_LABEL} />
              <PocketKeyValue
                label="Context geladen"
                value={
                  contextTokens ? `${contextTokens} tokens` : 'Niet beschikbaar'
                }
              />
              <PocketKeyValue
                label="Origin"
                value={
                  active.origin === 'remote'
                    ? 'Extern (niet voor POCKET-tools)'
                    : 'Lokaal bestand'
                }
              />
              {fit ? (
                <View style={{gap: 4, marginTop: 4}}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                    }}>
                    <Text style={{color: p.textMuted, fontSize: 12.5}}>
                      Compatibiliteit
                    </Text>
                    <PocketBadge
                      label={fit.label}
                      tone={
                        fit.verdict === 'good'
                          ? 'success'
                          : fit.verdict === 'limited'
                            ? 'warning'
                            : fit.verdict === 'not_recommended'
                              ? 'danger'
                              : 'neutral'
                      }
                    />
                  </View>
                  <Text
                    style={{color: p.textMuted, fontSize: 12, lineHeight: 17}}>
                    {fit.reasons[0]}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : (
            <View style={{gap: 8}}>
              <Text
                style={{color: p.textSecondary, fontSize: 13, lineHeight: 19}}>
                Er is nog geen model geladen. Kies of download een lokaal model
                om inference en benchmarks te gebruiken.
              </Text>
              <PocketButton
                label="Naar Model Center"
                icon="models"
                small
                onPress={() => navigation.navigate(ROUTES.MODELS)}
              />
            </View>
          )}
        </PocketCard>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 18,
          }}>
          Toestel
        </Text>
        <PocketCard style={{gap: 1, marginTop: 8}}>
          {hardware ? (
            <>
              <PocketKeyValue
                label="Toestel"
                value={`${hardware.deviceName} (${hardware.modelLabel})`}
              />
              <PocketKeyValue
                label="Platform"
                value={`${hardware.platform === 'ios' ? 'iOS' : hardware.platform === 'android' ? 'Android' : 'Overig'} ${hardware.osVersion}`}
              />
              <PocketKeyValue
                label="Chipset"
                value={hardware.chipset ?? 'Niet beschikbaar'}
              />
              <PocketKeyValue
                label="RAM totaal"
                value={
                  hardware.totalRamBytes
                    ? formatBytes(hardware.totalRamBytes)
                    : 'Niet beschikbaar'
                }
              />
              <PocketKeyValue
                label="RAM beschikbaar"
                value={
                  hardware.availableRamBytes != null
                    ? formatBytes(hardware.availableRamBytes)
                    : 'Niet beschikbaar'
                }
              />
              <PocketKeyValue
                label="Vrije opslag"
                value={
                  hardware.freeStorageBytes != null
                    ? formatBytes(hardware.freeStorageBytes)
                    : 'Niet beschikbaar'
                }
              />
              <PocketKeyValue
                label="CPU-kernen"
                value={
                  hardware.cpuCores
                    ? String(hardware.cpuCores)
                    : 'Niet beschikbaar'
                }
              />
              <PocketKeyValue
                label="GPU"
                value={hardware.gpuLabel ?? 'Niet beschikbaar'}
              />
              <PocketKeyValue
                label="Acceleratie"
                value={hardware.hardwareAcceleration}
              />
              <PocketKeyValue
                label="Backend"
                value={hardware.gpuBackend ?? 'Niet beschikbaar'}
              />
            </>
          ) : (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingVertical: 6,
              }}>
              <ActivityIndicator size="small" color={p.accent} />
              <Text style={{color: p.textMuted, fontSize: 12.5}}>
                Systeeminformatie lezen…
              </Text>
            </View>
          )}
        </PocketCard>
        <Text
          style={{
            color: p.textFaint,
            fontSize: 11.5,
            lineHeight: 17,
            marginTop: 8,
          }}>
          Temperatuur van SoC of batterij is niet beschikbaar via React Native
          of llama.rn en wordt daarom niet getoond. Vrij RAM is een momentopname
          van het besturingssysteem.
        </Text>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Benchmark
        </Text>
        <PocketCard style={{gap: 10, marginTop: 8}}>
          <Text style={{color: p.textSecondary, fontSize: 13, lineHeight: 19}}>
            De benchmark draait één echte lokale generatie met een vaste
            Nederlandse prompt (maximaal 160 tokens, temperatuur 0,2). Er wordt
            niets gesimuleerd: ontbrekende timings blijven leeg.
          </Text>
          <PocketButton
            label={
              pocketStore.benchmarkBusy
                ? 'Benchmark loopt…'
                : latest
                  ? 'Benchmark opnieuw uitvoeren'
                  : 'Benchmark uitvoeren'
            }
            icon="performance"
            loading={pocketStore.benchmarkBusy}
            disabled={pocketStore.benchmarkBusy || !localReady}
            onPress={() => void runBenchmark()}
          />
          {!localReady ? (
            <Text style={{color: p.warning, fontSize: 12, lineHeight: 17}}>
              Laad eerst een lokaal model. Externe modellen worden niet
              gebenchmarkt.
            </Text>
          ) : null}
          <Text style={{color: p.textFaint, fontSize: 11.5, lineHeight: 17}}>
            Tokens/s komt uit de engine-timings van llama.rn. TTFT en totale
            duur worden met de systeemklok gemeten. Geheugen is een ruwe
            schatting: totaal RAM minus het laagst gemeten beschikbare
            systeem-RAM tijdens de run.
          </Text>
        </PocketCard>

        {latest ? (
          <PocketCard
            style={{
              marginTop: 10,
              gap: 7,
              borderColor: withAlpha(p.accent, 0.4),
            }}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
              <PocketIcon name="zap" size={17} color={p.accent} />
              <Text
                style={{
                  color: p.text,
                  fontSize: 14.5,
                  fontWeight: '700',
                  flex: 1,
                }}>
                Nieuwste meting
              </Text>
              <PocketBadge
                label={
                  latest.tokensPerSecond != null
                    ? `${formatNumber(latest.tokensPerSecond, 1)} tok/s`
                    : 'Geen tok/s'
                }
                tone={latest.tokensPerSecond != null ? 'success' : 'neutral'}
              />
            </View>
            <Text style={{color: p.textMuted, fontSize: 11.5}}>
              {formatDateTime(latest.createdAt)}
            </Text>
            {renderBenchmarkValues(latest)}
          </PocketCard>
        ) : null}

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Geschiedenis ({pocketStore.benchmarks.length})
        </Text>
        <View style={{gap: 9, marginTop: 8}}>
          {pocketStore.benchmarks.length === 0 ? (
            <PocketEmpty
              icon="performance"
              title="Nog geen metingen"
              message="Voer een benchmark uit om echte tokens/s, TTFT en generatieduur van het actieve model op dit toestel te meten."
            />
          ) : (
            pocketStore.benchmarks.map(run => (
              <PocketCard key={run.id} style={{padding: 13, gap: 7}}>
                <View
                  style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                  <View style={{flex: 1}}>
                    <Text
                      numberOfLines={1}
                      style={{
                        color: p.text,
                        fontSize: 13.5,
                        fontWeight: '700',
                      }}>
                      {run.modelName}
                    </Text>
                    <Text
                      style={{
                        color: p.textMuted,
                        fontSize: 11.5,
                        marginTop: 2,
                      }}>
                      {formatDateTime(run.createdAt)} ·{' '}
                      {formatRelative(run.createdAt)}
                    </Text>
                  </View>
                  <PocketIconButton
                    icon="trash"
                    accessibilityLabel="Meting verwijderen"
                    tone="danger"
                    size={32}
                    onPress={() => pocketStore.deleteBenchmark(run.id)}
                  />
                </View>
                <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 6}}>
                  <PocketBadge
                    label={
                      run.tokensPerSecond != null
                        ? `${formatNumber(run.tokensPerSecond, 1)} tok/s`
                        : 'tok/s onbekend'
                    }
                    tone={run.tokensPerSecond != null ? 'accent' : 'neutral'}
                  />
                  <PocketBadge label={formatDuration(run.durationMs)} />
                  {run.timeToFirstTokenMs != null ? (
                    <PocketBadge
                      label={`TTFT ${formatDuration(run.timeToFirstTokenMs)}`}
                    />
                  ) : null}
                  {run.generatedTokens != null ? (
                    <PocketBadge label={`${run.generatedTokens} tokens`} />
                  ) : null}
                </View>
                <Text
                  style={{color: p.textMuted, fontSize: 11.5, lineHeight: 16}}>
                  {run.method}
                </Text>
              </PocketCard>
            ))
          )}
        </View>

        <Text
          style={{
            color: p.text,
            fontSize: 15,
            fontWeight: '700',
            marginTop: 20,
          }}>
          Downloads ({activeDownloads.length})
        </Text>
        <View style={{gap: 9, marginTop: 8}}>
          {activeDownloads.length === 0 ? (
            <Text style={{color: p.textMuted, fontSize: 12.5, lineHeight: 18}}>
              Geen actieve modeldownloads.
            </Text>
          ) : (
            activeDownloads.map(job => (
              <PocketCard key={job.modelId} style={{gap: 8, padding: 13}}>
                <View
                  style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: p.text,
                      fontSize: 13.5,
                      fontWeight: '700',
                      flex: 1,
                    }}>
                    {job.model.name}
                  </Text>
                  <Text
                    style={{color: p.accent, fontSize: 12, fontWeight: '700'}}>
                    {Math.round(job.progress * 100)}%
                  </Text>
                </View>
                <PocketProgressBar progress={job.progress} />
                <Text style={{color: p.textMuted, fontSize: 11.5}}>
                  {formatBytes(job.bytesDownloaded)}
                  {job.bytesTotal > 0
                    ? ` / ${formatBytes(job.bytesTotal)}`
                    : ''}
                  {job.speedLabel ? ` · ${job.speedLabel}` : ''}
                  {job.etaLabel ? ` · ${job.etaLabel}` : ''}
                </Text>
              </PocketCard>
            ))
          )}
          <PocketButton
            label="Modelbeheer openen"
            icon="models"
            variant="secondary"
            small
            onPress={() => navigation.navigate(ROUTES.MODELS)}
          />
        </View>

        <View style={{height: 12}} />
        <PocketButton
          label="Privacy en netwerklog"
          icon="privacy"
          variant="ghost"
          small
          onPress={() => navigation.navigate(POCKET_ROUTES.PRIVACY)}
        />
      </PocketScrollBody>
    </PocketScreen>
  );
});
