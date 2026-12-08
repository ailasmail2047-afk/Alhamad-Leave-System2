import React, { useMemo, useState } from 'react';
import { Plus, Search, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GEN, KINDS } from '../lib/constants';
import { fmt, today } from '../lib/storage';
import type { PolicyRecord } from '../lib/types';

export const PoliciesSearchPage: React.FC = () => {
  const {
    curCategory,
    myDocs,
    docs,
    saveDocs,
    claims,
    isAdmin,
    can,
    audit,
    navigate,
    setWizOpen,
    setProdModalOpen,
    setViewDocNo,
    setEditState,
    setCopyDraft,
    setPreselectedEndPolicy,
  } = useApp();

  const isCar = curCategory === 'car';
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [confirmDelNo, setConfirmDelNo] = useState<string | null>(null);
  const [delErr, setDelErr] = useState('');

  const searchFields: [string, string, 'text' | 'date' | 'select', string[]?][] = useMemo(() => {
    const base: [string, string, 'text' | 'date' | 'select', string[]?][] = isCar
      ? [
          ['no', 'رقم البوليصة', 'text'],
          ['name', 'اسم العميل / الشركة', 'text'],
          ['plate', 'رقم لوحة السيارة', 'text'],
          ['chassis', 'رقم الشاسيه', 'text'],
          ['motor', 'رقم الموتور', 'text'],
          ['use', 'نوع التأمين', 'select', ['', ...Object.keys(KINDS)]],
          ['st', 'وضع الوثيقة', 'select', ['', 'سارية', 'منتهية', 'ملغاة']],
          ['df', 'تاريخ الإصدار من', 'date'],
          ['dt', 'تاريخ الإصدار إلى', 'date'],
        ]
      : [
          ['no', 'رقم البوليصة', 'text'],
          ['name', 'اسم العميل / الشركة', 'text'],
          ['kind', 'نوع التأمين', 'select', ['', ...Object.keys(GEN)]],
          ['st', 'وضع الوثيقة', 'select', ['', 'سارية', 'منتهية', 'ملغاة']],
          ['df', 'تاريخ الإصدار من', 'date'],
          ['dt', 'تاريخ الإصدار إلى', 'date'],
        ];
    if (isAdmin) base.push(['by', 'المُصدِر (الموظف)', 'text']);
    return base;
  }, [isCar, isAdmin]);

  const statusOf = (d: PolicyRecord) =>
    d.closed ? 'ملغاة' : d.end >= today() ? 'سارية' : 'منتهية';

  const filtered = useMemo(() => {
    const has = (a: unknown, b: string) =>
      String(a ?? '').toLowerCase().includes(b.trim().toLowerCase());
    return myDocs()
      .filter((d) => d.cur === curCategory)
      .filter(
        (d) =>
          (!filters.no || has(d.no, filters.no)) &&
          ['name', 'plate', 'chassis', 'motor'].every((k) => !filters[k] || has(d.f[k], filters[k])) &&
          (!filters.kind || d.f.kind === filters.kind) &&
          (!filters.use || d.f.use === filters.use) &&
          (!filters.st || statusOf(d) === filters.st) &&
          (!filters.df || d.date >= filters.df) &&
          (!filters.dt || d.date <= filters.dt) &&
          (!filters.by || has(d.by, filters.by)),
      );
  }, [myDocs, curCategory, filters]);

  const handleDelete = (no: string) => {
    if (!isAdmin) return;
    const clmCount = claims.filter((c) => c.pno === no).length;
    if (clmCount) {
      setDelErr(`لا يمكن حذف الوثيقة ${no}: لها ${clmCount} مطالبة مسجلة`);
      setConfirmDelNo(null);
      return;
    }
    if (confirmDelNo !== no) {
      setConfirmDelNo(no);
      setDelErr('');
      return;
    }
    audit('doc-delete', no);
    saveDocs(docs.filter((d) => d.no !== no));
    setConfirmDelNo(null);
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2">
        <button
          type="button"
          className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#0f4c81] text-white cursor-pointer"
        >
          الوثائق
        </button>
        {can('cust') && (
          <button
            type="button"
            onClick={() => navigate('cust')}
            className="px-4 py-2 text-sm font-medium rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            العملاء
          </button>
        )}
        {can('prod') && (
          <button
            type="button"
            onClick={() => setProdModalOpen(true)}
            className="px-4 py-2 text-sm font-medium rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            المنتجون
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate('end_list')}
          className="px-4 py-2 text-sm font-medium rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          الملاحق
        </button>
      </div>

      {/* Search criteria */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400 mb-4">
          ادخل معيار البحث لوثيقة {isCar ? 'تأمين السيارات' : 'التأمينات العامة'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {searchFields.map(([id, label, type, opts]) => (
            <div key={id}>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {label}
              </label>
              {type === 'select' ? (
                <select
                  value={filters[id] || ''}
                  onChange={(e) => setFilters((p) => ({ ...p, [id]: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                >
                  {(opts || []).map((o) => (
                    <option key={o} value={o}>
                      {o || 'الرجاء الاختيار'}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={type}
                  value={filters[id] || ''}
                  onChange={(e) => setFilters((p) => ({ ...p, [id]: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                />
              )}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          <button
            type="button"
            onClick={() => setFilters({ ...filters })}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>بحث</span>
          </button>
          <button
            type="button"
            onClick={() => setFilters({})}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>إلغاء</span>
          </button>
        </div>
      </div>

      {/* Results table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
            اختر وثيقة تأمين · <span className="font-normal text-slate-500 tabular-nums">عدد الوثائق: {filtered.length}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setWizOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة وثيقة جديدة</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('end_chg')}
              className="px-3 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              + إضافة ملحق
            </button>
            {can('cust') && (
              <button
                type="button"
                onClick={() => navigate('cust')}
                className="px-3 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                + إضافة عميل
              </button>
            )}
          </div>
        </div>

        {delErr && (
          <div className="px-5 py-2.5 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900">
            {delErr}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2.5 text-right font-semibold">رقم البوليصة</th>
                <th className="px-3 py-2.5 text-right font-semibold">العميل</th>
                <th className="px-3 py-2.5 text-right font-semibold">نوع التأمين</th>
                <th className="px-3 py-2.5 text-right font-semibold">
                  {isCar ? 'رقم اللوحة' : 'الشيء المؤمَّن'}
                </th>
                <th className="px-3 py-2.5 text-right font-semibold">المدة</th>
                <th className="px-3 py-2.5 text-right font-semibold">تاريخ النفاذ</th>
                <th className="px-3 py-2.5 text-right font-semibold">الوضع</th>
                <th className="px-3 py-2.5 text-right font-semibold">الإجمالي</th>
                <th className="px-3 py-2.5 text-right font-semibold">المُصدِر</th>
                <th className="px-3 py-2.5 text-right font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                    لا توجد وثائق مطابقة
                  </td>
                </tr>
              ) : (
                filtered.map((d) => {
                  const st = statusOf(d);
                  return (
                    <tr key={d.no} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2 font-mono font-medium whitespace-nowrap">{d.no}</td>
                      <td className="px-3 py-2">{d.f.name}</td>
                      <td className="px-3 py-2">{isCar ? d.f.use : d.f.kind}</td>
                      <td className="px-3 py-2">{isCar ? d.f.plate : d.f.item}</td>
                      <td className="px-3 py-2 tabular-nums">{d.f.months} شهر</td>
                      <td className="px-3 py-2 font-mono whitespace-nowrap">{d.end}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span
                          className={
                            st === 'سارية'
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : st === 'ملغاة'
                                ? 'text-red-600 dark:text-red-400 font-medium'
                                : 'text-amber-600 dark:text-amber-400 font-medium'
                          }
                        >
                          {st}
                        </span>
                      </td>
                      <td className="px-3 py-2 tabular-nums whitespace-nowrap">{fmt(d.c.tot)}</td>
                      <td className="px-3 py-2">{d.by}</td>
                      <td className="px-3 py-2 whitespace-nowrap space-x-1.5 space-x-reverse">
                        <button
                          type="button"
                          onClick={() => {
                            navigate(d.cur);
                            setViewDocNo(d.no);
                          }}
                          className="px-2.5 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          عرض
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigate(d.cur);
                            setCopyDraft(d);
                          }}
                          className="px-2.5 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          نسخ
                        </button>
                        {!d.closed && (
                          <button
                            type="button"
                            onClick={() => {
                              setPreselectedEndPolicy(d.no);
                              navigate('end_chg');
                            }}
                            className="px-2.5 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            + ملحق
                          </button>
                        )}
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                navigate(d.cur);
                                setEditState({ no: d.no, orig: d });
                              }}
                              className="px-2.5 py-1 text-xs font-medium bg-sky-50 dark:bg-sky-950/40 text-[#0f4c81] dark:text-sky-400 rounded hover:bg-sky-100 cursor-pointer"
                            >
                              تعديل
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(d.no)}
                              className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                            >
                              {confirmDelNo === d.no ? 'تأكيد؟' : 'حذف'}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
