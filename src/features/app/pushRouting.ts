import type { Href } from 'expo-router';

/**
 * Isi `data` push dari BE (`hacktive-be-core` notifications.service, `sendExpoPushMessages`):
 * `{ notificationId, category, eventType, referenceType, referenceId, metadata }`.
 * Semua field dianggap opsional karena payload bisa datang dari sumber lain (mis. Expo push tool).
 */
export interface PushData {
  notificationId?: number;
  referenceType?: string | null;
  referenceId?: string | number | null;
}

/** Baca `data` mentah notifikasi menjadi `PushData` yang aman dipakai. */
export function parsePushData(raw: unknown): PushData {
  if (!raw || typeof raw !== 'object') return {};
  const d = raw as Record<string, unknown>;
  const id = typeof d.notificationId === 'number' ? d.notificationId : Number(d.notificationId);
  const ref = d.referenceId;
  return {
    notificationId: Number.isInteger(id) && id > 0 ? id : undefined,
    referenceType: typeof d.referenceType === 'string' ? d.referenceType : null,
    referenceId: typeof ref === 'string' || typeof ref === 'number' ? ref : null,
  };
}

/**
 * Tujuan saat notifikasi diketuk, sama dengan aturan inbox (M-11): transaksi → struk (M-12),
 * mandat → detail langganan (M-09), selain itu → inbox.
 */
export function hrefForPush(data: PushData): Href {
  const ref = data.referenceId === null || data.referenceId === undefined ? '' : String(data.referenceId).trim();
  const validRef = /^[1-9]\d*$/.test(ref);
  if (validRef && data.referenceType === 'TRANSACTION') return { pathname: '/subsync/receipt/[txId]', params: { txId: ref } };
  if (validRef && data.referenceType === 'MANDATE') return { pathname: '/subsync/[mandateId]', params: { mandateId: ref } };
  return '/subsync/notifications';
}
