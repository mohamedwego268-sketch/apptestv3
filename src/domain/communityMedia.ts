// وسائط مجتمع الأهل في المعاينة: محلية على الجهاز فقط، بلا رفع لخادم.
// الحدود دي قبل إنشاء object URL عشان ملف ضخم/نوع غلط ما يدخلش أصلًا.

export type CommunityMediaKind = 'image' | 'video' | 'audio';

export interface CommunityLocalMedia {
  id: string;
  kind: CommunityMediaKind;
  /** object URL محلي للجلسة — لا يُحفظ في التخزين ولا يُرسل لأي مكان. */
  url: string;
  name: string;
  size: number;
  durationSec?: number;
}

export const COMMUNITY_MEDIA_LIMITS: Record<CommunityMediaKind, number> = {
  image: 8 * 1024 * 1024,
  video: 40 * 1024 * 1024,
  audio: 12 * 1024 * 1024,
};

const EXTENSIONS: Record<CommunityMediaKind, string[]> = {
  image: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'heic', 'heif'],
  video: ['mp4', 'webm', 'mov', 'm4v'],
  audio: ['mp3', 'm4a', 'aac', 'ogg', 'opus', 'wav', 'webm'],
};

export const communityMediaKind = (file: { type?: string; name?: string }): CommunityMediaKind | null => {
  const type = String(file.type || '').toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('video/')) return 'video';
  if (type.startsWith('audio/')) return 'audio';
  const ext = String(file.name || '').split('.').pop()?.toLowerCase() || '';
  // webm ممكن صوت أو فيديو؛ من غير MIME واضح نرفضه بدل التخمين.
  if (ext === 'webm') return null;
  return (Object.keys(EXTENSIONS) as CommunityMediaKind[])
    .find((kind) => EXTENSIONS[kind].includes(ext)) || null;
};

export type CommunityMediaValidation =
  | { ok: true; kind: CommunityMediaKind }
  | { ok: false; reason: 'type' | 'size' | 'empty'; kind?: CommunityMediaKind };

export const validateCommunityMediaFile = (
  file: { type?: string; name?: string; size?: number },
  allowed: CommunityMediaKind[] = ['image', 'video', 'audio'],
): CommunityMediaValidation => {
  const kind = communityMediaKind(file);
  if (!kind || !allowed.includes(kind)) return { ok: false, reason: 'type', kind: kind || undefined };
  if (!file.size || file.size <= 0) return { ok: false, reason: 'empty', kind };
  if (file.size > COMMUNITY_MEDIA_LIMITS[kind]) return { ok: false, reason: 'size', kind };
  return { ok: true, kind };
};

export const communityMediaErrorMessage = (
  validation: Extract<CommunityMediaValidation, { ok: false }>,
  isEn: boolean,
): string => {
  if (validation.reason === 'size' && validation.kind) {
    const mb = Math.round(COMMUNITY_MEDIA_LIMITS[validation.kind] / (1024 * 1024));
    return isEn
      ? `That file is too large for this local preview (max ${mb} MB).`
      : `الملف أكبر من حد المعاينة المحلية (${mb} ميجا كحد أقصى).`;
  }
  if (validation.reason === 'empty') {
    return isEn ? 'That file looks empty — please choose another.' : 'الملف شكله فاضي — اختاروا ملف تاني.';
  }
  return isEn
    ? 'Please choose an image, video, or voice-note file.'
    : 'اختاروا صورة أو فيديو أو ملف فويس نوت.';
};

/** موجة صوت ثابتة الشكل من معرف الملف — عرض بصري فقط، مش تحليل صوت. */
export const voiceWaveBars = (seed: string, count = 28): number[] => {
  let hash = 2166136261;
  const source = String(seed || 'nekbaar-voice');
  for (let i = 0; i < source.length; i += 1) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Array.from({ length: Math.max(8, Math.min(48, count)) }, (_, index) => {
    hash = Math.imul(hash ^ (index + 1), 16777619);
    return 22 + (Math.abs(hash) % 68);
  });
};

export const formatMediaTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/** مدة الحالة: صورة/نص 6 ثوانٍ، فويس بحد أقصى 30، فيديو بحد أقصى 60. */
export const storyDurationMs = (kind: CommunityMediaKind | 'text', durationSec?: number): number => {
  if (kind === 'audio') return Math.min(30, Math.max(5, durationSec || 10)) * 1000;
  if (kind === 'video') return Math.min(60, Math.max(5, durationSec || 15)) * 1000;
  return 6000;
};

export const nextStoryIndex = (current: number, total: number, direction: 1 | -1): number => {
  if (total <= 0) return -1;
  return (current + direction + total) % total;
};
