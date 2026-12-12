import React, { useMemo, useRef, useState } from 'react';
import {
  ChildProfile,
  LanguageCode,
  calculateChildAge,
  locText,
  sanitizeUserText,
} from '../domain/familySpaceCore';
import { AiRobotHeadIcon } from './ThreeDVisuals';
import { PrimaryCtaButton } from './DesignSystem';
import {
  NekbaarAgentReply,
  NekbaarAgentRole,
  NekbaarAgentTopic,
  generateLocalReply,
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

const ROLES: Array<{ id: NekbaarAgentRole; emoji: string; ar: string; en: string; hintAr: string; hintEn: string }> = [
  { id: 'mother', emoji: '🌸', ar: 'أنا ماما', en: "I'm Mum", hintAr: 'روتين وصحة ومتجر', hintEn: 'Routine, health & store' },
  { id: 'father', emoji: '🌿', ar: 'أنا بابا', en: "I'm Dad", hintAr: 'لعب وروتين ودعم', hintEn: 'Play, routine & support' },
  { id: 'child', emoji: '🎈', ar: 'أنا طفل', en: "I'm a child", hintAr: 'قصص وأنشطة ولعب', hintEn: 'Stories, activities & play' },
];

const QUICK_CHIPS: Record<NekbaarAgentRole, Array<{ topic: NekbaarAgentTopic; ar: string; en: string }>> = {
  mother: [
    { topic: 'today', ar: '💛 النهاردة محتاج إيه؟', en: '💛 What does today need?' },
    { topic: 'routine', ar: '🌙 روتين نوم هادي', en: '🌙 Calm bedtime routine' },
    { topic: 'health', ar: '🩺 صحة عامة', en: '🩺 General wellbeing' },
    { topic: 'store', ar: '🛒 إعادة طلب من المتجر', en: '🛒 Store reorder list' },
    { topic: 'food', ar: '🍱 أكل ولانش بوكس', en: '🍱 Food & lunchbox' },
  ],
  father: [
    { topic: 'today', ar: '💛 النهاردة محتاج إيه؟', en: '💛 What does today need?' },
    { topic: 'play', ar: '🧸 نشاط لعب ١٥ دقيقة', en: '🧸 15-minute play idea' },
    { topic: 'routine', ar: '🌙 روتين المساء', en: '🌙 Evening routine' },
    { topic: 'behavior', ar: '💛 تهدئة العصبية والعناد', en: '💛 Calming big feelings' },
    { topic: 'store', ar: '🛒 إيه ناقص للبيت؟', en: "🛒 What's running low?" },
  ],
  child: [
    { topic: 'story', ar: '🌙 احكيلي قصة', en: '🌙 Tell me a story' },
    { topic: 'play', ar: '🎈 عايز ألعب', en: '🎈 I want to play' },
    { topic: 'routine', ar: '⭐ روتين قبل النوم', en: '⭐ Bedtime steps' },
    { topic: 'feelings', ar: '💛 أنا حاسس بإيه؟', en: '💛 How do I feel?' },
  ],
};

export const AiAssistantSection: React.FC<AiAssistantSectionProps> = ({
  kids,
  parentName,
  language,
  initialModelId = 'consultant',
  onAddSuggestedRoutineTask,
  onShowToast,
}) => {
  const isEn = language === 'en';
  const [role, setRole] = useState<NekbaarAgentRole>('mother');
  const [selectedKidId, setSelectedKidId] = useState<number>(kids[0]?.id || 0);
  const selectedKid = kids.find((k) => k.id === selectedKidId) || kids[0];
  const kidAge = selectedKid ? calculateChildAge(selectedKid.birth, language) : null;
  const displayParentName = locText(parentName, language);
  const displayKidName = selectedKid
    ? locText(selectedKid.name, language)
    : isEn ? 'your child' : 'طفلك';

  const context = useMemo(
    () => ({
      role,
      language: (isEn ? 'en' : 'ar') as 'ar' | 'en',
      parentName: displayParentName,
      childName: displayKidName,
      childAgeLabel: kidAge?.label,
      childInterests: selectedKid ? locText(selectedKid.interests, language) : undefined,
    }),
    [role, isEn, displayParentName, displayKidName, kidAge?.label, selectedKid, language],
  );

  const greeting = (forRole: NekbaarAgentRole): ChatMessage => {
    const reply = generateLocalReply({
      message: '',
      topicHint: forRole === 'child' ? 'play' : MODEL_TO_TOPIC[initialModelId],
      context: { ...context, role: forRole },
    });
    const hello =
      forRole === 'child'
        ? isEn ? `Hi ${displayKidName}! 🎈 I'm Nekbaar's helper, not a real person. Keep Mum or Dad beside you and choose together. ` : `أهلًا ${displayKidName}! 🎈 أنا مساعد نكبر، مش شخص حقيقي. خلّي ماما أو بابا جنبك ونختار مع بعض. `
        : isEn
          ? `Hello ${displayParentName} 👋 I'm Nekbaar's gentle helper for ${displayKidName}. `
          : `أهلًا ${displayParentName} 👋 أنا مساعد نكبر اللطيف لـ${displayKidName}. `;
    return { id: Date.now(), sender: 'agent', text: hello + reply.text, reply };
  };

  const [messages, setMessages] = useState<ChatMessage[]>(() => [greeting('mother')]);
  const [input, setInput] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  const scrollToEnd = () =>
    requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }));

  const chooseRole = (next: NekbaarAgentRole) => {
    if (next === role) return;
    setRole(next);
    setMessages([greeting(next)]);
    setInput('');
  };

  const send = (rawText: string, topicHint?: NekbaarAgentTopic) => {
    const text = sanitizeUserText(rawText, 500);
    if (!text && !topicHint) return;
    const reply = generateLocalReply({ message: text, topicHint, context });
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), sender: 'user', text: text || rawText },
      { id: Date.now() + 1, sender: 'agent', text: reply.text, reply },
    ]);
    setInput('');
    scrollToEnd();
  };

  const addStepToRoutine = (reply: NekbaarAgentReply) => {
    onAddSuggestedRoutineTask(`${reply.oneStep} (${displayKidName})`, '07:30 م', selectedKid?.id ?? null);
    onShowToast(
      isEn
        ? `✨ Added one step to ${displayKidName}'s Daily Routine!`
        : `✨ ضفنا خطوة واحدة لروتين ${displayKidName} اليومي!`,
    );
  };

  return (
    <section className="min-h-[calc(100vh-145px)] flex flex-col" aria-label={isEn ? 'Nekbaar family helper' : 'مساعد نكبر للأسرة'}>
      <div className="flex-1 min-h-[calc(100vh-155px)] rounded-3xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 sm:p-6 flex flex-col gap-4 shadow-sm soft-card-surface relative overflow-hidden">
        {/* اختيار الدور بضغطة واحدة */}
        <div>
          <h2 className="text-sm sm:text-base font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
            {isEn ? 'Who is chatting? 💛' : 'مين بيكلمني؟ 💛'}
          </h2>
          <div role="radiogroup" aria-label={isEn ? 'Choose who is chatting' : 'اختر مين بيكلم المساعد'} className="mt-2 grid grid-cols-3 gap-2">
            {ROLES.map((r) => {
              const selected = role === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-testid={`ai-role-${r.id}`}
                  onClick={() => chooseRole(r.id)}
                  className={`min-h-[56px] rounded-2xl border px-2 py-2 text-center transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] ${
                    selected
                      ? 'bg-[#0f766e] text-white border-[#0f766e] shadow-2xs'
                      : 'bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646] hover:border-[#0d9488]'
                  }`}
                >
                  <span className="block text-base" aria-hidden="true">{r.emoji}</span>
                  <span className="block text-xs sm:text-sm font-black">{isEn ? r.en : r.ar}</span>
                  <span className={`block text-[10px] font-bold ${selected ? 'text-white/85' : 'text-[var(--color-muted)]'}`}>
                    {isEn ? r.hintEn : r.hintAr}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* اختيار الطفل الحالي + وسم الصدق */}
        <div className="flex flex-wrap items-center gap-2">
          {kids.length > 0 && (
            <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
              <span>{role === 'child' ? (isEn ? 'I am:' : 'أنا:') : isEn ? 'Child:' : 'الطفل:'}</span>
              <select
                value={selectedKid?.id || 0}
                onChange={(e) => setSelectedKidId(Number(e.target.value))}
                aria-label={isEn ? 'Select child' : 'اختيار الطفل'}
                className="min-h-[44px] rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] px-3 py-2 text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
              >
                {kids.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.emoji || '👶'} {locText(k.name, language)} ({calculateChildAge(k.birth, language).label})
                  </option>
                ))}
              </select>
            </label>
          )}
          <p role="note" className="flex-1 min-w-[220px] rounded-xl border border-teal-500/30 bg-teal-500/10 px-3 py-2 text-[11px] font-bold leading-relaxed text-[#0d9488] dark:text-[#2DD4BF]">
            {isEn
              ? 'Honest note: replies are local & experimental (smart rules on this device). Live AI and voice come in a later phase — nothing you type leaves the app now.'
              : 'بصراحة: الردود الحالية محلية وتجريبية (قواعد ذكية على الجهاز). الربط الذكي الحي والصوت مرحلة لاحقة — ومفيش حاجة بتكتبها بتخرج بره التطبيق دلوقتي.'}
          </p>
        </div>

        {/* المحادثة */}
        <div ref={listRef} role="log" aria-live="polite" aria-label={isEn ? 'Conversation' : 'المحادثة'} className="flex-1 overflow-y-auto px-1 sm:px-3 py-2">
          <div className="max-w-3xl w-full mx-auto space-y-4">
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[92%] sm:max-w-[82%] rounded-3xl p-4 sm:p-5 space-y-2.5 shadow-2xs ${
                      isUser
                        ? 'bg-[#0e7490] text-white rounded-ee-lg'
                        : 'bg-[var(--color-control-muted)]/75 dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border border-[var(--color-border)] dark:border-[#1E3646] rounded-es-lg'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-[11px] font-extrabold opacity-90">
                      {!isUser && <AiRobotHeadIcon size={20} />}
                      <span>
                        {isUser
                          ? isEn ? 'You' : 'إنت'
                          : isEn ? 'Nekbaar helper · local' : 'مساعد نكبر · رد محلي'}
                      </span>
                    </div>
                    <p className="text-sm font-semibold leading-relaxed">{msg.text}</p>
                    {!isUser && msg.reply && (
                      <div className="rounded-2xl bg-white dark:bg-[#101D26] border border-[var(--color-border)] dark:border-[#1E3646] p-3.5 space-y-2.5 shadow-2xs">
                        <div className="text-xs font-extrabold text-[#0d9488] dark:text-[#2DD4BF]">
                          {role === 'child'
                            ? isEn ? '⭐ Your one mission' : '⭐ مهمتك الواحدة'
                            : isEn ? '✅ One small step' : '✅ خطوة واحدة صغيرة'}
                        </div>
                        <p className="text-sm font-bold leading-relaxed text-[var(--color-text)] dark:text-[#F8FAFC]">{msg.reply.oneStep}</p>
                        {msg.reply.canAddToRoutine && role !== 'child' && (
                          <PrimaryCtaButton variant="teal" size="sm" data-testid="ai-add-step-routine-btn" onClick={() => addStepToRoutine(msg.reply!)}>
                            ✨ {isEn ? 'Add to Daily Routine' : 'أضف إلى الروتين اليومي'}
                          </PrimaryCtaButton>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* اقتراحات سريعة بضغطة */}
        <div className="max-w-3xl w-full mx-auto flex flex-wrap gap-2" aria-label={isEn ? 'Quick suggestions' : 'اقتراحات سريعة'}>
          {QUICK_CHIPS[role].map((chip) => (
            <button
              key={chip.topic + chip.ar}
              type="button"
              onClick={() => send(isEn ? chip.en : chip.ar, chip.topic)}
              className="min-h-[44px] px-4 py-2 rounded-full border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/60 dark:bg-[#142430] hover:border-[#0d9488] text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
            >
              {isEn ? chip.en : chip.ar}
            </button>
          ))}
        </div>

        {/* صندوق الكتابة */}
        <form
          className="max-w-3xl w-full mx-auto pt-3 border-t border-[var(--color-border)] dark:border-[#1E3646] flex items-center gap-2.5"
          onSubmit={(e) => { e.preventDefault(); send(input); }}
        >
          <label htmlFor="nekbaar-agent-input" className="sr-only">
            {isEn ? 'Write your message' : 'اكتب رسالتك'}
          </label>
          <input
            id="nekbaar-agent-input"
            type="text"
            maxLength={500}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              role === 'child'
                ? isEn ? 'Ask for a story or a game… 🎈' : 'اطلب قصة أو لعبة… 🎈'
                : isEn ? `Ask about ${displayKidName}'s day…` : `اسأل عن يوم ${displayKidName}…`
            }
            className="flex-1 min-w-0 min-h-[48px] rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] px-4 py-2.5 text-base sm:text-sm font-semibold text-[var(--color-text)] dark:text-[#F8FAFC] focus:outline-none focus:border-[#0d9488] focus-visible:ring-2 focus-visible:ring-[#0d9488]"
          />
          <PrimaryCtaButton variant="teal" size="sm" type="submit">
            {isEn ? 'Send ✨' : 'إرسال ✨'}
          </PrimaryCtaButton>
        </form>
      </div>
    </section>
  );
};
