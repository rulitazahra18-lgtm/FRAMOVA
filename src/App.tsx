/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Sprout } from 'lucide-react';
import { FarmProvider, useFarm } from './application/useFarmContext';
import { ThemeProvider } from './application/useTheme';
import { ErrorBoundary } from './presentation/components/ErrorBoundary';
import { AppShell } from './presentation/components/AppShell';
import { AuthOnboardingFlow } from './presentation/screens/AuthOnboardingFlow';
import { DashboardView } from './presentation/screens/DashboardView';
import { LivestockCoopsView } from './presentation/screens/LivestockCoopsView';
import { FeedHealthView } from './presentation/screens/FeedHealthView';
import { ProductionFinanceView } from './presentation/screens/ProductionFinanceView';
import { ScheduleView } from './presentation/screens/ScheduleView';
import { AiReportsView } from './presentation/screens/AiReportsView';
import { ProfileFarmView } from './presentation/screens/ProfileFarmView';

function FramovaRouter() {
  const { authReady, user, profile, farms, activeRoute } = useFarm();

  // Splash Screen while Firebase Auth & Profile initialize
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center gap-3 p-6">
        <div className="w-12 h-12 rounded-2xl bg-emerald-700 dark:bg-emerald-600 text-white flex items-center justify-center">
          <Sprout className="w-6 h-6" />
        </div>
        <div className="text-lg font-bold text-slate-900 dark:text-slate-100 font-display">
          FRAMOVA
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Memuat ruang kerja peternakan Anda...
        </p>
      </div>
    );
  }

  if (!user || !profile?.onboardingCompleted || farms.length === 0) {
    return <AuthOnboardingFlow />;
  }

  return (
    <AppShell>
      {activeRoute === 'home' && <DashboardView />}
      {(activeRoute === 'ternak' || activeRoute === 'kandang') && (
        <LivestockCoopsView key={activeRoute} initialTab={activeRoute} />
      )}
      {(activeRoute === 'pakan' || activeRoute === 'kesehatan') && (
        <FeedHealthView key={activeRoute} initialTab={activeRoute} />
      )}
      {(activeRoute === 'produksi' || activeRoute === 'keuangan') && (
        <ProductionFinanceView key={activeRoute} initialTab={activeRoute} />
      )}
      {activeRoute === 'jadwal' && <ScheduleView />}
      {(activeRoute === 'ai' || activeRoute === 'planner' || activeRoute === 'laporan') && (
        <AiReportsView key={activeRoute} initialTab={activeRoute} />
      )}
      {activeRoute === 'profil' && <ProfileFarmView />}
    </AppShell>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ErrorBoundary>
        <FarmProvider>
          <FramovaRouter />
        </FarmProvider>
      </ErrorBoundary>
    </ThemeProvider>
  );
}
