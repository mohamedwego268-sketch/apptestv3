import React from 'react';
import {
  ChildProfile,
  FamilySpaceState,
  LanguageCode,
  WishItem,
  convertCatalogPrice,
  formatCurrency,
  getEmptyStateCopy,
  locText,
} from '../domain/familySpaceCore';
import { getCardBackgroundSpec } from '../domain/cardBackgrounds';
import {
  FriendlyEmptyState,
  MasterPatternCard,
  PrimaryCtaButton,
  SoftFilledIcon,
} from '../components/DesignSystem';
import { ThreeDIcon } from '../components/ThreeDVisuals';
import { SectionToolsDrawer } from '../components/SectionToolsDrawer';
import { NourAgentMoment } from './NourDailyDelight';

export interface KidsWishesSectionProps {
  state: FamilySpaceState;
  lang: LanguageCode;
  wishKidTab: string;
  setWishKidTab: (val: string) => void;
  filteredWishes: WishItem[];
  kidMap: Record<string, ChildProfile>;
  onOpenAddWish: () => void;
  onOpenEditWish: (wish: WishItem) => void;
  onUpdateWishProgress: (id: number, delta: number) => void;
  onToggleWishReserve: (id: number) => void;
  onDeleteWish: (id: number) => void;
  onQuickAddWish: (name: string, priceEGP: number, priceSAR: number, emoji: string) => void;
}

export const KidsWishesSection: React.FC<KidsWishesSectionProps> = ({
  state,
  lang,
  wishKidTab,
  setWishKidTab,
  filteredWishes: rawFilteredWishes,
  kidMap,
  onOpenAddWish,
  onOpenEditWish,
  onUpdateWishProgress,
  onToggleWishReserve,
  onDeleteWish,
  onQuickAddWish,
}) => {
  const isEn = lang === 'en';
  // آخر دفعة «عرض المزيد» بتشيل الزرار نفسه: التركيز يروح لأول عنصر
  // جديد ظهر (أو اللي بعده) بدل ما يقع على body.
  const focusAfterShowMore = (event: React.MouseEvent<HTMLButtonElement>, remaining: number, increment: number) => {
    if (remaining > increment) return;
    const button = event.currentTarget;
    const root = button.closest('section') || button.closest('#stories-library-view');
    if (!root) return;
    const selector = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const index = Array.from(root.querySelectorAll<HTMLElement>(selector)).indexOf(button);
    window.requestAnimationFrame(() => {
      const next = Array.from(root.querySelectorAll<HTMLElement>(selector));
      (next[index] || next[Math.max(0, index - 1)])?.focus({ preventScroll: true });
    });
  };

  const familyKids = state.kids.slice(0, 50).filter((kid, index, list) => list.findIndex((item) => item.id === kid.id) === index);
  const familyKidIds = new Set(familyKids.map((kid) => kid.id));
  const filteredWishes = rawFilteredWishes.slice(0, 500).filter((wish, index, list) =>
    familyKidIds.has(wish.kid) && list.findIndex((item) => item.id === wish.id) === index);
  const savedWishCount = state.wishes.slice(0, 500).filter((wish, index, list) =>
    familyKidIds.has(wish.kid) && list.findIndex((item) => item.id === wish.id) === index).length;
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<number | null>(null);
  const quickAddedRef = React.useRef<Map<string, number>>(new Map());
  React.useEffect(() => { setConfirmDeleteId(null); }, [wishKidTab]);
  // تأكيد حذف/إضافة سريعة من أسرة سابقة ما يسرّبش لأمنية بنفس الرقم.
  const familyIdentity = `${state.verifiedFamilyId ?? ''}:${familyKids.map((kid) => `${kid.id}:${kid.remoteId || kid.birth || ''}`).join('|')}`;
  const familyIdentityRef = React.useRef(familyIdentity);
  // تأكيد حذف أسرة سابقة ما يبانش لحظة على أمنية بنفس الرقم.
  const effectiveConfirmDeleteId = familyIdentityRef.current !== familyIdentity ? null : confirmDeleteId;
  React.useEffect(() => {
    if (familyIdentityRef.current === familyIdentity) return;
    familyIdentityRef.current = familyIdentity;
    setConfirmDeleteId(null);
    quickAddedRef.current.clear();
    setVisibleWishCount(24);
  }, [familyIdentity]);
  React.useEffect(() => {
    if (confirmDeleteId === null) return;
    const timer = window.setTimeout(() => setConfirmDeleteId(null), 6000);
    return () => window.clearTimeout(timer);
  }, [confirmDeleteId]);
  const [visibleWishCount, setVisibleWishCount] = React.useState(24);
  React.useEffect(() => { setVisibleWishCount(24); }, [wishKidTab]);
  const emptyWishesCopy = getEmptyStateCopy('wishes', lang);
  const safeProgress = (wish: WishItem) => {
    const raw = wish.progress ?? (wish.reserved ? 100 : 0);
    return Number.isFinite(raw) ? Math.round(Math.min(100, Math.max(0, raw))) : (wish.reserved ? 100 : 0);
  };
  const reservedCount = filteredWishes.filter((wish) => wish.reserved).length;
  const closestWish = filteredWishes.reduce<WishItem | null>((best, wish) => {
    const progress = safeProgress(wish);
    const bestProgress = best ? safeProgress(best) : -1;
    return progress > bestProgress ? wish : best;
  }, null);
  const closestProgress = closestWish ? safeProgress(closestWish) : 0;

  return (
    <section className="space-y-4" aria-label={isEn ? 'Wishes & Gifts' : 'الأمنيات والهدايا'}>
      <div
        style={{ backgroundImage: getCardBackgroundSpec('wishes', state.darkMode).backgroundImageCss }}
        className="image-bg-card rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 shadow-sm"
      >
        <div className="image-card-glass-panel rounded-xl p-3 flex-1 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 space-y-0.5 text-start">
            <span className="image-card-badge px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums">
              {savedWishCount} {isEn ? 'Saved Wishes' : 'أمنيات مسجلة'}
            </span>
            <h2 className="image-card-title text-sm sm:text-base font-extrabold leading-snug">
              {isEn ? 'Children’s Wishes & Family Goals' : 'أمنيات الأطفال وأهداف الأسرة'}
            </h2>
          </div>
          <PrimaryCtaButton variant="orange" size="sm" data-wishes-add="true" onClick={onOpenAddWish}>
            {isEn ? '+ Add Wish' : '+ إضافة أمنية'}
          </PrimaryCtaButton>
        </div>
      </div>

      <SectionToolsDrawer
        language={lang}
        sectionId="wishes"
        titleAr="أدوات الأمنيات"
        titleEn="Wishes tools"
        badgeCount={wishKidTab !== 'all' ? 1 : 0}
      >
      <div className="flex max-w-full items-center gap-1.5 overflow-x-auto bg-[var(--color-control-muted)] dark:bg-[#101D26] border border-[var(--color-border)] dark:border-[#1E3646] p-1.5 rounded-2xl" role="group" aria-label={isEn ? 'Filter wishes by child' : 'تصفية الأمنيات حسب الطفل'}>
        <button
          type="button"
          onClick={() => setWishKidTab('all')}
          aria-pressed={wishKidTab === 'all'}
          className={`min-h-11 shrink-0 px-3.5 py-1.5 text-xs font-extrabold rounded-xl transition-colors duration-300 ease-in-out motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d] whitespace-nowrap cursor-pointer ${
            wishKidTab === 'all'
              ? 'bg-[var(--color-surface)] dark:bg-[#142430] text-[var(--color-text)] shadow-xs'
              : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          {isEn ? `All Kids (${savedWishCount})` : `كل الأطفال (${savedWishCount})`}
        </button>
        {familyKids.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => setWishKidTab(String(k.id))}
            aria-pressed={wishKidTab === String(k.id)}
            className={`min-h-11 shrink-0 px-3.5 py-1.5 text-xs font-extrabold rounded-xl transition-colors duration-300 ease-in-out motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d] inline-flex items-center gap-1.5 cursor-pointer ${
              wishKidTab === String(k.id)
                ? 'bg-[var(--color-surface)] dark:bg-[#142430] text-[var(--color-text)] shadow-xs'
                : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            <ThreeDIcon id="children" size={14} />
            <span className="min-w-0 break-words text-start">{locText(k.name, lang).slice(0, 60)}</span>
          </button>
        ))}
      </div>

      </SectionToolsDrawer>

      {filteredWishes.length > 0 && (
        <NourAgentMoment
          testId="wishes-agent-moment"
          isEn={isEn}
          size={36}
          mood={reservedCount > 0 || closestProgress >= 100 ? 'celebrate' : 'idle'}
          textAr={
            reservedCount > 0
              ? `في ${reservedCount} أمنية محجوزة كهدية، خطوة حلوة قربت الفرحة`
              : closestWish && closestProgress > 0
                ? `«${locText(closestWish.name, lang).slice(0, 120)}» وصلت ${closestProgress}%، كمّلوا على مهلكم`
                : 'كل أمنية بتبدأ بخطوة صغيرة، من غير استعجال'
          }
          textEn={
            reservedCount > 0
              ? `${reservedCount} wish${reservedCount === 1 ? '' : 'es'} reserved as a gift — a lovely step closer`
              : closestWish && closestProgress > 0
                ? `“${locText(closestWish.name, lang).slice(0, 120)}” is at ${closestProgress}% — keep going at your pace`
                : 'Every wish starts with one small step, no rush'
          }
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredWishes.length === 0 ? (
            <div className="sm:col-span-2">
              <FriendlyEmptyState
                presence="agent"
                id="empty-wishes-state"
                iconId="wishes"
                tone="rose"
                title={emptyWishesCopy.title}
                subtitle={emptyWishesCopy.subtitle}
                actionLabel={emptyWishesCopy.actionLabel}
                onAction={onOpenAddWish}
              />
            </div>
          ) : (
            filteredWishes.slice(0, visibleWishCount).map((w) => {
              const kidObj = familyKids.find((kid) => kid.id === w.kid);
              const prog = safeProgress(w);
              return (
                <MasterPatternCard
                  key={w.id}
                  tone={w.reserved ? 'emerald' : 'rose'}
                  categoryKey="wishes"
                  itemIdOrIndex={w.id}
                  darkMode={state.darkMode}
                  onThumbnailClick={() => onOpenEditWish(w)}
                  topLeftBadge={kidObj ? locText(kidObj.name, lang).slice(0, 60) : locText('الأسرة', lang)}
                  topRightBadge={
                    <span>
                      {w.reserved ? (isEn ? '🎁 Reserved' : '🎁 محجوزة') : isEn ? '✨ Available' : '✨ متاحة'}
                    </span>
                  }
                  titlePrefixSlot={<SoftFilledIcon id="wishes" size={18} />}
                  title={locText(w.name, lang).slice(0, 120)}
                  metaLeft={
                    <span>
                      🎯 {locText(w.goalType || 'خطة تحقيق الأمنية', lang).slice(0, 60)} · {prog}%
                    </span>
                  }
                  metaRightAction={
                    <span dir="ltr" className="text-xs font-extrabold text-[var(--color-text)] dark:text-[#A5F3FC] tabular-nums">
                      {formatCurrency(w.price, w.currency || state.currency, state.language)}
                    </span>
                  }
                  bodyContent={
                    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={prog} aria-label={isEn ? `Wish progress: ${locText(w.name, lang).slice(0, 120)}` : `تقدم الأمنية: ${locText(w.name, lang).slice(0, 120)}`} className="w-full h-2.5 rounded-full bg-white dark:bg-[#142430] overflow-hidden border border-pink-100 dark:border-[#1E3646]">
                      <div
                        className="h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none"
                        style={{
                          width: `${prog}%`,
                          backgroundColor: 'var(--color-accent)',
                        }}
                      />
                    </div>
                  }
                  footerLeft={
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        aria-disabled={prog >= 100}
                        onClick={() => { if (prog < 100) onUpdateWishProgress(w.id, 15); }}
                        aria-label={`${isEn ? 'Add 15% progress to' : 'إضافة 15% لتقدم'} ${locText(w.name, lang).slice(0, 120)}`}
                        className="min-h-11 px-2.5 py-1 rounded-xl text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] tabular-nums transition-colors duration-300 ease-in-out motion-safe:active:scale-95 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d] cursor-pointer aria-disabled:cursor-default aria-disabled:opacity-60"
                      >
                        +15%
                      </button>
                      <button
                        type="button"
                        aria-disabled={prog <= 0}
                        onClick={() => {
                          if (prog <= 0) return;
                          onUpdateWishProgress(w.id, -15);
                          // التراجع من ١٠٠ يفك الحجز التلقائي كمان.
                          if (prog >= 100 && w.reserved) onToggleWishReserve(w.id);
                        }}
                        aria-label={`${isEn ? 'Undo 15% progress on' : 'تراجع 15% من تقدم'} ${locText(w.name, lang).slice(0, 120)}`}
                        className="min-h-11 px-2.5 py-1 rounded-xl text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] tabular-nums transition-colors duration-300 ease-in-out motion-safe:active:scale-95 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d] cursor-pointer aria-disabled:cursor-default aria-disabled:opacity-60"
                      >
                        −15%
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWishReserve(w.id)}
                        aria-pressed={w.reserved}
                        aria-label={`${w.reserved ? (isEn ? 'Unreserve' : 'إلغاء حجز') : (isEn ? 'Reserve as gift' : 'حجز كهدية')}: ${locText(w.name, lang).slice(0, 120)}`}
                        className="min-h-11 px-2.5 py-1 rounded-xl text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] transition-colors duration-300 ease-in-out motion-safe:active:scale-95 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d] cursor-pointer"
                      >
                        {w.reserved
                          ? isEn
                            ? 'Unreserve'
                            : 'إلغاء الحجز'
                          : isEn
                          ? 'Reserve as Gift'
                          : 'حجز كهدية'}
                      </button>
                    </div>
                  }
                  footerRight={
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenEditWish(w)}
                        aria-label={`${isEn ? 'Edit wish' : 'تعديل الأمنية'} ${locText(w.name, lang).slice(0, 120)}`}
                        className="min-h-11 px-2.5 py-1 rounded-xl text-xs font-bold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] transition-colors duration-300 ease-in-out motion-safe:active:scale-95 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d] cursor-pointer"
                      >
                        {isEn ? 'Edit' : 'تعديل'}
                      </button>
                      <button
                        type="button"
                        onClick={(event) => {
                          if (effectiveConfirmDeleteId === w.id) {
                            const section = event.currentTarget.closest('section');
                            setConfirmDeleteId(null);
                            onDeleteWish(w.id);
                            window.requestAnimationFrame(() => section?.querySelector<HTMLElement>('[data-wishes-add="true"]')?.focus({ preventScroll: true }));
                          } else {
                            setConfirmDeleteId(w.id);
                          }
                        }}
                        aria-label={`${effectiveConfirmDeleteId === w.id ? (isEn ? 'Confirm deleting wish' : 'تأكيد حذف الأمنية') : (isEn ? 'Delete wish' : 'حذف الأمنية')} ${locText(w.name, lang).slice(0, 120)}`}
                        className="min-h-11 min-w-11 px-2.5 py-1 rounded-xl text-xs font-bold border border-red-200 dark:border-[#1E3646] bg-white dark:bg-[#142430] text-red-700 dark:text-rose-400 transition-colors duration-300 ease-in-out motion-safe:active:scale-95 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d] cursor-pointer"
                      >
                        {effectiveConfirmDeleteId === w.id ? (isEn ? 'Sure? Delete' : 'متأكدين؟ احذفوا') : '×'}
                      </button>
                    </div>
                  }
                />
              );
            })
          )}
        </div>

        {filteredWishes.length > visibleWishCount && (
          <button type="button" onClick={(event) => { focusAfterShowMore(event, filteredWishes.length - visibleWishCount, 24); setVisibleWishCount((count) => count + 24); }} className="min-h-11 rounded-xl border border-pink-200 bg-white px-4 py-2 text-xs font-extrabold text-pink-800 dark:border-[#1E3646] dark:bg-[#142430] dark:text-pink-200 cursor-pointer lg:col-span-2">
            {isEn ? `Show more wishes (${filteredWishes.length - visibleWishCount} left)` : `شوفوا أمنيات أكتر (${filteredWishes.length - visibleWishCount} باقي)`}
          </button>
        )}

        {/* Gift Ideas Card with Unified SoftFilledIcons */}
        <div className="rounded-3xl border border-amber-200/80 dark:border-[#1E3646] bg-amber-50/85 dark:bg-[#101D26] p-5 shadow-2xs space-y-3.5 soft-card-surface">
          <h3 className="text-sm sm:text-base font-extrabold text-[var(--color-text)] flex items-center gap-2">
            <SoftFilledIcon id="wishes" boxSize="sm" />
            <span>{isEn ? 'Quick Gift Ideas' : 'أفكار هدايا تناسب اهتمامات الأطفال'}</span>
          </h3>
          <p className="text-[12px] leading-relaxed text-[var(--color-muted)]">{isEn ? 'These are ideas with approximate prices, not products for sale here — adjust the price after adding.' : 'دي أفكار بأسعار تقريبية، مش منتجات للبيع هنا، وعدّلوا السعر بعد الإضافة لو حابين.'}</p>
          <div className="space-y-2.5">
            {[
              { emoji: '📚', iconId: 'media' as const, title: 'مجموعة قصص مصورة', egp: 120, sar: 35 },
              { emoji: '🧩', iconId: 'games' as const, title: 'لعبة تركيب خشبية', egp: 280, sar: 75 },
              { emoji: '🎨', iconId: 'wishes' as const, title: 'حقيبة ألوان مائية آمنة', egp: 150, sar: 42 },
            ].map((idea, idx) => {
              const p = convertCatalogPrice(idea.egp, idea.sar, state.currency);
              // تبويب طفل مش موجود في الأسرة الحالية ما يضيفش لأول طفل بصمت.
              const recipientKid = wishKidTab === 'all'
                ? familyKids[0]
                : familyKids.find((kid) => String(kid.id) === wishKidTab);
              const recipientKidId = recipientKid?.id;
              const alreadyAdded = !recipientKid || state.wishes.slice(0, 500).some((wish) => wish.kid === recipientKidId && locText(wish.name, 'ar') === idea.title);
              return (
                <MasterPatternCard
                  key={idea.title}
                  tone="amber"
                  categoryKey="toy"
                  itemIdOrIndex={idx + 1}
                  darkMode={state.darkMode}
                  topLeftBadge={isEn ? 'Gift Inspiration' : 'فكرة هدية'}
                  topRightBadge={<span aria-hidden="true">{idea.emoji}</span>}
                  titlePrefixSlot={<SoftFilledIcon id={idea.iconId} size={18} />}
                  title={locText(idea.title, lang)}
                  footerLeft={
                    <span className="text-[11px] font-bold text-amber-900 dark:text-[#FDBA74]">
                      {isEn ? 'Approx. price' : 'سعر تقريبي'}{' '}
                      <span dir="ltr" className="text-xs sm:text-sm font-extrabold tabular-nums">
                        {formatCurrency(p, state.currency, state.language)}
                      </span>
                    </span>
                  }
                  footerRight={
                    <button
                      type="button"
                      aria-disabled={alreadyAdded}
                      onClick={() => {
                        if (alreadyAdded) return;
                        if (Date.now() - (quickAddedRef.current.get(idea.title) || 0) < 800) return;
                        quickAddedRef.current.set(idea.title, Date.now());
                        try { onQuickAddWish(idea.title, idea.egp, idea.sar, idea.emoji); }
                        catch { quickAddedRef.current.delete(idea.title); }
                      }}
                      aria-label={`${isEn ? 'Add gift idea' : 'إضافة فكرة الهدية'}: ${locText(idea.title, lang)}${recipientKid ? (isEn ? ` for ${locText(recipientKid.name, lang).slice(0, 60)}` : ` لـ${locText(recipientKid.name, lang).slice(0, 60)}`) : ''}`}
                      className="min-h-11 px-3 py-1 rounded-xl text-xs font-extrabold bg-[#FF8C61] hover:bg-[#e86a3d] text-[#431407] whitespace-nowrap transition-colors duration-300 ease-in-out motion-safe:active:scale-95 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d] cursor-pointer aria-disabled:cursor-default aria-disabled:opacity-60"
                    >
                      {!recipientKid ? (familyKids.length ? (isEn ? 'Choose a child first' : 'اختاروا طفل الأول') : (isEn ? 'Add a child first' : 'ضيفوا طفل الأول')) : alreadyAdded ? (isEn ? '✓ Added' : '✓ اتضافت') : (isEn ? '+ Add' : '+ أضف')}
                    </button>
                  }
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
