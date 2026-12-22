import * as Location from 'expo-location';
import { locateUser, type LocateOptions, type LocateResult, type LocationApi } from '../features/content/locate';

/** Posisi terakhir dari sistem hanya dipakai bila umurnya di bawah ini, supaya hasil langsung muncul. */
const LAST_KNOWN_MAX_AGE_MS = 5 * 60 * 1000;

const api: LocationApi = {
  // Hanya izin saat aplikasi dipakai; tidak pernah meminta lokasi latar belakang.
  requestPermission: async () => {
    const p = await Location.requestForegroundPermissionsAsync();
    return { granted: p.granted, canAskAgain: p.canAskAgain, precise: p.android?.accuracy !== 'coarse' && p.ios?.accuracy !== 'reduced' };
  },
  servicesEnabled: () => Location.hasServicesEnabledAsync(),
  lastKnown: async (maxErrorM) => (await Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE_MS, requiredAccuracy: maxErrorM }))?.coords ?? null,
  // Android: tanpa dialog "Location Accuracy" dari Google, yang meminta persetujuan berbagi data sensor. `High` supaya
  // GPS tetap dipakai pada HP yang mematikan opsi itu.
  current: async () => (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false })).coords,
};

export function locate(options?: Pick<LocateOptions, 'fresh'>): Promise<LocateResult> {
  return locateUser(api, options);
}
