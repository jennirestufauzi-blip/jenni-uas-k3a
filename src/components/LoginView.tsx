import React, { useState } from 'react';
import {
  BatteryFull,
  Building2,
  CheckCircle2,
  Database,
  ShieldCheck,
  Signal,
  Smartphone,
  Users,
  Wifi,
  Zap,
} from 'lucide-react';
import { useHRM } from '../context/HRMContext';
import {
  DAILY_WAGE_DEFAULT,
  DEMO_ACCOUNTS,
  DemoEmployeeAccount,
  QUICK_DEMO_EMPLOYEES,
  WorkspaceMode,
} from '../types/hrm';
import { formatCurrencyIDR, formatDateDMY, getTodayDateKey } from '../utils/format';
import { PWAInstallButton } from './PWAInstallButton';

export const LoginView: React.FC = () => {
  const { loginWithGoogle, loginWithQuickDemo, firebaseReachable, authError, clearAuthError } = useHRM();

  const [preferredMode, setPreferredMode] = useState<WorkspaceMode>('manager');
  const [submitting, setSubmitting] = useState(false);

  const todayKey = getTodayDateKey();

  const handleSwitchMode = (mode: WorkspaceMode) => {
    clearAuthError();
    setPreferredMode(mode);
  };

  const handleQuickDemo = (mode: WorkspaceMode, employeeId?: string) => {
    clearAuthError();
    setSubmitting(true);
    try {
      loginWithQuickDemo(mode, employeeId);
    } finally {
      setSubmitting(false);
    }
  };

  const employeeLoginCard = (
    <div className="w-full max-w-sm mx-auto bg-white rounded-3xl border border-slate-200 shadow-md overflow-hidden p-4 space-y-3.5 text-slate-800">
      <div className="text-center space-y-1">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-slate-800 to-teal-700 text-white flex items-center justify-center mx-auto shadow-sm">
          <Smartphone className="w-5 h-5" />
        </div>
        <h2 className="text-base font-bold font-display text-slate-900">
          Karya<span className="text-teal-700">Pulse</span> Mobile
        </h2>
        <p className="text-[11px] text-slate-500">
          Demo Login Cepat · Sekali Klik Masuk Tanpa Email
        </p>
      </div>

      {authError && preferredMode === 'employee' && (
        <div
          role="alert"
          className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold text-center"
        >
          {authError}
        </div>
      )}

      {/* Demo Login Cepat: Manajer + Jenni, Nazla, Bella */}
      <div className="p-3 rounded-2xl border border-teal-200 bg-teal-50/70 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold text-teal-900 uppercase font-mono flex items-center gap-1">
            <Zap className="w-3 h-3 text-teal-700" />
            <span>Demo Login Cepat (1-Klik)</span>
          </span>
          <span className="text-[10px] font-mono font-bold text-teal-800">Tanpa Email</span>
        </div>

        {/* Quick Demo Manajer */}
        <div className="p-2 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={DEMO_ACCOUNTS.manager.avatar}
              alt={DEMO_ACCOUNTS.manager.name}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                Manajer · {DEMO_ACCOUNTS.manager.name}
              </div>
              <div className="text-[10px] text-slate-500 font-mono truncate">
                Back Office · Admin SDM
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleQuickDemo('manager')}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-bold shrink-0 transition-colors cursor-pointer whitespace-nowrap min-h-[38px] disabled:opacity-60"
          >
            Masuk →
          </button>
        </div>

        {/* Quick Demo Karyawan: Jenni, Nazla, Bella */}
        <div className="space-y-1.5">
          {QUICK_DEMO_EMPLOYEES.map((emp) => (
            <div
              key={emp.id}
              className="p-2 rounded-xl border border-slate-200 bg-white hover:border-teal-300 transition-colors flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`w-8 h-8 rounded-lg text-white flex items-center justify-center text-[11px] font-bold shrink-0 ${emp.accentClass}`}
                >
                  {emp.initials}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{emp.name}</div>
                  <div className="text-[10px] text-slate-500 font-mono truncate">
                    {emp.employeeCode} · {emp.roleTitle}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleQuickDemo('employee', emp.id)}
                className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold shrink-0 transition-colors cursor-pointer whitespace-nowrap min-h-[38px] disabled:opacity-60"
              >
                Masuk →
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Optional Firebase Online connection */}
      <div className="p-2.5 rounded-2xl border border-slate-200 bg-slate-50 text-center space-y-1.5">
        <button
          type="button"
          onClick={() => void loginWithGoogle('employee')}
          className="text-[11px] font-bold text-slate-700 hover:text-teal-700 underline cursor-pointer"
        >
          Hubungkan ke Firebase Online (Opsional)
        </button>
        <p className="text-[10px] text-slate-500 leading-snug">
          Gunakan tombol di atas jika ingin menyinkronkan antar perangkat secara cloud.
        </p>
      </div>

      <div className="pt-2 text-center border-t border-slate-100">
        <button
          type="button"
          onClick={() => handleSwitchMode('manager')}
          className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
        >
          Administrator atau Manajer?{' '}
          <strong className="text-teal-700 underline">Buka Back Office →</strong>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-4 sm:p-6 lg:p-8 font-sans selection:bg-teal-100 selection:text-teal-900">
      {/* Top Bar: Brand + Mode Switcher */}
      <div className="w-full max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 pb-6">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-slate-800 to-teal-700 text-white flex items-center justify-center font-bold text-base shadow-sm shrink-0">
            K
          </div>
          <div>
            <span className="font-display font-extrabold text-xl tracking-tight text-slate-900 leading-tight block">
              Karya<span className="text-teal-700">Pulse</span>
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Sistem Manajemen SDM &amp; Mobile PWA
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <div className="flex items-center bg-white p-1 rounded-2xl border border-slate-200 shadow-xs">
            <button
              type="button"
              onClick={() => handleSwitchMode('manager')}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap min-h-[38px] ${
                preferredMode === 'manager'
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Building2 className="w-4 h-4 shrink-0" />
              <span>Manajemen Back Office</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('employee')}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap min-h-[38px] ${
                preferredMode === 'employee'
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-teal-800 hover:bg-slate-100'
              }`}
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>Aplikasi Karyawan Mobile</span>
            </button>
          </div>
          <PWAInstallButton compact />
        </div>
      </div>

      {/* Center Content */}
      <div className="flex-1 flex items-center justify-center py-4">
        {preferredMode === 'manager' ? (
          <div className="w-full max-w-4xl mx-auto bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden grid grid-cols-1 md:grid-cols-12">
            {/* Left Slate-to-Teal Context Panel */}
            <div className="md:col-span-5 bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900 text-white p-8 flex flex-col justify-between relative overflow-hidden">
              <div className="relative z-10 space-y-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 text-white flex items-center justify-center font-bold text-base shadow-sm shrink-0">
                    K
                  </div>
                  <div>
                    <span className="font-display font-extrabold text-xl tracking-tight block leading-tight">
                      Karya<span className="text-teal-300">Pulse</span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-300 uppercase tracking-wider">
                      Portal Back Office
                    </span>
                  </div>
                </div>

                <div className="pt-4">
                  <h2 className="text-2xl font-bold font-display leading-snug text-balance">
                    Pusat Pengelolaan SDM &amp; Operasional Perusahaan
                  </h2>
                  <p className="text-xs text-slate-300 mt-2.5 leading-relaxed">
                    Demo login cepat satu klik tanpa email. Kelola absensi foto selfie, persetujuan cuti, dan payroll harian Rp 100.000 secara instan.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-700/70">
                  <div>
                    <div className="font-mono-tabular text-sm font-bold text-teal-300">
                      {formatCurrencyIDR(DAILY_WAGE_DEFAULT)}
                    </div>
                    <div className="text-[11px] text-slate-300">Gaji Harian Otomatis</div>
                  </div>
                  <div>
                    <div className="font-mono-tabular text-sm font-bold text-white">
                      {formatDateDMY(todayKey)}
                    </div>
                    <div className="text-[11px] text-slate-300">Format DD-MMM-YYYY</div>
                  </div>
                </div>
              </div>

              <div className="relative z-10 pt-8 border-t border-slate-700/80 space-y-2 mt-6">
                <div className="flex items-center gap-2 text-xs font-bold text-teal-300">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Demo Cepat Sekali Klik</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-normal">
                  Pilih Manajer atau Karyawan (Jenni, Nazla, Bella) untuk masuk seketika tanpa memerlukan email atau kata sandi.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('employee')}
                    className="text-xs font-bold text-white hover:text-teal-300 underline flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    Anda seorang karyawan? Buka Aplikasi Mobile →
                  </button>
                </div>
              </div>
            </div>

            {/* Right Manager Quick Demo Panel */}
            <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700 font-mono">
                    Demo Login Cepat Tanpa Email
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">1-Klik Akses Instan</span>
                </div>

                <h1 className="text-2xl font-bold text-slate-900 font-display mt-1">
                  Masuk ke Back Office
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Klik tombol Demo di bawah untuk langsung masuk tanpa email atau Google popup.
                </p>

                {authError && (
                  <div
                    role="alert"
                    className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
                  >
                    {authError}
                  </div>
                )}
              </div>

              {/* Akses Demo Cepat: Manajer + Jenni, Nazla, Bella */}
              <div className="pt-2 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-teal-700" />
                    <span className="text-xs font-bold text-slate-800">
                      Pilih Profil Demo Cepat (Manajer, Jenni, Nazla, Bella)
                    </span>
                  </div>
                  <span className="text-[11px] text-teal-700 font-mono font-semibold">Tanpa Email</span>
                </div>

                {/* Manager Quick Demo */}
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={DEMO_ACCOUNTS.manager.avatar}
                      alt={DEMO_ACCOUNTS.manager.name}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        Manajer · {DEMO_ACCOUNTS.manager.name}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono truncate">
                        {DEMO_ACCOUNTS.manager.email} · Back Office
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleQuickDemo('manager')}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap min-h-[40px]"
                  >
                    Masuk Manajer →
                  </button>
                </div>

                {/* Employee Quick Demo Grid: Jenni, Nazla, Bella */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {QUICK_DEMO_EMPLOYEES.map((emp) => (
                    <div
                      key={emp.id}
                      className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:border-teal-300 transition-colors flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg text-white flex items-center justify-center text-[11px] font-bold shrink-0 ${emp.accentClass}`}
                        >
                          {emp.initials}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {emp.name}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono truncate">
                            {emp.employeeCode}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleQuickDemo('employee', emp.id)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap min-h-[40px] disabled:opacity-60"
                      >
                        Masuk {emp.name} →
                      </button>
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100 text-[11px] text-slate-500">
                  <span>Masuk instan sekali klik tanpa memasukkan email atau kata sandi.</span>
                  <span className="font-mono text-teal-700 font-semibold">1-Klik Ready</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* EMPLOYEE MODE: Phone Frame on Desktop + Direct Mobile Card on Phones */
          <div className="w-full flex flex-col items-center justify-center">
            <div className="w-full sm:hidden">{employeeLoginCard}</div>

            <div className="hidden sm:block relative w-[390px] h-[780px] bg-slate-900 rounded-[50px] p-3 shadow-2xl border-4 border-slate-700/80 ring-12 ring-slate-900/20 select-none">
              {/* Top Phone Notch */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-slate-900 rounded-b-2xl z-50 flex items-center justify-center">
                <div className="w-12 h-3.5 bg-black rounded-full flex items-center justify-end pr-1">
                  <div className="w-2 h-2 rounded-full bg-slate-800" />
                </div>
              </div>

              {/* Inner Phone Screen */}
              <div className="w-full h-full bg-slate-50 rounded-[40px] overflow-hidden flex flex-col justify-between relative">
                <div className="h-10 pt-2 px-6 flex items-center justify-between text-xs font-bold text-slate-800 z-40 bg-white/80 backdrop-blur-xs shrink-0">
                  <span className="font-mono text-[11px]">09:41</span>
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <Signal className="w-3.5 h-3.5" />
                    <Wifi className="w-3.5 h-3.5" />
                    <BatteryFull className="w-4 h-4 text-emerald-600" />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto px-3 py-4">
                  <div className="w-full">{employeeLoginCard}</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quiet Footer */}
      <footer className="w-full max-w-5xl mx-auto pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <div>
          <span>KaryaPulse • Demo Login Cepat Sekali Klik Tanpa Email</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <span className="text-teal-700 font-semibold flex items-center gap-1">
            <Database className="w-3.5 h-3.5" />
            <span>Akses Instan Tanpa Email</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>Format Tanggal DD-MMM-YYYY</span>
        </div>
      </footer>
    </div>
  );
};
