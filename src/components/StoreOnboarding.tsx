import { useState } from 'react';
import { User, signOut } from 'firebase/auth';
import { Building2, LogOut, Plus, UserPlus, CheckCircle2 } from 'lucide-react';
import { auth } from '../lib/firebase';
import { createStoreWorkspace, requestJoinStore } from '../lib/storeService';

interface Props {
  user: User;
  onStoreCreated: (storeId: string) => void;
}

export function StoreOnboarding({ user, onStoreCreated }: Props) {
  const [storeName, setStoreName] = useState('รหัสนักศึกษา_test');
  const [studentCode, setStudentCode] = useState('');
  const [includeDemo, setIncludeDemo] = useState(true);
  const [creating, setCreating] = useState(false);

  const [joinStoreId, setJoinStoreId] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinSuccess, setJoinSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const id = await createStoreWorkspace(user, storeName, studentCode, includeDemo);
      onStoreCreated(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถสร้างคลังสินค้าได้');
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinStoreId.trim()) return;
    setJoining(true);
    setError(null);
    setJoinSuccess(null);
    try {
      await requestJoinStore(joinStoreId.trim(), user);
      setJoinSuccess('ส่งคำขอเข้าร่วมคลังสินค้าเรียบร้อยแล้ว รอผู้ดูแลคลังอนุมัติสิทธิ์');
      setJoinStoreId('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'ไม่พบรหัสคลังสินค้านี้หรือเกิดข้อผิดพลาดในการส่งคำขอ'
      );
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            รหัสนักศึกษา_test
          </span>
          <div className="flex items-center gap-4 shrink-0">
            <span className="text-xs text-slate-600 hidden sm:inline">
              {user.displayName || user.email}
            </span>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              ออกจากระบบ
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10">
        <div className="mb-8">
          <h1 className="font-display text-2xl font-bold text-slate-900 mb-2">
            เริ่มต้นใช้งานคลังสินค้า
          </h1>
          <p className="text-sm text-slate-600">
            สร้างคลังสินค้าใหม่สำหรับร้านค้าของคุณ หรือกรอกรหัสคลังเพื่อเข้าร่วมทำงานร่วมกับทีม
          </p>
        </div>

        {error && (
          <div className="mb-6 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          <form
            onSubmit={handleCreate}
            className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center gap-2.5 mb-4">
                <Building2 className="w-5 h-5 text-blue-600" />
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  สร้างคลังสินค้าใหม่
                </h2>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ชื่อร้านค้า / ระบบ
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="เช่น 66012345_test"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    รหัสนักศึกษา / สาขา (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value)}
                    placeholder="เช่น 66012345"
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeDemo}
                    onChange={(e) => setIncludeDemo(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span className="text-xs text-slate-600 leading-relaxed">
                    เพิ่มสินค้าตัวอย่าง 6 รายการ (มีรายการปกติ, ใกล้หมด และหมดสต็อก เพื่อทดสอบแจ้งเตือนและสแกนบาร์โค้ดทันที)
                  </span>
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {creating ? 'กำลังสร้างคลังสินค้า...' : 'สร้างคลังสินค้าและเริ่มต้นใช้งาน'}
            </button>
          </form>

          <form
            onSubmit={handleJoin}
            className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center gap-2.5 mb-4">
                <UserPlus className="w-5 h-5 text-slate-700" />
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  เข้าร่วมคลังสินค้าของทีม
                </h2>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                หากร้านค้าของคุณเปิดใช้งานคลังสินค้าแล้ว ขอรับรหัสคลัง (Store ID) จากผู้ดูแลร้านเพื่อส่งคำขอเข้าใช้งานร่วมกันแบบ Real-time
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  รหัสคลังสินค้า (Store ID)
                </label>
                <input
                  type="text"
                  required
                  value={joinStoreId}
                  onChange={(e) => setJoinStoreId(e.target.value)}
                  placeholder="เช่น store_1760000000000_ab12cd"
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              {joinSuccess && (
                <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{joinSuccess}</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={joining || !joinStoreId.trim()}
              className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-slate-200 bg-white text-slate-900 text-sm font-medium rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {joining ? 'กำลังส่งคำขอ...' : 'ส่งคำขอเข้าร่วมคลังสินค้า'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
