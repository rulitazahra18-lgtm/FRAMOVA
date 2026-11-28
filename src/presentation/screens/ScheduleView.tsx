import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Plus, SkipForward } from 'lucide-react';
import { useFarm } from '../../application/useFarmContext';
import { ScheduleActivityType, ScheduleRecurrence, ScheduleStatus } from '../../domain/types';
import { ACTIVITY_TYPE_LABELS, getTodayIso } from '../../domain/formatters';
import { farmRepository } from '../../infrastructure/repositories/farmRepository';
import {
  EmptyState,
  ModalSheet,
  SectionHeader,
  StatusText,
  SurfaceCard,
} from '../components/UiPrimitives';

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500 min-h-[44px]';

export function ScheduleView() {
  const { user, activeFarm, schedules, coops, batches, backendAlerts } = useFarm();
  const [filter, setFilter] = useState<'all' | ScheduleStatus>('pending');
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [activityType, setActivityType] = useState<ScheduleActivityType>('pakan');
  const [dueDate, setDueDate] = useState(getTodayIso());
  const [dueTime, setDueTime] = useState('07:30');
  const [recurrence, setRecurrence] = useState<ScheduleRecurrence>('harian');
  const [coopId, setCoopId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'all') return schedules;
    return schedules.filter((s) => s.status === filter);
  }, [schedules, filter]);

  const scheduleAlerts = useMemo(
    () => backendAlerts.filter((a) => a.category === 'schedule'),
    [backendAlerts]
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFarm || !user || !title.trim()) return;
    setSaving(true);
    try {
      await farmRepository.addSchedule({
        farmId: activeFarm.id,
        farmOwnerId: activeFarm.ownerId,
        userId: user.uid,
        data: {
          title,
          activityType,
          dueDate,
          dueTime,
          recurrence,
          coopId,
          batchId,
          status: 'pending',
          notes,
        },
      });
      setModalOpen(false);
      setTitle('');
      setNotes('');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: 'completed' | 'skipped') => {
    if (!activeFarm || !user) return;
    const item = schedules.find((s) => s.id === id);
    if (!item || item.status !== 'pending') return;
    setUpdatingId(id);
    try {
      await farmRepository.completeSchedule(
        activeFarm.id,
        activeFarm.ownerId,
        user.uid,
        item,
        nextStatus
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Kalender & Jadwal Perawatan"
        subtitle="Atur jadwal pakan, minum, vaksinasi, vitamin, sanitasi kandang, dan pemeriksaan rutin."
        action={
          <button
            type="button"
            onClick={() => {
              setDueDate(getTodayIso());
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[44px] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Jadwal
          </button>
        }
      />

      {scheduleAlerts.length > 0 && (
        <SurfaceCard className="p-4 bg-emerald-50/50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 space-y-1.5">
          <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
            Pengingat Aktif (Evaluasi Backend): {scheduleAlerts.length} jadwal memerlukan perhatian
          </div>
          <div className="text-xs text-emerald-800 dark:text-emerald-300">
            {scheduleAlerts.slice(0, 3).map((a) => a.title).join(' · ')}
          </div>
        </SurfaceCard>
      )}

      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
        {(
          [
            { id: 'pending', label: 'Menunggu' },
            { id: 'completed', label: 'Selesai' },
            { id: 'skipped', label: 'Dilewati' },
            { id: 'all', label: 'Semua' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] whitespace-nowrap ${
              filter === t.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-6 h-6" />}
          title="Tidak ada jadwal pada filter ini"
          description="Tambahkan jadwal pemberian pakan, vitamin, vaksinasi, atau pembersihan kandang secara rutin."
          actionLabel="Buat Jadwal Baru"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const statusTone =
              item.status === 'completed'
                ? 'green'
                : item.status === 'skipped'
                  ? 'slate'
                  : 'amber';
            return (
              <SurfaceCard
                key={item.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </span>
                    <StatusText
                      tone={statusTone}
                      label={
                        item.status === 'completed'
                          ? 'Selesai'
                          : item.status === 'skipped'
                            ? 'Dilewati'
                            : 'Terjadwal'
                      }
                    />
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                    <span>{ACTIVITY_TYPE_LABELS[item.activityType] ?? item.activityType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      {item.dueDate} {item.dueTime}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Pengulangan: {item.recurrence}</span>
                  </div>
                  {item.notes && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{item.notes}</p>
                  )}
                </div>

                {item.status === 'pending' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={updatingId === item.id}
                      onClick={() => void handleStatusChange(item.id, 'completed')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[40px]"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Selesai
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === item.id}
                      onClick={() => void handleStatusChange(item.id, 'skipped')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[40px]"
                    >
                      <SkipForward className="w-4 h-4" />
                      Lewati
                    </button>
                  </div>
                )}
              </SurfaceCard>
            );
          })}
        </div>
      )}

      <ModalSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tambah Jadwal Aktivitas"
      >
        <form onSubmit={(e) => void handleAdd(e)} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Judul Aktivitas
            </span>
            <input
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Pemberian Vitamin Sore Kandang A"
              className={INPUT_CLASS}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Jenis Aktivitas
              </span>
              <select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as ScheduleActivityType)}
                className={INPUT_CLASS}
              >
                <option value="pakan">Pemberian Pakan</option>
                <option value="minum">Pemberian Minum</option>
                <option value="vaksin">Vaksinasi</option>
                <option value="vitamin">Pemberian Vitamin</option>
                <option value="sanitasi">Pembersihan Kandang</option>
                <option value="pemeriksaan">Pemeriksaan Rutin</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Pengulangan
              </span>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as ScheduleRecurrence)}
                className={INPUT_CLASS}
              >
                <option value="sekali">Sekali</option>
                <option value="harian">Harian</option>
                <option value="mingguan">Mingguan</option>
                <option value="bulanan">Bulanan</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tanggal
              </span>
              <input
                required
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Jam</span>
              <input
                required
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kandang (Opsional)
              </span>
              <select
                value={coopId}
                onChange={(e) => setCoopId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Semua Kandang</option>
                {coops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Ternak (Opsional)
              </span>
              <select
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Semua Kelompok</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Catatan
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Instruksi tambahan..."
              className={INPUT_CLASS}
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 min-h-[48px]"
          >
            {saving ? 'Menyimpan...' : 'Simpan Jadwal'}
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}
