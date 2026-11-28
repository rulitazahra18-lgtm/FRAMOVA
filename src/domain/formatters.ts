export function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatNumber(value: number, maxDecimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: maxDecimals,
  }).format(safe);
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export const LIVESTOCK_PRESETS = [
  {
    id: 'Ayam Petelur',
    label: 'Ayam Petelur',
    subtitle: 'Produksi telur harian intensif',
    image: '/src/assets/images/livestock_poultry_card_1795836127381.jpg',
  },
  {
    id: 'Ayam Pedaging',
    label: 'Ayam Pedaging',
    subtitle: 'Siklus panen daging cepat',
    image: '/src/assets/images/livestock_poultry_card_1795836127381.jpg',
  },
  {
    id: 'Bebek / Itik',
    label: 'Bebek / Itik',
    subtitle: 'Telur asin & pedaging tahan cuaca',
    image: '/src/assets/images/livestock_poultry_card_1795836127381.jpg',
  },
  {
    id: 'Kambing',
    label: 'Kambing',
    subtitle: 'Penggemukan & susu perah',
    image: '/src/assets/images/livestock_ruminant_card_1795836126879.jpg',
  },
  {
    id: 'Sapi',
    label: 'Sapi',
    subtitle: 'Sapi potong & sapi perah',
    image: '/src/assets/images/livestock_ruminant_card_1795836126879.jpg',
  },
  {
    id: 'Ikan',
    label: 'Ikan',
    subtitle: 'Budidaya bioflok & kolam',
    image: '/src/assets/images/livestock_aquaculture_card_1795836128147.jpg',
  },
] as const;

export const TRANSACTION_CATEGORY_LABELS: Record<string, string> = {
  pakan: 'Pembelian Pakan',
  obat: 'Obat & Vitamin',
  tenaga_kerja: 'Tenaga Kerja',
  kandang: 'Perawatan Kandang',
  penjualan: 'Penjualan Hasil Ternak',
  modal: 'Modal Awal / Tambahan',
  lainnya: 'Operasional Lainnya',
};

export const ACTIVITY_TYPE_LABELS: Record<string, string> = {
  pakan: 'Pemberian Pakan',
  minum: 'Pemberian Minum',
  vaksin: 'Vaksinasi',
  vitamin: 'Pemberian Vitamin',
  sanitasi: 'Pembersihan Kandang',
  pemeriksaan: 'Pemeriksaan Rutin',
};

export const HEALTH_TYPE_LABELS: Record<string, string> = {
  pemeriksaan: 'Pemeriksaan Rutin',
  sakit: 'Catatan Sakit',
  pengobatan: 'Pengobatan',
  vitamin: 'Pemberian Vitamin',
  vaksinasi: 'Vaksinasi',
  kematian: 'Catatan Kematian',
};

export const PRODUCTION_TYPE_LABELS: Record<string, string> = {
  telur: 'Produksi Telur',
  susu: 'Produksi Susu',
  daging: 'Produksi Daging',
  panen: 'Hasil Panen',
};
