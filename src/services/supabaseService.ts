import { SupabaseClient } from '@supabase/supabase-js';
import supabase, { SUPABASE_ANON_KEY, SUPABASE_URL } from '../supabase.js';
import {
  ChildProfile,
  ChildProfileDetails,
  CommercialCatalogItem,
  CountryCode,
  CurrencyCode,
  DEFAULT_SEED,
  FamilyMember,
  FamilySpaceState,
  ParentAccountProfile,
  calculateChildAge,
  getCountryDialCode,
  getCountryTimezone,
  getDefaultCityForCountry,
  getSuggestedCurrencyForCountry,
  isSupportedCountryCode,
  isSupportedCurrencyCode,
  isValidChildColorTheme,
  normalizeAppData,
  resolveCountryCode,
  resolveCurrencyCode,
} from '../domain/familySpaceCore';
import {
  evaluateAuthSessionResponse,
  mapChildProfileToContractRow,
} from '../domain/supabaseDatabaseContract';
import { stripSecretsForLocalPersistence } from './familyStorageService';
import { safeHttpsUrl } from './safeHttpsUrl';

export const SUPABASE_PROJECT_URL = SUPABASE_URL;
export { SUPABASE_ANON_KEY };
export const supabaseClient: SupabaseClient | null = supabase;

/**
 * Shared local UI fallback family ID for the in-memory Demo Seed only (Ahmed & Mariam).
 * NEVER sent as a UUID or real family_id in Supabase write/query operations.
 */
export const SHARED_FAMILY_ID = 1;
export const SUPABASE_QUERY_TIMEOUT_MS = 6500;

const UUID_V4_OR_GENERIC_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Validates whether a candidate value is a canonical UUID string.
 * Rejects numbers (like SHARED_FAMILY_ID = 1), numeric strings ("1"), and empty values.
 */
export function isValidUuid(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed === String(SHARED_FAMILY_ID)) return false;
  return UUID_V4_OR_GENERIC_REGEX.test(trimmed);
}

/** نص راجع من قاعدة/مدخل: حد طول، لا أحرف تحكم/اتجاهية، ولا قيمة سرية عالية الثقة. */
export function cleanServiceText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  const capped = value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
    .slice(0, maxLength)
    .trim();
  return stripSecretsForLocalPersistence(capped);
}

/** تاريخ ميلاد طفل حقيقي: صيغة دقيقة، مش مستقبلي، وعمر معقول (لحد ٢٥ سنة). */
export function isPlausibleChildBirthDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return false;
  const clean = value.trim();
  const time = new Date(`${clean}T12:00:00Z`).getTime();
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== clean) return false;
  const now = Date.now();
  return time <= now && time >= now - 25 * 365.25 * 24 * 60 * 60 * 1000;
}

/** قياس نمو واقعي؛ صفر/سالب/NaN/أرقام خيالية ترجع null مش تتعرض كحقيقة. */
export function plausibleGrowthValue(
  value: unknown,
  min: number,
  max: number
): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
    ? value
    : null;
}

/** تفاصيل ملف طفل JSON حر: أسرار تتشال وحجم محدود، وإلا كائن فاضي. */
export function sanitizeProfileDetails(value: unknown): ChildProfileDetails {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const clean = stripSecretsForLocalPersistence(value as Record<string, unknown>);
  try {
    return JSON.stringify(clean).length <= 32_000
      ? (clean as ChildProfileDetails)
      : {};
  } catch {
    return {};
  }
}

/** طابع تأكيد/انتهاء صالح فعلًا، مش أي نص غير فاضي أو تاريخ مستقبلي ملعوب فيه. */
export function isValidPastTimestamp(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const clean = value.trim();
  // Supabase بيرجع ISO؛ «123» أو «Jan 1 2026» أو سنة قديمة جدًا مش
  // طابع تأكيد قناة حقيقي حتى لو Date عرف يفسرهم.
  const match = clean.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})?)?$/
  );
  if (!match) return false;
  const [, year, month, day, hour, minute, second] = match;
  const dateOnly = `${year}-${month}-${day}`;
  const dateCheck = new Date(`${dateOnly}T12:00:00Z`);
  if (
    !Number.isFinite(dateCheck.getTime()) ||
    dateCheck.toISOString().slice(0, 10) !== dateOnly ||
    (hour !== undefined && Number(hour) > 23) ||
    (minute !== undefined && Number(minute) > 59) ||
    (second !== undefined && Number(second) > 59)
  ) return false;
  const time = new Date(clean).getTime();
  return (
    Number.isFinite(time) &&
    time >= Date.UTC(2000, 0, 1) &&
    time <= Date.now() + 5 * 60 * 1000
  );
}

/**
 * جلسة حية فعلًا: حدث خروج أو انتهاء غائب/منتهي مش جلسة، حتى لو
 * كائن session القديم لسه واصل في الحدث. جلسات Supabase الحقيقية
 * دايمًا فيها expires_at بالثواني ومستخدم UUID.
 */
export function isLiveAuthSession(session: unknown, event?: unknown): boolean {
  if (event === 'SIGNED_OUT' || !session || typeof session !== 'object') return false;
  const candidate = session as {
    access_token?: unknown;
    expires_at?: unknown;
    user?: { id?: unknown };
  };
  const nowSec = Date.now() / 1000;
  return (
    // مرحلة ١٩: جلسة Supabase الحقيقية دايمًا فيها access_token؛
    // كائن uuid+انتهاء بس من تخزين ملعوب فيه مش جلسة حية.
    typeof candidate.access_token === 'string' &&
    candidate.access_token.trim().length >= 8 &&
    !/\s/.test(candidate.access_token.trim()) &&
    isValidUuid(candidate.user?.id) &&
    typeof candidate.expires_at === 'number' &&
    Number.isFinite(candidate.expires_at) &&
    candidate.expires_at > nowSec &&
    // انتهاء واقعي بالثواني: توكن وصول Supabase ساعات، فحد ٣٠ يوم
    // سخي — قيمة بالملي ثانية أو سنة ٩٩٩٩ جلسة ملعوب فيها مش حية.
    candidate.expires_at <= nowSec + 30 * 24 * 60 * 60
  );
}

function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim() || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value.trim() });
    return true;
  } catch {
    return false;
  }
}

const CHILD_AVATAR_THEMES = new Set([
  'astronaut', 'artist', 'scientist', 'athlete', 'reader', 'nature',
]);

/**
 * Database Table Names Bound to Nekbaar (نكبر)
 */
export const SUPABASE_TABLES = {
  USERS: 'users',
  FAMILIES: 'families',
  CHILDREN: 'children',
  EXTENDED_FAMILY: 'extended_family',
  CATALOG_ITEMS: 'catalog_items',
  CO_PARENT_PAIRINGS: 'co_parent_pairings',
  FAMILY_SHARED_STATE: 'family_shared_state',
  PARENT_PRIVATE_STATE: 'parent_private_state',
} as const;

/**
 * Clean TypeScript interface for `families` table rows (Parent Root Entity)
 */
export interface Family {
  id: string | number;
  family_name: string;
  country: CountryCode;
  city: string;
  currency: CurrencyCode;
  active_parent?: 'mother' | 'father';
  pairing_token?: string;
  updated_at?: string;
}

/**
 * Clean TypeScript interface for `users` table rows (Parents: Ahmed & Mariam)
 * Enforces strict foreign key `family_id` referencing `families(id)`.
 */
export interface User {
  id: string;
  /** Foreign key referencing `families(id)` */
  family_id: string | number;
  name: string;
  full_name?: string;
  role: 'father' | 'mother' | 'الأب' | 'الأم' | string;
  phone?: string;
  phone_number?: string;
  email?: string;
  country?: CountryCode;
  verified?: boolean;
  created_at?: string;
}

/**
 * Clean TypeScript interface for `children` table rows (Hamza, Laila, Youssef)
 * Enforces strict foreign key `family_id` referencing `families(id)`.
 */
export interface Child {
  id: number;
  /** Real database record ID (UUID or DB primary key) separated from local UI `id` */
  remote_id?: string | number;
  /** Foreign key referencing `families(id)` */
  family_id: string | number;
  name: string;
  birth: string;
  gender: 'boy' | 'girl' | 'male' | 'female';
  emoji?: string;
  avatar_theme?: ChildProfile['avatarTheme'];
  interests?: string;
  profile_details?: ChildProfileDetails;
  vaccinations_note?: string;
  growth_height_cm?: number | null;
  growth_weight_kg?: number | null;
}

export interface SupabaseSyncSummary {
  connected: boolean;
  timedOut?: boolean;
  sharedFamilyId: string | number;
  usersCount: number;
  familiesCount: number;
  childrenCount: number;
  extendedFamilyCount: number;
  catalogCount: number;
  syncedAt: string;
  errorMessage?: string | null;
}

export interface SupabaseHydrationResult {
  nextState: FamilySpaceState;
  users: User[];
  family: Family | null;
  children: Child[];
  catalogItems: CommercialCatalogItem[];
  summary: SupabaseSyncSummary;
  error: string | null;
}

/**
 * Timeout wrapper that prevents hanging network requests or unresponsive queries
 * from blocking the UI or onboarding flow.
 */
export async function withSupabaseTimeout<T>(
  operation: PromiseLike<T>,
  timeoutMs: number = SUPABASE_QUERY_TIMEOUT_MS
): Promise<T> {
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      reject(new Error('SUPABASE_TIMEOUT: Request timed out while contacting database.'));
    }, timeoutMs);
  });

  try {
    return await Promise.race([Promise.resolve(operation), timeoutPromise]);
  } finally {
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
    }
  }
}

/**
 * Exponential backoff retry wrapper for remote Supabase calls to guarantee
 * resilience against transient network failures and prevent uncaught promise rejections.
 */
export async function withSupabaseRetry<T>(
  operationFactory: () => PromiseLike<T>,
  maxRetries: number = 3
): Promise<T> {
  const backoffDelays = [350, 800, 1600];
  let lastErr: unknown = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await withSupabaseTimeout(operationFactory());
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        const delayMs = backoffDelays[attempt - 1] || 1000;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error('SUPABASE_RETRY_EXHAUSTED: Operation failed after retries.');
}

/**
 * رمز ربط أسرة: عشوائي آمن دايمًا. الصيغة القديمة كانت متوقعة من
 * familyId وآخر ٤ أرقام جوال، فالمعاملات دي ما عادتش تدخل الرمز
 * أصلًا (محفوظة بس لتوافق الاستدعاءات القديمة).
 */
export function generateFamilyPairingToken(
  _familyId: string | number = SHARED_FAMILY_ID,
  _partnerPhone: string = ''
): string {
  return generateSecureFamilyPairingToken();
}

/**
 * Canonical fallback User entities for Ahmed and Mariam linked to local `SHARED_FAMILY_ID` (1)
 */
export const DEFAULT_SUPABASE_USERS: User[] = [
  {
    id: 'parent-ahmad',
    family_id: SHARED_FAMILY_ID,
    name: 'أحمد',
    full_name: 'أحمد (الأب)',
    role: 'father',
    email: 'ahmad.dad@nekbaar.app',
    phone: '1012345678',
    country: 'EG',
    verified: true,
  },
  {
    id: 'parent-maryam',
    family_id: SHARED_FAMILY_ID,
    name: 'مريم',
    full_name: 'مريم (الأم)',
    role: 'mother',
    email: 'maryam.mom@nekbaar.app',
    phone: '1098765432',
    country: 'EG',
    verified: true,
  },
];

/**
 * Canonical fallback Child entities for Hamza (6m), Laila (4y), and Youssef (8y)
 * linked to local `SHARED_FAMILY_ID` (1) for UI preview only.
 */
export const DEFAULT_SUPABASE_CHILDREN: Child[] = DEFAULT_SEED.kids.map((kid) => ({
  id: kid.id,
  family_id: SHARED_FAMILY_ID,
  name: kid.name,
  birth: kid.birth,
  gender: kid.gender,
  emoji: kid.emoji,
  avatar_theme: kid.avatarTheme || 'astronaut',
  interests: kid.interests || '',
  vaccinations_note: kid.vaccinationsNote || '',
  growth_height_cm: kid.growthHeightCm ?? null,
  growth_weight_kg: kid.growthWeightKg ?? null,
}));

export interface VerifiedSupabaseFamilyContext {
  authenticated: boolean;
  userId: string | null;
  profileUserId?: string | null;
  userRowId?: string | null;
  fullName?: string | null;
  role?: 'father' | 'mother' | null;
  phone?: string | null;
  email: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  verifiedFamilyId: string | null;
  userRow?: Record<string, unknown> | null;
  error: string | null;
}

/**
 * Helper to detect if a PostgREST / PostgreSQL error is caused by an undefined column
 * (`42703` or `PGRST204`) when running against a pre-migration schema.
 */
function isUndefinedColumnError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = String(err.code || '').toUpperCase();
  const msg = String(err.message || '').toLowerCase();
  return (
    code === '42703' ||
    code === 'PGRST204' ||
    msg.includes('column') && (msg.includes('does not exist') || msg.includes('schema cache'))
  );
}

const inFlightFamilyContextRequests = new WeakMap<object, Promise<VerifiedSupabaseFamilyContext>>();

/**
 * سباق جلسة: لو الحساب اتبدّل/خرج أثناء استعلام العضوية، النتيجة
 * القديمة ما ترجعش كأنها جلسة حالية (كتابة بتوكن حساب وfamily_id
 * حساب تاني). بنسمع أحداث Auth مرة واحدة لكل عميل ونقارن uid
 * الحدث الأخير بـuid الجلسة اللي بدأنا بيها؛ نفس الحساب (تجديد
 * توكن/تحديث مستخدم) ما يبطلش الطلب. عملاء اختبار بلا مستمع
 * بيعدّوا زي ما هم.
 */
const authSessionWatchers = new WeakMap<object, { lastUid: string | null | undefined }>();

function watchAuthSession(client: SupabaseClient): { lastUid: string | null | undefined } {
  const key = client as unknown as object;
  let watcher = authSessionWatchers.get(key);
  if (watcher) return watcher;
  watcher = { lastUid: undefined };
  authSessionWatchers.set(key, watcher);
  try {
    client.auth?.onAuthStateChange?.((_event, session) => {
      watcher!.lastUid = session?.user?.id ?? null;
    });
  } catch {
    // مستمع غير متاح: نكمل من غيره بدل ما نكسر التحقق.
  }
  return watcher;
}

/** أكواد دعوة معروفة بس اللي تعدي من رسالة RPC؛ باقي النص الخام لا. */
const KNOWN_INVITATION_ERROR_CODES = [
  'INVITATION_EXPIRED',
  'INVITATION_IDENTITY_MISMATCH',
  'INVITATION_NOT_FOUND',
  'FAMILY_DATA_EXISTS',
  'IDENTITY_NOT_VERIFIED',
] as const;

function safeInvitationErrorMessage(raw: unknown, fallback: string): string {
  const text = raw instanceof Error ? raw.message : typeof raw === 'string' ? raw : '';
  const code = KNOWN_INVITATION_ERROR_CODES.find((known) => text.includes(known));
  return code ? `${fallback} (${code})` : fallback;
}

/**
 * Strictly resolves an authenticated Supabase Auth session AND verifies the user's real
 * `family_id` UUID directly from database membership (`public.users`), NEVER trusting
 * `localStorage`, `SHARED_FAMILY_ID = 1`, or unverified `user_metadata.family_id`.
 * Never marks `emailVerified` or `phoneVerified` based on database sync alone.
 * Deduplicates concurrent in-flight requests on the same client instance.
 */
export async function resolveVerifiedFamilyContext(
  customClient?: SupabaseClient | null
): Promise<VerifiedSupabaseFamilyContext> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) {
    return {
      authenticated: false,
      userId: null,
      profileUserId: null,
      email: null,
      emailVerified: false,
      phoneVerified: false,
      verifiedFamilyId: null,
      userRow: null,
      error: 'Supabase client is not initialized.',
    };
  }

  const clientKey = activeClient as unknown as object;
  const existingInFlight = inFlightFamilyContextRequests.get(clientKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const sessionWatcher = watchAuthSession(activeClient);
  const requestPromise = (async (): Promise<VerifiedSupabaseFamilyContext> => {
  try {
    const { data: sessionRes, error: sessionErr } = await withSupabaseTimeout(
      activeClient.auth.getSession(),
      2500
    );
    const session = sessionRes?.session;
    const sessionUser = session?.user;
    // جلسة من غير انتهاء صالح/منتهية مش جلسة حية حتى لو getSession
    // رجّع كائن مستخدم من التخزين — نفس بوابة باقي الخدمات بالظبط،
    // فالتحقق المركزي ما يبقاش أضعف من سطح المحتوى أو التسجيل.
    if (sessionErr || !isLiveAuthSession(session) || !sessionUser || !isValidUuid(sessionUser.id)) {
      return {
        authenticated: false,
        userId: null,
        profileUserId: null,
        email: null,
        emailVerified: false,
        phoneVerified: false,
        verifiedFamilyId: null,
        userRow: null,
        error: 'Unauthenticated: no active Supabase Auth session.',
      };
    }

    const authUid = sessionUser.id.trim();
    const userEmail = cleanServiceText(sessionUser.email, 254) || null;
    // confirmed_at العام ممكن يكون تأكيد جوال، فمش دليل تأكيد بريد؛
    // وكل قناة بتتأكد بطابعها هي وبس وبتاريخ صالح مش مستقبلي.
    const emailVerified = isValidPastTimestamp(sessionUser.email_confirmed_at);
    const phoneVerified = isValidPastTimestamp(sessionUser.phone_confirmed_at);

    // Verify real family ownership from the `users` table by authenticated `auth_user_id`
    const { data: userRows, error: userErr } = await withSupabaseTimeout(
      activeClient
        .from(SUPABASE_TABLES.USERS)
        .select('*')
        .eq('auth_user_id', authUid)
        .limit(1),
      2500
    );

    // مرحلة ١٧: فحص التبديل قبل فرع خطأ الاستعلام كمان — خروج/تبديل
    // أثناء استعلام فاشل ما يرجعش authenticated بهوية الحساب القديم.
    if (
      sessionWatcher.lastUid !== undefined &&
      sessionWatcher.lastUid !== authUid
    ) {
      return {
        authenticated: false,
        userId: null,
        profileUserId: null,
        email: null,
        emailVerified: false,
        phoneVerified: false,
        verifiedFamilyId: null,
        userRow: null,
        error: 'Unauthenticated: the session changed during verification.',
      };
    }

    if (userErr) {
      return {
        authenticated: true,
        userId: authUid,
        profileUserId: null,
        email: userEmail,
        emailVerified,
        phoneVerified,
        verifiedFamilyId: null,
        userRow: null,
        error: 'Unable to verify family membership right now.',
      };
    }

    const row =
      Array.isArray(userRows) && userRows.length > 0
        ? (userRows[0] as Record<string, unknown>)
        : null;
    // صف المستخدم راجع بـselect('*'): اللي يطلع لباقي الخدمات قائمة
    // سماح بس، أي عمود داخلي إضافي ما يعدّيش.
    const safeRow: Record<string, unknown> | null = row
      ? {
          id: typeof row.id === 'string' ? row.id.trim() : row.id,
          auth_user_id: typeof row.auth_user_id === 'string' ? row.auth_user_id.trim() : row.auth_user_id,
          family_id: typeof row.family_id === 'string' ? row.family_id.trim() : row.family_id,
          full_name: cleanServiceText(row.full_name, 120),
          role: cleanServiceText(row.role, 32),
          email: cleanServiceText(row.email, 254),
          phone: cleanServiceText(row.phone, 32),
          country: cleanServiceText(row.country, 8),
          is_legacy_orphan: row.is_legacy_orphan === true,
        }
      : null;

    if (row?.is_legacy_orphan === true) {
      return {
        authenticated: true,
        userId: authUid,
        profileUserId: null,
        userRowId: null,
        email: userEmail,
        emailVerified,
        phoneVerified,
        verifiedFamilyId: null,
        userRow: safeRow,
        error: 'This account is not linked to a verified family workspace.',
      };
    }

    const rowProfileId =
      row && typeof row.id === 'string' && isValidUuid(row.id) ? row.id.trim() : null;
    const rowAuthUserId =
      row && typeof row.auth_user_id === 'string' ? row.auth_user_id.trim() : null;
    const dbFamilyId =
      row && typeof row.family_id === 'string' ? row.family_id.trim() : null;
    const rowFullName =
      cleanServiceText(row?.full_name, 120) || null;
    const normalizedRowRole =
      row && typeof row.role === 'string' ? row.role.trim().toLowerCase() : '';
    const rowRole: 'father' | 'mother' | null =
      ['father', 'dad', 'الأب'].includes(normalizedRowRole)
        ? 'father'
        : ['mother', 'mom', 'الأم'].includes(normalizedRowRole)
          ? 'mother'
          : null;
    const rowPhone =
      cleanServiceText(row?.phone, 32) || null;

    if (
      !isValidUuid(rowAuthUserId) ||
      rowAuthUserId.toLowerCase() !== authUid.toLowerCase() ||
      !isValidUuid(dbFamilyId)
    ) {
      return {
        authenticated: true,
        userId: authUid,
        profileUserId: rowProfileId,
        userRowId: rowProfileId,
        fullName: rowFullName,
        role: rowRole,
        phone: rowPhone,
        email: userEmail,
        emailVerified,
        phoneVerified,
        verifiedFamilyId: null,
        userRow: safeRow,
        error: 'No verified family workspace is linked to this account.',
      };
    }

    return {
      authenticated: true,
      userId: authUid,
      profileUserId: rowProfileId,
      userRowId: rowProfileId,
      fullName: rowFullName,
      role: rowRole,
      phone: rowPhone,
      email: userEmail,
      emailVerified,
      phoneVerified,
      verifiedFamilyId: dbFamilyId,
      userRow: safeRow,
      error: null,
    };
  } catch (err) {
    return {
      authenticated: false,
      userId: null,
      profileUserId: null,
      email: null,
      emailVerified: false,
      phoneVerified: false,
      verifiedFamilyId: null,
      userRow: null,
      error: 'Failed to verify authenticated family context.',
    };
  }
  })().finally(() => {
    inFlightFamilyContextRequests.delete(clientKey);
  });

  inFlightFamilyContextRequests.set(clientKey, requestPromise);
  return requestPromise;
}

/**
 * Ensures the parent `families` row exists in Supabase BEFORE upserting `users` or `children`.
 * Blocks any write when there is no verified Auth session or when `familyId` is not a real UUID
 * (never sends `SHARED_FAMILY_ID = 1` to Supabase).
 */
export async function ensureSharedFamilyRecordInSupabase(
  params?: {
    familyId?: string | number;
    familyName?: string;
    country?: CountryCode;
    city?: string;
    currency?: CurrencyCode;
    activeParent?: 'mother' | 'father';
  },
  customClient?: SupabaseClient | null,
  preverifiedContext?: VerifiedSupabaseFamilyContext | null
): Promise<{ family: Family; synced: boolean; error: string | null }> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  const rawFamilyId = params?.familyId ?? SHARED_FAMILY_ID;
  const country: CountryCode = resolveCountryCode(params?.country, 'EG');
  const fallbackRecord: Family = {
    id: rawFamilyId,
    family_name: cleanServiceText(params?.familyName, 160) || 'أسرة نكبر',
    country,
    city: cleanServiceText(params?.city, 120) || getDefaultCityForCountry(country),
    currency: isSupportedCurrencyCode(params?.currency)
      ? resolveCurrencyCode(params?.currency, country)
      : getSuggestedCurrencyForCountry(country),
    active_parent: params?.activeParent === 'father' ? 'father' : 'mother',
    updated_at: new Date().toISOString(),
  };

  if (!activeClient) {
    return { family: fallbackRecord, synced: false, error: 'Supabase client is not initialized.' };
  }

  const verifiedCtx = preverifiedContext ?? await resolveVerifiedFamilyContext(activeClient);
  if (!verifiedCtx.authenticated || !verifiedCtx.userId) {
    return {
      family: fallbackRecord,
      synced: false,
      error: verifiedCtx.error || 'Write blocked: Active authenticated session is required.',
    };
  }

  // Enforce strict family ownership: never fall back to an unverified client-supplied familyId,
  // and reject any cross-family write attempt where rawFamilyId differs from verifiedFamilyId.
  if (
    isValidUuid(rawFamilyId) &&
    isValidUuid(verifiedCtx.verifiedFamilyId) &&
    rawFamilyId.trim() !== verifiedCtx.verifiedFamilyId
  ) {
    return {
      family: fallbackRecord,
      synced: false,
      error:
        'Write blocked: Cross-family write denied; requested family_id does not match authenticated family.',
    };
  }

  const targetFamilyUuid = isValidUuid(verifiedCtx.verifiedFamilyId)
    ? verifiedCtx.verifiedFamilyId
    : null;

  if (!targetFamilyUuid) {
    return {
      family: fallbackRecord,
      synced: false,
      error:
        'Write blocked: Verified UUID family_id is required (SHARED_FAMILY_ID = 1 is not allowed for Supabase).',
    };
  }

  const verifiedFamilyRecord: Family = {
    ...fallbackRecord,
    id: targetFamilyUuid,
  };

  try {
    // The authenticated client must never create a family through an upsert here.
    // The bootstrap RPC is the only supported family-creation path; it runs atomically
    // after Auth verification. The public.families table intentionally has no INSERT
    // policy for browser clients, so upsert would attempt INSERT and fail RLS even when
    // the family row already exists.
    const updatePayload: Record<string, unknown> = {
      updated_at: verifiedFamilyRecord.updated_at,
    };
    if (typeof params?.familyName === 'string' && params.familyName.trim()) {
      updatePayload.family_name = verifiedFamilyRecord.family_name;
    }
    if (params?.country !== undefined) {
      updatePayload.country = verifiedFamilyRecord.country;
    }
    if (typeof params?.city === 'string' && params.city.trim()) {
      updatePayload.city = verifiedFamilyRecord.city;
    }
    if (params?.currency !== undefined) {
      updatePayload.currency = verifiedFamilyRecord.currency;
    }
    if (params?.activeParent !== undefined) {
      updatePayload.active_parent = verifiedFamilyRecord.active_parent;
    }

    let updateRes = await withSupabaseRetry(() =>
      activeClient
        .from(SUPABASE_TABLES.FAMILIES)
        .update(updatePayload)
        .eq('id', targetFamilyUuid)
        .select('id')
        .maybeSingle()
    );

    if (updateRes.error && isUndefinedColumnError(updateRes.error)) {
      updateRes = await withSupabaseRetry(() =>
        activeClient
          .from(SUPABASE_TABLES.FAMILIES)
          .update({
            family_name: verifiedFamilyRecord.family_name,
            updated_at: verifiedFamilyRecord.updated_at,
          })
          .eq('id', targetFamilyUuid)
          .select('id')
          .maybeSingle()
      );
    }

    if (updateRes.error) {
      return {
        family: verifiedFamilyRecord,
        synced: false,
        error: 'Failed to update the existing family record.',
      };
    }

    if (!updateRes.data || updateRes.data.id !== targetFamilyUuid) {
      return {
        family: verifiedFamilyRecord,
        synced: false,
        error: 'لم يتم العثور على سجل الأسرة الموثق أو لا تسمح سياسات الوصول بتحديثه. لم يتم إنشاء سجل بديل.',
      };
    }

    return {
      family: verifiedFamilyRecord,
      synced: true,
      error: null,
    };
  } catch (err) {
    return {
      family: verifiedFamilyRecord,
      synced: false,
      error: 'Failed to update the existing family record.',
    };
  }
}

/**
 * Queries the `users` table in Supabase and normalizes rows into clean `User` entities
 * only when a verified UUID `familyId` is available; never sends `SHARED_FAMILY_ID = 1` as a UUID filter.
 */
export async function fetchUsersFromSupabase(
  familyId: string | number = SHARED_FAMILY_ID,
  customClient?: SupabaseClient | null,
  preverifiedContext?: VerifiedSupabaseFamilyContext | null
): Promise<{
  data: User[];
  resolvedFamilyId: string | number;
  error: string | null;
}> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) {
    return {
      data: [],
      resolvedFamilyId: familyId,
      error: 'Supabase client is not initialized.',
    };
  }

  try {
    const verifiedCtx = preverifiedContext ?? await resolveVerifiedFamilyContext(activeClient);
    if (
      isValidUuid(familyId) &&
      isValidUuid(verifiedCtx.verifiedFamilyId) &&
      familyId.trim() !== verifiedCtx.verifiedFamilyId
    ) {
      return {
        data: [],
        resolvedFamilyId: SHARED_FAMILY_ID,
        error:
          'Cross-family read denied: requested family_id does not match authenticated family.',
      };
    }

    const targetFamilyUuid = isValidUuid(verifiedCtx.verifiedFamilyId)
      ? verifiedCtx.verifiedFamilyId
      : null;

    if (!targetFamilyUuid) {
      return {
        data: [],
        resolvedFamilyId: SHARED_FAMILY_ID,
        error: 'No authenticated family UUID is available; no user records were loaded.',
      };
    }

    const { data, error } = await withSupabaseRetry(() =>
      activeClient
        .from(SUPABASE_TABLES.USERS)
        .select('*')
        .eq('family_id', targetFamilyUuid)
        .limit(20)
    );

    if (error) {
      return { data: [], resolvedFamilyId: targetFamilyUuid, error: 'Unable to load family members.' };
    }

    if (!Array.isArray(data) || data.length === 0) {
      return { data: [], resolvedFamilyId: targetFamilyUuid, error: null };
    }

    // صف من أسرة تانية (RLS أدمن/بيانات تالفة) ما يدخلش، والدور من
    // عمود الدور بس مش من الاسم، وغياب verified مش معناه موثّق.
    const mappedUsers: User[] = data
      .filter((row: Record<string, unknown>) =>
        row && typeof row === 'object' &&
        (!isValidUuid(row.family_id) || row.family_id.trim() === targetFamilyUuid))
      .slice(0, 20)
      .map((row: Record<string, unknown>) => {
        const rawName =
          cleanServiceText(row.name, 120) ||
          cleanServiceText(row.full_name, 120) ||
          cleanServiceText(row.first_name, 120);
        const rawRole = cleanServiceText(row.role, 32).toLowerCase();
        const isMother = rawRole === 'mother' || rawRole === 'mom' || rawRole === 'الأم';
        const phoneVal =
          cleanServiceText(row.phone, 32) || cleanServiceText(row.phone_number, 32);
        return {
          id: isValidUuid(row.id) ? row.id.trim() : isMother ? 'parent-maryam' : 'parent-ahmad',
          family_id: targetFamilyUuid,
          name: rawName,
          full_name: cleanServiceText(row.full_name, 120) || rawName,
          role: isMother ? 'mother' : 'father',
          phone: phoneVal,
          phone_number: phoneVal,
          email: cleanServiceText(row.email, 254) || undefined,
          country: resolveCountryCode(row.country, 'EG'),
          verified: row.verified === true,
        };
      });

    return { data: mappedUsers, resolvedFamilyId: targetFamilyUuid, error: null };
  } catch (err) {
    return {
      data: [],
      resolvedFamilyId: familyId,
      error: 'Network error while fetching users.',
    };
  }
}

/**
 * Checks whether a children list matches the canonical 3 demo children (Hamza, Laila, Youssef).
 */
export function isCanonicalThreeDemoKids(
  kids: ReadonlyArray<{ name?: string }> | undefined | null
): boolean {
  if (!Array.isArray(kids) || kids.length !== 3) return false;
  const names = new Set(kids.map((k) => (k?.name || '').trim()));
  return names.has('حمزة') && names.has('ليلى') && names.has('يوسف');
}

/**
 * Checks whether a full FamilySpaceState is purely the default Demo Seed and has no verified remote records.
 */
export function isDefaultDemoSeedState(state: FamilySpaceState): boolean {
  if (!isCanonicalThreeDemoKids(state.kids)) return false;
  const hasAnyRemoteChildId = state.kids.some((k) => isValidUuid(k.remoteId));
  if (hasAnyRemoteChildId) return false;
  return true;
}

export async function fetchChildrenFromSupabase(
  familyId: string | number = SHARED_FAMILY_ID,
  customClient?: SupabaseClient | null,
  preverifiedContext?: VerifiedSupabaseFamilyContext | null
): Promise<{
  data: Child[];
  error: string | null;
}> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) {
    return {
      data: [],
      error: 'Supabase client is not initialized.',
    };
  }

  try {
    const targetFamilyUuid = isValidUuid(familyId) ? familyId.trim() : null;
    if (!targetFamilyUuid) {
      // Never send SHARED_FAMILY_ID = 1 to a UUID column in Supabase
      return { data: [], error: null };
    }

    const verifiedCtx = preverifiedContext ?? await resolveVerifiedFamilyContext(activeClient);
    if (!verifiedCtx.authenticated || !isValidUuid(verifiedCtx.verifiedFamilyId)) {
      return {
        data: [],
        error:
          verifiedCtx.error ||
          'Read blocked: Active authenticated session with verified family membership is required.',
      };
    }

    if (verifiedCtx.verifiedFamilyId !== targetFamilyUuid) {
      return {
        data: [],
        error:
          'Cross-family read denied: requested family_id does not match authenticated family.',
      };
    }

    const { data, error } = await withSupabaseRetry(() => {
      const query = activeClient
        .from(SUPABASE_TABLES.CHILDREN)
        .select('*')
        .eq('family_id', targetFamilyUuid);
      return typeof query.limit === 'function' ? query.limit(50) : query;
    });

    if (error) {
      return { data: [], error: 'Unable to load children.' };
    }

    if (!Array.isArray(data) || data.length === 0) {
      return { data: [], error: null };
    }

    const mappedChildren: Child[] = data
      .filter((row: Record<string, unknown>) =>
        row && typeof row === 'object' &&
        (!isValidUuid(row.family_id) || row.family_id.trim() === targetFamilyUuid))
      .slice(0, 50)
      .map((row: Record<string, unknown>, idx: number) => {
        const rawName =
          cleanServiceText(row.name, 80) ||
          cleanServiceText(row.full_name, 80) ||
          cleanServiceText(row.first_name, 80) ||
          `طفل ${idx + 1}`;
        let normalizedName = rawName;
        const lower = rawName.toLowerCase();
        if (lower === 'hamza') normalizedName = 'حمزة';
        else if (lower === 'laila' || lower === 'layla') normalizedName = 'ليلى';
        else if (lower === 'youssef' || lower === 'yousef' || lower === 'yusuf')
          normalizedName = 'يوسف';
        const canonicalMatch = DEFAULT_SUPABASE_CHILDREN.find(
          (dk) => dk.name === normalizedName
        );
        // النوع من عموده بس، مش مستنتج من اسم الطفل.
        const isGirl = row.gender === 'girl' || row.gender === 'female';
        const birthCandidate =
          cleanServiceText(row.birth, 32) ||
          cleanServiceText(row.birth_date, 32) ||
          cleanServiceText(row.date_of_birth, 32);
        const remoteId = isValidUuid(row.id)
          ? row.id.trim()
          : typeof row.id === 'number' && Number.isSafeInteger(row.id) && row.id > 0
            ? row.id
            : undefined;
        return {
          id:
            typeof row.id === 'number' && Number.isSafeInteger(row.id) && row.id > 0
              ? row.id
              : idx + 1,
          ...(remoteId !== undefined ? { remote_id: remoteId } : {}),
          family_id: targetFamilyUuid,
          name: normalizedName,
          birth: isPlausibleChildBirthDate(birthCandidate) ? birthCandidate : '',
          gender: isGirl ? 'girl' : 'boy',
          emoji: cleanServiceText(row.emoji, 16) || canonicalMatch?.emoji || (isGirl ? '👧🏻' : '👦🏻'),
          avatar_theme:
            typeof row.avatar_theme === 'string' && CHILD_AVATAR_THEMES.has(row.avatar_theme)
              ? (row.avatar_theme as ChildProfile['avatarTheme'])
              : canonicalMatch?.avatar_theme || (isGirl ? 'artist' : 'astronaut'),
          profile_details: sanitizeProfileDetails(row.profile_details),
          interests:
            cleanServiceText(row.interests, 500) ||
            cleanServiceText(row.passions_or_heroes, 500),
          vaccinations_note: cleanServiceText(row.vaccinations_note, 1000),
          growth_height_cm: plausibleGrowthValue(row.growth_height_cm, 30, 220),
          growth_weight_kg: plausibleGrowthValue(row.growth_weight_kg, 1, 200),
        };
      });

    return { data: mappedChildren, error: null };
  } catch (err) {
    return {
      data: [],
      error: 'Network error while fetching children.',
    };
  }
}

/**
 * Converts a `Child` entity from Supabase into Nekbaar's domain `ChildProfile`,
 * preserving a stable local numeric `id` for tasks/calendar/routine/wishes linkage
 * while storing the real database UUID in `remoteId`.
 */
function mapChildEntityToProfile(
  child: Child,
  fallbackIdx: number,
  existingLocalKids?: ChildProfile[]
): ChildProfile {
  const existingMatch = existingLocalKids?.find(
    (ek) =>
      (child.remote_id !== undefined && String(ek.remoteId) === String(child.remote_id)) ||
      (ek.name.trim().toLowerCase() === child.name.trim().toLowerCase() &&
        ek.birth.trim() === child.birth.trim())
  );
  const stableLocalId = existingMatch?.id || child.id || fallbackIdx + 1;
  const remoteId = child.remote_id ?? (isValidUuid(child.id) ? child.id : undefined);

  const canonicalSeedKid = DEFAULT_SEED.kids.find((sk) => sk.name === child.name);
  const isGirl = child.gender === 'girl' || child.gender === 'female';
  const rawColorCandidate =
    child.profile_details?.colorTheme ||
    (typeof child.profile_details?.extra?.colorTheme === 'string'
      ? child.profile_details.extra.colorTheme
      : undefined) ||
    existingMatch?.colorTheme;
  const resolvedColorTheme = isValidChildColorTheme(rawColorCandidate)
    ? rawColorCandidate
    : undefined;

  if (canonicalSeedKid) {
    return {
      ...canonicalSeedKid,
      id: stableLocalId,
      ...(remoteId !== undefined ? { remoteId } : {}),
      name: child.name || canonicalSeedKid.name,
      birth: child.birth || '',
      gender: isGirl ? 'girl' : 'boy',
      emoji: child.emoji || canonicalSeedKid.emoji,
      avatarTheme: child.avatar_theme || canonicalSeedKid.avatarTheme,
      ...(resolvedColorTheme ? { colorTheme: resolvedColorTheme } : {}),
      interests: child.interests || '',
      profileDetails: child.profile_details || {},
      vaccinationsNote: child.vaccinations_note || undefined,
      growthHeightCm:
        typeof child.growth_height_cm === 'number'
          ? child.growth_height_cm
          : undefined,
      growthWeightKg:
        typeof child.growth_weight_kg === 'number'
          ? child.growth_weight_kg
          : undefined,
    };
  }

  return {
    id: stableLocalId,
    ...(remoteId !== undefined ? { remoteId } : {}),
    name: child.name || `طفل ${fallbackIdx + 1}`,
    birth: child.birth || '',
    gender: isGirl ? 'girl' : 'boy',
    emoji: child.emoji || (isGirl ? '👧🏻' : '👦🏻'),
    avatarTheme: child.avatar_theme || (isGirl ? 'artist' : 'astronaut'),
    ...(resolvedColorTheme ? { colorTheme: resolvedColorTheme } : {}),
    interests: child.interests || '',
    profileDetails: child.profile_details || {},
    vaccinationsNote: child.vaccinations_note || undefined,
    growthHeightCm:
      typeof child.growth_height_cm === 'number' ? child.growth_height_cm : undefined,
    growthWeightKg:
      typeof child.growth_weight_kg === 'number' ? child.growth_weight_kg : undefined,
    useIllustratedAvatar: true,
    voiceMoments: existingMatch?.voiceMoments || [],
  };
}

/**
 * Maps a database row from `extended_family` into Nekbaar's `FamilyMember` structure,
 * keeping local numeric `id` separate from `remoteId`.
 */
function mapSupabaseExtendedFamilyRow(
  row: Record<string, unknown>,
  fallbackIdx: number
): FamilyMember {
  // غياب بيانات التواصل يفضل فاضي؛ بيانات عضو تجريبي ما تتلزقش في
  // عضو حقيقي، والنصوص محدودة ومن غير أحرف اتجاهية.
  const remoteId = isValidUuid(row.id)
    ? row.id.trim()
    : typeof row.id === 'number' && Number.isSafeInteger(row.id) && row.id > 0
      ? row.id
      : undefined;
  return {
    id: typeof row.id === 'number' && Number.isSafeInteger(row.id) && row.id > 0
      ? row.id
      : fallbackIdx + 1,
    ...(remoteId !== undefined ? { remoteId } : {}),
    name: cleanServiceText(row.name, 120) || cleanServiceText(row.full_name, 120) || 'فرد من العائلة',
    role: cleanServiceText(row.role, 80) || cleanServiceText(row.relation_type, 80) || 'قريب',
    side: cleanServiceText(row.side, 40) || 'مشترك',
    phoneNumber: cleanServiceText(row.phone_number, 32) || cleanServiceText(row.phone, 32),
    email: cleanServiceText(row.email, 254),
    wishes: false,
    events: false,
    emoji: cleanServiceText(row.emoji, 16) || '👤',
    assignedKidIds: [],
    // صلاحيات العضو التجريبي (صحة/صور خاصة/طوارئ) ما تتورثش لعضو حقيقي.
    permissions: {
      profile: false, routine: false, calendar: false, wishes: false,
      growth: false, health: false, privatePhotos: false,
      receiveReminders: false, submitCareUpdates: false,
      emergencyAccess: false, viewEducational: false, uploadReports: false,
    },
  };
}

/**
 * Fetches Users, Shared Family (`family_id`), Children,
 * Extended Family, and Catalog items dynamically from Supabase with timeout protection.
 * Never queries UUID tables with `SHARED_FAMILY_ID = 1`.
 */
export async function fetchFamilySpaceFromSupabase(
  currentState: FamilySpaceState,
  customClient?: SupabaseClient | null
): Promise<SupabaseHydrationResult> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) {
    return {
      nextState: currentState,
      users: DEFAULT_SUPABASE_USERS,
      family: null,
      children: [],
      catalogItems: [],
      summary: {
        connected: false,
        sharedFamilyId: SHARED_FAMILY_ID,
        usersCount: DEFAULT_SUPABASE_USERS.length,
        familiesCount: 1,
        childrenCount: currentState.kids.length,
        extendedFamilyCount: currentState.family.length,
        catalogCount: 0,
        syncedAt: new Date().toISOString(),
        errorMessage: 'Supabase client is not configured.',
      },
      error: 'Supabase client is not configured.',
    };
  }

  try {
    const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
    const verifiedFamilyUuid = verifiedCtx.verifiedFamilyId;

    if (!verifiedCtx.authenticated || !isValidUuid(verifiedFamilyUuid)) {
      // Unauthenticated or no verified UUID family_id: keep local state intact without querying family tables with integer 1
      return {
        nextState: currentState,
        users: DEFAULT_SUPABASE_USERS,
        family: null,
        children: [],
        catalogItems: [],
        summary: {
          connected: true,
          sharedFamilyId: SHARED_FAMILY_ID,
          usersCount: DEFAULT_SUPABASE_USERS.length,
          familiesCount: 1,
          childrenCount: currentState.kids.length,
          extendedFamilyCount: currentState.family.length,
          catalogCount: 0,
          syncedAt: new Date().toISOString(),
          errorMessage: null,
        },
        error: null,
      };
    }

    const [usersResult, childrenResult, familiesRes, extendedFamilyRes, catalogRes, sharedStateRes, privateStateRes] =
      await Promise.all([
        fetchUsersFromSupabase(verifiedFamilyUuid, activeClient, verifiedCtx),
        fetchChildrenFromSupabase(verifiedFamilyUuid, activeClient, verifiedCtx),
        withSupabaseRetry(() =>
          activeClient
            .from(SUPABASE_TABLES.FAMILIES)
            .select('*')
            .eq('id', verifiedFamilyUuid)
            .limit(5)
        ),
        withSupabaseRetry(() =>
          activeClient
            .from(SUPABASE_TABLES.EXTENDED_FAMILY)
            .select('*')
            .eq('family_id', verifiedFamilyUuid)
            .limit(30)
        ),
        withSupabaseRetry(() =>
          activeClient.from(SUPABASE_TABLES.CATALOG_ITEMS).select('*').limit(50)
        ),
        withSupabaseRetry(() =>
          activeClient.from(SUPABASE_TABLES.FAMILY_SHARED_STATE)
            .select('payload,version,updated_at').eq('family_id', verifiedFamilyUuid).maybeSingle()
        ),
        withSupabaseRetry(() =>
          activeClient.from(SUPABASE_TABLES.PARENT_PRIVATE_STATE)
            .select('payload,version,updated_at')
            .eq('auth_user_id', verifiedCtx.userId)
            .eq('family_id', verifiedFamilyUuid)
            .maybeSingle()
        ),
      ]);

    // تفاصيل أخطاء الاستعلامات للكشف الداخلي عن انقطاع/مهلة بس؛
    // اللي يطلع للواجهة رسالة عامة، مش نص قاعدة خام.
    const queryErrors = [
      usersResult.error,
      childrenResult.error,
      familiesRes.error?.message,
      sharedStateRes.error?.message,
      privateStateRes.error?.message,
    ].filter(Boolean) as string[];

    const familiesRows = Array.isArray(familiesRes.data) ? familiesRes.data : [];
    const extendedRows = Array.isArray(extendedFamilyRes.data) ? extendedFamilyRes.data : [];
    const catalogRows = Array.isArray(catalogRes.data) ? catalogRes.data : [];

    // Map Users into ParentAccounts linked to `verifiedFamilyUuid`
    let updatedParentAccounts = { ...currentState.parentAccounts };
    let detectedActiveRole: 'father' | 'mother' = currentState.activeParentAccount;
    if (usersResult.data.length > 0) {
      usersResult.data.forEach((userEntity) => {
        const rawName = userEntity.name || userEntity.full_name || '';
        const lower = rawName.toLowerCase();
        const isFather =
          userEntity.role === 'father' ||
          rawName.includes('أحمد') ||
          lower.includes('ahmad') ||
          lower.includes('ahmed');
        const isMother =
          userEntity.role === 'mother' ||
          rawName.includes('مريم') ||
          lower.includes('maryam') ||
          lower.includes('mariam');

        if (isFather) {
          detectedActiveRole = 'father';
          const cleanFatherName = rawName.includes('الأب') ? rawName : `${rawName} (الأب)`;
          const fatherCountry = userEntity.country
            ? resolveCountryCode(userEntity.country, updatedParentAccounts.father.country)
            : updatedParentAccounts.father.country;
          const fatherProfile: ParentAccountProfile = {
            ...updatedParentAccounts.father,
            ...(isValidUuid(userEntity.id) ? { remoteUserId: userEntity.id } : {}),
            fullName: cleanFatherName,
            country: fatherCountry,
            phoneCode: getCountryDialCode(fatherCountry),
            phoneNumber: userEntity.phone || updatedParentAccounts.father.phoneNumber,
            email: userEntity.email || updatedParentAccounts.father.email,
          };
          updatedParentAccounts = { ...updatedParentAccounts, father: fatherProfile };
        } else if (isMother) {
          detectedActiveRole = 'mother';
          const cleanMotherName = rawName.includes('الأم') ? rawName : `${rawName} (الأم)`;
          const motherCountry = userEntity.country
            ? resolveCountryCode(userEntity.country, updatedParentAccounts.mother.country)
            : updatedParentAccounts.mother.country;
          const motherProfile: ParentAccountProfile = {
            ...updatedParentAccounts.mother,
            ...(isValidUuid(userEntity.id) ? { remoteUserId: userEntity.id } : {}),
            fullName: cleanMotherName,
            country: motherCountry,
            phoneCode: getCountryDialCode(motherCountry),
            phoneNumber: userEntity.phone || updatedParentAccounts.mother.phoneNumber,
            email: userEntity.email || updatedParentAccounts.mother.email,
          };
          updatedParentAccounts = { ...updatedParentAccounts, mother: motherProfile };
        }
      });
    }

    // Map Children from Supabase `children` table while preserving local numeric IDs for tasks/calendar/routine
    // Never replace real database children with demo seed data
    let updatedKids = currentState.kids;
    if (childrenResult.data.length > 0) {
      updatedKids = childrenResult.data.map((child, idx) =>
        mapChildEntityToProfile(child, idx, currentState.kids)
      );
    }

    let updatedExtendedFamily = currentState.family;
    if (extendedRows.length > 0) {
      updatedExtendedFamily = extendedRows.filter((row: Record<string, unknown>) => !isValidUuid(row?.family_id) || row.family_id.trim() === verifiedFamilyUuid).slice(0, 30).map((row, idx) =>
        mapSupabaseExtendedFamilyRow(row as Record<string, unknown>, idx)
      );
    }

    const primaryFamilyRow = familiesRows[0] as Record<string, unknown> | undefined;
    const resolvedFamCountry: CountryCode = isSupportedCountryCode(primaryFamilyRow?.country)
      ? resolveCountryCode(primaryFamilyRow?.country, currentState.country)
      : currentState.country;
    const familyEntity: Family = {
      id: verifiedFamilyUuid,
      family_name:
        cleanServiceText(primaryFamilyRow?.family_name, 160) || 'أسرة نكبر',
      country: resolvedFamCountry,
      city:
        cleanServiceText(primaryFamilyRow?.city, 120) || cleanServiceText(currentState.city, 120) || getDefaultCityForCountry(resolvedFamCountry),
      currency: isSupportedCurrencyCode(primaryFamilyRow?.currency)
        ? resolveCurrencyCode(primaryFamilyRow?.currency, resolvedFamCountry)
        : currentState.currency || getSuggestedCurrencyForCountry(resolvedFamCountry),
      active_parent:
        primaryFamilyRow?.active_parent === 'father' ||
        primaryFamilyRow?.active_parent === 'mother'
          ? primaryFamilyRow.active_parent
          : detectedActiveRole,
    };

    const sharedPayload =
      sharedStateRes.data?.payload && typeof sharedStateRes.data.payload === 'object' && !Array.isArray(sharedStateRes.data.payload)
        ? sharedStateRes.data.payload as Record<string, unknown>
        : {};
    const privatePayload =
      privateStateRes.data?.payload && typeof privateStateRes.data.payload === 'object' && !Array.isArray(privateStateRes.data.payload)
        ? privateStateRes.data.payload as Record<string, unknown>
        : {};

    const authenticatedParentRole: 'father' | 'mother' =
      verifiedCtx.role === 'father' || verifiedCtx.role === 'mother'
        ? verifiedCtx.role
        : detectedActiveRole;
    const privateParentProfile =
      privatePayload.parentProfile && typeof privatePayload.parentProfile === 'object' && !Array.isArray(privatePayload.parentProfile)
        ? privatePayload.parentProfile as Partial<ParentAccountProfile>
        : null;
    if (privateParentProfile) {
      updatedParentAccounts = {
        ...updatedParentAccounts,
        [authenticatedParentRole]: {
          ...updatedParentAccounts[authenticatedParentRole],
          ...privateParentProfile,
        },
      };
    }

    const activeParentProfile = updatedParentAccounts[authenticatedParentRole];
    const sharedKids = Array.isArray(sharedPayload.kids)
      ? sharedPayload.kids as ChildProfile[]
      : updatedKids;
    const resolvedKids = childrenResult.data.length > 0 ? updatedKids : sharedKids;
    const resolvedFamily = extendedRows.length > 0
      ? updatedExtendedFamily
      : Array.isArray(sharedPayload.family)
        ? sharedPayload.family as FamilyMember[]
        : updatedExtendedFamily;

    const nextState: FamilySpaceState = {
      ...normalizeAppData({
        ...currentState,
        verifiedFamilyId: verifiedFamilyUuid,
        parentAccounts: updatedParentAccounts,
        kids: resolvedKids,
        family: resolvedFamily,
        country: familyEntity.country || currentState.country,
        city: familyEntity.city || currentState.city,
        currency: familyEntity.currency || currentState.currency,
        activeParentAccount: authenticatedParentRole,
        role: privatePayload.themeRole === 'dad' || privatePayload.themeRole === 'mom' || privatePayload.themeRole === 'high-contrast'
          ? privatePayload.themeRole
          : authenticatedParentRole === 'father' ? 'dad' : 'mom',
        tasks: Array.isArray(sharedPayload.tasks) ? sharedPayload.tasks : currentState.tasks,
        events: Array.isArray(sharedPayload.events) ? sharedPayload.events : currentState.events,
        wishes: Array.isArray(sharedPayload.wishes) ? sharedPayload.wishes : currentState.wishes,
        invitations: Array.isArray(sharedPayload.invitations) ? sharedPayload.invitations : currentState.invitations,
        communityState: sharedPayload.communityState && typeof sharedPayload.communityState === 'object' && !Array.isArray(sharedPayload.communityState)
          ? sharedPayload.communityState as Record<string, unknown>
          : currentState.communityState,
        chatState: sharedPayload.chatState && typeof sharedPayload.chatState === 'object' && !Array.isArray(sharedPayload.chatState)
          ? sharedPayload.chatState as Record<string, unknown>
          : currentState.chatState,
        disputeFreezeActive: typeof sharedPayload.disputeFreezeActive === 'boolean'
          ? sharedPayload.disputeFreezeActive
          : currentState.disputeFreezeActive,
        parentName: typeof privatePayload.parentName === 'string'
          ? privatePayload.parentName
          : activeParentProfile.fullName || currentState.parentName,
        language: privatePayload.language === 'en' || privatePayload.language === 'ar'
          ? privatePayload.language
          : currentState.language,
        calendarMode: privatePayload.calendarMode === 'month' || privatePayload.calendarMode === 'week'
          ? privatePayload.calendarMode
          : currentState.calendarMode,
        savedMediaIds: Array.isArray(privatePayload.savedMediaIds) ? privatePayload.savedMediaIds : currentState.savedMediaIds,
        readNotificationIds: Array.isArray(privatePayload.readNotificationIds) ? privatePayload.readNotificationIds : currentState.readNotificationIds,
        cart: Array.isArray(privatePayload.cart) ? privatePayload.cart : currentState.cart,
        recentlyViewedProductIds: Array.isArray(privatePayload.recentlyViewedProductIds)
          ? privatePayload.recentlyViewedProductIds
          : currentState.recentlyViewedProductIds,
        shippingAddress: privatePayload.shippingAddress && typeof privatePayload.shippingAddress === 'object'
          ? privatePayload.shippingAddress
          : currentState.shippingAddress,
        orders: Array.isArray(privatePayload.orders) ? privatePayload.orders : currentState.orders,
        darkMode: typeof privatePayload.darkMode === 'boolean' ? privatePayload.darkMode : currentState.darkMode,
      }),
      // لا تجاوز بعد التطبيع: أطفال/حسابات/اسم من payload مشترك
      // لازم يعدّوا حدود التطبيع (عدد/صورة/طول) زي أي مصدر تاني.
      verifiedFamilyId: verifiedFamilyUuid,
      activeParentAccount: authenticatedParentRole,
    };

    const catalogNow = Date.now();
    const mappedCatalog: CommercialCatalogItem[] = catalogRows
      .filter((row: Record<string, unknown>) => {
        if (!row || typeof row !== 'object') return false;
        // منتج موقوف/مخفي من السوق ما يوصلش للواجهة ولو RLS رجّعه للأدمن.
        if (row.is_active === false || row.marketplace_visible === false) return false;
        for (const key of ['listing_starts_at', 'listing_ends_at'] as const) {
          const value = row[key];
          if (value === null || value === undefined) continue;
          const time = typeof value === 'string' ? new Date(value).getTime() : NaN;
          if (!Number.isFinite(time)) return false;
          if (key === 'listing_starts_at' && time > catalogNow) return false;
          if (key === 'listing_ends_at' && time <= catalogNow) return false;
        }
        return true;
      })
      .slice(0, 50)
      .map((row: Record<string, unknown>, idx: number) => {
        const price = (value: unknown, fallback: number) =>
          typeof value === 'number' && Number.isFinite(value)
            ? Math.min(1_000_000, Math.max(0, value))
            : fallback;
        const ratingNumber = Number(row.rating);
        return {
          id: typeof row.id === 'number' && Number.isSafeInteger(row.id) && row.id > 0
            ? row.id
            : 9000 + idx + 1,
          name: cleanServiceText(row.name, 200) || cleanServiceText(row.title, 200) || 'منتج عائلي مميز',
          nameEn: cleanServiceText(row.name_en, 200) || cleanServiceText(row.title, 200) || 'Featured Family Item',
          kind: row.kind === 'service' || row.kind === 'offer' ? row.kind : 'product',
          category: ['toys','nursery','doctor','clothing','essentials','courses','sports','events_parks','books','nutrition','furniture','consultation','delivery','school','safety','travel','family_home','parent_care'].includes(String(row.category)) ? row.category : 'toys',
          categoryLabel: cleanServiceText(row.category_label, 120) || 'ألعاب وتنمية',
          country: isSupportedCountryCode(row.country) ? resolveCountryCode(row.country) : 'ALL',
          city: cleanServiceText(row.city, 120) || 'القاهرة',
          priceEGP: price(row.price_egp ?? row.price, 450),
          priceSAR: price(row.price_sar, typeof row.price === 'number' && Number.isFinite(row.price) ? Math.round(Math.max(0, row.price) / 4.5) : 95),
          rating: Number.isFinite(ratingNumber)
            ? String(Math.min(5, Math.max(0, ratingNumber)))
            : '0',
          isSponsored: row.is_sponsored === true,
          description: cleanServiceText(row.description, 2000) || 'منتج مختار بعناية لأطفال الأسرة.',
          emoji: cleanServiceText(row.emoji, 16) || '🧸',
        } as CommercialCatalogItem;
      });

    const hasNetworkOrTimeoutError = queryErrors.some(
      (msg) =>
        msg.includes('SUPABASE_TIMEOUT') ||
        msg.toLowerCase().includes('fetch') ||
        msg.toLowerCase().includes('network') ||
        msg.toLowerCase().includes('failed to fetch')
    );

    return {
      nextState,
      users: usersResult.data,
      family: familyEntity,
      children: childrenResult.data,
      catalogItems: mappedCatalog,
      summary: {
        connected: !hasNetworkOrTimeoutError,
        timedOut: queryErrors.some((msg) => msg.includes('SUPABASE_TIMEOUT')),
        sharedFamilyId: verifiedFamilyUuid,
        usersCount: usersResult.data.length,
        familiesCount: familiesRows.length || 1,
        childrenCount: updatedKids.length,
        extendedFamilyCount: updatedExtendedFamily.length,
        catalogCount: mappedCatalog.length,
        syncedAt: new Date().toISOString(),
        errorMessage: hasNetworkOrTimeoutError ? 'Unable to reach the family database right now.' : null,
      },
      error: hasNetworkOrTimeoutError ? 'Unable to reach the family database right now.' : null,
    };
  } catch (err) {
    const timedOut =
      err instanceof Error && err.message.includes('SUPABASE_TIMEOUT');
    const errorMsg = 'Unable to reach Supabase database.';
    return {
      nextState: currentState,
      users: DEFAULT_SUPABASE_USERS,
      family: null,
      children: DEFAULT_SUPABASE_CHILDREN,
      catalogItems: [],
      summary: {
        connected: false,
        timedOut,
        sharedFamilyId: SHARED_FAMILY_ID,
        usersCount: DEFAULT_SUPABASE_USERS.length,
        familiesCount: 1,
        childrenCount: currentState.kids.length,
        extendedFamilyCount: currentState.family.length,
        catalogCount: 0,
        syncedAt: new Date().toISOString(),
        errorMessage: errorMsg,
      },
      error: errorMsg,
    };
  }
}

/**
 * Syncs Family (Root), Authenticated User, Children, and Extended Family records to Supabase.
 * Strictly enforces:
 * 1. An active authenticated Supabase Auth session (`auth.getSession()`).
 * 2. A verified UUID `family_id` resolved from the database (never `SHARED_FAMILY_ID = 1`, `localStorage`, or `user_metadata.family_id`).
 * 3. Blocks syncing default Demo Seed data (Hamza, Laila, Youssef) as real database records.
 * 4. Separates local numeric IDs (`1, 2, 3`) from remote database UUIDs (`remoteId`).
 */
export async function persistFamilyWorkspaceStateToSupabase(
  state: FamilySpaceState,
  customClient?: SupabaseClient | null,
  preverifiedContext?: VerifiedSupabaseFamilyContext | null
): Promise<{ synced: boolean; error: string | null }> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) return { synced: false, error: 'Supabase client is not initialized.' };
  if (isDefaultDemoSeedState(state)) return { synced: false, error: null };

  try {
    const verifiedCtx = preverifiedContext ?? await resolveVerifiedFamilyContext(activeClient);
    const familyId = verifiedCtx.verifiedFamilyId;
    const authUserId = verifiedCtx.userId;
    const activeRole = verifiedCtx.role;
    if (
      !verifiedCtx.authenticated ||
      !isValidUuid(familyId) ||
      !isValidUuid(authUserId) ||
      (activeRole !== 'father' && activeRole !== 'mother')
    ) {
      return { synced: false, error: verifiedCtx.error || 'A verified parent account is required to save family workspace data.' };
    }

    const localToRemoteChildMap = new Map<number, string>();
    for (const kid of state.kids) {
      if (typeof kid.id === 'number' && isValidUuid(kid.remoteId)) {
        localToRemoteChildMap.set(kid.id, String(kid.remoteId).trim());
      }
    }

    const synchronizedTasks = state.tasks.map((task) => {
      const matchedRemoteChildId =
        typeof task.kidId === 'number' ? localToRemoteChildMap.get(task.kidId) : undefined;
      return matchedRemoteChildId && !isValidUuid(task.remoteChildId)
        ? { ...task, remoteChildId: matchedRemoteChildId }
        : task;
    });

    const synchronizedEvents = state.events.map((event) => {
      const matchedRemoteChildId =
        typeof event.childId === 'number' ? localToRemoteChildMap.get(event.childId) : undefined;
      return matchedRemoteChildId && !isValidUuid(event.remoteChildId)
        ? { ...event, remoteChildId: matchedRemoteChildId }
        : event;
    });

    const synchronizedWishes = state.wishes.map((wish) => {
      const matchedRemoteChildId =
        typeof wish.kid === 'number' ? localToRemoteChildMap.get(wish.kid) : undefined;
      return matchedRemoteChildId && !isValidUuid(wish.remoteChildId)
        ? { ...wish, remoteChildId: matchedRemoteChildId }
        : wish;
    });

    const now = new Date().toISOString();
    const sharedPayload: Record<string, unknown> = {
      tasks: synchronizedTasks,
      events: synchronizedEvents,
      wishes: synchronizedWishes,
      family: state.family,
      invitations: state.invitations,
      communityState: state.communityState || {},
      chatState: state.chatState || {},
      disputeFreezeActive: state.disputeFreezeActive,
    };
    if (!isCanonicalThreeDemoKids(state.kids)) {
      // Keep large local-only photo/audio data out of JSONB. Media moves to private Storage in a later phase.
      sharedPayload.kids = state.kids.map(({ photoDataUrl, voiceMoments, ...kid }) => ({
        ...kid,
        photoDataUrl: undefined,
        voiceMoments: undefined,
      }));
    }

    const privatePayload: Record<string, unknown> = {
      parentRole: activeRole,
      parentName: state.parentName,
      themeRole: state.role,
      language: state.language,
      calendarMode: state.calendarMode,
      savedMediaIds: state.savedMediaIds,
      readNotificationIds: state.readNotificationIds,
      cart: state.cart,
      recentlyViewedProductIds: state.recentlyViewedProductIds,
      shippingAddress: state.shippingAddress,
      orders: state.orders,
      darkMode: Boolean(state.darkMode),
      parentProfile: state.parentAccounts[activeRole],
    };

    // حمولة JSONB مش مكان أسرار: community/chat/حساب/عنوان شحن ممكن
    // يتلوثوا بحقول إضافية، فتنقية وحجم محدود قبل أي كتابة.
    const safeSharedPayload = stripSecretsForLocalPersistence(sharedPayload);
    const safePrivatePayload = stripSecretsForLocalPersistence(privatePayload);
    if (
      JSON.stringify(safeSharedPayload).length > 2_000_000 ||
      JSON.stringify(safePrivatePayload).length > 2_000_000
    ) {
      return { synced: false, error: 'Family workspace data is too large to save safely.' };
    }

    const [sharedVersionRes, privateVersionRes] = await Promise.all([
      withSupabaseRetry(() => activeClient.from(SUPABASE_TABLES.FAMILY_SHARED_STATE)
        .select('version').eq('family_id', familyId).maybeSingle()),
      withSupabaseRetry(() => activeClient.from(SUPABASE_TABLES.PARENT_PRIVATE_STATE)
        .select('version').eq('auth_user_id', authUserId).eq('family_id', familyId).maybeSingle()),
    ]);
    if (sharedVersionRes.error || privateVersionRes.error) {
      throw new Error('Could not read workspace versions.');
    }

    const sharedVersionValue = sharedVersionRes.data?.version;
    const sharedVersion = (Number.isSafeInteger(sharedVersionValue) && Number(sharedVersionValue) >= 0 ? Number(sharedVersionValue) : 0) + 1;
    const privateVersionValue = privateVersionRes.data?.version;
    const privateVersion = (Number.isSafeInteger(privateVersionValue) && Number(privateVersionValue) >= 0 ? Number(privateVersionValue) : 0) + 1;

    const [sharedWrite, privateWrite] = await Promise.all([
      withSupabaseRetry(() => activeClient.from(SUPABASE_TABLES.FAMILY_SHARED_STATE).upsert({
        family_id: familyId,
        payload: safeSharedPayload,
        version: sharedVersion,
        updated_by: authUserId,
        updated_at: now,
      }, { onConflict: 'family_id' })),
      withSupabaseRetry(() => activeClient.from(SUPABASE_TABLES.PARENT_PRIVATE_STATE).upsert({
        auth_user_id: authUserId,
        family_id: familyId,
        payload: safePrivatePayload,
        version: privateVersion,
        updated_at: now,
      }, { onConflict: 'auth_user_id' })),
    ]);

    const writeError = sharedWrite.error || privateWrite.error;
    if (writeError) throw new Error('Unable to persist family workspace state.');
    return { synced: true, error: null };
  } catch (err) {
    return {
      synced: false,
      error: 'Unable to persist family workspace state.',
    };
  }
}

export async function syncFamilySpaceToSupabase(
  state: FamilySpaceState,
  customClient?: SupabaseClient | null
): Promise<boolean> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) return false;

  // Prevent syncing the default Demo Seed state to the live database
  if (isDefaultDemoSeedState(state)) {
    return false;
  }

  try {
    const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
    if (
      !verifiedCtx.authenticated ||
      !verifiedCtx.userId ||
      !isValidUuid(verifiedCtx.verifiedFamilyId)
    ) {
      return false;
    }

    const verifiedFamilyUuid = verifiedCtx.verifiedFamilyId;
    const authUserId = verifiedCtx.userId;

    // Reject cross-family sync attempts if state carries a mismatched verifiedFamilyId
    if (
      isValidUuid(state.verifiedFamilyId) &&
      state.verifiedFamilyId.trim() !== verifiedFamilyUuid
    ) {
      return false;
    }

    // واجهة على ملف الشريك ما تكتبش صف المستخدم بدور الشريك:
    // الكتابة بدور الحساب الموثق بس.
    if (state.activeParentAccount !== verifiedCtx.role) {
      return false;
    }
    const activeAccount =
      state.activeParentAccount === 'father'
        ? state.parentAccounts.father
        : state.parentAccounts.mother;

    const familyPayload = {
      id: verifiedFamilyUuid,
      family_name: cleanServiceText(state.parentName, 120)
        ? `أسرة ${cleanServiceText(state.parentName, 120)} — نكبر`
        : 'أسرة نكبر',
      country: state.country,
      city: cleanServiceText(state.city, 120),
      currency: state.currency,
      active_parent: state.activeParentAccount,
      updated_at: new Date().toISOString(),
    };

    // 1. Upsert `families` FIRST with verified UUID (with fallback to minimal live columns)
    let { error: famErr } = await withSupabaseRetry(() =>
      activeClient.from(SUPABASE_TABLES.FAMILIES).upsert(familyPayload, { onConflict: 'id' })
    );
    if (famErr && isUndefinedColumnError(famErr)) {
      const retryFam = await withSupabaseRetry(() =>
        activeClient
          .from(SUPABASE_TABLES.FAMILIES)
          .upsert({ id: verifiedFamilyUuid, family_name: familyPayload.family_name }, { onConflict: 'id' })
      );
      famErr = retryFam.error;
    }
    if (famErr) return false;

    // 2. Upsert only the authenticated user's record linked via `auth_user_id` (1:1 check first)
    const userPayload = {
      auth_user_id: authUserId,
      family_id: verifiedFamilyUuid,
      full_name: cleanServiceText(activeAccount.fullName, 120) || cleanServiceText(state.parentName, 120),
      role: state.activeParentAccount,
      email: verifiedCtx.email || cleanServiceText(activeAccount.email, 254),
      phone: cleanServiceText(activeAccount.phoneNumber, 32),
      country: activeAccount.country,
      verified: verifiedCtx.emailVerified || verifiedCtx.phoneVerified,
    };

    let existingUserRowId: string | null =
      isValidUuid(verifiedCtx.userRowId)
        ? verifiedCtx.userRowId.trim()
        : isValidUuid(verifiedCtx.profileUserId)
        ? verifiedCtx.profileUserId.trim()
        : null;

    if (!existingUserRowId) {
      const { data: existingUsers } = await withSupabaseTimeout(
        activeClient
          .from(SUPABASE_TABLES.USERS)
          .select('id')
          .eq('auth_user_id', authUserId)
          .limit(1)
      );
      existingUserRowId =
        Array.isArray(existingUsers) && existingUsers[0] && isValidUuid((existingUsers[0] as Record<string, unknown>).id)
          ? String((existingUsers[0] as Record<string, unknown>).id).trim()
          : null;
    }

    let userErr: unknown = null;
    if (existingUserRowId) {
      const updRes = await withSupabaseRetry(() =>
        activeClient
          .from(SUPABASE_TABLES.USERS)
          .update(userPayload)
          .eq('id', existingUserRowId)
          .eq('auth_user_id', authUserId)
      );
      userErr = updRes.error;
      if (userErr && isUndefinedColumnError(userErr)) {
        const retryUpd = await withSupabaseRetry(() =>
          activeClient
            .from(SUPABASE_TABLES.USERS)
            .update({
              full_name: userPayload.full_name,
              role: userPayload.role,
            })
            .eq('id', existingUserRowId)
            .eq('auth_user_id', authUserId)
        );
        userErr = retryUpd.error;
      }
    } else {
      const insRes = await withSupabaseRetry(() =>
        activeClient.from(SUPABASE_TABLES.USERS).upsert(userPayload, { onConflict: 'auth_user_id' })
      );
      userErr = insRes.error;
      if (userErr && isUndefinedColumnError(userErr)) {
        const retryUser = await withSupabaseRetry(() =>
          activeClient
            .from(SUPABASE_TABLES.USERS)
            .insert({
              auth_user_id: authUserId,
              full_name: userPayload.full_name,
              role: userPayload.role,
            })
        );
        userErr = retryUser.error;
      }
    }
    if (userErr) return false;

    // 3. Persist non-demo children (both existing UUID children and newly added children)
    const nonDemoKids = isCanonicalThreeDemoKids(state.kids) ? [] : state.kids;
    let stateWithSavedKids = state;
    if (nonDemoKids.length > 0) {
      const saveKidsRes = await saveOnboardingChildrenToSupabase(
        {
          familyId: verifiedFamilyUuid,
          childrenList: nonDemoKids.map((kid) => ({
            id: kid.id,
            remoteId: isValidUuid(kid.remoteId) ? kid.remoteId : undefined,
            name: kid.name,
            birth: kid.birth,
            gender: kid.gender,
            interests: kid.interests || '',
            avatarTheme: kid.avatarTheme || 'astronaut',
            profileDetails: kid.profileDetails || {},
            vaccinationsNote: kid.vaccinationsNote,
            growthHeightCm: kid.growthHeightCm,
            growthWeightKg: kid.growthWeightKg,
          })),
        },
        activeClient,
        verifiedCtx
      );
      if (!saveKidsRes.synced) {
        return false;
      }
      if (saveKidsRes.savedChildren.length > 0) {
        const remoteByLocalId = new Map<number, string>();
        for (const savedChild of saveKidsRes.savedChildren) {
          if (typeof savedChild.id === 'number' && isValidUuid(savedChild.remote_id)) {
            remoteByLocalId.set(savedChild.id, savedChild.remote_id.trim());
          }
        }
        if (remoteByLocalId.size > 0) {
          stateWithSavedKids = {
            ...state,
            kids: state.kids.map((kid) => {
              const matchedRemote = remoteByLocalId.get(kid.id);
              return matchedRemote ? { ...kid, remoteId: matchedRemote } : kid;
            }),
          };
        }
      }
    }

    const workspaceSync = await persistFamilyWorkspaceStateToSupabase(stateWithSavedKids, activeClient, verifiedCtx);
    if (!workspaceSync.synced) return false;

    return true;
  } catch {
    return false;
  }
}

export type OnboardingParentRoleInput =
  | 'mother'
  | 'father'
  | 'mom'
  | 'dad'
  | 'high-contrast';

export function normalizeOnboardingRoleToAccount(
  role?: string | null
): 'father' | 'mother' {
  const cleaned = (role || '').trim().toLowerCase();
  if (
    cleaned === 'father' ||
    cleaned === 'dad' ||
    cleaned === 'أب' ||
    cleaned.includes('الأب')
  ) {
    return 'father';
  }
  return 'mother';
}

export function normalizeOnboardingRoleToTheme(
  role?: string | null
): 'dad' | 'mom' {
  return normalizeOnboardingRoleToAccount(role) === 'father' ? 'dad' : 'mom';
}

export interface OnboardingAuthStepPayload {
  mode: 'signup' | 'signin';
  email: string;
  password?: string;
  phone: string;
  parentName?: string;
  fullName?: string;
  role: OnboardingParentRoleInput;
  country?: CountryCode;
  city?: string;
  currency?: CurrencyCode;
  familyId?: number;
  familyName?: string;
}

export interface NormalizedOnboardingAuthPayload {
  mode: 'signup' | 'signin';
  email: string;
  password: string;
  phone: string;
  parentName: string;
  role: 'father' | 'mother';
  themeRole: 'dad' | 'mom';
  country: CountryCode;
  city: string;
  currency: CurrencyCode;
  familyId: number;
  familyName: string;
}

export function normalizeOnboardingAuthPayload(
  payload: OnboardingAuthStepPayload
): NormalizedOnboardingAuthPayload {
  const normalizedRole = normalizeOnboardingRoleToAccount(payload.role);
  const themeRole = normalizeOnboardingRoleToTheme(payload.role);
  const resolvedParentName = cleanServiceText(payload.parentName ?? payload.fullName, 120);
  const country: CountryCode = resolveCountryCode(payload.country, 'EG');
  const city = cleanServiceText(payload.city, 120) || getDefaultCityForCountry(country);
  const currency: CurrencyCode = isSupportedCurrencyCode(payload.currency)
    ? resolveCurrencyCode(payload.currency, country)
    : getSuggestedCurrencyForCountry(country);
  const familyId =
    typeof payload.familyId === 'number' &&
    Number.isFinite(payload.familyId) &&
    payload.familyId > 0
      ? payload.familyId
      : SHARED_FAMILY_ID;
  const familyName =
    cleanServiceText(payload.familyName, 160) ||
    (resolvedParentName ? `أسرة ${resolvedParentName} — نكبر` : 'أسرة نكبر');

  return {
    mode: payload.mode === 'signin' ? 'signin' : 'signup',
    email: cleanServiceText(payload.email, 254).toLowerCase(),
    password: (payload.password || '').trim(),
    phone: cleanServiceText(payload.phone, 32),
    parentName: resolvedParentName,
    role: normalizedRole,
    themeRole,
    country,
    city,
    currency,
    familyId,
    familyName,
  };
}

export interface OnboardingAuthStepResult {
  success: boolean;
  authenticated: boolean;
  identityVerified: boolean;
  emailVerified: boolean;
  phoneVerified: boolean;
  pendingEmailVerification: boolean;
  accountCreated: boolean;
  profileCreated: boolean;
  familyLinked: boolean;
  userId: string;
  familyId: number;
  verifiedFamilyUuid?: string | null;
  sessionEmail: string;
  user: {
    id: string;
    family_id: number;
    name: string;
    full_name: string;
    role: 'father' | 'mother';
    email: string;
    phone: string;
    country: CountryCode;
  };
  family?: Family | null;
  sharedChildren: Child[];
  syncedToDb: boolean;
  coParentInvitationAccepted?: boolean;
  error: string | null;
}

/**
 * Step 1 of Onboarding & Authentication:
 * Clearly separates:
 * - Account Creation (`signUp`)
 * - Identity Verification (`emailVerified` / `phoneVerified` strictly from Supabase Auth confirmation timestamps)
 * - Profile Creation (`public.users` 1:1 row where `auth_user_id = auth.uid()`)
 * - Family Ownership/Membership (`public.families` + `public.users.family_id`)
 * Never marks an account as verified simply because database synchronization succeeded.
 */
export async function authenticateParentWithSupabase(
  payload: OnboardingAuthStepPayload,
  customClient?: SupabaseClient | null
): Promise<OnboardingAuthStepResult> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  const normalized = normalizeOnboardingAuthPayload(payload);
  const canonicalUserId =
    normalized.role === 'father' ? 'parent-ahmad' : 'parent-maryam';
  const sharedFamilyId = normalized.familyId;

  const fallbackUserSummary = {
    id: canonicalUserId,
    family_id: sharedFamilyId,
    name: normalized.parentName,
    full_name: normalized.parentName,
    role: normalized.role,
    email: normalized.email,
    phone: normalized.phone,
    country: normalized.country,
  };

  if (!normalized.email || !normalized.password) {
    return {
      success: false,
      authenticated: false,
      identityVerified: false,
      emailVerified: false,
      phoneVerified: false,
      pendingEmailVerification: false,
      accountCreated: false,
      profileCreated: false,
      familyLinked: false,
      userId: canonicalUserId,
      familyId: sharedFamilyId,
      verifiedFamilyUuid: null,
      sessionEmail: normalized.email,
      user: fallbackUserSummary,
      family: null,
      sharedChildren: [],
      syncedToDb: false,
      error: 'البريد الإلكتروني وكلمة المرور مطلوبان لتسجيل الدخول الآمن.',
    };
  }

  if (normalized.mode === 'signup' && !normalized.parentName) {
    return {
      success: false,
      authenticated: false,
      identityVerified: false,
      emailVerified: false,
      phoneVerified: false,
      pendingEmailVerification: false,
      accountCreated: false,
      profileCreated: false,
      familyLinked: false,
      userId: canonicalUserId,
      familyId: sharedFamilyId,
      verifiedFamilyUuid: null,
      sessionEmail: normalized.email,
      user: fallbackUserSummary,
      family: null,
      sharedChildren: [],
      syncedToDb: false,
      error: 'اسم ولي الأمر مطلوب لحفظ الحساب.',
    };
  }

  if (!activeClient) {
    return {
      success: false,
      authenticated: false,
      identityVerified: false,
      emailVerified: false,
      phoneVerified: false,
      pendingEmailVerification: false,
      accountCreated: false,
      profileCreated: false,
      familyLinked: false,
      userId: canonicalUserId,
      familyId: sharedFamilyId,
      verifiedFamilyUuid: null,
      sessionEmail: normalized.email,
      user: fallbackUserSummary,
      family: null,
      sharedChildren: [],
      syncedToDb: false,
      error: 'خدمة قاعدة البيانات السحابية غير متصلة حالياً.',
    };
  }

  let authUserId = canonicalUserId;
  let activeSessionVerified = false;
  let emailVerified = false;
  let phoneVerified = false;
  let accountCreated = false;

  try {
    let pendingEmailConfirmation = false;
    let authFailureReason: string | null = null;

    if (normalized.email) {
      if (normalized.mode === 'signup') {
        let reusedExistingVerifiedSession = false;
        if (typeof activeClient.auth?.getSession === 'function') {
          try {
            const { data: existingSessionData } = await withSupabaseTimeout(
              activeClient.auth.getSession()
            );
            const activeSession = existingSessionData?.session;
            const sessionEmail = activeSession?.user?.email?.trim().toLowerCase();
            if (
              activeSession?.access_token &&
              isLiveAuthSession(activeSession) &&
              activeSession?.user &&
              sessionEmail === normalized.email &&
              isValidUuid(activeSession.user.id)
            ) {
              const evalExisting = evaluateAuthSessionResponse({
                user: activeSession.user,
                session: activeSession,
                error: null,
              });
              if (evalExisting.status === 'ACTIVE_SESSION_READY' && evalExisting.authUserId) {
                authUserId = evalExisting.authUserId;
                emailVerified = evalExisting.emailVerified;
                phoneVerified = evalExisting.phoneVerified;
                activeSessionVerified = true;
                accountCreated = true;
                reusedExistingVerifiedSession = true;
              }
            }
          } catch {
            // Proceed with standard signUp call if session check fails
          }
        }

        if (!reusedExistingVerifiedSession) {
          const { data: signUpData, error: signUpErr } = await withSupabaseTimeout(
            activeClient.auth.signUp({
              email: normalized.email,
              password: normalized.password,
              options: {
                // Return the user to the exact app origin where signup started.
                // Supabase Auth must also allow this origin in its Redirect URLs.
                emailRedirectTo:
                  typeof window !== 'undefined' ? window.location?.origin : undefined,
                data: {
                  full_name: normalized.parentName,
                  phone: normalized.phone,
                  role: normalized.role,
                  country: normalized.country,
                },
              },
            })
          );

          const evalSignUp = evaluateAuthSessionResponse({
            user: signUpData?.user,
            session: signUpData?.session,
            error: signUpErr,
          });

          emailVerified = evalSignUp.emailVerified;
          phoneVerified = evalSignUp.phoneVerified;

          if (evalSignUp.status === 'ACTIVE_SESSION_READY' && evalSignUp.authUserId && isLiveAuthSession(signUpData?.session)) {
            authUserId = evalSignUp.authUserId;
            activeSessionVerified = true;
            accountCreated = true;
          } else if (evalSignUp.status === 'PENDING_EMAIL_CONFIRMATION' && evalSignUp.authUserId) {
            authUserId = evalSignUp.authUserId;
            pendingEmailConfirmation = true;
            accountCreated = true;
          } else if (
            signUpErr &&
            signUpErr.message.toLowerCase().includes('already registered')
          ) {
            // Never turn a sign-up attempt into an implicit sign-in. Ask the user
            // to switch to the explicit sign-in flow or recover their password.
            authFailureReason =
              'هذا البريد الإلكتروني مسجل بالفعل. انتقل إلى تسجيل الدخول أو استخدم استعادة كلمة المرور.';
          } else if (signUpErr) {
            authFailureReason = 'تعذر إنشاء الحساب حالياً. راجع البيانات وحاول تاني.';
          }
        }
      } else {
        const { data: signInData, error: signInErr } = await withSupabaseTimeout(
          activeClient.auth.signInWithPassword({
            email: normalized.email,
            password: normalized.password,
          })
        );
        const evalSignIn = evaluateAuthSessionResponse({
          user: signInData?.user,
          session: signInData?.session,
          error: signInErr,
        });
        emailVerified = evalSignIn.emailVerified;
        phoneVerified = evalSignIn.phoneVerified;
        if (evalSignIn.status === 'ACTIVE_SESSION_READY' && evalSignIn.authUserId && isLiveAuthSession(signInData?.session)) {
          authUserId = evalSignIn.authUserId;
          activeSessionVerified = true;
          accountCreated = true;
        } else if (
          signInErr &&
          signInErr.message.toLowerCase().includes('email not confirmed')
        ) {
          pendingEmailConfirmation = true;
          authFailureReason =
            'البريد الإلكتروني غير مؤكد بعد؛ يرجى إدخال رمز التحقق المرسل لبريدك الإلكتروني.';
        } else {
          authFailureReason = 'تعذر تسجيل الدخول. راجع البريد وكلمة المرور وحاول تاني.';
        }
      }
    }

    if (pendingEmailConfirmation) {
      return {
        success: false,
        authenticated: false,
        identityVerified: false,
        emailVerified: false,
        phoneVerified: false,
        pendingEmailVerification: true,
        accountCreated: true,
        profileCreated: false,
        familyLinked: false,
        userId: authUserId,
        familyId: sharedFamilyId,
        verifiedFamilyUuid: null,
        sessionEmail: normalized.email,
        user: {
          ...fallbackUserSummary,
          id: authUserId,
        },
        family: null,
        sharedChildren: [],
        syncedToDb: false,
        error:
          authFailureReason ||
          'تم إنشاء حساب المصادقة؛ يرجى تأكيد البريد الإلكتروني لإصدار جلسة موثقة قبل مزامنة بيانات الأسرة.',
      };
    }

    // 2. Verify active session and verified UUID family_id before any table writes
    const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
    let verifiedFamilyUuid = verifiedCtx.verifiedFamilyId;
    if (verifiedCtx.authenticated) {
      emailVerified = verifiedCtx.emailVerified;
      phoneVerified = verifiedCtx.phoneVerified;
    }

    if (!activeSessionVerified && !verifiedCtx.authenticated) {
      return {
        success: false,
        authenticated: false,
        identityVerified: false,
        emailVerified: false,
        phoneVerified: false,
        pendingEmailVerification: false,
        accountCreated,
        profileCreated: false,
        familyLinked: false,
        userId: authUserId,
        familyId: sharedFamilyId,
        verifiedFamilyUuid: null,
        sessionEmail: normalized.email,
        user: {
          ...fallbackUserSummary,
          id: authUserId,
        },
        family: null,
        sharedChildren: [],
        syncedToDb: false,
        error:
          authFailureReason ||
          verifiedCtx.error ||
          'تعذر التحقق من جلسة المصادقة السحابية؛ تم حفظ البيانات محلياً فقط.',
      };
    }

    const effectiveUserUuid = isValidUuid(verifiedCtx.userId)
      ? verifiedCtx.userId
      : isValidUuid(authUserId)
      ? authUserId
      : null;

    const resolvedFullName =
      normalized.mode === 'signin'
        ? verifiedCtx.fullName || normalized.parentName
        : normalized.parentName || verifiedCtx.fullName || '';
    const resolvedRole = verifiedCtx.role || normalized.role;
    const resolvedPhone =
      normalized.mode === 'signin'
        ? verifiedCtx.phone || normalized.phone
        : normalized.phone || verifiedCtx.phone || '';

    // 3. If authenticated user has no verified family_id yet, attempt atomic RPC bootstrap first
    let profileCreated = Boolean(verifiedCtx.userRowId);
    let familyLinked = isValidUuid(verifiedFamilyUuid);

    if (effectiveUserUuid && !isValidUuid(verifiedFamilyUuid)) {
      try {
        const { data: rpcRows, error: rpcErr } = await withSupabaseTimeout(
          activeClient.rpc('bootstrap_authenticated_family_space', {
            p_full_name: resolvedFullName,
            p_role: resolvedRole,
            p_family_name: normalized.familyName,
            p_country: normalized.country,
            p_city: normalized.city,
            p_currency: normalized.currency,
            p_phone: normalized.phone,
          }),
          3000
        );
        if (!rpcErr && Array.isArray(rpcRows) && rpcRows.length > 0) {
          const firstRow = rpcRows[0] as Record<string, unknown>;
          if (isValidUuid(firstRow.family_id)) {
            verifiedFamilyUuid = firstRow.family_id.trim();
            familyLinked = true;
            profileCreated = true;
          }
        }
      } catch {
        // RPC may not be applied on live DB yet; handled below
      }
    }

    if (!effectiveUserUuid || !isValidUuid(verifiedFamilyUuid)) {
      return {
        success: false,
        authenticated: true,
        identityVerified: emailVerified || phoneVerified,
        emailVerified,
        phoneVerified,
        pendingEmailVerification: false,
        accountCreated: true,
        profileCreated,
        familyLinked: false,
        userId: effectiveUserUuid || canonicalUserId,
        familyId: sharedFamilyId,
        verifiedFamilyUuid: null,
        sessionEmail: normalized.email,
        user: {
          ...fallbackUserSummary,
          id: effectiveUserUuid || canonicalUserId,
          name: resolvedFullName,
          full_name: resolvedFullName,
          role: resolvedRole,
        },
        family: null,
        sharedChildren: [],
        syncedToDb: false,
        error:
          'لا يوجد معرّف أسرة سحابي (UUID) موثق مرتبط بالحساب؛ يلزم تطبيق ترحيل المرحلة الثانية (bootstrap_authenticated_family_space + RLS) لإنشاء وربط سجل الأسرة.',
      };
    }

    // 4. Enforce 1:1 user profile mapping in `public.users` (`auth_user_id = effectiveUserUuid`)
    // Check existing row by `auth_user_id` first so we never create duplicate user rows
    const { data: existingUserRows } = await withSupabaseTimeout(
      activeClient
        .from(SUPABASE_TABLES.USERS)
        .select('id')
        .eq('auth_user_id', effectiveUserUuid)
        .limit(1)
    );
    const existingRowId =
      Array.isArray(existingUserRows) &&
      existingUserRows[0] &&
      isValidUuid((existingUserRows[0] as Record<string, unknown>).id)
        ? String((existingUserRows[0] as Record<string, unknown>).id).trim()
        : verifiedCtx.userRowId || null;

    const userRow = {
      auth_user_id: effectiveUserUuid,
      family_id: verifiedFamilyUuid,
      full_name: resolvedFullName,
      role: resolvedRole,
      email: normalized.email,
      phone: normalized.phone,
      country: normalized.country,
      verified: emailVerified || phoneVerified,
    };

    let upsertErr: { message?: string; code?: string } | null = null;
    if (existingRowId && normalized.mode === 'signin') {
      // Sign-in is read/verify-only: never overwrite a saved family profile with form defaults.
    } else if (existingRowId) {
      const upd = await withSupabaseRetry(() =>
        activeClient
          .from(SUPABASE_TABLES.USERS)
          .update(userRow)
          .eq('id', existingRowId)
          .eq('auth_user_id', effectiveUserUuid)
      );
      upsertErr = upd.error;
      if (upsertErr && isUndefinedColumnError(upsertErr)) {
        const retryUpd = await withSupabaseRetry(() =>
          activeClient
            .from(SUPABASE_TABLES.USERS)
            .update({
              full_name: resolvedFullName,
              role: resolvedRole,
            })
            .eq('id', existingRowId)
            .eq('auth_user_id', effectiveUserUuid)
        );
        upsertErr = retryUpd.error;
      }
    } else if (normalized.mode === 'signin') {
      upsertErr = { message: 'Authenticated account has no verified family profile row.' };
    } else {
      const ins = await withSupabaseRetry(() =>
        activeClient
          .from(SUPABASE_TABLES.USERS)
          .upsert([userRow], { onConflict: 'auth_user_id' })
      );
      upsertErr = ins.error;
      if (upsertErr && isUndefinedColumnError(upsertErr)) {
        const retryIns = await withSupabaseRetry(() =>
          activeClient
            .from(SUPABASE_TABLES.USERS)
            .insert([
              {
                auth_user_id: effectiveUserUuid,
                full_name: resolvedFullName,
                role: resolvedRole,
              },
            ])
        );
        upsertErr = retryIns.error;
      }
    }

    // Verify that the profile row exists and is linked to this exact Auth user + family.
    const profileCheck = await withSupabaseTimeout(
      activeClient
        .from(SUPABASE_TABLES.USERS)
        .select('id, auth_user_id, family_id')
        .eq('auth_user_id', effectiveUserUuid)
        .eq('family_id', verifiedFamilyUuid)
        .limit(1)
    );
    const verifiedProfileRow = Array.isArray(profileCheck.data) ? profileCheck.data[0] as Record<string, unknown> | undefined : undefined;
    const profileVerified = Boolean(
      !upsertErr && !profileCheck.error && verifiedProfileRow &&
      verifiedProfileRow.auth_user_id === effectiveUserUuid &&
      verifiedProfileRow.family_id === verifiedFamilyUuid &&
      isValidUuid(verifiedProfileRow.id)
    );
    const syncedToDb = profileVerified;
    profileCreated = profileCreated || profileVerified;
    familyLinked = Boolean(isValidUuid(verifiedFamilyUuid) && profileVerified);
    const dbErrorMsg = !syncedToDb
      ? 'تعذر التحقق من حفظ ملف المستخدم وربطه بالأسرة في قاعدة البيانات.'
      : null;

    // 5. Fetch family record and shared `children` linked to `verifiedFamilyUuid`
    const { data: famRows } = await withSupabaseTimeout(
      activeClient
        .from(SUPABASE_TABLES.FAMILIES)
        .select('*')
        .eq('id', verifiedFamilyUuid)
        .limit(1)
    );
    const restoredFamilyRow =
      Array.isArray(famRows) && famRows.length > 0
        ? (famRows[0] as Record<string, unknown>)
        : null;
    const restoredCountry: CountryCode = isSupportedCountryCode(restoredFamilyRow?.country)
      ? resolveCountryCode(restoredFamilyRow?.country, normalized.country)
      : normalized.country;
    const restoredFamily: Family = {
      id: verifiedFamilyUuid,
      family_name:
        (typeof restoredFamilyRow?.family_name === 'string' &&
          restoredFamilyRow.family_name.trim()) ||
        normalized.familyName,
      country: restoredCountry,
      city:
        (typeof restoredFamilyRow?.city === 'string' && restoredFamilyRow.city.trim()) ||
        normalized.city ||
        getDefaultCityForCountry(restoredCountry),
      currency: isSupportedCurrencyCode(restoredFamilyRow?.currency)
        ? resolveCurrencyCode(restoredFamilyRow?.currency, restoredCountry)
        : normalized.currency || getSuggestedCurrencyForCountry(restoredCountry),
      active_parent:
        restoredFamilyRow?.active_parent === 'father' ||
        restoredFamilyRow?.active_parent === 'mother'
          ? restoredFamilyRow.active_parent
          : resolvedRole,
    };

    const sharedChildrenRes = await fetchChildrenFromSupabase(
      verifiedFamilyUuid,
      activeClient
    );

    return {
      success: syncedToDb,
      authenticated: true,
      identityVerified: emailVerified || phoneVerified,
      emailVerified,
      phoneVerified,
      pendingEmailVerification: false,
      accountCreated: true,
      profileCreated,
      familyLinked,
      userId: effectiveUserUuid,
      familyId: sharedFamilyId,
      verifiedFamilyUuid,
      sessionEmail: normalized.email,
      user: {
        id: effectiveUserUuid,
        family_id: sharedFamilyId,
        name: resolvedFullName,
        full_name: resolvedFullName,
        role: resolvedRole,
        email: normalized.email,
        phone: resolvedPhone,
        country: restoredFamily.country,
      },
      family: restoredFamily,
      sharedChildren: sharedChildrenRes.data,
      syncedToDb,
      error: dbErrorMsg,
    };
  } catch (err) {
    const errorMessage = 'تعذر الاتصال بقاعدة البيانات أثناء حفظ الحساب.';
    return {
      success: false,
      authenticated: activeSessionVerified,
      identityVerified: emailVerified || phoneVerified,
      emailVerified,
      phoneVerified,
      pendingEmailVerification: false,
      accountCreated,
      profileCreated: false,
      familyLinked: false,
      userId: authUserId,
      familyId: sharedFamilyId,
      verifiedFamilyUuid: null,
      sessionEmail: normalized.email,
      user: {
        ...fallbackUserSummary,
        id: authUserId,
      },
      family: null,
      sharedChildren: [],
      syncedToDb: false,
      error: errorMessage,
    };
  }
}

export interface VerifyAccountIdentityOtpParams {
  email?: string;
  phone?: string;
  token: string;
  type?: 'signup' | 'email' | 'sms';
}

export interface VerifyAccountIdentityOtpResult {
  verified: boolean;
  userId: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  error: string | null;
}

/**
 * Genuine Supabase Identity Verification (`verifyOtp`):
 * Verifies an Email or SMS OTP token issued by Supabase Auth and confirms that
 * the returned session user has a genuine `email_confirmed_at` or `phone_confirmed_at` timestamp.
 */
export async function verifyAccountIdentityOtpInSupabase(
  params: VerifyAccountIdentityOtpParams,
  customClient?: SupabaseClient | null
): Promise<VerifyAccountIdentityOtpResult> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  const cleanToken = (params.token || '').trim();
  if (!/^\d{6}$/.test(cleanToken)) {
    return {
      verified: false,
      userId: null,
      emailVerified: false,
      phoneVerified: false,
      error: 'يرجى إدخال رمز التحقق الصحيح المكون من 6 أرقام.',
    };
  }

  if (!activeClient) {
    return {
      verified: false,
      userId: null,
      emailVerified: false,
      phoneVerified: false,
      error: 'خدمة المصادقة السحابية غير متصلة حالياً.',
    };
  }

  try {
    const cleanEmail = cleanServiceText(params.email, 254).toLowerCase();
    const cleanPhone = cleanServiceText(params.phone, 32);
    const otpType = params.type || (cleanPhone && !cleanEmail ? 'sms' : 'signup');

    let verifyRes;
    if (otpType === 'sms' && cleanPhone) {
      verifyRes = await withSupabaseTimeout(
        activeClient.auth.verifyOtp({
          phone: cleanPhone,
          token: cleanToken,
          type: 'sms',
        }),
        4000
      );
    } else {
      // Try `signup` OTP first, and if that fails, try `email` OTP
      verifyRes = await withSupabaseTimeout(
        activeClient.auth.verifyOtp({
          email: cleanEmail,
          token: cleanToken,
          type: otpType === 'email' ? 'email' : 'signup',
        }),
        4000
      );
      if (verifyRes.error && otpType !== 'email') {
        const fallbackVerify = await withSupabaseTimeout(
          activeClient.auth.verifyOtp({
            email: cleanEmail,
            token: cleanToken,
            type: 'email',
          }),
          4000
        );
        if (!fallbackVerify.error) {
          verifyRes = fallbackVerify;
        }
      }
    }

    const evalState = evaluateAuthSessionResponse({
      user: verifyRes.data?.user,
      session: verifyRes.data?.session,
      error: verifyRes.error,
    });
    // التأكيد بطابع القناة نفسها وبتاريخ صالح، مش confirmed_at العام.
    const verifiedUser = verifyRes.data?.session?.user ?? verifyRes.data?.user;
    const emailVerified = isValidPastTimestamp(verifiedUser?.email_confirmed_at);
    const phoneVerified = isValidPastTimestamp(verifiedUser?.phone_confirmed_at);

    if (evalState.status !== 'ACTIVE_SESSION_READY' || !evalState.authUserId || !isLiveAuthSession(verifyRes.data?.session)) {
      return {
        verified: false,
        userId: evalState.authUserId,
        emailVerified,
        phoneVerified,
        error: 'رمز التحقق غير صالح أو منتهي الصلاحية.',
      };
    }

    return {
      verified: emailVerified || phoneVerified,
      userId: evalState.authUserId,
      emailVerified,
      phoneVerified,
      error: null,
    };
  } catch (err) {
    return {
      verified: false,
      userId: null,
      emailVerified: false,
      phoneVerified: false,
      error: 'تعذر التحقق من الرمز حالياً.',
    };
  }
}

/**
 * Resends a genuine Supabase signup or email confirmation OTP code.
 */
export async function resendAccountVerificationOtpInSupabase(
  params: { email: string; type?: 'signup' | 'email' },
  customClient?: SupabaseClient | null
): Promise<{ sent: boolean; error: string | null }> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  const cleanEmail = cleanServiceText(params.email, 254).toLowerCase();
  if (!cleanEmail) {
    return { sent: false, error: 'البريد الإلكتروني مطلوب لإعادة إرسال الرمز.' };
  }
  if (!activeClient) {
    return { sent: false, error: 'خدمة المصادقة السحابية غير متصلة حالياً.' };
  }

  try {
    const { error } = await withSupabaseTimeout(
      activeClient.auth.resend({
        type: 'signup',
        email: cleanEmail,
      }),
      4000
    );
    if (error) {
      return { sent: false, error: 'تعذر إعادة إرسال رمز التحقق حالياً. حاول تاني بعد شوية.' };
    }
    return { sent: true, error: null };
  } catch (err) {
    return {
      sent: false,
      error: 'تعذر إعادة إرسال رمز التحقق.',
    };
  }
}

export interface RestoredAuthenticatedAccount {
  restored: boolean;
  authenticated: boolean;
  userId: string | null;
  userRowId: string | null;
  verifiedFamilyId: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  userProfile: {
    id: string;
    auth_user_id: string;
    family_id: string;
    full_name: string;
    role: 'father' | 'mother';
    email: string;
    phone: string;
    country: CountryCode;
  } | null;
  family: Family | null;
  children: Child[];
  error: string | null;
}

/**
 * Restores an existing authenticated user's exact profile (`public.users`),
 * family (`public.families`), and children (`public.children`) from Supabase.
 * Never returns demo/seed data if the database records are missing.
 */
export async function restoreAuthenticatedAccountFromSupabase(
  customClient?: SupabaseClient | null
): Promise<RestoredAuthenticatedAccount> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) {
    return {
      restored: false,
      authenticated: false,
      userId: null,
      userRowId: null,
      verifiedFamilyId: null,
      emailVerified: false,
      phoneVerified: false,
      userProfile: null,
      family: null,
      children: [],
      error: 'Supabase client is not initialized.',
    };
  }

  const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
  if (!verifiedCtx.authenticated || !verifiedCtx.userId) {
    return {
      restored: false,
      authenticated: false,
      userId: null,
      userRowId: null,
      verifiedFamilyId: null,
      emailVerified: false,
      phoneVerified: false,
      userProfile: null,
      family: null,
      children: [],
      error: verifiedCtx.error || 'No active authenticated session.',
    };
  }

  if (!verifiedCtx.verifiedFamilyId) {
    return {
      restored: false,
      authenticated: true,
      userId: verifiedCtx.userId,
      userRowId: verifiedCtx.userRowId || null,
      verifiedFamilyId: null,
      emailVerified: verifiedCtx.emailVerified,
      phoneVerified: verifiedCtx.phoneVerified,
      userProfile: null,
      family: null,
      children: [],
      error: verifiedCtx.error || 'No verified family linked to this user account.',
    };
  }

  try {
    const familyUuid = verifiedCtx.verifiedFamilyId;
    const preloadedUserRow =
      verifiedCtx.userRow && typeof verifiedCtx.userRow === 'object'
        ? verifiedCtx.userRow
        : null;

    const [userRes, famRes, childrenRes] = await Promise.all([
      preloadedUserRow
        ? Promise.resolve({ data: [preloadedUserRow], error: null })
        : withSupabaseTimeout(
            activeClient
              .from(SUPABASE_TABLES.USERS)
              .select('*')
              .eq('auth_user_id', verifiedCtx.userId)
              .limit(1)
          ),
      withSupabaseTimeout(
        activeClient
          .from(SUPABASE_TABLES.FAMILIES)
          .select('*')
          .eq('id', familyUuid)
          .limit(1)
      ),
      fetchChildrenFromSupabase(familyUuid, activeClient, verifiedCtx),
    ]);

    const rawUser =
      Array.isArray(userRes.data) && userRes.data.length > 0
        ? (userRes.data[0] as Record<string, unknown>)
        : null;
    const rawFam =
      Array.isArray(famRes.data) && famRes.data.length > 0
        ? (famRes.data[0] as Record<string, unknown>)
        : null;

    // صفوف راجعة لازم تكون لنفس الحساب والأسرة الموثقين، مش أي صف.
    const rowsMatchSession = Boolean(
      rawUser && rawFam &&
      rawUser.auth_user_id === verifiedCtx.userId &&
      rawUser.family_id === familyUuid &&
      rawFam.id === familyUuid &&
      isValidUuid(rawUser.id)
    );
    if (!rawUser || !rawFam || !rowsMatchSession) {
      return {
        restored: false,
        authenticated: true,
        userId: verifiedCtx.userId,
        userRowId: verifiedCtx.userRowId || null,
        verifiedFamilyId: familyUuid,
        emailVerified: verifiedCtx.emailVerified,
        phoneVerified: verifiedCtx.phoneVerified,
        userProfile: null,
        family: null,
        children: [],
        error: 'User profile or family row could not be retrieved from Supabase.',
      };
    }

    const familyCountry: CountryCode = resolveCountryCode(
      rawFam.country ?? rawUser.country,
      'EG'
    );
    const userCountry: CountryCode = resolveCountryCode(
      rawUser.country ?? rawFam.country,
      familyCountry
    );
    const role: 'father' | 'mother' =
      rawUser.role === 'father' || rawUser.role === 'dad' ? 'father' : 'mother';
    const fullName = cleanServiceText(rawUser.full_name, 120) || verifiedCtx.fullName || '';

    const userProfile = {
      id: String(rawUser.id),
      auth_user_id: verifiedCtx.userId,
      family_id: familyUuid,
      full_name: fullName,
      role,
      email: cleanServiceText(rawUser.email, 254) || verifiedCtx.email || '',
      phone: cleanServiceText(rawUser.phone, 32) || verifiedCtx.phone || '',
      country: userCountry,
    };

    const family: Family = {
      id: familyUuid,
      family_name: cleanServiceText(rawFam.family_name, 160) || (fullName ? `أسرة ${fullName} — نكبر` : 'أسرة نكبر'),
      country: familyCountry,
      city: cleanServiceText(rawFam.city, 120) || getDefaultCityForCountry(familyCountry),
      currency: isSupportedCurrencyCode(rawFam.currency)
        ? resolveCurrencyCode(rawFam.currency, familyCountry)
        : getSuggestedCurrencyForCountry(familyCountry),
      active_parent:
        rawFam.active_parent === 'father' || rawFam.active_parent === 'mother'
          ? rawFam.active_parent
          : role,
    };

    return {
      restored: true,
      authenticated: true,
      userId: verifiedCtx.userId,
      userRowId: userProfile.id,
      verifiedFamilyId: familyUuid,
      emailVerified: verifiedCtx.emailVerified,
      phoneVerified: verifiedCtx.phoneVerified,
      userProfile,
      family,
      children: childrenRes.data,
      error: null,
    };
  } catch (err) {
    return {
      restored: false,
      authenticated: true,
      userId: verifiedCtx.userId,
      userRowId: verifiedCtx.userRowId || null,
      verifiedFamilyId: verifiedCtx.verifiedFamilyId,
      emailVerified: verifiedCtx.emailVerified,
      phoneVerified: verifiedCtx.phoneVerified,
      userProfile: null,
      family: null,
      children: [],
      error: 'Failed to restore account from Supabase.',
    };
  }
}

/**
 * Signs out the active user session from Supabase Auth.
 */
export async function signOutFromSupabase(
  customClient?: SupabaseClient | null
): Promise<{ signedOut: boolean; error: string | null }> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) {
    return { signedOut: true, error: null };
  }
  try {
    const { error } = await withSupabaseTimeout(activeClient.auth.signOut(), 3000);
    return { signedOut: !error, error: error ? 'Sign-out failed.' : null };
  } catch (err) {
    return {
      signedOut: false,
      error: 'Sign-out failed.',
    };
  }
}

export type AuthProviderType = 'email' | 'google' | 'apple' | 'facebook' | 'outlook';

export interface GatewayStepAResult {
  success: boolean;
  provider: AuthProviderType;
  email: string;
  userId: string;
  otpSent: boolean;
  demoOtpCode: string;
  error: string | null;
}

/**
 * Mandatory Auth Gateway — Step A:
 * Supports Gmail (Google OAuth), iCloud (Apple Sign-In), Facebook, Outlook (Microsoft Azure),
 * or standard Email & Password / Email OTP, and dispatches an OTP verification code
 * to the user's email for Step B.
 */
export async function initiateGatewayEmailOrOAuthInSupabase(params: {
  provider: AuthProviderType;
  mode: 'signin' | 'signup';
  email: string;
  password?: string;
  parentName: string;
  role: 'mother' | 'father';
  country: CountryCode;
}): Promise<GatewayStepAResult> {
  // بريد فاضي ما يتحولش لبريد تجريبي يتبعت له OTP.
  const cleanEmail = cleanServiceText(params.email, 254).toLowerCase();
  const fallbackUserId = params.role === 'father' ? 'parent-ahmad' : 'parent-maryam';
  if (!cleanEmail && params.provider === 'email') {
    return {
      success: false,
      provider: params.provider,
      email: '',
      userId: fallbackUserId,
      otpSent: false,
      demoOtpCode: '',
      error: 'البريد الإلكتروني مطلوب لإرسال رمز التحقق.',
    };
  }

  if (!supabaseClient) {
    return {
      success: false,
      provider: params.provider,
      email: cleanEmail,
      userId: fallbackUserId,
      otpSent: false,
      demoOtpCode: '',
      error: 'خدمة المصادقة السحابية غير متصلة حالياً.',
    };
  }

  let resolvedUserId = fallbackUserId;

  try {
    if (
      params.provider === 'google' ||
      params.provider === 'apple' ||
      params.provider === 'facebook' ||
      params.provider === 'outlook'
    ) {
      const oauthProvider = params.provider === 'outlook' ? 'azure' : params.provider;
      await withSupabaseTimeout(
        supabaseClient.auth.signInWithOAuth({
          provider: oauthProvider,
          options: {
            redirectTo: typeof window !== 'undefined' ? window.location?.origin : undefined,
            skipBrowserRedirect: true,
          },
        }),
        2000
      ).catch(() => null);
    } else if (params.password && params.password.trim().length >= 4) {
      if (params.mode === 'signup') {
        const { data: signUpRes } = await withSupabaseTimeout(
          supabaseClient.auth.signUp({
            email: cleanEmail,
            password: params.password.trim(),
            options: {
              // Keep every email-signup path aligned with the deployed app origin.
              // This origin must also be allow-listed in Supabase Auth Redirect URLs.
              emailRedirectTo:
                typeof window !== 'undefined' ? window.location?.origin : undefined,
              data: {
                full_name: cleanServiceText(params.parentName, 120),
                role: params.role,
                country: params.country,
              },
            },
          }),
          2500
        ).catch(() => ({ data: null }));
        if (signUpRes?.user?.id) {
          resolvedUserId = signUpRes.user.id;
        }
      } else {
        const { data: signInRes } = await withSupabaseTimeout(
          supabaseClient.auth.signInWithPassword({
            email: cleanEmail,
            password: params.password.trim(),
          }),
          2500
        ).catch(() => ({ data: null }));
        if (signInRes?.user?.id) {
          resolvedUserId = signInRes.user.id;
        }
      }
    }

    const { error: otpErr } = await withSupabaseTimeout(
      supabaseClient.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: params.mode === 'signup',
          data: {
            full_name: cleanServiceText(params.parentName, 120),
            role: params.role,
            country: params.country,
          },
        },
      }),
      2200
    );

    return {
      success: !otpErr,
      provider: params.provider,
      email: cleanEmail,
      userId: resolvedUserId,
      otpSent: !otpErr,
      demoOtpCode: '',
      error: otpErr ? 'تعذر إرسال رمز التحقق حالياً. حاول تاني بعد شوية.' : null,
    };
  } catch (err) {
    return {
      success: false,
      provider: params.provider,
      email: cleanEmail,
      userId: resolvedUserId,
      otpSent: false,
      demoOtpCode: '',
      error: 'تعذر إرسال رمز التحقق حالياً. حاول تاني بعد شوية.',
    };
  }
}

/**
 * Mandatory Auth Gateway — Step B:
 * Verifies the Email OTP code entered by the user before advancing to Step C.
 */
export async function verifyGatewayEmailOtpInSupabase(params: {
  email: string;
  otpCode: string;
}): Promise<{ verified: boolean; userId?: string; error: string | null }> {
  const res = await verifyAccountIdentityOtpInSupabase({
    email: params.email,
    token: params.otpCode,
    type: 'email',
  });
  return {
    verified: res.verified,
    userId: res.userId || undefined,
    error: res.error,
  };
}

/**
 * Mandatory Auth Gateway — Step C ("ربط وتوثيق رقم الجوال"):
 * Binds the verified primary mobile phone number for instant co-parent linking,
 * maps the authenticated user (`auth.uid() = auth_user_id`) to `public.users` and `public.families`,
 * and returns the shared family children.
 */
export async function bindPhoneAndFinalizeAuthInSupabase(params: {
  mode: 'signin' | 'signup';
  provider: AuthProviderType;
  email: string;
  password?: string;
  phone: string;
  parentName: string;
  role: 'mother' | 'father';
  country: CountryCode;
  city: string;
}): Promise<OnboardingAuthStepResult> {
  return authenticateParentWithSupabase({
    mode: params.mode,
    email: params.email,
    password: params.password || '',
    phone: params.phone,
    parentName: params.parentName,
    role: params.role,
    country: params.country,
    city: params.city,
    currency: getSuggestedCurrencyForCountry(params.country),
  });
}

export interface SaveOnboardingLocationPayload {
  familyId: string | number;
  familyName?: string;
  country: CountryCode;
  city: string;
  currency?: CurrencyCode;
  activeParent?: OnboardingParentRoleInput;
}

/**
 * Step 2 of Onboarding Wizard:
 * Saves the selected Country, City/Region, Family Name, Currency, and Active Parent
 * to the `families` record in Supabase ONLY when an authenticated session and verified UUID familyId exist.
 */
export async function saveOnboardingLocationToSupabase(
  params: SaveOnboardingLocationPayload,
  customClient?: SupabaseClient | null
): Promise<{ synced: boolean; family: Family; error: string | null }> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  const country: CountryCode = resolveCountryCode(params.country, 'EG');
  const city = cleanServiceText(params.city, 120) || getDefaultCityForCountry(country);
  const currency: CurrencyCode = isSupportedCurrencyCode(params.currency)
    ? resolveCurrencyCode(params.currency, country)
    : getSuggestedCurrencyForCountry(country);
  const activeParent = normalizeOnboardingRoleToAccount(params.activeParent);
  const familyName = cleanServiceText(params.familyName, 160) || 'أسرة نكبر';

  const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
  const res = await ensureSharedFamilyRecordInSupabase(
    {
      familyId: params.familyId || SHARED_FAMILY_ID,
      familyName,
      country,
      city,
      currency,
      activeParent,
    },
    activeClient,
    verifiedCtx
  );

  // The onboarding location belongs to this parent account as well as setting the
  // initial family service area. Keep the parent's private location in its own row.
  if (res.synced && activeClient) {
    if (isValidUuid(verifiedCtx.profileUserId) && isValidUuid(verifiedCtx.verifiedFamilyId)) {
      const { error: locationError } = await withSupabaseRetry(() =>
        activeClient.from('parent_locations').upsert({
          user_id: verifiedCtx.profileUserId,
          family_id: verifiedCtx.verifiedFamilyId,
          country,
          city,
          currency,
          timezone: getCountryTimezone(country),
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' })
      );
      return {
        synced: res.synced,
        family: res.family,
        error: res.error || (locationError ? 'تعذر حفظ الموقع حالياً.' : null),
      };
    }
  }

  return { synced: res.synced, family: res.family, error: res.error };
}

export interface OnboardingChildPersistenceItem {
  id?: number;
  remoteId?: string;
  name: string;
  birth: string;
  gender: 'boy' | 'girl';
  interests?: string;
  avatarTheme?: ChildProfile['avatarTheme'];
  profileDetails?: ChildProfileDetails;
  vaccinationsNote?: string;
  growthHeightCm?: number | null;
  growthWeightKg?: number | null;
}

export interface SaveOnboardingChildrenPayload {
  familyId: string | number;
  childrenList: OnboardingChildPersistenceItem[];
}

/**
 * Step 4 of Onboarding Wizard:
 * Validates and deduplicates `childrenList` both locally and against existing DB rows for the family,
 * preserving numeric local `id` for UI linkage, and writes to Supabase `children` ONLY when
 * an active authenticated session and verified UUID `family_id` exist.
 */
export async function saveOnboardingChildrenToSupabase(
  params: SaveOnboardingChildrenPayload,
  customClient?: SupabaseClient | null,
  preverifiedContext?: VerifiedSupabaseFamilyContext | null
): Promise<{ synced: boolean; savedChildren: Child[]; error: string | null }> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!params || typeof params !== 'object' || !Array.isArray(params.childrenList)) {
    return {
      synced: false,
      savedChildren: [],
      error: 'Invalid children payload: expected { familyId, childrenList }.',
    };
  }

  const targetFamilyId =
    typeof params.familyId === 'string' && isValidUuid(params.familyId)
      ? params.familyId.trim()
      : null;

  if (!targetFamilyId) {
    return {
      synced: false,
      savedChildren: [],
      error: 'Write blocked: a verified family UUID is required before saving children.',
    };
  }

  // Deduplicate by normalized (name + birth) so retries never create duplicate child records
  const seenKeys = new Set<string>();
  const uniqueInput = params.childrenList.slice(0, 24).filter((item) => {
    if (!item || typeof item !== 'object') return false;
    const cleanName = cleanServiceText(item.name, 80).toLowerCase();
    if (!cleanName) return false;
    const cleanBirth = typeof item.birth === 'string' ? item.birth.trim() : '';
    if (!isPlausibleChildBirthDate(cleanBirth)) return false;
    const key = `${cleanName}::${cleanBirth}`;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });

  if (uniqueInput.length === 0) {
    return {
      synced: false,
      savedChildren: [],
      error: 'يرجى إضافة طفل واحد على الأقل قبل الحفظ.',
    };
  }

  const usedIds = new Set<number>();
  const mappedChildren: Child[] = uniqueInput.map((item, idx) => {
    let resolvedId =
      typeof item.id === 'number' && Number.isFinite(item.id) && item.id > 0
        ? Math.floor(item.id)
        : idx + 1;
    while (usedIds.has(resolvedId)) {
      resolvedId += 1;
    }
    usedIds.add(resolvedId);

    const gender: 'boy' | 'girl' = item.gender === 'girl' ? 'girl' : 'boy';
    const growthHeightCm = plausibleGrowthValue(item.growthHeightCm, 30, 220);
    const growthWeightKg = plausibleGrowthValue(item.growthWeightKg, 1, 200);
    return {
      id: resolvedId,
      ...(isValidUuid(item.remoteId) ? { remote_id: item.remoteId.trim() } : {}),
      family_id: targetFamilyId,
      name: cleanServiceText(item.name, 80) || `طفل ${idx + 1}`,
      birth: (item.birth || '').trim(),
      gender,
      emoji: gender === 'girl' ? '👧🏻' : '👦🏻',
      avatar_theme: item.avatarTheme && CHILD_AVATAR_THEMES.has(item.avatarTheme) ? item.avatarTheme : gender === 'girl' ? 'artist' : 'astronaut',
      interests: cleanServiceText(item.interests, 500),
      vaccinations_note: cleanServiceText(item.vaccinationsNote, 1000),
      growth_height_cm: growthHeightCm,
      growth_weight_kg: growthWeightKg,
      profile_details: sanitizeProfileDetails(item.profileDetails),
    };
  });

  if (!activeClient) {
    return {
      synced: false,
      savedChildren: mappedChildren,
      error: 'خدمة قاعدة البيانات السحابية غير متصلة حالياً.',
    };
  }

  // Prevent sending the default 3 demo children (Hamza, Laila, Youssef) to the live database as real records
  if (isCanonicalThreeDemoKids(mappedChildren)) {
    return {
      synced: false,
      savedChildren: mappedChildren,
      error: 'البيانات الافتراضية للتجربة متاحة محلياً فقط ولا يتم إرسالها لقاعدة البيانات السحابية.',
    };
  }

  try {
    const verifiedCtx = preverifiedContext ?? await resolveVerifiedFamilyContext(activeClient);
    if (
      isValidUuid(targetFamilyId) &&
      isValidUuid(verifiedCtx.verifiedFamilyId) &&
      targetFamilyId.trim() !== verifiedCtx.verifiedFamilyId
    ) {
      return {
        synced: false,
        savedChildren: mappedChildren,
        error:
          'Write blocked: Cross-family write denied; requested familyId does not match authenticated family.',
      };
    }

    const verifiedFamilyUuid = isValidUuid(verifiedCtx.verifiedFamilyId)
      ? verifiedCtx.verifiedFamilyId
      : null;

    if (!verifiedCtx.authenticated || !verifiedFamilyUuid) {
      return {
        synced: false,
        savedChildren: mappedChildren,
        error:
          verifiedCtx.error ||
          'Write blocked: Authenticated session and verified UUID family_id are required to save children to Supabase.',
      };
    }

    // Query existing children in DB for this family to prevent duplicate insertions on retry
    const existingDbRes = await fetchChildrenFromSupabase(verifiedFamilyUuid, activeClient, verifiedCtx);
    const existingByKey = new Map<string, Child>();
    for (const existingChild of existingDbRes.data) {
      if (isValidUuid(existingChild.remote_id)) {
        const nameKey = `${(existingChild.name || '').trim().toLowerCase()}::${(existingChild.birth || '').trim()}`;
        existingByKey.set(nameKey, existingChild);
      }
    }

    const fullPayload = mappedChildren.map((child) => {
      const ageInfo = calculateChildAge(child.birth, 'ar');
      const existingRow = existingByKey.get(`${child.name.trim().toLowerCase()}::${child.birth.trim()}`);
      const matchedRemoteUuid =
        (isValidUuid(child.remote_id) && child.remote_id.trim()) ||
        (existingRow && isValidUuid(existingRow.remote_id) ? existingRow.remote_id.trim() : undefined);
      if (matchedRemoteUuid) {
        child.remote_id = matchedRemoteUuid;
      }
      const mergedProfileDetails =
        child.profile_details && Object.keys(child.profile_details).length > 0
          ? child.profile_details
          : existingRow?.profile_details || {};
      const row: Record<string, unknown> = {
        family_id: verifiedFamilyUuid,
        name: child.name,
        age_stage: ageInfo.stageCode,
        birth: child.birth,
        gender: child.gender,
        passions_or_heroes: child.interests || '',
        interests: child.interests || '',
        emoji: child.emoji || (child.gender === 'girl' ? '👧🏻' : '👦🏻'),
        avatar_theme: child.avatar_theme || 'astronaut',
        vaccinations_note: child.vaccinations_note || existingRow?.vaccinations_note || '',
        growth_height_cm:
          typeof child.growth_height_cm === 'number'
            ? child.growth_height_cm
            : existingRow?.growth_height_cm ?? null,
        growth_weight_kg:
          typeof child.growth_weight_kg === 'number'
            ? child.growth_weight_kg
            : existingRow?.growth_weight_kg ?? null,
        profile_details: mergedProfileDetails,
      };
      if (matchedRemoteUuid) {
        row.id = matchedRemoteUuid;
      }
      return row;
    });

    const minimalPayload = mappedChildren.map((child) => {
      const ageInfo = calculateChildAge(child.birth, 'ar');
      const row: Record<string, unknown> = {
        family_id: verifiedFamilyUuid,
        name: child.name,
        age_stage: ageInfo.stageCode,
        gender: child.gender,
        passions_or_heroes: child.interests || '',
      };
      if (isValidUuid(child.remote_id)) {
        row.id = child.remote_id;
      }
      return row;
    });

    let { data: insertedRows, error } = await withSupabaseRetry(() =>
      activeClient
        .from(SUPABASE_TABLES.CHILDREN)
        .upsert(fullPayload)
        .select('id, name, age_stage, passions_or_heroes')
    );

    if (error && isUndefinedColumnError(error)) {
      const retryMinimal = await withSupabaseRetry(() =>
        activeClient
          .from(SUPABASE_TABLES.CHILDREN)
          .upsert(minimalPayload)
          .select('id, name, age_stage, passions_or_heroes')
      );
      insertedRows = retryMinimal.data;
      error = retryMinimal.error;
    }

    if (Array.isArray(insertedRows)) {
      insertedRows.forEach((dbRow: Record<string, unknown>, idx: number) => {
        if (isValidUuid(dbRow.id) && mappedChildren[idx]) {
          mappedChildren[idx].remote_id = dbRow.id.trim();
          mappedChildren[idx].family_id = verifiedFamilyUuid;
        }
      });
    }

    // Verify persistence by reading the family rows back; an upsert response alone is not enough.
    if (error) {
      return { synced: false, savedChildren: mappedChildren, error: 'Unable to save children to Supabase.' };
    }
    const verifyRes = await fetchChildrenFromSupabase(verifiedFamilyUuid, activeClient, verifiedCtx);
    if (verifyRes.error) {
      return { synced: false, savedChildren: mappedChildren, error: `Write completed but read-back verification failed: ${verifyRes.error}` };
    }
    const persistedByKey = new Map(
      verifyRes.data.map((row) => [`${(row.name || '').trim().toLowerCase()}::${(row.birth || '').trim()}`, row])
    );
    const verifiedChildren = mappedChildren.map((child) => {
      const persisted = persistedByKey.get(`${child.name.trim().toLowerCase()}::${child.birth.trim()}`);
      return persisted && isValidUuid(persisted.remote_id)
        ? {
            ...child,
            remote_id: persisted.remote_id,
            family_id: verifiedFamilyUuid,
            profile_details:
              persisted.profile_details && Object.keys(persisted.profile_details).length > 0
                ? persisted.profile_details
                : child.profile_details,
            vaccinations_note: persisted.vaccinations_note || child.vaccinations_note,
            growth_height_cm: persisted.growth_height_cm ?? child.growth_height_cm,
            growth_weight_kg: persisted.growth_weight_kg ?? child.growth_weight_kg,
          }
        : child;
    });
    const synced = verifiedChildren.every((child) =>
      isValidUuid(child.remote_id) && persistedByKey.has(`${child.name.trim().toLowerCase()}::${child.birth.trim()}`)
    );
    return {
      synced,
      savedChildren: verifiedChildren,
      error: synced ? null : 'Write returned but one or more child records could not be verified after saving.',
    };
  } catch (err) {
    return {
      synced: false,
      savedChildren: mappedChildren,
      error: 'Unable to save children to Supabase.',
    };
  }
}

export type CoParentPairingMethod = 'phone_otp' | 'qr_token';

export interface CoParentLinkPayload {
  familyId: string | number;
  partnerRole: 'father' | 'mother';
  partnerName: string;
  partnerPhone: string;
  partnerEmail: string;
  country: CountryCode;
  method: CoParentPairingMethod;
  otpCode?: string;
  pairingToken?: string;
}

export interface CoParentLinkResult {
  linked: boolean;
  invitationCreated?: boolean;
  syncedToDb: boolean;
  familyId: string | number;
  partnerUserId: string;
  pairingToken: string;
  method: CoParentPairingMethod;
  error: string | null;
}

/**
 * Step 5 of Onboarding Wizard — Co-Parent Integration Module:
 * Persists pairing locally and only writes to Supabase if a verified Auth session + UUID family_id exist.
 */
export async function hashFamilyPairingToken(token: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure invitation tokens are not supported in this browser.');
  }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token.trim().toUpperCase()));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function generateSecureFamilyPairingToken(): string {
  if (typeof crypto === 'undefined' || !crypto.getRandomValues) {
    throw new Error('Secure invitation tokens are not supported in this browser.');
  }
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const token = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `NKB-${token.toUpperCase()}`;
}

export async function linkCoParentAccountInSupabase(
  payload: CoParentLinkPayload,
  customClient?: SupabaseClient | null
): Promise<CoParentLinkResult> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  const targetFamilyId = payload.familyId || SHARED_FAMILY_ID;
  // رمز دعوة ضعيف من المستدعي ما يتخزنش هاشه كأنه رمز آمن.
  const suppliedToken = payload.pairingToken?.trim().toUpperCase() || '';
  const resolvedToken = /^NKB-[0-9A-F]{48}$/.test(suppliedToken)
    ? suppliedToken
    : generateSecureFamilyPairingToken();
  const pendingPartnerUserId = '';

  // Keep the one-time raw invitation code in component memory only; the database stores its hash.

  if (!activeClient) {
    return {
      linked: false,
      invitationCreated: false,
      syncedToDb: false,
      familyId: targetFamilyId,
      partnerUserId: pendingPartnerUserId,
      pairingToken: resolvedToken,
      method: payload.method,
      error: 'Supabase client is not initialized.',
    };
  }

  try {
    const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
    const verifiedFamilyUuid = isValidUuid(verifiedCtx.verifiedFamilyId)
      ? verifiedCtx.verifiedFamilyId
      : null;
    const inviterProfileId = isValidUuid(verifiedCtx.profileUserId)
      ? verifiedCtx.profileUserId
      : null;

    if (!verifiedCtx.authenticated || !verifiedFamilyUuid || !inviterProfileId) {
      return {
        linked: false,
        invitationCreated: false,
        syncedToDb: false,
        familyId: targetFamilyId,
        partnerUserId: pendingPartnerUserId,
        pairingToken: resolvedToken,
        method: payload.method,
        error:
          verifiedCtx.error ||
          'Write blocked: verified account and family membership are required.',
      };
    }

    const partnerEmail = cleanServiceText(payload.partnerEmail, 254).toLowerCase();
    const partnerPhone = cleanServiceText(payload.partnerPhone, 32);
    const partnerName = cleanServiceText(payload.partnerName, 120);
    const ownEmail = (verifiedCtx.email || '').trim().toLowerCase();
    const digits = (value: string) => value.replace(/\D/g, '').slice(-10);
    if (
      (partnerEmail && ownEmail && partnerEmail === ownEmail) ||
      (partnerPhone && verifiedCtx.phone && digits(partnerPhone) && digits(partnerPhone) === digits(verifiedCtx.phone))
    ) {
      return {
        linked: false,
        invitationCreated: false,
        syncedToDb: false,
        familyId: verifiedFamilyUuid,
        partnerUserId: pendingPartnerUserId,
        pairingToken: resolvedToken,
        method: payload.method,
        error: 'الدعوة لازم تكون لولي الأمر الآخر، مش لحسابك الحالي.',
      };
    }
    if (!partnerEmail && !partnerPhone) {
      return {
        linked: false,
        invitationCreated: false,
        syncedToDb: false,
        familyId: verifiedFamilyUuid,
        partnerUserId: pendingPartnerUserId,
        pairingToken: resolvedToken,
        method: payload.method,
        error: 'أضف بريد ولي الأمر الآخر أو رقم جواله قبل إرسال الدعوة.',
      };
    }

    const expectedPartnerRole =
      verifiedCtx.role === 'father' ? 'mother' :
      verifiedCtx.role === 'mother' ? 'father' : null;
    if (!expectedPartnerRole || payload.partnerRole !== expectedPartnerRole) {
      return {
        linked: false,
        invitationCreated: false,
        syncedToDb: false,
        familyId: verifiedFamilyUuid,
        partnerUserId: pendingPartnerUserId,
        pairingToken: resolvedToken,
        method: payload.method,
        error: 'يجب أن تكون الدعوة موجهة إلى ولي الأمر الآخر، وليس إلى نفس دور حسابك.',
      };
    }

    const pairingTokenHash = await hashFamilyPairingToken(resolvedToken);
    const now = new Date();
    const { error: pairErr } = await withSupabaseTimeout(
      activeClient.from(SUPABASE_TABLES.CO_PARENT_PAIRINGS).insert({
        family_id: verifiedFamilyUuid,
        invited_by_user_id: inviterProfileId,
        partner_user_id: null,
        partner_name: partnerName || (payload.partnerRole === 'father' ? 'الأب' : 'الأم'),
        partner_phone: partnerPhone,
        partner_email: partnerEmail,
        partner_role: payload.partnerRole,
        pairing_method: payload.method === 'phone_otp' ? 'phone_otp' : 'qr_token',
        pairing_token_hash: pairingTokenHash,
        status: 'pending',
        verified: false,
        linked_at: now.toISOString(),
        expires_at: new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString(),
        accepted_at: null,
      })
    );

    return {
      linked: false,
      invitationCreated: !pairErr,
      syncedToDb: !pairErr,
      familyId: verifiedFamilyUuid,
      partnerUserId: pendingPartnerUserId,
      pairingToken: resolvedToken,
      method: payload.method,
      error: pairErr ? 'Failed to create the family invitation.' : null,
    };
  } catch (err) {
    return {
      linked: false,
      invitationCreated: false,
      syncedToDb: false,
      familyId: targetFamilyId,
      partnerUserId: pendingPartnerUserId,
      pairingToken: resolvedToken,
      method: payload.method,
      error: 'Failed to create the family invitation.',
    };
  }
}



export async function acceptFamilyInvitation(
  pairingToken: string,
  customClient?: SupabaseClient | null
): Promise<{ accepted: boolean; familyId: string | null; error: string | null }> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) {
    return { accepted: false, familyId: null, error: 'Supabase client is not initialized.' };
  }
  const token = pairingToken.trim().toUpperCase();
  if (!/^NKB-[0-9A-F]{48}$/.test(token)) {
    return { accepted: false, familyId: null, error: 'رمز الدعوة غير صحيح. راجع الرمز المرسل لك.' };
  }
  try {
    const tokenHash = await hashFamilyPairingToken(token);
    const { data, error } = await withSupabaseTimeout(
      activeClient.rpc('accept_family_invitation', { p_token_hash: tokenHash }),
      6500
    );
    if (error) throw new Error(safeInvitationErrorMessage(error.message, 'تعذر قبول دعوة الأسرة.'));
    const response = data && typeof data === 'object' ? data as Record<string, unknown> : {};
    const familyId = typeof response.family_id === 'string' && isValidUuid(response.family_id)
      ? response.family_id
      : null;
    if (response.accepted !== true || !familyId) {
      throw new Error('لم يتم تأكيد ربط الحساب بالأسرة.');
    }
    return { accepted: true, familyId, error: null };
  } catch (err) {
    return {
      accepted: false,
      familyId: null,
      error: safeInvitationErrorMessage(err, 'تعذر قبول دعوة الأسرة.'),
    };
  }
}

/**
 * Accepts a single pending co-parent invitation addressed to the current user's
 * exact confirmed email. The database reuses the hardened invitation acceptance
 * function, so role, expiry, family and existing-data checks remain authoritative.
 */
export interface PendingCoParentInvitation {
  invitationId: string; inviterName: string; familyName: string; partnerName: string;
  partnerRole: 'father' | 'mother'; expiresAt: string; invitedAt: string;
}
export async function fetchPendingCoParentInvitations(customClient?: SupabaseClient | null): Promise<{invitations: PendingCoParentInvitation[]; error: string | null}> {
 const client=customClient!==undefined?customClient:supabaseClient;
 if(!client) return {invitations:[],error:'Supabase client is not initialized.'};
 try {
  const ctx=await resolveVerifiedFamilyContext(client);
  if(!ctx.authenticated||!ctx.userId) return {invitations:[],error:ctx.error||null};
  const {data,error}=await withSupabaseTimeout(client.rpc('get_pending_coparent_invitations_for_current_user'),6500);
  if(error) throw new Error(safeInvitationErrorMessage(error.message,'تعذر تحميل الدعوات الواردة.'));
  const rows=Array.isArray(data)?data as Array<Record<string,unknown>>:[];
  const seen=new Set<string>();
  return {invitations:rows.slice(0,20).flatMap(row=>{
   if(!row||typeof row!=='object'||!isValidUuid(row.invitation_id)) return [];
   const invitationId=row.invitation_id.trim();
   if(seen.has(invitationId)) return [];
   seen.add(invitationId);
   const expiresMs=typeof row.expires_at==='string'?new Date(row.expires_at).getTime():NaN;
   if(!Number.isFinite(expiresMs)||expiresMs<=Date.now()) return [];
   const invitedMs=typeof row.invited_at==='string'?new Date(row.invited_at).getTime():NaN;
   return [{
    invitationId,
    inviterName:cleanServiceText(row.inviter_name,120)||'ولي الأمر',
    familyName:cleanServiceText(row.family_name,160),
    partnerName:cleanServiceText(row.partner_name,120),
    partnerRole:row.partner_role==='father'?'father':'mother',
    expiresAt:new Date(expiresMs).toISOString(),
    invitedAt:Number.isFinite(invitedMs)&&invitedMs<=Date.now()+5*60*1000?new Date(invitedMs).toISOString():''}];
  }),error:null};
 } catch(e) {return {invitations:[],error:safeInvitationErrorMessage(e,'تعذر تحميل الدعوات الواردة.')};}
}
export async function respondToCoParentInvitation(invitationId:string,accept:boolean,customClient?:SupabaseClient|null):Promise<{accepted:boolean;declined:boolean;restoredAccount:RestoredAuthenticatedAccount|null;error:string|null}> {
 const client=customClient!==undefined?customClient:supabaseClient;
 if(!client) return {accepted:false,declined:false,restoredAccount:null,error:'Supabase client is not initialized.'};
 if(!isValidUuid(invitationId)) return {accepted:false,declined:false,restoredAccount:null,error:'معرّف الدعوة غير صالح.'};
 try {
  const ctx=await resolveVerifiedFamilyContext(client);
  if(!ctx.authenticated||!ctx.userId) throw new Error(ctx.error||'يجب تسجيل الدخول وتأكيد البريد الإلكتروني أولاً.');
  const {data,error}=await withSupabaseTimeout(client.rpc('respond_to_coparent_invitation',{p_invitation_id:invitationId,p_accept:accept}),9000);
  if(error) throw new Error(safeInvitationErrorMessage(error.message,'تعذر الرد على دعوة الأسرة.'));
  const response=data&&typeof data==='object'?data as Record<string,unknown>:{};
  if(accept&&response.accepted===true) {
   const familyId=typeof response.family_id==='string'?response.family_id:null;
   const restored=await restoreAuthenticatedAccountFromSupabase(client);
   if(!familyId||!isValidUuid(familyId)||!restored.restored||restored.verifiedFamilyId!==familyId)
    throw new Error(restored.error||'تم قبول الدعوة، لكن تعذر تحميل مساحة الأسرة.');
   return {accepted:true,declined:false,restoredAccount:restored,error:null};
  }
  if(!accept&&response.declined===true) return {accepted:false,declined:true,restoredAccount:null,error:null};
  throw new Error('لم يتم تحديث حالة الدعوة.');
 } catch(e) {return {accepted:false,declined:false,restoredAccount:null,error:safeInvitationErrorMessage(e,'تعذر الرد على دعوة الأسرة.')};}
}

export async function acceptPendingFamilyInvitationForCurrentUser(
  customClient?: SupabaseClient | null
): Promise<{
  accepted: boolean;
  familyId: string | null;
  restoredAccount: RestoredAuthenticatedAccount | null;
  error: string | null;
}> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) {
    return { accepted: false, familyId: null, restoredAccount: null, error: 'Supabase client is not initialized.' };
  }

  try {
    const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
    if (!verifiedCtx.authenticated || !verifiedCtx.userId) {
      return {
        accepted: false,
        familyId: null,
        restoredAccount: null,
        error: verifiedCtx.error || 'يجب تسجيل الدخول وتأكيد البريد الإلكتروني لقبول دعوة الأسرة.',
      };
    }

    const { data, error } = await withSupabaseTimeout(
      activeClient.rpc('accept_pending_family_invitation_for_current_user'),
      6500
    );
    if (error) throw new Error(safeInvitationErrorMessage(error.message, 'تعذر قبول دعوة الأسرة حالياً.'));

    const response = data && typeof data === 'object'
      ? data as Record<string, unknown>
      : {};
    if (response.accepted !== true) {
      return { accepted: false, familyId: null, restoredAccount: null, error: null };
    }

    const familyId = typeof response.family_id === 'string' && isValidUuid(response.family_id)
      ? response.family_id
      : null;
    if (!familyId) {
      throw new Error('تم قبول الدعوة لكن لم يتم إرجاع معرّف الأسرة الصحيح.');
    }

    const restoredAccount = await restoreAuthenticatedAccountFromSupabase(activeClient);
    if (
      !restoredAccount.restored ||
      !restoredAccount.verifiedFamilyId ||
      restoredAccount.verifiedFamilyId !== familyId
    ) {
      throw new Error(
        restoredAccount.error ||
        'تم قبول الدعوة، لكن تعذرت استعادة بيانات مساحة الأسرة. أعد تسجيل الدخول للمحاولة مرة أخرى.'
      );
    }

    return { accepted: true, familyId, restoredAccount, error: null };
  } catch (err) {
    return {
      accepted: false,
      familyId: null,
      restoredAccount: null,
      error: safeInvitationErrorMessage(err, 'تعذر قبول دعوة الأسرة حالياً.'),
    };
  }
}

/**
 * Truthful Supabase OAuth Sign-In (`signInWithOAuth`):
 * Calls Supabase Auth `signInWithOAuth` for `'google' | 'apple' | 'facebook' | 'azure'`.
 * Never fakes authentication with demo emails or marks the user as signed in if the OAuth
 * provider is disabled in Supabase Dashboard (`external.<provider> = false`).
 */
export async function signInWithOAuthProviderInSupabase(
  provider: 'google' | 'apple' | 'facebook' | 'azure',
  customClient?: SupabaseClient | null
): Promise<{
  initiated: boolean;
  provider: 'google' | 'apple' | 'facebook' | 'azure';
  redirectUrl: string | null;
  errorAr: string | null;
  errorEn: string | null;
}> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) {
    return {
      initiated: false,
      provider,
      redirectUrl: null,
      errorAr: 'خدمة المصادقة السحابية غير متصلة حالياً.',
      errorEn: 'Supabase Auth client is not initialized.',
    };
  }

  try {
    const res = await withSupabaseTimeout(
      activeClient.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: typeof window !== 'undefined' ? window.location?.origin : undefined,
          skipBrowserRedirect: true,
        },
      }),
      3500
    );

    if (res.error) {
      return {
        initiated: false,
        provider,
        redirectUrl: null,
        errorAr: `مزود تسجيل الدخول (${provider}) غير مفعّل في إعدادات Supabase Auth حالياً. يرجى التسجيل أو الدخول بالبريد الإلكتروني وكلمة المرور.`,
        errorEn: `OAuth provider (${provider}) is not enabled right now. Please use Email & Password.`,
      };
    }

    const redirectUrl = (() => {
      // رابط OAuth لازم يكون من مشروع Supabase بتاعنا ومسار authorize
      // نفسه، مش أي HTTPS يرجع من رد ملعوب فيه.
      const safe = safeHttpsUrl(res.data?.url);
      if (!safe) return null;
      try {
        const parsed = new URL(safe);
        const project = new URL(SUPABASE_PROJECT_URL);
        return parsed.origin === project.origin &&
          parsed.pathname === '/auth/v1/authorize'
          ? parsed.href
          : null;
      } catch {
        return null;
      }
    })();

    if (!redirectUrl) {
      return {
        initiated: false,
        provider,
        redirectUrl: null,
        errorAr: `مزود تسجيل الدخول (${provider}) غير مفعّل حالياً في مشروع Supabase. يرجى استخدام البريد الإلكتروني وكلمة المرور.`,
        errorEn: `OAuth provider (${provider}) is not enabled in Supabase Dashboard. Please use Email & Password.`,
      };
    }

    return {
      initiated: true,
      provider,
      redirectUrl,
      errorAr: null,
      errorEn: null,
    };
  } catch (err) {
    const msg = 'OAuth request failed';
    return {
      initiated: false,
      provider,
      redirectUrl: null,
      errorAr: `تعذر الاتصال بمزود تسجيل الدخول (${provider}). يرجى استخدام البريد الإلكتروني وكلمة المرور.`,
      errorEn: `Unable to initiate OAuth with ${provider} right now. Please use Email & Password.`,
    };
  }
}

/**
 * Daily child-life records used by the parent dashboard.
 * Unified with all 14 database-supported record types (`public.child_life_records.record_type`).
 */
export const VALID_CHILD_LIFE_RECORD_TYPES = [
  'sleep_log',
  'education',
  'nutrition',
  'sports',
  'routine',
  'growth_measurement',
  'vaccination',
  'medical_event',
  'milestone',
  'hobby',
  'emotional_social',
  'memory',
  'daily_note',
  'other',
] as const;

export type ChildLifeRecordType = (typeof VALID_CHILD_LIFE_RECORD_TYPES)[number];

/**
 * سجل راجع من القاعدة مش مصدر ثقة كامل: عميل تاني/قديم ممكن يكون
 * خزّن سر في details أو عنوان باتجاهية خادعة. قائمة سماح + تنقية
 * قبل ما يوصل لأي واجهة، وبيانات الأسرة الشرعية بتفضل.
 */
function sanitizeDailyChildLifeRecord(
  row: unknown,
  allowedChildIds?: ReadonlySet<string>,
  verifiedFamilyId?: string
): DailyChildLifeRecord | null {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
  const r = row as Record<string, unknown>;
  if (!isValidUuid(r.id) || !isValidUuid(r.child_id)) return null;
  if (allowedChildIds && !allowedChildIds.has(r.child_id.trim())) return null;
  // فصل الأسرة في النتيجة نفسها، مش اعتمادًا على فلتر الاستعلام/RLS
  // بس: صف أسرة تانية رجع بأي طريق ما يوصلش للواجهة.
  if (
    verifiedFamilyId &&
    (!isValidUuid(r.family_id) || r.family_id.trim().toLowerCase() !== verifiedFamilyId.toLowerCase())
  ) return null;
  const occurredMs = typeof r.occurred_at === 'string' ? new Date(r.occurred_at).getTime() : NaN;
  if (
    !Number.isFinite(occurredMs) ||
    occurredMs > Date.now() + 24 * 60 * 60 * 1000 ||
    occurredMs < Date.now() - 25 * 365.25 * 24 * 60 * 60 * 1000
  ) return null;
  if (!(VALID_CHILD_LIFE_RECORD_TYPES as readonly string[]).includes(String(r.record_type))) return null;
  const cleanText = (value: unknown, max: number) =>
    stripSecretsForLocalPersistence(
      (typeof value === 'string' ? value : '')
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ')
        .slice(0, max)
    );
  const details =
    r.details && typeof r.details === 'object' && !Array.isArray(r.details)
      ? stripSecretsForLocalPersistence(r.details as Record<string, unknown>)
      : {};
  return {
    id: String(r.id),
    child_id: String(r.child_id),
    record_type: r.record_type as ChildLifeRecordType,
    title: cleanText(r.title, 160),
    notes: cleanText(r.notes, 2000),
    occurred_at: new Date(occurredMs).toISOString(),
    details: JSON.stringify(details).length <= 32_000 ? details : {},
  };
}

function sanitizeDailyChildLifeRecords(
  rows: unknown,
  allowedChildIds?: ReadonlySet<string>,
  verifiedFamilyId?: string
): DailyChildLifeRecord[] {
  return (Array.isArray(rows) ? rows : [])
    .slice(0, 500)
    .map((row) => sanitizeDailyChildLifeRecord(row, allowedChildIds, verifiedFamilyId))
    .filter((row): row is DailyChildLifeRecord => row !== null);
}

export interface DailyChildLifeRecord {
  id: string;
  child_id: string;
  record_type: ChildLifeRecordType;
  title: string;
  notes: string;
  occurred_at: string;
  details: Record<string, unknown>;
}

function getZonedDateParts(date: Date, timeZone: string): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
  };
}

function zonedMidnightToUtc(year: number, month: number, day: number, timeZone: string): Date {
  const targetWallTime = Date.UTC(year, month - 1, day);
  let utcGuess = targetWallTime;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(utcGuess));
    const values = Object.fromEntries(parts.map((part) => [part.type, Number(part.value)]));
    const representedWallTime = Date.UTC(
      values.year,
      values.month - 1,
      values.day,
      values.hour,
      values.minute,
      values.second
    );
    utcGuess += targetWallTime - representedWallTime;
  }
  return new Date(utcGuess);
}

export function getLocalDayBoundsIso(date = new Date(), timeZone?: string): { start: string; end: string } {
  const safeDate = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
  date = safeDate;
  if (!timeZone || !isValidTimeZone(timeZone)) {
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    return { start: start.toISOString(), end: end.toISOString() };
  }

  try {
    const { year, month, day } = getZonedDateParts(date, timeZone);
    const nextDay = new Date(Date.UTC(year, month - 1, day + 1));
    const nextYear = nextDay.getUTCFullYear();
    const nextMonth = nextDay.getUTCMonth() + 1;
    const nextDate = nextDay.getUTCDate();
    return {
      start: zonedMidnightToUtc(year, month, day, timeZone).toISOString(),
      end: zonedMidnightToUtc(nextYear, nextMonth, nextDate, timeZone).toISOString(),
    };
  } catch {
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    return { start: start.toISOString(), end: end.toISOString() };
  }
}

export async function fetchDailyChildLifeRecords(
  childRemoteIds: string[],
  date = new Date(),
  customClient?: SupabaseClient | null,
  timeZone?: string
): Promise<{ records: DailyChildLifeRecord[]; error: string | null }> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  // حد واقعي لعدد أطفال الأسرة؛ قائمة أضخم من كده مدخل تالف/ملعوب فيه.
  const ids = [...new Set(childRemoteIds.filter(isValidUuid))].slice(0, 24);
  if (!activeClient) return { records: [], error: 'Supabase client is not initialized.' };
  if (ids.length === 0) return { records: [], error: null };

  try {
    const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
    if (!verifiedCtx.authenticated || !isValidUuid(verifiedCtx.verifiedFamilyId)) {
      return { records: [], error: 'A verified family account is required.' };
    }
    const { start, end } = getLocalDayBoundsIso(date, timeZone);
    const { data, error } = await withSupabaseTimeout(
      activeClient
        .from('child_life_records')
        .select('id,family_id,child_id,record_type,title,notes,occurred_at,details')
        .eq('family_id', verifiedCtx.verifiedFamilyId)
        .in('child_id', ids)
        .gte('occurred_at', start)
        .lt('occurred_at', end)
        .order('occurred_at', { ascending: false })
        .limit(500)
    );
    if (error) throw error;
    return { records: sanitizeDailyChildLifeRecords(data, new Set(ids), verifiedCtx.verifiedFamilyId), error: null };
  } catch {
    return {
      records: [],
      // رسالة قاعدة خام ما توصلش للواجهة.
      error: 'Unable to load today’s child records.',
    };
  }
}

/**
 * Fetch a bounded recent history for recommendation context.
 * The same verified-family check and child_life_records RLS apply; callers
 * pass only the active family's saved child UUIDs.
 */
export async function fetchRecentChildLifeRecords(
  childRemoteIds: string[],
  days = 14,
  customClient?: SupabaseClient | null
): Promise<{ records: DailyChildLifeRecord[]; error: string | null }> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  const ids = [...new Set(childRemoteIds.filter(isValidUuid))].slice(0, 24);
  if (!activeClient) return { records: [], error: 'Supabase client is not initialized.' };
  if (ids.length === 0) return { records: [], error: null };

  try {
    const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
    if (!verifiedCtx.authenticated || !isValidUuid(verifiedCtx.verifiedFamilyId)) {
      return { records: [], error: 'A verified family account is required.' };
    }
    const safeDays = Math.max(1, Math.min(30, Math.floor(days) || 14));
    const since = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await withSupabaseTimeout(
      activeClient
        .from('child_life_records')
        .select('id,family_id,child_id,record_type,title,notes,occurred_at,details')
        .eq('family_id', verifiedCtx.verifiedFamilyId)
        .in('child_id', ids)
        .gte('occurred_at', since)
        .order('occurred_at', { ascending: false })
        .limit(200)
    );
    if (error) throw error;
    return { records: sanitizeDailyChildLifeRecords(data, new Set(ids), verifiedCtx.verifiedFamilyId), error: null };
  } catch {
    return {
      records: [],
      error: 'Unable to load recent child records.',
    };
  }
}

export async function createChildLifeRecord(params: {
  childRemoteId?: string | number | null;
  recordType: ChildLifeRecordType;
  title: string;
  notes?: string;
  details?: Record<string, unknown>;
  occurredAt?: string;
}, customClient?: SupabaseClient | null): Promise<{ record: DailyChildLifeRecord | null; error: string | null }> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) return { record: null, error: 'Supabase client is not initialized.' };
  if (!isValidUuid(params.childRemoteId)) {
    return { record: null, error: 'This child has not been saved to the family database yet.' };
  }
  if (!(VALID_CHILD_LIFE_RECORD_TYPES as readonly string[]).includes(params.recordType)) {
    return { record: null, error: 'نوع السجل غير مدعوم.' };
  }
  const cleanRecordText = (value: string | undefined, maxLength: number) =>
    stripSecretsForLocalPersistence(
      (typeof value === 'string' ? value : '')
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ')
        .trim()
        .slice(0, maxLength)
        .trim()
    );
  const cleanTitle = cleanRecordText(params.title, 160);
  if (!cleanTitle) {
    return { record: null, error: 'عنوان السجل مطلوب قبل الحفظ.' };
  }
  const rawDetails =
    params.details && typeof params.details === 'object' && !Array.isArray(params.details)
      ? params.details
      : {};
  const cleanDetails = stripSecretsForLocalPersistence(rawDetails);
  if (JSON.stringify(cleanDetails).length > 32_000) {
    return { record: null, error: 'تفاصيل السجل كبيرة جدًا للحفظ الآمن.' };
  }
  // نفس بوابة خدمة سجل الحياة: يوم حقيقي (2026-02-31 ما يتدحرجش
  // لمارس) وفي عمر طفل معقول، مش مستقبلي ولا من قرن فات.
  const occurredDatePart = params.occurredAt?.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/);
  const occurredDayReal = !occurredDatePart || (() => {
    const [y, m, d] = [Number(occurredDatePart[1]), Number(occurredDatePart[2]), Number(occurredDatePart[3])];
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const dim = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    return m >= 1 && m <= 12 && d >= 1 && d <= dim;
  })();
  const parsedOccurredAt = params.occurredAt ? new Date(params.occurredAt) : new Date();
  if (
    !occurredDayReal ||
    Number.isNaN(parsedOccurredAt.getTime()) ||
    parsedOccurredAt.getTime() > Date.now() + 24 * 60 * 60 * 1000 ||
    parsedOccurredAt.getTime() < Date.now() - 25 * 365.25 * 24 * 60 * 60 * 1000
  ) {
    return { record: null, error: 'تاريخ السجل غير صالح.' };
  }
  const safeOccurredAt = parsedOccurredAt.toISOString();

  try {
    const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
    if (
      !verifiedCtx.authenticated ||
      !isValidUuid(verifiedCtx.verifiedFamilyId) ||
      !isValidUuid(verifiedCtx.userId)
    ) {
      return { record: null, error: 'A verified family account is required.' };
    }
    const childUuid = String(params.childRemoteId).trim();
    const { data: childRow, error: childError } = await withSupabaseTimeout(
      activeClient.from(SUPABASE_TABLES.CHILDREN)
        .select('id').eq('id', childUuid)
        .eq('family_id', verifiedCtx.verifiedFamilyId).maybeSingle()
    );
    if (childError || !childRow) {
      return { record: null, error: 'Unable to save this child record.' };
    }
    const payload = {
      family_id: verifiedCtx.verifiedFamilyId,
      child_id: childUuid,
      record_type: params.recordType,
      title: cleanTitle,
      notes: cleanRecordText(params.notes, 2000),
      occurred_at: safeOccurredAt,
      details: cleanDetails,
      created_by: verifiedCtx.userId,
    };
    const { data, error } = await withSupabaseTimeout(
      activeClient
        .from('child_life_records')
        .insert(payload)
        .select('id,family_id,child_id,record_type,title,notes,occurred_at,details')
        .single()
    );
    if (error) throw error;
    return { record: sanitizeDailyChildLifeRecord(data, new Set([childUuid]), verifiedCtx.verifiedFamilyId), error: null };
  } catch {
    return {
      record: null,
      error: 'Unable to save this child record.',
    };
  }
}

/**
 * Deletes a child record from `public.children` in Supabase ONLY when:
 * 1. The caller has an active authenticated session.
 * 2. The caller's verified `family_id` owns the child record.
 * 3. `remoteId` is a valid UUID.
 */
export async function deleteChildFromSupabase(
  params: { remoteId?: string | number | null; childName?: string },
  customClient?: SupabaseClient | null
): Promise<{ deleted: boolean; error: string | null }> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) {
    return { deleted: false, error: 'Supabase client is not initialized.' };
  }

  if (!isValidUuid(params.remoteId)) {
    return {
      deleted: false,
      error: 'Delete skipped: child record does not have a remote database UUID.',
    };
  }

  try {
    const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
    if (!verifiedCtx.authenticated || !isValidUuid(verifiedCtx.verifiedFamilyId)) {
      return {
        deleted: false,
        error:
          'Delete blocked: Authenticated session and verified UUID family_id are required.',
      };
    }

    const { error } = await withSupabaseTimeout(
      activeClient
        .from(SUPABASE_TABLES.CHILDREN)
        .delete()
        .eq('id', params.remoteId.trim())
        .eq('family_id', verifiedCtx.verifiedFamilyId)
    );

    if (error) {
      return { deleted: false, error: 'Failed to delete child from Supabase.' };
    }

    return { deleted: true, error: null };
  } catch {
    return {
      deleted: false,
      error: 'Failed to delete child from Supabase.',
    };
  }
}



/* -------------------------------------------------------------------------- */
/* Family homes & child-care schedule API                                     */
/* -------------------------------------------------------------------------- */

export interface FamilyHomeRecord {
  id: string;
  family_id: string;
  label: string;
  country: CountryCode;
  city: string;
  currency: CurrencyCode;
  timezone: string;
  is_primary: boolean;
}

export interface FamilyHomeChildRecord {
  id: string;
  name: string;
  current_home_id: string | null;
}

export interface ParentLocationRecord {
  country: CountryCode;
  city: string;
  currency: CurrencyCode;
  timezone: string;
}

export interface ChildHomeScheduleRecord {
  id: string;
  child_id: string;
  home_id: string;
  schedule_kind: 'weekly' | 'one_time';
  weekday: number | null;
  start_time: string | null;
  end_time: string | null;
  starts_at: string | null;
  ends_at: string | null;
  timezone: string;
  is_active: boolean;
}

async function getVerifiedFamilyHomesContext() {
  if (!supabaseClient) throw new Error('Supabase is not configured.');
  const context = await resolveVerifiedFamilyContext(supabaseClient);
  if (!context.authenticated || !isValidUuid(context.verifiedFamilyId) || !isValidUuid(context.profileUserId)) {
    throw new Error(context.error || 'يجب تسجيل الدخول بحساب موثّق قبل إدارة أماكن الأسرة.');
  }
  return {
    client: supabaseClient,
    familyId: context.verifiedFamilyId,
    profileUserId: context.profileUserId,
    authUserId: context.userId!,
  };
}

/** موعد إقامة واقعي: ISO حقيقي وفي حدود ١٠ سنين حوالين النهاردة. */
function realisticScheduleIso(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const time = new Date(value).getTime();
  const tenYears = 10 * 365.25 * 24 * 60 * 60 * 1000;
  return Number.isFinite(time) && Math.abs(time - Date.now()) <= tenYears
    ? new Date(time).toISOString()
    : null;
}

export async function fetchFamilyHomesWorkspace(): Promise<{
  homes: FamilyHomeRecord[];
  children: FamilyHomeChildRecord[];
  schedules: ChildHomeScheduleRecord[];
  parentLocation: ParentLocationRecord | null;
  error: string | null;
}> {
  try {
    const { client, familyId, profileUserId } = await getVerifiedFamilyHomesContext();
    const [homesRes, childrenRes, schedulesRes, parentLocationRes] = await Promise.all([
      withSupabaseRetry(() => client.from('family_homes')
        .select('id,family_id,label,country,city,currency,timezone,is_primary')
        .eq('family_id', familyId).order('is_primary', { ascending: false }).order('created_at').limit(20)),
      withSupabaseRetry(() => client.from('children')
        .select('id,name,current_home_id').eq('family_id', familyId).order('created_at').limit(24)),
      withSupabaseRetry(() => client.from('child_home_schedules')
        .select('id,child_id,home_id,schedule_kind,weekday,start_time,end_time,starts_at,ends_at,timezone,is_active')
        .eq('family_id', familyId).eq('is_active', true).order('created_at').limit(200)),
      withSupabaseRetry(() => client.from('parent_locations')
        .select('country,city,currency,timezone').eq('user_id', profileUserId).maybeSingle()),
    ]);
    const error = homesRes.error || childrenRes.error || schedulesRes.error || parentLocationRes.error;
    if (error) throw new Error('تعذر إتمام العملية حالياً.');
    const rows = (value: unknown) =>
      (Array.isArray(value) ? value : []).filter(
        (row): row is Record<string, unknown> => Boolean(row && typeof row === 'object')
      );
    const homes: FamilyHomeRecord[] = rows(homesRes.data)
      .filter((row) => isValidUuid(row.id) && row.family_id === familyId)
      .slice(0, 20)
      .map((row) => {
        const country = resolveCountryCode(row.country, 'EG');
        return {
          id: String(row.id),
          family_id: familyId,
          label: cleanServiceText(row.label, 80) || 'منزل',
          country,
          city: cleanServiceText(row.city, 120),
          currency: resolveCurrencyCode(row.currency, country),
          timezone: isValidTimeZone(row.timezone) ? row.timezone.trim() : getCountryTimezone(country),
          is_primary: row.is_primary === true,
        };
      });
    const homeIds = new Set(homes.map((home) => home.id));
    const children: FamilyHomeChildRecord[] = rows(childrenRes.data)
      .filter((row) => isValidUuid(row.id))
      .slice(0, 24)
      .map((row) => ({
        id: String(row.id),
        name: cleanServiceText(row.name, 80) || 'طفل',
        current_home_id:
          isValidUuid(row.current_home_id) && homeIds.has(row.current_home_id.trim())
            ? row.current_home_id.trim()
            : null,
      }));
    const childIds = new Set(children.map((child) => child.id));
    const schedules: ChildHomeScheduleRecord[] = rows(schedulesRes.data)
      .filter((row) =>
        isValidUuid(row.id) &&
        isValidUuid(row.child_id) && childIds.has(row.child_id.trim()) &&
        isValidUuid(row.home_id) && homeIds.has(row.home_id.trim()) &&
        row.is_active === true &&
        (row.schedule_kind === 'weekly' || row.schedule_kind === 'one_time'))
      .slice(0, 200)
      .map((row) => ({
        id: String(row.id),
        child_id: String(row.child_id).trim(),
        home_id: String(row.home_id).trim(),
        schedule_kind: row.schedule_kind as 'weekly' | 'one_time',
        weekday:
          Number.isInteger(row.weekday) && Number(row.weekday) >= 0 && Number(row.weekday) <= 6
            ? Number(row.weekday)
            : null,
        start_time:
          typeof row.start_time === 'string' && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(row.start_time)
            ? row.start_time.slice(0, 5)
            : null,
        end_time:
          typeof row.end_time === 'string' && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(row.end_time)
            ? row.end_time.slice(0, 5)
            : null,
        starts_at: realisticScheduleIso(row.starts_at),
        ends_at:
          realisticScheduleIso(row.ends_at) &&
          (!realisticScheduleIso(row.starts_at) ||
            realisticScheduleIso(row.ends_at)! >= realisticScheduleIso(row.starts_at)!)
            ? realisticScheduleIso(row.ends_at)
            : null,
        timezone: isValidTimeZone(row.timezone) ? row.timezone.trim() : 'UTC',
        is_active: row.is_active === true,
      }));
    const rawLocation = parentLocationRes.data && typeof parentLocationRes.data === 'object'
      ? parentLocationRes.data as Record<string, unknown>
      : null;
    const locationCountry = resolveCountryCode(rawLocation?.country, 'EG');
    return {
      homes,
      children,
      schedules,
      parentLocation: rawLocation
        ? {
            country: locationCountry,
            city: cleanServiceText(rawLocation.city, 120),
            currency: resolveCurrencyCode(rawLocation.currency, locationCountry),
            timezone: isValidTimeZone(rawLocation.timezone)
              ? rawLocation.timezone.trim()
              : getCountryTimezone(locationCountry),
          }
        : null,
      error: null,
    };
  } catch (err) {
    return {
      homes: [],
      children: [],
      schedules: [],
      parentLocation: null,
      error: 'تعذر تحميل أماكن الأسرة.',
    };
  }
}

export async function saveMyParentLocation(params: {
  country: CountryCode;
  city: string;
  currency: CurrencyCode;
  timezone?: string;
}): Promise<{ error: string | null }> {
  try {
    const { client, familyId, profileUserId } = await getVerifiedFamilyHomesContext();
    const safeCountry = resolveCountryCode(params.country, 'EG');
    const { error } = await withSupabaseRetry(() => client.from('parent_locations').upsert({
      user_id: profileUserId,
      family_id: familyId,
      country: safeCountry,
      city: cleanServiceText(params.city, 120) || getDefaultCityForCountry(safeCountry),
      currency: resolveCurrencyCode(params.currency, safeCountry),
      timezone: isValidTimeZone(params.timezone) ? params.timezone.trim() : getCountryTimezone(safeCountry),
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' }));
    return { error: error ? 'تعذر حفظ التغيير حالياً.' : null };
  } catch (err) {
    return { error: 'تعذر حفظ موقع حسابك.' };
  }
}

export async function createFamilyHome(params: {
  label: string;
  country: CountryCode;
  city: string;
  currency: CurrencyCode;
  timezone?: string;
}): Promise<{ home: FamilyHomeRecord | null; error: string | null }> {
  try {
    const { client, familyId, authUserId } = await getVerifiedFamilyHomesContext();
    const safeCountry = resolveCountryCode(params.country, 'EG');
    const label = cleanServiceText(params.label, 80) || 'منزل إضافي';
    const city = cleanServiceText(params.city, 120);
    if (!city) throw new Error('اختَر المدينة أولاً.');
    const { data, error } = await withSupabaseRetry(() => client.from('family_homes').insert({
      family_id: familyId,
      label,
      country: safeCountry,
      city,
      currency: resolveCurrencyCode(params.currency, safeCountry),
      timezone: isValidTimeZone(params.timezone) ? params.timezone.trim() : getCountryTimezone(safeCountry),
      is_primary: false,
      created_by: authUserId,
    }).select('id,family_id,label,country,city,currency,timezone,is_primary').single());
    if (error) throw new Error('تعذر إتمام العملية حالياً.');
    const homeRow = data as Record<string, unknown> | null;
    if (!homeRow || !isValidUuid(homeRow.id) || homeRow.family_id !== familyId) {
      return { home: null, error: 'تعذر إضافة المكان.' };
    }
    return {
      home: {
        id: String(homeRow.id), family_id: familyId, label,
        country: safeCountry, city,
        currency: resolveCurrencyCode(params.currency, safeCountry),
        timezone: isValidTimeZone(params.timezone) ? params.timezone.trim() : getCountryTimezone(safeCountry),
        is_primary: false,
      },
      error: null,
    };
  } catch (err) {
    return { home: null, error: 'تعذر إضافة المكان.' };
  }
}

export async function setChildCurrentHome(params: {
  childId: string;
  homeId: string | null;
}): Promise<{ error: string | null }> {
  try {
    const { client, familyId } = await getVerifiedFamilyHomesContext();
    if (!isValidUuid(params.childId) || (params.homeId !== null && !isValidUuid(params.homeId))) {
      throw new Error('بيانات الطفل أو المنزل غير صالحة.');
    }
    const { data, error } = await withSupabaseRetry(() => client.from('children')
      .update({ current_home_id: params.homeId, updated_at: new Date().toISOString() })
      .eq('id', params.childId).eq('family_id', familyId).select('id').maybeSingle());
    if (error) throw new Error('تعذر إتمام العملية حالياً.');
    if (!data) throw new Error('لم يتم تحديث مكان الطفل. تحقق من صلاحيات الحساب.');
    return { error: null };
  } catch (err) {
    return { error: 'تعذر تحديث مكان الطفل.' };
  }
}

export async function createChildHomeWeeklySchedule(params: {
  childId: string;
  homeId: string;
  weekday: number;
  startTime: string;
  endTime: string;
  timezone: string;
}): Promise<{ schedule: ChildHomeScheduleRecord | null; error: string | null }> {
  try {
    const { client, familyId, authUserId } = await getVerifiedFamilyHomesContext();
    if (!isValidUuid(params.childId) || !isValidUuid(params.homeId)) throw new Error('اختَر الطفل والمنزل.');
    if (!Number.isInteger(params.weekday) || params.weekday < 0 || params.weekday > 6) throw new Error('اليوم المحدد غير صالح.');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(params.startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(params.endTime) || params.startTime === params.endTime) {
      throw new Error('حدد وقت بداية ونهاية صحيحين.');
    }
    if (!isValidTimeZone(params.timezone)) throw new Error('المنطقة الزمنية غير صالحة.');
    const { data, error } = await withSupabaseRetry(() => client.from('child_home_schedules').insert({
      family_id: familyId,
      child_id: params.childId,
      home_id: params.homeId,
      schedule_kind: 'weekly',
      weekday: params.weekday,
      start_time: params.startTime,
      end_time: params.endTime,
      timezone: params.timezone.trim(),
      is_active: true,
      created_by: authUserId,
    }).select('id,child_id,home_id,schedule_kind,weekday,start_time,end_time,timezone,is_active').single());
    if (error) throw new Error('تعذر إتمام العملية حالياً.');
    const scheduleRow = data as Record<string, unknown> | null;
    if (!scheduleRow || !isValidUuid(scheduleRow.id)) {
      return { schedule: null, error: 'تعذر حفظ جدول الإقامة.' };
    }
    return {
      schedule: {
        id: String(scheduleRow.id),
        child_id: params.childId, home_id: params.homeId,
        schedule_kind: 'weekly', weekday: params.weekday,
        start_time: params.startTime, end_time: params.endTime,
        starts_at: null, ends_at: null,
        timezone: params.timezone.trim(), is_active: true,
      },
      error: null,
    };
  } catch (err) {
    return { schedule: null, error: 'تعذر حفظ جدول الإقامة.' };
  }
}

export async function deleteChildHomeSchedule(scheduleId: string): Promise<{ error: string | null }> {
  try {
    const { client, familyId } = await getVerifiedFamilyHomesContext();
    if (!isValidUuid(scheduleId)) throw new Error('معرّف الجدول غير صالح.');
    const { error } = await withSupabaseRetry(() => client.from('child_home_schedules')
      .delete().eq('id', scheduleId).eq('family_id', familyId));
    return { error: error ? 'تعذر حفظ التغيير حالياً.' : null };
  } catch (err) {
    return { error: 'تعذر حذف الموعد.' };
  }
}

// ============================================================================
// Private Family Storage Helpers (`family-media` bucket, RLS-scoped by family UUID)
// ============================================================================

export const FAMILY_MEDIA_BUCKET = 'family-media' as const;
export const MAX_FAMILY_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_FAMILY_MEDIA_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
] as const;

export function validateFamilyStorageObjectPath(
  objectPath: string,
  verifiedFamilyId: string | null | undefined
): { valid: boolean; normalizedPath: string | null; error: string | null } {
  if (!isValidUuid(verifiedFamilyId)) {
    return {
      valid: false,
      normalizedPath: null,
      error: 'Storage access denied: A verified family UUID is required.',
    };
  }

  const cleanFamilyId = verifiedFamilyId.trim();
  const trimmedPath = typeof objectPath === 'string' ? objectPath.trim() : '';
  if (!trimmedPath) {
    return {
      valid: false,
      normalizedPath: null,
      error: 'Storage access denied: Object path cannot be empty.',
    };
  }

  if (
    trimmedPath.length > 1024 ||
    trimmedPath.startsWith('/') ||
    trimmedPath.includes('..') ||
    trimmedPath.includes('//') ||
    trimmedPath.includes('\\') ||
    /[%?#\s\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/.test(trimmedPath)
  ) {
    return {
      valid: false,
      normalizedPath: null,
      error: 'Storage access denied: Invalid or unsafe storage path.',
    };
  }

  const segments = trimmedPath.split('/');
  if (segments.length < 2 || segments.length > 8 || segments.some((seg) => !seg || seg === '.' || seg !== seg.trim())) {
    return {
      valid: false,
      normalizedPath: null,
      error:
        'Storage access denied: Path must follow <family_id>/<category_or_child>/<filename>.',
    };
  }

  const folderFamilyId = segments[0].trim();
  if (!isValidUuid(folderFamilyId) || folderFamilyId !== cleanFamilyId) {
    return {
      valid: false,
      normalizedPath: null,
      error:
        'Cross-family storage access denied: Object path does not belong to the authenticated family.',
    };
  }

  return {
    valid: true,
    normalizedPath: trimmedPath,
    error: null,
  };
}

export async function uploadFamilyPrivateMediaToStorage(
  params: {
    objectPath: string;
    fileBody: Blob | Uint8Array | ArrayBuffer;
    contentType: string;
    byteLength?: number;
    upsert?: boolean;
  },
  customClient?: SupabaseClient | null
): Promise<{
  uploaded: boolean;
  path: string | null;
  error: string | null;
}> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) {
    return { uploaded: false, path: null, error: 'Supabase client is not initialized.' };
  }

  const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
  if (!verifiedCtx.authenticated || !isValidUuid(verifiedCtx.verifiedFamilyId)) {
    return {
      uploaded: false,
      path: null,
      error:
        verifiedCtx.error ||
        'Storage upload blocked: Active authenticated session and verified family membership are required.',
    };
  }

  const pathCheck = validateFamilyStorageObjectPath(
    params.objectPath,
    verifiedCtx.verifiedFamilyId
  );
  if (!pathCheck.valid || !pathCheck.normalizedPath) {
    return {
      uploaded: false,
      path: null,
      error: pathCheck.error || 'Invalid family storage path.',
    };
  }

  const cleanMime = (params.contentType || '').trim().toLowerCase();
  if (
    !ALLOWED_FAMILY_MEDIA_MIME_TYPES.includes(
      cleanMime as (typeof ALLOWED_FAMILY_MEDIA_MIME_TYPES)[number]
    )
  ) {
    return {
      uploaded: false,
      path: null,
      error: 'Storage upload blocked: Unsupported media type.',
    };
  }

  // الحجم الفعلي من الجسم نفسه؛ byteLength من المستدعي ما يصغّرش ملف كبير.
  const detectedSize =
    params.fileBody instanceof Blob
      ? params.fileBody.size
      : params.fileBody instanceof Uint8Array
      ? params.fileBody.byteLength
      : params.fileBody instanceof ArrayBuffer
      ? params.fileBody.byteLength
      : 0;

  if (
    !Number.isSafeInteger(detectedSize) ||
    detectedSize <= 0 ||
    detectedSize > MAX_FAMILY_MEDIA_BYTES ||
    (params.byteLength !== undefined && params.byteLength !== detectedSize)
  ) {
    return {
      uploaded: false,
      path: null,
      error: 'Storage upload blocked: File size must be between 1 byte and 10 MB.',
    };
  }

  try {
    const { data, error } = await activeClient.storage
      .from(FAMILY_MEDIA_BUCKET)
      .upload(pathCheck.normalizedPath, params.fileBody, {
        contentType: cleanMime,
        upsert: Boolean(params.upsert),
      });

    if (error) {
      return { uploaded: false, path: null, error: 'Failed to upload private family media.' };
    }

    return {
      uploaded: true,
      path: pathCheck.normalizedPath,
      error: null,
    };
  } catch (err) {
    return {
      uploaded: false,
      path: null,
      error: 'Failed to upload private family media.',
    };
  }
}

export async function createFamilyPrivateMediaSignedUrl(
  params: {
    objectPath: string;
    expiresInSeconds?: number;
  },
  customClient?: SupabaseClient | null
): Promise<{
  signedUrl: string | null;
  error: string | null;
}> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) {
    return { signedUrl: null, error: 'Supabase client is not initialized.' };
  }

  const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
  if (!verifiedCtx.authenticated || !isValidUuid(verifiedCtx.verifiedFamilyId)) {
    return {
      signedUrl: null,
      error:
        verifiedCtx.error ||
        'Storage read blocked: Active authenticated session and verified family membership are required.',
    };
  }

  const pathCheck = validateFamilyStorageObjectPath(
    params.objectPath,
    verifiedCtx.verifiedFamilyId
  );
  if (!pathCheck.valid || !pathCheck.normalizedPath) {
    return {
      signedUrl: null,
      error: pathCheck.error || 'Invalid family storage path.',
    };
  }

  const requestedExpiry =
    typeof params.expiresInSeconds === 'number' && Number.isFinite(params.expiresInSeconds)
      ? Math.trunc(params.expiresInSeconds)
      : 3600;
  // رابط وسيط طفل خاص عمره ساعة بالكتير، مش يوم كامل.
  const boundedExpiry = Math.min(Math.max(requestedExpiry, 60), 3600);

  try {
    const { data, error } = await activeClient.storage
      .from(FAMILY_MEDIA_BUCKET)
      .createSignedUrl(pathCheck.normalizedPath, boundedExpiry);

    const safeSignedUrl = !error ? safeHttpsUrl(data?.signedUrl) : undefined;
    let signedOriginOk = false;
    try {
      signedOriginOk = Boolean(
        safeSignedUrl &&
        new URL(safeSignedUrl).origin === new URL(SUPABASE_PROJECT_URL).origin
      );
    } catch {
      signedOriginOk = false;
    }
    if (!safeSignedUrl || !signedOriginOk) {
      return {
        signedUrl: null,
        error: 'Failed to generate signed URL for private family media.',
      };
    }

    return {
      signedUrl: safeSignedUrl,
      error: null,
    };
  } catch (err) {
    return {
      signedUrl: null,
      error: 'Failed to generate signed URL.',
    };
  }
}

export async function deleteFamilyPrivateMediaFromStorage(
  objectPath: string,
  customClient?: SupabaseClient | null
): Promise<{
  deleted: boolean;
  error: string | null;
}> {
  const activeClient = customClient !== undefined ? customClient : supabaseClient;
  if (!activeClient) {
    return { deleted: false, error: 'Supabase client is not initialized.' };
  }

  const verifiedCtx = await resolveVerifiedFamilyContext(activeClient);
  if (!verifiedCtx.authenticated || !isValidUuid(verifiedCtx.verifiedFamilyId)) {
    return {
      deleted: false,
      error:
        verifiedCtx.error ||
        'Storage delete blocked: Active authenticated session and verified family membership are required.',
    };
  }

  const pathCheck = validateFamilyStorageObjectPath(
    objectPath,
    verifiedCtx.verifiedFamilyId
  );
  if (!pathCheck.valid || !pathCheck.normalizedPath) {
    return {
      deleted: false,
      error: pathCheck.error || 'Invalid family storage path.',
    };
  }

  try {
    const { error } = await activeClient.storage
      .from(FAMILY_MEDIA_BUCKET)
      .remove([pathCheck.normalizedPath]);

    if (error) {
      return { deleted: false, error: 'Failed to delete private family media.' };
    }

    return { deleted: true, error: null };
  } catch (err) {
    return {
      deleted: false,
      error: 'Failed to delete private family media.',
    };
  }
}

