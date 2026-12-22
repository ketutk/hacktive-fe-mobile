import { createContext, useContext } from 'react';
import { SCREEN_PADDING, space } from '../../theme';

/**
 * Kontrak jarak isi layar yang dipasang `ScreenTemplate` dan dibaca organism daftar (FlatList) di mode `static`.
 * Sengaja di luar folder `templates/`: organism cukup mengenal kontrak ini, tidak perlu mengimpor template
 * (arah dependensi tetap template → organism, bukan sebaliknya).
 */
export interface ScreenLayout {
  horizontal: number;
  top: number;
  bottom: number;
  gap: number;
}

export const DEFAULT_SCREEN_LAYOUT: ScreenLayout = { horizontal: SCREEN_PADDING, top: 0, bottom: space[6], gap: space[4] };

export const ScreenLayoutContext = createContext<ScreenLayout>(DEFAULT_SCREEN_LAYOUT);

/** Dibaca organism daftar agar padding FlatList sama dengan layar `scroll`. */
export const useScreenLayout = () => useContext(ScreenLayoutContext);
