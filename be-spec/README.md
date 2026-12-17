# be-spec — Spesifikasi Gap Backend untuk wondr SubSync Mobile

| Item | Nilai |
|---|---|
| Untuk | Backend developer `hacktive-be-core` |
| Dari | Tim FE mobile (`hacktive-fe-mobile-sample`, branch `feat/subsync-ui`) |
| Versi | 6 Des 2026 · Fase 2 backlog |
| Acuan kode BE | `hacktive-be-core@main` (`2a21556`, 8 Des 2026), dibaca tanpa diubah. **15 Des 2026:** rujukan `file:baris` disesuaikan dengan `dc9212c` (setelah PR BE #10, #12, #13); `contract:check` di versi ini tetap 0/10. **16 Des 2026:** BE `d8bc68d` (PR BE #14 "mobile revisions") memenuhi BE-06, 07, 08, 09, 10, 12, 13, 14 dan seed; `contract:check` **9/10** (sisa BE-04); BE-04 kemudian dibatalkan (kesepakatan FE–BE), sehingga `contract:check` **9/9**. Status temuan lain di [KNOWN-ISSUES](KNOWN-ISSUES.md). Setup DB kini lewat `npm run db:setup`; Docker dan `01_schema.sql` sudah dihapus BE dev |
| Ringkasan lama | `../BE-HANDOFF.md` di folder capstone (versi ringkas; folder ini versi terperinci) |

FE sudah selesai dengan data mock (Fase 1). Semua layar memakai field di bawah ini. Di mode API, field yang belum ada diganti fallback dan ditandai `TODO(BE-xx)` di kode FE. Bentuk JSON di setiap tiket **sama persis dengan yang dipakai mock FE** (`src/mocks/`) dan tipe FE (`src/api/*.api.ts`, `src/data/types.ts`). Kalau BE mengubah nama atau bentuk field, kabari tim FE supaya mock dan tipe ikut diubah.

## Indeks tiket

| ID | Prioritas | Judul | Layar | Bergantung pada | Cek FE |
|---|---|---|---|---|---|
| [BE-01](BE-01.md) | High | `db:init` gagal di DB kosong: tablespace `USERS` tidak dibuat (✅ selesai 15 Des 2026: PR BE #10 masuk `main` `c4fd672`) | Semua (setup lokal) | — | `infra` |
| [BE-08](BE-08.md) | High | Ringkasan bulan & status bayar di kalender (✅ `d8bc68d`) | M-02, M-03, M-04 | — | `BE-08` |
| ~~[BE-04](BE-04.md)~~ | — | **Dibatalkan 16 Des 2026** (kesepakatan FE–BE): toggle e-receipt dihapus dari app | — | — | — |
| ~~[BE-05](BE-05.md)~~ | — | **Dibatalkan 9 Des 2026**: fitur jarang dipakai ditiadakan | — | — | — |
| [BE-06](BE-06.md) | Medium | Price hike tersimpan + "Tetap Lanjutkan" (✅ `d8bc68d`) | M-03, M-09, M-11 | — | `BE-06` |
| [BE-07](BE-07.md) | Low | Riwayat nominal 6 bulan per mandat (✅ `d8bc68d`) | M-09 | — | `BE-07` |
| [BE-09](BE-09.md) | Low | Validasi `daysBefore` sesuai pilihan PRD (✅ `d8bc68d`) | M-10 | — | `BE-09` |
| [BE-10](BE-10.md) | Low | Nomor mandat, nomor referensi, kode alasan gagal (✅ `d8bc68d`) | M-08, M-09, M-12 | — | `BE-10` |
| [BE-12](BE-12.md) | Low | Tanggal tagih pada hasil inquiry (✅ `d8bc68d`) | M-06, M-07 | — | `BE-12` |
| [BE-13](BE-13.md) | Low | Pengingat manual saat biller tidak merespons (✅ `d8bc68d`) | M-17 | BE-09 | `BE-13` |
| [BE-14](BE-14.md) | Low | Perkiraan aktif kembali biller MAINTENANCE untuk nasabah (✅ `d8bc68d`) | M-05, M-06 | PR BE #10 | `BE-14` |
| [BE-11](BE-11.md) | Medium | Postman, dokumen integrasi, tes (✅ `d8bc68d`) | — | semua di atas | — |
| [SEED](SEED.md) | Medium | Data seed demo agar mode API setara mock (✅ `d8bc68d`; KNOWN-ISSUES #21, #23, #24 selesai di `697528e`, #26 di `54c20cc`, #25 disengaja) | Semua | BE-06…BE-13 | `seed` |
| [KNOWN-ISSUES](KNOWN-ISSUES.md) | — | Temuan BE di luar gap fitur | — | — | — |

BE-02 dan BE-03 dibatalkan (keputusan produk: login biometrik hanya unlock lokal, pengingat hanya global). BE-05 dibatalkan 9 Des 2026, BE-04 dibatalkan 16 Des 2026. **Dengan `d8bc68d`, semua tiket yang masih berlaku sudah selesai** (`contract:check` 9/9); sisa permintaan ke BE ada di [KNOWN-ISSUES](KNOWN-ISSUES.md) (#18 dan seed).

**Urutan kerja yang disarankan:** BE-08 → BE-06 → BE-07, BE-09, BE-10, BE-12 → BE-13, BE-14 → SEED → BE-11. BE-11 sebaiknya dicicil di tiap tiket karena aturan sinkronisasi Postman (lihat di bawah).

## Konvensi BE yang wajib diikuti (dari kode yang ada)

- **Struktur modul:** `src/<module>/{route,controller,model,service}.ts`. Entity TypeORM, skema Zod, dan interface DTO ada di `*.model.ts`. Mapper DTO berupa fungsi privat di service (contoh: `toMandateDTO` di `src/subscriptions/subscriptions.service.ts:43`).
- **Skema DB:** `synchronize: false` (`db/data-source.ts:17`). Perubahan skema **hanya lewat migrasi** di `db/migrations/` (`.requirements/CODING_RULES.md:17`). Migrasi baru wajib didaftarkan di array `migrations` pada `db/data-source.ts`, lalu samakan `.requirements/DATABASE_SCHEMA.md`. Sejak `2a21556` migrasi adalah **satu-satunya** sumber skema (`01_schema.sql` sudah dihapus); `npm run db:setup` menjalankannya untuk developer baru.
- **Gaya DDL migrasi:** idempoten. Untuk tabel dan index pakai `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` (didukung Oracle 23, pola `1733100000000-InitialSchema.ts`). Untuk `ALTER TABLE … ADD`/`DROP` kolom atau constraint, cek dulu `user_tab_cols` / `user_constraints` lalu `EXECUTE IMMEDIATE` hanya bila perlu (pola `1733300000000-RemoveZombieInactivityTracking.ts`). `down()` harus membalik semuanya.
- **Boolean Oracle:** `CHAR(1)` `'Y'/'N'` dengan `CHECK` dan `oracleBooleanTransformer` (`lib/oracle-transformers.ts`).
- **Uang:** `NUMBER(15,2)` di DB, dikirim sebagai **string 2 desimal** di JSON (`"186000.00"`), dihitung dengan `lib/money.ts` (decimal.js). Jangan pakai `number` untuk uang.
- **Waktu:** semua perhitungan tanggal tagih dan bulan memakai **WIB (Asia/Jakarta)**. Timestamp dikirim ISO-8601 UTC.
- **Respons:** `sendSuccess` → `{ success, message, data }`, `sendPaginated` menambah `meta` (`lib/response.ts`). Error: `throw new XxxError(code, message)` dari `lib/errors.ts` → `{ success:false, error:{ code, message, details?, requestId? } }`.
- **Kode error:** FE bercabang berdasarkan `error.code`. Kode yang sudah dipakai FE dan **jangan diganti**: `MANDATE_ALREADY_EXISTS`, `PARTNER_TIMEOUT`, `BILLER_IN_MAINTENANCE`, `INVALID_BIOMETRIC_*`, `MANDATE_NOT_FOUND`, `INVALID_CREDENTIALS`, `ACCOUNT_SUSPENDED`. Kode baru di spek ini ditulis di tiap tiket.
- **Field baru di respons bersifat aditif.** Jangan menghapus atau mengganti nama field lama. Klien lama harus tetap berjalan.

## Definition of Done umum (berlaku untuk setiap tiket)

- [ ] Migrasi `up` dan `down` jalan di Oracle Free lokal (`npm run migration:run` lalu `npm run migration:revert`).
- [ ] `npm run db:setup` di container Oracle baru menghasilkan skema yang sama (migrasi baru ikut terdaftar di `db/data-source.ts`). `.requirements/DATABASE_SCHEMA.md` sudah disamakan.
- [ ] Tes unit (service) dan integrasi (supertest + DataSource in-memory di `test/helpers/*-test-helpers.ts`) ditambah. `npm test` dan `npm run typecheck` hijau.
- [ ] Postman collection + environment diperbarui (`postman/wondr-subsync.postman_*.json`, aturan `CODING_RULES.md §10.1`).
- [ ] `.requirements/<MODUL>.md` dan `.integrations/mobile/MOBILE_0x_*.md` terkait diperbarui.
- [ ] `npm run contract:check` di repo FE menunjukkan baris tiket tersebut ✅ (lihat di bawah).

## Cara FE memeriksa BE (`npm run contract:check`)

Repo FE punya skrip yang login sebagai persona seed lalu memanggil endpoint terkait dan melaporkan status tiap tiket:

```bash
API_URL=http://localhost:3000/api/v1 npm run contract:check
```

```text
BE-06  mandat.priceHike + POST …/price-hike/acknowledge  ✅
BE-08  calendar.totalPaid … fundingSummary            ✅
...
```

`--strict` mengembalikan exit code 1 bila ada yang belum ✅. Ini dipakai sebagai gerbang sebelum Fase 3 (integrasi FE ↔ BE). Setiap tiket punya bagian **"Cara cek dari FE"** yang menjelaskan apa yang diperiksa.

## Format setiap tiket

1. **Masalah & dampak di app**
2. **Kontrak API** (request/response + aturan field + kode error)
3. **Perubahan DB** (DDL migrasi)
4. **Logika** (lokasi di BE + pseudo-code)
5. **Kriteria terima**
6. **Cara cek dari FE**
