# Arsitektur UI — Atomic Design

Dokumen ini menjelaskan pembagian layer di `src/ui/` dan aturan tiap layer.
Refactor dilakukan bertahap (batch); daftar layar yang sudah memakai template ada di bagian akhir.

## Layer

| Layer | Lokasi | Boleh | Tidak boleh |
|---|---|---|---|
| **Atoms** | `src/ui/atoms/`, satu atom per file: dasar (`Text`, `Icon`, `Spinner`), aksi & kontrol (`Button`, `IconButton`, `Toggle`, `Checkbox`, `Radio`), tampilan (`Card`, `StatusChip`, `DateChip`, `Skeleton`, `PagerDots`, `DecorCircle`), domain (`MoneyText`, `BillerLogo`, `WondrLogo`) | Gaya dari token `theme` (warna, `fontFamily`, radius, jarak); memakai atom dasar `Text`, `Icon`, `Spinner` | Menyusun atom interaktif lain; mengimpor molecule/organism/template; fetch, store, navigasi, safe-area |
| **Molecules** | `src/ui/molecules/` (+ subfolder `home`, `auth`, `subsync`, `help`) | Komposisi atom + interaksi lokal ringan (tekan, toggle, state input lokal) | Fetch/mutasi API, store/context, navigasi, safe-area; mengimpor organism/template |
| **Organisms** | `src/ui/organisms/` (+ subfolder `app`, `auth`, `home`, `subsync`, `help`) | Blok fungsional: daftar (FlatList), pola 4 keadaan query, sheet yang memanggil mutasi, provider, navigasi (AppBar) | Menentukan kerangka layar (safe-area layar, posisi header/footer); mengimpor template |
| **Templates** | `src/ui/templates/` | Kerangka layar: safe-area, slot header/subHeader/footer/floating, scroll, keyboard, PrivacyShield | Logika bisnis, query, data spesifik |
| **Screens** | `app/**` (Expo Router) | Container: query/mutasi (`src/hooks/queries`), state lokal, navigasi, memetakan DTO → props | Gaya tata letak berulang (pakai template/molekul) |

Logika domain murni (tanpa JSX) tetap di `src/features/**` (`derive.ts`, `history.ts`, `activation.ts`, `mandate-detail.ts`).

### Arah impor

`app/` → templates / organisms / molecules / atoms · templates → organisms (hanya lewat slot dari layar) ·
organisms → molecules, atoms · molecules → molecules, atoms. Tidak ada impor ke arah sebaliknya.

- Di dalam `src/ui`, impor langsung ke file (`../molecules/Banner`), bukan ke barrel, supaya tidak ada siklus.
- Di `app/`, setiap komponen diimpor dari barrel lapisannya: `src/ui/atoms`, `src/ui/molecules`, `src/ui/organisms`,
  `src/ui/templates`. `src/ui/index.ts` tetap mengekspor semua lapisan.
- Warna dan font memakai token `theme` (`palette`, `statusTones`, `alpha`, `fontFamily`), tanpa pengecualian:
  tidak ada hex, `rgba()`, atau nama font literal di luar `src/theme`. Warna transparan (scrim, lapisan putih di atas
  gradien) memakai `alpha.*`. HTML yang dibangun di kode (struk PDF, pin peta Leaflet) juga mengisi warnanya dari token.
  File di luar `src/ui` dan komponen `'use dom'` mengimpor `theme/tokens` langsung (tanpa barrel yang ikut memuat font).
  Dijaga oleh `npm run check:tokens`.
- Kontrak jarak isi (`useScreenLayout`) ada di `src/ui/layout/ScreenLayoutContext.ts`: dipasang `ScreenTemplate`,
  dibaca organism daftar, sehingga organism tidak perlu mengimpor template.

### Penataan ulang (audit 22 Des 2026)

Keputusan K-A (molekul/organism lama dibiarkan di file atom) dicabut:
- File molecule utuh dipindah ke `molecules/`: `ListItem`, `Tile`, `SegmentedTabs`, `SectionHeader`, `PinPad`,
  `ErrorBanner`, `home/AccountCard`, `auth/BiometricPrompt`, `subsync/AlertCard`, `subsync/ReminderPicker`.
- File campuran dipecah; kode atom tidak berubah: `Banner` dan `EmptyState` (dari `Feedback.tsx`), `FilterChips`
  (dari `Chip.tsx`), `RadioCard` (dari `Controls.tsx`) kini di `molecules/`; `AppBar` (dari `Screen.tsx`) di `organisms/`.
- Organism dipindah: `Overlays` (BottomSheet, Dialog) ke `organisms/`, `CalendarGrid` ke `organisms/subsync/`.
- `Screen` dan `ComingSoon` (template lama, tidak dipakai sejak `ScreenTemplate`) dihapus.
- `Toast` dan `PushPreview` (provider + tampilan yang membaca store Zustand) dipindah ke `organisms/` setelah PR #28 di-merge.
- State form aktivasi (`activationFormReducer`, reducer Immer) dipindah dari layar ke `src/features/subsync/activation-form.ts`;
  tipe `ActivationErrorKind` kini didefinisikan di sana dan diekspor ulang oleh `ActivationErrorCard`.
- Teks toast top up yang dipakai dashboard dan detail mandat disatukan: `TOP_UP_DEMO_MESSAGE` di `features/subsync/derive.ts`.

### Lapisan atom (22 Des 2026)

- Semua atom dipindah ke `src/ui/atoms/` (sebelumnya tersebar di root `src/ui/` dan `src/ui/domain/`), dengan barrel
  `atoms/index.ts`. File berisi beberapa atom dipecah: `Button` / `IconButton`, `StatusChip` / `DateChip`,
  `Toggle` / `Checkbox`; `Feedback.tsx` menjadi `Skeleton.tsx`.
- `TextInput` dipindah ke `molecules/`: ia menyusun label, pesan bantuan, dan atom `IconButton` (mata password).
- `PagerDots` turun dari molecule ke atom (indikator tunggal tanpa atom lain).
- Atom baru dari pola yang berulang, tampilan tidak berubah:
  - `Spinner` (indikator memuat; dipakai `Button` dan layar transisi `app/index.tsx`);
  - `Radio` (lingkaran radio; dipakai `RadioCard`);
  - `DecorCircle` (lingkaran dekoratif absolut; blob layar Login dan Sukses, aksen `LoginHero`, `AccountCard`,
    `SummaryCard`).
- Nama font literal (`'PlusJakartaSans_…'`) di atom, molecule, dan organism diganti `fontFamily.*`. Hex yang sama
  persis dengan token diganti token (`statusTones.*.fg`, `palette.orange400`/`orange700`, `palette.gray900`).
- Warna yang tersisa diberi token baru, nilainya sama persis: `palette.peach200` (pill galat koneksi),
  `palette.dangerSoft`/`successSoft`/`teal200` (lingkar dalam ikon verifikasi), dan grup `alpha` untuk warna
  transparan (`ink25/40/80/86`, `white15/45/65/70/90`, `surfaceDark92`). Struk PDF (`receipt-share.ts`) dan pin peta
  (`BranchMapDom`) juga memakai token. `npm run check:tokens` gagal bila ada literal baru.

## Komponen baru

### Templates
- **`ScreenTemplate`** — `header`, `subHeader`, `footer`, `floating`, `mode: 'scroll' | 'static'`, `refreshControl`,
  `keyboard`, `sensitive`, `padded`, `gap`, `edges`, `contentInset`, `footerBackground`, `backdrop`. Mengatur inset atas/bawah sekali untuk semua layar:
  inset bawah dipasang di footer bila ada, kalau tidak di ujung isi. Layar dalam tab bar memakai `edges={['top']}`.
  `floating` (aksi mengambang) ditaruh 16 di atas tepi bawah aman dan menambah ruang `FLOATING_CLEARANCE` (116)
  di ujung isi agar item terakhir tidak tertutup tombol.
  `footerBackground` mewarnai area inset bawah di bawah footer (default = latar layar; `'transparent'` untuk layar
  berlatar dekorasi). `backdrop` = dekorasi (blob) absolut di belakang seluruh layar, tidak menangkap sentuhan.
- **`SurfacePanel`** — panel putih bersudut atas membulat yang mengisi sisa layar (beranda). Dipakai dengan
  `contentInset={false}`: panel yang memasang padding bawah supaya latar putihnya menerus sampai dasar.
- **`useScreenLayout()`** — jarak standar (`horizontal`, `top`, `bottom`, `gap`) untuk organism daftar di mode `static`.
  Didefinisikan di `src/ui/layout/ScreenLayoutContext.ts`; `templates` me-re-export untuk layar.
- **`PrivacyShield`** — menutup layar dengan logo saat `AppState` `inactive`/`background`
  (iOS app switcher). Android butuh FLAG_SECURE untuk perlindungan penuh (di luar cakupan).

### Organisms
- **`QueryContent<T>`** — error → loading → kosong → isi untuk satu query (`children(data)` hanya dipanggil saat siap).
  `queryPhase()` dan `QueryStateView` dipakai ulang oleh organism daftar. `queryPhase()` menganggap query nonaktif
  (data belum ada) sebagai "loading", jadi layar yang menerima ID dari tautan memeriksa ID-nya sendiri dan memakai
  `QueryStateView` fase `error` + `errorFallback` (detail langganan, struk).
- **`NotificationList`** — FlatList inbox; satu kartu ber-bayangan digambar di belakang sel.
- **`TransactionList`** — FlatList per kelompok bulan; tiap kelompok = label + Card.
- **`AttentionCarousel`** — "Perlu dicek": kartu saldo kurang, tarif naik, debet gagal + aksinya (callback ke layar).
  FlatList horizontal yang keluar dari padding layar (bleed) lewat `useScreenLayout()`.
- **`UpcomingDebits`**, **`SubscriptionList`** — seksi dashboard "Segera didebet" dan "Langgananmu"
  (filter kategori terkendali, skeleton/kosong/isi).
- **`WeekAgendaList`** — tampilan "Daftar" kalender, dikelompokkan per minggu.
- **`HomeHeader`** — header beranda: logo (tekan lama = menu dev), Pusat Bantuan + Keluar, sapaan, pintasan, tab.
  `onHelp` membuka `/help`.
- Batch 3, detail langganan: **`MandateNotices`** (antre/debet gagal + `ShortfallCard`, saldo kurang, tarif naik,
  dijeda, dihentikan), **`PaymentHistorySection`** (kosong / timeline gagal / 3 transaksi terakhir),
  **`MandateActionBar`** (Daftar Ulang / Top Up / Jeda·Lanjutkan + Hentikan).
- Batch 3, aktivasi: **`AccountPicker`** (rekening sumber, loading/error/pilih), **`ActivationFailure`** +
  **`InquiryErrorBanner`**, **`ActivationActionBar`** (CTA per fase, tipe `ActivationPhase`).
- Batch 3, struk: **`ReceiptCard`** (menerima `ref` untuk tangkapan gambar), **`ReceiptShareSheet`**.
- Batch 3, auth: **`LoginForm`** (state + validasi email lokal, testID tetap), **`BiometricFailSheet`**
  (gagal / belum tersedia), **`ServerStatusBanner`** (status BE, hanya dev + mode API).
- Konten jarak jauh: **`auth/LoginPromoCarousel`** (FlatList horizontal ber-paging dari `LoginHero` atau `LoginPromoHero` menurut `design`; `PagerDots` hanya
  bila banner > 1; slide disamakan tingginya), **`help/FaqList`** (Card berisi `FaqItem`, beberapa bisa terbuka
  sekaligus), **`help/HelpContactCard`** (Card berisi `ListItem` per kontak, `onContact`), **`help/LocationList`**
  (FlatList cabang/ATM dengan keadaan memuat dan kosong, `onRoute`), **`help/BranchMap`** (peta Leaflet lewat DOM
  component `BranchMapDom`, berjalan di WebView; hanya menerima koordinat, id, dan warna). Datanya dari hook
  `useRemoteContent()` di layar, bukan dari organism; lihat README, bagian Konten jarak jauh.
- Audit 22 Des: **`home/AccountsSection`** (judul + skeleton / banner gagal / `AccountCarousel`),
  **`subsync/MandateMenuSheet`** (menu "⋯" detail langganan; tiap pilihan menutup sheet lalu menjalankan aksinya).

### Molecules
`SettingToggleRow`, `SkeletonRows` (`media` | `notification` | `blocks`), `InlineHint`, `StickyActionBar`,
`NotificationItem`, `TransactionItem`, `BillerListItem`.
Batch 2: `FloatingAction`, `InfoCard`, `StatItem`, `MonthSwitcher`, `CategoryLegend`, `HeaderIconButton`, `FeatureGrid`,
`MandateListCard` (kartu baris `MandateRow` + pemisah; sebelumnya ditulis ulang 4×).
Batch 3: **`KeyValueRow`** (baris label–nilai; `emphasis`, `variant: inline|list`, `truncate`, `tabular`, `onPress`;
menggantikan 7 helper lokal termasuk di `ConfirmMandateSheet` dan `ActivationErrorCard`), `NoticeCard`,
`TimelineItem`, `SuccessHero`, `PagerDots` (kini atom), `auth/LoginHero`, dan di `subsync/`: `MandateSummaryCard`
(union `normal` | `failing`), `ShortfallCard`, `AmountHistoryChart`, `BillerHeader`, `InquiryResultCard`,
`FeeSummaryCard`, `ReminderSummaryRow`.
Konten jarak jauh: `help/FaqItem` (pertanyaan + jawaban yang bisa dibuka, `accessibilityState.expanded`),
`help/LocationItem` (kartu cabang/ATM: jenis, alamat, jam, jarak opsional, tombol rute),
`help/NearbyPrompt` (tombol "Gunakan lokasi saya" dan penjelasan hasilnya; izin diminta oleh layar setelah diketuk).
`auth/LoginHero` kini membatasi judul dan subjudul 2 baris dan menerima `style` (dipakai carousel) serta `topInset`
(safe-area atas dibaca `LoginPromoCarousel`, bukan oleh molecule). `auth/LoginPromoHero` = banner bergambar (lingkaran di kanan
atas, tepi bawah melengkung, judul mengecil supaya tidak menimpa gambar); warna, gambar, dan label tiap desain ada di
`auth/promoDesigns.ts`.
Audit 22 Des (diekstrak dari layar): `HintCard`, `home/QrisButton`, `auth/QuickActionRow`, `subsync/MandateInfoCard`,
`subsync/ActivationFormSkeleton` + `InquiryResultSkeleton`, `subsync/ActivationDetailsCard`, `subsync/BillerListCard`,
`subsync/ReminderSettingCard`.
`StickyActionBar` kini punya `elevated`, `direction: column|row`, `gap`.

## Pola layar (container)

```tsx
export default function HistoryScreen() {
  const q = useTransactions(...);                 // data: React Query
  const refreshControl = useScreenRefresh([q]);   // tarik-untuk-segarkan + refetch saat fokus
  const groups = useMemo(() => toRows(q.data), [q.data]); // DTO → props presentasi
  return (
    <ScreenTemplate mode="static" sensitive header={<AppBar … />} subHeader={<FilterChips … />}>
      <TransactionList groups={groups} query={q} … onPressItem={(id) => router.push(…)} />
    </ScreenTemplate>
  );
}
```

## Status migrasi

| Batch | Layar | Status |
|---|---|---|
| 1 | notifications, history, catalog, settings | ✅ |
| 2 | (tabs)/index, calendar, home | ✅ |
| 3 | [mandateId], activate, receipt, success, login, login-form | ✅ |
| Konten | help (baru), branches (baru), login (carousel promo), home (tombol Pusat Bantuan) | ✅ |
