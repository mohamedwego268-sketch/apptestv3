import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CHILD_LIFE_RECORD_TYPES,
  ChildLifeRecord,
  ChildLifeRecordType,
  createChildLifeRecord,
  fetchChildLifeRecords,
} from '../services/childLifeRecordService';
import {
  NourAgentMoment,
  logNourSafeDiagnostic,
  nourGentleErrorMessage,
  nourFormatGrowthMeasurement,
  nourIsRealDateKey,
  nourListWindow,
  nourSafeDateLabel,
  nourSafeGrowthMeasurement,
  nourFocusSoon,
  nourLocalDateKey,
  type NourErrorKind,
} from './NourDailyDelight';
import { useNekbaarAgentProfile } from '../components/NekbaarAgentAvatar';

const LABELS: Record<ChildLifeRecordType, { ar: string; en: string }> = {
  sleep_log: { ar: 'النوم', en: 'Sleep' },
  education: { ar: 'التعلّم', en: 'Learning' },
  nutrition: { ar: 'الأكل', en: 'Nutrition' },
  sports: { ar: 'اللعب والحركة', en: 'Play & Movement' },
  routine: { ar: 'الروتين اليومي', en: 'Daily Routine' },
  growth_measurement: { ar: 'الطول والوزن', en: 'Height & Weight' },
  vaccination: { ar: 'التطعيمات', en: 'Vaccinations' },
  medical_event: { ar: 'معلومة صحية', en: 'Health Note' },
  milestone: { ar: 'حاجة جديدة اتعلمها أو عملها', en: 'Milestone' },
  hobby: { ar: 'الحاجات اللي بيحبها', en: 'Hobbies' },
  emotional_social: { ar: 'المشاعر والعلاقات', en: 'Feelings & Relationships' },
  memory: { ar: 'ذكرى', en: 'Memory' },
  daily_note: { ar: 'ملاحظة يومية', en: 'Daily Note' },
  other: { ar: 'أخرى', en: 'Other' },
};

type TimelineFilter = 'all' | 'care' | 'learning' | 'interests' | 'memories';

const FILTER_TYPES: Record<Exclude<TimelineFilter, 'all'>, ChildLifeRecordType[]> = {
  care: ['sleep_log', 'nutrition', 'routine', 'vaccination', 'medical_event', 'growth_measurement'],
  learning: ['education'],
  interests: ['sports', 'hobby'],
  memories: ['milestone', 'memory', 'emotional_social', 'daily_note', 'other'],
};

interface Props {
  childId?: string | number;
  childName: string;
  profileInterests?: string;
  lang: 'ar' | 'en' | string;
}

export const ChildLifeTimelinePanel: React.FC<Props> = ({ childId, childName, profileInterests = '', lang }) => {
  const isEn = lang === 'en';
  const { motionEnabled } = useNekbaarAgentProfile();
  const [justSaved, setJustSaved] = useState(false);
  const validChildId = typeof childId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(childId);
  const [records, setRecords] = useState<ChildLifeRecord[]>([]);
  const [recordType, setRecordType] = useState<ChildLifeRecordType>('daily_note');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [occurredAt, setOccurredAt] = useState(() => nourLocalDateKey());
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [interestCategory, setInterestCategory] = useState('');
  const [interestReaction, setInterestReaction] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<NourErrorKind | null>(null);
  const formRef = React.useRef<HTMLFormElement | null>(null);
  const titleInputRef = React.useRef<HTMLInputElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [activeFilter, setActiveFilter] = useState<TimelineFilter>('all');
  const [visibleCount, setVisibleCount] = useState(20);
  const [visibleGrowthCount, setVisibleGrowthCount] = useState(12);
  const [hasLoaded, setHasLoaded] = useState(false);
  const panelBodyId = React.useId();
  const panelRef = React.useRef<HTMLElement | null>(null);
  const focusPanel = () => nourFocusSoon(() => panelRef.current);
  // الطفل الحالي لحظيًا: أي رد قديم (تحميل أو حفظ) يتشيك عليه قبل ما يلمس الشاشة.
  const childIdRef = React.useRef(childId);
  childIdRef.current = childId;
  const activeSaveRef = React.useRef<object | null>(null);
  const filterCards = useMemo<{ id: TimelineFilter; icon: string; ar: string; en: string; count: number }[]>(() => [
    { id: 'all', icon: '🧭', ar: 'الكل', en: 'All', count: records.length },
    { id: 'care', icon: '🌙', ar: 'الصحة والعناية', en: 'Health & Care', count: records.filter((item) => FILTER_TYPES.care.includes(item.record_type)).length },
    { id: 'learning', icon: '🧩', ar: 'التعلم', en: 'Learning', count: records.filter((item) => FILTER_TYPES.learning.includes(item.record_type)).length },
    { id: 'interests', icon: '🎨', ar: 'الحاجات اللي بيحبها', en: 'Things They Like', count: records.filter((item) => FILTER_TYPES.interests.includes(item.record_type)).length },
    { id: 'memories', icon: '💛', ar: 'الذكريات', en: 'Memories', count: records.filter((item) => FILTER_TYPES.memories.includes(item.record_type)).length },
  ], [records]);
  const visibleRecords = useMemo(
    () => activeFilter === 'all'
      ? records
      : records.filter((item) => FILTER_TYPES[activeFilter].includes(item.record_type)),
    [records, activeFilter],
  );
  // الكتابة في النموذج ما تعيدش فرز وتصفية السجل كله مع كل حرف.
  const growthRecords = useMemo(() => records
    .filter((item) => item.record_type === 'growth_measurement' && (nourSafeGrowthMeasurement(item.details?.heightCm, 'heightCm') !== null || nourSafeGrowthMeasurement(item.details?.weightKg, 'weightKg') !== null))
    .slice()
    .sort((a, b) => {
      const aTime = new Date(a.occurred_at).getTime();
      const bTime = new Date(b.occurred_at).getTime();
      if (Number.isNaN(aTime) && Number.isNaN(bTime)) return 0;
      if (Number.isNaN(aTime)) return 1;
      if (Number.isNaN(bTime)) return -1;
      return aTime - bTime;
    }), [records]);
  // أحدث القياسات ظاهرة، والأقدم ورا زر بعدد صريح — مش شريط لا نهائي.
  const growthWindow = nourListWindow(growthRecords.length, visibleGrowthCount, 12);
  const visibleGrowthRecords = growthRecords.slice(growthRecords.length - growthWindow.shown);
  const interestRecords = useMemo(() => records
    .filter((item) => ['hobby', 'sports', 'education'].includes(item.record_type))
    .slice()
    .sort((a, b) => {
      const aTime = new Date(a.occurred_at).getTime();
      const bTime = new Date(b.occurred_at).getTime();
      if (Number.isNaN(aTime) && Number.isNaN(bTime)) return 0;
      if (Number.isNaN(aTime)) return 1;
      if (Number.isNaN(bTime)) return -1;
      return bTime - aTime;
    }), [records]);
  const interestGroups = [
    { id: 'movement', icon: '🏃', ar: 'حركة ورياضة', en: 'Movement', keywords: ['sport', 'football', 'swim', 'run', 'dance', 'رياض', 'كرة', 'سباح', 'جري', 'حركة', 'رقص'] },
    { id: 'creative', icon: '🎨', ar: 'إبداع وفنون', en: 'Creative arts', keywords: ['draw', 'paint', 'craft', 'music', 'art', 'رسم', 'تلوين', 'فن', 'موسيقى', 'عجين'] },
    { id: 'discovery', icon: '🔬', ar: 'اكتشاف وتجربة', en: 'Discovery', keywords: ['science', 'experiment', 'nature', 'build', 'discover', 'علوم', 'تجربة', 'اكتشاف', 'تركيب', 'طبيعة'] },
    { id: 'learning', icon: '📚', ar: 'قراءة وتعلّم', en: 'Reading & learning', keywords: ['read', 'book', 'letter', 'number', 'learn', 'قراءة', 'كتاب', 'حروف', 'أرقام', 'تعلم'] },
    { id: 'social', icon: '🤝', ar: 'تواصل ومشاركة', en: 'Social play', keywords: ['friend', 'team', 'share', 'group', 'صديق', 'أصدقاء', 'فريق', 'مشاركة', 'جماعي'] },
  ];
  const getInterestGroup = (record: ChildLifeRecord) => {
    const savedCategory = typeof record.details?.interestCategory === 'string' ? record.details.interestCategory : '';
    if (savedCategory) return interestGroups.find((group) => group.id === savedCategory) || null;
    const text = `${record.title} ${record.notes}`.toLocaleLowerCase();
    return interestGroups.find((group) => group.keywords.some((keyword) => text.includes(keyword))) ||
      (record.record_type === 'sports' ? interestGroups[0] : record.record_type === 'education' ? interestGroups[3] : null);
  };

  // عدّ كل مجموعة مرة واحدة لما السجلات تتغير، مش مسح كامل لكل مجموعة
  // مع كل حرف يتكتب في النموذج.
  const interestGroupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const record of interestRecords) {
      const groupId = getInterestGroup(record)?.id;
      if (groupId) counts.set(groupId, (counts.get(groupId) || 0) + 1);
    }
    return counts;
    // getInterestGroup ثابتة عمليًا (مجموعات ثابتة)؛ الاعتماد على السجلات بس.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interestRecords]);

  const refreshSeqRef = React.useRef(0);
  const refresh = useCallback(async (): Promise<boolean> => {
    if (!validChildId || typeof childId !== 'string') return false;
    const seq = ++refreshSeqRef.current;
    const requestedChildId = childId;
    const isCurrent = () =>
      seq === refreshSeqRef.current && childIdRef.current === requestedChildId;
    setLoading(true);
    try {
      const result = await fetchChildLifeRecords(requestedChildId);
      // رد طفل سابق ما يظهرش في حكاية الطفل الحالي.
      if (!isCurrent()) return false;
      if (result.error) {
        // خطأ القاعدة الخام ما يظهرش للمستخدم، واللي اتعرض قبل كده يفضل مكانه.
        logNourSafeDiagnostic('child-timeline-load', result.error);
        setError(null);
        setErrorKind('load');
        return false;
      }
      setRecords(result.data);
      setHasLoaded(true);
      setError(null);
      setErrorKind(null);
      return true;
    } catch (rawError) {
      if (!isCurrent()) return false;
      logNourSafeDiagnostic('child-timeline-load', rawError);
      setError(null);
      setErrorKind('load');
      return false;
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [childId, validChildId]);

  // تبديل الطفل يصفّر كل حاجة فورًا: سجلات ونموذج وخطأ وحفظ شغال،
  // ويبطل أي رد في الطريق حتى لو الطفل الجديد مش مربوط بسجل سحابي.
  useEffect(() => {
    refreshSeqRef.current += 1;
    activeSaveRef.current = null;
    setRecords([]);
    setHasLoaded(false);
    setJustSaved(false);
    setLoading(false);
    setSaving(false);
    setError(null);
    setErrorKind(null);
    setTitle('');
    setNotes('');
    setHeightCm('');
    setWeightKg('');
    setInterestCategory('');
    setInterestReaction('');
    setOccurredAt(nourLocalDateKey());
    setRecordType('daily_note');
    setActiveFilter('all');
    setVisibleCount(20);
    setVisibleGrowthCount(12);
  }, [childId]);

  // التحميل عند أول فتح بس: حكايات كل الأطفال ما تتجابش وهي مقفولة.
  useEffect(() => {
    if (expanded && !hasLoaded) void refresh();
  }, [expanded, hasLoaded, refresh]);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    // ضغطة مزدوجة أو Enter متكرر ما يعملوش تسجيلين.
    if (activeSaveRef.current) return;
    if (!validChildId || typeof childId !== 'string' || !title.trim()) return;
    if (!nourIsRealDateKey(occurredAt) || occurredAt > nourLocalDateKey()) {
      setError(isEn ? 'Choose a real date up to today.' : 'اختاروا تاريخ حقيقي لحد النهاردة.');
      setErrorKind(null);
      return;
    }
    if (recordType === 'growth_measurement') {
      const height = Number(heightCm);
      const weight = Number(weightKg);
      const heightOk = heightCm.trim() === '' || nourSafeGrowthMeasurement(height, 'heightCm') !== null;
      const weightOk = weightKg.trim() === '' || nourSafeGrowthMeasurement(weight, 'weightKg') !== null;
      if (!heightOk || !weightOk || !(height > 0 || weight > 0)) {
        setError(isEn ? 'Enter a measured height or weight.' : 'سجّلوا الطول أو الوزن الفعلي على الأقل.');
        setErrorKind(null);
        return;
      }
    }
    const saveToken = {};
    const savedChildId = childId;
    activeSaveRef.current = saveToken;
    const isCurrentSave = () =>
      activeSaveRef.current === saveToken && childIdRef.current === savedChildId;
    setSaving(true);
    setError(null);
    setErrorKind(null);
    let result: Awaited<ReturnType<typeof createChildLifeRecord>>;
    try {
      result = await createChildLifeRecord({
        childId: savedChildId,
        recordType,
        title: title.trim(),
        notes: notes.trim(),
        occurredAt: new Date(`${occurredAt}T12:00:00`).toISOString(),
        details: recordType === 'growth_measurement' ? {
          ...(Number(heightCm) > 0 ? { heightCm: Number(heightCm) } : {}),
          ...(Number(weightKg) > 0 ? { weightKg: Number(weightKg) } : {}),
        } : ['hobby', 'sports', 'education'].includes(recordType)
          ? { ...(interestCategory ? { interestCategory } : {}), ...(interestReaction ? { interestReaction } : {}) }
          : {},
      });
    } catch (rawError) {
      logNourSafeDiagnostic('child-timeline-save', rawError);
      // اللي كتبوه يفضل في النموذج زي ما هو، يقدروا يجرّبوا تاني.
      if (isCurrentSave()) {
        setError(null);
        setErrorKind('save');
      }
      return;
    } finally {
      if (activeSaveRef.current === saveToken) {
        activeSaveRef.current = null;
        if (childIdRef.current === savedChildId) setSaving(false);
      }
    }
    // اتبدل الطفل والحفظ شغال: الحفظ تم لصاحبه، بس ما يلمسش شاشة الطفل الجديد.
    if (childIdRef.current !== savedChildId) return;
    if (result.error) {
      logNourSafeDiagnostic('child-timeline-save', result.error);
      setError(null);
      setErrorKind('save');
      return;
    }
    setJustSaved(true);
    setTitle('');
    setNotes('');
    setHeightCm('');
    setWeightKg('');
    setInterestCategory('');
    setInterestReaction('');
    setOccurredAt(nourLocalDateKey());
    await refresh();
  };

  return (
    <section ref={panelRef} tabIndex={-1} aria-label={isEn ? `${childName}’s story` : `حكاية ${childName}`} className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 [&_button:focus-visible]:outline-none [&_button:focus-visible]:ring-2 [&_button:focus-visible]:ring-teal-600 [&_select:focus-visible]:outline-none [&_select:focus-visible]:ring-2 [&_select:focus-visible]:ring-teal-600 [&_input:focus-visible]:outline-none [&_input:focus-visible]:ring-2 [&_input:focus-visible]:ring-teal-600 [&_textarea:focus-visible]:outline-none [&_textarea:focus-visible]:ring-2 [&_textarea:focus-visible]:ring-teal-600 mt-4 rounded-2xl border border-[var(--color-border)] dark:border-[#1E3646] bg-white/80 dark:bg-[#142430] p-3 sm:p-4 space-y-3" dir={isEn ? 'ltr' : 'rtl'}>
      <button type="button" aria-expanded={expanded} aria-controls={panelBodyId} onClick={() => setExpanded((value) => !value)} className="flex min-h-11 w-full items-center justify-between gap-3 text-start">
        <span className="min-w-0 break-words font-extrabold text-sm text-[var(--color-text)] dark:text-[#F8FAFC]">
          {isEn ? childName + ' · Life Timeline' : 'حكاية ' + childName}
          <span className="block text-xs font-semibold text-[var(--color-muted)] mt-1">
            {isEn ? 'Sleep, health, food, learning, play & memories' : 'النوم والصحة والأكل والتعلّم واللعب والذكريات'}
          </span>
        </span>
        <span className="shrink-0 text-xs font-extrabold text-teal-700 dark:text-teal-300">{expanded ? (isEn ? 'Hide' : 'إخفاء') : (isEn ? 'Open' : 'فتح')}{hasLoaded ? ` · ${records.length}` : ''}</span>
      </button>

      {expanded && (
        <div id={panelBodyId} className="space-y-3">
          {!validChildId ? (
            <p className="text-xs leading-6 text-amber-700 dark:text-amber-300">
              {isEn ? 'This child profile is not linked to a verified cloud record yet. Save the child profile first.' : 'ملف الطفل ده لسه مش مربوط بسجل سحابي موثّق. احفظ بيانات الطفل الأول علشان تقدر تسجل تاريخه.'}
            </p>
          ) : (
            <>
              <div aria-live="polite">
                {/* حضور الشخصية فوق في شاشة الأطفال مرة واحدة؛ هنا الرسالة بس،
                    حتى لو اتفتحت حكايات أطفال كتير مع بعض. */}
                <NourAgentMoment
                  showAvatar={false}
                  testId="timeline-agent-moment"
                  isEn={isEn}
                  size={36}
                  mood={justSaved || records.some((record) => record.record_type === 'milestone') ? 'celebrate' : records.length === 0 ? 'welcome' : 'idle'}
                  textAr={
                    justSaved
                      ? `اتسجلت، وحكاية ${childName} كبرت لحظة حلوة`
                      : records.length === 0
                        ? `أهلًا بيكم، أول لحظة من حكاية ${childName} تبدأ من هنا`
                        : records.some((record) => record.record_type === 'milestone')
                          ? `في حاجة جديدة ${childName} عملها ومتسجلة هنا، تستاهل تتحكي`
                          : `عندكم ${records.length} لحظة متسجلة من حكاية ${childName}`
                  }
                  textEn={
                    justSaved
                      ? `Saved — ${childName}’s story just grew by one lovely moment`
                      : records.length === 0
                        ? `Welcome — the first moment of ${childName}’s story starts here`
                        : records.some((record) => record.record_type === 'milestone')
                          ? `There is a new milestone for ${childName} saved here, worth telling`
                          : `You have ${records.length} saved moments from ${childName}’s story`
                  }
                />
              </div>
              <form ref={formRef} onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-2 scroll-mt-4">
                <select aria-label={isEn ? 'Record type' : 'نوع التسجيل'} value={recordType} onChange={(event) => setRecordType(event.target.value as ChildLifeRecordType)} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-white dark:bg-[#0D1B26] px-3 text-sm">
                  {CHILD_LIFE_RECORD_TYPES.map((type) => <option key={type} value={type}>{isEn ? LABELS[type].en : LABELS[type].ar}</option>)}
                </select>
                <input ref={titleInputRef} aria-label={isEn ? 'What happened?' : 'إيه اللي حصل؟'} value={title} onChange={(event) => { setTitle(event.target.value); setJustSaved(false); }} required maxLength={160} placeholder={isEn ? 'What happened?' : 'إيه اللي حصل؟'} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-white dark:bg-[#0D1B26] px-3 text-sm" />
                <label className="flex flex-col gap-1 text-[11px] font-bold text-[var(--color-muted)]"><span>{isEn ? 'When did it happen?' : 'التاريخ'}</span><input type="date" value={occurredAt} max={nourLocalDateKey()} onChange={(event) => setOccurredAt(event.target.value)} required className="min-h-11 rounded-xl border border-[var(--color-border)] bg-white dark:bg-[#0D1B26] px-3 text-sm text-[var(--color-text)]" /></label>
                {['hobby', 'sports', 'education'].includes(recordType) && <label className="sm:col-span-2 flex flex-col gap-1 text-[11px] font-bold text-[var(--color-muted)]"><span>{isEn ? 'Activity area (optional)' : 'نوع النشاط (اختياري)'}</span><select aria-label={isEn ? 'Activity area (optional)' : 'نوع النشاط (اختياري)'} value={interestCategory} onChange={(event) => setInterestCategory(event.target.value)} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-white dark:bg-[#0D1B26] px-3 text-sm"><option value="">{isEn ? 'Let the activity speak for itself' : 'ممكن تسيبه من غير تصنيف'}</option>{interestGroups.map((group) => <option key={group.id} value={group.id}>{isEn ? group.en : group.ar}</option>)}</select><span className="font-normal">{isEn ? 'Choose only if it genuinely describes what you tried together.' : 'اختار النوع لو مناسب، أو سيبه فاضي.'}</span><span className="mt-1">{isEn ? 'How did your child feel about it?' : 'طفلك كان مبسوط بالتجربة؟'}</span><select aria-label={isEn ? 'How did your child feel about it?' : 'طفلك كان مبسوط بالتجربة؟'} value={interestReaction} onChange={(event) => setInterestReaction(event.target.value)} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-white dark:bg-[#0D1B26] px-3 text-sm"><option value="">{isEn ? 'Not noted' : 'مش مسجل'}</option><option value="asked_again">{isEn ? 'Asked to do it again' : 'طلب يكرر التجربة'}</option><option value="engaged">{isEn ? 'Stayed engaged' : 'كان مندمج ومهتم'}</option><option value="curious">{isEn ? 'Asked questions' : 'سأل واستكشف'}</option><option value="neutral">{isEn ? 'Tried it calmly' : 'جرّب بهدوء'}</option><option value="not_interested">{isEn ? 'Was not interested today' : 'ماكانش مهتم النهارده'}</option><option value="uncertain">{isEn ? 'Not sure yet' : 'لسه مش واضح'}</option></select><span className="font-normal">{isEn ? 'One try does not decide what your child will like.' : 'لو طفلك محبّش حاجة مرة، ده مش معناه إنه مش هيحبها بعدين.'}</span></label>}
                {recordType === 'growth_measurement' && <div className="sm:col-span-2 grid grid-cols-1 min-[420px]:grid-cols-2 gap-2 rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/60 dark:bg-teal-950/20 p-3"><label className="flex flex-col gap-1 text-[11px] font-bold text-teal-800 dark:text-teal-200"><span>{isEn ? 'Height (cm)' : 'الطول المقاس (سم)'}</span><input type="number" min="1" max="250" step="0.1" inputMode="decimal" value={heightCm} onChange={(event) => setHeightCm(event.target.value)} placeholder={isEn ? 'e.g. 102.5' : 'مثال: 102.5'} className="min-h-11 rounded-lg border border-teal-200 dark:border-teal-900 bg-white dark:bg-[#0D1B26] px-3 text-sm" /></label><label className="flex flex-col gap-1 text-[11px] font-bold text-teal-800 dark:text-teal-200"><span>{isEn ? 'Weight (kg)' : 'الوزن المقاس (كجم)'}</span><input type="number" min="0.1" max="200" step="0.1" inputMode="decimal" value={weightKg} onChange={(event) => setWeightKg(event.target.value)} placeholder={isEn ? 'e.g. 16.2' : 'مثال: 16.2'} className="min-h-11 rounded-lg border border-teal-200 dark:border-teal-900 bg-white dark:bg-[#0D1B26] px-3 text-sm" /></label><p className="min-[420px]:col-span-2 text-[12px] leading-5 text-teal-800 dark:text-teal-200">{isEn ? 'Enter values from an actual measurement. Missing values are not estimated.' : 'أدخل القيم من قياس فعلي. لن يتم تقدير أي قيمة غير مسجلة.'}</p></div>}
                <textarea aria-label={isEn ? 'Notes and details (optional)' : 'ملاحظات وتفاصيل (اختياري)'} value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={4000} rows={2} placeholder={isEn ? 'Notes and details (optional)' : 'ملاحظات وتفاصيل (اختياري)'} className="min-h-[44px] sm:col-span-2 rounded-xl border border-[var(--color-border)] bg-white dark:bg-[#0D1B26] px-3 py-2 text-sm" />
                {/* aria-disabled مش disabled: حفظ بالكيبورد ما يطيّرش التركيز لأول الصفحة، والتحقق في handleSave. */}
                <button aria-disabled={saving || !title.trim() || (recordType === 'growth_measurement' && !(Number(heightCm) > 0 || Number(weightKg) > 0)) || undefined} type="submit" className="sm:col-span-2 min-h-11 rounded-xl bg-teal-600 text-white text-sm font-extrabold aria-disabled:opacity-50">
                  {saving ? (isEn ? 'Saving…' : 'جارٍ الحفظ…') : (isEn ? 'Save to child profile' : 'احفظ في ملف الطفل')}
                </button>
              </form>
              {(error || errorKind) && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 dark:border-rose-900/70 dark:bg-rose-950/25"
                >
                  <p className="min-w-0 flex-1 text-xs font-bold leading-relaxed text-rose-800 dark:text-rose-200">
                    {errorKind ? nourGentleErrorMessage(isEn, errorKind) : error}
                  </p>
                  {errorKind === 'load' && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void refresh()}
                      className="min-h-11 shrink-0 rounded-xl bg-white px-3.5 text-xs font-extrabold text-rose-800 shadow-sm transition-colors motion-reduce:transition-none hover:bg-rose-100 disabled:cursor-wait disabled:opacity-60 dark:bg-[#142430] dark:text-rose-200 dark:hover:bg-rose-950/50"
                    >
                      {loading ? (isEn ? 'Trying…' : 'بنجرّب…') : isEn ? 'Try again' : 'جرّبوا تاني'}
                    </button>
                  )}
                </div>
              )}
              {growthRecords.length > 0 && (
                <section data-testid="child-growth-history" className="rounded-2xl border border-teal-200/80 dark:border-teal-900 bg-gradient-to-br from-teal-50/80 to-white dark:from-teal-950/30 dark:to-[#101D26] p-3 space-y-3">
                  <div className="flex items-center justify-between gap-2"><div><h4 className="text-xs font-extrabold text-teal-900 dark:text-teal-100">{isEn ? 'Growth measurement history' : 'قياسات طول ووزن طفلك'}</h4><p className="mt-0.5 text-[11px] text-teal-800 dark:text-teal-200">{isEn ? 'Recorded values, oldest to newest' : 'القياسات اللي دخلتوها بنفسكم، من الأقدم للأحدث'}</p></div><span className="rounded-full bg-teal-100 dark:bg-teal-900/60 px-2.5 py-1 text-[11px] font-black text-teal-800 dark:text-teal-100">{growthRecords.length}</span></div>
                  <div className="flex gap-2 overflow-x-auto pb-1 snap-x">
                    {visibleGrowthRecords.map((record, index) => (
                      <article key={record.id} className="relative min-w-[138px] snap-start rounded-xl border border-teal-200/80 dark:border-teal-900 bg-white/90 dark:bg-[#142430] p-3">
                        {nourSafeDateLabel(record.occurred_at, isEn) && <time className="text-[11px] font-bold text-[var(--color-muted)]" dateTime={record.occurred_at}>{nourSafeDateLabel(record.occurred_at, isEn)}</time>}
                        {nourSafeGrowthMeasurement(record.details?.heightCm, 'heightCm') !== null && <div className="mt-2 flex items-baseline justify-between gap-1"><span className="text-[11px] text-teal-800 dark:text-teal-200">{isEn ? 'Height' : 'الطول'}</span><strong dir="ltr" className="text-sm text-teal-800 dark:text-teal-200">{nourFormatGrowthMeasurement(record.details?.heightCm, 'heightCm')} cm</strong></div>}
                        {nourSafeGrowthMeasurement(record.details?.weightKg, 'weightKg') !== null && <div className="mt-1 flex items-baseline justify-between gap-1"><span className="text-[11px] text-orange-800 dark:text-orange-200">{isEn ? 'Weight' : 'الوزن'}</span><strong dir="ltr" className="text-sm text-orange-800 dark:text-orange-200">{nourFormatGrowthMeasurement(record.details?.weightKg, 'weightKg')} kg</strong></div>}
                        {index < visibleGrowthRecords.length - 1 && <span className="absolute -end-2 top-1/2 z-10 grid h-5 w-5 -translate-y-1/2 place-items-center rounded-full bg-teal-600 text-[11px] text-white shadow">{isEn ? '›' : '‹'}</span>}
                      </article>
                    ))}
                  </div>
                  {growthWindow.hidden > 0 && (
                    <button type="button" onClick={() => { setVisibleGrowthCount(growthWindow.nextVisible); if (growthWindow.nextVisible >= growthRecords.length) focusPanel(); }} className="min-h-11 w-full rounded-xl border border-teal-200 dark:border-teal-900 px-3 text-xs font-extrabold text-teal-800 dark:text-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
                      {isEn ? `Show older measurements (${growthWindow.hidden} hidden)` : `عرض قياسات أقدم (${growthWindow.hidden} مخفية)`}
                    </button>
                  )}
                  {growthRecords.length === 1 && <p className="text-[12px] leading-5 text-teal-900 dark:text-teal-100">{isEn ? 'Add another dated measurement to begin comparing real changes over time.' : 'أضف قياسًا آخر بتاريخ مختلف علشان نقدر نتابع التغير الفعلي بمرور الوقت.'}</p>}
                </section>
              )}
              <section data-testid="child-interest-map" className="overflow-hidden rounded-2xl border border-sky-200/80 dark:border-sky-900/70 bg-gradient-to-br from-sky-50/90 via-white to-amber-50/60 dark:from-[#122A33] dark:via-[#142430] dark:to-[#29251D] p-3 sm:p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-black tracking-wide text-sky-700 dark:text-sky-300">{isEn ? 'THINGS YOUR CHILD LIKES' : 'حاجات طفلك بيحب يجربها'}</p>
                    <h4 className="mt-1 text-sm font-extrabold text-[var(--color-text)] dark:text-white">{isEn ? `${childName}’s explored interests` : `الحاجات اللي ${childName} جرّبها واهتم بيها`}</h4>
                    <p className="mt-1 text-[12px] leading-5 text-[var(--color-muted)]">{isEn ? 'A look at saved activities, not a test or a rating of your child.' : 'دي صورة من الحاجات اللي سجلتوها، مش اختبار ولا تقييم لطفلك.'}</p>
                    {profileInterests.trim() && (
                      <div className="mt-2 rounded-xl border border-amber-200/80 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/20 px-3 py-2">
                        <span className="block text-[11px] font-black text-amber-800 dark:text-amber-200">{isEn ? 'From the child profile' : 'من ملف الطفل'}</span>
                        <p className="mt-1 break-words text-[11px] leading-5 font-semibold text-[var(--color-text)] dark:text-white">{profileInterests.trim().slice(0, 240)}{profileInterests.trim().length > 240 ? '…' : ''}</p>
                      </div>
                    )}
                  </div>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-sky-100 dark:bg-sky-900/50 text-xl">🪁</span>
                </div>
                {interestRecords.length > 0 ? <>
                  <div className="flex flex-wrap gap-2">{interestGroups.map((group) => { const matchingCount = interestGroupCounts.get(group.id) || 0; if (!matchingCount) return null; return <div key={group.id} className="rounded-xl border border-sky-200/80 dark:border-sky-800 bg-white/80 dark:bg-[#172536] px-3 py-2"><span className="text-sm">{group.icon}</span><span className="ms-1.5 text-[11px] font-extrabold text-[var(--color-text)] dark:text-white">{isEn ? group.en : group.ar}</span><span className="ms-2 text-[11px] font-black text-sky-700 dark:text-sky-300">{matchingCount}</span></div>; })}</div>
                  <div className="space-y-2"><div className="flex items-center justify-between"><span className="text-[11px] font-extrabold text-[var(--color-text)] dark:text-white">{isEn ? 'Recently explored' : 'آخر حاجات جربها طفلك'}</span><span className="text-[11px] text-[var(--color-muted)]">{interestRecords.length} {isEn ? 'records' : 'تسجيلات'}</span></div><div className="flex gap-2 overflow-x-auto pb-1 snap-x">{interestRecords.slice(0, 8).map((record) => { const group = getInterestGroup(record); return <article key={record.id} className="min-w-[155px] max-w-[190px] snap-start rounded-xl border border-sky-100 dark:border-sky-900/70 bg-white/90 dark:bg-[#172536] p-3"><span className="text-lg">{group?.icon || (record.record_type === 'sports' ? '🏃' : record.record_type === 'education' ? '🧩' : '✨')}</span><p className="mt-1 text-xs font-extrabold text-[var(--color-text)] dark:text-white break-words leading-snug">{record.title}</p>{typeof record.details?.interestReaction === 'string' && ['asked_again','engaged','curious','neutral','not_interested','uncertain'].includes(record.details.interestReaction) && <span className="mt-1 inline-block rounded-full bg-sky-50 dark:bg-sky-950/50 px-2 py-1 text-[11px] font-bold text-sky-800 dark:text-sky-200">{{ asked_again: isEn ? 'Wants to repeat' : 'طلب يكررها', engaged: isEn ? 'Engaged' : 'مندمج', curious: isEn ? 'Curious' : 'فضولي', neutral: isEn ? 'Tried calmly' : 'جرّب بهدوء', not_interested: isEn ? 'Not today' : 'مش النهارده', uncertain: isEn ? 'Not sure yet' : 'لسه مش واضح' }[record.details.interestReaction] || ''}</span>}{nourSafeDateLabel(record.occurred_at, isEn, { day: 'numeric', month: 'short' }) && <time className="mt-1 block text-[11px] text-[var(--color-muted)]" dateTime={record.occurred_at}>{nourSafeDateLabel(record.occurred_at, isEn, { day: 'numeric', month: 'short' })}</time>}</article>; })}</div></div>
                </> : <div className="rounded-xl border border-dashed border-sky-300 dark:border-sky-800 bg-white/60 dark:bg-[#172536]/60 p-3"><p className="text-xs font-bold text-[var(--color-text)] dark:text-white">{isEn ? 'The best way to discover an interest is to try something together.' : 'عشان تعرفوا طفلك بيحب إيه، جرّبوا معاه حاجات مختلفة.'}</p><p className="mt-1 text-[12px] leading-5 text-[var(--color-muted)]">{isEn ? 'Try drawing, building, a short story, or a movement game. Save what you tried and how your child responded.' : 'ارسموا، ركّبوا مكعبات، احكوا قصة، أو العبوا لعبة حركة. سجّلوا عملتوا إيه وطفلك كان مبسوط قد إيه، من غير ضغط.'}</p></div>}
                <div className="border-t border-sky-200/70 dark:border-sky-900/70 pt-3"><div className="flex items-center justify-between gap-2"><div><h5 className="text-xs font-extrabold text-[var(--color-text)] dark:text-white">{isEn ? 'Try it together' : 'جرّبوا سوا'}</h5><p className="text-[12px] text-[var(--color-muted)]">{isEn ? 'Small ideas, no scores and no pressure' : 'أفكار بسيطة من غير درجات أو ضغط'}</p></div><span className="text-lg">💡</span></div><div className="mt-2 grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 gap-2">{[
                  { id: 'creative', icon: '🖍️', ar: 'ارسموا حكاية سوا', en: 'Draw a story together', type: 'hobby' as ChildLifeRecordType },
                  { id: 'discovery', icon: '🧪', ar: 'جرّبوا تجربة آمنة', en: 'Try a safe experiment', type: 'education' as ChildLifeRecordType },
                  { id: 'movement', icon: '⚽', ar: 'ابتكروا لعبة حركة', en: 'Invent a movement game', type: 'sports' as ChildLifeRecordType },
                  { id: 'learning', icon: '📖', ar: 'اختاروا قصة واقرؤوها', en: 'Choose and read a story', type: 'education' as ChildLifeRecordType },
                  { id: 'social', icon: '🧩', ar: 'ابنوا حاجة كفريق', en: 'Build something as a team', type: 'hobby' as ChildLifeRecordType },
                  { id: 'creative', icon: '🎵', ar: 'اعملوا إيقاع بالموجود', en: 'Make a rhythm together', type: 'hobby' as ChildLifeRecordType },
                ].map((idea, index) => <button key={`${idea.id}-${index}`} type="button" onClick={() => { setRecordType(idea.type); setInterestCategory(idea.id); setTitle((previous) => (previous.trim() ? previous : isEn ? idea.en : idea.ar)); setJustSaved(false); setActiveFilter(idea.type === 'education' ? 'learning' : 'interests'); formRef.current?.scrollIntoView({ behavior: motionEnabled && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto', block: 'start' }); titleInputRef.current?.focus({ preventScroll: true }); }} className={`min-h-[76px] rounded-xl border border-sky-100 dark:border-sky-900/70 bg-white/90 dark:bg-[#172536] p-2 text-start transition-colors motion-reduce:transition-none hover:border-sky-400 ${motionEnabled ? 'motion-safe:transition-transform motion-safe:hover:-translate-y-0.5' : ''}`}><span className="text-lg">{idea.icon}</span><span className="mt-1 block text-[12px] font-extrabold leading-4 text-[var(--color-text)] dark:text-white">{isEn ? idea.en : idea.ar}</span><span className="mt-1 block text-[12px] font-bold text-sky-700 dark:text-sky-300">{isEn ? 'Start this record →' : 'ابدأوا التسجيل من هنا ←'}</span></button>)}</div></div>
              </section>
              <div data-testid="child-timeline-insights" className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-extrabold text-[var(--color-text)] dark:text-white">{isEn ? 'Explore this child’s story' : 'حكاية طفلك يوم ورا يوم'}</h4>
                  <span className="text-[11px] text-[var(--color-muted)]">{isEn ? `${records.length} saved moments` : `${records.length} تسجيلات محفوظة`}</span>
                </div>
                <div className="grid grid-cols-2 min-[420px]:grid-cols-3 min-[640px]:grid-cols-5 gap-1.5">
                  {filterCards.map((card) => (
                    <button key={card.id} type="button" onClick={() => { setActiveFilter(card.id); setVisibleCount(20); }} aria-pressed={activeFilter === card.id}
                      className={`min-h-11 min-w-0 rounded-xl border p-2 text-center transition-colors motion-reduce:transition-none ${activeFilter === card.id ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40' : 'border-[var(--color-border)] bg-[var(--color-bg)] dark:bg-[#0D1B26]'}`}>
                      <span className="block text-base" aria-hidden="true">{card.icon}</span>
                      <span className="mt-1 block break-words text-[11px] leading-snug font-extrabold text-[var(--color-text)] dark:text-white">{isEn ? card.en : card.ar}</span>
                      <span className="mt-0.5 block text-xs font-black tabular-nums text-teal-700 dark:text-teal-300">{card.count}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                {loading && records.length > 0 && <p role="status" className="text-xs text-[var(--color-muted)]">{isEn ? 'Updating…' : 'بنجدّد…'}</p>}
                {loading && records.length === 0 ? <p role="status" className="text-xs text-[var(--color-muted)]">{isEn ? 'Loading records…' : 'جارٍ تحميل السجل…'}</p> :
                  visibleRecords.length === 0 ? <p className="text-xs text-[var(--color-muted)]">{records.length === 0 ? (isEn ? 'No records yet. Add the first moment above.' : 'لسه مفيش حاجة اتسجلت. ابدأوا بأول تسجيل من فوق.') : (isEn ? 'Nothing has been saved here yet.' : 'لسه مفيش حاجة متسجلة هنا.')}</p> :
                  visibleRecords.slice(0, visibleCount).map((record) => (
                    <article key={record.id} className="rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-teal-700 dark:text-teal-300">{isEn ? (LABELS[record.record_type] ?? LABELS.other).en : (LABELS[record.record_type] ?? LABELS.other).ar}</span>
                        {nourSafeDateLabel(record.occurred_at, isEn) && <time className="text-[11px] text-[var(--color-muted)]" dateTime={record.occurred_at}>{nourSafeDateLabel(record.occurred_at, isEn)}</time>}
                      </div>
                      <h4 className="mt-1 break-words text-sm font-bold text-[var(--color-text)] dark:text-[#F8FAFC]">{record.title}</h4>
                      {record.record_type === 'growth_measurement' && (nourSafeGrowthMeasurement(record.details?.heightCm, 'heightCm') !== null || nourSafeGrowthMeasurement(record.details?.weightKg, 'weightKg') !== null) && <div className="mt-2 flex flex-wrap gap-2">{nourSafeGrowthMeasurement(record.details?.heightCm, 'heightCm') !== null && <span dir="ltr" className="rounded-lg bg-teal-50 dark:bg-teal-950/30 px-2.5 py-1 text-xs font-extrabold text-teal-800 dark:text-teal-200">📏 {nourFormatGrowthMeasurement(record.details?.heightCm, 'heightCm')} cm</span>}{nourSafeGrowthMeasurement(record.details?.weightKg, 'weightKg') !== null && <span dir="ltr" className="rounded-lg bg-orange-50 dark:bg-orange-950/30 px-2.5 py-1 text-xs font-extrabold text-orange-800 dark:text-orange-200">⚖️ {nourFormatGrowthMeasurement(record.details?.weightKg, 'weightKg')} kg</span>}</div>}
                      {record.notes && <p className="mt-1 break-words text-xs leading-6 whitespace-pre-wrap text-[var(--color-muted)]">{record.notes}</p>}
                    </article>
                  ))}
                {visibleRecords.length > visibleCount && (
                  <button type="button" onClick={() => { setVisibleCount((count) => count + 20); if (visibleCount + 20 >= visibleRecords.length) focusPanel(); }} className="min-h-11 w-full rounded-xl border border-[var(--color-border)] px-3 text-xs font-extrabold text-teal-700 dark:text-teal-300">
                    {isEn ? `Show more (${visibleRecords.length - visibleCount} more)` : `عرض المزيد (${visibleRecords.length - visibleCount} كمان)`}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
};
