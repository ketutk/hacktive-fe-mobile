// Smoke test lapisan mock (Fase 0/1): jalankan `npm run smoke:mock`. Modul native di-stub lewat scripts/stubs.
import { mockRepos as r } from '../src/mocks/repos.mock';
import { store, setScenario, resetMock, setLatencyScale } from '../src/mocks/store';
import { setOnSessionExpiredHandler } from '../src/api/session';
import { setNowOverride } from '../src/utils/clock';
import { formatRp, formatPercent, formatPercentChange } from '../src/utils/money';
import { formatDate, clampBillingDay, nextDueDate, relativeTime } from '../src/utils/date';
import { toReminderChoice, fromReminderChoice } from '../src/utils/reminder';
import { resolveMockModules, resolveUseMock } from '../src/data/config';
import { errorMessage, isFieldError } from '../src/utils/errors';
import { ApiError } from '../src/api/errors';
import { failureLabel, isInsufficient, mandateNumberOf, receiptNumber } from '../src/features/subsync/history';
import { hrefForPush, parsePushData } from '../src/features/app/pushRouting';
import { tokenStorage } from '../src/services/token-storage';
import * as SecureStore from 'expo-secure-store';
import { contactHref, normalizeEmail, normalizePhone, parseBanner, parseContact, parseFaq, parseLocation, toDateValue } from '../src/features/content/validate';
import { parseContent } from '../src/features/content/select';
import { locateUser, type LocationApi } from '../src/features/content/locate';
import { DEFAULT_CONTENT } from '../src/features/content/defaults';
import { SAMPLE_LOCATIONS } from '../src/features/content/sample-locations';
import { distanceMeters, formatDistance, isOutOfCoverage, nearbyLocations, routeHref } from '../src/features/content/nearby';
import { readFirebaseConfig, resolveRemoteContentEnabled } from '../src/features/content/config';
import { ContentTimeoutError, createRemoteContentService, type RemoteContentSource } from '../src/services/remote-content.service';

setLatencyScale(0);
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
  resetMock(); // seed relatif terhadap jam override, bukan jam asli saat modul dimuat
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
  await throwsCode('terminated is final', () => r.subscriptions.updateStatus(created.mandateId, 'ACTIVE'), 'MANDATE_TERMINATED_IRREVERSIBLE');
  const re = await r.subscriptions.register({ accountId: 1, billerId: 1, customerRefNumber: 'other@mail.com', billingCycleDay: 10, biometricAuth: { deviceId: 'd', challenge: 'c', signature: 's' } });
  eq('re-register reactivates same id', [re.mandateId, re.status], [created.mandateId, 'ACTIVE']);

  // scenarios
  resetMock(); setLatencyScale(0); await r.auth.login({ email: 'dimas.aditya@gmail.com', password: 'Password123!' });
  setScenario('priceHike', true);
  const nf = (await r.subscriptions.list()).find((m) => m.billerCode === 'NETFLIX_STD')!;
  eq('hike view', nf.priceHike?.increasePercent, '20.97');
  eq('no inactivity fields', ['isInactive', 'inactiveDays', 'lastUsedAt'].filter((k) => k in nf), []);
  eq('hike format', formatPercent(nf.priceHike!.increasePercent), '21,0%');
  const calH = await r.subscriptions.getCalendar('2026-12');
  eq('prev = seed Nov', [calH.totalEstimatedWithFees, calH.previousMonthTotal], ['283490.00', '56490.00']);
  setScenario('history', true);
  const calHH = await r.subscriptions.getCalendar('2026-12');
  eq('hike delta', [calHH.previousMonthTotal, calHH.deltaFromPreviousMonth], ['244490.00', '39000.00']);
  setScenario('history', false);
  const inbox = await r.notifications.list();
  eq('inbox types', inbox.items.map((n) => n.eventType).sort(), ['DEBIT_SUCCESS', 'MANDATE_REMINDER', 'PRICE_HIKE_ALERT']);
  eq('unread', inbox.unreadCount, 2);
  await r.notifications.markRead(9001);
  eq('markRead generated', (await r.notifications.list()).unreadCount, 1);
  const all = await r.notifications.markAllRead('SUBSCRIPTION');
  eq('markAll category', all, { updatedCount: 1, unreadCount: 0 });
  await r.subscriptions.acknowledgePriceHike(nf.mandateId);
  const nf2 = (await r.subscriptions.list()).find((m) => m.billerCode === 'NETFLIX_STD')!;
  eq('ack clears hike', [nf2.priceHike, nf2.lastDetectedAmount], [null, '225000.00']);
  await throwsCode('ack twice', () => r.subscriptions.acknowledgePriceHike(nf.mandateId), 'PRICE_HIKE_NOT_ACTIVE');

  // low balance / ratna
  resetMock(); setLatencyScale(0); await r.auth.login({ email: 'ratna.sari@gmail.com', password: 'Password123!' });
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
  // be-spec/BE-09
  await throwsCode('pref BE-09 rejects 4', () => r.notifications.updatePreferences({ daysBefore: 4, isEnabled: true, alertOnPriceHike: true }), 'VALIDATION_ERROR');
  const t2 = await r.notifications.updatePreferences({ daysBefore: 5, isEnabled: true, alertOnPriceHike: true });
  eq('pref tanpa field e-receipt (BE-04 dibatalkan)', ['sendEReceipt' in t2, 'alertOnInactivity' in t2], [false, false]);
  eq('off keeps valid daysBefore', [fromReminderChoice('off', 4), fromReminderChoice('off', 5)], [{ daysBefore: 3, isEnabled: false }, { daysBefore: 5, isEnabled: false }]);
  setScenario('history', true);
  eq('history count', (await r.transactions.list({ limit: 50 })).meta.total, 1 + 0);

  // be-spec BE-10 / BE-12 / BE-13 + formatter
  resetMock(); setLatencyScale(0);
  await r.auth.login({ email: 'dimas.aditya@gmail.com', password: 'Password123!' });
  eq('BE-12 inquiry day', (await r.billers.inquiry(1, 'dimas.aditya@gmail.com')).billingCycleDay, 25);
  const mr = await r.subscriptions.createManualReminder({ billerId: 3, customerRefNumber: '512345678901', dueDay: 20 });
  eq('BE-13 manual reminder', [mr.billerCode, mr.dueDay, mr.status], ['PLN_POST', 20, 'ACTIVE']);
  await throwsCode('BE-13 dup', () => r.subscriptions.createManualReminder({ billerId: 3, customerRefNumber: '512345678901', dueDay: 20 }), 'MANUAL_REMINDER_ALREADY_EXISTS');
  await throwsCode('BE-13 has mandate', () => r.subscriptions.createManualReminder({ billerId: 1, customerRefNumber: 'dimas.aditya@gmail.com', dueDay: 25 }), 'MANDATE_ALREADY_EXISTS');
  eq('BE-10 labels', [failureLabel({ failureReason: 'x', failureCode: 'PARTNER_REJECTED' }), failureLabel({ failureReason: 'Account balance is insufficient' }), isInsufficient({ failureReason: null, failureCode: 'INSUFFICIENT_BALANCE' })], ['Ditolak biller', 'Saldo tidak cukup', true]);
  eq('BE-10 numbers', [receiptNumber({ billerCode: 'PLN_POST', executedAt: '2026-11-20T00:00:00.000Z', transactionId: 42 }), receiptNumber({ billerCode: 'PLN_POST', executedAt: '2026-11-20T00:00:00.000Z', transactionId: 42, referenceNumber: 'REF-1' }), mandateNumberOf({ mandateId: 7, createdAt: '2026-12-02T03:00:00.000Z' })], ['PLN-POST-20261120-0042', 'REF-1', 'MDT-20261202-0007']);
  eq('T-5 failure fallback', [failureLabel({ failureReason: 'Partner Direct API Gateway Timeout' }), failureLabel({ failureReason: 'Partner rejected bill inquiry' }), failureLabel({ failureReason: 'Something odd happened' })], ['Biller tidak merespons', 'Ditolak biller', 'Tidak diketahui']);
  eq('I-C max retry label', [failureLabel({ failureReason: 'Max retry attempts exceeded (3): Partner Direct API Gateway Timeout' }), failureLabel({ failureReason: 'Insufficient Balance' })], ['Gagal setelah 3× percobaan', 'Saldo tidak cukup']);
  const mm = (u: boolean, l?: string) => { const r = resolveMockModules(u, l); return [[...r.modules].sort().join(','), r.unknown.join(',')]; };
  eq('I-B mock modules', [mm(true), mm(false), mm(false, ' Billers, transactions '), mm(false, 'auth'), mm(false, 'billers,trx')], [['accounts,auth,billers,notifications,subscriptions,transactions', ''], ['', ''], ['billers,transactions', ''], ['accounts,auth,billers,notifications,subscriptions,transactions', ''], ['billers', 'trx']]);
  eq('I-B NOT_FOUND', errorMessage(new ApiError(404, 'NOT_FOUND', 'Transaction not found')), 'Data tidak ditemukan atau sudah tidak tersedia.');
  eq('I-18 mock flag', [resolveUseMock(undefined, true), resolveUseMock(undefined, false), resolveUseMock('true', false), resolveUseMock('FALSE', true), resolveUseMock('', false)], [true, false, true, false, false]);
  eq('I-13 messages', [errorMessage(new ApiError(0, 'NETWORK_ERROR', 'x')), errorMessage(new ApiError(500, 'WEIRD', 'English text')), errorMessage(new ApiError(409, 'WEIRD', 'English text')), errorMessage(new ApiError(400, 'PARTNER_INQUIRY_REJECTED', 'x'))], ['Tidak bisa terhubung ke server. Periksa koneksimu.', 'Terjadi gangguan di server. Coba lagi nanti.', 'Terjadi kesalahan. Coba lagi.', 'Tagihan tidak ditemukan atau ditolak biller. Periksa ID pelanggan.']);
  eq('I-13 field error', [isFieldError(new ApiError(400, 'VALIDATION_ERROR', 'x', [{ field: 'customerRefNumber', reason: 'bad' }]), 'customerRefNumber'), isFieldError(new ApiError(400, 'VALIDATION_ERROR', 'x'), 'customerRefNumber')], [true, false]);
  eq('formatPercent', [formatPercent('20.97'), formatPercent('20.34'), formatPercent('0.00')], ['21,0%', '20,3%', '0,0%']);

  // MX-1 / MX-2: koneksi putus & sesi berakhir
  resetMock(); setLatencyScale(0);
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

  // I-12: data push BE → layar tujuan (sama dengan aturan inbox)
  const hp = (d: unknown) => hrefForPush(parsePushData(d));
  eq('I-12 push → struk', hp({ notificationId: 9, referenceType: 'TRANSACTION', referenceId: '12' }), { pathname: '/subsync/receipt/[txId]', params: { txId: '12' } });
  eq('I-12 push → mandat', hp({ referenceType: 'MANDATE', referenceId: 3 }), { pathname: '/subsync/[mandateId]', params: { mandateId: '3' } });
  eq('I-12 push → inbox', [hp({ referenceType: 'MANDATE', referenceId: null }), hp({ referenceType: 'TRANSACTION', referenceId: 'abc' }), hp(null), hp({ referenceType: 'SYSTEM', referenceId: '1' })], ['/subsync/notifications', '/subsync/notifications', '/subsync/notifications', '/subsync/notifications']);
  eq('I-12 notificationId', [parsePushData({ notificationId: '7' }).notificationId, parsePushData({ notificationId: 0 }).notificationId, parsePushData({}).notificationId], [7, undefined, undefined]);
  const pushLogin = await r.auth.login({ email: 'dimas.aditya@gmail.com', password: 'Password123!' });
  const reg = await r.notifications.registerDeviceToken({ deviceId: 'wondr-android-x', expoPushToken: 'ExponentPushToken[abc]', platform: 'ANDROID' });
  eq('I-12 mock register', [reg.userId === pushLogin.user.userId, reg.isActive], [true, true]);
  eq('I-12 mock deactivate', (await r.notifications.deactivateDeviceToken(reg.deviceTokenId)).isActive, false);

  // Kunci app per nasabah: pilihan Ratna tidak mengubah kunci Dimas di HP yang sama.
  await SecureStore.setItemAsync('subsync_app_lock_enabled', 'true'); // instalasi lama
  eq('app lock legacy fallback', [await tokenStorage.getAppLockEnabled(null), await tokenStorage.getAppLockEnabled(1)], [true, true]);
  // Nasabah 1 memilih kunci di build lama (tidak ditawari ulang); nasabah 2 memilih "Nanti saja" di build baru.
  await tokenStorage.setAppLockEnabled(2, false);
  eq('app lock build lama tetap', [await tokenStorage.getAppLockEnabled(1), await tokenStorage.getAppLockEnabled(2), await tokenStorage.getAppLockEnabled(null)], [true, false, true]);
  await SecureStore.setItemAsync('subsync_app_lock_enabled', 'false');
  await tokenStorage.setAppLockEnabled(1, true);
  eq('app lock per nasabah', [await tokenStorage.getAppLockEnabled(1), await tokenStorage.getAppLockEnabled(2), await tokenStorage.getAppLockEnabled(3), await tokenStorage.getAppLockEnabled(null)], [true, false, false, false]);
  await tokenStorage.setTokens('a', 'r');
  await tokenStorage.setSessionUserId(1);
  eq('session owner', await tokenStorage.getSessionUserId(), 1);
  await tokenStorage.clearSession();
  eq('session owner cleared, lock kept', [await tokenStorage.getSessionUserId(), await tokenStorage.getAppLockEnabled(1)], [null, true]);

  // Konten jarak jauh (Firestore): validasi, penyaringan, pemuat. Murni, tanpa Firebase.
  const NOW = new Date('2026-12-21T03:00:00.000Z');
  const sched = { order: 1, active: true, schemaVersion: 1 };
  const bn = (id: string, extra: Record<string, unknown> = {}) => ({ id, data: { title: 'Judul', subtitle: 'Sub', ...sched, ...extra } });
  const fq = (id: string, extra: Record<string, unknown> = {}) => ({ id, data: { question: 'Tanya?', answer: 'Jawab.', ...sched, ...extra } });
  const ct = (id: string, type: string, value: string, extra: Record<string, unknown> = {}) => ({ id, data: { label: 'BNI Call', type, value, ...sched, ...extra } });
  const titleOf = (d: ReturnType<typeof bn>) => parseBanner(d)?.title ?? null;

  eq('konten banner valid', [titleOf(bn('a')), parseBanner(bn('a'))?.subtitle], ['Judul', 'Sub']);
  eq('konten \\n dari konsol jadi baris baru', titleOf(bn('a', { title: 'Semua Tagihan\\nRutin' })), 'Semua Tagihan\nRutin');
  eq('konten judul >2 baris / >60 huruf ditolak', [titleOf(bn('a', { title: 'a\\nb\\nc' })), titleOf(bn('a', { title: 'x'.repeat(61) }))], [null, null]);
  const designOf = (design: unknown) => {
    const b = parseBanner(bn('a', { design }));
    return b ? (b.design ?? 'bawaan') : null;
  };
  eq('konten desain banner', ['travel', 'kuliner', 'default', '', undefined].map(designOf), ['travel', 'kuliner', 'bawaan', 'bawaan', 'bawaan']);
  eq('konten desain tidak dikenal ditolak', ['Travel', 'toString', 1].map(designOf), [null, null, null]);
  eq('konten judul 3 baris hanya untuk desain bergambar', [
    titleOf(bn('a', { design: 'travel', title: 'a\\nb\\nc' })),
    titleOf(bn('a', { design: 'travel', title: 'a\\nb\\nc\\nd' })),
    titleOf(bn('a', { design: 'default', title: 'a\\nb\\nc' })),
  ], ['a\nb\nc', null, null]);
  eq('konten tautan ditolak', [
    parseBanner(bn('a', { subtitle: 'Cek bit.ly/promo' })),
    parseBanner(bn('a', { subtitle: 'https://x.id' })),
    parseFaq(fq('a', { answer: 'Buka www.contoh' })),
    parseFaq(fq('a', { answer: 'Kunjungi wondr.bni.co.id' })),
  ], [null, null, null, null]);
  eq('konten angka bukan tautan', parseFaq(fq('a', { answer: 'Biaya Rp1.500, pukul 08.00 WIB.' }))?.answer, 'Biaya Rp1.500, pukul 08.00 WIB.');
  eq('konten karakter kontrol/arah ditolak', [parseFaq(fq('a', { question: 'Halo\u202Eolah' })), parseFaq(fq('a', { question: 'a\u0007b' }))], [null, null]);
  eq('konten schemaVersion & tipe kolom', [
    parseBanner(bn('a', { schemaVersion: undefined })),
    parseBanner(bn('a', { schemaVersion: 2 })),
    parseBanner(bn('a', { order: '1' })),
    parseBanner(bn('a', { active: 'true' })),
    parseBanner(bn('', {})),
  ], [null, null, null, null, null]);
  eq('konten timestamp Firestore/ISO/Date', [
    toDateValue({ seconds: 1797811200 })?.valueOf(),
    toDateValue({ toDate: () => new Date('2026-12-21T00:00:00Z') })?.valueOf(),
    toDateValue('2026-12-21T00:00:00Z')?.valueOf(),
    toDateValue(undefined),
  ], [1797811200000, 1797811200000, 1797811200000, undefined]);
  eq('konten rentang tanggal rusak ditolak', [
    parseBanner(bn('a', { startAt: 'bukan tanggal' })),
    parseBanner(bn('a', { startAt: '2026-12-22T00:00:00Z', endAt: '2026-12-21T00:00:00Z' })),
  ], [null, null]);

  const visible = parseContent('loginBanners', [
    bn('c', { order: 3 }),
    bn('a', { order: 1 }),
    bn('off', { order: 0, active: false }),
    bn('nanti', { order: 0, startAt: '2026-12-22T00:00:00Z' }),
    bn('lewat', { order: 0, endAt: '2026-12-21T02:59:59Z' }),
    bn('rusak', { order: 0, title: '' }),
    bn('b', { order: 2, periodLabel: '20–31 Des' }),
  ], NOW);
  eq('konten saring aktif/jadwal + urut', visible?.map((b) => b.id), ['a', 'b', 'c']);
  eq('konten kolom jadwal dibuang', visible?.[1], { id: 'b', title: 'Judul', subtitle: 'Sub', periodLabel: '20–31 Des' });
  eq('konten banner maks 5', parseContent('loginBanners', [1, 2, 3, 4, 5, 6, 7].map((i) => bn('b' + i, { order: i })), NOW)?.length, 5);
  eq('konten kosong / semua rusak → bawaan', [parseContent('helpFaq', [], NOW), parseContent('helpFaq', [fq('x', { answer: '' })], NOW)], [null, null]);

  eq('kontak telepon', [normalizePhone('1500046'), normalizePhone(' +62 21  1500 046 '), normalizePhone('1500O46'), normalizePhone('1234'), normalizePhone('1'.repeat(16))], ['1500046', '+62 21 1500 046', null, null, null]);
  eq('kontak email domain BNI', [
    normalizeEmail('cs@bni.co.id'),
    normalizeEmail('CS@Wondr.BNI.co.id'),
    normalizeEmail('cs@bni.co.id.evil.com'),
    normalizeEmail('cs@evilbni.co.id'),
    normalizeEmail('cs@gmail.com'),
  ], ['cs@bni.co.id', 'cs@wondr.bni.co.id', null, null, null]);
  eq('kontak tipe lain ditolak', [parseContact(ct('a', 'url', 'https://bni.co.id')), parseContact(ct('a', 'phone', 'call me'))], [null, null]);
  eq('kontak tautan tel/mailto', [contactHref({ type: 'phone', value: '+62 21 1500 046' }), contactHref({ type: 'email', value: 'cs@bni.co.id' })], ['tel:+62211500046', 'mailto:cs@bni.co.id']);

  // Konten bawaan harus lolos validator yang sama (kalau tidak, aturan validasi terlalu ketat untuk teks resmi).
  const asDocs = <T extends { id: string }>(xs: T[]) => xs.map(({ id, ...rest }) => ({ id, data: { ...rest, ...sched } }));
  eq('konten bawaan lolos validasi', [
    parseContent('loginBanners', asDocs(DEFAULT_CONTENT.loginBanners), NOW)?.length,
    parseContent('helpFaq', asDocs(DEFAULT_CONTENT.helpFaq), NOW)?.length,
    parseContent('helpContacts', asDocs(DEFAULT_CONTENT.helpContacts), NOW)?.length,
  ], [DEFAULT_CONTENT.loginBanners.length, DEFAULT_CONTENT.helpFaq.length, DEFAULT_CONTENT.helpContacts.length]);

  // Cabang & ATM: validasi dan jarak.
  const lc = (id: string, extra: Record<string, unknown> = {}) => ({ id, data: { name: 'Cabang A', type: 'branch', address: 'Jl. Sudirman No. 1', position: { latitude: -6.2, longitude: 106.8 }, ...sched, ...extra } });
  class FakeGeoPoint {
    constructor(private la: number, private lo: number) {}
    get latitude() { return this.la; }
    get longitude() { return this.lo; }
  }
  eq('lokasi valid (geopoint SDK, tanpa kolom jadwal)', parseContent('helpLocations', [lc('a', { position: new FakeGeoPoint(-6.2, 106.8), hours: 'Senin–Jumat 08.00–15.00' })], NOW), [
    { id: 'a', name: 'Cabang A', type: 'branch', address: 'Jl. Sudirman No. 1', position: { latitude: -6.2, longitude: 106.8 }, hours: 'Senin–Jumat 08.00–15.00' },
  ]);
  eq('lokasi koordinat salah ditolak', [
    parseLocation(lc('a', { position: { latitude: 106.8, longitude: -6.2 } })), // tertukar
    parseLocation(lc('a', { position: { latitude: 0, longitude: 0 } })),
    parseLocation(lc('a', { position: { latitude: 35.6, longitude: 139.7 } })), // Tokyo
    parseLocation(lc('a', { position: { latitude: '-6.2', longitude: '106.8' } })),
    parseLocation(lc('a', { position: { latitude: NaN, longitude: 106.8 } })),
    parseLocation(lc('a', { position: null })),
  ], [null, null, null, null, null, null]);
  eq('lokasi jenis/teks salah ditolak', [
    parseLocation(lc('a', { type: 'kantor' })),
    parseLocation(lc('a', { name: '' })),
    parseLocation(lc('a', { address: 'Jl.Sudirman' })), // tanpa spasi terbaca sebagai tautan
    parseLocation(lc('a', { address: 'x'.repeat(161) })),
    parseLocation(lc('a', { schemaVersion: 0 })),
  ], [null, null, null, null, null]);
  // Firestore bisa berisi HTML: teksnya tidak diubah dan hanya masuk ke <Text> native; peta tidak menerima teks sama sekali.
  eq('lokasi berisi HTML tetap teks polos', parseContent('helpLocations', [lc('h', { name: '<script>alert(1)</script>' })], NOW)?.[0]?.name, '<script>alert(1)</script>');
  eq('lokasi salah ketik di konsol dilewati', parseContent('helpLocations', [lc('t1', { type: 'stm' }), lc('t2', { schemaVersion: undefined, 'schemaVersion\t': 1 })], NOW), null);
  eq('lokasi maks 20', parseContent('helpLocations', Array.from({ length: 25 }, (_, i) => lc('l' + i, { order: i })), NOW)?.length, 20);
  eq('lokasi bawaan kosong, contoh lolos validasi', [DEFAULT_CONTENT.helpLocations.length, parseContent('helpLocations', asDocs(SAMPLE_LOCATIONS), NOW)?.length], [0, SAMPLE_LOCATIONS.length]);

  const oneDegree = distanceMeters({ latitude: 0, longitude: 100 }, { latitude: 1, longitude: 100 });
  eq('jarak 1 derajat lintang ±111,2 km, titik sama 0', [Math.round(oneDegree / 100), distanceMeters({ latitude: -6.2, longitude: 106.8 }, { latitude: -6.2, longitude: 106.8 })], [1112, 0]);
  eq('format jarak', [0, 847, 994, 996, 1240, 9940, 9960, 12400].map(formatDistance), ['0 m', '850 m', '990 m', '1,0 km', '1,2 km', '9,9 km', '10 km', '12 km']);
  const gambir = { latitude: -6.1767, longitude: 106.8306 };
  eq('terdekat: urut jarak', nearbyLocations(SAMPLE_LOCATIONS, 'all', gambir).map((l) => l.id), ['contoh-atm-1', 'contoh-cabang-1', 'contoh-atm-2', 'contoh-cabang-2']);
  eq('terdekat: filter dan tanpa posisi', [
    nearbyLocations(SAMPLE_LOCATIONS, 'atm', gambir).map((l) => l.id),
    nearbyLocations(SAMPLE_LOCATIONS, 'branch', null).map((l) => [l.id, l.distanceM]),
  ], [['contoh-atm-1', 'contoh-atm-2'], [['contoh-cabang-1', undefined], ['contoh-cabang-2', undefined]]]);
  eq('di luar jangkauan (Surabaya)', [
    isOutOfCoverage(nearbyLocations(SAMPLE_LOCATIONS, 'all', { latitude: -7.2575, longitude: 112.7521 })),
    isOutOfCoverage(nearbyLocations(SAMPLE_LOCATIONS, 'all', gambir)),
    isOutOfCoverage(nearbyLocations(SAMPLE_LOCATIONS, 'all', null)),
    isOutOfCoverage([]),
  ], [true, false, false, false]);

  const dest = { name: 'KCU A&B (Pusat)', position: { latitude: -6.2, longitude: 106.8 } };
  eq('tautan rute iOS/Android', [routeHref(dest, 'ios'), routeHref(dest, 'android')], [
    'https://maps.apple.com/?daddr=-6.2,106.8',
    'geo:-6.2,106.8?q=-6.2,106.8(KCU%20A%26B%20%28Pusat%29)',
  ]);

  const here = { latitude: -6.2, longitude: 106.8, accuracy: 20 };
  const loc = (over: Partial<LocationApi> = {}): LocationApi => ({
    requestPermission: async () => ({ granted: true, canAskAgain: true, precise: true }),
    servicesEnabled: async () => true,
    lastKnown: async () => null,
    current: async () => here,
    ...over,
  });
  const never = () => new Promise<never>(() => {});
  let asked = 0;
  eq('posisi: berhasil, hanya lintang dan bujur', await locateUser(loc()), { status: 'ok', position: { latitude: -6.2, longitude: 106.8 }, approximate: false });
  eq('posisi: terakhir diketahui dipakai lebih dulu', await locateUser(loc({ lastKnown: async () => ({ latitude: -7, longitude: 110 }), current: never })), { status: 'ok', position: { latitude: -7, longitude: 110 }, approximate: false });
  eq('posisi: perbarui melewati posisi terakhir', await locateUser(loc({ lastKnown: async () => ({ latitude: -7, longitude: 110 }) }), { fresh: true }), { status: 'ok', position: { latitude: -6.2, longitude: 106.8 }, approximate: false });
  eq('posisi: izin perkiraan ditandai', await locateUser(loc({ current: async () => ({ ...here, accuracy: 2000 }) })), { status: 'ok', position: { latitude: -6.2, longitude: 106.8 }, approximate: true });
  const coarse = async (maxErrorM?: number) => (maxErrorM === undefined ? { ...here, accuracy: 2000 } : null);
  const rough = { status: 'ok', position: { latitude: -6.2, longitude: 106.8 }, approximate: true };
  eq('posisi: izin perkiraan memakai posisi kasar; izin persis memakainya setelah gagal', [
    await locateUser(loc({ requestPermission: async () => ({ granted: true, canAskAgain: true, precise: false }), lastKnown: coarse, current: never })),
    await locateUser(loc({ lastKnown: coarse, current: never }), { timeoutMs: 20 }),
  ], [rough, rough]);
  eq('posisi: ditolak / ditolak permanen, GPS tidak disentuh', [
    await locateUser(loc({ requestPermission: async () => ({ granted: false, canAskAgain: true, precise: true }), current: async () => (asked++, here) })),
    await locateUser(loc({ requestPermission: async () => ({ granted: false, canAskAgain: false, precise: true }), current: async () => (asked++, here) })),
    asked,
  ], [{ status: 'denied', canAskAgain: true }, { status: 'denied', canAskAgain: false }, 0]);
  eq('posisi: GPS mati, lambat, error', [
    (await locateUser(loc({ servicesEnabled: async () => false }))).status,
    (await locateUser(loc({ current: never }), { timeoutMs: 20 })).status,
    (await locateUser(loc({ current: async () => { throw new Error('x'); } }))).status,
  ], ['off', 'failed', 'failed']);

  eq('konten aktif: matriks env', [
    resolveRemoteContentEnabled(undefined, false, true),
    resolveRemoteContentEnabled(undefined, true, true),
    resolveRemoteContentEnabled('true', true, true),
    resolveRemoteContentEnabled('true', false, false),
    resolveRemoteContentEnabled('false', false, true),
  ], [true, false, true, false, false]);
  eq('konten config tidak lengkap → mati', [readFirebaseConfig({ apiKey: 'k', projectId: ' p ', appId: 'a' }), readFirebaseConfig({ apiKey: 'k', projectId: 'p', appId: '  ' })], [{ apiKey: 'k', projectId: 'p', appId: 'a' }, null]);

  // Pemuat: sumber palsu, jam palsu.
  let t = 0;
  let calls = 0;
  const errs: string[] = [];
  let behaviour: 'ok' | 'throw' | 'hang' | 'junk' = 'ok';
  const fake: RemoteContentSource = {
    list: async (collection, limit) => {
      calls++;
      if (behaviour === 'throw') throw new Error('offline');
      if (behaviour === 'hang') return new Promise(() => {});
      if (behaviour === 'junk') return [bn('x', { title: '' })];
      return collection === 'login_banners' && limit === 20 ? [bn('remote')] : [];
    },
  };
  let enabled = true;
  const svc = createRemoteContentService({ getSource: () => (enabled ? fake : null), now: () => NOW, clock: () => t, timeoutMs: 20, ttlMs: 1000, onError: (k, e) => errs.push(k + ':' + (e instanceof ContentTimeoutError ? 'timeout' : (e as Error).message)) });
  enabled = false;
  eq('pemuat mati → bawaan tanpa jaringan', [await svc.load('loginBanners'), calls], [null, 0]);
  enabled = true;
  const [l1, l2] = await Promise.all([svc.load('loginBanners'), svc.load('loginBanners')]);
  eq('pemuat gabungkan permintaan sama', [l1?.[0]?.id, l2?.[0]?.id, calls], ['remote', 'remote', 1]);
  await svc.load('loginBanners');
  eq('pemuat cache dalam TTL', calls, 1);
  t = 2000;
  behaviour = 'throw';
  eq('pemuat gagal → null, nilai lama tetap di-peek', [await svc.load('loginBanners'), svc.peek('loginBanners')?.[0]?.id, calls], [null, 'remote', 2]);
  behaviour = 'hang';
  eq('pemuat lambat → batas waktu', [await svc.load('helpFaq'), svc.peek('helpFaq')], [null, null]);
  behaviour = 'junk';
  eq('pemuat isi rusak → bawaan', [await svc.load('helpContacts'), svc.peek('helpContacts')], [null, null]);
  eq('pemuat catat error', errs, ['loginBanners:offline', 'helpFaq:timeout']);

  console.log(fails === 0 ? '\nALL PASS' : '\n' + fails + ' FAILED');
  process.exit(fails ? 1 : 0);
})();
