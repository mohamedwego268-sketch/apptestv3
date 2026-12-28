import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LanguageCode } from '../domain/familySpaceCore';
import {
  ChildBatteryDiagnostic,
  useMasterController,
} from '../services/MasterAppController';

export interface BatteryDiagnosticsViewProps {
  lang?: LanguageCode;
  onShowToast?: (msg: string) => void;
  onAddRescueTask?: (taskName: string, timeStr: string, kidId: number | null) => void;
}

type AssessmentScope = 'family' | 1 | 2 | 3;

const CHILD_META: Record<
  1 | 2 | 3,
  {
    id: 1 | 2 | 3;
    nameAr: string;
    nameEn: string;
    ageBadgeAr: string;
    ageBadgeEn: string;
    emoji: string;
    accentPill: string;
    barGradient: string;
  }
> = {
  1: {
    id: 1,
    nameAr: 'حمزة',
    nameEn: 'Hamza',
    ageBadgeAr: '٦ شهور · مرحلة الرضيع',
    ageBadgeEn: '6 Months · Infant Milestones',
    emoji: '👶🏻',
    accentPill:
      'border-sky-500/40 bg-sky-500/10 text-sky-800 dark:text-sky-200 dark:border-sky-400/40',
    barGradient: 'from-sky-500 to-teal-500',
  },
  2: {
    id: 2,
    nameAr: 'ليلى',
    nameEn: 'Laila',
    ageBadgeAr: '٤ سنوات · الحضانة والإبداع',
    ageBadgeEn: '4 Years · Nursery & Creativity',
    emoji: '🎨',
    accentPill:
      'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200 dark:border-rose-400/40',
    barGradient: 'from-rose-500 to-amber-500',
  },
  3: {
    id: 3,
    nameAr: 'يوسف',
    nameEn: 'Youssef',
    ageBadgeAr: '٨ سنوات · المدرسة والأبطال',
    ageBadgeEn: '8 Years · School & Champions',
    emoji: '🏆',
    accentPill:
      'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200 dark:border-amber-400/40',
    barGradient: 'from-amber-500 to-emerald-500',
  },
};

export const BatteryDiagnosticsView: React.FC<BatteryDiagnosticsViewProps> = ({
  lang = 'ar',
  onShowToast,
  onAddRescueTask,
}) => {
  const isEn = lang === 'en';
  const master = useMasterController();
  const summary = master.diagnostics.summary;
  const safeFamilyAverage = Number.isFinite(summary.familyAverageScore) ? Math.min(100, Math.max(0, Math.round(summary.familyAverageScore))) : null;

  const [scope, setScope] = useState<AssessmentScope>('family');
  const [sleepScore, setSleepScore] = useState<number>(88);
  const [nutritionScore, setNutritionScore] = useState<number>(88);
  const [moodScore, setMoodScore] = useState<number>(90);
  const [routineScore, setRoutineScore] = useState<number>(84);
  const [ahmadScore, setAhmadScore] = useState<number>(summary.parentAhmadBattery || 86);
  const [maryamScore, setMaryamScore] = useState<number>(summary.parentMaryamBattery || 84);
  const [notesByScope, setNotesByScope] = useState<Partial<Record<string, string>>>({});
  const customNote = notesByScope[String(scope)] || '';
  const setCustomNote = (value: string) => setNotesByScope((prev) => ({ ...prev, [String(scope)]: value }));
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [justSavedAt, setJustSavedAt] = useState<string | null>(null);
  const assessmentDirtyRef = useRef(false);
  const editSeqRef = useRef<Partial<Record<string, number>>>({});
  const rechargeRef = useRef<string | null>(null);
  const saveSeqRef = useRef(0);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const savingRef = useRef(false);
  const scopeRef = useRef<AssessmentScope>(scope);
  scopeRef.current = scope;
  const [rechargeAddedFor, setRechargeAddedFor] = useState<string | null>(null);
  const draftsByScopeRef = useRef<Partial<Record<string, { sleep: number; nutrition: number; mood: number; routine: number; ahmad: number; maryam: number }>>>({});
  const switchScope = (next: AssessmentScope) => {
    if (next === scope) return;
    if (assessmentDirtyRef.current) {
      draftsByScopeRef.current[String(scope)] = { sleep: sleepScore, nutrition: nutritionScore, mood: moodScore, routine: routineScore, ahmad: ahmadScore, maryam: maryamScore };
    }
    setJustSavedAt(null); setSavedKey(null); rechargeRef.current = null; setRechargeAddedFor(null);
    const draft = draftsByScopeRef.current[String(next)];
    if (draft) {
      assessmentDirtyRef.current = true;
      setSleepScore(draft.sleep); setNutritionScore(draft.nutrition); setMoodScore(draft.mood); setRoutineScore(draft.routine); setAhmadScore(draft.ahmad); setMaryamScore(draft.maryam);
    } else {
      assessmentDirtyRef.current = false;
    }
    setScope(next);
  };
  const markAssessmentDirty = () => {
    assessmentDirtyRef.current = true;
    const key = String(scopeRef.current);
    editSeqRef.current[key] = (editSeqRef.current[key] || 0) + 1;
    setJustSavedAt(null);
  };

  const selectedChildDiag: ChildBatteryDiagnostic | null = useMemo(() => {
    if (scope === 'family') return null;
    return summary.childrenDiagnostics[scope] || null;
  }, [scope, summary.childrenDiagnostics]);

  // Synchronize interactive sliders when switching between Family or a specific child (Hamza, Laila, Youssef)
  useEffect(() => {
    // تحديث الملخص بعد حفظ/تعزيز ما يمسحش تعديلات لسه ما اتحفظتش.
    if (assessmentDirtyRef.current) return;
    if (scope === 'family') {
      const diags = Object.values(summary.childrenDiagnostics);
      const avg = (getter: (d: ChildBatteryDiagnostic) => number) =>
        Math.round(
          diags.reduce((acc, item) => acc + getter(item), 0) / Math.max(1, diags.length)
        );
      setSleepScore(avg((d) => d.sleepScore) || 88);
      setNutritionScore(avg((d) => d.nutritionScore) || 88);
      setMoodScore(avg((d) => d.moodScore) || 90);
      setRoutineScore(avg((d) => d.routineCompletionScore) || 84);
      setAhmadScore(summary.parentAhmadBattery || 86);
      setMaryamScore(summary.parentMaryamBattery || 84);
    } else {
      const target = summary.childrenDiagnostics[scope];
      if (target) {
        setSleepScore(target.sleepScore);
        setNutritionScore(target.nutritionScore);
        setMoodScore(target.moodScore);
        setRoutineScore(target.routineCompletionScore);
      }
    }
  }, [scope, summary]);

  const livePreviewScore = useMemo(() => {
    const childWeighted = Math.round(
      sleepScore * 0.3 +
        nutritionScore * 0.25 +
        moodScore * 0.25 +
        routineScore * 0.2
    );
    if (scope !== 'family') return childWeighted;
    const parentAvg = (ahmadScore + maryamScore) / 2;
    return Math.round(childWeighted * 0.7 + parentAvg * 0.3);
  }, [scope, sleepScore, nutritionScore, moodScore, routineScore, ahmadScore, maryamScore]);

  const handleSaveAssessment = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    const savedScope = scope;
    const savedEditSeq = editSeqRef.current[String(savedScope)] || 0;
    setIsSaving(true);
    try {
      await master.diagnostics.save({
        scope,
        childId: scope === 'family' ? null : scope,
        sleepScore,
        nutritionScore,
        moodScore,
        routineCompletionScore: routineScore,
        parentAhmadBattery: ahmadScore,
        parentMaryamBattery: maryamScore,
        notes: customNote.trim() || undefined,
      });

      const timeStr = new Date().toLocaleTimeString(isEn ? 'en-US' : 'ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      });
      // لو النطاق اتغيّر أثناء الحفظ، تأكيد الحفظ ما يتلخبطش مع النطاق الجديد
      // ولا يمسح ملاحظة اتكتبت له.
      // تعديل حصل أثناء الحفظ يفضل «لسه ما اتحفظش» وملاحظته ما تتمسحش.
      if ((editSeqRef.current[String(savedScope)] || 0) === savedEditSeq) {
        // الحفظ خلص حتى لو المستخدم بدّل النطاق أثناءه: مسودة وملاحظة
        // النطاق المحفوظ تتمسح، وتعديلات نطاق تاني ما تتلخبطش معاه.
        delete draftsByScopeRef.current[String(savedScope)];
        setNotesByScope((prev) => ({ ...prev, [String(savedScope)]: '' }));
        if (scopeRef.current === savedScope) {
          assessmentDirtyRef.current = false;
          saveSeqRef.current += 1;
          setSavedKey(`${savedScope}:${saveSeqRef.current}`);
          setJustSavedAt(timeStr);
          rechargeRef.current = null;
          setRechargeAddedFor(null);
        }
      }

      const targetLabel =
        scope === 'family'
          ? isEn
            ? 'Family Home Battery'
            : 'بطارية البيت العائلية'
          : isEn
          ? CHILD_META[scope].nameEn
          : CHILD_META[scope].nameAr;

      onShowToast?.(
        isEn
          ? `🔋 Saved assessment for ${targetLabel} — ${livePreviewScore}%`
          : `🔋 تم حفظ تقييم ${targetLabel} بنجاح — ${livePreviewScore}٪`
      );
    } catch {
      onShowToast?.(isEn ? 'That assessment was not saved — please try again.' : 'التقييم ما اتحفظش — حاولوا مرة تانية.');
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const historyPoints = useMemo(() => {
    const list = [...(summary.historySnapshots || [])].sort((a, b) => {
      const at = new Date(a.timestamp).getTime();
      const bt = new Date(b.timestamp).getTime();
      return (Number.isNaN(at) ? 0 : at) - (Number.isNaN(bt) ? 0 : bt);
    });
    return list.slice(-7);
  }, [summary.historySnapshots]);

  return (
    <div
      id="battery-diagnostics-view"
      data-testid="battery-diagnostics-view"
      dir={isEn ? 'ltr' : 'rtl'}
      className="rounded-3xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#0F1B24] p-4 sm:p-5 space-y-5 shadow-xs"
    >
      {/* Top Status & Offline Resilience Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]/60 dark:border-[#1E3646]">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-[11px] font-black uppercase tracking-wider text-[#0f766e] dark:text-[#2DD4BF]">
              {isEn
                ? 'Family Energy & Well-Being'
                : 'مؤشر طاقة البيت والأسرة'}
            </span>
          </div>
          <h3 className="text-sm sm:text-base font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
            {isEn
              ? 'Interactive Family & Child Well-Being Assessment'
              : 'التقييم التفاعلي لطاقة البيت والأطفال'}
          </h3>
          <p className="text-[11px] font-semibold text-[var(--color-muted)] dark:text-[#94A3B8]">
            {isEn ? 'A gentle self-check you fill in — not a medical measurement. Names and ages here are examples.' : 'تقييم هادي بتملوه بنفسكم — مش قياس طبي، والأسماء والأعمار هنا أمثلة.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="px-3 py-1.5 rounded-2xl bg-teal-500/15 border border-teal-500/35 text-[#0f766e] dark:text-[#2DD4BF] text-xs font-black tabular-nums">
            🔋 {isEn ? 'Family Avg:' : 'متوسط طاقة البيت:'} {safeFamilyAverage === null ? '—' : `${safeFamilyAverage}%`}
          </div>
        </div>
      </div>

      {/* Scope Selector Pills */}
      <div className="space-y-2">
        <span id="battery-scope-label" className="block text-xs font-extrabold text-[var(--color-muted)] dark:text-[#94A3B8]">
          {isEn
            ? 'Select Assessment Target:'
            : 'اختر نطاق التقييم:'}
        </span>
        <div role="group" aria-labelledby="battery-scope-label" className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            data-testid="battery-scope-family"
            onClick={() => switchScope('family')}
            aria-pressed={scope === 'family'}
            className={`min-h-[48px] px-3 py-2 rounded-2xl border text-xs font-black transition-all motion-reduce:transition-none flex items-center justify-between gap-2 cursor-pointer ${
              scope === 'family'
                ? 'bg-[#0f766e] text-white border-[#0f766e] shadow-xs'
                : 'bg-[var(--color-control-muted)]/60 dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <span>🏡</span>
              <span>{isEn ? 'All Family' : 'البيت بالكامل'}</span>
            </span>
            <span className="tabular-nums text-[11px] font-extrabold opacity-90">
              {safeFamilyAverage === null ? '—' : `${safeFamilyAverage}%`}
            </span>
          </button>

          {([1, 2, 3] as const).map((cid) => {
            const meta = CHILD_META[cid];
            const diag = summary.childrenDiagnostics[cid];
            const isSelected = scope === cid;
            return (
              <button
                key={cid}
                type="button"
                data-testid={`battery-scope-child-${cid}`}
                onClick={() => switchScope(cid)}
                aria-pressed={isSelected}
                className={`min-h-[46px] px-3 py-2 rounded-2xl border text-xs font-black transition-all motion-reduce:transition-none flex items-center justify-between gap-2 cursor-pointer ${
                  isSelected
                    ? 'bg-[#0f766e] text-white border-[#0f766e] shadow-xs'
                    : 'bg-[var(--color-control-muted)]/60 dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646]'
                }`}
              >
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                  <span>{meta.emoji}</span>
                  <span className="truncate">{isEn ? meta.nameEn : meta.nameAr}</span>
                </span>
                <span className="shrink-0 tabular-nums text-[11px] font-extrabold">
                  {diag ? `${diag.overallScore}%` : '—'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Assessment Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/35 dark:bg-[#142430]/75 p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
              {scope === 'family'
                ? isEn
                  ? 'Household & Co-Parenting Energy'
                  : 'مؤشرات طاقة البيت والوالدين'
                : isEn
                ? `${CHILD_META[scope].emoji} ${CHILD_META[scope].nameEn} · ${CHILD_META[scope].ageBadgeEn}`
                : `${CHILD_META[scope].emoji} ${CHILD_META[scope].nameAr} · ${CHILD_META[scope].ageBadgeAr}`}
            </span>
            <span
              data-testid="battery-live-preview-score"
              className="px-2.5 py-1 rounded-xl bg-[#0d9488]/15 text-[#0f766e] dark:text-[#2DD4BF] text-xs font-black tabular-nums"
            >
              {isEn ? 'Score so far:' : 'النتيجة لحد دلوقتي:'} {livePreviewScore}%
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                id: 'sleep',
                labelAr: '🌙 جودة النوم والراحة',
                labelEn: '🌙 Sleep & Rest Quality',
                val: sleepScore,
                setVal: setSleepScore,
              },
              {
                id: 'nutrition',
                labelAr: '🍎 التغذية والترطيب',
                labelEn: '🍎 Nutrition & Hydration',
                val: nutritionScore,
                setVal: setNutritionScore,
              },
              {
                id: 'mood',
                labelAr: '💛 الهدوء والمزاج العاطفي',
                labelEn: '💛 Emotional Calm & Mood',
                val: moodScore,
                setVal: setMoodScore,
              },
              {
                id: 'routine',
                labelAr: '✅ انتظام الروتين اليومي',
                labelEn: '✅ Daily Routine Rhythm',
                val: routineScore,
                setVal: setRoutineScore,
              },
            ].map((slider) => (
              <div
                key={slider.id}
                className="rounded-xl border border-[var(--color-border)]/70 dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#0B131A] p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
                  <label htmlFor={`battery-slider-${slider.id}`}>{isEn ? slider.labelEn : slider.labelAr}</label>
                  <span className="tabular-nums text-[#0f766e] dark:text-[#2DD4BF]">
                    {slider.val}%
                  </span>
                </div>
                <input
                  id={`battery-slider-${slider.id}`}
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  data-testid={`battery-slider-${slider.id}`}
                  value={slider.val}
                  onChange={(e) => { markAssessmentDirty(); slider.setVal(Number(e.target.value)); }}
                  aria-label={isEn ? slider.labelEn : slider.labelAr}
                  className="h-11 w-full accent-[#0f766e] cursor-pointer"
                />
              </div>
            ))}
          </div>

          {scope === 'family' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="rounded-xl border border-teal-500/30 bg-teal-500/5 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
                  <label htmlFor="battery-slider-ahmad">👨🏻 {isEn ? 'Dad Ahmad Energy (example)' : 'طاقة بابا أحمد (مثال)'}</label>
                  <span className="tabular-nums text-[#0f766e] dark:text-[#2DD4BF]">
                    {ahmadScore}%
                  </span>
                </div>
                <input
                  id="battery-slider-ahmad"
                  type="range"
                  min={0}
                  max={100}
                  value={ahmadScore}
                  onChange={(e) => { markAssessmentDirty(); setAhmadScore(Number(e.target.value)); }}
                  aria-label={isEn ? 'Dad Ahmad Energy (example)' : 'طاقة بابا أحمد (مثال)'}
                  className="h-11 w-full accent-[#0f766e] cursor-pointer"
                />
              </div>

              <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
                  <label htmlFor="battery-slider-maryam">👩🏻 {isEn ? 'Mom Maryam Energy (example)' : 'طاقة ماما مريم (مثال)'}</label>
                  <span className="tabular-nums text-rose-600 dark:text-rose-300">
                    {maryamScore}%
                  </span>
                </div>
                <input
                  id="battery-slider-maryam"
                  type="range"
                  min={0}
                  max={100}
                  value={maryamScore}
                  onChange={(e) => { markAssessmentDirty(); setMaryamScore(Number(e.target.value)); }}
                  aria-label={isEn ? 'Mom Maryam Energy (example)' : 'طاقة ماما مريم (مثال)'}
                  className="h-11 w-full accent-rose-600 cursor-pointer"
                />
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
            <input
              type="text"
              data-testid="battery-assessment-note-input"
              value={customNote}
              maxLength={240}
              onChange={(e) => { markAssessmentDirty(); setCustomNote(e.target.value); }}
              placeholder={
                isEn
                  ? 'Add a brief note...'
                  : 'أضف ملاحظة سريعة...'
              }
              aria-label={isEn ? 'Assessment note' : 'ملاحظة التقييم'}
              className="min-w-0 flex-1 min-h-[48px] rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#0B131A] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] dark:text-[#F8FAFC]"
            />

            <button
              type="button"
              data-testid="battery-save-assessment-btn"
              aria-disabled={isSaving || undefined}
              aria-busy={isSaving}
              onClick={handleSaveAssessment}
              className="min-h-[48px] px-5 py-2 rounded-xl bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-60 text-white text-xs font-black shadow-xs transition-all motion-reduce:transition-none cursor-pointer shrink-0"
            >
              {isSaving
                ? isEn
                  ? 'Saving...'
                  : 'جاري الحفظ...'
                : isEn
                ? '💾 Save Assessment'
                : '💾 حفظ التقييم'}
            </button>
          </div>

          {justSavedAt && (
            <div
              role="status"
              data-testid="battery-saved-confirmation"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 px-3 py-2 text-xs font-extrabold text-emerald-800 dark:text-emerald-200"
            >
              <span>
                ✓{' '}
                {isEn
                  ? `Assessment saved at ${justSavedAt}`
                  : `تم حفظ التقييم بنجاح في ${justSavedAt}`}
              </span>
              {onAddRescueTask && (
                <button
                  type="button"
                  aria-disabled={(savedKey !== null && rechargeAddedFor === savedKey) || undefined}
                  onClick={() => {
                    if (!savedKey || rechargeRef.current === savedKey) return;
                    rechargeRef.current = savedKey;
                    setRechargeAddedFor(savedKey);
                    onAddRescueTask(
                      isEn
                        ? '15-Min Calm Family Recharge'
                        : '١٥ دقيقة استرخاء وشحن طاقة البيت',
                      '07:30 م',
                      scope === 'family' ? null : scope
                    );
                  }}
                  className="min-h-11 shrink-0 px-3 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-60"
                >
                  {savedKey !== null && rechargeAddedFor === savedKey ? (isEn ? '✓ Added to routine' : '✓ اتضافت للروتين') : `+ ${isEn ? 'Add Recharge Task' : 'أضف مهمة شحن للروتين'}`}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Live Child Cards & Score Trends */}
        <div className="lg:col-span-5 space-y-3.5">
          {/* Individual Children Live Diagnostics Summary */}
          <div className="rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/35 dark:bg-[#142430]/75 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
                {isEn
                  ? 'Children Readiness Overview'
                  : 'مؤشر جاهزية الأطفال الآن'}
              </h4>
              <span className="text-[11px] font-bold text-[var(--color-muted)] dark:text-[#94A3B8]">
                {selectedChildDiag
                  ? isEn
                    ? `Focused: ${CHILD_META[scope as 1 | 2 | 3].nameEn}`
                    : `التركيز: ${CHILD_META[scope as 1 | 2 | 3].nameAr}`
                  : isEn
                  ? 'All 3 Children'
                  : 'الأطفال الثلاثة'}
              </span>
            </div>

            <div className="space-y-2.5">
              {([1, 2, 3] as const).map((cid) => {
                const meta = CHILD_META[cid];
                const diag = summary.childrenDiagnostics[cid];
                const score = diag && Number.isFinite(diag.overallScore) ? Math.min(100, Math.max(0, Math.round(diag.overallScore))) : undefined;
                return (
                  <div
                    key={cid}
                    data-testid={`battery-child-card-${cid}`}
                    className="rounded-xl border border-[var(--color-border)]/70 dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#0B131A] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{meta.emoji}</span>
                        <div>
                          <div className="text-xs font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
                            {isEn ? meta.nameEn : meta.nameAr}
                          </div>
                          <div className="text-[11px] font-bold text-[var(--color-muted)] dark:text-[#94A3B8]">
                            {isEn ? meta.ageBadgeEn : meta.ageBadgeAr}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => switchScope(cid)}
                          aria-label={isEn ? `Assess ${meta.nameEn}` : `تقييم ${meta.nameAr}`}
                          className="min-h-11 min-w-11 px-2.5 py-1 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 text-[#0f766e] dark:text-[#2DD4BF] text-[11px] font-black cursor-pointer"
                        >
                          {isEn ? 'Assess' : 'قيّموا'}
                        </button>
                        <span className="text-xs font-black tabular-nums text-[var(--color-text)] dark:text-[#F8FAFC]">
                          {score === undefined ? '—' : `${score}%`}
                        </span>
                      </div>
                    </div>

                    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-valuetext={score === undefined ? (isEn ? 'No reading yet' : 'لسه مفيش قراءة') : `${score}%`} aria-label={isEn ? `${meta.nameEn} readiness` : `جاهزية ${meta.nameAr}`} className="w-full h-2 rounded-full bg-slate-200 dark:bg-[#142430] overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${meta.barGradient} transition-all duration-300 motion-reduce:transition-none`}
                        style={{ width: `${score ?? 0}%` }}
                      />
                    </div>

                    {diag && (
                      <p className="text-[11px] font-semibold text-[var(--color-muted)] dark:text-[#CBD5E1] leading-snug">
                        {isEn ? diag.recommendationEn : diag.recommendationAr}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Score Trends Timeline (`historySnapshots`) */}
          <div
            data-testid="battery-score-trends"
            className="rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/35 dark:bg-[#142430]/75 p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
                📈 {isEn ? 'Battery Score Trends' : 'اتجاهات مؤشر طاقة البيت'}
              </h4>
              <span className="text-[11px] font-bold text-[#0f766e] dark:text-[#2DD4BF]">
                {historyPoints.length} {isEn ? 'snapshots' : 'قراءات مسجلة'}
              </span>
            </div>

            {historyPoints.length === 0 ? (
              <p role="status" className="text-[11px] font-bold leading-5 text-[var(--color-muted)] dark:text-[#94A3B8]">
                {isEn ? 'No saved readings yet — your first saved assessment will start this gentle trend.' : 'لسه مفيش قراءات محفوظة — أول تقييم تحفظوه هيبدأ الاتجاه الهادي ده.'}
              </p>
            ) : (
            <div role="img" aria-label={isEn ? `Saved readings: ${historyPoints.map((snap) => `${Math.min(100, Math.max(0, Math.round(snap.familyAverageScore) || 0))}%`).join(', ')}` : `القراءات المحفوظة: ${historyPoints.map((snap) => `${Math.min(100, Math.max(0, Math.round(snap.familyAverageScore) || 0))}٪`).join('، ')}`} className="grid gap-1.5 items-end h-20 pt-2" style={{ gridTemplateColumns: `repeat(${Math.max(1, historyPoints.length)}, minmax(0, 1fr))` }}>
              {historyPoints.map((snap, idx) => {
                const rawPct = Number.isFinite(snap.familyAverageScore) ? Math.round(snap.familyAverageScore) : 0;
                const pct = Math.min(100, Math.max(0, rawPct));
                const snapDate = new Date(snap.timestamp);
                const timeShort = Number.isNaN(snapDate.getTime()) ? '—' : snapDate.toLocaleString(
                  isEn ? 'en-US' : 'ar-EG',
                  { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
                );
                return (
                  <div
                    key={`${snap.timestamp}-${idx}`}
                    className="flex flex-col items-center justify-end gap-1 h-full"
                  >
                    <span className="text-[11px] font-black tabular-nums text-[#0f766e] dark:text-[#2DD4BF]">
                      {pct}%
                    </span>
                    <div className="w-full bg-slate-200/70 dark:bg-[#0B131A] rounded-t-lg h-12 flex items-end overflow-hidden">
                      <div
                        className="w-full bg-gradient-to-t from-[#0d9488] to-emerald-400 rounded-t-lg transition-all duration-300 motion-reduce:transition-none"
                        style={{ height: `${Math.max(8, pct)}%` }}
                      />
                    </div>
                    <span className="max-w-full break-words text-center text-[11px] font-bold leading-tight text-[var(--color-muted)] dark:text-[#94A3B8]">
                      {timeShort}
                    </span>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
