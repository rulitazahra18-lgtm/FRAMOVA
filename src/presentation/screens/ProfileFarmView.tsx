import React, { useEffect, useState } from 'react';
import { Building2, Check, LogOut, Palette, Plus, Shield, Users } from 'lucide-react';
import { useFarm } from '../../application/useFarmContext';
import { Farm, FarmRole } from '../../domain/types';
import { farmRepository } from '../../infrastructure/repositories/farmRepository';
import {
  ModalSheet,
  SectionHeader,
  StatusText,
  SurfaceCard,
  ThemeToggle,
} from '../components/UiPrimitives';

const SUBSCRIPTION_TIERS = [
  {
    name: 'Free',
    audience: 'Peternak pemula',
    desc: 'Pencatatan dasar ternak, kandang, pakan, dan jadwal.',
  },
  {
    name: 'Premium',
    audience: 'Peternak berkembang',
    desc: 'Analitik keuangan lanjutan & ekspor laporan PDF/Excel.',
  },
  {
    name: 'AI Premium',
    audience: 'Optimalisasi cerdas',
    desc: 'AI Assistant data-terintegrasi & AI Business Planner.',
  },
  {
    name: 'Business',
    audience: 'Operasional tim',
    desc: 'Multi-kandang, multi-peternakan, dan kontrol akses peran.',
  },
  {
    name: 'Enterprise',
    audience: 'Skala industri',
    desc: 'Integrasi khusus dan dukungan peternakan skala besar.',
  },
];

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500 min-h-[44px]';

export function ProfileFarmView() {
  const {
    user,
    profile,
    privateInfo,
    farms,
    activeFarm,
    members,
    auditLogs,
    setActiveFarmId,
    refreshProfile,
    logout,
  } = useFarm();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [phone, setPhone] = useState(privateInfo?.phone ?? '');
  const [location, setLocation] = useState(privateInfo?.location ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (profile?.displayName) setDisplayName(profile.displayName);
  }, [profile?.displayName]);

  useEffect(() => {
    if (privateInfo?.phone !== undefined) setPhone(privateInfo.phone);
    if (privateInfo?.location !== undefined) setLocation(privateInfo.location);
  }, [privateInfo?.phone, privateInfo?.location]);

  // New Farm modal
  const [newFarmOpen, setNewFarmOpen] = useState(false);
  const [fName, setFName] = useState('');
  const [fLoc, setFLoc] = useState('');
  const [fArea, setFArea] = useState(500);
  const [fSys, setFSys] = useState('Intensif');
  const [fTeam, setFTeam] = useState<Farm['teamPreference']>('mandiri');
  const [fType, setFType] = useState('Ayam Petelur');
  const [creatingFarm, setCreatingFarm] = useState(false);

  // Member modal
  const [memberOpen, setMemberOpen] = useState(false);
  const [mUid, setMUid] = useState('');
  const [mName, setMName] = useState('');
  const [mRole, setMRole] = useState<FarmRole>('staff');
  const [savingMember, setSavingMember] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setSavedNotice('');
    try {
      await farmRepository.updateUserProfile(user.uid, { displayName });
      await farmRepository.updateUserPrivateInfo(user.uid, { phone, location });
      await refreshProfile();
      setSavedNotice('Profil berhasil diperbarui.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !fName.trim()) return;
    setCreatingFarm(true);
    try {
      await farmRepository.createAdditionalFarm({
        uid: user.uid,
        displayName: profile?.displayName || 'Pemilik',
        name: fName,
        location: fLoc || 'Indonesia',
        landAreaSqm: fArea,
        managementSystem: fSys,
        teamPreference: fTeam,
        livestockTypes: [fType],
      });
      setNewFarmOpen(false);
      setFName('');
      setFLoc('');
    } finally {
      setCreatingFarm(false);
    }
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeFarm || !mUid.trim() || !mName.trim()) return;
    setSavingMember(true);
    try {
      await farmRepository.addOrUpdateMember({
        farmId: activeFarm.id,
        farmOwnerId: activeFarm.ownerId,
        actorUserId: user.uid,
        memberUid: mUid.trim(),
        displayName: mName.trim(),
        role: mRole,
      });
      setMemberOpen(false);
      setMUid('');
      setMName('');
    } finally {
      setSavingMember(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Profil, Multi-Peternakan & Keamanan"
        subtitle="Kelola data akun, tema tampilan, pindah atau tambah unit peternakan, atur akses tim, dan pantau log audit."
        action={
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 dark:border-red-800/70 bg-white dark:bg-slate-900 text-red-700 dark:text-red-400 text-sm font-medium hover:bg-red-50 dark:hover:bg-red-950/50 min-h-[44px]"
          >
            <LogOut className="w-4 h-4" />
            Keluar Akun
          </button>
        }
      />

      {/* Appearance / Theme Selection */}
      <SurfaceCard className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Tema Warna Aplikasi
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pilih tampilan terang untuk kondisi cerah atau gelap untuk kenyamanan mata di malam hari.
            </p>
          </div>
        </div>
        <div className="sm:w-52 shrink-0">
          <ThemeToggle variant="segmented" />
        </div>
      </SurfaceCard>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* User Profile & PII */}
        <SurfaceCard className="lg:col-span-6 p-5 space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Profil Pengguna & Kontak
          </h3>
          <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3.5">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email Terverifikasi
              </span>
              <input
                type="text"
                disabled
                value={privateInfo?.email || user?.email || ''}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-500 dark:text-slate-400 min-h-[44px]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nama Lengkap
              </span>
              <input
                required
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  No. Telepon
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Domisili
                </span>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>
            </div>
            {savedNotice && (
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {savedNotice}
              </p>
            )}
            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[44px]"
            >
              {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </form>
        </SurfaceCard>

        {/* Multi-Farm Management */}
        <SurfaceCard className="lg:col-span-6 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Daftar Peternakan ({farms.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setNewFarmOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[38px]"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Peternakan
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {farms.map((f) => {
              const isActive = f.id === activeFarm?.id;
              return (
                <div key={f.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {f.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {f.location} · {f.livestockTypes.join(', ')}
                    </div>
                  </div>
                  {isActive ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                      <Check className="w-4 h-4" />
                      Aktif
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void setActiveFarmId(f.id)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 min-h-[36px]"
                    >
                      Pilih
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </SurfaceCard>
      </div>

      {/* RBAC Team Members & Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SurfaceCard className="lg:col-span-5 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Tim & Kontrol Akses
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setMemberOpen(true)}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              + Tambah Anggota
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {members.map((m) => (
              <div key={m.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    {m.displayName}
                  </div>
                  <div className="text-xs text-slate-400 dark:text-slate-500 font-mono">
                    {m.uid.slice(0, 14)}...
                  </div>
                </div>
                <StatusText
                  tone={m.role === 'owner' ? 'green' : 'slate'}
                  label={m.role.toUpperCase()}
                />
              </div>
            ))}
          </div>
        </SurfaceCard>

        <SurfaceCard className="lg:col-span-7 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Log Audit Aktivitas Penting
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
            {auditLogs.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                Belum ada log aktivitas.
              </p>
            ) : (
              auditLogs.slice(0, 20).map((log) => (
                <div key={log.id} className="py-2.5 text-xs space-y-0.5">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {log.summary}
                  </div>
                  <div className="text-slate-400 dark:text-slate-500 font-mono">
                    {log.action} · {log.entityType}
                  </div>
                </div>
              ))
            )}
          </div>
        </SurfaceCard>
      </div>

      {/* Business Model Tiers */}
      <SurfaceCard className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Paket Layanan FRAMOVA
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Paket aktif Anda saat ini:{' '}
              <strong className="text-emerald-700 dark:text-emerald-400">
                {(profile?.planTier ?? 'free').toUpperCase()}
              </strong>
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {SUBSCRIPTION_TIERS.map((tier) => (
            <div
              key={tier.name}
              className={`p-3.5 rounded-xl border ${
                tier.name.toLowerCase() === (profile?.planTier ?? 'free')
                  ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/50'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60'
              }`}
            >
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {tier.name}
              </div>
              <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mt-0.5">
                {tier.audience}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                {tier.desc}
              </p>
            </div>
          ))}
        </div>
      </SurfaceCard>

      {/* New Farm Modal */}
      <ModalSheet
        open={newFarmOpen}
        onClose={() => setNewFarmOpen(false)}
        title="Tambah Unit Peternakan Baru"
      >
        <form onSubmit={(e) => void handleCreateFarm(e)} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Nama Peternakan
            </span>
            <input
              required
              type="text"
              value={fName}
              onChange={(e) => setFName(e.target.value)}
              placeholder="Contoh: Unit Kambing Perah Cabang 2"
              className={INPUT_CLASS}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Lokasi
              </span>
              <input
                required
                type="text"
                value={fLoc}
                onChange={(e) => setFLoc(e.target.value)}
                placeholder="Kabupaten / Kota"
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Luas Lahan (m²)
              </span>
              <input
                type="number"
                min={0}
                value={fArea}
                onChange={(e) => setFArea(Number(e.target.value))}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Komoditas Utama
              </span>
              <input
                required
                type="text"
                value={fType}
                onChange={(e) => setFType(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Pengelolaan
              </span>
              <select
                value={fTeam}
                onChange={(e) => setFTeam(e.target.value as Farm['teamPreference'])}
                className={INPUT_CLASS}
              >
                <option value="mandiri">Mandiri</option>
                <option value="keluarga">Keluarga</option>
                <option value="karyawan">Karyawan</option>
                <option value="tim">Tim</option>
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Sistem Kandang
            </span>
            <input
              type="text"
              value={fSys}
              onChange={(e) => setFSys(e.target.value)}
              className={INPUT_CLASS}
            />
          </label>
          <button
            type="submit"
            disabled={creatingFarm}
            className="w-full py-3 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[48px]"
          >
            {creatingFarm ? 'Membuat Peternakan...' : 'Buat Peternakan Baru'}
          </button>
        </form>
      </ModalSheet>

      {/* Member Modal */}
      <ModalSheet
        open={memberOpen}
        onClose={() => setMemberOpen(false)}
        title="Tambah / Atur Peran Anggota Tim"
      >
        <form onSubmit={(e) => void handleSaveMember(e)} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              UID Pengguna
            </span>
            <input
              required
              type="text"
              value={mUid}
              onChange={(e) => setMUid(e.target.value)}
              placeholder="ID unik akun anggota"
              className={`${INPUT_CLASS} font-mono`}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Nama Anggota
            </span>
            <input
              required
              type="text"
              value={mName}
              onChange={(e) => setMName(e.target.value)}
              placeholder="Contoh: Andi (Kepala Kandang)"
              className={INPUT_CLASS}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Peran Akses
            </span>
            <select
              value={mRole}
              onChange={(e) => setMRole(e.target.value as FarmRole)}
              className={INPUT_CLASS}
            >
              <option value="manager">Manager (Kelola operasional & kandang)</option>
              <option value="staff">Staff (Pencatatan harian)</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={savingMember}
            className="w-full py-3 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[48px]"
          >
            {savingMember ? 'Menyimpan...' : 'Simpan Anggota'}
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}
