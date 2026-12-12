import React, { useMemo, useRef, useState } from 'react';
import {
  CHILD_COLOR_PALETTE_ORDER,
  CHILD_VISUAL_IDENTITY_THEMES,
  ChildColorThemeId,
  ChildProfile,
  FamilySpaceState,
  LanguageCode,
  VoiceVaultMoment,
  calculateChildAge,
  dateLocalISO,
  getChildVisualIdentitySpec,
  isTaskCompletedOnDate,
  isTaskScheduledForDate,
  locText,
  resolveChildColorTheme,
} from '../domain/familySpaceCore';
import { getCardBackgroundSpec } from '../domain/cardBackgrounds';
import {
  FriendlyEmptyState,
  MasterPatternCard,
  PrimaryCtaButton,
  StarOfTheDayCrownBadge,
} from '../components/DesignSystem';
import { ThreeDChildAvatar, ThreeDIcon } from '../components/ThreeDVisuals';
import { ChildGrowthChart } from '../components/ChildGrowthChart';
import { ChildLifeTimelinePanel } from './ChildLifeTimelinePanel';
import { NourAgentMoment, nourFocusSoon, nourFormatGrowthMeasurement, nourListWindow, nourSafeGrowthMeasurement } from './NourDailyDelight';

export interface ChildrenProfilesSectionProps {
  state: FamilySpaceState;
  lang: LanguageCode;
  onOpenAddChild: () => void;
  onOpenEditChild: (kid: ChildProfile) => void;
  onConfirmDeleteChild: (kidId: number) => void;
  onChangeChildColorTheme?: (kidId: number, colorTheme: ChildColorThemeId) => void;
  onAddVoiceMoment?: (kidId: number, moment: VoiceVaultMoment) => void;
  onShowToast?: (msg: string) => void;
}

export const ChildrenProfilesSection: React.FC<ChildrenProfilesSectionProps> = ({
  state,
  lang,
  onOpenAddChild,
  onOpenEditChild,
  onConfirmDeleteChild,
  onChangeChildColorTheme,
}) => {
  const isEn = lang === 'en';
  const [growthOpen, setGrowthOpen] = useState(false);
  // حد عرض للأطفال: أول دفعة بطاقات وحكايات، والباقي بعدد مخفي صريح.
  const [visibleKidCount, setVisibleKidCount] = useState(12);
  const kidWindow = nourListWindow(state.kids.length, visibleKidCount, 12);
  const visibleKids = state.kids.slice(0, kidWindow.shown);
  const sectionRef = useRef<HTMLElement | null>(null);
  // نجمة اليوم بعدّ واحد لكل الأطفال، مش مسح مهام كامل لكل بطاقة.
  // مفتاح اليوم في الاعتماد: بعد نص الليل النجمة ما تفضلش بتاعة إمبارح.
  const todayISO = dateLocalISO(new Date());
  // كأب داخل بسرعة: عايز أعرف «لسه إيه النهاردة؟» من غير ما أفتح كل بطاقة.
  // بنعدّ المجدول والمنجز الحقيقيين للنهاردة بس، من غير أي تقدير.
  const todayByKid = useMemo(() => {
    const counts = new Map<number, { scheduled: number; done: number }>();
    for (const task of state.tasks) {
      if (task.kidId == null || !isTaskScheduledForDate(task, todayISO)) continue;
      const entry = counts.get(Number(task.kidId)) || { scheduled: 0, done: 0 };
      entry.scheduled += 1;
      if (isTaskCompletedOnDate(task, todayISO)) entry.done += 1;
      counts.set(Number(task.kidId), entry);
    }
    return counts;
  }, [state.tasks, todayISO]);
  const hasRecordedGrowth = state.kids.some(
    (kid) =>
      nourSafeGrowthMeasurement(kid.growthHeightCm, 'heightCm') !== null ||
      nourSafeGrowthMeasurement(kid.growthWeightKg, 'weightKg') !== null,
  );

  return (
    <section ref={sectionRef} tabIndex={-1} className="space-y-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] rounded-2xl" aria-label={isEn ? 'Your children and their growth' : 'أطفالك ونموهم'}>
      <div
        style={{ backgroundImage: getCardBackgroundSpec('children', state.darkMode).backgroundImageCss }}
        className="image-bg-card rounded-2xl sm:rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
      >
        <div>
          <h2 className="image-card-title text-lg sm:text-xl font-extrabold leading-snug">
            {isEn ? 'Your children & their growth' : 'أطفالك ونموهم'}
          </h2>
        </div>
        {state.kids.length > 0 && (
          <PrimaryCtaButton variant="teal" size="sm" onClick={onOpenAddChild}>
            {isEn ? '+ Add a child' : '+ إضافة طفل'}
          </PrimaryCtaButton>
        )}
      </div>


      {/* لحظة واحدة للأطفال والنمو، من غير قيم مخترعة */}
      <NourAgentMoment
        testId="children-agent-moment"
        size={40}
        isEn={isEn}
        mood={state.kids.length === 0 ? 'welcome' : 'idle'}
        textAr={
          state.kids.length === 0
            ? 'أهلًا بيكم، نبدأ بأول طفل؟'
            : hasRecordedGrowth
              ? state.kids.length === 1
                ? `كل قياس متسجل بيحكي حكاية نمو ${locText(state.kids[0].name, lang)}`
                : 'كل قياس متسجل بيحكي حكاية نمو'
              : 'لسه هنسجل أول قياس، على مهلنا خالص'
        }
        textEn={
          state.kids.length === 0
            ? 'Welcome — shall we start with your first child?'
            : hasRecordedGrowth
              ? state.kids.length === 1
                ? `Every recorded measure tells ${locText(state.kids[0].name, lang)}’s growth story`
                : 'Every recorded measure tells a growth story'
              : 'No measure recorded yet — no rush at all'
        }
      />

      {state.kids.length === 0 ? (
        <FriendlyEmptyState
          presence="none"
          id="empty-children-state"
          iconId="children"
          tone="teal"
          title={isEn ? 'No children here yet' : 'لسه مفيش أطفال هنا'}
          subtitle={
            isEn
              ? 'Add your first child, and their day will come together here.'
              : 'أضيفوا أول طفل، ويومه هيتجمع هنا.'
          }
          actionLabel={isEn ? '+ Add a child' : '+ إضافة طفل'}
          onAction={onOpenAddChild}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleKids.map((kid) => {
            const ageInfo = calculateChildAge(kid.birth, state.language);
            const displayKidName = locText(kid.name, lang);
            const resolvedColorId = resolveChildColorTheme(kid, state.kids);
            const visualSpec = getChildVisualIdentitySpec(resolvedColorId);
            const cardTone = visualSpec.cardTone;

            // نجمة اليوم بإنجاز النهاردة الحقيقي بس: مهمة مجدولة النهاردة
            // وخلصت النهاردة، مش done قديم شايل من يوم فات.
            const kidToday = todayByKid.get(kid.id) || { scheduled: 0, done: 0 };
            const kidDoneTasksCount = kidToday.done;
            const kidRemainingToday = Math.max(0, kidToday.scheduled - kidToday.done);
            const todayNextStep = kidToday.scheduled === 0
              ? (isEn ? 'No tasks scheduled today' : 'مفيش مهام مجدولة النهاردة')
              : kidRemainingToday === 0
                ? (isEn ? `All ${kidToday.scheduled} of today’s tasks are done 🎉` : `خلصت مهام النهاردة كلها (${kidToday.scheduled}) 🎉`)
                : (isEn ? `${kidRemainingToday} of ${kidToday.scheduled} tasks left today` : `لسه ${kidRemainingToday} من ${kidToday.scheduled} مهمة النهاردة`);
            const safeHeightCm = nourFormatGrowthMeasurement(kid.growthHeightCm, 'heightCm');
            const safeWeightKg = nourFormatGrowthMeasurement(kid.growthWeightKg, 'weightKg');

            return (
              <MasterPatternCard
                key={kid.id}
                tone={cardTone}
                categoryKey="children"
                itemIdOrIndex={kid.id}
                darkMode={state.darkMode}
                onThumbnailClick={() => onOpenEditChild(kid)}
                topLeftBadge={ageInfo.label}
                topRightBadge={
                  kidDoneTasksCount > 0 ? (
                    <StarOfTheDayCrownBadge
                      language={lang}
                      completedCount={kidDoneTasksCount}
                    />
                  ) : undefined
                }
                titlePrefixSlot={
                  <ThreeDChildAvatar
                    name={displayKidName}
                    gender={kid.gender}
                    stageCode={ageInfo.stageCode}
                    accessoryTheme={kid.avatarTheme || 'astronaut'}
                    photoDataUrl={kid.photoDataUrl}
                    useIllustratedAvatar={kid.useIllustratedAvatar}
                    size="sm"
                  />
                }
                title={displayKidName}
                metaLeft={
                  <span className="inline-flex items-center gap-1.5">
                    <ThreeDIcon id="health" size={14} />
                    <span>{ageInfo.stageTitle}</span>
                  </span>
                }
                bodyContent={
                  <details className="group">
                    <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-1 text-xs font-extrabold text-[#0d9488] dark:text-[#2DD4BF] [&::-webkit-details-marker]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]">
                      <span>{isEn ? 'More about them' : 'تفاصيل أكتر'} · {todayNextStep}</span>
                      <span className="transition-transform motion-reduce:transition-none group-open:rotate-180" aria-hidden="true">⌄</span>
                    </summary>
                    <div className="space-y-3 pt-1">
                    <p role="status" className="rounded-xl border border-[#0d9488]/25 bg-[#e6f4f1] dark:border-[#0d9488]/35 dark:bg-[#142430] px-3 py-2 text-xs font-extrabold leading-relaxed text-[#134e4a] dark:text-[#99f6e4]">
                      {isEn ? 'Next step today: ' : 'خطوة النهاردة: '}{todayNextStep}
                      {kidToday.scheduled === 0 && (isEn ? ' — add one from the routine when you are ready.' : ' — زوّدوا واحدة من الروتين وقت ما تحبوا.')}
                    </p>
                    {/* Dedicated Color Identity Selector */}
                    <div className="rounded-xl bg-white/85 dark:bg-[#142430] border border-white dark:border-[#1E3646] p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
                        {isEn ? 'Child color:' : 'لون الطفل:'}{' '}
                        <span className="text-[var(--color-muted)] dark:text-[#94A3B8]">
                          {isEn ? visualSpec.labelEn : visualSpec.labelAr}
                        </span>
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={isEn ? `Color for ${displayKidName}` : `لون ${displayKidName}`}>
                        {CHILD_COLOR_PALETTE_ORDER.map((colorId) => {
                          const cSpec = CHILD_VISUAL_IDENTITY_THEMES[colorId];
                          const isSelectedColor = resolvedColorId === colorId;
                          return (
                            <button
                              key={colorId}
                              type="button"
                              data-testid={`child-color-swatch-${kid.id}-${colorId}`}
                              aria-label={
                                isEn
                                  ? `Set ${displayKidName} color to ${cSpec.labelEn}`
                                  : `تغيير لون ${displayKidName} إلى ${cSpec.labelAr}`
                              }
                              aria-pressed={isSelectedColor}
                              disabled={!onChangeChildColorTheme}
                              onClick={() => onChangeChildColorTheme?.(kid.id, colorId)}
                              className="grid h-11 w-11 shrink-0 place-items-center rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                            >
                              <span
                                aria-hidden="true"
                                style={{ backgroundColor: cSpec.swatchHex }}
                                className={`h-6 w-6 rounded-full border-2 transition-transform motion-reduce:transition-none ${
                                  isSelectedColor
                                    ? 'border-slate-900 dark:border-white scale-110 ring-2 ring-offset-1 ring-slate-400'
                                    : 'border-white/80 opacity-80'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Stage & Health Compact Card */}
                    <div className="rounded-xl bg-white/85 dark:bg-[#142430] border border-white dark:border-[#1E3646] p-3 text-xs font-semibold text-[var(--color-muted)] dark:text-[#94A3B8] leading-relaxed break-words">
                      <div className="font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] mb-1">
                        {isEn ? 'Interests:' : 'الحاجات اللي بيحبها:'}
                      </div>
                      {kid.interests
                        ? locText(kid.interests, lang)
                        : isEn
                        ? 'Nothing added yet — edit the profile to add what they love.'
                        : 'لسه ما اتضافتش — عدّلوا الملف وأضيفوا اللي بيحبه.'}
                    </div>
                    </div>
                  </details>
                }
                footerLeft={
                  <span dir="ltr" className="text-xs sm:text-sm font-extrabold text-emerald-900 dark:text-[#A5F3FC] tabular-nums">
                    {safeHeightCm !== null ? `${safeHeightCm} ${isEn ? 'cm' : 'سم'}` : ''}
                    {safeHeightCm !== null && safeWeightKg !== null ? ' · ' : ''}
                    {safeWeightKg !== null ? `${safeWeightKg} ${isEn ? 'kg' : 'كجم'}` : ''}
                    {safeHeightCm === null && safeWeightKg === null && (
                      <span dir={isEn ? 'ltr' : 'rtl'} className="text-xs font-bold text-[var(--color-muted)] dark:text-[#94A3B8]">
                        {isEn ? 'Height & weight not recorded yet' : 'لسه ما اتسجلش الطول والوزن'}
                      </span>
                    )}
                  </span>
                }
                footerRight={
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-label={isEn ? `Edit ${displayKidName}` : `تعديل ${displayKidName}`}
                      onClick={() => onOpenEditChild(kid)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] shadow-2xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
                    >
                      {isEn ? 'Edit' : 'تعديل'}
                    </button>
                    <button
                      type="button"
                      aria-label={isEn ? `Delete ${displayKidName}` : `حذف ${displayKidName}`}
                      onClick={() => onConfirmDeleteChild(kid.id)}
                      className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#142430] text-red-700 dark:text-red-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d]"
                    >
                      {isEn ? 'Delete' : 'حذف'}
                    </button>
                  </div>
                }
              />
            );
          })}
        </div>
      )}

      {kidWindow.hidden > 0 && (
        <button
          type="button"
          onClick={() => { setVisibleKidCount(kidWindow.nextVisible); if (kidWindow.nextVisible >= state.kids.length) nourFocusSoon(() => sectionRef.current); }}
          className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] px-3 text-xs font-extrabold text-[#0d9488] dark:text-[#2DD4BF] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
        >
          {isEn ? `Show more children (${kidWindow.hidden} hidden)` : `عرض أطفال أكتر (${kidWindow.hidden} مخفيين)`}
        </button>
      )}

      {/* Interactive Recharts Growth Visualization (Height & Weight over Time) */}
      {state.kids.length > 0 && (
        <details open={growthOpen} onToggle={(event) => setGrowthOpen(event.currentTarget.open)} className="group rounded-[20px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26]">
          <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] [&::-webkit-details-marker]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] rounded-[20px]">
            <span>{isEn ? 'Growth over time' : 'نموهم مع الوقت'}</span>
            <span className="text-[var(--color-muted)] transition-transform motion-reduce:transition-none group-open:rotate-180" aria-hidden="true">⌄</span>
          </summary>
          {growthOpen && (
          <div className="px-2 pb-2">
            <ChildGrowthChart
              kids={state.kids}
              language={lang}
              darkMode={Boolean(state.darkMode)}
              onEditChildGrowth={onOpenEditChild}
            />
          </div>
          )}
        </details>
      )}

      {/* حكاية كل طفل بفتحة واحدة بس: اللوحة نفسها قابلة للطي وبتتحمل عند الفتح */}
      {visibleKids.map((kid) => (
        <ChildLifeTimelinePanel
          key={kid.id}
          childId={kid.remoteId}
          childName={locText(kid.name, lang)}
          profileInterests={locText(kid.interests || '', lang)}
          lang={lang}
        />
      ))}
    </section>
  );
};
