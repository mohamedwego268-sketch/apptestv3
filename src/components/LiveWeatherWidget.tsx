import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CountryCode,
  LanguageCode,
  getCitiesForCountry,
} from '../domain/familySpaceCore';

export interface LiveWeatherWidgetProps {
  country: CountryCode;
  city: string;
  language: LanguageCode;
  darkMode?: boolean;
  userCoords?: { lat: number; lng: number } | null;
  onSelectCity?: (country: CountryCode, city: string) => void;
}

interface WeatherSnapshot {
  country: CountryCode;
  cityId: string;
  temperatureC: number;
  weatherCode: number;
  fetchedAt: string;
  fetchedAtMs: number;
  cityTime: string | null;
}

function resolveCity(country: CountryCode, cityName: string) {
  const countryCities = getCitiesForCountry(country);
  const allCities = countryCities;
  const wanted = String(cityName || '').slice(0, 120).trim().replace(/\s+/g, ' ').toLowerCase();
  if (!wanted) return null;
  const match = (c: (typeof allCities)[number]) =>
    c.id.toLowerCase() === wanted ||
    c.nameAr.trim().replace(/\s+/g, ' ').toLowerCase() === wanted ||
    c.nameEn.trim().replace(/\s+/g, ' ').toLowerCase() === wanted;
  // مدينة من دولة تانية أو غير معروفة = مفيش طقس، من غير بديل صامت.
  return countryCities.find(match) || null;
}

function getWeatherVisualSpec(code: number, isEn: boolean, temperatureC: number) {
  // نص الخروج شرطي بالحرارة الفعلية: ما فيش «نسمة» ولا تشجيع خروج
  // من غير ما نعرف الحر/البرد، والحالة الحالية بتتقال كحالة مش احتمال.
  const outdoorTip = temperatureC >= 35
    ? (isEn
        ? 'It is hot — keep outdoor time short, in the shade, with water.'
        : 'الجو حر، خلّوا وقت بره قصير وفي الضل، ومعاكم مية.')
    : temperatureC <= 12
      ? (isEn
          ? 'It is chilly — warm layers before heading out.'
          : 'الجو ساقع، طبقات دافية قبل ما تخرجوا.')
      : (isEn
          ? 'Check the temperature before heading out and dress for it.'
          : 'بصّوا على الحرارة قبل ما تخرجوا واختاروا لبس يناسبها.');
  if (code === 0) {
    return { icon: '☀️', label: isEn ? 'Clear sky' : 'سما صافية', parentingTip: outdoorTip };
  }
  if (code >= 1 && code <= 3) {
    return { icon: '⛅', label: isEn ? 'Partly cloudy' : 'غيوم خفيفة', parentingTip: outdoorTip };
  }
  if (code === 45 || code === 48) {
    return {
      icon: '🌫️',
      label: isEn ? 'Fog' : 'ضباب',
      parentingTip: isEn
        ? 'Take it slow on the road, and keep early-morning outdoor time short for sensitive kids.'
        : 'سواقة على مهل، ووقت بره بدري يبقى قصير للعيال اللي عندهم حساسية.',
    };
  }
  if (code >= 51 && code <= 57) {
    return {
      icon: '🌦️',
      label: isEn ? 'Drizzle now' : 'رذاذ دلوقتي',
      parentingTip: isEn
        ? 'A light jacket in the school bag is a good idea today.'
        : 'جاكيت خفيف في شنطة المدرسة فكرة كويسة النهاردة.',
    };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return {
      icon: '🌧️',
      label: isEn ? 'Rain now' : 'مطر دلوقتي',
      parentingTip: isEn
        ? 'Pack a waterproof jacket and leave a little extra time for the road.'
        : 'جهّزوا جاكيت ضد المية، وسيبوا وقت زيادة للطريق.',
    };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return {
      icon: '❄️',
      label: isEn ? 'Snow now' : 'تلج دلوقتي',
      parentingTip: isEn
        ? 'Warm layers, hats and gloves before heading out.'
        : 'طبقات دافية وطاقية وجوانتي قبل ما تخرجوا.',
    };
  }
  if (code >= 95 && code <= 99) {
    return {
      icon: '⛈️',
      label: isEn ? 'Thunderstorms now' : 'عواصف رعدية دلوقتي',
      parentingTip: isEn
        ? 'Better to postpone outdoor plans and stay indoors until it passes.'
        : 'الأحسن تأجلوا الخروج وتفضلوا جوه لحد ما العاصفة تعدي.',
    };
  }
  return {
    icon: '🌤️',
    label: isEn ? 'Weather unclear' : 'حالة الجو مش واضحة',
    parentingTip: isEn ? 'Check again before heading out.' : 'بصّوا تاني قبل ما تخرجوا.',
  };
}

export const LiveWeatherWidget: React.FC<LiveWeatherWidgetProps> = ({
  country,
  city,
  language,
  darkMode = false,
  // userCoords مقبول للتوافق بس ما بيُستخدمش: انظر ملحوظة الخصوصية تحت.
  userCoords: _userCoords,
  onSelectCity,
}) => {
  const isEn = language === 'en';
  const baseline = useMemo(() => resolveCity(country, city), [country, city]);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [status, setStatus] = useState<'loading' | 'live' | 'error' | 'unknown-city'>(
    baseline ? 'loading' : 'unknown-city'
  );

  const requestRef = useRef<AbortController | null>(null);
  const fetchLiveWeather = useCallback(
    async () => {
      // طلب واحد بس في المرة: تحديث يدوي أو تغيير مدينة يلغي اللي قبله،
      // عشان رد قديم ما يكتبش فوق طقس المدينة الحالية.
      requestRef.current?.abort();
      const controller = new AbortController();
      requestRef.current = controller;
      const signal = controller.signal;
      if (!baseline) {
        setWeather(null);
        setStatus('unknown-city');
        return;
      }
      // أمن/خصوصية (يوسف، تعديل صغير موثق لعمر): الطقس بيتحمّل تلقائيًا،
      // فاللي يطلع لخدمة خارجية هو مركز المدينة المختارة العامة بس
      // (منزلتين عشريتين) — إحداثيات GPS للمستخدم ما تطلعش ولا تُعاد
      // استخدامها لغرض تاني غير اللي وافق عليه.
      const roundCoord = (value: number) => Math.round(value * 100) / 100;
      const targetLat = roundCoord(baseline.lat);
      const targetLng = roundCoord(baseline.lng);

      setStatus('loading');
      // مهلة صريحة: طلب معلّق ما يسيبش «بنجيب الطقس» للأبد.
      const timeoutId = window.setTimeout(() => controller.abort(), 8000);
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${targetLat}&longitude=${targetLng}&current=temperature_2m,weather_code&timezone=auto`;
        const res = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (requestRef.current !== controller) return;
        if (!res.ok) throw new Error('weather fetch failed');
        const data = await res.json();
        if (requestRef.current !== controller) return;
        const temp = Number(data?.current?.temperature_2m);
        const code = Number(data?.current?.weather_code);
        if (!Number.isFinite(temp) || temp < -60 || temp > 60 || !Number.isInteger(code) || code < 0 || code > 99) throw new Error('weather data missing');
        // وقت المدينة من رد الخدمة (timezone=auto) مش ساعة جهاز المستخدم:
        // current.time بتوقيت المدينة، فنعرضه زي ما هو من غير تحويل.
        const rawCityTime = typeof data?.current?.time === 'string' ? data.current.time : '';
        const cityTimeMatch = rawCityTime.match(/T(\d{2}):(\d{2})/);
        const cityTime = cityTimeMatch && Number(cityTimeMatch[1]) <= 23 && Number(cityTimeMatch[2]) <= 59 ? `${cityTimeMatch[1]}:${cityTimeMatch[2]}` : null;
        setWeather({
          country,
          cityId: baseline.id,
          temperatureC: Math.round(temp),
          weatherCode: code,
          fetchedAt: new Date().toLocaleTimeString(isEn ? 'en' : 'ar-EG', { hour: '2-digit', minute: '2-digit' }),
          fetchedAtMs: Date.now(),
          cityTime,
        });
        setStatus('live');
      } catch (err) {
        // رد/خطأ طلب قديم ما يكتبش فوق طلب مدينة أحدث.
        if (requestRef.current !== controller) return;
        // إلغاء المهلة والطلب ده لسه الحالي = خطأ صريح.
        // من غير بيانات حقيقية ما نعرضش درجة متخيّلة على إنها طقس دلوقتي.
        setWeather(null);
        setStatus('error');
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    [baseline, country, isEn]
  );

  useEffect(() => {
    void fetchLiveWeather();
    return () => requestRef.current?.abort();
  }, [fetchLiveWeather]);

  // الطقس بينتهي: بعد ٣٠ دقيقة يتحدّث لوحده، ولو التحديث فشل ما نعرضش
  // قراءة قديمة على إنها دلوقتي (الخطأ بيصفّرها في fetchLiveWeather).
  useEffect(() => {
    if (!weather || status !== 'live') return;
    const remaining = weather.fetchedAtMs + 30 * 60 * 1000 - Date.now();
    const timer = window.setTimeout(() => { void fetchLiveWeather(); }, Math.max(0, remaining));
    // مؤقت التبويب المخفي بيتأخر: أول ما يرجع، قراءة عدّى عليها ٣٠ دقيقة
    // تتحدّث بدل ما تفضل معروضة على إنها دلوقتي.
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - weather.fetchedAtMs >= 30 * 60 * 1000) {
        void fetchLiveWeather();
      }
    };
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [weather, status, fetchLiveWeather]);

  // طقس مدينة سابقة ما يظهرش جنب اسم مدينة جديدة أثناء التحميل.
  const currentWeather = weather && baseline && weather.country === country && weather.cityId === baseline.id ? weather : null;
  const visual = currentWeather ? getWeatherVisualSpec(currentWeather.weatherCode, isEn, currentWeather.temperatureC) : null;
  // الاسم المعروض هو المدينة المختارة فعلًا، لأن الطقس بقى لمركزها.
  const displayCityName = baseline
    ? (isEn ? baseline.nameEn : baseline.nameAr)
    : (isEn ? 'City not set' : 'المدينة مش محددة');

  const quickCities = useMemo(() => {
    const first = getCitiesForCountry(country).slice(0, 8);
    if (!baseline) return first;
    return first.some((c) => c.id === baseline.id) ? first : [...first, baseline];
  }, [country, baseline]);

  const effectiveStatus = baseline && !currentWeather && status === 'live' ? 'loading' : status;
  const statusText = effectiveStatus === 'unknown-city'
    ? (isEn
        ? 'We do not recognise this city yet — pick a city to see its weather.'
        : 'المدينة دي مش معروفة عندنا لسه، اختاروا مدينة عشان نشوف طقسها.')
    : effectiveStatus === 'loading'
    ? (isEn ? 'Fetching the weather…' : 'بنجيب الطقس…')
    : effectiveStatus === 'error'
      ? (isEn ? "Couldn't fetch the weather right now — try refresh." : 'مش عارفين نجيب الطقس دلوقتي، جرّبوا التحديث.')
      : null;

  return (
    <section
      id="live-weather-widget"
      data-testid="live-weather-widget"
      aria-label={isEn ? 'Family weather' : 'طقس العيلة'}
      aria-busy={effectiveStatus === 'loading'}
      className={`rounded-2xl border px-3.5 py-2 transition-colors duration-500 motion-reduce:transition-none ${
        darkMode
          ? 'bg-[#142430]/75 border-[#1E3646] text-[#F8FAFC]'
          : 'bg-teal-50/45 border-teal-200/60 text-[#0B131A]'
      }`}
    >
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            className="w-8 h-8 rounded-xl flex items-center justify-center text-base shrink-0 border bg-white/90 dark:bg-[#101D26] border-teal-200/50 dark:border-[#1E3646] shadow-2xs"
            aria-hidden="true"
          >
            {visual?.icon ?? '🌤️'}
          </span>

          {currentWeather && visual ? (
            <div className="flex items-baseline gap-1.5">
              <span className="text-sm sm:text-base font-black tabular-nums tracking-tight text-[var(--color-text)] dark:text-[#F8FAFC]">
                {currentWeather.temperatureC}°C
              </span>
              <span className="text-[11px] sm:text-xs font-extrabold text-[#0d9488] dark:text-[#2DD4BF]">
                {visual.label}
              </span>
            </div>
          ) : (
            <span className="text-xs font-extrabold text-[var(--color-muted)] dark:text-[#CBD5E1]">
              {isEn ? 'Weather' : 'الطقس'}
            </span>
          )}

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>

          {onSelectCity ? (
            <label className="inline-flex min-h-11 items-center gap-1 text-xs font-extrabold text-[var(--color-text)] dark:text-[#A5F3FC]">
              <span aria-hidden="true">📍</span>
              <select
                aria-label={isEn ? 'Select city' : 'اختر المدينة'}
                value={baseline?.id ?? ''}
                onChange={(e) => onSelectCity(country, e.target.value)}
                className="min-h-11 min-w-0 max-w-[38vw] bg-transparent font-extrabold text-xs text-[var(--color-text)] dark:text-[#A5F3FC] cursor-pointer pr-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
              >
                {!baseline && (
                  <option value="" disabled>
                    {isEn ? 'Pick a city' : 'اختاروا مدينة'}
                  </option>
                )}
                {quickCities.map((cObj) => (
                  <option key={cObj.id} value={cObj.id} className="text-slate-900 bg-white">
                    {isEn ? cObj.nameEn : cObj.nameAr}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span className="inline-flex min-h-11 items-center text-xs font-extrabold text-[var(--color-muted)] dark:text-[#CBD5E1]">
              <span aria-hidden="true">📍</span>&nbsp;{displayCityName}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 min-w-0 flex-1">
          <p className="text-[11px] sm:text-xs font-semibold text-[var(--color-muted)] dark:text-[#CBD5E1] leading-snug" aria-live="polite">
            {statusText ?? (
              <>
                <span className="font-extrabold text-[#0d9488] dark:text-[#2DD4BF]">
                  <span aria-hidden="true">💡</span> {isEn ? 'Weather whisper:' : 'همسة الطقس:'}{' '}
                </span>
                {visual?.parentingTip}
              </>
            )}
          </p>

          <button
            type="button"
            onClick={() => { if (effectiveStatus !== 'loading') void fetchLiveWeather(); }}
            disabled={!baseline}
            aria-disabled={effectiveStatus === 'loading'}
            title={isEn ? 'Refresh weather' : 'تحديث الطقس'}
            aria-label={isEn ? 'Refresh weather' : 'تحديث الطقس'}
            aria-busy={effectiveStatus === 'loading'}
            className="h-11 w-11 rounded-lg border border-[var(--color-border)] dark:border-[#1E3646] bg-white/75 dark:bg-[#101D26] text-[11px] flex items-center justify-center shrink-0 hover:border-[#0d9488] cursor-pointer disabled:cursor-default disabled:opacity-60 aria-disabled:cursor-default aria-disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]"
          >
            <span aria-hidden="true">{effectiveStatus === 'loading' ? '⏳' : '🔄'}</span>
          </button>
        </div>
      </div>

      {currentWeather && status === 'live' && (
        <p className="mt-1 text-[11px] font-semibold text-[var(--color-muted)] dark:text-[#94A3B8]">
          {isEn
            ? `Source: Open-Meteo${currentWeather.cityTime ? ` · city time ${currentWeather.cityTime}` : ''} · fetched at ${currentWeather.fetchedAt} (your device time) · approximate for the area`
            : `المصدر: Open-Meteo${currentWeather.cityTime ? ` · وقت المدينة ${currentWeather.cityTime}` : ''} · اتجاب الساعة ${currentWeather.fetchedAt} بتوقيت جهازكم · تقريبي للمنطقة`}
        </p>
      )}
    </section>
  );
};
