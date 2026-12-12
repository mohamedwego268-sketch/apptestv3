import React, { useRef, useState } from 'react';
import { NEKBAAR_AGENT_IMAGE } from '../assets/nekbaarAgentImage';
import { NEKBAAR_AGENT_MOTHER_IMAGE } from '../assets/nekbaarAgentMotherImage';

/**
 * مين بيكلم المساعد — بيبدّل الشخصية:
 * mother = النسائية المرجانية بفيونكة تيل، والباقي (father/child/neutral)
 * = الشخصية التيل الأصلية. الافتراضي neutral عشان البداية تفضل محايدة.
 */
export type NekbaarAgentProfile = 'mother' | 'father' | 'child' | 'neutral';

/** حالة بصرية للمساعد: ترحيب / تفكير / احتفال / هادي. */
export type NekbaarAgentMood = 'idle' | 'welcome' | 'thinking' | 'celebrate';

export interface NekbaarAgentAvatarProps {
  /** الحجم بالبكسل — واضح من 24 لحد 48، ويكبر للترحيب. */
  size?: number;
  className?: string;
  /** face: قص قريب للوش للأيقونات الصغيرة. full: الشخصية أوضح للترحيب. */
  variant?: 'face' | 'full';
  /** شخصية الأم المرجانية لما profile=mother، والأصلية التيل لغيرها. */
  profile?: NekbaarAgentProfile;
  /** حالة الحركة البصرية (ترحيب/تفكير/احتفال). */
  mood?: NekbaarAgentMood;
  /**
   * حيّ: ميلان 3D خفيف مع المؤشر/اللمس + تنفس وطفو هادئ.
   * للهيدر والترحيب بس، مش للأيقونات الصغيرة.
   */
  lively?: boolean;
  /** إيقاف الحركة من إعداد المستخدم — بيوقف الميلان والأنيميشن كله. */
  motionEnabled?: boolean;
  /** هالة من هوية نكبر: تيل للأصلية، ومرجاني دافي للأم. */
  halo?: boolean;
  /**
   * زخرفي افتراضيًا لأن جنبه دايمًا نص/aria-label بيقول «مساعد نكبر».
   * مرّر alt بس لو الأفاتار لوحده من غير نص.
   */
  alt?: string;
  eager?: boolean;
}

/**
 * قص كل شخصية مضبوط بحيث الهوائيات والفيونكة (للأم) والكوفية يفضلوا
 * جوه الدايرة حتى في الأحجام الصغيرة، والجسم المرجاني يبان بوضوح.
 */
const CROP: Record<'mother' | 'original', Record<'face' | 'full', { scale: number; origin: string }>> = {
  mother: {
    face: { scale: 1.38, origin: '49% 36%' },
    full: { scale: 1.05, origin: '50% 42%' },
  },
  original: {
    face: { scale: 1.45, origin: '50% 38%' },
    full: { scale: 1.05, origin: '50% 42%' },
  },
};

/** حركات CSS بس، من غير مكتبات — وكلها بتقف مع prefers-reduced-motion. */
const AGENT_KEYFRAMES = `
@keyframes nk-agent-breath { 0%,100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-2.5%) scale(1.025); } }
@keyframes nk-agent-sway { 0%,100% { transform: rotate(-2deg) translateY(0); } 50% { transform: rotate(2deg) translateY(-1.5%); } }
@keyframes nk-agent-celebrate { 0%,100% { transform: translateY(0) scale(1); } 30% { transform: translateY(-6%) scale(1.04) rotate(-2deg); } 60% { transform: translateY(-2%) scale(1.02) rotate(2deg); } }
@keyframes nk-agent-float-up { 0% { opacity: 0; transform: translateY(30%) scale(.6) rotate(-8deg); } 25% { opacity: 1; } 100% { opacity: 0; transform: translateY(-130%) scale(1.05) rotate(10deg); } }
@keyframes nk-agent-twinkle { 0%,100% { opacity: .15; transform: scale(.7) rotate(0deg); } 50% { opacity: 1; transform: scale(1.15) rotate(20deg); } }
@keyframes nk-agent-dot { 0%,60%,100% { transform: translateY(0); opacity: .45; } 30% { transform: translateY(-35%); opacity: 1; } }
@keyframes nk-agent-halo { 0%,100% { opacity: .45; transform: scale(1); } 50% { opacity: .9; transform: scale(1.06); } }
.nk-agent-still, .nk-agent-still * { animation: none !important; transition: none !important; }
@media (prefers-reduced-motion: reduce) {
  .nk-agent-motion, .nk-agent-motion * { animation: none !important; transition: none !important; }
}
`;

/**
 * أفاتار مساعد نكبر الموحد — نفس الشخصيتين في كل مكان، والتبديل بينهم
 * crossfade ناعم مع scale خفيف. الأم مرجانية بهالة دافية، والباقي تيل.
 * الهالة بترقّ في الأحجام الصغيرة عشان ما تاكلش الوش.
 */
export const NekbaarAgentAvatar: React.FC<NekbaarAgentAvatarProps> = ({
  size = 40,
  className = '',
  variant = 'face',
  profile = 'neutral',
  mood = 'idle',
  lively = false,
  motionEnabled = true,
  halo = true,
  alt,
  eager = false,
}) => {
  const isMother = profile === 'mother';
  const animated = motionEnabled && (lively || mood !== 'idle');
  const showDecor = size >= 44 && mood !== 'idle';

  // ميلان 3D خفيف بيتبع المؤشر/اللمس — طبقات: ميلان بره، تنفس جوه، لمعة فوق.
  const [tilt, setTilt] = useState<{ x: number; y: number } | null>(null);
  const frameRef = useRef<number | null>(null);

  const onPointerMove = (event: React.PointerEvent<HTMLSpanElement>) => {
    if (!lively || !motionEnabled) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() =>
      setTilt({ x: Math.max(-10, Math.min(10, -py * 16)), y: Math.max(-12, Math.min(12, px * 18)) }),
    );
  };
  const resetTilt = () => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    setTilt(null);
  };

  const haloShadow = !halo
    ? isMother
      ? 'ring-1 ring-[#e86a3d]/50'
      : 'ring-1 ring-[#0d9488]/40'
    : isMother
      ? size < 40
        ? 'shadow-[0_0_0_2px_rgba(232,106,61,0.65)]'
        : 'shadow-[0_0_0_2px_rgba(232,106,61,0.6),0_0_0_5px_rgba(244,114,182,0.22),0_10px_26px_rgba(232,106,61,0.32)]'
      : size < 40
        ? 'shadow-[0_0_0_2px_rgba(13,148,136,0.6)]'
        : 'shadow-[0_0_0_2px_rgba(13,148,136,0.55),0_0_0_4px_rgba(232,106,61,0.28)]';

  const bodyAnimation = !animated
    ? undefined
    : mood === 'celebrate'
      ? 'nk-agent-celebrate 0.9s ease-in-out 2'
      : mood === 'thinking'
        ? 'nk-agent-sway 1.6s ease-in-out infinite'
        : 'nk-agent-breath 3.8s ease-in-out infinite';

  const renderImage = (kind: 'mother' | 'original', active: boolean) => {
    const crop = CROP[kind][variant];
    return (
      <img
        key={kind}
        src={kind === 'mother' ? NEKBAAR_AGENT_MOTHER_IMAGE : NEKBAAR_AGENT_IMAGE}
        alt={active ? (alt ?? '') : ''}
        aria-hidden={active && alt ? undefined : true}
        draggable={false}
        loading={eager || active ? 'eager' : 'lazy'}
        decoding="async"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        style={{
          objectPosition: crop.origin,
          transformOrigin: crop.origin,
          opacity: active ? 1 : 0,
          // crossfade + scale خفيف عند تبديل الشخصية
          transform: `scale(${crop.scale * (active ? 1 : 0.94)})`,
          transition: motionEnabled
            ? 'opacity 520ms ease, transform 620ms cubic-bezier(0.22, 1, 0.36, 1)'
            : 'none',
        }}
      />
    );
  };

  return (
    <span
      data-testid="nekbaar-agent-avatar"
      data-profile={profile}
      data-mood={mood}
      aria-hidden={alt ? undefined : true}
      onPointerMove={onPointerMove}
      onPointerLeave={resetTilt}
      onPointerUp={resetTilt}
      onPointerCancel={resetTilt}
      className={`nk-agent-motion relative inline-flex shrink-0 select-none ${motionEnabled ? '' : 'nk-agent-still'} ${className}`}
      style={{ width: size, height: size, perspective: 420, touchAction: lively ? 'pan-y' : undefined }}
    >
      {animated && <style>{AGENT_KEYFRAMES}</style>}

      {/* هالة نابضة ورا الشخصية وقت التفكير/الاحتفال */}
      {showDecor && (mood === 'thinking' || mood === 'celebrate') && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[9%] rounded-full"
          style={{
            background: isMother
              ? 'radial-gradient(circle, rgba(232,106,61,0.38) 0%, rgba(244,114,182,0.14) 55%, transparent 72%)'
              : 'radial-gradient(circle, rgba(13,148,136,0.34) 0%, rgba(232,106,61,0.12) 55%, transparent 72%)',
            animation: animated ? 'nk-agent-halo 1.8s ease-in-out infinite' : undefined,
          }}
        />
      )}

      {/* طبقة الميلان ثلاثي الإحساس */}
      <span
        className={`relative block h-full w-full overflow-hidden rounded-full ${
          isMother ? 'bg-[#fdeee6] dark:bg-[#2a1a16]' : 'bg-[#e6f4f1] dark:bg-[#142430]'
        } ${haloShadow}`}
        style={{
          transform: tilt ? `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale(1.03)` : undefined,
          transformStyle: 'preserve-3d',
          transition: motionEnabled
            ? tilt
              ? 'transform 90ms ease-out, box-shadow 520ms ease, background-color 520ms ease'
              : 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 520ms ease, background-color 520ms ease'
            : 'none',
          willChange: lively ? 'transform' : undefined,
        }}
      >
        {/* طبقة التنفس/الطفو والحالات */}
        <span
          className="absolute inset-0 block"
          style={{ animation: bodyAnimation, willChange: animated ? 'transform' : undefined }}
        >
          {renderImage('original', !isMother)}
          {renderImage('mother', isMother)}
        </span>

        {/* لمعة زجاجية بتتحرك مع الميلان عشان الإحساس الثلاثي يبان */}
        {lively && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              background:
                'radial-gradient(circle at 32% 22%, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.08) 38%, transparent 60%)',
              transform: tilt ? `translate(${tilt.y * 0.7}%, ${-tilt.x * 0.7}%)` : undefined,
              transition: motionEnabled ? 'transform 120ms ease-out' : 'none',
            }}
          />
        )}
        {/* ظل داخلي سفلي خفيف للعمق */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_-10px_18px_rgba(15,23,42,0.14)]"
        />
      </span>

      {/* قلوب ونجوم خفيفة عند الاحتفال، ونجوم ترحيب هادية */}
      {showDecor && mood === 'celebrate' && (
        <>
          {[
            { glyph: '♥', color: '#e86a3d', left: '2%', delay: '0s', font: 0.3 },
            { glyph: '★', color: '#0d9488', left: '78%', delay: '0.18s', font: 0.26 },
            { glyph: '♥', color: '#f472b6', left: '62%', delay: '0.38s', font: 0.22 },
            { glyph: '★', color: '#f59e0b', left: '22%', delay: '0.55s', font: 0.2 },
          ].map((p, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="pointer-events-none absolute top-[6%] z-10 leading-none"
              style={{
                left: p.left,
                color: p.color,
                fontSize: Math.round(size * p.font),
                opacity: animated ? undefined : 0.9,
                animation: animated ? `nk-agent-float-up 1.5s ease-out ${p.delay} 2 both` : undefined,
              }}
            >
              {p.glyph}
            </span>
          ))}
        </>
      )}
      {showDecor && mood === 'welcome' && (
        <>
          {[
            { left: '-4%', top: '10%', delay: '0s', color: '#e86a3d' },
            { left: '88%', top: '2%', delay: '0.7s', color: '#0d9488' },
          ].map((p, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="pointer-events-none absolute z-10 leading-none"
              style={{
                left: p.left,
                top: p.top,
                color: p.color,
                fontSize: Math.round(size * 0.24),
                animation: animated ? `nk-agent-twinkle 2.4s ease-in-out ${p.delay} infinite` : undefined,
              }}
            >
              ★
            </span>
          ))}
        </>
      )}

      {/* نقط التفكير */}
      {size >= 32 && mood === 'thinking' && (
        <span
          aria-hidden="true"
          className="absolute -bottom-1 end-0 z-10 flex items-center gap-[3px] rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-1 shadow-sm dark:border-[#1E3646] dark:bg-[#142430]"
        >
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`block h-1.5 w-1.5 rounded-full ${isMother ? 'bg-[#e86a3d]' : 'bg-[#0d9488]'}`}
              style={{ animation: animated ? `nk-agent-dot 1.1s ease-in-out ${i * 0.16}s infinite` : undefined }}
            />
          ))}
        </span>
      )}
    </span>
  );
};

export default NekbaarAgentAvatar;
