import React, { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  ClipboardCheck,
  Heart,
} from 'lucide-react';
import type { DailyChildLifeRecord } from '../services/supabaseService';
import { NourAgentMoment } from './NourDailyDelight';
import { useNekbaarAgentProfile } from '../components/NekbaarAgentAvatar';

interface HomeDailyExperienceProps {
  language: 'ar' | 'en';
  childName: string;
  childEmoji: string;
  ageLabel: string;
  records: DailyChildLifeRecord[];
  todayProgress: {
    sleepLogged: boolean;
    mealLogged: boolean;
    careLogged: boolean;
  };
  onOpenDailyLog: () => void;
  onOpenMood: () => void;
  onOpenProfile: () => void;
}

const getLocalDateKey = (date: Date) => {
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const HomeDailyExperience: React.FC<HomeDailyExperienceProps> = ({
  language,
  childName,
  childEmoji,
  ageLabel,
  records,
  todayProgress,
  onOpenDailyLog,
  onOpenMood,
  onOpenProfile,
}) => {
  const isEn = language === 'en';
  const { motionEnabled } = useNekbaarAgentProfile();
  // مفتاح اليوم في الاعتماد: بعد نص الليل الأسبوع يتحرك حتى لو السجلات ثابتة.
  const todayKey = getLocalDateKey(new Date());
  const week = useMemo(() => {
    const countsByDay = new Map<string, number>();
    const now = Date.now();
    for (const record of records) {
      const occurredAt = new Date(record.occurred_at);
      // سجل بتوقيت لسه ما جاش ما يتحسبش في أسبوع الطفل من دلوقتي.
      if (Number.isNaN(occurredAt.getTime()) || occurredAt.getTime() > now) continue;
      const key = getLocalDateKey(occurredAt);
      if (key) countsByDay.set(key, (countsByDay.get(key) || 0) + 1);
    }
    const today = new Date();
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));
      date.setHours(0, 0, 0, 0);
      const key = getLocalDateKey(date);
      return {
        key,
        label: new Intl.DateTimeFormat(isEn ? 'en-US' : 'ar-EG', { weekday: 'short' }).format(date),
        count: countsByDay.get(key) || 0,
        isToday: index === 6,
      };
    });
  }, [records, isEn, todayKey]);

  const weekTotal = week.reduce((sum, day) => sum + day.count, 0);
  const activeDays = week.filter((day) => day.count > 0).length;
  const maxCount = Math.max(1, ...week.map((day) => day.count));
  const todayRecords = week[6]?.count || 0;
  const completedEssentials = Number(todayProgress.sleepLogged) + Number(todayProgress.mealLogged) + Number(todayProgress.careLogged);
  const completion = Math.round((completedEssentials / 3) * 100);
  const Arrow = isEn ? ArrowRight : ArrowLeft;

  return (
    <section
      data-testid="home-daily-experience"
      dir={isEn ? 'ltr' : 'rtl'}
      className="relative isolate overflow-hidden rounded-[2rem] border border-teal-500/20 bg-gradient-to-br from-[#092F38] via-[#0D4850] to-[#123A55] p-4 text-white shadow-[0_22px_55px_-30px_rgba(4,47,56,.75)] sm:p-5"
      aria-labelledby="home-daily-experience-title"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -end-12 -top-16 h-44 w-44 rounded-full bg-cyan-300/10 blur-2xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -start-10 h-48 w-48 rounded-full bg-emerald-300/10 blur-2xl" />
      <div className="relative space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="home-daily-experience-title" className="break-words text-lg font-black leading-tight sm:text-xl">
              {isEn ? `A little closer to ${childName}’s world` : `كل يوم بنعرف عالم ${childName} أكتر`}
            </h2>
            <p className="mt-1.5 text-xs font-medium leading-relaxed text-cyan-50/90">
              {isEn ? 'Every note helps you remember more about your child’s day.' : 'كل ما تسجّلوا حاجة من يومه، هتفتكروا تفاصيل أكتر عنه.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label={isEn ? `Open ${childName}’s profile` : `افتح ملف ${childName}`}
            className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 text-3xl shadow-inner transition-colors duration-300 motion-reduce:transition-none hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D4850] ${motionEnabled ? 'motion-safe:transition-transform motion-safe:hover:-translate-y-1 motion-safe:active:scale-95' : ''}`}
          >
            <span aria-hidden="true">{childEmoji || '🧒'}</span>
          </button>
        </div>

        <div className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-2xl border border-white/10 bg-white/[.07] p-3.5 backdrop-blur-sm">
          <div className="min-w-0">
            <p className="break-words text-sm font-black">{childName}</p>
            <p className="mt-0.5 break-words text-[11px] font-bold text-cyan-50/85">{ageLabel}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/90">
                <CalendarDays size={12} aria-hidden="true" /> {todayRecords} {isEn ? 'today' : 'تسجيل اليوم'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/90">
                <ChartNoAxesColumnIncreasing size={12} aria-hidden="true" /> {weekTotal} {isEn ? 'this week' : 'خلال 7 أيام'}
              </span>
            </div>
          </div>
          <div role="img" aria-label={isEn ? `${completedEssentials} of 3 essentials recorded today` : `اتسجل ${completedEssentials} من 3 حاجات أساسية النهارده`} className="relative grid h-[76px] w-[76px] shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#67E8C2 ${completion}%, rgba(255,255,255,.13) 0)` }}>
            <div className="grid h-[62px] w-[62px] place-items-center rounded-full bg-[#10414A] text-center">
              <span className="text-base font-black tabular-nums">{completedEssentials}/3</span>
              <span className="text-[11px] font-bold text-cyan-50/85">{isEn ? 'TODAY' : 'اليوم'}</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#062C35]/35 p-3.5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-black">{isEn ? 'Your child’s week' : 'ملخص أسبوع طفلك'}</p>
              <p className="mt-0.5 break-words text-[11px] leading-snug text-cyan-50/80">{isEn ? 'Saved moments by day — not a score or a target.' : 'دي بس بتوضح إيه اللي سجلتوه خلال الأسبوع، من غير درجات أو مقارنة.'}</p>
            </div>
            <span className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-black">{activeDays}/7</span>
          </div>
          <div className="flex h-[98px] items-end justify-between gap-2" role="img" aria-label={isEn ? `${weekTotal} records across the last seven days` : `${weekTotal} تسجيل خلال آخر سبعة أيام`}>
            {week.map((day) => (
              <div key={day.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                <span className="text-[11px] font-black tabular-nums text-cyan-50/90">{day.count || ''}</span>
                <div className="flex h-[48px] w-full items-end justify-center rounded-t-lg bg-white/[.07]">
                  <div
                    className={`w-full max-w-7 rounded-t-lg ${motionEnabled ? 'transition-[height] duration-700 ease-out motion-reduce:transition-none' : ''} ${day.isToday ? 'bg-[#70E7C3]' : 'bg-gradient-to-t from-cyan-500/55 to-cyan-200/80'}`}
                    style={{ height: day.count ? `${Math.max(12, (day.count / maxCount) * 100)}%` : '4px', opacity: day.count ? 1 : .35 }}
                  />
                </div>
                <span className={`text-center text-[11px] font-bold leading-tight break-words ${day.isToday ? 'text-[#8AF0D0]' : 'text-cyan-50/80'}`}>{day.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div data-testid="daily-care-journey" className="rounded-2xl border border-white/10 bg-white/[.06] p-3.5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-black">{isEn ? 'What you have recorded today' : 'إيه اللي سجلناه النهارده؟'}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-cyan-50/85">{isEn ? 'You can add more whenever you like. There is no rush.' : 'تقدروا تكملوا التسجيل وقت ما تحبوا، مفيش حاجة لازم تخلص.'}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2">
            {[
              { id: 'sleep', icon: '🌙', label: isEn ? 'Rest' : 'النوم', detail: isEn ? 'Not recorded yet' : 'لسه ما اتسجلش', done: todayProgress.sleepLogged },
              { id: 'meal', icon: '🥣', label: isEn ? 'Food' : 'الأكل', detail: isEn ? 'Not recorded yet' : 'لسه ما اتسجلش', done: todayProgress.mealLogged },
              { id: 'care', icon: '💚', label: isEn ? 'Care' : 'العناية اليومية', detail: isEn ? 'Not recorded yet' : 'لسه ما اتسجلتش', done: todayProgress.careLogged },
            ].map((step, index) => (
              <div key={step.id} className={`relative min-w-0 rounded-xl border px-1.5 py-2 text-center transition-colors motion-reduce:transition-none ${step.done ? 'border-[#8AF0D0]/35 bg-[#8AF0D0]/10' : 'border-white/10 bg-black/10'}`}>
                <span aria-hidden="true" className="mx-auto grid h-8 w-8 place-items-center rounded-full bg-white/10 text-base">{step.done ? '✓' : step.icon}</span>
                <p className="mt-1.5 break-words text-[11px] font-black leading-snug">{isEn ? step.label : step.label}</p>
                <p className="mt-0.5 break-words text-[11px] leading-snug text-cyan-50/80">{step.done ? (isEn ? 'Recorded' : 'اتسجلت') : step.detail}</p>
                {index < 2 && <span aria-hidden="true" className={`absolute -end-2 top-5 z-10 hidden h-px w-2 min-[380px]:block ${step.done ? 'bg-[#8AF0D0]/70' : 'bg-white/20'}`} />}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            data-testid="home-daily-experience-log"
            onClick={onOpenDailyLog}
            className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#8AF0D0] px-4 py-3 text-xs font-black text-[#07343B] shadow-lg shadow-black/10 transition-colors duration-200 motion-reduce:transition-none hover:bg-[#A5F5DD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D4850] ${motionEnabled ? 'motion-safe:transition-transform motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[.98]' : ''}`}
          >
            <ClipboardCheck size={16} aria-hidden="true" />
            {isEn ? 'Record part of today' : 'سجّل لحظة من يومه'}
            <Arrow size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="home-daily-experience-mood"
            onClick={onOpenMood}
            className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[.08] px-4 py-3 text-xs font-extrabold text-white transition-colors duration-200 motion-reduce:transition-none hover:bg-white/[.14] ${motionEnabled ? 'motion-safe:active:scale-[.98]' : ''} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D4850]`}
          >
            <Heart size={15} aria-hidden="true" />
            {isEn ? 'How are they feeling?' : 'حاسس بإيه النهارده؟'}
          </button>
        </div>
        <NourAgentMoment
          testId="daily-experience-agent-moment"
          isEn={isEn}
          dark
          size={36}
          mood={completedEssentials === 3 ? 'celebrate' : completedEssentials === 0 ? 'welcome' : 'idle'}
          textAr={
            completedEssentials === 3
              ? `يوم ${childName} اتسجل كله، برافو عليكم`
              : completedEssentials === 0
                ? 'لسه اليوم في أوله، لحظة واحدة صغيرة تكفي'
                : 'اللي اتسجل كفاية، والباقي على مهلكم من غير سباق'
          }
          textEn={
            completedEssentials === 3
              ? `${childName}’s day is fully recorded — well done`
              : completedEssentials === 0
                ? 'The day is just starting — one small moment is enough'
                : 'What is recorded is enough; the rest can wait, no race'
          }
        />
      </div>
    </section>
  );
};
