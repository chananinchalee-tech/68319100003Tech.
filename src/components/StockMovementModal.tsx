import { useState } from 'react';
import { User } from 'firebase/auth';
import { X, ArrowDownToLine, ArrowUpFromLine, SlidersHorizontal } from 'lucide-react';
import { MovementType, Product } from '../types/inventory';
import { recordStockMovement } from '../lib/storeService';

interface Props {
  storeId: string;
  user: User;
  product: Product;
  initialType?: MovementType;
  onClose: () => void;
}

const PRESET_REASONS: Record<MovementType, string[]> = {
  in: ['รับเข้าจากซัพพลายเออร์', 'เติมสต็อกหน้าร้าน', 'รับคืนสินค้า'],
  out: ['เบิกไปขายหน้าร้าน', 'จัดส่งคำสั่งซื้อ', 'สินค้าชำรุด / ตัดสต็อก'],
  adjust: ['ตรวจนับสต็อกประจำวัน', 'ปรับปรุงยอดคงเหลือจริง'],
};

export function StockMovementModal({
  storeId,
  user,
  product,
  initialType = 'in',
  onClose,
}: Props) {
  const [type, setType] = useState<MovementType>(initialType);
  const [amount, setAmount] = useState<number>(initialType === 'adjust' ? product.quantity : 1);
  const [reason, setReason] = useState<string>(PRESET_REASONS[initialType][0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewAfter =
    type === 'in'
      ? product.quantity + Math.max(0, Math.round(amount || 0))
      : type === 'out'
        ? product.quantity - Math.max(0, Math.round(amount || 0))
        : Math.max(0, Math.round(amount || 0));

  const isInvalid =
    (type === 'out' && previewAfter < 0) ||
    ((type === 'in' || type === 'out') && (!amount || amount <= 0));

  const handleTypeChange = (nextType: MovementType) => {
    setType(nextType);
    setAmount(nextType === 'adjust' ? product.quantity : 1);
    setReason(PRESET_REASONS[nextType][0]);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isInvalid) {
      setError('กรุณาระบุจำนวนที่ถูกต้อง และไม่เกินยอดคงเหลือเมื่อเบิกจ่าย');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await recordStockMovement(storeId, user, product, type, amount, reason);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกการเคลื่อนไหวสต็อกได้');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              บันทึกความเคลื่อนไหวสต็อก
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {product.sku} · {product.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => handleTypeChange('in')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                type === 'in'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              รับเข้า (+)
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('out')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                type === 'out'
                  ? 'bg-white text-red-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowUpFromLine className="w-3.5 h-3.5" />
              เบิกจ่าย (-)
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('adjust')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                type === 'adjust'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              ปรับยอดจริง
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div>
              <p className="text-xs text-slate-500">คงเหลือปัจจุบัน</p>
              <p className="text-xl font-bold font-mono-tabular text-slate-900 mt-0.5">
                {product.quantity}{' '}
                <span className="text-xs font-normal text-slate-500">{product.unit}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">ยอดหลังทำรายการ</p>
              <p
                className={`text-xl font-bold font-mono-tabular mt-0.5 ${
                  previewAfter < 0
                    ? 'text-red-600'
                    : previewAfter <= product.minStock
                      ? 'text-amber-600'
                      : 'text-emerald-700'
                }`}
              >
                {previewAfter}{' '}
                <span className="text-xs font-normal text-slate-500">{product.unit}</span>
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              {type === 'adjust'
                ? `จำนวนที่ตรวจนับได้จริง (${product.unit})`
                : `จำนวนที่${type === 'in' ? 'รับเข้า' : 'เบิกจ่าย'} (${product.unit})`}
            </label>
            <input
              type="number"
              min={type === 'adjust' ? 0 : 1}
              max={10000000}
              required
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full px-3 py-2.5 text-base font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              เหตุผล / หมายเหตุอ้างอิง
            </label>
            <input
              type="text"
              required
              maxLength={250}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            <div className="flex flex-wrap gap-2 mt-2">
              {PRESET_REASONS[type].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason(preset)}
                  className="text-xs text-slate-600 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving || isInvalid}
              className="px-5 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'กำลังบันทึก...' : 'ยืนยันอัปเดตสต็อก'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
