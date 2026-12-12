import React from 'react';
import {
  CHILD_COLOR_PALETTE_ORDER,
  CHILD_VISUAL_IDENTITY_THEMES,
  ChildColorThemeId,
  ChildProfile,
  FamilySpaceState,
  LanguageCode,
  VoiceVaultMoment,
  calculateChildAge,
  getChildVisualIdentitySpec,
  locText,
  resolveChildColorTheme,
} from '../domain/familySpaceCore';
import { AVATAR_ACCESSORY_THEMES } from '../domain/assetManifest3D';
import { getCardBackgroundSpec } from '../domain/cardBackgrounds';
import {
  MasterPatternCard,
  PrimaryCtaButton,
  StarOfTheDayCrownBadge,
} from '../components/DesignSystem';
import { ThreeDChildAvatar, ThreeDIcon } from '../components/ThreeDVisuals';
import { ChildGrowthChart } from '../components/ChildGrowthChart';
import { ChildLifeTimelinePanel } from './ChildLifeTimelinePanel';
import { SectionToolsDrawer } from '../components/SectionToolsDrawer';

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

  return (
    <section className="space-y-4" aria-label={isEn ? 'Your children and their growth' : 'أطفالك ونموهم'}>
      <div
        style={{ backgroundImage: getCardBackgroundSpec('children', state.darkMode).backgroundImageCss }}
        className="image-bg-card rounded-2xl sm:rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="image-card-badge px-2.5 py-0.5 rounded-full text-xs font-extrabold">
              {isEn ? 'All in one place' : 'كل حاجة في مكان واحد'}
            </span>
          </div>
          <h2 className="image-card-title text-base sm:text-lg font-extrabold leading-snug">
            {isEn ? 'Your children & their growth' : 'أطفالك ونموهم'}
          </h2>
        </div>
        <PrimaryCtaButton variant="teal" size="sm" onClick={onOpenAddChild}>
          {isEn ? '+ Add a child' : '+ إضافة طفل'}
        </PrimaryCtaButton>
      </div>

      <SectionToolsDrawer
        language={lang}
        sectionId="children"
        titleAr="أدوات ملفات الأطفال"
        titleEn="Children tools"
        badgeCount={state.kids.length}
        quickActions={[
          {
            id: 'add-child',
            icon: '➕',
            labelAr: '+ إضافة طفل',
            labelEn: '+ Add Child',
            onClick: onOpenAddChild,
          },
          ...state.kids.map((kid) => ({
            id: `edit-kid-${kid.id}`,
            icon: kid.gender === 'girl' ? '👧' : '👦',
            labelAr: `ملف ${locText(kid.name, 'ar')}`,
            labelEn: `${locText(kid.name, 'en')} Profile`,
            onClick: () => onOpenEditChild(kid),
          })),
        ]}
      />

      {/* Interactive Recharts Growth Visualization (Height & Weight over Time) */}
      {state.kids.length > 0 && (
        <ChildGrowthChart
          kids={state.kids}
          language={lang}
          darkMode={Boolean(state.darkMode)}
          onEditChildGrowth={onOpenEditChild}
        />
      )}

      {state.kids.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--color-border)] dark:border-[#1E3646] p-6 text-center space-y-3">
          <p className="text-sm sm:text-base font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
            {isEn ? 'No children here yet' : 'لسه مفيش أطفال هنا'}
          </p>
          <p className="text-xs sm:text-sm font-semibold text-[var(--color-muted)]">
            {isEn
              ? 'Start with one step: add your first child, and their day will come together here.'
              : 'ابدأوا بخطوة واحدة: أضيفوا أول طفل، ويومه هيتجمع هنا.'}
          </p>
          <PrimaryCtaButton variant="teal" size="sm" onClick={onOpenAddChild}>
            {isEn ? '+ Add a child' : '+ إضافة طفل'}
          </PrimaryCtaButton>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {state.kids.map((kid) => {
            const ageInfo = calculateChildAge(kid.birth, state.language);
            const kidTasksCount = state.tasks.filter((tItem) => Number(tItem.kidId) === kid.id).length;
            const kidEventsCount = state.events.filter((ev) => Number(ev.childId) === kid.id).length;
            const kidWishesCount = state.wishes.filter((w) => Number(w.kid) === kid.id).length;
            const themeObj =
              AVATAR_ACCESSORY_THEMES.find((th) => th.id === kid.avatarTheme) ||
              AVATAR_ACCESSORY_THEMES[0];
            const displayKidName = locText(kid.name, lang);
            const resolvedColorId = resolveChildColorTheme(kid, state.kids);
            const visualSpec = getChildVisualIdentitySpec(resolvedColorId);
            const cardTone = visualSpec.cardTone;

            const kidDoneTasksCount = state.tasks.filter(
              (tItem) => tItem.done && Number(tItem.kidId) === kid.id
            ).length;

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
                  <StarOfTheDayCrownBadge
                    language={lang}
                    completedCount={kidDoneTasksCount}
                  />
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
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <ThreeDIcon id="health" size={14} />
                    <span>{ageInfo.stageTitle}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {kid.photoDataUrl && !kid.useIllustratedAvatar
                        ? isEn
                          ? '📸 Real Photo'
                          : '📸 صورة حقيقية'
                        : isEn
                        ? `✨ ${themeObj.labelEn}`
                        : `✨ ${themeObj.labelAr}`}
                    </span>
                  </span>
                }
                bodyContent={
                  <div className="space-y-3">
                    {/* Compact Visual Tags for Growth & Linked Counts */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl bg-white/85 dark:bg-[#142430] border border-white dark:border-[#1E3646] p-2 text-center">
                        <div className="text-xs font-bold text-[var(--color-muted)] dark:text-[#94A3B8]">
                          {isEn ? 'Routine' : 'الروتين'}
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] tabular-nums">
                          {kidTasksCount} {isEn ? 'tasks' : 'مهام'}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/85 dark:bg-[#142430] border border-white dark:border-[#1E3646] p-2 text-center">
                        <div className="text-xs font-bold text-[var(--color-muted)] dark:text-[#94A3B8]">
                          {isEn ? 'Events' : 'المواعيد'}
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] tabular-nums">
                          {kidEventsCount} {isEn ? 'events' : 'موعد'}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/85 dark:bg-[#142430] border border-white dark:border-[#1E3646] p-2 text-center">
                        <div className="text-xs font-bold text-[var(--color-muted)] dark:text-[#94A3B8]">
                          {isEn ? 'Wishes' : 'الأمنيات'}
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] tabular-nums">
                          {kidWishesCount} {isEn ? 'wishes' : 'أمنية'}
                        </div>
                      </div>
                    </div>

                    {/* Dedicated Color Identity Selector */}
                    <div className="rounded-xl bg-white/85 dark:bg-[#142430] border border-white dark:border-[#1E3646] p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
                        {isEn ? 'Child color:' : 'لون الطفل:'}{' '}
                        <span className="text-[var(--color-muted)] dark:text-[#94A3B8]">
                          {isEn ? visualSpec.labelEn : visualSpec.labelAr}
                        </span>
                      </span>
                      <div className="flex items-center gap-1.5">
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
                              onClick={() => onChangeChildColorTheme?.(kid.id, colorId)}
                              className="grid h-11 w-11 shrink-0 place-items-center rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                            >
                              <span
                                aria-hidden="true"
                                style={{ backgroundColor: cSpec.swatchHex }}
                                className={`h-6 w-6 rounded-full border-2 transition-transform ${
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
                        ? 'Nothing added yet'
                        : 'لسه ما اتضافتش'}{' '}
                      · {isEn ? 'Vaccinations:' : 'التطعيمات:'}{' '}
                      {kid.vaccinationsNote
                        ? locText(kid.vaccinationsNote, lang)
                        : isEn
                        ? 'Not recorded yet'
                        : 'لسه ما اتسجلتش'}
                    </div>
                  </div>
                }
                footerLeft={
                  <span dir="ltr" className="text-xs sm:text-sm font-extrabold text-emerald-900 dark:text-[#A5F3FC] tabular-nums">
                    {kid.growthHeightCm ? `${kid.growthHeightCm} ${isEn ? 'cm' : 'سم'}` : ''}
                    {kid.growthHeightCm && kid.growthWeightKg ? ' · ' : ''}
                    {kid.growthWeightKg ? `${kid.growthWeightKg} ${isEn ? 'kg' : 'كجم'}` : ''}
                  </span>
                }
                footerRight={
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenEditChild(kid)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] shadow-2xs cursor-pointer"
                    >
                      {isEn ? 'Edit' : 'تعديل'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onConfirmDeleteChild(kid.id)}
                      className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#142430] text-red-700 dark:text-red-300 cursor-pointer"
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

      {state.kids.map((kid) => (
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
