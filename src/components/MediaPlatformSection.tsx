import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  MEDIA_CONTENT_CATALOG,
  MediaContentItem,
  MediaTopicCategory,
  AgeStage,
  LanguageCode,
  locText,
} from '../domain/familySpaceCore';
import { ThreeDIcon } from './ThreeDVisuals';
import { SectionToolsDrawer } from './SectionToolsDrawer';
import { MasterPatternCard, PrimaryCtaButton } from './DesignSystem';
import { REEL_TOPIC_FILTERS, filterReelsByTopic, type ReelTopicFilterId } from '../services/frontendProductAdapter';
import { InternalVideoFeed } from './InternalVideoFeed';
import { NekbaarAgentMoment, useNekbaarAgentProfile, useNekbaarDialogFocus } from './NekbaarAgentAvatar';

interface MediaPlatformSectionProps {
  catalog?: MediaContentItem[];
  savedMediaIds: number[];
  onToggleSaveMedia: (id: number) => void;
  onShowToast?: (msg: string) => void;
  onSelectMediaModal?: (item: MediaContentItem) => void;
  language?: LanguageCode;
  // هوية نطاق الأسرة/الحساب من الأب: تبديل أسرة بنفس الدور يتصفّر برضه.
  familyScopeKey?: string;
}

interface MediaCommentItem {
  id: string;
  authorAr: string;
  authorEn: string;
  roleAr: string;
  roleEn: string;
  textAr: string;
  textEn: string;
  timeAgoAr: string;
  timeAgoEn: string;
}

interface ParentingReelItem {
  id: string;
  titleAr: string;
  titleEn: string;
  creatorNameAr: string;
  creatorNameEn: string;
  creatorRoleAr: string;
  creatorRoleEn: string;
  categoryId: Exclude<ReelTopicFilterId, 'all'>;
  categoryAr: string;
  categoryEn: string;
  ageStage: string;
  captionAr: string;
  captionEn: string;
  keyTakeawaysAr: string[];
  keyTakeawaysEn: string[];
  gradientBg: string;
  iconId: 'routine' | 'children' | 'games' | 'media' | 'assistant' | 'wishes';
}

const PARENTING_REELS_FEED: ParentingReelItem[] = [
  {
    id: 'reel-1',
    titleAr: 'خطوات هادئة لمساندة الطفل وقت نوبة الغضب',
    titleEn: 'Calm Ways to Support a Child During a Tantrum',
    creatorNameAr: 'محتوى نكبر — مثال للمعاينة',
    creatorNameEn: 'Nekbaar content — preview example',
    creatorRoleAr: 'محتوى إرشادي عام',
    creatorRoleEn: 'General parenting guidance',
    categoryId: 'behavior',
    categoryAr: 'السلوك والمشاعر',
    categoryEn: 'Behavior & Emotions',
    ageStage: '2–5 سنوات',
    captionAr:
      'انزلوا لمستوى طفلكم، وقولوا له بهدوء: «أنا شايف إنك زعلان عشان اللعبة خلصت». خدوا وقتكم واسمعوه من غير ضغط.',
    captionEn:
      'Get down to your child’s level and calmly name the feeling: “I see you’re upset the game ended.” Listen without rushing.',
    keyTakeawaysAr: [
      '١. اقربوا من طفلكم واتكلموا بصوت هادي.',
      '٢. سمّوا الشعور قبل ما تصححوا («إنت زعلان عشان...»).',
      '٣. بعد ما يهدى، اعرضوا عليه اختيارين بسيطين.',
    ],
    keyTakeawaysEn: [
      '1. Getting down to your child’s level can help them feel heard.',
      '2. Name the feeling before correcting the behavior.',
      '3. Once things are calmer, offer two simple choices.',
    ],
    gradientBg: 'linear-gradient(155deg, #0B2E35 0%, #0F766E 50%, #C75025 100%)',
    iconId: 'children',
  },
  {
    id: 'reel-2',
    titleAr: 'أنشطة منزلية بسيطة للتركيز من غير شاشات',
    titleEn: 'Simple At-Home Activities to Build Focus Without Screens',
    creatorNameAr: 'محتوى نكبر — مثال للمعاينة',
    creatorNameEn: 'Nekbaar content — preview example',
    creatorRoleAr: 'محتوى إرشادي عام',
    creatorRoleEn: 'General parenting guidance',
    categoryId: 'activities',
    categoryAr: 'أنشطة ومهارات',
    categoryEn: 'Play & Montessori',
    ageStage: '1.5–5 سنوات',
    captionAr:
      'فرز المكرونة الكبيرة تحت إشرافكم، ونقل المية بإسفنجة، وتجهيز الموز سوا أنشطة بسيطة لليد والتركيز. اختاروا اللي يناسب عمر طفلكم وتابعوه وهو بيلعب.',
    captionEn:
      'Sorting big pasta shapes with supervision, moving water with a sponge, and preparing a banana together are simple hand-and-focus activities.',
    keyTakeawaysAr: [
      '١. نقل قطع كبيرة بالملعقة تحت إشرافكم نشاط يد بسيط وممتع.',
      '٢. مطابقة أغطية علب كبيرة لعبة فرز بسيطة، وبعيد عن أي قطع صغيرة.',
      '٣. ابدؤوا بدقايق قليلة، وكمّلوا طول ما طفلك مستمتع.',
    ],
    keyTakeawaysEn: [
      '1. Moving large pieces with a spoon, with supervision, is a simple hand activity.',
      '2. Matching large jar lids is a simple sorting game — keep small pieces away.',
      '3. Start with a few minutes and follow your child’s interest.',
    ],
    gradientBg: 'linear-gradient(155deg, #0f172a 0%, #1d4ed8 55%, #0ea5e9 100%)',
    iconId: 'games',
  },
  {
    id: 'reel-3',
    titleAr: 'روتين مسائي قصير يساعد الطفل على الاستعداد للنوم',
    titleEn: 'A Short Evening Routine to Help Children Settle for Sleep',
    creatorNameAr: 'محتوى نكبر — مثال للمعاينة',
    creatorNameEn: 'Nekbaar content — preview example',
    creatorRoleAr: 'محتوى إرشادي عام',
    creatorRoleEn: 'General parenting guidance',
    categoryId: 'sleep',
    categoryAr: 'النوم والروتين',
    categoryEn: 'Sleep & Routine',
    ageStage: '0–6 سنوات',
    captionAr:
      'قلّلوا الشاشات قبل النوم، وخفّفوا الإضاءة، وحمّام دافئ قصير وقصة هادية بنفس الترتيب كل ليلة.',
    captionEn:
      'Fewer screens before bed, dim warm light, a short warm bath, and a calm story in the same order each night.',
    keyTakeawaysAr: [
      '١. ترتيب ثابت وبسيط ممكن يساعد الطفل يستعد للنوم.',
      '٢. قللوا الإضاءة والأصوات عشان الجو يبقى أهدى.',
      '٣. جملة ختامية ثابتة ومطمئنة قبل إطفاء النور.',
    ],
    keyTakeawaysEn: [
      '1. A simple, steady order can help your child settle for sleep.',
      '2. Dim, warm light helps the room feel calmer.',
      '3. Use a calm, predictable goodnight phrase.',
    ],
    gradientBg: 'linear-gradient(155deg, #0F2E33 0%, #155E75 52%, #0D9488 100%)',
    iconId: 'routine',
  },
  {
    id: 'reel-4',
    titleAr: 'أفكار متنوعة لوجبة المدرسة تناسب الأذواق المختلفة',
    titleEn: 'Lunchbox Ideas for Different Tastes and Appetites',
    creatorNameAr: 'محتوى نكبر — مثال للمعاينة',
    creatorNameEn: 'Nekbaar content — preview example',
    creatorRoleAr: 'محتوى إرشادي عام',
    creatorRoleEn: 'General parenting guidance',
    categoryId: 'nutrition',
    categoryAr: 'تغذية الطفل',
    categoryEn: 'Child Nutrition',
    ageStage: '2–8 سنوات',
    captionAr:
      'قسّموا اللانش بوكس لـ 4 أقسام صغيرة بألوان مبهجة: بروتين سهل الأكل + خضار مقرمش + فاكهة بيحبها + صنف واحد جديد بكمية صغيرة.',
    captionEn:
      'Use a 4-compartment box: easy protein, crunchy veggies, favorite fruit, and one tiny portion of a new food.',
    keyTakeawaysAr: [
      '١. حطوا صنف جديد صغير جنب حاجات بيحبها.',
      '٢. قطّعوا الخضار قطع صغيرة سهلة يمسكها.',
      '٣. بلاش مقارنة أو ضغط وقت الأكل.',
    ],
    keyTakeawaysEn: [
      '1. Put one small new food next to familiar favorites.',
      '2. Bite-sized shapes make veggies fun to pick up.',
      '3. Keep mealtime pressure-free.',
    ],
    gradientBg: 'linear-gradient(155deg, #064e3b 0%, #0d9488 55%, #0284c7 100%)',
    iconId: 'wishes',
  },
];

const INITIAL_MEDIA_COMMENTS: Record<string, MediaCommentItem[]> = {};

export const MediaPlatformSection: React.FC<MediaPlatformSectionProps> = ({
  catalog: rawCatalog = MEDIA_CONTENT_CATALOG,
  savedMediaIds,
  onToggleSaveMedia,
  onShowToast = () => {},
  language = 'ar',
  familyScopeKey,
}) => {
  const isEn = language === 'en';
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

  // جمهور السطح: المقاطع والأدلة إرشاد للأهل، وقصص قبل النوم للأسرة سوا —
  // القسم ما يتركبش كسطح طفل لوحده. لحظات الفراغ بتتبع صاحب الحساب
  // من السياق — الأم مرجانية —
  // وإيقاف الحركة يسري على القسم كله.
  const { profile: agentProfile, motionEnabled } = useNekbaarAgentProfile();
  const parentProfile =
    agentProfile === 'mother' || agentProfile === 'father' ? agentProfile : 'neutral';
  // كتالوج محدود وفريد: قائمة ضخمة/مكررة ما تزحمش البحث ولا العرض.
  const catalog = useMemo(() => {
    const seen = new Set<number>();
    return rawCatalog.slice(0, 500).filter((item) => {
      if (!Number.isFinite(item.id) || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [rawCatalog]);
  const savedIdSet = useMemo(() => new Set((Array.isArray(savedMediaIds) ? savedMediaIds : []).slice(0, 500)), [savedMediaIds]);
  const savedCount = useMemo(
    () => catalog.filter((item) => savedIdSet.has(item.id)).length,
    [catalog, savedIdSet],
  );
  const [mediaViewMode, setMediaViewMode] = useState<'reels' | 'library' | 'audio'>('reels');
  const [activeReelIndex, setActiveReelIndex] = useState<number>(0);
  const [likedReelIds, setLikedReelIds] = useState<string[]>([]);
  const [savedReelIds, setSavedReelIds] = useState<string[]>([]);
  const [reelCategoryFilter, setReelCategoryFilter] = useState<ReelTopicFilterId>('all');
  const [isFullScreenReel, setIsFullScreenReel] = useState<boolean>(false);

  // Social Engagement State (Likes, Comments, Shares across Reels, Podcasts & Videos)
  const [commentsByMediaKey, setCommentsByMediaKey] = useState<Record<string, MediaCommentItem[]>>(
    INITIAL_MEDIA_COMMENTS
  );
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [showCommentsDrawerFor, setShowCommentsDrawerFor] = useState<string | null>(null);
  const [likedAudioIds, setLikedAudioIds] = useState<number[]>([]);

  const [selectedType, setSelectedType] = useState<'all' | 'audio' | 'article' | 'guide' | 'gallery' | 'saved'>('all');
  const [selectedTopic] = useState<'all' | MediaTopicCategory>('all');
  const [selectedStage, setSelectedStage] = useState<AgeStage>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleItemCount, setVisibleItemCount] = useState(24);
  const [visibleAudioCount, setVisibleAudioCount] = useState(12);
  const [activeItem, setActiveItem] = useState<MediaContentItem | null>(null);
  // حبس تركيز + Escape + رجوع التركيز، بنفس خطاف نكبر الموحّد.
  const fullScreenDialogRef = useNekbaarDialogFocus<HTMLDivElement>({
    open: isFullScreenReel,
    onEscape: () => setIsFullScreenReel(false),
  });
  const readerDialogRef = useNekbaarDialogFocus<HTMLDivElement>({
    open: Boolean(activeItem),
    onEscape: () => setActiveItem(null),
  });

  // Interactive Podcast & Audio Player State
  const audioItems = useMemo(() => catalog.filter((c) => c.type === 'audio' && c.audioConfig
    && Number.isFinite(c.audioConfig.durationSeconds) && c.audioConfig.durationSeconds > 0 && c.audioConfig.durationSeconds <= 4 * 60 * 60
    && Array.isArray(c.audioConfig.melodyNotesHz) && c.audioConfig.melodyNotesHz.length > 0 && c.audioConfig.melodyNotesHz.length <= 64
    && c.audioConfig.melodyNotesHz.every((note) => Number.isFinite(note) && note >= 50 && note <= 2000)), [catalog]);
  const [selectedAudioId, setSelectedAudioId] = useState<number>(audioItems[0]?.id || 105);
  const activeAudioItem = useMemo(
    () => audioItems.find((a) => a.id === selectedAudioId) || audioItems[0],
    [audioItems, selectedAudioId]
  );
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioProgressSec, setAudioProgressSec] = useState(0);
  const [audioSpeed, setAudioSpeed] = useState<0.75 | 1 | 1.25 | 1.5>(1);
  const [audioVolume] = useState(0.75);
  const audioCtxRef = useRef<AudioContext | null>(null);


  // 1-Minute Audio Briefs Mini Player State (ملخص صوتي في دقيقة للمكتبة التربوية)
  const [briefItemId, setBriefItemId] = useState<number>(catalog[0]?.id || 101);
  const [briefPlaying, setBriefPlaying] = useState<boolean>(false);
  const [briefProgressSec, setBriefProgressSec] = useState<number>(0);
  const [briefSpeed, setBriefSpeed] = useState<1 | 1.25 | 1.5>(1);
  const activeBriefItem = useMemo(
    () => catalog.find((c) => c.id === briefItemId) || catalog[0],
    [catalog, briefItemId]
  );

  useEffect(() => {
    if (!briefPlaying) return;
    const timer = window.setTimeout(() => {
      if (briefProgressSec >= 60) {
        setBriefPlaying(false);
        setBriefProgressSec(0);
      } else {
        setBriefProgressSec(briefProgressSec + 1);
      }
    }, Math.round(1000 / briefSpeed));
    return () => window.clearTimeout(timer);
  }, [briefPlaying, briefSpeed, briefProgressSec]);

  const filteredReels = useMemo(
    () => filterReelsByTopic(PARENTING_REELS_FEED, reelCategoryFilter),
    [reelCategoryFilter],
  );

  const safeReelIndex = filteredReels.length ? ((Math.floor(activeReelIndex) % filteredReels.length) + filteredReels.length) % filteredReels.length : 0;
  const currentReel = filteredReels[safeReelIndex] || PARENTING_REELS_FEED[0];
  const currentReelComments = commentsByMediaKey[currentReel.id] || [];

  const commentLockRef = useRef<Set<string>>(new Set());
  const handleAddComment = (mediaKey: string) => {
    const trimmed = (commentDrafts[mediaKey] || '').trim().slice(0, 400);
    if (!trimmed || commentLockRef.current.has(mediaKey)) return;
    commentLockRef.current.add(mediaKey);
    window.setTimeout(() => commentLockRef.current.delete(mediaKey), 600);
    const newEntry: MediaCommentItem = {
      id: `c-${Date.now()}`,
      authorAr: 'حساب أسرتكم',
      authorEn: 'Your family account',
      roleAr: 'والد/والدة',
      roleEn: 'Parent',
      textAr: trimmed,
      textEn: trimmed,
      timeAgoAr: 'الآن',
      timeAgoEn: 'Just now',
    };
    setCommentsByMediaKey((prev) => ({
      ...prev,
      [mediaKey]: [newEntry, ...(prev[mediaKey] || [])].slice(0, 100),
    }));
    setCommentDrafts((prev) => ({ ...prev, [mediaKey]: '' }));
    onShowToast(
      isEn
        ? '💬 Your comment is shown here for now — it is not saved after leaving this screen.'
        : '💬 تعليقكم ظاهر هنا دلوقتي، ومش محفوظ بعد ما تسيبوا الشاشة.'
    );
  };

  const handleShareMedia = (_mediaKey: string, _title: string) => {
    onShowToast(
      isEn
        ? 'Sharing links are not available yet.'
        : 'روابط المشاركة لسه مش متاحة.'
    );
  };

  const triggerGentleChime = (freqHz: number, vol: number): boolean => {
    // صوت واحد: نغمة الميديا توقف أي فيديو/صوت/قراءة شغالة في الصفحة.
    document.querySelectorAll<HTMLMediaElement>('video, audio').forEach((media) => media.pause());
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    try {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return false;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioContextClass();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        // موقوف = مش مسموع دلوقتي؛ نطلب الاستئناف وما ندّعيش إنه اشتغل.
        void ctx.resume().catch(() => undefined);
        return false;
      }
      if (ctx.state !== 'running') return false;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqHz, ctx.currentTime);
      gain.gain.setValueAtTime(Math.max(0.01, vol * 0.08), ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.48);
      return true;
    } catch {
      return false;
    }
  };

  // الصوت ما يكملش مخفي: تبديل الوضع يوقف المؤقت والنغمات،
  // والخروج من الشاشة يقفل سياق الصوت.
  useEffect(() => {
    if (activeItem) { setBriefPlaying(false); setAudioPlaying(false); }
  }, [activeItem]);
  // كتالوج اتبدل: قارئ/صوت لعنصر مش موجود ما يفضلش مفتوح بنسخة قديمة.
  useEffect(() => {
    if (activeItem) {
      const freshItem = catalog.find((item) => item.id === activeItem.id);
      if (!freshItem) setActiveItem(null);
      else if (freshItem !== activeItem) setActiveItem(freshItem);
    }
    if (briefItemId && catalog.length && !catalog.some((item) => item.id === briefItemId)) {
      setBriefPlaying(false); setBriefProgressSec(0); setBriefItemId(catalog[0].id);
    }
  }, [catalog, activeItem, briefItemId]);
  useEffect(() => {
    if (mediaViewMode !== 'library') setBriefPlaying(false);
    if (mediaViewMode !== 'audio') setAudioPlaying(false);
  }, [mediaViewMode]);
  // صوت واحد: تشغيل أي فيديو/صوت حقيقي يوقف مؤقتات النغمات هنا،
  // بدل ما النغمة الجاية تقطع الفيديو بعد ثانية.
  useEffect(() => {
    const stopTimersOnMediaPlay = (event: Event) => {
      if (event.target instanceof HTMLMediaElement) { setAudioPlaying(false); setBriefPlaying(false); }
    };
    document.addEventListener('play', stopTimersOnMediaPlay, true);
    return () => document.removeEventListener('play', stopTimersOnMediaPlay, true);
  }, []);
  useEffect(() => {
    const pauseWhenHidden = () => {
      if (document.visibilityState === 'hidden') {
        setBriefPlaying(false);
        setAudioPlaying(false);
      }
    };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    return () => document.removeEventListener('visibilitychange', pauseWhenHidden);
  }, []);
  useEffect(() => () => {
    const ctx = audioCtxRef.current;
    audioCtxRef.current = null;
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!audioPlaying || !activeAudioItem?.audioConfig) return;
    const total = activeAudioItem.audioConfig.durationSeconds;
    const notes = activeAudioItem.audioConfig.melodyNotesHz;
    const timer = window.setTimeout(() => {
      const next = audioProgressSec + 1;
      if (next >= total) {
        setAudioPlaying(false);
        setAudioProgressSec(0);
        return;
      }
      if (!triggerGentleChime(notes[next % notes.length] || 330, audioVolume)) {
        setAudioPlaying(false);
        onShowToast(isEn ? 'Sound is not available on this device right now.' : 'الصوت مش متاح على الجهاز ده دلوقتي.');
        return;
      }
      setAudioProgressSec(next);
    }, Math.round(1000 / audioSpeed));
    return () => window.clearTimeout(timer);
  }, [audioPlaying, activeAudioItem, audioSpeed, audioVolume, audioProgressSec, isEn, onShowToast]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const seen = new Set<number>();
    return catalog.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      if (item.type === 'video') return false;
      if (selectedType === 'saved' && !savedIdSet.has(item.id)) return false;
      if (selectedType !== 'all' && selectedType !== 'saved' && item.type !== selectedType) return false;
      if (selectedTopic !== 'all' && item.topic !== selectedTopic) return false;
      if (selectedStage !== 'all' && item.ageStage !== 'all' && item.ageStage !== selectedStage) return false;
      if (!q) return true;
      const haystack = `${String(item.title || '').slice(0, 160)} ${String(item.titleEn || '').slice(0, 160)} ${String(item.summary || '').slice(0, 600)} ${String(item.summaryEn || '').slice(0, 600)} ${(Array.isArray(item.tags) ? item.tags.slice(0, 24) : []).join(' ').slice(0, 600)}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [catalog, savedIdSet, selectedType, selectedTopic, selectedStage, searchQuery]);

  useEffect(() => { setVisibleItemCount(24); }, [searchQuery, selectedType, selectedStage, catalog]);
  const mediaIdentity = `${familyScopeKey ?? ''}:${agentProfile}`;
  const [previousMediaProfile, setPreviousMediaProfile] = useState(mediaIdentity);
  // تصفير قبل الرسم: تعليقات/مسودات/بحث/علامات أسرة أو ولي أمر سابق
  // ما تبانش لحظة لغيره، حتى لو الدور والاسم زي ما هم.
  if (previousMediaProfile !== mediaIdentity) {
    setPreviousMediaProfile(mediaIdentity);
    commentLockRef.current.clear();
    setCommentsByMediaKey(INITIAL_MEDIA_COMMENTS);
    setCommentDrafts({});
    setLikedReelIds([]); setSavedReelIds([]); setLikedAudioIds([]);
    setShowCommentsDrawerFor(null);
    setIsFullScreenReel(false); setActiveItem(null);
    setAudioPlaying(false); setBriefPlaying(false);
    setMediaViewMode('reels'); setActiveReelIndex(0); setReelCategoryFilter('all');
    setSelectedType('all'); setSelectedStage('all'); setSearchQuery('');
    setVisibleItemCount(24); setVisibleAudioCount(12);
    setSelectedAudioId(audioItems[0]?.id || 105); setAudioProgressSec(0); setAudioSpeed(1);
    setBriefItemId(catalog[0]?.id || 101); setBriefProgressSec(0); setBriefSpeed(1);
  }
  const mediaSoundIdentityRef = useRef(mediaIdentity);
  useEffect(() => {
    if (mediaSoundIdentityRef.current === mediaIdentity) return;
    mediaSoundIdentityRef.current = mediaIdentity;
    // صوت ولي أمر سابق يقف مع التبديل، ما يكملش على الشاشة الجديدة.
    document.querySelectorAll<HTMLMediaElement>('video, audio').forEach((media) => media.pause());
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }, [mediaIdentity]);
  const formatSec = (s: number) => {
    s = Number.isFinite(s) && s > 0 ? s : 0;
    const mins = Math.floor(s / 60);
    const secs = Math.floor(s % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const renderReelPlayerCard = (fullScreenMode: boolean) => (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`${
        fullScreenMode
          ? 'w-full max-w-[410px] h-[86dvh] max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain rounded-[30px]'
          : 'rounded-[26px] min-h-[490px] overflow-hidden'
      } p-4 sm:p-5 text-white flex flex-col justify-between relative shadow-xl border border-white/20`}
      style={{ background: currentReel.gradientBg }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 z-10">
        <div className="flex items-center gap-1.5 text-[11px] font-bold bg-black/35 backdrop-blur-xs px-3 py-1 rounded-full">
          <span>🎬 {isEn ? currentReel.categoryEn : currentReel.categoryAr}</span>
          <span>·</span>
          <span>{isEn ? 'Preview' : 'معاينة'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsFullScreenReel((f) => !f)}
            aria-label={
              fullScreenMode
                ? isEn
                  ? 'Exit Full Screen'
                  : 'إغلاق ملء الشاشة'
                : isEn
                ? 'Full Screen'
                : 'ملء الشاشة'
            }
            className="min-h-11 px-3 py-1 rounded-full bg-white text-slate-950 hover:bg-teal-50 text-[11px] font-extrabold shadow-2xs cursor-pointer"
          >
            {fullScreenMode
              ? '×'
              : isEn
              ? '⛶ Full Screen'
              : '⛶ ملء الشاشة'}
          </button>
        </div>
      </div>

      {/* Center Visual & Caption */}
      <div className="my-auto py-4 text-center space-y-3 z-10">
        <div className="mx-auto w-18 h-18 rounded-[22px] bg-white/15 backdrop-blur-xs border border-white/25 flex items-center justify-center shadow-lg">
          <ThreeDIcon id={currentReel.iconId} size={48} />
        </div>
        <div className="space-y-1.5 px-1">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-extrabold text-teal-100">
            👶 {locText(currentReel.ageStage, language)}
          </span>
          <h3 className="text-base sm:text-lg font-extrabold leading-snug">
            {isEn ? currentReel.titleEn : currentReel.titleAr}
          </h3>
          <p className="text-xs text-white/90 leading-relaxed bg-black/35 backdrop-blur-xs rounded-2xl p-3">
            {isEn ? currentReel.captionEn : currentReel.captionAr}
          </p>
        </div>
      </div>

      {/* Bottom Creator & Social Bar (Likes, Comments, Share, Save) */}
      <div className="space-y-2.5 z-10 pt-2.5 border-t border-white/15">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-extrabold leading-snug break-words">
              {isEn ? currentReel.creatorNameEn : currentReel.creatorNameAr}
            </div>
            <div className="text-[11px] leading-snug break-words text-white">
              {isEn ? currentReel.creatorRoleEn : currentReel.creatorRoleAr}
            </div>
          </div>

          {/* Social Action Pills: Like, Comment, Share, Save */}
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                const liked = likedReelIds.includes(currentReel.id);
                setLikedReelIds((prev) =>
                  liked ? prev.filter((id) => id !== currentReel.id) : [...prev, currentReel.id]
                );
              }}
              aria-pressed={likedReelIds.includes(currentReel.id)}
              aria-label={isEn ? 'Like this clip (here only)' : 'إعجاب بالمقطع (هنا بس)'}
              className={`min-h-11 min-w-11 px-2.5 py-1 rounded-xl text-[11px] font-extrabold backdrop-blur-xs cursor-pointer ${
                likedReelIds.includes(currentReel.id)
                  ? 'bg-rose-500 text-white'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <span aria-hidden="true">♥</span>
            </button>

            <button
              type="button"
              onClick={(event) => {
                const section = event.currentTarget.closest('section');
                if (fullScreenMode) setIsFullScreenReel(false);
                setShowCommentsDrawerFor((prev) =>
                  !fullScreenMode && prev === currentReel.id ? null : currentReel.id
                );
                // من ملء الشاشة للتعليقات: التركيز يروح لزرار التعليقات
                // اللي تحت، مش لزرار فتح ملء الشاشة.
                if (fullScreenMode) {
                  window.requestAnimationFrame(() => section?.querySelector<HTMLElement>('[data-media-comments-toggle="true"]')?.focus({ preventScroll: true }));
                }
              }}
              aria-expanded={showCommentsDrawerFor === currentReel.id}
              data-media-comments-toggle="true"
              aria-label={isEn ? 'Comments here' : 'التعليقات هنا'}
              className="min-h-11 min-w-11 px-2.5 py-1 rounded-xl text-[11px] font-extrabold bg-white/15 text-white hover:bg-white/25 backdrop-blur-xs cursor-pointer"
            >
              💬 <span dir="ltr" className="tabular-nums">{currentReelComments.length}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleShareMedia(
                  currentReel.id,
                  isEn ? currentReel.titleEn : currentReel.titleAr
                )
              }
              aria-label={isEn ? 'Share this clip' : 'مشاركة المقطع'}
              className="min-h-11 min-w-11 px-2.5 py-1 rounded-xl text-[11px] font-extrabold bg-white/15 text-white hover:bg-white/25 backdrop-blur-xs cursor-pointer"
            >
              <span aria-hidden="true">📤</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const saved = savedReelIds.includes(currentReel.id);
                setSavedReelIds((prev) =>
                  saved ? prev.filter((id) => id !== currentReel.id) : [...prev, currentReel.id]
                );
                onShowToast(
                  saved
                    ? isEn
                      ? 'Unmarked here'
                      : 'اتشالت العلامة من هنا'
                    : isEn
                    ? 'Marked here for now — not saved after leaving this screen'
                    : 'اتعلّم هنا دلوقتي، ومش محفوظ بعد ما تسيبوا الشاشة'
                );
              }}
              aria-pressed={savedReelIds.includes(currentReel.id)}
              aria-label={isEn ? 'Mark this clip here' : 'علّموا المقطع هنا'}
              className={`min-h-11 min-w-11 px-2.5 py-1 rounded-xl text-[11px] font-extrabold backdrop-blur-xs cursor-pointer ${
                savedReelIds.includes(currentReel.id)
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <span aria-hidden="true">🌟</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={!filteredReels.length}
            onClick={() => {
              if (!filteredReels.length) return;
              const nextIdx = (safeReelIndex - 1 + filteredReels.length) % filteredReels.length;
              setActiveReelIndex(nextIdx);
              if (showCommentsDrawerFor !== null) setShowCommentsDrawerFor(filteredReels[nextIdx].id);
            }}
            className="min-h-11 flex-1 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-extrabold text-center"
          >
            ↑ {isEn ? 'Previous clip' : 'المقطع اللي فات'}
          </button>
          <span dir="ltr" className="text-xs font-bold tabular-nums px-2">
            {filteredReels.length ? safeReelIndex + 1 : 0} / {filteredReels.length}
          </span>
          <button
            type="button"
            disabled={!filteredReels.length}
            onClick={() => {
              if (!filteredReels.length) return;
              const nextIdx = (safeReelIndex + 1) % filteredReels.length;
              setActiveReelIndex(nextIdx);
              if (showCommentsDrawerFor !== null) setShowCommentsDrawerFor(filteredReels[nextIdx].id);
            }}
            className="min-h-11 flex-1 py-1.5 rounded-xl bg-white text-slate-900 hover:bg-teal-50 text-xs font-extrabold text-center"
          >
            ↓ {isEn ? 'Next clip' : 'المقطع اللي بعده'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <section className={`space-y-4 ${motionEnabled ? '' : 'nk-section-still'}`} aria-label={isEn ? 'Family Media & Learning' : 'مكتبة الأسرة والمحتوى التفاعلي'}>
      {!motionEnabled && (
        <style>{`.nk-section-still, .nk-section-still * { animation: none !important; transition: none !important; }`}</style>
      )}

      <SectionToolsDrawer
        language={language}
        sectionId="media"
        titleAr="أدوات المحتوى"
        titleEn="Media tools"
        badgeCount={
          (selectedType !== 'all' ? 1 : 0) +
          (selectedStage !== 'all' ? 1 : 0) +
          (reelCategoryFilter !== 'all' ? 1 : 0)
        }
        searchValue={searchQuery}
        onSearchChange={(value) => { const next = value.slice(0, 120); setSearchQuery(next); if (next.trim()) setMediaViewMode('library'); }}
        searchPlaceholderAr="🔍 دوّروا في الأدلة والمحتوى..."
        searchPlaceholderEn="🔍 Search guides and content..."
      >
        <div className="space-y-3">
          {/* Mode Switcher Tabs */}
          <div className="grid grid-cols-1 gap-1.5 p-1.5 rounded-2xl bg-teal-50/90 dark:bg-[#101D26] border border-teal-200/80 dark:border-[#1E3646]">
            <button
              type="button"
              aria-pressed={mediaViewMode === 'reels'}
              onClick={() => setMediaViewMode('reels')}
              className={`min-h-11 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors text-start cursor-pointer ${
                mediaViewMode === 'reels'
                  ? 'bg-teal-700 text-white shadow-2xs'
                  : 'text-teal-950 dark:text-[#F8FAFC] hover:bg-teal-100/70 dark:hover:bg-[#142430]'
              }`}
            >
              📱 {isEn ? 'Short clips (9:16)' : 'مقاطع قصيرة (9:16)'}
            </button>
            <button
              type="button"
              aria-pressed={mediaViewMode === 'audio'}
              onClick={() => setMediaViewMode('audio')}
              className={`min-h-11 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors text-start cursor-pointer ${
                mediaViewMode === 'audio'
                  ? 'bg-teal-700 text-white shadow-2xs'
                  : 'text-teal-950 dark:text-[#F8FAFC] hover:bg-teal-100/70 dark:hover:bg-[#142430]'
              }`}
            >
              🎙️ {isEn ? 'Bedtime stories & tones' : 'قصص ونغمات قبل النوم'}
            </button>
            <button
              type="button"
              aria-pressed={mediaViewMode === 'library'}
              onClick={() => setMediaViewMode('library')}
              className={`min-h-11 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors text-start cursor-pointer ${
                mediaViewMode === 'library'
                  ? 'bg-teal-700 text-white shadow-2xs'
                  : 'text-teal-950 dark:text-[#F8FAFC] hover:bg-teal-100/70 dark:hover:bg-[#142430]'
              }`}
            >
              🎥 {isEn ? 'Videos & guides' : 'فيديوهات وأدلة'}
            </button>
          </div>

          {mediaViewMode === 'reels' && (
            <button
              type="button"
              onClick={() => setIsFullScreenReel(true)}
              className="w-full min-h-11 px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>⛶</span>
              <span>{isEn ? 'Short clip player' : 'مشغل المقاطع القصيرة'}</span>
            </button>
          )}

          {/* Interactive Reels Category Filter Bar */}
          {mediaViewMode === 'reels' && (
            <div
              role="group"
              aria-label={isEn ? 'Choose a clip topic' : 'اختاروا موضوع المقاطع'}
              className="flex flex-wrap items-center gap-1.5"
            >
              {REEL_TOPIC_FILTERS.map((topic) => {
                const isActive = reelCategoryFilter === topic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setReelCategoryFilter(topic.id);
                      setActiveReelIndex(0);
                    }}
                    className={`min-h-11 px-3 py-1 rounded-full text-xs font-extrabold border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-teal-700 text-white border-teal-700 shadow-2xs'
                        : 'bg-[var(--color-surface)] dark:bg-[#101D26] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646] hover:border-teal-400'
                    }`}
                  >
                    {isEn ? topic.labelEn : topic.labelAr}
                  </button>
                );
              })}
            </div>
          )}

          {/* Library Content Type & Age Stage Filters */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-control-muted)] p-2.5 space-y-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: 'all', label: isEn ? 'All Media' : 'الكل' },
                { id: 'guide', label: isEn ? '📘 Guides' : '📘 أدلة عملية' },
                { id: 'saved', label: isEn ? `🌟 Saved (${savedCount})` : `🌟 المحفوظات (${savedCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={selectedType === tab.id}
                  onClick={() => { setSelectedType(tab.id as typeof selectedType); setMediaViewMode('library'); }}
                  className={`min-h-11 px-2.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                    selectedType === tab.id
                      ? 'bg-teal-700 text-white'
                      : 'bg-[var(--color-surface)] text-[var(--color-muted)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-extrabold text-[var(--color-muted)]">
                {isEn ? 'Choose an age' : 'اختاروا العمر'}
              </label>
              <select
                value={selectedStage}
                onChange={(e) => { setSelectedStage(e.target.value as AgeStage); setMediaViewMode('library'); }}
                aria-label={isEn ? 'Choose an age' : 'اختاروا العمر'}
                className="w-full min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--color-text)]"
              >
                <option value="all">{isEn ? 'All Ages (0–8 yrs)' : 'كل الأعمار (0–8)'}</option>
                <option value="0-2">{isEn ? '0–2 Years' : '0–2 سنوات'}</option>
                <option value="2-5">{isEn ? '2–5 Years' : '2–5 سنوات'}</option>
                <option value="5-8">{isEn ? '5–8 Years' : '5–8 سنوات'}</option>
              </select>
            </div>
          </div>
        </div>
      </SectionToolsDrawer>

      {/* FULL-SCREEN REELS MODAL OVERLAY */}
      {isFullScreenReel && filteredReels.length > 0 && (
        <div
          ref={fullScreenDialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Full-screen clip player' : 'مشغل المقاطع بملء الشاشة'}
          onClick={() => setIsFullScreenReel(false)}
        >
          {renderReelPlayerCard(true)}
        </div>
      )}

      {/* MODE 1: VERTICAL SWIPEABLE REELS EXPERIENCE (9:16) + SOCIAL COMMENTS */}
      {mediaViewMode === 'reels' && filteredReels.length === 0 && (
        <NekbaarAgentMoment kind="empty" profile={parentProfile} language={language} message={isEn ? 'No clips in this topic yet — try another topic.' : 'لسه مفيش مقاطع في الموضوع ده، جرّبوا موضوع تاني.'} />
      )}
      {mediaViewMode === 'reels' && filteredReels.length > 0 && (
        <div inert={isFullScreenReel} aria-hidden={isFullScreenReel || undefined} className="grid grid-cols-1 lg:grid-cols-[350px_1fr] gap-4 items-start">
          {/* Vertical 9:16 Reel Player Frame */}
          {renderReelPlayerCard(false)}

          {/* Right Panel: Interactive Comments Section + Takeaways + All Reels Grid */}
          <div className="space-y-4">
            {/* Interactive Social Comments & Discussion Box */}
            {showCommentsDrawerFor !== null && (
            <div className="rounded-[22px] border border-rose-200/80 dark:border-[#1E3646] bg-rose-50/50 dark:bg-[#101D26] p-4 space-y-3 shadow-2xs soft-card-surface">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[var(--color-text)] flex items-center gap-1.5">
                  <span>💬</span>
                  <span>
                    {isEn
                      ? `Comments here (${currentReelComments.length})`
                      : `التعليقات هنا (${currentReelComments.length})`}
                  </span>
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(event) => {
                      const section = event.currentTarget.closest('section');
                      setShowCommentsDrawerFor(null);
                      window.requestAnimationFrame(() => section?.querySelector<HTMLElement>('[data-media-comments-toggle="true"]')?.focus({ preventScroll: true }));
                    }}
                    aria-label={isEn ? 'Hide comments' : 'إخفاء التعليقات'}
                    className="w-11 h-11 min-w-11 min-h-11 rounded-xl bg-white dark:bg-[#142430] border border-rose-200 dark:border-[#1E3646] text-xs font-black text-[var(--color-text)] flex items-center justify-center cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              </div>

              {/* Add Comment Input Row */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  maxLength={400}
                  aria-label={isEn ? 'Write a comment here' : 'اكتبوا تعليقكم هنا'}
                  value={commentDrafts[currentReel.id] || ''}
                  onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [currentReel.id]: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleAddComment(currentReel.id);
                  }}
                  placeholder={
                    isEn
                      ? 'Write a comment here...'
                      : 'اكتبوا تعليقكم هنا...'
                  }
                  className="min-h-11 min-w-0 flex-1 basis-48 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] px-3 py-2 text-xs font-semibold text-[var(--color-text)]"
                />
                <PrimaryCtaButton
                  variant="orange"
                  size="sm"
                  onClick={() => handleAddComment(currentReel.id)}
                >
                  {isEn ? 'Show comment here' : 'ظهّروا التعليق هنا'}
                </PrimaryCtaButton>
              </div>

              {/* Comments List */}
              <div className="space-y-2 max-h-44 overflow-y-auto pe-1">
                {currentReelComments.length === 0 ? (
                  <NekbaarAgentMoment
                    kind="empty"
                    variant="inline"
                    announce={false}
                    size={40}
                    profile={parentProfile}
                    language={isEn ? 'en' : 'ar'}
                    className="justify-center py-1"
                    message={isEn ? 'No comments here yet — write the first one.' : 'لسه مفيش تعليقات هنا، اكتبوا أول تعليق.'}
                  />
                ) : (
                  currentReelComments.slice(0, 50).map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl bg-white dark:bg-[#142430] border border-rose-100 dark:border-[#1E3646] p-2.5 space-y-1 shadow-2xs"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-extrabold text-[var(--color-text)]">
                          {isEn ? c.authorEn : c.authorAr}{' '}
                          <span className="text-[11px] font-bold text-rose-700 dark:text-[#FDA4AF]">
                            · {isEn ? c.roleEn : c.roleAr}
                          </span>
                        </span>
                        <span className="text-[11px] font-semibold text-[var(--color-muted)]">
                          {isEn ? c.timeAgoEn : c.timeAgoAr}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-700 dark:text-[#E2E8F0]">
                        {isEn ? c.textEn : c.textAr}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
            )}

            {/* Quick Actionable Steps */}
            <div className="rounded-[22px] border border-teal-200/80 dark:border-[#1E3646] bg-teal-50/70 dark:bg-[#101D26] p-4 space-y-2.5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[var(--color-text)]">
                  💡 {isEn ? 'Simple steps to try' : 'خطوات بسيطة تجربوها'}
                </h3>
                <span className="px-2 py-0.5 rounded-lg bg-teal-100 dark:bg-[#142430] text-teal-900 dark:text-[#A5F3FC] text-[11px] font-extrabold">
                  {locText(currentReel.ageStage, language)}
                </span>
              </div>
              <div className="space-y-1.5">
                {(isEn ? currentReel.keyTakeawaysEn : currentReel.keyTakeawaysAr).map((step, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-white dark:bg-[#142430] border border-teal-100 dark:border-[#1E3646] p-2.5 text-xs font-bold text-slate-800 dark:text-[#F8FAFC] shadow-2xs"
                  >
                    {step}
                  </div>
                ))}
              </div>
            </div>

            {/* All Reels Grid Cards */}
            <div className="rounded-[22px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-2.5 shadow-2xs">
              <h3 className="text-sm font-extrabold text-[var(--color-text)]">
                🎞️ {isEn ? 'See all the clips' : 'شوفوا كل المقاطع'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PARENTING_REELS_FEED.map((reel, idx) => {
                  const isCurrent = reel.id === currentReel.id;
                  return (
                    <button
                      key={reel.id}
                      type="button"
                      aria-pressed={isCurrent}
                      onClick={() => {
                        const filteredIdx = filteredReels.findIndex((item) => item.id === reel.id);
                        if (filteredIdx >= 0) {
                          setActiveReelIndex(filteredIdx);
                        } else {
                          setReelCategoryFilter('all');
                          setActiveReelIndex(idx);
                        }
                        setShowCommentsDrawerFor(reel.id);
                      }}
                      className={`p-3 rounded-xl border text-start transition-all flex items-start gap-2.5 ${
                        isCurrent
                          ? 'border-teal-700 bg-teal-50/80 shadow-2xs'
                          : 'border-[var(--color-border)] bg-[var(--color-control-bg)] hover:border-teal-300'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-white shadow-2xs flex items-center justify-center shrink-0">
                        <ThreeDIcon id={reel.iconId} size={24} />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-xs sm:text-sm font-extrabold text-[var(--color-text)] leading-snug">
                          {isEn ? reel.titleEn : reel.titleAr}
                        </div>
                        <div className="text-[11px] font-bold text-[var(--color-muted)]">
                          {isEn ? reel.creatorNameEn : reel.creatorNameAr}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: VIDEO PLAYER & EDUCATIONAL GUIDES LIBRARY + 1-MINUTE AUDIO BRIEFS MINI PLAYER */}
      {mediaViewMode === 'library' && (
        <div className="space-y-4">
          {/* Sleek 1-Minute Audio Briefs Mini Player (ملخص صوتي في دقيقة) */}
          {activeBriefItem && (
            <div
              id="audio-briefs-mini-player"
              data-testid="audio-briefs-mini-player"
              data-media-player="audio-brief"
              className="rounded-2xl border border-teal-300/90 dark:border-teal-500/40 bg-gradient-to-r from-teal-900 via-slate-900 to-teal-950 text-white p-3.5 sm:p-4 shadow-md space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !briefPlaying;
                      setBriefPlaying(next);
                      if (next && !triggerGentleChime(392, audioVolume)) {
                        onShowToast(isEn ? 'Reading timer started — sound is not available on this device.' : 'بدأ مؤقت القراءة، والصوت مش متاح على الجهاز ده.');
                      }
                    }}
                    aria-pressed={briefPlaying}
                    aria-label={
                      briefPlaying
                        ? isEn
                          ? 'Pause the one-minute reading timer'
                          : 'إيقاف مؤقت قراءة الدقيقة'
                        : isEn
                        ? 'Start the one-minute reading timer'
                        : 'بدء مؤقت قراءة الدقيقة'
                    }
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-[#0d9488] hover:bg-[#14b8a6] text-white font-black text-xs sm:text-sm flex items-center justify-center shrink-0 shadow-2xs cursor-pointer"
                  >
                    {briefPlaying ? '⏸' : '▶'}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-teal-400/20 border border-teal-300/40 text-teal-200 text-[11px] font-extrabold">
                        ⏱ {isEn ? 'One-minute reading timer + written summary' : 'مؤقت قراءة دقيقة + ملخص مكتوب'}
                      </span>
                      <span dir="ltr" className="text-xs font-extrabold text-teal-200 tabular-nums">
                        {formatSec(briefProgressSec)} / 1:00
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-extrabold text-white mt-0.5 leading-snug">
                      {(isEn ? activeBriefItem.titleEn : activeBriefItem.title).slice(0, 160)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setBriefSpeed((s) => (s === 1 ? 1.25 : s === 1.25 ? 1.5 : 1))
                    }
                    className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-extrabold tabular-nums cursor-pointer"
                  >
                    <span dir="ltr">{briefSpeed}x</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveItem(activeBriefItem)}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white text-slate-900 hover:bg-teal-50 text-xs font-extrabold cursor-pointer"
                  >
                    📖 {isEn ? 'Read the article' : 'اقروا المقال'}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <input
                  type="range"
                  min={0}
                  max={60}
                  value={briefProgressSec}
                  onChange={(e) => setBriefProgressSec(Number(e.target.value))}
                  aria-label={isEn ? 'Reading timer progress' : 'شريط تقدم مؤقت القراءة'}
                  className="h-11 w-full accent-teal-400 cursor-pointer"
                />
                <p className="text-xs font-semibold text-teal-100/90 leading-relaxed">
                  💡 {(isEn ? activeBriefItem.summaryEn : activeBriefItem.summary).slice(0, 600)}
                </p>
              </div>
            </div>
          )}

          <div className="mb-5 rounded-2xl bg-gradient-to-br from-[#102C38] via-[#123A46] to-[#1B5360] p-3 text-white">
            <div className="mb-3">
              <h3 className="text-sm font-black">{isEn ? 'Nekbaar videos' : 'فيديوهات نكبر'}</h3>
              <p className="mt-1 text-[12px] leading-5 text-white">{isEn ? 'Videos will appear here after upload and review.' : 'الفيديوهات اللي تترفع وتتراجع هتظهر هنا.'}</p>
            </div>
            <InternalVideoFeed language={isEn ? 'en' : 'ar'} limit={6}/>
          </div>

          {filteredItems.length === 0 && (
            <NekbaarAgentMoment
              kind="empty"
              profile={parentProfile}
              language={isEn ? 'en' : 'ar'}
              className="mb-4"
              message={
                selectedType === 'saved'
                  ? (isEn ? 'Nothing saved yet — tap save on anything you like and it will wait here.' : 'لسه مفيش محفوظات، احفظوا اللي يعجبكم وهتلاقوه مستنيكم هنا.')
                  : (isEn ? 'Nothing matches here yet — try another filter.' : 'لسه مفيش حاجة مطابقة هنا، جرّبوا فلتر تاني.')
              }
            />
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.slice(0, visibleItemCount).map((item) => {
              const isSaved = savedIdSet.has(item.id);
              const isBriefActive = briefItemId === item.id && briefPlaying;
              return (
                <MasterPatternCard
                  key={item.id}
                  tone="sky"
                  categoryKey="media"
                  itemIdOrIndex={item.id}
                  onThumbnailClick={() => setActiveItem(item)}
                  topLeftBadge={
                    <span>
                      {item.type === 'video' ? '🎬 ' : '📘 '}
                      {locText(item.durationLabel, language).slice(0, 40)}
                    </span>
                  }
                  topRightBadge={
                    <span>
                      👶 {item.ageStage === 'all' ? '0–8' : item.ageStage}
                    </span>
                  }
                  title={(isEn ? item.titleEn : item.title).slice(0, 160)}
                  metaRightAction={
                    <button
                      type="button"
                      aria-pressed={isBriefActive}
                      onClick={() => {
                        const sameItem = briefItemId === item.id;
                        setBriefItemId(item.id);
                        if (!sameItem) setBriefProgressSec(0);
                        const nextPlay = !(sameItem && briefPlaying);
                        setBriefPlaying(nextPlay);
                        if (nextPlay) {
                          const heard = triggerGentleChime(440, audioVolume);
                          onShowToast(
                            isEn
                              ? `⏱ Reading timer started: "${String(item.titleEn || '').slice(0, 160)}"${heard ? '' : ' — sound is not available on this device'}`
                              : `⏱ بدأ مؤقت القراءة: «${String(item.title || '').slice(0, 160)}»${heard ? '' : '، والصوت مش متاح على الجهاز ده'}`
                          );
                        }
                      }}
                      className={`min-h-11 px-2.5 py-1 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                        isBriefActive
                          ? 'bg-[#0d9488] text-white'
                          : 'bg-teal-50 dark:bg-[#142430] text-[#0d9488] dark:text-[#2DD4BF] border border-teal-200 dark:border-[#1E3646]'
                      }`}
                    >
                      {isBriefActive
                        ? isEn
                          ? '⏸ Timer running'
                          : '⏸ المؤقت شغال'
                        : isEn
                        ? '⏱ Reading timer'
                        : '⏱ مؤقت قراءة'}
                    </button>
                  }
                  bodyContent={
                    <p className="text-xs sm:text-sm font-semibold text-[var(--color-muted)] dark:text-[#94A3B8] leading-relaxed">
                      {(isEn ? item.summaryEn : item.summary).slice(0, 600)}
                    </p>
                  }
                  footerLeft={
                    <PrimaryCtaButton
                      variant="teal"
                      size="sm"
                      onClick={() => setActiveItem(item)}
                    >
                      {isEn ? 'See details' : 'شوفوا التفاصيل'}
                    </PrimaryCtaButton>
                  }
                  footerRight={
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          handleShareMedia(
                            `guide-${item.id}`,
                            isEn ? item.titleEn : item.title
                          )
                        }
                        aria-label={isEn ? 'Share' : 'مشاركة'}
                        className="min-h-[44px] min-w-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] cursor-pointer"
                      >
                        📤
                      </button>
                      <button
                        type="button"
                        aria-pressed={isSaved}
                        onClick={() => onToggleSaveMedia(item.id)}
                        className="min-h-[44px] min-w-11 px-3 py-1.5 rounded-xl text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] cursor-pointer"
                      >
                        {isSaved ? (isEn ? '🌟 Saved' : '🌟 محفوظ') : isEn ? '🔖 Save' : '🔖 حفظ'}
                      </button>
                    </div>
                  }
                />
              );
            })}
          </div>
        </div>
      )}

      {mediaViewMode === 'library' && filteredItems.length > visibleItemCount && (
        <button type="button" onClick={(event) => { focusAfterShowMore(event, filteredItems.length - visibleItemCount, 24); setVisibleItemCount((count) => count + 24); }} className="min-h-11 w-full rounded-xl border border-teal-200 bg-white px-4 py-2 text-xs font-extrabold text-teal-800 dark:border-[#1E3646] dark:bg-[#142430] dark:text-teal-200 cursor-pointer">
          {isEn ? `Show more (${filteredItems.length - visibleItemCount} left)` : `شوفوا المزيد (${filteredItems.length - visibleItemCount} باقي)`}
        </button>
      )}

      {/* MODE 3: CLEAN MODERN PODCAST & BEDTIME AUDIO PLAYER */}
      {mediaViewMode === 'audio' && activeAudioItem && activeAudioItem.audioConfig && (
        <div data-media-player="audio" className="rounded-[22px] border border-orange-200/90 bg-gradient-to-br from-orange-50/90 via-white to-teal-50/80 p-4 sm:p-5 space-y-4 shadow-2xs">
          {/* Episode Selector Strip */}
          {audioItems.length > 1 && (
            <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-1" role="group" aria-label={isEn ? 'Choose audio' : 'اختاروا المحتوى الصوتي'}>
              {audioItems.slice(0, visibleAudioCount).map((ep) => (
                <button
                  key={ep.id}
                  type="button"
                  aria-pressed={ep.id === activeAudioItem.id}
                  onClick={() => {
                    setSelectedAudioId(ep.id);
                    setAudioProgressSec(0);
                    setAudioPlaying(false);
                  }}
                  className={`min-h-11 shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 ${
                    ep.id === activeAudioItem.id
                      ? 'border-orange-700 bg-orange-700 text-white'
                      : 'border-orange-200 bg-white text-orange-950'
                  }`}
                >
                  🎙️ {(isEn ? ep.titleEn : ep.title).slice(0, 120)}
                </button>
              ))}
              {audioItems.length > visibleAudioCount && (
                <button type="button" onClick={(event) => { focusAfterShowMore(event, audioItems.length - visibleAudioCount, 12); setVisibleAudioCount((count) => count + 12); }} className="min-h-11 shrink-0 rounded-xl border border-orange-200 bg-white px-3 py-1.5 text-xs font-extrabold text-orange-950 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600">
                  {isEn ? `More audio (${audioItems.length - visibleAudioCount})` : `صوتيات أكتر (${audioItems.length - visibleAudioCount})`}
                </button>
              )}
            </div>
          )}

          {/* Podcast Header + Waveform Visualizer */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-orange-700 text-white shadow-sm flex items-center justify-center shrink-0">
                <ThreeDIcon id="audio" size={38} />
              </div>
              <div>
                <span className="px-2 py-0.5 rounded-md bg-orange-100 text-orange-900 text-[11px] font-extrabold">
                  {isEn ? 'BEDTIME STORY — AUDIO PREVIEW' : 'قصة قبل النوم — معاينة صوتية'}
                </span>
                <h3 className="text-sm sm:text-base font-extrabold text-[var(--color-text)] mt-0.5">
                  {(isEn ? activeAudioItem.titleEn : activeAudioItem.title).slice(0, 160)}
                </h3>
                <div className="text-xs font-semibold text-[var(--color-muted)]">
                  {(isEn ? activeAudioItem.summaryEn : activeAudioItem.summary).slice(0, 600)}
                </div>
              </div>
            </div>
            <span dir="ltr" className="px-3 py-1 rounded-xl bg-white border border-orange-200 text-orange-900 text-xs font-extrabold tabular-nums shadow-2xs">
              {formatSec(audioProgressSec)} / {formatSec(activeAudioItem.audioConfig.durationSeconds)}
            </span>
          </div>

          {/* Modern Audio Waveform Bars */}
          <div className="rounded-2xl bg-slate-900 p-3.5 space-y-2.5 text-white">
            <div className="flex items-end justify-between gap-1 h-12 px-2" aria-hidden="true">
              {[28, 52, 74, 42, 88, 64, 35, 92, 58, 44, 80, 62, 38, 76, 94, 50, 68, 40, 84, 55, 72, 48, 60, 34].map(
                (barHeight, idx) => {
                  const pct =
                    (audioProgressSec / Math.max(1, activeAudioItem.audioConfig?.durationSeconds || 60)) *
                    24;
                  const isActiveBar = idx <= pct;
                  return (
                    <span
                      key={idx}
                      className={`flex-1 rounded-full ${motionEnabled ? 'transition-all' : 'transition-none'} ${
                        isActiveBar ? 'bg-orange-400' : 'bg-slate-700'
                      }`}
                      style={{
                        height: `${audioPlaying && motionEnabled ? Math.max(22, (barHeight + idx * 7) % 95) : barHeight}%`,
                      }}
                    />
                  );
                }
              )}
            </div>

            <input
              type="range"
              min={0}
              max={activeAudioItem.audioConfig.durationSeconds}
              value={audioProgressSec}
              onChange={(e) => setAudioProgressSec(Number(e.target.value))}
              aria-label={isEn ? 'Audio timeline' : 'شريط تقدم القصة الصوتية'}
              className="h-11 w-full accent-orange-600 cursor-pointer"
            />

            {/* Transport Controls: -15s, Play/Pause, +15s, Speed, Social */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={isEn ? 'Back 15 seconds' : 'ارجعوا ١٥ ثانية'}
                  onClick={() => setAudioProgressSec((p) => Math.max(0, p - 15))}
                  className="min-h-11 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-extrabold tabular-nums"
                >
                  ↺ 15s
                </button>
                <PrimaryCtaButton
                  variant="orange"
                  size="sm"
                  onClick={() => {
                    const nextState = !audioPlaying;
                    if (nextState) {
                      const heard = triggerGentleChime(
                        activeAudioItem.audioConfig?.melodyNotesHz[0] || 330,
                        audioVolume
                      );
                      if (!heard) {
                        onShowToast(isEn ? 'Sound is not available on this device right now.' : 'الصوت مش متاح على الجهاز ده دلوقتي.');
                        return;
                      }
                    }
                    setAudioPlaying(nextState);
                  }}
                >
                  {audioPlaying
                    ? isEn
                      ? '⏸ Pause'
                      : '⏸ إيقاف مؤقت'
                    : isEn
                    ? '▶ Play sample tones'
                    : '▶ تشغيل النغمات'}
                </PrimaryCtaButton>
                <button
                  type="button"
                  aria-label={isEn ? 'Forward 15 seconds' : 'قدّموا ١٥ ثانية'}
                  onClick={() =>
                    setAudioProgressSec((p) =>
                      Math.min(activeAudioItem.audioConfig?.durationSeconds || 60, p + 15)
                    )
                  }
                  className="min-h-11 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-extrabold tabular-nums"
                >
                  15s ↻
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {([0.75, 1, 1.25, 1.5] as const).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    aria-pressed={audioSpeed === spd}
                    aria-label={isEn ? `Speed ${spd}x` : `السرعة ${spd}`}
                    onClick={() => setAudioSpeed(spd)}
                    className={`min-h-11 px-2 py-1 rounded-lg text-[11px] font-extrabold tabular-nums ${
                      audioSpeed === spd
                        ? 'bg-orange-700 text-white'
                        : 'bg-white/15 text-slate-200'
                    }`}
                  >
                    <span dir="ltr">{spd}x</span>
                  </button>
                ))}

                <button
                  type="button"
                  aria-pressed={likedAudioIds.includes(activeAudioItem.id)}
                  aria-label={isEn ? 'Like this audio (here only)' : 'إعجاب بالمحتوى الصوتي (هنا بس)'}
                  onClick={() => {
                    const liked = likedAudioIds.includes(activeAudioItem.id);
                    setLikedAudioIds((prev) =>
                      liked
                        ? prev.filter((id) => id !== activeAudioItem.id)
                        : [...prev, activeAudioItem.id]
                    );
                  }}
                  className={`min-h-11 min-w-11 px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                    likedAudioIds.includes(activeAudioItem.id)
                      ? 'bg-rose-500 text-white'
                      : 'bg-white/15 text-white'
                  }`}
                >
                  <span aria-hidden="true">♥</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleShareMedia(
                      `podcast-${activeAudioItem.id}`,
                      isEn ? activeAudioItem.titleEn : activeAudioItem.title
                    )
                  }
                  className="min-h-11 min-w-11 px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-white/15 text-white"
                >
                  📤 {isEn ? 'Share' : 'مشاركة'}
                </button>
              </div>
            </div>
          </div>

          {/* Transcript Box */}
          <div className="rounded-xl bg-white dark:bg-[#142430] border border-orange-100 dark:border-[#1E3646] p-3.5 text-xs font-semibold text-[var(--color-text)] leading-relaxed shadow-2xs">
            {(isEn ? activeAudioItem.audioConfig.transcriptEn : activeAudioItem.audioConfig.transcriptAr).slice(0, 4000)}
          </div>
        </div>
      )}

      {mediaViewMode === 'audio' && !activeAudioItem?.audioConfig && (
        <NekbaarAgentMoment
          kind="empty"
          profile={parentProfile}
          language={isEn ? 'en' : 'ar'}
          message={isEn ? 'No bedtime tones here yet.' : 'لسه مفيش نغمات قبل النوم هنا.'}
          detail={isEn ? 'Guides and videos are in the library meanwhile.' : 'الأدلة والفيديوهات موجودة في المكتبة على ما تتوفر.'}
        />
      )}

      {/* Reader Modal */}
      {activeItem && (
        <div
          ref={readerDialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="media-reader-title"
          onClick={() => setActiveItem(null)}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl rounded-[24px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-5 space-y-3.5 max-h-[85vh] overflow-y-auto shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <h3 id="media-reader-title" className="text-base font-extrabold text-[var(--color-text)]">
                {(isEn ? activeItem.titleEn : activeItem.title).slice(0, 160)}
              </h3>
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="w-11 h-11 min-w-11 min-h-11 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] hover:bg-rose-500 hover:text-white text-base font-black text-[var(--color-text)] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="space-y-2 text-xs sm:text-sm text-[var(--color-text)] leading-relaxed">
              {(((isEn ? activeItem.bodyEn : activeItem.body)?.length
                ? (isEn ? activeItem.bodyEn : activeItem.body)
                : (isEn ? activeItem.body : activeItem.bodyEn)) || []).slice(0, 50).map((line, i) => (
                <p key={i} className="break-words rounded-xl bg-teal-50/70 dark:bg-[#142430] border border-teal-100 dark:border-[#1E3646] p-3">
                  {String(line).slice(0, 2000)}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
