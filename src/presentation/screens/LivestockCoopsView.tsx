import React, { useMemo, useState } from 'react';
import { Archive, Edit2, Home, Plus, Search, Trash2, Warehouse } from 'lucide-react';
import { useFarm } from '../../application/useFarmContext';
import {
  calculateCoopOccupancyPct,
  Coop,
  CoopCleanliness,
  CoopCondition,
  LivestockAcquisitionType,
  LivestockBatch,
  LivestockStatus,
} from '../../domain/types';
import { formatNumber, getTodayIso, LIVESTOCK_PRESETS } from '../../domain/formatters';
import { farmRepository } from '../../infrastructure/repositories/farmRepository';
import {
  ConfirmModal,
  EmptyState,
  ModalSheet,
  SectionHeader,
  StatusText,
  SurfaceCard,
} from '../components/UiPrimitives';

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500 min-h-[44px]';

export function LivestockCoopsView({ initialTab }: { initialTab: 'ternak' | 'kandang' }) {
  const { user, activeFarm, batches, coops, setActiveRoute } = useFarm();
  const [tab, setTab] = useState<'ternak' | 'kandang'>(initialTab);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LivestockStatus>('all');

  // Livestock modal state
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<LivestockBatch | null>(null);
  const [bName, setBName] = useState('');
  const [bCategory, setBCategory] = useState('Ayam Petelur');
  const [bCustomCat, setBCustomCat] = useState('');
  const [bCoopId, setBCoopId] = useState('');
  const [bCount, setBCount] = useState(50);
  const [bAgeWeeks, setBAgeWeeks] = useState(4);
  const [bDate, setBDate] = useState(getTodayIso());
  const [bAcqType, setBAcqType] = useState<LivestockAcquisitionType>('beli');
  const [bStatus, setBStatus] = useState<LivestockStatus>('aktif');
  const [bNotes, setBNotes] = useState('');
  const [savingBatch, setSavingBatch] = useState(false);

  // Coop modal state
  const [coopModalOpen, setCoopModalOpen] = useState(false);
  const [editingCoop, setEditingCoop] = useState<Coop | null>(null);
  const [cName, setCName] = useState('');
  const [cCategory, setCCategory] = useState('Ayam Petelur');
  const [cCapacity, setCCapacity] = useState(200);
  const [cCurrent, setCCurrent] = useState(0);
  const [cCondition, setCCondition] = useState<CoopCondition>('baik');
  const [cCleanliness, setCCleanliness] = useState<CoopCleanliness>('bersih');
  const [cSanitation, setCSanitation] = useState('Setiap 3 hari');
  const [cNotes, setCNotes] = useState('');
  const [savingCoop, setSavingCoop] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'batch' | 'coop';
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const switchTab = (next: 'ternak' | 'kandang') => {
    setTab(next);
    setActiveRoute(next);
  };

  const filteredBatches = useMemo(() => {
    return batches.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          b.name.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          (b.customCategory ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [batches, statusFilter, search]);

  const filteredCoops = useMemo(() => {
    if (!search.trim()) return coops;
    const q = search.toLowerCase();
    return coops.filter(
      (c) => c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
    );
  }, [coops, search]);

  const openBatchModal = (batch?: LivestockBatch) => {
    if (batch) {
      setEditingBatch(batch);
      setBName(batch.name);
      setBCategory(batch.category);
      setBCustomCat(batch.customCategory ?? '');
      setBCoopId(batch.coopId ?? '');
      setBCount(batch.count);
      setBAgeWeeks(batch.ageWeeks);
      setBDate(batch.acquiredDate);
      setBAcqType(batch.acquisitionType);
      setBStatus(batch.status);
      setBNotes(batch.notes ?? '');
    } else {
      setEditingBatch(null);
      setBName('');
      setBCategory(activeFarm?.livestockTypes[0] || 'Ayam Petelur');
      setBCustomCat('');
      setBCoopId(coops[0]?.id ?? '');
      setBCount(50);
      setBAgeWeeks(1);
      setBDate(getTodayIso());
      setBAcqType('beli');
      setBStatus('aktif');
      setBNotes('');
    }
    setBatchModalOpen(true);
  };

  const openCoopModal = (coop?: Coop) => {
    if (coop) {
      setEditingCoop(coop);
      setCName(coop.name);
      setCCategory(coop.category);
      setCCapacity(coop.capacity);
      setCCurrent(coop.currentCount);
      setCCondition(coop.condition);
      setCCleanliness(coop.cleanliness);
      setCSanitation(coop.sanitationSchedule ?? '');
      setCNotes(coop.notes ?? '');
    } else {
      setEditingCoop(null);
      setCName('');
      setCCategory(activeFarm?.livestockTypes[0] || 'Ayam Petelur');
      setCCapacity(200);
      setCCurrent(0);
      setCCondition('baik');
      setCCleanliness('bersih');
      setCSanitation('Setiap 3 hari');
      setCNotes('');
    }
    setCoopModalOpen(true);
  };

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm || !user || !bName.trim()) return;
    setSavingBatch(true);
    try {
      await farmRepository.saveLivestockBatch({
        farmId: activeFarm.id,
        farmOwnerId: activeFarm.ownerId,
        userId: user.uid,
        batchId: editingBatch?.id,
        data: {
          coopId: bCoopId,
          name: bName,
          category: bCategory,
          customCategory: bCategory === 'Lainnya' ? bCustomCat : '',
          count: bCount,
          ageWeeks: bAgeWeeks,
          acquiredDate: bDate,
          acquisitionType: bAcqType,
          status: bStatus,
          notes: bNotes,
        },
      });
      setBatchModalOpen(false);
    } finally {
      setSavingBatch(false);
    }
  };

  const handleSaveCoop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm || !user || !cName.trim()) return;
    setSavingCoop(true);
    try {
      await farmRepository.saveCoop({
        farmId: activeFarm.id,
        farmOwnerId: activeFarm.ownerId,
        userId: user.uid,
        coopId: editingCoop?.id,
        data: {
          name: cName,
          category: cCategory,
          capacity: cCapacity,
          currentCount: cCurrent,
          condition: cCondition,
          cleanliness: cCleanliness,
          sanitationSchedule: cSanitation,
          notes: cNotes,
        },
      });
      setCoopModalOpen(false);
    } finally {
      setSavingCoop(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!activeFarm || !user || !deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'batch') {
        await farmRepository.deleteLivestockBatch(
          activeFarm.id,
          activeFarm.ownerId,
          user.uid,
          deleteTarget.id,
          deleteTarget.name
        );
      } else {
        await farmRepository.deleteCoop(
          activeFarm.id,
          activeFarm.ownerId,
          user.uid,
          deleteTarget.id,
          deleteTarget.name
        );
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Manajemen Ternak & Kandang"
        subtitle="Kelola populasi kelompok ternak, status kesehatan/arsip, serta kapasitas dan kebersihan kandang."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (tab === 'ternak' ? openBatchModal() : openCoopModal())}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 transition-colors min-h-[44px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {tab === 'ternak' ? 'Tambah Ternak' : 'Tambah Kandang'}
            </button>
          </div>
        }
      />

      {/* Segmented Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl self-start">
          <button
            type="button"
            onClick={() => switchTab('ternak')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap ${
              tab === 'ternak'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Ternak ({batches.length})
          </button>
          <button
            type="button"
            onClick={() => switchTab('kandang')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap ${
              tab === 'kandang'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Kandang ({coops.length})
          </button>
        </div>

        <div className="flex items-center gap-2.5 flex-1 sm:max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'ternak' ? 'Cari kelompok ternak...' : 'Cari nama kandang...'}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500 min-h-[42px]"
            />
          </div>
          {tab === 'ternak' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | LivestockStatus)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs font-medium min-h-[42px]"
            >
              <option value="all">Semua Status</option>
              <option value="aktif">Aktif</option>
              <option value="karantina">Karantina</option>
              <option value="terjual">Terjual</option>
              <option value="arsip">Arsip</option>
            </select>
          )}
        </div>
      </div>

      {tab === 'ternak' ? (
        filteredBatches.length === 0 ? (
          <EmptyState
            icon={<Home className="w-6 h-6" />}
            title="Belum ada data kelompok ternak"
            description="Catat populasi ternak pertama Anda agar dapat memantau umur, kandang, pakan, dan produksi."
            actionLabel="Tambah Kelompok Ternak"
            onAction={() => openBatchModal()}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredBatches.map((b) => {
              const coopName = coops.find((c) => c.id === b.coopId)?.name;
              const statusTone =
                b.status === 'aktif'
                  ? 'green'
                  : b.status === 'karantina'
                    ? 'amber'
                    : b.status === 'terjual'
                      ? 'slate'
                      : 'red';
              return (
                <SurfaceCard key={b.id} className="p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                          {b.name}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {b.customCategory || b.category}
                          {coopName ? ` · ${coopName}` : ''}
                        </p>
                      </div>
                      <StatusText tone={statusTone} label={b.status.toUpperCase()} />
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <div>
                        <span className="text-slate-400 dark:text-slate-500 block">Populasi</span>
                        <span className="font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                          {formatNumber(b.count, 0)} ekor
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 dark:text-slate-500 block">Umur</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                          {b.ageWeeks} mgg
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 dark:text-slate-500 block">Masuk</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                          {b.acquiredDate}
                        </span>
                      </div>
                    </div>

                    {b.notes && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {b.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      Asal: {b.acquisitionType}
                    </span>
                    <div className="flex items-center gap-1">
                      {b.status !== 'arsip' && (
                        <button
                          type="button"
                          onClick={() => openBatchModal(b)}
                          aria-label={`Edit ${b.name}`}
                          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 min-h-[38px] min-w-[38px] flex items-center justify-center"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                      {b.status !== 'arsip' && (
                        <button
                          type="button"
                          onClick={() =>
                            activeFarm &&
                            user &&
                            void farmRepository.saveLivestockBatch({
                              farmId: activeFarm.id,
                              farmOwnerId: activeFarm.ownerId,
                              userId: user.uid,
                              batchId: b.id,
                              data: {
                                coopId: b.coopId,
                                name: b.name,
                                category: b.category,
                                customCategory: b.customCategory,
                                count: b.count,
                                ageWeeks: b.ageWeeks,
                                acquiredDate: b.acquiredDate,
                                acquisitionType: b.acquisitionType,
                                status: 'arsip',
                                notes: b.notes,
                              },
                            })
                          }
                          title="Arsipkan kelompok"
                          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-amber-50 dark:hover:bg-amber-950/50 hover:text-amber-700 dark:hover:text-amber-400 min-h-[38px] min-w-[38px] flex items-center justify-center"
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ type: 'batch', id: b.id, name: b.name })}
                        aria-label={`Hapus ${b.name}`}
                        className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-700 dark:hover:text-red-400 min-h-[38px] min-w-[38px] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        )
      ) : filteredCoops.length === 0 ? (
        <EmptyState
          icon={<Warehouse className="w-6 h-6" />}
          title="Belum ada data kandang"
          description="Tambahkan kandang atau kolam untuk memantau kapasitas populasi, kondisi fisik, dan jadwal sanitasi."
          actionLabel="Tambah Kandang"
          onAction={() => openCoopModal()}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCoops.map((c) => {
            const pct = calculateCoopOccupancyPct(c);
            const cleanTone =
              c.cleanliness === 'bersih'
                ? 'green'
                : c.cleanliness === 'cukup'
                  ? 'amber'
                  : 'red';
            return (
              <SurfaceCard key={c.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                        {c.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {c.category}
                      </p>
                    </div>
                    <StatusText
                      tone={cleanTone}
                      label={
                        c.cleanliness === 'bersih'
                          ? 'Bersih'
                          : c.cleanliness === 'cukup'
                            ? 'Cukup'
                            : 'Perlu Sanitasi'
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Okupansi Kandang</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {c.currentCount} / {c.capacity} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          pct > 100
                            ? 'bg-red-600 dark:bg-red-500'
                            : 'bg-emerald-700 dark:bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      Kondisi:{' '}
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {c.condition.replace('_', ' ')}
                      </span>
                    </div>
                    {c.sanitationSchedule && (
                      <div>
                        Sanitasi:{' '}
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {c.sanitationSchedule}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => openCoopModal(c)}
                    className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 min-h-[38px] min-w-[38px] flex items-center justify-center"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ type: 'coop', id: c.id, name: c.name })}
                    className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-700 dark:hover:text-red-400 min-h-[38px] min-w-[38px] flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}

      {/* Batch Modal */}
      <ModalSheet
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title={editingBatch ? 'Edit Kelompok Ternak' : 'Tambah Kelompok Ternak'}
      >
        <form onSubmit={(e) => void handleSaveBatch(e)} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Nama Batch / Kelompok
            </span>
            <input
              required
              type="text"
              value={bName}
              onChange={(e) => setBName(e.target.value)}
              placeholder="Contoh: Layer Batch A1"
              className={INPUT_CLASS}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kategori Ternak
              </span>
              <select
                value={bCategory}
                onChange={(e) => setBCategory(e.target.value)}
                className={INPUT_CLASS}
              >
                {LIVESTOCK_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
                <option value="Lainnya">Lainnya (Kustom)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Penempatan Kandang
              </span>
              <select
                value={bCoopId}
                onChange={(e) => setBCoopId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Belum ditetapkan</option>
                {coops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {bCategory === 'Lainnya' && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nama Kategori Kustom
              </span>
              <input
                required
                type="text"
                value={bCustomCat}
                onChange={(e) => setBCustomCat(e.target.value)}
                placeholder="Contoh: Puyuh Petelur"
                className={INPUT_CLASS}
              />
            </label>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Jumlah (ekor)
              </span>
              <input
                required
                type="number"
                min={0}
                value={bCount}
                onChange={(e) => setBCount(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Umur (minggu)
              </span>
              <input
                required
                type="number"
                min={0}
                value={bAgeWeeks}
                onChange={(e) => setBAgeWeeks(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
            <label className="block space-y-1 col-span-2 sm:col-span-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tanggal Masuk
              </span>
              <input
                required
                type="date"
                value={bDate}
                onChange={(e) => setBDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Asal Ternak
              </span>
              <select
                value={bAcqType}
                onChange={(e) => setBAcqType(e.target.value as LivestockAcquisitionType)}
                className={INPUT_CLASS}
              >
                <option value="beli">Pembelian</option>
                <option value="tetas">Penetasan Sendiri</option>
                <option value="lahir">Kelahiran di Kandang</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Status
              </span>
              <select
                value={bStatus}
                onChange={(e) => setBStatus(e.target.value as LivestockStatus)}
                className={INPUT_CLASS}
              >
                <option value="aktif">Aktif</option>
                <option value="karantina">Karantina</option>
                <option value="terjual">Terjual</option>
                <option value="arsip">Arsip (Terkunci)</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Catatan
            </span>
            <textarea
              rows={2}
              value={bNotes}
              onChange={(e) => setBNotes(e.target.value)}
              placeholder="Catatan strain, bobot rata-rata, dll."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
            />
          </label>

          <button
            type="submit"
            disabled={savingBatch}
            className="w-full py-3 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[48px]"
          >
            {savingBatch ? 'Menyimpan...' : 'Simpan Data Ternak'}
          </button>
        </form>
      </ModalSheet>

      {/* Coop Modal */}
      <ModalSheet
        open={coopModalOpen}
        onClose={() => setCoopModalOpen(false)}
        title={editingCoop ? 'Edit Data Kandang' : 'Tambah Kandang / Kolam'}
      >
        <form onSubmit={(e) => void handleSaveCoop(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nama Kandang
              </span>
              <input
                required
                type="text"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="Contoh: Kandang Close House 1"
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Peruntukan Ternak
              </span>
              <input
                required
                type="text"
                value={cCategory}
                onChange={(e) => setCCategory(e.target.value)}
                placeholder="Ayam Petelur"
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kapasitas Maksimal
              </span>
              <input
                required
                type="number"
                min={1}
                value={cCapacity}
                onChange={(e) => setCCapacity(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Jumlah Terisi
              </span>
              <input
                required
                type="number"
                min={0}
                value={cCurrent}
                onChange={(e) => setCCurrent(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kondisi Fisik
              </span>
              <select
                value={cCondition}
                onChange={(e) => setCCondition(e.target.value as CoopCondition)}
                className={INPUT_CLASS}
              >
                <option value="baik">Baik</option>
                <option value="perlu_perbaikan">Perlu Perbaikan</option>
                <option value="rusak">Rusak</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kebersihan
              </span>
              <select
                value={cCleanliness}
                onChange={(e) => setCCleanliness(e.target.value as CoopCleanliness)}
                className={INPUT_CLASS}
              >
                <option value="bersih">Bersih</option>
                <option value="cukup">Cukup</option>
                <option value="perlu_sanitasi">Perlu Sanitasi</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Jadwal Sanitasi
            </span>
            <input
              type="text"
              value={cSanitation}
              onChange={(e) => setCSanitation(e.target.value)}
              placeholder="Contoh: Setiap 3 hari / Minggu pagi"
              className={INPUT_CLASS}
            />
          </label>

          <button
            type="submit"
            disabled={savingCoop}
            className="w-full py-3 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[48px]"
          >
            {savingCoop ? 'Menyimpan...' : 'Simpan Data Kandang'}
          </button>
        </form>
      </ModalSheet>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Konfirmasi Penghapusan"
        message={`Anda yakin ingin menghapus "${deleteTarget?.name ?? ''}"? Tindakan ini akan dicatat dalam log audit dan tidak dapat dibatalkan.`}
        confirmLabel="Ya, Hapus"
        destructive
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
