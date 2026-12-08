# Security Specification — Inventory Management System (`รหัสนักศึกษา_test`)

## 1. Data Invariants
1. **Master Gate Membership**: No user can read, list, create, update, or delete `/stores/{storeId}/products/{productId}` or `/stores/{storeId}/movements/{movementId}` unless `/stores/{storeId}` exists and `/stores/{storeId}/members/{request.auth.uid}` has `active == true`.
2. **PII Isolation**: User email addresses reside exclusively in `/users/{userId}/private/profile`, readable only by the owner (`request.auth.uid == userId`) or verified bootstrapped admin.
3. **Self-Role Escalation Prevention**: Users cannot assign themselves `owner` or `admin` roles on existing stores, nor approve their own join requests.
4. **Atomic Stock Integrity**: Creating a `StockMovement` in `/stores/{storeId}/movements/{movementId}` requires that the referenced `Product` exists and is atomically updated in the same batch/transaction (`getAfter(...).data.quantity == incoming().quantityAfter` and `getAfter(...).data.updatedAt == request.time`).
5. **Immutable Audit Trail**: `StockMovement` records cannot be updated or deleted once created (except store owner/admin cleanup if deleting store).
6. **Temporal Integrity & Path Hardening**: All document IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars) and all `createdAt`/`updatedAt` timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Shadow Field Injection on Product Create**: Sending `{ ..., isVerified: true }` -> Rejected by `hasOnly(...)` schema check.
2. **Identity Spoofing on Movement Create**: Staff member sets `performedBy: "other_uid"` -> Rejected by `performedBy == request.auth.uid`.
3. **Unverified Email Access**: Authenticated user with `email_verified: false` attempts write -> Rejected by `isVerifiedUser()`.
4. **Cross-Store Unauthorized Read**: Signed-in user who is NOT in `/stores/storeA/members/{uid}` attempts to `list` `/stores/storeA/products` -> Rejected by Master Gate.
5. **Self-Approval Join Request Escalation**: Requester updates `/stores/storeA/joinRequests/{uid}` from `status: "pending"` to `status: "approved"` -> Rejected (only owner/admin can transition status, terminal state locked).
6. **Orphaned Movement Write (Atomicity Bypass)**: Staff writes a `StockMovement` without atomically updating the parent `Product` document's `quantity` and `updatedAt` -> Rejected by `getAfter(...)` check.
7. **Quantity Mismatch Manipulation**: Staff writes `StockMovement` with `quantityAfter: 999` while updating `Product` to `quantity: 5` -> Rejected by `quantityAfter == getAfter(...).data.quantity`.
8. **Negative Stock Bypass**: Attempting to set `Product.quantity: -10` -> Rejected by `quantity >= 0`.
9. **Immutable Field Tampering**: Updating `Product.createdBy` or `Product.createdAt` -> Rejected by `incoming().createdBy == existing().createdBy && incoming().createdAt == existing().createdAt`.
10. **ID Poisoning / Resource Exhaustion**: Writing to `/stores/storeA/products/<1500-char-junk>` -> Rejected by `isValidId(productId)`.
11. **PII Cross-User Read**: Staff member tries to `get` `/users/{otherUid}/private/profile` -> Rejected by `isOwner(userId) || isAdmin()`.
12. **Audit Log Tampering**: Staff attempts `update` or `delete` on `/stores/storeA/movements/{movementId}` -> Rejected (`allow update, delete: if false`).
