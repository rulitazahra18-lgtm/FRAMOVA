import React from 'react';
import {
  BarChart3,
  Bot,
  Calendar,
  ClipboardList,
  DollarSign,
  Egg,
  HeartPulse,
  Home,
  LayoutGrid,
  Package,
  Sprout,
  User,
  Warehouse,
  WifiOff,
} from 'lucide-react';
import { AppRoute, useFarm } from '../../application/useFarmContext';
import { ThemeToggle } from './UiPrimitives';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { activeRoute, setActiveRoute, farms, activeFarm, setActiveFarmId, isOnline } = useFarm();

  const bottomNav: Array<{ id: AppRoute; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <LayoutGrid className="w-5 h-5" /> },
    { id: 'ternak', label: 'Ternak', icon: <Home className="w-5 h-5" /> },
    { id: 'jadwal', label: 'Jadwal', icon: <Calendar className="w-5 h-5" /> },
    { id: 'keuangan', label: 'Keuangan', icon: <DollarSign className="w-5 h-5" /> },
    { id: 'profil', label: 'Profil', icon: <User className="w-5 h-5" /> },
  ];

  const desktopLinks: Array<{ id: AppRoute; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Dashboard', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'ternak', label: 'Ternak', icon: <Home className="w-4 h-4" /> },
    { id: 'kandang', label: 'Kandang', icon: <Warehouse className="w-4 h-4" /> },
    { id: 'pakan', label: 'Pakan', icon: <Package className="w-4 h-4" /> },
    { id: 'kesehatan', label: 'Kesehatan', icon: <HeartPulse className="w-4 h-4" /> },
    { id: 'produksi', label: 'Produksi', icon: <Egg className="w-4 h-4" /> },
    { id: 'keuangan', label: 'Keuangan', icon: <DollarSign className="w-4 h-4" /> },
    { id: 'jadwal', label: 'Jadwal', icon: <Calendar className="w-4 h-4" /> },
    { id: 'ai', label: 'AI Assistant', icon: <Bot className="w-4 h-4" /> },
    { id: 'planner', label: 'Business Planner', icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'laporan', label: 'Laporan', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'profil', label: 'Profil & Tim', icon: <User className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col lg:flex-row transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30 transition-colors">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800">
          <div className="w-8 h-8 rounded-lg bg-emerald-700 dark:bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Sprout className="w-4 h-4" />
          </div>
          <span className="font-bold text-slate-900 dark:text-slate-100 font-display tracking-tight whitespace-nowrap">
            FRAMOVA
          </span>
        </div>

        {farms.length > 0 && (
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Peternakan Aktif
              </span>
              <select
                value={activeFarm?.id ?? ''}
                onChange={(e) => void setActiveFarmId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 min-h-[38px]"
              >
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {desktopLinks.map((item) => {
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveRoute(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[42px] whitespace-nowrap ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span
                  className={
                    active
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1 block">
            Tampilan Aplikasi
          </span>
          <ThemeToggle variant="segmented" />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Mobile Top Bar (<= 52px) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-700 dark:bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Sprout className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate font-display">
              {activeFarm?.name || 'FRAMOVA'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle variant="icon" />
            <button
              type="button"
              onClick={() => setActiveRoute('ai')}
              className="px-3 py-1.5 rounded-lg bg-emerald-700 dark:bg-emerald-600 text-white text-xs font-semibold whitespace-nowrap shrink-0 min-h-[36px] inline-flex items-center gap-1.5"
            >
              <Bot className="w-3.5 h-3.5" />
              AI
            </button>
          </div>
        </header>

        {!isOnline && (
          <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            Koneksi internet sedang tidak stabil. Perubahan lokal akan disinkronkan saat koneksi pulih.
          </div>
        )}

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Navigasi utama mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-5 h-[60px] items-center">
          {bottomNav.map((item) => {
            const active =
              activeRoute === item.id ||
              (item.id === 'ternak' && activeRoute === 'kandang') ||
              (item.id === 'keuangan' && activeRoute === 'produksi');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveRoute(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors ${
                  active
                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.icon}
                <span className="text-[10px] tracking-tight whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
