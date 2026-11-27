import React, { useMemo, useState } from 'react';
import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { LeaveRequest, WorkSchedule } from '../../types/hrm';
import {
  formatDateDMY,
  formatMonthTitle,
  getCurrentMonthKey,
  getIndonesianDayShort,
  getLeaveStatusLabel,
  getLeaveTypeLabel,
  getTodayDateKey,
} from '../../utils/format';

interface LeaveCalendarProps {
  leaves: LeaveRequest[];
  schedule?: WorkSchedule;
  onSelectDateForLeave?: (dateKey: string) => void;
}

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;

function toDateKey(year: number, monthIndex0: number, day: number): string {
  const m = String(monthIndex0 + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export const LeaveCalendar: React.FC<LeaveCalendarProps> = ({
  leaves,
  schedule,
  onSelectDateForLeave,
}) => {
  const todayKey = getTodayDateKey();
  const [viewMonthKey, setViewMonthKey] = useState(() => getCurrentMonthKey());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => todayKey);

  const [viewYear, viewMonth] = useMemo(() => {
    const [y, m] = viewMonthKey.split('-').map(Number);
    return [y, m - 1];
  }, [viewMonthKey]);

  const workDaysSet = useMemo(() => {
    return new Set(schedule?.workDays || ['Sen', 'Sel', 'Rab', 'Kam', 'Jum']);
  }, [schedule]);

  // Map every dateKey (YYYY-MM-DD) in the visible month to matching leave requests
  const leavesByDate = useMemo(() => {
    const map = new Map<string, LeaveRequest[]>();
    const activeLeaves = leaves.filter((lv) => lv.status !== 'cancelled');
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dk = toDateKey(viewYear, viewMonth, day);
      const matches = activeLeaves.filter((lv) => dk >= lv.startDate && dk <= lv.endDate);
      if (matches.length > 0) {
        map.set(dk, matches);
      }
    }
    return map;
  }, [leaves, viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const jsDay = firstDayOfMonth.getDay(); // 0=Sun..6=Sat
    const mondayOffset = (jsDay + 6) % 7; // 0=Mon..6=Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{
      dateKey: string | null;
      dayNumber: number | null;
      dayShort: string;
      isWorkDay: boolean;
    }> = [];

    for (let i = 0; i < mondayOffset; i += 1) {
      cells.push({ dateKey: null, dayNumber: null, dayShort: '', isWorkDay: true });
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(viewYear, viewMonth, day);
      const dayShort = getIndonesianDayShort(d);
      cells.push({
        dateKey: toDateKey(viewYear, viewMonth, day),
        dayNumber: day,
        dayShort,
        isWorkDay: workDaysSet.has(dayShort),
      });
    }

    return cells;
  }, [viewYear, viewMonth, workDaysSet]);

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewMonthKey(getCurrentMonthKey(d));
  };

  const monthStats = useMemo(() => {
    let approvedDays = 0;
    let pendingDays = 0;
    leavesByDate.forEach((items) => {
      if (items.some((i) => i.status === 'approved')) approvedDays += 1;
      else if (items.some((i) => i.status === 'pending')) pendingDays += 1;
    });
    return { approvedDays, pendingDays };
  }, [leavesByDate]);

  const selectedDayLeaves = useMemo(() => {
    if (!selectedDateKey) return [];
    return leaves.filter(
      (lv) =>
        lv.status !== 'cancelled' &&
        selectedDateKey >= lv.startDate &&
        selectedDateKey <= lv.endDate
    );
  }, [leaves, selectedDateKey]);

  const selectedDayIsOff = useMemo(() => {
    if (!selectedDateKey) return false;
    const [y, m, d] = selectedDateKey.split('-').map(Number);
    const dayShort = getIndonesianDayShort(new Date(y, m - 1, d));
    return !workDaysSet.has(dayShort);
  }, [selectedDateKey, workDaysSet]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      {/* Header & Month Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Kalender Jadwal Cuti & Libur</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Ketuk tanggal untuk melihat rincian izin/cuti atau memilih tanggal pengajuan.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {viewMonthKey !== getCurrentMonthKey() && (
            <button
              type="button"
              onClick={() => {
                setViewMonthKey(getCurrentMonthKey());
                setSelectedDateKey(todayKey);
              }}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-teal-700 hover:bg-slate-50 min-h-[40px]"
            >
              Hari Ini
            </button>
          )}
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Bulan sebelumnya"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[92px] text-center font-mono text-sm font-bold text-slate-900 tabular-nums">
            {formatMonthTitle(viewMonthKey)}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Bulan berikutnya"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Month Summary Strip (Unboxed text with middot separators) */}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600 border-b border-slate-100 pb-3">
        <span>
          Disetujui bulan ini:{' '}
          <strong className="font-mono text-emerald-700 tabular-nums">
            {monthStats.approvedDays} hari
          </strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Menunggu persetujuan:{' '}
          <strong className="font-mono text-amber-700 tabular-nums">
            {monthStats.pendingDays} hari
          </strong>
        </span>
      </div>

      {/* Weekday Headers */}
      <div className="mt-4 grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAY_HEADERS.map((day) => (
          <div
            key={day}
            className="py-1 text-[11px] font-semibold text-slate-500"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Days Grid */}
      <div className="mt-1 grid grid-cols-7 gap-1.5">
        {calendarCells.map((cell, idx) => {
          if (!cell.dateKey || !cell.dayNumber) {
            return <div key={`empty-${idx}`} className="min-h-[44px]" />;
          }

          const dk = cell.dateKey;
          const dayLeaves = leavesByDate.get(dk) || [];
          const hasApproved = dayLeaves.some((l) => l.status === 'approved');
          const hasPending = dayLeaves.some((l) => l.status === 'pending');
          const hasRejected = dayLeaves.some((l) => l.status === 'rejected');
          const isToday = dk === todayKey;
          const isSelected = dk === selectedDateKey;

          let cellStyle = 'bg-white text-slate-800 border-slate-100 hover:border-slate-300';
          if (hasApproved) {
            cellStyle = 'bg-emerald-50 text-emerald-900 border-emerald-300 font-semibold';
          } else if (hasPending) {
            cellStyle = 'bg-amber-50 text-amber-900 border-amber-300 font-semibold';
          } else if (hasRejected) {
            cellStyle = 'bg-red-50/70 text-red-800 border-red-200';
          } else if (!cell.isWorkDay) {
            cellStyle = 'bg-slate-100/80 text-slate-400 border-transparent';
          }

          return (
            <button
              key={dk}
              type="button"
              onClick={() => setSelectedDateKey(dk)}
              aria-label={`Tanggal ${formatDateDMY(dk)}`}
              aria-pressed={isSelected}
              className={`relative flex min-h-[44px] flex-col items-center justify-center rounded-xl border text-xs font-mono tabular-nums transition-all ${cellStyle} ${
                isSelected ? 'ring-2 ring-teal-700 ring-offset-1' : ''
              } ${isToday && !isSelected ? 'ring-1 ring-slate-900' : ''}`}
            >
              <span>{cell.dayNumber}</span>
              {(hasApproved || hasPending || hasRejected) && (
                <span
                  className={`mt-0.5 h-1 w-4 rounded-xs ${
                    hasApproved
                      ? 'bg-emerald-600'
                      : hasPending
                      ? 'bg-amber-600'
                      : 'bg-red-500'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs border border-emerald-400 bg-emerald-100" />
          <span>Cuti Disetujui</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs border border-amber-400 bg-amber-100" />
          <span>Menunggu Approval</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs border border-red-300 bg-red-50" />
          <span>Ditolak</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-slate-200" />
          <span>Hari Libur Kerja</span>
        </span>
      </div>

      {/* Selected Date Detail Box */}
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-xs font-bold text-slate-900 tabular-nums">
              {formatDateDMY(selectedDateKey)}
              {selectedDateKey === todayKey ? ' (Hari Ini)' : ''}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {selectedDayLeaves.length > 0
                ? `${selectedDayLeaves.length} catatan cuti / izin pada tanggal ini`
                : selectedDayIsOff
                ? 'Hari libur rutin sesuai jadwal kerja'
                : 'Hari kerja aktif · Tidak ada jadwal cuti'}
            </p>
          </div>

          {onSelectDateForLeave && selectedDayLeaves.length === 0 && (
            <button
              type="button"
              onClick={() => onSelectDateForLeave(selectedDateKey)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 min-h-[36px]"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              <span>Pilih Tanggal Ini</span>
            </button>
          )}
        </div>

        {selectedDayLeaves.length > 0 && (
          <div className="mt-2.5 space-y-2 border-t border-slate-200/80 pt-2.5">
            {selectedDayLeaves.map((lv) => (
              <div key={lv.id} className="text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {getLeaveTypeLabel(lv.leaveType)}
                  </span>
                  <span
                    className={`font-semibold ${
                      lv.status === 'approved'
                        ? 'text-emerald-700'
                        : lv.status === 'rejected'
                        ? 'text-red-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {getLeaveStatusLabel(lv.status)}
                  </span>
                </div>
                <p className="mt-0.5 text-slate-600">{lv.reason}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
