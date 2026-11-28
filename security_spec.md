# VayuMitra Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants

1. **Private Profile Isolation (PII Protection)**: Documents under `/users/{userId}` contain email addresses and household health indicators (e.g., sensitive members). Only the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may `get`, `create`, or `update` their own document. `list` and `delete` are denied.
2. **Routine Ownership & Streak Integrity**: Documents under `/users/{userId}/routines/{routineId}` must have `ownerId == request.auth.uid`, valid category enums, bounded numeric reduction/CO2e values, and server-verified timestamps (`request.time`). `id` and `ownerId` and `createdAt` are immutable after creation.
3. **Community Pledge Integrity & Atomic Supporter Counts**:
   - Creating a document in `/pledges/{pledgeId}` requires a verified user with `creatorId == request.auth.uid`, `supportersCount == 1`, valid category enum, bounded strings, and server timestamps (`request.time`).
   - Incrementing or decrementing `supportersCount` on `/pledges/{pledgeId}` is strictly coupled atomically (`existsAfter` / `!existsAfter`) to creating or deleting the caller's own `/pledges/{pledgeId}/supporters/{request.auth.uid}` record.
   - Creator edits to `/pledges/{pledgeId}` may only modify `title`, `description`, `neighborhood`, and `updatedAt` and only when `existing().creatorId == request.auth.uid`.
4. **No Shadow Fields or Oversized Strings**: Every `create` checks both `keys().hasAll(...)` and `keys().hasOnly(...)`, and every string has explicit `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/users/u1` -> `PERMISSION_DENIED`.
2. **Cross-User Profile Read**: User `u2` attempts `get` on `/users/u1` -> `PERMISSION_DENIED`.
3. **User Collection Enumeration**: Any user attempts `list` on `/users` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Profile**: User `u1` attempts `create` on `/users/u1` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Routine Owner Spoofing**: User `u1` creates `/users/u1/routines/r1` with `ownerId: "u2"` -> `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: User `u1` creates `/users/u1/routines/r1` with a backdated `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
7. **Immutable Field Mutation**: User `u1` updates `/users/u1/routines/r1` attempting to mutate `createdAt` or `ownerId` -> `PERMISSION_DENIED`.
8. **Invalid Category Enum**: User `u1` creates a routine with `category: "Arbitrary Hack"` -> `PERMISSION_DENIED`.
9. **Path ID Poisoning**: User `u1` attempts to write `/pledges/bad$id/with/spaces` or a >128 char ID -> `PERMISSION_DENIED`.
10. **Pledge Supporter Count Inflation (Non-Atomic)**: User `u2` updates `/pledges/p1` setting `supportersCount: 999` without creating `/pledges/p1/supporters/u2` -> `PERMISSION_DENIED`.
11. **Non-Creator Pledge Hijack**: User `u2` attempts to update `title` or `description` on `/pledges/p1` created by `u1` -> `PERMISSION_DENIED`.
12. **Blanket List Query Bypass**: Unauthenticated user attempts `list` on `/pledges` -> `PERMISSION_DENIED`.
