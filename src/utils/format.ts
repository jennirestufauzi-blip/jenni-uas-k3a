const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

export function formatDateDMY(input?: string | Date | null): string {
  if (!input) return '-';
  let date: Date;
  if (input instanceof Date) {
    date = input;
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [y, m, d] = input.split('-').map(Number);
    date = new Date(y, m - 1, d);
  } else {
    date = new Date(input);
  }
  if (Number.isNaN(date.getTime())) return String(input);
  const dd = String(date.getDate()).padStart(2, '0');
  const mmm = MONTHS_SHORT[date.getMonth()];
  const yyyy = date.getFullYear();
  return `${dd}-${mmm}-${yyyy}`;
}

export function formatMonthRangeDMY(periodMonth: string): string {
  if (!/^\d{4}-\d{2}$/.test(periodMonth)) return periodMonth;
  const [y, m] = periodMonth.split('-').map(Number);
  const firstDay = new Date(y, m - 1, 1);
  const lastDay = new Date(y, m, 0);
  return `${formatDateDMY(firstDay)} - ${formatDateDMY(lastDay)}`;
}

export function formatMonthTitle(periodMonth: string): string {
  if (!/^\d{4}-\d{2}$/.test(periodMonth)) return periodMonth;
  const [y, m] = periodMonth.split('-').map(Number);
  return `${MONTHS_SHORT[m - 1]} ${y}`;
}

export function formatCurrencyIDR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

export function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getCurrentTimeHHMM(date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getIndonesianDayShort(date = new Date()): string {
  return DAYS_ID[date.getDay()];
}

export function calculateDaysBetween(startDate: string, endDate: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return 1;
  }
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const s = new Date(sy, sm - 1, sd).getTime();
  const e = new Date(ey, em - 1, ed).getTime();
  if (e < s) return 1;
  return Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
}

export function calculateWorkMinutes(checkInTime: string, checkOutTime: string): number {
  if (!checkInTime || !checkOutTime) return 0;
  const [ih, im] = checkInTime.split(':').map(Number);
  const [oh, om] = checkOutTime.split(':').map(Number);
  if ([ih, im, oh, om].some((n) => Number.isNaN(n))) return 0;
  const diff = oh * 60 + om - (ih * 60 + im);
  return Math.max(0, Math.min(1440, diff));
}

export function formatDurationMinutes(minutes: number): string {
  if (!minutes || minutes <= 0) return '0j 0m';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}j ${m}m`;
}

export function determinePunctuality(
  checkInTime: string,
  scheduleStartTime: string,
  lateToleranceMinutes: number
): 'on_time' | 'late' {
  const [ih, im] = checkInTime.split(':').map(Number);
  const [sh, sm] = scheduleStartTime.split(':').map(Number);
  if ([ih, im, sh, sm].some((n) => Number.isNaN(n))) return 'on_time';
  const checkInMinutes = ih * 60 + im;
  const deadlineMinutes = sh * 60 + sm + Math.max(0, lateToleranceMinutes);
  return checkInMinutes > deadlineMinutes ? 'late' : 'on_time';
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function sanitizeCode(value: string, maxLen = 20): string {
  return value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\-]/g, '')
    .slice(0, maxLen);
}

export function getLeaveTypeLabel(type: 'annual' | 'sick' | 'special'): string {
  switch (type) {
    case 'annual':
      return 'Cuti Tahunan';
    case 'sick':
      return 'Izin Sakit';
    case 'special':
      return 'Izin Khusus';
  }
}

export function getLeaveStatusLabel(status: 'pending' | 'approved' | 'rejected' | 'cancelled'): string {
  switch (status) {
    case 'pending':
      return 'Menunggu';
    case 'approved':
      return 'Disetujui';
    case 'rejected':
      return 'Ditolak';
    case 'cancelled':
      return 'Dibatalkan';
  }
}
