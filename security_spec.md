# KaryaPulse HRM Security Specification

## 1. Data Invariants
1. **Verified Identity Gate**: Every read and write operation requires `request.auth != null && request.auth.token.email_verified == true`.
2. **RBAC Privilege Integrity**: Admin access is strictly derived from `request.auth.token.email == 'jennirestufauzi@gmail.com'` (with `email_verified == true`) or explicit existence in `/admins/{request.auth.uid}`. Users cannot write to `/admins` or escalate their own `role` field in `/users` or `/employees`.
3. **PII Isolation**: `employees`, `users`, `attendance`, `leaveRequests`, and `payrollRecords` restrict `get` and `list` access strictly to `isAdmin()` or `resource.data.ownerUid == request.auth.uid`.
4. **Master Gate & Immutability**: `ownerUid`, `employeeId`, `dateKey`, and `createdAt` remain immutable after creation.
5. **Terminal State Locking**: Once an `attendance` record reaches `status == 'checked_out'`, non-admin users cannot overwrite or modify check-in/check-out records. Once a `leaveRequest` leaves `status == 'pending'`, non-admin users cannot alter it.
6. **Temporal Integrity**: `createdAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on both creation and update.
7. **Volumetric & Strict-Key Validation**: Every entity has an `isValid[Entity]()` validator checking required keys, allowed keys (`hasOnly`), field types, numeric bounds, regex patterns, and string `.size()` limits.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read**: Read `/employees` with `auth == null`.
2. **Unverified Email Admin Spoof**: Write `/positions/pos-1` with `email: 'jennirestufauzi@gmail.com'` and `email_verified: false`.
3. **Self-Assigned Admin Role in `/users`**: Create `/users/{uid}` with `role: 'admin'` by non-admin user.
4. **Privilege Escalation in `/admins`**: Create `/admins/{uid}` by non-admin user.
5. **Shadow / Ghost Field Injection**: Create `/attendance/att-1` containing unexpected key `isVerifiedBySystem: true`.
6. **ID Poisoning**: Create `/positions/{1500_char_id}` violating `isValidId()`.
7. **PII Blanket Read**: Non-admin `list` on `/employees` without `where('ownerUid', '==', auth.uid)`.
8. **Cross-Tenant Ownership Spoof**: Non-admin creates `/attendance/att-2` with `ownerUid: 'other_uid'`.
9. **Terminal State Tampering**: Employee updates `/attendance/att-1` after `status == 'checked_out'`.
10. **Leave Self-Approval**: Employee creates or updates `/leaveRequests/lv-1` with `status: 'approved'`.
11. **Payroll Forgery**: Employee creates or updates `/payrollRecords/pay-1` directly.
12. **Client Timestamp Forgery**: Create `/leaveRequests/lv-2` with backdated `createdAt` != `request.time`.
