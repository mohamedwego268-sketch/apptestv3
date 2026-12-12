import React, { useState, useMemo, useRef, useEffect } from 'react';
import { LanguageCode, sanitizeUserText } from '../domain/familySpaceCore';
import { SectionToolsDrawer } from './SectionToolsDrawer';
import { NekbaarAgentMoment, useNekbaarAgentProfile, useNekbaarDialogFocus } from './NekbaarAgentAvatar';
import { safeHttpsUrl } from '../services/safeHttpsUrl';
import {
  CollapsibleSectionCard,
  MasterPatternCard,
  PastelTone,
  PrimaryCtaButton,
} from './DesignSystem';

interface CommunityComment {
  id: number;
  authorAr: string;
  authorEn: string;
  roleBadgeAr: string;
  roleBadgeEn: string;
  textAr: string;
  textEn: string;
  timeLabel: string;
}

interface CommunityPost {
  id: number;
  authorAr: string;
  authorEn: string;
  authorCityAr: string;
  authorCityEn: string;
  childAgeLabelAr: string;
  childAgeLabelEn: string;
  topicId: 'sleep' | 'nutrition' | 'nursery' | 'behavior' | 'experiences';
  topicLabelAr: string;
  topicLabelEn: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  timeAgoAr: string;
  timeAgoEn: string;
  likes: number;
  helpfulCount: number;
  comments: CommunityComment[];
}

const TOPIC_TONE_MAP: Record<CommunityPost['topicId'], PastelTone> = {
  nursery: 'indigo',
  behavior: 'rose',
  nutrition: 'emerald',
  sleep: 'purple',
  experiences: 'amber',
};

// رسالة الاحتفال مصدرها واحد هنا، والزرار واللحظة بيقروا منها —
// من غير نسختين ممكن يختلفوا.
const ACHIEVEMENT_KINDS = [
  { id: 'first-time', ar: '🌱 أول مرة يجرب حاجة جديدة', en: '🌱 Tried something new', msgAr: 'المحاولة الأولى خطوة جميلة تستاهل التقدير.', msgEn: 'A first try is a lovely step worth noticing.' },
  { id: 'helped', ar: '🤲 ساعد أو شارك', en: '🤲 Helped or shared', msgAr: 'اللطف الصغير بيفرق، واحتفالكم بيه بيقوّيه.', msgEn: 'Small kindness matters, and noticing it helps it grow.' },
  { id: 'calm', ar: '🌙 روتين هادي', en: '🌙 A calm routine', msgAr: 'يوم هادي إنجاز حقيقي للأسرة كلها.', msgEn: 'A calm day is a real win for the whole family.' },
  { id: 'together', ar: '💛 وقت سوا', en: '💛 Time together', msgAr: 'الوقت اللي قضيتوه سوا هو الاحتفال نفسه.', msgEn: 'The time you spent together is the celebration itself.' },
] as const;

const INITIAL_COMMUNITY_POSTS: CommunityPost[] = [
  {
    id: 501,
    authorAr: 'ماما (مثال للمعاينة)',
    authorEn: 'A mom (preview example)',
    authorCityAr: 'القاهرة الجديدة',
    authorCityEn: 'New Cairo',
    childAgeLabelAr: '3 سنوات و 5 سنوات',
    childAgeLabelEn: '3 yrs & 5 yrs',
    topicId: 'nursery',
    topicLabelAr: 'الحضانات والمدارس',
    topicLabelEn: 'Nurseries & Schools',
    titleAr: 'أول أسبوع حضانة لبنتي (3 سنوات) وإزاي هدّينا قلق الصباح',
    titleEn: 'Our first nursery week at age 3 and easing morning worries',
    bodyAr:
      'جرّبنا وداع قصير وواضح: حضن، وكلمة ثابتة عن معاد الرجوع بعد الغدا، ولعبة صغيرة بتحبها في الشنطة. من رابع يوم حسّينا إن الصبح بقى أهدى علينا.',
    bodyEn:
      'A short, clear goodbye — a hug, a steady pickup time after lunch, and a favorite small toy in the bag — helped our mornings feel calmer by day four.',
    timeAgoAr: 'منذ ساعتين',
    timeAgoEn: '2h ago',
    likes: 0,
    helpfulCount: 0,
    comments: [
      {
        id: 1,
        authorAr: 'مساهم من المجتمع',
        authorEn: 'Community contributor',
        roleBadgeAr: '💬 مساهمة مجتمعية',
        roleBadgeEn: '💬 Community contributor',
        textAr:
          'خطوة حلوة! ثبات معاد الاستلام والوداع الواضح بدل ما نمشي فجأة ممكن يساعد الطفل يحس بأمان أكتر في الحضانة.',
        textEn:
          'Lovely step! A steady pickup time and a clear goodbye, instead of slipping away, can help a child feel safer at nursery.',
        timeLabel: '1h ago',
      },
      {
        id: 2,
        authorAr: 'مساهم من المجتمع',
        authorEn: 'Community contributor',
        roleBadgeAr: 'ولي أمر',
        roleBadgeEn: 'Parent',
        textAr: 'شكرًا على الفكرة، جرّبناها النهارده وحسّينا بفرق عند البوابة.',
        textEn: 'Thanks for sharing! We tried it today and mornings at the gate felt easier.',
        timeLabel: '35m ago',
      },
    ],
  },
  {
    id: 502,
    authorAr: 'بابا (مثال للمعاينة)',
    authorEn: 'A dad (preview example)',
    authorCityAr: 'الشيخ زايد',
    authorCityEn: 'Sheikh Zayed',
    childAgeLabelAr: '5 سنوات',
    childAgeLabelEn: '5 yrs',
    topicId: 'behavior',
    topicLabelAr: 'السلوك والمشاعر',
    topicLabelEn: 'Behavior & Emotions',
    titleAr: 'سؤال للأهل: إزاي بتنظموا وقت الشاشات في الويك إند؟',
    titleEn: 'Question for parents: How do you structure screen time on weekends?',
    bodyAr:
      'اتفقنا في البيت على نص ساعة بعد الغدا، وبعدها بازل أو عجلة بره. إيه البدائل اللي نفعّت مع أطفالكم بهدوء؟',
    bodyEn:
      'We agreed on 30 minutes after lunch followed by physical play or building blocks. What alternatives worked well for your 5-year-olds?',
    timeAgoAr: 'منذ 4 ساعات',
    timeAgoEn: '4h ago',
    likes: 0,
    helpfulCount: 0,
    comments: [
      {
        id: 3,
        authorAr: 'مساهمة من المجتمع',
        authorEn: 'Community contributor',
        roleBadgeAr: '💬 مساهمة مجتمعية',
        roleBadgeEn: '💬 Community contributor',
        textAr:
          'مؤقت باين قدام الطفل وتنبيه قبل ما الوقت يخلص بـ 5 دقايق ممكن يقلل الزعل وقت قفل الشاشة.',
        textEn:
          'A visible timer and a five-minute warning can make switching screens off feel easier.',
        timeLabel: '3h ago',
      },
    ],
  },
  {
    id: 503,
    authorAr: 'ماما (مثال للمعاينة)',
    authorEn: 'A mom (preview example)',
    authorCityAr: 'الإسكندرية',
    authorCityEn: 'Alexandria',
    childAgeLabelAr: 'سنة وشهران',
    childAgeLabelEn: '14 months',
    topicId: 'nutrition',
    topicLabelAr: 'التغذية واللانش بوكس',
    topicLabelEn: 'Child Nutrition',
    titleAr: 'أفكار فطور بسيطة بالشوفان والسمسم بعد عمر السنة',
    titleEn: 'Simple oat and sesame breakfast ideas after 12 months',
    bodyAr:
      'جرّبت الشوفان باللبن مع تمر مهروس ومعلقة سمسم مطحون وموزة من غير سكر مضاف، وبنتي حبّته وشبّعها الصبح.',
    bodyEn:
      'Oats with mashed dates and ground sesame with zero added sugar worked great for us.',
    timeAgoAr: 'منذ 6 ساعات',
    timeAgoEn: '6h ago',
    likes: 0,
    helpfulCount: 0,
    comments: [
      {
        id: 4,
        authorAr: 'مساهمة من المجتمع',
        authorEn: 'Community contributor',
        roleBadgeAr: '💬 مساهمة مجتمعية',
        roleBadgeEn: '💬 Community contributor',
        textAr:
          'فكرة حلوة! جرّبوا رشة قرفة خفيفة، وخلي بالكم من أي حساسية عند طفلكم.',
        textEn: 'Lovely idea! Try a pinch of cinnamon, and watch for any allergies.',
        timeLabel: '4h ago',
      },
    ],
  },
  {
    id: 504,
    authorAr: 'ماما (مثال للمعاينة)',
    authorEn: 'A mom (preview example)',
    authorCityAr: 'المعادي',
    authorCityEn: 'Maadi',
    childAgeLabelAr: 'سنتان ونصف',
    childAgeLabelEn: '2.5 yrs',
    topicId: 'sleep',
    topicLabelAr: 'نوم الرضع والروتين',
    topicLabelEn: 'Sleep & Routine',
    titleAr: 'روتين نومنا الساعة 8:30 بالليل بقى أهدى',
    titleEn: 'Our 8:30 PM bedtime routine feels calmer now',
    bodyAr:
      'اللي ساعدنا ٣ خطوات هادية بنفس الترتيب كل يوم: حمّام دافئ، إضاءة خافتة، وقصة مصورة من غير شاشات قبل النوم.',
    bodyEn:
      'What helped us was a steady three-step wind-down: a warm bath, dim light, and a picture book with no screens before bed.',
    timeAgoAr: 'أمس',
    timeAgoEn: 'Yesterday',
    likes: 0,
    helpfulCount: 0,
    comments: [
      {
        id: 5,
        authorAr: 'مساهم من المجتمع',
        authorEn: 'Community contributor',
        roleBadgeAr: '💬 مساهمة مجتمعية',
        roleBadgeEn: '💬 Community contributor',
        textAr:
          'ثبات الروتين بيخلي وقت النوم أهدى على الطفل والأهل. كمّلوا على نفس الترتيب كل ليلة.',
        textEn: 'A steady routine makes bedtime calmer for everyone. Keep the same order nightly.',
        timeLabel: '20h ago',
      },
    ],
  },
  {
    id: 505,
    authorAr: 'بابا (مثال للمعاينة)',
    authorEn: 'A dad (preview example)',
    authorCityAr: 'مصر الجديدة',
    authorCityEn: 'Heliopolis',
    childAgeLabelAr: '4 سنوات وسنة',
    childAgeLabelEn: '4 yrs & 1 yr',
    topicId: 'behavior',
    topicLabelAr: 'السلوك والمشاعر',
    topicLabelEn: 'Behavior & Emotions',
    titleAr: 'إزاي ساعدنا بنتنا الكبيرة بعد قدوم أخوها الصغير',
    titleEn: 'Helping our older daughter after her baby brother arrived',
    bodyAr:
      'خصصنا كل يوم نص ساعة «وقتها الخاص» مع بابا أو ماما لوحدها، وخلّيناها تختار هدوم أخوها الصغير؛ وحسّينا إن الغيرة قلّت شوية بشوية.',
    bodyEn:
      'Thirty minutes of one-on-one time each day, plus letting her choose her brother’s clothes, seemed to ease the jealousy little by little.',
    timeAgoAr: 'منذ يومين',
    timeAgoEn: '2d ago',
    likes: 0,
    helpfulCount: 0,
    comments: [],
  },
  {
    id: 506,
    authorAr: 'ماما (مثال للمعاينة)',
    authorEn: 'A mom (preview example)',
    authorCityAr: 'المنصورة',
    authorCityEn: 'Mansoura',
    childAgeLabelAr: 'سنتان',
    childAgeLabelEn: '2 yrs',
    topicId: 'experiences',
    topicLabelAr: 'تجارب الأهل',
    topicLabelEn: 'Parent Experiences',
    titleAr: 'ألعاب خشبية بسيطة لوقت لعب هادي مع طفلي',
    titleEn: 'Simple wooden toys for calm playtime with my toddler',
    bodyAr:
      'قللنا وقت الشاشات وبقينا نلعب ببازل الحروف والأشكال الخشبية ربع ساعة في اليوم، ونسمي كل شكل سوا.',
    bodyEn:
      'We swapped some screen time for wooden puzzles, naming shapes together for 15 minutes a day.',
    timeAgoAr: 'منذ 3 أيام',
    timeAgoEn: '3d ago',
    likes: 0,
    helpfulCount: 0,
    comments: [],
  },
];

// بيانات محفوظة قديمة/تالفة ما تكسرش الشاشة: اللي شكله مش سليم يتشال،
// والصورة الخارجية HTTPS سليم بس أو من غير صورة.
const isCommunityPost = (value: unknown): value is CommunityPost => {
  if (!value || typeof value !== 'object') return false;
  const post = value as Partial<CommunityPost>;
  const text = (v: unknown) => typeof v === 'string';
  return typeof post.id === 'number' && Number.isInteger(post.id) && post.id > 0
    && ['sleep', 'nutrition', 'nursery', 'behavior', 'experiences'].includes(post.topicId || '')
    && [post.authorAr, post.authorEn, post.authorCityAr, post.authorCityEn, post.childAgeLabelAr,
      post.childAgeLabelEn, post.topicLabelAr, post.topicLabelEn, post.titleAr, post.titleEn,
      post.bodyAr, post.bodyEn, post.timeAgoAr, post.timeAgoEn].every(text)
    && typeof post.likes === 'number' && Number.isFinite(post.likes) && typeof post.helpfulCount === 'number' && Number.isFinite(post.helpfulCount)
    && Array.isArray(post.comments)
    && post.comments.every((c) => Boolean(c) && typeof c === 'object'
      && typeof c.id === 'number' && Number.isInteger(c.id) && c.id > 0 && [c.authorAr, c.authorEn, c.roleBadgeAr, c.roleBadgeEn, c.textAr, c.textEn, c.timeLabel].every(text));
};

// سقف صريح للبيانات المحفوظة: تعليقات/نصوص قديمة ضخمة ما تفضلش
// تتخزن وتتعرض بلا حد، وآخر ٥٠ تعليق بس لكل مشاركة.
const cleanCommunityPosts = (value: unknown): CommunityPost[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<number>();
  const cap = (text: string, max: number) => text.slice(0, max);
  return value.slice(0, 200)
    // قص التعليقات قبل الفحص: مصفوفة تعليقات ضخمة ما تتفحصش كلها.
    .map((post) => (post && typeof post === 'object' && Array.isArray((post as CommunityPost).comments)
      ? { ...(post as CommunityPost), comments: (post as CommunityPost).comments.slice(-50) }
      : post))
    .filter(isCommunityPost)
    .filter((post) => !seen.has(post.id) && seen.add(post.id))
    .map((post) => {
      const commentSeen = new Set<number>();
      return {
        ...post,
        authorAr: cap(post.authorAr, 60), authorEn: cap(post.authorEn, 60),
        authorCityAr: cap(post.authorCityAr, 50), authorCityEn: cap(post.authorCityEn, 50),
        childAgeLabelAr: cap(post.childAgeLabelAr, 40), childAgeLabelEn: cap(post.childAgeLabelEn, 40),
        topicLabelAr: cap(post.topicLabelAr, 60), topicLabelEn: cap(post.topicLabelEn, 60),
        titleAr: cap(post.titleAr, 140), titleEn: cap(post.titleEn, 140),
        bodyAr: cap(post.bodyAr, 800), bodyEn: cap(post.bodyEn, 800),
        timeAgoAr: cap(post.timeAgoAr, 40), timeAgoEn: cap(post.timeAgoEn, 40),
        likes: Math.min(999999, Math.max(0, Math.floor(post.likes))),
        helpfulCount: Math.min(999999, Math.max(0, Math.floor(post.helpfulCount))),
        comments: post.comments.slice(-50)
          .filter((comment) => !commentSeen.has(comment.id) && commentSeen.add(comment.id))
          .map((comment) => ({
            ...comment,
            authorAr: cap(comment.authorAr, 60), authorEn: cap(comment.authorEn, 60),
            roleBadgeAr: cap(comment.roleBadgeAr, 40), roleBadgeEn: cap(comment.roleBadgeEn, 40),
            textAr: cap(comment.textAr, 400), textEn: cap(comment.textEn, 400),
            timeLabel: cap(comment.timeLabel, 40),
          })),
      };
    });
};

type ParentStory = {
  id: string; authorAr: string; authorEn: string; roleAr: string; roleEn: string;
  emoji: string; titleAr: string; titleEn: string; summaryAr: string; summaryEn: string; imageUrl: string;
};
const cleanParentStories = (value: unknown): ParentStory[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.slice(0, 50).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const story = item as Partial<ParentStory>;
    const fields = [story.id, story.authorAr, story.authorEn, story.roleAr, story.roleEn, story.emoji,
      story.titleAr, story.titleEn, story.summaryAr, story.summaryEn];
    if (!fields.every((field) => typeof field === 'string' && field.trim())) return [];
    const cap = (value: string, max: number) => value.slice(0, max);
    // التكرار يتحسب بعد قص المعرف، عشان معرفين يتصادموا بعد القص ما يعدّوش.
    const cappedId = cap(story.id as string, 80);
    if (seen.has(cappedId)) return [];
    seen.add(cappedId);
    return [{
      id: cappedId, authorAr: cap(story.authorAr as string, 60), authorEn: cap(story.authorEn as string, 60),
      roleAr: cap(story.roleAr as string, 60), roleEn: cap(story.roleEn as string, 60), emoji: cap(story.emoji as string, 16),
      titleAr: cap(story.titleAr as string, 220), titleEn: cap(story.titleEn as string, 220),
      summaryAr: cap(story.summaryAr as string, 400), summaryEn: cap(story.summaryEn as string, 400),
      imageUrl: safeHttpsUrl(story.imageUrl) || '',
    }];
  });
};

interface ParentsCommunitySectionProps {
  parentName: string;
  city: string;
  language: LanguageCode;
  onShowToast: (msg: string) => void;
  initialPersistedState?: Record<string, unknown>;
  onPersistState?: (value: Record<string, unknown>) => void;
  // هوية نطاق الأسرة/الحساب من الأب: تبديل أسرة بنفس الدور والاسم يتصفّر برضه.
  familyScopeKey?: string;
}

export const ParentsCommunitySection: React.FC<ParentsCommunitySectionProps> = ({
  parentName,
  city,
  language,
  onShowToast,
  initialPersistedState,
  onPersistState,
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

  // جمهور السطح: أهل فقط — مشاركات وتعليقات الأهل ما تتركبش في وضع طفل.
  // لحظات الاحتفال والفراغ بتتبع صاحب الحساب من السياق —
  // الأم مرجانية، والأب/المحايد تيل، ومن غير افتراض دور بصمت.
  const { profile: agentProfile, motionEnabled } = useNekbaarAgentProfile();
  const parentProfile =
    agentProfile === 'mother' || agentProfile === 'father' ? agentProfile : 'neutral';
  const [posts, setPosts] = useState<CommunityPost[]>(() => {
    const clean = cleanCommunityPosts(initialPersistedState?.posts);
    return clean.length ? clean : INITIAL_COMMUNITY_POSTS;
  });
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [likedIds, setLikedIds] = useState<number[]>([]);
  const [helpfulIds, setHelpfulIds] = useState<number[]>([]);
  const [expandedPostId, setExpandedPostId] = useState<number | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});

  // New Post Composer State
  const [composerOpen, setComposerOpen] = useState<boolean>(false);
  const [newPostTitle, setNewPostTitle] = useState<string>('');
  const [newPostBody, setNewPostBody] = useState<string>('');
  const [newPostTopic, setNewPostTopic] = useState<CommunityPost['topicId']>('experiences');
  const [newPostAge, setNewPostAge] = useState<string>('2–5 سنوات');

  // Interactive Instagram/Facebook-Style Parent Stories State
  const [customParentStories, setCustomParentStories] = useState<
    Array<{
      id: string;
      authorAr: string;
      authorEn: string;
      roleAr: string;
      roleEn: string;
      emoji: string;
      titleAr: string;
      titleEn: string;
      summaryAr: string;
      summaryEn: string;
      imageUrl: string;
    }>
  >(() => cleanParentStories(initialPersistedState?.stories));
  const [viewedStoryIds, setViewedStoryIds] = useState<Record<string, boolean>>({});
  const [storyModalId, setStoryModalId] = useState<string | null>(null);
  const [addStoryModalOpen, setAddStoryModalOpen] = useState<boolean>(false);
  const [newStoryText, setNewStoryText] = useState<string>('');
  const [newStoryEmoji, setNewStoryEmoji] = useState<string>('🌟');
  // احتفال هادي بإنجاز صغير من يوم الأسرة نفسها.
  const [reactedStoryIds, setReactedStoryIds] = useState<string[]>([]);
  const [achievementKind, setAchievementKind] = useState<string | null>(null);
  const [achievementCelebrated, setAchievementCelebrated] = useState<boolean>(false);
  const [visiblePostCount, setVisiblePostCount] = useState(20);
  const [visibleStoryCount, setVisibleStoryCount] = useState(12);

  const defaultStoryReels = [
    {
      id: 'reel-maryam-ahmed-family',
      authorAr: 'عيلة (مثال للمعاينة)',
      authorEn: 'A family (preview example)',
      roleAr: '💛 مثال ليوميات عيلة',
      roleEn: '💛 Sample family moment',
      emoji: '👨‍👩‍👧‍👦',
      titleAr: 'إزاي بنقسّم يومنا بين بيبي وحضانة ومدرسة',
      titleEn: 'How we split our day between a baby, nursery and school',
      summaryAr: 'تقسيم مهام الصبح بينا بيخلي بداية اليوم أهدى علينا كلنا.',
      summaryEn: 'Splitting morning duties between us makes the start of the day calmer for everyone.',
      imageUrl: 'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=600&q=80',
    },
    {
      id: 'reel-expert-sleep',
      authorAr: 'مساهم من المجتمع',
      authorEn: 'Community contributor',
      roleAr: '💛 مثال للمعاينة',
      roleEn: '💛 Preview example',
      emoji: '🌙',
      titleAr: '٢٠ دقيقة هادية قبل النوم',
      titleEn: 'A calm 20 minutes before bedtime',
      summaryAr: 'شاشات أقل + إضاءة هادية + قصة قصيرة قبل النوم.',
      summaryEn: 'Fewer screens, dim warm light, and a short bedtime story.',
      imageUrl: 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=600&q=80',
    },
    {
      id: 'reel-lunchbox',
      authorAr: 'مساهمة من المجتمع',
      authorEn: 'Community contributor',
      roleAr: '💛 مثال للمعاينة',
      roleEn: '💛 Preview example',
      emoji: '🍱',
      titleAr: '٣ أفكار لانش بوكس بسيطة للمدرسة',
      titleEn: '3 simple school lunchbox ideas',
      summaryAr: 'شوفان بالتمر والسمسم + شرائح تفاح بالقرفة + ساندوتش جبنة قريش بالخضار الملون.',
      summaryEn: 'Date-sesame oat bites + cinnamon apple slices + colorful veggie cottage cheese wraps.',
      imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
    },
    {
      id: 'reel-montessori',
      authorAr: 'مساهمة من المجتمع',
      authorEn: 'Community contributor',
      roleAr: '💛 مثال للمعاينة',
      roleEn: '💛 Preview example',
      emoji: '🧸',
      titleAr: 'نشاط فرز بسيط بأدوات المطبخ',
      titleEn: 'A simple kitchen sorting activity',
      summaryAr: 'فرز الأغطية الملونة لعبة هادية نلعبها سوا بأدوات موجودة في البيت.',
      summaryEn: 'Sorting colorful lids is a calm game to play together with things already at home.',
      imageUrl: 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=600&q=80',
    },
    {
      id: 'reel-nursery-mom',
      authorAr: 'ماما (مثال للمعاينة)',
      authorEn: 'A mom (preview example)',
      roleAr: '🌟 مثال للمعاينة',
      roleEn: '🌟 Preview example',
      emoji: '🎒',
      titleAr: 'روتين صباحي هادي قبل الحضانة',
      titleEn: 'A calmer morning routine before nursery',
      summaryAr: 'تجهيز الشنط والهدوم من بالليل بيخلي الصبح أهدى وأسهل.',
      summaryEn: 'Prepping bags and clothes the night before makes mornings calmer and easier.',
      imageUrl: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=600&q=80',
    },
  ];

  const familyStoryReels = [...customParentStories, ...defaultStoryReels];
  const modalStoryIndex = familyStoryReels.findIndex((r) => r.id === storyModalId);
  const activeModalStory = modalStoryIndex >= 0 ? familyStoryReels[modalStoryIndex] : null;
  // حبس تركيز + Escape + رجوع التركيز للي فتح، بنفس خطاف نكبر الموحّد.
  const addStoryDialogRef = useNekbaarDialogFocus<HTMLDivElement>({
    open: addStoryModalOpen,
    onEscape: () => setAddStoryModalOpen(false),
    initialFocus: 'first',
  });
  const storyViewerDialogRef = useNekbaarDialogFocus<HTMLDivElement>({
    open: Boolean(activeModalStory),
    onEscape: () => setStoryModalId(null),
  });
  // قفل متزامن: ضغطة مزدوجة ما تعملش منشورين/تعليقين، وآخر نسخة
  // محفوظة في refs عشان حفظ سريع ما يكتبش فوق حفظ أحدث بنسخة قديمة.
  const submitLockRef = useRef<Set<string>>(new Set());
  const postsRef = useRef(posts);
  const storiesRef = useRef(customParentStories);
  postsRef.current = posts;
  storiesRef.current = customParentStories;
  // عزل الحساب/الأسرة: الحالة المحفوظة اللي جاية من بره لو اتبدلت لغير
  // اللي احنا بعتّناه بنفسنا، يبقى حساب/أسرة تانية — نصفّر كل المحلي
  // ونبدأ من حالتها هي، عشان منشورات أسرة ما تظهرش ولا تتحفظ على غيرها.
  const lastPersistedRef = useRef<Record<string, unknown> | undefined>(initialPersistedState);
  const [previousPersistedState, setPreviousPersistedState] = useState(initialPersistedState);
  const [previousFamilyScopeKey, setPreviousFamilyScopeKey] = useState(familyScopeKey ?? '');
  const persistedRef = useRef(initialPersistedState);
  persistedRef.current = initialPersistedState;
  // تصفير قبل الرسم: منشورات/مسودات أسرة سابقة ما تبانش لحظة لغيرها.
  // حفظنا إحنا بنفس النطاق مش تبديل أسرة: ما يمسحش مسودة/تعليق مفتوح.
  if (initialPersistedState !== previousPersistedState || (familyScopeKey ?? '') !== previousFamilyScopeKey) {
    const ownPersist = initialPersistedState !== previousPersistedState
      && initialPersistedState === lastPersistedRef.current
      && (familyScopeKey ?? '') === previousFamilyScopeKey;
    setPreviousPersistedState(initialPersistedState);
    setPreviousFamilyScopeKey(familyScopeKey ?? '');
    if (!ownPersist) {
    lastPersistedRef.current = initialPersistedState;
    submitLockRef.current.clear();
    const clean = cleanCommunityPosts(initialPersistedState?.posts);
    const nextPosts = clean.length ? clean : INITIAL_COMMUNITY_POSTS;
    const nextStories = cleanParentStories(initialPersistedState?.stories);
    postsRef.current = nextPosts;
    storiesRef.current = nextStories;
    setPosts(nextPosts);
    setCustomParentStories(nextStories);
    setLikedIds([]); setHelpfulIds([]); setExpandedPostId(null);
    setCommentDrafts({}); setComposerOpen(false);
    setNewPostTitle(''); setNewPostBody('');
    setViewedStoryIds({}); setStoryModalId(null); setAddStoryModalOpen(false);
    setNewStoryText(''); setReactedStoryIds([]);
    setAchievementKind(null); setAchievementCelebrated(false);
    setTopicFilter('all'); setSearchQuery(''); setVisiblePostCount(20); setVisibleStoryCount(12);
    setNewPostTopic('experiences'); setNewPostAge('2–5 سنوات'); setNewStoryEmoji('🌟');
    }
  }
  const parentIdentity = `${familyScopeKey ?? ''}:${agentProfile}:${String(parentName || '').slice(0, 60)}:${String(city || '').slice(0, 50)}`;
  const [previousParentIdentity, setPreviousParentIdentity] = useState(parentIdentity);
  if (previousParentIdentity !== parentIdentity) {
    setPreviousParentIdentity(parentIdentity);
    // مسودات/لحظات ولي أمر ما تظهرش لولي أمر تاني على نفس الشاشة.
    setCommentDrafts({}); setComposerOpen(false);
    setNewPostTitle(''); setNewPostBody('');
    setStoryModalId(null); setAddStoryModalOpen(false);
    setNewStoryText(''); setAchievementKind(null); setAchievementCelebrated(false);
    setLikedIds([]); setHelpfulIds([]); setReactedStoryIds([]);
    setExpandedPostId(null); setViewedStoryIds({});
    setTopicFilter('all'); setSearchQuery(''); setVisiblePostCount(20); setVisibleStoryCount(12);
  }
  const persistCommunity = (nextPosts: CommunityPost[], nextStories: typeof customParentStories) => {
    const cappedPosts = cleanCommunityPosts(nextPosts);
    const cappedStories = cleanParentStories(nextStories);
    postsRef.current = cappedPosts;
    storiesRef.current = cappedStories;
    const value = { ...(persistedRef.current || {}), posts: cappedPosts, stories: cappedStories };
    lastPersistedRef.current = value;
    onPersistState?.(value);
    return { cappedPosts, cappedStories };
  };
  const claimSubmit = (key: string) => {
    if (submitLockRef.current.has(key)) return false;
    submitLockRef.current.add(key);
    window.setTimeout(() => submitLockRef.current.delete(key), 600);
    return true;
  };

  const handleCreateParentStory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = sanitizeUserText(newStoryText, 220);
    if (!cleanText) {
      onShowToast(
        isEn ? 'Please write a short family moment' : 'اكتبوا لحظة قصيرة من يومكم'
      );
      return;
    }
    if (!claimSubmit('story')) return;
    const createdStory = {
      id: `story-user-${Date.now()}-${storiesRef.current.length}-${Math.random().toString(36).slice(2, 8)}`,
      authorAr: sanitizeUserText(parentName, 60) || 'ولي أمر',
      authorEn: sanitizeUserText(parentName, 60) || 'Parent',
      roleAr: '✨ لحظة من يومنا',
      roleEn: '✨ A moment from our day',
      emoji: newStoryEmoji,
      titleAr: cleanText,
      titleEn: cleanText,
      summaryAr: `لحظة من يوم أسرة في ${sanitizeUserText(city, 40)}.`,
      summaryEn: `Shared family moment from ${sanitizeUserText(city, 40)}.`,
      // لحظة الأسرة من غير صورة جاهزة: ما نلبّسهاش صورة عيلة تانية.
      imageUrl: '',
    };
    const nextStories = [createdStory, ...storiesRef.current];
    setCustomParentStories(persistCommunity(postsRef.current, nextStories).cappedStories);
    setNewStoryText('');
    setAddStoryModalOpen(false);
    setStoryModalId(createdStory.id);
    onShowToast(
      onPersistState
        ? (isEn ? '✨ Your moment was saved to your family space.' : '✨ اتحفظت لحظتكم في مساحة أسرتكم.')
        : (isEn ? '✨ Your moment is shown here for now — it is not saved after leaving this screen.' : '✨ لحظتكم ظاهرة هنا دلوقتي، ومش محفوظة بعد ما تسيبوا الشاشة.')
    );
  };

  useEffect(() => { setVisiblePostCount(20); }, [topicFilter, searchQuery]);
  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (topicFilter !== 'all' && p.topicId !== topicFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = `${p.titleAr} ${p.titleEn} ${p.bodyAr} ${p.bodyEn} ${p.authorAr}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [posts, topicFilter, searchQuery]);

  const handlePublishPost = (e: React.FormEvent) => {
    e.preventDefault();
    const safeTitle = sanitizeUserText(newPostTitle, 140);
    const safeBody = sanitizeUserText(newPostBody, 800);
    if (!safeTitle || !safeBody) {
      onShowToast(isEn ? 'Please write a title and a few details' : 'اكتبوا عنوان وشوية تفاصيل');
      return;
    }
    if (!claimSubmit('post')) return;

    const topicLabels: Record<CommunityPost['topicId'], { ar: string; en: string }> = {
      sleep: { ar: 'نوم الرضع والروتين', en: 'Sleep & Routine' },
      nutrition: { ar: 'التغذية واللانش بوكس', en: 'Child Nutrition' },
      nursery: { ar: 'الحضانات والمدارس', en: 'Nurseries & Schools' },
      behavior: { ar: 'السلوك والمشاعر', en: 'Behavior & Emotions' },
      experiences: { ar: 'تجارب الأهل', en: 'Parent experiences' },
    };

    const created: CommunityPost = {
      id: Math.max(Date.now(), ...postsRef.current.map((post) => post.id + 1)),
      authorAr: sanitizeUserText(parentName, 60) || 'ولي أمر',
      authorEn: sanitizeUserText(parentName, 60) || 'Parent',
      authorCityAr: sanitizeUserText(city, 50),
      authorCityEn: sanitizeUserText(city, 50),
      childAgeLabelAr: sanitizeUserText(newPostAge, 40),
      childAgeLabelEn: sanitizeUserText(newPostAge, 40),
      topicId: newPostTopic,
      topicLabelAr: topicLabels[newPostTopic].ar,
      topicLabelEn: topicLabels[newPostTopic].en,
      titleAr: safeTitle,
      titleEn: safeTitle,
      bodyAr: safeBody,
      bodyEn: safeBody,
      timeAgoAr: 'الآن',
      timeAgoEn: 'Just now',
      likes: 0,
      helpfulCount: 0,
      comments: [],
    };

    const nextPosts = [created, ...postsRef.current];
    setPosts(persistCommunity(nextPosts, storiesRef.current).cappedPosts);
    setNewPostTitle('');
    setNewPostBody('');
    setComposerOpen(false);
    setExpandedPostId(created.id);
    onShowToast(onPersistState
      ? (isEn ? 'Your post was saved to your family space.' : 'اتحفظت مشاركتكم في مساحة أسرتكم.')
      : (isEn ? 'Your post is shown here for now — it is not saved after leaving this screen.' : 'مشاركتكم ظاهرة هنا دلوقتي، ومش محفوظة بعد ما تسيبوا الشاشة.'));
  };

  const handleAddComment = (postId: number) => {
    const text = sanitizeUserText(commentDrafts[postId] || '', 400);
    if (!text || !claimSubmit(`comment:${postId}`)) return;
    const nextPosts = postsRef.current.map((p) =>
      p.id === postId
        ? {
            ...p,
            comments: [
              ...p.comments.slice(-49),
              {
                id: Math.max(Date.now(), ...p.comments.map((comment) => comment.id + 1)),
                authorAr: sanitizeUserText(parentName, 60),
                authorEn: sanitizeUserText(parentName, 60),
                roleBadgeAr: 'ولي أمر',
                roleBadgeEn: 'Parent',
                textAr: text,
                textEn: text,
                timeLabel: isEn ? 'Just now' : 'الآن',
              },
            ],
          }
        : p
    );
    setPosts(persistCommunity(nextPosts, storiesRef.current).cappedPosts);
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    onShowToast(onPersistState
      ? (isEn ? 'Your reply was saved here.' : 'اتحفظ ردكم هنا.')
      : (isEn ? 'Your reply is shown here for now — it is not saved after leaving this screen.' : 'ردكم ظاهر هنا دلوقتي، ومش محفوظ بعد ما تسيبوا الشاشة.'));
  };

  return (
    <section className={`space-y-3.5 ${motionEnabled ? '' : 'nk-section-still'}`} aria-label={isEn ? 'Parents Community' : 'مجتمع الوالدين'}>
      {!motionEnabled && (
        <style>{`.nk-section-still, .nk-section-still * { animation: none !important; transition: none !important; }`}</style>
      )}
      {/* =====================================================================
          INSTAGRAM / FACEBOOK STYLE INTERACTIVE STORIES CAROUSEL ("حالات الآباء")
          ===================================================================== */}
      <div
        id="community-stories-carousel"
        data-testid="community-stories-carousel"
        className="rounded-3xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 sm:p-5 space-y-3 soft-card-surface shadow-2xs"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-base">📸</span>
            <div>
              <h3 className="text-xs sm:text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
                {isEn ? 'Parents Daily Stories & Moments' : 'لحظات ويوميات الأسرة'}
              </h3>
              <p className="text-[11px] font-semibold text-[var(--color-muted)] dark:text-[#94A3B8]">
                {isEn
                  ? 'Tap a ring, or save a moment — nothing is published automatically'
                  : 'دوسوا على أي دائرة أو احفظوا لحظتكم — مفيش نشر تلقائي'}
              </p>
            </div>
          </div>
        </div>

        {/* Horizontal Avatar Stories Carousel with Active Gradient Rings */}
        <div className="flex items-start gap-3.5 overflow-x-auto no-scrollbar pt-1 pb-1">
          {/* 1. "+ شارك لحظة / Share a Moment" Circular Trigger */}
          <button
            type="button"
            data-testid="stories-carousel-add-trigger"
            onClick={() => setAddStoryModalOpen(true)}
            className="flex flex-col items-center gap-1.5 shrink-0 w-[76px] group cursor-pointer"
          >
            <div className="relative w-16 h-16 rounded-full p-[3px] bg-gradient-to-tr from-[#0d9488] via-teal-400 to-[#FF8C61] motion-safe:group-hover:scale-105 transition-transform motion-reduce:transition-none">
              <div className="w-full h-full rounded-full bg-[var(--color-surface)] dark:bg-[#142430] flex items-center justify-center text-2xl">
                ➕
              </div>
              <span className="absolute -bottom-0.5 -end-0.5 w-6 h-6 rounded-full bg-[#FF8C61] text-white text-xs font-black border-2 border-white dark:border-[#101D26] flex items-center justify-center shadow-xs">
                +
              </span>
            </div>
            <span className="text-[11px] font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] truncate w-full text-center">
              {isEn ? 'Share a Moment' : 'شاركوا لحظة'}
            </span>
          </button>

          {/* 2. Active Parent & Expert Story Circles */}
          {familyStoryReels.slice(0, visibleStoryCount).map((story) => {
            const isViewed = Boolean(viewedStoryIds[story.id]);
            return (
              <button
                key={`circle-${story.id}`}
                type="button"
                data-testid={`story-circle-${story.id}`}
                onClick={() => {
                  setViewedStoryIds((prev) => ({ ...prev, [story.id]: true }));
                  setStoryModalId(story.id);
                }}
                className="flex flex-col items-center gap-1.5 shrink-0 w-[80px] group cursor-pointer"
              >
                <div
                  className={`relative w-16 h-16 rounded-full p-[3px] transition-transform motion-reduce:transition-none motion-safe:group-hover:scale-105 ${
                    isViewed
                      ? 'bg-slate-300 dark:bg-slate-700'
                      : 'bg-gradient-to-tr from-[#FF8C61] via-amber-400 to-[#0d9488] shadow-sm'
                  }`}
                >
                  {story.imageUrl ? (
                    <img
                      src={story.imageUrl}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      className="w-full h-full rounded-full object-cover border-2 border-white dark:border-[#101D26]"
                    />
                  ) : (
                    <span aria-hidden="true" className="flex h-full w-full items-center justify-center rounded-full border-2 border-white bg-teal-50 text-2xl dark:border-[#101D26] dark:bg-[#142430]">{story.emoji}</span>
                  )}
                  <span className="absolute -bottom-0.5 -end-0.5 w-5 h-5 rounded-full bg-white dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] text-[11px] flex items-center justify-center shadow-2xs">
                    {story.emoji}
                  </span>
                </div>
                <span className="text-xs font-bold text-[var(--color-text)] dark:text-[#F8FAFC] leading-snug break-words w-full text-center">
                  {(isEn ? story.authorEn : story.authorAr).split(' ')[0]}{' '}
                  {(isEn ? story.authorEn : story.authorAr).split(' ')[1] || ''}
                </span>
              </button>
            );
          })}
          {familyStoryReels.length > visibleStoryCount && (
            <button type="button" onClick={(event) => { focusAfterShowMore(event, familyStoryReels.length - visibleStoryCount, 12); setVisibleStoryCount((count) => count + 12); }} className="flex min-h-11 shrink-0 items-center self-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-extrabold text-[var(--color-text)] dark:border-[#1E3646] dark:bg-[#142430] cursor-pointer">
              {isEn ? `More moments (${familyStoryReels.length - visibleStoryCount})` : `لحظات أكتر (${familyStoryReels.length - visibleStoryCount})`}
            </button>
          )}
        </div>
      </div>

      {/* احتفال هادي بإنجاز صغير */}
      <div data-testid="family-quiet-achievement" className="rounded-3xl border border-amber-300/50 dark:border-[#1E3646] bg-gradient-to-br from-amber-50/80 to-white dark:from-[#29251D] dark:to-[#101D26] p-4 sm:p-5 space-y-3">
        <div className="flex items-start gap-2.5">
          <span aria-hidden="true" className="text-xl">🏅</span>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
              {isEn ? 'A quiet celebration for a small win' : 'احتفال هادي بإنجاز صغير'}
            </h3>
            <p className="mt-0.5 text-[12px] font-semibold leading-relaxed text-[var(--color-muted)] dark:text-[#94A3B8]">
              {isEn
                ? 'Pick a small moment from your own family day and celebrate it gently — no comparison with anyone.'
                : 'اختاروا لحظة صغيرة من يوم أسرتكم واحتفلوا بيها بهدوء، من غير مقارنة بحد.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {ACHIEVEMENT_KINDS.map((kind) => (
            <button key={kind.id} type="button" aria-pressed={achievementKind === kind.id}
              onClick={() => { setAchievementKind(kind.id); setAchievementCelebrated(false); }}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] ${achievementKind === kind.id ? 'bg-[#0d9488] text-white border-[#0d9488]' : 'bg-white/80 dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'}`}>
              {isEn ? kind.en : kind.ar}
            </button>
          ))}
        </div>
        {achievementKind && !achievementCelebrated && (
          <button type="button" onClick={() => setAchievementCelebrated(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FF8C61] hover:bg-[#e86a3d] text-slate-950 text-xs font-black cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e]">
            {isEn ? '✨ Celebrate quietly' : '✨ احتفلوا بهدوء'}
          </button>
        )}
        {achievementCelebrated && (
          <NekbaarAgentMoment
            kind="success"
            profile={parentProfile}
            language={isEn ? 'en' : 'ar'}
            message={(() => {
              const kind = ACHIEVEMENT_KINDS.find((k) => k.id === achievementKind) || ACHIEVEMENT_KINDS[0];
              return isEn ? kind.msgEn : kind.msgAr;
            })()}
            actionLabel={isEn ? 'Save this moment' : 'احفظوا اللحظة'}
            onAction={() => {
              setNewStoryEmoji('🏅');
              // مسودة لحظة مكتوبة ما تتمسحش عشان الاحتفال.
              setNewStoryText((prev) => prev.trim() ? prev : (isEn ? 'Today we celebrated a small family win: ' : 'النهارده احتفلنا بإنجاز صغير في أسرتنا: '));
              setAddStoryModalOpen(true);
            }}
          />
        )}
      </div>

      {/* Share a Moment Composer Modal Popup */}
      {addStoryModalOpen && (
        <div
          ref={addStoryDialogRef}
          tabIndex={-1}
          id="community-add-story-modal"
          data-testid="community-add-story-modal"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Share a family moment' : 'شاركوا لحظة من يومكم'}
          className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setAddStoryModalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateParentStory}
            className="w-full max-w-md max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain rounded-3xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="min-w-0 flex-1 text-sm sm:text-base font-black leading-snug break-words text-[var(--color-text)] dark:text-[#F8FAFC]">
                📸 {isEn ? 'Share a Family Moment' : 'شاركوا لحظة من يومكم'}
              </h3>
              <button
                type="button"
                onClick={() => setAddStoryModalOpen(false)}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[var(--color-control-muted)] dark:bg-[#142430] text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC] cursor-pointer shrink-0"
              >
                ×
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-extrabold text-[var(--color-muted)] dark:text-[#94A3B8]">
                {isEn ? 'Pick a mood icon' : 'اختاروا رمز اللحظة'}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {['🌟', '🧸', '🍱', '🏅', '❤️', '🌙'].map((em) => (
                  <button
                    key={em}
                    type="button"
                    aria-pressed={newStoryEmoji === em}
                    aria-label={isEn ? `Moment icon ${em}` : `رمز اللحظة ${em}`}
                    onClick={() => setNewStoryEmoji(em)}
                    className={`w-11 h-11 min-w-11 min-h-11 rounded-xl text-lg flex items-center justify-center border transition-all cursor-pointer ${
                      newStoryEmoji === em
                        ? 'border-[#0d9488] bg-teal-500/15 scale-105'
                        : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430]'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-extrabold text-[var(--color-muted)] dark:text-[#94A3B8]">
                {isEn ? 'Your family moment' : 'اكتبوا لحظة حلوة من يومكم'}
              </label>
              <textarea
                data-dialog-initial-focus="true"
                rows={3}
                maxLength={220}
                aria-label={isEn ? 'Your family moment' : 'اكتبوا لحظة حلوة من يومكم'}
                value={newStoryText}
                onChange={(e) => setNewStoryText(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g., Today we drew together and played with a ball before dinner.'
                    : 'مثال: النهارده رسمنا سوا، ولعبنا بالكرة شوية قبل العشا.'
                }
                className="w-full rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] p-3 text-xs sm:text-sm font-bold text-[var(--color-text)] dark:text-[#F8FAFC] focus:outline-none focus:border-[#0d9488]"
              />
            </div>

            <p role="status" className="rounded-2xl border border-[#0d9488]/30 bg-[#eaf5f3] dark:border-[#0d9488]/35 dark:bg-[#10222b] px-3 py-2.5 text-[11px] font-extrabold leading-5 text-[#134e4a] dark:text-[#99f6e4]">
              {onPersistState
                ? (isEn
                  ? '🔒 Parent-approved only: this is saved to your family space when you tap save — it is not published publicly or sent anywhere automatically. Please skip full names, school names, and addresses.'
                  : '🔒 بموافقة ولي الأمر بس: اللحظة هتتحفظ في مساحة أسرتكم لما تدوسوا حفظ — مش هتتنشر بره ولا تتبعت لحد تلقائيًا. بلاش أسماء كاملة أو اسم مدرسة أو عنوان.')
                : (isEn
                  ? '🔒 Parent-approved only: this shows on this screen only when you tap show — it is not published or sent anywhere. Please skip full names, school names, and addresses.'
                  : '🔒 بموافقة ولي الأمر بس: اللحظة هتظهر على الشاشة دي بس لما تدوسوا — مش هتتنشر ولا تتبعت لحد. بلاش أسماء كاملة أو اسم مدرسة أو عنوان.')}
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAddStoryModalOpen(false)}
                className="min-h-11 px-4 py-2 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] text-xs font-extrabold text-[var(--color-muted)] cursor-pointer"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
              <button
                type="submit"
                className="min-h-11 px-5 py-2 rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-extrabold shadow-sm cursor-pointer"
              >
                {onPersistState ? (isEn ? 'Save moment ✨' : 'احفظوا اللحظة ✨') : (isEn ? 'Show it here ✨' : 'ظهّروها هنا ✨')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full-Screen Interactive Story Viewer Modal (Strictly Instagram Stories 9:16 Mobile Sizing & Viewport Bounded) */}
      {activeModalStory && (
        <div
          ref={storyViewerDialogRef}
          tabIndex={-1}
          id="community-story-viewer-modal"
          data-testid="community-story-viewer-modal"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? activeModalStory.titleEn : activeModalStory.titleAr}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 backdrop-blur-md p-0 sm:p-3 motion-safe:animate-fade-in"
          onClick={() => setStoryModalId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex h-[100dvh] w-full max-w-[430px] items-center justify-center overflow-hidden sm:h-auto"
          >
            <div className="community-story-frame relative max-w-full rounded-none border-0 bg-[#0B131A] text-white shadow-2xl overflow-hidden flex flex-col sm:rounded-[28px] sm:border">
              {activeModalStory.imageUrl && (
                <img
                  src={activeModalStory.imageUrl}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
                />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-black/85 via-black/40 to-black/90 pointer-events-none"
              />

              {/* Story Top Progress Segments & Author Header */}
              <div className="relative z-10 px-3.5 pt-[max(14px,env(safe-area-inset-top))] pb-3.5 sm:p-4 space-y-2.5 shrink-0">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {familyStoryReels.length > 12 ? (
                    <span dir="ltr" className="text-[11px] font-extrabold tabular-nums text-white/80">{modalStoryIndex + 1} / {familyStoryReels.length}</span>
                  ) : familyStoryReels.map((s, idx) => (
                    <div
                      key={s.id}
                      className="flex-1 h-1.5 rounded-full bg-white/25 overflow-hidden"
                    >
                      <div
                        className={`h-full rounded-full transition-all ${
                          idx <= modalStoryIndex ? 'w-full bg-[#2DD4BF]' : 'w-0'
                        }`}
                      />
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#FF8C61] to-[#0d9488] flex items-center justify-center text-lg shrink-0">
                      {activeModalStory.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-black leading-snug break-words">
                        {isEn ? activeModalStory.authorEn : activeModalStory.authorAr}
                      </div>
                      <div className="text-[11px] font-bold text-amber-300 leading-snug break-words">
                        {isEn ? activeModalStory.roleEn : activeModalStory.roleAr}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStoryModalId(null)}
                    aria-label={isEn ? 'Close story' : 'إغلاق الستوري'}
                    className="min-h-[44px] min-w-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white text-base font-black flex items-center justify-center cursor-pointer shrink-0"
                  >
                    ×
                  </button>
                </div>
              </div>

              {/* Left / Right Instagram Story Tap Navigation Arrows */}
              <button
                type="button"
                aria-label={isEn ? 'Previous story' : 'الستوري السابقة'}
                onClick={() => {
                  const prevIdx =
                    (modalStoryIndex - 1 + familyStoryReels.length) % familyStoryReels.length;
                  const prevStory = familyStoryReels[prevIdx];
                  setViewedStoryIds((prev) => ({ ...prev, [prevStory.id]: true }));
                  setStoryModalId(prevStory.id);
                }}
                className="absolute start-2 top-1/2 -translate-y-1/2 z-20 w-11 h-11 min-w-11 min-h-11 rounded-full bg-black/45 hover:bg-black/70 border border-white/20 text-white flex items-center justify-center text-sm font-black cursor-pointer"
              >
                {isEn ? '‹' : '›'}
              </button>
              <button
                type="button"
                aria-label={isEn ? 'Next story' : 'الستوري التالية'}
                onClick={() => {
                  const nextIdx = (modalStoryIndex + 1) % familyStoryReels.length;
                  const nextStory = familyStoryReels[nextIdx];
                  setViewedStoryIds((prev) => ({ ...prev, [nextStory.id]: true }));
                  setStoryModalId(nextStory.id);
                }}
                className="absolute end-2 top-1/2 -translate-y-1/2 z-20 w-11 h-11 min-w-11 min-h-11 rounded-full bg-black/45 hover:bg-black/70 border border-white/20 text-white flex items-center justify-center text-sm font-black cursor-pointer"
              >
                {isEn ? '›' : '‹'}
              </button>

              {/* Story Center Content */}
              <div aria-live="polite" className="relative z-10 flex-1 min-h-0 px-14 py-3 text-center sm:px-5 space-y-2.5 overflow-y-auto overscroll-contain flex flex-col items-center justify-center">
                <span className="inline-block text-4xl">{activeModalStory.emoji}</span>
                <h4 className="text-base sm:text-xl font-black leading-snug break-words">
                  {isEn ? activeModalStory.titleEn : activeModalStory.titleAr}
                </h4>
                <p className="text-xs sm:text-sm font-semibold text-slate-100 leading-relaxed break-words">
                  {isEn ? activeModalStory.summaryEn : activeModalStory.summaryAr}
                </p>
              </div>

              {/* Story Footer Controls & Quick Reactions */}
              <div className="relative z-10 px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:p-3.5 border-t border-white/15 bg-black/60 backdrop-blur-xs flex flex-wrap items-center justify-center gap-2 shrink-0">
                {['❤️', '👏', '🌟', '🤲'].map((reactEmoji) => (
                  <button
                    key={reactEmoji}
                    type="button"
                    aria-pressed={reactedStoryIds.includes(`${activeModalStory.id}:${reactEmoji}`)}
                    aria-label={isEn ? `React with ${reactEmoji} (here only)` : `تفاعلوا بـ ${reactEmoji} (هنا بس)`}
                    onClick={() => {
                      const key = `${activeModalStory.id}:${reactEmoji}`;
                      setReactedStoryIds((prev) =>
                        prev.includes(key) ? prev.filter((id) => id !== key) : [...prev, key]
                      );
                    }}
                    className="min-h-[44px] min-w-[44px] rounded-full bg-white/15 hover:bg-white/25 text-base flex items-center justify-center transition-transform motion-safe:active:scale-125 cursor-pointer"
                  >
                    <span aria-hidden="true">{reactEmoji}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <SectionToolsDrawer
        language={language}
        sectionId="community"
        titleAr="أدوات المجتمع"
        titleEn="Community tools"
        badgeCount={filteredPosts.length}
        searchValue={searchQuery}
        onSearchChange={(value) => setSearchQuery(value.slice(0, 120))}
        searchPlaceholderAr="🔍 دوّروا في المشاركات..."
        searchPlaceholderEn="🔍 Search parent discussions..."
        quickActions={[
          {
            id: 'new-post',
            icon: '✍️',
            labelAr: '+ مشاركة جديدة',
            labelEn: '+ New Post',
            active: composerOpen,
            onClick: () => setComposerOpen((prev) => !prev),
          },
          {
            id: 'topic-all',
            labelAr: 'الكل',
            labelEn: 'All',
            badge: posts.length,
            active: topicFilter === 'all',
            onClick: () => setTopicFilter('all'),
          },
          {
            id: 'topic-nursery',
            icon: '🏫',
            labelAr: 'الحضانات',
            labelEn: 'Nurseries',
            active: topicFilter === 'nursery',
            onClick: () => setTopicFilter(topicFilter === 'nursery' ? 'all' : 'nursery'),
          },
          {
            id: 'topic-behavior',
            icon: '💛',
            labelAr: 'السلوك',
            labelEn: 'Behavior',
            active: topicFilter === 'behavior',
            onClick: () => setTopicFilter(topicFilter === 'behavior' ? 'all' : 'behavior'),
          },
          {
            id: 'topic-nutrition',
            icon: '🍎',
            labelAr: 'التغذية',
            labelEn: 'Nutrition',
            active: topicFilter === 'nutrition',
            onClick: () => setTopicFilter(topicFilter === 'nutrition' ? 'all' : 'nutrition'),
          },
          {
            id: 'topic-sleep',
            icon: '🌙',
            labelAr: 'النوم',
            labelEn: 'Sleep',
            active: topicFilter === 'sleep',
            onClick: () => setTopicFilter(topicFilter === 'sleep' ? 'all' : 'sleep'),
          },
          {
            id: 'topic-experiences',
            icon: '✨',
            labelAr: 'التجارب',
            labelEn: 'Experiences',
            active: topicFilter === 'experiences',
            onClick: () => setTopicFilter(topicFilter === 'experiences' ? 'all' : 'experiences'),
          },
        ]}
      />

      {/* Post Composer Collapsible Card (toggled from SectionToolsDrawer '+ New Post' action) */}
      {composerOpen && (
        <CollapsibleSectionCard
          id="community-post-composer-accordion"
          title={isEn ? 'Share an experience or ask a question' : 'شاركوا تجربة أو سؤال'}
          subtitle={
            isEn
              ? 'Write your experience or question'
              : 'اكتبوا تجربتكم أو سؤالكم بهدوء'
          }
          iconId="star"
          cardTone="amber"
          badgeLabel={isEn ? 'New post' : 'مشاركة جديدة'}
          badgeTone="amber"
          isOpen={composerOpen}
          onToggle={(next) => setComposerOpen(next)}
        >
          <form onSubmit={handlePublishPost} className="space-y-4 pt-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="community-post-topic" className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                  {isEn ? 'Topic Category' : 'قسم النقاش'}
                </label>
                <select
                  id="community-post-topic"
                  value={newPostTopic}
                  onChange={(e) => setNewPostTopic(e.target.value as CommunityPost['topicId'])}
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-xs font-bold text-[var(--color-text)]"
                >
                  <option value="experiences">{isEn ? 'Parent experiences' : 'تجارب الأهل'}</option>
                  <option value="sleep">{isEn ? 'Sleep & Routine' : 'نوم الرضع والروتين'}</option>
                  <option value="nutrition">{isEn ? 'Child Nutrition' : 'التغذية واللانش بوكس'}</option>
                  <option value="nursery">{isEn ? 'Nurseries & Schools' : 'الحضانات والمدارس'}</option>
                  <option value="behavior">{isEn ? 'Behavior & Emotions' : 'السلوك والمشاعر'}</option>
                </select>
              </div>
              <div>
                <label htmlFor="community-post-age" className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                  {isEn ? 'Child Age Stage' : 'المرحلة العمرية للطفل'}
                </label>
                <select
                  id="community-post-age"
                  value={newPostAge}
                  onChange={(e) => setNewPostAge(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-xs font-bold text-[var(--color-text)]"
                >
                  <option value="0–2 سنوات">{isEn ? '0–2 Years' : 'من أول يوم لـ سنتين (0–2)'}</option>
                  <option value="2–5 سنوات">{isEn ? '2–5 Years' : 'من 2 إلى 5 سنوات'}</option>
                  <option value="5–8 سنوات">{isEn ? '5–8 Years' : 'من 5 إلى 8 سنوات'}</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="community-post-title" className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                {isEn ? 'Post Title / Question' : 'عنوان السؤال أو التجربة'}
              </label>
              <input
                id="community-post-title"
                maxLength={140}
                type="text"
                value={newPostTitle}
                onChange={(e) => setNewPostTitle(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g., How did you transition your toddler to a big bed?'
                    : 'مثال: إزاي شجعتم أطفالكم على ترتيب ألعابهم بعد اللعب؟'
                }
                className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3.5 py-2 text-sm text-[var(--color-text)]"
              />
            </div>

            <div>
              <label htmlFor="community-post-body" className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                {isEn ? 'Details' : 'تفاصيل المشاركة'}
              </label>
              <textarea
                id="community-post-body"
                maxLength={800}
                value={newPostBody}
                onChange={(e) => setNewPostBody(e.target.value)}
                placeholder={
                  isEn
                    ? (onPersistState ? 'Write the details here — your post is saved to your family space...' : 'Write the details here — shown on this screen only...')
                    : (onPersistState ? 'اكتبوا التفاصيل هنا، والمشاركة هتتحفظ في مساحة أسرتكم...' : 'اكتبوا التفاصيل هنا، وهتظهر على الشاشة دي بس...')
                }
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] p-3.5 text-sm text-[var(--color-text)] min-h-[84px]"
              />
            </div>

            <p role="status" className="rounded-2xl border border-[#0d9488]/30 bg-[#eaf5f3] dark:border-[#0d9488]/35 dark:bg-[#10222b] px-3 py-2.5 text-[11px] font-extrabold leading-5 text-[#134e4a] dark:text-[#99f6e4]">
              {onPersistState
                ? (isEn
                  ? '🔒 Parent-approved only: your post is saved to your family space when you tap save — nothing is published publicly or sent automatically. Please skip full names, school names, and addresses.'
                  : '🔒 بموافقة ولي الأمر بس: المشاركة هتتحفظ في مساحة أسرتكم لما تدوسوا حفظ — مفيش نشر عام ولا إرسال تلقائي. بلاش أسماء كاملة أو اسم مدرسة أو عنوان.')
                : (isEn
                  ? '🔒 Parent-approved only: your post shows on this screen only when you tap show — nothing is published or sent anywhere. Please skip full names, school names, and addresses.'
                  : '🔒 بموافقة ولي الأمر بس: المشاركة هتظهر على الشاشة دي بس لما تدوسوا — مفيش نشر ولا إرسال لحد. بلاش أسماء كاملة أو اسم مدرسة أو عنوان.')}
            </p>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold border border-[var(--color-border)] bg-[var(--color-control-bg)] text-[var(--color-muted)]"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
              <PrimaryCtaButton type="submit" variant="orange" size="sm">
                {onPersistState ? (isEn ? 'Save post' : 'حفظ المشاركة') : (isEn ? 'Show post here' : 'ظهّروا المشاركة هنا')}
              </PrimaryCtaButton>
            </div>
          </form>
        </CollapsibleSectionCard>
      )}

      {/* Community Feed Cards with Soft Pastel Tints */}
      {filteredPosts.length === 0 ? (
        // جرعة شخصية واحدة: لو لحظة الاحتفال ظاهرة فوق، الفراغ هنا
        // يبقى نص هادي بزر، مش لحظة شخصية تانية في نفس الشاشة.
        achievementCelebrated ? (
          <div className="rounded-3xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 text-center space-y-2">
            <p className="text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
              {isEn ? 'No matching posts' : 'مفيش مشاركات مطابقة'}
            </p>
            <button
              type="button"
              onClick={() => { setSearchQuery(''); setTopicFilter('all'); }}
              className="min-h-11 px-4 py-2 rounded-xl bg-[#0d9488] text-white text-xs font-extrabold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e]"
            >
              {isEn ? 'Show all posts' : 'شوفوا كل المشاركات'}
            </button>
          </div>
        ) : (
        <NekbaarAgentMoment
          kind="empty"
          profile={parentProfile}
          language={isEn ? 'en' : 'ar'}
          message={isEn ? 'No matching posts' : 'مفيش مشاركات مطابقة'}
          detail={
            isEn
              ? 'Try clearing the search to see all the examples again.'
              : 'جرّبوا تمسحوا البحث عشان تشوفوا كل الأمثلة تاني.'
          }
          actionLabel={isEn ? 'Show all posts' : 'شوفوا كل المشاركات'}
          onAction={() => {
            setSearchQuery('');
            setTopicFilter('all');
          }}
        />
        )
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filteredPosts.slice(0, visiblePostCount).map((post) => {
          const isLiked = likedIds.includes(post.id);
          const isHelpful = helpfulIds.includes(post.id);
          const isExpanded = expandedPostId === post.id;
          const postToneKey = TOPIC_TONE_MAP[post.topicId] || 'amber';
          const postCategoryKey =
            post.topicId === 'nursery'
              ? 'nursery'
              : post.topicId === 'nutrition'
              ? 'nutrition'
              : 'consultation';
          // Seed posts (ids 501-506) are preview examples, including any
          // older persisted copy: never present them as real named parents
          // in a real city at a real time.
          const isSamplePost = post.id >= 501 && post.id <= 506;
          const displayAuthor = isSamplePost
            ? isEn
              ? 'A parent (preview example)'
              : 'ولي أمر (مثال للمعاينة)'
            : isEn
              ? post.authorEn
              : post.authorAr;

          return (
            <MasterPatternCard
              key={post.id}
              tone={postToneKey}
              categoryKey={postCategoryKey}
              itemIdOrIndex={post.id}
              onThumbnailClick={() => setExpandedPostId(isExpanded ? null : post.id)}
              topLeftBadge={isEn ? post.topicLabelEn : post.topicLabelAr}
              titlePrefixSlot={
                <div className="w-6 h-6 rounded-lg bg-white/95 dark:bg-[#142430] border border-orange-200 dark:border-[#1E3646] text-orange-900 dark:text-[#FDBA74] text-[11px] font-extrabold flex items-center justify-center shrink-0 shadow-2xs">
                  {displayAuthor.slice(0, 1)}
                </div>
              }
              title={isEn ? post.titleEn : post.titleAr}
              metaLeft={
                isSamplePost ? (
                  <span>
                    💛 {isEn ? 'Preview example' : 'مثال للمعاينة'} · 👶{' '}
                    {isEn ? post.childAgeLabelEn : post.childAgeLabelAr}
                  </span>
                ) : (
                  <span>
                    📍 {isEn ? post.authorCityEn : post.authorCityAr} · 👶{' '}
                    {isEn ? post.childAgeLabelEn : post.childAgeLabelAr} ·{' '}
                    {isEn ? post.timeAgoEn : post.timeAgoAr}
                  </span>
                )
              }
              metaRightAction={
                <span className="text-[11px] font-extrabold text-[var(--color-text)] dark:text-[#A5F3FC]">
                  {displayAuthor}
                </span>
              }
              bodyContent={
                <p className="text-xs sm:text-sm text-[var(--color-muted)] dark:text-[#94A3B8] font-semibold leading-relaxed break-words">
                  {isEn ? post.bodyEn : post.bodyAr}
                </p>
              }
              footerLeft={
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={isLiked}
                    aria-label={isEn ? `Like (here only), ${post.likes + (isLiked ? 1 : 0)}` : `عجبني (هنا بس)، ${post.likes + (isLiked ? 1 : 0)}`}
                    onClick={() =>
                      setLikedIds((prev) =>
                        isLiked ? prev.filter((id) => id !== post.id) : [...prev, post.id]
                      )
                    }
                    className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all duration-300 ease-in-out motion-safe:active:scale-95 cursor-pointer ${
                      isLiked
                        ? 'bg-[#FF8C61] text-white border-[#FF8C61]'
                        : 'bg-[var(--color-control-bg)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'
                    }`}
                  >
                    ❤️ {isEn ? 'Like' : 'عجبني'} ·{' '}
                    <span dir="ltr" className="tabular-nums">
                      {post.likes + (isLiked ? 1 : 0)}
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={isHelpful}
                    aria-label={isEn ? `Helpful (here only), ${post.helpfulCount + (isHelpful ? 1 : 0)}` : `مفيد جدًا (هنا بس)، ${post.helpfulCount + (isHelpful ? 1 : 0)}`}
                    onClick={() =>
                      setHelpfulIds((prev) =>
                        isHelpful ? prev.filter((id) => id !== post.id) : [...prev, post.id]
                      )
                    }
                    className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all duration-300 ease-in-out motion-safe:active:scale-95 cursor-pointer ${
                      isHelpful
                        ? 'bg-[#0d9488] text-white border-[#0d9488]'
                        : 'bg-[var(--color-control-bg)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'
                    }`}
                  >
                    💡 {isEn ? 'Helpful' : 'مفيد جدًا'} ·{' '}
                    <span dir="ltr" className="tabular-nums">
                      {post.helpfulCount + (isHelpful ? 1 : 0)}
                    </span>
                  </button>
                </div>
              }
              footerRight={
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[var(--color-control-bg)] dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] text-[var(--color-text)] dark:text-[#F8FAFC] transition-all duration-300 ease-in-out motion-safe:active:scale-95 cursor-pointer"
                >
                  💬 {isEn ? `Comments (${post.comments.length})` : `التعليقات والردود (${post.comments.length})`}
                </button>
              }
            >
              {/* Comments Thread */}
              {isExpanded && (
                <div className="pt-2.5 space-y-2 border-t border-black/5 dark:border-[#1E3646]">
                  {post.comments.slice(-50).map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl p-3 text-xs space-y-1.5 bg-[var(--color-control-bg)] dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
                            {isSamplePost
                              ? isEn
                                ? 'Community contributor'
                                : 'مساهم من المجتمع'
                              : isEn
                                ? c.authorEn
                                : c.authorAr}
                          </span>
                          <span className="font-bold text-emerald-800 dark:text-[#2DD4BF]">
                            ·{' '}
                            {isSamplePost
                              ? isEn
                                ? 'Preview example'
                                : 'مثال للمعاينة'
                              : isEn
                                ? c.roleBadgeEn
                                : c.roleBadgeAr}
                          </span>
                        </div>
                        {!isSamplePost && (
                          <span dir="ltr" className="text-[11px] text-[var(--color-muted)] dark:text-[#94A3B8] tabular-nums">
                            {c.timeLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-[var(--color-text)] dark:text-[#F8FAFC] leading-relaxed font-semibold">
                        {isEn ? c.textEn : c.textAr}
                      </p>
                    </div>
                  ))}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      maxLength={400}
                      aria-label={isEn ? 'Write a kind reply' : 'اكتبوا رد لطيف'}
                      value={commentDrafts[post.id] || ''}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          handleAddComment(post.id);
                        }
                      }}
                      placeholder={
                        isEn
                          ? 'Write a kind reply...'
                          : 'اكتبوا رد لطيف...'
                      }
                      className="min-h-11 min-w-0 flex-1 basis-40 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] dark:text-[#F8FAFC]"
                    />
                    <PrimaryCtaButton
                      variant="orange"
                      size="sm"
                      onClick={() => handleAddComment(post.id)}
                    >
                      {onPersistState ? (isEn ? 'Save reply' : 'احفظوا الرد') : (isEn ? 'Show reply here' : 'ظهّروا الرد هنا')}
                    </PrimaryCtaButton>
                  </div>
                </div>
              )}
            </MasterPatternCard>
          );
        })}
      </div>
      )}
      {filteredPosts.length > visiblePostCount && (
        <button type="button" onClick={(event) => { focusAfterShowMore(event, filteredPosts.length - visiblePostCount, 20); setVisiblePostCount((count) => count + 20); }} className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-xs font-extrabold text-[var(--color-text)] dark:border-[#1E3646] dark:bg-[#142430] cursor-pointer">
          {isEn ? `Show more posts (${filteredPosts.length - visiblePostCount} left)` : `شوفوا مشاركات أكتر (${filteredPosts.length - visiblePostCount} باقي)`}
        </button>
      )}
    </section>
  );
};
