/**
 * Phase 0: Security Rules Verification Spec ("Dirty Dozen" Adversarial Cases)
 * Designed for verification against @firebase/rules-unit-testing in a local emulator.
 */

export interface SecurityTestCase {
  id: string;
  title: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    title: 'Shadow field injection on product create',
    collectionPath: 'stores/store_1/products/prod_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'prod_1', sku: 'SKU-1', name: 'Item', isAdminOverride: true },
  },
  {
    id: 'DD-02',
    title: 'Identity spoofing on stock movement create',
    collectionPath: 'stores/store_1/movements/mov_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { performedBy: 'victim_uid', delta: 5 },
  },
  {
    id: 'DD-03',
    title: 'Unverified email write attempt',
    collectionPath: 'stores/store_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    title: 'Cross-store unauthorized product list',
    collectionPath: 'stores/store_other/products',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    title: 'Self-approval of join request',
    collectionPath: 'stores/store_1/joinRequests/staff_uid',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'approved' },
  },
  {
    id: 'DD-06',
    title: 'Orphaned stock movement without atomic product update',
    collectionPath: 'stores/store_1/movements/mov_orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    title: 'Mismatched quantityAfter between movement and product',
    collectionPath: 'stores/store_1/movements/mov_mismatch',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    title: 'Negative stock quantity write',
    collectionPath: 'stores/store_1/products/prod_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { quantity: -5 },
  },
  {
    id: 'DD-09',
    title: 'Immutable createdBy tampering on product update',
    collectionPath: 'stores/store_1/products/prod_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { createdBy: 'attacker_uid' },
  },
  {
    id: 'DD-10',
    title: 'Oversized/invalid document ID poisoning',
    collectionPath: 'stores/store_1/products/' + 'a'.repeat(300),
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    title: 'Cross-user private PII read',
    collectionPath: 'users/other_uid/private/profile',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    title: 'Mutation of immutable stock movement log',
    collectionPath: 'stores/store_1/movements/mov_1',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
  },
];
