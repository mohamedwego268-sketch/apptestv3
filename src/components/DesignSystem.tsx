import React, { useEffect, useId, useRef, useState } from 'react';
import { LanguageCode } from '../domain/familySpaceCore';
import { getCardBackgroundSpec, getProductUnsplashImageUrl } from '../domain/cardBackgrounds';
import { AiRobotHeadIcon, ThreeDIcon, ThreeDIconId } from './ThreeDVisuals';
import { NekbaarAgentAvatar } from './NekbaarAgentAvatar';
import { safeHttpsUrl } from '../services/safeHttpsUrl';

export { AiRobotHeadIcon };

/**
 * Canonical Design System Color Tokens for نكبر (Nekbaar).
 * Light Mode: Crisp breathable white/light-gray (#F8FAFC, #FFFFFF) with high contrast text (#0B1926) and warm accents.
 * Dark Mode: Deep Midnight Charcoal (#0B131A) canvas with deep slate-navy surfaces (#101D26, #142430), pristine borders (#1E3646),
 * and WCAG AAA light text (#F8FAFC, #94A3B8).
 */
export const NEKBAAR_DESIGN_TOKENS = {
  light: {
    canvas: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceSubtle: '#F1F5F9',
    textPrimary: '#0B131A',
    textMuted: '#475569',
    border: '#E2E8F0',
    borderSubtle: '#F1F5F9',
    brandTeal: '#0D9488',
    brandCoral: '#E86A3D',
    brandCoralSoft: '#FF8C61',
    cardShadow: '0 10px 28px -14px rgba(15,23,42,0.08)',
  },
  dark: {
    canvas: '#0B131A', // Deep Midnight Charcoal
    surface: '#101D26', // Elevated Card Surface
    surfaceElevated: '#142430', // Modal / Popover / Highlight
    surfaceHover: '#182C3A',
    textPrimary: '#F8FAFC', // WCAG AAA High Contrast White
    textCyan: '#A5F3FC', // Luminous Cyan Accent Text
    textMuted: '#CBD5E1', // Readable secondary slate
    border: '#1E3646', // Refined contrast border
    borderSubtle: '#162834',
    brandTeal: '#2DD4BF',
    brandCoral: '#E86A3D',
    brandCoralSoft: '#FF8C61',
    cardShadow: '0 10px 28px -14px rgba(0,0,0,0.65)',
  },
} as const;

/** Shared geometry: cards 20–22px, controls 14px, chips fully rounded. */
export const NEKBAAR_RADIUS = {
  card: 'rounded-[22px]',
  cardCompact: 'rounded-[20px]',
  control: 'rounded-[14px]',
  chip: 'rounded-full',
} as const;

export const NEKBAAR_FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--color-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)]';

/**
 * Shared, calm motion utilities (defined in nekbaar-visual-quality.css).
 * Identity-safe: transform/opacity only, no colors. Do not combine two
 * transform motions (float/celebrate/reveal/tilt/press) on one element —
 * nest them on wrapper/child instead. `celebrate` is finite; replay it by
 * remounting (e.g. changing `key`). All of these stop under
 * `prefers-reduced-motion: reduce` via the global rule in the CSS layer.
 */
/** Motion-off contract: localStorage `nekbaar-motion-off-v1` === '1'
 *  <=> `data-nk-motion="off"` on <html> (applied from first load and by
 *  the Profile settings toggle, which writes both). A `.nk-motion-off`
 *  class calms one subtree. The CSS layer honors both signals. */
export const NEKBAAR_MOTION_OFF_STORAGE_KEY = 'nekbaar-motion-off-v1';

export const NEKBAAR_MOTION_CLASSES = {
  float: 'nk-motion-float',
  celebrate: 'nk-motion-celebrate',
  tilt: 'nk-motion-tilt',
  tiltScene: 'nk-motion-tilt-scene',
  reveal: 'nk-motion-reveal',
  revealDelay1: 'nk-motion-reveal-delay-1',
  revealDelay2: 'nk-motion-reveal-delay-2',
  revealDelay3: 'nk-motion-reveal-delay-3',
  press: 'nk-motion-press',
  /** Manual stop for a subtree; app-wide via data-nk-motion="off" on <html>. */
  motionOff: 'nk-motion-off',
} as const;

/**
 * Character-presence utilities (defined in nekbaar-visual-quality.css).
 * Dosage contract: one presence per screen region, max 2 sparkles around
 * it, never inside list rows. Prefer <NekbaarCharacterPresence> over
 * hand-rolling halo/sparkle markup so the dose stays identical everywhere.
 */
export const NEKBAAR_PRESENCE_CLASSES = {
  root: 'nk-presence',
  art: 'nk-presence-art',
  halo: 'nk-presence-halo',
  sparkle: 'nk-presence-sparkle',
  sparkleTeal: 'nk-presence-sparkle-teal',
  sparkleBlue: 'nk-presence-sparkle-blue',
  sparkleDelay1: 'nk-presence-sparkle-delay-1',
  sparkleDelay2: 'nk-presence-sparkle-delay-2',
} as const;

/** Shared accessibility utilities (defined in nekbaar-visual-quality.css). */
export const NEKBAAR_ACCESSIBILITY_CLASSES = {
  /** 3px focus outline in the existing --color-focus token, 3px offset. */
  focusRing: 'nk-focus-ring',
  /** Minimum 44×44px touch target. */
  touchTarget: 'nk-touch-target',
} as const;


export interface SoftFilledIconProps {
  id: ThreeDIconId;
  size?: number;
  boxSize?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Standardized Soft-Filled Icon Box with uniform rounded corners, identical margins,
 * and Warm Coral (#FF8C61) soft-filled SVG iconography.
 */
export const SoftFilledIcon: React.FC<SoftFilledIconProps> = ({
  id,
  size,
  boxSize = 'md',
  className = '',
}) => {
  const boxClasses =
    boxSize === 'sm'
      ? 'w-9 h-9 rounded-[14px]'
      : boxSize === 'lg'
      ? 'w-14 h-14 rounded-[18px]'
      : 'w-11 h-11 rounded-[16px]';
  const iconSize = size ?? (boxSize === 'sm' ? 22 : boxSize === 'lg' ? 36 : 26);

  return (
    <span
      aria-hidden="true"
      data-soft-icon-box={id}
      className={`nekbar-soft-icon-box ${boxClasses} inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <ThreeDIcon id={id} size={iconSize} />
    </span>
  );
};

export interface UnifiedBadgeProps {
  children?: React.ReactNode;
  label?: React.ReactNode;
  tone?: PastelTone;
  iconId?: ThreeDIconId;
  className?: string;
}

/**
 * Modern Dual Opposing Arrows Comparison Icon (⇄) — replaces legacy balance/scale icon universally.
 */
export const CompareArrowsIcon: React.FC<{ className?: string; size?: number }> = ({
  className = '',
  size = 14,
}) => (
  <span
    data-compare-icon="arrows"
    aria-hidden="true"
    className={`inline-flex items-center justify-center leading-none select-none font-black ${className}`}
  >
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d="M16 3l4 4-4 4" />
      <path d="M20 7H4" />
      <path d="M8 21l-4-4 4-4" />
      <path d="M4 17h16" />
    </svg>
  </span>
);

/**
 * Unified Tag & Badge component ensuring consistent typography, border radius, and soft-filled colors.
 */
export const UnifiedBadge: React.FC<UnifiedBadgeProps> = ({
  children,
  label,
  tone = 'teal',
  iconId,
  className = '',
}) => {
  const toneClasses = PASTEL_CARD_TONES[tone] || PASTEL_CARD_TONES.teal;
  const content = children ?? label;
  return (
    <span
      data-unified-badge="true"
      className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] leading-tight font-extrabold ${toneClasses.badge} shadow-2xs select-none max-w-full break-words text-start ${className}`}
    >
      {iconId && <ThreeDIcon id={iconId} size={12} />}
      <span>{content}</span>
    </span>
  );
};

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  badge?: string;
  actionSlot?: React.ReactNode;
  className?: string;
}

/**
 * Standardized Centered & Bold Section Header with generous whitespace (breathing room).
 */
export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  badge,
  actionSlot,
  className = '',
}) => {
  return (
    <div className={`section-heading-block ${className}`}>
      {badge && (
        <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-[var(--color-accent-soft)] text-[var(--color-role-text)] shadow-2xs">
          {badge}
        </span>
      )}
      <h2 className="section-heading-centered">{title}</h2>
      {subtitle && <p className="section-subtitle-centered">{subtitle}</p>}
      {actionSlot && <div className="pt-1 flex flex-wrap items-center justify-center gap-2">{actionSlot}</div>}
    </div>
  );
};

export interface BannerSlideItem {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  onCtaClick: () => void;
  iconId: ThreeDIconId;
  gradient: string;
  ctaVariant?: 'orange' | 'emerald' | 'purple' | 'indigo' | 'rose' | 'blue' | 'teal' | 'accent';
}

export const CTA_BUTTON_VARIANTS: Record<
  NonNullable<BannerSlideItem['ctaVariant']>,
  string
> = {
  orange: 'bg-[#c75025] hover:bg-[#a83f1b] text-white shadow-sm',
  emerald: 'bg-[#0f766e] hover:bg-[#115e59] text-white shadow-sm',
  purple: 'bg-[#0e7490] hover:bg-[#155e75] text-white shadow-sm',
  indigo: 'bg-[#0e7490] hover:bg-[#155e75] text-white shadow-sm',
  rose: 'bg-[#c75025] hover:bg-[#a83f1b] text-white shadow-sm',
  blue: 'bg-[#0369a1] hover:bg-[#075985] text-white shadow-sm',
  teal: 'bg-[#0f766e] hover:bg-[#115e59] text-white shadow-sm',
  /* Accent hue preserved, deepened only so white CTA text reaches WCAG AA in mom/dad + dark. */
  accent: 'bg-[color-mix(in_srgb,var(--color-accent)_65%,black)] hover:bg-[color-mix(in_srgb,var(--color-accent)_58%,black)] text-white shadow-sm',
};

/** Legacy purple/indigo names are API aliases only; their values below intentionally render in the teal/calm-blue identity. */
export type PastelTone =
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'indigo'
  | 'purple'
  | 'sky'
  | 'teal'
  | 'orange'
  | 'pink'
  | 'cyan'
  | 'lime'
  | 'slate';

export const PASTEL_CARD_TONES: Record<
  PastelTone,
  { card: string; badge: string; iconBg: string }
> = {
  emerald: {
    card: 'bg-teal-50/75 dark:bg-[#101D26] border-teal-200/45 dark:border-[#1E3646] shadow-[0_10px_28px_-14px_rgba(13,148,136,0.12)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.6)]',
    badge: 'bg-teal-100/90 dark:bg-[#142430] text-teal-950 dark:text-[#A5F3FC] border border-teal-200/50 dark:border-[#1E3646]',
    iconBg: 'bg-white/95 dark:bg-[#142430] border-teal-100/60 dark:border-[#1E3646]',
  },
  amber: {
    card: 'bg-orange-50/75 dark:bg-[#101D26] border-orange-200/45 dark:border-[#1E3646] shadow-[0_10px_28px_-14px_rgba(255,140,97,0.12)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.6)]',
    badge: 'bg-orange-100/90 dark:bg-[#142430] text-orange-950 dark:text-[#FDBA74] border border-orange-200/50 dark:border-[#1E3646]',
    iconBg: 'bg-white/95 dark:bg-[#142430] border-orange-100/60 dark:border-[#1E3646]',
  },
  rose: {
    card: 'bg-orange-50/75 dark:bg-[#101D26] border-orange-200/45 dark:border-[#1E3646] shadow-[0_10px_28px_-14px_rgba(255,140,97,0.12)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.6)]',
    badge: 'bg-rose-100/90 dark:bg-[#142430] text-rose-950 dark:text-[#FDA4AF] border border-rose-200/50 dark:border-[#1E3646]',
    iconBg: 'bg-white/95 dark:bg-[#142430] border-rose-100/60 dark:border-[#1E3646]',
  },
  indigo: {
    card: 'bg-cyan-50/75 dark:bg-[#101D26] border-cyan-200/45 dark:border-[#1E3646] shadow-[0_10px_28px_-14px_rgba(14,116,144,0.12)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.6)]',
    badge: 'bg-cyan-100/90 dark:bg-[#142430] text-cyan-950 dark:text-[#A5F3FC] border border-cyan-200/50 dark:border-[#1E3646]',
    iconBg: 'bg-white/95 dark:bg-[#142430] border-cyan-100/60 dark:border-[#1E3646]',
  },
  purple: {
    card: 'bg-teal-50/75 dark:bg-[#101D26] border-teal-200/45 dark:border-[#1E3646] shadow-[0_10px_28px_-14px_rgba(13,148,136,0.12)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.6)]',
    badge: 'bg-teal-100/90 dark:bg-[#142430] text-teal-950 dark:text-[#A5F3FC] border border-teal-200/50 dark:border-[#1E3646]',
    iconBg: 'bg-white/95 dark:bg-[#142430] border-teal-100/60 dark:border-[#1E3646]',
  },
  sky: {
    card: 'bg-sky-50/75 dark:bg-[#101D26] border-sky-200/45 dark:border-[#1E3646] shadow-[0_10px_28px_-14px_rgba(14,165,233,0.12)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.6)]',
    badge: 'bg-sky-100/90 dark:bg-[#142430] text-sky-950 dark:text-[#A5F3FC] border border-sky-200/50 dark:border-[#1E3646]',
    iconBg: 'bg-white/95 dark:bg-[#142430] border-sky-100/60 dark:border-[#1E3646]',
  },
  teal: {
    card: 'bg-teal-50/75 dark:bg-[#101D26] border-teal-200/45 dark:border-[#1E3646] shadow-[0_10px_28px_-14px_rgba(20,184,166,0.12)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.6)]',
    badge: 'bg-teal-100/90 dark:bg-[#142430] text-teal-950 dark:text-[#A5F3FC] border border-teal-200/50 dark:border-[#1E3646]',
    iconBg: 'bg-white/95 dark:bg-[#142430] border-teal-100/60 dark:border-[#1E3646]',
  },
  orange: {
    card: 'bg-orange-50/75 dark:bg-[#101D26] border-orange-200/45 dark:border-[#1E3646] shadow-[0_10px_28px_-14px_rgba(255,140,97,0.12)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.6)]',
    badge: 'bg-orange-100/90 dark:bg-[#142430] text-orange-950 dark:text-[#FDBA74] border border-orange-200/50 dark:border-[#1E3646]',
    iconBg: 'bg-white/95 dark:bg-[#142430] border-orange-100/60 dark:border-[#1E3646]',
  },
  pink: {
    card: 'bg-orange-50/75 dark:bg-[#101D26] border-orange-200/45 dark:border-[#1E3646] shadow-[0_10px_28px_-14px_rgba(255,140,97,0.12)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.6)]',
    badge: 'bg-orange-100/90 dark:bg-[#142430] text-orange-950 dark:text-[#FDA4AF] border border-orange-200/50 dark:border-[#1E3646]',
    iconBg: 'bg-white/95 dark:bg-[#142430] border-orange-100/60 dark:border-[#1E3646]',
  },
  cyan: {
    card: 'bg-cyan-50/75 dark:bg-[#101D26] border-cyan-200/45 dark:border-[#1E3646] shadow-[0_10px_28px_-14px_rgba(6,182,212,0.12)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.6)]',
    badge: 'bg-cyan-100/90 dark:bg-[#142430] text-cyan-950 dark:text-[#A5F3FC] border border-cyan-200/50 dark:border-[#1E3646]',
    iconBg: 'bg-white/95 dark:bg-[#142430] border-cyan-100/60 dark:border-[#1E3646]',
  },
  lime: {
    card: 'bg-teal-50/75 dark:bg-[#101D26] border-teal-200/45 dark:border-[#1E3646] shadow-[0_10px_28px_-14px_rgba(13,148,136,0.12)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.6)]',
    badge: 'bg-teal-100/90 dark:bg-[#142430] text-teal-950 dark:text-[#A5F3FC] border border-teal-200/50 dark:border-[#1E3646]',
    iconBg: 'bg-white/95 dark:bg-[#142430] border-teal-100/60 dark:border-[#1E3646]',
  },
  slate: {
    card: 'bg-slate-50/85 dark:bg-[#101D26] border-slate-200/45 dark:border-[#1E3646] shadow-[0_10px_28px_-14px_rgba(15,23,42,0.08)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.6)]',
    badge: 'bg-slate-200/80 dark:bg-[#142430] text-slate-900 dark:text-[#F8FAFC] border border-slate-300/50 dark:border-[#1E3646]',
    iconBg: 'bg-white/95 dark:bg-[#142430] border-slate-100/60 dark:border-[#1E3646]',
  },
};

interface PrimaryCtaButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: NonNullable<BannerSlideItem['ctaVariant']>;
  size?: 'sm' | 'md' | 'lg';
}

export const PrimaryCtaButton: React.FC<PrimaryCtaButtonProps> = ({
  variant = 'orange',
  size = 'md',
  className = '',
  children,
  ...rest
}) => {
  const sizeClasses =
    size === 'sm'
      ? 'min-h-[44px] max-w-full px-4 py-2 rounded-[14px] text-[13px] font-extrabold tracking-tight'
      : size === 'lg'
      ? 'min-h-[44px] max-w-full px-5 py-2.5 rounded-[14px] text-sm font-extrabold tracking-tight'
      : 'min-h-[44px] max-w-full px-4 py-2.5 rounded-[14px] text-[13px] font-extrabold tracking-tight';
  const variantTone = CTA_BUTTON_VARIANTS[variant] || CTA_BUTTON_VARIANTS.orange;
  return (
    <button
      type="button"
      className={`${sizeClasses} ${variantTone} ${NEKBAAR_MOTION_CLASSES.press} ${NEKBAAR_ACCESSIBILITY_CLASSES.touchTarget} inline-flex flex-wrap items-center justify-center gap-1.5 text-center leading-snug break-words cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${NEKBAAR_FOCUS_RING} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

interface SwipeableBannerCarouselProps {
  slides: BannerSlideItem[];
  language: LanguageCode;
  darkMode?: boolean;
  ariaLabel?: string;
  autoPlayMs?: number;
}

const ICON_TO_BG_KEY: Record<ThreeDIconId, string> = {
  home: 'family',
  children: 'children',
  routine: 'routine',
  calendar: 'calendar',
  wishes: 'wishes',
  media: 'media',
  video: 'media',
  audio: 'media',
  games: 'games',
  services: 'services',
  cart: 'store',
  notifications: 'notifications',
  assistant: 'assistant',
  family: 'family',
  settings: 'settings',
  health: 'medical',
  shield: 'chat',
  star: 'community',
  location: 'services',
  sparkles: 'community',
  search: 'family',
  community: 'community',
  messages: 'chat',
};

export const SwipeableBannerCarousel: React.FC<SwipeableBannerCarouselProps> = ({
  slides,
  language,
  darkMode,
  ariaLabel,
  autoPlayMs = 4500,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [touchPaused, setTouchPaused] = useState(false);
  const isPaused = hoverPaused || focusPaused || touchPaused;
  const [userPaused, setUserPaused] = useState(false);
  const [inView, setInView] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [manualMotionOff, setManualMotionOff] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener?.('change', sync);
    return () => query.removeEventListener?.('change', sync);
  }, []);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  // سحبة لمس فوق زرار ما تتحولش لدوسة على الشريحة الجديدة بعدها.
  const swipeClickSuppressRef = useRef(0);
  const [domDark, setDomDark] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? document.documentElement.getAttribute('data-color-mode') === 'dark' ||
        document.documentElement.classList.contains('dark')
      : false
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncDomMode = () => {
      setDomDark(
        document.documentElement.getAttribute('data-color-mode') === 'dark' ||
          document.documentElement.classList.contains('dark')
      );
      setManualMotionOff(document.documentElement.dataset.nkMotion === 'off');
    };
    syncDomMode();
    const obs = new MutationObserver(syncDomMode);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-color-mode', 'class', 'data-nk-motion'],
    });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    setActiveIdx((prev) => (slides.length ? Math.min(prev, slides.length - 1) : 0));
  }, [slides.length]);

  useEffect(() => {
    const el = carouselRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.2 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (slides.length <= 1 || isPaused || userPaused || manualMotionOff || !inView || autoPlayMs <= 0) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      if (document.hidden || document.documentElement.dataset.nkMotion === 'off') return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, autoPlayMs);
    return () => window.clearInterval(timer);
  }, [slides.length, isPaused, userPaused, manualMotionOff, inView, autoPlayMs, activeIdx]);

  if (!slides.length) return null;
  const current = slides[activeIdx % slides.length];
  const isEn = language === 'en';
  const btnTone = CTA_BUTTON_VARIANTS[current.ctaVariant || 'orange'];
  const bgKey = ICON_TO_BG_KEY[current.iconId] || 'services';
  const resolvedDark = darkMode !== undefined ? darkMode : domDark;
  const bgSpec = getCardBackgroundSpec(bgKey, resolvedDark);

  return (
    <div
      ref={carouselRef}
      data-banner-carousel="true"
      data-autoplay-enabled={slides.length > 1 && autoPlayMs > 0 && !userPaused && !reducedMotion && !manualMotionOff ? 'true' : 'false'}
      data-banner-variant={current.ctaVariant || 'orange'}
      className="image-bg-card relative rounded-[22px] overflow-hidden select-none transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-300 ease-in-out motion-reduce:transition-none shadow-sm"
      style={{
        backgroundImage: bgSpec.backgroundImageCss,
      }}
      role="region"
      aria-roledescription={isEn ? 'carousel' : 'عارض شرائح'}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocus={() => setFocusPaused(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusPaused(false); }}
      onTouchStart={(e) => {
        setTouchPaused(true);
        setTouchStartX(e.touches[0]?.clientX ?? null);
      }}
      onTouchCancel={() => { setTouchPaused(false); setTouchStartX(null); }}
      onTouchEnd={(e) => {
        setTouchPaused(false);
        if (touchStartX === null) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartX;
        const diff = touchStartX - endX;
        if (Math.abs(diff) > 35) {
          swipeClickSuppressRef.current = Date.now();
          // في العربي السحب لليمين هو «اللي بعده»، عكس الإنجليزي.
          if ((language === 'en') === (diff > 0)) {
            setActiveIdx((prev) => (prev + 1) % slides.length);
          } else {
            setActiveIdx((prev) => (prev - 1 + slides.length) % slides.length);
          }
        }
        setTouchStartX(null);
      }}
      onClickCapture={(e) => {
        if (e.detail > 0 && Date.now() - swipeClickSuppressRef.current < 500) { e.preventDefault(); e.stopPropagation(); }
      }}
      aria-label={ariaLabel || (isEn ? 'Nekbaar highlights' : 'لافتات نكبر')}
    >
      <div role="group" aria-roledescription={isEn ? 'slide' : 'شريحة'} aria-label={`${(activeIdx % slides.length) + 1} / ${slides.length}`} aria-live={userPaused || isPaused || reducedMotion || manualMotionOff ? 'polite' : 'off'} className="p-4 sm:p-5 flex flex-row items-center justify-between gap-2.5 min-h-[88px] sm:min-h-[96px] text-start">
        <div className="image-card-glass-panel rounded-[16px] p-3 sm:p-3.5 space-y-1 max-w-xl flex-1 flex flex-col items-start transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-300 ease-in-out min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 max-w-full">
            <span className="image-card-badge inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] leading-tight font-extrabold shrink-0">
              <ThreeDIcon id={current.iconId} size={11} />
              <span>{current.badge}</span>
            </span>
          </div>
          <h2 className="image-card-title text-xs sm:text-sm font-extrabold leading-snug line-clamp-2 break-words">
            {current.title}
          </h2>
          <div className="image-card-subtitle text-[11px] font-semibold leading-snug line-clamp-2 break-words">
            {current.subtitle}
          </div>
          <div className="pt-0.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={current.onCtaClick}
              className={`min-h-11 px-3.5 py-2 rounded-[14px] text-xs font-extrabold motion-safe:hover:scale-[1.02] motion-safe:active:scale-[0.97] transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-300 motion-reduce:transition-none ease-in-out cursor-pointer ${NEKBAAR_FOCUS_RING} ${btnTone}`}
            >
              {current.ctaLabel}
            </button>
          </div>
        </div>

        <div className="self-center shrink-0 hidden xs:block sm:block">
          <SoftFilledIcon
            id={current.iconId}
            boxSize="sm"
            size={22}
            className="bg-white/90 dark:bg-[#142430] border-white/80 dark:border-[#1E3646] shadow-2xs rounded-[14px] transition-transform duration-300 ease-in-out hover:scale-105"
          />
        </div>
      </div>

      {/* Pagination Dots & Prev/Next Controls */}
      {slides.length > 1 && (
        <div className="px-3 sm:px-3.5 pb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1" role="group" aria-label={isEn ? 'Banner slides' : 'شرائح اللافتات'}>
            {slides.map((s, idx) => {
              const isCurrent = idx === activeIdx % slides.length;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-current={isCurrent ? 'true' : undefined}
                  aria-label={`${isEn ? 'Slide' : 'شريحة'} ${idx + 1}: ${s.title}`}
                  onClick={() => setActiveIdx(idx)}
                  className={`inline-flex h-11 min-w-11 items-center justify-center rounded-[14px] cursor-pointer ${NEKBAAR_FOCUS_RING}`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 rounded-full transition-[width,background-color] duration-300 ease-in-out ${
                      isCurrent
                        ? 'w-5 bg-[#E86A3D]'
                        : 'w-2 bg-[var(--color-text)]/40 hover:bg-[var(--color-text)]/60'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1">
            {autoPlayMs > 0 && !reducedMotion && !manualMotionOff && (
            <button
              type="button"
              aria-pressed={userPaused}
              onClick={() => setUserPaused((prev) => !prev)}
              aria-label={userPaused ? (isEn ? 'Resume automatic slides' : 'استئناف الشرائح التلقائية') : (isEn ? 'Pause automatic slides' : 'إيقاف الشرائح التلقائية')}
              className={`w-11 h-11 min-w-11 min-h-11 rounded-[14px] bg-white/85 dark:bg-[#142430] hover:bg-white dark:hover:bg-[#182C3A] border border-transparent dark:border-[#1E3646] text-[var(--color-text)] font-extrabold text-xs flex items-center justify-center shadow-2xs cursor-pointer ${NEKBAAR_FOCUS_RING}`}
            >
              <span aria-hidden="true">{userPaused ? '▶' : '⏸'}</span>
            </button>
            )}
            <button
              type="button"
              onClick={() => setActiveIdx((prev) => (prev - 1 + slides.length) % slides.length)}
              aria-label={isEn ? 'Previous Slide' : 'الشريحة السابقة'}
              className={`w-11 h-11 min-w-11 min-h-11 rounded-[14px] bg-white/85 dark:bg-[#142430] hover:bg-white dark:hover:bg-[#182C3A] border border-transparent dark:border-[#1E3646] text-[var(--color-text)] font-extrabold text-xs flex items-center justify-center shadow-2xs transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-300 ease-in-out active:scale-95 cursor-pointer ${NEKBAAR_FOCUS_RING}`}
            >
              {isEn ? '‹' : '›'}
            </button>
            <button
              type="button"
              onClick={() => setActiveIdx((prev) => (prev + 1) % slides.length)}
              aria-label={isEn ? 'Next Slide' : 'الشريحة التالية'}
              className={`w-11 h-11 min-w-11 min-h-11 rounded-[14px] bg-white/85 dark:bg-[#142430] hover:bg-white dark:hover:bg-[#182C3A] border border-transparent dark:border-[#1E3646] text-[var(--color-text)] font-extrabold text-xs flex items-center justify-center shadow-2xs transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-300 ease-in-out active:scale-95 cursor-pointer ${NEKBAAR_FOCUS_RING}`}
            >
              {isEn ? '›' : '‹'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface InnerScreenTopBarProps {
  title: string;
  subtitle?: string;
  badge?: string;
  iconId: ThreeDIconId;
  onBack: () => void;
  backLabel?: string;
  language: LanguageCode;
  tone?: PastelTone;
  rightSlot?: React.ReactNode;
}

export const InnerScreenTopBar: React.FC<InnerScreenTopBarProps> = ({
  title,
  subtitle,
  badge,
  iconId,
  onBack,
  backLabel,
  language,
  tone = 'slate',
  rightSlot,
}) => {
  const isEn = language === 'en';
  const toneClasses = PASTEL_CARD_TONES[tone] || PASTEL_CARD_TONES.slate;

  return (
    <div
      data-sticky-topbar="true"
      className={`sticky top-[48px] z-20 glass-sticky-subheader backdrop-blur-md rounded-[20px] border ${toneClasses.card} px-2.5 py-1.5 shadow-2xs flex items-center justify-between gap-2 transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-200`}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <button
          type="button"
          onClick={onBack}
          aria-label={backLabel || (isEn ? 'Back to Home' : 'رجوع للرئيسية')}
          className={`min-h-11 px-3 py-2 rounded-[14px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] hover:border-[#0d9488] text-[var(--color-text)] dark:text-[#F8FAFC] text-xs font-extrabold inline-flex items-center gap-1 shadow-2xs active:scale-95 transition-[transform,box-shadow,background-color,border-color,color,opacity] shrink-0 cursor-pointer ${NEKBAAR_FOCUS_RING}`}
        >
          <span className="text-xs leading-none">{isEn ? '←' : '→'}</span>
          <span className="leading-none">{backLabel || (isEn ? 'Back' : 'رجوع')}</span>
        </button>

        <div className="h-4 w-[1px] bg-slate-200/80 dark:bg-[#1E3646] shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <SoftFilledIcon id={iconId} boxSize="sm" size={16} />
          <h1 className="text-xs sm:text-[13px] font-extrabold text-[var(--color-text)] dark:text-[#F8FAFC] truncate leading-tight">
            {title}
          </h1>
          {(subtitle || badge) && (
            <span className="hidden sm:inline text-[11px] font-semibold text-slate-600 dark:text-[#CBD5E1] truncate">
              · {subtitle || badge}
            </span>
          )}
        </div>
      </div>

      {rightSlot && <div className="flex items-center gap-1.5 shrink-0 ms-auto">{rightSlot}</div>}
    </div>
  );
};

interface SectionSkeletonLoaderProps {
  section: string;
  language: LanguageCode;
}

export const PlayfulChildLoaderSvg: React.FC<{ size?: number }> = ({ size = 56 }) => (
  <span
    data-testid="playful-child-svg-loader"
    aria-hidden="true"
    className="relative inline-flex items-center justify-center shrink-0 select-none"
    style={{ width: size, height: size }}
  >
    {/* Subtle Glowing Pulse Halo */}
    <span
      className="animate-nav-pulse-halo absolute inset-0 rounded-full pointer-events-none"
      style={{
        background:
          'radial-gradient(circle, rgba(13, 148, 136, 0.24) 0%, rgba(255, 140, 97, 0.18) 55%, transparent 75%)',
      }}
    />
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      className="animate-child-loader-bob relative z-10 drop-shadow-xs"
    >
      {/* Soft Ground Shadow */}
      <ellipse cx="40" cy="71" rx="15" ry="3.2" fill="#0D9488" fillOpacity="0.18" />

      {/* Walking Toddler Left & Right Legs (Animated Alternating Steps) */}
      <g className="animate-toddler-step-a" style={{ transformOrigin: '35px 54px' }}>
        <path
          d="M35 54L31 66"
          stroke="#0D9488"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <ellipse cx="29.5" cy="67" rx="4.2" ry="2.4" fill="#FF8C61" />
      </g>
      <g className="animate-toddler-step-b" style={{ transformOrigin: '45px 54px' }}>
        <path
          d="M45 54L49 66"
          stroke="#0D9488"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <ellipse cx="50.5" cy="67" rx="4.2" ry="2.4" fill="#FF8C61" />
      </g>

      {/* Playful Waving Arms */}
      <g className="animate-toddler-step-b" style={{ transformOrigin: '28px 42px' }}>
        <path
          d="M29 42L20 36"
          stroke="#FBBF24"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <circle cx="19" cy="35.5" r="2.8" fill="#FDE68A" stroke="#F59E0B" strokeWidth="1.2" />
      </g>
      <g className="animate-toddler-step-a" style={{ transformOrigin: '52px 42px' }}>
        <path
          d="M51 42L60 36"
          stroke="#FBBF24"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <circle cx="61" cy="35.5" r="2.8" fill="#FDE68A" stroke="#F59E0B" strokeWidth="1.2" />
      </g>

      {/* Cozy Toddler Romper / Overalls Body */}
      <rect
        x="27"
        y="37"
        width="26"
        height="20"
        rx="11"
        fill="#0D9488"
        stroke="#14B8A6"
        strokeWidth="1.8"
      />
      {/* Little Star Emblem on Chest */}
      <path
        d="M40 42.5l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4 1.3-2.7z"
        fill="#FDE047"
      />

      {/* Smiling Baby / Toddler Head */}
      <circle cx="40" cy="25" r="14.5" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2" />

      {/* Playful Curl of Hair at Top */}
      <path
        d="M35 10.5c2.2-3.8 7.8-4.5 10.5-1 1.8 2 0.8 4.6-2 4.6"
        stroke="#0D9488"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Happy Arched Eyes */}
      <path d="M33.2 23.2c1.1-1.6 2.9-1.6 4 0" stroke="#0B131A" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M42.8 23.2c1.1-1.6 2.9-1.6 4 0" stroke="#0B131A" strokeWidth="2.2" strokeLinecap="round" />

      {/* Rosy Cheeks */}
      <circle cx="31.5" cy="27" r="2.3" fill="#FF8C61" fillOpacity="0.7" />
      <circle cx="48.5" cy="27" r="2.3" fill="#FF8C61" fillOpacity="0.7" />

      {/* Joyful Smile */}
      <path
        d="M35 28.8c1.8 3.2 8.2 3.2 10 0"
        stroke="#0B131A"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Floating Twinkling Star Top-Right */}
      <g className="animate-star-twinkle" style={{ transformOrigin: '64px 16px' }}>
        <path
          d="M64 10l1.5 3.8 3.9 1.5-3.9 1.5L64 20.6l-1.5-3.8-3.9-1.5 3.9-1.5L64 10z"
          fill="#F59E0B"
        />
      </g>

      {/* Floating Warm Family Heart Top-Left */}
      <g className="animate-star-twinkle" style={{ transformOrigin: '16px 18px', animationDelay: '300ms' }}>
        <path
          d="M16 22.5s-4.5-2.7-4.5-5.5c0-1.5 1.2-2.7 2.7-2.7 1 0 1.8.5 1.8 1.2 0-.7.8-1.2 1.8-1.2 1.5 0 2.7 1.2 2.7 2.7 0 2.8-4.5 5.5-4.5 5.5z"
          fill="#FF8C61"
        />
      </g>
    </svg>
  </span>
);

export interface FullScreenNavigationLoaderProps {
  visible: boolean;
  fadingOut?: boolean;
  language: LanguageCode;
  labelAr?: string;
  labelEn?: string;
}

/**
 * Vibrant Geometric SVG Backdrop Pattern used across Full-Screen Splash & Page Transition Loaders.
 */
const GeometricBackdropPattern: React.FC<{ idPrefix: string; darkMode?: boolean }> = ({
  idPrefix,
  darkMode = false,
}) => {
  const patternId = `${idPrefix}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}-geo-grid`;
  return (
  <svg
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 w-full h-full opacity-55 dark:opacity-45"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <pattern
        id={patternId}
        width="64"
        height="64"
        patternUnits="userSpaceOnUse"
      >
        {/* Subtle geometric diamond & cross lattice */}
        <path
          d="M 32 4 L 60 32 L 32 60 L 4 32 Z"
          fill="none"
          stroke={darkMode ? 'rgba(45, 212, 191, 0.22)' : 'rgba(13, 148, 136, 0.18)'}
          strokeWidth="1.2"
        />
        <circle
          cx="32"
          cy="32"
          r="3.2"
          fill={darkMode ? 'rgba(255, 140, 97, 0.35)' : 'rgba(255, 140, 97, 0.28)'}
        />
        <circle
          cx="0"
          cy="0"
          r="2"
          fill={darkMode ? 'rgba(251, 191, 36, 0.32)' : 'rgba(13, 148, 136, 0.25)'}
        />
        <circle
          cx="64"
          cy="0"
          r="2"
          fill={darkMode ? 'rgba(251, 191, 36, 0.32)' : 'rgba(13, 148, 136, 0.25)'}
        />
        <circle
          cx="0"
          cy="64"
          r="2"
          fill={darkMode ? 'rgba(251, 191, 36, 0.32)' : 'rgba(13, 148, 136, 0.25)'}
        />
        <circle
          cx="64"
          cy="64"
          r="2"
          fill={darkMode ? 'rgba(251, 191, 36, 0.32)' : 'rgba(13, 148, 136, 0.25)'}
        />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill={`url(#${patternId})`} />
  </svg>
  );
};

/**
 * Full-Screen Viewport Navigation Transition Loader.
 * Activates ONLY when navigating between internal application pages.
 * Renders across the full viewport with a vibrant geometric background pattern (no modal box wrapper).
 */
export const FullScreenNavigationLoader: React.FC<FullScreenNavigationLoaderProps> = ({
  visible,
  fadingOut = false,
  language,
  labelAr,
  labelEn,
}) => {
  if (!visible) return null;
  const isEn = language === 'en';
  const displayLabel = isEn
    ? labelEn || 'Opening Family Space...'
    : labelAr || 'بنفتح القسم...';

  return (
    <div
      id="fullscreen-navigation-loader"
      data-testid="fullscreen-navigation-loader"
      role="status"
      aria-live="polite"
      aria-busy={!fadingOut}
      className={`fixed inset-0 z-[80] flex min-h-dvh w-full items-center justify-center overflow-hidden px-6 py-10 transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-300 ease-out ${fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
      style={{
        background: 'linear-gradient(145deg, var(--color-surface) 0%, var(--color-control-muted) 52%, var(--color-surface) 100%)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      }}
    >
      <GeometricBackdropPattern idPrefix="nav-loader" darkMode={false} />
      <div aria-hidden="true" className="pointer-events-none absolute -top-28 -end-24 h-80 w-80 rounded-full bg-teal-300/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -start-24 h-80 w-80 rounded-full bg-sky-300/25 blur-3xl" />

      <div className="relative z-10 flex w-full max-w-sm flex-col items-center rounded-[22px] border border-[var(--color-border)] bg-[var(--color-surface)]/90 px-6 py-7 text-center shadow-[0_24px_80px_-28px_rgba(15,118,110,0.28)] backdrop-blur-xl sm:px-7 sm:py-8">
        <div className="relative mb-5 flex h-24 w-24 items-center justify-center rounded-[22px] border border-teal-100 bg-gradient-to-br from-teal-50 via-white to-sky-50 shadow-inner">
          <span aria-hidden="true" className="absolute inset-1 rounded-[1.7rem] border border-teal-200/70 animate-pulse motion-reduce:animate-none" />
          <PlayfulChildLoaderSvg size={68} />
        </div>

        <div className="mb-1.5 text-[11px] font-extrabold tracking-[0.22em] text-teal-700/75">
          NEKBAAR · نكبر
        </div>
        <div className="text-lg font-black leading-relaxed tracking-tight text-[var(--color-text)] sm:text-xl">
          {displayLabel}
        </div>
        <p className="mt-1.5 max-w-[270px] text-xs font-semibold leading-5 text-[var(--color-muted)]">
          {isEn ? 'A little moment while we prepare your family space' : 'لحظة صغيرة وبنجهّز ليكم مساحة الأسرة'}
        </p>

        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
          <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-teal-500 via-cyan-500 to-sky-500 animate-nav-progress" />
        </div>
        <div className="mt-2.5 flex items-center gap-2 text-[11px] font-bold text-[var(--color-muted)]">
          <span className="h-1.5 w-1.5 rounded-full bg-teal-500 animate-pulse motion-reduce:animate-none" />
          {isEn ? 'Getting things ready' : 'بنجهّزها ليكم'}
        </div>
      </div>
    </div>
  );
};
export const SectionSkeletonLoader: React.FC<SectionSkeletonLoaderProps> = ({
  section,
  language,
}) => {
  const isEn = language === 'en';
  const sectionLabel =
    section === 'services'
      ? isEn
        ? 'Loading the family store preview...'
        : 'بنجهّز معاينة متجر الأسرة...'
      : section === 'medical'
      ? isEn
        ? 'Loading family health records...'
        : 'بنجهّز متابعة الصحة والنمو...'
      : section === 'community'
      ? isEn
        ? 'Loading parents community examples...'
        : 'بنجهّز أمثلة ومشاركات مجتمع الأهل...'
      : isEn
      ? 'Preparing this section...'
      : 'بنجهّز القسم...';

  const cardCount = section === 'community' ? 4 : 6;

  return (
    <div
      id={`skeleton-loader-${section}`}
      data-testid="section-skeleton-loader"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={sectionLabel}
      className="space-y-4 animate-page-enter motion-reduce:animate-none"
    >
      {/* Charming Animated Smiling Child SVG Loader Header */}
      <div aria-hidden="true" className="rounded-[22px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs soft-card-surface">
        <div className="flex items-center gap-3 min-w-0">
          <PlayfulChildLoaderSvg size={44} />
          <div className="space-y-1.5 min-w-0">
            <div className="text-xs font-extrabold text-[var(--color-text)] flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-[var(--color-accent)] animate-ping motion-reduce:animate-none shrink-0" />
              <span className="truncate">{sectionLabel}</span>
            </div>
            <div className="h-2.5 w-44 sm:w-56 rounded-full skeleton-shimmer" />
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="h-8 w-20 rounded-xl skeleton-shimmer" />
          <div className="h-8 w-24 rounded-xl skeleton-shimmer hidden sm:block" />
        </div>
      </div>

      {/* Hero Carousel Shimmer Block */}
      <div aria-hidden="true" className="rounded-[22px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-2.5 w-full max-w-lg">
            <div className="h-5 w-32 rounded-full skeleton-shimmer" />
            <div className="h-6 w-3/4 rounded-xl skeleton-shimmer" />
            <div className="h-4 w-2/3 rounded-lg skeleton-shimmer" />
            <div className="pt-1">
              <div className="h-9 w-36 rounded-xl skeleton-shimmer" />
            </div>
          </div>
          <div className="w-20 h-20 rounded-2xl skeleton-shimmer shrink-0 self-center sm:self-auto" />
        </div>
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-6 rounded-full skeleton-shimmer" />
            <span className="h-2 w-2 rounded-full skeleton-shimmer" />
            <span className="h-2 w-2 rounded-full skeleton-shimmer" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-7 h-7 rounded-lg skeleton-shimmer" />
            <span className="w-7 h-7 rounded-lg skeleton-shimmer" />
          </div>
        </div>
      </div>

      {/* Filter Pills Bar Shimmer */}
      <div aria-hidden="true" className="rounded-[22px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-3.5 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-2">
          <div className="h-8 w-24 rounded-xl skeleton-shimmer" />
          <div className="h-8 w-20 rounded-xl skeleton-shimmer" />
          <div className="h-8 w-24 rounded-xl skeleton-shimmer" />
        </div>
        <div className="h-8 w-44 rounded-xl skeleton-shimmer" />
      </div>

      {/* Cards Grid Shimmer */}
      <div
        aria-hidden="true"
        className={
          section === 'community'
            ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
            : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
        }
      >
        {Array.from({ length: cardCount }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-[22px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-4 space-y-3 shadow-2xs"
          >
            <div className="h-28 w-full rounded-xl skeleton-shimmer" />
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1.5 flex-1">
                <div className="h-4 w-3/4 rounded-lg skeleton-shimmer" />
                <div className="h-3 w-1/2 rounded-md skeleton-shimmer" />
              </div>
              <div className="h-5 w-14 rounded-lg skeleton-shimmer shrink-0" />
            </div>
            <div className="pt-2 border-t border-[var(--color-border)]/60 dark:border-[#1E3646] flex items-center justify-between gap-2">
              <div className="h-5 w-20 rounded-lg skeleton-shimmer" />
              <div className="flex items-center gap-1.5">
                <div className="h-8 w-8 rounded-xl skeleton-shimmer" />
                <div className="h-8 w-8 rounded-xl skeleton-shimmer" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface FriendlyEmptyStateProps {
  id?: string;
  iconId?: ThreeDIconId;
  emoji?: string;
  /** Character presence dose. Default 'none' (calm icon only) so several
   *  empty cards on one screen never repeat the characters. Opt in with
   *  'duo'/'agent' on the single primary empty state of a screen only. */
  presence?: 'duo' | 'agent' | 'none';
  title: string;
  subtitle?: string;
  tone?: PastelTone;
  ctaLabel?: string;
  onCtaClick?: () => void;
  actionLabel?: string;
  onAction?: () => void;
  secondaryCtaLabel?: string;
  onSecondaryCtaClick?: () => void;
}

export const FriendlyEmptyState: React.FC<FriendlyEmptyStateProps> = ({
  id,
  iconId = 'star',
  presence = 'none',
  title,
  subtitle,
  tone = 'slate',
  ctaLabel,
  onCtaClick,
  actionLabel,
  onAction,
  secondaryCtaLabel,
  onSecondaryCtaClick,
}) => {
  const toneClasses = PASTEL_CARD_TONES[tone] || PASTEL_CARD_TONES.slate;
  const resolvedCtaLabel = ctaLabel || actionLabel;
  const resolvedOnCta = onCtaClick || onAction;

  return (
    <div
      id={id}
      data-testid="friendly-empty-state"
      className={`soft-card-surface rounded-[22px] border border-dashed ${toneClasses.card} bg-[var(--color-surface)] dark:bg-[#101D26] dark:border-[#1E3646] p-6 sm:p-8 text-center flex flex-col items-center justify-center gap-3.5 shadow-2xs animate-page-enter motion-reduce:animate-none transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-300 ease-in-out motion-reduce:transition-none`}
    >
      {presence === 'none' ? (
        <div className="relative flex items-center justify-center">
          <SoftFilledIcon id={iconId} boxSize="lg" />
        </div>
      ) : (
        <div className="relative flex items-center justify-center">
          <NekbaarCharacterPresence variant={presence} size={72} mood="calm" sparkles={false} />
          <span
            aria-hidden="true"
            className="absolute -bottom-1 -end-1 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xs dark:border-[#1E3646] dark:bg-[#142430]"
          >
            <ThreeDIcon id={iconId} size={16} />
          </span>
        </div>
      )}

      <div className="space-y-1.5 max-w-md">
        <h3 className="text-sm sm:text-base font-extrabold text-[var(--color-text)] leading-snug">
          {title}
        </h3>
        {subtitle && (
          <p className="text-xs font-semibold text-[var(--color-muted)] leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>

      {(resolvedCtaLabel || secondaryCtaLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          {resolvedCtaLabel && resolvedOnCta && (
            <PrimaryCtaButton variant="orange" size="sm" onClick={resolvedOnCta}>
              {resolvedCtaLabel}
            </PrimaryCtaButton>
          )}
          {secondaryCtaLabel && onSecondaryCtaClick && (
            <button
              type="button"
              onClick={onSecondaryCtaClick}
              className={`min-h-11 px-4 py-2 rounded-[14px] text-xs font-extrabold border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] text-[var(--color-text)] shadow-2xs hover:border-[var(--color-accent)] cursor-pointer ${NEKBAAR_MOTION_CLASSES.press} ${NEKBAAR_ACCESSIBILITY_CLASSES.touchTarget} ${NEKBAAR_ACCESSIBILITY_CLASSES.focusRing}`}
            >
              {secondaryCtaLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export interface CollapsibleSectionCardProps {
  id?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  badgeLabel?: React.ReactNode;
  badgeTone?: PastelTone;
  icon?: React.ReactNode;
  iconId?: ThreeDIconId;
  defaultOpen?: boolean;
  isOpen?: boolean;
  onToggle?: (isOpen: boolean) => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  headerClassName?: string;
  bodyClassName?: string;
  cardTone?: PastelTone;
}

/**
 * Collapsible Section Card (Accordion) with smooth chevron arrow animation,
 * accessible keyboard/click controls, and visual tone preservation.
 */
export const CollapsibleSectionCard: React.FC<CollapsibleSectionCardProps> = ({
  id,
  title,
  subtitle,
  badge,
  badgeLabel,
  badgeTone = 'teal',
  icon,
  iconId,
  defaultOpen = false,
  isOpen: controlledIsOpen,
  onToggle,
  headerAction,
  children,
  className = '',
  headerClassName = '',
  bodyClassName = '',
  cardTone,
}) => {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const generatedContentId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const contentId = id ? `${id}-content` : `nk-collapsible-${generatedContentId}`;
  const isExpanded = controlledIsOpen !== undefined ? controlledIsOpen : internalOpen;

  const toggleButtonRef = useRef<HTMLButtonElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const wasExpandedRef = useRef(isExpanded);
  useEffect(() => {
    const wasExpanded = wasExpandedRef.current;
    wasExpandedRef.current = isExpanded;
    // قفل من برّه والتركيز كان جوه المحتوى اللي اختفى: نرجع للعنوان.
    // لو التركيز راح لمكان مقصود تاني، ما نسرقوش.
    if (wasExpanded && !isExpanded && document.activeElement === document.body) {
      toggleButtonRef.current?.focus({ preventScroll: true });
    }
  }, [isExpanded]);
  const handleToggle = () => {
    const next = !isExpanded;
    // الطيّ والتركيز جوه المحتوى: نرجّعه لزرار العنوان بدل body.
    if (!next && contentRef.current?.contains(document.activeElement)) {
      window.requestAnimationFrame(() => toggleButtonRef.current?.focus({ preventScroll: true }));
    }
    if (controlledIsOpen === undefined) {
      setInternalOpen(next);
    }
    onToggle?.(next);
  };

  const cardToneClasses = cardTone
    ? PASTEL_CARD_TONES[cardTone]?.card || ''
    : 'bg-[var(--color-surface)] dark:bg-[#101D26] border-[var(--color-border)] dark:border-[#1E3646] text-[var(--color-text)] dark:text-[#F8FAFC]';

  const resolvedIcon = icon ?? (iconId ? <SoftFilledIcon id={iconId} size={18} boxSize="sm" /> : null);
  const resolvedBadge = badge ?? (badgeLabel ? (typeof badgeLabel === 'string' ? <UnifiedBadge tone={badgeTone}>{badgeLabel}</UnifiedBadge> : badgeLabel) : null);

  return (
    <div
      id={id}
      data-collapsible-section="true"
      data-expanded={isExpanded ? 'true' : 'false'}
      className={`soft-card-surface rounded-[22px] border shadow-sm transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-300 ease-in-out overflow-hidden bg-[var(--color-surface)] dark:bg-[#101D26] dark:border-[#1E3646] ${cardToneClasses} ${className}`}
    >
      <div className={`w-full min-h-11 p-4 sm:p-5 flex items-center justify-between gap-2.5 select-none hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors duration-300 ease-in-out motion-reduce:transition-none ${headerClassName}`}>
        <h3 className="min-w-0 flex-1">
          <button
            ref={toggleButtonRef}
            type="button"
            aria-expanded={isExpanded}
            aria-controls={isExpanded ? contentId : undefined}
            onClick={handleToggle}
            className={`flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-[14px] text-start cursor-pointer ${NEKBAAR_FOCUS_RING}`}
          >
            {resolvedIcon && <span className="shrink-0">{resolvedIcon}</span>}
            <span className="min-w-0 flex-1 space-y-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-xs sm:text-sm font-extrabold text-[var(--color-text)] leading-snug break-words">{title}</span>
                {resolvedBadge && (typeof resolvedBadge === 'string' ? <UnifiedBadge tone={badgeTone}>{resolvedBadge}</UnifiedBadge> : resolvedBadge)}
              </span>
              {subtitle && <span className="block text-[11px] font-semibold text-[var(--color-muted)] leading-relaxed break-words">{subtitle}</span>}
            </span>
          </button>
        </h3>
        <div className="flex items-center gap-1.5 shrink-0">
          {headerAction}
          <span
            data-accordion-chevron="true"
            aria-hidden="true"
            onClick={handleToggle}
            className={`w-11 h-11 min-w-11 min-h-11 shrink-0 cursor-pointer rounded-[12px] bg-[var(--color-control-muted)] text-[var(--color-text)] border border-[var(--color-border)] flex items-center justify-center transition-transform duration-300 ease-in-out motion-reduce:transition-none ${isExpanded ? 'rotate-180 bg-[var(--color-accent-soft)] text-[var(--color-role-text)] border-[var(--color-accent)]/30' : 'rotate-0'}`}
          >
            <svg className="w-3.5 h-3.5 fill-none stroke-current stroke-[2.5]" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
          </span>
        </div>
      </div>

      {isExpanded && (
        <div
          ref={contentRef}
          id={contentId}
          className={`p-4 sm:p-5 pt-0 border-t border-[var(--color-border)]/40 ${bodyClassName}`}
        >
          {children}
        </div>
      )}
    </div>
  );
};

interface GlobalToastSnackbarProps {
  message: string | null;
  onClose: () => void;
  language: LanguageCode;
}

export const GlobalToastSnackbar: React.FC<GlobalToastSnackbarProps> = ({
  message,
  onClose,
  language,
}) => {
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeFocusedRef = useRef(false);
  useEffect(() => {
    if (!message) return undefined;
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body && active !== closeButtonRef.current) returnFocusRef.current = active;
    return () => {
      // التنبيه اختفى والتركيز كان على زرار إغلاقه: نرجع لمكاننا.
      if (closeFocusedRef.current && document.activeElement === document.body && returnFocusRef.current?.isConnected) {
        closeFocusedRef.current = false;
        returnFocusRef.current.focus({ preventScroll: true });
      }
    };
  }, [message]);
  if (!message) return null;
  const isEn = language === 'en';
  const cleanMessage = message.replace(/^[✓✅]\s*/, '');
  // علامة الصح للنجاح بس؛ الفشل يبان بتنبيه هادي مش باحتفال.
  const looksLikeProblem = /(ما ات|مش قادر|تعذر|فشل|خطأ|غير صالح|not saved|not sent|not verified|could not|failed|error|invalid|too large|أكبر من)/i.test(cleanMessage);

  return (
    <div
      id="global-toast-snackbar"
      data-testid="global-toast-snackbar"
      role={looksLikeProblem ? 'alert' : 'status'}
      aria-live={looksLikeProblem ? 'assertive' : 'polite'}
      className="fixed bottom-20 lg:bottom-6 inset-x-4 mx-auto max-w-md z-50 animate-toast-snackbar"
    >
      <div className="rounded-[20px] bg-[var(--color-toast)]/95 backdrop-blur-md border border-white/15 text-white px-4 py-3 shadow-[0_16px_36px_-8px_rgba(15,23,42,0.45)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className={`w-6 h-6 rounded-full ${looksLikeProblem ? 'bg-amber-500' : 'bg-emerald-500'} text-white flex items-center justify-center shrink-0 shadow-xs`}
          >
            <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 fill-none stroke-current stroke-[2.5]">
              {looksLikeProblem ? <path d="M8 3.5v6M8 12.5v.1" strokeLinecap="round" strokeLinejoin="round" /> : <path d="M3.5 8.5L6.5 11.5L12.5 4.5" strokeLinecap="round" strokeLinejoin="round" />}
            </svg>
          </span>
          <span className="min-w-0 break-words text-xs font-extrabold leading-snug">{cleanMessage}</span>
        </div>

        <button
          ref={closeButtonRef}
          type="button"
          onFocus={() => { closeFocusedRef.current = true; }}
          onBlur={() => { closeFocusedRef.current = false; }}
          onClick={onClose}
          aria-label={isEn ? 'Dismiss notification' : 'إغلاق التنبيه'}
          className={`-my-2 -me-2 w-11 h-11 min-w-11 min-h-11 rounded-[14px] bg-white/15 hover:bg-white/25 text-white text-base font-bold flex items-center justify-center shrink-0 transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-300 ease-in-out cursor-pointer ${NEKBAAR_FOCUS_RING}`}
        >
          ×
        </button>
      </div>
    </div>
  );
};

export interface MasterPatternCardProps {
  id?: string;
  testId?: string;
  tone?: PastelTone;
  categoryKey?: string;
  customImageUrl?: string;
  itemIdOrIndex?: number;
  darkMode?: boolean;
  topLeftBadge: React.ReactNode;
  topRightBadge?: React.ReactNode;
  title: React.ReactNode;
  titlePrefixSlot?: React.ReactNode;
  titleRightSlot?: React.ReactNode;
  metaLeft?: React.ReactNode;
  metaRightAction?: React.ReactNode;
  bodyContent?: React.ReactNode;
  footerLeft?: React.ReactNode;
  footerRight?: React.ReactNode;
  children?: React.ReactNode;
  onThumbnailClick?: () => void;
  className?: string;
  thumbnailClassName?: string;
}

/**
 * Canonical Master Surface Card Component for نكبر (Nekbaar).
 * Propagates the Store Product Card reference architecture universally:
 * - Clean soft-surface outer container (`rounded-[22px] p-3 sm:p-3.5 soft-card-surface`)
 * - Structured top image thumbnail (`rounded-2xl p-2.5 sm:p-3`) with stock photo, directional gradient scrim,
 *   category badge (`image-card-badge`), rating/metric badge (`image-card-rating-pill`), and frosted title bar (`image-card-glass-panel`)
 * - Structured metadata row (`📍 Location · Details`)
 * - Hairline-divided footer (`pt-2.5 border-t`) for price/status and interactive action buttons.
 */
export const MasterPatternCard: React.FC<MasterPatternCardProps> = ({
  id,
  testId,
  tone = 'teal',
  categoryKey = 'store',
  customImageUrl,
  itemIdOrIndex = 0,
  darkMode,
  topLeftBadge,
  topRightBadge,
  title,
  titlePrefixSlot,
  titleRightSlot,
  metaLeft,
  metaRightAction,
  bodyContent,
  footerLeft,
  footerRight,
  children,
  onThumbnailClick,
  className = '',
  thumbnailClassName = '',
}) => {
  const [domDark, setDomDark] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? document.documentElement.getAttribute('data-color-mode') === 'dark' ||
        document.documentElement.classList.contains('dark')
      : false
  );

  useEffect(() => {
    if (typeof document === 'undefined' || darkMode !== undefined) return;
    const syncDomMode = () => {
      setDomDark(
        document.documentElement.getAttribute('data-color-mode') === 'dark' ||
          document.documentElement.classList.contains('dark')
      );
    };
    syncDomMode();
    const obs = new MutationObserver(syncDomMode);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-color-mode', 'class'],
    });
    return () => obs.disconnect();
  }, [darkMode]);

  const [showMetaDetails, setShowMetaDetails] = useState<boolean>(false);
  const metaDetailsId = `nk-card-meta-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const isDark = darkMode !== undefined ? darkMode : domDark;
  const toneClasses = PASTEL_CARD_TONES[tone] || PASTEL_CARD_TONES.teal;
  const safeCustomImageUrl =
    safeHttpsUrl(customImageUrl) ??
    (customImageUrl && /^\/(?![/\\])[^\s\\\u0000-\u001f\u007f]*$/.test(customImageUrl) && !customImageUrl.includes('..')
      ? customImageUrl
      : undefined);
  const resolvedStockUrl = safeCustomImageUrl || getProductUnsplashImageUrl(categoryKey, itemIdOrIndex);
  const bgSpec = getCardBackgroundSpec(categoryKey, isDark, resolvedStockUrl);

  return (
    <article
      id={id}
      data-testid={testId}
      data-master-card="true"
      className={`min-w-0 max-w-full rounded-[22px] border ${toneClasses.card} bg-[var(--color-surface)] dark:bg-[#101D26] dark:border-[#1E3646] p-4 sm:p-5 flex flex-col justify-between gap-2 soft-card-surface shadow-sm hover:shadow-md motion-safe:hover:scale-[1.005] motion-safe:active:scale-[0.99] transition-[transform,box-shadow,background-color,border-color,color,opacity] motion-reduce:transition-none group ${className}`}
    >
      <div className="min-w-0 max-w-full space-y-1.5" data-card-layer="1-core">
        {/* Structured Top Image Thumbnail */}
        <div
          data-image-card="true"
          /* Perf (stage 5): gradient only here. The photo itself is the
             lazy <img> below; putting the same URL in backgroundImage too
             fetched it eagerly (defeating loading="lazy" for off-screen
             cards) plus the local fallback SVG. Identity unchanged: the
             img + overlay div already paint the same photo/scrim, and
             onError still swaps in the local SVG fallback. */
          style={{ backgroundImage: bgSpec.overlayGradient }}
          className={`image-bg-card relative overflow-hidden rounded-[18px] p-2.5 min-h-[82px] sm:min-h-[90px] flex flex-col justify-between gap-1 shadow-2xs ${
            onThumbnailClick ? 'cursor-pointer' : ''
          } ${thumbnailClassName}`}
        >
          <img
            src={resolvedStockUrl}
            alt="" aria-hidden="true"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            draggable={false}
            onError={(e) => {
              const target = e.currentTarget;
              // مرة واحدة بس: لو البديل المحلي وقع هو كمان، ما نلفش في حلقة أخطاء.
              if (!target.dataset.fallbackTried && bgSpec.imagePath) {
                target.dataset.fallbackTried = '1';
                target.src = bgSpec.imagePath;
              }
            }}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-85 dark:opacity-80 motion-safe:group-hover:scale-105 transition-transform duration-500 motion-reduce:transition-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background: isDark
                ? 'linear-gradient(to top, rgba(11, 19, 26, 0.95) 0%, rgba(16, 29, 38, 0.62) 52%, rgba(11, 19, 26, 0.28) 100%)'
                : 'linear-gradient(to top, rgba(255, 255, 255, 0.94) 0%, rgba(248, 250, 252, 0.65) 50%, rgba(255, 255, 255, 0.22) 100%)',
            }}
          />

          {onThumbnailClick && (
            <button
              type="button"
              onClick={onThumbnailClick}
              aria-label={typeof title === 'string' && title ? `فتح ${title} / Open ${title}` : 'فتح العنصر / Open item'}
              className={`absolute inset-0 z-[5] rounded-[18px] cursor-pointer ${NEKBAAR_FOCUS_RING}`}
            />
          )}
          <div className="pointer-events-none relative z-10 flex flex-wrap items-center justify-between gap-1.5 min-w-0">
            <span className="image-card-badge px-2.5 py-0.5 rounded-full text-[11px] leading-tight font-extrabold shadow-2xs inline-flex items-center gap-1 leading-snug break-words">
              <span className="inline-flex items-center gap-1 leading-snug break-words">{topLeftBadge}</span>
            </span>
            {topRightBadge && (
              <span
                data-keep-dark-text="true"
                className="image-card-rating-pill px-2 py-0.5 rounded-full text-[11px] leading-tight font-extrabold tabular-nums shrink-0 inline-flex items-center gap-0.5 shadow-2xs"
              >
                {topRightBadge}
              </span>
            )}
          </div>

          <div className="pointer-events-none relative z-10 image-card-glass-panel rounded-[14px] px-2.5 py-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {titlePrefixSlot && <div className="shrink-0">{titlePrefixSlot}</div>}
              <h3 className="image-card-title text-xs sm:text-sm font-extrabold leading-snug break-words">
                {title}
              </h3>
            </div>
            {titleRightSlot ? (
              <div className="pointer-events-auto shrink-0">{titleRightSlot}</div>
            ) : metaLeft ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMetaDetails((prev) => !prev);
                }}
                aria-expanded={showMetaDetails}
                aria-controls={showMetaDetails ? metaDetailsId : undefined}
                aria-label={showMetaDetails ? 'إخفاء التفاصيل / Hide details' : 'عرض التفاصيل / Show details'}
                className={`pointer-events-auto -my-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-[14px] bg-black/15 dark:bg-white/10 text-xs font-extrabold text-[var(--color-text)] dark:text-[#A5F3FC] hover:opacity-90 shrink-0 cursor-pointer ${NEKBAAR_FOCUS_RING}`}
              >
                {showMetaDetails ? '▴' : 'ℹ️'}
              </button>
            ) : null}
          </div>
        </div>

        {/* Layer 3 (Metadata & Tags Carousel): Hidden by default, revealed only on explicit user trigger */}
        {showMetaDetails && (metaLeft || metaRightAction) && (
          <div
            id={metaDetailsId}
            data-card-layer="3-metadata-carousel"
            className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[var(--color-muted)] px-1 py-1 min-w-0 animate-fade-in"
          >
            <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1 leading-snug break-words">
              {metaLeft}
            </div>
            {metaRightAction && <div className="min-w-0 max-w-full ms-auto">{metaRightAction}</div>}
          </div>
        )}

        {/* Optional Body Content */}
        {bodyContent && (
          <div className="text-xs font-semibold text-[var(--color-muted)] dark:text-[#CBD5E1] leading-relaxed px-0.5 break-words">
            {bodyContent}
          </div>
        )}
      </div>

      {/* Layer 2 (Action Footer): Fixed, non-overlapping horizontal action row for primary buttons */}
      {(footerLeft || footerRight) && (
        <div
          data-card-layer="2-action-footer"
          className="pt-3 border-t border-[var(--color-border)]/70 dark:border-[#1E3646] flex flex-wrap items-center justify-between gap-2.5 min-w-0"
        >
          <div className="min-w-0 flex-1 leading-snug break-words">{footerLeft}</div>
          <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 ms-auto">
            {footerRight}
          </div>
        </div>
      )}

      {children}
    </article>
  );
};

export interface TaskFestivalCelebrationProps {
  celebration: {
    id: number;
    titleAr: string;
    titleEn: string;
    subtitleAr?: string;
    subtitleEn?: string;
  } | null;
  language: LanguageCode;
}

const FESTIVAL_PARTICLES: Array<{
  left: string;
  tx: string;
  delay: string;
  glyph: string;
  color: string;
}> = [
  { left: '12%', tx: '-24px', delay: '0ms', glyph: '⭐', color: '#F59E0B' },
  { left: '22%', tx: '18px', delay: '60ms', glyph: '✨', color: '#0D9488' },
  { left: '32%', tx: '-16px', delay: '110ms', glyph: '💛', color: '#FF8C61' },
  { left: '42%', tx: '22px', delay: '30ms', glyph: '🌟', color: '#FBBF24' },
  { left: '50%', tx: '-10px', delay: '80ms', glyph: '🎉', color: '#2DD4BF' },
  { left: '58%', tx: '26px', delay: '40ms', glyph: '⭐', color: '#F59E0B' },
  { left: '68%', tx: '-20px', delay: '95ms', glyph: '🧡', color: '#FF8C61' },
  { left: '78%', tx: '16px', delay: '50ms', glyph: '✨', color: '#14B8A6' },
  { left: '88%', tx: '-22px', delay: '120ms', glyph: '🌟', color: '#FBBF24' },
];

/**
 * Performance-optimized Task & Goal Completion "Festival" Celebration Overlay.
 * Renders floating glowing stars, hearts, and confetti particles with a joyful pill banner.
 */
export const TaskFestivalCelebrationOverlay: React.FC<TaskFestivalCelebrationProps> = ({
  celebration,
  language,
}) => {
  if (!celebration) return null;
  const isEn = language === 'en';

  return (
    <div
      key={celebration.id}
      id="task-festival-celebration"
      data-testid="task-festival-celebration"
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[85] pointer-events-none overflow-hidden flex flex-col items-center justify-start pt-18 sm:pt-20 px-4"
    >
      {/* Joyful Spring Pill Banner */}
      <div className="animate-festival-banner rounded-2xl border border-amber-300/90 dark:border-amber-400/50 bg-white/95 dark:bg-[#142430]/95 backdrop-blur-md px-4 py-2.5 shadow-[0_16px_36px_-8px_rgba(245,158,11,0.35)] flex items-center gap-2.5 max-w-md">
        <NekbaarCharacterPresence variant="duo" mood="celebrate" size={44} sparkles={false} className="shrink-0" />
        <div className="min-w-0 text-start">
          <div className="text-xs sm:text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC] leading-snug break-words">
            {isEn ? celebration.titleEn : celebration.titleAr}
          </div>
          {(celebration.subtitleAr || celebration.subtitleEn) && (
            <div className="text-[11px] font-bold text-[#0f766e] dark:text-[#A5F3FC] leading-snug break-words">
              {isEn ? celebration.subtitleEn : celebration.subtitleAr}
            </div>
          )}
        </div>
      </div>

      {/* Floating Glowing Stars, Hearts & Confetti Particles */}
      <div className="relative w-full max-w-lg h-44 mt-6">
        {FESTIVAL_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            style={
              {
                left: p.left,
                bottom: '0px',
                animationDelay: p.delay,
                color: p.color,
                '--tx': p.tx,
              } as React.CSSProperties
            }
            className="animate-festival-particle absolute text-lg sm:text-xl select-none drop-shadow-xs"
          >
            {p.glyph}
          </span>
        ))}
      </div>
    </div>
  );
};

export type FamilyMoodId = 'calm' | 'excited' | 'cozy' | 'focused';

export interface FamilyMoodBarometerProps {
  language: LanguageCode;
  darkMode?: boolean;
  onSelectMood?: (moodId: FamilyMoodId, message: string) => void;
  onAddRescueTask?: (taskName: string, timeStr: string, kidId: number | null) => void;
}

const FAMILY_MOOD_OPTIONS: Array<{
  id: FamilyMoodId;
  emoji: string;
  labelAr: string;
  labelEn: string;
  vibeAr: string;
  vibeEn: string;
  presetScores: Record<DiagnosticQuestionId, 0 | 50 | 100>;
}> = [
  {
    id: 'calm',
    emoji: '😊',
    labelAr: 'هادئ ومتوازن (مثال 75%)',
    labelEn: 'Calm & Balanced (example 75%)',
    vibeAr: 'مثال تجريبي: جو البيت هادي، والمهام متقسمة بهدوء',
    vibeEn: 'Trial example: a calm home with tasks shared gently',
    presetScores: {
      hamza_sleep: 50,
      hamza_mood: 100,
      laila_coop: 50,
      laila_energy: 100,
      youssef_school: 50,
      youssef_mood: 100,
      parents_energy: 50,
      parents_teamwork: 100,
    },
  },
  {
    id: 'excited',
    emoji: '🤩',
    labelAr: 'طاقة حلوة (مثال 100%)',
    labelEn: 'Good energy (example 100%)',
    vibeAr: 'مثال تجريبي لبيت طاقته حلوة النهارده',
    vibeEn: 'Trial example of a home with good energy today',
    presetScores: {
      hamza_sleep: 100,
      hamza_mood: 100,
      laila_coop: 100,
      laila_energy: 100,
      youssef_school: 100,
      youssef_mood: 100,
      parents_energy: 100,
      parents_teamwork: 100,
    },
  },
  {
    id: 'cozy',
    emoji: '🧸',
    labelAr: 'يحتاج دعم وهدوء (مثال 44%)',
    labelEn: 'Needs Gentle Support (example 44%)',
    vibeAr: 'مثال تجريبي: الطاقة متوسطة، ووقت راحة صغير ممكن يساعد',
    vibeEn: 'Trial example: moderate energy; a short rest may help',
    presetScores: {
      hamza_sleep: 50,
      hamza_mood: 50,
      laila_coop: 0,
      laila_energy: 50,
      youssef_school: 50,
      youssef_mood: 50,
      parents_energy: 50,
      parents_teamwork: 50,
    },
  },
  {
    id: 'focused',
    emoji: '🪫',
    labelAr: 'الطاقة قليلة (مثال 19%)',
    labelEn: 'Low energy (example 19%)',
    vibeAr: 'مثال تجريبي: الطاقة قليلة، فخلّينا نخفف مهام النهارده',
    vibeEn: 'Trial example: low energy, so let’s lighten today’s tasks',
    presetScores: {
      hamza_sleep: 0,
      hamza_mood: 50,
      laila_coop: 0,
      laila_energy: 0,
      youssef_school: 50,
      youssef_mood: 0,
      parents_energy: 0,
      parents_teamwork: 50,
    },
  },
];

type DiagnosticMemberId = 'hamza' | 'laila' | 'youssef' | 'parents';
type DiagnosticQuestionId =
  | 'hamza_sleep'
  | 'hamza_mood'
  | 'laila_coop'
  | 'laila_energy'
  | 'youssef_school'
  | 'youssef_mood'
  | 'parents_energy'
  | 'parents_teamwork';

interface DiagnosticMemberSpec {
  id: DiagnosticMemberId;
  kidId: number | null;
  emoji: string;
  nameAr: string;
  nameEn: string;
  stageAr: string;
  stageEn: string;
  questions: Array<{
    id: DiagnosticQuestionId;
    labelAr: string;
    labelEn: string;
    options: Array<{
      score: 0 | 50 | 100;
      textAr: string;
      textEn: string;
      icon: string;
    }>;
  }>;
  rescuePlanAr: string;
  rescuePlanEn: string;
  rescueTaskAr: string;
  rescueTaskEn: string;
  rescueTime: string;
}

const DIAGNOSTIC_MEMBERS_SPEC: DiagnosticMemberSpec[] = [
  {
    id: 'hamza',
    kidId: 1,
    emoji: '👶🏻',
    nameAr: 'حمزة',
    nameEn: 'Hamza',
    stageAr: 'رضيع · ٦ شهور',
    stageEn: 'Infant · 6m',
    questions: [
      {
        id: 'hamza_sleep',
        labelAr: '١. جودة النوم والقيلولة:',
        labelEn: '1. Sleep & Nap Quality:',
        options: [
          { score: 0, textAr: 'متقطع', textEn: 'Restless', icon: '😴' },
          { score: 50, textAr: 'متوسط', textEn: 'Moderate', icon: '🌙' },
          { score: 100, textAr: 'عميق ومريح', textEn: 'Deep & Calm', icon: '✨' },
        ],
      },
      {
        id: 'hamza_mood',
        labelAr: '٢. المزاج والرضاعة/الأكل:',
        labelEn: '2. Mood & First Feeding:',
        options: [
          { score: 0, textAr: 'مغص/بكاء', textEn: 'Fussy', icon: '🍼' },
          { score: 50, textAr: 'هادئ نسبياً', textEn: 'Calm-ish', icon: '🙂' },
          { score: 100, textAr: 'مبتسم ومرتاح', textEn: 'Happy & Fed', icon: '🥰' },
        ],
      },
    ],
    rescuePlanAr:
      'فكرة بسيطة لمثال حمزة (٦ شهور): حد من الأهل يهدّيه في حضنه شوية، والتاني يرتاح، وبعدها روتين نوم هادي.',
    rescuePlanEn:
      'A gentle idea for the Hamza example (6m): one parent soothes him while the other rests, then a calm bedtime routine.',
    rescueTaskAr: 'روتين مسائي هادي للطفل بالتناوب بين الأهل',
    rescueTaskEn: 'A calm evening routine for the baby, shared by parents',
    rescueTime: '07:15 م',
  },
  {
    id: 'laila',
    kidId: 2,
    emoji: '👧🏻',
    nameAr: 'ليلى',
    nameEn: 'Laila',
    stageAr: 'طفلة · ٤ سنوات',
    stageEn: 'Daughter · 4y',
    questions: [
      {
        id: 'laila_coop',
        labelAr: '١. التعاون ونوبات الغضب:',
        labelEn: '1. Cooperation & Tantrums:',
        options: [
          { score: 0, textAr: 'عناد/غضب', textEn: 'Tantrums', icon: '🌩️' },
          { score: 50, textAr: 'تحتاج تمهيد', textEn: 'Needs Prep', icon: '🤝' },
          { score: 100, textAr: 'متعاونة جداً', textEn: 'Cooperative', icon: '🌸' },
        ],
      },
      {
        id: 'laila_energy',
        labelAr: '٢. طاقة اللعب والحضانة:',
        labelEn: '2. Creative Play & Nursery:',
        options: [
          { score: 0, textAr: 'مرهقة/متعلقة', textEn: 'Clingy/Tired', icon: '🧸' },
          { score: 50, textAr: 'طاقة معتدلة', textEn: 'Balanced', icon: '🎨' },
          { score: 100, textAr: 'مبدعة ومنطلقة', textEn: 'Creative', icon: '🌟' },
        ],
      },
    ],
    rescuePlanAr:
      'فكرة بسيطة لمثال ليلى (٤ سنوات): ١٠ دقايق سوا نسمّي المشاعر ونختار بين نشاطين هاديين.',
    rescuePlanEn:
      'A gentle idea for the Laila example (4y): spend 10 minutes naming feelings and choosing between two calm activities.',
    rescueTaskAr: 'وقت هادي لتسمية المشاعر والتلوين مع الطفل',
    rescueTaskEn: 'Calm feelings and coloring time with your child',
    rescueTime: '04:30 م',
  },
  {
    id: 'youssef',
    kidId: 3,
    emoji: '👦🏻',
    nameAr: 'يوسف',
    nameEn: 'Youssef',
    stageAr: 'الابن الأكبر · ٨ سنوات',
    stageEn: 'Eldest Son · 8y',
    questions: [
      {
        id: 'youssef_school',
        labelAr: '١. استقلالية المدرسة والواجبات:',
        labelEn: '1. School & Homework:',
        options: [
          { score: 0, textAr: 'مشتت', textEn: 'Distracted', icon: '📚' },
          { score: 50, textAr: 'ينجز بتذكير', textEn: 'With Prompts', icon: '✏️' },
          { score: 100, textAr: 'مستقل ومنظم', textEn: 'Independent', icon: '🏆' },
        ],
      },
      {
        id: 'youssef_mood',
        labelAr: '٢. المزاج وتوازن الشاشات:',
        labelEn: '2. Mood & Screen Balance:',
        options: [
          { score: 0, textAr: 'شد على الشاشات', textEn: 'Screen Struggle', icon: '📱' },
          { score: 50, textAr: 'متوازن نسبياً', textEn: 'Balanced', icon: '⚽' },
          { score: 100, textAr: 'نشيط وإيجابي', textEn: 'Active & Great', icon: '🚀' },
        ],
      },
    ],
    rescuePlanAr:
      'فكرة بسيطة لمثال يوسف (٨ سنوات): مؤقت ٢٥ دقيقة للواجب، وبعدها لعب سوا من غير شاشات.',
    rescuePlanEn:
      'A gentle idea for the Youssef example (8y): a 25-minute homework timer, then screen-free play together.',
    rescueTaskAr: '٢٥ دقيقة تركيز للواجب وبعدها لعب من غير شاشات',
    rescueTaskEn: '25 minutes of homework focus, then screen-free play',
    rescueTime: '05:30 م',
  },
  {
    id: 'parents',
    kidId: null,
    emoji: '💑',
    nameAr: 'الأب والأم (مثال)',
    nameEn: 'Parents (example)',
    stageAr: 'مثال تجريبي للأهل',
    stageEn: 'Parents · Family Team',
    questions: [
      {
        id: 'parents_energy',
        labelAr: '١. مستوى طاقة الأهل:',
        labelEn: '1. Parents Energy Level:',
        options: [
          { score: 0, textAr: 'إرهاق عالي', textEn: 'Exhausted', icon: '🪫' },
          { score: 50, textAr: 'طاقة متوسطة', textEn: 'Moderate', icon: '☕' },
          { score: 100, textAr: 'نشاط وروقان', textEn: 'Energized', icon: '🔋' },
        ],
      },
      {
        id: 'parents_teamwork',
        labelAr: '٢. التنسيق وتوزيع المهام:',
        labelEn: '2. Teamwork Coordination:',
        options: [
          { score: 0, textAr: 'ضغط غير موزع', textEn: 'Overloaded', icon: '⚠️' },
          { score: 50, textAr: 'تنسيق جيد', textEn: 'Coordinated', icon: '🤝' },
          { score: 100, textAr: 'تناغم كامل', textEn: 'Full Synergy', icon: '💚' },
        ],
      },
    ],
    rescuePlanAr:
      'فكرة بسيطة للأهل: جرّبوا تناوب ٣٠ دقيقة، واحد مع الأطفال والتاني يرتاح شوية.',
    rescuePlanEn:
      'A gentle idea for parents: try a 30-minute swap, one with the children while the other rests.',
    rescueTaskAr: 'تناوب راحة مسائي بين الأهل (٣٠ دقيقة لكل واحد)',
    rescueTaskEn: 'Evening rest swap between parents (30 minutes each)',
    rescueTime: '08:00 م',
  },
];

/**
 * Interactive Family Pulse & Battery Diagnostic Widget ("اختبار نبض البطارية والبيت اليومي").
 * Parents (Ahmad or Maryam) complete a 30-second check-in answering 2 targeted questions
 * for Hamza (6m), Laila (4y), Youssef (8y), and Ahmad & Maryam.
 * Dynamically calculates an aggregate household percentage (0% to 100%) driving the SVG Half-Circle
 * Gauge Needle & outputting a contextual daily operational rescue plan.
 */
export const FamilyMoodBarometer: React.FC<FamilyMoodBarometerProps> = ({
  language,
  onSelectMood,
  onAddRescueTask,
}) => {
  const isEn = language === 'en';
  const [selectedMood, setSelectedMood] = useState<FamilyMoodId>(() => {
    try {
      const saved = window.sessionStorage.getItem('nekbaar_family_mood_v1');
      if (saved === 'calm' || saved === 'excited' || saved === 'cozy' || saved === 'focused') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'calm';
  });

  const [diagnosticScores, setDiagnosticScores] = useState<Record<DiagnosticQuestionId, 0 | 50 | 100>>(() => {
    try {
      const raw = window.sessionStorage.getItem('nekbaar_family_pulse_scores_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const validScore = (value: unknown, fallback: 0 | 50 | 100): 0 | 50 | 100 =>
            value === 0 || value === 50 || value === 100 ? value : fallback;
          return {
            hamza_sleep: validScore(parsed.hamza_sleep, 50),
            hamza_mood: validScore(parsed.hamza_mood, 100),
            laila_coop: validScore(parsed.laila_coop, 50),
            laila_energy: validScore(parsed.laila_energy, 100),
            youssef_school: validScore(parsed.youssef_school, 100),
            youssef_mood: validScore(parsed.youssef_mood, 50),
            parents_energy: validScore(parsed.parents_energy, 50),
            parents_teamwork: validScore(parsed.parents_teamwork, 100),
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return {
      hamza_sleep: 50,
      hamza_mood: 100,
      laila_coop: 50,
      laila_energy: 100,
      youssef_school: 100,
      youssef_mood: 50,
      parents_energy: 50,
      parents_teamwork: 100,
    };
  });

  const [activeMemberTab, setActiveMemberTab] = useState<DiagnosticMemberId>('hamza');
  const [addedRescueKey, setAddedRescueKey] = useState<string | null>(null);
  const addedRescueRef = useRef<Set<string>>(new Set());
  const gaugeUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gaugeGradientId = `nekbaarHalfCircleGaugeGrad-${gaugeUid}`;
  const gaugeFilterId = `gaugeNeedleShadow-${gaugeUid}`;

  const handleAnswerQuestion = (
    qId: DiagnosticQuestionId,
    score: 0 | 50 | 100,
    memberName: string,
    optLabel: string
  ) => {
    const next = { ...diagnosticScores, [qId]: score };
    setDiagnosticScores(next);
    try {
      window.sessionStorage.setItem('nekbaar_family_pulse_scores_v1', JSON.stringify(next));
    } catch {
      // الاختيار يفضل شغال في الجلسة حتى لو الحفظ المحلي مش متاح.
    }
    const totalVals = Object.values(next) as number[];
    const avg = Math.round(totalVals.reduce((acc, v) => acc + v, 0) / totalVals.length);
    const derivedMood: FamilyMoodId = avg >= 85 ? 'excited' : avg >= 65 ? 'calm' : avg >= 40 ? 'cozy' : 'focused';
    // الاختيار المُعلن يمشي مع النتيجة الفعلية، مش يفضل على مثال قديم.
    setSelectedMood(derivedMood);
    try { window.sessionStorage.setItem('nekbaar_family_mood_v1', derivedMood); } catch { /* جلسة بس */ }
    onSelectMood?.(
      derivedMood,
      isEn
        ? `🔋 Updated the ${memberName} example (${optLabel}) · Example household energy: ${avg}%`
        : `🔋 اتحدّث مثال ${memberName} (${optLabel}) · طاقة البيت في المثال: ${avg}%`
    );
  };

  const handleChooseMood = (opt: (typeof FAMILY_MOOD_OPTIONS)[number]) => {
    setSelectedMood(opt.id);
    setDiagnosticScores(opt.presetScores);
    try {
      window.sessionStorage.setItem('nekbaar_family_mood_v1', opt.id);
      window.sessionStorage.setItem('nekbaar_family_pulse_scores_v1', JSON.stringify(opt.presetScores));
    } catch {
      // ignore storage errors
    }
    onSelectMood?.(opt.id, `${opt.emoji} ${isEn ? opt.vibeEn : opt.vibeAr}`);
  };

  // Calculate per-member battery percentages & aggregate household battery percentage (0% to 100%)
  const memberPercentages: Record<DiagnosticMemberId, number> = {
    hamza: Math.round((diagnosticScores.hamza_sleep + diagnosticScores.hamza_mood) / 2),
    laila: Math.round((diagnosticScores.laila_coop + diagnosticScores.laila_energy) / 2),
    youssef: Math.round((diagnosticScores.youssef_school + diagnosticScores.youssef_mood) / 2),
    parents: Math.round((diagnosticScores.parents_energy + diagnosticScores.parents_teamwork) / 2),
  };

  const energyGaugePercent = Math.round(
    (memberPercentages.hamza +
      memberPercentages.laila +
      memberPercentages.youssef +
      memberPercentages.parents) /
      4
  );

  // Identify lowest-battery family member to tailor the instant operational rescue plan
  const priorityRescueMember = DIAGNOSTIC_MEMBERS_SPEC.reduce((lowest, curr) =>
    memberPercentages[curr.id] < memberPercentages[lowest.id] ? curr : lowest
  , DIAGNOSTIC_MEMBERS_SPEC[0]);

  const activeMoodObj =
    energyGaugePercent >= 85
      ? FAMILY_MOOD_OPTIONS[1]
      : energyGaugePercent >= 65
      ? FAMILY_MOOD_OPTIONS[0]
      : energyGaugePercent >= 40
      ? FAMILY_MOOD_OPTIONS[2]
      : FAMILY_MOOD_OPTIONS[3];

  // Needle angle from -90deg (leftmost 0%) to +90deg (rightmost 100%)
  const needleAngleDeg = Math.round((energyGaugePercent / 100) * 180 - 90);
  // Semicircle arc path length for radius 80 is pi * 80 ≈ 251.3
  const arcTotalLen = 251.3;
  const arcActiveLen = (energyGaugePercent / 100) * arcTotalLen;

  return (
    <div
      id="family-mood-barometer"
      data-testid="family-mood-barometer"
      className="rounded-[22px] border border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] p-5 sm:p-6 soft-card-surface shadow-sm space-y-5"
    >
      {/* Top Header Row: Title + Quick 1-Tap Household Presets */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]/70 dark:border-[#1E3646]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-11 h-11 rounded-[16px] bg-teal-500/15 dark:bg-[#142430] border border-teal-500/30 dark:border-[#1E3646] flex items-center justify-center text-2xl shrink-0">
            🔋
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-black text-[var(--color-text)] dark:text-[#F8FAFC]">
                {isEn
                  ? 'Family energy check-in — trial example'
                  : 'طاقة البيت النهارده — مثال تجريبي'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-teal-500/15 text-[#0f766e] dark:text-[#2DD4BF] text-[11px] leading-tight font-black tabular-nums">
                {energyGaugePercent}% · {isEn ? activeMoodObj.labelEn : activeMoodObj.labelAr}
              </span>
            </div>
            <p className="text-xs font-semibold text-[var(--color-muted)] dark:text-[#CBD5E1]">
              {isEn
                ? 'This is a trial example with sample names. Answer two quick questions to see a gentle idea for today.'
                : 'ده مثال تجريبي بأسماء للتوضيح. جاوبوا سؤالين سريعين عشان تشوفوا فكرة هادية لليوم.'}
            </p>
          </div>
        </div>

        {/* Quick Preset Buttons */}
        <div
          role="group"
          aria-label={isEn ? 'Choose an example mood' : 'اختاروا مثال لمود العيلة'}
          className="flex items-center gap-2 flex-wrap"
        >
          {FAMILY_MOOD_OPTIONS.map((opt) => {
            const isSelected = opt.id === selectedMood;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isSelected}
                data-testid={`mood-option-${opt.id}`}
                onClick={() => handleChooseMood(opt)}
                className={`min-h-[44px] px-3.5 py-2 rounded-[14px] text-xs sm:text-sm font-extrabold border transition-[transform,box-shadow,background-color,border-color,color,opacity] inline-flex items-center gap-1.5 whitespace-normal break-words leading-snug cursor-pointer ${NEKBAAR_FOCUS_RING} ${
                  isSelected
                    ? 'bg-[#0f766e] text-white border-[#0f766e] shadow-2xs'
                    : 'bg-[var(--color-control-muted)] dark:bg-[#142430] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646] hover:border-[#FF8C61]'
                }`}
              >
                <span aria-hidden="true">{opt.emoji}</span>
                <span>{isEn ? opt.labelEn : opt.labelAr}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 1 (FIRST): 2x2 Interactive Member Diagnostic Questions (Hamza 6m, Laila 4y, Youssef 8y, Ahmad & Maryam) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-xs font-black text-[#0f766e] dark:text-[#2DD4BF]">
            {isEn
              ? '1. Answer two quick questions for each example'
              : '١. جاوبوا سؤالين سريعين عن كل مثال'}
          </span>
          <span className="text-[11px] font-bold text-[var(--color-muted)] dark:text-[#94A3B8]">
            {isEn ? 'Tap an answer to update the example below ↓' : 'دوسوا على إجابة عشان المثال اللي تحت يتحدّث ↓'}
          </span>
        </div>

        <div
          id="family-battery-questions-grid"
          data-testid="family-battery-questions-grid"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
        >
          {DIAGNOSTIC_MEMBERS_SPEC.map((member) => {
            const memberPct = memberPercentages[member.id];
            const isHighlighted = activeMemberTab === member.id;
            const memberAccentBorder =
              member.id === 'hamza'
                ? 'border-sky-400/55 bg-sky-50/35 dark:bg-[#142430]/90'
                : member.id === 'laila'
                ? 'border-rose-400/55 bg-rose-50/35 dark:bg-[#142430]/90'
                : member.id === 'youssef'
                ? 'border-amber-400/55 bg-amber-50/35 dark:bg-[#142430]/90'
                : 'border-teal-500/55 bg-teal-50/35 dark:bg-[#142430]/90';

            return (
              <div
                key={member.id}
                data-testid={`diagnostic-card-${member.id}`}
                className={`rounded-[20px] border-2 p-4 flex flex-col justify-between gap-3.5 transition-[transform,box-shadow,background-color,border-color,color,opacity] ${
                  isHighlighted
                    ? `${memberAccentBorder} shadow-xs`
                    : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-muted)]/25 dark:bg-[#0B131A]/60'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="text-xl leading-none shrink-0">{member.emoji}</span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs sm:text-sm font-black text-[var(--color-text)] dark:text-[#F8FAFC] leading-snug break-words">
                        {isEn ? member.nameEn : member.nameAr}
                      </div>
                      <div className="text-[11px] font-bold text-[var(--color-muted)] dark:text-[#94A3B8] leading-snug break-words">
                        {isEn ? member.stageEn : member.stageAr}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-black tabular-nums shrink-0 ${
                      memberPct >= 75
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : memberPct >= 50
                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    ⚡ {memberPct}%
                  </span>
                </div>

                <div className="space-y-3">
                  {member.questions.map((q) => {
                    const currentVal = diagnosticScores[q.id];
                    return (
                      <div key={q.id} className="space-y-1.5">
                        <div className="text-xs font-extrabold text-[var(--color-text)] dark:text-[#CBD5E1] leading-snug break-words">
                          {isEn ? q.labelEn : q.labelAr}
                        </div>
                        <div className="flex flex-wrap items-stretch gap-1.5" role="group" aria-label={isEn ? q.labelEn : q.labelAr}>
                          {q.options.map((opt) => {
                            const isPicked = currentVal === opt.score;
                            return (
                              <button
                                key={opt.score}
                                type="button"
                                data-testid={`diag-q-${q.id}-${opt.score}`}
                                aria-pressed={isPicked}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveMemberTab(member.id);
                                  handleAnswerQuestion(
                                    q.id,
                                    opt.score,
                                    isEn ? member.nameEn : member.nameAr,
                                    isEn ? opt.textEn : opt.textAr
                                  );
                                }}
                                className={`flex-1 min-w-[92px] min-h-[44px] px-3 py-2 rounded-[14px] text-xs sm:text-sm font-extrabold border transition-[transform,box-shadow,background-color,border-color,color,opacity] inline-flex items-center justify-center gap-1.5 text-center whitespace-normal break-words leading-snug cursor-pointer ${NEKBAAR_FOCUS_RING} ${
                                  isPicked
                                    ? 'bg-[#0f766e] text-white border-[#0f766e] shadow-2xs'
                                    : 'bg-[var(--color-surface)] dark:bg-[#101D26] text-[var(--color-text)] dark:text-[#F8FAFC] border-[var(--color-border)] dark:border-[#1E3646] hover:border-[#FF8C61]'
                                }`}
                              >
                                <span aria-hidden="true" className="shrink-0">{opt.icon}</span>
                                <span className="leading-snug break-words">
                                  {isEn ? opt.textEn : opt.textAr}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* STEP 2 (BELOW QUESTIONS): Diagnostic Result, Half-Circle Battery Gauge & Instant Rescue Plan */}
      <div
        id="family-battery-diagnostic-result"
        data-testid="family-battery-diagnostic-result"
        className="pt-3 border-t border-[var(--color-border)]/70 dark:border-[#1E3646] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-xs font-black text-[#a83f1b] dark:text-[#FF8C61]">
            {isEn
              ? '2. Example result and household energy'
              : '٢. نتيجة المثال وطاقة البيت'}
          </span>
          <span className="px-3 py-0.5 rounded-full bg-teal-500/15 text-[#0f766e] dark:text-[#2DD4BF] text-xs font-black tabular-nums">
            {energyGaugePercent}% · {isEn ? activeMoodObj.labelEn : activeMoodObj.labelAr}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Half-Circle Speedometer / Battery Gauge Widget (SVG) + Member Summary Pills */}
          <div className="lg:col-span-5 flex flex-col items-center justify-between rounded-[20px] border border-[var(--color-border)]/70 dark:border-[#1E3646] bg-[var(--color-control-muted)]/35 dark:bg-[#0B131A]/70 p-4 gap-3">
            <div className="relative w-full max-w-[250px] flex flex-col items-center">
              <svg
                data-testid="half-circle-energy-gauge-svg"
                viewBox="0 0 220 128"
                className="w-full h-auto overflow-visible select-none"
                role="img"
                aria-label={
                  isEn
                    ? `Example family energy: ${energyGaugePercent}%`
                    : `مؤشر طاقة العيلة في المثال: ${energyGaugePercent}٪`
                }
              >
                <defs>
                  <linearGradient id={gaugeGradientId} x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#EF4444" />
                    <stop offset="35%" stopColor="#FF8C61" />
                    <stop offset="62%" stopColor="#FBBF24" />
                    <stop offset="84%" stopColor="#34D399" />
                    <stop offset="100%" stopColor="#10B981" />
                  </linearGradient>
                  <filter id={gaugeFilterId} x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.28" />
                  </filter>
                </defs>

                {[-75, -45, -15, 15, 45, 75].map((deg) => {
                  const rad = ((deg - 90) * Math.PI) / 180;
                  const x1 = 110 + 91 * Math.cos(rad);
                  const y1 = 106 + 91 * Math.sin(rad);
                  const x2 = 110 + 97 * Math.cos(rad);
                  const y2 = 106 + 97 * Math.sin(rad);
                  return (
                    <line
                      key={deg}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      className="text-slate-300 dark:text-slate-600"
                    />
                  );
                })}

                <path
                  d="M 30 106 A 80 80 0 0 1 190 106"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="16"
                  strokeLinecap="round"
                  className="text-slate-200/90 dark:text-[#142430]"
                />

                <path
                  d="M 30 106 A 80 80 0 0 1 190 106"
                  fill="none"
                  stroke={`url(#${gaugeGradientId})`}
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeOpacity="0.25"
                />

                <path
                  d="M 30 106 A 80 80 0 0 1 190 106"
                  fill="none"
                  stroke={`url(#${gaugeGradientId})`}
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeDasharray={`${arcActiveLen} ${arcTotalLen}`}
                  className="transition-[stroke-dasharray] duration-[600ms] ease-out motion-reduce:transition-none"
                />

                <text x="16" y="122" textAnchor="middle" className="text-[11px] font-black fill-emerald-600 dark:fill-emerald-400">
                  🌿
                </text>
                <text x="110" y="14" textAnchor="middle" className="text-[11px] font-black fill-amber-500">
                  ⚡
                </text>
                <text x="204" y="122" textAnchor="middle" className="text-[11px] font-black fill-rose-500">
                  🔥
                </text>

                <g
                  data-testid="half-circle-gauge-needle"
                  filter={`url(#${gaugeFilterId})`}
                  className="transition-transform duration-[600ms] ease-out motion-reduce:transition-none"
                  style={{
                    transform: `rotate(${needleAngleDeg}deg)`,
                    transformOrigin: '110px 106px',
                  }}
                >
                  <polygon
                    points="106.5,106 110,36 113.5,106"
                    fill="#0F766E"
                    className="dark:fill-[#2DD4BF]"
                  />
                  <circle cx="110" cy="39" r="3.5" fill="#FF8C61" />
                </g>

                <circle
                  cx="110"
                  cy="106"
                  r="10"
                  fill="#0B131A"
                  className="dark:fill-[#F8FAFC]"
                />
                <circle cx="110" cy="106" r="4.5" fill="#FF8C61" />
              </svg>

              <div className="mt-1 flex items-center justify-between w-full px-1 text-[11px] font-extrabold">
                <span className="text-[#a83f1b] dark:text-[#FF8C61]"><span aria-hidden="true">🌿</span> 0%</span>
                <span
                  data-testid="family-battery-aggregate-pct"
                  className="px-3 py-0.5 rounded-full bg-teal-500/15 text-[#0f766e] dark:text-[#2DD4BF] border border-teal-500/30 text-xs font-black tabular-nums"
                >
                  🔋 {isEn ? `Example energy: ${energyGaugePercent}%` : `طاقة البيت في المثال: ${energyGaugePercent}%`}
                </span>
                <span className="text-emerald-700 dark:text-emerald-400">💚 100%</span>
              </div>
            </div>

            <div className="w-full grid grid-cols-2 gap-2 pt-2 border-t border-[var(--color-border)]/60 dark:border-[#1E3646]">
              {DIAGNOSTIC_MEMBERS_SPEC.map((m) => {
                const pct = memberPercentages[m.id];
                const isFocused = activeMemberTab === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`diagnostic-member-pill-${m.id}`}
                    aria-pressed={isFocused}
                    onClick={() => setActiveMemberTab(m.id)}
                    className={`min-h-11 px-2.5 py-1.5 rounded-[14px] border text-start transition-[transform,box-shadow,background-color,border-color,color,opacity] flex items-center justify-between gap-1.5 cursor-pointer ${NEKBAAR_FOCUS_RING} ${
                      isFocused
                        ? 'border-[#0d9488] bg-teal-500/12 text-[var(--color-text)] dark:text-[#F8FAFC] shadow-2xs'
                        : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-surface)] dark:bg-[#101D26] hover:border-[#0d9488]/60'
                    }`}
                  >
                    <span className="min-w-0 flex-1 text-xs font-black leading-snug truncate">
                      <span aria-hidden="true">{m.emoji}</span> {isEn ? m.nameEn : m.nameAr}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[11px] leading-tight font-black tabular-nums shrink-0 ${
                        pct >= 75
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : pct >= 50
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {pct}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Operational Rescue Plan Card Driven Dynamically by Diagnostic Scores */}
          <div
            id="family-pulse-rescue-plan"
            data-testid="family-pulse-rescue-plan"
            className="lg:col-span-7 rounded-[20px] border border-teal-500/35 dark:border-[#1E3646] bg-gradient-to-r from-teal-500/10 via-amber-500/5 to-teal-500/10 dark:from-[#142430] dark:to-[#0B131A] p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-2xs"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-[#FF8C61]/20 text-[#a83f1b] dark:text-[#FF8C61] text-xs font-black leading-snug">
                  💛 {isEn ? 'A gentle idea for today' : 'فكرة هادية لليوم'}
                </span>
                <span className="px-3 py-1 rounded-full bg-teal-500/15 text-[#0f766e] dark:text-[#2DD4BF] text-xs font-extrabold leading-snug">
                  {priorityRescueMember.emoji}{' '}
                  {isEn
                    ? `Start with: ${priorityRescueMember.nameEn} (${memberPercentages[priorityRescueMember.id]}%)`
                    : `نبدأ بـ: ${priorityRescueMember.nameAr} (${memberPercentages[priorityRescueMember.id]}%)`}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-[var(--color-text)] dark:text-[#F8FAFC] leading-relaxed break-words">
                {isEn ? priorityRescueMember.rescuePlanEn : priorityRescueMember.rescuePlanAr}
              </p>
            </div>

            {onAddRescueTask && (
              <div className="pt-2 border-t border-teal-500/20 flex items-center justify-end">
                <button
                  type="button"
                  data-testid="apply-rescue-plan-btn"
                  aria-disabled={addedRescueKey === `${priorityRescueMember.id}:${energyGaugePercent}` || undefined}
                  onClick={() => {
                    const rescueKey = `${priorityRescueMember.id}:${energyGaugePercent}`;
                    if (addedRescueRef.current.has(rescueKey)) return;
                    addedRescueRef.current.add(rescueKey);
                    setAddedRescueKey(rescueKey);
                    onAddRescueTask(
                      isEn ? priorityRescueMember.rescueTaskEn : priorityRescueMember.rescueTaskAr,
                      priorityRescueMember.rescueTime,
                      null
                    );
                  }}
                  className={`w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-[14px] bg-[#0f766e] hover:bg-[#115e59] text-white text-xs sm:text-sm font-black shadow-xs transition-[transform,box-shadow,background-color,border-color,color,opacity] active:scale-95 cursor-pointer shrink-0 inline-flex items-center justify-center gap-2 disabled:opacity-70 ${NEKBAAR_FOCUS_RING}`}
                >
                  <span aria-hidden="true">＋</span>
                  <span className="leading-snug">
                    {addedRescueKey === `${priorityRescueMember.id}:${energyGaugePercent}` ? (isEn ? 'Added to the routine ✓' : 'اتضافت للروتين ✓') : (isEn ? 'Add this idea to the routine' : 'ضيفوا الفكرة دي للروتين')}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export interface StarOfTheDayCrownBadgeProps {
  language: LanguageCode;
  completedCount?: number;
  onClick?: () => void;
}

/**
 * Glowing "Star of the Day" Crown & Star Micro-Animation Badge for Child Profile Cards.
 */
export const StarOfTheDayCrownBadge: React.FC<StarOfTheDayCrownBadgeProps> = ({
  language,
  completedCount = 1,
  onClick,
}) => {
  const isEn = language === 'en';
  const safeCompletedCount = Number.isFinite(completedCount) ? Math.max(0, Math.floor(completedCount)) : 0;
  const content = (
    <>
      <span aria-hidden="true" className="text-xs leading-none">👑</span>
      <span>{isEn ? 'Star of the Day' : 'نجم اليوم'}</span>
      {safeCompletedCount > 0 && (
        <span className="px-1.5 py-0.5 rounded-full bg-amber-950/15 text-[11px] leading-tight tabular-nums">★ {safeCompletedCount}</span>
      )}
    </>
  );
  const className = `animate-star-crown-badge inline-flex max-w-full flex-wrap items-center justify-center gap-1 px-2.5 py-1 rounded-full text-[11px] leading-tight font-black bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 text-slate-950 border border-amber-500/70 shadow-xs select-none text-center ${onClick ? `min-h-11 min-w-11 cursor-pointer ${NEKBAAR_FOCUS_RING}` : ''}`;
  const title = isEn
    ? `Star of the Day (${safeCompletedCount} milestone${safeCompletedCount === 1 ? '' : 's'} completed)`
    : `نجم اليوم (${safeCompletedCount} إنجاز مكتمل اليوم)`;
  if (!onClick) {
    return <span data-testid="star-of-the-day-badge" className={className} title={title}>{content}</span>;
  }
  return (
    <button
      type="button"
      data-testid="star-of-the-day-badge"
      className={className}
      title={title}
      aria-label={isEn ? `Star of the Day, ${safeCompletedCount} completed` : `نجم اليوم، ${safeCompletedCount} إنجاز مكتمل`}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
    >
      {content}
    </button>
  );
};

/**
 * Prominent, joyful animated SVG illustration of a Boy and a Girl (طفل وطفلة بشكل مكبر ومبهج)
 * used on the initial entry splash / login screen.
 */
export const PlayfulBoyAndGirlSplashSvg: React.FC<{ size?: number }> = ({ size = 260 }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const auraId = `splashAuraGrad-${uid}`;
  const boyShirtId = `boyShirtGrad-${uid}`;
  const girlDressId = `girlDressGrad-${uid}`;
  const skinId = `skinWarmGrad-${uid}`;
  const heartId = `heartCenterGrad-${uid}`;
  return (
  <svg
    width={size}
    height={size}
    viewBox="0 0 260 260"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className="overflow-visible drop-shadow-xl"
  >
    <defs>
      <radialGradient id={auraId} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.38" />
        <stop offset="55%" stopColor="#FF8C61" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#FBBF24" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={boyShirtId} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#0D9488" />
        <stop offset="100%" stopColor="#2DD4BF" />
      </linearGradient>
      <linearGradient id={girlDressId} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FF8C61" />
        <stop offset="100%" stopColor="#F43F5E" />
      </linearGradient>
      <linearGradient id={skinId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFE4C4" />
        <stop offset="100%" stopColor="#F7C59F" />
      </linearGradient>
      <linearGradient id={heartId} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FBBF24" />
        <stop offset="100%" stopColor="#FF8C61" />
      </linearGradient>
    </defs>

    {/* Soft Radiant Ambient Halo */}
    <circle cx="130" cy="130" r="122" fill={`url(#${auraId})`} />

    {/* Floating Joyful Stars & Sparkles */}
    <path
      d="M130 22 L134 32 L145 33 L136 40 L139 51 L130 45 L121 51 L124 40 L115 33 L126 32 Z"
      fill="#FBBF24"
    />
    <circle cx="48" cy="58" r="6" fill="#2DD4BF" />
    <circle cx="212" cy="58" r="6.5" fill="#FF8C61" />
    <circle cx="38" cy="152" r="5" fill="#FBBF24" />
    <circle cx="222" cy="152" r="5" fill="#0D9488" />

    {/* Soft Ground Meadow Shadow */}
    <ellipse cx="130" cy="224" rx="84" ry="14" fill="#0D9488" fillOpacity="0.16" />

    {/* ================= LEFT CHARACTER: JOYFUL BOY ================= */}
    <g>
      <rect x="68" y="186" width="11" height="28" rx="5.5" fill="#1E293B" />
      <rect x="87" y="186" width="11" height="28" rx="5.5" fill="#1E293B" />
      <rect x="63" y="208" width="18" height="10" rx="5" fill="#0D9488" />
      <rect x="85" y="208" width="18" height="10" rx="5" fill="#0D9488" />

      <path
        d="M58 140 C58 126 108 126 108 140 L112 190 C112 195 54 195 54 190 Z"
        fill={`url(#${boyShirtId})`}
      />
      <path
        d="M60 142 C42 130 34 112 40 102"
        stroke={`url(#${skinId})`}
        strokeWidth="12"
        strokeLinecap="round"
      />
      <circle cx="40" cy="100" r="8" fill={`url(#${skinId})`} />
      <path
        d="M104 146 C116 152 122 150 128 144"
        stroke={`url(#${skinId})`}
        strokeWidth="11"
        strokeLinecap="round"
      />

      <circle cx="83" cy="96" r="32" fill={`url(#${skinId})`} />
      <path
        d="M52 92 C50 64 72 54 90 58 C108 58 118 74 114 92 C106 78 94 74 82 75 C68 75 58 82 52 92 Z"
        fill="#1E293B"
      />
      <circle cx="66" cy="64" r="10" fill="#1E293B" />
      <circle cx="84" cy="60" r="11" fill="#1E293B" />
      <circle cx="101" cy="66" r="9" fill="#1E293B" />

      <ellipse cx="66" cy="102" rx="6" ry="3.8" fill="#FB7185" fillOpacity="0.55" />
      <ellipse cx="100" cy="102" rx="6" ry="3.8" fill="#FB7185" fillOpacity="0.55" />
      <circle cx="71" cy="92" r="4.2" fill="#0F172A" />
      <circle cx="95" cy="92" r="4.2" fill="#0F172A" />
      <circle cx="72.5" cy="90.5" r="1.5" fill="#FFFFFF" />
      <circle cx="96.5" cy="90.5" r="1.5" fill="#FFFFFF" />
      <path
        d="M72 104 Q83 116 94 104"
        stroke="#0F172A"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />
    </g>

    {/* ================= RIGHT CHARACTER: JOYFUL GIRL ================= */}
    <g>
      <rect x="162" y="186" width="11" height="28" rx="5.5" fill={`url(#${skinId})`} />
      <rect x="181" y="186" width="11" height="28" rx="5.5" fill={`url(#${skinId})`} />
      <rect x="158" y="208" width="18" height="10" rx="5" fill="#F43F5E" />
      <rect x="179" y="208" width="18" height="10" rx="5" fill="#F43F5E" />

      <circle cx="142" cy="84" r="13" fill="#292524" />
      <circle cx="212" cy="84" r="13" fill="#292524" />
      <circle cx="149" cy="80" r="5" fill="#FBBF24" />
      <circle cx="205" cy="80" r="5" fill="#FBBF24" />

      <path
        d="M154 138 C158 126 196 126 200 138 L212 192 C212 196 142 196 142 192 Z"
        fill={`url(#${girlDressId})`}
      />
      <path
        d="M198 142 C216 130 226 112 220 100"
        stroke={`url(#${skinId})`}
        strokeWidth="12"
        strokeLinecap="round"
      />
      <circle cx="220" cy="98" r="8" fill={`url(#${skinId})`} />
      <path
        d="M156 146 C144 152 138 150 132 144"
        stroke={`url(#${skinId})`}
        strokeWidth="11"
        strokeLinecap="round"
      />

      <circle cx="177" cy="96" r="32" fill={`url(#${skinId})`} />
      <path
        d="M146 92 C146 64 166 56 184 58 C202 60 210 74 208 92 C198 78 188 74 177 74 C164 74 154 80 146 92 Z"
        fill="#292524"
      />

      <ellipse cx="160" cy="102" rx="6" ry="3.8" fill="#FB7185" fillOpacity="0.6" />
      <ellipse cx="194" cy="102" rx="6" ry="3.8" fill="#FB7185" fillOpacity="0.6" />
      <circle cx="165" cy="92" r="4.2" fill="#0F172A" />
      <circle cx="189" cy="92" r="4.2" fill="#0F172A" />
      <circle cx="166.5" cy="90.5" r="1.5" fill="#FFFFFF" />
      <circle cx="190.5" cy="90.5" r="1.5" fill="#FFFFFF" />
      <path
        d="M166 104 Q177 116 188 104"
        stroke="#0F172A"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />
    </g>

    {/* ================= CENTER GLOWING HEART BETWEEN BOY & GIRL ================= */}
    <path
      d="M130 152 C130 152 112 139 112 127 C112 119 119 114 125 117 C128 118 130 121 130 121 C130 121 132 118 135 117 C141 114 148 119 148 127 C148 139 130 152 130 152 Z"
      fill={`url(#${heartId})`}
      stroke="#FFFFFF"
      strokeWidth="3"
    />
  </svg>
  );
};

export interface NekbaarCharacterPresenceProps {
  /** 'duo' = the boy & girl; 'agent' = the Nekbaar helper character. */
  variant?: 'duo' | 'agent';
  /** calm = gentle idle; celebrate = finite success pulse; still = no motion. */
  mood?: 'calm' | 'celebrate' | 'still';
  /** Rendered square size in px. Keep 44–80 for in-app presence. */
  size?: number;
  /** The built-in 2 sparkles; turn off where particles already exist. */
  sparkles?: boolean;
  /** Decorative by default; pass a label only if it carries meaning alone. */
  label?: string;
  className?: string;
}

/**
 * Small, reusable character presence: existing characters + soft halo +
 * at most 2 sparkles, in the exact Nekbaar identity. One per screen
 * region (settings hero, empty state, success moment) — never list rows.
 * All motion stops under prefers-reduced-motion and data-nk-motion="off".
 */
export const NekbaarCharacterPresence: React.FC<NekbaarCharacterPresenceProps> = ({
  variant = 'duo',
  mood = 'calm',
  size = 64,
  sparkles = true,
  label,
  className = '',
}) => {
  const safeSize = Number.isFinite(size) ? Math.min(80, Math.max(44, size)) : 64;
  const safeLabel = label?.trim() ? label.trim().slice(0, 120) : undefined;
  const artMotion =
    mood === 'celebrate'
      ? NEKBAAR_MOTION_CLASSES.celebrate
      : mood === 'calm' && variant === 'agent'
      ? NEKBAAR_MOTION_CLASSES.float
      : '';
  return (
    <span
      data-nekbaar-presence={variant}
      data-presence-mood={mood}
      role={safeLabel ? 'img' : undefined}
      aria-label={safeLabel}
      aria-hidden={safeLabel ? undefined : true}
      className={`${NEKBAAR_PRESENCE_CLASSES.root} ${mood === 'still' ? NEKBAAR_MOTION_CLASSES.motionOff : ''} ${className}`}
      style={{ width: safeSize, height: safeSize }}
    >
      <span aria-hidden="true" className={NEKBAAR_PRESENCE_CLASSES.halo} />
      {sparkles && (
        <>
          <span
            aria-hidden="true"
            className={`${NEKBAAR_PRESENCE_CLASSES.sparkle} ${NEKBAAR_PRESENCE_CLASSES.sparkleTeal}`}
            style={{ top: '-2%', insetInlineStart: '4%', ['--nk-presence-sparkle-size' as string]: '8px' }}
          />
          <span
            aria-hidden="true"
            className={`${NEKBAAR_PRESENCE_CLASSES.sparkle} ${NEKBAAR_PRESENCE_CLASSES.sparkleDelay1}`}
            style={{ top: '12%', insetInlineEnd: '0%', ['--nk-presence-sparkle-size' as string]: '7px' }}
          />
        </>
      )}
      <span className={`${NEKBAAR_PRESENCE_CLASSES.art} ${artMotion}`}>
        {variant === 'agent' ? (
          // نفس شخصية صاحب الحساب (مرجانية للأم) مش صورة ثابتة لكل الناس.
          <NekbaarAgentAvatar size={safeSize} variant="face" halo={false} />
        ) : (
          <PlayfulBoyAndGirlSplashSvg size={safeSize} />
        )}
      </span>
    </span>
  );
};

export interface InteractiveSplashScreenProps {
  visible: boolean;
  fadingOut?: boolean;
  language: LanguageCode;
  darkMode?: boolean;
  onSkipOrFinish: () => void;
}

/**
 * First Login / Splash Intro Screen for نكبر (Nekbaar).
 * Positions the central boy/girl illustration in the upper-middle space,
 * renders the app name in Arabic & English ("نكبر / Nekbaar") and the official slogan
 * in Arabic & English ("مساحة تجمعنا.. وبحبهم نكبر / Our shared space.. growing with love")
 * directly underneath, and places copyright ownership strictly at the very bottom.
 */
export const InteractiveSplashScreen: React.FC<InteractiveSplashScreenProps> = ({
  visible,
  fadingOut = false,
  language,
  darkMode = false,
  onSkipOrFinish,
}) => {
  const [splashLanguage, setSplashLanguage] = useState<LanguageCode>(language);
  const startButtonRef = useRef<HTMLButtonElement | null>(null);
  const splashRootRef = useRef<HTMLDivElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const wasVisibleRef = useRef(false);
  const finishedRef = useRef(false);
  useEffect(() => { if (visible) finishedRef.current = false; }, [visible]);
  const finishOnce = () => {
    if (finishedRef.current || fadingOut) return;
    finishedRef.current = true;
    onSkipOrFinish();
  };
  useEffect(() => { setSplashLanguage(language); }, [language]);
  useEffect(() => {
    if (visible && !wasVisibleRef.current) {
      const active = document.activeElement;
      returnFocusRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
      startButtonRef.current?.focus({ preventScroll: true });
    }
    if (!visible && wasVisibleRef.current && document.activeElement === document.body) {
      const otherModal = document.querySelector('[aria-modal="true"]:not([aria-hidden="true"])');
      if (!otherModal) {
        const target = returnFocusRef.current?.isConnected
          ? returnFocusRef.current
          : document.getElementById('nekbaar-main-content');
        target?.focus({ preventScroll: true });
      }
    }
    wasVisibleRef.current = visible;
  }, [visible]);
  useEffect(() => {
    if (!visible || !fadingOut) return;
    const active = document.activeElement;
    // الاختفاء التدريجي بيخلي الشاشة inert؛ التركيز اللي جواها يرجع
    // لمكانه أو للمحتوى الرئيسي بدل ما يقع على body.
    if (!(active instanceof HTMLElement) || !splashRootRef.current?.contains(active)) return;
    const otherModal = Array.from(document.querySelectorAll('[aria-modal="true"]:not([aria-hidden="true"])'))
      .some((modal) => modal !== splashRootRef.current);
    if (otherModal) return;
    const target = returnFocusRef.current?.isConnected
      ? returnFocusRef.current
      : document.getElementById('nekbaar-main-content');
    target?.focus({ preventScroll: true });
  }, [visible, fadingOut]);
  const isEn = splashLanguage === 'en';
  if (!visible) return null;

  return (
    <div
      ref={splashRootRef}
      id="nekbaar-interactive-splash-screen"
      data-testid="nekbaar-interactive-splash-screen"
      dir={isEn ? 'ltr' : 'rtl'}
      role="dialog"
      aria-modal="true"
      aria-hidden={fadingOut || undefined}
      inert={fadingOut}
      aria-label={isEn ? 'Nekbaar welcome screen' : 'مقدمة تطبيق نكبر'}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.preventDefault(); finishOnce(); return; }
        if (e.key !== 'Tab') return;
        const focusables = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled])'));
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!focusables.includes(document.activeElement as HTMLElement)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
        else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }}
      className={`fixed inset-0 z-[130] flex min-h-dvh w-full flex-col items-center justify-between overflow-y-auto overscroll-contain px-4 sm:px-6 pb-safe pt-safe transition-opacity duration-500 motion-reduce:transition-none ${fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
      style={{
        background: darkMode
          ? 'linear-gradient(160deg, #0B131A 0%, #102B32 52%, #102238 100%)'
          : 'linear-gradient(160deg, #F8FAFC 0%, #E8F8F5 48%, #EFF6FF 100%)',
      }}
    >
      <GeometricBackdropPattern idPrefix="splash-screen" darkMode={darkMode} />
      <div aria-hidden="true" className="pointer-events-none absolute -top-28 -end-28 h-96 w-96 rounded-full bg-teal-400/20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -start-28 h-96 w-96 rounded-full bg-sky-400/20 blur-3xl" />

      <div className="relative z-10 flex w-full max-w-md flex-1 flex-col items-center justify-center py-3 text-center nk-splash-content">
        <button type="button" data-testid="splash-language-toggle" onClick={() => setSplashLanguage((current) => current === 'ar' ? 'en' : 'ar')} className={`absolute top-2 end-0 min-h-11 rounded-full border border-teal-700/20 bg-white/75 px-4 text-xs font-extrabold text-teal-800 shadow-sm backdrop-blur dark:bg-white/10 dark:text-teal-200 ${NEKBAAR_FOCUS_RING}`}>{isEn ? 'العربية' : 'English'}</button>
        <div className="mb-2 flex items-center gap-2 rounded-full border border-teal-600/15 bg-white/65 px-3.5 py-1.5 shadow-sm backdrop-blur dark:border-teal-300/15 dark:bg-white/5">
          <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
          <span className="text-[11px] font-extrabold tracking-[0.14em] text-teal-800 dark:text-teal-200">{isEn ? "A SPACE FOR FAMILIES" : "مساحة الأسرة"}</span>
        </div>

        <div className="relative mb-2 flex h-32 w-32 items-center justify-center sm:h-36 sm:w-36">
          <span aria-hidden="true" className="absolute inset-0 rounded-full border border-teal-500/20" />
          <span aria-hidden="true" className="absolute inset-2 rounded-full border border-dashed border-sky-500/25 animate-[spin_32s_linear_infinite] motion-reduce:animate-none" />
          <div className="relative flex h-28 w-28 items-center justify-center rounded-[22px] border border-white/80 bg-white/90 shadow-[0_20px_50px_-22px_rgba(13,148,136,0.35)] dark:border-white/10 dark:bg-[#142430] sm:h-32 sm:w-32">
            <PlayfulBoyAndGirlSplashSvg size={116} />
          </div>
        </div>

        <div className="space-y-1.5">
          <h1 data-testid="splash-brand-title" className="flex flex-wrap items-center justify-center gap-x-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            <span>نكبر</span>
          </h1>
          <p data-testid="splash-brand-slogan" className="text-sm font-extrabold leading-6 text-slate-700 dark:text-slate-200">
            مساحة تجمعنا.. وبحبهم نكبر
          </p>
          {isEn && <p className="text-[11px] font-semibold leading-5 text-slate-600 dark:text-slate-300">A space that brings us together — we grow with their love.</p>}
          <p className="mx-auto max-w-xs text-[11px] font-semibold leading-5 text-slate-600 dark:text-slate-300">
            {isEn ? 'One space for your family’s day and your children’s details.' : 'مساحة واحدة تجمع يوم أسرتكم وتفاصيل أطفالكم'}
          </p>
        </div>

        <div className="nk-splash-feature-grid mt-4 grid w-full grid-cols-1 min-[420px]:grid-cols-2 gap-2 text-start" dir={isEn ? 'ltr' : 'rtl'}>
          <div className="nk-splash-feature">
            <span className="nk-splash-feature-icon" aria-hidden="true">🌱</span>
            <span><b>{isEn ? 'Your children' : 'أطفالكم'}</b><small style={{ fontSize: '11px', lineHeight: 1.35 }}>{isEn ? 'Growth, health follow-up & memories' : 'النمو ومتابعة الصحة والذكريات'}</small></span>
          </div>
          <div className="nk-splash-feature">
            {/* نفس بلاطة وحجم الأيقونة، بس بشخصية مساعد نكبر بدل ✨ — قص الوش زي الأفاتار الموحد. */}
            <span className="nk-splash-feature-icon overflow-hidden" aria-hidden="true">
              <NekbaarAgentAvatar size={34} variant="face" halo={false} />
            </span>
            <span><b>{isEn ? 'Nekbaar Helper' : 'مساعد نكبر'}</b><small style={{ fontSize: '11px', lineHeight: 1.35 }}>{isEn ? 'Trial ideas for family routines' : 'أفكار تجريبية لروتين الأسرة'}</small></span>
          </div>
          <div className="nk-splash-feature">
            <span className="nk-splash-feature-icon" aria-hidden="true">🤝</span>
            <span><b>{isEn ? 'Family community' : 'مجتمع الأسرة'}</b><small style={{ fontSize: '11px', lineHeight: 1.35 }}>{isEn ? 'Examples and parents’ moments' : 'أمثلة ولحظات من الأهل'}</small></span>
          </div>
          <div className="nk-splash-feature">
            <span className="nk-splash-feature-icon" aria-hidden="true">🛍️</span>
            <span><b>{isEn ? 'Family store — preview' : 'متجر الأسرة — معاينة'}</b><small style={{ fontSize: '11px', lineHeight: 1.35 }}>{isEn ? 'Examples only; buying is not active yet' : 'أمثلة بس، والشراء لسه مش مفعّل'}</small></span>
          </div>
        </div>

        <div className="mt-4 w-full max-w-[250px]">
          <button
            ref={startButtonRef}
            type="button"
            onClick={finishOnce}
            tabIndex={fadingOut ? -1 : undefined}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-teal-700 to-cyan-700 px-7 text-[13px] font-extrabold text-white shadow-lg shadow-teal-700/20 transition-transform motion-safe:active:scale-95 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-500"
          >
            {isEn ? 'Start exploring' : 'يلا نبدأ'}
            <span aria-hidden="true">{isEn ? '→' : '←'}</span>
          </button>
          <p className="mt-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">{isEn ? 'Take a look around at your pace' : 'شوفوا مساحة أسرتكم على مهلكم'}</p>
        </div>
      </div>

      <footer data-testid="splash-bottom-copyright" className="relative z-10 w-full border-t border-teal-700/10 py-4 text-center text-[11px] font-bold text-slate-600 dark:border-white/10 dark:text-slate-300">
        {isEn ? `Nekbaar © ${new Date().getFullYear()}` : `نكبر © ${String(new Date().getFullYear()).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])}`}
      </footer>
    </div>
  );
};

