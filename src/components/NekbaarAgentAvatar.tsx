import React from 'react';
import { NEKBAAR_AGENT_IMAGE } from '../assets/nekbaarAgentImage';

export interface NekbaarAgentAvatarProps {
  /** الحجم بالبكسل — واضح من 24 لحد 48، ويكبر للترحيب. */
  size?: number;
  className?: string;
  /** face: قص قريب للوش للأيقونات الصغيرة. full: الشخصية أوضح للترحيب. */
  variant?: 'face' | 'full';
  /** هالة تيل/مرجاني خفيفة من هوية نكبر. */
  halo?: boolean;
  /**
   * زخرفي افتراضيًا لأن جنبه دايمًا نص/aria-label بيقول «مساعد نكبر».
   * مرّر alt بس لو الأفاتار لوحده من غير نص.
   */
  alt?: string;
  eager?: boolean;
}

/**
 * أفاتار مساعد نكبر الموحد — نفس الشخصية في كل مكان.
 * القص مضبوط بحيث الهوائيات المرجانية والكوفية يفضلوا جوه الدايرة
 * حتى في 24px (قص أضيق من كده بيقصّهم بره الحافة)، والهالة بترقّ
 * في الأحجام الصغيرة عشان ما تاكلش الوش.
 */
export const NekbaarAgentAvatar: React.FC<NekbaarAgentAvatarProps> = ({
  size = 40,
  className = '',
  variant = 'face',
  halo = true,
  alt,
  eager = false,
}) => (
  <span
    data-testid="nekbaar-agent-avatar"
    aria-hidden={alt ? undefined : true}
    className={`relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-[#e6f4f1] dark:bg-[#142430] ${
      halo
        ? size < 40
          ? 'shadow-[0_0_0_2px_rgba(13,148,136,0.6)]'
          : 'shadow-[0_0_0_2px_rgba(13,148,136,0.55),0_0_0_4px_rgba(232,106,61,0.28)]'
        : 'ring-1 ring-[#0d9488]/40'
    } ${className}`}
    style={{ width: size, height: size }}
  >
    <img
      src={NEKBAAR_AGENT_IMAGE}
      alt={alt ?? ''}
      aria-hidden={alt ? undefined : true}
      draggable={false}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className="pointer-events-none h-full w-full object-cover"
      style={{
        objectPosition: '50% 38%',
        transform: variant === 'face' ? 'scale(1.45)' : 'scale(1.05)',
        transformOrigin: variant === 'face' ? '50% 38%' : '50% 42%',
      }}
    />
  </span>
);

export default NekbaarAgentAvatar;
