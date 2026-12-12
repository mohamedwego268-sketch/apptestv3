import React, { useEffect, useRef, useState } from 'react';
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
  locText,
} from '../domain/familySpaceCore';
import { ThreeDIcon } from './ThreeDVisuals';
import { NekbaarMarketplaceExperience } from './NekbaarMarketplaceExperience';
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

const formatLocalDateInput = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const CommercialEcosystemSection: React.FC<CommercialEcosystemSectionProps> = ({
  country,
  city = country === 'SA' ? 'الرياض' : 'القاهرة',
  currency,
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
}) => {
  const isEn = language === 'en';
  const displayCity = locText(city, language);
  const master = useMaster();
  // Preview must remain useful before the first merchant publishes real listings.
  // A successfully synced but empty remote catalog is not a reason to show a blank store.
  const hasPublishedRemoteListings = master.catalogSource === 'remote' && master.sequencedCatalog.length > 0;
  const isDemoCatalog = allowDemoData && !hasPublishedRemoteListings;
  const activeCatalogSource = hasPublishedRemoteListings
    ? master.sequencedCatalog
    : isDemoCatalog
      ? COMMERCIAL_CATALOG
      : [];
  const getItemGallery = (item: CommercialCatalogItem): string[] => {
    const sellerImages = (item.galleryImages || []).filter((url) => /^https:\/\//i.test(url)).slice(0, 8);
    if (sellerImages.length > 0) return sellerImages;
    if (!isDemoCatalog) return [];
    const pool = CATEGORY_UNSPLASH_POOLS[item.category] || [];
    if (pool.length === 0) return [getProductUnsplashImageUrl(item.category, item.id)];
    const start = Math.abs(item.id) % pool.length;
    return Array.from({ length: Math.min(3, pool.length) }, (_, index) => pool[(start + index) % pool.length]);
  };
  const catalogPriceValues = activeCatalogSource
    .map((item) => convertCatalogPrice(item.priceEGP, item.priceSAR, currency))
    .filter((price) => Number.isFinite(price) && price >= 0)
    .sort((a, b) => a - b);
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
  const [showLiveTracking, setShowLiveTracking] = useState(initialCategoryId === 'live_tracking');
  const [expandedProductMetaIds, setExpandedProductMetaIds] = useState<number[]>([]);
  // Live-cart feedback: which product+size line just grew, and a gentle tilt
  // for the compact product card photo. Keyed by size so lines stay separate.
  const [recentlyAddedCartKey, setRecentlyAddedCartKey] = useState<string | null>(null);
  const [cardPhotoTilt, setCardPhotoTilt] = useState<{ id: number; x: number; y: number } | null>(null);
  const previousCartQuantitiesRef = useRef<Map<string, number> | null>(null);
  const recentlyAddedTimerRef = useRef<number | null>(null);
  useEffect(() => {
    const quantities = new Map<string, number>();
    cart.forEach((ci) => {
      const key = `${ci.productId}-${ci.selectedVariant || 'default'}`;
      quantities.set(key, (quantities.get(key) || 0) + ci.quantity);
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

  // Product comparison state (up to 3 preview samples side-by-side)
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [showComparePanel, setShowComparePanel] = useState<boolean>(false);

  const comparedItems = activeCatalogSource.filter((item) => compareIds.includes(item.id));

  const handleToggleCompareItem = (item: CommercialCatalogItem) => {
    setCompareIds((prev) => {
      if (prev.includes(item.id)) {
        const next = prev.filter((id) => id !== item.id);
        onShowToast(
          isEn
            ? `Removed "${item.nameEn}" from comparison`
            : `تمت إزالة «${item.name}» من المقارنة`
        );
        return next;
      }
      if (prev.length >= 3) {
        const next = [...prev.slice(1), item.id];
        setShowComparePanel(true);
        onShowToast(
          isEn
            ? `Added "${item.nameEn}" to comparison (3/3)`
            : `تمت إضافة «${item.name}» للمقارنة (٣ منتجات)`
        );
        return next;
      }
      const next = [...prev, item.id];
      setShowComparePanel(true);
      onShowToast(
        isEn
          ? `Added "${item.nameEn}" to comparison (${next.length}/3)`
          : `تمت إضافة «${item.name}» لجدول المقارنة (${next.length}/3)`
      );
      return next;
    });
  };

  useEffect(() => {
    if (!isDemoCatalog) return;
    setMinRatingFilter(0);
    setSortBy((current) => current === 'rating' ? 'featured' : current);
  }, [isDemoCatalog]);

  useEffect(() => {
    if (!isAutoSimulatingDelivery) return;
    const timer = window.setInterval(() => {
      setTrackingStageIdx((prev) => ((prev + 1) % 4) as DeliveryStageIndex);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [isAutoSimulatingDelivery]);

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

  const STORE_CATEGORY_SECTIONS = [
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
  ] as const;

  const openCategoryFullPage = (secId: string) => {
    setActiveCategoryPageId(secId);
    setCategoryFilter('all');
    setStoreFlowStep('catalog');
    setShowCartPanel(false);
  };

  const beginServiceBooking = React.useCallback((item: CommercialCatalogItem) => {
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
      document.getElementById('service-booking-flow')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }, []);

  useEffect(() => {
    if (!pendingServiceBooking) return;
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
    const priceVal = convertCatalogPrice(item.priceEGP, item.priceSAR, currency);
    const origVal =
      item.originalPriceEGP && item.originalPriceSAR
        ? convertCatalogPrice(item.originalPriceEGP, item.originalPriceSAR, currency)
        : undefined;
    const displayTitle = isEn ? item.nameEn : item.name;
    const toneKey = CATEGORY_TONE_MAP[item.category] || 'amber';
    const tone = PASTEL_CARD_TONES[toneKey];
    const itemGallery = getItemGallery(item);
    const stockImageUrl = itemGallery[0] || item.imageUrl || getProductUnsplashImageUrl(item.category, item.id);
    const itemBgSpec = getCardBackgroundSpec(item.category, darkMode, stockImageUrl);
    // Exactly one badge per card (same honesty order as the marketplace
    // card): a paid promotion is never hidden, sample discount/offer/new
    // tags and ratings are not shown as real claims in the preview catalog.
    const compactDiscount = origVal && origVal > priceVal ? Math.round((1 - priceVal / origVal) * 100) : 0;
    const compactBadge = item.isSponsored
      ? (isDemoCatalog ? (isEn ? 'Example paid ad' : 'مثال إعلان ممول') : (isEn ? 'Paid promotion' : 'إعلان ممول'))
      : !isDemoCatalog && compactDiscount > 0
        ? `-${compactDiscount}%`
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
        } rounded-2xl sm:rounded-[22px] border ${tone.card} bg-[var(--color-surface)] dark:bg-[#101D26] dark:border-[#1E3646] p-2.5 sm:p-3 flex flex-col justify-between gap-2 soft-card-surface shadow-sm hover:shadow-lg hover:-translate-y-1 active:scale-[0.985] transition-all group`}
      >
        <div className="space-y-1.5">
          {/* Premium Visual Thumbnail with Real Unsplash Stock Image + Directional Gradient + Glassmorphic Title Container */}
          <div
            onClick={() => inspectStoreItem(item)}
            onPointerMove={(event) => {
              if (event.pointerType === 'touch' || prefersReducedMotion()) return;
              const rect = event.currentTarget.getBoundingClientRect();
              if (rect.width === 0 || rect.height === 0) return;
              const px = (event.clientX - rect.left) / rect.width - 0.5;
              const py = (event.clientY - rect.top) / rect.height - 0.5;
              setCardPhotoTilt({
                id: item.id,
                x: Math.max(-4, Math.min(4, -py * 8)),
                y: Math.max(-4, Math.min(4, px * 8)),
              });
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
            <img
              src={stockImageUrl}
              alt={displayTitle}
              loading="lazy"
              decoding="async"
              onError={(e) => {
                const target = e.currentTarget;
                if (target.src !== itemBgSpec.imagePath) {
                  target.src = itemBgSpec.imagePath;
                }
              }}
              style={cardPhotoTilt?.id === item.id ? { transform: `perspective(800px) rotateX(${cardPhotoTilt.x.toFixed(2)}deg) rotateY(${cardPhotoTilt.y.toFixed(2)}deg) scale(1.03)` } : undefined}
              className={`nekbaar-product-photo absolute inset-0 w-full h-full ${item.kind === 'product' ? 'object-contain p-3 bg-white' : 'object-cover'} pointer-events-none opacity-90 dark:opacity-85 group-hover:scale-105 motion-reduce:group-hover:scale-100 transition-transform duration-300 ease-out will-change-transform motion-reduce:transition-none`}
            />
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
              <span className="rounded-md bg-teal-500/10 text-teal-700 dark:text-[#2DD4BF] px-1.5 py-0.5">⏱ {item.serviceDurationMinutes ? `${item.serviceDurationMinutes} ${isEn ? 'min' : 'دقيقة'}` : (isEn ? 'Duration on request' : 'المدة حسب الاتفاق')}</span>
              {item.bookingRequired && <span className="rounded-md bg-amber-500/10 text-amber-800 dark:text-amber-300 px-1.5 py-0.5">📅 {isEn ? 'Booking required' : 'يتطلب حجزاً'}</span>}
              {item.providerName && <span className="min-w-0 break-words leading-4">{item.providerName}</span>}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1 px-0.5 text-[11px] font-bold text-[var(--color-muted)]">
              {item.partnerBrand && <span className="rounded-md bg-[var(--color-control-muted)] px-1.5 py-0.5 break-words leading-4 max-w-full">🏷 {item.partnerBrand}</span>}
              {(item.ageRange || item.ageStage) && <span className="rounded-md bg-amber-500/10 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 font-extrabold">👶 {isEn ? 'Age: ' : 'العمر: '}{item.ageRange || (item.ageStage === 'all' ? (isEn ? 'All ages' : 'كل الأعمار') : `${item.ageStage} ${isEn ? 'years' : 'سنوات'}`)}</span>}
              {item.variants && item.variants.length > 0 && <span className="rounded-md bg-teal-500/10 text-teal-800 dark:text-teal-200 px-1.5 py-0.5 font-extrabold break-words leading-4 max-w-full" title={isEn ? 'Quick add uses this size; change it from the product details' : 'الإضافة السريعة بالمقاس ده؛ غيّره من تفاصيل المنتج'}>📏 {isEn ? 'Size: ' : 'المقاس: '}{locText(item.variants[0], language)}{item.variants.length > 1 ? ` (+${item.variants.length - 1})` : ''}</span>}
              {itemGallery.length > 0 && <span className="rounded-md bg-teal-500/10 text-teal-700 dark:text-[#2DD4BF] px-1.5 py-0.5">▧ {itemGallery.length} {isEn ? 'photos' : 'صور'}</span>}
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
                {item.ageStage && (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-800 dark:text-amber-300 font-extrabold shrink-0">
                    👶 {item.ageStage === 'all' ? (isEn ? '0–8 yrs' : '٠–٨ سنوات') : `${item.ageStage} ${isEn ? 'yrs' : 'سنوات'}`}
                  </span>
                )}
                {!isDemoCatalog && item.deliveryEstimateAr && (
                  <span className="px-1.5 py-0.5 rounded-md bg-teal-500/10 text-teal-700 dark:text-[#2DD4BF] font-extrabold shrink-0">
                    🚚 {isEn ? item.deliveryEstimateEn : item.deliveryEstimateAr}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => inspectStoreItem(item)}
                className="min-h-11 inline-flex items-center px-2 text-[11px] font-extrabold text-[#0f766e] dark:text-[#A5F3FC] hover:underline shrink-0 ms-auto cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"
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
              {!isDemoCatalog && origVal && origVal > priceVal && (
                <span className="text-[11px] line-through text-[var(--color-muted)]">
                  {formatCurrency(origVal, currency, language)}
                </span>
              )}
              <strong className="text-sm font-black text-[var(--color-text)] break-words">
                {formatCurrency(priceVal, currency, language)}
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
              aria-label={isEn ? `Toggle details for ${displayTitle}` : `عرض تفاصيل ${displayTitle}`}
              className={`min-w-11 min-h-11 rounded-xl border text-[11px] font-extrabold flex items-center justify-center shadow-2xs active:scale-90 transition-all shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] ${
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
              className={`min-h-11 min-w-11 px-2.5 rounded-xl border text-[11px] font-extrabold flex items-center justify-center gap-1 shadow-2xs active:scale-90 transition-all shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] ${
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
              className="min-w-11 min-h-11 rounded-xl border border-orange-200/80 dark:border-[#1E3646] bg-orange-50/80 dark:bg-[#142430] text-[#c2410c] dark:text-[#FF8C61] hover:bg-[#c2410c] hover:text-white flex items-center justify-center shadow-2xs active:scale-90 transition-all shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"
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
              onClick={() => item.kind === 'service' ? beginServiceBooking(item) : onAddToCart(item, item.variants?.[0])}
              title={item.kind === 'service' ? (isEn ? 'Try booking' : 'جرّب الحجز') : recentlyAddedCartKey === `${item.id}-${item.variants?.[0] || 'default'}` ? (isEn ? 'Added to cart' : 'اتضافت للسلة') : (isEn ? 'Add to Cart' : 'أضف للسلة')}
              aria-label={item.kind === 'service' ? (isEn ? `Try booking ${displayTitle}` : `جرّب حجز ${displayTitle}`) : (isEn ? `Add ${displayTitle} to cart` : `أضف ${displayTitle} للسلة`)}
              aria-live="polite"
              className={`min-w-11 min-h-11 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white flex items-center justify-center shadow-2xs active:scale-90 motion-reduce:active:scale-100 transition-all motion-reduce:transition-none shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] ${item.kind !== 'service' && recentlyAddedCartKey === `${item.id}-${item.variants?.[0] || 'default'}` ? 'nekbaar-add-pop' : ''}`}
            >
              {item.kind === 'service' ? <span className="text-base" aria-hidden="true">📅</span> : recentlyAddedCartKey === `${item.id}-${item.variants?.[0] || 'default'}` ? <span className="text-base font-black" aria-hidden="true">✓</span> : (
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
    const demoProduct = activeCatalogSource.find((item) => item.kind === 'product');
    if (!demoProduct) {
      onShowToast(isEn ? 'No demo products are available right now.' : 'مفيش منتجات تجريبية متاحة دلوقتي.');
      return;
    }
    setSelectedServiceForBooking(null);
    setConfirmedServiceBooking(null);
    onAddToCart(demoProduct, demoProduct.variants?.[0]);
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

  const filtered = activeCatalogSource.filter((item) => {
    if (segment !== 'all' && item.kind !== segment) return false;
    if (collectionFilter !== 'all' && item.collectionTag !== collectionFilter) return false;
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    if (cityScopeFilter === 'local') {
      const matchesCountry = item.country === 'ALL' || item.country === country;
      const matchesCity = !item.city || item.city === city || item.city === 'ALL' || item.city === 'كل المدن' || item.city.includes(city);
      if (!matchesCountry || !matchesCity) return false;
    }
    const itemPrice = convertCatalogPrice(item.priceEGP, item.priceSAR, currency);
    if (priceRangeFilter === 'underLow' && itemPrice >= lowPriceThreshold) return false;
    if (priceRangeFilter === 'midRange' && (itemPrice < lowPriceThreshold || itemPrice > highPriceThreshold)) return false;
    if (priceRangeFilter === 'aboveHigh' && itemPrice <= highPriceThreshold) return false;
    if (!isDemoCatalog && minRatingFilter > 0 && Number(item.rating) < minRatingFilter) return false;
    if (availabilityFilter === 'express' && item.kind !== 'product') return false;
    if (availabilityFilter === 'local') {
      const matchesCountry = item.country === 'ALL' || item.country === country;
      const matchesCity = !item.city || item.city === city || item.city === 'ALL' || item.city === 'كل المدن' || item.city.includes(city);
      if (!matchesCountry || !matchesCity) return false;
    }
    if (availabilityFilter === 'offers' && item.kind !== 'offer' && item.collectionTag !== 'deal') return false;
    if (searchQuery.trim()) {
      const normalizeSearchText = (value: string) => value
        .toLocaleLowerCase()
        .replace(/[أإآ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/\s+/g, ' ')
        .trim();
      const q = normalizeSearchText(searchQuery);
      const searchableFields = [
        formatProductSequenceCode(item.id), item.name, item.nameEn, item.categoryLabel,
        item.description, item.descriptionEn || '', item.sellerName || '', item.providerName || '',
        item.partnerBrand || '', ...(item.variants || []), ...(item.specificationsAr || []),
        ...(item.specificationsEn || []),
      ];
      const match = searchableFields.some((field) => normalizeSearchText(field).includes(q));
      if (!match) return false;
    }
    return true;
  }).sort((a, b) => {
    const priceA = convertCatalogPrice(a.priceEGP, a.priceSAR, currency);
    const priceB = convertCatalogPrice(b.priceEGP, b.priceSAR, currency);
    if (sortBy === 'price-asc') return priceA - priceB;
    if (sortBy === 'price-desc') return priceB - priceA;
    if (sortBy === 'rating' && !isDemoCatalog) return Number(b.rating) - Number(a.rating);
    const featuredRank: Record<string, number> = { bestseller: 0, deal: 1, recommended: 2, new: 3 };
    return (featuredRank[a.collectionTag || ''] ?? 4) - (featuredRank[b.collectionTag || ''] ?? 4);
  });

  const effectiveCheckoutCart: CartItem[] = cart;

  const cartEnriched = effectiveCheckoutCart
    .map((ci) => {
      const product = activeCatalogSource.find((p) => p.id === ci.productId);
      if (!product) return null;
      const unitPrice = convertCatalogPrice(product.priceEGP, product.priceSAR, currency);
      return {
        ...ci,
        product,
        unitPrice,
        lineTotal: unitPrice * ci.quantity,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  const unavailableCartItems = effectiveCheckoutCart.filter(
    (cartItem) => !activeCatalogSource.some((catalogItem) => catalogItem.id === cartItem.productId)
  );

  const cartTotalCount = cartEnriched.reduce((acc, c) => acc + c.quantity, 0);
  // Simulation total = products only. No delivery or payment fee is added or collected.
  const cartTotalAmount = cartEnriched.reduce((acc, c) => acc + c.lineTotal, 0);
  const grandTotal = cartTotalAmount;

  const handleClearCartForEmptyState = () => {
    cart.forEach((ci) => onRemoveFromCart(ci.productId, ci.selectedVariant));
    onShowToast(
      isEn
        ? 'Cart cleared — ready when you are'
        : 'فضّينا السلة، جاهزة تبدأ من جديد'
    );
  };

  const activeStage = DELIVERY_TIMELINE_STAGES[trackingStageIdx] || DELIVERY_TIMELINE_STAGES[2];
  const latestOrder = confirmedOrderSnapshot || orders[0];

  const handleCompleteDemoOrder = () => {
    if (demoCheckoutProcessing) return;
    if (!allowDemoData) {
      onShowToast(isEn ? 'The demo checkout is not available right now. No payment was taken.' : 'إتمام التجربة مش متاح دلوقتي، ومفيش مبلغ اتخصم.');
      return;
    }
    if (unavailableCartItems.length > 0 || cartEnriched.length === 0) {
      onShowToast(isEn ? 'Something in your cart is no longer available. Remove it to continue.' : 'في حاجة في سلتك مبقتش متاحة. احذفها عشان تكمل.');
      return;
    }

    setDemoCheckoutProcessing(true);
    const newConfirmedSnapshot: DemoOrder = {
      id: `FS-${String(Date.now()).slice(-5)}`,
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
      shippingAddress,
      paymentMethodLabelAr: 'محاكاة آمنة بضغطة واحدة — من غير دفع حقيقي',
      paymentMethodLabelEn: 'Safe one-tap simulation — no real payment',
      status: 'confirmed_demo',
    };

    window.setTimeout(() => {
      setDemoCheckoutProcessing(false);
      setConfirmedOrderSnapshot(newConfirmedSnapshot);
      setShowOrders(false);
      onCompleteDemoCheckout(newConfirmedSnapshot);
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
        onSearchChange={setSearchQuery}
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
        onOpenCategory={openCategoryFullPage}
        onBackToAll={() => {
          setActiveCategoryPageId(null);
          setCategoryFilter('all');
          setSegment('all');
        }}
        onInspect={inspectStoreItem}
        onAddToCart={(item) => onAddToCart(item, item.variants?.[0])}
        onBookService={beginServiceBooking}
        onSaveWish={onAddProductToWishes}
        compareIds={compareIds}
        onToggleCompare={handleToggleCompareItem}
        comparedItems={comparedItems}
        showComparePanel={showComparePanel}
        onToggleComparePanel={() => setShowComparePanel((prev) => !prev)}
        getItemGallery={getItemGallery}
        isDemoCatalog={isDemoCatalog}
      />
    );
  }

  // The new catalog returns above; keep a widened token for legacy checkout-only markup below.
  const fallbackFlowStep: string = storeFlowStep;

  return (
    <section className="space-y-4" aria-label={isEn ? 'Family Store & Services' : 'المتجر والخدمات'}>
      {/* Marketplace storefront: discovery-first layout inspired by Noon and Talabat */}
      {fallbackFlowStep === 'catalog' && (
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
                className="min-w-0 flex-1 h-11 bg-transparent outline-none text-xs sm:text-sm font-bold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600" />
              {searchQuery.trim() && <button type="button" onClick={() => setSearchQuery('')} className="min-w-11 min-h-11 rounded-xl text-slate-600 hover:bg-slate-100 dark:hover:bg-white/10 font-black" aria-label={isEn ? 'Clear search' : 'مسح البحث'}>×</button>}
              <button type="button" onClick={() => { setShowCartPanel(true); setStoreFlowStep('checkout'); }} className="relative min-w-11 min-h-11 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white inline-flex items-center justify-center transition-colors" aria-label={isEn ? 'Open cart' : 'فتح السلة'}>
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

      {allowDemoData && fallbackFlowStep === 'catalog' && !activeCategorySpec && (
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

      {fallbackFlowStep === 'catalog' && !activeCategorySpec && (
        <div data-testid="storefront-category-shortcuts" className="space-y-2">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-black text-[var(--color-text)]">{isEn ? 'Shop by category' : 'تسوق حسب القسم'}</h3>
              <p className="text-xs sm:text-xs text-[var(--color-muted)] mt-0.5">{isEn ? 'Find what matters to your family faster' : 'وصل للي محتاجه بسرعة ومن غير لف كتير'}</p>
            </div>
            <button type="button" onClick={() => { setActiveCategoryPageId(null); setCategoryFilter('all'); setSegment('all'); }} className="min-h-11 px-2 text-[11px] font-extrabold text-teal-700 dark:text-teal-300">{isEn ? 'View all' : 'كل الأقسام'} ←</button>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-2 no-scrollbar snap-x" role="list" aria-label={isEn ? 'Shop categories' : 'أقسام التسوق'}>
            {STORE_CATEGORY_SECTIONS.map((sec) => {
              const count = filtered.filter((item) => (sec.matchCategories as readonly string[]).includes(item.category)).length;
              return (
                <button
                  key={sec.id}
                  type="button"
                  role="listitem"
                  data-testid={'storefront-category-' + sec.id}
                  onClick={() => openCategoryFullPage(sec.id)}
                  aria-label={isEn ? `Browse ${sec.badgeEn}` : `تصفح ${sec.badgeAr}`}
                  className="snap-start relative isolate overflow-hidden shrink-0 w-[156px] sm:w-[184px] h-[132px] rounded-2xl border border-slate-200/80 dark:border-[#29404C] bg-[#142430] text-start shadow-sm hover:-translate-y-0.5 hover:shadow-lg hover:border-teal-400 active:scale-[0.985] transition-all"
                >
                  <img
                    src={sec.imageUrl}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover opacity-90 transition-transform duration-500 hover:scale-105"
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
                const secCount = filtered.filter((item) =>
                  (sec.matchCategories as readonly string[]).includes(item.category)
                ).length;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    data-testid={`store-category-pill-${sec.id}`}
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
                    { id: 'underLow', labelAr: `أقل من ${formatCurrency(lowPriceThreshold, currency, language)}`, labelEn: `Under ${formatCurrency(lowPriceThreshold, currency, language)}` },
                    { id: 'midRange', labelAr: `${formatCurrency(lowPriceThreshold, currency, language)} إلى ${formatCurrency(highPriceThreshold, currency, language)}`, labelEn: `${formatCurrency(lowPriceThreshold, currency, language)} – ${formatCurrency(highPriceThreshold, currency, language)}` },
                    { id: 'aboveHigh', labelAr: `أكثر من ${formatCurrency(highPriceThreshold, currency, language)}`, labelEn: `Above ${formatCurrency(highPriceThreshold, currency, language)}` },
                  ] : []),
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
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
                  { val: 4.5, labelAr: '⭐ 4.5 فأعلى', labelEn: '⭐ 4.5+ & Up' },
                  { val: 4.8, labelAr: '⭐ 4.8 فأعلى', labelEn: '⭐ 4.8+ & Up' },
                  { val: 4.9, labelAr: '⭐ 4.9 فأعلى', labelEn: '⭐ 4.9+ & Up' },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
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
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 transition-all duration-300"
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
                    onClick={() => setTrackingStageIdx(stage.index)}
                    className={`rounded-xl border p-2.5 text-start transition-all cursor-pointer flex items-center gap-2 ${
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
                  📍 {locText(shippingAddress.streetDetails, language) || (isEn ? 'Family Home' : 'منزل الأسرة')}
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
        <section id="service-booking-flow" data-testid="service-booking-flow" className="rounded-[22px] border border-[var(--color-border)] dark:border-[#29404C] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 sm:p-5 space-y-4 shadow-sm">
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
                <div className="rounded-xl bg-white/80 dark:bg-white/5 p-3"><p className="text-xs text-[var(--color-muted)]">{isEn ? 'Appointment' : 'الموعد'}</p><p className="mt-1 font-black text-[var(--color-text)]" dir="ltr">{confirmedServiceBooking.date} · {confirmedServiceBooking.time}</p><p className="mt-0.5 text-xs text-[var(--color-muted)]">{isEn ? 'For' : 'المستفيد'}: {confirmedServiceBooking.beneficiary}</p><p className="mt-1 text-xs font-bold text-teal-800 dark:text-teal-200">{isEn ? 'Sample price:' : 'السعر التوضيحي:'} {formatCurrency(confirmedServiceBooking.price, confirmedServiceBooking.currency)}</p></div>
              </div>
              {confirmedServiceBooking.notes && <div className="rounded-xl bg-white/80 dark:bg-white/5 p-3"><p className="text-xs font-bold text-[var(--color-muted)]">{isEn ? 'Your notes' : 'ملاحظاتك'}</p><p className="mt-1 text-xs leading-5 text-[var(--color-text)]">{confirmedServiceBooking.notes}</p></div>}
              <p className="text-xs leading-5 text-emerald-900 dark:text-emerald-200">{isEn ? 'This is a local demo only. The request has not been sent to the service provider.' : 'هذه محاكاة محلية داخل وضع المراجعة فقط؛ لم يُرسل طلب الحجز إلى مقدم الخدمة.'}</p>
              <button type="button" onClick={() => { setConfirmedServiceBooking(null); setSelectedServiceForBooking(null); setStoreFlowStep('catalog'); }} className="min-h-11 rounded-xl bg-teal-700 px-4 text-xs font-black text-white">{isEn ? 'Back to store' : 'العودة للمتجر'}</button>
            </div>
          ) : selectedServiceForBooking ? (
            <form data-testid="service-booking-form" onSubmit={(event) => {
              event.preventDefault();
              const booking = {
                id: `NB-SV-${Date.now()}`,
                createdAt: new Date().toISOString(),
                serviceId: selectedServiceForBooking.id,
                serviceName: isEn ? selectedServiceForBooking.nameEn : selectedServiceForBooking.name,
                providerName: selectedServiceForBooking.providerName || selectedServiceForBooking.sellerName || (isEn ? 'Family Space Partner' : 'شريك نكبر'),
                date: serviceBookingDate,
                time: serviceBookingTime,
                beneficiary: serviceBookingBeneficiary.trim(),
                notes: serviceBookingNotes.trim(),
                price: convertCatalogPrice(selectedServiceForBooking.priceEGP, selectedServiceForBooking.priceSAR, currency),
                currency,
                status: 'requested_demo' as const,
              };
              onCompleteDemoServiceBooking(booking);
              setConfirmedServiceBooking(booking);
            }} className="space-y-3">
              <div className="rounded-xl bg-[var(--color-control-muted)] dark:bg-[#142430] p-3 flex items-center justify-between gap-3">
                <div className="min-w-0"><p className="text-xs font-black text-[var(--color-text)]">{isEn ? selectedServiceForBooking.nameEn : selectedServiceForBooking.name}</p><p className="mt-0.5 text-xs text-[var(--color-muted)]">{selectedServiceForBooking.providerName || selectedServiceForBooking.sellerName || (isEn ? 'Nekbaar partner' : 'شريك نكبر')}</p></div>
                <span className="shrink-0 text-sm font-black text-teal-700 dark:text-teal-200">{formatCurrency(convertCatalogPrice(selectedServiceForBooking.priceEGP, selectedServiceForBooking.priceSAR, currency), currency)}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1"><span className="block text-xs font-extrabold text-[var(--color-muted)]">{isEn ? 'Appointment date' : 'تاريخ الموعد'}</span><input required type="date" min={formatLocalDateInput(new Date())} value={serviceBookingDate} onChange={(event) => setServiceBookingDate(event.target.value)} className="w-full min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 text-xs font-bold text-[var(--color-text)]" /></label>
                <label className="space-y-1"><span className="block text-xs font-extrabold text-[var(--color-muted)]">{isEn ? 'Sample available time' : 'موعد متاح (تجريبي)'}</span><select value={serviceBookingTime} onChange={(event) => setServiceBookingTime(event.target.value)} className="w-full min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 text-xs font-bold text-[var(--color-text)]"><option value="10:00">10:00</option><option value="12:30">12:30</option><option value="16:00">16:00</option><option value="18:30">18:30</option></select></label>
                <label className="space-y-1 sm:col-span-2"><span className="block text-xs font-extrabold text-[var(--color-muted)]">{isEn ? 'Child / beneficiary name' : 'اسم الطفل أو المستفيد'}</span><input required maxLength={80} value={serviceBookingBeneficiary} onChange={(event) => setServiceBookingBeneficiary(event.target.value)} placeholder={isEn ? 'Enter beneficiary name' : 'اكتب اسم الطفل أو المستفيد'} className="w-full min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 text-xs font-bold text-[var(--color-text)]" /></label>
                <label className="space-y-1 sm:col-span-2"><span className="block text-xs font-extrabold text-[var(--color-muted)]">{isEn ? 'Notes (optional)' : 'ملاحظات (اختياري)'}</span><textarea maxLength={400} rows={2} value={serviceBookingNotes} onChange={(event) => setServiceBookingNotes(event.target.value)} placeholder={isEn ? 'Anything the provider should know?' : 'هل هناك تفاصيل تحب إضافتها؟'} className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 py-2 text-xs font-medium text-[var(--color-text)]" /></label>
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
        <div className="rounded-[24px] border border-amber-200 bg-amber-50/80 p-5 dark:border-amber-900/60 dark:bg-amber-950/20">
          <p className="text-xs font-black tracking-wide text-amber-800 dark:text-amber-300">{isEn ? 'CHECKOUT PREVIEW' : 'معاينة إتمام الطلب'}</p>
          <h3 className="mt-2 text-base font-black text-slate-900 dark:text-white">{isEn ? 'Live ordering is being prepared' : 'الطلب والدفع الفعلي قيد التجهيز'}</h3>
          <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{isEn ? 'This marketplace currently has no published products. No payment will be collected and no order will be confirmed.' : 'لا توجد منتجات منشورة حالياً في المتجر. لن يتم تحصيل أي مبلغ أو تأكيد طلب قبل تفعيل نظام الطلبات الفعلي.'}</p>
          <button type="button" onClick={() => { setShowCartPanel(false); setStoreFlowStep('catalog'); }} className="mt-4 min-h-11 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white">{isEn ? 'Continue browsing' : 'متابعة التصفح'}</button>
        </div>
      )}
      {allowDemoData && (showCartPanel || storeFlowStep === 'checkout' || storeFlowStep === 'confirmed') && (
        <div
          id="shopping-cart-panel"
          data-testid="store-checkout-flow-container"
          className="rounded-[22px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 sm:p-5 space-y-4 shadow-sm"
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
            @media (prefers-reduced-motion: reduce) {
              .nekbaar-add-pop, .nekbaar-cart-line-in, .nekbaar-celebrate-pop, .nekbaar-celebrate-dot { animation: none !important; }
              .nekbaar-celebrate-dot { display: none !important; }
              .nekbaar-product-photo { transform: none !important; transition: none !important; }
            }
          `}</style>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <div className="min-w-0 flex-1 basis-[160px]">
              <h3 className="text-base font-extrabold leading-6 text-[var(--color-text)] break-words">
                {storeFlowStep === 'confirmed' ? (isEn ? 'Demo done' : 'خلصت التجربة') : (isEn ? 'Your cart' : 'سلتك')}
              </h3>
              {storeFlowStep !== 'confirmed' && cart.length > 0 && (
                <p className="mt-0.5 text-xs text-[var(--color-muted)]">{isEn ? 'Review, then finish in one tap.' : 'راجعها، وخلّص بضغطة واحدة.'}</p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {storeFlowStep === 'checkout' && cart.length > 0 && (
                <button id="clear-cart-empty-btn" type="button" onClick={handleClearCartForEmptyState} className="min-h-11 rounded-xl px-2 text-xs font-bold text-[var(--color-muted)] hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">
                  {isEn ? 'Clear cart' : 'فضّي السلة'}
                </button>
              )}
              <button type="button" onClick={() => { setShowCartPanel(false); setStoreFlowStep('catalog'); }} aria-label={isEn ? 'Close Cart & Checkout' : 'إغلاق السلة وإتمام الطلب'} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-lg font-black leading-none text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">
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
              onClick={() => {
                const next = !showOrders;
                setShowOrders(next);
                if (next) window.setTimeout(() => document.querySelector('[data-testid="store-order-history"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
              }}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-1 text-start text-xs font-bold text-[var(--color-muted)] hover:text-[#0d9488] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"
            >
              <span>{isEn ? 'Your demo orders' : 'طلباتك التجريبية'}{orders.length > 0 ? ` (${orders.length})` : ''}</span>
              <span aria-hidden="true">{showOrders ? '▴' : '▾'}</span>
            </button>
          )}

          {storeFlowStep === 'confirmed' ? (
            <div id="store-order-confirmed-screen" data-testid="payment-successful-screen" className="relative space-y-4">
              {/* Small, honest celebration: the demo finished — nothing was paid or shipped. */}
              <span aria-hidden="true" className="pointer-events-none absolute -top-1 start-1 flex gap-3 text-xs text-[#0d9488]">
                <span className="nekbaar-celebrate-dot">✦</span>
                <span className="nekbaar-celebrate-dot text-[#F97316]" style={{ animationDelay: '120ms' }}>●</span>
                <span className="nekbaar-celebrate-dot" style={{ animationDelay: '240ms' }}>✦</span>
                <span className="nekbaar-celebrate-dot text-amber-500" style={{ animationDelay: '360ms' }}>●</span>
              </span>
              <div className="flex items-start gap-3">
                <span aria-hidden="true" className="nekbaar-celebrate-pop flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0d9488]/10 text-lg">✅</span>
                <div>
                  <h4 className="text-base font-extrabold text-[var(--color-text)]">{isEn ? 'Your demo order is saved' : 'طلبك التجريبي اتسجل'} <span className="text-xs font-bold text-[var(--color-muted)]" dir="ltr">#{latestOrder ? latestOrder.id : 'FS-9042'}</span></h4>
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
                      <span className="font-extrabold leading-5 text-[var(--color-text)] break-words">{item.name}</span>
                      <span className="text-[var(--color-muted)]"> × {item.quantity}</span>
                      {item.variant && <span className="ms-1.5 inline-flex rounded-full bg-teal-500/10 px-2 py-0.5 text-[11px] font-extrabold leading-4 text-teal-800 dark:text-teal-200">📏 {isEn ? 'Size: ' : 'المقاس: '}{locText(item.variant, language)}</span>}
                    </span>
                    <span className="shrink-0 font-extrabold tabular-nums text-[var(--color-text)]">{formatCurrency(item.unitPrice * item.quantity, currency, language)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm font-extrabold text-[var(--color-text)]">
                <span>{isEn ? 'Estimated product total' : 'إجمالي المنتجات التقديري'}</span>
                <span className="tabular-nums">{formatCurrency(latestOrder ? latestOrder.totalAmount : grandTotal, latestOrder ? latestOrder.currency : currency, language)}</span>
              </div>
              <PrimaryCtaButton variant="emerald" size="lg" aria-expanded={showOrders} aria-controls="store-order-history" className="w-full min-h-12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]" onClick={() => { if (showOrders) { setShowOrders(false); setShowCartPanel(false); setStoreFlowStep('catalog'); } else { setShowOrders(true); window.setTimeout(() => document.querySelector('[data-testid="store-order-history"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80); } }}>
                <span>{showOrders ? (isEn ? 'Keep shopping' : 'كمّل تسوق') : (isEn ? 'See your demo orders' : 'شوف طلباتك التجريبية')}</span>
              </PrimaryCtaButton>
              {!showOrders && (
                <button type="button" onClick={() => { setShowCartPanel(false); setStoreFlowStep('catalog'); }} className="min-h-11 w-full rounded-xl text-xs font-bold text-[var(--color-muted)] hover:text-[#0d9488] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">
                  {isEn ? 'Keep shopping' : 'كمّل تسوق'}
                </button>
              )}
            </div>
          ) : cart.length === 0 ? (
            <div className="space-y-3">
              <FriendlyEmptyState
                id="empty-cart-state"
                iconId="cart"
                tone="amber"
                title={isEn ? 'Your cart is empty for now' : 'سلتك فاضية لسه'}
                subtitle={isEn ? 'Pick something nice for your family and add it here.' : 'اختار حاجة حلوة لأسرتك وضيفها هنا.'}
                actionLabel={isEn ? 'See the store' : 'شوف المتجر'}
                onAction={() => {
                  setShowCartPanel(false);
                  setStoreFlowStep('catalog');
                }}
              />
            </div>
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

                  {unavailableCartItems.length > 0 && (
                    <div role="alert" className="rounded-xl border border-rose-300/80 bg-rose-50 dark:bg-[#2A1720] dark:border-rose-900/60 p-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-rose-800 dark:text-rose-200">{isEn ? 'Something in your cart is no longer available.' : 'في حاجة في سلتك مبقتش متاحة دلوقتي.'}</p>
                      <button type="button" onClick={() => unavailableCartItems.forEach((item) => onRemoveFromCart(item.productId, item.selectedVariant))} className="min-h-11 px-3 rounded-lg bg-rose-700 text-white text-[11px] font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">{isEn ? 'Remove unavailable' : 'احذف غير المتاح'}</button>
                    </div>
                  )}
                  <div className="space-y-2">
                    {cartEnriched.map((ci) => (
                      <div
                        key={`${ci.productId}-${ci.selectedVariant || 'default'}`}
                        data-cart-line-key={`${ci.productId}-${ci.selectedVariant || 'default'}`}
                        className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-[var(--color-border)]/70 py-3 first:border-t-0 ${recentlyAddedCartKey === `${ci.productId}-${ci.selectedVariant || 'default'}` ? 'nekbaar-cart-line-in rounded-xl bg-teal-500/[0.07] px-2 ring-1 ring-teal-500/25' : ''}`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1 basis-[190px]">
                          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-control-muted)] text-lg">
                            {ci.product.emoji}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold leading-5 text-[var(--color-text)] break-words">
                              {isEn ? ci.product.nameEn : ci.product.name}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {ci.selectedVariant && <span className="inline-flex rounded-full bg-teal-500/10 px-2 py-0.5 text-[11px] font-extrabold leading-4 text-teal-800 dark:text-teal-200 break-words">📏 {isEn ? 'Size / option: ' : 'المقاس / الاختيار: '}{locText(ci.selectedVariant, language)}</span>}
                              {(ci.product.ageRange || ci.product.ageStage) && <span className="inline-flex rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-extrabold leading-4 text-amber-800 dark:text-amber-300">👶 {isEn ? 'Age: ' : 'العمر: '}{ci.product.ageRange || (ci.product.ageStage === 'all' ? (isEn ? 'All ages' : 'كل الأعمار') : `${ci.product.ageStage} ${isEn ? 'years' : 'سنوات'}`)}</span>}
                              {recentlyAddedCartKey === `${ci.productId}-${ci.selectedVariant || 'default'}` && <span aria-live="polite" className="inline-flex rounded-full bg-[#0f766e] px-2 py-0.5 text-[11px] font-extrabold leading-4 text-white">{isEn ? 'Just added ✓' : 'لسه مضاف ✓'}</span>}
                            </div>
                            <div className="text-[11px] font-bold leading-4 tabular-nums text-[var(--color-muted)] break-words">{formatCurrency(ci.unitPrice, currency, language)} × {ci.quantity} = <span className="text-[var(--color-text)]">{formatCurrency(ci.lineTotal, currency, language)}</span></div>
                          </div>
                        </div>

                        {cart.length > 0 && (
                          <div className="flex shrink-0 items-center gap-1 ms-auto">
                            <button
                              type="button"
                              aria-label={isEn ? `Decrease quantity of ${ci.product.nameEn}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''}` : `إنقاص كمية ${ci.product.name}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''}`}
                              onClick={() => onUpdateCartQuantity(ci.productId, -1, ci.selectedVariant)}
                              className="w-11 h-11 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-base font-extrabold text-[var(--color-text)] transition active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"
                            >
                              −
                            </button>
                            <span aria-live="polite" aria-label={isEn ? `Quantity ${ci.quantity}` : `الكمية ${ci.quantity}`} className="min-w-8 text-center px-1.5 text-sm font-extrabold tabular-nums text-[var(--color-text)]">
                              {ci.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={isEn ? `Increase quantity of ${ci.product.nameEn}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''}` : `زيادة كمية ${ci.product.name}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''}`}
                              onClick={() => onUpdateCartQuantity(ci.productId, 1, ci.selectedVariant)}
                              className="w-11 h-11 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-base font-extrabold text-[var(--color-text)] transition active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"
                            >
                              +
                            </button>
                            <button
                              type="button"
                              aria-label={isEn ? `Remove ${ci.product.nameEn}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''} from cart` : `احذف ${ci.product.name}${ci.selectedVariant ? ` (${ci.selectedVariant})` : ''} من السلة`}
                              title={isEn ? 'Remove from cart' : 'احذف من السلة'}
                              onClick={() => onRemoveFromCart(ci.productId, ci.selectedVariant)}
                              className="w-11 h-11 rounded-xl text-sm text-[var(--color-muted)] hover:text-rose-700 transition active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"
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
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm font-extrabold text-[var(--color-text)]">
                    <span>{isEn ? 'Estimated product total' : 'إجمالي المنتجات التقديري'}</span>
                    <span className="tabular-nums text-base">
                      {formatCurrency(grandTotal, currency, language)}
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
              <h3 className="text-sm font-black text-[var(--color-text)]">{isEn ? 'Your service booking requests' : 'طلبات حجز الخدمات'}</h3>
              <p className="mt-1 text-xs text-[var(--color-muted)]">{isEn ? 'Saved in this family preview workspace · demo only' : 'محفوظة في مساحة الأسرة التجريبية · ليست حجوزات فعلية'}</p>
            </div>
            <span className="text-[11px] font-bold text-[var(--color-muted)]">{serviceBookings.length}</span>
          </div>
          <div className="space-y-2">
            {serviceBookings.slice(0, 3).map((booking) => (
              <div key={booking.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[var(--color-border)]/70 py-2.5 first:border-t-0">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-[var(--color-text)]">{booking.serviceName}</p>
                  <p className="mt-0.5 text-xs text-[var(--color-muted)]">{booking.providerName} · {booking.beneficiary}</p>
                  <p className="mt-1 text-xs font-bold text-teal-800 dark:text-teal-200" dir="ltr">{booking.date} · {booking.time} · {booking.id}</p>
                </div>
                <p className="text-xs font-black text-[var(--color-text)] shrink-0">{formatCurrency(booking.price, booking.currency)}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {allowDemoData && showOrders && (
        <section id="store-order-history" data-testid="store-order-history" className="rounded-[22px] border border-[var(--color-border)] dark:border-[#35404B] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[var(--color-text)]">{isEn ? 'Your demo orders' : 'طلباتك التجريبية'}</h3>
              <p className="mt-1 text-xs text-[var(--color-muted)]">{isEn ? 'Saved here for the demo only · no payment, no delivery' : 'محفوظة هنا للتجربة بس · مفيش دفع ولا توصيل حقيقي'}</p>
            </div>
            <span className="text-[11px] font-bold text-[var(--color-muted)]">{orders.length}</span>
          </div>
          {orders.length === 0 ? (
            <p className="border-t border-[var(--color-border)]/70 py-3 text-xs font-semibold leading-5 text-[var(--color-muted)]">
              {isEn ? 'No demo orders yet. Finish a demo checkout from your cart and it will appear here — no payment, no delivery.' : 'لسه مفيش طلبات تجريبية. كمّل إتمام تجربة من سلتك وهيظهر هنا — من غير دفع ولا توصيل حقيقي.'}
            </p>
          ) : (
          <div className="space-y-2">
            {orders.map((order) => (
              <div key={order.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[var(--color-border)]/70 py-2.5 first:border-t-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-black text-[var(--color-text)]" dir="ltr">#{order.id}</p>
                  </div>
                  <p className="mt-0.5 break-words text-xs leading-5 text-[var(--color-muted)]">{order.items.map((item) => `${item.name}${item.variant ? ` (${item.variant})` : ''} × ${item.quantity}`).join(' · ')} · {Number.isNaN(new Date(order.createdAt).getTime()) ? order.createdAt : new Date(order.createdAt).toLocaleDateString(isEn ? 'en-US' : 'ar-SA')}</p>
                </div>
                <div className="text-end shrink-0">
                  <p className="text-xs font-black text-[var(--color-text)]">{formatCurrency(order.totalAmount, order.currency)}</p>
                </div>
              </div>
            ))}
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
                <h3 className="text-xs sm:text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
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
                  setCompareIds(activeCatalogSource.slice(0, 3).map((item) => item.id))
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
                  onClick={() => setCompareIds([])}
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
                const cPrice = convertCatalogPrice(cItem.priceEGP, cItem.priceSAR, currency);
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
                          onClick={() => handleToggleCompareItem(cItem)}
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
                            {formatCurrency(cPrice, currency, language)}
                          </span>
                        </div>
                        {!isDemoCatalog && Number(cItem.rating) > 0 && (
                          <div className="flex items-center justify-between py-1 border-b border-[var(--color-border)]/60 dark:border-[#1E3646]">
                            <span className="font-bold text-[var(--color-muted)]">
                              {isEn ? 'Parent Rating:' : 'تقييم الوالدين:'}
                            </span>
                            <span className="font-extrabold text-amber-600 dark:text-amber-300 tabular-nums">
                              ⭐ {cItem.rating}{typeof cItem.reviewCount === 'number' && cItem.reviewCount > 0 ? ' (' + cItem.reviewCount + ')' : ''}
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
                        onClick={() => cItem.kind === 'service' ? beginServiceBooking(cItem) : onAddToCart(cItem, cItem.variants?.[0])}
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
                  alt={isEn ? activeCategorySpec.titleEn : activeCategorySpec.titleAr}
                  loading="lazy"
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
              className="min-h-11 px-4 py-2 rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] hover:border-[#FF8C61] text-[var(--color-text)] text-xs font-extrabold flex items-center gap-2 shrink-0 active:scale-95 transition-all"
            >
              <span>{isEn ? '←' : '→'}</span>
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
                    className="flex items-center gap-2.5 text-start group cursor-pointer min-w-0"
                  >
                    <span className="relative w-12 h-12 rounded-2xl bg-[var(--color-control-muted)] dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] overflow-hidden flex items-center justify-center text-base shrink-0 group-hover:border-[#FF8C61] shadow-2xs transition-all">
                      <img
                        src={sec.imageUrl}
                        alt={isEn ? sec.titleEn : sec.titleAr}
                        loading="lazy"
                        className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:scale-110 transition-transform duration-300"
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
                    className="min-h-11 px-3 py-1 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] hover:bg-[#0d9488] hover:text-white hover:border-[#0d9488] text-[var(--color-text)] dark:text-[#A5F3FC] text-[11px] font-extrabold flex items-center gap-1 shrink-0 active:scale-95 transition-all"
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

