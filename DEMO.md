# Naskah Demo wondr SubSync (mode API, ± 9 menit)

Naskah ini menggantikan urutan demo di `02-User-Flow.md` §E. Bedanya:

- **Data dari seed BE.** Angka di layar sesuai seed BE, bukan angka contoh PRD §4 (keputusan Q3).
- **Tanpa Web Admin.** Web Admin di luar scope. Pekerjaan Admin Ops (scheduler, retry, status biller) dijalankan operator dengan `npm run demo:admin` di laptop.
- **Fitur yang belum didukung BE tidak didemokan.** Daftarnya ada di [bagian akhir](#yang-tidak-didemokan).

Semua langkah dan angka di bawah digladikan 16 Des 2026 di emulator Android (dev build, mode API) dengan BE `d8bc68d` dan skema Oracle yang baru dibuat dari `db:setup`. Angka yang berubah karena BE `697528e` (17 Des: seed #21/#23/#24, teks notifikasi #18, cron retry #14) dan `54c20cc` (17 Des: seed retry PLN Ratna #26, tanpa perubahan angka) sudah disesuaikan lewat API dengan skema baru, tetapi belum digladikan ulang di emulator. Beberapa angka bergantung pada tanggal demo (lihat [Persiapan](#persiapan-h-1-atau-30-menit-sebelum-demo) langkah 6).

## Peran

| Peran | Tugas |
|---|---|
| **Presenter** | Memegang HP/emulator dan bercerita. |
| **Operator** | Menjalankan perintah `demo:admin` di terminal saat diminta naskah. Satu orang bisa merangkap keduanya. |

## Persiapan (H-1 atau 30 menit sebelum demo)

1. **Data BE baru** supaya angka sama dengan naskah. Pilih salah satu:
   - **Reset:** ikuti README bagian [Reset data demo](./README.md#reset-data-demo): drop user `SUBSYNC`, lalu `npm run db:setup`, lalu `npm run dev`.
   - **Skema terpisah (tanpa menghapus data lama):** dari folder BE, buat skema baru lalu jalankan BE kedua di port 3002. Nama skema harus baru setiap gladi, karena seed tidak menimpa data yang sudah berubah.
     ```bash
     ORACLE_USER=SUBSYNC_DEMO npm run db:setup
     ```
     ```bash
     ORACLE_USER=SUBSYNC_DEMO PORT=3002 SCHEDULER_ENABLED=false npm run dev
     ```
     `SCHEDULER_ENABLED=false` mematikan cron BE (05.00 pengingat, 05.15 debet, 05.30 retry). Semua job demo dipicu operator; tanpa ini, BE yang menyala melewati 05.30 sudah mencoba ulang PLN Ratna sebelum bagian 7, sehingga kondisi "dicoba ulang" hilang. Untuk opsi Reset, tambahkan juga `SCHEDULER_ENABLED=false` di depan `npm run dev`.
     Di langkah 3, ganti `adb reverse tcp:3000 tcp:3000` dengan `adb reverse tcp:3000 tcp:3002`. Operator menambahkan `API_URL=http://localhost:3002/api/v1` di depan setiap perintah `demo:admin`.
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
   - Tutup intro menu dev Expo, lalu buka menu dev (`adb shell input keyevent 82`) dan matikan **Tools button**. Tombol roda gigi itu menutupi tombol Keluar di Beranda dan tombol `+` (Tambah autodebet) di dashboard SubSync.
   - Layar login email harus menampilkan "Server terhubung · database connected".
5. **Sidik jari:** emulator harus sudah punya PIN layar dan satu sidik jari terdaftar (Settings → Security). Saat demo, "tempelkan jari" dengan:
   ```bash
   adb -e emu finger touch 1
   ```
6. **Tanggal:** tanggal tagih seed adalah YouTube 12, IndiHome 15, PLN 20, Spotify 25, dan Netflix 28. Transaksi seed dibuat relatif terhadap waktu `db:setup`, jadi jalankan setup di bulan yang sama dengan demo. Di perintah operator, ganti `YYYY-MM` dengan bulan demo, misalnya `2026-12`. Kartu "Segera didebet" dan label H-x mengikuti tanggal hari ini.

> Setelah gladi (Q-07), **siapkan lagi data BE dan hapus data app**. Sejak BE 17 Des, `db:seed` memulihkan kenaikan tarif YouTube dan debet gagal Netflix, tetapi tidak mengembalikan saldo, transaksi lain (debet Netflix, retry PLN Ratna), mandat, dan langganan Spotify Ratna. Jadi tetap pakai data baru.

## Alur demo

### 1. Pembuka & login Dimas (± 1 menit)

| # | Layar | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Welcome | Ceritakan masalahnya: tagihan rutin tersebar dan sering lupa. `[Login]` | Form "Masuk ke wondr" |
| 2 | Login | `dimas.aditya@gmail.com` / `Password123!` → `[Masuk]` | Tawaran "Masuk lebih cepat dengan Sidik jari?" |
| 3 | Sheet | `[Aktifkan Sidik jari]`, lalu `[Daftarkan sekarang]` | Kunci perangkat terdaftar untuk menyetujui autodebet. Belum ada pindai: sidik jari baru diminta saat membuka app lagi dan saat menyetujui mandat |
| 3a | Dialog sistem | Izin notifikasi → **Allow** | Token push didaftarkan ke BE (butuh build dengan Firebase; tanpa itu app tetap jalan) |
| 4 | Beranda | Tunjukkan saldo dan kartu tagihan | **BNI Taplus Muda Rp8.500.000** (geser: Taplus Rp4.200.000) · "Tagihan rutinmu bulan ini **Rp969.490** · **2 dicek**" |
| 5 | Beranda | `[SubSync]` (badge BARU) | Dashboard: estimasi Desember **Rp969.490** · "4 langganan aktif · +Rp664.500 dari November" · "Sudah dibayar Rp0 dari Rp969.490 (0%)" · "Taplus Muda ••4321 · Rp8.500.000 · Cukup" |
| 6 | Dashboard | Gulir pelan | **Perlu dicek**: "YouTube Premium naik 20,3%" dan "Debet Netflix Standard gagal". **Langgananmu**: Spotify *Aktif*, Netflix *Gagal bayar*, YouTube *Aktif*, IndiHome *Dijeda*, PLN ±Rp650.000 |

### 2. Kenaikan tarif YouTube (± 1 menit)

| # | Layar | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Dashboard | Kartu "YouTube Premium naik 20,3%" → `[Cek]` | Detail: Rp71.000 · kartu "Tarif naik 20,3% · Rp59.000 → Rp71.000 mulai debet berikutnya. Setujui atau jeda dulu." |
| 2 | Detail | Cerita: "Kenaikan di atas 20% tidak langsung didebet diam-diam; nasabah diminta memutuskan." `[Tetap Lanjutkan]` | Kartu tarif naik hilang |
| 3 | Detail | `[‹]` | "Perlu dicek" tinggal satu kartu: Netflix |

### 3. Debet gagal, jeda & lanjutkan Netflix (± 1,5 menit)

| # | Layar | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Dashboard | Kartu "Debet Netflix Standard gagal · Tagihan Rp188.000 · belum terbayar bulan ini" → `[Lihat struk]` | Bukti Transaksi: **Pembayaran Gagal, Saldo Anda Tidak Cukup** · No. referensi `NETFLIX-STD-…` · Nominal Rp186.000 + admin Rp2.000 · Alasan gagal "Saldo tidak cukup" · No. mandat `MDT-…` |
| 2 | Struk | `[‹]` → kartu Netflix `[Cek]` | Detail: chip **Gagal bayar**, "Autodebet gagal · Saldo tidak cukup. Debet bulan ini tidak dicoba ulang otomatis, dan tidak ada dana yang terpotong." |
| 3 | Detail | `[Jeda]` → `[Ya, Jeda]` | Dialog "Tidak ada debet mulai 28 Des sampai kamu melanjutkannya." → chip **Dijeda**, kartu "Autodebet dijeda" |
| 4 | Detail | `[‹]` | Estimasi turun ke **Rp781.490** · "3 langganan aktif". Kartu "Perlu dicek" hilang karena langganan yang dijeda tidak dihitung |
| 5 | Dashboard | `[Netflix Standard]` → `[Lanjutkan]` → `[‹]` | Kembali **Rp969.490** · 4 langganan aktif · kartu gagal muncul lagi |

### 4. Pengaturan pengingat (± 30 detik, opsional)

| # | Layar | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Tab `[Pengaturan]` | Tunjukkan pilihan H-7…Nonaktif dan peringatan kenaikan tarif | Default **H-3**: "Kami kabari 3 hari sebelum saldo terpotong." |
| 2 | | (Opsional) pilih H-5 → `[Simpan]`, lalu kembalikan ke **H-3** → `[Simpan]` | Toast "Preferensi disimpan" |

Pengingat harus kembali ke **H-3** supaya langkah 5 cocok.

### 5. Pengingat H-3 PLN: kenaikan tarif terdeteksi (± 1,5 menit)

| # | Siapa | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Presenter | Cerita: "Tiga hari sebelum tanggal 20, jam 05.00, sistem mengecek tagihan resmi PLN ke mitra dan mengirim pengingat." | — |
| 2 | Operator | `npm run demo:admin -- reminders YYYY-MM-17` | `notificationsSent: 1`, `priceHikeWarnings: 1` |
| 3 | Presenter | Tab `[Notifikasi]` | Paling atas: **"Tarif PLN Pascabayar naik"** · "PLN Pascabayar (Rp1.852.500) akan didebet pada 20 Des. Saldo kamu mencukupi." · `[Lihat rincian]` `[Jeda]` |
| 4 | Presenter | Tab `[Ringkasan]` | Estimasi naik ke **Rp2.169.490** · "+Rp1.864.500 dari November". Perlu dicek: **"PLN Pascabayar naik 184,6% · Rp650.000 → Rp1.850.000 mulai 20 Des"** |

Seed menyimpan nominal PLN Dimas Rp650.000, sedangkan mitra (mock) menagih Rp1.850.000. Inbox menampilkan nominal; push di layar kunci (bila build punya Firebase dan BE `EXPO_PUSH_ENABLED=true`) berbunyi "Tarif PLN Pascabayar naik" · "Tagihan bulan ini lebih tinggi dari biasanya. Cek rinciannya sebelum didebet." tanpa nominal (BE 17 Des, #18).

### 6. Debet otomatis hari H: Netflix (± 1 menit)

| # | Siapa | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Presenter | Cerita: "Saldo Dimas sudah cukup. Hari H tanggal 28, jam 05.15, debet berjalan tanpa sidik jari." | — |
| 2 | Operator | `npm run demo:admin -- debits YYYY-MM-28` | `succeeded: 1`, `totalVolumeSettled: "186000.00"` |
| 3 | Presenter | Tarik dashboard ke bawah | "Sudah dibayar **Rp188.000** dari Rp2.169.490 (9%)" · rekening **Rp8.312.000** · Netflix *Lunas* · kartu gagal hilang |
| 4 | Presenter | Tab `[Notifikasi]` | "Netflix Standard berhasil didebet" · "Rp188.000 berhasil didebet untuk Netflix Standard. Struk tersedia." · `[Lihat struk]` |
| 5 | Presenter | `[Lihat struk]` → `[Bagikan]` (lalu tutup) · `[Unduh PDF]` (lalu tutup) | Bukti Transaksi: **Pembayaran Berhasil** · Rp188.000 · No. referensi `NETFLIX-STD-…` · nominal Rp186.000 + admin Rp2.000 · sheet WhatsApp / Salin ringkasan · share sheet Android berisi `Struk-NETFLIX-STD-….pdf` |

Tanggal di riwayat dan struk adalah tanggal perintah dijalankan, bukan tanggal 28, karena debet disimulasikan lebih awal. Riwayat Netflix bulan ini tetap satu baris: transaksi gagal dari seed berubah menjadi berhasil (kunci idempoten sama, #24). Jangan menjalankan `debits YYYY-MM-20` sebelum bagian 7: batch tanggal 20 juga mencoba ulang PLN Ratna.

### 7. Ratna: debet yang tertunda dicoba ulang (± 1,5 menit)

| # | Siapa | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Presenter | Beranda `[Keluar]` → `[Keluar]` | Welcome. Sesi Dimas terkunci dengan sidik jari |
| 2 | Presenter | `[Login]` → tekan Back di prompt sidik jari → `[Masuk dengan email]` | Form login. Sheet "Sidik jari tidak dikenali" yang muncul sesaat itu normal |
| 3 | Presenter | `ratna.sari@gmail.com` / `Password123!` → `[Nanti saja]` → `[Lewati]` | Beranda Ratna: Taplus Bisnis **Rp18.250.000** · tagihan bulan ini **Rp1.852.500 · 1 dicek** |
| 4 | Presenter | `[SubSync]` | Perlu dicek: **"Debet PLN Pascabayar sedang dicoba ulang"** · "Tagihan Rp1.852.500 · dicoba ulang otomatis pukul 05.30 WIB" |
| 5 | Presenter | Kartu itu → `[Cek]` | Chip **Dicoba ulang** · "Menunggu percobaan ulang: Pembayaran ini masuk antrean dan dicoba ulang otomatis setiap pagi pukul 05.30 WIB, maksimal 3 kali." · "Pembayaran tertunda: Biller sedang bermasalah sehingga debet belum berhasil. Tidak ada dana yang terpotong." |
| 6 | Presenter | Cerita: "Biller timeout, transaksi masuk antrean. Sistem mencoba ulang otomatis tiap pagi pukul 05.30 dengan kunci idempoten yang sama, jadi tidak ada debet ganda. Untuk demo, kita jalankan sekarang." | — |
| 7 | Operator | `npm run demo:admin -- retry-queue` | `succeededCount: 1` |
| 8 | Presenter | Tarik layar detail ke bawah | Chip **Aktif**. Riwayat: Rp1.852.500 · **Berhasil (dicoba ulang)** |
| 9 | Presenter | Beranda | Saldo **Rp16.397.500** · kartu tagihan **Aman** |

### 8. Ratna mendaftarkan Spotify dengan sidik jari sekali (± 1,5 menit)

| # | Layar | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Dashboard SubSync | `[+]` (Tambah autodebet) | Katalog. PLN & IndiHome bertanda "Terdaftar" |
| 2 | Katalog | `[Spotify Premium]` | Form "Email akun Spotify" |
| 3 | Form | `ratna.sari@gmail.com` → `[Cek Tagihan]` | "Format email sesuai" · **Ditemukan**: Rp54.990 · tiap tgl 25 · sumber dana BNI Taplus Bisnis ••6789 (Rp16.397.500, Utama) · Pengingat H-2 · biaya admin Rp1.500 · **total per bulan Rp56.490** |
| 4 | Form | Gulir, centang kuasa debet → `[Lanjut Verifikasi]` | Sheet "Konfirmasi Mandat Autodebet": "Verifikasi ini hanya sekali. Bulan berikutnya didebet otomatis tanpa scan ulang." |
| 5 | Sheet | `[Verifikasi dengan sidik jari]` → sentuh sidik jari | **"Autodebet Spotify aktif!"** · No. mandat `MDT-…` · debet pertama 25 Des · pengingat H-2 · Taplus Bisnis ••6789 · verifikasi sidik jari |
| 6 | Berhasil | `[Lihat di Kalender]` | Total bulan ini **Rp1.908.990** · sudah dibayar Rp1.852.500 · akan datang **Rp56.490** |

Ratna melewati pendaftaran kunci saat login (langkah 7.3); kunci dibuat saat verifikasi pertama ini.

### 9. Penutup: biller dalam perbaikan (± 30 detik, opsional)

| # | Siapa | Aksi | Yang terlihat |
|---|---|---|---|
| 1 | Operator | `npm run demo:admin -- biller 2 MAINTENANCE 3h` | Status Netflix `MAINTENANCE`, dijadwalkan aktif kembali 3 jam lagi (BE-14) |
| 2 | Presenter | SubSync → `[+]` → `[Netflix Standard]` | Label "Sedang perbaikan" dan toast "Layanan sedang dalam perbaikan dan diperkirakan aktif kembali pukul HH.MM WIB." Tanpa `3h`, toast berbunyi "… Coba lagi nanti." |
| 3 | Operator | `npm run demo:admin -- biller 2 ACTIVE` | Kembali normal. Tanpa langkah ini BE mengaktifkannya sendiri saat jadwal lewat |

Pakai biller yang **belum** didaftarkan nasabah yang sedang login: baris "Terdaftar" membuka detail langganan, bukan toast. Vidio Platinum sudah "Sedang perbaikan" dari seed (tanpa jadwal), cocok untuk contoh teks "Coba lagi nanti".

## Waktu

Gladi 16 Des 2026 tidak memakai stopwatch. Perkiraan dengan narasi per bagian:

| Bagian | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| Menit | 1 | 1 | 1,5 | 0,5 | 1,5 | 1 | 1,5 | 1,5 | 0,5 |

Totalnya sekitar 9–10 menit. Kalau waktunya kurang, lewati bagian 4 dan 9, lalu bagian 2 (kenaikan tarif tetap terlihat di bagian 5). Respons BE paling lama ada di cek tagihan (inquiry), sekitar 1–4 detik; isi jeda itu dengan menjelaskan validasi.

## Cadangan bila BE bermasalah saat demo

**Pakai mode mock.** Jalankan Metro dengan `EXPO_PUBLIC_USE_MOCK=true`, atau pasang APK profil EAS `demo`. Login dengan akun yang sama. Angka mock **tidak sama** dengan naskah ini (mock mengikuti seed lama). Menu dev (tekan lama logo wondr) bisa:

- **Hari ini:** menggeser tanggal untuk pengingat.
- **Skenario:** menyiapkan kenaikan tarif, saldo kurang, atau biller perbaikan.
- **Simulasi:** mengirim push simulasi, atau **Notifikasi HP dari inbox (5 dtk)**: notifikasi Android sungguhan dari notifikasi inbox terbaru yang belum dibaca. Tekan Home, ketuk notifikasinya: struk atau detail langganan terbuka (setelah buka kunci bila app terkunci).

Langkah operator `demo:admin` tidak berlaku di mode mock.

## Yang tidak didemokan

| Bagian | Alasan |
|---|---|
| C1–C8 Web Admin (Budi) | Di luar scope. Diganti perintah operator `demo:admin` |
| Push di layar kunci (opsional) | Sejak BE 17 Des teks push berbahasa Indonesia tanpa nominal (#18), misalnya "Pengingat debet: Netflix Standard" · "Autodebet Netflix Standard dijalankan 3 hari lagi. Pastikan saldo cukup, ya." Push butuh build dengan Firebase dan BE `EXPO_PUSH_ENABLED=true`; tanpa itu, cukup tunjukkan inbox |
| ID pelanggan tidak terdaftar (M-04) | Mock mitra BE selalu menemukan tagihan untuk ID yang formatnya benar (KNOWN-ISSUES #11) |
| Aktivasi biller yang sudah terdaftar dengan ID kedua | Baris "Terdaftar" di katalog membuka detail langganan yang ada. Karena itu aktivasi didemokan dengan Ratna (bagian 8) |
| Debet PLN tanggal 20 | Sejak BE `54c20cc` aman (KNOWN-ISSUES #26 selesai): batch tanggal 20 memakai baris `RETRY_QUEUE` PLN Ratna yang sama, jadi Ratna hanya terdebet sekali (diverifikasi 17 Des). Tetap tidak didemokan karena menghapus kondisi "dicoba ulang" di bagian 7. Bila perlu, jalankan `debits YYYY-MM-20` hanya setelah bagian 7 |
