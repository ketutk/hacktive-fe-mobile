import type { ContentMap } from './types';

/**
 * Konten bawaan: selalu tampil dulu, dan tetap dipakai bila Firestore mati, kosong, lambat, atau isinya tidak valid.
 * Banner = teks layar login sebelum fitur ini. FAQ = draf dari perilaku aplikasi (menunggu persetujuan konten, K-F6).
 */
export const DEFAULT_CONTENT: ContentMap = {
  loginBanners: [
    {
      id: 'default-1',
      title: 'Semua Tagihan\nRutin, Satu Kendali',
      subtitle: 'Kenalan sama Wondr SubSync',
    },
  ],
  helpFaq: [
    {
      id: 'default-apa-itu',
      question: 'Apa itu Wondr SubSync?',
      answer: 'Fitur untuk mengatur autodebet tagihan rutin, seperti langganan streaming dan listrik, dari satu tempat di wondr by BNI.',
    },
    {
      id: 'default-tambah',
      question: 'Bagaimana cara menambah autodebet?',
      answer:
        'Buka SubSync, pilih Tambah Autodebet, pilih layanan, lalu masukkan ID pelanggan. Pilih rekening sumber, setujui syaratnya, dan konfirmasi dengan biometrik atau PIN.',
    },
    {
      id: 'default-pengingat',
      question: 'Kapan saya diingatkan sebelum debet?',
      answer:
        'Sesuai pilihan pengingat (H-7 sampai H-1) di Pengaturan Notifikasi. Aplikasi juga menandai tagihan yang saldonya diperkirakan kurang.',
    },
    {
      id: 'default-saldo-kurang',
      question: 'Apa yang terjadi bila saldo tidak cukup?',
      answer:
        'Autodebet bulan itu dibatalkan agar saldo tidak minus dan tidak dicoba ulang otomatis. Tidak ada dana yang terpotong. Isi saldo sebelum jatuh tempo berikutnya.',
    },
    {
      id: 'default-jeda',
      question: 'Bagaimana cara menjeda langganan?',
      answer: 'Buka detail langganan, ketuk menu ⋯, lalu pilih Jeda langganan. Langganan bisa dilanjutkan dari menu yang sama.',
    },
    {
      id: 'default-tarif-naik',
      question: 'Apa itu peringatan kenaikan tarif?',
      answer: 'Bila nominal tagihan naik dari bulan sebelumnya, kamu diberi tahu supaya bisa memutuskan lanjut atau menjeda langganan.',
    },
  ],
  // Sengaja kosong: tanpa data yang sudah dicek, layar lebih baik kosong daripada menunjukkan cabang yang salah.
  // Mode mock memakai `sample-locations.ts`.
  helpLocations: [],
  helpContacts: [{ id: 'default-bni-call', label: 'BNI Call', type: 'phone', value: '1500046' }],
};
