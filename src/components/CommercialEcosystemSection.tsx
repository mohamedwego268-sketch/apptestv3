import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  COMMERCIAL_CATALOG,
  CartItem,
  CommercialCatalogItem,
  CountryCode,
  CurrencyCode,
  DemoOrder,
  DemoServiceBooking,
  DemoShippingAddress,
  LanguageCode,
  convertCatalogPrice,
  formatCurrency,
  getCountryMetadata,
  getEmptyStateCopy,
  isSupportedCurrencyCode,
  locText,
} from '../domain/familySpaceCore';
import { ThreeDIcon } from './ThreeDVisuals';
import { NekbaarMarketplaceExperience, StoreNeedsChildInput } from './NekbaarMarketplaceExperience';
import { SectionToolsDrawer } from './SectionToolsDrawer';
import {
  CARD_STOCK_PHOTO_URLS,
  CATEGORY_UNSPLASH_POOLS,
  getCardBackgroundSpec,
  getProductUnsplashImageUrl,
} from '../domain/cardBackgrounds';
import {
  BannerSlideItem,
  CollapsibleSectionCard,
  CompareArrowsIcon,
  FriendlyEmptyState,
  PASTEL_CARD_TONES,
  PastelTone,
  PrimaryCtaButton,
  SwipeableBannerCarousel,
} from './DesignSystem';
import { formatProductSequenceCode, useMaster } from '../services/MasterAppController';
import {
  NekbaarAgentAvatar,
  NekbaarAgentMoment,
  NekbaarAgentProfile,
  useNekbaarAgentProfile,
} from './NekbaarAgentAvatar';

interface CommercialEcosystemSectionProps {
  country: CountryCode;
  city?: string;
  currency: CurrencyCode;
  language: LanguageCode;
  cart: CartItem[];
  shippingAddress: DemoShippingAddress;
  orders: DemoOrder[];
  serviceBookings: DemoServiceBooking[];
  onCompleteDemoServiceBooking: (booking: DemoServiceBooking) => void;
  onAddProductToWishes: (item: CommercialCatalogItem) => void;
  onInspectCommercialItem: (item: CommercialCatalogItem) => void;
  onAddToCart: (item: CommercialCatalogItem, variant?: string) => void;
  onUpdateCartQuantity: (productId: number, delta: number, selectedVariant?: string) => void;
  onRemoveFromCart: (productId: number, selectedVariant?: string) => void;
  onUpdateShippingAddress: (patch: Partial<DemoShippingAddress>) => void;
  onCompleteDemoCheckout: (order: DemoOrder) => void;
  onShowToast?: (msg: string) => void;
  darkMode?: boolean;
  initialCategoryId?: string | null;
  initialOpenCheckout?: boolean;
  allowDemoData?: boolean;
  pendingServiceBooking?: CommercialCatalogItem | null;
  onConsumePendingServiceBooking?: () => void;
  /**
   * شخصية مساعد نكبر في لحظات السلة/الإتمام/الطلبات.
   * من غيرها بنقرأ سياق NekbaarAgentProfileProvider (الأم مرجانية)،
   * وأي prop صريح هنا بيغلب السياق.
   */
  agentProfile?: NekbaarAgentProfile;
  /**
   * Optional stage-needs wiring from App: one entry per child with stable
   * householdId/childId and ageMonths from the real birth date (null =
   * unknown, no recommendations). Absent = stage-needs panel stays hidden.
   */
  storeNeedsChildren?: readonly StoreNeedsChildInput[];
}

const CATEGORY_TONE_MAP: Record<string, PastelTone> = {
  toys: 'amber',
  nursery: 'indigo',
  doctor: 'emerald',
  clothing: 'rose',
  essentials: 'sky',
  courses: 'purple',
  sports: 'teal',
  events_parks: 'orange',
  books: 'cyan',
  nutrition: 'lime',
  furniture: 'pink',
  consultation: 'purple',
  delivery: 'teal',
  school: 'cyan',
  safety: 'emerald',
  travel: 'sky',
  family_home: 'pink',
  parent_care: 'rose',
};

type DeliveryStageIndex = 0 | 1 | 2 | 3;

interface DeliveryTimelineStage {
  index: DeliveryStageIndex;
  id: 'received' | 'preparing' | 'out_for_delivery' | 'delivered';
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  etaMinutes: number;
  icon: string;
  progressPct: number;
  courierCoords: { x: number; y: number };
}

const DELIVERY_TIMELINE_STAGES: DeliveryTimelineStage[] = [
  {
    index: 0,
    id: 'received',
    titleAr: 'تم استلام الطلب',
    titleEn: 'Order Received',
    subtitleAr: 'تم استلام الطلب وجارٍ تجهيزه',
    subtitleEn: 'Order received for preparation',
    etaMinutes: 28,
    icon: '📋',
    progressPct: 18,
    courierCoords: { x: 68, y: 128 },
  },
  {
    index: 1,
    id: 'preparing',
    titleAr: 'جاري التحضير والتغليف',
    titleEn: 'Preparing Order',
    subtitleAr: 'يتم تجهيز طلبك الآن',
    subtitleEn: 'Your order is being prepared',
    etaMinutes: 19,
    icon: '📦',
    progressPct: 48,
    courierCoords: { x: 142, y: 102 },
  },
  {
    index: 2,
    id: 'out_for_delivery',
    titleAr: 'المندوب في الطريق إليك',
    titleEn: 'Out for Delivery',
    subtitleAr: 'سيظهر تحديث حالة التوصيل هنا',
    subtitleEn: 'The delivery status will appear here',
    etaMinutes: 9,
    icon: '🛵',
    progressPct: 78,
    courierCoords: { x: 248, y: 74 },
  },
  {
    index: 3,
    id: 'delivered',
    titleAr: 'تم التوصيل بنجاح',
    titleEn: 'Delivered',
    subtitleAr: 'وصل الطلب لباب المنزل — نتمنى لطفلك أوقاتًا سعيدة!',
    subtitleEn: 'Delivered to your doorstep — enjoy!',
    etaMinutes: 0,
    icon: '🎉',
    progressPct: 100,
    courierCoords: { x: 332, y: 54 },
  },
];

// Arabic-aware search text: diacritics/tatweel dropped, ة/ه and ى/ي unified,
// so «لعبه خشبيه» still finds «لعبة خشبية».
const normalizeStoreSearchText = (value: string) => value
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
  // «اللعبة» and «لعبة» are the same search: drop the definite article on
  // both sides (short words like «الآن»/«الله» keep theirs).
  // «والألعاب»/«باللعبة»/«للأطفال» = «ألعاب»/«لعبة»/«أطفال»: drop a glued
  // conjunction/preposition before the article, then the article itself.
  .replace(/(^|\s)[وفبلك](?=ال\p{L}{2,})/gu, '$1')
  .replace(/(^|\s)لل(?=\p{L}{2,})/gu, '$1ال')
  .replace(/(^|\s)ال(?!له(?=\s|$))(?=\p{L}{2,})/gu, '$1')
  // Twice: «والألعاب»/«الألعاب»/«ألعاب» all land on the same token.
  .replace(/(^|\s)ال(?!له(?=\s|$))(?=\p{L}{2,})/gu, '$1')
  .replace(/(^|\s)ال(?=\s|$)/g, '$1')
  .replace(/\s+/g, ' ')
  .trim();

const EMPTY_CATALOG: CommercialCatalogItem[] = [];

const formatLocalDateInput = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Stored/demo data can be stale or hand-edited: never let NaN, a negative
// price, or a fractional/over-limit quantity reach a total or a saved order.
const safeMoneyValue = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 999_999_999_999 ? value : null;
const safeCatalogPrice = (
  priceEGP: unknown,
  priceSAR: unknown,
  currency: CurrencyCode,
): number | null => {
  const egp = safeMoneyValue(priceEGP);
  const sar = safeMoneyValue(priceSAR);
  if (currency === 'EGP' && egp === null) return null;
  if (currency === 'SAR' && sar === null) return null;
  if (egp === null && sar === null) return null;
  const converted = safeMoneyValue(convertCatalogPrice(egp ?? 0, sar ?? 0, currency));
  // A positive price that rounds to zero is unknown, not free.
  return converted === 0 && ((egp ?? 0) > 0 || (sar ?? 0) > 0) ? null : converted;
};
const safePositiveInteger = (value: unknown): number | null => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const floored = Math.floor(value);
  return floored > 0 ? floored : null;
};
const safeCartQuantity = (value: unknown): number | null => {
  const quantity = safePositiveInteger(value);
  return quantity === null ? null : Math.min(20, quantity);
};
const safeLineTotal = (unitPrice: unknown, quantity: unknown): number | null => {
  const price = safeMoneyValue(unitPrice);
  const count = safePositiveInteger(quantity);
  if (price === null || count === null) return null;
  const total = price * count;
  return Number.isFinite(total) ? total : null;
};
const formatSafeCurrency = (
  value: unknown,
  currency: CurrencyCode,
  language?: LanguageCode,
): string => {
  const safe = typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 999_999_999_999_999 ? value : null;
  return safe === null ? '—' : formatCurrency(safe, currency, language);
};
// Ratings outside 0-5 (or NaN) are unknown: they never pass a minimum
// filter, never win a rating sort, and are never displayed as fact.
const safeRating = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 5 ? value : null;
const cleanVariants = (item: CommercialCatalogItem): string[] => [...new Set(
  (item.variants || []).filter((variant) => typeof variant === 'string' && variant.trim()).map((variant) => variant.trim()),
)];
const FEATURED_RANK: Record<string, number> = { bestseller: 0, deal: 1, recommended: 2, new: 3 };
const formatCount = (value: number, language?: LanguageCode): string =>
  value.toLocaleString(language === 'en' ? 'en-US' : 'ar-SA');
// Short, honest titles: only the listing's own words, trimmed at a word
// boundary — no added benefit, rating, discount or urgency claim.
const shortHonestTitle = (value: string, maxLength = 54): string => {
  const clean = (value || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  const cut = clean.slice(0, maxLength + 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace >= 24 ? cut.slice(0, lastSpace) : clean.slice(0, maxLength)).trim()}…`;
};
// Unsplash demo imagery arrives at w=800/900 even into 48-216px slots:
// offer card-sized widths. URLs without a w= parameter (seller/partner
// imagery) are never rewritten or given fake width descriptors.
const responsiveSrcSet = (url: string): string | undefined => {
  if (!/^https:\/\/images\.unsplash\.com\//i.test(url) || !/[?&]w=\d+/.test(url)) return undefined;
  return [160, 320, 480, 800].map((width) => `${url.replace(/([?&])w=\d+/, `$1w=${width}`)} ${width}w`).join(', ');
};
// A real calendar date + a real clock time, in local time. String comparison
// alone would accept 2026-02-31 and a slot earlier today.
const parseBookingDateTime = (dateValue: string, timeValue: string): Date | null => {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue);
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeValue);
  if (!dateMatch || !timeMatch) return null;
  const parsed = new Date(
    Number(dateMatch[1]),
    Number(dateMatch[2]) - 1,
    Number(dateMatch[3]),
    Number(timeMatch[1]),
    Number(timeMatch[2]),
  );
  const isRealDate =
    parsed.getFullYear() === Number(dateMatch[1]) &&
    parsed.getMonth() === Number(dateMatch[2]) - 1 &&
    parsed.getDate() === Number(dateMatch[3]);
  return isRealDate ? parsed : null;
};

export const CommercialEcosystemSection: React.FC<CommercialEcosystemSectionProps> = ({
  country,
  city = country === 'SA' ? 'الرياض' : 'القاهرة',
  currency: currencyProp,
  language,
  cart,
  shippingAddress,
  orders,
  serviceBookings,
  onCompleteDemoServiceBooking,
  onAddProductToWishes,
  onInspectCommercialItem,
  onAddToCart,
  onUpdateCartQuantity,
  onRemoveFromCart,
  onCompleteDemoCheckout,
  onShowToast = () => {},
  darkMode,
  initialCategoryId = null,
  initialOpenCheckout = false,
  allowDemoData = false,
  pendingServiceBooking = null,
  onConsumePendingServiceBooking = () => {},
  agentProfile: agentProfileProp,
  storeNeedsChildren,
}) => {
  // ملف الأم (أو غيرها) من السياق المشترك، والـprop الصريح بيغلبه.
  // motionEnabled من نفس السياق: إيقاف الحركة يسري على الاحتفال والميلان والتمرير الناعم هنا كمان.
  const agentContext = useNekbaarAgentProfile();
  const agentProfile = agentProfileProp ?? agentContext.profile;
  const motionEnabled = agentContext.motionEnabled;
  const isEn = language === 'en';
  const currency: CurrencyCode = isSupportedCurrencyCode(currencyProp)
    ? currencyProp.trim().toUpperCase() as CurrencyCode : 'EGP';
  const displayCity = locText(city, language);
  const master = useMaster();
  // Preview must remain useful before the first merchant publishes real listings.
  // A successfully synced but empty remote catalog is not a reason to show a blank store.
  const hasPublishedRemoteListings = master.catalogSource === 'remote' && master.sequencedCatalog.length > 0;
  const isDemoCatalog = allowDemoData && !hasPublishedRemoteListings;
  const rawCatalogSource = hasPublishedRemoteListings
    ? master.sequencedCatalog
    : isDemoCatalog
      ? COMMERCIAL_CATALOG
      : EMPTY_CATALOG;
  const activeCatalogSource = useMemo(() => {
    const seen = new Set<number>();
    return rawCatalogSource.filter((item) => !seen.has(item.id) && seen.add(item.id));
  }, [rawCatalogSource]);
  const getItemGallery = React.useCallback((item: CommercialCatalogItem): string[] => {
    const sellerImages = [...new Set((item.galleryImages || []).filter((url) => /^https:\/\//i.test(url)))].slice(0, 8);
    if (sellerImages.length > 0) return sellerImages;
    if (!isDemoCatalog) return [];
    const pool = CATEGORY_UNSPLASH_POOLS[item.category] || [];
    if (pool.length === 0) return [getProductUnsplashImageUrl(item.category, item.id)];
    const start = Math.abs(item.id) % pool.length;
    return Array.from({ length: Math.min(3, pool.length) }, (_, index) => pool[(start + index) % pool.length]);
  }, [isDemoCatalog]);
  const catalogById = useMemo(
    () => new Map(activeCatalogSource.map((item) => [item.id, item])),
    [activeCatalogSource],
  );
  // Search haystacks + converted prices are built once per catalog/currency,
  // not re-normalized for every item on every keystroke.
  const catalogSearchIndex = useMemo(() => new Map(activeCatalogSource.map((item) => [item, {
    price: safeCatalogPrice(item.priceEGP, item.priceSAR, currency),
    haystack: normalizeStoreSearchText([
      formatProductSequenceCode(item.id), item.name, item.nameEn, item.categoryLabel, item.category, item.city || '', item.ageRange || '', item.ageStage || '',
      item.sellerName || '', item.providerName || '', item.partnerBrand || '',
      ...(item.variants || []).slice(0, 24), ...(item.specificationsAr || []).slice(0, 24),
      ...(item.specificationsEn || []).slice(0, 24), item.description, item.descriptionEn || '',
    ].join(' ').slice(0, 2400)),
  }])), [activeCatalogSource, currency]);
  // Price thresholds reuse the index's converted prices (no second pass).
  const catalogPriceValues = useMemo(() => [...catalogSearchIndex.values()]
    .map((entry) => entry.price)
    .filter((price): price is number => price !== null)
    .sort((a, b) => a - b), [catalogSearchIndex]);
  const priceRoundTo = (value: number) => Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(value, 1))) - 1));
  const lowPriceRaw = catalogPriceValues[Math.max(0, Math.floor((catalogPriceValues.length - 1) / 3))] ?? 0;
  const highPriceRaw = catalogPriceValues[Math.min(catalogPriceValues.length - 1, Math.floor(((catalogPriceValues.length - 1) * 2) / 3))] ?? 0;
  const lowPriceStep = priceRoundTo(lowPriceRaw);
  const highPriceStep = priceRoundTo(highPriceRaw);
  const lowPriceThreshold = catalogPriceValues.length ? Math.round(lowPriceRaw / lowPriceStep) * lowPriceStep : 0;
  const roundedHighPrice = catalogPriceValues.length ? Math.round(highPriceRaw / highPriceStep) * highPriceStep : 0;
  const highPriceThreshold = catalogPriceValues.length ? Math.max(roundedHighPrice, lowPriceThreshold + priceRoundTo(Math.max(highPriceRaw, lowPriceRaw))) : 0;
  const [segment, setSegment] = useState<'all' | 'product' | 'service' | 'offer'>('all');
  const [collectionFilter, setCollectionFilter] = useState<
    'all' | 'bestseller' | 'new' | 'deal' | 'recommended'
  >('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [catalogDisplayMode, setCatalogDisplayMode] = useState<'categories' | 'grid'>('categories');
  const [cityScopeFilter, setCityScopeFilter] = useState<'all' | 'local'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'rating'>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCartPanel, setShowCartPanel] = useState(initialOpenCheckout);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [priceRangeFilter, setPriceRangeFilter] = useState<'all' | 'underLow' | 'midRange' | 'aboveHigh'>('all');
  const [minRatingFilter, setMinRatingFilter] = useState<number>(0);
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'express' | 'local' | 'offers'>('all');

  const activeFiltersCount =
    (priceRangeFilter !== 'all' ? 1 : 0) +
    (!isDemoCatalog && minRatingFilter > 0 ? 1 : 0) +
    (availabilityFilter !== 'all' ? 1 : 0) +
    (collectionFilter !== 'all' ? 1 : 0) +
    (cityScopeFilter !== 'all' ? 1 : 0) +
    (segment !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const resetStoreFilters = () => {
    setPriceRangeFilter('all');
    setMinRatingFilter(0);
    setAvailabilityFilter('all');
    setCollectionFilter('all');
    setCityScopeFilter('all');
    setSegment('all');
    setCategoryFilter('all');
    setSearchQuery('');
  };

  // Store Flow View Mode: Catalog vs Dedicated Checkout (إتمام الطلب) vs Order Confirmed (تأكيد الطلب)
  const [storeFlowStep, setStoreFlowStep] = useState<'catalog' | 'checkout' | 'confirmed'>(
    initialOpenCheckout ? 'checkout' : 'catalog'
  );
  const [demoCheckoutProcessing, setDemoCheckoutProcessing] = useState(false);
  const [confirmedOrderSnapshot, setConfirmedOrderSnapshot] = useState<DemoOrder | null>(null);
  const [showOrders, setShowOrders] = useState(false);
  // Bounded history lists: counts say what is shown, show-more reveals rest.
  const [visibleDemoOrderCount, setVisibleDemoOrderCount] = useState(10);
  const [visibleBookingCount, setVisibleBookingCount] = useState(3);
  const demoOrdersHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const compareHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const bookingsHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const [showLiveTracking, setShowLiveTracking] = useState(initialCategoryId === 'live_tracking');
  const [expandedProductMetaIds, setExpandedProductMetaIds] = useState<number[]>([]);
  // Live-cart feedback: which product+size line just grew, and a gentle tilt
  // for the compact product card photo. Keyed by size so lines stay separate.
  const [recentlyAddedCartKey, setRecentlyAddedCartKey] = useState<string | null>(null);
  const [cardPhotoTilt, setCardPhotoTilt] = useState<{ id: number; x: number; y: number } | null>(null);
  const previousCartQuantitiesRef = useRef<Map<string, number> | null>(null);
  const recentlyAddedTimerRef = useRef<number | null>(null);
  const celebratedOrderRef = useRef<string | null>(null);
  const demoCheckoutTimerRef = useRef<number | null>(null);
  // Instant locks: state alone lets a same-tick double tap complete the demo
  // checkout (or submit the booking) twice and save two records.
  const demoCheckoutLockRef = useRef(false);
  const serviceBookingLockRef = useRef(false);
  const guidedPurchaseLockRef = useRef(0);
  const allowDemoDataRef = useRef(allowDemoData);
  allowDemoDataRef.current = allowDemoData;
  const checkoutSignatureRef = useRef('');
  useEffect(() => () => { if (demoCheckoutTimerRef.current !== null) window.clearTimeout(demoCheckoutTimerRef.current); }, []);
  useEffect(() => {
    const quantities = new Map<string, number>();
    cart.forEach((ci) => {
      const key = `${ci.productId}-${ci.selectedVariant || 'default'}`;
      quantities.set(key, (quantities.get(key) || 0) + (safeCartQuantity(ci.quantity) ?? 0));
    });
    const previous = previousCartQuantitiesRef.current;
    previousCartQuantitiesRef.current = quantities;
    if (!previous) return; // First render: nothing was just added.
    for (const [key, quantity] of quantities) {
      if (quantity > (previous.get(key) || 0)) {
        setRecentlyAddedCartKey(key);
        if (recentlyAddedTimerRef.current !== null) window.clearTimeout(recentlyAddedTimerRef.current);
        recentlyAddedTimerRef.current = window.setTimeout(() => setRecentlyAddedCartKey(null), 1600);
        break;
      }
    }
  }, [cart]);
  useEffect(() => () => {
    if (recentlyAddedTimerRef.current !== null) window.clearTimeout(recentlyAddedTimerRef.current);
  }, []);
  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // حركة مسموحة بس لو إعداد السياق شغّال والجهاز مش طالب تقليل حركة.
  const motionAllowed = () => motionEnabled && !prefersReducedMotion();
  const scrollBehavior = (): ScrollBehavior => (motionAllowed() ? 'smooth' : 'auto');
  const [trackingStageIdx, setTrackingStageIdx] = useState<DeliveryStageIndex>(2);
  const [isAutoSimulatingDelivery, setIsAutoSimulatingDelivery] = useState<boolean>(false);
  const [driverInstructionNote, setDriverInstructionNote] = useState(
    isEn ? 'Leave at door / Don’t ring bell (baby sleeping)' : 'يرجى الاتصال عند الوصول وعدم رن الجرس (الطفل نائم)'
  );
  const [selectedServiceForBooking, setSelectedServiceForBooking] = useState<CommercialCatalogItem | null>(null);
  const [serviceBookingDate, setServiceBookingDate] = useState(() => formatLocalDateInput(new Date(Date.now() + 86400000)));
  const [serviceBookingTime, setServiceBookingTime] = useState('10:00');
  const [serviceBookingBeneficiary, setServiceBookingBeneficiary] = useState('');
  const [serviceBookingNotes, setServiceBookingNotes] = useState('');
  const [confirmedServiceBooking, setConfirmedServiceBooking] = useState<DemoServiceBooking | null>(null);

  // Legacy-path focus: entering checkout/booking (or returning to the new
  // storefront) unmounts the button that was clicked, so focus would fall
  // to <body>. Move it to the destination panel/heading on real transitions
  // only — never on first mount.
  const previousStoreFlowRef = useRef(storeFlowStep);
  const previousBookingKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const previousFlow = previousStoreFlowRef.current;
    previousStoreFlowRef.current = storeFlowStep;
    const bookingKey = confirmedServiceBooking?.id || (selectedServiceForBooking ? `booking-${selectedServiceForBooking.id}` : null);
    const previousBookingKey = previousBookingKeyRef.current;
    previousBookingKeyRef.current = bookingKey;
    const behavior: ScrollBehavior = motionEnabled && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto';
    const timer = window.setTimeout(() => {
      const active = document.activeElement;
      if (active && active !== document.body && active.matches('input, textarea, select, [contenteditable="true"]')) return;
      if (bookingKey && bookingKey !== previousBookingKey) {
        const panel = document.getElementById('service-booking-flow');
        panel?.scrollIntoView({ behavior, block: 'start' });
        panel?.focus({ preventScroll: true });
      } else if (previousFlow !== storeFlowStep && storeFlowStep !== 'catalog') {
        const panel = document.getElementById('shopping-cart-panel');
        panel?.scrollIntoView({ behavior, block: 'start' });
        panel?.focus({ preventScroll: true });
      } else if ((previousFlow !== 'catalog' && storeFlowStep === 'catalog' && !bookingKey) || (previousBookingKey && !bookingKey)) {
        const heading = document.querySelector<HTMLElement>('[data-testid="nekbaar-marketplace-v2"] h1'); heading?.scrollIntoView({ behavior, block: 'start' }); heading?.focus({ preventScroll: true });
      }
    }, 80);
    return () => window.clearTimeout(timer);
  }, [storeFlowStep, selectedServiceForBooking, confirmedServiceBooking, motionEnabled]);

  // Product comparison state (up to 3 preview samples side-by-side)
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const compareIdsRef = useRef<number[]>([]);
  const applyCompareIds = (next: number[]) => { compareIdsRef.current = next; setCompareIds(next); };
  const [showComparePanel, setShowComparePanel] = useState<boolean>(false);

  const comparedItems = compareIds.slice(0, 3).flatMap((id) => { const item = catalogById.get(id); return item ? [item] : []; });

  const handleToggleCompareItem = (item: CommercialCatalogItem) => {
    const currentCompareIds = compareIdsRef.current;
    if (currentCompareIds.includes(item.id)) {
      applyCompareIds(currentCompareIds.filter((id) => id !== item.id));
      onShowToast(
        isEn
          ? `Removed "${item.nameEn}" from comparison`
          : `اتشال «${item.name}» من المقارنة`
      );
      return;
    }
    // المقارنة ٣ بس: لو مليانة، الأقدم بيتبدّل ونقول كده بصراحة.
    const replaced = currentCompareIds.length >= 3
      ? catalogById.get(currentCompareIds[0])
      : undefined;
    const next = currentCompareIds.length >= 3
      ? [...currentCompareIds.slice(1), item.id]
      : [...currentCompareIds, item.id];
    applyCompareIds(next);
    setShowComparePanel(true);
    onShowToast(
      replaced
        ? isEn
          ? `Added "${item.nameEn}" and removed "${replaced.nameEn}" — comparison holds 3`
          : `اتضاف «${item.name}» واتشال «${replaced.name}» — المقارنة ٣ بس`
        : isEn
          ? `Added "${item.nameEn}" to comparison (${next.length}/3)`
          : `اتضاف «${item.name}» للمقارنة (${next.length}/3)`
    );
  };

  useEffect(() => {
    if (!isDemoCatalog) return;
    setMinRatingFilter(0);
    setSortBy((current) => current === 'rating' ? 'featured' : current);
  }, [isDemoCatalog]);

  useEffect(() => {
    if (!isAutoSimulatingDelivery) return;
    // إيقاف الحركة يوقف المحاكاة المتحركة كمان، مش بس الأنيميشن.
    if (!motionAllowed()) { setIsAutoSimulatingDelivery(false); return; }
    const timer = window.setInterval(() => {
      setTrackingStageIdx((prev) => ((prev + 1) % 4) as DeliveryStageIndex);
    }, 2400);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAutoSimulatingDelivery, motionEnabled]);

  // Dedicated Full-Page Category View state (null = Categorized Horizontal Rows overview)
  const [activeCategoryPageId, setActiveCategoryPageId] = useState<string | null>(
    initialCategoryId === 'live_tracking' ? null : initialCategoryId
  );

  useEffect(() => {
    if (initialCategoryId !== undefined) {
      if (initialCategoryId === 'live_tracking') {
        setActiveCategoryPageId(null);
        setStoreFlowStep('catalog');
        setShowCartPanel(false);
        setShowLiveTracking(true);
      } else {
        setActiveCategoryPageId(initialCategoryId);
        if (initialCategoryId) {
          setStoreFlowStep('catalog');
          setShowCartPanel(false);
        }
      }
    }
  }, [initialCategoryId]);

  useEffect(() => {
    if (initialOpenCheckout) {
      setShowCartPanel(true);
      setStoreFlowStep('checkout');
    }
  }, [initialOpenCheckout]);

  // Product modal's primary CTA advances straight to the cart, even when the
  // checkout flag was already set from an earlier visit to the cart.
  useEffect(() => {
    const openCart = () => {
      setShowOrders(false);
      setSelectedServiceForBooking(null);
      setConfirmedServiceBooking(null);
      setShowCartPanel(true);
      setStoreFlowStep('checkout');
    };
    window.addEventListener('nekbaar:open-cart', openCart);
    return () => window.removeEventListener('nekbaar:open-cart', openCart);
  }, []);

  // Stable identity: a fresh array each render would invalidate the
  // marketplace category counts/image memos on every keystroke.
  const STORE_CATEGORY_SECTIONS = React.useMemo(() => [
    {
      id: 'toys',
      titleAr: '🧸 ألعاب مونتيسوري وتنمية الذكاء',
      titleEn: '🧸 Montessori & STEM Toys',
      subtitleAr: 'ألعاب خشبية آمنة وبازل لتنمية الذكاء بدون شاشات',
      subtitleEn: 'Wooden Montessori sets, STEM kits & balance bikes',
      badgeAr: '🧸 ألعاب مونتيسوري',
      badgeEn: '🧸 Montessori Toys',
      emoji: '🧸',
      bgKey: 'toys' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.toys,
      matchCategories: ['toys'],
    },
    {
      id: 'nursery',
      titleAr: '📚 حضانات ومدارس',
      titleEn: '📚 Nurseries & Preschools',
      subtitleAr: 'استكشف الحضانات والمدارس القريبة وتعرّف على تفاصيلها',
      subtitleEn: 'Explore nearby nurseries and preschools',
      badgeAr: '📚 حضانات ومدارس',
      badgeEn: '📚 Nurseries & Schools',
      emoji: '📚',
      bgKey: 'nursery' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.nursery,
      matchCategories: ['nursery'],
    },
    {
      id: 'doctor',
      titleAr: '🩺 أطباء أطفال وعيادات متخصصة',
      titleEn: '🩺 Pediatricians & Clinics',
      subtitleAr: 'خيارات لطب الأطفال والتغذية وطب الأسنان',
      subtitleEn: 'Pediatric, nutrition and dental care options',
      badgeAr: '🩺 أطباء أطفال',
      badgeEn: '🩺 Pediatricians',
      emoji: '🩺',
      bgKey: 'doctor' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.doctor,
      matchCategories: ['doctor'],
    },
    {
      id: 'clothing',
      titleAr: '👗 ألبسة قطنية وأزياء أطفال',
      titleEn: '👗 Organic Cotton Apparel',
      subtitleAr: 'ملابس قطنية وأحذية مريحة للأطفال',
      subtitleEn: 'Cotton clothing and comfortable footwear',
      badgeAr: '👗 ألبسة قطنية',
      badgeEn: '👗 Cotton Apparel',
      emoji: '👗',
      bgKey: 'clothing' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.clothing,
      matchCategories: ['clothing'],
    },
    {
      id: 'essentials',
      titleAr: '🍼 مستلزمات عائلية وعناية يومية',
      titleEn: '🍼 Daily Baby Essentials',
      subtitleAr: 'عربيات أطفال، كراسي سيارة، ومنتجات عناية طبيعية',
      subtitleEn: 'Strollers, car seats & natural baby care bundles',
      badgeAr: '🍼 مستلزمات عائلية',
      badgeEn: '🍼 Family Essentials',
      emoji: '🍼',
      bgKey: 'essentials' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.essentials,
      matchCategories: ['essentials'],
    },
    {
      id: 'courses',
      titleAr: '🎨 كورسات أطفال وتنمية مهارات',
      titleEn: '🎨 Kids Skill Academies',
      subtitleAr: 'برمجة، روبوتيكس، رسم، وحساب ذهني تفاعلي',
      subtitleEn: 'Coding, robotics, art workshops & mental math',
      badgeAr: '🎨 كورسات أطفال',
      badgeEn: '🎨 Kids Courses',
      emoji: '🎨',
      bgKey: 'courses' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.courses,
      matchCategories: ['courses'],
    },
    {
      id: 'sports',
      titleAr: '⚽ ملاعب وأنشطة رياضية',
      titleEn: '⚽ Sports Academies',
      subtitleAr: 'سباحة، كرة قدم، جمباز، وكاراتيه للأبطال',
      subtitleEn: 'Swimming, football, gymnastics & karate academies',
      badgeAr: '⚽ ملاعب وأنشطة',
      badgeEn: '⚽ Sports & Play',
      emoji: '⚽',
      bgKey: 'sports' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.sports,
      matchCategories: ['sports'],
    },
    {
      id: 'events_parks',
      titleAr: '🎪 ملاهي وأعياد ميلاد وخروجات',
      titleEn: '🎪 Parks & Birthday Parties',
      subtitleAr: 'أماكن للعب وخيارات لتنظيم أعياد الميلاد',
      subtitleEn: 'Indoor play spaces and birthday packages',
      badgeAr: '🎪 ملاهي وأعياد ميلاد',
      badgeEn: '🎪 Parks & Birthdays',
      emoji: '🎪',
      bgKey: 'events_parks' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.events_parks,
      matchCategories: ['events_parks'],
    },
    {
      id: 'books',
      titleAr: '📖 قصص وكتب أطفال تفاعلية',
      titleEn: '📖 Interactive Storybooks',
      subtitleAr: 'قصص قبل النوم وموسوعات مصورة بالعربي والإنجليزي',
      subtitleEn: 'Bedtime stories, pop-up books & illustrated tales',
      badgeAr: '📖 قصص وكتب',
      badgeEn: '📖 Books & Stories',
      emoji: '📖',
      bgKey: 'books' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.books,
      matchCategories: ['books'],
    },
    {
      id: 'nutrition',
      titleAr: '🍱 تغذية صحية ولانش بوكس',
      titleEn: '🍱 Healthy Kids Nutrition',
      subtitleAr: 'وجبات صحية طازجة وسناكس طبيعية بدون سكر',
      subtitleEn: 'Fresh organic meals & zero-sugar fruit snacks',
      badgeAr: '🍱 تغذية صحية',
      badgeEn: '🍱 Healthy Nutrition',
      emoji: '🍱',
      bgKey: 'nutrition' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.nutrition,
      matchCategories: ['nutrition'],
    },
    {
      id: 'furniture',
      titleAr: '🪑 أثاث غرف الأطفال ومونتيسوري',
      titleEn: '🪑 Kids Montessori Furniture',
      subtitleAr: 'سراير مونتيسوري، مكاتب مذاكرة، ووحدات تخزين آمنة',
      subtitleEn: 'Montessori floor beds, desks & safe organizers',
      badgeAr: '🪑 أثاث غرف الأطفال',
      badgeEn: '🪑 Kids Furniture',
      emoji: '🪑',
      bgKey: 'furniture' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.furniture,
      matchCategories: ['furniture'],
    },
    {
      id: 'school',
      titleAr: '🎒 المدرسة ومستلزماتها',
      titleEn: '🎒 School Essentials',
      subtitleAr: 'حقائب وأدوات مدرسية وتنظيم يوم الطفل',
      subtitleEn: 'Backpacks, school supplies and everyday organization',
      badgeAr: '🎒 مستلزمات المدرسة',
      badgeEn: '🎒 School Essentials',
      emoji: '🎒',
      bgKey: 'books' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.books,
      matchCategories: ['school'],
    },
    {
      id: 'safety',
      titleAr: '🛡️ أمان الطفل وسلامته',
      titleEn: '🛡️ Child Safety',
      subtitleAr: 'مقاعد السيارة والحماية ومستلزمات السلامة',
      subtitleEn: 'Car seats, childproofing and safety essentials',
      badgeAr: '🛡️ الأمان والسلامة',
      badgeEn: '🛡️ Safety Essentials',
      emoji: '🛡️',
      bgKey: 'doctor' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.doctor,
      matchCategories: ['safety'],
    },
    {
      id: 'travel',
      titleAr: '🧳 السفر والتنقل مع الأطفال',
      titleEn: '🧳 Family Travel',
      subtitleAr: 'عربات السفر وحقائب الأطفال واحتياجات الخروج',
      subtitleEn: 'Travel strollers, kids luggage and outing essentials',
      badgeAr: '🧳 السفر والتنقل',
      badgeEn: '🧳 Travel & Outings',
      emoji: '🧳',
      bgKey: 'essentials' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.essentials,
      matchCategories: ['travel'],
    },
    {
      id: 'family_home',
      titleAr: '🏡 البيت واحتياجات الأسرة',
      titleEn: '🏡 Family Home',
      subtitleAr: 'تنظيم المنزل وأدوات الاستخدام اليومي للأسرة',
      subtitleEn: 'Home organization and everyday family essentials',
      badgeAr: '🏡 البيت والأسرة',
      badgeEn: '🏡 Family Home',
      emoji: '🏡',
      bgKey: 'family' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.family,
      matchCategories: ['family_home'],
    },
    {
      id: 'parent_care',
      titleAr: '💚 عناية واحتياجات الوالدين',
      titleEn: '💚 Parent Care',
      subtitleAr: 'منتجات واحتياجات تساعد الأم والأب في يومهم',
      subtitleEn: 'Everyday products and essentials for parents',
      badgeAr: '💚 احتياجات الوالدين',
      badgeEn: '💚 Parent Essentials',
      emoji: '💚',
      bgKey: 'consultation' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.consultation,
      matchCategories: ['parent_care'],
    },
    {
      id: 'services',
      titleAr: '👩‍⚕️ استشارات تربوية واحتياجات الأسرة',
      titleEn: '👩‍⚕️ Consultations & Delivery',
      subtitleAr: 'جلسات إرشاد وتخاطب أونلاين وخيارات توصيل',
      subtitleEn: 'Online parenting consultations & delivery options',
      badgeAr: '👩‍⚕️ استشارات وتوصيل',
      badgeEn: '👩‍⚕️ Consultations',
      emoji: '👩‍⚕️',
      bgKey: 'consultation' as const,
      imageUrl: CARD_STOCK_PHOTO_URLS.consultation,
      matchCategories: ['consultation', 'delivery'],
    },
  ] as const, []);

  const openCategoryFullPage = (secId: string) => {
    setActiveCategoryPageId(secId);
    setCategoryFilter('all');
    setStoreFlowStep('catalog');
    setShowCartPanel(false);
  };

  const beginServiceBooking = React.useCallback((item: CommercialCatalogItem) => {
    if (!allowDemoDataRef.current) {
      onShowToast(isEn
        ? 'Service booking is not active yet — nothing was sent to the provider.'
        : 'حجز الخدمات لسه مش مفعّل، ومفيش طلب اتبعت لمقدم الخدمة.');
      return;
    }
    serviceBookingLockRef.current = false;
    setShowOrders(false);
    setSelectedServiceForBooking(item);
    setConfirmedServiceBooking(null);
    setServiceBookingDate(formatLocalDateInput(new Date(Date.now() + 86400000)));
    setServiceBookingTime('10:00');
    setServiceBookingBeneficiary('');
    setServiceBookingNotes('');
    setShowCartPanel(false);
    setShowLiveTracking(false);
    setActiveCategoryPageId(null);
    setStoreFlowStep('catalog');
    window.setTimeout(() => {
      const panel = document.getElementById('service-booking-flow');
      panel?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
      panel?.focus({ preventScroll: true });
    }, 80);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEn, onShowToast]);

  useEffect(() => {
    if (allowDemoData) return;
    setSelectedServiceForBooking(null);
    setConfirmedServiceBooking(null);
  }, [allowDemoData]);

  const consumedPendingBookingRef = useRef<CommercialCatalogItem | null>(null);
  useEffect(() => {
    if (!pendingServiceBooking) { consumedPendingBookingRef.current = null; return; }
    if (consumedPendingBookingRef.current === pendingServiceBooking) return;
    consumedPendingBookingRef.current = pendingServiceBooking;
    beginServiceBooking(pendingServiceBooking);
    onConsumePendingServiceBooking();
  }, [pendingServiceBooking, onConsumePendingServiceBooking, beginServiceBooking]);

  const inspectStoreItem = (item: CommercialCatalogItem) => {
    const galleryImages = getItemGallery(item);
    onInspectCommercialItem({
      ...item,
      imageUrl: item.imageUrl || galleryImages[0],
      galleryImages,
      isDemoData: isDemoCatalog,
    });
  };

  const renderCompactProductCard = (
    item: CommercialCatalogItem,
    layoutMode: 'carousel' | 'grid'
  ) => {
    const priceVal = safeCatalogPrice(item.priceEGP, item.priceSAR, currency);
    const origVal = safeCatalogPrice(item.originalPriceEGP, item.originalPriceSAR, currency);
    const displayTitle = isEn ? item.nameEn : item.name;
    const toneKey = CATEGORY_TONE_MAP[item.category] || 'amber';
    const tone = PASTEL_CARD_TONES[toneKey];
    const itemGallery = getItemGallery(item);
    const stockImageUrl = itemGallery[0] || (item.imageUrl && /^https:\/\//i.test(item.imageUrl) ? item.imageUrl : isDemoCatalog ? getProductUnsplashImageUrl(item.category, item.id) : '');
    const itemBgSpec = getCardBackgroundSpec(item.category, darkMode, stockImageUrl || undefined);
    // Exactly one badge per card (same honesty order as the marketplace
    // card): a paid promotion is never hidden, sample discount/offer/new
    // tags and ratings are not shown as real claims in the preview catalog.
    // A still-priced item is never "-100%": cap the rounded claim at 99.
    const compactDiscount = origVal !== null && priceVal !== null && origVal > priceVal
      ? Math.min(priceVal > 0 ? 99 : 100, Math.floor((1 - priceVal / origVal) * 100)) : 0;
    const variants = cleanVariants(item);
    const safeDuration = typeof item.serviceDurationMinutes === 'number' && Number.isFinite(item.serviceDurationMinutes) && item.serviceDurationMinutes > 0
      ? Math.round(item.serviceDurationMinutes) : null;
    const compactBadge = item.isSponsored
      ? (isDemoCatalog ? (isEn ? 'Example paid ad' : 'مثال إعلان ممول') : (isEn ? 'Paid promotion' : 'إعلان ممول'))
      : !isDemoCatalog && compactDiscount > 0
        ? `-${formatCount(compactDiscount, language)}%`
        : item.kind === 'service'
          ? (isEn ? 'Service' : 'خدمة')
          : !isDemoCatalog && (item.collectionTag === 'deal' || item.kind === 'offer')
            ? (isEn ? 'Offer' : 'عرض')
            : !isDemoCatalog && item.collectionTag === 'new'
              ? (isEn ? 'New' : 'جديد')
              : `${item.emoji} ${locText(item.categoryLabel, language)}`;

    return (
      <div
        key={`${layoutMode}-${item.id}`}
        data-store-product-card={item.id}
        className={`${
          layoutMode === 'carousel'
            ? 'w-[min(76vw,216px)] sm:w-[224px] shrink-0'
            : 'w-full'
        } rounded-2xl sm:rounded-[22px] border ${tone.card} bg-[var(--color-surface)] dark:bg-[#101D26] dark:border-[#1E3646] p-2.5 sm:p-3 flex flex-col justify-between gap-2 soft-card-surface shadow-sm hover:shadow-lg ${motionEnabled ? 'hover:-translate-y-1 active:scale-[0.985]' : ''} motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 transition-all motion-reduce:transition-none group`}
      >
        <div className="space-y-1.5">
          {/* Premium Visual Thumbnail with Real Unsplash Stock Image + Directional Gradient + Glassmorphic Title Container */}
          <div
            onClick={() => inspectStoreItem(item)}
            onPointerMove={(event) => {
              if (event.pointerType === 'touch' || !motionAllowed()) return;
              const rect = event.currentTarget.getBoundingClientRect();
              if (rect.width === 0 || rect.height === 0) return;
              const px = (event.clientX - rect.left) / rect.width - 0.5;
              const py = (event.clientY - rect.top) / rect.height - 0.5;
              const nextTilt = {
                id: item.id,
                x: Math.max(-4, Math.min(4, -py * 8)),
                y: Math.max(-4, Math.min(4, px * 8)),
              };
              // Skip sub-degree moves: this state re-renders the whole section.
              if (cardPhotoTilt?.id === item.id
                && Math.abs(cardPhotoTilt.x - nextTilt.x) < 0.6
                && Math.abs(cardPhotoTilt.y - nextTilt.y) < 0.6) return;
              setCardPhotoTilt(nextTilt);
            }}
            onPointerLeave={() => setCardPhotoTilt((current) => (current?.id === item.id ? null : current))}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                inspectStoreItem(item);
              }
            }}
            data-image-card="true"
            aria-label={isEn ? `View ${displayTitle}` : `عرض ${displayTitle}`}
            style={{ backgroundImage: itemBgSpec.backgroundImageCss }}
            className="image-bg-card relative overflow-hidden rounded-[18px] p-2 min-h-[168px] sm:min-h-[184px] cursor-pointer flex flex-col justify-between gap-1.5 shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"
          >
            {stockImageUrl && <img
              src={stockImageUrl}
              srcSet={responsiveSrcSet(stockImageUrl)}
              sizes="(max-width: 640px) 76vw, 224px"
              alt=""
              aria-hidden="true"
              width={448}
              height={368}
              loading="lazy"
              decoding="async" referrerPolicy="no-referrer"
              onError={(e) => {
                const target = e.currentTarget;
                if (target.src !== itemBgSpec.imagePath) {
                  target.src = itemBgSpec.imagePath;
                }
              }}
              style={cardPhotoTilt?.id === item.id ? { transform: `perspective(800px) rotateX(${cardPhotoTilt.x.toFixed(2)}deg) rotateY(${cardPhotoTilt.y.toFixed(2)}deg) scale(1.03)` } : undefined}
              className={`nekbaar-product-photo absolute inset-0 w-full h-full ${item.kind === 'product' ? 'object-contain p-3 bg-white' : 'object-cover'} pointer-events-none opacity-90 dark:opacity-85 ${motionEnabled ? 'group-hover:scale-105' : ''} motion-reduce:group-hover:scale-100 transition-transform duration-300 ease-out will-change-transform motion-reduce:transition-none`}
            /> }
            {/* Directional Gradient Scrim (WCAG AAA Contrast for Bottom Text, Vibrant Image Top) */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background: darkMode
                  ? 'linear-gradient(to top, rgba(11, 19, 26, 0.95) 0%, rgba(16, 29, 38, 0.62) 52%, rgba(11, 19, 26, 0.28) 100%)'
                  : 'linear-gradient(to top, rgba(255, 255, 255, 0.94) 0%, rgba(248, 250, 252, 0.65) 50%, rgba(255, 255, 255, 0.22) 100%)',
              }}
            />

            <div className="relative z-10 flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="image-card-badge px-1.5 py-0.5 rounded-full text-[11px] font-extrabold leading-4 break-words shadow-2xs max-w-full">
                {compactBadge}
              </span>
            </div>

            <div className="relative z-10 image-card-glass-panel rounded-lg px-2 py-1 flex items-end justify-between gap-1">
              <h4 className="image-card-title min-w-0 text-[11px] sm:text-xs font-extrabold leading-5 break-words">
                {displayTitle}
              </h4>
            </div>
          </div>
          {item.kind === 'service' ? (
            <div className="flex flex-wrap items-center gap-1.5 px-0.5 text-[11px] font-extrabold text-[var(--color-muted)]">
              <span className="rounded-md bg-teal-500/10 text-teal-700 dark:text-[#2DD4BF] px-1.5 py-0.5">⏱ {safeDuration ? `${formatCount(safeDuration, language)} ${isEn ? 'min' : 'دقيقة'}` : (isEn ? 'Duration on request' : 'المدة حسب الاتفاق')}</span>
              {item.bookingRequired && <span className="rounded-md bg-amber-500/10 text-amber-800 dark:text-amber-300 px-1.5 py-0.5">📅 {isEn ? 'Booking required' : 'يتطلب حجزاً'}</span>}
              {item.providerName && <span className="min-w-0 break-words leading-4">{item.providerName}</span>}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1 px-0.5 text-[11px] font-bold text-[var(--color-muted)]">
              {item.partnerBrand && <span className="rounded-md bg-[var(--color-control-muted)] px-1.5 py-0.5 break-words leading-4 max-w-full">🏷 {item.partnerBrand}</span>}
              {(item.ageRange || item.ageStage) && <span className="rounded-md bg-amber-500/10 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 font-extrabold">👶 {isEn ? 'Age: ' : 'العمر: '}{item.ageRange || (item.ageStage === 'all' ? (isEn ? 'All ages' : 'كل الأعمار') : `${item.ageStage} ${isEn ? 'years' : 'سنوات'}`)}</span>}
              {variants.length > 0 && <span className="rounded-md bg-teal-500/10 text-teal-800 dark:text-teal-200 px-1.5 py-0.5 font-extrabold break-words leading-4 max-w-full" title={isEn ? 'Quick add uses this size/option; change it from the product details' : 'الإضافة السريعة بالمقاس/الاختيار ده؛ غيّره من تفاصيل المنتج'}>📏 {isEn ? 'Size / option: ' : 'المقاس / الاختيار: '}{locText(variants[0], language)}{variants.length > 1 ? ` (+${formatCount(variants.length - 1, language)})` : ''}</span>}
            </div>
          )}

          {/* Layer 3 (Metadata & Tags Carousel): Hidden by default, revealed only on explicit user trigger */}
          {expandedProductMetaIds.includes(item.id) && (
            <div
              data-card-layer="3-metadata-carousel"
              className="flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--color-muted)] px-0.5 min-w-0 animate-page-enter"
            >
              <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1 py-0.5">
                <span className="px-1.5 py-0.5 rounded-md bg-[var(--color-control-muted)] dark:bg-[#142430] shrink-0">
                  📍 {locText(item.city, language)}
                </span>
                {!isDemoCatalog && item.deliveryEstimateAr && (
                  <span className="px-1.5 py-0.5 rounded-md bg-teal-500/10 text-teal-700 dark:text-[#2DD4BF] font-extrabold shrink-0">
                    🚚 {isEn ? item.deliveryEstimateEn : item.deliveryEstimateAr}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => inspectStoreItem(item)}
                aria-label={isEn ? `Details for ${displayTitle}` : `تفاصيل ${displayTitle}`}
                className="min-h-11 min-w-11 inline-flex items-center justify-center px-2 text-[11px] font-extrabold text-[#0f766e] dark:text-[#A5F3FC] hover:underline shrink-0 ms-auto cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"
              >
                {isEn ? 'Details' : 'تفاصيل'}
              </button>
            </div>
          )}
        </div>

        {/* Layer 2 (Action Footer): Fixed, non-overlapping horizontal action row for primary buttons */}
        <div
          data-card-layer="2-action-footer"
          className="pt-2 border-t border-[var(--color-border)]/70 dark:border-[#1E3646] flex flex-wrap items-center justify-between gap-1.5 min-w-0"
        >
          <div className="flex flex-col min-w-0 flex-1 basis-[120px]">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 tabular-nums">
              {!isDemoCatalog && origVal !== null && priceVal !== null && origVal > priceVal && (
                <span className="text-[11px] line-through text-[var(--color-muted)]">
                  {formatSafeCurrency(origVal, currency, language)}
                </span>
              )}
              <strong className="text-sm font-black text-[var(--color-text)] break-words">
                {formatSafeCurrency(priceVal, currency, language)}
              </strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1 ms-auto">
            {/* Explicit Metadata & Tags Toggle Button (Hidden by Default) */}
            <button
              type="button"
              onClick={() =>
                setExpandedProductMetaIds((prev) =>
                  prev.includes(item.id)
                    ? prev.filter((id) => id !== item.id)
                    : [...prev, item.id]
                )
              }
              aria-expanded={expandedProductMetaIds.includes(item.id)}
              title={isEn ? 'Toggle location, age & delivery info' : 'عرض الموقع والسن والتوصيل'}
              aria-label={expandedProductMetaIds.includes(item.id) ? (isEn ? `Hide extra details for ${displayTitle}` : `إخفاء تفاصيل ${displayTitle}`) : (isEn ? `Show extra details for ${displayTitle}` : `عرض تفاصيل ${displayTitle}`)}
              className={`min-w-11 min-h-11 rounded-xl border text-[11px] font-extrabold flex items-center justify-center shadow-2xs ${motionEnabled ? 'active:scale-90' : ''} motion-reduce:active:scale-100 transition-all motion-reduce:transition-none shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] ${
                expandedProductMetaIds.includes(item.id)
                  ? 'border-[#0d9488] bg-[#0d9488]/15 text-[#0d9488] dark:text-[#2DD4BF]'
                  : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-muted)] hover:border-[#0d9488]'
              }`}
            >
              ℹ️
            </button>

            {/* Product comparison toggle button (dual opposing arrows ⇄) */}
            <button
              type="button"
              onClick={() => handleToggleCompareItem(item)}
              aria-pressed={compareIds.includes(item.id)}
              title={
                compareIds.includes(item.id)
                  ? isEn
                    ? 'In Comparison (Tap to remove)'
                    : 'مضاف للمقارنة (اضغط للإزالة)'
                  : isEn
                  ? 'Compare Product Specs'
                  : 'قارن مواصفات وسعر المنتج'
              }
              aria-label={isEn ? `Compare ${displayTitle}` : `مقارنة ${displayTitle}`}
              className={`min-h-11 min-w-11 px-2.5 rounded-xl border text-[11px] font-extrabold flex items-center justify-center gap-1 shadow-2xs ${motionEnabled ? 'active:scale-90' : ''} motion-reduce:active:scale-100 transition-all motion-reduce:transition-none shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] ${
                compareIds.includes(item.id)
                  ? 'border-[#0f766e] bg-[#0f766e] text-white'
                  : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#A5F3FC] hover:border-[#0d9488]'
              }`}
            >
              <CompareArrowsIcon size={13} />
              <span className="hidden md:inline">
                {compareIds.includes(item.id)
                  ? isEn
                    ? 'Comparing'
                    : 'في المقارنة'
                  : isEn
                  ? 'Compare'
                  : 'قارن'}
              </span>
            </button>

            {/* Minimalist Wishlist / Heart Icon (Warm Coral #FF8C61) */}
            <button
              type="button"
              onClick={() => onAddProductToWishes(item)}
              title={isEn ? 'Save to Wishlist' : 'احفظ في الأمنيات'}
              aria-label={isEn ? `Save ${displayTitle} to wishlist` : `احفظ ${displayTitle} في الأمنيات`}
              className={`min-w-11 min-h-11 rounded-xl border border-orange-200/80 dark:border-[#1E3646] bg-orange-50/80 dark:bg-[#142430] text-[#c2410c] dark:text-[#FF8C61] hover:bg-[#c2410c] hover:text-white flex items-center justify-center shadow-2xs ${motionEnabled ? 'active:scale-90' : ''} motion-reduce:active:scale-100 transition-all motion-reduce:transition-none shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]`}
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
                  fill="currentColor"
                  fillOpacity="0.2"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            {/* Product purchase or direct service booking */}
            <button
              type="button"
              onClick={() => item.kind === 'service' ? beginServiceBooking(item) : onAddToCart(item, variants[0])}
              title={item.kind === 'service' ? (isEn ? 'Try booking' : 'جرّب الحجز') : recentlyAddedCartKey === `${item.id}-${variants[0] || 'default'}` ? (isEn ? 'Added to cart' : 'اتضافت للسلة') : (isEn ? 'Add to Cart' : 'أضف للسلة')}
              aria-label={(item.kind === 'service' ? (isEn ? `Try booking ${displayTitle}` : `جرّب حجز ${displayTitle}`) : recentlyAddedCartKey === `${item.id}-${variants[0] || 'default'}` ? (isEn ? `${displayTitle} added to cart` : `اتضاف ${displayTitle} للسلة`) : (isEn ? `Add ${displayTitle} to cart` : `أضف ${displayTitle} للسلة`)) + (item.kind !== 'service' && variants[0] ? (isEn ? `, size/option ${variants[0]}` : `، مقاس/اختيار ${variants[0]}`) : '')}
              className={`min-w-11 min-h-11 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white flex items-center justify-center shadow-2xs ${motionEnabled ? 'active:scale-90' : ''} motion-reduce:active:scale-100 transition-all motion-reduce:transition-none shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] ${motionEnabled && item.kind !== 'service' && recentlyAddedCartKey === `${item.id}-${variants[0] || 'default'}` ? 'nekbaar-add-pop' : ''}`}
            >
              {item.kind === 'service' ? <span className="text-base" aria-hidden="true">📅</span> : recentlyAddedCartKey === `${item.id}-${variants[0] || 'default'}` ? <span className="text-base font-black" aria-hidden="true">✓</span> : (
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                  <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4H6z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M3 6h18M16 10a4 4 0 01-8 0" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const startGuidedPurchase = () => {
    const now = Date.now();
    if (now - guidedPurchaseLockRef.current < 900) return;
    guidedPurchaseLockRef.current = now;
    const demoProduct = activeCatalogSource.find((item) => item.kind === 'product');
    if (!demoProduct) {
      onShowToast(isEn ? 'No demo products are available right now.' : 'مفيش منتجات تجريبية متاحة دلوقتي.');
      return;
    }
    setSelectedServiceForBooking(null);
    setConfirmedServiceBooking(null);
    onAddToCart(demoProduct, cleanVariants(demoProduct)[0]);
    setShowCartPanel(true);
    setStoreFlowStep('checkout');
  };

  const startGuidedBooking = () => {
    const demoService = activeCatalogSource.find((item) => item.kind === 'service');
    if (!demoService) {
      onShowToast(isEn ? 'No demo services are available right now.' : 'مفيش خدمات تجريبية متاحة دلوقتي.');
      return;
    }
    beginServiceBooking(demoService);
  };

  const filtered = useMemo(() => {
  const storeSearchTokens = normalizeStoreSearchText(searchQuery).split(' ').filter(Boolean);
  return activeCatalogSource.filter((item) => {
    if (segment !== 'all' && item.kind !== segment) return false;
    if (collectionFilter !== 'all' && item.collectionTag !== collectionFilter) return false;
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    if (cityScopeFilter === 'local') {
      const matchesCountry = item.country === 'ALL' || item.country === country;
      const matchesCity = !item.city || item.city === city || item.city === 'ALL' || item.city === 'كل المدن' || item.city.includes(city);
      if (!matchesCountry || !matchesCity) return false;
    }
    const itemPrice = catalogSearchIndex.get(item)?.price ?? null;
    if (priceRangeFilter !== 'all' && itemPrice === null) return false;
    if (priceRangeFilter === 'underLow' && itemPrice !== null && itemPrice >= lowPriceThreshold) return false;
    if (priceRangeFilter === 'midRange' && itemPrice !== null && (itemPrice < lowPriceThreshold || itemPrice > highPriceThreshold)) return false;
    if (priceRangeFilter === 'aboveHigh' && itemPrice !== null && itemPrice <= highPriceThreshold) return false;
    if (!isDemoCatalog && minRatingFilter > 0 && (safeRating(item.rating) ?? 0) < minRatingFilter) return false;
    if (availabilityFilter === 'express' && item.kind !== 'product') return false;
    if (availabilityFilter === 'local') {
      const matchesCountry = item.country === 'ALL' || item.country === country;
      const matchesCity = !item.city || item.city === city || item.city === 'ALL' || item.city === 'كل المدن' || item.city.includes(city);
      if (!matchesCountry || !matchesCity) return false;
    }
    if (availabilityFilter === 'offers' && item.kind !== 'offer' && item.collectionTag !== 'deal') return false;
    if (storeSearchTokens.length) {
      const haystack = catalogSearchIndex.get(item)?.haystack || '';
      if (!storeSearchTokens.every((token) => haystack.includes(token))) return false;
    }
    return true;
  }).sort((a, b) => {
    const priceA = catalogSearchIndex.get(a)?.price ?? null;
    const priceB = catalogSearchIndex.get(b)?.price ?? null;
    // An unknown price is never the cheapest or the priciest: it goes last.
    if (sortBy === 'price-asc' || sortBy === 'price-desc') {
      if (priceA === null && priceB === null) return 0;
      if (priceA === null) return 1;
      if (priceB === null) return -1;
      return sortBy === 'price-asc' ? priceA - priceB : priceB - priceA;
    }
    if (sortBy === 'rating' && !isDemoCatalog) return (safeRating(b.rating) ?? 0) - (safeRating(a.rating) ?? 0);
    return (FEATURED_RANK[a.collectionTag || ''] ?? 4) - (FEATURED_RANK[b.collectionTag || ''] ?? 4);
  });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCatalogSource, catalogSearchIndex, segment, collectionFilter, categoryFilter, cityScopeFilter, city, country, priceRangeFilter, lowPriceThreshold, highPriceThreshold, isDemoCatalog, minRatingFilter, availabilityFilter, searchQuery, sortBy]);

  const filteredCategoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    filtered.forEach((item) => counts.set(item.category, (counts.get(item.category) || 0) + 1));
    return counts;
  }, [filtered]);
  const sectionItemCount = (matchCategories: readonly string[]) =>
    matchCategories.reduce((sum, match) => sum + (filteredCategoryCounts.get(match) || 0), 0);

  const effectiveCheckoutCart: CartItem[] = cart;

  // Sanitize every line before any total or order, keeping each stored
  // line's exact size/option so quantity/remove controls still match it:
  // quantities floor and cap at 20, and a line with an unknown price or an
  // invalid quantity is held back as unavailable instead of quietly
  // entering the total as NaN/negative/zero.
  const unavailableCartItems: CartItem[] = [];
  const cartLineByKey = new Map<string, { ci: CartItem; quantity: number; lines: CartItem[] }>();
  effectiveCheckoutCart.forEach((ci) => {
    const key = `${ci.productId}-${ci.selectedVariant || 'default'}`;
    const quantity = safeCartQuantity(ci.quantity);
    const existing = cartLineByKey.get(key);
    if (existing) { existing.quantity = Math.min(20, existing.quantity + (quantity ?? 0)); existing.lines.push(ci); }
    else cartLineByKey.set(key, { ci, quantity: quantity ?? 0, lines: [ci] });
  });
  const cartEnriched = [...cartLineByKey.values()].flatMap(({ ci, quantity, lines }) => {
    const product = catalogById.get(ci.productId);
    const unitPrice = product ? safeCatalogPrice(product.priceEGP, product.priceSAR, currency) : null;
    const lineTotal = unitPrice === null || quantity === 0 ? null : safeLineTotal(unitPrice, quantity);
    if (!product || quantity === 0 || unitPrice === null || lineTotal === null) {
      // Every duplicate fragment, so "remove unavailable" clears them all.
      unavailableCartItems.push(...lines);
      return [];
    }
    return [{ ...ci, quantity, product, unitPrice, lineTotal }];
  });

  const cartTotalCount = cartEnriched.reduce((acc, c) => acc + c.quantity, 0);
  // Simulation total = products only. No delivery or payment fee is added or collected.
  const cartTotalAmount = cartEnriched.reduce((acc, c) => acc + c.lineTotal, 0);
  const grandTotal = cartTotalAmount;
  // The demo snapshot must match what is on screen when the pause ends:
  // cart lines, unit prices, total, currency, language and address.
  checkoutSignatureRef.current = JSON.stringify({
    currency, language, total: cartTotalAmount, shippingAddress,
    lines: cartEnriched.map((ci) => [ci.productId, ci.selectedVariant || '', ci.quantity, ci.unitPrice]),
    unavailable: unavailableCartItems.map((ci) => [ci.productId, ci.selectedVariant || '', ci.quantity]),
  });

  const focusCartPanel = () => window.setTimeout(() => {
    if (document.activeElement === document.body) document.getElementById('shopping-cart-panel')?.focus({ preventScroll: true });
  }, 0);
  const handleClearCartForEmptyState = () => {
    cart.forEach((ci) => onRemoveFromCart(ci.productId, ci.selectedVariant));
    focusCartPanel();
    onShowToast(
      isEn
        ? 'Cart cleared — ready when you are'
        : 'فضّينا السلة، جاهزة تبدأ من جديد'
    );
  };

  // إعادة طلب تجريبي: بنرجّع نفس المنتجات والمقاسات للسلة، من غير طلب/دفع جديد.
  const [reorderFeedback, setReorderFeedback] = useState<{ orderId: string; ok: boolean; partial: boolean } | null>(null);
  // Safe moment share card (confirmed demo): approval is asked fresh and
  // never remembered; copying is the only action, nothing auto-posts.
  const [momentShareOpen, setMomentShareOpen] = useState(false);
  const [parentApprovedShare, setParentApprovedShare] = useState(false);
  const [shareFeedback, setShareFeedback] = useState('');
  const reorderTimerRef = useRef<number | null>(null);
  const reorderLockRef = useRef<{ orderId: string; at: number } | null>(null);
  useEffect(() => () => {
    if (reorderTimerRef.current !== null) window.clearTimeout(reorderTimerRef.current);
  }, []);
  const handleReorderDemoOrder = (order: DemoOrder) => {
    // Same order, same moment = one batch, not doubled quantities.
    const now = Date.now();
    if (reorderLockRef.current?.orderId === order.id && now - reorderLockRef.current.at < 1200) return;
    reorderLockRef.current = { orderId: order.id, at: now };
    let addedLines = 0;
    let missingLines = 0;
    let cappedLines = 0;
    // Room is tracked per product+size, including what's already in the
    // cart (duplicate cart lines summed, quantities sanitized) and
    // duplicate lines in this order — duplicates are aggregated first, so
    // the 20-per-line limit applies to the merged line, never per fragment.
    const planned = new Map<string, number>();
    cart.forEach((ci) => {
      const product = catalogById.get(ci.productId);
      const variant = ci.selectedVariant || (product ? cleanVariants(product)[0] : undefined) || 'default';
      const key = `${ci.productId}-${variant}`;
      const quantity = safeCartQuantity(ci.quantity) ?? 0;
      planned.set(key, Math.min(20, (planned.get(key) || 0) + quantity));
    });
    const requestedByKey = new Map<string, { product: CommercialCatalogItem; variant?: string; requested: number }>();
    order.items.forEach((item) => {
      const found = catalogById.get(item.productId);
      const product = found && found.kind !== 'service' ? found : undefined;
      const variantStillOffered = !item.variant || Boolean(product && cleanVariants(product).includes(item.variant));
      const requested = safePositiveInteger(item.quantity);
      if (!product || !variantStillOffered || requested === null) {
        missingLines += 1;
        return;
      }
      const variant = item.variant || cleanVariants(product)[0];
      const key = `${product.id}-${variant || 'default'}`;
      const existing = requestedByKey.get(key);
      if (existing) existing.requested += requested;
      else requestedByKey.set(key, { product, variant, requested });
    });
    requestedByKey.forEach(({ product, variant, requested }, key) => {
      const room = Math.max(0, 20 - (planned.get(key) || 0));
      const quantity = Math.min(requested, room);
      if (quantity < requested) cappedLines += 1;
      if (quantity === 0) return;
      for (let index = 0; index < quantity; index += 1) {
        onAddToCart(product, variant);
      }
      planned.set(key, (planned.get(key) || 0) + quantity);
      addedLines += 1;
    });
    const ok = addedLines > 0;
    const partial = missingLines > 0 || cappedLines > 0;
    setReorderFeedback({ orderId: order.id, ok, partial });
    if (reorderTimerRef.current !== null) window.clearTimeout(reorderTimerRef.current);
    reorderTimerRef.current = window.setTimeout(() => setReorderFeedback(null), 3600);
    onShowToast(
      !ok
        ? isEn
          ? 'Those demo items are not available right now — nothing was added.'
          : 'ولا يهمك، الحاجات دي مش متاحة دلوقتي ومضفناش حاجة.'
        : partial
          ? isEn
            ? 'Back in your cart as far as availability and the 20-per-line limit allow — please review quantities and sizes.'
            : 'رجّعنا اللي ينفع لسلتك حسب المتاح وحد ٢٠ لكل سطر، راجع الكميات والمقاسات.'
          : isEn
            ? 'Done — your demo picks are back in the cart.'
            : 'تمام! رجّعنا اختياراتك لسلتك ♥'
    );
  };

  const activeStage = DELIVERY_TIMELINE_STAGES[trackingStageIdx] || DELIVERY_TIMELINE_STAGES[2];
  const latestOrder = confirmedOrderSnapshot || orders[0];
  // الاحتفال لحظة قصيرة مرة واحدة لكل طلب تجريبي، مش كل ما الشاشة تتعرض.
  const celebrationKey = storeFlowStep === 'confirmed' ? (latestOrder?.id || 'demo') : null;
  const showCelebration = Boolean(motionEnabled && celebrationKey && celebratedOrderRef.current !== celebrationKey);
  useEffect(() => {
    if (celebrationKey) celebratedOrderRef.current = celebrationKey;
  }, [celebrationKey]);
  // Leaving the confirmed moment (or a different demo order) drops any
  // share approval — it is never carried over.
  useEffect(() => {
    if (storeFlowStep !== 'confirmed') {
      setMomentShareOpen(false);
      setParentApprovedShare(false);
      setShareFeedback('');
    }
  }, [storeFlowStep, latestOrder?.id]);
  const momentShareNames = (latestOrder?.items && latestOrder.items.length > 0
    ? latestOrder.items.map((item) => item.name)
    : cartEnriched.map((ci) => (isEn ? ci.product.nameEn : ci.product.name))
  ).slice(0, 3).map((name) => shortHonestTitle(name, 42));
  // Safe moment text: short names only. Deliberately no price/total, order
  // id, address, child data or any claim that something was bought/shipped.
  const momentShareText = isEn
    ? `A little Nekbaar moment ♥\nWe finished a demo pick together${momentShareNames.length ? `: ${momentShareNames.join(' · ')}` : ''}.`
    : `لحظة صغيرة من نكبر ♥\nخلّصنا تجربة اختيار سوا${momentShareNames.length ? `: ${momentShareNames.join(' · ')}` : ''}.`;
  const copyMomentShareText = async () => {
    if (!parentApprovedShare) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(momentShareText);
      setShareFeedback(isEn ? 'Copied ✓ Paste it wherever you like — nothing was posted for you.' : 'اتنسخ ✓ الصقه في المكان اللي يعجبك، ومفيش حاجة اتنشرت لوحدها.');
    } catch {
      setShareFeedback(isEn ? 'Copy did not work here — select the text above and copy it yourself.' : 'النسخ ما اشتغلش هنا، حدّد النص اللي فوق وانسخه بنفسك.');
    }
  };

  const handleCompleteDemoOrder = () => {
    if (demoCheckoutLockRef.current) return;
    if (!allowDemoData) {
      onShowToast(isEn ? 'The demo checkout is not available right now. No payment was taken.' : 'إتمام التجربة مش متاح دلوقتي، ومفيش مبلغ اتخصم.');
      return;
    }
    if (unavailableCartItems.length > 0 || cartEnriched.length === 0) {
      onShowToast(isEn ? 'Something in your cart is no longer available. Remove it to continue.' : 'في حاجة في سلتك مبقتش متاحة. احذفها عشان تكمل.');
      return;
    }
    if (!Number.isFinite(cartTotalAmount) || cartTotalAmount > 999_999_999_999_999) {
      onShowToast(isEn ? 'This cart total cannot be shown reliably — reduce the quantities and try again. Nothing was saved.' : 'إجمالي السلة ده مش قابل للعرض بشكل موثوق، قلّل الكميات وحاول تاني. ومفيش حاجة اتحفظت.');
      return;
    }

    demoCheckoutLockRef.current = true;
    setDemoCheckoutProcessing(true);
    const checkoutSignature = checkoutSignatureRef.current;
    const newConfirmedSnapshot: DemoOrder = {
      id: `FS-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 46656).toString(36).toUpperCase().padStart(3, '0')}`,
      createdAt: new Date().toISOString(),
      // Keep one line per product + selected size/option, exactly as shown in the cart.
      items: cartEnriched.map((ci) => ({
        productId: ci.productId,
        name: isEn ? ci.product.nameEn : ci.product.name,
        quantity: ci.quantity,
        unitPrice: ci.unitPrice,
        variant: ci.selectedVariant,
      })),
      totalAmount: cartTotalAmount,
      deliveryFee: 0,
      currency,
      // الطلب التجريبي ما بينسخش عنوانًا دقيقًا: مدينة عامة بس من غير تفاصيل شارع.
      shippingAddress: { ...shippingAddress, streetDetails: '' },
      paymentMethodLabelAr: 'محاكاة آمنة بضغطة واحدة — من غير دفع حقيقي',
      paymentMethodLabelEn: 'Safe one-tap simulation — no real payment',
      status: 'confirmed_demo',
    };

    demoCheckoutTimerRef.current = window.setTimeout(() => {
      demoCheckoutTimerRef.current = null;
      demoCheckoutLockRef.current = false;
      setDemoCheckoutProcessing(false);
      if (!allowDemoDataRef.current) {
        onShowToast(isEn ? 'The demo checkout is not available right now. No payment was taken.' : 'إتمام التجربة مش متاح دلوقتي، ومفيش مبلغ اتخصم.');
        focusCartPanel();
        return;
      }
      // The cart/currency changed during the 300ms demo pause (another
      // control or tab): never save a snapshot the user no longer sees.
      if (checkoutSignatureRef.current !== checkoutSignature) {
        onShowToast(isEn ? 'Your cart changed just now — review it and try again. Nothing was saved.' : 'سلتك اتغيرت دلوقتي، راجعها وحاول تاني. ومفيش حاجة اتحفظت.');
        focusCartPanel();
        return;
      }
      try {
        onCompleteDemoCheckout(newConfirmedSnapshot);
      } catch {
        // The save threw: stay on the cart with the lock released so the
        // user can retry, instead of showing a confirmation that never saved.
        onShowToast(isEn ? 'Something went wrong while saving the demo — your cart is unchanged, please try again.' : 'حصلت مشكلة أثناء حفظ التجربة، وسلتك زي ما هي. حاول تاني.');
        focusCartPanel();
        return;
      }
      setConfirmedOrderSnapshot(newConfirmedSnapshot);
      setShowOrders(false);
      setShowCartPanel(true);
      setStoreFlowStep('confirmed');
      setTrackingStageIdx(0);
      onShowToast(
        isEn
          ? 'Nice, demo done! No payment was taken and no delivery was booked.'
          : 'برافو، خلصت التجربة! مفيش مبلغ اتخصم ولا توصيل اتحجز.'
      );
    }, 300);
  };

  const storeBanners: BannerSlideItem[] = [
    {
      id: 'store-slide-deals',
      badge: isEn ? '🛍️ Family Super Deals' : '🛍️ عروض متجر الأسرة',
      title: isEn
        ? `Montessori Toys & Organic Baby Essentials (${currency})`
        : `ألعاب مونتيسوري ومستلزمات الطفل العضوية (${currency})`,
      subtitle: isEn
        ? `Delivery options in ${displayCity} · Sample tracking`
        : `خيارات التوصيل في ${city} · نموذج توضيحي للتتبع`,
      ctaLabel: isEn ? 'Explore Toys & Entertainment' : 'استكشف قسم الألعاب والترفيه',
      onCtaClick: () => openCategoryFullPage('toys'),
      iconId: 'services',
      gradient: 'linear-gradient(125deg, #fff4e6, #ffedd5, #fde8ef)',
      ctaVariant: 'orange',
    },
    {
      id: 'store-slide-tracking',
      badge: isEn ? '🛵 Sample Delivery Tracking' : '🛵 نموذج تتبع الطلبات',
      title: isEn
        ? 'Sample Order Timeline & Delivery Route'
        : 'عرض توضيحي لمراحل الطلب ومسار التوصيل',
      subtitle: isEn
        ? 'Order Received → Preparing → Out for Delivery'
        : 'تم الاستلام ← جاري التحضير ← في الطريق إليك',
      ctaLabel: isEn ? 'Open Tracking Demo' : 'افتح نموذج التتبع',
      onCtaClick: () => setShowLiveTracking(true),
      iconId: 'cart',
      gradient: 'linear-gradient(125deg, #ecfdf5, #d1fae5, #e0f2fe)',
      ctaVariant: 'emerald',
    },
    {
      id: 'store-slide-nurseries',
      badge: isEn ? '🏫 Nurseries, Preschools & Schools' : '🏫 دليل الحضانات والمدارس',
      title: isEn
        ? `Nurseries, Preschools & Academies in ${displayCity}`
        : `الحضانات والمدارس المتاحة في ${city}`,
      subtitle: isEn
        ? 'Directory listings · Ratings shown in this demo'
        : 'ملفات الدليل · التقييمات المعروضة في النموذج',
      ctaLabel: isEn ? 'View All Schools & Nurseries' : 'عرض قسم الحضانات والمدارس',
      onCtaClick: () => openCategoryFullPage('nursery'),
      iconId: 'children',
      gradient: 'linear-gradient(125deg, #eef2ff, #e0e7ff, #f3e8ff)',
      ctaVariant: 'indigo',
    },
  ];

  const activeCategorySpec = STORE_CATEGORY_SECTIONS.find((s) => s.id === activeCategoryPageId) || null;

  if (storeFlowStep === 'catalog' && !selectedServiceForBooking && !confirmedServiceBooking) {
    return (
      <NekbaarMarketplaceExperience
        language={language}
        currency={currency}
        city={city}
        categories={STORE_CATEGORY_SECTIONS}
        activeCategory={activeCategorySpec}
        items={filtered}
        searchQuery={searchQuery}
        onSearchChange={(value) => setSearchQuery(value.slice(0, 80))}
        segment={segment}
        onSegmentChange={setSegment}
        sortBy={sortBy}
        onSortChange={setSortBy}
        cartCount={cartTotalCount}
        onOpenCart={() => {
          setShowOrders(false);
          setShowCartPanel(true);
          setStoreFlowStep('checkout');
        }}
        demoOrdersCount={orders.length}
        onOpenDemoOrders={allowDemoData ? () => {
          setShowOrders(true);
          setShowCartPanel(true);
          setStoreFlowStep('checkout');
          window.setTimeout(() => document.querySelector('[data-testid="store-order-history"]')?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' }), 120);
        } : undefined}
        onOpenCategory={openCategoryFullPage}
        onBackToAll={() => {
          setActiveCategoryPageId(null);
          setCategoryFilter('all');
          setSegment('all');
        }}
        onInspect={inspectStoreItem}
        onAddToCart={(item) => onAddToCart(item, cleanVariants(item)[0])}
        onBookService={beginServiceBooking}
        onSaveWish={onAddProductToWishes}
        compareIds={compareIds}
        onToggleCompare={handleToggleCompareItem}
        comparedItems={comparedItems}
        showComparePanel={showComparePanel}
        onToggleComparePanel={() => setShowComparePanel((prev) => !prev)}
        getItemGallery={getItemGallery}
        isDemoCatalog={isDemoCatalog}
        storeNeedsChildren={storeNeedsChildren}
        storeNeedsItems={activeCatalogSource}
        onAddNeedToCart={(item, variant) => onAddToCart(item, variant)}
      />
    );
  }

  // The new catalog returns above; keep a widened token for legacy checkout-only markup below.
  const fallbackFlowStep: string = storeFlowStep;

  return (
    <section className="nekbaar-legacy-store space-y-4" aria-label={isEn ? 'Family Store & Services' : 'المتجر والخدمات'}>
      {/* Legacy checkout/booking path: every control gets a visible keyboard
          focus ring, including the older markup below. Identity unchanged. */}
      <style>{`
        .nekbaar-legacy-store :is(button, input, select, textarea, a[href], [tabindex]):focus-visible { outline: 2px solid #0d9488; outline-offset: 2px; }
        .dark .nekbaar-legacy-store :is(button, input, select, textarea, a[href], [tabindex]):focus-visible { outline-color: #2dd4bf; }
      `}</style>
      {/* Marketplace storefront: discovery-first layout inspired by Noon and Talabat */}
      {fallbackFlowStep === 'catalog' && !(allowDemoData && (selectedServiceForBooking || confirmedServiceBooking)) && (
        <div data-testid="storefront-hero" className="relative isolate overflow-hidden rounded-[28px] border border-orange-200/70 dark:border-[#35404B] bg-gradient-to-br from-[#FFF7ED] via-white to-[#ECFEFF] dark:from-[#211D1A] dark:via-[#142430] dark:to-[#102D32] shadow-sm">
          <div aria-hidden="true" className="pointer-events-none absolute -top-20 -end-12 h-56 w-56 rounded-full bg-orange-300/25 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -start-12 h-56 w-56 rounded-full bg-teal-300/20 blur-3xl" />
          <div className="relative p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200/80 dark:border-orange-300/20 bg-white/75 dark:bg-white/5 px-3 py-1.5 text-[11px] font-black tracking-wide text-orange-700 dark:text-orange-200">
                <span aria-hidden="true">✦</span> NEKBAAR MARKETPLACE
              </span>
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">📍 {displayCity}</span>
            </div>
            <div className="max-w-xl space-y-1.5">
              <h2 className="text-[25px] sm:text-3xl leading-tight font-black tracking-tight text-slate-950 dark:text-white">
                {isEn ? 'Everything your family needs, in one place' : 'كل احتياجات أسرتك… في مكان واحد'}
              </h2>
              <p className="text-xs sm:text-sm leading-6 font-medium text-slate-600 dark:text-slate-300">
                {isEn ? (isDemoCatalog ? 'Browse preview samples of products, services and experiences for every stage of family life.' : 'Discover products, useful services and experiences for every stage of family life.') : 'اكتشف منتجات وخدمات وتجارب تساعد أسرتك في كل مرحلة من مراحل النمو.'}
              </p>
            </div>
            <div className="rounded-2xl border border-white/90 dark:border-white/10 bg-white dark:bg-[#0D1D27] p-1.5 shadow-md flex items-center gap-2">
              <span className="ps-2 text-lg" aria-hidden="true">⌕</span>
              <input data-testid="storefront-search-input" type="search" value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? 'Search products, services and brands' : 'بتدور على إيه؟ منتجات، خدمات، أو أنشطة...'}
                aria-label={isEn ? 'Search products and services' : 'ابحث عن منتجات وخدمات'}
                enterKeyHint="search" autoComplete="off" spellCheck={false} maxLength={80}
                className="min-w-0 flex-1 h-11 bg-transparent outline-none text-base sm:text-sm font-bold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600" />
              {searchQuery.trim() && <button type="button" onClick={() => setSearchQuery('')} className="min-w-11 min-h-11 rounded-xl text-slate-600 hover:bg-slate-100 dark:hover:bg-white/10 font-black" aria-label={isEn ? 'Clear search' : 'مسح البحث'}>×</button>}
              <button type="button" onClick={() => { setShowCartPanel(true); setStoreFlowStep('checkout'); }} className="relative min-w-11 min-h-11 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white inline-flex items-center justify-center transition-colors" aria-label={isEn ? `Open cart, ${cartTotalCount} item${cartTotalCount === 1 ? '' : 's'}` : `فتح السلة، ${cartTotalCount} منتج`}>
                <span aria-hidden="true" className="text-lg">🛒</span>
                {cartTotalCount > 0 && <span className="absolute -top-1 -end-1 min-w-5 h-5 px-1 rounded-full bg-[#F97316] text-white text-[11px] font-black inline-flex items-center justify-center">{cartTotalCount}</span>}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {([
                { id: 'all', ar: 'الكل', en: 'All', icon: '✦' },
                { id: 'product', ar: 'المنتجات', en: 'Products', icon: '📦' },
                { id: 'service', ar: 'الخدمات والحجوزات', en: 'Services & bookings', icon: '📅' },
                { id: 'offer', ar: isDemoCatalog ? 'أمثلة العروض' : 'العروض', en: isDemoCatalog ? 'Example offers' : 'Offers', icon: '🏷️' },
              ] as const).map((tab) => (
                <button key={tab.id} type="button" onClick={() => { setSegment(tab.id); setActiveCategoryPageId(null); }} aria-pressed={segment === tab.id}
                  className={'min-h-11 rounded-full border px-3.5 py-2 text-[11px] font-extrabold transition-all ' + (segment === tab.id ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-950 shadow-sm' : 'border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:border-teal-500')}>
                  <span aria-hidden="true">{tab.icon} </span>{isEn ? tab.en : tab.ar}
                </button>
              ))}
              <span className="ms-auto text-[11px] font-bold text-slate-600 dark:text-slate-300">{filtered.length} {isEn ? 'items' : 'اختيار متاح'}</span>
            </div>
          </div>
        </div>
      )}

      {allowDemoData && fallbackFlowStep === 'catalog' && !activeCategorySpec && !selectedServiceForBooking && !confirmedServiceBooking && (
        <section data-testid="store-guided-demo" className="rounded-[22px] border border-teal-200 dark:border-[#29404C] bg-gradient-to-br from-teal-50 via-white to-orange-50 dark:from-[#102A2B] dark:via-[#101D26] dark:to-[#211D1A] p-3.5 sm:p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-black tracking-wider text-teal-800 dark:text-teal-200">{isEn ? 'INTERACTIVE STORE DEMO' : 'تجربة عملية للمتجر'}</span>
              <h3 className="mt-0.5 text-sm sm:text-base font-black text-slate-950 dark:text-white">{isEn ? 'Try a complete customer journey' : 'جرّب رحلة العميل من البداية للنهاية'}</h3>
              <p className="mt-0.5 text-xs sm:text-xs text-slate-600 dark:text-slate-300">{isEn ? 'Sample data only · No real payment or provider booking' : 'بيانات تجريبية فقط · لا يوجد تحصيل أموال أو إرسال حجز فعلي'}</p>
            </div>
            <span className="rounded-full border border-teal-200 dark:border-teal-800 bg-white/80 dark:bg-white/5 px-2.5 py-1 text-[11px] font-extrabold text-teal-800 dark:text-teal-200">DEMO</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button type="button" data-testid="store-demo-start-purchase" onClick={startGuidedPurchase} className="min-h-[58px] rounded-2xl bg-teal-700 hover:bg-teal-800 text-white px-3.5 py-2.5 flex items-center gap-3 text-start shadow-sm transition-colors">
              <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-xl shrink-0">🛍️</span>
              <span className="min-w-0"><span className="block text-xs font-black">{isEn ? 'Try buying a product' : 'جرّب شراء منتج'}</span><span className="block mt-0.5 text-xs text-white/90">{isEn ? 'Cart · One-tap demo · Sample tracking' : 'السلة · إتمام بضغطة واحدة · نموذج تتبع'}</span></span>
              <span className="ms-auto text-lg" aria-hidden="true">{isEn ? '→' : '←'}</span>
            </button>
            <button type="button" data-testid="store-demo-start-booking" onClick={startGuidedBooking} className="min-h-[58px] rounded-2xl border border-orange-200 dark:border-orange-900/60 bg-white/85 dark:bg-white/5 hover:border-orange-400 px-3.5 py-2.5 flex items-center gap-3 text-start shadow-sm transition-colors">
              <span className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-orange-400/10 flex items-center justify-center text-xl shrink-0">📅</span>
              <span className="min-w-0"><span className="block text-xs font-black text-slate-900 dark:text-white">{isEn ? 'Try booking a service' : 'جرّب حجز خدمة'}</span><span className="block mt-0.5 text-xs text-slate-600 dark:text-slate-300">{isEn ? 'Choose a service · Date · Time · Confirmation' : 'اختيار الخدمة · الموعد · بيانات الطفل · تأكيد الحجز'}</span></span>
              <span className="ms-auto text-lg text-orange-700 dark:text-orange-200" aria-hidden="true">{isEn ? '→' : '←'}</span>
            </button>
          </div>
        </section>
      )}

      {fallbackFlowStep === 'catalog' && !activeCategorySpec && !(allowDemoData && (selectedServiceForBooking || confirmedServiceBooking)) && (
        <div data-testid="storefront-category-shortcuts" className="space-y-2">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-black text-[var(--color-text)]">{isEn ? 'Shop by category' : 'تسوق حسب القسم'}</h3>
              <p className="text-xs sm:text-xs text-[var(--color-muted)] mt-0.5">{isEn ? 'Find what matters to your family faster' : 'وصل للي محتاجه بسرعة ومن غير لف كتير'}</p>
            </div>
            <button type="button" onClick={() => { setActiveCategoryPageId(null); setCategoryFilter('all'); setSegment('all'); }} className="min-h-11 px-2 text-[11px] font-extrabold text-teal-700 dark:text-teal-300">{isEn ? 'View all' : 'كل الأقسام'} ←</button>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-2 no-scrollbar snap-x" role="group" aria-label={isEn ? 'Shop categories' : 'أقسام التسوق'}>
            {STORE_CATEGORY_SECTIONS.map((sec) => {
              const count = sectionItemCount(sec.matchCategories);
              return (
                <button
                  key={sec.id}
                  type="button"
                  data-testid={'storefront-category-' + sec.id}
                  onClick={() => openCategoryFullPage(sec.id)}
                  aria-label={isEn ? `Browse ${sec.badgeEn.replace(/^[^\p{L}\p{N}]+\s*/u, '')}` : `تصفح ${sec.badgeAr.replace(/^[^\p{L}\p{N}]+\s*/u, '')}`}
                  className={`snap-start relative isolate overflow-hidden shrink-0 w-[156px] sm:w-[184px] h-[132px] rounded-2xl border border-slate-200/80 dark:border-[#29404C] bg-[#142430] text-start shadow-sm hover:shadow-lg hover:border-teal-400 transition-all motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 ${motionEnabled ? 'hover:-translate-y-0.5 active:scale-[0.985]' : ''}`}
                >
                  <img
                    src={sec.imageUrl}
                    srcSet={responsiveSrcSet(sec.imageUrl)}
                    sizes="184px"
                    alt=""
                    aria-hidden="true"
                    width={368}
                    height={264}
                    loading="lazy"
                    decoding="async" referrerPolicy="no-referrer"
                    onError={(event) => { event.currentTarget.style.display = 'none'; }}
                    className={`absolute inset-0 w-full h-full object-cover opacity-90 transition-transform duration-500 motion-reduce:transition-none motion-reduce:hover:scale-100 ${motionEnabled ? 'hover:scale-105' : ''}`}
                  />
                  <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#07131B]/95 via-[#07131B]/45 to-[#07131B]/5" />
                  <span className="relative z-10 h-full p-3 flex flex-col items-start justify-between">
                    <span className="w-9 h-9 rounded-xl border border-white/25 bg-white/15 backdrop-blur-sm inline-flex items-center justify-center text-xl shadow-sm">{sec.emoji}</span>
                    <span className="block w-full">
                      <span className="block text-[11px] sm:text-xs leading-snug font-black text-white line-clamp-2">{isEn ? sec.badgeEn : sec.badgeAr}</span>
                      <span className="mt-1 flex items-center justify-between gap-2 text-[11px] font-bold text-white/90">
                        <span className="min-w-0 break-words line-clamp-2">{isEn ? sec.subtitleEn : sec.subtitleAr}</span>
                        <span className="shrink-0 rounded-full bg-white/15 px-1.5 py-0.5 tabular-nums">{count > 0 ? count : (isEn ? 'Soon' : 'قريباً')}</span>
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <SectionToolsDrawer
        language={language}
        sectionId="store"
        titleAr="أدوات المتجر"
        titleEn="Store tools"
        badgeCount={activeFiltersCount}
        cartItemCount={cartTotalCount}
        onOpenCart={() => {
          setShowOrders(false);
          setShowCartPanel(true);
          setStoreFlowStep('checkout');
        }}
        quickActions={[
          {
            id: 'filter-panel',
            icon: '⚙️',
            labelAr: 'تصفية وفلترة',
            labelEn: 'Filters',
            badge: activeFiltersCount > 0 ? activeFiltersCount : undefined,
            active: showFilterPanel || activeFiltersCount > 0,
            onClick: () => setShowFilterPanel((prev) => !prev),
          },
          ...(allowDemoData ? [
            {
              id: 'compare-panel',
              icon: '⇄',
              labelAr: 'المقارنة',
              labelEn: 'Compare',
              badge: `${comparedItems.length}/3`,
              active: showComparePanel,
              closeOnSelect: true,
              onClick: () => {
                setStoreFlowStep('catalog');
                setShowCartPanel(false);
                setShowComparePanel((prev) => !prev);
              },
            },
            {
              id: 'live-tracking',
              icon: '🛵',
              labelAr: 'تتبع الطلب',
              labelEn: 'Tracking',
              active: showLiveTracking,
              closeOnSelect: true,
              onClick: () => {
                setStoreFlowStep('catalog');
                setShowCartPanel(false);
                setShowLiveTracking((prev) => (fallbackFlowStep !== 'catalog' ? true : !prev));
              },
            },
          ] : []),
        ]}
      >
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-control-muted)] p-2.5 space-y-3">
          {/* Market Context */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[var(--color-muted)] pb-2 border-b border-[var(--color-border)]">
            <span>
              {getCountryMetadata(country).flag}{' '}
              {isEn ? getCountryMetadata(country).nameEn : getCountryMetadata(country).nameAr} · {displayCity}
            </span>
            <span className="font-extrabold text-[var(--color-text)]">{currency}</span>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-extrabold text-[var(--color-text)]">
              {isEn ? 'Browse scope' : 'نطاق التصفح'}
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setCityScopeFilter('all')}
                aria-pressed={cityScopeFilter === 'all'}
                className={`min-h-11 rounded-lg px-2 text-[11px] font-bold cursor-pointer ${
                  cityScopeFilter === 'all'
                    ? 'bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                    : 'bg-[var(--color-surface)] text-[var(--color-muted)]'
                }`}
              >
                {isEn ? 'All cities' : 'كل المدن'}
              </button>
              <button
                type="button"
                onClick={() => setCityScopeFilter('local')}
                aria-pressed={cityScopeFilter === 'local'}
                className={`min-h-11 rounded-lg px-2 text-[11px] font-bold truncate cursor-pointer ${
                  cityScopeFilter === 'local'
                    ? 'bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                    : 'bg-[var(--color-surface)] text-[var(--color-muted)]'
                }`}
              >
                📍 {displayCity}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="store-drawer-sort-select"
              className="block text-xs font-extrabold text-[var(--color-text)]"
            >
              {isEn ? 'Sort products' : 'ترتيب المنتجات'}
            </label>
            <select
              id="store-drawer-sort-select"
              aria-label={isEn ? 'Sort products' : 'ترتيب المنتجات'}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="w-full min-h-11 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#142430] px-3 py-1.5 text-xs font-extrabold text-[var(--color-text)]"
            >
              <option value="featured">{isDemoCatalog ? (isEn ? 'Sort: Preview order' : 'الترتيب: ترتيب المعاينة') : (isEn ? 'Sort: Featured' : 'الترتيب: المختارات')}</option>
              <option value="price-asc">{isEn ? 'Price: Low to High' : 'السعر: الأقل أولًا'}</option>
              <option value="price-desc">{isEn ? 'Price: High to Low' : 'السعر: الأعلى أولًا'}</option>
              {!isDemoCatalog && <option value="rating">{isEn ? 'Top Rated' : 'الأعلى تقييمًا'}</option>}
            </select>
          </div>

          {/* Store Category Navigation inside Section Tools */}
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold text-[var(--color-text)]">
              {isEn ? 'Store Categories' : 'أقسام المتجر'}
            </p>
            <div className="flex flex-wrap gap-1.5" role="region" aria-label={isEn ? 'Store Category Navigation' : 'شريط أقسام المتجر'}>
              <button
                type="button"
                aria-pressed={activeCategoryPageId === null}
                onClick={() => {
                  setActiveCategoryPageId(null);
                  setCategoryFilter('all');
                }}
                className={`min-h-11 px-3 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeCategoryPageId === null
                    ? 'bg-[#0d9488] text-white border-teal-500 shadow-sm'
                    : 'bg-[var(--color-surface)] dark:bg-[#142430] text-[var(--color-text)] border-[var(--color-border)] dark:border-[#1E3646]'
                }`}
              >
                <span>✨</span>
                <span>{isEn ? 'All Category Rows' : 'جميع الأقسام'}</span>
              </button>

              {STORE_CATEGORY_SECTIONS.map((sec) => {
                const isSelected = activeCategoryPageId === sec.id;
                const secCount = sectionItemCount(sec.matchCategories);
                return (
                  <button
                    key={sec.id}
                    type="button"
                    data-testid={`store-category-pill-${sec.id}`}
                    aria-pressed={isSelected}
                    onClick={() => openCategoryFullPage(sec.id)}
                    className={`min-h-11 px-3 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-[#FF8C61] text-white border-[#FF8C61] shadow-sm'
                        : 'bg-[var(--color-surface)] dark:bg-[#142430] text-[var(--color-text)] border-[var(--color-border)] dark:border-[#1E3646] hover:border-[#FF8C61]'
                    }`}
                  >
                    <span>{sec.emoji}</span>
                    <span>{isEn ? sec.badgeEn : sec.badgeAr}</span>
                    <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-black/15 text-current tabular-nums">
                      {secCount}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Smart Store Filters (Price, Rating, Availability) inside Section Tools */}
          <div
            id="store-category-filter-panel"
            data-testid="store-category-filter-panel"
            className="rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-3 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--color-border)] dark:border-[#1E3646]">
              <span className="text-xs font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
                🎛️ {isEn ? 'Smart Store Filters' : 'فلترة المتجر الذكية'}
              </span>
              <button
                type="button"
                onClick={resetStoreFilters}
                className="min-h-11 px-3 py-1 rounded-lg text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] hover:border-[#FF8C61]"
              >
                {isEn ? 'Reset All' : 'إعادة ضبط'}
              </button>
            </div>

            {/* 1. Price Filter */}
            <div className="space-y-1.5">
              <div className="text-xs font-extrabold text-[var(--color-text)] dark:text-[#A5F3FC]">
                💰 {isEn ? `Price Range (${currency})` : `نطاق السعر (${currency})`}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'all', labelAr: 'كل الأسعار', labelEn: 'All Prices' },
                  ...(catalogPriceValues.length ? [
                    { id: 'underLow', labelAr: `أقل من ${formatSafeCurrency(lowPriceThreshold, currency, language)}`, labelEn: `Under ${formatSafeCurrency(lowPriceThreshold, currency, language)}` },
                    { id: 'midRange', labelAr: `${formatSafeCurrency(lowPriceThreshold, currency, language)} إلى ${formatSafeCurrency(highPriceThreshold, currency, language)}`, labelEn: `${formatSafeCurrency(lowPriceThreshold, currency, language)} – ${formatSafeCurrency(highPriceThreshold, currency, language)}` },
                    { id: 'aboveHigh', labelAr: `أكثر من ${formatSafeCurrency(highPriceThreshold, currency, language)}`, labelEn: `Above ${formatSafeCurrency(highPriceThreshold, currency, language)}` },
                  ] : []),
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={priceRangeFilter === opt.id}
                    onClick={() => setPriceRangeFilter(opt.id as typeof priceRangeFilter)}
                    className={`min-h-11 px-2 py-1.5 rounded-lg text-[11px] font-extrabold border transition-all ${
                      priceRangeFilter === opt.id
                        ? 'bg-[#0d9488] text-white border-teal-500 shadow-2xs'
                        : 'bg-[var(--color-surface)] dark:bg-[#101D26] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'
                    }`}
                  >
                    {isEn ? opt.labelEn : opt.labelAr}
                  </button>
                ))}
              </div>
            </div>

            {isDemoCatalog ? (
              <div className="rounded-xl border border-dashed border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/50 p-3 text-[11px] font-semibold leading-relaxed text-[var(--color-muted)]">
                ⭐ {isEn ? 'Ratings in this demo catalog are illustrative, not verified customer reviews. Rating filters appear when verified reviews are connected.' : 'التقييمات في الكتالوج التجريبي توضيحية وليست مراجعات عملاء موثقة. ستظهر فلترة التقييم عند ربط المراجعات الفعلية.'}
              </div>
            ) : (
              <div className="space-y-1.5">
              <div className="text-xs font-extrabold text-[var(--color-text)] dark:text-[#A5F3FC]">
                ⭐ {isEn ? 'Minimum Parent Rating' : 'تقييم الأمهات والآباء'}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { val: 0, labelAr: 'كل التقييمات', labelEn: 'All Ratings' },
                  { val: 4.5, labelAr: `⭐ ${(4.5).toLocaleString('ar-SA', { maximumFractionDigits: 1 })} فأعلى`, labelEn: '⭐ 4.5+ & Up' },
                  { val: 4.8, labelAr: `⭐ ${(4.8).toLocaleString('ar-SA', { maximumFractionDigits: 1 })} فأعلى`, labelEn: '⭐ 4.8+ & Up' },
                  { val: 4.9, labelAr: `⭐ ${(4.9).toLocaleString('ar-SA', { maximumFractionDigits: 1 })} فأعلى`, labelEn: '⭐ 4.9+ & Up' },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    aria-pressed={minRatingFilter === opt.val}
                    onClick={() => setMinRatingFilter(opt.val)}
                    className={`min-h-11 px-2 py-1.5 rounded-lg text-[11px] font-extrabold border transition-all ${
                      minRatingFilter === opt.val
                        ? 'bg-[#FF8C61] text-white border-[#FF8C61] shadow-2xs'
                        : 'bg-[var(--color-surface)] dark:bg-[#101D26] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'
                    }`}
                  >
                    {isEn ? opt.labelEn : opt.labelAr}
                  </button>
                ))}
              </div>
            </div>

            )}

            {/* 3. Availability Filter */}
            <div className="space-y-1.5">
              <div className="text-xs font-extrabold text-[var(--color-text)] dark:text-[#A5F3FC]">
                🧭 {isEn ? 'Listing Type & Location' : 'نوع العرض والموقع'}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'all', labelAr: 'كل المعروض', labelEn: 'All Listings' },
                  { id: 'express', labelAr: 'منتجات فقط', labelEn: 'Products Only' },
                  { id: 'local', labelAr: `متاح في ${displayCity}`, labelEn: `In ${displayCity}` },
                  { id: 'offers', labelAr: isDemoCatalog ? 'أمثلة العروض' : 'عروض وخصومات', labelEn: isDemoCatalog ? 'Example offers' : 'Deals' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={availabilityFilter === opt.id}
                    onClick={() => setAvailabilityFilter(opt.id as typeof availabilityFilter)}
                    className={`min-h-11 px-2 py-1.5 rounded-lg text-[11px] font-extrabold border transition-all ${
                      availabilityFilter === opt.id
                        ? 'bg-[#0d9488] text-white border-teal-500 shadow-2xs'
                        : 'bg-[var(--color-surface)] dark:bg-[#101D26] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'
                    }`}
                  >
                    {isEn ? opt.labelEn : opt.labelAr}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </SectionToolsDrawer>

      {/* Checkout progress appears only while completing an order, not while browsing the store. */}
      {fallbackFlowStep !== 'catalog' && (
        <ol aria-label={isEn ? 'Checkout steps' : 'خطوات إتمام التجربة'} className="flex items-center gap-1.5 px-1 text-[11px] font-extrabold">
          {(isEn ? ['Store', 'Cart & demo checkout', 'Done'] : ['المتجر', 'سلتك وإتمام التجربة', 'خلصنا']).map((label, index) => {
            const currentIndex = storeFlowStep === 'confirmed' ? 2 : 1;
            const isCurrent = index === currentIndex;
            const isDone = index < currentIndex;
            return (
              <li key={label} aria-current={isCurrent ? 'step' : undefined} className={`flex min-w-0 items-center gap-1.5 ${index < 2 ? 'flex-1' : ''}`}>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] ${isCurrent ? 'bg-[#0d9488] text-white' : isDone ? 'bg-[#0d9488]/15 text-[#0f766e] dark:text-[#2DD4BF]' : 'bg-[var(--color-control-muted)] text-[var(--color-muted)]'}`}>{isDone ? '✓' : index + 1}</span>
                <span className={`leading-4 ${isCurrent ? 'text-[var(--color-text)]' : 'text-[var(--color-muted)]'}`}>{label}</span>
                {index < 2 && <span aria-hidden="true" className={`h-px min-w-3 flex-1 ${isDone ? 'bg-[#0d9488]/50' : 'bg-[var(--color-border)]'}`} />}
              </li>
            );
          })}
        </ol>
      )}

      {/* =====================================================================
          LIVE ORDER TRACKING & ROUTE MAP (Hidden by default; shown only via explicit trigger)
          ===================================================================== */}
      {fallbackFlowStep === 'catalog' && showLiveTracking && (
        <CollapsibleSectionCard
          id="talabat-live-order-tracker"
          icon="🛵"
          cardTone="emerald"
          isOpen={showLiveTracking}
          onToggle={setShowLiveTracking}
          defaultOpen={false}
          title={isEn ? 'Sample Delivery Tracking & Route Map' : 'نموذج تتبع الطلب وخريطة التوصيل'}
          subtitle={
            isEn
              ? `Status: ${activeStage.titleEn} · ETA: ${
                  activeStage.etaMinutes === 0 ? 'Arrived ✓' : `${activeStage.etaMinutes} mins`
                }`
              : `الحالة: ${activeStage.titleAr} · المتوقع: ${
                  activeStage.etaMinutes === 0 ? 'وصل الطلب ✓' : `${activeStage.etaMinutes} دقيقة`
                }`
          }
          badge={
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-[#142430] text-emerald-900 dark:text-[#A5F3FC] text-[11px] font-extrabold border border-emerald-200/50 dark:border-[#1E3646]">
              #{latestOrder ? latestOrder.id : 'FS-9042'} · {isEn ? 'DEMO TRACKING' : 'تتبع تجريبي'}
            </span>
          }
          bodyClassName="p-4 sm:p-5 space-y-4 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/50 dark:from-[#101D26] dark:via-[#101D26] dark:to-[#101D26]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--color-text)]">
              {isEn ? activeStage.titleEn : activeStage.titleAr}
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <button
                id="toggle-auto-delivery-sim-btn"
                type="button"
                onClick={() => setIsAutoSimulatingDelivery((prev) => !prev)}
                aria-pressed={isAutoSimulatingDelivery}
                className={`min-h-11 px-3 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all flex items-center gap-1.5 cursor-pointer ${
                  isAutoSimulatingDelivery
                    ? 'border-amber-400 bg-amber-500 text-slate-950 shadow-sm'
                    : 'border-emerald-300 dark:border-[#1E3646] bg-emerald-50 dark:bg-[#142430] text-emerald-900 dark:text-[#A5F3FC] hover:border-emerald-500'
                }`}
              >
                <span>{isAutoSimulatingDelivery ? '⏸️' : '▶️'}</span>
                <span>
                  {isAutoSimulatingDelivery
                    ? isEn
                      ? 'Demo Updates Active'
                      : 'تحديث تجريبي نشط'
                    : isEn
                    ? 'Auto-play Demo'
                    : 'تشغيل محاكاة الحالة'}
                </span>
              </button>

              <div className="rounded-xl bg-[#142430] border border-[#1E3646] text-white px-3 py-1.5 text-center shadow-2xs">
                <div className="text-[11px] font-bold text-[#A5F3FC] uppercase">
                  {isEn ? 'Estimated Arrival' : 'وقت الوصول المتوقع'}
                </div>
                <div className="text-xs sm:text-sm font-extrabold tabular-nums">
                  {activeStage.etaMinutes === 0
                    ? isEn
                      ? 'Arrived ✓'
                      : 'وصل الطلب ✓'
                    : isEn
                    ? `${activeStage.etaMinutes} mins`
                    : `${activeStage.etaMinutes} دقيقة`}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowLiveTracking(false)}
                className="min-h-11 px-3 py-1 rounded-xl text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-muted)]"
              >
                {isEn ? 'Hide' : 'إخفاء'}
              </button>
            </div>
          </div>

          {/* Status Timeline Stepper */}
          <div className="space-y-2">
            <div className="w-full h-2 rounded-full bg-emerald-100 dark:bg-[#142430] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 transition-all duration-300 motion-reduce:transition-none"
                style={{ width: `${activeStage.progressPct}%` }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DELIVERY_TIMELINE_STAGES.map((stage) => {
                const isDone = stage.index <= trackingStageIdx;
                const isCurrent = stage.index === trackingStageIdx;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    aria-pressed={isCurrent}
                    aria-label={isEn ? `Preview stage: ${stage.titleEn}` : `معاينة مرحلة: ${stage.titleAr}`}
                    onClick={() => setTrackingStageIdx(stage.index)}
                    className={`min-h-11 rounded-xl border p-2.5 text-start transition-all motion-reduce:transition-none cursor-pointer flex items-center gap-2 ${
                      isCurrent
                        ? 'border-emerald-600 bg-emerald-50/95 dark:bg-[#142430] ring-2 ring-emerald-500/20 shadow-2xs'
                        : isDone
                        ? 'border-emerald-200 dark:border-[#1E3646] bg-white dark:bg-[#101D26] text-emerald-950 dark:text-[#F8FAFC]'
                        : 'border-[var(--color-border)] dark:border-[#1E3646] bg-white/60 dark:bg-[#101D26] text-[var(--color-muted)]'
                    }`}
                  >
                    <span className="w-8 h-8 rounded-lg bg-white dark:bg-[#142430] border border-emerald-100 dark:border-[#1E3646] flex items-center justify-center text-base shrink-0 shadow-2xs">
                      {stage.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[11px] font-extrabold leading-4 text-[var(--color-text)] break-words">
                        {isEn ? stage.titleEn : stage.titleAr}
                      </div>
                      <div className="text-[11px] font-bold text-emerald-700 dark:text-[#2DD4BF]">
                        {isCurrent
                          ? isEn
                            ? '● Active Now'
                            : '● المرحلة الحالية'
                          : isDone
                          ? isEn
                            ? '✓ Completed'
                            : '✓ مكتمل'
                          : isEn
                          ? 'Upcoming'
                          : 'قادم'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Live Map & Courier Card Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-3.5 items-stretch">
            {/* Mock Live GPS Route Map */}
            <div className="rounded-2xl border border-emerald-200 dark:border-[#1E3646] bg-[#0B131A] text-white p-3 relative overflow-hidden min-h-[195px] flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 z-10 text-[11px] font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-[#142430] border border-[#1E3646] text-[#A5F3FC]">
                  🛰️ {isEn ? `Sample Route · ${displayCity}` : `مسار توصيل توضيحي · ${city}`}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#142430] border border-[#1E3646] text-white tabular-nums">
                  📍 {displayCity}
                </span>
              </div>

              <svg
                viewBox="0 0 400 165"
                className="w-full h-36 my-1 rounded-xl"
                role="img"
                aria-label={isEn ? 'Sample Delivery Route Map' : 'خريطة مسار توصيل توضيحية'}
              >
                <defs>
                  <linearGradient id="mapBgGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#0B131A" />
                    <stop offset="100%" stopColor="#142430" />
                  </linearGradient>
                </defs>
                <rect width="400" height="165" rx="12" fill="url(#mapBgGrad)" />

                <g stroke="#334155" strokeWidth="10" strokeLinecap="round" fill="none" opacity="0.7">
                  <path d="M 20 135 L 150 135 L 220 85 L 375 85" />
                  <path d="M 55 25 L 55 150" />
                  <path d="M 185 20 L 185 150" />
                  <path d="M 310 20 L 310 150" />
                  <path d="M 30 55 L 365 55" />
                </g>

                <path
                  d="M 68 128 C 120 128, 130 95, 195 88 C 250 82, 285 58, 332 54"
                  stroke="#64748b"
                  strokeWidth="4"
                  strokeDasharray="6 6"
                  fill="none"
                />

                <path
                  d="M 68 128 C 120 128, 130 95, 195 88 C 250 82, 285 58, 332 54"
                  stroke="#10b981"
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray="320"
                  strokeDashoffset={Math.round(320 * (1 - activeStage.progressPct / 100))}
                />

                <g transform="translate(68, 128)">
                  <circle r="13" fill="#f97316" />
                  <circle r="6" fill="#ffffff" />
                </g>
                <text x="42" y="152" fill="#fed7aa" fontSize="11" fontWeight="bold">
                  {isEn ? 'Store' : 'المتجر'}
                </text>

                <g transform="translate(332, 54)">
                  <circle r="15" fill="#10b981" opacity="0.3" />
                  <circle r="10" fill="#10b981" />
                  <circle r="4.5" fill="#ffffff" />
                </g>
                <text x="305" y="34" fill="#a7f3d0" fontSize="11" fontWeight="bold">
                  {isEn ? 'Home' : 'المنزل'}
                </text>

                <g
                  transform={`translate(${activeStage.courierCoords.x}, ${activeStage.courierCoords.y})`}
                >
                  <circle r="18" fill="#38bdf8" opacity="0.25" />
                  <circle r="13" fill="#ffffff" stroke="#0284c7" strokeWidth="3" />
                  <text x="-7" y="5" fontSize="13">
                    🛵
                  </text>
                </g>
              </svg>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 z-10">
                <span>{isEn ? activeStage.subtitleEn : activeStage.subtitleAr}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setTrackingStageIdx(
                        (prev) => ((prev + 1) % 4) as DeliveryStageIndex
                      )
                    }
                    className="min-h-11 px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                  >
                    {isEn ? '▶ Next Stage' : '▶ المرحلة التالية'}
                  </button>
                </div>
              </div>
            </div>

            {/* Driver Contact & Delivery Instructions Card */}
            <div className="rounded-2xl border border-emerald-200/90 dark:border-[#1E3646] bg-white dark:bg-[#101D26] p-3.5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-[#142430] border border-emerald-200 dark:border-[#1E3646] flex items-center justify-center text-2xl shrink-0">
                    👷🏻‍♂️
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-[var(--color-text)]">
                      {isEn ? 'Sample courier · Demo only' : 'مندوب تجريبي'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="driverNoteInput"
                  className="block text-xs font-extrabold text-[var(--color-muted)]"
                >
                  📝 {isEn ? 'Delivery Note for Courier:' : 'تعليمات التوصيل للمندوب:'}
                </label>
                <input
                  id="driverNoteInput"
                  type="text"
                  maxLength={200}
                  value={driverInstructionNote}
                  onChange={(e) => setDriverInstructionNote(e.target.value)}
                  className="w-full min-h-11 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-text)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onShowToast(
                      isEn
                        ? '📞 Demo only: no courier is connected, so no call was placed.'
                        : '📞 هذه محاكاة فقط؛ لا يوجد مندوب متصل ولم يتم إجراء اتصال.'
                    )
                  }
                  className="min-h-11 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  <span>📞</span>
                  <span>{isEn ? 'Simulate Call' : 'محاكاة الاتصال'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onShowToast(
                      isEn
                        ? '💬 Demo only: the note was not sent to a courier.'
                        : '💬 هذه محاكاة فقط؛ لم يتم إرسال الملاحظة إلى مندوب.'
                    )
                  }
                  className="min-h-11 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-[#1E3646] bg-emerald-50 dark:bg-[#142430] text-emerald-950 dark:text-[#A5F3FC] text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  <span>💬</span>
                  <span>{isEn ? 'Simulate Message' : 'محاكاة رسالة'}</span>
                </button>
              </div>
            </div>
          </div>
        </CollapsibleSectionCard>
      )}

      {allowDemoData && (selectedServiceForBooking || confirmedServiceBooking) && (
        <section id="service-booking-flow" data-testid="service-booking-flow" tabIndex={-1} aria-label={isEn ? 'Service booking' : 'حجز خدمة'} className="rounded-[22px] border border-[var(--color-border)] dark:border-[#29404C] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] dark:border-[#29404C] pb-3">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-400/10 flex items-center justify-center text-2xl">📅</span>
              <div>
                <h3 className="text-sm sm:text-base font-black text-[var(--color-text)]">{confirmedServiceBooking ? (isEn ? 'Booking request recorded' : 'تم تسجيل طلب الحجز التجريبي') : (isEn ? 'Book a family service' : 'احجز خدمة لأسرتك')}</h3>
                <p className="mt-0.5 text-xs text-[var(--color-muted)]">{isEn ? 'No provider is contacted and no payment is collected.' : 'لن يتم التواصل مع مقدم الخدمة أو تحصيل أي مبلغ.'}</p>
              </div>
            </div>
            <button type="button" onClick={() => { setSelectedServiceForBooking(null); setConfirmedServiceBooking(null); }} className="w-11 h-11 shrink-0 rounded-xl border border-[var(--color-border)] text-[var(--color-muted)] font-black" aria-label={isEn ? 'Close booking' : 'إغلاق الحجز'}>×</button>
          </div>

          {confirmedServiceBooking ? (
            <div data-testid="service-booking-confirmation" className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/20 p-4 space-y-3">
              <p className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300"><span aria-hidden="true">✅</span>{isEn ? 'Reference' : 'رقم مرجعي'}: <b dir="ltr">{confirmedServiceBooking.id}</b></p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-white/80 dark:bg-white/5 p-3"><p className="text-xs text-[var(--color-muted)]">{isEn ? 'Service' : 'الخدمة'}</p><p className="mt-1 font-black text-[var(--color-text)]">{confirmedServiceBooking.serviceName}</p><p className="mt-0.5 text-xs text-[var(--color-muted)]">{confirmedServiceBooking.providerName}</p></div>
                <div className="rounded-xl bg-white/80 dark:bg-white/5 p-3"><p className="text-xs text-[var(--color-muted)]">{isEn ? 'Appointment' : 'الموعد'}</p><p className="mt-1 font-black text-[var(--color-text)]" dir="ltr">{confirmedServiceBooking.date} · {confirmedServiceBooking.time}</p><p className="mt-0.5 text-xs text-[var(--color-muted)]">{isEn ? 'For' : 'المستفيد'}: {confirmedServiceBooking.beneficiary}</p><p className="mt-1 text-xs font-bold text-teal-800 dark:text-teal-200">{isEn ? 'Sample price:' : 'السعر التوضيحي:'} {formatSafeCurrency(confirmedServiceBooking.price, confirmedServiceBooking.currency, language)}</p></div>
              </div>
              {confirmedServiceBooking.notes && <div className="rounded-xl bg-white/80 dark:bg-white/5 p-3"><p className="text-xs font-bold text-[var(--color-muted)]">{isEn ? 'Your notes' : 'ملاحظاتك'}</p><p className="mt-1 text-xs leading-5 text-[var(--color-text)]">{confirmedServiceBooking.notes}</p></div>}
              <p className="text-xs leading-5 text-emerald-900 dark:text-emerald-200">{isEn ? 'This is a local demo only. The request has not been sent to the service provider.' : 'هذه محاكاة محلية داخل وضع المراجعة فقط؛ لم يُرسل طلب الحجز إلى مقدم الخدمة.'}</p>
              <button type="button" onClick={() => { setConfirmedServiceBooking(null); setSelectedServiceForBooking(null); setStoreFlowStep('catalog'); }} className="min-h-11 rounded-xl bg-teal-700 px-4 text-xs font-black text-white">{isEn ? 'Back to store' : 'العودة للمتجر'}</button>
            </div>
          ) : selectedServiceForBooking ? (
            <form data-testid="service-booking-form" onSubmit={(event) => {
              event.preventDefault();
              if (serviceBookingLockRef.current) return;
              const bookingDateTime = parseBookingDateTime(serviceBookingDate, serviceBookingTime);
              if (!bookingDateTime) {
                onShowToast(isEn ? 'Pick a real calendar date and time — nothing was saved.' : 'اختار تاريخ ووقت حقيقيين، ومفيش حاجة اتحفظت.');
                return;
              }
              if (bookingDateTime.getTime() <= Date.now()) {
                onShowToast(isEn ? 'That time has already passed — pick a later slot. Nothing was saved.' : 'الوقت ده فات خلاص، اختار موعد بعد دلوقتي. ومفيش حاجة اتحفظت.');
                return;
              }
              const bookingPrice = safeCatalogPrice(selectedServiceForBooking.priceEGP, selectedServiceForBooking.priceSAR, currency);
              if (bookingPrice === null) {
                onShowToast(isEn ? 'This service has no valid price right now — nothing was saved.' : 'الخدمة دي سعرها مش مسجل بشكل صحيح دلوقتي، ومفيش حاجة اتحفظت.');
                return;
              }
              serviceBookingLockRef.current = true;
              const booking = {
                id: `NB-SV-${Date.now()}`,
                createdAt: new Date().toISOString(),
                serviceId: selectedServiceForBooking.id,
                serviceName: isEn ? selectedServiceForBooking.nameEn : selectedServiceForBooking.name,
                providerName: selectedServiceForBooking.providerName || selectedServiceForBooking.sellerName || (isEn ? 'Family Space Partner' : 'شريك نكبر'),
                date: serviceBookingDate,
                time: serviceBookingTime,
                beneficiary: serviceBookingBeneficiary.trim() || (isEn ? 'My child' : 'طفلي'),
                notes: serviceBookingNotes.trim(),
                price: bookingPrice,
                currency,
                status: 'requested_demo' as const,
              };
              try {
                onCompleteDemoServiceBooking(booking);
              } catch {
                // Release the save lock so a failed save can be retried
                // instead of leaving the form permanently unsubmittable.
                serviceBookingLockRef.current = false;
                onShowToast(isEn ? 'Something went wrong while saving the booking — please try again.' : 'حصلت مشكلة أثناء حفظ الحجز، حاول تاني.');
                return;
              }
              setConfirmedServiceBooking(booking);
            }} className="space-y-3">
              <div className="rounded-xl bg-[var(--color-control-muted)] dark:bg-[#142430] p-3 flex items-center justify-between gap-3">
                <div className="min-w-0"><p className="text-xs font-black text-[var(--color-text)]">{isEn ? selectedServiceForBooking.nameEn : selectedServiceForBooking.name}</p><p className="mt-0.5 text-xs text-[var(--color-muted)]">{selectedServiceForBooking.providerName || selectedServiceForBooking.sellerName || (isEn ? 'Nekbaar partner' : 'شريك نكبر')}</p></div>
                <span className="shrink-0 text-sm font-black text-teal-700 dark:text-teal-200">{formatSafeCurrency(safeCatalogPrice(selectedServiceForBooking.priceEGP, selectedServiceForBooking.priceSAR, currency), currency, language)}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1"><span className="block text-xs font-extrabold text-[var(--color-muted)]">{isEn ? 'Appointment date' : 'تاريخ الموعد'}</span><input required type="date" min={formatLocalDateInput(new Date())} value={serviceBookingDate} onChange={(event) => setServiceBookingDate(event.target.value)} className="w-full min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 text-base sm:text-xs font-bold text-[var(--color-text)]" /></label>
                <label className="space-y-1"><span className="block text-xs font-extrabold text-[var(--color-muted)]">{isEn ? 'Sample available time' : 'موعد متاح (تجريبي)'}</span><select value={serviceBookingTime} onChange={(event) => setServiceBookingTime(event.target.value)} className="w-full min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 text-base sm:text-xs font-bold text-[var(--color-text)]"><option value="10:00">10:00</option><option value="12:30">12:30</option><option value="16:00">16:00</option><option value="18:30">18:30</option></select></label>
                <label className="space-y-1 sm:col-span-2"><span className="block text-xs font-extrabold text-[var(--color-muted)]">{isEn ? 'Child / beneficiary name (optional)' : 'اسم الطفل أو المستفيد (اختياري)'}</span><input maxLength={80} value={serviceBookingBeneficiary} onChange={(event) => setServiceBookingBeneficiary(event.target.value)} placeholder={isEn ? 'My child (leave blank if you prefer)' : 'طفلي (سيبه فاضي لو تحب)'} className="w-full min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 text-base sm:text-xs font-bold text-[var(--color-text)]" /></label>
                <label className="space-y-1 sm:col-span-2"><span className="block text-xs font-extrabold text-[var(--color-muted)]">{isEn ? 'Notes (optional)' : 'ملاحظات (اختياري)'}</span><textarea maxLength={400} rows={2} value={serviceBookingNotes} onChange={(event) => setServiceBookingNotes(event.target.value)} placeholder={isEn ? 'Anything the provider should know?' : 'هل هناك تفاصيل تحب إضافتها؟'} className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 py-2 text-base sm:text-xs font-medium text-[var(--color-text)]" /><span className="block text-[11px] font-bold leading-5 text-amber-800 dark:text-amber-200">{isEn ? 'Please do not add health details or other sensitive information here.' : 'من فضلك بلاش تفاصيل صحية أو معلومات حساسة هنا.'}</span></label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1"><p className="text-xs text-[var(--color-muted)]">{isEn ? 'Sample slot · No real reservation is created' : 'موعد افتراضي · لن يتم إنشاء حجز حقيقي'}</p><button type="submit" className="min-h-11 rounded-xl bg-teal-700 hover:bg-teal-800 px-5 text-xs font-black text-white shadow-sm">{isEn ? 'Confirm demo booking' : 'تأكيد الحجز التجريبي'}</button></div>
            </form>
          ) : null}
        </section>
      )}

      {/* =====================================================================
          COMPLETE MOCK CHECKOUT & PAYMENT FLOW (إتمام الطلب ومحاكاة الدفع)
          + DEMO ORDER CONFIRMED / ORDER CONFIRMED SCREEN
          ===================================================================== */}
      {!allowDemoData && (showCartPanel || storeFlowStep === 'checkout' || storeFlowStep === 'confirmed') && (
        <div id="shopping-cart-panel" tabIndex={-1} aria-label={isEn ? 'Checkout preview' : 'معاينة إتمام الطلب'} className="rounded-[24px] border border-amber-200 bg-amber-50/80 p-5 dark:border-amber-900/60 dark:bg-amber-950/20">
          <p className="text-xs font-black tracking-wide text-amber-800 dark:text-amber-300">{isEn ? 'CHECKOUT PREVIEW' : 'معاينة إتمام الطلب'}</p>
          <h3 className="mt-2 text-base font-black text-slate-900 dark:text-white">{isEn ? 'Live ordering is being prepared' : 'الطلب والدفع الفعلي قيد التجهيز'}</h3>
          <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{isEn ? 'This marketplace currently has no published products. No payment will be collected and no order will be confirmed.' : 'لا توجد منتجات منشورة حالياً في المتجر. لن يتم تحصيل أي مبلغ أو تأكيد طلب قبل تفعيل نظام الطلبات الفعلي.'}</p>
          <div className="mt-3">
            <NekbaarAgentMoment
              kind="empty"
              profile={agentProfile}
              language={isEn ? 'en' : 'ar'}
              announce={false}
              message={isEn ? 'No worries — browse for now, and nothing will be charged.' : 'ولا يهمك، اتفرّج دلوقتي ومفيش حاجة هتتخصم.'}
            />
          </div>
          <button type="button" onClick={() => { setShowCartPanel(false); setStoreFlowStep('catalog'); }} className="mt-4 min-h-11 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">{isEn ? 'Continue browsing' : 'متابعة التصفح'}</button>
        </div>
      )}
      {allowDemoData && (showCartPanel || storeFlowStep === 'checkout' || storeFlowStep === 'confirmed') && (
        <div
          id="shopping-cart-panel"
          data-testid="store-checkout-flow-container"
          tabIndex={-1}
          aria-label={isEn ? 'Cart and demo checkout' : 'السلة وإتمام التجربة'}
          className={`rounded-[22px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 sm:p-5 space-y-4 shadow-sm ${motionEnabled ? '' : 'nekbaar-motion-off'}`}
        >
          <style>{`
            @keyframes nekbaar-add-pop { 0% { transform: scale(1); } 45% { transform: scale(1.06); } 100% { transform: scale(1); } }
            @keyframes nekbaar-cart-line-in { 0% { opacity: .35; transform: translateY(4px); } 100% { opacity: 1; transform: translateY(0); } }
            @keyframes nekbaar-celebrate-pop { 0% { transform: scale(.6); } 60% { transform: scale(1.12); } 100% { transform: scale(1); } }
            @keyframes nekbaar-celebrate-dot { 0% { opacity: 0; transform: translateY(4px) scale(.6); } 35% { opacity: 1; } 100% { opacity: 0; transform: translateY(-18px) scale(1); } }
            .nekbaar-add-pop { animation: nekbaar-add-pop .45s ease-out; }
            .nekbaar-cart-line-in { animation: nekbaar-cart-line-in .35s ease-out; }
            .nekbaar-celebrate-pop { animation: nekbaar-celebrate-pop .55s ease-out; }
            .nekbaar-celebrate-dot { animation: nekbaar-celebrate-dot .9s ease-out forwards; }
            .nekbaar-share-card { transition: transform .25s ease-out, box-shadow .25s ease-out; transform-style: preserve-3d; }
            @media (hover: hover) and (pointer: fine) {
              .nekbaar-share-card:hover { transform: perspective(700px) rotateX(1.5deg) rotateY(-1.5deg) translateY(-2px); }
            }
            @media (prefers-reduced-motion: reduce) {
              .nekbaar-add-pop, .nekbaar-cart-line-in, .nekbaar-celebrate-pop, .nekbaar-celebrate-dot { animation: none !important; }
              .nekbaar-celebrate-dot { display: none !important; }
              .nekbaar-product-photo, .nekbaar-share-card { transform: none !important; transition: none !important; }
            }
            /* إيقاف الحركة من سياق الشخصية يسري هنا كمان، مش بس على الأفاتار */
            .nekbaar-motion-off .nekbaar-add-pop, .nekbaar-motion-off .nekbaar-cart-line-in,
            .nekbaar-motion-off .nekbaar-celebrate-pop, .nekbaar-motion-off .nekbaar-celebrate-dot { animation: none !important; }
            .nekbaar-motion-off .nekbaar-celebrate-dot { display: none !important; }
            .nekbaar-motion-off .nekbaar-share-card { transition: none !important; }
            .nekbaar-motion-off .nekbaar-share-card:hover { transform: none !important; }
            .nekbaar-motion-off button { transition: none !important; }
            .nekbaar-motion-off button:active { transform: none !important; }
          `}</style>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <div className="min-w-0 flex-1 basis-[160px]">
              <h3 className="text-base font-extrabold leading-6 text-[var(--color-text)] break-words">
                {storeFlowStep === 'confirmed' ? (isEn ? 'Demo done' : 'خلصت التجربة') : (isEn ? 'Your cart' : 'سلتك')}
              </h3>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {storeFlowStep === 'checkout' && cart.length > 0 && (
                <button id="clear-cart-empty-btn" type="button" disabled={demoCheckoutProcessing} onClick={handleClearCartForEmptyState} className="min-h-11 rounded-xl px-2 text-xs font-bold text-[var(--color-muted)] hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">
                  {isEn ? 'Clear cart' : 'فضّي السلة'}
                </button>
              )}
              <button type="button" disabled={demoCheckoutProcessing} onClick={() => { setShowCartPanel(false); setStoreFlowStep('catalog'); }} aria-label={isEn ? 'Close Cart & Checkout' : 'إغلاق السلة وإتمام الطلب'} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-50 border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-lg font-black leading-none text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">
                ×
              </button>
            </div>
          </div>

          {storeFlowStep !== 'confirmed' && (
            <button
              type="button"
              data-testid="store-demo-orders-entry"
              aria-expanded={showOrders}
              aria-controls="store-order-history"
              disabled={demoCheckoutProcessing}
              onClick={() => {
                const next = !showOrders;
                setShowOrders(next);
                if (next) window.setTimeout(() => document.querySelector('[data-testid="store-order-history"]')?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' }), 80);
              }}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-1 text-start text-xs font-bold text-[var(--color-muted)] hover:text-[#0d9488] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"
            >
              <span>{isEn ? 'Your demo orders' : 'طلباتك التجريبية'}{orders.length > 0 ? ` (${orders.length})` : ''}</span>
              <span aria-hidden="true">{showOrders ? '▴' : '▾'}</span>
            </button>
          )}

          {storeFlowStep === 'confirmed' ? (
            <div id="store-order-confirmed-screen" data-testid="payment-successful-screen" className="relative space-y-4">
              {/* Small, honest celebration: the demo finished — nothing was paid or shipped. */}
              {showCelebration && (
              <span aria-hidden="true" className="pointer-events-none absolute -top-1 start-1 flex gap-3 text-xs text-[#0d9488]">
                <span className="nekbaar-celebrate-dot">✦</span>
                <span className="nekbaar-celebrate-dot text-[#F97316]" style={{ animationDelay: '120ms' }}>●</span>
                <span className="nekbaar-celebrate-dot" style={{ animationDelay: '240ms' }}>✦</span>
                <span className="nekbaar-celebrate-dot text-amber-500" style={{ animationDelay: '360ms' }}>●</span>
              </span>
              )}
              <div className="flex items-start gap-3" role="status" aria-live="polite">
                <span className={`${showCelebration ? 'nekbaar-celebrate-pop' : ''} shrink-0`}>
                  <NekbaarAgentAvatar size={56} profile={agentProfile} mood="celebrate" variant="full" />
                </span>
                <div className="min-w-0">
                  <h4 className="text-base font-extrabold text-[var(--color-text)]">{isEn ? 'Yay, your demo order is saved' : 'يا سلام! طلبك التجريبي اتسجل'} <span aria-hidden="true" className="text-[#e86a3d]">♥</span> {latestOrder && <span className="text-xs font-bold text-[var(--color-muted)]" dir="ltr">#{latestOrder.id}</span>}</h4>
                  <p className="mt-1 text-xs leading-5 text-[var(--color-muted)]">{isEn ? 'Demo: no money was charged and no courier is coming.' : 'تجريبي: مفيش مبلغ اتخصم ولا مندوب هيتحرك.'}</p>
                </div>
              </div>
              <ul className="divide-y divide-[var(--color-border)]/70 border-y border-[var(--color-border)]/70">
                {(latestOrder?.items && latestOrder.items.length > 0
                  ? latestOrder.items
                  : cartEnriched.map((ci) => ({ productId: ci.productId, name: isEn ? ci.product.nameEn : ci.product.name, quantity: ci.quantity, unitPrice: ci.unitPrice, variant: ci.selectedVariant }))
                ).map((item, idx) => (
                  <li key={`${item.productId}-${item.variant || 'default'}-${idx}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5 text-xs">
                    <span className="min-w-0">
                      <span title={item.name} className="font-extrabold leading-5 text-[var(--color-text)] break-words">{shortHonestTitle(item.name)}</span>
                      <span className="text-[var(--color-muted)]"> × {safePositiveInteger(item.quantity) ?? '—'}</span>
                      {item.variant && <span className="ms-1.5 inline-flex rounded-full bg-teal-500/10 px-2 py-0.5 text-[11px] font-extrabold leading-4 text-teal-800 dark:text-teal-200">📏 {isEn ? 'Size: ' : 'المقاس: '}{locText(item.variant, language)}</span>}
                    </span>
                    <span className="shrink-0 font-extrabold tabular-nums text-[var(--color-text)]">{formatSafeCurrency(safeLineTotal(item.unitPrice, item.quantity), latestOrder ? latestOrder.currency : currency, language)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm font-extrabold text-[var(--color-text)]">
                <span>{isEn ? 'Estimated product total' : 'إجمالي المنتجات التقديري'}</span>
                <span className="tabular-nums">{formatSafeCurrency(latestOrder ? latestOrder.totalAmount : grandTotal, latestOrder ? latestOrder.currency : currency, language)}</span>
              </div>
              <div className="space-y-2.5">
                <button type="button" aria-expanded={momentShareOpen} onClick={() => { setMomentShareOpen((open) => !open); setParentApprovedShare(false); setShareFeedback(''); }} className="min-h-11 w-full rounded-xl px-4 text-xs font-extrabold text-[var(--color-muted)] transition hover:text-[#0d9488] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"><span aria-hidden="true">↗</span> {isEn ? 'Share this moment safely' : 'شارك اللحظة دي بأمان'}</button>
                {momentShareOpen && (
                  <div className="space-y-2.5">
                    <div className="nekbaar-share-card rounded-2xl border border-teal-100 bg-teal-50/70 p-3 text-center shadow-sm dark:border-teal-900/60 dark:bg-teal-950/20">
                      <p className="text-[11px] font-black text-teal-800 dark:text-teal-200">{isEn ? 'A little Nekbaar moment' : 'لحظة صغيرة من نكبر'} <span aria-hidden="true" className="text-[#e86a3d]">♥</span></p>
                      <p className="mt-1 break-words text-[13px] font-extrabold leading-6 text-[var(--color-text)]">{isEn ? 'We finished a demo pick together' : 'خلّصنا تجربة اختيار سوا'}{momentShareNames.length ? `: ${momentShareNames.join(' · ')}` : ''}</p>
                    </div>
                    <p className="text-[11px] font-semibold leading-5 text-[var(--color-muted)]">{isEn ? 'No prices, order number or child details on this card. Nothing is posted automatically.' : 'البطاقة من غير أسعار ولا رقم طلب ولا بيانات طفل، ومفيش نشر تلقائي.'}</p>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-extrabold leading-5 text-[var(--color-text)]">
                      <input type="checkbox" checked={parentApprovedShare} onChange={(event) => setParentApprovedShare(event.target.checked)} className="h-5 w-5 shrink-0 accent-[#0f766e]" />
                      {isEn ? 'I am the parent and I approve copying this text' : 'أنا ولي الأمر وموافق على نسخ النص ده'}
                    </label>
                    <label className="block text-[11px] font-bold text-[var(--color-muted)]">
                      {isEn ? 'Card text' : 'نص البطاقة'}
                      <textarea readOnly rows={3} value={momentShareText} className="mt-1 w-full resize-none rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-xs font-semibold leading-5 text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] dark:border-[#1E3646] dark:bg-[#0B131A]" />
                    </label>
                    <button type="button" disabled={!parentApprovedShare} onClick={copyMomentShareText} className="min-h-11 w-full rounded-xl bg-[#0f766e] px-3 text-xs font-extrabold text-white transition hover:bg-[#115e59] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">{isEn ? 'Copy card text' : 'انسخ نص البطاقة'}</button>
                    {shareFeedback && <p role="status" aria-live="polite" className="text-[11px] font-bold leading-5 text-teal-800 dark:text-teal-200">{shareFeedback}</p>}
                  </div>
                )}
              </div>
              <PrimaryCtaButton variant="emerald" size="lg" aria-expanded={showOrders} aria-controls="store-order-history" className="w-full min-h-12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]" onClick={() => { if (showOrders) { setShowOrders(false); setShowCartPanel(false); setStoreFlowStep('catalog'); } else { setShowOrders(true); window.setTimeout(() => document.querySelector('[data-testid="store-order-history"]')?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' }), 80); } }}>
                <span>{showOrders ? (isEn ? 'Keep shopping' : 'كمّل تسوق') : (isEn ? 'See your demo orders' : 'شوف طلباتك التجريبية')}</span>
              </PrimaryCtaButton>
              {!showOrders && (
                <button type="button" onClick={() => { setShowCartPanel(false); setStoreFlowStep('catalog'); }} className="min-h-11 w-full rounded-xl text-xs font-bold text-[var(--color-muted)] hover:text-[#0d9488] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">
                  {isEn ? 'Keep shopping' : 'كمّل تسوق'}
                </button>
              )}
            </div>
          ) : cart.length === 0 ? (
            <NekbaarAgentMoment
              kind="empty"
              data-testid="empty-cart-state"
              className="flex-wrap"
              profile={agentProfile}
              language={isEn ? 'en' : 'ar'}
              announce={false}
              message={isEn ? 'Your cart is empty for now ★' : 'سلتك فاضية لسه ★'}
              detail={isEn ? 'Browse the store and add what fits your family.' : 'لفّ في المتجر وضيف اللي يناسب أسرتك.'}
              actionLabel={isEn ? 'See the store' : 'شوف المتجر'}
              onAction={() => {
                setShowCartPanel(false);
                setStoreFlowStep('catalog');
              }}
            />
          ) : (
            <div
              id="store-checkout-screen"
              data-testid="demo-checkout-screen"
              className="grid grid-cols-1 lg:grid-cols-[1.2fr_.8fr] gap-5 items-start"
            >
              {/* Column 1: Cart lines, kept separate by size/option */}
              <div className="space-y-3.5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-extrabold text-[var(--color-text)]">{isEn ? 'Items' : 'المنتجات'}</h4>
                    <span className="text-[11px] font-bold tabular-nums text-[var(--color-muted)]">
                      {cartEnriched.reduce((a, b) => a + b.quantity, 0)}{' '}
                      {isEn ? 'items' : 'منتجات'}
                    </span>
                  </div>

                  {unavailableCartItems.length > 0 && !demoCheckoutProcessing && (
                    <NekbaarAgentMoment
                      kind="error"
                      className="flex-wrap"
                      profile={agentProfile}
                      language={isEn ? 'en' : 'ar'}
                      size={40}
                      message={isEn ? 'No worries — something in your cart is no longer available.' : 'ولا يهمك، في حاجة في سلتك مبقتش متاحة دلوقتي.'}
                      actionLabel={isEn ? 'Remove unavailable' : 'احذف غير المتاح'}
                      onAction={() => { unavailableCartItems.forEach((item) => onRemoveFromCart(item.productId, item.selectedVariant)); focusCartPanel(); }}
                    />
                  )}
                  <div className="space-y-2">
                    {cartEnriched.map((ci) => (
                      <div
                        key={`${ci.productId}-${ci.selectedVariant || 'default'}`}
                        data-cart-line-key={`${ci.productId}-${ci.selectedVariant || 'default'}`}
                        className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-[var(--color-border)]/70 py-3 first:border-t-0 ${recentlyAddedCartKey === `${ci.productId}-${ci.selectedVariant || 'default'}` ? `${motionEnabled ? 'nekbaar-cart-line-in' : ''} rounded-xl bg-teal-500/[0.07] px-2 ring-1 ring-teal-500/25` : ''}`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1 basis-[190px]">
                          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-control-muted)] text-lg">
                            {ci.product.emoji}
                          </span>
                          <div className="min-w-0">
                            <div title={isEn ? ci.product.nameEn : ci.product.name} className="text-xs font-extrabold leading-5 text-[var(--color-text)] break-words">
                              {shortHonestTitle(isEn ? ci.product.nameEn : ci.product.name)}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {ci.selectedVariant && <span className="inline-flex rounded-full bg-teal-500/10 px-2 py-0.5 text-[11px] font-extrabold leading-4 text-teal-800 dark:text-teal-200 break-words">📏 {isEn ? 'Size / option: ' : 'المقاس / الاختيار: '}{locText(ci.selectedVariant, language)}</span>}
                              {recentlyAddedCartKey === `${ci.productId}-${ci.selectedVariant || 'default'}` && (
                                <span role="status" aria-live="polite" className="inline-flex items-center gap-1.5 rounded-full bg-[#0f766e] py-0.5 pe-2.5 ps-0.5 text-[11px] font-extrabold leading-4 text-white">
                                  {isEn ? 'Yay, just added ✓' : 'يا سلام، لسه مضاف ✓'}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-bold leading-4 tabular-nums text-[var(--color-muted)] break-words">{formatSafeCurrency(ci.unitPrice, currency, language)} × {ci.quantity} = <span className="text-[var(--color-text)]">{formatSafeCurrency(ci.lineTotal, currency, language)}</span>{ci.quantity >= 20 && <span className="block">{isEn ? 'That is the maximum for one line.' : 'ده الحد الأقصى للسطر الواحد.'}</span>}</div>
                          </div>
                        </div>

                        {cart.length > 0 && (
                          <div className="flex shrink-0 items-center gap-1 ms-auto">
                            <button
                              type="button"
                              disabled={demoCheckoutProcessing}
                              title={ci.quantity <= 1 ? (isEn ? 'Remove this line' : 'حذف السطر ده') : undefined}
                              aria-label={ci.quantity <= 1 ? (isEn ? `Remove ${ci.product.nameEn}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''} from cart` : `احذف ${ci.product.name}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''} من السلة`) : isEn ? `Decrease quantity of ${ci.product.nameEn}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''}` : `إنقاص كمية ${ci.product.name}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''}`}
                              onClick={() => { onUpdateCartQuantity(ci.productId, -1, ci.selectedVariant); if (ci.quantity <= 1) focusCartPanel(); }}
                              className={`w-11 h-11 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-base font-extrabold text-[var(--color-text)] transition ${motionEnabled ? 'active:scale-95' : ''} motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]`}
                            >
                              −
                            </button>
                            <span aria-live="polite" aria-label={isEn ? `Quantity ${ci.quantity}` : `الكمية ${ci.quantity}`} className="min-w-8 text-center px-1.5 text-sm font-extrabold tabular-nums text-[var(--color-text)]">
                              {ci.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={demoCheckoutProcessing || ci.quantity >= 20}
                              title={ci.quantity >= 20 ? (isEn ? 'Maximum 20 per line' : 'الحد الأقصى ٢٠ لكل سطر') : undefined}
                              aria-label={ci.quantity >= 20
                                ? (isEn ? `${ci.product.nameEn} is already at the maximum of 20` : `${ci.product.name} وصل للحد الأقصى ٢٠`)
                                : isEn ? `Increase quantity of ${ci.product.nameEn}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''}` : `زيادة كمية ${ci.product.name}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''}`}
                              onClick={() => { onUpdateCartQuantity(ci.productId, 1, ci.selectedVariant); if (ci.quantity >= 19) focusCartPanel(); }}
                              className={`w-11 h-11 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-base font-extrabold text-[var(--color-text)] transition disabled:cursor-not-allowed disabled:opacity-45 ${motionEnabled ? 'active:scale-95' : ''} motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]`}
                            >
                              +
                            </button>
                            <button
                              type="button"
                              disabled={demoCheckoutProcessing}
                              aria-label={isEn ? `Remove ${ci.product.nameEn}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''} from cart` : `احذف ${ci.product.name}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''} من السلة`}
                              title={isEn ? 'Remove from cart' : 'احذف من السلة'}
                              onClick={() => { onRemoveFromCart(ci.productId, ci.selectedVariant); focusCartPanel(); }}
                              className={`w-11 h-11 rounded-xl text-sm text-[var(--color-muted)] hover:text-rose-700 transition ${motionEnabled ? 'active:scale-95' : ''} motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]`}
                            >
                              🗑️
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

              </div>

              {/* Column 2: Safe one-tap demo checkout — no payment details are collected. */}
              <div className="space-y-3 rounded-[20px] bg-[var(--color-control-muted)]/60 dark:bg-[#142430] p-4">
                <h4 className="text-sm font-extrabold text-[var(--color-text)]">{isEn ? 'Summary' : 'الملخص'}</h4>

                {demoCheckoutProcessing && (
                  <NekbaarAgentMoment
                    kind="loading"
                    profile={agentProfile}
                    language={isEn ? 'en' : 'ar'}
                    message={isEn ? 'One moment, finishing the demo…' : 'ثانية واحدة، بنخلّص التجربة…'}
                  />
                )}
                <p
                  id="demo-checkout-safety-note"
                  role="note"
                  className="text-xs font-bold leading-5 text-[var(--color-muted)]"
                >
                  {isEn
                    ? 'Demo: no money was charged and no courier is coming. No address or payment details needed.'
                    : 'تجريبي: مفيش مبلغ اتخصم ولا مندوب هيتحرك، ومش محتاجين عنوان ولا بيانات دفع.'}
                </p>

                <div className="space-y-1.5 border-t border-[var(--color-border)]/70 pt-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-bold text-[var(--color-muted)]">
                    <span>{isEn ? 'Kinds in cart' : 'أنواع في السلة'}</span>
                    <span className="tabular-nums">{formatCount(cartEnriched.length, language)}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-bold text-[var(--color-muted)]">
                    <span>{isEn ? 'Total pieces' : 'عدد القطع'}</span>
                    <span className="tabular-nums">{formatCount(cartTotalCount, language)}</span>
                  </div>
                  <p className="text-[11px] font-semibold leading-5 text-[var(--color-muted)]">{isEn ? 'Check each size and quantity, then finish when it looks right.' : 'راجع المقاس والعدد في كل سطر، وبعدين كمّل وانت مطمّن.'}</p>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm font-extrabold text-[var(--color-text)]">
                    <span>{isEn ? 'Estimated product total' : 'إجمالي المنتجات التقديري'}</span>
                    <span className="tabular-nums text-base">
                      {formatSafeCurrency(grandTotal, currency, language)}
                    </span>
                  </div>
                </div>

                <PrimaryCtaButton
                  variant="orange"
                  size="lg"
                  onClick={handleCompleteDemoOrder}
                  disabled={demoCheckoutProcessing || unavailableCartItems.length > 0 || cartEnriched.length === 0}
                  aria-describedby="demo-checkout-safety-note"
                  aria-busy={demoCheckoutProcessing}
                  className="w-full min-h-14 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] disabled:opacity-60"
                >
                  {demoCheckoutProcessing
                    ? isEn
                      ? '⏳ Finishing the demo…'
                      : '⏳ بنخلّص التجربة…'
                    : isEn
                      ? 'Complete the demo in one tap'
                      : 'إتمام التجربة بضغطة واحدة'}
                </PrimaryCtaButton>
              </div>
            </div>
          )}
        </div>
      )}



      {allowDemoData && confirmedServiceBooking && serviceBookings.length > 0 && (
        <section data-testid="service-booking-history" className="rounded-[22px] border border-[var(--color-border)] dark:border-[#29404C] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 ref={bookingsHeadingRef} tabIndex={-1} className="text-sm font-black text-[var(--color-text)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">{isEn ? 'Your service booking requests' : 'طلبات حجز الخدمات'}</h3>
              <p className="mt-1 text-xs text-[var(--color-muted)]">{isEn ? 'Saved in this family preview workspace · demo only' : 'محفوظة في مساحة الأسرة التجريبية · ليست حجوزات فعلية'}</p>
            </div>
            <span className="text-[11px] font-bold text-[var(--color-muted)]">{formatCount(Math.min(visibleBookingCount, serviceBookings.length), language)} / {formatCount(serviceBookings.length, language)}</span>
          </div>
          <div className="space-y-2">
            {serviceBookings.slice(0, visibleBookingCount).map((booking) => (
              <div key={booking.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[var(--color-border)]/70 py-2.5 first:border-t-0">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-[var(--color-text)]">{booking.serviceName}</p>
                  <p className="mt-0.5 text-xs text-[var(--color-muted)]">{booking.providerName} · {booking.beneficiary}</p>
                  <p className="mt-1 text-xs font-bold text-teal-800 dark:text-teal-200" dir="ltr">{booking.date} · {booking.time} · {booking.id}</p>
                </div>
                <p className="text-xs font-black text-[var(--color-text)] shrink-0">{formatSafeCurrency(booking.price, booking.currency, language)}</p>
              </div>
            ))}
          </div>
          {serviceBookings.length > visibleBookingCount && (
            <button type="button" onClick={() => { const next = visibleBookingCount + 3; setVisibleBookingCount(next); if (next >= serviceBookings.length) window.setTimeout(() => bookingsHeadingRef.current?.focus({ preventScroll: true }), 0); }} className="min-h-11 w-full rounded-xl border border-[#0d9488]/40 px-4 text-xs font-extrabold text-[#0f766e] hover:bg-[#0d9488]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] dark:text-teal-200">
              {isEn ? `Show ${formatCount(Math.min(3, serviceBookings.length - visibleBookingCount), language)} more bookings (${formatCount(serviceBookings.length - visibleBookingCount, language)} remaining)` : `شوف ${formatCount(Math.min(3, serviceBookings.length - visibleBookingCount), language)} حجوزات كمان (فاضل ${formatCount(serviceBookings.length - visibleBookingCount, language)})`}
            </button>
          )}
        </section>
      )}

      {allowDemoData && showOrders && (
        <section id="store-order-history" data-testid="store-order-history" className="rounded-[22px] border border-[var(--color-border)] dark:border-[#35404B] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="min-w-0">
                <h3 ref={demoOrdersHeadingRef} tabIndex={-1} className="text-sm font-black text-[var(--color-text)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">{isEn ? 'Your demo orders' : 'طلباتك التجريبية'}</h3>
                <p className="mt-1 text-xs leading-5 text-[var(--color-muted)]">{isEn ? 'Saved here for the demo only · no payment, no delivery' : 'محفوظة هنا للتجربة بس · مفيش دفع ولا توصيل حقيقي'}</p>
                <p className="mt-1 text-xs font-bold leading-5 text-teal-800 dark:text-teal-200">{isEn ? 'Reorder only puts the items back in your cart — no new order or payment.' : 'إعادة الطلب بترجّع المنتجات للسلة بس، من غير طلب أو دفع جديد.'}</p>
              </div>
            </div>
            <span className="text-[11px] font-bold text-[var(--color-muted)]">{formatCount(Math.min(visibleDemoOrderCount, orders.length), language)} / {formatCount(orders.length, language)}</span>
          </div>
          {orders.length === 0 ? (
            <div className="border-t border-[var(--color-border)]/70 py-3">
              {/* One companion presence per view: when the cart above already
                  shows the agent (empty/error/loading/confirmed), this stays
                  calm plain text instead of a second avatar. */}
              {storeFlowStep !== 'confirmed' && cart.length > 0 && unavailableCartItems.length === 0 && !demoCheckoutProcessing ? (
                <NekbaarAgentMoment
                  kind="empty"
                  profile={agentProfile}
                  language={isEn ? 'en' : 'ar'}
                  announce={false}
                  message={isEn ? 'No demo orders yet — finish one from your cart and it will land here ★' : 'لسه مفيش طلبات تجريبية، كمّل تجربة من سلتك وهتظهر هنا ★'}
                />
              ) : (
                <p className="text-xs font-bold leading-5 text-[var(--color-muted)]">{isEn ? 'No demo orders yet — finish one from your cart and it will land here.' : 'لسه مفيش طلبات تجريبية، كمّل تجربة من سلتك وهتظهر هنا.'}</p>
              )}
            </div>
          ) : (
          <div className="space-y-2">
            {orders.slice(0, visibleDemoOrderCount).map((order) => (
              <div key={order.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[var(--color-border)]/70 py-2.5 first:border-t-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-black text-[var(--color-text)]" dir="ltr">#{order.id}</p>
                  </div>
                  <p className="mt-0.5 break-words text-xs leading-5 text-[var(--color-muted)]">{order.items.slice(0, 4).map((item) => `${shortHonestTitle(item.name, 42)}${item.variant ? ` (${item.variant})` : ''} × ${safePositiveInteger(item.quantity) === null ? '—' : formatCount(safePositiveInteger(item.quantity) as number, language)}`).join(' · ')}{order.items.length > 4 ? ` · +${formatCount(order.items.length - 4, language)} ${isEn ? 'more items' : 'بنود كمان'}` : ''} · {Number.isNaN(new Date(order.createdAt).getTime()) ? <span title={order.createdAt}>{isEn ? 'date not recorded' : 'التاريخ مش مسجل'}</span> : new Date(order.createdAt).toLocaleDateString(isEn ? 'en-US' : 'ar-SA')}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <p className="text-xs font-black text-[var(--color-text)]">{formatSafeCurrency(order.totalAmount, order.currency, language)}</p>
                  <button
                    type="button"
                    onClick={() => handleReorderDemoOrder(order)}
                    aria-label={isEn ? `Add demo order ${order.id} back to cart` : `رجّع الطلب التجريبي ${order.id} للسلة`}
                    className={`min-h-11 rounded-xl border border-[#0d9488]/45 bg-[#0d9488]/[0.07] px-3 text-xs font-extrabold text-[#0f766e] transition hover:bg-[#0d9488]/15 ${motionEnabled ? 'active:scale-95' : ''} motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] dark:text-teal-200`}
                  >
                    {reorderFeedback?.orderId === order.id && reorderFeedback.ok
                      ? isEn ? 'Back in cart ✓' : 'رجع للسلة ✓'
                      : isEn ? '↺ Back to cart' : '↺ رجّعه للسلة'}
                  </button>
                  {reorderFeedback?.orderId === order.id && (
                    <p role="status" aria-live="polite" className="max-w-[180px] text-end text-[11px] font-bold leading-4 text-[var(--color-muted)]">
                      {reorderFeedback.ok
                        ? reorderFeedback.partial
                          ? isEn ? 'Partly back — review quantities & sizes ★' : 'رجع جزء منه، راجع الكميات والمقاسات ★'
                          : isEn ? 'Review it in your cart ★' : 'راجعه في سلتك ★'
                        : isEn ? 'Nothing was added.' : 'مضفناش حاجة المرة دي.'}
                    </p>
                  )}
                </div>
              </div>
            ))}
            {orders.length > visibleDemoOrderCount && (
              <button type="button" onClick={() => { const next = visibleDemoOrderCount + 10; setVisibleDemoOrderCount(next); if (next >= orders.length) window.setTimeout(() => demoOrdersHeadingRef.current?.focus({ preventScroll: true }), 0); }} className="min-h-11 w-full rounded-xl border border-[#0d9488]/40 px-4 text-xs font-extrabold text-[#0f766e] hover:bg-[#0d9488]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] dark:text-teal-200">
                {isEn ? `Show ${formatCount(Math.min(10, orders.length - visibleDemoOrderCount), language)} more orders (${formatCount(orders.length - visibleDemoOrderCount, language)} remaining)` : `شوف ${formatCount(Math.min(10, orders.length - visibleDemoOrderCount), language)} طلبات كمان (فاضل ${formatCount(orders.length - visibleDemoOrderCount, language)})`}
              </button>
            )}
          </div>
          )}
        </section>
      )}

      {/* =====================================================================
          PRODUCT COMPARISON MATRIX (preview samples, side-by-side specs & price)
          ===================================================================== */}
      {fallbackFlowStep === 'catalog' && !selectedServiceForBooking && !confirmedServiceBooking && showComparePanel && (
        <div
          id="store-smart-comparison-panel"
          className="rounded-2xl sm:rounded-[22px] border border-[#0d9488]/40 dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-3.5 sm:p-4 space-y-3 soft-card-surface shadow-md animate-page-enter"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-[var(--color-border)] dark:border-[#1E3646]">
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-xl bg-[#0d9488]/15 dark:bg-[#142430] border border-[#0d9488]/30 text-[#0d9488] dark:text-[#2DD4BF] flex items-center justify-center shrink-0">
                <CompareArrowsIcon size={18} />
              </span>
              <div>
                <h3 ref={compareHeadingRef} tabIndex={-1} className="text-xs sm:text-sm font-black text-[var(--color-text)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] dark:text-[#F8FAFC]">
                  {isEn
                    ? `Product & service comparison (${comparedItems.length}/3 selected)`
                    : `مقارنة المنتجات والخدمات (${comparedItems.length}/3)`}
                </h3>
                <p className="text-xs font-semibold text-[var(--color-muted)] dark:text-[#94A3B8]">
                  {isDemoCatalog
                    ? (isEn
                      ? 'Compare price and fulfillment details for preview samples; prices are illustrative and demo ratings are not verified.'
                      : 'قارن السعر وتفاصيل التنفيذ لأمثلة المعاينة؛ الأسعار توضيحية وتقييمات النموذج غير موثقة.')
                    : (isEn ? 'Compare price, rating and fulfillment details side by side.' : 'قارن السعر والتقييم وتفاصيل التنفيذ جنب بعض.')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  applyCompareIds(activeCatalogSource.slice(0, 3).map((item) => item.id))
                }
                title={isEn ? 'First three samples in catalog order — not a ranking' : 'أول ثلاثة أمثلة بترتيب الكتالوج — ليست ترتيب أفضلية'}
                aria-label={isEn ? 'Compare first 3 preview samples' : 'قارن أول ٣ أمثلة معاينة'}
                className="min-h-11 px-3 py-1 rounded-xl text-xs font-extrabold border border-[#0d9488]/40 bg-teal-50/80 dark:bg-[#142430] text-[#0f766e] dark:text-[#A5F3FC] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"
              >
                {isEn ? 'Compare first 3 preview samples' : 'قارن أول ٣ أمثلة معاينة'}
              </button>
              {comparedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => { applyCompareIds([]); window.setTimeout(() => compareHeadingRef.current?.focus({ preventScroll: true }), 0); }}
                  className="min-h-11 px-3 py-1 rounded-xl text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-muted)] cursor-pointer"
                >
                  {isEn ? 'Clear All' : 'مسح الكل'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowComparePanel(false)}
                aria-label={isEn ? 'Close comparison panel' : 'إغلاق جدول المقارنة'}
                className="w-11 h-11 rounded-xl text-base font-black leading-none bg-[#0d9488] text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                ×
              </button>
            </div>
          </div>

          {comparedItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--color-border)] dark:border-[#1E3646] p-4 text-center space-y-1.5">
              <div className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0d9488]/15 text-[#0d9488] dark:text-[#2DD4BF]">
                <CompareArrowsIcon size={18} />
              </div>
              <div className="text-xs font-extrabold text-[var(--color-text)]">
                {isEn
                  ? 'No products selected for comparison yet — tap ⇄ Compare on any card'
                  : 'لم تختر أي منتجات للمقارنة بعد — اضغط على زر «⇄ قارن» في أي بطاقة منتج'}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {comparedItems.map((cItem) => {
                const cPrice = safeCatalogPrice(cItem.priceEGP, cItem.priceSAR, currency);
                const cTitle = isEn ? cItem.nameEn : cItem.name;
                return (
                  <div
                    key={cItem.id}
                    className="rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/45 dark:bg-[#142430] p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#0d9488]/15 text-[#0f766e] dark:text-[#A5F3FC]">
                          {cItem.emoji} {locText(cItem.categoryLabel, language)}
                        </span>
                        <button
                          type="button"
                          onClick={() => { handleToggleCompareItem(cItem); window.setTimeout(() => { if (document.activeElement === document.body) compareHeadingRef.current?.focus({ preventScroll: true }); }, 0); }}
                          aria-label={isEn ? `Remove ${cTitle} from comparison` : `إزالة ${cTitle} من المقارنة`}
                          className="min-h-11 px-2 -my-2 inline-flex items-center text-[11px] font-extrabold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"
                        >
                          {isEn ? 'Remove ✕' : 'إزالة ✕'}
                        </button>
                      </div>
                      <h4 className="text-xs sm:text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
                        {cTitle}
                      </h4>

                      <div className="space-y-1.5 pt-1 text-[11px]">
                        <div className="flex items-center justify-between py-1 border-b border-[var(--color-border)]/60 dark:border-[#1E3646]">
                          <span className="font-bold text-[var(--color-muted)]">
                            {isEn ? 'Price:' : 'السعر:'}
                          </span>
                          <span className="font-black text-[#0d9488] dark:text-[#2DD4BF] tabular-nums">
                            {formatSafeCurrency(cPrice, currency, language)}
                          </span>
                        </div>
                        {!isDemoCatalog && safeRating(cItem.rating) !== null && (
                          <div className="flex items-center justify-between py-1 border-b border-[var(--color-border)]/60 dark:border-[#1E3646]">
                            <span className="font-bold text-[var(--color-muted)]">
                              {isEn ? 'Parent Rating:' : 'تقييم الوالدين:'}
                            </span>
                            <span className="font-extrabold text-amber-600 dark:text-amber-300 tabular-nums">
                              ⭐ {safeRating(cItem.rating)?.toLocaleString(isEn ? 'en-US' : 'ar-SA', { maximumFractionDigits: 1 })}{typeof cItem.reviewCount === 'number' && Number.isFinite(cItem.reviewCount) && cItem.reviewCount >= 1 ? ' (' + formatCount(Math.floor(cItem.reviewCount), language) + ')' : ''}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between py-1 border-b border-[var(--color-border)]/60 dark:border-[#1E3646]">
                          <span className="font-bold text-[var(--color-muted)]">
                            {isEn ? 'Location / Scope:' : 'النطاق والتوصيل:'}
                          </span>
                          <span className="min-w-0 break-words text-end font-extrabold text-[var(--color-text)]">
                            📍 {locText(cItem.city, language)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 py-1">
                          <span className="font-bold text-[var(--color-muted)]">
                            {isEn ? 'Fulfillment:' : 'التنفيذ والتوصيل:'}
                          </span>
                          <span className="min-w-0 break-words text-end font-extrabold text-emerald-700 dark:text-[#A5F3FC]">
                            🚚{' '}
                            {isDemoCatalog
                              ? (isEn ? 'Sample only — no real delivery' : 'توضيحي — مفيش توصيل فعلي')
                              : cItem.deliveryEstimateAr
                              ? isEn
                                ? cItem.deliveryEstimateEn
                                : cItem.deliveryEstimateAr
                              : isEn
                              ? (cItem.kind === 'service' ? 'Booking with provider' : 'Delivery details not provided')
                              : (cItem.kind === 'service' ? 'حجز حسب جدول مقدم الخدمة' : 'تفاصيل التوصيل غير محددة')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => cItem.kind === 'service' ? beginServiceBooking(cItem) : onAddToCart(cItem, cleanVariants(cItem)[0])}
                        className="flex-1 min-h-11 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#0d9488] hover:bg-[#0f766e] text-white transition-all cursor-pointer"
                      >
                        {cItem.kind === 'service' ? <>📅 {isEn ? 'Try booking' : 'جرّب الحجز'}</> : <>🛒 {isEn ? 'Add to Cart' : 'أضف للسلة'}</>}
                      </button>
                      <button
                        type="button"
                        onClick={() => onInspectCommercialItem(cItem)}
                        className="min-h-11 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] text-[var(--color-text)] cursor-pointer"
                      >
                        {isEn ? 'Details' : 'تفاصيل'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {fallbackFlowStep === 'catalog' && !selectedServiceForBooking && !confirmedServiceBooking && (
        <>
      {/* =====================================================================
          STORE CATALOG CONTENT:
          1) DEDICATED FULL-PAGE CATEGORY VIEW (Multi-Column Grid) when a category title/button is clicked
          2) CATEGORIZED HORIZONTAL ROWS (Swipeable Carousels per Category) by default
          ===================================================================== */}
      {!activeCategorySpec && filtered.length > 0 && (
        <div data-testid="store-view-mode-switch" className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-2.5">
          <div>
            <p className="text-xs font-black text-[var(--color-text)]">{isEn ? 'How would you like to browse?' : 'طريقة عرض المنتجات'}</p>
            <p className="mt-0.5 text-xs font-semibold text-[var(--color-muted)]">{isEn ? 'Switch between category discovery and a full catalog.' : 'اختار بين التصفح حسب الأقسام أو مشاهدة الكتالوج بالكامل.'}</p>
          </div>
          <div className="flex shrink-0 gap-1 rounded-xl bg-[var(--color-control-muted)] dark:bg-[#142430] p-1">
            <button type="button" onClick={() => setCatalogDisplayMode('categories')} aria-pressed={catalogDisplayMode === 'categories'} className={`min-h-11 rounded-lg px-3 text-[11px] font-extrabold ${catalogDisplayMode === 'categories' ? 'bg-teal-700 text-white shadow-sm' : 'text-[var(--color-muted)]'}`}>{isEn ? 'Categories' : 'الأقسام'}</button>
            <button type="button" onClick={() => setCatalogDisplayMode('grid')} aria-pressed={catalogDisplayMode === 'grid'} className={`min-h-11 rounded-lg px-3 text-[11px] font-extrabold ${catalogDisplayMode === 'grid' ? 'bg-teal-700 text-white shadow-sm' : 'text-[var(--color-muted)]'}`}>{isEn ? 'All items' : 'كل المنتجات'}</button>
          </div>
        </div>
      )}
      {filtered.length === 0 ? (
        activeCatalogSource.length === 0 ? (
          <div
            id="empty-store-catalog-state"
            data-testid="store-empty-catalog"
            className="relative isolate overflow-hidden rounded-[26px] border border-teal-100 dark:border-[#29404C] bg-gradient-to-br from-[#F0FDFA] via-white to-[#FFF7ED] dark:from-[#102A2B] dark:via-[#101D26] dark:to-[#211D1A] p-5 sm:p-7 shadow-sm"
          >
            <div aria-hidden="true" className="pointer-events-none absolute -top-16 -end-12 h-44 w-44 rounded-full bg-teal-300/20 blur-3xl" />
            <div className="relative max-w-2xl space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 dark:border-teal-800 bg-white/80 dark:bg-white/5 px-3 py-1 text-[11px] font-black text-teal-800 dark:text-teal-200">
                <span aria-hidden="true">✦</span> {isEn ? 'NEKBAAR MARKETPLACE' : 'متجر نكبر'}
              </span>
              <div className="flex items-start gap-3">
                <span className="w-12 h-12 rounded-2xl bg-white dark:bg-white/10 border border-teal-100 dark:border-teal-900 flex items-center justify-center text-2xl shrink-0">🛍️</span>
                <div className="space-y-1">
                  <h3 className="text-lg sm:text-xl font-black leading-tight text-slate-950 dark:text-white">
                    {isEn ? 'We are preparing a better family marketplace' : 'بنجهّز لك تجربة تسوّق أذكى لأسرتك'}
                  </h3>
                  <p className="text-xs sm:text-sm leading-6 font-medium text-slate-600 dark:text-slate-300">
                    {isEn
                      ? 'Products and services will appear here as they are reviewed and published. You can explore the store categories while the catalog is being prepared.'
                      : 'المنتجات والخدمات هتظهر هنا بعد مراجعتها ونشرها. تقدر تتعرّف على الأقسام وتختار اللي يهم أسرتك لحد ما يكتمل الكتالوج.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="rounded-full bg-white/85 dark:bg-white/5 border border-teal-100 dark:border-[#29404C] px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">📦 {isEn ? 'Family products' : 'منتجات الأسرة'}</span>
                <span className="rounded-full bg-white/85 dark:bg-white/5 border border-teal-100 dark:border-[#29404C] px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">📅 {isEn ? 'Bookings & services' : 'خدمات وحجوزات'}</span>
                <span className="rounded-full bg-white/85 dark:bg-white/5 border border-teal-100 dark:border-[#29404C] px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">📍 {displayCity}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetStoreFilters();
                  setActiveCategoryPageId(null);
                  setCatalogDisplayMode('categories');
                }}
                className="min-h-11 rounded-xl bg-teal-700 hover:bg-teal-800 px-4 py-2.5 text-xs font-black text-white shadow-sm transition-colors"
              >
                {isEn ? 'Explore store categories' : 'استكشف أقسام المتجر'}
              </button>
            </div>
          </div>
        ) : (
          <FriendlyEmptyState
            id="empty-store-filter-state"
            iconId="services"
            tone="amber"
            title={getEmptyStateCopy('search', language).title}
            subtitle={getEmptyStateCopy('search', language).subtitle}
            actionLabel={getEmptyStateCopy('search', language).actionLabel}
            onAction={() => {
              resetStoreFilters();
              setActiveCategoryPageId(null);
            }}
          />
        )
      ) : activeCategorySpec ? (
        /* -------------------------------------------------------------------
           DEDICATED FULL-PAGE CATEGORY VIEW (Multi-Column Grid Layout)
           ------------------------------------------------------------------- */
        <div
          id={`store-category-page-${activeCategorySpec.id}`}
          data-testid="store-category-fullpage-view"
          className="space-y-4 animate-page-enter"
        >
          {/* Full-Page Category Header Banner with Back Button & Unsplash Stock Thumbnail */}
          <div className="rounded-[22px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 soft-card-surface shadow-sm">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="relative w-16 h-16 rounded-2xl bg-[#142430] border border-[#1E3646] overflow-hidden flex items-center justify-center shrink-0 shadow-sm">
                <img
                  src={activeCategorySpec.imageUrl}
                  srcSet={responsiveSrcSet(activeCategorySpec.imageUrl)}
                  sizes="64px"
                  alt=""
                  aria-hidden="true"
                  width={64}
                  height={64}
                  loading="lazy"
                  decoding="async" referrerPolicy="no-referrer"
                  onError={(event) => { event.currentTarget.style.display = 'none'; }}
                  className="absolute inset-0 w-full h-full object-cover opacity-85"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(to top, rgba(11, 19, 26, 0.85) 0%, rgba(11, 19, 26, 0.25) 100%)',
                  }}
                />
                <span className="relative z-10 text-xl drop-shadow">{activeCategorySpec.emoji}</span>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#142430] text-[#A5F3FC] border border-[#1E3646]">
                    {isEn ? activeCategorySpec.badgeEn : activeCategorySpec.badgeAr}
                  </span>
                  <span className="text-[11px] font-bold text-[var(--color-muted)]">
                    📍 {displayCity}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-[var(--color-text)] mt-0.5">
                  {isEn ? activeCategorySpec.titleEn : activeCategorySpec.titleAr}
                </h2>
                <p className="text-xs font-semibold text-[var(--color-muted)]">
                  {isEn ? activeCategorySpec.subtitleEn : activeCategorySpec.subtitleAr}
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="back-to-store-categories-btn"
              onClick={() => setActiveCategoryPageId(null)}
              className={`min-h-11 px-4 py-2 rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] hover:border-[#FF8C61] text-[var(--color-text)] text-xs font-extrabold flex items-center gap-2 shrink-0 ${motionEnabled ? 'active:scale-95' : ''} transition-all motion-reduce:transition-none motion-reduce:active:scale-100`}
            >
              <span aria-hidden="true">{isEn ? '←' : '→'}</span>
              <span>{isEn ? 'Back to All Categories' : 'العودة لجميع أقسام المتجر'}</span>
            </button>
          </div>

          {/* Dedicated Category Multi-Column Grid */}
          <div
            data-testid="store-category-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
          >
            {filtered
              .filter((item) =>
                (activeCategorySpec.matchCategories as readonly string[]).includes(item.category)
              )
              .map((item) => renderCompactProductCard(item, 'grid'))}
          </div>
        </div>
      ) : catalogDisplayMode === 'grid' ? (
        <div data-testid="store-all-products-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 animate-page-enter">
          {filtered.map((item) => renderCompactProductCard(item, 'grid'))}
        </div>
      ) : (
        /* -------------------------------------------------------------------
           CATEGORIZED HORIZONTAL ROWS (Default Store Catalog View)
           Each row features a clickable Section Header/Button + Horizontal Carousel
           ------------------------------------------------------------------- */
        <div data-testid="store-categorized-rows" className="space-y-3.5">
          {STORE_CATEGORY_SECTIONS.map((sec) => {
            const rowItems = filtered.filter((item) =>
              (sec.matchCategories as readonly string[]).includes(item.category)
            );
            if (rowItems.length === 0) return null;

            return (
              <div
                key={sec.id}
                data-testid={`store-category-row-${sec.id}`}
                className="rounded-2xl sm:rounded-[22px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-3 sm:p-4 space-y-2.5 soft-card-surface shadow-sm"
              >
                {/* Clickable Category Row Header / Button with Unsplash Thumbnail & Gradient Overlay */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--color-border)]/60 dark:border-[#1E3646]">
                  <button
                    type="button"
                    data-testid={`store-category-header-btn-${sec.id}`}
                    onClick={() => openCategoryFullPage(sec.id)}
                    className="flex min-h-11 items-center gap-2.5 text-start group cursor-pointer min-w-0"
                  >
                    <span className="relative w-12 h-12 rounded-2xl bg-[var(--color-control-muted)] dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] overflow-hidden flex items-center justify-center text-base shrink-0 group-hover:border-[#FF8C61] shadow-2xs transition-all">
                      <img
                        src={sec.imageUrl}
                        srcSet={responsiveSrcSet(sec.imageUrl)}
                        sizes="48px"
                        alt=""
                        aria-hidden="true"
                        width={48}
                        height={48}
                        loading="lazy"
                        decoding="async" referrerPolicy="no-referrer"
                        onError={(event) => { event.currentTarget.style.display = 'none'; }}
                        className={`absolute inset-0 w-full h-full object-cover opacity-85 transition-transform duration-300 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${motionEnabled ? 'group-hover:scale-105' : ''}`}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(to top, rgba(11, 19, 26, 0.82) 0%, rgba(11, 19, 26, 0.22) 100%)',
                        }}
                      />
                      <span className="relative z-10 drop-shadow">{sec.emoji}</span>
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-xs sm:text-sm font-extrabold text-[var(--color-text)] group-hover:text-[#FF8C61] transition-colors truncate">
                          {isEn ? sec.titleEn : sec.titleAr}
                        </h3>
                        <span className="px-1.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#A5F3FC] border border-[var(--color-border)] dark:border-[#1E3646] tabular-nums shrink-0">
                          {rowItems.length}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[var(--color-muted)] line-clamp-1">
                        {isEn ? sec.subtitleEn : sec.subtitleAr}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid={`store-category-viewall-btn-${sec.id}`}
                    onClick={() => openCategoryFullPage(sec.id)}
                    className={`min-h-11 px-3 py-1 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] hover:bg-[#0d9488] hover:text-white hover:border-[#0d9488] text-[var(--color-text)] dark:text-[#A5F3FC] text-[11px] font-extrabold flex items-center gap-1 shrink-0 ${motionEnabled ? 'active:scale-95' : ''} transition-all motion-reduce:transition-none motion-reduce:active:scale-100`}
                  >
                    <span>{isEn ? 'View All' : 'عرض الكل'}</span>
                    <span>{isEn ? '→' : '←'}</span>
                  </button>
                </div>

                {/* Smooth Swipeable Horizontal Carousel for this Category */}
                <div
                  dir={isEn ? 'ltr' : 'rtl'}
                  data-testid={`store-horizontal-carousel-${sec.id}`}
                  className="horizontal-scroll-row pt-0.5"
                >
                  {rowItems.map((item) => renderCompactProductCard(item, 'carousel'))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Demo safety strip */}
      <div className="rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[var(--color-muted)]">
        <span>
          🛡️ {isEn ? 'Demo catalog & simulated order tracking' : 'كتالوج تجريبي ومحاكاة لتتبع الطلب'}
        </span>
        <span className="text-[var(--color-text)]">
          🧪 {isEn ? 'Safe one-tap simulation · No payment details' : 'محاكاة آمنة بضغطة واحدة · من غير بيانات دفع'}
        </span>
      </div>
        </>
      )}
    </section>
  );
};

