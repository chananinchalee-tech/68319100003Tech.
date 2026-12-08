import { useState } from 'react';
import { User } from 'firebase/auth';
import { X, RefreshCw } from 'lucide-react';
import { Product, ProductFormInput } from '../types/inventory';
import { createProduct, updateProductDetails } from '../lib/storeService';

interface Props {
  storeId: string;
  user: User;
  product?: Product | null;
  initialBarcode?: string;
  onClose: () => void;
}

const CATEGORIES = [
  'เครื่องดื่ม',
  'ขนมขบเคี้ยว',
  'อาหารแห้ง',
  'นมและผลิตภัณฑ์',
  'ของใช้ส่วนตัว',
  'ของใช้ในบ้าน',
  'เครื่องเขียน',
  'ทั่วไป',
];

export function ProductFormModal({
  storeId,
  user,
  product,
  initialBarcode,
  onClose,
}: Props) {
  const isEdit = Boolean(product);
  const [form, setForm] = useState<ProductFormInput>({
    sku: product?.sku || '',
    barcode: product?.barcode || initialBarcode || '',
    name: product?.name || '',
    category: product?.category || 'ทั่วไป',
    unit: product?.unit || 'ชิ้น',
    quantity: product?.quantity ?? 0,
    minStock: product?.minStock ?? 5,
    costPrice: product?.costPrice ?? 0,
    sellPrice: product?.sellPrice ?? 0,
    location: product?.location || '',
    notes: product?.notes || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateBarcode = () => {
    const base = '885' + Math.floor(1000000000 + Math.random() * 8999999999).toString();
    setForm((prev) => ({
      ...prev,
      barcode: base.slice(0, 13),
      sku: prev.sku || `SKU-${base.slice(-5)}`,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.sku.trim() || !form.barcode.trim()) {
      setError('กรุณากรอก SKU, บาร์โค้ด และชื่อสินค้าให้ครบถ้วน');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (isEdit && product) {
        await updateProductDetails(storeId, user, product, form);
      } else {
        await createProduct(storeId, user, form);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกสินค้าได้');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {isEdit ? 'แก้ไขข้อมูลสินค้า' : 'เพิ่มสินค้าใหม่เข้าคลัง'}
          </h2>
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
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                รหัสสินค้า (SKU)
              </label>
              <input
                type="text"
                required
                maxLength={64}
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="เช่น BEV-001"
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                รหัส Barcode / QR Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  maxLength={128}
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                  placeholder="8851234560011"
                  className="flex-1 min-w-0 px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={generateBarcode}
                  title="สุ่มรหัสบาร์โค้ด"
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  สุ่มรหัส
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ชื่อสินค้า
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="เช่น น้ำดื่มแร่ธรรมชาติ 600 มล. (แพ็ค 12)"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                หมวดหมู่
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                หน่วยนับ
              </label>
              <input
                type="text"
                required
                maxLength={30}
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                placeholder="ชิ้น / แพ็ค / ลัง"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ตำแหน่งจัดเก็บ
              </label>
              <input
                type="text"
                maxLength={80}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="เช่น โซน A1"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {!isEdit && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  จำนวนเริ่มต้น
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000000}
                  required
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                แจ้งเตือนขั้นต่ำ
              </label>
              <input
                type="number"
                min={0}
                max={10000000}
                required
                value={form.minStock}
                onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ราคาทุน (บาท)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={form.costPrice}
                onChange={(e) => setForm({ ...form, costPrice: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ราคาขาย (บาท)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={form.sellPrice}
                onChange={(e) => setForm({ ...form, sellPrice: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              หมายเหตุเพิ่มเติม (ไม่บังคับ)
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="รายละเอียดซัพพลายเออร์ หรือวันหมดอายุ"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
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
              disabled={saving}
              className="px-5 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'กำลังบันทึก...' : isEdit ? 'บันทึกการแก้ไข' : 'เพิ่มสินค้า'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
