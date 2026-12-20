import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CommercialCatalogItem,
  CurrencyCode,
  LanguageCode,
  convertCatalogPrice,
  formatCurrency,
  isSupportedCurrencyCode,
} from '../domain/familySpaceCore';
import { NekbaarAgentAvatar, NekbaarAgentMoment, useNekbaarAgentProfile } from './NekbaarAgentAvatar';
import {
  HouseholdNeed,
  HouseholdNeedDecision,
  NeedDefinition,
  applyHouseholdNeedDecision,
  assessCartReadiness,
  confirmHouseholdNeedSize,
  createAddToCartIntent,
  createHouseholdNeed,
  evaluateStageNeedsForChild,
  getAgeBand,
  householdNeedKey,
  matchProductsToNeed,
  resolveStageCheckBundle,
  upsertHouseholdNeed,
} from '../domain/storeNeeds';
import {
  EMPTY_STORE_DISCOVERY_FILTERS,
  STORE_AGE_FILTER_OPTIONS,
  activeStoreDiscoveryFilterCount,
  availableNeedGroups,
  availableSizeOptions,
  filterStoreDiscoveryItems,
  storeSellerLabel,
  type StoreDiscoveryFilters,
} from '../domain/storeDiscovery';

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
  /** Demo orders entry from the storefront; absent = button hidden. */
  demoOrdersCount?: number;
  onOpenDemoOrders?: () => void;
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
  /** Optional stage-needs wiring (see StageNeedsCheckPanel). Absent = panel hidden. */
  storeNeedsChildren?: readonly StoreNeedsChildInput[];
  /** Full catalog for need matching; defaults to `items`. */
  storeNeedsItems?: readonly CommercialCatalogItem[];
  /** Variant-aware add for need-matched items; falls back to onAddToCart. */
  onAddNeedToCart?: (item: CommercialCatalogItem, variant?: string) => void;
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
// بيانات المتجر على الجهاز معزولة بنطاق الأسرة: أسرة تانية على نفس
// الجهاز ما تشوفش إعادة طلب/احتياجات أسرة قبلها. من غير نطاق معروف
// بنرجع للمفتاح العام القديم (سلوك المعاينة الحالي).
const scopedStoreStorageKey = (base: string, scope?: string | null): string => {
  const clean = scope?.trim().slice(0, 80);
  return clean ? `${base}:${encodeURIComponent(clean)}` : base;
};

// Visible keyboard focus on every store control. The inset variant is for
// controls inside overflow-hidden cards/tiles, where an offset ring clips.
const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-teal-300 dark:focus-visible:ring-offset-[#142430]';
const FOCUS_RING_INSET = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F766E] dark:focus-visible:ring-teal-300';

// Small, smart companion presence — welcome, daily needs, empty search and
// the add-success moment only; never repeated on product cards. Profile and
// motion come explicitly from Sara's shared context (mother = coral, others
// teal). Daily-needs / empty-search / add-success use NekbaarAgentMoment
// directly; this bubble remains only for the dark store header, where the
// Moment's inline text colour would not read on the dark background.
const StoreCompanion: React.FC<{ message: string }> = ({ message }) => {
  const { profile, motionEnabled } = useNekbaarAgentProfile();
  const isMother = profile === 'mother';
  return (
    <div className="flex min-w-0 items-center gap-3" data-profile={profile}>
      <NekbaarAgentAvatar size={52} mood="welcome" lively profile={profile} motionEnabled={motionEnabled} />
      <p className={'relative min-w-0 rounded-2xl rounded-ss-md px-3.5 py-2 text-[13px] font-extrabold leading-6 text-white border ' + (isMother
        ? 'border-[#e86a3d]/50 bg-[#e86a3d]/20'
        : 'border-white/20 bg-white/10')}>
        {message} <span aria-hidden="true" className="text-amber-300">★</span>
      </p>
    </div>
  );
};

// Calm, joy-first store motion only: a light product tilt and one soft
// add-to-cart pulse (plus cart pop + success moment — no extra fly dot). Offer badges stay still — breathing on every
// offer card at once was the opposite of calm.
// Everything here is disabled under prefers-reduced-motion.
const MARKETPLACE_MOTION_CSS = `
.nekbaar-card-tilt{transition:transform .25s ease-out;transform-style:preserve-3d}
.nekbaar-add-pulse{animation:nekbaar-add-pulse .5s ease-out 1}
@keyframes nekbaar-add-pulse{0%{transform:scale(1);box-shadow:0 0 0 0 rgba(15,118,110,.35)}55%{transform:scale(1.03)}100%{transform:scale(1);box-shadow:0 0 0 10px rgba(15,118,110,0)}}
.nekbaar-cart-pop{animation:nekbaar-cart-pop .45s ease-out 1}
@keyframes nekbaar-cart-pop{0%{transform:scale(.7)}55%{transform:scale(1.15)}100%{transform:scale(1)}}
.nekbaar-feedback-in{animation:nekbaar-feedback-in .3s ease-out 1}
@keyframes nekbaar-feedback-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
/* Calm 3D only: share-card/category tiles lift a breath on hover, never spin. */
.nekbaar-share-card,.nekbaar-category-tile{transition:transform .25s ease-out,box-shadow .25s ease-out;transform-style:preserve-3d}
@media (hover:hover) and (pointer:fine){
.nekbaar-share-card:hover{transform:perspective(700px) rotateX(1.5deg) rotateY(-1.5deg) translateY(-2px)}
.nekbaar-category-tile:hover{transform:perspective(800px) rotateX(1deg) translateY(-2px)}
}
@media (prefers-reduced-motion: reduce){
.nekbaar-store *,.nekbaar-store *::before,.nekbaar-store *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
.nekbaar-store *:active,.nekbaar-store .group:hover img,.nekbaar-store .nekbaar-share-card:hover,.nekbaar-store .nekbaar-category-tile:hover{transform:none!important}
}
/* In-app motion-off (shared context) stops store motion too, not just the avatar. */
.nekbaar-store.nekbaar-motion-off *,.nekbaar-store.nekbaar-motion-off *::before,.nekbaar-store.nekbaar-motion-off *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
.nekbaar-store.nekbaar-motion-off *:active,.nekbaar-store.nekbaar-motion-off .group:hover img,.nekbaar-store.nekbaar-motion-off .nekbaar-share-card:hover,.nekbaar-store.nekbaar-motion-off .nekbaar-category-tile:hover{transform:none!important}`;

// Safe price display: stale/hand-edited catalog rows must not render NaN or
// a negative amount, and an unknown price is shown as unknown, not zero.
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
const formatSafeCatalogPrice = (item: CommercialCatalogItem, currency: CurrencyCode, language: LanguageCode): string => {
  const price = safeCatalogPrice(item.priceEGP, item.priceSAR, currency);
  return price === null ? '—' : formatCurrency(price, currency, language);
};

// Blank/duplicate size entries are not real choices: quick-add and the
// "(+N more)" count only ever see trimmed, unique options.
const cleanVariants = (item: CommercialCatalogItem): string[] => [...new Set(
  (item.variants || []).filter((variant) => typeof variant === 'string' && variant.trim()).map((variant) => variant.trim()),
)];
// Demo imagery is served at w=800/900 even into ~160px cards. For Unsplash
// URLs only, offer smaller widths so phones download card-sized images;
// seller/partner URLs are never rewritten.
const responsiveSrcSet = (url: string): string | undefined => {
  // No w= parameter means no rewrite happened: never claim width
  // descriptors for the identical file.
  if (!/^https:\/\/images\.unsplash\.com\//i.test(url) || !/[?&]w=\d+/.test(url)) return undefined;
  const widths = [320, 480, 800];
  return widths.map((width) => `${url.replace(/([?&])w=\d+/, `$1w=${width}`)} ${width}w`).join(', ');
};
const formatCount = (value: number, language: LanguageCode): string =>
  value.toLocaleString(language === 'en' ? 'en-US' : 'ar-SA');

// Short, honest titles: only the listing's own words, trimmed at a word
// boundary. Nothing is added — no benefit, rating, discount or urgency claim.
const shortHonestTitle = (value: string, maxLength = 54): string => {
  const clean = (value || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  const cut = clean.slice(0, maxLength + 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace >= 24 ? cut.slice(0, lastSpace) : clean.slice(0, maxLength)).trim()}…`;
};

const readReorderEntries = (storageKey: string = REORDER_STORAGE_KEY): ReorderEntry[] => {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<number>();
    return parsed
      .filter((entry): entry is ReorderEntry => (
        typeof entry === 'object' && entry !== null
        && Number.isInteger((entry as ReorderEntry).id) && (entry as ReorderEntry).id > 0
        && Number.isFinite((entry as ReorderEntry).count)
        && Number.isFinite((entry as ReorderEntry).lastAddedAt)
      ))
      // One row per product, sane counts only — a hand-edited or stale
      // local list must not duplicate rows or claim absurd add counts.
      .filter((entry) => !seen.has(entry.id) && seen.add(entry.id))
      .map((entry) => ({ ...entry, count: Math.max(1, Math.min(99, Math.floor(entry.count))), lastAddedAt: Math.min(entry.lastAddedAt, Date.now()) }))
      .slice(0, 12);
  } catch {
    return [];
  }
};

const writeReorderEntries = (entries: ReorderEntry[], storageKey: string = REORDER_STORAGE_KEY) => {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(entries));
  } catch {
    // Storage may be unavailable (private mode); reorder simply stays in-session.
  }
};

// Memoized: typing in search re-renders the storefront, but cards whose
// item/price/compare state did not change should not re-render with it.
// Handlers take the item so the parent can pass stable callbacks.
const MarketplaceProductCard = React.memo(({
  item, currency, language, image, isCompared, isDemoCatalog, motionEnabled,
  onInspect, onAction, onSaveWish, onToggleCompare,
}: {
  item: CommercialCatalogItem;
  currency: CurrencyCode;
  language: LanguageCode;
  image: string;
  isCompared: boolean;
  isDemoCatalog: boolean;
  motionEnabled: boolean;
  onInspect: (item: CommercialCatalogItem) => void;
  onAction: (item: CommercialCatalogItem) => boolean | void;
  onSaveWish: (item: CommercialCatalogItem) => void;
  onToggleCompare: (item: CommercialCatalogItem) => void;
}) => {
  const isEn = language === 'en';
  const price = safeCatalogPrice(item.priceEGP, item.priceSAR, currency);
  const original = safeCatalogPrice(item.originalPriceEGP, item.originalPriceSAR, currency);
  const isService = item.kind === 'service';
  const [justAdded, setJustAdded] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [parentApprovedShare, setParentApprovedShare] = useState(false);
  const [shareFeedback, setShareFeedback] = useState('');
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => { setImageFailed(false); }, [image]);
  const [tilt, setTilt] = useState<{ rx: number; ry: number } | null>(null);
  const addedTimer = useRef<number | null>(null);
  useEffect(() => () => { if (addedTimer.current) window.clearTimeout(addedTimer.current); }, []);
  // A still-priced item is never "-100%": cap the rounded claim at 99.
  const discount = original !== null && price !== null && original > price
    ? Math.min(price > 0 ? 99 : 100, Math.floor((1 - price / original) * 100)) : 0;
  // Light 3D tilt (max ~3.5deg): follows mouse/pen, a gentle tap-tilt on
  // touch (no preventDefault, so scrolling is never blocked), and never
  // runs when the user prefers reduced motion.
  const updateTilt = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!motionEnabled || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.min(0.5, Math.max(-0.5, (event.clientX - rect.left) / rect.width - 0.5));
    const y = Math.min(0.5, Math.max(-0.5, (event.clientY - rect.top) / rect.height - 0.5));
    const next = { rx: -y * 7, ry: x * 7 };
    // Pointermove fires constantly; skip sub-degree updates so the card
    // does not re-render on every pixel of mouse travel.
    if (tilt && Math.abs(tilt.rx - next.rx) < 0.6 && Math.abs(tilt.ry - next.ry) < 0.6) return;
    setTilt(next);
  };
  const handleAction = () => {
    // A blocked double tap must not flash "added" for an add that never ran.
    if (onAction(item) === false || isService) return;
    setJustAdded(true);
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
      ? { label: `-${formatCount(discount, language)}%`, className: 'bg-orange-700 text-white' }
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
  // Remaining choices after the quick-add one, whatever they are called.
  const variants = cleanVariants(item);
  const sizeCount = Math.max(0, variants.length - 1);
  const quickAddSize = variants[0];
  const safeDuration = typeof item.serviceDurationMinutes === 'number' && Number.isFinite(item.serviceDurationMinutes) && item.serviceDurationMinutes > 0 ? Math.round(item.serviceDurationMinutes) : null;
  const fitParts = (isService
    ? [safeDuration ? (isEn ? `${safeDuration} min` : `المدة ${safeDuration.toLocaleString('ar-SA')} دقيقة`) : null]
    : [ageLabel, quickAddSize ? (isEn ? `${/مقاس|size/i.test(quickAddSize) ? 'Size' : 'Size / option'}: ${quickAddSize}${sizeCount > 0 ? ` (+${formatCount(sizeCount, language)} more)` : ''}` : `${/مقاس|size/i.test(quickAddSize) ? 'المقاس' : 'المقاس / الاختيار'}: ${quickAddSize}${sizeCount > 0 ? ` (+${formatCount(sizeCount, language)})` : ''}`) : null]
  ).filter(Boolean) as string[];
  const meta = fitParts.join(' · ') || item.categoryLabel;
  const fullTitle = isEn ? item.nameEn : item.name;
  const displayTitle = shortHonestTitle(fullTitle);
  // Safe share card: product name + a plain family line only. Deliberately
  // no price, discount, rating, seller claim, child data or order detail,
  // and copying happens only after a parent ticks approval — never auto-posted.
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
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-slate-200/90 bg-white shadow-[0_2px_10px_rgba(15,23,42,.04)] transition-shadow duration-200 hover:shadow-[0_8px_22px_rgba(15,23,42,.08)] dark:border-slate-700/70 dark:bg-[#142430]">
      <button type="button" onClick={() => onInspect(item)} aria-label={isEn ? `Details for ${item.nameEn}` : `تفاصيل ${item.name}`} className={`block w-full rounded-t-[20px] text-start ${FOCUS_RING_INSET}`}>
        <div
          className="relative aspect-square overflow-hidden bg-slate-100 dark:bg-[#0D1D27]"
          onPointerDown={updateTilt}
          onPointerMove={(event) => { if (event.pointerType !== 'touch') updateTilt(event); }}
          onPointerLeave={() => setTilt(null)}
          onPointerUp={() => setTilt(null)}
          onPointerCancel={() => setTilt(null)}
        >
          <div className="nekbaar-card-tilt h-full w-full" style={motionEnabled && tilt ? { transform: `perspective(700px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) scale(1.03)` } : undefined}>
            {image && !imageFailed ? <img src={image} srcSet={responsiveSrcSet(image)} sizes="(max-width: 640px) 46vw, 250px" alt="" aria-hidden="true" width={600} height={600} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setImageFailed(true)} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-5xl" aria-hidden="true">{item.emoji || '🧸'}</div>}
          </div>
          {badge && <span className={'absolute start-2.5 top-2.5 max-w-[calc(100%-1.25rem)] break-words rounded-full px-3 py-1.5 text-xs font-extrabold leading-5 shadow-sm ' + badge.className}>{badge.label}</span>}
        </div>
        <div className="space-y-2 p-3 pb-2.5 sm:p-4 sm:pb-3">
          <h3 title={displayTitle !== fullTitle ? fullTitle : undefined} className="min-h-[3rem] line-clamp-2 break-words text-sm font-extrabold leading-6 text-slate-900 dark:text-white">{displayTitle}</h3>
          {meta && (fitParts.length > 0
            ? <p className="flex min-h-7 items-center gap-1.5 text-xs font-extrabold leading-5 text-teal-900 dark:text-teal-100"><span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600 dark:bg-teal-300" /><span className="min-w-0 break-words">{meta}</span></p>
            : <p className="line-clamp-2 min-h-5 text-xs font-semibold leading-5 text-slate-700 dark:text-slate-200">{meta}</p>)}
          {storeSellerLabel(item, { isDemoCatalog, isEn }) && (
            <p className="break-words text-xs font-bold leading-5 text-slate-600 dark:text-slate-300">{storeSellerLabel(item, { isDemoCatalog, isEn })}</p>
          )}
          <div className="flex min-h-6 flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-0.5">
            <span className="min-w-0 break-words text-base font-black tabular-nums text-slate-950 dark:text-white">{price === null ? '—' : formatCurrency(price, currency, language)}</span>
            {!isDemoCatalog && original !== null && price !== null && original > price && <span className="text-xs font-bold text-slate-700 line-through dark:text-slate-200"><span className="sr-only">{isEn ? 'was ' : 'كان '}</span>{formatCurrency(original, currency, language)}</span>}
          </div>
        </div>
      </button>
      <div className="mt-auto px-3 pb-2 sm:px-4">
        <button type="button" onClick={handleAction} aria-label={(justAdded && !isService ? (isEn ? `${item.nameEn} added to cart` : `اتضاف ${item.name} للسلة`) : isService ? (isEn ? `Try booking ${item.nameEn}` : `جرّب حجز ${item.name}`) : isDemoCatalog ? (isEn ? `Add ${item.nameEn} to the preview cart` : `أضف ${item.name} لسلة المعاينة`) : (isEn ? `Add ${item.nameEn} to cart` : `أضف ${item.name} للسلة`)) + (!isService && quickAddSize ? (isEn ? `, size/option ${quickAddSize}` : `، مقاس/اختيار ${quickAddSize}`) : '')} className={'min-h-11 w-full break-words rounded-xl px-2 text-[13px] font-extrabold text-white transition-colors duration-200 active:scale-[.97]  ' + FOCUS_RING + ' ' + (justAdded ? (motionEnabled ? 'nekbaar-add-pulse ' : '') + 'bg-emerald-700' : 'bg-[#0F766E] hover:bg-[#115E59]')}>{isService ? (isEn ? 'Try booking' : 'جرّب الحجز') : justAdded ? (isEn ? 'Added ✓' : 'اتضاف ✓') : (isEn ? 'Add to cart' : 'أضف للسلة')}</button>
        <div className="mt-1 flex items-center justify-between gap-x-1 border-t border-slate-100 dark:border-slate-700/60">
          <button type="button" onClick={() => onSaveWish(item)} aria-label={isEn ? `Save ${item.nameEn} to wishlist` : `أضف ${item.name} للأمنيات`} className={`flex min-h-11 min-w-11 items-center gap-1 px-1.5 text-xs font-bold text-slate-700 transition-colors hover:text-teal-800 dark:text-slate-200 dark:hover:text-teal-200 ${FOCUS_RING}`}><span aria-hidden="true">♡</span><span className="hidden sm:inline">{isEn ? 'Wishlist' : 'الأمنيات'}</span></button>
          <button type="button" onClick={() => onToggleCompare(item)} aria-pressed={isCompared} aria-label={isEn ? `Compare ${item.nameEn}` : `قارن ${item.name}`} className={'flex min-h-11 min-w-11 items-center gap-1 px-1.5 text-xs font-bold transition-colors  ' + FOCUS_RING + ' ' + (isCompared ? 'text-teal-800 dark:text-teal-200' : 'text-slate-700 hover:text-teal-800 dark:text-slate-200 dark:hover:text-teal-200')}><span aria-hidden="true">⇄</span><span className="hidden sm:inline">{isCompared ? (isEn ? 'In compare' : 'في المقارنة') : (isEn ? 'Compare' : 'قارن')}</span></button>
          <button type="button" aria-expanded={shareOpen} onClick={() => { setShareOpen((open) => !open); setParentApprovedShare(false); setShareFeedback(''); }} aria-label={isEn ? `Safe share card for ${item.nameEn}` : `بطاقة مشاركة آمنة لـ${item.name}`} className={`flex min-h-11 min-w-11 items-center gap-1 px-1.5 text-xs font-bold text-slate-700 transition-colors hover:text-teal-800 dark:text-slate-200 dark:hover:text-teal-200 ${FOCUS_RING}`}><span aria-hidden="true">↗</span><span className="hidden sm:inline">{isEn ? 'Share safely' : 'شارك بأمان'}</span></button>
        </div>
        {shareOpen && (
          <div className="nekbaar-feedback-in min-w-0 max-w-full space-y-2.5 pb-2 pt-1">
            <div className="nekbaar-share-card min-w-0 max-w-full rounded-2xl border border-teal-100 bg-teal-50/70 p-3 text-center shadow-sm dark:border-teal-900/60 dark:bg-teal-950/20">
              <p className="text-[11px] font-black text-teal-800 dark:text-teal-200">{isEn ? 'A little Nekbaar moment' : 'لحظة صغيرة من نكبر'} <span aria-hidden="true" className="text-[#e86a3d]">♥</span></p>
              <p className="mt-1 break-words text-[13px] font-extrabold leading-5 text-slate-900 dark:text-white">{displayTitle}</p>
              <p className="mt-1 text-xs font-semibold leading-5 text-slate-700 dark:text-slate-200">{isEn ? 'A family pick we wanted to share with you.' : 'اختيار عائلي حبّينا نشاركه معاكم.'}</p>
            </div>
            <p className="text-[11px] font-semibold leading-5 text-slate-700 dark:text-slate-200">{isEn ? 'No price, rating or child details on this card. Nothing is posted automatically.' : 'البطاقة من غير سعر ولا تقييم ولا بيانات طفل، ومفيش نشر تلقائي.'}</p>
            <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 break-words text-xs font-extrabold leading-5 text-slate-800 dark:text-slate-100">
              <input type="checkbox" checked={parentApprovedShare} onChange={(event) => setParentApprovedShare(event.target.checked)} className="h-5 w-5 shrink-0 accent-[#0F766E]" />
              {isEn ? 'I am the parent and I approve copying this text' : 'أنا ولي الأمر وموافق على نسخ النص ده'}
            </label>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200">
              {isEn ? 'Card text' : 'نص البطاقة'}
              <textarea readOnly rows={3} value={shareText} className={`mt-1 w-full min-w-0 max-w-full resize-none rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold leading-5 text-slate-800 dark:border-slate-600 dark:bg-[#0D1D27] dark:text-slate-100 ${FOCUS_RING}`} />
            </label>
            <button type="button" disabled={!parentApprovedShare} onClick={copyShareText} className={`min-h-11 min-w-11 w-full break-words rounded-xl px-3 text-xs font-extrabold text-white transition disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS_RING} bg-[#0F766E] hover:bg-[#115E59]`}>{isEn ? 'Copy card text' : 'انسخ نص البطاقة'}</button>
            {shareFeedback && <p role="status" aria-live="polite" className="text-[11px] font-bold leading-5 text-teal-800 dark:text-teal-200">{shareFeedback}</p>}
          </div>
        )}
      </div>
    </article>
  );
});


// ---------------------------------------------------------------------------
// Stage needs check (احتياجات المرحلة + حزمة الفحص)
//
// Wiring contract for App (optional props only, nothing breaks without them):
//   storeNeedsChildren: one entry per child with a STABLE householdId +
//   childId and ageMonths computed from the child's real birth date
//   (null when the birth date is unknown — never guess an age).
//   storeNeedsItems (Marketplace only): the FULL current catalog, so need
//   matching is not limited by the active search/category filter.
// Products match a need only when the catalog row explicitly declares
// needKeys (read defensively until the catalog type carries the field).
// No declared needKey = no match = «لسه مفيش منتج مطابق». Decisions and
// confirmed sizes persist on this device only (validated on read, capped,
// no child name/birth stored); adding to cart is not a purchase.
// ---------------------------------------------------------------------------
export interface StoreNeedsChildInput {
  householdId: string;
  childId: string;
  /** Display only; never persisted with the decisions. */
  name?: string;
  /** Completed months from the real birth date; null = unknown. */
  ageMonths: number | null;
}

type CatalogItemWithNeedKeys = CommercialCatalogItem & { needKeys?: unknown };

const declaredNeedKeys = (item: CommercialCatalogItem): string[] => {
  const raw = (item as CatalogItemWithNeedKeys).needKeys;
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((key): key is string => typeof key === 'string' && key.trim().length > 0).map((key) => key.trim().toLowerCase()))].slice(0, 12);
};

const STORE_NEEDS_STORAGE_KEY = 'nekbaar-store-needs-v1';
const NEED_DECISIONS: readonly HouseholdNeedDecision[] = ['unreviewed', 'due', 'deferred', 'still-have', 'not-needed'];

const readStoreNeedRecords = (storageKey: string = STORE_NEEDS_STORAGE_KEY): HouseholdNeed[] => {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const byKey = new Map<string, HouseholdNeed>();
    for (const entry of parsed.slice(0, 400)) {
      if (typeof entry !== 'object' || entry === null) continue;
      const row = entry as Partial<HouseholdNeed>;
      if (typeof row.householdId !== 'string' || typeof row.needKey !== 'string') continue;
      if (!NEED_DECISIONS.includes(row.decision as HouseholdNeedDecision)) continue;
      const deferredUntil = typeof row.deferredUntil === 'string' && Number.isFinite(Date.parse(row.deferredUntil)) ? row.deferredUntil : null;
      try {
        const record = createHouseholdNeed({
          householdId: row.householdId,
          childId: typeof row.childId === 'string' ? row.childId : null,
          scope: row.scope === 'household' ? 'household' : 'child',
          needKey: row.needKey,
          decision: row.decision,
          deferredUntil,
          reviewedAt: typeof row.reviewedAt === 'string' && Number.isFinite(Date.parse(row.reviewedAt)) ? row.reviewedAt : null,
          sizeConfirmed: row.sizeConfirmed === true,
          confirmedSize: typeof row.confirmedSize === 'string' ? row.confirmedSize.slice(0, 60) : null,
        });
        byKey.set(householdNeedKey(record), record);
      } catch {
        // Unknown needKey / missing childId: drop the stale row, keep the rest.
      }
    }
    return [...byKey.values()].slice(0, 200);
  } catch {
    return [];
  }
};

const writeStoreNeedRecords = (records: HouseholdNeed[], storageKey: string = STORE_NEEDS_STORAGE_KEY): boolean => {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(records.slice(0, 200)));
    return true;
  } catch {
    return false; // private mode / quota: decisions stay in-session, we say so.
  }
};

export const StageNeedsCheckPanel: React.FC<{
  language: LanguageCode;
  childrenList: readonly StoreNeedsChildInput[];
  items: readonly CommercialCatalogItem[];
  isDemoCatalog?: boolean;
  onInspect?: (item: CommercialCatalogItem) => void;
  onAddToCart?: (item: CommercialCatalogItem, variant?: string) => void;
}> = ({ language, childrenList, items, isDemoCatalog = false, onInspect, onAddToCart }) => {
  const isEn = language === 'en';
  const validChildren = useMemo(
    () => childrenList.filter((child) => child.householdId?.trim() && child.childId?.trim()),
    [childrenList],
  );
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const child = validChildren.find((entry) => entry.childId === selectedChildId) ?? validChildren[0] ?? null;
  const needsStorageKey = scopedStoreStorageKey(STORE_NEEDS_STORAGE_KEY, validChildren[0]?.householdId);
  const [records, setRecords] = useState<HouseholdNeed[]>(() => readStoreNeedRecords(needsStorageKey));
  const recordsRef = useRef(records);
  const [sizeDrafts, setSizeDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');
  const lastNeedAddRef = useRef(new Map<string, number>());

  const lastNeedsKeyRef = useRef(needsStorageKey);
  useEffect(() => {
    // تبديل أسرة: قرارات الأسرة السابقة ما تفضلش ظاهرة ولا تتكتب فوق الجديدة.
    if (lastNeedsKeyRef.current === needsStorageKey) return;
    lastNeedsKeyRef.current = needsStorageKey;
    const next = readStoreNeedRecords(needsStorageKey);
    recordsRef.current = next;
    setRecords(next);
    setSizeDrafts({});
  }, [needsStorageKey]);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== needsStorageKey) return;
      const next = readStoreNeedRecords(needsStorageKey);
      recordsRef.current = next;
      setRecords(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [needsStorageKey]);

  const persist = (next: HouseholdNeed[]) => {
    recordsRef.current = next;
    setRecords(next);
    if (!writeStoreNeedRecords(next, needsStorageKey)) {
      setFeedback(isEn
        ? 'Saved for this visit only — this browser would not store it on the device.'
        : 'اتحفظت للزيارة دي بس، المتصفح مقدرش يحفظها على الجهاز.');
    }
  };

  const productRefs = useMemo(
    () => items
      .filter((item) => item.kind !== 'service')
      .map((item) => ({ item, ref: { productId: String(item.id), needKeys: declaredNeedKeys(item), sizeOptions: cleanVariants(item) } })),
    [items],
  );

  if (!child) {
    return (
      <section data-testid="stage-needs-check" className="min-w-0 max-w-full rounded-[22px] border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_3px_14px_rgba(15,23,42,.045)] dark:border-slate-700/70 dark:bg-[#142430]" aria-label={isEn ? 'Stage needs check' : 'فحص احتياجات المرحلة'}>
        <h2 className="text-lg font-black text-slate-900 dark:text-white">{isEn ? 'Stage needs check' : 'فحص احتياجات المرحلة'}</h2>
        <p className="mt-1.5 text-[13px] font-semibold leading-6 text-slate-700 dark:text-slate-200">
          {isEn
            ? 'Add a child with a birth date and we will show what is worth checking at this stage — no guessing, no automatic buying.'
            : 'ضيفوا طفل بتاريخ ميلاده وهنعرض اللي يستاهل مراجعة في مرحلته، من غير تخمين ومن غير شراء تلقائي.'}
        </p>
      </section>
    );
  }

  const ageBand = getAgeBand(child.ageMonths);
  const bundle = resolveStageCheckBundle({
    ageMonths: child.ageMonths,
    products: productRefs.map((entry) => entry.ref),
    householdId: child.householdId,
    childId: child.childId,
    householdNeeds: records,
  });
  const evaluated = evaluateStageNeedsForChild({
    householdId: child.householdId,
    childId: child.childId,
    ageMonths: child.ageMonths,
    householdNeeds: records,
  });
  const bundleKeys = new Set(bundle.items.map((item) => item.need.needKey));
  const restNeeds = evaluated.filter((entry) => !bundleKeys.has(entry.need.needKey));
  const dueCount = evaluated.filter((entry) => entry.evaluation.isDue).length;

  const recordFor = (needKey: string): HouseholdNeed =>
    records.find((record) => record.householdId === child.householdId && record.childId === child.childId && record.needKey === needKey)
    ?? createHouseholdNeed({ householdId: child.householdId, childId: child.childId, needKey });

  const decide = (need: NeedDefinition, decision: HouseholdNeedDecision) => {
    const now = new Date();
    const updated = applyHouseholdNeedDecision(recordFor(need.needKey), decision, {
      now,
      deferredUntil: decision === 'deferred' ? new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString() : undefined,
      reviewAt: decision === 'still-have' ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString() : undefined,
    });
    persist(upsertHouseholdNeed(recordsRef.current, updated));
    setFeedback(
      decision === 'due' ? (isEn ? `Marked as needed now: ${need.titleEn}` : `اتعلّمت كمستحقة دلوقتي: ${need.titleAr}`)
        : decision === 'deferred' ? (isEn ? 'Deferred for a week — we will surface it again then.' : 'اتأجلت أسبوع، وهنفكّركم بيها بعدها.')
          : decision === 'still-have' ? (isEn ? 'Good, still covered — we will re-check in a month.' : 'تمام، لسه عندكم، وهنراجعها بعد شهر.')
            : (isEn ? 'Not needed — we will not surface it again in this stage.' : 'مش محتاجينها، ومش هنعرضها تاني في المرحلة دي.'),
    );
  };

  const confirmSize = (need: NeedDefinition) => {
    const size = (sizeDrafts[need.needKey] ?? '').trim();
    if (!size) return;
    persist(upsertHouseholdNeed(recordsRef.current, confirmHouseholdNeedSize(recordFor(need.needKey), size)));
    setFeedback(isEn ? `Size confirmed: ${size}` : `اتأكد المقاس: ${size}`);
  };

  const addMatchedToCart = (need: NeedDefinition, item: CommercialCatalogItem) => {
    const addKey = `${need.needKey}:${item.id}`;
    const now = Date.now();
    if (now - (lastNeedAddRef.current.get(addKey) || 0) < 800) return;
    const result = createAddToCartIntent({
      householdId: child.householdId,
      childId: child.childId,
      need,
      product: { productId: String(item.id), needKeys: declaredNeedKeys(item), sizeOptions: cleanVariants(item) },
      householdNeed: recordFor(need.needKey),
    });
    if (!result.ok) {
      setFeedback(result.reason === 'size-confirmation-required' || result.reason === 'size-not-available'
        ? (isEn ? 'Confirm the current size first, then add it to the cart.' : 'أكدوا المقاس الحالي الأول، وبعدين ضيفوها للسلة.')
        : (isEn ? 'This item does not match this need, so it was not added.' : 'المنتج ده مش مطابق للاحتياج، فماتضافش.'));
      return;
    }
    lastNeedAddRef.current.set(addKey, now);
    onAddToCart?.(item, result.intent.selectedSize ?? undefined);
    setFeedback(isEn
      ? 'Added to the cart only — that is not a purchase. Review the cart whenever you are ready.'
      : 'اتضافت للسلة بس، وده مش شراء. راجعوا السلة وقت ما تحبوا تكمّلوا.');
  };

  const decisionButtons: { id: HouseholdNeedDecision; ar: string; en: string }[] = [
    { id: 'due', ar: 'مستحق', en: 'Needed now' },
    { id: 'deferred', ar: 'أجّل أسبوع', en: 'Defer a week' },
    { id: 'still-have', ar: 'لسه عندي', en: 'Still have it' },
    { id: 'not-needed', ar: 'مش محتاجه', en: 'Not needed' },
  ];

  const renderNeed = (need: NeedDefinition) => {
    const record = recordFor(need.needKey);
    const evaluation = evaluated.find((entry) => entry.need.needKey === need.needKey)?.evaluation;
    const matched = matchProductsToNeed(need.needKey, productRefs.map((entry) => entry.ref))
      .map((ref) => productRefs.find((entry) => entry.ref.productId === ref.productId)?.item)
      .filter((item): item is CommercialCatalogItem => Boolean(item));
    const variantOptions = [...new Set(matched.flatMap((item) => cleanVariants(item)))];
    const needsSize = need.requiresSizeConfirmation || variantOptions.length > 0;
    const stateLabel = evaluation?.state === 'due' && record.decision === 'unreviewed'
      ? (isEn ? 'Worth checking' : 'يستاهل مراجعة')
      : record.decision === 'due' ? (isEn ? 'Needed now' : 'مستحق')
        : record.decision === 'deferred' ? (isEn ? 'Deferred' : 'متأجل')
          : record.decision === 'still-have' ? (isEn ? 'Still have it' : 'لسه عندي')
            : record.decision === 'not-needed' ? (isEn ? 'Not needed' : 'مش محتاجه')
              : (isEn ? 'Worth checking' : 'يستاهل مراجعة');
    return (
      <li key={need.needKey} className="min-w-0 max-w-full rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-700/60 dark:bg-slate-800/40">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="break-words text-sm font-extrabold leading-6 text-slate-900 dark:text-white">{isEn ? need.titleEn : need.titleAr}</h3>
            <p className="mt-0.5 break-words text-[13px] font-semibold leading-6 text-slate-700 dark:text-slate-200">{isEn ? need.checkPromptEn : need.checkPromptAr}</p>
          </div>
          <span className="max-w-full shrink-0 break-words rounded-full bg-teal-50 px-2.5 py-1 text-center text-[11px] font-extrabold text-teal-900 dark:bg-teal-950/50 dark:text-teal-100">{stateLabel}</span>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label={isEn ? `Your decision: ${need.titleEn}` : `قراركم: ${need.titleAr}`}>
          {decisionButtons.map((button) => (
            <button
              key={button.id}
              type="button"
              aria-pressed={record.decision === button.id}
              onClick={() => decide(need, button.id)}
              className={`min-h-11 min-w-11 max-w-full break-words rounded-xl px-3.5 text-xs font-extrabold transition active:scale-[.97] ${FOCUS_RING} ${record.decision === button.id ? 'bg-[#0F766E] text-white' : 'border border-slate-300 bg-white text-slate-800 hover:border-teal-500 dark:border-slate-600 dark:bg-[#142430] dark:text-slate-100'}`}
            >
              {isEn ? button.en : button.ar}
            </button>
          ))}
        </div>
        {needsSize && matched.length > 0 && (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="min-w-[min(180px,100%)] flex-1 text-xs font-extrabold text-slate-800 dark:text-slate-100">
              {isEn ? need.sizeHintEn || 'Confirm the current size' : need.sizeHintAr || 'أكدوا المقاس الحالي'}
              {variantOptions.length > 0 ? (
                <select
                  value={sizeDrafts[need.needKey] ?? record.confirmedSize ?? ''}
                  onChange={(event) => setSizeDrafts((drafts) => ({ ...drafts, [need.needKey]: event.target.value }))}
                  className={`mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 dark:border-slate-600 dark:bg-[#142430] dark:text-white ${FOCUS_RING}`}
                >
                  <option value="">{isEn ? 'Choose the size / option' : 'اختاروا المقاس / الاختيار'}</option>
                  {variantOptions.map((variant) => <option key={variant} value={variant}>{variant}</option>)}
                </select>
              ) : (
                <input
                  value={sizeDrafts[need.needKey] ?? ''}
                  onChange={(event) => setSizeDrafts((drafts) => ({ ...drafts, [need.needKey]: event.target.value.slice(0, 60) }))}
                  placeholder={record.confirmedSize ? (isEn ? `Confirmed: ${record.confirmedSize}` : `المتأكد: ${record.confirmedSize}`) : (isEn ? 'Current size, e.g. size 3' : 'المقاس الحالي، زي مقاس ٣')}
                  className={`mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 placeholder:text-slate-500 dark:border-slate-600 dark:bg-[#142430] dark:text-white ${FOCUS_RING}`}
                />
              )}
            </label>
            <button type="button" onClick={() => confirmSize(need)} disabled={!(sizeDrafts[need.needKey] ?? '').trim()} className={`min-h-11 min-w-11 max-w-full break-words rounded-xl border border-teal-600 px-4 text-xs font-extrabold text-teal-900 transition enabled:hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-45 dark:text-teal-100 dark:enabled:hover:bg-teal-950/40 ${FOCUS_RING}`}>
              {record.sizeConfirmed ? (isEn ? `Confirmed ✓ ${record.confirmedSize}` : `متأكد ✓ ${record.confirmedSize}`) : (isEn ? 'Confirm size' : 'أكد المقاس')}
            </button>
          </div>
        )}
        {matched.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {matched.map((item) => {
              const readiness = assessCartReadiness({
                need,
                product: { productId: String(item.id), needKeys: declaredNeedKeys(item), sizeOptions: cleanVariants(item) },
                householdNeed: record,
              });
              return (
                <li key={item.id} className="flex min-w-0 max-w-full flex-wrap items-center gap-2 rounded-xl bg-white p-2.5 dark:bg-[#142430]">
                  <button type="button" onClick={() => onInspect?.(item)} className={`min-h-11 min-w-[min(160px,100%)] flex-1 break-words rounded-lg text-start text-[13px] font-extrabold leading-5 text-slate-900 dark:text-white ${FOCUS_RING}`}>
                    {shortHonestTitle(isEn ? item.nameEn : item.name)}
                    {isDemoCatalog && <span className="block text-[11px] font-bold text-amber-800 dark:text-amber-200">{isEn ? 'Preview example' : 'مثال معاينة'}</span>}
                  </button>
                  <button
                    type="button"
                    disabled={!readiness.canAddToCart || !onAddToCart}
                    onClick={() => addMatchedToCart(need, item)}
                    className={`min-h-11 min-w-11 max-w-full shrink-0 break-words rounded-xl px-4 text-xs font-extrabold text-white transition enabled:bg-[#0F766E] enabled:hover:bg-[#115E59] enabled:active:scale-[.97] disabled:cursor-not-allowed disabled:bg-slate-400 dark:disabled:bg-slate-600 ${FOCUS_RING}`}
                  >
                    {readiness.canAddToCart ? (isEn ? 'Add to cart' : 'أضف للسلة') : (isEn ? 'Confirm size first' : 'أكد المقاس الأول')}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-[13px] font-bold leading-6 text-slate-700 dark:border-slate-600 dark:text-slate-200">
            {isEn ? 'No matching product yet — your decision is still saved for when one arrives.' : 'لسه مفيش منتج مطابق، وقراركم محفوظ لما يتوفر منتج مناسب.'}
          </p>
        )}
      </li>
    );
  };

  return (
    <section data-testid="stage-needs-check" className="min-w-0 max-w-full space-y-4 rounded-[22px] border border-teal-100 bg-white p-4 sm:p-5 shadow-[0_3px_14px_rgba(15,23,42,.045)] dark:border-teal-900/60 dark:bg-[#142430]" aria-label={isEn ? 'Stage needs check' : 'فحص احتياجات المرحلة'}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-lg font-black text-slate-900 dark:text-white">
            {bundle.bundle ? (isEn ? bundle.bundle.titleEn : bundle.bundle.titleAr) : (isEn ? 'Stage needs check' : 'فحص احتياجات المرحلة')}
            {child.name ? <span className="text-teal-800 dark:text-teal-200"> · {child.name}</span> : null}
          </h2>
          <p className="mt-1.5 max-w-xl text-[13px] font-semibold leading-6 text-slate-700 dark:text-slate-200">
            {ageBand === null
              ? (child.ageMonths === null || child.ageMonths === undefined
                ? (isEn ? 'We do not know this child’s age yet, so there are no recommendations. Add the birth date in the child profile first.' : 'لسه مش عارفين عمر الطفل، فمفيش ترشيحات. ضيفوا تاريخ الميلاد في ملف الطفل الأول.')
                : (isEn ? 'This stage check covers birth to age 8.' : 'فحص المرحلة ده بيغطي من الولادة لحد ٨ سنوات.'))
              : (isEn ? bundle.bundle?.purposeEn : bundle.bundle?.purposeAr)}
          </p>
          {ageBand !== null && (
            <p className="mt-1 text-xs font-bold leading-5 text-slate-600 dark:text-slate-300">
              {isEn
                ? `${dueCount} worth checking now · decisions stay on this device · adding to cart is not a purchase.`
                : `${formatCount(dueCount, language)} يستاهلوا مراجعة دلوقتي · القرارات محفوظة على الجهاز ده بس · الإضافة للسلة مش شراء.`}
            </p>
          )}
          {ageBand !== null && bundle.items.length > 0 && (
            <p data-testid="stage-bundle-summary" className="mt-2 inline-flex max-w-full flex-wrap rounded-full bg-teal-50 px-3 py-1.5 text-[11px] font-extrabold leading-4 text-teal-900 dark:bg-teal-950/40 dark:text-teal-100">
              {isEn
                ? `Check bundle: ${bundle.matchedNeedKeys.length} of ${bundle.items.length} needs have a matching listing${bundle.unmatchedNeedKeys.length ? ` · ${bundle.unmatchedNeedKeys.length} still unmatched` : ''} — a checklist, not a pre-filled cart.`
                : `حزمة الفحص: ${formatCount(bundle.matchedNeedKeys.length, language)} من ${formatCount(bundle.items.length, language)} احتياجات ليها منتج مطابق${bundle.unmatchedNeedKeys.length ? ` · و${formatCount(bundle.unmatchedNeedKeys.length, language)} لسه من غير مطابق` : ''} — دي قايمة مراجعة، مش سلة جاهزة.`}
            </p>
          )}
        </div>
        {validChildren.length > 1 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={isEn ? 'Choose a child' : 'اختاروا الطفل'}>
            {validChildren.map((entry) => (
              <button key={entry.childId} type="button" aria-pressed={entry.childId === child.childId} onClick={() => setSelectedChildId(entry.childId)} className={`min-h-11 min-w-11 max-w-full break-words rounded-full px-4 text-[13px] font-extrabold transition active:scale-[.97] ${FOCUS_RING} ${entry.childId === child.childId ? 'bg-[#0F766E] text-white' : 'bg-slate-100 text-slate-800 hover:bg-teal-50 dark:bg-slate-800 dark:text-slate-100'}`}>
                {entry.name || (isEn ? 'Child' : 'طفل')}
              </button>
            ))}
          </div>
        )}
      </div>
      {feedback && <p role="status" aria-live="polite" className="nekbaar-feedback-in break-words text-[13px] font-extrabold leading-6 text-teal-800 dark:text-teal-200">{feedback}</p>}
      {ageBand !== null && (
        <>
          <ul className="grid min-w-0 grid-cols-1 gap-2.5 lg:grid-cols-2">{bundle.items.map((item) => renderNeed(item.need))}</ul>
          {restNeeds.length > 0 && (
            <details className="group">
              <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-1 text-[13px] font-extrabold text-teal-900 dark:text-teal-100 [&::-webkit-details-marker]:hidden ${FOCUS_RING}`}>
                {isEn ? `All stage needs (${evaluated.length})` : `كل احتياجات المرحلة (${formatCount(evaluated.length, language)})`}
                <span aria-hidden="true" className="transition-transform group-open:rotate-180">⌄</span>
              </summary>
              <ul className="mt-2.5 grid min-w-0 grid-cols-1 gap-2.5 lg:grid-cols-2">{restNeeds.map((entry) => renderNeed(entry.need))}</ul>
            </details>
          )}
        </>
      )}
    </section>
  );
};

export const NekbaarMarketplaceExperience: React.FC<NekbaarMarketplaceExperienceProps> = ({
  language, currency: currencyProp, city, categories, activeCategory, items, searchQuery, onSearchChange,
  segment, onSegmentChange, sortBy, onSortChange, cartCount, onOpenCart, demoOrdersCount, onOpenDemoOrders, onOpenCategory, onBackToAll,
  onInspect, onAddToCart, onBookService, onSaveWish, compareIds, onToggleCompare, comparedItems,
  showComparePanel, onToggleComparePanel, getItemGallery, isDemoCatalog,
  storeNeedsChildren, storeNeedsItems, onAddNeedToCart,
}) => {
  const isEn = language === 'en';
  // A stale/hand-edited currency code falls back instead of labelling
  // converted EGP amounts with a code they are not in.
  const currency: CurrencyCode = isSupportedCurrencyCode(currencyProp)
    ? currencyProp.trim().toUpperCase() as CurrencyCode : 'EGP';
  const { profile: agentProfile, motionEnabled } = useNekbaarAgentProfile();
  const safeCartCount = Number.isFinite(cartCount) ? Math.max(0, Math.floor(cartCount)) : 0;
  const dedupedItems = useMemo(() => {
    const seen = new Set<number>();
    return items.filter((item) => !seen.has(item.id) && seen.add(item.id));
  }, [items]);
  const visibleItems = useMemo(() => activeCategory
    ? dedupedItems.filter((item) => activeCategory.matchCategories.includes(item.category))
    : dedupedItems, [dedupedItems, activeCategory]);
  // Discovery filters (age / need / size) from listing data only — see
  // storeDiscovery. Options come from the current catalog, so a filter
  // never promises a need or size no listing declares.
  const [discoveryFilters, setDiscoveryFilters] = useState<StoreDiscoveryFilters>(EMPTY_STORE_DISCOVERY_FILTERS);
  const discoveryFilterCount = activeStoreDiscoveryFilterCount(discoveryFilters);
  const needGroupOptions = useMemo(() => availableNeedGroups(visibleItems), [visibleItems]);
  const sizeOptions = useMemo(() => availableSizeOptions(visibleItems), [visibleItems]);
  const discoveryItems = useMemo(
    () => filterStoreDiscoveryItems(visibleItems, discoveryFilters),
    [visibleItems, discoveryFilters],
  );
  // These tags only choose which listings fill the rail; in the preview
  // catalog the rail is labelled as examples, never as bestsellers,
  // favourites, or recommendations.
  const featured = useMemo(() => visibleItems.filter((item) => ['bestseller', 'deal', 'recommended'].includes(item.collectionTag || '')).slice(0, 8), [visibleItems]);
  // Marketplace merchandising: show a curated rail only on the unfiltered storefront,
  // then keep those same listings out of the main grid to avoid repetitive cards.
  const showFeatured = !activeCategory && segment === 'all' && !searchQuery.trim() && discoveryFilterCount === 0 && featured.length > 0;
  const featuredItems = useMemo(() => showFeatured ? featured.slice(0, 4) : [], [showFeatured, featured]);
  const featuredIds = useMemo(() => new Set(featuredItems.map((item) => item.id)), [featuredItems]);
  const gridItems = useMemo(() => showFeatured ? discoveryItems.filter((item) => !featuredIds.has(item.id)) : discoveryItems, [showFeatured, discoveryItems, featuredIds]);
  const categoryCounts = useMemo(() => {
    const byItemCategory = new Map<string, number>();
    dedupedItems.forEach((item) => byItemCategory.set(item.category, (byItemCategory.get(item.category) || 0) + 1));
    return new Map(categories.map((category) => [
      category.id,
      [...new Set(category.matchCategories)].reduce((sum, match) => sum + (byItemCategory.get(match) || 0), 0),
    ]));
  }, [categories, dedupedItems]);
  const compareIdSet = useMemo(() => new Set(compareIds), [compareIds]);
  const categoryImageByItemCategory = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((category) => category.matchCategories.forEach((match) => {
      if (!map.has(match) && /^https:\/\//i.test(category.imageUrl || '')) map.set(match, category.imageUrl);
    }));
    return map;
  }, [categories]);
  const categoryCount = (category: MarketplaceCategory) => categoryCounts.get(category.id) || 0;
  const reorderStorageKey = scopedStoreStorageKey(
    REORDER_STORAGE_KEY,
    storeNeedsChildren?.find((entry) => entry.householdId?.trim())?.householdId,
  );
  const [reorderEntries, setReorderEntries] = useState<ReorderEntry[]>(() => readReorderEntries(reorderStorageKey));
  // Mirror for synchronous read-modify-write: rapid adds/clear must build on
  // the latest list, and storage writes stay out of state updaters.
  const reorderEntriesRef = useRef(reorderEntries);
  // Another tab adding/clearing remembered items must not be overwritten
  // by this tab's stale copy on its next add.
  const lastReorderKeyRef = useRef(reorderStorageKey);
  useEffect(() => {
    if (lastReorderKeyRef.current === reorderStorageKey) return;
    lastReorderKeyRef.current = reorderStorageKey;
    const next = readReorderEntries(reorderStorageKey);
    reorderEntriesRef.current = next;
    setReorderEntries(next);
  }, [reorderStorageKey]);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== reorderStorageKey) return;
      const next = readReorderEntries(reorderStorageKey);
      reorderEntriesRef.current = next;
      setReorderEntries(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [reorderStorageKey]);
  const reorderAllLockRef = useRef(0);
  const lastAddRef = useRef(new Map<number, number>());
  const lastWishRef = useRef(new Map<number, number>());
  const [showAllCategories, setShowAllCategories] = useState(false);
  // Grid page size: never silently cap — the count line says how many of
  // the total are on screen and "show more" reveals the next page. Sixteen
  // cards at a time keeps images/DOM light on family phones.
  const GRID_PAGE_SIZE = 16;
  // Keyed by the active filter set: a search/segment/sort/category change
  // collapses to one page in the same render, never flashing the expanded
  // grid for a frame before an effect resets it.
  const gridFilterKey = `${searchQuery}\u0000${segment}\u0000${sortBy}\u0000${activeCategory?.id || ''}\u0000${discoveryFilters.age}\u0000${discoveryFilters.needGroup}\u0000${discoveryFilters.size}`;
  const [gridPage, setGridPage] = useState<{ key: string; count: number }>({ key: gridFilterKey, count: GRID_PAGE_SIZE });
  if (gridPage.key !== gridFilterKey) setGridPage({ key: gridFilterKey, count: GRID_PAGE_SIZE });
  const visibleGridCount = gridPage.key === gridFilterKey ? gridPage.count : GRID_PAGE_SIZE;
  const setVisibleGridCount = (count: number) => setGridPage({ key: gridFilterKey, count });
  const [reorderFeedback, setReorderFeedback] = useState('');
  const [reorderCartPrompt, setReorderCartPrompt] = useState(false);
  const [reorderFeedbackKey, setReorderFeedbackKey] = useState(0);
  const [reorderAddedId, setReorderAddedId] = useState<number | null>(null);
  const [addCelebrationKey, setAddCelebrationKey] = useState(0);
  const addCelebrationTimer = useRef<number | null>(null);
  const reorderAddedTimer = useRef<number | null>(null);
  const reorderFeedbackTimer = useRef<number | null>(null);
  const storeSectionRef = useRef<HTMLElement | null>(null);
  const storeSearchInputRef = useRef<HTMLInputElement | null>(null);
  const storeHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const dailyNeedsHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const resultsCountRef = useRef<HTMLParagraphElement | null>(null);
  const compareHeadingRef = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => () => { if (reorderFeedbackTimer.current) window.clearTimeout(reorderFeedbackTimer.current); if (reorderAddedTimer.current) window.clearTimeout(reorderAddedTimer.current); if (addCelebrationTimer.current) window.clearTimeout(addCelebrationTimer.current); }, []);
  const previousCategoryIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const previous = previousCategoryIdRef.current;
    const next = activeCategory?.id ?? null;
    previousCategoryIdRef.current = next;
    if (previous === undefined || previous === next) return;
    const timer = window.setTimeout(() => {
      if (document.activeElement === document.body) storeHeadingRef.current?.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeCategory?.id]);

  const showReorderFeedback = (message: string) => {
    setReorderFeedback(message);
    setReorderFeedbackKey((key) => key + 1);
    if (reorderFeedbackTimer.current) window.clearTimeout(reorderFeedbackTimer.current);
    reorderFeedbackTimer.current = window.setTimeout(() => setReorderFeedback(''), 2200);
  };

  const rememberAddedItems = (addedItems: CommercialCatalogItem[]) => {
    const now = Date.now();
    {
      const next = [...reorderEntriesRef.current];
      addedItems.forEach((item) => {
        const existingIndex = next.findIndex((entry) => entry.id === item.id);
        if (existingIndex >= 0) {
          next[existingIndex] = { ...next[existingIndex], count: Math.min(99, next[existingIndex].count + 1), lastAddedAt: now };
        } else {
          next.unshift({ id: item.id, count: 1, lastAddedAt: now });
        }
      });
      const trimmed = next
        .sort((a, b) => b.count - a.count || b.lastAddedAt - a.lastAddedAt)
        .slice(0, 12);
      reorderEntriesRef.current = trimmed;
      writeReorderEntries(trimmed, reorderStorageKey);
      setReorderEntries(trimmed);
    }
  };

  const celebrateAdd = () => {
    setAddCelebrationKey((key) => key + 1);
    if (addCelebrationTimer.current) window.clearTimeout(addCelebrationTimer.current);
    addCelebrationTimer.current = window.setTimeout(() => setAddCelebrationKey(0), 2400);
  };

  const handleAddToCart = (item: CommercialCatalogItem): boolean => {
    const now = Date.now();
    if (now - (lastAddRef.current.get(item.id) || 0) < 600) return false;
    lastAddRef.current.set(item.id, now);
    onAddToCart(item);
    rememberAddedItems([item]);
    celebrateAdd();
    return true;
  };

  const handleReorderAll = (list: CommercialCatalogItem[]) => {
    // One tap, one batch: an accidental double tap must not double every line.
    const now = Date.now();
    if (now - reorderAllLockRef.current < 900) return;
    reorderAllLockRef.current = now;
    list.forEach((item) => lastAddRef.current.set(item.id, now));
    list.forEach((item) => onAddToCart(item));
    rememberAddedItems(list);
    celebrateAdd();
    setReorderCartPrompt(true);
    showReorderFeedback(isEn
      ? `Added ${list.length} ${list.length === 1 ? 'item' : 'items'} — check sizes in your cart before finishing.`
      : `ضفنا ${formatCount(list.length, language)} ${list.length === 1 ? 'منتج' : 'منتجات'} — راجع المقاسات في سلتك قبل ما تكمّل.`);
  };

  const clearReorderList = () => {
    reorderEntriesRef.current = [];
    setReorderEntries([]);
    writeReorderEntries([], reorderStorageKey);
    setReorderCartPrompt(false);
    showReorderFeedback(isEn ? 'List cleared' : 'مسحنا القائمة');
    // The clear button unmounts with the remembered list: keep focus in place.
    window.setTimeout(() => (dailyNeedsHeadingRef.current || storeHeadingRef.current)?.focus({ preventScroll: true }), 0);
  };

  // Daily needs rail: only on the unfiltered storefront, where `items` is the
  // full current catalog, so remembered items resolve against real listings.
  const showDailyNeeds = !activeCategory && segment === 'all' && !searchQuery.trim() && discoveryFilterCount === 0;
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

  // Stable card callbacks (latest props via ref) so memoized cards skip
  // re-renders while typing/filtering.
  const cardHandlersRef = useRef({ onInspect, onBookService, onSaveWish, onToggleCompare, handleAddToCart });
  cardHandlersRef.current = { onInspect, onBookService, onSaveWish, onToggleCompare, handleAddToCart };
  const stableInspect = useCallback((item: CommercialCatalogItem) => cardHandlersRef.current.onInspect(item), []);
  const stableAction = useCallback((item: CommercialCatalogItem) => {
    if (item.kind === 'service') { cardHandlersRef.current.onBookService(item); return true; }
    return cardHandlersRef.current.handleAddToCart(item);
  }, []);
  const stableSaveWish = useCallback((item: CommercialCatalogItem) => {
    const now = Date.now();
    if (now - (lastWishRef.current.get(item.id) || 0) < 600) return;
    lastWishRef.current.set(item.id, now);
    cardHandlersRef.current.onSaveWish(item);
  }, []);
  const stableToggleCompare = useCallback((item: CommercialCatalogItem) => cardHandlersRef.current.onToggleCompare(item), []);
  // Gallery lookup cached per item object: the same listing appears in
  // daily-needs, featured and grid, and re-renders on every keystroke.
  const itemImageCacheRef = useRef(new WeakMap<CommercialCatalogItem, { demo: boolean; gallery: string[] | undefined; ownImage: string | undefined; categoryImage: string; image: string }>());
  const getItemImage = (item: CommercialCatalogItem) => {
    const categoryImage = isDemoCatalog ? categoryImageByItemCategory.get(item.category) || '' : '';
    const cached = itemImageCacheRef.current.get(item);
    if (cached && cached.demo === isDemoCatalog && cached.gallery === item.galleryImages
      && cached.ownImage === item.imageUrl && cached.categoryImage === categoryImage) return cached.image;
    const galleryImage = getItemGallery(item).find((url) => /^https:\/\//i.test(url || ''));
    // A category stock photo is only an illustrative stand-in in the
    // preview catalog; a real listing without its own image shows the
    // neutral placeholder, never a photo of something else.
    const image = galleryImage
      || (item.imageUrl && /^https:\/\//i.test(item.imageUrl) ? item.imageUrl : '')
      || categoryImage;
    itemImageCacheRef.current.set(item, { demo: isDemoCatalog, gallery: item.galleryImages, ownImage: item.imageUrl, categoryImage, image });
    return image;
  };

  const renderCard = (item: CommercialCatalogItem) => {
    const image = getItemImage(item);
    return <MarketplaceProductCard
      key={item.id}
      item={item}
      currency={currency}
      language={language}
      image={image}
      isCompared={compareIdSet.has(item.id)}
      isDemoCatalog={isDemoCatalog}
      motionEnabled={motionEnabled}
      onInspect={stableInspect}
      onAction={stableAction}
      onSaveWish={stableSaveWish}
      onToggleCompare={stableToggleCompare}
    />;
  };

  const emptyState = discoveryFilterCount > 0 && !searchQuery.trim()
    ? {
        icon: '⌕',
        title: isEn ? 'Nothing matches those filters' : 'مفيش حاجة مطابقة للفلاتر دي',
        body: isEn ? 'Age, need and size come from what each listing declares — try widening one filter, or clear them all.' : 'العمر والاحتياج والمقاس جايين من بيانات كل منتج نفسه — وسّع فلتر واحد، أو امسحهم كلهم.',
        action: isEn ? 'Clear age / need / size filters' : 'امسح فلاتر العمر والاحتياج والمقاس',
        onAction: () => setDiscoveryFilters(EMPTY_STORE_DISCOVERY_FILTERS),
      }
    : searchQuery.trim()
    ? {
        icon: '⌕',
        title: isEn ? 'Nothing matches that search' : 'ملقيناش حاجة بالاسم ده',
        body: isEn ? 'No worries — try a shorter word and we will find it together, or clear the search and see everything.' : 'ولا يهمك! جرّب كلمة أقصر وهنلاقيها سوا، أو امسح البحث وشوف الكل.',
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
    <section ref={storeSectionRef} data-testid="nekbaar-marketplace-v2" aria-label={isEn ? 'Nekbaar family marketplace' : 'متجر نكبر للأسرة والطفل'} className={'nekbaar-store space-y-5 pb-6 sm:space-y-8' + (motionEnabled ? '' : ' nekbaar-motion-off')}>
      <style>{MARKETPLACE_MOTION_CSS}</style>
      <header className="relative isolate overflow-hidden rounded-[26px] bg-[#102A35] text-white shadow-[0_14px_38px_rgba(15,42,53,.14)]">
        {(activeCategory?.imageUrl || categories[0]?.imageUrl) && <img src={activeCategory?.imageUrl || categories[0]?.imageUrl} srcSet={responsiveSrcSet(activeCategory?.imageUrl || categories[0]?.imageUrl || '')} sizes="100vw" alt="" aria-hidden="true" width={1440} height={720} loading="eager" fetchPriority="high" decoding="async" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = 'none'; }} className="absolute inset-0 h-full w-full object-cover opacity-25" />}
        <div className="absolute inset-0 bg-gradient-to-br from-[#071B25]/95 via-[#0B2630]/90 to-[#0D554F]/65" />
        <div className="absolute -end-20 -top-24 h-64 w-64 rounded-full bg-teal-300/15 blur-3xl" />
        <div className="relative grid gap-4 p-4 sm:gap-6 sm:p-8 lg:grid-cols-[1fr_280px] lg:items-center">
          <div className="min-w-0 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              {city?.trim() && <span className="text-xs font-bold text-white/90"><span aria-hidden="true">📍</span> {city}</span>}
              {isDemoCatalog && <span className="rounded-full border border-amber-200/40 bg-amber-300/15 px-3 py-1.5 text-xs font-bold text-amber-100">{isEn ? 'Preview — illustrative items & prices' : 'معاينة — منتجات وأسعار توضيحية'}</span>}
            </div>
            {activeCategory ? (
              <div className="space-y-2">
                <button type="button" onClick={onBackToAll} className={`inline-flex min-h-11 items-center text-[13px] font-bold text-teal-100 hover:text-white ${FOCUS_RING}`}>← {isEn ? 'All departments' : 'كل الأقسام'}</button>
                <div><h1 ref={storeHeadingRef} tabIndex={-1} className="max-w-2xl text-3xl font-black leading-tight outline-none sm:text-4xl">{isEn ? activeCategory.titleEn : activeCategory.titleAr}</h1><p className="mt-2 max-w-xl text-sm leading-7 text-white/90">{isEn ? activeCategory.subtitleEn : activeCategory.subtitleAr}</p></div>
              </div>
            ) : (
              <div className="space-y-4"><div><h1 ref={storeHeadingRef} tabIndex={-1} className="max-w-2xl text-[1.65rem] font-black leading-[1.25] outline-none sm:text-[2.8rem]">{isEn ? 'A little more joy in every family day.' : 'كل يوم أحلى… باختيارات تليق بأسرتك.'}</h1><p className="mt-2 max-w-xl text-sm leading-7 text-white/90">{isEn ? 'Discover products, services and experiences for every stage of childhood.' : 'اكتشف منتجات وخدمات وتجارب ترافق طفلك في كل مرحلة.'}</p></div>{!searchQuery.trim() && addCelebrationKey === 0 && <StoreCompanion message={isEn ? 'Welcome! Take your time — I am right here with you.' : 'أهلًا بيك! اختار على مهلك، وأنا معاك خطوة بخطوة.'} />}</div>
            )}
            <div className="flex flex-wrap gap-2 rounded-2xl border border-white/15 bg-white p-2 shadow-lg sm:flex-nowrap">
              <div className="flex min-w-0 basis-full items-center gap-2 px-2 sm:basis-auto sm:flex-1"><span aria-hidden="true" className="text-xl text-slate-600">⌕</span><input ref={storeSearchInputRef} data-testid="storefront-search-input" value={searchQuery} onChange={(event) => onSearchChange(event.target.value)} type="search" placeholder={isEn ? 'Search products or services' : 'ابحث عن منتج أو خدمة'} aria-label={isEn ? 'Search marketplace' : 'ابحث في المتجر'} enterKeyHint="search" autoComplete="off" spellCheck={false} maxLength={80} className={`h-11 min-w-0 flex-1 rounded-lg bg-transparent px-1 text-base font-semibold text-slate-900 outline-none placeholder:text-slate-600 ${FOCUS_RING_INSET}`} />{searchQuery && <button type="button" onClick={() => { onSearchChange(''); window.setTimeout(() => storeSearchInputRef.current?.focus(), 0); }} aria-label={isEn ? 'Clear search' : 'امسح البحث'} className={`flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 ${FOCUS_RING}`}>×</button>}</div>
              {onOpenDemoOrders && <button type="button" data-testid="marketplace-demo-orders-btn" onClick={onOpenDemoOrders} className={`min-h-11 flex-1 rounded-xl border border-teal-700/40 px-3 sm:flex-none sm:px-4 text-[13px] font-black text-teal-800 transition-colors hover:bg-teal-50 dark:border-teal-300/40 dark:text-teal-100 dark:hover:bg-teal-950/40 ${FOCUS_RING}`}>{isEn ? 'Demo orders' : 'طلباتك التجريبية'}{typeof demoOrdersCount === 'number' && demoOrdersCount > 0 ? ` (${formatCount(demoOrdersCount, language)})` : ''}</button>}
              <button type="button" onClick={onOpenCart} aria-label={isEn ? `Cart, ${safeCartCount} item${safeCartCount === 1 ? '' : 's'}` : `سلة المشتريات، ${formatCount(safeCartCount, language)} منتج`} className={`relative min-h-11 flex-1 rounded-xl bg-[#0F766E] px-3 sm:flex-none sm:px-5 text-[13px] font-black text-white transition-colors hover:bg-[#115E59] ${FOCUS_RING}`}>{isEn ? 'Cart' : 'سلة المشتريات'} <span aria-hidden="true">🛒</span>{safeCartCount > 0 && <span key={safeCartCount} className="ms-2 inline-block nekbaar-cart-pop rounded-full bg-white px-2 py-0.5 text-xs font-extrabold text-teal-800">{formatCount(safeCartCount, language)}</span>}</button>
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="relative overflow-hidden rounded-[22px] border border-white/15 bg-white/10 p-2.5 backdrop-blur-sm">
              {(activeCategory?.imageUrl || categories.find((entry) => entry.id === 'toys')?.imageUrl || categories[0]?.imageUrl) && <img src={activeCategory?.imageUrl || categories.find((entry) => entry.id === 'toys')?.imageUrl || categories[0]?.imageUrl} srcSet={responsiveSrcSet(activeCategory?.imageUrl || categories.find((entry) => entry.id === 'toys')?.imageUrl || categories[0]?.imageUrl || '')} sizes="280px" alt="" aria-hidden="true" width={560} height={440} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = 'none'; }} className="h-[220px] w-full rounded-[16px] object-cover" />}
            </div>
          </div>
        </div>
      </header>

      {storeNeedsChildren !== undefined && !activeCategory && !searchQuery.trim() && (
        <StageNeedsCheckPanel
          language={language}
          childrenList={storeNeedsChildren}
          items={storeNeedsItems ?? dedupedItems}
          isDemoCatalog={isDemoCatalog}
          onInspect={onInspect}
          onAddToCart={onAddNeedToCart ?? ((item) => { handleAddToCart(item); })}
        />
      )}

      {showDailyNeeds && dailyNeedsItems.length > 0 && (
        <section data-testid="marketplace-daily-needs" className="space-y-3 rounded-[22px] border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_3px_14px_rgba(15,23,42,.045)] dark:border-slate-700/70 dark:bg-[#142430]" aria-label={isEn ? 'Reorder and recurring needs' : 'إعادة الطلب والاحتياجات المتكررة'}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 ref={dailyNeedsHeadingRef} tabIndex={-1} className="text-lg font-black text-slate-900 outline-none dark:text-white">{hasReorder ? (isEn ? 'Add it again in one tap' : 'أضفه تاني بضغطة واحدة') : isDemoCatalog ? (isEn ? 'Everyday-needs examples' : 'أمثلة لاحتياجات يومية') : (isEn ? 'Needs that come back every day' : 'حاجات بتحتاجها على طول')}</h2>
              <p className="mt-1.5 max-w-xl text-[13px] font-semibold leading-6 text-slate-700 dark:text-slate-200">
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
                <button type="button" onClick={() => handleReorderAll(dailyNeedsItems.map(({ item }) => item))} className={`min-h-11 rounded-xl bg-[#0F766E] px-4 text-[13px] font-extrabold text-white transition hover:bg-[#115E59] active:scale-[.97] ${FOCUS_RING}`}>{isEn ? `Add all ${dailyNeedsItems.length} to cart` : `أضف الكل (${formatCount(dailyNeedsItems.length, language)}) للسلة`}</button>
                <button type="button" onClick={clearReorderList} className={`min-h-11 rounded-xl border border-slate-300 px-3 text-[13px] font-bold text-slate-700 transition hover:border-rose-300 hover:text-rose-700 dark:border-slate-500 dark:text-slate-200 ${FOCUS_RING}`}>{isEn ? 'Clear list' : 'امسح القائمة'}</button>
              </div>
            )}
          </div>
          {hasReorder && reorderEntries.length > dailyNeedsItems.length && <p className="text-xs font-semibold leading-5 text-slate-700 dark:text-slate-200">{isEn ? `Showing ${dailyNeedsItems.length} of ${reorderEntries.length} remembered items — “Add all” adds the ones shown.` : `بنعرض ${formatCount(dailyNeedsItems.length, language)} من ${formatCount(reorderEntries.length, language)} حاجة فاكرينها — «أضف الكل» بيضيف اللي ظاهرين بس.`}</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {dailyNeedsItems.map(({ item, addedCount }) => {
              const image = getItemImage(item);
              return (
                <div key={item.id} className="flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-2.5 dark:border-slate-700/60 dark:bg-slate-800/40">
                  <button type="button" onClick={() => onInspect(item)} aria-label={isEn ? `Details for ${item.nameEn}` : `تفاصيل ${item.name}`} className={`group flex min-h-11 min-w-[180px] flex-1 items-center gap-3 rounded-xl text-start ${FOCUS_RING}`}>
                    {image
                      ? <img src={image} srcSet={responsiveSrcSet(image)} sizes="48px" alt="" aria-hidden="true" width={48} height={48} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = 'none'; }} className="h-12 w-12 shrink-0 rounded-xl object-cover transition-transform duration-200 motion-safe:group-hover:scale-105" />
                      : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-2xl dark:bg-[#142430]" aria-hidden="true">{item.emoji || '🧸'}</span>}
                    <span className="min-w-0">
                      <span title={isEn ? item.nameEn : item.name} className="line-clamp-2 text-[13px] font-extrabold leading-5 text-slate-900 dark:text-white">{shortHonestTitle(isEn ? item.nameEn : item.name)}</span>
                      <span className="mt-0.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                        {formatSafeCatalogPrice(item, currency, language)}
                        {cleanVariants(item)[0] ? ` · ${isEn ? 'Size / option' : 'المقاس / الاختيار'}: ${cleanVariants(item)[0]}${cleanVariants(item).length > 1 ? ` (+${formatCount(cleanVariants(item).length - 1, language)})` : ''}` : ''}
                        {addedCount > 1
                          ? ` · ${isEn ? `added ${addedCount} times` : `ضفته ${formatCount(addedCount, language)} مرات`}`
                          : addedCount === 1
                            ? ` · ${isEn ? 'added before' : 'ضفته قبل كده'}`
                            : ''}
                      </span>
                    </span>
                  </button>
                  <button type="button" onClick={() => { if (!handleAddToCart(item)) return; setReorderAddedId(item.id); if (reorderAddedTimer.current) window.clearTimeout(reorderAddedTimer.current); reorderAddedTimer.current = window.setTimeout(() => setReorderAddedId(null), 1600); }} aria-label={(hasReorder ? (isEn ? `Add ${item.nameEn} again` : `أضف ${item.name} تاني`) : (isEn ? `Add ${item.nameEn} to cart` : `أضف ${item.name} للسلة`)) + (cleanVariants(item)[0] ? (isEn ? `, size/option ${cleanVariants(item)[0]}` : `، مقاس/اختيار ${cleanVariants(item)[0]}`) : '')} className={`min-h-11 shrink-0 rounded-xl px-4 text-xs font-extrabold text-white transition hover:bg-[#115E59] active:scale-[.97] max-[420px]:w-full ${FOCUS_RING} ${reorderAddedId === item.id ? (motionEnabled ? 'nekbaar-add-pulse ' : '') + 'bg-emerald-700' : 'bg-[#0F766E]'}`}>
                    {reorderAddedId === item.id ? (isEn ? 'Added ✓' : 'اتضاف ✓') : hasReorder ? (isEn ? 'Add again' : 'أضف تاني') : (isEn ? 'Add to cart' : 'أضف للسلة')}
                  </button>
                </div>
              );
            })}
          </div>
          {reorderFeedback && <div key={reorderFeedbackKey} className="nekbaar-feedback-in flex flex-wrap items-center gap-2"><p role="status" className="text-[13px] font-extrabold text-teal-800 dark:text-teal-200">{reorderFeedback}</p>{reorderCartPrompt && <button type="button" onClick={onOpenCart} className={`min-h-11 rounded-xl bg-[#0F766E] px-4 text-xs font-extrabold text-white transition hover:bg-[#115E59] active:scale-[.97] ${FOCUS_RING}`}>{isEn ? 'Review cart' : 'راجع السلة'}</button>}</div>}
        </section>
      )}

      {reorderFeedback && !(showDailyNeeds && dailyNeedsItems.length > 0) && <p key={reorderFeedbackKey} role="status" className="nekbaar-feedback-in text-[13px] font-extrabold text-teal-800 dark:text-teal-200">{reorderFeedback}</p>}

      {!activeCategory && (
        <section className="space-y-3">
          <h2 className="text-lg font-black text-slate-900 dark:text-white">{isEn ? 'Shop by need' : 'تسوّق حسب احتياجك'}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {(showAllCategories ? categories : categories.slice(0, 8)).map((category) => {
              const count = categoryCount(category);
              return <button key={category.id} type="button" onClick={() => onOpenCategory(category.id)} aria-label={isEn ? `${category.badgeEn.replace(/^[^\p{L}\p{N}]+\s*/u, '')}, ${count} ${isDemoCatalog ? 'examples' : 'items'}` : `${category.badgeAr.replace(/^[^\p{L}\p{N}]+\s*/u, '')}، ${formatCount(count, language)} ${isDemoCatalog ? 'أمثلة' : 'اختيارات'}`} className={`nekbaar-category-tile group relative min-h-[112px] overflow-hidden rounded-[18px] bg-slate-900 text-start shadow-sm transition-shadow duration-200 hover:shadow-lg sm:min-h-[128px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-white`}>
                {category.imageUrl && <img src={category.imageUrl} srcSet={responsiveSrcSet(category.imageUrl)} sizes="(max-width: 640px) 46vw, 320px" alt="" aria-hidden="true" width={640} height={400} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.style.display = 'none'; }} className="absolute inset-0 h-full w-full object-cover opacity-90 transition-transform duration-300 motion-safe:group-hover:scale-[1.03]" />}
                <span className="absolute inset-0 bg-gradient-to-t from-[#07131B]/95 via-[#07131B]/40 to-transparent" />
                <span className="relative flex h-full min-h-[112px] flex-col justify-end p-3.5 sm:min-h-[128px]"><span className="block text-sm font-black leading-6 text-white">{isEn ? category.badgeEn : category.badgeAr}</span><span className="mt-0.5 block text-xs font-semibold text-white">{formatCount(count, language)} {isDemoCatalog ? (isEn ? (count === 1 ? 'example' : 'examples') : count === 1 ? 'مثال' : 'أمثلة') : (isEn ? 'items' : count === 1 ? 'اختيار' : 'اختيارات')}</span></span>
              </button>;
            })}
          </div>
          {categories.length > 8 && (
            <button type="button" aria-expanded={showAllCategories} onClick={() => setShowAllCategories((value) => !value)} className={`min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-[13px] font-extrabold text-teal-800 transition hover:border-teal-500 dark:border-slate-600 dark:bg-[#142430] dark:text-teal-200 ${FOCUS_RING}`}>
              {showAllCategories ? (isEn ? 'Show fewer departments' : 'أقسام أقل') : (isEn ? `Show all ${categories.length} departments` : `شوف كل الأقسام (${formatCount(categories.length, language)})`)}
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
            <div role="group" aria-label={isEn ? 'Show products, services or offers' : 'اعرض المنتجات أو الخدمات أو العروض'} className="flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-full bg-slate-100 p-1 dark:bg-slate-800">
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
            <div data-testid="marketplace-discovery-filters" className="space-y-2.5 rounded-2xl border border-slate-200/90 bg-white p-3 dark:border-slate-700/70 dark:bg-[#142430]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-extrabold text-slate-800 dark:text-slate-100">{isEn ? 'Filter by age, need and size' : 'فلتر حسب العمر والاحتياج والمقاس'}</p>
                {discoveryFilterCount > 0 && (
                  <button type="button" onClick={() => setDiscoveryFilters(EMPTY_STORE_DISCOVERY_FILTERS)} className={`min-h-11 rounded-xl border border-slate-300 px-3 text-xs font-extrabold text-teal-800 transition hover:border-teal-500 dark:border-slate-600 dark:text-teal-200 ${FOCUS_RING}`}>
                    {isEn ? `Clear filters (${discoveryFilterCount})` : `امسح الفلاتر (${formatCount(discoveryFilterCount, language)})`}
                  </button>
                )}
              </div>
              <div role="group" aria-label={isEn ? 'Filter by age' : 'الفلترة حسب العمر'} className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300">{isEn ? 'Age:' : 'العمر:'}</span>
                {STORE_AGE_FILTER_OPTIONS.map((option) => (
                  <button key={option.id} type="button" aria-pressed={discoveryFilters.age === option.id} onClick={() => setDiscoveryFilters((current) => ({ ...current, age: option.id }))} className={'min-h-11 rounded-full px-3.5 text-xs font-extrabold transition active:scale-[.97] ' + FOCUS_RING + ' ' + (discoveryFilters.age === option.id ? 'bg-teal-700 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-teal-50 hover:text-teal-800 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-teal-950/50 dark:hover:text-teal-200')}>
                    {isEn ? option.labelEn : option.labelAr}
                  </button>
                ))}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Need' : 'الاحتياج'}
                  <select value={discoveryFilters.needGroup} onChange={(event) => setDiscoveryFilters((current) => ({ ...current, needGroup: event.target.value as StoreDiscoveryFilters['needGroup'] }))} className={`mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-[13px] font-bold text-slate-900 dark:border-slate-600 dark:bg-[#0D1D27] dark:text-white ${FOCUS_RING}`}>
                    <option value="all">{isEn ? 'All needs' : 'كل الاحتياجات'}</option>
                    {needGroupOptions.map((option) => (
                      <option key={option.id} value={option.id}>{isEn ? option.labelEn : option.labelAr} ({formatCount(option.count, language)})</option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Size' : 'المقاس'}
                  <select value={discoveryFilters.size} onChange={(event) => setDiscoveryFilters((current) => ({ ...current, size: event.target.value }))} className={`mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-[13px] font-bold text-slate-900 dark:border-slate-600 dark:bg-[#0D1D27] dark:text-white ${FOCUS_RING}`}>
                    <option value="all">{isEn ? 'All sizes' : 'كل المقاسات'}</option>
                    {sizeOptions.map((option) => (
                      <option key={option.size} value={option.size}>{option.size} ({formatCount(option.count, language)})</option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="text-[11px] font-semibold leading-5 text-slate-600 dark:text-slate-300">
                {isEn ? 'Only what each listing declares counts — an unknown age or size is never guessed.' : 'الفلترة على قد ما كل منتج معلنه بنفسه — العمر أو المقاس المجهول ما بيتخمّنش.'}
              </p>
              {segment === 'offer' && (
                <p className="rounded-xl border border-dashed border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold leading-5 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-200">
                  {isDemoCatalog
                    ? (isEn ? 'Example offers only — no real discount, stock or deadline is claimed here.' : 'دي أمثلة عروض بس — مفيش خصم أو مخزون أو موعد انتهاء حقيقي بيتقال هنا.')
                    : (isEn ? 'Offers show only what the listing itself declares.' : 'العروض بتعرض اللي المنتج معلنه بنفسه بس.')}
                </p>
              )}
            </div>
          </div>
        </div>
        <p ref={resultsCountRef} tabIndex={-1} aria-live="polite" className="border-b border-slate-200 pb-2 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] text-[13px] font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">{isEn ? `Showing ${featuredItems.length + Math.min(visibleGridCount, gridItems.length)} of ${gridItems.length + featuredItems.length} results` : `بنعرض ${formatCount(featuredItems.length + Math.min(visibleGridCount, gridItems.length), language)} من ${formatCount(gridItems.length + featuredItems.length, language)} نتيجة`}</p>
        {gridItems.length + featuredItems.length > 0 ? (gridItems.length > 0 ? <><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{gridItems.slice(0, visibleGridCount).map(renderCard)}</div>{gridItems.length > visibleGridCount && <button type="button" onClick={() => { const next = visibleGridCount + GRID_PAGE_SIZE; setVisibleGridCount(next); if (next >= gridItems.length) window.setTimeout(() => resultsCountRef.current?.focus({ preventScroll: true }), 0); }} aria-label={isEn ? `Show ${Math.min(GRID_PAGE_SIZE, gridItems.length - visibleGridCount)} more results, ${gridItems.length - visibleGridCount} remaining` : `شوف ${formatCount(Math.min(GRID_PAGE_SIZE, gridItems.length - visibleGridCount), language)} نتيجة كمان، فاضل ${formatCount(gridItems.length - visibleGridCount, language)}`} className={`min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-[13px] font-extrabold text-teal-800 transition hover:border-teal-500 dark:border-slate-600 dark:bg-[#142430] dark:text-teal-200 ${FOCUS_RING}`}>{isEn ? `Show more (${gridItems.length - visibleGridCount} remaining)` : `شوف المزيد (فاضل ${formatCount(gridItems.length - visibleGridCount, language)})`}</button>}</> : null) : <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center dark:border-slate-600 dark:bg-[#142430]">{searchQuery.trim() ? <div className="mx-auto max-w-md text-start"><NekbaarAgentMoment kind="empty" variant="inline" size={56} language={isEn ? 'en' : 'ar'} profile={agentProfile} motionEnabled={motionEnabled} message={emptyState.title} detail={emptyState.body} /></div> : <><span aria-hidden="true" className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-2xl text-teal-700 dark:bg-teal-950/40 dark:text-teal-300">{emptyState.icon}</span><h3 className="mt-4 text-lg font-black text-slate-900 dark:text-white">{emptyState.title}</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-7 text-slate-700 dark:text-slate-200">{emptyState.body}</p></>}<button type="button" onClick={() => { emptyState.onAction(); window.setTimeout(() => (searchQuery.trim() ? storeSearchInputRef.current : resultsCountRef.current)?.focus({ preventScroll: true }), 0); }} className={`mt-5 min-h-11 rounded-xl bg-[#0F766E] px-7 text-sm font-extrabold text-white transition hover:bg-[#115E59] active:scale-[.97] ${FOCUS_RING}`}>{emptyState.action}</button></div>}
      </section>


      {showComparePanel && (
        <section data-testid="marketplace-compare-tray" className="rounded-2xl border border-teal-200 bg-teal-50/70 p-3 dark:border-teal-900/60 dark:bg-teal-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h3 ref={compareHeadingRef} tabIndex={-1} className="text-base font-black text-slate-900 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] dark:text-white">{isEn ? 'Compare selected items' : 'مقارنة اختياراتك'}</h3><p className="mt-0.5 text-[13px] font-semibold text-slate-700 dark:text-slate-200">{isEn ? 'Choose up to three items' : 'اختار لحد ٣ منتجات للمقارنة'}</p></div>
            <button type="button" onClick={() => { onToggleComparePanel(); window.setTimeout(() => { const target = storeSectionRef.current?.querySelector<HTMLElement>('button[aria-label^="Compare"], button[aria-label^="In compare"], button[aria-label^="قارن"], button[aria-label^="في المقارنة"]') || resultsCountRef.current; target?.focus({ preventScroll: true }); }, 0); }} className={`min-h-11 rounded-lg border border-teal-300 px-3 text-[13px] font-bold text-teal-900 dark:border-teal-700 dark:text-teal-100 ${FOCUS_RING}`}>{isEn ? 'Hide' : 'إخفاء'}</button>
          </div>
          {comparedItems.length ? <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">{comparedItems.slice(0, 3).map((item) => <div key={item.id} className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl bg-white p-2 dark:bg-[#142430]"><span className="min-w-0 flex-1 break-words text-[13px] font-bold leading-5 text-slate-800 dark:text-slate-100">{isEn ? item.nameEn : item.name}{cleanVariants(item)[0] ? <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">{isEn ? 'Size / option' : 'المقاس / الاختيار'}: {cleanVariants(item)[0]}{cleanVariants(item).length > 1 ? ` (+${formatCount(cleanVariants(item).length - 1, language)})` : ''}</span> : null}</span><span className="min-w-0 break-words text-[13px] font-black tabular-nums text-teal-800 dark:text-teal-200">{formatSafeCatalogPrice(item, currency, language)}</span><button type="button" onClick={() => { onToggleCompare(item); window.setTimeout(() => { if (document.activeElement === document.body) compareHeadingRef.current?.focus({ preventScroll: true }); }, 0); }} aria-label={isEn ? `Remove ${item.nameEn} from comparison` : `إزالة ${item.name} من المقارنة`} className={`min-h-11 min-w-11 rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700 ${FOCUS_RING}`}>×</button></div>)}</div> : <p className="mt-3 text-[13px] leading-6 text-slate-700 dark:text-slate-200">{isEn ? 'Tap Compare on any product and it will show up here.' : 'دوس «قارن» على أي منتج وهيظهر هنا.'}</p>}
        </section>
      )}

      {addCelebrationKey > 0 && gridItems.length + featuredItems.length > 0 && (
        <div key={addCelebrationKey} role="status" aria-live="polite" className={'nekbaar-feedback-in pointer-events-none fixed bottom-24 end-5 sm:bottom-5 z-40 max-w-[calc(100vw-2.5rem)] rounded-3xl border bg-white/95 p-3 shadow-[0_16px_40px_rgba(15,42,53,.22)] backdrop-blur-sm dark:bg-[#142430]/95 ' + (agentProfile === 'mother' ? 'border-[#e86a3d]/40 dark:border-[#e86a3d]/40' : 'border-teal-100 dark:border-teal-900/60')}>
          <NekbaarAgentMoment kind="success" variant="inline" size={48} announce={false} language={isEn ? 'en' : 'ar'} profile={agentProfile} motionEnabled={motionEnabled} message={isDemoCatalog
            ? (isEn ? 'Nice one! Added to the preview cart.' : 'برافو عليك! اتضاف لسلة المعاينة.')
            : (isEn ? 'Nice one! Added to your cart.' : 'برافو عليك! اتضاف للسلة.')} />
        </div>
      )}

      {isDemoCatalog && <p className="rounded-xl border border-dashed border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-6 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-200"><span aria-hidden="true">🧪</span> {isEn ? 'Preview only: items, imagery and prices are illustrative — no real payment, delivery, or booking here.' : 'معاينة فقط: المنتجات والصور والأسعار توضيحية، ومفيش دفع أو توصيل أو حجز فعلي هنا.'}</p>}
    </section>
  );
};
