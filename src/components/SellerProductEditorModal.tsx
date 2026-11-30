import React, { useState } from 'react';
import { Plus, Save, Trash2, X } from 'lucide-react';
import { CATEGORY_TABS, STORE_PRODUCTS } from '../data/products';
import { CategoryId, LanguageCode, Product } from '../types/store';
import { ProductDraftInput } from '../utils/sellerManagement';

interface SellerProductEditorModalProps {
  open: boolean;
  editingProduct: Product | null;
  language: LanguageCode;
  saving: boolean;
  onClose: () => void;
  onSubmit: (draft: ProductDraftInput, existingId?: string) => Promise<void>;
}

const SAMPLE_IMAGES = Array.from(new Set(STORE_PRODUCTS.map((p) => p.image))).slice(0, 8);

export const SellerProductEditorModal: React.FC<SellerProductEditorModalProps> = ({
  open,
  editingProduct,
  language,
  saving,
  onClose,
  onSubmit,
}) => {
  const isEn = language === 'en';
  const [name, setName] = useState(editingProduct?.name || '');
  const [subtitle, setSubtitle] = useState(editingProduct?.subtitle || '');
  const [category, setCategory] = useState<Exclude<CategoryId, CategoryId.ALL>>(
    editingProduct?.category || CategoryId.ENHANCED_OUD
  );
  const [origin, setOrigin] = useState(editingProduct?.origin || 'إندونيسيا — منتقى بعناية');
  const [description, setDescription] = useState(editingProduct?.description || '');
  const [featuredTag, setFeaturedTag] = useState(editingProduct?.featuredTag || '');
  const [madeToOrder, setMadeToOrder] = useState(editingProduct?.madeToOrder || '');
  const [image, setImage] = useState(editingProduct?.image || SAMPLE_IMAGES[0] || '');
  const [notesText, setNotesText] = useState((editingProduct?.notes || ['ثبات عالي', 'تغليف فاخر']).join('، '));
  const [variants, setVariants] = useState<
    Array<{ id?: string; label: string; price: string; compareAtPrice: string; stock: string }>
  >(
    editingProduct?.variants.map((v) => ({
      id: v.id,
      label: v.label,
      price: String(v.price),
      compareAtPrice: v.compareAtPrice ? String(v.compareAtPrice) : '',
      stock: String(v.stock),
    })) || [{ label: 'أوقية (28 جرام)', price: '199', compareAtPrice: '', stock: '15' }]
  );
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const categoryChoices = CATEGORY_TABS.filter(
    (c): c is { id: Exclude<CategoryId, CategoryId.ALL>; label: string; labelEn: string } =>
      c.id !== CategoryId.ALL
  );

  const handleAddVariant = () => {
    setVariants((prev) => [...prev, { label: '', price: '99', compareAtPrice: '', stock: '10' }]);
  };

  const handleRemoveVariant = (idx: number) => {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedVariants = variants.map((v) => ({
      id: v.id,
      label: v.label.trim(),
      weightOrSize: v.label.trim(),
      price: Number(v.price),
      compareAtPrice: v.compareAtPrice.trim() ? Number(v.compareAtPrice) : undefined,
      stock: Number(v.stock),
    }));

    const notes = notesText
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await onSubmit(
        {
          name: name.trim(),
          subtitle: subtitle.trim(),
          category,
          origin: origin.trim(),
          description: description.trim(),
          featuredTag: featuredTag.trim() || undefined,
          madeToOrder: madeToOrder.trim() || undefined,
          image: image.trim(),
          notes,
          variants: parsedVariants,
        },
        editingProduct?.id
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ المنتج.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-editor-title"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E7E2D8] dark:border-[#342F2A] shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 bg-white dark:bg-[#26221E] border-b border-[#E7E2D8] dark:border-[#342F2A] flex items-center justify-between">
          <h3 id="product-editor-title" className="text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            {editingProduct
              ? isEn
                ? `Edit Product: ${editingProduct.name}`
                : `تعديل المنتج: ${editingProduct.name}`
              : isEn
              ? 'Add New Store Product'
              : 'إضافة منتج جديد للمتجر'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close product editor' : 'إغلاق محرر المنتج'}
            className="p-2 rounded-lg text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-200"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label htmlFor="prod-name" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Product Name *' : 'اسم المنتج *'}
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="عود كمبودي تايقر فاخر"
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div>
              <label htmlFor="prod-category" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Category' : 'القسم'}
              </label>
              <select
                id="prod-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Exclude<CategoryId, CategoryId.ALL>)}
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
              >
                {categoryChoices.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isEn ? c.labelEn : c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-origin" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Origin / Source' : 'المصدر / المنشأ'}
              </label>
              <input
                id="prod-origin"
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div>
              <label htmlFor="prod-subtitle" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Short Subtitle' : 'وصف مختصر'}
              </label>
              <input
                id="prod-subtitle"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="عود ملكي غني بالدهن الطبيعي"
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div>
              <label htmlFor="prod-tag" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Featured Label (Optional)' : 'وسم مميز (اختياري)'}
              </label>
              <input
                id="prod-tag"
                type="text"
                value={featuredTag}
                onChange={(e) => setFeaturedTag(e.target.value)}
                placeholder="الأكثر مبيعاً / إصدار جديد"
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prod-desc" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Full Description' : 'الوصف التفصيلي'}
              </label>
              <textarea
                id="prod-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="اكتب وصف المنتج ومزاياه العطرية..."
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div>
              <label htmlFor="prod-notes" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Fragrance Notes (comma separated)' : 'النوتات العطرية (افصلها بفاصلة)'}
              </label>
              <input
                id="prod-notes"
                type="text"
                value={notesText}
                onChange={(e) => setNotesText(e.target.value)}
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div>
              <label htmlFor="prod-made" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Made-to-Order Lead Time (Optional)' : 'ملاحظة التجهيز الخاص (اختياري)'}
              </label>
              <input
                id="prod-made"
                type="text"
                value={madeToOrder}
                onChange={(e) => setMadeToOrder(e.target.value)}
                placeholder="يُجهز تحت الطلب (2-3 أسابيع)"
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div className="sm:col-span-2 space-y-2">
              <label htmlFor="prod-image" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1]">
                {isEn ? 'Product Image Path or URL' : 'رابط أو مسار صورة المنتج'}
              </label>
              <input
                id="prod-image"
                type="text"
                dir="ltr"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                className="w-full text-right border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#141210] rounded-lg px-3 py-2 text-xs font-mono text-[#1C1917] dark:text-[#FAF8F5]"
              />
              <div className="flex items-center gap-2 overflow-x-auto py-1">
                {SAMPLE_IMAGES.map((imgSrc, i) => (
                  <button
                    key={imgSrc}
                    type="button"
                    onClick={() => setImage(imgSrc)}
                    aria-label={`اختيار صورة ${i + 1}`}
                    className={`w-11 h-11 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                      image === imgSrc
                        ? 'border-[#9A6B2F]'
                        : 'border-[#E7E2D8] dark:border-[#342F2A] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={imgSrc} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Variants Editor */}
          <div className="pt-3 border-t border-[#E7E2D8] dark:border-[#342F2A] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                {isEn ? 'Sizes, Pricing & Stock Variants' : 'الأحجام والأسعار والمخزون'}
              </span>
              <button
                type="button"
                onClick={handleAddVariant}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#9A6B2F] hover:border-[#9A6B2F] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isEn ? 'Add Variant' : 'إضافة خيار'}</span>
              </button>
            </div>

            <div className="space-y-2">
              {variants.map((v, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-end bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-3"
                >
                  <div className="col-span-12 sm:col-span-4">
                    <label className="block text-[11px] text-[#78716C] mb-1">
                      {isEn ? 'Size / Label' : 'الحجم / التسمية'}
                    </label>
                    <input
                      type="text"
                      required
                      value={v.label}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                        )
                      }
                      placeholder="أوقية (28 جم)"
                      className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-2.5 py-1.5 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-3">
                    <label className="block text-[11px] text-[#78716C] mb-1">
                      {isEn ? 'Price (SAR)' : 'السعر (ر.س)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      required
                      value={v.price}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, price: e.target.value } : item))
                        )
                      }
                      className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-2.5 py-1.5 text-xs tabular-nums text-[#1C1917] dark:text-[#FAF8F5]"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[11px] text-[#78716C] mb-1">
                      {isEn ? 'Compare' : 'قبل الخصم'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={v.compareAtPrice}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, compareAtPrice: e.target.value } : item
                          )
                        )
                      }
                      placeholder="-"
                      className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-2.5 py-1.5 text-xs tabular-nums text-[#1C1917] dark:text-[#FAF8F5]"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-2">
                    <label className="block text-[11px] text-[#78716C] mb-1">
                      {isEn ? 'Stock' : 'المخزون'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={v.stock}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, stock: e.target.value } : item))
                        )
                      }
                      className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-2.5 py-1.5 text-xs tabular-nums text-[#1C1917] dark:text-[#FAF8F5]"
                    />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      disabled={variants.length <= 1}
                      onClick={() => handleRemoveVariant(idx)}
                      aria-label={isEn ? 'Remove variant' : 'حذف الخيار'}
                      className="p-1.5 rounded-lg text-[#78716C] hover:text-red-600 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E7E2D8] dark:border-[#342F2A]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] cursor-pointer"
            >
              {isEn ? 'Cancel' : 'إلغاء'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#9A6B2F] text-white text-xs font-semibold hover:bg-[#825925] disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {saving
                  ? isEn
                    ? 'Saving...'
                    : 'جاري الحفظ...'
                  : editingProduct
                  ? isEn
                    ? 'Save Changes'
                    : 'حفظ التعديلات'
                  : isEn
                  ? 'Create Product'
                  : 'إضافة المنتج للمتجر'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
