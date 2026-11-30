import React, { useState } from 'react';
import { Check, Cloud, Copy, ExternalLink, GitBranch, X } from 'lucide-react';

interface MobileAndGitHubModalProps {
  open: boolean;
  onClose: () => void;
}

export const MobileAndGitHubModal: React.FC<MobileAndGitHubModalProps> = ({
  open,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'cloudflare' | 'github'>('cloudflare');
  const [repoUrl, setRepoUrl] = useState('https://github.com/username/aghwar-oud-store.git');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const gitScript = `git init
git add .
git commit -m "feat: Aghwar Oud store with Cloudflare D1 & KV database"
git branch -M main
git remote add origin ${repoUrl.trim() || 'https://github.com/username/aghwar-oud-store.git'}
git push -u origin main`;

  const cloudflareCliScript = `npx wrangler d1 create aghwar-oud-db
npx wrangler d1 execute aghwar-oud-db --remote --file=./cloudflare/schema.sql
npm install
npm run deploy:cf`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-github-title"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#FAF8F5] dark:bg-[#1E1B18] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 bg-white dark:bg-[#26221E] border-b border-[#E7E2D8] dark:border-[#342F2A] flex items-center justify-between">
          <h2 id="mobile-github-title" className="text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            النشر وقاعدة بيانات Cloudflare والربط مع GitHub
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة النشر و GitHub"
            className="p-2 rounded-lg text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Tab Switcher */}
          <div role="tablist" className="flex flex-wrap items-center gap-2 p-1 bg-[#F2EFE9] dark:bg-[#26221E] rounded-xl w-fit">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'cloudflare'}
              onClick={() => setActiveTab('cloudflare')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === 'cloudflare'
                  ? 'bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                  : 'text-[#57534E] dark:text-[#D6D3D1] hover:text-[#1C1917] dark:hover:text-white'
              }`}
            >
              <Cloud className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
              <span>Cloudflare Pages وقاعدة البيانات D1</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'github'}
              onClick={() => setActiveTab('github')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === 'github'
                  ? 'bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                  : 'text-[#57534E] dark:text-[#D6D3D1] hover:text-[#1C1917] dark:hover:text-white'
              }`}
            >
              <GitBranch className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
              <span>الربط مع GitHub</span>
            </button>
          </div>

          {activeTab === 'cloudflare' && (
            <div className="space-y-5">
              <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                    1. ربط الموقع وقاعدة البيانات في Cloudflare Pages (D1 SQL + KV)
                  </h3>
                  <a
                    href="https://dash.cloudflare.com/?to=/:account/pages/new/provider/github"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#9A6B2F] text-white px-3 py-1.5 text-xs font-semibold hover:bg-[#825824] transition-colors"
                  >
                    <span>فتح Cloudflare Pages الآن</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] leading-relaxed">
                  تم تجهيز قاعدة البيانات في <code className="font-mono text-[#1C1917] dark:text-[#FAF8F5]">functions/api/[[path]].ts</code> وملف الجداول <code className="font-mono text-[#1C1917] dark:text-[#FAF8F5]">cloudflare/schema.sql</code> لتخزين <strong>العملاء المسجلين، الطلبات، العروض الترويجية، والمخزون</strong> مباشرة في <strong>Cloudflare D1</strong> (مع نسخ احتياطي تلقائي في <code className="font-mono">STORE_KV</code>).
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-1">
                  <div className="rounded-lg bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] p-3">
                    <span className="block text-[#78716C] dark:text-[#A8A29E] mb-1">D1 Database Binding Name</span>
                    <code dir="ltr" className="font-mono font-bold text-[#1C1917] dark:text-[#FAF8F5]">DB</code>
                    <span className="block text-[11px] text-[#78716C] mt-1">الجداول تُنشأ تلقائياً عند أول زيارة</span>
                  </div>
                  <div className="rounded-lg bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] p-3">
                    <span className="block text-[#78716C] dark:text-[#A8A29E] mb-1">Build command & Output</span>
                    <code dir="ltr" className="font-mono font-bold text-[#1C1917] dark:text-[#FAF8F5]">npm run build → dist</code>
                    <span className="block text-[11px] text-[#78716C] mt-1">متغيرات البيئة: GEMINI_API_KEY, SESSION_SECRET, ADMIN_ACCESS_KEY</span>
                  </div>
                </div>
                <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] leading-relaxed">
                  من لوحة مشروعك في Cloudflare Pages انتقل إلى: <strong className="text-[#1C1917] dark:text-[#FAF8F5]">Settings → Functions → D1 database bindings</strong> ثم أضف متغيراً باسم <code dir="ltr" className="font-mono text-[#1C1917] dark:text-[#FAF8F5]">DB</code> واربطه بقاعدة D1 (ويمكنك أيضاً إضافة KV Namespace باسم <code dir="ltr" className="font-mono text-[#1C1917] dark:text-[#FAF8F5]">STORE_KV</code>).
                </p>
              </div>

              <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                    2. إنشاء قاعدة بيانات Cloudflare D1 ونشر الموقع عبر Wrangler CLI
                  </h3>
                  <button
                    type="button"
                    onClick={() => copyText('cf', cloudflareCliScript)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#9A6B2F] dark:text-[#C99449] hover:underline cursor-pointer"
                  >
                    {copiedId === 'cf' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ الأوامر</span>
                      </>
                    )}
                  </button>
                </div>
                <pre
                  dir="ltr"
                  className="bg-[#1C1917] dark:bg-[#141210] border border-[#342F2A] text-[#FAF8F5] rounded-xl p-4 text-xs font-mono overflow-x-auto leading-relaxed"
                >
                  {cloudflareCliScript}
                </pre>
              </div>
            </div>
          )}

          {activeTab === 'github' && (
            <div className="space-y-5">
              <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                    الخطوة 1: أنشئ مستودعاً جاهز الاسم في GitHub
                  </span>
                  <a
                    href="https://github.com/new?name=aghwar-oud-store&description=Aghwar+Oud+Luxury+Store"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C1917] dark:bg-[#9A6B2F] text-white px-3 py-1.5 text-xs font-semibold hover:opacity-90 transition-opacity"
                  >
                    <span>إنشاء المستودع في GitHub</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div>
                  <label htmlFor="github-repo-url" className="block text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] mb-1.5">
                    الخطوة 2: الصق رابط مستودع GitHub الخاص بك
                  </label>
                  <input
                    id="github-repo-url"
                    type="url"
                    dir="ltr"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    className="w-full font-mono bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]">أوامر الرفع والربط مع GitHub:</span>
                    <button
                      type="button"
                      onClick={() => copyText('git', gitScript)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#9A6B2F] dark:text-[#C99449] hover:underline cursor-pointer"
                    >
                      {copiedId === 'git' ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ أوامر Git</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre
                    dir="ltr"
                    className="bg-[#1C1917] dark:bg-[#141210] border border-[#342F2A] text-[#FAF8F5] rounded-xl p-4 text-xs font-mono overflow-x-auto leading-relaxed"
                  >
                    {gitScript}
                  </pre>
                </div>

                <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] leading-relaxed">
                  بمجرد الرفع إلى فرع <code className="font-mono text-[#1C1917] dark:text-[#FAF8F5]">main</code> وربط المستودع بـ Cloudflare Pages، يُنشر الموقع تلقائياً عند كل تحديث مع تشغيل جميع اختبارات الفحص.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
