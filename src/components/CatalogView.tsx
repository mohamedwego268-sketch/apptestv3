import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CommercialItem, CurrencyCode, LanguageCode, convertCatalogPrice, formatCurrency, isSupportedCurrencyCode, locText } from '../domain/familySpaceCore';
import {
  SequencedCatalogItem,
  useMasterController,
} from '../services/MasterAppController';
import { NEKBAAR_FOCUS_RING } from './DesignSystem';
import { NekbaarAgentMoment, useNekbaarAgentProfile } from './NekbaarAgentAvatar';
import { StageNeedsCheckPanel, StoreNeedsChildInput } from './NekbaarMarketplaceExperience';
import {
  EMPTY_STORE_DISCOVERY_FILTERS,
  STORE_AGE_FILTER_OPTIONS,
  activeStoreDiscoveryFilterCount,
  availableNeedGroups,
  availableSizeOptions,
  matchesStoreDiscoveryFilters,
  storeSellerLabel,
  type StoreDiscoveryFilters,
} from '../domain/storeDiscovery';

export interface CatalogViewProps {
  lang?: LanguageCode;
  /** Explicit currency wins; otherwise a currency arriving via the master
   * context is used when present, falling back to the catalog's EGP base. */
  currency?: CurrencyCode;
  onAddToCart?: (item: CommercialItem, variant?: string) => void;
  onInspectItem?: (item: CommercialItem) => void;
  onAddToWishes?: (item: CommercialItem) => void;
  onShowToast?: (msg: string) => void;
  /** Optional stage-needs wiring (see StageNeedsCheckPanel). Absent = panel hidden. */
  storeNeedsChildren?: readonly StoreNeedsChildInput[];
}

// Small companion presence only: catalog welcome, empty search, add success —
// all through NekbaarAgentMoment, with profile/motion passed explicitly from
// Sara's shared context (mother = coral, others teal; motion-off stops the
// catalog's own transitions too). Never repeated on product cards.
const CATALOG_MOTION_OFF_CSS = `
/* Calm 3D: the share card lifts a breath on hover, never spins. */
#master-catalog-view .nekbaar-catalog-share-card{transition:transform .25s ease-out,box-shadow .25s ease-out;transform-style:preserve-3d}
@media (hover:hover) and (pointer:fine){
#master-catalog-view .nekbaar-catalog-share-card:hover{transform:perspective(700px) rotateX(1.5deg) rotateY(-1.5deg) translateY(-2px)}
}
#master-catalog-view.nekbaar-motion-off *,#master-catalog-view.nekbaar-motion-off *::before,#master-catalog-view.nekbaar-motion-off *::after{animation:none!important;transition:none!important}
#master-catalog-view.nekbaar-motion-off *:active,#master-catalog-view.nekbaar-motion-off .nekbaar-catalog-share-card:hover{transform:none!important}
@media (prefers-reduced-motion: reduce){
#master-catalog-view *,#master-catalog-view *::before,#master-catalog-view *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
#master-catalog-view *:active,#master-catalog-view .nekbaar-catalog-share-card:hover{transform:none!important}
}`;

// Short, honest titles: only the listing's own words, trimmed at a word
// boundary — no added benefit, rating, discount or urgency claim.
const shortHonestTitle = (value: string, maxLength = 62): string => {
  const clean = (value || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  const cut = clean.slice(0, maxLength + 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace >= 28 ? cut.slice(0, lastSpace) : clean.slice(0, maxLength)).trim()}…`;
};

// Safe catalog price: NaN/negative source prices display as unknown, never
// as a negative or NaN amount, and never as a made-up zero.
const safeCatalogPrice = (priceEGP: unknown, priceSAR: unknown, currency: CurrencyCode): number | null => {
  const safe = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 999_999_999_999 ? value : null);
  const egp = safe(priceEGP);
  const sar = safe(priceSAR);
  if (currency === 'EGP' && egp === null) return null;
  if (currency === 'SAR' && sar === null) return null;
  if (egp === null && sar === null) return null;
  const converted = safe(convertCatalogPrice(egp ?? 0, sar ?? 0, currency));
  // A positive price that rounds to zero is unknown, not free.
  return converted === 0 && ((egp ?? 0) > 0 || (sar ?? 0) > 0) ? null : converted;
};

// Blank/duplicate size entries are not real quick-add choices.
const cleanVariants = (variants?: string[]): string[] => [...new Set(
  (variants || []).filter((variant) => typeof variant === 'string' && variant.trim()).map((variant) => variant.trim()),
)];

// Ratings outside 0-5 (or NaN) are unknown, never displayed as fact.
const safeRating = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 5 ? value : null;

// Arabic-aware search text (module scope: one function, not one per render).
const normalizeSearchText = (value: string) => value
  .toLocaleLowerCase()
  .normalize('NFKD')
  .replace(/[\u0300-\u036f\u064b-\u065f\u0640\u0670\u06d6-\u06ed]/g, '').replace(/ی/g,'ي').replace(/[کگ]/g,'ك').replace(/چ/g,'ج').replace(/پ/g,'ب').replace(/ڤ/g,'ف').replace(/ء/g,'')
  .replace(/[ٱأإآ]/g, 'ا')
  .replace(/ى/g, 'ي')
  .replace(/ة/g, 'ه')
  .replace(/ؤ/g, 'و')
  .replace(/ئ/g, 'ي')
  .replace(/[٠-٩۰-۹]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit) >= 0 ? '٠١٢٣٤٥٦٧٨٩'.indexOf(digit) : '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
  .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
  // «اللعبة»/«لعبة» and a standalone «ال» are the same search.
  // «والألعاب»/«باللعبة»/«للأطفال» = «ألعاب»/«لعبة»/«أطفال»: drop a glued
  // conjunction/preposition before the article, then the article itself.
  .replace(/(^|\s)[وفبلك](?=ال\p{L}{2,})/gu, '$1')
  .replace(/(^|\s)لل(?=\p{L}{2,})/gu, '$1ال')
  .replace(/(^|\s)ال(?!له(?=\s|$))(?=\p{L}{2,})/gu, '$1')
  // Twice: «والألعاب»/«الألعاب»/«ألعاب» all land on the same token.
  .replace(/(^|\s)ال(?!له(?=\s|$))(?=\p{L}{2,})/gu, '$1')
  .replace(/(^|\s)ال(?=\s|$)/g, '$1');

const CATALOG_CATEGORY_LABELS: Record<string, { ar: string; en: string }> = {
  toys: { ar: '🧸 ألعاب مونتيسوري', en: '🧸 Montessori Toys' },
  essentials: { ar: '🍼 مستلزمات الرضع', en: '🍼 Infant Essentials' },
  clothing: { ar: '👟 أزياء قطنية', en: '👟 Cotton Apparel' },
  nursery: { ar: '🏫 حضانات ومدارس', en: '🏫 Nurseries & Schools' },
  courses: { ar: '🎨 كورسات وأنشطة', en: '🎨 Courses & Sports' },
  books: { ar: '📚 قصص ومنصات', en: '📚 Books & Platforms' },
};

export const CatalogView: React.FC<CatalogViewProps> = ({
  lang = 'ar',
  currency: currencyProp,
  onAddToCart,
  onInspectItem,
  onAddToWishes,
  onShowToast,
  storeNeedsChildren,
}) => {
  const isEn = lang === 'en';
  const { profile: agentProfile, motionEnabled } = useNekbaarAgentProfile();
  const master = useMasterController();
  const contextCurrency = (master as { currency?: unknown }).currency;
  const currency: CurrencyCode = isSupportedCurrencyCode(currencyProp)
    ? currencyProp.trim().toUpperCase() as CurrencyCode
    : (isSupportedCurrencyCode(contextCurrency) ? contextCurrency.trim().toUpperCase() as CurrencyCode : 'EGP');
  const items = useMemo(() => {
    const seen = new Set<number>();
    return master.catalog.items.filter((item) => !seen.has(item.id) && seen.add(item.id));
  }, [master.catalog.items]);
  const isPreviewCatalog = master.catalogSource !== 'remote';

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [discoveryFilters, setDiscoveryFilters] = useState<StoreDiscoveryFilters>(EMPTY_STORE_DISCOVERY_FILTERS);
  const discoveryFilterCount = activeStoreDiscoveryFilterCount(discoveryFilters);
  const needGroupOptions = useMemo(() => availableNeedGroups(items), [items]);
  const sizeOptions = useMemo(() => availableSizeOptions(items), [items]);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [visibleCount, setVisibleCount] = useState<number>(6);
  const [showAllCategories, setShowAllCategories] = useState<boolean>(false);
  const [addCelebrationKey, setAddCelebrationKey] = useState<number>(0);
  // Safe share card: one open at a time, approval is per opening and never
  // remembered — a parent ticks it each time before copying.
  const [shareItemId, setShareItemId] = useState<number | null>(null);
  const [parentApprovedShare, setParentApprovedShare] = useState<boolean>(false);
  const [shareFeedback, setShareFeedback] = useState<string>('');
  const addCelebrationTimer = useRef<number | null>(null);
  // Instant lock: state alone lets a same-tick double tap start two refreshes.
  const refreshingRef = useRef(false);
  const mountedRef = useRef(true);
  const lastAddRef = useRef(new Map<string, number>());
  const lastWishRef = useRef(new Map<number, number>());
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const resultCountRef = useRef<HTMLSpanElement | null>(null);
  const refreshButtonRef = useRef<HTMLButtonElement | null>(null);
  // Clearing filters unmounts the clear button itself: return focus to the
  // search field instead of dropping it to <body>.
  const clearFiltersAndRefocus = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setDiscoveryFilters(EMPTY_STORE_DISCOVERY_FILTERS);
    setVisibleCount(6);
    window.setTimeout(() => searchInputRef.current?.focus(), 0);
  };
  useEffect(() => () => { if (addCelebrationTimer.current) window.clearTimeout(addCelebrationTimer.current); }, []);
  const celebrateAdd = () => {
    setAddCelebrationKey((key) => key + 1);
    if (addCelebrationTimer.current) window.clearTimeout(addCelebrationTimer.current);
    addCelebrationTimer.current = window.setTimeout(() => setAddCelebrationKey(0), 2400);
  };

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.category) set.add(item.category);
    });
    return ['all', ...Array.from(set)];
  }, [items]);

  // Arabic-aware, multi-word search: «لعبه خشبيه» finds «لعبة خشبية» even
  // when the words sit in different fields, in either language. Haystacks are
  // normalized once per catalog so typing stays light on big lists.
  const itemHaystacks = useMemo(() => items.map((item) => normalizeSearchText([
    item.sequenceCode, item.name, item.nameEn || '', item.categoryLabel || '',
    item.partnerBrand || '', item.sellerName || '', item.providerName || '',
    item.category || '', item.ageStage || '', ...(item.variants || []).slice(0, 24),
    item.description || '', item.descriptionEn || '',
  ].join(' ').slice(0, 2400))), [items]);
  const filteredItems = useMemo<SequencedCatalogItem[]>(() => {
    const tokens = normalizeSearchText(searchQuery).split(/\s+/).filter(Boolean);
    return items.filter((item, index) => {
      const catMatch =
        selectedCategory === 'all' || item.category === selectedCategory;
      if (!catMatch) return false;
      if (!matchesStoreDiscoveryFilters(item, discoveryFilters)) return false;
      if (!tokens.length) return true;
      return tokens.every((token) => itemHaystacks[index].includes(token));
    });
  }, [items, itemHaystacks, selectedCategory, searchQuery, discoveryFilters]);

  const handleRefreshCatalog = async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setIsRefreshing(true);
    try {
      const refreshed = await master.catalog.refresh();
      if (!mountedRef.current) return;
      onShowToast?.(
        isEn
          ? `🔄 Showing ${new Set(refreshed.map((item) => item.id)).size} store items`
          : `🔄 بنعرض ${new Set(refreshed.map((item) => item.id)).size.toLocaleString('ar-SA')} منتج وخدمة في المتجر`
      );
    } catch {
      if (!mountedRef.current) return;
      // Never a silent/raw failure: the list on screen stays as it was.
      onShowToast?.(
        isEn
          ? 'The list could not be refreshed — what you see is unchanged. Try again in a moment.'
          : 'القايمة ما اتحدّثتش، واللي قدامك زي ما هو. جرّب تاني بعد شوية.'
      );
    } finally {
      refreshingRef.current = false;
      if (mountedRef.current) {
        setIsRefreshing(false);
        // Disabling the focused refresh button drops focus to <body>.
        window.setTimeout(() => {
          if (document.activeElement === document.body) refreshButtonRef.current?.focus({ preventScroll: true });
        }, 0);
      }
    }
  };

  const categoryLabel = (cat: string) => {
    if (cat === 'all') return isEn ? 'All Items' : 'الكل';
    const label = CATALOG_CATEGORY_LABELS[cat];
    return label ? (isEn ? label.en : label.ar) : cat;
  };
  return (
    <div
      id="master-catalog-view"
      data-testid="master-catalog-view"
      dir={isEn ? 'ltr' : 'rtl'}
      className={'rounded-2xl border border-gray-100 dark:border-[#1E3646] bg-white dark:bg-[#0F1B24] p-3 space-y-3 sm:p-4 sm:space-y-4 shadow-sm' + (motionEnabled ? '' : ' nekbaar-motion-off')}
    >
      <style>{CATALOG_MOTION_OFF_CSS}</style>
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]/60 dark:border-[#1E3646]">
        <div className="min-w-0 flex-1 space-y-0.5">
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
          {filteredItems.length > 0 && addCelebrationKey === 0 && !searchQuery.trim() && selectedCategory === 'all' && discoveryFilterCount === 0 && <div className="pt-2">
            <NekbaarAgentMoment kind="welcome" variant="inline" size={44} announce={false} language={isEn ? 'en' : 'ar'} profile={agentProfile} motionEnabled={motionEnabled} message={isEn ? 'Welcome to the family store — browse at your pace, I am right here.' : 'أهلًا بيك في متجر الأسرة، دوّر على مهلك وأنا جنبك.'} />
          </div>}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            ref={refreshButtonRef}
            type="button"
            data-testid="catalog-refresh-btn"
            disabled={isRefreshing}
            aria-busy={isRefreshing}
            onClick={handleRefreshCatalog}
            className={`min-h-[48px] px-3.5 py-2 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] hover:border-[#0d9488] active:scale-[.97] transition-colors duration-200 ease-in-out cursor-pointer disabled:cursor-wait disabled:opacity-70 ${NEKBAAR_FOCUS_RING}`}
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

      {storeNeedsChildren !== undefined && !searchQuery.trim() && selectedCategory === 'all' && discoveryFilterCount === 0 && (
        <StageNeedsCheckPanel
          language={lang}
          childrenList={storeNeedsChildren}
          items={items}
          isDemoCatalog={isPreviewCatalog}
          onInspect={onInspectItem}
          onAddToCart={onAddToCart}
        />
      )}

      {/* Search & Category Filter Row */}
      <div className="flex flex-col items-stretch justify-between gap-3">
        <div role="group" aria-label={isEn ? 'Filter by category' : 'التصفية حسب التصنيف'} className="order-2 -mx-1 flex scroll-px-4 items-center gap-1.5 overflow-x-auto flex-nowrap step-tabs-scroll px-1 py-1.5 [mask-image:linear-gradient(to_left,transparent,black_18px,black_calc(100%-18px),transparent)]">
          {(showAllCategories ? categories : [...categories.slice(0, 7), ...(selectedCategory !== 'all' && !categories.slice(0, 7).includes(selectedCategory) ? [selectedCategory] : [])]).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                data-testid={`catalog-filter-${cat}`}
                aria-pressed={active}
                aria-label={cat === 'all' ? undefined : categoryLabel(cat).replace(/^[^\p{L}\p{N}]+\s*/u, '')}
                onClick={() => { setSelectedCategory(cat); setVisibleCount(6); }}
                className={`min-h-[48px] shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold border active:scale-[.97] transition-colors duration-200 ease-in-out cursor-pointer ${NEKBAAR_FOCUS_RING} ${
                  active
                    ? 'bg-[#0f766e] text-white border-[#0f766e]'
                    : 'bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'
                }`}
              >
                {categoryLabel(cat)}
              </button>
            );
          })}
          {categories.length > 7 && (
            <button type="button" aria-expanded={showAllCategories} onClick={() => setShowAllCategories((value) => !value)} className={`min-h-[48px] shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold border border-dashed border-[#0d9488]/50 text-[#0f766e] dark:text-[#2DD4BF] cursor-pointer ${NEKBAAR_FOCUS_RING}`}>
              {showAllCategories ? (isEn ? 'Fewer categories' : 'تصنيفات أقل') : (isEn ? `+${categories.length - 7} more categories` : `+${(categories.length - 7).toLocaleString('ar-SA')} تصنيف كمان`)}
            </button>
          )}
        </div>

        <input
          ref={searchInputRef}
          type="search"
          data-testid="catalog-search-input"
          aria-label={isEn ? 'Search products and services' : 'البحث في المنتجات والخدمات'}
          enterKeyHint="search" autoComplete="off" spellCheck={false} maxLength={80}
          value={searchQuery}
          onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(6); }}
          placeholder={
            isEn
              ? 'Search by product or brand...'
              : 'دوّروا باسم المنتج أو العلامة...'
          }
          className={`order-1 w-full min-h-[48px] rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/50 dark:bg-[#142430] px-3.5 py-2 text-base font-semibold text-[var(--color-text)] dark:text-[#F8FAFC] placeholder:text-gray-500 dark:placeholder:text-[#94A3B8] ${NEKBAAR_FOCUS_RING}`}
        />
        <div data-testid="catalog-discovery-filters" className="order-3 space-y-2.5 rounded-2xl border border-gray-100 bg-white/70 p-3 dark:border-[#1E3646] dark:bg-[#0F1B24]/70">
          <div role="group" aria-label={isEn ? 'Filter by age' : 'الفلترة حسب العمر'} className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-extrabold text-gray-600 dark:text-[#94A3B8]">{isEn ? 'Age:' : 'العمر:'}</span>
            {STORE_AGE_FILTER_OPTIONS.map((option) => (
              <button key={option.id} type="button" aria-pressed={discoveryFilters.age === option.id} onClick={() => { setDiscoveryFilters((current) => ({ ...current, age: option.id })); setVisibleCount(6); }} className={`min-h-[44px] rounded-full px-3.5 text-xs font-extrabold transition active:scale-[.97] ${NEKBAAR_FOCUS_RING} ${discoveryFilters.age === option.id ? 'bg-[#0f766e] text-white' : 'bg-[var(--color-control-muted)] text-[var(--color-text)] dark:bg-[#142430] dark:text-[#F8FAFC]'}`}>
                {isEn ? option.labelEn : option.labelAr}
              </button>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block text-xs font-extrabold text-gray-600 dark:text-[#94A3B8]">
              {isEn ? 'Need' : 'الاحتياج'}
              <select value={discoveryFilters.needGroup} onChange={(event) => { setDiscoveryFilters((current) => ({ ...current, needGroup: event.target.value as StoreDiscoveryFilters['needGroup'] })); setVisibleCount(6); }} className={`mt-1 min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-white px-3 text-[13px] font-bold text-[var(--color-text)] dark:border-[#1E3646] dark:bg-[#142430] dark:text-[#F8FAFC] ${NEKBAAR_FOCUS_RING}`}>
                <option value="all">{isEn ? 'All needs' : 'كل الاحتياجات'}</option>
                {needGroupOptions.map((option) => (
                  <option key={option.id} value={option.id}>{isEn ? option.labelEn : option.labelAr} ({option.count.toLocaleString(isEn ? 'en-US' : 'ar-SA')})</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-extrabold text-gray-600 dark:text-[#94A3B8]">
              {isEn ? 'Size' : 'المقاس'}
              <select value={discoveryFilters.size} onChange={(event) => { setDiscoveryFilters((current) => ({ ...current, size: event.target.value })); setVisibleCount(6); }} className={`mt-1 min-h-[48px] w-full rounded-xl border border-[var(--color-border)] bg-white px-3 text-[13px] font-bold text-[var(--color-text)] dark:border-[#1E3646] dark:bg-[#142430] dark:text-[#F8FAFC] ${NEKBAAR_FOCUS_RING}`}>
                <option value="all">{isEn ? 'All sizes' : 'كل المقاسات'}</option>
                {sizeOptions.map((option) => (
                  <option key={option.size} value={option.size}>{option.size} ({option.count.toLocaleString(isEn ? 'en-US' : 'ar-SA')})</option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-[11px] font-semibold leading-5 text-gray-600 dark:text-[#94A3B8]">
            {isEn ? 'Only what each listing declares counts — an unknown age or size is never guessed.' : 'الفلترة على قد ما كل منتج معلنه بنفسه — العمر أو المقاس المجهول ما بيتخمّنش.'}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-1 text-xs font-bold text-gray-500 dark:text-[#94A3B8]">
        <span ref={resultCountRef} tabIndex={-1} aria-live="polite" className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">{isEn ? `Showing ${Math.min(visibleCount, filteredItems.length)} of ${filteredItems.length} matching items` : `بنعرض ${Math.min(visibleCount, filteredItems.length).toLocaleString('ar-SA')} من ${filteredItems.length.toLocaleString('ar-SA')} منتج وخدمة`}</span>
        {(searchQuery || selectedCategory !== 'all' || discoveryFilterCount > 0) && <button type="button" onClick={clearFiltersAndRefocus} className={`min-h-[44px] min-w-[44px] px-3 rounded-lg text-[#0f766e] dark:text-[#2DD4BF] hover:bg-[#0d9488]/10 cursor-pointer ${NEKBAAR_FOCUS_RING}`}>{isEn ? 'Clear filters' : 'امسحوا الفلاتر'}</button>}
      </div>

      {/* Sequenced Catalog Items Grid */}
      <div className="grid grid-cols-1 gap-3.5">
        {filteredItems.slice(0, visibleCount).map((item) => {
          const variants = cleanVariants(item.variants);
          const price = safeCatalogPrice(item.priceEGP, item.priceSAR, currency);
          const rating = safeRating(item.rating);
          const fullTitle = isEn ? item.nameEn || locText(item.name, lang) : item.name;
          const displayTitle = shortHonestTitle(fullTitle);
          // Safe share text: name + a plain family line only — no price,
          // rating, brand claim, child data or order detail, ever.
          const shareText = isEn
            ? `A little Nekbaar moment ♥\n${displayTitle}\nA family pick we wanted to share with you.`
            : `لحظة صغيرة من نكبر ♥\n${displayTitle}\nاختيار عائلي حبّينا نشاركه معاكم.`;
          const copyShareText = async () => {
            if (!parentApprovedShare) return;
            try {
              if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
              await navigator.clipboard.writeText(shareText);
              setShareFeedback(isEn ? 'Copied ✓ Paste it wherever you like — nothing was posted for you.' : 'اتنسخ ✓ الصقه في المكان اللي يعجبك، ومفيش حاجة اتنشرت لوحدها.');
            } catch {
              setShareFeedback(isEn ? 'Copy did not work here — select the text above and copy it yourself.' : 'النسخ ما اشتغلش هنا، حدّد النص اللي فوق وانسخه بنفسك.');
            }
          };
          return (
          <div
            key={item.id}
            data-testid={`catalog-item-card-${item.sequenceCode}`}
            className="min-w-0 max-w-full rounded-2xl border border-gray-100 dark:border-[#1E3646] bg-slate-50/75 dark:bg-[#142430]/75 p-4 flex flex-col justify-between gap-3 hover:border-[#0d9488] transition-colors duration-200"
          >
            <div className="space-y-2">
              <div className="flex items-start gap-2.5">
                <span className="text-2xl shrink-0" aria-hidden="true">{item.emoji}</span>
                <div className="min-w-0">
                  <h4 title={displayTitle !== fullTitle ? fullTitle : undefined} className="break-words text-base font-semibold text-[var(--color-text)] dark:text-[#F8FAFC] leading-snug">
                    {displayTitle}
                  </h4>
                  <p className="break-words text-xs leading-5 text-gray-600 dark:text-[#94A3B8]">
                    {locText(item.partnerBrand || item.categoryLabel, lang)} ·{' '}
                    {item.ageStage
                      ? (item.ageStage === 'all' ? (isEn ? 'All ages' : 'كل الأعمار') : `${isEn ? 'Age' : 'العمر'} ${item.ageStage.replace('-', '–')}`)
                      : (isEn ? 'Age not stated' : 'العمر غير مذكور')}
                    {storeSellerLabel(item, { isDemoCatalog: isPreviewCatalog, isEn }) && (
                      <span className="block font-bold">{storeSellerLabel(item, { isDemoCatalog: isPreviewCatalog, isEn })}</span>
                    )}
                    {!isPreviewCatalog && rating !== null && (
                      <span className="font-bold text-amber-700 dark:text-amber-300 tabular-nums"> · <span aria-hidden="true">★</span><span className="sr-only">{isEn ? 'Rating' : 'التقييم'} </span>{rating?.toLocaleString(isEn ? 'en-US' : 'ar-SA', { maximumFractionDigits: 1 })}</span>
                    )}
                  </p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-gray-600 dark:text-[#CBD5E1] line-clamp-2">
                {isEn ? item.descriptionEn || locText(item.description, lang) : item.description}
              </p>
              {variants.length > 0 && (
                <p className="inline-flex max-w-full flex-wrap rounded-full bg-teal-500/10 px-2.5 py-1 text-[11px] font-extrabold leading-4 text-teal-800 dark:text-teal-200">
                  📏 {isEn ? 'Quick-add option: ' : 'اختيار الإضافة السريعة: '}{locText(variants[0], lang)}{variants.length > 1 ? ` (+${(variants.length - 1).toLocaleString(isEn ? 'en-US' : 'ar-SA')})` : ''}
                </p>
              )}
            </div>

            <div className="pt-2.5 border-t border-[var(--color-border)]/60 dark:border-[#1E3646] flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC] tabular-nums">
                {price === null ? '—' : formatCurrency(price, currency, lang)}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {onAddToWishes && (
                  <button
                    type="button"
                    onClick={() => {
                      const now = Date.now();
                      if (now - (lastWishRef.current.get(item.id) || 0) < 600) return;
                      lastWishRef.current.set(item.id, now);
                      onAddToWishes(item);
                    }}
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
                  aria-expanded={shareItemId === item.id}
                  onClick={() => { setShareItemId((current) => current === item.id ? null : item.id); setParentApprovedShare(false); setShareFeedback(''); }}
                  aria-label={isEn ? `Safe share card for ${item.nameEn || item.name}` : `بطاقة مشاركة آمنة لـ${item.name}`}
                  className={`min-h-[48px] min-w-[44px] max-w-full break-words px-3 py-1 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#0B131A] text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] cursor-pointer inline-flex items-center justify-center gap-1 ${NEKBAAR_FOCUS_RING}`}
                >
                  <span aria-hidden="true">↗</span> {isEn ? 'Share safely' : 'شارك بأمان'}
                </button>

                {onAddToCart && <button
                  type="button"
                  data-testid={`catalog-add-cart-${item.sequenceCode}`}
                  onClick={() => {
                    // Same-tick double tap = one add; a deliberate second
                    // tap after the feedback still adds another.
                    const addKey = `${item.id}-${variants[0] || 'default'}`;
                    const now = Date.now();
                    if (now - (lastAddRef.current.get(addKey) || 0) < 600) return;
                    lastAddRef.current.set(addKey, now);
                    onAddToCart(item, variants[0]);
                    celebrateAdd();
                    onShowToast?.(
                      isEn
                        ? isPreviewCatalog ? `🛒 Added “${item.nameEn || item.name}” to your preview basket — buying is not active yet.` : `🛒 Added “${item.nameEn || item.name}” to your basket.`
                        : isPreviewCatalog ? `🛒 اتضاف «${item.name}» لسلة المعاينة، والشراء لسه مش مفعّل.` : `🛒 اتضاف «${item.name}» للسلة.`
                    );
                  }}
                  aria-label={(isEn ? `${isPreviewCatalog ? 'Try adding' : 'Add'} ${item.nameEn || item.name} ${isPreviewCatalog ? 'to the preview basket' : 'to the basket'}` : `${isPreviewCatalog ? 'جرّبوا إضافة' : 'ضيفوا'} ${item.name} ${isPreviewCatalog ? 'لسلة المعاينة' : 'للسلة'}`) + (variants[0] ? (isEn ? `, option ${variants[0]}` : `، اختيار ${variants[0]}`) : '')}
                  className={`min-h-[48px] px-3.5 py-1 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-black cursor-pointer inline-flex items-center justify-center ${NEKBAAR_FOCUS_RING}`}
                >
                  + {isEn ? (isPreviewCatalog ? 'Try adding' : 'Add to basket') : (isPreviewCatalog ? 'جرّبوا الإضافة' : 'ضيفوا للسلة')}
                </button>}
              </div>
            </div>
            {shareItemId === item.id && (
              <div className="min-w-0 max-w-full space-y-2.5 border-t border-[var(--color-border)]/60 pt-3 dark:border-[#1E3646]">
                <div className="nekbaar-catalog-share-card min-w-0 max-w-full rounded-2xl border border-teal-100 bg-teal-50/70 p-3 text-center shadow-sm dark:border-teal-900/60 dark:bg-teal-950/20">
                  <p className="text-[11px] font-black text-teal-800 dark:text-teal-200">{isEn ? 'A little Nekbaar moment' : 'لحظة صغيرة من نكبر'} <span aria-hidden="true" className="text-[#e86a3d]">♥</span></p>
                  <p className="mt-1 break-words text-sm font-extrabold leading-6 text-[var(--color-text)] dark:text-[#F8FAFC]">{displayTitle}</p>
                  <p className="mt-1 text-xs font-semibold leading-5 text-gray-600 dark:text-[#CBD5E1]">{isEn ? 'A family pick we wanted to share with you.' : 'اختيار عائلي حبّينا نشاركه معاكم.'}</p>
                </div>
                <p className="text-[11px] font-semibold leading-5 text-gray-600 dark:text-[#94A3B8]">{isEn ? 'No price, rating or child details on this card. Nothing is posted automatically.' : 'البطاقة من غير سعر ولا تقييم ولا بيانات طفل، ومفيش نشر تلقائي.'}</p>
                <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 break-words text-xs font-extrabold leading-5 text-[var(--color-text)] dark:text-[#F8FAFC]">
                  <input type="checkbox" checked={parentApprovedShare} onChange={(event) => setParentApprovedShare(event.target.checked)} className="h-5 w-5 shrink-0 accent-[#0f766e]" />
                  {isEn ? 'I am the parent and I approve copying this text' : 'أنا ولي الأمر وموافق على نسخ النص ده'}
                </label>
                <label className="block text-[11px] font-bold text-gray-600 dark:text-[#94A3B8]">
                  {isEn ? 'Card text' : 'نص البطاقة'}
                  <textarea readOnly rows={3} value={shareText} className={`mt-1 w-full min-w-0 max-w-full resize-none rounded-xl border border-[var(--color-border)] bg-white px-2.5 py-2 text-xs font-semibold leading-5 text-[var(--color-text)] dark:border-[#1E3646] dark:bg-[#0B131A] dark:text-[#F8FAFC] ${NEKBAAR_FOCUS_RING}`} />
                </label>
                <button type="button" disabled={!parentApprovedShare} onClick={copyShareText} className={`min-h-11 min-w-11 w-full break-words rounded-xl bg-[#0f766e] px-3 text-xs font-extrabold text-white transition hover:bg-[#115e59] disabled:cursor-not-allowed disabled:opacity-45 ${NEKBAAR_FOCUS_RING}`}>{isEn ? 'Copy card text' : 'انسخ نص البطاقة'}</button>
                {shareFeedback && <p role="status" aria-live="polite" className="text-[11px] font-bold leading-5 text-teal-800 dark:text-teal-200">{shareFeedback}</p>}
              </div>
            )}
          </div>
          );
        })}
      </div>
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 dark:border-[#36505E] bg-slate-50/70 dark:bg-[#142430]/60 px-5 py-8 text-center" role="status">
          <div className="mx-auto max-w-md text-start">
            <NekbaarAgentMoment kind="empty" variant="inline" size={56} announce={false} language={isEn ? 'en' : 'ar'} profile={agentProfile} motionEnabled={motionEnabled}
              message={items.length === 0 ? (isEn ? 'The store is being prepared' : 'المتجر لسه بيجهز') : (isEn ? 'No matching products' : 'مفيش منتجات مطابقة')}
              detail={items.length === 0 ? (isEn ? 'Products and services will appear here when available.' : 'المنتجات والخدمات هتظهر هنا لما تتوفر.') : (isEn ? 'No worries — try another keyword and we will find it together.' : 'ولا يهمك! جرّب كلمة تانية وهنلاقيها سوا.')} />
          </div>
          {items.length === 0 ? (
            <button type="button" onClick={handleRefreshCatalog} disabled={isRefreshing} aria-busy={isRefreshing} className={`mt-4 min-h-[44px] rounded-xl bg-[#0f766e] hover:bg-[#115e59] px-4 text-xs font-black text-white cursor-pointer disabled:cursor-wait disabled:opacity-70 ${NEKBAAR_FOCUS_RING}`}>{isRefreshing ? (isEn ? 'Refreshing...' : 'بنحدّث...') : (isEn ? 'Refresh the list' : 'حدّثوا القايمة')}</button>
          ) : (searchQuery || selectedCategory !== 'all' || discoveryFilterCount > 0) && <button type="button" onClick={clearFiltersAndRefocus} className={`mt-4 min-h-[44px] rounded-xl bg-[#0f766e] hover:bg-[#115e59] px-4 text-xs font-black text-white cursor-pointer ${NEKBAAR_FOCUS_RING}`}>{isEn ? 'Show all products' : 'شوفوا كل المنتجات'}</button>}
        </div>
      ) : filteredItems.length > visibleCount ? (
        <button type="button" onClick={() => { const next = visibleCount + 6; setVisibleCount(next); if (next >= filteredItems.length) window.setTimeout(() => resultCountRef.current?.focus(), 0); }} className={`order-1 w-full min-h-[48px] rounded-xl border border-[#0d9488]/40 bg-[#0d9488]/5 text-xs font-black text-[#0f766e] dark:text-[#2DD4BF] hover:bg-[#0d9488]/10 cursor-pointer ${NEKBAAR_FOCUS_RING}`}>{isEn ? `Show ${Math.min(6, filteredItems.length - visibleCount)} more` : `شوفوا ${Math.min(6, filteredItems.length - visibleCount).toLocaleString('ar-SA')} كمان`}</button>
      ) : null}
      {addCelebrationKey > 0 && filteredItems.length > 0 && (
        <div key={addCelebrationKey} role="status" aria-live="polite" className={'pointer-events-none fixed bottom-24 end-5 sm:bottom-5 z-40 max-w-[calc(100vw-2.5rem)] rounded-3xl border bg-white/95 p-3 shadow-[0_16px_40px_rgba(15,42,53,.22)] backdrop-blur-sm dark:bg-[#142430]/95 ' + (agentProfile === 'mother' ? 'border-[#e86a3d]/40 dark:border-[#e86a3d]/40' : 'border-teal-100 dark:border-teal-900/60')}>
          <NekbaarAgentMoment kind="success" variant="inline" size={48} announce={false} language={isEn ? 'en' : 'ar'} profile={agentProfile} motionEnabled={motionEnabled} message={isPreviewCatalog
            ? (isEn ? 'Nice one! Added to the preview basket.' : 'برافو عليك! اتضاف لسلة المعاينة.')
            : (isEn ? 'Nice one! Added to your basket.' : 'برافو عليك! اتضاف للسلة.')} />
        </div>
      )}
    </div>
  );
};
