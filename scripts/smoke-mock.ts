// Smoke test lapisan mock (Fase 0/1): jalankan `npm run smoke:mock`. Modul native di-stub lewat scripts/stubs.
import { mockRepos as r } from '../src/mocks/repos.mock';
import { store, setScenario, resetMock } from '../src/mocks/store';
import { setOnSessionExpiredHandler } from '../src/api/session';
import { setNowOverride } from '../src/utils/clock';
import { formatRp, formatPercentChange } from '../src/utils/money';
import { formatDate, clampBillingDay, nextDueDate, relativeTime } from '../src/utils/date';
import { toReminderChoice, fromReminderChoice } from '../src/utils/reminder';

store.latencyScale = 0;
let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got=' + JSON.stringify(got) + ' want=' + JSON.stringify(want))); };
const throwsCode = async (name: string, fn: () => Promise<unknown>, code: string) => { try { await fn(); eq(name, 'no error', code); } catch (e: any) { eq(name, e.code, code); } };

(async () => {
  // utils
  eq('formatRp', formatRp('1623990.00'), 'Rp1.623.990');
  eq('formatRp signed', formatRp('12000', { sign: true }), '+Rp12.000');
  eq('percent', formatPercentChange('59000', '71000'), '20,3%');
  eq('clamp feb', clampBillingDay(2026, 2, 31), 28);
  eq('clamp leap', clampBillingDay(2028, 2, 31), 29);
  eq('formatDate wib', formatDate('2026-12-01T20:00:00.000Z'), '2 Des 2026');
  eq('formatDate key', formatDate('2026-12-25'), '25 Des 2026');
  setNowOverride(new Date('2026-12-02T07:02:00.000Z'));
  eq('nextDue same month', nextDueDate(25, new Date('2026-12-02T07:02:00.000Z')), '2026-12-25');
  eq('nextDue wraps', nextDueDate(1, new Date('2026-12-02T07:02:00.000Z')), '2027-01-01');
  eq('relative', relativeTime('2026-12-02T05:00:00.000Z', new Date('2026-12-02T07:02:00.000Z')), '2 jam lalu');
  eq('reminder off', toReminderChoice(3, false), 'off');
  eq('reminder 2', toReminderChoice(2, true), '2');
  eq('reminder from off', fromReminderChoice('off', 2), { daysBefore: 2, isEnabled: false });

  // auth
  await throwsCode('login wrong pw', () => r.auth.login({ email: 'dimas.aditya@gmail.com', password: 'x' }), 'INVALID_CREDENTIALS');
  const login = await r.auth.login({ email: 'dimas.aditya@gmail.com', password: 'Password123!' });
  eq('login user', login.user.fullName, 'Dimas Aditya');
  eq('no password leak', 'password' in login.user, false);

  // baseline seed parity
  const subs = await r.subscriptions.list();
  eq('dimas mandates', subs.map((m) => m.billerCode), ['SPOTIFY_PREM', 'NETFLIX_STD']);
  const cal = await r.subscriptions.getCalendar('2026-12');
  eq('calendar total', [cal.totalEstimatedCommitment, cal.totalEstimatedFees, cal.totalEstimatedWithFees, cal.activeCount], ['240990.00', '3500.00', '244490.00', 2]);
  eq('calendar due', cal.items.map((i) => i.effectiveDueDate), ['2026-12-25', '2026-12-28']);
  eq('paid pct baseline', [cal.totalPaid, cal.paidPercent], ['0.00', 0]);
  eq('funding ok', cal.fundingSummary?.isSufficient, true);
  const feb = await r.subscriptions.getCalendar('2027-02');
  eq('feb clamp', feb.items.map((i) => i.effectiveDueDate), ['2027-02-25', '2027-02-28']);
  await throwsCode('bad month', () => r.subscriptions.getCalendar('2026-13'), 'VALIDATION_ERROR');

  // billers + inquiry
  const act = await r.billers.list();
  eq('active billers', act.items.length, 4);
  await throwsCode('bad ref', () => r.billers.inquiry(1, 'dimas@'), 'INVALID_CUSTOMER_REF');
  const inq = await r.billers.inquiry(1, 'dimas.aditya@gmail.com');
  eq('inquiry', [inq.amount, inq.bniFee, inq.totalPayable, inq.customerName], ['54990.00', '1500.00', '56490.00', 'DIMAS ADITYA']);

  // register: duplicate, new, terminate, re-register
  await throwsCode('dup existing', () => r.subscriptions.register({ accountId: 1, billerId: 1, customerRefNumber: 'dimas.aditya@gmail.com', billingCycleDay: 25, biometricAuth: { deviceId: 'd', challenge: 'c', signature: 's' } }), 'MANDATE_ALREADY_EXISTS');
  const created = await r.subscriptions.register({ accountId: 1, billerId: 1, customerRefNumber: 'other@mail.com', billingCycleDay: 31, biometricAuth: { deviceId: 'd', challenge: 'c', signature: 's' } });
  eq('created', [created.status, created.isBiometricVerified, created.mandateNumber], ['ACTIVE', true, 'MDT-20261202-0004']);
  eq('created in list', (await r.subscriptions.list()).length, 3);
  await r.subscriptions.updateStatus(created.mandateId, 'PAUSED');
  const calP = await r.subscriptions.getCalendar('2026-12');
  eq('paused excluded from totals', [calP.activeCount, calP.items.find((i) => i.mandateId === created.mandateId)?.paymentStatus], [2, 'PAUSED']);
  await r.subscriptions.updateStatus(created.mandateId, 'TERMINATED');
  await throwsCode('terminated is final', () => r.subscriptions.updateStatus(created.mandateId, 'ACTIVE'), 'MANDATE_TERMINATED');
  const re = await r.subscriptions.register({ accountId: 1, billerId: 1, customerRefNumber: 'other@mail.com', billingCycleDay: 10, biometricAuth: { deviceId: 'd', challenge: 'c', signature: 's' } });
  eq('re-register reactivates same id', [re.mandateId, re.status], [created.mandateId, 'ACTIVE']);

  // scenarios
  resetMock(); store.latencyScale = 0; await r.auth.login({ email: 'dimas.aditya@gmail.com', password: 'Password123!' });
  setScenario('priceHike', true); setScenario('inactivity', true);
  const nf = (await r.subscriptions.list()).find((m) => m.billerCode === 'NETFLIX_STD')!;
  eq('hike view', [nf.priceHike?.increasePercent, nf.isInactive, nf.inactiveDays], ['21,0%', true, 50]);
  const calH = await r.subscriptions.getCalendar('2026-12');
  eq('hike delta', [calH.totalEstimatedWithFees, calH.previousMonthTotal, calH.deltaFromPreviousMonth], ['283490.00', '244490.00', '39000.00']);
  const inbox = await r.notifications.list();
  eq('inbox types', inbox.items.map((n) => n.eventType).sort(), ['DEBIT_SUCCESS', 'INACTIVITY_ALERT', 'MANDATE_REMINDER', 'PRICE_HIKE_ALERT']);
  eq('unread', inbox.unreadCount, 3);
  await r.notifications.markRead(9001);
  eq('markRead generated', (await r.notifications.list()).unreadCount, 2);
  const all = await r.notifications.markAllRead('SUBSCRIPTION');
  eq('markAll category', all, { updatedCount: 2, unreadCount: 0 });
  await r.subscriptions.acknowledgePriceHike(nf.mandateId);
  const nf2 = (await r.subscriptions.list()).find((m) => m.billerCode === 'NETFLIX_STD')!;
  eq('ack clears hike', [nf2.priceHike, nf2.lastDetectedAmount], [null, '225000.00']);

  // low balance / ratna
  resetMock(); store.latencyScale = 0; await r.auth.login({ email: 'ratna.sari@gmail.com', password: 'Password123!' });
  setScenario('lowBalance', true);
  const calR = await r.subscriptions.getCalendar('2026-12');
  eq('ratna shortfall', [calR.fundingSummary?.isSufficient, calR.fundingSummary?.shortfall, calR.totalEstimatedWithFees], [false, '652500.00', '1852500.00']);
  const txR = await r.transactions.list();
  eq('ratna retry tx', txR.items.map((t) => t.status), ['RETRY_QUEUE']);
  const rc = await r.transactions.getReceipt(2);
  eq('receipt', [rc.accountType, rc.billingCycleDay, rc.totalDebited], ['BNI TAPLUS BISNIS', 20, '1852500.00']);
  await throwsCode('other user tx', async () => { await r.auth.login({ email: 'dimas.aditya@gmail.com', password: 'Password123!' }); await r.transactions.getReceipt(2); }, 'TRANSACTION_NOT_FOUND');

  // error scenarios + prefs
  setScenario('billerTimeout', true);
  await throwsCode('timeout', () => r.billers.inquiry(1, 'dimas.aditya@gmail.com'), 'PARTNER_TIMEOUT');
  setScenario('billerTimeout', false); setScenario('maintenanceBiller', true);
  eq('maintenance list', (await r.billers.list({ status: 'MAINTENANCE' })).items.map((b) => b.billerCode), ['VIDIO_PLAT']);
  await throwsCode('maintenance inquiry', () => r.billers.inquiry(5, 'a@b.co'), 'BILLER_IN_MAINTENANCE');
  setScenario('hideMandates', true);
  eq('empty state', (await r.subscriptions.list()).length, 0);
  await throwsCode('pref invalid', () => r.notifications.updatePreferences({ daysBefore: 20, isEnabled: true, alertOnPriceHike: true }), 'VALIDATION_ERROR');
  const up = await r.notifications.updatePreferences({ daysBefore: 7, isEnabled: false, alertOnPriceHike: false });
  eq('pref saved', [up.daysBefore, up.isEnabled], [7, false]);
  setScenario('history', true);
  eq('history count', (await r.transactions.list({ limit: 50 })).meta.total, 1 + 0);

  // MX-1 / MX-2: koneksi putus & sesi berakhir
  resetMock(); store.latencyScale = 0;
  await r.auth.login({ email: 'dimas.aditya@gmail.com', password: 'Password123!' });
  setScenario('offline', true);
  await throwsCode('offline accounts', () => r.accounts.list(), 'NETWORK_ERROR');
  await throwsCode('offline mandates', () => r.subscriptions.list(), 'NETWORK_ERROR');
  setScenario('offline', false);
  eq('online again', (await r.accounts.list()).length > 0, true);
  let expiredCalls = 0;
  setOnSessionExpiredHandler(() => { expiredCalls++; });
  setScenario('sessionExpired', true);
  await throwsCode('session expired', () => r.subscriptions.list(), 'UNAUTHORIZED');
  eq('expired handler fired once', expiredCalls, 1);
  eq('expired scenario is one-shot', store.scenarios.sessionExpired, false);

  console.log(fails === 0 ? '\nALL PASS' : '\n' + fails + ' FAILED');
  process.exit(fails ? 1 : 0);
})();
