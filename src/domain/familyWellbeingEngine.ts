import {
  AgeStage,
  calculateChildAge,
  ChildProfile,
  LanguageCode,
  locText,
  sanitizeUserText,
} from './familySpaceCore';
import { extractProfileSignals, RecommendationProfile } from './contentRecommendationEngine';

export type ChildMoodId = 'happy' | 'calm' | 'sad' | 'angry' | 'worried' | 'tired' | 'overwhelmed';
export type HouseholdEnergy = 'steady' | 'tired' | 'overloaded';
export type HouseholdCoordination = 'shared' | 'uneven' | 'not_discussed';
export type ParentSupportRole = 'mother' | 'father';
export type PositiveParentingFocusId = 'confidence' | 'boundaries' | 'independence' | 'transitions';
export type FamilyBondingModeId = 'dialogue' | 'connection_ritual' | 'appreciation';
export type ParentingScenarioId =
  | 'big-feelings'
  | 'screen-change'
  | 'school-worry'
  | 'siblings'
  | 'bedtime'
  | 'learning-frustration';

export interface ParentSupportCardSpec {
  id: string;
  role: ParentSupportRole;
  badgeAr: string;
  badgeEn: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  practicalStepAr: string;
  practicalStepEn: string;
  routineTaskAr: string;
  routineTaskEn: string;
  routineTime: string;
}

export interface StageEmotionalGuidance {
  stageCode: AgeStage | 'unknown';
  stageBadgeAr: string;
  stageBadgeEn: string;
  coreNeedAr: string;
  coreNeedEn: string;
  communicationTipAr: string;
  communicationTipEn: string;
  moodFollowUpAr: string;
  moodFollowUpEn: string;
  suggestedRoutineTaskAr: string;
  suggestedRoutineTaskEn: string;
}

export interface PositiveParentingAdvice {
  id: PositiveParentingFocusId;
  emoji: string;
  labelAr: string;
  labelEn: string;
  headlineAr: string;
  headlineEn: string;
  adviceAr: string;
  adviceEn: string;
  sayThisAr: string;
  sayThisEn: string;
  routineTaskAr: string;
  routineTaskEn: string;
  routineTime: string;
}

export interface ScenarioPersonalizedAddOn {
  stageNoteAr: string;
  stageNoteEn: string;
  personalizedPhraseAr: string;
  personalizedPhraseEn: string;
  preventiveTaskAr: string;
  preventiveTaskEn: string;
  preventiveTime: string;
}

export interface FamilyBondingRitual {
  id: FamilyBondingModeId;
  emoji: string;
  labelAr: string;
  labelEn: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  promptAr: string;
  promptEn: string;
  routineTaskAr: string;
  routineTaskEn: string;
  routineTime: string;
}

function getCleanChildInterests(
  child: ChildProfile | null | undefined,
  recentRecords?: RecommendationProfile['recentRecords']
): { ar: string[]; en: string[] } {
  if (!child) return { ar: [], en: [] };
  const signals = extractProfileSignals({ child, language: 'ar', recentRecords });
  const raw = Array.from(
    new Set(
      [...signals.interests, ...signals.hobbies, ...signals.sports]
        .map((item) => sanitizeUserText(item, 60))
        .filter(Boolean)
    )
  ).slice(0, 4);

  return {
    ar: raw.map((item) => locText(item, 'ar')),
    en: raw.map((item) => locText(item, 'en')),
  };
}

/**
 * Generates 3 non-repetitive emotional support cards for Mothers and 3 for Fathers,
 * personalized with the parent's real name and family child context.
 */
export function buildParentEmotionalSupportCards(params: {
  role: ParentSupportRole;
  motherName?: string;
  fatherName?: string;
  kidsCount: number;
  selectedChildNameAr?: string;
  selectedChildNameEn?: string;
}): ParentSupportCardSpec[] {
  const cleanMotherAr = sanitizeUserText(params.motherName || '', 40);
  const cleanFatherAr = sanitizeUserText(params.fatherName || '', 40);
  const momLabelAr = cleanMotherAr ? `يا ${cleanMotherAr}` : 'يا أمّنا الغالية';
  const momLabelEn = cleanMotherAr ? locText(cleanMotherAr, 'en') : 'Mom';
  const dadLabelAr = cleanFatherAr ? `يا ${cleanFatherAr}` : 'يا أبونا الغالي';
  const dadLabelEn = cleanFatherAr ? locText(cleanFatherAr, 'en') : 'Dad';

  const childContextAr =
    params.selectedChildNameAr && params.kidsCount > 0
      ? params.kidsCount > 1
        ? `مع ${params.selectedChildNameAr} وإخوته`
        : `مع ${params.selectedChildNameAr}`
      : 'مع أسرتك';
  const childContextEn =
    params.selectedChildNameEn && params.kidsCount > 0
      ? params.kidsCount > 1
        ? `with ${params.selectedChildNameEn} and siblings`
        : `with ${params.selectedChildNameEn}`
      : 'with your family';

  if (params.role === 'mother') {
    return [
      {
        id: 'mom-release-perfection',
        role: 'mother',
        badgeAr: '🌸 رفقاً بنفسكِ',
        badgeEn: '🌸 Gentle with yourself',
        titleAr: `${momLabelAr}، الحضور أهم من الكمال`,
        titleEn: `${momLabelEn}, being present matters more than being perfect`,
        bodyAr: `خلال تفاصيل اليوم ${childContextAr}، من الطبيعي أن تبقى بعض المهام مؤجلة. لا يحتاج البيت الدافئ إلى أم مثالية، بل إلى حضور هادئ بقدر ما تستطيعين.`,
        bodyEn: `Through the daily rhythm ${childContextEn}, it is normal to leave some tasks unfinished. A warm home needs a rested, present mother—not perfection.`,
        practicalStepAr: 'اختاري مهمة واحدة غير ضرورية اليوم، وأجّليها من دون لوم نفسك.',
        practicalStepEn: 'Pick one non-essential task today and drop it from your list without guilt.',
        routineTaskAr: '١٥ دقيقة قهوة أو استراحة هادئة للأم من دون مهام',
        routineTaskEn: '15-minute quiet tea/coffee break for Mom with no chores',
        routineTime: '04:00 م',
      },
      {
        id: 'mom-recharge-boundaries',
        role: 'mother',
        badgeAr: '🌿 تجديد الطاقة',
        badgeEn: '🌿 Energy reset',
        titleAr: `طاقتكِ تستحق الأولوية أيضا ${momLabelAr}`,
        titleEn: `Your emotional energy comes first, ${momLabelEn}`,
        bodyAr: `عندما يشتد التعب، قد تصبح المواقف الصغيرة أصعب ${childContextAr}. وقد تساعد استراحة قصيرة في منتصف اليوم على استعادة بعض الهدوء.`,
        bodyEn: `When your battery runs low, every small moment ${childContextEn} feels heavier. A short midday pause may help you regain some calm.`,
        practicalStepAr: 'اطلبي بوضوح من شريكك أو أحد أفراد الأسرة تولّي الأمور ٢٠ دقيقة كاملة لترتاحي بهدوء.',
        practicalStepEn: 'Ask your partner or a trusted family member to take over for 20 uninterrupted minutes.',
        routineTaskAr: '٢٠ دقيقة وقت خاص للأم لتجديد النشاط',
        routineTaskEn: '20-minute personal recharge window for Mom',
        routineTime: '06:30 م',
      },
      {
        id: 'mom-acknowledge-wins',
        role: 'mother',
        badgeAr: '💛 تقدير المجهود',
        badgeEn: '💛 Unseen effort',
        titleAr: `كل خطوة صغيرة تقومين بها لها قيمة ${childContextAr}`,
        titleEn: `Every small care moment counts ${childContextEn}`,
        bodyAr: `تفاصيل الرعاية اليومية، مثل إعداد الطعام والاحتواء والصبر على الأسئلة المتكررة، لحظات مهمة في يوم طفلك، وتستحق أن تقدّريها.`,
        bodyEn: `The quiet details—meals, comfort, and patience with repeated questions—are meaningful moments in your child’s day and deserve appreciation.`,
        practicalStepAr: 'قبل النوم، تذكّري موقفا واحدا احتويتِ فيه طفلك اليوم، وقولي لنفسك: بذلت ما استطعت.',
        practicalStepEn: 'Before bed, recall just one moment you comforted your child today and give yourself credit.',
        routineTaskAr: 'لحظة امتنان وهدوء مسائية للأم قبل النوم',
        routineTaskEn: 'Calm evening reflection moment for Mom before sleep',
        routineTime: '09:30 م',
      },
    ];
  }

  return [
    {
      id: 'dad-presence-over-time',
      role: 'father',
      badgeAr: '🛡️ حضور مطمئن',
      badgeEn: '🛡️ Grounded presence',
      titleAr: `${dadLabelAr}، ربع ساعة من الحضور المركّز قد تصنع فرقا جميلا`,
      titleEn: `${dadLabelEn}, 15 focused minutes can be meaningful`,
      bodyAr: `حتى بعد يوم عمل طويل، لا يلزم وقت طويل دائما؛ نظرة وابتسامة وإصغاء حقيقي ${childContextAr} من دون هاتف قد يكون وقتا قيّما معهم.`,
      bodyEn: `Even after a long workday, a long stretch is not always needed—eye contact, a warm smile, and 15 phone-free minutes ${childContextEn} can be valuable time together.`,
      practicalStepAr: 'عند عودتك أو انتهاء عملك، خذ ٥ دقائق للانتقال بهدوء قبل بدء وقتك مع الأسرة.',
      practicalStepEn: 'Take 5 minutes to decompress after work so you can greet the family calmly.',
      routineTaskAr: '١٥ دقيقة حضور ولعب هادئ مع الأب من دون شاشات',
      routineTaskEn: '15 minutes of screen-free connection and play with Dad',
      routineTime: '07:00 م',
    },
    {
      id: 'dad-shared-partnership',
      role: 'father',
      badgeAr: '🤝 شراكة البيت',
      badgeEn: '🤝 Shared teamwork',
      titleAr: `مبادرتك قد تخفف عن البيت ${dadLabelAr}`,
      titleEn: `Your initiative lightens the whole home, ${dadLabelEn}`,
      bodyAr: `عندما تتولى مهمة ثابتة ${childContextAr} (مثل روتين ما قبل النوم أو إعداد العشاء أو الذهاب إلى التمرين) من دون انتظار طلب، فقد يخفف ذلك بعض العبء عن الأم ويدعم التعاون في البيت.`,
      bodyEn: `Owning a predictable part of the routine ${childContextEn}—like bedtime stories or bath time—may ease some of the load and support teamwork at home.`,
      practicalStepAr: 'اختر مهمة مسائية واحدة اليوم وتولّها كاملة لتمنح الطرف الآخر مساحة للراحة.',
      practicalStepEn: 'Take full ownership of one evening routine step today so your partner can rest.',
      routineTaskAr: 'تولّي الأب روتين المساء أو قصة ما قبل النوم مع الأطفال',
      routineTaskEn: 'Dad leads the evening wind-down or bedtime story',
      routineTime: '08:15 م',
    },
    {
      id: 'dad-calm-anchor',
      role: 'father',
      badgeAr: '⚓ هدوء وقت التوتر',
      badgeEn: '⚓ Calm anchor',
      titleAr: `هدوء صوتك قد يطمئن من حولك ${childContextAr}`,
      titleEn: `Your calm voice may help everyone feel calmer ${childContextEn}`,
      bodyAr: `في أوقات التوتر أو بكاء الأطفال، قد تساعد نبرة صوتك الهادئة على تهدئة الأجواء وتخفيف التصعيد.`,
      bodyEn: `When the house feels loud or tense, a steady, low voice may help ease tension for everyone.`,
      practicalStepAr: 'إذا شعرت بضغط، توقّف لحظة واخفض نبرة صوتك قليلا قبل التوجيه أو الرد.',
      practicalStepEn: 'When tension rises, pause briefly and lower your voice before responding.',
      routineTaskAr: '١٠ دقائق مراجعة هادئة لاحتياجات البيت بين الأب والأم',
      routineTaskEn: '10-minute calm evening check-in between Dad and Mom',
      routineTime: '09:00 م',
    },
  ];
}

/**
 * Generates age- and stage-aware emotional wellbeing guidance for the selected child,
 * incorporating their real name, saved interests, and current selected mood.
 */
export function buildChildStageEmotionalGuidance(params: {
  child: ChildProfile | null | undefined;
  selectedMoodId?: ChildMoodId | null;
  recentRecords?: RecommendationProfile['recentRecords'];
}): StageEmotionalGuidance {
  const { child, selectedMoodId, recentRecords } = params;
  if (!child) {
    return {
      stageCode: 'unknown',
      stageBadgeAr: '👶 أضف ملف الطفل',
      stageBadgeEn: '👶 Add child profile',
      coreNeedAr: 'أضيفوا ملف الطفل وتاريخ ميلاده لتظهر اقتراحات عامة تناسب مرحلته العمرية.',
      coreNeedEn: 'Add a child profile and birth date to see general suggestions for their age stage.',
      communicationTipAr: 'قد يساعد التواصل الهادئ وتسمية المشاعر من دون أحكام على فتح حوار مطمئن في مختلف الأعمار.',
      communicationTipEn: 'Calm connection and naming feelings without judgment may help open a reassuring conversation at different ages.',
      moodFollowUpAr: 'اختاروا الطفل وسجّلوا حالته الشعورية لمتابعة ما قد يحتاجه اليوم.',
      moodFollowUpEn: 'Select a child and log their current mood to follow what they may need today.',
      suggestedRoutineTaskAr: '١٠ دقائق تواصل واستماع هادئ مع طفلك',
      suggestedRoutineTaskEn: '10 minutes of calm listening and connection with your child',
    };
  }

  const nameAr = sanitizeUserText(locText(child.name, 'ar'), 50) || 'طفلك';
  const nameEn = sanitizeUserText(locText(child.name, 'en'), 50) || 'your child';
  const hasBirth = Boolean(child.birth && !Number.isNaN(new Date(`${child.birth}T00:00:00`).getTime()));
  const ageInfoAr = hasBirth ? calculateChildAge(child.birth, 'ar') : null;
  const ageInfoEn = hasBirth ? calculateChildAge(child.birth, 'en') : null;
  const stageCode: AgeStage | 'unknown' = ageInfoAr ? ageInfoAr.stageCode : 'unknown';

  const interests = getCleanChildInterests(child, recentRecords);
  const topInterestAr = interests.ar[0] || null;
  const topInterestEn = interests.en[0] || null;

  const isDistressedMood =
    selectedMoodId === 'sad' ||
    selectedMoodId === 'angry' ||
    selectedMoodId === 'worried' ||
    selectedMoodId === 'overwhelmed' ||
    selectedMoodId === 'tired';

  if (stageCode === '0-2') {
    return {
      stageCode: '0-2',
      stageBadgeAr: `👶 مرحلة الرضع والخطوات الأولى (${ageInfoAr?.label || '٠–٢ سنة'})`,
      stageBadgeEn: `👶 Infant & Toddler Stage (${ageInfoEn?.label || '0–2 yrs'})`,
      coreNeedAr: `في هذه المرحلة، قد يعبّر ${nameAr} عن مشاعره بالبكاء أو الحركة أو تعبيرات الوجه، وقد تساعده الاستجابة الحنونة والروتين المتوقع على الشعور بمزيد من الطمأنينة.`,
      coreNeedEn: `At this stage, ${nameEn} communicates through cries, movement, and facial expressions, and warm responsiveness with predictable routines may help them feel more settled.`,
      communicationTipAr: topInterestAr
        ? `استخدموا نبرة صوت دافئة ولمسة مطمئنة، وعندما يكون ${nameAr} هادئاً شاركوه تفاعلاً بسيطاً في «${topInterestAr}» من دون إفراط في المثيرات.`
        : `استخدموا نبرة صوت هادئة وتواصل بصري قريب، وسمّوا الشعور بكلمات بسيطة مثل: «أنا بجانبك، وأنت بأمان».`,
      communicationTipEn: topInterestEn
        ? `Use a soothing voice and gentle touch; when ${nameEn} is settled, share a brief moment with ${topInterestEn} without too much stimulation.`
        : `Use a gentle voice and close eye contact, naming feelings with simple words like “I’m right here, you’re safe.”`,
      moodFollowUpAr: isDistressedMood
        ? `عند ضيق أو إرهاق ${nameAr}، تحقّقوا أولا من أمور أساسية مثل الجوع أو الحفاض أو الحاجة إلى النوم، ولاحظوا الإضاءة والصوت، قبل بدء أي نشاط.`
        : topInterestAr
        ? `وقت اعتدال مزاج ${nameAr} فرصة جميلة لـ ٥ دقائق تفاعل دافئ مع «${topInterestAr}» وملاحظة استجابته.`
        : `وقت اعتدال مزاج ${nameAr} فرصة جميلة لـ ٥ دقائق تفاعل بصري وابتسامة متبادلة.`,
      moodFollowUpEn: isDistressedMood
        ? `When ${nameEn} seems tired or distressed, check basic needs first (feeding, diaper, or sleep readiness) and notice light and noise before starting an activity.`
        : topInterestEn
        ? `While ${nameEn} is settled, enjoy 5 unhurried minutes with ${topInterestEn} and follow their cues.`
        : `While ${nameEn} is settled, enjoy 5 unhurried minutes of face-to-face connection and warm smiles.`,
      suggestedRoutineTaskAr: topInterestAr
        ? `وقت تواصل حنون وهادئ مع ${nameAr} وتجربة ${topInterestAr}`
        : `١٠ دقائق تواصل وهدوء دافئ مع ${nameAr}`,
      suggestedRoutineTaskEn: topInterestEn
        ? `Gentle connection time with ${nameEn} and ${topInterestEn}`
        : `10 minutes of warm, calm connection with ${nameEn}`,
    };
  }

  if (stageCode === '2-5') {
    return {
      stageCode: '2-5',
      stageBadgeAr: `🎨 مرحلة الحضانة والخيال (${ageInfoAr?.label || '٢–٥ سنوات'})`,
      stageBadgeEn: `🎨 Preschool & Imagination Stage (${ageInfoEn?.label || '2–5 yrs'})`,
      coreNeedAr: `قد تكون مشاعر ${nameAr} في هذا العمر قوية وسريعة التغير؛ وقد تساعده مساعدتكم له في تسمية مشاعره، مع تقديم اختيارين بسيطين، على الشعور بمزيد من الاستقلالية.`,
      coreNeedEn: `${nameEn}’s feelings at this age are big and shift quickly; help naming emotions and two simple choices may support a sense of independence.`,
      communicationTipAr: topInterestAr
        ? `استخدموا اللعب والخيال في الحوار مع ${nameAr}؛ يمكنكم ربط الحديث عن المشاعر بحكاية صغيرة أو نشاط يحبه مثل «${topInterestAr}».`
        : `اقتربوا إلى مستوى نظر ${nameAr}، واستمعوا إليه، واستخدموا جملا قصيرة وواضحة بدلا من الشرح الطويل.`,
      communicationTipEn: topInterestEn
        ? `Use play and stories when talking with ${nameEn}; connect feelings to a short story or favorite activity like ${topInterestEn}.`
        : `Get down to ${nameEn}’s eye level and use short, clear sentences instead of long explanations.`,
      moodFollowUpAr: isDistressedMood
        ? topInterestAr
          ? `بعد أن يهدأ ${nameAr} قليلا، كأن يشرب الماء أو يتلقى حضنا مطمئنا، اعرضوا عليه نشاطا هادئا يحبه مثل «${topInterestAr}» من دون إجباره على الكلام فورا.`
          : `بعد أن يهدأ ${nameAr} قليلا بحضن مطمئن أو وقت قصير من الهدوء، اعرضوا عليه اختيارين هادئين.`
        : topInterestAr
        ? `اغتنموا هدوء ${nameAr} الحالي في ١٠ دقائق مشتركة من «${topInterestAr}» مع تشجيع محاولته وخياله.`
        : `اغتنموا هدوء ${nameAr} الحالي في ١٠ دقائق لعب حر يقوده بنفسه.`,
      moodFollowUpEn: isDistressedMood
        ? topInterestEn
          ? `Once ${nameEn} settles with a hug or sip of water, offer a calm favorite like ${topInterestEn} without forcing an immediate talk.`
          : `Once ${nameEn} settles a little with a hug or a quiet moment, offer two calm choices.`
        : topInterestEn
        ? `Use ${nameEn}’s settled mood for 10 shared minutes of ${topInterestEn}, encouraging their imagination.`
        : `Use ${nameEn}’s settled mood for 10 minutes of child-led free play.`,
      suggestedRoutineTaskAr: topInterestAr
        ? `١٠ دقائق لعب وتعبير عن المشاعر مع ${nameAr} من خلال ${topInterestAr}`
        : `١٠ دقائق تسمية المشاعر ولعب تخيلي مع ${nameAr}`,
      suggestedRoutineTaskEn: topInterestEn
        ? `10 minutes of expressive play with ${nameEn} through ${topInterestEn}`
        : `10 minutes of feeling cards and imaginative play with ${nameEn}`,
    };
  }

  if (stageCode === '5-8') {
    return {
      stageCode: '5-8',
      stageBadgeAr: `🚀 مرحلة المدرسة والاستقلالية (${ageInfoAr?.label || '٥–٨ سنوات'})`,
      stageBadgeEn: `🚀 School & Independence Stage (${ageInfoEn?.label || '5–8 yrs'})`,
      coreNeedAr: `في عمر المدرسة، قد يهتم ${nameAr} برأي الكبار والأصدقاء، وقد يشعر بالإحباط عند مقارنته بغيره؛ وقد يساعده الاستماع باحترام والتركيز على جهده لا على النتيجة فقط.`,
      coreNeedEn: `At school age, ${nameEn} may care about fairness and friends and may feel frustrated by comparisons; respectful listening and praise for effort may help.`,
      communicationTipAr: topInterestAr
        ? `ابدأوا الحديث مع ${nameAr} بسؤال مفتوح وهو يمارس نشاطاً مريحاً أو بعد وقت «${topInterestAr}» بدلاً من الاستجواب المباشر فور العودة.`
        : `ابدأوا الحديث مع ${nameAr} بالاستماع إلى وجهة نظره حتى النهاية قبل تقديم النصيحة أو التصحيح.`,
      communicationTipEn: topInterestEn
        ? `Open conversations naturally while ${nameEn} is relaxed or after enjoying ${topInterestEn}, rather than quizzing them right away.`
        : `Hear ${nameEn}’s full perspective before offering advice or correction.`,
      moodFollowUpAr: isDistressedMood
        ? topInterestAr
          ? `امنحوا ${nameAr} بضع دقائق ليهدأ، ثم اسألوه إن كان يرغب في الحديث الآن أو يفضّل قضاء وقت قصير في «${topInterestAr}» أولا.`
          : `امنحوا ${nameAr} مساحة قصيرة ليهدأ مع طمأنته أنكم بجانبه، ثم قد تفكّرون معا في حل عملي خطوة بخطوة.`
        : topInterestAr
        ? `شاركوا ${nameAr} حماسه واسألوه عن فكرة جديدة يحب أن يجرّبها اليوم في «${topInterestAr}».`
        : `شاركوا ${nameAr} حماسه واطلبوا منه أن يختار نشاطا عائليا قصيرا لليوم.`,
      moodFollowUpEn: isDistressedMood
        ? topInterestEn
          ? `Give ${nameEn} a few minutes to decompress, then ask whether they want to talk now or spend a little time with ${topInterestEn} first.`
          : `Give ${nameEn} a short space to settle while reassuring them you are nearby, then problem-solve together.`
        : topInterestEn
        ? `Share ${nameEn}’s enthusiasm and ask what new idea they would like to try in ${topInterestEn}.`
        : `Share ${nameEn}’s enthusiasm and let them pick a short family activity for today.`,
      suggestedRoutineTaskAr: topInterestAr
        ? `١٥ دقيقة حوار ودي ومشاركة في ${topInterestAr} مع ${nameAr}`
        : `١٥ دقيقة حوار هادئ من دون شاشات مع ${nameAr}`,
      suggestedRoutineTaskEn: topInterestEn
        ? `15 minutes of friendly chat and ${topInterestEn} with ${nameEn}`
        : `15 minutes of screen-free conversation with ${nameEn}`,
    };
  }

  return {
    stageCode: 'unknown',
    stageBadgeAr: `🌱 متابعة مشاعر ${nameAr}`,
    stageBadgeEn: `🌱 ${nameEn}’s Emotional Wellbeing`,
    coreNeedAr: `قد يساعد ${nameAr} أن يشعر بأن مشاعره مسموعة ومقبولة؛ أضيفوا تاريخ الميلاد في ملف الطفل لتظهر اقتراحات عامة أقرب إلى مرحلته العمرية.`,
    coreNeedEn: `Feeling heard and accepted may help ${nameEn}; add their birth date in the child profile for general suggestions closer to their age stage.`,
    communicationTipAr: topInterestAr
      ? `اربطوا لحظات الحوار والتهدئة مع ${nameAr} بالأنشطة التي يحبها مثل «${topInterestAr}».`
      : `استمعوا إلى ${nameAr} بهدوء وسمّوا الشعور بكلمات بسيطة ومطمئنة.`,
    communicationTipEn: topInterestEn
      ? `Connect calm check-ins with ${nameEn} to activities they enjoy, such as ${topInterestEn}.`
      : `Listen calmly to ${nameEn} and name feelings with simple, reassuring words.`,
    moodFollowUpAr: isDistressedMood
      ? `خففوا المطالب الحالية وامنحوا ${nameAr} وقتاً هادئاً ليستعيد راحته.`
      : `اغتنموا هدوء ${nameAr} في نشاط مشترك بسيط تقضونه معا.`,
    moodFollowUpEn: isDistressedMood
      ? `Lower immediate demands and give ${nameEn} calm space to rest.`
      : `Use this settled moment for a simple shared activity with ${nameEn}.`,
    suggestedRoutineTaskAr: topInterestAr
      ? `١٠ دقائق تواصل ونشاط ${topInterestAr} مع ${nameAr}`
      : `١٠ دقائق تواصل واستماع هادئ مع ${nameAr}`,
    suggestedRoutineTaskEn: topInterestEn
      ? `10 minutes of connection and ${topInterestEn} with ${nameEn}`
      : `10 minutes of calm connection with ${nameEn}`,
  };
}

/**
 * Builds 4 distinct, non-repetitive Positive Parenting daily guidance cards
 * tailored to the selected child's name, age stage, and saved interests.
 */
export function buildPositiveParentingAdviceList(params: {
  child: ChildProfile | null | undefined;
  recentRecords?: RecommendationProfile['recentRecords'];
}): PositiveParentingAdvice[] {
  const { child, recentRecords } = params;
  const nameAr = child ? sanitizeUserText(locText(child.name, 'ar'), 50) || 'طفلك' : 'طفلك';
  const nameEn = child ? sanitizeUserText(locText(child.name, 'en'), 50) || 'your child' : 'your child';
  const hasBirth = Boolean(child?.birth && !Number.isNaN(new Date(`${child.birth}T00:00:00`).getTime()));
  const stageCode: AgeStage | 'unknown' = hasBirth && child ? calculateChildAge(child.birth, 'ar').stageCode : 'unknown';
  const interests = getCleanChildInterests(child, recentRecords);
  const topInterestAr = interests.ar[0] || null;
  const topInterestEn = interests.en[0] || null;

  return [
    {
      id: 'confidence',
      emoji: '🌟',
      labelAr: 'بناء الثقة والتشجيع',
      labelEn: 'Confidence & Praise',
      headlineAr:
        stageCode === '0-2'
          ? `شجّعوا محاولات ${nameAr} الأولى بابتسامة وتفاعل دافئ`
          : `امدحوا الجهد المحدد الذي يبذله ${nameAr}، لا النتيجة فقط`,
      headlineEn:
        stageCode === '0-2'
          ? `Encourage ${nameEn}’s early attempts with warm smiles and presence`
          : `Praise ${nameEn}’s specific effort and persistence, not just the result`,
      adviceAr: topInterestAr
        ? `عندما يجرّب ${nameAr} شيئا في «${topInterestAr}» أو يساعد في ترتيب بسيط، صفوا ما لاحظتموه بالتحديد بدلا من المدح العام؛ فقد يشجّعه ذلك على المحاولة.`
        : `عندما يحاول ${nameAr} القيام بخطوة جديدة أو يعيد المحاولة بعد خطأ، ركّزوا على صبره وجهده، فقد يساعده ذلك على تقدير قيمة المحاولة.`,
      adviceEn: topInterestEn
        ? `When ${nameEn} practices ${topInterestEn} or helps with a small task, describe the exact effort you noticed; specific praise may encourage them to keep trying.`
        : `When ${nameEn} tries something new or keeps going after a mistake, highlight their patience and effort, which may help them value trying.`,
      sayThisAr: topInterestAr
        ? `«أعجبني أنك ركّزت وجرّبت بنفسك في ${topInterestAr} يا ${nameAr}!»`
        : `«أنا فخور بأنك حاولت مرة أخرى ولم تستسلم يا ${nameAr}.»`,
      sayThisEn: topInterestEn
        ? `“I loved how focused and patient you were with ${topInterestEn}, ${nameEn}!”`
        : `“I’m proud of how you tried again and didn’t give up, ${nameEn}.”`,
      routineTaskAr: `تشجيع محاولة محددة لـ ${nameAr} اليوم بكلمات واضحة`,
      routineTaskEn: `Notice and praise one specific effort by ${nameEn} today`,
      routineTime: '05:30 م',
    },
    {
      id: 'boundaries',
      emoji: '🛡️',
      labelAr: 'حدود هادئة بدون صدام',
      labelEn: 'Calm Boundaries',
      headlineAr: `ثبات القاعدة مع تعاطف واضح قد يطمئن ${nameAr}`,
      headlineEn: `Firm limits paired with empathy may help ${nameEn} feel calmer`,
      adviceAr:
        stageCode === '0-2'
          ? `في عمر ${nameAr}، يمكن التوجيه بتحويل الانتباه بهدوء وجعل المكان آمنا، بدلا من الأوامر الطويلة أو الانفعال.`
          : `تجمع التربية الإيجابية بين الحزم واللطف: نتفهّم شعور ${nameAr} بالضيق إذا مُنع من شيء، ونحافظ في الوقت نفسه على القاعدة بهدوء ومن دون صراخ.`,
      adviceEn:
        stageCode === '0-2'
          ? `At ${nameEn}’s age, guide behavior through gentle redirection and a safe environment rather than long lectures.`
          : `Positive parenting pairs kindness with firmness: validate ${nameEn}’s disappointment while holding the boundary calmly without shouting.`,
      sayThisAr: `«أفهم أنك كنت تريد أن تكمل يا ${nameAr}، لكن الآن وقت الراحة، وغدا نكمل.»`,
      sayThisEn: `“I know you wanted to keep going, ${nameEn}. Right now it is time to rest, and we can continue tomorrow.”`,
      routineTaskAr: `تطبيق قاعدة يومية مع ${nameAr} بنبرة هادئة واختيار بديل`,
      routineTaskEn: `Practice one calm boundary with ${nameEn} using a gentle alternative`,
      routineTime: '06:00 م',
    },
    {
      id: 'independence',
      emoji: '🌱',
      labelAr: 'الاستقلالية والاختيار',
      labelEn: 'Healthy Independence',
      headlineAr:
        stageCode === '5-8'
          ? `أشركوا ${nameAr} في ترتيب خطوات يومه ومسؤولياته الصغيرة`
          : `قدموا لـ ${nameAr} اختيارين مقبولين بدل الأوامر المباشرة`,
      headlineEn:
        stageCode === '5-8'
          ? `Involve ${nameEn} in planning their daily steps and small responsibilities`
          : `Offer ${nameEn} two acceptable choices instead of direct commands`,
      adviceAr: topInterestAr
        ? `إعطاء ${nameAr} مساحة لاختيار تفاصيل بسيطة (مثل ترتيب أدوات «${topInterestAr}» أو اختيار ملابس البيت) قد يخفف بعض الخلافات اليومية ويشجّع تحمّل المسؤولية.`
        : `عندما يختار ${nameAr} بين بديلين مناسبين لكم، فقد يشعر بأن رغبته مسموعة، وقد تقلّ الخلافات اليومية حول التفاصيل الصغيرة.`,
      adviceEn: topInterestEn
        ? `Letting ${nameEn} make small decisions—like organizing their ${topInterestEn} items or picking pajamas—may ease daily disagreements and encourage responsibility.`
        : `When ${nameEn} chooses between two parent-approved options, they may feel heard, and daily disagreements may ease.`,
      sayThisAr: `«هل تحب أن نبدأ بترتيب الألعاب أولا، أم نجهّز ملابس الغد يا ${nameAr}؟»`,
      sayThisEn: `“Would you like to tidy up the toys first or pick tomorrow’s outfit, ${nameEn}?”`,
      routineTaskAr: `إعطاء ${nameAr} اختيارين بسيطين في روتين اليوم`,
      routineTaskEn: `Give ${nameEn} two simple choices during today’s routine`,
      routineTime: '04:30 م',
    },
    {
      id: 'transitions',
      emoji: '⏳',
      labelAr: 'تمهيد الانتقال بين الأنشطة',
      labelEn: 'Smooth Transitions',
      headlineAr: `التنبيه المسبق قد يسهّل على ${nameAr} الانتقال من اللعب إلى الروتين`,
      headlineEn: `Advance notice may help ${nameEn} move from play to routine`,
      adviceAr: topInterestAr
        ? `قد يحتاج الأطفال إلى وقت لإنهاء ما يركّزون فيه؛ نبّهوا ${nameAr} قبل انتهاء وقت اللعب أو «${topInterestAr}» بخمس دقائق ليستعد من دون مفاجأة.`
        : `قد يكون الانتقال المفاجئ من اللعب إلى الأكل أو النوم صعبا؛ استخدموا إشارة ثابتة وتنبيها هادئا قبل ذلك بخمس دقائق.`,
      adviceEn: topInterestEn
        ? `Children need time to wrap up their focus; give ${nameEn} a calm 5-minute heads-up before ending ${topInterestEn} or playtime.`
        : `Sudden stops can be difficult; use a gentle 5-minute warning and a predictable cue before switching to meals or bedtime.`,
      sayThisAr: `«يا ${nameAr}، تبقّت خمس دقائق وننهي اللعب لنغسل أيدينا ونتعشّى معا.»`,
      sayThisEn: `“${nameEn}, we have five minutes left to finish playing before we wash hands for dinner.”`,
      routineTaskAr: `استخدام تنبيه الـ ٥ دقائق قبل الانتقال لنشاط جديد مع ${nameAr}`,
      routineTaskEn: `Use a 5-minute gentle transition cue with ${nameEn}`,
      routineTime: '07:30 م',
    },
  ];
}

/**
 * Personalizes the selected parenting scenario with age-stage context, saved interests,
 * and sibling awareness so guidance adapts to the real family profile.
 */
export function buildScenarioPersonalizedAddOn(params: {
  scenarioId: ParentingScenarioId;
  child: ChildProfile | null | undefined;
  kidsCount: number;
  recentRecords?: RecommendationProfile['recentRecords'];
}): ScenarioPersonalizedAddOn {
  const { scenarioId, child, kidsCount, recentRecords } = params;
  const nameAr = child ? sanitizeUserText(locText(child.name, 'ar'), 50) || 'طفلك' : 'طفلك';
  const nameEn = child ? sanitizeUserText(locText(child.name, 'en'), 50) || 'your child' : 'your child';
  const hasBirth = Boolean(child?.birth && !Number.isNaN(new Date(`${child.birth}T00:00:00`).getTime()));
  const stageCode: AgeStage | 'unknown' = hasBirth && child ? calculateChildAge(child.birth, 'ar').stageCode : 'unknown';
  const interests = getCleanChildInterests(child, recentRecords);
  const firstInterestAr = interests.ar[0] || 'اللعب بالمكعبات';
  const secondInterestAr = interests.ar[1] || 'الرسم أو قراءة قصة';
  const firstInterestEn = interests.en[0] || 'building blocks';
  const secondInterestEn = interests.en[1] || 'drawing or a short story';

  switch (scenarioId) {
    case 'big-feelings':
      return {
        stageNoteAr:
          stageCode === '0-2'
            ? `تخصيص لعمر ${nameAr} (٠–٢ سنة): قد يرتبط الانفعال هنا بالإرهاق أو الجوع أو كثرة المثيرات؛ وقد يكون الاحتواء وتهدئة المكان أنسب من الشرح الطويل.`
            : stageCode === '2-5'
            ? `تخصيص لعمر ${nameAr} (٢–٥ سنوات): في هذا العمر ما يزال الطفل يتعلّم التهدئة تدريجيا؛ وقد يساعد وجودكم الهادئ بجانبه على شعوره بمزيد من الطمأنينة.`
            : `تخصيص لـ ${nameAr}: بعد أن يهدأ، استمعوا إلى وجهة نظره في مكان هادئ من دون عتاب مطوّل.`,
        stageNoteEn:
          stageCode === '0-2'
            ? `Tailored for ${nameEn} (0–2 yrs): Upset at this age may be linked to fatigue, hunger, or too much stimulation; comfort and a quiet space may help more than a long explanation.`
            : stageCode === '2-5'
            ? `Tailored for ${nameEn} (2–5 yrs): Children are still learning to settle gradually; your calm presence may help them feel more reassured.`
            : `Tailored for ${nameEn}: Once completely calm, listen to their perspective privately without a long lecture.`,
        personalizedPhraseAr: `«يا ${nameAr}، أرى أنك منزعج الآن. أنا بجانبك حتى نهدأ، وبعد ذلك نختار أن نرتاح أو نمارس ${firstInterestAr}.»`,
        personalizedPhraseEn: `“${nameEn}, I can see you’re upset right now. I’m here with you until we’re calm, and then we can rest or do ${firstInterestEn}.”`,
        preventiveTaskAr: `وقت هدوء واستراحة قصيرة لـ ${nameAr} قبل اشتداد الإرهاق`,
        preventiveTaskEn: `Quiet break for ${nameEn} before tiredness builds up`,
        preventiveTime: '05:00 م',
      };
    case 'screen-change':
      return {
        stageNoteAr: `تخصيص لـ ${nameAr}: قد يكون الانتقال من الشاشة أسهل عندما يليه نشاط عملي يحبه الطفل، مثل «${firstInterestAr}» أو «${secondInterestAr}».`,
        stageNoteEn: `Tailored for ${nameEn}: Stepping away from screens may be easier when followed by a hands-on favorite like ${firstInterestEn} or ${secondInterestEn}.`,
        personalizedPhraseAr: `«يا ${nameAr}، تبقّت خمس دقائق ثم نغلق الشاشة. هل تحب أن نبدأ بعدها في ${firstInterestAr} أم ${secondInterestAr}؟»`,
        personalizedPhraseEn: `“${nameEn}, five minutes left on the screen. After we turn it off, would you prefer ${firstInterestEn} or ${secondInterestEn}?”`,
        preventiveTaskAr: `نشاط بديل للشاشات (${firstInterestAr}) مع ${nameAr}`,
        preventiveTaskEn: `Screen-free transition activity (${firstInterestEn}) with ${nameEn}`,
        preventiveTime: '05:45 م',
      };
    case 'school-worry':
      return {
        stageNoteAr:
          stageCode === '0-2' || stageCode === '2-5'
            ? `تخصيص لـ ${nameAr}: قد يساعد وداع قصير وثابت، مع توضيح موعد العودة بلغة بسيطة، على تخفيف التوتر عند الانفصال.`
            : `تخصيص لـ ${nameAr}: تحدثوا معه عن جانب واحد مريح في يومه الدراسي، واتفقوا على نشاط مفضل مثل «${firstInterestAr}» بعد العودة.`,
        stageNoteEn:
          stageCode === '0-2' || stageCode === '2-5'
            ? `Tailored for ${nameEn}: A short, predictable goodbye and a simple explanation of when you will return may help ease tension at separation.`
            : `Tailored for ${nameEn}: Focus on one comfortable part of the school day and look forward to ${firstInterestEn} after returning.`,
        personalizedPhraseAr: `«من الطبيعي أن تشعر ببعض القلق يا ${nameAr}. سنسلّم على المعلمة، وعندما تعود بالسلامة سيكون لدينا وقت جميل في ${firstInterestAr}.»`,
        personalizedPhraseEn: `“It’s okay to feel a bit nervous, ${nameEn}. We’ll say hello to your teacher, and when you’re back we have time for ${firstInterestEn}.”`,
        preventiveTaskAr: `تجهيز هادئ لصباح ${nameAr} ووداع مطمئن`,
        preventiveTaskEn: `Calm morning prep and reassuring goodbye for ${nameEn}`,
        preventiveTime: '07:15 ص',
      };
    case 'siblings':
      return {
        stageNoteAr:
          kidsCount > 1
            ? `في أسرتكم (${kidsCount} أطفال): قد يساعد تخصيص ١٠ دقائق فردية لكل طفل على تخفيف التنافس على انتباه الوالدين.`
            : `تخصيص لـ ${nameAr}: قد تفيد هذه الخطوات أيضا عند الخلاف مع الأصدقاء أو الأقارب حول مشاركة الألعاب.`,
        stageNoteEn:
          kidsCount > 1
            ? `In your family (${kidsCount} children): Spending 10 one-on-one minutes with each child may help ease competition for parent attention.`
            : `Tailored for ${nameEn}: These same steps help during playdates with cousins or friends when sharing toys.`,
        personalizedPhraseAr: `«كل واحد منكم مهم عندي. سأستمع إلى ${nameAr} أولا، ثم أستمع إلى الطرف الآخر، ونتفق على تقسيم الأدوار بعدل.»`,
        personalizedPhraseEn: `“Both of you matter to me. I’ll listen to ${nameEn} first and then the other side, and we’ll agree on fair turns.”`,
        preventiveTaskAr: `١٠ دقائق وقت فردي هادئ مع ${nameAr}`,
        preventiveTaskEn: `10 minutes of dedicated 1-on-1 time with ${nameEn}`,
        preventiveTime: '06:15 م',
      };
    case 'bedtime':
      return {
        stageNoteAr: `تخصيص لـ ${nameAr}: قد يساعد خفض الإضاءة قبل النوم بـ ٣٠ دقيقة، مع نشاط هادئ، على الاستعداد للنوم.`,
        stageNoteEn: `Tailored for ${nameEn}: Dimming lights 30 minutes before bed with a calm activity may help them prepare for sleep.`,
        personalizedPhraseAr: `«الآن وقت راحة أجسامنا يا ${nameAr}. هل تحب أن نسمع قصة قصيرة، أم نتحدث عن أجمل ما فعلته في ${firstInterestAr} اليوم؟»`,
        personalizedPhraseEn: `“It’s time for our bodies to rest, ${nameEn}. Would you like a short story or a quiet chat about ${firstInterestEn} today?”`,
        preventiveTaskAr: `بدء روتين تهدئة الإضاءة وقصة المساء مع ${nameAr}`,
        preventiveTaskEn: `Start dimmed-lights bedtime routine and story with ${nameEn}`,
        preventiveTime: '08:00 م',
      };
    case 'learning-frustration':
      return {
        stageNoteAr: `تخصيص لـ ${nameAr}: قد يساعد تقسيم المهمة إلى جزء صغير مدته ١٠ دقائق، تليه استراحة قصيرة في «${firstInterestAr}»، على متابعة التعلم من دون ضغط كبير.`,
        stageNoteEn: `Tailored for ${nameEn}: Breaking learning into a 10-minute chunk followed by a short ${firstInterestEn} break may make it easier to continue without too much pressure.`,
        personalizedPhraseAr: `«لا يلزم أن ننهي كل شيء الآن يا ${nameAr}. هيا نحل خطوة واحدة معا، وبعدها نأخذ استراحة لطيفة في ${firstInterestAr}.»`,
        personalizedPhraseEn: `“We don’t need to finish it all right now, ${nameEn}. Let’s do one step together, then take a nice break with ${firstInterestEn}.”`,
        preventiveTaskAr: `جلسة تعلم قصيرة مقسمة بالخطوات مع ${nameAr}`,
        preventiveTaskEn: `Short step-by-step learning session with ${nameEn}`,
        preventiveTime: '04:15 م',
      };
  }
}

/**
 * Builds 3 family communication & bonding rituals personalized to the selected child's
 * age stage, saved interests, and family size.
 */
export function buildFamilyBondingRituals(params: {
  child: ChildProfile | null | undefined;
  kidsCount: number;
  recentRecords?: RecommendationProfile['recentRecords'];
}): FamilyBondingRitual[] {
  const { child, kidsCount, recentRecords } = params;
  const nameAr = child ? sanitizeUserText(locText(child.name, 'ar'), 50) || 'طفلك' : 'طفلك';
  const nameEn = child ? sanitizeUserText(locText(child.name, 'en'), 50) || 'your child' : 'your child';
  const hasBirth = Boolean(child?.birth && !Number.isNaN(new Date(`${child.birth}T00:00:00`).getTime()));
  const stageCode: AgeStage | 'unknown' = hasBirth && child ? calculateChildAge(child.birth, 'ar').stageCode : 'unknown';
  const interests = getCleanChildInterests(child, recentRecords);
  const topInterestAr = interests.ar[0] || null;
  const topInterestEn = interests.en[0] || null;

  return [
    {
      id: 'dialogue',
      emoji: '💬',
      labelAr: 'حوار دافئ بدون شاشات',
      labelEn: 'Warm Family Dialogue',
      titleAr:
        stageCode === '0-2'
          ? `تواصل بصري واستجابة دافئة مع ${nameAr}`
          : `سؤال اليوم المفتوح مع ${nameAr}`,
      titleEn:
        stageCode === '0-2'
          ? `Warm eye contact and responsive babble with ${nameEn}`
          : `Open-ended daily question with ${nameEn}`,
      descriptionAr:
        stageCode === '0-2'
          ? `في عمر ${nameAr}، الحوار يبدأ بتقليد أصواته، الابتسام له، ووصف ما تفعله معه بهدوء أثناء الرعاية اليومية.`
          : `قد تشجّع الأسئلة المفتوحة وقت الوجبة أو قبل النوم ${nameAr} على الحديث من دون شعور بالاستجواب أو التقييم.`,
      descriptionEn:
        stageCode === '0-2'
          ? `At ${nameEn}’s age, communication starts by echoing their sounds, smiling back, and narrating daily care gently.`
          : `Open-ended questions during snacks or bedtime may encourage ${nameEn} to share without feeling tested.`,
      promptAr:
        stageCode === '0-2'
          ? `«أنا أسمعك يا ${nameAr}.. هيا نتحدث معا ونحن نلعب بهدوء.»`
          : topInterestAr
          ? `«يا ${nameAr}، ما أكثر لحظة أسعدتك اليوم؟ وإذا ابتكرنا فكرة جديدة في ${topInterestAr}، فماذا تحب أن تكون؟»`
          : `«يا ${nameAr}، ما أكثر شيء جعلك تبتسم اليوم، وما الشيء الذي تحب أن نجرّبه معا غدا؟»`,
      promptEn:
        stageCode === '0-2'
          ? `“I hear you, ${nameEn}—let’s chat and smile together while we play gently.”`
          : topInterestEn
          ? `“${nameEn}, what was the happiest moment of your day? And if we tried something new in ${topInterestEn}, what would you pick?”`
          : `“${nameEn}, what made you smile most today, and what is one thing you’d love to do together tomorrow?”`,
      routineTaskAr: `١٠ دقائق حوار دافئ واستماع إلى ${nameAr} من دون هواتف`,
      routineTaskEn: `10 minutes of phone-free warm conversation with ${nameEn}`,
      routineTime: '06:45 م',
    },
    {
      id: 'connection_ritual',
      emoji: '🧩',
      labelAr: 'نشاط ترابط (١٠ دقائق)',
      labelEn: '10-Min Bonding Ritual',
      titleAr: topInterestAr
        ? `١٠ دقائق يقودها ${nameAr} في «${topInterestAr}»`
        : `١٠ دقائق وقت خاص يقوده ${nameAr}`,
      titleEn: topInterestEn
        ? `10 child-led minutes with ${nameEn} around ${topInterestEn}`
        : `10 minutes of child-led special time with ${nameEn}`,
      descriptionAr: topInterestAr
        ? `دعوا ${nameAr} يقود النشاط بطريقته في «${topInterestAr}» لمدة عشر دقائق كاملة من دون تصحيح أو توجيه، للمشاركة والاستمتاع فقط.`
        : `عشر دقائق يومية يختار فيها ${nameAr} طريقة اللعب من دون أوامر أو تصحيح قد تكون وقتا لطيفا للتواصل معا.`,
      descriptionEn: topInterestEn
        ? `Let ${nameEn} lead 10 uninterrupted minutes of ${topInterestEn} their own way—no correcting or quizzing, just shared joy.`
        : `Ten daily minutes where ${nameEn} chooses the play activity without correction can be a pleasant time to connect.`,
      promptAr: topInterestAr
        ? `«هذه الدقائق العشر لك يا ${nameAr}.. كيف تحب أن نبدأ في ${topInterestAr}؟»`
        : `«هذه الدقائق العشر وقتنا الخاص يا ${nameAr}.. أنت القائد، ماذا تحب أن نلعب؟»`,
      promptEn: topInterestEn
        ? `“These 10 minutes are all yours, ${nameEn}—how should we start with ${topInterestEn}?”`
        : `“These 10 minutes are our special time, ${nameEn}—you’re the leader, what shall we play?”`,
      routineTaskAr: topInterestAr
        ? `١٠ دقائق وقت خاص يقوده ${nameAr} في ${topInterestAr}`
        : `١٠ دقائق وقت خاص يقوده ${nameAr} مع أحد الوالدين`,
      routineTaskEn: topInterestEn
        ? `10 minutes of child-led ${topInterestEn} time with ${nameEn}`
        : `10 minutes of child-led 1-on-1 time with ${nameEn}`,
      routineTime: '05:15 م',
    },
    {
      id: 'appreciation',
      emoji: '🤍',
      labelAr: 'تقدير ومودة أسرية',
      labelEn: 'Family Appreciation',
      titleAr:
        kidsCount > 1
          ? `دائرة الامتنان العائلية مع ${nameAr} وإخوته`
          : `لحظة تقدير ومودة يومية مع ${nameAr}`,
      titleEn:
        kidsCount > 1
          ? `Family gratitude circle with ${nameEn} and siblings`
          : `Daily appreciation moment with ${nameEn}`,
      descriptionAr:
        kidsCount > 1
          ? `قبل النوم أو أثناء العشاء، يذكر كل فرد في الأسرة موقفا لطيفا لاحظه من الآخر؛ عادة بسيطة قد تشجّع المودة بين الإخوة والوالدين.`
          : `تعبير الأب والأم عن تقديرهما لبعضهما وأمام ${nameAr} قد يقدّم له مثالا لطيفا على الامتنان.`,
      descriptionEn:
        kidsCount > 1
          ? `At dinner or before bed, each family member shares one kind thing they noticed about someone else—which may encourage warmth among siblings and parents.`
          : `When parents express appreciation for each other and for ${nameEn}, it can offer a kind example of gratitude.`,
      promptAr: `«شكرا يا ${nameAr} على وجودك الجميل معنا اليوم. أكثر ما أعجبني كان عندما فعلت كذا.»`,
      promptEn: `“Thank you for brightening our day, ${nameEn}—one thing I really appreciated today was…”`,
      routineTaskAr: `لحظة امتنان وتقدير عائلي مسائية مع ${nameAr}`,
      routineTaskEn: `Evening family appreciation moment with ${nameEn}`,
      routineTime: '08:30 م',
    },
  ];
}
