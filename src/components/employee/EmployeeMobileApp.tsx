import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BatteryFull,
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cloud,
  Database,
  Eye,
  EyeOff,
  FileBarChart2,
  Home,
  KeyRound,
  LogOut,
  MapPin,
  Maximize2,
  Save,
  ShieldCheck,
  Signal,
  Smartphone,
  User,
  Wallet,
  Wifi,
  X,
  XCircle,
} from 'lucide-react';
import { useHRM } from '../../context/HRMContext';
import {
  cancelOwnLeaveRequest,
  submitCheckIn,
  submitCheckOut,
  submitLeaveRequest,
  updateOwnBiodata,
  updateOwnEssPassword,
} from '../../services/hrmService';
import { AttendanceRecord, DAILY_WAGE_DEFAULT, FIELD_LIMITS } from '../../types/hrm';
import {
  calculateDaysBetween,
  formatCurrencyIDR,
  formatDateDMY,
  formatDurationMinutes,
  formatMonthTitle,
  getCurrentMonthKey,
  getIndonesianDayShort,
  getLeaveStatusLabel,
  getLeaveTypeLabel,
  getTodayDateKey,
} from '../../utils/format';
import { PWAInstallButton } from '../PWAInstallButton';
import { SelfieCameraModal } from '../SelfieCameraModal';
import { LeaveCalendar } from './LeaveCalendar';

type EmployeeTab = 'beranda' | 'presensi' | 'cuti' | 'laporan' | 'profil';
type ProfilSubTab = 'biodata' | 'gaji';

export const EmployeeMobileApp: React.FC = () => {
  const {
    activeEmployee,
    employees,
    workSchedules,
    attendanceRecords,
    leaveRequests,
    payrollRecords,
    isAdmin,
    isCloudSynced,
    syncingCloud,
    cloudSyncNotice,
    clearCloudSyncNotice,
    authError,
    clearAuthError,
    switchWorkspaceMode,
    selectActiveEmployeeId,
    loginWithGoogle,
    forceSyncToCloud,
    logout,
    dataLoading,
  } = useHRM();

  const [activeTab, setActiveTab] = useState<EmployeeTab>('beranda');
  const [profilSubTab, setProfilSubTab] = useState<ProfilSubTab>('biodata');
  const [phoneFrame, setPhoneFrame] = useState(true);
  const [nowClock, setNowClock] = useState(() => new Date());
  const [cameraMode, setCameraMode] = useState<'clock_in' | 'clock_out' | null>(null);
  const [previewAttendance, setPreviewAttendance] = useState<AttendanceRecord | null>(null);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  // Leave form state
  const [leaveType, setLeaveType] = useState<'annual' | 'sick' | 'special'>('annual');
  const [leaveStart, setLeaveStart] = useState(() => getTodayDateKey());
  const [leaveEnd, setLeaveEnd] = useState(() => getTodayDateKey());
  const [leaveReason, setLeaveReason] = useState('');
  const [submittingLeave, setSubmittingLeave] = useState(false);

  // Report & Salary month state
  const [selectedMonth, setSelectedMonth] = useState(() => getCurrentMonthKey());

  // Biodata & ESS Password edit state
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editBankName, setEditBankName] = useState('');
  const [editBankAccount, setEditBankAccount] = useState('');
  const [savingBiodata, setSavingBiodata] = useState(false);
  const [capturingAvatar, setCapturingAvatar] = useState(false);

  const [newEssPassword, setNewEssPassword] = useState('');
  const [showEssPass, setShowEssPass] = useState(false);
  const [savingEssPass, setSavingEssPass] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNowClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (activeEmployee) {
      setEditPhone(activeEmployee.phone || '');
      setEditAddress(activeEmployee.address || '');
      setEditBankName(activeEmployee.bankName || '');
      setEditBankAccount(activeEmployee.bankAccount || '');
      setNewEssPassword(activeEmployee.essPassword || '');
    }
  }, [activeEmployee]);

  useEffect(() => {
    if (!feedbackToast) return;
    const t = window.setTimeout(() => setFeedbackToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [feedbackToast]);

  useEffect(() => {
    if (cloudSyncNotice) {
      setFeedbackToast(cloudSyncNotice);
      clearCloudSyncNotice();
    }
  }, [cloudSyncNotice, clearCloudSyncNotice]);

  const todayKey = getTodayDateKey(nowClock);
  const todayDayShort = getIndonesianDayShort(nowClock);
  const currentMonthKey = getCurrentMonthKey(nowClock);

  const employeeSchedule = useMemo(() => {
    if (!activeEmployee) return workSchedules[0];
    return (
      workSchedules.find((s) => s.id === activeEmployee.scheduleId) ||
      workSchedules.find((s) => s.isDefault) ||
      workSchedules[0]
    );
  }, [activeEmployee, workSchedules]);

  const myAttendance = useMemo(() => {
    if (!activeEmployee) return [];
    return attendanceRecords.filter((a) => a.employeeId === activeEmployee.id);
  }, [attendanceRecords, activeEmployee]);

  const todayAttendance = useMemo(() => {
    return myAttendance.find((a) => a.dateKey === todayKey) || null;
  }, [myAttendance, todayKey]);

  const myLeaves = useMemo(() => {
    if (!activeEmployee) return [];
    return leaveRequests.filter((l) => l.employeeId === activeEmployee.id);
  }, [leaveRequests, activeEmployee]);

  const myPayrolls = useMemo(() => {
    if (!activeEmployee) return [];
    return payrollRecords.filter((p) => p.employeeId === activeEmployee.id);
  }, [payrollRecords, activeEmployee]);

  const currentMonthStats = useMemo(() => {
    const monthAtt = myAttendance.filter((a) => a.dateKey.startsWith(currentMonthKey));
    const dailyRate = activeEmployee?.dailyWage || DAILY_WAGE_DEFAULT;
    const daysPresent = monthAtt.length;
    const estimatedPay = monthAtt.reduce(
      (sum, item) => sum + (item.dailyWageEarned || dailyRate),
      0
    );
    return { daysPresent, estimatedPay, dailyRate };
  }, [myAttendance, currentMonthKey, activeEmployee]);

  const reportStats = useMemo(() => {
    const monthAtt = myAttendance.filter((a) => a.dateKey.startsWith(selectedMonth));
    const onTimeCount = monthAtt.filter((a) => a.punctuality === 'on_time').length;
    const lateCount = monthAtt.filter((a) => a.punctuality === 'late').length;
    const totalMinutes = monthAtt.reduce((sum, a) => sum + (a.workMinutes || 0), 0);
    const dailyRate = activeEmployee?.dailyWage || DAILY_WAGE_DEFAULT;
    const totalPay = monthAtt.reduce((sum, a) => sum + (a.dailyWageEarned || dailyRate), 0);
    return { monthAtt, onTimeCount, lateCount, totalMinutes, totalPay, dailyRate };
  }, [myAttendance, selectedMonth, activeEmployee]);

  const handleCameraConfirm = async (payload: {
    selfieDataUrl: string;
    location: string;
    notes: string;
  }) => {
    if (!activeEmployee) return;
    if (cameraMode === 'clock_in') {
      await submitCheckIn({
        employee: activeEmployee,
        schedule: employeeSchedule,
        selfieDataUrl: payload.selfieDataUrl,
        location: payload.location,
        notes: payload.notes,
      });
      setFeedbackToast('Clock-in foto selfie berhasil dicatat ke database.');
    } else if (cameraMode === 'clock_out' && todayAttendance) {
      await submitCheckOut({
        existingRecord: todayAttendance,
        selfieDataUrl: payload.selfieDataUrl,
        location: payload.location,
        notes: payload.notes,
      });
      setFeedbackToast('Clock-out foto selfie berhasil disimpan.');
    }
  };

  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmployee || leaveReason.trim().length < 3) return;
    setSubmittingLeave(true);
    try {
      await submitLeaveRequest({
        employee: activeEmployee,
        leaveType,
        startDate: leaveStart,
        endDate: leaveEnd < leaveStart ? leaveStart : leaveEnd,
        reason: leaveReason,
      });
      setLeaveReason('');
      setFeedbackToast('Pengajuan cuti berhasil dikirim ke Manager.');
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleSaveBiodata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmployee) return;
    setSavingBiodata(true);
    try {
      await updateOwnBiodata(activeEmployee.id, {
        phone: editPhone,
        address: editAddress,
        bankName: editBankName,
        bankAccount: editBankAccount,
        avatarUrl: activeEmployee.avatarUrl || '',
      });
      setFeedbackToast('Biodata berhasil diperbarui.');
    } finally {
      setSavingBiodata(false);
    }
  };

  const handleProfileCameraCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeEmployee || capturingAvatar) return;

    setCapturingAvatar(true);
    const reader = new FileReader();
    reader.onerror = () => {
      setCapturingAvatar(false);
      setFeedbackToast('Gagal membaca foto dari kamera. Silakan coba lagi.');
    };
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        setCapturingAvatar(false);
        setFeedbackToast('Format foto tidak didukung.');
      };
      img.onload = async () => {
        try {
          const size = 240;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setCapturingAvatar(false);
            return;
          }

          const minDim = Math.min(img.width, img.height);
          const sx = (img.width - minDim) / 2;
          const sy = (img.height - minDim) / 2;
          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

          let encoded = canvas.toDataURL('image/jpeg', 0.65);
          if (encoded.length > FIELD_LIMITS.avatarMax) {
            encoded = canvas.toDataURL('image/jpeg', 0.45);
          }

          await updateOwnBiodata(activeEmployee.id, {
            phone: editPhone || activeEmployee.phone || '-',
            address: editAddress || activeEmployee.address || '-',
            bankName: editBankName || activeEmployee.bankName || '-',
            bankAccount: editBankAccount || activeEmployee.bankAccount || '-',
            avatarUrl: encoded,
          });
          setFeedbackToast('Foto profil dari kamera berhasil langsung disimpan.');
        } catch {
          setFeedbackToast('Gagal menyimpan foto profil. Silakan coba lagi.');
        } finally {
          setCapturingAvatar(false);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveEssPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmployee || newEssPassword.trim().length < 4) return;
    setSavingEssPass(true);
    try {
      await updateOwnEssPassword(activeEmployee.id, newEssPassword.trim());
      setFeedbackToast('Password login ESS berhasil diperbarui.');
    } finally {
      setSavingEssPass(false);
    }
  };

  const timeFormatted = `${String(nowClock.getHours()).padStart(2, '0')}:${String(
    nowClock.getMinutes()
  ).padStart(2, '0')}:${String(nowClock.getSeconds()).padStart(2, '0')}`;

  const tabs: { id: EmployeeTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'beranda', label: 'Beranda', icon: Home },
    { id: 'presensi', label: 'Presensi', icon: Camera },
    { id: 'cuti', label: 'Cuti', icon: CalendarDays },
    { id: 'laporan', label: 'Laporan', icon: FileBarChart2 },
    { id: 'profil', label: 'Profil', icon: User },
  ];

  const monthOptions = useMemo(() => {
    const opts: string[] = [];
    const base = new Date();
    for (let i = 0; i < 6; i += 1) {
      const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
      opts.push(getCurrentMonthKey(d));
    }
    return opts;
  }, []);

  if (dataLoading && !activeEmployee) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-200 bg-white p-6">
          <div className="h-5 w-40 rounded bg-slate-200" />
          <div className="h-28 w-full rounded-2xl bg-slate-100" />
          <div className="h-12 w-full rounded-2xl bg-slate-200" />
        </div>
      </div>
    );
  }

  if (!activeEmployee) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center">
          <h2 className="text-lg font-bold text-slate-900">Profil Karyawan Belum Tersedia</h2>
          <p className="mt-2 text-sm text-slate-600">
            {authError ||
              'Data perusahaan sedang disiapkan dari Cloud Firestore atau Anda belum memiliki profil karyawan aktif.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {isAdmin && (
              <button
                type="button"
                onClick={() => switchWorkspaceMode('manager')}
                className="rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Buka Panel Backoffice
              </button>
            )}
            <button
              type="button"
              onClick={() => void forceSyncToCloud()}
              className="rounded-2xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Sinkron Ulang
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  const timeShort = `${String(nowClock.getHours()).padStart(2, '0')}:${String(
    nowClock.getMinutes()
  ).padStart(2, '0')}`;

  const bottomNavBar = (
    <nav
      aria-label="Navigasi Mobile Karyawan"
      className="h-16 bg-white border-t border-slate-200 px-3 grid grid-cols-5 items-center z-40 shrink-0"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition-colors cursor-pointer py-1 min-h-[44px] ${
              active ? 'text-teal-700' : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <Icon className="h-5 w-5" />
            <span className="truncate max-w-full">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );

  const tabContent = (
    <>
      {authError && (
        <div
          role="alert"
          className="mb-3 flex items-start justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
        >
          <span>{authError}</span>
          <button
            type="button"
            onClick={clearAuthError}
            className="rounded-lg p-1 text-red-700 hover:bg-red-100 shrink-0"
            aria-label="Tutup error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Admin Demo Switcher Bar when Admin previews Employee PWA */}
      {isAdmin && employees.length > 1 && (
        <div className="mb-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] text-slate-600 truncate">
              Preview ESS: <strong className="text-slate-900">{activeEmployee.fullName}</strong>
            </div>
            <span className="text-[10px] font-mono text-emerald-700 font-semibold shrink-0">
              {isCloudSynced ? 'Real-Time Sync' : 'Mode Lokal'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {employees
              .filter((emp) => emp.role === 'employee' && emp.status === 'active')
              .slice(0, 3)
              .map((emp) => {
                const selected = emp.id === activeEmployee.id;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => selectActiveEmployeeId(emp.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer min-h-[34px] ${
                      selected
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {emp.fullName}
                  </button>
                );
              })}
            {employees.length > 4 && (
              <select
                aria-label="Pilih karyawan demo lainnya"
                value={activeEmployee.id}
                onChange={(e) => selectActiveEmployeeId(e.target.value)}
                className="flex-1 min-w-[120px] rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-medium text-slate-800 focus:border-teal-600 focus:outline-none min-h-[34px]"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.employeeCode} · {emp.fullName}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: BERANDA */}
      {activeTab === 'beranda' && (
        <div className="space-y-3.5">
          {/* Employee Profile Card */}
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {activeEmployee.avatarUrl ? (
                <img
                  src={activeEmployee.avatarUrl}
                  alt={activeEmployee.fullName}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover ring-2 ring-slate-200 shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-slate-800 to-teal-700 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                  {activeEmployee.fullName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h1 className="text-sm font-bold text-slate-900 leading-tight truncate">
                  {activeEmployee.fullName}
                </h1>
                <p className="text-[11px] text-teal-700 font-mono font-semibold truncate">
                  {activeEmployee.employeeCode}
                </p>
                <span className="inline-block text-[10px] text-slate-500 font-medium truncate">
                  {activeEmployee.positionTitle} · {activeEmployee.department}
                </span>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="font-mono-tabular text-[11px] font-bold text-teal-700">
                {formatCurrencyIDR(activeEmployee.dailyWage || DAILY_WAGE_DEFAULT)}
              </span>
              <p className="text-[10px] text-slate-400">/hari</p>
            </div>
          </div>

          {/* Teal Shift Banner */}
          <div className="p-3 rounded-2xl text-xs border bg-teal-50/70 border-teal-200 text-teal-950">
            <div className="flex items-center justify-between gap-2 font-bold">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <span>
                  Jadwal Shift: {employeeSchedule?.startTime || '08:00'}–
                  {employeeSchedule?.endTime || '17:00'}
                </span>
              </span>
              <span className="font-mono-tabular text-[11px] text-teal-800">
                {formatDateDMY(todayKey)}
              </span>
            </div>
            <p className="text-[11px] text-teal-800 mt-1">
              {!todayAttendance
                ? 'Belum Clock-in Hari Ini'
                : todayAttendance.status === 'checked_in'
                ? 'Sudah Clock-in · Aktif Bekerja'
                : 'Presensi Hari Ini Selesai'}
            </p>
          </div>

          {/* Live Clock & Clock-in / Clock-out Selfie Card */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs space-y-3.5">
            <div className="text-center">
              <div className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                {todayDayShort}, {formatDateDMY(todayKey)}
              </div>
              <div className="text-2xl font-extrabold text-slate-900 font-mono-tabular mt-0.5">
                {timeFormatted} WIB
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-center">
              <div className="rounded-xl bg-slate-50 border border-slate-200 py-2 px-2.5">
                <p className="text-[10px] text-slate-500 font-semibold">Clock-in</p>
                <p className="font-mono-tabular text-sm font-bold text-slate-900 mt-0.5">
                  {todayAttendance?.checkInTime || '—'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 py-2 px-2.5">
                <p className="text-[10px] text-slate-500 font-semibold">Clock-out</p>
                <p className="font-mono-tabular text-sm font-bold text-slate-900 mt-0.5">
                  {todayAttendance?.checkOutTime || '—'}
                </p>
              </div>
            </div>

            {todayAttendance?.checkInSelfie && (
              <button
                type="button"
                onClick={() => setPreviewAttendance(todayAttendance)}
                className="w-full p-2.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3 text-left hover:border-teal-300 transition-colors cursor-pointer"
              >
                <img
                  src={todayAttendance.checkInSelfie}
                  alt="Selfie Clock-in"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                />
                <div className="text-xs min-w-0">
                  <div className="font-bold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Selfie Clock-in Tercatat</span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                    Clock-in: {todayAttendance.checkInTime} WIB
                  </div>
                  {todayAttendance.checkOutTime && (
                    <div className="text-[11px] text-slate-500 font-mono">
                      Clock-out: {todayAttendance.checkOutTime} WIB
                    </div>
                  )}
                </div>
              </button>
            )}

            {!todayAttendance && (
              <button
                type="button"
                onClick={() => setCameraMode('clock_in')}
                className="w-full py-3.5 rounded-2xl flex items-center justify-center gap-2 bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-sm transition-all cursor-pointer min-h-[46px]"
              >
                <Camera className="w-4 h-4" />
                <span>Clock-in dengan Selfie</span>
              </button>
            )}

            {todayAttendance && todayAttendance.status !== 'checked_out' && (
              <button
                type="button"
                onClick={() => setCameraMode('clock_out')}
                className="w-full py-3.5 rounded-2xl flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer min-h-[46px]"
              >
                <Camera className="w-4 h-4" />
                <span>Clock-out dengan Selfie</span>
              </button>
            )}

            {todayAttendance && todayAttendance.status === 'checked_out' && (
              <div className="w-full py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center gap-2 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>Clock-in &amp; Clock-out Hari Ini Selesai</span>
              </div>
            )}
          </div>

          {/* 2-col Monthly Summary */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs">
              <p className="text-[11px] text-slate-500">Hari Masuk</p>
              <p className="mt-1 font-mono-tabular text-xl font-bold text-slate-900">
                {currentMonthStats.daysPresent}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {formatMonthTitle(currentMonthKey)}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs">
              <p className="text-[11px] text-slate-500">Estimasi Gaji</p>
              <p className="mt-1 font-mono-tabular text-base font-bold text-teal-700 truncate">
                {formatCurrencyIDR(currentMonthStats.estimatedPay)}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {myLeaves.filter((l) => l.status === 'pending').length} Cuti Menunggu
              </p>
            </div>
          </div>

          {/* 2 Quick Actions */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('cuti')}
              className="p-3 bg-white rounded-2xl border border-slate-200 text-left font-bold text-slate-800 hover:bg-slate-100 transition-colors flex items-center justify-between cursor-pointer min-h-[48px]"
            >
              <span>Ajukan Cuti / Izin</span>
              <CalendarDays className="w-4 h-4 text-teal-700 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => {
                setProfilSubTab('gaji');
                setActiveTab('profil');
              }}
              className="p-3 bg-white rounded-2xl border border-slate-200 text-left font-bold text-slate-800 hover:bg-slate-100 transition-colors flex items-center justify-between cursor-pointer min-h-[48px]"
            >
              <span>Lihat Slip Gaji</span>
              <Wallet className="w-4 h-4 text-teal-700 shrink-0" />
            </button>
          </div>
        </div>
      )}

        {/* TAB 2: PRESENSI (CLOCK-IN & CLOCK-OUT FOTO SELFIE) */}
        {activeTab === 'presensi' && (
          <div className="space-y-4">
            <div className={`flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 ${phoneFrame ? '' : 'sm:flex-row sm:items-center sm:justify-between'}`}>
              <div>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {timeFormatted}
                </p>
                <h1 className="mt-1 text-base font-bold text-slate-900">
                  Presensi Clock-in &amp; Clock-out (Foto Selfie)
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  {todayDayShort},{' '}
                  <span className="font-mono text-slate-800">{formatDateDMY(todayKey)}</span> · Klik
                  tombol Clock-in atau Clock-out sekalian mengambil foto selfie.
                </p>
              </div>
              <div className={`grid grid-cols-2 gap-2.5 ${phoneFrame ? '' : 'sm:flex sm:items-center'}`}>
                <button
                  type="button"
                  disabled={Boolean(todayAttendance)}
                  onClick={() => setCameraMode('clock_in')}
                  className={`inline-flex items-center justify-center gap-2 rounded-2xl px-3 py-3 text-xs font-bold min-h-[46px] whitespace-nowrap transition-colors ${
                    todayAttendance
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 cursor-default'
                      : 'bg-teal-700 text-white hover:bg-teal-800'
                  }`}
                >
                  <Camera className="h-4 w-4 shrink-0" />
                  <span>
                    {todayAttendance ? `Masuk ${todayAttendance.checkInTime}` : 'Clock-in Selfie'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!todayAttendance || todayAttendance.status === 'checked_out'}
                  onClick={() => setCameraMode('clock_out')}
                  className={`inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold min-h-[46px] whitespace-nowrap transition-colors ${
                    todayAttendance?.status === 'checked_out'
                      ? 'border border-slate-200 bg-slate-50 text-slate-700 cursor-default'
                      : !todayAttendance
                      ? 'border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  <Camera className="h-4 w-4" />
                  <span>
                    {todayAttendance?.status === 'checked_out'
                      ? `Pulang ${todayAttendance.checkOutTime}`
                      : 'Clock-out Selfie'}
                  </span>
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3.5">
                <h2 className="text-sm font-bold text-slate-900">
                  Log Kehadiran ({myAttendance.length} Catatan)
                </h2>
              </div>

              {myAttendance.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Belum ada data presensi Clock-in. Klik Clock-in Selfie di atas untuk memulai.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {myAttendance.map((att) => (
                    <div
                      key={att.id}
                      onClick={() => setPreviewAttendance(att)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === 'Enter' && setPreviewAttendance(att)}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="flex -space-x-2 shrink-0">
                          <img
                            src={att.checkInSelfie}
                            alt="Clock-in selfie"
                            className="h-11 w-11 rounded-2xl object-cover border-2 border-white shadow-xs"
                          />
                          {att.checkOutSelfie && (
                            <img
                              src={att.checkOutSelfie}
                              alt="Clock-out selfie"
                              className="h-11 w-11 rounded-2xl object-cover border-2 border-white shadow-xs"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                            {formatDateDMY(att.dateKey)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600 font-mono tabular-nums">
                            Clock-in {att.checkInTime} · Clock-out {att.checkOutTime || 'Belum'}
                            {att.workMinutes > 0 ? ` · ${formatDurationMinutes(att.workMinutes)}` : ''}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 truncate">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span>{att.checkInLocation}</span>
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                          {formatCurrencyIDR(att.dailyWageEarned)}
                        </p>
                        <p
                          className={`mt-0.5 text-xs font-semibold ${
                            att.punctuality === 'on_time' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {att.punctuality === 'on_time' ? 'Tepat Waktu' : 'Terlambat'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: CUTI */}
        {activeTab === 'cuti' && (
          <div className={`grid grid-cols-1 gap-4 ${phoneFrame ? '' : 'lg:grid-cols-12 items-start'}`}>
            <div className={`${phoneFrame ? '' : 'lg:col-span-7'} space-y-4`}>
              <LeaveCalendar
                leaves={myLeaves}
                schedule={employeeSchedule}
                onSelectDateForLeave={(dateKey) => {
                  setLeaveStart(dateKey);
                  setLeaveEnd(dateKey);
                  setFeedbackToast(`Tanggal pengajuan diatur ke ${formatDateDMY(dateKey)}.`);
                }}
              />

              <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="text-base font-bold text-slate-900">
                  Riwayat Pengajuan Cuti ({myLeaves.length})
                </h2>

                {myLeaves.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">Belum ada pengajuan cuti.</p>
                ) : (
                  <div className="mt-4 divide-y divide-slate-100">
                    {myLeaves.map((lv) => (
                      <div key={lv.id} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {getLeaveTypeLabel(lv.leaveType)} ·{' '}
                              <span className="font-mono text-xs text-slate-600 tabular-nums">
                                {lv.totalDays} hari
                              </span>
                            </p>
                            <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                              {formatDateDMY(lv.startDate)} – {formatDateDMY(lv.endDate)}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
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
                              {lv.status === 'approved' && <CheckCircle2 className="h-3.5 w-3.5" />}
                              {lv.status === 'rejected' && <XCircle className="h-3.5 w-3.5" />}
                              {lv.status === 'pending' && <Clock className="h-3.5 w-3.5" />}
                              <span>{getLeaveStatusLabel(lv.status)}</span>
                            </span>
                            {lv.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => cancelOwnLeaveRequest(lv.id)}
                                className="rounded-xl border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                              >
                                Batalkan
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="mt-2 text-xs text-slate-700 leading-relaxed">{lv.reason}</p>
                        {lv.reviewerNote && (
                          <p className="mt-1.5 text-xs text-slate-500">
                            Catatan Manager ({lv.reviewedBy}): {lv.reviewerNote}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <section className={`${phoneFrame ? '' : 'lg:col-span-5'} rounded-3xl border border-slate-200 bg-white p-4 sm:p-5`}>
              <h1 className="text-lg font-bold text-slate-900">Ajukan Cuti / Izin</h1>
              <p className="mt-1 text-xs text-slate-500">
                Pengajuan langsung dikirim ke Panel Backoffice Manager untuk persetujuan.
              </p>

              <form onSubmit={handleLeaveSubmit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="leave-type" className="block text-xs font-semibold text-slate-700">
                    Jenis Pengajuan
                  </label>
                  <select
                    id="leave-type"
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value as 'annual' | 'sick' | 'special')}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    <option value="annual">Cuti Tahunan</option>
                    <option value="sick">Izin Sakit</option>
                    <option value="special">Izin Khusus</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="leave-start" className="block text-xs font-semibold text-slate-700">
                      Tanggal Mulai
                    </label>
                    <input
                      id="leave-start"
                      type="date"
                      value={leaveStart}
                      onChange={(e) => {
                        setLeaveStart(e.target.value);
                        if (e.target.value > leaveEnd) setLeaveEnd(e.target.value);
                      }}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="leave-end" className="block text-xs font-semibold text-slate-700">
                      Tanggal Selesai
                    </label>
                    <input
                      id="leave-end"
                      type="date"
                      min={leaveStart}
                      value={leaveEnd}
                      onChange={(e) => setLeaveEnd(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                      required
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 font-mono tabular-nums">
                  Periode: {formatDateDMY(leaveStart)} s/d {formatDateDMY(leaveEnd)} (
                  {calculateDaysBetween(leaveStart, leaveEnd)} hari)
                </div>

                <div>
                  <label htmlFor="leave-reason" className="block text-xs font-semibold text-slate-700">
                    Alasan Pengajuan
                  </label>
                  <textarea
                    id="leave-reason"
                    rows={3}
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    minLength={3}
                    maxLength={400}
                    placeholder="Jelaskan keperluan cuti atau izin Anda..."
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingLeave}
                  className="w-full rounded-2xl bg-slate-900 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 min-h-[48px]"
                >
                  {submittingLeave ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan Cuti'}
                </button>
              </form>
            </section>
          </div>
        )}

        {/* TAB 4: LAPORAN */}
        {activeTab === 'laporan' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5">
              <div>
                <h1 className="text-lg font-bold text-slate-900">Laporan Kehadiran & Pendapatan</h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  Akumulasi presensi harian dengan tarif{' '}
                  {formatCurrencyIDR(reportStats.dailyRate)}/hari.
                </p>
              </div>
              <select
                aria-label="Pilih bulan laporan"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-800 focus:border-emerald-600 focus:outline-none"
              >
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthTitle(m)}
                  </option>
                ))}
              </select>
            </div>

            <div className={`grid grid-cols-2 gap-3 ${phoneFrame ? '' : 'sm:grid-cols-4 sm:gap-4'}`}>
              <div className="rounded-3xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Total Hari Masuk</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {reportStats.monthAtt.length}
                </p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Tepat Waktu / Telat</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {reportStats.onTimeCount}{' '}
                  <span className="text-sm font-normal text-slate-500">/ {reportStats.lateCount}</span>
                </p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Total Jam Kerja</p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {formatDurationMinutes(reportStats.totalMinutes)}
                </p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Akumulasi Upah</p>
                <p className="mt-1.5 font-mono text-xl font-bold text-emerald-700 tabular-nums">
                  {formatCurrencyIDR(reportStats.totalPay)}
                </p>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3.5">
                <h2 className="text-sm font-bold text-slate-900">
                  Rincian Harian — {formatMonthTitle(selectedMonth)}
                </h2>
              </div>
              {reportStats.monthAtt.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Tidak ada catatan presensi pada bulan ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Tanggal</th>
                        <th className="px-5 py-3 font-semibold">Clock-in</th>
                        <th className="px-5 py-3 font-semibold">Clock-out</th>
                        <th className="px-5 py-3 font-semibold">Durasi</th>
                        <th className="px-5 py-3 font-semibold">Status</th>
                        <th className="px-5 py-3 font-semibold text-right">Upah Harian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {reportStats.monthAtt.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/60">
                          <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatDateDMY(row.dateKey)}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-700 tabular-nums">
                            {row.checkInTime}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-700 tabular-nums">
                            {row.checkOutTime || '--:--'}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-600 tabular-nums">
                            {row.workMinutes > 0 ? formatDurationMinutes(row.workMinutes) : '-'}
                          </td>
                          <td className="px-5 py-3 text-xs font-medium">
                            <span
                              className={
                                row.punctuality === 'on_time' ? 'text-emerald-700' : 'text-amber-700'
                              }
                            >
                              {row.punctuality === 'on_time' ? 'Tepat Waktu' : 'Terlambat'}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                            {formatCurrencyIDR(row.dailyWageEarned)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: PROFIL (BIODATA & GAJI) */}
        {activeTab === 'profil' && (
          <div className="space-y-5">
            {/* Profile Header & Sub-tab Segmented Control */}
            <div className={`flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 ${phoneFrame ? '' : 'sm:flex-row sm:items-center sm:justify-between'}`}>
              <div className="flex items-center gap-3.5">
                <div className="relative shrink-0">
                  {activeEmployee.avatarUrl ? (
                    <img
                      src={activeEmployee.avatarUrl}
                      alt={activeEmployee.fullName}
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 rounded-2xl object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-slate-800 to-teal-700 text-base font-bold text-white">
                      {activeEmployee.fullName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <label
                    title="Ambil Foto Profil dari Kamera & Langsung Simpan"
                    className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-teal-700 text-white shadow-xs hover:bg-teal-800"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      disabled={capturingAvatar}
                      onChange={handleProfileCameraCapture}
                      aria-label="Ambil foto profil dari kamera"
                      className="sr-only"
                    />
                  </label>
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="text-base font-bold text-slate-900 truncate">{activeEmployee.fullName}</h1>
                  <p className="text-xs text-slate-600 truncate">
                    {activeEmployee.positionTitle} · {activeEmployee.department}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                    {activeEmployee.employeeCode} · Bergabung {formatDateDMY(activeEmployee.joinDate)}
                  </p>
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-[11px] font-bold text-teal-800 hover:bg-teal-100 min-h-[44px]">
                    <Camera className="h-3.5 w-3.5 text-teal-700" />
                    <span>{capturingAvatar ? 'Menyimpan Foto...' : 'Foto Kamera & Langsung Simpan'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      disabled={capturingAvatar}
                      onChange={handleProfileCameraCapture}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className={`flex items-center gap-2 rounded-2xl bg-slate-100 p-1 self-start ${phoneFrame ? '' : 'sm:self-center'}`}>
                <button
                  type="button"
                  onClick={() => setProfilSubTab('biodata')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                    profilSubTab === 'biodata'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  <span>Biodata</span>
                </button>
                <button
                  type="button"
                  onClick={() => setProfilSubTab('gaji')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                    profilSubTab === 'gaji'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span>Gaji</span>
                </button>
              </div>
            </div>

            {profilSubTab === 'biodata' ? (
              <div className={`grid grid-cols-1 gap-4 ${phoneFrame ? '' : 'lg:grid-cols-12'}`}>
                <div className={`${phoneFrame ? '' : 'lg:col-span-8'} space-y-4`}>
                  <form
                    onSubmit={handleSaveBiodata}
                    className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
                  >
                    <h2 className="text-base font-bold text-slate-900">Biodata & Kontak Karyawan</h2>

                    <div className={`grid grid-cols-1 gap-4 ${phoneFrame ? '' : 'sm:grid-cols-2'}`}>
                      <div>
                        <span className="block text-xs font-semibold text-slate-500">Email Login ESS</span>
                        <p className="mt-1 font-mono text-sm font-medium text-slate-900 break-all">
                          {activeEmployee.email}
                        </p>
                      </div>
                      <div>
                        <span className="block text-xs font-semibold text-slate-500">
                          Tanggal Bergabung
                        </span>
                        <p className="mt-1 font-mono text-sm font-medium text-slate-900 tabular-nums">
                          {formatDateDMY(activeEmployee.joinDate)}
                        </p>
                      </div>
                    </div>

                    <div className={`grid grid-cols-1 gap-4 ${phoneFrame ? '' : 'sm:grid-cols-2'} pt-2 border-t border-slate-100`}>
                      <div>
                        <label htmlFor="bio-phone" className="block text-xs font-semibold text-slate-700">
                          Nomor Telepon
                        </label>
                        <input
                          id="bio-phone"
                          type="text"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          maxLength={30}
                          className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="bio-bank" className="block text-xs font-semibold text-slate-700">
                          Bank Payroll
                        </label>
                        <input
                          id="bio-bank"
                          type="text"
                          value={editBankName}
                          onChange={(e) => setEditBankName(e.target.value)}
                          maxLength={60}
                          className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className={`grid grid-cols-1 gap-4 ${phoneFrame ? '' : 'sm:grid-cols-2'}`}>
                      <div>
                        <label htmlFor="bio-acc" className="block text-xs font-semibold text-slate-700">
                          Nomor Rekening
                        </label>
                        <input
                          id="bio-acc"
                          type="text"
                          value={editBankAccount}
                          onChange={(e) => setEditBankAccount(e.target.value)}
                          maxLength={40}
                          className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="bio-addr" className="block text-xs font-semibold text-slate-700">
                          Alamat Domisili
                        </label>
                        <input
                          id="bio-addr"
                          type="text"
                          value={editAddress}
                          onChange={(e) => setEditAddress(e.target.value)}
                          maxLength={250}
                          className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={savingBiodata}
                        className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 min-h-[44px]"
                      >
                        <Save className="h-4 w-4" />
                        <span>{savingBiodata ? 'Menyimpan...' : 'Simpan Perubahan Biodata'}</span>
                      </button>
                    </div>
                  </form>

                  {/* ESS Security Box */}
                  <form
                    onSubmit={handleSaveEssPassword}
                    className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base font-bold text-slate-900">Keamanan Login ESS</h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Kredensial Employee Self Service (dikelola bersama tim Backoffice).
                        </p>
                      </div>
                      <KeyRound className="h-5 w-5 text-emerald-700 shrink-0" />
                    </div>

                    <div className={`grid grid-cols-1 gap-4 ${phoneFrame ? '' : 'sm:grid-cols-2'}`}>
                      <div>
                        <span className="block text-xs font-semibold text-slate-600">
                          Status Akses ESS
                        </span>
                        <p className="mt-1.5 text-sm font-semibold text-emerald-700">
                          {activeEmployee.essLoginEnabled ? 'Aktif' : 'Dinonaktifkan'}
                        </p>
                      </div>
                      <div>
                        <label
                          htmlFor="ess-own-pass"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Kata Sandi ESS
                        </label>
                        <div className="relative mt-1.5">
                          <input
                            id="ess-own-pass"
                            type={showEssPass ? 'text' : 'password'}
                            value={newEssPassword}
                            onChange={(e) => setNewEssPassword(e.target.value)}
                            minLength={4}
                            maxLength={64}
                            className="w-full rounded-xl border border-slate-200 py-2 pl-3.5 pr-10 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowEssPass((v) => !v)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                            aria-label="Tampilkan sandi ESS"
                          >
                            {showEssPass ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={savingEssPass}
                      className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-60 min-h-[42px]"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-emerald-700" />
                      <span>{savingEssPass ? 'Memperbarui...' : 'Perbarui Kata Sandi ESS'}</span>
                    </button>
                  </form>
                </div>

                <aside className={`${phoneFrame ? '' : 'lg:col-span-4'} rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 h-fit`}>
                  <h2 className="text-base font-bold text-slate-900">Pengaturan Aplikasi</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Pasang KaryaPulse ke layar utama ponsel untuk pengalaman aplikasi native dan
                    dukungan offline.
                  </p>
                  <div className="flex flex-col gap-2.5">
                    <PWAInstallButton />
                    {isCloudSynced ? (
                      <div className="inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800 min-h-[44px]">
                        <Cloud className="h-4 w-4 text-emerald-700" />
                        <span>Database Firebase Online Aktif</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => loginWithGoogle('employee')}
                        className="inline-flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 min-h-[44px]"
                      >
                        <Database className="h-4 w-4 text-amber-700" />
                        <span>Hubungkan Firebase Online</span>
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => switchWorkspaceMode('manager')}
                        className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[44px]"
                      >
                        <ArrowLeftRight className="h-4 w-4 text-emerald-700" />
                        <span>Beralih ke Panel Backoffice</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={logout}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100 min-h-[44px]"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Keluar Akun</span>
                    </button>
                  </div>
                </aside>
              </div>
            ) : (
              /* SUB-TAB GAJI */
              <div className="space-y-5">
                <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900 p-5 sm:p-6 text-white">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-teal-300">
                        Estimasi Gaji Berjalan ({formatMonthTitle(currentMonthKey)})
                      </p>
                      <p className="mt-1 font-mono text-3xl font-bold text-white tabular-nums">
                        {formatCurrencyIDR(currentMonthStats.estimatedPay)}
                      </p>
                      <p className="mt-1 text-xs text-slate-300">
                        Dihitung otomatis dari kehadiran Clock-in tercatat ×{' '}
                        {formatCurrencyIDR(currentMonthStats.dailyRate)}/hari.
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/10 px-4 py-3 text-right">
                      <p className="text-[11px] text-slate-300">Hari Masuk</p>
                      <p className="font-mono text-lg font-bold text-teal-300 tabular-nums">
                        {currentMonthStats.daysPresent} hari
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden">
                  <div className="border-b border-slate-100 px-5 py-3.5">
                    <h2 className="text-sm font-bold text-slate-900">
                      Riwayat Slip Gaji Resmi ({myPayrolls.length})
                    </h2>
                  </div>

                  {myPayrolls.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      Slip gaji resmi akan muncul di sini setelah Manager memproses Payroll di Panel Backoffice.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {myPayrolls.map((pay) => (
                        <div key={pay.id} className="p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-slate-900">
                                Periode {formatMonthTitle(pay.periodMonth)}
                              </p>
                              <p className="font-mono text-xs text-slate-500 tabular-nums">
                                {pay.periodLabel}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                                {formatCurrencyIDR(pay.netPay)}
                              </p>
                              <p
                                className={`text-xs font-semibold ${
                                  pay.status === 'paid' ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {pay.status === 'paid'
                                  ? `Dibayar · ${formatDateDMY(pay.paidDate)}`
                                  : 'Draft Payroll'}
                              </p>
                            </div>
                          </div>

                          <div className={`grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-3 text-xs ${phoneFrame ? '' : 'sm:grid-cols-4'} font-mono tabular-nums`}>
                            <div>
                              <span className="block text-slate-500 font-sans">Hari Masuk</span>
                              <span className="font-semibold text-slate-900">{pay.daysPresent} hari</span>
                            </div>
                            <div>
                              <span className="block text-slate-500 font-sans">Gaji Pokok</span>
                              <span className="font-semibold text-slate-900">
                                {formatCurrencyIDR(pay.basePay)}
                              </span>
                            </div>
                            <div>
                              <span className="block text-slate-500 font-sans">Tunjangan</span>
                              <span className="font-semibold text-emerald-700">
                                +{formatCurrencyIDR(pay.allowance)}
                              </span>
                            </div>
                            <div>
                              <span className="block text-slate-500 font-sans">Potongan</span>
                              <span className="font-semibold text-red-700">
                                -{formatCurrencyIDR(pay.deduction)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
    </>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans selection:bg-teal-100 selection:text-teal-900">
      {/* Top Bar Matching Reference */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 lg:px-6 py-2.5 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 shrink-0">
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

          {isAdmin ? (
            <div className="hidden md:flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => switchWorkspaceMode('manager')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-600 hover:text-slate-900 transition-all whitespace-nowrap cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5 text-teal-700" />
                <span>Web Back Office</span>
              </button>
              <button
                type="button"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-white text-slate-900 shadow-xs whitespace-nowrap cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5 text-teal-700" />
                <span>Aplikasi Mobile Karyawan</span>
              </button>
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2 bg-teal-50 px-3 py-1.5 rounded-lg border border-teal-200 text-xs font-semibold text-teal-900">
              <Smartphone className="w-3.5 h-3.5 text-teal-700" />
              <span>Aplikasi Mobile Karyawan</span>
              <span className="text-[10px] font-mono bg-white text-slate-600 px-1.5 py-0.5 rounded border border-slate-200">
                ESS Aktif
              </span>
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {isCloudSynced ? (
              <button
                type="button"
                onClick={() => void forceSyncToCloud()}
                disabled={syncingCloud}
                title="Klik untuk sinkronisasi ulang data ke Firebase Firestore"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <Cloud className="w-3.5 h-3.5 text-emerald-700" />
                <span className="hidden sm:inline">
                  {syncingCloud ? 'Sinkron...' : 'Firebase Online'}
                </span>
                <span className="sm:hidden">{syncingCloud ? 'Sync...' : 'Online'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => loginWithGoogle('employee', activeEmployee.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 cursor-pointer whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5 text-amber-700" />
                <span className="hidden sm:inline">Lokal · Hubungkan Firebase</span>
                <span className="sm:hidden">Sync Firebase</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPhoneFrame((v) => !v)}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              title={phoneFrame ? 'Tampilan Penuh' : 'Bingkai Ponsel'}
            >
              {phoneFrame ? (
                <Maximize2 className="w-3.5 h-3.5 text-teal-700" />
              ) : (
                <Smartphone className="w-3.5 h-3.5 text-teal-700" />
              )}
              <span className="hidden xl:inline">
                {phoneFrame ? 'Tampilan Penuh' : 'Bingkai Ponsel'}
              </span>
            </button>
            <div className="hidden sm:block">
              <PWAInstallButton compact />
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
      </header>

      {/* Toast Feedback */}
      {feedbackToast && (
        <div
          role="status"
          className="fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-2xl border border-teal-200 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
        >
          {feedbackToast}
        </div>
      )}

      {/* Main Content: Phone Frame Mode (Desktop) + Edge-to-Edge (Mobile) */}
      <main className="flex-1 flex flex-col items-center justify-center p-0 md:p-4">
        {phoneFrame ? (
          <>
            {/* Desktop Centered iPhone Frame */}
            <div className="hidden md:flex flex-col items-center justify-center py-2">
              <div className="text-center mb-3">
                <span className="text-xs font-bold text-slate-700 font-mono bg-white px-3 py-1 rounded-md border border-slate-200 shadow-xs inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
                  <span>
                    KaryaPulse Mobile · {activeEmployee.fullName} ({activeEmployee.employeeCode})
                  </span>
                </span>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Aplikasi PWA karyawan dengan Clock-in &amp; Clock-out foto selfie langsung dan perhitungan gaji harian
                </p>
              </div>

              <div className="relative w-[390px] h-[780px] bg-slate-900 rounded-[50px] p-3 shadow-2xl border-4 border-slate-700/80 ring-12 ring-slate-900/20 select-none">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-slate-900 rounded-b-2xl z-50 flex items-center justify-center">
                  <div className="w-12 h-3.5 bg-black rounded-full flex items-center justify-end pr-1">
                    <div className="w-2 h-2 rounded-full bg-slate-800" />
                  </div>
                </div>

                <div className="w-full h-full bg-slate-50 rounded-[40px] overflow-hidden flex flex-col justify-between relative text-slate-800 font-sans">
                  <div className="h-10 pt-2 px-6 flex items-center justify-between text-xs font-bold text-slate-900 z-40 bg-white/80 backdrop-blur-xs shrink-0">
                    <span className="font-mono text-[11px]">{timeShort}</span>
                    <div className="flex items-center gap-1.5 text-slate-800">
                      <Signal className="w-3.5 h-3.5" />
                      <Wifi className="w-3.5 h-3.5" />
                      <BatteryFull className="w-4 h-4 text-emerald-600" />
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto px-4 py-3">{tabContent}</div>
                  {bottomNavBar}
                </div>
              </div>
            </div>

            {/* Real Mobile Viewport (< 768px) */}
            <div className="w-full md:hidden pb-20 px-4 pt-4">
              {tabContent}
              <div className="fixed bottom-0 left-0 right-0 z-40 pb-safe bg-white border-t border-slate-200">
                {bottomNavBar}
              </div>
            </div>
          </>
        ) : (
          /* Desktop Expanded Full View Mode */
          <div className="w-full max-w-4xl mx-auto px-4 pt-4 pb-24">
            {tabContent}
            <div className="fixed bottom-0 left-0 right-0 z-40 pb-safe bg-white border-t border-slate-200">
              <div className="max-w-4xl mx-auto">{bottomNavBar}</div>
            </div>
          </div>
        )}
      </main>

      {/* Camera Selfie Modal (Clock-in / Clock-out) */}
      {cameraMode && (
        <SelfieCameraModal
          mode={cameraMode}
          employeeName={activeEmployee.fullName}
          onClose={() => setCameraMode(null)}
          onConfirm={handleCameraConfirm}
        />
      )}

      {/* Attendance Detail Selfie Modal */}
      {previewAttendance && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Detail Foto Selfie Presensi</h3>
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  {formatDateDMY(previewAttendance.dateKey)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewAttendance(null)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Tutup detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-700">
                  Clock-in ({previewAttendance.checkInTime})
                </p>
                <img
                  src={previewAttendance.checkInSelfie}
                  alt="Foto Clock-in"
                  className="aspect-square w-full rounded-2xl object-cover border border-slate-200"
                />
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {previewAttendance.checkInLocation}
                </p>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-700">
                  Clock-out ({previewAttendance.checkOutTime || '--:--'})
                </p>
                {previewAttendance.checkOutSelfie ? (
                  <>
                    <img
                      src={previewAttendance.checkOutSelfie}
                      alt="Foto Clock-out"
                      className="aspect-square w-full rounded-2xl object-cover border border-slate-200"
                    />
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      {previewAttendance.checkOutLocation}
                    </p>
                  </>
                ) : (
                  <div className="flex aspect-square items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
                    Belum Clock-out
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
