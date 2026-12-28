/**
 * POCKET AI design tokens.
 *
 * These tokens are independent from the legacy PocketPal theme. The POCKET
 * shell uses them directly, while legacy PocketPal screens keep using the
 * existing token pipeline. Both surfaces share one `uiStore.colorScheme` so
 * the Appearance setting stays consistent across the whole app.
 */

export type PocketAccentId = 'violet' | 'aurora' | 'blue' | 'ember' | 'mint';

export interface PocketAccent {
  id: PocketAccentId;
  label: string;
  primary: string;
  secondary: string;
}

export const POCKET_ACCENTS: Record<PocketAccentId, PocketAccent> = {
  violet: {
    id: 'violet',
    label: 'Violet',
    primary: '#8B5CF6',
    secondary: '#6366F1',
  },
  aurora: {
    id: 'aurora',
    label: 'Aurora',
    primary: '#A855F7',
    secondary: '#38BDF8',
  },
  blue: {
    id: 'blue',
    label: 'Ocean',
    primary: '#3B82F6',
    secondary: '#22D3EE',
  },
  ember: {
    id: 'ember',
    label: 'Ember',
    primary: '#F97316',
    secondary: '#FB7185',
  },
  mint: {
    id: 'mint',
    label: 'Mint',
    primary: '#10B981',
    secondary: '#2DD4BF',
  },
};

export const POCKET_ACCENT_LIST: PocketAccent[] = Object.values(POCKET_ACCENTS);

export function normalizeAccent(value: unknown): PocketAccentId {
  return typeof value === 'string' && value in POCKET_ACCENTS
    ? (value as PocketAccentId)
    : 'violet';
}

/** Convert a #RRGGBB colour plus alpha to an rgba() string. */
export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) {
    return hex;
  }
  const red = parseInt(clean.slice(0, 2), 16);
  const green = parseInt(clean.slice(2, 4), 16);
  const blue = parseInt(clean.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${Math.max(0, Math.min(1, alpha))})`;
}

export interface PocketPalette {
  mode: 'dark' | 'light';
  accentId: PocketAccentId;
  accent: string;
  accentSecondary: string;
  accentSoft: string;
  accentSofter: string;
  bg: string;
  bgElevated: string;
  surface: string;
  surfaceRaised: string;
  surfaceInset: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  textFaint: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  overlay: string;
  white: string;
  black: string;
  onAccent: string;
}

export function buildPocketTheme(
  accentId: PocketAccentId = 'violet',
  mode: 'dark' | 'light' = 'dark',
): PocketPalette {
  const accent = POCKET_ACCENTS[accentId] ?? POCKET_ACCENTS.violet;

  if (mode === 'light') {
    return {
      mode,
      accentId: accent.id,
      accent: accent.primary,
      accentSecondary: accent.secondary,
      accentSoft: withAlpha(accent.primary, 0.12),
      accentSofter: withAlpha(accent.primary, 0.06),
      bg: '#F5F4FA',
      bgElevated: '#EEECF7',
      surface: '#FFFFFF',
      surfaceRaised: '#FFFFFF',
      surfaceInset: '#F1F0F7',
      border: 'rgba(17, 16, 27, 0.08)',
      borderStrong: 'rgba(17, 16, 27, 0.16)',
      text: '#14131D',
      textSecondary: '#444256',
      textMuted: '#6F6C84',
      textFaint: '#9996AA',
      success: '#059669',
      successSoft: 'rgba(5, 150, 105, 0.12)',
      warning: '#B45309',
      warningSoft: 'rgba(180, 83, 9, 0.12)',
      danger: '#DC2626',
      dangerSoft: 'rgba(220, 38, 38, 0.1)',
      info: '#0284C7',
      infoSoft: 'rgba(2, 132, 199, 0.12)',
      overlay: 'rgba(17, 16, 27, 0.42)',
      white: '#FFFFFF',
      black: '#000000',
      onAccent: '#FFFFFF',
    };
  }

  return {
    mode,
    accentId: accent.id,
    accent: accent.primary,
    accentSecondary: accent.secondary,
    accentSoft: withAlpha(accent.primary, 0.16),
    accentSofter: withAlpha(accent.primary, 0.08),
    bg: '#07070B',
    bgElevated: '#0B0B11',
    surface: '#101017',
    surfaceRaised: '#16161F',
    surfaceInset: '#1B1B27',
    border: 'rgba(255, 255, 255, 0.075)',
    borderStrong: 'rgba(255, 255, 255, 0.16)',
    text: '#F6F5FB',
    textSecondary: '#C5C3D6',
    textMuted: '#9492A8',
    textFaint: '#656378',
    success: '#34D399',
    successSoft: 'rgba(52, 211, 153, 0.14)',
    warning: '#FBBF24',
    warningSoft: 'rgba(251, 191, 36, 0.14)',
    danger: '#FB7185',
    dangerSoft: 'rgba(251, 113, 133, 0.14)',
    info: '#38BDF8',
    infoSoft: 'rgba(56, 189, 248, 0.14)',
    overlay: 'rgba(0, 0, 0, 0.66)',
    white: '#FFFFFF',
    black: '#000000',
    onAccent: '#FFFFFF',
  };
}

export const POCKET_SPACING = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const POCKET_RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  xxl: 28,
  pill: 999,
} as const;

export const POCKET_GRADIENTS = {
  dark: ['#0B0B12', '#11101D', '#151024'] as const,
  card: ['#15131F', '#101017'] as const,
  aurora: ['#1E1640', '#111827'] as const,
};
