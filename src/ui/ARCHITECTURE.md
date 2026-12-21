# Arsitektur UI — Atomic Design

Dokumen ini menjelaskan pembagian layer di `src/ui/` dan aturan tiap layer.
Refactor dilakukan bertahap (batch); daftar layar yang sudah memakai template ada di bagian akhir.

## Layer

| Layer | Lokasi | Boleh | Tidak boleh |
|---|---|---|---|
| **Atoms** | `src/ui/*.tsx`, `src/ui/domain/*.tsx` (Text, Icon, Button, Card, StatusChip, Toggle, TextInput, Skeleton, MoneyText, BillerLogo, WondrLogo, …) | Gaya dasar dari `theme` | **Tidak diubah oleh refactor ini.** Komponen baru cukup mengimpornya. |
| **Molecules** | `src/ui/molecules/` | Komposisi atom + interaksi lokal ringan (tekan, toggle) | Fetch/mutasi API, navigasi, akses context |
| **Organisms** | `src/ui/organisms/` | Blok fungsional: daftar (FlatList), pola 4 keadaan query, sheet yang memanggil mutasi, provider | Menentukan tata letak layar (safe-area, header) |
| **Templates** | `src/ui/templates/` | Kerangka layar: safe-area, slot header/subHeader/footer/floating, scroll, keyboard, PrivacyShield | Logika bisnis, query |
| **Screens** | `app/**` (Expo Router) | Container: query/mutasi (`src/hooks/queries`), state lokal, navigasi, memetakan DTO → props | Gaya tata letak berulang (pakai template/molekul) |

Logika domain murni (tanpa JSX) tetap di `src/features/**` (`derive.ts`, `history.ts`, `activation.ts`, `mandate-detail.ts`).

### Molekul/organism lama yang tinggal di file atom (keputusan K-A)

Beberapa molekul sudah ada sebelum refactor dan berada satu file dengan atom
(`Banner`/`EmptyState` di `Feedback.tsx`, `FilterChips` di `Chip.tsx`, `AppBar` di `Screen.tsx`, dll).
Agar file atom tidak tersentuh, file itu **tidak dipindah**; barrel layer me-re-export-nya:

```ts
import { FilterChips, EmptyState } from 'src/ui/molecules';
import { AppBar, BottomSheet } from 'src/ui/organisms';
```

`src/ui/index.ts` tetap mengekspor semuanya, jadi impor lama tetap berjalan.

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
- Konten jarak jauh: **`auth/LoginPromoCarousel`** (FlatList horizontal ber-paging dari `LoginHero`; `PagerDots` hanya
  bila banner > 1; slide disamakan tingginya), **`help/FaqList`** (Card berisi `FaqItem`, beberapa bisa terbuka
  sekaligus), **`help/HelpContactCard`** (Card berisi `ListItem` per kontak, `onContact`). Datanya dari hook
  `useRemoteContent()` di layar, bukan dari organism; lihat README, bagian Konten jarak jauh.

### Molecules
`SettingToggleRow`, `SkeletonRows` (`media` | `notification` | `blocks`), `InlineHint`, `StickyActionBar`,
`NotificationItem`, `TransactionItem`, `BillerListItem`.
Batch 2: `FloatingAction`, `InfoCard`, `StatItem`, `MonthSwitcher`, `CategoryLegend`, `HeaderIconButton`, `FeatureGrid`,
`MandateListCard` (kartu baris `MandateRow` + pemisah; sebelumnya ditulis ulang 4×).
Batch 3: **`KeyValueRow`** (baris label–nilai; `emphasis`, `variant: inline|list`, `truncate`, `tabular`, `onPress`;
menggantikan 7 helper lokal termasuk di `ConfirmMandateSheet` dan `ActivationErrorCard`), `NoticeCard`,
`TimelineItem`, `SuccessHero`, `PagerDots`, `auth/LoginHero`, dan di `subsync/`: `MandateSummaryCard`
(union `normal` | `failing`), `ShortfallCard`, `AmountHistoryChart`, `BillerHeader`, `InquiryResultCard`,
`FeeSummaryCard`, `ReminderSummaryRow`.
Konten jarak jauh: `help/FaqItem` (pertanyaan + jawaban yang bisa dibuka, `accessibilityState.expanded`).
`auth/LoginHero` kini membatasi judul dan subjudul 2 baris dan menerima `style` (dipakai carousel).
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
| Konten | help (baru), login (carousel promo), home (tombol Pusat Bantuan) | ✅ |
