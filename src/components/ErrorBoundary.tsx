import React from 'react';
import { NekbaarAgentMoment } from './NekbaarAgentAvatar';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): AppErrorBoundaryState {
    // رسالة الخطأ الخام ما بتتخزنش ولا بتتعرض — الشاشة لطيفة وآمنة بس.
    return { hasError: true };
  }

  handleResetAndRetry = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      // بره سياق التطبيق: لغة المستند هي آخر لغة اختارها المستخدم فعلًا.
      const isEn =
        typeof document !== 'undefined' && document.documentElement.lang.toLowerCase().startsWith('en');
      return (
        <div
          dir={isEn ? 'ltr' : 'rtl'}
          role="alert"
          aria-labelledby="app-error-boundary-title"
          aria-describedby="app-error-boundary-detail"
          data-testid="app-error-boundary-fallback"
          className="min-h-screen flex items-center justify-center p-4 bg-[#FAF7F2] dark:bg-[#0B141A] text-slate-900 dark:text-[#F8FAFC]"
        >
          <div className="w-full max-w-md rounded-3xl border border-teal-500/35 bg-white dark:bg-[#101D26] p-6 space-y-4 text-center shadow-xl">
            {/* جرعة حضور هادية واحدة وقت الخطأ — بره الـProvider فالشخصية
                محايدة من غير افتراض دور، والحركة من المصدر الموحد فإيقافها بيسري هنا كمان. */}
            <NekbaarAgentMoment kind="error" size={52} announce={false} language={isEn ? 'en' : 'ar'} className="mx-auto w-fit max-w-full text-start" />
            <div className="space-y-2">
              <h1 id="app-error-boundary-title" className="text-lg font-black">
                {isEn ? 'Something small went wrong showing this page' : 'حصلت مشكلة صغيرة أثناء عرض الصفحة'}
              </h1>
              <p id="app-error-boundary-detail" className="text-xs font-semibold text-slate-600 dark:text-[#CBD5E1] leading-relaxed">
                {isEn
                  ? 'Your family data was not deleted by this screen 💛 Restart the app, and if it happens again, try again in a little while.'
                  : 'بيانات الأسرة ما اتحذفتش بسبب الشاشة دي 💛 أعيدوا تشغيل التطبيق، ولو المشكلة اتكررت جرّبوا تاني بعد شوية.'}
              </p>
            </div>
            <div className="flex items-center justify-center pt-1">
              <button
                type="button"
                autoFocus
                onClick={this.handleResetAndRetry}
                className="min-h-[48px] min-w-[44px] px-5 py-2.5 rounded-xl text-xs font-black bg-[#0f766e] hover:bg-[#115e59] text-white transition-colors motion-reduce:transition-none cursor-pointer focus:outline-none focus-visible:ring-[3px] focus-visible:ring-[#0d9488] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#101D26]"
              >
                {isEn ? 'Restart the app' : 'إعادة تشغيل التطبيق'}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
