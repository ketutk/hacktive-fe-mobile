import { useMemo } from 'react';
import { dueWithin, lowFundsAlerts, todayKey, windowSpansNextMonth, type LowFundsAlert } from '../features/subsync/derive';
import { getNow } from '../utils/clock';
import { monthKey, shiftMonth, toWib } from '../utils/date';
import { useAccounts, useCalendar, useMandates } from './queries';

/** Jendela pengingat saldo kurang, sama dengan "Segera didebet" di Ringkasan (M03-4). */
export const LOW_FUNDS_WINDOW_DAYS = 7;

/** Pengingat saldo kurang untuk debet 7 hari ke depan (Beranda, Ringkasan, Detail). Memakai cache kueri yang sama. */
export function useLowFunds(): LowFundsAlert[] {
  const now = getNow();
  const today = todayKey(now);
  const t = toWib(now);
  const spans = windowSpansNextMonth(today, LOW_FUNDS_WINDOW_DAYS);
  const cal = useCalendar();
  const nextCal = useCalendar(shiftMonth(monthKey(t.year, t.month), 1), { enabled: spans });
  const mandates = useMandates();
  const accounts = useAccounts();
  return useMemo(() => {
    const items = [...(cal.data?.items ?? []), ...(spans ? nextCal.data?.items ?? [] : [])];
    return lowFundsAlerts(
      dueWithin(items, today, LOW_FUNDS_WINDOW_DAYS),
      (id) => mandates.data?.find((m) => m.mandateId === id)?.accountId,
      (id) => accounts.data?.find((a) => a.accountId === id)?.balance
    );
  }, [cal.data, nextCal.data, spans, today, mandates.data, accounts.data]);
}
