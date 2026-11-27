export type WorkspaceMode = 'manager' | 'employee';
export type UserRole = 'admin' | 'employee';

export const DAILY_WAGE_DEFAULT = 100000;

export const DEMO_ACCOUNTS = {
  manager: {
    label: 'Manager (Backoffice)',
    email: 'manager@karyapulse.id',
    password: 'Manager#2026',
    name: 'Andi Pratama',
    roleTitle: 'HR & Operations Manager',
    avatar: '/src/assets/images/avatar_manager_demo_1795145027199.jpg',
  },
  employee: {
    label: 'Karyawan (Mobile PWA)',
    email: 'jenni@karyapulse.id',
    password: 'Karyawan#2026',
    name: 'Jenni',
    roleTitle: 'Staff Operasional',
    avatar: '',
  },
} as const;

export interface DemoEmployeeAccount {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  aliases?: readonly string[];
  password: string;
  roleTitle: string;
  department: string;
  positionId: string;
  scheduleId: string;
  phone: string;
  address: string;
  bankName: string;
  bankAccount: string;
  joinDate: string;
  avatar: string;
  initials: string;
  accentClass: string;
}

export const DEMO_EMPLOYEE_ACCOUNTS: readonly DemoEmployeeAccount[] = [
  {
    id: 'emp-005',
    employeeCode: 'EMP-005',
    name: 'Jenni',
    email: 'jenni@karyapulse.id',
    aliases: ['jeni', 'jeni@karyapulse.id'],
    password: DEMO_ACCOUNTS.employee.password,
    roleTitle: 'Staff Operasional',
    department: 'Operasional',
    positionId: 'pos-ops',
    scheduleId: 'sched-regular',
    phone: '0812-3301-4501',
    address: 'Jl. Senopati No. 24, Jakarta Selatan',
    bankName: 'BCA',
    bankAccount: '5210-8834-12',
    joinDate: '2026-03-01',
    avatar: '',
    initials: 'JN',
    accentClass: 'bg-teal-700',
  },
  {
    id: 'emp-008',
    employeeCode: 'EMP-008',
    name: 'Nazla',
    email: 'nazla@karyapulse.id',
    password: DEMO_ACCOUNTS.employee.password,
    roleTitle: 'Analis Keuangan',
    department: 'Keuangan',
    positionId: 'pos-fin',
    scheduleId: 'sched-regular',
    phone: '0813-7745-9908',
    address: 'Jl. Panglima Polim No. 11, Jakarta Selatan',
    bankName: 'Mandiri',
    bankAccount: '1370-0442-8918',
    joinDate: '2026-03-15',
    avatar: '',
    initials: 'NZ',
    accentClass: 'bg-sky-700',
  },
  {
    id: 'emp-009',
    employeeCode: 'EMP-009',
    name: 'Bella',
    email: 'bella@karyapulse.id',
    password: DEMO_ACCOUNTS.employee.password,
    roleTitle: 'Staff Operasional',
    department: 'Operasional',
    positionId: 'pos-ops',
    scheduleId: 'sched-shift',
    phone: '0857-9012-6639',
    address: 'Jl. Radio Dalam Raya No. 88, Jakarta Selatan',
    bankName: 'BNI',
    bankAccount: '0912-3345-69',
    joinDate: '2026-04-01',
    avatar: '',
    initials: 'BL',
    accentClass: 'bg-slate-800',
  },
];

export const QUICK_DEMO_EMPLOYEES: readonly DemoEmployeeAccount[] = DEMO_EMPLOYEE_ACCOUNTS;

export function findDemoEmployeeByCredentials(
  identifier: string,
  password: string
): DemoEmployeeAccount | undefined {
  const idLower = identifier.trim().toLowerCase();
  const passTrim = password.trim();
  return DEMO_EMPLOYEE_ACCOUNTS.find(
    (item) =>
      (item.email.toLowerCase() === idLower ||
        item.name.toLowerCase() === idLower ||
        item.employeeCode.toLowerCase() === idLower ||
        Boolean(item.aliases?.some((a) => a.toLowerCase() === idLower))) &&
      item.password === passTrim
  );
}

export const FIELD_LIMITS = {
  idMax: 128,
  titleMax: 80,
  departmentMax: 80,
  descriptionMax: 300,
  nameMax: 100,
  emailMax: 150,
  phoneMax: 30,
  addressMax: 250,
  codeMax: 20,
  bankNameMax: 60,
  bankAccountMax: 40,
  locationMax: 160,
  notesMax: 200,
  reasonMax: 400,
  reviewerNoteMax: 300,
  essPasswordMax: 64,
  selfieMax: 250000,
  avatarMax: 150000,
} as const;

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  activeDemoMode: WorkspaceMode;
  linkedEmployeeId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Position {
  id: string;
  title: string;
  department: string;
  dailyRate: number;
  description: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkSchedule {
  id: string;
  name: string;
  workDays: string[];
  startTime: string;
  endTime: string;
  lateToleranceMinutes: number;
  isDefault: boolean;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Employee {
  id: string;
  ownerUid: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  positionId: string;
  positionTitle: string;
  department: string;
  scheduleId: string;
  joinDate: string; // YYYY-MM-DD
  dailyWage: number;
  bankName: string;
  bankAccount: string;
  role: 'manager' | 'employee';
  status: 'active' | 'inactive';
  avatarUrl: string;
  essPassword: string;
  essLoginEnabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  ownerUid: string;
  employeeName: string;
  employeeCode: string;
  positionTitle: string;
  dateKey: string; // YYYY-MM-DD
  checkInTime: string; // HH:mm
  checkInSelfie: string;
  checkInLocation: string;
  checkInNotes: string;
  punctuality: 'on_time' | 'late';
  checkOutTime: string; // HH:mm or ''
  checkOutSelfie: string;
  checkOutLocation: string;
  checkOutNotes: string;
  workMinutes: number;
  dailyWageEarned: number;
  status: 'checked_in' | 'checked_out';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  ownerUid: string;
  employeeName: string;
  employeeCode: string;
  positionTitle: string;
  leaveType: 'annual' | 'sick' | 'special';
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  totalDays: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  reviewerNote: string;
  reviewedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PayrollRecord {
  id: string;
  employeeId: string;
  ownerUid: string;
  employeeName: string;
  employeeCode: string;
  positionTitle: string;
  periodMonth: string; // YYYY-MM
  periodLabel: string; // e.g. 01-Nov-2026 - 30-Nov-2026
  daysPresent: number;
  dailyRate: number;
  basePay: number;
  allowance: number;
  deduction: number;
  netPay: number;
  status: 'draft' | 'paid';
  paidDate: string; // YYYY-MM-DD or ''
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
