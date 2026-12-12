import React, { useEffect, useRef, useState } from 'react';
import { Film, LoaderCircle, ShieldCheck } from 'lucide-react';
import { safeHttpsUrl } from '../services/safeHttpsUrl';
import { supabaseClient } from '../services/supabaseService';

type InternalVideoPlayerProps = {
  storagePath?: string | null;
  posterPath?: string | null;
  // كابشن بصدق: جدول media_assets لسه مفيهوش عمود كابشن/ترجمة
  // (راجعناه في migration إنشاء المكتبة الداخلية)، فمفيش بيانات
  // كابشن حقيقية نعرضها دلوقتي ومش هنخترعها. أول ما يتوفر ملف
  // WebVTT حقيقي لكل فيديو، يتبعت مساره هنا ويظهر كـ<track> أصلي؛
  // لحد وقتها مفيش ادعاء إن الكابشن موجود. الكابشن المدمج جوه ملف
  // الفيديو نفسه (لو موجود) بيظهر من كنترول المتصفح الأصلي.
  captionsPath?: string | null;
  captionsLanguage?: 'ar' | 'en';
  title: string;
  language?: 'ar' | 'en';
  className?: string;
};

export const InternalVideoPlayer: React.FC<InternalVideoPlayerProps> = ({
  storagePath,
  posterPath,
  captionsPath,
  captionsLanguage,
  title,
  language = 'ar',
  className = '',
}) => {
  const isEn = language === 'en';
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [posterUrl, setPosterUrl] = useState<string | undefined>();
  const [captionsUrl, setCaptionsUrl] = useState<string | undefined>();
  const [status, setStatus] = useState<'empty' | 'loading' | 'ready' | 'error'>('empty');
  const [reloadKey, setReloadKey] = useState(0);
  // التوقيع بعد اختيار الفيديو بس، مش لكل القائمة عند فتح الشاشة.
  const [requestedPath, setRequestedPath] = useState<string | null>(null);
  const safeStoragePath = storagePath && storagePath.length <= 512 && !storagePath.startsWith('/') && !storagePath.includes('..') && !storagePath.includes('://') ? storagePath : null;
  const safePosterPath = posterPath && posterPath.length <= 512 && !posterPath.startsWith('/') && !posterPath.includes('..') && !posterPath.includes('://') ? posterPath : null;
  const safeCaptionsPath = captionsPath && captionsPath.length <= 512 && !captionsPath.startsWith('/') && !captionsPath.includes('..') && !captionsPath.includes('://') ? captionsPath : null;
  const requested = Boolean(safeStoragePath && requestedPath === safeStoragePath);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const statusRef = useRef<HTMLDivElement | null>(null);
  const signedAtRef = useRef(0);
  const focusWantedRef = useRef(false);
  const resumeTimeRef = useRef(0);
  const resumeFocusRef = useRef(false);

  // التبويب اتخفى؟ الفيديو يقف بهدوء — لا صوت شغال في الخلفية ولا
  // استهلاك بيانات على الفاضي، والمستخدم يكمل بنفسه لما يرجع.
  useEffect(() => {
    const pauseWhenHidden = () => {
      if (document.visibilityState === 'hidden') videoRef.current?.pause();
    };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      videoRef.current?.pause();
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (!entry.isIntersecting) video.pause(); },
      { threshold: 0.1 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [videoUrl]);


  useEffect(() => {
    let active = true;
    setVideoUrl(null);
    setPosterUrl(undefined);
    setCaptionsUrl(undefined);
    if (!safeStoragePath) {
      setStatus('empty');
      return () => { active = false; };
    }
    if (!requested) {
      setStatus('empty');
      return () => { active = false; };
    }
    if (!supabaseClient) {
      setStatus('error');
      return () => { active = false; };
    }
    setStatus('loading');
    const storage = supabaseClient.storage.from('nekbaar-media');
    Promise.all([
      storage.createSignedUrl(safeStoragePath, 60 * 60),
      safePosterPath ? storage.createSignedUrl(safePosterPath, 60 * 60) : Promise.resolve({ data: null, error: null }),
      safeCaptionsPath ? storage.createSignedUrl(safeCaptionsPath, 60 * 60) : Promise.resolve({ data: null, error: null }),
    ]).then(([videoResult, posterResult, captionsResult]) => {
      if (!active) return;
      const safeVideoUrl = videoResult.error
        ? undefined
        : safeHttpsUrl(videoResult.data?.signedUrl);
      if (!safeVideoUrl) {
        setStatus('error');
        return;
      }
      setVideoUrl(safeVideoUrl);
      setPosterUrl(safeHttpsUrl(posterResult.data?.signedUrl));
      // فشل الكابشن ما يوقفش الفيديو؛ بيختفي بهدوء من غير ادعاء كاذب.
      setCaptionsUrl(captionsResult.error ? undefined : safeHttpsUrl(captionsResult.data?.signedUrl));
      signedAtRef.current = Date.now();
      setStatus('ready');
    }).catch(() => {
      if (active) setStatus('error');
    });
    return () => { active = false; };
  }, [safeStoragePath, safePosterPath, safeCaptionsPath, reloadKey, requested]);

  // زرار التحميل/إعادة المحاولة بيختفي مع تغيير الحالة؛ التركيز يكمل
  // على الفيديو أو رسالة الحالة بدل ما يقع على body.
  useEffect(() => {
    if (!focusWantedRef.current) return;
    if (status === 'ready') { focusWantedRef.current = false; videoRef.current?.focus({ preventScroll: true }); }
    else if (status === 'error' || status === 'loading') statusRef.current?.focus({ preventScroll: true });
    if (status === 'error') focusWantedRef.current = false;
  }, [status, videoUrl]);

  // الرابط الموقّع عمره ساعة: لو الفيديو واقف قبل ما يخلص، نجدّده بهدوء
  // بدل ما يفشل عند التشغيل؛ ولو شغال ما نقطعش عليه.
  useEffect(() => {
    if (status !== 'ready') return;
    const timer = window.setTimeout(() => {
      if (!videoRef.current || videoRef.current.paused) { resumeTimeRef.current = videoRef.current?.currentTime || 0; resumeFocusRef.current = document.activeElement === videoRef.current; focusWantedRef.current = resumeFocusRef.current; setReloadKey((key) => key + 1); }
    }, 55 * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [status, videoUrl]);

  return (
    <div className={`overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[#071923] ${className}`}>
      {status === 'ready' && videoUrl ? (
        <video
          ref={videoRef}
          key={videoUrl}
          onError={() => { resumeTimeRef.current = videoRef.current?.currentTime || resumeTimeRef.current; resumeFocusRef.current = document.activeElement === videoRef.current; focusWantedRef.current = resumeFocusRef.current; setStatus('error'); }}
          onLoadedMetadata={(event) => { if (resumeTimeRef.current > 0 && Number.isFinite(event.currentTarget.duration)) { event.currentTarget.currentTime = Math.min(resumeTimeRef.current, Math.max(0, event.currentTarget.duration - 0.25)); resumeTimeRef.current = 0; } if (resumeFocusRef.current) { resumeFocusRef.current = false; event.currentTarget.focus({ preventScroll: true }); } }}
          src={videoUrl}
          poster={posterUrl}
          controls
          controlsList="nodownload"
          playsInline
          disablePictureInPicture
          preload="none"
          data-nekbaar-video="true"
          onPause={() => {
            // لو الرابط عدى عمره الآمن وهو شغال، التجديد يستنى الإيقاف
            // بدل ما يقطع التشغيل أو يسيب الرابط منتهي عند الاستئناف.
            if (Date.now() - signedAtRef.current > 55 * 60 * 1000) { resumeTimeRef.current = videoRef.current?.currentTime || 0; resumeFocusRef.current = document.activeElement === videoRef.current; focusWantedRef.current = resumeFocusRef.current; setReloadKey((key) => key + 1); }
          }}
          onPlay={(event) => {
            // فيديو واحد بس يشتغل في المرة: الباقي يقف بهدوء.
            document
              .querySelectorAll<HTMLMediaElement>('video, audio')
              .forEach((other) => {
                if (other !== event.currentTarget && !other.paused) other.pause();
              });
            if ('speechSynthesis' in window) window.speechSynthesis.cancel();
          }}
          className="aspect-video w-full bg-black object-contain"
          aria-label={title?.trim() ? title.slice(0, 160) : (isEn ? 'Family video' : 'فيديو للأسرة')}
        >
          {captionsUrl && (
            <track
              kind="captions"
              src={captionsUrl}
              srcLang={captionsLanguage || language}
              label={(captionsLanguage || language) === 'en' ? 'English captions' : 'ترجمة عربية'}
              default={(captionsLanguage || language) === language}
            />
          )}
        </video>
      ) : (
        <div ref={statusRef} tabIndex={-1} className="grid aspect-video min-h-[224px] place-items-center bg-gradient-to-br from-[#102C38] via-[#123A46] to-[#1B5360] px-4 py-5 text-center text-white">
          <div className="max-w-sm">
            {status === 'loading' ? <LoaderCircle aria-hidden="true" className="mx-auto animate-spin motion-reduce:animate-none text-teal-200" size={30} /> : status === 'error' ? <ShieldCheck aria-hidden="true" className="mx-auto text-amber-200" size={30} /> : <Film aria-hidden="true" className="mx-auto text-teal-200" size={32} />}
            <p role="status" className="mt-3 text-sm font-extrabold leading-6">
              {status === 'loading' ? (isEn ? 'Preparing the video…' : 'بنجهّز الفيديو…') : status === 'error' ? (isEn ? 'This video is not available yet — nothing is lost, please check back later.' : 'الفيديو ده لسه مش متاح دلوقتي — مفيش حاجة ضاعت، جرّبوا بعد شوية.') : safeStoragePath && !requested ? (isEn ? 'Tap to load this video.' : 'دوسوا عشان تحمّلوا الفيديو ده.') : (isEn ? 'A cosy spot waiting for its video.' : 'مكان هادي مستني الفيديو بتاعه.')}
            </p>
            <p className="mt-1 text-[11px] leading-5 text-white/65">{isEn ? 'Videos appear here after they are uploaded to Nekbaar and reviewed.' : 'الفيديوهات هتظهر هنا بعد رفعها على نكبر ومراجعتها.'}</p>
            {safeStoragePath && !requested && status !== 'loading' && (
              <button type="button" onClick={() => { focusWantedRef.current = true; setRequestedPath(safeStoragePath); }} className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-300 px-4 py-2 text-xs font-black text-[#06242A] motion-safe:transition-colors hover:bg-teal-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200">
                {isEn ? '▶ Load video' : '▶ حمّلوا الفيديو'}
              </button>
            )}
            {status === 'error' && safeStoragePath && requested && (
              <button type="button" onClick={() => { focusWantedRef.current = true; setReloadKey((key) => key + 1); }} className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-300 px-4 py-2 text-xs font-black text-[#06242A] motion-safe:transition-colors hover:bg-teal-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200">
                {isEn ? 'Try again' : 'حاولوا تاني'}
              </button>
            )}
          </div>
        </div>
      )}
      <div className="flex items-center gap-2 border-t border-white/10 bg-[#0B2530] px-3 py-2 text-[11px] font-bold text-teal-100"><ShieldCheck aria-hidden="true" size={13}/><span>{status === 'ready' ? (isEn ? 'Videos on Nekbaar' : 'فيديوهات على نكبر') : (isEn ? 'Nekbaar video space' : 'مساحة فيديوهات نكبر')}</span></div>
    </div>
  );
};
