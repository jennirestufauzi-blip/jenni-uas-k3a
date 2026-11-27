import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase/client';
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
  UserAccount,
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
function isCloudAuthenticated(): boolean {
  return Boolean(auth.currentUser && auth.currentUser.emailVerified);
}

function requireCloudAuth(operationType: OperationType, path: string): void {
  if (!isCloudAuthenticated()) {
    handleFirestoreError(
      new Error('Sesi Firebase belum aktif. Masuk dengan akun Google terverifikasi terlebih dahulu.'),
      operationType,
      path
    );
  }
}

// Compact placeholder SVG portrait data URI for seeded historical attendance rows
function makeSeedSelfieSvg(initials: string, bgHex: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" fill="${bgHex}"/><circle cx="80" cy="60" r="28" fill="#ffffff" fill-opacity="0.9"/><path d="M34 142c0-25 21-42 46-42s46 17 46 42" fill="#ffffff" fill-opacity="0.9"/><text x="80" y="68" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="bold" fill="${bgHex}">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export async function ensureUserAccountDoc(params: {
  uid: string;
  email: string;
  displayName: string;
  isAdminUser: boolean;
  preferredMode: WorkspaceMode;
  linkedEmployeeId: string;
}): Promise<void> {
  if (!isCloudAuthenticated()) return;
  const path = `users/${params.uid}`;
  try {
    const userRef = doc(db, 'users', params.uid);
    const existingSnap = await getDoc(userRef);

    if (!existingSnap.exists()) {
      const payload: UserAccount = {
        uid: params.uid,
        email: sanitizeText(params.email, FIELD_LIMITS.emailMax),
        displayName: sanitizeText(params.displayName || 'Pengguna KaryaPulse', FIELD_LIMITS.nameMax),
        role: params.isAdminUser ? 'admin' : 'employee',
        activeDemoMode: params.preferredMode,
        linkedEmployeeId: sanitizeText(params.linkedEmployeeId, FIELD_LIMITS.idMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, payload);
    } else {
      await updateDoc(userRef, {
        displayName: sanitizeText(params.displayName || 'Pengguna KaryaPulse', FIELD_LIMITS.nameMax),
        activeDemoMode: params.preferredMode,
        linkedEmployeeId: sanitizeText(params.linkedEmployeeId, FIELD_LIMITS.idMax),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function seedInitialDatabaseIfEmpty(adminUid: string): Promise<void> {
  try {
    const [posSnap, schedSnap, empSnap, attSnap, leaveSnap] = await Promise.all([
      getDocs(collection(db, 'positions')),
      getDocs(collection(db, 'workSchedules')),
      getDocs(collection(db, 'employees')),
      getDocs(collection(db, 'attendance')),
      getDocs(collection(db, 'leaveRequests')),
    ]);

    if (!posSnap.empty && !schedSnap.empty && !empSnap.empty) {
      return;
    }

    const nowTs = serverTimestamp();
    const stage1Batch = writeBatch(db);
    let hasStage1 = false;

    const positions: Position[] = [
      {
        id: 'pos-mgr',
        title: 'HR & Operations Manager',
        department: 'Manajemen & SDM',
        dailyRate: DAILY_WAGE_DEFAULT,
        description: 'Mengelola operasional SDM, jadwal kerja, persetujuan cuti, dan payroll harian.',
        isActive: true,
        createdAt: nowTs,
        updatedAt: nowTs,
      },
      {
        id: 'pos-ops',
        title: 'Staff Operasional',
        department: 'Operasional',
        dailyRate: DAILY_WAGE_DEFAULT,
        description: 'Pelaksana operasional lapangan & kantor harian dengan tarif Rp 100.000/hari.',
        isActive: true,
        createdAt: nowTs,
        updatedAt: nowTs,
      },
      {
        id: 'pos-fin',
        title: 'Analis Keuangan',
        department: 'Keuangan',
        dailyRate: DAILY_WAGE_DEFAULT,
        description: 'Pencatatan transaksi harian, rekonsiliasi payroll, dan pelaporan kas.',
        isActive: true,
        createdAt: nowTs,
        updatedAt: nowTs,
      },
    ];

    if (posSnap.empty) {
      hasStage1 = true;
      positions.forEach((p) => {
        stage1Batch.set(doc(db, 'positions', p.id), p);
      });
    }

    const schedules: WorkSchedule[] = [
      {
        id: 'sched-regular',
        name: 'Reguler Kantor (Sen - Jum)',
        workDays: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'],
        startTime: '08:00',
        endTime: '17:00',
        lateToleranceMinutes: 15,
        isDefault: true,
        isActive: true,
        createdAt: nowTs,
        updatedAt: nowTs,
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
        createdAt: nowTs,
        updatedAt: nowTs,
      },
    ];

    if (schedSnap.empty) {
      hasStage1 = true;
      schedules.forEach((s) => {
        stage1Batch.set(doc(db, 'workSchedules', s.id), s);
      });
    }

    if (hasStage1) {
      await stage1Batch.commit();
    }

    if (!empSnap.empty) return;

    const stage2Batch = writeBatch(db);

    const employees: Employee[] = [
      {
        id: 'emp-001',
        ownerUid: adminUid,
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
        createdAt: nowTs,
        updatedAt: nowTs,
      },
      ...DEMO_EMPLOYEE_ACCOUNTS.map((preset) => ({
        id: preset.id,
        ownerUid: adminUid,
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
        createdAt: nowTs,
        updatedAt: nowTs,
      })),
    ];

    employees.forEach((emp) => {
      stage2Batch.set(doc(db, 'employees', emp.id), emp);
    });
    await stage2Batch.commit();

    if (!attSnap.empty && !leaveSnap.empty) return;
    const stage3Batch = writeBatch(db);

    // Historical attendance for current month (leaving TODAY open for live selfie Clock-in!)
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

    if (attSnap.empty) {
      seedDates.forEach((dk, idx) => {
        const attIdJenni = `att-emp-005-${dk}`;
        stage3Batch.set(doc(db, 'attendance', attIdJenni), {
          id: attIdJenni,
          employeeId: 'emp-005',
          ownerUid: adminUid,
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
          createdAt: nowTs,
          updatedAt: nowTs,
        } satisfies AttendanceRecord);

        const attIdNazla = `att-emp-008-${dk}`;
        stage3Batch.set(doc(db, 'attendance', attIdNazla), {
          id: attIdNazla,
          employeeId: 'emp-008',
          ownerUid: adminUid,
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
          createdAt: nowTs,
          updatedAt: nowTs,
        } satisfies AttendanceRecord);

        if (idx < 2) {
          const attIdBella = `att-emp-009-${dk}`;
          stage3Batch.set(doc(db, 'attendance', attIdBella), {
            id: attIdBella,
            employeeId: 'emp-009',
            ownerUid: adminUid,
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
            createdAt: nowTs,
            updatedAt: nowTs,
          } satisfies AttendanceRecord);
        }
      });
    }

    // Leave requests
    const leave1: LeaveRequest = {
      id: 'leave-seed-001',
      employeeId: 'emp-008',
      ownerUid: adminUid,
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
      createdAt: nowTs,
      updatedAt: nowTs,
    };

    const leave2: LeaveRequest = {
      id: 'leave-seed-002',
      employeeId: 'emp-005',
      ownerUid: adminUid,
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
      createdAt: nowTs,
      updatedAt: nowTs,
    };

    if (leaveSnap.empty) {
      stage3Batch.set(doc(db, 'leaveRequests', leave1.id), leave1);
      stage3Batch.set(doc(db, 'leaveRequests', leave2.id), leave2);
    }

    await stage3Batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seedInitialDatabaseIfEmpty');
  }
}

export async function backfillEmployeeEssFieldsIfNeeded(): Promise<void> {
  try {
    const snap = await getDocs(collection(db, 'employees'));
    const batch = writeBatch(db);
    let hasUpdates = false;
    snap.docs.forEach((docSnap) => {
      const data = docSnap.data() as Partial<Employee>;
      if (typeof data.essPassword !== 'string' || typeof data.essLoginEnabled !== 'boolean') {
        hasUpdates = true;
        const defaultPass =
          data.role === 'manager' ? DEMO_ACCOUNTS.manager.password : DEMO_ACCOUNTS.employee.password;
        batch.update(doc(db, 'employees', docSnap.id), {
          essPassword: typeof data.essPassword === 'string' ? data.essPassword : defaultPass,
          essLoginEnabled: typeof data.essLoginEnabled === 'boolean' ? data.essLoginEnabled : true,
          updatedAt: serverTimestamp(),
        });
      }
    });
    if (hasUpdates) {
      await batch.commit();
    }
  } catch (err) {
    console.error('Backfill ESS fields failed:', err);
  }
}

export async function ensureNamedDemoEmployeesExist(adminUid: string): Promise<void> {
  try {
    const [empSnap, posSnap, schedSnap, attSnap, leaveSnap] = await Promise.all([
      getDocs(collection(db, 'employees')),
      getDocs(collection(db, 'positions')),
      getDocs(collection(db, 'workSchedules')),
      getDocs(collection(db, 'attendance')),
      getDocs(collection(db, 'leaveRequests')),
    ]);

    if (posSnap.empty || schedSnap.empty) return;

    const existingPositions = posSnap.docs.map((d) => d.data() as Position);
    const existingSchedules = schedSnap.docs.map((d) => d.data() as WorkSchedule);
    const defaultSchedule = existingSchedules.find((s) => s.isDefault) || existingSchedules[0];
    const defaultPosition = existingPositions[0];

    const legacyIds = new Set(['emp-002', 'emp-003', 'emp-004', 'emp-006', 'emp-007']);
    const activeEmpDocs = empSnap.docs.filter((d) => !legacyIds.has(d.id));
    const existingIds = new Set(activeEmpDocs.map((d) => d.id));
    const existingEmails = new Set(
      activeEmpDocs.map((d) => String((d.data() as Partial<Employee>).email || '').toLowerCase())
    );
    const existingNames = new Set(
      activeEmpDocs.map((d) => String((d.data() as Partial<Employee>).fullName || '').toLowerCase())
    );

    const targets = DEMO_EMPLOYEE_ACCOUNTS;
    const batch = writeBatch(db);
    const nowTs = serverTimestamp();
    let hasWrites = false;

    empSnap.docs.forEach((d) => {
      const empData = d.data() as Partial<Employee>;
      if (legacyIds.has(d.id)) {
        hasWrites = true;
        batch.delete(doc(db, 'employees', d.id));
        return;
      }
      if (d.id === 'emp-005' && empData.fullName === 'Jeni') {
        hasWrites = true;
        batch.update(doc(db, 'employees', 'emp-005'), {
          fullName: 'Jenni',
          email: 'jenni@karyapulse.id',
          updatedAt: nowTs,
        });
      }
    });

    attSnap.docs.forEach((d) => {
      const attData = d.data() as Partial<AttendanceRecord>;
      if (attData.employeeId && legacyIds.has(attData.employeeId)) {
        hasWrites = true;
        batch.delete(doc(db, 'attendance', d.id));
      }
    });

    leaveSnap.docs.forEach((d) => {
      const lvData = d.data() as Partial<LeaveRequest>;
      if (lvData.employeeId && legacyIds.has(lvData.employeeId)) {
        hasWrites = true;
        batch.delete(doc(db, 'leaveRequests', d.id));
      }
    });

    targets.forEach((preset) => {
      const aliasMatched = preset.aliases?.some(
        (a) => existingEmails.has(a.toLowerCase()) || existingNames.has(a.toLowerCase())
      );
      const alreadyExists =
        existingIds.has(preset.id) ||
        existingEmails.has(preset.email.toLowerCase()) ||
        existingNames.has(preset.name.toLowerCase()) ||
        Boolean(aliasMatched);

      if (alreadyExists) return;

      const resolvedPos =
        existingPositions.find((p) => p.id === preset.positionId) || defaultPosition;
      const resolvedSched =
        existingSchedules.find((s) => s.id === preset.scheduleId) || defaultSchedule;

      if (!resolvedPos || !resolvedSched) return;

      hasWrites = true;
      const newEmp: Employee = {
        id: preset.id,
        ownerUid: adminUid,
        employeeCode: preset.employeeCode,
        fullName: preset.name,
        email: preset.email.toLowerCase(),
        phone: preset.phone,
        address: preset.address,
        positionId: resolvedPos.id,
        positionTitle: preset.roleTitle || resolvedPos.title,
        department: preset.department || resolvedPos.department,
        scheduleId: resolvedSched.id,
        joinDate: preset.joinDate,
        dailyWage: resolvedPos.dailyRate || DAILY_WAGE_DEFAULT,
        bankName: preset.bankName,
        bankAccount: preset.bankAccount,
        role: 'employee',
        status: 'active',
        avatarUrl: preset.avatar,
        essPassword: preset.password,
        essLoginEnabled: true,
        createdAt: nowTs,
        updatedAt: nowTs,
      };
      batch.set(doc(db, 'employees', preset.id), newEmp);
    });

    if (hasWrites) {
      await batch.commit();
    }
  } catch (err) {
    console.error('Ensure named demo employees failed:', err);
  }
}

export async function syncChildRecordOwnersIfAdmin(): Promise<number> {
  if (!isCloudAuthenticated()) return 0;
  try {
    const [empSnap, attSnap, leaveSnap, paySnap] = await Promise.all([
      getDocs(collection(db, 'employees')),
      getDocs(collection(db, 'attendance')),
      getDocs(collection(db, 'leaveRequests')),
      getDocs(collection(db, 'payrollRecords')),
    ]);

    const empOwnerMap = new Map<string, string>();
    empSnap.docs.forEach((d) => {
      const data = d.data() as Partial<Employee>;
      if (data.id && data.ownerUid) {
        empOwnerMap.set(data.id, data.ownerUid);
      }
    });

    const batch = writeBatch(db);
    const nowTs = serverTimestamp();
    let updatedCount = 0;

    attSnap.docs.forEach((d) => {
      if (updatedCount >= 350) return;
      const data = d.data() as Partial<AttendanceRecord>;
      const targetUid = data.employeeId ? empOwnerMap.get(data.employeeId) : undefined;
      if (targetUid && data.ownerUid !== targetUid) {
        batch.update(doc(db, 'attendance', d.id), {
          ownerUid: targetUid,
          updatedAt: nowTs,
        });
        updatedCount += 1;
      }
    });

    leaveSnap.docs.forEach((d) => {
      if (updatedCount >= 350) return;
      const data = d.data() as Partial<LeaveRequest>;
      const targetUid = data.employeeId ? empOwnerMap.get(data.employeeId) : undefined;
      if (targetUid && data.ownerUid !== targetUid) {
        batch.update(doc(db, 'leaveRequests', d.id), {
          ownerUid: targetUid,
          updatedAt: nowTs,
        });
        updatedCount += 1;
      }
    });

    paySnap.docs.forEach((d) => {
      if (updatedCount >= 350) return;
      const data = d.data() as Partial<PayrollRecord>;
      const targetUid = data.employeeId ? empOwnerMap.get(data.employeeId) : undefined;
      if (targetUid && data.ownerUid !== targetUid) {
        batch.update(doc(db, 'payrollRecords', d.id), {
          ownerUid: targetUid,
          updatedAt: nowTs,
        });
        updatedCount += 1;
      }
    });

    if (updatedCount > 0) {
      await batch.commit();
    }
    return updatedCount;
  } catch (err) {
    console.error('Sync child record owners failed:', err);
    return 0;
  }
}

export async function bindEmployeeByEmailIfMatched(
  uid: string,
  email: string
): Promise<string | null> {
  if (!email) return null;
  try {
    const emailSnap = await getDocs(
      query(
        collection(db, 'employees'),
        where('email', '==', email),
        where('essLoginEnabled', '==', true)
      )
    );
    if (emailSnap.empty) return null;
    const matchedDoc = emailSnap.docs[0];
    const data = matchedDoc.data() as Employee;
    if (data.ownerUid !== uid) {
      await updateDoc(doc(db, 'employees', matchedDoc.id), {
        ownerUid: uid,
        updatedAt: serverTimestamp(),
      });
    }
    return matchedDoc.id;
  } catch {
    return null;
  }
}

export async function ensureSelfEmployeeProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  positions: Position[];
  schedules: WorkSchedule[];
}): Promise<string> {
  const empId = `emp-${params.uid.slice(0, 16)}`;
  const path = `employees/${empId}`;
  try {
    const existing = await getDocs(
      query(collection(db, 'employees'), where('ownerUid', '==', params.uid))
    );
    if (!existing.empty) {
      return existing.docs[0].id;
    }

    const matchedId = await bindEmployeeByEmailIfMatched(params.uid, params.email);
    if (matchedId) {
      return matchedId;
    }

    const pos = params.positions[0];
    const sched = params.schedules.find((s) => s.isDefault) || params.schedules[0];
    if (!pos || !sched) {
      return empId;
    }

    const codeSuffix = params.uid.slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
    const newEmp: Employee = {
      id: empId,
      ownerUid: params.uid,
      employeeCode: sanitizeCode(`EMP-${codeSuffix}`),
      fullName: sanitizeText(params.displayName || 'Karyawan KaryaPulse', FIELD_LIMITS.nameMax),
      email: sanitizeText(params.email, FIELD_LIMITS.emailMax),
      phone: '-',
      address: '-',
      positionId: pos.id,
      positionTitle: sanitizeText(pos.title, FIELD_LIMITS.titleMax),
      department: sanitizeText(pos.department, FIELD_LIMITS.departmentMax),
      scheduleId: sched.id,
      joinDate: getTodayDateKey(),
      dailyWage: pos.dailyRate || DAILY_WAGE_DEFAULT,
      bankName: '-',
      bankAccount: '-',
      role: 'employee',
      status: 'active',
      avatarUrl: DEMO_ACCOUNTS.employee.avatar,
      essPassword: DEMO_ACCOUNTS.employee.password,
      essLoginEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'employees', empId), newEmp);
    return empId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------- POSITIONS ----------
export async function savePosition(
  input: Omit<Position, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `positions/${input.id}`;
  requireCloudAuth(isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  try {
    if (isNew) {
      await setDoc(doc(db, 'positions', input.id), {
        id: input.id,
        title: sanitizeText(input.title, FIELD_LIMITS.titleMax),
        department: sanitizeText(input.department, FIELD_LIMITS.departmentMax),
        dailyRate: Math.max(0, Number(input.dailyRate) || DAILY_WAGE_DEFAULT),
        description: sanitizeText(input.description, FIELD_LIMITS.descriptionMax),
        isActive: Boolean(input.isActive),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'positions', input.id), {
        title: sanitizeText(input.title, FIELD_LIMITS.titleMax),
        department: sanitizeText(input.department, FIELD_LIMITS.departmentMax),
        dailyRate: Math.max(0, Number(input.dailyRate) || DAILY_WAGE_DEFAULT),
        description: sanitizeText(input.description, FIELD_LIMITS.descriptionMax),
        isActive: Boolean(input.isActive),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removePosition(id: string): Promise<void> {
  const path = `positions/${id}`;
  requireCloudAuth(OperationType.DELETE, path);
  try {
    await deleteDoc(doc(db, 'positions', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- WORK SCHEDULES ----------
export async function saveWorkSchedule(
  input: Omit<WorkSchedule, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `workSchedules/${input.id}`;
  requireCloudAuth(isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  try {
    const cleanWorkDays = input.workDays.slice(0, 7).map((d) => sanitizeText(d, 10));
    if (isNew) {
      await setDoc(doc(db, 'workSchedules', input.id), {
        id: input.id,
        name: sanitizeText(input.name, FIELD_LIMITS.titleMax),
        workDays: cleanWorkDays.length > 0 ? cleanWorkDays : ['Sen'],
        startTime: input.startTime,
        endTime: input.endTime,
        lateToleranceMinutes: Math.max(0, Math.min(180, Number(input.lateToleranceMinutes) || 0)),
        isDefault: Boolean(input.isDefault),
        isActive: Boolean(input.isActive),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'workSchedules', input.id), {
        name: sanitizeText(input.name, FIELD_LIMITS.titleMax),
        workDays: cleanWorkDays.length > 0 ? cleanWorkDays : ['Sen'],
        startTime: input.startTime,
        endTime: input.endTime,
        lateToleranceMinutes: Math.max(0, Math.min(180, Number(input.lateToleranceMinutes) || 0)),
        isDefault: Boolean(input.isDefault),
        isActive: Boolean(input.isActive),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeWorkSchedule(id: string): Promise<void> {
  const path = `workSchedules/${id}`;
  requireCloudAuth(OperationType.DELETE, path);
  try {
    await deleteDoc(doc(db, 'workSchedules', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- EMPLOYEES ----------
export async function saveEmployee(
  input: Omit<Employee, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `employees/${input.id}`;
  requireCloudAuth(isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  const cleanEmail = sanitizeText(input.email, FIELD_LIMITS.emailMax).toLowerCase();
  const cleanEssPassword = sanitizeText(
    input.essPassword || DEMO_ACCOUNTS.employee.password,
    FIELD_LIMITS.essPasswordMax
  );
  const essLoginEnabled = Boolean(input.essLoginEnabled);

  try {
    if (isNew) {
      await setDoc(doc(db, 'employees', input.id), {
        id: input.id,
        ownerUid: input.ownerUid,
        employeeCode: sanitizeCode(input.employeeCode, FIELD_LIMITS.codeMax),
        fullName: sanitizeText(input.fullName, FIELD_LIMITS.nameMax),
        email: cleanEmail,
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
        essPassword: cleanEssPassword,
        essLoginEnabled,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'employees', input.id), {
        ownerUid: input.ownerUid,
        employeeCode: sanitizeCode(input.employeeCode, FIELD_LIMITS.codeMax),
        fullName: sanitizeText(input.fullName, FIELD_LIMITS.nameMax),
        email: cleanEmail,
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
        essPassword: cleanEssPassword,
        essLoginEnabled,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function updateEmployeeEssCredentials(
  employeeId: string,
  data: {
    email: string;
    essPassword: string;
    essLoginEnabled: boolean;
  }
): Promise<void> {
  const path = `employees/${employeeId}`;
  requireCloudAuth(OperationType.UPDATE, path);
  try {
    await updateDoc(doc(db, 'employees', employeeId), {
      email: sanitizeText(data.email, FIELD_LIMITS.emailMax).toLowerCase(),
      essPassword: sanitizeText(data.essPassword, FIELD_LIMITS.essPasswordMax),
      essLoginEnabled: Boolean(data.essLoginEnabled),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateOwnEssPassword(
  employeeId: string,
  essPassword: string
): Promise<void> {
  const path = `employees/${employeeId}`;
  requireCloudAuth(OperationType.UPDATE, path);
  try {
    await updateDoc(doc(db, 'employees', employeeId), {
      essPassword: sanitizeText(essPassword, FIELD_LIMITS.essPasswordMax),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateOwnBiodata(
  employeeId: string,
  data: {
    phone: string;
    address: string;
    bankName: string;
    bankAccount: string;
    avatarUrl: string;
  }
): Promise<void> {
  const path = `employees/${employeeId}`;
  requireCloudAuth(OperationType.UPDATE, path);
  try {
    await updateDoc(doc(db, 'employees', employeeId), {
      phone: sanitizeText(data.phone || '-', FIELD_LIMITS.phoneMax),
      address: sanitizeText(data.address || '-', FIELD_LIMITS.addressMax),
      bankName: sanitizeText(data.bankName || '-', FIELD_LIMITS.bankNameMax),
      bankAccount: sanitizeText(data.bankAccount || '-', FIELD_LIMITS.bankAccountMax),
      avatarUrl: sanitizeText(data.avatarUrl || '', FIELD_LIMITS.avatarMax),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeEmployee(id: string): Promise<void> {
  const path = `employees/${id}`;
  requireCloudAuth(OperationType.DELETE, path);
  try {
    await deleteDoc(doc(db, 'employees', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- ATTENDANCE (CLOCK-IN & CLOCK-OUT WITH SELFIE) ----------
export async function submitCheckIn(params: {
  employee: Employee;
  schedule?: WorkSchedule;
  selfieDataUrl: string;
  location: string;
  notes: string;
}): Promise<void> {
  const dateKey = getTodayDateKey();
  const timeNow = getCurrentTimeHHMM();
  const attId = `att-${params.employee.id}-${dateKey}`;
  const path = `attendance/${attId}`;
  requireCloudAuth(OperationType.CREATE, path);

  const punctuality = determinePunctuality(
    timeNow,
    params.schedule?.startTime || '08:00',
    params.schedule?.lateToleranceMinutes ?? 15
  );

  try {
    const record: AttendanceRecord = {
      id: attId,
      employeeId: params.employee.id,
      ownerUid: params.employee.ownerUid,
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'attendance', attId), record);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function submitCheckOut(params: {
  existingRecord: AttendanceRecord;
  selfieDataUrl: string;
  location: string;
  notes: string;
}): Promise<void> {
  const path = `attendance/${params.existingRecord.id}`;
  requireCloudAuth(OperationType.UPDATE, path);
  const timeNow = getCurrentTimeHHMM();
  const workMinutes = calculateWorkMinutes(params.existingRecord.checkInTime, timeNow);

  try {
    await updateDoc(doc(db, 'attendance', params.existingRecord.id), {
      checkOutTime: timeNow,
      checkOutSelfie: params.selfieDataUrl.slice(0, FIELD_LIMITS.selfieMax),
      checkOutLocation: sanitizeText(params.location || 'Lokasi Perangkat', FIELD_LIMITS.locationMax),
      checkOutNotes: sanitizeText(params.notes || '', FIELD_LIMITS.notesMax),
      workMinutes,
      dailyWageEarned: params.existingRecord.dailyWageEarned || DAILY_WAGE_DEFAULT,
      status: 'checked_out',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeAttendance(id: string): Promise<void> {
  const path = `attendance/${id}`;
  requireCloudAuth(OperationType.DELETE, path);
  try {
    await deleteDoc(doc(db, 'attendance', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- LEAVE REQUESTS ----------
export async function submitLeaveRequest(params: {
  employee: Employee;
  leaveType: 'annual' | 'sick' | 'special';
  startDate: string;
  endDate: string;
  reason: string;
}): Promise<void> {
  const leaveId = `leave-${params.employee.id}-${Date.now()}`;
  const path = `leaveRequests/${leaveId}`;
  requireCloudAuth(OperationType.CREATE, path);
  const totalDays = calculateDaysBetween(params.startDate, params.endDate);

  try {
    const payload: LeaveRequest = {
      id: leaveId,
      employeeId: params.employee.id,
      ownerUid: params.employee.ownerUid,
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'leaveRequests', leaveId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function reviewLeaveRequest(params: {
  leaveId: string;
  status: 'approved' | 'rejected';
  reviewerNote: string;
  reviewedBy: string;
}): Promise<void> {
  const path = `leaveRequests/${params.leaveId}`;
  requireCloudAuth(OperationType.UPDATE, path);
  try {
    await updateDoc(doc(db, 'leaveRequests', params.leaveId), {
      status: params.status,
      reviewerNote: sanitizeText(params.reviewerNote, FIELD_LIMITS.reviewerNoteMax),
      reviewedBy: sanitizeText(params.reviewedBy, FIELD_LIMITS.nameMax),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cancelOwnLeaveRequest(leaveId: string): Promise<void> {
  const path = `leaveRequests/${leaveId}`;
  requireCloudAuth(OperationType.UPDATE, path);
  try {
    await updateDoc(doc(db, 'leaveRequests', leaveId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------- PAYROLL (DAILY RATE Rp 100.000/HARI) ----------
export async function savePayrollRecord(params: {
  employee: Employee;
  periodMonth: string;
  daysPresent: number;
  allowance: number;
  deduction: number;
  status: 'draft' | 'paid';
  notes: string;
  isExisting: boolean;
}): Promise<void> {
  const payrollId = `pay-${params.employee.id}-${params.periodMonth}`;
  const path = `payrollRecords/${payrollId}`;
  requireCloudAuth(params.isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  const dailyRate = params.employee.dailyWage || DAILY_WAGE_DEFAULT;
  const basePay = params.daysPresent * dailyRate;
  const allowance = Math.max(0, Math.round(params.allowance));
  const deduction = Math.max(0, Math.round(params.deduction));
  const netPay = Math.max(0, basePay + allowance - deduction);
  const paidDate = params.status === 'paid' ? getTodayDateKey() : '';

  try {
    if (!params.isExisting) {
      const payload: PayrollRecord = {
        id: payrollId,
        employeeId: params.employee.id,
        ownerUid: params.employee.ownerUid,
        employeeName: sanitizeText(params.employee.fullName, FIELD_LIMITS.nameMax),
        employeeCode: sanitizeCode(params.employee.employeeCode, FIELD_LIMITS.codeMax),
        positionTitle: sanitizeText(params.employee.positionTitle, FIELD_LIMITS.titleMax),
        periodMonth: params.periodMonth,
        periodLabel: formatMonthRangeDMY(params.periodMonth),
        daysPresent: params.daysPresent,
        dailyRate,
        basePay,
        allowance,
        deduction,
        netPay,
        status: params.status,
        paidDate,
        notes: sanitizeText(params.notes, FIELD_LIMITS.reviewerNoteMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'payrollRecords', payrollId), payload);
    } else {
      await updateDoc(doc(db, 'payrollRecords', payrollId), {
        daysPresent: params.daysPresent,
        dailyRate,
        basePay,
        allowance,
        deduction,
        netPay,
        status: params.status,
        paidDate,
        notes: sanitizeText(params.notes, FIELD_LIMITS.reviewerNoteMax),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      params.isExisting ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}
