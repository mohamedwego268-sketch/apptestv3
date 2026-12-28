import React from 'react';
import {
  LanguageCode,
  ParentThemeRole,
} from '../domain/familySpaceCore';
import { NEKBAAR_FOCUS_RING, SoftFilledIcon } from './DesignSystem';
import { useNekbaarAgentProfile } from './NekbaarAgentAvatar';

export interface HeaderBarProfileSpec {
  role: ParentThemeRole;
  displayNameAr: string;
  displayNameEn: string;
  badgeBgCss: string;
  badgeTextCss: string;
  badgeBorderCss: string;
}

// الخصائص اللي الهيدر بيستخدمها فعلًا بس — خصائص زيادة بأوبجكتات
// جديدة كل رسم كانت بتكسر memo وتعيد رسم الهيدر مع كل توست/سكرول.
export interface HeaderBarProps {
  lang: LanguageCode;
  darkMode: boolean;
  unreadNotifCount: number;
  activePage: string;
  onNavigate: (page: any) => void;
  onOpenProfileDrawer: () => void;
  isProfileDrawerOpen?: boolean;
  isScrolled: boolean;
}

export const HeaderBar: React.FC<HeaderBarProps> = React.memo(({
  lang,
  darkMode,
  unreadNotifCount,
  activePage,
  onNavigate,
  onOpenProfileDrawer,
  isProfileDrawerOpen = false,
  isScrolled,
}) => {
  const isEn = lang === 'en';
  const safeUnreadCount = Number.isFinite(unreadNotifCount) ? Math.max(0, Math.floor(unreadNotifCount)) : 0;
  const { motionEnabled } = useNekbaarAgentProfile();
  // حضور الشخصية الدائم مكانه زر المساعد في التنقل السفلي — الهيدر للشعار
  // والشعار النصي بس، من غير وش تاني بيتنفس فوق كل شاشة.

  return (
    <header
      id="main-sticky-header"
      data-testid="minimal-top-header-bar"
      className={`sticky top-0 z-50 transition-[background-color,border-color,box-shadow] duration-200 motion-reduce:transition-none ${motionEnabled ? '' : 'nk-agent-still'} ${
        isScrolled
          ? 'glass-sticky-header shadow-xs border-b border-gray-200/80 dark:border-[#1E3646]'
          : 'bg-[var(--color-surface)]/95 dark:bg-[#101D26]/95 border-b border-gray-200/60 dark:border-[#1E3646]'
      }`}
    >
      <div className="nekbaar-header-inner w-full max-w-[430px] mx-auto grid grid-cols-[minmax(0,1fr)_96px] items-center gap-2 px-3 py-2 min-h-[62px]">
        {/* Start: Brand Logo + Official Slogan */}
        <button
          id="brand-home-btn"
          type="button"
          onClick={() => onNavigate('home')}
          aria-current={activePage === 'home' ? 'page' : undefined}
          aria-label={isEn ? 'Nekbaar — Home' : 'نكبر — الرئيسية'}
          title={isEn ? 'Back to Home' : 'الرجوع للرئيسية'}
          className={`flex min-h-11 min-w-0 w-full items-center gap-2 rounded-[14px] text-start group cursor-pointer ${NEKBAAR_FOCUS_RING}`}
        >
          <div className={`w-9 h-9 rounded-[14px] bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white flex items-center justify-center shadow-2xs transition-transform motion-reduce:transition-none motion-reduce:group-hover:scale-100 shrink-0 ${motionEnabled ? 'group-hover:scale-105' : ''}`}>
            <svg
              width="16"
              height="16"
              viewBox="0 0 36 36"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <circle cx="12.5" cy="11.5" r="3.2" fill="#FFFFFF" />
              <circle cx="23.5" cy="11.5" r="3.2" fill="#FFFFFF" />
              <circle cx="18" cy="15.5" r="2.6" fill="#FDE68A" />
              <path
                d="M7.5 23.5C7.5 19.8 10.6 17.5 14.2 17.5H21.8C25.4 17.5 28.5 19.8 28.5 23.5V25.2C28.5 26.5 27.4 27.5 26.1 27.5H9.9C8.6 27.5 7.5 26.5 7.5 25.2V23.5Z"
                fill="#FFFFFF"
                fillOpacity="0.92"
              />
              <path
                d="M18 25.2C18 25.2 13.5 22.3 13.5 19.8C13.5 18.5 14.5 17.6 15.7 17.6C16.6 17.6 17.5 18.1 18 18.9C18.5 18.1 19.4 17.6 20.3 17.6C21.5 17.6 22.5 18.5 22.5 19.8C22.5 22.3 18 25.2 18 25.2Z"
                fill="#FF8C61"
              />
            </svg>
          </div>
          <div className="min-w-0 flex-1 leading-[1.25]">
            <span className="block font-extrabold text-[13px] tracking-tight text-[var(--color-text)] dark:text-[#F8FAFC] truncate">
              {isEn ? 'Nekbaar' : 'نكبر'}
            </span>
            <span className="mt-0.5 block max-w-full whitespace-normal break-words text-[11px] font-bold leading-[1.35] text-[#0f766e] dark:text-[#2DD4BF]">
              {isEn ? 'Growing together with love' : 'مساحة تجمعنا.. وبحبهم نكبر'}
            </span>
          </div>
        </button>

        {/* End: Compact Notifications Bell + Slidebar Drawer Button */}
        <div className="nekbaar-header-actions flex w-24 shrink-0 items-center justify-end gap-2">
          {/* 1. Notifications Bell */}
          <button
            id="header-notifications-btn"
            data-testid="header-notifications-btn"
            type="button"
            onClick={() => onNavigate('notifications')}
            aria-label={
              safeUnreadCount > 0
                ? isEn
                  ? `Notifications (${safeUnreadCount} unread)`
                  : `الإشعارات (${safeUnreadCount} غير مقروءة)`
                : isEn
                ? 'Notifications'
                : 'الإشعارات'
            }
            aria-current={activePage === 'notifications' ? 'page' : undefined}
            title={isEn ? 'Family alerts and parent support' : 'تنبيهات الأسرة ورسائل دعم الأب والأم'}
            className={`relative min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-[14px] border flex items-center justify-center transition-[border-color,background-color,transform] motion-reduce:transition-none motion-reduce:active:scale-100 cursor-pointer ${motionEnabled ? 'active:scale-95' : ''} ${NEKBAAR_FOCUS_RING} ${
              activePage === 'notifications'
                ? 'border-[#0d9488] bg-[#0d9488]/12'
                : 'border-[var(--color-border)] dark:border-[#1E3646] bg-[var(--color-control-bg)] dark:bg-[#142430] hover:border-[#0d9488]'
            }`}
          >
            <SoftFilledIcon id="notifications" size={16} />
            {safeUnreadCount > 0 && (
              <span
                aria-hidden="true"
                data-testid="header-notifications-badge"
                className="absolute -top-1 -end-1 z-10 min-w-[18px] h-[18px] px-1 rounded-full bg-[#c75025] text-white text-[11px] leading-none font-extrabold flex items-center justify-center tabular-nums shadow-2xs"
              >
                {safeUnreadCount > 99 ? '99+' : safeUnreadCount}
              </span>
            )}
          </button>

          {/* 2. Slidebar Menu Button */}
          <button
            id="header-slidebar-menu-btn"
            data-testid="header-slidebar-menu-btn"
            type="button"
            onClick={onOpenProfileDrawer}
            aria-haspopup="dialog"
            aria-expanded={isProfileDrawerOpen}
            aria-controls="master-control-slidebar"
            aria-label={isEn ? 'Open menu — family account, quick settings and navigation' : 'فتح القائمة — حساب الأسرة والإعدادات السريعة والتنقل'}
            title={isEn ? 'Account, quick settings and navigation' : 'الحساب والإعدادات السريعة والتنقل'}
            className={`nekbaar-header-menu-btn relative inline-flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-[14px] ${NEKBAAR_FOCUS_RING} border border-[var(--color-border)] bg-[var(--color-control-bg)] text-[var(--color-text)] shadow-2xs transition-[border-color,background-color,transform] hover:border-[#0d9488] ${motionEnabled ? 'active:scale-95' : ''} motion-reduce:transition-none motion-reduce:active:scale-100 dark:border-[#1E3646] dark:bg-[#142430] dark:text-[#F8FAFC]`}
          >
            <span className="flex flex-col items-center justify-center gap-[3px] w-3.5" aria-hidden="true">
              <span
                className={`block w-3.5 h-[1.8px] rounded-full ${
                  darkMode ? 'bg-[#F8FAFC]' : 'bg-slate-800'
                }`}
              />
              <span
                className={`block w-3.5 h-[1.8px] rounded-full ${
                  darkMode ? 'bg-[#2DD4BF]' : 'bg-[#0d9488]'
                }`}
              />
              <span
                className={`block w-2.5 h-[1.8px] rounded-full self-end ${
                  darkMode ? 'bg-[#F8FAFC]' : 'bg-slate-800'
                }`}
              />
            </span>
            <span className="sr-only">{isEn ? 'Menu' : 'القائمة'}</span>
          </button>
        </div>
      </div>
    </header>
  );
});
