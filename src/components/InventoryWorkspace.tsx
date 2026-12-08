import { useEffect, useMemo, useState } from 'react';
import { User, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  BellRing,
  Boxes,
  Check,
  CheckCircle2,
  Copy,
  Download,
  History,
  LogOut,
  Menu,
  Pencil,
  Plus,
  QrCode,
  ScanBarcode,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { auth, db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import {
  approveJoinRequest,
  deleteProduct,
  rejectJoinRequest,
  seedDemoProducts,
  updateMemberRoleOrStatus,
  updateStoreMeta,
} from '../lib/storeService';
import {
  JoinRequest,
  MemberRole,
  MovementType,
  Product,
  StockMovement,
  Store,
  StoreMember,
  UserMembership,
} from '../types/inventory';
import { ProductFormModal } from './ProductFormModal';
import { StockMovementModal } from './StockMovementModal';
import { ScannerModal } from './ScannerModal';
import { QrLabelModal } from './QrLabelModal';

type NavTab = 'inventory' | 'alerts' | 'movements' | 'team';
type StockFilter = 'all' | 'normal' | 'low' | 'out';

interface Props {
  user: User;
  memberships: UserMembership[];
  activeStoreId: string;
  onSelectStore: (storeId: string) => void;
  onCreateAnotherStore: () => void;
}

function formatDateTime(ts: { toDate: () => Date } | null | undefined): string {
  if (!ts) return 'กำลังซิงค์...';
  return ts.toDate().toLocaleString('th-TH', {
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function InventoryWorkspace({
  user,
  memberships,
  activeStoreId,
  onSelectStore,
  onCreateAnotherStore,
}: Props) {
  const [activeTab, setActiveTab] = useState<NavTab>('inventory');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [members, setMembers] = useState<StoreMember[]>([]);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [movementTypeFilter, setMovementTypeFilter] = useState<'all' | MovementType>('all');

  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prefillBarcode, setPrefillBarcode] = useState<string | undefined>(undefined);

  const [movementTarget, setMovementTarget] = useState<{
    product: Product;
    type: MovementType;
  } | null>(null);

  const [showScanner, setShowScanner] = useState(false);
  const [qrProduct, setQrProduct] = useState<Product | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [editStoreName, setEditStoreName] = useState('');
  const [editStudentCode, setEditStudentCode] = useState('');
  const [savingStoreMeta, setSavingStoreMeta] = useState(false);

  const currentMembership = memberships.find((m) => m.storeId === activeStoreId);
  const currentMember = members.find((m) => m.uid === user.uid);
  const effectiveRole: MemberRole = currentMember?.role || currentMembership?.role || 'staff';
  const isAdminOrOwner = effectiveRole === 'owner' || effectiveRole === 'admin';

  // Real-time listeners for active store
  useEffect(() => {
    setLoadingData(true);

    const storePath = `stores/${activeStoreId}`;
    const unsubStore = onSnapshot(
      doc(db, 'stores', activeStoreId),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Store;
          setStore(data);
          setEditStoreName(data.name);
          setEditStudentCode(data.studentCode || '');
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, storePath)
    );

    const productsPath = `stores/${activeStoreId}/products`;
    const unsubProducts = onSnapshot(
      query(collection(db, 'stores', activeStoreId, 'products'), orderBy('name', 'asc'), limit(200)),
      (snap) => {
        setProducts(snap.docs.map((d) => d.data() as Product));
        setLoadingData(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, productsPath)
    );

    const movementsPath = `stores/${activeStoreId}/movements`;
    const unsubMovements = onSnapshot(
      query(collection(db, 'stores', activeStoreId, 'movements'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => {
        setMovements(snap.docs.map((d) => d.data() as StockMovement));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, movementsPath)
    );

    const membersPath = `stores/${activeStoreId}/members`;
    const unsubMembers = onSnapshot(
      query(collection(db, 'stores', activeStoreId, 'members'), limit(50)),
      (snap) => {
        setMembers(snap.docs.map((d) => d.data() as StoreMember));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, membersPath)
    );

    return () => {
      unsubStore();
      unsubProducts();
      unsubMovements();
      unsubMembers();
    };
  }, [activeStoreId]);

  // Admin-only joinRequests listener
  useEffect(() => {
    if (!isAdminOrOwner) {
      setJoinRequests([]);
      return;
    }
    const reqPath = `stores/${activeStoreId}/joinRequests`;
    const unsubReqs = onSnapshot(
      query(collection(db, 'stores', activeStoreId, 'joinRequests'), limit(50)),
      (snap) => {
        setJoinRequests(snap.docs.map((d) => d.data() as JoinRequest));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, reqPath)
    );
    return () => unsubReqs();
  }, [activeStoreId, isAdminOrOwner]);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return Array.from(set).sort();
  }, [products]);

  const metrics = useMemo(() => {
    let totalUnits = 0;
    let totalValue = 0;
    let lowCount = 0;
    let outCount = 0;

    for (const p of products) {
      totalUnits += p.quantity;
      totalValue += p.quantity * p.sellPrice;
      if (p.quantity === 0) outCount += 1;
      else if (p.quantity <= p.minStock) lowCount += 1;
    }
    return {
      totalSkus: products.length,
      totalUnits,
      totalValue,
      lowCount,
      outCount,
      alertTotal: lowCount + outCount,
    };
  }, [products]);

  const alertProducts = useMemo(() => {
    return products
      .filter((p) => p.quantity <= p.minStock)
      .sort((a, b) => a.quantity - b.quantity);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        (p.location || '').toLowerCase().includes(q);
      const matchesCategory = categoryFilter === 'all' || p.category === categoryFilter;
      const matchesStatus =
        stockFilter === 'all' ||
        (stockFilter === 'out' && p.quantity === 0) ||
        (stockFilter === 'low' && p.quantity > 0 && p.quantity <= p.minStock) ||
        (stockFilter === 'normal' && p.quantity > p.minStock);
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [products, searchTerm, categoryFilter, stockFilter]);

  const filteredMovements = useMemo(() => {
    return movements.filter(
      (m) => movementTypeFilter === 'all' || m.type === movementTypeFilter
    );
  }, [movements, movementTypeFilter]);

  const pendingRequests = useMemo(
    () => joinRequests.filter((r) => r.status === 'pending'),
    [joinRequests]
  );

  const handleCopyStoreId = async () => {
    await navigator.clipboard.writeText(activeStoreId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleExportMovementsCsv = () => {
    const headers = [
      'วันเวลา',
      'SKU',
      'บาร์โค้ด',
      'ชื่อสินค้า',
      'ประเภท',
      'เปลี่ยนแปลง',
      'ยอดก่อนทำรายการ',
      'ยอดหลังทำรายการ',
      'เหตุผล',
      'ผู้บันทึก',
    ];
    const rows = filteredMovements.map((m) => [
      formatDateTime(m.createdAt),
      m.sku,
      m.barcode,
      `"${m.productName.replace(/"/g, '""')}"`,
      m.type === 'in' ? 'รับเข้า' : m.type === 'out' ? 'เบิกจ่าย' : 'ปรับยอด',
      m.delta,
      m.quantityBefore,
      m.quantityAfter,
      `"${m.reason.replace(/"/g, '""')}"`,
      `"${m.performedByName.replace(/"/g, '""')}"`,
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stock-movements-${activeStoreId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      await seedDemoProducts(activeStoreId, user);
    } finally {
      setSeeding(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    await deleteProduct(activeStoreId, product.id);
  };

  const handleSaveStoreMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStoreMeta(true);
    try {
      await updateStoreMeta(activeStoreId, editStoreName, editStudentCode);
    } finally {
      setSavingStoreMeta(false);
    }
  };

  const navItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { id: 'inventory', label: 'คลังสินค้า', icon: Boxes },
    { id: 'alerts', label: 'แจ้งเตือนสั่งซื้อ', icon: BellRing, count: metrics.alertTotal },
    { id: 'movements', label: 'ประวัติรับเข้า-เบิกจ่าย', icon: History },
    { id: 'team', label: 'พนักงานและคลัง', icon: Users, count: pendingRequests.length },
  ];

  const tabTitles: Record<NavTab, string> = {
    inventory: 'ภาพรวมและสต็อกสินค้าคงเหลือ',
    alerts: 'รายการสินค้าใกล้หมดและแผนสั่งซื้อ',
    movements: 'ประวัติการรับเข้าและเบิกจ่ายสินค้า',
    team: 'จัดการพนักงานและตั้งค่าคลังสินค้า',
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar (240px) */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-60 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-150 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 truncate">
              {store?.name || 'รหัสนักศึกษา_test'}
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1 text-slate-500 hover:text-slate-900"
              aria-label="ปิดเมนู"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {memberships.length > 1 && (
            <div className="px-4 pt-4">
              <label className="block text-xs text-slate-500 mb-1">คลังสินค้าที่เลือก</label>
              <select
                value={activeStoreId}
                onChange={(e) => onSelectStore(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-900"
              >
                {memberships.map((m) => (
                  <option key={m.storeId} value={m.storeId}>
                    {m.storeName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <nav className="p-3 space-y-1 mt-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span
                      className={`text-xs font-mono-tabular ${
                        isActive ? 'text-slate-200' : 'text-amber-700 font-semibold'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs">
            <p className="font-medium text-slate-900 truncate">
              {user.displayName || user.email}
            </p>
            <p className="text-slate-500 mt-0.5">
              สิทธิ์:{' '}
              {effectiveRole === 'owner'
                ? 'เจ้าของร้าน'
                : effectiveRole === 'admin'
                  ? 'ผู้ดูแลคลัง'
                  : 'พนักงาน'}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCreateAnotherStore}
              className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              สลับ/สร้างคลัง
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              title="ออกจากระบบ"
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600 hover:text-red-600 hover:bg-red-50 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-700 border border-slate-200 rounded-lg"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="truncate">{store?.name || 'รหัสนักศึกษา_test'}</span>
                <span aria-hidden="true">/</span>
                <span className="text-slate-900 font-medium truncate">
                  {tabTitles[activeTab]}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowScanner(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-200 bg-white text-slate-900 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ScanBarcode className="w-4 h-4 text-blue-600" />
              <span className="hidden sm:inline">สแกน Barcode / QR</span>
              <span className="sm:hidden">สแกน</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setPrefillBarcode(undefined);
                setShowProductModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              เพิ่มสินค้า
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* TAB 1: INVENTORY */}
          {activeTab === 'inventory' && (
            <>
              {/* 4 KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">รายการสินค้า (SKU)</p>
                  <p className="text-2xl font-bold font-mono-tabular text-slate-900 mt-1">
                    {metrics.totalSkus.toLocaleString('th-TH')}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {categories.length} หมวดหมู่สินค้า
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">จำนวนคงเหลือรวม</p>
                  <p className="text-2xl font-bold font-mono-tabular text-slate-900 mt-1">
                    {metrics.totalUnits.toLocaleString('th-TH')}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">อัปเดตล่าสุด Real-time</p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('alerts')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-slate-300 transition-colors cursor-pointer"
                >
                  <p className="text-xs text-slate-500">สินค้าใกล้หมด / หมดสต็อก</p>
                  <p
                    className={`text-2xl font-bold font-mono-tabular mt-1 ${
                      metrics.alertTotal > 0 ? 'text-amber-600' : 'text-emerald-700'
                    }`}
                  >
                    {metrics.alertTotal.toLocaleString('th-TH')}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    ใกล้หมด {metrics.lowCount} · หมดสต็อก {metrics.outCount}
                  </p>
                </button>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">มูลค่าขายรวมในคลัง</p>
                  <p className="text-2xl font-bold font-mono-tabular text-slate-900 mt-1">
                    ฿{metrics.totalValue.toLocaleString('th-TH', { maximumFractionDigits: 0 })}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">คำนวณจากราคาขายปัจจุบัน</p>
                </div>
              </div>

              {/* Low-stock Alert Banner */}
              {alertProducts.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-700 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-amber-950">
                        แจ้งเตือนสินค้าต้องสั่งซื้อเพิ่ม ({alertProducts.length} รายการ)
                      </p>
                      <p className="text-xs text-amber-800 mt-0.5">
                        {alertProducts
                          .slice(0, 3)
                          .map((p) => `${p.name} (เหลือ ${p.quantity} ${p.unit})`)
                          .join(' · ')}
                        {alertProducts.length > 3
                          ? ` และอีก ${alertProducts.length - 3} รายการ`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('alerts')}
                    className="px-3.5 py-2 bg-white border border-amber-300 rounded-lg text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    ดูรายการสั่งซื้อ
                  </button>
                </div>
              )}

              {/* Search & Filter Toolbar */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row gap-3 flex-1">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="ค้นหาชื่อสินค้า, SKU, บาร์โค้ด หรือโซน..."
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>

                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700"
                  >
                    <option value="all">ทุกหมวดหมู่</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: 'ทั้งหมด' },
                      { id: 'normal', label: 'ปกติ' },
                      { id: 'low', label: 'ใกล้หมด' },
                      { id: 'out', label: 'หมดสต็อก' },
                    ] as { id: StockFilter; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStockFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        stockFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Inventory Data Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {loadingData ? (
                  <div className="p-6 space-y-3">
                    {[1, 2, 3, 4].map((row) => (
                      <div key={row} className="h-11 bg-slate-100 rounded animate-pulse" />
                    ))}
                  </div>
                ) : products.length === 0 ? (
                  <div className="p-12 text-center">
                    <Boxes className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                    <h3 className="text-base font-semibold text-slate-900 mb-1">
                      ยังไม่มีรายการสินค้าในคลัง
                    </h3>
                    <p className="text-sm text-slate-500 mb-6">
                      เริ่มต้นด้วยการเพิ่มสินค้าใหม่ หรือโหลดข้อมูลสินค้าตัวอย่างเพื่อทดลองใช้งาน
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(null);
                          setPrefillBarcode(undefined);
                          setShowProductModal(true);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        เพิ่มสินค้าแรก
                      </button>
                      <button
                        type="button"
                        onClick={handleSeedDemo}
                        disabled={seeding}
                        className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 bg-white text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        {seeding ? 'กำลังเพิ่มข้อมูล...' : 'เพิ่มสินค้าตัวอย่าง (6 รายการ)'}
                      </button>
                    </div>
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    ไม่พบสินค้าที่ตรงกับเงื่อนไขการค้นหา
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                          <th className="py-3 px-4">SKU / บาร์โค้ด</th>
                          <th className="py-3 px-4">ชื่อสินค้าและหมวดหมู่</th>
                          <th className="py-3 px-4 text-right">คงเหลือ</th>
                          <th className="py-3 px-4 text-right">จุดสั่งซื้อ</th>
                          <th className="py-3 px-4">สถานะ</th>
                          <th className="py-3 px-4 text-right">ราคาขาย</th>
                          <th className="py-3 px-4 text-right">จัดการสต็อก</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredProducts.map((product) => {
                          const isOut = product.quantity === 0;
                          const isLow = !isOut && product.quantity <= product.minStock;
                          return (
                            <tr
                              key={product.id}
                              className="hover:bg-slate-50/80 transition-colors"
                            >
                              <td className="py-3 px-4 align-middle whitespace-nowrap">
                                <p className="font-mono-tabular text-xs font-semibold text-slate-900">
                                  {product.sku}
                                </p>
                                <p className="font-mono-tabular text-xs text-slate-500">
                                  {product.barcode}
                                </p>
                              </td>
                              <td className="py-3 px-4 align-middle min-w-[220px]">
                                <p className="font-medium text-slate-900">{product.name}</p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {product.category}
                                  {product.location ? ` · ${product.location}` : ''}
                                </p>
                              </td>
                              <td className="py-3 px-4 align-middle text-right whitespace-nowrap">
                                <span
                                  className={`font-mono-tabular font-semibold ${
                                    isOut
                                      ? 'text-red-600'
                                      : isLow
                                        ? 'text-amber-600'
                                        : 'text-slate-900'
                                  }`}
                                >
                                  {product.quantity.toLocaleString('th-TH')}
                                </span>{' '}
                                <span className="text-xs text-slate-500">{product.unit}</span>
                              </td>
                              <td className="py-3 px-4 align-middle text-right font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                                {product.minStock.toLocaleString('th-TH')} {product.unit}
                              </td>
                              <td className="py-3 px-4 align-middle whitespace-nowrap">
                                {isOut ? (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600">
                                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                                    หมดสต็อก
                                  </span>
                                ) : isLow ? (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    ใกล้หมด
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    ปกติ
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 align-middle text-right font-mono-tabular text-slate-900 whitespace-nowrap">
                                ฿{product.sellPrice.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-3 px-4 align-middle text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMovementTarget({ product, type: 'in' })
                                    }
                                    title="รับเข้าสินค้า"
                                    className="px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 border border-slate-200 rounded-md cursor-pointer inline-flex items-center gap-1"
                                  >
                                    <ArrowDownToLine className="w-3.5 h-3.5" />
                                    รับเข้า
                                  </button>
                                  <button
                                    type="button"
                                    disabled={product.quantity === 0}
                                    onClick={() =>
                                      setMovementTarget({ product, type: 'out' })
                                    }
                                    title="เบิกจ่ายสินค้า"
                                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-md disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                                  >
                                    <ArrowUpFromLine className="w-3.5 h-3.5" />
                                    เบิก
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMovementTarget({ product, type: 'adjust' })
                                    }
                                    title="ปรับยอดตรวจนับ"
                                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                                  >
                                    <SlidersHorizontal className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setQrProduct(product)}
                                    title="ดูรหัส QR"
                                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                                  >
                                    <QrCode className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingProduct(product);
                                      setShowProductModal(true);
                                    }}
                                    title="แก้ไขสินค้า"
                                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  {isAdminOrOwner && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteProduct(product)}
                                      title="ลบสินค้า"
                                      className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {/* TAB 2: REPLENISHMENT ALERTS */}
          {activeTab === 'alerts' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    รายการสินค้าใกล้หมดและต้องสั่งซื้อล่วงหน้า
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    แสดงสินค้าที่จำนวนคงเหลือต่ำกว่าหรือเท่ากับจุดสั่งซื้อขั้นต่ำ (Minimum Stock)
                  </p>
                </div>
                <span className="text-xs font-mono-tabular text-slate-600">
                  ทั้งหมด {alertProducts.length} รายการ
                </span>
              </div>

              {alertProducts.length === 0 ? (
                <div className="p-12 text-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
                  <h3 className="text-base font-semibold text-slate-900">
                    สินค้าทุกรายการอยู่ในเกณฑ์ปกติ
                  </h3>
                  <p className="text-sm text-slate-500 mt-1">
                    ยังไม่มีสินค้าที่ต่ำกว่าจุดสั่งซื้อขั้นต่ำในขณะนี้
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                        <th className="py-3 px-4">สินค้า</th>
                        <th className="py-3 px-4">สถานะ</th>
                        <th className="py-3 px-4 text-right">คงเหลือ</th>
                        <th className="py-3 px-4 text-right">จุดขั้นต่ำ</th>
                        <th className="py-3 px-4 text-right">แนะนำสั่งเพิ่ม</th>
                        <th className="py-3 px-4 text-right">ดำเนินการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {alertProducts.map((p) => {
                        const suggestedOrder = Math.max(p.minStock * 2 - p.quantity, p.minStock || 10);
                        return (
                          <tr key={p.id} className="hover:bg-slate-50">
                            <td className="py-3.5 px-4">
                              <p className="font-medium text-slate-900">{p.name}</p>
                              <p className="text-xs font-mono-tabular text-slate-500 mt-0.5">
                                {p.sku} · {p.category}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {p.quantity === 0 ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600">
                                  <XCircle className="w-3.5 h-3.5" />
                                  ขาดสต็อก
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  ใกล้หมด
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-red-600 whitespace-nowrap">
                              {p.quantity} {p.unit}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-600 whitespace-nowrap">
                              {p.minStock} {p.unit}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-blue-700 whitespace-nowrap">
                              +{suggestedOrder} {p.unit}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setMovementTarget({ product: p, type: 'in' })}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
                              >
                                <ArrowDownToLine className="w-3.5 h-3.5" />
                                รับสินค้าเข้า
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: MOVEMENT HISTORY */}
          {activeTab === 'movements' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    ประวัติการรับเข้าและเบิกจ่ายสินค้า
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    บันทึกอัตโนมัติทุกครั้งที่มีการปรับเปลี่ยนสต็อก (แก้ไขย้อนหลังไม่ได้เพื่อความโปร่งใส)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    {(
                      [
                        { id: 'all', label: 'ทั้งหมด' },
                        { id: 'in', label: 'รับเข้า' },
                        { id: 'out', label: 'เบิกจ่าย' },
                        { id: 'adjust', label: 'ปรับยอด' },
                      ] as { id: 'all' | MovementType; label: string }[]
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setMovementTypeFilter(t.id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                          movementTypeFilter === t.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={filteredMovements.length === 0}
                    onClick={handleExportMovementsCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    ดาวน์โหลด CSV
                  </button>
                </div>
              </div>

              {filteredMovements.length === 0 ? (
                <div className="p-12 text-center text-sm text-slate-500">
                  ยังไม่มีประวัติการเคลื่อนไหวสินค้า
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                        <th className="py-3 px-4">วันเวลา</th>
                        <th className="py-3 px-4">สินค้า</th>
                        <th className="py-3 px-4">รายการ</th>
                        <th className="py-3 px-4 text-right">จำนวน</th>
                        <th className="py-3 px-4 text-right">ก่อน → หลัง</th>
                        <th className="py-3 px-4">เหตุผล</th>
                        <th className="py-3 px-4">ผู้บันทึก</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredMovements.map((m) => (
                        <tr key={m.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                            {formatDateTime(m.createdAt)}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-slate-900">{m.productName}</p>
                            <p className="text-xs font-mono-tabular text-slate-500">{m.sku}</p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {m.type === 'in' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                                <ArrowDownToLine className="w-3.5 h-3.5" />
                                รับเข้า
                              </span>
                            ) : m.type === 'out' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
                                <ArrowUpFromLine className="w-3.5 h-3.5" />
                                เบิกจ่าย
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700">
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                ปรับยอด
                              </span>
                            )}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono-tabular font-semibold whitespace-nowrap ${
                              m.delta >= 0 ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {m.delta >= 0 ? `+${m.delta}` : m.delta}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                            {m.quantityBefore} → {m.quantityAfter}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">{m.reason}</td>
                          <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                            {m.performedByName}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: TEAM & STORE SETTINGS */}
          {activeTab === 'team' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
                    รหัสคลังสินค้าสำหรับแชร์ให้พนักงาน
                  </h2>
                  <p className="text-xs text-slate-500 mb-4">
                    ส่งรหัสนี้ให้พนักงานคนอื่นกรอกในหน้าเข้าร่วมคลัง เพื่อใช้งานฐานข้อมูลเดียวกันแบบ Real-time
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      readOnly
                      value={activeStoreId}
                      className="flex-1 min-w-0 px-3 py-2 text-xs font-mono-tabular bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
                    />
                    <button
                      type="button"
                      onClick={handleCopyStoreId}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                    >
                      {copiedId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedId ? 'คัดลอกแล้ว' : 'คัดลอก'}
                    </button>
                  </div>
                </div>

                {isAdminOrOwner && (
                  <form
                    onSubmit={handleSaveStoreMeta}
                    className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                  >
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      ข้อมูลร้านค้า / ระบบ
                    </h2>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        ชื่อระบบ / ชื่อร้านค้า
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={editStoreName}
                        onChange={(e) => setEditStoreName(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        รหัสนักศึกษา
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={editStudentCode}
                        onChange={(e) => setEditStudentCode(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingStoreMeta}
                      className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                    >
                      {savingStoreMeta ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง'}
                    </button>
                  </form>
                )}
              </div>

              <div className="lg:col-span-7 space-y-6">
                {isAdminOrOwner && pendingRequests.length > 0 && store && (
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200">
                      <h2 className="font-display text-base font-semibold text-slate-900">
                        คำขอเข้าร่วมคลังสินค้า ({pendingRequests.length})
                      </h2>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {pendingRequests.map((req) => (
                        <div
                          key={req.uid}
                          className="px-6 py-3.5 flex items-center justify-between gap-4"
                        >
                          <div>
                            <p className="text-sm font-medium text-slate-900">{req.displayName}</p>
                            <p className="text-xs font-mono-tabular text-slate-500">
                              UID: {req.uid.slice(0, 12)}...
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => approveJoinRequest(store, req.uid, req.displayName)}
                              className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-medium rounded-lg hover:bg-emerald-700 cursor-pointer"
                            >
                              อนุมัติ
                            </button>
                            <button
                              type="button"
                              onClick={() => rejectJoinRequest(store.id, req.uid)}
                              className="px-3 py-1.5 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
                            >
                              ปฏิเสธ
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200">
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      รายชื่อพนักงานในคลัง ({members.length})
                    </h2>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {members.map((m) => (
                      <div
                        key={m.uid}
                        className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-medium text-slate-900">
                            {m.displayName}
                            {m.uid === user.uid ? ' (คุณ)' : ''}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            บทบาท:{' '}
                            {m.role === 'owner'
                              ? 'เจ้าของคลัง'
                              : m.role === 'admin'
                                ? 'ผู้ดูแล'
                                : 'พนักงาน'}
                            {' · '}
                            สถานะ: {m.active ? 'ใช้งานปกติ' : 'ระงับสิทธิ์'}
                          </p>
                        </div>

                        {isAdminOrOwner && m.role !== 'owner' && store && (
                          <div className="flex items-center gap-2">
                            <select
                              value={m.role}
                              onChange={(e) =>
                                updateMemberRoleOrStatus(
                                  store,
                                  m.uid,
                                  m.displayName,
                                  e.target.value as MemberRole,
                                  m.active
                                )
                              }
                              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                            >
                              <option value="staff">พนักงาน</option>
                              <option value="admin">ผู้ดูแล</option>
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                updateMemberRoleOrStatus(
                                  store,
                                  m.uid,
                                  m.displayName,
                                  m.role,
                                  !m.active
                                )
                              }
                              className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              {m.active ? 'ระงับสิทธิ์' : 'เปิดสิทธิ์'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modals */}
      {showProductModal && (
        <ProductFormModal
          storeId={activeStoreId}
          user={user}
          product={editingProduct}
          initialBarcode={prefillBarcode}
          onClose={() => {
            setShowProductModal(false);
            setEditingProduct(null);
            setPrefillBarcode(undefined);
          }}
        />
      )}

      {movementTarget && (
        <StockMovementModal
          storeId={activeStoreId}
          user={user}
          product={movementTarget.product}
          initialType={movementTarget.type}
          onClose={() => setMovementTarget(null)}
        />
      )}

      {showScanner && (
        <ScannerModal
          products={products}
          user={user}
          onClose={() => setShowScanner(false)}
          onSelectAction={(product, type) => {
            setShowScanner(false);
            setMovementTarget({ product, type });
          }}
          onCreateWithBarcode={(barcode) => {
            setShowScanner(false);
            setEditingProduct(null);
            setPrefillBarcode(barcode);
            setShowProductModal(true);
          }}
        />
      )}

      {qrProduct && (
        <QrLabelModal product={qrProduct} onClose={() => setQrProduct(null)} />
      )}
    </div>
  );
}
