/**
 * `npm run contract:check`: memeriksa tiket BE Fase 2 mana yang sudah tersedia di BE yang sedang berjalan.
 * Setiap baris mengikuti bagian "Cara cek dari FE" di `be-spec/BE-xx.md`.
 *
 *   API_URL=http://localhost:3000/api/v1 npm run contract:check            # laporan, exit 0
 *   npm run contract:check -- --strict                                    # exit 1 bila ada yang belum ✅
 *
 * Env: API_URL (default http://localhost:3000/api/v1), CONTRACT_EMAIL / CONTRACT_PASSWORD (default persona seed Dimas).
 * Efek samping: BE-09 mengirim `PUT /notifications/preferences` dengan nilai tidak valid; bila BE lama menerimanya,
 * preferensi persona dikembalikan ke nilai semula. Selain itu hanya GET, inquiry, dan ack pada mandat tanpa kenaikan.
 */

type Status = 'ok' | 'todo' | 'warn' | 'skip';
interface Row {
  id: string;
  what: string;
  status: Status;
  note?: string;
}
interface Res {
  status: number;
  body: any;
}

const API_URL = (process.env.API_URL ?? 'http://localhost:3000/api/v1').replace(/\/+$/, '');
const ROOT_URL = API_URL.replace(/\/api\/v1$/, '');
const EMAIL = process.env.CONTRACT_EMAIL ?? 'dimas.aditya@gmail.com';
const PASSWORD = process.env.CONTRACT_PASSWORD ?? 'Password123!';
const STRICT = process.argv.includes('--strict');

const ICON: Record<Status, string> = { ok: '✅', todo: '⬜', warn: '⚠️ ', skip: '❔' };
const LABEL: Record<Status, string> = { ok: 'tersedia', todo: 'belum', warn: 'bentuk tidak sesuai', skip: 'tidak dapat dicek' };

let token = '';

async function call(method: string, path: string, body?: unknown, base = API_URL): Promise<Res> {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, body: json };
}

const data = (r: Res) => r.body?.data;
const code = (r: Res): string | undefined => r.body?.error?.code;
/** Route belum ada (atau tertangkap route lain): 404 ROUTE_NOT_FOUND, 405, 501. */
const routeMissing = (r: Res) => (r.status === 404 && code(r) === 'ROUTE_NOT_FOUND') || r.status === 405 || r.status === 501;

const has = (o: unknown, k: string) => !!o && typeof o === 'object' && k in (o as object);
const isMoney = (v: unknown) => typeof v === 'string' && /^-?\d+\.\d{2}$/.test(v);
const isNullOr = (v: unknown, t: 'string' | 'number' | 'object') => v === null || typeof v === t;

const PAYMENT_STATUS = ['PAID', 'UPCOMING', 'FAILED', 'RETRY_QUEUE', 'PAUSED'];
const FAILURE_CODES = ['INSUFFICIENT_BALANCE', 'ACCOUNT_NOT_ELIGIBLE', 'PARTNER_TIMEOUT', 'PARTNER_UNAVAILABLE', 'PARTNER_REJECTED', 'BILLER_IN_MAINTENANCE', 'MAX_RETRY_EXCEEDED', 'UNKNOWN'];

/**
 * Field baru belum ada sama sekali → ⬜; sebagian ada atau tipenya salah → ⚠️ (dengan catatan); semua sesuai → ✅.
 * `present` = berapa kunci baru yang ditemukan, `problems` = pelanggaran bentuk.
 */
function verdict(present: number, problems: string[]): { status: Status; note?: string } {
  if (present === 0) return { status: 'todo' };
  if (problems.length) return { status: 'warn', note: problems.slice(0, 3).join('; ') };
  return { status: 'ok' };
}

async function main() {
  const rows: Row[] = [];
  const add = (id: string, what: string, v: { status: Status; note?: string }) => rows.push({ id, what, ...v });

  // ---------- infra (BE-01) ----------
  let reachable = false;
  try {
    const h = await call('GET', '/health', undefined, ROOT_URL);
    const db = h.body?.data?.database;
    const login = await call('POST', '/auth/customer/login', { email: EMAIL, password: PASSWORD });
    token = data(login)?.accessToken ?? '';
    reachable = !!token;
    add('infra', `health (database=${db ?? '?'}) + login ${EMAIL}`, token ? { status: db === 'connected' ? 'ok' : 'warn', note: db === 'connected' ? undefined : 'database tidak connected' } : { status: 'warn', note: `login gagal: ${login.status} ${code(login) ?? ''}` });
  } catch (e) {
    add('infra', `BE di ${API_URL}`, { status: 'warn', note: `tidak dapat dihubungi (${e instanceof Error ? e.message : String(e)})` });
  }

  if (!reachable) {
    for (const [id, what] of TICKETS) add(id, what, { status: 'skip' });
    return print(rows);
  }

  const subsRes = await call('GET', '/subscriptions');
  const subs: any[] = Array.isArray(data(subsRes)) ? data(subsRes) : [];
  const txRes = await call('GET', '/transactions?limit=50');
  const txs: any[] = Array.isArray(data(txRes)) ? data(txRes) : [];

  // ---------- BE-04 ----------
  const prefsRes = await call('GET', '/notifications/preferences');
  const prefs = data(prefsRes);
  {
    const keys = ['alertOnInactivity', 'sendEReceipt'];
    const present = keys.filter((k) => has(prefs, k)).length;
    const problems = keys.filter((k) => has(prefs, k) && typeof prefs[k] !== 'boolean').map((k) => `${k} bukan boolean`);
    if (present && present < keys.length) problems.push('hanya sebagian field');
    add('BE-04', 'preferences.alertOnInactivity/sendEReceipt', verdict(present, problems));
  }

  // ---------- BE-05 ----------
  {
    const keys = ['lastUsedAt', 'inactiveDays', 'isInactive'];
    if (!subs.length) add('BE-05', 'mandat.lastUsedAt/inactiveDays/isInactive', { status: 'skip', note: 'persona tanpa mandat' });
    else {
      const present = keys.filter((k) => subs.some((m) => has(m, k))).length;
      const problems: string[] = [];
      for (const m of subs) {
        for (const k of keys) if (present && !has(m, k)) problems.push(`mandat ${m.mandateId} tanpa ${k}`);
        if (has(m, 'lastUsedAt') && !isNullOr(m.lastUsedAt, 'string')) problems.push('lastUsedAt bukan string/null');
        if (has(m, 'inactiveDays') && !isNullOr(m.inactiveDays, 'number')) problems.push('inactiveDays bukan number/null');
        if (has(m, 'isInactive') && typeof m.isInactive !== 'boolean') problems.push('isInactive bukan boolean');
      }
      add('BE-05', 'mandat.lastUsedAt/inactiveDays/isInactive', verdict(present, [...new Set(problems)]));
    }
  }

  // ---------- BE-06 ----------
  {
    const problems: string[] = [];
    const withKey = subs.filter((m) => has(m, 'priceHike'));
    for (const m of withKey) {
      const p = m.priceHike;
      if (p === null) continue;
      if (typeof p !== 'object' || typeof p.detected !== 'boolean' || !isMoney(p.previousAmount) || !isMoney(p.currentAmount) || !/^-?\d+(\.\d+)?$/.test(String(p.increasePercent))) {
        problems.push(`priceHike mandat ${m.mandateId} tidak sesuai`);
      }
    }
    if (withKey.length && withKey.length < subs.length) problems.push('priceHike tidak ada di semua mandat');
    // Ack: pada mandat tanpa kenaikan harus 409 PRICE_HIKE_NOT_ACTIVE. Tanpa kandidat aman, cek keberadaan route
    // dengan id yang tidak ada (404 MANDATE_NOT_FOUND) supaya tidak menyetujui kenaikan sungguhan.
    const safe = subs.find((m) => has(m, 'priceHike') && m.priceHike === null && m.status !== 'TERMINATED');
    const ack = await call('POST', `/subscriptions/${safe ? safe.mandateId : 999999999}/price-hike/acknowledge`);
    const ackOk = safe ? ack.status === 409 && code(ack) === 'PRICE_HIKE_NOT_ACTIVE' : ack.status === 404 && code(ack) === 'MANDATE_NOT_FOUND';
    const ackPresent = !routeMissing(ack) && !(ack.status === 404 && code(ack) !== 'MANDATE_NOT_FOUND');
    if (ackPresent && !ackOk) problems.push(`ack → ${ack.status} ${code(ack) ?? ''}`.trim());
    if (!ackPresent && withKey.length) problems.push('endpoint acknowledge belum ada');
    if (ackPresent && !withKey.length) problems.push('field priceHike belum ada');
    add('BE-06', 'mandat.priceHike + POST …/price-hike/acknowledge', verdict(withKey.length + (ackPresent ? 1 : 0), problems));
  }

  // ---------- BE-07 ----------
  if (!subs.length) add('BE-07', 'detail.amountHistory', { status: 'skip', note: 'persona tanpa mandat' });
  else {
    const d = data(await call('GET', `/subscriptions/${subs[0].mandateId}`));
    const problems: string[] = [];
    if (has(d, 'amountHistory')) {
      if (!Array.isArray(d.amountHistory)) problems.push('amountHistory bukan array');
      else if (d.amountHistory.some((e: any) => !/^\d{4}-\d{2}$/.test(e?.month) || !isMoney(e?.amount))) problems.push('entri bukan { month: YYYY-MM, amount: x.xx }');
    }
    add('BE-07', 'detail.amountHistory', verdict(has(d, 'amountHistory') ? 1 : 0, problems));
  }

  // ---------- BE-08 ----------
  {
    const cal = data(await call('GET', '/subscriptions/calendar'));
    const top = ['totalPaid', 'totalUpcoming', 'paidPercent', 'previousMonthTotal', 'deltaFromPreviousMonth', 'fundingSummary'];
    const items: any[] = Array.isArray(cal?.items) ? cal.items : [];
    const present = top.filter((k) => has(cal, k)).length + (items.some((i) => has(i, 'paymentStatus')) ? 1 : 0);
    const problems: string[] = [];
    if (present) {
      for (const k of top) if (!has(cal, k)) problems.push(`tanpa ${k}`);
      for (const k of ['totalPaid', 'totalUpcoming', 'previousMonthTotal', 'deltaFromPreviousMonth']) if (has(cal, k) && !isMoney(cal[k])) problems.push(`${k} bukan string uang`);
      if (has(cal, 'paidPercent') && (typeof cal.paidPercent !== 'number' || !Number.isInteger(cal.paidPercent))) problems.push('paidPercent bukan integer number');
      if (has(cal, 'fundingSummary') && !isNullOr(cal.fundingSummary, 'object')) problems.push('fundingSummary bukan object/null');
      for (const i of items) {
        if (!PAYMENT_STATUS.includes(i.paymentStatus)) problems.push(`item ${i.mandateId}: paymentStatus ${i.paymentStatus ?? 'tidak ada'}`);
        if (!has(i, 'transactionId') || !isNullOr(i.transactionId, 'number')) problems.push(`item ${i.mandateId}: transactionId bukan number/null`);
      }
    }
    add('BE-08', 'calendar.totalPaid … fundingSummary + item.paymentStatus', verdict(present, [...new Set(problems)]));
  }

  // ---------- BE-09 ----------
  if (!prefs) add('BE-09', 'PUT preferences daysBefore ∈ {1,2,3,5,7}', { status: 'skip', note: 'preferensi tidak terbaca' });
  else {
    const bad = await call('PUT', '/notifications/preferences', { daysBefore: 4, isEnabled: prefs.isEnabled, alertOnPriceHike: prefs.alertOnPriceHike });
    let note: string | undefined;
    if (bad.status < 300) {
      const restore = await call('PUT', '/notifications/preferences', {
        daysBefore: prefs.daysBefore,
        isEnabled: prefs.isEnabled,
        alertOnPriceHike: prefs.alertOnPriceHike,
        ...(typeof prefs.alertOnInactivity === 'boolean' ? { alertOnInactivity: prefs.alertOnInactivity } : {}),
        ...(typeof prefs.sendEReceipt === 'boolean' ? { sendEReceipt: prefs.sendEReceipt } : {}),
      });
      note = restore.status < 300 ? 'daysBefore=4 diterima (preferensi dikembalikan)' : `daysBefore=4 diterima, GAGAL mengembalikan preferensi (${restore.status})`;
    }
    add('BE-09', 'PUT preferences daysBefore ∈ {1,2,3,5,7}', bad.status === 400 && code(bad) === 'VALIDATION_ERROR' ? { status: 'ok' } : { status: 'todo', note });
  }

  // ---------- BE-10 ----------
  {
    const problems: string[] = [];
    const mPresent = subs.some((m) => has(m, 'mandateNumber'));
    const tPresent = txs.some((t) => has(t, 'referenceNumber') || has(t, 'failureCode'));
    if (mPresent) for (const m of subs) if (!/^MDT-\d{8}-\d{4,}$/.test(m.mandateNumber ?? '')) problems.push(`mandateNumber mandat ${m.mandateId}: ${m.mandateNumber ?? 'tidak ada'}`);
    if (tPresent) {
      for (const t of txs) {
        if (typeof t.referenceNumber !== 'string') problems.push(`tx ${t.transactionId} tanpa referenceNumber`);
        if (!has(t, 'failureCode') || (t.failureCode !== null && !FAILURE_CODES.includes(t.failureCode))) problems.push(`tx ${t.transactionId}: failureCode ${t.failureCode ?? 'tidak ada'}`);
      }
    }
    if (mPresent && !tPresent && txs.length) problems.push('transaksi belum punya referenceNumber/failureCode');
    if (!mPresent && tPresent && subs.length) problems.push('mandat belum punya mandateNumber');
    if (!txs.length && mPresent) problems.push('tidak ada transaksi untuk dicek');
    add('BE-10', 'mandateNumber + tx.referenceNumber/failureCode', verdict((mPresent ? 1 : 0) + (tPresent ? 1 : 0), [...new Set(problems)].slice(0, 3)));
  }

  // ---------- BE-12 ----------
  {
    const billers: any[] = data(await call('GET', '/billers?status=ACTIVE&limit=50')) ?? [];
    const candidates = [EMAIL, '512345678901', '123456789012'];
    let picked: { b: any; ref: string } | null = null;
    for (const b of billers) {
      const ref = candidates.find((c) => {
        try {
          return !b.regexValidator || new RegExp(b.regexValidator).test(c);
        } catch {
          return false;
        }
      });
      if (ref) {
        picked = { b, ref };
        break;
      }
    }
    if (!picked) add('BE-12', 'inquiry.billingCycleDay', { status: 'skip', note: 'tidak ada biller ACTIVE yang cocok' });
    else {
      const inq = await call('POST', `/billers/${picked.b.billerId}/inquiry`, { customerRefNumber: picked.ref });
      const d = data(inq);
      if (!d) add('BE-12', 'inquiry.billingCycleDay', { status: 'skip', note: `inquiry ${picked.b.billerCode} gagal: ${inq.status} ${code(inq) ?? ''}` });
      else {
        const v = d.billingCycleDay;
        const ok = v === null || (Number.isInteger(v) && v >= 1 && v <= 31);
        add('BE-12', 'inquiry.billingCycleDay', verdict(has(d, 'billingCycleDay') ? 1 : 0, ok ? [] : [`billingCycleDay=${JSON.stringify(v)}`]));
      }
    }
  }

  // ---------- BE-13 ----------
  {
    const r = await call('GET', '/subscriptions/manual-reminders');
    const caught = r.status === 400 && code(r) === 'VALIDATION_ERROR';
    if (routeMissing(r) || caught) add('BE-13', 'GET /subscriptions/manual-reminders', { status: 'todo', note: caught ? 'tertangkap /:mandateId' : undefined });
    else add('BE-13', 'GET /subscriptions/manual-reminders', r.status === 200 && Array.isArray(data(r)) ? { status: 'ok' } : { status: 'warn', note: `${r.status} ${code(r) ?? ''}`.trim() });
  }

  // ---------- SEED ----------
  {
    const failed = txs.filter((t) => t.status === 'FAILED').length;
    const checks = [subs.length >= 4, subs.some((m) => m.priceHike && m.priceHike !== null), subs.some((m) => m.isInactive === true), failed >= 1];
    const passed = checks.filter(Boolean).length;
    const note = `${subs.length} mandat, hike=${checks[1] ? 'ya' : 'tidak'}, inactive=${checks[2] ? 'ya' : 'tidak'}, FAILED=${failed}`;
    add('seed', 'data demo persona (SEED.md)', passed === checks.length ? { status: 'ok', note } : { status: 'todo', note });
  }

  print(rows);
}

const TICKETS: Array<[string, string]> = [
  ['BE-04', 'preferences.alertOnInactivity/sendEReceipt'],
  ['BE-05', 'mandat.lastUsedAt/inactiveDays/isInactive'],
  ['BE-06', 'mandat.priceHike + POST …/price-hike/acknowledge'],
  ['BE-07', 'detail.amountHistory'],
  ['BE-08', 'calendar.totalPaid … fundingSummary + item.paymentStatus'],
  ['BE-09', 'PUT preferences daysBefore ∈ {1,2,3,5,7}'],
  ['BE-10', 'mandateNumber + tx.referenceNumber/failureCode'],
  ['BE-12', 'inquiry.billingCycleDay'],
  ['BE-13', 'GET /subscriptions/manual-reminders'],
  ['seed', 'data demo persona (SEED.md)'],
];

function print(rows: Row[]) {
  console.log(`contract:check → ${API_URL}\n`);
  const w = Math.max(...rows.map((r) => r.what.length));
  for (const r of rows) {
    const label = r.id === 'infra' && r.status !== 'ok' ? 'bermasalah' : LABEL[r.status];
    console.log(`${r.id.padEnd(6)} ${r.what.padEnd(w)}  ${ICON[r.status]} ${label}${r.note ? ` (${r.note})` : ''}`);
  }
  const done = rows.filter((r) => r.id !== 'infra' && r.status === 'ok').length;
  const total = rows.filter((r) => r.id !== 'infra').length;
  console.log(`\n${done}/${total} tiket BE tersedia. Spesifikasi: be-spec/README.md`);
  if (STRICT && rows.some((r) => r.status !== 'ok')) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
