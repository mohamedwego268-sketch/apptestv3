import { CountryCode, LanguageCode } from './familySpaceCore';

// أسماء التنقل بتوضح الجمهور من العنوان نفسه (مجتمع/إشعارات الأهل،
// ألعاب الأطفال) عشان السطح الحساس ما يبانش كأنه للطفل.
export const OFFICIAL_BRAND_SLOGAN_AR = 'مساحة تجمعنا.. وبحبهم نكبر';
export const OFFICIAL_BRAND_SLOGAN_EN = 'Our shared space.. growing with love';

export const UI_STRINGS: Record<LanguageCode, Record<string, string>> = {
  ar: {
    brandName: 'نكبر',
    brandSlogan: OFFICIAL_BRAND_SLOGAN_AR,
    navHome: 'الرئيسية',
    navChildren: 'الأطفال',
    navRoutine: 'الروتين اليومي',
    navCalendar: 'التقويم الأسري',
    navWishes: 'الأمنيات والأحلام',
    navMedical: 'الصحة والمتابعة',
    navMedia: 'فيديوهات ومحتوى',
    navCommunity: 'مجتمع الأهل',
    navChat: 'المحادثات الداخلية',
    navGames: 'ألعاب الأطفال',
    navServices: 'متجر الأسرة — معاينة',
    navNotifications: 'إشعارات الأهل',
    navAssistant: 'مساعد نكبر',
    navFamily: 'العائلة والحسابات',
    navSettings: 'الإعدادات',
    roleMom: 'ملف الأم',
    roleDad: 'ملف الأب',
    roleHighContrast: 'تباين عالٍ',
    heroBadgeMom: 'ملف الأم',
    heroBadgeDad: 'ملف الأب',
    heroBadgeContrast: 'وضع التباين العالي',
    heroHeadline: 'يوم أسرتكم كله في مساحة واحدة',
    heroSub: 'روتين ومتابعة يومية ومحتوى مناسب لعمر أطفالكم، كل ذلك في مكان واحد.',
    heroCtaPrimary: 'ملفات الأطفال',
    heroCtaSecondary: 'قصص ومحتوى',
    pillar1: 'تنظيم الروتين',
    pillar2: 'الصحة والمتابعة',
    pillar3: 'محتوى وفيديوهات',
    pillar4: 'مجتمع الأهل',
    pillar5: 'محادثات ومساعد نكبر',
    pillar6: 'متجر الأسرة — معاينة',
    quickOverview: 'يوم الأسرة في نظرة سريعة',
    metricKids: 'ملفات الأطفال',
    metricTasks: 'روتين اليوم',
    metricEvents: 'مواعيد قادمة',
    metricWishes: 'الأمنيات والأهداف',
    nearestAppointment: 'أقرب موعد',
    openCalendar: 'فتح التقويم',
    viewDetails: 'عرض التفاصيل',
    noUpcomingEvents: 'لا توجد مواعيد قادمة. أضيفوا أول موعد من التقويم.',
    yourChildren: 'أطفالكم',
    manageProfiles: 'ملفات الأطفال',
    todayRoutine: 'روتين اليوم والتذكيرات',
    viewAllRoutine: 'عرض كل المهام',
    featuredMedia: 'محتوى وقصص للأسرة',
    exploreMedia: 'كل المحتوى',
    featuredOffers: 'منتجات للأسرة — أمثلة للمعاينة',
    exploreStore: 'اطّلعوا على أمثلة المتجر',
    prototypeNotice: 'يمكنكم تصدير نسخة من بيانات أسرتكم والاحتفاظ بها.',
    countryEG: 'مصر',
    countrySA: 'السعودية',
    currencyEGP: 'جنيه مصري',
    currencySAR: 'ريال سعودي',
    langAr: 'العربية',
    langEn: 'English',
    calendarBoth: 'الميلادي والهجري معًا',
    calendarGregorian: 'التقويم الميلادي فقط',
    calendarHijri: 'التقويم الهجري فقط',
    welcomeGreeting: 'أهلًا بكم في نكبر',
    welcomeExample: 'مثال: نجمة المساء التي زارت غرفة أطفالنا...',
    saveBtn: 'حفظ',
    cancelBtn: 'إلغاء',
    editBtn: 'تعديل',
    deleteBtn: 'حذف',
    addBtn: 'إضافة',
    topLangSwitchLabel: 'English',
    cartBtnLabel: 'السلة',
    notifBtnLabel: 'الإشعارات',
  },
  en: {
    brandName: 'Nekbaar',
    brandSlogan: OFFICIAL_BRAND_SLOGAN_EN,
    navHome: 'Home',
    navChildren: 'Children',
    navRoutine: 'Daily Routine',
    navCalendar: 'Family Calendar',
    navWishes: 'Wishes & Goals',
    navMedical: 'Health & Follow-up',
    navMedia: 'Videos & Content',
    navCommunity: "Parents' Community",
    navChat: 'Internal Chat',
    navGames: 'Kids Games',
    navServices: 'Family Store — Preview',
    navNotifications: "Parents' Notifications",
    navAssistant: 'Nekbaar Assistant',
    navFamily: 'Family & Accounts',
    navSettings: 'Settings',
    roleMom: 'Mother profile',
    roleDad: 'Father profile',
    roleHighContrast: 'High Contrast Mode',
    heroBadgeMom: 'Mother Profile',
    heroBadgeDad: 'Father Profile',
    heroBadgeContrast: 'High Contrast Mode',
    heroHeadline: "One space for your family's whole day",
    heroSub: 'Routines, everyday follow-up and age-right content, all in one place.',
    heroCtaPrimary: 'Child Profiles',
    heroCtaSecondary: 'Stories & Content',
    pillar1: 'Daily Routines',
    pillar2: 'Health & Follow-up',
    pillar3: 'Content & Videos',
    pillar4: "Parents' Community",
    pillar5: 'Chat & Nekbaar Assistant',
    pillar6: 'Family Store — Preview',
    quickOverview: 'Your family day at a glance',
    metricKids: 'Child Profiles',
    metricTasks: "Today's Routine",
    metricEvents: 'Upcoming Events',
    metricWishes: 'Wishes & Goals',
    nearestAppointment: 'Next Appointment',
    openCalendar: 'Open Calendar',
    viewDetails: 'View Details',
    noUpcomingEvents: 'Nothing coming up yet. Add your first event in the calendar.',
    yourChildren: 'Your Kids',
    manageProfiles: 'Child Profiles',
    todayRoutine: "Today's Routine & Reminders",
    viewAllRoutine: 'View All Tasks',
    featuredMedia: 'Content & stories for the family',
    exploreMedia: 'All content',
    featuredOffers: 'Family products — preview examples',
    exploreStore: 'See store examples',
    prototypeNotice: 'You can export a copy of your family data to keep.',
    countryEG: 'Egypt',
    countrySA: 'Saudi Arabia',
    currencyEGP: 'Egyptian Pound',
    currencySAR: 'Saudi Riyal',
    langAr: 'العربية',
    langEn: 'English',
    calendarBoth: 'Gregorian & Hijri Together',
    calendarGregorian: 'Gregorian Only',
    calendarHijri: 'Hijri Only',
    welcomeGreeting: 'Welcome to Nekbaar',
    welcomeExample: 'e.g. The evening star that visited our children’s room...',
    saveBtn: 'Save',
    cancelBtn: 'Cancel',
    editBtn: 'Edit',
    deleteBtn: 'Delete',
    addBtn: 'Add',
    topLangSwitchLabel: 'العربية',
    cartBtnLabel: 'Cart',
    notifBtnLabel: 'Notifications',
  },
};

export function t(lang: LanguageCode, key: string): string {
  // مفاتيح ar/en لازم تفضل متطابقة؛ المفتاح الناقص يبان باسمه بدل
  // ما يظهر بلغة تانية بصمت.
  return UI_STRINGS[lang]?.[key] ?? key;
}

// طبقة لهجة اختيارية لبلد العرض: الأساس عربي فصيح مبسط دائمًا، ولا تُستخدم
// اللمسة المحلية إلا في الترحيب والأمثلة وعند معرفة بلد العرض فعلًا.
// البلدان غير المذكورة في المناطق الخمس ترجع إلى الفصحى المبسطة، فلا تُفرض
// لهجة على أحد.
export type DialectRegion = 'msa' | 'saudi' | 'gulf' | 'egypt' | 'levant' | 'maghreb';

const DIALECT_REGION_BY_COUNTRY: Partial<Record<CountryCode, DialectRegion>> = {
  SA: 'saudi',
  AE: 'gulf',
  KW: 'gulf',
  QA: 'gulf',
  BH: 'gulf',
  OM: 'gulf',
  EG: 'egypt',
  JO: 'levant',
  PS: 'levant',
  LB: 'levant',
  SY: 'levant',
  MA: 'maghreb',
  DZ: 'maghreb',
  TN: 'maghreb',
  LY: 'maghreb',
  MR: 'maghreb',
};

export function getDialectRegion(country?: CountryCode | null): DialectRegion {
  return (country && DIALECT_REGION_BY_COUNTRY[country]) || 'msa';
}

const LOCAL_WELCOME: Record<DialectRegion, { greeting: string; example: string }> = {
  msa: {
    greeting: 'أهلًا بكم في نكبر',
    example: 'مثال: نجمة المساء التي زارت غرفة أطفالنا...',
  },
  saudi: {
    greeting: 'هلا وغلا بكم في نكبر',
    example: 'مثال: نجمة المساء اللي زارت غرفة عيالنا...',
  },
  gulf: {
    greeting: 'هلا فيكم في نكبر',
    example: 'مثال: نجمة المساء اللي زارت غرفة عيالنا...',
  },
  egypt: {
    greeting: 'أهلًا بيكم في نكبر',
    example: 'مثال: نجمة المساء اللي زارت أوضة عيالنا...',
  },
  levant: {
    greeting: 'أهلًا وسهلًا فيكم بنكبر',
    example: 'مثال: نجمة المسا يلي زارت غرفة ولادنا...',
  },
  maghreb: {
    greeting: 'مرحبًا بكم في نكبر',
    example: 'مثال: نجمة الليل التي زارت غرفة أطفالنا...',
  },
};

/**
 * ترحيب ومثال بلغة العرض. بالإنجليزية يرجع النص الإنجليزي المقابل، وبالعربية
 * ترجع الفصحى المبسطة ما لم يُعرف بلد العرض، فتضاف لمسة محلية خفيفة فقط.
 */
export function getLocalizedWelcome(
  lang: LanguageCode,
  country?: CountryCode | null,
): { greeting: string; example: string } {
  if (lang === 'en') {
    return {
      greeting: UI_STRINGS.en.welcomeGreeting,
      example: UI_STRINGS.en.welcomeExample,
    };
  }
  return LOCAL_WELCOME[getDialectRegion(country)];
}
