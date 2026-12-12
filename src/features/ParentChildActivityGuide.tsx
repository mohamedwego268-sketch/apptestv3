import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Clock3, X } from 'lucide-react';
import { useNekbaarDialogFocus } from '../components/NekbaarAgentAvatar';

export interface GuidedActivity {
  id: string;
  title: string;
  topic: string;
  durationMinutes: number;
  reflectionNote?: string;
  chosenChallenge?: string;
  childResponse?: 'loved' | 'okay' | 'not_interested' | 'repeat';
}

interface ParentChildActivityGuideProps {
  activity: GuidedActivity;
  language: 'ar' | 'en';
  ageMonths: number | null;
  onClose: () => void;
  onComplete: (activity: GuidedActivity) => Promise<boolean>;
}

type ActivityPlan = {
  minutes: number;
  materials: string[];
  steps: { title: string; prompt: string }[];
  reflection: string;
};

const PLANS: Record<string, ActivityPlan> = {
  'sensory-play': { minutes: 7, materials: ['٣ خامات آمنة مختلفة', 'مكان هادئ'], steps: [
    { title: 'جهّزوا الحاجة اللي هتلعبوا بيها', prompt: 'حطّوا الخامات قدام الطفل وخلوه يختار واحدة بنفسه.' },
    { title: 'اكتشفوا سوا', prompt: 'المسوا الخامة ووصفوا إحساسها: ناعمة، خشنة، باردة أو طرية.' },
    { title: 'خلّوه يختار', prompt: 'اسألوه: تحب تجرب أنهي واحدة بعد كده؟ واحترموا اختياره.' },
  ], reflection: 'إيه أكتر خامة شدت انتباهه؟' },
  'picture-story': { minutes: 8, materials: ['كتاب مصور أو صورة واحدة'], steps: [
    { title: 'اختاروا صورة', prompt: 'خلّوا الطفل يختار الصورة اللي عجباه، من غير ما تفرضوا موضوع.' },
    { title: 'لاحظوا التفاصيل', prompt: 'اسألوه: شايف إيه؟ وإيه أكتر حاجة لفتت نظرك؟' },
    { title: 'كمّلوا الحكاية', prompt: 'خلوه يتخيل اللي هيحصل بعد كده، وشاركوه بإضافة لطيفة.' },
  ], reflection: 'إيه الفكرة اللي فاجأتكم؟' },
  'creative-art': { minutes: 12, materials: ['ورق', 'ألوان آمنة مناسبة للعمر'], steps: [
    { title: 'يلا نرسم ونلوّن', prompt: 'اختاروا لونين أو ثلاثة وسيبوا الطفل يقرر يبدأ بإيه.' },
    { title: 'شاركوه من غير تصحيح', prompt: 'ارسموا جنبه، واسألوه يحكي لكم عن اختياراته.' },
    { title: 'احتفلوا بالمحاولة', prompt: 'اعرضوا العمل في مكان يختاره الطفل، من غير تقييم أو مقارنة.' },
  ], reflection: 'إيه اللي استمتع بعمله النهارده؟' },
  'active-play': { minutes: 10, materials: ['مساحة آمنة وخالية من العوائق', 'كرة خفيفة اختيارية'], steps: [
    { title: 'اختاروا الحركة', prompt: 'اعرضوا حركتين بسيطتين وخلوه يختار اللي يحب يجربها.' },
    { title: 'العبوا بالتبادل', prompt: 'قلّدوا حركة بعض أو مرروا الكرة بهدوء حسب عمره وقدرته.' },
    { title: 'اختموا بهدوء', prompt: 'خفّفوا السرعة وخدوا نفسًا مع بعض قبل إنهاء اللعب.' },
  ], reflection: 'أي حركة طلب يكررها؟' },
  'food-rhythm': { minutes: 8, materials: ['اختياران مناسبان ومسموحان للطفل', 'طبق صغير'], steps: [
    { title: 'جهّزوا اختيارين', prompt: 'استخدموا أطعمة سبق التأكد من مناسبتها لحساسية الطفل واحتياجاته.' },
    { title: 'شاركوه التحضير', prompt: 'خلوه يختار بين الاختيارين ويساعد في خطوة آمنة تناسب عمره.' },
    { title: 'احترموا إشاراته', prompt: 'شجعوا الاستكشاف من غير ضغط أو إجبار على الأكل.' },
  ], reflection: 'إيه الاختيار اللي فضّله؟ وهل حب يشارك؟' },
  'feelings-checkin': { minutes: 4, materials: ['وقت هادئ من غير مقاطعة'], steps: [
    { title: 'ابدأوا بالقرب', prompt: 'اقعدوا في مستوى نظره، وادّوله اختيار يتكلم أو يقعد جنبكم.' },
    { title: 'اسمعوا من غير استعجال', prompt: 'سمّوا الإحساس بلطف من غير ما تقولوا له المفروض يحس بإيه.' },
    { title: 'اسألوه محتاج إيه', prompt: 'اسألوه: تحب مساعدة، حضن، ولا وقت لوحدك؟ واحترموا إشارته.' },
  ], reflection: 'إيه اللي ساعده يحس بالأمان؟' },
  'calm-evening': { minutes: 8, materials: ['إضاءة هادئة', 'قصة قصيرة اختيارية'], steps: [
    { title: 'أعلنوا نهاية النشاط', prompt: 'قولوا للطفل بهدوء إن وقت الراحة قرب، وادّوه فرصة يختار آخر نشاط.' },
    { title: 'خفّفوا المثيرات', prompt: 'قلّلوا الأصوات والشاشات وخفّفوا الإضاءة تدريجيًا.' },
    { title: 'اصنعوا طقسًا ثابتًا', prompt: 'اختاروا قصة أو أغنية هادئة أو لحظة حضن حسب ما يريحه.' },
  ], reflection: 'أي خطوة كانت أهدى وأسهل عليه؟' },
  'family-connection': { minutes: 6, materials: ['كل فرد متاح من الأسرة'], steps: [
    { title: 'اجمعوا لحظة قصيرة', prompt: 'اقفلوا الشاشات لدقايق وخلي كل شخص يشارك بالطريقة اللي تريحه.' },
    { title: 'شاركوا حاجة لطيفة', prompt: 'كل واحد يقول أو يرسم حاجة صغيرة أسعدته النهارده.' },
    { title: 'اختاروا ذكرى مشتركة', prompt: 'اتفقوا على حاجة بسيطة تحبوا تعملوها سوا مرة تانية.' },
  ], reflection: 'إيه اللحظة اللي حابين تفتكروها؟' },
  independence: { minutes: 7, materials: ['مهمة منزلية آمنة تناسب العمر'], steps: [
    { title: 'اعرضوا اختيارين', prompt: 'اختاروا مهمتين آمنتين ومناسبتين لعمره وخلوه يختار واحدة.' },
    { title: 'نفّذوا جنب بعض', prompt: 'قسّموا المهمة لخطوات صغيرة، وساعدوه عند الحاجة فقط.' },
    { title: 'قدّروا المحاولة', prompt: 'اشكروه على المشاركة والمجهود، مش على الكمال أو السرعة.' },
  ], reflection: 'إيه الجزء اللي قدر يعمله باستقلالية؟' },
};

const ENGLISH_PLANS: Record<string, ActivityPlan> = {
  'sensory-play': { minutes: 7, materials: ['Three safe textures', 'A calm space'], steps: [
    { title: 'Set up discovery', prompt: 'Place the textures nearby and let your child choose one.' },
    { title: 'Explore together', prompt: 'Touch it together and describe how it feels: soft, rough, cool or squishy.' },
    { title: 'Let your child lead', prompt: 'Ask which one they would like to explore next, and follow their choice.' },
  ], reflection: 'Which texture caught their attention most?' },
  'picture-story': { minutes: 8, materials: ['A picture book or one photo'], steps: [
    { title: 'Choose a picture', prompt: 'Let your child pick the picture that interests them.' },
    { title: 'Notice the details', prompt: 'Ask: What do you see? What caught your eye?' },
    { title: 'Continue the story', prompt: 'Invite your child to imagine what happens next, then add an idea together.' },
  ], reflection: 'What idea surprised you?' },
  'creative-art': { minutes: 12, materials: ['Paper', 'Age-safe colors'], steps: [
    { title: 'Make room for creativity', prompt: 'Offer two or three colors and let your child choose where to begin.' },
    { title: 'Create without correcting', prompt: 'Draw alongside them and invite them to tell you about their choices.' },
    { title: 'Celebrate the attempt', prompt: 'Display the creation somewhere they choose. No grading or comparisons.' },
  ], reflection: 'What part did they enjoy most?' },
  'active-play': { minutes: 10, materials: ['A safe, clear space', 'A soft ball if useful'], steps: [
    { title: 'Choose a movement', prompt: 'Offer two simple movements and let your child choose one.' },
    { title: 'Take turns', prompt: 'Copy each other or gently pass the ball in an age-appropriate way.' },
    { title: 'Slow down together', prompt: 'Gradually slow the movement and take a calm breath before finishing.' },
  ], reflection: 'Which movement did they want to repeat?' },
  'food-rhythm': { minutes: 8, materials: ['Two foods already confirmed safe', 'A small plate'], steps: [
    { title: 'Prepare two choices', prompt: 'Use only foods already confirmed suitable for the child’s allergies and dietary needs.' },
    { title: 'Invite them to help', prompt: 'Let your child choose and help with one safe, age-appropriate preparation step.' },
    { title: 'Respect their signals', prompt: 'Invite exploration without pressure or forcing them to eat.' },
  ], reflection: 'Which option did they prefer? Did they enjoy helping?' },
  'feelings-checkin': { minutes: 4, materials: ['A quiet moment without interruptions'], steps: [
    { title: 'Start with connection', prompt: 'Come down to their eye level and offer to talk or simply sit together.' },
    { title: 'Listen without rushing', prompt: 'Gently name the feeling without telling them what they should feel.' },
    { title: 'Ask what would help', prompt: 'Ask whether they would like help, a hug, or a little space. Respect their signal.' },
  ], reflection: 'What helped them feel safe or settled?' },
  'calm-evening': { minutes: 8, materials: ['Soft lighting', 'A short story if wanted'], steps: [
    { title: 'Signal the transition', prompt: 'Gently let your child know rest time is approaching and offer a final activity choice.' },
    { title: 'Reduce stimulation', prompt: 'Lower noise, put screens away and soften the lights gradually.' },
    { title: 'Create a familiar ritual', prompt: 'Choose a story, quiet song or comforting moment that suits your child.' },
  ], reflection: 'Which step made the transition easier?' },
  'family-connection': { minutes: 6, materials: ['Any family members who are available'], steps: [
    { title: 'Make a small gathering', prompt: 'Put screens aside for a few minutes and let everyone join in their own way.' },
    { title: 'Share one good thing', prompt: 'Each person can say or draw one small thing they enjoyed today.' },
    { title: 'Choose a shared memory', prompt: 'Pick one simple thing you would enjoy doing together again.' },
  ], reflection: 'Which moment would you like to remember?' },
  independence: { minutes: 7, materials: ['A safe, age-appropriate household task'], steps: [
    { title: 'Offer two choices', prompt: 'Choose two safe tasks that suit your child’s age and let them pick one.' },
    { title: 'Do it side by side', prompt: 'Break the task into small steps and help only when needed.' },
    { title: 'Value the effort', prompt: 'Thank them for joining in and trying, not for speed or perfection.' },
  ], reflection: 'Which part could they do independently?' },
};

const PLAY_CHALLENGES: Record<string, { ar: string[]; en: string[] }> = {
  'sensory-play': { ar: ['خمنوا ملمس الحاجة قبل ما تلمسوها', 'دوروا على خامة شبهها في البيت', 'غمّضوا العينين وخمّنوا الملمس'], en: ['Guess the texture before touching', 'Find a similar texture at home', 'Close your eyes and guess the feel'] },
  'picture-story': { ar: ['اخترعوا صوتًا لشخصية في الصورة', 'تخيلوا نهاية مختلفة للحكاية', 'ابحثوا عن ٣ تفاصيل صغيرة'], en: ['Invent a voice for a character', 'Imagine a different ending', 'Find three tiny details'] },
  'creative-art': { ar: ['ارسموا بنفس اللون وأنتم مغمضين', 'حوّلوا شكلًا عشوائيًا لشيء جديد', 'ارسموا لوحة بالتبادل'], en: ['Draw using one color with eyes closed', 'Turn a random shape into something new', 'Take turns adding to one picture'] },
  'active-play': { ar: ['قلّدوا حركة حيوان', 'امشوا كأنكم روبوتات', 'ابتكروا حركة سرية للأسرة'], en: ['Copy an animal movement', 'Walk like friendly robots', 'Invent a secret family move'] },
  'food-rhythm': { ar: ['اوصفوا اللون والرائحة معًا', 'رتّبوا الأطعمة حسب اللون', 'اختاروا اسمًا مضحكًا للطبق'], en: ['Describe the color and smell together', 'Sort foods by color', 'Give the plate a funny name'] },
  'feelings-checkin': { ar: ['اختاروا لونًا يعبّر عن الإحساس', 'ارسموا الإحساس في شكل', 'اختاروا شيئًا يساعد على الهدوء'], en: ['Choose a color for the feeling', 'Draw the feeling as a shape', 'Choose something that helps you feel calm'] },
  'calm-evening': { ar: ['اسمعوا صوتًا هادئًا وخمّنوه', 'اختاروا كلمة لطيفة لليوم', 'اهدوا وخدوا نفس براحة سوا'], en: ['Listen and guess a gentle sound', 'Choose a kind word for today', 'Take three slow breaths together'] },
  'family-connection': { ar: ['مثّلوا ذكرى مضحكة', 'قولوا مجاملة لكل شخص', 'اخترعوا تحية أسرية جديدة'], en: ['Act out a funny memory', 'Give everyone a kind compliment', 'Invent a new family greeting'] },
  independence: { ar: ['رتّبوا ٣ أشياء في مكانها', 'اختاروا مهمة صغيرة للغد', 'علّموا بعض خطوة جديدة'], en: ['Put three things in their place', 'Choose one small task for tomorrow', 'Teach each other one new step'] },
};

export const ParentChildActivityGuide: React.FC<ParentChildActivityGuideProps> = ({ activity, language, ageMonths, onClose, onComplete }) => {
  const isEn = language === 'en';
  const basePlan = (isEn ? ENGLISH_PLANS[activity.id] : PLANS[activity.id]) ?? (isEn ? ENGLISH_PLANS['family-connection'] : PLANS['family-connection']);
  const plan = activity.id === 'sensory-play' && ageMonths !== null && ageMonths < 18
    ? {
        ...basePlan,
        materials: isEn ? ['A large, securely held soft fabric', 'Direct adult supervision'] : ['قماش كبير وناعم يمسكه ولي الأمر بإحكام', 'إشراف مباشر طوال الوقت'],
        steps: isEn
          ? [
              { title: 'Connect face to face', prompt: 'Hold your baby comfortably and let them notice your face, voice and the soft fabric held securely by you.' },
              { title: 'Explore one sensation', prompt: 'Briefly describe the fabric as soft or smooth while keeping it in your hand. Do not leave any material with the baby.' },
              { title: 'Follow their cues', prompt: 'Pause when your baby looks away, becomes unsettled or needs a break. A smile or calm moment is enough.' },
            ]
          : [
              { title: 'ابدأوا بالتواصل', prompt: 'احملوا طفلكم براحة وخلوه يلاحظ وشّكم وصوتكم والقماش الناعم اللي ماسكينه بإحكام.' },
              { title: 'اكتشفوا إحساسًا واحدًا', prompt: 'اوصفوا القماش بكلمة زي ناعم أو أملس وهو في إيد ولي الأمر فقط، وما تسيبوش أي خامة مع الرضيع.' },
              { title: 'اتبعوا إشاراته', prompt: 'وقفوا لو بص بعيد أو اتضايق أو احتاج راحة. ابتسامة أو لحظة هدوء كفاية.' },
            ],
      }
    : activity.id === 'sensory-play' && ageMonths !== null && ageMonths < 36
      ? {
          ...basePlan,
          materials: isEn ? ['One large, sturdy texture with no detachable parts', 'Direct adult supervision'] : ['خامة واحدة كبيرة ومتينة من غير أجزاء قابلة للفصل', 'إشراف مباشر وقريب'],
          steps: isEn
            ? [
                { title: 'Choose one safe texture', prompt: 'Offer one large, sturdy material that cannot break into small pieces. Stay within arm’s reach.' },
                { title: 'Explore together', prompt: 'Touch the material together and use simple words such as soft, smooth or rough.' },
                { title: 'Let your child decide', prompt: 'Offer to continue or finish. Stop if your child loses interest or puts the material in their mouth.' },
              ]
            : [
                { title: 'اختاروا خامة آمنة واحدة', prompt: 'استخدموا خامة كبيرة ومتينة لا تتفتت ولا تحتوي على أجزاء صغيرة، وابقوا في متناول إيد طفلكم.' },
                { title: 'اكتشفوا سوا', prompt: 'المسوا الخامة معًا واستخدموا كلمات بسيطة زي ناعم أو أملس أو خشن.' },
                { title: 'سيبوا له الاختيار', prompt: 'اعرضوا تكملوا أو تنهوا النشاط، ووقفوا لو فقد اهتمامه أو حاول يحط الخامة في فمه.' },
              ],
        }
      : basePlan;
  const [step, setStep] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [reflectionNote, setReflectionNote] = useState('');
  const [chosenChallenge, setChosenChallenge] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundUnavailable, setSoundUnavailable] = useState(false);
  const elapsedBaseRef = useRef(0);
  const elapsedStretchStartRef = useRef<number | null>(null);
  const [childResponse, setChildResponse] = useState<GuidedActivity['childResponse']>();
  const [saveFailed, setSaveFailed] = useState(false);
  // حبس تركيز + Escape + رجوع التركيز للي فتح، بنفس خطاف نكبر الموحّد.
  const dialogRef = useNekbaarDialogFocus<HTMLDivElement>({ open: true, onEscape: onClose });
  const cueContextRef = useRef<AudioContext | null>(null);
  // نغمة واحدة بس: دوسة جديدة أو قفل النشاط يقفل اللي قبلها.
  useEffect(() => () => {
    const ctx = cueContextRef.current;
    cueContextRef.current = null;
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
  }, []);

  const playCue = (force = false): boolean => {
    if ((!soundEnabled && !force) || typeof window === 'undefined' || !('AudioContext' in window)) return false;
    // صوت واحد: نغمة النشاط توقف أي وسائط/قراءة شغالة.
    document.querySelectorAll<HTMLMediaElement>('video, audio').forEach((media) => media.pause());
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    try {
      const previous = cueContextRef.current;
      if (previous && previous.state !== 'closed') void previous.close().catch(() => undefined);
      const audio = new window.AudioContext();
      cueContextRef.current = audio;
      // سياق موقوف = صوت مش مسموع؛ ما نقولش إنه اشتغل.
      if (audio.state === 'suspended') {
        void audio.resume().catch(() => undefined);
        void audio.close().catch(() => undefined);
        return false;
      }
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(660, audio.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(880, audio.currentTime + 0.09);
      gain.gain.setValueAtTime(0.0001, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08, audio.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.18);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.19);
      oscillator.onended = () => { if (cueContextRef.current === audio) cueContextRef.current = null; void audio.close().catch(() => undefined); };
      return true;
    } catch {
      // Sound is optional; the activity remains fully usable if audio is unavailable.
      return false;
    }
  };
  const baseChallenges = PLAY_CHALLENGES[activity.id] ?? PLAY_CHALLENGES['family-connection'];
  const ageChallenges = activity.id === 'sensory-play' && ageMonths !== null && ageMonths < 18
    ? {
        ar: ['لاحظوا لونًا أو شكلًا واضحًا معًا', 'المسوا قماشًا كبيرًا مثبتًا وسمّوا ملمسه', 'قلّدوا صوتًا لطيفًا بالتبادل'],
        en: ['Notice one clear color or shape together', 'Touch a large, securely held fabric and name its texture', 'Take turns copying a gentle sound'],
      }
    : activity.id === 'sensory-play' && ageMonths !== null && ageMonths < 36
      ? {
          ar: ['اختاروا بين لونين واضحين', 'المسوا خامة كبيرة ومتينة معًا', 'سمّوا ملمسًا واحدًا وكرروه في لعبة'],
          en: ['Choose between two clear colors', 'Explore one large, sturdy texture together', 'Name one texture and turn it into a simple game'],
        }
      : baseChallenges;
  const challenges = ageChallenges;
  const ageGuidance = ageMonths === null
    ? (isEn ? 'Choose materials and movements that match your child’s abilities. Stay nearby and adapt whenever needed.' : 'اختاروا الخامات والحركات حسب قدرة طفلك، وكونوا قريبين منه وعدّلوا النشاط وقت الحاجة.')
    : ageMonths < 18
      ? (isEn ? 'For babies: keep the activity face-to-face and sensory. Use only large, securely held materials; no loose objects or small parts. Keep direct adult supervision throughout.' : 'للرضّع: خلّوا النشاط تواصل بصري وحسي مع ولي الأمر. استخدموا خامات كبيرة وممسوكة بإحكام فقط؛ ممنوع القطع الصغيرة أو الأشياء السائبة، مع إشراف مباشر طوال الوقت.')
      : ageMonths < 36
        ? (isEn ? 'For toddlers: use large, sturdy materials only, avoid detachable or swallowable pieces, and keep close adult supervision.' : 'للأطفال الصغيرين: استخدموا خامات كبيرة ومتينة فقط، وابعدوا أي قطع قابلة للفصل أو البلع، مع إشراف قريب ومباشر.')
        : ageMonths < 72
          ? (isEn ? 'For preschoolers: offer two clear choices, keep steps short, and let your child lead without pressure.' : 'لأطفال ما قبل المدرسة: اعرضوا اختيارين واضحين، وخطوات قصيرة، وسيبوا طفلك يقود التجربة من غير ضغط.')
          : (isEn ? 'For school-age children: invite planning and choice, then let them take the lead while you stay available.' : 'للأطفال في سن المدرسة: شجّعوا التخطيط والاختيار، وسيبوا طفلك يقود التجربة مع بقائكم قريبين للمساندة.');
  const foodSafetyNote = activity.id === 'food-rhythm'
    ? (isEn ? 'Food activity: use only foods and textures already known to be suitable for your child. An adult handles preparation; never leave a child eating unattended.' : 'تنبيه وقت الطعام: استخدموا أطعمة وقوامًا سبق التأكد من مناسبتها لطفلك. ولي الأمر يتولى التحضير، ولا تتركوا الطفل يأكل من غير إشراف.')
    : null;

  const savingRef = useRef(false);
  const activityGenerationRef = useRef(0);
  const activityIdentity = `${activity.id}:${activity.title.slice(0, 160)}:${activity.topic.slice(0, 80)}:${ageMonths ?? 'unknown'}:${language}`;
  const [previousActivityIdentity, setPreviousActivityIdentity] = useState(activityIdentity);
  // تصفير قبل الرسم: ملاحظة/حفظ نشاط سابق ما يبانش لحظة على نشاط جديد.
  if (previousActivityIdentity !== activityIdentity) {
    setPreviousActivityIdentity(activityIdentity);
    setSaving(false);
    setStep(0);
    setElapsed(0);
    setReflectionNote('');
    setChosenChallenge('');
    setChildResponse(undefined);
    setSaved(false);
    setSaveFailed(false);
    // موافقة صوت نشاط/طفل سابق ما تتورّثش للنشاط الجديد.
    setSoundEnabled(false);
    setSoundUnavailable(false);
  }
  useEffect(() => {
    activityGenerationRef.current += 1;
    savingRef.current = false;
    elapsedBaseRef.current = 0;
    elapsedStretchStartRef.current = document.visibilityState === 'hidden' ? null : Date.now();
  }, [activityIdentity]);

  useEffect(() => {
    const currentElapsed = () => Math.min(
      4 * 60 * 60,
      elapsedBaseRef.current + (elapsedStretchStartRef.current === null
        ? 0
        : Math.floor((Date.now() - elapsedStretchStartRef.current) / 1000)),
    );
    if (saved) {
      elapsedBaseRef.current = currentElapsed();
      elapsedStretchStartRef.current = null;
      setElapsed(elapsedBaseRef.current);
      return;
    }
    // وقت النشاط الظاهر بس: زمن التبويب المخفي ما يتحسبش لحظة عائلية.
    if (elapsedStretchStartRef.current === null && document.visibilityState !== 'hidden') {
      elapsedStretchStartRef.current = Date.now();
    }
    const timer = window.setInterval(() => setElapsed(currentElapsed()), 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        elapsedBaseRef.current = currentElapsed();
        elapsedStretchStartRef.current = null;
        setElapsed(elapsedBaseRef.current);
      } else if (elapsedStretchStartRef.current === null) {
        elapsedStretchStartRef.current = Date.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [saved, activityIdentity]);

  const finish = async () => {
    if (savingRef.current || saved) return;
    savingRef.current = true;
    const generation = activityGenerationRef.current;
    setSaving(true);
    setSaveFailed(false);
    try {
      const currentElapsed = Math.min(4 * 60 * 60, elapsedBaseRef.current + (elapsedStretchStartRef.current === null ? 0 : Math.floor((Date.now() - elapsedStretchStartRef.current) / 1000)));
      const ok = await onComplete({ ...activity, durationMinutes: Math.min(240, Math.max(1, Math.round(currentElapsed / 60))), reflectionNote: reflectionNote.trim() || undefined, chosenChallenge: chosenChallenge || undefined, childResponse });
      // نتيجة نشاط سابق ما تعلّمش النشاط الحالي إنه اتحفظ.
      if (generation !== activityGenerationRef.current) return;
      if (ok) setSaved(true); else setSaveFailed(true);
    } catch {
      if (generation === activityGenerationRef.current) setSaveFailed(true);
    } finally {
      if (generation === activityGenerationRef.current) {
        savingRef.current = false;
        setSaving(false);
      }
    }
  };

  return (
    <div ref={dialogRef} tabIndex={-1} className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="nekbaar-guided-activity-title" dir={isEn ? 'ltr' : 'rtl'}>
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] border border-white/15 bg-[#F8FCFB] p-4 text-slate-900 shadow-2xl dark:bg-[#10212A] dark:text-white sm:rounded-[2rem] sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 basis-48">
            <span className="text-[11px] font-black tracking-widest text-teal-700 dark:text-teal-300">{isEn ? 'PARENT + CHILD MODE' : 'وقت حلو مع طفلك'}</span>
            <h2 id="nekbaar-guided-activity-title" className="mt-1 break-words text-lg font-black leading-snug">{activity.title.slice(0, 160)}</h2>
          </div>
          <button type="button" onClick={() => { if (soundEnabled) { setSoundEnabled(false); setSoundUnavailable(false); } else { const heard = playCue(true); setSoundEnabled(heard); setSoundUnavailable(!heard); } }} aria-pressed={soundEnabled} aria-label={isEn ? 'Toggle sound effects' : 'تشغيل أو إيقاف صوت التفاعل'} className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${soundEnabled ? 'bg-teal-600 text-white' : 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-white'}`}><span aria-hidden="true">{soundEnabled ? '🔊' : '🔈'}</span></button>
          <button type="button" onClick={onClose} aria-label={isEn ? 'Close activity' : 'إغلاق النشاط'} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-slate-200 text-slate-700 transition motion-safe:hover:rotate-90 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 dark:bg-white/10 dark:text-white"><X size={19} /></button>
        </div>
        {soundUnavailable && !saved && (
          <p role="status" className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            {isEn ? 'Sound is not available on this device right now — the activity works without it.' : 'الصوت مش متاح على الجهاز ده دلوقتي، والنشاط شغال من غيره عادي.'}
          </p>
        )}
        {saved ? (
          <div className="space-y-4 py-8 text-center">
            <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300"><CheckCircle2 size={42} /></div>
            <h3 className="text-xl font-black">{isEn ? 'A real moment, saved!' : 'لحظة حلوة اتحفظت!'}</h3>
            <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">{isEn ? 'This shared activity is now part of your child’s timeline.' : 'حفظنا التجربة دي في ملف طفلك، وتقدروا ترجعولها وقت ما تحبوا.'}</p>
            <button type="button" onClick={onClose} className="min-h-12 w-full rounded-2xl bg-teal-600 px-4 py-3 text-sm font-black text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2">{isEn ? 'Back to our day' : 'نرجع ليومنا'}</button>
          </div>
        ) : (
          <>
            <div className="mb-4 grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-teal-50 p-3 dark:bg-teal-400/10"><span className="text-[12px] font-bold text-teal-800 dark:text-teal-200">{isEn ? 'TIME TOGETHER' : 'وقت التجربة'}</span><p className="mt-1 flex items-center gap-1.5 text-lg font-black tabular-nums"><Clock3 size={17} /> {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</p></div>
              <div className="rounded-2xl bg-teal-50 p-3 dark:bg-teal-400/10"><span className="text-[12px] font-bold text-teal-800 dark:text-teal-200">{isEn ? 'SUGGESTED TIME' : 'الوقت المقترح'}</span><p className="mt-1 text-lg font-black">{plan.minutes} {isEn ? 'min' : 'دقيقة'}</p></div>
            </div>
            <div className="mb-4 rounded-2xl border border-teal-200 bg-teal-50/70 p-3 dark:border-teal-300/15 dark:bg-teal-400/10">
              <p className="text-[11px] font-black text-teal-950 dark:text-teal-100">{isEn ? 'Made for your child’s age' : 'النشاط مناسب لسن طفلك'}</p>
              <p className="mt-1 text-xs leading-6 text-teal-900 dark:text-teal-100">{ageGuidance}</p>
              {foodSafetyNote && <p className="mt-2 border-t border-teal-200 pt-2 text-xs leading-6 text-teal-900 dark:border-white/10 dark:text-teal-100">{foodSafetyNote}</p>}
            </div>
            <div className="mb-4 rounded-2xl border border-slate-200 p-3 dark:border-white/10">
              <p className="mb-2 text-xs font-black">{isEn ? 'Get these ready' : 'جهّزوا مع بعض'}</p>
              <div className="flex flex-wrap gap-2">{plan.materials.map((item) => <span key={item} className="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold dark:bg-white/10">{item}</span>)}</div>
            </div>
            <div className="mb-3 flex items-center justify-between"><span className="text-xs font-black">{isEn ? 'Do it together, step by step' : 'يلا نعملها خطوة خطوة'}</span><span className="text-[11px] font-black text-teal-700 dark:text-teal-300">{step + 1}/{plan.steps.length}</span></div>
            <div className="mb-4 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={plan.steps.length} aria-valuenow={step + 1} aria-label={isEn ? `Step ${step + 1} of ${plan.steps.length}` : `الخطوة ${step + 1} من ${plan.steps.length}`}>{plan.steps.map((item, index) => <div key={item.title} className={`h-1.5 flex-1 rounded-full transition-colors ${index <= step ? 'bg-teal-500' : 'bg-slate-200 dark:bg-white/10'}`} />)}</div>
            <div className="min-h-[170px] rounded-[1.5rem] bg-gradient-to-br from-[#0D4850] to-[#174A69] p-5 text-white shadow-lg">
              <span className="text-3xl">{['🤝', '🌱', '✨'][step]}</span>
              <h3 className="mt-3 text-xl font-black">{plan.steps[step].title}</h3>
              <p className="mt-2 text-sm leading-7 text-white/85">{plan.steps[step].prompt}</p>
            </div>
            {step === 1 && (
              <section className="mt-3 rounded-2xl border border-teal-200 bg-teal-50/80 p-3 dark:border-teal-300/15 dark:bg-teal-400/10" aria-label={isEn ? 'Choose a mini game' : 'اختاروا تحديًا صغيرًا'}>
                <div className="mb-2 flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-teal-200 text-lg dark:bg-teal-300/15">🎲</span>
                  <div>
                    <p className="text-xs font-black text-teal-950 dark:text-teal-100">{isEn ? 'Pick a playful mini-challenge' : 'اختاروا لعبة صغيرة'}</p>
                    <p className="text-[12px] text-teal-800 dark:text-teal-200">{isEn ? 'No right or wrong answers — just do it together.' : 'مفيش صح وغلط.. اختاروا اللي يعجبكم وجربوه سوا.'}</p>
                  </div>
                </div>
                <div className="grid gap-2">
                  {(isEn ? challenges.en : challenges.ar).map((challenge, index) => (
                    <button key={challenge} type="button" aria-pressed={chosenChallenge === challenge} onClick={() => { setChosenChallenge(challenge); playCue(); }} className={`min-h-11 rounded-xl border px-3 py-2 text-start text-xs font-bold transition ${chosenChallenge === challenge ? 'border-teal-700 bg-teal-200 text-teal-950 dark:bg-teal-300/20 dark:text-white' : 'border-teal-200 bg-white/80 text-slate-700 hover:border-teal-400 dark:border-white/10 dark:bg-white/5 dark:text-slate-100'}`}>
                      <span className="me-2 inline-grid h-6 w-6 place-items-center rounded-lg bg-teal-100 text-[11px] font-black text-teal-800 dark:bg-white/10 dark:text-teal-100">{index + 1}</span>{challenge}
                    </button>
                  ))}
                </div>
                {chosenChallenge && <p aria-live="polite" className="mt-2 rounded-xl bg-white/80 px-3 py-2 text-[11px] font-black text-teal-900 dark:bg-white/10 dark:text-teal-100">{isEn ? 'Your mission:' : 'مهمتكم:'} {chosenChallenge} ✨</p>}
              </section>
            )}
            {step === plan.steps.length - 1 && (
              <fieldset className="mt-3 rounded-2xl border border-teal-200 bg-teal-50/70 p-3 dark:border-teal-300/15 dark:bg-teal-400/10">
                <legend className="px-1 text-[11px] font-black text-teal-950 dark:text-teal-100">{isEn ? 'How did your child respond?' : 'طفلك انبسط بالتجربة؟'}</legend>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {([
                    ['loved', isEn ? 'Loved it 😍' : 'انبسط جدًا 😍'],
                    ['okay', isEn ? 'Enjoyed it 🙂' : 'انبسط 🙂'],
                    ['not_interested', isEn ? 'Not interested 😶' : 'مش مهتم دلوقتي 😶'],
                    ['repeat', isEn ? 'Wants it again 🔁' : 'عايز يكررها 🔁'],
                  ] as const).map(([value, label]) => (
                    <button key={value} type="button" aria-pressed={childResponse === value} onClick={() => setChildResponse(value)} className={`min-h-11 rounded-xl border px-2 py-2 text-[11px] font-black transition ${childResponse === value ? 'border-teal-600 bg-teal-100 text-teal-950 dark:bg-teal-300/20 dark:text-white' : 'border-teal-200 bg-white/80 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-100'}`}>{label}</button>
                  ))}
                </div>
              </fieldset>
            )}
            {step === plan.steps.length - 1 && (
              <label className="mt-3 block">
                <span className="mb-1.5 block text-[11px] font-black text-slate-700 dark:text-slate-200">{isEn ? 'A note about this moment (optional)' : 'اكتبوا ملاحظة عن اللحظة (اختياري)'}</span>
                <textarea
                  value={reflectionNote}
                  onChange={(event) => setReflectionNote(event.target.value)}
                  rows={2}
                  maxLength={400}
                  placeholder={isEn ? 'What did your child enjoy or discover?' : 'إيه اللي استمتع بيه طفلك أو اكتشفه؟'}
                  className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/40 dark:border-white/10 dark:bg-white/5"
                />
              </label>
            )}
            <div className="mt-4 flex gap-2">
              <button type="button" aria-label={isEn ? 'Previous step' : 'الخطوة اللي فاتت'} aria-disabled={step === 0} onClick={() => { if (step > 0) setStep((value) => Math.max(0, value - 1)); }} className="grid min-h-12 w-12 shrink-0 place-items-center rounded-xl border border-slate-200 aria-disabled:opacity-30 aria-disabled:cursor-default dark:border-white/10">{isEn ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}</button>
              {step < plan.steps.length - 1 ? <button type="button" onClick={() => { setStep((value) => Math.min(plan.steps.length - 1, value + 1)); playCue(); }} className="min-h-12 flex-1 rounded-xl bg-teal-600 px-4 py-3 text-sm font-black text-white transition hover:bg-teal-500">{isEn ? 'Next step →' : 'خلصنا الخطوة.. نكمل ←'}</button> : <button type="button" aria-disabled={saving} aria-busy={saving} onClick={() => void finish()} className="min-h-12 flex-1 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-black text-white transition hover:bg-emerald-500 aria-disabled:opacity-60 aria-disabled:cursor-default">{saving ? (isEn ? 'Saving…' : 'جارٍ حفظ اللحظة…') : (isEn ? 'We did it — save our moment ✓' : 'خلصنا.. سجّلوا اللحظة دي ✓')}</button>}
            </div>
            {saveFailed && <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-bold leading-6 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{isEn ? 'We could not save this moment yet. Your note is still here — please try again.' : 'لسه ما اتحفظتش اللحظة، وملاحظتكم موجودة هنا. جرّبوا مرة تانية.'}</p>}
            <p className="mt-3 text-center text-[12px] leading-5 text-slate-500 dark:text-slate-400">{plan.reflection}</p>
          </>
        )}
      </div>
    </div>
  );
};
