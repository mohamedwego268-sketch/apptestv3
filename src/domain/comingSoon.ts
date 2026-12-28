/**
 * مفتاح صفحة «قريبًا» وقت البناء.
 *
 * التفعيل مقصود وصريح فقط: VITE_NEKBAAR_COMING_SOON=true
 * أي قيمة أخرى — أو غياب المتغير — تعني أن التطبيق يعمل كالمعتاد.
 * تغيير القيمة في Vercel يحتاج إعادة نشر حتى يظهر أثره.
 */
const ENABLED_VALUES = new Set(['true', '1', 'yes', 'on']);

export const isComingSoonEnabled = (value: string | undefined): boolean =>
  value !== undefined && ENABLED_VALUES.has(value.trim().toLowerCase());

export const NEKBAAR_COMING_SOON_ENABLED = isComingSoonEnabled(
  import.meta.env?.VITE_NEKBAAR_COMING_SOON,
);
