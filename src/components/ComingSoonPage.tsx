import { useEffect } from 'react';
import { NEKBAAR_AGENT_IMAGE } from '../assets/nekbaarAgentImage';
import { NEKBAAR_AGENT_MOTHER_IMAGE } from '../assets/nekbaarAgentMotherImage';
import './ComingSoonPage.css';

/**
 * صفحة «قريبًا» العامة — تظهر وحدها عند تفعيل
 * VITE_NEKBAAR_COMING_SOON=true وقت البناء، من غير أي جمع بيانات
 * أو وعد بموعد إطلاق.
 */
export function ComingSoonPage() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'نكبر — قريبًا';
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <main className="nk-coming-soon" dir="rtl" lang="ar">
      <section className="nk-coming-soon__card" aria-labelledby="nk-coming-soon-title">
        <div className="nk-coming-soon__glow nk-coming-soon__glow--teal" aria-hidden="true" />
        <div className="nk-coming-soon__glow nk-coming-soon__glow--coral" aria-hidden="true" />

        <p className="nk-coming-soon__brand">نكبر</p>

        <div className="nk-coming-soon__characters" aria-hidden="true">
          <span className="nk-coming-soon__halo nk-coming-soon__halo--teal">
            <img src={NEKBAAR_AGENT_IMAGE} alt="" width="176" height="176" />
          </span>
          <span className="nk-coming-soon__halo nk-coming-soon__halo--coral">
            <img src={NEKBAAR_AGENT_MOTHER_IMAGE} alt="" width="176" height="176" />
          </span>
        </div>

        <h1 id="nk-coming-soon-title">نكبر معاكم قريبًا</h1>
        <p className="nk-coming-soon__lead">
          بنجهّز مساحة دافئة للأسرة والطفل، تجمعكم بحب وهدوء في كل خطوة من رحلة النمو.
        </p>
        <p className="nk-coming-soon__note">
          لسه بنرتّب آخر اللمسات عشان أول لقاء يكون على قدّ محبتكم.
        </p>

        <ul className="nk-coming-soon__chips" aria-label="نكبر منصة للأسرة والطفل">
          <li>للأسرة</li>
          <li>للطفل</li>
          <li>بحب وهدوء</li>
        </ul>
      </section>
    </main>
  );
}
