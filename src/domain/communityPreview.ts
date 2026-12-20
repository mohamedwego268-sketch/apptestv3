// مجتمع الأهل — معاينة تجريبية فقط.
// لا يوجد هنا أي اتصال بخادم مجتمع عام: الحالة دي بتتحفظ داخل مساحة
// الأسرة الحالية، والأمثلة المعروضة للمعاينة. المجتمع الحي يحتاج ربطًا
// حقيقيًا وسياسة خصوصية وإشرافًا فعليًا قبل أي ادعاء غير كده.

export type CommunityTopicId = 'sleep' | 'nutrition' | 'nursery' | 'behavior' | 'experiences';

export interface CommunityCircle {
  id: string;
  icon: string;
  topicId: CommunityTopicId | 'all';
  ageBandAr: string;
  ageBandEn: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  /** كلمات بتطابق وسم العمر في المنشورات عشان الدائرة تصفّي الخلاصة. */
  ageHints: string[];
}

// دوائر أهل حسب العمر والاهتمام — تصنيف للاكتشاف والتصفية في المعاينة،
// مش مجموعات حية ولا فيها أعضاء حقيقيون بعد.
export const COMMUNITY_CIRCLES: CommunityCircle[] = [
  {
    id: 'circle-0-2-sleep', icon: '🌙', topicId: 'sleep',
    ageBandAr: '٠–٢ سنة', ageBandEn: '0–2 yrs',
    titleAr: 'نوم وروتين الصغيرين', titleEn: 'Baby sleep & routine',
    descAr: 'ليالي أهدى وروتين ثابت لأول سنتين.', descEn: 'Calmer nights and steady routines for the first two years.',
    ageHints: ['سنة', 'شهران', 'شهر', '0–2', 'رضع'],
  },
  {
    id: 'circle-0-2-nutrition', icon: '🍎', topicId: 'nutrition',
    ageBandAr: '٠–٢ سنة', ageBandEn: '0–2 yrs',
    titleAr: 'أول أكلات وفطور بسيط', titleEn: 'First foods & simple breakfasts',
    descAr: 'أفكار تغذية هادية بعد عمر السنة.', descEn: 'Gentle nutrition ideas after twelve months.',
    ageHints: ['سنة', 'شهران', 'شهر', '0–2'],
  },
  {
    id: 'circle-2-5-nursery', icon: '🎒', topicId: 'nursery',
    ageBandAr: '٢–٥ سنوات', ageBandEn: '2–5 yrs',
    titleAr: 'حضانة وصباح هادي', titleEn: 'Nursery & calm mornings',
    descAr: 'وداع واضح وروتين صباحي من غير توتر.', descEn: 'Clear goodbyes and calmer nursery mornings.',
    ageHints: ['2–5', '3 سنوات', '4 سنوات', '5 سنوات', 'سنتان'],
  },
  {
    id: 'circle-2-5-behavior', icon: '💛', topicId: 'behavior',
    ageBandAr: '٢–٥ سنوات', ageBandEn: '2–5 yrs',
    titleAr: 'مشاعر وشاشات ولعب', titleEn: 'Feelings, screens & play',
    descAr: 'بدائل لعب وحدود هادية للشاشات.', descEn: 'Play alternatives and gentle screen limits.',
    ageHints: ['2–5', '3 سنوات', '4 سنوات', '5 سنوات', 'سنتان'],
  },
  {
    id: 'circle-5-8-school', icon: '🏫', topicId: 'nursery',
    ageBandAr: '٥–٨ سنوات', ageBandEn: '5–8 yrs',
    titleAr: 'مدرسة واستقلالية', titleEn: 'School & independence',
    descAr: 'لانش بوكس وواجبات وخطوات استقلال صغيرة.', descEn: 'Lunchboxes, homework and small independence steps.',
    ageHints: ['5–8', '5 سنوات', '6 سنوات', '7 سنوات', '8 سنوات'],
  },
  {
    id: 'circle-all-experiences', icon: '✨', topicId: 'experiences',
    ageBandAr: 'كل الأعمار', ageBandEn: 'All ages',
    titleAr: 'تجارب أهل ولحظات حلوة', titleEn: 'Parent experiences & sweet moments',
    descAr: 'تجارب يومية بسيطة من غير مقارنة.', descEn: 'Simple everyday experiences, no comparison.',
    ageHints: [],
  },
];

export interface CommunityNotification {
  id: string;
  kind: 'post' | 'comment' | 'circle' | 'safety' | 'report';
  textAr: string;
  textEn: string;
  read: boolean;
}

export interface CommunityReport {
  id: string;
  postId: number;
  reason: 'privacy' | 'unsafe' | 'spam' | 'other';
}

export interface CommunityPreviewState {
  savedPostIds: number[];
  joinedCircleIds: string[];
  mutedAuthorKeys: string[];
  blockedAuthorKeys: string[];
  reports: CommunityReport[];
  notifications: CommunityNotification[];
  /** ملف الأهل الآمن: إظهار مرحلة العمر بس، أو إخفاء الاسم تمامًا. */
  profileVisibility: 'age-only' | 'hidden';
  /** المدينة العامة اختيارية ومقفولة افتراضيًا — الموقع الدقيق ممنوع دايمًا. */
  showCity: boolean;
}

export const EMPTY_COMMUNITY_PREVIEW_STATE: CommunityPreviewState = {
  savedPostIds: [],
  joinedCircleIds: [],
  mutedAuthorKeys: [],
  blockedAuthorKeys: [],
  reports: [],
  notifications: [],
  profileVisibility: 'age-only',
  showCity: false,
};

const cleanIds = (value: unknown, max: number): number[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<number>();
  return value.slice(0, max).filter((id): id is number =>
    typeof id === 'number' && Number.isInteger(id) && id > 0 && !seen.has(id) && Boolean(seen.add(id)));
};

const cleanKeys = (value: unknown, max: number): string[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.slice(0, max).flatMap((item) => {
    if (typeof item !== 'string') return [];
    const key = item.trim().slice(0, 80);
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [key];
  });
};

/** بيانات محفوظة قديمة/تالفة ما تكسرش الشاشة ولا تتخزن بلا سقف. */
export const cleanCommunityPreviewState = (value: unknown): CommunityPreviewState => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ...EMPTY_COMMUNITY_PREVIEW_STATE };
  }
  const raw = value as Partial<CommunityPreviewState>;
  const circleIds = new Set(COMMUNITY_CIRCLES.map((circle) => circle.id));
  const reports = Array.isArray(raw.reports)
    ? raw.reports.slice(0, 50).flatMap((report) => {
        if (!report || typeof report !== 'object') return [];
        const item = report as Partial<CommunityReport>;
        if (typeof item.id !== 'string' || !item.id.trim()
          || typeof item.postId !== 'number' || !Number.isInteger(item.postId) || item.postId <= 0
          || !['privacy', 'unsafe', 'spam', 'other'].includes(item.reason || '')) return [];
        return [{ id: item.id.slice(0, 80), postId: item.postId, reason: item.reason as CommunityReport['reason'] }];
      })
    : [];
  const notifications = Array.isArray(raw.notifications)
    ? raw.notifications.slice(0, 30).flatMap((note) => {
        if (!note || typeof note !== 'object') return [];
        const item = note as Partial<CommunityNotification>;
        if (typeof item.id !== 'string' || !item.id.trim()
          || typeof item.textAr !== 'string' || typeof item.textEn !== 'string'
          || !['post', 'comment', 'circle', 'safety', 'report'].includes(item.kind || '')) return [];
        return [{
          id: item.id.slice(0, 80),
          kind: item.kind as CommunityNotification['kind'],
          textAr: item.textAr.slice(0, 200),
          textEn: item.textEn.slice(0, 200),
          read: item.read === true,
        }];
      })
    : [];
  return {
    savedPostIds: cleanIds(raw.savedPostIds, 200),
    joinedCircleIds: cleanKeys(raw.joinedCircleIds, 20).filter((id) => circleIds.has(id)),
    mutedAuthorKeys: cleanKeys(raw.mutedAuthorKeys, 100),
    blockedAuthorKeys: cleanKeys(raw.blockedAuthorKeys, 100),
    reports,
    notifications,
    profileVisibility: raw.profileVisibility === 'hidden' ? 'hidden' : 'age-only',
    showCity: raw.showCity === true,
  };
};

export type UnsafeCommunityTextReason = 'external-link' | 'phone' | 'email' | 'precise-location';

/**
 * حارس سلامة قبل الحفظ: روابط خارجية وأرقام تواصل وبريد وعناوين دقيقة
 * ما تدخلش منشور/تعليق/لحظة أصلًا في المعاينة. ده مش إشرافًا حيًا —
 * الإشراف الفعلي شرط قبل أي مجتمع عام.
 */
export const detectUnsafeCommunityText = (text: string): UnsafeCommunityTextReason[] => {
  const value = String(text || '');
  const reasons: UnsafeCommunityTextReason[] = [];
  if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|me|sa|eg|app|link|xyz)\b)/i.test(value)) {
    reasons.push('external-link');
  }
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(value)) reasons.push('email');
  // أرقام عربية/هندية ومفصولات: ٧ أرقام فأكتر متتالية = رقم تواصل محتمل.
  const digitsOnly = value
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    // تاريخ ISO مش رقم تواصل.
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ');
  if (/(?:\+?\d[\s\-()]{0,2}){7,}\d/.test(digitsOnly)) reasons.push('phone');
  if (/(العنوان|شارع|عمارة|شقة\s*رقم|إحداثيات|لوكيشن|موقعنا\s*بالظبط|gps)/i.test(value)) {
    reasons.push('precise-location');
  }
  return reasons;
};

export const unsafeCommunityTextMessage = (
  reasons: UnsafeCommunityTextReason[],
  isEn: boolean,
): string => {
  const labels: Record<UnsafeCommunityTextReason, { ar: string; en: string }> = {
    'external-link': { ar: 'روابط خارجية', en: 'external links' },
    phone: { ar: 'أرقام تواصل', en: 'contact numbers' },
    email: { ar: 'بريد إلكتروني', en: 'email addresses' },
    'precise-location': { ar: 'عنوان أو موقع دقيق', en: 'a precise address or location' },
  };
  const list = reasons.map((reason) => (isEn ? labels[reason].en : labels[reason].ar)).join(isEn ? ', ' : '، ');
  return isEn
    ? `For everyone's safety, please remove ${list} before saving.`
    : `لأمان الكل، شيلوا ${list} قبل الحفظ.`;
};

/** مفتاح كاتب ثابت للكتم/الحظر المحلي — من الاسم المعروض بس. */
export const communityAuthorKey = (authorAr: string, authorEn: string): string =>
  `${String(authorAr || '').trim().toLowerCase()}|${String(authorEn || '').trim().toLowerCase()}`.slice(0, 80);

export const circleMatchesPost = (
  circle: CommunityCircle,
  post: { topicId: CommunityTopicId; childAgeLabelAr: string; childAgeLabelEn: string },
): boolean => {
  if (circle.topicId !== 'all' && circle.topicId !== post.topicId) return false;
  if (!circle.ageHints.length) return true;
  const age = `${post.childAgeLabelAr} ${post.childAgeLabelEn}`;
  return circle.ageHints.some((hint) => age.includes(hint));
};
