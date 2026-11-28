import React, { useMemo, useState } from 'react';
import {
  Bot,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFarm } from '../../application/useFarmContext';
import { useTheme } from '../../application/useTheme';
import { formatNumber, formatRupiah, getTodayIso } from '../../domain/formatters';
import { aiClient } from '../../infrastructure/api/aiClient';
import { exportFarmReportExcel, exportFarmReportPdf } from '../../infrastructure/export/reportExporter';
import { farmRepository } from '../../infrastructure/repositories/farmRepository';
import { EmptyState, SectionHeader, SurfaceCard } from '../components/UiPrimitives';

const PIE_COLORS = ['#15803d', '#0d9488', '#0284c7', '#d97706', '#64748b'];

export function AiReportsView({ initialTab }: { initialTab: 'ai' | 'planner' | 'laporan' }) {
  const {
    user,
    profile,
    activeFarm,
    coops,
    batches,
    feeds,
    feedRecords,
    healthRecords,
    productions,
    transactions,
    schedules,
    businessPlans,
    aiMessages,
    financialSummary,
    totalLivestock,
    aiAvailable,
    isOnline,
    refreshProfile,
    setActiveRoute,
  } = useFarm();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [tab, setTab] = useState<'ai' | 'planner' | 'laporan'>(initialTab);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [aiError, setAiError] = useState('');
  const [togglingConsent, setTogglingConsent] = useState(false);
  const [period, setPeriod] = useState<'harian' | 'mingguan' | 'bulanan'>('bulanan');

  const switchTab = (next: 'ai' | 'planner' | 'laporan') => {
    setTab(next);
    setActiveRoute(next);
  };

  const consentGranted = Boolean(profile?.aiConsent);

  const handleToggleConsent = async () => {
    if (!user || !profile) return;
    setTogglingConsent(true);
    try {
      await farmRepository.updateUserProfile(user.uid, { aiConsent: !profile.aiConsent });
      await refreshProfile();
    } finally {
      setTogglingConsent(false);
    }
  };

  const buildFarmSummary = () => ({
    farmName: activeFarm?.name,
    location: activeFarm?.location,
    livestockTypes: activeFarm?.livestockTypes,
    totalActiveLivestock: totalLivestock,
    coopCount: coops.length,
    coops: coops.slice(0, 10).map((c) => ({
      name: c.name,
      capacity: c.capacity,
      currentCount: c.currentCount,
      cleanliness: c.cleanliness,
    })),
    batches: batches.slice(0, 15).map((b) => ({
      name: b.name,
      category: b.customCategory || b.category,
      count: b.count,
      ageWeeks: b.ageWeeks,
      status: b.status,
    })),
    feedInventory: feeds.slice(0, 15).map((f) => ({
      name: f.name,
      stockKg: f.stockKg,
      dailyConsumptionKg: f.dailyConsumptionKg,
      unitPrice: f.unitPrice,
      minThresholdKg: f.minThresholdKg,
    })),
    recentHealth: healthRecords.slice(0, 8).map((h) => ({
      batchName: h.batchName,
      recordType: h.recordType,
      condition: h.condition,
      mortalityCount: h.mortalityCount,
      recordedAt: h.recordedAt,
    })),
    recentProduction: productions.slice(0, 10).map((p) => ({
      productType: p.productType,
      quantity: p.quantity,
      unit: p.unit,
      estimatedValue: p.estimatedValue,
      recordedAt: p.recordedAt,
    })),
    financialSummary: {
      totalCapital: financialSummary.totalCapital,
      totalIncome: financialSummary.totalIncome,
      totalExpense: financialSummary.totalExpense,
      netProfit: financialSummary.netProfit,
      profitMarginPct: Number(financialSummary.profitMarginPct.toFixed(1)),
    },
    pendingSchedulesCount: schedules.filter((s) => s.status === 'pending').length,
  });

  const handleAskAi = async (customPrompt?: string) => {
    const q = (customPrompt ?? question).trim();
    if (!q || !activeFarm || !user || !consentGranted) return;
    setAiError('');
    setAsking(true);
    if (!customPrompt) setQuestion('');

    try {
      await farmRepository.addAiMessage({
        farmId: activeFarm.id,
        farmOwnerId: activeFarm.ownerId,
        userId: user.uid,
        role: 'user',
        message: q,
        dataBasis: [],
        consentGranted: true,
      });

      const res = await aiClient.askAssistant({
        question: q,
        consentGranted: true,
        farmName: activeFarm.name,
        farmSummary: buildFarmSummary(),
        history: aiMessages.slice(-6).map((m) => ({ role: m.role, message: m.message })),
      });

      await farmRepository.addAiMessage({
        farmId: activeFarm.id,
        farmOwnerId: activeFarm.ownerId,
        userId: user.uid,
        role: 'assistant',
        message: res.reply,
        dataBasis: res.dataBasis,
        consentGranted: true,
      });
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Layanan AI Assistant sedang tidak tersedia.'
      );
    } finally {
      setAsking(false);
    }
  };

  // Report Period Filtering
  const { filteredProductions, filteredTransactions, filteredFeedRecords, periodLabel } = useMemo(() => {
    const today = getTodayIso();
    const now = new Date();
    const daysBack = period === 'harian' ? 1 : period === 'mingguan' ? 7 : 30;
    const cutoff = new Date(now);
    cutoff.setDate(now.getDate() - daysBack + 1);
    const cutoffIso = cutoff.toISOString().slice(0, 10);

    const inRange = (d: string) =>
      period === 'harian' ? d.slice(0, 10) === today : d.slice(0, 10) >= cutoffIso;

    return {
      filteredProductions: productions.filter((p) => inRange(p.recordedAt)),
      filteredTransactions: transactions.filter((t) => inRange(t.txDate)),
      filteredFeedRecords: feedRecords.filter((f) => inRange(f.fedAt)),
      periodLabel:
        period === 'harian'
          ? `Harian (${today})`
          : period === 'mingguan'
            ? '7 Hari Terakhir'
            : '30 Hari Terakhir',
    };
  }, [productions, transactions, feedRecords, period]);

  const livestockByCategoryData = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of batches.filter((x) => x.status === 'aktif' || x.status === 'karantina')) {
      const cat = b.customCategory || b.category;
      map.set(cat, (map.get(cat) ?? 0) + b.count);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [batches]);

  const feedChartData = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of filteredFeedRecords) {
      const d = r.fedAt.slice(0, 10);
      map.set(d, (map.get(d) ?? 0) + r.quantityKg);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, kg]) => ({ date, kg }));
  }, [filteredFeedRecords]);

  const financeChartData = useMemo(() => {
    const income = filteredTransactions
      .filter((t) => t.txType === 'pemasukan')
      .reduce((s, t) => s + t.amount, 0);
    const expense = filteredTransactions
      .filter((t) => t.txType === 'pengeluaran')
      .reduce((s, t) => s + t.amount, 0);
    return [
      { label: 'Pemasukan', nilai: income },
      { label: 'Pengeluaran', nilai: expense },
      { label: 'Selisih Bersih', nilai: Math.max(0, income - expense) },
    ];
  }, [filteredTransactions]);

  const latestPlan = businessPlans[0];
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    borderRadius: '12px',
    border: `1px solid ${gridStroke}`,
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    color: isDark ? '#f1f5f9' : '#0f172a',
    fontSize: '12px',
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="AI Assistant, Business Planner & Laporan"
        subtitle="Konsultasi berbasis data nyata peternakan, lihat simulasi bisnis, dan ekspor laporan PDF/Excel."
      />

      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl flex-wrap">
        <button
          type="button"
          onClick={() => switchTab('ai')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap ${
            tab === 'ai'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          AI Assistant
        </button>
        <button
          type="button"
          onClick={() => switchTab('planner')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap ${
            tab === 'planner'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Business Planner
        </button>
        <button
          type="button"
          onClick={() => switchTab('laporan')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap ${
            tab === 'laporan'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          Laporan & Analitik
        </button>
      </div>

      {tab === 'ai' && (
        <div className="space-y-4">
          {/* Consent Control */}
          <SurfaceCard className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Persetujuan Akses Data Peternakan oleh AI
                </div>
                <p className="text-slate-500 dark:text-slate-400">
                  AI hanya membaca ringkasan data peternakan aktif atas izin Anda dan selalu
                  menampilkan dasar rekomendasinya.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={togglingConsent}
              onClick={() => void handleToggleConsent()}
              className={`px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px] shrink-0 transition-colors ${
                consentGranted
                  ? 'bg-emerald-700 dark:bg-emerald-600 text-white hover:bg-emerald-800 dark:hover:bg-emerald-500'
                  : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              {consentGranted ? 'Izin Aktif (Nonaktifkan)' : 'Izinkan Akses Data AI'}
            </button>
          </SurfaceCard>

          {(!aiAvailable || !isOnline) && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
              Layanan AI sedang tidak tersedia atau perangkat sedang offline. Seluruh fitur
              pencatatan, jadwal, keuangan, dan ekspor laporan tetap berfungsi penuh.
            </div>
          )}

          {/* Quick prompts */}
          {consentGranted && (
            <div className="flex flex-wrap gap-2">
              {[
                'Analisis kecukupan stok pakan saya saat ini',
                'Bagaimana performa keuangan peternakan saya?',
                'Buatkan prioritas jadwal perawatan minggu ini',
                'Saran pengembangan bisnis berdasarkan populasi saat ini',
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={asking}
                  onClick={() => void handleAskAi(q)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-emerald-600 dark:hover:border-emerald-500 hover:text-emerald-800 dark:hover:text-emerald-400 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <SurfaceCard className="p-4 sm:p-5 space-y-4">
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {aiMessages.length === 0 ? (
                <div className="py-10 text-center space-y-2 text-slate-500 dark:text-slate-400">
                  <Bot className="w-8 h-8 mx-auto text-emerald-700 dark:text-emerald-400" />
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Mulai diskusi dengan AI Assistant FRAMOVA
                  </p>
                  <p className="text-xs max-w-md mx-auto">
                    Tanyakan kebutuhan pakan, evaluasi biaya, panduan perawatan harian, atau
                    ringkasan laporan peternakan Anda.
                  </p>
                </div>
              ) : (
                aiMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3.5 rounded-2xl text-sm space-y-2 ${
                      m.role === 'user'
                        ? 'bg-emerald-700 dark:bg-emerald-600 text-white ml-8 sm:ml-20'
                        : 'bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 mr-4 sm:mr-12'
                    }`}
                  >
                    <p className="whitespace-pre-line leading-relaxed">{m.message}</p>
                    {m.role === 'assistant' && m.dataBasis.length > 0 && (
                      <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          Dasar Data:{' '}
                        </span>
                        {m.dataBasis.join(' · ')}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {aiError && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                {aiError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAskAi();
              }}
              className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800"
            >
              <input
                type="text"
                disabled={!consentGranted || asking}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={
                  consentGranted
                    ? 'Tulis pertanyaan seputar peternakan Anda...'
                    : 'Aktifkan izin akses data di atas terlebih dahulu...'
                }
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500 min-h-[44px] disabled:bg-slate-100 dark:disabled:bg-slate-800/50"
              />
              <button
                type="submit"
                disabled={!consentGranted || asking || !question.trim()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 disabled:opacity-50 min-h-[44px]"
              >
                {asking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Kirim
              </button>
            </form>
          </SurfaceCard>
        </div>
      )}

      {tab === 'planner' && (
        <div className="space-y-4">
          {!latestPlan ? (
            <EmptyState
              icon={<ClipboardList className="w-6 h-6" />}
              title="Belum ada Business Plan untuk peternakan ini"
              description="Onboarding kini langsung mengarahkan Anda ke Dashboard. Anda tetap dapat memantau ringkasan operasional atau berkonsultasi lewat AI Assistant."
            />
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
                <strong>Catatan Simulasi:</strong> {latestPlan.disclaimer}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { title: '01. Rekomendasi Jenis Ternak', body: latestPlan.recommendedTypes },
                  { title: '02. Estimasi Kebutuhan Modal', body: latestPlan.capitalEstimate },
                  { title: '03. Estimasi Kebutuhan Kandang', body: latestPlan.coopEstimate },
                  { title: '04. Estimasi Kebutuhan Pakan', body: latestPlan.feedEstimate },
                  { title: '05. Estimasi Biaya Operasional', body: latestPlan.operationalCostEstimate },
                  { title: '06. Estimasi Produksi', body: latestPlan.productionEstimate },
                  { title: '07. Proyeksi Pendapatan', body: latestPlan.revenueProjection },
                  { title: '08. Proyeksi Keuntungan', body: latestPlan.profitProjection },
                  { title: '09. Rencana Kegiatan Harian', body: latestPlan.dailyPlan },
                  { title: '10. Risiko & Rekomendasi', body: latestPlan.risksAndRecommendations },
                ].map((item) => (
                  <SurfaceCard key={item.title} className="p-5 space-y-1.5">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                      {item.body}
                    </p>
                  </SurfaceCard>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'laporan' && activeFarm && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl self-start">
              {(
                [
                  { id: 'harian', label: 'Harian' },
                  { id: 'mingguan', label: 'Mingguan' },
                  { id: 'bulanan', label: 'Bulanan' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold min-h-[36px] ${
                    period === p.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  exportFarmReportPdf({
                    farm: activeFarm,
                    periodLabel,
                    financial: financialSummary,
                    batches,
                    coops,
                    feeds,
                    productions: filteredProductions,
                    healthRecords,
                    transactions: filteredTransactions,
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-xs sm:text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[44px]"
              >
                <FileText className="w-4 h-4" />
                Export PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  exportFarmReportExcel({
                    farm: activeFarm,
                    periodLabel,
                    financial: financialSummary,
                    batches,
                    coops,
                    feeds,
                    productions: filteredProductions,
                    healthRecords,
                    transactions: filteredTransactions,
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                Export Excel (.xlsx)
              </button>
            </div>
          </div>

          {/* 4 Analytics Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <SurfaceCard className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Grafik Keuangan ({periodLabel})
              </h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={financeChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickColor }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: tickColor }}
                      tickFormatter={(v) => `${Math.round(Number(v) / 1000)}rb`}
                    />
                    <Tooltip
                      formatter={(v) => formatRupiah(Number(v ?? 0))}
                      contentStyle={tooltipStyle}
                    />
                    <Bar
                      dataKey="nilai"
                      fill={isDark ? '#34d399' : '#15803d'}
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SurfaceCard>

            <SurfaceCard className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Distribusi Populasi Ternak Aktif
              </h3>
              {livestockByCategoryData.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                  Belum ada data populasi aktif
                </div>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={livestockByCategoryData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={76}
                        label={({ name, value }) => `${name}: ${value}`}
                      >
                        {livestockByCategoryData.map((entry, idx) => (
                          <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SurfaceCard>

            <SurfaceCard className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Grafik Konsumsi Pakan ({periodLabel})
              </h3>
              {feedChartData.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                  Belum ada catatan pemberian pakan pada periode ini
                </div>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={feedChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: tickColor }} />
                      <YAxis tick={{ fontSize: 11, fill: tickColor }} />
                      <Tooltip
                        formatter={(v) => `${formatNumber(Number(v ?? 0))} kg`}
                        contentStyle={tooltipStyle}
                      />
                      <Bar
                        dataKey="kg"
                        name="Konsumsi (kg)"
                        fill={isDark ? '#2dd4bf' : '#0d9488'}
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SurfaceCard>

            <SurfaceCard className="p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Download className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                Ringkasan Operasional Periode
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Total Catatan Produksi</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {filteredProductions.length} entri
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Total Transaksi</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {filteredTransactions.length} entri
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Total Konsumsi Pakan</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {formatNumber(
                      filteredFeedRecords.reduce((s, r) => s + r.quantityKg, 0)
                    )}{' '}
                    kg
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    Total Kandang & Populasi
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {coops.length} kandang · {formatNumber(totalLivestock, 0)} ekor
                  </span>
                </div>
              </div>
            </SurfaceCard>
          </div>
        </div>
      )}
    </div>
  );
}
