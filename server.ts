import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = 3000;
const __dirname = path.resolve();

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseProjectId(): string {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf-8');
  const parsed = JSON.parse(raw) as FirebaseAppletConfig;
  if (!parsed.projectId) {
    throw new Error('Missing projectId in firebase-applet-config.json');
  }
  return parsed.projectId;
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    email?: string;
    emailVerified: boolean;
  };
}

async function requireVerifiedFirebaseUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Token autentikasi tidak valid.' });
      return;
    }

    const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });

    if (!payload.sub || payload.email_verified !== true) {
      res.status(403).json({ error: 'Akun belum terverifikasi email.' });
      return;
    }

    req.user = {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      emailVerified: true,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Sesi autentikasi tidak valid atau telah kedaluwarsa.' });
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeNumber(value: unknown, min = 0, max = 1_000_000_000_000): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const aiConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    res.json({ ok: true, aiConfigured });
  });

  app.post(
    '/api/notifications/digest',
    requireVerifiedFirebaseUser,
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        today?: string;
        schedules?: Array<{
          id?: string;
          title?: string;
          activityType?: string;
          dueDate?: string;
          dueTime?: string;
          status?: string;
        }>;
        feedInventory?: Array<{
          id?: string;
          name?: string;
          stockKg?: number;
          minThresholdKg?: number;
          dailyConsumptionKg?: number;
        }>;
        coops?: Array<{
          id?: string;
          name?: string;
          cleanliness?: string;
          currentCount?: number;
          capacity?: number;
        }>;
      };

      const today = sanitizeString(body.today, 20) || new Date().toISOString().slice(0, 10);
      const schedules = Array.isArray(body.schedules) ? body.schedules.slice(0, 200) : [];
      const feeds = Array.isArray(body.feedInventory) ? body.feedInventory.slice(0, 100) : [];
      const coops = Array.isArray(body.coops) ? body.coops.slice(0, 100) : [];

      const alerts: Array<{
        id: string;
        severity: 'critical' | 'warning' | 'info';
        category: 'schedule' | 'feed' | 'coop';
        title: string;
        message: string;
      }> = [];

      for (const s of schedules) {
        if (s.status !== 'pending' || !s.dueDate) continue;
        const title = sanitizeString(s.title, 120) || 'Aktivitas Peternakan';
        if (s.dueDate < today) {
          alerts.push({
            id: `sched-overdue-${sanitizeString(s.id, 64)}`,
            severity: 'critical',
            category: 'schedule',
            title: `Terlewat: ${title}`,
            message: `Jadwal jatuh tempo pada ${s.dueDate} pukul ${sanitizeString(s.dueTime, 10)}.`,
          });
        } else if (s.dueDate === today) {
          alerts.push({
            id: `sched-today-${sanitizeString(s.id, 64)}`,
            severity: 'info',
            category: 'schedule',
            title: `Hari Ini: ${title}`,
            message: `Dijadwalkan pukul ${sanitizeString(s.dueTime, 10) || '08:00'}.`,
          });
        }
      }

      for (const f of feeds) {
        const stock = sanitizeNumber(f.stockKg, 0);
        const min = sanitizeNumber(f.minThresholdKg, 0);
        const daily = sanitizeNumber(f.dailyConsumptionKg, 0);
        const name = sanitizeString(f.name, 100) || 'Pakan';
        if (stock <= min) {
          const daysLeft = daily > 0 ? Math.floor(stock / daily) : 0;
          alerts.push({
            id: `feed-low-${sanitizeString(f.id, 64)}`,
            severity: stock === 0 ? 'critical' : 'warning',
            category: 'feed',
            title: `Stok Pakan Menipis: ${name}`,
            message: `Tersisa ${stock.toFixed(1)} kg (ambang batas ${min.toFixed(1)} kg${daily > 0 ? `, estimasi cukup ${daysLeft} hari` : ''}).`,
          });
        }
      }

      for (const c of coops) {
        const name = sanitizeString(c.name, 100) || 'Kandang';
        if (c.cleanliness === 'perlu_sanitasi') {
          alerts.push({
            id: `coop-san-${sanitizeString(c.id, 64)}`,
            severity: 'warning',
            category: 'coop',
            title: `Perlu Sanitasi: ${name}`,
            message: 'Kebersihan kandang ditandai perlu sanitasi segera.',
          });
        }
        const cap = sanitizeNumber(c.capacity, 1);
        const cur = sanitizeNumber(c.currentCount, 0);
        if (cur > cap) {
          alerts.push({
            id: `coop-cap-${sanitizeString(c.id, 64)}`,
            severity: 'critical',
            category: 'coop',
            title: `Kapasitas Penuh: ${name}`,
            message: `Populasi (${cur}) melebihi kapasitas kandang (${cap}).`,
          });
        }
      }

      const severityOrder = { critical: 0, warning: 1, info: 2 };
      alerts.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

      res.json({
        generatedAt: new Date().toISOString(),
        alerts: alerts.slice(0, 15),
      });
    }
  );

  app.post(
    '/api/ai/business-planner',
    requireVerifiedFirebaseUser,
    async (req: AuthenticatedRequest, res: Response) => {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Layanan AI belum dikonfigurasi pada server (GEMINI_API_KEY belum tersedia).',
          code: 'AI_UNAVAILABLE',
        });
        return;
      }

      try {
        const body = req.body as Record<string, unknown>;
        const experienceLevel = sanitizeString(body.experienceLevel, 40) || 'pemula';
        const planningBasis = body.planningBasis === 'target' ? 'target' : 'modal';
        const livestockTypes = Array.isArray(body.livestockTypes)
          ? body.livestockTypes.map((t) => sanitizeString(t, 60)).filter(Boolean).slice(0, 12)
          : [];
        const customLivestockTypes = Array.isArray(body.customLivestockTypes)
          ? body.customLivestockTypes.map((t) => sanitizeString(t, 60)).filter(Boolean).slice(0, 8)
          : [];
        const location = sanitizeString(body.location, 160) || 'Indonesia';
        const hasLand = Boolean(body.hasLand);
        const hasCoop = Boolean(body.hasCoop);
        const hasLivestock = Boolean(body.hasLivestock);
        const initialAnimalCount = sanitizeNumber(body.initialAnimalCount, 0, 10_000_000);
        const initialCoopCount = sanitizeNumber(body.initialCoopCount, 0, 100_000);
        const landAreaSqm = sanitizeNumber(body.landAreaSqm, 0, 100_000_000);
        const managementSystem = sanitizeString(body.managementSystem, 80) || 'Intensif';
        const initialCapital = sanitizeNumber(body.initialCapital, 0);
        const feedBudget = sanitizeNumber(body.feedBudget, 0);
        const healthBudget = sanitizeNumber(body.healthBudget, 0);
        const operationalBudget = sanitizeNumber(body.operationalBudget, 0);
        const expansionBudget = sanitizeNumber(body.expansionBudget, 0);
        const targetMonthlyProfit = sanitizeNumber(body.targetMonthlyProfit, 0);
        const targetGoalNote = sanitizeString(body.targetGoalNote, 200);
        const targets = Array.isArray(body.targets)
          ? body.targets.map((t) => sanitizeString(t, 80)).filter(Boolean).slice(0, 8)
          : [];
        const teamPreference = sanitizeString(body.teamPreference, 40) || 'mandiri';

        const basisInstruction =
          planningBasis === 'target'
            ? `PENDEKATAN UTAMA: BERDASARKAN TARGET. Pengguna menentukan target terlebih dahulu (Target laba/hasil bulanan: Rp ${targetMonthlyProfit.toLocaleString('id-ID')}, Target spesifik: ${targetGoalNote || 'Belum dirinci'}, Fokus: ${targets.join(', ') || '-'}). Hitung mundur kebutuhan modal awal, skala populasi ternak, ukuran kandang, dan anggaran pakan/operasional yang diperlukan untuk mencapai target tersebut, lalu bandingkan dengan kesiapan modal awal pengguna saat ini (Rp ${initialCapital.toLocaleString('id-ID')}).`
            : `PENDEKATAN UTAMA: BERDASARKAN MODAL. Pengguna memulai dari batas modal tersedia (Rp ${initialCapital.toLocaleString('id-ID')}). Pastikan rekomendasi jenis ternak, populasi awal, ukuran kandang, dan alokasi pakan/operasional realistis dan MUAT di dalam modal tersebut.`;

        const prompt = `Anda adalah konsultan agribisnis peternakan profesional di Indonesia.
Analisis profil peternakan pengguna berikut dan hasilkan simulasi rencana bisnis yang realistis, terstruktur, jelas dalam Bahasa Indonesia, dan sepenuhnya berdasar pada angka masukan pengguna:
- Pendekatan Perencanaan: ${planningBasis === 'target' ? 'Sesuai Target' : 'Sesuai Modal'}
- Lokasi: ${location}
- Pengalaman: ${experienceLevel}
- Jenis Ternak Dipilih: ${[...livestockTypes, ...customLivestockTypes].join(', ') || 'Belum ditentukan'}
- Status Lahan: ${hasLand ? `Sudah ada (${landAreaSqm} m2)` : 'Belum ada'}
- Status Kandang: ${hasCoop ? `Sudah ada (${initialCoopCount} unit)` : 'Belum ada'}
- Status Ternak: ${hasLivestock ? `Sudah ada (${initialAnimalCount} ekor)` : 'Belum ada'}
- Sistem Pengelolaan: ${managementSystem}
- Modal Tersedia / Kesiapan Modal: Rp ${initialCapital.toLocaleString('id-ID')}
- Anggaran Pakan/bulan: Rp ${feedBudget.toLocaleString('id-ID')}
- Anggaran Obat & Vitamin/bulan: Rp ${healthBudget.toLocaleString('id-ID')}
- Anggaran Operasional/bulan: Rp ${operationalBudget.toLocaleString('id-ID')}
- Anggaran Pengembangan: Rp ${expansionBudget.toLocaleString('id-ID')}
- Target Laba/Hasil Bulanan: Rp ${targetMonthlyProfit.toLocaleString('id-ID')}
- Target Skala Produksi/Populasi: ${targetGoalNote || '-'}
- Fokus Target: ${targets.join(', ') || 'Mengelola peternakan secara efisien'}
- Pengelolaan Tim: ${teamPreference}

${basisInstruction}

Aturan Wajib:
1. Gunakan angka anggaran/target dan kapasitas pengguna sebagai dasar simulasi. Jangan mengarang klaim keuntungan pasti.
2. Jelaskan asumsi perhitungan secara singkat dan transparan di setiap poin.
3. Wajib sertakan disclaimer jelas bahwa hasil ini adalah simulasi perencanaan bisnis, bukan jaminan keuntungan atau diagnosis medis hewan.`;

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'Berikan respons JSON valid berbahasa Indonesia yang ringkas, praktis bagi peternak pemula hingga profesional, dan berhati-hati dalam proyeksi finansial.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                recommendedTypes: { type: Type.STRING },
                capitalEstimate: { type: Type.STRING },
                coopEstimate: { type: Type.STRING },
                feedEstimate: { type: Type.STRING },
                operationalCostEstimate: { type: Type.STRING },
                productionEstimate: { type: Type.STRING },
                revenueProjection: { type: Type.STRING },
                profitProjection: { type: Type.STRING },
                dailyPlan: { type: Type.STRING },
                risksAndRecommendations: { type: Type.STRING },
                disclaimer: { type: Type.STRING },
              },
              required: [
                'recommendedTypes',
                'capitalEstimate',
                'coopEstimate',
                'feedEstimate',
                'operationalCostEstimate',
                'productionEstimate',
                'revenueProjection',
                'profitProjection',
                'dailyPlan',
                'risksAndRecommendations',
                'disclaimer',
              ],
            },
          },
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          res.status(502).json({ error: 'Respons AI kosong. Silakan coba lagi.' });
          return;
        }
        const plan = JSON.parse(rawText);
        res.json({
          ...plan,
          generatedBy: 'gemini',
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal memproses AI Business Planner.';
        const status = message.includes('429') || message.includes('RESOURCE_EXHAUSTED') ? 429 : 500;
        res.status(status).json({ error: message, code: 'AI_ERROR' });
      }
    }
  );

  app.post(
    '/api/ai/assistant',
    requireVerifiedFirebaseUser,
    async (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        question?: string;
        consentGranted?: boolean;
        farmName?: string;
        farmSummary?: Record<string, unknown>;
        history?: Array<{ role?: string; message?: string }>;
      };

      if (body.consentGranted !== true) {
        res.status(403).json({
          error: 'Izin akses data peternakan diperlukan sebelum menggunakan AI Assistant.',
          code: 'CONSENT_REQUIRED',
        });
        return;
      }

      const question = sanitizeString(body.question, 1500);
      if (!question) {
        res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Layanan AI Assistant sedang tidak tersedia. Fitur pencatatan dan analitik tetap berjalan normal.',
          code: 'AI_UNAVAILABLE',
        });
        return;
      }

      try {
        const farmName = sanitizeString(body.farmName, 120) || 'Peternakan Saya';
        const farmSummaryJson = JSON.stringify(body.farmSummary ?? {}).slice(0, 6000);
        const historyText = Array.isArray(body.history)
          ? body.history
              .slice(-6)
              .map((h) => `${h.role === 'assistant' ? 'Asisten' : 'Peternak'}: ${sanitizeString(h.message, 500)}`)
              .join('\n')
          : '';

        const prompt = `Data Peternakan Aktif (${farmName}) [HANYA gunakan angka dari ringkasan ini, JANGAN mengarang angka produksi atau keuangan di luar data ini]:
${farmSummaryJson}

Riwayat Percakapan Terakhir:
${historyText || '(Belum ada riwayat)'}

Pertanyaan Peternak:
${question}

Instruksi Penting:
1. Jawab dalam Bahasa Indonesia yang jelas, ramah, dan mudah dipahami peternak.
2. Jika data suatu metrik bernilai 0 atau belum dicatat, katakan dengan jujur bahwa data belum tercatat dan sarankan pencatatan pada modul terkait.
3. Jika pertanyaan menyangkut gejala penyakit atau pengobatan, berikan panduan awal yang aman dan WAJIB tekankan bahwa diagnosis/tindakan medis harus dikonfirmasi oleh dokter hewan atau tenaga kesehatan hewan berwenang.
4. Pada field "dataBasis", cantumkan 1-5 poin singkat fakta data peternakan yang menjadi dasar jawaban Anda.`;

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'Anda adalah AI Assistant FRAMOVA. Anda dilarang mengarang angka produksi atau keuntungan tanpa dasar data pengguna. Selalu sertakan dasar data (dataBasis).',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING },
                dataBasis: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['reply', 'dataBasis'],
            },
          },
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          res.status(502).json({ error: 'Respons AI kosong.' });
          return;
        }
        const parsed = JSON.parse(rawText) as { reply?: string; dataBasis?: string[] };
        res.json({
          reply: sanitizeString(parsed.reply, 6000),
          dataBasis: Array.isArray(parsed.dataBasis)
            ? parsed.dataBasis.map((d) => sanitizeString(d, 160)).filter(Boolean).slice(0, 10)
            : [],
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal menghubungi AI Assistant.';
        const status = message.includes('429') || message.includes('RESOURCE_EXHAUSTED') ? 429 : 500;
        res.status(status).json({ error: message, code: 'AI_ERROR' });
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FRAMOVA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FRAMOVA server:', err);
  process.exit(1);
});
