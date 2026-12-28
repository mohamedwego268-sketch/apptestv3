import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDisplayMode,
  CalendarEvent,
  ChildProfile,
  FamilySpaceState,
  LanguageCode,
  formatGregorianAndHijri,
  getCountryTimezone,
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
import { NOUR_LIST_PAGE_SIZE, NourAgentMoment, nourCompareTaskTimes, nourDateKeyForTimeZoneDisplay, nourFocusSoon, nourIsRealDateKey, nourIsUpcomingDateTime, nourListWindow } from './NourDailyDelight';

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
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nextEvent = useMemo(
    () =>
      state.events
        .filter((ev) => nourIsUpcomingDateTime(ev.date, ev.time, todayISO, nowMinutes))
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date) || nourCompareTaskTimes(a.time, b.time))[0],
    [state.events, todayISO, nowMinutes],
  );
  // القائمة نفسها بترتيب الوقت الحقيقي: 07:00 ص قبل 01:30 م في نفس اليوم.
  const sortedFilteredEvents = useMemo(
    () =>
      filteredEvents
        .slice()
        .sort((a, b) => {
          // تاريخ مش حقيقي ما يتصدّرش القائمة بترتيب الحروف؛ مكانه الآخر ومتعلم عليه.
          const aReal = nourIsRealDateKey(a.date);
          const bReal = nourIsRealDateKey(b.date);
          if (aReal !== bReal) return aReal ? -1 : 1;
          return a.date.localeCompare(b.date) || nourCompareTaskTimes(a.time, b.time);
        }),
    [filteredEvents],
  );
  // حد عرض آمن زي الروتين: دفعة أولى وعدد مخفي صريح.
  const [visibleEventCount, setVisibleEventCount] = useState(NOUR_LIST_PAGE_SIZE);
  useEffect(() => {
    setVisibleEventCount(NOUR_LIST_PAGE_SIZE);
  }, [eventFrom, eventTo]);
  const eventWindow = nourListWindow(sortedFilteredEvents.length, visibleEventCount);
  // حذف/«المزيد» الأخير/عرض الكل بيخفي العنصر اللي عليه التركيز: نرجّعه لقائمة المواعيد.
  const eventsRegionRef = useRef<HTMLDivElement | null>(null);
  const focusEventsRegion = () => nourFocusSoon(() => eventsRegionRef.current);
  const visibleEvents = sortedFilteredEvents.slice(0, eventWindow.shown);
  const plus7ISO = (() => {
    const end = new Date();
    end.setDate(end.getDate() + 7);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`;
  })();
  // كأب: التاريخ لوحده مش كفاية، عايز «لمين؟ وإمتى بالنسبة لليوم؟» في سطر واحد.
  const nextEventWho = nextEvent?.childId
    ? (kidMap[String(nextEvent.childId)] ? locText(kidMap[String(nextEvent.childId)].name, lang) : (isEn ? 'Child not in the list' : 'طفل مش في القائمة'))
    : (isEn ? 'Whole family' : 'الأسرة كلها');
  const nextEventWhen = (() => {
    if (!nextEvent || !nourIsRealDateKey(nextEvent.date)) return '';
    const dayMs = 24 * 60 * 60 * 1000;
    const diff = Math.round((Date.parse(`${nextEvent.date}T00:00:00Z`) - Date.parse(`${todayISO}T00:00:00Z`)) / dayMs);
    if (!Number.isFinite(diff) || diff < 0) return '';
    if (diff === 0) return isEn ? 'today' : 'النهاردة';
    if (diff === 1) return isEn ? 'tomorrow' : 'بكرة';
    return isEn ? `in ${diff} days` : `بعد ${diff} يوم`;
  })();
  const rangePressed = {
    today: eventFrom === todayISO && eventTo === todayISO,
    next7: eventFrom === todayISO && eventTo === plus7ISO,
    all: !eventFrom && !eventTo,
  };
  const rangeButtonClass = (pressed: boolean) =>
    `min-h-[44px] px-2.5 py-1 rounded-lg text-xs font-extrabold border transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] ${
      pressed
        ? 'border-[#0d9488] bg-[#0d9488] text-white'
        : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)]'
    }`;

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
                  ? ` · Next: ${locText(nextEvent.title, lang)} · ${nextEventWho}${nextEventWhen ? ` · ${nextEventWhen}` : ''} · ${nextEvent.date}${nextEvent.time ? ` · ${locText(nextEvent.time, lang)}` : ''}`
                  : ` · أقرب موعد: ${locText(nextEvent.title, lang)} · ${nextEventWho}${nextEventWhen ? ` · ${nextEventWhen}` : ''} · ${nextEvent.date}${nextEvent.time ? ` · ${locText(nextEvent.time, lang)}` : ''}`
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

      {/* لحظة واحدة لأقرب موعد أو للحالة الفاضية، والتفاصيل فوق زي ما هي */}
      <NourAgentMoment
        testId="calendar-agent-moment"
        size={40}
        isEn={isEn}
        mood={nextEvent?.date === todayISO || state.events.length === 0 ? 'welcome' : 'idle'}
        textAr={
          nextEvent
            ? nextEvent.date === todayISO
              ? 'أقرب موعد النهاردة، بالتوفيق يا أبطال'
              : 'أقرب موعد متسجل، وإحنا جاهزين له'
            : state.events.length > 0
              ? 'مفيش مواعيد جاية، الدنيا هادية'
              : 'لسه فاضي هنا، نضيف أول موعد؟'
        }
        textEn={
          nextEvent
            ? nextEvent.date === todayISO
              ? 'Your next appointment is today — you have got this'
              : 'Your next appointment is saved and ready'
            : state.events.length > 0
              ? 'Nothing coming up — all calm'
              : 'Nothing here yet — add your first appointment?'
        }
      />

      {state.events.length > 0 && (
      <SectionToolsDrawer language={lang} sectionId="calendar" titleAr="اختيارات العرض" titleEn="View options">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--color-border)] dark:border-[#1E3646]">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={isEn ? 'Appointment range' : 'فترة المواعيد'}>
            <button
              type="button"
              aria-pressed={rangePressed.today}
              onClick={() => onSetEventRange(0)}
              className={rangeButtonClass(rangePressed.today)}
            >
              {isEn ? 'Today' : 'اليوم'}
            </button>
            <button
              type="button"
              aria-pressed={rangePressed.next7}
              onClick={() => onSetEventRange(7)}
              className={rangeButtonClass(rangePressed.next7)}
            >
              {isEn ? 'Next 7 days' : 'الـ7 أيام الجايين'}
            </button>
            <button
              type="button"
              aria-pressed={rangePressed.all}
              onClick={() => {
                setEventFrom('');
                setEventTo('');
              }}
              className={rangeButtonClass(rangePressed.all)}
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
                className={`min-h-[44px] px-2.5 py-1 text-xs font-extrabold rounded-md transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] ${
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
              value={nourIsRealDateKey(eventFrom) ? eventFrom : ''}
              aria-invalid={Boolean(eventFrom) && !nourIsRealDateKey(eventFrom) || undefined}
              max={nourIsRealDateKey(eventTo) ? eventTo : undefined}
              onChange={(e) => setEventFrom(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 py-2 text-sm text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
            />
          </div>
          <div>
            <label htmlFor="eventTo" className="block text-xs font-bold text-[var(--color-muted)] mb-1">
              {isEn ? 'To Date' : 'إلى تاريخ'}
            </label>
            <input
              id="eventTo"
              type="date"
              value={nourIsRealDateKey(eventTo) ? eventTo : ''}
              aria-invalid={Boolean(eventTo) && !nourIsRealDateKey(eventTo) || undefined}
              min={nourIsRealDateKey(eventFrom) ? eventFrom : undefined}
              onChange={(e) => setEventTo(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] px-3 py-2 text-sm text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
            />
          </div>
        </div>

        </SectionToolsDrawer>
      )}

      <div ref={eventsRegionRef} tabIndex={-1} aria-label={isEn ? 'Appointments list' : 'قائمة المواعيد'} className="rounded-2xl sm:rounded-[22px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-3.5 sm:p-4 soft-card-surface space-y-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]">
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
            presence="none"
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
                  ? 'One appointment is enough to start — it will show up here for everyone.'
                  : 'موعد واحد يكفي للبداية، وهيظهر هنا للأسرة كلها.'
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
                    focusEventsRegion();
                  }
            }
          />
        ) : (
          <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleEvents.map((ev) => {
              const assignedKid = ev.childId ? kidMap[String(ev.childId)] : null;
              // تاريخ مش موجود في التقويم ما يتعرضش كيوم تاني بعد التحويل الصامت،
              // وجهاز في منطقة بعيدة عن بلد الأسرة ما يزوّدش يوم على الموعد.
              const dateLabel = nourIsRealDateKey(ev.date)
                ? formatGregorianAndHijri(
                    nourDateKeyForTimeZoneDisplay(ev.date, getCountryTimezone(state.country)),
                    state.country,
                    state.language,
                    state.calendarMode
                  ).combined
                : isEn
                  ? 'Date not recorded correctly'
                  : 'التاريخ مش متسجل صح';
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
                    <span className="break-words">
                      🗓️ {dateLabel}
                      {ev.time ? ` · ${locText(ev.time, lang)}` : ''}
                    </span>
                  }
                  metaRightAction={
                    <UnifiedBadge tone="teal" iconId={assignedKid || ev.childId ? 'children' : 'family'}>
                      {assignedKid ? locText(assignedKid.name, lang) : ev.childId ? (isEn ? 'Child not in the list' : 'طفل مش في القائمة') : locText('الأسرة', lang)}
                    </UnifiedBadge>
                  }
                  footerRight={
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`${isEn ? 'Edit appointment' : 'تعديل الموعد'} ${locText(ev.title, lang)}`}
                        onClick={() => onOpenEditEvent(ev)}
                        className="min-h-[44px] px-2.5 py-1 rounded-xl text-xs font-bold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] transition-all motion-reduce:transition-none duration-300 ease-in-out motion-safe:active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
                      >
                        {isEn ? 'Edit' : 'تعديل'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { onDeleteEvent(ev.id); focusEventsRegion(); }}
                        aria-label={`${isEn ? 'Delete appointment' : 'حذف الموعد'} ${locText(ev.title, lang)}`}
                        className="min-h-[44px] px-2.5 py-1 rounded-xl text-xs font-bold border border-red-200 dark:border-[#1E3646] bg-white dark:bg-[#142430] text-red-700 dark:text-rose-400 transition-all motion-reduce:transition-none duration-300 ease-in-out motion-safe:active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d]"
                      >
                        {isEn ? 'Delete' : 'حذف'}
                      </button>
                    </div>
                  }
                />
              );
            })}
          </div>
          {eventWindow.hidden > 0 && (
            <button
              type="button"
              onClick={() => { setVisibleEventCount(eventWindow.nextVisible); if (eventWindow.nextVisible >= sortedFilteredEvents.length) focusEventsRegion(); }}
              className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] px-3 text-xs font-extrabold text-[#0d9488] dark:text-[#2DD4BF] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
            >
              {isEn ? `Show more appointments (${eventWindow.hidden} hidden)` : `عرض مواعيد أكتر (${eventWindow.hidden} مخفية)`}
            </button>
          )}
          </>
        )}
      </div>
    </section>
  );
};
