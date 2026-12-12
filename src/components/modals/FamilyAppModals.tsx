import React, { useEffect, useRef, useState } from 'react';
import {
  FamilySpaceState,
  ChildProfile,
  RoutineTask,
  CalendarEvent,
  WishItem,
  FamilyMember,
  MediaContentItem,
  CommercialCatalogItem,
  convertCatalogPrice,
  formatCurrency,
  getCountryMetadata,
  getDefaultCityForCountry,
  getSuggestedCurrencyForCountry,
  locText,
  CHILD_COLOR_PALETTE_ORDER,
  CHILD_VISUAL_IDENTITY_THEMES,
  resolveChildColorTheme,
} from '../../domain/familySpaceCore';
import { AVATAR_ACCESSORY_THEMES } from '../../domain/assetManifest3D';
import { getProductUnsplashImageUrl } from '../../domain/cardBackgrounds';
import { SoftFilledIcon, UnifiedBadge } from '../DesignSystem';
import { PageId } from '../../context/FamilyAppContext';
import { ThreeDIcon, ThreeDIconId } from '../ThreeDVisuals';
import {
  NekbaarAgentAvatar,
  NekbaarAgentMoment,
  useNekbaarAgentProfile,
} from '../NekbaarAgentAvatar';
import { AiModelId } from '../AiAssistantSection';
import { safeHttpsUrl } from '../../services/safeHttpsUrl';
import { getNeedByKey, isNeedRelevantAtAge } from '../../domain/storeNeeds';

// Completed months from a real YYYY-MM-DD birth date; anything else (or a
// future date) is unknown age, never a guessed stage.
const ageMonthsFromBirth = (birth: string, todayISO: string): number | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((birth || '').trim());
  const today = /^(\d{4})-(\d{2})-(\d{2})$/.exec((todayISO || '').trim());
  if (!match || !today) return null;
  const [by, bm, bd] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const [ty, tm, td] = [Number(today[1]), Number(today[2]), Number(today[3])];
  const birthDate = new Date(Date.UTC(by, bm - 1, bd));
  if (birthDate.getUTCFullYear() !== by || birthDate.getUTCMonth() !== bm - 1 || birthDate.getUTCDate() !== bd) return null;
  let months = (ty - by) * 12 + (tm - bm);
  if (td < bd) months -= 1;
  return months >= 0 && months <= 18 * 12 ? months : null;
};

// Short, honest product title: only the listing's own words, trimmed at a
// word boundary — no added benefit, rating, discount or urgency claim.
const shortHonestTitle = (value: string, maxLength = 64): string => {
  const clean = (value || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  const cut = clean.slice(0, maxLength + 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace >= 30 ? cut.slice(0, lastSpace) : clean.slice(0, maxLength)).trim()}…`;
};

export interface FamilyAppModalsProps {
  state: FamilySpaceState;
  todayISO: string;
  todayFormattedCombined: string;
  cartItemCount: number;
  // 1. Child Modal
  childModalOpen: boolean;
  editingChild: ChildProfile | null;
  childPhotoDraft: string | undefined;
  childUse3DAvatarDraft: boolean;
  onCloseChildModal: () => void;
  onSaveChild: (e: React.FormEvent<HTMLFormElement>) => void;
  onChildPhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onToggleChildUse3DAvatar: (use3D: boolean) => void;
  // 2. Delete Child Confirm Modal
  childToDelete: ChildProfile | null | undefined;
  childDeleteSummary: {
    relatedTasks: number;
    relatedEvents: number;
    relatedWishes: number;
    total: number;
  } | null;
  onCancelDeleteChild: () => void;
  onConfirmDeleteChild: () => void;
  // 3. Routine Task Modal
  taskModalOpen: boolean;
  editingTask: RoutineTask | null;
  onCloseTaskModal: () => void;
  onSaveTask: (e: React.FormEvent<HTMLFormElement>) => void;
  // 4. Calendar Event Modal
  eventModalOpen: boolean;
  editingEvent: CalendarEvent | null;
  onCloseEventModal: () => void;
  onSaveEvent: (e: React.FormEvent<HTMLFormElement>) => void;
  // 5. Wish Modal
  wishModalOpen: boolean;
  editingWish: WishItem | null;
  onCloseWishModal: () => void;
  onSaveWish: (e: React.FormEvent<HTMLFormElement>) => void;
  // 6. Family Member Modal
  personModalOpen: boolean;
  onClosePersonModal: () => void;
  onSavePerson: (e: React.FormEvent<HTMLFormElement>) => void;
  // 7. Granular Permissions Modal
  permModalMember: FamilyMember | null;
  onClosePermModal: () => void;
  onSaveMemberPermissions: (e: React.FormEvent<HTMLFormElement>) => void;
  // 8. Master Control Slide Bar & Quick Controls Drawer
  roleModalOpen: boolean;
  onCloseRoleModal: () => void;
  onOpenOnboardingFromDrawer: () => void;
  onOpenCartFromDrawer: () => void;
  onOpenWishesFromDrawer?: () => void;
  onToggleLanguageFromDrawer?: () => void;
  onNavigateFromDrawer?: (page: PageId) => void;
  onOpenStoreCategoryFromDrawer?: (categoryId: string) => void;
  onSelectAiSubActionFromDrawer?: (action: { modelId?: AiModelId; openHistory?: boolean }) => void;
  onReplaySplashFromDrawer?: () => void;
  activePage?: PageId;
  onEnableHighContrast: () => void;
  onToggleDarkMode: () => void;
  bedtimeMode?: boolean;
  onToggleBedtimeMode?: () => void;
  // 9. Media Reader Modal
  activeMediaModal: MediaContentItem | null;
  onCloseMediaModal: () => void;
  // 10. Commercial Item Detail Modal
  activeCommercialModal: CommercialCatalogItem | null;
  selectedModalVariant: string;
  onSelectModalVariant: (variant: string) => void;
  onCloseCommercialModal: () => void;
  onAddToCart: (item: CommercialCatalogItem, variant?: string) => void;
  onBookService: (item: CommercialCatalogItem) => void;
  onQuickAddWish: (name: string, priceEGP: number, priceSAR: number, emoji: string) => void;
  // 11. Confirm Reset Modal
  confirmResetModal: boolean;
  onCloseConfirmResetModal: () => void;
  onResetAllData: () => void;
}

export const FamilyAppModals: React.FC<FamilyAppModalsProps> = ({
  state,
  todayISO,
  todayFormattedCombined,
  cartItemCount,
  childModalOpen,
  editingChild,
  childPhotoDraft,
  childUse3DAvatarDraft,
  onCloseChildModal,
  onSaveChild,
  onChildPhotoUpload,
  onToggleChildUse3DAvatar,
  childToDelete,
  childDeleteSummary,
  onCancelDeleteChild,
  onConfirmDeleteChild,
  taskModalOpen,
  editingTask,
  onCloseTaskModal,
  onSaveTask,
  eventModalOpen,
  editingEvent,
  onCloseEventModal,
  onSaveEvent,
  wishModalOpen,
  editingWish,
  onCloseWishModal,
  onSaveWish,
  personModalOpen,
  onClosePersonModal,
  onSavePerson,
  permModalMember,
  onClosePermModal,
  onSaveMemberPermissions,
  roleModalOpen,
  onCloseRoleModal,
  onOpenOnboardingFromDrawer,
  onOpenCartFromDrawer,
  onOpenWishesFromDrawer,
  onToggleLanguageFromDrawer,
  onNavigateFromDrawer,
  onOpenStoreCategoryFromDrawer,
  onSelectAiSubActionFromDrawer,
  onReplaySplashFromDrawer,
  activePage = 'home',
  onEnableHighContrast,
  onToggleDarkMode,
  bedtimeMode = false,
  onToggleBedtimeMode,
  activeMediaModal,
  onCloseMediaModal,
  activeCommercialModal,
  selectedModalVariant,
  onSelectModalVariant,
  onCloseCommercialModal,
  onAddToCart,
  onBookService,
  onQuickAddWish,
  confirmResetModal,
  onCloseConfirmResetModal,
  onResetAllData,
}) => {
  const lang = state.language;
  const isEn = lang === 'en';
  // الشخصية من سياق سارة المشترك (App بيغلّفنا بيه وبيمرر ملف صاحب
  // الحساب: الأم مرجانية، والأب/المحايد تيل) — نفس مصدر السلة والمساعد.
  // motionEnabled من نفس السياق عشان إيقاف الحركة يسري على الميلان والاحتفال هنا.
  const agentContext = useNekbaarAgentProfile();
  const agentProfile = agentContext.profile;
  const motionEnabled = agentContext.motionEnabled;
  const [expandedAccordionId, setExpandedAccordionId] = useState<string>('home');
  const [quickControlsAccordionOpen, setQuickControlsAccordionOpen] = useState<boolean>(false);
  const [navigationSearch, setNavigationSearch] = useState<string>('');
  const [activeCommercialPhotoIndex, setActiveCommercialPhotoIndex] = useState(0);
  // Product-only micro-interactions: a gentle pointer tilt on the photo and a
  // brief "added" confirmation before the cart opens. Both stay still when the
  // user prefers reduced motion.
  const [productPhotoTilt, setProductPhotoTilt] = useState<{ x: number; y: number } | null>(null);
  const [productJustAdded, setProductJustAdded] = useState(false);
  // Safe share card: approval is asked fresh for every product/opening and
  // is never remembered; copying is the only action, nothing auto-posts.
  const [productShareOpen, setProductShareOpen] = useState(false);
  const [parentApprovedShare, setParentApprovedShare] = useState(false);
  const [shareFeedback, setShareFeedback] = useState('');
  const [sizeConfirmedKey, setSizeConfirmedKey] = useState('');
  const productAddedTimerRef = useRef<number | null>(null);
  const tiltFrameRef = useRef<number | null>(null);
  const drawerSearchRef = useRef<HTMLInputElement | null>(null);
  // حارس حفظ مزدوج: دوسة تانية سريعة (أو Enter ورا دوسة) ما تعملش نسختين.
  // النافذة لو فضلت مفتوحة لتصحيح خطأ، إعادة المحاولة بعد لحظة قصيرة شغالة.
  const actionGuardRef = useRef<Record<string, number>>({});
  const onceBriefly = (key: string, ms = 700) => {
    const now = Date.now();
    if (now - (actionGuardRef.current[key] || 0) < ms) return false;
    actionGuardRef.current[key] = now;
    return true;
  };
  const guardedSubmit = (key: string, handler: (e: React.FormEvent<HTMLFormElement>) => void) =>
    (e: React.FormEvent<HTMLFormElement>) => { if (onceBriefly(key)) handler(e); else e.preventDefault(); };
  useEffect(() => {
    // لو النافذة اتقفلت أو المنتج اتغيّر قبل ما المؤقّت يخلص، ما نفتحش
    // السلة فجأة ولا نكرر الاحتفال — اختيار الإغلاق يفضل هو الأخير.
    if (productAddedTimerRef.current !== null) {
      window.clearTimeout(productAddedTimerRef.current);
      productAddedTimerRef.current = null;
    }
    setActiveCommercialPhotoIndex(0);
    setProductPhotoTilt(null);
    setProductJustAdded(false);
    setProductShareOpen(false);
    setParentApprovedShare(false);
    setShareFeedback('');
  }, [activeCommercialModal?.id]);
  useEffect(() => () => {
    if (productAddedTimerRef.current !== null) window.clearTimeout(productAddedTimerRef.current);
    if (tiltFrameRef.current !== null) window.cancelAnimationFrame(tiltFrameRef.current);
  }, []);
  // نافذة خارجية بعد نافذتنا في ترتيب الصفحة = فوقنا (سبلاش/مخطط مثلًا)،
  // أما درج أدوات تحتنا فمش بيمنع نافذتنا. التركيز لوحده مش دليل كفاية:
  // ممكن يبقى على body والنافذة اللي فوق لسه مفتوحة.
  const externalModalAboveFamily = () => {
    const familyDialog = document.querySelector('[data-family-app-modal]:not([aria-hidden="true"])');
    return Array.from(document.querySelectorAll<HTMLElement>('[aria-modal="true"]:not([data-family-app-modal])'))
      .some((external) => external.getAttribute('aria-hidden') !== 'true'
        && (!familyDialog || Boolean(familyDialog.compareDocumentPosition(external) & Node.DOCUMENT_POSITION_FOLLOWING)));
  };
  const focusableNow = (el: HTMLElement | null | undefined): el is HTMLElement => Boolean(
    el?.isConnected
    && !el.closest('[inert], [aria-hidden="true"]')
    && !(el as HTMLButtonElement).disabled
    && el.getBoundingClientRect().width > 0
    && el.getBoundingClientRect().height > 0,
  );
  // Escape يقفل أعلى نافذة مفتوحة بس، بنفس ترتيب ظهورها فوق بعض.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      if (externalModalAboveFamily()) return;
      if (confirmResetModal) onCloseConfirmResetModal();
      else if (activeCommercialModal) onCloseCommercialModal();
      else if (activeMediaModal) onCloseMediaModal();
      else if (roleModalOpen) onCloseRoleModal();
      else if (permModalMember) onClosePermModal();
      else if (personModalOpen) onClosePersonModal();
      else if (wishModalOpen) onCloseWishModal();
      else if (eventModalOpen) onCloseEventModal();
      else if (taskModalOpen) onCloseTaskModal();
      else if (childToDelete) onCancelDeleteChild();
      else if (childModalOpen) onCloseChildModal();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmResetModal, activeCommercialModal, activeMediaModal, roleModalOpen, permModalMember, personModalOpen, wishModalOpen, eventModalOpen, taskModalOpen, childToDelete, childModalOpen, onCloseConfirmResetModal, onCloseCommercialModal, onCloseMediaModal, onCloseRoleModal, onClosePermModal, onClosePersonModal, onCloseWishModal, onCloseEventModal, onCloseTaskModal, onCancelDeleteChild, onCloseChildModal]);

  // حبس تركيز هادي: أعلى نافذة مفتوحة بس هي اللي تستقبل Tab، والتركيز
  // يبدأ على النافذة نفسها (مش زرار حذف) ويرجع لمكانه لما الكل يقفل.
  const topModalKey = confirmResetModal
    ? 'reset'
    : activeCommercialModal
      ? 'commercial'
      : activeMediaModal
        ? 'media'
        : roleModalOpen
          ? 'role'
          : permModalMember
            ? 'perm'
            : personModalOpen
              ? 'person'
              : wishModalOpen
                ? 'wish'
                : eventModalOpen
                  ? 'event'
                  : taskModalOpen
                    ? 'task'
                    : childToDelete
                      ? 'delete-child'
                      : childModalOpen
                        ? 'child'
                        : null;
  const topModalKeyRef = useRef<string | null>(null);
  const modalTriggerRef = useRef<HTMLElement | null>(null);
  const lastFocusByModalRef = useRef<Partial<Record<string, HTMLElement>>>({});
  const previousTopModalRef = useRef<string | null>(null);
  topModalKeyRef.current = topModalKey;
  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const modal = target.closest<HTMLElement>('[data-family-app-modal]');
      const key = modal?.dataset.familyAppModal;
      if (key && target !== modal) lastFocusByModalRef.current[key] = target;
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, []);
  // حضور هادي: الخلفية ما تتحركش ورا النافذة المفتوحة، وبنرجّع السكرول
  // زي ما كان بالظبط لما الكل يقفل.
  useEffect(() => {
    if (!topModalKey) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      // نافذة خارجية لسه مفتوحة؟ الخلفية تفضل ثابتة وراها.
      document.body.style.overflow = document.querySelector('[aria-modal="true"]:not([aria-hidden="true"])')
        ? 'hidden'
        : previousOverflow;
    };
  }, [topModalKey]);
  useEffect(() => {
    const previousTopModal = previousTopModalRef.current;
    previousTopModalRef.current = topModalKey;
    if (!topModalKey) {
      const trigger = modalTriggerRef.current;
      modalTriggerRef.current = null;
      // أول تركيب من غير نافذة ما يسرقش التركيز، وقفل برمجي ما يسرقوش
      // من تنبيه/نافذة خارجية فوقنا. نرجّع بس لو التركيز ضاع فعلًا.
      if (!previousTopModal || externalModalAboveFamily()) return;
      const active = document.activeElement;
      if (active && active !== document.body) return;
      if (focusableNow(trigger)) trigger.focus({ preventScroll: true });
      else document.getElementById('nekbaar-main-content')?.focus({ preventScroll: true });
      return;
    }
    const active = document.activeElement;
    if (
      !modalTriggerRef.current &&
      active instanceof HTMLElement &&
      active !== document.body &&
      !active.closest('[data-family-app-modal]')
    ) {
      modalTriggerRef.current = active;
    }
    const frame = window.requestAnimationFrame(() => {
      if (externalModalAboveFamily()) return;
      const dialog = document.querySelector<HTMLElement>(`[data-family-app-modal="${topModalKey}"]`);
      // نافذة فوق قفلت ورجعنا للي تحتها: نرجع لنفس الزرار اللي فتحها،
      // مش لأول النافذة من جديد. أول فتح بس يبدأ على النافذة نفسها.
      const remembered = previousTopModal && previousTopModal !== topModalKey ? lastFocusByModalRef.current[topModalKey] : undefined;
      if (dialog && focusableNow(remembered) && dialog.contains(remembered)) {
        remembered.focus({ preventScroll: true });
      } else {
        dialog?.focus({ preventScroll: true });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [topModalKey]);
  useEffect(() => {
    if (!topModalKey) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      if (externalModalAboveFamily()) return;
      const dialog = document.querySelector<HTMLElement>(
        `[data-family-app-modal="${topModalKey}"]`
      );
      if (!dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1; });
      if (focusables.length === 0) {
        event.preventDefault();
        dialog.focus({ preventScroll: true });
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const current = document.activeElement;
      if (!dialog.contains(current)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({ preventScroll: true });
      } else if (event.shiftKey && (current === first || current === dialog)) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && current === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [topModalKey]);
  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motionAllowed = () => motionEnabled && !prefersReducedMotion();
  const scrollAfterDrawerClose = (elementId: string, delayMs: number) => {
    window.setTimeout(() => {
      // لو نافذة تانية فتحت في المهلة، ما نحرّكش الصفحة وراها.
      if (document.querySelector('[aria-modal="true"]:not([aria-hidden="true"])')) return;
      document.getElementById(elementId)?.scrollIntoView({ behavior: motionAllowed() ? 'smooth' : 'auto', block: 'center' });
    }, delayMs);
  };
  const handleProductPhotoTilt = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || !motionAllowed()) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    // Max ~4 degrees each way: alive, never dizzy. One update per frame.
    if (tiltFrameRef.current !== null) return;
    tiltFrameRef.current = window.requestAnimationFrame(() => {
      tiltFrameRef.current = null;
      setProductPhotoTilt({ x: Math.max(-4, Math.min(4, -py * 8)), y: Math.max(-4, Math.min(4, px * 8)) });
    });
  };
  const productPhotoTransform = productPhotoTilt
    ? `perspective(900px) rotateX(${productPhotoTilt.x.toFixed(2)}deg) rotateY(${productPhotoTilt.y.toFixed(2)}deg) scale(1.015)`
    : undefined;
  useEffect(() => {
    if (motionEnabled) return;
    // إطار ميلان معلّق ما يرجّعش الحركة بعد إيقافها.
    if (tiltFrameRef.current !== null) { window.cancelAnimationFrame(tiltFrameRef.current); tiltFrameRef.current = null; }
    setProductPhotoTilt(null);
  }, [motionEnabled]);
  useEffect(() => { if (!roleModalOpen) setNavigationSearch(''); }, [roleModalOpen]);
  const activeParentProfile = state.parentAccounts[state.activeParentAccount];
  const drawerCountry = activeParentProfile?.country || state.country;
  const drawerCity = activeParentProfile?.city || state.city || getDefaultCityForCountry(drawerCountry);
  const drawerCountryMeta = getCountryMetadata(drawerCountry);
  const commercialPhotos = activeCommercialModal
    ? [...(activeCommercialModal.galleryImages || []), activeCommercialModal.imageUrl || '']
        .map((url) => safeHttpsUrl(url))
        .filter((url, index, all): url is string => Boolean(url) && all.indexOf(url) === index)
        .slice(0, 8)
    : [];
  const hasExactCommercialPhotos = commercialPhotos.length > 0;
  const activeCommercialPhoto = hasExactCommercialPhotos
    ? commercialPhotos[Math.min(activeCommercialPhotoIndex, commercialPhotos.length - 1)]
    : activeCommercialModal?.isDemoData
      ? getProductUnsplashImageUrl(activeCommercialModal.category, activeCommercialModal.id)
      : '';
  const commercialFullTitle = activeCommercialModal
    ? (lang === 'en' ? activeCommercialModal.nameEn : activeCommercialModal.name)
    : '';
  const commercialDisplayTitle = shortHonestTitle(commercialFullTitle);
  // Stage-need linkage: only an explicit needKeys declaration on the catalog
  // row counts. No declaration = no claimed match, whatever the title says.
  const commercialNeedKeys = (() => {
    const raw = (activeCommercialModal as (CommercialCatalogItem & { needKeys?: unknown }) | null)?.needKeys;
    return Array.isArray(raw)
      ? [...new Set(raw.filter((key): key is string => typeof key === 'string' && key.trim().length > 0).map((key) => key.trim().toLowerCase()))].slice(0, 12)
      : [];
  })();
  const commercialNeeds = commercialNeedKeys
    .map((key) => getNeedByKey(key))
    .filter((need): need is NonNullable<typeof need> => Boolean(need));
  const commercialNeedRelevantNow = commercialNeeds.some((need) =>
    state.kids.some((kid) => isNeedRelevantAtAge(need, ageMonthsFromBirth(kid.birth, todayISO))));
  const commercialNeedsSizeConfirm = activeCommercialModal?.kind !== 'service'
    && commercialNeeds.some((need) => need.requiresSizeConfirmation);
  const commercialSizeConfirmKey = activeCommercialModal
    ? `${activeCommercialModal.id}:${selectedModalVariant}` : '';
  const commercialSizeConfirmed = sizeConfirmedKey === commercialSizeConfirmKey && commercialSizeConfirmKey !== '';
  // Safe share text: short title + a plain family line only. Deliberately
  // no price, discount, rating, seller claim, child data or order detail.
  const productShareText = lang === 'en'
    ? `A little Nekbaar moment ♥\n${commercialDisplayTitle}\nA family pick we wanted to share with you.`
    : `لحظة صغيرة من نكبر ♥\n${commercialDisplayTitle}\nاختيار عائلي حبّينا نشاركه معاكم.`;
  const copyProductShareText = async () => {
    if (!parentApprovedShare) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(productShareText);
      setShareFeedback(lang === 'en' ? 'Copied ✓ Paste it wherever you like — nothing was posted for you.' : 'اتنسخ ✓ الصقه في المكان اللي يعجبك، ومفيش حاجة اتنشرت لوحدها.');
    } catch {
      setShareFeedback(lang === 'en' ? 'Copy did not work here — select the text above and copy it yourself.' : 'النسخ ما اشتغلش هنا، حدّد النص اللي فوق وانسخه بنفسك.');
    }
  };

  return (
    <>
      {/* 1. Add / Edit Child Modal (With 3D Avatar Theme + Real Photo Preservation) */}
      {childModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            data-family-app-modal="child" aria-hidden={topModalKey !== 'child'} inert={topModalKey !== 'child'}
            tabIndex={-1}
            aria-labelledby="childModalTitle"
            className="w-full max-w-lg max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between">
              <h2 id="childModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                {editingChild
                  ? `تعديل ملف ${editingChild.name}`
                  : 'إضافة ملف طفل جديد (هوية 3D أو صورة حقيقية)'}
              </h2>
              <button
                type="button"
                onClick={onCloseChildModal}
                aria-label={isEn ? 'Close dialog' : 'إغلاق النافذة'}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-[var(--color-control-muted)] text-sm font-bold text-[var(--color-text)]"
              >
                ×
              </button>
            </div>

            <form key={editingChild ? `child-${editingChild.id}` : 'child-new'} onSubmit={guardedSubmit('child', onSaveChild)} className="space-y-3">
              <div>
                <label htmlFor="kidNameInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  اسم الطفل *
                </label>
                <input
                  id="kidNameInput"
                  name="name"
                  required
                  maxLength={80}
                  defaultValue={editingChild?.name || ''}
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="kidGenderInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    النوع واللون المميز
                  </label>
                  <select
                    id="kidGenderInput"
                    name="gender"
                    defaultValue={editingChild?.gender || 'boy'}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    <option value="boy">ولد — أكوا</option>
                    <option value="girl">بنت — روز</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="kidBirthInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    تاريخ الميلاد
                  </label>
                  <input
                    id="kidBirthInput"
                    name="birth"
                    type="date"
                    max={todayISO}
                    defaultValue={editingChild?.birth || ''}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
              </div>

              {/* 3D Avatar Personality Theme & Real Photo Upload */}
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-control-muted)] p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-[var(--color-text)] flex items-center gap-1.5">
                  <SoftFilledIcon id="children" size={16} />
                  <span>الهوية البصرية للطفل (شخصية ثلاثية الأبعاد 3D أو صورة حقيقية محفوظة)</span>
                </div>

                <div>
                  <label htmlFor="kidAvatarThemeInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    سمة الشخصية ثلاثية الأبعاد (3D Character Theme)
                  </label>
                  <select
                    id="kidAvatarThemeInput"
                    name="avatarTheme"
                    defaultValue={editingChild?.avatarTheme || 'astronaut'}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)]"
                  >
                    {AVATAR_ACCESSORY_THEMES.map((th) => (
                      <option key={th.id} value={th.id}>
                        {th.labelAr} ({th.labelEn})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="kidColorThemeInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    {isEn ? 'Child Dedicated Color Theme' : 'اللون المخصص لهوية الطفل'}
                  </label>
                  <select
                    id="kidColorThemeInput"
                    name="colorTheme"
                    defaultValue={
                      editingChild
                        ? resolveChildColorTheme(editingChild, state.kids)
                        : ''
                    }
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)]"
                  >
                    <option value="">
                      {isEn
                        ? 'Automatic (distinct from siblings)'
                        : 'تلقائي (لون مميز غير مكرر بين الإخوة)'}
                    </option>
                    {CHILD_COLOR_PALETTE_ORDER.map((colorId) => {
                      const spec = CHILD_VISUAL_IDENTITY_THEMES[colorId];
                      return (
                        <option key={colorId} value={colorId}>
                          {isEn ? `${spec.labelEn}` : `${spec.labelAr} (${spec.labelEn})`}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex min-h-11 items-center px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-semibold cursor-pointer text-[var(--color-text)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#0d9488]">
                    <span>رفع صورة حقيقية للطفل (تُحفظ محليًا)<span id="child-photo-upload-hint" className="block text-[11px] font-bold text-[var(--color-muted)]">JPG أو PNG أو WebP، لحد ٢ ميجا</span></span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" aria-describedby="child-photo-upload-hint"
                      onChange={onChildPhotoUpload}
                      className="sr-only"
                    />
                  </label>

                  {childPhotoDraft && (
                    <label className="flex min-h-11 items-center gap-1.5 text-xs cursor-pointer text-[var(--color-text)]">
                      <input
                        type="checkbox"
                        checked={!childUse3DAvatarDraft}
                        onChange={(e) => onToggleChildUse3DAvatar(!e.target.checked)}
                        className="h-5 w-5 shrink-0 accent-[var(--color-accent)]"
                      />
                      <span>عرض الصورة الحقيقية المرفوعة بدلًا من المجسم 3D</span>
                    </label>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="kidInterestsInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  الاهتمامات والأنشطة المفضلة
                </label>
                <input
                  id="kidInterestsInput"
                  name="interests"
                  maxLength={240}
                  defaultValue={editingChild?.interests || ''}
                  placeholder="مثلاً: المكعبات، الرسم، القصص، السباحة"
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </div>

              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="kidHeightInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    الطول التقريبي (سم)
                  </label>
                  <input
                    id="kidHeightInput"
                    name="growthHeightCm"
                    type="number"
                    min={30}
                    max={180}
                    defaultValue={editingChild?.growthHeightCm || ''}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="kidWeightInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    الوزن التقريبي (كجم)
                  </label>
                  <input
                    id="kidWeightInput"
                    name="growthWeightKg"
                    type="number"
                    step="0.1"
                    min={1}
                    max={80}
                    defaultValue={editingChild?.growthWeightKg || ''}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[var(--color-control-muted)] p-3 space-y-2">
                <div className="text-xs font-bold text-[var(--color-text)] flex items-center gap-1.5">
                  <SoftFilledIcon id="shield" size={16} />
                  <span>بيانات صحية وتطعيمات (خاصة بالوالدين افتراضيًا)</span>
                </div>
                <div>
                  <label htmlFor="kidVaccinationInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    ملاحظات التطعيمات
                  </label>
                  <input
                    id="kidVaccinationInput"
                    name="vaccinationsNote"
                    maxLength={200}
                    defaultValue={editingChild?.vaccinationsNote || ''}
                    placeholder="مثلاً: مكتمل حتى عمر 3 سنوات"
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="kidHealthInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    ملاحظات صحية أو حساسية
                  </label>
                  <input
                    id="kidHealthInput"
                    name="healthNotePrivate"
                    maxLength={240}
                    defaultValue={editingChild?.healthNotePrivate || ''}
                    placeholder="مثلاً: حساسية الألبان أو المكسرات (أو لا يوجد)"
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseChildModal}
                  className="min-h-11 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-11 px-5 py-2 rounded-xl text-xs font-bold bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                >
                  حفظ الملف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Delete Child Confirmation Modal (Cascade Warning) */}
      {childToDelete && childDeleteSummary && (
        <div className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            data-family-app-modal="delete-child" aria-hidden={topModalKey !== 'delete-child'} inert={topModalKey !== 'delete-child'}
            tabIndex={-1}
            aria-labelledby="delChildTitle" aria-describedby="delChildDescription"
            className="w-full max-w-md max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <h2 id="delChildTitle" className="text-lg font-bold text-[var(--color-text)]">
              تأكيد حذف ملف {childToDelete.name}؟
            </h2>
            <p id="delChildDescription" className="text-sm text-[var(--color-muted)] leading-relaxed">
              {childDeleteSummary.total > 0
                ? `سيتم أيضًا حذف ${childDeleteSummary.relatedTasks} مهمة روتين و${childDeleteSummary.relatedEvents} موعد تقويم و${childDeleteSummary.relatedWishes} أمنية مرتبطة بهذا الطفل لمنع بقاء بيانات يتيمة.`
                : 'لا توجد عناصر مرتبطة بهذا الملف. هل تريد المتابعة في الحذف؟'}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCancelDeleteChild}
                className="min-h-11 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={() => { if (onceBriefly('delete-child', 2000)) onConfirmDeleteChild(); }}
                className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 text-white"
              >
                نعم، احذف الملف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Add / Edit Routine Task Modal */}
      {taskModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            data-family-app-modal="task" aria-hidden={topModalKey !== 'task'} inert={topModalKey !== 'task'}
            tabIndex={-1}
            aria-labelledby="taskModalTitle"
            className="w-full max-w-md max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between">
              <h2 id="taskModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                {editingTask ? 'تعديل مهمة الروتين' : 'إضافة مهمة للروتين'}
              </h2>
              <button
                type="button"
                onClick={onCloseTaskModal}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-[var(--color-control-muted)] text-sm font-bold text-[var(--color-text)]"
              >
                ×
              </button>
            </div>

            <form key={editingTask ? `task-${editingTask.id}` : 'task-new'} onSubmit={guardedSubmit('task', onSaveTask)} className="space-y-3">
              <div>
                <label htmlFor="taskNameInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  اسم المهمة *
                </label>
                <input
                  id="taskNameInput"
                  name="name"
                  required
                  maxLength={120}
                  defaultValue={editingTask?.name || ''}
                  placeholder="مثلاً: قراءة قصة قبل النوم"
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </div>

              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="taskTimeInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    الوقت
                  </label>
                  <input
                    id="taskTimeInput"
                    name="time"
                    maxLength={40}
                    defaultValue={editingTask?.time || ''}
                    placeholder="مثلاً 07:30 م"
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="taskCadenceInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    الدورية
                  </label>
                  <select
                    id="taskCadenceInput"
                    name="cadence"
                    defaultValue={editingTask?.cadence || 'daily'}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    <option value="daily">يومي (اليوم)</option>
                    <option value="weekly">أسبوعي (الأسبوع)</option>
                    <option value="monthly">شهري (الشهر)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="taskKidInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  تخصيص المهمة
                </label>
                <select
                  id="taskKidInput"
                  name="kidId"
                  defaultValue={editingTask?.kidId ? String(editingTask.kidId) : ''}
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                >
                  <option value="">مهمة أسرية مشتركة</option>
                  {state.kids.map((k) => (
                    <option key={k.id} value={String(k.id)}>
                      {k.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="taskCategoryInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    التصنيف
                  </label>
                  <select
                    id="taskCategoryInput"
                    name="category"
                    defaultValue={editingTask?.category || 'روتين يومي'}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    <option value="روتين يومي">روتين يومي</option>
                    <option value="روتين عام">روتين عام</option>
                    <option value="الأكل والتغذية">الأكل والتغذية</option>
                    <option value="أكل وشرب">أكل وشرب</option>
                    <option value="النوم والراحة">النوم والراحة</option>
                    <option value="نوم">نوم</option>
                    <option value="التعليم والتعلم">التعليم والتعلم</option>
                    <option value="لعب وتعلم">لعب وتعلم</option>
                    <option value="الرياضة والحركة">الرياضة والحركة</option>
                    <option value="الصحة والمتابعة">الصحة والمتابعة</option>
                    <option value="صحة">صحة</option>
                    <option value="الصلاة والقيم">الصلاة والقيم</option>
                    <option value="مواعيد وأنشطة">مواعيد وأنشطة</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="taskOwnerInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    المسؤول
                  </label>
                  <select
                    id="taskOwnerInput"
                    name="owner"
                    defaultValue={editingTask?.owner || 'مشترك'}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    <option value="مشترك">مشترك</option>
                    <option value="الأم">الأم</option>
                    <option value="الأب">الأب</option>
                    <option value="مقدم رعاية">مقدم رعاية</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="taskDayOfWeekInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    يوم الأسبوع (للمهام الأسبوعية)
                  </label>
                  <select
                    id="taskDayOfWeekInput"
                    name="dayOfWeek"
                    defaultValue={
                      editingTask?.dayOfWeek !== undefined
                        ? String(editingTask.dayOfWeek)
                        : String(new Date().getDay())
                    }
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    <option value="0">الأحد</option>
                    <option value="1">الإثنين</option>
                    <option value="2">الثلاثاء</option>
                    <option value="3">الأربعاء</option>
                    <option value="4">الخميس</option>
                    <option value="5">الجمعة</option>
                    <option value="6">السبت</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="taskDayOfMonthInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    يوم الشهر (للمهام الشهرية ١–٣١)
                  </label>
                  <input
                    id="taskDayOfMonthInput"
                    name="dayOfMonth"
                    type="number"
                    min={1}
                    max={31}
                    defaultValue={editingTask?.dayOfMonth ?? new Date().getDate()}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseTaskModal}
                  className="min-h-11 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-11 px-5 py-2 rounded-xl text-xs font-bold bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                >
                  حفظ المهمة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Add / Edit Calendar Event Modal */}
      {eventModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            data-family-app-modal="event" aria-hidden={topModalKey !== 'event'} inert={topModalKey !== 'event'}
            tabIndex={-1}
            aria-labelledby="eventModalTitle"
            className="w-full max-w-lg max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between">
              <h2 id="eventModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                {editingEvent ? 'تعديل الحدث' : 'إضافة حدث للتقويم الأسري'}
              </h2>
              <button
                type="button"
                onClick={onCloseEventModal}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-[var(--color-control-muted)] text-sm font-bold text-[var(--color-text)]"
              >
                ×
              </button>
            </div>

            <form key={editingEvent ? `event-${editingEvent.id}` : 'event-new'} onSubmit={guardedSubmit('event', onSaveEvent)} className="space-y-3">
              <div>
                <label htmlFor="eventTitleInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  اسم الحدث *
                </label>
                <input
                  id="eventTitleInput"
                  name="title"
                  required
                  maxLength={120}
                  defaultValue={editingEvent?.title || ''}
                  placeholder="مثلاً: موعد تطعيم أو تمرين سباحة"
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </div>

              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="eventDateInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    التاريخ *
                  </label>
                  <input
                    id="eventDateInput"
                    name="date"
                    type="date"
                    required
                    defaultValue={editingEvent?.date || todayISO}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="eventTimeInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    الوقت (اختياري)
                  </label>
                  <input
                    id="eventTimeInput"
                    name="time"
                    type="time"
                    defaultValue={editingEvent?.time || ''}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="eventTypeInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    نوع الحدث
                  </label>
                  <select
                    id="eventTypeInput"
                    name="type"
                    defaultValue={editingEvent?.type || 'موعد عائلي'}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    {[
                      'موعد عائلي',
                      'موعد طبي',
                      'تطعيم',
                      'حضانة / مدرسة',
                      'نشاط',
                      'عيد ميلاد',
                      'أخرى',
                    ].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="eventChildInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    مرتبط بمين؟
                  </label>
                  <select
                    id="eventChildInput"
                    name="childId"
                    defaultValue={editingEvent?.childId ? String(editingEvent.childId) : ''}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    <option value="">الأسرة كلها</option>
                    {state.kids.map((k) => (
                      <option key={k.id} value={String(k.id)}>
                        {k.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="eventRepeatInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  التكرار
                </label>
                <select
                  id="eventRepeatInput"
                  name="repeat"
                  defaultValue={editingEvent?.repeat || 'none'}
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                >
                  <option value="none">بدون تكرار</option>
                  <option value="weekly">أسبوعيًا (تسجيل وصفي فقط)</option>
                  <option value="monthly">شهريًا (تسجيل وصفي فقط)</option>
                  <option value="yearly">سنويًا (تسجيل وصفي فقط)</option>
                </select>
              </div>

              <div>
                <label htmlFor="eventNoteInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  ملاحظات / نص التذكير
                </label>
                <textarea
                  id="eventNoteInput"
                  name="note"
                  maxLength={500}
                  defaultValue={editingEvent?.note || ''}
                  placeholder="مثلاً: إحضار كارت التطعيمات"
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] p-3 text-sm min-h-[70px] text-[var(--color-text)]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseEventModal}
                  className="min-h-11 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-11 px-5 py-2 rounded-xl text-xs font-bold bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                >
                  حفظ الحدث
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Add / Edit Wish Modal */}
      {wishModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            data-family-app-modal="wish" aria-hidden={topModalKey !== 'wish'} inert={topModalKey !== 'wish'}
            tabIndex={-1}
            aria-labelledby="wishModalTitle"
            className="w-full max-w-md max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between">
              <h2 id="wishModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                {editingWish ? 'تعديل الأمنية' : 'إضافة أمنية أو هدف للطفل'}
              </h2>
              <button
                type="button"
                onClick={onCloseWishModal}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-[var(--color-control-muted)] text-sm font-bold text-[var(--color-text)]"
              >
                ×
              </button>
            </div>

            <form key={editingWish ? `wish-${editingWish.id}` : 'wish-new'} onSubmit={guardedSubmit('wish', onSaveWish)} className="space-y-3">
              <div>
                <label htmlFor="wishNameInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  اسم الأمنية أو الهدية *
                </label>
                <input
                  id="wishNameInput"
                  name="name"
                  required
                  maxLength={120}
                  defaultValue={editingWish?.name || ''}
                  placeholder="مثلاً: دراجة توازن أو رحلة عائلية"
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </div>

              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wishKidSelect" className="block text-xs text-[var(--color-muted)] mb-1">
                    الطفل *
                  </label>
                  <select
                    id="wishKidSelect"
                    name="kid"
                    required
                    aria-describedby={state.kids.length ? undefined : 'wish-no-kids-note'}
                    defaultValue={editingWish?.kid || state.kids[0]?.id}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  >
                    {state.kids.length === 0 && <option value="">{isEn ? 'Add a child profile first' : 'ضيفوا ملف طفل الأول'}</option>}
                    {state.kids.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.name}
                      </option>
                    ))}
                  </select>
                  {state.kids.length === 0 && <p id="wish-no-kids-note" role="status" className="mt-1 text-[11px] font-bold leading-5 text-[var(--color-muted)]">{isEn ? 'A wish needs a child profile first.' : 'الأمنية محتاجة ملف طفل الأول.'}</p>}
                </div>

                <div>
                  <label htmlFor="wishPriceInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    السعر التقريبي ({state.currency})
                  </label>
                  <input
                    id="wishPriceInput"
                    name="price"
                    type="number"
                    min={0}
                    defaultValue={editingWish?.price ?? 250}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="wishProgressInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    نسبة الادخار / الإنجاز (0–100%)
                  </label>
                  <input
                    id="wishProgressInput"
                    name="progress"
                    type="number"
                    min={0}
                    max={100}
                    defaultValue={editingWish?.progress ?? 40}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="wishGoalTypeInput" className="block text-xs text-[var(--color-muted)] mb-1">
                    نوع الهدف
                  </label>
                  <input
                    id="wishGoalTypeInput"
                    name="goalType"
                    defaultValue={editingWish?.goalType || 'هدية / ادخار عائلي'}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseWishModal}
                  className="min-h-11 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-11 px-5 py-2 rounded-xl text-xs font-bold bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                >
                  حفظ الأمنية
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Add Family Member Modal */}
      {personModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            data-family-app-modal="person" aria-hidden={topModalKey !== 'person'} inert={topModalKey !== 'person'}
            tabIndex={-1}
            aria-labelledby="personModalTitle"
            className="w-full max-w-md max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between">
              <h2 id="personModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                إضافة فرد لمساحة العائلة
              </h2>
              <button
                type="button"
                onClick={onClosePersonModal}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-[var(--color-control-muted)] text-sm font-bold text-[var(--color-text)]"
              >
                ×
              </button>
            </div>

            <form onSubmit={guardedSubmit('person', onSavePerson)} className="space-y-3">
              <div>
                <label htmlFor="personNameInput" className="block text-xs text-[var(--color-muted)] mb-1">
                  الاسم *
                </label>
                <input
                  id="personNameInput"
                  name="name"
                  required
                  maxLength={80}
                  placeholder="مثلاً: خالتو سلمى أو جدو محمود"
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                />
              </div>

              <div>
                <label htmlFor="personRoleSelect" className="block text-xs text-[var(--color-muted)] mb-1">
                  صلة القرابة
                </label>
                <select
                  id="personRoleSelect"
                  name="role"
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                >
                  <option>الأب</option>
                  <option>الأم</option>
                  <option>جدة الأم</option>
                  <option>جد الأم</option>
                  <option>جدة الأب</option>
                  <option>جد الأب</option>
                  <option>عم/خال</option>
                  <option>عمة/خالة</option>
                  <option>مشرفة حضانة</option>
                  <option>معلمة مدرسة</option>
                  <option>مربية أطفال</option>
                </select>
              </div>

              <div>
                <label htmlFor="personSideSelect" className="block text-xs text-[var(--color-muted)] mb-1">
                  جهة العائلة
                </label>
                <select
                  id="personSideSelect"
                  name="side"
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-sm text-[var(--color-text)]"
                >
                  <option>الأسرة الأساسية</option>
                  <option>عيلة الأم</option>
                  <option>عيلة الأب</option>
                  <option>الحضانة والمدرسة</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClosePersonModal}
                  className="min-h-11 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-11 px-5 py-2 rounded-xl text-xs font-bold bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                >
                  إضافة الفرد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Granular Permissions Modal (Expanded 12 Permissions) */}
      {permModalMember && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            data-family-app-modal="perm" aria-hidden={topModalKey !== 'perm'} inert={topModalKey !== 'perm'}
            tabIndex={-1}
            aria-labelledby="permModalTitle"
            className="w-full max-w-lg max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain rounded-[20px] bg-[var(--color-surface)] p-5 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-center justify-between">
              <h2 id="permModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                صلاحيات الاطلاع والرعاية لـ {permModalMember.name}
              </h2>
              <button
                type="button"
                onClick={onClosePermModal}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-[var(--color-control-muted)] text-sm font-bold text-[var(--color-text)]"
              >
                ×
              </button>
            </div>

            <form key={`perm-${permModalMember.id}-${state.disputeFreezeActive ? 'frozen' : 'open'}`} onSubmit={guardedSubmit('perm', onSaveMemberPermissions)} className="space-y-3">
              <p className="text-xs text-[var(--color-muted)]">
                مبدأ الصلاحيات الأقل (Least Privilege): كل فئة أدناه مستقلة، والفئات الصحية والصور الخاصة مغلقة افتراضيًا.
              </p>
              {state.disputeFreezeActive && (
                <p role="status" className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-900">
                  تجميد الحماية شغال: الحفظ دلوقتي هيقفل الصحية والصور الخاصة، ومش هترجع لوحدها بعد رفع التجميد — هتحتاج تتفتح يدويًا.
                </p>
              )}

              <div className="divide-y divide-[var(--color-border)] text-sm">
                {[
                  {
                    key: 'profile',
                    label: 'الملف الأساسي للطفل (الاسم والعمر التقريبي)',
                    checked: permModalMember.permissions?.profile ?? true,
                    sensitive: false,
                  },
                  {
                    key: 'routine',
                    label: 'عرض وتحديث مهام الروتين اليومي',
                    checked: permModalMember.permissions?.routine ?? true,
                    sensitive: false,
                  },
                  {
                    key: 'calendar',
                    label: 'المناسبات والمواعيد المشتركة',
                    checked: permModalMember.permissions?.calendar ?? permModalMember.events,
                    sensitive: false,
                  },
                  {
                    key: 'receiveReminders',
                    label: 'استقبال التذكيرات اليومية للمهام',
                    checked: permModalMember.permissions?.receiveReminders ?? true,
                    sensitive: false,
                  },
                  {
                    key: 'submitCareUpdates',
                    label: 'إرسال ملاحظات الرعاية أو تقارير الحضانة/المدرسة',
                    checked: permModalMember.permissions?.submitCareUpdates ?? false,
                    sensitive: false,
                  },
                  {
                    key: 'emergencyAccess',
                    label: 'الوصول لبيانات الطوارئ وأرقام التواصل السريع',
                    checked: permModalMember.permissions?.emergencyAccess ?? false,
                    sensitive: false,
                  },
                  {
                    key: 'viewEducational',
                    label: 'الاطلاع على المحتوى التربوي والأنشطة المقترحة',
                    checked: permModalMember.permissions?.viewEducational ?? true,
                    sensitive: false,
                  },
                  {
                    key: 'uploadReports',
                    label: 'رفع صور الأنشطة المدرسية والتقارير بإذن الوالدين',
                    checked: permModalMember.permissions?.uploadReports ?? false,
                    sensitive: false,
                  },
                  {
                    key: 'wishes',
                    label: 'قائمة الأمنيات والهدايا',
                    checked: permModalMember.permissions?.wishes ?? permModalMember.wishes,
                    sensitive: false,
                  },
                  {
                    key: 'growth',
                    label: 'سجل النمو والقياسات',
                    checked: permModalMember.permissions?.growth ?? false,
                    sensitive: false,
                  },
                  {
                    key: 'health',
                    label: 'السجلات الصحية والتطعيمات (بيانات شديدة الحساسية)',
                    checked: permModalMember.permissions?.health ?? false,
                    sensitive: true,
                  },
                  {
                    key: 'privatePhotos',
                    label: 'الصور والملاحظات الخاصة (مغلقة افتراضيًا)',
                    checked: permModalMember.permissions?.privatePhotos ?? false,
                    sensitive: true,
                  },
                ].map((item) => (
                  <label key={item.key} className="min-h-11 py-2 flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-xs font-semibold text-[var(--color-text)]">{item.label}</span>
                    <input
                      type="checkbox"
                      name={item.key}
                      defaultChecked={item.sensitive && state.disputeFreezeActive ? false : item.checked}
                      disabled={item.sensitive && state.disputeFreezeActive}
                      className="h-5 w-5 shrink-0 accent-[var(--color-accent)]"
                    />
                  </label>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClosePermModal}
                  className="min-h-11 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-11 px-5 py-2 rounded-xl text-xs font-bold bg-[var(--color-accent)] text-[var(--color-accent-contrast)]"
                >
                  حفظ الصلاحيات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. Master Control Slide Bar with Expandable Accordion Sub-Menus (Adaptive RTL/LTR) */}
      {roleModalOpen && (
        <div
          id="master-control-slidebar-backdrop"
          data-testid="master-control-slidebar-backdrop"
          dir={isEn ? 'ltr' : 'rtl'}
          className={`fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-stretch ${isEn ? 'justify-start' : 'justify-start'} drawer-backdrop`}
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseRoleModal();
          }}
        >
          <aside
            id="master-control-slidebar"
            data-testid="master-control-slidebar"
            role="dialog"
            aria-modal="true"
            data-family-app-modal="role" aria-hidden={topModalKey !== 'role'} inert={topModalKey !== 'role'}
            tabIndex={-1}
            aria-labelledby="roleModalTitle"
            className={`drawer-panel w-[min(86vw,360px)] max-w-[360px] h-[100dvh] overflow-y-auto overscroll-contain bg-[var(--color-surface)] dark:bg-[#0B131A] border-e border-[var(--color-border)] dark:border-[#1E3646] px-3 pt-safe pb-safe space-y-3 shadow-2xl flex flex-col justify-between ${isEn ? 'drawer-enter-ltr' : 'drawer-enter-rtl'}`}
          >
            <div className="space-y-4">
              {/* Premium brand panel: identity, family location and one-tap language */}
              <section className="drawer-brand-panel relative overflow-hidden rounded-[22px] p-3 text-white">
                <div className="drawer-brand-orb drawer-brand-orb-one" aria-hidden="true" />
                <div className="drawer-brand-orb drawer-brand-orb-two" aria-hidden="true" />
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="drawer-brand-mark w-12 h-12 rounded-2xl flex items-center justify-center shrink-0">
                      <ThreeDIcon id="home" size={25} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold tracking-wide text-white/75">
                        {isEn ? 'YOUR FAMILY, IN ONE SPACE' : 'مساحتكم العائلية'}
                      </div>
                      <h2 id="roleModalTitle" className="text-lg font-black leading-tight text-white mt-0.5">
                        {isEn ? 'Nekbaar' : 'نكبر'}
                      </h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onCloseRoleModal}
                    aria-label={isEn ? 'Close navigation' : 'إغلاق القائمة'}
                    className="drawer-brand-close min-w-11 min-h-11 rounded-xl flex items-center justify-center text-xl font-bold shrink-0"
                  >
                    ×
                  </button>
                </div>
                <div className="relative z-10 mt-3 grid grid-cols-[1fr_auto] gap-1.5 items-center">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateFromDrawer?.('settings');
                      onCloseRoleModal();
                      scrollAfterDrawerClose('family-places-settings', 250);
                    }}
                    className="drawer-brand-location min-h-[48px] min-w-0 rounded-2xl px-3 py-2 flex items-center gap-2.5 text-start"
                    aria-label={isEn ? 'Change country and city' : 'تغيير الدولة والمدينة'}
                  >
                    <span className="text-xl shrink-0" aria-hidden="true">{drawerCountryMeta.flag}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-bold text-white/70">{isEn ? 'YOUR LOCATION' : 'موقع حسابك'}</span>
                      <span className="block text-[13px] font-extrabold text-white truncate">
                        {locText(drawerCity, lang)}
                        <span className="font-medium text-white/75"> · {isEn ? drawerCountryMeta.nameEn : drawerCountryMeta.nameAr}</span>
                      </span>
                    </span>
                    <span className="text-white/75 text-sm shrink-0">{isEn ? 'Edit' : 'تعديل'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleLanguageFromDrawer?.()}
                    className="drawer-brand-language min-h-[48px] min-w-[58px] rounded-2xl px-2.5 flex flex-col items-center justify-center gap-0.5"
                    aria-label={isEn ? 'Switch interface to Arabic' : 'تغيير لغة الواجهة إلى الإنجليزية'}
                  >
                    <span className="text-base" aria-hidden="true">🌐</span>
                    <span className="text-[11px] font-black">{isEn ? 'عربي' : 'EN'}</span>
                  </button>
                </div>
                <div className="relative z-10 mt-1.5 flex items-center justify-between text-[11px] font-semibold text-white/75">
                  <span>{isEn ? 'One place for everyday family life' : 'كل تفاصيل الأسرة في مكان واحد'}</span>
                  <span dir="ltr" className="tabular-nums">{getSuggestedCurrencyForCountry(drawerCountry)}</span>
                </div>
              </section>

              {/* MASTER QUICK TOGGLES ACCORDION (Sidebar Top): Language Switcher, Eye-Comfort Dark/Light, Cart, Wishlist & Parent Profiles */}
              <div
                id="slidebar-master-quick-toggles"
                data-testid="slidebar-master-quick-toggles"
                className="rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/50 dark:bg-[#101D26] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setQuickControlsAccordionOpen((prev) => !prev)}
                  aria-expanded={quickControlsAccordionOpen}
                  aria-controls={quickControlsAccordionOpen ? 'slidebar-quick-controls-panel' : undefined}
                  className={`w-full min-h-[48px] p-3.5 flex items-center justify-between gap-2 text-start cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-all duration-300 ease-in-out motion-reduce:transition-none motion-reduce:active:scale-100 ${motionEnabled ? 'active:scale-95' : ''}`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-teal-500/15 text-[#0d9488] dark:text-[#2DD4BF] flex items-center justify-center text-xs font-black shrink-0">
                      ⚡
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] leading-snug">
                      {isEn ? 'Quick Settings' : 'إعدادات سريعة'}
                    </span>
                  </div>
                  <span aria-hidden="true" className="w-8 h-8 rounded-lg bg-[var(--color-surface)] dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] text-[var(--color-text)] dark:text-[#F8FAFC] flex items-center justify-center text-xs font-black shrink-0">
                    {quickControlsAccordionOpen ? '⌄' : '›'}
                  </span>
                </button>

                {quickControlsAccordionOpen && (
                  <div id="slidebar-quick-controls-panel" className="px-2.5 pb-2.5 pt-1 border-t border-[var(--color-border)]/60 dark:border-[#1E3646] space-y-1.5 animate-tab-enter">
                    {/* Row 1: Instant Language Switcher + Eye-Comfort Dark/Light Mode Switch */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        id="slidebar-language-toggle-btn"
                        type="button"
                        aria-label={isEn ? 'Switch language to Arabic' : 'التبديل للغة الإنجليزية'}
                        onClick={() => {
                          if (onToggleLanguageFromDrawer) {
                            onToggleLanguageFromDrawer();
                          }
                        }}
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#142430] hover:border-[#0d9488] text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] flex flex-wrap items-center justify-between gap-1.5 cursor-pointer transition-all motion-reduce:transition-none"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span>🌐</span>
                          <span>{isEn ? 'Language' : 'اللغة'}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#0d9488]/15 text-[#0d9488] dark:text-[#2DD4BF] text-[11px] font-black">
                          {isEn ? 'عربي' : 'EN'}
                        </span>
                      </button>

                      <button
                        id="slidebar-dark-mode-toggle-btn"
                        type="button"
                        onClick={onToggleDarkMode}
                        aria-pressed={Boolean(state.darkMode)}
                        aria-label={isEn ? 'Eye comfort dark mode' : 'وضع راحة العين الليلي'}
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-teal-400/50 bg-teal-50/80 dark:bg-[#142430] text-teal-950 dark:text-[#A5F3FC] text-xs font-extrabold flex flex-wrap items-center justify-between gap-1.5 cursor-pointer transition-all motion-reduce:transition-none"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span>{state.darkMode ? '☀️' : '🌙'}</span>
                          <span>{isEn ? 'Eye Comfort' : 'راحة العين'}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#0d9488] text-white text-[11px] font-black shrink-0">
                          {state.darkMode ? (isEn ? 'Dark' : 'ليلي') : isEn ? 'Light' : 'نهاري'}
                        </span>
                      </button>
                    </div>

                    {/* Row 2: Direct Links for Shopping Cart (hidden in Community & Account) & Wishlist */}
                    <div className="grid grid-cols-2 gap-1.5">
                      {activePage !== 'community' &&
                        activePage !== 'settings' &&
                        activePage !== 'family' && (
                          <button
                            id="slidebar-cart-link-btn"
                            type="button"
                            onClick={onOpenCartFromDrawer}
                            aria-label={isEn ? `Cart, ${cartItemCount} items` : `السلة، ${cartItemCount} عنصر`}
                            className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#142430] hover:border-[#0d9488] text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] flex flex-wrap items-center justify-between gap-1.5 cursor-pointer transition-all motion-reduce:transition-none"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <span>🛒</span>
                              <span>{isEn ? 'Cart' : 'السلة'}</span>
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#FF8C61] text-white text-[11px] font-black tabular-nums">
                              {cartItemCount}
                            </span>
                          </button>
                        )}

                      <button
                        id="slidebar-wishlist-link-btn"
                        type="button"
                        onClick={() => {
                          if (onOpenWishesFromDrawer) {
                            onOpenWishesFromDrawer();
                          } else if (onNavigateFromDrawer) {
                            onNavigateFromDrawer('wishes');
                            onCloseRoleModal();
                          }
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#142430] hover:border-[#FF8C61] text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] flex flex-wrap items-center justify-between gap-1.5 cursor-pointer transition-all ${
                          activePage === 'community' ||
                          activePage === 'settings' ||
                          activePage === 'family'
                            ? 'col-span-2'
                            : ''
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span>🧡</span>
                          <span>{isEn ? 'Wishlist' : 'قائمة الأمنيات'}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px] font-black tabular-nums">
                          {state.wishes.length}
                        </span>
                      </button>
                    </div>

                    {/* Compact bedtime toggle only; account setup lives in the account settings flow. */}
                    {onToggleBedtimeMode && (
                      <button
                        id="drawer-bedtime-mode-btn"
                        type="button"
                        onClick={onToggleBedtimeMode}
                        aria-pressed={bedtimeMode}
                        className="w-full min-h-11 px-2.5 py-1 rounded-xl border border-amber-300/80 dark:border-amber-500/40 bg-amber-50/80 dark:bg-[#142430] text-amber-950 dark:text-amber-200 font-extrabold text-[11px] inline-flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true">🕯️</span><span>{isEn ? 'Bedtime Filter' : 'هدوء المساء'}</span></span>
                        <span className="text-[11px] font-black">{bedtimeMode ? (isEn ? 'ON' : 'مفعّل') : isEn ? 'OFF' : 'إيقاف'}</span>
                      </button>
                    )}


                  </div>
                )}
              </div>

              {/* 12 EXPANDABLE ACCORDION SUB-MENUS IN NATURAL EGYPTIAN ARABIC & STRICT PRIORITY ORDER */}
              <div
                id="slidebar-expandable-accordions"
                data-testid="slidebar-expandable-accordions"
                className="space-y-1.5"
              >
                <div className="px-1 text-xs font-black text-[var(--color-muted)] dark:text-[#94A3B8] uppercase tracking-wider">
                  {isEn ? 'Explore Family Space' : 'استكشف مساحة الأسرة'}
                </div>

                <div role="search" className="drawer-search flex items-center gap-2.5 min-h-[48px] px-3.5 rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/65 dark:bg-[#101D26] focus-within:border-[#0d9488] focus-within:ring-2 focus-within:ring-[#0d9488]/10">
                  <SoftFilledIcon id="search" size={17} />
                  <input
                    ref={drawerSearchRef}
                    type="search"
                    value={navigationSearch}
                    maxLength={80}
                    onChange={(e) => setNavigationSearch(e.target.value)}
                    placeholder={isEn ? 'Find a section or feature…' : 'ابحث عن قسم أو ميزة…'}
                    aria-label={isEn ? 'Search app sections' : 'البحث في أقسام التطبيق'}
                    className="min-h-11 min-w-0 flex-1 bg-transparent border-0 outline-none text-sm font-semibold text-[var(--color-text)] placeholder:text-[var(--color-muted)]"
                  />
                  {navigationSearch && (
                    <button
                      type="button"
                      onClick={() => { setNavigationSearch(''); drawerSearchRef.current?.focus({ preventScroll: true }); }}
                      aria-label={isEn ? 'Clear search' : 'مسح البحث'}
                      className="min-w-11 min-h-11 rounded-full bg-[var(--color-surface)] dark:bg-[#142430] text-[var(--color-muted)] flex items-center justify-center"
                    >
                      ×
                    </button>
                  )}
                </div>

                {(() => {
                  const masterAccordionSections: Array<{
                    id: string;
                    pageId: PageId;
                    iconId: ThreeDIconId;
                    titleAr: string;
                    titleEn: string;
                    badgeAr?: string;
                    badgeEn?: string;
                    subItems: Array<{
                      id: string;
                      labelAr: string;
                      labelEn: string;
                      icon: string;
                      onSelect: () => void;
                    }>;
                  }> = [
                    {
                      id: 'home',
                      pageId: 'home',
                      iconId: 'home',
                      titleAr: 'الرئيسية',
                      titleEn: 'Home',
                      badgeAr: 'الرئيسية',
                      badgeEn: 'Overview',
                      subItems: [
                        {
                          id: 'home-prod',
                          labelAr: 'لوحة الأسرة الرئيسية',
                          labelEn: 'Family Dashboard',
                          icon: '🏡',
                          onSelect: () => {
                            onNavigateFromDrawer?.('home');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'home-promos',
                          labelAr: 'العروض والمحتوى المميز',
                          labelEn: 'Featured Content & Offers',
                          icon: '🔥',
                          onSelect: () => {
                            onNavigateFromDrawer?.('home');
                            onCloseRoleModal();
                            scrollAfterDrawerClose('home-promotional-showcase', 180);
                          },
                        },
                        {
                          id: 'home-welcome-splash',
                          labelAr: 'إعادة عرض شاشة الترحيب',
                          labelEn: 'Replay Welcome Screen',
                          icon: '✨',
                          onSelect: () => {
                            onCloseRoleModal();
                            onReplaySplashFromDrawer?.();
                          },
                        },
                      ],
                    },
                    {
                      id: 'assistant',
                      pageId: 'assistant',
                      iconId: 'assistant',
                      titleAr: 'مساعد نكبر',
                      titleEn: 'Nekbaar Helper',
                      badgeAr: 'رد محلي تجريبي',
                      badgeEn: 'Local trial replies',
                      subItems: [
                        {
                          // مفيش سجل محفوظ أصلًا — البند بيفتح بداية كلام جديدة بصدق، من غير وعد بحفظ.
                          id: 'ai-start',
                          labelAr: 'ابدأ كلامك مع مساعد نكبر',
                          labelEn: 'Start chatting with Nekbaar Helper',
                          icon: '💬',
                          onSelect: () => {
                            onSelectAiSubActionFromDrawer?.({
                              modelId: 'consultant',
                              openHistory: false,
                            });
                            onNavigateFromDrawer?.('assistant');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'ai-consultant',
                          labelAr: 'استشارات تربوية وأفكار عملية',
                          labelEn: 'Parenting Guidance',
                          icon: '💛',
                          onSelect: () => {
                            onSelectAiSubActionFromDrawer?.({
                              modelId: 'consultant',
                              openHistory: false,
                            });
                            onNavigateFromDrawer?.('assistant');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'ai-planner',
                          labelAr: 'تنظيم اليوم والتغذية',
                          labelEn: 'Daily Planning & Nutrition',
                          icon: '📅',
                          onSelect: () => {
                            onSelectAiSubActionFromDrawer?.({
                              modelId: 'planner',
                              openHistory: false,
                            });
                            onNavigateFromDrawer?.('assistant');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'ai-behavior',
                          labelAr: 'فهم السلوك والتعامل معه',
                          labelEn: 'Understanding Behaviour',
                          icon: '💛',
                          onSelect: () => {
                            onSelectAiSubActionFromDrawer?.({
                              modelId: 'behavior',
                              openHistory: false,
                            });
                            onNavigateFromDrawer?.('assistant');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'children',
                      pageId: 'children',
                      iconId: 'children',
                      titleAr: 'الأطفال والنمو',
                      titleEn: 'Children & Growth',
                      badgeAr: `${state.kids.length} أطفال`,
                      badgeEn: `${state.kids.length} Kids`,
                      subItems: [
                        {
                          id: 'kids-profiles',
                          labelAr: 'الملفات الشخصية والهوية 3D',
                          labelEn: '3D Profiles & Avatars',
                          icon: '👶',
                          onSelect: () => {
                            onNavigateFromDrawer?.('children');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'kids-growth',
                          labelAr: 'قياسات النمو والطول والوزن',
                          labelEn: 'Growth, Height & Weight Charts',
                          icon: '📏',
                          onSelect: () => {
                            onNavigateFromDrawer?.('children');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'kids-health-vaccines',
                          labelAr: 'السجل الصحي والتطعيمات',
                          labelEn: 'Health Log & Vaccinations',
                          icon: '💉',
                          onSelect: () => {
                            onNavigateFromDrawer?.('children');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'routine',
                      pageId: 'routine',
                      iconId: 'routine',
                      titleAr: 'الروتين والمهام',
                      titleEn: 'Routines & Tasks',
                      badgeAr: `${state.tasks.filter((tItem) => tItem.done).length}/${state.tasks.length}`,
                      badgeEn: `${state.tasks.filter((tItem) => tItem.done).length}/${state.tasks.length}`,
                      subItems: [
                        {
                          id: 'routine-daily-weekly',
                          labelAr: 'المهام اليومية والأسبوعية',
                          labelEn: 'Daily & Weekly Tasks',
                          icon: '✅',
                          onSelect: () => {
                            onNavigateFromDrawer?.('routine');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'routine-healthy-lunchbox',
                          labelAr: 'أكلات صحية ولانش بوكس',
                          labelEn: 'Healthy Meals & Lunchbox',
                          icon: '🍱',
                          onSelect: () => {
                            onNavigateFromDrawer?.('routine');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'routine-play-sleep',
                          labelAr: 'وقت اللعب والنوم الهادئ',
                          labelEn: 'Playtime & Calm Sleep Routine',
                          icon: '🌙',
                          onSelect: () => {
                            onNavigateFromDrawer?.('routine');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'services',
                      pageId: 'services',
                      iconId: 'services',
                      titleAr: 'المتجر والخدمات',
                      titleEn: 'Store & Services',
                      badgeAr: '٦ أقسام',
                      badgeEn: '6 Categories',
                      subItems: [
                        {
                          id: 'store-montessori',
                          labelAr: 'ألعاب مونتيسوري وتنمية إدراك',
                          labelEn: 'Montessori & Cognitive Toys',
                          icon: '🧸',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('toys');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'store-baby-essentials',
                          labelAr: 'ملابس ومستلزمات الرضع',
                          labelEn: 'Baby Gear & Essentials',
                          icon: '🍼',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('essentials');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'store-shoes-apparel',
                          labelAr: 'أحذية وإكسسوارات وأزياء قطنية',
                          labelEn: 'Shoes, Accessories & Cotton Apparel',
                          icon: '👟',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('clothing');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'store-nurseries-schools',
                          labelAr: 'دليل الحضانات والمدارس',
                          labelEn: 'Nurseries & Schools Directory',
                          icon: '🏫',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('nursery');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'store-courses-centers',
                          labelAr: 'مراكز كورسات وأنشطة تفاعلية',
                          labelEn: 'Interactive Courses & Activity Centers',
                          icon: '🎨',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('courses');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'store-online-platforms',
                          labelAr: 'منصات ودروس أونلاين وقصص',
                          labelEn: 'Online Learning Platforms & Books',
                          icon: '💻',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('books');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'store-live-tracking',
                          labelAr: 'سلة المعاينة — لسه من غير طلبات',
                          labelEn: 'Preview basket — no orders yet',
                          icon: '🛵',
                          onSelect: () => {
                            onOpenStoreCategoryFromDrawer?.('live_tracking');
                            onNavigateFromDrawer?.('services');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'calendar',
                      pageId: 'calendar',
                      iconId: 'calendar',
                      titleAr: 'التقويم والمواعيد',
                      titleEn: 'Calendar & Appointments',
                      badgeAr: `${state.events.length} مواعيد`,
                      badgeEn: `${state.events.length} Events`,
                      subItems: [
                        {
                          id: 'cal-shared',
                          labelAr: 'التقويم المشترك ميلادي وهجري',
                          labelEn: 'Shared Gregorian & Hijri Calendar',
                          icon: '📅',
                          onSelect: () => {
                            onNavigateFromDrawer?.('calendar');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'cal-medical',
                          labelAr: 'المواعيد الطبية والتطعيمات',
                          labelEn: 'Medical & Vaccine Appointments',
                          icon: '🩺',
                          onSelect: () => {
                            onNavigateFromDrawer?.('calendar');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'cal-family-events',
                          labelAr: 'الأحداث والمناسبات العائلية',
                          labelEn: 'Family Occasions & Memories',
                          icon: '🎉',
                          onSelect: () => {
                            onNavigateFromDrawer?.('calendar');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'medical',
                      pageId: 'medical',
                      iconId: 'health',
                      titleAr: 'الصحة والرعاية الطبية',
                      titleEn: 'Health & Medical Care',
                      badgeAr: 'دليل الرعاية',
                      badgeEn: 'Care Directory',
                      subItems: [
                        {
                          id: 'med-book-doc',
                          labelAr: 'شوفوا أمثلة أطباء الأطفال والعيادات',
                          labelEn: 'See example pediatricians & clinics',
                          icon: '👨‍⚕️',
                          onSelect: () => {
                            onNavigateFromDrawer?.('medical');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'med-clinics',
                          labelAr: 'تخصصات الأطفال والتغذية والتخاطب',
                          labelEn: 'Pediatric Specialties, Nutrition & Speech',
                          icon: '🏥',
                          onSelect: () => {
                            onNavigateFromDrawer?.('medical');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'med-instant-consult',
                          labelAr: 'معلومات وإرشادات لصحة الطفل',
                          labelEn: 'Child Health Guides',
                          icon: '⚡',
                          onSelect: () => {
                            onNavigateFromDrawer?.('medical');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'media',
                      pageId: 'media',
                      iconId: 'video',
                      titleAr: 'المحتوى والفيديو',
                      titleEn: 'Media & Learning',
                      badgeAr: '9:16 ريلز',
                      badgeEn: '9:16 Reels',
                      subItems: [
                        {
                          id: 'media-guided-videos',
                          labelAr: 'فيديوهات للأم والأب — معاينة',
                          labelEn: 'Videos for parents — preview',
                          icon: '🎬',
                          onSelect: () => {
                            onNavigateFromDrawer?.('media');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'media-short-reels',
                          labelAr: 'ريلز قصيرة سريعة (٦٠ ثانية)',
                          labelEn: 'Short 60s Parenting Reels',
                          icon: '📱',
                          onSelect: () => {
                            onNavigateFromDrawer?.('media');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'media-podcast',
                          labelAr: 'قصص صوتية للعيلة — معاينة',
                          labelEn: 'Family audio stories — preview',
                          icon: '🎧',
                          onSelect: () => {
                            onNavigateFromDrawer?.('media');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'community',
                      pageId: 'community',
                      iconId: 'community',
                      titleAr: 'مجتمع الأهل',
                      titleEn: 'Parent Community',
                      badgeAr: 'تواصل وتبادل',
                      badgeEn: 'Connect & Share',
                      subItems: [
                        {
                          id: 'comm-open-chat',
                          labelAr: 'موضوعات ونقاشات الأهل',
                          labelEn: 'Open Parents Discussions',
                          icon: '💬',
                          onSelect: () => {
                            onNavigateFromDrawer?.('community');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'comm-tips',
                          labelAr: 'نصائح وتجارب الأهل — أمثلة للمعاينة',
                          labelEn: 'Parent tips & experiences — preview examples',
                          icon: '🌟',
                          onSelect: () => {
                            onNavigateFromDrawer?.('community');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'comm-safe',
                          labelAr: 'مساحة تواصل للأهل',
                          labelEn: 'Parent Community Space',
                          icon: '🛡️',
                          onSelect: () => {
                            onNavigateFromDrawer?.('community');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'chat',
                      pageId: 'chat',
                      iconId: 'messages',
                      titleAr: 'الرسائل والمحادثات',
                      titleEn: 'Messages',
                      badgeAr: 'داخلي',
                      badgeEn: 'Internal',
                      subItems: [
                        {
                          id: 'chat-parents-caregivers',
                          labelAr: 'المحادثات الداخلية بين الوالدين ومقدمي الرعاية',
                          labelEn: 'Family & Caregiver Messages',
                          icon: '👨‍👩‍👧‍👦',
                          onSelect: () => {
                            onNavigateFromDrawer?.('chat');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'chat-pediatric-consult',
                          labelAr: 'نموذج رسائل الجهات الطبية',
                          labelEn: 'Sample messages with healthcare providers',
                          icon: '🩺',
                          onSelect: () => {
                            onNavigateFromDrawer?.('chat');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'chat-family-notes',
                          labelAr: 'الملاحظات والتنبيهات العائلية السريعة',
                          labelEn: 'Pinned Family Notes & Alerts',
                          icon: '📌',
                          onSelect: () => {
                            onNavigateFromDrawer?.('chat');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'family',
                      pageId: 'family',
                      iconId: 'family',
                      titleAr: 'الأسرة والصلاحيات',
                      titleEn: 'Family & Access',
                      badgeAr: `${state.family.length} أفراد`,
                      badgeEn: `${state.family.length} Members`,
                      subItems: [
                        {
                          id: 'fam-members',
                          labelAr: 'إدارة الأفراد ومقدمي الرعاية',
                          labelEn: 'Manage Family & Caregivers',
                          icon: '👥',
                          onSelect: () => {
                            onNavigateFromDrawer?.('family');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'fam-permissions',
                          labelAr: 'الصلاحيات المخصصة لكل طفل',
                          labelEn: 'Child-Scoped Granular Permissions',
                          icon: '🔐',
                          onSelect: () => {
                            onNavigateFromDrawer?.('family');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'fam-invitations',
                          labelAr: 'الدعوات ومشاركة الرعاية',
                          labelEn: 'Invitations & care sharing',
                          icon: '📩',
                          onSelect: () => {
                            onNavigateFromDrawer?.('family');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'settings',
                      pageId: 'settings',
                      iconId: 'settings',
                      titleAr: 'الإعدادات',
                      titleEn: 'Settings',
                      badgeAr: 'اختياراتكم',
                      badgeEn: 'Your choices',
                      subItems: [
                        {
                          id: 'set-themes',
                          labelAr: 'تخصيص السمات وراحة العين',
                          labelEn: 'Theme & Eye-Comfort Customization',
                          icon: '🎨',
                          onSelect: () => {
                            onNavigateFromDrawer?.('settings');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'set-lang-city',
                          labelAr: 'اللغة، الدولة والمدينة',
                          labelEn: 'Language, Country & City',
                          icon: '📍',
                          onSelect: () => {
                            onNavigateFromDrawer?.('settings');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'set-backup-drive',
                          labelAr: 'نسخة JSON من بياناتكم',
                          labelEn: 'JSON copy of your data',
                          icon: '☁️',
                          onSelect: () => {
                            onNavigateFromDrawer?.('settings');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                    {
                      id: 'contact',
                      pageId: 'contact',
                      iconId: 'shield',
                      titleAr: 'المساعدة والتواصل',
                      titleEn: 'Help & Support',
                      badgeAr: 'الدعم',
                      badgeEn: 'Support',
                      subItems: [
                        {
                          id: 'contact-direct-page',
                          labelAr: 'نموذج ملاحظاتكم ومقترحاتكم',
                          labelEn: 'Your feedback & suggestions form',
                          icon: '✉️',
                          onSelect: () => {
                            onNavigateFromDrawer?.('contact');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'contact-whatsapp-hotline',
                          labelAr: 'قنوات التواصل والدعم',
                          labelEn: 'Contact & Support Channels',
                          icon: '📞',
                          onSelect: () => {
                            onNavigateFromDrawer?.('contact');
                            onCloseRoleModal();
                          },
                        },
                        {
                          id: 'contact-official-email',
                          labelAr: 'بيانات التواصل والدعم',
                          labelEn: 'Contact & Support Details',
                          icon: '🌐',
                          onSelect: () => {
                            onNavigateFromDrawer?.('contact');
                            onCloseRoleModal();
                          },
                        },
                      ],
                    },
                  ];

                  const query = navigationSearch.trim().toLocaleLowerCase();
                  const visibleSections = masterAccordionSections
                    .map((sec) => {
                      const groupMatches = !query || `${sec.titleAr} ${sec.titleEn}`.toLocaleLowerCase().includes(query);
                      const matchingSubItems = !query || groupMatches
                        ? sec.subItems
                        : sec.subItems.filter((sub) =>
                            `${sub.labelAr} ${sub.labelEn}`.toLocaleLowerCase().includes(query)
                          );
                      return { ...sec, subItems: matchingSubItems, matchesSearch: groupMatches || matchingSubItems.length > 0 };
                    })
                    .filter((sec) => !query || sec.matchesSearch);

                  if (visibleSections.length === 0) {
                    return (
                      <div role="status" className="rounded-2xl border border-dashed border-[var(--color-border)] p-4 text-center space-y-2">
                        <p className="text-xs font-bold text-[var(--color-muted)]">{isEn ? 'No section matches that search yet.' : 'مفيش قسم مطابق للبحث ده لسه.'}</p>
                        <button type="button" onClick={() => { setNavigationSearch(''); window.requestAnimationFrame(() => drawerSearchRef.current?.focus({ preventScroll: true })); }} className="min-h-11 px-4 rounded-xl bg-[var(--color-control-muted)] text-xs font-extrabold text-[var(--color-text)]">{isEn ? 'Show all sections' : 'عرض كل الأقسام'}</button>
                      </div>
                    );
                  }
                  return visibleSections.map((sec) => {
                    const isExpanded = Boolean(query) || expandedAccordionId === sec.id;
                    const isPageActive = activePage === sec.pageId;
                    return (
                      <div
                        key={sec.id}
                        data-testid={`slidebar-accordion-${sec.id}`}
                        className={`drawer-nav-group rounded-2xl border transition-all motion-reduce:transition-none overflow-hidden ${
                          isPageActive
                            ? 'border-[#0d9488] bg-teal-50/40 dark:bg-[#142430]'
                            : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 p-2.5 sm:p-3">
                          <button
                            type="button"
                            onClick={() => {
                              if (query) { setNavigationSearch(''); setExpandedAccordionId(sec.id); return; }
                              setExpandedAccordionId((prev) => (prev === sec.id ? '' : sec.id));
                            }}
                            aria-expanded={isExpanded}
                            aria-current={isPageActive ? 'page' : undefined}
                            aria-controls={isExpanded ? `drawer-accordion-panel-${sec.id}` : undefined}
                            className="flex-1 min-w-0 min-h-[48px] flex items-center gap-3 text-start cursor-pointer"
                          >
                            <span className="w-10 h-10 rounded-2xl bg-[var(--color-control-muted)] dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] flex items-center justify-center shrink-0">
                              {sec.id === 'assistant' ? (
                                <NekbaarAgentAvatar size={32} profile={agentProfile} />
                              ) : (
                                <ThreeDIcon id={sec.iconId} size={17} />
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="drawer-section-title text-sm font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] truncate">
                                {isEn ? sec.titleEn : sec.titleAr}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            {sec.badgeAr && (
                              <span className="px-2.5 py-1 rounded-full bg-teal-500/12 text-[#0d9488] dark:text-[#2DD4BF] text-xs font-black">
                                {isEn ? sec.badgeEn : sec.badgeAr}
                              </span>
                            )}
                            <span aria-hidden="true" className="min-w-11 min-h-11 rounded-lg bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] flex items-center justify-center text-xs font-black">
                              {isExpanded ? '⌄' : '›'}
                            </span>
                          </div>
                        </div>

                        {isExpanded && (
                          <div id={`drawer-accordion-panel-${sec.id}`} className="px-2.5 pb-2.5 pt-1 border-t border-[var(--color-border)]/60 dark:border-[#1E3646] space-y-1 bg-[var(--color-control-muted)]/35 dark:bg-[#0B131A]/60 animate-tab-enter">
                            {sec.subItems.map((sub) => (
                              <button
                                key={sub.id}
                                data-testid={`slidebar-subitem-${sub.id}`}
                                type="button"
                                onClick={sub.onSelect}
                                className="drawer-subitem w-full min-h-[48px] px-3 py-2.5 rounded-xl text-start text-[13px] font-semibold text-[var(--color-text)] dark:text-[#E2E8F0] hover:bg-[#0d9488]/10 hover:text-[var(--color-role-text)] dark:hover:text-[#5EEAD4] transition-all motion-reduce:transition-none flex items-center justify-between gap-2 cursor-pointer group"
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span className="text-sm leading-none shrink-0">{sub.icon}</span>
                                  <span className="truncate">
                                    {isEn ? sub.labelEn : sub.labelAr}
                                  </span>
                                </span>
                                <span className="text-[11px] opacity-60 group-hover:opacity-100 shrink-0">
                                  {isEn ? '→' : '←'}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>


            </div>
          </aside>
        </div>
      )}

      {/* 9. Media Reader / Video Details Modal */}
      {activeMediaModal && (
        <div
          className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMediaModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            data-family-app-modal="media" aria-hidden={topModalKey !== 'media'} inert={topModalKey !== 'media'}
            tabIndex={-1}
            aria-labelledby="mediaReaderTitle"
            className="w-full max-w-xl max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain rounded-[20px] bg-[var(--color-surface)] p-6 space-y-4 border border-[var(--color-border)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-[var(--color-muted)]">
                  {(Array.isArray(activeMediaModal.tags) ? activeMediaModal.tags : []).join(' · ')} · {lang === 'en' ? 'Suitable for ages' : 'مناسب لعمر'}{' '}
                  {activeMediaModal.ageStage === 'all' ? (lang === 'en' ? '0–8 years' : '0–8 سنوات') : `${activeMediaModal.ageStage} ${lang === 'en' ? 'years' : 'سنوات'}`}
                </div>
                <h2 id="mediaReaderTitle" className="text-xl font-bold text-[var(--color-text)] mt-1">
                  {lang === 'en' ? activeMediaModal.titleEn : activeMediaModal.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onCloseMediaModal}
                aria-label={lang === 'en' ? 'Close' : 'إغلاق'}
                className="w-11 h-11 rounded-xl bg-[var(--color-control-muted)] dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] text-lg font-black leading-none text-[var(--color-text)] flex items-center justify-center shrink-0 cursor-pointer"
              >
                ×
              </button>
            </div>

            {activeMediaModal.isSponsored && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                {lang === 'en' ? 'Ad disclosure:' : 'إفصاح إعلاني:'} {activeMediaModal.sponsorLabel || (lang === 'en' ? 'Sponsored content' : 'محتوى برعاية تجارية')}
              </div>
            )}

            <div className="space-y-3 text-sm text-[var(--color-text)] leading-relaxed">
              {(Array.isArray(lang === 'en' ? activeMediaModal.bodyEn : activeMediaModal.body) ? (lang === 'en' ? activeMediaModal.bodyEn! : activeMediaModal.body) : [lang === 'en' ? activeMediaModal.summaryEn : activeMediaModal.summary]).map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>

            <div className="pt-3 border-t border-[var(--color-border)] flex items-center justify-between">
              <span className="text-xs text-[var(--color-muted)]">
                {activeMediaModal.durationLabel} · {lang === 'en' ? 'Illustrative rating' : 'تقييم توضيحي'} {activeMediaModal.rating}/5
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 10. Rich 3D Product / Service Detail Modal */}
      {activeCommercialModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-overlay)] p-2.5 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseCommercialModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            data-family-app-modal="commercial" aria-hidden={topModalKey !== 'commercial'} inert={topModalKey !== 'commercial'}
            tabIndex={-1}
            aria-labelledby="commercialModalTitle"
            className={`w-full max-w-4xl max-h-[calc(100dvh-20px)] sm:max-h-[94dvh] overflow-y-auto overscroll-contain rounded-[26px] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl dark:border-[#1E3646] dark:bg-[#101D26] ${motionEnabled ? '' : 'nekbaar-motion-off'}`}
          >
            <style>{`
              @keyframes nekbaar-add-pop { 0% { transform: scale(1); } 45% { transform: scale(1.035); } 100% { transform: scale(1); } }
              @keyframes nekbaar-add-rise { 0% { opacity: 0; transform: translateY(6px) scale(.7); } 35% { opacity: 1; } 100% { opacity: 0; transform: translateY(-16px) scale(1); } }
              .nekbaar-add-pop { animation: nekbaar-add-pop .45s ease-out; }
              .nekbaar-add-rise { animation: nekbaar-add-rise .6s ease-out forwards; }
              .nekbaar-share-card { transition: transform .25s ease-out, box-shadow .25s ease-out; transform-style: preserve-3d; }
              @media (hover: hover) and (pointer: fine) {
                .nekbaar-share-card:hover { transform: perspective(700px) rotateX(1.5deg) rotateY(-1.5deg) translateY(-2px); }
              }
              .nekbaar-motion-off .nekbaar-share-card { transition: none !important; }
              .nekbaar-motion-off .nekbaar-share-card:hover { transform: none !important; }
              @media (prefers-reduced-motion: reduce) {
                .nekbaar-add-pop, .nekbaar-add-rise { animation: none !important; }
                .nekbaar-product-photo, .nekbaar-share-card { transform: none !important; transition: none !important; }
              }
            `}</style>
            <div className="grid lg:grid-cols-[1.04fr_.96fr]">
              <div className="space-y-3 bg-[#F4F7F7] p-3 sm:p-5 dark:bg-[#0B1820]">
                <div
                  onPointerMove={handleProductPhotoTilt}
                  onPointerLeave={() => { if (tiltFrameRef.current !== null) { window.cancelAnimationFrame(tiltFrameRef.current); tiltFrameRef.current = null; } setProductPhotoTilt(null); }}
                  className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[20px] border border-slate-200/80 bg-white dark:border-[#1E3646] dark:bg-[#142430]"
                >
                  {activeCommercialPhoto ? (
                    <img src={activeCommercialPhoto} alt={lang === 'en' ? activeCommercialModal.nameEn : activeCommercialModal.name} loading="lazy" decoding="async" style={{ transform: productPhotoTransform }} className="nekbaar-product-photo h-full w-full object-contain p-3 transition-transform duration-200 ease-out motion-reduce:transition-none sm:p-5" />
                  ) : (
                    <div style={{ transform: productPhotoTransform }} className="nekbaar-product-photo text-7xl transition-transform duration-200 ease-out motion-reduce:transition-none">{activeCommercialModal.emoji || '🧸'}</div>
                  )}
                  {commercialPhotos.length > 1 && (
                    <>
                      <button type="button" onClick={() => setActiveCommercialPhotoIndex((index) => (index - 1 + commercialPhotos.length) % commercialPhotos.length)} aria-label={lang === 'en' ? 'Previous photo' : 'الصورة السابقة'} className="absolute start-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-white/90 text-lg font-black text-slate-800 shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">‹</button>
                      <button type="button" onClick={() => setActiveCommercialPhotoIndex((index) => (index + 1) % commercialPhotos.length)} aria-label={lang === 'en' ? 'Next photo' : 'الصورة التالية'} className="absolute end-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-white/90 text-lg font-black text-slate-800 shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">›</button>
                      <span role="status" aria-live="polite" aria-label={lang === 'en' ? `Photo ${Math.min(activeCommercialPhotoIndex, commercialPhotos.length - 1) + 1} of ${commercialPhotos.length}` : `الصورة ${Math.min(activeCommercialPhotoIndex, commercialPhotos.length - 1) + 1} من ${commercialPhotos.length}`} className="absolute bottom-3 end-3 rounded-full bg-slate-950/80 px-2.5 py-1 text-[11px] font-bold text-white">{Math.min(activeCommercialPhotoIndex, commercialPhotos.length - 1) + 1} / {commercialPhotos.length}</span>
                    </>
                  )}
                </div>
                {commercialPhotos.length > 1 && (
                  <div role="group" className="flex items-center gap-2 overflow-x-auto overscroll-x-contain pb-1" aria-label={isEn ? 'Product photos' : 'صور المنتج'}>
                    {commercialPhotos.map((photo, index) => (
                      <button key={photo} type="button" onClick={() => setActiveCommercialPhotoIndex(index)} aria-label={isEn ? 'Show photo ' + (index + 1) : 'عرض الصورة ' + (index + 1)} aria-pressed={activeCommercialPhotoIndex === index} className={'h-[62px] w-[62px] shrink-0 overflow-hidden rounded-xl border-2 bg-white transition-all dark:bg-[#142430] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] ' + (activeCommercialPhotoIndex === index ? 'border-teal-600 ring-2 ring-teal-500/20' : 'border-slate-200 dark:border-slate-700')}>
                        <img src={photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
                {!activeCommercialModal.isDemoData && !hasExactCommercialPhotos && (
                  <p className="px-1 text-[11px] leading-5 text-[var(--color-muted)]">
                    {isEn ? 'The seller has not uploaded actual product photos yet.' : 'البائع لسه مرفعش صور المنتج الفعلية.'}
                  </p>
                )}
              </div>

              <div className="flex min-w-0 flex-col p-4 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 id="commercialModalTitle" title={commercialDisplayTitle !== commercialFullTitle ? commercialFullTitle : undefined} className="text-xl font-black leading-snug text-[var(--color-text)] break-words sm:text-2xl">{commercialDisplayTitle}</h2>
                    {commercialDisplayTitle !== commercialFullTitle && <p className="mt-1 break-words text-xs font-semibold leading-5 text-[var(--color-muted)]">{lang === 'en' ? 'Full name: ' : 'الاسم الكامل: '}{commercialFullTitle}</p>}
                    {(activeCommercialModal.isDemoData || activeCommercialModal.isSponsored) && <span className="mt-2 inline-flex max-w-full break-words rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold leading-4 text-amber-900 dark:bg-[#3A2A17] dark:text-amber-200">{activeCommercialModal.isDemoData
                      ? (lang === 'en'
                        ? `Demo listing · illustrative price & photos${activeCommercialModal.isSponsored ? ' · example paid ad' : ''}`
                        : `عرض تجريبي · السعر والصور توضيحية${activeCommercialModal.isSponsored ? ' · مثال إعلان ممول' : ''}`)
                      : (lang === 'en' ? 'Paid promotion' : 'إعلان ممول')}</span>}
                  </div>
                  <button type="button" onClick={onCloseCommercialModal} aria-label={lang === 'en' ? 'Close' : 'إغلاق'} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-control-muted)] text-xl font-bold text-[var(--color-text)] transition hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] dark:hover:bg-slate-700">×</button>
                </div>

                <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-2xl font-black tabular-nums text-[var(--color-text)]">{formatCurrency(convertCatalogPrice(activeCommercialModal.priceEGP, activeCommercialModal.priceSAR, state.currency), state.currency, state.language)}</span>
                  {(activeCommercialModal.providerName || activeCommercialModal.sellerName) && <span className="min-w-0 break-words text-[11px] leading-4 text-[var(--color-muted)]">{activeCommercialModal.isDemoData ? (activeCommercialModal.kind === 'service' ? (lang === 'en' ? 'Sample provider: ' : 'مقدم خدمة توضيحي: ') : (lang === 'en' ? 'Sample seller: ' : 'بائع توضيحي: ')) : activeCommercialModal.kind === 'service' ? (lang === 'en' ? 'Provider: ' : 'مقدم الخدمة: ') : (lang === 'en' ? 'Seller: ' : 'البائع: ')}{locText(activeCommercialModal.providerName || activeCommercialModal.sellerName || '', lang)}</span>}
                </div>
                {(activeCommercialModal.ageRange || activeCommercialModal.ageStage) && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-label={lang === 'en' ? 'Suitable age' : 'العمر المناسب'}>
                    {(activeCommercialModal.ageRange || activeCommercialModal.ageStage) && (
                      <span className="inline-flex min-h-8 items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-extrabold leading-4 text-amber-800 dark:text-amber-300">
                        <span aria-hidden="true">👶</span>
                        {lang === 'en' ? 'Age: ' : 'العمر المناسب: '}
                        {activeCommercialModal.ageRange || (activeCommercialModal.ageStage === 'all' ? (lang === 'en' ? 'All ages' : 'كل الأعمار') : `${activeCommercialModal.ageStage?.replace('-', '–')} ${lang === 'en' ? 'years' : 'سنوات'}`)}
                      </span>
                    )}
                  </div>
                )}
                {activeCommercialModal.variants && activeCommercialModal.variants.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <p id="commercial-variant-label" className="text-xs font-extrabold text-[var(--color-text)]">{lang === 'en' ? 'Choose a size or option' : 'اختار المقاس أو الاختيار'}</p>
                    <div role="group" aria-labelledby="commercial-variant-label" className="flex flex-wrap gap-2">
                      {activeCommercialModal.variants.map((variant) => (
                        <button key={variant} type="button" onClick={() => { if (!productJustAdded) onSelectModalVariant(variant); }} aria-disabled={productJustAdded || undefined} aria-pressed={selectedModalVariant === variant} className={`min-h-11 min-w-11 max-w-full break-words rounded-xl border px-3.5 py-2 text-xs font-extrabold leading-4 transition ${motionEnabled ? 'active:scale-95' : ''} motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] ${selectedModalVariant === variant ? 'border-teal-700 bg-teal-50 text-teal-900 ring-2 ring-teal-500/15 dark:bg-teal-950/30 dark:text-teal-100' : 'border-[var(--color-border)] bg-[var(--color-control-bg)] text-[var(--color-text)] hover:border-teal-600'}`}>{selectedModalVariant === variant ? '✓ ' : ''}{locText(variant, lang)}</button>
                      ))}
                    </div>
                  </div>
                )}

                  {commercialNeeds.length > 0 && activeCommercialModal.kind !== 'service' && (
                    <div className="mt-4 space-y-2 rounded-2xl border border-teal-100 bg-teal-50/60 p-3 dark:border-teal-900/60 dark:bg-teal-950/20">
                      <p className="text-xs font-extrabold leading-5 text-teal-950 dark:text-teal-50">
                        {isEn ? 'Linked to a stage need' : 'مرتبط باحتياج مرحلة'}
                        {commercialNeedRelevantNow ? (isEn ? ' for your child’s current stage' : ' مناسب لمرحلة طفلكم الحالية') : ''}
                        {': '}{commercialNeeds.map((need) => isEn ? need.titleEn : need.titleAr).join(isEn ? ', ' : '، ')}
                      </p>
                      {commercialNeedsSizeConfirm && (
                        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-extrabold leading-5 text-[var(--color-text)]">
                          <input
                            type="checkbox"
                            checked={commercialSizeConfirmed}
                            onChange={(event) => setSizeConfirmedKey(event.target.checked ? commercialSizeConfirmKey : '')}
                            className="h-5 w-5 shrink-0 accent-[#0f766e]"
                          />
                          {isEn
                            ? 'I confirmed the current size / age range before adding to the cart'
                            : 'أكدت المقاس الحالي أو الفئة العمرية قبل الإضافة للسلة'}
                        </label>
                      )}
                    </div>
                  )}
                  {activeCommercialModal.kind !== 'service' && (
                    <p role="status" className="mt-3 rounded-xl bg-teal-500/[0.07] px-3 py-2 text-xs font-bold leading-5 text-teal-900 dark:text-teal-100">
                      {selectedModalVariant
                        ? (lang === 'en'
                          ? `Your pick: ${locText(selectedModalVariant, lang)} — it will sit on its own cart line.`
                          : `اختيارك: ${locText(selectedModalVariant, lang)} — هيبقى في سطر لوحده في السلة.`)
                        : activeCommercialModal.variants && activeCommercialModal.variants.length > 0
                          ? (lang === 'en' ? 'No size/option picked yet — check the choices above before adding.' : 'لسه مخترتش مقاس أو اختيار، بص على الاختيارات اللي فوق قبل الإضافة.')
                          : (lang === 'en' ? 'Ready to add — you can change the quantity in your cart.' : 'جاهز للإضافة، وتقدر تغيّر العدد من السلة.')}
                    </p>
                  )}
                  <div className="mt-4 space-y-2">
                    {productJustAdded && activeCommercialModal.kind !== 'service' && (
                      <NekbaarAgentMoment
                        kind="success"
                        profile={agentProfile}
                        language={lang === 'en' ? 'en' : 'ar'}
                        message={lang === 'en' ? 'Yay, it is in your cart ♥' : 'يا سلام، بقت في سلتك ♥'}
                      />
                    )}
                    {activeCommercialModal.kind === 'service' ? (
                      <>
                        <button type="button" onClick={() => { if (!onceBriefly('book', 1500)) return; onBookService(activeCommercialModal); onCloseCommercialModal(); }} className="min-h-12 w-full break-words rounded-xl bg-[#0f766e] px-5 py-3 text-sm font-extrabold leading-5 text-white transition hover:bg-[#115e59] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] motion-reduce:transition-none">{lang === 'en' ? 'Try booking' : 'جرّب الحجز'}</button>
                        <p className="text-center text-[11px] font-bold leading-5 text-[var(--color-muted)]">{lang === 'en' ? 'Preview only — no real booking, payment or appointment is made here.' : 'دي تجربة للمعاينة بس — مفيش حجز أو دفع أو موعد فعلي بيتم هنا.'}</p>
                      </>
                    ) : (
                      <button
                        type="button"
                        aria-disabled={productJustAdded || (commercialNeedsSizeConfirm && !commercialSizeConfirmed)}
                        onClick={() => {
                          if (productJustAdded || (commercialNeedsSizeConfirm && !commercialSizeConfirmed)) return;
                          if (!onceBriefly('add-cart', 1500)) return;
                          // The chosen size travels with the item, so the cart
                          // keeps each size on its own line.
                          onAddToCart(activeCommercialModal, selectedModalVariant);
                          const openCart = () => {
                            productAddedTimerRef.current = null;
                            // نافذة تانية طلعت فوق المنتج في مهلة التأكيد:
                            // ما نقفلش من تحتها ولا نفتح السلة فوقها.
                            if (topModalKeyRef.current !== 'commercial' || externalModalAboveFamily()) {
                              setProductJustAdded(false);
                              return;
                            }
                            onCloseCommercialModal();
                            onOpenCartFromDrawer();
                            window.dispatchEvent(new Event('nekbaar:open-cart'));
                          };
                          // تأكيد قصير يتشاف ويتسمع، والحركة نفسها بتقف
                          // مع prefers-reduced-motion جوه الأفاتار والزر.
                          setProductJustAdded(true);
                          productAddedTimerRef.current = window.setTimeout(
                            openCart,
                            motionAllowed() ? 720 : 520,
                          );
                        }}
                        className={`relative min-h-12 w-full break-words rounded-xl bg-[#0f766e] px-5 py-3 text-sm font-extrabold leading-5 text-white transition hover:bg-[#115e59] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] ${productJustAdded ? `${motionEnabled ? 'nekbaar-add-pop' : ''} cursor-default` : ''}`}
                      >
                        {productJustAdded && motionEnabled && (
                          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-1 flex justify-center gap-3 text-xs">
                            <span className="nekbaar-add-rise">✦</span>
                            <span className="nekbaar-add-rise" style={{ animationDelay: '90ms' }}>●</span>
                            <span className="nekbaar-add-rise" style={{ animationDelay: '180ms' }}>✦</span>
                          </span>
                        )}
                        {productJustAdded
                          ? (lang === 'en' ? 'Added ✓ Opening your cart…' : 'اتضافت ✓ بنفتح سلتك…')
                          : (lang === 'en' ? 'Add to cart & continue' : 'أضف للسلة وكمّل')}
                      </button>
                    )}
                    {activeCommercialModal.kind !== 'service' && (
                      <p className="text-center text-[11px] font-bold leading-5 text-[var(--color-muted)]">
                        {commercialNeedsSizeConfirm && !commercialSizeConfirmed
                          ? (isEn ? 'Confirm the size above first — adding to the cart is not a purchase.' : 'أكدوا المقاس اللي فوق الأول، والإضافة للسلة مش شراء.')
                          : (isEn ? 'Adding to the cart is not a purchase — review and finish whenever you are ready.' : 'الإضافة للسلة مش شراء، راجعوا وكمّلوا وقت ما تحبوا.')}
                      </p>
                    )}
                    <button type="button" onClick={() => { if (productJustAdded || !onceBriefly('quick-wish', 1500)) return; onQuickAddWish(activeCommercialModal.name, activeCommercialModal.priceEGP, activeCommercialModal.priceSAR, activeCommercialModal.emoji); onCloseCommercialModal(); }} className="min-h-11 w-full rounded-xl px-4 py-2 text-xs font-bold text-[var(--color-muted)] transition hover:text-[#0d9488] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">{lang === 'en' ? '♡ Save' : '♡ أضف للأمنيات'}</button>
                    <button type="button" aria-expanded={productShareOpen} onClick={() => { setProductShareOpen((open) => !open); setParentApprovedShare(false); setShareFeedback(''); }} className="min-h-11 w-full rounded-xl px-4 py-2 text-xs font-bold text-[var(--color-muted)] transition hover:text-[#0d9488] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]"><span aria-hidden="true">↗</span> {lang === 'en' ? 'Share safely' : 'شارك بأمان'}</button>
                    {productShareOpen && (
                      <div className="space-y-2.5 pt-1">
                        <div className="nekbaar-share-card rounded-2xl border border-teal-100 bg-teal-50/70 p-3 text-center shadow-sm dark:border-teal-900/60 dark:bg-teal-950/20">
                          <p className="text-[11px] font-black text-teal-800 dark:text-teal-200">{lang === 'en' ? 'A little Nekbaar moment' : 'لحظة صغيرة من نكبر'} <span aria-hidden="true" className="text-[#e86a3d]">♥</span></p>
                          <p className="mt-1 break-words text-sm font-extrabold leading-6 text-[var(--color-text)]">{commercialDisplayTitle}</p>
                          <p className="mt-1 text-xs font-semibold leading-5 text-[var(--color-muted)]">{lang === 'en' ? 'A family pick we wanted to share with you.' : 'اختيار عائلي حبّينا نشاركه معاكم.'}</p>
                        </div>
                        <p className="text-[11px] font-semibold leading-5 text-[var(--color-muted)]">{lang === 'en' ? 'No price, rating or child details on this card. Nothing is posted automatically.' : 'البطاقة من غير سعر ولا تقييم ولا بيانات طفل، ومفيش نشر تلقائي.'}</p>
                        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-extrabold leading-5 text-[var(--color-text)]">
                          <input type="checkbox" checked={parentApprovedShare} onChange={(event) => setParentApprovedShare(event.target.checked)} className="h-5 w-5 shrink-0 accent-[#0f766e]" />
                          {lang === 'en' ? 'I am the parent and I approve copying this text' : 'أنا ولي الأمر وموافق على نسخ النص ده'}
                        </label>
                        <label className="block text-[11px] font-bold text-[var(--color-muted)]">
                          {lang === 'en' ? 'Card text' : 'نص البطاقة'}
                          <textarea readOnly rows={3} value={productShareText} className="mt-1 w-full resize-none rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-2.5 py-2 text-xs font-semibold leading-5 text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]" />
                        </label>
                        <button type="button" disabled={!parentApprovedShare} onClick={copyProductShareText} className="min-h-11 w-full rounded-xl bg-[#0f766e] px-3 text-xs font-extrabold text-white transition hover:bg-[#115e59] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488]">{lang === 'en' ? 'Copy card text' : 'انسخ نص البطاقة'}</button>
                        {shareFeedback && <p role="status" aria-live="polite" className="text-[11px] font-bold leading-5 text-teal-800 dark:text-teal-200">{shareFeedback}</p>}
                      </div>
                    )}
                  </div>
                <details className="group mt-2 border-t border-[var(--color-border)]">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 py-2 text-xs font-extrabold text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d9488] [&::-webkit-details-marker]:hidden">
                    <span>{lang === 'en' ? 'Details and specifications' : 'التفاصيل والمواصفات'}</span>
                    <span aria-hidden="true" className={`text-[var(--color-muted)] transition-transform motion-reduce:transition-none ${motionEnabled ? 'group-open:rotate-180' : ''}`}>⌄</span>
                  </summary>
                  <div className="pb-2">
                <p className="break-words text-[13px] leading-7 text-[var(--color-muted)]">{lang === 'en' && activeCommercialModal.descriptionEn ? activeCommercialModal.descriptionEn : activeCommercialModal.description}</p>

                {activeCommercialModal.kind === 'service' && (
                  <div className="mt-3">
                    <div className="mb-2 text-xs font-black text-teal-900 dark:text-[#A5F3FC]">{lang === 'en' ? 'Service details' : 'تفاصيل الخدمة'}</div>
                    <div className="flex flex-wrap gap-2 text-[11px] font-bold leading-4 text-[var(--color-muted)]">
                      <span className="rounded-lg bg-white px-2.5 py-2 dark:bg-[#101D26]">⏱ {activeCommercialModal.serviceDurationMinutes ? `${activeCommercialModal.serviceDurationMinutes} ${lang === 'en' ? 'minutes' : 'دقيقة'}` : (lang === 'en' ? 'Duration by agreement' : 'المدة حسب الاتفاق')}</span>
                      {activeCommercialModal.bookingRequired && <span className="rounded-lg bg-white px-2.5 py-2 dark:bg-[#101D26]">📅 {lang === 'en' ? 'Appointment needed' : 'محتاج تحديد موعد'}</span>}
                      {activeCommercialModal.fulfillmentMode && <span className="rounded-lg bg-white px-2.5 py-2 dark:bg-[#101D26]">{activeCommercialModal.fulfillmentMode === 'online' ? (lang === 'en' ? 'Online' : 'عن بُعد') : activeCommercialModal.fulfillmentMode === 'at_home' ? (lang === 'en' ? 'At home' : 'في المنزل') : activeCommercialModal.fulfillmentMode === 'onsite' ? (lang === 'en' ? 'At provider location' : 'في مقر مقدم الخدمة') : activeCommercialModal.fulfillmentMode === 'digital' ? (lang === 'en' ? 'Digital service' : 'خدمة رقمية') : activeCommercialModal.fulfillmentMode === 'pickup' ? (lang === 'en' ? 'Pickup' : 'استلام') : (lang === 'en' ? 'Delivery' : 'توصيل')}</span>}
                    </div>
                  </div>
                )}

                {activeCommercialModal.kind !== 'service' && (
                  <div className="mt-3 grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-4 gap-y-2">
                    {activeCommercialModal.partnerBrand && <div className="py-1"><div className="text-[11px] text-[var(--color-muted)]">{lang === 'en' ? 'Brand' : 'العلامة التجارية'}</div><div className="mt-1 break-words text-xs font-extrabold text-[var(--color-text)]">{activeCommercialModal.partnerBrand}</div></div>}
                    {!activeCommercialModal.isDemoData && activeCommercialModal.deliveryEstimateAr && <div className="py-1"><div className="text-[11px] text-[var(--color-muted)]">{lang === 'en' ? 'Delivery estimate' : 'موعد التوصيل'}</div><div className="mt-1 text-xs font-extrabold text-[var(--color-text)]">{lang === 'en' ? activeCommercialModal.deliveryEstimateEn || activeCommercialModal.deliveryEstimateAr : activeCommercialModal.deliveryEstimateAr}</div></div>}
                    {!activeCommercialModal.isDemoData && activeCommercialModal.fulfillmentMode && <div className="py-1"><div className="text-[11px] text-[var(--color-muted)]">{lang === 'en' ? 'Fulfillment' : 'طريقة الاستلام'}</div><div className="mt-1 text-xs font-extrabold text-[var(--color-text)]">{activeCommercialModal.fulfillmentMode === 'pickup' ? (lang === 'en' ? 'Pickup' : 'استلام') : activeCommercialModal.fulfillmentMode === 'shipping' ? (lang === 'en' ? 'Shipping' : 'توصيل') : activeCommercialModal.fulfillmentMode === 'digital' ? (lang === 'en' ? 'Digital' : 'رقمي') : activeCommercialModal.fulfillmentMode === 'online' ? (lang === 'en' ? 'Online' : 'عن بُعد') : activeCommercialModal.fulfillmentMode === 'at_home' ? (lang === 'en' ? 'At home' : 'في المنزل') : (lang === 'en' ? 'At provider location' : 'في مقر مقدم الخدمة')}</div></div>}
                  </div>
                )}

                {activeCommercialModal.specificationsAr && activeCommercialModal.specificationsAr.length > 0 && (
                  <div className="mt-3">
                    <div className="mb-2 text-xs font-black text-[var(--color-text)]">{activeCommercialModal.isDemoData ? (lang === 'en' ? 'Illustrative specifications' : 'مواصفات توضيحية') : (lang === 'en' ? 'Seller-provided specifications' : 'المواصفات كما قدمها البائع')}</div>
                    <ul className="space-y-1.5 text-[11px] leading-5 text-[var(--color-muted)]">
                      {(lang === 'en' ? activeCommercialModal.specificationsEn || activeCommercialModal.specificationsAr : activeCommercialModal.specificationsAr).map((spec, index) => <li key={index} className="flex gap-2"><span aria-hidden="true" className="shrink-0 text-teal-700 dark:text-teal-300">✓</span><span className="min-w-0 break-words">{spec}</span></li>)}
                    </ul>
                  </div>
                )}

                    <p className="mt-3 text-[11px] leading-5 text-[var(--color-muted)]">{activeCommercialModal.isDemoData ? (lang === 'en' ? 'Demo details only — not from a real seller, and no order, payment or delivery happens here.' : 'دي تفاصيل تجريبية للتوضيح، مش من بائع فعلي، ومفيش طلب أو دفع أو توصيل بيحصل هنا.') : (lang === 'en' ? 'This information comes from the seller/provider as provided; check age, safety and returns before ordering.' : 'المعلومات دي من البائع أو مقدم الخدمة زي ما قدمها؛ راجع العمر والسلامة والاسترجاع قبل ما تطلب.')}</p>
                  </div>
                </details>

              </div>
            </div>
          </div>
        </div>
      )}

      {/* 11. Confirm Reset All Data Modal */}
      {confirmResetModal && (
        <div className="fixed inset-0 z-50 bg-[var(--color-overlay)] flex items-center justify-center p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            data-family-app-modal="reset" aria-hidden={topModalKey !== 'reset'} inert={topModalKey !== 'reset'}
            tabIndex={-1}
            aria-labelledby="resetModalTitle" aria-describedby="resetModalDescription"
            className="w-full max-w-md max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain rounded-[20px] bg-[var(--color-surface)] dark:bg-[#101D26] p-5 space-y-4 border border-[var(--color-border)] dark:border-[#1E3646]"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 id="resetModalTitle" className="text-lg font-bold text-[var(--color-text)]">
                {isEn ? 'Clear local data and reset?' : 'مسح البيانات المحلية وإعادة الضبط؟'}
              </h2>
              <button
                type="button"
                onClick={onCloseConfirmResetModal}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="w-11 h-11 rounded-xl bg-[var(--color-control-muted)] dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] text-lg font-black leading-none text-[var(--color-text)] flex items-center justify-center shrink-0 cursor-pointer"
              >
                ×
              </button>
            </div>
            <p id="resetModalDescription" className="text-sm leading-relaxed text-[var(--color-muted)]">
              {isEn ? 'Saved changes in this browser will be cleared and the account defaults restored. Export a backup first if you want to keep your data.' : 'سيتم مسح التعديلات المحفوظة في هذا المتصفح واستعادة الإعدادات الافتراضية للحساب. يُنصح بتصدير نسخة احتياطية أولًا إذا كنت ترغب في الاحتفاظ ببياناتك.'}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCloseConfirmResetModal}
                className="min-h-11 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-[var(--color-text)]"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
              <button
                type="button"
                onClick={() => { if (onceBriefly('reset', 2000)) onResetAllData(); }}
                className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 text-white"
              >
                {isEn ? 'Yes, reset' : 'نعم، أعد الضبط'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
