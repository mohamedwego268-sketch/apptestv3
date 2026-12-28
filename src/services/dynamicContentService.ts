import type { DynamicContentCatalogItem } from '../domain/contentRecommendationEngine';
import { safeHttpsUrl } from './safeHttpsUrl';
import { SUPABASE_PROJECT_URL, isLiveAuthSession, isValidPastTimestamp, supabaseClient } from './supabaseService';

interface DynamicContentFetchResult {
  items: DynamicContentCatalogItem[];
  error: string | null;
}

/**
 * سطح العرض اللي الكتالوج رايح له — الفصل بيحصل هنا في الخدمة، مش
 * اعتمادًا على إن كل واجهة تفتكر تفلتر بنفسها:
 *  - 'child' (الافتراضي، الأضيق): عام فقط وجمهوره طفل/أسرة. لا حساس
 *    ولا جمهور أهل، حتى لو الحساب مسجل — سطح الطفل ما يستلمهمش أصلًا
 *    ولا يتوقّع لهم روابط وسائط ولا يدخلوا كاشه.
 *  - 'parent': سطح ولي أمر صريح؛ الحساس للأعضاء المسجلين وبجمهور
 *    أهل/أسرة بس — حساس موسوم جمهور «طفل» ما يعدّيش لأي سطح.
 * المستدعي القديم من غير سطح بياخد سطح الطفل الآمن، وسطح الأهل
 * اختيار صريح: fetchDynamicContentCatalog(false, 'parent').
 */
export type DynamicContentSurface = 'child' | 'parent';

function resolveSurface(value: unknown): DynamicContentSurface {
  return value === 'parent' ? 'parent' : 'child';
}

interface MediaAssetRow {
  id: string;
  media_type: 'video' | 'image' | 'audio';
  storage_path: string;
  poster_path: string | null;
  approval_status?: string;
  visibility?: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** CTA من القاعدة: HTTPS آمن أو مسار داخلي صريح بس — لا javascript: ولا //host. */
export function sanitizeDynamicCtaTarget(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.length > 2048 ||
    /[\s\\\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/.test(trimmed)
  ) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    // مسار داخلي ملتبس: ترميز شرطة/نقطة في أي موضع (%2f/%5c/%2e)
    // ممكن يتحول لوجهة خارجية أو يطلع لمسار أب عند فك الترميز في
    // طبقة تانية، و«//» أو «://» جوّه المسار/الاستعلام وجهة مموّهة
    // أو باراميتر إعادة توجيه — كلها مرفوضة، والمسار الداخلي الصريح
    // البسيط بس اللي يعدي.
    // ترميز مزدوج (%252f%252f) بيتحول لـ//evil بعد فكّين في طبقات
    // تانية — بس %25 لوحده (خصم 50%25) مسار شرعي ما يتكسرش.
    if (/%(?:00|09|0a|0d|2f|5c|2e)/i.test(trimmed)) return null;
    if (/%25(?:00|09|0a|0d|2f|5c|2e)/i.test(trimmed)) return null;
    if (trimmed.includes('//') || trimmed.includes('://')) return null;
    // وجهة إعادة توجيه مرمّزة (next=https%3A%2F%2Fevil أو
    // javascript%3A...) بتعدي فحص «://» الخام؛ نفك ترميز قيم
    // باراميترات التوجيه المعروفة ونرفض أي وجهة خارجية/سكيمة.
    const queryAndFragment = trimmed.split(/[?#]/).slice(1).join('&');
    if (queryAndFragment) {
      const redirectKeys = new Set([
        'next', 'redirect', 'redirecturl', 'redirecturi', 'return', 'returnto',
        'returnurl', 'url', 'target', 'destination', 'continue', 'callback',
        'goto', 'out', 'link',
      ]);
      // المفتاح نفسه ممكن يكون مرمّزًا (%6eext) أو الفاصل مرمّزًا
      // (next%3d...) أو ; بدل & — نفك قبل ما نقارن، وإلا البوابة
      // بتتخطى بترميز شكلي والوجهة توصل لطبقة بتفك الترميز.
      for (const rawPair of queryAndFragment.split(/[&;]/)) {
        let pair = rawPair;
        for (let i = 0; i < 3 && !pair.includes('='); i += 1) {
          try {
            const decoded = decodeURIComponent(pair);
            if (decoded === pair) break;
            pair = decoded;
          } catch {
            return null;
          }
        }
        const eq = pair.indexOf('=');
        if (eq < 0) continue;
        let rawKey = pair.slice(0, eq);
        for (let i = 0; i < 3; i += 1) {
          try {
            const decoded = decodeURIComponent(rawKey);
            if (decoded === rawKey) break;
            rawKey = decoded;
          } catch {
            return null;
          }
        }
        const key = rawKey.toLowerCase().replace(/[^a-z]/g, '');
        let value = pair.slice(eq + 1).replace(/\+/g, ' ');
        // قيمة عادية (search=50%25) ما تتفكش أصلًا؛ الفك لمفتاح
        // توجيه أو فاصل مرمّز مدفون بس.
        if (!redirectKeys.has(key) && !/%(?:26|3b|3d|2526|253b|253d)/i.test(value)) {
          continue;
        }
        for (let i = 0; i < 3; i += 1) {
          try {
            const decoded = decodeURIComponent(value);
            if (decoded === value) break;
            value = decoded;
          } catch {
            return null;
          }
        }
        const destination = value.trim();
        if (
          redirectKeys.has(key) &&
          (destination.startsWith('//') ||
            destination.includes('\\') ||
            /^[a-z][a-z0-9+.-]*:/i.test(destination))
        ) return null;
        // وجهة مدفونة بعد فاصل مرمّز جوه قيمة بريئة الشكل
        // (cat=x%26next%3Dhttps%3Aevil) بتتفك في طبقة تانية.
        if (
          /(?:^|[&;])(?:next|redirect\w*|return\w*|url|target|destination|continue|callback|goto|out|link)\s*=\s*(?:\/\/|\\\\|[a-z][a-z0-9+.-]*:)/i.test(destination)
        ) return null;
      }
    }
    if (
      trimmed
        .split(/[/?#]/)
        .some((segment) => segment === '..' || segment === '.' || segment.startsWith('..;') || segment.startsWith('.;'))
    ) return null;
    return trimmed;
  }
  return safeHttpsUrl(trimmed) ?? null;
}

function isSafeStoragePath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 1024 &&
    !value.startsWith('/') &&
    // لا ترميز (%2e%2e) ولا query/fragment ولا مسافات في مسار تخزين.
    !/[%?#\s\\\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/.test(value) &&
    !value.split('/').some((segment) => segment === '..' || segment === '.' || segment === '')
  );
}

/** ما نوقّعش رابط وسيط إلا لو معتمد وعام ومساره سليم — حتى لو RLS سمح للأدمن/المالك يشوفه. */
export function isSignableDynamicMediaAsset(asset: MediaAssetRow): boolean {
  return (
    asset.approval_status === 'approved' &&
    asset.visibility === 'public' &&
    (asset.media_type === 'video' || asset.media_type === 'image' || asset.media_type === 'audio') &&
    isSafeStoragePath(asset.storage_path) &&
    (asset.poster_path === null || asset.poster_path === undefined || isSafeStoragePath(asset.poster_path))
  );
}

function capText(value: unknown, maxLength: number): string {
  // نص محتوى من القاعدة: أحرف تحكم/اتجاهية/خفية = انتحال بصري عند
  // العرض (عنوان يبان غير وجهته)، فتتشال. سطر جديد في الجسم يفضل.
  return typeof value === 'string'
    ? value
        .slice(0, maxLength + 1000)
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ')
        .slice(0, maxLength)
    : '';
}

function cleanTagList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.slice(0, 200)
    .filter((tag): tag is string => typeof tag === 'string')
    .map((tag) => capText(tag, 80).trim())
    .filter(Boolean))]
    .slice(0, 24);
}

/**
 * اسم المصدر عنوان عرض بس، مش قناة تواصل: لو فيه رابط/بريد/رقم طويل
 * يتشال خالص — خصوصًا على سطح الطفل اللي بيستلمه كنص.
 */
function cleanSourceName(value: unknown): string | null {
  const name = capText(value, 200).trim();
  if (!name) return null;
  // نفس كشف قنوات التواصل بتاع نص الطفل: دومين بأي امتداد، صيغ
  // مموهة (example dot com / name[at]example.com)، أو رقم بأقواس —
  // اسم المصدر عنوان عرض بس، مش وسيلة وصول.
  if (
    /https?:|www\.|@/i.test(name) ||
    redactContactChannelsForChild(name) !== name.replace(/[ \t]{2,}/g, ' ')
  ) {
    return null;
  }
  return name;
}

/**
 * سطح الطفل: قناة التواصل ممكن تكون جوه نص المحتوى نفسه (عنوان/ملخص/
 * جسم/وسوم) مش بس source_name/CTA — رابط أو بريد أو رقم طويل يتشال
 * من النص قبل ما يوصل للطفل. أرقام المحتوى العادية (٨ أكواب، ٢٠٢٤،
 * ٣ خطوات) والتواريخ القصيرة بتفضل، وسطح الأهل ما بيتلمسش.
 */
function redactContactChannelsForChild(text: string): string {
  const fileExtensions = new Set([
    'pdf', 'jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'mp3', 'mp4',
    'wav', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'json', 'txt',
  ]);
  return text
    // فواصل يونيكود شبيهة بالنقطة/@ (example。com / name＠example.com)
    // بتتقرأ قناة تواصل زي الصريحة بالظبط، فتتطبّع قبل الكشف.
    .replace(/[。．․]/g, '.')
    .replace(/＠/g, '@')
    .replace(/\b(?:https?:\/\/|www\.)[^\s]+/gi, ' ')
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, ' ')
    // مرحلة ١٨: بريد مفرّق المسافات (name @ example . com) كان
    // بيسيب «name @» بعد مسح الدومين، ودومين بالعربي (example دوت
    // كوم) وحساب منصة (insta nekbaar_kids / snap: nekbaar) قنوات
    // تواصل زي الصريحة. درس أمان بيذكر المنصة من غير حساب يفضل:
    // الحساب لازم شكله handle (فيه _/./رقم) أو بعد نقطتين.
    .replace(/\b[a-z0-9._%+-]+\s*@\s*[a-z0-9-]+\s*\.\s*[a-z]{2,24}\b/gi, ' ')
    .replace(/\S+\s+دوت\s+(?:كوم|نت|أورج|اورج|آي\s*أو|اي\s*او)(?![\u0600-\u06ff])/g, ' ')
    // مرحلة ١٩: منصات الطفل مش بس انستا/سناب/تيك توك — يوتيوب/
    // ديسكورد/روبلوكس/فيسبوك/تويتر بنفس صيغ الحساب، والعربي بصيغة
    // المسافة كمان مش النقطتين بس. ذكر المنصة في درس أمان من غير
    // حساب يفضل زي ما هو.
    .replace(
      /\b(?:insta(?:gram)?|snap(?:chat)?|tiktok|telegram|whatsapp|youtube|discord|roblox|facebook|twitter|twitch|reddit)\s*:\s*@?[a-z0-9_.]{3,}/gi,
      ' '
    )
    .replace(
      /\b(?:insta(?:gram)?|snap(?:chat)?|tiktok|telegram|whatsapp|youtube|discord|roblox|facebook|twitter|twitch|reddit)\s+@?[a-z0-9]*[_.][a-z0-9_.]*\b/gi,
      ' '
    )
    .replace(
      /(?:انستا(?:جرام|غرام)?|سناب(?:\s*شات)?|تيك\s*توك|تيليجرام|تليجرام|واتساب|يوتيوب|فيسبوك|ديسكورد|روبلوكس|تويتر)\s*[:：]\s*@?[a-z0-9_.]{3,}/gi,
      ' '
    )
    .replace(
      /(?:انستا(?:جرام|غرام)?|سناب(?:\s*شات)?|تيك\s*توك|تيليجرام|تليجرام|واتساب|يوتيوب|فيسبوك|ديسكورد|روبلوكس|تويتر)\s+@?[a-z0-9]*[_.][a-z0-9_.]*\b/gi,
      ' '
    )
    // اسم مستخدم معلن صراحة قناة تواصل حتى من غير اسم منصة؛
    // «add me to the story» من غير شكل حساب يفضل.
    .replace(
      /\b(?:my\s+)?(?:username|user\s+name|handle)\s*(?:is|:|=)\s*@?(?!(?:required|secret|private)\b)[a-z0-9_.]{3,}/gi,
      ' '
    )
    .replace(/\badd\s+me\s+@?[a-z0-9]*[_.][a-z0-9_.]*\b/gi, ' ')
    .replace(
      /(?:اسم\s+المستخدم|حسابي|اليوزر|اسمي\s+على\s+(?:اللعبة|اللعبه|المنصة|المنصه))\s*(?:هو|هي|:|：|=)?\s*@?[a-z0-9]*[_.][a-z0-9_.]*\b/gi,
      ' '
    )
    // بريد مموه: name[at]example.com / name at example dot com
    .replace(
      /\b[a-z0-9._%+-]+\s*(?:\[at\]|\(at\)|\bat\b)\s*[a-z0-9-]+\s*(?:\.|\[dot\]|\(dot\)|\bdot\b)\s*[a-z]{2,24}\b/gi,
      ' '
    )
    .replace(/@[a-z0-9_.]{2,}/gi, ' ')
    .replace(/\b[a-z0-9-]+(?:\[\.\]|\(dot\)|\[dot\])[a-z]{2,24}\b(?:\/[^\s]*)?/gi, ' ')
    // دومين مموه بمسافات: example . com / example dot com
    .replace(
      /\b[a-z0-9-]+\s+(?:\[\.\]|\(dot\)|\[dot\]|\bdot\b|\.)\s+(?:com|net|org|io|ly|me|co|app|xyz|info|site|online|tech|club|top|fun|pro|edu|gov|eg|sa|ae|kw|qa|bh|om|jo|lb|ma|dz|tn|uk|ai|gg|link|live|store|shop|health|family|kids)\b(?:\/[^\s]*)?/gi,
      ' '
    )
    // دومين مموه بفاصلة بدل النقطة: example,com قناة زي example.com.
    .replace(
      /\b[a-z0-9-]+\s*,\s*(?:com|net|org|io|ly|me|co|app|xyz|info|site|online|tech|club|top|fun|pro|edu|gov|eg|sa|ae|kw|qa|bh|om|jo|lb|ma|dz|tn|uk|ai|gg|link|live|store|shop|health|family|kids)\b(?:\/[^\s]*)?/gi,
      ' '
    )
    // دومين صريح بأي امتداد حقيقي (مش قائمة مغلقة)، مع استثناء
    // امتدادات الملفات التعليمية الشرعية (story.pdf / song.mp3).
    .replace(
      /\b[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.([a-z]{2,24})\b(?:\/[^\s]*)?/gi,
      (match, tld: string) => (fileExtensions.has(tld.toLowerCase()) ? match : ' ')
    )
    // تليفون بأقواس: (0100) 123-4567 / +20 (100) 123 4567
    .replace(
      /(?:\+?[0-9٠-٩۰-۹]{1,3}[\s.-]?)?\([0-9٠-٩۰-۹]{2,4}\)[\s.-]?[0-9٠-٩۰-۹]{3,4}[\s.-]?[0-9٠-٩۰-۹]{3,4}/g,
      ' '
    )
    // ٧ أرقام أو أكتر متصلة/مفرّقة (لاتيني أو عربي) = تليفون/واتساب،
    // مش كمية ولا سنة — والأرقام العربية الشرعية ما بتتحولش للاتيني.
    .replace(/(?:\+?[0-9٠-٩۰-۹][\s.\/_•·-]?){6,}[0-9٠-٩۰-۹]/g, ' ')
    // رقم متهجّي بالحروف مع سياق تواصل صريح (call me: zero one zero
    // … / كلمني: صفر واحد صفر …) قناة تواصل زي الأرقام بالظبط؛ درس
    // العدّ من غير سياق تواصل («one two three» / «واحد اتنين تلاتة»)
    // محتوى تعليمي شرعي يفضل.
    .replace(
      /\b(call|ring me|phone|whatsapp|text|message|contact|my number|reach me|dm me|direct message)\b[^\d]{0,24}?(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)(?:[\s,-]+(?:zero|oh|one|two|three|four|five|six|seven|eight|nine)){6,}/gi,
      '$1 '
    )
    .replace(
      /(اتصل|كلمن[يى]|رقم موبايلي|رقم الجوال|رقم[يى]|نمرتي|موبايلي|ابعتلي|راسلن[يى]|تواصل معايا|واتساب|واتس|تليفون|جوال|هاتف)[^\d٠-٩]{0,24}?(?:صفر|زيرو|واحد|اثنين|اتنين|ثلاثة|تلاتة|تلاته|أربعة|اربعة|اربعه|خمسة|خمسه|ستة|سته|سبعة|سبعه|ثمانية|ثمانيه|تمانية|تمانيه|تسعة|تسعه)(?:[\s،,-]+(?:صفر|زيرو|واحد|اثنين|اتنين|ثلاثة|تلاتة|تلاته|أربعة|اربعة|اربعه|خمسة|خمسه|ستة|سته|سبعة|سبعه|ثمانية|ثمانيه|تمانية|تمانيه|تسعة|تسعه)){6,}/g,
      '$1 '
    )
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function childSafeText(value: unknown, maxLength: number, surface: DynamicContentSurface): string {
  const capped = capText(value, maxLength);
  return surface === 'child' ? redactContactChannelsForChild(capped) : capped;
}

function childSafeTags(value: unknown, surface: DynamicContentSurface): string[] {
  const tags = cleanTagList(value);
  return surface === 'child'
    ? tags.map(redactContactChannelsForChild).filter(Boolean)
    : tags;
}

/**
 * فلترة دفاعية فوق RLS: حساب أدمن ممكن RLS يرجّع له مسودات/طبي/منتهي
 * (سياسة admin_read)، فالكتالوج اللي يوصل للواجهة لازم يكون منشورًا
 * ومعتمدًا وساريًا، وmedical أبدًا. وsensitive مفصول بالسطح: سطح
 * الطفل (الافتراضي) عام طفل/أسرة بس، وسطح الأهل الصريح حساس
 * أهل/أسرة للأعضاء المسجلين بس.
 *
 * ملحوظة مضيفين (جرد مرحلة ٩): مضيفات الكود الثابتة هي
 * images.unsplash.com والخطوط وSupabase وapi.open-meteo.com، لكن
 * مضيفات القاعدة (source/cta/صور معرض الكتالوج) مش مجرودة من غير
 * وصول للقاعدة، فلا قائمة مضيفين هنا ولا تضييق CSP img/media عن
 * https: لحد ما الجرد ده يحصل — التضييق قبله يكسر محتوى شرعي.
 */
export function filterAndSanitizeDynamicContentRows(
  rawRows: DynamicContentCatalogItem[],
  options: { authenticated: boolean; now?: Date; surface?: DynamicContentSurface }
): DynamicContentCatalogItem[] {
  const nowMs = (options.now ?? new Date()).getTime();
  const surface = resolveSurface(options.surface);
  // حد واقعي لكتالوج معروض؛ مصفوفة أضخم مدخل تالف ما تتعالجش كلها.
  return (Array.isArray(rawRows) ? rawRows.slice(0, 200) : [])
    .filter((row) => {
      if (!row || typeof row !== 'object') return false;
      if (row.is_published !== true || row.review_status !== 'approved') return false;
      if (row.safety_level !== 'general' && row.safety_level !== 'sensitive') return false;
      if (row.audience !== 'child' && row.audience !== 'parent' && row.audience !== 'family') return false;
      if (surface === 'child') {
        // سطح الطفل: لا حساس بأي جمهور، ولا محتوى جمهور أهل ولو عام.
        if (row.safety_level !== 'general') return false;
        if (row.audience !== 'child' && row.audience !== 'family') return false;
      } else if (row.safety_level === 'sensitive') {
        // سطح الأهل: الحساس للمسجلين وبجمهور أهل/أسرة بس؛ وسم
        // «طفل» على محتوى حساس تناقض ما يعدّيش لأي سطح.
        if (!options.authenticated) return false;
        if (row.audience !== 'parent' && row.audience !== 'family') return false;
      }
      if (row.language !== 'ar' && row.language !== 'en' && row.language !== 'both') return false;
      // معرف/مفتاح محتوى slug أو UUID بس: قناة تواصل أو سر ما يعديش
      // في حقل معرف على سطح الطفل لمجرد إنه مش نص عرض.
      const slugOk = (v: unknown) =>
        v === null || v === undefined || v === '' ||
        (typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(v));
      if (!slugOk(row.id) || !slugOk(row.content_key)) return false;
      if (!row.id && !row.content_key) return false;
      const ageOk = (v: unknown) =>
        v === null || v === undefined ||
        (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 216);
      // نكبر من الولادة ل٨ سنين: محتوى يبدأ بعد ٩٦ شهر مش لسطح
      // الطفل أصلًا (سطح الأهل يقدر يقراه لقدام)، فما يدخلش كاشه.
      if (
        surface === 'child' &&
        typeof row.age_min_months === 'number' &&
        row.age_min_months > 96
      ) return false;
      if (!ageOk(row.age_min_months) || !ageOk(row.age_max_months)) return false;
      if (
        typeof row.age_min_months === 'number' &&
        typeof row.age_max_months === 'number' &&
        row.age_min_months > row.age_max_months
      ) return false;
      const publishedMs = row.published_at ? new Date(row.published_at).getTime() : NaN;
      if (!Number.isFinite(publishedMs) || publishedMs > nowMs) return false;
      if (row.expires_at) {
        const expiresMs = new Date(row.expires_at).getTime();
        if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) return false;
      }
      return true;
    })
    .map((row) => ({
      // قائمة سماح صريحة: أي عمود إضافي رجع من القاعدة (ملاحظات داخلية
      // مثلًا) ما يعدّيش للواجهة، والنصوص محدودة الطول.
      id: capText(row.id, 128),
      content_key: capText(row.content_key, 128),
      title_ar: childSafeText(row.title_ar, 300, surface),
      title_en: childSafeText(row.title_en, 300, surface),
      summary_ar: childSafeText(row.summary_ar, 1000, surface),
      summary_en: childSafeText(row.summary_en, 1000, surface),
      body_ar: childSafeText(row.body_ar, 5000, surface),
      body_en: childSafeText(row.body_en, 5000, surface),
      content_type: childSafeText(row.content_type, 64, surface),
      topic: childSafeText(row.topic, 64, surface),
      audience: row.audience,
      language: row.language,
      age_min_months: typeof row.age_min_months === 'number' ? row.age_min_months : null,
      age_max_months: typeof row.age_max_months === 'number' ? row.age_max_months : null,
      safety_level: row.safety_level,
      review_status: row.review_status,
      is_published: true,
      is_featured: row.is_featured === true,
      sort_weight:
        typeof row.sort_weight === 'number' && Number.isFinite(row.sort_weight)
          ? Math.max(-100, Math.min(100, row.sort_weight))
          : 0,
      source_name: cleanSourceName(row.source_name),
      // سطح الطفل ما يستلمش أي وجهة قابلة للنقر أصلًا: لا رابط مصدر
      // خارجي ولا CTA (داخلي أو خارجي) ولا عنوانه — اسم المصدر كنص
      // بس. الروابط مكانها سطح الأهل الصريح.
      cta_label_ar: surface === 'child' ? '' : capText(row.cta_label_ar, 120),
      cta_label_en: surface === 'child' ? '' : capText(row.cta_label_en, 120),
      // تواريخ مطبّعة ISO بس، مش نص خام من القاعدة يوصل للواجهة.
      published_at: new Date(row.published_at as string).toISOString(),
      expires_at: row.expires_at ? new Date(row.expires_at).toISOString() : null,
      tags: childSafeTags(row.tags, surface),
      interest_tags: childSafeTags(row.interest_tags, surface),
      hobby_tags: childSafeTags(row.hobby_tags, surface),
      sport_tags: childSafeTags(row.sport_tags, surface),
      media_asset_id:
        typeof row.media_asset_id === 'string' && UUID_PATTERN.test(row.media_asset_id)
          ? row.media_asset_id
          : null,
      // روابط جاية من القاعدة: HTTPS سليم فقط قبل ما توصل لأي واجهة،
      // وعلى سطح الطفل تتشال خالص (حدود الطفل: لا روابط خارجية).
      source_url: surface === 'child' ? null : safeHttpsUrl(row.source_url) ?? null,
      cta_target: surface === 'child' ? null : sanitizeDynamicCtaTarget(row.cta_target),
    }))
    // بطاقة واحدة لكل محتوى، وبعنوان حقيقي: التكرار والفاضي ما يوصلوش للواجهة.
    .filter((row, index, rows) => {
      if (!row.title_ar.trim() && !row.title_en.trim()) return false;
      const key = row.content_key || row.id;
      if (!key) return false;
      return rows.findIndex((other) => (other.content_key || other.id) === key) === index;
    });
}

interface CatalogCacheEntry {
  expiresAt: number;
  promise: Promise<DynamicContentFetchResult>;
}

const catalogCache = new Map<string, CatalogCacheEntry>();
// مسح الكاش (خروج/تبديل حساب) يبطل أي جلب شغال: نتيجته ما ترجعش
// لمستدعي سطح الأهل بعد ما الجلسة اتبدلت.
let catalogCacheGeneration = 0;

function withTimeout<T>(promise: PromiseLike<T>, timeoutMs: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error('Dynamic content request timed out.')), timeoutMs);
  });
  return Promise.race([Promise.resolve(promise), timeout]).finally(() => {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  });
}


/**
 * توقيع وسائط عناصر مختارة للعرض بس (حد أقصى ٨) — مش كل الكتالوج.
 * عنصر له media_asset_id ويرجع من غير media_url = فشل صريح تقدر
 * الواجهة تعرضه وتعيد المحاولة، مش اختفاء صامت.
 */
export async function signDynamicContentMedia(
  rows: DynamicContentCatalogItem[]
): Promise<DynamicContentCatalogItem[]> {
  const client = supabaseClient;
  const selected = (Array.isArray(rows) ? rows : []).slice(0, 8);
  if (!client) return selected;
  const mediaIds = [...new Set(selected.map((row) => row.media_asset_id).filter((id): id is string => Boolean(id)))];
  if (mediaIds.length === 0) return selected;
  const mediaResponse = await withTimeout(
    client
      .from('media_assets')
      .select('id,media_type,storage_path,poster_path,approval_status,visibility')
      .in('id', mediaIds)
      .eq('approval_status', 'approved')
      .eq('visibility', 'public'),
    4500
  ).catch(() => null);
  const mediaRows = ((mediaResponse && !mediaResponse.error
    ? mediaResponse.data ?? []
    : []) as MediaAssetRow[]).slice(0, 32).filter(isSignableDynamicMediaAsset)
    .filter((asset, index, list) => list.findIndex((item) => item.id === asset.id) === index)
    .slice(0, 8);
  const projectOrigin = (() => {
    try { return new URL(SUPABASE_PROJECT_URL).origin; } catch { return null; }
  })();
  const ownSignedUrl = (value: string | null | undefined) => {
    const safe = safeHttpsUrl(value);
    if (!safe || !projectOrigin) return null;
    try {
      return new URL(safe).origin === projectOrigin ? safe : null;
    } catch {
      return null;
    }
  };
  const signedMedia = await Promise.all(
    mediaRows.map(async (asset) => {
      try {
        const [original, poster] = await Promise.all([
          withTimeout(client.storage.from('nekbaar-media').createSignedUrl(asset.storage_path, 600), 3500),
          asset.poster_path
            ? withTimeout(client.storage.from('nekbaar-media').createSignedUrl(asset.poster_path, 600), 3500)
            : Promise.resolve(null),
        ]);
        return [asset.id, {
          mediaType: asset.media_type,
          mediaUrl: original.error ? null : ownSignedUrl(original.data?.signedUrl),
          posterUrl: poster && !poster.error ? ownSignedUrl(poster.data?.signedUrl) : null,
        }] as const;
      } catch {
        return [asset.id, { mediaType: asset.media_type, mediaUrl: null, posterUrl: null }] as const;
      }
    })
  );
  const mediaById = new Map(signedMedia);
  return selected.map((row) => {
    const media = row.media_asset_id ? mediaById.get(row.media_asset_id) : null;
    return {
      ...row,
      media_type: media?.mediaType ?? null,
      media_url: media?.mediaUrl ?? null,
      media_poster_url: media?.posterUrl ?? null,
    };
  });
}

async function loadDynamicContentCatalog(
  authenticated: boolean,
  surface: DynamicContentSurface,
  deferMediaSigning = false
): Promise<DynamicContentFetchResult> {
  const client = supabaseClient;
  if (!client) return { items: [], error: null };

  try {
    const nowIso = new Date().toISOString();
    // الفصل في الاستعلام نفسه: سطح الطفل ما يطلبش حساس/أهل من
    // القاعدة أصلًا، مش يجيبه ويفلتره بعدين.
    let catalogQuery = client
      .from('content_catalog')
      .select('id,content_key,title_ar,title_en,summary_ar,summary_en,body_ar,body_en,content_type,topic,audience,language,age_min_months,age_max_months,tags,interest_tags,hobby_tags,sport_tags,safety_level,review_status,is_published,is_featured,sort_weight,media_asset_id,source_name,source_url,cta_label_ar,cta_label_en,cta_target,published_at,expires_at')
      .eq('is_published', true)
      .eq('review_status', 'approved');
    catalogQuery =
      surface === 'child'
        ? catalogQuery.eq('safety_level', 'general').in('audience', ['child', 'family'])
        : catalogQuery.in('safety_level', authenticated ? ['general', 'sensitive'] : ['general']);
    const response = await withTimeout(
      catalogQuery
        .lte('published_at', nowIso)
        .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
        .order('is_featured', { ascending: false })
        .order('sort_weight', { ascending: false })
        .order('published_at', { ascending: false })
        .limit(80),
      6500
    );

    if (response.error) return { items: [], error: 'Unable to load dynamic content.' };
    const rawRows = (response.data ?? []) as unknown as DynamicContentCatalogItem[];
    const rows = filterAndSanitizeDynamicContentRows(rawRows, { authenticated, surface });
    // التوقيع بعد الاختيار: الكتالوج يرجع من غير روابط موقعة،
    // والواجهة توقّع للعناصر المعروضة بس (resolveDynamicContentMedia).
    if (deferMediaSigning) return { items: rows, error: null };
    return { items: await signDynamicContentMedia(rows), error: null };
  } catch {
    // رسالة عامة: تفاصيل خطأ القاعدة/الشبكة ما توصلش للواجهة.
    return { items: [], error: 'Unable to load dynamic content.' };
  }
}

export async function fetchDynamicContentCatalog(
  forceRefresh = false,
  surfaceOption?: DynamicContentSurface | { surface?: DynamicContentSurface; deferMediaSigning?: boolean }
): Promise<DynamicContentFetchResult> {
  const client = supabaseClient;
  if (!client) return { items: [], error: null };
  const generation = catalogCacheGeneration;
  // الافتراضي سطح الطفل الأضيق؛ سطح الأهل اختيار صريح من المستدعي.
  const surface = resolveSurface(
    typeof surfaceOption === 'object' && surfaceOption !== null
      ? surfaceOption.surface
      : surfaceOption
  );

  let userKey = 'anonymous';
  let identityConfirmed = false;
  try {
    const session = await withTimeout(client.auth.getSession(), 2500);
    if (session.error) {
      catalogCache.clear();
      return { items: [], error: 'Unable to verify the current content session.' };
    }
    const sessionUser = session.data.session?.user;
    // جلسة موجودة بس منتهية/ناقصة الانتهاء/مستخدمها مش UUID:
    // ما نخدمش منها محتوى حساس ولا نكاش باسمها.
    if (session.data.session && !isLiveAuthSession(session.data.session)) {
      catalogCache.clear();
      return { items: [], error: 'Unable to verify the current content session.' };
    }
    userKey = sessionUser?.id || 'anonymous';
    identityConfirmed = Boolean(
      sessionUser &&
      (isValidPastTimestamp(sessionUser.email_confirmed_at) ||
        isValidPastTimestamp(sessionUser.phone_confirmed_at))
    );
  } catch {
    catalogCache.clear();
    return { items: [], error: 'Unable to verify the current content session.' };
  }
  // مسح الكاش (خروج/تبديل) حصل أثناء فحص الجلسة: ما نحمّلش ولا
  // نكاش محتوى الجلسة القديمة بعد المسح أصلًا.
  if (generation !== catalogCacheGeneration) {
    return { items: [], error: null };
  }
  // الكاش مفصول بالسطح: كتالوج الأهل (فيه حساس وروابط موقعة) ما
  // يرجعش لسطح الطفل من نفس الإدخال، والعكس.
  const deferMediaSigning = typeof surfaceOption === 'object' && surfaceOption !== null
    && surfaceOption.deferMediaSigning === true;
  const cacheKey = `${userKey}:${surface}:${deferMediaSigning ? 'deferred' : 'signed'}`;
  // ما نحتفظش بكتالوج مستخدم سابق في الذاكرة بعد تبديل الحساب على
  // نفس الجهاز — سطحا نفس المستخدم الحالي بس اللي يفضلوا.
  for (const key of [...catalogCache.keys()]) {
    if (!key.startsWith(`${userKey}:`)) catalogCache.delete(key);
  }

  const cached = catalogCache.get(cacheKey);
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    const cachedResult = await cached.promise;
    if (generation !== catalogCacheGeneration) {
      if (catalogCache.get(cacheKey)?.promise === cached.promise) {
        catalogCache.delete(cacheKey);
      }
      return { items: [], error: null };
    }
    return cachedResult;
  }

  const promise = loadDynamicContentCatalog(userKey !== 'anonymous' && identityConfirmed, surface, deferMediaSigning);
  catalogCache.set(cacheKey, {
    expiresAt: Date.now() + 4 * 60 * 1000,
    promise,
  });
  const result = await promise;
  if (generation !== catalogCacheGeneration) {
    // ما نسيبش نتيجة ما قبل المسح في الكاش ترجع بعد دخول جديد.
    if (catalogCache.get(cacheKey)?.promise === promise) {
      catalogCache.delete(cacheKey);
    }
    return { items: [], error: null };
  }
  if (result.error) {
    // بس إدخالنا احنا: جلب أحدث ممكن يكون بدّل الإدخال أثناء الانتظار.
    const entry = catalogCache.get(cacheKey);
    if (entry && entry.promise === promise) entry.expiresAt = Date.now() + 30 * 1000;
  }
  return result;
}

export function clearDynamicContentCatalogCache(): void {
  catalogCacheGeneration += 1;
  catalogCache.clear();
}
