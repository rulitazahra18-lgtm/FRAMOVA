/**
 * FRAMOVA — Domain Entities, Blueprint Constants & Deterministic Financial Formulas
 */

export type ExperienceLevel = 'pemula' | 'menengah' | 'profesional';
export type PlanningBasis = 'modal' | 'target';
export type TeamPreference = 'mandiri' | 'keluarga' | 'karyawan' | 'tim';
export type PlanTier = 'free' | 'premium' | 'ai_premium' | 'business' | 'enterprise';
export type FarmRole = 'owner' | 'manager' | 'staff';

export type CoopCondition = 'baik' | 'perlu_perbaikan' | 'rusak';
export type CoopCleanliness = 'bersih' | 'cukup' | 'perlu_sanitasi';

export type LivestockAcquisitionType = 'beli' | 'tetas' | 'lahir';
export type LivestockStatus = 'aktif' | 'karantina' | 'terjual' | 'arsip';

export type HealthRecordType =
  | 'pemeriksaan'
  | 'sakit'
  | 'pengobatan'
  | 'vitamin'
  | 'vaksinasi'
  | 'kematian';

export type ProductionType = 'telur' | 'susu' | 'daging' | 'panen';
export type TransactionType = 'modal' | 'pemasukan' | 'pengeluaran';
export type TransactionCategory =
  | 'pakan'
  | 'obat'
  | 'tenaga_kerja'
  | 'kandang'
  | 'penjualan'
  | 'modal'
  | 'lainnya';

export type ScheduleActivityType =
  | 'pakan'
  | 'minum'
  | 'vaksin'
  | 'vitamin'
  | 'sanitasi'
  | 'pemeriksaan';

export type ScheduleRecurrence = 'sekali' | 'harian' | 'mingguan' | 'bulanan';
export type ScheduleStatus = 'pending' | 'completed' | 'skipped';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  OPTIONAL_ID_PATTERN: /^[a-zA-Z0-9_-]*$/,
  MAX_ID: 128,
  MAX_DISPLAY_NAME: 100,
  MAX_FARM_NAME: 120,
  MAX_LOCATION: 160,
  MAX_NOTES: 500,
  MAX_SHORT_NOTES: 400,
  MAX_DESCRIPTION: 240,
  MAX_TITLE: 140,
  MAX_AI_MESSAGE: 6000,
  MAX_LIVESTOCK_TYPES: 12,
  MAX_CUSTOM_TYPES: 8,
  MAX_TARGETS: 8,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  experienceLevel: ExperienceLevel;
  onboardingCompleted: boolean;
  aiConsent: boolean;
  activeFarmId?: string;
  planTier: PlanTier;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  location?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Farm {
  id: string;
  name: string;
  location: string;
  ownerId: string;
  landAreaSqm?: number;
  hasLand: boolean;
  hasCoop: boolean;
  hasLivestock: boolean;
  managementSystem: string;
  teamPreference: TeamPreference;
  livestockTypes: string[];
  planTier: PlanTier;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FarmMember {
  id: string;
  uid: string;
  farmId: string;
  farmOwnerId: string;
  displayName: string;
  role: FarmRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OnboardingPayload {
  displayName: string;
  phone: string;
  location: string;
  farmName: string;
  experienceLevel: ExperienceLevel;
  planningBasis: PlanningBasis;
  livestockTypes: string[];
  customLivestockTypes: string[];
  hasLand: boolean;
  hasCoop: boolean;
  hasLivestock: boolean;
  initialAnimalCount: number;
  initialCoopCount: number;
  landAreaSqm: number;
  managementSystem: string;
  initialCapital: number;
  feedBudget: number;
  healthBudget: number;
  operationalBudget: number;
  expansionBudget: number;
  targetMonthlyProfit: number;
  targetGoalNote: string;
  targets: string[];
  teamPreference: TeamPreference;
}

export interface BusinessPlan {
  id?: string;
  farmId: string;
  farmOwnerId: string;
  userId: string;
  recommendedTypes: string;
  capitalEstimate: string;
  coopEstimate: string;
  feedEstimate: string;
  operationalCostEstimate: string;
  productionEstimate: string;
  revenueProjection: string;
  profitProjection: string;
  dailyPlan: string;
  risksAndRecommendations: string;
  disclaimer: string;
  generatedBy: 'gemini' | 'template_fallback';
  createdAt?: unknown;
}

export interface Coop {
  id: string;
  farmId: string;
  farmOwnerId: string;
  name: string;
  category: string;
  capacity: number;
  currentCount: number;
  condition: CoopCondition;
  cleanliness: CoopCleanliness;
  sanitationSchedule?: string;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LivestockBatch {
  id: string;
  farmId: string;
  farmOwnerId: string;
  coopId?: string;
  name: string;
  category: string;
  customCategory?: string;
  count: number;
  ageWeeks: number;
  acquiredDate: string;
  acquisitionType: LivestockAcquisitionType;
  status: LivestockStatus;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FeedItem {
  id: string;
  farmId: string;
  farmOwnerId: string;
  name: string;
  category: string;
  stockKg: number;
  dailyConsumptionKg: number;
  unitPrice: number;
  minThresholdKg: number;
  supplier?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FeedRecord {
  id: string;
  farmId: string;
  farmOwnerId: string;
  feedId?: string;
  feedName: string;
  coopId?: string;
  batchId?: string;
  quantityKg: number;
  cost: number;
  fedAt: string;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface HealthRecord {
  id: string;
  farmId: string;
  farmOwnerId: string;
  batchId?: string;
  batchName: string;
  recordType: HealthRecordType;
  condition: string;
  symptoms?: string;
  treatment?: string;
  medicationName?: string;
  dosage?: string;
  mortalityCount: number;
  cost: number;
  vetVerified: boolean;
  recordedAt: string;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface ProductionRecord {
  id: string;
  farmId: string;
  farmOwnerId: string;
  batchId?: string;
  batchName: string;
  productType: ProductionType;
  quantity: number;
  unit: string;
  qualityGrade?: string;
  estimatedValue: number;
  recordedAt: string;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface Transaction {
  id: string;
  farmId: string;
  farmOwnerId: string;
  txType: TransactionType;
  category: TransactionCategory;
  amount: number;
  description: string;
  txDate: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface ScheduleItem {
  id: string;
  farmId: string;
  farmOwnerId: string;
  title: string;
  activityType: ScheduleActivityType;
  dueDate: string;
  dueTime: string;
  recurrence: ScheduleRecurrence;
  coopId?: string;
  batchId?: string;
  status: ScheduleStatus;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiMessage {
  id: string;
  farmId: string;
  farmOwnerId: string;
  userId: string;
  role: 'user' | 'assistant';
  message: string;
  dataBasis: string[];
  consentGranted: boolean;
  createdAt?: unknown;
}

export interface AuditLog {
  id: string;
  farmId: string;
  farmOwnerId: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt?: unknown;
}

export interface BackendAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  category: 'schedule' | 'feed' | 'coop';
  title: string;
  message: string;
}

export interface FinancialSummary {
  totalCapital: number;
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  profitMarginPct: number;
  todayIncome: number;
  todayExpense: number;
  expenseByCategory: Record<TransactionCategory, number>;
}

/**
 * Deterministic, testable financial formula (PRD 9.2)
 * Net Profit = Total Income - Total Expense (Capital injections are tracked separately as equity/modal).
 */
export function calculateFinancialSummary(
  transactions: Transaction[],
  todayIso: string
): FinancialSummary {
  let totalCapital = 0;
  let totalIncome = 0;
  let totalExpense = 0;
  let todayIncome = 0;
  let todayExpense = 0;

  const expenseByCategory: Record<TransactionCategory, number> = {
    pakan: 0,
    obat: 0,
    tenaga_kerja: 0,
    kandang: 0,
    penjualan: 0,
    modal: 0,
    lainnya: 0,
  };

  for (const tx of transactions) {
    const amount = Number.isFinite(tx.amount) ? Math.max(0, tx.amount) : 0;
    const isToday = tx.txDate.slice(0, 10) === todayIso;

    if (tx.txType === 'modal') {
      totalCapital += amount;
    } else if (tx.txType === 'pemasukan') {
      totalIncome += amount;
      if (isToday) todayIncome += amount;
    } else if (tx.txType === 'pengeluaran') {
      totalExpense += amount;
      expenseByCategory[tx.category] = (expenseByCategory[tx.category] ?? 0) + amount;
      if (isToday) todayExpense += amount;
    }
  }

  const netProfit = totalIncome - totalExpense;
  const profitMarginPct = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;

  return {
    totalCapital,
    totalIncome,
    totalExpense,
    netProfit,
    profitMarginPct,
    todayIncome,
    todayExpense,
    expenseByCategory,
  };
}

export function calculateFeedRunwayDays(item: Pick<FeedItem, 'stockKg' | 'dailyConsumptionKg'>): number | null {
  if (item.dailyConsumptionKg <= 0) return null;
  return Math.floor(item.stockKg / item.dailyConsumptionKg);
}

export function calculateCoopOccupancyPct(coop: Pick<Coop, 'currentCount' | 'capacity'>): number {
  if (coop.capacity <= 0) return 0;
  return Math.min(999, Math.round((coop.currentCount / coop.capacity) * 100));
}

export function buildTemplateBusinessPlanFallback(
  onboarding: OnboardingPayload,
  farmId: string,
  farmOwnerId: string,
  userId: string
): BusinessPlan {
  const types = [...onboarding.livestockTypes, ...onboarding.customLivestockTypes];
  const typesLabel = types.length > 0 ? types.join(', ') : 'Ayam Petelur / Ayam Pedaging';
  const monthlyOps =
    onboarding.feedBudget + onboarding.healthBudget + onboarding.operationalBudget;
  const animals = onboarding.initialAnimalCount > 0 ? onboarding.initialAnimalCount : 100;
  const coops = onboarding.initialCoopCount > 0 ? onboarding.initialCoopCount : 1;
  const isTargetFirst = onboarding.planningBasis === 'target';
  const targetProfitLabel =
    onboarding.targetMonthlyProfit > 0
      ? `Rp ${onboarding.targetMonthlyProfit.toLocaleString('id-ID')}/bulan`
      : 'pertumbuhan bertahap';

  return {
    farmId,
    farmOwnerId,
    userId,
    recommendedTypes: isTargetFirst
      ? `Untuk mengejar target ${targetProfitLabel}${onboarding.targetGoalNote ? ` (${onboarding.targetGoalNote})` : ''}, fokus pada ${typesLabel} dengan sistem ${onboarding.managementSystem}.`
      : `Sesuai modal Rp ${onboarding.initialCapital.toLocaleString('id-ID')}, fokus bertahap pada ${typesLabel} sesuai pengalaman ${onboarding.experienceLevel} dan sistem ${onboarding.managementSystem}.`,
    capitalEstimate: isTargetFirst
      ? `Kebutuhan modal awal disesuaikan agar menopang operasional menuju target ${targetProfitLabel}. Kesiapan modal saat ini tercatat Rp ${onboarding.initialCapital.toLocaleString('id-ID')} (cadangan Rp ${onboarding.expansionBudget.toLocaleString('id-ID')}).`
      : `Modal awal tercatat Rp ${onboarding.initialCapital.toLocaleString('id-ID')} dengan cadangan pengembangan Rp ${onboarding.expansionBudget.toLocaleString('id-ID')}. Jaga alokasi biaya tetap proporsional.`,
    coopEstimate: `Gunakan ${coops} unit kandang awal (luas lahan ${onboarding.landAreaSqm} m2) dengan ventilasi silang dan zona karantina terpisah.`,
    feedEstimate: `Alokasi anggaran pakan Rp ${onboarding.feedBudget.toLocaleString('id-ID')}/bulan untuk estimasi populasi ${animals} ekor.`,
    operationalCostEstimate: `Total estimasi biaya rutin bulanan (pakan + kesehatan + operasional): Rp ${monthlyOps.toLocaleString('id-ID')}/bulan.`,
    productionEstimate: onboarding.targetGoalNote
      ? `Patokan target produksi: ${onboarding.targetGoalNote}. Catat hasil panen harian secara konsisten untuk mengevaluasi pencapaian.`
      : `Catat hasil panen harian secara konsisten untuk menetapkan baseline produktivitas pada 30 hari pertama.`,
    revenueProjection: `Proyeksi pendapatan dihitung berdasarkan harga jual pasar lokal dikalikan hasil panen harian aktual.`,
    profitProjection: isTargetFirst
      ? `Target keuntungan ${targetProfitLabel} membutuhkan efisiensi FCR pakan, kepatuhan jadwal, serta kontrol mortalitas di bawah 3–5%.`
      : `Target titik impas (BEP) dari modal awal bergantung pada efisiensi FCR pakan dan kontrol mortalitas di bawah 3–5%.`,
    dailyPlan: `06:30 Cek air & pakan pagi · 09:00 Pembersihan kandang & cek gejala · 15:30 Pakan sore & catat produksi · 18:00 Evaluasi stok & keuangan harian.`,
    risksAndRecommendations: `Risiko utama: fluktuasi harga pakan dan stres cuaca. Mitigasi: jaga stok pakan minimal 7 hari dan jadwalkan vitamin rutin.`,
    disclaimer:
      'Simulasi ini disusun dari parameter input awal Anda saat layanan AI tidak aktif. Ini bukan jaminan keuntungan atau diagnosis medis hewan.',
    generatedBy: 'template_fallback',
  };
}
