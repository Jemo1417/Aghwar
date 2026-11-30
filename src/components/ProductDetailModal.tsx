import React, { useEffect, useState } from 'react';
import { Bell, Check, MessageSquare, Minus, Plus, Share2, ShoppingBag, ShieldCheck, Star, X } from 'lucide-react';
import { CloudAccountUser, LanguageCode, Order, Product } from '../types/store';
import { formatSAR } from '../utils/commerce';

interface ProductDetailModalProps {
  product: Product | null;
  language: LanguageCode;
  orders: Order[];
  authUser: CloudAccountUser | null;
  onClose: () => void;
  onAddToCart: (product: Product, variantId: string, quantity: number) => void;
  onSubscribeRestock: (product: Product, variantId: string) => void;
  onShareProduct: (product: Product) => void;
  onAddReview: (productId: string, review: { rating: number; comment: string }) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  language,
  orders,
  authUser,
  onClose,
  onAddToCart,
  onSubscribeRestock,
  onShareProduct,
  onAddReview,
}) => {
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [alertSubscribed, setAlertSubscribed] = useState(false);

  const [activeSection, setActiveSection] = useState<'details' | 'reviews'>('details');
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  useEffect(() => {
    if (product) {
      setSelectedVariantId(product.variants[0]?.id || '');
      setQuantity(1);
      setAlertSubscribed(false);
      setActiveSection('details');
      setNewRating(5);
      setNewComment('');
      setReviewSubmitted(false);
    }
  }, [product]);

  if (!product) return null;

  const isEn = language === 'en';
  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const isOutOfStock = selectedVariant.stock <= 0;

  const hasPurchased = orders.some(
    (o) =>
      (authUser?.email && o.customerEmail && o.customerEmail.toLowerCase() === authUser.email.toLowerCase()) ||
      o.customer.fullName === (authUser?.displayName || '')
  );

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    onAddReview(product.id, { rating: newRating, comment: newComment.trim() });
    setNewComment('');
    setReviewSubmitted(true);
    setTimeout(() => setReviewSubmitted(false), 3000);
  };

  const reviewsList = product.reviews || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div className="w-full max-w-4xl rounded-2xl bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E7E2D8] dark:border-[#342F2A] overflow-hidden shadow-2xl my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#26221E]">
          <div className="flex items-center gap-2 text-xs text-[#78716C] dark:text-[#A8A29E]">
            <span>{product.categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{product.origin}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onShareProduct(product)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-[#9A6B2F]" />
              <span>{isEn ? 'Share' : 'مشاركة'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق تفاصيل المنتج"
              className="p-2 rounded-lg text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-0">
          {/* Product Visual */}
          <div className="md:col-span-5 bg-[#F2EFE9] dark:bg-[#26221E] flex items-center justify-center">
            <img
              src={product.image}
              alt={product.imageAlt}
              referrerPolicy="no-referrer"
              className="w-full h-72 md:h-full object-cover"
            />
          </div>

          {/* Contiguous Purchase & Reviews Module */}
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between bg-white dark:bg-[#1E1B18]">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#9A6B2F] dark:text-[#C99449]">
                    {product.featuredTag || (isEn ? 'Guaranteed Purity' : 'أصالة مضمونة')}
                  </span>
                  {product.sku && (
                    <span className="text-[11px] font-mono text-[#78716C] dark:text-[#A8A29E] uppercase">
                      #{product.sku}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('reviews')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5] hover:text-[#9A6B2F] tabular-nums cursor-pointer"
                >
                  <Star className="w-3.5 h-3.5 fill-[#C99449] text-[#C99449]" />
                  <span>
                    {product.rating} ({product.reviewCount} {isEn ? 'reviews' : 'تقييم'})
                  </span>
                </button>
              </div>

              <h2
                id="pdp-title"
                className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-[#FAF8F5]"
              >
                {product.name}
              </h2>

              {/* Average Rating Subtitle Display */}
              <div className="flex items-center gap-2 mt-1.5 mb-3">
                <div className="flex items-center text-[#C99449]">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-4 h-4 ${
                        s <= Math.round(product.rating) ? 'fill-[#C99449]' : 'text-[#D6D3D1]'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                  {product.rating} / 5.0
                </span>
                <span className="text-xs text-[#78716C] dark:text-[#A8A29E]">
                  ({product.reviewCount} {isEn ? 'customer reviews' : 'تقييم معتمد'})
                </span>
              </div>

              {/* Tabs Switcher: Details vs Reviews */}
              <div role="tablist" className="flex items-center gap-1 bg-[#F2EFE9] dark:bg-[#26221E] p-1 rounded-xl mb-4 w-fit">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSection === 'details'}
                  onClick={() => setActiveSection('details')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    activeSection === 'details'
                      ? 'bg-white dark:bg-[#1E1B18] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                      : 'text-[#57534E] dark:text-[#A8A29E]'
                  }`}
                >
                  {isEn ? 'Product Details' : 'تفاصيل المنتج'}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeSection === 'reviews'}
                  onClick={() => setActiveSection('reviews')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    activeSection === 'reviews'
                      ? 'bg-white dark:bg-[#1E1B18] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                      : 'text-[#57534E] dark:text-[#A8A29E]'
                  }`}
                >
                  {isEn ? `Reviews (${reviewsList.length})` : `التقييمات والآراء (${reviewsList.length})`}
                </button>
              </div>

              {activeSection === 'details' ? (
                <>
                  {product.madeToOrder && (
                    <p className="mt-2 inline-block text-xs font-semibold text-[#9A6B2F] dark:text-[#C99449] bg-[#FAF8F5] dark:bg-[#26221E] border border-[#9A6B2F]/30 rounded-lg px-3 py-1.5">
                      {product.madeToOrder}
                    </p>
                  )}
                  <p className="text-sm text-[#57534E] dark:text-[#D6D3D1] mt-2 leading-relaxed">
                    {product.description}
                  </p>

                  {/* Scent Notes */}
                  <div className="mt-4 pt-4 border-t border-[#F2EFE9] dark:border-[#342F2A] text-xs text-[#57534E] dark:text-[#D6D3D1] flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                      {isEn ? 'Fragrance Notes:' : 'النوتات العطرية:'}
                    </span>
                    {product.notes.map((note, idx) => (
                      <React.Fragment key={note}>
                        <span>{note}</span>
                        {idx < product.notes.length - 1 && <span aria-hidden="true">·</span>}
                      </React.Fragment>
                    ))}
                  </div>

                  {/* Variant Selector */}
                  <div className="mt-5">
                    <p className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] mb-2">
                      {isEn ? 'Select Size / Weight:' : 'اختر الحجم / الوزن:'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {product.variants.map((variant) => {
                        const active = variant.id === selectedVariant.id;
                        return (
                          <button
                            key={variant.id}
                            type="button"
                            onClick={() => setSelectedVariantId(variant.id)}
                            className={`text-start px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                              active
                                ? 'border-[#9A6B2F] bg-[#FAF8F5] dark:bg-[#26221E] text-[#1C1917] dark:text-[#FAF8F5]'
                                : 'border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#141210] text-[#57534E] dark:text-[#D6D3D1] hover:border-[#A8A29E]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold">{variant.label}</span>
                              <span className="text-xs font-bold tabular-nums text-[#1C1917] dark:text-[#FAF8F5]">
                                {formatSAR(variant.price)}
                              </span>
                            </div>
                            <span className="text-[11px] text-[#78716C] dark:text-[#A8A29E] block mt-0.5">
                              {variant.stock > 0
                                ? isEn
                                  ? `In stock (${variant.stock})`
                                  : `متوفر (${variant.stock})`
                                : isEn
                                ? 'Out of stock'
                                : 'نفدت الكمية مؤقتاً'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                /* Reviews & Star Rating Section */
                <div className="space-y-4 max-h-64 overflow-y-auto pr-1">
                  {/* Add Review Form */}
                  <div className="bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4">
                    <h3 className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] mb-2">
                      {isEn ? 'Write a Customer Review' : 'أضف تقييمك ورأيك في المنتج'}
                    </h3>
                    {reviewSubmitted && (
                      <p className="text-xs text-emerald-600 dark:text-emerald-400 mb-2 font-medium">
                        {isEn ? 'Thank you! Your review has been added.' : 'شكراً لك! تم إضافة تقييمك بنجاح.'}
                      </p>
                    )}
                    <form onSubmit={handleReviewSubmit} className="space-y-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[#57534E] dark:text-[#D6D3D1]">
                          {isEn ? 'Rating:' : 'التقييم بالنجوم:'}
                        </span>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setNewRating(star)}
                              className="p-0.5 cursor-pointer"
                            >
                              <Star
                                className={`w-4 h-4 ${
                                  star <= newRating ? 'fill-[#C99449] text-[#C99449]' : 'text-[#D6D3D1]'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder={
                          isEn
                            ? 'Share your experience with fragrance, sillage and quality...'
                            : 'اكتب انطباعك عن الرائحة، الثبات، وجودة العود...'
                        }
                        className="w-full bg-white dark:bg-[#1E1B18] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
                        required
                      />

                      <div className="flex items-center justify-between">
                        {hasPurchased ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            {isEn ? 'Verified Purchase' : 'عملية شراء مؤكدة'}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#78716C]">
                            {isEn ? 'Customer Review' : 'تقييم عميل'}
                          </span>
                        )}
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 bg-[#9A6B2F] text-white px-4 py-1.5 rounded-lg text-xs font-semibold hover:bg-[#825925] transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Submit Review' : 'إرسال التقييم'}</span>
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Reviews List */}
                  <div className="space-y-2.5">
                    {reviewsList.length === 0 ? (
                      <p className="text-xs text-[#78716C] dark:text-[#A8A29E] text-center py-4">
                        {isEn ? 'No reviews yet. Be the first to review!' : 'لا توجد تقييمات بعد. كن أول من يقيّم هذا المنتج!'}
                      </p>
                    ) : (
                      reviewsList.map((rev) => (
                        <div
                          key={rev.id}
                          className="bg-white dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                                {rev.userName}
                              </span>
                              {rev.verifiedPurchase && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded">
                                  <ShieldCheck className="w-3 h-3" />
                                  {isEn ? 'Verified' : 'مشري موثق'}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center text-[#C99449]">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-3 h-3 ${
                                    s <= rev.rating ? 'fill-[#C99449]' : 'text-[#D6D3D1]'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                          <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] leading-relaxed">
                            {rev.comment}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Price, Stepper & CTA */}
            <div className="mt-6 pt-4 border-t border-[#E7E2D8] dark:border-[#342F2A]">
              <div className="flex items-baseline justify-between gap-4 mb-3">
                <div>
                  <span className="text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                    {formatSAR(selectedVariant.price * quantity)}
                  </span>
                  {selectedVariant.compareAtPrice && (
                    <span className="text-sm text-[#A8A29E] line-through mx-2 tabular-nums">
                      {formatSAR(selectedVariant.compareAtPrice * quantity)}
                    </span>
                  )}
                  <span className="block text-[11px] text-[#78716C] dark:text-[#A8A29E] mt-0.5">
                    {isEn ? '15% Saudi VAT included' : 'شامل ضريبة القيمة المضافة 15%'}
                  </span>
                </div>

                {!isOutOfStock && (
                  <div className="inline-flex items-center border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg bg-[#FAF8F5] dark:bg-[#141210]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="إنقاص الكمية"
                      className="p-2 text-[#1C1917] dark:text-[#FAF8F5] hover:bg-[#E7E2D8]/50 dark:hover:bg-[#342F2A] rounded-r-lg cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-sm font-semibold tabular-nums">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(selectedVariant.stock, q + 1))}
                      aria-label="زيادة الكمية"
                      className="p-2 text-[#1C1917] dark:text-[#FAF8F5] hover:bg-[#E7E2D8]/50 dark:hover:bg-[#342F2A] rounded-l-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                {!isOutOfStock ? (
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(product, selectedVariant.id, quantity);
                      onClose();
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 bg-[#9A6B2F] text-white py-2.5 px-4 rounded-xl text-sm font-semibold hover:bg-[#825925] transition-colors cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{isEn ? 'Add to Bag' : 'أضف إلى السلة'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onSubscribeRestock(product, selectedVariant.id);
                      setAlertSubscribed(true);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 bg-[#1C1917] dark:bg-[#9A6B2F] text-white py-2.5 px-4 rounded-xl text-sm font-semibold hover:opacity-90 transition-colors cursor-pointer"
                  >
                    {alertSubscribed ? <Check className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                    <span>
                      {alertSubscribed
                        ? isEn
                          ? 'Restock Alert Active'
                          : 'تم تفعيل التنبيه اللحظي'
                        : isEn
                        ? 'Notify When Back in Stock'
                        : 'نبّهني فور التوفر'}
                    </span>
                  </button>
                )}

                {!isOutOfStock && (
                  <button
                    type="button"
                    onClick={() => {
                      onSubscribeRestock(product, selectedVariant.id);
                      setAlertSubscribed(true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 border border-[#E7E2D8] dark:border-[#342F2A] px-3.5 py-2.5 rounded-xl text-xs font-medium text-[#44403C] dark:text-[#D6D3D1] hover:bg-[#F2EFE9] dark:hover:bg-[#26221E] transition-colors cursor-pointer"
                  >
                    {alertSubscribed ? <Check className="w-4 h-4 text-[#9A6B2F]" /> : <Bell className="w-4 h-4" />}
                    <span>{alertSubscribed ? (isEn ? 'Active' : 'مفعل') : isEn ? 'Price Alert' : 'تنبيه السعر'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
