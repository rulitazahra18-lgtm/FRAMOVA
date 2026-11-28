import React, { useMemo, useState } from 'react';
import { DollarSign, Egg, Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFarm } from '../../application/useFarmContext';
import { useTheme } from '../../application/useTheme';
import { ProductionType, TransactionCategory, TransactionType } from '../../domain/types';
import {
  formatNumber,
  formatRupiah,
  getTodayIso,
  PRODUCTION_TYPE_LABELS,
  TRANSACTION_CATEGORY_LABELS,
} from '../../domain/formatters';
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

export function ProductionFinanceView({ initialTab }: { initialTab: 'produksi' | 'keuangan' }) {
  const { user, activeFarm, batches, productions, transactions, financialSummary, setActiveRoute } =
    useFarm();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [tab, setTab] = useState<'produksi' | 'keuangan'>(initialTab);

  // Production modal
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [pBatchId, setPBatchId] = useState('');
  const [pBatchName, setPBatchName] = useState('');
  const [pType, setPType] = useState<ProductionType>('telur');
  const [pQty, setPQty] = useState(10);
  const [pUnit, setPUnit] = useState('kg');
  const [pGrade, setPGrade] = useState('Grade A');
  const [pValue, setPValue] = useState(260000);
  const [pDate, setPDate] = useState(getTodayIso());
  const [pAutoIncome, setPAutoIncome] = useState(true);
  const [savingProd, setSavingProd] = useState(false);

  // Transaction modal
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txType, setTxType] = useState<TransactionType>('pengeluaran');
  const [txCat, setTxCat] = useState<TransactionCategory>('pakan');
  const [txAmount, setTxAmount] = useState(100000);
  const [txDesc, setTxDesc] = useState('');
  const [txDate, setTxDate] = useState(getTodayIso());
  const [savingTx, setSavingTx] = useState(false);

  const [deleteTx, setDeleteTx] = useState<{ id: string; desc: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const switchTab = (next: 'produksi' | 'keuangan') => {
    setTab(next);
    setActiveRoute(next);
  };

  const openProdModal = () => {
    const first = batches[0];
    setPBatchId(first?.id ?? '');
    setPBatchName(first?.name ?? 'Produksi Umum');
    setPType('telur');
    setPQty(10);
    setPUnit('kg');
    setPGrade('Grade A');
    setPValue(260000);
    setPDate(getTodayIso());
    setPAutoIncome(true);
    setProdModalOpen(true);
  };

  const handleSaveProd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm || !user) return;
    const selectedBatch = batches.find((b) => b.id === pBatchId);
    setSavingProd(true);
    try {
      await farmRepository.addProductionRecord({
        farmId: activeFarm.id,
        farmOwnerId: activeFarm.ownerId,
        userId: user.uid,
        recordAsIncome: pAutoIncome,
        data: {
          batchId: pBatchId,
          batchName: selectedBatch?.name ?? (pBatchName.trim() || 'Produksi Umum'),
          productType: pType,
          quantity: pQty,
          unit: pUnit,
          qualityGrade: pGrade,
          estimatedValue: pValue,
          recordedAt: pDate,
        },
      });
      setProdModalOpen(false);
    } finally {
      setSavingProd(false);
    }
  };

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm || !user || !txDesc.trim()) return;
    setSavingTx(true);
    try {
      await farmRepository.addTransaction({
        farmId: activeFarm.id,
        farmOwnerId: activeFarm.ownerId,
        userId: user.uid,
        data: {
          txType,
          category: txCat,
          amount: txAmount,
          description: txDesc,
          txDate,
        },
      });
      setTxModalOpen(false);
      setTxDesc('');
    } finally {
      setSavingTx(false);
    }
  };

  const handleDeleteTx = async () => {
    if (!activeFarm || !user || !deleteTx) return;
    setDeleting(true);
    try {
      await farmRepository.deleteTransaction(
        activeFarm.id,
        activeFarm.ownerId,
        user.uid,
        deleteTx.id,
        deleteTx.desc
      );
      setDeleteTx(null);
    } finally {
      setDeleting(false);
    }
  };

  const productionChartData = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of productions) {
      const key = p.recordedAt.slice(0, 10);
      map.set(key, (map.get(key) ?? 0) + p.quantity);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-10)
      .map(([date, qty]) => ({ date, qty }));
  }, [productions]);

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#64748b';
  const barColor = isDark ? '#34d399' : '#15803d';

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Produksi & Keuangan Peternakan"
        subtitle="Pantau hasil panen harian dan kelola modal, pemasukan, pengeluaran, serta laba-rugi yang akurat."
        action={
          tab === 'produksi' ? (
            <button
              type="button"
              onClick={openProdModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[44px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Catat Produksi
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setTxDate(getTodayIso());
                setTxModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[44px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Transaksi
            </button>
          )
        }
      />

      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
        <button
          type="button"
          onClick={() => switchTab('keuangan')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap ${
            tab === 'keuangan'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Keuangan & Laba Rugi ({transactions.length})
        </button>
        <button
          type="button"
          onClick={() => switchTab('produksi')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap ${
            tab === 'produksi'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Hasil Produksi ({productions.length})
        </button>
      </div>

      {tab === 'keuangan' ? (
        <div className="space-y-5">
          {/* Financial Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <SurfaceCard className="p-4 space-y-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">Total Modal</span>
              <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                {formatRupiah(financialSummary.totalCapital)}
              </div>
            </SurfaceCard>
            <SurfaceCard className="p-4 space-y-1">
              <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                Total Pemasukan
              </span>
              <div className="text-lg sm:text-xl font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                {formatRupiah(financialSummary.totalIncome)}
              </div>
            </SurfaceCard>
            <SurfaceCard className="p-4 space-y-1">
              <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <TrendingDown className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                Total Pengeluaran
              </span>
              <div className="text-lg sm:text-xl font-bold text-red-700 dark:text-red-400 font-mono tabular-nums">
                {formatRupiah(financialSummary.totalExpense)}
              </div>
            </SurfaceCard>
            <SurfaceCard className="p-4 space-y-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">Laba / Rugi Bersih</span>
              <div
                className={`text-lg sm:text-xl font-bold font-mono tabular-nums ${
                  financialSummary.netProfit >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {formatRupiah(financialSummary.netProfit)}
              </div>
              <span className="text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                Margin {financialSummary.profitMarginPct.toFixed(1)}%
              </span>
            </SurfaceCard>
          </div>

          {transactions.length === 0 ? (
            <EmptyState
              icon={<DollarSign className="w-6 h-6" />}
              title="Belum ada transaksi keuangan"
              description="Catat modal awal, pembelian pakan, obat, tenaga kerja, atau penjualan hasil ternak."
              actionLabel="Tambah Transaksi Pertama"
              onAction={() => setTxModalOpen(true)}
            />
          ) : (
            <SurfaceCard className="p-5 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-semibold">Tanggal</th>
                    <th className="py-2.5 pr-4 font-semibold">Tipe</th>
                    <th className="py-2.5 pr-4 font-semibold">Kategori</th>
                    <th className="py-2.5 pr-4 font-semibold">Keterangan</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Nominal</th>
                    <th className="py-2.5 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {transactions.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                      <td className="py-2.5 pr-4 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {t.txDate}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <StatusText
                          tone={
                            t.txType === 'pemasukan'
                              ? 'green'
                              : t.txType === 'pengeluaran'
                                ? 'red'
                                : 'slate'
                          }
                          label={t.txType.toUpperCase()}
                        />
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {TRANSACTION_CATEGORY_LABELS[t.category] ?? t.category}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-900 dark:text-slate-100 max-w-xs truncate">
                        {t.description}
                      </td>
                      <td
                        className={`py-2.5 pr-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          t.txType === 'pemasukan'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : t.txType === 'pengeluaran'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {t.txType === 'pengeluaran' ? '-' : '+'}
                        {formatRupiah(t.amount)}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setDeleteTx({ id: t.id, desc: t.description })}
                          aria-label={`Hapus ${t.description}`}
                          className="p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-700 dark:hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </SurfaceCard>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {productionChartData.length > 0 && (
            <SurfaceCard className="p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Grafik Produksi Harian
              </h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={productionChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: tickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: tickColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: `1px solid ${gridStroke}`,
                        backgroundColor: isDark ? '#0f172a' : '#ffffff',
                        color: isDark ? '#f1f5f9' : '#0f172a',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="qty"
                      name="Jumlah Produksi"
                      fill={barColor}
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SurfaceCard>
          )}

          {productions.length === 0 ? (
            <EmptyState
              icon={<Egg className="w-6 h-6" />}
              title="Belum ada catatan produksi"
              description="Catat panen telur, susu, daging, atau hasil panen lainnya setiap hari."
              actionLabel="Catat Produksi Pertama"
              onAction={openProdModal}
            />
          ) : (
            <SurfaceCard className="p-5 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-semibold">Tanggal</th>
                    <th className="py-2.5 pr-4 font-semibold">Jenis</th>
                    <th className="py-2.5 pr-4 font-semibold">Kelompok</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Kuantitas</th>
                    <th className="py-2.5 font-semibold text-right">Estimasi Nilai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {productions.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                      <td className="py-2.5 pr-4 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                        {p.recordedAt}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                        {PRODUCTION_TYPE_LABELS[p.productType] ?? p.productType}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">
                        {p.batchName}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {formatNumber(p.quantity)} {p.unit}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                        {formatRupiah(p.estimatedValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </SurfaceCard>
          )}
        </div>
      )}

      {/* Production Modal */}
      <ModalSheet
        open={prodModalOpen}
        onClose={() => setProdModalOpen(false)}
        title="Catat Produksi / Hasil Panen"
      >
        <form onSubmit={(e) => void handleSaveProd(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kelompok Ternak
              </span>
              {batches.length > 0 ? (
                <select
                  value={pBatchId}
                  onChange={(e) => setPBatchId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  type="text"
                  value={pBatchName}
                  onChange={(e) => setPBatchName(e.target.value)}
                  className={INPUT_CLASS}
                />
              )}
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Jenis Produksi
              </span>
              <select
                value={pType}
                onChange={(e) => setPType(e.target.value as ProductionType)}
                className={INPUT_CLASS}
              >
                <option value="telur">Telur</option>
                <option value="susu">Susu</option>
                <option value="daging">Daging</option>
                <option value="panen">Panen Lainnya</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Jumlah
              </span>
              <input
                required
                type="number"
                step="0.1"
                min={0.1}
                value={pQty}
                onChange={(e) => setPQty(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Satuan
              </span>
              <input
                required
                type="text"
                value={pUnit}
                onChange={(e) => setPUnit(e.target.value)}
                placeholder="kg / butir / liter"
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kualitas
              </span>
              <input
                type="text"
                value={pGrade}
                onChange={(e) => setPGrade(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nilai Penjualan (Rp)
              </span>
              <input
                required
                type="number"
                min={0}
                value={pValue}
                onChange={(e) => setPValue(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tanggal
              </span>
              <input
                required
                type="date"
                value={pDate}
                onChange={(e) => setPDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={pAutoIncome}
              onChange={(e) => setPAutoIncome(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-emerald-700"
            />
            Catat otomatis sebagai pemasukan penjualan di modul Keuangan
          </label>

          <button
            type="submit"
            disabled={savingProd}
            className="w-full py-3 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[48px]"
          >
            {savingProd ? 'Menyimpan...' : 'Simpan Produksi'}
          </button>
        </form>
      </ModalSheet>

      {/* Transaction Modal */}
      <ModalSheet
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        title="Tambah Transaksi Keuangan"
      >
        <form onSubmit={(e) => void handleSaveTx(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tipe Transaksi
              </span>
              <select
                value={txType}
                onChange={(e) => {
                  const next = e.target.value as TransactionType;
                  setTxType(next);
                  if (next === 'modal') setTxCat('modal');
                  else if (next === 'pemasukan') setTxCat('penjualan');
                  else setTxCat('pakan');
                }}
                className={INPUT_CLASS}
              >
                <option value="pemasukan">Pemasukan</option>
                <option value="pengeluaran">Pengeluaran</option>
                <option value="modal">Modal</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kategori
              </span>
              <select
                value={txCat}
                onChange={(e) => setTxCat(e.target.value as TransactionCategory)}
                className={INPUT_CLASS}
              >
                {Object.entries(TRANSACTION_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nominal (Rp)
              </span>
              <input
                required
                type="number"
                min={1}
                value={txAmount}
                onChange={(e) => setTxAmount(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tanggal
              </span>
              <input
                required
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Keterangan
            </span>
            <input
              required
              type="text"
              value={txDesc}
              onChange={(e) => setTxDesc(e.target.value)}
              placeholder="Contoh: Pembelian 5 karung pakan layer"
              className={INPUT_CLASS}
            />
          </label>

          <button
            type="submit"
            disabled={savingTx}
            className="w-full py-3 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[48px]"
          >
            {savingTx ? 'Menyimpan...' : 'Simpan Transaksi'}
          </button>
        </form>
      </ModalSheet>

      <ConfirmModal
        open={Boolean(deleteTx)}
        title="Hapus Transaksi"
        message={`Hapus transaksi "${deleteTx?.desc ?? ''}"? Perhitungan laba-rugi akan diperbarui otomatis.`}
        confirmLabel="Ya, Hapus"
        destructive
        loading={deleting}
        onCancel={() => setDeleteTx(null)}
        onConfirm={() => void handleDeleteTx()}
      />
    </div>
  );
}
