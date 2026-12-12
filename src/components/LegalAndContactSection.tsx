import React, { useEffect, useRef, useState } from 'react';
import {
  CountryCode,
  LanguageCode,
  STRICTLY_DIGITAL_CONTACT_CONFIG,
} from '../domain/familySpaceCore';
import { getLocalizedWelcome } from '../domain/i18n';
import { getCardBackgroundSpec } from '../domain/cardBackgrounds';
import { ThreeDIcon, ThreeDIconId } from './ThreeDVisuals';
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
  /** بلد العرض إن عُرف؛ بدونه يبقى النص فصيحًا مبسطًا من غير فرض لهجة. */
  country?: CountryCode;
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
      'نحرص على خصوصية بياناتكم، ولا نشارك المعلومات الشخصية خارج نكبر من غير سبب واضح وموافقتكم.',
    bodyEn:
      'We work to protect your family’s privacy and do not share personal information outside Nekbaar without a clear reason and your permission.',
    bulletsAr: [
      'تُحفظ بعض بيانات الأطفال والروتين على الجهاز، وقد يتزامن بعضها مع حساب الأسرة إذا فعّلتم ذلك.',
      'الدفع غير مفعّل بعد، ولا تُجمع بيانات دفع هنا.',
      'يمكنكم تصدير بياناتكم أو مسحها من الإعدادات المتاحة، وسنوضّح أي بيانات تحتاج إلى خطوة إضافية.',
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
    titleAr: '٢. من يمكنه رؤية ماذا في الأسرة؟',
    titleEn: '2. Information Security & Shared Family Access Permissions',
    bodyAr:
      'يحدّد الحساب الرئيسي للأسرة صلاحيات كل فرد، ويمكنه إيقاف الربط أو تغيير الصلاحيات عندما تتوفر هذه الأدوات في الحساب.',
    bodyEn:
      'The main family account controls each person’s access and can change or stop sharing when those tools are available.',
    bulletsAr: [
      'ينبغي ألا تظهر الصور والملاحظات الصحية إلا لمن لديهم صلاحية، بحسب أدوات الحساب المتاحة.',
      'رموز دعوة الأسرة مؤقتة، فلا تشاركوها مع من هم خارج الأسرة.',
      'تنبيهات داخل التطبيق عند انضمام فرد جديد، عند تفعيلها.',
    ],
    bulletsEn: [
      'Photos and health notes should only be shown to people with access, subject to the account tools available.',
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
      'نحفظ اختيارات مثل المظهر واللغة والمدينة وسلة المعاينة على الجهاز لتجدوها عند عودتكم.',
    bodyEn:
      'Choices such as theme, language, city and preview cart are saved on this device for your next visit.',
    bulletsAr: [
      'يُحفظ المظهر واللغة على الجهاز.',
      'لا نعرض إعلانات موجهة إلى الأطفال داخل قسم الألعاب، ولا نستخدم تتبعًا إعلانيًا للأطفال.',
      'نراجع المحتوى والألعاب قدر الإمكان لتكون مناسبة، فأخبرونا إن وجدتم ما يبدو غير مناسب.',
    ],
    bulletsEn: [
      'Automatic persistence for theme and language preferences.',
      'We do not show ads aimed at children in the Kids & Games section, and we do not use advertising tracking for children.',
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
      'تشرح هذه الشروط استخدام ملفات الأطفال والروتين والمحتوى ومجتمع الأهل داخل نكبر.',
    bodyEn:
      'These terms explain how child profiles, routines, content and the parents community work in Nekbaar.',
    bulletsAr: [
      'المحتوى الصحي والتربوي هنا للتوعية العامة فقط، وليس بديلًا عن طبيب أو مختص يعرف حالة طفلكم، ولا يعني اعتمادًا من أي جهة.',
      'الدفع والحجز غير مفعّلين بعد؛ وستُعلن أي شروط شراء قبل التفعيل.',
      'في مجتمع الأهل، نحترم بعضنا بعضًا ولا نشارك بيانات خاصة عن الأطفال.',
    ],
    bulletsEn: [
      'Health and parenting content is general information only, does not replace a professional who knows your child, and implies no endorsement by any organisation.',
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
      'تصميم نكبر ومحتواه الأصلي ملك لأصحابه، وتبقى حقوق أي محتوى آخر لأصحابه.',
    bodyEn:
      'Nekbaar’s original design and content belong to their owners; third-party content remains its owners’ property.',
    bulletsAr: [
      'لا تنسخوا تصميمات نكبر أو أصولها ولا تعيدوا نشرها من غير إذن صاحبها.',
      'لا تنسخوا اسم نكبر أو شعاره أو واجهته، ولا تعرضوها كأنها تابعة لجهة أخرى.',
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
    titleAr: '٣. المتجر — أمثلة للمعاينة حتى الآن',
    titleEn: '3. Store — preview examples for now',
    bodyAr:
      'المنتجات والخدمات المعروضة في المتجر أمثلة للمعاينة. الشراء والدفع والتوصيل غير مفعّلة بعد، وسنعلن الشروط كاملة قبل أي تفعيل.',
    bodyEn:
      'Store listings are preview examples. Buying, payment and delivery are not active yet; full terms will be announced before launch.',
    bulletsAr: [
      'أي أسعار أو نجوم ظاهرة في المعاينة أمثلة توضيحية، وليست تقييمات حقيقية.',
      'لا توجد طلبات أو توصيل حقيقي في مرحلة المعاينة.',
      'ستُعلن سياسة الاسترجاع مع تفعيل الشراء.',
    ],
    bulletsEn: [
      'Any prices or stars shown in the preview are illustrative examples, not real ratings.',
      'No real orders or delivery during the preview stage.',
      'The returns policy will be announced when buying launches.',
    ],
    tone: 'emerald',
  },
];

/** شاشة سياسة واحدة للخصوصية والشروط — نفس الهوية، من غير تكرار الكروت مرتين. */
const PolicyScreen: React.FC<{
  testId: string;
  clauses: PolicyClause[];
  isEn: boolean;
  darkMode: boolean;
  specKey: string;
  iconId: ThreeDIconId;
  badge: string;
  title: string;
  subtitle: string;
  bulletMark: string;
  nextLabel: string;
  onNext: () => void;
}> = ({ testId, clauses, isEn, darkMode, specKey, iconId, badge, title, subtitle, bulletMark, nextLabel, onNext }) => (
  <div className="space-y-4" data-testid={testId}>
    <div
      className="image-bg-card rounded-[22px] p-5 sm:p-6 flex flex-col items-center justify-center text-center gap-3"
      style={{ backgroundImage: getCardBackgroundSpec(specKey, darkMode).backgroundImageCss }}
    >
      <div className="w-12 h-12 rounded-2xl bg-white/90 border border-white shadow-2xs flex items-center justify-center shrink-0" aria-hidden="true">
        <ThreeDIcon id={iconId} size={30} />
      </div>
      <span className="image-card-badge inline-block px-3 py-0.5 rounded-full text-[11px] font-extrabold">{badge}</span>
      <h2 id="legal-page-heading" tabIndex={-1} className="section-heading-centered image-card-title">{title}</h2>
      <p className="image-card-subtitle text-xs font-semibold max-w-xl">{subtitle}</p>
      <button
        type="button"
        onClick={onNext}
        className="min-h-11 px-4 py-1.5 rounded-xl text-xs font-extrabold border border-white bg-white/90 text-slate-900 hover:bg-white motion-safe:transition-colors"
      >
        {nextLabel}
      </button>
    </div>
    <div className="grid grid-cols-1 gap-3.5">
      {clauses.map((clause) => {
        const tone = PASTEL_CARD_TONES[clause.tone];
        return (
          <article key={clause.id} className={`rounded-[20px] border ${tone.card} p-4 space-y-2.5 shadow-2xs`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-extrabold ${tone.badge}`}>
                {isEn ? clause.badgeEn : clause.badgeAr}
              </span>
            </div>
            <h3 className="text-xs sm:text-sm font-extrabold text-[var(--color-text)]">{isEn ? clause.titleEn : clause.titleAr}</h3>
            <p className="text-xs text-[var(--color-text)]/90 leading-relaxed">{isEn ? clause.bodyEn : clause.bodyAr}</p>
            <ul className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1">
              {(isEn ? clause.bulletsEn : clause.bulletsAr).map((b, idx) => (
                <li key={idx} className="rounded-xl bg-white/85 dark:bg-[#142430] border border-white dark:border-[#1E3646] p-2.5 text-[11px] font-bold text-[var(--color-text)] flex items-start gap-1.5 shadow-2xs">
                  <span aria-hidden="true" className="text-teal-700 dark:text-[#2DD4BF] font-extrabold">{bulletMark}</span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </article>
        );
      })}
    </div>
  </div>
);

export const LegalAndContactSection: React.FC<LegalAndContactSectionProps> = ({
  pageType,
  language,
  parentName,
  darkMode = false,
  onNavigateSubPage,
  onShowToast = () => {},
  country,
}) => {
  const isEn = language === 'en';
  const localWelcome = getLocalizedWelcome(language, country);

  // Digital Support Ticket State (Strictly Digital Contact Only — No Physical Address)
  const [senderName, setSenderName] = useState(parentName || '');
  const [ticketTopic, setTicketTopic] = useState<'support' | 'store' | 'Suggestion' | 'legal'>('support');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketSavedHere, setTicketSavedHere] = useState(false);
  const senderNameTouchedRef = useRef(false);
  // اسم ولي الأمر لو اتحدّث (استيراد/تعديل) يبان هنا، إلا لو المستخدم كتب اسم بنفسه.
  useEffect(() => {
    if (!senderNameTouchedRef.current) setSenderName(parentName || '');
  }, [parentName]);
  const [ticketError, setTicketError] = useState('');
  const previousPageTypeRef = useRef(pageType);
  useEffect(() => {
    setTicketSavedHere(false);
    setTicketError('');
    if (previousPageTypeRef.current !== pageType) {
      previousPageTypeRef.current = pageType;
      window.requestAnimationFrame(() => document.getElementById('legal-page-heading')?.focus({ preventScroll: true }));
    }
  }, [pageType]);

  const handleSendDigitalMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketMessage.trim()) {
      setTicketError(
        isEn
          ? 'No rush — write your message first, then save it here as a preview.'
          : 'على مهلكم: اكتبوا رسالتكم أولًا، ثم عاينوها هنا.'
      );
      document.getElementById('contactMessageInput')?.focus({ preventScroll: true });
      return;
    }
    setTicketError('');
    setTicketSavedHere(true);
    setTicketMessage('');
    // المعاينة ما بتبعتش ولا بتخزّن بيانات التواصل — نمسحها من النموذج
    // على طول بدل ما تفضل قاعدة على الشاشة من غير لازمة، ومن غير رقم
    // مرجعي شكله رسمي وهو مش حقيقي.
    senderNameTouchedRef.current = false;
    setSenderName(parentName || '');
    onShowToast(
      isEn
        ? 'Preview only — your note was not sent or stored.'
        : 'معاينة فقط: لم تُرسل رسالتكم ولم تُحفظ.'
    );
    window.requestAnimationFrame(() => document.getElementById('contactPreviewStatus')?.focus({ preventScroll: true }));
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
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label={isEn ? 'Policies and digital contact' : 'السياسات والتواصل الرقمي'}>
          <button
            type="button"
            aria-current={pageType === 'privacy' ? 'page' : undefined}
            onClick={() => onNavigateSubPage('privacy')}
            className={`min-h-11 px-2.5 py-1 rounded-lg text-[11px] font-extrabold motion-safe:transition-colors inline-flex items-center gap-1 cursor-pointer ${
              pageType === 'privacy'
                ? 'bg-teal-600 text-white shadow-2xs'
                : 'bg-[var(--color-control-muted)] text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            <span aria-hidden="true">🔒</span>
            <span>{isEn ? 'Privacy Policy' : 'سياسة الخصوصية'}</span>
          </button>

          <button
            type="button"
            aria-current={pageType === 'terms' ? 'page' : undefined}
            onClick={() => onNavigateSubPage('terms')}
            className={`min-h-11 px-2.5 py-1 rounded-lg text-[11px] font-extrabold motion-safe:transition-colors inline-flex items-center gap-1 cursor-pointer ${
              pageType === 'terms'
                ? 'bg-teal-700 text-white shadow-2xs'
                : 'bg-[var(--color-control-muted)] text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            <span aria-hidden="true">📜</span>
            <span>
              {isEn
                ? 'Terms & IP'
                : 'الشروط وحقوق الملكية'}
            </span>
          </button>

          <button
            type="button"
            aria-current={pageType === 'contact' ? 'page' : undefined}
            onClick={() => onNavigateSubPage('contact')}
            className={`min-h-11 px-2.5 py-1 rounded-lg text-[11px] font-extrabold motion-safe:transition-colors inline-flex items-center gap-1 cursor-pointer ${
              pageType === 'contact'
                ? 'bg-orange-600 text-white shadow-2xs'
                : 'bg-[var(--color-control-muted)] text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            <span aria-hidden="true">🎧</span>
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
        <PolicyScreen
          testId="privacy-policy-screen"
          clauses={PRIVACY_CLAUSES}
          isEn={isEn}
          darkMode={darkMode}
          specKey="privacy"
          iconId="shield"
          badge={isEn ? 'PRIVACY & DATA PROTECTION' : 'حماية الخصوصية وبيانات الأسرة'}
          title={isEn ? 'Privacy Policy & Family Data Protection' : 'سياسة الخصوصية وحماية بيانات الأسرة والطفل'}
          subtitle={`${localWelcome.greeting} — ${isEn ? 'a calm, plain look at what we keep and why. This is a preview text; the final policy will be published before launch.' : 'شرح هادئ وبسيط لما نحفظه ولماذا. هذا نص معاينة، وستُنشر السياسة النهائية قبل الإطلاق.'}` }
          bulletMark="✓"
          nextLabel={isEn ? 'View Terms & IP →' : 'الشروط وحقوق الملكية ←'}
          onNext={() => onNavigateSubPage('terms')}
        />
      )}

      {/* =====================================================================
          SCREEN 2: TERMS OF SERVICE & INTELLECTUAL PROPERTY (الشروط والأحكام وحقوق الملكية)
          ===================================================================== */}
      {pageType === 'terms' && (
        <PolicyScreen
          testId="terms-ip-screen"
          clauses={TERMS_AND_IP_CLAUSES}
          isEn={isEn}
          darkMode={darkMode}
          specKey="terms"
          iconId="star"
          badge={isEn ? 'TERMS & INTELLECTUAL PROPERTY' : 'الشروط والأحكام وحقوق الملكية الفكرية'}
          title={isEn ? 'Terms of Service & Intellectual Property Rights' : 'الشروط والأحكام وحقوق الملكية الفكرية للمنصة'}
          subtitle={`${localWelcome.greeting} — ${isEn ? 'the ground rules, in plain words. This is a preview text; final terms will be published before launch.' : 'قواعد الاستخدام بكلمات بسيطة. هذا نص معاينة، وستُنشر الشروط النهائية قبل الإطلاق.'}` }
          bulletMark="●"
          nextLabel={isEn ? 'Digital Contact Us →' : 'التواصل الرقمي ←'}
          onNext={() => onNavigateSubPage('contact')}
        />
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
            <h2 id="legal-page-heading" tabIndex={-1} className="section-heading-centered image-card-title">
              {isEn
                ? 'Contact us'
                : 'تواصل معنا'}
            </h2>
            <p className="image-card-subtitle text-xs font-semibold max-w-xl">
              {isEn
                ? `${localWelcome.greeting} — contact channels are being set up and will be announced here.`
                : `${localWelcome.greeting} — قنوات التواصل قيد التجهيز، وسنعلنها هنا عند جاهزيتها.`}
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
                <p className="rounded-xl bg-white/90 dark:bg-[#142430] border border-sky-100 dark:border-[#1E3646] px-3 py-2 text-[11px] font-bold leading-5 text-[var(--color-muted)]">
                  {isEn ? 'Our support email is still being set up — we will announce it here as soon as it is ready. Nothing to send just yet.' : 'بريد الدعم ما يزال قيد التجهيز، وسنعلنه هنا عند جاهزيته. لا شيء يُرسل الآن.'}
                </p>
              </div>
            </div>

            {/* Customer Service Phone Number Card */}
            <div className="rounded-[20px] border border-emerald-200/90 dark:border-[#1E3646] bg-emerald-50/85 dark:bg-[#101D26] p-4 space-y-3 shadow-2xs flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 dark:bg-[#142430] text-emerald-900 dark:text-[#A5F3FC] text-[11px] font-extrabold">
                    {isEn ? 'PHONE CONTACT' : 'التواصل بالهاتف'}
                  </span>
                  <span className="text-lg" aria-hidden="true">📞</span>
                </div>
                <h3 className="text-xs sm:text-sm font-extrabold text-[var(--color-text)]">
                  {isEn
                    ? 'Contact numbers — coming soon'
                    : 'أرقام التواصل — قيد التجهيز'}
                </h3>
                <p className="rounded-xl bg-white/90 dark:bg-[#142430] border border-emerald-100 dark:border-[#1E3646] px-3 py-2 text-[11px] font-bold leading-5 text-[var(--color-muted)]">
                  {isEn ? 'Our phone numbers are still being set up — we will announce them here as soon as they are ready.' : 'أرقام التواصل ما تزال قيد التجهيز، وسنعلنها هنا عند جاهزيتها.'}
                </p>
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
                  {isEn ? 'Visit Nekbaar on the web' : 'زيارة نكبر على الويب'}
                </p>
              </div>
              <a
                href="https://www.nekbaar.com/"
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-300 dark:border-[#1E3646] bg-white dark:bg-[#142430] px-4 py-2 text-xs font-extrabold text-emerald-800 dark:text-[#A7F3D0] hover:bg-emerald-100 dark:hover:bg-[#1B3440] motion-safe:transition-colors"
                aria-label={isEn ? 'Open www.nekbaar.com in a new tab' : 'فتح www.nekbaar.com في نافذة جديدة'}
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

            <p className="rounded-xl bg-white/85 dark:bg-[#142430] border border-orange-100 dark:border-[#1E3646] px-3 py-2.5 text-[11px] font-bold leading-5 text-[var(--color-muted)]">
              {STRICTLY_DIGITAL_CONTACT_CONFIG.socialChannels.map((soc) => isEn ? soc.nameEn : soc.nameAr).join(isEn ? ' · ' : ' · ')}
              {' — '}{isEn ? 'none of these channels is active yet.' : 'ولا قناة من هذه مفعّلة بعد.'}
            </p>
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
                    : 'اكتبوا ملاحظتكم'}
                </h3>
              </div>
              {ticketSavedHere && (
                <span id="contactPreviewStatus" tabIndex={-1} role="status" className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-[11px] font-extrabold">
                  ✓ {isEn ? 'Preview only — not sent or stored' : 'معاينة فقط — لم تُرسل ولم تُحفظ'}
                </span>
              )}
            </div>

            <form onSubmit={handleSendDigitalMessage} className="space-y-3">
              <div className="grid grid-cols-1 gap-2.5">
                <div>
                  <label htmlFor="contactSenderName" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
                    {isEn ? 'Your Name' : 'الاسم'}
                  </label>
                  <input
                    id="contactSenderName"
                    type="text"
                    value={senderName}
                    maxLength={80}
                    onChange={(e) => { senderNameTouchedRef.current = true; setSenderName(e.target.value); setTicketSavedHere(false); }}
                    placeholder={isEn ? 'Parent Name' : 'اسم ولي الأمر'}
                    autoComplete="name"
                    className="min-h-11 w-full rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] px-3 py-2 text-xs font-semibold text-[var(--color-text)]"
                  />
                </div>


              </div>

              <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2.5">
                <div>
                  <label htmlFor="contactTopicSelect" className="block text-[11px] font-extrabold text-[var(--color-text)] mb-1">
                    {isEn ? 'Topic' : 'موضوع الرسالة'}
                  </label>
                  <select
                    id="contactTopicSelect"
                    value={ticketTopic}
                    onChange={(e) => { setTicketTopic(e.target.value as typeof ticketTopic); setTicketSavedHere(false); }}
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
                  <textarea
                    id="contactMessageInput"
                    rows={3}
                    maxLength={500}
                    value={ticketMessage}
                    aria-invalid={ticketError ? true : undefined}
                    aria-describedby={ticketError ? 'contactMessageError contactPreviewNote' : 'contactPreviewNote'}
                    onChange={(e) => { setTicketMessage(e.target.value); if (ticketError) setTicketError(''); if (ticketSavedHere) setTicketSavedHere(false); }}
                    placeholder={
                      isEn
                        ? 'Write your question or note here...'
                        : 'اكتبوا سؤالكم أو ملاحظتكم هنا...'
                    }
                    className="min-h-11 w-full resize-y rounded-xl border border-[var(--color-border)] dark:border-[#1E3646] bg-white dark:bg-[#142430] px-3 py-2 text-xs font-semibold leading-5 text-[var(--color-text)]"
                  />
                </div>
              </div>

              {ticketError && (
                <p id="contactMessageError" role="alert" className="rounded-xl border border-amber-200 bg-white/85 dark:bg-[#142430] px-3 py-2 text-xs font-bold text-amber-900 dark:text-[#FDBA74]">
                  {ticketError}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span id="contactPreviewNote" className="text-[11px] font-bold text-amber-900 dark:text-[#FDBA74]">
                  {isEn ? 'Preview only — this note is not sent or stored, and its text is cleared after preview. Please do not write sensitive details about your child here.' : 'معاينة فقط: الرسالة لا تُرسل ولا تُحفظ، ويُمسح نصها بعد المعاينة. لا تكتبوا بيانات حساسة عن طفلكم هنا.'}{ticketMessage.length > 400 ? ` ${ticketMessage.length}/500` : ''}
                </span>
                <PrimaryCtaButton type="submit" variant="orange" size="md">
                  <span>🚀</span>
                  <span>{isEn ? 'Preview note' : 'معاينة الرسالة'}</span>
                </PrimaryCtaButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
