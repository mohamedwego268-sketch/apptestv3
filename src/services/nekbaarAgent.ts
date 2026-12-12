/**
 * nekbaarAgent — نقطة ربط نظيفة لوكيل نكبر.
 *
 * الحالة الحالية (صادقة): الردود محلية/تجريبية مبنية على قواعد وسياق
 * الطفل المتاح في الواجهة فقط. لا يوجد ذكاء حي ولا صوت حي بعد.
 *
 * الربط المستقبلي: أي مزوّد ذكي حي لازم يمرّ عبر خادم وسيط (server proxy)
 * يملكه فريق نكبر — ممنوع وضع أي مفاتيح API في الواجهة أو في هذا الملف.
 * حدود السلامة والخصوصية أدناه جزء من العقد، وأي مزوّد مستقبلي ملزم بها:
 *  - دور الطفل: لا شراء، لا روابط خارجية، لا نصائح طبية، لا جمع بيانات،
 *    وأي موضوع حساس يُوجَّه لولي الأمر.
 *  - لا تشخيص طبي ولا ادعاء تجاري (سعر/توفر/خصم) في أي دور.
 *  - عند أعراض أو خطر: رد آمن ينصح بمختص/طوارئ من غير تشخيص.
 *  - السياق المرسل لأي مزوّد مستقبلي هو الحد الأدنى فقط (الاسم الأول
 *    والعمر والاهتمامات) — لا ملاحظات صحية خاصة ولا بيانات تواصل.
 */

export type NekbaarAgentRole = 'mother' | 'father' | 'child';
export type NekbaarAgentLanguage = 'ar' | 'en';
export type NekbaarAgentSafety = 'normal' | 'medical' | 'emergency' | 'sensitive-child';
export type NekbaarAgentTopic =
  | 'today'
  | 'routine'
  | 'health'
  | 'store'
  | 'food'
  | 'behavior'
  | 'play'
  | 'story'
  | 'feelings'
  | 'general';

/** الحد الأدنى من السياق — محلي فقط، من غير أي بيانات حساسة. */
export interface NekbaarAgentContext {
  role: NekbaarAgentRole;
  language: NekbaarAgentLanguage;
  parentName?: string;
  childName?: string;
  childAgeLabel?: string;
  childInterests?: string;
}

export interface NekbaarAgentRequest {
  /** نص المستخدم بعد التنظيف في الواجهة، بحد أقصى 500 حرف. */
  message: string;
  topicHint?: NekbaarAgentTopic;
  context: NekbaarAgentContext;
}

export interface NekbaarAgentReply {
  topic: NekbaarAgentTopic;
  safety: NekbaarAgentSafety;
  /** مصدر الرد — حاليًا دائمًا قواعد محلية، ويُعرض للمستخدم بصراحة. */
  source: 'local-rules';
  text: string;
  /** خطوة واحدة صغيرة قابلة للتنفيذ الآن (للأهل)، أو نشاط واحد (للطفل). */
  oneStep: string;
  /** هل يجوز عرض زر «أضف للروتين»؟ للأهل فقط، ومش في حالات السلامة. */
  canAddToRoutine: boolean;
}

/**
 * عقد أي مزوّد مستقبلي. التنفيذ الحي لازم يكون عبر خادم وسيط،
 * والمفاتيح تعيش على الخادم فقط — أبدًا في الواجهة.
 */
export interface NekbaarAgentProvider {
  readonly kind: 'local-rules' | 'remote-proxy';
  generate(request: NekbaarAgentRequest): Promise<NekbaarAgentReply>;
}

const EMERGENCY_PATTERNS = [
  'اختناق', 'بيختنق', 'صعوبة تنفس', 'مش قادر يتنفس', 'لا يستطيع التنفس',
  'فقدان وعي', 'فقد الوعي', 'أغمى', 'تشنج', 'نزيف شديد', 'حرق شديد',
  'ابتلع', 'بلع حاجة', 'تسمم', 'سقط من', 'وقع من مكان عالي', 'كسر',
  'choking', 'cannot breathe', "can't breathe", 'unconscious', 'seizure',
  'heavy bleeding', 'swallowed', 'poison',
];
const MEDICAL_PATTERNS = [
  'حرارة', 'سخونية', 'قيء', 'ترجيع', 'إسهال', 'اسهال', 'طفح', 'كحة',
  'رشح', 'ألم', 'وجع', 'مريض', 'تعبان', 'دواء', 'جرعة', 'مضاد حيوي',
  'fever', 'vomit', 'diarrhea', 'rash', 'cough', 'medicine', 'dose', 'sick',
];
const CHILD_SENSITIVE_PATTERNS = [
  'اشتري', 'شراء', 'فلوس', 'ادفع', 'عنواني', 'رقم تليفون', 'رقم هاتف',
  'سر بينا', 'متقولش ل', 'صورة ليا', 'ابعت صورة', 'غريب', 'يؤذيني',
  'بيضربني', 'خايف من', 'buy', 'money', 'pay', 'my address', 'phone number',
  'secret', 'send a photo', 'hurts me', 'scared of',
];

const TOPIC_PATTERNS: Array<[NekbaarAgentTopic, string[]]> = [
  ['routine', ['روتين', 'نوم', 'ينام', 'صحيان', 'جدول', 'sleep', 'routine', 'bedtime']],
  ['health', ['صحة', 'تطعيم', 'أسنان', 'نمو', 'health', 'vaccine', 'teeth']],
  ['store', ['متجر', 'إعادة طلب', 'اعادة طلب', 'ناقص', 'خلص', 'حفاضات', 'لبن', 'store', 'reorder', 'diapers']],
  ['food', ['أكل', 'اكل', 'لانش', 'خضار', 'وجبة', 'food', 'lunchbox', 'eat']],
  ['behavior', ['غضب', 'عناد', 'عياط', 'غيرة', 'شاشة', 'tantrum', 'angry', 'screen']],
  ['story', ['قصة', 'حكاية', 'story']],
  ['feelings', ['زعلان', 'فرحان', 'مشاعر', 'خايف', 'sad', 'happy', 'feel']],
  ['play', ['لعب', 'نشاط', 'لعبة', 'play', 'activity', 'game']],
  ['today', ['النهاردة', 'اليوم', 'محتاج', 'today', 'need']],
];

const includesAny = (text: string, patterns: string[]) =>
  patterns.some((p) => text.includes(p));

export function detectSafety(message: string, role: NekbaarAgentRole): NekbaarAgentSafety {
  const lower = message.toLowerCase();
  if (includesAny(lower, EMERGENCY_PATTERNS)) return 'emergency';
  if (role === 'child') {
    if (includesAny(lower, CHILD_SENSITIVE_PATTERNS) || includesAny(lower, MEDICAL_PATTERNS)) {
      return 'sensitive-child';
    }
    return 'normal';
  }
  if (includesAny(lower, MEDICAL_PATTERNS)) return 'medical';
  return 'normal';
}

export function detectTopic(message: string, hint?: NekbaarAgentTopic): NekbaarAgentTopic {
  if (hint) return hint;
  const lower = message.toLowerCase();
  for (const [topic, patterns] of TOPIC_PATTERNS) {
    if (includesAny(lower, patterns)) return topic;
  }
  return 'general';
}

function safetyReply(
  safety: Exclude<NekbaarAgentSafety, 'normal'>,
  ctx: NekbaarAgentContext,
  topic: NekbaarAgentTopic,
): NekbaarAgentReply {
  const isEn = ctx.language === 'en';
  const child = ctx.childName || (isEn ? 'your child' : 'طفلك');
  const base = { topic, safety, source: 'local-rules' as const, canAddToRoutine: false };
  if (safety === 'sensitive-child') {
    return {
      ...base,
      text: isEn
        ? 'That is something to talk about with Mum or Dad right away 💛 I cannot help with buying, secrets, photos, or feeling unwell — a grown-up who loves you can.'
        : 'ده موضوع مهم تكلم فيه ماما أو بابا على طول 💛 أنا مقدرش أساعد في الشراء أو الأسرار أو الصور أو التعب — بس حد كبير بيحبك يقدر يساعدك فورًا.',
      oneStep: isEn ? 'Go tell Mum or Dad now, please.' : 'روح قول لماما أو بابا دلوقتي، من فضلك.',
    };
  }
  if (safety === 'emergency') {
    return {
      ...base,
      text: isEn
        ? `This sounds urgent. I cannot diagnose ${child} — please contact emergency services or go to the nearest emergency department now, and follow their instructions.`
        : `اللي بتوصفه يبدو عاجلًا. أنا مقدرش أشخّص حالة ${child} — من فضلك تواصل مع الطوارئ أو توجّه لأقرب طوارئ دلوقتي، وامشِ على تعليماتهم.`,
      oneStep: isEn ? 'Call emergency services now.' : 'اتصل بالطوارئ دلوقتي.',
    };
  }
  return {
    ...base,
    text: isEn
      ? `I cannot diagnose ${child} or suggest medicine or doses. Please check with a pediatrician or a trusted clinician, especially if symptoms persist or get worse.`
      : `أنا مقدرش أشخّص حالة ${child} ولا أقترح دواء أو جرعة. الأفضل تراجع طبيب أطفال أو مختص موثوق، خصوصًا لو الأعراض استمرت أو زادت.`,
    oneStep: isEn
      ? 'Note when symptoms started and contact your pediatrician.'
      : 'سجّل الأعراض بدأت إمتى وتواصل مع طبيب الأطفال.',
  };
}

function parentReply(topic: NekbaarAgentTopic, ctx: NekbaarAgentContext): NekbaarAgentReply {
  const isEn = ctx.language === 'en';
  const child = ctx.childName || (isEn ? 'your child' : 'طفلك');
  const age = ctx.childAgeLabel ? (isEn ? ` (${ctx.childAgeLabel})` : ` (${ctx.childAgeLabel})`) : '';
  const interests = ctx.childInterests || (isEn ? 'stories and blocks' : 'القصص والمكعبات');
  const warm =
    ctx.role === 'mother'
      ? isEn ? 'You are doing a lot, and it shows 💛 ' : 'إنتِ بتعملي كتير وده باين 💛 '
      : isEn ? 'Being present like this matters 💛 ' : 'وجودك واهتمامك بيفرقوا فعلًا 💛 ';
  const base = { topic, safety: 'normal' as const, source: 'local-rules' as const, canAddToRoutine: true };

  switch (topic) {
    case 'routine':
      return { ...base,
        text: isEn
          ? `${warm}For ${child}${age}, keep tonight simple: dim lights, screens off 30 minutes before bed, one short story, then lights out — same order every night builds safety.`
          : `${warm}عشان ${child}${age} ينام بهدوء: خفّت الإضاءة، اقفل الشاشات قبل النوم بنص ساعة، قصة قصيرة واحدة، وبعدين النور يطفي — نفس الترتيب كل ليلة بيبني إحساس بالأمان.`,
        oneStep: isEn ? `Start the wind-down for ${child} 30 minutes before bed tonight.` : `ابدأ تهدئة ${child} قبل النوم بنص ساعة النهاردة.` };
    case 'health':
      return { ...base,
        text: isEn
          ? `${warm}General wellbeing for ${child}${age}: regular sleep, varied meals, daily active play, and keeping vaccinations and check-ups on schedule with your pediatrician. I do not diagnose — for any symptom, a clinician is the right call.`
          : `${warm}الصحة العامة لـ${child}${age}: نوم منتظم، أكل متنوع، لعب حركي كل يوم، ومتابعة التطعيمات والكشوفات في مواعيدها مع طبيب الأطفال. أنا مش بشخّص — أي عَرَض مكانه المختص.`,
        oneStep: isEn ? `Check ${child}'s next check-up or vaccination date today.` : `راجع ميعاد الكشف أو التطعيم الجاي لـ${child} النهاردة.` };
    case 'store':
      return { ...base, canAddToRoutine: false,
        text: isEn
          ? `${warm}Let us make a calm reorder list for ${child}: check what is running low (diapers, milk, wipes, snacks), note sizes/quantities, then review it in the store yourself. I cannot confirm prices, stock, or discounts.`
          : `${warm}نعمل قائمة إعادة طلب هادية لـ${child}: شوف إيه قرب يخلص (حفاضات، لبن، مناديل، سناكس)، اكتب المقاس والكمية، وبعدين راجعها بنفسك في المتجر. أنا مقدرش أأكد أسعار أو توفر أو خصومات.`,
        oneStep: isEn ? 'Write down the 3 items closest to running out.' : 'اكتب أهم ٣ حاجات قربت تخلص.' };
    case 'food':
      return { ...base,
        text: isEn
          ? `${warm}For ${child}${age}, try the divided plate: two familiar favourites plus one tiny spoon of something new, 20 calm minutes, no screens and no forcing.`
          : `${warm}مع ${child}${age} جرّب الطبق المقسم: صنفين بيحبهم وملعقة صغيرة من صنف جديد، ٢٠ دقيقة هادية من غير شاشات ولا إجبار.`,
        oneStep: isEn ? `Let ${child} help wash or arrange one item on the plate.` : `خلي ${child} يساعد في غسل أو ترتيب حاجة في الطبق.` };
    case 'behavior':
      return { ...base,
        text: isEn
          ? `${warm}When ${child} melts down: get to eye level, name the feeling in one calm sentence, then offer two small choices. Calm presence first, lesson later.`
          : `${warm}لما ${child} يتعصب: انزل لمستوى عينيه، سمّي الشعور بجملة هادية واحدة، وبعدين ادّيه اختيارين صغيرين. الاحتواء الأول، والدرس بعدين.`,
        oneStep: isEn ? `Practise one calm sentence for ${child}: "I see you are upset, I am here."` : `جهّز جملة هادية لـ${child}: «أنا شايف إنك زعلان، وأنا جنبك».` };
    case 'play':
    case 'story':
      return { ...base,
        text: isEn
          ? `${warm}${child}${age} loves ${interests}. A 15-minute screen-free round together — sorting, building, or a short story where ${child} invents the ending — beats a long planned activity.`
          : `${warm}${child}${age} بيحب ${interests}. ربع ساعة لعب مشترك من غير شاشات — ترتيب أو بناء أو قصة قصيرة يخترع هو نهايتها — أحسن من نشاط طويل متخطط.`,
        oneStep: isEn ? `Play 15 minutes with ${child} today, following their lead.` : `العب مع ${child} ١٥ دقيقة النهاردة وامشِ ورا اختياره.` };
    case 'feelings':
      return { ...base,
        text: isEn
          ? `${warm}Name it to tame it: help ${child} point to how they feel, say it back gently, and stay close. Feelings pass faster when they are understood.`
          : `${warm}سمّي الشعور عشان يهدى: ساعد ${child} يشاور على إحساسه، وقوله وراه بهدوء، وافضل قريب. المشاعر بتعدي أسرع لما تتفهم.`,
        oneStep: isEn ? `Ask ${child} tonight: "What was the best part of today?"` : `اسأل ${child} النهاردة: «إيه أحلى حاجة حصلت النهاردة؟»` };
    case 'today':
    case 'general':
    default:
      return { ...base,
        text: isEn
          ? `${warm}Here is today's gentle focus for ${child}${age}: one calm routine anchor, 15 minutes of play around ${interests}, and an early wind-down. Tell me what today needs most — routine, food, behaviour, health, or the store — and I will narrow it to one step.`
          : `${warm}تركيز النهاردة الهادي لـ${child}${age}: نقطة روتين ثابتة واحدة، ١٥ دقيقة لعب حوالين ${interests}، وتهدئة بدري قبل النوم. قولّي النهاردة محتاج إيه أكتر — روتين، أكل، سلوك، صحة، ولا متجر — وأنا أضيّقه لخطوة واحدة.`,
        oneStep: isEn ? `Pick one anchor time for ${child} today and keep it.` : `اختار ميعاد ثابت واحد لـ${child} النهاردة والتزم بيه.` };
  }
}

function childReply(topic: NekbaarAgentTopic, ctx: NekbaarAgentContext): NekbaarAgentReply {
  const isEn = ctx.language === 'en';
  const name = ctx.childName || (isEn ? 'friend' : 'يا بطل');
  const interests = ctx.childInterests || (isEn ? 'stories and blocks' : 'القصص والمكعبات');
  const base = { topic, safety: 'normal' as const, source: 'local-rules' as const, canAddToRoutine: false };
  switch (topic) {
    case 'story':
      return { ...base,
        text: isEn
          ? `Hi ${name}! 🌙 A tiny story: a little moon lost its star, asked the kind cloud, and found it hiding behind a giggle. The end — what do you think happens next?`
          : `أهلًا ${name}! 🌙 حكاية صغيرة: قمر صغير ضيّع نجمته، سأل السحابة الطيبة، لقاها مستخبية ورا ضحكة. خلصت الحكاية — تفتكر إيه اللي هيحصل بعد كده؟`,
        oneStep: isEn ? 'Tell Mum or Dad your ending to the story.' : 'احكي لماما أو بابا النهاية اللي تخيلتها.' };
    case 'routine':
      return { ...base,
        text: isEn
          ? `Hi ${name}! 🌟 Tonight: pyjamas, brush teeth, one story, then sleep. Same steps every night make your body feel safe and strong — do them with Mum or Dad beside you.`
          : `أهلًا ${name}! 🌟 النهاردة بالليل: بيجامة، غسيل سنان، قصة واحدة، وبعدين نوم. نفس الخطوات كل ليلة بتخلي جسمك يحس بالأمان والقوة — واعملها وماما أو بابا جنبك.`,
        oneStep: isEn ? 'Pick your pyjamas like a hero getting ready.' : 'اختار بيجامتك زي بطل بيستعد.' };
    case 'feelings':
      return { ...base,
        text: isEn
          ? `Hi ${name} 💛 All feelings are okay. Happy, sad, or cross — you can point to your feeling and tell Mum or Dad. A big slow breath helps too.`
          : `أهلًا ${name} 💛 كل المشاعر عادي. فرحان أو زعلان أو متضايق — تقدر تشاور على إحساسك وتقول لماما أو بابا. ونَفَس كبير وبطيء بيساعد كمان.`,
        oneStep: isEn ? 'Take one slow breath, like smelling a flower.' : 'خد نَفَس بطيء واحد، زي ما بتشم وردة.' };
    case 'play':
    case 'today':
    case 'general':
    default:
      return { ...base,
        text: isEn
          ? `Hi ${name}! 🎈 You love ${interests}. Here is a fun mission: build the tallest tower you can, count the pieces out loud, then knock it down gently and cheer! Keep Mum or Dad close while you play.`
          : `أهلًا ${name}! 🎈 إنت بتحب ${interests}. عندك مهمة ممتعة: ابني أطول برج تقدر عليه، عدّ القطع بصوت عالي، وبعدين وقّعه بهدوء واحتفل! وخلّي ماما أو بابا قريبين منك وإنت بتلعب.`,
        oneStep: isEn ? 'Build your tower and count to 10.' : 'ابني البرج وعدّ لحد ١٠.' };
  }
}

/** توليد رد محلي — نفس العقد اللي هيستخدمه أي مزوّد حي لاحقًا. */
export function generateLocalReply(request: NekbaarAgentRequest): NekbaarAgentReply {
  const topic = detectTopic(request.message, request.topicHint);
  const safety = detectSafety(request.message, request.context.role);
  if (safety !== 'normal') return safetyReply(safety, request.context, topic);
  if (topic === 'general' && request.message.trim()) {
    const isEn = request.context.language === 'en';
    return {
      topic,
      safety: 'normal',
      source: 'local-rules',
      canAddToRoutine: false,
      text:
        request.context.role === 'child'
          ? isEn
            ? 'Hmm, I do not know that one yet, and I will not guess 💛 Ask Mum or Dad, or pick a story or a game below.'
            : 'همم، دي لسه معرفهاش ومش هخمّن 💛 اسأل ماما أو بابا، أو اختار قصة أو لعبة من اللي تحت.'
          : isEn
            ? 'I do not have a reliable ready answer for that yet, and I will not guess 💛 Pick a topic below, and for anything medical or worrying, please check with a specialist.'
            : 'معنديش إجابة جاهزة وموثوقة للسؤال ده لسه، ومش هخمّن 💛 اختار موضوع من اللي تحت، ولو الموضوع صحي أو مقلق راجع مختص.',
      oneStep:
        request.context.role === 'child'
          ? isEn ? 'Pick a story or a game below, with Mum or Dad beside you.' : 'اختار قصة أو لعبة من اللي تحت، وماما أو بابا جنبك.'
          : isEn ? 'Pick one topic below to continue.' : 'اختار موضوع واحد من اللي تحت ونكمل.',
    };
  }
  return request.context.role === 'child'
    ? childReply(topic, request.context)
    : parentReply(topic, request.context);
}

export const localNekbaarAgentProvider: NekbaarAgentProvider = {
  kind: 'local-rules',
  generate: async (request) => generateLocalReply(request),
};

/**
 * مكان الربط الحي المستقبلي — غير مفعّل حاليًا عن قصد.
 * عند التفعيل: مرّر عنوان خادم وسيط تملكه نكبر (proxy) فقط،
 * والمفاتيح تعيش على الخادم. لا تمرّر أي مفتاح من الواجهة أبدًا.
 */
export function createRemoteNekbaarAgentProvider(_proxyEndpoint: string): NekbaarAgentProvider {
  return {
    kind: 'remote-proxy',
    generate: async () => {
      throw new Error('nekbaarAgent: live AI is not connected yet (local rules only).');
    },
  };
}
