import {
  CountryCode,
  DEFAULT_SEED,
  ParentThemeRole,
  getDefaultCityForCountry,
  resolveCountryCode,
} from '../domain/familySpaceCore';
import { AvatarAccessoryTheme } from '../domain/assetManifest3D';
import {
  Child,
  SHARED_FAMILY_ID,
  isLiveAuthSession,
  isValidPastTimestamp,
  isValidUuid,
  resolveVerifiedFamilyContext,
  restoreAuthenticatedAccountFromSupabase,
  supabaseClient,
  withSupabaseTimeout,
} from './supabaseService';
import { stripSecretsForLocalPersistence } from './familyStorageService';

/**
 * Full lifecycle steps for the progressive 5-step Nekbaar onboarding state machine.
 */
export type OnboardingStep =
  | 'CHECKING'
  | 'WELCOME_PROFILE'
  | 'LOCATION'
  | 'CREDENTIALS'
  | 'VERIFY_METHOD'
  | 'CHILDREN'
  | 'CO_PARENT'
  | 'DASHBOARD';

export type VerificationChannel = 'sms' | 'email';

export interface OnboardingChildDraftItem {
  id: number;
  remoteId?: string | number;
  name: string;
  gender: 'boy' | 'girl';
  ageStagePreset: 'infant_6m' | 'nursery_4y' | 'school_8y' | 'custom';
  birth: string;
  interests: string;
  avatarTheme: AvatarAccessoryTheme;
}

export interface UserSessionProfile {
  userId?: string;
  familyId: string | number;
  verifiedFamilyId?: string | null;
  isDbVerified?: boolean;
  fullName?: string;
  parentName?: string;
  role?: ParentThemeRole;
  parentRole?: ParentThemeRole;
  sessionToken?: string;
  authenticatedAt?: string;
  onboardingCompleted?: boolean;
  isOtpVerified?: boolean;
  email: string;
  phone: string;
  city: string;
  country: CountryCode;
  childrenCount: number;
  isCoParentLinked: boolean;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  authProvider?: 'email' | 'google' | 'apple' | 'facebook' | 'outlook';
  verificationChannel?: VerificationChannel;
  coParentName?: string;
  coParentEmail?: string;
  coParentPhone?: string;
  syncedToDb?: boolean;
  updatedAt?: string;
}

/**
 * Cached profile data never proves family ownership. Require a verified UUID.
 */
export function hasVerifiedFamilyAccess(
  profile: Pick<UserSessionProfile, 'verifiedFamilyId'> | null | undefined
): boolean {
  return Boolean(profile && isValidUuid(profile.verifiedFamilyId));
}


/** مسودة التسجيل فيها بيانات أطفال وتواصل الشريك: عمرها محدود، مش للأبد على جهاز مشترك. */
export const ONBOARDING_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** البروفايل المحفوظ للعرض (اسم/بريد/جوال/شريك) عمره محدود برضه؛ جلسة حية بتجدده عند الاستعادة. */
export const SAVED_PROFILE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_ONBOARDING_CHILDREN = 12;

function capText(value: unknown, maxLength: number): string {
  // أحرف تحكم/اتجاهية في اسم أو بريد محفوظ = انتحال بصري عند العرض.
  return typeof value === 'string'
    ? value
        .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLength)
        .trim()
    : '';
}

/**
 * حقل نصي حر (اسم/بريد/اهتمامات) ممكن يتلزق فيه توكن/بطاقة بالغلط:
 * قيمة سرية عالية الثقة ما تتحفظش ولا ترجع من التخزين. البريد
 * والتليفون المشروعين بيعدّوا زي ما هما.
 */
function capCleanText(value: unknown, maxLength: number): string {
  return stripSecretsForLocalPersistence(capText(value, maxLength));
}

function isPlausibleChildBirth(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = new Date(`${value}T12:00:00Z`).getTime();
  if (!Number.isFinite(time)) return false;
  // 2022-02-31 بيتدحرج لمارس في Date — تاريخ ميلاد لازم يكون حقيقي.
  if (new Date(time).toISOString().slice(0, 10) !== value) return false;
  const now = Date.now();
  // تاريخ حقيقي، مش مستقبلي، وفي نطاق عمر طفل/مراهق معقول.
  return time <= now && time >= now - 25 * 365.25 * 24 * 60 * 60 * 1000;
}

export interface OnboardingDraftData {
  currentStep: OnboardingStep;
  stepNumber: 1 | 2 | 3 | 4 | 5;
  authMode: 'signup' | 'signin';
  parentRole: ParentThemeRole;
  parentName: string;
  email: string;
  phone: string;
  familyId: number;
  selectedCountry: CountryCode;
  selectedCity: string;
  verificationChannel: VerificationChannel;
  otpCode: string;
  isOtpVerified: boolean;
  childrenList: OnboardingChildDraftItem[];
  coParentName: string;
  coParentEmail: string;
  coParentPhone: string;
  isCoParentLinked: boolean;
  updatedAt: string;
}

export const INITIAL_CANONICAL_ONBOARDING_CHILDREN: OnboardingChildDraftItem[] = [
  {
    id: 1,
    name: DEFAULT_SEED.kids[0]?.name || 'حمزة',
    gender: 'boy',
    ageStagePreset: 'infant_6m',
    birth: DEFAULT_SEED.kids[0]?.birth || '2026-04-20',
    interests:
      DEFAULT_SEED.kids[0]?.interests ||
      'وقت البطن الحسي، تتبع الخشخيشة الخشبية، والمناغاة التفاعلية',
    avatarTheme: 'astronaut',
  },
  {
    id: 2,
    name: DEFAULT_SEED.kids[1]?.name || 'ليلى',
    gender: 'girl',
    ageStagePreset: 'nursery_4y',
    birth: DEFAULT_SEED.kids[1]?.birth || '2022-05-14',
    interests:
      DEFAULT_SEED.kids[1]?.interests ||
      'التلوين المائي والصلصال، أناشيد الحضانة، وتسمية المشاعر',
    avatarTheme: 'artist',
  },
  {
    id: 3,
    name: DEFAULT_SEED.kids[2]?.name || 'يوسف',
    gender: 'boy',
    ageStagePreset: 'school_8y',
    birth: DEFAULT_SEED.kids[2]?.birth || '2018-09-10',
    interests:
      DEFAULT_SEED.kids[2]?.interests ||
      'السباحة وكرة القدم، تجارب العلوم المدرسية، وألغاز الذكاء',
    avatarTheme: 'astronaut',
  },
];

export class OnboardingFlowController {
  public static readonly STORAGE_KEY = 'nekbaar_user_persistence_v2';
  public static readonly DRAFT_KEY = 'nekbaar_onboarding_draft_v2';

  /**
   * Defensively normalizes any children draft array from localStorage or state
   * so no missing/undefined property can ever trigger an Error Boundary crash on Step 4.
   */
  public static sanitizeChildrenList(
    rawList: unknown,
    allowEmpty: boolean = false
  ): OnboardingChildDraftItem[] {
    if (!Array.isArray(rawList)) {
      return allowEmpty ? [] : INITIAL_CANONICAL_ONBOARDING_CHILDREN;
    }
    if (rawList.length === 0) {
      return allowEmpty ? [] : INITIAL_CANONICAL_ONBOARDING_CHILDREN;
    }

    const seenChildIds = new Set<number>();
    const sanitized = rawList
      .slice(0, MAX_ONBOARDING_CHILDREN)
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx): OnboardingChildDraftItem => {
        const rawName = capCleanText(item.name, 80) || `طفل ${idx + 1}`;
        const canonicalMatch = INITIAL_CANONICAL_ONBOARDING_CHILDREN.find(
          (c) => c.name === rawName
        );
        const rawGender: 'boy' | 'girl' =
          item.gender === 'girl' || item.gender === 'female' ? 'girl' : 'boy';
        const rawBirth =
          typeof item.birth === 'string' && isPlausibleChildBirth(item.birth.trim())
            ? item.birth.trim()
            : canonicalMatch?.birth || '2022-05-14';
        const rawPreset: OnboardingChildDraftItem['ageStagePreset'] =
          item.ageStagePreset === 'infant_6m' ||
          item.ageStagePreset === 'nursery_4y' ||
          item.ageStagePreset === 'school_8y' ||
          item.ageStagePreset === 'custom'
            ? item.ageStagePreset
            : canonicalMatch?.ageStagePreset || 'custom';
        const rawTheme: AvatarAccessoryTheme =
          item.avatarTheme === 'astronaut' ||
          item.avatarTheme === 'artist' ||
          item.avatarTheme === 'scientist' ||
          item.avatarTheme === 'athlete' ||
          item.avatarTheme === 'reader' ||
          item.avatarTheme === 'nature'
            ? item.avatarTheme
            : canonicalMatch?.avatarTheme || (rawGender === 'girl' ? 'artist' : 'astronaut');

        // معرف محلي واقعي ووحيد: تكرار/رقم خيالي من تخزين ملعوب فيه
        // ما يلخبطش مطابقة طفل بطفل تاني في المسودة.
        let childId =
          typeof item.id === 'number' &&
          Number.isSafeInteger(item.id) &&
          item.id > 0 &&
          item.id <= 1_000_000
            ? item.id
            : idx + 1;
        while (seenChildIds.has(childId)) childId += 1;
        seenChildIds.add(childId);
        return {
          id: childId,
          remoteId:
            typeof item.remoteId === 'string'
              ? capCleanText(item.remoteId, 128) || undefined
              : typeof item.remoteId === 'number' &&
                  Number.isSafeInteger(item.remoteId) &&
                  item.remoteId > 0
                ? item.remoteId
                : undefined,
          name: rawName,
          gender: rawGender,
          ageStagePreset: rawPreset,
          birth: rawBirth,
          interests:
            capCleanText(item.interests, 500) ||
            canonicalMatch?.interests ||
            (rawGender === 'girl' ? 'الرسم والقصص' : 'السباحة والتركيب'),
          avatarTheme: rawTheme,
        };
      });

    if (sanitized.length > 0) return sanitized;
    return allowEmpty ? [] : INITIAL_CANONICAL_ONBOARDING_CHILDREN;
  }

  /**
   * Maps an OnboardingStep to its sequential 1..5 wizard step number.
   */
  public static stepToNumber(step: OnboardingStep): 1 | 2 | 3 | 4 | 5 {
    switch (step) {
      case 'LOCATION':
        return 1;
      case 'CREDENTIALS':
        return 2;
      case 'VERIFY_METHOD':
        return 3;
      case 'CHILDREN':
        return 4;
      case 'CO_PARENT':
      case 'DASHBOARD':
        return 5;
      default:
        return 1;
    }
  }

  /**
   * Maps a 1..5 wizard step number to its canonical OnboardingStep identifier.
   */
  public static numberToStep(stepNum: 1 | 2 | 3 | 4 | 5): OnboardingStep {
    switch (stepNum) {
      case 1:
        return 'LOCATION';
      case 2:
        return 'CREDENTIALS';
      case 3:
        return 'VERIFY_METHOD';
      case 4:
        return 'CHILDREN';
      case 5:
        return 'CO_PARENT';
    }
  }

  /**
   * Step 0: Smart Startup & Mandatory Auth Gateway Detection
   * Checks if a valid active session (`auth.uid` or local persistence) exists.
   * - If an active Supabase session exists: restores exact DB user profile, family, and children,
   *   and derives `emailVerified`/`phoneVerified` strictly from Supabase Auth confirmation timestamps.
   * - If not found: returns `{ step: 'WELCOME_PROFILE', draft }` so unauthenticated visitors see the Auth Gateway first.
   */
  public static async detectInitialState(): Promise<{
    step: OnboardingStep;
    profile?: UserSessionProfile;
    restoredChildren?: Child[];
    draft?: OnboardingDraftData;
  }> {
    try {
      // 1. Check live Supabase Auth session and verified DB family ownership first
      if (supabaseClient) {
        try {
          const { data: sessionRes } = await withSupabaseTimeout(
            supabaseClient.auth.getSession(),
            2500
          );
          const sessionUser = sessionRes?.session?.user;
          // جلسة منتهية/ناقصة الانتهاء ما تفتحش لوحة الأسرة ولا
          // تتكتب كبروفايل محفوظ كأنها دخول حي.
          if (sessionUser && isLiveAuthSession(sessionRes?.session)) {
            const restored = await restoreAuthenticatedAccountFromSupabase(supabaseClient);
            const verifiedCtx = restored.authenticated
              ? {
                  authenticated: restored.authenticated,
                  verifiedFamilyId: restored.verifiedFamilyId,
                  emailVerified: restored.emailVerified,
                  phoneVerified: restored.phoneVerified,
                }
              : await resolveVerifiedFamilyContext(supabaseClient);

            const verifiedFamilyUuid =
              verifiedCtx.authenticated && isValidUuid(verifiedCtx.verifiedFamilyId)
                ? verifiedCtx.verifiedFamilyId
                : null;
            const meta = (sessionUser.user_metadata || {}) as Record<string, unknown>;
            const rawRole =
              restored.userProfile?.role ||
              (typeof meta.role === 'string' ? meta.role.toLowerCase() : '');
            // الدور من بيانات الحساب بس — ما نستنتجوش من نص الإيميل.
            const isDad = rawRole === 'father' || rawRole === 'dad';

            const restoredCountry: CountryCode = resolveCountryCode(
              restored.family?.country ?? meta.country,
              'EG'
            );
            const restoredCity: string =
              capCleanText(restored.family?.city, 120) ||
              capCleanText(meta.city, 120) ||
              getDefaultCityForCountry(restoredCountry);

            // Never trust user_metadata.family_id as verified family ownership,
            // and never mark emailVerified/phoneVerified true unless confirmed by Supabase Auth!
            const resolvedProfile: UserSessionProfile = {
              userId: sessionUser.id,
              familyId: verifiedFamilyUuid || String(SHARED_FAMILY_ID),
              verifiedFamilyId: verifiedFamilyUuid,
              isDbVerified: Boolean(verifiedFamilyUuid && restored.restored),
              syncedToDb: Boolean(verifiedFamilyUuid && restored.restored),
              fullName:
                capCleanText(restored.userProfile?.full_name, 120) ||
                capCleanText(meta.full_name, 120),
              role: isDad ? 'dad' : 'mom',
              // من غير بيانات وهمية: غياب الإيميل/الجوال يفضل فاضي،
              // مش رقم/عنوان نموذجي يتحفظ كأنه بيانات حقيقية.
              email: capCleanText(restored.userProfile?.email || sessionUser.email, 254),
              phone: capCleanText(restored.userProfile?.phone || meta.phone || sessionUser.phone, 32),
              city: restoredCity,
              country: restoredCountry,
              childrenCount:
                restored.restored && restored.children.length > 0
                  ? restored.children.length
                  : 0,
              isCoParentLinked: false,
              isOtpVerified: verifiedCtx.emailVerified || verifiedCtx.phoneVerified,
              emailVerified: verifiedCtx.emailVerified,
              phoneVerified: verifiedCtx.phoneVerified,
              onboardingCompleted: Boolean(verifiedFamilyUuid && restored.restored),
              updatedAt: new Date().toISOString(),
            };
            this.persistUserSession(resolvedProfile, false);
            return {
              step: 'DASHBOARD',
              profile: resolvedProfile,
              restoredChildren: restored.restored ? restored.children : undefined,
            };
          }
        } catch {
          // Proceed gracefully to local UI state check if offline
        }
      }

      // A cached profile is not an authenticated session. Only a live Supabase
      // session with a verified family UUID may unlock a family workspace.

      const draft = this.loadDraft();
      return { step: 'WELCOME_PROFILE', draft: draft || undefined };
    } catch (error) {
      console.error('Error detecting initial state.');
      return { step: 'WELCOME_PROFILE' };
    }
  }

  /**
   * قائمة سماح صريحة لما يتحفظ على الجهاز: أي حقل إضافي وصل في profile
   * (sessionToken أو غيره) ما يتكتبش في localStorage أبدًا. التوكنات
   * مسؤولية Supabase Auth لوحده.
   */
  private static toPersistedProfile(profile: UserSessionProfile): UserSessionProfile {
    const verifiedFamilyId = isValidUuid(profile.verifiedFamilyId)
      ? (profile.verifiedFamilyId as string)
      : null;
    const rawRole = profile.role || profile.parentRole;
    const role: ParentThemeRole =
      rawRole === 'dad' || rawRole === 'mom' || rawRole === 'high-contrast' ? rawRole : 'mom';
    const fullName = capCleanText(profile.fullName || profile.parentName, 120);
    return {
      userId: capCleanText(profile.userId, 128) || undefined,
      familyId: capCleanText(String(profile.familyId ?? ''), 128) || String(SHARED_FAMILY_ID),
      verifiedFamilyId,
      // ادعاءات التحقق/المزامنة من غير أسرة موثقة ما تتحفظش كحقائق.
      isDbVerified: Boolean(verifiedFamilyId && profile.isDbVerified),
      fullName,
      parentName: fullName,
      role,
      parentRole: role,
      // طابع دخول حقيقي بس؛ نص ملعوب فيه ما يتحفظش كأنه وقت دخول.
      authenticatedAt: isValidPastTimestamp(profile.authenticatedAt)
        ? capText(profile.authenticatedAt, 64)
        : undefined,
      onboardingCompleted: Boolean(profile.onboardingCompleted),
      isOtpVerified: Boolean(profile.isOtpVerified),
      email: capCleanText(profile.email, 254),
      phone: capCleanText(profile.phone, 32),
      city: capCleanText(profile.city, 120),
      country: resolveCountryCode(profile.country, 'EG'),
      childrenCount:
        typeof profile.childrenCount === 'number' && Number.isFinite(profile.childrenCount)
          ? Math.max(0, Math.min(24, Math.trunc(profile.childrenCount)))
          : 0,
      isCoParentLinked: Boolean(profile.isCoParentLinked),
      emailVerified: Boolean(profile.emailVerified),
      phoneVerified: Boolean(profile.phoneVerified),
      authProvider: (['email', 'google', 'apple', 'facebook', 'outlook'] as const).includes(
        profile.authProvider as 'email'
      )
        ? profile.authProvider
        : undefined,
      verificationChannel: profile.verificationChannel === 'email' ? 'email' : profile.verificationChannel === 'sms' ? 'sms' : undefined,
      coParentName: capCleanText(profile.coParentName, 120) || undefined,
      coParentEmail: capCleanText(profile.coParentEmail, 254) || undefined,
      coParentPhone: capCleanText(profile.coParentPhone, 32) || undefined,
      syncedToDb: Boolean(verifiedFamilyId && profile.syncedToDb),
      updatedAt: new Date().toISOString(),
    };
  }

  /**
   * Synchronous helper for reading the persisted user session profile if available.
   * Cached profile is display data only — never proof of authentication.
   */
  public static getSavedProfile(): UserSessionProfile | null {
    try {
      const raw = window.localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return null;
      // مرحلة ١٩: بروفايل أضخم من حد الكتابة بمراحل ملعوب فيه/قديم،
      // ولو فضل مكانه عمره ما هيوصل لفحص TTL — يتشال، مش يفضل للأبد.
      if (raw.length > 64_000) {
        window.localStorage.removeItem(this.STORAGE_KEY);
        return null;
      }
      const parsed = JSON.parse(raw) as UserSessionProfile;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      // بروفايل قديم/منتهي على جهاز مشترك ما يفضلش للأبد: لو فيه
      // updatedAt صالح وعدّى ٣٠ يوم (أو مستقبلي ملعوب فيه) يتشال.
      // غياب updatedAt (نسخة قديمة قبل القائمة البيضاء) بيعدي مرة
      // واحدة وبيتكتب من جديد بتاريخ النهاردة تحت، فالعمر يبدأ منه.
      const updatedMs = typeof parsed.updatedAt === 'string'
        ? new Date(parsed.updatedAt).getTime()
        : NaN;
      // updatedAt موجود بس تالف = عمر مجهول ما يفلتش من TTL للأبد؛
      // الغياب الكامل بس (نسخة قديمة) بيعدي مرة ويتختم تحت بتاريخ اليوم.
      if (
        (parsed.updatedAt !== undefined && !Number.isFinite(updatedMs)) ||
        (Number.isFinite(updatedMs) &&
          (updatedMs > Date.now() + 5 * 60 * 1000 ||
            Date.now() - updatedMs > SAVED_PROFILE_TTL_MS))
      ) {
        window.localStorage.removeItem(this.STORAGE_KEY);
        return null;
      }
      const clean = this.toPersistedProfile(parsed);
      if (!clean.userId || !clean.fullName) return null;
      // نسخة قديمة فيها sessionToken/حقول زايدة: نعيد كتابتها نظيفة فورًا.
      if (JSON.stringify(parsed) !== JSON.stringify({ ...clean, updatedAt: parsed.updatedAt })) {
        try {
          window.localStorage.setItem(
            this.STORAGE_KEY,
            JSON.stringify({ ...clean, updatedAt: capText(parsed.updatedAt, 64) || clean.updatedAt })
          );
        } catch {
          // القراءة النظيفة أهم من إعادة الكتابة
        }
      }
      return clean;
    } catch {
      return null;
    }
  }

  /**
   * Loads the cached onboarding draft so a refresh restores the step.
   * Draft expires after ONBOARDING_DRAFT_TTL_MS and is then removed;
   * OTP code and OTP-verified flag are never restored from storage.
   */
  public static loadDraft(): OnboardingDraftData | null {
    try {
      const raw = window.localStorage.getItem(this.DRAFT_KEY);
      if (!raw) return null;
      if (raw.length > 256_000) {
        window.localStorage.removeItem(this.DRAFT_KEY);
        return null;
      }
      const parsed = JSON.parse(raw) as Partial<OnboardingDraftData>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

      const updatedMs = typeof parsed.updatedAt === 'string' ? new Date(parsed.updatedAt).getTime() : NaN;
      if (
        !Number.isFinite(updatedMs) ||
        updatedMs > Date.now() + 5 * 60 * 1000 ||
        Date.now() - updatedMs > ONBOARDING_DRAFT_TTL_MS
      ) {
        window.localStorage.removeItem(this.DRAFT_KEY);
        return null;
      }

      const stepNumber: 1 | 2 | 3 | 4 | 5 =
        parsed.stepNumber === 1 ||
        parsed.stepNumber === 2 ||
        parsed.stepNumber === 3 ||
        parsed.stepNumber === 4 ||
        parsed.stepNumber === 5
          ? parsed.stepNumber
          : this.stepToNumber(parsed.currentStep || 'LOCATION');
      const selectedCountry = resolveCountryCode(parsed.selectedCountry, 'EG');

      return {
        currentStep: this.numberToStep(stepNumber),
        stepNumber,
        authMode: parsed.authMode === 'signin' ? 'signin' : 'signup',
        parentRole: parsed.parentRole === 'dad' ? 'dad' : 'mom',
        // فاضي يفضل فاضي — ما نملّاش بيانات نموذجية كأنها بيانات المستخدم.
        parentName: capCleanText(parsed.parentName, 120),
        email: capCleanText(parsed.email, 254),
        phone: capCleanText(parsed.phone, 32),
        // نفس حد الكتابة: رقم خيالي من مسودة ملعوب فيها ما يرجعش
        // كمعرف أسرة (مرحلة ١٨).
        familyId:
          typeof parsed.familyId === 'number' &&
          Number.isSafeInteger(parsed.familyId) &&
          parsed.familyId > 0
            ? parsed.familyId
            : SHARED_FAMILY_ID,
        selectedCountry,
        selectedCity: capCleanText(parsed.selectedCity, 120) || getDefaultCityForCountry(selectedCountry),
        verificationChannel: parsed.verificationChannel === 'email' ? 'email' : 'sms',
        // OTP لا يُحفظ ولا يُستعاد من localStorage أبدًا — أي قيمة قديمة تُهمل،
        // وعلم «تم التحقق» المحلي مش إثبات تحقق.
        otpCode: '',
        isOtpVerified: false,
        childrenList: this.sanitizeChildrenList(parsed.childrenList, true),
        coParentName: capCleanText(parsed.coParentName, 120),
        coParentEmail: capCleanText(parsed.coParentEmail, 254),
        coParentPhone: capCleanText(parsed.coParentPhone, 32),
        isCoParentLinked: Boolean(parsed.isCoParentLinked),
        updatedAt: parsed.updatedAt as string,
      };
    } catch {
      return null;
    }
  }

  /**
   * Saves the onboarding draft (7-day TTL on load). OTP code/flag never written.
   */
  public static saveDraft(
    step: OnboardingStep,
    data: Partial<OnboardingDraftData>
  ): void {
    try {
      const existingDraft = this.loadDraft();
      // قيم من مستدعي JS خام ما تتكتبش كما هي في المسودة: نفس
      // قوائم السماح بتاعة القراءة، عند الكتابة كمان.
      const stepNumber: 1 | 2 | 3 | 4 | 5 =
        data.stepNumber === 1 || data.stepNumber === 2 || data.stepNumber === 3 ||
        data.stepNumber === 4 || data.stepNumber === 5
          ? data.stepNumber
          : this.stepToNumber(step);
      const resolvedCountry = resolveCountryCode(
        data.selectedCountry ?? existingDraft?.selectedCountry,
        'EG'
      );
      const updated: OnboardingDraftData = {
        currentStep: this.numberToStep(stepNumber),
        stepNumber,
        authMode: (data.authMode ?? existingDraft?.authMode) === 'signin' ? 'signin' : 'signup',
        parentRole: (data.parentRole ?? existingDraft?.parentRole) === 'dad' ? 'dad' : 'mom',
        parentName: capCleanText(data.parentName ?? existingDraft?.parentName, 120),
        email: capCleanText(data.email ?? existingDraft?.email, 254),
        phone: capCleanText(data.phone ?? existingDraft?.phone, 32),
        familyId:
          typeof (data.familyId ?? existingDraft?.familyId) === 'number' &&
          Number.isSafeInteger(data.familyId ?? existingDraft?.familyId) &&
          (data.familyId ?? existingDraft?.familyId) as number > 0
            ? (data.familyId ?? existingDraft?.familyId) as number
            : SHARED_FAMILY_ID,
        selectedCountry: resolvedCountry,
        selectedCity:
          capCleanText(data.selectedCity ?? existingDraft?.selectedCity, 120) ||
          getDefaultCityForCountry(resolvedCountry),
        verificationChannel:
          (data.verificationChannel ?? existingDraft?.verificationChannel) === 'email'
            ? 'email'
            : 'sms',
        otpCode: '',
        isOtpVerified: false,
        childrenList: this.sanitizeChildrenList(
          data.childrenList ?? existingDraft?.childrenList ?? [],
          true
        ),
        coParentName: capCleanText(data.coParentName ?? existingDraft?.coParentName, 120),
        coParentEmail: capCleanText(data.coParentEmail ?? existingDraft?.coParentEmail, 254),
        coParentPhone: capCleanText(data.coParentPhone ?? existingDraft?.coParentPhone, 32),
        isCoParentLinked: Boolean(
          data.isCoParentLinked ?? existingDraft?.isCoParentLinked ?? false
        ),
        updatedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(this.DRAFT_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error('Failed to save onboarding draft.');
    }
  }

  /**
   * Persists display/session profile data (allowlisted fields only).
   */
  public static persistUserSession(
    profile: UserSessionProfile,
    clearDraftAfterComplete: boolean = false
  ): void {
    try {
      const payload = this.toPersistedProfile({
        ...profile,
        userId:
          capCleanText(profile.userId, 128) ||
          `usr_${capCleanText(String(profile.familyId ?? ''), 64) || SHARED_FAMILY_ID}_${Date.now()}`,      });
      window.localStorage.setItem(this.STORAGE_KEY, JSON.stringify(payload));
      if (clearDraftAfterComplete) {
        window.localStorage.removeItem(this.DRAFT_KEY);
      }
    } catch (e) {
      console.error('Failed to persist user session.');
    }
  }

  /**
   * Alias for persistUserSession used by OnboardingFlowModal upon finalizing onboarding.
   */
  public static saveAuthenticatedSession(
    profile: UserSessionProfile,
    clearDraftAfterComplete: boolean = true
  ): void {
    this.persistUserSession(profile, clearDraftAfterComplete);
  }

  /**
   * Clears both the permanent user session and any temporary onboarding draft (Sign Out / Reset).
   */
  public static clearSession(): void {
    try {
      window.localStorage.removeItem(this.STORAGE_KEY);
      window.localStorage.removeItem(this.DRAFT_KEY);
      window.localStorage.removeItem('nekbaar_temp_user');
      if (supabaseClient) {
        void supabaseClient.auth.signOut().catch(() => null);
      }
    } catch (e) {
      console.error('Failed to clear session.');
    }
  }

  /**
   * Subscribes to real-time Supabase Auth state transitions (`SIGNED_IN`, `TOKEN_REFRESHED`, `SIGNED_OUT`)
   * so the frontend session state stays synchronized with genuine Supabase Auth state.
   */
  public static subscribeToAuthSessionChanges(
    onSessionChange: (payload: {
      event: string;
      authenticated: boolean;
      userId: string | null;
      emailVerified: boolean;
      phoneVerified: boolean;
    }) => void
  ): () => void {
    if (!supabaseClient?.auth?.onAuthStateChange) {
      return () => {};
    }
    const { data } = supabaseClient.auth.onAuthStateChange((event, session) => {
      const user = session?.user;
      // SIGNED_OUT أو جلسة منتهية واصلة مع الحدث مش «مسجل دخول».
      const validUser = isLiveAuthSession(session, event);
      const emailConfirmed = Boolean(
        validUser && isValidPastTimestamp(user?.email_confirmed_at)
      );
      const phoneConfirmed = Boolean(
        validUser && isValidPastTimestamp(user?.phone_confirmed_at)
      );
      onSessionChange({
        event,
        authenticated: validUser,
        userId: validUser && user ? user.id : null,
        emailVerified: emailConfirmed,
        phoneVerified: phoneConfirmed,
      });
    });
    return () => {
      data?.subscription?.unsubscribe();
    };
  }
}

