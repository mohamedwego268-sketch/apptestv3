/**
 * safeHttpsUrl — بوابة واحدة لأي رابط/وسيط جاي من قاعدة البيانات أو التخزين.
 *
 * القاعدة: HTTPS سليم فقط، ومن غير بيانات دخول مضمّنة في الرابط
 * (username/password)، ومش مضيف داخلي/محلي (localhost أو IP خاص)،
 * وبنرجّع الصورة المُطبّعة من URL parser نفسه مش النص الخام، عشان
 * مسافات/ترميزات ملتبسة ما تعدّيش للمتصفح.
 * أي حاجة غير كده (http, javascript:, data:, blob:, //host, نص تالف) = undefined.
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
  if (host.includes(':')) {
    // IPv6: loopback / unspecified / link-local (fe80::/10) / unique-local (fc00::/7)
    if (host === '::1' || host === '::' || /^fe[89ab]/.test(host) || /^f[cd]/.test(host)) {
      return true;
    }
    // IPv4-mapped (::ffff:7f00:1 بعد تطبيع الـparser) = عنوان IPv4 متنكّر؛
    // فكّ آخر 32 بت وطبّق نفس قواعد الخصوصية.
    const mapped = host.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (mapped) {
      const hi = parseInt(mapped[1], 16);
      return isPrivateIpv4(hi >> 8, hi & 0xff);
    }
    return false;
  }
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) return isPrivateIpv4(Number(ipv4[1]), Number(ipv4[2]));
  return false;
}

export function safeHttpsUrl(url?: string | null): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  // مسافات/أحرف تحكم داخل الرابط = التباس؛ ارفض بدل التطبيع الصامت.
  if (!trimmed || /[\s\u0000-\u001f\u007f]/.test(trimmed)) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return undefined;
    if (parsed.username || parsed.password) return undefined;
    if (!parsed.hostname || isPrivateOrLocalHostname(parsed.hostname)) return undefined;
    return parsed.href;
  } catch {
    return undefined;
  }
}
