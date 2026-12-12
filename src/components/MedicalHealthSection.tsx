import React, { useState, useMemo } from 'react';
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
  const [comparedDoctorIds, setComparedDoctorIds] = useState<number[]>([]);
  const [showAllDoctors, setShowAllDoctors] = useState<boolean>(false);
  const [showAllArticles, setShowAllArticles] = useState<boolean>(false);

  const handleToggleCompareDoctor = (doc: CommercialCatalogItem) => {
    setComparedDoctorIds((prev) => {
      const exists = prev.includes(doc.id);
      const next = exists ? prev.filter((id) => id !== doc.id) : [...prev.slice(-2), doc.id];
      onShowToast(
        exists
          ? isEn
            ? `Removed “${doc.nameEn}” from comparison ✓`
            : `اتشالت «${doc.name}» من المقارنة ✓`
          : isEn
          ? `Added “${doc.nameEn}” to comparison ✓`
          : `اتضافت «${doc.name}» للمقارنة ✓`
      );
      return next;
    });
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
      const haystack = `${doc.name} ${doc.nameEn} ${doc.description} ${doc.city}`.toLowerCase();
      return matchesCountry && matchesCity && matchesSpecialty && (!q || haystack.includes(q));
    });
  }, [doctorsAndClinics, country, city, filterByUserCity, specialtyFilter, searchQuery]);

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingDoctor) return;
    onBookDoctorAppointment(
      isEn ? bookingDoctor.nameEn : bookingDoctor.name,
      bookingChildId || null,
      bookingDate,
      bookingTime,
      bookingNote
    );
    setBookingDoctor(null);
    setBookingNote('');
  };


  return (
    <section className="space-y-5" aria-label={isEn ? 'Health' : 'الصحة'}>
      <div>
        <h2 className="text-lg sm:text-xl font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC]">
          {isEn ? 'Health' : 'الصحة'}
        </h2>
        <p className="mt-0.5 text-xs font-bold text-[var(--color-muted)]">
          {isEn
            ? `Near ${displayCity} — one step at a time.`
            : `بالقرب من ${city}، خطوة خطوة.`}
        </p>
      </div>

      <div
        className="grid grid-cols-2 gap-1.5 p-1.5 rounded-[20px] bg-emerald-50/90 dark:bg-[#101D26] border border-emerald-200/80 dark:border-[#1E3646]"
        role="tablist"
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
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[48px] px-3 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors text-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] ${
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
              onClick={() => setFilterByUserCity((prev) => !prev)}
              className={`w-full min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                filterByUserCity
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                  : 'bg-[var(--color-surface)] dark:bg-[#101D26] text-[var(--color-text)] border-[var(--color-border)] dark:border-[#1E3646]'
              }`}
            >
              📍 {isEn ? `Near ${displayCity}` : `بالقرب من (${city})`}
            </button>

            <div className="space-y-1">
              <label className="block text-[11px] font-extrabold text-[var(--color-muted)]">
                {isEn ? 'Specialty' : 'التخصص'}
              </label>
              <select
                value={specialtyFilter}
                onChange={(e) => setSpecialtyFilter(e.target.value)}
                aria-label={isEn ? 'Specialty' : 'التخصص'}
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] dark:bg-[#142430] px-3 py-1.5 text-xs font-extrabold text-[var(--color-text)]"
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
              }}
            />
          ) : (
          <>
          <p className="text-xs font-bold text-[var(--color-muted)]" role="note">
            {isEn
              ? 'Example listings with illustrative fees — booking is not confirmed here; please check with the provider.'
              : 'بيانات وأسعار توضيحية، والحجز مش بيتم هنا؛ تأكدوا من الجهة نفسها.'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(showAllDoctors ? filteredDoctors : filteredDoctors.slice(0, 6)).map((doc) => {
              const fee = convertCatalogPrice(doc.priceEGP, doc.priceSAR, currency);
              const isPediatrics = doc.category === 'doctor';
              const isCompared = comparedDoctorIds.includes(doc.id);
              return (
                <MasterPatternCard
                  key={doc.id}
                  tone={isPediatrics ? 'emerald' : 'teal'}
                  categoryKey="doctor"
                  itemIdOrIndex={doc.id}
                  darkMode={darkMode}
                  onThumbnailClick={() => setBookingDoctor(doc)}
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
                        {formatCurrency(fee, currency, language)}
                      </span>
                    </div>
                  }
                  footerRight={
                    <div className="flex items-center gap-1">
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
                        className={`min-h-[44px] min-w-[44px] px-2 rounded-lg border text-[11px] font-extrabold flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer ${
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
                        onClick={() => setBookingDoctor(doc)}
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
          {!showAllDoctors && filteredDoctors.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllDoctors(true)}
              className="min-h-[48px] w-full rounded-[20px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] px-4 py-2 text-sm font-extrabold text-[#0d9488] dark:text-[#2DD4BF] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
            >
              {isEn
                ? `Show more (${filteredDoctors.length - 6} more)`
                : `عرض المزيد (${filteredDoctors.length - 6} كمان)`}
            </button>
          )}
        </div>
      )}

      {/* TAB 2: CHILD VACCINATIONS, GROWTH & PRIVATE HEALTH RECORDS */}
      {activeTab === 'child_records' && (
        <div className="space-y-5 animate-tab-enter">
          {kids.length > 0 && (
            <details className="group rounded-[20px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26]">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] [&::-webkit-details-marker]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488] rounded-[20px]">
                <span>{isEn ? 'Growth over time' : 'نموهم مع الوقت'}</span>
                <span className="text-[var(--color-muted)] transition-transform group-open:rotate-180" aria-hidden="true">⌄</span>
              </summary>
              <div className="px-2 pb-2">
                <ChildGrowthChart
                  kids={kids}
                  language={language}
                  darkMode={Boolean(darkMode)}
                />
              </div>
            </details>
          )}

          {kids.length === 0 ? (
            <FriendlyEmptyState
              id="empty-health-record-state"
              iconId="health"
              tone="emerald"
              title={isEn ? 'No health record here yet' : 'لسه مفيش سجل صحي هنا'}
              subtitle={
                isEn
                  ? 'Add a child first, and their growth and vaccinations will live here.'
                  : 'أضيفوا طفل الأول، ونموه وتطعيماته هيبقوا هنا.'
              }
              actionLabel={isEn ? 'See doctors & clinics' : 'شوفوا الأطباء والعيادات'}
              onAction={() => setActiveTab('doctors')}
            />
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {kids.map((kid) => {
              const age = calculateChildAge(kid.birth, language);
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
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="min-w-0 break-words rounded-xl bg-white/90 dark:bg-[#142430] border border-teal-100 dark:border-[#1E3646] p-2 shadow-2xs">
                          <div className="text-[11px] text-teal-900 dark:text-[#94A3B8] font-bold">
                            📏 {isEn ? 'Height' : 'الطول'}
                          </div>
                          <div dir="ltr" className="text-xs sm:text-sm font-extrabold text-teal-950 dark:text-[#2DD4BF] tabular-nums mt-0.5">
                            {kid.growthHeightCm ? `${kid.growthHeightCm} cm` : isEn ? 'Not recorded yet' : 'لسه ما اتسجلش'}
                          </div>
                        </div>
                        <div className="min-w-0 break-words rounded-xl bg-white/90 dark:bg-[#142430] border border-teal-100 dark:border-[#1E3646] p-2 shadow-2xs">
                          <div className="text-[11px] text-teal-900 dark:text-[#94A3B8] font-bold">
                            📊 {isEn ? 'Weight' : 'الوزن'}
                          </div>
                          <div dir="ltr" className="text-xs sm:text-sm font-extrabold text-teal-950 dark:text-[#FB923C] tabular-nums mt-0.5">
                            {kid.growthWeightKg ? `${kid.growthWeightKg} kg` : isEn ? 'Not recorded yet' : 'لسه ما اتسجلش'}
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

                      <div className="rounded-xl bg-white/90 dark:bg-[#142430] border border-teal-100 dark:border-[#1E3646] p-2.5 space-y-1 text-xs">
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
          )}
        </div>
      )}

      {/* TAB 2B: FAMILY EMERGENCY PREPAREDNESS — NO DOSAGE OR DIAGNOSIS */}
      {activeTab === 'sos_dosage' && (
        <div id="sos-dosage-quick-hub" data-testid="sos-dosage-quick-hub" className="space-y-4 animate-tab-enter">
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
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-xs font-black tabular-nums">
                    {isEn
                      ? `Child Helpline: ${countryMeta.emergencyNumbers.childHelpline}`
                      : `نجدة الطفل: ${countryMeta.emergencyNumbers.childHelpline}`}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="min-w-0 break-words rounded-xl bg-rose-50 dark:bg-[#101D26] p-2.5 border border-rose-200/70 dark:border-[#1E3646]">
                    <div className="text-[11px] font-bold text-[var(--color-muted)]">
                      🚑 {isEn ? 'Ambulance' : 'الإسعاف'}
                    </div>
                    <div dir="ltr" className="text-base font-black text-rose-700 dark:text-rose-300 tabular-nums">
                      {countryMeta.emergencyNumbers.ambulance}
                    </div>
                  </div>
                  <div className="min-w-0 break-words rounded-xl bg-rose-50 dark:bg-[#101D26] p-2.5 border border-rose-200/70 dark:border-[#1E3646]">
                    <div className="text-[11px] font-bold text-[var(--color-muted)]">
                      🚓 {isEn ? 'Police' : 'الشرطة'}
                    </div>
                    <div dir="ltr" className="text-base font-black text-rose-700 dark:text-rose-300 tabular-nums">
                      {countryMeta.emergencyNumbers.police}
                    </div>
                  </div>
                  <div className="min-w-0 break-words rounded-xl bg-rose-50 dark:bg-[#101D26] p-2.5 border border-rose-200/70 dark:border-[#1E3646]">
                    <div className="text-[11px] font-bold text-[var(--color-muted)]">
                      🚒 {isEn ? 'Civil Defense' : 'الدفاع المدني'}
                    </div>
                    <div dir="ltr" className="text-base font-black text-rose-700 dark:text-rose-300 tabular-nums">
                      {countryMeta.emergencyNumbers.civilDefense}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
          <details className="group rounded-[20px] border border-rose-200 dark:border-[#1E3646] bg-white dark:bg-[#142430]">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] [&::-webkit-details-marker]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e86a3d] rounded-[20px]">
              <span>{isEn ? 'More preparation steps' : 'خطوات استعداد إضافية'}</span>
              <span className="text-[var(--color-muted)] transition-transform group-open:rotate-180" aria-hidden="true">⌄</span>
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
        <div className="space-y-4 animate-tab-enter">
          {medicalArticles.length === 0 ? (
            <FriendlyEmptyState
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
              onAction={() => setActiveTab('child_records')}
            />
          ) : (
          <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(showAllArticles ? medicalArticles : medicalArticles.slice(0, 4)).map((article) => {
            const isSaved = savedMediaIds.includes(article.id);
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
                    👶 {article.ageStage === 'all' ? '0–8 yrs' : `${article.ageStage} yrs`}
                  </span>
                }
                title={isEn ? article.titleEn : article.title}
                metaLeft={
                  <span>
                    🩺 {locText(article.durationLabel, language)} · 📍 {displayCity}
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
                    className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] cursor-pointer"
                  >
                    {isSaved ? (isEn ? '🌟 Saved' : '🌟 محفوظ') : isEn ? '🔖 Save' : '🔖 حفظ'}
                  </button>
                }
              />
            );
          })}
          </div>
          {!showAllArticles && medicalArticles.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllArticles(true)}
              className="min-h-[48px] w-full rounded-[20px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] px-4 py-2 text-sm font-extrabold text-[#0d9488] dark:text-[#2DD4BF] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
            >
              {isEn
                ? `Show more (${medicalArticles.length - 4} more)`
                : `عرض المزيد (${medicalArticles.length - 4} كمان)`}
            </button>
          )}
          </>
          )}
        </div>
      )}


      {/* Doctor Appointment Booking Modal */}
      {bookingDoctor && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmBooking}
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[24px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-4 shadow-xl sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-[var(--color-text)]">
                🩺 {isEn ? 'Save an appointment request' : 'سجّلوا طلب موعد'}
              </h3>
              <button
                type="button"
                onClick={() => setBookingDoctor(null)}
                aria-label={isEn ? 'Close' : 'إغلاق'}
                className="h-11 w-11 rounded-xl text-lg font-black leading-none border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] flex items-center justify-center shrink-0 cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-950 space-y-0.5">
              <div className="font-extrabold">{isEn ? bookingDoctor.nameEn : bookingDoctor.name}</div>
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
                onChange={(e) => setBookingChildId(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-xs font-bold text-[var(--color-text)]"
              >
                {kids.map((k) => (
                  <option key={k.id} value={k.id}>
                    {locText(k.name, language)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <label htmlFor="booking-date" className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                  {isEn ? 'Date' : 'التاريخ'}
                </label>
                <input
                  id="booking-date"
                  type="date"
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  required
                  className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-xs font-bold text-[var(--color-text)]"
                />
              </div>
              <div className="min-w-0">
                <label htmlFor="booking-time" className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                  {isEn ? 'Time' : 'الوقت'}
                </label>
                <input
                  id="booking-time"
                  type="text"
                  value={bookingTime}
                  onChange={(e) => setBookingTime(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3 py-2 text-xs font-bold text-[var(--color-text)]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="booking-note" className="block text-xs font-extrabold text-[var(--color-text)] mb-1">
                {isEn ? 'Note for the doctor (optional)' : 'ملاحظة للطبيب (اختياري)'}
              </label>
              <textarea
                id="booking-note"
                value={bookingNote}
                onChange={(e) => setBookingNote(e.target.value)}
                placeholder={isEn ? 'Routine checkup or vaccination...' : 'مثال: متابعة نمو دورية أو تطعيم...'}
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-control-bg)] p-3 text-xs text-[var(--color-text)] min-h-[64px]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBookingDoctor(null)}
                className="min-h-[44px] px-4 py-2 rounded-2xl text-xs font-extrabold border border-[var(--color-border)]"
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
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl rounded-[24px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-4 max-h-[85vh] overflow-y-auto shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-emerald-800">
                  🩺 {isEn ? 'Demo content · Not medical advice' : 'محتوى تجريبي · لا يغني عن استشارة الطبيب'}
                </div>
                <h3 className="text-lg font-extrabold text-[var(--color-text)] mt-1">
                  {isEn ? readingArticle.titleEn : readingArticle.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReadingArticle(null)}
                aria-label={isEn ? 'Close the guide' : 'إغلاق الدليل'}
                className="h-11 w-11 rounded-xl text-lg font-black leading-none border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] flex items-center justify-center shrink-0 cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="space-y-2.5 text-sm text-[var(--color-text)] leading-relaxed">
              {(isEn && readingArticle.bodyEn ? readingArticle.bodyEn : readingArticle.body).map(
                (para, idx) => (
                  <p key={idx} className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-3.5">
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
