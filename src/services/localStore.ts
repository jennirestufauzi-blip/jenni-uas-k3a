import {
  AttendanceRecord,
  DAILY_WAGE_DEFAULT,
  DEMO_ACCOUNTS,
  DEMO_EMPLOYEE_ACCOUNTS,
  Employee,
  FIELD_LIMITS,
  LeaveRequest,
  PayrollRecord,
  Position,
  WorkSchedule,
  WorkspaceMode,
} from '../types/hrm';
import {
  calculateDaysBetween,
  calculateWorkMinutes,
  determinePunctuality,
  formatMonthRangeDMY,
  getCurrentTimeHHMM,
  getTodayDateKey,
  sanitizeCode,
  sanitizeText,
} from '../utils/format';

const STORAGE_DB_KEY = 'karyapulse_local_db_v1';
const STORAGE_SESSION_KEY = 'karyapulse_local_session_v1';

export interface LocalDemoSession {
  mode: WorkspaceMode;
  employeeId: string;
  email: string;
  displayName: string;
  isAdmin: boolean;
}

export interface LocalHRMDatabase {
  positions: Position[];
  workSchedules: WorkSchedule[];
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  payrollRecords: PayrollRecord[];
}

type StoreListener = () => void;
const listeners = new Set<StoreListener>();

function notifyListeners(): void {
  listeners.forEach((cb) => cb());
}

export function subscribeLocalStore(cb: StoreListener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function makeSeedSelfieSvg(initials: string, bgHex: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="${bgHex}"/><circle cx="80" cy="60" r="28" fill="#ffffff" fill-opacity="0.9"/><path d="M34 142c0-25 21-42 46-42s46 17 46 42" fill="#ffffff" fill-opacity="0.9"/><text x="80" y="68" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="bold" fill="${bgHex}">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function createInitialLocalDatabase(): LocalHRMDatabase {
  const localUid = 'local-admin-uid';
  const nowIso = new Date().toISOString();

  const positions: Position[] = [
    {
      id: 'pos-mgr',
      title: 'HR & Operations Manager',
      department: 'Manajemen & SDM',
      dailyRate: DAILY_WAGE_DEFAULT,
      description: 'Mengelola operasional SDM, jadwal kerja, persetujuan cuti, dan payroll harian.',
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'pos-ops',
      title: 'Staff Operasional',
      department: 'Operasional',
      dailyRate: DAILY_WAGE_DEFAULT,
      description: 'Pelaksana operasional lapangan & kantor harian dengan tarif Rp 100.000/hari.',
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'pos-fin',
      title: 'Analis Keuangan',
      department: 'Keuangan',
      dailyRate: DAILY_WAGE_DEFAULT,
      description: 'Pencatatan transaksi harian, rekonsiliasi payroll, dan pelaporan kas.',
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const workSchedules: WorkSchedule[] = [
    {
      id: 'sched-regular',
      name: 'Reguler Kantor (Sen - Jum)',
      workDays: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'],
      startTime: '08:00',
      endTime: '17:00',
      lateToleranceMinutes: 15,
      isDefault: true,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sched-shift',
      name: 'Operasional (Sen - Sab)',
      workDays: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
      startTime: '08:30',
      endTime: '16:30',
      lateToleranceMinutes: 10,
      isDefault: false,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const employees: Employee[] = [
    {
      id: 'emp-001',
      ownerUid: localUid,
      employeeCode: 'EMP-001',
      fullName: DEMO_ACCOUNTS.manager.name,
      email: DEMO_ACCOUNTS.manager.email,
      phone: '0812-8890-1122',
      address: 'Jl. Jend. Sudirman Kav. 52, Jakarta Selatan',
      positionId: 'pos-mgr',
      positionTitle: 'HR & Operations Manager',
      department: 'Manajemen & SDM',
      scheduleId: 'sched-regular',
      joinDate: '2025-01-15',
      dailyWage: DAILY_WAGE_DEFAULT,
      bankName: 'BCA',
      bankAccount: '8290-1122-334',
      role: 'manager',
      status: 'active',
      avatarUrl: DEMO_ACCOUNTS.manager.avatar,
      essPassword: DEMO_ACCOUNTS.manager.password,
      essLoginEnabled: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ...DEMO_EMPLOYEE_ACCOUNTS.map((preset) => ({
      id: preset.id,
      ownerUid: localUid,
      employeeCode: preset.employeeCode,
      fullName: preset.name,
      email: preset.email,
      phone: preset.phone,
      address: preset.address,
      positionId: preset.positionId,
      positionTitle: preset.roleTitle,
      department: preset.department,
      scheduleId: preset.scheduleId,
      joinDate: preset.joinDate,
      dailyWage: DAILY_WAGE_DEFAULT,
      bankName: preset.bankName,
      bankAccount: preset.bankAccount,
      role: 'employee' as const,
      status: 'active' as const,
      avatarUrl: preset.avatar,
      essPassword: preset.password,
      essLoginEnabled: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    })),
  ];

  const today = new Date();
  const seedDates: string[] = [];
  for (let offset = 1; offset <= 3; offset += 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    if (d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear()) {
      seedDates.push(getTodayDateKey(d));
    }
  }
  if (seedDates.length === 0) {
    seedDates.push('2026-11-16', '2026-11-17', '2026-11-18');
  }

  const jenniSelfie = makeSeedSelfieSvg('JN', '#0F766E');
  const nazlaSelfie = makeSeedSelfieSvg('NZ', '#0369A1');
  const bellaSelfie = makeSeedSelfieSvg('BL', '#1E293B');

  const attendanceRecords: AttendanceRecord[] = [];
  seedDates.forEach((dk, idx) => {
    attendanceRecords.push({
      id: `att-emp-005-${dk}`,
      employeeId: 'emp-005',
      ownerUid: localUid,
      employeeName: 'Jenni',
      employeeCode: 'EMP-005',
      positionTitle: 'Staff Operasional',
      dateKey: dk,
      checkInTime: idx === 1 ? '08:20' : '07:55',
      checkInSelfie: jenniSelfie,
      checkInLocation: 'Kantor Pusat Jakarta',
      checkInNotes: 'Shift pagi operasional',
      punctuality: idx === 1 ? 'late' : 'on_time',
      checkOutTime: '17:04',
      checkOutSelfie: jenniSelfie,
      checkOutLocation: 'Kantor Pusat Jakarta',
      checkOutNotes: 'Selesai tepat waktu',
      workMinutes: idx === 1 ? 524 : 549,
      dailyWageEarned: DAILY_WAGE_DEFAULT,
      status: 'checked_out',
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    attendanceRecords.push({
      id: `att-emp-008-${dk}`,
      employeeId: 'emp-008',
      ownerUid: localUid,
      employeeName: 'Nazla',
      employeeCode: 'EMP-008',
      positionTitle: 'Analis Keuangan',
      dateKey: dk,
      checkInTime: '07:52',
      checkInSelfie: nazlaSelfie,
      checkInLocation: 'Kantor Pusat Jakarta',
      checkInNotes: 'Audit harian & laporan kas',
      punctuality: 'on_time',
      checkOutTime: '17:02',
      checkOutSelfie: nazlaSelfie,
      checkOutLocation: 'Kantor Pusat Jakarta',
      checkOutNotes: 'Rekonsiliasi selesai',
      workMinutes: 550,
      dailyWageEarned: DAILY_WAGE_DEFAULT,
      status: 'checked_out',
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    if (idx < 2) {
      attendanceRecords.push({
        id: `att-emp-009-${dk}`,
        employeeId: 'emp-009',
        ownerUid: localUid,
        employeeName: 'Bella',
        employeeCode: 'EMP-009',
        positionTitle: 'Staff Operasional',
        dateKey: dk,
        checkInTime: '08:18',
        checkInSelfie: bellaSelfie,
        checkInLocation: 'Hub Operasional Selatan',
        checkInNotes: 'Persiapan operasional shift',
        punctuality: 'on_time',
        checkOutTime: '16:36',
        checkOutSelfie: bellaSelfie,
        checkOutLocation: 'Hub Operasional Selatan',
        checkOutNotes: 'Serah terima shift selesai',
        workMinutes: 498,
        dailyWageEarned: DAILY_WAGE_DEFAULT,
        status: 'checked_out',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  });

  const leaveRequests: LeaveRequest[] = [
    {
      id: 'leave-seed-001',
      employeeId: 'emp-008',
      ownerUid: localUid,
      employeeName: 'Nazla',
      employeeCode: 'EMP-008',
      positionTitle: 'Analis Keuangan',
      leaveType: 'annual',
      startDate: '2026-11-28',
      endDate: '2026-11-29',
      totalDays: 2,
      reason: 'Keperluan keluarga di luar kota',
      status: 'pending',
      reviewerNote: '',
      reviewedBy: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'leave-seed-002',
      employeeId: 'emp-005',
      ownerUid: localUid,
      employeeName: 'Jenni',
      employeeCode: 'EMP-005',
      positionTitle: 'Staff Operasional',
      leaveType: 'sick',
      startDate: '2026-11-12',
      endDate: '2026-11-12',
      totalDays: 1,
      reason: 'Pemeriksaan kesehatan rutin',
      status: 'approved',
      reviewerNote: 'Disetujui, semoga lekas pulih.',
      reviewedBy: 'Andi Pratama',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  return {
    positions,
    workSchedules,
    employees,
    attendanceRecords,
    leaveRequests,
    payrollRecords: [],
  };
}

const LEGACY_SEED_EMPLOYEE_IDS = new Set(['emp-002', 'emp-003', 'emp-004', 'emp-006', 'emp-007']);

function ensureNamedEmployeesPresent(dbData: LocalHRMDatabase): LocalHRMDatabase {
  const nowIso = new Date().toISOString();
  let changed = false;

  const filteredEmployees = dbData.employees.filter((e) => {
    if (LEGACY_SEED_EMPLOYEE_IDS.has(e.id)) {
      changed = true;
      return false;
    }
    return true;
  });

  const updatedEmployees = filteredEmployees.map((e) => {
    if (e.id === 'emp-005' && e.fullName === 'Jeni') {
      changed = true;
      return {
        ...e,
        fullName: 'Jenni',
        email: 'jenni@karyapulse.id',
        updatedAt: nowIso,
      };
    }
    return e;
  });

  const existingIds = new Set(updatedEmployees.map((e) => e.id));
  const existingEmails = new Set(updatedEmployees.map((e) => e.email.toLowerCase()));
  const existingNames = new Set(updatedEmployees.map((e) => e.fullName.toLowerCase()));

  const extraEmployees: Employee[] = [];
  DEMO_EMPLOYEE_ACCOUNTS.forEach((preset) => {
    const aliasMatched = preset.aliases?.some(
      (a) => existingEmails.has(a.toLowerCase()) || existingNames.has(a.toLowerCase())
    );
    if (
      existingIds.has(preset.id) ||
      existingEmails.has(preset.email.toLowerCase()) ||
      existingNames.has(preset.name.toLowerCase()) ||
      aliasMatched
    ) {
      return;
    }
    changed = true;
    extraEmployees.push({
      id: preset.id,
      ownerUid: 'local-admin-uid',
      employeeCode: preset.employeeCode,
      fullName: preset.name,
      email: preset.email.toLowerCase(),
      phone: preset.phone,
      address: preset.address,
      positionId: preset.positionId,
      positionTitle: preset.roleTitle,
      department: preset.department,
      scheduleId: preset.scheduleId,
      joinDate: preset.joinDate,
      dailyWage: DAILY_WAGE_DEFAULT,
      bankName: preset.bankName,
      bankAccount: preset.bankAccount,
      role: 'employee',
      status: 'active',
      avatarUrl: preset.avatar,
      essPassword: preset.password,
      essLoginEnabled: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  });

  const filteredAttendance = dbData.attendanceRecords.filter((a) => {
    if (LEGACY_SEED_EMPLOYEE_IDS.has(a.employeeId)) {
      changed = true;
      return false;
    }
    return true;
  });

  const filteredLeaves = dbData.leaveRequests
    .filter((l) => {
      if (LEGACY_SEED_EMPLOYEE_IDS.has(l.employeeId) && !l.id.startsWith('leave-seed-')) {
        changed = true;
        return false;
      }
      return true;
    })
    .map((l) => {
      if (l.id === 'leave-seed-001' && LEGACY_SEED_EMPLOYEE_IDS.has(l.employeeId)) {
        changed = true;
        return {
          ...l,
          employeeId: 'emp-008',
          employeeName: 'Nazla',
          employeeCode: 'EMP-008',
          positionTitle: 'Analis Keuangan',
          updatedAt: nowIso,
        };
      }
      if (l.id === 'leave-seed-002' && LEGACY_SEED_EMPLOYEE_IDS.has(l.employeeId)) {
        changed = true;
        return {
          ...l,
          employeeId: 'emp-005',
          employeeName: 'Jenni',
          employeeCode: 'EMP-005',
          positionTitle: 'Staff Operasional',
          updatedAt: nowIso,
        };
      }
      return l;
    });

  if (!changed) return dbData;
  return {
    ...dbData,
    employees: [...updatedEmployees, ...extraEmployees],
    attendanceRecords: filteredAttendance,
    leaveRequests: filteredLeaves,
  };
}

export function getLocalDatabase(): LocalHRMDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalHRMDatabase>;
      if (Array.isArray(parsed.positions) && Array.isArray(parsed.employees)) {
        const normalized: LocalHRMDatabase = {
          positions: parsed.positions,
          workSchedules: Array.isArray(parsed.workSchedules) ? parsed.workSchedules : [],
          employees: parsed.employees,
          attendanceRecords: Array.isArray(parsed.attendanceRecords) ? parsed.attendanceRecords : [],
          leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : [],
          payrollRecords: Array.isArray(parsed.payrollRecords) ? parsed.payrollRecords : [],
        };
        const synced = ensureNamedEmployeesPresent(normalized);
        if (synced !== normalized) {
          localStorage.setItem(STORAGE_DB_KEY, JSON.stringify(synced));
        }
        return synced;
      }
    }
  } catch {
    // Fallback to initial seed
  }
  const initial = createInitialLocalDatabase();
  try {
    localStorage.setItem(STORAGE_DB_KEY, JSON.stringify(initial));
  } catch {
    // Ignore quota errors
  }
  return initial;
}

function writeLocalDatabase(nextDb: LocalHRMDatabase): void {
  try {
    localStorage.setItem(STORAGE_DB_KEY, JSON.stringify(nextDb));
  } catch {
    // Ignore quota errors
  }
  notifyListeners();
}

export function getStoredLocalSession(): LocalDemoSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalDemoSession>;
    if (
      (parsed.mode === 'manager' || parsed.mode === 'employee') &&
      typeof parsed.employeeId === 'string' &&
      typeof parsed.email === 'string' &&
      typeof parsed.displayName === 'string'
    ) {
      return {
        mode: parsed.mode,
        employeeId: parsed.employeeId,
        email: parsed.email,
        displayName: parsed.displayName,
        isAdmin: Boolean(parsed.isAdmin),
      };
    }
  } catch {
    // Ignore malformed session
  }
  return null;
}

export function saveStoredLocalSession(session: LocalDemoSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(STORAGE_SESSION_KEY);
    } else {
      localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage error
  }
}

// ---------- LOCAL MUTATION HANDLERS FOR QUICK DEMO 1-CLICK ----------

export function localSaveEmployee(
  input: Omit<Employee, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): void {
  const db = getLocalDatabase();
  const nowIso = new Date().toISOString();
  const payload: Employee = {
    id: input.id,
    ownerUid: input.ownerUid || 'local-admin-uid',
    employeeCode: sanitizeCode(input.employeeCode, FIELD_LIMITS.codeMax),
    fullName: sanitizeText(input.fullName, FIELD_LIMITS.nameMax),
    email: sanitizeText(input.email, FIELD_LIMITS.emailMax).toLowerCase(),
    phone: sanitizeText(input.phone || '-', FIELD_LIMITS.phoneMax),
    address: sanitizeText(input.address || '-', FIELD_LIMITS.addressMax),
    positionId: input.positionId,
    positionTitle: sanitizeText(input.positionTitle, FIELD_LIMITS.titleMax),
    department: sanitizeText(input.department, FIELD_LIMITS.departmentMax),
    scheduleId: input.scheduleId,
    joinDate: input.joinDate,
    dailyWage: Math.max(0, Number(input.dailyWage) || DAILY_WAGE_DEFAULT),
    bankName: sanitizeText(input.bankName || '-', FIELD_LIMITS.bankNameMax),
    bankAccount: sanitizeText(input.bankAccount || '-', FIELD_LIMITS.bankAccountMax),
    role: input.role,
    status: input.status,
    avatarUrl: sanitizeText(input.avatarUrl || '', FIELD_LIMITS.avatarMax),
    essPassword: sanitizeText(
      input.essPassword || DEMO_ACCOUNTS.employee.password,
      FIELD_LIMITS.essPasswordMax
    ),
    essLoginEnabled: Boolean(input.essLoginEnabled),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const employees = isNew
    ? [...db.employees.filter((e) => e.id !== input.id), payload]
    : db.employees.map((e) => (e.id === input.id ? { ...e, ...payload, createdAt: e.createdAt } : e));
  writeLocalDatabase({ ...db, employees });
}

export function localUpdateOwnBiodata(
  employeeId: string,
  data: {
    phone: string;
    address: string;
    bankName: string;
    bankAccount: string;
    avatarUrl: string;
  }
): void {
  const db = getLocalDatabase();
  const nowIso = new Date().toISOString();
  const employees = db.employees.map((e) =>
    e.id === employeeId
      ? {
          ...e,
          phone: sanitizeText(data.phone || '-', FIELD_LIMITS.phoneMax),
          address: sanitizeText(data.address || '-', FIELD_LIMITS.addressMax),
          bankName: sanitizeText(data.bankName || '-', FIELD_LIMITS.bankNameMax),
          bankAccount: sanitizeText(data.bankAccount || '-', FIELD_LIMITS.bankAccountMax),
          avatarUrl: sanitizeText(data.avatarUrl || '', FIELD_LIMITS.avatarMax),
          updatedAt: nowIso,
        }
      : e
  );
  writeLocalDatabase({ ...db, employees });
}

export function localSubmitCheckIn(params: {
  employee: Employee;
  schedule?: WorkSchedule;
  selfieDataUrl: string;
  location: string;
  notes: string;
}): void {
  const db = getLocalDatabase();
  const dateKey = getTodayDateKey();
  const timeNow = getCurrentTimeHHMM();
  const attId = `att-${params.employee.id}-${dateKey}`;
  const nowIso = new Date().toISOString();

  const punctuality = determinePunctuality(
    timeNow,
    params.schedule?.startTime || '08:00',
    params.schedule?.lateToleranceMinutes ?? 15
  );

  const record: AttendanceRecord = {
    id: attId,
    employeeId: params.employee.id,
    ownerUid: params.employee.ownerUid || 'local-admin-uid',
    employeeName: sanitizeText(params.employee.fullName, FIELD_LIMITS.nameMax),
    employeeCode: sanitizeCode(params.employee.employeeCode, FIELD_LIMITS.codeMax),
    positionTitle: sanitizeText(params.employee.positionTitle, FIELD_LIMITS.titleMax),
    dateKey,
    checkInTime: timeNow,
    checkInSelfie: params.selfieDataUrl.slice(0, FIELD_LIMITS.selfieMax),
    checkInLocation: sanitizeText(params.location || 'Lokasi Perangkat', FIELD_LIMITS.locationMax),
    checkInNotes: sanitizeText(params.notes || '', FIELD_LIMITS.notesMax),
    punctuality,
    checkOutTime: '',
    checkOutSelfie: '',
    checkOutLocation: '',
    checkOutNotes: '',
    workMinutes: 0,
    dailyWageEarned: params.employee.dailyWage || DAILY_WAGE_DEFAULT,
    status: 'checked_in',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const attendanceRecords = [record, ...db.attendanceRecords.filter((a) => a.id !== attId)];
  writeLocalDatabase({ ...db, attendanceRecords });
}

export function localSubmitCheckOut(params: {
  existingRecord: AttendanceRecord;
  selfieDataUrl: string;
  location: string;
  notes: string;
}): void {
  const db = getLocalDatabase();
  const timeNow = getCurrentTimeHHMM();
  const workMinutes = calculateWorkMinutes(params.existingRecord.checkInTime, timeNow);
  const nowIso = new Date().toISOString();

  const attendanceRecords = db.attendanceRecords.map((a) =>
    a.id === params.existingRecord.id
      ? {
          ...a,
          checkOutTime: timeNow,
          checkOutSelfie: params.selfieDataUrl.slice(0, FIELD_LIMITS.selfieMax),
          checkOutLocation: sanitizeText(
            params.location || 'Lokasi Perangkat',
            FIELD_LIMITS.locationMax
          ),
          checkOutNotes: sanitizeText(params.notes || '', FIELD_LIMITS.notesMax),
          workMinutes,
          dailyWageEarned: params.existingRecord.dailyWageEarned || DAILY_WAGE_DEFAULT,
          status: 'checked_out' as const,
          updatedAt: nowIso,
        }
      : a
  );
  writeLocalDatabase({ ...db, attendanceRecords });
}

export function localSubmitLeaveRequest(params: {
  employee: Employee;
  leaveType: 'annual' | 'sick' | 'special';
  startDate: string;
  endDate: string;
  reason: string;
}): void {
  const db = getLocalDatabase();
  const leaveId = `leave-${params.employee.id}-${Date.now()}`;
  const totalDays = calculateDaysBetween(params.startDate, params.endDate);
  const nowIso = new Date().toISOString();

  const payload: LeaveRequest = {
    id: leaveId,
    employeeId: params.employee.id,
    ownerUid: params.employee.ownerUid || 'local-admin-uid',
    employeeName: sanitizeText(params.employee.fullName, FIELD_LIMITS.nameMax),
    employeeCode: sanitizeCode(params.employee.employeeCode, FIELD_LIMITS.codeMax),
    positionTitle: sanitizeText(params.employee.positionTitle, FIELD_LIMITS.titleMax),
    leaveType: params.leaveType,
    startDate: params.startDate,
    endDate: params.endDate,
    totalDays,
    reason: sanitizeText(params.reason, FIELD_LIMITS.reasonMax),
    status: 'pending',
    reviewerNote: '',
    reviewedBy: '',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  writeLocalDatabase({ ...db, leaveRequests: [payload, ...db.leaveRequests] });
}

export function localReviewLeaveRequest(params: {
  leaveId: string;
  status: 'approved' | 'rejected';
  reviewerNote: string;
  reviewedBy: string;
}): void {
  const db = getLocalDatabase();
  const nowIso = new Date().toISOString();
  const leaveRequests = db.leaveRequests.map((l) =>
    l.id === params.leaveId
      ? {
          ...l,
          status: params.status,
          reviewerNote: sanitizeText(params.reviewerNote, FIELD_LIMITS.reviewerNoteMax),
          reviewedBy: sanitizeText(params.reviewedBy, FIELD_LIMITS.nameMax),
          updatedAt: nowIso,
        }
      : l
  );
  writeLocalDatabase({ ...db, leaveRequests });
}

export function localCancelOwnLeaveRequest(leaveId: string): void {
  const db = getLocalDatabase();
  const nowIso = new Date().toISOString();
  const leaveRequests = db.leaveRequests.map((l) =>
    l.id === leaveId ? { ...l, status: 'cancelled' as const, updatedAt: nowIso } : l
  );
  writeLocalDatabase({ ...db, leaveRequests });
}
