import React, { useMemo, useState } from 'react';
import { Bell, Search, Share2, ShoppingBag, Star } from 'lucide-react';
import { CATEGORY_TABS } from '../data/products';
import { CategoryId, LanguageCode, Product, SortOption } from '../types/store';
import { filterProducts, formatSAR } from '../utils/commerce';
import { UI_COPY } from '../utils/i18n';

interface CatalogSectionProps {
  products: Product[];
  language: LanguageCode;
  activeCategory: CategoryId;
  onCategoryChange: (category: CategoryId) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product, variantId: string) => void;
  onSubscribeRestock: (product: Product) => void;
  onShareProduct: (product: Product) => void;
}

const ProductCardImage: React.FC<{ src: string; alt: string; title: string }> = ({
  src,
  alt,
  title,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#EBE6DC] dark:bg-[#26221E] text-[#57534E] dark:text-[#D6D3D1]">
        <span className="font-display text-xl text-[#1C1917] dark:text-[#FAF8F5]">{title}</span>
        <span className="text-xs mt-1">أغوار العود</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
};

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  products,
  language,
  activeCategory,
  onCategoryChange,
  onSelectProduct,
  onQuickAdd,
  onSubscribeRestock,
  onShareProduct,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const copy = UI_COPY[language];
  const isEn = language === 'en';

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { [CategoryId.ALL]: products.length };
    for (const p of products) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(
    () => filterProducts(products, activeCategory, searchQuery, sortBy),
    [products, activeCategory, searchQuery, sortBy]
  );

  return (
    <section id="catalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
        <div>
          <p className="text-xs font-medium text-[#9A6B2F] dark:text-[#C99449] mb-2">
            {copy.catalogKicker}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            {copy.catalogTitle}
          </h2>
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative">
            <label htmlFor="product-search" className="sr-only">
              {copy.searchPlaceholder}
            </label>
            <Search className="w-4 h-4 text-[#78716C] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="product-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full sm:w-72 bg-white dark:bg-[#1E1B18] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg ps-9 pe-3 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
            />
          </div>

          <div>
            <label htmlFor="product-sort" className="sr-only">
              {isEn ? 'Sort products' : 'ترتيب المنتجات'}
            </label>
            <select
              id="product-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="w-full sm:w-auto bg-white dark:bg-[#1E1B18] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-3 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
            >
              <option value="featured">{isEn ? 'Best Sellers' : 'الأكثر مبيعاً'}</option>
              <option value="price-asc">{isEn ? 'Price: Low to High' : 'السعر: الأقل أولاً'}</option>
              <option value="price-desc">{isEn ? 'Price: High to Low' : 'السعر: الأعلى أولاً'}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Interactive 7-Category Segmented Filter Bar matching original store */}
      <div
        role="tablist"
        aria-label={isEn ? 'Store categories' : 'تصنيفات المتجر'}
        className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F2EFE9] dark:bg-[#1E1B18] rounded-xl mb-10 w-fit max-w-full"
      >
        {CATEGORY_TABS.map((tab) => {
          const isActive = activeCategory === tab.id;
          const count = categoryCounts[tab.id] || 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onCategoryChange(tab.id)}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A6B2F] ${
                isActive
                  ? 'bg-white dark:bg-[#2E2925] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                  : 'text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-white'
              }`}
            >
              {isEn ? tab.labelEn : tab.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Product Grid or Empty State */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#1E1B18] p-12 text-center">
          <p className="text-lg font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
            {isEn ? 'No matching products found' : 'لا توجد منتجات مطابقة لبحثك'}
          </p>
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E] mt-2">
            {isEn
              ? 'Clear the search query or pick another category.'
              : 'جرّب مسح نص البحث أو اختيار تصنيف آخر لعرض جميع الأصناف المتوفرة.'}
          </p>
          <button
            type="button"
            onClick={() => {
              onCategoryChange(CategoryId.ALL);
              setSearchQuery('');
            }}
            className="mt-5 px-5 py-2.5 text-sm font-medium bg-[#1C1917] dark:bg-[#9A6B2F] text-white rounded-lg hover:opacity-90 transition-colors cursor-pointer"
          >
            {isEn ? 'View All Products' : 'عرض جميع المنتجات'}
          </button>
        </div>
      ) : (
        <div
          data-testid="product-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8"
        >
          {filteredProducts.map((product) => {
            const defaultVariant = product.variants[0];
            const isOutOfStock = defaultVariant.stock <= 0;
            const isLow = defaultVariant.stock > 0 && defaultVariant.stock <= 2;
            const hasDiscount = Boolean(
              defaultVariant.compareAtPrice && defaultVariant.compareAtPrice > defaultVariant.price
            );
            const discountPct = hasDiscount
              ? Math.round(
                  ((defaultVariant.compareAtPrice! - defaultVariant.price) /
                    defaultVariant.compareAtPrice!) *
                    100
                )
              : 0;

            return (
              <article
                key={product.id}
                className="group flex flex-col bg-white dark:bg-[#1E1B18] rounded-2xl border border-[#E7E2D8] dark:border-[#342F2A] overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-[#F2EFE9] dark:bg-[#26221E] text-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A6B2F]"
                  aria-label={`عرض تفاصيل ${product.name}`}
                >
                  <ProductCardImage src={product.image} alt={product.imageAlt} title={product.name} />
                  {hasDiscount && !isOutOfStock && (
                    <span className="absolute top-3 start-3 bg-[#9A6B2F] text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-sm tabular-nums">
                      {isEn ? `-${discountPct}%` : `خصم ${discountPct}%`}
                    </span>
                  )}
                  {isOutOfStock && (
                    <span className="absolute top-3 start-3 bg-[#1C1917]/85 text-white text-[11px] font-semibold px-2.5 py-1 rounded-md">
                      {isEn ? 'Out of Stock' : 'نفدت الكمية'}
                    </span>
                  )}
                </button>

                <div className="p-6 flex flex-col flex-1">
                  {/* Unboxed Metadata Line */}
                  <div className="flex items-center justify-between gap-2 text-xs text-[#78716C] dark:text-[#A8A29E] mb-2">
                    <div className="flex items-center gap-1.5 truncate">
                      <span>{product.categoryLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{product.origin}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[#1C1917] dark:text-[#FAF8F5] font-medium tabular-nums shrink-0">
                      <Star className="w-3.5 h-3.5 fill-[#C99449] text-[#C99449]" />
                      {product.rating}
                    </span>
                  </div>

                  {/* Product Title & Subtitle */}
                  <h3 className="text-lg font-semibold text-[#1C1917] dark:text-[#FAF8F5] leading-snug">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="text-start hover:text-[#9A6B2F] dark:hover:text-[#C99449] transition-colors cursor-pointer"
                    >
                      {product.name}
                    </button>
                  </h3>
                  <p className="text-sm text-[#57534E] dark:text-[#D6D3D1] mt-1 line-clamp-2 flex-1">
                    {product.subtitle}
                  </p>
                  {product.madeToOrder && (
                    <p className="text-[11px] font-medium text-[#9A6B2F] dark:text-[#C99449] mt-2">
                      {product.madeToOrder}
                    </p>
                  )}

                  {/* Price & Quick Add + Share Row */}
                  <div className="mt-5 pt-4 border-t border-[#F2EFE9] dark:border-[#342F2A] flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-base font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                          {formatSAR(defaultVariant.price)}
                        </span>
                        {defaultVariant.compareAtPrice && (
                          <span className="text-xs text-[#A8A29E] line-through tabular-nums">
                            {formatSAR(defaultVariant.compareAtPrice)}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-[#78716C] dark:text-[#A8A29E] block mt-0.5">
                        {defaultVariant.label}
                        {product.variants.length > 1
                          ? isEn
                            ? ` · ${product.variants.length} weights`
                            : ` · ${product.variants.length} أوزان`
                          : ''}
                        {isOutOfStock
                          ? isEn
                            ? ' · Out of stock'
                            : ' · نفدت الكمية'
                          : isLow
                          ? isEn
                            ? ' · Low stock'
                            : ' · كمية محدودة'
                          : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onShareProduct(product)}
                        aria-label={`مشاركة ${product.name}`}
                        title={copy.share}
                        className="p-2 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-[#57534E] dark:text-[#D6D3D1] hover:text-[#9A6B2F] hover:border-[#9A6B2F] transition-colors cursor-pointer"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>

                      {!isOutOfStock && (
                        <button
                          type="button"
                          onClick={() => onSubscribeRestock(product)}
                          aria-label={`تفعيل تنبيه التوفر والسعر لمنتج ${product.name}`}
                          title="تنبيه فوري عند التوفر أو الخصم"
                          className="p-2 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-[#57534E] dark:text-[#D6D3D1] hover:text-[#9A6B2F] hover:border-[#9A6B2F] transition-colors cursor-pointer"
                        >
                          <Bell className="w-4 h-4" />
                        </button>
                      )}

                      {isOutOfStock ? (
                        <button
                          type="button"
                          onClick={() => onSubscribeRestock(product)}
                          aria-label={`أعلمني عند توفر ${product.name}`}
                          className="inline-flex items-center gap-1.5 border border-[#9A6B2F] text-[#9A6B2F] dark:text-[#C99449] px-3 py-2 text-xs font-semibold rounded-lg hover:bg-[#9A6B2F] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Notify Me' : 'أعلمني عند التوفر'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onQuickAdd(product, defaultVariant.id)}
                          aria-label={`إضافة ${product.name} إلى السلة`}
                          className="inline-flex items-center gap-1.5 bg-[#1C1917] dark:bg-[#9A6B2F] text-[#FAF8F5] px-3.5 py-2 text-xs font-medium rounded-lg hover:bg-[#9A6B2F] dark:hover:bg-[#825925] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A6B2F]"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{copy.addToCart}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
