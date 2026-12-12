import React, { useEffect, useRef, useState } from 'react';
import {
  CommercialCatalogItem,
  CurrencyCode,
  LanguageCode,
  convertCatalogPrice,
  formatCurrency,
} from '../domain/familySpaceCore';

export interface MarketplaceCategory {
  id: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  badgeAr: string;
  badgeEn: string;
  emoji: string;
  imageUrl: string;
  matchCategories: readonly string[];
}

interface NekbaarMarketplaceExperienceProps {
  language: LanguageCode;
  currency: CurrencyCode;
  city: string;
  categories: readonly MarketplaceCategory[];
  activeCategory: MarketplaceCategory | null;
  items: CommercialCatalogItem[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  segment: 'all' | 'product' | 'service' | 'offer';
  onSegmentChange: (value: 'all' | 'product' | 'service' | 'offer') => void;
  sortBy: 'featured' | 'price-asc' | 'price-desc' | 'rating';
  onSortChange: (value: 'featured' | 'price-asc' | 'price-desc' | 'rating') => void;
  cartCount: number;
  onOpenCart: () => void;
  onOpenCategory: (id: string) => void;
  onBackToAll: () => void;
  onInspect: (item: CommercialCatalogItem) => void;
  onAddToCart: (item: CommercialCatalogItem) => void;
  onBookService: (item: CommercialCatalogItem) => void;
  onSaveWish: (item: CommercialCatalogItem) => void;
  compareIds: number[];
  onToggleCompare: (item: CommercialCatalogItem) => void;
  comparedItems: CommercialCatalogItem[];
  showComparePanel: boolean;
  onToggleComparePanel: () => void;
  getItemGallery: (item: CommercialCatalogItem) => string[];
  isDemoCatalog: boolean;
}

type MarketplaceSort = 'featured' | 'price-asc' | 'price-desc' | 'rating';

interface ReorderEntry {
  id: number;
  count: number;
  lastAddedAt: number;
}

// Reorder memory lives only on this device and only records items the user
// actually added to the cart here. It is never presented as past orders.
const REORDER_STORAGE_KEY = 'nekbaar-marketplace-reorder-v1';

// Visible keyboard focus on every store control. The inset variant is for
// controls inside overflow-hidden cards/tiles, where an offset ring clips.
const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-teal-300 dark:focus-visible:ring-offset-[#142430]';
const FOCUS_RING_INSET = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F766E] dark:focus-visible:ring-teal-300';

// Calm, joy-first store motion only: a light product tilt, one soft
// add-to-cart pulse/fly dot, and a slow breath on the single offer badge.
// Everything here is disabled under prefers-reduced-motion.
const MARKETPLACE_MOTION_CSS = `
.nekbaar-card-tilt{transition:transform .25s ease-out;transform-style:preserve-3d}
.nekbaar-add-fly{animation:nekbaar-add-fly .65s ease-out forwards}
@keyframes nekbaar-add-fly{0%{opacity:0;transform:translateY(0) scale(.7)}20%{opacity:1}100%{opacity:0;transform:translateY(-72px) scale(.45)}}
.nekbaar-add-pulse{animation:nekbaar-add-pulse .5s ease-out 1}
@keyframes nekbaar-add-pulse{0%{transform:scale(1);box-shadow:0 0 0 0 rgba(15,118,110,.35)}55%{transform:scale(1.03)}100%{transform:scale(1);box-shadow:0 0 0 10px rgba(15,118,110,0)}}
.nekbaar-offer-badge{animation:nekbaar-offer-breathe 2.6s ease-in-out infinite}
@keyframes nekbaar-offer-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}
.nekbaar-cart-pop{animation:nekbaar-cart-pop .45s ease-out 1}
@keyframes nekbaar-cart-pop{0%{transform:scale(.7)}55%{transform:scale(1.15)}100%{transform:scale(1)}}
.nekbaar-feedback-in{animation:nekbaar-feedback-in .3s ease-out 1}
@keyframes nekbaar-feedback-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
@media (prefers-reduced-motion: reduce){
.nekbaar-store *,.nekbaar-store *::before,.nekbaar-store *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
}`;

const readReorderEntries = (): ReorderEntry[] => {
  try {
    const raw = window.localStorage.getItem(REORDER_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is ReorderEntry => (
        typeof entry === 'object' && entry !== null
        && Number.isFinite((entry as ReorderEntry).id)
        && Number.isFinite((entry as ReorderEntry).count)
        && Number.isFinite((entry as ReorderEntry).lastAddedAt)
      ))
      .slice(0, 12);
  } catch {
    return [];
  }
};

const writeReorderEntries = (entries: ReorderEntry[]) => {
  try {
    window.localStorage.setItem(REORDER_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Storage may be unavailable (private mode); reorder simply stays in-session.
  }
};

const MarketplaceProductCard: React.FC<{
  item: CommercialCatalogItem;
  currency: CurrencyCode;
  language: LanguageCode;
  image: string;
  isCompared: boolean;
  isDemoCatalog: boolean;
  onInspect: () => void;
  onAction: () => void;
  onSaveWish: () => void;
  onToggleCompare: () => void;
}> = ({ item, currency, language, image, isCompared, isDemoCatalog, onInspect, onAction, onSaveWish, onToggleCompare }) => {
  const isEn = language === 'en';
  const price = convertCatalogPrice(item.priceEGP, item.priceSAR, currency);
  const original = item.originalPriceEGP && item.originalPriceSAR
    ? convertCatalogPrice(item.originalPriceEGP, item.originalPriceSAR, currency)
    : null;
  const isService = item.kind === 'service';
  const [justAdded, setJustAdded] = useState(false);
  const [flyKey, setFlyKey] = useState(0);
  const [tilt, setTilt] = useState<{ rx: number; ry: number } | null>(null);
  const addedTimer = useRef<number | null>(null);
  useEffect(() => () => { if (addedTimer.current) window.clearTimeout(addedTimer.current); }, []);
  const discount = original && original > price ? Math.round((1 - price / original) * 100) : 0;
  // Light 3D tilt (max ~3.5deg): follows mouse/pen, a gentle tap-tilt on
  // touch (no preventDefault, so scrolling is never blocked), and never
  // runs when the user prefers reduced motion.
  const updateTilt = (event: React.PointerEvent<HTMLDivElement>) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.min(0.5, Math.max(-0.5, (event.clientX - rect.left) / rect.width - 0.5));
    const y = Math.min(0.5, Math.max(-0.5, (event.clientY - rect.top) / rect.height - 0.5));
    setTilt({ rx: -y * 7, ry: x * 7 });
  };
  const handleAction = () => {
    onAction();
    if (isService) return;
    setJustAdded(true);
    setFlyKey((key) => key + 1);
    if (addedTimer.current) window.clearTimeout(addedTimer.current);
    addedTimer.current = window.setTimeout(() => setJustAdded(false), 1600);
  };
  // Exactly one badge per card, in honesty-first order: a paid promotion is
  // never hidden behind a discount, and ratings/delivery/seller details live
  // on the details view instead of crowding the card. In the preview catalog
  // the sample discount/offer/new tags are not presented as real claims —
  // the preview chip and closing note qualify the whole catalog instead of
  // repeating a disclaimer on every card — and a sample ad says so.
  const badge = item.isSponsored
    ? { label: isDemoCatalog ? (isEn ? 'Example paid ad' : 'مثال إعلان ممول') : (isEn ? 'Paid promotion' : 'إعلان ممول'), className: 'border border-slate-300 bg-white text-slate-800 dark:border-slate-500 dark:bg-slate-900 dark:text-white' }
    : !isDemoCatalog && discount > 0
      ? { label: `-${discount}%`, className: 'bg-orange-700 text-white' }
      : isService
        ? { label: isEn ? 'Service' : 'خدمة', className: 'bg-teal-700 text-white' }
        : !isDemoCatalog && (item.collectionTag === 'deal' || item.kind === 'offer')
          ? { label: isEn ? 'Offer' : 'عرض', className: 'bg-orange-700 text-white' }
          : !isDemoCatalog && item.collectionTag === 'new'
            ? { label: isEn ? 'New' : 'جديد', className: 'bg-white/95 text-slate-800 dark:bg-slate-900/90 dark:text-white' }
            : null;
  // Fit indicator from current catalog data only: seller age range / age
  // stage, plus how many size variants the listing actually carries.
  const ageLabel = item.ageRange
    ? (/عمر|age/i.test(item.ageRange) ? item.ageRange : `${isEn ? 'Age' : 'العمر'} ${item.ageRange}`)
    : item.ageStage === '0-2' ? (isEn ? 'Age 0–2 years' : 'العمر ٠–٢ سنة')
      : item.ageStage === '2-5' ? (isEn ? 'Age 2–5 years' : 'العمر ٢–٥ سنوات')
        : item.ageStage === '5-8' ? (isEn ? 'Age 5–8 years' : 'العمر ٥–٨ سنوات') : null;
  const sizeCount = (item.variants || []).filter((variant) => /مقاس|size/i.test(variant)).length;
  const fitParts = (isService
    ? [item.serviceDurationMinutes ? (isEn ? `${item.serviceDurationMinutes} min` : `المدة ${item.serviceDurationMinutes} دقيقة`) : null]
    : [ageLabel, sizeCount > 0 ? (isEn ? (sizeCount === 1 ? '1 size available' : `${sizeCount} sizes available`) : `${sizeCount} مقاس متاح`) : null]
  ).filter(Boolean) as string[];
  const meta = fitParts.join(' · ') || item.categoryLabel;
  const isOfferBadge = !item.isSponsored && !isDemoCatalog && (discount > 0 || item.collectionTag === 'deal' || item.kind === 'offer');

  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-slate-200/90 bg-white shadow-[0_2px_10px_rgba(15,23,42,.04)] transition-shadow duration-200 hover:shadow-[0_8px_22px_rgba(15,23,42,.08)] dark:border-slate-700/70 dark:bg-[#142430]">
      <button type="button" onClick={onInspect} className={`block w-full rounded-t-[20px] text-start ${FOCUS_RING_INSET}`} aria-label={isEn ? `View ${item.nameEn}` : `عرض ${item.name}`}>
        <div
          className="relative aspect-square overflow-hidden bg-slate-100 dark:bg-[#0D1D27]"
          onPointerDown={updateTilt}
          onPointerMove={(event) => { if (event.pointerType !== 'touch') updateTilt(event); }}
          onPointerLeave={() => setTilt(null)}
          onPointerUp={() => setTilt(null)}
          onPointerCancel={() => setTilt(null)}
        >
          <div className="nekbaar-card-tilt h-full w-full" style={tilt ? { transform: `perspective(700px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) scale(1.03)` } : undefined}>
            {image ? <img src={image} alt={isEn ? item.nameEn : item.name} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-5xl">{item.emoji || '🧸'}</div>}
          </div>
          {badge && <span className={'absolute start-2.5 top-2.5 max-w-[calc(100%-1.25rem)] rounded-full px-3 py-1.5 text-xs font-extrabold leading-5 shadow-sm ' + (isOfferBadge ? 'nekbaar-offer-badge ' : '') + badge.className}>{badge.label}</span>}
        </div>
        <div className="space-y-2 p-4 pb-3">
          <h3 className="min-h-[3rem] line-clamp-2 text-sm font-extrabold leading-6 text-slate-900 dark:text-white">{isEn ? item.nameEn : item.name}</h3>
          {meta && (fitParts.length > 0
            ? <p className="flex min-h-7 items-center"><span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-extrabold leading-5 text-teal-900 dark:bg-teal-950/50 dark:text-teal-100"><span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600 dark:bg-teal-300" /><span className="truncate">{meta}</span></span></p>
            : <p className="line-clamp-2 min-h-5 text-xs font-semibold leading-5 text-slate-700 dark:text-slate-200">{meta}</p>)}
          <div className="flex min-h-6 flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-0.5">
            <span className="text-base font-black tabular-nums text-slate-950 dark:text-white">{formatCurrency(price, currency, language)}</span>
            {!isDemoCatalog && original && original > price && <span className="text-xs font-bold text-slate-700 line-through dark:text-slate-200">{formatCurrency(original, currency, language)}</span>}
          </div>
        </div>
      </button>
      {justAdded && flyKey > 0 && <span key={flyKey} aria-hidden="true" className="nekbaar-add-fly pointer-events-none absolute bottom-28 end-8 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[#0F766E] text-sm font-black text-white shadow-lg">✓</span>}
      <div className="mt-auto px-4 pb-2">
        <button type="button" onClick={handleAction} aria-live="polite" className={'min-h-11 w-full rounded-xl px-2 text-[13px] font-extrabold text-white transition-colors duration-200 active:scale-[.97]  ' + FOCUS_RING + ' ' + (justAdded ? 'nekbaar-add-pulse bg-emerald-700' : 'bg-[#0F766E] hover:bg-[#115E59]')}>{isService ? (isEn ? 'Try booking' : 'جرّب الحجز') : justAdded ? (isEn ? 'Added ✓' : 'اتضاف ✓') : (isEn ? 'Add to cart' : 'أضف للسلة')}</button>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 border-t border-slate-100 dark:border-slate-700/60">
          <button type="button" onClick={onSaveWish} aria-label={isEn ? `Save ${item.nameEn} to wishlist` : `أضف ${item.name} للأمنيات`} className={`flex min-h-11 min-w-11 items-center gap-1.5 px-2 text-xs font-bold text-slate-700 transition-colors hover:text-teal-800 dark:text-slate-200 dark:hover:text-teal-200 ${FOCUS_RING}`}><span aria-hidden="true">♡</span> {isEn ? 'Wishlist' : 'الأمنيات'}</button>
          <button type="button" onClick={onToggleCompare} aria-pressed={isCompared} aria-label={isEn ? `Compare ${item.nameEn}` : `قارن ${item.name}`} className={'flex min-h-11 min-w-11 items-center gap-1.5 px-2 text-xs font-bold transition-colors  ' + FOCUS_RING + ' ' + (isCompared ? 'text-teal-800 dark:text-teal-200' : 'text-slate-700 hover:text-teal-800 dark:text-slate-200 dark:hover:text-teal-200')}><span aria-hidden="true">⇄</span> {isCompared ? (isEn ? 'In compare' : 'في المقارنة') : (isEn ? 'Compare' : 'قارن')}</button>
        </div>
      </div>
    </article>
  );
};

export const NekbaarMarketplaceExperience: React.FC<NekbaarMarketplaceExperienceProps> = ({
  language, currency, city, categories, activeCategory, items, searchQuery, onSearchChange,
  segment, onSegmentChange, sortBy, onSortChange, cartCount, onOpenCart, onOpenCategory, onBackToAll,
  onInspect, onAddToCart, onBookService, onSaveWish, compareIds, onToggleCompare, comparedItems,
  showComparePanel, onToggleComparePanel, getItemGallery, isDemoCatalog,
}) => {
  const isEn = language === 'en';
  const visibleItems = activeCategory
    ? items.filter((item) => activeCategory.matchCategories.includes(item.category))
    : items;
  // These tags only choose which listings fill the rail; in the preview
  // catalog the rail is labelled as examples, never as bestsellers,
  // favourites, or recommendations.
  const featured = visibleItems.filter((item) => ['bestseller', 'deal', 'recommended'].includes(item.collectionTag || '')).slice(0, 8);
  // Marketplace merchandising: show a curated rail only on the unfiltered storefront,
  // then keep those same listings out of the main grid to avoid repetitive cards.
  const showFeatured = !activeCategory && segment === 'all' && !searchQuery.trim() && featured.length > 0;
  const featuredItems = showFeatured ? featured.slice(0, 4) : [];
  const featuredIds = new Set(featuredItems.map((item) => item.id));
  const gridItems = showFeatured ? visibleItems.filter((item) => !featuredIds.has(item.id)) : visibleItems;
  const categoryCount = (category: MarketplaceCategory) => items.filter((item) => category.matchCategories.includes(item.category)).length;
  const [reorderEntries, setReorderEntries] = useState<ReorderEntry[]>(readReorderEntries);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [reorderFeedback, setReorderFeedback] = useState('');
  const [reorderFeedbackKey, setReorderFeedbackKey] = useState(0);
  const [reorderAddedId, setReorderAddedId] = useState<number | null>(null);
  const reorderAddedTimer = useRef<number | null>(null);
  const reorderFeedbackTimer = useRef<number | null>(null);
  useEffect(() => () => { if (reorderFeedbackTimer.current) window.clearTimeout(reorderFeedbackTimer.current); if (reorderAddedTimer.current) window.clearTimeout(reorderAddedTimer.current); }, []);

  const showReorderFeedback = (message: string) => {
    setReorderFeedback(message);
    setReorderFeedbackKey((key) => key + 1);
    if (reorderFeedbackTimer.current) window.clearTimeout(reorderFeedbackTimer.current);
    reorderFeedbackTimer.current = window.setTimeout(() => setReorderFeedback(''), 2200);
  };

  const rememberAddedItems = (addedItems: CommercialCatalogItem[]) => {
    const now = Date.now();
    setReorderEntries((previous) => {
      const next = [...previous];
      addedItems.forEach((item) => {
        const existingIndex = next.findIndex((entry) => entry.id === item.id);
        if (existingIndex >= 0) {
          next[existingIndex] = { ...next[existingIndex], count: next[existingIndex].count + 1, lastAddedAt: now };
        } else {
          next.unshift({ id: item.id, count: 1, lastAddedAt: now });
        }
      });
      const trimmed = next
        .sort((a, b) => b.count - a.count || b.lastAddedAt - a.lastAddedAt)
        .slice(0, 12);
      writeReorderEntries(trimmed);
      return trimmed;
    });
  };

  const handleAddToCart = (item: CommercialCatalogItem) => {
    onAddToCart(item);
    rememberAddedItems([item]);
  };

  const handleReorderAll = (list: CommercialCatalogItem[]) => {
    list.forEach((item) => onAddToCart(item));
    rememberAddedItems(list);
    showReorderFeedback(isEn ? 'Added ✓' : 'اتضاف ✓');
  };

  const clearReorderList = () => {
    setReorderEntries([]);
    writeReorderEntries([]);
    showReorderFeedback(isEn ? 'List cleared' : 'مسحنا القائمة');
  };

  // Daily needs rail: only on the unfiltered storefront, where `items` is the
  // full current catalog, so remembered items resolve against real listings.
  const showDailyNeeds = !activeCategory && segment === 'all' && !searchQuery.trim();
  const reorderItems = [...reorderEntries]
    .sort((a, b) => b.count - a.count || b.lastAddedAt - a.lastAddedAt)
    .map((entry) => ({ entry, item: visibleItems.find((candidate) => candidate.id === entry.id) }))
    .filter((row): row is { entry: ReorderEntry; item: CommercialCatalogItem } => Boolean(row.item) && row.item?.kind !== 'service')
    .slice(0, 4);
  const hasReorder = reorderItems.length > 0;
  // No remembered adds yet: suggest recurring daily needs from the current
  // catalog only (daily care + nutrition), never as if they were past orders.
  const recurringSuggestions = hasReorder ? [] : visibleItems
    .filter((item) => item.kind !== 'service' && (item.category === 'essentials' || item.category === 'nutrition') && !featuredIds.has(item.id))
    .slice(0, 4);
  const dailyNeedsItems: { item: CommercialCatalogItem; addedCount: number }[] = hasReorder
    ? reorderItems.map(({ entry, item }) => ({ item, addedCount: entry.count }))
    : recurringSuggestions.map((item) => ({ item, addedCount: 0 }));

  const sortOptions: { id: MarketplaceSort; ar: string; en: string; hintAr: string; hintEn: string }[] = [
    isDemoCatalog
      ? { id: 'featured', ar: 'ترتيب المعاينة', en: 'Preview order', hintAr: 'أمثلة المعاينة بترتيبها الحالي', hintEn: 'Preview examples in their current order' }
      : { id: 'featured', ar: 'المقترح', en: 'Recommended', hintAr: 'بنعرض الاختيارات المقترحة الأول', hintEn: 'Showing recommended picks first' },
    { id: 'price-asc', ar: 'الأرخص', en: 'Cheapest', hintAr: 'بنعرض الأرخص الأول', hintEn: 'Showing cheapest first' },
    { id: 'price-desc', ar: 'الأغلى', en: 'Priciest', hintAr: 'بنعرض الأغلى الأول', hintEn: 'Showing priciest first' },
    // Ratings only sort the real catalog; demo ratings are illustrative.
    ...(!isDemoCatalog ? [{ id: 'rating' as const, ar: 'الأعلى تقييمًا', en: 'Top rated', hintAr: 'بنعرض الأعلى تقييمًا الأول', hintEn: 'Showing top rated first' }] : []),
  ];
  const activeSortHint = sortOptions.find((option) => option.id === sortBy);

  const segments = [
    { id: 'all' as const, ar: 'الكل', en: 'All' },
    { id: 'product' as const, ar: 'المنتجات', en: 'Products' },
    { id: 'service' as const, ar: 'الخدمات', en: 'Services' },
    { id: 'offer' as const, ar: isDemoCatalog ? 'أمثلة العروض' : 'العروض', en: isDemoCatalog ? 'Example offers' : 'Offers' },
  ];

  const getItemImage = (item: CommercialCatalogItem) => {
    const category = categories.find((entry) => entry.matchCategories.includes(item.category));
    return getItemGallery(item)[0] || item.imageUrl || category?.imageUrl || '';
  };

  const renderCard = (item: CommercialCatalogItem) => {
    const image = getItemImage(item);
    return <MarketplaceProductCard
      key={item.id}
      item={item}
      currency={currency}
      language={language}
      image={image}
      isCompared={compareIds.includes(item.id)}
      isDemoCatalog={isDemoCatalog}
      onInspect={() => onInspect(item)}
      onAction={() => item.kind === 'service' ? onBookService(item) : handleAddToCart(item)}
      onSaveWish={() => onSaveWish(item)}
      onToggleCompare={() => onToggleCompare(item)}
    />;
  };

  const emptyState = searchQuery.trim()
    ? {
        icon: '⌕',
        title: isEn ? 'Nothing matches that search' : 'ملقيناش حاجة بالاسم ده',
        body: isEn ? 'Try a shorter word, or clear the search and see everything.' : 'جرّب كلمة أقصر، أو امسح البحث وشوف الكل.',
        action: isEn ? 'Clear search' : 'امسح البحث',
        onAction: () => onSearchChange(''),
      }
    : segment === 'offer'
      ? {
          icon: '％',
          title: isDemoCatalog ? (isEn ? 'No example offers right now' : 'مفيش أمثلة عروض دلوقتي') : (isEn ? 'No offers right now' : 'مفيش عروض دلوقتي'),
          body: isDemoCatalog
            ? (isEn ? 'See all the preview products and services instead.' : 'شوف كل منتجات وخدمات المعاينة بدل كده.')
            : (isEn ? 'Offers change often — meanwhile, see all products and services.' : 'العروض بتتغير على طول، شوف كل المنتجات والخدمات على ما تيجي عروض جديدة.'),
          action: isEn ? 'Show all' : 'عرض الكل',
          onAction: () => onSegmentChange('all'),
        }
      : segment === 'service' || segment === 'product'
        ? {
            icon: segment === 'service' ? '◷' : '▦',
            title: segment === 'service'
              ? (isEn ? 'No services here right now' : 'مفيش خدمات هنا دلوقتي')
              : (isEn ? 'No products here right now' : 'مفيش منتجات هنا دلوقتي'),
            body: isEn ? 'See everything in the store instead.' : 'شوف كل اللي في المتجر بدل كده.',
            action: isEn ? 'Show all' : 'عرض الكل',
            onAction: () => onSegmentChange('all'),
          }
        : activeCategory
          ? {
              icon: '✦',
              title: isEn ? 'This department is empty for now' : 'القسم ده فاضي دلوقتي',
              body: isEn ? 'Have a look at the other departments.' : 'بص على باقي الأقسام، هتلاقي اختيارات تانية.',
              action: isEn ? 'All departments' : 'كل الأقسام',
              onAction: onBackToAll,
            }
          : {
              icon: '✦',
              title: isEn ? 'Nothing here right now' : 'مفيش حاجة هنا دلوقتي',
              body: isEn ? 'Show everything in the store.' : 'اعرض كل اللي في المتجر.',
              action: isEn ? 'Show all' : 'عرض الكل',
              onAction: () => { onSegmentChange('all'); onBackToAll(); },
            };

  return (
    <section data-testid="nekbaar-marketplace-v2" aria-label={isEn ? 'Nekbaar family marketplace' : 'متجر نكبر للأسرة والطفل'} className="nekbaar-store space-y-8 pb-6">
      <style>{MARKETPLACE_MOTION_CSS}</style>
      <header className="relative isolate overflow-hidden rounded-[26px] bg-[#102A35] text-white shadow-[0_14px_38px_rgba(15,42,53,.14)]">
        <img src={activeCategory?.imageUrl || categories[0]?.imageUrl} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-br from-[#071B25]/95 via-[#0B2630]/90 to-[#0D554F]/65" />
        <div className="absolute -end-20 -top-24 h-64 w-64 rounded-full bg-teal-300/15 blur-3xl" />
        <div className="relative grid gap-6 p-5 sm:p-8 lg:grid-cols-[1fr_280px] lg:items-center">
          <div className="min-w-0 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white">📍 {city}</span>
              {isDemoCatalog && <span className="rounded-full border border-amber-200/40 bg-amber-300/15 px-3 py-1.5 text-xs font-bold text-amber-100">{isEn ? 'Preview — illustrative items & prices' : 'معاينة — منتجات وأسعار توضيحية'}</span>}
            </div>
            {activeCategory ? (
              <div className="space-y-2">
                <button type="button" onClick={onBackToAll} className={`inline-flex min-h-11 items-center text-[13px] font-bold text-teal-100 hover:text-white ${FOCUS_RING}`}>← {isEn ? 'All departments' : 'كل الأقسام'}</button>
                <div><h1 className="max-w-2xl text-3xl font-black leading-tight sm:text-4xl">{isEn ? activeCategory.titleEn : activeCategory.titleAr}</h1><p className="mt-2 max-w-xl text-sm leading-7 text-white/90">{isEn ? activeCategory.subtitleEn : activeCategory.subtitleAr}</p></div>
              </div>
            ) : (
              <div><h1 className="max-w-2xl text-[2rem] font-black leading-[1.2] sm:text-[2.8rem]">{isEn ? 'A little more joy in every family day.' : 'كل يوم أحلى… باختيارات تليق بأسرتك.'}</h1><p className="mt-2 max-w-xl text-sm leading-7 text-white/90">{isEn ? 'Discover products, services and experiences for every stage of childhood.' : 'اكتشف منتجات وخدمات وتجارب ترافق طفلك في كل مرحلة.'}</p></div>
            )}
            <div className="flex flex-col gap-2 rounded-2xl border border-white/15 bg-white p-2 shadow-lg sm:flex-row">
              <div className="flex min-w-0 flex-1 items-center gap-2 px-2"><span aria-hidden="true" className="text-xl text-slate-600">⌕</span><input data-testid="storefront-search-input" value={searchQuery} onChange={(event) => onSearchChange(event.target.value)} type="search" placeholder={isEn ? 'Search products or services' : 'ابحث عن منتج أو خدمة'} aria-label={isEn ? 'Search marketplace' : 'ابحث في المتجر'} className={`h-11 min-w-0 flex-1 rounded-lg bg-transparent px-1 text-base font-semibold text-slate-900 outline-none placeholder:text-slate-600 ${FOCUS_RING_INSET}`} />{searchQuery && <button type="button" onClick={() => onSearchChange('')} aria-label={isEn ? 'Clear search' : 'امسح البحث'} className={`flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 ${FOCUS_RING}`}>×</button>}</div>
              <button type="button" onClick={onOpenCart} className={`relative min-h-11 rounded-xl bg-[#0F766E] px-5 text-[13px] font-black text-white transition-colors hover:bg-[#115E59] ${FOCUS_RING}`}>{isEn ? 'Cart' : 'سلة المشتريات'} 🛒{cartCount > 0 && <span key={cartCount} className="ms-2 inline-block nekbaar-cart-pop rounded-full bg-white px-2 py-0.5 text-xs font-extrabold text-teal-800">{cartCount}</span>}</button>
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="relative overflow-hidden rounded-[22px] border border-white/15 bg-white/10 p-2.5 backdrop-blur-sm">
              <img src={activeCategory?.imageUrl || categories.find((entry) => entry.id === 'toys')?.imageUrl || categories[0]?.imageUrl} alt="" className="h-[220px] w-full rounded-[16px] object-cover" />
            </div>
          </div>
        </div>
      </header>

      {showDailyNeeds && dailyNeedsItems.length > 0 && (
        <section data-testid="marketplace-daily-needs" className="space-y-3 rounded-[22px] border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_3px_14px_rgba(15,23,42,.045)] dark:border-slate-700/70 dark:bg-[#142430]" aria-label={isEn ? 'Reorder and recurring needs' : 'إعادة الطلب والاحتياجات المتكررة'}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-black text-slate-900 dark:text-white">{hasReorder ? (isEn ? 'Add it again in one tap' : 'أضفه تاني بضغطة واحدة') : isDemoCatalog ? (isEn ? 'Everyday-needs examples' : 'أمثلة لاحتياجات يومية') : (isEn ? 'Needs that come back every day' : 'حاجات بتحتاجها على طول')}</h2>
              <p className="mt-1 max-w-xl text-[13px] leading-6 text-slate-700 dark:text-slate-200">
                {hasReorder
                  ? (isDemoCatalog
                    ? (isEn ? 'Demo: items you added on this device — not past orders.' : 'تجريبي: حاجات ضفتها على الجهاز ده — مش طلبات سابقة.')
                    : (isEn ? 'Items you added to the cart before on this device.' : 'حاجات ضفتها للسلة قبل كده على الجهاز ده.'))
                  : (isDemoCatalog
                    ? (isEn ? 'Suggestions from the demo catalog — not past orders.' : 'اقتراحات من الكتالوج التجريبي — مش طلبات سابقة.')
                    : (isEn ? 'Daily care and nutrition picks from the current catalog.' : 'اختيارات عناية وتغذية يومية من الكتالوج الحالي.'))}
              </p>
            </div>
            {hasReorder && (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button type="button" onClick={() => handleReorderAll(dailyNeedsItems.map(({ item }) => item))} className={`min-h-11 rounded-xl bg-[#0F766E] px-4 text-[13px] font-extrabold text-white transition hover:bg-[#115E59] active:scale-[.97] ${FOCUS_RING}`}>{isEn ? 'Add all to cart' : 'أضف الكل للسلة'}</button>
                <button type="button" onClick={clearReorderList} className={`min-h-11 rounded-xl border border-slate-300 px-3 text-[13px] font-bold text-slate-700 transition hover:border-rose-300 hover:text-rose-700 dark:border-slate-500 dark:text-slate-200 ${FOCUS_RING}`}>{isEn ? 'Clear list' : 'امسح القائمة'}</button>
              </div>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {dailyNeedsItems.map(({ item, addedCount }) => {
              const image = getItemImage(item);
              return (
                <div key={item.id} className="flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-2.5 dark:border-slate-700/60 dark:bg-slate-800/40">
                  <button type="button" onClick={() => onInspect(item)} aria-label={isEn ? `View ${item.nameEn}` : `عرض ${item.name}`} className={`group flex min-h-11 min-w-[180px] flex-1 items-center gap-3 rounded-xl text-start ${FOCUS_RING}`}>
                    {image
                      ? <img src={image} alt="" loading="lazy" decoding="async" className="h-12 w-12 shrink-0 rounded-xl object-cover transition-transform duration-200 motion-safe:group-hover:scale-105" />
                      : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-2xl dark:bg-[#142430]" aria-hidden="true">{item.emoji || '🧸'}</span>}
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-[13px] font-extrabold leading-5 text-slate-900 dark:text-white">{isEn ? item.nameEn : item.name}</span>
                      <span className="mt-0.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                        {formatCurrency(convertCatalogPrice(item.priceEGP, item.priceSAR, currency), currency, language)}
                        {addedCount > 1
                          ? ` · ${isEn ? `added ${addedCount} times` : `ضفته ${addedCount} مرات`}`
                          : addedCount === 1
                            ? ` · ${isEn ? 'added before' : 'ضفته قبل كده'}`
                            : ''}
                      </span>
                    </span>
                  </button>
                  <button type="button" onClick={() => { handleAddToCart(item); setReorderAddedId(item.id); if (reorderAddedTimer.current) window.clearTimeout(reorderAddedTimer.current); reorderAddedTimer.current = window.setTimeout(() => setReorderAddedId(null), 1600); showReorderFeedback(isEn ? 'Added ✓' : 'اتضاف ✓'); }} aria-label={hasReorder ? (isEn ? `Add ${item.nameEn} again` : `أضف ${item.name} تاني`) : (isEn ? `Add ${item.nameEn} to cart` : `أضف ${item.name} للسلة`)} className={`min-h-11 shrink-0 rounded-xl px-4 text-xs font-extrabold text-white transition hover:bg-[#115E59] active:scale-[.97] max-[420px]:w-full ${FOCUS_RING} ${reorderAddedId === item.id ? 'nekbaar-add-pulse bg-emerald-700' : 'bg-[#0F766E]'}`}>
                    {reorderAddedId === item.id ? (isEn ? 'Added ✓' : 'اتضاف ✓') : hasReorder ? (isEn ? 'Add again' : 'أضف تاني') : (isEn ? 'Add to cart' : 'أضف للسلة')}
                  </button>
                </div>
              );
            })}
          </div>
          {reorderFeedback && <p key={reorderFeedbackKey} role="status" className="nekbaar-feedback-in text-[13px] font-extrabold text-teal-800 dark:text-teal-200">{reorderFeedback}</p>}
        </section>
      )}

      {!activeCategory && (
        <section className="space-y-3">
          <h2 className="text-lg font-black text-slate-900 dark:text-white">{isEn ? 'Shop by need' : 'تسوّق حسب احتياجك'}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {(showAllCategories ? categories : categories.slice(0, 8)).map((category) => {
              const count = categoryCount(category);
              return <button key={category.id} type="button" onClick={() => onOpenCategory(category.id)} className={`group relative min-h-[112px] overflow-hidden rounded-[18px] bg-slate-900 text-start shadow-sm transition-shadow duration-200 hover:shadow-lg sm:min-h-[128px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-white`}>
                <img src={category.imageUrl} alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover opacity-90 transition-transform duration-300 motion-safe:group-hover:scale-[1.03]" />
                <span className="absolute inset-0 bg-gradient-to-t from-[#07131B]/95 via-[#07131B]/40 to-transparent" />
                <span className="relative flex h-full min-h-[112px] flex-col justify-end p-3.5 sm:min-h-[128px]"><span className="block text-sm font-black leading-6 text-white">{isEn ? category.badgeEn : category.badgeAr}</span><span className="mt-0.5 block text-xs font-semibold text-white">{count} {isDemoCatalog ? (isEn ? (count === 1 ? 'example' : 'examples') : count === 1 ? 'مثال' : 'أمثلة') : (isEn ? 'items' : count === 1 ? 'اختيار' : 'اختيارات')}</span></span>
              </button>;
            })}
          </div>
          {categories.length > 8 && (
            <button type="button" aria-expanded={showAllCategories} onClick={() => setShowAllCategories((value) => !value)} className={`min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-[13px] font-extrabold text-teal-800 transition hover:border-teal-500 dark:border-slate-600 dark:bg-[#142430] dark:text-teal-200 ${FOCUS_RING}`}>
              {showAllCategories ? (isEn ? 'Show fewer departments' : 'أقسام أقل') : (isEn ? `Show all ${categories.length} departments` : `شوف كل الأقسام (${categories.length})`)}
            </button>
          )}
        </section>
      )}


      {showFeatured && (
        <section className="space-y-3" aria-label={isDemoCatalog ? (isEn ? 'Preview examples' : 'أمثلة من المعاينة') : (isEn ? 'Featured family picks' : 'اختيارات نكبر المميزة')}>
          <div className="flex items-end justify-between gap-3"><div><h2 className="text-lg font-black text-slate-900 dark:text-white">{isDemoCatalog ? (isEn ? 'Preview examples' : 'أمثلة من المعاينة') : (isEn ? 'Family favourites' : 'اختيارات تستاهل التجربة')}</h2></div></div>
          <div className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-3 pt-1">{featuredItems.map((item) => <div key={item.id} className="w-[min(76vw,250px)] shrink-0 snap-start sm:w-[250px]">{renderCard(item)}</div>)}</div>
        </section>
      )}

      <section className="space-y-3">
        <div className="space-y-3">
          <h2 className="text-lg font-black text-slate-900 dark:text-white">{isEn ? 'Browse the marketplace' : 'كل المنتجات والخدمات'}</h2>
          <div className="flex flex-col gap-3">
            <div className="flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-full bg-slate-100 p-1 dark:bg-slate-800">
              {segments.map((tab) => <button key={tab.id} type="button" onClick={() => onSegmentChange(tab.id)} aria-pressed={segment === tab.id} className={'min-h-11 rounded-full px-4 text-[13px] font-extrabold transition-colors  ' + FOCUS_RING + ' ' + (segment === tab.id ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white')}>{isEn ? tab.en : tab.ar}</button>)}
            </div>
            <div className="flex flex-col gap-1.5">
              <div data-testid="marketplace-sort" role="group" aria-label={isEn ? 'Sort products' : 'رتّب المنتجات'} className="flex flex-wrap items-center gap-1.5">
                <span className="text-[13px] font-extrabold text-slate-700 dark:text-slate-200">{isEn ? 'Sort:' : 'رتّب حسب:'}</span>
                {sortOptions.map((option) => (
                  <button key={option.id} type="button" data-sort-value={option.id} aria-pressed={sortBy === option.id} onClick={() => onSortChange(option.id)} className={'min-h-11 rounded-full px-4 text-[13px] font-extrabold transition active:scale-[.97]  ' + FOCUS_RING + ' ' + (sortBy === option.id ? 'bg-teal-700 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-teal-50 hover:text-teal-800 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-teal-950/50 dark:hover:text-teal-200')}>
                    {isEn ? option.en : option.ar}
                  </button>
                ))}
              </div>
              {activeSortHint && <p aria-live="polite" className="sr-only">{isEn ? activeSortHint.hintEn : activeSortHint.hintAr}</p>}
            </div>
          </div>
        </div>
        <p className="border-b border-slate-200 pb-2 text-[13px] font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">{gridItems.length + featuredItems.length} {isEn ? 'results' : gridItems.length + featuredItems.length === 1 ? 'نتيجة' : 'نتائج'}</p>
        {gridItems.length + featuredItems.length > 0 ? (gridItems.length > 0 ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{gridItems.slice(0, 32).map(renderCard)}</div> : null) : <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center dark:border-slate-600 dark:bg-[#142430]"><span aria-hidden="true" className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-2xl text-teal-700 dark:bg-teal-950/40 dark:text-teal-300">{emptyState.icon}</span><h3 className="mt-4 text-lg font-black text-slate-900 dark:text-white">{emptyState.title}</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-7 text-slate-700 dark:text-slate-200">{emptyState.body}</p><button type="button" onClick={emptyState.onAction} className={`mt-5 min-h-11 rounded-xl bg-[#0F766E] px-7 text-sm font-extrabold text-white transition hover:bg-[#115E59] active:scale-[.97] ${FOCUS_RING}`}>{emptyState.action}</button></div>}
      </section>


      {showComparePanel && (
        <section data-testid="marketplace-compare-tray" className="rounded-2xl border border-teal-200 bg-teal-50/70 p-3 dark:border-teal-900/60 dark:bg-teal-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h3 className="text-base font-black text-slate-900 dark:text-white">{isEn ? 'Compare selected items' : 'مقارنة اختياراتك'}</h3><p className="mt-0.5 text-[13px] font-semibold text-slate-700 dark:text-slate-200">{isEn ? 'Choose up to three items' : 'اختار لحد ٣ منتجات للمقارنة'}</p></div>
            <button type="button" onClick={onToggleComparePanel} className={`min-h-11 rounded-lg border border-teal-300 px-3 text-[13px] font-bold text-teal-900 dark:border-teal-700 dark:text-teal-100 ${FOCUS_RING}`}>{isEn ? 'Hide' : 'إخفاء'}</button>
          </div>
          {comparedItems.length ? <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">{comparedItems.map((item) => <div key={item.id} className="flex min-w-0 items-center gap-2 rounded-xl bg-white p-2 dark:bg-[#142430]"><span className="min-w-0 flex-1 break-words text-[13px] font-bold leading-5 text-slate-800 dark:text-slate-100">{isEn ? item.nameEn : item.name}</span><span className="shrink-0 text-[13px] font-black text-teal-800 dark:text-teal-200">{formatCurrency(convertCatalogPrice(item.priceEGP, item.priceSAR, currency), currency, language)}</span><button type="button" onClick={() => onToggleCompare(item)} aria-label={isEn ? `Remove ${item.nameEn} from comparison` : `إزالة ${item.name} من المقارنة`} className={`min-h-11 min-w-11 rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700 ${FOCUS_RING}`}>×</button></div>)}</div> : <p className="mt-3 text-[13px] leading-6 text-slate-700 dark:text-slate-200">{isEn ? 'Tap Compare on any product and it will show up here.' : 'دوس «قارن» على أي منتج وهيظهر هنا.'}</p>}
        </section>
      )}

      {isDemoCatalog && <p className="rounded-xl border border-dashed border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-6 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-200">🧪 {isEn ? 'Preview only: items, imagery and prices are illustrative — no real payment, delivery, or booking here.' : 'معاينة فقط: المنتجات والصور والأسعار توضيحية، ومفيش دفع أو توصيل أو حجز فعلي هنا.'}</p>}
    </section>
  );
};
