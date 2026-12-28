import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  NekbaarAgentAvatar,
  useNekbaarAgentProfile,
  type NekbaarAgentMood,
} from '../components/NekbaarAgentAvatar';

/**
 * نور — لمسات يومية هادية للرئيسية والروتين.
 * كلها داخل هوية نكبر الحالية: ألوان موجودة أصلًا (teal/amber/rose)،
 * حركة خفيفة للفرحة، وتحترم prefers-reduced-motion.
 */

export type DayPart = 'morning' | 'day' | 'evening' | 'night';

export const getDayPart = (hour: number): DayPart => {
  const safeHour = Number.isFinite(hour) ? Math.floor(hour) : -1;
  if (safeHour >= 5 && safeHour < 12) return 'morning';
  if (safeHour >= 12 && safeHour < 17) return 'day';
  if (safeHour >= 17 && safeHour < 21) return 'evening';
  return 'night';
};

export const DAY_PART_SPEC: Record<
  DayPart,
  { icon: string; greetingAr: string; greetingEn: string; noteAr: string; noteEn: string; glow: string }
> = {
  morning: {
    icon: '🌅',
    greetingAr: 'صباح الخير',
    greetingEn: 'Good morning',
    noteAr: 'بداية هادية، وخطوة صغيرة تكفي',
    noteEn: 'A calm start — one small step is enough',
    glow: 'radial-gradient(ellipse 70% 55% at 85% 0%, rgba(251,191,36,0.22), transparent 70%)',
  },
  day: {
    icon: '☀️',
    greetingAr: 'نهاركم سعيد',
    greetingEn: 'Have a lovely day',
    noteAr: 'وقت اللعب والتعلّم على مهلكم',
    noteEn: 'Time to play and learn, at your pace',
    glow: 'radial-gradient(ellipse 70% 55% at 85% 0%, rgba(45,212,191,0.20), transparent 70%)',
  },
  evening: {
    icon: '🌇',
    greetingAr: 'مساء الخير',
    greetingEn: 'Good evening',
    noteAr: 'وقت القرب والهدوء مع بعض',
    noteEn: 'A gentle time to be close together',
    glow: 'radial-gradient(ellipse 70% 55% at 85% 0%, rgba(232,106,61,0.20), transparent 70%)',
  },
  night: {
    icon: '🌙',
    greetingAr: 'ليلة هادية',
    greetingEn: 'A calm night',
    noteAr: 'وقت الراحة وحكاية قبل النوم',
    noteEn: 'Time to rest, and a story before sleep',
    glow: 'radial-gradient(ellipse 70% 55% at 85% 0%, rgba(129,140,248,0.18), transparent 70%)',
  },
};


/**
 * لحظة صغيرة للشخصية في مكان ليه معنى: أفاتار 32-44 + كلمة قصيرة.
 * دي أخف من NekbaarAgentMoment على العرض الضيق وفوق خلفية غامقة
 * (بطاقته ونصه الـsm بياكلوا مساحة وتباينه ما يناسبش هيرو الرئيسية)،
 * فبنبقيها من غير زخرفة إضافية: النجوم/القلوب من الأفاتار نفسه بس،
 * ومن غير تكرار مع انفجار الاحتفال أو نجوم الشجرة.
 * الشخصية والحركة من سياق NekbaarAgentProfileProvider دايمًا:
 * الأم مرجانية في كل الشاشات (الصحة ضمنها)، وإيقاف الحركة يسري هنا.
 * النص هو اللي بيوصّل المعنى لقارئ الشاشة، والأفاتار زخرفي.
 */
export const NourAgentMoment: React.FC<{
  isEn: boolean;
  textAr: string;
  textEn: string;
  mood?: NekbaarAgentMood;
  size?: number;
  dark?: boolean;
  testId?: string;
  className?: string;
  /** false لما الشاشة فيها حضور الشخصية أصلًا: الرسالة تفضل، من غير أفاتار مكرر. */
  showAvatar?: boolean;
}> = ({ isEn, textAr, textEn, mood = 'idle', size = 40, dark = false, testId, className = '', showAvatar = true }) => {
  const { profile, motionEnabled } = useNekbaarAgentProfile();
  const clampedSize = Math.max(32, Math.min(44, size));
  const isMother = profile === 'mother';
  return (
    <div
      data-testid={testId}
      data-agent-profile={profile}
      data-agent-mood={mood}
      className={`flex min-h-[44px] items-center gap-2 sm:gap-2.5 ${className}`}
    >
      {showAvatar && (
        <span aria-hidden="true" className="shrink-0">
          <NekbaarAgentAvatar
            size={clampedSize}
            profile={profile}
            mood={mood}
            motionEnabled={motionEnabled}
          />
        </span>
      )}
      <p
        className={`min-w-0 flex-1 break-words rounded-2xl rounded-ss-md border px-2.5 py-2 text-xs font-extrabold leading-snug sm:px-3 ${
          dark
            ? 'border-white/15 bg-white/10 text-white'
            : isMother
              ? 'border-[#e86a3d]/25 bg-[#fff1e8] text-[#7c2d12] dark:border-[#e86a3d]/35 dark:bg-[#2a1a16] dark:text-[#fed7aa]'
              : 'border-[#0d9488]/20 bg-[#e6f4f1] text-[#134e4a] dark:border-[#0d9488]/35 dark:bg-[#142430] dark:text-[#99f6e4]'
        }`}
      >
        {isEn ? textEn : textAr}
      </p>
    </div>
  );
};

/** أنماط الاحتفال الخفيف — تُرسم مرة واحدة في كل قسم يستخدمها. */
export const NourDelightStyles: React.FC = () => (
  <style>{`
    @keyframes nour-celebrate-pop {
      0% { opacity: 0; transform: translate(0, 6px) scale(0.5) rotate(0deg); }
      25% { opacity: 1; }
      100% { opacity: 0; transform: translate(var(--nour-dx), var(--nour-dy)) scale(1.05) rotate(var(--nour-rot)); }
    }
    @keyframes nour-leaf-in {
      from { opacity: 0; transform: scale(0.4); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes nour-star-in {
      0% { transform: scale(0.4) rotate(-18deg); }
      60% { transform: scale(1.25) rotate(6deg); }
      100% { transform: scale(1) rotate(0deg); }
    }
    .nour-celebrate-particle {
      position: absolute; left: 50%; top: 45%; pointer-events: none;
      font-size: 15px; line-height: 1; opacity: 0;
      animation: nour-celebrate-pop 1.35s ease-out forwards;
    }
    .nour-leaf { transform-origin: center; transform-box: fill-box; animation: nour-leaf-in 0.55s ease-out both; }
    .nour-star-earned { display: inline-block; animation: nour-star-in 0.5s ease-out both; }
    .nour-motion-off .nour-celebrate-particle { display: none; }
    .nour-motion-off .nour-leaf, .nour-motion-off .nour-star-earned { animation: none; }
    @media (prefers-reduced-motion: reduce) {
      .nour-celebrate-particle { display: none; }
      .nour-leaf, .nour-star-earned { animation: none; }
    }
  `}</style>
);

const PARTICLES = [
  { glyph: '★', color: '#f59e0b', dx: '-52px', dy: '-46px', rot: '-24deg', delay: '0ms' },
  { glyph: '♥', color: '#f43f5e', dx: '48px', dy: '-52px', rot: '18deg', delay: '60ms' },
  { glyph: '★', color: '#14b8a6', dx: '-70px', dy: '-8px', rot: '-40deg', delay: '110ms' },
  { glyph: '♥', color: '#e86a3d', dx: '68px', dy: '-12px', rot: '30deg', delay: '40ms' },
  { glyph: '★', color: '#fbbf24', dx: '-26px', dy: '-64px', rot: '12deg', delay: '90ms' },
  { glyph: '♥', color: '#fb7185', dx: '24px', dy: '-68px', rot: '-14deg', delay: '130ms' },
  { glyph: '★', color: '#2dd4bf', dx: '-44px', dy: '26px', rot: '22deg', delay: '150ms' },
  { glyph: '♥', color: '#f59e0b', dx: '46px', dy: '24px', rot: '-20deg', delay: '80ms' },
];

/**
 * وقت المهمة لدقائق اليوم، بأي صيغة متسجلة فعلًا:
 * 24 ساعة (17:00)، أو 12 ساعة عربي (07:30 م / ٠٧:٣٠ ص) أو AM/PM.
 * من غير وقت صالح = آخر اليوم، عشان «أول خطوة» تبقى الأقرب حقيقي
 * مش الأصغر أبجديًا (01:30 م كانت بتسبق 07:00 ص).
 */
export const taskTimeToMinutes = (time?: string | null): number => {
  if (!time) return Number.POSITIVE_INFINITY;
  const normalized = time
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  const match = normalized.match(/(?<!\d)(\d{1,2})\s*:\s*(\d{1,2})(?!\d)/);
  if (!match) return Number.POSITIVE_INFINITY;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  if (minute > 59 || hour > 24 || (hour === 24 && minute > 0)) {
    return Number.POSITIVE_INFINITY;
  }
  // العلامة بعد الوقت نفسه بس، ملزوقة أو منفصلة (07:30م / 7:30PM / مساءا):
  // كده «اليوم 07:30 ص» صباح، مش مساء عشان م «اليوم».
  const suffix = normalized.slice((match.index ?? 0) + match[0].length);
  const isPm = /^\s*(?:م|مساءً?ا?|pm|p\.m\.?)(?=$|[\s.,،])/i.test(suffix);
  const isAm = /^\s*(?:ص|صباحً?ا?|am|a\.m\.?)(?=$|[\s.,،])/i.test(suffix);
  // مع علامة ص/م الساعة 12 ساعة بس: 13:30 م مش وقت صالح يترتب في النص.
  if ((isPm || isAm) && (hour < 1 || hour > 12)) return Number.POSITIVE_INFINITY;
  if (isPm && hour < 12) hour += 12;
  if (isAm && hour === 12) hour = 0;
  return hour * 60 + minute;
};

/**
 * مقارنة وقتين للترتيب: اللي من غير وقت صالح في الآخر،
 * واتنين من غير وقت متساويين — طرح Infinity من Infinity كان بيرجع NaN
 * وبيخلي ترتيب القائمة غير ثابت.
 */
export const nourCompareTaskTimes = (
  a?: string | null,
  b?: string | null,
): number => {
  const aMinutes = taskTimeToMinutes(a);
  const bMinutes = taskTimeToMinutes(b);
  if (aMinutes === bMinutes) return 0;
  return aMinutes < bMinutes ? -1 : 1;
};

/**
 * موعد جاي فعلًا؟ تاريخ حقيقي، والنهاردة بوقت لسه ما فاتش.
 * وقت النهاردة التالف (مش فاضي ومش صالح) ما يتقدّمش كأقرب موعد:
 * كان بيتحسب آخر اليوم ويفضل «جاي» طول اليوم. اللي من غير وقت يفضل.
 */
export const nourIsUpcomingDateTime = (
  date: string | null | undefined,
  time: string | null | undefined,
  todayISO: string,
  nowMinutes: number,
): boolean => {
  if (!nourIsRealDateKey(date) || !date || !nourIsRealDateKey(todayISO)) return false;
  // وقت «دلوقتي» تالف ما يخفيش موعد النهاردة ولا يقدّمه: نرجع لأول اليوم.
  const safeNowMinutes = Number.isFinite(nowMinutes)
    ? Math.max(0, Math.min(1440, nowMinutes))
    : 0;
  if (date > todayISO) return true;
  if (date < todayISO) return false;
  if (!time?.trim()) return true;
  const minutes = taskTimeToMinutes(time);
  return Number.isFinite(minutes) && minutes >= safeNowMinutes;
};

/**
 * إرجاع التركيز بعد ما العنصر اللي كان عليه يختفي (حذف/فلتر/«المزيد» الأخير):
 * من غيره التركيز بيقع على body ولوحة المفاتيح تبدأ من أول الصفحة.
 * بنستنى رسم React يخلص، ونركّز من غير قفزة تمرير.
 */
export const nourFocusSoon = (
  getTarget: () => HTMLElement | null | undefined,
): void => {
  if (typeof window === 'undefined') return;
  window.setTimeout(() => getTarget()?.focus({ preventScroll: true }), 0);
};

/**
 * تاريخ اليوم المحلي YYYY-MM-DD من ساعة الجهاز، مش UTC:
 * toISOString كانت بترجع إمبارح في أول ساعات اليوم بالرياض (+03).
 */
export const nourLocalDateKey = (date: Date = new Date()): string => {
  // تاريخ تالف ما يطلعش «NaN-NaN-NaN» في مقارنة أو حقل تاريخ.
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/**
 * رقم اليوم المحلي لتدوير محتوى اليوم: قسمة Date.now على يوم كامل
 * كانت بتدوّر بتوقيت UTC، فالمحتوى يتبدل ٣ الفجر بالرياض مش نص الليل.
 */
export const nourLocalDayIndex = (date: Date = new Date()): number =>
  Number.isNaN(date.getTime())
    ? 0
    : Math.floor(
        Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
      );

/**
 * شهور كاملة من تاريخ ميلاد لحد النهاردة المحلي، أو null لو التاريخ
 * مش حقيقي أو لسه ما جاش. مولود ٣١ يناير يكمل شهر ٢٨ فبراير، ومولود
 * ٢٩ فبراير يكمل سنة ٢٨ فبراير في السنة العادية — مش يفضل ناقص شهر.
 */
export const nourCompletedMonths = (
  birthKey: string,
  now: Date = new Date(),
): number | null => {
  if (!nourIsRealDateKey(birthKey) || Number.isNaN(now.getTime())) return null;
  const [birthYear, birthMonth, birthDay] = birthKey.split('-').map(Number);
  if (birthKey > nourLocalDateKey(now)) return null;
  const daysInCurrentMonth = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
  ).getDate();
  const effectiveBirthDay = Math.min(birthDay, daysInCurrentMonth);
  return Math.max(
    0,
    (now.getFullYear() - birthYear) * 12 +
      now.getMonth() -
      (birthMonth - 1) -
      (now.getDate() < effectiveBirthDay ? 1 : 0),
  );
};

/**
 * تاريخ YYYY-MM-DD حقيقي في التقويم، مش مجرد شكله صح:
 * 2026-02-31 كان بيعدي بالregex وDate بيحوّله بهدوء لـ3 مارس،
 * فيتسجل يوم غير اللي اختاروه. السنة الكبيسة محسوبة.
 */
export const nourIsRealDateKey = (value?: string | null): boolean => {
  if (!value) return false;
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInMonth = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return day <= daysInMonth;
};

/**
 * مفتاح تاريخ معوّض لعرض تاريخ-بس في منطقة بلد مختلفة عن الجهاز:
 * منسّق التقويم بيبني ظهر اليوم بتوقيت الجهاز وبعدين يعرضه بتوقيت البلد،
 * فجهاز في أقصى غرب/شرق كان يزوّد أو ينقّص يوم عن الموعد المتسجل.
 * بنرجّع المفتاح مزاحًا بالفرق نفسه عشان اللي يتعرض هو اليوم المتسجل.
 * تاريخ مش حقيقي أو منطقة مش صالحة = المفتاح زي ما هو، من غير اختراع.
 */
export const nourDateKeyForTimeZoneDisplay = (
  dateKey: string,
  timeZone: string,
): string => {
  if (!nourIsRealDateKey(dateKey)) return dateKey;
  const [year, month, day] = dateKey.split('-').map(Number);
  const noonLocal = new Date(year, month - 1, day, 12);
  noonLocal.setFullYear(year);
  let shownKey: string;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(noonLocal);
    const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    shownKey = `${part('year')}-${part('month')}-${part('day')}`;
  } catch {
    return dateKey;
  }
  if (!nourIsRealDateKey(shownKey) || shownKey === dateKey) return dateKey;
  const shiftDays = Math.round(
    (Date.UTC(year, month - 1, day) -
      Date.UTC(...(shownKey.split('-').map(Number) as [number, number, number]).map(
        (value, index) => (index === 1 ? value - 1 : value),
      ) as [number, number, number])) /
      86_400_000,
  );
  // إزاحة عبر حدود السنة وسنة أقل من 100 من غير ما Date يحوّلها لـ19xx.
  const adjusted = new Date(Date.UTC(2000, month - 1, day + shiftDays, 12));
  adjusted.setUTCFullYear(year + (adjusted.getUTCFullYear() - 2000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(adjusted.getUTCFullYear()).padStart(4, '0')}-${pad(adjusted.getUTCMonth() + 1)}-${pad(adjusted.getUTCDate())}`;
};

/**
 * نافذة عرض آمنة لقائمة طويلة: عدد معروض محدود وعدد مخفي صريح،
 * عشان مئات البطاقات ما ترسمش مرة واحدة وتزحم الموبايل.
 * أي قيم غريبة (NaN/سالب/كسور) بتتظبط قبل ما توصل للشاشة.
 */
export const NOUR_LIST_PAGE_SIZE = 24;

export const nourListWindow = (
  total: number,
  visible: number,
  pageSize: number = NOUR_LIST_PAGE_SIZE,
): { shown: number; hidden: number; nextVisible: number } => {
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const safePage = Number.isFinite(pageSize) && pageSize >= 1 ? Math.floor(pageSize) : NOUR_LIST_PAGE_SIZE;
  const safeVisible = Number.isFinite(visible) && visible >= 1 ? Math.floor(visible) : safePage;
  const shown = Math.min(safeTotal, safeVisible);
  return { shown, hidden: safeTotal - shown, nextVisible: shown + safePage };
};

/**
 * يوم مهمة شهرية صالح للعرض (1–31 صحيح)، وإلا null:
 * مهمة شهرية من غير يوم متسجل ما تتقدّمش كأنها «يوم 1»،
 * ويوم 45 ما يتعرضش كأنه يوم موجود في الشهر.
 */
export const nourSafeDayOfMonth = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 31
    ? value
    : null;

/** عدّاد آمن للعرض: NaN/سالب/كسور ما يظهروش في نجوم أو شجرة أو aria. */
export const nourSafeCount = (value: number): number =>
  Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;

/**
 * قياس نمو آمن للعرض بنفس حدود التسجيل بالظبط (طول 1–250 سم،
 * وزن 0.1–200 كجم): قيمة جاية من سجل قديم/تفاصيل حرة بره الواقع
 * ما تتعرضش كقياس حقيقي، وترجع null بدل رقم وهمي أو صفر.
 */
export const nourSafeGrowthMeasurement = (
  value: unknown,
  kind: 'heightCm' | 'weightKg',
): number | null => {
  // نص القياس لازم يكون رقمًا عشريًا صريحًا: «1e2»/«0x64» من تفاصيل حرة
  // ما يتحولوش بهدوء لقياس 100 ما اتسجلش كده أصلًا.
  const numeric = typeof value === 'number'
    ? value
    : typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value.trim())
      ? Number(value.trim())
      : Number.NaN;
  if (!Number.isFinite(numeric)) return null;
  const [min, max] = kind === 'heightCm' ? [1, 250] : [0.1, 200];
  return numeric >= min && numeric <= max ? numeric : null;
};

/**
 * عرض قياس النمو برقم عشري واحد بالكتير، زي خطوة الإدخال (0.1):
 * قيمة متسجلة بكسور طويلة ما تزحمش البطاقة ولا توحي بدقة مش موجودة.
 * بره حدود القياس = null، مش صفر ولا رقم وهمي.
 */
export const nourFormatGrowthMeasurement = (
  value: unknown,
  kind: 'heightCm' | 'weightKg',
): string | null => {
  const safe = nourSafeGrowthMeasurement(value, kind);
  if (safe === null) return null;
  const rounded = Math.round(safe * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};

/**
 * تاريخ عرض آمن: تاريخ تالف/ناقص ما يظهرش «Invalid Date» في سجل الطفل،
 * ويرجع null عشان المكان يخفي سطر التاريخ بهدوء بدل ما يخترع يوم.
 */
export const nourSafeDateLabel = (
  value: unknown,
  isEn: boolean,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
): string | null => {
  if (typeof value !== 'string' || !value.trim()) return null;
  const trimmed = value.trim();
  // 2026-02-31 كان Date بيحوّلها بهدوء لـ3 مارس ويعرض يوم ما اتسجلش.
  const dateKey = trimmed.match(/^(\d{4}-\d{2}-\d{2})(?=$|[T ])/);
  if (dateKey && !nourIsRealDateKey(dateKey[1])) return null;
  // تاريخ بس من غير وقت: Date بيقراه UTC، فغرب جرينتش كان يعرض اليوم
  // اللي قبله (13 ديسمبر تبقى 12). اليوم المتسجل هو اللي يتعرض زي ما هو.
  const dateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  let date: Date;
  if (dateOnly) {
    date = new Date(2000, Number(dateOnly[2]) - 1, Number(dateOnly[3]), 12);
    // سنة أقل من 100: منشئ Date كان بيحوّلها لـ19xx.
    date.setFullYear(Number(dateOnly[1]));
  } else {
    date = new Date(trimmed);
  }
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(isEn ? 'en' : 'ar', options);
};

/**
 * رسائل خطأ لطيفة للمستخدم: عمرها ما تعرض نص القاعدة/الحفظ الخام
 * (ممكن يكون فيه تفاصيل تقنية أو بيانات)، وبتقول بهدوء إيه اللي حصل
 * وإيه الخطوة الجاية. التشخيص بيبقى في logNourSafeDiagnostic بس.
 */
export type NourErrorKind = 'save' | 'load';

export const nourGentleErrorMessage = (isEn: boolean, kind: NourErrorKind): string =>
  kind === 'save'
    ? isEn
      ? 'Sorry, that did not save. Please try again when you are ready.'
      : 'معلش، ما اتحفظش. جرّبوا تاني على مهلكم.'
    : isEn
      ? 'Sorry, we could not bring up what was saved just now. Please try again.'
      : 'معلش، ما قدرناش نجيب اللي اتسجل دلوقتي. جرّبوا تاني على مهلكم.';

export type NourDiagnosticCategory =
  | 'network'
  | 'session'
  | 'permission'
  | 'duplicate'
  | 'validation'
  | 'unknown';

/** تصنيف آمن للخطأ من غير ما نحتفظ بنصه أو أي بيانات جواه. */
export const nourSafeDiagnosticCategory = (raw: unknown): NourDiagnosticCategory => {
  const text = (
    typeof raw === 'string'
      ? raw
      : raw instanceof Error
        ? raw.message
        : raw && typeof raw === 'object' && 'message' in raw
          ? String((raw as { message?: unknown }).message ?? '')
          : ''
  ).toLowerCase();
  if (/fetch|network|offline|timeout|timed out|connection/.test(text)) return 'network';
  if (/jwt|session|auth|unauthenticated|not authenticated|expired/.test(text)) return 'session';
  if (/permission|policy|rls|forbidden|not allowed|42501/.test(text)) return 'permission';
  if (/duplicate|unique|already exists|23505/.test(text)) return 'duplicate';
  if (/invalid|validation|check constraint|not-null|23502|23514|22p02/.test(text)) return 'validation';
  return 'unknown';
};

/**
 * تشخيص للمطورين بس: اسم العملية الداخلية وتصنيف الخطأ،
 * من غير نص خام ولا أسماء ولا معرّفات. scope لازم يكون ثابت داخلي،
 * وبننضفه احتياطيًا لأي حاجة غير حروف/أرقام/-/_.
 */
export const logNourSafeDiagnostic = (scope: string, raw: unknown): void => {
  const safeScope = scope.replace(/[^a-z0-9_-]/gi, '-').slice(0, 64) || 'unknown-scope';
  console.warn(`[nekbaar] ${safeScope}: ${nourSafeDiagnosticCategory(raw)}`);
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** لحظة احتفال صغيرة: نجوم وقلوب خفيفة فوق العنصر اللي خلص. */
export const CelebrationBurst: React.FC<{ burstKey: number }> = ({ burstKey }) => {
  const { motionEnabled } = useNekbaarAgentProfile();
  if (!motionEnabled || prefersReducedMotion()) return null;
  return (
  <span key={burstKey} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-visible">
    {PARTICLES.map((p, i) => (
      <span
        key={i}
        className="nour-celebrate-particle"
        style={
          {
            color: p.color,
            animationDelay: p.delay,
            '--nour-dx': p.dx,
            '--nour-dy': p.dy,
            '--nour-rot': p.rot,
          } as React.CSSProperties
        }
      >
        {p.glyph}
      </span>
    ))}
  </span>
  );
};

/** نجوم مكتسبة فعليًا = عدد المهام المنجزة، من غير أي رقم وهمي. */
export const EarnedStars: React.FC<{ done: number; isEn: boolean; dark?: boolean }> = ({
  done,
  isEn,
  dark = false,
}) => {
  const { motionEnabled } = useNekbaarAgentProfile();
  const safeDone = nourSafeCount(done);
  if (safeDone <= 0) return null;
  const shown = Math.min(safeDone, 10);
  return (
    <span
      className={`inline-flex flex-wrap items-center gap-1 ${motionEnabled ? '' : 'nour-motion-off'}`}
      role="img"
      aria-label={isEn ? `${safeDone} stars earned today` : `${safeDone} نجمة كسبتوها النهاردة`}
    >
      {Array.from({ length: shown }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="nour-star-earned text-sm leading-none text-amber-400"
          style={{ animationDelay: `${i * 70}ms` }}
        >
          ★
        </span>
      ))}
      {safeDone > shown && (
        <span aria-hidden="true" className={`text-[11px] font-black tabular-nums ${dark ? 'text-white/85' : 'text-[var(--color-muted)]'}`}>
          +{safeDone - shown}
        </span>
      )}
    </span>
  );
};

const LEAF_SPOTS: Array<[number, number, number]> = [
  [50, 30, 13], [34, 40, 10], [66, 40, 10], [42, 20, 9], [58, 20, 9],
  [28, 52, 8], [72, 52, 8], [50, 46, 10], [38, 58, 7], [62, 58, 7],
  [50, 12, 7], [30, 30, 7],
];

/**
 * شجرة نمو اليوم: ورقة جديدة مع كل خطوة منجزة فعليًا،
 * ونجوم فوقها لما اليوم يكتمل. من غير مهام = بذرة هادية.
 */
export const GrowthTree: React.FC<{
  done: number;
  total: number;
  isEn: boolean;
  dark?: boolean;
}> = ({ done, total, isEn, dark = false }) => {
  const { motionEnabled } = useNekbaarAgentProfile();
  const safeTotal = nourSafeCount(total);
  const safeDone = Math.min(nourSafeCount(done), safeTotal);
  const ratio = safeTotal > 0 ? safeDone / safeTotal : 0;
  const leaves = safeTotal === 0 ? 0 : Math.max(safeDone > 0 ? 1 : 0, Math.round(ratio * LEAF_SPOTS.length));
  const complete = safeTotal > 0 && safeDone >= safeTotal;
  const shortLabel =
    safeTotal === 0
      ? isEn
        ? 'A seed waiting for its first step'
        : 'بذرة مستنية أول خطوة'
      : complete
        ? isEn
          ? 'Every step is done'
          : 'كل الخطوات خلصت'
        : isEn
          ? `${safeDone} of ${safeTotal} steps`
          : `${safeDone} من ${safeTotal} خطوات`;

  return (
    <div className={`flex items-center gap-2.5 sm:gap-3 ${motionEnabled ? '' : 'nour-motion-off'}`}>
      {/* الشجرة زخرفية لقارئ الشاشة: النص وشريط التقدم بيقولوا نفس المعلومة مرة واحدة */}
      <svg
        viewBox="0 0 100 100"
        className="h-14 w-14 shrink-0 sm:h-[4.5rem] sm:w-[4.5rem]"
        aria-hidden="true"
      >
        {/* الأرض */}
        <ellipse cx="50" cy="92" rx="30" ry="5" fill={dark ? 'rgba(255,255,255,0.18)' : 'rgba(13,148,136,0.18)'} />
        {safeTotal === 0 ? (
          <>
            <path d="M50 92 C50 84 50 80 50 76" stroke="#0d9488" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M50 78 C42 78 38 72 38 66 C45 66 50 70 50 78Z" fill="#14b8a6" />
            <path d="M50 76 C58 76 62 70 62 64 C55 64 50 68 50 76Z" fill="#2dd4bf" />
          </>
        ) : (
          <>
            {/* الجذع بيطول شوية مع التقدم */}
            <path
              d={`M50 92 C49 ${88 - ratio * 8} 49 ${76 - ratio * 10} 50 ${66 - ratio * 8}`}
              stroke="#92600f"
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
            />
            {/* تاج باهت يوضح مكان النمو الجاي، والأوراق الحقيقية فوقه */}
            {LEAF_SPOTS.map(([cx, cy, r], i) => (
              <circle key={`ghost-${i}`} cx={cx} cy={cy} r={r} fill={dark ? 'rgba(255,255,255,0.10)' : 'rgba(13,148,136,0.10)'} />
            ))}
            {LEAF_SPOTS.slice(0, leaves).map(([cx, cy, r], i) => (
              <circle
                key={`leaf-${i}`}
                className="nour-leaf"
                cx={cx}
                cy={cy}
                r={r}
                fill={i % 3 === 2 ? '#2dd4bf' : i % 3 === 1 ? '#14b8a6' : '#0d9488'}
                style={{ animationDelay: `${i * 60}ms` }}
              />
            ))}
            {complete &&
              [[36, 26], [64, 26], [50, 44]].map(([cx, cy], i) => (
                <text key={`star-${i}`} x={cx} y={cy} textAnchor="middle" fontSize="13" fill="#fbbf24" className="nour-leaf" style={{ animationDelay: `${i * 120}ms` }}>
                  ★
                </text>
              ))}
          </>
        )}
      </svg>
      <div className="min-w-0 flex-1">
        <p className={`text-xs font-black leading-snug ${dark ? 'text-white' : 'text-[var(--color-text)]'}`}>
          {complete ? (isEn ? '🌳 In full bloom' : '🌳 مزهرة كلها') : isEn ? '🌱 Today’s tree' : '🌱 شجرة اليوم'}
        </p>
        <p className={`mt-0.5 text-[11px] font-bold leading-snug tabular-nums ${dark ? 'text-white/80' : 'text-[var(--color-muted)]'}`}>
          {shortLabel}
        </p>
        {safeTotal > 0 && (
          <div
            className={`mt-1.5 h-2 overflow-hidden rounded-full ${dark ? 'bg-white/20' : 'bg-teal-500/15'}`}
            role="progressbar"
            aria-valuenow={safeDone}
            aria-valuemin={0}
            aria-valuemax={safeTotal}
            aria-label={isEn ? 'Today’s steps progress' : 'تقدم خطوات اليوم'}
          >
            <div
              className={`h-full rounded-full bg-gradient-to-r from-teal-500 to-amber-400 motion-reduce:transition-none ${motionEnabled ? 'transition-[width] duration-700 ease-out' : ''}`}
              style={{ width: `${Math.round(ratio * 100)}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * ميلان خفيف جدًا عند المؤشر (درجة واحدة بالكتير) لعمق البطاقة،
 * من غير ما يزعج اللمس على الموبايل أو يتحرك مع تقليل الحركة.
 */
export const useGentleTilt = () => {
  const { motionEnabled } = useNekbaarAgentProfile();
  const frame = useRef<number | null>(null);
  const element = useRef<HTMLElement | null>(null);
  // قياس البطاقة مرة واحدة لكل دخول: getBoundingClientRect مع كل حركة
  // مؤشر كان بيجبر المتصفح يعيد حساب التخطيط، والقياس بعد الميلان
  // نفسه بيتحرك فيعمل اهتزاز صغير. المقاس قبل الميلان أثبت وأرخص.
  const rectCache = useRef<{ el: HTMLElement; rect: DOMRect } | null>(null);

  const clearTilt = useCallback(() => {
    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = null;
    rectCache.current = null;
    if (element.current) {
      // تقليل الحركة اتفعّل والميلان قائم: الإلغاء فوري، مش انتقال 160ms.
      if (prefersReducedMotion()) element.current.style.transition = 'none';
      element.current.style.transform = '';
      element.current.style.willChange = '';
    }
  }, []);

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'mouse' || !motionEnabled || prefersReducedMotion()) return;
    const el = event.currentTarget;
    if (rectCache.current?.el !== el) {
      rectCache.current = { el, rect: el.getBoundingClientRect() };
    }
    const rect = rectCache.current.rect;
    if (!rect.width || !rect.height) return;
    // تمرير الصفحة والمؤشر فوق البطاقة ما يزوّدش الميلان عن حده.
    const clamp = (value: number) => Math.max(-0.5, Math.min(0.5, value));
    const px = clamp((event.clientX - rect.left) / rect.width - 0.5);
    const py = clamp((event.clientY - rect.top) / rect.height - 0.5);
    element.current = el;
    // will-change وقت الحركة بس: دايمًا على كل بطاقة = طبقات رسم كتير على الموبايل.
    if (el.style.willChange !== 'transform') el.style.willChange = 'transform';
    if (el.style.transition === 'none') el.style.transition = 'transform 160ms ease-out';
    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      // على العنصر مباشرة: حركة المؤشر ما تعيدش رسم البطاقة وولادها كل فريم.
      el.style.transform =
        `perspective(900px) rotateX(${(-py * 1.6).toFixed(2)}deg) rotateY(${(px * 1.6).toFixed(2)}deg) translateY(-1px)`;
    });
  }, [motionEnabled]);

  const onPointerLeave = clearTilt;

  // إيقاف الحركة يلغي أي ميلان قائم فورًا، مش بس يمنع الجديد.
  useEffect(() => {
    if (!motionEnabled) clearTilt();
  }, [motionEnabled, clearTilt]);

  // وتفعيل تقليل الحركة من النظام والميلان قائم يلغيه برضه فورًا.
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return;
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) clearTilt();
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [clearTilt]);

  useEffect(
    () => () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    },
    [],
  );

  return {
    onPointerMove,
    onPointerLeave,
    style: {
      transition: motionEnabled ? 'transform 160ms ease-out' : 'none',
    } as React.CSSProperties,
  };
};

/** غلاف بطاقة بميلان خفيف — للبطاقات المتكررة زي مهام الروتين. */
export const GentleTiltCard: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => {
  const tilt = useGentleTilt();
  return (
    <div
      className={`relative ${className || ''}`}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
      onPointerCancel={tilt.onPointerLeave}
      style={tilt.style}
    >
      {children}
    </div>
  );
};

/**
 * نص لحظة مشاركة آمن: عدد الخطوات بس — من غير اسم طفل ولا صورة
 * ولا صحة ولا مكان. أي قيمة غريبة بتتظبط، ومفيش مشاركة من غير خطوات.
 */
export const buildSafeFamilyShareText = (done: number, total: number, isEn: boolean): string | null => {
  const safeTotal = nourSafeCount(total);
  const safeDone = Math.min(nourSafeCount(done), safeTotal);
  if (safeDone <= 0) return null;
  return isEn
    ? `Today we finished ${safeDone} of ${safeTotal} small steps together on Nekbaar 💛 One small step at a time.`
    : `النهاردة خلّصنا ${safeDone} من ${safeTotal} خطوات صغيرة مع بعض في نكبر 💛 خطوة صغيرة كل مرة.`;
};

/**
 * نور — لحظة مشاركة آمنة من الرئيسية، بموافقة ولي الأمر كل مرة:
 * معاينة النص بالظبط الأول، ثم تأكيد صريح، ثم مشاركة/نسخ بضغطة ولي
 * الأمر بس. مفيش إرسال تلقائي، والموافقة بتتصفّر بعد المشاركة أو الإلغاء.
 */
export const SafeFamilyShareMoment: React.FC<{
  isEn: boolean;
  done: number;
  total: number;
  onShowToast?: (msg: string) => void;
}> = ({ isEn, done, total, onShowToast }) => {
  const [open, setOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const shareText = buildSafeFamilyShareText(done, total, isEn);
  if (!shareText) return null;

  const close = () => { setOpen(false); setConsent(false); };
  const share = async () => {
    if (!consent || busy) return;
    setBusy(true);
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ text: shareText });
        onShowToast?.(isEn ? 'Shared 💛' : 'اتشاركت 💛');
      } else if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        onShowToast?.(isEn ? 'Copied — paste it wherever you like 💛' : 'اتنسخت — الصقوها في المكان اللي تحبوه 💛');
      } else {
        onShowToast?.(isEn ? 'Sharing is not available on this device.' : 'المشاركة مش متاحة على الجهاز ده.');
        return;
      }
      close();
    } catch {
      // إلغاء ولي الأمر من نافذة المشاركة مش خطأ — الموافقة تفضل لحد ما يقرر.
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-testid="home-safe-share-moment" className="min-w-0 max-w-full rounded-2xl border border-white/15 bg-white/[0.08] p-3.5">
      {!open ? (
        <div className="flex flex-wrap items-center gap-3">
          <NourAgentMoment
            isEn={isEn}
            dark
            size={40}
            mood="celebrate"
            className="min-w-0 flex-1 basis-56"
            textAr="لحظة حلوة تستاهل تتحكي؟ شاركوها بأمان، من غير اسم ولا صورة"
            textEn="A sweet moment worth telling? Share it safely — no name, no photo"
          />
          <button
            type="button"
            data-testid="home-safe-share-open-btn"
            onClick={() => setOpen(true)}
            className="min-h-11 min-w-11 max-w-full shrink-0 break-words rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-black text-white transition-colors motion-reduce:transition-none hover:bg-white/20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {isEn ? 'Share today’s moment' : 'شاركوا لحظة النهاردة'}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs font-black text-white">{isEn ? 'This exact text only:' : 'النص ده بالظبط بس:'}</p>
          <p data-testid="home-safe-share-preview" className="break-words rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm font-bold leading-relaxed text-white">{shareText}</p>
          <p className="text-[11px] font-semibold leading-relaxed text-white/80">
            {isEn
              ? 'No child name, photo, health or location is included. Nothing is sent until you tap share.'
              : 'من غير اسم طفل ولا صورة ولا صحة ولا مكان. ومفيش حاجة بتتبعت غير لما تضغطوا مشاركة.'}
          </p>
          <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2.5 break-words text-xs font-extrabold leading-snug text-white">
            <input
              type="checkbox"
              data-testid="home-safe-share-consent"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-[#0d9488]"
            />
            {isEn ? 'I am the parent/guardian and I agree to share this text only.' : 'أنا ولي الأمر وموافق على مشاركة النص ده بس.'}
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="home-safe-share-btn"
              aria-disabled={!consent || busy || undefined}
              aria-busy={busy}
              onClick={() => void share()}
              className={`min-h-11 min-w-11 max-w-full break-words rounded-xl px-4 text-xs font-black text-white transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${consent && !busy ? 'bg-[#0f766e] hover:bg-[#115e59] cursor-pointer' : 'bg-white/20 cursor-not-allowed opacity-70'}`}
            >
              {busy ? (isEn ? 'One moment…' : 'لحظة…') : isEn ? 'Share / copy' : 'مشاركة / نسخ'}
            </button>
            <button
              type="button"
              data-testid="home-safe-share-cancel-btn"
              onClick={close}
              className="min-h-11 min-w-11 max-w-full break-words rounded-xl border border-white/25 bg-transparent px-4 text-xs font-black text-white transition-colors motion-reduce:transition-none hover:bg-white/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {isEn ? 'Not now' : 'مش دلوقتي'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
