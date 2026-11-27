/**
 * Security Rule Verification Matrix for KaryaPulse HRM (Dirty Dozen Adversarial Suite)
 * Designed to verify firestore.rules against @firebase/rules-unit-testing when emulator is attached.
 */
export const dirtyDozenCases = [
  { id: 1, name: 'Unauthenticated Read on /employees', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified Email Admin Spoof on /positions', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Self-Assigned Admin Role in /users', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Privilege Escalation Write to /admins', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow / Ghost Field Injection in /attendance', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'ID Poisoning (>128 chars) on /positions', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'PII Blanket List Query on /employees', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Cross-Tenant Ownership Spoof on /attendance', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Terminal State Tampering after checked_out', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Employee Self-Approval on /leaveRequests', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Employee Payroll Forgery on /payrollRecords', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Client Timestamp Forgery (createdAt != request.time)', expected: 'PERMISSION_DENIED' },
] as const;
