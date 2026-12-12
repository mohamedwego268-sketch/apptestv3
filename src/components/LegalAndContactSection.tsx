import React, { useState } from 'react';
import {
  LanguageCode,
  STRICTLY_DIGITAL_CONTACT_CONFIG,
} from '../domain/familySpaceCore';
import { getCardBackgroundSpec } from '../domain/cardBackgrounds';
import { ThreeDIcon } from './ThreeDVisuals';
import {
  PASTEL_CARD_TONES,
  PrimaryCtaButton,
  SoftFilledIcon,
} from './DesignSystem';

export type LegalOrContactPageType = 'privacy' | 'terms' | 'contact';

interface LegalAndContactSectionProps {
  pageType: LegalOrContactPageType;
  language: LanguageCode;
  parentName: string;
  darkMode?: boolean;
  onNavigateSubPage: (target: LegalOrContactPageType) => void;
  onShowToast?: (msg: string) => void;
}

interface PolicyClause {
  id: string;
  badgeAr: string;
  badgeEn: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  bulletsAr: string[];
  bulletsEn: string[];
  tone: keyof typeof PASTEL_CARD_TONES;
}

const PRIVACY_CLAUSES: PolicyClause[] = [
  {
    id: 'privacy-1',
    badgeAr: 'أولًا · بياناتكم',
    badgeEn: 'Clause 1 · Data Collection',
    titleAr: '١. بيانات الأسرة والأطفال',
    titleEn: '1. Family & Child Data Collection Policy',
    bodyAr:
      'بنحاول نحافظ على خصوصية بياناتكم، ومش بنشارك المعلومات الشخصية مع حد برّه نكبر من غير سبب واضح وموافقتكم.',
    bodyEn:
      'We work to protect your family’s privacy and do not share personal information outside Nekbaar without a clear reason and your permission.',
    bulletsAr: [
      'بعض بيانات الأطفال والروتين بتتحفظ على الجهاز، وبعضها ممكن يتزامن مع حساب الأسرة لو فعّلتوه.',
      'الدفع لسه مش مفعّل، ومفيش بيانات دفع بتتجمع هنا.',
      'تقدروا تطلبوا تصدير بياناتكم أو مسحها من الإعدادات المتاحة، وهنوضّح أي بيانات لسه محتاجة خطوة إضافية.',
    ],
    bulletsEn: [
      'Some child and routine data stays on this device; some may sync to the family account if you enable it.',
      'Payments are not active yet, and no payment details are collected here.',
      'You can export or erase available data from settings; anything needing an extra step will be explained.',
    ],
    tone: 'teal',
  },
  {
    id: 'privacy-2',
    badgeAr: 'ثانيًا · صلاحيات الأسرة',
    badgeEn: 'Part 2 · Family Access',
    titleAr: '٢. مين يقدر يشوف إيه في الأسرة؟',
    titleEn: '2. Information Security & Shared Family Access Permissions',
    bodyAr:
      'الحساب الرئيسي للأسرة بيحدد صلاحيات كل فرد، ويقدر يوقف الربط أو يغيّر الصلاحيات لما الأدوات دي تكون متاحة في الحساب.',
    bodyEn:
      'The main family account controls each person’s access and can change or stop sharing when those tools are available.',
    bulletsAr: [
      'الصور والملاحظات الصحية ما تظهرش إلا للأشخاص اللي ليهم صلاحية.',
      'رموز دعوة الأسرة مؤقتة، وبلاش تشاركوها مع حد مش من الأسرة.',
      'تنبيهات داخل التطبيق عند انضمام فرد جديد، لما تتفعّل.',
    ],
    bulletsEn: [
      'Photos and health notes are shown only to people with access.',
      'Family invitation codes are temporary; please do not share them outside the family.',
      'In-app alerts when a new member joins, once enabled.',
    ],
    tone: 'sky',
  },
  {
    id: 'privacy-3',
    badgeAr: 'ثالثًا · تفضيلاتكم',
    badgeEn: 'Clause 3 · Preferences & Storage',
    titleAr: '٣. تفضيلاتكم على الجهاز',
    titleEn: '3. Personalized Preferences & Child Digital Safety',
    bodyAr:
      'بنحفظ اختيارات زي الشكل واللغة والمدينة وسلة المعاينة على الجهاز عشان تلاقوها لما ترجعوا.',
    bodyEn:
      'Choices such as theme, language, city and preview cart are saved on this device for your next visit.',
    bulletsAr: [
      'الشكل واللغة بيتفتكروا على الجهاز.',
      'مفيش إعلانات موجهة للأطفال داخل قسم الألعاب.',
      'بنراجع المحتوى والألعاب على قد ما نقدر عشان تكون مناسبة، ولو لقيتوا حاجة مش مناسبة بلّغونا.',
    ],
    bulletsEn: [
      'Automatic persistence for theme and language preferences.',
      'No ads aimed at children inside the Kids & Games section.',
      'We review content and games as carefully as we can; please tell us if something looks unsuitable.',
    ],
    tone: 'orange',
  },
];

const TERMS_AND_IP_CLAUSES: PolicyClause[] = [
  {
    id: 'terms-1',
    badgeAr: 'أولًا · استخدام نكبر',
    badgeEn: 'Section 1 · Terms of Service',
    titleAr: '١. استخدام نكبر بهدوء واحترام',
    titleEn: '1. General Terms & Conditions of Platform Use',
    bodyAr:
      'الشروط دي بتشرح استخدام ملفات الأطفال والروتين والمحتوى ومجتمع الأهل داخل نكبر.',
    bodyEn:
      'These terms explain how child profiles, routines, content and the parents community work in Nekbaar.',
    bulletsAr: [
      'المحتوى الصحي والتربوي هنا للتوعية بس، ومش بديل عن كلام طبيب أو مختص يعرف حالة طفلكم.',
      'الدفع والحجز لسه مش مفعّلين؛ أي شروط شراء هتتعلن قبل التفعيل.',
      'في مجتمع الأهل، خلّينا نحترم بعض وما نشاركش بيانات خاصة عن الأطفال.',
    ],
    bulletsEn: [
      'Medical and parenting guides are informational and do not replace professional medical advice.',
      'Payments and bookings are not active yet; purchase terms will be announced before launch.',
      'Community members agree to uphold respectful and constructive parenting discussions.',
    ],
    tone: 'amber',
  },
  {
    id: 'terms-2',
    badgeAr: 'ثانيًا · حقوق المحتوى',
    badgeEn: 'Section 2 · Intellectual Property Rights',
    titleAr: '٢. حقوق المحتوى والتصميم',
    titleEn: '2. Intellectual Property, Trademarks & 3D Visual Assets',
    bodyAr:
      'تصميم نكبر ومحتواه الأصلي ملك لأصحابه، والمحتوى اللي ليه صاحب تاني بيبقى حقّه محفوظ ليه.',
    bodyEn:
      'Nekbaar’s original design and content belong to their owners; third-party content remains its owners’ property.',
    bulletsAr: [
      'بلاش نسخ أو إعادة نشر تصميمات نكبر أو أصولها من غير إذن صاحبها.',
      'اسم نكبر وشعاره وواجهته ما ينفعش يتنسخوا أو يتعرضوا كأنهم تابعين لحد تاني.',
      'المحتوى التعليمي والألعاب ملك لأصحاب حقوقها.',
    ],
    bulletsEn: [
      'Copying or redistributing UI layouts or 3D visual assets without prior written consent is prohibited.',
      'Please do not copy Nekbaar’s name, logo or interface or present them as someone else’s.',
      'Educational content and games belong to their rights holders.',
    ],
    tone: 'sky',
  },
  {
    id: 'terms-3',
    badgeAr: 'ثالثًا · متجر المعاينة',
    badgeEn: 'Part 3 · Store Preview',
    titleAr: '٣. المتجر — أمثلة للمعاينة لحد دلوقتي',
    titleEn: '3. Store — preview examples for now',
    bodyAr:
      'المنتجات والخدمات المعروضة في المتجر أمثلة للمعاينة. الشراء والدفع والتوصيل لسه مش مفعّلين، وهنعلن الشروط كاملة قبل أي تفعيل.',
    bodyEn:
      'Store listings are preview examples. Buying, payment and delivery are not active yet; full terms will be announced before launch.',
    bulletsAr: [
      'أي أسعار أو نجوم ظاهرة في المعاينة أمثلة توضيحية، مش تقييمات حقيقية.',
      'مفيش طلبات أو توصيل حقيقي في مرحلة المعاينة.',
      'سياسة الاسترجاع هتتعلن مع تفعيل الشراء.',
    ],
    bulletsEn: [
      'Any prices or stars shown in the preview are illustrative examples, not real ratings.',
      'No real orders or delivery during the preview stage.',
      'The returns policy will be announced when buying launches.',
    ],
    tone: 'emerald',
  },
];

export const LegalAndContactSection: React.FC<LegalAndContactSectionProps> = ({
  pageType,
  language,
  parentName,
  darkMode = false,
  onNavigateSubPage,
  onShowToast = () => {},
}) => {
  const isEn = language === 'en';

  // Digital Support Ticket State (Strictly Digital Contact Only — No Physical Address)
  const [senderName, setSenderName] = useState(parentName || '');
  const [senderEmail, setSenderEmail] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [ticketTopic, setTicketTopic] = useState<'support' | 'store' | 'Suggestion' | 'legal'>('support');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketSubmittedId, setTicketSubmittedId] = useState<string | null>(null);

  const handleSendDigitalMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketMessage.trim()) {
      onShowToast(
        isEn
          ? 'Write your message first, then save it here.'
          : 'اكتبوا رسالتكم الأول، وبعدها احفظوها هنا.'
      );
      return;
    }
    const refId = `DIG-${String(Date.now()).slice(-5)}`;
    setTicketSubmittedId(refId);
    setTicketMessage('');
    onShowToast(
      isEn
        ? `Saved here as a preview note (#${refId}) — not sent yet.`
        : `اتحفظت رسالتك هنا للمعاينة (#${refId}) — لسه ما اتبعتتش.`
    );
  };

  return (
    <section
      className="space-y-4"
      aria-label={
        pageType === 'privacy'
          ? isEn
            ? 'Privacy Policy'
            : 'سياسة الخصوصية'
          : pageType === 'terms'
          ? isEn
            ? 'Terms of Service & Intellectual Property'
            : 'الشروط والأحكام وحقوق الملكية'
          : isEn
          ? 'Contact Us (Digital Channels)'
          : 'تواصل معنا (قنوات رقمية فقط)'
      }
    >
      {/* Compact Sub-Navigation Switcher Bar between Privacy, Terms & IP, and Digital Contact Us */}
      <div className="rounded-xl border border-slate-200/85 dark:border-[#1E3646] bg-[var(--color-surface)] px-2.5 py-1.5 shadow-2xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="السياسات والتواصل الرقمي">
          <button
            type="button"
            role="tab"
            aria-selected={pageType === 'privacy'}
            onClick={() => onNavigateSubPage('privacy')}
            className={`min-h-11 h-11 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all inline-flex items-center gap-1 cursor-pointer ${
              pageType === 'privacy'
                ? 'bg-teal-600 text-white shadow-2xs'
                : 'bg-[var(--color-control-muted)] text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            <span>🔒</span>
            <span>{isEn ? 'Privacy Policy' : 'سياسة الخصوصية'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={pageType === 'terms'}
            onClick={() => onNavigateSubPage('terms')}
            className={`min-h-11 h-11 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all inline-flex items-center gap-1 cursor-pointer ${
              pageType === 'terms'
                ? 'bg-teal-700 text-white shadow-2xs'
                : 'bg-[var(--color-control-muted)] text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            <span>📜</span>
            <span>
              {isEn
                ? 'Terms & IP'
                : 'الشروط وحقوق الملكية'}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={pageType === 'contact'}
            onClick={() => onNavigateSubPage('contact')}
            className={`min-h-11 h-11 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all inline-flex items-center gap-1 cursor-pointer ${
              pageType === 'contact'
                ? 'bg-orange-600 text-white shadow-2xs'
                : 'bg-[var(--color-control-muted)] text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            <span>🎧</span>
            <span>{isEn ? 'Contact Us' : 'تواصل معنا'}</span>
          </button>
        </div>

        <span className="text-[11px] font-bold text-[var(--color-muted)] px-1.5">
          {pageType === 'contact'
            ? isEn
              ? '🌐 Digital contact channels'
              : '🌐 قنوات تواصل رقمية'
            : isEn
            ? '📋 Nekbaar policies'
            : '📋 سياسات نكبر'}
        </span>
      </div>

      {/* =====================================================================
          SCREEN 1: PRIVACY POLICY (سياسة الخصوصية)
          ===================================================================== */}
      {pageType === 'privacy' && (
        <div className="space-y-4" data-testid="privacy-policy-screen">
          {/* Hero Image Card */}
          <div
            className="image-bg-card rounded-[22px] p-5 sm:p-6 flex flex-col items-center justify-center text-center gap-3"
            style={{ backgroundImage: getCardBackgroundSpec('privacy', darkMode).backgroundImageCss }}
          >
            <div className="w-12 h-12 rounded-2xl bg-white/90 border border-white shadow-2xs flex items-center justify-center shrink-0">
              <ThreeDIcon id="shield" size={30} />
            </div>
            <span className="image-card-badge inline-block px-3 py-0.5 rounded-full text-[11px] font-extrabold">
              {isEn ? 'PRIVACY & DATA PROTECTION' : 'حماية الخصوصية وأمان بيانات الأسرة'}
            </span>
            <h2 className="section-heading-centered image-card-title">
              {isEn
                ? 'Privacy Policy & Family Data Protection'
                : 'سياسة الخصوصية وحماية بيانات الأسرة والطفل'}
            </h2>
            <p className="image-card-subtitle text-xs font-semibold max-w-xl">
              {isEn
                ? 'Last updated: October 2026'
                : 'آخر تحديث: أكتوبر ٢٠٢٦'}
            </p>
            <button
              type="button"
              onClick={() => onNavigateSubPage('terms')}
              className="min-h-11 px-4 py-1.5 rounded-xl text-xs font-extrabold border border-white bg-white/90 text-slate-900 hover:bg-white transition-colors"
            >
              {isEn ? 'View Terms & IP →' : 'الشروط وحقوق الملكية ←'}
            </button>
          </div>

          {/* Clauses Grid */}
          <div className="grid grid-cols-1 gap-3.5">
            {PRIVACY_CLAUSES.map((clause) => {
              const tone = PASTEL_CARD_TONES[clause.tone];
              return (
                <article
                  key={clause.id}
                  className={`rounded-[20px] border ${tone.card} p-4 space-y-2.5 shadow-2xs`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-extrabold ${tone.badge}`}>
                      {isEn ? clause.badgeEn : clause.badgeAr}
                    </span>
                    <span className="text-[11px] font-bold text-[var(--color-muted)]">
                      🔒 {isEn ? 'Privacy & Data Information' : 'معلومات الخصوصية والبيانات'}
                    </span>
                  </div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-[var(--color-text)]">
                    {isEn ? clause.titleEn : clause.titleAr}
                  </h3>
                  <p className="text-xs text-[var(--color-text)]/90 leading-relaxed">
                    {isEn ? clause.bodyEn : clause.bodyAr}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    {(isEn ? clause.bulletsEn : clause.bulletsAr).map((b, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-white/85 dark:bg-[#142430] border border-white dark:border-[#1E3646] p-2.5 text-[11px] font-bold text-[var(--color-text)] flex items-start gap-1.5 shadow-2xs"
                      >
                        <span className="text-teal-700 dark:text-[#2DD4BF] font-extrabold">✓</span>
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          SCREEN 2: TERMS OF SERVICE & INTELLECTUAL PROPERTY (الشروط والأحكام وحقوق الملكية)
          ===================================================================== */}
      {pageType === 'terms' && (
        <div className="space-y-4" data-testid="terms-ip-screen">
          {/* Hero Image Card */}
          <div
            className="image-bg-card rounded-[22px] p-5 sm:p-6 flex flex-col items-center justify-center text-center gap-3"
            style={{ backgroundImage: getCardBackgroundSpec('terms', darkMode).backgroundImageCss }}
          >
            <div className="w-12 h-12 rounded-2xl bg-white/90 border border-white shadow-2xs flex items-center justify-center shrink-0">
              <ThreeDIcon id="star" size={30} />
            </div>
            <span className="image-card-badge inline-block px-3 py-0.5 rounded-full text-[11px] font-extrabold">
              {isEn ? 'TERMS & INTELLECTUAL PROPERTY' : 'الشروط والأحكام وحقوق الملكية الفكرية'}
            </span>
            <h2 className="section-heading-centered image-card-title">
              {isEn
                ? 'Terms of Service & Intellectual Property Rights'
                : 'الشروط والأحكام وحقوق الملكية الفكرية للمنصة'}
            </h2>
            <p className="image-card-subtitle text-xs font-semibold max-w-xl">
              {isEn
                ? 'All rights reserved © 2026'
                : 'جميع الحقوق محفوظة © ٢٠٢٦'}
            </p>
            <button
              type="button"
              onClick={() => onNavigateSubPage('contact')}
              className="min-h-11 px-4 py-1.5 rounded-xl text-xs font-extrabold border border-white bg-white/90 text-slate-900 hover:bg-white transition-colors"
            >
              {isEn ? 'Digital Contact Us →' : 'تواصل معنا رقميًا ←'}
            </button>
          </div>

          {/* Terms & IP Clauses Grid */}
          <div className="grid grid-cols-1 gap-3.5">
            {TERMS_AND_IP_CLAUSES.map((clause) => {
              const tone = PASTEL_CARD_TONES[clause.tone];
              return (
                <article
                  key={clause.id}
                  className={`rounded-[20px] border ${tone.card} p-4 space-y-2.5 shadow-2xs`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-extrabold ${tone.badge}`}>
                      {isEn ? clause.badgeEn : clause.badgeAr}
                    </span>
                    <span className="text-[11px] font-bold text-[var(--color-muted)]">
                      © {isEn ? 'Protected IP Clause' : 'حقوق ملكية محفوظة'}
                    </span>
                  </div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-[var(--color-text)]">
                    {isEn ? clause.titleEn : clause.titleAr}
                  </h3>
                  <p className="text-xs text-[var(--color-text)]/90 leading-relaxed">
                    {isEn ? clause.bodyEn : clause.bodyAr}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    {(isEn ? clause.bulletsEn : clause.bulletsAr).map((b, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-white/85 dark:bg-[#142430] border border-white dark:border-[#1E3646] p-2.5 text-[11px] font-bold text-[var(--color-text)] flex items-start gap-1.5 shadow-2xs"
                      >
                        <span className="text-teal-700 dark:text-[#A5F3FC] font-extrabold">●</span>
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          SCREEN 3: CONTACT US (تواصل معنا — STRICTLY DIGITAL ONLY, NO PHYSICAL ADDRESS)
          ===================================================================== */}
      {pageType === 'contact' && (
        <div className="space-y-4" data-testid="digital-contact-us-screen">
          {/* Digital Contact Hero Image Banner */}
          <div
            className="image-bg-card rounded-[22px] p-5 sm:p-6 flex flex-col items-center justify-center text-center gap-3"
            style={{ backgroundImage: getCardBackgroundSpec('contact', darkMode).backgroundImageCss }}
          >
            <div className="w-12 h-12 rounded-2xl bg-white/90 border border-white shadow-2xs flex items-center justify-center shrink-0">
              <SoftFilledIcon id="notifications" size={30} />
            </div>
            <span className="image-card-badge inline-block px-3 py-0.5 rounded-full text-[11px] font-extrabold">
              {isEn ? 'DIGITAL CUSTOMER SUPPORT' : 'الدعم والتواصل الرقمي'}
            </span>
            <h2 className="section-heading-centered image-card-title">
              {isEn
                ? 'Contact us'
                : 'تواصل معنا'}
            </h2>
            <p className="image-card-subtitle text-xs font-semibold max-w-xl">
              {isEn
                ? STRICTLY_DIGITAL_CONTACT_CONFIG.workingHoursEn
                : STRICTLY_DIGITAL_CONTACT_CONFIG.workingHoursAr}
            </p>
          </div>

          {/* 1. Primary Digital Channels Grid: Support Email & Customer Service Phone Number */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Support Email Card */}
            <div className="rounded-[20px] border border-sky-200/90 dark:border-[#1E3646] bg-sky-50/85 dark:bg-[#101D26] p-4 space-y-3 shadow-2xs flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-sky-100 dark:bg-[#142430] text-sky-900 dark:text-[#A5F3FC] text-[11px] font-extrabold">
                    {isEn ? 'SUPPORT EMAIL' : 'البريد الإلكتروني للدعم الفني'}
                  </span>
                  <span className="text-lg" aria-hidden="true">✉️</span>
                </div>
                <h3 className="text-xs sm:text-sm font-extrabold text-[var(--color-text)]">
                  {isEn ? 'Support email — coming soon' : 'بريد الدعم — قيد التجهيز'}
                </h3>
                <div className="space-y-1.5 pt-1">
                  <div className="rounded-xl bg-white/90 dark:bg-[#142430] border border-sky-100 dark:border-[#1E3646] px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[var(--color-muted)]">
                      {isEn ? 'Technical Support:' : 'الدعم الفني العام:'}
                    </span>
                    <span dir="ltr" className="text-xs font-extrabold text-sky-950 dark:text-[#F8FAFC] select-all">
                      {STRICTLY_DIGITAL_CONTACT_CONFIG.supportEmail}
                    </span>
                  </div>
                  <div className="rounded-xl bg-white/90 dark:bg-[#142430] border border-sky-100 dark:border-[#1E3646] px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[var(--color-muted)]">
                      {isEn ? 'Family care:' : 'رعاية الأسرة:'}
                    </span>
                    <span dir="ltr" className="text-xs font-extrabold text-sky-950 dark:text-[#F8FAFC] select-all">
                      {STRICTLY_DIGITAL_CONTACT_CONFIG.careEmail}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onShowToast(isEn ? 'Contact details are being set up.' : 'بيانات التواصل لسه قيد التجهيز.');
                  }}
                  className="min-h-11 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
                >
                  {isEn ? 'Email coming soon' : 'البريد قيد التجهيز'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onShowToast(isEn ? 'Contact details are being set up.' : 'بيانات التواصل لسه قيد التجهيز.')
                  }
                  className="min-h-11 px-3 py-1.5 rounded-xl border border-sky-300 dark:border-[#1E3646] bg-white dark:bg-[#142430] text-sky-950 dark:text-[#F8FAFC] text-xs font-extrabold hover:bg-sky-100 transition-colors cursor-pointer"
                >
                  {isEn ? 'Not available yet' : 'لسه مش متاح'}
                </button>
              </div>
            </div>

            {/* Customer Service Phone Number Card */}
            <div className="rounded-[20px] border border-emerald-200/90 dark:border-[#1E3646] bg-emerald-50/85 dark:bg-[#101D26] p-4 space-y-3 shadow-2xs flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 dark:bg-[#142430] text-emerald-900 dark:text-[#A5F3FC] text-[11px] font-extrabold">
                    {isEn ? 'PHONE CONTACT' : 'التواصل بالتليفون'}
                  </span>
                  <span className="text-lg" aria-hidden="true">📞</span>
                </div>
                <h3 className="text-xs sm:text-sm font-extrabold text-[var(--color-text)]">
                  {isEn
                    ? 'Contact numbers — coming soon'
                    : 'أرقام التواصل — قيد التجهيز'}
                </h3>
                <div className="space-y-1.5 pt-1">
                  <div className="rounded-xl bg-white/90 dark:bg-[#142430] border border-emerald-100 dark:border-[#1E3646] px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[var(--color-muted)]">
                      {isEn ? 'Short number:' : 'رقم مختصر:'}
                    </span>
                    <span dir="ltr" className="text-sm font-extrabold text-emerald-950 dark:text-[#2DD4BF] tabular-nums">
                      ☎️ {STRICTLY_DIGITAL_CONTACT_CONFIG.hotlineShort}
                    </span>
                  </div>
                  <div className="rounded-xl bg-white/90 dark:bg-[#142430] border border-emerald-100 dark:border-[#1E3646] px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[var(--color-muted)]">
                      {isEn ? 'Phone 1:' : 'تليفون (١):'}
                    </span>
                    <span dir="ltr" className="text-xs font-extrabold text-emerald-950 dark:text-[#F8FAFC] tabular-nums select-all">
                      {STRICTLY_DIGITAL_CONTACT_CONFIG.customerServicePhonePrimary}
                    </span>
                  </div>
                  <div className="rounded-xl bg-white/90 dark:bg-[#142430] border border-emerald-100 dark:border-[#1E3646] px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[var(--color-muted)]">
                      {isEn ? 'Phone 2:' : 'تليفون (٢):'}
                    </span>
                    <span dir="ltr" className="text-xs font-extrabold text-emerald-950 dark:text-[#F8FAFC] tabular-nums select-all">
                      {STRICTLY_DIGITAL_CONTACT_CONFIG.customerServicePhoneSecondary}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onShowToast(isEn ? 'Contact numbers are being set up.' : 'أرقام التواصل لسه قيد التجهيز.')
                  }
                  className="min-h-11 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
                >
                  {isEn ? 'Phone coming soon' : 'التليفون قيد التجهيز'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onShowToast(isEn ? 'Contact numbers are being set up.' : 'أرقام التواصل لسه قيد التجهيز.');
                  }}
                  className="min-h-11 px-3 py-1.5 rounded-xl border border-emerald-300 dark:border-[#1E3646] bg-white dark:bg-[#142430] text-emerald-950 dark:text-[#F8FAFC] text-xs font-extrabold hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  {isEn ? 'Not available yet' : 'لسه مش متاح'}
                </button>
              </div>
            </div>
          </div>

          {/* Official Nekbaar Website */}
          <div className="rounded-[22px] border border-emerald-200/85 dark:border-[#1E3646] bg-emerald-50/75 dark:bg-[#101D26] p-4 sm:p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 dark:bg-[#142430] text-emerald-900 dark:text-[#A7F3D0] text-[11px] font-extrabold">
                  {isEn ? 'NEKBAAR WEBSITE' : 'موقع نكبر'}
                </span>
                <p className="mt-1 text-xs font-bold text-[var(--color-text)]">
                  {isEn ? 'Visit Nekbaar on the web' : 'زوروا نكبر على الويب'}
                </p>
              </div>
              <a
                href="https://www.nekbaar.com/"
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-300 dark:border-[#1E3646] bg-white dark:bg-[#142430] px-4 py-2 text-xs font-extrabold text-emerald-800 dark:text-[#A7F3D0] hover:bg-emerald-100 dark:hover:bg-[#1B3440] transition-colors"
                aria-label={isEn ? 'Open Nekbaar website in a new tab' : 'فتح موقع نكبر في نافذة جديدة'}
              >
                www.nekbaar.com ↗
              </a>
            </div>
          </div>

          {/* 2. Social Media Icons & Official Digital Channels Grid */}
          <div className="rounded-[22px] border border-orange-200/85 dark:border-[#1E3646] bg-orange-50/75 dark:bg-[#101D26] p-4 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-[var(--color-text)] mt-0.5">
                  {isEn
                    ? 'Our social channels — coming soon'
                    : 'قنواتنا على التواصل الاجتماعي — قيد التجهيز'}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {STRICTLY_DIGITAL_CONTACT_CONFIG.socialChannels.map((soc) => {
                const toneObj =
                  PASTEL_CARD_TONES[soc.tone as keyof typeof PASTEL_CARD_TONES] ||
                  PASTEL_CARD_TONES.orange;
                return (
                  <button
                    key={soc.id}
                    type="button"
                    onClick={() =>
                      onShowToast(isEn ? 'Social channels are being set up.' : 'قنوات التواصل لسه قيد التجهيز.')
                    }
                    className={`rounded-2xl border ${toneObj.card} bg-white/95 dark:bg-[#142430] p-3 text-center flex flex-col items-center justify-center gap-1.5 shadow-2xs hover:shadow-sm active:scale-95 transition-all cursor-pointer`}
                  >
                    <span className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg font-extrabold ${toneObj.iconBg}`}>
                      {soc.icon}
                    </span>
                    <div className="text-xs font-extrabold text-[var(--color-text)] truncate max-w-full">
                      {isEn ? soc.nameEn : soc.nameAr}
                    </div>
                    <div dir="ltr" className="text-[11px] font-bold text-[var(--color-muted)] truncate max-w-full">
                      {soc.handle}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Direct In-App Digital Support Message Form (No Physical Address Fields) */}
          <div className="rounded-[22px] border border-amber-200/85 dark:border-[#1E3646] bg-amber-50/75 dark:bg-[#101D26] p-4 sm:p-5 space-y-3.5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="px-2.5 py-0.5 rounded-md bg-amber-100 dark:bg-[#142430] text-amber-900 dark:text-[#FDBA74] text-[11px] font-extrabold">
                  {isEn ? 'PREVIEW MESSAGE' : 'رسالة للمعاينة'}
                </span>
                <h3 className="text-xs sm:text-sm font-extrabold text-[var(--color-text)] mt-0.5">
                  {isEn
                    ? 'Write us a note'
                    : 'اكتبوا لنا ملاحظتكم'}
                </h3>
              </div>
              {ticketSubmittedId && (
                <span className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-[11px] font-extrabold">
                  ✓ {isEn ? `Preview note #${ticketSubmittedId} — not sent yet` : `رسالة معاينة #${ticketSubmittedId} — لسه ما اتبعتتش`}
                </span>
              )}
            </div>

            <form onSubmit={handleSendDigitalMessage} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="contactSenderName" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
                    {isEn ? 'Your Name' : 'الاسم'}
                  </label>
                  <input
                    id="contactSenderName"
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder={isEn ? 'Parent Name' : 'اسم ولي الأمر'}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] px-3 py-2 text-xs font-semibold text-[var(--color-text)]"
                  />
                </div>

                <div>
                  <label htmlFor="contactSenderEmail" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
                    {isEn ? 'Reply Email' : 'البريد الإلكتروني للرد'}
                  </label>
                  <input
                    id="contactSenderEmail"
                    type="email"
                    dir="ltr"
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] px-3 py-2 text-xs font-semibold text-[var(--color-text)]"
                  />
                </div>

                <div>
                  <label htmlFor="contactSenderPhone" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
                    {isEn ? 'Phone Number' : 'رقم الجوال للتواصل'}
                  </label>
                  <input
                    id="contactSenderPhone"
                    type="tel"
                    dir="ltr"
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)}
                    className="w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] px-3 py-2 text-xs font-semibold text-[var(--color-text)] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-2.5">
                <div>
                  <label htmlFor="contactTopicSelect" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
                    {isEn ? 'Topic' : 'موضوع الرسالة'}
                  </label>
                  <select
                    id="contactTopicSelect"
                    value={ticketTopic}
                    onChange={(e) => setTicketTopic(e.target.value as typeof ticketTopic)}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] px-3 py-2 text-xs font-extrabold text-[var(--color-text)]"
                  >
                    <option value="support">{isEn ? 'Technical Support' : 'دعم فني للحساب'}</option>
                    <option value="store">{isEn ? 'Store preview' : 'سؤال عن معاينة المتجر'}</option>
                    <option value="Suggestion">{isEn ? 'Feature Suggestion' : 'اقتراح تطوير للتطبيق'}</option>
                    <option value="legal">{isEn ? 'Privacy & Policies' : 'الخصوصية وحقوق الملكية'}</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="contactMessageInput" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
                    {isEn ? 'Your message' : 'رسالتكم'}
                  </label>
                  <input
                    id="contactMessageInput"
                    type="text"
                    value={ticketMessage}
                    onChange={(e) => setTicketMessage(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Write your question or note here...'
                        : 'اكتبوا سؤالكم أو ملاحظتكم هنا...'
                    }
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] px-3 py-2 text-xs font-semibold text-[var(--color-text)]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-bold text-amber-900 dark:text-[#FDBA74]">
                  ✉️ {STRICTLY_DIGITAL_CONTACT_CONFIG.supportEmail} · ☎️ {STRICTLY_DIGITAL_CONTACT_CONFIG.hotlineShort}
                </span>
                <PrimaryCtaButton type="submit" variant="orange" size="md">
                  <span>🚀</span>
                  <span>{isEn ? 'Save note here' : 'حفظ الرسالة هنا'}</span>
                </PrimaryCtaButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
