import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';
import {
  MemberRole,
  MovementType,
  Product,
  ProductFormInput,
  Store,
} from '../types/inventory';

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function sanitizeId(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 64);
}

function safeDisplayName(user: User): string {
  const raw = user.displayName || user.email?.split('@')[0] || 'Staff';
  return raw.trim().slice(0, 100) || 'Staff';
}

export async function syncUserPrivateProfile(user: User): Promise<void> {
  if (!user.email) return;
  const path = `users/${user.uid}/private/profile`;
  try {
    await setDoc(
      doc(db, 'users', user.uid, 'private', 'profile'),
      {
        uid: user.uid,
        email: user.email.slice(0, 254),
        displayName: safeDisplayName(user),
        updatedAt: serverTimestamp(),
      },
      { merge: false }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createStoreWorkspace(
  user: User,
  storeName: string,
  studentCode: string,
  includeDemoProducts: boolean
): Promise<string> {
  const cleanName = storeName.trim().slice(0, 120) || 'รหัสนักศึกษา_test';
  const cleanCode = studentCode.trim().slice(0, 60);
  const storeId = generateId('store');
  const displayName = safeDisplayName(user);
  const path = `stores/${storeId}`;

  try {
    const batch = writeBatch(db);

    const storeData: Record<string, unknown> = {
      id: storeId,
      name: cleanName,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanCode) {
      storeData.studentCode = cleanCode;
    }

    batch.set(doc(db, 'stores', storeId), storeData);

    batch.set(doc(db, 'stores', storeId, 'members', user.uid), {
      uid: user.uid,
      displayName,
      role: 'owner',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', user.uid, 'memberships', storeId), {
      storeId,
      storeName: cleanName,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });

    if (includeDemoProducts) {
      const demoItems = getDemoProductsPayload();
      for (const item of demoItems) {
        const productId = generateId('prod');
        const movementId = generateId('mov');
        batch.set(doc(db, 'stores', storeId, 'products', productId), {
          id: productId,
          ...item,
          createdBy: user.uid,
          lastUpdatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'stores', storeId, 'movements', movementId), {
          id: movementId,
          productId,
          productName: item.name,
          sku: item.sku,
          barcode: item.barcode,
          type: 'in',
          delta: item.quantity,
          quantityBefore: 0,
          quantityAfter: item.quantity,
          reason: 'ยอดตั้งต้นเปิดคลังสินค้า',
          performedBy: user.uid,
          performedByName: displayName,
          createdAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return storeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function seedDemoProducts(storeId: string, user: User): Promise<void> {
  const path = `stores/${storeId}/products`;
  const displayName = safeDisplayName(user);
  try {
    const batch = writeBatch(db);
    const demoItems = getDemoProductsPayload();
    for (const item of demoItems) {
      const productId = generateId('prod');
      const movementId = generateId('mov');
      batch.set(doc(db, 'stores', storeId, 'products', productId), {
        id: productId,
        ...item,
        createdBy: user.uid,
        lastUpdatedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'stores', storeId, 'movements', movementId), {
        id: movementId,
        productId,
        productName: item.name,
        sku: item.sku,
        barcode: item.barcode,
        type: 'in',
        delta: item.quantity,
        quantityBefore: 0,
        quantityAfter: item.quantity,
        reason: 'เพิ่มข้อมูลสินค้าตัวอย่าง',
        performedBy: user.uid,
        performedByName: displayName,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function getDemoProductsPayload(): Omit<ProductFormInput, 'notes'>[] {
  return [
    {
      sku: 'BEV-001',
      barcode: '8851234560011',
      name: 'น้ำดื่มแร่ธรรมชาติ 600 มล. (แพ็ค 12)',
      category: 'เครื่องดื่ม',
      unit: 'แพ็ค',
      quantity: 48,
      minStock: 15,
      costPrice: 52,
      sellPrice: 75,
      location: 'โซน A1',
    },
    {
      sku: 'SNK-002',
      barcode: '8851234560028',
      name: 'มันฝรั่งทอดกรอบรสดั้งเดิม 75 กรัม',
      category: 'ขนมขบเคี้ยว',
      unit: 'ซอง',
      quantity: 8,
      minStock: 20,
      costPrice: 18,
      sellPrice: 28,
      location: 'โซน B2',
    },
    {
      sku: 'HPC-003',
      barcode: '8851234560035',
      name: 'แอลกอฮอล์เจลล้างมือ 450 มล.',
      category: 'ของใช้ส่วนตัว',
      unit: 'ขวด',
      quantity: 0,
      minStock: 10,
      costPrice: 65,
      sellPrice: 99,
      location: 'โซน C1',
    },
    {
      sku: 'DRY-004',
      barcode: '8851234560042',
      name: 'บะหมี่กึ่งสำเร็จรูป รสต้มยำกุ้ง (ลัง 30 ซอง)',
      category: 'อาหารแห้ง',
      unit: 'ลัง',
      quantity: 22,
      minStock: 8,
      costPrice: 165,
      sellPrice: 210,
      location: 'โซน A3',
    },
    {
      sku: 'DAI-005',
      barcode: '8851234560059',
      name: 'นม UHT รสจืด 225 มล. (แพ็ค 6)',
      category: 'นมและผลิตภัณฑ์',
      unit: 'แพ็ค',
      quantity: 6,
      minStock: 12,
      costPrice: 54,
      sellPrice: 72,
      location: 'ตู้แช่ D1',
    },
    {
      sku: 'STA-006',
      barcode: '8851234560066',
      name: 'กระดาษชำระม้วนยาว (แพ็ค 12 ม้วน)',
      category: 'ของใช้ในบ้าน',
      unit: 'แพ็ค',
      quantity: 31,
      minStock: 10,
      costPrice: 98,
      sellPrice: 139,
      location: 'โซน E2',
    },
  ];
}

export async function createProduct(
  storeId: string,
  user: User,
  input: ProductFormInput
): Promise<string> {
  const productId = generateId('prod');
  const movementId = generateId('mov');
  const displayName = safeDisplayName(user);
  const path = `stores/${storeId}/products/${productId}`;

  const cleanSku = input.sku.trim().replace(/[^a-zA-Z0-9_.\-]/g, '-').slice(0, 64) || sanitizeId(productId);
  const cleanBarcode = input.barcode.trim().slice(0, 128) || cleanSku;
  const cleanName = input.name.trim().slice(0, 150);
  const cleanCategory = input.category.trim().slice(0, 80) || 'ทั่วไป';
  const cleanUnit = input.unit.trim().slice(0, 30) || 'ชิ้น';
  const quantity = Math.max(0, Math.min(10000000, Math.round(Number(input.quantity) || 0)));
  const minStock = Math.max(0, Math.min(10000000, Math.round(Number(input.minStock) || 0)));
  const costPrice = Math.max(0, Math.min(100000000, Number(input.costPrice) || 0));
  const sellPrice = Math.max(0, Math.min(100000000, Number(input.sellPrice) || 0));

  try {
    const batch = writeBatch(db);
    const productPayload: Record<string, unknown> = {
      id: productId,
      sku: cleanSku,
      barcode: cleanBarcode,
      name: cleanName,
      category: cleanCategory,
      unit: cleanUnit,
      quantity,
      minStock,
      costPrice,
      sellPrice,
      createdBy: user.uid,
      lastUpdatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.location.trim()) {
      productPayload.location = input.location.trim().slice(0, 80);
    }
    if (input.notes.trim()) {
      productPayload.notes = input.notes.trim().slice(0, 500);
    }

    batch.set(doc(db, 'stores', storeId, 'products', productId), productPayload);

    if (quantity > 0) {
      batch.set(doc(db, 'stores', storeId, 'movements', movementId), {
        id: movementId,
        productId,
        productName: cleanName,
        sku: cleanSku,
        barcode: cleanBarcode,
        type: 'in',
        delta: quantity,
        quantityBefore: 0,
        quantityAfter: quantity,
        reason: 'เพิ่มสินค้าใหม่เข้าระบบ',
        performedBy: user.uid,
        performedByName: displayName,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return productId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProductDetails(
  storeId: string,
  user: User,
  product: Product,
  input: Omit<ProductFormInput, 'quantity'>
): Promise<void> {
  const path = `stores/${storeId}/products/${product.id}`;
  const cleanSku = input.sku.trim().replace(/[^a-zA-Z0-9_.\-]/g, '-').slice(0, 64) || product.sku;
  const cleanBarcode = input.barcode.trim().slice(0, 128) || product.barcode;

  try {
    const updateData: Record<string, unknown> = {
      sku: cleanSku,
      barcode: cleanBarcode,
      name: input.name.trim().slice(0, 150),
      category: input.category.trim().slice(0, 80) || 'ทั่วไป',
      unit: input.unit.trim().slice(0, 30) || 'ชิ้น',
      minStock: Math.max(0, Math.min(10000000, Math.round(Number(input.minStock) || 0))),
      costPrice: Math.max(0, Math.min(100000000, Number(input.costPrice) || 0)),
      sellPrice: Math.max(0, Math.min(100000000, Number(input.sellPrice) || 0)),
      location: input.location.trim().slice(0, 80),
      notes: input.notes.trim().slice(0, 500),
      lastUpdatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, 'stores', storeId, 'products', product.id), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(storeId: string, productId: string): Promise<void> {
  const path = `stores/${storeId}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordStockMovement(
  storeId: string,
  user: User,
  product: Product,
  type: MovementType,
  amount: number,
  reason: string
): Promise<void> {
  const movementId = generateId('mov');
  const displayName = safeDisplayName(user);
  const path = `stores/${storeId}/movements/${movementId}`;

  const qtyBefore = product.quantity;
  let qtyAfter = qtyBefore;
  let delta = 0;

  if (type === 'in') {
    const add = Math.max(1, Math.round(amount));
    qtyAfter = Math.min(10000000, qtyBefore + add);
    delta = qtyAfter - qtyBefore;
  } else if (type === 'out') {
    const sub = Math.max(1, Math.round(amount));
    if (sub > qtyBefore) {
      throw new Error(`จำนวนเบิกจ่าย (${sub}) มากกว่าสินค้าคงเหลือ (${qtyBefore})`);
    }
    qtyAfter = qtyBefore - sub;
    delta = -sub;
  } else {
    const target = Math.max(0, Math.min(10000000, Math.round(amount)));
    qtyAfter = target;
    delta = qtyAfter - qtyBefore;
  }

  const cleanReason =
    reason.trim().slice(0, 250) ||
    (type === 'in'
      ? 'รับสินค้าเข้าคลัง'
      : type === 'out'
        ? 'เบิกจ่าย / ขายหน้าร้าน'
        : 'ปรับยอดตรวจนับจริง');

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'stores', storeId, 'products', product.id), {
      quantity: qtyAfter,
      lastUpdatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'stores', storeId, 'movements', movementId), {
      id: movementId,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      barcode: product.barcode,
      type,
      delta,
      quantityBefore: qtyBefore,
      quantityAfter: qtyAfter,
      reason: cleanReason,
      performedBy: user.uid,
      performedByName: displayName,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function requestJoinStore(storeId: string, user: User): Promise<void> {
  const cleanStoreId = storeId.trim();
  const path = `stores/${cleanStoreId}/joinRequests/${user.uid}`;
  try {
    await setDoc(doc(db, 'stores', cleanStoreId, 'joinRequests', user.uid), {
      uid: user.uid,
      displayName: safeDisplayName(user),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function approveJoinRequest(
  store: Store,
  requesterUid: string,
  requesterName: string
): Promise<void> {
  const path = `stores/${store.id}/joinRequests/${requesterUid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'stores', store.id, 'joinRequests', requesterUid), {
      status: 'approved',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'stores', store.id, 'members', requesterUid), {
      uid: requesterUid,
      displayName: requesterName.slice(0, 100) || 'Staff',
      role: 'staff',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', requesterUid, 'memberships', store.id), {
      storeId: store.id,
      storeName: store.name,
      role: 'staff',
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function rejectJoinRequest(storeId: string, requesterUid: string): Promise<void> {
  const path = `stores/${storeId}/joinRequests/${requesterUid}`;
  try {
    await updateDoc(doc(db, 'stores', storeId, 'joinRequests', requesterUid), {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMemberRoleOrStatus(
  store: Store,
  memberUid: string,
  displayName: string,
  role: MemberRole,
  active: boolean
): Promise<void> {
  const path = `stores/${store.id}/members/${memberUid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'stores', store.id, 'members', memberUid), {
      displayName,
      role,
      active,
      updatedAt: serverTimestamp(),
    });
    if (active) {
      batch.set(doc(db, 'users', memberUid, 'memberships', store.id), {
        storeId: store.id,
        storeName: store.name,
        role,
        joinedAt: serverTimestamp(),
      });
    } else {
      batch.delete(doc(db, 'users', memberUid, 'memberships', store.id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateStoreMeta(
  storeId: string,
  name: string,
  studentCode: string
): Promise<void> {
  const path = `stores/${storeId}`;
  try {
    await updateDoc(doc(db, 'stores', storeId), {
      name: name.trim().slice(0, 120) || 'รหัสนักศึกษา_test',
      studentCode: studentCode.trim().slice(0, 60),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
