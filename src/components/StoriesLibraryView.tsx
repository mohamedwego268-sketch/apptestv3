import React, { useEffect, useMemo, useState } from 'react';
import { Film, Sparkles, Video } from 'lucide-react';
import { calculateChildAge, ChildProfile, LanguageCode, locText } from '../domain/familySpaceCore';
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
  return [
    `١. حين هدأ اليوم، لاحظ ${safeName} ضوءًا صغيرًا يلمع قرب النافذة.`,
    `٢. بدا الضوء كأنه يدعو ${safeName} إلى مغامرة لطيفة عنوانها: «${safeTopic}».`,
    `٣. توقف ${safeName} قليلًا، وتأمل المكان بفضول قبل أن يبدأ الرحلة.`,
    '٤. في الطريق، ظهر عصفور صغير يبحث عن مكان آمن ليستريح فيه.',
    `٥. فكر ${safeName} كيف يمكن المساعدة من غير إخافة العصفور.`,
    '٦. وتذكر أن الهدوء وترك مساحة للآخرين قد يكونان أفضل بداية.',
    `٧. سار ${safeName} في الطريق حتى وجد شجرة لها غصن مريح.`,
    '٨. اقترب العصفور بهدوء عندما شعر أن المكان آمن.',
    '٩. حرك النسيم أوراق الشجرة كأنها تحيي الزائر الصغير.',
    `١٠. اكتشف ${safeName} أن الاستماع والملاحظة مهمان مثل المبادرة والمساعدة.`,
    '١١. وبعد لحظات، وجد العصفور مكانًا مناسبًا ليستريح فيه.',
    '١٢. أضاء النور الصغير مرة أخرى، وكأنه يحتفل بالتصرف اللطيف.',
    `١٣. حملت المغامرة معنى بسيطًا: ${safeMoral}.`,
    `١٤. عاد ${safeName} إلى البيت وحكى أجمل لحظة في الرحلة.`,
    '١٥. انتهى اليوم بابتسامة هادئة ووعد بمغامرة جديدة.',
  ];
}

const MORAL_OPTIONS: Array<{ ar: string; en: string }> = [
  {
    ar: 'الأمان العاطفي والهدوء الحسي',
    en: 'Emotional Security & Sensory Calm',
  },
  {
    ar: 'المشاركة اللطيفة والخيال الإبداعي',
    en: 'Kind Sharing & Creative Imagination',
  },
  {
    ar: 'المسؤولية والثقة بالنفس والامتنان المسائي',
    en: 'Responsibility, Confidence & Evening Gratitude',
  },
  {
    ar: 'التعاون والمحبة بين الإخوة',
    en: 'Sibling Harmony & Kindness',
  },
];

export const StoriesLibraryView: React.FC<StoriesLibraryViewProps> = ({
  lang = 'ar',
  onShowToast,
  onScheduleStoryTask,
  onOpenChildren,
  kids,
}) => {
  const isEn = lang === 'en';
  const master = useMasterController();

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
  const storyCelebrated = endingChoice !== null || tappedStars.length >= 5;

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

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
      onShowToast?.(isEn ? 'Read-aloud is not available on this device.' : 'القراءة الصوتية مش متاحة على الجهاز ده.');
      return;
    }
    if (isReadingStory) {
      window.speechSynthesis.cancel();
      setIsReadingStory(false);
      return;
    }
    window.speechSynthesis.cancel();
    const text = isEn ? featuredStory.storyBodyEn : featuredStory.storyBodyAr;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = isEn ? 'en-US' : 'ar-EG';
    utterance.rate = 0.88;
    utterance.onstart = () => setIsReadingStory(true);
    utterance.onend = () => setIsReadingStory(false);
    utterance.onerror = () => setIsReadingStory(false);
    setIsReadingStory(true);
    window.speechSynthesis.speak(utterance);
  };

  const familyStories = useMemo<BedtimeStoryRecord[]>(() => master.stories.all.filter((story) => {
    const child = kids.find((kid) => kid.id === story.childId);
    if (!child) return false;
    if (story.childRemoteId && child.remoteId) return String(story.childRemoteId) === String(child.remoteId);
    return story.childName === locText(child.name, 'ar') || story.childName === locText(child.name, 'en');
  }), [master.stories.all, kids]);

  const visibleStories = useMemo<BedtimeStoryRecord[]>(() =>
    selectedChildFilter === 'all'
      ? familyStories
      : familyStories.filter((story) => story.childId === selectedChildFilter),
  [familyStories, selectedChildFilter]);

  const featuredStory = useMemo<BedtimeStoryRecord | null>(() => {
    if (activeStoryId) {
      const match = visibleStories.find((s) => s.id === activeStoryId);
      if (match) return match;
    }
    return visibleStories[0] || null;
  }, [activeStoryId, visibleStories]);

  useEffect(() => {
    setPathChoice(null);
    setEndingChoice(null);
    setTappedStars([]);
    setCharacterLine('');
  }, [featuredStory?.id]);

  const handleGenerateStory = async () => {
    setIsGenerating(true);
    try {
      const childMeta = kids.find((kid) => kid.id === generatorChildId);
      if (!childMeta) {
        onShowToast?.(isEn ? 'Add a child profile first to make a story with their name.' : 'ضيفوا ملف طفل الأول عشان نعمل حدوتة باسمه.');
        return;
      }
      const childName = locText(childMeta.name, lang);
      const childNameAr = locText(childMeta.name, 'ar');
      const childNameEn = locText(childMeta.name, 'en');
      const moralObj = MORAL_OPTIONS[selectedMoralIdx] || MORAL_OPTIONS[0];
      const storyTheme = themePrompt.trim().slice(0, 120) || (isEn ? 'A gentle family adventure' : 'مغامرة عائلية لطيفة');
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

      setActiveStoryId(created.id);
      setSelectedChildFilter(childMeta.id);
      setThemePrompt('');

      onShowToast?.(
        isEn
          ? `✨ Saved a new bedtime story for ${childName}!`
          : `✨ اتعملت واتحفظت حدوتة جديدة لـ ${childName}!`
      );
    } catch {
      onShowToast?.(isEn ? 'We could not save the story. Please try again.' : 'معرفناش نحفظ الحدوتة. جرّبوا مرة تانية.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div
      id="stories-library-view"
      data-testid="stories-library-view"
      dir={isEn ? 'ltr' : 'rtl'}
      className="rounded-[22px] border border-amber-500/35 dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#0F1B24] p-4 sm:p-5 space-y-5 shadow-xs"
    >
      {/* Library Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]/60 dark:border-[#1E3646]">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-2">
            <span className="text-sm">🌙</span>
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
              {isEn
                ? 'Bedtime Stories Library'
                : 'مكتبة حواديت قبل النوم'}
            </span>
          </div>
          <h3 className="text-sm sm:text-base font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
            {isEn
              ? 'A Story with Your Child’s Name and Your Chosen Theme'
              : 'حدوتة باسم طفلك وفكرة من اختياركم'}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-2xl bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-black">
            📚 {familyStories.length} {isEn ? 'Saved Stories' : 'حواديت محفوظة'}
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
                {isEn ? 'A visual story idea' : 'فكرة حدوتة بصرية'}
              </h3>
              <span className="rounded-full border border-amber-200/40 bg-amber-300/20 px-2.5 py-1 text-[11px] font-black text-amber-100">
                {isEn ? 'Not available yet' : 'لسه مش متاحة'}
              </span>
            </div>
            <p className="max-w-xl text-xs leading-6 text-white/80">
              {isEn
                ? 'A preview of an idea: your child as the hero of an animated story with their name and photo. This is not available yet.'
                : 'دي معاينة لفكرة: طفلك بطل فيديو قصصي باسمه وصورته. الفكرة لسه مش متاحة.'}
            </p>
          </div>
        </div>

        <div className="relative mt-4 flex items-center gap-3 rounded-2xl border border-white/15 bg-black/15 p-3">
          <div className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-white/25 bg-white/10">
            {kids.find((kid) => kid.id === generatorChildId)?.photoDataUrl ? (
              <img
                src={kids.find((kid) => kid.id === generatorChildId)?.photoDataUrl}
                alt={isEn ? 'Selected child preview' : 'معاينة صورة الطفل المختار'}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-3xl" aria-hidden="true">
                {kids.find((kid) => kid.id === generatorChildId)?.emoji || '🧒'}
              </span>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-tl-lg bg-white text-teal-800">
              <Sparkles size={13} aria-hidden="true" />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold text-white">{isEn ? 'The future hero' : 'بطل الحكاية'}</p>
            <p className="truncate text-sm font-black">
              {kids.find((kid) => kid.id === generatorChildId)
                ? locText(kids.find((kid) => kid.id === generatorChildId)!.name, lang)
                : isEn ? 'Your child' : 'طفلك'}
            </p>
            <p className="mt-0.5 text-[12px] leading-5 text-white">
              {isEn ? 'With their photo and name' : 'بصورته واسمه'}
            </p>
          </div>
          <Video size={25} className="shrink-0 text-cyan-100/90" aria-hidden="true" />
        </div>

        <button
          type="button"
          disabled
          aria-disabled="true"
          data-testid="story-visual-video-disabled"
          className="relative mt-3 flex min-h-[44px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-black text-white/65"
        >
          <Video size={15} aria-hidden="true" />
          {isEn ? 'Visual story video · Not available yet' : 'فيديو الحكاية · لسه مش متاح'}
        </button>
      </section>

      {/* Story Generator Controls */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-50/40 dark:bg-[#142430]/80 p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
            ✨{' '}
            {isEn
              ? 'Make a bedtime story for your child'
              : 'اعملوا حدوتة قبل النوم لطفلكم'}
          </span>
        </div>

        {/* Select Target Child for Generation */}
        {kids.length === 0 ? (
          <div className="rounded-xl border border-dashed border-amber-500/40 bg-amber-50/50 dark:bg-[#142430] p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[var(--color-muted)] dark:text-[#CBD5E1]">{isEn ? 'Add a child profile so each story is saved with the right child.' : 'ضيفوا ملف طفل عشان كل حدوتة تتحفظ مع الطفل الصح.'}</p>
            {onOpenChildren && <button type="button" onClick={onOpenChildren} className="min-h-11 rounded-xl bg-[#0d9488] px-4 py-2 text-xs font-black text-white">{isEn ? 'Open child profiles' : 'افتحوا ملفات الأطفال'}</button>}
          </div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {kids.map((c) => {
            const childName = locText(c.name, lang);
            const childAge = calculateChildAge(c.birth, lang).label;
            const active = generatorChildId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                data-testid={`story-gen-select-child-${c.id}`}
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
                  <span className="text-lg shrink-0">{c.emoji}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-black truncate">{childName}</div>
                    <div
                      className={`text-[11px] font-bold truncate ${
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
            <label className="block text-[11px] font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
              {isEn ? 'Story Idea or Theme:' : 'فكرة الحدوتة أو بطل القصة:'}
            </label>
            <input
              type="text"
              data-testid="stories-library-theme-input"
              value={themePrompt}
              onChange={(e) => setThemePrompt(e.target.value)}
              placeholder={
                isEn
                  ? 'e.g. A friendly star visiting our home in Dammam...'
                  : 'مثال: نجمة المساء التي زارت غرفة أطفالنا...'
              }
              className="w-full min-h-11 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#0B131A] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] dark:text-[#F8FAFC]"
            />
          </div>

          <div className="lg:col-span-4 space-y-1">
            <label className="block text-[11px] font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
              {isEn ? 'Moral & Educational Preference:' : 'القيمة التربوية المفضلة:'}
            </label>
            <select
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
              disabled={isGenerating || kids.length === 0}
              onClick={handleGenerateStory}
              className="w-full min-h-11 px-4 py-2 rounded-xl bg-[#FF8C61] hover:bg-[#e86a3d] disabled:opacity-60 text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] focus-visible:ring-offset-2 text-xs font-black shadow-xs transition-all cursor-pointer"
            >
              {isGenerating
                ? isEn
                  ? 'Making your story...'
                  : 'بنعمل الحدوتة...'
                : kids.length === 0
                ? isEn ? 'Add a child profile first' : 'ضيفوا ملف طفل الأول'
                : isEn
                ? '✨ Make a bedtime story'
                : '✨ اعملوا حدوتة جديدة'}
            </button>
          </div>
        </div>
      </div>

      {/* Filter Tabs per Child + Story Cards Grid */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="stories-filter-all"
              onClick={() => setSelectedChildFilter('all')}
              className={`min-h-11 px-3 py-1 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                selectedChildFilter === 'all'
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
              const active = selectedChildFilter === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  data-testid={`stories-filter-child-${c.id}`}
                  onClick={() => setSelectedChildFilter(c.id)}
                  className={`min-h-11 px-3 py-1 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0d9488] text-white border-[#0d9488]'
                      : 'bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'
                  }`}
                >
                  {c.emoji} {locText(c.name, lang)} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
          {kids.length === 0 ? (
            <div className="lg:col-span-3 rounded-xl bg-[var(--color-control-muted)]/40 dark:bg-[#142430] p-4 text-center text-xs font-semibold text-[var(--color-muted)]">{isEn ? 'Add a child profile to start a personalized story library.' : 'أضف ملف طفل لبدء مكتبة حواديت مخصصة.'}</div>
          ) : visibleStories.length === 0 ? (
            <div className="lg:col-span-3 rounded-xl border border-dashed border-amber-500/35 bg-amber-50/40 dark:bg-[#142430] p-4 text-center text-xs font-semibold text-[var(--color-muted)]">{isEn ? 'No saved stories for this family yet. Create the first story above.' : 'لسه مفيش حواديت محفوظة للأسرة. ابدأوا بأول حدوتة من الجزء اللي فوق.'}</div>
          ) : visibleStories.map((story) => {
            const storyChild = kids.find((kid) => kid.id === story.childId);
            const storyChildName = storyChild ? locText(storyChild.name, lang) : story.childName;
            const storyChildAge = storyChild ? calculateChildAge(storyChild.birth, lang).label : story.ageStage === 'unknown' ? (isEn ? 'Age not set' : 'العمر غير محدد') : story.ageStage;
            const isSelected = featuredStory?.id === story.id;
            return (
              <button
                type="button"
                key={story.id}
                data-testid={`story-library-card-${story.sequenceCode}`}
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
                      {story.sequenceCode}
                    </span>
                    <span className="text-[11px] font-extrabold text-[#0d9488] dark:text-[#2DD4BF]">
                      👶 {storyChildName} · {storyChildAge}
                    </span>
                  </div>

                  <h4 className="text-xs sm:text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC] leading-snug">
                    {isEn ? story.titleEn : story.titleAr}
                  </h4>

                  <p className="text-xs font-semibold text-[var(--color-muted)] dark:text-[#CBD5E1] leading-relaxed line-clamp-3">
                    {isEn ? story.storyBodyEn : story.storyBodyAr}
                  </p>
                </div>

                <div className="pt-2 border-t border-[var(--color-border)]/60 dark:border-[#1E3646] flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="text-amber-800 dark:text-amber-300 truncate max-w-[70%]">
                    🌱 {isEn ? story.moralTagEn : story.moralTagAr}
                  </span>
                  <span className="text-[var(--color-muted)] dark:text-[#94A3B8] tabular-nums">
                    ⏱️ ≈ {story.durationMinutes} {isEn ? 'min read' : 'دقائق قراءة تقريبًا'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Story Reader Panel */}
        {featuredStory && (
          <div
            data-testid="stories-library-reader-panel"
            className="rounded-2xl border border-amber-500/35 bg-amber-50/50 dark:bg-[#142430] p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-black">
                  {featuredStory.sequenceCode}
                </span>
                <h4 className="text-xs sm:text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
                  {isEn ? featuredStory.titleEn : featuredStory.titleAr}
                </h4>
              </div>

              {onScheduleStoryTask && (
                <button
                  type="button"
                  onClick={() =>
                    onScheduleStoryTask(
                      isEn ? featuredStory.titleEn : featuredStory.titleAr,
                      '08:15 م',
                      featuredStory.childId
                    )
                  }
                  className="min-h-11 px-3 py-1 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] focus-visible:ring-offset-2 text-[11px] font-extrabold cursor-pointer"
                >
                  + {isEn ? 'Add to Evening Routine' : 'جدولة في روتين المساء'}
                </button>
              )}
            </div>

            <p className="text-xs sm:text-sm font-semibold text-[var(--color-text)] dark:text-[#F8FAFC] leading-relaxed">
              {isEn ? featuredStory.storyBodyEn : featuredStory.storyBodyAr}
            </p>
            {/* لعب تفاعلي بسيط داخل الحدوتة */}
            <div data-testid="story-interactive-play" className="rounded-2xl border border-teal-500/25 bg-white/60 dark:bg-[#0F1B24]/60 p-3.5 space-y-3">
              <style>{`
                @keyframes nekbaar-story-float { 0%{transform:translateY(0) scale(1)} 50%{transform:translateY(-6px) scale(1.08)} 100%{transform:translateY(0) scale(1)} }
                .nekbaar-story-celebrate span { display:inline-block; animation: nekbaar-story-float 1.6s ease-in-out infinite; }
                .nekbaar-story-celebrate span:nth-child(2){animation-delay:.15s}
                .nekbaar-story-celebrate span:nth-child(3){animation-delay:.3s}
                .nekbaar-story-celebrate span:nth-child(4){animation-delay:.45s}
                .nekbaar-story-celebrate span:nth-child(5){animation-delay:.6s}
                @media (prefers-reduced-motion: reduce) {
                  .nekbaar-story-celebrate span { animation: none !important; }
                }
              `}</style>
              <p className="text-xs font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
                {isEn ? '🎲 Play inside the story together' : '🎲 العبوا جوه الحدوتة سوا'}
              </p>

              <div className="space-y-1.5">
                <p className="text-[12px] font-bold text-[var(--color-muted)] dark:text-[#CBD5E1]">
                  {isEn ? 'Which path should we take?' : 'نمشي من أنهي طريق؟'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {([
                    { id: 'garden' as const, ar: '🌳 طريق الشجرة والحديقة', en: '🌳 The tree & garden path', lineAr: 'مشينا بهدوء تحت الشجرة، وسمعنا صوت الورق بيهمس لينا.', lineEn: 'We walked gently under the tree and heard the leaves whisper.' },
                    { id: 'stars' as const, ar: '⭐ طريق النجوم', en: '⭐ The starry path', lineAr: 'بصّينا للسما، وكل نجمة نوّرت خطوة صغيرة قدامنا.', lineEn: 'We looked up, and each star lit a small step ahead.' },
                  ]).map((opt) => (
                    <button key={opt.id} type="button" aria-pressed={pathChoice === opt.id}
                      onClick={() => setPathChoice(opt.id)}
                      className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-extrabold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] ${pathChoice === opt.id ? 'bg-[#0d9488] text-white border-[#0d9488]' : 'bg-[var(--color-surface)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'}`}>
                      {isEn ? opt.en : opt.ar}
                    </button>
                  ))}
                </div>
                {pathChoice && (
                  <p role="status" className="text-xs font-semibold leading-relaxed text-[var(--color-text)] dark:text-[#F8FAFC]">
                    {pathChoice === 'garden'
                      ? (isEn ? 'We walked gently under the tree and heard the leaves whisper.' : 'مشينا بهدوء تحت الشجرة، وسمعنا صوت الورق بيهمس لينا.')
                      : (isEn ? 'We looked up, and each star lit a small step ahead.' : 'بصّينا للسما، وكل نجمة نوّرت خطوة صغيرة قدامنا.')}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-[12px] font-bold text-[var(--color-muted)] dark:text-[#CBD5E1]">
                  {isEn ? 'Tap a character to say hello:' : 'دوسوا على شخصية عشان نسلّم عليها:'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {([
                    { emoji: '🐦', ar: 'العصفور', en: 'the bird', lineAr: 'العصفور قال: شكرًا إنكم اديتوني مساحتي بهدوء.', lineEn: 'The bird says: thank you for giving me calm space.' },
                    { emoji: '🌙', ar: 'القمر', en: 'the moon', lineAr: 'القمر ابتسم وقال: وقت الحكاية قرب يخلص، والنوم جاي بهدوء.', lineEn: 'The moon smiles: story time is ending, and sleep is coming gently.' },
                    { emoji: '🧒', ar: 'بطل الحدوتة', en: 'the story hero', lineAr: 'بطل الحدوتة قال: أنا مبسوط إني ساعدت وحكيت اللي حصل.', lineEn: 'The hero says: I am happy I helped and shared what happened.' },
                  ]).map((ch) => (
                    <button key={ch.emoji} type="button"
                      aria-label={isEn ? `Tap ${ch.en}` : `دوسوا على ${ch.ar}`}
                      onClick={() => setCharacterLine(isEn ? ch.lineEn : ch.lineAr)}
                      className="min-h-[52px] min-w-[52px] px-3 py-2 rounded-2xl border border-amber-500/35 bg-amber-50 dark:bg-[#142430] text-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] active:scale-95 transition-transform">
                      <span aria-hidden="true">{ch.emoji}</span>
                    </button>
                  ))}
                </div>
                {characterLine && <p role="status" className="text-xs font-semibold leading-relaxed text-[var(--color-text)] dark:text-[#F8FAFC]">{characterLine}</p>}
              </div>

              <div className="space-y-1.5">
                <p className="text-[12px] font-bold text-[var(--color-muted)] dark:text-[#CBD5E1]">
                  {isEn ? `Tap the stars to light them (${tappedStars.length}/5):` : `دوسوا على النجوم عشان تنوّر (${tappedStars.length}/٥):`}
                </p>
                <div className="flex flex-wrap gap-2">
                  {[0, 1, 2, 3, 4].map((i) => {
                    const lit = tappedStars.includes(i);
                    return (
                      <button key={i} type="button" aria-pressed={lit}
                        aria-label={isEn ? `Star ${i + 1}` : `نجمة ${i + 1}`}
                        onClick={() => setTappedStars((prev) => lit ? prev.filter((x) => x !== i) : [...prev, i])}
                        className={`min-h-[48px] min-w-[48px] rounded-full border text-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] active:scale-95 transition-transform ${lit ? 'bg-amber-300 border-amber-400 text-slate-950' : 'bg-[var(--color-surface)] dark:bg-[#142430] border-[var(--color-border)] dark:border-[#1E3646] opacity-70'}`}>
                        <span aria-hidden="true">{lit ? '⭐' : '☆'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[12px] font-bold text-[var(--color-muted)] dark:text-[#CBD5E1]">
                  {isEn ? 'Choose how the story ends tonight:' : 'اختاروا نهاية الحدوتة الليلة دي:'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" aria-pressed={endingChoice === 'hug'} onClick={() => setEndingChoice('hug')}
                    className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-extrabold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] ${endingChoice === 'hug' ? 'bg-[#FF8C61] text-slate-950 border-[#FF8C61]' : 'bg-[var(--color-surface)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'}`}>
                    {isEn ? '🤗 A warm hug ending' : '🤗 نهاية بحضن دافي'}
                  </button>
                  <button type="button" aria-pressed={endingChoice === 'song'} onClick={() => setEndingChoice('song')}
                    className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-extrabold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] ${endingChoice === 'song' ? 'bg-[#FF8C61] text-slate-950 border-[#FF8C61]' : 'bg-[var(--color-surface)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'}`}>
                    {isEn ? '🎵 A quiet song ending' : '🎵 نهاية بأغنية هادية'}
                  </button>
                </div>
                {endingChoice && (
                  <p role="status" className="text-xs font-semibold leading-relaxed text-[var(--color-text)] dark:text-[#F8FAFC]">
                    {endingChoice === 'hug'
                      ? (isEn ? 'The story ends with a warm hug and a calm goodnight. 🌙' : 'خلصت الحدوتة بحضن دافي و«تصبحوا على خير» بهدوء. 🌙')
                      : (isEn ? 'The story ends with a quiet song you sing together, then sleep. 🌙' : 'خلصت الحدوتة بأغنية هادية تغنوها سوا، وبعدها النوم. 🌙')}
                  </p>
                )}
              </div>

              {storyCelebrated && (
                <div role="status" className="nekbaar-story-celebrate rounded-xl bg-amber-100/80 dark:bg-amber-500/10 px-3 py-2.5 text-center">
                  <div aria-hidden="true" className="text-lg leading-none"><span>⭐</span><span>🌙</span><span>💛</span><span>⭐</span><span>✨</span></div>
                  <p className="mt-1.5 text-xs font-black text-amber-900 dark:text-amber-200">
                    {isEn ? 'Lovely! You finished the story together.' : 'برافو! كمّلتم الحدوتة سوا بهدوء.'}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-500/20">
              <p className="text-[12px] text-[var(--color-muted)] dark:text-[#94A3B8]">
                {isEn ? 'Optional: listen using your device voice' : 'اختياري: اسمعوا الحدوتة بصوت جهازكم'}
              </p>
              <button
                type="button"
                data-testid="story-reader-audio-toggle"
                onClick={handleReadStory}
                className="min-h-11 px-4 py-2 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] focus-visible:ring-offset-2 text-xs font-extrabold inline-flex items-center gap-2"
              >
                <span aria-hidden="true">{isReadingStory ? '⏹' : '🔊'}</span>
                {isReadingStory ? (isEn ? 'Stop listening' : 'إيقاف الاستماع') : (isEn ? 'Listen with device voice (optional)' : 'اسمعوا بصوت الجهاز (اختياري)')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
