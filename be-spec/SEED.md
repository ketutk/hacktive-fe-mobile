# SEED · Data seed demo agar mode API setara mock

> **Status 16 Des 2026:** seed BE `d8bc68d` sudah memuat isi spek ini (biller YouTube & Vidio, rekening kedua Dimas, 10 mandat termasuk kenaikan tarif YouTube dan IndiHome dijeda, riwayat 6 bulan, debet gagal Netflix, notifikasi berbahasa Indonesia). `contract:check`: `seed ✅ (10 mandat, hike=ya, FAILED=1)`. Sisa catatan seed ada di [KNOWN-ISSUES](KNOWN-ISSUES.md) #21 (kenaikan tarif tidak pulih), #23 (Spotify lunas sebelum tanggal tagih), #24 (tanggal dan kunci debet gagal Netflix), #25 (nominal PLN Dimas). **Update 17 Des 2026:** #21, #23, #24 selesai di `697528e`, #26 (retry PLN Ratna) di `54c20cc`, dan #25 dikonfirmasi disengaja untuk demo kenaikan tarif. Naskah demo memakai seed ini: [`DEMO.md`](../DEMO.md). Bagian di bawah dipertahankan sebagai acuan.

## Mengapa
Seed BE sekarang (`db/seeds/seed.ts`) hanya berisi:
- Dimas (Spotify, Netflix) dan Ratna (PLN);
- 1 transaksi SUCCESS dan 1 transaksi RETRY_QUEUE;
- 1 notifikasi nasabah (berbahasa Inggris).

Mock FE (`src/mocks/store.ts`, `src/mocks/selectors.ts`) bisa menampilkan kenaikan tarif, debet gagal, riwayat 6 bulan, rekening kedua, biller perbaikan, dan inbox lengkap. Tanpa data tambahan, demo mode API akan menampilkan dashboard tanpa kartu peringatan, grafik kosong, dan inbox nyaris kosong.

**Prinsip:**
- Keputusan produk: identitas, kode biller, dan nominal seed yang sudah ada **tidak diubah**. Semua di bawah ini **tambahan**.
- Idempoten dengan pola `findOne` → `save` yang sudah dipakai `seed.ts` (kunci alami di kolom "Kunci idempoten").
- Tanggal dihitung **relatif terhadap waktu seed dijalankan** (`now`) agar demo selalu segar. Kunci idempoten transaksi memakai bulan relatif (lihat catatan di bawah).
- Membutuhkan kolom dari BE-06, BE-10, dan BE-12 (BE-04 dibatalkan 16 Des 2026). Bagian yang bergantung pada tiket yang belum selesai dilewati dulu.

## 1. Biller tambahan
| billerCode | displayName | category | nature | fixedAmount | bniFee | regex | status | defaultBillingDay | Untuk state |
|---|---|---|---|---|---|---|---|---|---|
| `YOUTUBE_PREM` | YouTube Premium | STREAMING | FIXED | 71000.00 | 1500.00 | email (sama seperti Spotify) | ACTIVE | 12 | Price hike (M-03, M-09) |
| `VIDIO_PLAT` | Vidio Platinum | STREAMING | FIXED | 39000.00 | 1500.00 | email | **MAINTENANCE** | 5 | Biller perbaikan (M-05) |

Kunci idempoten: `billerCode`. `VIDIO_PLAT` sama dengan `MAINTENANCE_BILLER` di mock.

## 2. Rekening tambahan
| Pemilik | accountNumber | accountType | balance | status | Untuk state |
|---|---|---|---|---|---|
| Dimas | `0987650012` | BNI TAPLUS | 4200000.00 | ACTIVE | Pilih sumber dana (M-06), sama dengan `SECOND_ACCOUNT` di mock |

Kunci: `accountNumber`.

## 3. Mandat tambahan / pembaruan kolom baru
| Pemilik | Biller | customerRefNumber | billingCycleDay | status | lastDetectedAmount | Kolom baru | Untuk state |
|---|---|---|---|---|---|---|---|
| Dimas | `YOUTUBE_PREM` | `dimas.aditya@gmail.com` | 12 | ACTIVE | **59000.00** | `PRICE_HIKE_AMOUNT=71000.00`, `PRICE_HIKE_DETECTED_AT=now−3 jam` (BE-06) | Kartu "naik 20,34% · Rp59.000 → Rp71.000" + "Tetap Lanjutkan" |
| Ratna | `TELKOM_INDI` | `112233445566` | 15 | **PAUSED** | 425000.00 | — | Mandat dijeda (M-03/M-04 abu-abu, M-09 "Lanjutkan") |

- Kunci: `userId + billerId + customerRefNumber`.
- `biometricToken` diisi dengan string hex 64 karakter yang berbeda per mandat, `IS_BIOMETRIC_VERIFIED='Y'`, seperti mandat seed.

Catatan beda dengan mock: mock memakai Netflix untuk skenario kenaikan tarif. Di seed, kenaikan tarif dipindah ke YouTube karena harga Netflix (FIXED 186.000) tidak boleh diubah, dan ini juga sesuai contoh Figma M-03 (Rp59.000 → Rp71.000).

## 4. Transaksi tambahan (riwayat & gagal)
`M` = bulan berjalan (WIB) saat seed dijalankan. `executedAt` = tanggal tagih mandat pada bulan tersebut, jam 05:15 WIB (dibatasi ke akhir bulan).

| Mandat | Bulan | status | amount | fee | responseCode | failureReason / failureCode | idempotencyKey |
|---|---|---|---|---|---|---|---|
| Dimas Spotify | M−6 … M−1 | SUCCESS | 54990.00 | 1500.00 | 200 | — | `seed-hist-m{mandateId}-{YYYY-MM}` |
| Dimas Netflix | M−6 … M−1 | SUCCESS | 186000.00 | 2000.00 | 200 | — | sama |
| Dimas YouTube | M−3 … M−1 | SUCCESS | 59000.00 | 1500.00 | 200 | — | sama |
| Dimas Netflix | M (2 hari lalu) | **FAILED** | 186000.00 | 2000.00 | 422 | `Account balance is insufficient for this debit` / `INSUFFICIENT_BALANCE` | `seed-failed-m{mandateId}-{YYYY-MM}` |
| Ratna PLN | M−6 … M−1 | SUCCESS | 1782000.00 + 11350 × (6 − i), i = 6…1 → 1782000.00, 1793350.00, …, 1839100.00 | 2500.00 | 200 | — | `seed-hist-m{mandateId}-{YYYY-MM}` |

- PLN dibuat naik bertahap agar grafik mini M-09 (BE-07) terlihat, setara dengan jitter di skenario `history` mock.
- Kunci idempoten **tidak boleh** memakai format scheduler `subsync-m{id}-{YYYY-MM}`. Bila memakainya, scheduler akan menganggap bulan itu sudah didebet. Sebaliknya, kunci seed lama `seed-subsync-m1-2026-11` justru membuat scheduler mendebet ulang November (lihat [KNOWN-ISSUES.md](KNOWN-ISSUES.md) #3).
- Transaksi bulan **M** untuk Spotify sudah ada dari seed lama hanya bila M = 2026-11. Jangan menambah SUCCESS di bulan M untuk mandat lain, agar dashboard menampilkan campuran PAID/UPCOMING/FAILED.

## 5. Notifikasi tambahan (Bahasa Indonesia, sama dengan mock)
| Penerima | category | eventType | title | body | reference | isRead | createdAt | dedupKey |
|---|---|---|---|---|---|---|---|---|
| Dimas | SUBSCRIPTION | MANDATE_REMINDER | Pengingat debet: Netflix Standard | Netflix Standard (Rp186.000) akan didebet tanggal 28. Saldo kamu mencukupi. | MANDATE · Netflix | N | now−5 jam | `seed-ntf-dimas-reminder-netflix` |
| Dimas | TRANSACTION | DEBIT_SUCCESS | Debet berhasil: Spotify Premium | Spotify Premium Rp56.490 (termasuk biaya admin Rp1.500) berhasil didebet dari rekening BNI Taplus Muda •••4321. | TRANSACTION · Spotify M−1 | Y | 7 hari lalu | `seed-ntf-dimas-success-spotify` |
| Dimas | SUBSCRIPTION | PRICE_HIKE_ALERT | Lonjakan tagihan: YouTube Premium | Tarif YouTube Premium naik 20,34% (Rp59.000 → Rp71.000). Cek rincian sebelum tanggal 12. | MANDATE · YouTube | N | now−3 jam | `seed-ntf-dimas-hike-youtube` |
| Dimas | TRANSACTION | DEBIT_FAILED | Debet gagal: Netflix Standard | Saldo rekening tidak mencukupi sehingga debet dibatalkan. | TRANSACTION · Netflix FAILED | N | 2 hari lalu | `seed-ntf-dimas-failed-netflix` |
| Ratna | SUBSCRIPTION | MANDATE_REMINDER | Pengingat debet: PLN Pascabayar | Tagihan PLN Pascabayar jatuh tempo tanggal 20. Saldo kamu mencukupi. | MANDATE · PLN | N | now−20 jam | `seed-ntf-ratna-reminder-pln` |
| Ratna | TRANSACTION | DEBIT_FAILED | Pembayaran PLN tertunda | Penagihan PLN Pascabayar gagal karena gangguan mitra dan akan dicoba ulang. | TRANSACTION · PLN RETRY_QUEUE (seed lama) | Y | 1 hari lalu | `seed-ntf-ratna-retry-pln` |

- `channel: 'IN_APP'`, `deliveryStatus: 'SENT'`, `readAt` = `createdAt` bila `isRead='Y'`.
- `referenceId` diisi id hasil insert (mandat/transaksi), jadi notifikasi di-seed **setelah** mandat dan transaksi.
- Metadata mengikuti bentuk yang dipakai service:
  - reminder: `flags.priceHikeDetected`, `estimatedAmount`, `bniFee`, `totalEstimated`, `daysBefore`, `actions`;
  - transaksi: `transactionId`, `mandateId`, `billerCode`, `totalDebited`, `status`, `responseCode`, `failureCode`.
- Notifikasi seed lama berbahasa Inggris dibiarkan.

## 6. Preferensi
Baris preferensi Dimas dan Ratna yang ada tidak diubah. (Kolom BE-04 tidak lagi diminta: BE-04 dibatalkan 16 Des 2026.)

## 7. Skrip QA (bukan seed)
Saldo Ratna di bawah tagihan PLN untuk state M-16. Jangan dimasukkan ke seed karena mengubah data yang ada. Simpan sebagai `db/seeds/qa/low-balance-ratna.sql`:

```sql
UPDATE ACCOUNTS SET BALANCE = 1200000.00 WHERE ACCOUNT_NUMBER = '0123456789';
-- kembalikan: UPDATE ACCOUNTS SET BALANCE = 18250000.00 WHERE ACCOUNT_NUMBER = '0123456789';
```

## Kriteria terima
- [ ] `npm run db:seed` dua kali berturut-turut tidak menambah baris baru di run kedua.
- [ ] Login Dimas di app mode API menampilkan semua hal berikut tanpa menu dev:
  - kartu kenaikan tarif YouTube;
  - Netflix `FAILED` di kalender bulan ini;
  - grafik 6 bulan di detail Spotify/Netflix;
  - 4 notifikasi baru di inbox;
  - pilihan 2 rekening di aktivasi;
  - Vidio berstatus perbaikan di katalog.
- [ ] Login Ratna menampilkan PLN `RETRY_QUEUE` + grafik naik, serta Indihome dijeda.

## Cara cek dari FE
Baris `seed` di `npm run contract:check` ✅ bila persona Dimas punya ≥ 4 mandat, minimal satu dengan `priceHike` non-null, serta ≥ 1 transaksi `FAILED`.
