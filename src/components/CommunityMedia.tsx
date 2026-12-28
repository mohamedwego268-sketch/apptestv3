import React, { useEffect, useRef, useState } from 'react';
import {
  communityMediaErrorMessage,
  formatMediaTime,
  validateCommunityMediaFile,
  voiceWaveBars,
  type CommunityLocalMedia,
  type CommunityMediaKind,
} from '../domain/communityMedia';

// وسائط مجتمع محلية للمعاينة فقط: الملف بيظهر من الجهاز بـ object URL،
// ومفيش رفع لخادم ولا حفظ في التخزين. المالك مسؤول عن revoke عند الاستبدال/الإزالة.

export const createLocalCommunityMedia = (
  blob: Blob,
  kind: CommunityMediaKind,
  name: string,
  durationSec?: number,
): CommunityLocalMedia => ({
  id: `local-media-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
  kind,
  url: URL.createObjectURL(blob),
  name: String(name || '').slice(0, 80),
  size: blob.size,
  durationSec,
});

export const revokeLocalCommunityMedia = (media?: CommunityLocalMedia | null) => {
  if (media?.url.startsWith('blob:')) URL.revokeObjectURL(media.url);
};

export const CommunityVoicePlayer: React.FC<{
  media: CommunityLocalMedia;
  isEn: boolean;
  compact?: boolean;
  autoPlay?: boolean;
  onEnded?: () => void;
  onPlayingChange?: (playing: boolean) => void;
}> = ({ media, isEn, compact = false, autoPlay = false, onEnded, onPlayingChange }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(media.durationSec || 0);
  const bars = voiceWaveBars(media.id, compact ? 22 : 30);
  const progress = duration > 0 ? Math.min(1, current / duration) : 0;

  useEffect(() => {
    setPlaying(false);
    setCurrent(0);
    setDuration(media.durationSec || 0);
    onPlayingChange?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [media.id]);

  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try { await audio.play(); } catch { setPlaying(false); onPlayingChange?.(false); }
    } else {
      audio.pause();
    }
  };

  return (
    <div data-testid="community-voice-player" className={`flex min-w-0 max-w-full items-center gap-2.5 rounded-2xl border border-teal-600/25 bg-teal-50/90 dark:border-[#1E3646] dark:bg-[#10222b] ${compact ? 'p-2' : 'p-3'}`}>
      <audio
        ref={audioRef}
        src={media.url}
        preload="metadata"
        autoPlay={autoPlay}
        onLoadedMetadata={(event) => {
          const value = event.currentTarget.duration;
          if (Number.isFinite(value) && value > 0) setDuration(value);
        }}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onPlay={() => { setPlaying(true); onPlayingChange?.(true); }}
        onPause={() => { setPlaying(false); onPlayingChange?.(false); }}
        onEnded={() => { setPlaying(false); setCurrent(0); onPlayingChange?.(false); onEnded?.(); }}
      />
      <button type="button" onClick={toggle}
        aria-label={playing ? (isEn ? 'Pause voice note' : 'إيقاف الفويس نوت') : (isEn ? 'Play voice note' : 'تشغيل الفويس نوت')}
        className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full bg-[#0d9488] text-base font-black text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e]">
        <span aria-hidden="true">{playing ? '⏸' : '▶'}</span>
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex h-9 items-center gap-[2px]" aria-hidden="true">
          {bars.map((height, index) => (
            <span key={index} style={{ height: `${height}%` }}
              className={`w-[3px] shrink-0 rounded-full ${index / bars.length <= progress ? 'bg-[#e86a3d]' : 'bg-[#0d9488]/45'}`} />
          ))}
        </div>
        <input type="range" min={0} max={Math.max(1, duration)} step={0.1} value={Math.min(current, duration || current)}
          aria-label={isEn ? 'Voice note progress' : 'تقدم الفويس نوت'}
          onChange={(event) => {
            const value = Number(event.target.value);
            setCurrent(value);
            if (audioRef.current) audioRef.current.currentTime = value;
          }}
          className="h-11 w-full accent-[#0d9488]" />
      </div>
      <span dir="ltr" className="shrink-0 text-[11px] font-extrabold tabular-nums text-teal-900 dark:text-[#99f6e4]">
        {formatMediaTime(current)} / {formatMediaTime(duration)}
      </span>
    </div>
  );
};

export const CommunityMediaPreview: React.FC<{
  media: CommunityLocalMedia;
  isEn: boolean;
  story?: boolean;
  onVideoEnded?: () => void;
  onPlayingChange?: (playing: boolean) => void;
}> = ({ media, isEn, story = false, onVideoEnded, onPlayingChange }) => {
  if (media.kind === 'audio') {
    return <CommunityVoicePlayer media={media} isEn={isEn} compact={story}
      onEnded={onVideoEnded} onPlayingChange={onPlayingChange} />;
  }
  if (media.kind === 'video') {
    return (
      <video data-testid="community-local-video" src={media.url} controls playsInline preload="metadata"
        aria-label={isEn ? 'Local preview video' : 'فيديو معاينة محلي'}
        onPlay={() => onPlayingChange?.(true)}
        onPause={() => onPlayingChange?.(false)}
        onEnded={() => { onPlayingChange?.(false); onVideoEnded?.(); }}
        className={story
          ? 'absolute inset-0 h-full w-full object-cover'
          : 'aspect-video w-full max-w-full rounded-2xl bg-[#0B131A] object-contain'} />
    );
  }
  return (
    <img data-testid="community-local-image" src={media.url} alt={isEn ? 'Local preview image' : 'صورة معاينة محلية'}
      className={story
        ? 'absolute inset-0 h-full w-full object-cover'
        : 'aspect-[4/3] w-full max-w-full rounded-2xl bg-[#0B131A] object-cover'} />
  );
};

interface CommunityMediaPickerProps {
  isEn: boolean;
  media: CommunityLocalMedia | null;
  onChange: (media: CommunityLocalMedia | null) => void;
  onError: (message: string) => void;
  allowed?: CommunityMediaKind[];
  story?: boolean;
}

export const CommunityMediaPicker: React.FC<CommunityMediaPickerProps> = ({
  isEn, media, onChange, onError, allowed = ['image', 'video', 'audio'], story = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const stopTimerRef = useRef<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordError, setRecordError] = useState('');

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (stopTimerRef.current) window.clearInterval(stopTimerRef.current);
    stopTimerRef.current = null;
  };

  useEffect(() => () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
    stopTracks();
  }, []);

  const replaceMedia = (next: CommunityLocalMedia | null) => {
    if (media && media.id !== next?.id) revokeLocalCommunityMedia(media);
    onChange(next);
  };

  const chooseFile = (file?: File | null) => {
    if (!file) return;
    const validation = validateCommunityMediaFile(file, allowed);
    if (!validation.ok) {
      onError(communityMediaErrorMessage(validation, isEn));
      return;
    }
    replaceMedia(createLocalCommunityMedia(file, validation.kind, file.name));
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
  };

  const startRecording = async () => {
    setRecordError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      const message = isEn
        ? 'Voice recording is not available in this browser — you can choose an audio file instead.'
        : 'تسجيل الصوت مش متاح في المتصفح ده — تقدروا تختاروا ملف صوت بدل كده.';
      setRecordError(message);
      onError(message);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        stopTracks();
        setRecording(false);
        setRecordSeconds(0);
        if (!blob.size) {
          const message = isEn ? 'No voice was recorded — please try again.' : 'ما اتسجلش صوت — جرّبوا تاني.';
          setRecordError(message);
          onError(message);
          return;
        }
        replaceMedia(createLocalCommunityMedia(blob, 'audio',
          isEn ? 'Voice note' : 'فويس نوت', durationSec));
      };
      startedAtRef.current = Date.now();
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      stopTimerRef.current = window.setInterval(() => {
        const seconds = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setRecordSeconds(seconds);
        if (seconds >= 60) stopRecording();
      }, 250);
    } catch {
      stopTracks();
      setRecording(false);
      const message = isEn
        ? 'Microphone permission was not granted — you can choose an audio file instead.'
        : 'إذن المايك ما اتوافقش عليه — تقدروا تختاروا ملف صوت بدل كده.';
      setRecordError(message);
      onError(message);
    }
  };

  const accept = allowed.map((kind) => `${kind}/*`).join(',');

  return (
    <div data-testid={story ? 'community-story-media-picker' : 'community-post-media-picker'}
      className="min-w-0 max-w-full space-y-2.5 rounded-2xl border border-teal-600/25 bg-teal-50/70 p-3 dark:border-[#1E3646] dark:bg-[#10222b]">
      <div>
        <p className="text-xs font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
          {story
            ? (isEn ? '📱 Story media · 9:16 (1080×1920)' : '📱 وسائط الحالة · 9:16 (1080×1920)')
            : (isEn ? '🖼️ Add a photo, video, or voice note' : '🖼️ ضيفوا صورة أو فيديو أو فويس نوت')}
        </p>
        <p className="mt-1 text-[11px] font-semibold leading-relaxed text-[var(--color-muted)] dark:text-[#94A3B8]">
          {isEn
            ? 'Local preview only: the file stays on this device and is not uploaded or published. Please do not choose a child’s sensitive photo, school, exact location, or contact details.'
            : 'معاينة محلية بس: الملف بيبقى على الجهاز ومش بيترفع ولا بيتنشر. بلاش صورة طفل حساسة أو مدرسة أو موقع دقيق أو بيانات تواصل.'}
        </p>
      </div>

      <input ref={inputRef} type="file" accept={accept} className="sr-only"
        aria-label={isEn ? 'Choose local media' : 'اختيار وسائط محلية'}
        onChange={(event) => {
          chooseFile(event.target.files?.[0]);
          event.target.value = '';
        }} />

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => inputRef.current?.click()}
          className="min-h-11 rounded-xl bg-[#0d9488] px-3.5 py-2 text-xs font-extrabold text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e]">
          {isEn ? 'Choose from device' : 'اختيار من الجهاز'}
        </button>
        {allowed.includes('audio') && (
          <button type="button" onClick={recording ? stopRecording : startRecording} aria-pressed={recording}
            className={`min-h-11 rounded-xl px-3.5 py-2 text-xs font-extrabold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] ${recording ? 'bg-[#e86a3d] text-white' : 'border border-[#0d9488]/40 bg-white/80 text-teal-900 dark:bg-[#142430] dark:text-[#99f6e4]'}`}>
            {recording
              ? `⏹ ${isEn ? 'Stop' : 'إيقاف'} · ${formatMediaTime(recordSeconds)} / 1:00`
              : `🎙️ ${isEn ? 'Record voice note' : 'تسجيل فويس نوت'}`}
          </button>
        )}
        {media && (
          <button type="button" onClick={() => replaceMedia(null)}
            className="min-h-11 rounded-xl border border-red-300 bg-white/80 px-3.5 py-2 text-xs font-extrabold text-red-800 dark:border-red-900 dark:bg-[#142430] dark:text-red-200 cursor-pointer">
            {isEn ? 'Remove media' : 'إزالة الوسائط'}
          </button>
        )}
      </div>

      {recordError && (
        <p role="status" className="rounded-xl bg-orange-50 px-3 py-2 text-[11px] font-extrabold leading-relaxed text-orange-900 dark:bg-[#29251D] dark:text-[#FDBA74]">
          {recordError}
        </p>
      )}

      {media && (
        <div className={story
          ? 'relative mx-auto aspect-[9/16] max-h-[420px] w-full max-w-[236px] overflow-hidden rounded-[24px] bg-[#0B131A] shadow-lg'
          : 'min-w-0 max-w-full space-y-1.5'}>
          {story && media.kind !== 'audio' ? (
            <>
              <CommunityMediaPreview media={media} isEn={isEn} story />
              <span className="absolute inset-x-3 top-[max(12px,env(safe-area-inset-top))] rounded-full bg-black/55 px-3 py-1 text-center text-[11px] font-extrabold text-white">
                {isEn ? '9:16 preview · safe fill' : 'معاينة 9:16 · ملء آمن'}
              </span>
            </>
          ) : (
            <CommunityMediaPreview media={media} isEn={isEn} />
          )}
          {story && media.kind === 'audio' && (
            <div className="absolute inset-x-3 bottom-[max(16px,env(safe-area-inset-bottom))]">
              <CommunityVoicePlayer media={media} isEn={isEn} compact />
            </div>
          )}
          {!story && (
            <p className="break-words text-[11px] font-bold text-[var(--color-muted)] dark:text-[#94A3B8]">
              {media.name || (isEn ? 'Local media' : 'وسائط محلية')} · {isEn ? 'on this device only' : 'على الجهاز بس'}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
