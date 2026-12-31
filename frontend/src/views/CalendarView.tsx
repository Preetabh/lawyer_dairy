import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from '@/lib/link';
import { AppShell } from '@/components/AppShell';
import { CustomSelect } from '@/components/CustomSelect';
import { apiFetch, toInputDate } from '@/lib/api';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Bell,
  AlertCircle,
  ArrowUpRight,
  ArrowLeft
} from 'lucide-react';

interface CalCase {
  _id: string;
  caseNumber: string;
  title: string;
  court: string;
  stage: string;
  nextHearingDate: string;
}

interface ReminderItem {
  _id: string;
  title: string;
  dueDate: string;
  dueTime: string;
  type: string;
  completed: boolean;
  notes: string;
  case?: { _id: string; caseNumber: string; title: string } | null;
}

export default function CalendarPage() {
  const now = useMemo(() => new Date(), []);
  const todayIso = toInputDate(now.toISOString());
  const [yearMonth, setYearMonth] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  );
  const [selectedIso, setSelectedIso] = useState(todayIso);
  const [calMode, setCalMode] = useState<'month' | 'week'>('month');
  const [calCases, setCalCases] = useState<CalCase[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [error, setError] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const [form, setForm] = useState({
    title: '',
    dueDate: todayIso,
    dueTime: '10:00',
    type: 'Hearing',
    notes: ''
  });
  const [saving, setSaving] = useState(false);

  const loadCalendar = useCallback(async () => {
    setError('');
    try {
      const [calData, remData] = await Promise.all([
        apiFetch<{ cases: CalCase[] }>(`/cases/calendar?month=${yearMonth}`),
        apiFetch<{ reminders: ReminderItem[] }>('/reminders')
      ]);
      setCalCases(calData.cases);
      setReminders(remData.reminders);
    } catch (err: any) {
      setError(err.message || 'Could not load calendar');
    }
  }, [yearMonth]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const shiftMonth = (delta: number) => {
    const [y, m] = yearMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setYearMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const jumpToday = () => {
    setYearMonth(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
    setSelectedIso(todayIso);
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.dueDate) return;
    setSaving(true);
    try {
      await apiFetch('/reminders', { method: 'POST', body: JSON.stringify(form) });
      setForm({
        title: '',
        dueDate: selectedIso,
        dueTime: '10:00',
        type: 'Hearing',
        notes: ''
      });
      setShowAddForm(false);
      loadCalendar();
    } catch (err: any) {
      setError(err.message || 'Could not create reminder');
    } finally {
      setSaving(false);
    }
  };

  const toggleReminder = async (id: string) => {
    try {
      await apiFetch(`/reminders/${id}/toggle`, { method: 'PATCH' });
      loadCalendar();
    } catch (err: any) {
      setError(err.message || 'Update failed');
    }
  };

  const deleteReminder = async (id: string) => {
    try {
      await apiFetch(`/reminders/${id}`, { method: 'DELETE' });
      loadCalendar();
    } catch (err: any) {
      setError(err.message || 'Delete failed');
    }
  };

  // Build Month & Week grids
  const [y, m] = yearMonth.split('-').map(Number);
  const firstDay = new Date(y, m - 1, 1).getDay();
  const daysInMonth = new Date(y, m, 0).getDate();
  const monthLabel = new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric'
  });

  const casesByIso = new Map<string, CalCase[]>();
  for (const c of calCases) {
    const iso = toInputDate(c.nextHearingDate);
    if (!casesByIso.has(iso)) casesByIso.set(iso, []);
    casesByIso.get(iso)!.push(c);
  }

  const remindersByIso = new Map<string, ReminderItem[]>();
  for (const r of reminders) {
    const iso = toInputDate(r.dueDate);
    if (!remindersByIso.has(iso)) remindersByIso.set(iso, []);
    remindersByIso.get(iso)!.push(r);
  }

  const selectedDateObj = new Date(`${selectedIso}T00:00:00`);
  const selectedLabel = Number.isNaN(selectedDateObj.getTime())
    ? selectedIso
    : selectedDateObj.toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
      });

  const weekStart = new Date(selectedDateObj);
  weekStart.setDate(selectedDateObj.getDate() - selectedDateObj.getDay());
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return d;
  });

  const dayCases = casesByIso.get(selectedIso) || [];
  const dayReminders = remindersByIso.get(selectedIso) || [];

  const calendarTopBar = (
    <div className="flex items-center justify-between gap-2 w-full min-w-0">
      <div className="flex items-center gap-2 min-w-0">
        <Link
          href="/dashboard"
          aria-label="Back to Dashboard"
          className="w-10 h-10 !min-h-0 !min-w-0 rounded-full bg-[#24375E] hover:bg-[#2F4674] border border-white/15 text-white flex items-center justify-center shrink-0 transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="min-w-0 leading-tight">
          <h1 className="text-[var(--text-heading)] font-semibold text-white truncate leading-tight">
            Calendar
          </h1>
          <p className="text-[var(--text-small)] text-[#C9A24B] tabular-nums truncate leading-tight">
            {monthLabel}
          </p>
        </div>
      </div>
      <div className="inline-flex items-center gap-0.5 rounded-full bg-[#24375E] border border-white/15 p-0.5 shrink-0">
        {(['month', 'week'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setCalMode(mode)}
            className={`min-h-[44px] px-3.5 rounded-full text-[var(--text-small)] font-semibold capitalize transition ${
              calMode === mode
                ? 'bg-[#C9A24B] text-[#1B2A4A] shadow-sm'
                : 'text-white/85 hover:text-white'
            }`}
          >
            {mode}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <AppShell topBarContent={calendarTopBar}>
      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-[14px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3.5 py-2.5 text-[var(--text-table)] text-[#B91C1C]">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column — Minimal Rounded Calendar + Day Agenda */}
        <div className="lg:col-span-7 space-y-2 min-w-0 w-full">
          {/* Minimal Month Controls (< Today >) */}
          <div className="flex items-center justify-between gap-2 px-0.5 min-w-0">
            <h2 className="nl-section-heading truncate min-w-0">{monthLabel}</h2>
            <div className="flex items-center gap-0.5 text-[#1B2A4A] shrink-0">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center hover:bg-white/80 active:scale-95 transition"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={jumpToday}
                className="min-h-[36px] px-2 rounded-full text-[var(--text-small)] font-semibold hover:bg-white/80 transition whitespace-nowrap"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center hover:bg-white/80 active:scale-95 transition"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Rounded Calendar Surface Card */}
          <div className="rounded-[20px] bg-white border border-[#E5E8EF] shadow-[0_4px_16px_rgba(27,42,74,0.055)] p-2 sm:p-3.5 overflow-hidden">
            <div className="grid grid-cols-7 text-center text-[var(--text-small)] font-semibold text-[#4B5563] uppercase mb-0.5">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                <div key={i} className="py-0.5">
                  {d}
                </div>
              ))}
            </div>

            {calMode === 'month' ? (
              <div className="grid grid-cols-7 gap-y-0.5 text-center">
                {Array.from({ length: firstDay }).map((_, i) => (
                  <div key={`empty-${i}`} className="min-h-[36px]" />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const iso = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  const isSelected = iso === selectedIso;
                  const isToday = iso === todayIso;
                  const hasCases = (casesByIso.get(iso)?.length || 0) > 0;
                  const hasRem = (remindersByIso.get(iso)?.length || 0) > 0;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => {
                        setSelectedIso(iso);
                        setForm((prev) => ({ ...prev, dueDate: iso }));
                      }}
                      className={`mx-auto w-full max-w-[36px] h-[36px] rounded-full flex flex-col items-center justify-center relative transition tabular-nums ${
                        isSelected
                          ? 'bg-[#1B2A4A] text-white font-semibold shadow-md'
                          : isToday
                          ? 'bg-[#D97706]/15 text-[#D97706] font-semibold'
                          : 'text-[#1F2937] hover:bg-[#F3F5FA]'
                      }`}
                    >
                      <span className="text-[var(--text-table)] leading-none">{day}</span>
                      {(hasCases || hasRem) && (
                        <span className="flex items-center gap-0.5 mt-0.5">
                          {hasCases && (
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: isSelected ? '#C9A24B' : '#2563EB' }}
                            />
                          )}
                          {hasRem && (
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: isSelected ? '#FFFFFF' : '#D97706' }}
                            />
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-1 text-center">
                {weekDays.map((d) => {
                  const iso = toInputDate(d.toISOString());
                  const isSelected = iso === selectedIso;
                  const hasCases = (casesByIso.get(iso)?.length || 0) > 0;
                  const hasRem = (remindersByIso.get(iso)?.length || 0) > 0;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => {
                        setSelectedIso(iso);
                        setForm((prev) => ({ ...prev, dueDate: iso }));
                      }}
                      className={`min-w-0 min-h-[60px] rounded-[16px] flex flex-col items-center justify-center gap-1 transition tabular-nums ${
                        isSelected
                          ? 'bg-[#1B2A4A] text-white font-semibold shadow-md'
                          : 'bg-[#F8F9FC] text-[#1F2937] hover:bg-[#E8ECF4]'
                      }`}
                    >
                      <span className="text-[var(--text-table)] leading-none">{d.getDate()}</span>
                      {(hasCases || hasRem) && (
                        <span className="flex items-center gap-0.5">
                          {hasCases && (
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: isSelected ? '#C9A24B' : '#2563EB' }}
                            />
                          )}
                          {hasRem && (
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: isSelected ? '#FFFFFF' : '#D97706' }}
                            />
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Open Selected-Day Agenda */}
          <div className="space-y-2 pt-0.5 min-w-0">
            <div className="flex items-center justify-between gap-2 px-0.5 min-w-0">
              <div className="min-w-0 flex-1">
                <h2 className="nl-section-heading leading-tight truncate">{selectedLabel}</h2>
                <p className="text-[var(--text-small)] text-[#4B5563] mt-0.5 tabular-nums">
                  {dayCases.length} hearing{dayCases.length === 1 ? '' : 's'} ·{' '}
                  {dayReminders.filter((r) => !r.completed).length} task
                  {dayReminders.filter((r) => !r.completed).length === 1 ? '' : 's'} due
                </p>
              </div>
              <Link
                href="/hearings/new"
                className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-full bg-white border border-[#DCE1EA] text-[var(--text-small)] font-semibold text-[#1B2A4A] hover:bg-[#F3F5FA] shadow-sm transition shrink-0 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" /> Hearing
              </Link>
            </div>

            {dayCases.length === 0 && dayReminders.length === 0 ? (
              <p className="text-[var(--text-table)] text-[#4B5563] py-4 text-center">
                Nothing scheduled for this day.
              </p>
            ) : (
              <div className="space-y-2 min-w-0">
                {dayCases.map((c) => {
                  const dObj = new Date(c.nextHearingDate);
                  const dNum = Number.isNaN(dObj.getTime())
                    ? '—'
                    : String(dObj.getDate()).padStart(2, '0');
                  const dMon = Number.isNaN(dObj.getTime())
                    ? ''
                    : dObj.toLocaleDateString('en-IN', { month: 'short' }).toLowerCase();
                  const isTodayCase = selectedIso === todayIso;
                  const isPastCase = selectedIso < todayIso;
                  return (
                    <Link
                      key={c._id}
                      href={`/cases/${c._id}`}
                      className="flex items-center gap-3 w-full min-w-0 overflow-hidden rounded-[18px] bg-white border border-[#E5E8EF] shadow-[0_4px_14px_rgba(27,42,74,0.06)] p-2.5 sm:p-3 active:scale-[0.99] transition"
                    >
                      <div className="w-[48px] h-[48px] rounded-[14px] bg-[#2563EB]/10 border border-[#2563EB]/25 flex flex-col items-center justify-center shrink-0 tabular-nums leading-tight">
                        <span className="text-[var(--text-body)] font-semibold text-[#1B2A4A]">
                          {dNum}
                        </span>
                        <span className="text-[var(--text-small)] font-normal text-[#2563EB]">
                          {dMon}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[var(--text-body)] text-[#1B2A4A] truncate">
                          {c.title}
                        </div>
                        <div className="text-[var(--text-small)] text-[#4B5563] truncate tabular-nums">
                          {c.court} · {c.stage}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[var(--text-small)] font-semibold border shrink-0 whitespace-nowrap ${
                          isPastCase
                            ? 'bg-[#B91C1C]/10 border-[#B91C1C]/25 text-[#B91C1C]'
                            : isTodayCase
                            ? 'bg-[#D97706]/10 border-[#D97706]/25 text-[#D97706]'
                            : 'bg-[#2563EB]/10 border-[#2563EB]/25 text-[#2563EB]'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{
                            backgroundColor: isPastCase
                              ? '#B91C1C'
                              : isTodayCase
                              ? '#D97706'
                              : '#2563EB'
                          }}
                        />
                        {isPastCase ? 'Missed' : isTodayCase ? 'Today' : 'Soon'}
                      </span>
                    </Link>
                  );
                })}
                {dayReminders.map((r) => (
                  <div
                    key={r._id}
                    className={`flex items-center justify-between gap-2 w-full min-w-0 overflow-hidden rounded-[18px] border p-3 ${
                      r.completed
                        ? 'bg-[#F8F9FC] border-[#E5E8EF] opacity-70'
                        : 'bg-[#D97706]/[0.05] border-[#D97706]/25 border-l-[4px] border-l-[#D97706]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleReminder(r._id)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      {r.completed ? (
                        <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#D97706] shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-[var(--text-table)] font-semibold truncate ${
                            r.completed ? 'line-through text-[#4B5563]' : 'text-[#1F2937]'
                          }`}
                        >
                          {r.title}
                        </div>
                        <div className="text-[var(--text-small)] text-[#4B5563] truncate tabular-nums">
                          {r.dueTime || '10:00'} · {r.type}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteReminder(r._id)}
                      aria-label="Delete reminder"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#4B5563] hover:text-[#B91C1C] shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column — Add Task / All Reminders */}
        <div className="lg:col-span-5 space-y-4 min-w-0 w-full">
          <div className={`nl-card p-4 sm:p-5 overflow-hidden ${showAddForm ? 'block' : 'hidden lg:block'}`}>
            <h2 className="nl-section-heading flex items-center gap-2 mb-3">
              <Plus className="w-4 h-4 text-[#1B2A4A]" />
              Add Task / Reminder
            </h2>
            <form onSubmit={handleAddReminder} className="space-y-3">
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Draft written statement"
                className="nl-input"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="date"
                  required
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  className="nl-input tabular-nums min-w-0"
                />
                <input
                  type="time"
                  value={form.dueTime}
                  onChange={(e) => setForm({ ...form, dueTime: e.target.value })}
                  className="nl-input tabular-nums min-w-0"
                />
              </div>
              <CustomSelect
                label="Reminder Type"
                value={form.type}
                onChange={(val) => setForm({ ...form, type: val })}
                options={['Hearing', 'Filing', 'Client Call', 'Fee Follow-up', 'Drafting']}
              />
              <button type="submit" disabled={saving} className="nl-btn-primary w-full">
                {saving ? 'Adding…' : 'Save Reminder'}
              </button>
            </form>
          </div>

          <div className="nl-card p-4 sm:p-5 overflow-hidden min-w-0">
            <div className="flex items-center justify-between gap-2 mb-3 min-w-0">
              <h2 className="nl-section-heading flex items-center gap-2 min-w-0 truncate">
                <Bell className="w-4 h-4 text-[#1B2A4A] shrink-0" />
                <span className="truncate">All Reminders ({reminders.length})</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="lg:hidden inline-flex items-center gap-1 min-h-[44px] px-3 rounded-full bg-[#F3F5FA] border border-[#DCE1EA] text-[var(--text-small)] font-semibold text-[#1B2A4A] shrink-0 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" /> Task
              </button>
            </div>
            {reminders.length === 0 ? (
              <p className="text-[var(--text-table)] text-[#4B5563]">No pending tasks yet.</p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-0.5 min-w-0">
                {reminders.map((r) => (
                  <div
                    key={r._id}
                    className={`flex items-center gap-2 w-full min-w-0 overflow-hidden rounded-[14px] border p-2.5 ${
                      r.completed
                        ? 'bg-[#F8F9FC] border-[#E5E8EF] opacity-70'
                        : 'bg-white border-[#E5E8EF]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleReminder(r._id)}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0"
                      aria-label={r.completed ? 'Mark pending' : 'Mark complete'}
                    >
                      {r.completed ? (
                        <CheckCircle2 className="w-5 h-5 text-[#15803D]" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#4B5563]" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-[var(--text-table)] font-semibold truncate ${
                          r.completed ? 'line-through text-[#4B5563]' : 'text-[#1F2937]'
                        }`}
                      >
                        {r.title}
                      </div>
                      <div className="text-[var(--text-small)] text-[#4B5563] truncate tabular-nums">
                        {r.dueDate ? r.dueDate.slice(0, 10) : ''} · {r.type}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteReminder(r._id)}
                      aria-label="Delete reminder"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#4B5563] hover:text-[#B91C1C] shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
