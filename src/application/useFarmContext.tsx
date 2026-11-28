import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { Unsubscribe } from 'firebase/firestore';
import {
  AiMessage,
  AuditLog,
  BackendAlert,
  BusinessPlan,
  calculateFinancialSummary,
  Coop,
  Farm,
  FarmMember,
  FeedItem,
  FeedRecord,
  FinancialSummary,
  HealthRecord,
  LivestockBatch,
  ProductionRecord,
  ScheduleItem,
  Transaction,
  UserPrivateInfo,
  UserProfile,
} from '../domain/types';
import { getTodayIso } from '../domain/formatters';
import { auth, googleProvider } from '../infrastructure/firebase';
import { farmRepository } from '../infrastructure/repositories/farmRepository';
import { aiClient } from '../infrastructure/api/aiClient';

export type AppRoute =
  | 'home'
  | 'ternak'
  | 'kandang'
  | 'pakan'
  | 'kesehatan'
  | 'produksi'
  | 'keuangan'
  | 'jadwal'
  | 'ai'
  | 'planner'
  | 'laporan'
  | 'profil';

interface FarmContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  farms: Farm[];
  activeFarm: Farm | null;
  activeRoute: AppRoute;
  setActiveRoute: (route: AppRoute) => void;
  setActiveFarmId: (farmId: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  isOnline: boolean;
  aiAvailable: boolean;
  dataLoading: boolean;
  coops: Coop[];
  batches: LivestockBatch[];
  feeds: FeedItem[];
  feedRecords: FeedRecord[];
  healthRecords: HealthRecord[];
  productions: ProductionRecord[];
  transactions: Transaction[];
  schedules: ScheduleItem[];
  businessPlans: BusinessPlan[];
  aiMessages: AiMessage[];
  members: FarmMember[];
  auditLogs: AuditLog[];
  backendAlerts: BackendAlert[];
  financialSummary: FinancialSummary;
  totalLivestock: number;
  todayProductionTotal: number;
  todayProductionUnit: string;
  activeHealthAlertsCount: number;
}

const FarmContext = createContext<FarmContextValue | null>(null);

export function FarmProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState<string>('');
  const [activeRoute, setActiveRoute] = useState<AppRoute>('home');
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [aiAvailable, setAiAvailable] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);

  const [coops, setCoops] = useState<Coop[]>([]);
  const [batches, setBatches] = useState<LivestockBatch[]>([]);
  const [feeds, setFeeds] = useState<FeedItem[]>([]);
  const [feedRecords, setFeedRecords] = useState<FeedRecord[]>([]);
  const [healthRecords, setHealthRecords] = useState<HealthRecord[]>([]);
  const [productions, setProductions] = useState<ProductionRecord[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [businessPlans, setBusinessPlans] = useState<BusinessPlan[]>([]);
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([]);
  const [members, setMembers] = useState<FarmMember[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [backendAlerts, setBackendAlerts] = useState<BackendAlert[]>([]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    void aiClient.checkHealth().then((res) => setAiAvailable(res.aiConfigured)).catch(() => setAiAvailable(false));
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const loadUserDocs = async (firebaseUser: User) => {
    const { profile: p, privateInfo: priv } = await farmRepository.ensureUserDocuments({
      uid: firebaseUser.uid,
      email: firebaseUser.email ?? '',
      displayName: firebaseUser.displayName ?? 'Peternak FRAMOVA',
    });
    setProfile(p);
    setPrivateInfo(priv);
    if (p.activeFarmId) {
      setSelectedFarmId(p.activeFarmId);
    }
  };

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setPrivateInfo(null);
        setFarms([]);
        setSelectedFarmId('');
        setAuthReady(true);
        return;
      }

      void loadUserDocs(nextUser).finally(() => {
        setAuthReady(true);
      });
    });

    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = farmRepository.subscribeUserFarms(user.uid, (nextFarms) => {
      setFarms(nextFarms);
      setSelectedFarmId((prev) => {
        if (prev && nextFarms.some((f) => f.id === prev)) return prev;
        if (profile?.activeFarmId && nextFarms.some((f) => f.id === profile.activeFarmId)) {
          return profile.activeFarmId;
        }
        return nextFarms[0]?.id ?? '';
      });
    });
    return () => unsub();
  }, [authReady, user, profile?.activeFarmId]);

  const activeFarm = useMemo(
    () => farms.find((f) => f.id === selectedFarmId) ?? farms[0] ?? null,
    [farms, selectedFarmId]
  );

  useEffect(() => {
    if (!authReady || !user || !activeFarm) {
      setCoops([]);
      setBatches([]);
      setFeeds([]);
      setFeedRecords([]);
      setHealthRecords([]);
      setProductions([]);
      setTransactions([]);
      setSchedules([]);
      setBusinessPlans([]);
      setAiMessages([]);
      setMembers([]);
      setAuditLogs([]);
      setBackendAlerts([]);
      return;
    }

    setDataLoading(true);
    const farmId = activeFarm.id;
    const isOwner = activeFarm.ownerId === user.uid;
    const uid = user.uid;
    const unsubs: Unsubscribe[] = [
      farmRepository.subscribeSubcollection<Coop>(
        farmId,
        'coops',
        isOwner ? 'farmOwnerId' : 'createdBy',
        uid,
        setCoops
      ),
      farmRepository.subscribeSubcollection<LivestockBatch>(
        farmId,
        'livestock_batches',
        isOwner ? 'farmOwnerId' : 'createdBy',
        uid,
        setBatches
      ),
      farmRepository.subscribeSubcollection<FeedItem>(
        farmId,
        'feed_inventory',
        isOwner ? 'farmOwnerId' : 'createdBy',
        uid,
        setFeeds
      ),
      farmRepository.subscribeSubcollection<FeedRecord>(
        farmId,
        'feed_records',
        isOwner ? 'farmOwnerId' : 'createdBy',
        uid,
        setFeedRecords
      ),
      farmRepository.subscribeSubcollection<HealthRecord>(
        farmId,
        'health_records',
        isOwner ? 'farmOwnerId' : 'createdBy',
        uid,
        setHealthRecords
      ),
      farmRepository.subscribeSubcollection<ProductionRecord>(
        farmId,
        'production_records',
        isOwner ? 'farmOwnerId' : 'createdBy',
        uid,
        setProductions
      ),
      farmRepository.subscribeSubcollection<Transaction>(
        farmId,
        'transactions',
        isOwner ? 'farmOwnerId' : 'createdBy',
        uid,
        setTransactions
      ),
      farmRepository.subscribeSubcollection<ScheduleItem>(
        farmId,
        'schedules',
        isOwner ? 'farmOwnerId' : 'createdBy',
        uid,
        setSchedules
      ),
      farmRepository.subscribeSubcollection<BusinessPlan & { id: string }>(
        farmId,
        'business_plans',
        isOwner ? 'farmOwnerId' : 'userId',
        uid,
        setBusinessPlans
      ),
      farmRepository.subscribeSubcollection<AiMessage>(
        farmId,
        'ai_conversations',
        isOwner ? 'farmOwnerId' : 'userId',
        uid,
        (msgs) => {
          setAiMessages([...msgs].reverse());
        }
      ),
      farmRepository.subscribeSubcollection<FarmMember>(
        farmId,
        'members',
        isOwner ? 'farmOwnerId' : 'uid',
        uid,
        setMembers
      ),
      farmRepository.subscribeSubcollection<AuditLog>(
        farmId,
        'audit_logs',
        isOwner ? 'farmOwnerId' : 'userId',
        uid,
        (logs) => {
          setAuditLogs(logs);
          setDataLoading(false);
        }
      ),
    ];

    return () => {
      for (const u of unsubs) u();
    };
  }, [authReady, user, activeFarm?.id, activeFarm?.ownerId]);

  // Backend notification digest evaluation (PRD 9.2)
  useEffect(() => {
    if (!authReady || !user || !activeFarm || !isOnline) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void aiClient
        .fetchBackendAlerts({
          today: getTodayIso(),
          schedules: schedules.map((s) => ({
            id: s.id,
            title: s.title,
            activityType: s.activityType,
            dueDate: s.dueDate,
            dueTime: s.dueTime,
            status: s.status,
          })),
          feedInventory: feeds.map((f) => ({
            id: f.id,
            name: f.name,
            stockKg: f.stockKg,
            minThresholdKg: f.minThresholdKg,
            dailyConsumptionKg: f.dailyConsumptionKg,
          })),
          coops: coops.map((c) => ({
            id: c.id,
            name: c.name,
            cleanliness: c.cleanliness,
            currentCount: c.currentCount,
            capacity: c.capacity,
          })),
        })
        .then((res) => {
          if (!cancelled) setBackendAlerts(res.alerts);
        })
        .catch(() => {
          // Graceful fallback if offline
        });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [authReady, user, activeFarm?.id, isOnline, schedules, feeds, coops]);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const refreshProfile = async () => {
    if (user) {
      await loadUserDocs(user);
    }
  };

  const setActiveFarmId = async (farmId: string) => {
    setSelectedFarmId(farmId);
    if (user) {
      await farmRepository.updateUserProfile(user.uid, { activeFarmId: farmId });
    }
  };

  const todayIso = getTodayIso();

  const financialSummary = useMemo(
    () => calculateFinancialSummary(transactions, todayIso),
    [transactions, todayIso]
  );

  const totalLivestock = useMemo(
    () =>
      batches
        .filter((b) => b.status === 'aktif' || b.status === 'karantina')
        .reduce((acc, b) => acc + (b.count || 0), 0),
    [batches]
  );

  const { todayProductionTotal, todayProductionUnit } = useMemo(() => {
    const todayItems = productions.filter((p) => p.recordedAt.slice(0, 10) === todayIso);
    const total = todayItems.reduce((sum, p) => sum + (p.quantity || 0), 0);
    const unit = todayItems[0]?.unit ?? 'unit';
    return { todayProductionTotal: total, todayProductionUnit: unit };
  }, [productions, todayIso]);

  const activeHealthAlertsCount = useMemo(() => {
    const quarantined = batches.filter((b) => b.status === 'karantina').length;
    const recentSick = healthRecords.filter(
      (h) => h.recordType === 'sakit' && h.recordedAt.slice(0, 10) === todayIso
    ).length;
    return quarantined + recentSick;
  }, [batches, healthRecords, todayIso]);

  const value: FarmContextValue = {
    authReady,
    user,
    profile,
    privateInfo,
    farms,
    activeFarm,
    activeRoute,
    setActiveRoute,
    setActiveFarmId,
    signInWithGoogle,
    logout,
    refreshProfile,
    isOnline,
    aiAvailable,
    dataLoading,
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
    members,
    auditLogs,
    backendAlerts,
    financialSummary,
    totalLivestock,
    todayProductionTotal,
    todayProductionUnit,
    activeHealthAlertsCount,
  };

  return <FarmContext.Provider value={value}>{children}</FarmContext.Provider>;
}

export function useFarm(): FarmContextValue {
  const ctx = useContext(FarmContext);
  if (!ctx) {
    throw new Error('useFarm must be used inside FarmProvider');
  }
  return ctx;
}
