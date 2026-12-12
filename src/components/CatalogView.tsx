import React, { useMemo, useState } from 'react';
import { CommercialItem, LanguageCode, locText } from '../domain/familySpaceCore';
import {
  SequencedCatalogItem,
  useMasterController,
} from '../services/MasterAppController';
import { NEKBAAR_FOCUS_RING } from './DesignSystem';

export interface CatalogViewProps {
  lang?: LanguageCode;
  onAddToCart?: (item: CommercialItem, variant?: string) => void;
  onInspectItem?: (item: CommercialItem) => void;
  onAddToWishes?: (item: CommercialItem) => void;
  onShowToast?: (msg: string) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  lang = 'ar',
  onAddToCart,
  onInspectItem,
  onAddToWishes,
  onShowToast,
}) => {
  const isEn = lang === 'en';
  const master = useMasterController();
  const items = master.catalog.items;
  const isPreviewCatalog = master.catalogSource !== 'remote';

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [visibleCount, setVisibleCount] = useState<number>(6);

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.category) set.add(item.category);
    });
    return ['all', ...Array.from(set)];
  }, [items]);

  const filteredItems = useMemo<SequencedCatalogItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const catMatch =
        selectedCategory === 'all' || item.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.sequenceCode.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.partnerBrand || item.sellerName || '').toLowerCase().includes(q)
      );
    });
  }, [items, selectedCategory, searchQuery]);

  const handleRefreshCatalog = async () => {
    setIsRefreshing(true);
    try {
      const refreshed = await master.catalog.refresh();
      onShowToast?.(
        isEn
          ? `🔄 Showing ${refreshed.length} store items`
          : `🔄 بنعرض ${refreshed.length} منتج وخدمة في المتجر`
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  const categoryLabel = (cat: string) => {
    if (cat === 'all') return isEn ? 'All Items' : 'الكل';
    const map: Record<string, { ar: string; en: string }> = {
      toys: { ar: '🧸 ألعاب مونتيسوري', en: '🧸 Montessori Toys' },
      essentials: { ar: '🍼 مستلزمات الرضع', en: '🍼 Infant Essentials' },
      clothing: { ar: '👟 أزياء قطنية', en: '👟 Cotton Apparel' },
      nursery: { ar: '🏫 حضانات ومدارس', en: '🏫 Nurseries & Schools' },
      courses: { ar: '🎨 كورسات وأنشطة', en: '🎨 Courses & Sports' },
      books: { ar: '📚 قصص ومنصات', en: '📚 Books & Platforms' },
    };
    return map[cat] ? (isEn ? map[cat].en : map[cat].ar) : cat;
  };

  return (
    <div
      id="master-catalog-view"
      data-testid="master-catalog-view"
      dir={isEn ? 'ltr' : 'rtl'}
      className="rounded-2xl border border-gray-100 dark:border-[#1E3646] bg-white dark:bg-[#0F1B24] p-4 space-y-4 shadow-sm"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]/60 dark:border-[#1E3646]">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-2">
            <span className="text-sm" aria-hidden="true">🛍️</span>
            <span className="text-xs font-black uppercase tracking-wider text-[#0f766e] dark:text-[#2DD4BF]">
              {isEn
                ? 'Family store'
                : 'متجر الأسرة'}
            </span>
          </div>
          <h3 className="text-base font-semibold text-[var(--color-text)] dark:text-[#F8FAFC]">
            {isEn
              ? 'Products & services for families'
              : 'منتجات وخدمات للأسرة'}
          </h3>
          {isPreviewCatalog && (
            <p className="text-xs font-semibold leading-5 text-gray-600 dark:text-[#94A3B8]">
              {isEn
                ? 'Preview examples — prices and ratings are illustrative, and buying is not active yet.'
                : 'أمثلة للمعاينة — الأسعار والتقييمات توضيحية، والشراء لسه مش مفعّل.'}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="catalog-refresh-btn"
            disabled={isRefreshing}
            aria-busy={isRefreshing}
            onClick={handleRefreshCatalog}
            className={`min-h-[48px] px-3.5 py-2 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] hover:border-[#0d9488] active:scale-95 transition-all duration-300 ease-in-out cursor-pointer disabled:cursor-wait disabled:opacity-70 ${NEKBAAR_FOCUS_RING}`}
          >
            <span aria-hidden="true">🔄 </span>
            {isRefreshing
              ? isEn
                ? 'Refreshing...'
                : 'بنحدّث...'
              : isEn
              ? 'Refresh'
              : 'حدّثوا القايمة'}
          </button>
        </div>
      </div>

      {/* Search & Category Filter Row */}
      <div className="flex flex-col items-stretch justify-between gap-3">
        <div role="group" aria-label={isEn ? 'Filter by category' : 'التصفية حسب التصنيف'} className="-mx-1 flex items-center gap-1.5 overflow-x-auto flex-nowrap step-tabs-scroll px-1 py-1.5">
          {categories.slice(0, 7).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                data-testid={`catalog-filter-${cat}`}
                aria-pressed={active}
                onClick={() => { setSelectedCategory(cat); setVisibleCount(6); }}
                className={`min-h-[48px] shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold border active:scale-95 transition-all duration-300 ease-in-out cursor-pointer ${NEKBAAR_FOCUS_RING} ${
                  active
                    ? 'bg-[#0f766e] text-white border-[#0f766e]'
                    : 'bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'
                }`}
              >
                {categoryLabel(cat)}
              </button>
            );
          })}
        </div>

        <input
          type="search"
          data-testid="catalog-search-input"
          aria-label={isEn ? 'Search products and services' : 'البحث في المنتجات والخدمات'}
          value={searchQuery}
          onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(6); }}
          placeholder={
            isEn
              ? 'Search by product or brand...'
              : 'دوّروا باسم المنتج أو العلامة...'
          }
          className={`w-full min-h-[48px] rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/50 dark:bg-[#142430] px-3.5 py-2 text-base font-semibold text-[var(--color-text)] dark:text-[#F8FAFC] placeholder:text-gray-500 dark:placeholder:text-[#94A3B8] ${NEKBAAR_FOCUS_RING}`}
        />
      </div>

      <div className="flex items-center justify-between gap-2 px-1 text-xs font-bold text-gray-500 dark:text-[#94A3B8]">
        <span aria-live="polite">{isEn ? `${filteredItems.length} matching items` : `${filteredItems.length.toLocaleString('ar-SA')} منتج وخدمة`}</span>
        {(searchQuery || selectedCategory !== 'all') && <button type="button" onClick={() => { setSearchQuery(''); setSelectedCategory('all'); setVisibleCount(6); }} className={`min-h-[44px] min-w-[44px] px-3 rounded-lg text-[#0f766e] dark:text-[#2DD4BF] hover:bg-[#0d9488]/10 cursor-pointer ${NEKBAAR_FOCUS_RING}`}>{isEn ? 'Clear filters' : 'امسحوا الفلاتر'}</button>}
      </div>

      {/* Sequenced Catalog Items Grid */}
      <div className="grid grid-cols-1 gap-3.5">
        {filteredItems.slice(0, visibleCount).map((item) => (
          <div
            key={item.id}
            data-testid={`catalog-item-card-${item.sequenceCode}`}
            className="rounded-2xl border border-gray-100 dark:border-[#1E3646] bg-slate-50/75 dark:bg-[#142430]/75 p-4 flex flex-col justify-between gap-3 hover:border-[#0d9488] transition-all duration-300 ease-in-out"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span
                  data-testid={`catalog-sequence-code-${item.id}`}
                  className="text-xs font-bold text-gray-500 dark:text-[#94A3B8] tabular-nums"
                >
                  {item.sequenceCode}
                </span>
                {!isPreviewCatalog && Number(item.rating) > 0 && (
                  <span className="text-xs font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                    ★ {item.rating}
                  </span>
                )}
              </div>

              <div className="flex items-start gap-2.5">
                <span className="text-2xl shrink-0" aria-hidden="true">{item.emoji}</span>
                <div className="min-w-0">
                  <h4 className="break-words text-base font-semibold text-[var(--color-text)] dark:text-[#F8FAFC] leading-snug">
                    {isEn ? item.nameEn || locText(item.name, lang) : item.name}
                  </h4>
                  <p className="break-words text-xs leading-5 text-gray-600 dark:text-[#94A3B8]">
                    {locText(item.partnerBrand || item.sellerName || item.categoryLabel, lang)} ·{' '}
                    {item.ageStage || '0-8'}
                  </p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-gray-600 dark:text-[#CBD5E1] line-clamp-2">
                {isEn ? item.descriptionEn || locText(item.description, lang) : item.description}
              </p>
            </div>

            <div className="pt-2.5 border-t border-[var(--color-border)]/60 dark:border-[#1E3646] flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC] tabular-nums">
                {item.priceEGP} {isEn ? 'EGP' : 'ج.م'}
                {isPreviewCatalog && (
                  <span className="font-bold text-gray-500 dark:text-[#94A3B8]">
                    {' '}· {isEn ? 'sample price' : 'سعر توضيحي'}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {onAddToWishes && (
                  <button
                    type="button"
                    onClick={() => onAddToWishes(item)}
                    title={isEn ? 'Add to wishes' : 'ضيفوا للأمنيات'}
                    aria-label={isEn ? `Add ${item.nameEn || item.name} to wishes` : `ضيفوا ${item.name} للأمنيات`}
                    className={`min-h-[48px] min-w-[48px] px-2.5 py-1 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#0B131A] text-xs cursor-pointer hover:border-rose-400 inline-flex items-center justify-center ${NEKBAAR_FOCUS_RING}`}
                  >
                    <span aria-hidden="true">💝</span>
                  </button>
                )}

                {onInspectItem && (
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    aria-label={isEn ? `Details for ${item.nameEn || item.name}` : `تفاصيل ${item.name}`}
                    className={`min-h-[48px] px-3 py-1 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#0B131A] text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] cursor-pointer inline-flex items-center justify-center ${NEKBAAR_FOCUS_RING}`}
                  >
                    {isEn ? 'Details' : 'شوفوا التفاصيل'}
                  </button>
                )}

                <button
                  type="button"
                  data-testid={`catalog-add-cart-${item.sequenceCode}`}
                  onClick={() => {
                    onAddToCart?.(item);
                    onShowToast?.(
                      isEn
                        ? isPreviewCatalog ? `🛒 Added “${item.nameEn || item.name}” to your preview basket — buying is not active yet.` : `🛒 Added “${item.nameEn || item.name}” to your basket.`
                        : isPreviewCatalog ? `🛒 اتضاف «${item.name}» لسلة المعاينة، والشراء لسه مش مفعّل.` : `🛒 اتضاف «${item.name}» للسلة.`
                    );
                  }}
                  aria-label={isEn ? `${isPreviewCatalog ? 'Try adding' : 'Add'} ${item.nameEn || item.name} ${isPreviewCatalog ? 'to the preview basket' : 'to the basket'}` : `${isPreviewCatalog ? 'جرّبوا إضافة' : 'ضيفوا'} ${item.name} ${isPreviewCatalog ? 'لسلة المعاينة' : 'للسلة'}`}
                  className={`min-h-[48px] px-3.5 py-1 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-black cursor-pointer inline-flex items-center justify-center ${NEKBAAR_FOCUS_RING}`}
                >
                  + {isEn ? (isPreviewCatalog ? 'Try adding' : 'Add to basket') : (isPreviewCatalog ? 'جرّبوا الإضافة' : 'ضيفوا للسلة')}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 dark:border-[#36505E] bg-slate-50/70 dark:bg-[#142430]/60 px-5 py-8 text-center" role="status">
          <span className="text-3xl" aria-hidden="true">{items.length === 0 ? '🛍️' : '🔎'}</span>
          <h4 className="mt-3 text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC]">{items.length === 0 ? (isEn ? 'The store is being prepared' : 'المتجر لسه بيجهز') : (isEn ? 'No matching products' : 'مفيش منتجات مطابقة')}</h4>
          <p className="mt-1 text-xs leading-6 text-gray-500 dark:text-[#94A3B8]">{items.length === 0 ? (isEn ? 'Products and services will appear here when available.' : 'المنتجات والخدمات هتظهر هنا لما تتوفر.') : (isEn ? 'Try another keyword or category.' : 'جرّب كلمة بحث أو تصنيفًا مختلفًا.')}</p>
          {items.length === 0 ? (
            <button type="button" onClick={handleRefreshCatalog} disabled={isRefreshing} aria-busy={isRefreshing} className={`mt-4 min-h-[44px] rounded-xl bg-[#0f766e] hover:bg-[#115e59] px-4 text-xs font-black text-white cursor-pointer disabled:cursor-wait disabled:opacity-70 ${NEKBAAR_FOCUS_RING}`}>{isRefreshing ? (isEn ? 'Refreshing...' : 'بنحدّث...') : (isEn ? 'Refresh the list' : 'حدّثوا القايمة')}</button>
          ) : (searchQuery || selectedCategory !== 'all') && <button type="button" onClick={() => { setSearchQuery(''); setSelectedCategory('all'); setVisibleCount(6); }} className={`mt-4 min-h-[44px] rounded-xl bg-[#0f766e] hover:bg-[#115e59] px-4 text-xs font-black text-white cursor-pointer ${NEKBAAR_FOCUS_RING}`}>{isEn ? 'Show all products' : 'شوفوا كل المنتجات'}</button>}
        </div>
      ) : filteredItems.length > visibleCount ? (
        <button type="button" onClick={() => setVisibleCount(count => count + 6)} className={`w-full min-h-[48px] rounded-xl border border-[#0d9488]/40 bg-[#0d9488]/5 text-xs font-black text-[#0f766e] dark:text-[#2DD4BF] hover:bg-[#0d9488]/10 cursor-pointer ${NEKBAAR_FOCUS_RING}`}>{isEn ? `Show ${Math.min(6, filteredItems.length - visibleCount)} more` : `شوفوا ${Math.min(6, filteredItems.length - visibleCount)} كمان`}</button>
      ) : null}
    </div>
  );
};
