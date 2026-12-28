import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Film } from 'lucide-react';
import { NekbaarAgentMoment, useNekbaarAgentProfile } from './NekbaarAgentAvatar';
import { calculateChildAge, ChildProfile, CountryCode, LanguageCode, locText } from '../domain/familySpaceCore';
import { getLocalizedWelcome } from '../domain/i18n';
import {
  BedtimeStoryRecord,
  useMasterController,
} from '../services/MasterAppController';

export interface StoriesLibraryViewProps {
  lang?: LanguageCode;
  onShowToast?: (msg: string) => void;
  onScheduleStoryTask?: (taskName: string, timeStr: string, kidId: number | null) => void;
  onOpenChildren?: () => void;
  kids: ChildProfile[];
  /** بلد العرض إن عُرف؛ بدونه يبقى النص فصيحًا مبسطًا من غير فرض لهجة. */
  country?: CountryCode;
}

function buildFifteenLineStory(topic: string, moral: string, english: boolean, childName: string): string[] {
  const safeTopic = topic.trim().slice(0, 120) || (english ? 'A Small Family Adventure' : 'مغامرة عائلية صغيرة');
  const safeMoral = moral.trim().slice(0, 80);
  const safeName = childName.trim().slice(0, 60) || (english ? 'your child' : 'طفلك');
  if (english) {
    return [
      `1. As the day became quieter, ${safeName} noticed a tiny light near the window.`,
      `2. It seemed to invite ${safeName} to begin a gentle adventure: "${safeTopic}".`,
      `3. ${safeName} paused, looked around, and decided to explore with curiosity.`,
      '4. Along the way, a little bird appeared to be looking for a safe place to rest.',
      `5. ${safeName} wondered how to help without frightening the bird.`,
      '6. A soft voice suggested moving slowly and giving the little visitor space.',
      '7. The quiet path led to a tree with a comfortable branch.',
      '8. The bird came closer when everything around it felt calm.',
      '9. A gentle breeze moved the leaves like a friendly wave.',
      `10. ${safeName} discovered that listening can be as important as acting.`,
      '11. With patience, the bird found a comfortable place to rest.',
      '12. The little light glowed again, celebrating the thoughtful choice.',
      `13. The adventure carried one meaningful lesson: ${safeMoral}.`,
      `14. Back at home, ${safeName} shared a favorite moment from the journey.`,
      '15. The day ended with a calm smile and a promise of another story.',
    ];
  }
  // صياغة محايدة لا تفترض جنس الطفل، فيصلح النص لأي اسم.
  return [
    `١. حين هدأ اليوم، لمع ضوء صغير قرب نافذة ${safeName}.`,
    `٢. بدا الضوء كأنه يدعو إلى مغامرة لطيفة عنوانها: «${safeTopic}».`,
    '٣. بدأت الرحلة بخطوات هادئة وعينين مليئتين بالفضول.',
    '٤. في الطريق، ظهر عصفور صغير يبحث عن مكان آمن ليستريح فيه.',
    '٥. جاء سؤال لطيف: كيف يمكن المساعدة من غير إخافة العصفور؟',
    '٦. وكانت الإجابة أن الهدوء وترك مساحة للآخرين قد يكونان أفضل بداية.',
    '٧. قاد الطريق الهادئ إلى شجرة لها غصن مريح.',
    '٨. اقترب العصفور بهدوء عندما شعر أن المكان آمن.',
    '٩. حرّك النسيم أوراق الشجرة كأنها تحيي الزائر الصغير.',
    '١٠. ظهر درس جميل: الاستماع والملاحظة مهمان مثل المبادرة والمساعدة.',
    '١١. وبعد لحظات، وجد العصفور مكانًا مناسبًا ليستريح فيه.',
    '١٢. أضاء النور الصغير مرة أخرى، وكأنه يحتفل بالتصرف اللطيف.',
    `١٣. حملت المغامرة معنى بسيطًا: ${safeMoral}.`,
    '١٤. وفي البيت، كانت أجمل لحظة في الرحلة أول ما حُكي.',
    '١٥. انتهى اليوم بابتسامة هادئة ووعد بمغامرة جديدة.',
  ];
}

const MORAL_OPTIONS: Array<{ ar: string; en: string }> = [
  {
    ar: 'الهدوء والطمأنينة',
    en: 'Calm & Reassurance',
  },
  {
    ar: 'المشاركة والخيال',
    en: 'Sharing & Imagination',
  },
  {
    ar: 'المسؤولية والامتنان',
    en: 'Responsibility & Gratitude',
  },
  {
    ar: 'التعاون والمحبة بين الإخوة',
    en: 'Cooperation & Kindness Between Siblings',
  },
];

export const StoriesLibraryView: React.FC<StoriesLibraryViewProps> = ({
  lang = 'ar',
  onShowToast,
  onScheduleStoryTask,
  onOpenChildren,
  kids: rawKids,
  country,
}) => {
  const kids = useMemo(() => {
    const seen = new Set<number>();
    return rawKids.slice(0, 50).filter((kid) => !seen.has(kid.id) && seen.add(kid.id));
  }, [rawKids]);
  const isEn = lang === 'en';
  const localWelcome = getLocalizedWelcome(lang, country);
  // آخر دفعة «عرض المزيد» بتشيل الزرار نفسه: التركيز يروح لأول عنصر
  // جديد ظهر (أو اللي بعده) بدل ما يقع على body.
  const focusAfterShowMore = (event: React.MouseEvent<HTMLButtonElement>, remaining: number, increment: number) => {
    if (remaining > increment) return;
    const button = event.currentTarget;
    const root = button.closest('section') || button.closest('#stories-library-view');
    if (!root) return;
    const selector = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const index = Array.from(root.querySelectorAll<HTMLElement>(selector)).indexOf(button);
    window.requestAnimationFrame(() => {
      const next = Array.from(root.querySelectorAll<HTMLElement>(selector));
      (next[index] || next[Math.max(0, index - 1)])?.focus({ preventScroll: true });
    });
  };

  // جمهور السطح مختلط بوضوح: الإعداد والاختيار للأهل، واللعب جوه
  // الحدوتة للطفل مع أهله — وده سبب اختلاف الشخصية بين الجزأين.
  const master = useMasterController();
  // سياق سارة: لحظات الأهل (فراغ/إعداد) بتتبع صاحب الحساب — الأم مرجانية —
  // ومن غير فرض دور على الطفل: رفيق الحدوتة نفسه يفضل بشخصية الطفل التيل.
  const { profile: agentProfile, motionEnabled } = useNekbaarAgentProfile();
  const parentProfile =
    agentProfile === 'mother' || agentProfile === 'father' ? agentProfile : 'neutral';

  const [selectedChildFilter, setSelectedChildFilter] = useState<'all' | number>('all');
  const [generatorChildId, setGeneratorChildId] = useState<number>(() => kids[0]?.id ?? 0);
  const [themePrompt, setThemePrompt] = useState<string>('');
  const [selectedMoralIdx, setSelectedMoralIdx] = useState<number>(1);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [isReadingStory, setIsReadingStory] = useState<boolean>(false);
  // لعب بسيط جوه الحدوتة: اختيار طريق ونهاية، وضغط شخصيات ونجوم.
  const [pathChoice, setPathChoice] = useState<'garden' | 'stars' | null>(null);
  const [endingChoice, setEndingChoice] = useState<'hug' | 'song' | null>(null);
  const [tappedStars, setTappedStars] = useState<number[]>([]);
  const [characterLine, setCharacterLine] = useState<string>('');
  const [scheduledStoryIds, setScheduledStoryIds] = useState<string[]>([]);
  const [visibleStoryCount, setVisibleStoryCount] = useState(30);
  const speechCancelIntentionalRef = useRef(false);
  const speechGenerationRef = useRef(0);
  const speechWatchdogRef = useRef<number | null>(null);
  const generatingTokenRef = useRef(0);
  const activeGeneratingTokenRef = useRef(0);
  const scheduledRef = useRef<Set<string>>(new Set());
  const generatorChildIdRef = useRef(generatorChildId);
  const themePromptRef = useRef(themePrompt);
  const kidsRef = useRef(kids);
  useEffect(() => { kidsRef.current = kids; }, [kids]);
  useEffect(() => { generatorChildIdRef.current = generatorChildId; }, [generatorChildId]);
  useEffect(() => { themePromptRef.current = themePrompt; }, [themePrompt]);

  // الصوت ما يكملش في الخلفية: إخفاء التبويب يوقف القراءة بهدوء.
  useEffect(() => {
    const stopWhenHidden = () => {
      if (document.visibilityState !== 'hidden') return;
      speechGenerationRef.current += 1;
      if (speechWatchdogRef.current !== null) window.clearTimeout(speechWatchdogRef.current);
      speechCancelIntentionalRef.current = true;
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      setIsReadingStory(false);
    };
    document.addEventListener('visibilitychange', stopWhenHidden);
    return () => document.removeEventListener('visibilitychange', stopWhenHidden);
  }, []);

  useEffect(() => {
    return () => {
      speechGenerationRef.current += 1;
      if (speechWatchdogRef.current !== null) window.clearTimeout(speechWatchdogRef.current);
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  // تبديل أسرة/طفل بنفس الرقم ما يورّثش فكرة حدوتة أو جدولة أو اختيار سابق.
  const kidsIdentity = kids.map((kid) => `${kid.id}:${kid.remoteId || kid.birth || ''}`).join('|');
  const kidsIdentityRef = useRef(kidsIdentity);
  const identityChanged = kidsIdentityRef.current !== kidsIdentity;
  const effectiveThemePrompt = identityChanged ? '' : themePrompt;
  const effectiveActiveStoryId = identityChanged ? null : activeStoryId;
  const effectiveScheduledStoryIds = identityChanged ? [] : scheduledStoryIds;
  const effectiveGeneratorChildId = identityChanged ? (kids[0]?.id ?? 0) : generatorChildId;
  const effectiveSelectedChildFilter = identityChanged ? 'all' as const : selectedChildFilter;
  const effectivePathChoice = identityChanged ? null : pathChoice;
  const effectiveEndingChoice = identityChanged ? null : endingChoice;
  const effectiveTappedStars = identityChanged ? [] : tappedStars;
  const effectiveCharacterLine = identityChanged ? '' : characterLine;
  const effectiveIsReadingStory = identityChanged ? false : isReadingStory;
  const effectiveIsGenerating = identityChanged ? false : isGenerating;
  const storyCelebrated = effectiveEndingChoice !== null || effectiveTappedStars.length >= 5;
  useEffect(() => {
    if (kidsIdentityRef.current === kidsIdentity) return;
    kidsIdentityRef.current = kidsIdentity;
    setThemePrompt('');
    setActiveStoryId(null);
    setScheduledStoryIds([]);
    scheduledRef.current.clear();
    setVisibleStoryCount(30);
    activeGeneratingTokenRef.current = 0;
    setIsGenerating(false);
    setGeneratorChildId(kids[0]?.id ?? 0);
    setSelectedChildFilter('all');
    // لعب/صوت/احتفال أسرة سابقة ما يكملش حتى لو معرف الحدوتة اتكرر.
    speechGenerationRef.current += 1;
    if (speechWatchdogRef.current !== null) window.clearTimeout(speechWatchdogRef.current);
    speechCancelIntentionalRef.current = true;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setIsReadingStory(false);
    setPathChoice(null);
    setEndingChoice(null);
    setTappedStars([]);
    setCharacterLine('');
  }, [kidsIdentity]);

  useEffect(() => {
    if (kids.length === 0) {
      setGeneratorChildId(0);
      setSelectedChildFilter('all');
      return;
    }
    if (!kids.some((kid) => kid.id === generatorChildId)) setGeneratorChildId(kids[0].id);
    if (selectedChildFilter !== 'all' && !kids.some((kid) => kid.id === selectedChildFilter)) setSelectedChildFilter('all');
  }, [kids, generatorChildId, selectedChildFilter]);

  const handleReadStory = () => {
    if (!featuredStory || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      onShowToast?.(isEn ? 'Read-aloud is not available on this device.' : 'القراءة الصوتية غير متاحة على هذا الجهاز.');
      return;
    }
    if (isReadingStory) {
      speechGenerationRef.current += 1;
      if (speechWatchdogRef.current !== null) window.clearTimeout(speechWatchdogRef.current);
      speechCancelIntentionalRef.current = true;
      window.speechSynthesis.cancel();
      setIsReadingStory(false);
      return;
    }
    // حضور صوتي واحد: أي فيديو/صوت شغال يقف قبل قراءة الحدوتة.
    document.querySelectorAll<HTMLMediaElement>('video, audio').forEach((media) => media.pause());
    const generation = ++speechGenerationRef.current;
    if (speechWatchdogRef.current !== null) window.clearTimeout(speechWatchdogRef.current);
    speechCancelIntentionalRef.current = true;
    window.speechSynthesis.cancel();
    const text = (isEn ? featuredStory.storyBodyEn : featuredStory.storyBodyAr).slice(0, 8000);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = isEn ? 'en' : 'ar';
    utterance.rate = 0.88;
    utterance.onend = () => { if (generation === speechGenerationRef.current) setIsReadingStory(false); };
    utterance.onerror = () => {
      if (generation !== speechGenerationRef.current) return;
      setIsReadingStory(false);
      if (!speechCancelIntentionalRef.current) {
        onShowToast?.(isEn ? 'Read-aloud stopped — the device voice is not available right now.' : 'توقفت القراءة الصوتية؛ صوت الجهاز غير متاح الآن.');
      }
    };
    speechCancelIntentionalRef.current = false;
    // ما نعلنش قراءة شغالة قبل ما صوت الجهاز يبدأ فعلًا؛ لو ما بدأش
    // بسرعة نقول بصراحة بدل حالة صوت وهمية.
    const startWatchdog = window.setTimeout(() => {
      if (generation === speechGenerationRef.current && !speechCancelIntentionalRef.current && !window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
        setIsReadingStory(false);
        onShowToast?.(isEn ? 'Read-aloud did not start — the device voice is not available right now.' : 'لم تبدأ القراءة الصوتية؛ صوت الجهاز غير متاح الآن.');
      }
    }, 1800);
    speechWatchdogRef.current = startWatchdog;
    utterance.onstart = () => { window.clearTimeout(startWatchdog); if (generation === speechGenerationRef.current) setIsReadingStory(true); };
    window.speechSynthesis.speak(utterance);
  };

  // مطابقة بالمعرف بس، مش بالاسم: طفلين بنفس الاسم أو أسرة تانية
  // بنفس الاسم ما يورّثوش حواديت بعض. المعرف البعيد لو موجود عند أي
  // طرف لازم يطابق عند الطرفين.
  const familyStories = useMemo<BedtimeStoryRecord[]>(() => {
    const seenStoryIds = new Set<string>();
    return master.stories.all.filter((story) => {
    if (!story.id || seenStoryIds.has(story.id)) return false;
    seenStoryIds.add(story.id);
    const child = kids.find((kid) => kid.id === story.childId);
    if (!child) return false;
    if (story.childRemoteId || child.remoteId) {
      return Boolean(story.childRemoteId && child.remoteId)
        && String(story.childRemoteId) === String(child.remoteId);
    }
    return true;
    }).slice(0, 200);
  }, [master.stories.all, kids]);

  const visibleStories = useMemo<BedtimeStoryRecord[]>(() =>
    effectiveSelectedChildFilter === 'all'
      ? familyStories
      : familyStories.filter((story) => story.childId === effectiveSelectedChildFilter),
  [familyStories, effectiveSelectedChildFilter]);

  const featuredStory = useMemo<BedtimeStoryRecord | null>(() => {
    if (effectiveActiveStoryId) {
      const match = visibleStories.find((s) => s.id === effectiveActiveStoryId);
      if (match) return match;
    }
    return visibleStories[0] || null;
  }, [effectiveActiveStoryId, visibleStories]);

  useEffect(() => {
    // صوت الحدوتة اللي فاتت ما يكملش على حدوتة أو لغة جديدة.
    speechGenerationRef.current += 1;
    if (speechWatchdogRef.current !== null) window.clearTimeout(speechWatchdogRef.current);
    speechCancelIntentionalRef.current = true;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setIsReadingStory(false);
    setPathChoice(null);
    setEndingChoice(null);
    setTappedStars([]);
    setCharacterLine('');
  }, [featuredStory?.id, lang]);

  const handleGenerateStory = async () => {
    if (activeGeneratingTokenRef.current) return;
    const generatingToken = ++generatingTokenRef.current;
    activeGeneratingTokenRef.current = generatingToken;
    const requestedChildId = effectiveGeneratorChildId;
    const requestedTheme = effectiveThemePrompt;
    setIsGenerating(true);
    try {
      const childMeta = kids.find((kid) => kid.id === effectiveGeneratorChildId);
      if (!childMeta) {
        onShowToast?.(isEn ? 'Add a child profile first to make a story with their name.' : 'أضيفوا ملف طفل أولًا لنصنع قصة باسمه.');
        return;
      }
      const childName = locText(childMeta.name, lang);
      const childNameAr = locText(childMeta.name, 'ar');
      const childNameEn = locText(childMeta.name, 'en');
      const moralObj = MORAL_OPTIONS[selectedMoralIdx] || MORAL_OPTIONS[0];
      const storyTheme = effectiveThemePrompt.trim().slice(0, 120) || (isEn ? 'A gentle family adventure' : 'مغامرة عائلية لطيفة');
      const storyBodyAr = buildFifteenLineStory(storyTheme, moralObj.ar, false, childNameAr).join('\n');
      const storyBodyEn = buildFifteenLineStory(storyTheme, moralObj.en, true, childNameEn).join('\n');

      const created = await master.stories.generate({
        childId: childMeta.id,
        childName: childNameAr,
        childNameEn,
        childBirth: childMeta.birth,
        childRemoteId: childMeta.remoteId,
        themePrompt: storyTheme,
        moralFocusAr: moralObj.ar,
        moralFocusEn: moralObj.en,
        storyBodyAr,
        storyBodyEn,
      });

      // حفظ بدأ قبل تبديل طفل/أسرة: نتيجته ما تظهرش على الجديد حتى
      // لو نفس المعرف الرقمي — لازم نفس الطفل بمعرفه البعيد/ميلاده.
      const stillSameChild = kidsRef.current.some((kid) => kid.id === childMeta.id
        && String(kid.remoteId || '') === String(childMeta.remoteId || '')
        && kid.birth === childMeta.birth);
      if (!stillSameChild) return;
      // لو الأهل بدّلوا الطفل أو عدّلوا الفكرة أثناء الحفظ، ما نخطفش الشاشة منهم.
      if (generatorChildIdRef.current === requestedChildId) {
        setActiveStoryId(created.id);
        setSelectedChildFilter(childMeta.id);
      }
      if (themePromptRef.current === requestedTheme) setThemePrompt('');

      onShowToast?.(
        isEn
          ? `✨ Saved a new bedtime story for ${childName}!`
          : `✨ حُفظت قصة جديدة لـ ${childName}!`
      );
    } catch {
      if (activeGeneratingTokenRef.current === generatingToken) {
        onShowToast?.(isEn ? 'We could not save the story. Please try again.' : 'لم نتمكن من حفظ القصة. حاولوا مرة أخرى.');
      }
    } finally {
      if (activeGeneratingTokenRef.current === generatingToken) {
        activeGeneratingTokenRef.current = 0;
        setIsGenerating(false);
      }
    }
  };

  return (
    <div
      id="stories-library-view"
      data-testid="stories-library-view"
      dir={isEn ? 'ltr' : 'rtl'}
      className={`rounded-[22px] border border-amber-500/35 dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#0F1B24] p-4 sm:p-5 space-y-5 shadow-xs ${motionEnabled ? '' : 'nk-section-still'}`}
    >
      {!motionEnabled && (
        <style>{`.nk-section-still, .nk-section-still * { animation: none !important; transition: none !important; }`}</style>
      )}
      {/* Library Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]/60 dark:border-[#1E3646]">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-2">
            <span className="text-sm">🌙</span>
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
              {isEn
                ? 'Bedtime Stories Library'
                : 'مكتبة قصص قبل النوم'}
            </span>
          </div>
          <h3 className="text-sm sm:text-base font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
            {isEn
              ? 'A Story with Your Child’s Name and Your Chosen Theme'
              : 'قصة باسم طفلكم وفكرة من اختياركم'}
          </h3>
          <p className="text-[11px] font-bold text-[var(--color-muted)] dark:text-[#94A3B8]">{localWelcome.greeting}</p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-2xl bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-black">
            📚 {familyStories.length} {isEn ? 'Saved Stories' : 'قصص محفوظة'}
          </span>
        </div>
      </div>

      {/* Future visual-video story experience: visible but intentionally unavailable until launch. */}
      <section
        data-testid="story-visual-video-coming-soon"
        aria-labelledby="story-visual-video-heading"
        className="relative isolate overflow-hidden rounded-[22px] border border-teal-300/50 bg-gradient-to-br from-[#0F2E33] via-[#134E4A] to-[#176E78] p-4 text-white shadow-[0_16px_38px_-24px_rgba(13,148,136,0.55)] sm:p-5"
      >
        <div aria-hidden="true" className="pointer-events-none absolute -left-10 -top-12 h-36 w-36 rounded-full bg-orange-300/20 blur-2xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 right-8 h-40 w-40 rounded-full bg-cyan-300/20 blur-2xl" />
        <div className="relative flex items-start gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/10 shadow-inner">
            <Film size={23} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <h3 id="story-visual-video-heading" className="text-sm font-black sm:text-base">
                {isEn ? 'A visual story idea' : 'فكرة قصة مرئية'}
              </h3>
              <span className="rounded-full border border-amber-200/40 bg-amber-300/20 px-2.5 py-1 text-[11px] font-black text-amber-100">
                {isEn ? 'Not available yet' : 'غير متاحة بعد'}
              </span>
            </div>
            <p className="max-w-xl text-xs leading-6 text-white/80">
              {isEn
                ? 'An idea being explored: a short visual story with your child’s name. Not available yet, and it needs no photo of your child.'
                : 'فكرة قيد الدراسة لقصة مرئية قصيرة باسم طفلكم. غير متاحة حاليًا، ولا تحتاج إلى صورة للطفل.'}
            </p>
          </div>
        </div>

      </section>

      {/* Story Generator Controls */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-50/40 dark:bg-[#142430]/80 p-4 space-y-3.5">
        {/* Select Target Child for Generation */}
        {kids.length === 0 ? (
          <NekbaarAgentMoment
            kind="empty"
            variant="inline"
            announce={false}
            profile={parentProfile}
            language={isEn ? 'en' : 'ar'}
            message={isEn ? 'Add a child profile so each story is saved with the right child.' : 'أضيفوا ملف طفل لتُحفظ كل قصة مع الطفل الصحيح.'}
            actionLabel={onOpenChildren ? (isEn ? 'Open child profiles' : 'فتح ملفات الأطفال') : undefined}
            onAction={onOpenChildren}
          />
        ) : (
        <div className="grid max-h-[228px] grid-cols-1 gap-2 overflow-y-auto pe-1 sm:grid-cols-3">
          {kids.map((c) => {
            const childName = locText(c.name, lang).slice(0, 60);
            const childAge = calculateChildAge(c.birth, lang).label;
            const active = effectiveGeneratorChildId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                data-testid={`story-gen-select-child-${c.id}`}
                aria-pressed={active}
                onClick={() => {
                  setGeneratorChildId(c.id);
                }}
                className={`min-h-[48px] p-2.5 rounded-xl border text-start transition-all flex items-center justify-between gap-2 cursor-pointer ${
                  active
                    ? 'bg-[#0d9488] text-white border-[#0d9488] shadow-xs'
                    : 'bg-[var(--color-surface)] dark:bg-[#0B131A] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg shrink-0">{String(c.emoji || '').slice(0, 16)}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-black leading-snug break-words">{childName}</div>
                    <div
                      className={`text-[11px] font-bold leading-snug break-words ${
                        active ? 'text-teal-100' : 'text-[var(--color-muted)] dark:text-[#94A3B8]'
                      }`}
                    >
                      {childAge}
                    </div>
                  </div>
                </div>
                {active && <span className="text-xs font-black">✓</span>}
              </button>
            );
          })}
        </div>
        )}

        {/* Theme Input & Moral Selector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-5 space-y-1">
            <label htmlFor="stories-library-theme-input" className="block text-[11px] font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
              {isEn ? 'Story Idea or Theme:' : 'فكرة القصة أو بطلها:'}
            </label>
            <input
              type="text"
              id="stories-library-theme-input"
              data-testid="stories-library-theme-input"
              maxLength={120}
              value={effectiveThemePrompt}
              onChange={(e) => setThemePrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && kids.length > 0 && !effectiveIsGenerating) void handleGenerateStory();
              }}
              placeholder={localWelcome.example}
              className="w-full min-h-11 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#0B131A] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] dark:text-[#F8FAFC]"
            />
          </div>

          <div className="lg:col-span-4 space-y-1">
            <label htmlFor="stories-library-moral-select" className="block text-[11px] font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
              {isEn ? 'Moral & Educational Preference:' : 'القيمة التي تفضلونها في القصة:'}
            </label>
            <select
              id="stories-library-moral-select"
              data-testid="stories-library-moral-select"
              value={selectedMoralIdx}
              onChange={(e) => setSelectedMoralIdx(Number(e.target.value))}
              className="w-full min-h-11 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#0B131A] px-3 py-2 text-xs font-bold text-[var(--color-text)] dark:text-[#F8FAFC]"
            >
              {MORAL_OPTIONS.map((m, idx) => (
                <option key={m.en} value={idx}>
                  {isEn ? m.en : m.ar}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <button
              type="button"
              data-testid="stories-library-generate-btn"
              disabled={kids.length === 0}
              aria-disabled={effectiveIsGenerating}
              aria-busy={effectiveIsGenerating}
              onClick={handleGenerateStory}
              className="w-full min-h-11 px-4 py-2 rounded-xl bg-[#FF8C61] hover:bg-[#e86a3d] disabled:opacity-60 text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] focus-visible:ring-offset-2 text-xs font-black shadow-xs transition-all cursor-pointer"
            >
              {effectiveIsGenerating
                ? isEn
                  ? 'Making your story...'
                  : 'جارٍ صنع القصة...'
                : kids.length === 0
                ? isEn ? 'Add a child profile first' : 'أضيفوا ملف طفل أولًا'
                : isEn
                ? '✨ Make a bedtime story'
                : '✨ اصنعوا قصة جديدة'}
            </button>
          </div>
        </div>
      </div>

      {/* Filter Tabs per Child + Story Cards Grid */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-1" role="group" aria-label={isEn ? 'Filter stories by child' : 'تصفية القصص حسب الطفل'}>
            <button
              type="button"
              data-testid="stories-filter-all"
              aria-pressed={effectiveSelectedChildFilter === 'all'}
              onClick={() => { setSelectedChildFilter('all'); setVisibleStoryCount(30); }}
              className={`min-h-11 shrink-0 px-3 py-1 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                effectiveSelectedChildFilter === 'all'
                  ? 'bg-[#0d9488] text-white border-[#0d9488]'
                  : 'bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'
              }`}
            >
              {isEn
                ? `All Children (${familyStories.length})`
                : `كل الأطفال (${familyStories.length})`}
            </button>

            {kids.map((c) => {
              const count = familyStories.filter((story) => story.childId === c.id).length;
              const active = effectiveSelectedChildFilter === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  data-testid={`stories-filter-child-${c.id}`}
                  aria-pressed={active}
                  onClick={() => { setSelectedChildFilter(c.id); setVisibleStoryCount(30); }}
                  className={`min-h-11 shrink-0 px-3 py-1 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0d9488] text-white border-[#0d9488]'
                      : 'bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'
                  }`}
                >
                  {String(c.emoji || '').slice(0, 16)} {locText(c.name, lang).slice(0, 60)} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
          {kids.length > 0 && visibleStories.length === 0 ? (
            <NekbaarAgentMoment
              kind="empty"
              profile={parentProfile}
              language={isEn ? 'en' : 'ar'}
              className="lg:col-span-3"
              message={isEn ? 'No saved stories for this family yet.' : 'لا توجد قصص محفوظة للأسرة بعد.'}
              detail={isEn ? 'Create the first story above.' : 'ابدأوا بأول قصة من الجزء أعلاه.'}
            />
          ) : visibleStories.slice(0, visibleStoryCount).map((story) => {
            const storyChild = kids.find((kid) => kid.id === story.childId);
            const storyChildName = (storyChild ? locText(storyChild.name, lang) : story.childName).slice(0, 60);
            const storyChildAge = storyChild ? calculateChildAge(storyChild.birth, lang).label : story.ageStage === 'unknown' ? (isEn ? 'Age not set' : 'العمر غير محدد') : story.ageStage;
            const isSelected = featuredStory?.id === story.id;
            return (
              <button
                type="button"
                key={story.id}
                data-testid={`story-library-card-${String(story.sequenceCode || '').slice(0, 40)}`}
                aria-pressed={isSelected}
                onClick={() => setActiveStoryId(story.id)}
                className={`w-full text-start rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#0d9488] bg-teal-500/5 dark:bg-[#142430] shadow-xs'
                    : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/35 dark:bg-[#142430]/60 hover:border-amber-500/40'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[11px] font-black tabular-nums">
                      {String(story.sequenceCode || '').slice(0, 40)}
                    </span>
                    <span className="text-[11px] font-extrabold text-[#0d9488] dark:text-[#2DD4BF]">
                      👶 {storyChildName} · {storyChildAge}
                    </span>
                  </div>

                  <h4 className="text-xs sm:text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC] leading-snug">
                    {(isEn ? story.titleEn : story.titleAr).slice(0, 160)}
                  </h4>

                  <p className="text-xs font-semibold text-[var(--color-muted)] dark:text-[#CBD5E1] leading-relaxed line-clamp-3">
                    {(isEn ? story.storyBodyEn : story.storyBodyAr).slice(0, 600)}
                  </p>
                </div>

                <div className="pt-2 border-t border-[var(--color-border)]/60 dark:border-[#1E3646] flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="text-amber-800 dark:text-amber-300 truncate max-w-[70%]">
                    🌱 {(isEn ? story.moralTagEn : story.moralTagAr).slice(0, 80)}
                  </span>
                  <span className="text-[var(--color-muted)] dark:text-[#94A3B8] tabular-nums">
                    ⏱️ ≈ {Number.isFinite(story.durationMinutes) ? Math.min(120, Math.max(1, Math.round(story.durationMinutes))) : 1} {isEn ? 'min read' : 'دقائق قراءة تقريبًا'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {visibleStories.length > visibleStoryCount && (
          <button type="button" onClick={(event) => { focusAfterShowMore(event, visibleStories.length - visibleStoryCount, 30); setVisibleStoryCount((count) => count + 30); }} className="min-h-11 w-full rounded-xl border border-amber-300 bg-white px-4 py-2 text-xs font-extrabold text-amber-900 dark:border-[#1E3646] dark:bg-[#142430] dark:text-amber-200 cursor-pointer">
            {isEn ? `Show more stories (${visibleStories.length - visibleStoryCount} left)` : `عرض قصص أخرى (${visibleStories.length - visibleStoryCount} متبقية)`}
          </button>
        )}

        {/* Active Story Reader Panel */}
        {featuredStory && (
          <div
            data-testid="stories-library-reader-panel"
            className="rounded-2xl border border-amber-500/35 bg-amber-50/50 dark:bg-[#142430] p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-black">
                  {String(featuredStory.sequenceCode || '').slice(0, 40)}
                </span>
                <h4 className="text-xs sm:text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
                  {(isEn ? featuredStory.titleEn : featuredStory.titleAr).slice(0, 160)}
                </h4>
              </div>

              {onScheduleStoryTask && (
                <button
                  type="button"
                  aria-disabled={effectiveScheduledStoryIds.includes(featuredStory.id)}
                  onClick={() => {
                    if ((!identityChanged && scheduledRef.current.has(featuredStory.id)) || effectiveScheduledStoryIds.includes(featuredStory.id)) return;
                    scheduledRef.current.add(featuredStory.id);
                    try {
                      onScheduleStoryTask(
                        (isEn ? featuredStory.titleEn : featuredStory.titleAr).slice(0, 160),
                        '08:15 م',
                        featuredStory.childId
                      );
                      setScheduledStoryIds((prev) => [...prev, featuredStory.id]);
                    } catch {
                      scheduledRef.current.delete(featuredStory.id);
                      onShowToast?.(isEn ? 'We could not add this story to the evening routine. Please try again.' : 'لم نتمكن من إضافة القصة إلى روتين المساء. حاولوا مرة أخرى.');
                    }
                  }}
                  className="min-h-11 px-3 py-1 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] focus-visible:ring-offset-2 text-[11px] font-extrabold cursor-pointer"
                >
                  {effectiveScheduledStoryIds.includes(featuredStory.id)
                    ? (isEn ? '✓ Added to evening routine' : '✓ أُضيفت إلى روتين المساء')
                    : `+ ${isEn ? 'Add to Evening Routine' : 'إضافة إلى روتين المساء'}`}
                </button>
              )}
            </div>

            <p className="whitespace-pre-line text-xs sm:text-sm font-semibold text-[var(--color-text)] dark:text-[#F8FAFC] leading-relaxed">
              {(isEn ? featuredStory.storyBodyEn : featuredStory.storyBodyAr).slice(0, 20000)}
            </p>
            {/* لعب تفاعلي بسيط داخل الحدوتة */}
            <div data-testid="story-interactive-play" className="rounded-2xl border border-teal-500/25 bg-white/60 dark:bg-[#0F1B24]/60 p-3.5 space-y-3">
              {/* رفيق الحدوتة للطفل يفضل بشخصية الطفل التيل — ملف الأم
                  بيظهر في لحظات الأهل بس، مش مفروض على الطفل جوه الحكاية. */}
              {/* جرعة شخصية واحدة: الترحيب يختفي لما الاحتفال يظهر تحت. */}
              {!storyCelebrated && (
                <NekbaarAgentMoment
                  kind="welcome"
                  variant="inline"
                  announce={false}
                  profile="child"
                  language={isEn ? 'en' : 'ar'}
                  message={isEn ? '🎲 Play inside the story together' : '🎲 العبوا داخل القصة معًا'}
                  detail={isEn ? 'I am with you in the story — let us choose together.' : 'أنا معكم في القصة، هيا نختار معًا.'}
                />
              )}

              <div className="space-y-1.5">
                <p className="text-[12px] font-bold text-[var(--color-muted)] dark:text-[#CBD5E1]">
                  {isEn ? 'Which path should we take?' : 'من أي طريق نمشي؟'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {([
                    { id: 'garden' as const, ar: '🌳 طريق الشجرة والحديقة', en: '🌳 The tree & garden path', lineAr: 'مشينا بهدوء تحت الشجرة، وسمعنا أوراقها تهمس لنا.', lineEn: 'We walked gently under the tree and heard the leaves whisper.' },
                    { id: 'stars' as const, ar: '⭐ طريق النجوم', en: '⭐ The starry path', lineAr: 'نظرنا إلى السماء، فأنارت كل نجمة خطوة صغيرة أمامنا.', lineEn: 'We looked up, and each star lit a small step ahead.' },
                  ]).map((opt) => (
                    <button key={opt.id} type="button" aria-pressed={effectivePathChoice === opt.id}
                      onClick={() => setPathChoice(opt.id)}
                      className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-extrabold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] ${effectivePathChoice === opt.id ? 'bg-[#0d9488] text-white border-[#0d9488]' : 'bg-[var(--color-surface)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'}`}>
                      {isEn ? opt.en : opt.ar}
                    </button>
                  ))}
                </div>
                {effectivePathChoice && (
                  <p role="status" className="text-xs font-semibold leading-relaxed text-[var(--color-text)] dark:text-[#F8FAFC]">
                    {effectivePathChoice === 'garden'
                      ? (isEn ? 'We walked gently under the tree and heard the leaves whisper.' : 'مشينا بهدوء تحت الشجرة، وسمعنا أوراقها تهمس لنا.')
                      : (isEn ? 'We looked up, and each star lit a small step ahead.' : 'نظرنا إلى السماء، فأنارت كل نجمة خطوة صغيرة أمامنا.')}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-[12px] font-bold text-[var(--color-muted)] dark:text-[#CBD5E1]">
                  {isEn ? 'Tap a character to say hello:' : 'المسوا شخصية لنلقي عليها التحية:'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {([
                    { emoji: '🐦', ar: 'العصفور', en: 'the bird', lineAr: 'قال العصفور: شكرًا لأنكم منحتموني مساحتي بهدوء.', lineEn: 'The bird says: thank you for giving me calm space.' },
                    { emoji: '🌙', ar: 'القمر', en: 'the moon', lineAr: 'ابتسم القمر وقال: اقترب وقت الحكاية من الانتهاء، والنوم قادم بهدوء.', lineEn: 'The moon smiles: story time is ending, and sleep is coming gently.' },
                    { emoji: '🧒', ar: 'بطل القصة', en: 'the story hero', lineAr: 'قال بطل القصة: سعيد لأنني ساعدت وحكيت ما حدث.', lineEn: 'The hero says: I am happy I helped and shared what happened.' },
                  ]).map((ch) => (
                    <button key={ch.emoji} type="button"
                      aria-label={isEn ? `Tap ${ch.en}` : `المسوا ${ch.ar}`}
                      onClick={() => setCharacterLine(isEn ? ch.lineEn : ch.lineAr)}
                      className="min-h-[52px] min-w-[52px] px-3 py-2 rounded-2xl border border-amber-500/35 bg-amber-50 dark:bg-[#142430] text-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] motion-safe:active:scale-95 transition-transform motion-reduce:transition-none">
                      <span aria-hidden="true">{ch.emoji}</span>
                    </button>
                  ))}
                </div>
                {effectiveCharacterLine && <p role="status" className="text-xs font-semibold leading-relaxed text-[var(--color-text)] dark:text-[#F8FAFC]">{effectiveCharacterLine}</p>}
              </div>

              <div className="space-y-1.5">
                <p className="text-[12px] font-bold text-[var(--color-muted)] dark:text-[#CBD5E1]">
                  {isEn ? `Tap the stars to light them (${effectiveTappedStars.length}/5):` : `المسوا النجوم لتضيء (${effectiveTappedStars.length}/٥):`}
                </p>
                <div className="flex flex-wrap gap-2">
                  {[0, 1, 2, 3, 4].map((i) => {
                    const lit = effectiveTappedStars.includes(i);
                    return (
                      <button key={i} type="button" aria-pressed={lit}
                        aria-label={isEn ? `Star ${i + 1}` : `نجمة ${i + 1}`}
                        onClick={() => setTappedStars((prev) => lit ? prev.filter((x) => x !== i) : [...prev, i])}
                        className={`min-h-[48px] min-w-[48px] rounded-full border text-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] motion-safe:active:scale-95 transition-transform motion-reduce:transition-none ${lit ? 'bg-amber-300 border-amber-400 text-slate-950' : 'bg-[var(--color-surface)] dark:bg-[#142430] border-[var(--color-border)] dark:border-[#1E3646] opacity-70'}`}>
                        <span aria-hidden="true">{lit ? '⭐' : '☆'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[12px] font-bold text-[var(--color-muted)] dark:text-[#CBD5E1]">
                  {isEn ? 'Choose how the story ends tonight:' : 'اختاروا نهاية قصة الليلة:'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" aria-pressed={effectiveEndingChoice === 'hug'} onClick={() => setEndingChoice('hug')}
                    className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-extrabold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] ${effectiveEndingChoice === 'hug' ? 'bg-[#FF8C61] text-slate-950 border-[#FF8C61]' : 'bg-[var(--color-surface)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'}`}>
                    {isEn ? '🤗 A warm hug ending' : '🤗 نهاية بحضن دافئ'}
                  </button>
                  <button type="button" aria-pressed={effectiveEndingChoice === 'song'} onClick={() => setEndingChoice('song')}
                    className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-extrabold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] ${effectiveEndingChoice === 'song' ? 'bg-[#FF8C61] text-slate-950 border-[#FF8C61]' : 'bg-[var(--color-surface)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'}`}>
                    {isEn ? '🎵 A quiet song ending' : '🎵 نهاية بأغنية هادئة'}
                  </button>
                </div>
                {effectiveEndingChoice && (
                  <p role="status" className="text-xs font-semibold leading-relaxed text-[var(--color-text)] dark:text-[#F8FAFC]">
                    {effectiveEndingChoice === 'hug'
                      ? (isEn ? 'The story ends with a warm hug and a calm goodnight. 🌙' : 'انتهت القصة بحضن دافئ و«تصبحون على خير» بهدوء. 🌙')
                      : (isEn ? 'The story ends with a quiet song you sing together, then sleep. 🌙' : 'انتهت القصة بأغنية هادئة تغنونها معًا، ثم جاء النوم. 🌙')}
                  </p>
                )}
              </div>

              {storyCelebrated && (
                <NekbaarAgentMoment
                  kind="success"
                  profile="child"
                  language={isEn ? 'en' : 'ar'}
                  message={isEn ? 'Lovely! You finished the story together.' : 'أحسنتم! أكملتم القصة معًا بهدوء.'}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-amber-500/20">
              <button
                type="button"
                data-testid="story-reader-audio-toggle"
                aria-pressed={effectiveIsReadingStory}
                onClick={handleReadStory}
                className="min-h-11 px-4 py-2 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] focus-visible:ring-offset-2 text-xs font-extrabold inline-flex items-center gap-2"
              >
                <span aria-hidden="true">{effectiveIsReadingStory ? '⏹' : '🔊'}</span>
                {effectiveIsReadingStory ? (isEn ? 'Stop listening' : 'إيقاف الاستماع') : (isEn ? 'Listen with device voice (optional)' : 'اسمعوا بصوت الجهاز (اختياري)')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
