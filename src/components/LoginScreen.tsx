import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, Boxes, QrCode, BellRing, RefreshCw } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

export function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบได้';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            รหัสนักศึกษา_test
          </span>
          <span className="text-xs text-slate-500 whitespace-nowrap">
            Inventory Management System
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-blue-600 mb-3">
                ระบบจัดการสต็อกและคลังสินค้าร้านค้าปลีก
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-4 [text-wrap:balance]">
                ควบคุมสต็อกสินค้าแม่นยำ อัปเดตพร้อมกันทุกจุดแบบ Real-time
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed mb-8">
                แทนที่การจดสมุดและไฟล์ตารางเดิมด้วยฐานข้อมูลกลาง Firestore ตรวจสอบยอดคงเหลือจริง
                บันทึกประวัติรับเข้า-เบิกจ่าย สแกน Barcode/QR Code และแจ้งเตือนสินค้าใกล้หมดล่วงหน้า
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-slate-200">
              <div className="flex items-start gap-3">
                <RefreshCw className="w-4 h-4 text-slate-700 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Real-time Sync</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    พนักงานทุกคนเห็นยอดคงเหลือล่าสุดทันที
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <QrCode className="w-4 h-4 text-slate-700 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Barcode &amp; QR Scan</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    สแกนผ่านกล้องหรือเครื่องยิงบาร์โค้ด
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <BellRing className="w-4 h-4 text-slate-700 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Low-Stock Alert</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    แจ้งเตือนเมื่อสินค้าถึงจุดสั่งซื้อขั้นต่ำ
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Boxes className="w-4 h-4 text-slate-700 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Audit Trail</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ตรวจสอบย้อนหลังทุกการรับเข้าและเบิกจ่าย
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-center">
            <h2 className="font-display text-xl font-semibold text-slate-900 mb-2">
              เข้าสู่ระบบพนักงาน
            </h2>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              ลงชื่อเข้าใช้ด้วยบัญชี Google เพื่อเข้าถึงคลังสินค้าหรือสร้างคลังสินค้าใหม่ของคุณ
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{loading ? 'กำลังเชื่อมต่อ...' : 'เข้าสู่ระบบด้วย Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="text-xs text-slate-500 mt-6 leading-relaxed">
              ข้อมูลทุกการเคลื่อนไหวสินค้าถูกบันทึกพร้อมชื่อผู้ทำรายการและเวลาจริงจากเซิร์ฟเวอร์
            </p>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between text-xs text-slate-500">
          <span>รหัสนักศึกษา_test · ระบบจัดการสต็อกและคลังสินค้า</span>
          <span>Powered by Firebase Firestore</span>
        </div>
      </footer>
    </div>
  );
}
