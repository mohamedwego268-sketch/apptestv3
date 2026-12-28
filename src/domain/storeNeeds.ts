/**
 * Nekbaar store needs — P0 domain foundation.
 *
 * This module answers only four questions:
 * 1. Which household needs are worth checking for a child at a known age?
 * 2. What did the family decide about each need (due / deferred / still have /
 *    not needed)?
 * 3. Which already-existing catalog products explicitly declare that needKey?
 * 4. Is a need-linked item ready to be added to the cart?
 *
 * Deliberate boundaries:
 * - Unknown age (null / undefined / invalid) produces no recommendation.
 * - Products are matched only by an explicit needKey. No product, price,
 *   stock level, rating, or review is invented here.
 * - Adding to cart is an intent only. It is not a purchase, order, payment,
 *   or checkout, and this module creates none of those.
 * - Records are scoped by household + child, so siblings never share a
 *   decision by accident. A household-scoped record (childId: null) is the
 *   only record that can apply to every child in that household.
 */

export type NeedGroup =
  | 'feeding'
  | 'diapering'
  | 'sleep'
  | 'clothing'
  | 'bath-care'
  | 'safety'
  | 'play-learning'
  | 'school'
  | 'outdoor'
  | 'home-organization';

/**
 * How a need behaves over time. This is separate from the family's current
 * decision about it (see HouseholdNeedDecision).
 */
export type NeedLifecycle =
  | 'consumable' // gets used up, e.g. diapers, wipes, school supplies
  | 'durable' // kept and reused, e.g. a step stool
  | 'size-sensitive' // outgrown, e.g. shoes and clothing
  | 'seasonal' // depends on weather / season
  | 'stage-limited' // relevant only inside an age window
  | 'recurring-check'; // worth re-checking as the home/child changes

export type NeedContext =
  | 'home'
  | 'sleep'
  | 'feeding-time'
  | 'bath'
  | 'outing'
  | 'travel'
  | 'nursery-school'
  | 'play'
  | 'safety-check';

export type AgeBandId =
  | '0-3m'
  | '3-6m'
  | '6-12m'
  | '12-24m'
  | '2-3y'
  | '3-5y'
  | '5-8y';

export interface AgeBand {
  id: AgeBandId;
  labelAr: string;
  labelEn: string;
  /** Inclusive lower bound, in completed months. */
  minMonths: number;
  /**
   * Exclusive upper bound, in completed months. The final 5-8y band runs
   * until the 9th birthday (108 months), i.e. through the whole year in
   * which the child is 8 years old.
   */
  maxMonthsExclusive: number;
}

export const STORE_AGE_BANDS: readonly AgeBand[] = [
  { id: '0-3m', labelAr: '0–3 شهور', labelEn: '0–3 months', minMonths: 0, maxMonthsExclusive: 3 },
  { id: '3-6m', labelAr: '3–6 شهور', labelEn: '3–6 months', minMonths: 3, maxMonthsExclusive: 6 },
  { id: '6-12m', labelAr: '6–12 شهر', labelEn: '6–12 months', minMonths: 6, maxMonthsExclusive: 12 },
  { id: '12-24m', labelAr: '1–2 سنة', labelEn: '1–2 years', minMonths: 12, maxMonthsExclusive: 24 },
  { id: '2-3y', labelAr: '2–3 سنوات', labelEn: '2–3 years', minMonths: 24, maxMonthsExclusive: 36 },
  { id: '3-5y', labelAr: '3–5 سنوات', labelEn: '3–5 years', minMonths: 36, maxMonthsExclusive: 60 },
  { id: '5-8y', labelAr: '5–8 سنوات', labelEn: '5–8 years', minMonths: 60, maxMonthsExclusive: 108 },
];

/** Age in completed months. `null` means unknown — never guess it. */
export type AgeMonths = number | null | undefined;

function normalizeAgeMonths(ageMonths: AgeMonths): number | null {
  if (ageMonths === null || ageMonths === undefined) return null;
  if (typeof ageMonths !== 'number' || !Number.isFinite(ageMonths) || ageMonths < 0) return null;
  return Math.floor(ageMonths);
}

export function getAgeBand(ageMonths: AgeMonths): AgeBand | null {
  const months = normalizeAgeMonths(ageMonths);
  if (months === null) return null;
  return (
    STORE_AGE_BANDS.find((band) => months >= band.minMonths && months < band.maxMonthsExclusive) ??
    null
  );
}

export function getAgeBandById(id: AgeBandId): AgeBand {
  const band = STORE_AGE_BANDS.find((entry) => entry.id === id);
  if (!band) throw new RangeError(`Unknown age band: ${id}`);
  return band;
}

export type NeedCheckPriority = 'core-check' | 'optional-check';

export interface NeedDefinition {
  /** Stable slug. Catalog products opt into matching by declaring this key. */
  needKey: string;
  titleAr: string;
  titleEn: string;
  needGroup: NeedGroup;
  lifecycle: NeedLifecycle;
  contexts: readonly NeedContext[];
  /** Inclusive lower bound, in completed months. */
  minAgeMonths: number;
  /** Exclusive upper bound, in completed months. */
  maxAgeMonthsExclusive: number;
  priority: NeedCheckPriority;
  /**
   * True when the family must confirm a size / fit / age-label variant
   * before a need-linked item can go into the cart.
   */
  requiresSizeConfirmation: boolean;
  sizeHintAr?: string;
  sizeHintEn?: string;
  /** Plain-language prompt for the stage check, never a purchase command. */
  checkPromptAr: string;
  checkPromptEn: string;
}

const need = (definition: NeedDefinition): NeedDefinition => definition;

/**
 * Stage need lists. These are checks for the family to review ("لسه عندكم؟"),
 * not claims that every family must buy every item. Optional items say so.
 */
export const STORE_NEED_CATALOG: readonly NeedDefinition[] = [
  need({
    needKey: 'diapers',
    titleAr: 'حفاضات بالمقاس الحالي',
    titleEn: 'Diapers in the current size',
    needGroup: 'diapering',
    lifecycle: 'consumable',
    contexts: ['home', 'outing', 'travel'],
    minAgeMonths: 0,
    maxAgeMonthsExclusive: 36,
    priority: 'core-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا مقاس الحفاضة الحالي قبل الإضافة للسلة.',
    sizeHintEn: 'Confirm the current diaper size before adding to cart.',
    checkPromptAr: 'لسه عندكم حفاضات كفاية بالمقاس الحالي؟',
    checkPromptEn: 'Do you still have enough diapers in the current size?',
  }),
  need({
    needKey: 'wipes',
    titleAr: 'مناديل مبللة',
    titleEn: 'Wet wipes',
    needGroup: 'diapering',
    lifecycle: 'consumable',
    contexts: ['home', 'outing', 'travel'],
    minAgeMonths: 0,
    maxAgeMonthsExclusive: 36,
    priority: 'core-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'لسه عندكم مناديل مبللة كفاية؟',
    checkPromptEn: 'Do you still have enough wet wipes?',
  }),
  need({
    needKey: 'burp-cloths',
    titleAr: 'فوط تجشؤ وقماش قطني',
    titleEn: 'Burp cloths and cotton cloths',
    needGroup: 'feeding',
    lifecycle: 'stage-limited',
    contexts: ['home', 'feeding-time', 'outing'],
    minAgeMonths: 0,
    maxAgeMonthsExclusive: 12,
    priority: 'core-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'عندكم فوط تجشؤ نضيفة كفاية لليوم؟',
    checkPromptEn: 'Do you have enough clean burp cloths for the day?',
  }),
  need({
    needKey: 'feeding-tools-optional',
    titleAr: 'أدوات رضاعة (حسب طريقة الأسرة)',
    titleEn: 'Feeding tools (depending on how the family feeds)',
    needGroup: 'feeding',
    lifecycle: 'durable',
    contexts: ['home', 'feeding-time', 'travel'],
    minAgeMonths: 0,
    maxAgeMonthsExclusive: 12,
    priority: 'optional-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'لو بتستخدموا أدوات رضاعة، حالتها وعددها مناسبين؟',
    checkPromptEn: 'If you use feeding tools, are their condition and count right?',
  }),
  need({
    needKey: 'sleep-clothing',
    titleAr: 'ملابس نوم مريحة بالمقاس الحالي',
    titleEn: 'Comfortable sleep clothing in the current size',
    needGroup: 'sleep',
    lifecycle: 'size-sensitive',
    contexts: ['sleep', 'home'],
    minAgeMonths: 0,
    maxAgeMonthsExclusive: 108,
    priority: 'core-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا مقاس ملابس النوم الحالي.',
    sizeHintEn: 'Confirm the current sleep-clothing size.',
    checkPromptAr: 'ملابس النوم لسه على المقاس ومريحة؟',
    checkPromptEn: 'Does the sleep clothing still fit comfortably?',
  }),
  need({
    needKey: 'everyday-clothing',
    titleAr: 'ملابس يومية بالمقاس الحالي',
    titleEn: 'Everyday clothing in the current size',
    needGroup: 'clothing',
    lifecycle: 'size-sensitive',
    contexts: ['home', 'outing', 'nursery-school'],
    minAgeMonths: 0,
    maxAgeMonthsExclusive: 108,
    priority: 'core-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا مقاس الملابس الحالي قبل الإضافة للسلة.',
    sizeHintEn: 'Confirm the current clothing size before adding to cart.',
    checkPromptAr: 'الملابس اليومية لسه على المقاس؟',
    checkPromptEn: 'Does the everyday clothing still fit?',
  }),
  need({
    needKey: 'bath-basics',
    titleAr: 'أساسيات الحمام والمنشفة',
    titleEn: 'Bath basics and towel',
    needGroup: 'bath-care',
    lifecycle: 'durable',
    contexts: ['bath', 'home'],
    minAgeMonths: 0,
    maxAgeMonthsExclusive: 36,
    priority: 'core-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'أساسيات الحمام والمنشفة جاهزين ومناسبين للمرحلة؟',
    checkPromptEn: 'Are the bath basics and towel ready and right for this stage?',
  }),
  need({
    needKey: 'play-mat',
    titleAr: 'سجادة أو مساحة لعب على الأرض',
    titleEn: 'Play mat or floor play space',
    needGroup: 'play-learning',
    lifecycle: 'stage-limited',
    contexts: ['play', 'home'],
    minAgeMonths: 0,
    maxAgeMonthsExclusive: 12,
    priority: 'optional-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'عندكم مساحة لعب آمنة ومريحة على الأرض؟',
    checkPromptEn: 'Do you have a safe, comfortable floor play space?',
  }),
  need({
    needKey: 'high-contrast-cards',
    titleAr: 'بطاقات بصرية عالية التباين',
    titleEn: 'High-contrast visual cards',
    needGroup: 'play-learning',
    lifecycle: 'stage-limited',
    contexts: ['play', 'home'],
    minAgeMonths: 0,
    maxAgeMonthsExclusive: 6,
    priority: 'optional-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'تحبوا تضيفوا بطاقات بصرية لوقت اللعب؟',
    checkPromptEn: 'Would you like visual cards for play time?',
  }),
  need({
    needKey: 'travel-change-kit',
    titleAr: 'شنطة تغيير وتنظيم للخروج',
    titleEn: 'Change and organization bag for outings',
    needGroup: 'home-organization',
    lifecycle: 'durable',
    contexts: ['outing', 'travel'],
    minAgeMonths: 0,
    maxAgeMonthsExclusive: 60,
    priority: 'optional-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'شنطة الخروج منظمة وجاهزة؟',
    checkPromptEn: 'Is the outing bag organized and ready?',
  }),
  need({
    needKey: 'teether-optional',
    titleAr: 'عضاضة مناسبة للعمر (اختياري)',
    titleEn: 'Age-appropriate teether (optional)',
    needGroup: 'play-learning',
    lifecycle: 'stage-limited',
    contexts: ['home', 'play'],
    minAgeMonths: 3,
    maxAgeMonthsExclusive: 18,
    priority: 'optional-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا الفئة العمرية المكتوبة على العبوة.',
    sizeHintEn: 'Confirm the age range printed on the package.',
    checkPromptAr: 'لو بتستخدموا عضاضة، لسه مناسبة للعمر وحالتها كويسة؟',
    checkPromptEn: 'If you use a teether, is it still age-appropriate and in good condition?',
  }),
  need({
    needKey: 'bibs',
    titleAr: 'مرايل أكل',
    titleEn: 'Feeding bibs',
    needGroup: 'feeding',
    lifecycle: 'durable',
    contexts: ['feeding-time', 'home'],
    minAgeMonths: 3,
    maxAgeMonthsExclusive: 36,
    priority: 'core-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'عندكم مرايل كفاية وسهلة التنضيف؟',
    checkPromptEn: 'Do you have enough easy-to-clean bibs?',
  }),
  need({
    needKey: 'first-cup',
    titleAr: 'كوب أطفال مناسب للمرحلة',
    titleEn: 'Stage-appropriate child cup',
    needGroup: 'feeding',
    lifecycle: 'stage-limited',
    contexts: ['feeding-time', 'home', 'outing'],
    minAgeMonths: 6,
    maxAgeMonthsExclusive: 48,
    priority: 'core-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا نوع الكوب والفئة العمرية المناسبة.',
    sizeHintEn: 'Confirm the cup type and suitable age range.',
    checkPromptAr: 'الكوب الحالي لسه مناسب وسهل الاستخدام؟',
    checkPromptEn: 'Is the current cup still suitable and easy to use?',
  }),
  need({
    needKey: 'home-safety-check',
    titleAr: 'مراجعة أمان البيت',
    titleEn: 'Home safety check',
    needGroup: 'safety',
    lifecycle: 'recurring-check',
    contexts: ['safety-check', 'home'],
    minAgeMonths: 6,
    maxAgeMonthsExclusive: 60,
    priority: 'core-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'راجعتوا أمان البيت على حسب حركة طفلكم دلوقتي؟',
    checkPromptEn: "Have you reviewed home safety for your child's current mobility?",
  }),
  need({
    needKey: 'first-shoes-optional',
    titleAr: 'حذاء أول خطوات (عند الحاجة)',
    titleEn: 'First-steps shoes (when needed)',
    needGroup: 'clothing',
    lifecycle: 'size-sensitive',
    contexts: ['outing', 'home'],
    minAgeMonths: 6,
    maxAgeMonthsExclusive: 24,
    priority: 'optional-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا مقاس القدم الحالي قبل الإضافة للسلة.',
    sizeHintEn: 'Confirm the current foot size before adding to cart.',
    checkPromptAr: 'لو محتاجين حذاء، المقاس الحالي متأكد؟',
    checkPromptEn: 'If shoes are needed, is the current size confirmed?',
  }),
  need({
    needKey: 'stacking-play',
    titleAr: 'ألعاب تركيب وتكديس',
    titleEn: 'Stacking and building play',
    needGroup: 'play-learning',
    lifecycle: 'stage-limited',
    contexts: ['play', 'home'],
    minAgeMonths: 6,
    maxAgeMonthsExclusive: 48,
    priority: 'optional-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'عندكم لعب تركيب مناسبة للمرحلة؟',
    checkPromptEn: 'Do you have stage-appropriate stacking toys?',
  }),
  need({
    needKey: 'toddler-utensils',
    titleAr: 'أدوات أكل للأطفال',
    titleEn: 'Child eating utensils',
    needGroup: 'feeding',
    lifecycle: 'durable',
    contexts: ['feeding-time', 'home'],
    minAgeMonths: 12,
    maxAgeMonthsExclusive: 60,
    priority: 'core-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'أدوات الأكل مناسبة لإيد طفلكم ومرحلته؟',
    checkPromptEn: "Are the utensils right for your child's hands and stage?",
  }),
  need({
    needKey: 'potty-check-optional',
    titleAr: 'نونية أو مقعد مرحاض للأطفال (حسب جاهزية الأسرة)',
    titleEn: 'Potty or child toilet seat (depending on family readiness)',
    needGroup: 'bath-care',
    lifecycle: 'stage-limited',
    contexts: ['bath', 'home'],
    minAgeMonths: 12,
    maxAgeMonthsExclusive: 48,
    priority: 'optional-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'لو بدأتوا مرحلة الحمام، الأدوات جاهزة؟',
    checkPromptEn: 'If you have started toilet learning, are the tools ready?',
  }),
  need({
    needKey: 'picture-books',
    titleAr: 'كتب مصورة وقصص مناسبة للعمر',
    titleEn: 'Age-appropriate picture books and stories',
    needGroup: 'play-learning',
    lifecycle: 'durable',
    contexts: ['play', 'home', 'travel'],
    minAgeMonths: 12,
    maxAgeMonthsExclusive: 108,
    priority: 'optional-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'عندكم كتب وقصص جديدة على قد المرحلة؟',
    checkPromptEn: 'Do you have books and stories that fit this stage?',
  }),
  need({
    needKey: 'outdoor-hat',
    titleAr: 'قبعة خروج بالمقاس الحالي',
    titleEn: 'Outing hat in the current size',
    needGroup: 'outdoor',
    lifecycle: 'seasonal',
    contexts: ['outing', 'travel'],
    minAgeMonths: 6,
    maxAgeMonthsExclusive: 108,
    priority: 'optional-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا مقاس القبعة الحالي.',
    sizeHintEn: 'Confirm the current hat size.',
    checkPromptAr: 'قبعة الخروج لسه على المقاس؟',
    checkPromptEn: 'Does the outing hat still fit?',
  }),
  need({
    needKey: 'toothbrush-age-label',
    titleAr: 'فرشاة أسنان حسب الفئة العمرية على العبوة',
    titleEn: 'Toothbrush matching the age range on the package',
    needGroup: 'bath-care',
    lifecycle: 'consumable',
    contexts: ['bath', 'home'],
    minAgeMonths: 12,
    maxAgeMonthsExclusive: 108,
    priority: 'core-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا الفئة العمرية المكتوبة على عبوة الفرشاة.',
    sizeHintEn: 'Confirm the age range printed on the toothbrush package.',
    checkPromptAr: 'فرشاة الأسنان لسه مناسبة للفئة العمرية وحالتها كويسة؟',
    checkPromptEn: 'Is the toothbrush still in the right age range and good condition?',
  }),
  need({
    needKey: 'step-stool',
    titleAr: 'كرسي صغير للوصول الآمن',
    titleEn: 'Step stool for safe reaching',
    needGroup: 'safety',
    lifecycle: 'durable',
    contexts: ['bath', 'home', 'safety-check'],
    minAgeMonths: 24,
    maxAgeMonthsExclusive: 84,
    priority: 'optional-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'عندكم كرسي صغير ثابت وآمن للحوض؟',
    checkPromptEn: 'Do you have a stable, safe step stool for the sink?',
  }),
  need({
    needKey: 'washable-art-supplies',
    titleAr: 'أدوات رسم وتلوين قابلة للغسيل',
    titleEn: 'Washable drawing and coloring supplies',
    needGroup: 'play-learning',
    lifecycle: 'consumable',
    contexts: ['play', 'home', 'nursery-school'],
    minAgeMonths: 24,
    maxAgeMonthsExclusive: 108,
    priority: 'optional-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'أدوات الرسم والتلوين لسه موجودة ومناسبة؟',
    checkPromptEn: 'Are drawing and coloring supplies still available and suitable?',
  }),
  need({
    needKey: 'water-bottle',
    titleAr: 'زجاجة مية مناسبة للمرحلة',
    titleEn: 'Stage-appropriate water bottle',
    needGroup: 'school',
    lifecycle: 'durable',
    contexts: ['nursery-school', 'outing', 'travel'],
    minAgeMonths: 24,
    maxAgeMonthsExclusive: 108,
    priority: 'core-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا السعة ونوع الغطا المناسبين.',
    sizeHintEn: 'Confirm the suitable capacity and lid type.',
    checkPromptAr: 'زجاجة المية سليمة وسهلة الفتح والتنضيف؟',
    checkPromptEn: 'Is the water bottle intact and easy to open and clean?',
  }),
  need({
    needKey: 'clothing-basics',
    titleAr: 'أساسيات ملابس بالمقاس الحالي',
    titleEn: 'Clothing basics in the current size',
    needGroup: 'clothing',
    lifecycle: 'size-sensitive',
    contexts: ['home', 'nursery-school', 'outing'],
    minAgeMonths: 24,
    maxAgeMonthsExclusive: 108,
    priority: 'core-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا مقاس أساسيات الملابس الحالي.',
    sizeHintEn: 'Confirm the current clothing-basics size.',
    checkPromptAr: 'أساسيات الملابس لسه على المقاس وكفاية؟',
    checkPromptEn: 'Do the clothing basics still fit, and are there enough?',
  }),
  need({
    needKey: 'lunch-box',
    titleAr: 'علبة أكل للحضانة أو المدرسة',
    titleEn: 'Lunch box for nursery or school',
    needGroup: 'school',
    lifecycle: 'durable',
    contexts: ['nursery-school', 'outing'],
    minAgeMonths: 36,
    maxAgeMonthsExclusive: 108,
    priority: 'core-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'علبة الأكل سليمة وسهلة الفتح والتنضيف؟',
    checkPromptEn: 'Is the lunch box intact and easy to open and clean?',
  }),
  need({
    needKey: 'school-bag',
    titleAr: 'شنطة حضانة أو مدرسة بمقاس مناسب',
    titleEn: 'Nursery or school bag in a suitable size',
    needGroup: 'school',
    lifecycle: 'size-sensitive',
    contexts: ['nursery-school', 'travel'],
    minAgeMonths: 36,
    maxAgeMonthsExclusive: 108,
    priority: 'core-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا مقاس الشنطة المناسب لطول طفلكم واستخدامه.',
    sizeHintEn: "Confirm the bag size suitable for your child's height and use.",
    checkPromptAr: 'الشنطة لسه مناسبة في المقاس والحالة؟',
    checkPromptEn: 'Is the bag still suitable in size and condition?',
  }),
  need({
    needKey: 'school-shoes',
    titleAr: 'حذاء حضانة أو مدرسة بالمقاس الحالي',
    titleEn: 'Nursery or school shoes in the current size',
    needGroup: 'clothing',
    lifecycle: 'size-sensitive',
    contexts: ['nursery-school', 'outing'],
    minAgeMonths: 36,
    maxAgeMonthsExclusive: 108,
    priority: 'core-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا مقاس القدم الحالي قبل الإضافة للسلة.',
    sizeHintEn: 'Confirm the current foot size before adding to cart.',
    checkPromptAr: 'حذاء الحضانة أو المدرسة لسه على المقاس؟',
    checkPromptEn: 'Do the nursery or school shoes still fit?',
  }),
  need({
    needKey: 'board-games-puzzles',
    titleAr: 'ألعاب جماعية وبازل مناسب للعمر',
    titleEn: 'Age-appropriate board games and puzzles',
    needGroup: 'play-learning',
    lifecycle: 'durable',
    contexts: ['play', 'home', 'travel'],
    minAgeMonths: 36,
    maxAgeMonthsExclusive: 108,
    priority: 'optional-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا الفئة العمرية المكتوبة على اللعبة.',
    sizeHintEn: 'Confirm the age range printed on the game.',
    checkPromptAr: 'عندكم ألعاب أو بازل على قد المرحلة؟',
    checkPromptEn: 'Do you have games or puzzles that fit this stage?',
  }),
  need({
    needKey: 'seasonal-layer',
    titleAr: 'طبقة ملابس موسمية بالمقاس الحالي',
    titleEn: 'Seasonal clothing layer in the current size',
    needGroup: 'clothing',
    lifecycle: 'seasonal',
    contexts: ['outing', 'nursery-school', 'travel'],
    minAgeMonths: 12,
    maxAgeMonthsExclusive: 108,
    priority: 'optional-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا مقاس الطبقة الموسمية الحالي.',
    sizeHintEn: 'Confirm the current seasonal-layer size.',
    checkPromptAr: 'ملابس الموسم لسه على المقاس؟',
    checkPromptEn: 'Does the seasonal clothing still fit?',
  }),
  need({
    needKey: 'school-supplies',
    titleAr: 'أدوات مدرسية أساسية',
    titleEn: 'Basic school supplies',
    needGroup: 'school',
    lifecycle: 'consumable',
    contexts: ['nursery-school', 'home'],
    minAgeMonths: 60,
    maxAgeMonthsExclusive: 108,
    priority: 'core-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'الأدوات المدرسية الأساسية كاملة؟',
    checkPromptEn: 'Are the basic school supplies complete?',
  }),
  need({
    needKey: 'sports-clothing',
    titleAr: 'ملابس رياضة بالمقاس الحالي',
    titleEn: 'Sports clothing in the current size',
    needGroup: 'outdoor',
    lifecycle: 'size-sensitive',
    contexts: ['outing', 'nursery-school'],
    minAgeMonths: 60,
    maxAgeMonthsExclusive: 108,
    priority: 'optional-check',
    requiresSizeConfirmation: true,
    sizeHintAr: 'أكدوا مقاس ملابس الرياضة الحالي.',
    sizeHintEn: 'Confirm the current sports-clothing size.',
    checkPromptAr: 'ملابس الرياضة لسه على المقاس؟',
    checkPromptEn: 'Does the sports clothing still fit?',
  }),
  need({
    needKey: 'desk-organization',
    titleAr: 'تنظيم مكتب وأدوات مذاكرة',
    titleEn: 'Desk organization and study tools',
    needGroup: 'home-organization',
    lifecycle: 'durable',
    contexts: ['home', 'nursery-school'],
    minAgeMonths: 60,
    maxAgeMonthsExclusive: 108,
    priority: 'optional-check',
    requiresSizeConfirmation: false,
    checkPromptAr: 'مكان المذاكرة وأدواته منظمين؟',
    checkPromptEn: 'Are the study space and its tools organized?',
  }),
];

export function normalizeNeedKey(value: string): string {
  return value.trim().toLowerCase();
}

export function getNeedByKey(needKey: string): NeedDefinition | null {
  const normalized = normalizeNeedKey(needKey);
  return STORE_NEED_CATALOG.find((entry) => entry.needKey === normalized) ?? null;
}

export function isNeedRelevantAtAge(needDefinition: NeedDefinition, ageMonths: AgeMonths): boolean {
  const months = normalizeAgeMonths(ageMonths);
  if (months === null) return false;
  return months >= needDefinition.minAgeMonths && months < needDefinition.maxAgeMonthsExclusive;
}

/**
 * Needs worth checking at a known age. Unknown or out-of-range age returns
 * an empty list — the UI should ask for the birth date, not guess.
 */
export function getStageNeeds(ageMonths: AgeMonths): NeedDefinition[] {
  if (getAgeBand(ageMonths) === null) return [];
  return STORE_NEED_CATALOG.filter((entry) => isNeedRelevantAtAge(entry, ageMonths));
}

export interface StageCheckBundle {
  id: string;
  ageBandId: AgeBandId;
  titleAr: string;
  titleEn: string;
  purposeAr: string;
  purposeEn: string;
  needKeys: readonly string[];
}

/** One review bundle per age band: a checklist, not a pre-filled cart. */
export const STAGE_CHECK_BUNDLES: readonly StageCheckBundle[] = [
  {
    id: 'check-0-3m',
    ageBandId: '0-3m',
    titleAr: 'فحص مرحلة 0–3 شهور',
    titleEn: '0–3 months stage check',
    purposeAr: 'مراجعة سريعة لأساسيات الأيام الأولى من غير شراء تلقائي.',
    purposeEn: 'A quick review of early-days basics, with no automatic buying.',
    needKeys: ['diapers', 'wipes', 'burp-cloths', 'sleep-clothing', 'bath-basics', 'everyday-clothing'],
  },
  {
    id: 'check-3-6m',
    ageBandId: '3-6m',
    titleAr: 'فحص مرحلة 3–6 شهور',
    titleEn: '3–6 months stage check',
    purposeAr: 'مراجعة المقاسات واللعب والأساسيات مع تغير المرحلة.',
    purposeEn: 'Review sizes, play, and basics as the stage changes.',
    needKeys: ['diapers', 'wipes', 'bibs', 'sleep-clothing', 'everyday-clothing', 'play-mat'],
  },
  {
    id: 'check-6-12m',
    ageBandId: '6-12m',
    titleAr: 'فحص مرحلة 6–12 شهر',
    titleEn: '6–12 months stage check',
    purposeAr: 'مراجعة الأكل والحركة وأمان البيت والمقاسات.',
    purposeEn: 'Review feeding, mobility, home safety, and sizes.',
    needKeys: ['diapers', 'wipes', 'first-cup', 'home-safety-check', 'everyday-clothing', 'stacking-play'],
  },
  {
    id: 'check-12-24m',
    ageBandId: '12-24m',
    titleAr: 'فحص مرحلة 1–2 سنة',
    titleEn: '1–2 years stage check',
    purposeAr: 'مراجعة الاستقلال في الأكل واللعب وأمان البيت.',
    purposeEn: 'Review feeding independence, play, and home safety.',
    needKeys: ['diapers', 'first-cup', 'toddler-utensils', 'home-safety-check', 'everyday-clothing', 'picture-books'],
  },
  {
    id: 'check-2-3y',
    ageBandId: '2-3y',
    titleAr: 'فحص مرحلة 2–3 سنوات',
    titleEn: '2–3 years stage check',
    purposeAr: 'مراجعة الحمام والملابس والرسم والخروج.',
    purposeEn: 'Review toilet learning, clothing, art, and outings.',
    needKeys: ['potty-check-optional', 'clothing-basics', 'washable-art-supplies', 'water-bottle', 'step-stool', 'picture-books'],
  },
  {
    id: 'check-3-5y',
    ageBandId: '3-5y',
    titleAr: 'فحص مرحلة 3–5 سنوات',
    titleEn: '3–5 years stage check',
    purposeAr: 'مراجعة الحضانة والمقاسات واللعب والقراءة.',
    purposeEn: 'Review nursery readiness, sizes, play, and reading.',
    needKeys: ['school-bag', 'school-shoes', 'lunch-box', 'water-bottle', 'clothing-basics', 'board-games-puzzles'],
  },
  {
    id: 'check-5-8y',
    ageBandId: '5-8y',
    titleAr: 'فحص مرحلة 5–8 سنوات',
    titleEn: '5–8 years stage check',
    purposeAr: 'مراجعة المدرسة والرياضة والمذاكرة والمقاسات.',
    purposeEn: 'Review school, sports, study space, and sizes.',
    needKeys: ['school-supplies', 'school-bag', 'school-shoes', 'water-bottle', 'sports-clothing', 'desk-organization'],
  },
];

export function getStageCheckBundle(ageMonths: AgeMonths): StageCheckBundle | null {
  const band = getAgeBand(ageMonths);
  if (band === null) return null;
  return STAGE_CHECK_BUNDLES.find((bundle) => bundle.ageBandId === band.id) ?? null;
}

/** The family's current decision about one need. */
export type HouseholdNeedDecision =
  | 'unreviewed' // not checked yet
  | 'due' // family marked it as needed now
  | 'deferred' // family postponed it (see deferredUntil)
  | 'still-have' // "لسه عندي" — already covered at home
  | 'not-needed'; // "مش محتاجه" — do not surface again in this stage

export type HouseholdNeedScope = 'child' | 'household';

export interface HouseholdNeed {
  id: string;
  householdId: string;
  /**
   * The child this decision belongs to. `null` only for an explicitly
   * household-scoped record shared by the whole household.
   */
  childId: string | null;
  scope: HouseholdNeedScope;
  needKey: string;
  decision: HouseholdNeedDecision;
  /** ISO date/datetime. For 'deferred' (and optionally 'still-have' review). */
  deferredUntil: string | null;
  reviewedAt: string | null;
  sizeConfirmed: boolean;
  confirmedSize: string | null;
  note?: string;
}

export interface CreateHouseholdNeedInput {
  id?: string;
  householdId: string;
  childId?: string | null;
  scope?: HouseholdNeedScope;
  needKey: string;
  decision?: HouseholdNeedDecision;
  deferredUntil?: string | null;
  reviewedAt?: string | null;
  sizeConfirmed?: boolean;
  confirmedSize?: string | null;
  note?: string;
}

function requireNonEmpty(value: string, field: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new TypeError(`${field} must not be empty`);
  return trimmed;
}

export function householdNeedKey(input: {
  householdId: string;
  childId: string | null;
  needKey: string;
}): string {
  return `${input.householdId}::${input.childId ?? 'household'}::${normalizeNeedKey(input.needKey)}`;
}

export function createHouseholdNeed(input: CreateHouseholdNeedInput): HouseholdNeed {
  const householdId = requireNonEmpty(input.householdId, 'householdId');
  const scope: HouseholdNeedScope = input.scope ?? 'child';
  const childId =
    scope === 'household' ? null : requireNonEmpty(input.childId ?? '', 'childId');
  const definition = getNeedByKey(input.needKey);
  if (!definition) throw new RangeError(`Unknown needKey: ${input.needKey}`);

  const confirmedSize = input.confirmedSize?.trim() ? input.confirmedSize.trim() : null;
  return {
    id: input.id?.trim()
      ? input.id.trim()
      : householdNeedKey({ householdId, childId, needKey: definition.needKey }),
    householdId,
    childId,
    scope,
    needKey: definition.needKey,
    decision: input.decision ?? 'unreviewed',
    deferredUntil: input.deferredUntil ?? null,
    reviewedAt: input.reviewedAt ?? null,
    sizeConfirmed: Boolean(input.sizeConfirmed && confirmedSize),
    confirmedSize,
    ...(input.note?.trim() ? { note: input.note.trim() } : {}),
  };
}

/**
 * Insert or replace the record for the same household + child + need.
 * A sibling's record for the same need is a different key and is preserved.
 */
export function upsertHouseholdNeed(
  records: readonly HouseholdNeed[],
  next: HouseholdNeed,
): HouseholdNeed[] {
  const key = householdNeedKey(next);
  const existingIndex = records.findIndex((record) => householdNeedKey(record) === key);
  if (existingIndex === -1) return [...records, next];
  return records.map((record, index) => (index === existingIndex ? next : record));
}

/**
 * Records that may influence one child: that child's own records plus
 * explicitly household-scoped records. Siblings and other households are
 * excluded.
 */
export function getHouseholdNeedsForChild(
  records: readonly HouseholdNeed[],
  householdId: string,
  childId: string,
): HouseholdNeed[] {
  return records.filter(
    (record) =>
      record.householdId === householdId &&
      (record.childId === childId || record.childId === null),
  );
}

export interface ApplyDecisionOptions {
  /** Required for 'deferred'. ISO date/datetime in the future. */
  deferredUntil?: string | null;
  /** Optional re-check date for 'still-have'. */
  reviewAt?: string | null;
  now?: Date | string;
}

function parseTime(value: Date | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const time = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

/** Immutable decision update; the input record is never mutated. */
export function applyHouseholdNeedDecision(
  record: HouseholdNeed,
  decision: HouseholdNeedDecision,
  options: ApplyDecisionOptions = {},
): HouseholdNeed {
  const now = options.now ?? new Date();
  const nowTime = parseTime(now);
  if (nowTime === null) throw new TypeError('now must be a valid date');

  if (decision === 'deferred') {
    const until = options.deferredUntil ?? null;
    const untilTime = parseTime(until);
    if (until === null || untilTime === null) {
      throw new TypeError('deferredUntil must be a valid date when deferring a need');
    }
    if (untilTime <= nowTime) {
      throw new RangeError('deferredUntil must be in the future');
    }
    return { ...record, decision, deferredUntil: until, reviewedAt: toIso(now) };
  }

  if (decision === 'still-have') {
    const reviewAt = options.reviewAt ?? null;
    if (reviewAt !== null && parseTime(reviewAt) === null) {
      throw new TypeError('reviewAt must be a valid date');
    }
    return { ...record, decision, deferredUntil: reviewAt, reviewedAt: toIso(now) };
  }

  return { ...record, decision, deferredUntil: null, reviewedAt: toIso(now) };
}

export function deferHouseholdNeed(
  record: HouseholdNeed,
  deferredUntil: string,
  now: Date | string = new Date(),
): HouseholdNeed {
  return applyHouseholdNeedDecision(record, 'deferred', { deferredUntil, now });
}

export function confirmHouseholdNeedSize(
  record: HouseholdNeed,
  size: string,
  now: Date | string = new Date(),
): HouseholdNeed {
  const confirmedSize = requireNonEmpty(size, 'size');
  return {
    ...record,
    sizeConfirmed: true,
    confirmedSize,
    reviewedAt: toIso(now),
  };
}

export type NeedEvaluationState =
  | 'unknown-age' // no recommendation without a known age
  | 'out-of-supported-range' // older than the 5-8y band
  | 'not-yet-relevant'
  | 'stage-passed'
  | 'due'
  | 'deferred'
  | 'still-have'
  | 'not-needed';

export interface NeedEvaluation {
  needKey: string;
  ageBandId: AgeBandId | null;
  state: NeedEvaluationState;
  isDue: boolean;
  reasonCode:
    | 'age-unknown'
    | 'age-out-of-supported-range'
    | 'before-stage'
    | 'after-stage'
    | 'stage-check-due'
    | 'parent-marked-due'
    | 'deferred-until-date'
    | 'deferral-ended'
    | 'already-have'
    | 'already-have-review-due'
    | 'parent-marked-not-needed';
  /** When a deferred / still-have need should be checked again, if set. */
  nextReviewAt: string | null;
}

export interface EvaluateNeedInput {
  need: NeedDefinition;
  ageMonths: AgeMonths;
  householdNeed?: HouseholdNeed | null;
  now?: Date | string;
}

/**
 * Due calculation. Precedence: unknown age first (no recommendation), then
 * stage window, then the family's own decision. A deferral or a still-have
 * review date that has passed makes the need due again; 'not-needed' never
 * resurfaces on its own inside the stage.
 */
export function evaluateNeedForChild(input: EvaluateNeedInput): NeedEvaluation {
  const { need: definition, householdNeed } = input;
  if (householdNeed && normalizeNeedKey(householdNeed.needKey) !== definition.needKey) {
    throw new TypeError(
      `HouseholdNeed ${householdNeed.needKey} does not belong to need ${definition.needKey}`,
    );
  }

  const months = normalizeAgeMonths(input.ageMonths);
  if (months === null) {
    return {
      needKey: definition.needKey,
      ageBandId: null,
      state: 'unknown-age',
      isDue: false,
      reasonCode: 'age-unknown',
      nextReviewAt: null,
    };
  }

  const band = getAgeBand(months);
  if (band === null) {
    return {
      needKey: definition.needKey,
      ageBandId: null,
      state: 'out-of-supported-range',
      isDue: false,
      reasonCode: 'age-out-of-supported-range',
      nextReviewAt: null,
    };
  }

  if (months < definition.minAgeMonths) {
    return {
      needKey: definition.needKey,
      ageBandId: band.id,
      state: 'not-yet-relevant',
      isDue: false,
      reasonCode: 'before-stage',
      nextReviewAt: null,
    };
  }
  if (months >= definition.maxAgeMonthsExclusive) {
    return {
      needKey: definition.needKey,
      ageBandId: band.id,
      state: 'stage-passed',
      isDue: false,
      reasonCode: 'after-stage',
      nextReviewAt: null,
    };
  }

  const nowTime = parseTime(input.now ?? new Date()) ?? Date.now();
  const decision = householdNeed?.decision ?? 'unreviewed';
  const reviewAt = householdNeed?.deferredUntil ?? null;
  const reviewTime = parseTime(reviewAt);

  switch (decision) {
    case 'not-needed':
      return {
        needKey: definition.needKey,
        ageBandId: band.id,
        state: 'not-needed',
        isDue: false,
        reasonCode: 'parent-marked-not-needed',
        nextReviewAt: null,
      };
    case 'deferred':
      if (reviewTime !== null && reviewTime <= nowTime) {
        return {
          needKey: definition.needKey,
          ageBandId: band.id,
          state: 'due',
          isDue: true,
          reasonCode: 'deferral-ended',
          nextReviewAt: null,
        };
      }
      return {
        needKey: definition.needKey,
        ageBandId: band.id,
        state: 'deferred',
        isDue: false,
        reasonCode: 'deferred-until-date',
        nextReviewAt: reviewAt,
      };
    case 'still-have':
      if (reviewTime !== null && reviewTime <= nowTime) {
        return {
          needKey: definition.needKey,
          ageBandId: band.id,
          state: 'due',
          isDue: true,
          reasonCode: 'already-have-review-due',
          nextReviewAt: null,
        };
      }
      return {
        needKey: definition.needKey,
        ageBandId: band.id,
        state: 'still-have',
        isDue: false,
        reasonCode: 'already-have',
        nextReviewAt: reviewAt,
      };
    case 'due':
      return {
        needKey: definition.needKey,
        ageBandId: band.id,
        state: 'due',
        isDue: true,
        reasonCode: 'parent-marked-due',
        nextReviewAt: null,
      };
    case 'unreviewed':
    default:
      return {
        needKey: definition.needKey,
        ageBandId: band.id,
        state: 'due',
        isDue: true,
        reasonCode: 'stage-check-due',
        nextReviewAt: null,
      };
  }
}

export interface DueNeedsInput {
  householdId: string;
  childId: string;
  ageMonths: AgeMonths;
  householdNeeds?: readonly HouseholdNeed[];
  now?: Date | string;
}

export interface EvaluatedNeed {
  need: NeedDefinition;
  householdNeed: HouseholdNeed | null;
  evaluation: NeedEvaluation;
}

/**
 * All stage-relevant needs for one child with their evaluations. A
 * child-specific record wins over a household-scoped record for the same
 * need; a sibling's record is never consulted.
 */
export function evaluateStageNeedsForChild(input: DueNeedsInput): EvaluatedNeed[] {
  const records = getHouseholdNeedsForChild(
    input.householdNeeds ?? [],
    input.householdId,
    input.childId,
  );
  const byNeedKey = new Map<string, HouseholdNeed>();
  // Household-scoped first, then child-specific overwrites it.
  for (const record of records.filter((entry) => entry.childId === null)) {
    byNeedKey.set(normalizeNeedKey(record.needKey), record);
  }
  for (const record of records.filter((entry) => entry.childId === input.childId)) {
    byNeedKey.set(normalizeNeedKey(record.needKey), record);
  }

  return getStageNeeds(input.ageMonths).map((definition) => {
    const householdNeed = byNeedKey.get(definition.needKey) ?? null;
    return {
      need: definition,
      householdNeed,
      evaluation: evaluateNeedForChild({
        need: definition,
        ageMonths: input.ageMonths,
        householdNeed,
        now: input.now,
      }),
    };
  });
}

export function getDueNeedsForChild(input: DueNeedsInput): EvaluatedNeed[] {
  return evaluateStageNeedsForChild(input).filter((entry) => entry.evaluation.isDue);
}

/**
 * Minimal product reference for matching. Callers adapt real catalog rows
 * into this shape. Price, stock, and ratings are intentionally absent:
 * this module must never fabricate or rank by them.
 */
export interface StoreProductRef {
  productId: string;
  /** Explicit need keys this product satisfies. Absent means no match. */
  needKeys?: readonly string[] | null;
  /** Real variant/size labels from the catalog, when the product has any. */
  sizeOptions?: readonly string[] | null;
}

/**
 * Exact needKey matching only, preserving catalog order. Products without a
 * declared needKey never match, and duplicates by productId are dropped.
 */
export function matchProductsToNeed(
  needKey: string,
  products: readonly StoreProductRef[],
): StoreProductRef[] {
  const normalized = normalizeNeedKey(needKey);
  const seen = new Set<string>();
  const matches: StoreProductRef[] = [];
  for (const product of products) {
    const productId = product.productId?.trim();
    if (!productId || seen.has(productId)) continue;
    const declared = (product.needKeys ?? []).map(normalizeNeedKey);
    if (!declared.includes(normalized)) continue;
    seen.add(productId);
    matches.push(product);
  }
  return matches;
}

export interface ResolvedBundleItem {
  need: NeedDefinition;
  matchedProducts: StoreProductRef[];
  hasProductMatch: boolean;
  evaluation: NeedEvaluation | null;
}

export interface ResolvedStageCheckBundle {
  ageBand: AgeBand | null;
  bundle: StageCheckBundle | null;
  items: ResolvedBundleItem[];
  matchedNeedKeys: string[];
  /** Needs with no real catalog product yet. Never filled with inventions. */
  unmatchedNeedKeys: string[];
  reason: 'ok' | 'unknown-age' | 'out-of-supported-range';
}

export interface ResolveBundleInput {
  ageMonths: AgeMonths;
  products?: readonly StoreProductRef[];
  householdId?: string;
  childId?: string;
  householdNeeds?: readonly HouseholdNeed[];
  now?: Date | string;
}

export function resolveStageCheckBundle(input: ResolveBundleInput): ResolvedStageCheckBundle {
  const months = normalizeAgeMonths(input.ageMonths);
  if (months === null) {
    return {
      ageBand: null,
      bundle: null,
      items: [],
      matchedNeedKeys: [],
      unmatchedNeedKeys: [],
      reason: 'unknown-age',
    };
  }
  const ageBand = getAgeBand(months);
  const bundle = getStageCheckBundle(months);
  if (ageBand === null || bundle === null) {
    return {
      ageBand: null,
      bundle: null,
      items: [],
      matchedNeedKeys: [],
      unmatchedNeedKeys: [],
      reason: 'out-of-supported-range',
    };
  }

  const products = input.products ?? [];
  const evaluatedByKey =
    input.householdId && input.childId
      ? new Map(
          evaluateStageNeedsForChild({
            householdId: input.householdId,
            childId: input.childId,
            ageMonths: months,
            householdNeeds: input.householdNeeds,
            now: input.now,
          }).map((entry) => [entry.need.needKey, entry.evaluation]),
        )
      : null;

  const items: ResolvedBundleItem[] = [];
  for (const needKey of bundle.needKeys) {
    const definition = getNeedByKey(needKey);
    if (!definition) continue; // catalog integrity is covered by tests
    const matchedProducts = matchProductsToNeed(definition.needKey, products);
    items.push({
      need: definition,
      matchedProducts,
      hasProductMatch: matchedProducts.length > 0,
      evaluation: evaluatedByKey?.get(definition.needKey) ?? null,
    });
  }

  return {
    ageBand,
    bundle,
    items,
    matchedNeedKeys: items.filter((item) => item.hasProductMatch).map((item) => item.need.needKey),
    unmatchedNeedKeys: items
      .filter((item) => !item.hasProductMatch)
      .map((item) => item.need.needKey),
    reason: 'ok',
  };
}

export interface SizeConfirmation {
  confirmed: boolean;
  size: string;
}

export type CartReadinessReason =
  | 'ready'
  | 'unknown-product'
  | 'product-need-mismatch'
  | 'size-confirmation-required'
  | 'size-not-available'
  | 'invalid-quantity'
  | 'household-need-mismatch';

export interface CartReadiness {
  canAddToCart: boolean;
  reason: CartReadinessReason;
  selectedSize: string | null;
}

/**
 * Size gate: a size-sensitive need, or a product that declares size
 * options, needs an explicitly confirmed size that the product really
 * offers (when options are known). Confirmation can come from the saved
 * HouseholdNeed or from an explicit confirmation in the current flow.
 */
export function assessCartReadiness(input: {
  need: NeedDefinition;
  product: StoreProductRef;
  householdNeed?: HouseholdNeed | null;
  sizeConfirmation?: SizeConfirmation | null;
  quantity?: number;
}): CartReadiness {
  const { need: definition, product, householdNeed } = input;
  const quantity = input.quantity ?? 1;
  if (!Number.isInteger(quantity) || quantity < 1) {
    return { canAddToCart: false, reason: 'invalid-quantity', selectedSize: null };
  }
  if (!product.productId?.trim()) {
    return { canAddToCart: false, reason: 'unknown-product', selectedSize: null };
  }
  if (householdNeed && normalizeNeedKey(householdNeed.needKey) !== definition.needKey) {
    return { canAddToCart: false, reason: 'household-need-mismatch', selectedSize: null };
  }
  if (matchProductsToNeed(definition.needKey, [product]).length === 0) {
    return { canAddToCart: false, reason: 'product-need-mismatch', selectedSize: null };
  }

  const sizeOptions = (product.sizeOptions ?? []).map((size) => size.trim()).filter(Boolean);
  const confirmedSize = input.sizeConfirmation?.confirmed
    ? input.sizeConfirmation.size.trim()
    : householdNeed?.sizeConfirmed
      ? (householdNeed.confirmedSize?.trim() ?? '')
      : '';
  const sizeRequired = definition.requiresSizeConfirmation || sizeOptions.length > 0;

  if (sizeRequired && !confirmedSize) {
    return { canAddToCart: false, reason: 'size-confirmation-required', selectedSize: null };
  }
  if (confirmedSize && sizeOptions.length > 0 && !sizeOptions.includes(confirmedSize)) {
    return { canAddToCart: false, reason: 'size-not-available', selectedSize: confirmedSize };
  }

  return {
    canAddToCart: true,
    reason: 'ready',
    selectedSize: confirmedSize || null,
  };
}

/**
 * A cart intent is only an intent to add. It carries no price and is
 * explicitly not a purchase: checkout/payment/order creation is a separate
 * flow that this module does not perform.
 */
export interface AddToCartIntent {
  action: 'add-to-cart';
  isPurchase: false;
  checkoutRequired: true;
  householdId: string;
  childId: string;
  needKey: string;
  productId: string;
  quantity: number;
  selectedSize: string | null;
}

export type CreateAddToCartIntentResult =
  | { ok: true; intent: AddToCartIntent }
  | { ok: false; reason: CartReadinessReason };

export function createAddToCartIntent(input: {
  householdId: string;
  childId: string;
  need: NeedDefinition;
  product: StoreProductRef;
  householdNeed?: HouseholdNeed | null;
  sizeConfirmation?: SizeConfirmation | null;
  quantity?: number;
}): CreateAddToCartIntentResult {
  const readiness = assessCartReadiness(input);
  if (!readiness.canAddToCart) return { ok: false, reason: readiness.reason };

  // A need-linked cart line belongs to exactly one child in one household.
  if (
    input.householdNeed &&
    (input.householdNeed.householdId !== input.householdId ||
      (input.householdNeed.childId !== null && input.householdNeed.childId !== input.childId))
  ) {
    return { ok: false, reason: 'household-need-mismatch' };
  }

  return {
    ok: true,
    intent: {
      action: 'add-to-cart',
      isPurchase: false,
      checkoutRequired: true,
      householdId: requireNonEmpty(input.householdId, 'householdId'),
      childId: requireNonEmpty(input.childId, 'childId'),
      needKey: input.need.needKey,
      productId: input.product.productId.trim(),
      quantity: input.quantity ?? 1,
      selectedSize: readiness.selectedSize,
    },
  };
}
