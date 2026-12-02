# Security Specification & Payload-First Security TDD

## 1. Data Invariants
1. **Default Deny**: Any unmatched path under `/databases/{database}/documents` is denied for all reads and writes.
2. **Identity Integrity & Verified Auth**:
   - Every authenticated write requires `request.auth != null` and `request.auth.token.email_verified == true`.
   - A `UserProfile` document under `/users/{userId}` can only be created when `userId == request.auth.uid` and `incoming().uid == request.auth.uid`.
   - Non-admin users can only register with `'School Representative / Student'` or `'School Head / Coordinator'` roles and cannot elevate their own role to `'LGU Admin / Hall Manager'`.
3. **PII Isolation**:
   - `/users/{userId}` contains PII (`email`, `contactNumber`) and is readable only by the document owner or a verified Admin.
   - `/reservations/{reservationId}` contains contact details (`contactPerson`, `contactNumber`) and is listable only by the owner (`resource.data.userId == request.auth.uid`) or a verified Admin, and readable via `get` only by the owner, a verified Admin, or a verified Coordinator from the same `schoolName`.
   - `/publicSchedule/{slotId}` exposes zero PII and allows `get`/`list` only for active calendar slots (`resource.data.status in ['PENDING', 'APPROVED']`).
4. **Atomicity & State Integrity**:
   - Creating a reservation requires atomically creating both `/reservations/{reservationId}` and `/publicSchedule/{slotId}` in a single batch (`existsAfter` + `getAfter`), starting strictly in `status == 'PENDING'` with `coordinatorEndorsed == false`.
   - Once a reservation reaches a terminal state (`'APPROVED'` or `'REJECTED'`), non-admins cannot modify it.
   - Only a verified School Coordinator from the same `schoolName` (or Admin) can endorse a `PENDING` reservation, and only when changing the allowlisted endorsement fields (`coordinatorEndorsed`, `endorsedBy`, `endorsedDate`, `updatedAt`).
   - Only a verified Admin (`isAdmin()`) can approve or reject reservations (`status`, `adminRemarks`, `updatedAt`) or delete/seed sample records.
5. **Temporal Integrity & Anti-Poisoning**:
   - All `createdAt` and `updatedAt` timestamps must equal `request.time`.
   - All path IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars) and all string/array fields have explicit bounded `.size()` checks.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)
1. **Unauthenticated Reservation Create**: Anonymous client attempts `setDoc(/reservations/RES-ATTACK-1, ...)` -> Denied by `isSignedIn()`.
2. **Unverified Email Spoof**: User with `email_verified: false` (even matching admin email) attempts write -> Denied by `isVerified()`.
3. **Self-Assigned Admin Escalation**: Student attempts `setDoc(/users/{uid}, { ..., role: "LGU Admin / Hall Manager" })` -> Denied by role allowlist check.
4. **Role Mutation on Update**: Student attempts `updateDoc(/users/{uid}, { role: "LGU Admin / Hall Manager", updatedAt: serverTimestamp() })` -> Denied by `affectedKeys().hasOnly(['fullName', 'contactNumber', 'schoolName', 'updatedAt'])` and `incoming().role == existing().role`.
5. **PII Blanket Read / Scraping**: Student A calls `getDocs(collection(db, 'users'))` or `getDoc(doc(db, 'users', studentBUid))` -> Denied by owner/admin PII isolation.
6. **Reservation Ownership Spoof**: Student A submits reservation with `userId: studentBUid` -> Denied by `incoming().userId == request.auth.uid`.
7. **Status Shortcutting on Create**: Student submits reservation with `status: "APPROVED"` -> Denied by `incoming().status == 'PENDING'`.
8. **Orphaned Reservation Without Public Schedule Mirror**: Client creates `/reservations/RES-ORPHAN` without batching `/publicSchedule/RES-ORPHAN` -> Denied by `existsAfter(/databases/$(database)/documents/publicSchedule/$(reservationId))`.
9. **Shadow / Ghost Field Injection**: Student updates `/users/{uid}` with `{ fullName: "Valid Name", isVerifiedAdmin: true, updatedAt: serverTimestamp() }` -> Denied by `hasOnly(...)` schema and affectedKeys checks.
10. **Terminal State Bypass**: Student or Coordinator attempts to modify an `APPROVED` or `REJECTED` reservation -> Denied by terminal state lock (`existing().status == 'PENDING'`).
11. **Value Poisoning / Oversized Payload**: Client submits 10,000-character `eventPurpose` or 50-item `equipmentNeeded` array -> Denied by `.size()` bounds.
12. **Client-Forged Timestamp / Immortal Field Tampering**: Client submits `createdAt: "2020-01-01"` or modifies `createdAt` on update -> Denied by `== request.time` and `incoming().createdAt == existing().createdAt`.
