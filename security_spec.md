# SmartFarm AI — Security Specification (Payload-First Security TDD)

## 1. Data Invariants
1. **Multi-Farm Tenant Isolation:** Every operational document (`/coops`, `/livestock_batches`, `/feed_inventory`, `/feed_records`, `/health_records`, `/production_records`, `/transactions`, `/schedules`, `/onboarding`, `/business_plans`, `/ai_conversations`, `/audit_logs`) belongs to an existing `/farms/{farmId}` document and MUST declare `farmId` and `farmOwnerId` matching the parent farm.
2. **Identity & Email Verification Gate:** Every read/write requires `request.auth != null` and `request.auth.token.email_verified == true`.
3. **PII Isolation:** Sensitive PII (`email`, `phone`, `location`) is stored exclusively at `/users/{userId}/private/info` and is strictly accessible only by `userId == request.auth.uid`.
4. **Immutable Ownership & Timestamps:** `ownerId`, `farmOwnerId`, `farmId`, `createdBy`, and `createdAt` cannot be modified after creation. All `createdAt` / `updatedAt` timestamps must match `request.time`.
5. **Terminal State Locking:** Archived livestock batches (`status == 'arsip'`) and completed/skipped schedules (`status == 'completed' || status == 'skipped'`) are locked against further modification.
6. **Immutable Financial & Audit Logs:** `transactions`, `feed_records`, `health_records`, `production_records`, `business_plans`, `ai_conversations`, and `audit_logs` are append-only (`allow update: if false` or strictly disallowed for ledger integrity).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unverified Email Spoof:** Authenticated user with `email_verified: false` attempts to create `/farms/farm1`.
2. **Cross-Tenant Farm Creation Spoof:** User A attempts to create `/farms/farm1` with `ownerId: "userB"`.
3. **Shadow Field Injection on User Profile:** User A attempts to create `/users/userA` with an extra ghost field `{ isAdmin: true }`.
4. **PII Leak Attempt:** User B attempts to `get` `/users/userA/private/info`.
5. **Orphaned Subcollection Write:** User A attempts to create `/farms/nonexistent_farm/coops/coop1`.
6. **Tenant Hijack via Subcollection:** User B attempts to create `/farms/farmA/livestock_batches/batch1` even if setting `farmOwnerId: "userB"`.
7. **Timestamp Forgery:** User A sends `createdAt: "2020-01-01T00:00:00Z"` instead of server `request.time`.
8. **ID Poisoning:** User A attempts to write to `/farms/invalid$id..slash/coops/coop1` or an ID > 128 chars.
9. **Denial-of-Wallet String Overflow:** User A submits a 50KB `notes` field on `/farms/farmA/coops/coop1`.
10. **Immutable Owner Mutation:** User A attempts to update `ownerId` on `/farms/farmA` or `farmOwnerId` on `/farms/farmA/coops/coop1`.
11. **Terminal State Bypass:** User A attempts to reopen a schedule whose existing `status` is `'completed'` back to `'pending'`.
12. **Blanket List Query Scraping:** User B runs a collection `list` query on `/farms/farmA/transactions` without matching `farmOwnerId == request.auth.uid`.
