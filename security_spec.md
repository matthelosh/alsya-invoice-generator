# Security Specification — Invoice & Kuitansi Firestore Rules

## 1. Data Invariants
1. **Strict Ownership**: Every document in `businessProfiles`, `clients`, `invoices`, and `receipts` belongs to a single verified user (`ownerId == request.auth.uid`, `email_verified == true`).
2. **PII Isolation**: Business emails, client emails, phone numbers, and addresses are never readable by other authenticated or unauthenticated users (`allow get, list` strictly requires `resource.data.ownerId == request.auth.uid`).
3. **Immutability**: `ownerId` and `createdAt` can never be changed after creation.
4. **Temporal Integrity**: `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
5. **Terminal State Locking**: Once an invoice or receipt reaches `status == 'void'`, no further updates are permitted.
6. **Bounded Payloads**: All strings, IDs, and invoice `items` arrays (max 20 items) enforce strict size bounds and key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Create**: Creating an invoice without `request.auth`.
2. **Unverified Email Write**: Creating an invoice with `email_verified: false`.
3. **Identity Spoofing**: Creating an invoice where `ownerId` != `request.auth.uid`.
4. **Cross-Tenant Read/List**: Querying `/invoices` without `where('ownerId', '==', uid)` or reading another user's `/clients/{id}`.
5. **Shadow / Ghost Field Injection**: Creating a receipt with an extra `isApproved: true` field.
6. **Owner Reassignment Update**: Updating an invoice to change `ownerId`.
7. **CreatedAt Tampering**: Creating or updating a document with a forged past/future `createdAt` instead of `request.time`.
8. **ID Poisoning**: Creating `/invoices/{long_id}` where `invoiceId` exceeds 128 chars or contains invalid characters.
9. **Unbounded Array / Resource Poisoning**: Creating an invoice with 25 items (> 20 max) or invalid item map.
10. **Terminal State Bypass**: Updating an invoice or receipt whose existing `status` is `'void'`.
11. **Negative Financial Amount**: Creating a receipt with `amount <= 0` or invoice with `total < 0`.
12. **Profile Key Mismatch**: Creating `/businessProfiles/otherUid` when `request.auth.uid != 'otherUid'`.
