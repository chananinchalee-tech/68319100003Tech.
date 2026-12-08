import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { User } from 'firebase/auth';
import {
  Camera,
  CameraOff,
  Search,
  X,
  ArrowDownToLine,
  ArrowUpFromLine,
  Plus,
  AlertTriangle,
} from 'lucide-react';
import { MovementType, Product } from '../types/inventory';

interface Props {
  products: Product[];
  user: User;
  onClose: () => void;
  onSelectAction: (product: Product, type: MovementType) => void;
  onCreateWithBarcode: (barcode: string) => void;
}

export function ScannerModal({
  products,
  onClose,
  onSelectAction,
  onCreateWithBarcode,
}: Props) {
  const [codeInput, setCodeInput] = useState('');
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const readerId = 'barcode-qr-reader';

  const matchedProduct = scannedCode
    ? products.find(
        (p) =>
          p.barcode.toLowerCase() === scannedCode.toLowerCase() ||
          p.sku.toLowerCase() === scannedCode.toLowerCase()
      ) || null
    : null;

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const html5Qr = new Html5Qrcode(readerId);
      scannerRef.current = html5Qr;
      setCameraActive(true);
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 160 } },
        (decodedText) => {
          setScannedCode(decodedText.trim());
          setCodeInput(decodedText.trim());
          void stopCamera();
        },
        () => {
          // frame decode miss is normal
        }
      );
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? 'ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตสิทธิ์กล้องหรือใช้ช่องกรอก/เครื่องยิงบาร์โค้ดด้านล่าง'
          : 'ไม่สามารถเปิดกล้องได้'
      );
    }
  };

  const handleManualLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setScannedCode(codeInput.trim());
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              สแกน Barcode / QR Code ค้นหาสินค้า
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              รองรับกล้องมือถือ เว็บแคม และเครื่องยิงบาร์โค้ด USB
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void stopCamera();
              onClose();
            }}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-950">
            <div
              id={readerId}
              className={cameraActive ? 'w-full min-h-[240px]' : 'hidden'}
            />
            {!cameraActive && (
              <div className="p-8 text-center text-slate-300">
                <Camera className="w-8 h-8 mx-auto mb-3 text-slate-400" />
                <p className="text-sm font-medium text-white mb-1">
                  สแกนผ่านกล้องอุปกรณ์
                </p>
                <p className="text-xs text-slate-400 mb-4">
                  รองรับ EAN-13, Code-128, UPC และ QR Code
                </p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-white text-slate-900 text-xs font-semibold rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  เปิดกล้องสแกน
                </button>
              </div>
            )}
            {cameraActive && (
              <div className="p-3 bg-slate-900 flex justify-end">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 text-white text-xs rounded-lg hover:bg-slate-700 cursor-pointer"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  ปิดกล้อง
                </button>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
              {cameraError}
            </div>
          )}

          <form onSubmit={handleManualLookup} className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              ยิงบาร์โค้ดด้วยเครื่องสแกน หรือกรอกรหัสสินค้า / Barcode
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="สแกนหรือพิมพ์รหัสบาร์โค้ด แล้วกด Enter"
                  className="w-full pl-9 pr-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                ค้นหา
              </button>
            </div>
          </form>

          {products.length > 0 && (
            <div>
              <p className="text-xs text-slate-500 mb-2">
                ทดสอบคลิกรหัสบาร์โค้ดที่มีในคลัง:
              </p>
              <div className="flex flex-wrap gap-2">
                {products.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setCodeInput(p.barcode);
                      setScannedCode(p.barcode);
                    }}
                    className="px-2.5 py-1 border border-slate-200 rounded-md text-xs font-mono-tabular text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {p.barcode}
                  </button>
                ))}
              </div>
            </div>
          )}

          {scannedCode && matchedProduct && (
            <div className="p-4 border border-slate-200 rounded-xl bg-slate-50 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-mono-tabular text-slate-500">
                    {matchedProduct.sku} · {matchedProduct.barcode}
                  </p>
                  <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                    {matchedProduct.name}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    หมวดหมู่: {matchedProduct.category}
                    {matchedProduct.location ? ` · ตำแหน่ง: ${matchedProduct.location}` : ''}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-slate-500">คงเหลือล่าสุด</p>
                  <p
                    className={`text-2xl font-bold font-mono-tabular ${
                      matchedProduct.quantity === 0
                        ? 'text-red-600'
                        : matchedProduct.quantity <= matchedProduct.minStock
                          ? 'text-amber-600'
                          : 'text-emerald-700'
                    }`}
                  >
                    {matchedProduct.quantity}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      {matchedProduct.unit}
                    </span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    void stopCamera();
                    onSelectAction(matchedProduct, 'in');
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-700 cursor-pointer"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                  รับเข้าสินค้า
                </button>
                <button
                  type="button"
                  disabled={matchedProduct.quantity === 0}
                  onClick={() => {
                    void stopCamera();
                    onSelectAction(matchedProduct, 'out');
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowUpFromLine className="w-4 h-4" />
                  เบิกจ่ายสินค้า
                </button>
              </div>
            </div>
          )}

          {scannedCode && !matchedProduct && (
            <div className="p-4 border border-amber-200 rounded-xl bg-amber-50 flex items-center justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-amber-900">
                    ไม่พบสินค้ารหัส {scannedCode}
                  </p>
                  <p className="text-xs text-amber-800 mt-0.5">
                    ต้องการเพิ่มเป็นสินค้าใหม่ในคลังหรือไม่?
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void stopCamera();
                  onCreateWithBarcode(scannedCode);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                เพิ่มสินค้านี้
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
