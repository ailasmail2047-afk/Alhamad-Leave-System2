import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { fmt, today } from '../lib/storage';
import type { ReinsuranceTreaty } from '../lib/types';

export const ReinsuranceTreatiesPage: React.FC = () => {
  const { ris, saveRis, me } = useApp();

  const nextRiNo = () => {
    const y = new Date().getFullYear();
    const mx = Math.max(0, ...ris.map((r) => +r.no.split('-')[2] || 0));
    return `RI-${y}-${String(mx + 1).padStart(4, '0')}`;
  };

  const [name, setName] = useState('');
  const [type, setType] = useState('حصص نسبية (Quota Share)');
  const [reinsurer, setReinsurer] = useState('');
  const [dept, setDept] = useState('التأمينات العامة');
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState('');
  const [cession, setCession] = useState('');
  const [retention, setRetention] = useState('');
  const [limit, setLimit] = useState('');
  const [comm, setComm] = useState('');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [confirmDelIdx, setConfirmDelIdx] = useState<number | null>(null);

  const resetForm = () => {
    setName('');
    setReinsurer('');
    setStart(today());
    setEnd('');
    setCession('');
    setRetention('');
    setLimit('');
    setComm('');
    setNotes('');
    setErr('');
    setOk('');
    setConfirmDelIdx(null);
  };

  const handleSave = () => {
    setErr('');
    setOk('');
    const c = +cession;
    const k = +retention || 0;
    const l = +limit;
    const m = +comm || 0;

    if (!name.trim() || !reinsurer.trim() || !start || !end) {
      setErr('أكمل اسم الاتفاقية ومعيد التأمين وتاريخي البداية والنهاية');
      return;
    }
    if (end <= start) {
      setErr('تاريخ النهاية يجب أن يكون بعد تاريخ البداية');
      return;
    }
    if (cession === '' || c < 0 || c > 100) {
      setErr('نسبة الإسناد يجب أن تكون من 0 إلى 100');
      return;
    }
    if (!(l > 0) || k < 0) {
      setErr('أدخل الحد الأقصى للاتفاقية بقيمة أكبر من صفر');
      return;
    }
    if (m < 0 || m > 100) {
      setErr('العمولة يجب أن تكون من 0 إلى 100');
      return;
    }

    const no = nextRiNo();
    const rec: ReinsuranceTreaty = {
      no,
      n: name.trim(),
      t: type,
      r: reinsurer.trim(),
      d: dept,
      s: start,
      e: end,
      c,
      k,
      l,
      m,
      o: notes.trim(),
      by: me?.n || '',
      date: today(),
    };

    saveRis([rec, ...ris]);
    resetForm();
    setOk(`تم حفظ الاتفاقية ${no}`);
  };

  const handleDelete = (idx: number) => {
    if (confirmDelIdx !== idx) {
      setConfirmDelIdx(idx);
      return;
    }
    saveRis(ris.filter((_, i) => i !== idx));
    setConfirmDelIdx(null);
  };

  const t = today();

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400">
          إضافة اتفاقية إعادة تأمين
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              رقم الاتفاقية
            </label>
            <input
              readOnly
              value={nextRiNo()}
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              اسم الاتفاقية
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              نوع الاتفاقية
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            >
              <option>حصص نسبية (Quota Share)</option>
              <option>فائض الحد (Surplus)</option>
              <option>فائض الخسارة (Excess of Loss)</option>
              <option>اختيارية (Facultative)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              معيد التأمين
            </label>
            <input
              value={reinsurer}
              onChange={(e) => setReinsurer(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              القسم
            </label>
            <select
              value={dept}
              onChange={(e) => setDept(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            >
              <option>التأمينات العامة</option>
              <option>تأمين السيارات</option>
              <option>الكل</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              تاريخ البداية
            </label>
            <input
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              تاريخ النهاية
            </label>
            <input
              type="date"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              نسبة الإسناد %
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="any"
              value={cession}
              onChange={(e) => setCession(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              حد الاحتفاظ (ج.م)
            </label>
            <input
              type="number"
              min={0}
              value={retention}
              onChange={(e) => setRetention(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              الحد الأقصى للاتفاقية (ج.م)
            </label>
            <input
              type="number"
              min={0}
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              عمولة إعادة التأمين %
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="any"
              value={comm}
              onChange={(e) => setComm(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              ملاحظات (اختياري)
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>

        {err && <div className="text-sm text-red-600 dark:text-red-400">{err}</div>}
        {ok && <div className="text-sm text-emerald-600 dark:text-emerald-400">{ok}</div>}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
          >
            حفظ الاتفاقية
          </button>
          <button
            type="button"
            onClick={resetForm}
            className="px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            مسح البيانات
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">
          اتفاقيات إعادة التأمين ({ris.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2 text-right font-semibold">رقم الاتفاقية</th>
                <th className="px-3 py-2 text-right font-semibold">الاسم</th>
                <th className="px-3 py-2 text-right font-semibold">النوع</th>
                <th className="px-3 py-2 text-right font-semibold">معيد التأمين</th>
                <th className="px-3 py-2 text-right font-semibold">القسم</th>
                <th className="px-3 py-2 text-right font-semibold">الفترة</th>
                <th className="px-3 py-2 text-right font-semibold">الإسناد %</th>
                <th className="px-3 py-2 text-right font-semibold">حد الاحتفاظ</th>
                <th className="px-3 py-2 text-right font-semibold">الحد الأقصى</th>
                <th className="px-3 py-2 text-right font-semibold">العمولة %</th>
                <th className="px-3 py-2 text-right font-semibold">الحالة</th>
                <th className="px-3 py-2 text-right font-semibold">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {ris.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-6 text-center text-slate-500">
                    لا توجد اتفاقيات بعد
                  </td>
                </tr>
              ) : (
                ris.map((r, i) => {
                  const st = r.e < t ? 'منتهية' : r.s > t ? 'لم تبدأ' : 'سارية';
                  return (
                    <tr key={r.no}>
                      <td className="px-3 py-2 font-mono">{r.no}</td>
                      <td className="px-3 py-2">{r.n}</td>
                      <td className="px-3 py-2">{r.t}</td>
                      <td className="px-3 py-2">{r.r}</td>
                      <td className="px-3 py-2">{r.d}</td>
                      <td className="px-3 py-2 font-mono whitespace-nowrap">
                        {r.s} → {r.e}
                      </td>
                      <td className="px-3 py-2 tabular-nums">{r.c}%</td>
                      <td className="px-3 py-2 tabular-nums">{fmt(r.k)}</td>
                      <td className="px-3 py-2 tabular-nums">{fmt(r.l)}</td>
                      <td className="px-3 py-2 tabular-nums">{r.m}%</td>
                      <td className="px-3 py-2">{st}</td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => handleDelete(i)}
                          className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                        >
                          {confirmDelIdx === i ? 'تأكيد الحذف؟' : 'حذف'}
                        </button>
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
