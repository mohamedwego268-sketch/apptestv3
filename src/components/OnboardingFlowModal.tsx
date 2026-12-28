import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ALL_ARAB_COUNTRY_CODES,
  CountryCode,
  CurrencyCode,
  LanguageCode,
  ParentThemeRole,
  calculateChildAge,
  findNearestCityByCoords,
  getCountryDialCode,
  getCountryMetadata,
  getDefaultCityForCountry,
  getSuggestedCurrencyForCountry,
  isSupportedCountryCode,
  resolveCountryCode,
  resolveCurrencyCode,
  COUNTRY_CITIES_MAP,
  resolveCityRegionId,
  validateChildInput,
} from '../domain/familySpaceCore';
import { AvatarAccessoryTheme } from '../domain/assetManifest3D';
import {
  SHARED_FAMILY_ID,
  authenticateParentWithSupabase,
  isValidUuid,
  linkCoParentAccountInSupabase,
  normalizeOnboardingRoleToAccount,
  resendAccountVerificationOtpInSupabase,
  saveOnboardingChildrenToSupabase,
  saveOnboardingLocationToSupabase,
  signInWithOAuthProviderInSupabase,
  verifyAccountIdentityOtpInSupabase,
} from '../services/supabaseService';
import {
  INITIAL_CANONICAL_ONBOARDING_CHILDREN,
  OnboardingChildDraftItem,
  OnboardingDraftData,
  OnboardingFlowController,
  UserSessionProfile,
  VerificationChannel,
} from '../services/OnboardingFlowController';
import { ThreeDChildAvatar } from './ThreeDVisuals';
import {
  NekbaarAgentDuo,
  NekbaarAgentMoment,
  useNekbaarAgentProfile,
  useNekbaarDialogFocus,
} from './NekbaarAgentAvatar';

/**
 * مسودة تسجيل مؤقتة على الجهاز بس (اسم/بريد/جوال/مدينة) عشان استكمال
 * التسجيل لو الصفحة اتقفلت بالغلط — عمرها قصير 15 دقيقة، وبعدها بتتمسح
 * حتى لو النافذة لسه مفتوحة. مسحها ما بيأثرش على OTP: حالة التأكيد
 * والبريد المنتظر عايشين في ذاكرة المكوّن، مش في المسودة دي.
 * أي نسخة قديمة من غير expiresAt بتتمسح فورًا (ما بنحتفظش ببيانات بلا عمر).
 */
const TEMP_USER_STORAGE_KEY = 'nekbaar_temp_user';
const TEMP_USER_TTL_MS = 15 * 60 * 1000;

const clearTempUserIfExpired = (expectedExpiresAt?: number): void => {
  try {
    const raw = localStorage.getItem(TEMP_USER_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const expiresAt = typeof parsed?.expiresAt === 'number' ? parsed.expiresAt : NaN;
    // ما نمسحش مسودة أجدد كتبها تسجيل تاني بعد ما المؤقّت اتظبط.
    if (expectedExpiresAt !== undefined && expiresAt !== expectedExpiresAt) return;
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      localStorage.removeItem(TEMP_USER_STORAGE_KEY);
    }
  } catch {
    try { localStorage.removeItem(TEMP_USER_STORAGE_KEY); } catch { /* تخزين اختياري */ }
  }
};

interface TempSavedUser {
  fullName?: string;
  email?: string;
  phone?: string;
  country?: string;
  role?: string;
  parentRole?: ParentThemeRole;
  city?: string;
  expiresAt?: number;
}

const readTempUser = (): TempSavedUser | null => {
  clearTempUserIfExpired();
  try {
    const raw = localStorage.getItem(TEMP_USER_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? (parsed as TempSavedUser) : null;
  } catch {
    return null;
  }
};

/** مؤقّت مسح عند الانتهاء بالظبط، حتى من غير إعادة فتح النافذة. */
const scheduleTempUserExpiry = (expiresAt: number): void => {
  if (typeof window === 'undefined') return;
  const delay = Math.max(0, expiresAt - Date.now());
  window.setTimeout(() => clearTempUserIfExpired(expiresAt), delay);
};

export interface CompactPortalDropdownOption {
  value: string;
  label: string;
}

export interface CompactPortalDropdownProps {
  id: string;
  testId: string;
  value: string;
  options: CompactPortalDropdownOption[];
  onChange: (nextValue: string) => void;
  ariaLabel: string;
  dir: 'rtl' | 'ltr';
  disabled?: boolean;
}

/**
 * Accessible, zero-card-expansion custom dropdown/listbox rendered via `createPortal`
 * so opened Country/City menus are never clipped by `.onboarding-card-scroll` and
 * long option labels wrap cleanly inside a bounded scrollable menu while the closed
 * trigger stays locked at 42px height with truncated single-line text.
 */
export const CompactPortalDropdown: React.FC<CompactPortalDropdownProps> = ({
  id,
  testId,
  value,
  options,
  onChange,
  ariaLabel,
  dir,
  disabled = false,
}) => {
  const { motionEnabled } = useNekbaarAgentProfile();
  const [isOpen, setIsOpen] = useState(false);
  const selectedIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value)
  );
  const [activeIndex, setActiveIndex] = useState<number>(selectedIndex);
  const [menuStyle, setMenuStyle] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  }>({
    top: 0,
    left: 0,
    width: 160,
    maxHeight: 232,
  });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listboxRef = useRef<HTMLDivElement | null>(null);

  const selectedOption = options[selectedIndex] || options[0];

  const updateMenuPosition = () => {
    const triggerEl = triggerRef.current;
    if (!triggerEl || typeof window === 'undefined') return;
    const rect = triggerEl.getBoundingClientRect();
    const viewportW = window.innerWidth || 390;
    const viewportH = window.innerHeight || 844;
    const margin = 8;
    const maxMenuH = 232;

    const rawWidth = rect.width > 0 ? rect.width : 156;
    const constrainedWidth = Math.max(
      110,
      Math.min(rawWidth, viewportW - margin * 2)
    );
    const constrainedLeft = Math.max(
      margin,
      Math.min(rect.left, viewportW - constrainedWidth - margin)
    );

    const spaceBelow = viewportH - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUpward = spaceBelow < 150 && spaceAbove > spaceBelow;
    const computedMaxHeight = openUpward
      ? Math.min(maxMenuH, Math.max(120, spaceAbove - 4))
      : Math.min(maxMenuH, Math.max(120, spaceBelow - 4));
    const computedTop = openUpward
      ? Math.max(margin, rect.top - computedMaxHeight - 4)
      : Math.max(margin, rect.bottom + 4);

    const nextMenuStyle = {
      top: Math.round(computedTop),
      left: Math.round(constrainedLeft),
      width: Math.round(constrainedWidth),
      maxHeight: Math.round(computedMaxHeight),
    };
    // سكرول الخلفية بيطلب إعادة موضعة كل إطار؛ نفس القيم ما تعيدش رسم القايمة.
    setMenuStyle((prev) =>
      prev.top === nextMenuStyle.top &&
      prev.left === nextMenuStyle.left &&
      prev.width === nextMenuStyle.width &&
      prev.maxHeight === nextMenuStyle.maxHeight
        ? prev
        : nextMenuStyle,
    );
  };

  useEffect(() => {
    if (disabled) setIsOpen(false);
  }, [disabled]);

  useEffect(() => {
    setActiveIndex(selectedIndex);
  }, [selectedIndex, value]);

  // القايمة اتبدّلت وهي مفتوحة (دولة/مدينة من بره): المؤشر ما يطلعش بره الحدود.
  useEffect(() => {
    setActiveIndex((prev) =>
      options.length === 0 ? 0 : Math.min(Math.max(prev, 0), options.length - 1),
    );
  }, [options.length]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    updateMenuPosition();

    let repositionFrame = 0;
    const handleReposition = (event?: Event) => {
      // سكرول القايمة نفسها ما يحرّكهاش ولا يعيد رسمها مع كل خطوة.
      if (event?.target instanceof Node && listboxRef.current?.contains(event.target)) return;
      if (repositionFrame) return;
      repositionFrame = window.requestAnimationFrame(() => {
        repositionFrame = 0;
        updateMenuPosition();
      });
    };
    const handlePointerDownOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (listboxRef.current?.contains(target)) return;
      setIsOpen(false);
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    window.visualViewport?.addEventListener('resize', handleReposition);
    window.visualViewport?.addEventListener('scroll', handleReposition);
    document.addEventListener('mousedown', handlePointerDownOutside);
    document.addEventListener('touchstart', handlePointerDownOutside, { passive: true });

    return () => {
      if (repositionFrame) window.cancelAnimationFrame(repositionFrame);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      window.visualViewport?.removeEventListener('resize', handleReposition);
      window.visualViewport?.removeEventListener('scroll', handleReposition);
      document.removeEventListener('mousedown', handlePointerDownOutside);
      document.removeEventListener('touchstart', handlePointerDownOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !listboxRef.current) return;
    const listboxEl = listboxRef.current;
    const activeOptionEl = listboxEl.querySelector<HTMLElement>(
      `[data-option-index="${activeIndex}"]`
    );
    if (activeOptionEl) {
      // تمرير جوه القايمة بس — scrollIntoView كان ممكن يزوّق الصفحة وراها.
      const optionTop = activeOptionEl.offsetTop;
      const optionBottom = optionTop + activeOptionEl.offsetHeight;
      if (optionTop < listboxEl.scrollTop) {
        listboxEl.scrollTop = optionTop;
      } else if (optionBottom > listboxEl.scrollTop + listboxEl.clientHeight) {
        listboxEl.scrollTop = optionBottom - listboxEl.clientHeight;
      }
    }
  }, [isOpen, activeIndex]);

  const handleSelectIndex = (idx: number) => {
    const chosen = options[idx];
    if (!chosen) return;
    onChange(chosen.value);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (options.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setActiveIndex(selectedIndex);
        setIsOpen(true);
      } else {
        setActiveIndex((prev) => (prev + 1) % options.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setActiveIndex(selectedIndex);
        setIsOpen(true);
      } else {
        setActiveIndex((prev) => (prev - 1 + options.length) % options.length);
      }
    } else if (e.key === 'Home' && isOpen) {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End' && isOpen) {
      e.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isOpen) {
        setActiveIndex(selectedIndex);
        setIsOpen(true);
      } else {
        handleSelectIndex(activeIndex);
      }
    } else if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'Tab' && isOpen) {
      setIsOpen(false);
    }
  };

  const listboxId = `${id}-listbox`;
  const activeOptionId =
    isOpen && options[activeIndex] ? `${id}-option-${activeIndex}` : undefined;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        data-testid={testId}
        data-value={value}
        dir={dir}
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={activeOptionId}
        disabled={disabled}
        onClick={() => {
          if (disabled || options.length === 0) return;
          if (!isOpen) {
            setActiveIndex(selectedIndex);
            updateMenuPosition();
          }
          setIsOpen((prev) => !prev);
        }}
        onKeyDown={handleKeyDown}
        className="w-full min-w-0 min-h-11 h-11 px-2.5 rounded-xl border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-[#0d9488] focus-visible:ring-2 focus-visible:ring-[#0d9488]/60 focus-visible:ring-offset-1 transition-colors cursor-pointer disabled:cursor-wait disabled:opacity-60 flex items-center justify-between gap-1 text-start"
      >
        <span
          data-testid={`${testId}-label`}
          className="truncate min-w-0 flex-1 text-start"
        >
          {selectedOption ? selectedOption.label : value}
        </span>
        <span
          aria-hidden="true"
          className={`text-[11px] text-slate-400 dark:text-slate-500 shrink-0 transition-transform duration-150 motion-reduce:transition-none ${
            isOpen && motionEnabled ? 'rotate-180' : ''
          }`}
        >
          ▾
        </span>
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={listboxRef}
            id={listboxId}
            data-testid={`${testId}-listbox`}
            role="listbox"
            aria-label={ariaLabel}
            onKeyDown={(e) => {
              // Escape من جوه القائمة يقفلها هي بس، مش المودال كله.
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setIsOpen(false);
                triggerRef.current?.focus();
              }
            }}
            dir={dir}
            style={{
              position: 'fixed',
              top: `${menuStyle.top}px`,
              left: `${menuStyle.left}px`,
              width: `${menuStyle.width}px`,
              maxHeight: `${menuStyle.maxHeight}px`,
            }}
            className={`nk-agent-motion z-[120] overflow-y-auto overscroll-contain rounded-xl border border-slate-200 dark:border-[#1E3646] bg-white dark:bg-[#101D26] shadow-2xl p-1 space-y-0.5 ${motionEnabled ? '' : 'nk-agent-still'}`}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isFocused = idx === activeIndex;
              return (
                <button
                  key={opt.value}
                  id={`${id}-option-${idx}`}
                  data-testid={`${testId}-option-${opt.value}`}
                  data-option-index={idx}
                  type="button"
                  tabIndex={-1}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelectIndex(idx)}
                  className={`min-h-11 w-full rounded-lg px-2.5 py-2 text-xs font-bold text-start leading-snug break-words whitespace-normal flex items-start justify-between gap-1.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#0f766e] text-white'
                      : isFocused
                      ? 'bg-teal-50 dark:bg-[#142430] text-slate-900 dark:text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#142430]'
                  }`}
                >
                  <span className="break-words whitespace-normal min-w-0 flex-1 text-start">
                    {opt.label}
                  </span>
                  {isSelected && (
                    <span aria-hidden="true" className="text-[11px] font-black shrink-0 mt-0.5">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
};

export const NEKBAAR_ONBOARDING_CACHE_KEY = OnboardingFlowController.DRAFT_KEY;

export type OnboardingChildDraft = OnboardingChildDraftItem;
export type OnboardingCachedState = OnboardingDraftData;

export type SupportedAccountCountry = CountryCode;

export interface CityChoice {
  ar: string;
  en: string;
}

export interface AllowedCountryOption {
  code: SupportedAccountCountry;
  mappedCoreCountry: CountryCode;
  dialCode: string;
  defaultCityAr: string;
  defaultCityEn: string;
  nameAr: string;
  nameEn: string;
  phonePlaceholder: string;
  cities: CityChoice[];
}

/**
 * Enabled account markets: All 22 Arab League countries from the centralized registry.
 */
export const SUPPORTED_ACCOUNT_COUNTRIES: AllowedCountryOption[] = ALL_ARAB_COUNTRY_CODES.map(
  (code) => {
    const meta = getCountryMetadata(code);
    return {
      code: meta.code,
      mappedCoreCountry: meta.code,
      dialCode: meta.dialCode,
      defaultCityAr: meta.defaultCity,
      defaultCityEn: meta.defaultCityEn,
      nameAr: meta.nameAr,
      nameEn: meta.nameEn,
      phonePlaceholder: meta.phoneRule.exampleLocal,
      cities: meta.cities.map((c) => ({ ar: c.nameAr, en: c.nameEn })),
    };
  }
);

export interface OnboardingCompletionPayload {
  parentName: string;
  role: ParentThemeRole;
  country: CountryCode;
  city: string;
  currency: CurrencyCode;
  phoneNumber: string;
  email: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  childProfile: {
    name: string;
    gender: 'boy' | 'girl';
    birth: string;
    interests: string;
    avatarTheme: AvatarAccessoryTheme;
  };
  childrenProfiles?: OnboardingChildDraft[];
  skippedForLater?: boolean;
  isCoParentLinked?: boolean;
  coParentName?: string;
  coParentEmail?: string;
  coParentPhone?: string;
  coParentInvitationPending?: boolean;
  verificationChannel?: VerificationChannel;
  persistedSession?: UserSessionProfile;
  syncedToDb?: boolean;
  dbSyncError?: string | null;
}

interface OnboardingFlowModalProps {
  isOpen: boolean;
  isMandatoryGateway?: boolean;
  initialCountry: CountryCode;
  initialCity: string;
  initialParentName: string;
  initialRole: ParentThemeRole;
  language: LanguageCode;
  onToggleLanguage?: (nextLanguage: LanguageCode) => void;
  onClose: () => void;
  onPreviewRequest: () => void;
  onCompleteOnboarding: (payload: OnboardingCompletionPayload) => void;
}

type SocialProviderId = 'gmail' | 'icloud' | 'facebook' | 'outlook';

export const OnboardingFlowModal: React.FC<OnboardingFlowModalProps> = ({
  isOpen,
  isMandatoryGateway = false,
  initialCountry,
  initialCity,
  initialParentName,
  initialRole,
  language,
  onToggleLanguage,
  onClose,
  onPreviewRequest,
  onCompleteOnboarding,
}) => {
  const [internalLanguage, setInternalLanguage] = useState<LanguageCode>(language);
  useEffect(() => {
    // لغة التطبيق المحفوظة هي البداية كل فتح — ما نرجعش للعربي بصمت
    // والمستند/التطبيق لسه على لغة تانية.
    if (isOpen) setInternalLanguage(language);
    // language بتتغيّر من زرار اللغة نفسه أثناء الفتح؛ المزامنة عند الفتح بس.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  const effectiveLanguage: LanguageCode = internalLanguage;
  const isEn = effectiveLanguage === 'en';
  // حضور الشخصيتين من سياق ملف صاحب الحساب بس — قبل التسجيل بيبقى محايد تيل،
  // واختيار أب/أم في النموذج ما بيفرضش شخصية على حد. إيقاف الحركة بيسري هنا.
  const { profile: agentProfile, motionEnabled } = useNekbaarAgentProfile();
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  // حبس تركيز + تركيز أولي هادي + إرجاع للي فتح. Escape بيقفل بس لو
  // مش بوابة إلزامية — البوابة ما بتتقفلش بالغلط.
  const dialogRef = useNekbaarDialogFocus<HTMLDivElement>({
    open: isOpen,
    onEscape: isMandatoryGateway || isSubmitting ? undefined : onClose,
  });

  const handleSwitchLanguage = () => {
    const nextLang: LanguageCode = effectiveLanguage === 'ar' ? 'en' : 'ar';
    setInternalLanguage(nextLang);
    if (typeof document !== 'undefined') {
      document.documentElement.dir = nextLang === 'en' ? 'ltr' : 'rtl';
      document.documentElement.lang = nextLang;
    }
    onToggleLanguage?.(nextLang);
  };

  const cachedDraft = React.useMemo(() => OnboardingFlowController.loadDraft(), []);
  const tempSavedUser = React.useMemo(() => readTempUser(), []);
  // لو المسودة لسه صالحة، امسحها لحظة انتهائها حتى والنافذة مفتوحة.
  useEffect(() => {
    const expiresAt = tempSavedUser?.expiresAt;
    if (typeof expiresAt === 'number' && Number.isFinite(expiresAt)) {
      scheduleTempUserExpiry(expiresAt);
    }
    // مرة واحدة عند التحميل — المسودة المقروءة ثابتة طول عمر المكوّن.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Progressive Flow Steps:
  // Step 1 ('AUTH')     -> Minimalist Card-Based Sign-In / Registration Gateway
  // Step 2 ('CHILDREN') -> Children Profiles Setup (ملفات الأطفال / المحاضرات)
  // Step 3 ('PARTNER')  -> Optional Co-Parent Linking (ربط حساب الشريك)
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const activeView: 'AUTH' | 'CHILDREN' | 'PARTNER' =
    currentStep === 1 ? 'AUTH' : currentStep === 2 ? 'CHILDREN' : 'PARTNER';

  const setActiveView = (view: 'AUTH' | 'CHILDREN' | 'PARTNER') => {
    setCurrentStep(view === 'AUTH' ? 1 : view === 'CHILDREN' ? 2 : 3);
  };

  // تبديل الخطوة: التركيز يروح لجذر المودال بدل ما يضيع على زرار اتشال،
  // فالخطوة الجديدة تتعلن بهدوء. أول فتح بيعدّي (الخطاف بيظبطه).
  const prevStepRef = useRef(currentStep);
  useEffect(() => {
    if (prevStepRef.current === currentStep) return;
    prevStepRef.current = currentStep;
    if (isOpen) dialogRef.current?.focus({ preventScroll: true });
  }, [currentStep, isOpen, dialogRef]);

  const [authMode, setAuthMode] = useState<'signup' | 'signin'>(
    cachedDraft?.authMode ?? 'signup'
  );

  const [parentRole, setParentRole] = useState<ParentThemeRole>(
    tempSavedUser?.parentRole ??
      (tempSavedUser?.role === 'أب'
        ? 'dad'
        : tempSavedUser?.role === 'أم'
        ? 'mom'
        : cachedDraft?.parentRole ?? (initialRole === 'dad' ? 'dad' : 'mom'))
  );
  const [fullName, setFullName] = useState<string>(
    tempSavedUser?.fullName || cachedDraft?.parentName || initialParentName || ''
  );
  const [email, setEmail] = useState<string>(tempSavedUser?.email || cachedDraft?.email || '');
  const [password, setPassword] = useState<string>('');
  const [selectedCountryCode, setSelectedCountryCode] = useState<SupportedAccountCountry>(() => {
    if (tempSavedUser?.country && isSupportedCountryCode(tempSavedUser.country)) {
      return tempSavedUser.country;
    }
    if (cachedDraft?.selectedCountry && isSupportedCountryCode(cachedDraft.selectedCountry)) {
      return cachedDraft.selectedCountry;
    }
    if (isSupportedCountryCode(initialCountry)) {
      return initialCountry;
    }
    return 'EG';
  });
  const [locationMode, setLocationMode] = useState<'gps' | 'manual'>('manual');
  const [selectedCityAr, setSelectedCityAr] = useState<string>(
    tempSavedUser?.city ||
      cachedDraft?.selectedCity ||
      initialCity ||
      getDefaultCityForCountry(
        tempSavedUser?.country && isSupportedCountryCode(tempSavedUser.country)
          ? tempSavedUser.country
          : cachedDraft?.selectedCountry && isSupportedCountryCode(cachedDraft.selectedCountry)
          ? cachedDraft.selectedCountry
          : isSupportedCountryCode(initialCountry)
          ? initialCountry
          : 'EG'
      )
  );
  const [isLocatingGps, setIsLocatingGps] = useState<boolean>(false);
  // تسلسل GPS: اختيار يدوي أو طلب أحدث يلغي نتيجة موقع متأخرة.
  const gpsSeqRef = React.useRef(0);
  const [phone, setPhone] = useState<string>(tempSavedUser?.phone || cachedDraft?.phone || '');
  const [familyId, setFamilyId] = useState<number>(
    cachedDraft?.familyId ?? SHARED_FAMILY_ID
  );
  const [verifiedUserUuid, setVerifiedUserUuid] = useState<string | null>(null);
  const [verifiedFamilyUuid, setVerifiedFamilyUuid] = useState<string | null>(null);
  const [emailVerifiedState, setEmailVerifiedState] = useState<boolean>(false);
  const [phoneVerifiedState, setPhoneVerifiedState] = useState<boolean>(false);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [verificationOtpCode, setVerificationOtpCode] = useState<string>('');
  const [otpStatusMsg, setOtpStatusMsg] = useState<string | null>(null);

  // Step 2: Children Profiles Setup
  const [childrenList, setChildrenList] = useState<OnboardingChildDraft[]>(() =>
    OnboardingFlowController.sanitizeChildrenList(cachedDraft?.childrenList, true)
  );
  const [newChildName, setNewChildName] = useState<string>('');
  const [newChildGender, setNewChildGender] = useState<'boy' | 'girl'>('boy');
  // تاريخ الميلاد ما يبقاش جاهز من عندنا: أم مشغولة ممكن تعدّيه بالغلط
  // فيتسجل عمر مش عمر طفلها. هي تختاره بنفسها.
  const [newChildBirth, setNewChildBirth] = useState<string>('');

  // Step 3: Optional Co-Parent Linking
  const [coParentName, setCoParentName] = useState<string>(
    cachedDraft?.coParentName || ''
  );
  const [coParentEmail, setCoParentEmail] = useState<string>(
    cachedDraft?.coParentEmail && !cachedDraft.coParentEmail.endsWith('@nekbaar.app')
      ? cachedDraft.coParentEmail
      : ''
  );
  const [coParentPhone, setCoParentPhone] = useState<string>(
    cachedDraft?.coParentPhone && cachedDraft.coParentPhone !== '559876543'
      ? cachedDraft.coParentPhone
      : ''
  );
  const [familyInvitationAccepted, setFamilyInvitationAccepted] = useState<boolean>(false);
  // أي خطوة تانية تبدأ (تسجيل/تأكيد/دخول اجتماعي/تبديل وضع) تلغي نتيجة
  // GPS معلّقة، فما تغيّرش الدولة/المدينة بعد ما الاختيار اتثبّت واتبعت.
  const cancelPendingGps = () => {
    gpsSeqRef.current += 1;
    setIsLocatingGps(false);
  };

  // حارس فوري ضد الضغط المزدوج قبل ما حالة React تلحق تتحدث.
  const asyncBusyRef = React.useRef(false);
  // رمز لكل عملية: نتيجة عملية قديمة بعد قفل/فتح ما تفكش قفل عملية أحدث.
  const asyncBusyTokenRef = React.useRef(0);
  const claimAsyncBusy = (): number | null => {
    if (asyncBusyRef.current) return null;
    asyncBusyRef.current = true;
    asyncBusyTokenRef.current += 1;
    return asyncBusyTokenRef.current;
  };
  const releaseAsyncBusy = (token: number | null) => {
    if (token === null || asyncBusyTokenRef.current !== token) return;
    asyncBusyRef.current = false;
    setIsSubmitting(false);
  };
  // جيل فتح النافذة: قفل/معاينة أثناء تسجيل أو حفظ يلغي تطبيق النتيجة
  // المتأخرة، حتى لو النافذة اتفتحت تاني قبل ما النتيجة توصل.
  const openGenerationRef = React.useRef(0);
  const wasOpenRef = React.useRef(isOpen);
  useEffect(() => {
    if (wasOpenRef.current && !isOpen) {
      openGenerationRef.current += 1;
      gpsSeqRef.current += 1;
      // القفل بيتحرر مع القفل؛ العملية القديمة نتيجتها بتتجاهل بالجيل،
      // وفتح جديد ما يستناش وعد قديم ولا يشتغل من غير رد.
      asyncBusyTokenRef.current += 1;
      asyncBusyRef.current = false;
      setIsLocatingGps(false);
      setIsSubmitting(false);
      setPassword('');
      setVerificationOtpCode('');
      setPendingVerificationEmail(null);
      setOtpStatusMsg(null);
      setVerifiedUserUuid(null);
      setVerifiedFamilyUuid(null);
      setEmailVerifiedState(false);
      setPhoneVerifiedState(false);
      setAuthSyncedToDb(false);
      setErrorMsg(null);
      setInvalidField(null);
      setDbSyncWarning(null);
      setCurrentStep(1);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // الحقل اللي محتاج تصليح بعينه: التركيز يروح له والخطأ يبقى مربوط بيه،
  // بدل رسالة عامة فوق وأم مشغولة تدوّر على الغلطة فين.
  const [invalidField, setInvalidField] = useState<
    'fullName' | 'email' | 'password' | 'phone' | 'childName' | 'childBirth' | 'coParentEmail' | null
  >(null);
  const flagInvalidField = (field: NonNullable<typeof invalidField>, inputId: string, message: string) => {
    setInvalidField(field);
    setErrorMsg(message);
    if (typeof document !== 'undefined') {
      window.requestAnimationFrame(() => document.getElementById(inputId)?.focus({ preventScroll: false }));
    }
  };
  const [dbSyncWarning, setDbSyncWarning] = useState<string | null>(null);
  const [authSyncedToDb, setAuthSyncedToDb] = useState<boolean>(false);

  // أي تعديل هوية بعد تحقق/مزامنة ناجحة يلغي الاعتماد على التحقق القديم:
  // الحفظ الأخير ما يروحش لأسرة موثقة ببريد/دور/موقع اتغيروا بعدها.
  // أثناء انتظار OTP، تعديل الاسم/الجوال/الدور/الموقع لسه ممكن لأن
  // المزامنة بعد التأكيد هتستخدم القيم الجديدة؛ البريد وكلمة المرور لا.
  const invalidateVerifiedAuth = (clearPending = true) => {
    if (verifiedUserUuid || verifiedFamilyUuid || authSyncedToDb || emailVerifiedState || phoneVerifiedState) {
      setVerifiedUserUuid(null);
      setVerifiedFamilyUuid(null);
      setEmailVerifiedState(false);
      setPhoneVerifiedState(false);
      setAuthSyncedToDb(false);
    }
    if (clearPending && pendingVerificationEmail) {
      setPendingVerificationEmail(null);
      setVerificationOtpCode('');
      setOtpStatusMsg(null);
    }
  };
  const switchAuthMode = (nextMode: 'signup' | 'signin') => {
    if (nextMode === authMode || isSubmitting) return;
    cancelPendingGps();
    setErrorMsg(null);
    setDbSyncWarning(null);
    invalidateVerifiedAuth(true);
    setPassword('');
    setAuthMode(nextMode);
  };

  const activeCountryObj = React.useMemo(
    () =>
      SUPPORTED_ACCOUNT_COUNTRIES.find((c) => c.code === selectedCountryCode) ||
      SUPPORTED_ACCOUNT_COUNTRIES[0],
    [selectedCountryCode]
  );

  // One canonical location source keeps onboarding, settings and local discovery aligned.
  const activeCityOptions = COUNTRY_CITIES_MAP[activeCountryObj.mappedCoreCountry];
  const resolvedSelectedCityId = resolveCityRegionId(activeCountryObj.mappedCoreCountry, selectedCityAr);
  const resolvedSelectedCity = activeCityOptions.find((city) => city.id === resolvedSelectedCityId) || activeCityOptions[0];

  const safeChildrenList = React.useMemo(
    () => OnboardingFlowController.sanitizeChildrenList(childrenList, true),
    [childrenList]
  );

  // Normalize legacy city names and GPS sub-cities to the canonical region ID.
  useEffect(() => {
    if (selectedCityAr !== resolvedSelectedCityId) {
      setSelectedCityAr(resolvedSelectedCityId);
    }
  }, [selectedCityAr, resolvedSelectedCityId]);

  const draftSaveTimerRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<{
    stepKey: 'CREDENTIALS' | 'CHILDREN' | 'CO_PARENT';
    payload: Parameters<typeof OnboardingFlowController.saveDraft>[1];
  } | null>(null);
  const onboardingCompletedRef = useRef(false);
  const flushPendingDraft = () => {
    if (draftSaveTimerRef.current) window.clearTimeout(draftSaveTimerRef.current);
    draftSaveTimerRef.current = null;
    // بعد إكمال التسجيل المسودة اتمسحت مع حفظ الجلسة؛ تفريغ متأخر
    // عند القفل/تبديل النطاق ما يرجّعهاش لضيف تاني على نفس الجهاز.
    if (onboardingCompletedRef.current) {
      pendingDraftRef.current = null;
      return;
    }
    if (!pendingDraftRef.current) return;
    const pending = pendingDraftRef.current;
    pendingDraftRef.current = null;
    OnboardingFlowController.saveDraft(pending.stepKey, pending.payload);
  };
  useEffect(() => {
    if (!isOpen) flushPendingDraft();
    // flushPendingDraft ثابتة عمليًا وبتقرأ refs بس.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  useEffect(
    () => () => {
      if (draftSaveTimerRef.current) window.clearTimeout(draftSaveTimerRef.current);
      if (!onboardingCompletedRef.current && pendingDraftRef.current) {
        OnboardingFlowController.saveDraft(
          pendingDraftRef.current.stepKey,
          pendingDraftRef.current.payload,
        );
        pendingDraftRef.current = null;
      }
    },
    [],
  );

  const markOnboardingCompletedForDraft = () => {
    onboardingCompletedRef.current = true;
    pendingDraftRef.current = null;
    if (draftSaveTimerRef.current) window.clearTimeout(draftSaveTimerRef.current);
    draftSaveTimerRef.current = null;
    try { localStorage.removeItem(TEMP_USER_STORAGE_KEY); } catch { /* تخزين اختياري */ }
  };

  useEffect(() => {
    if (!isOpen) return;
    const coreCountry = activeCountryObj.mappedCoreCountry;
    const stepKey =
      activeView === 'AUTH'
        ? 'CREDENTIALS'
        : activeView === 'CHILDREN'
        ? 'CHILDREN'
        : 'CO_PARENT';
    // حفظ المسودة متأجل لحظة صغيرة بدل كتابة تخزين مع كل حرف؛
    // القفل أو فك المكوّن بيفرّغ آخر نسخة فورًا من التأثيرات فوق.
    pendingDraftRef.current = {
      stepKey,
      payload: {
      currentStep: stepKey,
      stepNumber: activeView === 'AUTH' ? 2 : activeView === 'CHILDREN' ? 4 : 5,
      authMode,
      parentRole,
      parentName: fullName,
      email,
      phone,
      familyId,
      selectedCountry: coreCountry,
      selectedCity: resolvedSelectedCityId,
      verificationChannel: 'email',
      otpCode: '',
      isOtpVerified: emailVerifiedState || phoneVerifiedState,
      childrenList: safeChildrenList,
      coParentName,
      coParentEmail,
      coParentPhone,
      isCoParentLinked: familyInvitationAccepted,
      },
    };
    if (draftSaveTimerRef.current) window.clearTimeout(draftSaveTimerRef.current);
    draftSaveTimerRef.current = window.setTimeout(flushPendingDraft, 300);
  }, [
    isOpen,
    activeView,
    authMode,
    parentRole,
    fullName,
    email,
    phone,
    familyId,
    activeCountryObj,
    selectedCityAr,
    safeChildrenList,
    coParentName,
    coParentEmail,
    coParentPhone,
    familyInvitationAccepted,
    emailVerifiedState,
    phoneVerifiedState,
  ]);

  if (!isOpen) return null;

  const handleSelectRole = (nextRole: ParentThemeRole) => {
    if (nextRole === parentRole) return;
    invalidateVerifiedAuth(false);
    setParentRole(nextRole);
  };

  const handleDetectCurrentLocationGps = () => {
    const seq = ++gpsSeqRef.current;
    setLocationMode('gps');
    setErrorMsg(null);
    setIsLocatingGps(true);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setIsLocatingGps(false);
      setLocationMode('manual');
      setErrorMsg(isEn
        ? 'Location is unavailable in this browser. Please select your city manually.'
        : 'المتصفح مش قادر يحدد الموقع. اختاروا المدينة بنفسكم.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (seq !== gpsSeqRef.current) return;
        // خصوصية: بنقرّب الإحداثيات لدرجة عشرية واحدة (~11 كم، مستوى مدينة)
        // قبل أي استخدام، واللي بيتحفظ بعدها هو المدينة بس — مش موقع دقيق.
        const coarseLat = Math.round(pos.coords.latitude * 10) / 10;
        const coarseLng = Math.round(pos.coords.longitude * 10) / 10;
        const nearest = findNearestCityByCoords(coarseLat, coarseLng);
        const dist = nearest.distanceKm;

        if (dist > 600) {
          setIsLocatingGps(false);
          setLocationMode('manual');
          setErrorMsg(
            isEn
              ? 'Your location is outside the supported Arab countries. Please choose your country and city manually.'
              : 'الموقع الحالي برّه الدول المتاحة هنا. اختاروا الدولة والمدينة بنفسكم.'
          );
          return;
        }

        invalidateVerifiedAuth(false);
        setSelectedCountryCode(nearest.country);
        if (dist <= 250) {
          setSelectedCityAr(nearest.city.id);
          setErrorMsg(null);
        } else {
          setLocationMode('manual');
          setErrorMsg(
            isEn
              ? 'Country detected, but the nearest supported city is not accurate enough. Please select your city manually.'
              : 'عرفنا الدولة، بس المدينة مش واضحة كفاية. اختاروا مدينتكم بنفسكم.'
          );
        }
        setIsLocatingGps(false);
      },
      (error) => {
        if (seq !== gpsSeqRef.current) return;
        setIsLocatingGps(false);
        setLocationMode('manual');
        const message =
          error.code === 1
            ? isEn
              ? 'Allow location permission for this site, then try again.'
              : 'اسمحوا للمتصفح يوصل للموقع، وبعدها حاولوا تاني.'
            : error.code === 3
            ? isEn
              ? 'Location request timed out. Try again or select your city manually.'
              : 'تحديد الموقع أخد وقت طويل. حاولوا تاني أو اختاروا المدينة بنفسكم.'
            : isEn
            ? 'Could not determine your location. Select your city manually.'
            : 'مش قادرين نحدد الموقع. اختاروا المدينة بنفسكم.';
        setErrorMsg(message);
      },
      { enableHighAccuracy: false, maximumAge: 300000, timeout: 10000 }
    );
  };

  const syncAuthAndLocationWithSupabase = async (params: {
    cleanName: string;
    cleanEmail: string;
    cleanPassword?: string;
    cleanPhone: string;
    coreCountry: CountryCode;
    resolvedCity: string;
  }) => {
    const generationAtSync = openGenerationRef.current;
    const isCurrentSync = () => generationAtSync === openGenerationRef.current;
    setAuthSyncedToDb(false);
    const normalizedRole = normalizeOnboardingRoleToAccount(parentRole);
    const resolvedCurrency = getSuggestedCurrencyForCountry(params.coreCountry);
    const resolvedFamilyName = `أسرة ${params.cleanName} — نكبر`;

    try {
      const authRes = await authenticateParentWithSupabase({
        mode: authMode,
        role: normalizedRole,
        parentName: params.cleanName,
        fullName: params.cleanName,
        email: params.cleanEmail,
        password: params.cleanPassword || password,
        phone: params.cleanPhone,
        country: params.coreCountry,
        city: params.resolvedCity,
        currency: resolvedCurrency,
        familyId,
        familyName: resolvedFamilyName,
      });

      if (!isCurrentSync()) return null;
      // Strictly track genuine Supabase Auth confirmation state (never fake from DB sync)
      setEmailVerifiedState(Boolean(authRes.emailVerified));
      setPhoneVerifiedState(Boolean(authRes.phoneVerified));

      if (isValidUuid(authRes.userId)) {
        setVerifiedUserUuid(authRes.userId);
      }
      if (isValidUuid(authRes.verifiedFamilyUuid)) {
        setVerifiedFamilyUuid(authRes.verifiedFamilyUuid);
      }

      if (authRes.pendingEmailVerification) {
        setPendingVerificationEmail(params.cleanEmail);
        setOtpStatusMsg(
          isEn
            ? `Verification code sent to ${params.cleanEmail}. Enter the 6-digit OTP to confirm your identity.`
            : `بعتنا رمز تأكيد إلى ${params.cleanEmail}. اكتبوا الرمز عشان نأكد البريد ونكمّل ربط حساب الأسرة.`
        );
      } else {
        setPendingVerificationEmail(null);
      }
      const effectiveAuthRes = authRes;
      // Co-parent invitations require an explicit decision by the invited parent.
      const invitationAccepted = false;
      setFamilyInvitationAccepted(false);


      // The database is authoritative on sign-in, including an empty child list.
      const restoredChildrenDraft = Array.isArray(effectiveAuthRes.sharedChildren)
        ? effectiveAuthRes.sharedChildren.map((child, idx) => ({
            id: child.id || idx + 1,
            remoteId: child.remote_id,
            name: child.name,
            gender: child.gender === 'girl' ? ('girl' as const) : ('boy' as const),
            ageStagePreset: 'custom' as const,
            birth: child.birth || '2022-05-14',
            interests: child.interests || '',
            avatarTheme: child.avatar_theme || (child.gender === 'girl' ? ('artist' as const) : ('astronaut' as const)),
          }))
        : [];
      if (authMode === 'signin') {
        setChildrenList(restoredChildrenDraft);
        const savedCountry = resolveCountryCode(
          effectiveAuthRes.family?.country || effectiveAuthRes.user?.country,
          selectedCountryCode
        );
        const savedCity = typeof effectiveAuthRes.family?.city === 'string' ? effectiveAuthRes.family.city : '';
        const savedName =
          typeof effectiveAuthRes.user?.full_name === 'string'
            ? effectiveAuthRes.user.full_name
            : typeof effectiveAuthRes.user?.name === 'string'
            ? effectiveAuthRes.user.name
            : '';
        const savedRole = String(effectiveAuthRes.user?.role || '').toLowerCase();
        const savedPhone = typeof effectiveAuthRes.user?.phone === 'string' ? effectiveAuthRes.user.phone.trim() : '';
        const dialCode = getCountryDialCode(savedCountry);
        const nationalPhone = savedPhone.startsWith(dialCode)
          ? savedPhone.slice(dialCode.length)
          : savedPhone.replace(/^\+\d{1,3}/, '');
        setSelectedCountryCode(savedCountry);
        if (savedCity) setSelectedCityAr(savedCity);
        if (savedName) setFullName(savedName);
        if (savedRole === 'father' || savedRole === 'dad') setParentRole('dad');
        else if (savedRole === 'mother' || savedRole === 'mom') setParentRole('mom');
        if (nationalPhone) setPhone(nationalPhone.replace(/^0+/, ''));
      } else if (restoredChildrenDraft.length > 0) {
        setChildrenList(restoredChildrenDraft);
      }

      const locRes = authMode === 'signin' || invitationAccepted
        ? { synced: true, error: null }
        : effectiveAuthRes.success && isValidUuid(effectiveAuthRes.verifiedFamilyUuid)
        ? await saveOnboardingLocationToSupabase({
            familyId: effectiveAuthRes.verifiedFamilyUuid,
            familyName: resolvedFamilyName,
            country: params.coreCountry,
            city: params.resolvedCity,
            currency: resolvedCurrency,
            activeParent: normalizedRole,
          })
        : { synced: false, error: effectiveAuthRes.error || 'No verified family UUID; location write was blocked.' };

      if (!isCurrentSync()) return null;
      if (effectiveAuthRes.success && effectiveAuthRes.syncedToDb && locRes.synced) {
        setAuthSyncedToDb(true);
        setDbSyncWarning(null);
      } else {
        setAuthSyncedToDb(false);
        setDbSyncWarning(
          isEn
            ? 'Saved on this device. Sync is not available right now, and we will retry calmly.'
            : 'بياناتكم اتحفظت على الجهاز، بس المزامنة مش شغالة دلوقتي. هنحاول تاني بهدوء.'
        );
      }
      return effectiveAuthRes;
    } catch {
      if (!isCurrentSync()) return null;
      setAuthSyncedToDb(false);
      setDbSyncWarning(
        isEn
          ? 'Saved locally on this device. Cloud database sync failed or is unavailable.'
          : 'بياناتكم اتحفظت على الجهاز، بس المزامنة مش شغالة دلوقتي.'
      );
      return null;
    }
  };

  const handleVerifyIdentityOtp = async () => {
    if (asyncBusyRef.current) return;
    const generationAtVerify = openGenerationRef.current;
    const targetEmail = pendingVerificationEmail || email.trim();
    if (!verificationOtpCode.trim()) {
      setErrorMsg(
        isEn ? 'Please enter the verification code.' : 'اكتبوا رمز التأكيد اللي وصل لبريدكم.'
      );
      return;
    }
    setErrorMsg(null);
    const busyToken = claimAsyncBusy();
    if (busyToken === null) return;
    cancelPendingGps();
    setIsSubmitting(true);
    try {
    const verifyRes = await verifyAccountIdentityOtpInSupabase({
      email: targetEmail,
      token: verificationOtpCode.trim(),
      type: 'signup',
    });
    if (generationAtVerify !== openGenerationRef.current) return;
    if (!verifyRes.verified) {
      setErrorMsg(
        isEn
          ? 'That code did not work. Please check it, or request a new one.'
          : 'الرمز ده ما نفعش. اتأكدوا منه أو اطلبوا رمز جديد.'
      );
      return;
    }

    setEmailVerifiedState(verifyRes.emailVerified);
    setPhoneVerifiedState(verifyRes.phoneVerified);
    if (verifyRes.userId && isValidUuid(verifyRes.userId)) {
      setVerifiedUserUuid(verifyRes.userId);
    }
    setPendingVerificationEmail(null);
    setOtpStatusMsg(
      isEn ? 'Email confirmed. Connecting your family space…' : 'اتأكدنا من البريد. بنربط مساحة الأسرة دلوقتي…'
    );

    const coreCountry = activeCountryObj.mappedCoreCountry;
    const resolvedCity = resolvedSelectedCityId;
    if (!fullName.trim() || !phone.trim()) {
      setErrorMsg(isEn ? 'Enter your name and phone number to continue.' : 'اكتبوا الاسم ورقم الجوال عشان نكمّل.');
      return;
    }
    const postVerifyRes = await syncAuthAndLocationWithSupabase({
      cleanName: fullName.trim(),
      cleanEmail: targetEmail,
      cleanPassword: password,
      cleanPhone: phone.trim(),
      coreCountry,
      resolvedCity,
    });
    if (postVerifyRes?.success && generationAtVerify === openGenerationRef.current) {
      setCurrentStep(2);
    }
    } finally {
      releaseAsyncBusy(busyToken);
    }
  };

  const handleResendIdentityOtp = async () => {
    if (asyncBusyRef.current) return;
    const generationAtResend = openGenerationRef.current;
    const targetEmail = pendingVerificationEmail || email.trim();
    const busyToken = claimAsyncBusy();
    if (busyToken === null) return;
    setIsSubmitting(true);
    try {
    const res = await resendAccountVerificationOtpInSupabase({
      email: targetEmail,
      type: 'signup',
    });
    if (generationAtResend !== openGenerationRef.current) return;
    if (res.sent) {
      setOtpStatusMsg(
        isEn
          ? `A new verification code was sent to ${targetEmail}.`
          : `بعتنا رمز تأكيد جديد إلى ${targetEmail}.`
      );
    } else {
      setErrorMsg(
        isEn
          ? 'We could not send a new code yet. Please wait a moment and try again.'
          : 'ما قدرناش نبعت رمز جديد دلوقتي. استنوا لحظة وحاولوا تاني.'
      );
    }
    } finally {
      releaseAsyncBusy(busyToken);
    }
  };

  const handleSocialQuickAuth = async (provider: SocialProviderId) => {
    if (asyncBusyRef.current) return;
    const generationAtSocial = openGenerationRef.current;
    setErrorMsg(null);
    setDbSyncWarning(null);
    const providerMap: Record<SocialProviderId, 'google' | 'apple' | 'facebook' | 'azure'> = {
      gmail: 'google',
      icloud: 'apple',
      facebook: 'facebook',
      outlook: 'azure',
    };

    const supabaseProvider = providerMap[provider];
    const busyToken = claimAsyncBusy();
    if (busyToken === null) return;
    cancelPendingGps();
    setIsSubmitting(true);
    let oauthRes;
    try {
      oauthRes = await signInWithOAuthProviderInSupabase(supabaseProvider);
    } finally {
      releaseAsyncBusy(busyToken);
    }

    if (generationAtSocial !== openGenerationRef.current) return;
    if (!oauthRes.initiated || !oauthRes.redirectUrl) {
      // Never fake OAuth authentication with hardcoded emails or advance to Step 2 when OAuth is disabled
      setErrorMsg(
        isEn
          ? 'That sign-in option is not available yet. Please continue with email and password.'
          : 'طريقة الدخول دي لسه مش متاحة. كمّلوا بالبريد الإلكتروني وكلمة المرور.'
      );
      return;
    }

    if (typeof window !== 'undefined') {
      window.location.assign(oauthRes.redirectUrl);
    }
  };

  const handleFirstStepSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // حارس فوري: Enter + ضغطة في نفس اللحظة ما يبعتوش تسجيلين.
    if (asyncBusyRef.current || isSubmitting) return;
    const busyToken = claimAsyncBusy();
    if (busyToken === null) return;
    const generationAtSubmit = openGenerationRef.current;
    setErrorMsg(null);
    setDbSyncWarning(null);

    const country = selectedCountryCode;
    const cleanFullName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const cleanPassword = password;
    const resolvedCity = resolvedSelectedCityId;

    const missingField =
      authMode === 'signup' && !cleanFullName
        ? { field: 'fullName' as const, id: 'auth-full-name-input', en: 'Just your name first, then we continue.', ar: 'اسمكم بس الأول، وبعدين نكمّل على مهلنا.' }
        : !cleanEmail
        ? { field: 'email' as const, id: 'auth-email-input', en: 'We still need your email to continue.', ar: 'لسه محتاجين البريد الإلكتروني عشان نكمّل.' }
        : !cleanPassword
        ? { field: 'password' as const, id: 'auth-password-input', en: 'We still need a password to continue.', ar: 'لسه محتاجين كلمة المرور عشان نكمّل.' }
        : authMode === 'signup' && !cleanPhone
        ? { field: 'phone' as const, id: 'auth-phone-input', en: 'We still need your phone number to continue.', ar: 'لسه محتاجين رقم الجوال عشان نكمّل.' }
        : null;
    if (missingField) {
      releaseAsyncBusy(busyToken);
      flagInvalidField(missingField.field, missingField.id, isEn ? missingField.en : missingField.ar);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      releaseAsyncBusy(busyToken);
      flagInvalidField('email', 'auth-email-input', isEn ? 'That email looks incomplete — check it and try again.' : 'البريد شكله ناقص حاجة، راجعوه وحاولوا تاني بهدوء.');
      return;
    }
    if (cleanPassword.length < 8) {
      releaseAsyncBusy(busyToken);
      flagInvalidField('password', 'auth-password-input', isEn ? 'Password needs at least 8 characters.' : 'كلمة المرور محتاجة 8 حروف على الأقل.');
      return;
    }
    setInvalidField(null);

    // Keep a recoverable draft during sign-up only; authentication and cloud persistence remain authoritative.
    if (authMode === 'signup') {
      try {
        const expiresAt = Date.now() + TEMP_USER_TTL_MS;
        localStorage.setItem(TEMP_USER_STORAGE_KEY, JSON.stringify({
          fullName: cleanFullName, email: cleanEmail, phone: cleanPhone, country,
          role: parentRole === 'dad' ? 'أب' : 'أم', parentRole, city: resolvedCity,
          expiresAt,
        }));
        scheduleTempUserExpiry(expiresAt);
      } catch {
        // Local draft storage is optional and never treated as successful account creation.
      }
    }

    cancelPendingGps();
    setIsSubmitting(true);
    try {
      const authRes = await syncAuthAndLocationWithSupabase({
        cleanName: cleanFullName,
        cleanEmail,
        cleanPassword,
        cleanPhone,
        coreCountry: activeCountryObj.mappedCoreCountry,
        resolvedCity,
      });
      if (generationAtSubmit !== openGenerationRef.current) return;
      if (authRes?.pendingEmailVerification) {
        // Remain on Step 1 (AUTH) so the user can enter the 6-digit OTP verification code
        return;
      }
      if (
        authMode === 'signin' &&
        authRes?.success &&
        authRes.syncedToDb &&
        isValidUuid(authRes.verifiedFamilyUuid) &&
        isValidUuid(authRes.userId)
      ) {
        const restoredChildren: OnboardingChildDraft[] = Array.isArray(authRes.sharedChildren)
          ? authRes.sharedChildren.map((child, idx) => ({
              id: child.id || idx + 1,
              remoteId: child.remote_id,
              name: child.name,
              gender: child.gender === 'girl' ? ('girl' as const) : ('boy' as const),
              ageStagePreset: 'custom' as const,
              birth: child.birth || '2022-05-14',
              interests: child.interests || '',
              avatarTheme:
                child.avatar_theme ||
                (child.gender === 'girl' ? ('artist' as const) : ('astronaut' as const)),
            }))
          : [];

        if (restoredChildren.length > 0) {
          const restoredCountry: CountryCode = resolveCountryCode(
            authRes.family?.country || authRes.user?.country,
            selectedCountryCode
          );
          const restoredCurrency: CurrencyCode = resolveCurrencyCode(
            authRes.family?.currency,
            restoredCountry
          );
          const restoredCity =
            (typeof authRes.family?.city === 'string' && authRes.family.city.trim()) ||
            getDefaultCityForCountry(restoredCountry);
          const restoredRole: 'dad' | 'mom' =
            String(authRes.user?.role || '').toLowerCase() === 'mother' ||
            String(authRes.user?.role || '').toLowerCase() === 'mom'
              ? 'mom'
              : 'dad';
          const restoredParentName =
            (typeof authRes.user?.full_name === 'string' && authRes.user.full_name.trim()) ||
            (typeof authRes.user?.name === 'string' && authRes.user.name.trim()) ||
            (restoredRole === 'dad' ? 'أحمد' : 'مريم');
          const rawRestoredPhone =
            typeof authRes.user?.phone === 'string' ? authRes.user.phone.trim() : '';
          const dialCode = getCountryDialCode(restoredCountry);
          const restoredPhone = rawRestoredPhone
            ? rawRestoredPhone.startsWith('+')
              ? rawRestoredPhone
              : `${dialCode}${rawRestoredPhone.replace(/^0+/, '')}`
            : '';
          const genuineEmailVerified = Boolean(authRes.emailVerified);
          const genuinePhoneVerified = Boolean(authRes.phoneVerified);

          const sessionProfile: UserSessionProfile = {
            userId: authRes.userId,
            sessionToken: '',
            authenticatedAt: new Date().toISOString(),
            onboardingCompleted: true,
            familyId: authRes.verifiedFamilyUuid,
            verifiedFamilyId: authRes.verifiedFamilyUuid,
            isDbVerified: true,
            role: restoredRole,
            parentRole: restoredRole,
            fullName: restoredParentName,
            parentName: restoredParentName,
            email: cleanEmail,
            phone: restoredPhone,
            country: restoredCountry,
            city: restoredCity,
            verificationChannel: 'email',
            isOtpVerified: genuineEmailVerified || genuinePhoneVerified,
            emailVerified: genuineEmailVerified,
            phoneVerified: genuinePhoneVerified,
            isCoParentLinked: false,
            childrenCount: restoredChildren.length,
            syncedToDb: true,
          };

          markOnboardingCompletedForDraft();
    if (typeof OnboardingFlowController.saveAuthenticatedSession === 'function') {
            OnboardingFlowController.saveAuthenticatedSession(sessionProfile, true);
          } else {
            OnboardingFlowController.persistUserSession(sessionProfile, true);
          }

          const primaryRestoredChild = restoredChildren[0];
          onCompleteOnboarding({
            parentName: restoredParentName,
            role: restoredRole,
            country: restoredCountry,
            city: restoredCity,
            currency: restoredCurrency,
            phoneNumber: restoredPhone,
            email: cleanEmail,
            emailVerified: genuineEmailVerified,
            phoneVerified: genuinePhoneVerified,
            childProfile: {
              name: primaryRestoredChild.name,
              birth: primaryRestoredChild.birth,
              gender: primaryRestoredChild.gender,
              interests: primaryRestoredChild.interests,
              avatarTheme: primaryRestoredChild.avatarTheme,
            },
            childrenProfiles: restoredChildren,
            persistedSession: sessionProfile,
            syncedToDb: true,
          });
          return;
        }
      }
      if (generationAtSubmit !== openGenerationRef.current) return;
      if (authRes?.success) {
        setCurrentStep(2);
      } else {
        setErrorMsg(isEn
          ? 'Sign-in could not be completed, so we did not move to the next step. Please check your details and try again.'
          : 'تسجيل الدخول ما كملش، فما روحناش للخطوة اللي بعدها. راجعوا البيانات وحاولوا تاني بهدوء.');
      }
    } finally {
      releaseAsyncBusy(busyToken);
    }
  };

  // بناء قائمة الأطفال مع الطفل اللي لسه مكتوب في النموذج، من غير ما
  // نطلب من أم مشغولة تضغط «إضافة» وبعدين «متابعة» لنفس الطفل.
  const buildChildrenWithPending = (): OnboardingChildDraft[] | null => {
    const trimmed = newChildName.trim();
    if (!trimmed) {
      flagInvalidField('childName', 'onboarding-child-name-input', isEn ? 'Enter your child’s name first.' : 'اكتبوا اسم طفلكم الأول، على مهلكم.');
      return null;
    }
    if (!newChildBirth) {
      flagInvalidField(
        'childBirth',
        'onboarding-child-birth-input',
        isEn
          ? 'Choose their birth date so Nekbaar can match their age — nothing is pre-filled for you.'
          : 'اختاروا تاريخ ميلاده عشان نكبر يناسب عمره، إحنا ما مليناش تاريخ جاهز مكانه.'
      );
      return null;
    }
    const validation = validateChildInput({ name: trimmed, birth: newChildBirth });
    if (!validation.valid) {
      setErrorMsg(
        isEn
          ? 'Please check the birth date — it cannot be in the future.'
          : validation.error || 'راجعوا تاريخ الميلاد وحاولوا تاني بهدوء.'
      );
      return null;
    }
    const currentSanitized = OnboardingFlowController.sanitizeChildrenList(safeChildrenList, true);
    const duplicateIdx = currentSanitized.findIndex(
      (c) =>
        c.name.trim().toLowerCase() === trimmed.toLowerCase() &&
        c.birth.trim() === newChildBirth.trim()
    );
    if (duplicateIdx >= 0) {
      const updated = [...currentSanitized];
      // تصحيح نفس الطفل ما يمسحش اهتماماته أو صورته اللي اخترتوها قبل كده.
      updated[duplicateIdx] = {
        ...updated[duplicateIdx],
        name: trimmed,
        gender: newChildGender,
        birth: newChildBirth,
      };
      return updated;
    }
    const nextId =
      currentSanitized.reduce((maxId, c) => Math.max(maxId, Number(c.id) || 0), 0) + 1;
    return [
      ...currentSanitized,
      {
        id: nextId,
        name: trimmed,
        gender: newChildGender,
        ageStagePreset: 'custom',
        birth: newChildBirth,
        // الاهتمامات اختيار الأسرة بعدين، مش حاجة بنفترضها من ولد/بنت.
        interests: '',
        avatarTheme: newChildGender === 'girl' ? 'artist' : 'astronaut',
      },
    ];
  };

  const handleAddChild = () => {
    setErrorMsg(null);
    const nextList = buildChildrenWithPending();
    if (!nextList) return;
    setChildrenList(nextList);
    setNewChildName('');
    setNewChildBirth('');
  };

  const handleRemoveChild = (id: number | string) => {
    setErrorMsg(null);
    setChildrenList((prev) => prev.filter((c) => String(c.id) !== String(id)));
  };

  const handleProceedFromChildrenStep = () => {
    setErrorMsg(null);
    // كتبتوا اسم طفل ولسه ما ضفتوهوش؟ «متابعة» تضيفه وتكمّل في ضغطة واحدة.
    if (newChildName.trim()) {
      const nextList = buildChildrenWithPending();
      if (!nextList) return;
      setChildrenList(nextList);
      setNewChildName('');
      setNewChildBirth('');
      setActiveView('PARTNER');
      return;
    }
    if (safeChildrenList.length === 0) {
      setErrorMsg(
        isEn
          ? 'Add one child to continue — just a name and birth date for now.'
          : 'ضيفوا طفل واحد عشان نكمّل، اسم وتاريخ ميلاد بس دلوقتي.'
      );
      return;
    }
    setActiveView('PARTNER');
  };

  const handleFinalizeFlow = async (linkCoParent: boolean) => {
    if (asyncBusyRef.current || isSubmitting) return;
    const busyToken = claimAsyncBusy();
    if (busyToken === null) return;
    const generationAtFinalize = openGenerationRef.current;
    const releaseFinalize = () => releaseAsyncBusy(busyToken);
    setErrorMsg(null);
    if (safeChildrenList.length === 0) {
      setErrorMsg(
        isEn
          ? 'Please add at least one child profile before saving.'
          : 'ضيفوا ملف طفل واحد على الأقل قبل الحفظ.'
      );
      setActiveView('CHILDREN');
      releaseFinalize();
      return;
    }

    if (!verifiedUserUuid || !isValidUuid(verifiedUserUuid) || !verifiedFamilyUuid || !isValidUuid(verifiedFamilyUuid) || !authSyncedToDb) {
      setErrorMsg(isEn
        ? 'Verify your account and complete cloud family setup before saving the children.'
        : 'لازم تأكيد البريد وربط مساحة الأسرة يخلصوا قبل حفظ بيانات الأطفال.');
      setActiveView('AUTH');
      releaseFinalize();
      return;
    }

    // تحقق الدعوة قبل حفظ الأطفال: بريد غلط ما يخلّيش إعادة المحاولة
    // تحفظ الأطفال تاني، وبيانات الشريك بتتثبت لحظة الضغط.
    const cleanPartnerEmail = coParentEmail.trim().toLowerCase();
    const partnerNameSnapshot = coParentName.trim();
    const partnerPhoneSnapshot = coParentPhone.trim();
    if (
      linkCoParent &&
      !familyInvitationAccepted &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanPartnerEmail)
    ) {
      flagInvalidField('coParentEmail', 'onboarding-coparent-email-input', isEn
        ? 'Enter the co-parent’s email so we can prepare and link the invitation.'
        : 'اكتبوا بريد ولي الأمر التاني صح عشان نجهّز الدعوة ونربطها بالأسرة.');
      releaseFinalize();
      return;
    }

    setIsSubmitting(true);
    const listToSave = safeChildrenList;

    let childrenSynced = false;
    let childrenSyncError: string | null = null;
    let enrichedChildrenList = listToSave;
    try {
      const saveRes = await saveOnboardingChildrenToSupabase({
        familyId: verifiedFamilyUuid || familyId,
        childrenList: listToSave.map((item, idx) => ({
          id: Number.isFinite(Number(item.id)) && Number(item.id) > 0 ? Number(item.id) : idx + 1,
          remoteId: item.remoteId !== undefined ? String(item.remoteId) : undefined,
          name: item.name,
          birth: item.birth,
          gender: item.gender,
          interests: item.interests,
          avatarTheme: item.avatarTheme,
        })),
      });
      childrenSynced = saveRes.synced;
      childrenSyncError = saveRes.error ? 'sync-pending' : null;
      if (Array.isArray(saveRes.savedChildren) && saveRes.savedChildren.length > 0) {
        enrichedChildrenList = listToSave.map((item, idx) => {
          const localId =
            Number.isFinite(Number(item.id)) && Number(item.id) > 0 ? Number(item.id) : idx + 1;
          const matchedSaved =
            saveRes.savedChildren.find((sc) => sc.id === localId) ||
            saveRes.savedChildren.find((sc) => sc.name === item.name);
          return {
            ...item,
            id: localId,
            remoteId: matchedSaved?.remote_id ?? item.remoteId,
          };
        });
      }
    } catch {
      childrenSynced = false;
      childrenSyncError = null;
    }

    if (generationAtFinalize !== openGenerationRef.current) {
      releaseFinalize();
      return;
    }
    // remoteId المحفوظ يفضل في الحالة: لو الدعوة فشلت وحاولنا تاني،
    // نفس الأطفال يتحدّثوا مش يتكرروا.
    if (enrichedChildrenList !== listToSave) {
      setChildrenList(enrichedChildrenList);
    }
    const finalSyncedToDb = Boolean(authSyncedToDb && childrenSynced);
    if (!childrenSynced) {
      releaseFinalize();
      setDbSyncWarning(isEn
        ? 'We could not confirm your children’s details were saved yet. Please try again before finishing setup.'
        : 'لسه مش قادرين نتأكد إن بيانات الأطفال اتحفظت. حاولوا تاني قبل ما نكمّل، وبياناتكم اللي كتبتوها لسه هنا.');
      return;
    }
    if (!finalSyncedToDb) {
      setDbSyncWarning(
        isEn
          ? 'Could not sync with cloud database; your family profile was saved locally on this device.'
          : 'الحفظ في حساب الأسرة ما تمش، بس ملف الأسرة والأطفال اتحفظ على الجهاز ده.'
      );
    }

    const coreCountry = activeCountryObj.mappedCoreCountry;
    const finalCity = resolvedSelectedCityId;
    const primaryChild = listToSave[0];
    const cleanParentName = fullName.trim();
    const trimmedPhoneInput = phone.trim();
    const cleanPhone = trimmedPhoneInput
      ? trimmedPhoneInput.startsWith('+')
        ? trimmedPhoneInput
        : `${activeCountryObj.dialCode}${trimmedPhoneInput.replace(/^0+/, '')}`
      : '';

    let coParentInvitationPending = false;
    if (linkCoParent && !familyInvitationAccepted) {
      const invitationRes = await linkCoParentAccountInSupabase({
        familyId: verifiedFamilyUuid,
        partnerRole: parentRole === 'dad' ? 'mother' : 'father',
        partnerName: partnerNameSnapshot,
        partnerPhone: partnerPhoneSnapshot,
        partnerEmail: cleanPartnerEmail,
        country: coreCountry,
        method: 'qr_token',
      });
      if (generationAtFinalize !== openGenerationRef.current) {
        releaseFinalize();
        return;
      }
      if (!invitationRes.invitationCreated) {
        releaseFinalize();
        setErrorMsg(isEn
          ? 'The family invitation could not be prepared yet. Please try again, or skip for now.'
          : 'ما قدرناش نجهّز دعوة الأسرة دلوقتي. حاولوا تاني، أو تخطّوا الخطوة دي وكمّلوا بعدين.');
        return;
      }
      coParentInvitationPending = true;
    }

    // Never mark an account as verified simply because database synchronization succeeded!
    const genuineEmailVerified = Boolean(emailVerifiedState);
    const genuinePhoneVerified = Boolean(phoneVerifiedState);

    const sessionProfile: UserSessionProfile = {
      userId: verifiedUserUuid,
      sessionToken: '',
      authenticatedAt: new Date().toISOString(),
      onboardingCompleted: true,
      familyId: verifiedFamilyUuid,
      verifiedFamilyId: verifiedFamilyUuid,
      isDbVerified: finalSyncedToDb,
      role: parentRole,
      parentRole,
      fullName: cleanParentName,
      parentName: cleanParentName,
      email: email.trim(),
      phone: cleanPhone,
      country: coreCountry,
      city: finalCity,
      verificationChannel: 'email',
      isOtpVerified: genuineEmailVerified || genuinePhoneVerified,
      emailVerified: genuineEmailVerified,
      phoneVerified: genuinePhoneVerified,
      isCoParentLinked: familyInvitationAccepted,
      coParentName: coParentName.trim(),
      coParentEmail: coParentEmail.trim(),
      coParentPhone: coParentPhone.trim(),
      childrenCount: listToSave.length,
      syncedToDb: finalSyncedToDb,
    };

    markOnboardingCompletedForDraft();
    if (typeof OnboardingFlowController.saveAuthenticatedSession === 'function') {
      OnboardingFlowController.saveAuthenticatedSession(sessionProfile, true);
    } else {
      OnboardingFlowController.persistUserSession(sessionProfile, true);
    }

    releaseFinalize();
    onCompleteOnboarding({
      parentName: cleanParentName,
      role: parentRole,
      country: coreCountry,
      city: finalCity,
      currency: getSuggestedCurrencyForCountry(coreCountry),
      phoneNumber: cleanPhone,
      email: sessionProfile.email,
      emailVerified: genuineEmailVerified,
      phoneVerified: genuinePhoneVerified,
      childProfile: {
        name: primaryChild.name,
        gender: primaryChild.gender,
        birth: primaryChild.birth,
        interests: primaryChild.interests,
        avatarTheme: primaryChild.avatarTheme,
      },
      childrenProfiles: enrichedChildrenList,
      isCoParentLinked: familyInvitationAccepted,
      coParentInvitationPending,
      coParentName: sessionProfile.coParentName,
      coParentEmail: sessionProfile.coParentEmail,
      coParentPhone: sessionProfile.coParentPhone,
      verificationChannel: 'email',
      persistedSession: sessionProfile,
      syncedToDb: finalSyncedToDb,
      dbSyncError: childrenSyncError,
    });
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      id="onboarding-wizard-modal"
      data-testid="onboarding-wizard-modal"
      role="dialog"
      aria-modal="true"
      aria-busy={isSubmitting}
      aria-label={isEn ? 'Nekbaar Authentication' : 'نكبر'}
      dir={isEn ? 'ltr' : 'rtl'}
      className={`nk-agent-motion nk-dialog-focus fixed inset-0 z-50 h-dvh bg-slate-100/95 dark:bg-[#0B131A] overflow-hidden flex flex-col items-center justify-center px-4 pt-safe pb-safe focus:outline-none ${motionEnabled ? '' : 'nk-agent-still'}`}
    >
      <div className="w-full max-w-[430px] min-h-0 mx-auto my-auto flex flex-col justify-center">
        {/* Zero-scroll compact authentication card (controlled internal scroll fallback for virtual keyboards/landscape) */}
        <div className="onboarding-card-scroll w-full max-h-[calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-12px)] overflow-y-auto overscroll-contain rounded-3xl bg-white dark:bg-[#101D26] border border-slate-200/80 dark:border-[#1E3646] shadow-xl p-3 sm:p-4 space-y-2 relative">
          {!isMandatoryGateway && (
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              aria-label={isEn ? 'Close' : 'إغلاق'}
              className="absolute top-2.5 end-2.5 min-w-11 min-h-11 rounded-full bg-slate-100 dark:bg-[#142430] text-slate-600 dark:text-slate-300 flex items-center justify-center text-xs font-bold hover:bg-slate-200 transition-colors motion-reduce:transition-none cursor-pointer disabled:cursor-wait disabled:opacity-60 focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0d9488] focus-visible:ring-offset-2"
            >
              ✕
            </button>
          )}

          {/* Compact Language Switcher (44x44 touch target, top-start corner, preserves card dimensions & state) */}
          <button
            type="button"
            id="onboarding-language-switcher"
            data-testid="onboarding-language-switcher"
            onClick={handleSwitchLanguage}
            aria-label={isEn ? 'Switch language to Arabic' : 'تغيير اللغة إلى الإنجليزية'}
            title={isEn ? 'العربية' : 'English'}
            className="absolute top-2 start-2 min-w-[44px] min-h-[44px] px-2.5 rounded-full bg-slate-100/90 dark:bg-[#142430] border border-slate-200/80 dark:border-[#1E3646] text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1 text-[11px] font-black hover:bg-teal-50 dark:hover:bg-[#183040] hover:border-[#0d9488]/40 transition-colors motion-reduce:transition-none cursor-pointer z-10 focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0d9488] focus-visible:ring-offset-2"
          >
            <span aria-hidden="true" className="text-xs leading-none">🌐</span>
            <span>{isEn ? 'عربي' : 'EN'}</span>
          </button>

          {/* Compact Brand Header: Logo + Brand Name + Official Slogan ("مساحة تجمعنا.. وبحبهم نكبر") */}
          <div className="flex items-center justify-center gap-2.5 text-start">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#0d9488] to-[#14b8a6] flex items-center justify-center shadow-xs shrink-0">
              <span className="text-base font-black text-white select-none">ن</span>
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                {isEn ? 'Nekbaar' : 'نكبر'}
              </h1>
              <p
                data-testid="onboarding-brand-slogan"
                className="text-[11px] font-extrabold text-[#0f766e] dark:text-[#2DD4BF] leading-tight"
              >
                {isEn ? 'Our shared space.. growing with love' : 'مساحة تجمعنا.. وبحبهم نكبر'}
              </p>
            </div>
          </div>

          {/* تقدم واضح لأم مشغولة: إحنا فين، وفاضل إيه، من غير مفاجآت */}
          <div
            data-testid="onboarding-progress"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={3}
            aria-valuenow={currentStep}
            aria-valuetext={
              isEn
                ? `Step ${currentStep} of 3: ${currentStep === 1 ? 'Your account' : currentStep === 2 ? 'Your children' : 'Optional invite'}`
                : `الخطوة ${currentStep} من 3: ${currentStep === 1 ? 'حسابكم' : currentStep === 2 ? 'أطفالكم' : 'دعوة اختيارية'}`
            }
            aria-label={
              isEn
                ? `Step ${currentStep} of 3`
                : `الخطوة ${currentStep} من 3`
            }
            className="space-y-1"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-slate-500 dark:text-slate-400">
              <span className={currentStep === 1 ? 'text-[#0f766e] dark:text-[#2DD4BF]' : ''}>
                {isEn ? 'Your account' : 'حسابكم'}
              </span>
              <span className={currentStep === 2 ? 'text-[#0f766e] dark:text-[#2DD4BF]' : ''}>
                {isEn ? 'Your children' : 'أطفالكم'}
              </span>
              <span className={currentStep === 3 ? 'text-[#0f766e] dark:text-[#2DD4BF]' : ''}>
                {isEn ? 'Optional invite' : 'دعوة اختيارية'}
              </span>
            </div>
            <div className="flex gap-1" aria-hidden="true">
              {[1, 2, 3].map((step) => (
                <span
                  key={step}
                  className={`h-1.5 flex-1 rounded-full transition-colors motion-reduce:transition-none ${
                    step <= currentStep
                      ? parentRole === 'mom'
                        ? 'bg-rose-400'
                        : 'bg-[#0d9488]'
                      : 'bg-slate-200 dark:bg-[#1E3646]'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* جرعة حضور واحدة بس بتتبدّل حسب الحالة: ترحيب/خطوة، تحميل، نجاح، أو خطأ بلطف */}
          {errorMsg ? (
            <NekbaarAgentMoment
              kind="error"
              size={44}
              language={isEn ? 'en' : 'ar'}
              profile={agentProfile}
              motionEnabled={motionEnabled}
              message={errorMsg}
              detail={
                isEn
                  ? "I'm right here — let's try again calmly."
                  : 'أنا جنبكم، هنحاول تاني بهدوء.'
              }
            />
          ) : dbSyncWarning ? (
            <div
              role="status"
              data-testid="onboarding-db-sync-warning"
              className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 px-3 py-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300 text-center"
            >
              {dbSyncWarning}
            </div>
          ) : familyInvitationAccepted && activeView === 'PARTNER' ? (
            <NekbaarAgentMoment
              kind="success"
              size={44}
              language={isEn ? 'en' : 'ar'}
              profile={agentProfile}
              motionEnabled={motionEnabled}
              message={
                isEn
                  ? 'Your account has joined the existing family space successfully.'
                  : 'دعوة الأسرة اتقبلت، وحسابكم بقى مربوط بمساحة الأسرة.'
              }
            />
          ) : activeView === 'AUTH' && !isSubmitting ? (
            /* أول انطباع: الشخصيتين معًا (الأم المرجانية والأب التيل) من غير
               افتراض مين اللي بيسجّل، وقيمة واضحة في سطرين قبل أي بيانات. */
            <div
              data-testid="onboarding-value-prop"
              className="flex items-center gap-3 rounded-2xl border border-teal-500/25 bg-gradient-to-l from-rose-50 via-white to-teal-50 dark:from-[#2a1a22] dark:via-[#101D26] dark:to-[#0f2a2e] px-3 py-2"
            >
              <NekbaarAgentDuo size={54} mood="welcome" lively data-testid="onboarding-welcome-duo" />
              <div className="min-w-0 text-start">
                <p className="text-[13px] font-black leading-5 text-slate-900 dark:text-white">
                  {authMode === 'signup'
                    ? isEn
                      ? 'Welcome to Nekbaar — your family, growing together.'
                      : 'أهلًا بيكم في نكبر، مساحة أسرتكم تكبر معاكم.'
                    : isEn
                      ? 'Welcome back to Nekbaar.'
                      : 'نورتوا نكبر من جديد.'}
                </p>
                <p className="text-[11px] font-bold leading-5 text-slate-600 dark:text-slate-300">
                  {authMode === 'signup'
                    ? isEn
                      ? 'Routine, age-fit content and family services in one calm place. Basics first — the rest at your pace.'
                      : 'روتين أطفالكم ومحتوى يناسب عمرهم وخدمات أسرتكم في مكان واحد هادي. الأساسيات الأول، والباقي على مهلكم.'
                    : isEn
                      ? 'Continue where you left off, at your pace.'
                      : 'كمّلوا من مكان ما وقفتوا، على مهلكم خالص.'}
                </p>
              </div>
            </div>
          ) : (
            <NekbaarAgentMoment
              kind={isSubmitting ? 'loading' : 'welcome'}
              size={44}
              announce={false}
              language={isEn ? 'en' : 'ar'}
              profile={agentProfile}
              motionEnabled={motionEnabled}
              message={
                isSubmitting
                  ? isEn
                    ? 'One moment… getting things ready.'
                    : 'لحظة واحدة… بجهّزها ليكم.'
                  : activeView === 'AUTH'
                    ? authMode === 'signup'
                      ? isEn
                        ? 'Welcome to Nekbaar — one small step and we start together.'
                        : 'أهلًا بيكم في نكبر، خطوة صغيرة ونبدأ سوا.'
                      : isEn
                        ? 'Welcome back — continue at your pace.'
                        : 'نورتوا نكبر، كمّلوا على مهلكم.'
                    : activeView === 'CHILDREN'
                      ? isEn
                        ? "Lovely — now let's meet your children."
                        : 'حلو قوي، دلوقتي نعرّف على أطفالكم.'
                      : isEn
                        ? 'Last step, entirely at your pace.'
                        : 'آخر خطوة، وبراحتكم خالص.'
              }
              detail={
                activeView === 'PARTNER' && !isSubmitting
                  ? isEn
                    ? 'The invitation is optional — you can skip it for now.'
                    : 'الدعوة اختيارية، تقدروا تتخطوها دلوقتي.'
                  : undefined
              }
            />
          )}

          {pendingVerificationEmail && (
            <div
              data-testid="auth-otp-verification-box"
              className="rounded-2xl bg-teal-50 dark:bg-[#142430] border border-teal-300 dark:border-teal-700/60 p-2.5 space-y-2"
            >
              <p role="status" aria-live="polite" className="text-[11px] font-extrabold text-teal-900 dark:text-teal-200 text-center">
                {otpStatusMsg ||
                  (isEn
                    ? `Verify your email (${pendingVerificationEmail})`
                    : `تأكيد البريد الإلكتروني (${pendingVerificationEmail})`)}
              </p>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  dir="ltr"
                  data-testid="auth-otp-code-input"
                  value={verificationOtpCode}
                  disabled={isSubmitting}
                  maxLength={6}
                  onChange={(e) => setVerificationOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder={isEn ? '6-digit OTP code' : 'رمز التحقق (6 أرقام)'}
                  aria-label={isEn ? 'Verification code' : 'رمز التحقق'}
                  className="flex-1 min-w-0 min-h-11 px-3 rounded-xl border border-teal-300 dark:border-[#1E3646] bg-white dark:bg-[#101D26] text-xs font-bold text-slate-900 dark:text-white text-center"
                />
                <button
                  type="button"
                  data-testid="auth-otp-verify-btn"
                  onClick={handleVerifyIdentityOtp}
                  disabled={isSubmitting}
                  aria-busy={isSubmitting}
                  className="min-h-11 px-3.5 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-black cursor-pointer disabled:cursor-wait disabled:opacity-70 focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0d9488] focus-visible:ring-offset-2"
                >
                  {isEn ? 'Verify' : 'تأكيد'}
                </button>
              </div>
              <div className="text-center">
                <button
                  type="button"
                  data-testid="auth-otp-resend-btn"
                  onClick={handleResendIdentityOtp}
                  disabled={isSubmitting}
                  className="min-h-11 px-3 rounded-xl text-[11px] font-bold text-[#0f766e] dark:text-[#2DD4BF] hover:underline cursor-pointer disabled:cursor-wait disabled:opacity-60 focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0d9488] focus-visible:ring-offset-2"
                >
                  {isEn ? 'Resend verification code' : 'إعادة إرسال رمز التحقق'}
                </button>
              </div>
            </div>
          )}

          {/* =================================================================
              VIEW 1: ZERO-SCROLL COMPACT MOBILE SIGN-IN / REGISTRATION GATEWAY
              ================================================================= */}
          {activeView === 'AUTH' && (
            <form onSubmit={handleFirstStepSubmit} className="space-y-1.5" noValidate>
              {/* 1. Compact Segmented Toggle: Registration vs Sign-In */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-[#142430] border border-slate-200/70 dark:border-[#1E3646]">
                <button
                  type="button"
                  data-testid="auth-tab-signup"
                  disabled={isSubmitting}
                  aria-pressed={authMode === 'signup'}
                  onClick={() => switchAuthMode('signup')}
                  className={`min-h-11 rounded-xl text-xs font-black transition-all motion-reduce:transition-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/70 focus-visible:ring-offset-1 ${
                    authMode === 'signup'
                      ? 'bg-white dark:bg-[#0f766e] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isEn ? 'Create Account' : 'إنشاء حساب'}
                </button>
                <button
                  type="button"
                  data-testid="auth-tab-signin"
                  disabled={isSubmitting}
                  aria-pressed={authMode === 'signin'}
                  onClick={() => switchAuthMode('signin')}
                  className={`min-h-11 rounded-xl text-xs font-black transition-all motion-reduce:transition-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/70 focus-visible:ring-offset-1 ${
                    authMode === 'signin'
                      ? 'bg-white dark:bg-[#0f766e] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isEn ? 'Sign In' : 'تسجيل الدخول'}
                </button>
              </div>

              {/* 2. Family Role Selector Quick Toggle: [أب / Father] or [أم / Mother] */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="role-toggle-dad"
                  disabled={isSubmitting}
                  aria-pressed={parentRole === 'dad'}
                  onClick={() => handleSelectRole('dad')}
                  className={`min-h-11 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all motion-reduce:transition-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/70 focus-visible:ring-offset-1 ${
                    parentRole === 'dad'
                      ? 'border-[#0d9488] bg-[#0d9488]/10 text-[#0f766e] dark:text-[#2DD4BF]'
                      : 'border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span>👨🏻‍🍼</span>
                  <span>{isEn ? 'Father' : 'أب'}</span>
                </button>
                <button
                  type="button"
                  data-testid="role-toggle-mom"
                  disabled={isSubmitting}
                  aria-pressed={parentRole === 'mom'}
                  onClick={() => handleSelectRole('mom')}
                  className={`min-h-11 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all motion-reduce:transition-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/70 focus-visible:ring-offset-1 ${
                    parentRole === 'mom'
                      ? 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                      : 'border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span>👩🏻‍🍼</span>
                  <span>{isEn ? 'Mother' : 'أم'}</span>
                </button>
              </div>

              {/* 3. Full Name (الاسم الكامل) */}
              {authMode === 'signup' && (
                <div>
                  <input
                    id="auth-full-name-input"
                    data-testid="auth-full-name-input"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    disabled={isSubmitting}
                    maxLength={120}
                    aria-invalid={invalidField === 'fullName' || undefined}
                    onChange={(e) => { invalidateVerifiedAuth(false); if (invalidField === 'fullName') setInvalidField(null); setFullName(e.target.value); }}
                    placeholder={isEn ? 'Full Name' : 'الاسم الكامل'}
                    aria-label={isEn ? 'Full Name' : 'الاسم الكامل'}
                    className="w-full min-h-11 px-3.5 rounded-xl border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-[#0d9488] focus-visible:ring-2 focus-visible:ring-[#0d9488]/60 focus-visible:ring-offset-1 transition-colors"
                  />
                </div>
              )}

              {/* 4. Email & Password side-by-side compact 2-column grid */}
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  id="auth-email-input"
                  data-testid="auth-email-input"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  disabled={isSubmitting}
                  maxLength={254}
                  aria-invalid={invalidField === 'email' || undefined}
                  onChange={(e) => { invalidateVerifiedAuth(true); if (invalidField === 'email') setInvalidField(null); setEmail(e.target.value); }}
                  placeholder={isEn ? 'Email Address' : 'البريد الإلكتروني'}
                  aria-label={isEn ? 'Email Address' : 'البريد الإلكتروني'}
                  className="w-full min-h-11 px-3 rounded-xl border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-[#0d9488] focus-visible:ring-2 focus-visible:ring-[#0d9488]/60 focus-visible:ring-offset-1 transition-colors text-start"
                />
                <input
                  id="auth-password-input"
                  data-testid="auth-password-input"
                  type="password"
                  dir="ltr"
                  autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  disabled={isSubmitting}
                  maxLength={128}
                  aria-invalid={invalidField === 'password' || undefined}
                  onChange={(e) => { invalidateVerifiedAuth(true); if (invalidField === 'password') setInvalidField(null); setPassword(e.target.value); }}
                  placeholder={authMode === 'signup' ? (isEn ? 'Password (8+ characters)' : 'كلمة المرور (8 حروف أو أكتر)') : (isEn ? 'Password' : 'كلمة المرور')}
                  aria-label={isEn ? 'Password' : 'كلمة المرور'}
                  className="w-full min-h-11 px-3 rounded-xl border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-[#0d9488] focus-visible:ring-2 focus-visible:ring-[#0d9488]/60 focus-visible:ring-offset-1 transition-colors text-start"
                />
              </div>

              {/* 5 & 6. Location + Combined Dial-Code/Currency Badge & Phone Input */}
              {authMode === 'signup' && (
                <>
                  {/* Unified Country + City + GPS Location Row */}
                  <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5 items-center">
                    <CompactPortalDropdown
                      id="auth-country-select"
                      testId="auth-country-select"
                      dir={isEn ? 'ltr' : 'rtl'}
                      ariaLabel={isEn ? 'Country' : 'الدولة'}
                      value={selectedCountryCode}
                      disabled={isSubmitting}
                      options={SUPPORTED_ACCOUNT_COUNTRIES.map((countryItem) => ({
                        value: countryItem.code,
                        label: `${isEn ? countryItem.nameEn : countryItem.nameAr} (${countryItem.dialCode})`,
                      }))}
                      onChange={(nextVal) => {
                        gpsSeqRef.current += 1;
                        setIsLocatingGps(false);
                        setLocationMode('manual');
                        invalidateVerifiedAuth(false);
                        setSelectedCountryCode(nextVal as SupportedAccountCountry);
                      }}
                    />

                    <CompactPortalDropdown
                      id="auth-city-select"
                      testId="auth-city-select"
                      dir={isEn ? 'ltr' : 'rtl'}
                      ariaLabel={isEn ? 'City' : 'المدينة'}
                      value={resolvedSelectedCityId}
                      disabled={isSubmitting}
                      options={activeCityOptions.map((cityItem) => ({
                        value: cityItem.id,
                        label: isEn
                          ? cityItem.labelEn || cityItem.nameEn
                          : cityItem.labelAr || cityItem.nameAr,
                      }))}
                      onChange={(nextVal) => {
                        gpsSeqRef.current += 1;
                        setIsLocatingGps(false);
                        setLocationMode('manual');
                        invalidateVerifiedAuth(false);
                        setSelectedCityAr(nextVal);
                      }}
                    />

                    <button
                      type="button"
                      data-testid="location-mode-gps-btn"
                      onClick={handleDetectCurrentLocationGps}
                      disabled={isSubmitting || isLocatingGps}
                      title={isEn ? 'Detect Current Location (GPS)' : 'تحديد الموقع الحالي (GPS)'}
                      aria-label={isEn ? 'Current Location' : 'الموقع الحالي'}
                      aria-busy={isLocatingGps}
                      className={`min-h-11 px-2.5 rounded-xl border text-[11px] font-extrabold inline-flex items-center justify-center gap-1 transition-all motion-reduce:transition-none cursor-pointer disabled:cursor-wait disabled:opacity-60 shrink-0 ${
                        locationMode === 'gps'
                          ? 'border-[#0d9488] bg-[#0d9488]/12 text-[#0f766e] dark:text-[#2DD4BF]'
                          : 'border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span aria-hidden="true">📍</span>
                      <span>{isLocatingGps ? '...' : 'GPS'}</span>
                    </button>
                  </div>

                  {/* Combined Country Dial-Code/Currency Badge + Phone Input */}
                  <div className="flex items-center gap-1.5" dir="ltr">
                    <div
                      data-testid="onboarding-region-summary"
                      title={`${isEn ? activeCountryObj.nameEn : activeCountryObj.nameAr} · ${
                        isEn
                          ? resolvedSelectedCity.labelEn || resolvedSelectedCity.nameEn || activeCountryObj.defaultCityEn
                          : resolvedSelectedCity.labelAr || resolvedSelectedCity.nameAr
                      }`}
                      className="min-h-11 px-3 rounded-xl border border-teal-500/30 bg-teal-50/80 dark:bg-[#142430] text-[11px] font-black text-teal-900 dark:text-[#2DD4BF] inline-flex items-center justify-center gap-1 shrink-0 tabular-nums"
                    >
                      <span>{activeCountryObj.dialCode}</span>
                      <span className="opacity-60">·</span>
                      <span>{getSuggestedCurrencyForCountry(activeCountryObj.mappedCoreCountry)}</span>
                    </div>
                    <input
                      id="auth-phone-input"
                      data-testid="auth-phone-input"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      disabled={isSubmitting}
                      maxLength={32}
                      aria-invalid={invalidField === 'phone' || undefined}
                      onChange={(e) => { invalidateVerifiedAuth(false); if (invalidField === 'phone') setInvalidField(null); setPhone(e.target.value); }}
                      placeholder={isEn ? `Phone, e.g. ${activeCountryObj.phonePlaceholder}` : `رقم الجوال، مثال ${activeCountryObj.phonePlaceholder}`}
                      aria-label={isEn ? 'Phone Number' : 'رقم الهاتف'}
                      className="w-full min-h-11 px-3.5 rounded-xl border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-[#0d9488] focus-visible:ring-2 focus-visible:ring-[#0d9488]/60 focus-visible:ring-offset-1 transition-colors"
                    />
                  </div>
                </>
              )}

              {authMode === 'signup' && (
                <p data-testid="onboarding-location-hint" className="text-[11px] font-bold leading-5 text-slate-500 dark:text-slate-400 text-center">
                  {isEn
                    ? 'Please check the country and city are yours — they set the dial code, currency and nearby services.'
                    : 'اتأكدوا إن الدولة والمدينة بتوعكم فعلًا، عشان بيظبطوا كود الجوال والعملة والخدمات القريبة.'}
                </p>
              )}

              {/* موافقة صادقة قبل الإرسال: إيه بيُستخدم وليه، ومن غير وعود زيادة */}
              {authMode === 'signup' && (
                <p data-testid="onboarding-consent-note" className="rounded-xl bg-slate-50 dark:bg-[#142430] border border-slate-200/70 dark:border-[#1E3646] px-3 py-2 text-[11px] font-bold leading-5 text-slate-600 dark:text-slate-300 text-center">
                  {isEn
                    ? 'By continuing, we use your name, email, phone and city to create your family space and secure sign-in. Precise location is never required — GPS runs only if you tap it, and only the city is kept.'
                    : 'بالمتابعة، هنستخدم الاسم والبريد والجوال والمدينة لإنشاء مساحة أسرتكم وتأمين الدخول. الموقع الدقيق مش مطلوب أبدًا؛ GPS بيشتغل بس لو ضغطتوا عليه، واللي بيتحفظ هو المدينة بس.'}
                </p>
              )}

              {/* 7. Primary Action Button ("متابعة" / "Next") */}
              <button
                type="submit"
                id="auth-primary-submit-btn"
                data-testid="auth-primary-submit-btn"
                disabled={isSubmitting}
                className="w-full min-h-11 rounded-xl bg-[#0f766e] hover:bg-[#115e59] active:scale-[0.99] motion-reduce:active:scale-100 text-white text-xs font-black shadow-sm transition-all motion-reduce:transition-none cursor-pointer flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/70 focus-visible:ring-offset-1"
              >
                {isSubmitting
                  ? isEn
                    ? 'Loading...'
                    : 'جاري المتابعة...'
                  : isEn
                  ? 'Next'
                  : 'متابعة'}
              </button>

              {/* 8. Secondary Preview Action — زرار واحد صادق، مش اتنين لنفس المعاينة */}
              <div data-testid="auth-preview-actions">
                <button
                  type="button"
                  id="auth-review-app-btn"
                  data-testid="auth-review-app-btn"
                  disabled={isSubmitting}
                  onClick={onPreviewRequest}
                  className="w-full min-h-11 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#269db4] text-white text-[11px] font-black shadow-2xs hover:brightness-105 active:scale-[0.98] motion-reduce:active:scale-100 transition-all motion-reduce:transition-none flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span aria-hidden="true">👀</span>
                  <span>{isEn ? 'Try a preview with sample data' : 'جرّبوا معاينة ببيانات تجريبية'}</span>
                </button>
                <p data-testid="auth-preview-note" className="mt-1 text-center text-[11px] font-bold leading-5 text-slate-500 dark:text-slate-400">
                  {isEn
                    ? 'No account needed. Preview changes are not saved to a real family account.'
                    : 'من غير حساب، وتغييرات المعاينة مش هتتحفظ على حساب أسرة حقيقي.'}
                </p>
              </div>

              {/* 9. Compact Social Logins Row: Gmail, iCloud, Facebook, Outlook */}
              <div className="pt-0.5 space-y-1">
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    data-testid="social-auth-gmail"
                    disabled={isSubmitting}
                    onClick={() => handleSocialQuickAuth('gmail')}
                    title="Gmail"
                    aria-label="Gmail"
                    className="min-h-11 rounded-xl border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] hover:border-slate-300 flex items-center justify-center gap-1 px-1.5 transition-all motion-reduce:transition-none active:scale-95 motion-reduce:active:scale-100 cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M12 10.2v3.6h5.1c-.2 1.2-.9 2.2-1.9 2.9l3.1 2.4c1.8-1.7 2.8-4.1 2.8-7 0-.7-.1-1.3-.2-1.9H12z"
                      />
                      <path
                        fill="#34A853"
                        d="M6.6 14.3l-.7.5-2.5 1.9C5 19.8 8.2 22 12 22c2.7 0 5-.9 6.6-2.4l-3.1-2.4c-.9.6-2 .9-3.5.9-2.7 0-5-1.8-5.8-4.3z"
                      />
                      <path
                        fill="#4A90E2"
                        d="M3.4 7.3C2.5 9 2 10.9 2 13s.5 4 1.4 5.7l3.2-2.4c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L3.4 7.3z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M12 5.8c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.8 14.7 2 12 2 8.2 2 5 4.2 3.4 7.3l3.2 2.4c.8-2.5 3.1-3.9 5.4-3.9z"
                      />
                    </svg>
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 truncate">
                      Gmail
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="social-auth-icloud"
                    disabled={isSubmitting}
                    onClick={() => handleSocialQuickAuth('icloud')}
                    title="iCloud"
                    aria-label="iCloud"
                    className="min-h-11 rounded-xl border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] hover:border-slate-300 flex items-center justify-center gap-1 px-1.5 transition-all motion-reduce:transition-none active:scale-95 motion-reduce:active:scale-100 cursor-pointer"
                  >
                    <svg
                      className="w-3.5 h-3.5 text-slate-900 dark:text-white shrink-0"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.53 4.08zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                    </svg>
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 truncate">
                      iCloud
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="social-auth-facebook"
                    disabled={isSubmitting}
                    onClick={() => handleSocialQuickAuth('facebook')}
                    title="Facebook"
                    aria-label="Facebook"
                    className="min-h-11 rounded-xl border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] hover:border-slate-300 flex items-center justify-center gap-1 px-1.5 transition-all motion-reduce:transition-none active:scale-95 motion-reduce:active:scale-100 cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#1877F2"
                        d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c5.05-.5 9-4.76 9-9.95z"
                      />
                    </svg>
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 truncate">
                      Facebook
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="social-auth-outlook"
                    disabled={isSubmitting}
                    onClick={() => handleSocialQuickAuth('outlook')}
                    title="Outlook"
                    aria-label="Outlook"
                    className="min-h-11 rounded-xl border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] hover:border-slate-300 flex items-center justify-center gap-1 px-1.5 transition-all motion-reduce:transition-none active:scale-95 motion-reduce:active:scale-100 cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#F25022" d="M3 3h8.5v8.5H3z" />
                      <path fill="#7FBA00" d="M12.5 3H21v8.5h-8.5z" />
                      <path fill="#00A4EF" d="M3 12.5h8.5V21H3z" />
                      <path fill="#FFB900" d="M12.5 12.5H21V21h-8.5z" />
                    </svg>
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 truncate">
                      Outlook
                    </span>
                  </button>
                </div>
              </div>

              {/* 10. Bottom Toggle between Login and Registration */}
              <div className="text-center">
                <button
                  type="button"
                  data-testid="auth-mode-toggle-btn"
                  disabled={isSubmitting}
                  onClick={() => switchAuthMode(authMode === 'signup' ? 'signin' : 'signup')}
                  className="min-h-11 px-3 rounded-xl text-[11px] font-bold text-[#0f766e] dark:text-[#2DD4BF] hover:underline inline-flex items-center justify-center cursor-pointer"
                >
                  {authMode === 'signup'
                    ? isEn
                      ? 'Already have an account? Sign In'
                      : 'عندكم حساب؟ سجّلوا دخول'
                    : isEn
                    ? 'Create a new account'
                    : 'إنشاء حساب جديد'}
                </button>
              </div>
            </form>
          )}

          {/* =================================================================
              VIEW 2: MINIMALIST CHILDREN PROFILES SETUP (ملفات الأطفال)
              ================================================================= */}
          {activeView === 'CHILDREN' && (
            <div className="space-y-4">
              <div className="text-center">
                <h2 className="text-base font-black text-slate-800 dark:text-slate-100">
                  {isEn ? 'Children’s Profiles' : 'ملفات أطفالكم'}
                </h2>
                <p className="mt-1 text-[12px] font-bold leading-relaxed text-slate-500 dark:text-slate-400">
                  {isEn
                    ? 'Just a name and birth date for now, so routine and content fit their age. Everything else can come later, at your pace.'
                    : 'اسم وتاريخ ميلاد بس دلوقتي، عشان الروتين والمحتوى يناسبوا عمرهم. والباقي بعدين على مهلكم.'}
                </p>
              </div>

              {/* Existing Children Pills */}
              <div className="space-y-2 max-h-[210px] overflow-y-auto pr-0.5">
                {safeChildrenList.map((child) => {
                  const ageInfo = calculateChildAge(child.birth, language);
                  return (
                    <div
                      key={child.id}
                      className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-teal-500/10 flex items-center justify-center shrink-0">
                          <ThreeDChildAvatar
                            gender={child.gender}
                            theme={child.avatarTheme}
                            size={28}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                            {child.name}
                          </p>
                          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                            {ageInfo.label}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveChild(child.id)}
                        aria-label={isEn ? `Remove ${child.name}` : `حذف ${child.name}`}
                        className="min-w-[48px] min-h-[48px] rounded-full text-slate-400 hover:text-rose-500 flex items-center justify-center text-xs font-bold cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Add Child Form */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-[#1E3646]">
                <input
                  id="onboarding-child-name-input"
                  data-testid="onboarding-child-name-input"
                  type="text"
                  value={newChildName}
                  maxLength={80}
                  aria-invalid={invalidField === 'childName' || undefined}
                  onChange={(e) => { if (invalidField === 'childName') setInvalidField(null); setNewChildName(e.target.value); }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddChild();
                    }
                  }}
                  placeholder={isEn ? 'Child Name' : 'اسم الطفل'}
                  aria-label={isEn ? 'Child Name' : 'اسم الطفل'}
                  className="w-full min-h-[48px] px-5 rounded-full border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-sm font-bold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-[#0d9488] focus-visible:ring-2 focus-visible:ring-[#0d9488]/60 focus-visible:ring-offset-1"
                />

                <div className="grid grid-cols-2 gap-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      aria-pressed={newChildGender === 'boy'}
                      onClick={() => setNewChildGender('boy')}
                      className={`min-h-[48px] rounded-full border text-xs font-black cursor-pointer transition-colors ${
                        newChildGender === 'boy'
                          ? 'border-[#0d9488] bg-[#0d9488]/10 text-[#0f766e] dark:text-[#2DD4BF]'
                          : 'border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isEn ? 'Boy' : 'ولد'}
                    </button>
                    <button
                      type="button"
                      aria-pressed={newChildGender === 'girl'}
                      onClick={() => setNewChildGender('girl')}
                      className={`min-h-[48px] rounded-full border text-xs font-black cursor-pointer transition-colors ${
                        newChildGender === 'girl'
                          ? 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                          : 'border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isEn ? 'Girl' : 'بنت'}
                    </button>
                  </div>

                  <label className="block">
                    <span className="sr-only">{isEn ? 'Birth date' : 'تاريخ الميلاد'}</span>
                    <input
                    id="onboarding-child-birth-input"
                    data-testid="onboarding-child-birth-input"
                    type="date"
                    value={newChildBirth}
                    aria-invalid={invalidField === 'childBirth' || undefined}
                    onChange={(e) => { if (invalidField === 'childBirth') setInvalidField(null); setNewChildBirth(e.target.value); }}
                    aria-label={isEn ? 'Birth Date' : 'تاريخ الميلاد'}
                    className="w-full min-h-[48px] px-3 rounded-full border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-[#0d9488] focus-visible:ring-2 focus-visible:ring-[#0d9488]/60 focus-visible:ring-offset-1"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleAddChild}
                  className="w-full min-h-[48px] rounded-full border border-[#0d9488]/40 bg-[#0d9488]/10 text-[#0f766e] dark:text-[#2DD4BF] text-xs font-black hover:bg-[#0d9488]/20 transition-colors cursor-pointer"
                >
                  + {isEn ? 'Add Child' : 'إضافة طفل'}
                </button>
              </div>

              {/* Navigation Buttons */}
              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  id="onboarding-children-next-btn"
                  data-testid="onboarding-children-next-btn"
                  onClick={handleProceedFromChildrenStep}
                  className="w-full min-h-[48px] rounded-full bg-[#0f766e] hover:bg-[#115e59] active:scale-[0.99] motion-reduce:active:scale-100 text-white text-sm font-black shadow-md transition-all motion-reduce:transition-none cursor-pointer flex items-center justify-center"
                >
                  {isEn ? 'Next' : 'متابعة'}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('AUTH')}
                  className="w-full min-h-[48px] rounded-full text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {isEn ? 'Back' : 'رجوع'}
                </button>
              </div>
            </div>
          )}

          {/* =================================================================
              VIEW 3: OPTIONAL CO-PARENT LINKING (ربط حساب الشريك)
              ================================================================= */}
          {activeView === 'PARTNER' && (
            <div className="space-y-4">
              <div className="text-center">
                <h2 className="text-base font-black text-slate-800 dark:text-slate-100">
                  {isEn ? 'Invite a Co-Parent' : 'دعوة ولي الأمر الآخر'}
                </h2>
                <p className="mt-1 text-[12px] font-bold leading-relaxed text-slate-500 dark:text-slate-400">
                  {isEn
                    ? 'Only if you want to. Skipping now changes nothing — you can decide later.'
                    : 'بس لو حابين. تخطيها دلوقتي مش هيغيّر حاجة، وتقدروا تقرروا بعدين.'}
                </p>
              </div>

              {!familyInvitationAccepted && <div className="space-y-3">
                <input
                  type="text"
                  value={coParentName}
                  maxLength={120}
                  disabled={isSubmitting}
                  onChange={(e) => setCoParentName(e.target.value)}
                  placeholder={isEn ? 'Co-Parent Name' : 'اسم ولي الأمر الآخر'}
                  aria-label={isEn ? 'Co-Parent Name' : 'اسم ولي الأمر الآخر'}
                  className="w-full min-h-[48px] px-5 rounded-full border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-sm font-bold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-[#0d9488] focus-visible:ring-2 focus-visible:ring-[#0d9488]/60 focus-visible:ring-offset-1"
                />
                <input
                  id="onboarding-coparent-email-input"
                  data-testid="onboarding-coparent-email-input"
                  type="email"
                  dir="ltr"
                  value={coParentEmail}
                  maxLength={254}
                  disabled={isSubmitting}
                  aria-invalid={invalidField === 'coParentEmail' || undefined}
                  onChange={(e) => { if (invalidField === 'coParentEmail') setInvalidField(null); setCoParentEmail(e.target.value); }}
                  placeholder={isEn ? 'Co-Parent Email' : 'بريد ولي الأمر الآخر'}
                  aria-label={isEn ? 'Co-Parent Email' : 'بريد ولي الأمر الآخر'}
                  className="w-full min-h-[48px] px-5 rounded-full border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-sm font-bold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-[#0d9488] focus-visible:ring-2 focus-visible:ring-[#0d9488]/60 focus-visible:ring-offset-1 text-start"
                />
                <input
                  type="tel"
                  dir="ltr"
                  value={coParentPhone}
                  maxLength={32}
                  disabled={isSubmitting}
                  onChange={(e) => setCoParentPhone(e.target.value)}
                  placeholder={isEn ? 'Co-Parent Phone' : 'رقم جوال ولي الأمر الآخر'}
                  aria-label={isEn ? 'Co-Parent Phone' : 'رقم جوال ولي الأمر الآخر'}
                  className="w-full min-h-[48px] px-5 rounded-full border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-sm font-bold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-[#0d9488] focus-visible:ring-2 focus-visible:ring-[#0d9488]/60 focus-visible:ring-offset-1 text-start"
                />
                <p data-testid="onboarding-coparent-consent-note" className="text-[11px] font-bold leading-5 text-slate-500 dark:text-slate-400 text-center">
                  {isEn
                    ? 'We only prepare an invitation for this email. No one joins your family space until they sign in with that exact email and confirm it.'
                    : 'إحنا بنجهّز دعوة على البريد ده بس، ومحدش هينضم لمساحة الأسرة غير لما يسجّل بنفس البريد ويأكّده بنفسه.'}
                </p>
              </div>}

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  id="onboarding-complete-btn"
                  data-testid="onboarding-complete-btn"
                  disabled={isSubmitting}
                  onClick={() => handleFinalizeFlow(true)}
                  className="w-full min-h-[48px] rounded-full bg-[#0f766e] hover:bg-[#115e59] active:scale-[0.99] motion-reduce:active:scale-100 text-white text-sm font-black shadow-md transition-all motion-reduce:transition-none cursor-pointer flex items-center justify-center"
                >
                  {isSubmitting
                    ? isEn
                      ? 'Saving...'
                      : 'جاري الحفظ...'
                    : isEn
                    ? 'Link & Start'
                    : 'ربط الحساب والبدء'}
                </button>

                <button
                  type="button"
                  data-testid="onboarding-skip-coparent-btn"
                  disabled={isSubmitting}
                  onClick={() => handleFinalizeFlow(false)}
                  className="w-full min-h-[48px] rounded-full border border-slate-200 dark:border-[#1E3646] bg-slate-50 dark:bg-[#142430] text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer flex items-center justify-center"
                >
                  {isEn ? 'Skip for now' : 'تخطّوا دلوقتي'}
                </button>
              </div>
            </div>
          )}

          <footer
            data-testid="onboarding-registration-copyright"
            className="mt-3 border-t border-slate-100 dark:border-[#1E3646] pt-2.5 pb-0.5 text-center"
          >
            <p className="text-[12px] leading-5 font-bold text-slate-500 dark:text-slate-400">
              {isEn
                ? 'Nekbaar © 2027 — All rights reserved'
                : 'نكبر © ٢٠٢٧'}
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
};
