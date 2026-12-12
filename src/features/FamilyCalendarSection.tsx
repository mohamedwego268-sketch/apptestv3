import React from 'react';
import {
  CalendarDisplayMode,
  CalendarEvent,
  ChildProfile,
  FamilySpaceState,
  LanguageCode,
  formatGregorianAndHijri,
  locText,
} from '../domain/familySpaceCore';
import { getCardBackgroundSpec } from '../domain/cardBackgrounds';
import {
  FriendlyEmptyState,
  MasterPatternCard,
  PrimaryCtaButton,
  SoftFilledIcon,
  UnifiedBadge,
} from '../components/DesignSystem';
import { SectionToolsDrawer } from '../components/SectionToolsDrawer';

export interface FamilyCalendarSectionProps {
  state: FamilySpaceState;
  lang: LanguageCode;
  todayFormattedCombined: string;
  eventFrom: string;
  setEventFrom: (val: string) => void;
  eventTo: string;
  setEventTo: (val: string) => void;
  isEventRangeReversed: boolean;
  filteredEvents: CalendarEvent[];
  kidMap: Record<string, ChildProfile>;
  onSetEventRange: (days: number) => void;
  onChangeCalendarMode: (mode: CalendarDisplayMode) => void;
  onOpenAddEvent: () => void;
  onOpenEditEvent: (ev: CalendarEvent) => void;
  onDeleteEvent: (id: number) => void;
}

export const FamilyCalendarSection: React.FC<FamilyCalendarSectionProps> = ({
  state,
  lang,
  todayFormattedCombined,
  eventFrom,
  setEventFrom,
  eventTo,
  setEventTo,
  isEventRangeReversed,
  filteredEvents,
  kidMap,
  onSetEventRange,
  onChangeCalendarMode,
  onOpenAddEvent,
  onOpenEditEvent,
  onDeleteEvent,
}) => {
  const isEn = lang === 'en';
  const todayISO = (() => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  })();
  const nextEvent = state.events
    .filter((ev) => ev.date >= todayISO)
    .slice()
    .sort((a, b) => `${a.date} ${a.time || ''}`.localeCompare(`${b.date} ${b.time || ''}`))[0];

  return (
    <section className="space-y-5" aria-label={isEn ? 'Family appointments' : 'مواعيد الأسرة'}>
      <div
        style={{ backgroundImage: getCardBackgroundSpec('calendar', state.darkMode).backgroundImageCss }}
        className="image-bg-card rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 shadow-sm"
      >
        <div className="image-card-glass-panel rounded-xl p-3 flex-1 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 text-start">
            <h2 className="image-card-title text-lg sm:text-xl font-extrabold leading-snug">
              {isEn ? 'Family appointments' : 'مواعيد الأسرة'}
            </h2>
            <p className="mt-0.5 break-words text-xs font-bold leading-relaxed text-[var(--color-muted)] tabular-nums">
              {todayFormattedCombined}
              {nextEvent
                ? isEn
                  ? ` · Next: ${locText(nextEvent.title, lang)} · ${nextEvent.date}${nextEvent.time ? ` · ${locText(nextEvent.time, lang)}` : ''}`
                  : ` · أقرب موعد: ${locText(nextEvent.title, lang)} · ${nextEvent.date}${nextEvent.time ? ` · ${locText(nextEvent.time, lang)}` : ''}`
                : state.events.length > 0
                ? isEn
                  ? ' · Nothing coming up — all calm 💚'
                  : ' · مفيش مواعيد جاية، الدنيا هادية 💚'
                : ''}
            </p>
          </div>
          {state.events.length > 0 && (
            <PrimaryCtaButton variant="teal" size="sm" onClick={onOpenAddEvent}>
              {isEn ? '+ Add an appointment' : '+ إضافة موعد'}
            </PrimaryCtaButton>
          )}
        </div>
      </div>

      {state.events.length > 0 && (
      <SectionToolsDrawer language={lang} sectionId="calendar" titleAr="اختيارات العرض" titleEn="View options">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--color-border)] dark:border-[#1E3646]">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSetEventRange(0)}
              className="min-h-[44px] px-2.5 py-1 rounded-lg text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] transition-all cursor-pointer"
            >
              {isEn ? 'Today' : 'اليوم'}
            </button>
            <button
              type="button"
              onClick={() => onSetEventRange(7)}
              className="min-h-[44px] px-2.5 py-1 rounded-lg text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] transition-all cursor-pointer"
            >
              {isEn ? 'Next 7 days' : 'الـ7 أيام الجايين'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEventFrom('');
                setEventTo('');
              }}
              className="min-h-[44px] px-2.5 py-1 rounded-lg text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#142430] text-[var(--color-text)] transition-all cursor-pointer"
            >
              {isEn ? `All Events (${state.events.length})` : `كل المواعيد (${state.events.length})`}
            </button>
          </div>

          <div
            className="flex flex-wrap items-center gap-1 bg-[var(--color-control-muted)] dark:bg-[#142430] p-0.5 rounded-lg border border-transparent dark:border-[#1E3646]"
            role="group"
            aria-label={isEn ? 'Date display mode' : 'عرض التاريخ'}
          >
            {[
              { id: 'both', label: isEn ? 'Gregorian & Hijri' : 'الميلادي والهجري' },
              { id: 'gregorian', label: isEn ? 'Gregorian' : 'الميلادي' },
              { id: 'hijri', label: isEn ? 'Hijri' : 'الهجري' },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => onChangeCalendarMode(mode.id as CalendarDisplayMode)}
                aria-pressed={state.calendarMode === mode.id}
                className={`min-h-[44px] px-2.5 py-1 text-xs font-extrabold rounded-md transition-all cursor-pointer ${
                  state.calendarMode === mode.id
                    ? 'bg-[var(--color-surface)] dark:bg-[#101D26] text-[var(--color-text)] shadow-2xs'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {/* Date Range Filter */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="eventFrom" className="block text-xs font-bold text-[var(--color-muted)] mb-1">
              {isEn ? 'From Date' : 'من تاريخ'}
            </label>
            <input
              id="eventFrom"
              type="date"
              value={eventFrom}
              onChange={(e) => setEventFrom(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 py-2 text-sm text-[var(--color-text)]"
            />
          </div>
          <div>
            <label htmlFor="eventTo" className="block text-xs font-bold text-[var(--color-muted)] mb-1">
              {isEn ? 'To Date' : 'إلى تاريخ'}
            </label>
            <input
              id="eventTo"
              type="date"
              value={eventTo}
              onChange={(e) => setEventTo(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 py-2 text-sm text-[var(--color-text)]"
            />
          </div>
        </div>

        </SectionToolsDrawer>
      )}

      <div className="rounded-2xl sm:rounded-[22px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-3.5 sm:p-4 soft-card-surface space-y-3.5">
        {/* Events Grid Cards with Standardized SoftFilledIcon & UnifiedBadge */}
        {isEventRangeReversed ? (
          <div
            className="rounded-2xl border border-dashed border-amber-400 dark:border-[#1E3646] bg-amber-50 dark:bg-[#142430] p-5 text-center text-xs font-bold text-amber-900 dark:text-[#FDBA74]"
            role="status"
          >
            {isEn
              ? 'The first date is after the second. Swap them to see your appointments.'
              : 'التاريخ الأول بعد التاني. بدّلوهم عشان تشوفوا المواعيد.'}
          </div>
        ) : filteredEvents.length === 0 ? (
          <FriendlyEmptyState
            id="empty-calendar-state"
            iconId="calendar"
            tone="sky"
            title={
              state.events.length === 0
                ? isEn
                  ? 'No appointments here yet'
                  : 'لسه مفيش مواعيد هنا'
                : isEn
                ? 'No appointments in this period'
                : 'مفيش مواعيد في الفترة دي'
            }
            subtitle={
              state.events.length === 0
                ? isEn
                  ? 'Start with one appointment, and it will show up here for the whole family.'
                  : 'ابدأوا بموعد واحد، وهيظهر هنا للأسرة كلها.'
                : isEn
                ? 'Your appointments are still here — see them all again with one tap.'
                : 'مواعيدكم لسه موجودة، شوفوها كلها تاني بضغطة واحدة.'
            }
            actionLabel={
              state.events.length === 0
                ? isEn
                  ? '+ Add an appointment'
                  : '+ إضافة موعد'
                : isEn
                ? 'See all appointments'
                : 'شوفوا كل المواعيد'
            }
            onAction={
              state.events.length === 0
                ? onOpenAddEvent
                : () => {
                    setEventFrom('');
                    setEventTo('');
                  }
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredEvents.map((ev) => {
              const assignedKid = ev.childId ? kidMap[String(ev.childId)] : null;
              const formattedDate = formatGregorianAndHijri(
                ev.date,
                state.country,
                state.language,
                state.calendarMode
              );
              const isMedical = ev.type === 'موعد طبي' || ev.type === 'تطعيم';
              const iconId = isMedical ? 'health' : ev.type === 'عيد ميلاد' ? 'wishes' : 'calendar';

              return (
                <MasterPatternCard
                  key={ev.id}
                  tone={isMedical ? 'emerald' : 'sky'}
                  categoryKey={isMedical ? 'medical' : 'calendar'}
                  itemIdOrIndex={ev.id}
                  darkMode={state.darkMode}
                  onThumbnailClick={() => onOpenEditEvent(ev)}
                  topLeftBadge={locText(ev.type, lang)}
                  titlePrefixSlot={<SoftFilledIcon id={iconId} size={18} />}
                  title={locText(ev.title, lang)}
                  metaLeft={
                    <span>
                      🗓️ {formattedDate.combined}
                      {ev.time ? ` · ${locText(ev.time, lang)}` : ''}
                    </span>
                  }
                  metaRightAction={
                    <UnifiedBadge tone="teal" iconId={assignedKid ? 'children' : 'family'}>
                      {assignedKid ? locText(assignedKid.name, lang) : locText('الأسرة', lang)}
                    </UnifiedBadge>
                  }
                  footerRight={
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenEditEvent(ev)}
                        className="min-h-[44px] px-2.5 py-1 rounded-xl text-xs font-bold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] transition-all duration-300 ease-in-out active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
                      >
                        {isEn ? 'Edit' : 'تعديل'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEvent(ev.id)}
                        aria-label={`${isEn ? 'Delete appointment' : 'حذف الموعد'} ${locText(ev.title, lang)}`}
                        className="min-h-[44px] px-2.5 py-1 rounded-xl text-xs font-bold border border-red-200 dark:border-[#1E3646] bg-white dark:bg-[#142430] text-red-700 dark:text-rose-400 transition-all duration-300 ease-in-out active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d]"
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
      </div>
    </section>
  );
};
