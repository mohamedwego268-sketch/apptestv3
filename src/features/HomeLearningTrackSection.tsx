import React, { useState } from 'react';
import { BookOpen, Lightbulb, Puzzle, type LucideIcon } from 'lucide-react';
import type { PageId } from '../context/FamilyAppContext';
import type { AgeStage, LanguageCode } from '../domain/familySpaceCore';
import { NourAgentMoment, nourLocalDateKey } from './NourDailyDelight';

interface HomeLearningTrackSectionProps {
  language: LanguageCode;
  childName: string;
  ageStage: AgeStage;
  childInterests?: string[];
  childHobbies?: string[];
  childId: number | null;
  onNavigate: (pageId: PageId) => void;
  onAddRoutineTask?: (taskName: string, time: string, kidId: number | null) => void;
}

interface LearningActivity {
  id: string;
  icon: LucideIcon;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  taskAr: string;
  taskEn: string;
}

const LEARNING_BY_AGE: Record<AgeStage, LearningActivity[]> = {
  '0-2': [
    {
      id: 'shared-picture-book',
      icon: BookOpen,
      titleAr: 'اكتشفوا الصور سوا',
      titleEn: 'Explore pictures together',
      descriptionAr: 'اختاروا كتاب صور بسيط، سمّوا شيئًا واحدًا في كل صفحة، واستنوا استجابة الطفل من غير استعجال.',
      descriptionEn: 'Choose a simple picture book, name one thing on each page and pause for your child to respond.',
      taskAr: 'خمس دقائق لكتاب صور وتسمية الأشياء',
      taskEn: 'Five minutes of picture-book discovery',
    },
    {
      id: 'sound-turn-taking',
      icon: Lightbulb,
      titleAr: 'دورك ودوري في الأصوات',
      titleEn: 'Take turns with sounds',
      descriptionAr: 'قلّدوا صوتًا أو كلمة يصدرها الطفل، ثم اتركوا له فرصة يرد. التفاعل أهم من عدد الكلمات.',
      descriptionEn: 'Repeat a sound or word your child makes, then pause for their turn. Connection matters more than counting words.',
      taskAr: 'وقت تواصل بالأصوات والكلمات',
      taskEn: 'A short sound-and-word connection moment',
    },
  ],
  '2-5': [
    {
      id: 'story-sequence',
      icon: BookOpen,
      titleAr: 'احكوا الحكاية بالترتيب',
      titleEn: 'Put a story in order',
      descriptionAr: 'اختاروا ثلاث صور من قصة، واسألوا: إيه اللي حصل الأول؟ وبعدين؟ وسيبوا الطفل يحكي بطريقته.',
      descriptionEn: 'Choose three pictures from a story and ask what happened first and next. Let your child tell it their way.',
      taskAr: 'نشاط ترتيب صور وحكاية',
      taskEn: 'A picture-sequencing story activity',
    },
    {
      id: 'sorting-game',
      icon: Puzzle,
      titleAr: 'نرتب الحاجات ونلعب',
      titleEn: 'Sort and play together',
      descriptionAr: 'استخدموا أشياء آمنة ومتاحة لتجميعها حسب اللون أو الشكل أو الحجم، واسألوا الطفل عن سبب اختياره.',
      descriptionEn: 'Use safe everyday objects to sort by color, shape or size, and ask your child why they chose each group.',
      taskAr: 'لعبة ترتيب حاجات لمدة ١٠ دقائق',
      taskEn: 'A 10-minute sorting and discovery game',
    },
  ],
  '5-8': [
    {
      id: 'curiosity-question',
      icon: Lightbulb,
      titleAr: 'سؤال جديد كل يوم',
      titleEn: 'One new question a day',
      descriptionAr: 'اختاروا سؤالًا من الحياة اليومية، وابحثوا عن إجابته معًا من كتاب أو تجربة منزلية آمنة.',
      descriptionEn: 'Choose an everyday question and explore it together through a book or a safe home activity.',
      taskAr: 'وقت سؤال واكتشاف مشترك',
      taskEn: 'A shared question-and-discovery moment',
    },
    {
      id: 'small-problem',
      icon: Puzzle,
      titleAr: 'حل مشكلة صغيرة',
      titleEn: 'Solve a small problem',
      descriptionAr: 'قدّموا لغزًا أو مهمة تركيب مناسبة، واسألوا: إيه أول خطوة ممكن نجربها؟ شجّعوا المحاولة وتغيير الخطة.',
      descriptionEn: 'Offer an age-appropriate puzzle or building task. Ask what first step to try and encourage adapting the plan.',
      taskAr: 'لغز أو تحدي تفكير قصير',
      taskEn: 'A short puzzle or problem-solving challenge',
    },
  ],
  all: [
    {
      id: 'follow-interest',
      icon: Lightbulb,
      titleAr: 'ابدأوا من حاجة بيحبها',
      titleEn: 'Start with something your child likes',
      descriptionAr: 'اسألوا الطفل يحب يكتشف إيه النهارده، وشاركوه نشاطًا بسيطًا يقوده هو. لو العمر غير مسجل، اختاروا ما يناسب قدرته الحالية.',
      descriptionEn: 'Ask what your child would like to explore today and follow their lead. If age is unknown, choose an activity that fits their current abilities.',
      taskAr: 'نشاط اكتشاف يختاره الطفل',
      taskEn: 'A child-chosen discovery activity',
    },
    {
      id: 'shared-story',
      icon: BookOpen,
      titleAr: 'قصة وسؤال مفتوح',
      titleEn: 'A story and an open question',
      descriptionAr: 'اقرأوا أو احكوا قصة قصيرة، ثم اسألوا سؤالًا مفيهوش إجابة واحدة صح، زي: تتوقع حصل إيه بعد كده؟',
      descriptionEn: 'Read or tell a short story, then ask an open question with no single right answer, such as what might happen next.',
      taskAr: 'قصة قصيرة وحوار مشترك',
      taskEn: 'A short story and a shared conversation',
    },
  ],
};

export const HomeLearningTrackSection: React.FC<HomeLearningTrackSectionProps> = ({
  language,
  childName,
  ageStage,
  childInterests = [],
  childHobbies = [],
  childId,
  onNavigate,
  onAddRoutineTask,
}) => {
  const isEn = language === 'en';
  // «اتضافت» بـaria-disabled مش disabled: الزر اللي عليه التركيز ما يختفيش من لوحة المفاتيح.
  // إضافة واحدة لكل نشاط وطفل في اليوم: الضغطة المزدوجة ما تعملش مهمتين,
  // وبكرة الزر يرجع متاح بدل «اتضافت» للأبد من جلسة قديمة.
  const [addedTaskKeys, setAddedTaskKeys] = useState<Record<string, boolean>>({});
  const scopedAddedKey = (key: string) => `${nourLocalDateKey()}|${childId ?? 'shared'}|${key}`;
  const addTaskOnce = (key: string, taskName: string) => {
    const scopedKey = scopedAddedKey(key);
    if (!onAddRoutineTask || addedTaskKeys[scopedKey]) return;
    setAddedTaskKeys((previous) => ({ ...previous, [scopedKey]: true }));
    onAddRoutineTask?.(taskName, '05:00 م', childId);
  };
  const baseActivities = LEARNING_BY_AGE[ageStage] || LEARNING_BY_AGE.all;
  // اهتمام فاضي/مسافات ما يعملش عنوان وزر مهمة فاضيين، والطويل ما يزحمش البطاقة.
  const interest = childInterests[0]?.trim().slice(0, 60) || undefined;
  const hobby = childHobbies[0]?.trim().slice(0, 60) || undefined;
  const activities = baseActivities.map((activity, index) => {
    if (index === 0 && interest) {
      return {
        ...activity,
        titleAr: `اكتشفوا ${interest} سوا`,
        titleEn: `Explore ${interest} together`,
        descriptionAr: `ابدؤوا بسؤال بسيط أو نشاط قصير حول ${interest}، وسيبوا الطفل يقود التجربة حسب فضوله.`,
        descriptionEn: `Start with a simple question or short activity around ${interest}, and let the child lead at their own pace.`,
        taskAr: `وقت اكتشاف: ${interest}`,
        taskEn: `Explore: ${interest}`,
      };
    }
    if (index === 1 && hobby) {
      return {
        ...activity,
        titleAr: `طوّروا مهارة مرتبطة بـ ${hobby}`,
        titleEn: `Build on the hobby: ${hobby}`,
        descriptionAr: `خصصوا وقتًا قصيرًا لـ ${hobby} مع تشجيع المحاولة والاختيار دون مقارنة.`,
        descriptionEn: `Set aside a short, child-led moment for ${hobby}, encouraging experimentation without comparison.`,
        taskAr: `وقت نشاط: ${hobby}`,
        taskEn: `Hobby time: ${hobby}`,
      };
    }
    return activity;
  });

  return (
    <section data-testid="home-learning-track" dir={isEn ? 'ltr' : 'rtl'} aria-label={isEn ? 'Learning track' : 'مسار التعلم'} className="space-y-3 [&_button:focus-visible]:outline-none [&_button:focus-visible]:ring-2 [&_button:focus-visible]:ring-sky-600">
      {/* حضور الشخصية في أول خطوة بالرئيسية مرة واحدة؛ هنا الرسالة بس. */}
      <NourAgentMoment
        showAvatar={false}
        testId="learning-agent-moment"
        isEn={isEn}
        size={36}
        mood={interest || hobby ? 'idle' : 'welcome'}
        textAr={
          interest || hobby
            ? `نبدأ من ${[interest, hobby].filter(Boolean).join(' و')}، و${childName} هو اللي يقود`
            : `سؤال صغير من ${childName} ممكن يفتح باب كبير، على مهلكم`
        }
        textEn={
          interest || hobby
            ? `Start from ${[interest, hobby].filter(Boolean).join(' and ')} — Follow the child’s pace and interests.`
            : `One small question from ${childName} can open a big door. Follow the child’s pace and interests.`
        }
      />

      <div data-testid="learning-discovery-map" className="rounded-2xl border border-sky-500/20 bg-gradient-to-br from-sky-50 via-white to-indigo-50/70 p-3.5 dark:from-[#172D3A] dark:via-[#142430] dark:to-[#1B1F38]">
        <p className="text-xs font-black text-sky-950 dark:text-sky-100">{isEn ? 'Learn together, step by step' : 'نتعلم سوا خطوة خطوة'}</p>
        <div className="mt-2.5 grid grid-cols-2 gap-1.5 min-[380px]:grid-cols-4">
          {(isEn ? [{e:'💡',t:'Wonder'},{e:'🧭',t:'Explore'},{e:'🧩',t:'Try'},{e:'🌟',t:'Share'}] : [{e:'💡',t:'نسأل'},{e:'🧭',t:'نبص'},{e:'🧩',t:'نجرب'},{e:'🌟',t:'نحكي'}]).map((step,index)=>(
            <div key={step.t} className="min-w-0 rounded-xl border border-sky-500/10 bg-white/80 px-0.5 py-2 text-center dark:border-white/10 dark:bg-white/5">
              <span className="block text-lg" aria-hidden="true">{step.e}</span>
              <span className="mt-1 block break-words text-[11px] font-black leading-tight text-sky-950 dark:text-sky-100">{step.t}</span>
              <span className="mt-1 block text-[11px] font-bold text-sky-800 dark:text-sky-200/85">{index+1}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {activities.map((activity) => {
          const Icon = activity.icon;
          return (
            <article key={activity.id} className="flex flex-col rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50/80 p-4 shadow-[0_5px_16px_-14px_rgba(15,23,42,0.35)] dark:border-[#29404D] dark:from-[#142430] dark:to-[#101D26]">
              <span className="mb-3 grid h-11 w-11 place-items-center rounded-2xl border border-sky-500/15 bg-sky-500/10 text-sky-800 shadow-sm dark:text-sky-200">
                <Icon size={18} aria-hidden="true" />
              </span>
              <h4 className="text-xs font-black text-[var(--color-text)] dark:text-white">
                {isEn ? activity.titleEn : activity.titleAr}
              </h4>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--color-muted)] dark:text-[#CBD5E1]">
                {isEn ? activity.descriptionEn : activity.descriptionAr}
              </p>
              <button
                type="button"
                disabled={!onAddRoutineTask}
                aria-disabled={addedTaskKeys[scopedAddedKey(activity.id)] || undefined}
                onClick={() => addTaskOnce(activity.id, isEn ? activity.taskEn : activity.taskAr)}
                className={`mt-4 min-h-[46px] w-full rounded-xl bg-sky-700 px-3 py-2.5 text-[11px] font-extrabold text-white shadow-sm transition-colors motion-reduce:transition-none hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 motion-safe:active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-50 ${addedTaskKeys[scopedAddedKey(activity.id)] ? 'cursor-default opacity-50' : ''}`}
              >
                {addedTaskKeys[scopedAddedKey(activity.id)]
                  ? (isEn ? 'Added to routine ✓' : 'اتضافت للروتين ✓')
                  : (isEn ? 'Add to routine' : 'أضفها للروتين')}
              </button>
            </article>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2.5">
        <button type="button" onClick={() => onNavigate('children')} className="min-h-[44px] rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs font-extrabold text-sky-900 dark:text-sky-200">
          {isEn ? 'Explore child interests' : 'شوف الحاجات اللي طفلك بيحبها'}
        </button>
        <button type="button" onClick={() => onNavigate('games')} className="min-h-[44px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-extrabold text-[var(--color-text)] dark:border-[#1E3646] dark:bg-[#142430] dark:text-white">
          {isEn ? 'Open learning games' : 'يلا نلعب ونتعلم'}
        </button>
      </div>
    </section>
  );
};
