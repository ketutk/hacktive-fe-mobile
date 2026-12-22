# wondr SubSync Mobile

Aplikasi mobile **wondr SubSync** (React Native + Expo Router) untuk nasabah BNI: aktivasi autodebet langganan (Spotify, Netflix, PLN, IndiHome) dengan verifikasi biometrik, lalu memantau, menjeda, melanjutkan, dan menghentikan mandat. Backend: `hacktive-be-core` (`/api/v1`).

Fitur utama:
- Login email/kata sandi, buka kunci biometrik, sesi dengan refresh token.
- Beranda wondr (rekening, promo SubSync).
- Dashboard SubSync, kalender tagihan, inbox, pengaturan pengingat & peringatan kenaikan tarif.
- Katalog biller, cek tagihan (inquiry), aktivasi mandat dengan tanda tangan biometrik.
- Detail mandat: jeda, lanjutkan, hentikan, status debet gagal/dicoba ulang, riwayat, struk.
- Pusat Bantuan: FAQ, kontak, serta peta dan daftar cabang & ATM terdekat (bisa dibuka sebelum login).

Semua layar bisa berjalan dengan **data mock** (tanpa BE) atau **BE asli**.

## Dokumen

| Dokumen | Isi |
|---|---|
| [`DEMO.md`](./DEMO.md) | Naskah demo ± 9 menit dengan data seed BE `d8bc68d` (mode API), persiapan, perintah operator, cadangan mode mock |
| [`BUILD_AND_RUN.md`](./BUILD_AND_RUN.md) | Rincian build dev client Android/iOS/EAS, tabel `EXPO_PUBLIC_API_BASE_URL` per perangkat, troubleshooting |
| [`be-spec/`](./be-spec/README.md) | Spesifikasi gap BE (BE-01…BE-13), data seed demo, dan [`KNOWN-ISSUES.md`](./be-spec/KNOWN-ISSUES.md) (temuan BE) |
| [`MVP_FEATURES.md`](./MVP_FEATURES.md) | Lingkup MVP awal (sebagian sudah usang, rujukan sejarah) |

## Struktur

```text
app/                     # Layar (Expo Router)
├── _layout.tsx          # Provider, penjaga login/kunci biometrik
├── (auth)/              # login (pintu masuk), login-form (email)
├── home.tsx             # Beranda wondr
├── help.tsx             # Pusat Bantuan (publik, bisa dibuka sebelum login)
├── branches.tsx         # Cabang & ATM: peta + daftar (publik)
└── subsync/
    ├── (tabs)/          # index (dashboard), calendar, notifications, settings
    ├── [mandateId].tsx  # Detail mandat
    ├── catalog.tsx · activate/[billerId].tsx · success.tsx
    └── history.tsx · receipt/[txId].tsx
src/
├── api/                 # Klien axios (refresh single-flight) + modul per endpoint BE
├── data/                # config.ts (saklar mock/API per modul), repos.api.ts, types.ts
├── mocks/               # Data & repo mock (acuan bentuk kontrak), skenario demo
├── dev/                 # Menu dev (hanya mode mock)
├── features/            # Logika domain murni (.ts): derive, history, activation, push routing, content (Firestore)
├── ui/                  # Atomic Design — lihat src/ui/ARCHITECTURE.md
│   ├── atoms/           # Atoms (satu atom per file)
│   ├── molecules/ · organisms/ · templates/ · layout/ (kontrak jarak layar)
├── hooks/ · theme/ · utils/ · services/ · context/
scripts/                 # smoke-mock, contract-check, demo-admin
firestore.rules          # Salinan aturan keamanan Firestore (konten jarak jauh)
be-spec/                 # Spesifikasi untuk BE dev
```

## Arsitektur UI (Atomic Design)

Komponen di `src/ui/` dibagi per layer. Aturan lengkap, daftar komponen, dan kontrak props ada di
[`src/ui/ARCHITECTURE.md`](./src/ui/ARCHITECTURE.md).

| Layer | Isi | Contoh |
|---|---|---|
| **Atoms** | Elemen dasar bergaya `theme`, satu per file di `src/ui/atoms/`. | `Text`, `Button`, `Icon`, `Card`, `Radio`, `Skeleton`, `BillerLogo` |
| **Molecules** | Gabungan atom + interaksi lokal ringan, tanpa fetch. | `TextInput`, `KeyValueRow`, `NoticeCard`, `StickyActionBar`, `MandateListCard`, `ShortfallCard` |
| **Organisms** | Blok fungsional: daftar `FlatList`, keadaan query, sheet yang memanggil mutasi. | `QueryContent`, `TransactionList`, `AttentionCarousel`, `MandateNotices`, `LoginForm` |
| **Templates** | Kerangka layar saja: safe area, slot header/footer/floating, scroll, keyboard, pelindung privasi. | `ScreenTemplate`, `SurfacePanel`, `PrivacyShield` |
| **Screens** | `app/**`: query/mutasi, state lokal, navigasi, memetakan DTO ke props. | `app/subsync/[mandateId].tsx` |

Prinsip yang dipakai:
- **Presentasi terpisah dari data.** Molekul menerima props dan callback tanpa fetch/store; query dan mutasi ada di
  layar (`src/hooks/queries.ts`), kecuali organism mandiri yang memang memegang aksinya (sheet jeda/hentikan/konfirmasi,
  `SubsyncPromoCard`). Logika domain tanpa JSX ada di `src/features/**` (mis. `deriveMandateDetail`).
- **Satu kerangka layar.** Semua 15 layar memakai `ScreenTemplate`, jadi inset safe area, footer di atas keyboard,
  tarik-untuk-segarkan, dan jarak antar-blok diatur di satu tempat.
- **Empat keadaan data** (error → loading → kosong → isi) lewat `QueryContent`/`QueryStateView`, termasuk tautan
  dengan ID tidak valid.
- **Privasi.** Layar yang menampilkan saldo atau nominal (`sensitive`: beranda, dashboard, riwayat, detail, struk)
  ditutup logo saat app masuk app switcher.

## Prasyarat

- Node.js ≥ 20 dan npm.
- Android: Android Studio + emulator (atau HP via USB), JDK 17. iOS: Xcode + simulator (macOS).
- Mode API: `hacktive-be-core` berjalan di `http://localhost:3000` dengan Oracle (lihat [Menjalankan BE](#menjalankan-be-lokal)).

`react-native-biometrics` butuh **development build** (bukan Expo Go) untuk mendaftarkan kunci perangkat dan menandatangani mandat.

## Menjalankan

```bash
npm install
cp .env.example .env
```

Build dev client sekali (ulangi bila dependensi native atau konfigurasi native berubah, terakhir: `expo-location` untuk Cabang & ATM terdekat, 22 Des 2026):

```bash
npx expo run:android
```

`expo prebuild` membuat ulang folder `android/` dan menghapus `android/local.properties`. Bila build gagal dengan "SDK location not found", set `ANDROID_HOME` (macOS: `$HOME/Library/Android/sdk`).

**iOS (simulator, macOS).** Diuji 16 Des 2026 dengan Xcode 27.3, CocoaPods 1.17, simulator iPhone 18 Pro iOS 27.3. Xcode 15 terlalu lama untuk SDK 58. Setujui lisensi dulu (`sudo xcodebuild -license accept`), lalu:

```bash
LANG=en_US.UTF-8 npx expo run:ios --device "<nama atau UDID simulator>"
```

Simulator memakai BE di `localhost:3000` langsung (tanpa `adb reverse`). Face ID di simulator: daftarkan wajah lewat menu Simulator *Features → Face ID → Enrolled*, lalu *Matching Face* / *Non-matching Face* saat prompt muncul (atau `xcrun simctl spawn <UDID> notifyutil -p com.apple.BiometricKit_Sim.pearl.match`). Push sungguhan di iOS butuh kunci APNs dari Apple Developer Program berbayar; tanpa itu token tetap terdaftar ke BE tetapi Expo menolak pengiriman (`InvalidCredentials`), dan notifikasi tetap terbaca di inbox.

### Push notification (FCM)

Push dari server di Android lewat jalur BE → Expo Push Service → FCM → HP. Sudah disiapkan:
- `google-services.json` (project Firebase `subsync-22d30`, package `id.co.bni.wondr.subsync.lite`) ada di root repo dan dipakai `app.config.ts` (`android.googleServicesFile`). Untuk build EAS bisa diganti lewat env `GOOGLE_SERVICES_JSON`. File ini konfigurasi klien, bukan rahasia server.
- Kunci service account FCM V1 sudah diunggah ke EAS (`@core3threes-team/wondr-subsync-lite`, `eas credentials -p android`). Kunci itu rahasia: **jangan** disimpan di repo.
- BE mengirim push sungguhan hanya bila `EXPO_PUSH_ENABLED=true` (tanpa itu push hanya dicatat di memori BE). Contoh tanpa mengubah `.env`: `EXPO_PUSH_ENABLED=true npm run dev` di repo BE.

Cara uji: login di app (izin notifikasi → Allow), lalu `npm run demo:admin -- reminders YYYY-MM-22` dengan app di latar. Ketuk notifikasi → detail langganan, notifikasi tercatat dibaca.

Catatan:
- Emulator harus memakai image **Google Play** (punya Google Play Services). Di emulator, koneksi FCM kadang macet sehingga push tertahan walau Expo menjawab `ok`; matikan-nyalakan Wi-Fi/data emulator (`adb shell svc wifi disable && adb shell svc wifi enable`) untuk menyegarkannya.
- Tanpa `google-services.json` di build, app tetap jalan: token push dilewati dan notifikasi tetap terbaca di inbox.

Setelah itu cukup jalankan Metro. Variabel `EXPO_PUBLIC_*` ditanam saat bundling, jadi setiap `.env` berubah, jalankan ulang dengan `--clear`:

```bash
npx expo start --dev-client --clear
```

Di emulator Android, teruskan port Metro dan BE ke komputer:

```bash
adb reverse tcp:8081 tcp:8081
```

```bash
adb reverse tcp:3000 tcp:3000
```

### Mode mock (tanpa BE)

Paling cepat untuk demo offline dan desain. Data hidup di memori dan kembali ke awal setiap app dimuat ulang.

```bash
EXPO_PUBLIC_USE_MOCK=true npx expo start --dev-client --clear
```

### Mode API (BE asli)

Set `EXPO_PUBLIC_USE_MOCK=false` dan `EXPO_PUBLIC_API_BASE_URL` di `.env` (default `http://localhost:3000` + `adb reverse`). Di build development, layar login email menampilkan hasil `GET /health` ("Server terhubung" / "Server tidak terjangkau").

### Saklar sumber data

| Variabel | Nilai | Arti |
|---|---|---|
| `EXPO_PUBLIC_USE_MOCK` | `true` | Semua modul mock, menu dev aktif |
| | `false` | Semua modul memanggil BE |
| | kosong | Mock di build development, BE di build rilis (build rilis tidak pernah memakai data palsu) |
| `EXPO_PUBLIC_MOCK_MODULES` | `accounts,billers,…` | Saat `USE_MOCK=false`, modul ini tetap mock. Nama: `auth, accounts, billers, subscriptions, notifications, transactions`. `auth` = semua mock. Modul saling merujuk ID, jadi campuran hanya untuk debug satu layar |
| `EXPO_PUBLIC_API_BASE_URL` | `http://localhost:3000` | Base URL BE tanpa `/api/v1` |

Profil EAS: `preview`/`production` memaksa `USE_MOCK=false`, `demo` memaksa `true` (APK demo offline).

## Konten jarak jauh (Firestore)

Promo di layar login (carousel) dan isi Pusat Bantuan (FAQ, kontak, cabang & ATM) bisa diubah dari Firebase Console tanpa
rilis ulang. Firestore **hanya untuk konten publik yang tidak sensitif**; data nasabah, saldo, dan mandat tetap di BE.

**Mengaktifkan.** Isi di `.env` (lihat `.env.example`), lalu jalankan ulang Metro dengan `--clear`:

| Variabel | Isi |
|---|---|
| `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_APP_ID` | Dari Firebase Console → Project settings → Your apps → **Web app**. Salah satu kosong = fitur mati |
| `EXPO_PUBLIC_REMOTE_CONTENT` | `true` / `false`; kosong = hidup di mode API, mati di mode mock (demo offline tidak bergantung internet) |

Nilai `EXPO_PUBLIC_*` ikut tertanam di bundle aplikasi, jadi bukan rahasia server. Pelindungnya adalah
[`firestore.rules`](./firestore.rules). Walau begitu, jangan commit `.env`. Build EAS tidak membawa `.env`
(di-`.gitignore`), jadi ketiga variabel Firebase disimpan sebagai *environment variables* EAS di level project,
environment `preview` dan `production`, visibility *Sensitive* (bukan *Secret*: build EAS hanya membaca Plain text
dan Sensitive). Tanpa itu build EAS memakai konten bawaan. Cara mengisi dari folder repo:
`npx eas-cli@latest env:set --name <NAMA> --scope project --environment preview --environment production --visibility sensitive`.

Di mode dev, nilai di `.env`, `.env.local`, `.env.development` mengalahkan variabel yang diketik di shell. Untuk
mencoba nilai lain sementara, buat `.env.local` (di-`.gitignore`) lalu hapus lagi.

**Perilaku.** Layar tidak pernah menunggu Firestore: render pertama memakai konten bawaan
(`src/features/content/defaults.ts`) atau hasil terakhir yang masih di memori, lalu diganti bila Firestore
menjawab dalam 4 detik dan isinya valid. Gagal, lambat, offline, atau tidak ada dokumen valid = tetap konten
bawaan, tanpa toast. Pengecualian: cabang & ATM sengaja tidak punya konten bawaan, supaya alamat lama tidak pernah
tampil; layarnya menampilkan "Daftar lokasi belum tersedia" dan tombol "Coba lagi". Di mode dev kegagalan dicatat sebagai peringatan `[konten] … memakai bawaan`.

Konten **tidak** diperbarui sendiri di layar yang sedang terbuka. Firestore hanya dibaca saat layar login,
Pusat Bantuan, atau Cabang & ATM dibuka:
- Hasil yang berhasil disimpan di memori selama 10 menit. Dalam rentang itu, membuka layar yang sama memakai
  hasil tersebut tanpa membaca Firestore lagi.
- Setelah lewat 10 menit, Firestore dibaca lagi saat layar itu dibuka berikutnya.
- Menutup lalu membuka ulang aplikasi mengosongkan memori, jadi Firestore langsung dibaca lagi.
- Bila pembacaan gagal, tidak ada yang disimpan; layar berikutnya mencoba lagi.

**Koleksi.** Semua dokumen wajib `order` (number/int64), `active` (boolean), dan `schemaVersion` = `1`
(number/int64; selain `1` diabaikan). Opsional `startAt`/`endAt` (timestamp) untuk rentang tayang. ID dokumen
bebas (Auto-ID boleh).

| Koleksi | Kolom | Maks tampil |
|---|---|---|
| `login_banners` | `title` (≤ 60, maks 2 baris, ketik `\n` untuk baris baru), `subtitle` (≤ 90), `periodLabel` (≤ 24, opsional; kosong = periode bulan berjalan), `design` (opsional: `default` / `travel` / `kuliner`) | 5 |
| `help_faq` | `question` (≤ 120), `answer` (≤ 600, boleh `\n`) | 20 |
| `help_contacts` | `label` (≤ 40), `type` (`phone` / `email`), `value` (telepon: angka, spasi, `+`, 5–15 digit; email: domain `bni.co.id`), `hours` (≤ 40, opsional) | 5 |
| `help_locations` | `type` (`branch` / `atm`), `name` (≤ 60), `address` (≤ 160), `position` (**geopoint**, harus di wilayah Indonesia), `hours` (≤ 40, opsional) | 20 |

**Desain banner login.** `design` memilih tampilan yang sudah ada di aplikasi: `default` atau kosong = latar lime dengan foto wondr,
`travel` = latar peach dengan gambar promo perjalanan, `kuliner` = latar ungu muda dengan gambar promo kuliner. Judul
`travel` dan `kuliner` boleh 3 baris. Nominal promo tertulis di dalam gambar, jadi teks di Firestore harus cocok dengan
gambarnya, dan isi `endAt` supaya promo berhenti sendiri. Gambar baru butuh rilis baru: tambah nama di `PROMO_DESIGNS`
(`src/features/content/types.ts`), berkas di `assets/banners/`, dan entri di `src/ui/molecules/auth/promoDesigns.ts`.

Teks yang mirip alamat web (`http`, `www.`, `contoh.com`) atau berisi karakter kontrol ditolak, supaya konten
tidak bisa dipakai menyisipkan tautan palsu. Karena itu beri spasi setelah titik di alamat: `Jl. Sudirman`, bukan
`Jl.Sudirman`. Ketik nama kolom langsung di konsol; menyalin dari tabel bisa membawa karakter Tab yang tidak
terlihat dan membuat dokumen diabaikan. Dokumen yang tidak lolos diabaikan satu per satu; bila tidak ada
yang lolos, konten bawaan dipakai (untuk lokasi: daftar kosong).

**Mengubah konten.** Firebase Console → Firestore Database → pilih koleksi → ubah/tambah dokumen. Perubahan
tampil saat layar terkait dibuka lagi setelah hasil di memori berumur lebih dari 10 menit;
untuk melihatnya segera, tutup lalu buka ulang aplikasi. Aturan keamanan (hanya baca, `list` wajib limit ≤ 20,
koleksi lain ditolak) dipasang lewat tab **Rules**; salinannya di [`firestore.rules`](./firestore.rules), jadi
bila diubah, perbarui keduanya.

## Cabang & ATM (peta)

Pusat Bantuan → **Cari cabang & ATM**, atau deep link `wondrsubsynclite://branches`. Peta memakai
[Leaflet](https://leafletjs.com) di dalam WebView bawaan Expo (DOM component), tanpa Google Maps SDK dan tanpa API key.

| Bagian | Berkas |
|---|---|
| Layar, izin lokasi, dialog rute | `app/branches.tsx` |
| Peta: pembungkus native / isi Leaflet | `src/ui/organisms/help/BranchMap.tsx` / `BranchMapDom.tsx` |
| Validasi, jarak, urutan terdekat, tautan rute | `src/features/content/{validate,nearby}.ts` |
| Posisi HP (`expo-location`) | `src/features/content/locate.ts`, `src/services/location.service.ts` |

- **Data.** Mode API membaca koleksi `help_locations`. Mode mock memakai `sample-locations.ts` dengan keterangan
  "Data contoh", bukan alamat BNI.
- **Lokasi pengguna.** Izin (hanya saat aplikasi dipakai) baru diminta setelah "Gunakan lokasi saya" diketuk. Posisi
  hanya ada di memori layar: tidak disimpan, tidak dikirim ke BE atau Firestore. Server gambar peta tetap bisa
  mengetahui area yang sedang dibuka, karena gambar diunduh per area.
- **Izin lokasi perkiraan** tetap bisa dipakai; layar memberi tahu bahwa jaraknya bisa meleset. Di Android, posisi
  perkiraan datang dari jaringan, jadi emulator tanpa lokasi jaringan bisa gagal menemukannya.
- **Jarak** dihitung garis lurus, bukan jarak tempuh. Lebih dari 50 km dianggap di luar jangkauan data.
- **Rute** dibuka di aplikasi peta milik HP setelah dialog konfirmasi.
- **Teks Firestore tidak dikirim ke peta**, hanya koordinat, ID, dan warna, jadi tidak pernah dirender sebagai HTML.

**Gambar peta** diambil dari OpenStreetMap, yang gratis tetapi tanpa jaminan layanan
([aturan pemakaian](https://operations.osmfoundation.org/policies/tiles/)). Tulisan "© OpenStreetMap contributors" wajib
tetap terlihat. Aplikasi iOS tidak mengirim identitas aplikasi ke server itu, jadi permintaannya bisa ditolak suatu saat.
Untuk pemakaian nasabah sungguhan, pakai penyedia berlangganan lewat `EXPO_PUBLIC_MAP_TILE_URL` (format
`https://…/{z}/{x}/{y}.png`; sesuaikan juga atribusinya di `BranchMapDom.tsx`). Bila gambar gagal dimuat, daftar tetap
berfungsi.

**Memeriksa perubahan peta:** uji di build **rilis**, karena bundle WebView dimuat dengan cara berbeda dari mode dev.
Gradle bisa memakai ulang bundle lama bila hanya env yang berubah; paksa dengan
`./gradlew :app:createBundleReleaseJsAndAssets --rerun :app:assembleRelease`.

## Akun demo

Akun seed BE; mode mock memakai akun yang sama. Kata sandi semua akun: `Password123!`.

| Akun | Email / username | Data |
|---|---|---|
| Dimas Aditya (nasabah) | `dimas.aditya@gmail.com` | Taplus Muda `0987654321` Rp8.500.000 · Spotify (tgl 25) & Netflix (tgl 28) aktif |
| Ratna Sari (nasabah) | `ratna.sari@gmail.com` | Taplus Bisnis `0123456789` Rp18.250.000 · PLN Pascabayar (`512345678901`) dengan 1 transaksi `RETRY_QUEUE` |
| Budi (Admin Ops) | `budi.ops` | Hanya untuk API admin (scheduler, retry, status biller), tidak bisa login di app |

Biller seed: `1` Spotify Premium, `2` Netflix Standard (FIXED), `3` PLN Pascabayar, `4` IndiHome (DYNAMIC). Untuk mandat baru PLN pakai ID pelanggan 12 digit selain milik Ratna, mis. `512345678902`.

## Menu dev (mode mock)

Tekan lama logo wondr di layar login atau di Beranda. Menu hanya ada bila modul `subscriptions` memakai mock.

| Bagian | Isi |
|---|---|
| Persona | Masuk sebagai Dimas atau Ratna |
| Hari ini | Geser tanggal app (−1, +1, +7 hari, Asli) untuk menguji pengingat dan jatuh tempo |
| Skenario | Tarif naik, Debet gagal (saldo kurang), Riwayat 6 bulan, Rekening kedua, Saldo kurang, Biller perbaikan, Nasabah baru (tanpa mandat), Biller timeout, Langganan duplikat, Biometrik gagal, Koneksi putus, Sesi berakhir |
| Simulasi | Push simulasi (kartu di dalam app): pengingat debet, debet berhasil, tarif naik. **Notifikasi HP dari inbox (5 dtk)**: notifikasi Android sungguhan berisi data seperti push BE, untuk menguji ketuk → struk/detail langganan |
| Reset data mock | Kembali ke data awal |

## Pemeriksaan

```bash
npm run typecheck
```

```bash
npm run smoke:mock
```

`check:tokens` memastikan warna dan font di `app/` dan `src/` memakai token dari `src/theme/tokens.ts` (tanpa hex, `rgba()`, atau nama font langsung):

```bash
npm run check:tokens
```

`contract:check` login ke BE sebagai Dimas dan mencetak item `be-spec/BE-xx` mana yang sudah tersedia (`--strict` = exit 1 bila ada yang belum):

```bash
npm run contract:check
```

## Menjalankan BE lokal

Dari folder `hacktive-be-core` (rincian di README BE): Oracle 23ai Free di Docker (port 1521, PDB `FREEPDB1`), `.env` dari `.env.example`, lalu:

```bash
npm run db:setup
```

```bash
npm run dev
```

`db:setup` = buat user Oracle + migrasi + seed. Seed bersifat idempoten: menjalankannya lagi **tidak** mengembalikan data yang sudah berubah (lihat [Reset data demo](#reset-data-demo)).

Setelah `git pull` di repo BE, jalankan `npm run db:migration` bila ada migrasi baru di `db/migrations/`. Contoh: PR BE #10 (masuk `main` BE `c4fd672`) menambah kolom jadwal maintenance di `BILLERS`; tanpa migrasi itu BE akan error saat membaca tabel biller.

PR yang sama menambah `npm run db:seed:bulk` (opsional, setelah `db:seed`): 46 biller tambahan (sebagian MAINTENANCE/INACTIVE), 50 nasabah dengan riwayat 6 bulan. Berguna untuk menguji katalog dan riwayat yang panjang. Akun demo di bawah tidak berubah.

### Memicu job Admin Ops

Web Admin di luar scope, jadi scheduler dan retry dipicu lewat skrip ini (login sebagai `budi.ops`; ubah dengan `API_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`). `API_URL` menyertakan `/api/v1`, mis. `API_URL=http://localhost:3002/api/v1` untuk BE kedua:

| Perintah | Fungsi |
|---|---|
| `npm run demo:admin -- reminders 2026-12-22` | Pengingat H-x untuk tanggal itu (cron BE 05.00 WIB) |
| `npm run demo:admin -- debits 2026-12-25` | Batch debet hari H untuk tanggal itu (cron BE 05.15 WIB) |
| `npm run demo:admin -- retry-queue` | Coba ulang semua transaksi `RETRY_QUEUE` |
| `npm run demo:admin -- retry 2` | Coba ulang satu transaksi |
| `npm run demo:admin -- biller 1 MAINTENANCE` | Ubah status biller (`ACTIVE`, `INACTIVE`, `MAINTENANCE`) |
| `npm run demo:admin -- biller 1 MAINTENANCE 3h` | `MAINTENANCE` dengan jadwal aktif kembali (BE-14): jam dari sekarang (`3h`) atau waktu ISO, mis. `2026-12-17T08:00:00+07:00` |

Tanpa tanggal, `reminders`/`debits` memakai hari ini (WIB). Batch debet melewati mandat yang sudah lunas bulan itu, jadi menjalankan ulang tidak mendebet dua kali. Sejak BE `697528e`, cron `30 5 * * *` mencoba ulang `RETRY_QUEUE` setiap pagi pukul 05.30 WIB, maksimal 3 kali ([`KNOWN-ISSUES.md`](./be-spec/KNOWN-ISSUES.md) #14). Untuk demo, jalankan BE dengan `SCHEDULER_ENABLED=false` supaya cron tidak mengubah data sebelum dipicu manual ([`DEMO.md`](./DEMO.md)).

## Reset data demo

Uji di mode API mengubah data BE: transaksi `RETRY_QUEUE` Ratna menjadi `SUCCESS` setelah retry, saldo berkurang setelah debet, mandat baru tertinggal. `db:seed` ulang hanya memulihkan sebagian data demo (transaksi gagal Netflix, transaksi tertunda PLN Ratna, kenaikan tarif YouTube); saldo, mandat baru, dan transaksi lain tidak dikembalikan. Reset penuh berarti menghapus skema lalu menjalankan setup lagi, atau memakai skema baru (`ORACLE_USER=<skema_baru> npm run db:setup`).

> **Menghapus semua data BE lokal**, termasuk nasabah yang didaftarkan sendiri, mandat, transaksi, notifikasi, dan kunci biometrik perangkat. Tidak bisa dibatalkan.

1. Hentikan `npm run dev` di BE. Oracle menolak menghapus user yang masih tersambung (`ORA-01940`).
2. Cari nama container Oracle:
   ```bash
   docker ps --format '{{.Names}}  {{.Image}}'
   ```
3. Hapus skema aplikasi (`SUBSYNC`, atau nilai `ORACLE_USER` di `.env` BE). Ganti `<container>` dengan nama dari langkah 2. Login `/ as sysdba` di dalam container tidak butuh kata sandi:
   ```bash
   printf "alter session set container=FREEPDB1;\ndrop user SUBSYNC cascade;\nexit\n" | docker exec -i <container> sqlplus -s / as sysdba
   ```
4. Dari folder BE, buat ulang dan isi seed, lalu jalankan lagi BE:
   ```bash
   npm run db:setup
   ```
   ```bash
   npm run dev
   ```
5. Di app, login ulang bila diminta (sesi lama tidak berlaku lagi). Kunci biometrik yang tidak dikenal BE didaftarkan ulang otomatis saat aktivasi mandat berikutnya. Untuk mulai benar-benar bersih (onboarding biometrik muncul lagi), hapus data app:
   ```bash
   adb shell pm clear id.co.bni.wondr.subsync.lite
   ```

### Mengatur saldo untuk edge case

BE tidak punya API untuk mengubah saldo. Untuk menguji saldo kurang dengan data BE, ubah langsung di database (ganti `<container>`; kembalikan dengan nilai seed di tabel [Akun demo](#akun-demo)):

```bash
printf "alter session set container=FREEPDB1;\nupdate SUBSYNC.accounts set balance = 50000 where account_number = '0987654321';\ncommit;\nexit\n" | docker exec -i <container> sqlplus -s / as sysdba
```

Contoh alur (diuji 9 Des 2026 di skema terpisah): saldo Dimas Rp50.000, lalu `npm run demo:admin -- debits 2026-12-28` → debet Netflix `FAILED` dengan alasan "Account balance is insufficient for this debit", dan detail mandat menampilkan "Saldo tidak mencukupi". Sejak BE `d8bc68d` ([`KNOWN-ISSUES.md`](./be-spec/KNOWN-ISSUES.md) #17), mengisi saldo lalu menjalankan batch tanggal yang sama mencoba ulang transaksi gagal itu di baris yang sama, tanpa transaksi kedua (terbukti 17 Des dengan transaksi gagal Netflix dari seed). `npm run demo:admin -- retry <transactionId>` tetap bisa dipakai.
