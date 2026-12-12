/**
 * safeHttpsUrl — بوابة واحدة لأي رابط/وسيط جاي من قاعدة البيانات أو التخزين.
 *
 * القاعدة: HTTPS سليم فقط، ومن غير بيانات دخول مضمّنة في الرابط
 * (username/password)، ومش مضيف داخلي/محلي (localhost أو IP خاص)،
 * وبنرجّع الصورة المُطبّعة من URL parser نفسه مش النص الخام، عشان
 * مسافات/ترميزات ملتبسة ما تعدّيش للمتصفح.
 * أي حاجة غير كده (http, javascript:, data:, blob:, //host, نص تالف) = undefined.
 *
 * قائمة مضيفين مسموحة مش مفروضة هنا عن قصد: جرد مرحلة ٩ غطى
 * مضيفات الكود الثابتة بس، ومضيفات محتوى القاعدة (source_url/cta/
 * صور معرض) لسه مش مجرودة، فقائمة دلوقتي ممكن تكسر محتوى شرعي.
 * بعد جرد القاعدة تُفرض القائمة هنا وفي CSP معًا.
 */
function isPrivateIpv4(a: number, b: number): boolean {
  if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  return false;
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  // نقطة أخيرة (localhost.) نفس المضيف — شيلها قبل المقارنة.
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) {
    return true;
  }
  // أسماء شبكة داخلية/محجوزة، واسم مفرد من غير نطاق (intranet) مش مضيف عام.
  if (
    (!host.includes(':') && !host.includes('.')) ||
    /\.(internal|intranet|corp|home|lan|onion|invalid|test)$/.test(host) ||
    host.endsWith('.home.arpa')
  ) {
    return true;
  }
  if (host.includes(':')) {
    // IPv6: loopback / unspecified / link-local (fe80::/10) / unique-local (fc00::/7)
    if (host === '::1' || host === '::' || /^fe[89ab]/.test(host) || /^f[cd]/.test(host)) {
      return true;
    }
    // IPv4-mapped/translated (::ffff:0:0/96 و::ffff:0:0:0/96) وNAT64
    // (64:ff9b::/96 و64:ff9b:1::/48) مش مضيفات محتوى عامة أصلًا،
    // حتى لو الـIPv4 المضمّن عام — مترجم/متنكّر، مش وجهة شرعية.
    if (host.startsWith('::ffff:') || host.startsWith('64:ff9b:')) return true;
    // نطاقات خدمة IPv6 خاصة: AMT (2001:3::/32)، AS112
    // (2001:4:112::/48)، PCP anycast (2001:1::1-2)، وتفويض مباشر
    // (2620:4f:8000::/48).
    if (
      host.startsWith('2001:3:') ||
      host.startsWith('2001:4:112:') ||
      host === '2001:1::1' ||
      host === '2001:1::2' ||
      host.startsWith('2620:4f:8000:')
    ) {
      return true;
    }
    // توثيق (2001:db8::/32) وdiscard (100::/64) مش وجهات عامة.
    if (host.startsWith('2001:db8:') || host.startsWith('100:')) return true;
    // multicast (ff00::/8)، site-local قديم (fec0::/10)، Teredo
    // (2001::/32) و6to4 (2002::/16) بيضمّنوا IPv4، وbenchmarking
    // (2001:2::/48) وORCHIDv2 (2001:20::/28) وتوثيق 3fff::/20
    // وSRv6 SIDs (5f00::/16) — كلها مش مضيفات محتوى عامة.
    if (
      host.startsWith('ff') ||
      /^fe[c-f]/.test(host) ||
      host.startsWith('2001::') ||
      host.startsWith('2001:0:') ||
      host.startsWith('2002:') ||
      host.startsWith('2001:2:') ||
      /^2001:2[0-9a-f]:/.test(host) ||
      host.startsWith('3fff:') ||
      host.startsWith('5f00:')
    ) {
      return true;
    }
    return false;
  }
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b, c] = [Number(ipv4[1]), Number(ipv4[2]), Number(ipv4[3])];
    // 192.0.0.0/24 نطاق IETF خاص (مش مضيف محتوى عام).
    if (a === 192 && b === 0 && c === 0) return true;
    // نطاقات خدمة خاصة: AS112/AMT/6to4-relay قديم/direct-delegation.
    if (
      (a === 192 && b === 31 && c === 196) ||
      (a === 192 && b === 52 && c === 193) ||
      (a === 192 && b === 88 && c === 99) ||
      (a === 192 && b === 175 && c === 48)
    ) return true;
    // نطاقات التوثيق TEST-NET-1/2/3 مش مضيفات عامة.
    if ((a === 192 && b === 0 && c === 2) || (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113)) {
      return true;
    }
    return isPrivateIpv4(a, b);
  }
  return false;
}

export function safeHttpsUrl(url?: string | null): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  // مسافات/أحرف تحكم/شرطات مائلة عكسية داخل الرابط = التباس؛ ارفض بدل التطبيع الصامت.
  // وحدّ طول معقول عشان روابط الوسائط الموقعة تعدي من غير ما نفتح باب إساءة.
  if (
    !trimmed ||
    trimmed.length > 8192 ||
    /[\s\\\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/.test(trimmed)
  ) {
    return undefined;
  }
  // صيغة صريحة بس: https:// — مش https:host ولا أشكال ملتبسة بيطبّعها الـparser.
  if (!/^https:\/\//i.test(trimmed)) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return undefined;
    // المنفذ القياسي بس (443 ضمنيًا): رابط محتوى على منفذ غريب ممكن يستكشف خدمات.
    if (parsed.port) return undefined;
    if (parsed.username || parsed.password) return undefined;
    if (!parsed.hostname || isPrivateOrLocalHostname(parsed.hostname)) return undefined;
    // سلطة ملتبسة: @ فاضية أو % في المضيف (ترميز يخفي الاسم الحقيقي).
    const authority = trimmed.slice('https://'.length).split(/[/?#]/)[0];
    if (authority.includes('@') || authority.includes('%')) return undefined;
    // اسم مضيف سليم الشكل: لا _ ولا label فاضية ولا شرطة في الطرف،
    // وحدود طول DNS — روابط المحتوى الحقيقية ما بتتكسرش بكده.
    const host = parsed.hostname;
    // نقطة أخيرة (example.com.) نفس المضيف بشكل تاني — بتلخبط أي
    // قائمة مضيفين/كوكيز مستقبلية، والمحتوى الحقيقي ما بيستخدمهاش.
    if (host.endsWith('.')) return undefined;
    // مضيف رقمي ملتبس (123.456 بيطبّعه الـparser لـ123.0.1.200 قبل
    // ما يوصلنا): الفحص على السلطة الخام، والرقمي المقبول هو
    // dotted-quad صريح بس.
    if (/^[\d.]+$/.test(authority) && !/^\d+\.\d+\.\d+\.\d+$/.test(authority)) return undefined;
    if (!host.includes(':') && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
      if (host.length > 253) return undefined;
      for (const label of host.split('.')) {
        if (!label || label.length > 63 || !/^[a-z0-9-]+$/i.test(label) || label.startsWith('-') || label.endsWith('-')) {
          return undefined;
        }
      }
    }
    return parsed.href;
  } catch {
    return undefined;
  }
}

/**
 * safeShareHttpsUrl — رابط يصلح للمشاركة برّه نكبر (نسخ/إرسال لحد تاني).
 * فوق بوابة safeHttpsUrl: بيشيل الـfragment وبارامترات التتبع والأسرار
 * (token/توقيع/جلسة/دعوة…) عشان المشاركة ما تسرّبش صلاحية ولا تتبّع،
 * وبيرفض روابط الدعوة/إعادة التعيين/المصادقة من أصلها لأن مسارها نفسه
 * سر. روابط المحتوى العادية (منتج/قصة/مصدر) بتعدي زي ما هي تقريبًا.
 * ملحوظة: روابط الوسائط الموقعة للعرض الداخلي مكانها safeHttpsUrl،
 * مش دي — التوقيع بيتمسح هنا عن قصد.
 */
const SHARE_DROP_PARAMS = new Set([
  'token', 'access_token', 'refresh_token', 'id_token', 'auth', 'auth_token',
  'signature', 'sig', 'key', 'api_key', 'apikey', 'password', 'passwd',
  'otp', 'code', 'invite', 'invitation', 'session', 'session_id', 'sid',
  'secret', 'credential', 'credentials', 'jwt', 'bearer',
  'fbclid', 'gclid', 'dclid', 'msclkid', 'ttclid', 'twclid', 'igshid',
  'mc_cid', 'mc_eid', 'yclid', 'ref_src', 'spm',
]);

export function safeShareHttpsUrl(url?: string | null): string | undefined {
  const safe = safeHttpsUrl(url);
  if (!safe) return undefined;
  const parsed = new URL(safe);
  // مسار دعوة/تعيين/مصادقة: الجزء اللي بعد الكلمة سر بذاته.
  if (/\/(invite|invitation|reset|password-reset|auth|oauth|magic-link|verify|confirm)(\/|$)/i.test(parsed.pathname)) {
    return undefined;
  }
  parsed.hash = '';
  for (const name of [...parsed.searchParams.keys()]) {
    const lower = name.toLowerCase();
    if (SHARE_DROP_PARAMS.has(lower) || lower.startsWith('utm_')) {
      parsed.searchParams.delete(name);
    }
  }
  return parsed.href;
}
