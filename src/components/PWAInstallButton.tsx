import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'hero' | 'panel';
  onOpenMobileModal?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'hero',
  onOpenMobileModal,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }
    if (onOpenMobileModal) {
      onOpenMobileModal();
    } else {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'hero'
            ? 'inline-flex items-center justify-center gap-2 border border-[#1C1917]/20 dark:border-[#342F2A] bg-white/80 dark:bg-[#26221E]/90 px-4 py-3 text-sm font-medium text-[#1C1917] dark:text-[#FAF8F5] rounded-lg hover:bg-white dark:hover:bg-[#26221E] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A6B2F]'
            : 'inline-flex items-center justify-center gap-2 w-full bg-[#1C1917] dark:bg-[#9A6B2F] text-[#FAF8F5] px-5 py-3 text-sm font-medium rounded-lg hover:bg-[#2E2925] dark:hover:bg-[#825925] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A6B2F]'
        }
      >
        {isInstallable ? <Download className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
        <span>{isInstallable ? 'تثبيت تطبيق الويب' : 'إضافة تطبيق الويب للمتصفح'}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
        >
          <div className="w-full max-w-md rounded-xl bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E7E2D8] dark:border-[#342F2A] p-6 shadow-xl text-right">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E7E2D8] dark:border-[#342F2A]">
              <h3 id="ios-install-title" className="text-lg font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                إضافة تطبيق الويب إلى الشاشة الرئيسية
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="إغلاق دليل التثبيت"
                className="p-1.5 rounded-lg text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#E7E2D8]/50 dark:hover:bg-[#342F2A] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm text-[#44403C] dark:text-[#D6D3D1] leading-relaxed">
              <p className="font-medium text-[#1C1917] dark:text-[#FAF8F5]">عبر متصفح Safari:</p>
              <ol className="list-decimal list-inside space-y-2">
                <li className="flex items-center gap-2">
                  <span>1. اضغط على أيقونة المشاركة</span>
                  <Share className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449] inline shrink-0" />
                  <span>في شريط المتصفح.</span>
                </li>
                <li>2. اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).</li>
                <li>3. اضغط «إضافة» للوصول السريع للمتجر كتطبيق ويب.</li>
              </ol>

              <p className="font-medium text-[#1C1917] dark:text-[#FAF8F5] pt-2">عبر متصفح Chrome:</p>
              <p>
                افتح قائمة المتصفح (⋮) واختر «تثبيت تطبيق الويب» أو «الإضافة إلى الشاشة الرئيسية».
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-6 w-full rounded-lg bg-[#1C1917] dark:bg-[#9A6B2F] py-2.5 text-sm font-medium text-[#FAF8F5] hover:bg-[#2E2925] dark:hover:bg-[#825925] transition-colors cursor-pointer"
            >
              فهمت ذلك
            </button>
          </div>
        </div>
      )}
    </>
  );
};
