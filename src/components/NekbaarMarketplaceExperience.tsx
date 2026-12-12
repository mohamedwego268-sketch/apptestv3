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
  isDemoCatalog: boolean;
  isCompared: boolean;
  onInspect: () => void;
  onAction: () => void;
  onSaveWish: () => void;
  onToggleCompare: () => void;
}> = ({ item, currency, language, image, isDemoCatalog, isCompared, onInspect, onAction, onSaveWish, onToggleCompare }) => {
  const isEn = language === 'en';
  const price = convertCatalogPrice(item.priceEGP, item.priceSAR, currency);
  const original = item.originalPriceEGP && item.originalPriceSAR
    ? convertCatalogPrice(item.originalPriceEGP, item.originalPriceSAR, currency)
    : null;
  const isService = item.kind === 'service';
  const [justAdded, setJustAdded] = useState(false);
  const addedTimer = useRef<number | null>(null);
  useEffect(() => () => { if (addedTimer.current) window.clearTimeout(addedTimer.current); }, []);
  const discount = original && original > price ? Math.round((1 - price / original) * 100) : 0;
  const handleAction = () => {
    onAction();
    if (isService) return;
    setJustAdded(true);
    if (addedTimer.current) window.clearTimeout(addedTimer.current);
    addedTimer.current = window.setTimeout(() => setJustAdded(false), 1600);
  };
  // One offer signal per card: the discount % replaces the generic offer badge.
  const badge = item.collectionTag === 'deal' && discount === 0
    ? (isEn ? 'OFFER' : 'عرض')
    : item.collectionTag === 'bestseller'
      ? (isEn ? 'PREVIEW PICK' : 'مثال للمعاينة')
      : item.collectionTag === 'new'
        ? (isEn ? 'NEW' : 'جديد')
        : '';

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-slate-200/90 bg-white shadow-[0_3px_14px_rgba(15,23,42,.045)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_12px_28px_rgba(15,23,42,.10)] dark:border-slate-700/70 dark:bg-[#142430]">
      <button type="button" onClick={onInspect} className="block w-full text-start" aria-label={isEn ? `View ${item.nameEn}` : `عرض ${item.name}`}>
        <div className="relative aspect-square overflow-hidden bg-slate-100 dark:bg-[#0D1D27]">
          {image ? <img src={image} alt={isEn ? item.nameEn : item.name} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.045]" /> : <div className="flex h-full items-center justify-center text-5xl">{item.emoji || '🧸'}</div>}
          <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-950/25 to-transparent" />
          {badge && <span className="absolute start-2.5 top-2.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-black text-slate-800 shadow-sm dark:bg-slate-900/90 dark:text-white">{badge}</span>}
          {discount > 0 && <span className="absolute end-2.5 top-2.5 rounded-full bg-orange-700 px-2.5 py-1 text-[10px] font-black text-white shadow-sm">-{discount}%</span>}
          {isService && <span className="absolute bottom-2.5 end-2.5 rounded-full bg-teal-700 px-2.5 py-1 text-[10px] font-extrabold text-white shadow-sm">{isEn ? 'SERVICE' : 'خدمة'}</span>}
          {item.kind === 'offer' && discount === 0 && item.collectionTag !== 'deal' && <span className="absolute bottom-2.5 end-2.5 rounded-full bg-orange-700 px-2.5 py-1 text-[10px] font-extrabold text-white shadow-sm">{isEn ? 'DEAL' : 'عرض خاص'}</span>}
        </div>
        <div className="space-y-2 p-3">
          <div className="flex min-h-4 items-center justify-between gap-2">
            <span className="truncate text-[10px] font-extrabold tracking-wide text-teal-700 dark:text-teal-300">{item.partnerBrand || item.categoryLabel}</span>
            {(item.ageRange || item.ageStage) && <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">{item.ageRange || (item.ageStage === '0-2' ? (isEn ? '0–2 years' : '٠–٢ سنة') : item.ageStage === '2-5' ? (isEn ? '2–5 years' : '٢–٥ سنوات') : (isEn ? '5–8 years' : '٥–٨ سنوات'))}</span>}
          </div>
          <h3 className="min-h-[2.5rem] line-clamp-2 text-[12px] font-extrabold leading-[1.35rem] text-slate-900 dark:text-white">{isEn ? item.nameEn : item.name}</h3>
          <div className="flex min-h-6 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-[14px] font-black tabular-nums text-slate-950 dark:text-white">{formatCurrency(price, currency, language)}</span>
            {original && original > price && <span className="text-[11px] font-bold text-slate-500 line-through dark:text-slate-400">{formatCurrency(original, currency, language)}</span>}
          </div>
          <div className="flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-bold text-slate-600 dark:text-slate-300">
            {isDemoCatalog ? <span className="text-amber-800 dark:text-amber-200">{isEn ? 'Illustrative rating' : 'تقييم توضيحي'}</span> : Number(item.rating) > 0 && <span className="text-amber-800 dark:text-amber-200"><span aria-hidden="true">★</span> {item.rating}{item.reviewCount ? ` (${item.reviewCount})` : ''}</span>}
            {!isService && (isEn ? item.deliveryEstimateEn : item.deliveryEstimateAr) && <span><span aria-hidden="true">🚚</span> {isDemoCatalog ? (isEn ? 'Demo delivery estimate' : 'تقدير توصيل تجريبي') : (isEn ? item.deliveryEstimateEn : item.deliveryEstimateAr)}</span>}
            {item.isSponsored && <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">{isEn ? 'Paid promotion' : 'إعلان ممول'}</span>}
          </div>
          {isService && item.serviceDurationMinutes ? <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">{isEn ? `${item.serviceDurationMinutes} min` : `المدة ${item.serviceDurationMinutes} دقيقة`}</p> : null}
          {!isDemoCatalog && item.sellerName && <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">{isEn ? 'By' : 'بواسطة'} {item.sellerName}</p>}
        </div>
      </button>
      <div className="mt-auto border-t border-slate-100 px-3 py-2.5 dark:border-slate-700/70">
        <div className="mb-2 flex items-center gap-2">
          <button type="button" onClick={onSaveWish} aria-label={isEn ? 'Save to wishlist' : 'أضف للأمنيات'} title={isEn ? 'Save to wishlist' : 'أضف للأمنيات'} className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 text-[10px] font-extrabold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/20 dark:text-rose-300">♡ <span>{isEn ? 'Wishlist' : 'الأمنيات'}</span></button>
          <button type="button" onClick={onToggleCompare} aria-pressed={isCompared} className={'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-[10px] font-extrabold transition-colors ' + (isCompared ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/30 dark:text-teal-200' : 'border-slate-200 text-slate-600 hover:border-teal-500 dark:border-slate-600 dark:text-slate-300')}>⇄ <span>{isCompared ? (isEn ? 'In compare' : 'في المقارنة') : (isEn ? 'Compare' : 'قارن')}</span></button>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onInspect} className="min-h-11 flex-1 rounded-xl border border-slate-200 text-[11px] font-extrabold text-slate-700 transition-colors hover:border-teal-500 hover:text-teal-700 dark:border-slate-600 dark:text-slate-200">{isEn ? 'Details' : 'التفاصيل'}</button>
          <button type="button" onClick={handleAction} aria-live="polite" className={'min-h-11 flex-[1.2] rounded-xl px-2 text-[11px] font-extrabold text-white transition-all duration-300 active:scale-[.97] ' + (justAdded ? 'bg-emerald-700' : 'bg-[#0D9488] hover:bg-[#0F766E]')}>{isService ? (isEn ? 'Try booking' : 'جرّب الحجز') : justAdded ? (isEn ? 'Added ✓' : 'اتضاف ✓') : (isEn ? 'Add to cart' : 'أضف للسلة')}</button>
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
  const featured = visibleItems.filter((item) => ['bestseller', 'deal', 'recommended'].includes(item.collectionTag || '')).slice(0, 8);
  // Marketplace merchandising: show a curated rail only on the unfiltered storefront,
  // then keep those same listings out of the main grid to avoid repetitive cards.
  const showFeatured = !activeCategory && segment === 'all' && !searchQuery.trim() && featured.length > 0;
  const featuredItems = showFeatured ? featured.slice(0, 4) : [];
  const featuredIds = new Set(featuredItems.map((item) => item.id));
  const gridItems = showFeatured ? visibleItems.filter((item) => !featuredIds.has(item.id)) : visibleItems;
  const categoryCount = (category: MarketplaceCategory) => items.filter((item) => category.matchCategories.includes(item.category)).length;
  const [reorderEntries, setReorderEntries] = useState<ReorderEntry[]>(readReorderEntries);
  const [reorderFeedback, setReorderFeedback] = useState('');
  const reorderFeedbackTimer = useRef<number | null>(null);
  useEffect(() => () => { if (reorderFeedbackTimer.current) window.clearTimeout(reorderFeedbackTimer.current); }, []);

  const showReorderFeedback = (message: string) => {
    setReorderFeedback(message);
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
    showReorderFeedback(isEn ? 'All added to cart ✓' : 'أضفنا الكل للسلة ✓');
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
    { id: 'featured', ar: 'المقترح', en: 'Recommended', hintAr: 'بنعرض الاختيارات المقترحة الأول', hintEn: 'Showing recommended picks first' },
    { id: 'price-asc', ar: 'الأرخص', en: 'Cheapest', hintAr: 'بنعرض الأرخص الأول', hintEn: 'Showing cheapest first' },
    { id: 'price-desc', ar: 'الأغلى', en: 'Priciest', hintAr: 'بنعرض الأغلى الأول', hintEn: 'Showing priciest first' },
    // Ratings only sort the real catalog; demo ratings are illustrative.
    ...(!isDemoCatalog ? [{ id: 'rating' as const, ar: 'الأعلى تقييمًا', en: 'Top rated', hintAr: 'بنعرض الأعلى تقييمًا الأول', hintEn: 'Showing top rated first' }] : []),
  ];
  const activeSortHint = sortOptions.find((option) => option.id === sortBy);

  const segments = [
    { id: 'all' as const, ar: 'الكل', en: 'All', icon: '✦' },
    { id: 'product' as const, ar: 'المنتجات', en: 'Products', icon: '▦' },
    { id: 'service' as const, ar: 'الخدمات', en: 'Services', icon: '◷' },
    { id: 'offer' as const, ar: 'العروض', en: 'Offers', icon: '％' },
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
      isDemoCatalog={isDemoCatalog}
      isCompared={compareIds.includes(item.id)}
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
          title: isEn ? 'No offers right now' : 'مفيش عروض دلوقتي',
          body: isEn ? 'Offers change often — meanwhile, see all products and services.' : 'العروض بتتغير على طول، شوف كل المنتجات والخدمات على ما تيجي عروض جديدة.',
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
    <section data-testid="nekbaar-marketplace-v2" aria-label={isEn ? 'Nekbaar family marketplace' : 'متجر نكبر للأسرة والطفل'} className="space-y-8 pb-6">
      <header className="relative isolate overflow-hidden rounded-[26px] bg-[#102A35] text-white shadow-[0_14px_38px_rgba(15,42,53,.14)]">
        <img src={activeCategory?.imageUrl || categories[0]?.imageUrl} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-br from-[#071B25]/95 via-[#0B2630]/90 to-[#0D554F]/65" />
        <div className="absolute -end-20 -top-24 h-64 w-64 rounded-full bg-teal-300/15 blur-3xl" />
        <div className="relative grid gap-5 p-5 sm:p-7 lg:grid-cols-[1fr_310px] lg:items-center">
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[9px] font-black tracking-[.16em] text-teal-100">NEKBAAR MARKET</span>
              <span className="rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-bold text-white/80">📍 {city}</span>
              {isDemoCatalog && <span className="rounded-full border border-amber-200/30 bg-amber-300/10 px-3 py-1.5 text-[9px] font-bold text-amber-100">{isEn ? 'PREVIEW' : 'نسخة معاينة'}</span>}
            </div>
            {activeCategory ? (
              <div className="space-y-2">
                <button type="button" onClick={onBackToAll} className="inline-flex min-h-11 items-center text-[11px] font-bold text-teal-200 hover:text-white">← {isEn ? 'All departments' : 'كل الأقسام'}</button>
                <div><p className="mb-1.5 text-[10px] font-bold tracking-wide text-teal-200">{activeCategory.emoji} {isEn ? 'DEPARTMENT' : 'القسم'}</p><h1 className="max-w-2xl text-3xl font-black leading-tight sm:text-4xl">{isEn ? activeCategory.titleEn : activeCategory.titleAr}</h1><p className="mt-2 max-w-xl text-sm leading-6 text-white/75">{isEn ? activeCategory.subtitleEn : activeCategory.subtitleAr}</p></div>
              </div>
            ) : (
              <div><p className="mb-2 text-[10px] font-bold tracking-wide text-teal-200">{isEn ? 'MADE FOR LITTLE ONES & THE PEOPLE WHO LOVE THEM' : 'كل ما يهم طفلك وأسرتك في مكان واحد'}</p><h1 className="max-w-2xl text-[2rem] font-black leading-[1.2] sm:text-[2.8rem]">{isEn ? 'A little more joy in every family day.' : 'كل يوم أحلى… باختيارات تليق بأسرتك.'}</h1><p className="mt-2 max-w-xl text-[13px] leading-6 text-white/75">{isEn ? 'Discover products, helpful services and experiences for every stage of childhood.' : 'اكتشف منتجات وخدمات وتجارب مختارة ترافق طفلك في كل مرحلة.'}</p></div>
            )}
            <div className="flex flex-col gap-2 rounded-2xl border border-white/15 bg-white p-2 shadow-lg sm:flex-row">
              <div className="flex min-w-0 flex-1 items-center gap-2 px-2"><span className="text-xl text-slate-400">⌕</span><input data-testid="storefront-search-input" value={searchQuery} onChange={(event) => onSearchChange(event.target.value)} type="search" placeholder={isEn ? 'Search products, services and more' : 'ابحث عن منتج أو خدمة أو احتياج للأسرة'} aria-label={isEn ? 'Search marketplace' : 'ابحث في المتجر'} className="h-11 min-w-0 flex-1 bg-transparent text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-400" />{searchQuery && <button type="button" onClick={() => onSearchChange('')} aria-label={isEn ? 'Clear search' : 'امسح البحث'} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800">×</button>}</div>
              <button type="button" onClick={onOpenCart} className="relative min-h-11 rounded-xl bg-[#0D9488] px-5 text-xs font-black text-white transition-colors hover:bg-[#0F766E]">{isEn ? 'Cart' : 'سلة المشتريات'} 🛒{cartCount > 0 && <span key={cartCount} className="ms-2 inline-block animate-[bounce_.45s_ease-out_1] rounded-full bg-white px-1.5 py-0.5 text-[9px] text-teal-800">{cartCount}</span>}</button>
            </div>
            {!activeCategory && (
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label={isEn ? 'Quick needs' : 'احتياجات سريعة'}>
                <span className="text-[10px] font-bold text-white/65">{isEn ? 'Quick needs:' : 'محتاج إيه بسرعة؟'}</span>
                {(isEn ? ['Diapers', 'Cotton', 'Montessori', 'Delivery', 'Nursery'] : ['حفاضات', 'قطن', 'مونتيسوري', 'توصيل', 'حضانة']).map((term) => (
                  <button key={term} type="button" aria-pressed={searchQuery === term} onClick={() => { onSegmentChange('all'); onSearchChange(searchQuery === term ? '' : term); }} className={'min-h-11 rounded-full border px-3 text-[10px] font-extrabold backdrop-blur-sm transition active:scale-[.97] ' + (searchQuery === term ? 'border-white bg-white text-teal-800' : 'border-white/20 bg-white/10 text-white hover:bg-white/20')}>{term}</button>
                ))}
              </div>
            )}
          </div>
          <div className="hidden lg:block">
            <div className="relative overflow-hidden rounded-[22px] border border-white/15 bg-white/10 p-2.5 backdrop-blur-sm">
              <img src={activeCategory?.imageUrl || categories.find((entry) => entry.id === 'toys')?.imageUrl || categories[0]?.imageUrl} alt="" className="h-[205px] w-full rounded-[16px] object-cover" />
              <div className="flex items-center justify-between gap-3 px-2 pb-1 pt-3"><div><p className="text-[9px] font-bold text-teal-200">{isEn ? 'DISCOVER NEKBAAR' : 'اكتشف عالم نكبر'}</p><p className="mt-1 text-xs font-black">{isEn ? 'Little things. Big memories.' : 'تفاصيل صغيرة… وذكريات كبيرة.'}</p></div><span className="text-2xl">✦</span></div>
            </div>
          </div>
        </div>
      </header>

      {showDailyNeeds && dailyNeedsItems.length > 0 && (
        <section data-testid="marketplace-daily-needs" className="space-y-3 rounded-[22px] border border-slate-200/90 bg-white p-4 shadow-[0_3px_14px_rgba(15,23,42,.045)] dark:border-slate-700/70 dark:bg-[#142430]" aria-label={isEn ? 'Reorder and recurring needs' : 'إعادة الطلب والاحتياجات المتكررة'}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[9px] font-black tracking-[.15em] text-teal-700 dark:text-teal-300">{isEn ? 'EVERY DAY' : 'احتياجات كل يوم'}</p>
              <h2 className="mt-1 text-lg font-black text-slate-900 dark:text-white">{hasReorder ? (isEn ? 'Add it again in one tap' : 'أضفه تاني بضغطة واحدة') : (isEn ? 'Needs that come back every day' : 'حاجات بتحتاجها على طول')}</h2>
              <p className="mt-1 max-w-xl text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                {hasReorder
                  ? (isDemoCatalog
                    ? (isEn ? 'Demo: these are items you added to the cart on this device, not real past orders.' : 'تجريبي: دي حاجات ضفتها للسلة هنا على الجهاز ده، مش طلبات حقيقية سابقة.')
                    : (isEn ? 'Items you added to the cart before on this device.' : 'دي حاجات ضفتها للسلة قبل كده على الجهاز ده.'))
                  : (isDemoCatalog
                    ? (isEn ? 'Suggestions from the current demo catalog for daily care and nutrition — not past orders.' : 'اقتراحات من الكتالوج التجريبي الحالي للعناية والتغذية اليومية — مش طلبات سابقة.')
                    : (isEn ? 'Suggestions for daily care and nutrition from the current catalog.' : 'اقتراحات للعناية والتغذية اليومية من الكتالوج الحالي.'))}
              </p>
            </div>
            {hasReorder && (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button type="button" onClick={() => handleReorderAll(dailyNeedsItems.map(({ item }) => item))} className="min-h-11 rounded-xl bg-[#0D9488] px-4 text-[11px] font-extrabold text-white transition hover:bg-[#0F766E] active:scale-[.97]">{isEn ? 'Add all to cart' : 'أضف الكل للسلة'}</button>
                <button type="button" onClick={clearReorderList} className="min-h-11 rounded-xl border border-slate-200 px-3 text-[11px] font-extrabold text-slate-600 transition hover:border-rose-300 hover:text-rose-700 dark:border-slate-600 dark:text-slate-300">{isEn ? 'Clear list' : 'امسح القائمة'}</button>
              </div>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {dailyNeedsItems.map(({ item, addedCount }) => {
              const image = getItemImage(item);
              return (
                <div key={item.id} className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-2.5 dark:border-slate-700/60 dark:bg-slate-800/40">
                  <button type="button" onClick={() => onInspect(item)} aria-label={isEn ? `View ${item.nameEn}` : `عرض ${item.name}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-start">
                    {image
                      ? <img src={image} alt="" loading="lazy" decoding="async" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                      : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-2xl dark:bg-[#142430]" aria-hidden="true">{item.emoji || '🧸'}</span>}
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-[12px] font-extrabold leading-5 text-slate-900 dark:text-white">{isEn ? item.nameEn : item.name}</span>
                      <span className="mt-0.5 block text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {formatCurrency(convertCatalogPrice(item.priceEGP, item.priceSAR, currency), currency, language)}
                        {addedCount > 1
                          ? ` · ${isEn ? `added ${addedCount} times` : `ضفته ${addedCount} مرات`}`
                          : addedCount === 1
                            ? ` · ${isEn ? 'added before' : 'ضفته قبل كده'}`
                            : ` · ${item.categoryLabel}`}
                      </span>
                    </span>
                  </button>
                  <button type="button" onClick={() => { handleAddToCart(item); showReorderFeedback(isEn ? 'Added to cart ✓' : 'اتضاف للسلة ✓'); }} aria-label={hasReorder ? (isEn ? `Add ${item.nameEn} again` : `أضف ${item.name} تاني`) : (isEn ? `Add ${item.nameEn} to cart` : `أضف ${item.name} للسلة`)} className="min-h-11 shrink-0 rounded-xl bg-[#0D9488] px-4 text-[11px] font-extrabold text-white transition hover:bg-[#0F766E] active:scale-[.97]">
                    {hasReorder ? (isEn ? 'Add again' : 'أضف تاني') : (isEn ? 'Add to cart' : 'أضف للسلة')}
                  </button>
                </div>
              );
            })}
          </div>
          <p aria-live="polite" className="min-h-4 text-[11px] font-extrabold text-teal-700 dark:text-teal-300">{reorderFeedback}</p>
        </section>
      )}

      {!activeCategory && (
        <section className="space-y-3">
          <div className="flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.15em] text-teal-700 dark:text-teal-300">{isEn ? 'EXPLORE' : 'اكتشف الأقسام'}</p><h2 className="mt-1 text-lg font-black text-slate-900 dark:text-white">{isEn ? 'Shop by need' : 'تسوّق حسب احتياجك'}</h2></div><span className="text-[10px] font-medium text-slate-400">{categories.length} {isEn ? 'departments' : 'أقسام'}</span></div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => {
              const count = categoryCount(category);
              return <button key={category.id} type="button" onClick={() => onOpenCategory(category.id)} className="group relative min-h-[138px] overflow-hidden rounded-[18px] bg-slate-900 text-start shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg sm:min-h-[158px]">
                <img src={category.imageUrl} alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover opacity-90 transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-[#07131B]/95 via-[#07131B]/25 to-transparent" />
                <span className="relative flex h-full min-h-[138px] flex-col justify-between p-3 sm:min-h-[158px]"><span className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-white/15 text-lg backdrop-blur-sm">{category.emoji}</span><span><span className="block text-[11px] font-black text-white">{isEn ? category.badgeEn : category.badgeAr}</span><span className="mt-1 block text-[9px] font-medium text-white/70">{count} {isEn ? 'items' : count === 1 ? 'اختيار' : 'اختيارات'}</span></span></span>
              </button>;
            })}
          </div>
        </section>
      )}


      {showFeatured && (
        <section className="space-y-3" aria-label={isEn ? 'Featured family picks' : 'اختيارات نكبر المميزة'}>
          <div className="flex items-end justify-between gap-3"><div><p className="text-[9px] font-black tracking-[.15em] text-orange-600 dark:text-orange-300">{isEn ? 'CURATED FOR YOU' : 'اختيارات نكبر'}</p><h2 className="mt-1 text-lg font-black text-slate-900 dark:text-white">{isEn ? 'Family favourites' : 'اختيارات تستاهل التجربة'}</h2></div></div>
          <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2">{featuredItems.map((item) => <div key={item.id} className="w-[min(76vw,250px)] shrink-0 snap-start sm:w-[250px]">{renderCard(item)}</div>)}</div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-[9px] font-black tracking-[.15em] text-teal-700 dark:text-teal-300">{isEn ? 'FIND YOUR MATCH' : 'اختار بسهولة'}</p><h2 className="mt-1 text-lg font-black text-slate-900 dark:text-white">{isEn ? 'Browse the marketplace' : 'كل المنتجات والخدمات'}</h2></div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-col gap-1.5">
              <div data-testid="marketplace-sort" role="group" aria-label={isEn ? 'Sort products' : 'رتّب المنتجات'} className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400">{isEn ? 'Sort:' : 'رتّب حسب:'}</span>
                {sortOptions.map((option) => (
                  <button key={option.id} type="button" data-sort-value={option.id} aria-pressed={sortBy === option.id} onClick={() => onSortChange(option.id)} className={'min-h-11 rounded-full border px-4 text-[11px] font-extrabold transition active:scale-[.97] ' + (sortBy === option.id ? 'border-transparent bg-[#0D9488] text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-teal-500 hover:text-teal-700 dark:border-slate-600 dark:bg-[#142430] dark:text-slate-300')}>
                    {isEn ? option.en : option.ar}
                  </button>
                ))}
              </div>
              {activeSortHint && <p aria-live="polite" className="sr-only">{isEn ? activeSortHint.hintEn : activeSortHint.hintAr}</p>}
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-slate-100 p-1 dark:bg-slate-800">
              {segments.map((tab) => <button key={tab.id} type="button" onClick={() => onSegmentChange(tab.id)} aria-pressed={segment === tab.id} className={'min-h-11 rounded-full px-3.5 text-[11px] font-extrabold transition-colors ' + (segment === tab.id ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white')}>{tab.icon} {isEn ? tab.en : tab.ar}</button>)}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-2 dark:border-slate-700"><span className="text-[10px] text-slate-500 dark:text-slate-400">{gridItems.length + featuredItems.length} {isEn ? 'results' : gridItems.length + featuredItems.length === 1 ? 'نتيجة' : 'نتائج'}</span>{activeCategory && <button type="button" onClick={onBackToAll} className="inline-flex min-h-11 items-center text-[11px] font-bold text-teal-700 dark:text-teal-300">← {isEn ? 'All departments' : 'كل الأقسام'}</button>}</div>
        {gridItems.length + featuredItems.length > 0 ? (gridItems.length > 0 ? <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">{gridItems.slice(0, 32).map(renderCard)}</div> : null) : <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center dark:border-slate-700 dark:bg-[#142430]"><span aria-hidden="true" className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-2xl text-teal-700 dark:bg-teal-950/40 dark:text-teal-300">{emptyState.icon}</span><h3 className="mt-3 text-sm font-black text-slate-900 dark:text-white">{emptyState.title}</h3><p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-600 dark:text-slate-300">{emptyState.body}</p><button type="button" onClick={emptyState.onAction} className="mt-4 min-h-11 rounded-xl bg-[#0D9488] px-6 text-xs font-extrabold text-white transition hover:bg-[#0F766E] active:scale-[.97]">{emptyState.action}</button></div>}
      </section>


      {showComparePanel && (
        <section data-testid="marketplace-compare-tray" className="rounded-2xl border border-teal-200 bg-teal-50/70 p-3 dark:border-teal-900/60 dark:bg-teal-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h3 className="text-sm font-black text-slate-900 dark:text-white">{isEn ? 'Compare selected items' : 'مقارنة اختياراتك'}</h3><p className="text-[10px] text-slate-500 dark:text-slate-400">{isEn ? 'Choose up to three items' : 'اختار لحد ٣ منتجات للمقارنة'}</p></div>
            <button type="button" onClick={onToggleComparePanel} className="min-h-11 rounded-lg border border-teal-200 px-3 text-[11px] font-bold text-teal-800 dark:border-teal-800 dark:text-teal-200">{isEn ? 'Hide' : 'إخفاء'}</button>
          </div>
          {comparedItems.length ? <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">{comparedItems.map((item) => <div key={item.id} className="flex min-w-0 items-center gap-2 rounded-xl bg-white p-2 dark:bg-[#142430]"><span className="min-w-0 flex-1 truncate text-[10px] font-bold text-slate-800 dark:text-slate-100">{isEn ? item.nameEn : item.name}</span><span className="shrink-0 text-[10px] font-black text-teal-700 dark:text-teal-300">{formatCurrency(convertCatalogPrice(item.priceEGP, item.priceSAR, currency), currency, language)}</span><button type="button" onClick={() => onToggleCompare(item)} aria-label={isEn ? 'Remove from comparison' : 'إزالة من المقارنة'} className="min-h-11 min-w-11 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700">×</button></div>)}</div> : <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{isEn ? 'Tap Compare on any product and it will show up here.' : 'دوس «قارن» على أي منتج وهيظهر هنا.'}</p>}
        </section>
      )}

      {isDemoCatalog && <p className="rounded-xl border border-dashed border-amber-200 bg-amber-50 px-3 py-2.5 text-[10px] leading-5 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-200">🧪 {isEn ? 'Preview experience: sample catalog content and imagery are illustrative. No payment or provider booking is processed.' : 'تجربة معاينة: المنتجات والصور المعروضة توضيحية. لا يتم تحصيل أموال أو إرسال حجوزات فعلية.'}</p>}
    </section>
  );
};
