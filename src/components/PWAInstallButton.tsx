import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'topbar' | 'auth';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'topbar' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [guideMode, setGuideMode] = useState<'ios' | 'android' | null>(null);

  if (isInstalled) {
    return null;
  }

  const buttonClass =
    variant === 'auth'
      ? 'w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-[#0f4c81]/30 dark:border-sky-500/40 text-[#0f4c81] dark:text-sky-400 bg-sky-50/60 dark:bg-sky-950/30 hover:bg-sky-100 dark:hover:bg-sky-950/60 transition-colors whitespace-nowrap cursor-pointer'
      : 'flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0f4c81] hover:bg-[#0c3c66] text-white whitespace-nowrap shrink-0 cursor-pointer';

  if (isInstallable) {
    return (
      <button type="button" onClick={() => void install()} className={buttonClass}>
        <Download className="w-3.5 h-3.5" />
        <span>تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS || isAndroid) {
    const mode = isIOS ? 'ios' : 'android';
    return (
      <>
        <button
          type="button"
          onClick={() => setGuideMode(mode)}
          className={
            variant === 'auth'
              ? buttonClass
              : 'flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer'
          }
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span className={variant === 'auth' ? '' : 'hidden sm:inline'}>
            {isIOS ? 'تثبيت على iOS' : 'تثبيت على أندرويد'}
          </span>
        </button>

        {guideMode && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setGuideMode(null)}
          >
            <div
              dir="rtl"
              className="w-full max-w-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xl text-right"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 mb-3">
                <h3 className="text-base font-bold text-[#0f4c81] dark:text-sky-400">
                  {guideMode === 'ios'
                    ? 'تثبيت التطبيق على iPhone / iPad'
                    : 'تثبيت التطبيق على أندرويد'}
                </h3>
                <button
                  type="button"
                  onClick={() => setGuideMode(null)}
                  className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {guideMode === 'ios' ? (
                <ol className="text-sm text-slate-600 dark:text-slate-300 space-y-2 list-decimal list-inside">
                  <li>افتح التطبيق في متصفح Safari.</li>
                  <li>
                    اضغط على زر <strong>المشاركة (Share)</strong> في شريط المتصفح.
                  </li>
                  <li>
                    مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                  </li>
                </ol>
              ) : (
                <ol className="text-sm text-slate-600 dark:text-slate-300 space-y-2 list-decimal list-inside">
                  <li>افتح رابط التطبيق مباشرة في متصفح Google Chrome على أندرويد.</li>
                  <li>
                    اضغط على قائمة المتصفح (<strong>⋮</strong>) أعلى الشاشة.
                  </li>
                  <li>
                    اختر <strong>تثبيت التطبيق</strong> أو{' '}
                    <strong>الإضافة إلى الشاشة الرئيسية</strong>.
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setGuideMode(null)}
                className="mt-4 w-full py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
