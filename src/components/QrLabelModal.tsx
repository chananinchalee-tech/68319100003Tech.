import { QRCodeSVG } from 'qrcode.react';
import { Printer, X } from 'lucide-react';
import { Product } from '../types/inventory';

interface Props {
  product: Product;
  onClose: () => void;
}

export function QrLabelModal({ product, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">
            ป้ายรหัส QR / บาร์โค้ดสินค้า
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="ปิด"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center text-center">
          <div className="p-4 border border-slate-200 rounded-xl bg-white mb-4">
            <QRCodeSVG value={product.barcode} size={168} level="M" />
          </div>
          <p className="text-sm font-semibold text-slate-900">{product.name}</p>
          <p className="text-xs font-mono-tabular text-slate-600 mt-1">
            Barcode: {product.barcode}
          </p>
          <p className="text-xs font-mono-tabular text-slate-500 mt-0.5">
            SKU: {product.sku} · ฿{product.sellPrice.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
          </p>

          <div className="mt-6 w-full flex gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              พิมพ์ป้ายสินค้า
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
