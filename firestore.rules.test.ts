/**
 * SmartFarm AI — Security Rules TDD Specification Runner
 * Verifies the "Dirty Dozen" adversarial payloads and core multi-farm invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unverified Email Spoof',
    operation: 'create',
    path: '/farms/farm1',
    auth: { uid: 'userA', email_verified: false },
    payload: { name: 'Kebun A', ownerId: 'userA' },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isVerified() requires request.auth.token.email_verified == true',
  },
  {
    id: 2,
    name: 'Cross-Tenant Farm Creation Spoof',
    operation: 'create',
    path: '/farms/farm1',
    auth: { uid: 'userA', email_verified: true },
    payload: { name: 'Kebun B', ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().ownerId == request.auth.uid',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on User Profile',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userA', displayName: 'Budi', isAdmin: true },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidUserProfile() keys().hasOnly(...) rejects unknown keys',
  },
  {
    id: 4,
    name: 'PII Leak Attempt',
    operation: 'get',
    path: '/users/userA/private/info',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isOwner(userId) enforces request.auth.uid == userId',
  },
  {
    id: 5,
    name: 'Orphaned Subcollection Write',
    operation: 'create',
    path: '/farms/nonexistent_farm/coops/coop1',
    auth: { uid: 'userA', email_verified: true },
    payload: { farmId: 'nonexistent_farm', farmOwnerId: 'userA', name: 'Kandang 1' },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'matchesFarmOwner() checks exists(/databases/.../farms/$(farmId))',
  },
  {
    id: 6,
    name: 'Tenant Hijack via Subcollection',
    operation: 'create',
    path: '/farms/farmA/livestock_batches/batch1',
    auth: { uid: 'userB', email_verified: true },
    payload: { farmId: 'farmA', farmOwnerId: 'userB', name: 'Batch Hijack' },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isFarmMember(farmA) and matchesFarmOwner() reject non-member userB',
  },
  {
    id: 7,
    name: 'Timestamp Forgery',
    operation: 'create',
    path: '/farms/farmA/transactions/tx1',
    auth: { uid: 'userA', email_verified: true },
    payload: { farmId: 'farmA', farmOwnerId: 'userA', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().createdAt == request.time',
  },
  {
    id: 8,
    name: 'ID Poisoning',
    operation: 'create',
    path: '/farms/invalid$id..slash/coops/coop1',
    auth: { uid: 'userA', email_verified: true },
    payload: { name: 'Bad ID' },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId(farmId) enforces ^[a-zA-Z0-9_\\-]+$ and <= 128 chars',
  },
  {
    id: 9,
    name: 'Denial-of-Wallet String Overflow',
    operation: 'create',
    path: '/farms/farmA/coops/coop1',
    auth: { uid: 'userA', email_verified: true },
    payload: { farmId: 'farmA', notes: 'x'.repeat(50000) },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidCoop() enforces notes.size() <= 500',
  },
  {
    id: 10,
    name: 'Immutable Owner Mutation',
    operation: 'update',
    path: '/farms/farmA',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().ownerId == existing().ownerId and affectedKeys().hasOnly(...)',
  },
  {
    id: 11,
    name: 'Terminal State Bypass',
    operation: 'update',
    path: '/farms/farmA/schedules/schedCompleted',
    auth: { uid: 'userA', email_verified: true },
    payload: { status: 'pending' },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'existing().status == "pending" blocks updates once completed/skipped',
  },
  {
    id: 12,
    name: 'Blanket List Query Scraping',
    operation: 'list',
    path: '/farms/farmA/transactions',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'allow list enforces existing().farmOwnerId == request.auth.uid || existing().createdBy == request.auth.uid',
  },
];
