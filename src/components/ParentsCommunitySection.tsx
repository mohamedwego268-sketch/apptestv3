import React, { useState, useMemo } from 'react';
import { LanguageCode, sanitizeUserText } from '../domain/familySpaceCore';
import { SectionToolsDrawer } from './SectionToolsDrawer';
import {
  BannerSlideItem,
  CollapsibleSectionCard,
  FriendlyEmptyState,
  MasterPatternCard,
  PastelTone,
  PrimaryCtaButton,
  SwipeableBannerCarousel,
} from './DesignSystem';

interface CommunityComment {
  id: number;
  authorAr: string;
  authorEn: string;
  roleBadgeAr: string;
  roleBadgeEn: string;
  isVerifiedExpert?: boolean;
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
        isVerifiedExpert: false,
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
        isVerifiedExpert: false,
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
        isVerifiedExpert: false,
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
        isVerifiedExpert: false,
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

interface ParentsCommunitySectionProps {
  parentName: string;
  city: string;
  language: LanguageCode;
  onShowToast: (msg: string) => void;
  initialPersistedState?: Record<string, unknown>;
  onPersistState?: (value: Record<string, unknown>) => void;
}

export const ParentsCommunitySection: React.FC<ParentsCommunitySectionProps> = ({
  parentName,
  city,
  language,
  onShowToast,
  initialPersistedState,
  onPersistState,
}) => {
  const isEn = language === 'en';
  const [posts, setPosts] = useState<CommunityPost[]>(
    Array.isArray(initialPersistedState?.posts)
      ? initialPersistedState.posts as CommunityPost[]
      : INITIAL_COMMUNITY_POSTS
  );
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

  // Short-Form Family Story Reels Preview State
  const [activeStoryReelId, setActiveStoryReelId] = useState<string | null>(null);

  // Interactive Instagram/Facebook-Style Parent Stories State
  const [customParentStories, setCustomParentStories] = useState<
    Array<{
      id: string;
      authorAr: string;
      authorEn: string;
      roleAr: string;
      roleEn: string;
      isExpert: boolean;
      duration: string;
      emoji: string;
      titleAr: string;
      titleEn: string;
      summaryAr: string;
      summaryEn: string;
      imageUrl: string;
    }>
  >(Array.isArray(initialPersistedState?.stories) ? initialPersistedState.stories as Array<{
    id: string; authorAr: string; authorEn: string; roleAr: string; roleEn: string; isExpert: boolean;
    duration: string; emoji: string; titleAr: string; titleEn: string; summaryAr: string; summaryEn: string; imageUrl: string;
  }> : []);
  const [viewedStoryIds, setViewedStoryIds] = useState<Record<string, boolean>>({});
  const [storyModalId, setStoryModalId] = useState<string | null>(null);
  const [addStoryModalOpen, setAddStoryModalOpen] = useState<boolean>(false);
  const [newStoryText, setNewStoryText] = useState<string>('');
  const [newStoryEmoji, setNewStoryEmoji] = useState<string>('🌟');
  // احتفال هادي بإنجاز صغير من يوم الأسرة نفسها.
  const [achievementKind, setAchievementKind] = useState<string | null>(null);
  const [achievementCelebrated, setAchievementCelebrated] = useState<boolean>(false);

  const defaultStoryReels = [
    {
      id: 'reel-maryam-ahmed-family',
      authorAr: 'عيلة (مثال للمعاينة)',
      authorEn: 'A family (preview example)',
      roleAr: '💛 مثال ليوميات عيلة',
      roleEn: '💛 Sample family moment',
      isExpert: false,
      duration: '0:35',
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
      isExpert: false,
      duration: '0:45',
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
      isExpert: false,
      duration: '0:38',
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
      isExpert: false,
      duration: '0:52',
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
      isExpert: false,
      duration: '0:30',
      emoji: '🎒',
      titleAr: 'روتين صباحي هادي قبل الحضانة',
      titleEn: 'A calmer morning routine before nursery',
      summaryAr: 'تجهيز الشنط والهدوم من بالليل بيخلي الصبح أهدى وأسهل.',
      summaryEn: 'Prepping bags and clothes the night before makes mornings calmer and easier.',
      imageUrl: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=600&q=80',
    },
  ];

  const familyStoryReels = [...customParentStories, ...defaultStoryReels];
  const activeStoryReel = familyStoryReels.find((r) => r.id === activeStoryReelId) || null;
  const modalStoryIndex = familyStoryReels.findIndex((r) => r.id === storyModalId);
  const activeModalStory = modalStoryIndex >= 0 ? familyStoryReels[modalStoryIndex] : null;

  const handleCreateParentStory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = sanitizeUserText(newStoryText, 220);
    if (!cleanText) {
      onShowToast(
        isEn ? 'Please write a short family moment' : 'اكتبوا لحظة قصيرة من يومكم'
      );
      return;
    }
    const createdStory = {
      id: `story-user-${Date.now()}`,
      authorAr: sanitizeUserText(parentName, 60) || 'ولي أمر',
      authorEn: sanitizeUserText(parentName, 60) || 'Parent',
      roleAr: '✨ لحظة من يومنا',
      roleEn: '✨ A moment from our day',
      isExpert: false,
      duration: '0:15',
      emoji: newStoryEmoji,
      titleAr: cleanText,
      titleEn: cleanText,
      summaryAr: `لحظة من يوم أسرة في ${sanitizeUserText(city, 40)}.`,
      summaryEn: `Shared family moment from ${sanitizeUserText(city, 40)}.`,
      imageUrl:
        'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=600&q=80',
    };
    const nextStories = [createdStory, ...customParentStories];
    setCustomParentStories(nextStories);
    onPersistState?.({ ...(initialPersistedState || {}), posts, stories: nextStories });
    setNewStoryText('');
    setAddStoryModalOpen(false);
    setStoryModalId(createdStory.id);
    onShowToast(
      isEn ? '✨ Your moment was saved to your family space.' : '✨ اتحفظت لحظتكم في مساحة أسرتكم.'
    );
  };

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

    const topicLabels: Record<CommunityPost['topicId'], { ar: string; en: string }> = {
      sleep: { ar: 'نوم الرضع والروتين', en: 'Sleep & Routine' },
      nutrition: { ar: 'التغذية واللانش بوكس', en: 'Child Nutrition' },
      nursery: { ar: 'الحضانات والمدارس', en: 'Nurseries & Schools' },
      behavior: { ar: 'السلوك والمشاعر', en: 'Behavior & Emotions' },
      experiences: { ar: 'تجارب الأهل', en: 'Parent experiences' },
    };

    const created: CommunityPost = {
      id: Date.now(),
      authorAr: sanitizeUserText(parentName, 60),
      authorEn: sanitizeUserText(parentName, 60),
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

    const nextPosts = [created, ...posts];
    setPosts(nextPosts);
    onPersistState?.({ ...(initialPersistedState || {}), posts: nextPosts });
    setNewPostTitle('');
    setNewPostBody('');
    setComposerOpen(false);
    setExpandedPostId(created.id);
    onShowToast(isEn ? 'Your post was saved to your family space.' : 'اتحفظت مشاركتكم في مساحة أسرتكم.');
  };

  const handleAddComment = (postId: number) => {
    const text = sanitizeUserText(commentDrafts[postId] || '', 400);
    if (!text) return;
    const nextPosts = posts.map((p) =>
      p.id === postId
        ? {
            ...p,
            comments: [
              ...p.comments,
              {
                id: Date.now(),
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
    setPosts(nextPosts);
    onPersistState?.({ ...(initialPersistedState || {}), posts: nextPosts });
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    onShowToast(isEn ? 'Your comment was saved here.' : 'اتضاف تعليقكم هنا.');
  };

  const communityBanners: BannerSlideItem[] = [
    {
      id: 'comm-slide-share',
      badge: isEn ? '🤝 Parents Community' : '🤝 مجتمع الأهل',
      title: isEn
        ? 'See examples and share your own'
        : 'شوفوا أمثلة، وشاركوا تجربتكم',
      subtitle: isEn
        ? 'Your post is saved to your family space'
        : 'مشاركتكم بتتحفظ في مساحة أسرتكم',
      ctaLabel: isEn ? '+ Share or ask' : '+ شاركوا تجربة أو سؤال',
      onCtaClick: () => setComposerOpen(true),
      iconId: 'star',
      gradient: 'linear-gradient(125deg, #fff7ed, #ffedd5, #fde8ef)',
      ctaVariant: 'orange',
    },
    {
      id: 'comm-slide-nursery',
      badge: isEn ? '🏫 Nursery & School Tips' : '🏫 تجارب الحضانات والمدارس',
      title: isEn
        ? 'Easing first-week nursery nerves'
        : 'تهدئة قلق أول أسبوع حضانة',
      subtitle: isEn
        ? 'Preview examples about the first nursery week'
        : 'أمثلة للمعاينة عن أول أسبوع حضانة',
      ctaLabel: isEn ? 'See nursery examples' : 'شوفوا أمثلة الحضانات',
      onCtaClick: () => setTopicFilter('nursery'),
      iconId: 'children',
      gradient: 'linear-gradient(125deg, #eef2ff, #e0e7ff, #fae8ff)',
      ctaVariant: 'indigo',
    },
    {
      id: 'comm-slide-nutrition',
      badge: isEn ? '🍎 Nutrition & Sleep' : '🍎 التغذية والروتين اليومي',
      title: isEn
        ? 'Simple breakfasts & calm bedtime routines'
        : 'فطور بسيط وروتين نوم هادي',
      subtitle: isEn
        ? 'Simple ideas, no added sugar'
        : 'أفكار بسيطة من غير سكر مضاف',
      ctaLabel: isEn ? 'See food examples' : 'شوفوا أمثلة الأكل',
      onCtaClick: () => setTopicFilter('nutrition'),
      iconId: 'routine',
      gradient: 'linear-gradient(125deg, #ecfdf5, #d1fae5, #fef3c7)',
      ctaVariant: 'emerald',
    },
  ];

  return (
    <section className="space-y-3.5" aria-label={isEn ? 'Parents Community' : 'مجتمع الوالدين'}>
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
                  ? 'Tap a ring, or share your moment'
                  : 'دوسوا على أي دائرة أو شاركوا لحظتكم'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="community-open-add-story-btn"
            onClick={() => setAddStoryModalOpen(true)}
            className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#FF8C61] to-[#0d9488] text-white text-[11px] font-extrabold shadow-2xs hover:opacity-95 active:scale-95 transition-all cursor-pointer shrink-0"
          >
            + {isEn ? 'Share a Moment' : 'شاركوا لحظة'}
          </button>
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
            <div className="relative w-16 h-16 rounded-full p-[3px] bg-gradient-to-tr from-[#0d9488] via-teal-400 to-[#FF8C61] group-hover:scale-105 transition-transform">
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
          {familyStoryReels.map((story) => {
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
                  className={`relative w-16 h-16 rounded-full p-[3px] transition-transform group-hover:scale-105 ${
                    isViewed
                      ? 'bg-slate-300 dark:bg-slate-700'
                      : 'bg-gradient-to-tr from-[#FF8C61] via-amber-400 to-[#0d9488] shadow-sm'
                  }`}
                >
                  <img
                    src={story.imageUrl}
                    alt={isEn ? story.authorEn : story.authorAr}
                    loading="lazy"
                    className="w-full h-full rounded-full object-cover border-2 border-white dark:border-[#101D26]"
                  />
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
        </div>
      </div>

      {/* احتفال هادي بإنجاز صغير */}
      <div data-testid="family-quiet-achievement" className="rounded-3xl border border-amber-300/50 dark:border-[#1E3646] bg-gradient-to-br from-amber-50/80 to-white dark:from-[#29251D] dark:to-[#101D26] p-4 sm:p-5 space-y-3">
        <style>{`
          @keyframes nekbaar-achievement-float { 0%{transform:translateY(0)} 50%{transform:translateY(-5px)} 100%{transform:translateY(0)} }
          .nekbaar-achievement-celebrate span { display:inline-block; animation: nekbaar-achievement-float 1.8s ease-in-out infinite; }
          .nekbaar-achievement-celebrate span:nth-child(2){animation-delay:.2s}
          .nekbaar-achievement-celebrate span:nth-child(3){animation-delay:.4s}
          @media (prefers-reduced-motion: reduce) {
            .nekbaar-achievement-celebrate span { animation: none !important; }
          }
        `}</style>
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
          {([
            { id: 'first-time', ar: '🌱 أول مرة يجرب حاجة جديدة', en: '🌱 Tried something new', msgAr: 'المحاولة الأولى خطوة جميلة تستاهل التقدير.', msgEn: 'A first try is a lovely step worth noticing.' },
            { id: 'helped', ar: '🤲 ساعد أو شارك', en: '🤲 Helped or shared', msgAr: 'اللطف الصغير بيفرق، واحتفالكم بيه بيقوّيه.', msgEn: 'Small kindness matters, and noticing it helps it grow.' },
            { id: 'calm', ar: '🌙 روتين هادي', en: '🌙 A calm routine', msgAr: 'يوم هادي إنجاز حقيقي للأسرة كلها.', msgEn: 'A calm day is a real win for the whole family.' },
            { id: 'together', ar: '💛 وقت سوا', en: '💛 Time together', msgAr: 'الوقت اللي قضيتوه سوا هو الاحتفال نفسه.', msgEn: 'The time you spent together is the celebration itself.' },
          ]).map((kind) => (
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
          <div role="status" className="nekbaar-achievement-celebrate rounded-2xl bg-amber-100/80 dark:bg-amber-500/10 px-3.5 py-3 text-center space-y-1.5">
            <div aria-hidden="true" className="text-lg leading-none"><span>⭐</span><span>💛</span><span>🌟</span></div>
            <p className="text-xs font-black text-amber-900 dark:text-amber-200">
              {achievementKind === 'helped'
                ? (isEn ? 'Small kindness matters, and noticing it helps it grow.' : 'اللطف الصغير بيفرق، واحتفالكم بيه بيقوّيه.')
                : achievementKind === 'calm'
                ? (isEn ? 'A calm day is a real win for the whole family.' : 'يوم هادي إنجاز حقيقي للأسرة كلها.')
                : achievementKind === 'together'
                ? (isEn ? 'The time you spent together is the celebration itself.' : 'الوقت اللي قضيتوه سوا هو الاحتفال نفسه.')
                : (isEn ? 'A first try is a lovely step worth noticing.' : 'المحاولة الأولى خطوة جميلة تستاهل التقدير.')}
            </p>
            <button type="button"
              onClick={() => {
                setNewStoryEmoji('🏅');
                setNewStoryText(isEn ? 'Today we celebrated a small family win: ' : 'النهارده احتفلنا بإنجاز صغير في أسرتنا: ');
                setAddStoryModalOpen(true);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-extrabold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e]">
              {isEn ? 'Save this moment in your family space' : 'احفظوا اللحظة دي في مساحة أسرتكم'}
            </button>
          </div>
        )}
      </div>

      {/* Share a Moment Composer Modal Popup */}
      {addStoryModalOpen && (
        <div
          id="community-add-story-modal"
          data-testid="community-add-story-modal"
          role="dialog"
          aria-modal="true"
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
                rows={3}
                maxLength={220}
                value={newStoryText}
                onChange={(e) => setNewStoryText(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g., Today Hamza smiled during tummy time, Laila painted a rainbow, and Youssef built a robot!'
                    : 'مثال: النهارده رسمنا سوا، ولعبنا بالكرة شوية قبل العشا.'
                }
                className="w-full rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] p-3 text-xs sm:text-sm font-bold text-[var(--color-text)] dark:text-[#F8FAFC] focus:outline-none focus:border-[#0d9488]"
              />
            </div>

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
                {isEn ? 'Save moment ✨' : 'احفظوا اللحظة ✨'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full-Screen Interactive Story Viewer Modal (Strictly Instagram Stories 9:16 Mobile Sizing & Viewport Bounded) */}
      {activeModalStory && (
        <div
          id="community-story-viewer-modal"
          data-testid="community-story-viewer-modal"
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 backdrop-blur-md p-0 sm:p-3 animate-fade-in"
          onClick={() => setStoryModalId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex h-[100dvh] w-full max-w-[430px] items-center justify-center overflow-hidden sm:h-auto"
          >
            <div className="community-story-frame relative max-w-full rounded-none border-0 bg-[#0B131A] text-white shadow-2xl overflow-hidden flex flex-col sm:rounded-[28px] sm:border">
              <img
                src={activeModalStory.imageUrl}
                alt={isEn ? activeModalStory.titleEn : activeModalStory.titleAr}
                className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-black/85 via-black/40 to-black/90 pointer-events-none"
              />

              {/* Story Top Progress Segments & Author Header */}
              <div className="relative z-10 px-3.5 pt-[max(14px,env(safe-area-inset-top))] pb-3.5 sm:p-4 space-y-2.5 shrink-0">
                <div className="flex items-center gap-1.5">
                  {familyStoryReels.map((s, idx) => (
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
                  setStoryModalId(familyStoryReels[prevIdx].id);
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
                  setStoryModalId(familyStoryReels[nextIdx].id);
                }}
                className="absolute end-2 top-1/2 -translate-y-1/2 z-20 w-11 h-11 min-w-11 min-h-11 rounded-full bg-black/45 hover:bg-black/70 border border-white/20 text-white flex items-center justify-center text-sm font-black cursor-pointer"
              >
                {isEn ? '›' : '‹'}
              </button>

              {/* Story Center Content */}
              <div className="relative z-10 flex-1 min-h-0 px-5 py-3 text-center space-y-2.5 overflow-y-auto overscroll-contain flex flex-col items-center justify-center">
                <span className="inline-block text-4xl">{activeModalStory.emoji}</span>
                <h4 className="text-base sm:text-xl font-black leading-snug break-words">
                  {isEn ? activeModalStory.titleEn : activeModalStory.titleAr}
                </h4>
                <p className="text-xs sm:text-sm font-semibold text-slate-100 leading-relaxed break-words">
                  {isEn ? activeModalStory.summaryEn : activeModalStory.summaryAr}
                </p>
              </div>

              {/* Story Footer Controls & Quick Reactions */}
              <div className="relative z-10 px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:p-3.5 border-t border-white/15 bg-black/60 backdrop-blur-xs flex flex-wrap items-center justify-center sm:justify-between gap-2 shrink-0">
                <div className="flex items-center justify-center flex-wrap gap-1.5">
                  {['❤️', '👏', '🌟', '🤲'].map((reactEmoji) => (
                    <button
                      key={reactEmoji}
                      type="button"
                      onClick={() =>
                        onShowToast(
                          isEn
                            ? `Reaction ${reactEmoji} noted here.`
                            : `اتسجل تفاعلكم ${reactEmoji} هنا.`
                        )
                      }
                      className="min-h-[44px] min-w-[44px] rounded-full bg-white/15 hover:bg-white/25 text-base flex items-center justify-center transition-transform active:scale-125 cursor-pointer"
                    >
                      {reactEmoji}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-center flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const prevIdx =
                        (modalStoryIndex - 1 + familyStoryReels.length) % familyStoryReels.length;
                      setStoryModalId(familyStoryReels[prevIdx].id);
                    }}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-extrabold cursor-pointer"
                  >
                    {isEn ? 'Prev' : 'السابق'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = (modalStoryIndex + 1) % familyStoryReels.length;
                      setStoryModalId(familyStoryReels[nextIdx].id);
                    }}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-xs font-extrabold cursor-pointer"
                  >
                    {isEn ? 'Next' : 'التالي'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Swipeable Community Banner Carousel */}
      <SwipeableBannerCarousel
        slides={communityBanners}
        language={language}
        ariaLabel={isEn ? 'Community examples and stories' : 'أمثلة وقصص من المجتمع'}
      />

      <SectionToolsDrawer
        language={language}
        sectionId="community"
        titleAr="أدوات المجتمع"
        titleEn="Community tools"
        badgeCount={filteredPosts.length}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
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
                <label className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                  {isEn ? 'Topic Category' : 'قسم النقاش'}
                </label>
                <select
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
                <label className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                  {isEn ? 'Child Age Stage' : 'المرحلة العمرية للطفل'}
                </label>
                <select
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
              <label className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                {isEn ? 'Post Title / Question' : 'عنوان السؤال أو التجربة'}
              </label>
              <input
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
              <label className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                {isEn ? 'Details' : 'تفاصيل المشاركة'}
              </label>
              <textarea
                value={newPostBody}
                onChange={(e) => setNewPostBody(e.target.value)}
                placeholder={
                  isEn
                    ? 'Write the details here — your post is saved to your family space...'
                    : 'اكتبوا التفاصيل هنا، والمشاركة هتتحفظ في مساحة أسرتكم...'
                }
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] p-3.5 text-sm text-[var(--color-text)] min-h-[84px]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold border border-[var(--color-border)] bg-[var(--color-control-bg)] text-[var(--color-muted)]"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
              <PrimaryCtaButton type="submit" variant="orange" size="sm">
                {isEn ? 'Save post' : 'حفظ المشاركة'}
              </PrimaryCtaButton>
            </div>
          </form>
        </CollapsibleSectionCard>
      )}

      {/* Short-Form Family Story Reels Preview Strip & Community Tips */}
      <div
        id="community-story-reels-strip"
        className="rounded-2xl sm:rounded-3xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 sm:p-5 space-y-2.5 soft-card-surface shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-800 dark:text-amber-300 text-[11px] font-extrabold">
              <span>🎬</span>
              <span>
                {isEn
                  ? 'Short family stories'
                  : 'قصص عائلية قصيرة'}
              </span>
            </div>
            <h3 className="text-xs sm:text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
              {isEn
                ? 'Simple ideas and short family moments'
                : 'أفكار بسيطة ولحظات عائلية قصيرة'}
            </h3>
          </div>

        </div>

        {/* Horizontal Story Reels Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {familyStoryReels.map((reel) => {
            const isSelectedReel = activeStoryReelId === reel.id;
            return (
              <button
                key={reel.id}
                type="button"
                onClick={() => setActiveStoryReelId(isSelectedReel ? null : reel.id)}
                className={`group relative overflow-hidden rounded-xl border text-start p-2 min-h-[96px] flex flex-col justify-between transition-all duration-300 cursor-pointer ${
                  isSelectedReel
                    ? 'border-amber-400 ring-2 ring-amber-400/30 scale-[1.01]'
                    : 'border-[var(--color-border)] dark:border-[#1E3646] hover:border-amber-400/60 hover:scale-[1.01]'
                }`}
              >
                <img
                  src={reel.imageUrl}
                  alt={isEn ? reel.titleEn : reel.titleAr}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-85 group-hover:scale-105 transition-transform duration-500"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(to top, rgba(11, 19, 26, 0.94) 0%, rgba(16, 29, 38, 0.58) 55%, rgba(11, 19, 26, 0.25) 100%)',
                  }}
                />

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-1 w-full">
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-black inline-flex items-center gap-1 leading-snug break-words bg-teal-500 text-white"
                  >
                    <span>🌟</span>
                    <span>
                      {isEn ? reel.roleEn.replace('🏅 ', '') : reel.roleAr.replace('🏅 ', '')}
                    </span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full bg-black/65 text-white text-[11px] font-extrabold tabular-nums">
                    {isEn ? 'Preview moment' : 'لحظة للمعاينة'}
                  </span>
                </div>

                <div className="relative z-10 space-y-1 pt-2">
                  <div className="text-xs font-extrabold text-amber-300 leading-snug break-words">
                    {reel.emoji} {isEn ? reel.authorEn : reel.authorAr}
                  </div>
                  <div className="text-xs sm:text-sm font-black text-white leading-snug break-words">
                    {isEn ? reel.titleEn : reel.titleAr}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Story Reel Inline Viewer */}
        {activeStoryReel && (
          <div className="rounded-2xl border border-amber-400/50 bg-amber-50/85 dark:bg-[#142430] p-3.5 flex items-start justify-between gap-3 animate-fade-in">
            <div className="space-y-1 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black">
                  {isEn ? activeStoryReel.roleEn : activeStoryReel.roleAr}
                </span>
                <span className="text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
                  {isEn ? activeStoryReel.authorEn : activeStoryReel.authorAr}
                </span>
              </div>
              <h4 className="text-xs sm:text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
                {activeStoryReel.emoji} {isEn ? activeStoryReel.titleEn : activeStoryReel.titleAr}
              </h4>
              <p className="text-xs font-semibold text-[var(--color-muted)] dark:text-[#CBD5E1] leading-relaxed">
                {isEn ? activeStoryReel.summaryEn : activeStoryReel.summaryAr}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveStoryReelId(null)}
              aria-label={isEn ? 'Close story reel' : 'إغلاق القصة'}
              className="w-11 h-11 min-w-11 min-h-11 rounded-xl text-lg font-black leading-none bg-[#0B131A] text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              ×
            </button>
          </div>
        )}
      </div>

      {/* Community Feed Cards with Soft Pastel Tints */}
      {filteredPosts.length === 0 ? (
        <FriendlyEmptyState
          id="empty-community-state"
          iconId="star"
          tone="purple"
          title={
            isEn
              ? 'No matching posts'
              : 'مفيش مشاركات مطابقة'
          }
          subtitle={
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
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filteredPosts.map((post) => {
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
              topRightBadge={
                <span>
                  💡 {post.helpfulCount + (isHelpful ? 1 : 0)} {isEn ? 'Helpful' : 'مفيد'}
                </span>
              }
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
                    onClick={() =>
                      setLikedIds((prev) =>
                        isLiked ? prev.filter((id) => id !== post.id) : [...prev, post.id]
                      )
                    }
                    className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all duration-300 ease-in-out active:scale-95 cursor-pointer ${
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
                    onClick={() =>
                      setHelpfulIds((prev) =>
                        isHelpful ? prev.filter((id) => id !== post.id) : [...prev, post.id]
                      )
                    }
                    className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all duration-300 ease-in-out active:scale-95 cursor-pointer ${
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
                  onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[var(--color-control-bg)] dark:bg-[#142430] border border-[var(--color-border)] dark:border-[#1E3646] text-[var(--color-text)] dark:text-[#F8FAFC] transition-all duration-300 ease-in-out active:scale-95 cursor-pointer"
                >
                  💬 {isEn ? `Comments (${post.comments.length})` : `التعليقات والردود (${post.comments.length})`}
                </button>
              }
            >
              {/* Comments Thread */}
              {isExpanded && (
                <div className="pt-2.5 space-y-2 border-t border-black/5 dark:border-[#1E3646]">
                  {post.comments.map((c) => (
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

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={commentDrafts[post.id] || ''}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddComment(post.id);
                        }
                      }}
                      placeholder={
                        isEn
                          ? 'Write a kind reply...'
                          : 'اكتبوا رد لطيف...'
                      }
                      className="min-h-11 flex-1 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] dark:text-[#F8FAFC]"
                    />
                    <PrimaryCtaButton
                      variant="orange"
                      size="sm"
                      onClick={() => handleAddComment(post.id)}
                    >
                      {isEn ? 'Save reply' : 'احفظوا الرد'}
                    </PrimaryCtaButton>
                  </div>
                </div>
              )}
            </MasterPatternCard>
          );
        })}
      </div>
      )}
    </section>
  );
};
