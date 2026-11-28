import React, { useState } from 'react';
import { AlertTriangle, HeartPulse, Package, Plus, Syringe } from 'lucide-react';
import { useFarm } from '../../application/useFarmContext';
import { calculateFeedRunwayDays, FeedItem, HealthRecordType } from '../../domain/types';
import {
  formatNumber,
  formatRupiah,
  getTodayIso,
  HEALTH_TYPE_LABELS,
} from '../../domain/formatters';
import { farmRepository } from '../../infrastructure/repositories/farmRepository';
import {
  EmptyState,
  ModalSheet,
  SectionHeader,
  StatusText,
  SurfaceCard,
} from '../components/UiPrimitives';

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500 min-h-[44px]';

export function FeedHealthView({ initialTab }: { initialTab: 'pakan' | 'kesehatan' }) {
  const { user, activeFarm, feeds, feedRecords, healthRecords, batches, coops, setActiveRoute } =
    useFarm();
  const [tab, setTab] = useState<'pakan' | 'kesehatan'>(initialTab);

  // Feed Stock Modal
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [editingFeed, setEditingFeed] = useState<FeedItem | null>(null);
  const [fName, setFName] = useState('');
  const [fCategory, setFCategory] = useState('Konsentrat');
  const [fStock, setFStock] = useState(100);
  const [fDaily, setFDaily] = useState(15);
  const [fPrice, setFPrice] = useState(9500);
  const [fMin, setFMin] = useState(30);
  const [fSupplier, setFSupplier] = useState('');
  const [savingFeed, setSavingFeed] = useState(false);

  // Feed Usage Modal
  const [useModalOpen, setUseModalOpen] = useState(false);
  const [useFeedId, setUseFeedId] = useState('');
  const [useFeedName, setUseFeedName] = useState('');
  const [useQty, setUseQty] = useState(10);
  const [useCost, setUseCost] = useState(95000);
  const [useCoopId, setUseCoopId] = useState('');
  const [useBatchId, setUseBatchId] = useState('');
  const [useDate, setUseDate] = useState(getTodayIso());
  const [useRecordTx, setUseRecordTx] = useState(false);
  const [savingUse, setSavingUse] = useState(false);

  // Health Record Modal
  const [healthModalOpen, setHealthModalOpen] = useState(false);
  const [hBatchId, setHBatchId] = useState('');
  const [hBatchName, setHBatchName] = useState('');
  const [hType, setHType] = useState<HealthRecordType>('vitamin');
  const [hCondition, setHCondition] = useState('Sehat / Preventif');
  const [hSymptoms, setHSymptoms] = useState('');
  const [hTreatment, setHTreatment] = useState('');
  const [hMed, setHMed] = useState('');
  const [hDosage, setHDosage] = useState('');
  const [hMortality, setHMortality] = useState(0);
  const [hCost, setHCost] = useState(0);
  const [hVetVerified, setHVetVerified] = useState(false);
  const [hDate, setHDate] = useState(getTodayIso());
  const [savingHealth, setSavingHealth] = useState(false);

  const switchTab = (next: 'pakan' | 'kesehatan') => {
    setTab(next);
    setActiveRoute(next);
  };

  const openStockModal = (item?: FeedItem) => {
    if (item) {
      setEditingFeed(item);
      setFName(item.name);
      setFCategory(item.category);
      setFStock(item.stockKg);
      setFDaily(item.dailyConsumptionKg);
      setFPrice(item.unitPrice);
      setFMin(item.minThresholdKg);
      setFSupplier(item.supplier ?? '');
    } else {
      setEditingFeed(null);
      setFName('');
      setFCategory('Konsentrat');
      setFStock(100);
      setFDaily(10);
      setFPrice(9500);
      setFMin(25);
      setFSupplier('');
    }
    setStockModalOpen(true);
  };

  const openUseModal = () => {
    const first = feeds[0];
    setUseFeedId(first?.id ?? '');
    setUseFeedName(first?.name ?? '');
    setUseQty(first?.dailyConsumptionKg || 10);
    setUseCost((first?.dailyConsumptionKg || 10) * (first?.unitPrice || 0));
    setUseCoopId(coops[0]?.id ?? '');
    setUseBatchId(batches[0]?.id ?? '');
    setUseDate(getTodayIso());
    setUseModalOpen(true);
  };

  const openHealthModal = () => {
    const firstBatch = batches[0];
    setHBatchId(firstBatch?.id ?? '');
    setHBatchName(firstBatch?.name ?? 'Semua Ternak');
    setHType('vitamin');
    setHCondition('Pemeliharaan Rutin');
    setHSymptoms('');
    setHTreatment('');
    setHMed('');
    setHDosage('');
    setHMortality(0);
    setHCost(0);
    setHVetVerified(false);
    setHDate(getTodayIso());
    setHealthModalOpen(true);
  };

  const handleSaveStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm || !user || !fName.trim()) return;
    setSavingFeed(true);
    try {
      await farmRepository.saveFeedItem({
        farmId: activeFarm.id,
        farmOwnerId: activeFarm.ownerId,
        userId: user.uid,
        feedId: editingFeed?.id,
        data: {
          name: fName,
          category: fCategory,
          stockKg: fStock,
          dailyConsumptionKg: fDaily,
          unitPrice: fPrice,
          minThresholdKg: fMin,
          supplier: fSupplier,
        },
      });
      setStockModalOpen(false);
    } finally {
      setSavingFeed(false);
    }
  };

  const handleLogFeeding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm || !user) return;
    const selectedFeed = feeds.find((f) => f.id === useFeedId);
    const name = selectedFeed?.name ?? useFeedName.trim();
    if (!name) return;
    setSavingUse(true);
    try {
      await farmRepository.logFeedingEvent({
        farmId: activeFarm.id,
        farmOwnerId: activeFarm.ownerId,
        userId: user.uid,
        feedItem: selectedFeed,
        feedName: name,
        coopId: useCoopId,
        batchId: useBatchId,
        quantityKg: useQty,
        cost: useCost,
        fedAt: useDate,
        recordExpenseTransaction: useRecordTx,
      });
      setUseModalOpen(false);
    } finally {
      setSavingUse(false);
    }
  };

  const handleSaveHealth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm || !user) return;
    const targetBatch = batches.find((b) => b.id === hBatchId);
    setSavingHealth(true);
    try {
      await farmRepository.addHealthRecord({
        farmId: activeFarm.id,
        farmOwnerId: activeFarm.ownerId,
        userId: user.uid,
        batchToUpdate: targetBatch,
        data: {
          batchId: hBatchId,
          batchName: targetBatch?.name ?? (hBatchName.trim() || 'Umum'),
          recordType: hType,
          condition: hCondition,
          symptoms: hSymptoms,
          treatment: hTreatment,
          medicationName: hMed,
          dosage: hDosage,
          mortalityCount: hMortality,
          cost: hCost,
          vetVerified: hVetVerified,
          recordedAt: hDate,
        },
      });
      setHealthModalOpen(false);
    } finally {
      setSavingHealth(false);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Manajemen Pakan & Kesehatan"
        subtitle="Pantau stok pakan, konsumsi harian, riwayat penyakit, pemberian vitamin, vaksinasi, dan mortalitas."
        action={
          tab === 'pakan' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openUseModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[44px] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Catat Pemberian Pakan
              </button>
              <button
                type="button"
                onClick={() => openStockModal()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px] whitespace-nowrap"
              >
                Tambah Stok
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={openHealthModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[44px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Catat Kesehatan / Vaksin
            </button>
          )
        }
      />

      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
        <button
          type="button"
          onClick={() => switchTab('pakan')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap ${
            tab === 'pakan'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Pakan & Stok ({feeds.length})
        </button>
        <button
          type="button"
          onClick={() => switchTab('kesehatan')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap ${
            tab === 'kesehatan'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Kesehatan & Vaksin ({healthRecords.length})
        </button>
      </div>

      {tab === 'pakan' ? (
        <div className="space-y-6">
          {feeds.length === 0 ? (
            <EmptyState
              icon={<Package className="w-6 h-6" />}
              title="Belum ada stok pakan terdaftar"
              description="Tambahkan jenis pakan dan stok gudang Anda untuk mendapatkan pengingat otomatis saat pakan menipis."
              actionLabel="Tambah Jenis Pakan"
              onAction={() => openStockModal()}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {feeds.map((f) => {
                const days = calculateFeedRunwayDays(f);
                const isLow = f.stockKg <= f.minThresholdKg;
                return (
                  <SurfaceCard key={f.id} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                          {f.name}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {f.category}
                          {f.supplier ? ` · ${f.supplier}` : ''}
                        </p>
                      </div>
                      <StatusText
                        tone={f.stockKg === 0 ? 'red' : isLow ? 'amber' : 'green'}
                        label={f.stockKg === 0 ? 'Habis' : isLow ? 'Menipis' : 'Aman'}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <div>
                        <span className="text-slate-400 dark:text-slate-500 block">Stok</span>
                        <span className="font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                          {formatNumber(f.stockKg)} kg
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 dark:text-slate-500 block">Pakai/Hari</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                          {formatNumber(f.dailyConsumptionKg)} kg
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 dark:text-slate-500 block">Estimasi</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                          {days !== null ? `${days} hari` : '-'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {formatRupiah(f.unitPrice)} / kg
                      </span>
                      <button
                        type="button"
                        onClick={() => openStockModal(f)}
                        className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
                      >
                        Ubah Stok
                      </button>
                    </div>
                  </SurfaceCard>
                );
              })}
            </div>
          )}

          <SurfaceCard className="p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Riwayat Pemberian Pakan
            </h3>
            {feedRecords.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Belum ada catatan pemberian pakan.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-semibold">Tanggal</th>
                      <th className="py-2.5 pr-4 font-semibold">Jenis Pakan</th>
                      <th className="py-2.5 pr-4 font-semibold text-right">Jumlah</th>
                      <th className="py-2.5 font-semibold text-right">Estimasi Biaya</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {feedRecords.slice(0, 20).map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                        <td className="py-2.5 pr-4 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                          {r.fedAt}
                        </td>
                        <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                          {r.feedName}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {formatNumber(r.quantityKg)} kg
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatRupiah(r.cost)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SurfaceCard>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong>Disclaimer Kesehatan Hewan:</strong> Pencatatan aplikasi dan panduan awal AI
              bersifat informatif. Setiap kasus penyakit menular atau gejala berat harus
              dikonfirmasi langsung oleh dokter hewan atau tenaga kesehatan hewan berwenang.
            </div>
          </div>

          {healthRecords.length === 0 ? (
            <EmptyState
              icon={<HeartPulse className="w-6 h-6" />}
              title="Belum ada catatan kesehatan ternak"
              description="Catat jadwal vaksinasi, pemberian vitamin, pemeriksaan rutin, gejala penyakit, atau mortalitas ternak."
              actionLabel="Tambah Catatan Kesehatan"
              onAction={openHealthModal}
            />
          ) : (
            <div className="space-y-3">
              {healthRecords.map((h) => {
                const tone =
                  h.recordType === 'kematian' || h.recordType === 'sakit'
                    ? 'red'
                    : h.recordType === 'pengobatan'
                      ? 'amber'
                      : 'green';
                return (
                  <SurfaceCard key={h.id} className="p-4 sm:p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Syringe className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {h.batchName}
                        </span>
                        <span className="text-xs text-slate-400 dark:text-slate-500">·</span>
                        <span className="text-xs text-slate-600 dark:text-slate-300">
                          {HEALTH_TYPE_LABELS[h.recordType] ?? h.recordType}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <StatusText tone={tone} label={h.condition} />
                        <span className="text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                          {h.recordedAt}
                        </span>
                      </div>
                    </div>

                    {(h.symptoms || h.treatment || h.medicationName) && (
                      <div className="text-xs text-slate-600 dark:text-slate-300 grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {h.symptoms && (
                          <div>
                            <span className="text-slate-400 dark:text-slate-500">Gejala:</span>{' '}
                            {h.symptoms}
                          </div>
                        )}
                        {h.medicationName && (
                          <div>
                            <span className="text-slate-400 dark:text-slate-500">
                              Obat/Vaksin:
                            </span>{' '}
                            {h.medicationName} {h.dosage ? `(${h.dosage})` : ''}
                          </div>
                        )}
                        {h.treatment && (
                          <div>
                            <span className="text-slate-400 dark:text-slate-500">Tindakan:</span>{' '}
                            {h.treatment}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-1">
                      {h.mortalityCount > 0 && (
                        <span className="text-red-700 dark:text-red-400 font-semibold font-mono tabular-nums">
                          Mortalitas: {h.mortalityCount} ekor
                        </span>
                      )}
                      {h.cost > 0 && (
                        <span className="font-mono tabular-nums">
                          Biaya: {formatRupiah(h.cost)}
                        </span>
                      )}
                      <span>Konfirmasi Dokter Hewan: {h.vetVerified ? 'Ya' : 'Belum'}</span>
                    </div>
                  </SurfaceCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Feed Stock Modal */}
      <ModalSheet
        open={stockModalOpen}
        onClose={() => setStockModalOpen(false)}
        title={editingFeed ? 'Perbarui Stok Pakan' : 'Tambah Jenis Pakan'}
      >
        <form onSubmit={(e) => void handleSaveStock(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nama Pakan
              </span>
              <input
                required
                type="text"
                value={fName}
                onChange={(e) => setFName(e.target.value)}
                placeholder="Contoh: Konsentrat Layer"
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kategori
              </span>
              <input
                required
                type="text"
                value={fCategory}
                onChange={(e) => setFCategory(e.target.value)}
                placeholder="Konsentrat / Hijauan / Pelet"
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Stok Saat Ini (kg)
              </span>
              <input
                required
                type="number"
                step="0.1"
                min={0}
                value={fStock}
                onChange={(e) => setFStock(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Konsumsi Harian (kg)
              </span>
              <input
                required
                type="number"
                step="0.1"
                min={0}
                value={fDaily}
                onChange={(e) => setFDaily(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Harga / kg (Rp)
              </span>
              <input
                required
                type="number"
                min={0}
                value={fPrice}
                onChange={(e) => setFPrice(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Batas Minimum Alert (kg)
              </span>
              <input
                required
                type="number"
                step="0.1"
                min={0}
                value={fMin}
                onChange={(e) => setFMin(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Pemasok (Opsional)
            </span>
            <input
              type="text"
              value={fSupplier}
              onChange={(e) => setFSupplier(e.target.value)}
              placeholder="Nama toko / supplier pakan"
              className={INPUT_CLASS}
            />
          </label>

          <button
            type="submit"
            disabled={savingFeed}
            className="w-full py-3 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[48px]"
          >
            {savingFeed ? 'Menyimpan...' : 'Simpan Stok Pakan'}
          </button>
        </form>
      </ModalSheet>

      {/* Log Feeding Modal */}
      <ModalSheet
        open={useModalOpen}
        onClose={() => setUseModalOpen(false)}
        title="Catat Pemberian Pakan Harian"
      >
        <form onSubmit={(e) => void handleLogFeeding(e)} className="space-y-4">
          {feeds.length > 0 ? (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Pilih Dari Stok Pakan
              </span>
              <select
                value={useFeedId}
                onChange={(e) => {
                  const f = feeds.find((x) => x.id === e.target.value);
                  setUseFeedId(e.target.value);
                  if (f) {
                    setUseFeedName(f.name);
                    setUseCost(Math.round(useQty * f.unitPrice));
                  }
                }}
                className={INPUT_CLASS}
              >
                {feeds.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} (Sisa {f.stockKg} kg)
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nama Pakan
              </span>
              <input
                required
                type="text"
                value={useFeedName}
                onChange={(e) => setUseFeedName(e.target.value)}
                placeholder="Contoh: Jagung Giling"
                className={INPUT_CLASS}
              />
            </label>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Jumlah (kg)
              </span>
              <input
                required
                type="number"
                step="0.1"
                min={0.1}
                value={useQty}
                onChange={(e) => {
                  const q = Number(e.target.value);
                  setUseQty(q);
                  const f = feeds.find((x) => x.id === useFeedId);
                  if (f) setUseCost(Math.round(q * f.unitPrice));
                }}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nilai / Biaya (Rp)
              </span>
              <input
                required
                type="number"
                min={0}
                value={useCost}
                onChange={(e) => setUseCost(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tanggal Pemberian
            </span>
            <input
              required
              type="date"
              value={useDate}
              onChange={(e) => setUseDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </label>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={useRecordTx}
              onChange={(e) => setUseRecordTx(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-emerald-700"
            />
            Catat otomatis sebagai transaksi pengeluaran pakan di Keuangan
          </label>

          <button
            type="submit"
            disabled={savingUse}
            className="w-full py-3 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[48px]"
          >
            {savingUse ? 'Menyimpan...' : 'Simpan Pemberian Pakan'}
          </button>
        </form>
      </ModalSheet>

      {/* Health Modal */}
      <ModalSheet
        open={healthModalOpen}
        onClose={() => setHealthModalOpen(false)}
        title="Catat Kesehatan, Obat & Vaksin"
      >
        <form onSubmit={(e) => void handleSaveHealth(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kelompok Ternak
              </span>
              {batches.length > 0 ? (
                <select
                  value={hBatchId}
                  onChange={(e) => setHBatchId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.count} ekor)
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  type="text"
                  value={hBatchName}
                  onChange={(e) => setHBatchName(e.target.value)}
                  className={INPUT_CLASS}
                />
              )}
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Jenis Catatan
              </span>
              <select
                value={hType}
                onChange={(e) => setHType(e.target.value as HealthRecordType)}
                className={INPUT_CLASS}
              >
                <option value="pemeriksaan">Pemeriksaan Rutin</option>
                <option value="vitamin">Pemberian Vitamin</option>
                <option value="vaksinasi">Vaksinasi</option>
                <option value="sakit">Catatan Sakit / Gejala</option>
                <option value="pengobatan">Pengobatan</option>
                <option value="kematian">Catatan Kematian</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kondisi / Diagnosa Awal
              </span>
              <input
                required
                type="text"
                value={hCondition}
                onChange={(e) => setHCondition(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tanggal
              </span>
              <input
                required
                type="date"
                value={hDate}
                onChange={(e) => setHDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nama Obat / Vitamin / Vaksin
              </span>
              <input
                type="text"
                value={hMed}
                onChange={(e) => setHMed(e.target.value)}
                placeholder="Contoh: Vitachick / Vaksin ND"
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Dosis
              </span>
              <input
                type="text"
                value={hDosage}
                onChange={(e) => setHDosage(e.target.value)}
                placeholder="Contoh: 1g / 2 liter air"
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Gejala & Tindakan
            </span>
            <textarea
              rows={2}
              value={hSymptoms}
              onChange={(e) => setHSymptoms(e.target.value)}
              placeholder="Deskripsikan gejala yang terlihat..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Jumlah Kematian (ekor)
              </span>
              <input
                type="number"
                min={0}
                value={hMortality}
                onChange={(e) => setHMortality(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Biaya Obat/Dokter (Rp)
              </span>
              <input
                type="number"
                min={0}
                value={hCost}
                onChange={(e) => setHCost(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={hVetVerified}
              onChange={(e) => setHVetVerified(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-emerald-700"
            />
            Sudah diperiksa / dikonfirmasi oleh dokter hewan
          </label>

          <button
            type="submit"
            disabled={savingHealth}
            className="w-full py-3 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[48px]"
          >
            {savingHealth ? 'Menyimpan...' : 'Simpan Catatan Kesehatan'}
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}
