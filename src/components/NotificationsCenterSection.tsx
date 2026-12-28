import React, { useRef, useState } from 'react';
import {
  FamilySpaceState,
  LanguageCode,
  ParentNotificationPrefs,
  generateThreeDailyNotifications,
  getEmptyStateCopy,
  locText,
} from '../domain/familySpaceCore';
import { getCardBackgroundSpec } from '../domain/cardBackgrounds';
import { MasterPatternCard, PrimaryCtaButton, SoftFilledIcon } from './DesignSystem';
import { NekbaarAgentAvatar, NekbaarAgentMoment, useNekbaarAgentProfile } from './NekbaarAgentAvatar';

interface NotificationsCenterSectionProps {
  state: FamilySpaceState;
  language: LanguageCode;
  onUpdateNotificationPrefs: (
    parentId: 'mother' | 'father',
    patch: Partial<ParentNotificationPrefs>
  ) => void;
  onToggleReadNotification: (notifId: string) => void;
  onMarkAllRead: () => void;
  onShowToast?: (msg: string) => void;
}

export const NotificationsCenterSection: React.FC<NotificationsCenterSectionProps> = ({
  state,
  language,
  onUpdateNotificationPrefs,
  onToggleReadNotification,
  onShowToast,
}) => {
  const isEn = language === 'en';
  // جمهور السطح: أهل فقط، ورسائل الدعم حساسة بطبيعتها —
  // ما يتركبش في وضع طفل ولا تظهر في أسطحه.
  const activeParent = state.activeParentAccount;
  const dismissScope = `${state.verifiedFamilyId ?? ''}:${state.parentAccounts[activeParent]?.remoteUserId ?? ''}:${activeParent}`;
  const [dismissedScope, setDismissedScope] = useState<string | null>(null);
  // إخفاء تذكيرات ولي أمر ما يسرّبش لولي الأمر التاني، ولا حتى لحظة.
  const isDismissedAll = dismissedScope === dismissScope;
  const setIsDismissedAll = (next: boolean) => setDismissedScope(next ? dismissScope : null);
  const parentProfile = state.parentAccounts[activeParent];
  const prefs = parentProfile.notificationPrefs;
  // وقت محفوظ تالف ما يظهرش كأنه موعد حقيقي ولا يكسر حقل الوقت.
  const safeTime = (value: unknown) => {
    const text = String(value || '');
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(text) ? text : '';
  };
  const rawNotifications = generateThreeDailyNotifications(state, activeParent);
  // Clearing routine alerts must never remove the parent's always-available wellbeing support messages.
  const notifications = isDismissedAll
    ? rawNotifications.filter((notification) => notification.slot === 'support')
    : rawNotifications;
  const supportNotifications = notifications.filter((notification) => notification.slot === 'support');
  const routineNotifications = notifications.filter((notification) => notification.slot !== 'support');
  const unreadCount = notifications.filter((n) => !n.read).length;
  // العدد اللي جنب «تنبيهات الأسرة» يخصها هي بس، مش رسائل الدعم اللي فوق.
  const routineUnreadCount = routineNotifications.filter((n) => !n.read).length;
  // الدور معروف من الحساب النشط (أم مرجانية/أب تيل)؛ من السياق بناخد إيقاف الحركة بس.
  const { motionEnabled } = useNekbaarAgentProfile();
  const emptyNotifCopy = getEmptyStateCopy('notifications', language);
  const familyAlertsHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const routineSlotsEnabled = prefs.morningEnabled || prefs.middayEnabled || prefs.eveningEnabled;
  const quietHoursAmbiguous =
    safeTime(prefs.quietHoursStart) !== '' &&
    safeTime(prefs.quietHoursStart) === safeTime(prefs.quietHoursEnd);

  return (
    <div className={`space-y-5 ${motionEnabled ? '' : 'nk-section-still'}`}>
      {!motionEnabled && (
        <style>{`.nk-section-still, .nk-section-still * { animation: none !important; transition: none !important; }`}</style>
      )}
      {/* Top Active Parent Image Background Hero Card */}
      <div
        className="image-bg-card rounded-2xl sm:rounded-3xl p-4 sm:p-5 space-y-2.5"
        style={{ backgroundImage: getCardBackgroundSpec('notifications', state.darkMode).backgroundImageCss }}
      >
        <div className="flex flex-col items-center justify-center text-center gap-1.5">
          <div className="flex flex-wrap items-center justify-center gap-2 max-w-full">
            <span className="image-card-badge px-2.5 py-1 rounded-full text-[11px] font-extrabold leading-snug inline-flex items-center gap-1.5 text-center">
              <SoftFilledIcon id="notifications" size={16} />
              <span>
                {isEn ? 'Family reminders & parent support' : 'تذكيرات الأسرة ودعم الأب والأم'} · {safeTime(prefs.quietHoursStart) || '—'}–{safeTime(prefs.quietHoursEnd) || '—'}
              </span>
            </span>
          </div>
          <h2 className="section-heading-centered image-card-title text-base sm:text-xl">
            {isEn
              ? `Today's Notifications — ${locText(parentProfile.fullName, language).slice(0, 60)}`
              : `إشعارات اليوم — ${locText(parentProfile.fullName, language).slice(0, 60)}`}
          </h2>
          <p className="text-xs font-bold leading-relaxed text-[var(--color-muted)]" role="status">
            {unreadCount === 0
              ? isEn
                ? 'All caught up — nothing needs you right now 💚'
                : 'كله تمام، مفيش حاجة مستنياكم دلوقتي 💚'
              : routineUnreadCount > 0
                ? isEn
                  ? `${unreadCount} unread — start with the family alerts below, support messages can wait.`
                  : `${unreadCount} لسه ما اتقروش — ابدأوا بتنبيهات الأسرة تحت، ورسائل الدعم تستنى على مهلها.`
                : isEn
                  ? `${unreadCount} support messages unread — read them whenever you like.`
                  : `${unreadCount} رسائل دعم لسه ما اتقروش — اقروها وقت ما تحبوا.`}
          </p>
        </div>
      </div>

      {supportNotifications.length > 0 && (
        <section
          aria-labelledby="parent-support-notifications-heading"
          className="rounded-[24px] border border-rose-200/80 dark:border-rose-900/50 bg-gradient-to-br from-rose-50/80 via-white to-teal-50/70 dark:from-[#241D28] dark:via-[#101D26] dark:to-[#142B2A] p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0">
              {/* الشخصية بتتبع الحساب النشط فعلًا: مرجانية للأم وتيل للأب. */}
              <NekbaarAgentAvatar size={44} profile={activeParent} mood="welcome" lively motionEnabled={motionEnabled} />
              <div className="min-w-0">
              <h3 id="parent-support-notifications-heading" className="text-sm sm:text-base font-extrabold text-[var(--color-text)]">
                💚 {isEn ? 'A little support for you, Mom & Dad' : 'رسائل دعم لطيفة للأب والأم'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)]">
                {isEn
                  ? 'For your current account only. These stay here even if daily reminders are hidden or paused, and marking family alerts as read never marks them.'
                  : 'خاصة بحسابكم الحالي بس، وبتفضل ظاهرة حتى لو خفيتوا التذكيرات اليومية أو وقفتوها. وتحديد تنبيهات الأسرة كمقروءة مش بيعلّم عليها.'}
              </p>
              </div>
            </div>
            <span className="rounded-full bg-rose-100 dark:bg-rose-950/60 px-3 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-200">
              {supportNotifications.length} {isEn ? 'messages' : 'رسائل'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {supportNotifications.map((notif) => (
              <article
                key={notif.id}
                className="rounded-2xl border border-rose-100 dark:border-rose-900/40 bg-white/90 dark:bg-[#17232D] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-rose-700 dark:text-rose-200">
                    {isEn ? notif.categoryLabelEn : notif.categoryLabelAr}
                  </span>
                  <span className="text-[11px] text-[var(--color-muted)]">
                    {isEn ? 'Daily support' : notif.scheduledTime}
                  </span>
                </div>
                <h4 className="text-sm font-extrabold leading-snug text-[var(--color-text)]">
                  {isEn ? notif.titleEn : notif.titleAr}
                </h4>
                <p className="text-xs leading-relaxed text-[var(--color-muted)]">
                  {isEn ? notif.bodyEn : notif.bodyAr}
                </p>
                <button
                  type="button"
                  aria-pressed={notif.read}
                  onClick={() => onToggleReadNotification(notif.id)}
                  className="min-h-11 w-full rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/30 px-3 py-2 text-xs font-bold text-rose-800 dark:text-rose-100 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors"
                >
                  {notif.read
                    ? isEn ? 'Mark as unread' : 'تحديد كغير مقروءة'
                    : isEn ? 'Mark as read' : 'تم الاطلاع'}
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Notifications Feed (2 columns) */}
        <div className="lg:col-span-2 rounded-[24px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--color-border)] dark:border-[#1E3646]">
            <div className="flex items-center gap-2">
              <h3 ref={familyAlertsHeadingRef} tabIndex={-1} className="text-xs sm:text-sm font-extrabold text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-lg">
                {isEn
                  ? `Family alerts (${routineNotifications.length})`
                  : `تنبيهات الأسرة (${routineNotifications.length})`}
              </h3>
              <span className="px-2 py-0.5 rounded-md bg-teal-500/10 text-[11px] font-extrabold text-[#0f766e] dark:text-[#2DD4BF]">
                {isEn ? `Unread: ${routineUnreadCount}` : `غير مقروءة: ${routineUnreadCount}`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                id="toggle-empty-notifications-btn"
                type="button"
                aria-pressed={isDismissedAll}
                onClick={() => {
                  const next = !isDismissedAll;
                  setIsDismissedAll(next);
                  // الإخفاء عرض بس: ما نعلّمش الكل كمقروء، عشان رسائل
                  // الدعم اللي بتفضل ظاهرة ما تتأثرش بزرار التذكيرات.
                  onShowToast?.(
                    next
                      ? isEn
                        ? 'Daily reminders hidden here'
                        : 'اتخفت التذكيرات اليومية هنا'
                      : isEn
                      ? 'Daily reminders shown again'
                      : 'رجعت التذكيرات اليومية تظهر'
                  );
                }}
                className="min-h-11 px-3 py-1 rounded-lg text-[11px] font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] text-[var(--color-text)] hover:border-[var(--color-accent)] transition-colors cursor-pointer"
              >
                {isDismissedAll
                  ? isEn
                    ? '🔄 Show daily reminders'
                    : '🔄 إظهار التذكيرات اليومية'
                  : isEn
                  ? '🙈 Hide daily reminders'
                  : '🙈 إخفاء التذكيرات اليومية'}
              </button>
              {routineUnreadCount > 0 && (
                <PrimaryCtaButton
                  variant="orange"
                  size="sm"
                  onClick={() => {
                    // تنبيهات الأسرة بس: رسائل الدعم فوق ما تتعلّمش كمقروءة بالغلط.
                    routineNotifications.filter((n) => !n.read).forEach((n) => onToggleReadNotification(n.id));
                    onShowToast?.(isEn
                      ? 'Family alerts marked as read — support messages are untouched'
                      : 'اتعلّم على تنبيهات الأسرة كمقروءة، ورسائل الدعم زي ما هي');
                    window.requestAnimationFrame(() => familyAlertsHeadingRef.current?.focus({ preventScroll: true }));
                  }}
                >
                  ✓ {isEn ? 'Mark family alerts as read' : 'تحديد تنبيهات الأسرة كمقروءة'}
                </PrimaryCtaButton>
              )}
            </div>
          </div>

          {(!prefs.enabled || !routineSlotsEnabled) && (
            <p role="status" data-testid="notifications-routine-paused-note" className="rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/25 px-3.5 py-2.5 text-[12px] font-bold leading-relaxed text-[var(--color-text)]">
              {!prefs.enabled
                ? (isEn
                  ? 'Daily reminders are paused for your account. Support messages above stay available — turn reminders back on from Notification Schedule.'
                  : 'التذكيرات اليومية موقوفة لحسابكم، ورسائل الدعم فوق لسه موجودة. شغّلوها تاني من «مواعيد الإشعارات» لما تحبوا.')
                : (isEn
                  ? 'All daily reminder times are off for your account. Pick Morning, Midday or Evening in Notification Schedule to bring them back.'
                  : 'كل مواعيد التذكيرات اليومية مقفولة لحسابكم. اختاروا الصباح أو الظهيرة أو المساء من «مواعيد الإشعارات» عشان ترجع.')}
            </p>
          )}

          {routineNotifications.length === 0 && supportNotifications.length > 0 ? (
            // شخصية الدعم ظاهرة فوق أصلًا: الفراغ هنا نص هادي، مش حضور تاني.
            <div className="rounded-2xl border border-[var(--color-border)] p-4 text-center space-y-2">
              <p className="text-xs font-extrabold text-[var(--color-text)]">{emptyNotifCopy.title}</p>
              <p className="text-[12px] leading-relaxed text-[var(--color-muted)]">{emptyNotifCopy.subtitle}</p>
            </div>
          ) : routineNotifications.length === 0 ? (
            <NekbaarAgentMoment
              kind="empty"
              profile={activeParent}
              language={isEn ? 'en' : 'ar'}
              message={emptyNotifCopy.title}
              detail={emptyNotifCopy.subtitle}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {routineNotifications.map((notif, idx) => {
                const slotTone =
                  notif.slot === 'support'
                    ? 'rose'
                    : notif.slot === 'morning'
                    ? 'amber'
                    : notif.slot === 'midday'
                    ? 'sky'
                    : 'teal';

                return (
                  <MasterPatternCard
                    key={notif.id}
                    tone={slotTone}
                    categoryKey="notifications"
                    itemIdOrIndex={idx + 1}
                    darkMode={state.darkMode}
                    onThumbnailClick={() => onToggleReadNotification(notif.id)}
                    topLeftBadge={isEn ? notif.categoryLabelEn : notif.categoryLabelAr}
                    topRightBadge={
                      <span>
                        🕒 {notif.scheduledTime}
                      </span>
                    }
                    title={isEn ? notif.titleEn : notif.titleAr}
                    metaLeft={
                      <span>
                        {notif.read
                          ? isEn
                            ? '✓ Read'
                            : '✓ اتقرأ'
                          : isEn
                          ? '● New — not read yet'
                          : '● جديد — لسه ما اتقراش'}
                      </span>
                    }
                    bodyContent={
                      <p className="text-xs font-semibold text-[var(--color-muted)] dark:text-[#94A3B8] leading-relaxed">
                        {isEn ? notif.bodyEn : notif.bodyAr}
                      </p>
                    }
                    footerRight={
                      <button
                        type="button"
                        aria-pressed={notif.read}
                        onClick={() => onToggleReadNotification(notif.id)}
                        className="min-h-11 px-3 py-1 rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[11px] font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] hover:border-[var(--color-accent)] transition-colors cursor-pointer"
                      >
                        {notif.read
                          ? isEn
                            ? 'Mark Unread'
                            : 'كغير مقروء'
                          : isEn
                          ? 'Mark Read'
                          : 'تم الاطلاع'}
                      </button>
                    }
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Per-Parent Preferences & Quiet Hours */}
        <div className="rounded-[24px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-5 space-y-4 shadow-2xs">
          <h3 className="text-base font-extrabold text-[var(--color-text)]">
            ⚙️ {isEn ? 'Notification Schedule' : 'مواعيد الإشعارات وساعات الهدوء'}
          </h3>
          <p className="text-[12px] leading-relaxed text-[var(--color-muted)]">
            {isEn
              ? 'These times are for reminders inside Nekbaar — they are not phone notifications outside the app. Your choices save right away and belong to your account only. Clearing a time keeps the last saved one.'
              : 'المواعيد دي لظهور التذكيرات جوه نكبر، ومش إشعارات موبايل بره التطبيق. اختياراتكم بتتحفظ على طول وبتخص حسابكم بس، ومسح وقت بيخلّي آخر وقت محفوظ زي ما هو.'}
          </p>

          <label className="flex min-h-11 items-center gap-2.5 p-3 rounded-2xl bg-amber-50/70 dark:bg-[#142430] border border-amber-200/80 dark:border-[#1E3646] cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.enabled}
              onChange={(e) => onUpdateNotificationPrefs(activeParent, { enabled: e.target.checked })}
              className="h-5 w-5 shrink-0 accent-[var(--color-accent)]"
            />
            <span className="text-xs font-extrabold text-[var(--color-text)]">
              {isEn ? 'Schedule Daily Reminders' : 'تحديد مواعيد التذكيرات اليومية'}
            </span>
          </label>

          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="flex min-h-11 items-center gap-2 font-extrabold text-[var(--color-text)]">
                <input
                  type="checkbox"
                  checked={prefs.morningEnabled}
                  disabled={!prefs.enabled}
                  onChange={(e) =>
                    onUpdateNotificationPrefs(activeParent, { morningEnabled: e.target.checked })
                  }
                  className="h-5 w-5 shrink-0 accent-[var(--color-accent)]"
                />
                <span>☀️ {isEn ? 'Morning' : 'الصباح'}</span>
              </label>
              <input
                type="time"
                aria-label={isEn ? 'Morning notification time' : 'وقت إشعار الصباح'}
                value={safeTime(prefs.morningTime)}
                disabled={!prefs.enabled || !prefs.morningEnabled}
                onChange={(e) =>
                  e.target.value && onUpdateNotificationPrefs(activeParent, { morningTime: e.target.value })
                }
                className="min-h-11 min-w-0 max-w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-2.5 py-1 text-xs font-bold tabular-nums"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="flex min-h-11 items-center gap-2 font-extrabold text-[var(--color-text)]">
                <input
                  type="checkbox"
                  checked={prefs.middayEnabled}
                  disabled={!prefs.enabled}
                  onChange={(e) =>
                    onUpdateNotificationPrefs(activeParent, { middayEnabled: e.target.checked })
                  }
                  className="h-5 w-5 shrink-0 accent-[var(--color-accent)]"
                />
                <span>🌤️ {isEn ? 'Midday' : 'الظهيرة'}</span>
              </label>
              <input
                type="time"
                aria-label={isEn ? 'Midday notification time' : 'وقت إشعار الظهيرة'}
                value={safeTime(prefs.middayTime)}
                disabled={!prefs.enabled || !prefs.middayEnabled}
                onChange={(e) =>
                  e.target.value && onUpdateNotificationPrefs(activeParent, { middayTime: e.target.value })
                }
                className="min-h-11 min-w-0 max-w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-2.5 py-1 text-xs font-bold tabular-nums"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="flex min-h-11 items-center gap-2 font-extrabold text-[var(--color-text)]">
                <input
                  type="checkbox"
                  checked={prefs.eveningEnabled}
                  disabled={!prefs.enabled}
                  onChange={(e) =>
                    onUpdateNotificationPrefs(activeParent, { eveningEnabled: e.target.checked })
                  }
                  className="h-5 w-5 shrink-0 accent-[var(--color-accent)]"
                />
                <span>🌙 {isEn ? 'Evening' : 'المساء'}</span>
              </label>
              <input
                type="time"
                aria-label={isEn ? 'Evening notification time' : 'وقت إشعار المساء'}
                value={safeTime(prefs.eveningTime)}
                disabled={!prefs.enabled || !prefs.eveningEnabled}
                onChange={(e) =>
                  e.target.value && onUpdateNotificationPrefs(activeParent, { eveningTime: e.target.value })
                }
                className="min-h-11 min-w-0 max-w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-2.5 py-1 text-xs font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--color-border)] space-y-2">
            <div className="text-xs font-extrabold text-[var(--color-text)]">
              🌙 {isEn ? 'Quiet Hours' : 'ساعات الهدوء ليلاً'}
            </div>
            <p className="text-[12px] leading-relaxed text-[var(--color-muted)]">
              {isEn
                ? 'Quiet hours are saved as your preference. Reminders still appear here when you open Nekbaar — nothing is sent to your phone.'
                : 'ساعات الهدوء بتتحفظ كتفضيل ليكم، والتذكيرات بتفضل باينة هنا لما تفتحوا نكبر — ومفيش حاجة بتتبعت للموبايل.'}
            </p>
            {quietHoursAmbiguous && (
              <p role="status" data-testid="notifications-quiet-hours-ambiguous" className="text-[12px] font-extrabold leading-relaxed text-amber-700 dark:text-amber-300">
                {isEn
                  ? 'Start and end are the same time, so there is no clear quiet period yet — choose a different end time.'
                  : 'وقت البداية والنهاية زي بعض، فلسه مفيش فترة هدوء واضحة — اختاروا وقت نهاية مختلف.'}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="min-w-0">
                <label htmlFor="quiet-hours-start" className="block text-[11px] font-bold text-[var(--color-muted)] mb-1">
                  {isEn ? 'From' : 'من'}
                </label>
                <input
                  id="quiet-hours-start"
                  type="time"
                  value={safeTime(prefs.quietHoursStart)}
                  onChange={(e) =>
                    e.target.value && onUpdateNotificationPrefs(activeParent, { quietHoursStart: e.target.value })
                  }
                  className="min-h-11 w-full min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-2.5 py-1.5 text-xs font-bold tabular-nums"
                />
              </div>
              <div className="min-w-0">
                <label htmlFor="quiet-hours-end" className="block text-[11px] font-bold text-[var(--color-muted)] mb-1">
                  {isEn ? 'Until' : 'حتى'}
                </label>
                <input
                  id="quiet-hours-end"
                  type="time"
                  value={safeTime(prefs.quietHoursEnd)}
                  onChange={(e) =>
                    e.target.value && onUpdateNotificationPrefs(activeParent, { quietHoursEnd: e.target.value })
                  }
                  className="min-h-11 w-full min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-2.5 py-1.5 text-xs font-bold tabular-nums"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
