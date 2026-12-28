import {useMemo} from 'react';

import {uiStore} from '../store';
import {pocketStore} from '../store/PocketStore';
import {buildPocketTheme, type PocketPalette} from '../theme/pocket';

/** Reactive POCKET AI palette. Callers must be MobX observers to re-render. */
export function usePocketTheme(): PocketPalette {
  const accentId = pocketStore.preferences.accent;
  const mode = uiStore.colorScheme === 'light' ? 'light' : 'dark';
  return useMemo(() => buildPocketTheme(accentId, mode), [accentId, mode]);
}
