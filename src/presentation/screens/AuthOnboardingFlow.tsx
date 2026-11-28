import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Leaf,
  Loader2,
  LogOut,
  Plus,
  ShieldCheck,
  Sprout,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  ExperienceLevel,
  OnboardingPayload,
  PlanningBasis,
  TeamPreference,
} from '../../domain/types';
import { formatRupiah, LIVESTOCK_PRESETS } from '../../domain/formatters';
import { useFarm } from '../../application/useFarmContext';
import { farmRepository } from '../../infrastructure/repositories/farmRepository';
import { ThemeToggle } from '../components/UiPrimitives';

const TARGET_OPTIONS = [
  'Memulai peternakan',
  'Meningkatkan produksi',
  'Mengurangi biaya',
  'Meningkatkan keuntungan',
  'Memperluas peternakan',
  'Mengelola peternakan yang sudah berjalan',
];

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500 min-h-[44px]';

export function AuthOnboardingFlow() {
  const { user, profile, signInWithGoogle, logout, refreshProfile } = useFarm();

  const [step, setStep] = useState<'welcome' | 'form'>('welcome');
  const [formStep, setFormStep] = useState<number>(1);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [planningBasis, setPlanningBasis] = useState<PlanningBasis>('modal');
  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [farmName, setFarmName] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('pemula');

  const [selectedTypes, setSelectedTypes] = useState<string[]>(['Ayam Petelur']);
  const [customTypes, setCustomTypes] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState('');

  const [hasLand, setHasLand] = useState(true);
  const [hasCoop, setHasCoop] = useState(true);
  const [hasLivestock, setHasLivestock] = useState(false);
  const [initialAnimalCount, setInitialAnimalCount] = useState(100);
  const [initialCoopCount, setInitialCoopCount] = useState(1);
  const [landAreaSqm, setLandAreaSqm] = useState(250);
  const [managementSystem, setManagementSystem] = useState('Intensif Kandang Tertutup');

  const [initialCapital, setInitialCapital] = useState(15000000);
  const [feedBudget, setFeedBudget] = useState(4000000);
  const [healthBudget, setHealthBudget] = useState(500000);
  const [operationalBudget, setOperationalBudget] = useState(1200000);
  const [expansionBudget, setExpansionBudget] = useState(3000000);

  const [targetMonthlyProfit, setTargetMonthlyProfit] = useState(5000000);
  const [targetGoalNote, setTargetGoalNote] = useState('');
  const [targets, setTargets] = useState<string[]>(['Mengelola peternakan yang sudah berjalan']);
  const [teamPreference, setTeamPreference] = useState<TeamPreference>('mandiri');

  const [savingFarm, setSavingFarm] = useState(false);

  const handleLogin = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInWithGoogle();
      setStep('form');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Gagal masuk dengan Google. Silakan coba lagi.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const toggleType = (id: string) => {
    setSelectedTypes((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const addCustomType = () => {
    const clean = customInput.trim();
    if (!clean || customTypes.includes(clean) || customTypes.length >= 8) return;
    setCustomTypes((prev) => [...prev, clean]);
    setCustomInput('');
  };

  const toggleTarget = (label: string) => {
    setTargets((prev) =>
      prev.includes(label) ? prev.filter((t) => t !== label) : [...prev, label]
    );
  };

  const buildPayload = (): OnboardingPayload => ({
    displayName: displayName.trim() || user?.displayName || 'Peternak',
    phone: phone.trim(),
    location: location.trim() || 'Indonesia',
    farmName: farmName.trim() || `Peternakan ${displayName.trim() || 'Saya'}`,
    experienceLevel,
    planningBasis,
    livestockTypes: selectedTypes,
    customLivestockTypes: customTypes,
    hasLand,
    hasCoop,
    hasLivestock,
    initialAnimalCount: Math.max(0, Number(initialAnimalCount) || 0),
    initialCoopCount: Math.max(0, Number(initialCoopCount) || 0),
    landAreaSqm: Math.max(0, Number(landAreaSqm) || 0),
    managementSystem: managementSystem.trim() || 'Intensif',
    initialCapital: Math.max(0, Number(initialCapital) || 0),
    feedBudget: Math.max(0, Number(feedBudget) || 0),
    healthBudget: Math.max(0, Number(healthBudget) || 0),
    operationalBudget: Math.max(0, Number(operationalBudget) || 0),
    expansionBudget: Math.max(0, Number(expansionBudget) || 0),
    targetMonthlyProfit: Math.max(0, Number(targetMonthlyProfit) || 0),
    targetGoalNote: targetGoalNote.trim().slice(0, 200),
    targets: targets.length > 0 ? targets : ['Mengelola peternakan yang sudah berjalan'],
    teamPreference,
  });

  const handleCompleteOnboarding = async () => {
    if (!user) return;
    setAuthError('');
    setSavingFarm(true);
    try {
      const payload = buildPayload();
      await farmRepository.completeOnboardingAndCreateFarm({
        uid: user.uid,
        email: user.email ?? '',
        payload,
      });
      await refreshProfile();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menyimpan data peternakan.');
    } finally {
      setSavingFarm(false);
    }
  };

  // Welcome Screen (ONB-01) when unauthenticated or on initial landing
  if (!user || (step === 'welcome' && !profile?.onboardingCompleted)) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col transition-colors duration-200">
        <header className="max-w-6xl w-full mx-auto px-6 py-5 flex items-center justify-between gap-4 sm:gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white flex items-center justify-center">
              <Sprout className="w-5 h-5" />
            </div>
            <span className="text-lg font-bold text-slate-900 dark:text-slate-100 font-display tracking-tight">
              FRAMOVA
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle variant="compact" />
            {user ? (
              <button
                type="button"
                onClick={() => setStep('form')}
                className="px-4 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-800 dark:hover:bg-emerald-500 transition-colors min-h-[44px] whitespace-nowrap"
              >
                Lanjutkan Onboarding
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleLogin()}
                disabled={authLoading}
                className="px-4 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-800 dark:hover:bg-emerald-500 transition-colors min-h-[44px] whitespace-nowrap"
              >
                {authLoading ? 'Memproses...' : 'Masuk dengan Google'}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="space-y-3">
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 tracking-tight">
                Smart Livestock Management Platform
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 dark:text-slate-100 leading-tight text-balance">
                Kelola Peternakan Lebih Terukur, Sehat, dan Menguntungkan.
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Catat populasi ternak, kondisi kandang, stok pakan, riwayat kesehatan, produksi
                harian, hingga arus kas keuangan dalam satu tempat—didukung simulasi perencanaan
                bisnis berbasis AI.
              </p>
            </div>

            {authError && (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
                {authError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {user ? (
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 transition-colors min-h-[48px]"
                >
                  Mulai Pengaturan Peternakan
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleLogin()}
                  disabled={authLoading}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 transition-colors min-h-[48px]"
                >
                  {authLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  Mulai Sekarang
                </button>
              )}
              {user && (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[48px]"
                >
                  <LogOut className="w-4 h-4" />
                  Keluar ({user.email})
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Leaf className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  Multi-Ternak & Kandang
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ayam, bebek, kambing, sapi, ikan, hingga kategori kustom.
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  Keuangan Teruji
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Hitung modal, biaya pakan, pendapatan, dan laba bersih akurat.
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  Data Terisolasi Aman
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mendukung banyak peternakan dalam satu akun dengan kontrol akses.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-emerald-950 relative">
              <img
                src="/src/assets/images/welcome_farm_hero_1795836126270.jpg"
                alt="Ilustrasi peternakan modern FRAMOVA"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover lg:min-h-[440px]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent flex flex-col justify-end p-6">
                <p className="text-xs text-emerald-300 font-medium">
                  Untuk Peternak Pemula hingga Profesional
                </p>
                <p className="text-base sm:text-lg font-semibold text-white mt-1">
                  Pantau kesehatan, jadwalkan pakan, dan proyeksikan pertumbuhan bisnis Anda.
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Smart Onboarding Multi-Step Form (Step 1 Basis -> ONB-02 to ONB-07 -> Direct to Dashboard)
  const isModalStep =
    (planningBasis === 'modal' && formStep === 5) ||
    (planningBasis === 'target' && formStep === 6);
  const isTargetStep =
    (planningBasis === 'modal' && formStep === 6) ||
    (planningBasis === 'target' && formStep === 5);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-6 px-4 sm:px-6 transition-colors duration-200">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-700 dark:bg-emerald-600 text-white flex items-center justify-center">
              <Sprout className="w-4 h-4" />
            </div>
            <span className="font-bold text-slate-900 dark:text-slate-100 font-display">
              FRAMOVA
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-medium">
            <ThemeToggle variant="icon" />
            <span>Langkah {formStep} dari 7</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => void logout()}
              className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 underline"
            >
              Keluar
            </button>
          </div>
        </div>

        {/* Step progress bar */}
        <div className="grid grid-cols-7 gap-1.5">
          {[1, 2, 3, 4, 5, 6, 7].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors ${
                idx <= formStep
                  ? 'bg-emerald-700 dark:bg-emerald-500'
                  : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          {formStep === 1 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  ONB-01B · Pendekatan Perencanaan
                </p>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  Mulai Rencana Peternakan Sesuai Modal atau Target?
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Pilih patokan utama Anda agar alur pengisian dan pengaturan awal peternakan lebih akurat.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setPlanningBasis('modal')}
                  className={`p-5 rounded-2xl border text-left transition-all space-y-3 ${
                    planningBasis === 'modal'
                      ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/50 ring-1 ring-emerald-700 dark:ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        planningBasis === 'modal'
                          ? 'bg-emerald-700 dark:bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Wallet className="w-5 h-5" />
                    </div>
                    {planningBasis === 'modal' && (
                      <span className="w-6 h-6 rounded-full bg-emerald-700 dark:bg-emerald-600 text-white flex items-center justify-center">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Sesuai Modal
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      Saya punya batas modal tertentu. Sesuaikan rekomendasi jenis ternak, populasi,
                      kandang, dan target realistis agar muat dalam anggaran.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPlanningBasis('target')}
                  className={`p-5 rounded-2xl border text-left transition-all space-y-3 ${
                    planningBasis === 'target'
                      ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/50 ring-1 ring-emerald-700 dark:ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        planningBasis === 'target'
                          ? 'bg-emerald-700 dark:bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Target className="w-5 h-5" />
                    </div>
                    {planningBasis === 'target' && (
                      <span className="w-6 h-6 rounded-full bg-emerald-700 dark:bg-emerald-600 text-white flex items-center justify-center">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Sesuai Target
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      Saya punya target hasil panen atau keuntungan bulanan. Hitungkan estimasi modal
                      awal, kapasitas kandang, dan kebutuhan pakannya.
                    </p>
                  </div>
                </button>
              </div>

              {planningBasis === 'modal' ? (
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Berapa Modal Utama yang Tersedia Saat Ini? (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={500000}
                      value={initialCapital}
                      onChange={(e) => setInitialCapital(Number(e.target.value))}
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums block">
                      {formatRupiah(initialCapital)}
                    </span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: 'Rp 5 Jt', val: 5000000 },
                      { label: 'Rp 15 Jt', val: 15000000 },
                      { label: 'Rp 50 Jt', val: 50000000 },
                      { label: 'Rp 100 Jt', val: 100000000 },
                    ].map((preset) => (
                      <button
                        key={preset.val}
                        type="button"
                        onClick={() => setInitialCapital(preset.val)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          initialCapital === preset.val
                            ? 'bg-emerald-700 dark:bg-emerald-600 text-white border-emerald-700 dark:border-emerald-600'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Target Keuntungan Bersih / Bulan (Rp)
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={500000}
                        value={targetMonthlyProfit}
                        onChange={(e) => setTargetMonthlyProfit(Number(e.target.value))}
                        className={`${INPUT_CLASS} font-mono tabular-nums`}
                      />
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums block">
                        {formatRupiah(targetMonthlyProfit)} / bulan
                      </span>
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Target Skala Produksi / Populasi (Opsional)
                      </span>
                      <input
                        type="text"
                        maxLength={200}
                        value={targetGoalNote}
                        onChange={(e) => setTargetGoalNote(e.target.value)}
                        placeholder="Contoh: 500 ekor petelur / 20 kg telur per hari"
                        className={INPUT_CLASS}
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: 'Rp 3 Jt/bln', val: 3000000 },
                      { label: 'Rp 5 Jt/bln', val: 5000000 },
                      { label: 'Rp 15 Jt/bln', val: 15000000 },
                      { label: 'Rp 30 Jt/bln', val: 30000000 },
                    ].map((preset) => (
                      <button
                        key={preset.val}
                        type="button"
                        onClick={() => setTargetMonthlyProfit(preset.val)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          targetMonthlyProfit === preset.val
                            ? 'bg-emerald-700 dark:bg-emerald-600 text-white border-emerald-700 dark:border-emerald-600'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {formStep === 2 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  ONB-02 · Profil Pengguna
                </p>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  Kenalkan Diri & Peternakan Anda
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nama Lengkap
                  </span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nama Peternakan
                  </span>
                  <input
                    type="text"
                    value={farmName}
                    onChange={(e) => setFarmName(e.target.value)}
                    placeholder="Contoh: Peternakan Berkah Jaya"
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nomor Telepon / WhatsApp
                  </span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Lokasi Peternakan
                  </span>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Kabupaten / Provinsi"
                    className={INPUT_CLASS}
                  />
                </label>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Pengalaman Beternak
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      { id: 'pemula', title: 'Pemula', desc: 'Baru mulai atau < 1 tahun' },
                      { id: 'menengah', title: 'Menengah', desc: 'Sudah berjalan 1–3 tahun' },
                      { id: 'profesional', title: 'Profesional', desc: 'Skala bisnis > 3 tahun' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setExperienceLevel(opt.id)}
                      className={`p-3.5 rounded-xl border text-left transition-colors min-h-[44px] ${
                        experienceLevel === opt.id
                          ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/50'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {opt.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {formStep === 3 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  ONB-03 · Jenis Peternakan
                </p>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  Pilih Jenis Ternak yang Dikelola
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Bisa memilih lebih dari satu atau menambahkan jenis lainnya.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {LIVESTOCK_PRESETS.map((preset) => {
                  const selected = selectedTypes.includes(preset.id);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => toggleType(preset.id)}
                      className={`group rounded-2xl border overflow-hidden text-left transition-colors ${
                        selected
                          ? 'border-emerald-700 dark:border-emerald-500 ring-1 ring-emerald-700 dark:ring-emerald-500'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="h-24 bg-slate-100 dark:bg-slate-800 relative overflow-hidden">
                        <img
                          src={preset.image}
                          alt={preset.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {selected && (
                          <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-700 dark:bg-emerald-600 text-white flex items-center justify-center">
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                      <div className="p-3 bg-white dark:bg-slate-900">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {preset.label}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                          {preset.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Kategori Ternak Lainnya (Opsional)
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    placeholder="Contoh: Puyuh, Domba Garut, Lele"
                    className={`flex-1 ${INPUT_CLASS}`}
                  />
                  <button
                    type="button"
                    onClick={addCustomType}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 min-h-[44px]"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah
                  </button>
                </div>
                {customTypes.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {customTypes.map((ct) => (
                      <button
                        key={ct}
                        type="button"
                        onClick={() => setCustomTypes((prev) => prev.filter((x) => x !== ct))}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-medium hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                      >
                        {ct} ×
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {formStep === 4 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  ONB-04 · Kondisi Peternakan
                </p>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  Kondisi Lahan, Kandang & Populasi Saat Ini
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Sudah memiliki lahan?', value: hasLand, setter: setHasLand },
                  { label: 'Sudah memiliki kandang?', value: hasCoop, setter: setHasCoop },
                  { label: 'Sudah memiliki ternak?', value: hasLivestock, setter: setHasLivestock },
                ].map((q) => (
                  <div
                    key={q.label}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                      {q.label}
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => q.setter(true)}
                        className={`py-2 rounded-lg text-xs font-semibold min-h-[40px] ${
                          q.value
                            ? 'bg-emerald-700 dark:bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        Sudah
                      </button>
                      <button
                        type="button"
                        onClick={() => q.setter(false)}
                        className={`py-2 rounded-lg text-xs font-semibold min-h-[40px] ${
                          !q.value
                            ? 'bg-emerald-700 dark:bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        Belum
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Jumlah Ternak Saat Ini (ekor)
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={initialAnimalCount}
                    onChange={(e) => setInitialAnimalCount(Number(e.target.value))}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Jumlah Kandang / Kolam
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={initialCoopCount}
                    onChange={(e) => setInitialCoopCount(Number(e.target.value))}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Luas Lahan (m²)
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={landAreaSqm}
                    onChange={(e) => setLandAreaSqm(Number(e.target.value))}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Sistem Pengelolaan
                  </span>
                  <select
                    value={managementSystem}
                    onChange={(e) => setManagementSystem(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="Intensif Kandang Tertutup">Intensif (Kandang Tertutup/Baterai)</option>
                    <option value="Semi-Intensif">Semi-Intensif (Kandang + Umbaran)</option>
                    <option value="Ekstensif / Penggembalaan">Ekstensif / Penggembalaan</option>
                    <option value="Bioflok / Kolam Terpal">Bioflok / Kolam Terkontrol</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {isModalStep && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  ONB-05 ·{' '}
                  {planningBasis === 'modal'
                    ? 'Modal & Alokasi Anggaran'
                    : 'Kesiapan Modal & Anggaran'}
                </p>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {planningBasis === 'modal'
                    ? 'Rincikan Alokasi Modal & Anggaran Bulanan (Rp)'
                    : 'Kesiapan Modal Saat Ini Sebagai Pembanding Target (Rp)'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  {planningBasis === 'modal'
                    ? 'Pastikan alokasi biaya pakan dan operasional selaras dengan modal tersedia Anda.'
                    : 'AI akan membandingkan kesiapan modal ini dengan total kebutuhan modal untuk mencapai target Anda.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { label: 'Modal Tersedia Saat Ini', val: initialCapital, set: setInitialCapital },
                  { label: 'Anggaran Pakan / Bulan', val: feedBudget, set: setFeedBudget },
                  {
                    label: 'Anggaran Obat & Vitamin / Bulan',
                    val: healthBudget,
                    set: setHealthBudget,
                  },
                  {
                    label: 'Anggaran Operasional / Bulan',
                    val: operationalBudget,
                    set: setOperationalBudget,
                  },
                  { label: 'Anggaran Pengembangan', val: expansionBudget, set: setExpansionBudget },
                ].map((f) => (
                  <label key={f.label} className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {f.label}
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={f.val}
                      onChange={(e) => f.set(Number(e.target.value))}
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                      {formatRupiah(f.val)}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {isTargetStep && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  ONB-06 · Target Peternakan
                </p>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {planningBasis === 'target'
                    ? 'Lengkapi Detail Target Bisnis Anda'
                    : 'Apa Fokus Target Anda Dengan Modal Tersebut?'}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Target Keuntungan Bersih / Bulan (Rp)
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={500000}
                    value={targetMonthlyProfit}
                    onChange={(e) => setTargetMonthlyProfit(Number(e.target.value))}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                  <span className="text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                    {formatRupiah(targetMonthlyProfit)} / bulan
                  </span>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Target Skala Produksi / Populasi (Opsional)
                  </span>
                  <input
                    type="text"
                    maxLength={200}
                    value={targetGoalNote}
                    onChange={(e) => setTargetGoalNote(e.target.value)}
                    placeholder="Contoh: 500 ekor / 20 kg panen per hari"
                    className={INPUT_CLASS}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {TARGET_OPTIONS.map((t) => {
                  const active = targets.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => toggleTarget(t)}
                      className={`p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors min-h-[52px] ${
                        active
                          ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-200'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="text-sm font-medium">{t}</span>
                      {active && (
                        <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {formStep === 7 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  ONB-07 · Preferensi Pengelolaan
                </p>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  Bagaimana Peternakan Akan Dikelola?
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    {
                      id: 'mandiri',
                      title: 'Dikelola Sendiri',
                      desc: 'Seluruh aktivitas dikerjakan pemilik.',
                    },
                    {
                      id: 'keluarga',
                      title: 'Bersama Keluarga',
                      desc: 'Kolaborasi anggota keluarga.',
                    },
                    {
                      id: 'karyawan',
                      title: 'Menggunakan Karyawan',
                      desc: 'Ada pekerja kandang khusus.',
                    },
                    {
                      id: 'tim',
                      title: 'Dikelola oleh Tim',
                      desc: 'Multi-peran (manajer & staf).',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTeamPreference(opt.id)}
                    className={`p-4 rounded-xl border text-left transition-colors min-h-[64px] ${
                      teamPreference === opt.id
                        ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/50'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {opt.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {authError && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => (formStep === 1 ? setStep('welcome') : setFormStep((s) => s - 1))}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali
            </button>

            {formStep < 7 ? (
              <button
                type="button"
                onClick={() => setFormStep((s) => s + 1)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 transition-colors min-h-[44px]"
              >
                Lanjut
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleCompleteOnboarding()}
                disabled={savingFarm}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 transition-colors min-h-[44px]"
              >
                {savingFarm ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Menyimpan & Membuka Dashboard...
                  </>
                ) : (
                  <>
                    Simpan & Buka Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
