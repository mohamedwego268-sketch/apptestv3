import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ALL_ARAB_COUNTRY_CODES,
  ARAB_COUNTRIES_REGISTRY,
  COUNTRY_CITIES_MAP,
  CountryCode,
  CurrencyCode,
  FamilySpaceState,
  getCountryMetadata,
  getCountryTimezone,
  getSuggestedCurrencyForCountry,
  locText,
} from '../domain/familySpaceCore';
import {
  ChildHomeScheduleRecord,
  FamilyHomeChildRecord,
  FamilyHomeRecord,
  acceptFamilyInvitation,
  createChildHomeWeeklySchedule,
  createFamilyHome,
  deleteChildHomeSchedule,
  fetchFamilyHomesWorkspace,
  linkCoParentAccountInSupabase,
  saveMyParentLocation,
  setChildCurrentHome,
  supabaseClient,
} from '../services/supabaseService';
import { NourAgentMoment } from './NourDailyDelight';

interface FamilyHomesSectionProps {
  state: FamilySpaceState;
  onShowToast: (message: string) => void;
  onPersonalLocationSaved: (country: CountryCode, city: string) => void;
}

const WEEKDAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const FamilyHomesSection: React.FC<FamilyHomesSectionProps> = ({ state, onShowToast, onPersonalLocationSaved }) => {
  const isEn = state.language === 'en';
  // آخر دفعة «عرض المزيد» بتشيل الزرار نفسه: التركيز يروح لأول عنصر
  // جديد ظهر (أو اللي بعده) بدل ما يقع على body.
  const focusAfterShowMore = (event: React.MouseEvent<HTMLButtonElement>, remaining: number, increment: number) => {
    if (remaining > increment) return;
    const button = event.currentTarget;
    const root = button.closest('section') || button.closest('#stories-library-view');
    if (!root) return;
    const selector = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const index = Array.from(root.querySelectorAll<HTMLElement>(selector)).indexOf(button);
    window.requestAnimationFrame(() => {
      const next = Array.from(root.querySelectorAll<HTMLElement>(selector));
      (next[index] || next[Math.max(0, index - 1)])?.focus({ preventScroll: true });
    });
  };

  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [homes, setHomes] = useState<FamilyHomeRecord[]>([]);
  const [children, setChildren] = useState<FamilyHomeChildRecord[]>([]);
  const [schedules, setSchedules] = useState<ChildHomeScheduleRecord[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [inviteExpanded, setInviteExpanded] = useState(false);
  const [partnerName, setPartnerName] = useState('');
  const [partnerEmail, setPartnerEmail] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [inviteToken, setInviteToken] = useState('');
  const [acceptToken, setAcceptToken] = useState('');
  const [inviteSaving, setInviteSaving] = useState(false);
  const [confirmDeleteScheduleId, setConfirmDeleteScheduleId] = useState<string | null>(null);
  const [visibleHomeCount, setVisibleHomeCount] = useState(10);
  const [visibleChildCount, setVisibleChildCount] = useState(10);
  const [visibleScheduleCount, setVisibleScheduleCount] = useState(20);
  // خطأ الخدمة الخام ما يظهرش؛ رسالة هادية واحدة لكل فشل.
  const friendlyError = isEn
    ? 'That did not go through. Please check the connection and try again.'
    : 'الخطوة دي ما تمتش، راجعوا الاتصال وجرّبوا مرة تانية.';

  const initialParentCity = state.parentAccounts[state.activeParentAccount]?.city || state.city;
  const initialCountry = state.parentAccounts[state.activeParentAccount]?.country || state.country;
  const [personalCountry, setPersonalCountry] = useState<CountryCode>(initialCountry);
  const [personalCity, setPersonalCity] = useState<string>(() => COUNTRY_CITIES_MAP[initialCountry].some((city) => city.id === initialParentCity) ? initialParentCity : COUNTRY_CITIES_MAP[initialCountry][0]?.id || '');
  const [homeLabel, setHomeLabel] = useState('');
  const [homeCountry, setHomeCountry] = useState<CountryCode>(state.country);
  const [homeCity, setHomeCity] = useState<string>(() => COUNTRY_CITIES_MAP[state.country].some((city) => city.id === state.city) ? state.city : COUNTRY_CITIES_MAP[state.country][0]?.id || '');
  const [scheduleChildId, setScheduleChildId] = useState('');
  const [scheduleHomeId, setScheduleHomeId] = useState('');
  const [scheduleWeekday, setScheduleWeekday] = useState('0');
  const [scheduleStart, setScheduleStart] = useState('08:00');
  const [scheduleEnd, setScheduleEnd] = useState('20:00');

  const refreshSeqRef = useRef(0);
  const savingRef = useRef(false);
  const inviteSavingRef = useRef(false);
  const personalDirtyRef = useRef(false);
  const refresh = useCallback(async () => {
    const seq = ++refreshSeqRef.current;
    setLoading(true);
    setLoadError(null);
    const result = await fetchFamilyHomesWorkspace();
    if (seq !== refreshSeqRef.current) return;
    setLoading(false);
    if (result.error) {
      setLoadError(isEn ? 'Family places could not be loaded right now. Please try again in a moment.' : 'مش قادرين نحمّل أماكن الأسرة دلوقتي، جرّبوا بعد شوية.');
      return;
    }
    const nextHomes = result.homes.slice(0, 50).filter((home, index, list) => home.id && list.findIndex((item) => item.id === home.id) === index
      && (ALL_ARAB_COUNTRY_CODES as readonly string[]).includes(home.country))
      .map((home) => ({ ...home, label: String(home.label || '').slice(0, 80), city: String(home.city || '').slice(0, 80), currency: String(home.currency || '').slice(0, 8) as CurrencyCode, timezone: String(home.timezone || '').slice(0, 64) }));
    const nextChildren = result.children.slice(0, 50).filter((child, index, list) => child.id && list.findIndex((item) => item.id === child.id) === index)
      .map((child) => ({ ...child, name: String(child.name || '').slice(0, 80), current_home_id: nextHomes.some((home) => home.id === child.current_home_id) ? child.current_home_id : null }));
    const nextSchedules = result.schedules.slice(0, 100).filter((schedule, index, list) =>
      schedule.id && list.findIndex((item) => item.id === schedule.id) === index
      && nextChildren.some((child) => child.id === schedule.child_id)
      && nextHomes.some((home) => home.id === schedule.home_id)
      && schedule.weekday !== null && Number.isInteger(schedule.weekday) && schedule.weekday >= 0 && schedule.weekday <= 6
      && /^([01]\d|2[0-3]):[0-5]\d/.test(schedule.start_time || '')
      && /^([01]\d|2[0-3]):[0-5]\d/.test(schedule.end_time || ''));
    setHomes(nextHomes);
    setChildren(nextChildren);
    setSchedules(nextSchedules);
    // تحديث لحظي ما يمسحش تعديل مكان لسه ما اتحفظش.
    if (result.parentLocation && !personalDirtyRef.current
      && (ALL_ARAB_COUNTRY_CODES as readonly string[]).includes(result.parentLocation.country)
      && COUNTRY_CITIES_MAP[result.parentLocation.country].some((city) => city.id === result.parentLocation?.city)) {
      setPersonalCountry(result.parentLocation.country);
      setPersonalCity(result.parentLocation.city);
      onPersonalLocationSaved(result.parentLocation.country, result.parentLocation.city);
    }
    setScheduleChildId((current) => nextChildren.some((child) => child.id === current) ? current : nextChildren[0]?.id || '');
    setScheduleHomeId((current) => nextHomes.some((home) => home.id === current) ? current : nextHomes.find((home) => !home.is_primary)?.id || nextHomes[0]?.id || '');
  }, [onPersonalLocationSaved, isEn]);

  useEffect(() => {
    if (!expanded) {
      // قفل القسم يلغي أي تحميل شغال: نتيجته ما تظهرش بعدين فجأة.
      refreshSeqRef.current += 1;
      setLoading(false);
      return;
    }
    void refresh();
  }, [expanded, refresh]);

  // تبديل حساب/أسرة: بيانات ورموز الأسرة السابقة ما تفضلش على الشاشة.
  const identityKey = `${state.verifiedFamilyId ?? ''}:${state.parentAccounts[state.activeParentAccount]?.remoteUserId ?? ''}:${state.activeParentAccount}`;
  const identityRef = useRef(identityKey);
  useEffect(() => {
    if (identityRef.current === identityKey) return;
    identityRef.current = identityKey;
    refreshSeqRef.current += 1;
    personalDirtyRef.current = false;
    setHomes([]); setChildren([]); setSchedules([]);
    setLoadError(null); setInviteToken(''); setAcceptToken('');
    setPartnerName(''); setPartnerEmail(''); setPartnerPhone('');
    setConfirmDeleteScheduleId(null);
    setScheduleChildId(''); setScheduleHomeId('');
    setHomeLabel(''); setHomeCountry(state.country);
    setHomeCity(COUNTRY_CITIES_MAP[state.country].some((city) => city.id === state.city) ? state.city : COUNTRY_CITIES_MAP[state.country][0]?.id || '');
    setScheduleWeekday('0'); setScheduleStart('08:00'); setScheduleEnd('20:00');
    setInviteExpanded(false); setLoading(false); setSaving(false); setInviteSaving(false);
    setVisibleHomeCount(10); setVisibleChildCount(10); setVisibleScheduleCount(20);
    savingRef.current = false; inviteSavingRef.current = false;
    const parent = state.parentAccounts[state.activeParentAccount];
    const country = parent?.country || state.country;
    setPersonalCountry(country);
    setPersonalCity(parent?.city && COUNTRY_CITIES_MAP[country].some((city) => city.id === parent.city) ? parent.city : COUNTRY_CITIES_MAP[country][0]?.id || '');
    if (expanded) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identityKey]);

  useEffect(() => {
    const client = supabaseClient;
    if (!expanded || !client || !state.verifiedFamilyId) return;
    const channel = client
      .channel(`family-homes-workspace-${state.verifiedFamilyId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'family_homes', filter: `family_id=eq.${state.verifiedFamilyId}` }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'child_home_schedules', filter: `family_id=eq.${state.verifiedFamilyId}` }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'children', filter: `family_id=eq.${state.verifiedFamilyId}` }, () => void refresh())
      .subscribe();
    return () => { void client.removeChannel(channel); };
  }, [expanded, refresh, state.verifiedFamilyId]);


  const handleCreateCoParentInvite = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (identityRef.current !== identityKey) return;
    if (inviteSavingRef.current) return;
    inviteSavingRef.current = true;
    const startIdentity = identityKey;
    try {
    if (!state.verifiedFamilyId) {
      onShowToast(isEn ? 'Your family account is not verified yet, so we cannot create an invitation.' : 'حساب الأسرة لسه مش موثّق، فمش هنقدر نعمل دعوة دلوقتي.');
      return;
    }
    setInviteSaving(true);
    const partnerRole = state.activeParentAccount === 'father' ? 'mother' : 'father';
    const result = await linkCoParentAccountInSupabase({
      familyId: state.verifiedFamilyId,
      partnerRole,
      partnerName,
      partnerPhone,
      partnerEmail,
      country: state.country,
      method: 'qr_token',
    });
    // حفظ بدأ قبل تبديل حساب/أسرة: نتيجته ما تظهرش على الحساب الجديد.
    if (identityRef.current !== startIdentity) return;
    setInviteSaving(false);
    if (!result.invitationCreated || !result.pairingToken) {
      onShowToast(isEn ? 'Could not create the invitation. Please check the details and try again.' : 'تعذر إنشاء الدعوة، راجعوا البيانات وجرّبوا مرة تانية.');
      return;
    }
    setInviteToken(result.pairingToken);
    onShowToast(isEn ? 'Invitation created. Share the secure code with the other parent.' : 'تم إنشاء الدعوة. شارك الرمز الآمن مع ولي الأمر الآخر.');
    } finally { if (identityRef.current === startIdentity) { inviteSavingRef.current = false; setInviteSaving(false); } }
  };

  const handleAcceptCoParentInvite = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (identityRef.current !== identityKey) return;
    if (inviteSavingRef.current) return;
    inviteSavingRef.current = true;
    const startIdentity = identityKey;
    try {
    setInviteSaving(true);
    const result = await acceptFamilyInvitation(acceptToken);
    // حفظ بدأ قبل تبديل حساب/أسرة: نتيجته ما تظهرش على الحساب الجديد.
    if (identityRef.current !== startIdentity) return;
    setInviteSaving(false);
    if (!result.accepted) {
      const message = result.error || '';
      const friendly = message.includes('FAMILY_DATA_EXISTS')
        ? (isEn ? 'This account already has family or child data. A safe merge is needed before linking.' : 'الحساب ده يحتوي بالفعل على بيانات أسرة أو أطفال. نحتاج دمجًا آمنًا للبيانات قبل الربط.')
        : (isEn ? 'Invitation could not be accepted. Check the code and the signed-in account, then try again.' : 'تعذر قبول الدعوة، راجعوا الرمز والحساب المسجل وجرّبوا مرة تانية.');
      onShowToast(friendly);
      return;
    }
    onShowToast(isEn ? 'Family link confirmed. Reloading your shared family space…' : 'تم تأكيد ربط الحساب بالأسرة. جارٍ تحديث مساحة الأسرة المشتركة…');
    window.setTimeout(() => window.location.reload(), 700);
    } finally { if (identityRef.current === startIdentity) { inviteSavingRef.current = false; setInviteSaving(false); } }
  };

  const handleCopyInviteToken = async () => {
    if (identityRef.current !== identityKey) return;
    try {
      await navigator.clipboard.writeText(inviteToken);
      onShowToast(isEn ? 'Invitation code copied.' : 'تم نسخ رمز الدعوة.');
    } catch {
      onShowToast(isEn ? 'Select and copy the code manually.' : 'انسخ الرمز يدويًا من الحقل.');
    }
  };

  const handleSavePersonalLocation = async () => {
    if (identityRef.current !== identityKey || savingRef.current) return;
    savingRef.current = true;
    const startIdentity = identityKey;
    try {
    setSaving(true);
    const result = await saveMyParentLocation({
      country: personalCountry,
      city: personalCity,
      currency: getSuggestedCurrencyForCountry(personalCountry),
      timezone: getCountryTimezone(personalCountry),
    });
    // حفظ بدأ قبل تبديل حساب/أسرة: نتيجته ما تظهرش على الحساب الجديد.
    if (identityRef.current !== startIdentity) return;
    setSaving(false);
    if (!result.error) { personalDirtyRef.current = false; onPersonalLocationSaved(personalCountry, personalCity); }
    onShowToast(result.error ? friendlyError : (isEn ? 'Your private location has been saved.' : 'تم حفظ مكانك أنت بشكل مستقل.'));
    } finally { if (identityRef.current === startIdentity) { savingRef.current = false; setSaving(false); } }
  };

  const handleAddHome = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (identityRef.current !== identityKey) return;
    if (savingRef.current) return;
    savingRef.current = true;
    const startIdentity = identityKey;
    try {
    setSaving(true);
    const result = await createFamilyHome({
      label: homeLabel || (isEn ? 'Additional home' : 'منزل إضافي'),
      country: homeCountry,
      city: homeCity,
      currency: getSuggestedCurrencyForCountry(homeCountry),
      timezone: getCountryTimezone(homeCountry),
    });
    // حفظ بدأ قبل تبديل حساب/أسرة: نتيجته ما تظهرش على الحساب الجديد.
    if (identityRef.current !== startIdentity) return;
    setSaving(false);
    if (result.error) {
      onShowToast(friendlyError);
      return;
    }
    setHomeLabel('');
    await refresh();
    onShowToast(isEn ? 'The additional place has been added.' : 'تمت إضافة المكان بنجاح.');
    } finally { if (identityRef.current === startIdentity) { savingRef.current = false; setSaving(false); } }
  };

  const handleAssignCurrentHome = async (childId: string, homeId: string) => {
    if (identityRef.current !== identityKey || savingRef.current) return;
    savingRef.current = true;
    const startIdentity = identityKey;
    try {
    setSaving(true);
    const result = await setChildCurrentHome({ childId, homeId: homeId || null });
    // حفظ بدأ قبل تبديل حساب/أسرة: نتيجته ما تظهرش على الحساب الجديد.
    if (identityRef.current !== startIdentity) return;
    setSaving(false);
    if (result.error) onShowToast(friendlyError);
    else {
      await refresh();
      onShowToast(isEn ? 'Child location updated.' : 'تم تحديث مكان الطفل الحالي.');
    }
    } finally { if (identityRef.current === startIdentity) { savingRef.current = false; setSaving(false); } }
  };

  const handleAddSchedule = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (identityRef.current !== identityKey) return;
    if (savingRef.current) return;
    savingRef.current = true;
    const startIdentity = identityKey;
    try {
    if (!children.some((child) => child.id === scheduleChildId) || !homes.some((home) => home.id === scheduleHomeId)) {
      onShowToast(isEn ? 'Choose a child and a home first.' : 'اختَر الطفل والمنزل أولاً.');
      return;
    }
    if (!scheduleStart || !scheduleEnd || scheduleEnd <= scheduleStart) {
      onShowToast(isEn ? 'The end time needs to be after the start time.' : 'وقت النهاية لازم يكون بعد وقت البداية.');
      return;
    }
    const home = homes.find((item) => item.id === scheduleHomeId);
    setSaving(true);
    const result = await createChildHomeWeeklySchedule({
      childId: scheduleChildId,
      homeId: scheduleHomeId,
      weekday: Number(scheduleWeekday),
      startTime: scheduleStart,
      endTime: scheduleEnd,
      timezone: home?.timezone || getCountryTimezone(home?.country || state.country),
    });
    // حفظ بدأ قبل تبديل حساب/أسرة: نتيجته ما تظهرش على الحساب الجديد.
    if (identityRef.current !== startIdentity) return;
    setSaving(false);
    if (result.error) {
      onShowToast(friendlyError);
      return;
    }
    await refresh();
    onShowToast(isEn ? 'Weekly care schedule saved.' : 'تم حفظ جدول الإقامة الأسبوعي.');
    } finally { if (identityRef.current === startIdentity) { savingRef.current = false; setSaving(false); } }
  };

  const handleDeleteSchedule = async (scheduleId: string) => {
    if (identityRef.current !== identityKey || savingRef.current) return;
    savingRef.current = true;
    const startIdentity = identityKey;
    try {
    setSaving(true);
    const result = await deleteChildHomeSchedule(scheduleId);
    // حفظ بدأ قبل تبديل حساب/أسرة: نتيجته ما تظهرش على الحساب الجديد.
    if (identityRef.current !== startIdentity) return;
    setSaving(false);
    if (result.error) onShowToast(friendlyError);
    else {
      await refresh();
      onShowToast(isEn ? 'Schedule removed.' : 'تم حذف الموعد.');
    }
    } finally { if (identityRef.current === startIdentity) { savingRef.current = false; setSaving(false); } }
  };

  const identityChanged = identityRef.current !== identityKey;
  const visibleHomes = identityChanged ? [] : homes;
  const visibleChildren = identityChanged ? [] : children;
  const visibleSchedules = identityChanged ? [] : schedules;
  const visibleInviteToken = identityChanged ? '' : inviteToken;
  // حقول الدعوة والمكان من أسرة سابقة ما تبانش لحظة قبل ما التأثير يصفّرها.
  const visiblePartnerName = identityChanged ? '' : partnerName;
  const visiblePartnerEmail = identityChanged ? '' : partnerEmail;
  const visiblePartnerPhone = identityChanged ? '' : partnerPhone;
  const visibleAcceptToken = identityChanged ? '' : acceptToken;
  const visibleHomeLabel = identityChanged ? '' : homeLabel;
  const identityParent = state.parentAccounts[state.activeParentAccount];
  const visiblePersonalCountry = identityChanged ? (identityParent?.country || state.country) : personalCountry;
  const visiblePersonalCity = identityChanged
    ? (identityParent?.city && COUNTRY_CITIES_MAP[visiblePersonalCountry].some((city) => city.id === identityParent.city) ? identityParent.city : COUNTRY_CITIES_MAP[visiblePersonalCountry][0]?.id || '')
    : personalCity;
  const visiblePersonalCities = COUNTRY_CITIES_MAP[visiblePersonalCountry] || COUNTRY_CITIES_MAP.EG;
  const visibleHomeCountry = identityChanged ? state.country : homeCountry;
  const visibleHomeCity = identityChanged
    ? (COUNTRY_CITIES_MAP[state.country].some((city) => city.id === state.city) ? state.city : COUNTRY_CITIES_MAP[state.country][0]?.id || '')
    : homeCity;
  const visibleHomeCities = COUNTRY_CITIES_MAP[visibleHomeCountry] || COUNTRY_CITIES_MAP.EG;
  const visibleLoadError = identityChanged ? null : loadError;
  const visibleInviteExpanded = identityChanged ? false : inviteExpanded;
  const visibleConfirmDeleteScheduleId = identityChanged ? null : confirmDeleteScheduleId;
  const visibleScheduleChildId = identityChanged ? '' : scheduleChildId;
  const visibleScheduleHomeId = identityChanged ? '' : scheduleHomeId;
  const visibleScheduleWeekday = identityChanged ? '0' : scheduleWeekday;
  const visibleScheduleStart = identityChanged ? '08:00' : scheduleStart;
  const visibleScheduleEnd = identityChanged ? '20:00' : scheduleEnd;
  const visibleLoading = identityChanged ? false : loading;
  const visibleSaving = identityChanged ? false : saving;
  const visibleInviteSaving = identityChanged ? false : inviteSaving;
  const homeName = (homeId: string) => visibleHomes.find((home) => home.id === homeId)?.label || (isEn ? 'Unknown place' : 'مكان غير معروف');
  const childName = (childId: string) => visibleChildren.find((child) => child.id === childId)?.name || (isEn ? 'Child' : 'الطفل');

  return (
    <section id="family-places-settings" className="[&_button:focus-visible]:outline-none [&_button:focus-visible]:ring-2 [&_button:focus-visible]:ring-teal-600 [&_select:focus-visible]:outline-none [&_select:focus-visible]:ring-2 [&_select:focus-visible]:ring-teal-600 [&_input:focus-visible]:outline-none [&_input:focus-visible]:ring-2 [&_input:focus-visible]:ring-teal-600 rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] overflow-hidden" aria-label={isEn ? 'Family places' : 'أماكن الأسرة'}>
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded} aria-controls="family-places-panel"
        className="w-full min-h-[68px] px-4 py-3 flex items-center justify-between gap-3 text-start hover:bg-[var(--color-control-muted)]/50 transition-colors motion-reduce:transition-none"
      >
        <span className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-700 dark:text-teal-300 flex items-center justify-center text-xl">⌂</span>
          <span className="min-w-0">
            <span className="block text-sm font-extrabold text-[var(--color-text)]">{isEn ? 'Family places' : 'أماكن الأسرة'}</span>
            <span className="block text-xs text-[var(--color-muted)] mt-0.5">{isEn ? 'Optional settings for more than one home' : 'إعداد اختياري عند وجود أكثر من مكان للطفل'}</span>
          </span>
        </span>
        <span className="text-xs font-bold text-[var(--color-muted)]">{expanded ? '−' : '+'}</span>
      </button>

      {expanded && (
        <div id="family-places-panel" className="border-t border-[var(--color-border)] dark:border-[#1E3646] p-3.5 sm:p-4 space-y-5">
          {visibleLoading && <p role="status" className="text-xs text-[var(--color-muted)]">{isEn ? 'Loading family places…' : 'جارٍ تحميل أماكن الأسرة…'}</p>}
          {visibleLoadError && <div role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900 p-3 text-xs text-rose-700 dark:text-rose-300">{visibleLoadError}</div>}

          {!visibleLoading && !visibleLoadError && (
            <NourAgentMoment
              testId="family-homes-agent-moment"
              isEn={isEn}
              size={36}
              mood={visibleSchedules.length > 0 ? 'celebrate' : visibleHomes.length === 0 ? 'welcome' : 'idle'}
              textAr={
                visibleSchedules.length > 0
                  ? `عندكم ${visibleSchedules.length} موعد أسبوعي متسجل، والترتيب بيبان على مهله`
                  : visibleHomes.length === 0
                    ? 'أهلًا بيكم، مكان واحد يكفي تمامًا لو ده اللي يناسبكم'
                    : visibleHomes.length === 1
                      ? 'مكان واحد متسجل، ومفيش داعي تزودوا غير عند الحاجة'
                      : `عندكم ${visibleHomes.length} أماكن متسجلة، كل مكان في مكانه`
              }
              textEn={
                visibleSchedules.length > 0
                  ? `You have ${visibleSchedules.length} weekly schedule${visibleSchedules.length === 1 ? '' : 's'} saved — order, at your pace`
                  : visibleHomes.length === 0
                    ? 'Welcome — one place is perfectly enough if that suits you'
                    : visibleHomes.length === 1
                      ? 'One place saved; add another only if you need it'
                      : `You have ${visibleHomes.length} places saved, each in its place`
              }
            />
          )}

          <div className="rounded-xl bg-[var(--color-control-muted)]/50 p-3 space-y-3">
            <div>
              <h3 className="text-sm font-extrabold text-[var(--color-text)]">{isEn ? 'Your personal location' : 'موقع حسابك الشخصي'}</h3>
              <p className="text-xs text-[var(--color-muted)] mt-1">{isEn ? 'This is kept separate from the other parent’s location.' : 'مكانك يظهر لوحده، ومش بيغيّر مكان ولي الأمر الآخر.'}</p>
            </div>
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
              <select aria-label={isEn ? 'Your country' : 'دولتك'} value={visiblePersonalCountry} onChange={(e) => { const value = e.target.value as CountryCode; personalDirtyRef.current = true; setPersonalCountry(value); setPersonalCity(COUNTRY_CITIES_MAP[value][0]?.id || ''); }} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]">
                {ALL_ARAB_COUNTRY_CODES.map((code) => {
                  const meta = ARAB_COUNTRIES_REGISTRY[code];
                  return (
                    <option key={code} value={code}>
                      {meta.flag} {isEn ? meta.nameEn : meta.nameAr}
                    </option>
                  );
                })}
              </select>
              <select aria-label={isEn ? 'Your city' : 'مدينتك'} value={visiblePersonalCity} onChange={(e) => { personalDirtyRef.current = true; setPersonalCity(e.target.value); }} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]">
                {visiblePersonalCities.map((city) => <option key={city.id} value={city.id}>{isEn ? city.nameEn : city.nameAr}</option>)}
              </select>
            </div>
            <button type="button" aria-disabled={visibleSaving} aria-busy={visibleSaving} onClick={() => void handleSavePersonalLocation()} className="min-h-11 px-4 rounded-xl bg-teal-600 text-white text-xs font-extrabold aria-disabled:opacity-60 aria-disabled:cursor-default">{isEn ? 'Save my location' : 'حفظ موقعي الشخصي'}</button>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] overflow-hidden">
            <button type="button" onClick={() => setInviteExpanded((value) => !value)} aria-expanded={visibleInviteExpanded} aria-controls="family-invite-panel" className="w-full min-h-12 px-3 py-2 flex items-center justify-between gap-2 text-start">
              <span className="text-sm font-extrabold text-[var(--color-text)]">{isEn ? 'Link the other parent' : 'ربط ولي الأمر الآخر'}</span>
              <span className="text-xs text-[var(--color-muted)]">{visibleInviteExpanded ? '−' : '+'}</span>
            </button>
            {visibleInviteExpanded && (
              <div id="family-invite-panel" className="border-t border-[var(--color-border)] p-3 space-y-4">
                <form onSubmit={handleCreateCoParentInvite} className="space-y-2.5">
                  <p className="text-xs text-[var(--color-muted)]">{isEn ? 'The family space is shared after the other parent accepts the invitation with their own verified account.' : 'تظل مساحة الأسرة واحدة، ولا يتم الربط إلا بعد قبول الطرف الآخر من حسابه الموثّق.'}</p>
                  <input value={visiblePartnerName} onChange={(e) => { setPartnerName(e.target.value); setInviteToken(''); }} maxLength={80} autoComplete="name" aria-label={isEn ? 'Other parent’s name' : 'اسم ولي الأمر الآخر'} placeholder={isEn ? 'Other parent’s name' : 'اسم ولي الأمر الآخر'} className="w-full min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]" />
                  <input type="email" autoComplete="email" inputMode="email" value={visiblePartnerEmail} maxLength={254} onChange={(e) => { setPartnerEmail(e.target.value); setInviteToken(''); }} aria-label={isEn ? 'Verified email address' : 'البريد الإلكتروني الموثّق'} placeholder={isEn ? 'Verified email address' : 'البريد الإلكتروني الذي سيستخدمه في الحساب'} className="w-full min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]" />
                  <input type="tel" autoComplete="tel" inputMode="tel" dir="ltr" value={visiblePartnerPhone} maxLength={32} onChange={(e) => { setPartnerPhone(e.target.value); setInviteToken(''); }} aria-label={isEn ? 'Phone with country code' : 'رقم الجوال بمفتاح الدولة'} placeholder={isEn ? 'Phone with country code (optional if email is entered)' : 'رقم الجوال بمفتاح الدولة (اختياري عند إدخال البريد)'} className="w-full min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]" />
                  <button type="submit" disabled={!visiblePartnerEmail.trim() && !visiblePartnerPhone.trim()} aria-disabled={visibleInviteSaving} aria-busy={visibleInviteSaving} className="min-h-11 px-4 rounded-xl bg-indigo-600 text-white text-xs font-extrabold disabled:opacity-50">{isEn ? 'Create invitation' : 'إنشاء دعوة آمنة'}</button>
                </form>
                {visibleInviteToken && (
                  <div className="rounded-xl bg-teal-50 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-900 p-3 space-y-2">
                    <div className="text-xs font-bold text-teal-800 dark:text-teal-200">{isEn ? 'Share this one-time invitation code' : 'شارك رمز الدعوة ده مع الطرف الآخر'}</div>
                    <div className="flex gap-2">
                      <input readOnly value={visibleInviteToken} dir="ltr" autoComplete="off" spellCheck={false} aria-label={isEn ? 'One-time invitation code' : 'رمز الدعوة لمرة واحدة'} className="min-h-11 min-w-0 flex-1 rounded-lg border border-teal-200 bg-white px-2 py-2 text-xs font-bold text-slate-800" />
                      <button type="button" onClick={() => void handleCopyInviteToken()} className="min-h-11 px-3 rounded-lg bg-teal-700 text-white text-xs font-bold">{isEn ? 'Copy' : 'نسخ'}</button>
                    </div>
                    <p className="text-[11px] text-teal-800 dark:text-teal-200">{isEn ? 'The other person needs to sign in with the same email or phone number entered above.' : 'لازم الطرف التاني يدخل بنفس البريد أو رقم الجوال اللي كتبتوه فوق.'}</p>
                  </div>
                )}
                <form onSubmit={handleAcceptCoParentInvite} className="pt-3 border-t border-[var(--color-border)] space-y-2">
                  <label className="block text-xs font-extrabold text-[var(--color-text)]">{isEn ? 'Have an invitation code?' : 'معاك رمز دعوة؟'}</label>
                  <input value={visibleAcceptToken} maxLength={128} onChange={(e) => setAcceptToken(e.target.value.toUpperCase())} dir="ltr" autoComplete="off" spellCheck={false} aria-label={isEn ? 'Invitation code' : 'رمز الدعوة'} placeholder="NKB-…" className="w-full min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm font-bold text-[var(--color-text)]" />
                  <button type="submit" disabled={!visibleAcceptToken.trim()} aria-disabled={visibleInviteSaving} aria-busy={visibleInviteSaving} className="min-h-11 px-4 rounded-xl bg-teal-600 text-white text-xs font-extrabold disabled:opacity-50">{isEn ? 'Accept invitation' : 'قبول الدعوة'}</button>
                </form>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-extrabold text-[var(--color-text)]">{isEn ? 'Family homes' : 'أماكن الطفل'}</h3>
              <p className="text-xs text-[var(--color-muted)] mt-1">{isEn ? 'The primary family home remains the default. Add another only if needed.' : 'منزل الأسرة هو الوضع الافتراضي. أضف مكانًا آخر فقط عند الحاجة.'}</p>
            </div>
            <div className="space-y-2">
              {visibleHomes.slice(0, visibleHomeCount).map((home) => (
                <div key={home.id} className="rounded-xl border border-[var(--color-border)] p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="break-words text-sm font-bold leading-snug text-[var(--color-text)]">{home.label} {home.is_primary && <span className="text-[11px] text-teal-700 dark:text-teal-300">· {isEn ? 'Default' : 'أساسي'}</span>}</div>
                    <div className="text-xs text-[var(--color-muted)] mt-1">{getCountryMetadata(home.country).flag} {locText(home.city, state.language)} · {home.currency}</div>
                  </div>
                  {!home.is_primary && <span className="shrink-0 text-[11px] text-[var(--color-muted)]">{isEn ? 'Additional' : 'إضافي'}</span>}
                </div>
              ))}
              {!visibleLoading && visibleHomes.length === 0 && !visibleLoadError && <p className="text-xs leading-relaxed text-[var(--color-muted)]">{isEn ? 'No family places yet. You can add one below whenever it is needed.' : 'لسه مفيش أماكن مسجلة. تقدروا تضيفوا مكان من تحت وقت ما تحتاجوا.'}</p>}
              {visibleHomes.length > visibleHomeCount && <button type="button" onClick={(event) => { focusAfterShowMore(event, visibleHomes.length - visibleHomeCount, 10); setVisibleHomeCount((count) => count + 10); }} className="min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3 py-2 text-xs font-extrabold text-[var(--color-text)]">{isEn ? `Show more places (${visibleHomes.length - visibleHomeCount} left)` : `شوفوا أماكن أكتر (${visibleHomes.length - visibleHomeCount} باقي)`}</button>}
            </div>

            <form onSubmit={handleAddHome} className="rounded-xl border border-dashed border-[var(--color-border)] p-3 space-y-2.5">
              <h4 className="text-xs font-extrabold text-[var(--color-text)]">{isEn ? 'Add another place' : 'إضافة مكان آخر'}</h4>
              <input value={visibleHomeLabel} onChange={(e) => setHomeLabel(e.target.value)} maxLength={80} aria-label={isEn ? 'Place name' : 'اسم المكان'} placeholder={isEn ? 'Place name (e.g. Mom’s home)' : 'اسم المكان (مثلاً: منزل ماما)'} className="w-full min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]" />
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
                <select aria-label={isEn ? 'Place country' : 'دولة المكان'} value={visibleHomeCountry} onChange={(e) => { const value = e.target.value as CountryCode; setHomeCountry(value); setHomeCity(COUNTRY_CITIES_MAP[value][0]?.id || ''); }} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]">
                  {ALL_ARAB_COUNTRY_CODES.map((code) => {
                    const meta = ARAB_COUNTRIES_REGISTRY[code];
                    return (
                      <option key={code} value={code}>
                        {meta.flag} {isEn ? meta.nameEn : meta.nameAr}
                      </option>
                    );
                  })}
                </select>
                <select aria-label={isEn ? 'Place city' : 'مدينة المكان'} value={visibleHomeCity} onChange={(e) => setHomeCity(e.target.value)} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]">
                  {visibleHomeCities.map((city) => <option key={city.id} value={city.id}>{isEn ? city.nameEn : city.nameAr}</option>)}
                </select>
              </div>
              <button type="submit" disabled={!visibleHomeCity} aria-disabled={visibleSaving} aria-busy={visibleSaving} className="min-h-11 px-4 rounded-xl bg-teal-600 text-white text-xs font-extrabold disabled:opacity-50">{visibleSaving ? (isEn ? 'Saving…' : 'جارٍ الحفظ…') : (isEn ? 'Add place' : 'إضافة المكان')}</button>
            </form>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-extrabold text-[var(--color-text)]">{isEn ? 'Child location & weekly routine' : 'مكان الطفل وجدول الإقامة'}</h3>
              <p className="text-xs text-[var(--color-muted)] mt-1">{isEn ? 'Set the current place and, if useful, a recurring weekly schedule.' : 'اختار مكان الطفل الحالي، وممكن تضيف جدول أسبوعي لو محتاج.'}</p>
            </div>
            {visibleChildren.slice(0, visibleChildCount).map((child) => (
              <div key={child.id} className="rounded-xl border border-[var(--color-border)] p-3 space-y-2">
                <div className="text-sm font-bold text-[var(--color-text)]">{child.name}</div>
                <div className="flex flex-wrap items-center gap-2">
                  <select aria-label={(isEn ? 'Current place for ' : 'المكان الحالي لـ') + child.name} value={child.current_home_id || ''} onChange={(e) => { if (!visibleSaving) void handleAssignCurrentHome(child.id, e.target.value); }} disabled={visibleHomes.length === 0} aria-disabled={visibleSaving} className="flex-1 min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-text)]">
                    <option value="">{isEn ? 'Not set' : 'غير محدد'}</option>
                    {visibleHomes.map((home) => <option key={home.id} value={home.id}>{home.label}</option>)}
                  </select>
                  <span className="self-center text-[11px] text-[var(--color-muted)]">{isEn ? 'Current place' : 'المكان الحالي'}</span>
                </div>
              </div>
            ))}
            {visibleChildren.length > visibleChildCount && <button type="button" onClick={(event) => { focusAfterShowMore(event, visibleChildren.length - visibleChildCount, 10); setVisibleChildCount((count) => count + 10); }} className="min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3 py-2 text-xs font-extrabold text-[var(--color-text)]">{isEn ? `Show more children (${visibleChildren.length - visibleChildCount} left)` : `شوفوا أطفال أكتر (${visibleChildren.length - visibleChildCount} باقي)`}</button>}
            {visibleChildren.length > 0 && visibleHomes.length > 0 && (
              <form onSubmit={handleAddSchedule} className="rounded-xl bg-[var(--color-control-muted)]/50 p-3 space-y-2.5">
                <h4 className="text-xs font-extrabold text-[var(--color-text)]">{isEn ? 'Add a weekly schedule' : 'إضافة موعد أسبوعي'}</h4>
                <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
                  <select aria-label={isEn ? 'Child for schedule' : 'طفل الجدول'} value={visibleScheduleChildId} onChange={(e) => setScheduleChildId(e.target.value)} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs text-[var(--color-text)]">
                    {visibleChildren.map((child) => <option key={child.id} value={child.id}>{child.name}</option>)}
                  </select>
                  <select aria-label={isEn ? 'Place for schedule' : 'مكان الجدول'} value={visibleScheduleHomeId} onChange={(e) => setScheduleHomeId(e.target.value)} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs text-[var(--color-text)]">
                    {visibleHomes.map((home) => <option key={home.id} value={home.id}>{home.label}</option>)}
                  </select>
                  <select aria-label={isEn ? 'Weekday' : 'يوم الأسبوع'} value={visibleScheduleWeekday} onChange={(e) => setScheduleWeekday(e.target.value)} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs text-[var(--color-text)]">
                    {(isEn ? WEEKDAYS_EN : WEEKDAYS_AR).map((day, index) => <option key={day} value={index}>{day}</option>)}
                  </select>
                  <div className="grid grid-cols-2 gap-1">
                    <input aria-label={isEn ? 'Start time' : 'وقت البداية'} type="time" value={visibleScheduleStart} onChange={(e) => setScheduleStart(e.target.value)} className="min-w-0 min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-1 text-xs text-[var(--color-text)]" />
                    <input aria-label={isEn ? 'End time' : 'وقت النهاية'} type="time" value={visibleScheduleEnd} onChange={(e) => setScheduleEnd(e.target.value)} className="min-w-0 min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-1 text-xs text-[var(--color-text)]" />
                  </div>
                </div>
                <button type="submit" aria-disabled={visibleSaving} aria-busy={visibleSaving} className="min-h-11 px-4 rounded-xl bg-indigo-600 text-white text-xs font-extrabold aria-disabled:opacity-60 aria-disabled:cursor-default">{isEn ? 'Save weekly schedule' : 'حفظ الجدول الأسبوعي'}</button>
              </form>
            )}
            {visibleSchedules.length > 0 && (
              <div className="space-y-2">
                {visibleSchedules.slice(0, visibleScheduleCount).map((schedule) => (
                  <div key={schedule.id} className="rounded-xl border border-[var(--color-border)] p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 text-xs text-[var(--color-text)]">
                      <div className="font-bold">{childName(schedule.child_id)} · {homeName(schedule.home_id)}</div>
                      <div className="text-[var(--color-muted)] mt-1">{(isEn ? WEEKDAYS_EN : WEEKDAYS_AR)[schedule.weekday ?? 0]} · {schedule.start_time?.slice(0, 5)} – {schedule.end_time?.slice(0, 5)}</div>
                    </div>
                    <button type="button" aria-disabled={visibleSaving} aria-label={`${visibleConfirmDeleteScheduleId === schedule.id ? (isEn ? 'Confirm removing' : 'تأكيد حذف') : (isEn ? 'Remove' : 'حذف')} ${childName(schedule.child_id)} · ${homeName(schedule.home_id)}`} onClick={(event) => {
                      if (visibleSaving) return;
                      if (visibleConfirmDeleteScheduleId === schedule.id) {
                        const section = event.currentTarget.closest('section');
                        setConfirmDeleteScheduleId(null);
                        void handleDeleteSchedule(schedule.id).then(() => {
                          if (document.activeElement === document.body) section?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
                        });
                      } else {
                        setConfirmDeleteScheduleId(schedule.id);
                        window.setTimeout(() => setConfirmDeleteScheduleId((current) => current === schedule.id ? null : current), 6000);
                      }
                    }} className="min-h-11 shrink-0 px-2 text-xs font-bold text-rose-700 dark:text-rose-300 disabled:opacity-50">{visibleConfirmDeleteScheduleId === schedule.id ? (isEn ? 'Sure? Remove' : 'متأكدين؟ احذفوا') : (isEn ? 'Remove' : 'حذف')}</button>
                  </div>
                ))}
                {visibleSchedules.length > visibleScheduleCount && <button type="button" onClick={(event) => { focusAfterShowMore(event, visibleSchedules.length - visibleScheduleCount, 20); setVisibleScheduleCount((count) => count + 20); }} className="min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3 py-2 text-xs font-extrabold text-[var(--color-text)]">{isEn ? `Show more schedules (${visibleSchedules.length - visibleScheduleCount} left)` : `شوفوا مواعيد أكتر (${visibleSchedules.length - visibleScheduleCount} باقي)`}</button>}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
