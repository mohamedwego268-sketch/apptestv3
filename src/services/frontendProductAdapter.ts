/**
 * Nekbaar — Frontend Product Adapter
 * Isolates realistic demo data and provides clean, real-time-ready contracts
 * for Community, Internal Chat, Media Reels, and In-App AI Assistant when
 * backend/cloud endpoints are not connected.
 */

export interface ProductAdapterStatus {
  feature: 'community' | 'chat' | 'media' | 'assistant';
  mode: 'demo_adapter' | 'cloud_connected';
  realtimeReady: boolean;
}

export const FRONTEND_PRODUCT_ADAPTER_STATUS: Record<
  ProductAdapterStatus['feature'],
  ProductAdapterStatus
> = {
  community: {
    feature: 'community',
    mode: 'demo_adapter',
    realtimeReady: false,
  },
  chat: {
    feature: 'chat',
    mode: 'demo_adapter',
    realtimeReady: false,
  },
  media: {
    feature: 'media',
    mode: 'demo_adapter',
    realtimeReady: false,
  },
  assistant: {
    feature: 'assistant',
    mode: 'demo_adapter',
    realtimeReady: false,
  },
};

// معرفات ثابتة للفلتر: تغيير نص عربي/إنجليزي ما يكسرش المطابقة.
export const REEL_TOPIC_FILTERS = [
  { id: 'all', labelAr: 'كل المحتوى', labelEn: 'All Reels' },
  { id: 'behavior', labelAr: 'السلوك والمشاعر', labelEn: 'Behavior & Emotions' },
  { id: 'activities', labelAr: 'أنشطة ومهارات', labelEn: 'Play & Montessori' },
  { id: 'sleep', labelAr: 'النوم والروتين', labelEn: 'Sleep & Routine' },
  { id: 'nutrition', labelAr: 'تغذية الطفل', labelEn: 'Child Nutrition' },
] as const;

export type ReelTopicFilterId = (typeof REEL_TOPIC_FILTERS)[number]['id'];

export const isReelTopicFilterId = (value: unknown): value is ReelTopicFilterId =>
  REEL_TOPIC_FILTERS.some((filter) => filter.id === value);

// فلتر الميديا بس: معرف ثابت، وقائمة محدودة من غير تكرار لنفس المقطع.
export function filterReelsByTopic<T extends { id: string; categoryId: Exclude<ReelTopicFilterId, 'all'> }>(
  reels: readonly T[],
  filter: ReelTopicFilterId,
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  // فحص محدود، بس التكرار/البيانات الناقصة ما تحجز مكان نتائج صحيحة بعده.
  for (const reel of (Array.isArray(reels) ? reels : []).slice(0, 500)) {
    const id = typeof reel?.id === 'string' ? reel.id.trim() : '';
    if (!id || id.length > 160 || seen.has(id) || !isReelTopicFilterId(reel.categoryId) || (reel.categoryId as string) === 'all') continue;
    // التكرار يتحجز بس لما يدخل النتيجة فعلًا: نسخة بتصنيف تاني
    // ما تحجبش النسخة المطابقة للفلتر الحالي.
    if (filter === 'all' || reel.categoryId === filter) { seen.add(id); result.push(reel); }
    if (result.length >= 100) break;
  }
  return result;
}
