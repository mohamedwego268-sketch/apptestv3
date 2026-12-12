import React, { useEffect, useMemo, useRef, useState } from 'react';
import { locText, type ChildProfile, type LanguageCode } from '../domain/familySpaceCore';
import {
  extractProfileSignals,
  rankDynamicContent,
  type RecommendationProfile,
} from '../domain/contentRecommendationEngine';
import { clearDynamicContentCatalogCache, fetchDynamicContentCatalog, signDynamicContentMedia } from '../services/dynamicContentService';
import { safeHttpsUrl } from '../services/safeHttpsUrl';
import { supabaseClient } from '../services/supabaseService';

interface HomeDynamicContentSectionProps {
  child?: ChildProfile;
  language: LanguageCode;
  recentRecords?: RecommendationProfile['recentRecords'];
}

const contentTypeLabel = (type: string, isEn: boolean): string => {
  const labels: Record<string, [string, string]> = {
    tip: ['نصيحة', 'Tip'],
    activity: ['نشاط', 'Activity'],
    guide: ['دليل', 'Guide'],
    article: ['مقال', 'Article'],
    video: ['فيديو', 'Video'],
    audio: ['صوت', 'Audio'],
    story: ['قصة', 'Story'],
    exercise: ['تمرين', 'Exercise'],
  };
  // نوع غير معروف يتقال «محتوى» زي ما هو، مش يتلبس اسم «نصيحة» بصمت.
  const pair = labels[type] || ['محتوى', 'Content'];
  return isEn ? pair[1] : pair[0];
};

export const HomeDynamicContentSection: React.FC<HomeDynamicContentSectionProps> = ({
  child,
  language,
  recentRecords,
}) => {
  const isEn = language === 'en';
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof fetchDynamicContentCatalog>>['items']>([]);
  const [loaded, setLoaded] = useState(false);
  const [authGeneration, setAuthGeneration] = useState(0);

  useEffect(() => {
    let active = true;
    let requestVersion = 0;
    const loadCatalog = (forceRefresh = false) => {
      const version = ++requestVersion;
      void fetchDynamicContentCatalog(forceRefresh, { deferMediaSigning: true }).then((result) => {
        if (!active || version !== requestVersion) return;
        setCatalog(result.items);
        setLoaded(true);
      });
    };

    loadCatalog();
    let authTimer: number | undefined;
    const authListener = supabaseClient?.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT' && event !== 'USER_UPDATED') return;
      // طلب كتالوج/توقيع بدأ قبل تبديل الحساب ما يرجعش بنتيجته بعده.
      requestVersion += 1;
      setAuthGeneration((generation) => generation + 1);
      setCatalog([]);
      setLoaded(false);
      // روابط موقعة/أخطاء حساب سابق ما تفضلش لحساب جديد بنفس معرف المحتوى.
      setSignedState({ scope: '', items: {} });
      setMediaErrorState({ scope: '', ids: {} });
      clearDynamicContentCatalogCache();
      if (authTimer !== undefined) window.clearTimeout(authTimer);
      authTimer = window.setTimeout(() => loadCatalog(true), 0);
    });

    return () => {
      active = false;
      if (authTimer !== undefined) window.clearTimeout(authTimer);
      authListener?.data.subscription.unsubscribe();
    };
  }, []);

  const profile = useMemo<RecommendationProfile | null>(
    () => child ? { child, language, recentRecords } : null,
    [child, language, recentRecords],
  );
  const signals = useMemo(() => profile ? extractProfileSignals(profile) : null, [profile]);
  // جمهور السطح: البيت سطح ظاهر للطفل، والمكوّن ما بيوصلهوش سياق
  // «ولي أمر فقط» صريح — فاللي يظهر هنا محتوى طفل/أسرة عام بس.
  // محتوى الأهل والحساس مكانه أسطح الأهل، وما يظهرش هنا حتى بعلامة تحذير.
  const childVisibleCatalog = useMemo(
    () => catalog.filter(
      (item) => item.safety_level === 'general' && (item.audience === 'child' || item.audience === 'family'),
    ),
    [catalog],
  );
  const recommendations = useMemo(
    () => profile ? rankDynamicContent(childVisibleCatalog, profile, { limit: 2 }) : [],
    [childVisibleCatalog, profile],
  );
  // التوقيع بعد اختيار التوصيات المعروضة بس، وخطأ الوسائط صريح
  // بزر إعادة — مش اختفاء صامت ولا رابط منتهي من غير ما حد يعرف.
  const [signedState, setSignedState] = useState<{ scope: string; items: Record<string, (typeof recommendations)[number]['item']> }>({ scope: '', items: {} });
  const [mediaErrorState, setMediaErrorState] = useState<{ scope: string; ids: Record<string, boolean> }>({ scope: '', ids: {} });
  const [mediaRetryKey, setMediaRetryKey] = useState(0);
  const recommendationKey = recommendations.map(({ item }) => item.id).join('|');
  const childIdentity = child ? `${child.id}:${child.remoteId || child.birth || ''}` : 'none';
  const childIdentityRef = useRef(childIdentity);
  useEffect(() => {
    if (childIdentityRef.current === childIdentity) return;
    childIdentityRef.current = childIdentity;
  }, [childIdentity]);
  const mediaScope = `${authGeneration}:${childIdentity}:${recommendationKey}:${mediaRetryKey}`;
  const signedItems = signedState.scope === mediaScope ? signedState.items : {};
  const mediaErrorIds = mediaErrorState.scope === mediaScope ? mediaErrorState.ids : {};
  const setMediaErrorIds = (update: (prev: Record<string, boolean>) => Record<string, boolean>) =>
    setMediaErrorState((prev) => ({ scope: mediaScope, ids: update(prev.scope === mediaScope ? prev.ids : {}) }));
  useEffect(() => {
    const selected = recommendations.map(({ item }) => item).filter((item) => item.media_asset_id);
    if (!selected.length) return;
    let active = true;
    void signDynamicContentMedia(selected).then((signed) => {
      if (!active) return;
      setSignedState({ scope: mediaScope, items: Object.fromEntries(signed.map((item) => [item.id, item])) });
      setMediaErrorState((prev) => {
        const next = { ...(prev.scope === mediaScope ? prev.ids : {}) };
        signed.forEach((item) => { if (item.media_url) delete next[item.id]; else next[item.id] = true; });
        return { scope: mediaScope, ids: next };
      });
    }).catch(() => {
      if (!active) return;
      setMediaErrorState((prev) => ({ scope: mediaScope, ids: { ...(prev.scope === mediaScope ? prev.ids : {}), ...Object.fromEntries(selected.map((item) => [item.id, true])) } }));
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recommendationKey, mediaRetryKey, childIdentity, authGeneration]);

  const personalIdeas = useMemo(() => {
    if (!signals) return [];
    const capSignal = (value: string) => value.trim().slice(0, 60);
    const stage = signals.ageMonths === null ? 'unknown' : signals.ageMonths < 24 ? 'baby' : signals.ageMonths < 48 ? 'preschool' : signals.ageMonths < 72 ? 'early' : 'older';
    const ideas: Array<{ id: string; icon: string; label: string; title: string; body: string; tag: string }> = [];
    if (signals.interests[0]?.trim()) ideas.push({
      id: 'interest', icon: '🔎', label: isEn ? 'From saved interests' : 'من الاهتمامات المسجلة',
      title: isEn ? 'Explore ' + capSignal(signals.interests[0]) + ' together' : 'نكتشف ' + capSignal(signals.interests[0]) + ' سوا',
      body: stage === 'baby'
        ? (isEn ? 'Explore it together through safe objects, names and gentle sounds.' : 'استكشفوه سوا بأشياء آمنة، وسمّوا الأشياء والأصوات اللي حواليكم.')
        : stage === 'preschool'
          ? (isEn ? 'Find three related things and let your child name or sort them.' : 'دوروا على 3 حاجات مرتبطة بالاهتمام ده، وخلوا التسمية أو التصنيف لعبة صغيرة.')
          : stage === 'early'
            ? (isEn ? 'Turn it into a small drawing, building or storytelling challenge.' : 'حوّلوا الاهتمام ده لتحدي رسم أو تركيب أو حكاية صغيرة.')
            : (isEn ? 'Invite your child to make a mini project and explain one discovery.' : 'مشروع صغير عن الموضوع، وبعدها حكاية صغيرة عن أكتر حاجة لفتت النظر.'),
      tag: capSignal(signals.interests[0]),
    });
    if (signals.hobbies[0]?.trim()) ideas.push({
      id: 'hobby', icon: '🎨', label: isEn ? 'A favourite hobby' : 'هواية مفضلة',
      title: isEn ? 'Time for ' + capSignal(signals.hobbies[0]) : 'وقت ممتع لـ' + capSignal(signals.hobbies[0]),
      body: stage === 'preschool'
        ? (isEn ? 'Offer two simple ways to enjoy it and let your child choose.' : 'اعرضوا طريقتين بسيطتين للهواية وسيبوا الاختيار حر.')
        : (isEn ? 'Set a tiny creative challenge and celebrate the effort, not the result.' : 'اعملوا تحدي إبداعي صغير واحتفلوا بالمحاولة مش بالنتيجة.'),
      tag: capSignal(signals.hobbies[0]),
    });
    if (signals.sports[0]?.trim()) ideas.push({
      id: 'sport', icon: '⚽', label: isEn ? 'Favourite sport' : 'رياضة مفضلة',
      title: isEn ? 'A small step in ' + capSignal(signals.sports[0]) : 'خطوة صغيرة في ' + capSignal(signals.sports[0]),
      body: isEn ? 'Choose one enjoyable skill to practise safely, with breaks and no pressure to compete.' : 'اختاروا مهارة واحدة ممتعة للتدريب بأمان، مع فواصل ومن غير ضغط منافسة.',
      tag: capSignal(signals.sports[0]),
    });
    if (ideas.length < 3 && signals.recentTopics.includes('wellbeing')) ideas.push({
      id: 'connection', icon: '💛', label: isEn ? 'A moment to connect' : 'لحظة تواصل',
      title: isEn ? 'A gentle check-in' : 'دقيقة نسمع فيها بعض',
      body: isEn ? 'Give your child space to describe their day without rushing to solve.' : 'ادّوا مساحة لحكاية اليوم، من غير استعجال في تقديم الحلول.',
      tag: isEn ? 'Connection' : 'تواصل',
    });
    if (ideas.length < 3 && signals.recentTopics.includes('sports')) ideas.push({
      id: 'movement', icon: '🏃', label: isEn ? 'From a recent activity' : 'من نشاط أخير',
      title: isEn ? 'Keep movement playful' : 'خلّوا الحركة ممتعة',
      body: isEn ? 'Ask which part of the recent activity your child enjoyed most.' : 'اسألوا: إيه أكتر جزء كان ممتع في النشاط الأخير؟ وابدأوا منه المرة الجاية.',
      tag: isEn ? 'Movement' : 'حركة',
    });
    if (ideas.length < 3 && signals.recentTopics.includes('nutrition')) ideas.push({
      id: 'routine', icon: '🥣', label: isEn ? 'From the daily log' : 'من سجل اليوم',
      title: isEn ? 'Notice food preferences' : 'لاحظوا التفضيلات في الأكل',
      body: isEn ? 'Let your child help with one suitable meal task under adult supervision.' : 'مشاركة صغيرة في اختيار أو تجهيز جزء مناسب من الوجبة، تحت إشراف حد كبير.',
      tag: isEn ? 'Daily routine' : 'روتين يومي',
    });
    if (ideas.length < 3 && signals.recentTopics.includes('sleep')) ideas.push({
      id: 'sleep', icon: '🌙', label: isEn ? 'From the sleep log' : 'من سجل النوم',
      title: isEn ? 'A calmer evening transition' : 'انتقال أهدى لنهاية اليوم',
      body: isEn ? 'Keep the next step predictable and give your child a little time to wind down.' : 'خلّوا الخطوة الجاية متوقعة، وسيبوا وقت بسيط للانتقال من نشاط اليوم للهدوء.',
      tag: isEn ? 'Evening routine' : 'روتين المساء',
    });
    if (ideas.length < 3 && signals.recentTopics.includes('routine')) ideas.push({
      id: 'routine-check', icon: '🧩', label: isEn ? 'From the daily routine' : 'من الروتين اليومي',
      title: isEn ? 'One small shared task' : 'مهمة صغيرة نعملها سوا',
      body: isEn ? 'Choose one age-appropriate task and let your child take part at their own pace.' : 'اختاروا مهمة واحدة مناسبة للعمر، والمشاركة تكون على مهل.',
      tag: isEn ? 'Family routine' : 'روتين الأسرة',
    });
    if (!ideas.length) ideas.push({
      id: 'profile', icon: '✨', label: isEn ? 'Make it more personal' : 'خلّيها أقرب',
      title: isEn ? 'Add interests and hobbies' : 'ضيفوا الاهتمامات والهوايات',
      body: isEn ? 'A few favourite things in the profile make suggestions feel more personal.' : 'شوية حاجات محبوبة في الملف تخلي الاقتراحات أقرب للشخصية.',
      tag: isEn ? 'Child profile' : 'ملف الطفل',
    });
    // نفس الاهتمام ممكن يبقى مسجل هواية ورياضة كمان — بطاقة واحدة تكفي.
    const seenTags = new Set<string>();
    return ideas.filter((idea) => {
      const key = idea.tag.trim().toLocaleLowerCase();
      if (!key || seenTags.has(key)) return false;
      seenTags.add(key);
      return true;
    }).slice(0, 3);
  }, [signals, isEn]);

  // صوت واحد بس في المرة: تشغيل وسائط يوقف أي وسائط تانية في القسم.
  const pauseOtherMedia = (event: React.SyntheticEvent<HTMLMediaElement>) => {
    const current = event.currentTarget;
    // حضور صوتي واحد في الصفحة كلها، مش القسم ده بس.
    document.querySelectorAll('video, audio').forEach((media) => {
      if (media !== current) (media as HTMLMediaElement).pause();
    });
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  };

  const sectionRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const pauseSectionMedia = () => {
      sectionRef.current?.querySelectorAll<HTMLMediaElement>('video, audio').forEach((media) => media.pause());
    };
    const pauseWhenHidden = () => {
      if (document.visibilityState === 'hidden') pauseSectionMedia();
    };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    const section = sectionRef.current;
    const observer = section && typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) pauseSectionMedia(); }, { threshold: 0.05 })
      : null;
    if (section) observer?.observe(section);
    return () => {
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      observer?.disconnect();
      pauseSectionMedia();
    };
  }, [childIdentity]);

  if (!child || !signals) return null;

  return (
    <section
      ref={sectionRef}
      data-testid="home-dynamic-content"
      aria-labelledby="home-dynamic-content-title"
      dir={isEn ? 'ltr' : 'rtl'}
      className="relative overflow-hidden rounded-3xl border border-teal-500/15 bg-gradient-to-br from-white via-white to-slate-50/80 p-4 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.28)] dark:border-[#1E3646] dark:from-[#101D26] dark:via-[#101D26] dark:to-[#142430] sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="home-dynamic-content-title" className="text-sm font-black text-[var(--color-text)] dark:text-white">
            {isEn ? `Small ideas for ${locText(child.name, language).slice(0, 60)} today` : `أفكار صغيرة لـ${locText(child.name, language).slice(0, 60)} النهاردة`}
          </h2>
          <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-muted)] dark:text-[#94A3B8]">
            {isEn
              ? 'Quick ideas from the saved age, interests and activities — plus extra content when available.'
              : 'أفكار سريعة من العمر والاهتمامات والأنشطة المسجلة، ومحتوى إضافي لو متاح.'}
          </p>
        </div>
        <span className="max-w-full break-words rounded-full border border-teal-500/15 leading-snug bg-teal-500/10 px-3 py-1.5 text-[11px] font-extrabold text-teal-800 dark:text-teal-200">
          {signals.ageMonths === null ? (isEn ? 'Age not set' : 'العمر غير محدد') : signals.ageMonths < 24 ? (isEn ? '0–2 years' : '0–2 سنة') : signals.ageMonths < 48 ? (isEn ? '2–4 years' : '2–4 سنوات') : signals.ageMonths < 72 ? (isEn ? '4–6 years' : '4–6 سنوات') : (isEn ? '6+ years' : '6+ سنوات')}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {personalIdeas.map((idea) => (
          <article key={idea.id} className="flex min-w-0 gap-3 rounded-2xl border border-teal-900/5 bg-white/85 p-3 shadow-sm dark:border-[#29404D] dark:bg-[#142430]">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-xl" aria-hidden="true">{idea.icon}</div>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold text-teal-700 dark:text-teal-300">{idea.label}</p>
              <h3 className="mt-0.5 break-words text-xs font-black leading-snug text-[var(--color-text)] dark:text-white">{idea.title}</h3>
              <p className="mt-1 break-words text-[11px] leading-relaxed text-[var(--color-muted)] dark:text-[#C1CFD7]">{idea.body}</p>
            </div>
          </article>
        ))}
      </div>
      {!loaded && <p className="mt-3 text-[11px] font-semibold text-[var(--color-muted)]" aria-live="polite">{isEn ? 'Loading extra content…' : 'بنحمّل محتوى إضافي…'}</p>}

      {loaded && recommendations.length === 0 && (
        <p className="mt-3 text-[11px] font-semibold text-[var(--color-muted)] dark:text-[#C1CFD7]">
          {isEn ? 'No extra content here right now.' : 'مفيش محتوى إضافي هنا دلوقتي.'}
        </p>
      )}
      {recommendations.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h3 className="text-xs font-black text-[var(--color-text)] dark:text-white">{isEn ? 'Extra content' : 'محتوى إضافي'}</h3>
          <span className="text-[11px] font-bold text-[var(--color-muted)]">{isEn ? 'Source is shown on each card — or marked as not stated' : 'المصدر مكتوب على كل بطاقة، ولو مش مذكور هنقول كده'}</span>
        </div>
      )}
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {recommendations.map(({ item: rawItem }) => {
          const item = signedItems[rawItem.id] || rawItem;
          const mediaFailed = Boolean(rawItem.media_asset_id) && Boolean(mediaErrorIds[rawItem.id]);
          const title = (isEn ? item.title_en || item.title_ar : item.title_ar || item.title_en)?.trim().slice(0, 160)
            || (isEn ? 'Family content' : 'محتوى للأسرة');
          const summary = (isEn
            ? item.summary_en || item.body_en || item.summary_ar || item.body_ar
            : item.summary_ar || item.body_ar || item.summary_en || item.body_en)?.slice(0, 600);
          const tagList = (value: unknown) => (Array.isArray(value) ? value.slice(0, 24) : [])
            .filter((tag): tag is string => typeof tag === 'string');
          const tags = [...new Set([...tagList(item.interest_tags), ...tagList(item.hobby_tags), ...tagList(item.sport_tags)].map((tag) => tag.trim().slice(0, 40)).filter(Boolean))].slice(0, 3);
          const safeMediaUrl = safeHttpsUrl(item.media_url);
          const safePosterUrl = safeHttpsUrl(item.media_poster_url);
          const safeSourceUrl = safeHttpsUrl(item.source_url);
          const mediaUnavailable = !safeMediaUrl
            && (item.media_type === 'video' || item.media_type === 'audio' || item.media_type === 'image')
            && (!rawItem.media_asset_id || Boolean(signedItems[rawItem.id]));
          return (
            <article
              tabIndex={-1}
              key={`${child.id}-${item.id}`}
              data-testid={"dynamic-content-" + item.content_key}
              className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 shadow-sm dark:border-[#29404D] dark:bg-[#142430]"
            >
              {item.media_type === 'video' && safeMediaUrl ? (
                <video src={safeMediaUrl} poster={safePosterUrl} controls playsInline preload="none" onPlay={pauseOtherMedia} onError={() => setMediaErrorIds((prev) => ({ ...prev, [item.id]: true }))} className="max-h-56 w-full bg-black object-contain" aria-label={title} />
              ) : item.media_type === 'audio' && safeMediaUrl ? (
                <div className="bg-teal-500/5 p-4 dark:bg-[#0B131A]">
                  <div className="mb-2 text-xs font-black text-[var(--color-text)] dark:text-white">{isEn ? 'Listen' : 'اسمعوا المحتوى'}</div>
                  <audio src={safeMediaUrl} controls preload="none" onPlay={pauseOtherMedia} onError={() => setMediaErrorIds((prev) => ({ ...prev, [item.id]: true }))} className="w-full" aria-label={title} />
                </div>
              ) : item.media_type === 'image' && safeMediaUrl ? (
                <img src={safeMediaUrl} alt={title} loading="lazy" onError={() => setMediaErrorIds((prev) => ({ ...prev, [item.id]: true }))} className="h-36 w-full object-cover" />
              ) : null}
              {mediaUnavailable && !mediaFailed && (
                <p role="status" className="bg-amber-50 px-3.5 py-2.5 text-[11px] font-bold text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  {isEn ? 'The media for this item is not available right now.' : 'وسائط المحتوى ده مش متاحة دلوقتي.'}
                </p>
              )}
              {mediaFailed && (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-2 bg-rose-50 px-3.5 py-2.5 dark:bg-rose-950/30">
                  <p className="text-[11px] font-bold text-rose-800 dark:text-rose-200">{isEn ? 'This media could not be loaded.' : 'الوسائط دي ما اتحمّلتش.'}</p>
                  <button type="button" onClick={(event) => { event.currentTarget.closest('article')?.focus({ preventScroll: true }); setMediaErrorIds((prev) => { const next = { ...prev }; delete next[item.id]; return next; }); setMediaRetryKey((key) => key + 1); }} className="min-h-11 rounded-xl bg-rose-700 px-3 py-1.5 text-[11px] font-black text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500">
                    {isEn ? 'Try again' : 'حاولوا تاني'}
                  </button>
                </div>
              )}
              <div className="space-y-2.5 p-3.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-teal-500/10 px-2.5 py-1 text-[11px] font-extrabold text-teal-800 dark:text-teal-200">
                    {contentTypeLabel(item.content_type, isEn)}
                  </span>
                </div>
                <h3 className="break-words text-sm font-black leading-snug text-[var(--color-text)] dark:text-white">
                  {title}
                </h3>
                {summary && (
                  <p className="break-words text-xs leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1] line-clamp-3">
                    {summary}
                  </p>
                )}
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((tag) => (
                      <span key={tag} className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-600 dark:bg-[#0B131A] dark:text-slate-300">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                <p className="border-t border-slate-100 pt-2 text-[11px] font-semibold text-[var(--color-muted)] dark:border-[#29404D]">
                  {item.source_name
                    ? `${isEn ? 'Source' : 'المصدر'}: ${item.source_name.slice(0, 80)}`
                    : (isEn ? 'Source not stated for this item' : 'المصدر مش مذكور على المحتوى ده')}
                  {safeSourceUrl && (
                    <a href={safeSourceUrl} target="_blank" rel="noopener noreferrer" aria-label={`${isEn ? 'Open reference for' : 'افتحوا مرجع'} ${title}`} className="ms-1 inline-flex min-h-11 items-center rounded-lg px-1 font-black text-teal-700 underline dark:text-teal-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500">
                      {isEn ? 'Open reference' : 'افتحوا المرجع'}
                    </a>
                  )}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
