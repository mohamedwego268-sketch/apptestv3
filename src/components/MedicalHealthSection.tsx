import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  ChildProfile,
  CommercialCatalogItem,
  CountryCode,
  CurrencyCode,
  LanguageCode,
  MediaContentItem,
  calculateChildAge,
  convertCatalogPrice,
  formatCurrency,
  getCountryMetadata,
  locText,
} from '../domain/familySpaceCore';
import { ThreeDChildAvatar } from './ThreeDVisuals';
import { SectionToolsDrawer } from './SectionToolsDrawer';
import {
  CompareArrowsIcon,
  FriendlyEmptyState,
  MasterPatternCard,
  PrimaryCtaButton,
} from './DesignSystem';
import { ChildGrowthChart } from './ChildGrowthChart';
import { NourAgentMoment, nourFocusSoon, nourFormatGrowthMeasurement, nourIsRealDateKey, nourLocalDateKey, nourListWindow, nourSafeGrowthMeasurement, taskTimeToMinutes } from '../features/NourDailyDelight';
import { useNekbaarDialogFocus } from './NekbaarAgentAvatar';

interface MedicalHealthSectionProps {
  kids: ChildProfile[];
  doctorsAndClinics: CommercialCatalogItem[];
  medicalArticles: MediaContentItem[];
  country: CountryCode;
  city: string;
  currency: CurrencyCode;
  language: LanguageCode;
  savedMediaIds: number[];
  darkMode?: boolean;
  onToggleSaveMedia: (id: number) => void;
  onBookDoctorAppointment: (doctorName: string, childId: number | null, date: string, time: string, note: string) => void;
  onShowToast: (msg: string) => void;
}

export const MedicalHealthSection: React.FC<MedicalHealthSectionProps> = ({
  kids,
  doctorsAndClinics,
  medicalArticles,
  country,
  city,
  currency,
  language,
  savedMediaIds,
  darkMode,
  onToggleSaveMedia,
  onBookDoctorAppointment,
  onShowToast,
}) => {
  const isEn = language === 'en';
  // الصحة ما بيوصلهاش دور الأب/الأم في props، فما بنمررش profile خالص:
  // سياق NekbaarAgentProfileProvider بيقرر (أم مرجانية/غيرها تيل)،
  // وبره السياق الافتراضي محايد. كده ملف الأم يوصل هنا من غير تعديل.
  const hasRecordedHealth = kids.some(
    (kid) =>
      nourSafeGrowthMeasurement(kid.growthHeightCm, 'heightCm') !== null ||
      nourSafeGrowthMeasurement(kid.growthWeightKg, 'weightKg') !== null ||
      kid.vaccinationsNote,
  );
  const displayCity = locText(city, language);
  const [activeTab, setActiveTab] = useState<'doctors' | 'child_records' | 'sos_dosage' | 'articles'>('doctors');
  const [filterByUserCity, setFilterByUserCity] = useState<boolean>(false);
  const [specialtyFilter, setSpecialtyFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [bookingDoctor, setBookingDoctor] = useState<CommercialCatalogItem | null>(null);
  const [bookingChildId, setBookingChildId] = useState<number>(kids[0]?.id || 0);
  const [bookingDate, setBookingDate] = useState<string>('');
  const [bookingTime, setBookingTime] = useState<string>('');
  const [bookingNote, setBookingNote] = useState<string>('');
  const [readingArticle, setReadingArticle] = useState<MediaContentItem | null>(null);
  // فتح/قفل الحجز يصفّر الملاحظة والتاريخ: ملاحظة طبيب ما تروحش لطبيب تاني.
  const bookingSubmittedRef = useRef(false);
  const openBooking = (doc: CommercialCatalogItem) => {
    bookingSubmittedRef.current = false;
    setBookingDate('');
    setBookingTime('');
    setBookingNote('');
    setBookingDoctor(doc);
  };
  const closeBooking = () => {
    setBookingDoctor(null);
    setBookingDate('');
    setBookingTime('');
    setBookingNote('');
  };

  const [comparedDoctorIds, setComparedDoctorIds] = useState<number[]>([]);
  const [visibleDoctorCount, setVisibleDoctorCount] = useState<number>(6);
  // حبس تركيز مودالات الصحة بخطاف سارة: تركيز أولي هادي، Tab بيلف جوه،
  // Escape بيقفل، وإرجاع التركيز للي فتح المودال.
  const bookingDialogRef = useNekbaarDialogFocus<HTMLDivElement>({
    open: Boolean(bookingDoctor),
    onEscape: () => closeBooking(),
  });
  const guideDialogRef = useNekbaarDialogFocus<HTMLDivElement>({
    open: Boolean(readingArticle),
    onEscape: () => setReadingArticle(null),
  });
  // طفل الحجز لازم يكون من الأطفال الحاليين فعلًا، مش قيمة قديمة.
  useEffect(() => {
    if (kids.length > 0 && !kids.some((kid) => kid.id === bookingChildId)) {
      setBookingChildId(kids[0].id);
      // الطفل اتبدل غصب عنا (اتحذف مثلًا): ملاحظة/موعد الطفل السابق ما يروحوش لغيره.
      if (bookingDoctor) {
        setBookingDate('');
        setBookingTime('');
        setBookingNote('');
      }
    }
    // bookingDoctor للقراءة بس هنا؛ إعادة التشغيل عند فتحه مش مطلوبة.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kids, bookingChildId]);
  const [visibleArticleCount, setVisibleArticleCount] = useState<number>(4);
  const [growthOpen, setGrowthOpen] = useState<boolean>(false);
  // حد عرض لسجلات الأطفال: أول دفعة، والباقي بعدد مخفي صريح.
  const [visibleKidCount, setVisibleKidCount] = useState<number>(12);
  const kidWindow = nourListWindow(kids.length, visibleKidCount, 12);
  const visibleKids = kids.slice(0, kidWindow.shown);
  // تغيير البحث/الفلتر يرجّع القائمة لأول دفعة، مش تفضل كل النتائج مرسومة.
  useEffect(() => {
    setVisibleDoctorCount(6);
  }, [searchQuery, filterByUserCity, specialtyFilter, country, city]);
  useEffect(() => {
    setVisibleArticleCount(4);
  }, [medicalArticles]);

  const handleToggleCompareDoctor = (doc: CommercialCatalogItem) => {
    const exists = comparedDoctorIds.includes(doc.id);
    // المقارنة ٣ بالكتير: إضافة رابع بتطيّر الأقدم، والرسالة تقول كده
    // بصراحة بدل ما يختفي من المقارنة من غير ما حد ياخد باله.
    const droppedDoctor =
      !exists && comparedDoctorIds.length >= 3
        ? doctorsAndClinics.find((item) => item.id === comparedDoctorIds[0])
        : undefined;
    setComparedDoctorIds(
      exists
        ? comparedDoctorIds.filter((id) => id !== doc.id)
        : [...comparedDoctorIds.slice(-2), doc.id]
    );
    onShowToast(
      exists
        ? isEn
          ? `Removed “${doc.nameEn}” from comparison ✓`
          : `اتشالت «${doc.name}» من المقارنة ✓`
        : droppedDoctor
          ? isEn
            ? `Added “${doc.nameEn}” — comparison holds 3, so “${droppedDoctor.nameEn}” left it ✓`
            : `اتضافت «${doc.name}» — المقارنة ٣ بالكتير، فخرجت «${droppedDoctor.name}» منها ✓`
          : isEn
            ? `Added “${doc.nameEn}” to comparison ✓`
            : `اتضافت «${doc.name}» للمقارنة ✓`
    );
  };

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return doctorsAndClinics.filter((doc) => {
      const matchesCountry = doc.country === 'ALL' || doc.country === country;
      const matchesCity =
        !filterByUserCity ||
        doc.city.includes(city) ||
        doc.city.includes('أونلاين');
      const matchesSpecialty =
        specialtyFilter === 'all' ||
        (specialtyFilter === 'pediatrics' && doc.category === 'doctor') ||
        (specialtyFilter === 'psychology' && doc.category === 'consultation');
      if (!matchesCountry || !matchesCity || !matchesSpecialty) return false;
      if (!q) return true;
      const haystack = `${doc.name} ${doc.nameEn} ${doc.description} ${doc.city}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [doctorsAndClinics, country, city, filterByUserCity, specialtyFilter, searchQuery]);

  // دفعات محدودة: «المزيد» يزوّد دفعة، مش يرسم الكتالوج كله مرة واحدة.
  const doctorWindow = nourListWindow(filteredDoctors.length, visibleDoctorCount, 12);
  const visibleDoctors = filteredDoctors.slice(0, doctorWindow.shown);
  const savedMediaIdSet = useMemo(() => new Set(savedMediaIds), [savedMediaIds]);
  const articleWindow = nourListWindow(medicalArticles.length, visibleArticleCount, 8);
  const visibleArticles = medicalArticles.slice(0, articleWindow.shown);
  // مقارنة بأسماء ورسوم حقيقية من الكتالوج الحالي بس، مش معرّفات قديمة.
  const comparedDoctors = comparedDoctorIds
    .map((id) => doctorsAndClinics.find((doc) => doc.id === id))
    .filter((doc): doc is CommercialCatalogItem => Boolean(doc));

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingDoctor || bookingSubmittedRef.current) return;
    const now = new Date();
    const bookingMinutes = taskTimeToMinutes(bookingTime);
    if (
      !nourIsRealDateKey(bookingDate) ||
      bookingDate < nourLocalDateKey() ||
      // موعد النهاردة بوقت فات ما يتسجلش كأنه جاي.
      (bookingTime && !Number.isFinite(bookingMinutes)) ||
      (bookingDate === nourLocalDateKey() &&
        bookingTime &&
        bookingMinutes <= now.getHours() * 60 + now.getMinutes())
    ) {
      onShowToast(
        isEn
          ? 'Choose a date and time from now onwards, at your pace.'
          : 'اختاروا تاريخ ووقت من دلوقتي لقدام، على مهلكم.'
      );
      return;
    }
    bookingSubmittedRef.current = true;
    onBookDoctorAppointment(
      isEn ? bookingDoctor.nameEn : bookingDoctor.name,
      bookingChildId || null,
      bookingDate,
      bookingTime,
      bookingNote
    );
    closeBooking();
  };


  // أزرار الحالات الفاضية و«المزيد» الأخير بتختفي بعد الضغطة: التركيز يرجع للقسم.
  const sectionRef = useRef<HTMLElement | null>(null);
  const focusSection = () => nourFocusSoon(() => sectionRef.current);

  return (
    <section ref={sectionRef} tabIndex={-1} className="space-y-5 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]" aria-label={isEn ? 'Health' : 'الصحة'}>
      <div>
        <h2 className="text-lg sm:text-xl font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
          {isEn ? 'Health' : 'الصحة'}
        </h2>
        <p className="mt-0.5 text-xs font-bold text-[var(--color-muted)]">
          {isEn
            ? `Near ${displayCity}.`
            : `بالقرب من ${city}.`}
        </p>
      </div>

      {/* لحظة هادية واحدة حسب القسم المفتوح، من غير أي ادعاء طبي */}
      <NourAgentMoment
        testId="medical-agent-moment"
        size={40}
        isEn={isEn}
        mood={activeTab === 'child_records' && kids.length === 0 ? 'welcome' : 'idle'}
        textAr={
          activeTab === 'child_records'
            ? kids.length === 0
              ? 'لسه مفيش سجل هنا، على مهلكم خالص'
              : hasRecordedHealth
                ? 'اللي اتسجل موجود هنا، والباقي على مهله'
                : 'لسه مفيش قياسات متسجلة، وده عادي'
            : activeTab === 'sos_dosage'
              ? 'خليكم هاديين، دي خطوات استعداد بس'
              : activeTab === 'articles'
                ? 'اقروا على مهلكم، معلومة معلومة'
                : 'خطوة خطوة، من غير استعجال'
        }
        textEn={
          activeTab === 'child_records'
            ? kids.length === 0
              ? 'No record here yet — no rush at all'
              : hasRecordedHealth
                ? 'What is recorded lives here; the rest can wait'
                : 'No measures recorded yet — that is okay'
            : activeTab === 'sos_dosage'
              ? 'Stay calm — these are preparation steps only'
              : activeTab === 'articles'
                ? 'Read at your pace, one guide at a time'
                : 'One step at a time, no rush'
        }
      />

      <div
        className="grid grid-cols-2 gap-1.5 p-1.5 rounded-[20px] bg-emerald-50/90 dark:bg-[#101D26] border border-emerald-200/80 dark:border-[#1E3646]"
        role="group"
        aria-label={isEn ? 'Health sections' : 'أقسام الصحة'}
      >
        {(
          [
            { id: 'doctors', label: isEn ? '👩‍⚕️ Doctors & clinics' : '👩‍⚕️ الأطباء والعيادات' },
            { id: 'child_records', label: isEn ? '💉 Growth & vaccines' : '💉 التطعيمات والنمو' },
            { id: 'sos_dosage', label: isEn ? '🚑 Emergency readiness' : '🚑 الاستعداد للطوارئ' },
            { id: 'articles', label: isEn ? '📋 Quick guides' : '📋 أدلة سريعة' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            id={tab.id === 'sos_dosage' ? 'medical-sos-dosage-tab-btn' : undefined}
            type="button"
            aria-pressed={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[48px] min-w-0 break-words px-2.5 py-2 rounded-xl text-xs sm:px-3 sm:text-sm font-extrabold transition-colors motion-reduce:transition-none text-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] ${
              activeTab === tab.id
                ? tab.id === 'sos_dosage'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'bg-[#0d9488] text-white shadow-2xs'
                : 'text-emerald-950 dark:text-[#F8FAFC] hover:bg-emerald-100/70 dark:hover:bg-[#142430]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'doctors' && (
      <SectionToolsDrawer
        language={language}
        sectionId="medical"
        titleAr="اختيارات العرض والبحث"
        titleEn="Search & view options"
        badgeCount={(filterByUserCity ? 1 : 0) + (specialtyFilter !== 'all' ? 1 : 0)}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholderAr="🔍 ابحثوا عن طبيب أو عيادة…"
        searchPlaceholderEn="🔍 Search for a doctor or clinic…"
      >
        <div className="space-y-3">
          <div className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-control-muted)] p-2.5">
            <button
              type="button"
              aria-pressed={filterByUserCity}
              onClick={() => setFilterByUserCity((prev) => !prev)}
              className={`w-full min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] ${
                filterByUserCity
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                  : 'bg-[var(--color-surface)] dark:bg-[#101D26] text-[var(--color-text)] border-[var(--color-border)] dark:border-[#1E3646]'
              }`}
            >
              📍 {isEn ? `Near ${displayCity}` : `بالقرب من (${city})`}
            </button>

            <div className="space-y-1">
              <label htmlFor="medical-specialty-filter" className="block text-[11px] font-extrabold text-[var(--color-muted)]">
                {isEn ? 'Specialty' : 'التخصص'}
              </label>
              <select
                id="medical-specialty-filter"
                value={specialtyFilter}
                onChange={(e) => setSpecialtyFilter(e.target.value)}
                aria-label={isEn ? 'Specialty' : 'التخصص'}
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] dark:bg-[#142430] px-3 py-1.5 text-xs font-extrabold text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
              >
                <option value="all">{isEn ? 'All specialties' : 'كل التخصصات'}</option>
                <option value="pediatrics">{isEn ? '🩺 Pediatrics & Growth' : '🩺 طب الأطفال والنمو'}</option>
                <option value="psychology">{isEn ? '🧠 Psychology & Speech' : '🧠 إرشاد نفسي وتخاطب'}</option>
              </select>
            </div>
          </div>
        </div>
      </SectionToolsDrawer>
      )}

      {/* TAB 1: DOCTORS, PEDIATRICIANS & PSYCHOLOGISTS DIRECTORY */}
      {activeTab === 'doctors' && (
        <div className="space-y-3">
          {filteredDoctors.length === 0 ? (
            <FriendlyEmptyState
              presence="none"
              id="empty-doctors-state"
              iconId="search"
              tone="emerald"
              title={isEn ? 'No results here yet' : 'لسه مفيش نتائج هنا'}
              subtitle={
                isEn
                  ? 'Try another word, or see everyone again with one tap.'
                  : 'جرّبوا كلمة تانية، أو شوفوا الكل تاني بضغطة واحدة.'
              }
              actionLabel={isEn ? 'See everyone' : 'شوفوا الكل'}
              onAction={() => {
                setSearchQuery('');
                setFilterByUserCity(false);
                setSpecialtyFilter('all');
                focusSection();
              }}
            />
          ) : (
          <>
          <p className="text-xs font-bold text-[var(--color-muted)]" role="note">
            {isEn
              ? 'Example listings with illustrative fees — booking is not confirmed here; please check with the provider.'
              : 'بيانات وأسعار توضيحية، والحجز مش بيتم هنا؛ تأكدوا من الجهة نفسها.'}
          </p>
          {comparedDoctors.length > 0 && (
            <div className="rounded-2xl border border-teal-200/80 bg-teal-50/70 p-3 dark:border-[#1E3646] dark:bg-[#101D26]" role="status">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-black text-teal-950 dark:text-[#A5F3FC]">{isEn ? 'Comparing' : 'المقارنة'} ({comparedDoctors.length}/3)</p>
                <button type="button" onClick={() => { setComparedDoctorIds([]); focusSection(); }} className="min-h-11 rounded-xl px-3 text-[11px] font-extrabold text-teal-800 underline dark:text-teal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]">{isEn ? 'Clear comparison' : 'امسحوا المقارنة'}</button>
              </div>
              <ul className="mt-1 grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-3">
                {comparedDoctors.map((doc) => {
                  const fee = convertCatalogPrice(doc.priceEGP, doc.priceSAR, currency);
                  return (
                    <li key={doc.id} className="min-w-0 break-words rounded-xl bg-white/85 px-2.5 py-2 text-[11px] font-bold text-[var(--color-text)] dark:bg-[#142430] dark:text-[#F8FAFC]">
                      {isEn ? doc.nameEn : doc.name}
                      <span dir="ltr" className="mt-0.5 block tabular-nums text-teal-800 dark:text-[#A5F3FC]">{Number.isFinite(fee) && fee > 0 ? formatCurrency(fee, currency, language) : isEn ? 'Fee not stated' : 'الرسوم مش مذكورة'}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleDoctors.map((doc) => {
              const fee = convertCatalogPrice(doc.priceEGP, doc.priceSAR, currency);
              // رسوم صفر/تالفة ما تتعرضش «0» كأنها سعر حقيقي.
              const hasFee = Number.isFinite(fee) && fee > 0;
              const isPediatrics = doc.category === 'doctor';
              const isCompared = comparedDoctorIds.includes(doc.id);
              return (
                <MasterPatternCard
                  key={doc.id}
                  tone={isPediatrics ? 'emerald' : 'teal'}
                  categoryKey="doctor"
                  itemIdOrIndex={doc.id}
                  darkMode={darkMode}
                  onThumbnailClick={() => openBooking(doc)}
                  topLeftBadge={
                    isPediatrics
                      ? isEn
                        ? 'Pediatrics & Growth'
                        : 'طب الأطفال والنمو'
                      : isEn
                      ? 'Psychology & Speech'
                      : 'إرشاد نفسي وتخاطب'
                  }
                  title={isEn ? doc.nameEn : doc.name}
                  metaLeft={
                    <span>
                      📍 {locText(doc.city, language)}
                    </span>
                  }
                  footerLeft={
                    <div className="flex flex-col">
                      <span className="text-[11px] font-bold text-[var(--color-muted)] dark:text-[#94A3B8]">
                        {isEn ? 'Fee:' : 'الرسوم:'}
                      </span>
                      <span dir="ltr" className="text-xs font-extrabold text-emerald-900 dark:text-[#A5F3FC] tabular-nums">
                        {hasFee ? formatCurrency(fee, currency, language) : isEn ? 'Not stated' : 'مش مذكورة'}
                      </span>
                    </div>
                  }
                  footerRight={
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleCompareDoctor(doc)}
                        aria-pressed={isCompared}
                        title={isEn ? 'Compare clinic' : 'مقارنة العيادة'}
                        aria-label={
                          isEn
                            ? `Compare ${doc.nameEn}`
                            : `مقارنة ${doc.name}`
                        }
                        className={`min-h-[44px] min-w-[44px] px-2 rounded-lg border text-[11px] font-extrabold flex items-center justify-center gap-1 transition-colors motion-reduce:transition-none motion-safe:active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] ${
                          isCompared
                            ? 'bg-[#0d9488] border-[#0d9488] text-white'
                            : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#A5F3FC] hover:border-[#0d9488]'
                        }`}
                      >
                        <CompareArrowsIcon size={13} />
                      </button>
                      <PrimaryCtaButton
                        variant="emerald"
                        size="sm"
                        onClick={() => openBooking(doc)}
                      >
                        📅 {isEn ? 'Save appointment request' : 'سجّلوا طلب موعد'}
                      </PrimaryCtaButton>
                    </div>
                  }
                />
              );
            })}
          </div>
          </>
          )}
          {doctorWindow.hidden > 0 && (
            <button
              type="button"
              onClick={() => { setVisibleDoctorCount(doctorWindow.nextVisible); if (doctorWindow.nextVisible >= filteredDoctors.length) focusSection(); }}
              className="min-h-[48px] w-full rounded-[20px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] px-4 py-2 text-sm font-extrabold text-[#0d9488] dark:text-[#2DD4BF] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
            >
              {isEn
                ? `Show more (${doctorWindow.hidden} more)`
                : `عرض المزيد (${doctorWindow.hidden} كمان)`}
            </button>
          )}
        </div>
      )}

      {/* TAB 2: CHILD VACCINATIONS, GROWTH & PRIVATE HEALTH RECORDS */}
      {activeTab === 'child_records' && (
        <div className="space-y-5 animate-tab-enter motion-reduce:animate-none">
          {kids.length > 0 && (
            <details open={growthOpen} onToggle={(event) => setGrowthOpen(event.currentTarget.open)} className="group rounded-[20px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26]">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] [&::-webkit-details-marker]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] rounded-[20px]">
                <span>{isEn ? 'Growth over time' : 'نموهم مع الوقت'}</span>
                <span className="text-[var(--color-muted)] transition-transform motion-reduce:transition-none group-open:rotate-180" aria-hidden="true">⌄</span>
              </summary>
              {growthOpen && (
              <div className="px-2 pb-2">
                <ChildGrowthChart
                  kids={kids}
                  language={language}
                  darkMode={Boolean(darkMode)}
                />
              </div>
              )}
            </details>
          )}

          {kids.length === 0 ? (
            <FriendlyEmptyState
              presence="none"
              id="empty-health-record-state"
              iconId="health"
              tone="emerald"
              title={isEn ? 'No health record here yet' : 'لسه مفيش سجل صحي هنا'}
              subtitle={
                isEn
                  ? 'Their record will live here once a child is added — for now, see the doctors.'
                  : 'السجل هيظهر هنا بعد إضافة طفل، ودلوقتي شوفوا الأطباء والعيادات.'
              }
              actionLabel={isEn ? 'See doctors & clinics' : 'شوفوا الأطباء والعيادات'}
              onAction={() => { setActiveTab('doctors'); focusSection(); }}
            />
          ) : (
          <>
          <p className="text-[12px] font-bold leading-relaxed text-[var(--color-muted)]" role="note">
            {isEn
              ? '🔒 Before adding sensitive details, check who can see them in family permissions. Only record what you are comfortable sharing there.'
              : '🔒 قبل ما تضيفوا تفاصيل حساسة، راجعوا مين يقدر يشوفها من صلاحيات الأسرة، وسجّلوا بس اللي مرتاحين لمشاركته هناك.'}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleKids.map((kid) => {
              const age = calculateChildAge(kid.birth, language);
              const safeHeightCm = nourFormatGrowthMeasurement(kid.growthHeightCm, 'heightCm');
              const safeWeightKg = nourFormatGrowthMeasurement(kid.growthWeightKg, 'weightKg');
              return (
                <MasterPatternCard
                  key={kid.id}
                  tone="teal"
                  categoryKey="medical"
                  itemIdOrIndex={kid.id}
                  darkMode={darkMode}
                  topLeftBadge={age.label}
                  titlePrefixSlot={
                    <ThreeDChildAvatar
                      name={kid.name}
                      gender={kid.gender}
                      stageCode={age.stageCode}
                      accessoryTheme={kid.avatarTheme || 'astronaut'}
                      photoDataUrl={kid.photoDataUrl}
                      useIllustratedAvatar={kid.useIllustratedAvatar}
                      size="sm"
                    />
                  }
                  title={locText(kid.name, language)}
                  metaLeft={
                    <span>
                      👶 {age.stageTitle}
                    </span>
                  }
                  bodyContent={
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2 text-center">
                        <div className="min-w-0 break-words rounded-xl bg-white/90 dark:bg-[#142430] border border-teal-100 dark:border-[#1E3646] p-2 shadow-2xs">
                          <div className="text-[11px] text-teal-900 dark:text-[#94A3B8] font-bold">
                            📏 {isEn ? 'Height' : 'الطول'}
                          </div>
                          <div dir="ltr" className="text-xs sm:text-sm font-extrabold text-teal-950 dark:text-[#2DD4BF] tabular-nums mt-0.5">
                            {safeHeightCm !== null ? `${safeHeightCm} cm` : isEn ? 'Not recorded yet' : 'لسه ما اتسجلش'}
                          </div>
                        </div>
                        <div className="min-w-0 break-words rounded-xl bg-white/90 dark:bg-[#142430] border border-teal-100 dark:border-[#1E3646] p-2 shadow-2xs">
                          <div className="text-[11px] text-teal-900 dark:text-[#94A3B8] font-bold">
                            📊 {isEn ? 'Weight' : 'الوزن'}
                          </div>
                          <div dir="ltr" className="text-xs sm:text-sm font-extrabold text-teal-950 dark:text-[#FB923C] tabular-nums mt-0.5">
                            {safeWeightKg !== null ? `${safeWeightKg} kg` : isEn ? 'Not recorded yet' : 'لسه ما اتسجلش'}
                          </div>
                        </div>
                        <div className="min-w-0 break-words rounded-xl bg-white/90 dark:bg-[#142430] border border-teal-100 dark:border-[#1E3646] p-2 shadow-2xs">
                          <div className="text-[11px] text-teal-900 dark:text-[#94A3B8] font-bold">
                            🩸 {isEn ? 'Blood' : 'الفصيلة'}
                          </div>
                          <div dir="ltr" className="text-xs sm:text-sm font-extrabold text-teal-950 dark:text-[#F8FAFC] tabular-nums mt-0.5">
                            {kid.bloodType || (isEn ? 'Not recorded yet' : 'لسه ما اتسجلتش')}
                          </div>
                        </div>
                      </div>

                      <div className="break-words rounded-xl bg-white/90 dark:bg-[#142430] border border-teal-100 dark:border-[#1E3646] p-2.5 space-y-1 text-xs">
                        <div className="text-[var(--color-muted)] dark:text-[#94A3B8] font-semibold">
                          💉{' '}
                          {kid.vaccinationsNote
                            ? locText(kid.vaccinationsNote, language)
                            : isEn
                            ? 'Vaccinations not recorded yet.'
                            : 'لسه ما اتسجلتش التطعيمات هنا.'}
                        </div>
                        {kid.healthNotePrivate && (
                          <div className="pt-1 border-t border-teal-100 dark:border-[#1E3646] text-[var(--color-muted)] dark:text-[#94A3B8] font-semibold">
                            🔒 {locText(kid.healthNotePrivate, language)}
                          </div>
                        )}
                      </div>
                    </div>
                  }
                />
              );
            })}
          </div>
          </>
          )}
          {kidWindow.hidden > 0 && (
            <button
              type="button"
              onClick={() => { setVisibleKidCount(kidWindow.nextVisible); if (kidWindow.nextVisible >= kids.length) focusSection(); }}
              className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] px-3 text-xs font-extrabold text-[#0d9488] dark:text-[#2DD4BF] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
            >
              {isEn ? `Show more children (${kidWindow.hidden} hidden)` : `عرض أطفال أكتر (${kidWindow.hidden} مخفيين)`}
            </button>
          )}
        </div>
      )}

      {/* TAB 2B: FAMILY EMERGENCY PREPAREDNESS — NO DOSAGE OR DIAGNOSIS */}
      {activeTab === 'sos_dosage' && (
        <div id="sos-dosage-quick-hub" data-testid="sos-dosage-quick-hub" className="space-y-4 animate-tab-enter motion-reduce:animate-none">
          <div className="rounded-2xl border-2 border-amber-300 dark:border-amber-600/50 bg-amber-50 dark:bg-[#1F1A14] p-4 flex items-start gap-3">
            <span className="text-2xl shrink-0">⚠️</span>
            <div className="space-y-1">
              <h3 className="text-sm font-black text-amber-950 dark:text-amber-200">
                {isEn ? 'Emergency information — preparation only' : 'معلومات الطوارئ — للاستعداد فقط'}
              </h3>
              <p className="text-xs font-semibold leading-relaxed text-amber-900 dark:text-amber-100">
                {isEn
                  ? 'This page does not diagnose, recommend medicines, or calculate doses. For an emergency, contact the official local emergency service immediately.'
                  : 'القسم ده لا يشخّص الحالات ولا يوصي بأدوية أو يحسب جرعات. في أي حالة طارئة، تواصل فورًا مع جهة الطوارئ الرسمية في بلدك.'}
              </p>
            </div>
          </div>
          {/* Official Country Emergency Numbers Card */}
          {(() => {
            const countryMeta = getCountryMetadata(country);
            return (
              <div
                data-testid="medical-country-emergency-card"
                className="rounded-2xl border border-rose-200 dark:border-[#1E3646] bg-white dark:bg-[#142430] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-extrabold text-[var(--color-text)]">
                    {countryMeta.flag}{' '}
                    {isEn
                      ? `Official Emergency Numbers — ${countryMeta.nameEn}`
                      : `أرقام الطوارئ الرسمية — ${countryMeta.nameAr}`}
                  </h4>
                  <a href={`tel:${countryMeta.emergencyNumbers.childHelpline.replace(/[^+0-9]/g, '')}`} className="inline-flex min-h-11 items-center rounded-full bg-rose-600 px-3 py-0.5 text-xs font-black tabular-nums text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2">
                    {isEn
                      ? `Child Helpline: ${countryMeta.emergencyNumbers.childHelpline}`
                      : `نجدة الطفل: ${countryMeta.emergencyNumbers.childHelpline}`}
                  </a>
                </div>
                <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2 text-center">
                  <div className="min-w-0 break-words rounded-xl bg-rose-50 dark:bg-[#101D26] p-2.5 border border-rose-200/70 dark:border-[#1E3646]">
                    <div className="text-[11px] font-bold text-[var(--color-muted)]">
                      🚑 {isEn ? 'Ambulance' : 'الإسعاف'}
                    </div>
                    <a dir="ltr" href={`tel:${countryMeta.emergencyNumbers.ambulance.replace(/[^+0-9]/g, '')}`} aria-label={isEn ? `Call ${countryMeta.emergencyNumbers.ambulance}` : `اتصال بـ${countryMeta.emergencyNumbers.ambulance}`} className="inline-flex min-h-11 items-center justify-center rounded-lg px-2 text-base font-black text-rose-700 underline decoration-rose-300 underline-offset-4 dark:text-rose-300 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600">
                      {countryMeta.emergencyNumbers.ambulance}
                    </a>
                  </div>
                  <div className="min-w-0 break-words rounded-xl bg-rose-50 dark:bg-[#101D26] p-2.5 border border-rose-200/70 dark:border-[#1E3646]">
                    <div className="text-[11px] font-bold text-[var(--color-muted)]">
                      🚓 {isEn ? 'Police' : 'الشرطة'}
                    </div>
                    <a dir="ltr" href={`tel:${countryMeta.emergencyNumbers.police.replace(/[^+0-9]/g, '')}`} aria-label={isEn ? `Call ${countryMeta.emergencyNumbers.police}` : `اتصال بـ${countryMeta.emergencyNumbers.police}`} className="inline-flex min-h-11 items-center justify-center rounded-lg px-2 text-base font-black text-rose-700 underline decoration-rose-300 underline-offset-4 dark:text-rose-300 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600">
                      {countryMeta.emergencyNumbers.police}
                    </a>
                  </div>
                  <div className="min-w-0 break-words rounded-xl bg-rose-50 dark:bg-[#101D26] p-2.5 border border-rose-200/70 dark:border-[#1E3646]">
                    <div className="text-[11px] font-bold text-[var(--color-muted)]">
                      🚒 {isEn ? 'Civil Defense' : 'الدفاع المدني'}
                    </div>
                    <a dir="ltr" href={`tel:${countryMeta.emergencyNumbers.civilDefense.replace(/[^+0-9]/g, '')}`} aria-label={isEn ? `Call ${countryMeta.emergencyNumbers.civilDefense}` : `اتصال بـ${countryMeta.emergencyNumbers.civilDefense}`} className="inline-flex min-h-11 items-center justify-center rounded-lg px-2 text-base font-black text-rose-700 underline decoration-rose-300 underline-offset-4 dark:text-rose-300 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600">
                      {countryMeta.emergencyNumbers.civilDefense}
                    </a>
                  </div>
                </div>
              </div>
            );
          })()}
          <details className="group rounded-[20px] border border-rose-200 dark:border-[#1E3646] bg-white dark:bg-[#142430]">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] [&::-webkit-details-marker]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d] rounded-[20px]">
              <span>{isEn ? 'More preparation steps' : 'خطوات استعداد إضافية'}</span>
              <span className="text-[var(--color-muted)] transition-transform motion-reduce:transition-none group-open:rotate-180" aria-hidden="true">⌄</span>
            </summary>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 px-3 pb-3">
            {[
              { icon: '📞', titleAr: 'أرقام التواصل المهمة', titleEn: 'Important contact numbers', bodyAr: 'احفظ رقم الطوارئ المحلي، ومركز السموم الرسمي إن توفر، ورقم طبيب الطفل.', bodyEn: 'Save your official local emergency number, poison center if available, and your child’s clinician.' },
              { icon: '📍', titleAr: 'معلومات الوصول', titleEn: 'Location details', bodyAr: 'احتفظ بعنوان المنزل الدقيق وأقرب معلم واضح لمشاركته مع خدمات الطوارئ.', bodyEn: 'Keep your exact home address and a nearby landmark ready to share with emergency responders.' },
              { icon: '🧒', titleAr: 'بطاقة تعريف الطفل', titleEn: 'Child information card', bodyAr: 'جهّز اسم الطفل وعمره وبيانات ولي الأمر وأي حساسية أو حالة صحية أدخلتها بنفسك.', bodyEn: 'Have the child’s name, age, parent contact, and any allergies or conditions you personally recorded.' },
              { icon: '💊', titleAr: 'قائمة الأدوية', titleEn: 'Medication list', bodyAr: 'سجّل أسماء الأدوية وتركيز العبوة كما هي على الملصق، واتبع تعليمات الطبيب أو الصيدلي فقط.', bodyEn: 'Record medicine names and package concentrations exactly as printed; follow a clinician or pharmacist’s instructions.' },
            ].map((item) => (
              <div key={item.titleEn} className="rounded-2xl border border-rose-200 dark:border-[#1E3646] bg-white dark:bg-[#142430] p-4 space-y-2">
                <div className="text-2xl">{item.icon}</div>
                <h4 className="text-sm font-extrabold text-[var(--color-text)]">{isEn ? item.titleEn : item.titleAr}</h4>
                <p className="text-xs leading-relaxed text-[var(--color-muted)] dark:text-[#94A3B8]">{isEn ? item.bodyEn : item.bodyAr}</p>
              </div>
            ))}
            </div>
          </details>
          <div className="rounded-2xl border border-rose-200 dark:border-[#1E3646] bg-rose-50/70 dark:bg-[#101D26] p-4 space-y-2">
            <h4 className="text-sm font-extrabold text-rose-950 dark:text-rose-200">{isEn ? 'When urgent help may be needed' : 'متى تحتاج مساعدة عاجلة؟'}</h4>
            <p className="text-xs leading-relaxed text-rose-900 dark:text-rose-100">
              {isEn
                ? 'If a child has severe breathing difficulty, becomes unresponsive, has a seizure, or you believe there is immediate danger, contact emergency services now. Do not wait for an app response.'
                : 'لو الطفل عنده صعوبة شديدة في التنفس، أو فقد الاستجابة، أو حدثت تشنجات، أو فيه خطر فوري، اتصل بالطوارئ الآن. ما تستناش رد من التطبيق.'}
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: EVIDENCE-BASED MEDICAL & PSYCHOLOGICAL GUIDES */}
      {activeTab === 'articles' && (
        <div className="space-y-4 animate-tab-enter motion-reduce:animate-none">
          {medicalArticles.length === 0 ? (
            <FriendlyEmptyState
              presence="none"
              id="empty-guides-state"
              iconId="health"
              tone="emerald"
              title={isEn ? 'No guides here yet' : 'لسه مفيش أدلة هنا'}
              subtitle={
                isEn
                  ? 'Start with your children’s records instead.'
                  : 'ابدأوا بسجل أطفالكم بدل كده.'
              }
              actionLabel={isEn ? 'See growth & vaccines' : 'شوفوا التطعيمات والنمو'}
              onAction={() => { setActiveTab('child_records'); focusSection(); }}
            />
          ) : (
          <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleArticles.map((article) => {
            const isSaved = savedMediaIdSet.has(article.id);
            return (
              <MasterPatternCard
                key={article.id}
                tone="emerald"
                categoryKey="medical"
                itemIdOrIndex={article.id}
                darkMode={darkMode}
                onThumbnailClick={() => setReadingArticle(article)}
                topLeftBadge={isEn ? 'Demo educational content' : 'محتوى توعوي تجريبي'}
                topRightBadge={
                  <span>
                    👶 {article.ageStage === 'all' ? (isEn ? '0–8 yrs' : '0–8 سنوات') : isEn ? `${article.ageStage} yrs` : `${article.ageStage} سنوات`}
                  </span>
                }
                title={isEn ? article.titleEn : article.title}
                metaLeft={
                  <span>
                    🩺 {locText(article.durationLabel, language)}
                  </span>
                }
                bodyContent={
                  <p className="text-xs sm:text-sm font-semibold text-[var(--color-muted)] dark:text-[#94A3B8] leading-relaxed">
                    {isEn ? article.summaryEn : article.summary}
                  </p>
                }
                footerLeft={
                  <PrimaryCtaButton
                    variant="emerald"
                    size="sm"
                    onClick={() => setReadingArticle(article)}
                  >
                    📖 {isEn ? 'Read the guide' : 'اقرأوا الدليل'}
                  </PrimaryCtaButton>
                }
                footerRight={
                  <button
                    type="button"
                    onClick={() => {
                      onToggleSaveMedia(article.id);
                      onShowToast(
                        isSaved
                          ? isEn
                            ? 'Removed from saved ✓'
                            : 'اتشال من المحفوظات ✓'
                          : isEn
                          ? 'Guide saved ✓'
                          : 'اتحفظ الدليل ✓'
                      );
                    }}
                    aria-pressed={isSaved}
                    aria-label={isEn ? `${isSaved ? 'Remove from saved' : 'Save guide'}: ${article.titleEn}` : `${isSaved ? 'إزالة من المحفوظات' : 'حفظ الدليل'}: ${article.title}`}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
                  >
                    {isSaved ? (isEn ? '🌟 Saved' : '🌟 محفوظ') : isEn ? '🔖 Save' : '🔖 حفظ'}
                  </button>
                }
              />
            );
          })}
          </div>
          {articleWindow.hidden > 0 && (
            <button
              type="button"
              onClick={() => { setVisibleArticleCount(articleWindow.nextVisible); if (articleWindow.nextVisible >= medicalArticles.length) focusSection(); }}
              className="min-h-[48px] w-full rounded-[20px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] px-4 py-2 text-sm font-extrabold text-[#0d9488] dark:text-[#2DD4BF] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
            >
              {isEn
                ? `Show more (${articleWindow.hidden} more)`
                : `عرض المزيد (${articleWindow.hidden} كمان)`}
            </button>
          )}
          </>
          )}
        </div>
      )}


      {/* Doctor Appointment Booking Modal */}
      {bookingDoctor && (
        <div
          ref={bookingDialogRef}
          tabIndex={-1}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeBooking();
          }}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4 animate-fade-in motion-reduce:animate-none focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-labelledby="medical-booking-title"
        >
          <form
            onSubmit={handleConfirmBooking}
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[24px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-4 shadow-xl sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 id="medical-booking-title" className="min-w-0 break-words text-base font-extrabold text-[var(--color-text)]">
                🩺 {isEn ? 'Save an appointment request' : 'سجّلوا طلب موعد'}
              </h3>
              <button
                type="button"
                onClick={closeBooking}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="h-11 w-11 rounded-xl text-lg font-black leading-none border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
              >
                ×
              </button>
            </div>

            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-950 space-y-0.5">
              <div className="break-words font-extrabold">{isEn ? bookingDoctor.nameEn : bookingDoctor.name}</div>
              <div className="font-semibold">📍 {locText(bookingDoctor.city, language)}</div>
              <div className="font-semibold">
                {isEn
                  ? 'This only adds it to your family calendar — it is not a confirmed booking with the doctor.'
                  : 'ده بيضيف الموعد لتقويم الأسرة بس، ومش تأكيد حجز عند الطبيب.'}
              </div>
            </div>

            <div>
              <label htmlFor="booking-child" className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                {isEn ? 'Child' : 'الطفل'}
              </label>
              <select
                id="booking-child"
                value={bookingChildId}
                onChange={(e) => {
                  setBookingChildId(Number(e.target.value));
                  // ملاحظة مكتوبة لطفل ما تروحش لطفل تاني بتبديل الاختيار.
                  setBookingNote('');
                }}
                className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-xs font-bold text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
              >
                {kids.length === 0 && (
                  <option value={0} disabled>
                    {isEn ? 'No child recorded yet' : 'لسه مفيش طفل متسجل'}
                  </option>
                )}
                {kids.map((k) => (
                  <option key={k.id} value={k.id}>
                    {locText(k.name, language)}
                  </option>
                ))}
              </select>
            </div>

            {kids.length === 0 && (
              <p className="text-[11px] font-bold leading-relaxed text-[var(--color-muted)]">
                {isEn ? 'No child is recorded yet, so this will be saved as a family appointment.' : 'لسه مفيش طفل متسجل، فالموعد هيتسجل كموعد للأسرة.'}
              </p>
            )}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
              <div className="min-w-0">
                <label htmlFor="booking-date" className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                  {isEn ? 'Date' : 'التاريخ'}
                </label>
                <input
                  id="booking-date"
                  type="date"
                  value={bookingDate}
                  min={nourLocalDateKey()}
                  onChange={(e) => setBookingDate(e.target.value)}
                  required
                  className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-xs font-bold text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
                />
              </div>
              <div className="min-w-0">
                <label htmlFor="booking-time" className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                  {isEn ? 'Time (optional)' : 'الوقت (اختياري)'}
                </label>
                <input
                  id="booking-time"
                  type="time"
                  value={bookingTime}
                  onChange={(e) => setBookingTime(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-xs font-bold text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="booking-note" className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                {isEn ? 'A note for yourselves (optional — not sent to the doctor)' : 'ملاحظة ليكم (اختياري — مش بتتبعت للطبيب)'}
              </label>
              <textarea
                id="booking-note"
                value={bookingNote}
                maxLength={500}
                onChange={(e) => setBookingNote(e.target.value)}
                placeholder={isEn ? 'Routine checkup or vaccination...' : 'مثال: متابعة نمو دورية أو تطعيم...'}
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] p-3 text-xs text-[var(--color-text)] min-h-[64px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeBooking}
                className="min-h-[44px] px-4 py-2 rounded-2xl text-xs font-extrabold border border-[var(--color-border)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
              <PrimaryCtaButton type="submit" variant="emerald" size="sm">
                {isEn ? 'Add it to the calendar' : 'أضيفوا الموعد للتقويم'}
              </PrimaryCtaButton>
            </div>
          </form>
        </div>
      )}

      {/* Medical Guide Reader Modal */}
      {readingArticle && (
        <div
          ref={guideDialogRef}
          tabIndex={-1}
          onClick={(e) => {
            if (e.target === e.currentTarget) setReadingArticle(null);
          }}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4 animate-fade-in motion-reduce:animate-none focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-labelledby="medical-guide-title"
        >
          <div className="w-full max-w-xl rounded-[24px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-emerald-800">
                  🩺 {isEn ? 'Demo content · Not medical advice' : 'محتوى تجريبي · لا يغني عن استشارة الطبيب'}
                </div>
                <h3 id="medical-guide-title" className="break-words text-lg font-extrabold text-[var(--color-text)] mt-1">
                  {isEn ? readingArticle.titleEn : readingArticle.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReadingArticle(null)}
                aria-label={isEn ? 'Close the guide' : 'إغلاق الدليل'}
                className="h-11 w-11 rounded-xl text-lg font-black leading-none border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
              >
                ×
              </button>
            </div>

            <div className="space-y-2.5 text-sm text-[var(--color-text)] leading-relaxed">
              {(isEn && readingArticle.bodyEn ? readingArticle.bodyEn : readingArticle.body).map(
                (para, idx) => (
                  <p key={idx} className="break-words rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3.5">
                    {para}
                  </p>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
