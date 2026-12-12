import {
  COUNTRY_CITIES_MAP,
  CountryCode,
  CurrencyCode,
  DEFAULT_SEED,
  FamilySpaceState,
  STORAGE_KEY,
  findNearestCityByCoords,
  getSuggestedCurrencyForCountry,
  normalizeAppData,
} from '../domain/familySpaceCore';

/**
 * دفاع أخير قبل أي حفظ/تصدير محلي: حالة الأسرة ممكن تتلوث بحقول إضافية
 * (community/chat/parentAccounts بتعدي كما هي في normalize)، فأي مفتاح
 * شكله سر — كلمة سر/OTP/توكن/مفتاح/بطاقة — يتشال قبل ما يوصل للجهاز أو
 * لملف النسخة الاحتياطية. وكمان مفاتيح prototype pollution.
 */
const SECRET_KEY_NAMES = new Set([
  'password', 'passwd', 'pwd', 'otp', 'otpcode', 'verificationcode',
  'sessiontoken', 'accesstoken', 'refreshtoken', 'idtoken', 'token',
  'apikey', 'secret', 'clientsecret', 'authorization', 'authheader',
  'cardnumber', 'cardno', 'cvv', 'cvc', 'cvv2', 'pin', 'pincode', 'cardpin',
  'passcode', 'passphrase', 'securitycode', 'recoverycode', 'backupcode',
  'seedphrase', 'mnemonic', 'iban', 'swiftcode', 'routingnumber',
  'bankaccount', 'accountnumber',
  'privatekey', 'encryptionkey', 'signingkey', 'cookie', 'bearer',
  'sessionid', 'sessionkey', 'servicerolekey', 'auth', 'session', 'credentials',
  '__proto__', 'constructor', 'prototype',
]);

/** قيم سرية عالية الثقة حتى لو اتحطت تحت مفتاح بريء زي note. */
const SECRET_VALUE_PATTERN =
  /(?:\bsk-[A-Za-z0-9_-]{16,}|\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}|\bwhsec_[A-Za-z0-9]{16,}|\bglpat-[A-Za-z0-9_-]{16,}|\bhf_[A-Za-z0-9]{20,}|\bnpm_[A-Za-z0-9]{20,}|\b(?:xai|gsk)_[A-Za-z0-9_-]{20,}|\bghp_[A-Za-z0-9]{20,}|\bgithub_pat_[A-Za-z0-9_]{20,}|\bAKIA[A-Z0-9]{16}|\bsbp_[A-Za-z0-9_-]{20,}|\bsb_secret_[A-Za-z0-9_-]{10,}|\bxox[baprs]-[A-Za-z0-9-]{10,}|\bAIza[0-9A-Za-z_-]{35}|\bGOCSPX-[A-Za-z0-9_-]{20,}|\bya29\.[A-Za-z0-9_-]{20,}|\bshpat_[A-Za-z0-9]{20,}|\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}|\bdop_v1_[A-Za-z0-9]{20,}|\bpypi-[A-Za-z0-9_-]{20,}|\b\d{8,10}:AA[A-Za-z0-9_-]{30,}|-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|\bbearer\s+[A-Za-z0-9._-]{12,}|\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}|\b[A-Za-z]{2}\d{2}(?:[ -]?[A-Za-z0-9]{4}){3,7}(?:[ -]?[A-Za-z0-9]{1,3})?\b|\b[a-z][a-z0-9+.-]*:\/\/[^\s/@:]+:[^\s/@:]*[A-Za-z][^\s/@:]*@|\bbasic\s+[A-Za-z0-9+/]{12,}={0,2}(?![A-Za-z0-9+/=])|hooks\.slack\.com\/services\/[A-Za-z0-9/]{20,}|discord(?:app)?\.com\/api\/webhooks\/\d{10,}\/[A-Za-z0-9_-]{20,}|\bAccountKey=[A-Za-z0-9+/=]{20,}|[?&#](?:access[_-]?token|refresh[_-]?token|id[_-]?token|api[_-]?key|apikey|client[_-]?secret|password|passwd|secret|auth[_-]?token|session[_-]?token)=[A-Za-z0-9._~-]{8,}|[?&#]token=[A-Za-z0-9._~-]{16,}|\bauthorization\s*:\s*(?!(?:required|optional|missing)\b)\S{8,}|\b(?:set-cookie|cookie)\s*:\s*[^=\s;]+=[^;\s]{8,}|\b(?:sessionid|session_id|auth_token|access_token)=[A-Za-z0-9._~-]{12,})/i;
// مرحلة ١٧: رابط webhook (Slack/Discord) وAccountKey في سلسلة اتصال
// بيانات اعتماد كاملة بذاتها، زي التوكن بالظبط — رابط قناة/مساحة
// عمل عادي من غير مسار webhook يفضل.

/**
 * سر مكتوب في نص حر تحت مفتاح بريء («password is …» / «رمز التحقق
 * ٤٨٢٩١٣»): التسمية مع قيمة فعلية (رقم، أو قيمة طويلة بعد علامة
 * إسناد) تتشال، لكن كلام عن السر من غير قيمة («كلمة السر عند ماما» /
 * «password is required») يفضل زي ما هو.
 */
// مرحلة ١٦: بيانات دخول مضمّنة في رابط (user:pass@host — كلمة السر
// فيها حرف عشان منفذ رقمي في رابط شرعي ما يتاكلش) وBasic auth بقيمة
// base64 طويلة، نفس خطورة Bearer بالظبط.
const LABELED_SECRET_VALUE_PATTERN =
  /(?:\b(?:password|passwd|pwd|passcode|pin(?:\s+code)?|otp|verification\s+code|api\s+key|secret\s+key|access\s+token)\b|باسورد|كلمة\s+السر|كلمه\s+السر|كلمة\s+المرور|كلمه\s+المرور|رمز\s+التحقق|كود\s+التحقق|الرقم\s+السري)\s*(?:is|:|=|هي|هو)?\s*(?:[0-9٠-٩۰-۹]{4,8}\b|\S*\d\S*)/i;
const LABELED_SECRET_ASSIGNMENT_PATTERN =
  /(?:\b(?:password|passwd|pwd|passcode|api\s+key|secret\s+key|access\s+token)\b|باسورد|كلمة\s+السر|كلمه\s+السر|كلمة\s+المرور|كلمه\s+المرور)\s*(?:is|:|=|هي|هو)\s*\S{12,}/i;
// «password: sunflower» إسناد صريح بعلامة :/= قيمة قصيرة من غير رقم —
// غير «password is required» كلام. قيم الكلام الشائعة بعد العلامة مستثناة.
const LABELED_SECRET_COLON_PATTERN =
  /(?:[\"']?\b(?:password|passwd|pwd|passcode|pin(?:\s+code)?|otp|verification\s+code|one[-\s]?time\s+code|api\s+key|secret\s+key|access\s+token)\b[\"']?|باسورد|كلمة\s+السر|كلمه\s+السر|كلمة\s+المرور|كلمه\s+المرور|رمز\s+التحقق|كود\s+التحقق|رمز\s+الدخول|كود\s+الدخول|الرقم\s+السري)\s*[:=]\s*[\"']?(?![\"']?(?:required|optional|missing|changed|expired|invalid|incorrect|مطلوبة|مطلوب|اختيارية)\b)\S{6,}/i;
// مرحلة ١٧: «OTP: abcdef»/«رمز التحقق: abcdef» إسناد صريح زي
// «password: …» بالظبط — القيمة الحرفية كانت بتعدي لأن نمط القيمة
// كان بيدوّر على رقم بس.

// مرحلة ١٨: «password is sunflower»/«كلمة السر هي شمسية»/«otp is
// abcdef» قيمة معنونة من غير رقم ولا علامة إسناد كانت بتعدي.
// كلام عن السر (required/very strong/a secret/قوية) مستثنى بكلماته.
const LABELED_SECRET_IS_PATTERN =
  /(?:\b(?:password|passwd|pwd|passcode|pin(?:\s+code)?|otp|verification\s+code|one[-\s]?time\s+code|api\s+key|secret\s+key|access\s+token)\b|باسورد|كلمة\s+السر|كلمه\s+السر|كلمة\s+المرور|كلمه\s+المرور|رمز\s+التحقق|كود\s+التحقق|رمز\s+الدخول|كود\s+الدخول|الرقم\s+السري)\s+(?:is|هو|هي)\s+(?!(?:required|optional|missing|changed|expired|invalid|incorrect|strong|weak|secret|important|very|too|not|never|always|coming|arriving|ready|wrong|correct|same|different|مطلوبة|مطلوب|اختيارية|قوية|قوي|ضعيفة|ضعيف|مهمة|مهم|سرية|سري)(?:\s|$))\S{3,}/i;

/**
 * رقم بطاقة دفع تحت مفتاح بريء: تجميع ٤-٤-٤ أو ١٥/١٦ رقمًا متصلًا
 * يبدأ ببادئة بطاقة، ولازم يعدّي Luhn — فباركود ١٣ رقمًا ورقم طلب
 * عادي وتليفون الأسرة ما يتاكلوش.
 */
function containsPaymentCardNumber(value: string): boolean {
  const normalized = value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  // فواصل النقطة/الشرطة السفلية نفس التجميع (4111.1111.1111.1111)؛
  // Luhn وطول ١٥-١٩ بيحموا عناوين IP وأرقام الإصدارات من الحذف.
  const candidates = normalized.match(/\b\d{4}(?:[ ._\r\n-]\d{4}){2,3}(?:[ ._\r\n-]\d{1,4})?\b|\b\d{4}[ -]\d{6}[ -]\d{5}\b|\b[3456]\d{14,18}\b/g) ?? [];
  return candidates.some((candidate) => {
    const digits = candidate.replace(/\D/g, '');
    if (digits.length < 15 || digits.length > 19) return false;
    let sum = 0;
    for (let i = 0; i < digits.length; i += 1) {
      let digit = Number(digits[digits.length - 1 - i]);
      if (i % 2 === 1) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
    }
    return sum % 10 === 0;
  });
}
// ملحوظة: البريد/التليفون قيم مشروعة في حالة الأسرة (حسابات الأهل
// وعنوان الشحن) فمش بتتشال كقيم — الحماية هنا للمفاتيح السرية
// والقيم عالية الثقة (توكن/مفتاح/آيبان) بس.

/**
 * مفاتيح سرية عربية: التطبيع اللاتيني فوق بيمسح العربي كله فيبقى
 * «كلمة_السر» مفتاحًا فاضيًا يعدّي. هنا بنطبّع العربي (همزات/تاء
 * مربوطة/تشكيل) ونقارن عبارات مركبة — مش «سر» لوحدها كجزء من كلمة،
 * عشان «أسرة/اسم_الأسرة» و«مفتاح_البيت» ما يتاكلوش.
 */
const ARABIC_SECRET_KEY_PHRASES = [
  'كلمهالسر', 'كلمهسر', 'كلماتالسر', 'كلمهالمرور', 'باسورد', 'توكن',
  'الرقمالسري', 'رقمسري', 'رمزالتحقق', 'كودالتحقق', 'رمزسري', 'كودسري',
  'رمزالامان', 'كودالامان', 'مفتاحسري', 'المفتاحالسري', 'مفتاحالوصول',
  'مفتاحapi', 'بياناتالبطاقه', 'رقمالبطاقه', 'رقمبطاقه', 'بطاقهايتمان',
  'بياناتالدخول', 'بياناتتسجيلالدخول',
  // مرحلة ثامنة: حساب بنكي بصيغه اليومية — «حساب» لوحده (حساب الأسرة)
  // و«بنك» لوحده (لعبة/قصة) ما يتمسكوش.
  'حساببنكي', 'الحسابالبنكي', 'رقمالحسابالبنكي', 'بياناتبنكيه',
  'بياناتالبنك', 'رقمايبان', 'الايبان',
  // مرحلة ١٥: صيغ يومية تانية — «رمز/كود الدخول» و«بيانات الدفع»
  // و«مفتاح التشفير/الخاص»؛ «مفتاح البيت» و«بيانات الأسرة» يفضلوا.
  'رمزالدخول', 'كودالدخول', 'بياناتالدفع', 'مفتاحالتشفير',
  'المفتاحالخاص', 'مفتاحخاص',
];

function isArabicSecretKey(key: string): boolean {
  const joined = key
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىی]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^a-z0-9\u0600-\u06ff]/g, '');
  if (!joined) return false;
  if (joined === 'سر' || joined === 'السر' || joined === 'اسرار' || joined === 'الاسرار') {
    return true;
  }
  return ARABIC_SECRET_KEY_PHRASES.some((phrase) => joined.includes(phrase));
}

/**
 * مفتاح مركّب بحدود كلماته (otp_value / cardNumberValue / cvvCode):
 * المقارنة بالمفتاح المدمج كله بتفوّت أي لاحقة بعد الكلمة السرية،
 * والبحث الجزئي الأعمى بياكل مفاتيح شرعية (pinboard / tokenCount /
 * rewardTokens / cookieConsent / sessionNotes). فبنفك المفتاح
 * لمقاطع camelCase/فواصل ونقارن مقاطع وأزواجًا معروفة بس.
 */
function isSecretKeyBySegments(key: string): boolean {
  const segments = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  if (segments.length === 0) return false;
  const alwaysSecret = new Set([
    'cvv', 'cvc', 'iban', 'bearer', 'password', 'passwd', 'pwd',
    'secret', 'passcode', 'passphrase', 'credentials', 'mnemonic',
  ]);
  if (segments.some((segment) => alwaysSecret.has(segment))) return true;
  const pairs = new Set([
    'card number', 'card no', 'card cvv', 'card cvc', 'card pin',
    'pin code', 'pin value', 'pin number',
    'api key', 'private key', 'encryption key', 'signing key',
    'session cookie', 'session id', 'session key', 'session token', 'session value',
    'auth token', 'auth cookie', 'auth header', 'auth value',
    'access token', 'refresh token', 'id token', 'token value',
    'verification code', 'security code', 'recovery code', 'backup code',
    'account number', 'routing number', 'swift code', 'cookie value',
    'otp value', 'otp code', 'otp number', 'otp digits', 'otp pin',
    // مرحلة ١٦: أكواد دخول/تحقق ثنائي وpass بعد سياق دخول —
    // boardingPass/gamePass/discountCode شرعية تفضل.
    'auth code', 'login code', 'mfa code', 'totp code', 'factor code',
    'user pass', 'login pass', 'account pass', 'wifi pass',
    // مرحلة ١٧: مركّبات كانت بتعدي بلاحقة (seedPhraseValue/
    // bankAccountValue/oneTimeCode/masterKey/recoveryPhrase) —
    // familyAccount/homeKey/gardenSeed شرعية تفضل.
    'seed phrase', 'recovery phrase', 'wallet seed', 'bank account',
    'time code', 'master key',
  ]);
  for (let i = 0; i + 1 < segments.length; i += 1) {
    if (pairs.has(`${segments[i]} ${segments[i + 1]}`)) return true;
  }
  const last = segments[segments.length - 1];
  // otp/pin/token في آخر المفتاح قيمة سرية؛ قبلها وصف (otpVerified /
  // tokenCount) علم/عدّاد شرعي يفضل.
  return last === 'otp' || last === 'pin' || last === 'token' || last === 'cookie';
}


/**
 * مفتاح سرّي متنكّر (passw0rd / p@ssword / حرف سيريلي شبيه): طيّ
 * leet/homoglyph للمقارنة بس، فالمفتاح الشرعي (address1) ما يتأثرش —
 * المقارنة على كلمات سرية كاملة/مضمّنة معروفة بس.
 */
const HOMOGLYPH_FOLD: Record<string, string> = {
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x',
  'і': 'i', 'ј': 'j', 'ѕ': 's', 'һ': 'h', 'α': 'a', 'ο': 'o', 'ρ': 'p',
  'τ': 't', 'υ': 'u', 'χ': 'x', 'ι': 'i', 'κ': 'k', 'ν': 'v',
};
function isFoldedSecretKey(key: string): boolean {
  const folded = key
    .toLowerCase()
    .replace(/./gu, (ch) => HOMOGLYPH_FOLD[ch] ?? ch)
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/!/g, 'i')
    .replace(/0/g, 'o')
    .replace(/3/g, 'e')
    .replace(/[^a-z]/g, '');
  return (
    SECRET_KEY_NAMES.has(folded) ||
    folded.includes('password') ||
    folded.includes('passcode') ||
    folded.includes('passphrase') ||
    folded.includes('apikey')
  );
}

/** بطاقة دفع كرقم JSON تحت مفتاح بريء: ١٥-١٩ رقمًا، بادئة بطاقة، وLuhn. */
function isNumericPaymentCard(value: number): boolean {
  if (!Number.isSafeInteger(value) || value <= 0) return false;
  const digits = String(value);
  return /^[3456]\d{14,18}$/.test(digits) && containsPaymentCardNumber(digits);
}

/**
 * مرحلة ١٩: الكشف على نسخة مطبّعة كمان — حرف خفي جوه التسمية
 * (pass\u200bword) أو تشكيل/تطويل عربي (كلمةُ السرِّ/كلمــة السر)
 * أو عرض كامل (ｐａｓｓｗｏｒｄ：) ما يخفيش سر معنون. التطبيع للكشف
 * بس؛ النص الشرعي بيرجع بأصله زي ما هو.
 */
function isSecretText(value: string): boolean {
  const normalized = value
    .normalize('NFKC')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/[ً-ٰٟـ]/g, '');
  const check = (text: string) =>
    SECRET_VALUE_PATTERN.test(text) ||
    LABELED_SECRET_VALUE_PATTERN.test(text) ||
    LABELED_SECRET_ASSIGNMENT_PATTERN.test(text) ||
    LABELED_SECRET_COLON_PATTERN.test(text) ||
    LABELED_SECRET_IS_PATTERN.test(text) ||
    containsPaymentCardNumber(text);
  return check(value) || (normalized !== value && check(normalized));
}

// مرحلة ١٨: حد إجمالي للعقد فوق حد العمق — مصفوفة/كائن بمئات آلاف
// العناصر جوه حد الأحرف كان بيجمّد التنقية ثواني عند كل حفظ/قراءة.
// ٥٠ ألف عقدة أضعاف حالة أسرة شرعية كاملة، والزيادة بتتقطع من الآخر.
const MAX_STRIP_NODES = 50_000;

export function stripSecretsForLocalPersistence<T>(
  value: T,
  depth = 0,
  budget: { remaining: number } = { remaining: MAX_STRIP_NODES }
): T {
  // عمق متطرف من تخزين تالف/ملعوب فيه ما يعملش stack overflow.
  if (depth > 64 || budget.remaining <= 0) return undefined as T;
  budget.remaining -= 1;
  if (typeof value === 'number') return (isNumericPaymentCard(value) ? 0 : value) as T;
  if (typeof value === 'string') {
    return (isSecretText(value) ? '' : value) as T;
  }
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const item of value) {
      if (budget.remaining <= 0) break;
      out.push(stripSecretsForLocalPersistence(item, depth + 1, budget));
    }
    return out as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (budget.remaining <= 0) break;
      // شيل كل الفواصل: api_key وotp-code وcard.number نفس المفاتيح السرية.
      const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
      // مرحلة ١٩: السر ممكن يكون المفتاح نفسه ({"sk-…": …})، ومفتاح
      // أطول من ٢٥٦ حرف مش اسم حقل شرعي — حد عقد/حجم فوق حد العقد.
      if (key.length > 256 || isSecretText(key)) continue;
      if (
        SECRET_KEY_NAMES.has(normalizedKey) ||
        SECRET_KEY_NAMES.has(key.toLowerCase()) ||
        isSecretKeyBySegments(key) ||
        isArabicSecretKey(key) ||
        isFoldedSecretKey(key) ||
        normalizedKey.endsWith('token') ||
        normalizedKey.endsWith('otp') ||
        normalizedKey.includes('password') ||
        normalizedKey.includes('secret') ||
        normalizedKey.includes('apikey') ||
        normalizedKey.includes('passcode') ||
        normalizedKey.includes('passphrase') ||
        normalizedKey.includes('backupcode') ||
        normalizedKey.includes('recoverycode') ||
        normalizedKey.includes('securitycode') ||
        normalizedKey.endsWith('iban') ||
        normalizedKey.includes('privatekey') ||
        // accessTokenValue/otpCodeValue: اللاحقة مش لازم تكون آخر المفتاح.
        // «token» لوحدها مش includes عشان نقاط/عملات لعب مشروعة ما تتاكلش.
        normalizedKey.includes('accesstoken') ||
        normalizedKey.includes('refreshtoken') ||
        normalizedKey.includes('sessiontoken') ||
        normalizedKey.includes('idtoken') ||
        normalizedKey.includes('otpcode') ||
        normalizedKey.includes('verificationcode')
      ) continue;
      out[key] = stripSecretsForLocalPersistence(entry, depth + 1, budget);
    }
    return out as T;
  }
  return value;
}

/**
 * حد قراءة الحالة المحفوظة: نص أضخم من كده على الجهاز تالف/ملعوب
 * فيه، ما يتفكش JSON ولا يدخل التطبيع — ونسيبه مكانه من غير مسح
 * (الرجوع لحالة ذاكرة بس)، زي فشل الفك بالظبط.
 */
export const MAX_PERSISTED_FAMILY_STATE_CHARS = 4_000_000;

function parseStoredFamilyCandidate(saved: string): Record<string, unknown> | null {
  if (saved.length > MAX_PERSISTED_FAMILY_STATE_CHARS) return null;
  const parsed = JSON.parse(saved);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const candidate =
    parsed.appState && typeof parsed.appState === 'object' && !Array.isArray(parsed.appState)
      ? (parsed.appState as Record<string, unknown>)
      : (parsed as Record<string, unknown>);
  return stripSecretsForLocalPersistence(candidate);
}

export function loadPersistedFamilyState(): FamilySpaceState {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && saved.trim()) {
        const candidate = parseStoredFamilyCandidate(saved);
        // المفتاح القديم مش مربوط بأسرة موثقة: verifiedFamilyId اللي فيه
        // مجرد نص على الجهاز، مش إثبات ملكية — ما يرجعش كأنه موثّق.
        if (candidate) return normalizeAppData({ ...candidate, verifiedFamilyId: null });
      }
    }
  } catch {
    // Do not overwrite or delete localStorage on parse failure; fall back in memory only
  }
  return normalizeAppData(DEFAULT_SEED);
}

export const loadFamilySpaceState = loadPersistedFamilyState;

/**
 * حد القراءة نفسه حد الكتابة: حالة أضخم منه لو اتكتبت هتدهس النسخة
 * السليمة بنسخة القراءة بترفضها أصلًا — فما تتكتبش، والقديمة تفضل.
 */
function serializeFamilyStateForStorage(
  state: FamilySpaceState,
  verifiedFamilyId: string | null
): string | null {
  const serialized = JSON.stringify(
    stripSecretsForLocalPersistence({ ...state, verifiedFamilyId })
  );
  return serialized.length <= MAX_PERSISTED_FAMILY_STATE_CHARS ? serialized : null;
}

export function savePersistedFamilyState(
  state: FamilySpaceState,
  onError?: () => void
): void {
  try {
    const serialized = serializeFamilyStateForStorage(state, null);
    if (!serialized) {
      onError?.();
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    onError?.();
  }
}

export function saveFamilySpaceState(state: FamilySpaceState): boolean {
  try {
    const serialized = serializeFamilyStateForStorage(state, null);
    if (!serialized) return false;
    window.localStorage.setItem(STORAGE_KEY, serialized);
    return true;
  } catch {
    return false;
  }
}

export function exportFamilySpaceJsonBackup(state: FamilySpaceState, todayISO: string): boolean {
  try {
    // النسخة الاحتياطية ملف نصي فيه بيانات الأسرة: من غير أسرار ومن
    // غير verifiedFamilyId (الاستيراد ما يبقاش إثبات ملكية أسرة).
    const safeState = stripSecretsForLocalPersistence({ ...state, verifiedFamilyId: null });
    const serialized = JSON.stringify(safeState, null, 2);
    // ملف أضخم من حد الاستيراد ما يتصدّرش كأنه نسخة قابلة للرجوع.
    if (serialized.length > MAX_PERSISTED_FAMILY_STATE_CHARS) return false;
    const blob = new Blob([serialized], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(todayISO)
      ? new Date(`${todayISO}T12:00:00Z`)
      : null;
    const safeDate =
      parsedDate && parsedDate.toISOString().slice(0, 10) === todayISO
        ? todayISO
        : 'backup';
    a.download = `family-space-backup-${safeDate}.json`;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch {
    return false;
  }
}

export function resetFamilySpaceState(): FamilySpaceState {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  return normalizeAppData(DEFAULT_SEED);
}

export interface DetectedGeoLocation {
  country: CountryCode;
  cityId: string;
  cityNameAr: string;
  cityNameEn: string;
  currency: CurrencyCode;
  distanceKm: number;
  coords: { lat: number; lng: number };
  fromGps: boolean;
}

export function requestCurrentCityGeolocation(
  currentCountry: CountryCode,
  currentCity: string,
  onDetected: (result: DetectedGeoLocation) => void
): void {
  const applyCoords = (lat: number, lng: number, fromGps: boolean) => {
    const valid =
      Number.isFinite(lat) && Number.isFinite(lng) &&
      lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    const cityList = COUNTRY_CITIES_MAP[currentCountry];
    const fallbackCity = cityList.find((c) => c.id === currentCity) || cityList[0];
    const nearest = valid
      ? findNearestCityByCoords(lat, lng)
      : findNearestCityByCoords(fallbackCity.lat, fallbackCity.lng);
    const currency = getSuggestedCurrencyForCountry(nearest.country);
    const round2 = (value: number) => Math.round(value * 100) / 100;
    onDetected({
      country: nearest.country,
      cityId: nearest.city.id,
      cityNameAr: nearest.city.nameAr,
      cityNameEn: nearest.city.nameEn,
      currency,
      // مسافة تقريبية بس، وإحداثيات مركز المدينة العامة — الإحداثيات
      // الدقيقة للبيت ما تطلعش من الدالة دي لأي مستدعي.
      distanceKm: Math.round(nearest.distanceKm),
      coords: { lat: round2(nearest.city.lat), lng: round2(nearest.city.lng) },
      fromGps: valid && fromGps,
    });
  };

  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        applyCoords(pos.coords.latitude, pos.coords.longitude, true);
      },
      () => {
        const cityList = COUNTRY_CITIES_MAP[currentCountry];
        const fallbackCity = cityList.find((c) => c.id === currentCity) || cityList[0];
        applyCoords(fallbackCity.lat, fallbackCity.lng, false);
      },
      { enableHighAccuracy: false, timeout: 4500, maximumAge: 60000 }
    );
  } else {
    const cityList = COUNTRY_CITIES_MAP[currentCountry];
    const fallbackCity = cityList.find((c) => c.id === currentCity) || cityList[0];
    applyCoords(fallbackCity.lat, fallbackCity.lng, false);
  }
}


const FAMILY_STORAGE_PREFIX = `${STORAGE_KEY}:family:`;
const FAMILY_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function getFamilySpaceStorageKey(familyId: string): string | null {
  const cleanId = typeof familyId === 'string' ? familyId.trim() : '';
  return FAMILY_UUID_PATTERN.test(cleanId)
    ? `${FAMILY_STORAGE_PREFIX}${cleanId.toLowerCase()}`
    : null;
}

/** Start with no previous family's private data. */
export function createEmptyFamilySpaceState(): FamilySpaceState {
  const base = normalizeAppData(DEFAULT_SEED);
  const normalized = normalizeAppData({
    ...base,
    parentName: '',
    savedMediaIds: [],
    events: [],
    kids: [],
    tasks: [],
    wishes: [],
    family: [],
    invitations: [],
    readNotificationIds: [],
    cart: [],
    recentlyViewedProductIds: [],
    orders: [],
    parentAccounts: {
      mother: { ...base.parentAccounts.mother, fullName: '', email: '', phoneNumber: '', phoneVerified: false, emailVerified: false, onboardingCompleted: false, personalNotes: '' },
      father: { ...base.parentAccounts.father, fullName: '', email: '', phoneNumber: '', phoneVerified: false, emailVerified: false, onboardingCompleted: false, personalNotes: '' },
    },
    shippingAddress: { ...base.shippingAddress, recipientName: '', city: '', district: '', streetDetails: '', phone: '' },
    serviceBookings: [],
    verifiedFamilyId: null,
  });
  // normalize بيرجّع عنوان شحن/مدينة تجريبيين لما الحقول فاضية؛ الحالة
  // الفارغة لازم تفضل فارغة فعلًا بعد التطبيع، مش بيانات نموذجية.
  return {
    ...normalized,
    communityState: undefined,
    chatState: undefined,
    disputeFreezeActive: false,
    serviceBookings: [],
    parentAccounts: {
      mother: { ...normalized.parentAccounts.mother, city: '' },
      father: { ...normalized.parentAccounts.father, city: '' },
    },
    shippingAddress: {
      ...normalized.shippingAddress,
      recipientName: '',
      city: '',
      district: '',
      streetDetails: '',
      phone: '',
    },
  };
}

export function loadFamilySpaceStateForFamily(familyId: string): FamilySpaceState {
  const key = getFamilySpaceStorageKey(familyId);
  if (!key || typeof window === 'undefined' || !window.localStorage) return createEmptyFamilySpaceState();
  try {
    const saved = window.localStorage.getItem(key);
    if (saved && saved.trim()) {
      const candidate = parseStoredFamilyCandidate(saved);
      if (candidate) return normalizeAppData({ ...candidate, verifiedFamilyId: familyId });
    }
  } catch {
    // Preserve malformed data for recovery; return an empty in-memory state.
  }
  return createEmptyFamilySpaceState();
}

export function saveFamilySpaceStateForFamily(state: FamilySpaceState, familyId: string): boolean {
  const key = getFamilySpaceStorageKey(familyId);
  if (!key || typeof window === 'undefined' || !window.localStorage) return false;
  try {
    const serialized = serializeFamilyStateForStorage(state, familyId);
    if (!serialized) return false;
    window.localStorage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}

/**
 * مفاتيح محلية فيها بيانات أسرة/طفل أو سلوك شراء — تُمسح عند تسجيل الخروج
 * على جهاز مشترك. تفضيلات غير شخصية (حجم الخط مثلًا) بتفضل.
 */
const PERSONAL_LOCAL_STORAGE_KEYS = [
  'nekbaar_family_mood_v1',
  'nekbaar_family_pulse_scores_v1',
  'nekbaar-marketplace-reorder-v1',
  // مسودة/جلسة التسجيل وبيانات مؤقتة وكاش داخلي فيه بيانات أطفال/محتوى.
  // ملحوظة: توكن Supabase نفسه (sb-*-auth-token) مسؤولية signOut، لا نمسحه يدويًا.
  'nekbaar_onboarding_draft_v2',
  'nekbaar_user_persistence_v2',
  'nekbaar_temp_user',
  'nekbaar_master_autonomous_cache_v1',
] as const;

/**
 * يمسح كل نسخ بيانات الأسرة المحلية: المفتاح القديم، وكل نسخ
 * `family-space-v1:family:<uuid>`، والمفاتيح الشخصية أعلاه.
 *
 * تنبيه للمنسق: دي خطوة لا رجعة فيها لأي بيانات محلية غير متزامنة مع
 * القاعدة، فتوصيلها بزر الخروج قرار منتج — الدالة جاهزة للتوصيل بسطر
 * واحد في مسار الخروج الموحّد بعد اعتماد القرار.
 */
export function clearPersistedFamilyDataOnSignOut(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const storage = window.localStorage;
    const familyKeys: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && (key === STORAGE_KEY || key.startsWith(FAMILY_STORAGE_PREFIX))) {
        familyKeys.push(key);
      }
    }
    familyKeys.forEach((key) => storage.removeItem(key));
    PERSONAL_LOCAL_STORAGE_KEYS.forEach((key) => storage.removeItem(key));
  } catch {
    // Ignore storage errors; sign-out must not be blocked by cleanup.
  }
}
