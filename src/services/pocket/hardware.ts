import {Platform} from 'react-native';
import DeviceInfo from 'react-native-device-info';

import NativeHardwareInfo from '../../specs/NativeHardwareInfo';
import {formatBytes} from '../../utils/pocketFormat';

/**
 * Conservative, transparent model-fit estimates.
 *
 * These are estimates, not benchmarks. They use the device's total/available
 * memory, free storage and the model file size, plus a fixed overhead and a
 * KV-cache allowance. The real fit still depends on the GGUF architecture,
 * context length, backend and thermal state. The UI labels every result as an
 * estimate and never promises tokens per second.
 */

export type FitVerdict = 'good' | 'limited' | 'not_recommended' | 'unknown';

export interface HardwareProfile {
  platform: 'ios' | 'android' | 'other';
  deviceName: string;
  modelLabel: string;
  osVersion: string;
  totalRamBytes: number | null;
  availableRamBytes: number | null;
  freeStorageBytes: number | null;
  cpuCores: number | null;
  chipset: string | null;
  gpuLabel: string | null;
  gpuBackend: string | null;
  hardwareAcceleration: string;
}

export interface ModelFitInput {
  sizeBytes: number;
  /** Optional known model context limit. */
  maxContextTokens?: number;
  /** Quantization label from the filename/metadata, if known. */
  quantization?: string;
  multimodal?: boolean;
}

export interface ModelFitEstimate {
  verdict: FitVerdict;
  label: string;
  reasons: string[];
  estimatedMemoryBytes: number | null;
  recommendedContextTokens: number | null;
  /** Estimated share of total RAM the loaded model would use. */
  ramShare: number | null;
  storageFits: boolean | null;
  assumptions: string;
}

const MB = 1024 * 1024;
const CONTEXT_LADDER = [2048, 4096, 8192, 16384, 32768];

function estimateKvCacheBytes(
  contextTokens: number,
  modelSizeBytes: number,
): number {
  // KV cache scales with layers × width × context. Without GGUF metadata, the
  // file size is the only proxy we have. These coefficients are deliberately
  // conservative; the real llama.rn memory estimator takes over once a model
  // is downloaded and its GGUF header is read.
  const sizeBand =
    modelSizeBytes < 900 * MB
      ? 0.07
      : modelSizeBytes < 2.5 * 1024 * MB
        ? 0.11
        : 0.16;
  return Math.round(contextTokens * sizeBand * 1024);
}

export function estimateMemoryBytes(
  sizeBytes: number,
  contextTokens = 4096,
  platform: HardwareProfile['platform'] = 'other',
): number {
  const weightsFactor = platform === 'ios' ? 1.08 : 1.14;
  const overhead = 380 * MB;
  return Math.round(
    sizeBytes * weightsFactor +
      overhead +
      estimateKvCacheBytes(contextTokens, sizeBytes),
  );
}

export function quantLabelFromFilename(name: string): string | undefined {
  const match = name.match(
    /(IQ\d(?:_[A-Z0-9]+)*|Q\d(?:_[A-Z0-9]+)*|F16|F32|BF16|Q8_0)/i,
  );
  return match ? match[0].toUpperCase() : undefined;
}

export function classifyModelFit(
  input: ModelFitInput,
  profile: HardwareProfile,
  requestedContextTokens?: number,
): ModelFitEstimate {
  const assumptions =
    'Schatting: bestandsgrootte × 1,08–1,14 + circa 380 MB runtime + geschatte KV-cache. Geen gemeten snelheid.';
  const {sizeBytes} = input;
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || !profile.totalRamBytes) {
    return {
      verdict: 'unknown',
      label: 'Onbekend',
      reasons: [
        'Er is te weinig systeeminformatie beschikbaar om een inschatting te maken.',
      ],
      estimatedMemoryBytes: null,
      recommendedContextTokens: null,
      ramShare: null,
      storageFits: profile.freeStorageBytes === null ? null : true,
      assumptions,
    };
  }

  const totalRam = profile.totalRamBytes;
  const context = Math.max(1024, requestedContextTokens ?? 4096);
  const estimated = estimateMemoryBytes(sizeBytes, context, profile.platform);
  const usableTarget = totalRam * 0.6;
  const tightLimit = totalRam * 0.78;
  const ramShare = estimated / totalRam;
  const reasons: string[] = [];

  const storageFits =
    profile.freeStorageBytes === null
      ? null
      : sizeBytes * 1.08 <= profile.freeStorageBytes;
  if (storageFits === false) {
    reasons.push(
      `Niet genoeg vrije opslag: ${formatBytes(sizeBytes * 1.08)} nodig, ${formatBytes(
        profile.freeStorageBytes,
      )} vrij.`,
    );
  }

  const availableBudget = profile.availableRamBytes
    ? Math.max(profile.availableRamBytes, totalRam * 0.35)
    : usableTarget;
  const budget = Math.min(usableTarget, availableBudget);

  let verdict: FitVerdict;
  if (estimated <= budget && storageFits !== false) {
    verdict = 'good';
    reasons.unshift(
      `Geschat geheugen (${formatBytes(estimated)} bij ${context} tokens) past binnen circa 60% van het RAM (${formatBytes(
        totalRam,
      )}).`,
    );
  } else if (estimated <= tightLimit && storageFits !== false) {
    verdict = 'limited';
    reasons.unshift(
      `Het model kan passen, maar gebruikt naar schatting ${formatBytes(
        estimated,
      )} (${Math.round(ramShare * 100)}% van het RAM). Andere apps en de contextgrootte kunnen het laden verstoren.`,
    );
  } else {
    verdict = 'not_recommended';
    reasons.unshift(
      `Te zwaar voor dit toestel: naar schatting ${formatBytes(estimated)} nodig bij ${context} tokens, terwijl ongeveer ${formatBytes(
        tightLimit,
      )} veilig beschikbaar is.`,
    );
  }

  if (!profile.availableRamBytes) {
    reasons.push(
      'Vrij RAM-geheugen kon niet worden gelezen; de schatting gebruikt alleen totaal RAM.',
    );
  }

  // Largest context ladder rung that stays inside the same budget.
  const maxContext =
    (input.maxContextTokens ?? 131072) >= 2048
      ? (input.maxContextTokens ?? 131072)
      : 2048;
  let recommendedContext: number | null = null;
  if (verdict !== 'not_recommended') {
    for (const rung of CONTEXT_LADDER) {
      if (rung > maxContext) {
        break;
      }
      const need = estimateMemoryBytes(sizeBytes, rung, profile.platform);
      if (
        need <= usableTarget &&
        need <= (profile.availableRamBytes ?? usableTarget) * 1.05
      ) {
        recommendedContext = rung;
      }
    }
    if (recommendedContext === null) {
      recommendedContext = Math.min(2048, maxContext);
    }
  }

  return {
    verdict,
    label:
      verdict === 'good'
        ? 'Geschikt'
        : verdict === 'limited'
          ? 'Mogelijk beperkt'
          : verdict === 'not_recommended'
            ? 'Niet aanbevolen'
            : 'Onbekend',
    reasons,
    estimatedMemoryBytes: estimated,
    recommendedContextTokens: recommendedContext,
    ramShare,
    storageFits,
    assumptions,
  };
}

export function gpuAccelerationLabel(
  platform: HardwareProfile['platform'],
): string {
  if (platform === 'ios') {
    return 'llama.cpp via llama.rn; Metal/GPU-offload waar de build dit ondersteunt; CPU-fallback';
  }
  if (platform === 'android') {
    return 'llama.cpp via llama.rn; OpenCL/Adreno-offload waar ondersteund; CPU-fallback';
  }
  return 'llama.cpp via llama.rn; CPU-fallback';
}

export async function readHardwareProfile(): Promise<HardwareProfile> {
  const platform: HardwareProfile['platform'] =
    Platform.OS === 'ios'
      ? 'ios'
      : Platform.OS === 'android'
        ? 'android'
        : 'other';

  const safe = async <T>(work: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await work();
    } catch {
      return fallback;
    }
  };

  const [
    deviceName,
    modelLabel,
    osVersion,
    totalRamBytes,
    freeStorageBytes,
    availableRamBytes,
    cpuInfo,
    gpuInfo,
    chipsetRaw,
  ] = await Promise.all([
    safe(() => Promise.resolve(DeviceInfo.getDeviceName()), 'Onbekend toestel'),
    safe(() => Promise.resolve(DeviceInfo.getModel()), 'Onbekend model'),
    safe(() => Promise.resolve(DeviceInfo.getSystemVersion()), '—'),
    safe(() => DeviceInfo.getTotalMemory(), null as number | null),
    safe(
      () => DeviceInfo.getFreeDiskStorage('important'),
      null as number | null,
    ),
    safe(() => NativeHardwareInfo.getAvailableMemory(), null as number | null),
    safe(() => NativeHardwareInfo.getCPUInfo(), null),
    safe(() => NativeHardwareInfo.getGPUInfo(), null),
    safe(
      () =>
        NativeHardwareInfo.getChipset
          ? NativeHardwareInfo.getChipset()
          : Promise.resolve(null),
      null as string | null,
    ),
  ]);

  const gpuLabel = gpuInfo
    ? [gpuInfo.gpuType, gpuInfo.renderer].filter(Boolean).join(' · ') || null
    : null;
  const gpuBackend = gpuInfo
    ? platform === 'ios'
      ? 'Metal (via llama.cpp)'
      : gpuInfo.supportsOpenCL
        ? 'OpenCL (via llama.cpp)'
        : gpuInfo.hasAdreno
          ? 'Adreno GPU aanwezig; OpenCL niet bevestigd'
          : 'CPU-fallback'
    : null;

  return {
    platform,
    deviceName,
    modelLabel,
    osVersion,
    totalRamBytes,
    availableRamBytes,
    freeStorageBytes,
    cpuCores: cpuInfo?.cores ?? null,
    chipset: chipsetRaw ?? cpuInfo?.socModel ?? null,
    gpuLabel,
    gpuBackend,
    hardwareAcceleration: gpuAccelerationLabel(platform),
  };
}

export function formatHardwareSummary(profile: HardwareProfile): string {
  const parts: string[] = [profile.deviceName];
  if (profile.totalRamBytes) {
    parts.push(`${formatBytes(profile.totalRamBytes)} RAM`);
  }
  if (profile.freeStorageBytes !== null) {
    parts.push(`${formatBytes(profile.freeStorageBytes)} vrij`);
  }
  return parts.join(' · ');
}
