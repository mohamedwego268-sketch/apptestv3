import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChildProfile,
  FamilySpaceState,
  LanguageCode,
  RoutineTask,
  TaskCadence,
  TaskReminderInfo,
  dateLocalISO,
  getRoutineTaskReminder,
  isTaskCompletedOnDate,
  isTaskScheduledForDate,
  locText,
} from '../domain/familySpaceCore';
import { getCardBackgroundSpec } from '../domain/cardBackgrounds';
import {
  FriendlyEmptyState,
  MasterPatternCard,
  PrimaryCtaButton,
} from '../components/DesignSystem';
import { SectionToolsDrawer } from '../components/SectionToolsDrawer';
import {
  CelebrationBurst,
  GentleTiltCard,
  GrowthTree,
  NourAgentMoment,
  NOUR_LIST_PAGE_SIZE,
  NourDelightStyles,
  nourCompareTaskTimes,
  nourFocusSoon,
  nourListWindow,
  nourSafeDayOfMonth,
} from './NourDailyDelight';

export interface DailyRoutineSectionProps {
  state: FamilySpaceState;
  lang: LanguageCode;
  completedTasksCount: number;
  routineReminderFilter: 'all' | 'alerts' | 'overdue' | 'approaching';
  setRoutineReminderFilter: (val: 'all' | 'alerts' | 'overdue' | 'approaching') => void;
  routineApproachingWindow: number;
  setRoutineApproachingWindow: (val: number) => void;
  routineRefTimePreset: string;
  setRoutineRefTimePreset: (val: string) => void;
  routineCadenceFilter: 'all' | TaskCadence;
  setRoutineCadenceFilter: (val: 'all' | TaskCadence) => void;
  routineKidFilter: string;
  setRoutineKidFilter: (val: string) => void;
  routineStatusFilter: 'all' | 'open' | 'done';
  setRoutineStatusFilter: (val: 'all' | 'open' | 'done') => void;
  routineRemindersSummary: { overdueCount: number; approachingCount: number };
  filteredTasks: RoutineTask[];
  kidMap: Record<string, ChildProfile>;
  effectiveNowMinutes: number;
  renderReminderBadge: (reminder: TaskReminderInfo, compact?: boolean) => React.ReactNode;
  onResetTasks: () => void;
  onOpenAddTask: () => void;
  onOpenEditTask: (task: RoutineTask) => void;
  onToggleTask: (id: number, done: boolean) => void;
  onDeleteTask: (id: number) => void;
}

export const DailyRoutineSection: React.FC<DailyRoutineSectionProps> = ({
  state,
  lang,
  routineReminderFilter,
  setRoutineReminderFilter,
  routineApproachingWindow,
  setRoutineApproachingWindow,
  routineRefTimePreset,
  setRoutineRefTimePreset,
  routineCadenceFilter,
  setRoutineCadenceFilter,
  routineKidFilter,
  setRoutineKidFilter,
  routineStatusFilter,
  setRoutineStatusFilter,
  routineRemindersSummary,
  filteredTasks,
  kidMap,
  effectiveNowMinutes,
  renderReminderBadge,
  onResetTasks,
  onOpenAddTask,
  onOpenEditTask,
  onToggleTask,
  onDeleteTask,
}) => {
  const isEn = lang === 'en';
  // «الخطوة الجاية» وشجرة اليوم من مهام النهاردة فعلًا،
  // مش مهمة شهرية لسه ما جاش يومها.
  const todayISO = dateLocalISO(new Date());
  // فرز وتصفية مرة واحدة لما المهام/اليوم يتغيروا، مش مع كل رسم.
  const { todayTasks, nextOpenTask, doneTodayCount } = useMemo(() => {
    const scheduled = state.tasks.filter((task) => isTaskScheduledForDate(task, todayISO));
    return {
      todayTasks: scheduled,
      nextOpenTask: scheduled
        .filter((task) => !isTaskCompletedOnDate(task, todayISO))
        .slice()
        .sort((a, b) => nourCompareTaskTimes(a.time, b.time))[0],
      doneTodayCount: scheduled.filter((task) => isTaskCompletedOnDate(task, todayISO)).length,
    };
  }, [state.tasks, todayISO]);
  const allTasksDone = todayTasks.length > 0 && !nextOpenTask;
  // ترتيب ثابت بالوقت الحقيقي، واللي من غير وقت في الآخر.
  const sortedFilteredTasks = useMemo(
    () => filteredTasks.slice().sort((a, b) => nourCompareTaskTimes(a.time, b.time)),
    [filteredTasks],
  );
  // حد عرض آمن: أول دفعة بس، والباقي بعدد مخفي صريح وزر «المزيد».
  const [visibleTaskCount, setVisibleTaskCount] = useState(NOUR_LIST_PAGE_SIZE);
  useEffect(() => {
    setVisibleTaskCount(NOUR_LIST_PAGE_SIZE);
  }, [routineReminderFilter, routineCadenceFilter, routineKidFilter, routineStatusFilter, routineApproachingWindow, routineRefTimePreset]);
  const taskWindow = nourListWindow(sortedFilteredTasks.length, visibleTaskCount);
  const visibleTasks = sortedFilteredTasks.slice(0, taskWindow.shown);
  // نور: لحظة احتفال صغيرة عند إكمال مهمة فعليًا
  const [celebration, setCelebration] = useState<{ taskId: number; key: number } | null>(null);
  // حذف بضغطتين: ضغطة بالغلط من أم شايلة طفل ما تمسحش مهمة على طول.
  const [confirmDeleteTaskId, setConfirmDeleteTaskId] = useState<number | null>(null);
  useEffect(() => {
    if (!celebration) return;
    const timer = window.setTimeout(() => setCelebration(null), 1600);
    return () => window.clearTimeout(timer);
  }, [celebration]);
  // فلتر طفل اتحذف ما يسيبش القائمة فاضية وقائمة الاختيار من غير قيمة.
  useEffect(() => {
    if (
      routineKidFilter !== 'all' &&
      !state.kids.some((kid) => String(kid.id) === routineKidFilter)
    ) {
      setRoutineKidFilter('all');
    }
  }, [routineKidFilter, state.kids, setRoutineKidFilter]);

  // إنجاز/حذف/«المزيد» الأخير ممكن يخفي البطاقة اللي عليها التركيز (فلتر حالة):
  // نرجّع التركيز لقائمة المهام بدل ما يقع على أول الصفحة.
  const tasksRegionRef = useRef<HTMLDivElement | null>(null);
  const focusTasksRegion = () => nourFocusSoon(() => tasksRegionRef.current);

  const handleToggleTask = (task: RoutineTask, done: boolean) => {
    if (
      (routineStatusFilter === 'open' && done) ||
      (routineStatusFilter === 'done' && !done)
    ) {
      focusTasksRegion();
    }
    if (done && !isTaskCompletedOnDate(task, todayISO)) {
      setCelebration({ taskId: task.id, key: Date.now() });
    } else if (!done) {
      // التراجع عن الإنجاز يلغي الاحتفال فورًا، مش يفضل «برافو» على مهمة رجعت مفتوحة.
      setCelebration((previous) => (previous?.taskId === task.id ? null : previous));
    }
    onToggleTask(task.id, done);
  };

  return (
    <section className="space-y-5" aria-label={isEn ? 'Daily Routine' : 'الروتين اليومي'}>
      <NourDelightStyles />
      {/* Top Action & Smart Reminders Warm Image Card */}
      <div
        className="image-bg-card rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 space-y-2.5 shadow-sm"
        style={{
          backgroundImage: getCardBackgroundSpec('routine', state.darkMode).backgroundImageCss,
        }}
        aria-label={isEn ? 'Daily Routine Reminders' : 'تذكيرات الروتين اليومي'}
      >
        <div className="image-card-glass-panel rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 text-start">
            <h2 className="image-card-title text-lg sm:text-xl font-extrabold">
              {isEn ? 'Your family routine' : 'روتين الأسرة'}
            </h2>
            <p className="mt-0.5 break-words text-xs font-bold leading-relaxed text-[var(--color-muted)] tabular-nums" role="status">
              {state.tasks.length === 0
                ? isEn
                  ? 'No tasks here yet'
                  : 'لسه مفيش مهام هنا'
                : !nextOpenTask
                ? isEn
                  ? 'No steps left here today 💚'
                  : 'مفيش خطوات باقية هنا النهاردة 💚'
                : isEn
                ? `Next: ${locText(nextOpenTask.name, lang)}${nextOpenTask.time ? ` · ${locText(nextOpenTask.time, lang)}` : ''}`
                : `الخطوة الجاية: ${locText(nextOpenTask.name, lang)}${nextOpenTask.time ? ` · ${locText(nextOpenTask.time, lang)}` : ''}`}
              {todayTasks.length > 0 &&
                (isEn
                  ? ` · Done today: ${doneTodayCount} of ${todayTasks.length}`
                  : ` · خلصتوا النهاردة ${doneTodayCount} من ${todayTasks.length}`)}
            </p>
          </div>
          {state.tasks.length > 0 && (
            <PrimaryCtaButton variant="orange" size="sm" onClick={onOpenAddTask}>
              {isEn ? '+ Add a task' : '+ إضافة مهمة'}
            </PrimaryCtaButton>
          )}
        </div>
        {/* شجرة نمو ونجوم على قد المهام المنجزة فعليًا، من غير أرقام وهمية */}
        <div
          data-testid="routine-growth-tree"
          className="image-card-glass-panel relative rounded-xl p-3 shadow-[0_12px_26px_-18px_rgba(15,23,42,0.45)]"
        >
          {celebration && !filteredTasks.some((t) => t.id === celebration.taskId) && (
            <CelebrationBurst burstKey={celebration.key} />
          )}
          {/* لحظة واحدة فوق الشجرة: احتفال عند الإكمال، وتشجيع هادي غير كده */}
          <NourAgentMoment
            key={celebration ? celebration.key : 'routine-moment'}
            testId="routine-agent-moment"
            className={state.tasks.length > 0 ? 'mb-2.5' : ''}
            size={celebration || allTasksDone ? 44 : 40}
            isEn={isEn}
            mood={celebration || allTasksDone ? 'celebrate' : state.tasks.length === 0 ? 'welcome' : 'idle'}
            textAr={
              celebration
                ? 'برافو! خطوة خلصت'
                : allTasksDone
                  ? 'كل خطوات النهاردة خلصت، برافو عليكم'
                  : state.tasks.length === 0
                    ? 'لسه فاضي هنا، نبدأ بخطوة صغيرة؟'
                    : 'خطوة خطوة، والشجرة بتكبر معاكم'
            }
            textEn={
              celebration
                ? 'Well done! A step is done'
                : allTasksDone
                  ? 'Every step today is done — well done'
                  : state.tasks.length === 0
                    ? 'Nothing here yet — start with one small step?'
                    : 'Step by step, your tree grows with you'
            }
          />
          {todayTasks.length > 0 && (
            <GrowthTree done={doneTodayCount} total={todayTasks.length} isEn={isEn} />
          )}
        </div>
      </div>

      {state.tasks.length > 0 && (
      <SectionToolsDrawer
        language={lang}
        sectionId="routine"
        titleAr="اختيارات العرض"
        titleEn="View options"
        badgeCount={
          (routineReminderFilter !== 'all' ? 1 : 0) +
          (routineCadenceFilter !== 'all' ? 1 : 0) +
          (routineKidFilter !== 'all' ? 1 : 0) +
          (routineStatusFilter !== 'all' ? 1 : 0)
        }
      >
        <div className="space-y-3">
          <button
            type="button"
            onClick={onResetTasks}
            className="min-h-[44px] px-3 py-1 rounded-xl text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
          >
            {isEn ? 'See everything' : 'شوفوا الكل'}
          </button>
          {/* Quick Reminder Status Filter Pills */}
          <div className="rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] p-2.5 space-y-2.5">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label={isEn ? 'Filter by reminder status' : 'اختاروا التذكيرات اللي عايزين تشوفوها'}
            >
              <button
                type="button"
                onClick={() => setRoutineReminderFilter('all')}
                aria-pressed={routineReminderFilter === 'all'}
                className={`min-h-[44px] px-3 py-1 rounded-xl text-xs font-extrabold border transition-all motion-reduce:transition-none duration-300 ease-in-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] ${
                  routineReminderFilter === 'all'
                    ? 'bg-[var(--color-accent)] text-[var(--color-accent-contrast)] border-transparent'
                    : 'border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)]'
                }`}
              >
                {isEn ? `All (${state.tasks.length})` : `الكل (${state.tasks.length})`}
              </button>
              <button
                type="button"
                onClick={() => setRoutineReminderFilter('overdue')}
                aria-pressed={routineReminderFilter === 'overdue'}
                className={`min-h-[44px] px-3 py-1 rounded-xl text-xs font-extrabold border transition-all motion-reduce:transition-none duration-300 ease-in-out tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] ${
                  routineReminderFilter === 'overdue'
                    ? 'bg-red-700 text-white border-red-700'
                    : 'bg-red-50 dark:bg-[#142430] text-red-800 dark:text-rose-300 border-red-200 dark:border-[#1E3646] hover:bg-red-100'
                }`}
              >
                {isEn
                  ? `Overdue (${routineRemindersSummary.overdueCount})`
                  : `فات موعدها (${routineRemindersSummary.overdueCount})`}
              </button>
              <button
                type="button"
                onClick={() => setRoutineReminderFilter('approaching')}
                aria-pressed={routineReminderFilter === 'approaching'}
                className={`min-h-[44px] px-3 py-1 rounded-xl text-xs font-extrabold border transition-all motion-reduce:transition-none duration-300 ease-in-out tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] ${
                  routineReminderFilter === 'approaching'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-amber-50 dark:bg-[#142430] text-amber-900 dark:text-amber-300 border-amber-300 dark:border-[#1E3646] hover:bg-amber-100'
                }`}
              >
                {isEn
                  ? `Approaching (${routineRemindersSummary.approachingCount})`
                  : `اقترب موعدها (${routineRemindersSummary.approachingCount})`}
              </button>
            </div>

            {/* Compact Reminder Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <select
                id="routineLeadWindow"
                aria-label={isEn ? 'Reminder lead time' : 'التنبيه قبل الموعد بقد إيه'}
                value={[30, 60, 90, 120].includes(routineApproachingWindow) ? routineApproachingWindow : 60}
                onChange={(e) => setRoutineApproachingWindow(Number(e.target.value))}
                className="min-h-[44px] rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] px-2.5 py-1.5 text-xs font-bold text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
              >
                <option value={30}>{isEn ? 'Alert 30m before' : 'تنبيه قبل 30 دقيقة'}</option>
                <option value={60}>{isEn ? 'Alert 60m before' : 'تنبيه قبل 60 دقيقة'}</option>
                <option value={90}>{isEn ? 'Alert 90m before' : 'تنبيه قبل 90 دقيقة'}</option>
                <option value={120}>{isEn ? 'Alert 120m before' : 'تنبيه قبل 120 دقيقة'}</option>
              </select>
              <select
                id="routineRefTime"
                aria-label={isEn ? 'Reference time' : 'احسبوا المواعيد على أساس أنهي وقت'}
                value={['live', '07:15', '15:45', '18:20', '20:30'].includes(routineRefTimePreset) ? routineRefTimePreset : 'live'}
                onChange={(e) => setRoutineRefTimePreset(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] px-2.5 py-1.5 text-xs font-bold text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
              >
                <option value="live">{isEn ? 'Current time' : 'الوقت الحالي'}</option>
                <option value="07:15">{isEn ? 'Morning (07:15 AM)' : 'صباحًا (07:15 ص)'}</option>
                <option value="15:45">{isEn ? 'Afternoon (03:45 PM)' : 'عصرًا (03:45 م)'}</option>
                <option value="18:20">{isEn ? 'Evening (06:20 PM)' : 'مساءً (06:20 م)'}</option>
                <option value="20:30">{isEn ? 'Night (08:30 PM)' : 'ليلًا (08:30 م)'}</option>
              </select>
            </div>
          </div>

          {/* Day / Week / Month Tabs & Child/Status Filters inside Section Tools */}
          <div className="rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] p-2.5 space-y-2.5">
            <div
              className="grid grid-cols-2 gap-1.5"
              role="group"
              aria-label={isEn ? 'Routine cadence' : 'عرض المهام حسب الفترة'}
            >
              {[
                { id: 'all', label: isEn ? 'All Periods' : 'كل المواعيد' },
                { id: 'daily', label: isEn ? 'Daily' : 'اليوم' },
                { id: 'weekly', label: isEn ? 'Weekly' : 'الأسبوع' },
                { id: 'monthly', label: isEn ? 'Monthly' : 'الشهر' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRoutineCadenceFilter(tab.id as 'all' | TaskCadence)}
                  aria-pressed={routineCadenceFilter === tab.id}
                  className={`min-h-[44px] px-3 py-1.5 text-xs font-extrabold rounded-xl transition-all motion-reduce:transition-none duration-300 ease-in-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] ${
                    routineCadenceFilter === tab.id
                      ? 'bg-[var(--color-surface)] dark:bg-[#101D26] text-[var(--color-text)] shadow-xs'
                      : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2">
              <select
                id="routineKidFilter"
                aria-label={isEn ? 'Filter by child' : 'اختاروا طفل أو كل الأسرة'}
                value={routineKidFilter}
                onChange={(e) => setRoutineKidFilter(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] px-3 py-2 text-xs font-bold text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
              >
                <option value="all">{isEn ? 'Everyone in the family' : 'كل الأسرة'}</option>
                {state.kids.map((k) => (
                  <option key={k.id} value={String(k.id)}>
                    {locText(k.name, lang)}
                  </option>
                ))}
              </select>
              <select
                id="routineStatusFilter"
                aria-label={isEn ? 'Task status' : 'حالة المهمة'}
                value={routineStatusFilter}
                onChange={(e) => setRoutineStatusFilter(e.target.value as 'all' | 'open' | 'done')}
                className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] px-3 py-2 text-xs font-bold text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
              >
                <option value="all">{isEn ? 'All' : 'الكل'}</option>
                <option value="open">{isEn ? 'Not done yet' : 'لسه ما خلصتش'}</option>
                <option value="done">{isEn ? 'Done' : 'خلصت'}</option>
              </select>
            </div>
          </div>
        </div>
      </SectionToolsDrawer>
      )}

      <div ref={tasksRegionRef} tabIndex={-1} aria-label={isEn ? 'Tasks list' : 'قائمة المهام'} className="rounded-2xl sm:rounded-[22px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-3.5 sm:p-4 soft-card-surface space-y-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]">

        {/* Tasks Grid Cards with Standardized SoftFilledIcon & Visual Reminder Badges */}
        {filteredTasks.length === 0 ? (
          <FriendlyEmptyState
            presence="none"
            id="empty-routine-state"
            iconId="routine"
            tone="teal"
            title={
              state.tasks.length === 0
                ? isEn
                  ? 'No tasks here yet'
                  : 'لسه مفيش مهام هنا'
                : isEn
                ? 'No tasks match these choices'
                : 'مفيش مهام بالاختيارات دي'
            }
            subtitle={
              state.tasks.length === 0
                ? isEn
                  ? 'One small task is enough — the rest can come later.'
                  : 'مهمة واحدة صغيرة تكفي، والباقي ييجي بعدين على مهلكم.'
                : isEn
                ? 'Your tasks are still here — see them all again with one tap.'
                : 'مهامكم لسه موجودة، شوفوها كلها تاني بضغطة واحدة.'
            }
            actionLabel={
              state.tasks.length === 0
                ? isEn
                  ? '+ Add a task'
                  : '+ إضافة مهمة'
                : isEn
                ? 'See all tasks'
                : 'شوفوا كل المهام'
            }
            onAction={
              state.tasks.length === 0
                ? onOpenAddTask
                : () => {
                    setRoutineReminderFilter('all');
                    setRoutineCadenceFilter('all');
                    setRoutineKidFilter('all');
                    setRoutineStatusFilter('all');
                    focusTasksRegion();
                  }
            }
          />
        ) : (
          <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleTasks.map((task) => {
              const assignedKid = task.kidId ? kidMap[String(task.kidId)] : null;
              const reminder = getRoutineTaskReminder(
                task,
                effectiveNowMinutes,
                routineApproachingWindow,
                state.language
              );
              // حالة البطاقة بإنجاز النهاردة الحقيقي، مش done قديم من يوم فات.
              const doneToday = isTaskCompletedOnDate(task, todayISO);
              // الحضور ليومه بس: مهمة أسبوعية/شهرية مش ميعادها النهاردة
              // ما تتعلمش «خلصت النهاردة» من هنا (التراجع عن إنجاز قائم متاح).
              const scheduledToday = isTaskScheduledForDate(task, todayISO);
              const toggleLocked = !scheduledToday && !doneToday;
              const taskTone =
                reminder.status === 'overdue'
                  ? 'rose'
                  : reminder.status === 'approaching'
                  ? 'amber'
                  : doneToday
                  ? 'emerald'
                  : 'teal';

              return (
                <GentleTiltCard key={task.id}>
                  {celebration?.taskId === task.id && (
                    <CelebrationBurst burstKey={celebration.key} />
                  )}
                <MasterPatternCard
                  tone={taskTone}
                  categoryKey="routine"
                  itemIdOrIndex={task.id}
                  darkMode={state.darkMode}
                  topLeftBadge={locText(task.category, lang)}
                  topRightBadge={
                    <span>
                      🕒 {locText(task.time || 'مرن', lang)}
                    </span>
                  }
                  titlePrefixSlot={
                    /* حضور واحد صريح من مربع الإنجاز بس: ضغطة صورة البطاقة ما تبدّلش الحالة بالغلط، والمربع نفسه لازم يستقبل اللمس رغم pointer-events-none حوالين العنوان. */
                    <label className="pointer-events-auto inline-flex items-center justify-center min-w-[44px] min-h-[44px] -m-2 cursor-pointer rounded-xl focus-within:outline-none focus-within:ring-2 focus-within:ring-[#0d9488]">
                      <input
                        type="checkbox"
                        checked={doneToday}
                        disabled={toggleLocked}
                        aria-label={isEn ? `${locText(task.name, lang)} — ${toggleLocked ? 'not scheduled today' : doneToday ? 'done today' : 'not done yet today'}` : `${locText(task.name, lang)} — ${toggleLocked ? 'مش ميعادها النهاردة' : doneToday ? 'خلصت النهاردة' : 'لسه ما خلصتش النهاردة'}`}
                        onChange={(e) => {
                          e.stopPropagation();
                          handleToggleTask(task, e.target.checked);
                        }}
                        className="w-6 h-6 accent-[var(--color-task-accent)] shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                      />
                    </label>
                  }
                  title={
                    <span className={doneToday ? 'line-through opacity-75' : ''}>
                      {locText(task.name, lang)}
                    </span>
                  }
                  metaLeft={
                    <span className="break-words">
                      👶 {assignedKid ? locText(assignedKid.name, lang) : task.kidId ? (isEn ? 'Child not in the list' : 'طفل مش في القائمة') : locText('الأسرة', lang)} ·{' '}
                      {task.cadence === 'monthly'
                        ? nourSafeDayOfMonth(task.dayOfMonth) !== null
                          ? isEn
                            ? `Monthly (Day ${nourSafeDayOfMonth(task.dayOfMonth)})`
                            : `شهري (يوم ${nourSafeDayOfMonth(task.dayOfMonth)})`
                          : isEn
                            ? 'Monthly'
                            : 'شهري'
                        : task.cadence === 'weekly'
                        ? isEn
                          ? 'Weekly'
                          : 'أسبوعي'
                        : isEn
                        ? 'Daily'
                        : 'يومي'}
                    </span>
                  }
                  metaRightAction={renderReminderBadge(reminder)}
                  footerRight={
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`${isEn ? 'Edit task' : 'تعديل المهمة'} ${locText(task.name, lang)}`}
                        onClick={() => { setConfirmDeleteTaskId(null); onOpenEditTask(task); }}
                        className="min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] transition-all motion-reduce:transition-none duration-200 ease-in-out motion-safe:active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
                      >
                        {isEn ? 'Edit' : 'تعديل'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmDeleteTaskId !== task.id) {
                            setConfirmDeleteTaskId(task.id);
                            return;
                          }
                          setConfirmDeleteTaskId(null);
                          onDeleteTask(task.id);
                          focusTasksRegion();
                        }}
                        onBlur={() => {
                          if (confirmDeleteTaskId === task.id) setConfirmDeleteTaskId(null);
                        }}
                        aria-label={
                          confirmDeleteTaskId === task.id
                            ? isEn
                              ? `Tap again to delete ${locText(task.name, lang)}`
                              : `اضغطوا تاني لحذف ${locText(task.name, lang)}`
                            : `${isEn ? 'Delete task' : 'حذف المهمة'} ${locText(task.name, lang)}`
                        }
                        className={`min-h-[44px] min-w-[44px] px-3 py-1.5 rounded-xl text-sm font-bold border transition-all motion-reduce:transition-none duration-200 ease-in-out motion-safe:active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d] ${
                          confirmDeleteTaskId === task.id
                            ? 'border-red-600 bg-red-600 text-white'
                            : 'border-red-200 dark:border-[#1E3646] bg-white dark:bg-[#142430] text-red-700 dark:text-rose-400'
                        }`}
                      >
                        {confirmDeleteTaskId === task.id ? (isEn ? 'Delete?' : 'حذف؟') : '×'}
                      </button>
                    </div>
                  }
                />
                </GentleTiltCard>
              );
            })}
          </div>
          {taskWindow.hidden > 0 && (
            <button
              type="button"
              onClick={() => { setVisibleTaskCount(taskWindow.nextVisible); if (taskWindow.nextVisible >= sortedFilteredTasks.length) focusTasksRegion(); }}
              className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] px-3 text-xs font-extrabold text-[#0d9488] dark:text-[#2DD4BF] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
            >
              {isEn ? `Show more tasks (${taskWindow.hidden} hidden)` : `عرض مهام أكتر (${taskWindow.hidden} مخفية)`}
            </button>
          )}
          </>
        )}
      </div>
    </section>
  );
};
