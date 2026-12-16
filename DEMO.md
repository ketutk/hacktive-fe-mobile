# Naskah Demo wondr SubSync (mode API, ± 8 menit)

Naskah ini menggantikan urutan demo di `02-User-Flow.md` §E. Bedanya:

- **Data dari seed BE.** Angka di layar sesuai seed BE, bukan angka contoh PRD §4 (keputusan Q3).
- **Tanpa Web Admin.** Web Admin di luar scope. Pekerjaan Admin Ops (scheduler, retry, status biller) dijalankan operator dengan `npm run demo:admin` di laptop.
- **Fitur yang belum didukung BE tidak didemokan.** Daftarnya ada di [bagian akhir](#yang-tidak-didemokan).

Semua langkah dan angka di bawah diuji 15 Des 2026 di emulator Android (dev build, mode API). Datanya dari skema Oracle hasil `db:setup` yang baru, dengan BE `c4fd672`. BE terbaru `dc9212c` (PR BE #12 dan #13) dicek ulang di hari yang sama: login, refresh token, logout, dan langkah 7 (biller perbaikan bertahan, tidak diaktifkan ulang oleh cron baru) tetap sesuai. Bagian lain tidak memakai kode yang berubah.

## Peran

| Peran | Tugas |
|---|---|
| **Presenter** | Memegang HP/emulator dan bercerita. |
| **Operator** | Menjalankan perintah `demo:admin` di terminal saat diminta naskah. Satu orang bisa merangkap keduanya. |

## Persiapan (H-1 atau 30 menit sebelum demo)

1. **Reset data BE** supaya angka sama dengan naskah. Ikuti README bagian [Reset data demo](./README.md#reset-data-demo): drop user `SUBSYNC`, lalu `npm run db:setup`, lalu `npm run dev`.
2. **Jalankan Metro mode API** dari folder FE. Isi `.env` dengan `EXPO_PUBLIC_USE_MOCK=false` dan `EXPO_PUBLIC_API_BASE_URL=http://localhost:3000`, lalu:
   ```bash
   npx expo start --dev-client --clear
   ```
3. **Emulator/HP:** sambungkan port, lalu hapus data app supaya onboarding muncul dari awal:
   ```bash
   adb reverse tcp:8081 tcp:8081 && adb reverse tcp:3000 tcp:3000
   ```
   ```bash
   adb shell pm clear id.co.bni.wondr.subsync.lite
   ```
4. **Buka app sekali sebelum demo**, lalu bereskan tiga hal ini:
   - Izin *nearby devices* muncul (setelah `pm clear` bisa dua kali berturut-turut): pilih **Don't allow** setiap kali. Tidak dibutuhkan karena app memakai `adb reverse`.
   - Tutup intro menu dev Expo, lalu buka menu dev (`adb shell input keyevent 82`) dan matikan **Tools button**. Tombol roda gigi itu menutupi tombol Keluar di Beranda.
   - Layar login email harus menampilkan "Server terhubung · database connected".
5. **Sidik jari:** emulator harus sudah punya PIN layar dan satu sidik jari terdaftar (Settings → Security). Saat demo, "tempelkan jari" dengan:
   ```bash
   adb -e emu finger touch 1
   ```
6. **Tanggal:** tanggal tagih seed adalah Spotify 25, Netflix 28, PLN 20, dan IndiHome 15 (untuk mandat baru). Di perintah operator, ganti `YYYY-MM` dengan bulan demo, misalnya `2026-12`.

> Setelah gladi (Q-07), **reset lagi data BE dan hapus data app**. Gladi mengubah saldo, transaksi, dan mandat.

## Alur demo

### 1. Pembuka & login Dimas (± 1 menit)

| # | Layar | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Welcome | Ceritakan masalahnya: tagihan rutin tersebar dan sering lupa. `[Login]` | Form "Masuk ke wondr" |
| 2 | Login | `dimas.aditya@gmail.com` / `Password123!` → `[Masuk]` | Tawaran "Masuk lebih cepat dengan Sidik jari?" |
| 3 | Sheet | `[Aktifkan Sidik jari]`, lalu `[Daftarkan sekarang]` → sentuh sidik jari | Kunci perangkat terdaftar untuk menyetujui autodebet |
| 3a | Dialog sistem | Izin notifikasi → **Allow** | Tidak ada yang berubah di layar. Token push didaftarkan ke BE (butuh build dengan Firebase; tanpa itu app tetap jalan) |
| 4 | Beranda | Tunjukkan saldo dan kartu tagihan | **BNI Taplus Muda Rp8.500.000** · "Tagihan rutinmu bulan ini **Rp244.490** · Aman" |
| 5 | Beranda | `[SubSync]` (badge BARU) | Dashboard: estimasi Desember **Rp244.490**, **2 langganan aktif**: Spotify Rp54.990 (tgl 25), Netflix Rp186.000 (tgl 28) |

### 2. Aktivasi IndiHome dengan sidik jari sekali (± 2 menit)

| # | Layar | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Dashboard | `[Tambah Autodebet]` | Katalog. Spotify & Netflix bertanda "Terdaftar" |
| 2 | Katalog | `[Indihome Fiber]` | Form "ID Pelanggan Indihome (12 digit)" |
| 3 | Form | Ketik `12233445566` (11 digit) | "Format ID tidak sesuai" (validasi regex dari BE) |
| 4 | Form | Tambah `7` → `122334455667` → `[Cek Tagihan]` | "Format ID sesuai", lalu hasil: **DIMAS ADITYA** · estimasi **±Rp425.000** · tiap tgl 15 · biaya admin Rp2.500 · total **±Rp427.500** |
| 5 | Form | Jelaskan "Nominal berubah": nominal resmi dikirim biller menjelang jatuh tempo. Gulir, centang kuasa debet → `[Lanjut Verifikasi]` | Sheet konfirmasi: "Verifikasi ini hanya sekali. Bulan berikutnya didebet otomatis tanpa scan ulang." |
| 6 | Sheet | `[Verifikasi dengan sidik jari]` → sentuh sidik jari | "Autodebet Indihome Fiber aktif!" · No. mandat `MDT-…` |
| 7 | Berhasil | `[Lihat di Kalender]` | Kalender: titik di tgl 15 (Telco), 25 & 28 (Streaming). Total bulan ini **Rp246.990** |
| 8 | Kalender | `[Daftar]` | Linimasa per minggu: IndiHome "Menunggu tagihan", Spotify Rp54.990, Netflix Rp186.000 |

> IndiHome tampil "Menunggu tagihan" karena BE baru mengisi nominal tagihan variabel saat debet pertama (KNOWN-ISSUES #15). Total kalender Rp246.990 = Spotify Rp56.490 + Netflix Rp188.000 + biaya admin IndiHome Rp2.500.

### 3. Jeda & lanjutkan langganan (± 1 menit)

| # | Layar | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Kalender (Daftar) | `[Netflix Standard]` | Detail: Aktif · Rp186.000 · berikutnya 28 · Pengingat H-3 · "Belum ada pembayaran" |
| 2 | Detail | `[Jeda]` → `[Ya, Jeda]` | Chip **Dijeda**, "Tidak ada debet sampai kamu melanjutkannya." |
| 3 | Detail | `[‹]` | Total bulan ini turun ke **Rp58.990**. Di dashboard, Netflix bertanda "Dijeda" |
| 4 | Dashboard | `[Netflix Standard]` → `[Lanjutkan]` | Kembali **Aktif**, berikutnya 28 |

### 4. Pengaturan pengingat (± 30 detik)

| # | Layar | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Tab `[Pengaturan]` | Tunjukkan pilihan H-7…Nonaktif, peringatan kenaikan tarif, e-receipt | Default **H-3**: "Kami kabari 3 hari sebelum saldo terpotong." |
| 2 | | (Opsional) pilih H-5 → `[Simpan]`, lalu kembalikan ke **H-3** → `[Simpan]` | Toast "Preferensi disimpan" |

Pengingat harus kembali ke **H-3** supaya langkah 5 cocok.

### 5. Pengingat H-3 dan debet otomatis Spotify (± 2 menit)

| # | Siapa | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Presenter | Cerita: "Tiga hari sebelum tanggal 25, jam 05.00, sistem mengirim pengingat." | — |
| 2 | Operator | `npm run demo:admin -- reminders YYYY-MM-22` | `notificationsSent: 1` |
| 3 | Presenter | Tab `[Notifikasi]` | "Pengingat debet: Spotify Premium" · "Spotify Premium (Rp56.490) akan didebet tanggal 25. Saldo kamu mencukupi." Ketuk → detail Spotify |
| 4 | Presenter | Cerita: "Hari H, jam 05.15, debet berjalan tanpa sidik jari." | — |
| 5 | Operator | `npm run demo:admin -- debits YYYY-MM-25` | `succeeded: 1`, `totalVolumeSettled: "54990.00"` |
| 6 | Presenter | Dashboard → `[Spotify Premium]` | Riwayat pembayaran: **Rp56.490 · Berhasil** (paling atas) |
| 7 | Presenter | Ketuk baris riwayat itu | Bukti Transaksi: Pembayaran Berhasil · Rp56.490 · nominal Rp54.990 + admin Rp1.500 · No. referensi `SPOTIFY-PREM-…` |
| 8 | Presenter | `[Bagikan]` (lalu tutup) · `[Unduh PDF]` (lalu tutup) | Sheet WhatsApp / Salin ringkasan / Simpan gambar · share sheet Android berisi PDF |
| 9 | Presenter | Kembali ke Beranda | Saldo **Rp8.443.510** (Rp8.500.000 − Rp56.490) |

Tanggal di riwayat dan struk adalah tanggal perintah dijalankan, bukan tanggal 25, karena debet disimulasikan lebih awal.

### 6. Ratna: debet yang tertunda dicoba ulang (± 1,5 menit)

| # | Siapa | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Presenter | Beranda `[Keluar]` → `[Keluar]` | Welcome. Sesi Dimas terkunci dengan sidik jari |
| 2 | Presenter | `[Login]` → tekan Back di prompt sidik jari → `[Masuk dengan email]` | Form login. Sheet "Sidik jari tidak dikenali" yang muncul sesaat itu normal |
| 3 | Presenter | `ratna.sari@gmail.com` / `Password123!` → `[Nanti saja]` → `[Lewati]` | Beranda Ratna: Taplus Bisnis **Rp18.250.000** · tagihan bulan ini **Rp1.852.500** |
| 4 | Presenter | `[SubSync]` | 1 langganan aktif: PLN ±Rp1.850.000 tgl 20. Kartu "Segera didebet" hanya muncul bila demo jatuh 7 hari sebelum tgl 20 |
| 5 | Presenter | `[PLN Pascabayar]` | Chip **Dicoba ulang**, Rp1.852.500, "Pembayaran tertunda: Biller sedang bermasalah sehingga debet belum berhasil. Tidak ada dana yang terpotong." Status pendebetan: "Autodebet gagal · Biller tidak merespons" |
| 6 | Presenter | Cerita: "Biller timeout, transaksi masuk antrean. Tim BNI mencoba ulang dengan kunci idempoten yang sama, jadi tidak ada debet ganda." | — |
| 7 | Operator | `npm run demo:admin -- retry-queue` | `succeededCount: 1` |
| 8 | Presenter | Tarik layar detail ke bawah | Riwayat: Rp1.852.500 · **Berhasil (dicoba ulang)** |
| 9 | Presenter | Tab `[Notifikasi]` | "PLN Pascabayar berhasil didebet" · `[Lihat struk]` |
| 10 | Presenter | Beranda | Saldo **Rp16.397.500** |

### 7. Penutup: biller dalam perbaikan (± 30 detik, opsional)

| # | Siapa | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Operator | `npm run demo:admin -- biller 4 MAINTENANCE 3h` | Status IndiHome `MAINTENANCE`, dijadwalkan aktif kembali 3 jam lagi (BE-14) |
| 2 | Presenter | SubSync → `[Tambah Autodebet]` → `[Indihome Fiber]` | Label "Sedang perbaikan" dan toast "Layanan sedang dalam perbaikan dan diperkirakan aktif kembali pukul HH.MM WIB." Tanpa `3h`, toast berbunyi "… Coba lagi nanti." |
| 3 | Operator | `npm run demo:admin -- biller 4 ACTIVE` | Kembali normal |

## Waktu (gladi 15 Des 2026)

Gladi di emulator, tanpa narasi, memakan sekitar 6 menit:

| Bagian | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Detik | 41 | 64 | 51 | 26 | ± 70 | 96 | 18 |

Dengan narasi, perkiraannya 8–10 menit. Kalau waktunya kurang, lewati bagian 4 dan 7. Respons BE paling lama ada di cek tagihan (inquiry), sekitar 1–4 detik; isi jeda itu dengan menjelaskan validasi ID.

## Cadangan bila BE bermasalah saat demo

**Pakai mode mock.** Jalankan Metro dengan `EXPO_PUBLIC_USE_MOCK=true`, atau pasang APK profil EAS `demo`. Login dengan akun yang sama. Angka mock mengikuti seed. Menu dev (tekan lama logo wondr) bisa:

- **Hari ini:** menggeser tanggal untuk pengingat.
- **Skenario:** menyiapkan kenaikan tarif, saldo kurang, atau biller perbaikan.
- **Simulasi:** mengirim push simulasi, atau **Notifikasi HP dari inbox (5 dtk)**: notifikasi Android sungguhan dari notifikasi inbox terbaru yang belum dibaca. Tekan Home, ketuk notifikasinya: struk atau detail langganan terbuka (setelah buka kunci bila app terkunci).

Langkah operator `demo:admin` tidak berlaku di mode mock.

## Yang tidak didemokan

| Bagian naskah lama (§E) | Alasan |
|---|---|
| C1–C8 Web Admin (Budi) | Di luar scope. Diganti perintah operator `demo:admin` |
| A5 price hike YouTube | Butuh BE-06 (deteksi kenaikan tarif). Di mode mock: menu dev → Skenario → Tarif naik |
| Push notification dari server (M-13) | Sejak 15 Des 2026 bisa (FCM terpasang, diuji di emulator: BE `reminders` → notifikasi HP → ketuk → detail, tercatat dibaca). Syarat: dev client dibangun ulang dengan `google-services.json`, BE dijalankan dengan `EXPO_PUSH_ENABLED=true`, perangkat punya Google Play Services. Belum masuk naskah karena belum digladikan di perangkat demo; cadangan: inbox Notifikasi, atau menu dev → Notifikasi HP di mode mock |
| "Sudah dibayar" di kalender | Masih Rp0 sampai BE-08 tersedia. Jangan menyorot kartu ini |
| Jam aktif kembali biller perbaikan | Butuh BE-14. Saat ini teks umum "Coba lagi nanti" |
| Jam di inbox | Tampil 7 jam lebih awal (KNOWN-ISSUES #12). Jangan menyorot jamnya |
