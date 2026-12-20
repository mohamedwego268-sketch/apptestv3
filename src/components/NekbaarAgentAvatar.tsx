import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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

/**
 * سياق حضور الشخصيتين المشترك — مصدر واحد لكل الأقسام:
 * profile بيقول مين صاحب الحساب (mother مرجانية / father / child / neutral تيل)،
 * وmotionEnabled بيحترم اختيار إيقاف الحركة في كل مكان مرة واحدة.
 * الأفاتار وNekbaarAgentMoment بيقروه افتراضيًا، وأي prop صريح بيغلبه
 * (مثلًا المساعد بيفرض neutral لحد ما اللي بيكلمه يختار دوره بنفسه).
 */
export interface NekbaarAgentProfileContextValue {
  profile: NekbaarAgentProfile;
  motionEnabled: boolean;
  /** موجود بس جوه Provider — بيحدّث الحركة لكل الأقسام وبيتخزن محليًا. */
  setMotionEnabled?: (enabled: boolean) => void;
  toggleMotionEnabled?: () => void;
}

export interface NekbaarAgentProfileProviderProps {
  /** شخصية صاحب الحساب — الافتراضي neutral، ما بنفترضش دور بصمت. */
  profile?: NekbaarAgentProfile;
  /**
   * حركة متحكَّم فيها من بره لو اتمررت. من غيرها المصدر الموحد تحت
   * بيديرها: بيقرأ اختيار الجهاز المحفوظ وبيحفظ أي تغيير.
   */
  motionEnabled?: boolean;
  onMotionEnabledChange?: (enabled: boolean) => void;
  children: React.ReactNode;
}

/**
 * مصدر إيقاف الحركة الواحد للتطبيق كله — المساعد وكلاسات nk-motion معًا.
 * تاريخيًا كان فيه مفتاحان: nekbaar-agent-motion (المساعد: on/off)
 * وnekbaar-motion-off-v1 (الإعدادات: 1=واقفة/0=شغالة). الترحيل بيحترم
 * الاتنين: أي «إيقاف» قديم بيكسب، وبعدها المفتاحان بيتكتبوا مع بعض دايمًا
 * عشان شاشة الإعدادات تفضل شايفة نفس الاختيار، وdata-nk-motion على
 * <html> هو اللي بيهدّي كلاسات الحركة العامة من أول تحميل.
 */
const NEKBAAR_AGENT_MOTION_STORAGE_KEY = 'nekbaar-agent-motion';
const NEKBAAR_SETTINGS_MOTION_STORAGE_KEY = 'nekbaar-motion-off-v1';
const NEKBAAR_MOTION_CHANGE_EVENT = 'nekbaar-motion-change';

/** قراءة الاختيار المحفوظ مع ترحيل المفتاحين القدام — الإيقاف بيكسب عند التعارض. */
export const readNekbaarMotionEnabled = (fromStorageOnly = false): boolean => {
  if (!fromStorageOnly && typeof document !== 'undefined') {
    // القيمة الحية على <html> أحدث حاجة في الجلسة (مثلًا تبديل الإعدادات
    // لو التخزين نفسه مش متاح)، فهي اللي بتتكلم الأول.
    const live = document.documentElement.dataset.nkMotion;
    if (live === 'off') return false;
    if (live === 'on') return true;
  }
  try {
    const agent = window.localStorage.getItem(NEKBAAR_AGENT_MOTION_STORAGE_KEY);
    const settings = window.localStorage.getItem(NEKBAAR_SETTINGS_MOTION_STORAGE_KEY);
    if (agent === 'off' || settings === '1') return false;
    if (agent === 'on' || settings === '0') return true;
  } catch {
    /* تخزين محلي اختياري على الجهاز بس */
  }
  return true;
};

/** تطبيق الاختيار مرة واحدة: المفتاحان معًا + data-nk-motion + إشعار المستمعين. */
export const applyNekbaarMotionEnabled = (enabled: boolean): void => {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.nkMotion = enabled ? 'on' : 'off';
  }
  try {
    window.localStorage.setItem(NEKBAAR_AGENT_MOTION_STORAGE_KEY, enabled ? 'on' : 'off');
    window.localStorage.setItem(NEKBAAR_SETTINGS_MOTION_STORAGE_KEY, enabled ? '0' : '1');
  } catch {
    /* الاختيار يفضل شغال في الجلسة حتى لو التخزين مش متاح */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<boolean>(NEKBAAR_MOTION_CHANGE_EVENT, { detail: enabled }),
    );
  }
};

/**
 * متابعة أي تغيير جاي من بره المصدر: تبديل الإعدادات بيغيّر
 * data-nk-motion بس، وتبويب تاني بيغيّر التخزين — الاتنين بيتتبنّوا هنا
 * وبيتزامنوا على المفتاحين. بيرجع دالة إلغاء الاشتراك.
 */
const subscribeNekbaarMotion = (
  onChange: (enabled: boolean, persist?: boolean) => void,
): (() => void) => {
  if (typeof window === 'undefined') return () => undefined;
  const onEvent = (event: Event) => {
    const detail = (event as CustomEvent<boolean>).detail;
    if (typeof detail === 'boolean') onChange(detail);
  };
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === NEKBAAR_AGENT_MOTION_STORAGE_KEY ||
      event.key === NEKBAAR_SETTINGS_MOTION_STORAGE_KEY
    ) {
      // مسح التخزين كله (خروج/خصوصية) ما يعيدش كتابة مفاتيح الحركة من جديد.
      onChange(readNekbaarMotionEnabled(true), event.key !== null);
    }
  };
  window.addEventListener(NEKBAAR_MOTION_CHANGE_EVENT, onEvent);
  window.addEventListener('storage', onStorage);
  let observer: MutationObserver | null = null;
  if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
    observer = new MutationObserver(() => {
      const live = document.documentElement.dataset.nkMotion;
      if (live === 'off' || live === 'on') onChange(live === 'on');
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-nk-motion'],
    });
  }
  return () => {
    window.removeEventListener(NEKBAAR_MOTION_CHANGE_EVENT, onEvent);
    window.removeEventListener('storage', onStorage);
    observer?.disconnect();
  };
};

// من أول تحميل وقبل أول رسم: ترحيل المفتاحين القدام وتطبيق الاختيار على
// <html>، فكلاسات nk-motion والمساعد يهدوا معًا من غير وميض حركة.
if (typeof window !== 'undefined') {
  applyNekbaarMotionEnabled(readNekbaarMotionEnabled(true));
}

const NekbaarAgentProfileContext = createContext<NekbaarAgentProfileContextValue | null>(null);

export const NekbaarAgentProfileProvider: React.FC<NekbaarAgentProfileProviderProps> = ({
  profile = 'neutral',
  motionEnabled: controlledMotionEnabled,
  onMotionEnabledChange,
  children,
}) => {
  const [uncontrolledMotionEnabled, setUncontrolledMotionEnabled] =
    useState<boolean>(readNekbaarMotionEnabled);
  const motionEnabled = controlledMotionEnabled ?? uncontrolledMotionEnabled;
  const motionEnabledRef = useRef(motionEnabled);
  motionEnabledRef.current = motionEnabled;

  const setMotionEnabled = useCallback(
    (enabled: boolean) => {
      if (controlledMotionEnabled === undefined) {
        // المرجع بيتحدّث قبل التطبيق عشان حدث المزامنة ما يرجعش لنا كتغيير جديد.
        motionEnabledRef.current = enabled;
        setUncontrolledMotionEnabled(enabled);
        applyNekbaarMotionEnabled(enabled);
      }
      onMotionEnabledChange?.(enabled);
    },
    [controlledMotionEnabled, onMotionEnabledChange],
  );

  const toggleMotionEnabled = useCallback(() => {
    setMotionEnabled(!motionEnabledRef.current);
  }, [setMotionEnabled]);

  // التطبيق قبل الرسم + تبنّي أي تبديل خارجي (إعدادات/تبويب تاني) مرة واحدة.
  useLayoutEffect(() => {
    if (controlledMotionEnabled !== undefined) {
      applyNekbaarMotionEnabled(controlledMotionEnabled);
    }
  }, [controlledMotionEnabled]);
  useEffect(() => {
    if (controlledMotionEnabled !== undefined) return undefined;
    return subscribeNekbaarMotion((enabled, persist = true) => {
      if (enabled === motionEnabledRef.current) return;
      motionEnabledRef.current = enabled;
      setUncontrolledMotionEnabled(enabled);
      if (!persist) {
        document.documentElement.dataset.nkMotion = enabled ? 'on' : 'off';
        return;
      }
      // مزامنة المفتاحين من غير ما نعيد إشعار نفسنا بلا داعي:
      // apply بيبعت حدث بنفس القيمة والمستمع بيعدّيه بالمقارنة فوق.
      applyNekbaarMotionEnabled(enabled);
    });
  }, [controlledMotionEnabled]);

  const value = useMemo<NekbaarAgentProfileContextValue>(
    () => ({ profile, motionEnabled, setMotionEnabled, toggleMotionEnabled }),
    [profile, motionEnabled, setMotionEnabled, toggleMotionEnabled],
  );

  return (
    <NekbaarAgentProfileContext.Provider value={value}>{children}</NekbaarAgentProfileContext.Provider>
  );
};

/**
 * قراءة سياق الشخصية/الحركة. بره الـProvider (شاشة الخطأ مثلًا) الشخصية
 * بتفضل neutral من غير افتراض دور، لكن الحركة بتقرأ نفس المصدر الموحد
 * وبتتابع تبديله — فإيقاف الحركة بيسري حتى هناك.
 */
export const useNekbaarAgentProfile = (): NekbaarAgentProfileContextValue => {
  const context = useContext(NekbaarAgentProfileContext);
  const [fallbackMotionEnabled, setFallbackMotionEnabled] =
    useState<boolean>(readNekbaarMotionEnabled);
  const fallbackMotionRef = useRef(fallbackMotionEnabled);
  fallbackMotionRef.current = fallbackMotionEnabled;

  useEffect(() => {
    if (context) return undefined;
    return subscribeNekbaarMotion((enabled) => {
      if (enabled === fallbackMotionRef.current) return;
      fallbackMotionRef.current = enabled;
      setFallbackMotionEnabled(enabled);
    });
  }, [context]);

  const setMotionEnabled = useCallback((enabled: boolean) => {
    fallbackMotionRef.current = enabled;
    setFallbackMotionEnabled(enabled);
    applyNekbaarMotionEnabled(enabled);
  }, []);
  const toggleMotionEnabled = useCallback(() => {
    setMotionEnabled(!fallbackMotionRef.current);
  }, [setMotionEnabled]);

  return (
    context ?? {
      profile: 'neutral',
      motionEnabled: fallbackMotionEnabled,
      setMotionEnabled,
      toggleMotionEnabled,
    }
  );
};


/**
 * حبس تركيز موحّد للمودالات والدرج في نطاق المساعد: تركيز أولي،
 * Tab بيلف جوه بس، Escape بيقفل (لو اتمرر)، قفل سكرول الخلفية،
 * وإرجاع التركيز للي فتح — من غير ما يسرقه لو مودال تاني فتح مكانه.
 * المودال الأعلى بس بيرد لو فيه أكتر من واحد مفتوح.
 * العنصر الجذري لازم ياخد ref ده وtabIndex={-1}.
 */
export interface NekbaarDialogFocusOptions {
  open: boolean;
  /** من غيرها Escape ما بيقفلش (بوابة تسجيل إلزامية مثلًا). */
  onEscape?: () => void;
  /** container: الجذر نفسه (الأهدى، من غير لوحة مفاتيح). first: أول عنصر أو [data-dialog-initial-focus]. */
  initialFocus?: 'container' | 'first';
}

// كل مودال مسجل بعقدته، عشان إغلاق الأعلى يرجّع التركيز جوه اللي لسه
// مفتوح تحته — مش لزرار بره المودال الباقي ولا لفراغ الصفحة.
const nekbaarDialogStack: Array<{ token: symbol; node: HTMLElement }> = [];
const nekbaarTopDialogToken = (): symbol | undefined =>
  nekbaarDialogStack[nekbaarDialogStack.length - 1]?.token;
let nekbaarScrollLockCount = 0;
let nekbaarPrevBodyOverflow = '';
const NEKBAAR_FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

export const useNekbaarDialogFocus = <T extends HTMLElement = HTMLDivElement>(
  options: NekbaarDialogFocusOptions,
): React.RefObject<T | null> => {
  const dialogRef = useRef<T | null>(null);
  const escapeRef = useRef(options.onEscape);
  escapeRef.current = options.onEscape;
  const { open, initialFocus = 'container' } = options;

  useEffect(() => {
    if (!open) return undefined;
    const node = dialogRef.current;
    if (!node) return undefined;
    const token = Symbol('nekbaar-dialog');
    nekbaarDialogStack.push({ token, node });
    const previouslyFocused =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body &&
      !node.contains(document.activeElement)
        ? document.activeElement
        : null;

    if (nekbaarScrollLockCount === 0) {
      nekbaarPrevBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    nekbaarScrollLockCount += 1;

    const isFocusable = (el: HTMLElement): boolean =>
      !el.closest('[aria-hidden="true"], [inert]') &&
      !(el as HTMLButtonElement).disabled &&
      (el as HTMLInputElement).type !== 'hidden' &&
      el.getClientRects().length > 0 &&
      window.getComputedStyle(el).visibility !== 'hidden';
    const focusables = (): HTMLElement[] =>
      Array.from(node.querySelectorAll<HTMLElement>(NEKBAAR_FOCUSABLE_SELECTOR)).filter(isFocusable);

    const markedInitial = node.querySelector<HTMLElement>('[data-dialog-initial-focus]');
    const initial =
      initialFocus === 'first'
        ? (markedInitial && isFocusable(markedInitial) ? markedInitial : focusables()[0] ?? node)
        : node;
    initial.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      // Escape/Tab أثناء تركيب نص (IME) للكتابة نفسها، مش لقفل المودال.
      if (event.isComposing) return;
      if (nekbaarTopDialogToken() !== token) return;
      if (event.key === 'Escape' && escapeRef.current) {
        event.preventDefault();
        escapeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        node.focus({ preventScroll: true });
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !active || !node.contains(active);
      if (event.shiftKey && (outside || active === first || active === node)) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && (outside || active === last)) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKeyDown);

    // لو العنصر المركّز اتشال أو اتعطّل والمودال لسه مفتوح (حذف مهمة،
    // إغلاق نموذج، زر بقى disabled بعد الحفظ) التركيز ما يضيعش على body:
    // يرجع لجذر المودال بهدوء، وTab يكمل من أول عنصر.
    let lastFocusedInside: HTMLElement | null =
      document.activeElement instanceof HTMLElement && node.contains(document.activeElement)
        ? document.activeElement
        : null;
    const onFocusIn = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement && node.contains(event.target)) {
        lastFocusedInside = event.target;
      }
    };
    node.addEventListener('focusin', onFocusIn);
    const focusRecovery =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            if (nekbaarTopDialogToken() !== token) return;
            const active = document.activeElement;
            const lost =
              !active || active === document.body || !active.isConnected;
            // أداء: أغلب الطفرات (كتابة/حركة) والتركيز سليم جوه المودال —
            // ما نقيسش layout ولا computed style إلا لو التركيز ضاع فعلًا،
            // أو العنصر المركّز بقى معطّل/مخفي عن قارئ الشاشة.
            const activeInvalid =
              active instanceof HTMLElement &&
              node.contains(active) &&
              ((active as HTMLButtonElement).disabled ||
                active.closest('[aria-hidden="true"], [inert]') !== null);
            if (!lost && !activeInvalid) return;
            const lastGone =
              lastFocusedInside !== null &&
              (!lastFocusedInside.isConnected ||
                (lastFocusedInside as HTMLButtonElement).disabled ||
                lastFocusedInside.closest('[aria-hidden="true"], [inert]') !== null ||
                lastFocusedInside.getClientRects().length === 0 ||
                window.getComputedStyle(lastFocusedInside).visibility === 'hidden');
            if (lost && !lastGone && lastFocusedInside && lastFocusedInside !== node) {
              // التركيز ضاع (ضغطة على مساحة مش قابلة للتركيز مثلًا)
              // والعنصر الأخير لسه سليم: يرجع له بدل ما يهرب بره المودال.
              lastFocusedInside.focus({ preventScroll: true });
            } else if ((lost && lastGone) || activeInvalid) {
              lastFocusedInside = node;
              node.focus({ preventScroll: true });
            }
          })
        : null;
    focusRecovery?.observe(node, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'hidden', 'class', 'style', 'aria-hidden', 'inert'],
    });

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      node.removeEventListener('focusin', onFocusIn);
      focusRecovery?.disconnect();
      const index = nekbaarDialogStack.findIndex((entry) => entry.token === token);
      if (index >= 0) nekbaarDialogStack.splice(index, 1);
      nekbaarScrollLockCount = Math.max(0, nekbaarScrollLockCount - 1);
      if (nekbaarScrollLockCount === 0) {
        document.body.style.overflow = nekbaarPrevBodyOverflow;
      }
      // إرجاع هادي: لو مودال تاني خد التركيز خلاص، ما نسرقوش منه.
      // ولو لسه فيه مودال مفتوح تحت، التركيز ما يهربش براه لزرار الفتح
      // الأصلي ولا يضيع على body لو اللي فتح اتشال — يرجع جوه الباقي.
      requestAnimationFrame(() => {
        const active = document.activeElement;
        const focusLost = !active || active === document.body || !active.isConnected;
        const remaining = nekbaarDialogStack[nekbaarDialogStack.length - 1];
        if (remaining) {
          if (active instanceof HTMLElement && remaining.node.contains(active)) return;
          if (
            focusLost &&
            previouslyFocused?.isConnected &&
            remaining.node.contains(previouslyFocused)
          ) {
            previouslyFocused.focus({ preventScroll: true });
          } else if (remaining.node.isConnected) {
            remaining.node.focus({ preventScroll: true });
          }
          return;
        }
        if (focusLost && previouslyFocused?.isConnected) {
          previouslyFocused.focus({ preventScroll: true });
        }
      });
    };
  }, [open, initialFocus]);

  return dialogRef;
};

export interface NekbaarAgentAvatarProps {
  /** الحجم بالبكسل — واضح من 24 لحد 48، ويكبر للترحيب. */
  size?: number;
  className?: string;
  /** face: قص قريب للوش للأيقونات الصغيرة. full: الشخصية أوضح للترحيب. */
  variant?: 'face' | 'full';
  /** شخصية الأم المرجانية لما profile=mother، والأصلية التيل لغيرها. من غيرها بيقرأ السياق المشترك. */
  profile?: NekbaarAgentProfile;
  /** حالة الحركة البصرية (ترحيب/تفكير/احتفال). */
  mood?: NekbaarAgentMood;
  /**
   * حيّ: ميلان 3D خفيف مع المؤشر/اللمس + تنفس وطفو هادئ.
   * للهيدر والترحيب بس، مش للأيقونات الصغيرة.
   */
  lively?: boolean;
  /** إيقاف الحركة من إعداد المستخدم — بيوقف الميلان والأنيميشن كله. من غيرها بيقرأ السياق المشترك. */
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
@keyframes nk-agent-moment-in { 0% { opacity: 0; transform: translateY(6px) scale(.98); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes nk-agent-halo { 0%,100% { opacity: .45; transform: scale(1); } 50% { opacity: .9; transform: scale(1.06); } }
.nk-agent-still, .nk-agent-still * { animation: none !important; transition: none !important; }
.nk-agent-still *:active { transform: none !important; }
/* فوكس واضح موحّد جوه النوافذ اللي بتطلبها صراحة (المخطط مثلًا) —
   من غير ما نعدّل كل زرار، وبلون هوية نكبر التيل. */
.nk-dialog-focus :is(button, a, input, select, textarea, [tabindex]):focus-visible {
  outline: 3px solid #0d9488; outline-offset: 2px;
}
/* مدخلات النوافذ 16px على الشاشات الضيقة عشان iOS ما يزوّمش عند التركيز. */
@media (max-width: 640px) {
  .nk-dialog-focus :is(input, select, textarea) { font-size: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .nk-agent-motion, .nk-agent-motion * { animation: none !important; transition: none !important; }
  .nk-agent-motion *:active { transform: none !important; }
}
`;

/** الكي فريمز بتتحقن مرة واحدة بس مهما تعددت الشخصيات على الشاشة. */
const ensureAgentKeyframes = (): void => {
  if (typeof document === 'undefined' || document.getElementById('nk-agent-keyframes')) return;
  const style = document.createElement('style');
  style.id = 'nk-agent-keyframes';
  style.textContent = AGENT_KEYFRAMES;
  document.head.appendChild(style);
};
if (typeof window !== 'undefined') ensureAgentKeyframes();

/**
 * أفاتار مساعد نكبر الموحد — نفس الشخصيتين في كل مكان، والتبديل بينهم
 * crossfade ناعم مع scale خفيف. الأم مرجانية بهالة دافية، والباقي تيل.
 * الهالة بترقّ في الأحجام الصغيرة عشان ما تاكلش الوش.
 * memo: خصائصه بدائية والسياق ثابت ما لم تتغير الشخصية/الحركة، فما
 * بيترسمش من جديد مع كل رسم للأب (سكرول/توست/كتابة في قسم تاني).
 */
export const NekbaarAgentAvatar: React.FC<NekbaarAgentAvatarProps> = React.memo(({
  size = 40,
  className = '',
  variant = 'face',
  profile: profileProp,
  mood = 'idle',
  lively = false,
  motionEnabled: motionEnabledProp,
  halo = true,
  alt,
  eager = false,
}) => {
  // السياق المشترك هو الافتراضي، والـprop الصريح دايمًا بيغلب.
  const agentContext = useNekbaarAgentProfile();
  const profile = profileProp ?? agentContext.profile;
  const motionEnabled = motionEnabledProp ?? agentContext.motionEnabled;
  const isMother = profile === 'mother';
  const animated = motionEnabled && (lively || mood !== 'idle');
  const showDecor = size >= 44 && mood !== 'idle';

  // ميلان 3D خفيف بيتبع المؤشر/اللمس — طبقات: ميلان بره، تنفس جوه، لمعة فوق.
  const [tilt, setTilt] = useState<{ x: number; y: number } | null>(null);
  const frameRef = useRef<number | null>(null);

  const onPointerMove = (event: React.PointerEvent<HTMLSpanElement>) => {
    // الميلان للماوس بس — اللمس للسكرول والضغط، من غير حركة تحت الصباع.
    if (!lively || !motionEnabled || event.pointerType !== 'mouse') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() =>
      setTilt({ x: Math.max(-5, Math.min(5, -py * 9)), y: Math.max(-6, Math.min(6, px * 10)) }),
    );
  };
  const resetTilt = () => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    setTilt(null);
  };
  // إيقاف الحركة وهي شغالة يرجّع الشخصية لوضعها الهادي فورًا.
  useEffect(() => {
    if (!lively || !motionEnabled) resetTilt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lively, motionEnabled]);
  // فك التركيب يلغي إطار الميلان المعلّق — مفيش تحديث بعد الاختفاء.
  useEffect(
    () => () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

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
        : 'nk-agent-breath 4.6s ease-in-out 3';

  // صورة واحدة بس في الـDOM عادةً — التانية بتتركّب لحظة التبديل للـcrossfade
  // وبعدين بتتشال، فمفيش فك ترميز مضاعف في كل أفاتار على الشاشة.
  const activeKind: 'mother' | 'original' = isMother ? 'mother' : 'original';
  const [renderedKinds, setRenderedKinds] = useState<Array<'mother' | 'original'>>([activeKind]);
  const [visibleKind, setVisibleKind] = useState<'mother' | 'original'>(activeKind);
  const visibleKindRef = useRef(visibleKind);
  visibleKindRef.current = visibleKind;
  const activeKindRef = useRef(activeKind);
  activeKindRef.current = activeKind;
  useEffect(() => {
    if (activeKind === visibleKindRef.current) {
      setRenderedKinds([activeKind]);
      return undefined;
    }
    if (!motionEnabled) {
      setVisibleKind(activeKind);
      setRenderedKinds([activeKind]);
      return undefined;
    }
    setRenderedKinds((prev) => (prev.includes(activeKind) ? prev : [...prev, activeKind]));
    let innerFrame = 0;
    const outerFrame = requestAnimationFrame(() => {
      innerFrame = requestAnimationFrame(() => {
        if (activeKindRef.current === activeKind) setVisibleKind(activeKind);
      });
    });
    const timer = window.setTimeout(() => {
      if (activeKindRef.current === activeKind) setRenderedKinds([activeKind]);
    }, 700);
    return () => {
      cancelAnimationFrame(outerFrame);
      cancelAnimationFrame(innerFrame);
      window.clearTimeout(timer);
    };
  }, [activeKind, motionEnabled]);

  const renderImage = (kind: 'mother' | 'original', active: boolean) => {
    const crop = CROP[kind][variant];
    return (
      <img
        key={kind}
        src={kind === 'mother' ? NEKBAAR_AGENT_MOTHER_IMAGE : NEKBAAR_AGENT_IMAGE}
        alt={active ? (alt ?? '') : ''}
        aria-hidden={active && alt ? undefined : true}
        draggable={false}
        width={size}
        height={size}
        loading={eager ? 'eager' : 'lazy'}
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

      {/* هالة نابضة ورا الشخصية وقت التفكير/الاحتفال */}
      {showDecor && (mood === 'thinking' || mood === 'celebrate') && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[9%] rounded-full"
          style={{
            background: isMother
              ? 'radial-gradient(circle, rgba(232,106,61,0.38) 0%, rgba(244,114,182,0.14) 55%, transparent 72%)'
              : 'radial-gradient(circle, rgba(13,148,136,0.34) 0%, rgba(232,106,61,0.12) 55%, transparent 72%)',
            animation: animated ? 'nk-agent-halo 2.6s ease-in-out infinite' : undefined,
          }}
        />
      )}

      {/* طبقة الميلان ثلاثي الإحساس */}
      <span
        className={`relative block h-full w-full overflow-hidden rounded-full ${
          isMother ? 'bg-[#fdeee6] dark:bg-[#2a1a16]' : 'bg-[#e6f4f1] dark:bg-[#142430]'
        } ${haloShadow}`}
        style={{
          transform: tilt ? `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale(1.015)` : undefined,
          transformStyle: 'preserve-3d',
          transition: motionEnabled
            ? tilt
              ? 'transform 90ms ease-out, box-shadow 520ms ease, background-color 520ms ease'
              : 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 520ms ease, background-color 520ms ease'
            : 'none',
          willChange: tilt ? 'transform' : undefined,
        }}
      >
        {/* طبقة التنفس/الطفو والحالات */}
        <span
          className="absolute inset-0 block"
          style={{ animation: bodyAnimation, willChange: animated ? 'transform' : undefined }}
        >
          {renderedKinds.map((kind) => renderImage(kind, kind === visibleKind))}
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
                animation: animated ? `nk-agent-twinkle 2.4s ease-in-out ${p.delay} 3 both` : undefined,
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
});

/** نوع جرعة الحضور الصغيرة — بيحدد المزاج والرسالة الافتراضية والزخرفة. */
export type NekbaarAgentMomentKind = 'welcome' | 'empty' | 'success' | 'error' | 'loading';

export interface NekbaarAgentMomentProps {
  kind?: NekbaarAgentMomentKind;
  /** كلمة تشجيع قصيرة — من غيرها رسالة افتراضية صادقة حسب النوع واللغة. */
  message?: React.ReactNode;
  /** سطر تاني اختياري أصغر، لما الجرعة محتاجة توضيح بسيط. */
  detail?: React.ReactNode;
  language?: 'ar' | 'en';
  /** من غيرها بيقرأ السياق المشترك. */
  profile?: NekbaarAgentProfile;
  /** من غيرها بيقرأ السياق المشترك — وprefers-reduced-motion بيوقف الحركة دايمًا. */
  motionEnabled?: boolean;
  /** حجم الأفاتار بالبكسل — الافتراضي 44 عشان يفضل واضح ولمسه مريح. */
  size?: number;
  /** card: بطاقة مدورة خفيفة. inline: من غير بطاقة، للصفوف والفقاعات. */
  variant?: 'card' | 'inline';
  /** زر إجراء اختياري واحد — لمس 44px على الأقل. */
  actionLabel?: string;
  onAction?: () => void;
  /** إعلان لقارئ الشاشة (status/alert حسب النوع). اقفله لو اللي حواليه بيعلن أصلًا. */
  announce?: boolean;
  className?: string;
  'data-testid'?: string;
}

const MOMENT_DEFAULTS: Record<
  NekbaarAgentMomentKind,
  { mood: NekbaarAgentMood; ar: string; en: string; glyphs: Array<{ glyph: string; color: string }> }
> = {
  welcome: {
    mood: 'welcome',
    ar: 'أهلًا بيك في نكبر 💛',
    en: 'Welcome to Nekbaar 💛',
    glyphs: [
      { glyph: '★', color: '#e86a3d' },
      { glyph: '♥', color: '#f472b6' },
    ],
  },
  empty: {
    mood: 'welcome',
    ar: 'لسه مفيش حاجة هنا — نبدأ بخطوة صغيرة؟ 💛',
    en: 'Nothing here yet — shall we start small? 💛',
    glyphs: [{ glyph: '★', color: '#0d9488' }],
  },
  success: {
    mood: 'celebrate',
    ar: 'برافو! خلصت 💛',
    en: 'Bravo! Done 💛',
    glyphs: [
      { glyph: '♥', color: '#e86a3d' },
      { glyph: '★', color: '#f59e0b' },
      { glyph: '♥', color: '#f472b6' },
    ],
  },
  error: {
    mood: 'idle',
    ar: 'أنا جنبك — هنحاول تاني بهدوء 💛',
    en: "I'm right here — let's try again calmly 💛",
    glyphs: [{ glyph: '♥', color: '#e86a3d' }],
  },
  loading: {
    mood: 'thinking',
    ar: 'لحظة واحدة… بجهّزها ليك 💛',
    en: 'One moment… getting it ready 💛',
    glyphs: [{ glyph: '★', color: '#0d9488' }],
  },
};

/**
 * جرعة حضور صغيرة قابلة لإعادة الاستخدام: أفاتار + كلمة تشجيع قصيرة
 * + نجوم/قلوب خفيفة عند الحاجة. للترحيب والفراغ والنجاح والخطأ والتحميل —
 * جرعات صغيرة من غير زحمة، وبتقرأ الشخصية والحركة من السياق افتراضيًا.
 * مثال: <NekbaarAgentMoment kind="empty" language={lang} actionLabel="ابدأ" onAction={...} />
 */
export const NekbaarAgentMoment: React.FC<NekbaarAgentMomentProps> = React.memo(({
  kind = 'welcome',
  message,
  detail,
  language = 'ar',
  profile: profileProp,
  motionEnabled: motionEnabledProp,
  size = 44,
  variant = 'card',
  actionLabel,
  onAction,
  announce = true,
  className = '',
  'data-testid': dataTestId,
}) => {
  const agentContext = useNekbaarAgentProfile();
  const profile = profileProp ?? agentContext.profile;
  const motionEnabled = motionEnabledProp ?? agentContext.motionEnabled;
  const defaults = MOMENT_DEFAULTS[kind];
  const isMother = profile === 'mother';
  // الأفاتار نفسه بيزخرف من حجم 44 (نجوم/قلوب)، فالرموز هنا للأحجام
  // الأصغر بس — جرعة واحدة مش طبقتين فوق بعض.
  const showGlyphs = size < 44 && (kind === 'welcome' || kind === 'success' || kind === 'empty');

  return (
    <div
      data-testid={dataTestId ?? 'nekbaar-agent-moment'}
      data-kind={kind}
      data-profile={profile}
      role={announce ? (kind === 'error' ? 'alert' : 'status') : undefined}
      aria-live={announce && kind !== 'error' ? 'polite' : undefined}
      className={`nk-agent-motion relative flex min-h-[44px] max-w-full flex-wrap items-center gap-3 ${
        variant === 'card'
          ? `rounded-3xl border px-3.5 py-2.5 shadow-2xs ${
              isMother
                ? 'border-[#e86a3d]/35 bg-[#fdf1ea] dark:border-[#e86a3d]/30 dark:bg-[#241813]'
                : 'border-[#0d9488]/30 bg-[#eaf5f3] dark:border-[#0d9488]/35 dark:bg-[#10222b]'
            }`
          : ''
      } ${motionEnabled ? '' : 'nk-agent-still'} ${className}`}
      style={{
        animation: motionEnabled ? 'nk-agent-moment-in 420ms cubic-bezier(0.22, 1, 0.36, 1) both' : undefined,
      }}
    >
      <span className="relative shrink-0">
        <NekbaarAgentAvatar
          size={size}
          variant={size >= 56 ? 'full' : 'face'}
          profile={profile}
          mood={defaults.mood}
          lively={kind === 'welcome'}
          motionEnabled={motionEnabled}
        />
        {showGlyphs &&
          defaults.glyphs.map((g, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="pointer-events-none absolute -top-1 z-10 leading-none"
              style={{
                insetInlineEnd: i === 0 ? '-18%' : 'auto',
                insetInlineStart: i === 0 ? 'auto' : '-14%',
                color: g.color,
                fontSize: Math.max(10, Math.round(size * 0.26)),
                animation: motionEnabled
                  ? kind === 'success'
                    ? `nk-agent-float-up 1.5s ease-out ${i * 0.18}s 2 both`
                    : `nk-agent-twinkle 2.4s ease-in-out ${i * 0.7}s 3 both`
                  : undefined,
              }}
            >
              {g.glyph}
            </span>
          ))}
      </span>
      <span className="min-w-0 flex-1 basis-40">
        <span className="block text-sm font-black leading-snug text-[var(--color-text)] dark:text-[#F8FAFC]">
          {message ?? (language === 'en' ? defaults.en : defaults.ar)}
        </span>
        {detail && (
          <span className="mt-0.5 block text-xs font-semibold leading-relaxed text-[var(--color-muted)] dark:text-[#94A3B8]">
            {detail}
          </span>
        )}
      </span>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className={`ms-auto min-h-[44px] min-w-[44px] shrink-0 rounded-full px-4 py-2 text-xs font-black text-white transition-colors motion-reduce:transition-none cursor-pointer focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0d9488] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)] ${
            isMother ? 'bg-[#c2512c] hover:bg-[#a8431f]' : 'bg-[#0f766e] hover:bg-[#115e59]'
          }`}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
});

/**
 * الثنائي معًا لأول انطباع بس (استقبال/قبل اختيار الدور):
 * الأم المرجانية والأب التيل جنب بعض بهوية نكبر نفسها، من غير أي
 * افتراض مين اللي بيستخدم. زخرفي — النص اللي جنبه بيقول المعنى.
 * الحركة من السياق الموحد، وprefers-reduced-motion بيهدّيها دايمًا
 * من كلاسات الأفاتار نفسه.
 */
export const NekbaarAgentDuo: React.FC<{
  size?: number;
  mood?: NekbaarAgentMood;
  lively?: boolean;
  className?: string;
  'data-testid'?: string;
}> = React.memo(({ size = 56, mood = 'welcome', lively = true, className = '', 'data-testid': dataTestId }) => {
  const { motionEnabled } = useNekbaarAgentProfile();
  const safeSize = Math.max(32, Math.min(96, Math.round(size) || 56));
  // هالة كل شخصية بتطلع ~9% بره جسمها؛ بنحجز لها مكان جوه صندوق
  // الثنائي نفسه عشان ما تعملش overflow أفقي على موبايل ضيق،
  // والمسافة بين الشخصيتين تفضل زي ما هي بالظبط.
  const haloReserve = Math.ceil(safeSize * 0.1);
  return (
    <span
      data-testid={dataTestId ?? 'nekbaar-agent-duo'}
      aria-hidden="true"
      className={`relative inline-flex max-w-full shrink-0 items-end ${className}`}
      style={{ width: Math.round(safeSize * 1.62) + haloReserve * 2, height: safeSize }}
    >
      <span className="absolute bottom-0 z-10" style={{ insetInlineStart: haloReserve }}>
        <NekbaarAgentAvatar size={safeSize} variant="full" profile="mother" mood={mood} lively={lively} motionEnabled={motionEnabled} eager />
      </span>
      <span className="absolute bottom-0" style={{ insetInlineEnd: haloReserve }}>
        <NekbaarAgentAvatar size={Math.round(safeSize * 0.88)} variant="full" profile="father" mood={mood} lively={lively} motionEnabled={motionEnabled} eager />
      </span>
    </span>
  );
});

export default NekbaarAgentAvatar;
