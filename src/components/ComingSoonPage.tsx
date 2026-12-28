import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Baby,
  CalendarHeart,
  ChevronLeft,
  HeartHandshake,
  Home,
  Pause,
  Play,
  ShoppingBag,
  Sparkles,
  UsersRound,
} from 'lucide-react';
import { NEKBAAR_AGENT_IMAGE } from '../assets/nekbaarAgentImage';
import { NEKBAAR_AGENT_MOTHER_IMAGE } from '../assets/nekbaarAgentMotherImage';
import './ComingSoonPage.css';

type Feature = {
  id: string;
  label: string;
  eyebrow: string;
  title: string;
  description: string;
  bullets: string[];
  screenTitle: string;
  screenLead: string;
  cards: Array<{ label: string; value: string; tone: 'teal' | 'coral' | 'gold' | 'blue' }>;
  progress: number;
  bubble: string;
  icon: typeof Home;
};

const FEATURES: Feature[] = [
  {
    id: 'home',
    label: 'الرئيسية',
    eyebrow: 'يوم الأسرة في مكان واحد',
    title: 'مساحة يومية بتفكّر معاكم',
    description:
      'أول ما تفتحوا نكبر، تلاقوا أهم حاجة في يومكم قدامكم: خطوة صغيرة لليوم، مواعيد قريبة، واحتياجات الأسرة من غير زحمة.',
    bullets: ['أول خطوة النهاردة', 'مواعيد ومهام الأسرة', 'تنبيهات هادية ومفيدة'],
    screenTitle: 'صباح الخير يا أسرة نكبر',
    screenLead: 'خطوة النهاردة: وقت لعب وقراءة قصيرة مع طفلكم.',
    cards: [
      { label: 'موعد قريب', value: 'متابعة النمو', tone: 'teal' },
      { label: 'احتياج الأسرة', value: 'حفاضات مقاس ٣', tone: 'coral' },
      { label: 'لحظة حلوة', value: 'قصة قبل النوم', tone: 'gold' },
    ],
    progress: 72,
    bubble: 'نبدأ يومنا بخطوة صغيرة',
    icon: Home,
  },
  {
    id: 'child',
    label: 'ملف الطفل',
    eyebrow: 'لكل طفل مساحته الخاصة',
    title: 'ملف يكبر مع طفلكم',
    description:
      'من أول يوم لحد ٨ سنين، ملف خاص بكل طفل يجمع عمره ومرحلته واهتماماته وذكرياته، عشان التجربة تبقى على مقاسه فعلًا.',
    bullets: ['العمر والمرحلة الحالية', 'اهتمامات وذكريات', 'تجربة مخصصة لكل طفل'],
    screenTitle: 'ملف نور',
    screenLead: 'مرحلة الاستكشاف واللعب والكلمات الجديدة.',
    cards: [
      { label: 'العمر', value: '٣ سنوات', tone: 'teal' },
      { label: 'بيحب', value: 'القصص والمكعبات', tone: 'coral' },
      { label: 'ذكرى جديدة', value: 'أول رسمة', tone: 'gold' },
    ],
    progress: 64,
    bubble: 'لكل طفل حكايته',
    icon: Baby,
  },
  {
    id: 'routine',
    label: 'الروتين والصحة',
    eyebrow: 'هدوء وتنظيم كل يوم',
    title: 'روتين ومواعيد من غير لخبطة',
    description:
      'النوم والأكل واللعب والمواعيد والتطعيمات ومتابعة النمو، كلها في تقويم واضح يساعد الأم والأب يشاركوا اليوم بسهولة.',
    bullets: ['روتين يومي بالنجوم', 'تقويم ومواعيد مهمة', 'متابعة نمو وصحة'],
    screenTitle: 'روتين النهاردة',
    screenLead: 'أنجزتم ٤ من ٦ خطوات. برافو عليكم.',
    cards: [
      { label: 'الفطار', value: 'تم', tone: 'teal' },
      { label: 'وقت اللعب', value: '٤:٠٠ مساءً', tone: 'blue' },
      { label: 'النوم', value: '٨:٣٠ مساءً', tone: 'coral' },
    ],
    progress: 67,
    bubble: 'يوم منظم وهدوء أكتر',
    icon: CalendarHeart,
  },
  {
    id: 'store',
    label: 'المتجر',
    eyebrow: 'احتياجات الطفل بذكاء',
    title: 'متجر يعرف مرحلة طفلكم',
    description:
      'مش مجرد منتجات كتير. نكبر يساعدكم تكتشفوا احتياجات الطفل حسب عمره ومقاسه ومرحلته، مع إعادة طلب وحزم مرحلية توفر وقتكم.',
    bullets: ['ترشيحات حسب العمر والمقاس', 'حزم لكل مرحلة', 'إعادة طلب الاحتياجات'],
    screenTitle: 'احتياجات المرحلة دي',
    screenLead: 'اختيارات مناسبة لعمر طفلكم واحتياجاته اليومية.',
    cards: [
      { label: 'أساسيات', value: 'عناية يومية', tone: 'teal' },
      { label: 'لعب وتعلّم', value: 'ألعاب آمنة', tone: 'gold' },
      { label: 'إعادة طلب', value: 'بضغطة واحدة', tone: 'coral' },
    ],
    progress: 81,
    bubble: 'احتياجاته على مقاس مرحلته',
    icon: ShoppingBag,
  },
  {
    id: 'community',
    label: 'مجتمع الأهل',
    eyebrow: 'أهل يشاركوا ويدعموا بعض',
    title: 'مجتمع دافئ وآمن للأهل',
    description:
      'دوائر أهل ومشاركات وحالات بصور وفيديو وفويس نوت، في مساحة محترمة وآمنة لتبادل الخبرات والدعم من غير ضوضاء.',
    bullets: ['دوائر أهل قريبة منكم', 'صور وفيديو وفويس نوت', 'حالات ٩:١٦ للموبايل'],
    screenTitle: 'دوائر الأهل',
    screenLead: 'خبرات حقيقية ودعم من أمهات وآباء في نفس المرحلة.',
    cards: [
      { label: 'دائرة جديدة', value: 'أهل أطفال ٣ سنوات', tone: 'teal' },
      { label: 'مشاركة اليوم', value: 'فكرة نشاط منزلي', tone: 'coral' },
      { label: 'حالة جديدة', value: 'لحظة لعب', tone: 'gold' },
    ],
    progress: 58,
    bubble: 'أهل يدعموا بعض',
    icon: UsersRound,
  },
  {
    id: 'assistant',
    label: 'مساعد نكبر',
    eyebrow: 'رفيق لطيف للأسرة',
    title: 'مساعد يفهمكم ويرشدكم',
    description:
      'شخصيتا نكبر معاكم في كل مكان: يقترحوا خطوة واحدة صغيرة، يساعدوا في تنظيم اليوم والاحتياجات، ويتكلموا بلغة قريبة من الأم والأب والطفل.',
    bullets: ['اقتراحات حسب عمر الطفل', 'تنظيم اليوم والاحتياجات', 'تجربة آمنة للطفل'],
    screenTitle: 'أنا معاكم خطوة بخطوة',
    screenLead: 'تحبوا نبدأ بتنظيم روتين النوم ولا احتياجات الأسبوع؟',
    cards: [
      { label: 'اقتراح اليوم', value: 'نشاط ١٠ دقائق', tone: 'teal' },
      { label: 'تذكير لطيف', value: 'موعد بكرة', tone: 'blue' },
      { label: 'سؤال سريع', value: 'اسأل نكبر', tone: 'coral' },
    ],
    progress: 88,
    bubble: 'وإحنا معاكم خطوة بخطوة',
    icon: Sparkles,
  },
];

/**
 * صفحة «قريبًا» العامة — معاينة تفاعلية ثلاثية الأبعاد لما سيجده
 * الزائر داخل نكبر، من غير جمع بيانات أو وعد بموعد إطلاق.
 */
export function ComingSoonPage() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [tourOn, setTourOn] = useState(false);
  const [storyPhase, setStoryPhase] = useState<'intro' | 'point' | 'react' | 'idle'>('intro');
  const [introStep, setIntroStep] = useState(0);
  const [characterAction, setCharacterAction] = useState<'none' | 'dance' | 'wave' | 'pull' | 'chase' | 'bow'>('none');
  const sceneRef = useRef<HTMLDivElement>(null);
  const prototypeRef = useRef<HTMLDivElement>(null);
  const active = FEATURES[activeIndex];

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'نكبر — قريبًا';
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStoryPhase('idle');
      return undefined;
    }
    const timers = [
      window.setTimeout(() => setIntroStep(1), 650),
      window.setTimeout(() => setIntroStep(2), 1650),
      window.setTimeout(() => setIntroStep(3), 2750),
      window.setTimeout(() => setStoryPhase('idle'), 4300),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);

  useEffect(() => {
    if (!tourOn) return undefined;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % FEATURES.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [tourOn]);

  useEffect(() => {
    if (storyPhase === 'intro') return undefined;
    setStoryPhase('point');
    const reactTimer = window.setTimeout(() => setStoryPhase('react'), 650);
    const idleTimer = window.setTimeout(() => setStoryPhase('idle'), 2300);
    return () => {
      window.clearTimeout(reactTimer);
      window.clearTimeout(idleTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  const orbitStyle = useMemo(
    () => ({ '--nk-active-index': activeIndex } as React.CSSProperties),
    [activeIndex],
  );

  const playCharacterAction = (action: typeof characterAction) => {
    setCharacterAction(action);
    window.setTimeout(() => setCharacterAction('none'), 3000);
  };

  const chooseFeature = (index: number) => {
    setActiveIndex(index);
    setTourOn(false);
  };

  const startTour = () => {
    setTourOn(true);
    prototypeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const scene = sceneRef.current;
    if (!scene || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = scene.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    scene.style.setProperty('--nk-rotate-y', `${x * -16}deg`);
    scene.style.setProperty('--nk-rotate-x', `${y * 12}deg`);
    scene.style.setProperty('--nk-shift-x', `${x * 18}px`);
    scene.style.setProperty('--nk-shift-y', `${y * 14}px`);
  };

  const resetTilt = () => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.style.setProperty('--nk-rotate-y', '-8deg');
    scene.style.setProperty('--nk-rotate-x', '5deg');
    scene.style.setProperty('--nk-shift-x', '0px');
    scene.style.setProperty('--nk-shift-y', '0px');
  };

  return (
    <main className="nk-coming-soon" dir="rtl" lang="ar">
      <div className="nk-coming-soon__aurora" aria-hidden="true" />
      <section className="nk-coming-soon__hero" aria-labelledby="nk-coming-soon-title">
        <div className="nk-coming-soon__copy">
          <p className="nk-coming-soon__brand">نكبر</p>
          <p className="nk-coming-soon__kicker">
            <HeartHandshake size={18} aria-hidden="true" />
            منصة الأسرة والطفل من الولادة حتى ٨ سنوات
          </p>
          <h1 id="nk-coming-soon-title">نكبر معاكم قريبًا</h1>
          <p className="nk-coming-soon__lead">
            بنجهّز مساحة دافئة تجمع يوم الأسرة وملف الطفل والروتين والصحة والمتجر ومجتمع الأهل
            ومساعدًا لطيفًا، كل ده في مكان واحد وبحب وهدوء.
          </p>
          <div className="nk-coming-soon__actions">
            <button type="button" className="nk-coming-soon__primary" onClick={startTour}>
              <Play size={19} aria-hidden="true" />
              اكتشف اللي جوه
            </button>
            <a className="nk-coming-soon__secondary" href="#nk-inside">
              شوف كل الأقسام
              <ChevronLeft size={18} aria-hidden="true" />
            </a>
          </div>
          <p className="nk-coming-soon__note">
            دي معاينة تفاعلية للي بنجهّزه قبل الإطلاق، عشان تعرفوا من دلوقتي هتلاقوا إيه جوه نكبر.
          </p>
        </div>

        <div
          className="nk-prototype"
          ref={prototypeRef}
          style={orbitStyle}
          aria-label="معاينة تفاعلية لأقسام تطبيق نكبر"
        >
          <div
            className="nk-prototype__scene"
            ref={sceneRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={resetTilt}
          >
            <div className="nk-prototype__orbit" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>

            <div className="nk-phone" aria-live="polite">
              <div className="nk-phone__side nk-phone__side--right" aria-hidden="true" />
              <div className="nk-phone__side nk-phone__side--left" aria-hidden="true" />
              <div className="nk-phone__screen" key={active.id}>
                <div className="nk-phone__status" aria-hidden="true">
                  <span>نكبر</span>
                  <span className="nk-phone__camera" />
                  <span>قريبًا</span>
                </div>
                <div className="nk-phone__feature-icon">
                  <active.icon size={26} aria-hidden="true" />
                </div>
                <p className="nk-phone__eyebrow">{active.eyebrow}</p>
                <h2>{active.screenTitle}</h2>
                <p className="nk-phone__lead">{active.screenLead}</p>
                <div className="nk-phone__progress" aria-hidden="true">
                  <span style={{ width: `${active.progress}%` }} />
                </div>
                <div className="nk-phone__cards">
                  {active.cards.map((card) => (
                    <div className={`nk-phone__card nk-phone__card--${card.tone}`} key={card.label}>
                      <span>{card.label}</span>
                      <strong>{card.value}</strong>
                    </div>
                  ))}
                </div>
                <div className="nk-phone__nav" aria-hidden="true">
                  {FEATURES.map((feature, index) => (
                    <span className={index === activeIndex ? 'is-active' : ''} key={feature.id}>
                      <feature.icon size={17} />
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className={`nk-topic-banner ${characterAction === 'pull' || storyPhase === 'point' ? 'is-open' : ''}`} aria-hidden="true">
              <span className="nk-topic-banner__rope" />
              <span className="nk-topic-banner__card">
                <small>{active.eyebrow}</small>
                <strong>{active.label}</strong>
              </span>
            </div>
            <div
              className={`nk-actor nk-actor--coral nk-actor--step-${introStep} nk-actor--action-${characterAction}`}
              data-phase={storyPhase}
              data-active={active.id}
              role="button"
              tabIndex={0}
              aria-label="العب مع شخصية نكبر المرجانية"
              onClick={() => playCharacterAction(characterAction === 'dance' ? 'wave' : 'dance')}
              onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') playCharacterAction('dance'); }}
            >
              <span className="nk-actor__shadow" />
              <span className="nk-actor__bubble">
                {storyPhase === 'intro'
                  ? introStep < 2
                    ? 'أهلًا بيكم في نكبر'
                    : 'تعالوا نشوف اللي جوه'
                  : active.bubble}
              </span>
              <img src={NEKBAAR_AGENT_MOTHER_IMAGE} alt="" />
              <span className="nk-actor__spark nk-actor__spark--one" />
              <span className="nk-actor__spark nk-actor__spark--two" />
            </div>
            <div
              className={`nk-actor nk-actor--teal nk-actor--step-${introStep} nk-actor--action-${characterAction}`}
              data-phase={storyPhase}
              data-active={active.id}
              role="button"
              tabIndex={0}
              aria-label="العب مع شخصية نكبر التيل"
              onClick={() => playCharacterAction(characterAction === 'pull' ? 'chase' : 'pull')}
              onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') playCharacterAction('pull'); }}
            >
              <span className="nk-actor__shadow" />
              <img src={NEKBAAR_AGENT_IMAGE} alt="" />
              <span className="nk-actor__spark nk-actor__spark--one" />
              <span className="nk-actor__spark nk-actor__spark--two" />
            </div>
          </div>

          <div className="nk-prototype__controls">
            <div className="nk-play-controls" aria-label="العب مع شخصيتي نكبر">
              <button type="button" onClick={() => playCharacterAction('dance')}>رقّصهم</button>
              <button type="button" onClick={() => playCharacterAction('wave')}>باي باي</button>
              <button type="button" onClick={() => playCharacterAction('pull')}>شدّ الموضوع</button>
              <button type="button" onClick={() => playCharacterAction('chase')}>مطاردة لعب</button>
              <button type="button" onClick={() => playCharacterAction('bow')}>تحية أخيرة</button>
            </div>
            <div className="nk-prototype__tabs" role="tablist" aria-label="أقسام نكبر">
              {FEATURES.map((feature, index) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={index === activeIndex}
                  className={index === activeIndex ? 'is-active' : ''}
                  key={feature.id}
                  onClick={() => chooseFeature(index)}
                >
                  <feature.icon size={17} aria-hidden="true" />
                  {feature.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="nk-prototype__tour"
              onClick={() => setTourOn((current) => !current)}
              aria-pressed={tourOn}
            >
              {tourOn ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
              {tourOn ? 'إيقاف الجولة' : 'تشغيل جولة تلقائية'}
            </button>
          </div>
        </div>
      </section>

      <section className="nk-inside" id="nk-inside" aria-labelledby="nk-inside-title">
        <div className="nk-inside__heading">
          <p>قبل الإطلاق</p>
          <h2 id="nk-inside-title">إيه اللي هتلاقوه جوه نكبر؟</h2>
          <span>دوسوا على أي قسم، وهتشوفوه بيظهر فورًا في نموذج الموبايل فوق.</span>
        </div>
        <div className="nk-inside__grid">
          {FEATURES.map((feature, index) => (
            <button
              type="button"
              className={`nk-inside__card ${index === activeIndex ? 'is-active' : ''}`}
              key={feature.id}
              onClick={() => {
                chooseFeature(index);
                prototypeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
            >
              <span className="nk-inside__icon">
                <feature.icon size={24} aria-hidden="true" />
              </span>
              <small>{feature.eyebrow}</small>
              <strong>{feature.title}</strong>
              <span className="nk-inside__description">{feature.description}</span>
              <span className="nk-inside__bullets">
                {feature.bullets.map((bullet) => (
                  <span key={bullet}>{bullet}</span>
                ))}
              </span>
            </button>
          ))}
        </div>
        <p className="nk-inside__closing">
          لسه بنرتّب آخر اللمسات عشان أول لقاء يكون على قدّ محبتكم. نكبر معاكم قريبًا، بحب وهدوء.
        </p>
      </section>
    </main>
  );
}
