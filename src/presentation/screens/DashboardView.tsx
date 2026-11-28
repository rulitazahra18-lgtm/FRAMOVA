import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bot,
  CalendarCheck2,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Egg,
  HeartPulse,
  Home,
  Package,
  Plus,
  Warehouse,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppRoute, useFarm } from '../../application/useFarmContext';
import { useTheme } from '../../application/useTheme';
import { formatNumber, formatRupiah, getTodayIso } from '../../domain/formatters';
import { farmRepository } from '../../infrastructure/repositories/farmRepository';
import { SurfaceCard } from '../components/UiPrimitives';

export function DashboardView() {
  const {
    user,
    activeFarm,
    coops,
    batches,
    productions,
    transactions,
    schedules,
    backendAlerts,
    financialSummary,
    totalLivestock,
    todayProductionTotal,
    todayProductionUnit,
    activeHealthAlertsCount,
    setActiveRoute,
  } = useFarm();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [completingId, setCompletingId] = useState<string | null>(null);
  const todayIso = getTodayIso();

  const todaySchedules = useMemo(
    () => schedules.filter((s) => s.status === 'pending' && s.dueDate <= todayIso).slice(0, 5),
    [schedules, todayIso]
  );

  // 7-day deterministic trend series for chart
  const chartData = useMemo(() => {
    const days: Array<{ date: string; label: string; pemasukan: number; pengeluaran: number }> = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(d);
      const dayTx = transactions.filter((t) => t.txDate.slice(0, 10) === iso);
      const pemasukan = dayTx
        .filter((t) => t.txType === 'pemasukan')
        .reduce((s, t) => s + t.amount, 0);
      const pengeluaran = dayTx
        .filter((t) => t.txType === 'pengeluaran')
        .reduce((s, t) => s + t.amount, 0);
      days.push({ date: iso, label, pemasukan, pengeluaran });
    }
    return days;
  }, [transactions]);

  const handleCompleteTask = async (scheduleId: string) => {
    if (!activeFarm || !user) return;
    const target = schedules.find((s) => s.id === scheduleId);
    if (!target) return;
    setCompletingId(scheduleId);
    try {
      await farmRepository.completeSchedule(
        activeFarm.id,
        activeFarm.ownerId,
        user.uid,
        target,
        'completed'
      );
    } finally {
      setCompletingId(null);
    }
  };

  const quickModules: Array<{
    route: AppRoute;
    label: string;
    desc: string;
    icon: React.ReactNode;
  }> = [
    {
      route: 'kandang',
      label: 'Kandang',
      desc: `${coops.length} unit tercatat`,
      icon: <Warehouse className="w-5 h-5" />,
    },
    {
      route: 'pakan',
      label: 'Pakan',
      desc: 'Stok & konsumsi',
      icon: <Package className="w-5 h-5" />,
    },
    {
      route: 'kesehatan',
      label: 'Kesehatan',
      desc: 'Vaksin & obat',
      icon: <HeartPulse className="w-5 h-5" />,
    },
    {
      route: 'produksi',
      label: 'Produksi',
      desc: `${productions.length} catatan panen`,
      icon: <Egg className="w-5 h-5" />,
    },
    {
      route: 'laporan',
      label: 'Laporan',
      desc: 'Analitik & Ekspor',
      icon: <BarChart3 className="w-5 h-5" />,
    },
    {
      route: 'ai',
      label: 'AI Assistant',
      desc: 'Konsultasi data',
      icon: <Bot className="w-5 h-5" />,
    },
    {
      route: 'planner',
      label: 'Business Planner',
      desc: 'Simulasi bisnis',
      icon: <ClipboardList className="w-5 h-5" />,
    },
  ];

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#64748b';
  const incomeStroke = isDark ? '#34d399' : '#15803d';
  const expenseStroke = isDark ? '#f87171' : '#dc2626';

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{activeFarm?.location || 'Indonesia'}</span>
            <span aria-hidden="true">·</span>
            <span>{activeFarm?.livestockTypes.join(', ') || 'Peternakan Terpadu'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1 tracking-tight">
            {activeFarm?.name || 'Dashboard Peternakan'}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveRoute('produksi')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 transition-colors min-h-[44px] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Catat Produksi
          </button>
          <button
            type="button"
            onClick={() => setActiveRoute('keuangan')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px] whitespace-nowrap"
          >
            <DollarSign className="w-4 h-4" />
            Transaksi
          </button>
        </div>
      </div>

      {/* 4-Column Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SurfaceCard className="p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Ternak</span>
            <Home className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
            {formatNumber(totalLivestock, 0)}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {batches.filter((b) => b.status === 'aktif').length} kelompok aktif
          </p>
        </SurfaceCard>

        <SurfaceCard className="p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Jumlah Kandang</span>
            <Warehouse className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
            {coops.length}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {coops.filter((c) => c.cleanliness === 'perlu_sanitasi').length} perlu sanitasi
          </p>
        </SurfaceCard>

        <SurfaceCard className="p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Produksi Hari Ini</span>
            <Egg className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
            {formatNumber(todayProductionTotal)}{' '}
            <span className="text-sm font-sans font-medium text-slate-500 dark:text-slate-400">
              {todayProductionUnit}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pendapatan hari ini {formatRupiah(financialSummary.todayIncome)}
          </p>
        </SurfaceCard>

        <SurfaceCard className="p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Estimasi Laba Bersih</span>
            <Activity className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div
            className={`text-xl sm:text-2xl font-bold font-mono tabular-nums truncate ${
              financialSummary.netProfit >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-700 dark:text-red-400'
            }`}
          >
            {formatRupiah(financialSummary.netProfit)}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Keluar hari ini {formatRupiah(financialSummary.todayExpense)}
          </p>
        </SurfaceCard>
      </div>

      {/* Main Split: Trend Chart + Health/Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SurfaceCard className="lg:col-span-7 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Arus Kas 7 Hari Terakhir
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Perbandingan pemasukan dan pengeluaran harian
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveRoute('laporan')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              Lihat Analitik
            </button>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={incomeStroke} stopOpacity={0.24} />
                    <stop offset="95%" stopColor={incomeStroke} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: tickColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: tickColor }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}rb`}
                />
                <Tooltip
                  formatter={(value) => formatRupiah(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: '12px',
                    border: `1px solid ${gridStroke}`,
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    color: isDark ? '#f1f5f9' : '#0f172a',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="pemasukan"
                  name="Pemasukan"
                  stroke={incomeStroke}
                  strokeWidth={2}
                  fill="url(#incomeGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="pengeluaran"
                  name="Pengeluaran"
                  stroke={expenseStroke}
                  strokeWidth={1.8}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </SurfaceCard>

        <SurfaceCard className="lg:col-span-5 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Status Kesehatan & Pengingat
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kondisi ternak:{' '}
                <strong
                  className={
                    activeHealthAlertsCount > 0
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }
                >
                  {activeHealthAlertsCount > 0
                    ? `${activeHealthAlertsCount} perhatian khusus`
                    : 'Stabil / Sehat'}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveRoute('kesehatan')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              Cek Kesehatan
            </button>
          </div>

          <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {backendAlerts.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                Semua stok pakan, kebersihan kandang, dan jadwal dalam kondisi aman.
              </div>
            ) : (
              backendAlerts.slice(0, 6).map((alert) => (
                <div
                  key={alert.id}
                  className={`p-3 rounded-xl border text-xs space-y-0.5 ${
                    alert.severity === 'critical'
                      ? 'bg-red-50/70 dark:bg-red-950/50 border-red-200 dark:border-red-800/70 text-red-900 dark:text-red-200'
                      : alert.severity === 'warning'
                        ? 'bg-amber-50/70 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{alert.title}</span>
                  </div>
                  <p className="opacity-85 pl-5">{alert.message}</p>
                </div>
              ))
            )}
          </div>
        </SurfaceCard>
      </div>

      {/* Today's Schedule + Quick Access Modules */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SurfaceCard className="lg:col-span-5 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarCheck2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Jadwal Aktivitas Hari Ini
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveRoute('jadwal')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              Semua Jadwal
            </button>
          </div>

          {todaySchedules.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              Tidak ada jadwal tertunda hari ini. Tambahkan jadwal baru agar operasional tetap disiplin.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {todaySchedules.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {item.dueDate} · {item.dueTime}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={completingId === item.id}
                    onClick={() => void handleCompleteTask(item.id)}
                    className="px-3 py-1.5 rounded-lg border border-emerald-700 dark:border-emerald-500 text-emerald-700 dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/60 min-h-[36px] shrink-0"
                  >
                    {completingId === item.id ? '...' : 'Selesai'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Menu Operasional & Analitik
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {quickModules.map((mod) => (
              <button
                key={mod.route}
                type="button"
                onClick={() => setActiveRoute(mod.route)}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-emerald-600 dark:hover:border-emerald-500 transition-colors flex flex-col justify-between gap-3 min-h-[104px]"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  {mod.icon}
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {mod.label}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {mod.desc}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
