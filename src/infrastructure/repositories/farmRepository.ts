import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import {
  AiMessage,
  AuditLog,
  BLUEPRINT_LIMITS,
  BusinessPlan,
  Coop,
  Farm,
  FarmMember,
  FarmRole,
  FeedItem,
  FeedRecord,
  HealthRecord,
  LivestockBatch,
  OnboardingPayload,
  ProductionRecord,
  ScheduleItem,
  Transaction,
  UserPrivateInfo,
  UserProfile,
} from '../../domain/types';
import { getTodayIso } from '../../domain/formatters';
import { db, handleFirestoreError, OperationType } from '../firebase';

function clip(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function assertValidId(id: string): string {
  if (!id || id.length > BLUEPRINT_LIMITS.MAX_ID || !BLUEPRINT_LIMITS.ID_PATTERN.test(id)) {
    throw new Error(`Invalid ID format: ${id}`);
  }
  return id;
}

async function recordAuditLog(params: {
  farmId: string;
  farmOwnerId: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}): Promise<void> {
  const logId = generateId('log');
  const path = `farms/${params.farmId}/audit_logs/${logId}`;
  try {
    await setDoc(doc(db, 'farms', params.farmId, 'audit_logs', logId), {
      farmId: params.farmId,
      farmOwnerId: params.farmOwnerId,
      userId: params.userId,
      action: clip(params.action, 60),
      entityType: clip(params.entityType, 60),
      entityId: clip(params.entityId, 128),
      summary: clip(params.summary, 300),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export const farmRepository = {
  async ensureUserDocuments(params: {
    uid: string;
    email: string;
    displayName: string;
  }): Promise<{ profile: UserProfile; privateInfo: UserPrivateInfo }> {
    const uid = assertValidId(params.uid);
    const profileRef = doc(db, 'users', uid);
    const privateRef = doc(db, 'users', uid, 'private', 'info');

    try {
      const snap = await getDoc(profileRef);
      const privSnap = await getDoc(privateRef);

      if (!snap.exists()) {
        const newProfile: UserProfile = {
          uid,
          displayName: clip(params.displayName || 'Peternak FRAMOVA', BLUEPRINT_LIMITS.MAX_DISPLAY_NAME),
          experienceLevel: 'pemula',
          onboardingCompleted: false,
          aiConsent: false,
          activeFarmId: '',
          planTier: 'free',
        };
        await setDoc(profileRef, {
          ...newProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (!privSnap.exists()) {
        await setDoc(privateRef, {
          uid,
          email: clip(params.email, 160),
          phone: '',
          location: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const finalProfileSnap = await getDoc(profileRef);
      const finalPrivSnap = await getDoc(privateRef);

      return {
        profile: finalProfileSnap.data() as UserProfile,
        privateInfo: finalPrivSnap.data() as UserPrivateInfo,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  },

  async updateUserProfile(
    uid: string,
    updates: Partial<Pick<UserProfile, 'displayName' | 'experienceLevel' | 'onboardingCompleted' | 'aiConsent' | 'activeFarmId'>>
  ): Promise<void> {
    const path = `users/${uid}`;
    try {
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.displayName !== undefined) {
        payload.displayName = clip(updates.displayName, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME);
      }
      if (updates.experienceLevel !== undefined) payload.experienceLevel = updates.experienceLevel;
      if (updates.onboardingCompleted !== undefined) payload.onboardingCompleted = updates.onboardingCompleted;
      if (updates.aiConsent !== undefined) payload.aiConsent = updates.aiConsent;
      if (updates.activeFarmId !== undefined) payload.activeFarmId = clip(updates.activeFarmId, 128);
      await updateDoc(doc(db, 'users', uid), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async updateUserPrivateInfo(
    uid: string,
    updates: Partial<Pick<UserPrivateInfo, 'phone' | 'location' | 'email'>>
  ): Promise<void> {
    const path = `users/${uid}/private/info`;
    try {
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.email !== undefined) payload.email = clip(updates.email, 160);
      if (updates.phone !== undefined) payload.phone = clip(updates.phone, 32);
      if (updates.location !== undefined) payload.location = clip(updates.location, 160);
      await updateDoc(doc(db, 'users', uid, 'private', 'info'), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async completeOnboardingAndCreateFarm(params: {
    uid: string;
    email: string;
    payload: OnboardingPayload;
    businessPlan?: Omit<BusinessPlan, 'farmId' | 'farmOwnerId' | 'userId'>;
  }): Promise<string> {
    const uid = assertValidId(params.uid);
    const farmId = generateId('farm');
    const p = params.payload;

    const safeDisplayName = clip(p.displayName, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME) || 'Peternak';
    const rawFarmName = clip(p.farmName, BLUEPRINT_LIMITS.MAX_FARM_NAME);
    const safeFarmName =
      rawFarmName.length >= 2
        ? rawFarmName
        : clip(`Peternakan ${safeDisplayName}`, BLUEPRINT_LIMITS.MAX_FARM_NAME);
    const rawLocation = clip(p.location, BLUEPRINT_LIMITS.MAX_LOCATION);
    const safeLocation = rawLocation.length >= 2 ? rawLocation : 'Indonesia';

    const livestockTypes = p.livestockTypes.slice(0, BLUEPRINT_LIMITS.MAX_LIVESTOCK_TYPES);
    const customTypes = p.customLivestockTypes.slice(0, BLUEPRINT_LIMITS.MAX_CUSTOM_TYPES);
    const allTypes = [...livestockTypes, ...customTypes].slice(0, BLUEPRINT_LIMITS.MAX_LIVESTOCK_TYPES);

    // Batch 1: Create Farm, Owner Membership, Onboarding Profile (bounded rule lookups)
    const coreBatch = writeBatch(db);
    coreBatch.set(doc(db, 'farms', farmId), {
      name: safeFarmName,
      location: safeLocation,
      ownerId: uid,
      landAreaSqm: Math.max(0, Number(p.landAreaSqm) || 0),
      hasLand: Boolean(p.hasLand),
      hasCoop: Boolean(p.hasCoop),
      hasLivestock: Boolean(p.hasLivestock),
      managementSystem: clip(p.managementSystem || 'Intensif', 80),
      teamPreference: p.teamPreference,
      livestockTypes: allTypes.length > 0 ? allTypes : ['Ayam Petelur'],
      planTier: 'free',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    coreBatch.set(doc(db, 'farms', farmId, 'members', uid), {
      uid,
      farmId,
      farmOwnerId: uid,
      displayName: safeDisplayName,
      role: 'owner',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    coreBatch.set(doc(db, 'farms', farmId, 'onboarding', 'profile'), {
      farmId,
      farmOwnerId: uid,
      userId: uid,
      experienceLevel: p.experienceLevel,
      planningBasis: p.planningBasis === 'target' ? 'target' : 'modal',
      livestockTypes: allTypes.length > 0 ? allTypes : ['Ayam Petelur'],
      customLivestockTypes: customTypes,
      hasLand: Boolean(p.hasLand),
      hasCoop: Boolean(p.hasCoop),
      hasLivestock: Boolean(p.hasLivestock),
      initialAnimalCount: Math.max(0, Math.round(p.initialAnimalCount || 0)),
      initialCoopCount: Math.max(0, Math.round(p.initialCoopCount || 0)),
      landAreaSqm: Math.max(0, Number(p.landAreaSqm) || 0),
      managementSystem: clip(p.managementSystem || 'Intensif', 80),
      initialCapital: Math.max(0, Number(p.initialCapital) || 0),
      feedBudget: Math.max(0, Number(p.feedBudget) || 0),
      healthBudget: Math.max(0, Number(p.healthBudget) || 0),
      operationalBudget: Math.max(0, Number(p.operationalBudget) || 0),
      expansionBudget: Math.max(0, Number(p.expansionBudget) || 0),
      targetMonthlyProfit: Math.max(0, Number(p.targetMonthlyProfit) || 0),
      targetGoalNote: clip(p.targetGoalNote, 200),
      targets: p.targets.slice(0, BLUEPRINT_LIMITS.MAX_TARGETS),
      teamPreference: p.teamPreference,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (params.businessPlan) {
      const planId = generateId('plan');
      coreBatch.set(doc(db, 'farms', farmId, 'business_plans', planId), {
        farmId,
        farmOwnerId: uid,
        userId: uid,
        recommendedTypes: clip(params.businessPlan.recommendedTypes, 1500),
        capitalEstimate: clip(params.businessPlan.capitalEstimate, 1500),
        coopEstimate: clip(params.businessPlan.coopEstimate, 1500),
        feedEstimate: clip(params.businessPlan.feedEstimate, 1500),
        operationalCostEstimate: clip(params.businessPlan.operationalCostEstimate, 1500),
        productionEstimate: clip(params.businessPlan.productionEstimate, 1500),
        revenueProjection: clip(params.businessPlan.revenueProjection, 1500),
        profitProjection: clip(params.businessPlan.profitProjection, 1500),
        dailyPlan: clip(params.businessPlan.dailyPlan, 2000),
        risksAndRecommendations: clip(params.businessPlan.risksAndRecommendations, 2000),
        disclaimer: clip(params.businessPlan.disclaimer, 500),
        generatedBy: params.businessPlan.generatedBy,
        createdAt: serverTimestamp(),
      });
    }

    // Batch 2: Seed initial operational entities + mark onboardingCompleted
    const seedBatch = writeBatch(db);
    const today = getTodayIso();
    if (p.hasCoop && p.initialCoopCount > 0) {
      const coopId = generateId('coop');
      const primaryType = allTypes[0] || 'Ternak';
      seedBatch.set(doc(db, 'farms', farmId, 'coops', coopId), {
        farmId,
        farmOwnerId: uid,
        name: 'Kandang Utama 1',
        category: clip(primaryType, 60),
        capacity: Math.max(10, Math.round(p.initialAnimalCount || 50)),
        currentCount: Math.max(0, Math.round(p.initialAnimalCount || 0)),
        condition: 'baik',
        cleanliness: 'bersih',
        sanitationSchedule: 'Setiap 3 hari',
        notes: 'Dibuat otomatis dari data awal onboarding.',
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (p.hasLivestock && p.initialAnimalCount > 0) {
        const batchId = generateId('batch');
        seedBatch.set(doc(db, 'farms', farmId, 'livestock_batches', batchId), {
          farmId,
          farmOwnerId: uid,
          coopId,
          name: `Populasi Awal ${primaryType}`,
          category: clip(primaryType, 60),
          count: Math.round(p.initialAnimalCount),
          ageWeeks: 0,
          acquiredDate: today,
          acquisitionType: 'beli',
          status: 'aktif',
          notes: 'Populasi awal dari onboarding.',
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (p.initialCapital >= 1) {
      const txId = generateId('tx');
      seedBatch.set(doc(db, 'farms', farmId, 'transactions', txId), {
        farmId,
        farmOwnerId: uid,
        txType: 'modal',
        category: 'modal',
        amount: p.initialCapital,
        description: 'Modal awal peternakan (Onboarding)',
        txDate: today,
        createdBy: uid,
        createdAt: serverTimestamp(),
      });
    }

    const schedId = generateId('sched');
    seedBatch.set(doc(db, 'farms', farmId, 'schedules', schedId), {
      farmId,
      farmOwnerId: uid,
      title: 'Pemberian Pakan & Cek Air Minum Pagi',
      activityType: 'pakan',
      dueDate: today,
      dueTime: '07:00',
      recurrence: 'harian',
      status: 'pending',
      notes: 'Jadwal harian dasar peternakan.',
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    seedBatch.update(doc(db, 'users', uid), {
      displayName: safeDisplayName,
      experienceLevel: p.experienceLevel,
      onboardingCompleted: true,
      activeFarmId: farmId,
      updatedAt: serverTimestamp(),
    });
    seedBatch.update(doc(db, 'users', uid, 'private', 'info'), {
      phone: clip(p.phone, 32),
      location: safeLocation,
      updatedAt: serverTimestamp(),
    });

    try {
      await coreBatch.commit();
      await seedBatch.commit();
      await recordAuditLog({
        farmId,
        farmOwnerId: uid,
        userId: uid,
        action: 'CREATE_FARM',
        entityType: 'farms',
        entityId: farmId,
        summary: `Membuat peternakan baru "${safeFarmName}" melalui onboarding.`,
      });
      return farmId;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `farms/${farmId}`);
    }
  },

  async createAdditionalFarm(params: {
    uid: string;
    displayName: string;
    name: string;
    location: string;
    landAreaSqm: number;
    managementSystem: string;
    teamPreference: Farm['teamPreference'];
    livestockTypes: string[];
  }): Promise<string> {
    const uid = assertValidId(params.uid);
    const farmId = generateId('farm');
    const batch = writeBatch(db);

    batch.set(doc(db, 'farms', farmId), {
      name: clip(params.name, BLUEPRINT_LIMITS.MAX_FARM_NAME),
      location: clip(params.location, BLUEPRINT_LIMITS.MAX_LOCATION),
      ownerId: uid,
      landAreaSqm: Math.max(0, Number(params.landAreaSqm) || 0),
      hasLand: true,
      hasCoop: false,
      hasLivestock: false,
      managementSystem: clip(params.managementSystem || 'Intensif', 80),
      teamPreference: params.teamPreference,
      livestockTypes: params.livestockTypes.slice(0, BLUEPRINT_LIMITS.MAX_LIVESTOCK_TYPES),
      planTier: 'free',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'farms', farmId, 'members', uid), {
      uid,
      farmId,
      farmOwnerId: uid,
      displayName: clip(params.displayName, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME),
      role: 'owner',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', uid), {
      activeFarmId: farmId,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      await recordAuditLog({
        farmId,
        farmOwnerId: uid,
        userId: uid,
        action: 'CREATE_FARM',
        entityType: 'farms',
        entityId: farmId,
        summary: `Menambahkan peternakan baru "${params.name}".`,
      });
      return farmId;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `farms/${farmId}`);
    }
  },

  subscribeUserFarms(uid: string, onData: (farms: Farm[]) => void): Unsubscribe {
    const path = 'farms';
    const q = query(collection(db, path), where('ownerId', '==', uid));
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Farm, 'id'>) }));
        onData(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
  },

  subscribeSubcollection<T extends { id: string }>(
    farmId: string,
    subcollectionName: string,
    filterField: 'farmOwnerId' | 'createdBy' | 'userId' | 'uid',
    filterValue: string,
    onData: (items: T[]) => void,
    orderByField = 'createdAt'
  ): Unsubscribe {
    const path = `farms/${farmId}/${subcollectionName}`;
    const q = query(
      collection(db, 'farms', farmId, subcollectionName),
      where(filterField, '==', filterValue)
    );
    const toMillis = (value: unknown): number => {
      if (!value) return 0;
      if (typeof value === 'object' && value !== null) {
        const ts = value as { toMillis?: () => number; seconds?: number };
        if (typeof ts.toMillis === 'function') return ts.toMillis();
        if (typeof ts.seconds === 'number') return ts.seconds * 1000;
      }
      if (typeof value === 'string') {
        const parsed = Date.parse(value);
        return Number.isNaN(parsed) ? 0 : parsed;
      }
      if (typeof value === 'number') return value;
      return 0;
    };
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) })) as T[];
        items.sort((a, b) => {
          const aRec = a as Record<string, unknown>;
          const bRec = b as Record<string, unknown>;
          return toMillis(bRec[orderByField]) - toMillis(aRec[orderByField]);
        });
        onData(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
  },

  // --- Coops ---
  async saveCoop(params: {
    farmId: string;
    farmOwnerId: string;
    userId: string;
    coopId?: string;
    data: Omit<Coop, 'id' | 'farmId' | 'farmOwnerId' | 'createdBy' | 'createdAt' | 'updatedAt'>;
  }): Promise<void> {
    const id = params.coopId ? assertValidId(params.coopId) : generateId('coop');
    const path = `farms/${params.farmId}/coops/${id}`;
    try {
      if (params.coopId) {
        await updateDoc(doc(db, 'farms', params.farmId, 'coops', id), {
          name: clip(params.data.name, 100),
          category: clip(params.data.category, 60),
          capacity: Math.max(1, Math.round(params.data.capacity)),
          currentCount: Math.max(0, Math.round(params.data.currentCount)),
          condition: params.data.condition,
          cleanliness: params.data.cleanliness,
          sanitationSchedule: clip(params.data.sanitationSchedule, 100),
          notes: clip(params.data.notes, 500),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'farms', params.farmId, 'coops', id), {
          farmId: params.farmId,
          farmOwnerId: params.farmOwnerId,
          name: clip(params.data.name, 100),
          category: clip(params.data.category, 60),
          capacity: Math.max(1, Math.round(params.data.capacity)),
          currentCount: Math.max(0, Math.round(params.data.currentCount)),
          condition: params.data.condition,
          cleanliness: params.data.cleanliness,
          sanitationSchedule: clip(params.data.sanitationSchedule, 100),
          notes: clip(params.data.notes, 500),
          createdBy: params.userId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await recordAuditLog({
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        userId: params.userId,
        action: params.coopId ? 'UPDATE_COOP' : 'CREATE_COOP',
        entityType: 'coops',
        entityId: id,
        summary: `${params.coopId ? 'Memperbarui' : 'Menambah'} kandang "${params.data.name}".`,
      });
    } catch (err) {
      handleFirestoreError(err, params.coopId ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  },

  async deleteCoop(farmId: string, farmOwnerId: string, userId: string, coopId: string, name: string): Promise<void> {
    const path = `farms/${farmId}/coops/${coopId}`;
    try {
      await deleteDoc(doc(db, 'farms', farmId, 'coops', coopId));
      await recordAuditLog({
        farmId,
        farmOwnerId,
        userId,
        action: 'DELETE_COOP',
        entityType: 'coops',
        entityId: coopId,
        summary: `Menghapus kandang "${name}".`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // --- Livestock Batches ---
  async saveLivestockBatch(params: {
    farmId: string;
    farmOwnerId: string;
    userId: string;
    batchId?: string;
    data: Omit<LivestockBatch, 'id' | 'farmId' | 'farmOwnerId' | 'createdBy' | 'createdAt' | 'updatedAt'>;
  }): Promise<void> {
    const id = params.batchId ? assertValidId(params.batchId) : generateId('batch');
    const path = `farms/${params.farmId}/livestock_batches/${id}`;
    try {
      if (params.batchId) {
        await updateDoc(doc(db, 'farms', params.farmId, 'livestock_batches', id), {
          coopId: clip(params.data.coopId, 128),
          name: clip(params.data.name, 120),
          category: clip(params.data.category, 60),
          customCategory: clip(params.data.customCategory, 60),
          count: Math.max(0, Math.round(params.data.count)),
          ageWeeks: Math.max(0, Math.round(params.data.ageWeeks)),
          acquiredDate: clip(params.data.acquiredDate, 20),
          acquisitionType: params.data.acquisitionType,
          status: params.data.status,
          notes: clip(params.data.notes, 500),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'farms', params.farmId, 'livestock_batches', id), {
          farmId: params.farmId,
          farmOwnerId: params.farmOwnerId,
          coopId: clip(params.data.coopId, 128),
          name: clip(params.data.name, 120),
          category: clip(params.data.category, 60),
          customCategory: clip(params.data.customCategory, 60),
          count: Math.max(0, Math.round(params.data.count)),
          ageWeeks: Math.max(0, Math.round(params.data.ageWeeks)),
          acquiredDate: clip(params.data.acquiredDate, 20),
          acquisitionType: params.data.acquisitionType,
          status: params.data.status,
          notes: clip(params.data.notes, 500),
          createdBy: params.userId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await recordAuditLog({
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        userId: params.userId,
        action: params.batchId ? 'UPDATE_LIVESTOCK' : 'CREATE_LIVESTOCK',
        entityType: 'livestock_batches',
        entityId: id,
        summary: `${params.batchId ? 'Memperbarui' : 'Menambah'} kelompok ternak "${params.data.name}" (${params.data.count} ekor).`,
      });
    } catch (err) {
      handleFirestoreError(err, params.batchId ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  },

  async deleteLivestockBatch(
    farmId: string,
    farmOwnerId: string,
    userId: string,
    batchId: string,
    name: string
  ): Promise<void> {
    const path = `farms/${farmId}/livestock_batches/${batchId}`;
    try {
      await deleteDoc(doc(db, 'farms', farmId, 'livestock_batches', batchId));
      await recordAuditLog({
        farmId,
        farmOwnerId,
        userId,
        action: 'DELETE_LIVESTOCK',
        entityType: 'livestock_batches',
        entityId: batchId,
        summary: `Menghapus kelompok ternak "${name}".`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // --- Feed Inventory & Feeding Records ---
  async saveFeedItem(params: {
    farmId: string;
    farmOwnerId: string;
    userId: string;
    feedId?: string;
    data: Omit<FeedItem, 'id' | 'farmId' | 'farmOwnerId' | 'createdBy' | 'createdAt' | 'updatedAt'>;
  }): Promise<void> {
    const id = params.feedId ? assertValidId(params.feedId) : generateId('feed');
    const path = `farms/${params.farmId}/feed_inventory/${id}`;
    try {
      if (params.feedId) {
        await updateDoc(doc(db, 'farms', params.farmId, 'feed_inventory', id), {
          name: clip(params.data.name, 100),
          category: clip(params.data.category, 60),
          stockKg: Math.max(0, Number(params.data.stockKg)),
          dailyConsumptionKg: Math.max(0, Number(params.data.dailyConsumptionKg)),
          unitPrice: Math.max(0, Number(params.data.unitPrice)),
          minThresholdKg: Math.max(0, Number(params.data.minThresholdKg)),
          supplier: clip(params.data.supplier, 100),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'farms', params.farmId, 'feed_inventory', id), {
          farmId: params.farmId,
          farmOwnerId: params.farmOwnerId,
          name: clip(params.data.name, 100),
          category: clip(params.data.category, 60),
          stockKg: Math.max(0, Number(params.data.stockKg)),
          dailyConsumptionKg: Math.max(0, Number(params.data.dailyConsumptionKg)),
          unitPrice: Math.max(0, Number(params.data.unitPrice)),
          minThresholdKg: Math.max(0, Number(params.data.minThresholdKg)),
          supplier: clip(params.data.supplier, 100),
          createdBy: params.userId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await recordAuditLog({
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        userId: params.userId,
        action: params.feedId ? 'UPDATE_FEED_STOCK' : 'CREATE_FEED_STOCK',
        entityType: 'feed_inventory',
        entityId: id,
        summary: `${params.feedId ? 'Memperbarui' : 'Menambah'} stok pakan "${params.data.name}" (${params.data.stockKg} kg).`,
      });
    } catch (err) {
      handleFirestoreError(err, params.feedId ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  },

  async logFeedingEvent(params: {
    farmId: string;
    farmOwnerId: string;
    userId: string;
    feedItem?: FeedItem;
    feedName: string;
    coopId?: string;
    batchId?: string;
    quantityKg: number;
    cost: number;
    fedAt: string;
    notes?: string;
    recordExpenseTransaction?: boolean;
  }): Promise<void> {
    const id = generateId('frec');
    const path = `farms/${params.farmId}/feed_records/${id}`;
    const batch = writeBatch(db);

    batch.set(doc(db, 'farms', params.farmId, 'feed_records', id), {
      farmId: params.farmId,
      farmOwnerId: params.farmOwnerId,
      feedId: clip(params.feedItem?.id, 128),
      feedName: clip(params.feedName, 100),
      coopId: clip(params.coopId, 128),
      batchId: clip(params.batchId, 128),
      quantityKg: Math.max(0.01, Number(params.quantityKg)),
      cost: Math.max(0, Number(params.cost)),
      fedAt: clip(params.fedAt, 32),
      notes: clip(params.notes, 400),
      createdBy: params.userId,
      createdAt: serverTimestamp(),
    });

    if (params.feedItem) {
      const nextStock = Math.max(0, Number((params.feedItem.stockKg - params.quantityKg).toFixed(2)));
      batch.update(doc(db, 'farms', params.farmId, 'feed_inventory', params.feedItem.id), {
        stockKg: nextStock,
        updatedAt: serverTimestamp(),
      });
    }

    if (params.recordExpenseTransaction && params.cost > 0) {
      const txId = generateId('tx');
      batch.set(doc(db, 'farms', params.farmId, 'transactions', txId), {
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        txType: 'pengeluaran',
        category: 'pakan',
        amount: Math.max(1, Number(params.cost)),
        description: clip(`Pemberian pakan ${params.feedName} (${params.quantityKg} kg)`, 240),
        txDate: clip(params.fedAt.slice(0, 10), 32),
        createdBy: params.userId,
        createdAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      await recordAuditLog({
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        userId: params.userId,
        action: 'LOG_FEEDING',
        entityType: 'feed_records',
        entityId: id,
        summary: `Mencatat pemberian pakan ${params.feedName} sebanyak ${params.quantityKg} kg.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  // --- Health Records ---
  async addHealthRecord(params: {
    farmId: string;
    farmOwnerId: string;
    userId: string;
    data: Omit<HealthRecord, 'id' | 'farmId' | 'farmOwnerId' | 'createdBy' | 'createdAt'>;
    batchToUpdate?: LivestockBatch;
  }): Promise<void> {
    const id = generateId('hlth');
    const path = `farms/${params.farmId}/health_records/${id}`;
    const batch = writeBatch(db);

    batch.set(doc(db, 'farms', params.farmId, 'health_records', id), {
      farmId: params.farmId,
      farmOwnerId: params.farmOwnerId,
      batchId: clip(params.data.batchId, 128),
      batchName: clip(params.data.batchName, 120),
      recordType: params.data.recordType,
      condition: clip(params.data.condition, 120),
      symptoms: clip(params.data.symptoms, 400),
      treatment: clip(params.data.treatment, 400),
      medicationName: clip(params.data.medicationName, 120),
      dosage: clip(params.data.dosage, 120),
      mortalityCount: Math.max(0, Math.round(params.data.mortalityCount)),
      cost: Math.max(0, Number(params.data.cost)),
      vetVerified: Boolean(params.data.vetVerified),
      recordedAt: clip(params.data.recordedAt, 32),
      notes: clip(params.data.notes, 400),
      createdBy: params.userId,
      createdAt: serverTimestamp(),
    });

    if (params.batchToUpdate && params.data.mortalityCount > 0 && params.batchToUpdate.status !== 'arsip') {
      const nextCount = Math.max(0, params.batchToUpdate.count - Math.round(params.data.mortalityCount));
      batch.update(doc(db, 'farms', params.farmId, 'livestock_batches', params.batchToUpdate.id), {
        count: nextCount,
        updatedAt: serverTimestamp(),
      });
    }

    if (params.data.cost > 0) {
      const txId = generateId('tx');
      batch.set(doc(db, 'farms', params.farmId, 'transactions', txId), {
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        txType: 'pengeluaran',
        category: 'obat',
        amount: Math.max(1, Number(params.data.cost)),
        description: clip(`Kesehatan (${params.data.recordType}): ${params.data.batchName}`, 240),
        txDate: clip(params.data.recordedAt.slice(0, 10), 32),
        createdBy: params.userId,
        createdAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      await recordAuditLog({
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        userId: params.userId,
        action: 'LOG_HEALTH',
        entityType: 'health_records',
        entityId: id,
        summary: `Mencatat kesehatan (${params.data.recordType}) untuk "${params.data.batchName}".`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  // --- Production Records ---
  async addProductionRecord(params: {
    farmId: string;
    farmOwnerId: string;
    userId: string;
    data: Omit<ProductionRecord, 'id' | 'farmId' | 'farmOwnerId' | 'createdBy' | 'createdAt'>;
    recordAsIncome?: boolean;
  }): Promise<void> {
    const id = generateId('prod');
    const path = `farms/${params.farmId}/production_records/${id}`;
    const batch = writeBatch(db);

    batch.set(doc(db, 'farms', params.farmId, 'production_records', id), {
      farmId: params.farmId,
      farmOwnerId: params.farmOwnerId,
      batchId: clip(params.data.batchId, 128),
      batchName: clip(params.data.batchName, 120),
      productType: params.data.productType,
      quantity: Math.max(0.01, Number(params.data.quantity)),
      unit: clip(params.data.unit, 30),
      qualityGrade: clip(params.data.qualityGrade, 30),
      estimatedValue: Math.max(0, Number(params.data.estimatedValue)),
      recordedAt: clip(params.data.recordedAt, 32),
      notes: clip(params.data.notes, 400),
      createdBy: params.userId,
      createdAt: serverTimestamp(),
    });

    if (params.recordAsIncome && params.data.estimatedValue > 0) {
      const txId = generateId('tx');
      batch.set(doc(db, 'farms', params.farmId, 'transactions', txId), {
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        txType: 'pemasukan',
        category: 'penjualan',
        amount: Math.max(1, Number(params.data.estimatedValue)),
        description: clip(
          `Penjualan ${params.data.productType} (${params.data.quantity} ${params.data.unit}) - ${params.data.batchName}`,
          240
        ),
        txDate: clip(params.data.recordedAt.slice(0, 10), 32),
        createdBy: params.userId,
        createdAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      await recordAuditLog({
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        userId: params.userId,
        action: 'LOG_PRODUCTION',
        entityType: 'production_records',
        entityId: id,
        summary: `Mencatat produksi ${params.data.productType}: ${params.data.quantity} ${params.data.unit}.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  // --- Transactions ---
  async addTransaction(params: {
    farmId: string;
    farmOwnerId: string;
    userId: string;
    data: Omit<Transaction, 'id' | 'farmId' | 'farmOwnerId' | 'createdBy' | 'createdAt'>;
  }): Promise<void> {
    const id = generateId('tx');
    const path = `farms/${params.farmId}/transactions/${id}`;
    try {
      await setDoc(doc(db, 'farms', params.farmId, 'transactions', id), {
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        txType: params.data.txType,
        category: params.data.category,
        amount: Math.max(1, Number(params.data.amount)),
        description: clip(params.data.description, 240),
        txDate: clip(params.data.txDate, 32),
        createdBy: params.userId,
        createdAt: serverTimestamp(),
      });
      await recordAuditLog({
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        userId: params.userId,
        action: 'LOG_TRANSACTION',
        entityType: 'transactions',
        entityId: id,
        summary: `Mencatat ${params.data.txType} (${params.data.category}): Rp ${params.data.amount.toLocaleString('id-ID')}.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async deleteTransaction(
    farmId: string,
    farmOwnerId: string,
    userId: string,
    txId: string,
    description: string
  ): Promise<void> {
    const path = `farms/${farmId}/transactions/${txId}`;
    try {
      await deleteDoc(doc(db, 'farms', farmId, 'transactions', txId));
      await recordAuditLog({
        farmId,
        farmOwnerId,
        userId,
        action: 'DELETE_TRANSACTION',
        entityType: 'transactions',
        entityId: txId,
        summary: `Menghapus transaksi "${description}".`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // --- Schedules ---
  async addSchedule(params: {
    farmId: string;
    farmOwnerId: string;
    userId: string;
    data: Omit<ScheduleItem, 'id' | 'farmId' | 'farmOwnerId' | 'createdBy' | 'createdAt' | 'updatedAt'>;
  }): Promise<void> {
    const id = generateId('sched');
    const path = `farms/${params.farmId}/schedules/${id}`;
    try {
      await setDoc(doc(db, 'farms', params.farmId, 'schedules', id), {
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        title: clip(params.data.title, 140),
        activityType: params.data.activityType,
        dueDate: clip(params.data.dueDate, 20),
        dueTime: clip(params.data.dueTime, 10),
        recurrence: params.data.recurrence,
        coopId: clip(params.data.coopId, 128),
        batchId: clip(params.data.batchId, 128),
        status: params.data.status,
        notes: clip(params.data.notes, 400),
        createdBy: params.userId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        userId: params.userId,
        action: 'CREATE_SCHEDULE',
        entityType: 'schedules',
        entityId: id,
        summary: `Menjadwalkan "${params.data.title}" pada ${params.data.dueDate}.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async completeSchedule(
    farmId: string,
    farmOwnerId: string,
    userId: string,
    schedule: ScheduleItem,
    status: 'completed' | 'skipped'
  ): Promise<void> {
    const path = `farms/${farmId}/schedules/${schedule.id}`;
    try {
      await updateDoc(doc(db, 'farms', farmId, 'schedules', schedule.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        farmId,
        farmOwnerId,
        userId,
        action: 'COMPLETE_SCHEDULE',
        entityType: 'schedules',
        entityId: schedule.id,
        summary: `Menandai jadwal "${schedule.title}" sebagai ${status === 'completed' ? 'selesai' : 'dilewati'}.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  // --- AI Conversations & Business Plans ---
  async addAiMessage(params: {
    farmId: string;
    farmOwnerId: string;
    userId: string;
    role: 'user' | 'assistant';
    message: string;
    dataBasis: string[];
    consentGranted: boolean;
  }): Promise<void> {
    const id = generateId('ai');
    const path = `farms/${params.farmId}/ai_conversations/${id}`;
    try {
      await setDoc(doc(db, 'farms', params.farmId, 'ai_conversations', id), {
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        userId: params.userId,
        role: params.role,
        message: clip(params.message, BLUEPRINT_LIMITS.MAX_AI_MESSAGE),
        dataBasis: params.dataBasis.map((d) => clip(d, 160)).slice(0, 10),
        consentGranted: Boolean(params.consentGranted),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async saveBusinessPlan(plan: BusinessPlan): Promise<void> {
    const id = generateId('plan');
    const path = `farms/${plan.farmId}/business_plans/${id}`;
    try {
      await setDoc(doc(db, 'farms', plan.farmId, 'business_plans', id), {
        farmId: plan.farmId,
        farmOwnerId: plan.farmOwnerId,
        userId: plan.userId,
        recommendedTypes: clip(plan.recommendedTypes, 1500),
        capitalEstimate: clip(plan.capitalEstimate, 1500),
        coopEstimate: clip(plan.coopEstimate, 1500),
        feedEstimate: clip(plan.feedEstimate, 1500),
        operationalCostEstimate: clip(plan.operationalCostEstimate, 1500),
        productionEstimate: clip(plan.productionEstimate, 1500),
        revenueProjection: clip(plan.revenueProjection, 1500),
        profitProjection: clip(plan.profitProjection, 1500),
        dailyPlan: clip(plan.dailyPlan, 2000),
        risksAndRecommendations: clip(plan.risksAndRecommendations, 2000),
        disclaimer: clip(plan.disclaimer, 500),
        generatedBy: plan.generatedBy,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  // --- Members RBAC ---
  async addOrUpdateMember(params: {
    farmId: string;
    farmOwnerId: string;
    actorUserId: string;
    memberUid: string;
    displayName: string;
    role: FarmRole;
  }): Promise<void> {
    const uid = assertValidId(params.memberUid);
    const path = `farms/${params.farmId}/members/${uid}`;
    try {
      const ref = doc(db, 'farms', params.farmId, 'members', uid);
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, {
          displayName: clip(params.displayName, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME),
          role: params.role,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          uid,
          farmId: params.farmId,
          farmOwnerId: params.farmOwnerId,
          displayName: clip(params.displayName, BLUEPRINT_LIMITS.MAX_DISPLAY_NAME),
          role: params.role,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await recordAuditLog({
        farmId: params.farmId,
        farmOwnerId: params.farmOwnerId,
        userId: params.actorUserId,
        action: 'UPDATE_MEMBER_ROLE',
        entityType: 'members',
        entityId: uid,
        summary: `Menetapkan akses anggota "${params.displayName}" sebagai ${params.role}.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },
};

export type { AiMessage, AuditLog, FarmMember };
