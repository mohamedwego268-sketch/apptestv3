import React, { useEffect, useMemo, useRef, useState } from 'react';
import { calculateChildAge, ChildProfile, CountryCode, LanguageCode, locText } from '../domain/familySpaceCore';
import { getLocalizedWelcome } from '../domain/i18n';
import type { RecommendationProfile } from '../domain/contentRecommendationEngine';
import {
  buildChildStageEmotionalGuidance,
  buildFamilyBondingRituals,
  buildParentEmotionalSupportCards,
  buildPositiveParentingAdviceList,
  buildScenarioPersonalizedAddOn,
  ChildMoodId,
  FamilyBondingModeId,
  HouseholdCoordination,
  HouseholdEnergy,
  ParentSupportRole,
  PositiveParentingFocusId,
} from '../domain/familyWellbeingEngine';
import { NekbaarAgentAvatar, useNekbaarAgentProfile } from './NekbaarAgentAvatar';

const CHILD_MOODS: Array<{
  id: ChildMoodId;
  emoji: string;
  labelAr: string;
  labelEn: string;
  responseAr: string;
  responseEn: string;
}> = [
  { id: 'happy', emoji: '😊', labelAr: 'سعادة', labelEn: 'Happiness', responseAr: 'شاركوا طفلكم فرحته واسألوه: ما أجمل ما حدث اليوم؟', responseEn: 'Share the moment and ask: What was the best part of your day?' },
  { id: 'calm', emoji: '😌', labelAr: 'هدوء', labelEn: 'Calm', responseAr: 'استثمروا الهدوء في تواصل بسيط أو نشاط محبب، من غير تحويل اللحظة إلى اختبار.', responseEn: 'Use the calm moment for connection or a favorite activity, without turning it into a test.' },
  { id: 'sad', emoji: '😢', labelAr: 'حزن', labelEn: 'Sadness', responseAr: 'استمعوا من غير استعجال للحلول، وقولوا: أنا بجانبك، هل تفضل أن تحكي أم نجلس معًا قليلًا؟', responseEn: 'Listen without rushing to fix it. Say: I’m here. Would you like to talk or sit together?' },
  { id: 'angry', emoji: '😠', labelAr: 'غضب', labelEn: 'Anger', responseAr: 'حافظوا على الأمان والهدوء، وسمّوا الشعور مع تثبيت الحد: من حقك أن تغضب، ولا يجوز أن نؤذي أحدًا.', responseEn: 'Keep everyone safe and calm. Name the feeling while holding the limit: You can feel angry; hurting someone is not okay.' },
  { id: 'worried', emoji: '😟', labelAr: 'قلق', labelEn: 'Worry', responseAr: 'اسألوا طفلكم عما يقلقه أكثر، ووضّحوا الخطوة التالية ببساطة، من غير التقليل من خوفه.', responseEn: 'Ask what worries them most and explain the next step simply. Do not dismiss the fear.' },
  { id: 'tired', emoji: '😴', labelAr: 'تعب', labelEn: 'Tiredness', responseAr: 'خفّفوا المطالب والاختيارات، وتحققوا مما يحتاجه: راحة أم طعام أم وقت هادئ.', responseEn: 'Reduce demands and choices. Check whether rest, food or quiet time would help.' },
  { id: 'overwhelmed', emoji: '🥺', labelAr: 'إرهاق زائد', labelEn: 'Overwhelmed', responseAr: 'قسّموا الموقف إلى خطوة واحدة صغيرة وابقوا قريبين. لا حاجة إلى حل كل شيء الآن.', responseEn: 'Break the moment into one small step and stay close. They do not need to solve everything now.' },
];

const PARENTING_SCENARIOS = [
  {
    id: 'big-feelings',
    emoji: '🌋',
    titleAr: 'نوبة غضب أو انفعال',
    titleEn: 'Big feelings or a meltdown',
    stepsAr: ['تأكدوا أن المكان آمن، وقلّلوا الكلام والمثيرات وقت الانفعال.', 'سمّوا الشعور بهدوء، من غير سخرية أو تهديد.', 'بعد الهدوء، اتفقوا على طريقة آمنة للتعبير في المرة التالية.'],
    stepsEn: ['Make the space safe and reduce words and stimulation during the peak.', 'Name the feeling calmly; avoid ridicule or threats.', 'After things settle, agree on a safer way to express the feeling next time.'],
    phraseAr: '«أرى أنك منزعج. أنا بجانبك، وسنحل الأمر عندما نهدأ.»',
    phraseEn: '“I can see you’re upset. I’m here, and we’ll work it out when we’re calmer.”',
    avoidAr: 'تجنبوا الصراخ والإهانة والمقارنة، ولا تُجبروا الطفل على الاعتذار وهو ما يزال منفعلًا.',
    avoidEn: 'Avoid shouting, shaming, comparisons or forcing an apology while the child is still overwhelmed.',
    seekAr: 'استشيروا مختصًا إذا كانت النوبات شديدة أو متكررة كثيرًا أو تؤثر بوضوح في اليوم أو الأمان.',
    seekEn: 'Seek professional guidance if episodes are very intense or frequent, or significantly affect daily life or safety.',
  },
  {
    id: 'screen-change',
    emoji: '📱',
    titleAr: 'صعوبة إنهاء وقت الشاشة',
    titleEn: 'Screen-time transitions',
    stepsAr: ['اتفقوا على وقت واضح قبل بدء المشاهدة.', 'نبّهوا قبل النهاية بخمس دقائق، ثم اعرضوا اختيارين للنشاط التالي.', 'نفّذوا الاتفاق بهدوء وثبات، وراجعوا القاعدة لاحقًا إن لم تكن مناسبة.'],
    stepsEn: ['Agree on a clear limit before screen time begins.', 'Give a five-minute warning, then offer two acceptable next activities.', 'Follow through calmly and revisit the rule later if it is not workable.'],
    phraseAr: '«تبقّت خمس دقائق. بعد الانتهاء، هل تختار الرسم أم اللعب بالمكعبات؟»',
    phraseEn: '“Five minutes left. When we finish, would you like to draw or play with blocks?”',
    avoidAr: 'تجنبوا التهديدات المفاجئة، ولا تجعلوا الشاشة مكافأة وعقابًا في كل موقف.',
    avoidEn: 'Avoid sudden threats or making screens the reward or punishment for every situation.',
    seekAr: 'إذا سببت الشاشة صراعًا يوميًا أو أثرت في النوم أو الدراسة أو العلاقات، ناقشوا خطة مناسبة مع مختص.',
    seekEn: 'If screen use causes persistent daily conflict or affects sleep, learning or relationships, discuss a plan with a professional.',
  },
  {
    id: 'school-worry',
    emoji: '🎒',
    titleAr: 'قلق الحضانة أو المدرسة',
    titleEn: 'Nursery or school worries',
    stepsAr: ['استمعوا إلى القلق من غير تقليل منه أو وعود غير مضمونة.', 'حضّروا الطفل لخطوات اليوم بروتين بسيط ومتوقّع.', 'تحدثوا مع المعلم لفهم ما يحدث في اليوم والاتفاق على متابعة.'],
    stepsEn: ['Listen without dismissing the worry or making promises you cannot guarantee.', 'Prepare the child with a simple, predictable routine.', 'Talk with the teacher to understand the day and agree on follow-up.'],
    phraseAr: '«يبدو أن الأمر يقلقك. لنفكر معًا فيما قد يساعدك عند الوصول.»',
    phraseEn: '“I can see this feels worrying. Let’s think together about what might help when you arrive.”',
    avoidAr: 'لا تصفوا الطفل بالضعف ولا تهددوه بتركه، وتجنبوا وداعًا طويلًا يزيد التوتر.',
    avoidEn: 'Avoid calling the child weak, threatening to leave, or prolonging goodbye in a way that increases stress.',
    seekAr: 'استشيروا مختصًا إذا استمر القلق أو صاحبه رفض شديد أو أعراض جسدية أو تراجع واضح.',
    seekEn: 'Consult a professional if anxiety persists or comes with severe refusal, physical symptoms or a clear decline in functioning.',
  },
  {
    id: 'siblings',
    emoji: '🤝',
    titleAr: 'خلاف بين الإخوة',
    titleEn: 'Sibling conflict',
    stepsAr: ['أوقفوا الأذى أولًا وافصلوا بين الأطفال بهدوء عند الحاجة.', 'استمعوا إلى كل طفل على حدة، من غير تحديد المخطئ مسبقًا.', 'ساعدوهم على اقتراح حل أو إصلاح ما حدث بعد الهدوء.'],
    stepsEn: ['Stop any harm first and calmly separate the children if needed.', 'Hear each child separately without deciding who is guilty in advance.', 'Help them suggest a solution or repair harm once calm.'],
    phraseAr: '«سأستمع إلى كل واحد منكم. يمكننا الاختلاف، لكن من غير ضرب أو إهانة.»',
    phraseEn: '“I’ll listen to each of you. We can disagree, but no hitting or insulting.”',
    avoidAr: 'تجنبوا المقارنة والألقاب الثابتة مثل «المشاغب» و«المظلوم».',
    avoidEn: 'Avoid comparisons or permanently labeling one child as the troublemaker and another as the victim.',
    seekAr: 'اطلبوا مساعدة متخصصة إذا تكرر الأذى أو وُجد خوف أو تهديد أو فرق كبير في القوة بين الأطفال.',
    seekEn: 'Seek specialist support if harm repeats or there is fear, intimidation or a major power imbalance.',
  },
  {
    id: 'bedtime',
    emoji: '🌙',
    titleAr: 'مقاومة النوم',
    titleEn: 'Bedtime resistance',
    stepsAr: ['تحققوا من الجوع أو العطش أو أي انزعاج أو تغيير في الروتين قبل افتراض العناد.', 'ثبّتوا ترتيبًا قصيرًا ومريحًا قبل النوم.', 'اعرضوا اختيارين صغيرين ضمن موعد النوم المتفق عليه.'],
    stepsEn: ['Check for hunger, thirst, discomfort or routine changes before assuming defiance.', 'Keep a short, calming and predictable bedtime sequence.', 'Offer two small choices within the agreed bedtime.'],
    phraseAr: '«هل تفضل قصة قصيرة أم نشاطًا هادئًا تحبه قبل النوم؟»',
    phraseEn: '“Would you like a short story or a quiet activity you enjoy before bed?”',
    avoidAr: 'لا تجعلوا النوم معركة أو تهديدًا بالعقاب.',
    avoidEn: 'Avoid turning bedtime into a battle or threatening punishment.',
    seekAr: 'استشيروا طبيب الأطفال إذا استمرت صعوبات النوم أو وُجد شخير شديد أو تأثير واضح في نشاط الطفل.',
    seekEn: 'Talk with a pediatric clinician about persistent sleep difficulty, significant snoring or noticeable effects on daytime functioning.',
  },
  {
    id: 'learning-frustration',
    emoji: '📚',
    titleAr: 'إحباط من الدراسة أو التعلم',
    titleEn: 'Learning frustration',
    stepsAr: ['حدّدوا إن كانت المهمة صعبة أم طويلة أم غير واضحة.', 'قسّموها إلى خطوة صغيرة مع استراحة قصيرة عند الحاجة.', 'امدحوا المحاولة والطريقة، لا الدرجة فقط.'],
    stepsEn: ['Find out whether the task is too hard, too long or unclear.', 'Break it into a small step and add a short break when needed.', 'Praise effort and strategy, not only the score.'],
    phraseAr: '«لا حاجة إلى إنهاء كل شيء مرة واحدة. هل نبدأ بالسؤال الأول معًا؟»',
    phraseEn: '“We don’t have to finish it all at once. Shall we start with the first question together?”',
    avoidAr: 'تجنبوا المقارنة بالإخوة أو الزملاء، ولا تصفوا الطفل بالكسل.',
    avoidEn: 'Avoid comparing the child with siblings or classmates or calling them lazy.',
    seekAr: 'إذا استمرت الصعوبة رغم الدعم، تحدثوا مع المدرسة أو مختص تعلّم لفهم الاحتياج بدل تخمين السبب.',
    seekEn: 'If difficulty persists despite support, speak with the school or a learning specialist to understand the need rather than guessing the cause.',
  },
] as const;

export interface ParentingSupportCenterProps {
  kids: ChildProfile[];
  language: LanguageCode;
  onSaveChildMood: (kidId: number, mood: (typeof CHILD_MOODS)[number]) => Promise<boolean>;
  onAddRoutineTask?: (taskName: string, time: string, kidId: number | null) => void;
  initialKidId?: number | null;
  onActiveKidChange?: (kidId: number) => void;
  hideChildSelector?: boolean;
  activeParentRole?: ParentSupportRole;
  motherName?: string;
  fatherName?: string;
  recentRecordsByKid?: Record<number, RecommendationProfile['recentRecords']>;
  /** بلد العرض إن عُرف؛ بدونه يبقى النص فصيحًا مبسطًا من غير فرض لهجة. */
  country?: CountryCode;
}

export const ParentingSupportCenter: React.FC<ParentingSupportCenterProps> = ({
  kids: rawKids,
  language,
  onSaveChildMood,
  onAddRoutineTask,
  initialKidId,
  onActiveKidChange,
  hideChildSelector = false,
  activeParentRole = 'mother',
  motherName,
  fatherName,
  recentRecordsByKid,
  country,
}) => {
  const isEn = language === 'en';
  const localWelcome = getLocalizedWelcome(language, country);
  // جمهور السطح: أهل فقط (طاقة البيت ومشاعر الطفل بعيون الأهل) —
  // ما يتركبش في وضع طفل. الدور معروف من اختيار دعم الأم/الأب نفسه؛
  // من السياق بناخد إيقاف الحركة بس.
  const { motionEnabled } = useNekbaarAgentProfile();
  const kids = rawKids.slice(0, 50).filter((kid, index, list) => list.findIndex((item) => item.id === kid.id) === index);
  const [activeKidId, setActiveKidId] = useState<number | null>(initialKidId ?? kids[0]?.id ?? null);

  useEffect(() => {
    if (initialKidId != null && kids.some((kid) => kid.id === initialKidId)) {
      setActiveKidId(initialKidId);
    } else if (!kids.some((kid) => kid.id === activeKidId)) {
      setActiveKidId(kids[0]?.id ?? null);
    }
  }, [initialKidId, kids, activeKidId]);

  const [selectedParentRole, setSelectedParentRole] = useState<ParentSupportRole>(activeParentRole);
  useEffect(() => {
    setSelectedParentRole(activeParentRole);
  }, [activeParentRole]);
  // احتياج ولي أمر شخصي: تبديل الأم/الأب أو الأسرة ما يورّثش اختياره لغيره.
  const familyIdentity = `${String(motherName || '').slice(0, 60)}:${String(fatherName || '').slice(0, 60)}:${kids.map((kid) => `${kid.id}:${kid.remoteId || kid.birth || ''}`).join('|')}`;
  const [previousSupportIdentity, setPreviousSupportIdentity] = useState(`${activeParentRole}:${familyIdentity}`);
  const familyIdentityRef = useRef(familyIdentity);
  useEffect(() => { familyIdentityRef.current = familyIdentity; }, [familyIdentity]);

  const [selectedParentCardIdx, setSelectedParentCardIdx] = useState<number>(0);
  // مفتاح المزاج بهوية الطفل (معرف بعيد/ميلاد) مش الرقم بس: أسرة تانية
  // بنفس الرقم ما تورّثش مزاج طفل غيرها.
  const kidKey = (kid: { id: number; remoteId?: string | number; birth?: string }) => `${kid.id}:${kid.remoteId || kid.birth || ''}`;
  const [selectedMoodByKid, setSelectedMoodByKid] = useState<Record<string, ChildMoodId>>({});
  const [savedMoodByKid, setSavedMoodByKid] = useState<Record<string, ChildMoodId>>({});
  const [savingMood, setSavingMood] = useState(false);
  const [moodSaveError, setMoodSaveError] = useState<{ kidKey: string; kind: 'not_saved' | 'connection' } | null>(null);
  const savingMoodTokenRef = useRef(0);
  const activeSavingMoodTokenRef = useRef(0);
  const addedRoutineRef = useRef<Set<string>>(new Set());
  const [selectedScenario, setSelectedScenario] = useState<(typeof PARENTING_SCENARIOS)[number]['id']>('big-feelings');
  const [householdEnergy, setHouseholdEnergy] = useState<HouseholdEnergy | null>(null);
  const [householdCoordination, setHouseholdCoordination] = useState<HouseholdCoordination | null>(null);
  const [selectedPositiveFocus, setSelectedPositiveFocus] = useState<PositiveParentingFocusId>('confidence');
  const [selectedBondingMode, setSelectedBondingMode] = useState<FamilyBondingModeId>('dialogue');
  const [parentNeed, setParentNeed] = useState<'rest' | 'listening' | 'shared_load' | 'reassurance' | null>(null);
  const [parentResetStep, setParentResetStep] = useState(0);
  const [childSupportStep, setChildSupportStep] = useState(0);
  // مهمة الروتين الواحدة تتضاف مرة واحدة بس من الشاشة دي، بمفتاح ثابت
  // ما بيتغيرش مع اللغة أو إعادة الرسم.
  const [addedRoutineKeys, setAddedRoutineKeys] = useState<string[]>([]);
  // تصفير قبل الرسم: احتياج/مزاج ولي أمر أو أسرة سابقة ما يبانش لحظة لغيره.
  const supportIdentity = `${activeParentRole}:${familyIdentity}`;
  if (previousSupportIdentity !== supportIdentity) {
    const familyChanged = previousSupportIdentity.split(':').slice(1).join(':') !== familyIdentity;
    setPreviousSupportIdentity(supportIdentity);
    setParentNeed(null);
    setParentResetStep(0);
    if (familyChanged) {
      setHouseholdEnergy(null);
      setHouseholdCoordination(null);
      setSelectedMoodByKid({});
      setSavedMoodByKid({});
      setMoodSaveError(null);
      activeSavingMoodTokenRef.current = 0;
      setSavingMood(false);
      setAddedRoutineKeys([]);
      addedRoutineRef.current.clear();
      setChildSupportStep(0);
    }
  }
  const addRoutineOnce = (key: string, taskName: string, time: string, kidId: number | null) => {
    if (!onAddRoutineTask || addedRoutineRef.current.has(key) || addedRoutineKeys.includes(key)) return;
    addedRoutineRef.current.add(key);
    try {
      onAddRoutineTask(taskName, time, kidId);
      setAddedRoutineKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    } catch {
      addedRoutineRef.current.delete(key);
      // ما نعلّمش «اتضافت» لو الإضافة نفسها فشلت.
    }
  };
  const routineAddedLabel = isEn ? '✓ Added to routine' : '✓ أُضيفت إلى الروتين';
  const parentNeedContent = {
    rest: { ar: 'أحتاج إلى الهدوء واستعادة طاقتي', en: 'I need a pause and some energy back', promptAr: 'خذوا دقيقة بعيدًا عن الضوضاء إن كان ذلك آمنًا، واشربوا ماءً، واختاروا مهمة واحدة يمكن تأجيلها.', promptEn: 'Take a quiet minute if it is safe, drink some water, and choose one task that can wait.', taskAr: 'استراحة قصيرة للأب أو الأم بدون مهام', taskEn: 'A short no-task break for a parent' },
    listening: { ar: 'أحتاج إلى من يستمع إليّ من غير حلول', en: 'I need someone to listen without fixing', promptAr: 'قولوا لشخص موثوق: أحتاج إلى عشر دقائق للحديث من غير نصائح، ثم نرى ما قد يساعد.', promptEn: 'Tell someone you trust: I need ten minutes to be heard without advice; then we can decide what helps.', taskAr: 'وقت استماع متبادل بين الوالدين', taskEn: 'A listening check-in between parents' },
    shared_load: { ar: 'أحتاج إلى تقسيم الحمل بوضوح أكبر', en: 'I need the load shared more clearly', promptAr: 'حوّلوا الطلب إلى مهمة محددة بموعد واضح: من سيفعل ماذا ومتى؟ وابدأوا بالأكثر إلحاحًا فقط.', promptEn: 'Turn the request into one specific task and time: who will do what, and when? Start with only what is urgent.', taskAr: 'مراجعة توزيع مهمة واحدة بين الوالدين', taskEn: 'Review and share one household task' },
    reassurance: { ar: 'أحتاج إلى تذكير أن الكمال غير مطلوب', en: 'I need reassurance that I do not have to be perfect', promptAr: 'اختاروا معيار نجاح صغيرًا لليوم: أمان الطفل، واحتياج أساسي، ولحظة تواصل. ويمكن للباقي أن ينتظر.', promptEn: 'Choose a small definition of success today: child safety, one basic need, and one moment of connection. The rest can wait.', taskAr: 'تحديد أولوية واقعية واحدة لليوم', taskEn: 'Choose one realistic priority for today' },
  }[parentNeed ?? 'rest'];


  const activeKidIdentity = (() => {
    const kid = kids.find((item) => item.id === activeKidId) || kids[0];
    return kid ? kidKey(kid) : 'none';
  })();
  const [previousActiveKidIdentity, setPreviousActiveKidIdentity] = useState(activeKidIdentity);
  if (previousActiveKidIdentity !== activeKidIdentity) {
    setPreviousActiveKidIdentity(activeKidIdentity);
    // خطوة دعم طفل ما تتنقلش لطفل تاني حتى لو نفس الرقم، ولا لحظة واحدة.
    setChildSupportStep(0);
  }

  const activeKid = useMemo(
    () => kids.find((kid) => kid.id === activeKidId) || kids[0] || null,
    [kids, activeKidId]
  );
  const activeKidRecords = activeKid ? (recentRecordsByKid?.[activeKid.id] ?? []).slice(0, 50) : [];
  const activeMood = activeKid ? CHILD_MOODS.find((mood) => mood.id === selectedMoodByKid[kidKey(activeKid)]) : null;
  const savedMood = activeKid ? CHILD_MOODS.find((mood) => mood.id === savedMoodByKid[kidKey(activeKid)]) : null;
  const scenario = PARENTING_SCENARIOS.find((item) => item.id === selectedScenario) || PARENTING_SCENARIOS[0];
  const ageLabel = activeKid ? calculateChildAge(activeKid.birth, language).label : '';

  const parentSupportCards = useMemo(
    () =>
      buildParentEmotionalSupportCards({
        role: selectedParentRole,
        motherName,
        fatherName,
        kidsCount: kids.length,
        selectedChildNameAr: activeKid ? locText(activeKid.name, 'ar') : undefined,
        selectedChildNameEn: activeKid ? locText(activeKid.name, 'en') : undefined,
      }),
    [selectedParentRole, motherName, fatherName, kids.length, activeKid]
  );

  const activeParentCard = parentSupportCards[selectedParentCardIdx % parentSupportCards.length] || parentSupportCards[0];

  const childStageGuidance = useMemo(
    () =>
      buildChildStageEmotionalGuidance({
        child: activeKid,
        selectedMoodId: activeMood?.id ?? null,
        recentRecords: activeKidRecords,
      }),
    [activeKid, activeMood?.id, activeKidRecords]
  );

  const childRegulationPlan = childStageGuidance.stageCode === '0-2'
    ? (isEn ? [
        'Check comfort first: feeding, diaper, temperature, tiredness and signs of discomfort.',
        'Lower noise and light; stay close and use a calm, familiar voice. Never shake or leave an infant unattended.',
        'When settled, follow the child’s cues with a short, gentle interaction. Stop if they turn away or become distressed.',
      ] : [
        'تحققوا من الراحة أولًا: الرضاعة، والحفاض، والحرارة، والإرهاق، وأي علامة انزعاج.',
        'قلّلوا الصوت والإضاءة، وابقوا قريبين بصوت مألوف وهادئ. لا تهزّوا الرضيع أبدًا ولا تتركوه دون متابعة.',
        'بعد الهدوء، اتبعوا إشارات الطفل في تفاعل بسيط، وتوقفوا إن أدار وجهه أو زاد انزعاجه.',
      ])
    : childStageGuidance.stageCode === '2-5'
    ? (isEn ? [
        'Get close at the child’s level and name the feeling in a few simple words.',
        'Offer two safe choices, such as sitting together or having some quiet space nearby.',
        'Talk about what happened only after the child is calmer; do not demand an explanation or apology at the peak.',
      ] : [
        'اقتربوا إلى مستوى نظر الطفل وسمّوا الشعور بكلمات قليلة وبسيطة.',
        'اعرضوا اختيارين آمنين، مثل الجلوس معًا أو أخذ مساحة هادئة وأنتم قريبون.',
        'تحدثوا عما حدث بعد الهدوء؛ ولا تطلبوا تفسيرًا أو اعتذارًا في ذروة الانفعال.',
      ])
    : (isEn ? [
        'Validate the feeling without agreeing to unsafe behavior: “It makes sense that you’re upset.”',
        'Listen first. Ask whether they want help, a short break, or to think aloud together.',
        'When ready, agree on one repair or next step and revisit it later if needed.',
      ] : [
        'اعترفوا بالشعور من غير قبول السلوك المؤذي: «أفهم أنك منزعج، ومن حقك أن تشعر هكذا».',
        'استمعوا أولًا، واسألوا: هل تفضل المساعدة، أم استراحة قصيرة، أم التفكير معًا بصوت مرتفع؟',
        'عند الاستعداد، اتفقوا على إصلاح أو خطوة واحدة، ويمكن العودة إلى الموضوع لاحقًا.',
      ]);
  const positiveAdviceList = useMemo(
    () =>
      buildPositiveParentingAdviceList({
        child: activeKid,
        recentRecords: activeKidRecords,
      }),
    [activeKid, activeKidRecords]
  );
  const activePositiveAdvice =
    positiveAdviceList.find((item) => item.id === selectedPositiveFocus) || positiveAdviceList[0];

  const scenarioPersonalization = useMemo(
    () =>
      buildScenarioPersonalizedAddOn({
        scenarioId: selectedScenario,
        child: activeKid,
        kidsCount: kids.length,
        recentRecords: activeKidRecords,
      }),
    [selectedScenario, activeKid, kids.length, activeKidRecords]
  );

  const familyBondingRituals = useMemo(
    () =>
      buildFamilyBondingRituals({
        child: activeKid,
        kidsCount: kids.length,
        recentRecords: activeKidRecords,
      }),
    [activeKid, kids.length, activeKidRecords]
  );
  const activeBondingRitual =
    familyBondingRituals.find((item) => item.id === selectedBondingMode) || familyBondingRituals[0];

  const householdGuidance = householdEnergy === 'overloaded'
    ? (isEn
      ? 'Choose one non-urgent responsibility to postpone, and ask a trusted person to take one specific task. You do not need to carry everything today.'
      : 'اختاروا مسؤولية واحدة غير عاجلة لتأجيلها، واطلبوا من شخص موثوق تولّي مهمة محددة. لستم مطالبين بحمل كل شيء اليوم.')
    : householdEnergy === 'tired'
    ? (isEn
      ? 'Make room for a short recovery break and lower today’s expectations to what truly matters.'
      : 'خصّصوا مساحة لاستراحة قصيرة، وخفّضوا توقعات اليوم إلى الضروري فعلًا.')
    : (isEn
      ? 'Keep the day realistic: one shared priority and one small moment of connection are enough.'
      : 'اجعلوا اليوم واقعيًا: أولوية واحدة مشتركة ولحظة تواصل بسيطة تكفيان.');

  const coordinationGuidance = householdCoordination === 'uneven'
    ? (isEn
      ? 'Name the tasks that feel uneven and agree who owns one or two of them, including when they will be done.'
      : 'سمّوا المهام غير المتوازنة في توزيعها، واتفقوا على مسؤول عن مهمة أو اثنتين وموعد تنفيذهما.')
    : householdCoordination === 'not_discussed'
    ? (isEn
      ? 'Set aside ten calm minutes to review the week, listen to each other and agree on the next practical step.'
      : 'خصّصوا عشر دقائق هادئة لمراجعة الأسبوع، والاستماع المتبادل، والاتفاق على خطوة عملية واحدة.')
    : (isEn
      ? 'Notice what is working and keep checking in before pressure builds.'
      : 'لاحظوا ما يسير جيدًا، واستمروا في السؤال عن احتياجات بعضكم قبل تراكم الضغط.');

  const handleSaveMood = async () => {
    if (!activeKid || !activeMood || activeSavingMoodTokenRef.current) return;
    const savingToken = ++savingMoodTokenRef.current;
    activeSavingMoodTokenRef.current = savingToken;
    const kidId = activeKid.id;
    const savedKidKey = kidKey(activeKid);
    const savedFamilyIdentity = familyIdentity;
    const mood = activeMood;
    setSavingMood(true);
    setMoodSaveError(null);
    try {
      const saved = await onSaveChildMood(kidId, mood);
      if (familyIdentityRef.current !== savedFamilyIdentity) return;
      if (saved) {
        setSavedMoodByKid((previous) => ({ ...previous, [savedKidKey]: mood.id }));
      } else {
        // الخطأ مربوط بطفله: تبديل الطفل أثناء الحفظ ما ينقلوش لغيره.
        setMoodSaveError({ kidKey: savedKidKey, kind: 'not_saved' });
      }
    } catch {
      if (familyIdentityRef.current !== savedFamilyIdentity) return;
      setMoodSaveError({ kidKey: savedKidKey, kind: 'connection' });
    } finally {
      if (activeSavingMoodTokenRef.current === savingToken) {
        activeSavingMoodTokenRef.current = 0;
        setSavingMood(false);
      }
    }
  };

  return (
    <div className={`space-y-4 ${motionEnabled ? '' : 'nk-section-still'}`} dir={isEn ? 'ltr' : 'rtl'} data-testid="parenting-support-center">
      {!motionEnabled && (
        <style>{`.nk-section-still, .nk-section-still * { animation: none !important; transition: none !important; }`}</style>
      )}
      {/* =====================================================================
          1. EMOTIONAL SUPPORT FOR PARENTS (MOTHERS & FATHERS) + HOUSEHOLD CHECK-IN
          ===================================================================== */}
      <section
        className="rounded-[22px] border border-rose-300/35 bg-gradient-to-br from-rose-50/80 via-white to-teal-50/60 p-4 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.32)] space-y-4 dark:border-rose-900/40 dark:from-[#241B26] dark:via-[#101D26] dark:to-[#142430]"
        data-testid="household-wellbeing-checkin"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {/* الشخصية بتتبع اختيار دعم الأم/الأب فعلًا: مرجانية للأم وتيل للأب. */}
            <NekbaarAgentAvatar size={48} profile={selectedParentRole} mood="welcome" />
            <div className="min-w-0">
              <h3 className="text-sm font-black text-[var(--color-text)] dark:text-white">
                {isEn ? 'The whole household · Parents first' : 'البيت كله · الأب والأم أولًا'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1]">
                {localWelcome.greeting}.{' '}
                {isEn
                  ? 'Gentle support for mothers and fathers, plus shared responsibility check-ins — separate from each child’s record.'
                  : 'مساندة لطيفة للأم والأب، ومتابعة لطاقة الأسرة وتوزيع المسؤوليات، منفصلة تمامًا عن سجل كل طفل.'}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-2xl border border-rose-500/20 bg-white/80 p-1 dark:border-[#1E3646] dark:bg-[#0B131A]/70">
            <button
              type="button"
              data-testid="parent-support-role-mother"
              aria-pressed={selectedParentRole === 'mother'}
              onClick={() => {
                if (selectedParentRole !== 'mother') { setParentNeed(null); setParentResetStep(0); }
                setSelectedParentRole('mother');
                setSelectedParentCardIdx(0);
              }}
              className={`min-h-11 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                selectedParentRole === 'mother'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-[var(--color-text)] dark:text-[#CBD5E1]'
              }`}
            >
              {isEn ? '👩🏻‍🍼 For Mom' : '👩🏻‍🍼 دعم الأم'}
            </button>
            <button
              type="button"
              data-testid="parent-support-role-father"
              aria-pressed={selectedParentRole === 'father'}
              onClick={() => {
                if (selectedParentRole !== 'father') { setParentNeed(null); setParentResetStep(0); }
                setSelectedParentRole('father');
                setSelectedParentCardIdx(0);
              }}
              className={`min-h-11 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                selectedParentRole === 'father'
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-[var(--color-text)] dark:text-[#CBD5E1]'
              }`}
            >
              {isEn ? '👨🏻‍🍼 For Dad' : '👨🏻‍🍼 دعم الأب'}
            </button>
          </div>
        </div>

        <div
          data-testid="parent-role-emotional-support"
          className="rounded-2xl border border-rose-500/20 bg-white/85 p-3.5 shadow-sm space-y-2.5 dark:border-[#29404D] dark:bg-[#0B131A]/75"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-rose-500/12 px-2.5 py-1 text-[11px] font-black text-rose-800 dark:text-rose-200">
              {isEn ? activeParentCard.badgeEn : activeParentCard.badgeAr}
            </span>
            <div className="flex items-center gap-1.5">
              {parentSupportCards.map((card, idx) => (
                <button
                  key={card.id}
                  type="button"
                  aria-pressed={idx === selectedParentCardIdx}
                  data-testid={`parent-support-card-tab-${idx}`}
                  onClick={() => setSelectedParentCardIdx(idx)}
                  className={`min-h-11 rounded-lg px-2.5 py-1 text-[11px] font-extrabold border transition-all cursor-pointer ${
                    idx === selectedParentCardIdx
                      ? 'border-rose-500 bg-rose-500/15 text-rose-900 dark:text-rose-100'
                      : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] text-[var(--color-muted)]'
                  }`}
                >
                  {isEn ? `Message ${idx + 1}` : `رسالة ${idx + 1}`}
                </button>
              ))}
            </div>
          </div>

          <h4 className="text-xs sm:text-sm font-black text-[var(--color-text)] dark:text-white leading-snug">
            {isEn ? activeParentCard.titleEn : activeParentCard.titleAr}
          </h4>
          <p className="text-xs leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1]">
            {isEn ? activeParentCard.bodyEn : activeParentCard.bodyAr}
          </p>
          <div className="rounded-xl bg-rose-50/80 dark:bg-[#142430] px-3 py-2 text-xs font-bold text-[var(--color-text)] dark:text-[#E2E8F0]">
            💡 {isEn ? activeParentCard.practicalStepEn : activeParentCard.practicalStepAr}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={!onAddRoutineTask} aria-disabled={addedRoutineKeys.includes(`parent-card:${selectedParentRole}:${activeParentCard.id}`)}
              onClick={() =>
                addRoutineOnce(
                  `parent-card:${selectedParentRole}:${activeParentCard.id}`,
                  isEn ? activeParentCard.routineTaskEn : activeParentCard.routineTaskAr,
                  activeParentCard.routineTime,
                  null
                )
              }
              className="min-h-[44px] rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-rose-800 transition-colors cursor-pointer"
            >
              {addedRoutineKeys.includes(`parent-card:${selectedParentRole}:${activeParentCard.id}`) ? routineAddedLabel : `+ ${isEn ? 'Schedule parent recharge in routine' : 'أضيفوا وقت راحة لكم إلى الروتين'}`}
            </button>
          </div>
        </div>

        <section data-testid="parent-reset-practice" className="rounded-2xl border border-orange-300/50 bg-gradient-to-br from-orange-50/90 via-white to-rose-50/60 p-3.5 space-y-3 dark:border-orange-900/50 dark:from-[#2A211D] dark:via-[#142430] dark:to-[#241B26]">
          <div className="flex items-start justify-between gap-2">
            <div><h4 className="text-xs font-black text-[var(--color-text)] dark:text-white">{isEn ? 'What would help you right now?' : 'ما الذي قد يساعدكم الآن؟'}</h4><p className="mt-1 text-[12px] leading-relaxed text-[var(--color-muted)]">{isEn ? 'Choose honestly. This is a private reflection on this screen, not a diagnosis or a saved record.' : 'اختاروا بصدق ومن غير لوم. هذه مساحة تفكير على الشاشة فقط، ليست تشخيصًا ولا سجلًا محفوظًا.'}</p></div>
            <span className="text-2xl">🧡</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {([
              ['rest','☕',isEn ? 'A pause' : 'راحة وهدوء'],
              ['listening','👂',isEn ? 'To be heard' : 'من يستمع إليّ'],
              ['shared_load','🤝',isEn ? 'Shared load' : 'تقسيم الحمل'],
              ['reassurance','🌱',isEn ? 'Reassurance' : 'طمأنة'],
            ] as const).map(([id,emoji,label]) => <button key={id} type="button" aria-pressed={parentNeed === id} onClick={() => {setParentNeed(id);setParentResetStep(0);}} className={`min-h-11 rounded-xl border px-2 py-2 text-[12px] font-extrabold transition ${parentNeed === id ? 'border-orange-500 bg-orange-100 text-orange-950 dark:bg-orange-900/40 dark:text-orange-100' : 'border-[var(--color-border)] bg-white/80 text-[var(--color-text)] dark:border-[#29404D] dark:bg-[#0B131A]/70'}`}>{emoji} {label}</button>)}
          </div>
          {!parentNeed ? (
            <p className="rounded-xl bg-white/85 p-3 text-xs font-bold leading-relaxed text-[var(--color-muted)] dark:bg-[#0B131A]/70">{isEn ? 'Pick the closest one — there is no right answer, and nothing is chosen for you.' : 'اختاروا الأقرب إليكم؛ لا توجد إجابة صحيحة، ولا شيء مختار مسبقًا.'}</p>
          ) : (
          <div className="rounded-xl bg-white/85 p-3 dark:bg-[#0B131A]/70">
            <p className="text-xs font-bold leading-relaxed text-[var(--color-text)] dark:text-[#E2E8F0]">{isEn ? parentNeedContent.promptEn : parentNeedContent.promptAr}</p>
            <div className="mt-3 flex items-center justify-between gap-2"><p className="text-[12px] font-black text-orange-800 dark:text-orange-200">{isEn ? 'A 3-step reset' : 'وقفة من ٣ خطوات'}</p><span className="text-[12px] text-[var(--color-muted)]">{parentResetStep + 1}/3</span></div>
            <div className="mt-2 grid grid-cols-1 min-[420px]:grid-cols-3 gap-1.5">
              {(isEn ? ['Pause safely','Name the need','Choose one step'] : ['قفوا بأمان','سمّوا احتياجكم','اختاروا خطوة']).map((label,index) => <button key={label} type="button" aria-pressed={parentResetStep === index} onClick={() => setParentResetStep(index)} className={`min-h-11 rounded-lg px-1.5 py-2 text-[12px] font-extrabold ${parentResetStep === index ? 'bg-orange-600 text-white' : parentResetStep > index ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100' : 'bg-orange-50 text-orange-900 dark:bg-orange-950/30 dark:text-orange-100'}`}>{index+1}. {label}</button>)}
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-[var(--color-muted)]">{parentResetStep === 0 ? (isEn ? 'If the child is with you, first make sure they are in a safe place with a trusted adult before stepping away.' : 'إذا كان الطفل معكم، تأكدوا أولًا أنه في مكان آمن ومع شخص بالغ موثوق قبل الابتعاد.') : parentResetStep === 1 ? (isEn ? 'Name the need without judging yourself: rest, listening, help or reassurance.' : 'سمّوا الاحتياج من غير حكم على أنفسكم: راحة، أو استماع، أو مساعدة، أو طمأنة.') : (isEn ? 'Ask for one specific, realistic action. Small support is still support.' : 'اطلبوا مساعدة واحدة محددة وواقعية؛ فالمساندة الصغيرة مساندة أيضًا.')}</p>
            <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => setParentResetStep((step) => (step + 1) % 3)} className="min-h-11 rounded-xl bg-orange-700 px-3 py-2 text-[12px] font-extrabold text-white">{isEn ? 'Next step' : 'الخطوة التالية'}</button><button type="button" disabled={!onAddRoutineTask} aria-disabled={addedRoutineKeys.includes(`parent-need:${selectedParentRole}:${parentNeed}`)} onClick={() => addRoutineOnce(`parent-need:${selectedParentRole}:${parentNeed}`, isEn ? parentNeedContent.taskEn : parentNeedContent.taskAr,'08:00 م',null)} className="min-h-11 rounded-xl border border-orange-500/30 bg-orange-500/10 px-3 py-2 text-[12px] font-extrabold text-orange-900 dark:text-orange-100 disabled:opacity-60">{addedRoutineKeys.includes(`parent-need:${selectedParentRole}:${parentNeed}`) ? routineAddedLabel : `+ ${isEn ? 'Add to family routine' : 'أضيفوا إلى روتين الأسرة'}`}</button></div>
          </div>
          )}
        </section>

        <div className="space-y-2">
          <p className="text-xs font-extrabold text-[var(--color-text)] dark:text-white">{isEn ? 'How is the household energy today?' : 'كيف هي طاقة الأسرة اليوم؟'}</p>
          <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2">
            {([
              ['steady', '🙂', 'مستقرة', 'Steady'],
              ['tired', '😮‍💨', 'تحتاج إلى راحة', 'Need a break'],
              ['overloaded', '🫶', 'الضغط كبير', 'Overloaded'],
            ] as const).map(([id, emoji, ar, en]) => (
              <button key={id} type="button" aria-pressed={householdEnergy === id} onClick={() => setHouseholdEnergy(id)} className={`min-h-[68px] rounded-2xl border px-2 py-2 text-center text-[11px] font-extrabold shadow-[0_3px_12px_-10px_rgba(15,23,42,0.3)] transition-all motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 motion-safe:active:scale-[.98] ${householdEnergy === id ? 'border-rose-500 bg-rose-500/12 text-rose-800 dark:text-rose-200' : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] text-[var(--color-text)]'}`}>
                <span className="block text-xl">{emoji}</span><span>{isEn ? en : ar}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-extrabold text-[var(--color-text)] dark:text-white">{isEn ? 'How are responsibilities shared?' : 'كيف يتوزع حمل المسؤوليات بينكم؟'}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {([
              ['shared', 'موزعة بشكل مناسب', 'Fairly shared'],
              ['uneven', 'الحمل أكبر على طرف', 'Uneven load'],
              ['not_discussed', 'نحتاج إلى الحديث والاتفاق', 'Need to discuss'],
            ] as const).map(([id, ar, en]) => (
              <button key={id} type="button" aria-pressed={householdCoordination === id} onClick={() => setHouseholdCoordination(id)} className={`min-h-[46px] rounded-2xl border px-3 py-2.5 text-xs font-bold shadow-[0_3px_12px_-10px_rgba(15,23,42,0.3)] transition-all motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 motion-safe:active:scale-[.98] ${householdCoordination === id ? 'border-teal-500 bg-teal-500/10 text-teal-800 dark:text-teal-200' : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] text-[var(--color-text)]'}`}>{isEn ? en : ar}</button>
            ))}
          </div>
        </div>
        {(householdEnergy || householdCoordination) && (
        <div className="rounded-2xl border border-slate-200/75 bg-white/75 p-3.5 shadow-sm space-y-2.5 dark:border-[#29404D] dark:bg-[#0B131A]/65">
          {householdEnergy && <p className="text-xs font-bold leading-relaxed text-[var(--color-text)] dark:text-[#E2E8F0]">{householdGuidance}</p>}
          {householdCoordination && <p className="text-xs font-bold leading-relaxed text-[var(--color-text)] dark:text-[#E2E8F0]">{coordinationGuidance}</p>}
          <button type="button" disabled={!onAddRoutineTask || addedRoutineKeys.includes('family-check-in')} onClick={() => addRoutineOnce('family-check-in', isEn ? '10-minute parent check-in and task sharing' : 'جلسة تنسيق وراحة للأب والأم لمدة ١٠ دقائق', '08:30 م', null)} className="min-h-[44px] rounded-xl bg-teal-700 px-3 py-2 text-xs font-extrabold text-white hover:bg-teal-800">
            {addedRoutineKeys.includes('family-check-in') ? routineAddedLabel : `+ ${isEn ? 'Add a family check-in to the routine' : 'أضيفوا وقت تنسيق للأسرة إلى الروتين'}`}
          </button>
        </div>
        )}
        <p className="text-[12px] leading-relaxed text-[var(--color-muted)] dark:text-[#94A3B8]">{isEn ? 'This is a supportive reflection, not a mental-health assessment or diagnosis. Household answers stay in this screen and are not saved.' : 'هذه مساحة مساندة للتفكير، ليست تقييمًا أو تشخيصًا نفسيًا. اختيارات الأسرة هنا لا تُحفظ ولا تُرسل.'}</p>
      </section>

      {/* =====================================================================
          2. CHILDREN'S EMOTIONAL WELLBEING BY AGE & DEVELOPMENTAL STAGE
          ===================================================================== */}
      <section
        className="rounded-[22px] border border-sky-300/35 bg-gradient-to-br from-sky-50/75 via-white to-cyan-50/40 p-4 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.32)] space-y-4 dark:border-sky-900/40 dark:from-[#172D3A] dark:via-[#101F2B] dark:to-[#101D26]"
        data-testid="child-emotional-checkin"
      >
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sky-500/12 text-2xl">🧒</span>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-[var(--color-text)] dark:text-white">{isEn ? 'Each child · Their own feelings' : 'مشاعر كل طفل على حدة'}</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1]">{isEn ? 'Choose one child and record how they seem right now. A feeling is a moment, not a label.' : 'اختاروا طفلكم ولاحظوا شعوره الآن. الشعور قد يتغير، وليس صفة ثابتة فيه.'}</p>
          </div>
        </div>
        {kids.length > 0 ? (
          <>
            {!hideChildSelector && (
              <div className="flex max-w-full gap-2 overflow-x-auto pb-1" role="group" aria-label={isEn ? 'Choose a child' : 'اختيار طفل'}>
                {kids.map((kid) => (
                  <button key={kid.id} type="button" aria-pressed={activeKid?.id === kid.id} onClick={() => {
                      setActiveKidId(kid.id);
                      onActiveKidChange?.(kid.id);
                    }} className={`min-h-[44px] max-w-[70vw] shrink-0 break-words rounded-2xl border px-3 py-2 text-xs font-extrabold shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 ${activeKid?.id === kid.id ? 'border-sky-600 bg-sky-600 text-white' : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] text-[var(--color-text)]'}`}>
                    {String(kid.emoji || '').slice(0, 16)} {locText(kid.name, language).slice(0, 60)}
                  </button>
                ))}
              </div>
            )}
            {activeKid && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[var(--color-muted)] dark:text-[#CBD5E1]">{locText(activeKid.name, language).slice(0, 60)} · {ageLabel || (isEn ? 'Age not recorded' : 'العمر غير مسجل بعد')}</p>
                  <span className="text-[11px] font-bold text-[var(--color-muted)]">{isEn ? 'Saved in this child’s profile' : 'يُسجَّل في ملف الطفل'}</span>
                </div>

                <div
                  data-testid="child-stage-emotional-guidance"
                  className="rounded-2xl border border-sky-500/20 bg-white/80 p-3.5 shadow-sm space-y-2 dark:border-[#29404D] dark:bg-[#0B131A]/70"
                >
                  <span className="inline-block rounded-full bg-sky-500/12 px-2.5 py-0.5 text-[11px] font-black text-sky-800 dark:text-sky-200">
                    {isEn ? childStageGuidance.stageBadgeEn : childStageGuidance.stageBadgeAr}
                  </span>
                  <p className="text-xs font-bold leading-relaxed text-[var(--color-text)] dark:text-[#E2E8F0]">
                    {isEn ? childStageGuidance.coreNeedEn : childStageGuidance.coreNeedAr}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1]">
                    💬 {isEn ? childStageGuidance.communicationTipEn : childStageGuidance.communicationTipAr}
                  </p>
                </div>

                {activeMood && (
                  <div data-testid="child-co-regulation-practice" className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-cyan-50/80 via-white to-sky-50/70 p-3 dark:from-[#132B35] dark:via-[#101D26] dark:to-[#172D3A]">
                    <div className="flex items-start justify-between gap-2"><div><h4 className="text-xs font-black text-[var(--color-text)] dark:text-white">{isEn ? 'How can I help my child right now?' : 'كيف أساعد طفلي الآن؟'}</h4></div><span className="text-xl">🫶</span></div>
                    <div className="mt-3 grid grid-cols-1 min-[420px]:grid-cols-3 gap-1.5">
                      {childRegulationPlan.map((step,index) => <button key={step} type="button" aria-pressed={childSupportStep === index} onClick={() => setChildSupportStep(index)} className={`min-h-[54px] rounded-xl border px-2 py-2 text-start text-[12px] font-extrabold leading-relaxed ${childSupportStep === index ? 'border-cyan-600 bg-cyan-100 text-cyan-950 dark:bg-cyan-900/40 dark:text-cyan-100' : 'border-cyan-200/70 bg-white/80 text-[var(--color-text)] dark:border-cyan-900/60 dark:bg-[#0B131A]/60 dark:text-slate-200'}`}>{index+1}. {isEn ? ['Notice','Connect','Support'][index] : ['لاحظوا','تواصلوا','ساندوا'][index]}</button>)}
                    </div>
                    <p className="mt-2 rounded-xl bg-white/85 p-3 text-[11px] font-bold leading-relaxed text-[var(--color-text)] dark:bg-[#0B131A]/70 dark:text-[#E2E8F0]">{childRegulationPlan[childSupportStep]}</p>
                    <button type="button" disabled={!onAddRoutineTask} aria-disabled={addedRoutineKeys.includes(`calm-connection:${activeKid ? kidKey(activeKid) : 'family'}`)} onClick={() => addRoutineOnce(`calm-connection:${activeKid ? kidKey(activeKid) : 'family'}`, isEn ? '10-minute calm connection and co-regulation with child' : '١٠ دقائق تواصل وتهدئة مشتركة مع الطفل', '05:30 م', activeKid?.id ?? null)} className="mt-2 min-h-11 rounded-xl bg-cyan-800 px-3 py-2 text-[12px] font-extrabold text-white hover:bg-cyan-900">{addedRoutineKeys.includes(`calm-connection:${activeKid ? kidKey(activeKid) : 'family'}`) ? routineAddedLabel : `+ ${isEn ? 'Add a calm connection moment' : 'أضيفوا وقتًا هادئًا مع طفلكم إلى الروتين'}`}</button>
                    <p className="mt-2 text-[12px] leading-relaxed text-[var(--color-muted)]">{isEn ? 'Follow the child’s cues and safety needs. Never force touch, eye contact, breathing exercises or talking.' : 'انتبهوا إلى إشارات طفلكم وراحته، ولا تُجبروه على الحضن أو التواصل البصري أو التنفس بطريقة معينة أو الكلام.'}</p>
                  </div>
                )}
                {activeMood && (
                  <div data-testid="child-emotion-path" className="rounded-2xl border border-sky-500/20 bg-gradient-to-r from-sky-50/90 via-white to-cyan-50/80 p-3 dark:from-[#172D3A] dark:via-[#101D26] dark:to-[#102B36]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-black text-sky-950 dark:text-sky-100">{isEn ? 'From feeling to connection' : 'من الشعور إلى التواصل'}</p>
                      <span className="rounded-full bg-sky-600/10 px-2 py-1 text-[11px] font-black text-sky-800 dark:text-sky-200">{activeMood.emoji} {isEn ? activeMood.labelEn : activeMood.labelAr}</span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 min-[420px]:grid-cols-4 gap-1.5">
                      {(isEn ? ['Notice', 'Name', 'Listen', 'Support'] : ['لاحظوا', 'سمّوا', 'استمعوا', 'ساندوا']).map((label, index) => (
                        <div key={label} className="min-w-0 text-center">
                          <span className="mx-auto grid h-8 w-8 place-items-center rounded-full border border-sky-500/20 bg-white text-xs font-black text-sky-800 shadow-sm dark:bg-[#0B131A] dark:text-sky-200">{index + 1}</span>
                          <p className="mt-1 text-[12px] font-extrabold text-sky-950 dark:text-sky-100">{label}</p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sky-900/10 dark:bg-white/10"><div className="h-full w-full rounded-full bg-gradient-to-r from-sky-400 to-teal-400" /></div>
                  </div>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CHILD_MOODS.map((mood) => (
                    <button key={mood.id} type="button" aria-pressed={selectedMoodByKid[kidKey(activeKid)] === mood.id} onClick={() => {
                        setSelectedMoodByKid((previous) => ({ ...previous, [kidKey(activeKid)]: mood.id }));
                        setMoodSaveError(null);
                      }} className={`min-h-[68px] rounded-2xl border px-2 py-2.5 text-center shadow-[0_3px_12px_-10px_rgba(15,23,42,0.3)] transition-all motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 motion-safe:active:scale-[.98] ${selectedMoodByKid[kidKey(activeKid)] === mood.id ? 'border-sky-600 bg-sky-500/15 text-sky-900 dark:text-sky-100' : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] text-[var(--color-text)]'}`}>
                      <span className="block text-xl">{mood.emoji}</span><span className="text-[11px] font-extrabold">{isEn ? mood.labelEn : mood.labelAr}</span>
                    </button>
                  ))}
                </div>
                {activeMood && (
                  <div className="rounded-2xl border border-sky-500/20 bg-white/80 p-3.5 shadow-sm space-y-2.5 dark:bg-[#0B131A]/70">
                    <p className="text-xs font-bold leading-relaxed text-[var(--color-text)] dark:text-[#E2E8F0]">{isEn ? activeMood.responseEn : activeMood.responseAr}</p>
                    <p className="text-xs leading-relaxed text-sky-900 dark:text-sky-200">
                      🌱 {isEn ? childStageGuidance.moodFollowUpEn : childStageGuidance.moodFollowUpAr}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" aria-disabled={savingMood || savedMood?.id === activeMood.id} aria-busy={savingMood} onClick={() => { if (!savingMood && savedMood?.id !== activeMood.id) void handleSaveMood(); }} className="min-h-[44px] rounded-xl bg-sky-700 px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50">
                        {savingMood ? (isEn ? 'Saving…' : 'جاري الحفظ…') : savedMood?.id === activeMood.id ? (isEn ? '✓ Saved' : '✓ حُفظت') : (isEn ? 'Save to this child’s record' : 'احفظوا في ملف الطفل')}
                      </button>
                      <button
                        type="button"
                        disabled={!onAddRoutineTask} aria-disabled={addedRoutineKeys.includes(`mood-connection:${kidKey(activeKid)}:${activeMood?.id ?? 'stage'}`)}
                        onClick={() =>
                          addRoutineOnce(
                            `mood-connection:${kidKey(activeKid)}:${activeMood?.id ?? 'stage'}`,
                            isEn ? childStageGuidance.suggestedRoutineTaskEn : childStageGuidance.suggestedRoutineTaskAr,
                            '05:30 م',
                            activeKid.id
                          )
                        }
                        className="min-h-[44px] rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-xs font-extrabold text-sky-800 dark:text-sky-200"
                      >
                        {addedRoutineKeys.includes(`mood-connection:${kidKey(activeKid)}:${activeMood?.id ?? 'stage'}`) ? routineAddedLabel : `+ ${isEn ? 'Add connection step to routine' : 'أضيفوا وقتًا هادئًا مع طفلكم إلى الروتين'}`}
                      </button>
                    </div>
                    {savedMood?.id === activeMood.id && (
                      // سطح أهل والرسالة للأهل، وشخصية القسم ظاهرة فوق أصلًا:
                      // تأكيد هادي واحد من غير جرعة شخصية تانية ولا دور طفل.
                      <p role="status" className="rounded-xl bg-sky-500/10 px-3 py-2 text-xs font-bold leading-relaxed text-sky-900 dark:text-sky-100">
                        {isEn ? 'Saved to the child record. Listening is already a big step.' : 'حُفظ الشعور في ملف طفلكم، والاستماع إليه خطوة كبيرة.'}
                      </p>
                    )}
                    {moodSaveError && moodSaveError.kidKey === kidKey(activeKid) && <p role="alert" className="text-[11px] font-bold leading-relaxed text-rose-700 dark:text-rose-300">{moodSaveError.kind === 'connection'
                        ? (isEn ? 'A connection issue prevented saving. Your check-in is still available here; please try again.' : 'حدثت مشكلة في الاتصال ولم نتمكن من حفظ المتابعة. لم تُحفظ الحالة، حاولوا مرة أخرى.')
                        : (isEn ? 'This check-in was not saved. Please make sure the child profile is saved to the family account, then try again.' : 'لم تُحفظ المتابعة. تأكدوا أن ملف الطفل محفوظ في حساب الأسرة، ثم حاولوا مرة أخرى.')}</p>}
                  </div>
                )}
              </>
            )}
          </>
        ) : (
          <p className="rounded-xl bg-white/70 dark:bg-[#0B131A]/60 p-3 text-xs font-bold text-[var(--color-muted)]">{isEn ? 'Add a child profile to start an individual emotional check-in.' : 'أضيفوا ملف طفل لبدء تسجيل مشاعره على حدة.'}</p>
        )}
        <p className="text-[12px] leading-relaxed text-[var(--color-muted)] dark:text-[#94A3B8]">{isEn ? 'A feelings log is not a diagnosis. If distress lasts, feels severe, or affects safety and daily life, seek help from a qualified professional.' : 'تسجيل المشاعر ليس تشخيصًا. إذا استمر ضيق طفلكم أو أثر في حياته اليومية أو أمانه، اطلبوا مساعدة مختص مؤهل.'}</p>
      </section>

      {/* =====================================================================
          3. POSITIVE PARENTING GUIDANCE & PRACTICAL DAILY ADVICE
          ===================================================================== */}
      <section
        className="rounded-[22px] border border-teal-300/35 bg-gradient-to-br from-teal-50/75 via-white to-emerald-50/40 p-4 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.32)] space-y-4 dark:border-teal-900/40 dark:from-[#122A2B] dark:via-[#101D26] dark:to-[#142430]"
        data-testid="positive-parenting-daily-guidance"
      >
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-teal-500/12 text-2xl">🌱</span>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-[var(--color-text)] dark:text-white">
              {isEn ? 'Everyday parenting help' : 'أفكار تساعدكم في مواقف التربية اليومية'}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1]">
              {isEn
                ? 'Simple ways to understand your child and respond calmly, by age and the things they enjoy.'
                : 'أربع طرق بسيطة تساعدكم على فهم طفلكم والتعامل معه بهدوء، بحسب عمره واهتماماته.'}
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-[var(--color-muted)] dark:text-[#94A3B8]">
              {isEn
                ? 'General ideas informed by positive-parenting and child-development principles. They are not medical or psychological advice, do not replace a professional who knows your child, and imply no endorsement by any organisation.'
                : 'أفكار عامة مستوحاة من مبادئ التربية الإيجابية ونمو الطفل واللعب والروتين. ليست نصيحة طبية أو نفسية، ولا بديلًا عن مختص يعرف طفلكم، ولا تعني اعتمادًا أو تأييدًا من أي جهة.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {positiveAdviceList.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`positive-parenting-focus-${item.id}`}
              aria-pressed={selectedPositiveFocus === item.id}
              onClick={() => setSelectedPositiveFocus(item.id)}
              className={`min-h-[60px] rounded-2xl border px-3 py-2 text-start text-xs font-extrabold shadow-xs transition-all motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 cursor-pointer ${
                selectedPositiveFocus === item.id
                  ? 'border-teal-600 bg-teal-500/15 text-teal-900 dark:text-teal-100'
                  : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] text-[var(--color-text)]'
              }`}
            >
              <span className="block text-base">{item.emoji}</span>
              <span>{isEn ? item.labelEn : item.labelAr}</span>
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-teal-500/20 bg-white/85 p-3.5 shadow-sm space-y-3 dark:border-[#29404D] dark:bg-[#0B131A]/70">
          <h4 className="text-sm font-black text-[var(--color-text)] dark:text-white">
            {isEn ? activePositiveAdvice.headlineEn : activePositiveAdvice.headlineAr}
          </h4>
          <p className="text-xs leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1]">
            {isEn ? activePositiveAdvice.adviceEn : activePositiveAdvice.adviceAr}
          </p>
          <div className="rounded-xl bg-teal-500/10 p-3">
            <p className="text-[12px] font-black text-teal-800 dark:text-teal-200">
              {isEn ? 'Suggested phrase' : 'عبارة يمكن قولها'}
            </p>
            <p className="mt-1 text-xs font-bold leading-relaxed text-[var(--color-text)] dark:text-[#F8FAFC]">
              {isEn ? activePositiveAdvice.sayThisEn : activePositiveAdvice.sayThisAr}
            </p>
          </div>
          <button
            type="button"
            disabled={!onAddRoutineTask} aria-disabled={addedRoutineKeys.includes(`positive:${activePositiveAdvice.id}:${activeKid ? kidKey(activeKid) : 'family'}`)}
            onClick={() =>
              addRoutineOnce(
                `positive:${activePositiveAdvice.id}:${activeKid ? kidKey(activeKid) : 'family'}`,
                isEn ? activePositiveAdvice.routineTaskEn : activePositiveAdvice.routineTaskAr,
                activePositiveAdvice.routineTime,
                activeKid?.id ?? null
              )
            }
            className="min-h-[44px] rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-teal-800 transition-colors cursor-pointer"
          >
            {addedRoutineKeys.includes(`positive:${activePositiveAdvice.id}:${activeKid ? kidKey(activeKid) : 'family'}`) ? routineAddedLabel : `+ ${isEn ? 'Add practice to daily routine' : 'أضيفوا هذه الخطوة إلى روتين اليوم'}`}
          </button>
        </div>
      </section>

      {/* =====================================================================
          4. HANDLING COMMON PARENTING SITUATIONS (WITH STAGE & INTEREST ADAPTATION)
          ===================================================================== */}
      <section
        className="rounded-[22px] border border-amber-300/35 bg-gradient-to-br from-amber-50/75 via-white to-orange-50/35 p-4 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.32)] space-y-4 dark:border-amber-900/40 dark:from-[#29251D] dark:via-[#1D1B18] dark:to-[#101D26]"
        data-testid="parenting-situation-guide"
      >
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-500/12 text-2xl">🧭</span>
          <div>
            <h3 className="text-sm font-black text-[var(--color-text)] dark:text-white">{isEn ? 'What is happening today?' : 'ما الموقف الذي تواجهونه اليوم؟'}</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1]">{isEn ? 'Choose a situation for practical, non-judgmental steps.' : 'اختاروا الموقف وخذوا خطوات عملية هادئة، من غير لوم أو أحكام.'}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {PARENTING_SCENARIOS.map((item) => (
            <button key={item.id} type="button" aria-pressed={selectedScenario === item.id} onClick={() => setSelectedScenario(item.id)} className={`min-h-[68px] rounded-2xl border px-3 py-2.5 text-start text-xs font-extrabold shadow-[0_3px_12px_-10px_rgba(15,23,42,0.3)] transition-all motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 motion-safe:active:scale-[.98] ${selectedScenario === item.id ? 'border-amber-600 bg-amber-500/15 text-amber-900 dark:text-amber-100' : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] text-[var(--color-text)]'}`}>
              <span className="block text-lg">{item.emoji}</span>{isEn ? item.titleEn : item.titleAr}
            </button>
          ))}
        </div>
        <div className="rounded-2xl border border-amber-500/20 bg-white/80 p-3.5 shadow-sm space-y-3.5 dark:bg-[#0B131A]/70">
          <h4 className="text-sm font-black text-[var(--color-text)] dark:text-white">{isEn ? scenario.titleEn : scenario.titleAr}</h4>
          <div className="rounded-xl border border-amber-500/20 bg-amber-50/70 dark:bg-[#142430] p-3 space-y-1.5">
            <p className="text-[11px] font-black text-amber-900 dark:text-amber-200">
              {isEn ? scenarioPersonalization.stageNoteEn : scenarioPersonalization.stageNoteAr}
            </p>
            <p className="text-xs font-bold leading-relaxed text-[var(--color-text)] dark:text-[#E2E8F0]">
              {isEn ? scenarioPersonalization.personalizedPhraseEn : scenarioPersonalization.personalizedPhraseAr}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-black text-amber-800 dark:text-amber-200">{isEn ? 'A practical path, one step at a time' : 'مسار عملي، خطوة بعد خطوة'}</p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(isEn ? scenario.stepsEn : scenario.stepsAr).map((step, index) => (
                <div key={step} className="relative rounded-xl border border-amber-500/15 bg-gradient-to-br from-white to-amber-50/70 p-3 dark:from-[#142430] dark:to-[#29251D]">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-amber-600 text-[11px] font-black text-white shadow-sm">{index + 1}</span>
                  <p className="mt-2 text-[11px] font-bold leading-relaxed text-[var(--color-text)] dark:text-[#E2E8F0]">{step}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-lg bg-amber-500/10 p-3">
            <p className="text-[12px] font-black text-amber-800 dark:text-amber-200">{isEn ? 'A phrase you can use' : 'عبارة يمكن قولها'}</p>
            <p className="mt-1 text-xs font-bold leading-relaxed text-[var(--color-text)] dark:text-[#F8FAFC]">{isEn ? scenario.phraseEn : scenario.phraseAr}</p>
          </div>
          <div>
            <p className="text-[12px] font-black text-rose-700 dark:text-rose-300">{isEn ? 'Try to avoid' : 'ما يُفضَّل تجنبه'}</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1]">{isEn ? scenario.avoidEn : scenario.avoidAr}</p>
          </div>
          <div>
            <p className="text-[12px] font-black text-teal-800 dark:text-teal-200">{isEn ? 'When to seek extra support' : 'متى نطلب دعمًا متخصصًا؟'}</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1]">{isEn ? scenario.seekEn : scenario.seekAr}</p>
          </div>
          <button
            type="button"
            disabled={!onAddRoutineTask} aria-disabled={addedRoutineKeys.includes(`scenario:${selectedScenario}:${activeKid ? kidKey(activeKid) : 'family'}`)}
            onClick={() =>
              addRoutineOnce(
                `scenario:${selectedScenario}:${activeKid ? kidKey(activeKid) : 'family'}`,
                isEn ? scenarioPersonalization.preventiveTaskEn : scenarioPersonalization.preventiveTaskAr,
                scenarioPersonalization.preventiveTime,
                activeKid?.id ?? null
              )
            }
            className="min-h-[44px] rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-amber-800 transition-colors cursor-pointer"
          >
            {addedRoutineKeys.includes(`scenario:${selectedScenario}:${activeKid ? kidKey(activeKid) : 'family'}`) ? routineAddedLabel : `+ ${isEn ? 'Add preventive step to routine' : 'أضيفوا خطوة وقائية إلى الروتين'}`}
          </button>
        </div>
      </section>

      {/* =====================================================================
          5. FAMILY COMMUNICATION & BONDING RITUALS
          ===================================================================== */}
      <section
        className="rounded-[22px] border border-sky-300/35 bg-gradient-to-br from-sky-50/75 via-white to-sky-50/40 p-4 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.32)] space-y-4 dark:border-sky-900/40 dark:from-[#122A33] dark:via-[#101D26] dark:to-[#142430]"
        data-testid="family-bonding-communication-hub"
      >
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sky-500/12 text-2xl">🤝</span>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-[var(--color-text)] dark:text-white">
              {isEn ? 'Family Time Together' : 'وقت جميل يجمع الأسرة'}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1]">
              {isEn
                ? 'Simple daily habits for warm conversation, child-led connection, and mutual appreciation.'
                : 'عادات يومية بسيطة للحوار الدافئ، والوقت المشترك، والتقدير المتبادل بين أفراد الأسرة.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {familyBondingRituals.map((ritual) => (
            <button
              key={ritual.id}
              type="button"
              data-testid={`family-bonding-mode-${ritual.id}`}
              aria-pressed={selectedBondingMode === ritual.id}
              onClick={() => setSelectedBondingMode(ritual.id)}
              className={`min-h-[54px] rounded-2xl border px-3 py-2 text-start text-xs font-extrabold shadow-xs transition-all motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 cursor-pointer ${
                selectedBondingMode === ritual.id
                  ? 'border-sky-700 bg-sky-500/15 text-sky-900 dark:text-sky-100'
                  : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] text-[var(--color-text)]'
              }`}
            >
              <span className="me-1.5">{ritual.emoji}</span>
              <span>{isEn ? ritual.labelEn : ritual.labelAr}</span>
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-sky-500/20 bg-white/85 p-3.5 shadow-sm space-y-3 dark:border-[#29404D] dark:bg-[#0B131A]/70">
          <h4 className="text-sm font-black text-[var(--color-text)] dark:text-white">
            {isEn ? activeBondingRitual.titleEn : activeBondingRitual.titleAr}
          </h4>
          <p className="text-xs leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1]">
            {isEn ? activeBondingRitual.descriptionEn : activeBondingRitual.descriptionAr}
          </p>
          <div className="rounded-xl bg-sky-500/10 p-3">
            <p className="text-[12px] font-black text-sky-800 dark:text-sky-200">
              {isEn ? 'Start with these words' : 'ابدأوا الحوار بهذه العبارة'}
            </p>
            <p className="mt-1 text-xs font-bold leading-relaxed text-[var(--color-text)] dark:text-[#F8FAFC]">
              {isEn ? activeBondingRitual.promptEn : activeBondingRitual.promptAr}
            </p>
          </div>
          <button
            type="button"
            disabled={!onAddRoutineTask} aria-disabled={addedRoutineKeys.includes(`bonding:${activeBondingRitual.id}:${activeKid ? kidKey(activeKid) : 'family'}`)}
            onClick={() =>
              addRoutineOnce(
                `bonding:${activeBondingRitual.id}:${activeKid ? kidKey(activeKid) : 'family'}`,
                isEn ? activeBondingRitual.routineTaskEn : activeBondingRitual.routineTaskAr,
                activeBondingRitual.routineTime,
                activeKid?.id ?? null
              )
            }
            className="min-h-[44px] rounded-xl bg-sky-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-sky-800 transition-colors cursor-pointer"
          >
            {addedRoutineKeys.includes(`bonding:${activeBondingRitual.id}:${activeKid ? kidKey(activeKid) : 'family'}`) ? routineAddedLabel : `+ ${isEn ? 'Add family time to routine' : 'أضيفوا وقت الأسرة إلى الروتين'}`}
          </button>
        </div>
      </section>
    </div>
  );
};
