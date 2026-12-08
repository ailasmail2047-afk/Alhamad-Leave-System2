import React, { useMemo, useState } from 'react';
import { BarChart3, FileArchive, FileSpreadsheet, Printer } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fmt } from '../lib/storage';
import { dlXlsx, dlXlsxZip, docSheets } from '../lib/xlsx';
import type { PolicyRecord } from '../lib/types';

export const ReportsPage: React.FC = () => {
  const { docs, ends, prods, can } = useApp();

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [applied, setApplied] = useState({ from: '', to: '' });

  const filtered = useMemo(() => {
    const a = applied.from || '0000-00-00';
    const b = applied.to || '9999-99-99';
    return docs.filter((d) => d.date >= a && d.date <= b);
  }, [docs, applied]);

  const totalPrem = useMemo(
    () => filtered.reduce((s, d) => s + (+d.c.tot || 0), 0),
    [filtered],
  );

  const groupBy = (fn: (d: PolicyRecord) => string, sortAsc = false) => {
    const m: Record<string, { n: number; t: number }> = {};
    filtered.forEach((d) => {
      const k = fn(d) || '—';
      if (!m[k]) m[k] = { n: 0, t: 0 };
      m[k].n += 1;
      m[k].t += +d.c.tot || 0;
    });
    const entries = Object.entries(m);
    if (sortAsc) entries.sort((a, b) => a[0].localeCompare(b[0]));
    return entries;
  };

  const byType = useMemo(
    () => groupBy((d) => (d.cur === 'car' ? 'تأمين السيارات' : `عام — ${d.f.kind}`)),
    [filtered],
  );
  const byUser = useMemo(() => groupBy((d) => d.by), [filtered]);
  const byMonth = useMemo(() => groupBy((d) => d.date.slice(0, 7), true), [filtered]);

  const handleExcel = (asZip = false) => {
    if (!can('rep')) return;
    const a = from || '0000-00-00';
    const b = to || '9999-99-99';
    const sheets = docSheets(
      docs.filter((d) => d.date >= a && d.date <= b),
      { ends, prods, from, to, allDocs: docs },
    );
    if (asZip) dlXlsxZip('policies-report', sheets);
    else dlXlsx('policies-report', sheets);
  };

  const renderGroupTable = (
    heading: string,
    rows: [string, { n: number; t: number }][],
  ) => {
    const maxVal = Math.max(1, ...rows.map(([, v]) => v.t));
    return (
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-[#0f4c81] dark:text-sky-400 pt-2">
          {heading}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2 text-right font-semibold">البند</th>
                <th className="px-3 py-2 text-right font-semibold">العدد</th>
                <th className="px-3 py-2 text-right font-semibold">الإجمالي</th>
                <th className="px-3 py-2 text-right font-semibold w-[35%]">النسبة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                    لا توجد بيانات
                  </td>
                </tr>
              ) : (
                rows.map(([label, stats]) => {
                  const pct = Math.round((stats.t / maxVal) * 100);
                  return (
                    <tr key={label} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2 font-medium">{label}</td>
                      <td className="px-3 py-2 tabular-nums">{stats.n}</td>
                      <td className="px-3 py-2 tabular-nums whitespace-nowrap">
                        {fmt(stats.t)}
                      </td>
                      <td className="px-3 py-2">
                        <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                          <div
                            className="h-full bg-[#0f4c81] dark:bg-sky-500 rounded"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400 mb-4">
          التقارير
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              من تاريخ
            </label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              إلى تاريخ
            </label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          <button
            type="button"
            onClick={() => setApplied({ from, to })}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer whitespace-nowrap"
          >
            <BarChart3 className="w-4 h-4" />
            <span>عرض التقرير</span>
          </button>
          <button
            type="button"
            onClick={() => handleExcel(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>تنزيل Excel</span>
          </button>
          <button
            type="button"
            onClick={() => handleExcel(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <FileArchive className="w-4 h-4" />
            <span>تنزيل ZIP</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 text-sm">
          <div>
            <div className="text-xs text-slate-500">عدد الوثائق</div>
            <div className="font-bold text-lg tabular-nums">{filtered.length}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">إجمالي الأقساط</div>
            <div className="font-bold text-lg tabular-nums text-[#0f4c81] dark:text-sky-400">
              {fmt(totalPrem)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">تأمين عام</div>
            <div className="font-bold text-lg tabular-nums">
              {filtered.filter((d) => d.cur === 'gen').length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">تأمين سيارات</div>
            <div className="font-bold text-lg tabular-nums">
              {filtered.filter((d) => d.cur === 'car').length}
            </div>
          </div>
        </div>

        {renderGroupTable('حسب النوع', byType)}
        {renderGroupTable('حسب الموظف', byUser)}
        {renderGroupTable('حسب الشهر', byMonth)}
      </div>
    </div>
  );
};
