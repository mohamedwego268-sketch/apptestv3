import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ChildProfile,
  LanguageCode,
  calculateChildAge,
  locText,
  sanitizeUserText,
} from '../domain/familySpaceCore';
import { PrimaryCtaButton } from './DesignSystem';
import {
  NekbaarAgentAvatar,
  NekbaarAgentDuo,
  NekbaarAgentMoment,
  NekbaarAgentMood,
  NekbaarAgentProfile,
  useNekbaarAgentProfile,
} from './NekbaarAgentAvatar';
import {
  NekbaarAgentReply,
  NekbaarAgentRole,
  NekbaarAgentTopic,
  generateLocalReply,
  nekbaarFirstName,
  shouldHideUserBubble,
} from '../services/nekbaarAgent';

/** توافق مع الاستدعاءات الحالية في App/المودالز — بيتحول لموضوع بداية. */
export type AiModelId = 'consultant' | 'planner' | 'behavior';

const MODEL_TO_TOPIC: Record<AiModelId, NekbaarAgentTopic> = {
  consultant: 'today',
  planner: 'routine',
  behavior: 'behavior',
};

interface AiAssistantSectionProps {
  kids: ChildProfile[];
  parentName: string;
  city: string;
  language: LanguageCode;
  darkMode?: boolean;
  initialModelId?: AiModelId;
  initialHistoryOpen?: boolean;
  onAddSuggestedRoutineTask: (taskName: string, timeStr: string, kidId: number | null) => void;
  onShowToast: (msg: string) => void;
}

interface ChatMessage {
  id: number;
  sender: 'user' | 'agent';
  text: string;
  reply?: NekbaarAgentReply;
}

const ROLES: Array<{ id: NekbaarAgentRole; emoji: string; ar: string; en: string }> = [
  { id: 'mother', emoji: '🌸', ar: 'أنا ماما', en: "I'm Mum" },
  { id: 'father', emoji: '🌿', ar: 'أنا بابا', en: "I'm Dad" },
  { id: 'child', emoji: '🎈', ar: 'أنا طفل', en: "I'm a child" },
];

const QUICK_CHIPS: Record<NekbaarAgentRole, Array<{ topic: NekbaarAgentTopic; ar: string; en: string }>> = {
  mother: [
    { topic: 'today', ar: '💛 النهاردة محتاج إيه؟', en: '💛 What does today need?' },
    { topic: 'routine', ar: '🌙 روتين نوم هادي', en: '🌙 Calm bedtime routine' },
    { topic: 'health', ar: '🩺 صحة عامة', en: '🩺 General wellbeing' },
    { topic: 'store', ar: '🛒 إعادة طلب من المتجر', en: '🛒 Store reorder list' },
    { topic: 'food', ar: '🍱 أكل ولانش بوكس', en: '🍱 Food & lunchbox' },
    { topic: 'learning', ar: '🎨 تعلم باللعب', en: '🎨 Learning through play' },
    { topic: 'potty', ar: '🚽 تدريب الحمام', en: '🚽 Potty training' },
    { topic: 'weaning', ar: '🍼 فطام تدريجي', en: '🍼 Gentle weaning' },
    { topic: 'speech', ar: '💬 كلام ونطق', en: '💬 Speech & words' },
  ],
  father: [
    { topic: 'today', ar: '💛 النهاردة محتاج إيه؟', en: '💛 What does today need?' },
    { topic: 'play', ar: '🧸 نشاط لعب ١٥ دقيقة', en: '🧸 15-minute play idea' },
    { topic: 'routine', ar: '🌙 روتين المساء', en: '🌙 Evening routine' },
    { topic: 'behavior', ar: '💛 تهدئة العصبية والعناد', en: '💛 Calming big feelings' },
    { topic: 'store', ar: '🛒 إيه ناقص للبيت؟', en: "🛒 What's running low?" },
    { topic: 'learning', ar: '🎨 تعلم باللعب', en: '🎨 Learning through play' },
    { topic: 'speech', ar: '💬 كلام ونطق', en: '💬 Speech & words' },
    { topic: 'potty', ar: '🚽 تدريب الحمام', en: '🚽 Potty training' },
  ],
  child: [
    { topic: 'story', ar: '🌙 احكيلي قصة', en: '🌙 Tell me a story' },
    { topic: 'play', ar: '🎈 عايز ألعب', en: '🎈 I want to play' },
    { topic: 'routine', ar: '⭐ روتين قبل النوم', en: '⭐ Bedtime steps' },
    { topic: 'feelings', ar: '💛 أنا حاسس بإيه؟', en: '💛 How do I feel?' },
  ],
};

// memo: خصائص الأب ثابتة المرجع (أطفال/نصوص/دوال مستقرة)، فتوست أو
// سكرول أو ساعة بره ما يعيدوش رسم المحادثة كلها.
export const AiAssistantSection: React.FC<AiAssistantSectionProps> = React.memo(({
  kids,
  parentName,
  language,
  initialModelId = 'consultant',
  onAddSuggestedRoutineTask,
  onShowToast,
}) => {
  const isEn = language === 'en';
  // بداية محايدة: مفيش دور مفترض بصمت (لا ماما ولا غيرها) لحد ما اللي بيكلم يختار بنفسه.
  const [role, setRole] = useState<NekbaarAgentRole | null>(null);
  const [selectedKidId, setSelectedKidId] = useState<number>(kids[0]?.id || 0);
  // من غير fallback صامت لأول طفل: لو المختار اتحذف/اتبدّل، الإرسال
  // والإضافة يقفوا لحظة لحد ما تأثير المزامنة يبدأ محادثة نضيفة بالجديد.
  const selectedKid = kids.find((k) => k.id === selectedKidId);
  const kidAge = selectedKid ? calculateChildAge(selectedKid.birth, language) : null;
  const displayParentName = locText(parentName, language);
  const displayKidName = selectedKid
    ? locText(selectedKid.name, language)
    : isEn ? 'your child' : 'طفلك';
  // بصمة هوية المحادثة: تبديل حساب/أسرة أو تعديل اسم الطفل واهتماماته
  // من بره ما يسيبش ردودًا قديمة باسم أو سياق ما عادش الحالي.
  const identitySignatureFor = (kid: ChildProfile | undefined) =>
    JSON.stringify([
      parentName,
      kid?.id ?? null,
      kid?.name ?? null,
      kid?.birth ?? null,
      kid?.gender ?? null,
      kid?.interests ?? null,
    ]);
  const identitySignature = identitySignatureFor(selectedKid);

  // السياق بيتبني بس لدور مختار فعلًا — مفيش رد مخصص قبل الاختيار.
  const contextFor = (
    forRole: NekbaarAgentRole,
    kid: ChildProfile | undefined = selectedKid,
  ) => ({
    role: forRole,
    language: (isEn ? 'en' : 'ar') as 'ar' | 'en',
    parentName: nekbaarFirstName(displayParentName) || displayParentName,
    childName: (kid ? nekbaarFirstName(locText(kid.name, language)) : undefined) || displayKidName,
    // العمر والاهتمامات من نفس الطفل اللي الاسم منه — مش من اختيار قديم.
    childAgeLabel: kid ? calculateChildAge(kid.birth, language).label : undefined,
    childInterests: kid ? locText(kid.interests, language) : undefined,
    // جنس/عمر الطفل المختار نفسه لضبط الضمائر والفئة العمرية بس —
    // لا عنوان ولا مدرسة ولا ملاحظات صحية بتعدي للوكيل أصلًا.
    childGender: kid?.gender,
    childAgeYears: kid ? calculateChildAge(kid.birth, language).years : undefined,
  });

  const nextIdRef = useRef(1);
  const nextId = () => nextIdRef.current++;

  /**
   * أول نظرة هادية: ترحيب ودعوة لاختيار بداية واحدة، من غير كارت خطوة
   * تلقائي. الخطوة بتظهر بس لو الدخول كان مقصودًا لموضوع معين
   * (تنظيم اليوم/السلوك من الدرج) فما نضيّعش قصد اللي فتح.
   */
  const greeting = (
    forRole: NekbaarAgentRole,
    kid: ChildProfile | undefined = selectedKid,
    withStep = false,
  ): ChatMessage => {
    // الاسم الأول بس في الترحيب — الاسم الكامل ما يظهرش في الفقاعات.
    const kidName = (kid ? nekbaarFirstName(locText(kid.name, language)) : undefined)
      || nekbaarFirstName(displayKidName) || displayKidName;
    const reply = withStep
      ? generateLocalReply({
          message: '',
          topicHint: MODEL_TO_TOPIC[initialModelId],
          context: contextFor(forRole, kid),
        })
      : undefined;
    const hello =
      forRole === 'child'
        ? isEn
          ? `Hi ${kidName}! 🎈 I'm Nekbaar's helper, not a real person — keep Mum or Dad beside you, and pick a story or a game below.`
          : `أهلًا ${kidName}! 🎈 أنا مساعد نكبر، مش شخص حقيقي — خلّي ماما أو بابا جنبك، واختار قصة أو لعبة من اللي تحت.`
        : forRole === 'mother'
          ? isEn
            ? `Hello ${displayParentName} 💛 You're doing a lot, and it shows. Pick one starting point for ${kidName} today, and I'll narrow it to one small step.`
            : `أهلًا ${displayParentName} 💛 إنتِ بتعملي كتير وده باين. اختاري بداية واحدة تناسب ${kidName} النهاردة، وأنا أضيّقها لخطوة صغيرة.`
          : isEn
            ? `Hello ${displayParentName} 💛 Being present like this matters. Pick one starting point for ${kidName} today, and we'll make it one small step together.`
            : `أهلًا ${displayParentName} 💛 وجودك واهتمامك بيفرقوا فعلًا. اختار بداية واحدة تناسب ${kidName} النهاردة، ونخليها خطوة صغيرة سوا.`;
    return { id: nextId(), sender: 'agent', text: hello, reply };
  };

  /** ترحيب محايد قبل اختيار الدور — بيطلب الاختيار، وبيحافظ على سلامة الطفل من أول سطر. */
  const neutralGreeting = (): ChatMessage => ({
    id: nextId(),
    sender: 'agent',
    text: isEn
      ? "Hello everyone 💛 I'm Nekbaar's helper, not a real person. Before we start: who's chatting? Choose above — and if you're a child, keep Mum or Dad beside you."
      : 'أهلًا بيكم 💛 أنا مساعد نكبر، مش شخص حقيقي. قبل ما نبدأ: مين بيكلمني؟ اختاروا من اللي فوق — ولو طفل بيكلمني، خلّي ماما أو بابا جنبك.',
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => [neutralGreeting()]);
  // أقفال فورية: حالة React لوحدها ممكن تتأخر لحظة عن ضغطة تانية.
  const thinkingRef = useRef(false);
  const addedMessageIdsRef = useRef<Set<number>>(new Set());
  // حالة بصرية حية: ترحيب في الأول، تفكير لحظة قبل الرد، احتفال عند إضافة خطوة.
  const [mood, setMood] = useState<NekbaarAgentMood>('welcome');
  const [thinking, setThinking] = useState(false);
  // الحركة من المصدر الموحد بس عشان إيقافها هنا يسري على التطبيق كله
  // (وبره الـProvider الـhook نفسه بيقرأ نفس المصدر). بناخد الحركة فقط:
  // سياق صاحب الحساب — أم أو غيرها — ما بيفرضش دورًا جوه المساعد أبدًا،
  // الدور اختيار اللي بيكلم بنفسه من الأزرار اللي تحت.
  const { motionEnabled, toggleMotionEnabled } = useNekbaarAgentProfile();
  const timersRef = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => {
    // المؤقت اللي خلص يتشال من القايمة — محادثة طويلة ما تكدّسش
    // معرّفات ميتة في الذاكرة لحد ما المحادثة تتصفّر أو تتقفل.
    const timer = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== timer);
      fn();
    }, ms);
    timersRef.current.push(timer);
  };
  const scrollFrameRef = useRef<number | null>(null);
  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    // إطار سكرول معلّق من محادثة اتصفّرت/اتقفلت ما يزوّقش الجديدة.
    if (scrollFrameRef.current !== null) {
      cancelAnimationFrame(scrollFrameRef.current);
      scrollFrameRef.current = null;
    }
  };
  useEffect(() => {
    // نجوم الترحيب تهدى بعد شوية وتسيب التنفس الهادي بس.
    later(() => setMood((m) => (m === 'welcome' ? 'idle' : m)), 3600);
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const toggleMotion = () => toggleMotionEnabled?.();
  // شخصية الأفاتار بتتبع الدور المختار فورًا، وقبل الاختيار تفضل محايدة.
  const avatarProfile: NekbaarAgentProfile = role ?? 'neutral';
  const [input, setInput] = useState('');
  const [showMoreChips, setShowMoreChips] = useState(false);
  const [addedMessageIds, setAddedMessageIds] = useState<ReadonlySet<number>>(new Set());
  const listRef = useRef<HTMLDivElement>(null);
  const inputId = useId();
  const roleButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const scrollToEnd = () => {
    if (scrollFrameRef.current !== null) cancelAnimationFrame(scrollFrameRef.current);
    scrollFrameRef.current = requestAnimationFrame(() => {
      scrollFrameRef.current = null;
      const reduceMotion = !motionEnabled || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  };

  const resetConversation = (
    forRole: NekbaarAgentRole | null,
    kid: ChildProfile | undefined = selectedKid,
    withStep = false,
  ) => {
    clearTimers();
    thinkingRef.current = false;
    addedMessageIdsRef.current = new Set();
    setThinking(false);
    setMood('welcome');
    later(() => setMood((m) => (m === 'welcome' ? 'idle' : m)), 3600);
    setMessages([forRole ? greeting(forRole, kid, withStep) : neutralGreeting()]);
    setInput('');
    setShowMoreChips(false);
    setAddedMessageIds(new Set());
  };

  const chooseRole = (next: NekbaarAgentRole) => {
    if (next === role) return;
    // أول اختيار بس: لو الدخول كان لموضوع مقصود (تنظيم/سلوك) الخطوة تظهر دلوقتي بالدور الصح.
    const firstChoice = role === null;
    setRole(next);
    resetConversation(next, selectedKid, firstChoice && initialModelId !== 'consultant');
  };

  const onRoleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const nextKey = isEn ? 'ArrowRight' : 'ArrowLeft';
    const previousKey = isEn ? 'ArrowLeft' : 'ArrowRight';
    let nextIndex: number | null = null;
    if (event.key === nextKey || event.key === 'ArrowDown') nextIndex = (index + 1) % ROLES.length;
    if (event.key === previousKey || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + ROLES.length) % ROLES.length;
    }
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = ROLES.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    chooseRole(ROLES[nextIndex].id);
    roleButtonRefs.current[nextIndex]?.focus();
  };

  // الطفل المختار اتحذف/اتبدّل من بره: ما نكمّلش محادثة عنه ولا نخمّن
  // أول طفل بصمت — نزامن الاختيار ونبدأ نضيف بالاسم الجديد.
  useEffect(() => {
    if (!kids.length) {
      if (selectedKidId !== 0) setSelectedKidId(0);
      return;
    }
    if (!kids.some((k) => k.id === selectedKidId)) {
      const nextKid = kids[0];
      setSelectedKidId(nextKid.id);
      resetConversation(role, nextKid);
    }
    // resetConversation/displayKidName بيتجددوا كل رسم؛ المزامنة على تغيّر القايمة بس.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kids, selectedKidId]);

  // قصد جديد من الدرج والمساعد مفتوح أصلًا: نبدأ نضيف عشان الخطوة
  // المقصودة تظهر بعد اختيار الدور، مش تفضل نية قديمة معلّقة.
  const prevInitialModelRef = useRef(initialModelId);
  useEffect(() => {
    if (prevInitialModelRef.current === initialModelId) return;
    prevInitialModelRef.current = initialModelId;
    setRole(null);
    resetConversation(null, selectedKid);
    // resetConversation/selectedKid بيتجددوا كل رسم؛ القصد بس هو المحفّز.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialModelId]);

  // تبديل اللغة والمحادثة مفتوحة: ما نخلطش لغتين ولا اسم قديم في نفس الخيط.
  const prevLanguageRef = useRef(language);
  useEffect(() => {
    if (prevLanguageRef.current === language) return;
    prevLanguageRef.current = language;
    resetConversation(role, selectedKid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  const identitySignatureRef = useRef(identitySignature);
  useEffect(() => {
    if (identitySignatureRef.current === identitySignature) return;
    identitySignatureRef.current = identitySignature;
    resetConversation(role, selectedKid);
    // resetConversation/selectedKid بيتجددوا كل رسم؛ بصمة الهوية بس هي المحفّز.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identitySignature]);

  const chooseKid = (kidId: number) => {
    if (kidId === selectedKidId) return;
    const kid = kids.find((k) => k.id === kidId);
    if (!kid) return;
    identitySignatureRef.current = identitySignatureFor(kid);
    setSelectedKidId(kidId);
    // المحادثة القديمة كانت عن طفل تاني — نبدأ نضيف باسم الطفل الجديد.
    resetConversation(role, kid);
  };

  const send = (rawText: string, topicHint?: NekbaarAgentTopic) => {
    // من غير دور مختار مفيش إرسال ولا رد — خصوصًا عشان حدود سلامة الطفل تتطبق صح.
    // لحظة التفكير واحدة: ضغطة تانية ما تعملش ردين فوق بعض.
    if (!role || thinkingRef.current) return;
    // طفل مختار مش موجود في القايمة الحالية (حذف/مزامنة): ما نردش عنه.
    if (kids.length > 0 && !selectedKid) return;
    const text = sanitizeUserText(rawText, 500);
    if (!text && !topicHint) return;
    const reply = generateLocalReply({ message: text, topicHint, context: contextFor(role) });
    const userId = nextId();
    const agentId = nextId();
    // ما نعيدش عرض أسرار/بيانات حساسة في فقاعة المستخدم؛ الرد بيشرح السبب بهدوء.
    // عنوان/مدرسة الأهل بيتخفوا كمان حتى لو الرد نفسه عادي.
    const hideUserText = shouldHideUserBubble(text, reply);
    setMessages((prev) => [
      ...prev.slice(-59),
      {
        id: userId,
        sender: 'user',
        text: hideUserText
          ? isEn ? 'Message hidden to protect privacy' : 'رسالة مخفية لحماية الخصوصية'
          : text || rawText,
      },
    ]);
    setInput('');
    // لحظة تفكير بصرية قصيرة قبل الرد المحلي — من غير ادعاء ذكاء حي.
    thinkingRef.current = true;
    setThinking(true);
    setMood('thinking');
    scrollToEnd();
    later(() => {
      thinkingRef.current = false;
      setThinking(false);
      setMood('idle');
      setMessages((prev) => [...prev.slice(-59), { id: agentId, sender: 'agent', text: reply.text, reply }]);
      scrollToEnd();
    }, motionEnabled && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 650 : 60);
  };

  const addStepToRoutine = (messageId: number, reply: NekbaarAgentReply) => {
    if (addedMessageIdsRef.current.has(messageId)) return;
    // الخطوة كانت عن الطفل المختار وقت الرد؛ لو اتحذف/اتبدّل ما تتضافش
    // لطفل تاني ولا لفراغ بصمت.
    if (!selectedKid || role === 'child') return;
    addedMessageIdsRef.current.add(messageId);
    setAddedMessageIds((prev) => new Set(prev).add(messageId));
    onAddSuggestedRoutineTask(`${reply.oneStep} (${displayKidName})`, '07:30 م', selectedKid.id);
    setMood('celebrate');
    later(() => setMood((m) => (m === 'celebrate' ? 'idle' : m)), 2000);
    onShowToast(
      isEn
        ? `✨ Added one step to ${displayKidName}'s Daily Routine!`
        : `✨ ضفنا خطوة واحدة لروتين ${displayKidName} اليومي!`,
    );
  };

  const visibleChips = role
    ? showMoreChips || QUICK_CHIPS[role].length <= 4
      ? QUICK_CHIPS[role]
      : QUICK_CHIPS[role].slice(0, 3)
    : [];

  return (
    <section className={`${role ? 'min-h-[calc(100vh-145px)]' : ''} flex flex-col ${motionEnabled ? '' : 'nk-agent-still'}`} aria-label={isEn ? 'Nekbaar family helper' : 'مساعد نكبر للأسرة'}>
      <div className={`${role ? 'flex-1 min-h-[calc(100vh-155px)]' : ''} rounded-3xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 sm:p-5 flex flex-col gap-3 shadow-sm soft-card-surface relative overflow-hidden`}>
        {/* ترحيب هادي: شخصية صغيرة + سطرين + إفصاح صادق ظاهر */}
        <div className="flex flex-wrap items-center gap-3">
          {/* حضور واحد: وقت التفكير/الاحتفال الجرعة الصغيرة تحت هي اللي
              بتتكلم، فوش الهيدر بيختفي (بنفس مكانه) لحد ما تخلص. */}
          {mood === 'thinking' || mood === 'celebrate' ? (
            <span aria-hidden="true" className="h-16 w-16 shrink-0" />
          ) : role === null ? (
            /* أول انطباع: الشخصيتين معًا لحد ما اللي بيكلمنا يختار دوره بنفسه */
            <NekbaarAgentDuo size={64} mood={mood} lively={mood === 'welcome'} data-testid="ai-welcome-duo" />
          ) : (
            <NekbaarAgentAvatar
              size={64}
              variant="full"
              profile={avatarProfile}
              mood={mood}
              lively={mood === 'welcome'}
              eager
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-base sm:text-lg font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
              {isEn ? 'Nekbaar Helper 💛' : 'مساعد نكبر 💛'}
            </p>
            {role === null && (
              <p className="mt-0.5 text-xs font-semibold leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1]">
                {isEn
                  ? 'One small step for your child’s day — routine, play, food or sleep, without the clutter.'
                  : 'خطوة صغيرة واحدة ليوم طفلكم — روتين أو لعب أو أكل أو نوم، من غير زحمة.'}
              </p>
            )}
            {/* إفصاح واحد ثابت — الترحيب بيقول الباقي، فمفيش تكرار. */}
            <p role="note" className="mt-0.5 text-xs font-bold leading-relaxed text-[#0f766e] dark:text-[#2DD4BF]">
              {isEn
                ? 'Replies are local & experimental on this device — not live AI yet.'
                : 'ردودي محلية وتجريبية على الجهاز — مش ذكاء حي لسه.'}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleMotion}
            aria-pressed={!motionEnabled}
            aria-label={
              motionEnabled
                ? isEn ? 'Pause motion' : 'إيقاف الحركة'
                : isEn ? 'Resume motion' : 'تشغيل الحركة'
            }
            data-testid="ai-motion-toggle"
            className="ms-auto min-h-[44px] shrink-0 rounded-full border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] px-3 py-2 text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] cursor-pointer focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0d9488] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)]"
          >
            {motionEnabled
              ? isEn ? '⏸ Pause motion' : '⏸ إيقاف الحركة'
              : isEn ? '▶ Resume motion' : '▶ تشغيل الحركة'}
          </button>
        </div>

        {/* اختيار الدور + الطفل (لو أكتر من طفل) في سطر واحد هادي */}
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label={isEn ? 'Who is chatting?' : 'مين بيكلم المساعد؟'} className="flex flex-1 min-w-[240px] gap-2">
            {ROLES.map((r, index) => {
              const selected = role === r.id;
              return (
                <button
                  key={r.id}
                  ref={(node) => { roleButtonRefs.current[index] = node; }}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  tabIndex={selected || (role === null && index === 0) ? 0 : -1}
                  data-testid={`ai-role-${r.id}`}
                  onClick={() => chooseRole(r.id)}
                  onKeyDown={(event) => onRoleKeyDown(event, index)}
                  className={`min-h-[44px] flex-1 rounded-full border px-2 py-1.5 text-xs sm:text-sm font-black transition-colors motion-reduce:transition-none cursor-pointer focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0d9488] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)] ${
                    selected
                      ? r.id === 'mother'
                        ? 'bg-[#c2512c] text-white border-[#c2512c]'
                        : 'bg-[#0f766e] text-white border-[#0f766e]'
                      : role === null
                        ? 'bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-dashed border-[#0d9488] hover:border-[#0f766e]'
                        : 'bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646] hover:border-[#0d9488]'
                  }`}
                >
                  <span className="inline-flex items-center justify-center gap-1.5">
                    <NekbaarAgentAvatar size={26} profile={r.id} mood={selected ? 'welcome' : 'idle'} />
                    <span>{isEn ? r.en : r.ar}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {role !== null && kids.length > 1 && (
            <select
              value={selectedKid?.id ?? ''}
              onChange={(e) => chooseKid(Number(e.target.value))}
              aria-label={isEn ? 'Select child' : 'اختيار الطفل'}
              className="min-h-[44px] rounded-full border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] px-3 py-2 text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] cursor-pointer focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0d9488] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)]"
            >
              {!selectedKid && <option value="" disabled>{isEn ? 'Choose a child' : 'اختاروا الطفل'}</option>}
              {kids.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.emoji || '👶'} {locText(k.name, language)} ({calculateChildAge(k.birth, language).label})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* المحادثة */}
        <div ref={listRef} role="log" aria-live="polite" aria-relevant="additions" aria-busy={thinking} aria-label={isEn ? 'Conversation' : 'المحادثة'} tabIndex={0} className={`${role ? 'flex-1 overflow-y-auto' : ''} rounded-2xl px-1 sm:px-3 py-2 focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0d9488] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)]`}>
          <div className="max-w-3xl w-full mx-auto space-y-3">
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div key={msg.id} className={`flex items-end gap-2 ${isUser ? 'flex-row-reverse' : ''}`}>
                  {/* من غير وش جنب كل فقاعة — وش الهيدر/اللحظة هو الحضور الواحد.
                      عمود المحاذاة بيختفي على الموبايل عشان الفقاعة تاخد
                      عرضها كله، ويرجع من الشاشات الأوسع. */}
                  {!isUser && <span aria-hidden="true" className="hidden w-8 shrink-0 sm:block" />}
                  <div
                    className={`max-w-[92%] sm:max-w-[82%] rounded-3xl p-3.5 sm:p-4 space-y-2 shadow-2xs ${
                      isUser
                        ? 'bg-[#0e7490] text-white rounded-ee-lg'
                        : 'bg-[var(--color-control-muted)]/75 dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border border-[var(--color-border)] dark:border-[#1E3646] rounded-es-lg'
                    }`}
                  >
                    <p className="text-sm font-semibold leading-relaxed">{msg.text}</p>
                    {!isUser && msg.reply && (
                      /* الخطوة جزء من نفس الفقاعة — من غير كارت جوه كارت. */
                      <div className="border-t border-[var(--color-border)] dark:border-[#1E3646] pt-2.5 space-y-2">
                        <div className="text-xs font-extrabold text-[#0f766e] dark:text-[#2DD4BF]">
                          {role === 'child'
                            ? isEn ? '⭐ Your one mission' : '⭐ مهمتك الواحدة'
                            : isEn ? '✅ One small step' : '✅ خطوة واحدة صغيرة'}
                        </div>
                        <p className="text-sm font-bold leading-relaxed text-[var(--color-text)] dark:text-[#F8FAFC]">{msg.reply.oneStep}</p>
                        {/* aria-disabled مش disabled: الزرار اللي اتضغط
                            ما يتعطّلش تحت التركيز فيضيع على body،
                            والحارس في addStepToRoutine بيمنع التكرار. */}
                        {msg.reply.canAddToRoutine && role !== 'child' && (
                          <PrimaryCtaButton
                            variant="teal"
                            size="sm"
                            data-testid="ai-add-step-routine-btn"
                            aria-disabled={addedMessageIds.has(msg.id) || undefined}
                            className={addedMessageIds.has(msg.id) ? 'cursor-not-allowed opacity-60' : ''}
                            onClick={() => addStepToRoutine(msg.id, msg.reply!)}
                          >
                            {addedMessageIds.has(msg.id)
                              ? isEn ? '✓ Added to Daily Routine' : '✓ اتضافت للروتين اليومي'
                              : <>✨ {isEn ? 'Add to Daily Routine' : 'أضف إلى الروتين اليومي'}</>}
                          </PrimaryCtaButton>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {thinking && (
              <NekbaarAgentMoment
                kind="loading"
                announce={false}
                variant="inline"
                size={36}
                language={isEn ? 'en' : 'ar'}
                profile={avatarProfile}
                message={isEn ? 'One moment — preparing a simple local reply…' : 'لحظة… بجهّز رد بسيط من الجهاز 💛'}
                data-testid="ai-thinking-moment"
              />
            )}
          </div>
        </div>

        {/* الاقتراحات والكتابة بيظهروا بس بعد اختيار مين بيكلم — بداية هادية من غير زحمة. */}
        {role !== null && (
          <>
            {/* جرعة احتفال صغيرة عند إضافة خطوة — بتختفي لوحدها مع رجوع المزاج هادي */}
            {mood === 'celebrate' && (
              <div className="max-w-3xl w-full mx-auto">
                <NekbaarAgentMoment
                  kind="success"
                  announce={false}
                  size={40}
                  language={isEn ? 'en' : 'ar'}
                  profile={avatarProfile}
                  message={isEn ? 'Bravo! One small step added 💛' : 'برافو! خطوة صغيرة اتضافت 💛'}
                  data-testid="ai-success-moment"
                />
              </div>
            )}
            {/* اقتراحات سريعة: ٣ بس، والباقي ورا «المزيد» */}
          <div className="max-w-3xl w-full mx-auto">
            <p className="mb-1.5 text-xs font-extrabold text-[var(--color-muted)] dark:text-[#94A3B8]">
              {isEn
                ? 'Start here — pick one:'
                : role === 'mother' ? 'ابدئي من هنا — اختاري واحدة:' : 'ابدأ من هنا — اختار واحدة:'}
            </p>
            <div role="group" className="flex flex-wrap gap-2" aria-label={isEn ? 'Quick suggestions' : 'اقتراحات سريعة'}>
            {visibleChips.map((chip) => (
              <button
                key={chip.topic + chip.ar}
                type="button"
                aria-disabled={thinking || undefined}
                onClick={() => send(isEn ? chip.en : chip.ar, chip.topic)}
                className={`min-h-[44px] px-4 py-2 rounded-full border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/60 dark:bg-[#142430] hover:border-[#0d9488] text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0d9488] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)] ${thinking ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
              >
                {isEn ? chip.en : chip.ar}
              </button>
            ))}
            {QUICK_CHIPS[role].length > 4 && (
              <button
                type="button"
                aria-expanded={showMoreChips}
                onClick={() => setShowMoreChips((v) => !v)}
                className="min-h-[44px] px-4 py-2 rounded-full border border-dashed border-[#0d9488]/60 text-xs font-extrabold text-[#0f766e] dark:text-[#2DD4BF] transition-colors motion-reduce:transition-none cursor-pointer focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0d9488] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)]"
              >
                {showMoreChips ? (isEn ? 'Less' : 'أقل') : isEn ? 'More ideas' : 'أفكار أكتر'}
              </button>
            )}
            </div>
          </div>

          {/* صندوق الكتابة */}
          <form
            className="max-w-3xl w-full mx-auto pt-3 border-t border-[var(--color-border)] dark:border-[#1E3646] flex items-center gap-2.5"
            onSubmit={(e) => { e.preventDefault(); send(input); }}
          >
            <label htmlFor={inputId} className="sr-only">
              {isEn ? 'Write your message' : 'اكتب رسالتك'}
            </label>
            <input
              id={inputId}
              type="text"
              maxLength={500}
              autoComplete="off"
              enterKeyHint="send"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                role === 'child'
                  ? isEn ? 'Ask for a story or a game… 🎈' : 'اطلب قصة أو لعبة… 🎈'
                  : isEn ? `Ask about ${nekbaarFirstName(displayKidName) || displayKidName}'s day…` : role === 'mother' ? `اسألي عن يوم ${nekbaarFirstName(displayKidName) || displayKidName}…` : `اسأل عن يوم ${nekbaarFirstName(displayKidName) || displayKidName}…`
              }
              className="flex-1 min-w-0 min-h-[48px] rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] px-4 py-2.5 text-base sm:text-sm font-semibold text-[var(--color-text)] dark:text-[#F8FAFC] focus:outline-none focus:border-[#0d9488] focus-visible:ring-[3px] focus-visible:ring-[#0d9488] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)]"
            />
            <PrimaryCtaButton variant="teal" size="sm" type="submit" aria-disabled={!input.trim() || thinking || undefined} className={!input.trim() || thinking ? 'cursor-not-allowed opacity-60' : ''} aria-busy={thinking}>
              {isEn ? 'Send' : 'إرسال'}
            </PrimaryCtaButton>
          </form>
          </>
        )}
      </div>
    </section>
  );
});
