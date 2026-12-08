import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, FileText, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DOCT, UEXT } from '../lib/constants';
import { fDel, fList, fPut, uAt, uSize } from '../lib/storage';
import type { StoredFile } from '../lib/types';

export const DocumentsUploadPage: React.FC = () => {
  const { myDocs, me, isAdmin, preselectedUploadPolicy, setPreselectedUploadPolicy } = useApp();

  const [pno, setPno] = useState('');
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [viewKey, setViewKey] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null);
  const [pendingFiles, setPendingFiles] = useState<Record<string, File[]>>({});
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const visibleDocs = myDocs();
  const doc = useMemo(() => visibleDocs.find((d) => d.no === pno.trim()), [visibleDocs, pno]);

  const loadFiles = async (policyNo: string) => {
    try {
      const list = await fList(policyNo);
      setFiles(list);
      setErr('');
    } catch (e) {
      setFiles([]);
      setErr(e instanceof Error ? e.message : 'تعذر تحميل الملفات');
    }
  };

  useEffect(() => {
    if (preselectedUploadPolicy) {
      setPno(preselectedUploadPolicy);
      setPreselectedUploadPolicy('');
    }
  }, [preselectedUploadPolicy, setPreselectedUploadPolicy]);

  useEffect(() => {
    setViewKey(null);
    setConfirmDelId(null);
    if (!doc) {
      setFiles([]);
      return;
    }
    loadFiles(doc.no);
  }, [doc]);

  const filesByKey = useMemo(() => {
    const map: Record<string, StoredFile[]> = {};
    files.forEach((f) => {
      if (!map[f.key]) map[f.key] = [];
      map[f.key].push(f);
    });
    return map;
  }, [files]);

  const handleSave = async () => {
    setErr('');
    setOk('');
    if (!doc) {
      setErr('اختر رقم وثيقة صحيح');
      return;
    }
    const jobs: [string, File][] = [];
    Object.entries(pendingFiles).forEach(([k, arr]) => {
      arr.forEach((f) => jobs.push([k, f]));
    });
    if (!jobs.length) {
      setErr('اختر ملفًا واحدًا على الأقل');
      return;
    }
    const bad = jobs.find(
      ([, f]) => !UEXT.includes((f.name.split('.').pop() || '').toLowerCase()),
    );
    if (bad) {
      setErr(
        `نوع الملف غير مسموح: ${bad[1].name} (المسموح: PDF والصور وملفات Word وExcel والنصوص)`,
      );
      return;
    }
    const big = jobs.find(([, f]) => f.size > 10 * 1048576);
    if (big) {
      setErr(`الملف أكبر من 10 ميجابايت: ${big[1].name}`);
      return;
    }

    setErr('جارٍ الرفع…');
    try {
      for (const [k, f] of jobs) {
        const data = await f.arrayBuffer();
        await fPut({
          id: `${doc.no}|${k}|${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          pno: doc.no,
          key: k,
          name: f.name,
          type: f.type || 'application/octet-stream',
          size: f.size,
          at: Date.now(),
          by: me?.n || '',
          data,
        });
      }
      setPendingFiles({});
      Object.values(inputRefs.current).forEach((el) => {
        if (el) el.value = '';
      });
      await loadFiles(doc.no);
      setErr('');
      setOk(`تم رفع ${jobs.length} ملف`);
    } catch (e) {
      setErr(`تعذر حفظ الملفات: ${e instanceof Error ? e.message : 'خطأ غير متوقع'}`);
    }
  };

  const handleDeleteFile = async (id: string) => {
    if (!isAdmin || !doc) return;
    if (confirmDelId !== id) {
      setConfirmDelId(id);
      return;
    }
    try {
      await fDel(id);
      setConfirmDelId(null);
      await loadFiles(doc.no);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذر حذف الملف');
    }
  };

  const viewList = useMemo(() => {
    if (!viewKey) return [];
    return files.filter((f) => f.key === viewKey).sort((a, b) => b.at - a.at);
  }, [files, viewKey]);

  const viewTitle = useMemo(() => {
    if (!viewKey) return '';
    return DOCT.find((x) => x[0] === viewKey)?.[1] || '';
  }, [viewKey]);

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400 mb-4">
          رفع المستندات
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              رقم وثيقة التأمين
            </label>
            <input
              list="upl_policy_list"
              value={pno}
              onChange={(e) => setPno(e.target.value)}
              autoComplete="off"
              placeholder="اكتب أو اختر رقم الوثيقة"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
            <datalist id="upl_policy_list">
              {visibleDocs.map((d) => (
                <option key={d.no} value={d.no}>
                  {d.f.name}
                </option>
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              اسم العميل
            </label>
            <input
              readOnly
              value={doc ? doc.f.name : ''}
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800/60"
            />
          </div>
          <div>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              <span>حفظ</span>
            </button>
          </div>
        </div>

        {err && <div className="mt-3 text-sm text-red-600 dark:text-red-400">{err}</div>}
        {ok && <div className="mt-3 text-sm text-emerald-700 dark:text-emerald-400 font-medium">{ok}</div>}

        <div className="overflow-x-auto mt-4">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2.5 text-right font-semibold">وصف المستند</th>
                <th className="px-3 py-2.5 text-right font-semibold">تحميل البيانات</th>
                <th className="px-3 py-2.5 text-right font-semibold">الإجباري</th>
                <th className="px-3 py-2.5 text-right font-semibold">اختيار</th>
                <th className="px-3 py-2.5 text-center font-semibold">عرض</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {DOCT.map(([k, label, mandatory]) => {
                const list = filesByKey[k] || [];
                const lastAt = list.reduce((a, f) => Math.max(a, f.at), 0);
                return (
                  <tr key={k} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-medium">{label}</td>
                    <td className="px-3 py-2 font-mono text-xs text-slate-500">{uAt(lastAt)}</td>
                    <td className="px-3 py-2">{mandatory ? 'Yes' : 'No'}</td>
                    <td className="px-3 py-2">
                      <input
                        ref={(el) => {
                          inputRefs.current[k] = el;
                        }}
                        type="file"
                        multiple
                        onChange={(e) => {
                          const selected = e.target.files ? Array.from(e.target.files) : [];
                          setPendingFiles((prev) => ({ ...prev, [k]: selected }));
                        }}
                        className="text-xs file:ml-2 file:px-2.5 file:py-1 file:rounded file:border file:border-slate-300 dark:file:border-slate-600 file:bg-slate-100 dark:file:bg-slate-800 file:text-slate-700 dark:file:text-slate-200 cursor-pointer"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => setViewKey(k)}
                        title="عرض"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span className="tabular-nums">{list.length > 0 ? list.length : ''}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {viewKey && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#0f4c81] dark:text-sky-400">
                {viewTitle} — {viewList.length} ملف
              </h3>
              <button
                type="button"
                onClick={() => setViewKey(null)}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                إغلاق
              </button>
            </div>
            {viewList.length === 0 ? (
              <p className="text-sm text-slate-500">لا توجد ملفات مرفوعة لهذا البند بعد</p>
            ) : (
              <div className="space-y-2">
                {viewList.map((f) => (
                  <FilePreviewRow
                    key={f.id}
                    file={f}
                    isAdmin={isAdmin}
                    confirmDel={confirmDelId === f.id}
                    onDelete={() => handleDeleteFile(f.id)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const FilePreviewRow: React.FC<{
  file: StoredFile;
  isAdmin: boolean;
  confirmDel: boolean;
  onDelete: () => void;
}> = ({ file, isAdmin, confirmDel, onDelete }) => {
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (typeof URL.createObjectURL !== 'function') return;
    const objUrl = URL.createObjectURL(new Blob([file.data], { type: file.type }));
    setUrl(objUrl);
    return () => {
      URL.revokeObjectURL(objUrl);
    };
  }, [file]);

  const isImg = /^image\//.test(file.type) && Boolean(url);

  return (
    <div className="flex flex-wrap items-center gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-sm">
      {isImg ? (
        <img src={url} alt={file.name} className="w-12 h-12 object-cover rounded border border-slate-200" />
      ) : (
        <FileText className="w-5 h-5 text-slate-500 shrink-0" />
      )}
      <span className="font-semibold flex-1 min-w-[160px] break-all">{file.name}</span>
      <span className="text-xs text-slate-500 font-mono">{uSize(file.size)}</span>
      <span className="text-xs text-slate-500 font-mono">{uAt(file.at)}</span>
      <span className="text-xs text-slate-600 dark:text-slate-400">{file.by || ''}</span>
      {url && (
        <div className="flex items-center gap-1.5">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            فتح
          </a>
          <a
            href={url}
            download={file.name}
            className="px-2.5 py-1 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            تنزيل
          </a>
        </div>
      )}
      {isAdmin && (
        <button
          type="button"
          onClick={onDelete}
          className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
        >
          {confirmDel ? 'تأكيد الحذف؟' : 'حذف'}
        </button>
      )}
    </div>
  );
};
