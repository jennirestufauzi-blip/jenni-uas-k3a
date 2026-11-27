import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Briefcase,
  Building2,
  CalendarCheck2,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useHRM } from '../../context/HRMContext';
import {
  removeAttendance,
  removeEmployee,
  removePosition,
  removeWorkSchedule,
  reviewLeaveRequest,
  saveEmployee,
  savePayrollRecord,
  savePosition,
  saveWorkSchedule,
  updateEmployeeEssCredentials,
} from '../../services/hrmService';
import {
  AttendanceRecord,
  DAILY_WAGE_DEFAULT,
  DEMO_ACCOUNTS,
  Employee,
  LeaveRequest,
  Position,
  WorkSchedule,
} from '../../types/hrm';
import {
  formatCurrencyIDR,
  formatDateDMY,
  formatDurationMinutes,
  formatMonthRangeDMY,
  formatMonthTitle,
  getCurrentMonthKey,
  getLeaveStatusLabel,
  getLeaveTypeLabel,
  getTodayDateKey,
} from '../../utils/format';
import { PWAInstallButton } from '../PWAInstallButton';

type BackofficeSection = 'dashboard' | 'karyawan' | 'jadwal' | 'kehadiran' | 'payroll';
type KaryawanSubTab = 'list' | 'positions';
type KehadiranSubTab = 'attendance' | 'leave';

const ALL_DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export const BackofficePanel: React.FC = () => {
  const {
    firebaseUser,
    isCloudSynced,
    syncingCloud,
    cloudSyncNotice,
    clearCloudSyncNotice,
    authError,
    clearAuthError,
    forceSyncToCloud,
    isAdmin,
    positions,
    workSchedules,
    employees,
    attendanceRecords,
    leaveRequests,
    payrollRecords,
    switchWorkspaceMode,
    loginWithGoogle,
    logout,
    dataLoading,
  } = useHRM();

  const [section, setSection] = useState<BackofficeSection>('dashboard');
  const [karyawanSub, setKaryawanSub] = useState<KaryawanSubTab>('list');
  const [kehadiranSub, setKehadiranSub] = useState<KehadiranSubTab>('attendance');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Filters
  const [empSearch, setEmpSearch] = useState('');
  const [empStatusFilter, setEmpStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [attDateFilter, setAttDateFilter] = useState('');
  const [attSearch, setAttSearch] = useState('');
  const [leaveFilter, setLeaveFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [payrollMonth, setPayrollMonth] = useState(() => getCurrentMonthKey());

  // Payroll local adjustments before saving
  const [payrollEdits, setPayrollEdits] = useState<
    Record<string, { allowance: number; deduction: number; notes: string }>
  >({});

  // Modals
  const [empModal, setEmpModal] = useState<{ open: boolean; editing: Employee | null }>({
    open: false,
    editing: null,
  });
  const [posModal, setPosModal] = useState<{ open: boolean; editing: Position | null }>({
    open: false,
    editing: null,
  });
  const [schedModal, setSchedModal] = useState<{ open: boolean; editing: WorkSchedule | null }>({
    open: false,
    editing: null,
  });
  const [selfieModal, setSelfieModal] = useState<AttendanceRecord | null>(null);
  const [leaveReviewModal, setLeaveReviewModal] = useState<LeaveRequest | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [essCredModal, setEssCredModal] = useState<Employee | null>(null);
  const [essEmail, setEssEmail] = useState('');
  const [essPassword, setEssPassword] = useState('');
  const [essEnabled, setEssEnabled] = useState(true);
  const [showEssModalPass, setShowEssModalPass] = useState(false);

  // Form states for Employee Modal
  const [fEmpCode, setFEmpCode] = useState('');
  const [fEmpName, setFEmpName] = useState('');
  const [fEmpEmail, setFEmpEmail] = useState('');
  const [fEmpPhone, setFEmpPhone] = useState('');
  const [fEmpAddress, setFEmpAddress] = useState('');
  const [fEmpPosId, setFEmpPosId] = useState('');
  const [fEmpSchedId, setFEmpSchedId] = useState('');
  const [fEmpJoinDate, setFEmpJoinDate] = useState('');
  const [fEmpWage, setFEmpWage] = useState(String(DAILY_WAGE_DEFAULT));
  const [fEmpBank, setFEmpBank] = useState('BCA');
  const [fEmpAcc, setFEmpAcc] = useState('');
  const [fEmpRole, setFEmpRole] = useState<'employee' | 'manager'>('employee');
  const [fEmpStatus, setFEmpStatus] = useState<'active' | 'inactive'>('active');
  const [fEmpEssPass, setFEmpEssPass] = useState<string>(DEMO_ACCOUNTS.employee.password);
  const [fEmpEssEnabled, setFEmpEssEnabled] = useState(true);
  const [showEmpEssPass, setShowEmpEssPass] = useState(false);

  // Form states for Position Modal
  const [fPosTitle, setFPosTitle] = useState('');
  const [fPosDept, setFPosDept] = useState('');
  const [fPosRate, setFPosRate] = useState(String(DAILY_WAGE_DEFAULT));
  const [fPosDesc, setFPosDesc] = useState('');
  const [fPosActive, setFPosActive] = useState(true);

  // Form states for Schedule Modal
  const [fSchedName, setFSchedName] = useState('');
  const [fSchedDays, setFSchedDays] = useState<string[]>(['Sen', 'Sel', 'Rab', 'Kam', 'Jum']);
  const [fSchedStart, setFSchedStart] = useState('08:00');
  const [fSchedEnd, setFSchedEnd] = useState('17:00');
  const [fSchedTol, setFSchedTol] = useState('15');
  const [fSchedDefault, setFSchedDefault] = useState(false);
  const [fSchedActive, setFSchedActive] = useState(true);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const todayKey = getTodayDateKey();
  const currentMonthKey = getCurrentMonthKey();

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === 'active'),
    [employees]
  );

  const todayCheckIns = useMemo(
    () => attendanceRecords.filter((a) => a.dateKey === todayKey),
    [attendanceRecords, todayKey]
  );

  const pendingLeaves = useMemo(
    () => leaveRequests.filter((l) => l.status === 'pending'),
    [leaveRequests]
  );

  const monthAttendanceTotalPay = useMemo(() => {
    return attendanceRecords
      .filter((a) => a.dateKey.startsWith(currentMonthKey))
      .reduce((sum, a) => sum + (a.dailyWageEarned || DAILY_WAGE_DEFAULT), 0);
  }, [attendanceRecords, currentMonthKey]);

  const filteredEmployees = useMemo(() => {
    return employees.filter((e) => {
      if (empStatusFilter !== 'all' && e.status !== empStatusFilter) return false;
      if (empSearch.trim()) {
        const q = empSearch.toLowerCase();
        return (
          e.fullName.toLowerCase().includes(q) ||
          e.employeeCode.toLowerCase().includes(q) ||
          e.positionTitle.toLowerCase().includes(q) ||
          e.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [employees, empStatusFilter, empSearch]);

  const filteredAttendance = useMemo(() => {
    return attendanceRecords.filter((a) => {
      if (attDateFilter && a.dateKey !== attDateFilter) return false;
      if (attSearch.trim()) {
        const q = attSearch.toLowerCase();
        return (
          a.employeeName.toLowerCase().includes(q) ||
          a.employeeCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [attendanceRecords, attDateFilter, attSearch]);

  const filteredLeaves = useMemo(() => {
    return leaveRequests.filter((l) => (leaveFilter === 'all' ? true : l.status === leaveFilter));
  }, [leaveRequests, leaveFilter]);

  const monthOptions = useMemo(() => {
    const opts: string[] = [];
    const base = new Date();
    for (let i = 0; i < 6; i += 1) {
      const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
      opts.push(getCurrentMonthKey(d));
    }
    return opts;
  }, []);

  const payrollRows = useMemo(() => {
    return employees.map((emp) => {
      const monthAtt = attendanceRecords.filter(
        (a) => a.employeeId === emp.id && a.dateKey.startsWith(payrollMonth)
      );
      const daysPresent = monthAtt.length;
      const dailyRate = emp.dailyWage || DAILY_WAGE_DEFAULT;
      const basePay = daysPresent * dailyRate;
      const existingRecord = payrollRecords.find(
        (p) => p.employeeId === emp.id && p.periodMonth === payrollMonth
      );
      const localEdit = payrollEdits[emp.id];
      const allowance = localEdit ? localEdit.allowance : existingRecord?.allowance ?? 0;
      const deduction = localEdit ? localEdit.deduction : existingRecord?.deduction ?? 0;
      const notes = localEdit ? localEdit.notes : existingRecord?.notes ?? '';
      const netPay = Math.max(0, basePay + allowance - deduction);
      return {
        employee: emp,
        daysPresent,
        dailyRate,
        basePay,
        allowance,
        deduction,
        netPay,
        notes,
        existingRecord,
      };
    });
  }, [employees, attendanceRecords, payrollRecords, payrollMonth, payrollEdits]);

  const totalPayrollMonthly = useMemo(
    () => payrollRows.reduce((sum, r) => sum + r.netPay, 0),
    [payrollRows]
  );

  // Open Employee Modal
  const openEmployeeModal = (emp: Employee | null) => {
    setErrorBanner(null);
    setShowEmpEssPass(false);
    if (emp) {
      setFEmpCode(emp.employeeCode);
      setFEmpName(emp.fullName);
      setFEmpEmail(emp.email);
      setFEmpPhone(emp.phone);
      setFEmpAddress(emp.address);
      setFEmpPosId(emp.positionId);
      setFEmpSchedId(emp.scheduleId);
      setFEmpJoinDate(emp.joinDate);
      setFEmpWage(String(emp.dailyWage));
      setFEmpBank(emp.bankName);
      setFEmpAcc(emp.bankAccount);
      setFEmpRole(emp.role);
      setFEmpStatus(emp.status);
      setFEmpEssPass(emp.essPassword || DEMO_ACCOUNTS.employee.password);
      setFEmpEssEnabled(emp.essLoginEnabled ?? true);
    } else {
      const nextNum = String(employees.length + 1).padStart(3, '0');
      const firstPos = positions[0];
      const defSched = workSchedules.find((s) => s.isDefault) || workSchedules[0];
      setFEmpCode(`EMP-${nextNum}`);
      setFEmpName('');
      setFEmpEmail('');
      setFEmpPhone('');
      setFEmpAddress('');
      setFEmpPosId(firstPos?.id || '');
      setFEmpSchedId(defSched?.id || '');
      setFEmpJoinDate(todayKey);
      setFEmpWage(String(firstPos?.dailyRate ?? DAILY_WAGE_DEFAULT));
      setFEmpBank('BCA');
      setFEmpAcc('');
      setFEmpRole('employee');
      setFEmpStatus('active');
      setFEmpEssPass(DEMO_ACCOUNTS.employee.password);
      setFEmpEssEnabled(true);
    }
    setEmpModal({ open: true, editing: emp });
  };

  const openEssCredentialsModal = (emp: Employee) => {
    setEssEmail(emp.email);
    setEssPassword(emp.essPassword || DEMO_ACCOUNTS.employee.password);
    setEssEnabled(emp.essLoginEnabled ?? true);
    setShowEssModalPass(false);
    setEssCredModal(emp);
  };

  const handleSaveEssCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!essCredModal) return;
    await updateEmployeeEssCredentials(essCredModal.id, {
      email: essEmail,
      essPassword,
      essLoginEnabled: essEnabled,
    });
    setEssCredModal(null);
    showToast(`Pengaturan login ESS ${essCredModal.fullName} disimpan.`);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const pos = positions.find((p) => p.id === fEmpPosId) || positions[0];
    const sched = workSchedules.find((s) => s.id === fEmpSchedId) || workSchedules[0];
    if (!pos || !sched) {
      setErrorBanner('Buat minimal satu Jabatan dan Jadwal Kerja sebelum menambahkan karyawan.');
      return;
    }

    const editing = empModal.editing;
    const id = editing ? editing.id : `emp-${Date.now()}`;
    await saveEmployee(
      {
        id,
        ownerUid: editing ? editing.ownerUid : firebaseUser.uid,
        employeeCode: fEmpCode,
        fullName: fEmpName,
        email: fEmpEmail,
        phone: fEmpPhone,
        address: fEmpAddress,
        positionId: pos.id,
        positionTitle: pos.title,
        department: pos.department,
        scheduleId: sched.id,
        joinDate: fEmpJoinDate || todayKey,
        dailyWage: Number(fEmpWage) || DAILY_WAGE_DEFAULT,
        bankName: fEmpBank,
        bankAccount: fEmpAcc,
        role: fEmpRole,
        status: fEmpStatus,
        avatarUrl: editing?.avatarUrl || '',
        essPassword: fEmpEssPass || DEMO_ACCOUNTS.employee.password,
        essLoginEnabled: fEmpEssEnabled,
      },
      !editing
    );
    setEmpModal({ open: false, editing: null });
    showToast(editing ? 'Data karyawan & ESS diperbarui.' : 'Karyawan baru berhasil ditambahkan.');
  };

  // Open Position Modal
  const openPositionModal = (pos: Position | null) => {
    if (pos) {
      setFPosTitle(pos.title);
      setFPosDept(pos.department);
      setFPosRate(String(pos.dailyRate));
      setFPosDesc(pos.description);
      setFPosActive(pos.isActive);
    } else {
      setFPosTitle('');
      setFPosDept('');
      setFPosRate(String(DAILY_WAGE_DEFAULT));
      setFPosDesc('');
      setFPosActive(true);
    }
    setPosModal({ open: true, editing: pos });
  };

  const handleSavePosition = async (e: React.FormEvent) => {
    e.preventDefault();
    const editing = posModal.editing;
    const id = editing ? editing.id : `pos-${Date.now()}`;
    await savePosition(
      {
        id,
        title: fPosTitle,
        department: fPosDept,
        dailyRate: Number(fPosRate) || DAILY_WAGE_DEFAULT,
        description: fPosDesc,
        isActive: fPosActive,
      },
      !editing
    );
    setPosModal({ open: false, editing: null });
    showToast(editing ? 'Data jabatan diperbarui.' : 'Jabatan baru berhasil ditambahkan.');
  };

  // Open Schedule Modal
  const openScheduleModal = (sched: WorkSchedule | null) => {
    if (sched) {
      setFSchedName(sched.name);
      setFSchedDays(sched.workDays);
      setFSchedStart(sched.startTime);
      setFSchedEnd(sched.endTime);
      setFSchedTol(String(sched.lateToleranceMinutes));
      setFSchedDefault(sched.isDefault);
      setFSchedActive(sched.isActive);
    } else {
      setFSchedName('');
      setFSchedDays(['Sen', 'Sel', 'Rab', 'Kam', 'Jum']);
      setFSchedStart('08:00');
      setFSchedEnd('17:00');
      setFSchedTol('15');
      setFSchedDefault(false);
      setFSchedActive(true);
    }
    setSchedModal({ open: true, editing: sched });
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const editing = schedModal.editing;
    const id = editing ? editing.id : `sched-${Date.now()}`;
    await saveWorkSchedule(
      {
        id,
        name: fSchedName,
        workDays: fSchedDays.length > 0 ? fSchedDays : ['Sen'],
        startTime: fSchedStart,
        endTime: fSchedEnd,
        lateToleranceMinutes: Number(fSchedTol) || 0,
        isDefault: fSchedDefault,
        isActive: fSchedActive,
      },
      !editing
    );
    setSchedModal({ open: false, editing: null });
    showToast(editing ? 'Jadwal kerja diperbarui.' : 'Jadwal kerja baru ditambahkan.');
  };

  const handleReviewLeave = async (status: 'approved' | 'rejected') => {
    if (!leaveReviewModal) return;
    await reviewLeaveRequest({
      leaveId: leaveReviewModal.id,
      status,
      reviewerNote: reviewNote || (status === 'approved' ? 'Disetujui Manager.' : 'Ditolak Manager.'),
      reviewedBy: firebaseUser?.displayName || DEMO_ACCOUNTS.manager.name,
    });
    setLeaveReviewModal(null);
    setReviewNote('');
    showToast(
      status === 'approved' ? 'Pengajuan cuti disetujui.' : 'Pengajuan cuti ditolak.'
    );
  };

  const handleProcessPayroll = async (
    row: (typeof payrollRows)[number],
    status: 'draft' | 'paid'
  ) => {
    await savePayrollRecord({
      employee: row.employee,
      periodMonth: payrollMonth,
      daysPresent: row.daysPresent,
      allowance: row.allowance,
      deduction: row.deduction,
      status,
      notes: row.notes,
      isExisting: Boolean(row.existingRecord),
    });
    showToast(
      status === 'paid'
        ? `Payroll ${row.employee.fullName} ditandai Dibayar.`
        : `Draft payroll ${row.employee.fullName} disimpan.`
    );
  };

  const exportAttendanceCSV = () => {
    const header = [
      'Tanggal',
      'Kode',
      'Nama',
      'Jabatan',
      'Clock-in',
      'Clock-out',
      'Durasi (Menit)',
      'Ketepatan',
      'Upah Harian',
    ];
    const rows = filteredAttendance.map((a) => [
      formatDateDMY(a.dateKey),
      a.employeeCode,
      `"${a.employeeName}"`,
      `"${a.positionTitle}"`,
      a.checkInTime,
      a.checkOutTime || '-',
      String(a.workMinutes),
      a.punctuality === 'on_time' ? 'Tepat Waktu' : 'Terlambat',
      String(a.dailyWageEarned),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kehadiran-karyapulse-${todayKey}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportPayrollCSV = () => {
    const header = [
      'Periode',
      'Kode',
      'Nama',
      'Jabatan',
      'Hari Masuk',
      'Tarif Harian',
      'Gaji Pokok',
      'Tunjangan',
      'Potongan',
      'Total Bersih',
      'Status',
    ];
    const rows = payrollRows.map((r) => [
      formatMonthTitle(payrollMonth),
      r.employee.employeeCode,
      `"${r.employee.fullName}"`,
      `"${r.employee.positionTitle}"`,
      String(r.daysPresent),
      String(r.dailyRate),
      String(r.basePay),
      String(r.allowance),
      String(r.deduction),
      String(r.netPay),
      r.existingRecord?.status === 'paid' ? 'Dibayar' : r.existingRecord ? 'Draft' : 'Belum Diproses',
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `payroll-karyapulse-${payrollMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const navItems: {
    id: BackofficeSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'karyawan', label: 'Karyawan & Jabatan', icon: Users },
    { id: 'jadwal', label: 'Hari & Jam Kerja', icon: Clock },
    {
      id: 'kehadiran',
      label: 'Kehadiran & Cuti',
      icon: CalendarCheck2,
      badge: pendingLeaves.length || undefined,
    },
    { id: 'payroll', label: 'Payroll Harian', icon: Wallet },
  ];

  const sectionTitle = navItems.find((n) => n.id === section)?.label || 'Ringkasan';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans selection:bg-teal-100 selection:text-teal-900">
      {/* Full-Width Sticky Top Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 lg:px-6 py-2.5 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-slate-800 to-teal-700 flex items-center justify-center text-white shadow-xs font-bold text-sm tracking-tighter">
              K
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-slate-900 tracking-tight text-base whitespace-nowrap">
                Karya<span className="text-teal-700">Pulse</span>
              </span>
              <span className="text-xs text-slate-500 font-medium hidden sm:inline">
                Sistem Manajemen SDM
              </span>
            </div>
          </div>

          {/* Center Workspace Switcher */}
          <div className="hidden md:flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
            <button
              type="button"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-xs whitespace-nowrap cursor-pointer"
            >
              <Building2 className="w-3.5 h-3.5 text-teal-700" />
              <span>Web Back Office</span>
            </button>
            <button
              type="button"
              onClick={() => switchWorkspaceMode('employee')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-600 hover:text-slate-900 transition-all whitespace-nowrap cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-teal-700" />
              <span>Aplikasi Mobile Karyawan</span>
            </button>
          </div>

          {/* Right Profile & Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden xl:inline font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
              {formatDateDMY(todayKey)}
            </span>
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
            {isCloudSynced ? (
              <button
                type="button"
                onClick={() => void forceSyncToCloud()}
                disabled={syncingCloud}
                title="Klik untuk sinkronisasi ulang data ke Firebase Firestore"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <Cloud className="w-3.5 h-3.5 text-emerald-700" />
                <span>{syncingCloud ? 'Menyinkronkan...' : 'Firebase Online'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => loginWithGoogle('manager')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5 text-amber-700" />
                <span>Mode Lokal · Hubungkan Firebase</span>
              </button>
            )}
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <img
                src={DEMO_ACCOUNTS.manager.avatar}
                alt="Avatar Manager"
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
              />
              <div className="hidden lg:block text-left">
                <p className="text-xs font-bold text-slate-900 leading-tight whitespace-nowrap">
                  {firebaseUser?.displayName || DEMO_ACCOUNTS.manager.name}
                </p>
                <p className="text-[10px] text-teal-700 font-semibold leading-tight">
                  {isAdmin ? 'Manager' : 'Preview'}
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Keluar"
                aria-label="Keluar"
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-full bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="font-display text-lg font-extrabold text-slate-900">
                Karya<span className="text-teal-700">Pulse</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1" aria-label="Menu Backoffice Mobile">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full min-h-[44px] flex items-center justify-between rounded-lg px-3.5 py-2 text-xs font-semibold ${
                      active
                        ? 'bg-slate-100 text-slate-900 border border-slate-200 font-bold'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className={`w-4 h-4 ${active ? 'text-teal-700' : 'text-slate-500'}`} />
                      <span>{item.label}</span>
                    </div>
                    {item.badge ? (
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 tabular-nums">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-2">
              {isCloudSynced ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void forceSyncToCloud();
                  }}
                  disabled={syncingCloud}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800"
                >
                  <Cloud className="w-4 h-4 text-emerald-700" />
                  <span>{syncingCloud ? 'Menyinkronkan...' : 'Firebase Online (Sinkron Ulang)'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void loginWithGoogle('manager');
                  }}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900"
                >
                  <Database className="w-4 h-4 text-amber-700" />
                  <span>Hubungkan Firebase Online</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => switchWorkspaceMode('employee')}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-teal-800"
              >
                <ArrowLeftRight className="w-4 h-4" />
                <span>Buka Mobile PWA Karyawan</span>
              </button>
              <button
                type="button"
                onClick={logout}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg text-xs font-medium text-rose-700 hover:bg-rose-50"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Body Layout: Sidebar + Main Viewport */}
      <div className="flex-1 flex overflow-hidden">
        <aside className="hidden lg:flex w-64 bg-white border-r border-slate-200 flex-col justify-between py-4 shrink-0">
          <div className="px-3 space-y-1">
            <div className="px-3 mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                Menu Utama
              </span>
            </div>
            <nav className="space-y-1" aria-label="Menu Backoffice">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition-all group cursor-pointer ${
                      active
                        ? 'bg-slate-100 text-slate-900 shadow-xs font-bold border border-slate-200/80'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className={`w-4 h-4 ${active ? 'text-teal-700' : 'text-slate-500'}`} />
                      <span className="whitespace-nowrap">{item.label}</span>
                    </div>
                    {item.badge ? (
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-600 text-white tabular-nums">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="px-4 pt-3 border-t border-slate-100">
            <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200">
              <div className="flex items-center gap-1.5 text-slate-800 font-bold text-xs">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{isAdmin ? 'RBAC Aktif' : 'Preview Terbatas'}</span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug truncate">
                Masuk sebagai:{' '}
                <strong>
                  {firebaseUser?.displayName || DEMO_ACCOUNTS.manager.name}
                </strong>
              </p>
              <div className="mt-1 text-[10px] text-slate-400 font-mono truncate">
                {firebaseUser?.email || DEMO_ACCOUNTS.manager.email}
              </div>
            </div>
          </div>
        </aside>

        {toast && (
          <div
            role="status"
            className="fixed top-20 right-6 z-50 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900 shadow-md"
          >
            {toast}
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-4 lg:p-6 max-w-7xl w-full mx-auto space-y-6">
          {cloudSyncNotice && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
            >
              <div className="flex items-center gap-2 font-semibold">
                <Cloud className="h-4 w-4 text-emerald-700 shrink-0" />
                <span>{cloudSyncNotice}</span>
              </div>
              <button
                type="button"
                onClick={clearCloudSyncNotice}
                className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
                aria-label="Tutup notifikasi sinkron"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {!isAdmin && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <AlertCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Akses Administrator Terbatas</p>
                <p className="mt-0.5 text-amber-800">
                  Anda login menggunakan akun ({firebaseUser?.email || 'Karyawan'}) yang terdaftar sebagai Karyawan. Untuk mengubah master data Backoffice, masuk menggunakan akun Admin terotorisasi atau beralih ke Mobile PWA Karyawan.
                </p>
              </div>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
              <button
                type="button"
                onClick={clearAuthError}
                className="rounded-lg p-1 text-red-700 hover:bg-red-100"
                aria-label="Tutup pesan error"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {errorBanner && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              {errorBanner}
            </div>
          )}

          {/* SECTION 1: RINGKASAN DASHBOARD */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              {/* Executive Control Hero Banner */}
              <div className="bg-gradient-to-r from-slate-800 via-slate-900 to-teal-900 rounded-2xl p-6 text-white shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <span className="text-teal-300 text-xs font-bold uppercase tracking-wider font-mono tabular-nums">
                    KaryaPulse · {formatDateDMY(todayKey)}
                  </span>
                  <h1 className="text-2xl font-bold tracking-tight font-display mt-0.5">
                    Pusat Kendali SDM &amp; Operasional · {sectionTitle}
                  </h1>
                  <p className="text-slate-300 text-xs mt-1 max-w-xl leading-relaxed">
                    Pemantauan presensi foto selfie Clock-in/Clock-out secara langsung, pengaturan login ESS karyawan, persetujuan pengajuan cuti, dan kalkulasi payroll harian Rp 100.000 otomatis.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSection('karyawan');
                      setKaryawanSub('list');
                      openEmployeeModal(null);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 bg-white text-slate-900 hover:bg-slate-100 rounded-xl text-xs font-bold shadow-xs transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-teal-700" />
                    <span>Tambah Karyawan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSection('kehadiran');
                      setKehadiranSub('leave');
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 bg-teal-700 hover:bg-teal-600 text-white rounded-xl text-xs font-bold transition-colors whitespace-nowrap border border-teal-500/40 cursor-pointer"
                  >
                    <CalendarCheck2 className="w-3.5 h-3.5" />
                    <span>Tinjau Persetujuan ({pendingLeaves.length})</span>
                  </button>
                </div>
              </div>

              {/* 4-column KPI Strip */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Karyawan Aktif</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {activeEmployees.length}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Dari {employees.length} total terdaftar
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Clock-in Hari Ini</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {todayCheckIns.length}
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                    {formatDateDMY(todayKey)}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Cuti Menunggu Approval</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                    {pendingLeaves.length}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Perlu tinjauan Manager</p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">
                    Akumulasi Payroll ({formatMonthTitle(currentMonthKey)})
                  </p>
                  <p className="mt-2 font-mono text-2xl font-bold text-teal-800 tabular-nums">
                    {formatCurrencyIDR(monthAttendanceTotalPay)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Basis tarif harian/masuk</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Today's Attendance Feed */}
                <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                    <h2 className="text-sm font-bold text-slate-900">
                      Presensi Terbaru ({formatDateDMY(todayKey)})
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setSection('kehadiran');
                        setKehadiranSub('attendance');
                      }}
                      className="text-xs font-semibold text-teal-700 hover:underline"
                    >
                      Lihat Semua Log
                    </button>
                  </div>

                  {dataLoading && attendanceRecords.length === 0 ? (
                    <div className="p-6 text-xs text-slate-500">Memuat data presensi...</div>
                  ) : attendanceRecords.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      Belum ada catatan Clock-in karyawan.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {attendanceRecords.slice(0, 6).map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50/70"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => setSelfieModal(att)}
                              className="shrink-0 group relative"
                              title="Lihat foto selfie"
                            >
                              <img
                                src={att.checkInSelfie}
                                alt={att.employeeName}
                                className="h-10 w-10 rounded-xl object-cover border border-slate-200"
                              />
                            </button>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {att.employeeName}
                              </p>
                              <p className="font-mono text-xs text-slate-500 tabular-nums">
                                {formatDateDMY(att.dateKey)} · In {att.checkInTime} · Out{' '}
                                {att.checkOutTime || '--:--'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={`text-xs font-semibold ${
                                att.punctuality === 'on_time' ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {att.punctuality === 'on_time' ? 'Tepat Waktu' : 'Terlambat'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelfieModal(att)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Camera className="h-3.5 w-3.5" />
                              <span>Selfie</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Pending Leave Requests */}
                <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                    <h2 className="text-sm font-bold text-slate-900">
                      Persetujuan Cuti ({pendingLeaves.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setSection('kehadiran');
                        setKehadiranSub('leave');
                      }}
                      className="text-xs font-semibold text-teal-700 hover:underline"
                    >
                      Kelola Cuti
                    </button>
                  </div>

                  {pendingLeaves.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      Tidak ada pengajuan cuti yang menunggu persetujuan.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {pendingLeaves.map((lv) => (
                        <div key={lv.id} className="p-5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {lv.employeeName}
                              </p>
                              <p className="text-xs text-slate-500">
                                {getLeaveTypeLabel(lv.leaveType)} ·{' '}
                                <span className="font-mono tabular-nums">
                                  {formatDateDMY(lv.startDate)} – {formatDateDMY(lv.endDate)} (
                                  {lv.totalDays} hr)
                                </span>
                              </p>
                            </div>
                          </div>
                          <p className="text-xs text-slate-600">{lv.reason}</p>
                          <div className="flex gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setReviewNote('');
                                setLeaveReviewModal(lv);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Tinjau & Proses</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* SECTION 2: DATA KARYAWAN & JABATAN */}
          {section === 'karyawan' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">Data Karyawan & Jabatan</h1>
                  <p className="mt-1 text-xs text-slate-500">
                    Kelola biodata karyawan, penempatan jabatan, serta standar tarif harian.
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-xl bg-slate-200/70 p-1">
                  <button
                    type="button"
                    onClick={() => setKaryawanSub('list')}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      karyawanSub === 'list'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Daftar Karyawan ({employees.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setKaryawanSub('positions')}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      karyawanSub === 'positions'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Master Jabatan ({positions.length})
                  </button>
                </div>
              </div>

              {karyawanSub === 'list' ? (
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:px-5">
                    <div className="flex flex-wrap items-center gap-2.5 flex-1">
                      <div className="relative min-w-[220px] flex-1 max-w-xs">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={empSearch}
                          onChange={(e) => setEmpSearch(e.target.value)}
                          placeholder="Cari nama, kode, jabatan..."
                          className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <select
                        aria-label="Filter status karyawan"
                        value={empStatusFilter}
                        onChange={(e) =>
                          setEmpStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
                        }
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
                      >
                        <option value="all">Semua Status</option>
                        <option value="active">Aktif</option>
                        <option value="inactive">Nonaktif</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEmployeeModal(null)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap min-h-[38px]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Tambah Karyawan</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                        <tr>
                          <th className="px-5 py-3 font-semibold">Kode</th>
                          <th className="px-5 py-3 font-semibold">Karyawan & Email ESS</th>
                          <th className="px-5 py-3 font-semibold">Jabatan & Departemen</th>
                          <th className="px-5 py-3 font-semibold">Tgl Bergabung</th>
                          <th className="px-5 py-3 font-semibold text-right">Tarif / Hari</th>
                          <th className="px-5 py-3 font-semibold">Login ESS</th>
                          <th className="px-5 py-3 font-semibold">Status</th>
                          <th className="px-5 py-3 font-semibold text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredEmployees.map((emp) => (
                          <tr key={emp.id} className="hover:bg-slate-50/60">
                            <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                              {emp.employeeCode}
                            </td>
                            <td className="px-5 py-3.5">
                              <p className="text-sm font-semibold text-slate-900">{emp.fullName}</p>
                              <p className="font-mono text-xs text-slate-500">{emp.email}</p>
                            </td>
                            <td className="px-5 py-3.5">
                              <p className="text-xs font-semibold text-slate-800">{emp.positionTitle}</p>
                              <p className="text-xs text-slate-500">{emp.department}</p>
                            </td>
                            <td className="px-5 py-3.5 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                              {formatDateDMY(emp.joinDate)}
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {formatCurrencyIDR(emp.dailyWage)}
                            </td>
                            <td className="px-5 py-3.5 text-xs whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openEssCredentialsModal(emp)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                                title="Atur Email & Password Login ESS"
                              >
                                <KeyRound className="h-3 w-3 text-teal-700" />
                                <span
                                  className={
                                    emp.essLoginEnabled !== false
                                      ? 'text-emerald-700'
                                      : 'text-slate-500'
                                  }
                                >
                                  {emp.essLoginEnabled !== false ? 'ESS Aktif' : 'Nonaktif'}
                                </span>
                              </button>
                            </td>
                            <td className="px-5 py-3.5 text-xs font-semibold">
                              <span
                                className={
                                  emp.status === 'active' ? 'text-emerald-700' : 'text-slate-500'
                                }
                              >
                                {emp.status === 'active' ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEssCredentialsModal(emp)}
                                  className="rounded-lg border border-slate-200 p-1.5 text-teal-700 hover:bg-teal-50"
                                  title="Pengaturan Login ESS (Email & Password)"
                                >
                                  <KeyRound className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEmployeeModal(emp)}
                                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                                  title="Edit Karyawan"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void removeEmployee(emp.id);
                                    showToast('Data karyawan dihapus.');
                                  }}
                                  className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                                  title="Hapus Karyawan"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {filteredEmployees.length === 0 && (
                          <tr>
                            <td colSpan={8} className="px-5 py-10 text-center text-sm text-slate-500">
                              Tidak ada data karyawan sesuai filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                /* MASTER JABATAN */
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                    <h2 className="text-sm font-bold text-slate-900">Daftar Jabatan</h2>
                    <button
                      type="button"
                      onClick={() => openPositionModal(null)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap min-h-[38px]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Tambah Jabatan</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                        <tr>
                          <th className="px-5 py-3 font-semibold">Nama Jabatan</th>
                          <th className="px-5 py-3 font-semibold">Departemen</th>
                          <th className="px-5 py-3 font-semibold text-right">Tarif Harian</th>
                          <th className="px-5 py-3 font-semibold">Deskripsi</th>
                          <th className="px-5 py-3 font-semibold">Status</th>
                          <th className="px-5 py-3 font-semibold text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {positions.map((pos) => (
                          <tr key={pos.id} className="hover:bg-slate-50/60">
                            <td className="px-5 py-3.5 font-semibold text-slate-900">{pos.title}</td>
                            <td className="px-5 py-3.5 text-xs text-slate-700">{pos.department}</td>
                            <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-teal-800 tabular-nums whitespace-nowrap">
                              {formatCurrencyIDR(pos.dailyRate)}
                            </td>
                            <td className="px-5 py-3.5 text-xs text-slate-600 max-w-xs truncate">
                              {pos.description}
                            </td>
                            <td className="px-5 py-3.5 text-xs font-semibold">
                              <span className={pos.isActive ? 'text-emerald-700' : 'text-slate-500'}>
                                {pos.isActive ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openPositionModal(pos)}
                                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                                  title="Edit Jabatan"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void removePosition(pos.id);
                                    showToast('Jabatan dihapus.');
                                  }}
                                  className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                                  title="Hapus Jabatan"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION 3: HARI & JAM KERJA */}
          {section === 'jadwal' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">Data Hari & Jam Kerja</h1>
                  <p className="mt-1 text-xs text-slate-500">
                    Tentukan hari operasional, jam Clock-in / Clock-out, dan batas toleransi keterlambatan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openScheduleModal(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap min-h-[40px]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Jadwal Kerja</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {workSchedules.map((sched) => (
                  <div
                    key={sched.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="text-base font-bold text-slate-900">{sched.name}</h2>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {sched.isDefault ? 'Jadwal Utama Perusahaan · ' : ''}
                            {sched.isActive ? 'Aktif' : 'Nonaktif'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openScheduleModal(sched)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            title="Edit Jadwal"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void removeWorkSchedule(sched.id);
                              showToast('Jadwal kerja dihapus.');
                            }}
                            className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                            title="Hapus Jadwal"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3 font-mono tabular-nums">
                        <div>
                          <span className="block font-sans text-[11px] text-slate-500">Jam Masuk</span>
                          <span className="text-sm font-bold text-slate-900">{sched.startTime}</span>
                        </div>
                        <div>
                          <span className="block font-sans text-[11px] text-slate-500">Jam Pulang</span>
                          <span className="text-sm font-bold text-slate-900">{sched.endTime}</span>
                        </div>
                        <div>
                          <span className="block font-sans text-[11px] text-slate-500">Toleransi</span>
                          <span className="text-sm font-bold text-slate-900">
                            {sched.lateToleranceMinutes} mnt
                          </span>
                        </div>
                      </div>

                      <div className="mt-4">
                        <span className="text-xs font-semibold text-slate-600">Hari Kerja:</span>
                        <p className="mt-1 font-mono text-xs font-medium text-slate-900">
                          {sched.workDays.join(' · ')}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 4: KEHADIRAN & CUTI */}
          {section === 'kehadiran' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">
                    Data Kehadiran & Pengajuan Cuti
                  </h1>
                  <p className="mt-1 text-xs text-slate-500">
                    Verifikasi foto selfie Clock-in/Clock-out dan proses persetujuan cuti karyawan.
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-xl bg-slate-200/70 p-1">
                  <button
                    type="button"
                    onClick={() => setKehadiranSub('attendance')}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      kehadiranSub === 'attendance'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Log Kehadiran ({attendanceRecords.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setKehadiranSub('leave')}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      kehadiranSub === 'leave'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Pengajuan Cuti ({leaveRequests.length})
                  </button>
                </div>
              </div>

              {kehadiranSub === 'attendance' ? (
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:px-5">
                    <div className="flex flex-wrap items-center gap-2.5 flex-1">
                      <div className="relative min-w-[200px] flex-1 max-w-xs">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={attSearch}
                          onChange={(e) => setAttSearch(e.target.value)}
                          placeholder="Cari nama atau kode..."
                          className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                        />
                      </div>
                      <input
                        type="date"
                        aria-label="Filter tanggal presensi"
                        value={attDateFilter}
                        onChange={(e) => setAttDateFilter(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700"
                      />
                      {attDateFilter && (
                        <button
                          type="button"
                          onClick={() => setAttDateFilter('')}
                          className="text-xs font-semibold text-teal-700 hover:underline"
                        >
                          Reset Tanggal
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={exportAttendanceCSV}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Ekspor CSV</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                        <tr>
                          <th className="px-5 py-3 font-semibold">Tanggal</th>
                          <th className="px-5 py-3 font-semibold">Karyawan</th>
                          <th className="px-5 py-3 font-semibold">Clock-in</th>
                          <th className="px-5 py-3 font-semibold">Clock-out</th>
                          <th className="px-5 py-3 font-semibold">Durasi</th>
                          <th className="px-5 py-3 font-semibold">Status</th>
                          <th className="px-5 py-3 font-semibold text-right">Upah</th>
                          <th className="px-5 py-3 font-semibold text-right">Selfie / Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredAttendance.map((att) => (
                          <tr key={att.id} className="hover:bg-slate-50/60">
                            <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {formatDateDMY(att.dateKey)}
                            </td>
                            <td className="px-5 py-3.5">
                              <p className="text-sm font-semibold text-slate-900">
                                {att.employeeName}
                              </p>
                              <p className="font-mono text-[11px] text-slate-500">
                                {att.employeeCode} · {att.positionTitle}
                              </p>
                            </td>
                            <td className="px-5 py-3.5 font-mono text-xs text-slate-800 tabular-nums">
                              {att.checkInTime}
                            </td>
                            <td className="px-5 py-3.5 font-mono text-xs text-slate-800 tabular-nums">
                              {att.checkOutTime || '--:--'}
                            </td>
                            <td className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                              {att.workMinutes > 0 ? formatDurationMinutes(att.workMinutes) : '-'}
                            </td>
                            <td className="px-5 py-3.5 text-xs font-semibold">
                              <span
                                className={
                                  att.punctuality === 'on_time'
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                                }
                              >
                                {att.punctuality === 'on_time' ? 'Tepat Waktu' : 'Terlambat'}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-teal-800 tabular-nums whitespace-nowrap">
                              {formatCurrencyIDR(att.dailyWageEarned)}
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelfieModal(att)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                >
                                  <Camera className="h-3.5 w-3.5 text-teal-700" />
                                  <span>Lihat</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void removeAttendance(att.id);
                                    showToast('Log kehadiran dihapus.');
                                  }}
                                  className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                                  title="Hapus log"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {filteredAttendance.length === 0 && (
                          <tr>
                            <td colSpan={8} className="px-5 py-10 text-center text-sm text-slate-500">
                              Tidak ada catatan kehadiran ditemukan.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                /* PENGAJUAN CUTI */
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:px-5">
                    <h2 className="text-sm font-bold text-slate-900">Daftar Pengajuan Cuti</h2>
                    <select
                      aria-label="Filter status cuti"
                      value={leaveFilter}
                      onChange={(e) =>
                        setLeaveFilter(
                          e.target.value as 'all' | 'pending' | 'approved' | 'rejected'
                        )
                      }
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
                    >
                      <option value="all">Semua Status</option>
                      <option value="pending">Menunggu</option>
                      <option value="approved">Disetujui</option>
                      <option value="rejected">Ditolak</option>
                    </select>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {filteredLeaves.map((lv) => (
                      <div
                        key={lv.id}
                        className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {lv.employeeName}
                            </span>
                            <span className="font-mono text-xs text-slate-500">
                              {lv.employeeCode} · {lv.positionTitle}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-slate-700">
                            {getLeaveTypeLabel(lv.leaveType)} ·{' '}
                            <span className="font-mono tabular-nums">
                              {formatDateDMY(lv.startDate)} – {formatDateDMY(lv.endDate)} (
                              {lv.totalDays} hari)
                            </span>
                          </p>
                          <p className="text-xs text-slate-600">{lv.reason}</p>
                          {lv.reviewerNote && (
                            <p className="text-[11px] text-slate-500">
                              Catatan ({lv.reviewedBy}): {lv.reviewerNote}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              lv.status === 'approved'
                                ? 'text-emerald-700'
                                : lv.status === 'rejected'
                                ? 'text-red-700'
                                : lv.status === 'cancelled'
                                ? 'text-slate-500'
                                : 'text-amber-700'
                            }`}
                          >
                            {lv.status === 'approved' && <CheckCircle2 className="h-4 w-4" />}
                            {lv.status === 'rejected' && <XCircle className="h-4 w-4" />}
                            {lv.status === 'pending' && <Clock className="h-4 w-4" />}
                            <span>{getLeaveStatusLabel(lv.status)}</span>
                          </span>

                          {lv.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => {
                                setReviewNote('');
                                setLeaveReviewModal(lv);
                              }}
                              className="rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                            >
                              Tinjau Cuti
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {filteredLeaves.length === 0 && (
                      <div className="p-8 text-center text-sm text-slate-500">
                        Tidak ada pengajuan cuti pada kategori ini.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION 5: PAYROLL HARIAN (Rp 100.000/hari) */}
          {section === 'payroll' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">
                    Payroll Harian (Tarif Harian Karyawan)
                  </h1>
                  <p className="mt-1 text-xs text-slate-500">
                    Periode <span className="font-mono text-slate-800">{formatMonthRangeDMY(payrollMonth)}</span> · Setiap karyawan tercatat masuk dihitung otomatis sesuai tarif Rp xxxx/hari masing-masing.
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <select
                    aria-label="Pilih periode bulan payroll"
                    value={payrollMonth}
                    onChange={(e) => setPayrollMonth(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800"
                  >
                    {monthOptions.map((m) => (
                      <option key={m} value={m}>
                        {formatMonthTitle(m)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={exportPayrollCSV}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Ekspor CSV</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Briefcase className="h-5 w-5 text-teal-700 shrink-0" />
                  <p className="text-xs text-slate-700">
                    Total estimasi pengeluaran gaji periode <strong>{formatMonthTitle(payrollMonth)}</strong> berdasarkan log Clock-in terverifikasi:
                  </p>
                </div>
                <p className="font-mono text-lg font-bold text-teal-800 tabular-nums">
                  {formatCurrencyIDR(totalPayrollMonthly)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Karyawan</th>
                        <th className="px-4 py-3 font-semibold text-right">Masuk</th>
                        <th className="px-4 py-3 font-semibold text-right">Tarif/Hari</th>
                        <th className="px-4 py-3 font-semibold text-right">Gaji Pokok</th>
                        <th className="px-4 py-3 font-semibold text-right">Tunjangan (Rp)</th>
                        <th className="px-4 py-3 font-semibold text-right">Potongan (Rp)</th>
                        <th className="px-4 py-3 font-semibold text-right">Total Bersih</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payrollRows.map((row) => (
                        <tr key={row.employee.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3.5">
                            <p className="text-sm font-semibold text-slate-900">
                              {row.employee.fullName}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {row.employee.employeeCode} · {row.employee.positionTitle}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-slate-900 tabular-nums whitespace-nowrap">
                            {row.daysPresent} hr
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatCurrencyIDR(row.dailyRate)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatCurrencyIDR(row.basePay)}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <input
                              type="number"
                              min={0}
                              step={10000}
                              aria-label={`Tunjangan ${row.employee.fullName}`}
                              value={row.allowance}
                              onChange={(e) =>
                                setPayrollEdits((prev) => ({
                                  ...prev,
                                  [row.employee.id]: {
                                    allowance: Math.max(0, Number(e.target.value) || 0),
                                    deduction: row.deduction,
                                    notes: row.notes,
                                  },
                                }))
                              }
                              className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-right font-mono text-xs text-slate-900 tabular-nums"
                            />
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <input
                              type="number"
                              min={0}
                              step={10000}
                              aria-label={`Potongan ${row.employee.fullName}`}
                              value={row.deduction}
                              onChange={(e) =>
                                setPayrollEdits((prev) => ({
                                  ...prev,
                                  [row.employee.id]: {
                                    allowance: row.allowance,
                                    deduction: Math.max(0, Number(e.target.value) || 0),
                                    notes: row.notes,
                                  },
                                }))
                              }
                              className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-right font-mono text-xs text-slate-900 tabular-nums"
                            />
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-teal-800 tabular-nums whitespace-nowrap">
                            {formatCurrencyIDR(row.netPay)}
                          </td>
                          <td className="px-4 py-3.5 text-xs font-semibold whitespace-nowrap">
                            {row.existingRecord?.status === 'paid' ? (
                              <span className="text-emerald-700">
                                Dibayar ({formatDateDMY(row.existingRecord.paidDate)})
                              </span>
                            ) : row.existingRecord ? (
                              <span className="text-amber-700">Draft</span>
                            ) : (
                              <span className="text-slate-400">Belum Disimpan</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleProcessPayroll(row, 'draft')}
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                Draft
                              </button>
                              <button
                                type="button"
                                onClick={() => handleProcessPayroll(row, 'paid')}
                                className="rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                              >
                                Bayar
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Quiet Footer */}
          <footer className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>KaryaPulse • Manajemen SDM Terpadu</span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
              <span>Database Real-Time Multi-Perangkat & RBAC · Format DD-MMM-YYYY</span>
            </span>
          </footer>
        </main>
      </div>

      {/* MODAL: EMPLOYEE ADD/EDIT */}
      {empModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                {empModal.editing ? 'Edit Data Karyawan' : 'Tambah Karyawan Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setEmpModal({ open: false, editing: null })}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEmployee} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Kode Karyawan</label>
                  <input
                    type="text"
                    value={fEmpCode}
                    onChange={(e) => setFEmpCode(e.target.value)}
                    placeholder="EMP-005"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Tgl Bergabung</label>
                  <input
                    type="date"
                    value={fEmpJoinDate}
                    onChange={(e) => setFEmpJoinDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Nama Lengkap</label>
                  <input
                    type="text"
                    value={fEmpName}
                    onChange={(e) => setFEmpName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Email</label>
                  <input
                    type="email"
                    value={fEmpEmail}
                    onChange={(e) => setFEmpEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Jabatan</label>
                  <select
                    value={fEmpPosId}
                    onChange={(e) => {
                      setFEmpPosId(e.target.value);
                      const found = positions.find((p) => p.id === e.target.value);
                      if (found) setFEmpWage(String(found.dailyRate));
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    {positions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.department})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Jadwal Kerja</label>
                  <select
                    value={fEmpSchedId}
                    onChange={(e) => setFEmpSchedId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    {workSchedules.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.startTime}-{s.endTime})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Tarif Harian (Rp)</label>
                  <input
                    type="number"
                    value={fEmpWage}
                    onChange={(e) => setFEmpWage(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Peran</label>
                  <select
                    value={fEmpRole}
                    onChange={(e) => setFEmpRole(e.target.value as 'employee' | 'manager')}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="employee">Karyawan</option>
                    <option value="manager">Manager</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Status</label>
                  <select
                    value={fEmpStatus}
                    onChange={(e) => setFEmpStatus(e.target.value as 'active' | 'inactive')}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">No. Telepon</label>
                  <input
                    type="text"
                    value={fEmpPhone}
                    onChange={(e) => setFEmpPhone(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Bank</label>
                  <input
                    type="text"
                    value={fEmpBank}
                    onChange={(e) => setFEmpBank(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">No. Rekening</label>
                  <input
                    type="text"
                    value={fEmpAcc}
                    onChange={(e) => setFEmpAcc(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Alamat</label>
                <input
                  type="text"
                  value={fEmpAddress}
                  onChange={(e) => setFEmpAddress(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              {/* ESS Login Credentials Section */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-teal-700" />
                    <span className="text-xs font-bold text-slate-900">
                      Pengaturan Login ESS Karyawan
                    </span>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={fEmpEssEnabled}
                      onChange={(e) => setFEmpEssEnabled(e.target.checked)}
                    />
                    <span>Aktifkan Login ESS</span>
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Password Login ESS (Mobile App)
                  </label>
                  <div className="relative mt-1">
                    <input
                      type={showEmpEssPass ? 'text' : 'password'}
                      value={fEmpEssPass}
                      onChange={(e) => setFEmpEssPass(e.target.value)}
                      minLength={4}
                      maxLength={64}
                      placeholder="Minimal 4 karakter"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-10 font-mono text-sm"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowEmpEssPass((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      aria-label="Lihat password ESS"
                    >
                      {showEmpEssPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Karyawan masuk di Mobile PWA menggunakan email di atas dan password ESS ini.
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEmpModal({ open: false, editing: null })}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Simpan Karyawan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DEDICATED ESS LOGIN CREDENTIALS */}
      {essCredModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Pengaturan Login ESS Karyawan
                </h2>
                <p className="text-xs text-slate-500">
                  {essCredModal.fullName} · {essCredModal.employeeCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEssCredModal(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEssCredentials} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Email Login ESS
                </label>
                <input
                  type="email"
                  value={essEmail}
                  onChange={(e) => setEssEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Password ESS
                </label>
                <div className="relative mt-1">
                  <input
                    type={showEssModalPass ? 'text' : 'password'}
                    value={essPassword}
                    onChange={(e) => setEssPassword(e.target.value)}
                    minLength={4}
                    maxLength={64}
                    className="w-full rounded-xl border border-slate-200 py-2 pl-3 pr-10 font-mono text-sm"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowEssModalPass((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    aria-label="Lihat password ESS"
                  >
                    {showEssModalPass ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={essEnabled}
                  onChange={(e) => setEssEnabled(e.target.checked)}
                />
                <span>Izinkan Karyawan Login ke Mobile PWA (ESS)</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEssCredModal(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Simpan Kredensial ESS
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: POSITION ADD/EDIT */}
      {posModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                {posModal.editing ? 'Edit Jabatan' : 'Tambah Jabatan'}
              </h2>
              <button
                type="button"
                onClick={() => setPosModal({ open: false, editing: null })}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSavePosition} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Nama Jabatan</label>
                <input
                  type="text"
                  value={fPosTitle}
                  onChange={(e) => setFPosTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Departemen</label>
                  <input
                    type="text"
                    value={fPosDept}
                    onChange={(e) => setFPosDept(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Tarif Harian (Rp)</label>
                  <input
                    type="number"
                    value={fPosRate}
                    onChange={(e) => setFPosRate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Deskripsi</label>
                <textarea
                  rows={2}
                  value={fPosDesc}
                  onChange={(e) => setFPosDesc(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={fPosActive}
                  onChange={(e) => setFPosActive(e.target.checked)}
                />
                <span>Jabatan Aktif</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPosModal({ open: false, editing: null })}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Simpan Jabatan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: WORK SCHEDULE ADD/EDIT */}
      {schedModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                {schedModal.editing ? 'Edit Jadwal Kerja' : 'Tambah Jadwal Kerja'}
              </h2>
              <button
                type="button"
                onClick={() => setSchedModal({ open: false, editing: null })}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSchedule} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Nama Jadwal</label>
                <input
                  type="text"
                  value={fSchedName}
                  onChange={(e) => setFSchedName(e.target.value)}
                  placeholder="Reguler Kantor (Sen - Jum)"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  required
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Hari Kerja Aktif
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_DAYS.map((day) => {
                    const selected = fSchedDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() =>
                          setFSchedDays((prev) =>
                            prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
                          )
                        }
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                          selected
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Jam Masuk</label>
                  <input
                    type="time"
                    value={fSchedStart}
                    onChange={(e) => setFSchedStart(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Jam Pulang</label>
                  <input
                    type="time"
                    value={fSchedEnd}
                    onChange={(e) => setFSchedEnd(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Toleransi (mnt)</label>
                  <input
                    type="number"
                    min={0}
                    max={180}
                    value={fSchedTol}
                    onChange={(e) => setFSchedTol(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-5">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={fSchedDefault}
                    onChange={(e) => setFSchedDefault(e.target.checked)}
                  />
                  <span>Jadikan Default</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={fSchedActive}
                    onChange={(e) => setFSchedActive(e.target.checked)}
                  />
                  <span>Aktif</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSchedModal({ open: false, editing: null })}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Simpan Jadwal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: SELFIE VERIFICATION */}
      {selfieModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Bukti Foto Selfie — {selfieModal.employeeName}
                </h2>
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  {selfieModal.employeeCode} · {formatDateDMY(selfieModal.dateKey)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelfieModal(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-800">
                  Clock-in · <span className="font-mono">{selfieModal.checkInTime}</span>
                </p>
                <img
                  src={selfieModal.checkInSelfie}
                  alt="Selfie Clock-in"
                  className="aspect-square w-full rounded-xl object-cover border border-slate-200"
                />
                <p className="text-xs text-slate-600">{selfieModal.checkInLocation}</p>
                {selfieModal.checkInNotes && (
                  <p className="text-[11px] text-slate-500">{selfieModal.checkInNotes}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-800">
                  Clock-out · <span className="font-mono">{selfieModal.checkOutTime || '--:--'}</span>
                </p>
                {selfieModal.checkOutSelfie ? (
                  <>
                    <img
                      src={selfieModal.checkOutSelfie}
                      alt="Selfie Clock-out"
                      className="aspect-square w-full rounded-xl object-cover border border-slate-200"
                    />
                    <p className="text-xs text-slate-600">{selfieModal.checkOutLocation}</p>
                    {selfieModal.checkOutNotes && (
                      <p className="text-[11px] text-slate-500">{selfieModal.checkOutNotes}</p>
                    )}
                  </>
                ) : (
                  <div className="flex aspect-square items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
                    Karyawan belum melakukan Clock-out
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: LEAVE REVIEW */}
      {leaveReviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Tinjau Pengajuan Cuti</h2>
                <p className="text-xs text-slate-500">
                  {leaveReviewModal.employeeName} · {getLeaveTypeLabel(leaveReviewModal.leaveType)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLeaveReviewModal(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5 text-xs space-y-1">
              <p className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatDateDMY(leaveReviewModal.startDate)} – {formatDateDMY(leaveReviewModal.endDate)} (
                {leaveReviewModal.totalDays} hari)
              </p>
              <p className="text-slate-700">{leaveReviewModal.reason}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Catatan Manager (Opsional)
              </label>
              <textarea
                rows={2}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Tambahkan catatan persetujuan atau penolakan..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleReviewLeave('rejected')}
                className="flex-1 rounded-xl border border-red-200 bg-red-50 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                Tolak Cuti
              </button>
              <button
                type="button"
                onClick={() => handleReviewLeave('approved')}
                className="flex-1 rounded-xl bg-teal-700 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Setujui Cuti
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
