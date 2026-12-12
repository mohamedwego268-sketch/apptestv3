import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LanguageCode } from '../domain/familySpaceCore';
import { NEKBAAR_FOCUS_RING } from './DesignSystem';
import {
  NekbaarAgentAvatar,
  NekbaarAgentMoment,
  useNekbaarAgentProfile,
  useNekbaarDialogFocus,
} from './NekbaarAgentAvatar';

export interface SectionQuickAction {
  id: string;
  labelAr: string;
  labelEn: string;
  icon?: string;
  badge?: string | number;
  active?: boolean;
  tone?: 'teal' | 'orange' | 'indigo' | 'rose' | 'neutral';
  closeOnSelect?: boolean;
  onClick: () => void;
}

export interface SectionToolsDrawerProps {
  language: LanguageCode;
  sectionId: string;
  titleAr?: string;
  titleEn?: string;
  subtitleAr?: string;
  subtitleEn?: string;
  /** Optional active filter/sort count badge shown on the compact trigger button */
  badgeCount?: number;
  /** معنى العدد لما ما يكونش فلاتر مفعّلة (مثلًا إشعارات غير مقروءة). */
  badgeCountLabelAr?: string;
  badgeCountLabelEn?: string;
  /** Optional quick action chips rendered inside the slide-over drawer */
  quickActions?: SectionQuickAction[];
  /** Optional shopping cart item count; when onOpenCart is provided, renders a cart shortcut inside the drawer and badge on trigger */
  cartItemCount?: number;
  /** Optional callback to open the shopping cart modal or navigate to the store cart */
  onOpenCart?: () => void;
  /** Optional unified search bar inside the drawer */
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholderAr?: string;
  searchPlaceholderEn?: string;
  /** Optional clear/reset callback for filters inside the drawer */
  onResetFilters?: () => void;
  hasActiveFilters?: boolean;
  /** Custom section-specific filter/sort/tool controls rendered inside the drawer body */
  children?: React.ReactNode;
}

const TONE_CLASSES: Record<NonNullable<SectionQuickAction['tone']>, string> = {
  teal:
    'border-[#0d9488]/30 bg-teal-500/10 text-[#0f766e] dark:text-[#2DD4BF] hover:bg-[#0f766e] hover:text-white',
  orange:
    'border-[#EA580C]/30 bg-orange-500/10 text-[#EA580C] dark:text-[#FDBA74] hover:bg-[#EA580C] hover:text-white',
  indigo:
    'border-sky-700/30 bg-sky-500/10 text-sky-800 dark:text-sky-200 hover:bg-sky-700 hover:text-white',
  rose:
    'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white',
  neutral:
    'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] hover:border-[#0d9488]',
};

/**
 * Sections where the shopping cart must NEVER be displayed:
 * - 'community' (Parents Community / مجتمع الآباء والأمهات)
 * - 'settings' / 'account' / 'family' (Account & Settings / الحساب والإعدادات)
 */
const CART_EXCLUDED_SECTION_IDS = new Set(['community', 'settings', 'account', 'family']);

export const SectionToolsDrawer: React.FC<SectionToolsDrawerProps> = ({
  language,
  sectionId,
  titleAr = 'أدوات القسم',
  titleEn = 'Section tools',
  subtitleAr = 'الفلاتر والفرز والاختصارات السريعة',
  subtitleEn = 'Filters, sorting & quick actions',
  badgeCount = 0,
  badgeCountLabelAr,
  badgeCountLabelEn,
  quickActions = [],
  cartItemCount = 0,
  onOpenCart,
  searchValue,
  onSearchChange,
  searchPlaceholderAr = 'ابحث داخل هذا القسم...',
  searchPlaceholderEn = 'Search in this section...',
  onResetFilters,
  hasActiveFilters = false,
  children,
}) => {
  const isEn = language === 'en';
  const showCartInSection = Boolean(onOpenCart) && !CART_EXCLUDED_SECTION_IDS.has(sectionId);
  const [open, setOpen] = useState(false);
  const [justReset, setJustReset] = useState(false);
  const drawerTitleId = useId();
  const drawerSubtitleId = useId();
  // معرّفات فريدة لكل نسخة درج — نفس القسم ممكن يظهر أكتر من مرة في الصفحة.
  const drawerId = useId();
  const searchInputId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  // حضور الشخصيتين من السياق المشترك — من غير فرض دور، وإيقاف الحركة بيسري.
  const { profile: agentProfile, motionEnabled } = useNekbaarAgentProfile();

  // لحظة «رجعنا للبداية» مؤقتة: ما تفضلش معلّقة بعد ما المستخدم يغيّر
  // بحث/فلتر تاني، ولا تحجب وش الهيدر طول ما الدرج مفتوح.
  useEffect(() => {
    if (!justReset) return undefined;
    const timer = window.setTimeout(() => setJustReset(false), 4000);
    return () => window.clearTimeout(timer);
  }, [justReset]);

  const closeDrawer = () => {
    setOpen(false);
    setJustReset(false);
    // إرجاع التركيز لزرار الفتح بيحصل من خطاف الحبس، من غير سرقة
    // لو إجراء سريع فتح مودال تاني مكان الدرج.
  };

  // حبس تركيز + Escape + تركيز أولي على الإغلاق + إرجاع لزرار الفتح.
  const drawerRef = useNekbaarDialogFocus<HTMLElement>({
    open,
    onEscape: closeDrawer,
    initialFocus: 'first',
  });

  // جرعة حضور واحدة: لو فيه لحظة نجاح/فراغ تحت، وش الهيدر يهدى ويختفي.
  const showMoment =
    justReset ||
    (typeof onSearchChange !== 'function' && quickActions.length === 0 && !children);

  const safeBadgeCount = Number.isFinite(badgeCount) ? Math.max(0, Math.floor(badgeCount)) : 0;
  const safeCartItemCount = Number.isFinite(cartItemCount)
    ? Math.max(0, Math.floor(cartItemCount))
    : 0;
  const effectiveBadgeCount =
    safeBadgeCount + (hasActiveFilters ? 1 : 0) + (searchValue && searchValue.trim() ? 1 : 0);

  // نفس المكوّن اتعاد استخدامه لقسم تاني: درج القسم القديم ونجاحه
  // ما يفضلوش مفتوحين فوق أدوات قسم جديد.
  // قبل الرسم مش بعده: أدوات القسم الجديد ما تلمعش لحظة جوه درج قديم مفتوح.
  const [previousSectionId, setPreviousSectionId] = useState(sectionId);
  if (previousSectionId !== sectionId) {
    setPreviousSectionId(sectionId);
    setOpen(false);
    setJustReset(false);
  }

  return (
    <div
      data-testid={`section-tools-bar-${sectionId}`}
      dir={isEn ? 'ltr' : 'rtl'}
      className="flex items-center justify-between gap-2"
    >
      {/* Compact, refined section toolbar trigger */}
      <button
        ref={triggerRef}
        type="button"
        id={`section-tools-open-btn-${sectionId}-${drawerId.replace(/[^a-zA-Z0-9_-]/g, '')}`}
        data-testid="section-tools-open-btn"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={drawerId}
        aria-label={`${isEn ? titleEn : titleAr}${
          effectiveBadgeCount > 0
            ? isEn
              ? `, ${effectiveBadgeCount} ${badgeCountLabelEn || 'active'}`
              : `، ${effectiveBadgeCount} ${badgeCountLabelAr || 'مفعّلة'}`
            : ''
        }${
          showCartInSection && safeCartItemCount > 0
            ? isEn
              ? `, cart ${safeCartItemCount}`
              : `، السلة ${safeCartItemCount}`
            : ''
        }`}
        className={`group inline-flex items-center gap-1.5 min-h-11 min-w-11 px-3 py-2 rounded-[14px] ${NEKBAAR_FOCUS_RING} border border-slate-200/85 dark:border-[#1E3646] bg-white/95 dark:bg-[#101D26]/95 hover:border-[#0d9488]/60 hover:bg-teal-50/40 dark:hover:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] text-xs font-extrabold shadow-2xs transition-colors motion-reduce:transition-none cursor-pointer ${motionEnabled ? '' : 'nk-agent-still'}`}
      >
        <span
          aria-hidden="true"
          className={`w-6 h-6 rounded-[10px] bg-teal-500/12 dark:bg-teal-400/15 text-[#0d9488] dark:text-[#2DD4BF] inline-flex items-center justify-center shrink-0 transition-transform motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${motionEnabled ? 'group-hover:scale-105' : ''}`}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="8" y1="12" x2="20" y2="12" />
            <line x1="4" y1="18" x2="16" y2="18" />
            <circle cx="6" cy="6" r="2" fill="currentColor" />
            <circle cx="14" cy="12" r="2" fill="currentColor" />
            <circle cx="18" cy="18" r="2" fill="currentColor" />
          </svg>
        </span>
        <span className="tracking-tight leading-none">{isEn ? titleEn : titleAr}</span>
        {effectiveBadgeCount > 0 && (
          <span
            data-testid="section-tools-active-badge"
            title={isEn ? badgeCountLabelEn : badgeCountLabelAr}
            className="min-w-[18px] h-[18px] px-1 rounded-md bg-[#0f766e] text-white text-[11px] leading-none font-black inline-flex items-center justify-center tabular-nums leading-none"
          >
            {effectiveBadgeCount}
          </span>
        )}
        {showCartInSection && safeCartItemCount > 0 && (
          <span
            data-testid="section-tools-trigger-cart-badge"
            className="inline-flex items-center gap-0.5 px-1.5 h-[18px] rounded-md bg-[#EA580C]/12 text-[#c2410c] dark:text-[#FDBA74] text-[11px] font-black tabular-nums leading-none"
          >
            <span aria-hidden="true" className="text-xs">🛒</span>
            <span>{safeCartItemCount}</span>
          </span>
        )}
      </button>

      {/* Slide-Over Tools Drawer rendered via Portal */}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`nk-agent-motion fixed inset-0 z-[1300] flex justify-end bg-slate-950/45 backdrop-blur-[2px] animate-fade-in motion-reduce:animate-none ${motionEnabled ? '' : 'nk-agent-still'}`}
            dir={isEn ? 'ltr' : 'rtl'}
            onClick={(e) => {
              if (e.target === e.currentTarget) closeDrawer();
            }}
          >
            <aside
              ref={drawerRef}
              tabIndex={-1}
              id={drawerId}
              data-testid="section-tools-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby={drawerTitleId}
              aria-describedby={drawerSubtitleId}
              className="relative w-[min(86vw,340px)] max-w-[340px] h-full bg-[var(--color-surface)] dark:bg-[#101D26] border-s border-[var(--color-border)] dark:border-[#1E3646] shadow-2xl flex flex-col justify-between overflow-hidden"
            >
              {/* Compact Drawer Header */}
              <div className="px-3.5 py-2.5 border-b border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)]/80 dark:bg-[#142430]/90 flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-2">
                  {/* جرعة الحضور الوحيدة في الدرج — مكان أيقونة عامة، من غير زحمة إضافية */}
                  {showMoment ? (
                    <span aria-hidden="true" className="w-9 shrink-0" />
                  ) : (
                    <span aria-hidden="true" className="shrink-0">
                      <NekbaarAgentAvatar
                        size={36}
                        mood="welcome"
                        lively
                        profile={agentProfile}
                        motionEnabled={motionEnabled}
                      />
                    </span>
                  )}
                  <div className="min-w-0">
                    <h3
                      id={drawerTitleId}
                      className="text-xs font-black text-[var(--color-text)] dark:text-[#F8FAFC] break-words leading-tight"
                    >
                      {isEn ? titleEn : titleAr}
                    </h3>
                    <p id={drawerSubtitleId} className="text-[11px] font-semibold text-slate-600 dark:text-[#CBD5E1] break-words leading-snug">
                      {isEn ? subtitleEn : subtitleAr}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {showCartInSection && onOpenCart && (
                    <button
                      type="button"
                      data-testid="section-tools-cart-btn"
                      aria-label={isEn ? `Cart, ${safeCartItemCount}` : `السلة، ${safeCartItemCount}`}
                      onClick={() => {
                        closeDrawer();
                        onOpenCart();
                      }}
                      className={`min-h-11 px-3 py-2 rounded-[14px] border border-[#c2410c]/40 bg-orange-500/10 hover:bg-[#c2410c] hover:text-white text-[#c2410c] dark:text-[#FDBA74] text-xs font-extrabold inline-flex items-center gap-1 transition-colors motion-reduce:transition-none cursor-pointer ${NEKBAAR_FOCUS_RING}`}
                    >
                      <span aria-hidden="true">🛒</span>
                      {/* على الضيق الكلمة بتختفي عشان عنوان الدرج ما ينضغطش،
                          والاسم الكامل ثابت في aria-label فوق. */}
                      <span aria-hidden="true" className="hidden min-[360px]:inline">{isEn ? 'Cart' : 'السلة'}</span>
                      <span
                        data-testid="section-tools-cart-count"
                        className="min-w-[16px] h-4 px-1 rounded-md bg-[#c2410c] text-white text-[11px] leading-none font-black inline-flex items-center justify-center tabular-nums"
                      >
                        {safeCartItemCount}
                      </span>
                    </button>
                  )}

                  <button
                    data-dialog-initial-focus
                    type="button"
                    data-testid="section-tools-close-btn"
                    onClick={closeDrawer}
                    aria-label={isEn ? 'Close section tools' : 'إغلاق أدوات القسم'}
                    className={`-my-1 w-11 h-11 min-w-11 min-h-11 rounded-[14px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] text-[var(--color-text)] dark:text-[#F8FAFC] hover:border-[#E86A3D] hover:text-[#c2410c] dark:hover:text-[#FF8C61] text-sm font-black inline-flex items-center justify-center transition-colors cursor-pointer ${NEKBAAR_FOCUS_RING}`}
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Drawer Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
                {justReset && (
                  <NekbaarAgentMoment
                    kind="success"
                    variant="inline"
                    size={40}
                    language={isEn ? 'en' : 'ar'}
                    profile={agentProfile}
                    motionEnabled={motionEnabled}
                    message={isEn ? 'Back to a fresh start, calmly.' : 'رجعنا للبداية بهدوء، من غير لخبطة.'}
                  />
                )}
                {!justReset &&
                  typeof onSearchChange !== 'function' &&
                  quickActions.length === 0 &&
                  !children && (
                    <NekbaarAgentMoment
                      kind="empty"
                      variant="inline"
                      size={44}
                      announce={false}
                      language={isEn ? 'en' : 'ar'}
                      profile={agentProfile}
                      motionEnabled={motionEnabled}
                      message={isEn ? 'No extra tools here yet.' : 'لسه مفيش أدوات إضافية هنا.'}
                      detail={
                        isEn
                          ? 'Everything you need is already on the page.'
                          : 'اللي محتاجينه موجود أصلًا في الصفحة.'
                      }
                    />
                  )}
                {/* Unified Section Search Input */}
                {typeof onSearchChange === 'function' && (
                  <div className="space-y-1">
                    <label
                      htmlFor={searchInputId}
                      className="block text-[11px] font-extrabold text-slate-600 dark:text-[#CBD5E1]"
                    >
                      {isEn ? 'Quick Search' : 'بحث سريع داخل القسم'}
                    </label>
                    <div className="relative">
                      <input
                        ref={searchInputRef}
                        id={searchInputId}
                        data-testid="section-tools-search-input"
                        type="search"
                        autoComplete="off"
                        enterKeyHint="search"
                        value={searchValue ?? ''}
                        onChange={(e) => { setJustReset(false); onSearchChange(e.target.value); }}
                        placeholder={isEn ? searchPlaceholderEn : searchPlaceholderAr}
                        className={`w-full min-h-11 ps-3 pe-12 py-2 rounded-[14px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] text-base sm:text-sm font-bold text-[var(--color-text)] dark:text-[#F8FAFC] focus:border-[#0d9488] ${NEKBAAR_FOCUS_RING}`}
                      />
                      {searchValue && searchValue.trim().length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setJustReset(false);
                            onSearchChange('');
                            // زرار المسح بيختفي بعد الضغط، فالتركيز يرجع
                            // لخانة البحث بدل ما يضيع على جذر الدرج.
                            searchInputRef.current?.focus({ preventScroll: true });
                          }}
                          aria-label={isEn ? 'Clear search' : 'مسح البحث'}
                          className={`absolute top-1/2 -translate-y-1/2 end-0.5 w-11 h-11 min-w-11 min-h-11 rounded-[14px] text-xs font-black text-slate-700 dark:text-slate-200 inline-flex items-center justify-center cursor-pointer ${NEKBAAR_FOCUS_RING}`}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Quick Action Chips */}
                {quickActions.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-extrabold text-slate-600 dark:text-[#CBD5E1]">
                      {isEn ? 'Quick Actions' : 'إجراءات سريعة'}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {quickActions.map((action) => {
                        const toneClass = action.active
                          ? 'border-[#0f766e] bg-[#0f766e] text-white shadow-2xs'
                          : TONE_CLASSES[action.tone || 'neutral'];
                        return (
                          <button
                            key={action.id}
                            type="button"
                            data-testid={`section-tool-chip-${action.id}`}
                            aria-pressed={action.active !== undefined ? action.active : undefined}
                            onClick={() => {
                              setJustReset(false);
                              action.onClick();
                              if (action.closeOnSelect !== false) {
                                closeDrawer();
                              }
                            }}
                            className={`min-h-11 px-3 py-2 rounded-[14px] border text-xs font-extrabold inline-flex items-center justify-between gap-1.5 transition-colors motion-reduce:transition-none cursor-pointer text-start ${NEKBAAR_FOCUS_RING} ${toneClass}`}
                          >
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              {action.active && <span aria-hidden="true" className="text-xs shrink-0">✓</span>}
                              {action.icon && <span aria-hidden="true" className="text-xs shrink-0">{action.icon}</span>}
                              <span className="break-words leading-snug">{isEn ? action.labelEn : action.labelAr}</span>
                            </span>
                            {action.badge !== undefined && (
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[11px] leading-tight font-black tabular-nums shrink-0 ${
                                  action.active
                                    ? 'bg-white/20 text-white'
                                    : 'bg-black/8 dark:bg-white/10 text-current'
                                }`}
                              >
                                {action.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Section-Specific Filters / Controls */}
                {children && (
                  <div
                    data-testid={`section-tools-custom-body-${sectionId}`}
                    className="space-y-3"
                  >
                    {children}
                  </div>
                )}
              </div>

              {/* Compact Drawer Footer */}
              <div className="px-3.5 py-2.5 border-t border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)]/80 dark:bg-[#142430]/90 flex items-center justify-between gap-2">
                {onResetFilters ? (
                  <button
                    type="button"
                    data-testid="section-tools-reset-btn"
                    onClick={() => {
                      onResetFilters();
                      setJustReset(true);
                    }}
                    className={`min-h-11 px-3 py-2 rounded-[14px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] text-xs font-extrabold text-slate-600 dark:text-[#CBD5E1] hover:text-[var(--color-text)] cursor-pointer ${NEKBAAR_FOCUS_RING}`}
                  >
                    {isEn ? 'Reset search & filters' : 'إعادة ضبط البحث والفلاتر'}
                  </button>
                ) : (
                  <span className="text-[11px] font-bold text-slate-600 dark:text-[#CBD5E1]">
                    {isEn ? 'Tool choices apply right away; anything needing Save says so beside it' : 'اختيارات الأدوات بتتطبق فورًا، وأي حاجة محتاجة حفظ مكتوب جنبها'}
                  </span>
                )}

                <button
                  type="button"
                  data-testid="section-tools-done-btn"
                  onClick={closeDrawer}
                  className={`min-h-11 px-4 py-2 rounded-[14px] bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-extrabold shadow-2xs transition-colors cursor-pointer ${NEKBAAR_FOCUS_RING}`}
                >
                  {isEn ? 'Done' : 'تم'}
                </button>
              </div>
            </aside>
          </div>,
          document.body
        )}
    </div>
  );
};
