import React, { useMemo, useState } from 'react';
import { Download, FileArchive, Printer } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CST, CTY } from '../lib/constants';
import { fmt } from '../lib/storage';
import { crepSheets, dlXlsx, dlXlsxZip } from '../lib/xlsx';
import type { ClaimRecord } from '../lib/types';

export const ClaimsReportPage: React.FC = () => {
  const { claims, saveClaims, isAdmin } = useApp();

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [rowEdits, setRowEdits] = useState<Record<string, { st: string; ap: string; err?: string }>>({});

  const filtered = useMemo(() => {
    const a = fromDate || '0000-00-00';
    const b = toDate || '9999-99-99';
    return claims.filter(
      (c) =>
        c.ad >= a &&
        c.ad <= b &&
        (!statusFilter || c.st === statusFilter) &&
        (!typeFilter || c.type === typeFilter),
    );
  }, [claims, fromDate, toDate, statusFilter, typeFilter]);

  const okClaim = (c: ClaimRecord) => c.st === 'معتمدة' || c.st === 'مدفوعة';

  const groupBy = (fn: (c: ClaimRecord) => string) => {
    const m: Record<string, { n: number; a: number; p: number }> = {};
    filtered.forEach((c) => {
      const k = fn(c);
      m[k] = m[k] || { n: 0, a: 0, p: 0 };
      m[k].n++;
      m[k].a += c.am;
      m[k].p += okClaim(c) ? c.ap || 0 : 0;
    });
    return Object.entries(m);
  };

  const handleUpdateClaim = (c: ClaimRecord) => {
    const ed = rowEdits[c.no] || { st: c.st, ap: String(c.ap || 0) };
    const ap = +ed.ap || 0;
    if ((ed.st === 'معتمدة' || ed.st === 'مدفوعة') && !(ap > 0)) {
      setRowEdits((p) => ({ ...p, [c.no]: { ...ed, err: 'أدخل المبلغ المعتمد' } }));
      return;
    }
    if (ap > c.am) {
      setRowEdits((p) => ({ ...p, [c.no]: { ...ed, err: 'المعتمد أكبر من المطالب به' } }));
      return;
    }
    const next = claims.map((x) =>
      x.no === c.no ? { ...x, st: ed.st, ap: ed.st === 'مرفوضة' ? 0 : ap } : x,
    );
    saveClaims(next);
    setRowEdits((p) => ({ ...p, [c.no]: { ...ed, err: '' } }));
  };

  const totalClaimed = filtered.reduce((n, c) => n + c.am, 0);
  const totalApproved = filtered.filter(okClaim).reduce((n, c) => n + (c.ap || 0), 0);
  const totalPaid = filtered.filter((c) => c.st === 'مدفوعة').reduce((n, c) => n + (c.ap || 0), 0);
  const rejectedCount = filtered.filter((c) => c.st === 'مرفوضة').length;

  const renderGroupTable = (title: string, rows: [string, { n: number; a: number; p: number }][]) => (
    <div className="space-y-2">
      <h3 className="text-sm font-bold text-[#0f4c81] dark:text-sky-400">{title}</h3>
      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="px-3 py-2 text-right font-semibold">البند</th>
              <th className="px-3 py-2 text-right font-semibold">العدد</th>
              <th className="px-3 py-2 text-right font-semibold">المبلغ المطالب به</th>
              <th className="px-3 py-2 text-right font-semibold">المبلغ المعتمد</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3 py-4 text-center text-slate-500">
                  لا توجد بيانات
                </td>
              </tr>
            ) : (
              rows.map(([k, v]) => (
                <tr key={k}>
                  <td className="px-3 py-2">{k}</td>
                  <td className="px-3 py-2 tabular-nums">{v.n}</td>
                  <td className="px-3 py-2 tabular-nums">{fmt(v.a)}</td>
                  <td className="px-3 py-2 tabular-nums">{fmt(v.p)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400">تقارير التعويضات</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              تاريخ الحادث من
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              إلى
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              الحالة
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            >
              <option value="">الكل</option>
              {CST.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              نوع التعويض
            </label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            >
              <option value="">الكل</option>
              {CTY.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => dlXlsx('claims-report', crepSheets(filtered))}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>تنزيل Excel</span>
          </button>
          <button
            type="button"
            onClick={() => dlXlsxZip('claims-report', crepSheets(filtered))}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <FileArchive className="w-4 h-4" />
            <span>تنزيل ZIP</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
            <div className="text-xs text-slate-500">عدد المطالبات</div>
            <div className="text-lg font-bold tabular-nums">{filtered.length}</div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
            <div className="text-xs text-slate-500">إجمالي المطالب به</div>
            <div className="text-lg font-bold tabular-nums">{fmt(totalClaimed)}</div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
            <div className="text-xs text-slate-500">إجمالي المعتمد</div>
            <div className="text-lg font-bold tabular-nums text-[#0f4c81] dark:text-sky-400">
              {fmt(totalApproved)}
            </div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
            <div className="text-xs text-slate-500">إجمالي المدفوع</div>
            <div className="text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {fmt(totalPaid)}
            </div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
            <div className="text-xs text-slate-500">عدد المرفوضة</div>
            <div className="text-lg font-bold tabular-nums text-red-600">{rejectedCount}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {renderGroupTable('حسب الحالة', groupBy((c) => c.st))}
          {renderGroupTable('حسب نوع التعويض', groupBy((c) => c.type))}
          {renderGroupTable(
            'حسب نوع الوثيقة',
            groupBy((c) => (c.cur === 'car' ? 'تأمين السيارات' : 'التأمينات العامة')),
          )}
          {renderGroupTable('حسب الموظف المُسجِّل', groupBy((c) => c.by))}
        </div>

        {isAdmin && (
          <div className="no-print space-y-2 pt-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              تفاصيل المطالبات وتحديث الحالة
            </h3>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-slate-100 dark:bg-slate-800">
                  <tr>
                    <th className="px-3 py-2 text-right font-semibold">رقم المطالبة</th>
                    <th className="px-3 py-2 text-right font-semibold">الوثيقة</th>
                    <th className="px-3 py-2 text-right font-semibold">العميل</th>
                    <th className="px-3 py-2 text-right font-semibold">النوع</th>
                    <th className="px-3 py-2 text-right font-semibold">تاريخ الحادث</th>
                    <th className="px-3 py-2 text-right font-semibold">المطالب به</th>
                    <th className="px-3 py-2 text-right font-semibold">الحالة</th>
                    <th className="px-3 py-2 text-right font-semibold">المبلغ المعتمد</th>
                    <th className="px-3 py-2 text-right font-semibold">حفظ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-3 py-6 text-center text-slate-500">
                        لا توجد مطالبات
                      </td>
                    </tr>
                  ) : (
                    filtered.map((c) => {
                      const ed = rowEdits[c.no] || { st: c.st, ap: String(c.ap || 0) };
                      return (
                        <tr key={c.no}>
                          <td className="px-3 py-2 font-mono">{c.no}</td>
                          <td className="px-3 py-2 font-mono">{c.pno}</td>
                          <td className="px-3 py-2">{c.client}</td>
                          <td className="px-3 py-2">{c.type}</td>
                          <td className="px-3 py-2 font-mono">{c.ad}</td>
                          <td className="px-3 py-2 tabular-nums">{fmt(c.am)}</td>
                          <td className="px-3 py-2">
                            <select
                              value={ed.st}
                              onChange={(e) =>
                                setRowEdits((p) => ({ ...p, [c.no]: { ...ed, st: e.target.value } }))
                              }
                              className="px-2 py-1 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800"
                            >
                              {CST.map((s) => (
                                <option key={s}>{s}</option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min={0}
                              value={ed.ap}
                              onChange={(e) =>
                                setRowEdits((p) => ({ ...p, [c.no]: { ...ed, ap: e.target.value } }))
                              }
                              className="w-28 px-2 py-1 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              onClick={() => handleUpdateClaim(c)}
                              className="px-3 py-1 text-xs font-semibold bg-[#0f4c81] text-white rounded hover:bg-[#0c3c66] cursor-pointer"
                            >
                              حفظ
                            </button>
                            {ed.err && <div className="text-xs text-red-600 mt-1">{ed.err}</div>}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
