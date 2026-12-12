import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpLeft, ArrowUpRight, Film, Play } from 'lucide-react';
import { supabaseClient } from '../services/supabaseService';
import { InternalVideoPlayer } from './InternalVideoPlayer';

type FeedAsset = {
  id: string;
  asset_code: string;
  title: string;
  description: string | null;
  category: string;
  storage_path: string;
  poster_path: string | null;
  created_at: string;
};

type InternalVideoFeedProps = { language?: 'ar' | 'en'; limit?: number; onOpenLibrary?: () => void };

export const InternalVideoFeed: React.FC<InternalVideoFeedProps> = ({ language = 'ar', limit = 6, onOpenLibrary }) => {
  const en = language === 'en';
  const [items, setItems] = useState<FeedAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const statusRef = useRef<HTMLDivElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const focusWantedRef = useRef(false);
  const itemsRef = useRef<FeedAsset[]>([]);
  itemsRef.current = items;
  const safeLimit = Math.min(12, Math.max(1, Math.floor(limit) || 6));

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!supabaseClient) {
        if (active) { setError(en ? 'Media is not available right now.' : 'الميديا مش متاحة دلوقتي.'); setLoading(false); }
        return;
      }
      if (!itemsRef.current.length) setLoading(true);
      try {
      const { data, error: queryError } = await supabaseClient
        .from('media_assets')
        .select('id,asset_code,title,description,category,storage_path,poster_path,created_at')
        .eq('media_type', 'video')
        .eq('approval_status', 'approved')
        .eq('visibility', 'public')
        .order('created_at', { ascending: false })
        .limit(safeLimit);
      if (!active) return;
      if (queryError) setError(en ? 'Videos could not be loaded right now. Please try again later.' : 'مش قادرين نحمّل الفيديوهات دلوقتي. حاولوا مرة تانية بعد شوية.');
      else {
        const seen = new Set<string>();
        const safeItems = ((Array.isArray(data) ? data : []) as FeedAsset[]).slice(0, 50).filter((item) => {
          const safePath = (path: unknown) => typeof path === 'string' && path.length > 0 && path.length <= 512 && !path.startsWith('/') && !path.includes('..') && !path.includes('://');
          if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 160 || !safePath(item.storage_path) || (item.poster_path !== null && item.poster_path !== undefined && !safePath(item.poster_path)) || seen.has(item.id) || seen.has(item.storage_path)) return false;
          seen.add(item.id); seen.add(item.storage_path);
          return true;
        }).map((item) => ({
          ...item,
          title: typeof item.title === 'string' && item.title.trim() ? item.title.slice(0, 160) : (en ? 'Family video' : 'فيديو للأسرة'),
          description: typeof item.description === 'string' ? item.description.slice(0, 400) : null,
          category: typeof item.category === 'string' ? item.category.slice(0, 80) : '',
        }));
        setItems(safeItems);
        setError('');
      }
      } catch {
        if (active) setError(en ? 'Videos could not be loaded right now. Please try again later.' : 'مش قادرين نحمّل الفيديوهات دلوقتي. حاولوا مرة تانية بعد شوية.');
      }
      if (active) setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [en, safeLimit, reloadKey]);

  useEffect(() => {
    if (!focusWantedRef.current) return;
    if (loading || error) statusRef.current?.focus({ preventScroll: true });
    else {
      focusWantedRef.current = false;
      // نجاح فاضي كمان له مكان للتركيز، بدل ما يفضل طلب التركيز معلّق
      // ويسرق التركيز في تحميل جاي مالوش علاقة بدوسة المستخدم.
      (resultsRef.current || statusRef.current)?.focus({ preventScroll: true });
    }
  }, [loading, error, items.length]);

  if (loading && !items.length) return <div ref={statusRef} tabIndex={-1} role="status" aria-busy="true" aria-label={en ? 'Loading videos' : 'جارٍ تحميل الفيديوهات'} className="grid grid-cols-1 gap-3 sm:grid-cols-2">{Array.from({length: Math.min(safeLimit, 2)}).map((_, i) => <div key={i} aria-hidden="true" className="aspect-video animate-pulse motion-reduce:animate-none rounded-2xl bg-white/10"/>)}</div>;
  if (error && !items.length) return (
    <div ref={statusRef} tabIndex={-1} role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-3">
      <p className="min-w-0 flex-1 text-xs leading-5 text-white/75">{error}</p>
      <button type="button" onClick={() => { focusWantedRef.current = true; setReloadKey((key) => key + 1); }} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-teal-300 px-4 py-2 text-xs font-black text-[#06242A] motion-safe:transition-colors hover:bg-teal-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200">
        {en ? 'Try again' : 'حاولوا تاني'}
      </button>
    </div>
  );
  if (!items.length) return (
    <div ref={statusRef} tabIndex={-1} role="status" className="relative isolate overflow-hidden rounded-2xl border border-white/15 bg-[#0B2530] p-4 text-white sm:p-5">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[#06151D] via-[#08232D]/90 to-[#0B2530]/65" />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-md">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-black text-teal-100"><Film aria-hidden="true" size={12}/>{en ? 'FAMILY VIDEO SPACE' : 'مساحة فيديوهات الأسرة'}</span>
          <p className="mt-2 text-sm font-black">{en ? 'Welcome — no videos here just yet' : 'أهلاً بيكم — لسه مفيش فيديوهات هنا'}</p>
          <p className="mt-1 text-[11px] leading-5 text-white/75">{en ? 'Have a look through the media library in the meantime.' : 'شوفوا مكتبة الميديا على ما الفيديوهات تتوفر هنا.'}</p>
        </div>
        {onOpenLibrary && (
          <button type="button" onClick={onOpenLibrary} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-300 px-4 py-2 text-xs font-black text-[#06242A] motion-safe:transition-colors hover:bg-teal-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200">
            <Play aria-hidden="true" size={14}/>{en ? 'Open the media library' : 'افتحوا مكتبة الميديا'} {en ? <ArrowUpRight aria-hidden="true" size={14}/> : <ArrowUpLeft aria-hidden="true" size={14}/>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-3">
          <p className="min-w-0 flex-1 text-xs leading-5 text-white/75">{error}</p>
          <button type="button" onClick={() => { focusWantedRef.current = true; setReloadKey((key) => key + 1); }} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-teal-300 px-4 py-2 text-xs font-black text-[#06242A] motion-safe:transition-colors hover:bg-teal-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200">{en ? 'Try again' : 'حاولوا تاني'}</button>
        </div>
      )}
    <div ref={resultsRef} tabIndex={-1} role="group" aria-label={en ? 'Videos' : 'الفيديوهات'} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <article key={item.id} className="min-w-0 overflow-hidden rounded-2xl border border-white/15 bg-[#0B2530]/80 p-2.5">
          <InternalVideoPlayer storagePath={item.storage_path} posterPath={item.poster_path} title={item.title} language={language}/>
          <div className="px-1 pb-1 pt-3">
            <h3 className="break-words text-sm font-extrabold leading-6 text-white">{item.title}</h3>
            {item.description && <p className="mt-1 break-words text-[11px] leading-5 text-white/65">{item.description}</p>}
            <span className="mt-2 inline-block max-w-full break-words rounded-full bg-white/10 px-2 py-1 text-[11px] font-bold text-teal-100">{{ parenting: en ? 'Parenting' : 'تربية ورعاية', health: en ? 'Health & nutrition' : 'الصحة والتغذية', learning: en ? 'Learning & play' : 'التعلّم واللعب', services: en ? 'Partner services' : 'خدمات الشركاء', promotions: en ? 'Partner updates' : 'جديد الشركاء' }[item.category] || (en ? 'Family videos' : 'فيديوهات الأسرة')}</span>
          </div>
        </article>
      ))}
    </div>
    </div>
  );
};
