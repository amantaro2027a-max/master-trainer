# Security Specification: TKC Coaching Management & Simulation System

## 1. Data Invariants
1. **Strict Ownership**: Every `coaches`, `coachees`, `projects`, `sessions`, `tkc2`, `tkc6`, and `auditLogs` document must carry `ownerUserId == request.auth.uid`. Cross-user access (`get`, `list`, `create`, `update`, `delete`) is strictly denied unless the caller is verified admin.
2. **Mode Isolation**: Every project has an immutable `mode` (`"SIMULASI"` or `"REKOD_SEBENAR"`). All child `sessions`, `tkc2`, and `tkc6` documents must match the parent project's `mode`.
3. **Referential Integrity**: Creating a `project` requires that the referenced `coachId` and `coacheeId` actually exist and belong to `request.auth.uid`. Creating any subcollection document requires that the parent `projectId` exists and belongs to `request.auth.uid`.
4. **Immutable Ownership & Timestamps**: `ownerUserId`, `projectId`, `mode`, and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
5. **Terminal State Locking**: Once a project reaches `status == "Selesai"` or a session/contract/feedback reaches `Dimuktamadkan`, further client mutations are blocked unless performed by a verified admin.
6. **Verified Auth & Anti-Spoofing**: All writes require `request.auth != null && request.auth.token.email_verified == true`. Users cannot self-assign `role == "admin"` during user profile creation or update.
7. **Append-Only Audit Logs**: `auditLogs` can only be created by the project owner; updates and deletes are unconditionally blocked.

## 2. The "Dirty Dozen" Payloads (Adversarial Test Matrix)
1. **Unauthenticated Write**: Create a project with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Create a coach profile with `email_verified == false` -> `PERMISSION_DENIED`.
3. **Owner Spoofing**: Create a project setting `ownerUserId` to another user's UID -> `PERMISSION_DENIED`.
4. **Role Self-Escalation**: Create `users/{uid}` with `role: "admin"` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Create a session with an extra undocumented field `isVerified: true` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Create a project with document ID exceeding 128 chars or containing `../` -> `PERMISSION_DENIED`.
7. **Cross-User Project Reference**: Create a project referencing another user's `coachId` -> `PERMISSION_DENIED`.
8. **Mode Mixing**: Create a session with `mode: "REKOD_SEBENAR"` inside a `mode: "SIMULASI"` project -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Create or update a record with a backdated `createdAt` or `updatedAt` != `request.time` -> `PERMISSION_DENIED`.
10. **Terminal State Bypass**: Update a session whose existing `recordStatus` is `"Dimuktamadkan"` -> `PERMISSION_DENIED`.
11. **PII Blanket Read**: Attempt `list` on `/users` or `get` on `/coachees/{otherId}` -> `PERMISSION_DENIED`.
12. **Audit Log Tampering**: Attempt `update` or `delete` on `/projects/{id}/auditLogs/{logId}` -> `PERMISSION_DENIED`.
