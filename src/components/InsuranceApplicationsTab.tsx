import React, { useMemo, useRef, useState } from 'react';
import { Download, Eye, FileText, Printer, Search, X } from 'lucide-react';
import {
  APPLICATION_CATEGORIES,
  INSURANCE_APPLICATION_FORMS,
  formatFileSize,
  type ApplicationCategory,
  type InsuranceApplicationForm,
} from '../lib/insuranceApplications';

export const InsuranceApplicationsTab: React.FC = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ApplicationCategory>('الكل');
  const [previewItem, setPreviewItem] = useState<InsuranceApplicationForm | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INSURANCE_APPLICATION_FORMS.filter((item) => {
      const catOk = category === 'الكل' || item.category === category;
      if (!catOk) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const counts = useMemo(() => {
    const map: Record<ApplicationCategory, number> = {
      'الكل': INSURANCE_APPLICATION_FORMS.length,
      'المسؤوليات والأخطاء المهنية': 0,
      'الممتلكات والمخاطر الخاصة': 0,
      'الأفراد والأسرة': 0,
      'الشركات والوسطاء': 0,
    };
    INSURANCE_APPLICATION_FORMS.forEach((f) => {
      map[f.category] += 1;
    });
    return map;
  }, []);

  const handlePrintPreview = () => {
    try {
      iframeRef.current?.contentWindow?.focus();
      iframeRef.current?.contentWindow?.print();
    } catch {
      window.print();
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400">
              نماذج طلبات التأمين المعتمدة
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              استعراض ومعاينة وتحميل كافة نماذج طلبات التأمين بصيغة PDF ({INSURANCE_APPLICATION_FORMS.length} نموذج)
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث باسم طلب التأمين..."
              className="w-full pr-9 pl-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200 dark:border-slate-800">
          {APPLICATION_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0f4c81] text-white font-semibold'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat} <span className="opacity-75 tabular-nums">({counts[cat]})</span>
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
          لا توجد نماذج مطابقة لعبارة البحث الحالية
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item, idx) => (
            <div
              key={item.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0f4c81] dark:hover:border-sky-500 rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0f4c81] dark:text-sky-400 shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    <span className="truncate">{item.category}</span>
                    <span className="font-mono tabular-nums shrink-0">
                      #{String(idx + 1).padStart(2, '0')} · {formatFileSize(item.sizeBytes)}
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setPreviewItem(item)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] whitespace-nowrap cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>معاينة النموذج</span>
                </button>
                <a
                  href={item.file}
                  download={`${item.title}.pdf`}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل PDF</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-3 sm:p-5 no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewItem(null);
          }}
        >
          <div className="w-full max-w-5xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col shadow-xl">
            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
              <div className="min-w-0">
                <div className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                  {previewItem.title}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {previewItem.category} · {formatFileSize(previewItem.sizeBytes)}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePrintPreview}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة</span>
                </button>
                <a
                  href={previewItem.file}
                  download={`${previewItem.title}.pdf`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل PDF</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  aria-label="إغلاق المعاينة"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-3 bg-slate-100 dark:bg-slate-950">
              <iframe
                ref={iframeRef}
                src={previewItem.file}
                title={previewItem.title}
                className="w-full h-[76vh] bg-white rounded-lg border border-slate-200 dark:border-slate-800"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
