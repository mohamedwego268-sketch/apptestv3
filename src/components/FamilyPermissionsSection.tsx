import React, { useEffect, useRef, useState } from 'react';
import {
  ALL_ARAB_COUNTRY_CODES,
  ARAB_COUNTRIES_REGISTRY,
  ChildProfile,
  CountryCode,
  ExtendedRoleCategory,
  FamilyInvitation,
  FamilyMember,
  InvitationStatus,
  LanguageCode,
  ParentAccountProfile,
  getCountryDialCode,
  getCountryMetadata,
  getDefaultPermissions,
  locText,
  sanitizeUserText,
  validatePhoneForCountry,
} from '../domain/familySpaceCore';
import { fetchPendingCoParentInvitations, PendingCoParentInvitation, respondToCoParentInvitation, verifyAccountIdentityOtpInSupabase } from '../services/supabaseService';
import { PrimaryCtaButton } from './DesignSystem';

export type SixFamilyRoleId =
  | 'father'
  | 'mother'
  | 'uncle'
  | 'aunt'
  | 'grandmother'
  | 'grandfather';

export interface SixFamilyRolePreset {
  id: SixFamilyRoleId;
  labelAr: string;
  labelEn: string;
  emoji: string;
  sideAr: string;
  category: ExtendedRoleCategory;
  badgeColor: string;
  defaultPerms: {
    profile: boolean;
    routine: boolean;
    calendar: boolean;
    wishes: boolean;
    growth: boolean;
    health: boolean;
    privatePhotos: boolean;
    emergencyAccess: boolean;
  };
}

export const SIX_FAMILY_ROLES: SixFamilyRolePreset[] = [
  {
    id: 'father',
    labelAr: 'الأب (Father)',
    labelEn: 'Father',
    emoji: '👨🏻‍💼',
    sideAr: 'الأسرة الأساسية',
    category: 'father',
    badgeColor: 'bg-teal-100 text-teal-900 border-teal-300',
    defaultPerms: {
      profile: true,
      routine: true,
      calendar: true,
      wishes: true,
      growth: true,
      health: true,
      privatePhotos: true,
      emergencyAccess: true,
    },
  },
  {
    id: 'mother',
    labelAr: 'الأم (Mother)',
    labelEn: 'Mother',
    emoji: '👩🏻‍💼',
    sideAr: 'الأسرة الأساسية',
    category: 'mother',
    badgeColor: 'bg-rose-100 text-rose-900 border-rose-300',
    defaultPerms: {
      profile: true,
      routine: true,
      calendar: true,
      wishes: true,
      growth: true,
      health: true,
      privatePhotos: true,
      emergencyAccess: true,
    },
  },
  {
    id: 'grandfather',
    labelAr: 'الجد (Grandfather)',
    labelEn: 'Grandfather',
    emoji: '👴🏻',
    sideAr: 'العائلة الممتدة',
    category: 'grandparent',
    badgeColor: 'bg-amber-100 text-amber-900 border-amber-300',
    defaultPerms: {
      profile: true,
      routine: false,
      calendar: true,
      wishes: true,
      growth: true,
      health: false,
      privatePhotos: true,
      emergencyAccess: true,
    },
  },
  {
    id: 'grandmother',
    labelAr: 'الجدة (Grandmother)',
    labelEn: 'Grandmother',
    emoji: '👵🏻',
    sideAr: 'العائلة الممتدة',
    category: 'grandparent',
    badgeColor: 'bg-orange-100 text-orange-900 border-orange-300',
    defaultPerms: {
      profile: true,
      routine: true,
      calendar: true,
      wishes: true,
      growth: true,
      health: true,
      privatePhotos: true,
      emergencyAccess: true,
    },
  },
  {
    id: 'uncle',
    labelAr: 'العم / الخال (Uncle)',
    labelEn: 'Uncle',
    emoji: '🧔🏻',
    sideAr: 'العائلة الممتدة',
    category: 'uncle_aunt',
    badgeColor: 'bg-sky-100 text-sky-900 border-sky-300',
    defaultPerms: {
      profile: true,
      routine: false,
      calendar: true,
      wishes: true,
      growth: false,
      health: false,
      privatePhotos: false,
      emergencyAccess: true,
    },
  },
  {
    id: 'aunt',
    labelAr: 'العمة / الخالة (Aunt)',
    labelEn: 'Aunt',
    emoji: '👩🏻',
    sideAr: 'العائلة الممتدة',
    category: 'uncle_aunt',
    badgeColor: 'bg-pink-100 text-pink-900 border-pink-300',
    defaultPerms: {
      profile: true,
      routine: true,
      calendar: true,
      wishes: true,
      growth: false,
      health: false,
      privatePhotos: false,
      emergencyAccess: true,
    },
  },
];

interface FamilyPermissionsSectionProps {
  family: FamilyMember[];
  kids: ChildProfile[];
  parentAccounts: {
    mother: ParentAccountProfile;
    father: ParentAccountProfile;
  };
  invitations: FamilyInvitation[];
  disputeFreezeActive: boolean;
  language: LanguageCode;
  activeParentAccount?: 'mother' | 'father';
  onOpenAddPersonModal: () => void;
  onOpenPermModal: (member: FamilyMember) => void;
  onDeletePerson: (id: number) => void;
  onToggleDisputeFreeze: (active: boolean) => void;
  onUpdateParentAccount: (
    parentId: 'mother' | 'father',
    patch: Partial<ParentAccountProfile>
  ) => void;
  onCreateInvitation: (invitation: Omit<FamilyInvitation, 'id' | 'createdAt'>) => void;
  onCreateCoParentInvitation?: (payload: {
    partnerRole: 'father' | 'mother';
    partnerName: string;
    partnerPhone: string;
    partnerEmail: string;
  }) => Promise<{ success: boolean; error?: string | null }>;
  onUpdateInvitationStatus: (invitationId: number, status: InvitationStatus) => void;
  onInstantJoinFamilyMember?: (member: Omit<FamilyMember, 'id'>) => void;
  onShowToast?: (msg: string) => void;
}

/** Deterministic SVG QR Code generator for the Family Code */
const FamilyQrCodeSvg: React.FC<{ code: string; isEn?: boolean }> = ({ code, isEn }) => {
  const seed = code.split('').reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 1), 0);
  const size = 11;
  const cells: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    cells[r] = [];
    for (let c = 0; c < size; c++) {
      const isTopLeft = r < 3 && c < 3;
      const isTopRight = r < 3 && c >= size - 3;
      const isBottomLeft = r >= size - 3 && c < 3;
      if (isTopLeft || isTopRight || isBottomLeft) {
        cells[r][c] = true;
      } else {
        cells[r][c] = ((seed + r * 17 + c * 31) % 3) !== 0;
      }
    }
  }

  return (
    <svg
      viewBox="0 0 130 130"
      className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl bg-white p-2.5 border-2 border-teal-500/40 shadow-sm mx-auto"
      role="img"
      aria-label={isEn ? 'Preview QR illustration — not scannable yet' : 'رسم QR للمعاينة — لسه مش قابل للمسح'}
    >
      <rect width="130" height="130" rx="12" fill="#ffffff" />
      {cells.map((row, rIdx) =>
        row.map((filled, cIdx) =>
          filled ? (
            <rect
              key={`${rIdx}-${cIdx}`}
              x={10 + cIdx * 10}
              y={10 + rIdx * 10}
              width="8.5"
              height="8.5"
              rx="2"
              fill={
                (rIdx < 3 && cIdx < 3) ||
                (rIdx < 3 && cIdx >= size - 3) ||
                (rIdx >= size - 3 && cIdx < 3)
                  ? '#0f766e'
                  : '#1e293b'
              }
            />
          ) : null
        )
      )}
    </svg>
  );
};

/** تاريخ محلي بصيغة YYYY-MM-DD من غير ما UTC يزحزح اليوم. */
const localDateISO = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const FamilyPermissionsSection: React.FC<FamilyPermissionsSectionProps> = ({
  family,
  kids,
  parentAccounts,
  invitations,
  disputeFreezeActive,
  language,
  activeParentAccount = 'mother',
  onOpenAddPersonModal,
  onOpenPermModal,
  onDeletePerson,
  onToggleDisputeFreeze,
  onUpdateParentAccount,
  onCreateInvitation,
  onCreateCoParentInvitation,
  onUpdateInvitationStatus,
  onInstantJoinFamilyMember,
  onShowToast,
}) => {
  const isEn = language === 'en';
  const editingParent: 'mother' | 'father' = activeParentAccount;
  const currentParent = parentAccounts[editingParent];
  const [phoneInput, setPhoneInput] = useState(currentParent.phoneNumber);
  const [countryInput, setCountryInput] = useState<CountryCode>(currentParent.country);
  const [emailInput, setEmailInput] = useState(currentParent.email);
  const [otpInput, setOtpInput] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);

  const parentAccountsRef = useRef(parentAccounts);
  parentAccountsRef.current = parentAccounts;
  useEffect(() => {
    const p = parentAccountsRef.current[editingParent];
    setPhoneInput(p.phoneNumber);
    setCountryInput(p.country);
    setEmailInput(p.email);
    setOtpRequested(false);
    setOtpInput('');
    setVerificationMsg(null);
  }, [editingParent]);
  const [verificationMsg, setVerificationMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Family Account Integration (QR Code, Invite Link & Manual Code)
  const [familyInviteCode, setFamilyInviteCode] = useState<string>('FS-FAM-8824');
  const [qrMode, setQrMode] = useState<'generate' | 'scan'>('generate');
  const [scannerStatus, setScannerStatus] = useState<'idle' | 'scanning' | 'linked'>('idle');
  const [joinName, setJoinName] = useState<string>('مريم (الأم)');
  const [joinRole, setJoinRole] = useState<SixFamilyRoleId>('mother');
  const [manualCodeInput, setManualCodeInput] = useState<string>('FS-FAM-8824');
  const [linkCopiedMsg, setLinkCopiedMsg] = useState<string | null>(null);

  // Scoped Invitation State
  const [invName, setInvName] = useState('');
  const [invRoleCat, setInvRoleCat] = useState<SixFamilyRoleId>('grandmother');
  const [invCountry, setInvCountry] = useState<CountryCode>('EG');
  const [invPhone, setInvPhone] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invExpires, setInvExpires] = useState(() => { const d = new Date(); d.setDate(d.getDate() + 30); return localDateISO(d); });
  const [invKidIds, setInvKidIds] = useState<number[]>(kids[0] ? [kids[0].id] : []);
  const [invFeedback, setInvFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [incomingInvitations,setIncomingInvitations]=useState<PendingCoParentInvitation[]>([]);
  const [incomingInvitationsLoading,setIncomingInvitationsLoading]=useState(true);
  const [incomingInvitationsError,setIncomingInvitationsError]=useState(false);
  const [incomingInvitationsReload,setIncomingInvitationsReload]=useState(0);
  const [incomingInvitationBusyId,setIncomingInvitationBusyId]=useState<string|null>(null);
  const [contactPickerMessage,setContactPickerMessage]=useState<string|null>(null);
  const timersRef = useRef<number[]>([]);
  const copyTimerRef = useRef<number | null>(null);
  const copySeqRef = useRef(0);
  const joinBusyRef = useRef(false);
  const joinedPreviewRef = useRef<Set<string>>(new Set());
  useEffect(() => { joinedPreviewRef.current.clear(); }, [family]);
  const verifyBusyRef = useRef(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const inviteBusyRef = useRef(false);
  const [inviteBusy, setInviteBusy] = useState(false);
  const respondBusyRef = useRef(false);
  const contactBusyRef = useRef(false);
  const incomingFocusWantedRef = useRef(false);
  const invPhoneRef = useRef(invPhone);
  invPhoneRef.current = invPhone;
  const editingParentRef = useRef(editingParent);
  editingParentRef.current = editingParent;
  // مؤقّت تجربة المسح يقرأ أحدث تجميد/أطفال/أعضاء، مش لقطة لحظة الدوسة:
  // تجميد اتفعّل أثناء المسح ما يعدّيش صلاحيات حساسة، وطفل اتشال ما يتسجلش.
  const disputeFreezeRef = useRef(disputeFreezeActive);
  disputeFreezeRef.current = disputeFreezeActive;
  const kidsRef = useRef(kids);
  kidsRef.current = kids;
  const familyRef = useRef(family);
  familyRef.current = family;
  const [confirmRemoveId, setConfirmRemoveId] = useState<number | null>(null);
  const otpInputRef = useRef<HTMLInputElement | null>(null);
  const previousOtpRequestedRef = useRef(false);
  useEffect(() => { if (otpRequested && !previousOtpRequestedRef.current) otpInputRef.current?.focus({ preventScroll: true }); previousOtpRequestedRef.current = otpRequested; }, [otpRequested]);
  const [confirmRevokeId, setConfirmRevokeId] = useState<number | null>(null);
  // أطفال اتشالوا ما يفضلوا مختارين في دعوة جديدة بالغلط.
  useEffect(() => {
    setInvKidIds((prev) => {
      const valid = prev.filter((id) => kids.some((k) => k.id === id));
      return valid.length === prev.length ? prev : valid;
    });
  }, [kids]);
  useEffect(() => () => { timersRef.current.forEach((timer) => window.clearTimeout(timer)); if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current); copySeqRef.current += 1; }, []);
  useEffect(()=>{let active=true;setIncomingInvitationsLoading(true);void fetchPendingCoParentInvitations().then(result=>{if(!active)return;setIncomingInvitations(result.invitations);setIncomingInvitationsError(Boolean(result.error));setIncomingInvitationsLoading(false);}).catch(()=>{if(!active)return;setIncomingInvitationsError(true);setIncomingInvitationsLoading(false);});return()=>{active=false;};},[incomingInvitationsReload]);
  useEffect(()=>{
    if(!incomingFocusWantedRef.current) return;
    // زرار إعادة المحاولة بيختفي أثناء التحميل وبعده؛ التركيز يروح
    // للعنوان بدل body، وما يفضلش معلّق لتحديث جاي.
    document.getElementById('perm-incoming-invitations-heading')?.focus({preventScroll:true});
    if(!incomingInvitationsLoading) incomingFocusWantedRef.current=false;
  },[incomingInvitationsLoading,incomingInvitationsError,incomingInvitations.length]);


  const handleCopyText = async (text: string, label: string) => {
    const seq = ++copySeqRef.current;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }
    const msg = copied
      ? label
      : isEn
        ? `Copy did not work here — the preview code is ${text}, you can copy it by hand.`
        : `النسخ ما اشتغلش هنا — كود المعاينة هو ${text}، تقدروا تنسخوه يدويًا.`;
    if (seq !== copySeqRef.current) return;
    setLinkCopiedMsg(msg);
    onShowToast?.(msg);
    // النجاح يختفي بهدوء؛ الفشل يفضل لحد ما يتقفل يدويًا عشان الكود
    // اليدوي يفضل مقروء للي محتاج ينسخه بنفسه. مؤقّت واحد بس، الأحدث يكسب.
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    if (copied) copyTimerRef.current = window.setTimeout(() => setLinkCopiedMsg(null), 2600);
  };

  const alreadyJoinedPreview = (name: string, roleLabel: string) =>
    joinedPreviewRef.current.has(`${name.trim()}|${roleLabel.trim()}`) ||
    familyRef.current.some((m) => locText(m.name, language).trim() === name.trim() && locText(m.role, language).trim() === roleLabel.trim());
  const markJoinedPreview = (name: string, roleLabel: string) =>
    joinedPreviewRef.current.add(`${name.trim()}|${roleLabel.trim()}`);

  const handleSimulateQrScanAndJoin = () => {
    if (joinBusyRef.current || scannerStatus === 'scanning') return;
    joinBusyRef.current = true;
    setScannerStatus('scanning');
    timersRef.current.push(window.setTimeout(() => {
      const preset = SIX_FAMILY_ROLES.find((r) => r.id === joinRole) || SIX_FAMILY_ROLES[1];
      const memberName =
        sanitizeUserText(joinName, 80) || (isEn ? preset.labelEn : preset.labelAr);
      const effectivePerms = {
        ...getDefaultPermissions(joinRole === 'father' || joinRole === 'mother'),
        ...preset.defaultPerms,
        health: disputeFreezeRef.current || !(joinRole === 'father' || joinRole === 'mother') ? false : preset.defaultPerms.health,
        privatePhotos: disputeFreezeRef.current || !(joinRole === 'father' || joinRole === 'mother') ? false : preset.defaultPerms.privatePhotos,
        receiveReminders: true,
        viewEducational: true,
      };
      joinBusyRef.current = false;
      if (alreadyJoinedPreview(memberName, isEn ? preset.labelEn : preset.labelAr)) {
        setScannerStatus('linked');
        setLinkCopiedMsg(isEn ? `${memberName} is already here in the preview — nobody was added twice.` : `«${memberName}» موجود هنا أصلًا في المعاينة — ما اتضافش مرتين.`);
        return;
      }
      if (onInstantJoinFamilyMember) {
        markJoinedPreview(memberName, isEn ? preset.labelEn : preset.labelAr);
        onInstantJoinFamilyMember({
          name: memberName,
          role: isEn ? preset.labelEn : preset.labelAr,
          side: preset.sideAr,
          emoji: preset.emoji,
          wishes: effectivePerms.wishes,
          events: effectivePerms.calendar,
          roleCategory: preset.category,
          assignedKidIds: kidsRef.current.map((k) => k.id),
          permissions: effectivePerms,
        });
      }
      setScannerStatus('linked');
      setLinkCopiedMsg(
        isEn
          ? `✅ Preview scan done — ${memberName} (${preset.labelEn}) was added here to try the flow.`
          : `✅ خلصنا تجربة المسح — اتضاف «${memberName}» هنا بصفة (${preset.labelAr}) للمعاينة.`
      );
    }, 600));
  };

  const handleManualCodeJoin = () => {
    if (joinBusyRef.current) return;
    const cleanCode = sanitizeUserText(manualCodeInput, 32);
    if (!cleanCode) {
      setLinkCopiedMsg(isEn ? 'No rush — add the family code first, then tap Join.' : 'على مهلكم — اكتبوا كود الأسرة الأول، وبعدها اضغطوا ربط.');
      return;
    }
    if (cleanCode.toUpperCase() !== familyInviteCode.toUpperCase()) {
      setLinkCopiedMsg(isEn ? 'That code does not match the preview code above — check it and try again. Nobody was added.' : 'الكود ده مش مطابق لكود المعاينة اللي فوق — راجعوه وجرّبوا تاني. ما اتضافش حد.');
      return;
    }
    const preset = SIX_FAMILY_ROLES.find((r) => r.id === joinRole) || SIX_FAMILY_ROLES[1];
    const memberName =
      sanitizeUserText(joinName, 80) || (isEn ? preset.labelEn : preset.labelAr);
    const effectivePerms = {
      ...getDefaultPermissions(joinRole === 'father' || joinRole === 'mother'),
      ...preset.defaultPerms,
      health: disputeFreezeActive || !(joinRole === 'father' || joinRole === 'mother') ? false : preset.defaultPerms.health,
      privatePhotos: disputeFreezeActive || !(joinRole === 'father' || joinRole === 'mother') ? false : preset.defaultPerms.privatePhotos,
      receiveReminders: true,
      viewEducational: true,
    };
    if (alreadyJoinedPreview(memberName, isEn ? preset.labelEn : preset.labelAr)) {
      setScannerStatus('linked');
      setLinkCopiedMsg(isEn ? `${memberName} is already here in the preview — nobody was added twice.` : `«${memberName}» موجود هنا أصلًا في المعاينة — ما اتضافش مرتين.`);
      return;
    }
    if (onInstantJoinFamilyMember) {
      markJoinedPreview(memberName, isEn ? preset.labelEn : preset.labelAr);
      onInstantJoinFamilyMember({
        name: memberName,
        role: isEn ? preset.labelEn : preset.labelAr,
        side: preset.sideAr,
        emoji: preset.emoji,
        wishes: effectivePerms.wishes,
        events: effectivePerms.calendar,
        roleCategory: preset.category,
        assignedKidIds: kids.map((k) => k.id),
        permissions: effectivePerms,
      });
    }
    setScannerStatus('linked');
    setLinkCopiedMsg(
      isEn
        ? `✅ Preview code ${cleanCode} accepted here — ${memberName} (${preset.labelEn}) was added to try the flow.`
        : `✅ الكود ${cleanCode} اتقبل هنا للمعاينة — اتضاف «${memberName}» بصفة (${preset.labelAr}) لتجربة الخطوات.`
    );
  };

  const handleRequestOtp = () => {
    if (verifyBusyRef.current) return;
    const check = validatePhoneForCountry(phoneInput, countryInput);
    if (!check.valid) {
      setVerificationMsg({
        type: 'err',
        text: isEn ? check.errorEn || 'Invalid phone' : check.errorAr || 'رقم غير صالح',
      });
      return;
    }
    setOtpRequested(true);
    // صادق: لسه مفيش إرسال فعلي لرمز SMS هنا — التدفق تجريبي لحد ما يتفعّل الإرسال.
    setVerificationMsg({
      type: 'ok',
      text: isEn
        ? `Phone number looks valid (${check.fullInternational}). Sending a verification code is not enabled yet — this step is a trial, so no code was sent.`
        : `رقم الهاتف شكله سليم (${check.fullInternational}). إرسال رمز التحقق لسه مش مفعّل — الخطوة دي تجريبية، ومفيش رمز اتبعت.`,
    });
  };

  const handleVerifyOtpAndSaveParent = async () => {
    if (verifyBusyRef.current) return;
    const check = validatePhoneForCountry(phoneInput, countryInput);
    if (!check.valid) {
      setVerificationMsg({
        type: 'err',
        text: isEn ? check.errorEn || 'Invalid phone' : check.errorAr || 'رقم غير صالح',
      });
      return;
    }
    if (!/^\d{6}$/.test(otpInput.trim())) {
      otpInputRef.current?.focus({ preventScroll: true });
      setVerificationMsg({
        type: 'err',
        text: isEn
          ? 'Enter the 6-digit code if you have one. Code sending is not enabled yet, so no code was sent from here.'
          : 'أدخلوا رمز التحقق المكوّن من ٦ أرقام لو معاكم واحد. إرسال الرمز لسه مش مفعّل، فمفيش رمز اتبعت من هنا.',
      });
      return;
    }

    verifyBusyRef.current = true;
    setVerifyBusy(true);
    const verifyParent = editingParent;
    let verifyRes;
    try {
      verifyRes = await verifyAccountIdentityOtpInSupabase({
        email: emailInput.trim() || currentParent.email,
        phone: check.fullInternational,
        token: otpInput.trim(),
        type: 'sms',
      });
    } catch {
      verifyBusyRef.current = false;
      setVerifyBusy(false);
      if (editingParentRef.current === verifyParent) {
        setVerificationMsg({ type: 'err', text: isEn ? 'We could not confirm the code just now — nothing was marked verified. Please try again in a little while.' : 'ما قدرناش نأكّد الرمز دلوقتي — مفيش حاجة اتعلّمت موثّقة. حاولوا تاني بعد شوية.' });
      }
      return;
    }
    verifyBusyRef.current = false;
    setVerifyBusy(false);
    const stillSameParent = editingParentRef.current === verifyParent;

    const latestParent = parentAccountsRef.current[verifyParent];
    if (!verifyRes.verified) {
      // Save contact details locally without faking phoneVerified or emailVerified.
      // أحدث نسخة من الحساب هي المرجع، عشان تحديث حصل أثناء التأكيد ما يتمسحش.
      onUpdateParentAccount(verifyParent, {
        country: countryInput,
        phoneCode: getCountryDialCode(countryInput),
        phoneNumber: check.normalized,
        phoneVerified: false,
        email: emailInput.trim() || latestParent.email,
        emailVerified: Boolean(latestParent.emailVerified),
      });
      if (stillSameParent) setVerificationMsg({
        type: 'err',
        text: isEn
          ? 'Your number is saved on this device, but the code could not be confirmed — so the number is not marked verified yet.'
          : 'رقمكم اتحفظ على الجهاز، بس الرمز ما اتأكدش — فالرقم لسه مش متعلّم إنه موثّق.',
      });
      return;
    }

    onUpdateParentAccount(verifyParent, {
      country: countryInput,
      phoneCode: getCountryDialCode(countryInput),
      phoneNumber: check.normalized,
      phoneVerified: verifyRes.phoneVerified,
      email: emailInput.trim() || latestParent.email,
      emailVerified: verifyRes.emailVerified || Boolean(latestParent.emailVerified),
      onboardingCompleted: true,
    });
    if (stillSameParent) {
      setOtpRequested(false);
      setOtpInput('');
      setVerificationMsg({
        type: 'ok',
        text: isEn
          ? '✅ Your identity is confirmed.'
          : '✅ تم تأكيد هويتك.',
      });
    }
  };

  const handlePickPhoneContact = async () => {
    if (contactBusyRef.current) return;
    contactBusyRef.current = true;
    try { await pickPhoneContact(); } finally { contactBusyRef.current = false; }
  };
  const pickPhoneContact = async () => {
    const phoneAtOpen = invPhoneRef.current;
    const contactNavigator=navigator as Navigator & {contacts?:{select:(properties:string[],options?:{multiple?:boolean})=>Promise<Array<{name?:string[];tel?:string[]}>>}};
    if(!contactNavigator.contacts?.select){setContactPickerMessage(isEn?'Contact selection is not supported here. Enter the number manually.':'اختيار جهات الاتصال غير مدعوم هنا. يمكنك كتابة الرقم يدويًا.');return;}
    try{
      const selected=await contactNavigator.contacts.select(['name','tel'],{multiple:false});
      const contact=selected[0];const phone=contact?.tel?.find(value=>value.trim());if(!phone){setContactPickerMessage(isEn?'That contact has no phone number here. Enter the number manually.':'جهة الاتصال دي مفيهاش رقم هنا. اكتبوا الرقم يدويًا.');return;}
      const phoneApplied = invPhoneRef.current === phoneAtOpen;
      if (phoneApplied) setInvPhone(phone.trim());const name=contact?.name?.find(value=>value.trim());if(name)setInvName((prev)=>prev.trim()?prev:sanitizeUserText(name,80));
      setContactPickerMessage(phoneApplied ? (isEn?'Contact phone number added.':'تمت إضافة رقم جهة الاتصال.') : (isEn?'The number you typed while choosing was kept — the contact number was not added.':'خلّينا الرقم اللي كتبتوه أثناء الاختيار — رقم جهة الاتصال ما اتضافش.'));
    }catch(error){if(error instanceof Error&&error.name==='AbortError')return;setContactPickerMessage(isEn?'Could not access contacts. Enter the number manually.':'تعذر الوصول لجهات الاتصال. أدخل الرقم يدويًا.');}
  };
  const handleRespondToIncomingInvitation = async (invitation:PendingCoParentInvitation,accept:boolean) => {
    if (respondBusyRef.current) return;
    respondBusyRef.current = true;
    setIncomingInvitationBusyId(invitation.invitationId);
    let result;
    try { result=await respondToCoParentInvitation(invitation.invitationId,accept); }
    catch { result={ error: true, accepted: false }; }
    respondBusyRef.current = false;
    setIncomingInvitationBusyId(null);
    if(result.error){onShowToast?.(isEn?'That invitation could not be updated just now — nothing changed, please try again in a little while.':'الدعوة ما اتحدّثتش دلوقتي — مفيش حاجة اتغيّرت، حاولوا تاني بعد شوية.');return;}
    setIncomingInvitations(previous=>previous.filter(item=>item.invitationId!==invitation.invitationId));
    if(result.accepted){onShowToast?.(isEn?'Family invitation accepted.':'تم قبول الدعوة وربط مساحة الأسرة.');window.location.reload();return;}
    onShowToast?.(isEn?'Invitation declined.':'تم رفض الدعوة.');
    window.requestAnimationFrame(() => document.getElementById('perm-incoming-invitations-heading')?.focus({ preventScroll: true }));
  };

  const handleToggleInvitedKid = (kidId: number) => {
    setInvKidIds((prev) =>
      prev.includes(kidId) ? prev.filter((id) => id !== kidId) : [...prev, kidId]
    );
  };

  const handleSendInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inviteBusyRef.current) return;
    if (!invName.trim()) {
      document.getElementById('perm-invite-name')?.focus({ preventScroll: true });
      setInvFeedback({
        type: 'err',
        text: isEn ? 'Enter recipient name first.' : 'اكتب اسم فرد العائلة أولاً.',
      });
      return;
    }

    const preset = SIX_FAMILY_ROLES.find((r) => r.id === invRoleCat) || SIX_FAMILY_ROLES[3];
    const isCoParent = invRoleCat === 'father' || invRoleCat === 'mother';
    const cleanInvEmail = sanitizeUserText(invEmail, 120).toLowerCase();
    const cleanInvName = sanitizeUserText(invName, 80);
    const hasEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanInvEmail);
    const hasPhone = Boolean(invPhone.trim());
    const phoneCheck = hasPhone ? validatePhoneForCountry(invPhone, invCountry) : null;

    if (isCoParent && !hasEmail) {
      document.getElementById('perm-invite-email')?.focus({ preventScroll: true });
      setInvFeedback({
        type: 'err',
        text: isEn
          ? 'A valid email is required to link the mother/father account automatically.'
          : 'أدخل بريدًا إلكترونيًا صحيحًا للأم أو الأب حتى يتم ربط الحساب تلقائيًا.',
      });
      return;
    }
    if (!isCoParent && !hasPhone) {
      document.getElementById('perm-invite-phone')?.focus({ preventScroll: true });
      setInvFeedback({
        type: 'err',
        text: isEn ? 'Enter a phone number for this relative.' : 'أدخل رقم جوال فرد العائلة.',
      });
      return;
    }
    if (hasPhone && !phoneCheck?.valid) {
      document.getElementById('perm-invite-phone')?.focus({ preventScroll: true });
      setInvFeedback({
        type: 'err',
        text: isEn ? phoneCheck?.errorEn || 'Invalid phone' : phoneCheck?.errorAr || 'رقم الهاتف غير صالح',
      });
      return;
    }
    const validInvKidIds = invKidIds.filter((id) => kids.some((k) => k.id === id));
    if (!isCoParent && validInvKidIds.length === 0) {
      document.getElementById('perm-invite-kids')?.focus({ preventScroll: true });
      setInvFeedback({
        type: 'err',
        text: isEn
          ? 'Select at least one child profile.'
          : 'حدد طفلاً واحدًا على الأقل لربط الصلاحية به.',
      });
      return;
    }

    if (!isCoParent && (!invExpires || invExpires < localDateISO(new Date()))) {
      document.getElementById('perm-invite-expires')?.focus({ preventScroll: true });
      setInvFeedback({
        type: 'err',
        text: isEn ? 'Choose an expiry date from today onwards.' : 'اختاروا تاريخ انتهاء من النهارده وطالع.',
      });
      return;
    }

    const duplicatePending = invitations.some((inv) => inv.status === 'pending'
      && inv.expiresAt >= localDateISO(new Date())
      && inv.roleCategory === preset.category
      && ((cleanInvEmail && (inv.email || '').toLowerCase() === cleanInvEmail)
        || (phoneCheck?.valid && inv.phoneNumber === phoneCheck.normalized)));
    if (duplicatePending) {
      setInvFeedback({
        type: 'err',
        text: isEn ? 'A pending invitation for this person and role already exists below — no second one was created.' : 'فيه دعوة قيد الانتظار لنفس الشخص والصفة تحت — ما اتعملتش دعوة تانية.',
      });
      return;
    }

    if (isCoParent) {
      if (!onCreateCoParentInvitation) {
        setInvFeedback({
          type: 'err',
          text: isEn ? 'Family invitations are unavailable right now.' : 'دعوات ربط حساب الوالدين مش متاحة دلوقتي.',
        });
        return;
      }
      inviteBusyRef.current = true;
      setInviteBusy(true);
      let cloudResult;
      try {
        cloudResult = await onCreateCoParentInvitation({
        partnerRole: invRoleCat,
        partnerName: cleanInvName,
        partnerPhone: phoneCheck?.valid ? phoneCheck.normalized : '',
          partnerEmail: cleanInvEmail,
        });
      } catch {
        cloudResult = { success: false };
      }
      inviteBusyRef.current = false;
      setInviteBusy(false);
      if (!cloudResult.success) {
        setInvFeedback({
          type: 'err',
          text: isEn ? 'The linking invitation could not be created just now. Check the email and try again in a little while.' : 'دعوة الربط ما اتعملتش دلوقتي. راجعوا البريد وحاولوا تاني بعد شوية.',
        });
        return;
      }
    }

    onCreateInvitation({
      recipientName: cleanInvName,
      roleLabel: isEn ? preset.labelEn : preset.labelAr,
      roleCategory: preset.category,
      side: preset.sideAr,
      phoneCountry: invCountry,
      phoneNumber: phoneCheck?.valid ? phoneCheck.normalized : '',
      email: hasEmail ? cleanInvEmail : undefined,
      assignedKidIds: validInvKidIds,
      permissions: {
        ...getDefaultPermissions(invRoleCat === 'father' || invRoleCat === 'mother'),
        ...preset.defaultPerms,
        health: disputeFreezeActive || !(invRoleCat === 'father' || invRoleCat === 'mother') ? false : preset.defaultPerms.health,
        privatePhotos: disputeFreezeActive || !(invRoleCat === 'father' || invRoleCat === 'mother') ? false : preset.defaultPerms.privatePhotos,
        receiveReminders: true,
        viewEducational: true,
      },
      status: 'pending',
      expiresAt: invExpires,
      invitedByParent: editingParent,
    });

    // نمسح اللي اتبعت بس؛ أي كتابة جديدة أثناء الإرسال تفضل مكانها.
    setInvName((prev) => (prev === invName ? '' : prev));
    setInvPhone((prev) => (prev === invPhone ? '' : prev));
    setInvEmail((prev) => (prev === invEmail ? '' : prev));
    setInvFeedback({
      type: 'ok',
      text: isCoParent
        ? isEn
          ? `Invitation created for ${cleanInvEmail}. The other parent needs to sign up and confirm this exact email to join your family space.`
          : `اتعملت دعوة ربط للبريد ${cleanInvEmail}. لازم ولي الأمر يسجّل ويأكّد نفس البريد عشان ينضم لمساحة الأسرة.`
        : isEn
          ? `Invitation saved here for ${preset.labelEn} — it has not been sent to the phone number yet.`
          : `اتسجلت الدعوة هنا بصفة (${preset.labelAr}) — لسه ما اتبعتتش لرقم الجوال.`,
    });
  };

  return (
    <div className="space-y-4">
      {/* ====================================================================
          MODULE 2A: FAMILY ACCOUNT INTEGRATION (QR CODE + INVITE LINK + MANUAL CODE)
          Flow: User A (Dad) generates QR -> User B (Mom / Family) scans -> Joins!
          ==================================================================== */}
      <div className="rounded-[20px] border border-teal-200/90 bg-gradient-to-br from-teal-50/90 via-white to-orange-50/70 p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-teal-100 text-teal-900">
              📲 {isEn ? 'Family Invitations & Account Linking' : 'دعوات الأسرة وربط الحسابات (QR · رابط · رمز)'}
            </span>
            <h2 id="perm-linking-heading" tabIndex={-1} className="text-sm sm:text-base font-extrabold text-[var(--color-text)] mt-1">
              {isEn
                ? 'Preview linking Father, Mother & Extended Family'
                : 'معاينة ربط حساب الأب والأم وأفراد العائلة'}
            </h2>
            <p className="text-[11px] font-semibold text-[var(--color-muted)] mt-1">
              {isEn ? 'Welcome in — each person only sees what belongs to them.' : 'أهلاً بيكم — كل فرد هيشوف اللي يخصّه بس، على مهلكم خطوة خطوة.'}
            </p>
            <p role="status" className="mt-2 rounded-xl border border-teal-200 bg-white/80 dark:border-[#1E3646] dark:bg-[#101D26] px-3 py-2 text-[11px] font-extrabold leading-5 text-teal-950 dark:text-[#99f6e4]">
              {isEn
                ? 'Your next steps: 1) check your own account below, 2) pick the invitee’s role, 3) review their access before sending. This preview code grants no real access by itself — nobody joins for real until a parent approves the actual invitation.'
                : 'خطوتكم الجاية: ١) راجعوا حسابكم تحت، ٢) اختاروا صفة المدعو، ٣) راجعوا صلاحياته قبل الإرسال. كود المعاينة ده لوحده مش بيدّي صلاحية حقيقية — محدش بينضم فعليًا غير بموافقة ولي الأمر على الدعوة الحقيقية.'}
            </p>
          </div>

          <div className="flex items-center gap-1 bg-[var(--color-control-muted)] p-0.5 rounded-lg border border-slate-200/70 dark:border-[#1E3646]">
            <button
              type="button"
              onClick={() => setQrMode('generate')}
              aria-pressed={qrMode === 'generate'}
              className={`min-h-11 px-2.5 py-1 rounded-md text-[11px] font-extrabold motion-safe:transition-colors cursor-pointer ${
                qrMode === 'generate'
                  ? 'bg-teal-700 text-white shadow-2xs'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              👨🏻 {isEn ? '1. Preview code' : '١. كود المعاينة'}
            </button>
            <button
              type="button"
              onClick={() => setQrMode('scan')}
              aria-pressed={qrMode === 'scan'}
              className={`min-h-11 px-2.5 py-1 rounded-md text-[11px] font-extrabold motion-safe:transition-colors cursor-pointer ${
                qrMode === 'scan'
                  ? 'bg-[var(--color-accent)] text-white shadow-2xs'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              👩🏻 {isEn ? '2. Try joining' : '٢. تجربة الانضمام'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Left Column: User A (Dad) QR Generator + Invite Link + Manual Code */}
          <div
            className={`rounded-2xl border p-4 flex flex-col sm:flex-row items-center gap-4 shadow-2xs motion-safe:transition-colors ${
              qrMode === 'generate'
                ? 'border-teal-400 dark:border-[#2DD4BF] bg-white/95 dark:bg-[#101D26] ring-2 ring-teal-500/20'
                : 'border-teal-200/80 dark:border-[#1E3646] bg-white/85 dark:bg-[#101D26]/80'
            }`}
          >
            <div className="shrink-0 text-center space-y-1.5">
              <FamilyQrCodeSvg code={familyInviteCode} isEn={isEn} />
              <div className="text-[11px] font-bold leading-4 text-[var(--color-muted)]">
                {isEn ? 'Preview illustration — not scannable yet' : 'رسم للمعاينة — لسه مش قابل للمسح'}
              </div>
            </div>

            <div className="flex-1 space-y-2.5 w-full">
              <div className="text-xs font-extrabold text-[var(--color-text)]">
                👨🏻‍💼 {isEn ? 'First parent: share the preview code' : 'ولي الأمر الأول: شارك كود المعاينة'}
              </div>

              {/* Manual Code Box */}
              <div className="min-h-11 rounded-xl bg-teal-50/80 dark:bg-[#142430] border border-teal-200 dark:border-[#1E3646] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-[var(--color-muted)]">
                    {isEn ? 'Preview family code' : 'كود الأسرة للمعاينة'}
                  </div>
                  <div dir="ltr" className="text-xs font-mono font-extrabold text-teal-950 dark:text-[#F8FAFC] tracking-wider">
                    {familyInviteCode}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    id="copy-family-code-btn"
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        familyInviteCode,
                        isEn ? 'Manual family code copied' : 'تم نسخ الكود اليدوي بنجاح'
                      )
                    }
                    className="min-h-11 px-2.5 py-1 rounded-lg bg-white dark:bg-[#101D26] border border-teal-200 dark:border-[#1E3646] text-[11px] font-extrabold text-teal-900 dark:text-[#A5F3FC] cursor-pointer"
                  >
                    {isEn ? 'Copy Code' : 'نسخ الكود'}
                  </button>
                  <button
                    id="generate-new-qr-btn"
                    type="button"
                    onClick={() => {
                      const next = `FS-FAM-${Math.floor(1000 + Math.random() * 9000)}`;
                      copySeqRef.current += 1;
                      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
                      setFamilyInviteCode(next);
                      setManualCodeInput(next);
                      const msg = isEn
                        ? `Preview code changed (${next}) — still an illustration, not scannable yet`
                        : `اتغيّر كود المعاينة (${next}) — لسه رسم توضيحي ومش قابل للمسح`;
                      setLinkCopiedMsg(msg);
                      onShowToast?.(msg);
                    }}
                    className="min-h-11 px-2.5 py-1 rounded-lg bg-teal-700 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                    title={isEn ? 'Change the preview code' : 'تغيير كود المعاينة'}
                  >
                    <span>🔄</span>
                    <span>{isEn ? 'New' : 'جديد'}</span>
                  </button>
                </div>
              </div>

              {/* Invite link is not live yet — say so instead of showing a fake URL. */}
              <div className="min-h-11 rounded-xl bg-slate-50 dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] px-3 py-2">
                <div className="text-[11px] font-bold text-[var(--color-muted)]">
                  {isEn ? 'Family invite link' : 'رابط دعوة الأسرة'}
                </div>
                <p role="status" className="text-[11px] font-bold leading-5 text-[var(--color-text)]">
                  {isEn ? 'Not active yet — the preview code above is for trying the flow here.' : 'لسه مش مفعّل — الكود اللي فوق لتجربة الخطوات هنا بس.'}
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: User B (Mom / Family Member) Interactive QR Scanner & Role Join */}
          <div
            className={`rounded-2xl border p-4 space-y-3 shadow-2xs flex flex-col justify-between motion-safe:transition-colors ${
              qrMode === 'scan'
                ? 'border-rose-400 dark:border-[#FDA4AF] bg-white/95 dark:bg-[#101D26] ring-2 ring-rose-500/20'
                : 'border-rose-200/80 dark:border-[#1E3646] bg-white/85 dark:bg-[#101D26]/80'
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-[var(--color-text)]">
                  👩🏻‍💼 {isEn ? 'Second parent / family: try joining with the code' : 'ولي الأمر التاني أو القريب: جرّب الانضمام بالكود'}
                </div>
                <span className="px-2 py-0.5 rounded-lg bg-rose-50 text-rose-800 text-[11px] font-extrabold">
                  {scannerStatus === 'scanning'
                    ? isEn
                      ? '⏳ Trying the preview scan...'
                      : '⏳ بنجرّب مسح المعاينة...'
                    : scannerStatus === 'linked'
                    ? isEn
                      ? '✅ Added in preview'
                      : '✅ اتضاف للمعاينة'
                    : isEn
                    ? 'Ready to try'
                    : 'جاهز للتجربة'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label htmlFor="perm-join-name" className="block text-[11px] font-extrabold text-[var(--color-muted)] mb-1">
                    {isEn ? 'Member Name' : 'اسم المنضم للأسرة'}
                  </label>
                  <input
                    id="perm-join-name"
                    disabled={scannerStatus === 'scanning'}
                    type="text"
                    autoComplete="name"
                    value={joinName}
                    onChange={(e) => setJoinName(e.target.value)}
                    placeholder={isEn ? 'Sara (Mom) / Grandma' : 'مثال: سارة (الأم) / تيتة كريمة'}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-2.5 py-1.5 text-xs font-bold"
                  />
                </div>

                <div>
                  <label htmlFor="perm-join-role" className="block text-[11px] font-extrabold text-[var(--color-muted)] mb-1">
                    {isEn ? 'Family Role (6 Roles)' : 'الصفة العائلية (٦ أدوار)'}
                  </label>
                  <select
                    id="perm-join-role"
                    disabled={scannerStatus === 'scanning'}
                    aria-label={isEn ? 'Select Family Role' : 'اختر الصفة العائلية'}
                    value={joinRole}
                    onChange={(e) => {
                      const nextRole = e.target.value as SixFamilyRoleId;
                      setJoinRole(nextRole);
                      const preset = SIX_FAMILY_ROLES.find((r) => r.id === nextRole);
                      const defaultJoinNames = ['مريم (الأم)', 'سارة (الأم)', 'أحمد (الأب)', 'تيتة كريمة (الجدة)', 'جدو محمود (الجد)', 'عمو كريم (العم/الخال)', 'خالتو سلمى (العمة/الخالة)'];
                      if (preset && (!joinName.trim() || defaultJoinNames.includes(joinName.trim()))) {
                        setJoinName(
                          nextRole === 'mother'
                            ? 'سارة (الأم)'
                            : nextRole === 'father'
                            ? 'أحمد (الأب)'
                            : nextRole === 'grandmother'
                            ? 'تيتة كريمة (الجدة)'
                            : nextRole === 'grandfather'
                            ? 'جدو محمود (الجد)'
                            : nextRole === 'uncle'
                            ? 'عمو كريم (العم/الخال)'
                            : 'خالتو سلمى (العمة/الخالة)'
                        );
                      }
                    }}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-2.5 py-1.5 text-xs font-bold"
                  >
                    {SIX_FAMILY_ROLES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.emoji} {isEn ? r.labelEn : r.labelAr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Manual Code Input Row */}
              <div>
                <label htmlFor="perm-manual-code" className="block text-[11px] font-extrabold text-[var(--color-muted)] mb-1">{isEn ? 'Manual family code' : 'كود الأسرة اليدوي'}</label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="perm-manual-code"
                  disabled={scannerStatus === 'scanning'}
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={32}
                  value={manualCodeInput}
                  onChange={(e) => setManualCodeInput(e.target.value)}
                  placeholder="FS-FAM-8824"
                  aria-label={isEn ? 'Manual Family Code' : 'كود الأسرة اليدوي'}
                  className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-1.5 text-xs font-mono font-bold text-center"
                />
                <button
                  type="button"
                  disabled={scannerStatus === 'scanning'}
                  onClick={handleManualCodeJoin}
                  className="min-h-11 shrink-0 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-extrabold whitespace-nowrap"
                >
                  🔑 {isEn ? 'Try joining by code' : 'جرّب الربط بالكود'}
                </button>
              </div>
              </div>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-2">
              <PrimaryCtaButton
                variant="rose"
                size="sm"
                aria-disabled={scannerStatus === 'scanning' || undefined}
                aria-busy={scannerStatus === 'scanning'}
                onClick={handleSimulateQrScanAndJoin}
                className="flex-1 aria-disabled:cursor-wait aria-disabled:opacity-60"
              >
                📷 {isEn ? 'Try the preview scan' : 'جرّب مسح المعاينة'}
              </PrimaryCtaButton>
              <button
                type="button"
                onClick={onOpenAddPersonModal}
                className="min-h-11 px-3 py-1.5 rounded-xl border border-[var(--color-border)] bg-white text-[11px] font-extrabold text-[var(--color-text)]"
              >
                + {isEn ? 'Custom Add' : 'إضافة مخصصة'}
              </button>
            </div>
          </div>
        </div>

        {linkCopiedMsg && (
          <div
            role="status"
            className="min-h-11 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-extrabold text-emerald-950 flex items-center justify-between gap-2"
          >
            <span className="min-w-0 break-words">{linkCopiedMsg}</span>
            <button
              type="button"
              onClick={() => { setLinkCopiedMsg(null); window.requestAnimationFrame(() => document.getElementById('perm-linking-heading')?.focus({ preventScroll: true })); }}
              aria-label={isEn ? 'Dismiss message' : 'إغلاق الرسالة'}
              className="min-h-11 min-w-11 shrink-0 rounded-lg text-emerald-800 font-bold text-base"
            >
              ×
            </button>
          </div>
        )}
      </div>

      {/* ====================================================================
          MODULE 2B: ROLE MANAGEMENT & PERMISSIONS MATRIX (6 FAMILY ROLES)
          Father, Mother, Uncle, Aunt, Grandmother, Grandfather
          ==================================================================== */}
      <div className="rounded-[20px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5 space-y-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--color-text)]">
              🛡️ {isEn ? 'Family Roles & Access Permissions' : 'إدارة أدوار أفراد الأسرة وصلاحيات الوصول'}
            </h3>
            <p className="text-[11px] font-semibold text-[var(--color-muted)]">
              {isEn
                ? 'Tap any role card below to quickly add or inspect default permissions for that family role.'
                : 'اضغط على أي دور لإضافته سريعًا أو تخصيص صلاحياته لكل طفل داخل مساحة الأسرة.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {SIX_FAMILY_ROLES.map((rolePreset) => {
            // عدّ بالتصنيف نفسه: التطابق الجزئي كان بيحسب الجدة جدًّا والعمة عمًّا.
            const countInFamily = family.filter((m) => {
              if (m.roleCategory !== rolePreset.category) return false;
              if (rolePreset.category !== 'grandparent' && rolePreset.category !== 'uncle_aunt') return true;
              const roleText = locText(m.role, language);
              if (isEn) return roleText.includes(rolePreset.labelEn);
              const shortLabel = rolePreset.labelAr.split(' ')[0];
              // «الجدة» فيها «الجد» و«العمة» فيها «العم» كنص جزئي.
              if (shortLabel === 'الجد') return roleText.includes('الجد') && !roleText.includes('الجدة');
              if (shortLabel === 'العم') return roleText.includes('العم') && !roleText.includes('العمة');
              return roleText.includes(shortLabel);
            }).length;
            return (
              <div
                key={rolePreset.id}
                className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-control-muted)]/55 p-3 flex flex-col justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xl">{rolePreset.emoji}</span>
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${rolePreset.badgeColor}`}>
                      {countInFamily} {isEn ? 'listed' : 'مسجل'}
                    </span>
                  </div>
                  <div className="text-xs font-extrabold text-[var(--color-text)]">
                    {isEn ? rolePreset.labelEn : rolePreset.labelAr}
                  </div>
                  <div className="text-[11px] font-semibold text-[var(--color-muted)] leading-snug">
                    {rolePreset.id === 'father' || rolePreset.id === 'mother'
                      ? isEn
                        ? 'Parent account access'
                        : 'صلاحيات حساب ولي الأمر'
                      : rolePreset.defaultPerms.routine
                      ? isEn
                        ? 'Routine + Calendar + Wishes'
                        : 'روتين + مواعيد + أمنيات'
                      : isEn
                      ? 'Calendar + Wishes + Emergency'
                      : 'مواعيد + أمنيات + طوارئ'}
                  </div>
                </div>

                <button
                  type="button"
                  aria-label={isEn ? `Add ${rolePreset.labelEn} here for preview, with preset permissions for all children` : `إضافة ${rolePreset.labelAr} هنا للمعاينة، بصلاحيات جاهزة لكل الأطفال`}
                  disabled={scannerStatus === 'scanning'}
                  onClick={() => {
                    if (joinBusyRef.current) return;
                    if (!onInstantJoinFamilyMember) {
                      setLinkCopiedMsg(isEn ? 'Quick add is not available here right now — nobody was added.' : 'الإضافة السريعة مش متاحة هنا دلوقتي — ما اتضافش حد.');
                      return;
                    }
                    if (alreadyJoinedPreview(isEn ? rolePreset.labelEn : rolePreset.labelAr, isEn ? rolePreset.labelEn : rolePreset.labelAr)) {
                      setLinkCopiedMsg(isEn ? `${rolePreset.labelEn} is already here in the preview — nobody was added twice.` : `دور (${rolePreset.labelAr}) موجود هنا أصلًا في المعاينة — ما اتضافش مرتين.`);
                      return;
                    }
                    markJoinedPreview(isEn ? rolePreset.labelEn : rolePreset.labelAr, isEn ? rolePreset.labelEn : rolePreset.labelAr);
                    setJoinRole(rolePreset.id);
                    setJoinName(isEn ? rolePreset.labelEn : rolePreset.labelAr);
                    if (onInstantJoinFamilyMember) {
                      onInstantJoinFamilyMember({
                        name: isEn ? rolePreset.labelEn : rolePreset.labelAr,
                        role: isEn ? rolePreset.labelEn : rolePreset.labelAr,
                        side: rolePreset.sideAr,
                        emoji: rolePreset.emoji,
                        wishes: rolePreset.defaultPerms.wishes,
                        events: rolePreset.defaultPerms.calendar,
                        roleCategory: rolePreset.category,
                        assignedKidIds: kids.map((k) => k.id),
                        permissions: {
                          ...getDefaultPermissions(
                            rolePreset.id === 'father' || rolePreset.id === 'mother'
                          ),
                          ...rolePreset.defaultPerms,
                          // تجميد الحماية يسري على الإضافة السريعة زي باقي الطرق.
                          health: disputeFreezeActive || !(rolePreset.id === 'father' || rolePreset.id === 'mother') ? false : rolePreset.defaultPerms.health,
                          privatePhotos: disputeFreezeActive || !(rolePreset.id === 'father' || rolePreset.id === 'mother') ? false : rolePreset.defaultPerms.privatePhotos,
                          receiveReminders: true,
                          viewEducational: true,
                        },
                      });
                      setLinkCopiedMsg(
                        isEn
                          ? `✅ Added ${rolePreset.labelEn} here for preview, with preset permissions for all children — you can narrow them below.`
                          : `✅ اتضاف دور (${rolePreset.labelAr}) هنا للمعاينة بصلاحيات جاهزة لكل الأطفال — تقدروا تضيّقوها من تحت.`
                      );
                    }
                  }}
                  className="min-h-11 w-full py-1.5 px-2 rounded-xl bg-white hover:bg-[var(--color-accent-soft)] border border-[var(--color-border)] text-[11px] font-extrabold text-[var(--color-text)] motion-safe:transition-colors"
                >
                  + {isEn ? `Add ${rolePreset.labelEn}` : `إضافة ${rolePreset.labelAr.split(' ')[0]}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION A: Active Parent Account Verification */}
      <div className="rounded-[20px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5 space-y-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h3 className="text-sm sm:text-base font-extrabold text-[var(--color-text)]">
            {isEn ? '1. Verified Parent Account & Identity' : '١. حساب ولي الأمر وتوثيق الهوية'}
          </h3>

          <span className="px-3 py-1 rounded-xl text-xs font-extrabold bg-[var(--color-control-muted)] text-[var(--color-text)] border border-[var(--color-border)]">
            {editingParent === 'father' ? '👨🏻 ' : '👩🏻 '}
            {locText(currentParent.fullName, language) || (editingParent === 'father' ? (isEn ? 'Father' : 'الأب') : (isEn ? 'Mother' : 'الأم'))}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <div>
            <label htmlFor="perm-parent-country" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
              {isEn ? 'Country & Code' : 'الدولة ومفتاح الهاتف'}
            </label>
            <select
              id="perm-parent-country"
              disabled={verifyBusy}
              value={countryInput}
              onChange={(e) => setCountryInput(e.target.value as CountryCode)}
              className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-1.5 text-xs font-bold text-[var(--color-text)]"
            >
              {ALL_ARAB_COUNTRY_CODES.map((code) => {
                const meta = ARAB_COUNTRIES_REGISTRY[code];
                return (
                  <option key={code} value={code}>
                    {meta.flag} {isEn ? meta.nameEn : meta.nameAr} ({meta.dialCode})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label htmlFor="perm-parent-phone" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
              {isEn
                ? `Mobile (${getCountryDialCode(countryInput)})`
                : `رقم الجوال (${getCountryDialCode(countryInput)})`}
            </label>
            <input
              id="perm-parent-phone"
              disabled={verifyBusy}
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              aria-label={isEn ? 'Mobile number' : 'رقم الجوال'}
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder={getCountryMetadata(countryInput).phoneRule.exampleLocal}
              className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-1.5 text-xs font-bold tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="perm-parent-email" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
              {isEn ? 'Linked Email' : 'البريد الإلكتروني'}
            </label>
            <input
              id="perm-parent-email"
              disabled={verifyBusy}
              type="email"
              autoComplete="email"
              aria-label={isEn ? 'Email address' : 'البريد الإلكتروني'}
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-1.5 text-xs font-bold"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200">
              {currentParent.phoneVerified && phoneInput.trim() === currentParent.phoneNumber.trim() && countryInput === currentParent.country
                ? (isEn ? '✅ Phone verified' : '✅ الجوال موثّق')
                : currentParent.phoneVerified
                ? (isEn ? 'Changed number — not verified yet' : 'الرقم اتغيّر — لسه مش موثّق')
                : isEn
                ? 'Phone Unverified'
                : 'الهاتف غير موثق'}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-900 border border-sky-200">
              {currentParent.emailVerified && emailInput.trim().toLowerCase() === currentParent.email.trim().toLowerCase() ? (isEn ? '✅ Email verified' : '✅ البريد موثّق') : currentParent.emailVerified ? (isEn ? 'Changed email — not verified yet' : 'البريد اتغيّر — لسه مش موثّق') : (isEn ? 'Email not verified yet' : 'البريد قيد التوثيق')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-disabled={verifyBusy || undefined}
              onClick={handleRequestOtp}
              className="min-h-11 px-3 py-1 rounded-xl text-[11px] font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] text-[var(--color-text)] cursor-pointer aria-disabled:cursor-wait aria-disabled:opacity-60"
            >
              🔐 {isEn ? 'Try Verification Code (trial)' : 'تجربة رمز التحقق (تجريبي)'}
            </button>
            {otpRequested && (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  ref={otpInputRef}
                  type="text"
                  dir="ltr"
                  disabled={verifyBusy}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                  placeholder="••••••"
                  aria-label={isEn ? 'Verification code' : 'رمز التحقق'}
                  maxLength={6}
                  className="min-h-11 w-22 rounded-xl border border-[var(--color-accent)] bg-white px-2 py-1 text-xs font-extrabold text-center tabular-nums"
                />
                <PrimaryCtaButton
                  variant="emerald"
                  size="sm"
                  aria-disabled={verifyBusy || undefined}
                  aria-busy={verifyBusy}
                  className="aria-disabled:cursor-wait aria-disabled:opacity-60"
                  onClick={handleVerifyOtpAndSaveParent}
                >
                  {verifyBusy ? (isEn ? 'Confirming…' : 'بنأكّد…') : (isEn ? 'Verify & Save' : 'تأكيد وحفظ')}
                </PrimaryCtaButton>
              </div>
            )}
          </div>
        </div>

        {verificationMsg && (
          <div
            role={verificationMsg.type === 'ok' ? 'status' : 'alert'}
            className={`rounded-xl p-2.5 text-xs font-extrabold ${
              verificationMsg.type === 'ok'
                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                : 'bg-red-50 text-red-900 border border-red-200'
            }`}
          >
            {verificationMsg.text}
          </div>
        )}
      </div>

      {/* SECTION B: Child-Scoped Invitations & Active Members */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form
          onSubmit={handleSendInvitation}
          className="rounded-[20px] border border-amber-200/80 bg-amber-50/60 p-4 space-y-2.5 shadow-2xs"
        >
          <h3 className="text-sm sm:text-base font-extrabold text-[var(--color-text)]">
            {isEn ? '2. Invite a Family Member' : '٢. دعوة فرد من العائلة'}
          </h3>

          <div>
            <label htmlFor="perm-invite-name" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
              {isEn ? 'Recipient Name' : 'اسم فرد العائلة'}
            </label>
            <input
              id="perm-invite-name"
              type="text"
              autoComplete="name"
              aria-label={isEn ? 'Recipient name' : 'اسم فرد العائلة'}
              value={invName}
              onChange={(e) => setInvName(e.target.value)}
              placeholder={isEn ? 'Grandpa Ali / Aunt Salma' : 'مثال: جدو علي / خالتو سلمى'}
              className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-bold"
            />
          </div>

          {(invRoleCat === 'father' || invRoleCat === 'mother') && (
            <p role="status" className="rounded-xl bg-white/80 px-3 py-2 text-[11px] font-bold leading-5 text-[var(--color-muted)]">
              {isEn ? 'Linking a parent account is not limited by the expiry date or child selection below — those apply to relatives’ invitations.' : 'ربط حساب الأم أو الأب مش محدود بتاريخ الانتهاء أو اختيار الأطفال تحت — دول لدعوات الأقارب.'}
            </p>
          )}
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
            <div>
              <label htmlFor="perm-invite-role" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
                {isEn ? 'Family Role' : 'الصفة العائلية'}
              </label>
              <select
                id="perm-invite-role"
                aria-label={isEn ? 'Family role' : 'الصفة العائلية'}
                value={invRoleCat}
                onChange={(e) => setInvRoleCat(e.target.value as SixFamilyRoleId)}
                className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-white px-2 py-1.5 text-xs font-bold"
              >
                {SIX_FAMILY_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {isEn ? r.labelEn : r.labelAr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="perm-invite-expires" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
                {isEn ? 'Expires' : 'تنتهي في'}
              </label>
              <input
                id="perm-invite-expires"
                disabled={invRoleCat === 'father' || invRoleCat === 'mother'}
                type="date"
                aria-label={isEn ? 'Invitation expiry date' : 'تاريخ انتهاء الدعوة'}
                value={invExpires}
                min={localDateISO(new Date())}
                max={(() => { const d = new Date(); d.setFullYear(d.getFullYear() + 1); return localDateISO(d); })()}
                onChange={(e) => setInvExpires(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-white px-2 py-1.5 text-xs font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2">
            <div>
              <label htmlFor="perm-invite-country" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
                {isEn ? 'Code' : 'الكود'}
              </label>
              <select
                id="perm-invite-country"
                aria-label={isEn ? 'Country code' : 'كود الدولة'}
                value={invCountry}
                onChange={(e) => setInvCountry(e.target.value as CountryCode)}
                className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-white px-2 py-1.5 text-xs font-bold"
              >
                {ALL_ARAB_COUNTRY_CODES.map((code) => {
                  const meta = ARAB_COUNTRIES_REGISTRY[code];
                  return (
                    <option key={code} value={code}>
                      {meta.flag} {meta.dialCode} {code}
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="min-[420px]:col-span-2">
              <label htmlFor="perm-invite-phone" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
                {isEn ? 'Phone Number' : 'رقم الجوال'}
              </label>
              <input
                id="perm-invite-phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                aria-label={isEn ? 'Phone number' : 'رقم الجوال'}
                value={invPhone}
                onChange={(e) => setInvPhone(e.target.value)}
                placeholder={getCountryMetadata(invCountry).phoneRule.exampleLocal}
                className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-bold tabular-nums"
              />
              <button type="button" onClick={handlePickPhoneContact} className="mt-1.5 min-h-11 w-full rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-extrabold text-teal-800">
                👥 {isEn ? 'Choose from phone contacts' : 'اختيار من جهات اتصال الهاتف'}
              </button>
              {contactPickerMessage && <p role="status" className="mt-1 text-[12px] font-semibold text-[var(--color-muted)]">{contactPickerMessage}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="perm-invite-email" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
              {isEn ? 'Email Address (required for mother/father)' : 'البريد الإلكتروني (مطلوب لدعوة الأم أو الأب)'}
            </label>
            <input
              id="perm-invite-email"
              type="email"
              dir="ltr"
              value={invEmail}
              onChange={(e) => setInvEmail(e.target.value)}
              placeholder="name@example.com"
              className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-white px-3 py-2 text-xs font-bold"
              autoComplete="email"
            />
          </div>

          <div>
            <fieldset id="perm-invite-kids" tabIndex={-1} disabled={invRoleCat === 'father' || invRoleCat === 'mother'} className="min-w-0 disabled:opacity-50">
            <legend className="text-[11px] font-extrabold text-[var(--color-text)] mb-1">
              👶 {isEn ? 'Assigned Child(ren):' : 'الأطفال المسموح بالوصول إليهم:'}
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {kids.map((k) => (
                <label
                  key={k.id}
                  className="min-h-11 flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--color-border)] bg-white text-xs font-extrabold cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={invKidIds.includes(k.id)}
                    onChange={() => handleToggleInvitedKid(k.id)}
                    className="h-5 w-5 shrink-0 accent-[var(--color-accent)]"
                  />
                  <span>{locText(k.name, language)}</span>
                </label>
              ))}
            </div>
            </fieldset>
          </div>

          {invFeedback && (
            <div
              role={invFeedback.type === 'ok' ? 'status' : 'alert'}
              className={`rounded-xl p-2 text-xs font-extrabold ${
                invFeedback.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-900'
                  : 'bg-red-50 text-red-900'
              }`}
            >
              {invFeedback.text}
            </div>
          )}

          <PrimaryCtaButton type="submit" variant="orange" size="sm" className="w-full aria-disabled:cursor-wait aria-disabled:opacity-60" aria-disabled={inviteBusy || undefined} aria-busy={inviteBusy}>
            {inviteBusy ? (isEn ? 'Creating the invitation…' : 'بنعمل الدعوة…') : `+ ${isEn ? 'Create invitation' : 'إنشاء دعوة مخصصة'}`}
          </PrimaryCtaButton>
        </form>

        <div className="lg:col-span-2 rounded-[20px] border border-teal-200 bg-teal-50/70 p-4 space-y-3 dark:border-teal-900 dark:bg-teal-950/20">
          <h3 id="perm-incoming-invitations-heading" tabIndex={-1} className="text-sm font-extrabold text-[var(--color-text)]">📥 {isEn?'Invitations waiting for your decision':'دعوات واردة تحتاج إلى قرارك'}</h3>
          {incomingInvitationsLoading ? <p role="status" className="text-xs text-[var(--color-muted)]">{isEn?'Checking invitations…':'جارٍ التحقق من الدعوات الواردة…'}</p>
          : incomingInvitationsError && incomingInvitations.length===0 ? <div role="alert" className="flex flex-wrap items-center justify-between gap-2"><p className="min-w-0 flex-1 text-xs leading-5 text-[var(--color-muted)]">{isEn?'We could not check for invitations just now — that does not mean there are none.':'ما قدرناش نتحقق من الدعوات دلوقتي — ده مش معناه إن مفيش دعوات.'}</p><button type="button" onClick={()=>{incomingFocusWantedRef.current=true;setIncomingInvitationsReload((key)=>key+1);}} className="min-h-11 shrink-0 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white">{isEn?'Try again':'حاولوا تاني'}</button></div>
          : <>{incomingInvitationsError && <div role="alert" className="flex flex-wrap items-center justify-between gap-2"><p className="min-w-0 flex-1 text-xs leading-5 text-[var(--color-muted)]">{isEn?'The list may be out of date — we could not refresh it just now.':'القائمة ممكن تكون قديمة — ما قدرناش نحدّثها دلوقتي.'}</p><button type="button" onClick={()=>{incomingFocusWantedRef.current=true;setIncomingInvitationsReload((key)=>key+1);}} className="min-h-11 shrink-0 rounded-xl bg-teal-700 px-4 py-2 text-xs font-extrabold text-white">{isEn?'Try again':'حاولوا تاني'}</button></div>}{incomingInvitations.length===0 ? <p role="status" className="text-xs leading-5 text-[var(--color-muted)]">{isEn?'Nothing waiting for you here — new invitations will appear in this spot.':'مفيش حاجة مستنياكم هنا دلوقتي — أي دعوة جديدة هتظهر في المكان ده.'}</p>
          : incomingInvitations.map(invitation=><div key={invitation.invitationId} className="rounded-xl border border-teal-200 bg-white p-3 space-y-2 dark:border-teal-900 dark:bg-[#101D26]">
            <div className="break-words text-xs font-extrabold text-[var(--color-text)]">{isEn?invitation.inviterName+' invited you to '+invitation.familyName:'دعاك '+invitation.inviterName+' للانضمام إلى '+invitation.familyName}</div>
            <div className="text-[11px] text-[var(--color-muted)]">{isEn?'Role:':'الصفة:'} {invitation.partnerRole==='mother'?(isEn?'Mother':'الأم'):(isEn?'Father':'الأب')} · {isEn?'Expires:':'تنتهي:'} {Number.isNaN(new Date(invitation.expiresAt).getTime()) ? '—' : new Date(invitation.expiresAt).toLocaleDateString(isEn?'en':'ar')}</div>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-disabled={incomingInvitationBusyId!==null || undefined} aria-busy={incomingInvitationBusyId===invitation.invitationId} onClick={()=>void handleRespondToIncomingInvitation(invitation,true)} className="min-h-11 min-w-[132px] flex-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-extrabold text-white aria-disabled:cursor-wait aria-disabled:opacity-50">{isEn?'Accept & join':'قبول والانضمام'}</button>
              <button type="button" aria-disabled={incomingInvitationBusyId!==null || undefined} aria-busy={incomingInvitationBusyId===invitation.invitationId} onClick={()=>void handleRespondToIncomingInvitation(invitation,false)} className="min-h-11 min-w-[132px] flex-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-extrabold text-red-700 aria-disabled:cursor-wait aria-disabled:opacity-50">{isEn?'Decline':'رفض الدعوة'}</button>
            </div>
          </div>)}</>}
        </div>

        {/* Invitations Lifecycle & Active Family Members (2 cols) */}
        <div className="lg:col-span-2 space-y-3.5">
          <div className="rounded-[20px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-2.5 shadow-2xs">
            <h3 id="perm-invitations-heading" tabIndex={-1} className="text-sm sm:text-base font-extrabold text-[var(--color-text)]">
              📨 {isEn ? `Invitations (${invitations.length})` : `الدعوات (${invitations.length})`}
            </h3>
            {invitations.length === 0 ? (
              <div className="text-xs font-bold text-[var(--color-muted)]">
                {isEn ? 'No invitations saved here yet — when you add one, it will show up here.' : 'لسه مفيش دعوات متسجلة هنا — أول ما تضيفوا دعوة، هتظهر هنا وتتابعوا حالتها.'}
              </div>
            ) : (
              <div className="divide-y divide-[var(--color-border)]">
                {invitations.map((inv) => {
                  const assignedNames = kids
                    .filter((k) => inv.assignedKidIds.includes(k.id))
                    .map((k) => locText(k.name, language))
                    .join(isEn ? ', ' : '، ');
                  const isExpired = inv.expiresAt < localDateISO(new Date());
                  const statusBadge =
                    isExpired
                      ? 'bg-slate-100 text-slate-800 border-slate-300'
                      : inv.status === 'accepted'
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                      : inv.status === 'pending'
                      ? 'bg-amber-50 text-amber-900 border-amber-200'
                      : 'bg-red-50 text-red-900 border-red-200';
                  return (
                    <div
                      key={inv.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2.5"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs sm:text-sm font-extrabold text-[var(--color-text)]">
                            {locText(inv.recipientName, language)}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${statusBadge}`}>
                            {isExpired
                              ? isEn
                                ? 'Expired'
                                : 'منتهية'
                              : inv.status === 'pending'
                              ? isEn
                                ? 'Pending'
                                : 'قيد الانتظار'
                              : inv.status === 'accepted'
                              ? isEn
                                ? 'Accepted'
                                : 'مقبولة'
                              : isEn
                              ? 'Revoked'
                              : 'مسحوبة'}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-[var(--color-muted)] tabular-nums">
                          {locText(inv.roleLabel, language)} · 👶 <strong className="text-[var(--color-text)]">{assignedNames || (inv.roleCategory === 'father' || inv.roleCategory === 'mother' ? (isEn ? 'Parent account — not child-limited' : 'حساب ولي أمر — مش محدود بطفل') : '—')}</strong> · ⏳ {isEn ? 'Expires' : 'تنتهي'} {Number.isNaN(new Date(`${inv.expiresAt}T00:00:00`).getTime()) ? inv.expiresAt : new Date(`${inv.expiresAt}T00:00:00`).toLocaleDateString(isEn ? 'en' : 'ar')}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {(inv.status === 'pending' || inv.status === 'accepted') && (
                          confirmRevokeId === inv.id ? (
                            <>
                              <button type="button" aria-label={isEn ? `Yes, revoke invitation for ${locText(inv.recipientName, language)}` : `أيوه، اسحب دعوة ${locText(inv.recipientName, language)}`} onClick={() => { setConfirmRevokeId(null); onUpdateInvitationStatus(inv.id, 'revoked'); window.requestAnimationFrame(() => document.getElementById('perm-invitations-heading')?.focus({ preventScroll: true })); }} className="min-h-11 px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-red-600 text-white">
                                {isEn ? 'Yes, revoke' : 'أيوه، اسحبها'}
                              </button>
                              <button type="button" autoFocus onClick={() => { setConfirmRevokeId(null); window.requestAnimationFrame(() => document.getElementById(`perm-revoke-${inv.id}`)?.focus({ preventScroll: true })); }} className="min-h-11 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border border-[var(--color-border)] bg-white text-[var(--color-text)]">
                                {isEn ? 'Keep it' : 'خلّيها'}
                              </button>
                            </>
                          ) : (
                            <button
                              id={`perm-revoke-${inv.id}`}
                              type="button"
                              onClick={() => setConfirmRevokeId(inv.id)}
                              aria-label={isEn ? `${inv.status === 'pending' ? 'Cancel invitation' : 'Revoke'} for ${locText(inv.recipientName, language)}` : `${inv.status === 'pending' ? 'إلغاء دعوة' : 'سحب صلاحية'} ${locText(inv.recipientName, language)}`}
                              className="min-h-11 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border border-red-200 bg-red-50 text-red-800"
                            >
                              {inv.status === 'pending' ? (isEn ? 'Cancel invitation' : 'إلغاء الدعوة') : (isEn ? 'Revoke' : 'سحب الصلاحية')}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-[20px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-2.5 shadow-2xs">
            <h3 id="perm-members-heading" tabIndex={-1} className="text-sm sm:text-base font-extrabold text-[var(--color-text)]">
              👥 {isEn ? `Linked Family Members (${family.length})` : `أفراد العائلة المرتبطون بالحساب (${family.length})`}
            </h3>

            {family.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--color-border)] p-5 text-center text-xs font-bold text-[var(--color-muted)]">
                {isEn ? 'No family members yet — add the first person whenever you are ready.' : 'لسه مفيش أفراد هنا — ضيفوا أول فرد وقت ما تكونوا جاهزين.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5">
                {family.map((person) => {
                  const p = person.permissions;
                  const activeScopes: string[] = [];
                  if (p?.profile) activeScopes.push(isEn ? 'Profile' : 'الملف');
                  if (p?.routine) activeScopes.push(isEn ? 'Routine' : 'الروتين');
                  if (p?.calendar || person.events) activeScopes.push(isEn ? 'Calendar' : 'المواعيد');
                  if (p?.wishes || person.wishes) activeScopes.push(isEn ? 'Wishes' : 'الأمنيات');
                  if (p?.growth) activeScopes.push(isEn ? 'Growth' : 'النمو');
                  if (p?.health && !disputeFreezeActive) activeScopes.push(isEn ? 'Health 🩺' : 'الصحة 🩺');
                  if (p?.privatePhotos && !disputeFreezeActive) activeScopes.push(isEn ? 'Private photos' : 'الصور الخاصة');
                  if (p?.emergencyAccess) activeScopes.push(isEn ? 'Emergency' : 'الطوارئ');

                  const assignedKidNames = kids
                    .filter((k) => person.assignedKidIds?.includes(k.id))
                    .map((k) => locText(k.name, language));
                  const assignedKidsLabel = assignedKidNames.length
                    ? assignedKidNames.join(isEn ? ', ' : '، ')
                    : person.assignedKidIds?.length
                    ? (isEn ? 'No current child profile' : 'مفيش ملف طفل حالي')
                    : isEn
                    ? 'All Children'
                    : 'كل الأطفال';

                  return (
                    <div
                      key={person.id}
                      className="rounded-xl border border-teal-200/70 bg-teal-50/45 p-3 flex flex-wrap items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-white shadow-2xs flex items-center justify-center text-xl shrink-0">
                          {person.emoji || '👤'}
                        </div>
                        <div className="min-w-0">
                          <div className="break-words font-extrabold text-xs sm:text-sm text-[var(--color-text)]">
                            {locText(person.name, language)}
                          </div>
                          <div className="break-words text-[11px] font-bold text-[var(--color-muted)]">
                            {locText(person.role, language)} · 👶 {assignedKidsLabel}
                          </div>
                          <div className="text-[11px] font-bold text-teal-900 mt-0.5">
                            🔑 {activeScopes.length ? activeScopes.join(' · ') : isEn ? 'No permissions' : 'بدون صلاحيات'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenPermModal(person)}
                          aria-label={isEn ? `Permissions for ${locText(person.name, language)}` : `صلاحيات ${locText(person.name, language)}`}
                          className="min-h-11 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border border-[var(--color-border)] bg-white text-[var(--color-text)]"
                        >
                          ⚙️ {isEn ? 'Permissions' : 'الصلاحيات'}
                        </button>
                        {confirmRemoveId === person.id ? (
                          <>
                            <button type="button" onClick={() => { setConfirmRemoveId(null); onDeletePerson(person.id); window.requestAnimationFrame(() => document.getElementById('perm-members-heading')?.focus({ preventScroll: true })); }} className="min-h-11 px-2.5 py-1 rounded-xl text-[11px] font-extrabold bg-red-600 text-white">
                              {isEn ? 'Yes, remove' : 'أيوه، احذف'}
                            </button>
                            <button type="button" autoFocus onClick={() => { setConfirmRemoveId(null); window.requestAnimationFrame(() => document.getElementById(`perm-remove-${person.id}`)?.focus({ preventScroll: true })); }} className="min-h-11 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border border-[var(--color-border)] bg-white text-[var(--color-text)]">
                              {isEn ? 'Keep' : 'خلّيه'}
                            </button>
                          </>
                        ) : (
                          <button
                            id={`perm-remove-${person.id}`}
                            type="button"
                            onClick={() => setConfirmRemoveId(person.id)}
                            aria-label={isEn ? `Remove ${locText(person.name, language)}` : `حذف ${locText(person.name, language)}`}
                            className="min-h-11 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border border-red-200 bg-white text-red-700"
                          >
                            {isEn ? 'Remove' : 'حذف'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compact Privacy & Parental Safeguard Toggle */}
      <div className="rounded-[20px] border border-rose-200/80 bg-rose-50/60 p-3.5 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
        <label className="min-h-11 flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={disputeFreezeActive}
            onChange={(e) => onToggleDisputeFreeze(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-[var(--color-accent)]"
          />
          <span className="text-xs font-extrabold text-[var(--color-text)]">
            🔒 {isEn
              ? 'Freeze Sensitive Health & Photo Access (Parental Safeguard)'
              : 'تفعيل تجميد الصلاحيات الحساسة (حماية السجلات الصحية والصور الخاصة)'}
          </span>
        </label>

        {disputeFreezeActive && (
          <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-950 text-[11px] font-extrabold" role="status">
            🛡️ {isEn ? 'Safeguard Active' : 'وضع الحماية نشط'}
          </span>
        )}
      </div>
    </div>
  );
};
