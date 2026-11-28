import { BackendAlert, BusinessPlan, OnboardingPayload } from '../../domain/types';
import { auth } from '../firebase';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk terlebih dahulu.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export const aiClient = {
  async checkHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
    const res = await fetch('/api/health');
    if (!res.ok) {
      return { ok: false, aiConfigured: false };
    }
    return (await res.json()) as { ok: boolean; aiConfigured: boolean };
  },

  async generateBusinessPlan(
    payload: OnboardingPayload
  ): Promise<Omit<BusinessPlan, 'farmId' | 'farmOwnerId' | 'userId'>> {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/ai/business-planner', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal membuat simulasi AI Business Planner.');
    }
    return data as Omit<BusinessPlan, 'farmId' | 'farmOwnerId' | 'userId'>;
  },

  async askAssistant(params: {
    question: string;
    consentGranted: boolean;
    farmName: string;
    farmSummary: Record<string, unknown>;
    history: Array<{ role: 'user' | 'assistant'; message: string }>;
  }): Promise<{ reply: string; dataBasis: string[] }> {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/ai/assistant', {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'AI Assistant tidak tersedia saat ini.');
    }
    return data as { reply: string; dataBasis: string[] };
  },

  async fetchBackendAlerts(params: {
    today: string;
    schedules: Array<{
      id: string;
      title: string;
      activityType: string;
      dueDate: string;
      dueTime: string;
      status: string;
    }>;
    feedInventory: Array<{
      id: string;
      name: string;
      stockKg: number;
      minThresholdKg: number;
      dailyConsumptionKg: number;
    }>;
    coops: Array<{
      id: string;
      name: string;
      cleanliness: string;
      currentCount: number;
      capacity: number;
    }>;
  }): Promise<{ generatedAt: string; alerts: BackendAlert[] }> {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/notifications/digest', {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal mengevaluasi notifikasi backend.');
    }
    return data as { generatedAt: string; alerts: BackendAlert[] };
  },
};
