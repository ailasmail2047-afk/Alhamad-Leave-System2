import React, { useState } from 'react';
import { ShieldAlert, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EVL } from '../lib/constants';
import { ld, uAt } from '../lib/storage';
import type { AuditEntry } from '../lib/types';

const WARN_EVENTS = new Set(['login-fail', 'login-locked', 'pw-change-fail']);

export const SecurityPage: React.FC = () => {
  const { docs, saveDocs, isAdmin, audit } = useApp();

  const [entries, setEntries] = useState<AuditEntry[]>(() =>
    ld<AuditEntry[]>('ins_audit', []).slice(0, 200),
  );
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [purgeMsg, setPurgeMsg] = useState('');

  const handlePurgePII = () => {
    if (!isAdmin) return;
    if (!confirmPurge) {
      setConfirmPurge(true);
      setPurgeMsg('');
      return;
    }

    let count = 0;
    const cleaned = docs.map((d) => {
      if (d.f && (d.f.nid || d.f.phone)) {
        count += 1;
        const nextFields = { ...d.f };
        delete nextFields.nid;
        delete nextFields.phone;
        return { ...d, f: nextFields };
      }
      return d;
    });

    saveDocs(cleaned);
    audit('purge-pii', `${count} وثيقة`);
    setConfirmPurge(false);
    setEntries(ld<AuditEntry[]>('ins_audit', []).slice(0, 200));
    setPurgeMsg(`تم حذف الرقم القومي والهاتف من ${count} وثيقة`);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-1">
          <ShieldAlert className="w-5 h-5 text-[#0f4c81] dark:text-sky-400" />
          <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400">
            سجل الأمان
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          آخر 200 حدث أمني: الدخول والمحاولات الخاطئة والقفل المؤقت وتغيير كلمات المرور وإدارة
          المستخدمين والعمليات الحساسة على الوثائق.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2.5 text-right font-semibold">الوقت</th>
                <th className="px-3 py-2.5 text-right font-semibold">المستخدم</th>
                <th className="px-3 py-2.5 text-right font-semibold">الحدث</th>
                <th className="px-3 py-2.5 text-right font-semibold">تفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    لا توجد أحداث
                  </td>
                </tr>
              ) : (
                entries.map((x, idx) => {
                  const isWarn = WARN_EVENTS.has(x.ev);
                  return (
                    <tr
                      key={`${x.t}-${idx}`}
                      className={
                        isWarn
                          ? 'text-red-600 dark:text-red-400 bg-red-50/40 dark:bg-red-950/20'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }
                    >
                      <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">
                        {uAt(x.t)}
                      </td>
                      <td className="px-3 py-2 font-mono">{x.u}</td>
                      <td className="px-3 py-2 font-medium">{EVL[x.ev] || x.ev}</td>
                      <td className="px-3 py-2">{x.d}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400 mb-2">
          حماية البيانات الشخصية
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
          لم يعد الرقم القومي ورقم الهاتف يُدخلان في الوثائق. هذا الزر يحذف ما كان مخزَّنًا منهما في
          الوثائق القديمة نهائيًا.
        </p>
        {purgeMsg && (
          <div className="mb-3 text-sm text-emerald-700 dark:text-emerald-400 font-medium">
            {purgeMsg}
          </div>
        )}
        <button
          type="button"
          onClick={handlePurgePII}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 cursor-pointer whitespace-nowrap"
        >
          <Trash2 className="w-4 h-4" />
          <span>
            {confirmPurge
              ? 'تأكيد الحذف النهائي؟'
              : 'حذف الرقم القومي والهاتف من الوثائق القديمة'}
          </span>
        </button>
      </div>
    </div>
  );
};
