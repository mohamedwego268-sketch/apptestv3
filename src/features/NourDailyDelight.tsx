import React, { useCallback, useRef, useState } from 'react';

/**
 * نور — لمسات يومية هادية للرئيسية والروتين.
 * كلها داخل هوية نكبر الحالية: ألوان موجودة أصلًا (teal/amber/rose)،
 * حركة خفيفة للفرحة، وتحترم prefers-reduced-motion.
 */

export type DayPart = 'morning' | 'day' | 'evening' | 'night';

export const getDayPart = (hour: number): DayPart => {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'day';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
};

export const DAY_PART_SPEC: Record<
  DayPart,
  { icon: string; greetingAr: string; greetingEn: string; noteAr: string; noteEn: string; glow: string }
> = {
  morning: {
    icon: '🌅',
    greetingAr: 'صباح الخير',
    greetingEn: 'Good morning',
    noteAr: 'بداية هادية، وخطوة صغيرة تكفي',
    noteEn: 'A calm start — one small step is enough',
    glow: 'radial-gradient(ellipse 70% 55% at 85% 0%, rgba(251,191,36,0.22), transparent 70%)',
  },
  day: {
    icon: '☀️',
    greetingAr: 'نهاركم سعيد',
    greetingEn: 'Have a lovely day',
    noteAr: 'وقت اللعب والتعلّم على مهلكم',
    noteEn: 'Time to play and learn, at your pace',
    glow: 'radial-gradient(ellipse 70% 55% at 85% 0%, rgba(45,212,191,0.20), transparent 70%)',
  },
  evening: {
    icon: '🌇',
    greetingAr: 'مساء الخير',
    greetingEn: 'Good evening',
    noteAr: 'وقت القرب والهدوء مع بعض',
    noteEn: 'A gentle time to be close together',
    glow: 'radial-gradient(ellipse 70% 55% at 85% 0%, rgba(232,106,61,0.20), transparent 70%)',
  },
  night: {
    icon: '🌙',
    greetingAr: 'ليلة هادية',
    greetingEn: 'A calm night',
    noteAr: 'وقت الراحة وحكاية قبل النوم',
    noteEn: 'Time to rest, and a story before sleep',
    glow: 'radial-gradient(ellipse 70% 55% at 85% 0%, rgba(129,140,248,0.18), transparent 70%)',
  },
};

/** أنماط الاحتفال الخفيف — تُرسم مرة واحدة في كل قسم يستخدمها. */
export const NourDelightStyles: React.FC = () => (
  <style>{`
    @keyframes nour-celebrate-pop {
      0% { opacity: 0; transform: translate(0, 6px) scale(0.5) rotate(0deg); }
      25% { opacity: 1; }
      100% { opacity: 0; transform: translate(var(--nour-dx), var(--nour-dy)) scale(1.05) rotate(var(--nour-rot)); }
    }
    @keyframes nour-leaf-in {
      from { opacity: 0; transform: scale(0.4); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes nour-star-in {
      0% { transform: scale(0.4) rotate(-18deg); }
      60% { transform: scale(1.25) rotate(6deg); }
      100% { transform: scale(1) rotate(0deg); }
    }
    .nour-celebrate-particle {
      position: absolute; left: 50%; top: 45%; pointer-events: none;
      font-size: 15px; line-height: 1; opacity: 0;
      animation: nour-celebrate-pop 1.35s ease-out forwards;
    }
    .nour-leaf { transform-origin: center; transform-box: fill-box; animation: nour-leaf-in 0.55s ease-out both; }
    .nour-star-earned { display: inline-block; animation: nour-star-in 0.5s ease-out both; }
    @media (prefers-reduced-motion: reduce) {
      .nour-celebrate-particle { display: none; }
      .nour-leaf, .nour-star-earned { animation: none; }
    }
  `}</style>
);

const PARTICLES = [
  { glyph: '★', color: '#f59e0b', dx: '-52px', dy: '-46px', rot: '-24deg', delay: '0ms' },
  { glyph: '♥', color: '#f43f5e', dx: '48px', dy: '-52px', rot: '18deg', delay: '60ms' },
  { glyph: '★', color: '#14b8a6', dx: '-70px', dy: '-8px', rot: '-40deg', delay: '110ms' },
  { glyph: '♥', color: '#e86a3d', dx: '68px', dy: '-12px', rot: '30deg', delay: '40ms' },
  { glyph: '★', color: '#fbbf24', dx: '-26px', dy: '-64px', rot: '12deg', delay: '90ms' },
  { glyph: '♥', color: '#fb7185', dx: '24px', dy: '-68px', rot: '-14deg', delay: '130ms' },
  { glyph: '★', color: '#2dd4bf', dx: '-44px', dy: '26px', rot: '22deg', delay: '150ms' },
  { glyph: '♥', color: '#f59e0b', dx: '46px', dy: '24px', rot: '-20deg', delay: '80ms' },
];

/** لحظة احتفال صغيرة: نجوم وقلوب خفيفة فوق العنصر اللي خلص. */
export const CelebrationBurst: React.FC<{ burstKey: number }> = ({ burstKey }) => (
  <span key={burstKey} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-visible">
    {PARTICLES.map((p, i) => (
      <span
        key={i}
        className="nour-celebrate-particle"
        style={
          {
            color: p.color,
            animationDelay: p.delay,
            '--nour-dx': p.dx,
            '--nour-dy': p.dy,
            '--nour-rot': p.rot,
          } as React.CSSProperties
        }
      >
        {p.glyph}
      </span>
    ))}
  </span>
);

/** نجوم مكتسبة فعليًا = عدد المهام المنجزة، من غير أي رقم وهمي. */
export const EarnedStars: React.FC<{ done: number; isEn: boolean; dark?: boolean }> = ({
  done,
  isEn,
  dark = false,
}) => {
  if (done <= 0) return null;
  const shown = Math.min(done, 10);
  return (
    <span
      className="inline-flex items-center gap-1"
      role="img"
      aria-label={isEn ? `${done} stars earned today` : `${done} نجمة كسبتوها النهاردة`}
    >
      {Array.from({ length: shown }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="nour-star-earned text-sm leading-none text-amber-400"
          style={{ animationDelay: `${i * 70}ms` }}
        >
          ★
        </span>
      ))}
      {done > shown && (
        <span className={`text-[11px] font-black tabular-nums ${dark ? 'text-white/85' : 'text-[var(--color-muted)]'}`}>
          +{done - shown}
        </span>
      )}
    </span>
  );
};

const LEAF_SPOTS: Array<[number, number, number]> = [
  [50, 30, 13], [34, 40, 10], [66, 40, 10], [42, 20, 9], [58, 20, 9],
  [28, 52, 8], [72, 52, 8], [50, 46, 10], [38, 58, 7], [62, 58, 7],
  [50, 12, 7], [30, 30, 7],
];

/**
 * شجرة نمو اليوم: ورقة جديدة مع كل خطوة منجزة فعليًا،
 * ونجوم فوقها لما اليوم يكتمل. من غير مهام = بذرة هادية.
 */
export const GrowthTree: React.FC<{
  done: number;
  total: number;
  isEn: boolean;
  dark?: boolean;
}> = ({ done, total, isEn, dark = false }) => {
  const ratio = total > 0 ? Math.min(1, done / total) : 0;
  const leaves = total === 0 ? 0 : Math.max(done > 0 ? 1 : 0, Math.round(ratio * LEAF_SPOTS.length));
  const complete = total > 0 && done >= total;
  const label =
    total === 0
      ? isEn
        ? 'A seed waiting for its first step'
        : 'بذرة مستنية أول خطوة'
      : complete
      ? isEn
        ? `Your tree is in full bloom — all ${total} steps done`
        : `شجرتكم مزهرة، خلصتوا كل الـ${total} خطوات`
      : isEn
      ? `Your tree is growing — ${done} of ${total} steps done`
      : `شجرتكم بتكبر، خلصتوا ${done} من ${total} خطوات`;

  return (
    <div className="flex items-center gap-3">
      <svg
        viewBox="0 0 100 100"
        className="h-16 w-16 shrink-0 sm:h-[4.5rem] sm:w-[4.5rem]"
        role="img"
        aria-label={label}
      >
        {/* الأرض */}
        <ellipse cx="50" cy="92" rx="30" ry="5" fill={dark ? 'rgba(255,255,255,0.18)' : 'rgba(13,148,136,0.18)'} />
        {total === 0 ? (
          <>
            <path d="M50 92 C50 84 50 80 50 76" stroke="#0d9488" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M50 78 C42 78 38 72 38 66 C45 66 50 70 50 78Z" fill="#14b8a6" />
            <path d="M50 76 C58 76 62 70 62 64 C55 64 50 68 50 76Z" fill="#2dd4bf" />
          </>
        ) : (
          <>
            {/* الجذع بيطول شوية مع التقدم */}
            <path
              d={`M50 92 C49 ${88 - ratio * 8} 49 ${76 - ratio * 10} 50 ${66 - ratio * 8}`}
              stroke="#92600f"
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
              style={{ transition: 'd 0.6s ease-out' }}
            />
            {/* تاج باهت يوضح مكان النمو الجاي، والأوراق الحقيقية فوقه */}
            {LEAF_SPOTS.map(([cx, cy, r], i) => (
              <circle key={`ghost-${i}`} cx={cx} cy={cy} r={r} fill={dark ? 'rgba(255,255,255,0.10)' : 'rgba(13,148,136,0.10)'} />
            ))}
            {LEAF_SPOTS.slice(0, leaves).map(([cx, cy, r], i) => (
              <circle
                key={`leaf-${i}`}
                className="nour-leaf"
                cx={cx}
                cy={cy}
                r={r}
                fill={i % 3 === 2 ? '#2dd4bf' : i % 3 === 1 ? '#14b8a6' : '#0d9488'}
                style={{ animationDelay: `${i * 60}ms` }}
              />
            ))}
            {complete &&
              [[36, 26], [64, 26], [50, 44]].map(([cx, cy], i) => (
                <text key={`star-${i}`} x={cx} y={cy} textAnchor="middle" fontSize="13" fill="#fbbf24" className="nour-leaf" style={{ animationDelay: `${i * 120}ms` }}>
                  ★
                </text>
              ))}
          </>
        )}
      </svg>
      <div className="min-w-0 flex-1">
        <p className={`text-xs font-black leading-snug ${dark ? 'text-white' : 'text-[var(--color-text)]'}`}>
          {complete ? (isEn ? '🌳 In full bloom, well done!' : '🌳 مزهرة كلها، برافو عليكم!') : isEn ? '🌱 Growing together' : '🌱 بنكبر مع بعض'}
        </p>
        <p className={`mt-0.5 text-[11px] font-bold leading-snug tabular-nums ${dark ? 'text-white/80' : 'text-[var(--color-muted)]'}`} role="status">
          {label}
        </p>
        {total > 0 && (
          <div
            className={`mt-1.5 h-2 overflow-hidden rounded-full ${dark ? 'bg-white/20' : 'bg-teal-500/15'}`}
            role="progressbar"
            aria-valuenow={done}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-label={label}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 to-amber-400 transition-[width] duration-700 ease-out motion-reduce:transition-none"
              style={{ width: `${Math.round(ratio * 100)}%` }}
            />
          </div>
        )}
        <div className="mt-1">
          <EarnedStars done={done} isEn={isEn} dark={dark} />
        </div>
      </div>
    </div>
  );
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * ميلان خفيف جدًا عند المؤشر (درجة واحدة بالكتير) لعمق البطاقة،
 * من غير ما يزعج اللمس على الموبايل أو يتحرك مع تقليل الحركة.
 */
export const useGentleTilt = () => {
  const [transform, setTransform] = useState<string | undefined>(undefined);
  const frame = useRef<number | null>(null);

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'mouse' || prefersReducedMotion()) return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      setTransform(
        `perspective(900px) rotateX(${(-py * 1.6).toFixed(2)}deg) rotateY(${(px * 1.6).toFixed(2)}deg) translateY(-1px)`
      );
    });
  }, []);

  const onPointerLeave = useCallback(() => {
    if (frame.current) cancelAnimationFrame(frame.current);
    setTransform(undefined);
  }, []);

  return {
    onPointerMove,
    onPointerLeave,
    style: {
      transform,
      transition: transform ? 'transform 120ms ease-out' : 'transform 260ms ease-out',
      willChange: 'transform',
    } as React.CSSProperties,
  };
};

/** غلاف بطاقة بميلان خفيف — للبطاقات المتكررة زي مهام الروتين. */
export const GentleTiltCard: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => {
  const tilt = useGentleTilt();
  return (
    <div
      className={`relative ${className || ''}`}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
      style={tilt.style}
    >
      {children}
    </div>
  );
};
