import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../firebase/client';
import {
  backfillEmployeeEssFieldsIfNeeded,
  bindEmployeeByEmailIfMatched,
  ensureNamedDemoEmployeesExist,
  ensureSelfEmployeeProfile,
  ensureUserAccountDoc,
  seedInitialDatabaseIfEmpty,
  syncChildRecordOwnersIfAdmin,
} from '../services/hrmService';
import {
  getLocalDatabase,
  getStoredLocalSession,
  LocalDemoSession,
  saveStoredLocalSession,
  subscribeLocalStore,
} from '../services/localStore';
import {
  AttendanceRecord,
  DEMO_ACCOUNTS,
  Employee,
  LeaveRequest,
  PayrollRecord,
  Position,
  WorkSchedule,
  WorkspaceMode,
} from '../types/hrm';

const ADMIN_EMAIL = 'jennirestufauzi@gmail.com';
const STORAGE_MODE_KEY = 'karyapulse_workspace_mode';
const STORAGE_DEMO_EMP_KEY = 'karyapulse_demo_employee_id';

interface HRMContextValue {
  authReady: boolean;
  dataLoading: boolean;
  isAuthenticated: boolean;
  isCloudSynced: boolean;
  firebaseReachable: boolean | null;
  syncingCloud: boolean;
  cloudSyncNotice: string | null;
  clearCloudSyncNotice: () => void;
  firebaseUser: FirebaseUser | null;
  localSession: LocalDemoSession | null;
  isAdmin: boolean;
  workspaceMode: WorkspaceMode;
  authError: string | null;
  clearAuthError: () => void;
  loginWithGoogle: (preferredMode?: WorkspaceMode, targetEmployeeId?: string) => Promise<void>;
  loginWithQuickDemo: (preferredMode: WorkspaceMode, targetEmployeeId?: string) => void;
  forceSyncToCloud: () => Promise<void>;
  switchWorkspaceMode: (mode: WorkspaceMode) => void;
  selectActiveEmployeeId: (employeeId: string) => void;
  logout: () => Promise<void>;

  positions: Position[];
  workSchedules: WorkSchedule[];
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  payrollRecords: PayrollRecord[];
  activeEmployee: Employee | null;
}

const HRMContext = createContext<HRMContextValue | null>(null);

export const HRMProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [localSession, setLocalSession] = useState<LocalDemoSession | null>(() =>
    getStoredLocalSession()
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const [firebaseReachable, setFirebaseReachable] = useState<boolean | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [cloudBootstrapDone, setCloudBootstrapDone] = useState(false);
  const [cloudSyncNotice, setCloudSyncNotice] = useState<string | null>(null);

  const bootstrappedUidRef = useRef<string | null>(null);

  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(() => {
    const storedSession = getStoredLocalSession();
    if (storedSession) return storedSession.mode;
    const saved = localStorage.getItem(STORAGE_MODE_KEY);
    return saved === 'manager' || saved === 'employee' ? saved : 'employee';
  });

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(() => {
    const storedSession = getStoredLocalSession();
    if (storedSession?.employeeId) return storedSession.employeeId;
    return localStorage.getItem(STORAGE_DEMO_EMP_KEY) || 'emp-005';
  });

  const [positions, setPositions] = useState<Position[]>([]);
  const [workSchedules, setWorkSchedules] = useState<WorkSchedule[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>([]);

  const isCloudSynced = Boolean(firebaseUser && firebaseUser.emailVerified);
  const isAuthenticated = isCloudSynced || Boolean(localSession);

  const isAdmin = useMemo(() => {
    if (firebaseUser && firebaseUser.emailVerified) {
      return firebaseUser.email?.toLowerCase() === ADMIN_EMAIL;
    }
    return Boolean(localSession?.isAdmin);
  }, [firebaseUser, localSession]);

  const clearAuthError = useCallback(() => setAuthError(null), []);
  const clearCloudSyncNotice = useCallback(() => setCloudSyncNotice(null), []);

  useEffect(() => {
    const check = () => {
      void testConnection().then((res) => {
        setFirebaseReachable(!res.offline);
      });
    };
    const handleOffline = () => setFirebaseReachable(false);
    check();
    window.addEventListener('online', check);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', check);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (!user) {
        bootstrappedUidRef.current = null;
        setCloudBootstrapDone(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Seed, backfill ESS fields, & bind email once per authenticated UID
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) {
      return;
    }
    if (bootstrappedUidRef.current === firebaseUser.uid) {
      return;
    }

    let cancelled = false;
    setCloudBootstrapDone(false);
    setSyncingCloud(true);

    const bootstrap = async () => {
      try {
        if (isAdmin) {
          await seedInitialDatabaseIfEmpty(firebaseUser.uid);
          await backfillEmployeeEssFieldsIfNeeded();
          await ensureNamedDemoEmployeesExist(firebaseUser.uid);
          await syncChildRecordOwnersIfAdmin();
        } else if (firebaseUser.email) {
          const matchedId = await bindEmployeeByEmailIfMatched(
            firebaseUser.uid,
            firebaseUser.email.toLowerCase()
          );
          if (matchedId && !cancelled) {
            setSelectedEmployeeId(matchedId);
            localStorage.setItem(STORAGE_DEMO_EMP_KEY, matchedId);
          }
        }
        if (!cancelled) {
          await ensureUserAccountDoc({
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            displayName: firebaseUser.displayName || 'Pengguna KaryaPulse',
            isAdminUser: isAdmin,
            preferredMode: isAdmin ? workspaceMode : 'employee',
            linkedEmployeeId: selectedEmployeeId,
          });
          bootstrappedUidRef.current = firebaseUser.uid;
          setCloudBootstrapDone(true);
        }
      } catch (e) {
        console.error('Bootstrap error:', e);
        const msg = e instanceof Error ? e.message : String(e);
        if (!cancelled) {
          setAuthError(`Gagal sinkronisasi awal Firebase: ${msg}`);
          bootstrappedUidRef.current = firebaseUser.uid;
          setCloudBootstrapDone(true);
        }
      } finally {
        if (!cancelled) {
          setSyncingCloud(false);
        }
      }
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser, isAdmin, workspaceMode, selectedEmployeeId]);

  // Keep user metadata doc updated when already bootstrapped
  useEffect(() => {
    if (
      !cloudBootstrapDone ||
      !firebaseUser ||
      !firebaseUser.emailVerified ||
      bootstrappedUidRef.current !== firebaseUser.uid
    ) {
      return;
    }
    void ensureUserAccountDoc({
      uid: firebaseUser.uid,
      email: firebaseUser.email || '',
      displayName: firebaseUser.displayName || 'Pengguna KaryaPulse',
      isAdminUser: isAdmin,
      preferredMode: isAdmin ? workspaceMode : 'employee',
      linkedEmployeeId: selectedEmployeeId,
    }).catch(() => undefined);
  }, [cloudBootstrapDone, firebaseUser, isAdmin, workspaceMode, selectedEmployeeId]);

  // Real-time listeners: Firestore when cloud-authenticated, reactive localStore when logged in via quick demo
  useEffect(() => {
    if (!authReady) {
      setDataLoading(false);
      return;
    }

    if (!firebaseUser || !firebaseUser.emailVerified) {
      if (!localSession) {
        setPositions([]);
        setWorkSchedules([]);
        setEmployees([]);
        setAttendanceRecords([]);
        setLeaveRequests([]);
        setPayrollRecords([]);
        setDataLoading(false);
        return;
      }

      const syncFromLocal = () => {
        const localDb = getLocalDatabase();
        setPositions([...localDb.positions].sort((a, b) => a.title.localeCompare(b.title)));
        setWorkSchedules(
          [...localDb.workSchedules].sort((a, b) =>
            a.isDefault === b.isDefault ? a.name.localeCompare(b.name) : a.isDefault ? -1 : 1
          )
        );
        setEmployees(
          [...localDb.employees].sort((a, b) => a.employeeCode.localeCompare(b.employeeCode))
        );
        setAttendanceRecords(
          [...localDb.attendanceRecords].sort((a, b) => {
            if (a.dateKey !== b.dateKey) return b.dateKey.localeCompare(a.dateKey);
            return b.checkInTime.localeCompare(a.checkInTime);
          })
        );
        setLeaveRequests(
          [...localDb.leaveRequests].sort((a, b) => b.startDate.localeCompare(a.startDate))
        );
        setPayrollRecords(
          [...localDb.payrollRecords].sort((a, b) => b.periodMonth.localeCompare(a.periodMonth))
        );
        setDataLoading(false);
      };

      syncFromLocal();
      const unsubLocal = subscribeLocalStore(syncFromLocal);
      return () => unsubLocal();
    }

    setDataLoading(true);
    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        collection(db, 'positions'),
        { includeMetadataChanges: true },
        (snap) => {
          const list = snap.docs.map((d) => d.data() as Position);
          list.sort((a, b) => a.title.localeCompare(b.title));
          setPositions(list);
          setDataLoading(false);
        },
        (err) => {
          setDataLoading(false);
          handleFirestoreError(err, OperationType.LIST, 'positions');
        }
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'workSchedules'),
        { includeMetadataChanges: true },
        (snap) => {
          const list = snap.docs.map((d) => d.data() as WorkSchedule);
          list.sort((a, b) =>
            a.isDefault === b.isDefault ? a.name.localeCompare(b.name) : a.isDefault ? -1 : 1
          );
          setWorkSchedules(list);
        },
        (err) => {
          setDataLoading(false);
          handleFirestoreError(err, OperationType.LIST, 'workSchedules');
        }
      )
    );

    const empQuery = isAdmin
      ? collection(db, 'employees')
      : query(collection(db, 'employees'), where('ownerUid', '==', firebaseUser.uid));

    unsubs.push(
      onSnapshot(
        empQuery,
        { includeMetadataChanges: true },
        (snap) => {
          const list = snap.docs.map((d) => d.data() as Employee);
          list.sort((a, b) => a.employeeCode.localeCompare(b.employeeCode));
          setEmployees(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'employees')
      )
    );

    const attQuery = isAdmin
      ? collection(db, 'attendance')
      : query(collection(db, 'attendance'), where('ownerUid', '==', firebaseUser.uid));

    unsubs.push(
      onSnapshot(
        attQuery,
        { includeMetadataChanges: true },
        (snap) => {
          const list = snap.docs.map((d) => d.data() as AttendanceRecord);
          list.sort((a, b) => {
            if (a.dateKey !== b.dateKey) return b.dateKey.localeCompare(a.dateKey);
            return b.checkInTime.localeCompare(a.checkInTime);
          });
          setAttendanceRecords(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'attendance')
      )
    );

    const leaveQuery = isAdmin
      ? collection(db, 'leaveRequests')
      : query(collection(db, 'leaveRequests'), where('ownerUid', '==', firebaseUser.uid));

    unsubs.push(
      onSnapshot(
        leaveQuery,
        { includeMetadataChanges: true },
        (snap) => {
          const list = snap.docs.map((d) => d.data() as LeaveRequest);
          list.sort((a, b) => b.startDate.localeCompare(a.startDate));
          setLeaveRequests(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'leaveRequests')
      )
    );

    const payQuery = isAdmin
      ? collection(db, 'payrollRecords')
      : query(collection(db, 'payrollRecords'), where('ownerUid', '==', firebaseUser.uid));

    unsubs.push(
      onSnapshot(
        payQuery,
        { includeMetadataChanges: true },
        (snap) => {
          const list = snap.docs.map((d) => d.data() as PayrollRecord);
          list.sort((a, b) => b.periodMonth.localeCompare(a.periodMonth));
          setPayrollRecords(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'payrollRecords')
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser, isAdmin, localSession]);

  const activeEmployee = useMemo(() => {
    if (employees.length === 0) return null;
    if (firebaseUser && firebaseUser.emailVerified && !isAdmin) {
      return employees.find((e) => e.ownerUid === firebaseUser.uid) || employees[0];
    }
    const found = employees.find((e) => e.id === selectedEmployeeId);
    if (found) return found;
    return employees.find((e) => e.role === 'employee') || employees[0];
  }, [employees, isAdmin, firebaseUser, selectedEmployeeId]);

  const switchWorkspaceMode = useCallback((mode: WorkspaceMode) => {
    setWorkspaceMode(mode);
    localStorage.setItem(STORAGE_MODE_KEY, mode);
    if (mode === 'employee') {
      const empId = localStorage.getItem(STORAGE_DEMO_EMP_KEY) || 'emp-005';
      setSelectedEmployeeId(empId);
    }
    setLocalSession((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, mode };
      saveStoredLocalSession(updated);
      return updated;
    });
  }, []);

  const selectActiveEmployeeId = useCallback((employeeId: string) => {
    setSelectedEmployeeId(employeeId);
    localStorage.setItem(STORAGE_DEMO_EMP_KEY, employeeId);
  }, []);

  const loginWithQuickDemo = useCallback((preferredMode: WorkspaceMode, targetEmployeeId?: string) => {
    setAuthError(null);
    if (auth.currentUser) {
      void signOut(auth);
    }
    const localDb = getLocalDatabase();
    const targetEmp = targetEmployeeId
      ? localDb.employees.find((e) => e.id === targetEmployeeId)
      : preferredMode === 'manager'
      ? localDb.employees.find((e) => e.role === 'manager')
      : localDb.employees.find((e) => e.role === 'employee');

    const empId = targetEmp?.id || (preferredMode === 'manager' ? 'emp-001' : 'emp-005');
    const email = targetEmp?.email || (preferredMode === 'manager' ? DEMO_ACCOUNTS.manager.email : 'jenni@karyapulse.id');
    const displayName = targetEmp?.fullName || (preferredMode === 'manager' ? DEMO_ACCOUNTS.manager.name : 'Jenni');
    const isMgr = preferredMode === 'manager';

    const session: LocalDemoSession = {
      mode: preferredMode,
      employeeId: empId,
      email,
      displayName,
      isAdmin: isMgr,
    };
    saveStoredLocalSession(session);
    setLocalSession(session);
    setWorkspaceMode(preferredMode);
    localStorage.setItem(STORAGE_MODE_KEY, preferredMode);
    setSelectedEmployeeId(empId);
    localStorage.setItem(STORAGE_DEMO_EMP_KEY, empId);
  }, []);

  const loginWithGoogle = useCallback(
    async (preferredMode: WorkspaceMode = 'manager', targetEmployeeId?: string) => {
      setAuthError(null);
      if (targetEmployeeId) {
        setSelectedEmployeeId(targetEmployeeId);
        localStorage.setItem(STORAGE_DEMO_EMP_KEY, targetEmployeeId);
      }

      if (auth.currentUser && auth.currentUser.emailVerified) {
        const currentIsAdmin = auth.currentUser.email?.toLowerCase() === ADMIN_EMAIL;
        if (currentIsAdmin || preferredMode === 'employee') {
          saveStoredLocalSession(null);
          setLocalSession(null);
          setWorkspaceMode(preferredMode);
          localStorage.setItem(STORAGE_MODE_KEY, preferredMode);
          return;
        }
      }

      try {
        const result = await signInWithPopup(auth, googleProvider);
        saveStoredLocalSession(null);
        setLocalSession(null);
        if (targetEmployeeId) {
          setSelectedEmployeeId(targetEmployeeId);
          localStorage.setItem(STORAGE_DEMO_EMP_KEY, targetEmployeeId);
        }
        setWorkspaceMode(preferredMode);
        localStorage.setItem(STORAGE_MODE_KEY, preferredMode);
        void result;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
        if (message.includes('popup-closed-by-user')) {
          setAuthError('Login dibatalkan sebelum selesai.');
        } else if (message.includes('popup-blocked')) {
          setAuthError(
            'Popup login diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.'
          );
        } else if (message.includes('unauthorized-domain')) {
          setAuthError(
            'Domain aplikasi belum terdaftar di Firebase Authorized Domains. Gunakan URL pratinjau resmi AI Studio atau tambahkan domain ini di Firebase Console.'
          );
        } else {
          setAuthError(`Gagal melakukan autentikasi: ${message}`);
        }
      }
    },
    []
  );

  const forceSyncToCloud = useCallback(async () => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      await loginWithGoogle(workspaceMode);
      return;
    }
    setSyncingCloud(true);
    try {
      if (isAdmin) {
        await seedInitialDatabaseIfEmpty(firebaseUser.uid);
        await backfillEmployeeEssFieldsIfNeeded();
        await ensureNamedDemoEmployeesExist(firebaseUser.uid);
        const aligned = await syncChildRecordOwnersIfAdmin();
        setCloudSyncNotice(
          aligned > 0
            ? `Database Firebase Firestore tersinkron (${aligned} relasi kepemilikan diperbarui).`
            : 'Database Firebase Firestore terhubung & tersinkron aktif.'
        );
      } else {
        setCloudSyncNotice('Koneksi real-time Firebase Firestore aktif.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setAuthError(`Gagal menyinkronkan ke Firebase: ${msg}`);
    } finally {
      setSyncingCloud(false);
    }
  }, [firebaseUser, isAdmin, loginWithGoogle, workspaceMode]);

  const logout = useCallback(async () => {
    setAuthError(null);
    saveStoredLocalSession(null);
    setLocalSession(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, []);

  const value: HRMContextValue = {
    authReady,
    dataLoading,
    isAuthenticated,
    isCloudSynced,
    firebaseReachable,
    syncingCloud,
    cloudSyncNotice,
    clearCloudSyncNotice,
    firebaseUser,
    localSession,
    isAdmin,
    workspaceMode,
    authError,
    clearAuthError,
    loginWithGoogle,
    loginWithQuickDemo,
    forceSyncToCloud,
    switchWorkspaceMode,
    selectActiveEmployeeId,
    logout,
    positions,
    workSchedules,
    employees,
    attendanceRecords,
    leaveRequests,
    payrollRecords,
    activeEmployee,
  };

  return <HRMContext.Provider value={value}>{children}</HRMContext.Provider>;
};

export function useHRM(): HRMContextValue {
  const ctx = useContext(HRMContext);
  if (!ctx) throw new Error('useHRM must be used inside HRMProvider');
  return ctx;
}
