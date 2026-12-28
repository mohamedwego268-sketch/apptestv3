import React, { useEffect, useRef, useState } from 'react';
import {
  FamilySpaceState,
  ParentThemeRole,
  CountryCode,
  LanguageCode,
  CurrencyCode,
  ALL_ARAB_COUNTRY_CODES,
  ALL_ARAB_CURRENCIES,
  ARAB_COUNTRIES_REGISTRY,
  CURRENCY_METADATA_MAP,
  CalendarDisplayMode,
  COUNTRY_CITIES_MAP,
  getCountryMetadata,
  getDefaultCityForCountry,
  locText,
  MAX_IMPORTED_FAMILY_JSON_CHARS,
  ParentProfileThemeSpec,
  resolveCityRegionId,
} from '../domain/familySpaceCore';
import { getCardBackgroundSpec } from '../domain/cardBackgrounds';
import { t } from '../domain/i18n';
import { MasterPatternCard, PrimaryCtaButton, SoftFilledIcon, UnifiedBadge, CollapsibleSectionCard, NekbaarCharacterPresence, NEKBAAR_MOTION_CLASSES, NEKBAAR_ACCESSIBILITY_CLASSES } from '../components/DesignSystem';
import { useNekbaarAgentProfile } from '../components/NekbaarAgentAvatar';
import { SectionToolsDrawer } from '../components/SectionToolsDrawer';

export interface ProfileSettingsSectionProps {
  state: FamilySpaceState;
  /** بلد/مدينة/عملة العرض لولي الأمر النشط (من ملفه) — للعرض في الترويسة بس،
   *  وإعدادات دولة خدمة الأسرة تحت بتفضل من state زي ما هي. */
  displayCountry?: CountryCode;
  displayCity?: string;
  displayCurrency?: CurrencyCode;
  parentProfileSpec: ParentProfileThemeSpec;
  unreadNotifCount: number;
  showInnerSettings: boolean;
  onToggleShowInnerSettings: () => void;
  onOpenOnboardingModal: () => void;
  onNavigateTo: (page: 'family' | 'children' | 'services' | 'notifications' | 'privacy' | 'terms' | 'contact') => void;
  onToggleDarkMode: () => void;
  settingsParentName: string;
  onChangeSettingsParentName: (val: string) => void;
  settingsRole: ParentThemeRole;
  onChangeSettingsRole: (val: ParentThemeRole) => void;
  settingsLanguage: LanguageCode;
  onChangeSettingsLanguage: (val: LanguageCode) => void;
  settingsCalendarMode: CalendarDisplayMode;
  onChangeSettingsCalendarMode: (val: CalendarDisplayMode) => void;
  onSaveGeneralSettings: () => void;
  onExportJson: () => void;
  // Promise بتتحل في كل النهايات (نجاح/رفض/خطأ/إلغاء)؛ void للتوافق الرجعي.
  onImportJsonFile: (e: React.ChangeEvent<HTMLInputElement>) => void | Promise<void>;
  onOpenConfirmResetModal: () => void;
  onSignOut: () => void;
  onShowToast: (msg: string) => void;
  settingsCountry: CountryCode;
  onCountryChangeInSettings: (val: CountryCode) => void;
  settingsCity: string;
  onChangeSettingsCity: (val: string) => void;
  settingsCurrency: CurrencyCode;
  onChangeSettingsCurrency: (val: CurrencyCode) => void;
  settingsPhoneInput: string;
  onChangeSettingsPhoneInput: (val: string) => void;
  currencySuggestionBanner: CurrencyCode | null;
  onAcceptCurrencySuggestion: (currency: CurrencyCode) => void;
  settingsOtpStep: boolean;
  settingsOtpCode: string;
  onChangeSettingsOtpCode: (val: string) => void;
  onSaveBottomInternationalAndPhone: () => void | Promise<void>;
}

export const ProfileSettingsSection: React.FC<ProfileSettingsSectionProps> = ({
  state,
  displayCountry,
  displayCity,
  displayCurrency,
  parentProfileSpec,
  unreadNotifCount,
  showInnerSettings,
  onToggleShowInnerSettings,
  onOpenOnboardingModal,
  onNavigateTo,
  onToggleDarkMode,
  settingsParentName,
  onChangeSettingsParentName,
  settingsRole,
  onChangeSettingsRole,
  settingsLanguage,
  onChangeSettingsLanguage,
  settingsCalendarMode,
  onChangeSettingsCalendarMode,
  onSaveGeneralSettings,
  onExportJson,
  onImportJsonFile,
  onOpenConfirmResetModal,
  onSignOut,
  onShowToast,
  settingsCountry,
  onCountryChangeInSettings,
  settingsCity,
  onChangeSettingsCity,
  settingsCurrency,
  onChangeSettingsCurrency,
  settingsPhoneInput,
  onChangeSettingsPhoneInput,
  currencySuggestionBanner,
  onAcceptCurrencySuggestion,
  settingsOtpStep,
  settingsOtpCode,
  onChangeSettingsOtpCode,
  onSaveBottomInternationalAndPhone,
}) => {
  const lang = state.language;
  // من غير اختيار محفوظ الخط يفضل افتراضي — زيارة البروفايل لوحدها
  // ما تصغّرش خط التطبيق ولا تكتب اختيار ما اتعملش.
  const [fontScale, setFontScale] = useState<'compact' | 'standard' | 'large'>(() => {
    try {
      const saved = window.localStorage.getItem('nekbaar-font-scale-v1');
      if (saved === 'compact' || saved === 'large' || saved === 'standard') return saved;
      const applied = document.documentElement.dataset.fontScale;
      return applied === 'compact' || applied === 'large' ? applied : 'standard';
    } catch {
      return 'standard';
    }
  });
  const chooseFontScale = (size: 'compact' | 'standard' | 'large') => {
    setFontScale(size);
    try {
      window.localStorage.setItem('nekbaar-font-scale-v1', size);
    } catch {
      // اختيار الجلسة يفضل شغال، بس ما نوعدش إنه هيتفتكر بعد الإغلاق.
      onShowToast(lang === 'en' ? 'Text size changed for now, but this browser could not save it.' : 'حجم الخط اتغيّر دلوقتي، بس المتصفح ما قدرش يحفظ الاختيار.');
    }
  };

  // إيقاف الحركة من المصدر الموحد نفسه بتاع المساعد: بيقرأ أي إيقاف
  // قديم (حتى من مفتاح المساعد بس)، وتبديله هنا أو هناك يبان في الاتنين.
  const { motionEnabled, setMotionEnabled } = useNekbaarAgentProfile();
  const motionOff = !motionEnabled;

  useEffect(() => {
    document.documentElement.dataset.fontScale = fontScale;
  }, [fontScale]);

  // اختيار حجم الخط في تبويب تاني يبان هنا من غير تحديث الصفحة.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== 'nekbaar-font-scale-v1') return;
      if (event.newValue === 'compact' || event.newValue === 'standard' || event.newValue === 'large') {
        setFontScale(event.newValue);
      } else if (event.key === 'nekbaar-font-scale-v1' || event.key === null) {
        // الاختيار اتمسح في تبويب تاني: نرجع للافتراضي بدل قيمة قديمة.
        setFontScale('standard');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const otpInputRef = useRef<HTMLInputElement | null>(null);
  const previousOtpStepRef = useRef(settingsOtpStep);
  useEffect(() => {
    // خطوة الرمز ظهرت دلوقتي بس: التركيز يروح لها. لو كانت ظاهرة من
    // أول فتح الشاشة ما نسرقش التركيز من اللي بيتصفح.
    if (settingsOtpStep && !previousOtpStepRef.current) {
      otpInputRef.current?.focus({ preventScroll: true });
    }
    previousOtpStepRef.current = settingsOtpStep;
  }, [settingsOtpStep]);

  const [dismissedCurrencySuggestion, setDismissedCurrencySuggestion] = useState<string | null>(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  // تصدير النسخة الاحتياطية مشاركة لملف فيه بيانات الأسرة، فمش بيحصل
  // بضغطة عابرة: خطوة تأكيد بتقول إيه اللي هيطلع وإزاي يتحفظ بأمان.
  const [exportConfirmSource, setExportConfirmSource] = useState<'drawer' | 'backup' | null>(null);
  const actionGuardRef = useRef<Record<string, number>>({});
  const onceBriefly = (key: string, ms = 900) => {
    const now = Date.now();
    if (now - (actionGuardRef.current[key] || 0) < ms) return false;
    actionGuardRef.current[key] = now;
    return true;
  };
  const [importingBackup, setImportingBackup] = useState(false);
  const importingBackupRef = useRef(false);
  // القفل بيفك في finally بعد إشارة اكتمال الاستيراد، مش بمؤقّت:
  // قراءة سريعة ما تستناش، وقراءة بطيئة ما تفتحش باب استيراد تاني يسبقها.
  // أثناء الحفظ الحقول بتتقفل: تعديل في النص ما يتلخبطش مع نتيجة
  // التحقق، ولا يبان إنه اتحفظ وهو لسه ما اتبعتش.
  const [savingBottom, setSavingBottom] = useState(false);
  const savingBottomRef = useRef(false);
  const currencySuggestionKey = currencySuggestionBanner ? `${settingsCountry}:${currencySuggestionBanner}` : null;

  // حد الحجم قبل أي قراءة: الملف الكبير ما يوصلش لمعالج الاستيراد أصلًا،
  // فمفيش قراءة كاملة لملف ضخم في الذاكرة قبل الرفض.
  const handleImportBackupFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (importingBackupRef.current) { event.target.value = ''; return; }
    const file = event.target.files?.[0];
    if (!file) return;
    const looksJson = file.type === 'application/json' || file.name.toLowerCase().endsWith('.json');
    if (!looksJson) {
      onShowToast(lang === 'en' ? 'Please choose a Nekbaar backup file in JSON format.' : 'اختاروا ملف نسخة احتياطية من نكبر بصيغة JSON.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_IMPORTED_FAMILY_JSON_CHARS) {
      onShowToast(lang === 'en' ? 'That backup file is larger than the safe import limit (about 4 MB). Nothing was imported.' : 'ملف النسخة الاحتياطية أكبر من حد الاستيراد الآمن (حوالي ٤ ميجا). ما اتستوردش حاجة.');
      event.target.value = '';
      return;
    }
    // ملف واحد في المرة: اختيار تاني أثناء القراءة ما يسبقش الأول ويتلخبط الترتيب.
    importingBackupRef.current = true;
    setImportingBackup(true);
    try {
      await onImportJsonFile(event);
    } catch {
      onShowToast(lang === 'en' ? 'That backup could not be imported. Your current data is unchanged.' : 'ما قدرناش نستورد النسخة دي. بياناتكم الحالية زي ما هي، ما اتغيرتش.');
    } finally {
      importingBackupRef.current = false;
      setImportingBackup(false);
    }
  };

  const generalSettingsDirty =
    settingsParentName.trim() !== (state.parentName || '').trim() ||
    settingsRole !== state.role ||
    settingsLanguage !== state.language ||
    settingsCalendarMode !== state.calendarMode;

  const closeExportConfirmation = (source: 'drawer' | 'backup') => {
    setExportConfirmSource(null);
    window.requestAnimationFrame(() => {
      const trigger = source === 'drawer'
        ? document.querySelector<HTMLElement>('[data-testid="section-tool-chip-export-backup"]')
        : document.getElementById('settings-export-backup-btn');
      trigger?.focus({ preventScroll: true });
    });
  };

  const renderExportConfirmation = (source: 'drawer' | 'backup') => (
    <div
      data-testid={`settings-export-confirm-${source}`}
      role="group"
      aria-labelledby={`settings-export-confirm-title-${source}`}
      className="rounded-2xl border border-amber-300 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/25 px-3.5 py-3 space-y-2.5"
    >
      <p id={`settings-export-confirm-title-${source}`} className="text-xs font-extrabold text-[var(--color-text)]">
        {lang === 'en' ? 'Before you export: this file holds family data' : 'قبل التصدير: الملف ده فيه بيانات الأسرة'}
      </p>
      <p className="text-[11px] font-semibold leading-5 text-[var(--color-muted)]">
        {lang === 'en'
          ? 'It can include children, family members and routines. Keep it private — do not share it publicly or in group chats. If another parent needs it, send it directly and only to them.'
          : 'ممكن يشمل الأطفال وأفراد الأسرة والروتين. خلّوه خاص، ومش للمشاركة العامة ولا جروبات المحادثة. ولو ولي الأمر التاني محتاجه، يتبعت له مباشرة وليه بس.'}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          autoFocus
          onClick={() => closeExportConfirmation(source)}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] text-xs font-extrabold text-[var(--color-text)] cursor-pointer ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing}`}
        >
          {lang === 'en' ? 'Not now' : 'مش دلوقتي'}
        </button>
        <button
          type="button"
          onClick={() => {
            if (!onceBriefly('export')) return;
            setExportConfirmSource(null);
            onExportJson();
          }}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-xs font-extrabold text-white cursor-pointer ${NEKBAAR_MOTION_CLASSES.press} ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing}`}
        >
          {lang === 'en' ? 'I understand — export privately' : 'فاهمين — صدّروا النسخة بخصوصية'}
        </button>
      </div>
    </div>
  );

  return (
    <section className="space-y-2.5" aria-label={lang === 'en' ? 'Profile & Settings' : 'حساب الأسرة والإعدادات'}>
      {/* Compact Profile Hero Warm Image Card for Unified Family Space */}
      <div
        className={`image-bg-card rounded-xl p-2.5 space-y-2 ${NEKBAAR_MOTION_CLASSES.reveal}`}
        style={{
          backgroundImage: getCardBackgroundSpec('settings', state.darkMode).backgroundImageCss,
          borderColor: parentProfileSpec.badgeBorderCss,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <NekbaarCharacterPresence variant="duo" mood="calm" size={56} className="shrink-0" />
            <div className="min-w-0">
              <span
                style={{
                  backgroundColor: parentProfileSpec.badgeBgCss,
                  color: parentProfileSpec.badgeTextCss,
                  borderColor: parentProfileSpec.badgeBorderCss,
                }}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold border shadow-2xs"
              >
                <SoftFilledIcon id="family" size={12} boxSize="sm" />
                <span>{lang === 'en' ? parentProfileSpec.roleBadgeEn : parentProfileSpec.roleBadgeAr}</span>
              </span>
              <h2 className="image-card-title text-sm font-extrabold mt-0.5 leading-snug">
                {lang === 'en' ? parentProfileSpec.greetingEn : parentProfileSpec.greetingAr}
              </h2>
              <div className="image-card-subtitle text-[11px] font-bold tabular-nums leading-tight" data-testid="profile-display-location">
                {getCountryMetadata(displayCountry ?? state.country).flag}{' '}
                {lang === 'en'
                  ? getCountryMetadata(displayCountry ?? state.country).nameEn
                  : getCountryMetadata(displayCountry ?? state.country).nameAr}{' '}
                · {locText(displayCity || state.city || getDefaultCityForCountry(displayCountry ?? state.country), lang)} · {displayCurrency ?? state.currency}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <PrimaryCtaButton variant="orange" size="sm" onClick={onOpenOnboardingModal}>
              {lang === 'en' ? 'Edit Account & City' : 'تحديث بيانات الحساب والموقع'}
            </PrimaryCtaButton>
          </div>
        </div>
      </div>

      {/* Standardized Section Tools (أدوات القسم) immediately after the top profile banner */}
      <SectionToolsDrawer
        language={lang}
        sectionId="settings"
        titleAr="أدوات الإعدادات"
        titleEn="Settings tools"
        subtitleAr="مظهر وراحة وخصوصية واختصارات سريعة"
        subtitleEn="Appearance, comfort, privacy & shortcuts"
        badgeCount={unreadNotifCount}
        badgeCountLabelAr="إشعارات غير مقروءة"
        badgeCountLabelEn="unread notifications"
        quickActions={[
          {
            id: 'toggle-inner-settings',
            icon: '⚙️',
            labelAr: showInnerSettings ? 'إخفاء كل الإعدادات' : 'كل إعدادات الحساب',
            labelEn: showInnerSettings ? 'Hide All Settings' : 'All App Settings',
            active: showInnerSettings,
            onClick: onToggleShowInnerSettings,
          },
          {
            id: 'country-language',
            icon: '🌍',
            labelAr: 'البلد واللغة',
            labelEn: 'Country & Language',
            onClick: () => {
              if (!showInnerSettings) onToggleShowInnerSettings();
              onShowToast(lang === 'en'
                ? 'Settings are open below: language is in the first card, country and city in the last one. Changes apply after Save.'
                : 'فتحنا الإعدادات تحت: اللغة في أول بطاقة، والبلد والمدينة في آخر بطاقة. التغيير بيطبق بعد الحفظ.');
            },
          },
          {
            id: 'notifications',
            icon: '🔔',
            labelAr: 'الإشعارات',
            labelEn: 'Notifications',
            badge: unreadNotifCount > 0 ? unreadNotifCount : undefined,
            onClick: () => onNavigateTo('notifications'),
          },
          {
            id: 'edit-account',
            icon: '✏️',
            labelAr: 'تعديل الحساب والمدينة',
            labelEn: 'Edit Account & City',
            onClick: onOpenOnboardingModal,
          },
          {
            id: 'family-permissions',
            icon: '👨‍👩‍👧‍👦',
            labelAr: 'الأسرة والصلاحيات',
            labelEn: 'Family & Permissions',
            onClick: () => onNavigateTo('family'),
          },
          {
            id: 'export-backup',
            icon: '💾',
            labelAr: 'تصدير نسخة احتياطية',
            labelEn: 'Export Backup',
            closeOnSelect: false,
            onClick: () => setExportConfirmSource('drawer'),
          },
        ]}
      >
        <div className="space-y-2.5">
          <div className="text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
            {lang === 'en' ? 'Quick Appearance & Comfort' : 'اختصارات المظهر والراحة'}
          </div>
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-1.5">
            <button
              id="profile-dark-mode-switch"
              type="button"
              role="switch"
              aria-checked={Boolean(state.darkMode)}
              aria-label={lang === 'en' ? 'Dark mode' : 'الوضع الليلي'}
              onClick={onToggleDarkMode}
              className={`min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] cursor-pointer ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing}`}
            >
              {state.darkMode ? (lang === 'en' ? '☀️ Day Mode' : '☀️ الوضع النهاري') : (lang === 'en' ? '🌙 Night Mode' : '🌙 الوضع الليلي')}
            </button>
            {confirmSignOut ? (
              <span className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => { setConfirmSignOut(false); if (onceBriefly('signout', 2000)) onSignOut(); }} className={`min-h-[44px] px-3 py-1.5 rounded-xl bg-rose-600 text-xs font-extrabold text-white cursor-pointer ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing}`}>{lang === 'en' ? 'Yes, sign out' : 'أيوه، اخرج'}</button>
                <button type="button" autoFocus onClick={() => { setConfirmSignOut(false); window.requestAnimationFrame(() => document.getElementById('profile-sign-out-btn')?.focus({ preventScroll: true })); }} className={`min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] text-xs font-extrabold text-[var(--color-text)] cursor-pointer ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing}`}>{lang === 'en' ? 'Stay' : 'خلّيني هنا'}</button>
              </span>
            ) : (
              <button
                id="profile-sign-out-btn"
                type="button"
                onClick={() => setConfirmSignOut(true)}
                className={`min-h-[44px] px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs font-extrabold text-rose-700 dark:text-rose-300 cursor-pointer ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing}`}
              >
                {lang === 'en' ? 'Sign Out' : 'تسجيل الخروج'}
              </button>
            )}
          </div>

          <div className="rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] px-3 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[var(--color-text)]">{lang === 'en' ? 'App text size' : 'حجم خطوط التطبيق'}</p>
              <p className="text-[11px] text-[var(--color-muted)]">{lang === 'en' ? 'Applies across all screens' : 'يتطبق على شاشات التطبيق بالكامل'}</p>
            </div>
            <div className="inline-flex max-w-full flex-wrap rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] p-0.5" role="group" aria-label={lang === 'en' ? 'App text size' : 'حجم خطوط التطبيق'}>
              {(['compact', 'standard', 'large'] as const).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => chooseFontScale(size)}
                  aria-pressed={fontScale === size}
                  className={`min-h-[44px] min-w-[44px] px-2.5 rounded-lg text-[11px] font-extrabold transition-colors ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing} ${fontScale === size ? 'bg-[color-mix(in_srgb,var(--color-accent)_65%,black)] text-white shadow-sm' : 'text-[var(--color-muted)]'}`}
                >
                  {size === 'compact' ? (lang === 'en' ? 'Small' : 'صغير') : size === 'standard' ? (lang === 'en' ? 'Default' : 'افتراضي') : (lang === 'en' ? 'Large' : 'كبير')}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] px-3 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[var(--color-text)]">{lang === 'en' ? 'Decorative motion' : 'الحركات الزخرفية'}</p>
              <p id="profile-motion-off-description" className="text-[11px] text-[var(--color-muted)]">
                {lang === 'en'
                  ? 'Stops floating, sparkles and celebration motion; content stays as is'
                  : 'بيوقف الطفو والنجوم وحركات الاحتفال، والمحتوى بيفضل زي ما هو'}
              </p>
            </div>
            <button
              id="profile-motion-off-switch"
              type="button"
              role="switch"
              aria-checked={motionOff}
              aria-label={lang === 'en' ? 'Stop decorative motion' : 'إيقاف الحركات الزخرفية'}
              aria-describedby="profile-motion-off-description"
              onClick={() => setMotionEnabled?.(motionOff)}
              className={`min-h-[44px] min-w-[44px] px-3 rounded-xl border text-[11px] font-extrabold cursor-pointer ${NEKBAAR_MOTION_CLASSES.press} ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing} ${
                motionOff
                  ? 'border-transparent bg-[color-mix(in_srgb,var(--color-accent)_65%,black)] text-white shadow-sm'
                  : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] text-[var(--color-text)]'
              }`}
            >
              {motionOff ? (lang === 'en' ? 'Off — tap to turn on' : 'موقوفة — اضغطوا للتشغيل') : (lang === 'en' ? 'On — tap to stop' : 'شغالة — اضغطوا للإيقاف')}
            </button>
          </div>
          {exportConfirmSource === 'drawer' && renderExportConfirmation('drawer')}
        </div>
      </SectionToolsDrawer>

      {/* Inner Settings Section inside Profile Screen */}
      {showInnerSettings && (
        <div className="space-y-5" aria-label={lang === 'en' ? 'Settings inside Profile' : 'الإعدادات داخل صفحة الحساب'}>
          <div className="section-heading-block">
            <h3 className="section-heading-centered">
              {lang === 'en' ? 'Settings & Account Preferences' : 'تفضيلات الحساب والتطبيق'}
            </h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 1. Experience & Interface Preferences */}
            <CollapsibleSectionCard
              title={lang === 'en' ? 'Theme, Language & Calendar' : 'الشكل واللغة والتاريخ'}
              subtitle={lang === 'en' ? 'Personalize your profile, appearance and language' : 'اختار شكل التطبيق واللغة وطريقة عرض التاريخ'}
              iconId="settings"
              badgeLabel={lang === 'en' ? 'Preferences' : 'تفضيلات العرض'}
              badgeTone="purple"
              cardTone="purple"
              defaultOpen={true}
            >
              <div className="space-y-4">
                <div>
                  <label htmlFor="parentName" className="block text-xs font-bold text-[var(--color-muted)] mb-1">
                    {lang === 'en' ? 'Parent or Family Name' : 'اسم ولي الأمر أو الأسرة'}
                  </label>
                  <input
                    id="parentName"
                    type="text"
                    autoComplete="name"
                    maxLength={80}
                    value={settingsParentName}
                    onChange={(e) => onChangeSettingsParentName(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-base sm:text-sm text-[var(--color-text)]"
                  />
                </div>

                <div>
                  <label htmlFor="parentRole" className="block text-xs font-bold text-[var(--color-muted)] mb-1">
                    {lang === 'en' ? 'Visual Theme & Parent Mode' : 'اختار شكل التطبيق'}
                  </label>
                  <select
                    id="parentRole"
                    value={settingsRole}
                    onChange={(e) => onChangeSettingsRole(e.target.value as ParentThemeRole)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-base sm:text-sm text-[var(--color-text)]"
                  >
                    <option value="mom">{lang === 'en' ? 'Mother — Coral' : 'الأم — مرجاني'}</option>
                    <option value="dad">{lang === 'en' ? 'Father — Teal' : 'الأب — تيل'}</option>
                    <option value="high-contrast">
                      {lang === 'en' ? 'High Contrast — Readability' : 'ألوان أوضح — لسهولة القراءة'}
                    </option>
                  </select>
                </div>

                <p className="text-[11px] font-semibold leading-5 text-[var(--color-muted)]">
                  {lang === 'en'
                    ? 'Mom is coral and Dad is teal across Nekbaar. Language and theme changes apply only after you save below.'
                    : 'الأم مرجانية والأب تيل في نكبر كلها. تغيير اللغة والشكل بيطبق بس بعد الحفظ من تحت.'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="settingsLanguage" className="block text-xs font-bold text-[var(--color-muted)] mb-1">
                      {lang === 'en' ? 'Interface Language' : 'لغة الواجهة'}
                    </label>
                    <select
                      id="settingsLanguage"
                      value={settingsLanguage}
                      onChange={(e) => onChangeSettingsLanguage(e.target.value as LanguageCode)}
                      className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-base sm:text-sm text-[var(--color-text)]"
                    >
                      <option value="ar">{t(lang, 'langAr')}</option>
                      <option value="en">{t(lang, 'langEn')}</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="settingsCalendarMode" className="block text-xs font-bold text-[var(--color-muted)] mb-1">
                      {lang === 'en' ? 'Calendar Date Display' : 'طريقة عرض التاريخ'}
                    </label>
                    <select
                      id="settingsCalendarMode"
                      value={settingsCalendarMode}
                      onChange={(e) => onChangeSettingsCalendarMode(e.target.value as CalendarDisplayMode)}
                      className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-base sm:text-sm text-[var(--color-text)]"
                    >
                      <option value="both">{t(lang, 'calendarBoth')}</option>
                      <option value="gregorian">{t(lang, 'calendarGregorian')}</option>
                      <option value="hijri">{t(lang, 'calendarHijri')}</option>
                    </select>
                  </div>
                </div>

                {generalSettingsDirty && (
                  <p role="status" data-testid="settings-general-unsaved-note" className="text-[11px] font-extrabold leading-5 text-amber-700 dark:text-amber-300">
                    {lang === 'en'
                      ? 'You have unsaved changes here — tap Save changes to apply the name, theme, language and calendar.'
                      : 'في تغييرات لسه ما اتحفظتش هنا — اضغطوا «حفظ التغييرات» عشان الاسم والشكل واللغة والتاريخ يتطبقوا.'}
                  </p>
                )}
                <PrimaryCtaButton variant="purple" onClick={() => { if (onceBriefly('save-general')) onSaveGeneralSettings(); }}>
                  {generalSettingsDirty
                    ? (lang === 'en' ? 'Save Changes' : 'حفظ التغييرات')
                    : (lang === 'en' ? 'Save Preferences' : 'حفظ التفضيلات')}
                </PrimaryCtaButton>
              </div>
            </CollapsibleSectionCard>

            {/* 2. Data Backup, Restore & 3D Asset Manifest */}
            <div className="space-y-5">
              <CollapsibleSectionCard
                id="settings-json-backup"
                title={lang === 'en' ? 'Data Backup & Restore' : 'النسخ الاحتياطي واستعادة البيانات'}
                subtitle={lang === 'en' ? 'Export or import your family profile locally' : 'تصدير أو استيراد ملف بيانات أسرتك بأمان'}
                iconId="shield"
                badgeLabel={lang === 'en' ? 'Local Backup' : 'نسخة احتياطية محلية'}
                badgeTone="emerald"
                cardTone="emerald"
                defaultOpen={false}
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      id="settings-export-backup-btn"
                      type="button"
                      aria-expanded={exportConfirmSource === 'backup'}
                      onClick={() => setExportConfirmSource('backup')}
                      className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-extrabold border border-[var(--color-border)] bg-[var(--color-control-bg)] text-[var(--color-text)] shadow-2xs inline-flex items-center gap-1.5 cursor-pointer ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing}`}
                    >
                      <SoftFilledIcon id="shield" size={16} />
                      <span>{lang === 'en' ? 'Export Backup' : 'تصدير نسخة احتياطية'}</span>
                    </button>

                    <label className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-extrabold border border-[var(--color-border)] bg-[var(--color-control-bg)] text-[var(--color-text)] shadow-2xs inline-flex items-center gap-1.5 focus-within:[outline:3px_solid_var(--color-focus)] focus-within:[outline-offset:3px] ${importingBackup ? 'cursor-wait opacity-60' : 'cursor-pointer'}`}>
                      <SoftFilledIcon id="sparkles" size={16} />
                      <span>{importingBackup ? (lang === 'en' ? 'Importing…' : 'بنستورد…') : (lang === 'en' ? 'Import Backup File' : 'استيراد ملف بيانات')}</span>
                      <input
                        type="file"
                        disabled={importingBackup}
                        aria-busy={importingBackup}
                        accept="application/json,.json" aria-describedby="settings-import-backup-hint"
                        onChange={handleImportBackupFile}
                        className="sr-only"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={onOpenConfirmResetModal}
                      className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-extrabold border border-red-200 dark:border-red-900/60 bg-[var(--color-control-bg)] text-red-700 dark:text-red-300 cursor-pointer ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing}`}
                    >
                      {lang === 'en' ? 'Reset Account Data' : 'مسح وإعادة ضبط البيانات'}
                    </button>
                  </div>

                  {exportConfirmSource === 'backup' && renderExportConfirmation('backup')}
                  <p id="settings-import-backup-hint" className="text-[11px] font-bold leading-5 text-[var(--color-muted)]">
                    {lang === 'en' ? 'Import accepts a Nekbaar JSON backup up to about 4 MB; larger files are refused before they are read.' : 'الاستيراد بيقبل نسخة نكبر الاحتياطية بصيغة JSON لحد حوالي ٤ ميجا، والملف الأكبر بيترفض قبل ما يتقرأ.'}
                  </p>
                  <p data-testid="settings-backup-privacy-note" className="text-[11px] font-bold leading-5 text-[var(--color-muted)]">
                    {lang === 'en' ? 'An exported backup contains your family data — keep the file somewhere private, like you would a family document.' : 'النسخة المصدّرة فيها بيانات أسرتكم، فخلّوا الملف في مكان خاص زي أي مستند عائلي مهم.'}
                  </p>
                  <div className="pt-3 border-t border-emerald-200/60 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onShowToast(
                          lang === 'en'
                            ? `Current local data: ${state.kids.length} kids, ${state.family.length} family members, ${state.tasks.length} routine tasks.`
                            : `البيانات المحلية الحالية: ${state.kids.length} أطفال، ${state.family.length} أفراد عائلة، و${state.tasks.length} مهام روتين.`
                        )
                      }
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold border border-[var(--color-border)] bg-[var(--color-control-bg)] text-[var(--color-text)] hover:border-[var(--color-accent)] cursor-pointer ${NEKBAAR_MOTION_CLASSES.press} ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing}`}
                    >
                      {lang === 'en' ? 'Show Local Data Counts' : 'عرض أعداد البيانات المحلية'}
                    </button>
                  </div>
                </div>
              </CollapsibleSectionCard>
            </div>
          </div>

          {/* ==============================================================
              BOTTOM OF SETTINGS PAGE: COUNTRY, CURRENCY & VERIFIED PHONE
              ============================================================== */}
          <CollapsibleSectionCard
            id="settings-international-bottom"
            title={
              lang === 'en'
                ? 'Country, City, Currency & Phone'
                : 'الدولة والمدينة والعملة ورقم الجوال'
            }
            subtitle={
              lang === 'en'
                ? 'Set your country, city, display currency and phone number'
                : 'اختار بلدك ومدينتك والعملة، وحدّث رقم جوالك'
            }
            iconId="location"
            badgeLabel={`${getCountryMetadata(state.country).dialCode} · ${state.currency} · ${locText(
              state.city || getDefaultCityForCountry(state.country),
              lang
            )}`}
            badgeTone="amber"
            cardTone="amber"
            defaultOpen={true}
          >
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <UnifiedBadge
                  label={lang === 'en' ? 'Mobile Number & Arab Countries (22)' : 'رقم الجوال والدول العربية (22 دولة)'}
                  tone="amber"
                  iconId="shield"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="settingsCountry" className="block text-xs font-bold text-[var(--color-text)] mb-1">
                    {lang === 'en' ? 'Family service country' : 'دولة موقع الأسرة والخدمات'}
                  </label>
                  <select
                    id="settingsCountry"
                    disabled={savingBottom}
                    value={settingsCountry}
                    onChange={(e) => onCountryChangeInSettings(e.target.value as CountryCode)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-base sm:text-sm text-[var(--color-text)]"
                  >
                    {ALL_ARAB_COUNTRY_CODES.map((code) => {
                      const meta = ARAB_COUNTRIES_REGISTRY[code];
                      return (
                        <option key={code} value={code}>
                          {meta.flag} {lang === 'en' ? meta.nameEn : meta.nameAr} ({meta.dialCode})
                        </option>
                      );
                    })}
                  </select>
                  <p data-testid="settings-country-meaning-note" className="mt-1 text-[11px] font-semibold leading-5 text-[var(--color-muted)]">
                    {lang === 'en'
                      ? 'This country tunes nearby services, dial code and suggested currency, with only a light local greeting touch — it never changes your interface language or imposes a dialect.'
                      : 'الدولة دي بتظبط الخدمات القريبة وكود الجوال والعملة المقترحة، ولمسة ترحيب محلية خفيفة بس — مش بتغيّر لغة الواجهة ولا بتفرض لهجة على حد.'}
                  </p>
                  {(settingsCountry !== state.country || settingsCity !== resolveCityRegionId(state.country, state.city) || settingsCurrency !== state.currency) && (
                    <p role="status" data-testid="settings-location-unsaved-note" className="mt-1 text-[11px] font-extrabold leading-5 text-amber-700 dark:text-amber-300">
                      {lang === 'en'
                        ? 'You changed the location or currency — it applies only after you save below.'
                        : 'غيّرتوا الموقع أو العملة، والتغيير مش هيتطبق غير لما تحفظوا من تحت.'}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="settingsCity" className="block text-xs font-bold text-[var(--color-text)] mb-1">
                    {lang === 'en'
                      ? `Governorate / City (${getCountryMetadata(settingsCountry).nameEn})`
                      : `المحافظة / المدينة (${getCountryMetadata(settingsCountry).nameAr})`}
                  </label>
                  <select
                    id="settingsCity"
                    disabled={savingBottom}
                    value={settingsCity}
                    onChange={(e) => onChangeSettingsCity(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] px-3 py-2 text-base sm:text-sm font-bold text-gray-900 dark:text-[#F8FAFC]"
                  >
                    {(COUNTRY_CITIES_MAP[settingsCountry] || []).map((cItem, idx) => (
                      <option
                        key={cItem.id}
                        value={cItem.id}
                        className="text-gray-900 bg-white font-bold"
                      >
                        {lang === 'en'
                          ? `${idx + 1}. ${cItem.nameEn || cItem.labelEn || cItem.id} — ${cItem.regionEn}`
                          : `${idx + 1}. ${cItem.nameAr || cItem.labelAr || cItem.id} — ${cItem.regionAr}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="settingsCurrency" className="block text-xs font-bold text-[var(--color-text)] mb-1">
                    {lang === 'en' ? 'Display Currency' : 'العملة المستخدمة في الأسعار'}
                  </label>
                  <select
                    id="settingsCurrency"
                    disabled={savingBottom}
                    value={settingsCurrency}
                    onChange={(e) => onChangeSettingsCurrency(e.target.value as CurrencyCode)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-white dark:bg-[#142430] px-3 py-2 text-base sm:text-sm font-bold text-gray-900 dark:text-[#F8FAFC]"
                  >
                    {ALL_ARAB_CURRENCIES.map((currCode) => {
                      const currMeta = CURRENCY_METADATA_MAP[currCode];
                      return (
                        <option key={currCode} value={currCode} className="text-gray-900 bg-white font-bold">
                          {currCode} — {lang === 'en' ? currMeta.nameEn : currMeta.nameAr} ({currMeta.symbolAr})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label htmlFor="settingsPhoneInput" className="block text-xs font-bold text-[var(--color-text)] mb-1">
                    {lang === 'en'
                      ? `Mobile phone number (${getCountryMetadata(settingsCountry).dialCode})`
                      : `رقم الجوال (${getCountryMetadata(settingsCountry).dialCode})`}
                  </label>
                  <input
                    id="settingsPhoneInput"
                    disabled={savingBottom}
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    dir="ltr"
                    value={settingsPhoneInput}
                    maxLength={24}
                    onChange={(e) => onChangeSettingsPhoneInput(e.target.value)}
                    placeholder={getCountryMetadata(settingsCountry).phoneRule.exampleLocal}
                    aria-describedby="settings-phone-hint"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-base sm:text-sm tabular-nums text-[var(--color-text)]"
                  />
                  <p id="settings-phone-hint" className="mt-1 text-[11px] font-semibold leading-5 text-[var(--color-muted)]">{lang === 'en' ? 'Example format for the selected country. Saving here does not verify the number.' : 'ده مثال لصيغة الرقم في الدولة المختارة، والحفظ هنا مش توثيق للرقم.'}</p>
                </div>
              </div>

              {/* Suggested Currency Banner when Country switches */}
              {currencySuggestionBanner && dismissedCurrencySuggestion !== currencySuggestionKey && (
                <div role="status" className="rounded-2xl bg-[var(--color-control-bg)] border border-[var(--color-border)] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <span>
                    {lang === 'en'
                      ? `You selected ${getCountryMetadata(settingsCountry).nameEn}. Switch to suggested currency (${currencySuggestionBanner})?`
                      : `اخترت ${getCountryMetadata(settingsCountry).nameAr}. هل ترغب في التبديل إلى العملة المقترحة (${currencySuggestionBanner})؟`}
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingBottom} onClick={() => { setDismissedCurrencySuggestion(currencySuggestionKey); window.requestAnimationFrame(() => document.getElementById('settingsCurrency')?.focus({ preventScroll: true })); }}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl font-extrabold border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] cursor-pointer ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing}`}
                  >
                    {lang === 'en' ? 'Keep current currency' : 'خلّي العملة الحالية'}
                  </button>
                  <button
                    type="button"
                    disabled={savingBottom} onClick={() => { onAcceptCurrencySuggestion(currencySuggestionBanner); window.requestAnimationFrame(() => document.getElementById('settingsCurrency')?.focus({ preventScroll: true })); }}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl font-extrabold bg-amber-700 hover:bg-amber-800 text-white cursor-pointer ${NEKBAAR_MOTION_CLASSES.press} ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing}`}
                  >
                    {lang === 'en' ? `Yes, use ${currencySuggestionBanner}` : `نعم، اعتمد ${currencySuggestionBanner}`}
                  </button>
                  </span>
                </div>
              )}

              {settingsOtpStep && (
                <div className="rounded-2xl border border-amber-300 bg-[var(--color-control-bg)] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div id="settings-otp-trial-note" className="text-[var(--color-text)] font-bold">
                    {lang === 'en'
                      ? 'Trial step: sending a verification code (OTP) is not enabled yet, so no code was sent. Enter a code only if you already have one:'
                      : 'خطوة تجريبية: إرسال رمز التحقق (OTP) لسه مش مفعّل، فمفيش رمز اتبعت للجوال. أدخل رمز بس لو معاك واحد فعلًا:'}
                  </div>
                  <input
                    ref={otpInputRef}
                    disabled={savingBottom}
                    type="text"
                    dir="ltr"
                    autoComplete="one-time-code" pattern="[0-9]*" aria-describedby="settings-otp-trial-note"
                    inputMode="numeric"
                    aria-label={lang === 'en' ? 'Verification code' : 'رمز التحقق'}
                    value={settingsOtpCode}
                    onChange={(e) => onChangeSettingsOtpCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                    placeholder="••••••"
                    maxLength={6}
                    className="min-h-[44px] w-28 rounded-xl border border-amber-400 bg-amber-50 px-3 py-2 text-center text-base font-extrabold tabular-nums text-slate-900"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs font-bold text-[var(--color-muted)]">
                  {lang === 'en'
                    ? 'Supports all 22 Arab League mobile formats & dial codes'
                    : 'بيتحقق من صيغة أرقام الجوال وأكواد الاتصال في الدول العربية الـ 22 — ده فحص صيغة، مش توثيق للرقم'}
                </span>
                <PrimaryCtaButton variant="orange" aria-disabled={savingBottom || undefined} aria-busy={savingBottom} onClick={async () => {
                  if (savingBottomRef.current) return;
                  savingBottomRef.current = true;
                  setSavingBottom(true);
                  try {
                    await onSaveBottomInternationalAndPhone();
                  } catch {
                    onShowToast(lang === 'en' ? 'That could not be saved. Please try again.' : 'ما قدرناش نحفظ دلوقتي. جرّبوا تاني.');
                  } finally {
                    // فك القفل هنا عشان إعادة المحاولة تبقى ممكنة في كل النهايات.
                    savingBottomRef.current = false;
                    setSavingBottom(false);
                  }
                }}>
                  {savingBottom
                    ? (lang === 'en' ? 'Saving…' : 'بنحفظ…')
                    : settingsOtpStep
                    ? lang === 'en'
                      ? 'Save with the code I have'
                      : 'حفظ الدولة والهاتف بالرمز اللي معايا'
                    : lang === 'en'
                    ? 'Save family service location & phone'
                    : 'حفظ موقع الأسرة والخدمات ورقم الجوال'}
                </PrimaryCtaButton>
              </div>
            </div>
          </CollapsibleSectionCard>
        </div>
      )}
    </section>
  );
};
