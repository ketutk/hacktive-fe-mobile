import * as Location from 'expo-location';
import { locateUser, type LocateResult, type LocationApi } from '../features/content/locate';

/** Posisi terakhir dari sistem dipakai bila umurnya < 5 menit dan akurasinya < 500 m, supaya hasil langsung muncul. */
const LAST_KNOWN = { maxAge: 5 * 60 * 1000, requiredAccuracy: 500 };

const api: LocationApi = {
  // Hanya izin saat aplikasi dipakai; tidak pernah meminta lokasi latar belakang.
  requestPermission: () => Location.requestForegroundPermissionsAsync(),
  servicesEnabled: () => Location.hasServicesEnabledAsync(),
  lastKnown: async () => (await Location.getLastKnownPositionAsync(LAST_KNOWN))?.coords ?? null,
  // Android: tanpa dialog "Location Accuracy" dari Google, yang meminta persetujuan berbagi data sensor. `High` supaya
  // GPS tetap dipakai pada HP yang mematikan opsi itu.
  current: async () => (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false })).coords,
};

export function locate(): Promise<LocateResult> {
  return locateUser(api);
}
