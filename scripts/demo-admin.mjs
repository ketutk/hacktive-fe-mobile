#!/usr/bin/env node
// Q-05: pemicu Admin Ops untuk demo & QA mode API (pengganti Web Admin yang di luar scope).
// Memanggil endpoint admin core-be lokal sebagai `budi.ops` (ADMIN_OPS dari seed BE).
//
//   npm run demo:admin -- reminders [YYYY-MM-DD]     pengingat H-x (cron 05.00 WIB)
//   npm run demo:admin -- debits [YYYY-MM-DD]        batch debet hari H (cron 05.15 WIB)
//   npm run demo:admin -- retry-queue                coba ulang semua transaksi RETRY_QUEUE
//   npm run demo:admin -- retry <transactionId>      coba ulang satu transaksi
//   npm run demo:admin -- biller <billerId> <ACTIVE|INACTIVE|MAINTENANCE> [aktifKembali]
//     aktifKembali (BE-14, hanya MAINTENANCE): jam dari sekarang (mis. 3h) atau waktu ISO dengan zona.
//
// Env: API_URL (default http://localhost:3000/api/v1), ADMIN_USERNAME, ADMIN_PASSWORD (default akun seed).

const API = (process.env.API_URL ?? 'https://hacktive-api.iketutkrisna.my.id/api/v1').replace(/\/$/, '');
const USERNAME = process.env.ADMIN_USERNAME ?? 'budi.ops';
const PASSWORD = process.env.ADMIN_PASSWORD ?? 'Password123!';
const BILLER_STATUSES = ['ACTIVE', 'INACTIVE', 'MAINTENANCE'];

const USAGE = `Pemakaian: npm run demo:admin -- <perintah>
  reminders [YYYY-MM-DD]   jalankan pengingat (default: hari ini WIB)
  debits [YYYY-MM-DD]      jalankan batch debet hari H (default: hari ini WIB)
  retry-queue              coba ulang semua transaksi RETRY_QUEUE
  retry <transactionId>    coba ulang satu transaksi
  biller <billerId> <${BILLER_STATUSES.join('|')}> [aktifKembali]
                           aktifKembali hanya untuk MAINTENANCE: "3h" (3 jam lagi) atau ISO, mis. 2026-12-17T08:00:00+07:00`;

async function call(method, path, body, token) {
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) {
    fail(`Tidak bisa terhubung ke ${API} (${e.cause?.code ?? e.message}). Pastikan core-be berjalan.`);
  }
  const json = await res.json().catch(() => ({}));
  return { status: res.status, data: json.data, error: json.error };
}

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

function isDate(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

async function main() {
  const [cmd, a1, a2, a3] = process.argv.slice(2);
  if (!cmd || cmd === '-h' || cmd === '--help') {
    console.log(USAGE);
    return;
  }

  let req;
  if (cmd === 'reminders' || cmd === 'debits') {
    if (a1 && !isDate(a1)) fail(`Tanggal harus YYYY-MM-DD, bukan "${a1}".\n\n${USAGE}`);
    req = ['POST', `/admin/scheduler/${cmd === 'debits' ? 'run-debits' : 'run-reminders'}`, a1 ? { targetDate: a1 } : {}];
  } else if (cmd === 'retry-queue') {
    req = ['POST', '/admin/transactions/retry-queue', undefined];
  } else if (cmd === 'retry') {
    if (!/^\d+$/.test(a1 ?? '')) fail(`transactionId harus angka.\n\n${USAGE}`);
    req = ['POST', `/admin/transactions/${a1}/retry`, undefined];
  } else if (cmd === 'biller') {
    const status = (a2 ?? '').toUpperCase();
    if (!/^\d+$/.test(a1 ?? '') || !BILLER_STATUSES.includes(status)) fail(`Format: biller <billerId> <${BILLER_STATUSES.join('|')}>.`);
    const body = { status };
    if (a3) {
      if (status !== 'MAINTENANCE') fail('aktifKembali hanya untuk status MAINTENANCE.');
      const hours = /^(\d+)h$/.exec(a3);
      const at = hours ? new Date(Date.now() + Number(hours[1]) * 3_600_000) : new Date(a3);
      if (Number.isNaN(at.getTime())) fail(`aktifKembali tidak dikenali: "${a3}". Pakai mis. 3h atau 2026-12-17T08:00:00+07:00.`);
      body.reactivateAt = at.toISOString();
    }
    req = ['PATCH', `/admin/billers/${a1}/status`, body];
  } else {
    fail(`Perintah tidak dikenal: ${cmd}\n\n${USAGE}`);
  }

  const login = await call('POST', '/auth/admin/login', { username: USERNAME, password: PASSWORD });
  if (login.status !== 200 || !login.data?.accessToken) {
    fail(`Login admin gagal (${login.status} ${login.error?.code ?? ''}). Cek ADMIN_USERNAME/ADMIN_PASSWORD atau seed BE.`);
  }

  const [method, path, body] = req;
  const r = await call(method, path, body, login.data.accessToken);
  console.log(`${method} ${path} → ${r.status}`);
  console.log(JSON.stringify(r.data ?? r.error ?? null, null, 2));
  if (r.status >= 400) process.exit(1);
}

main();
