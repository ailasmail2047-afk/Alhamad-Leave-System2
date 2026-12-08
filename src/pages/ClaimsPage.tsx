import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { CTY } from '../lib/constants';
import { fmt, packImg, today } from '../lib/storage';
import type { ClaimRecord } from '../lib/types';

export const ClaimsPage: React.FC = () => {
  const {
    myDocs,
    claims,
    saveClaims,
    me,
    isAdmin,
    preselectedClaimPolicy,
    setPreselectedClaimPolicy,
  } = useApp();

  const visibleDocs = myDocs();
  const nextClaimNo = () =>
    `CLM-${new Date().getFullYear()}-${String(claims.length + 1).padStart(5, '0')}`;

  const [pno, setPno] = useState('');
  const [ad, setAd] = useState(today());
  const [type, setType] = useState(CTY[0]);
  const [am, setAm] = useState('');
  const [ds, setDs] = useState('');
  const [imgs, setImgs] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  useEffect(() => {
    if (preselectedClaimPolicy) {
      setPno(preselectedClaimPolicy);
      setPreselectedClaimPolicy('');
    }
  }, [preselectedClaimPolicy, setPreselectedClaimPolicy]);

  const selectedDoc = visibleDocs.find((x) => x.no === pno.trim());

  const resetForm = () => {
    setPno('');
    setAd(today());
    setType(CTY[0]);
    setAm('');
    setDs('');
    setImgs([]);
    setErr('');
    setOk('');
  };

  const handleImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const packed: string[] = [];
    for (const f of files) {
      const res = await packImg(f);
      if (res && imgs.length + packed.length < 6) packed.push(res);
    }
    setImgs((prev) => [...prev, ...packed]);
    e.target.value = '';
  };

  const handleSave = () => {
    setErr('');
    setOk('');
    if (!selectedDoc) {
      setErr('اختر رقم وثيقة صحيح من القائمة');
      return;
    }
    const amount = +am;
    if (!ad || !ds.trim() || !(amount > 0)) {
      setErr('أكمل تاريخ الحادث ووصف الحادث ومبلغ المطالبة');
      return;
    }
    if (ad > today()) {
      setErr('تاريخ الحادث لا يمكن أن يكون في المستقبل');
      return;
    }
    const ee = selectedDoc.closed ? selectedDoc.closed.date : selectedDoc.end;
    if (ad < selectedDoc.f.start || ad > ee) {
      setErr(
        `تاريخ الحادث خارج مدة سريان الوثيقة (${selectedDoc.f.start} إلى ${ee})${
          selectedDoc.closed ? ' — الوثيقة ملغاة' : ''
        }`,
      );
      return;
    }

    const no = nextClaimNo();
    const rec: ClaimRecord = {
      no,
      pno: selectedDoc.no,
      cur: selectedDoc.cur,
      client: selectedDoc.f.name,
      type,
      ad,
      rd: today(),
      ds: ds.trim(),
      am: amount,
      ap: 0,
      st: 'قيد الدراسة',
      imgs: [...imgs],
      by: me?.n || '',
      byU: me?.u || '',
    };
    saveClaims([rec, ...claims]);
    resetForm();
    setOk(`تم حفظ المطالبة ${no}`);
  };

  const visibleClaims = claims.filter((c) => isAdmin || c.byU === me?.u);

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400">
          إنشاء تعويض (مطالبة جديدة)
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              رقم المطالبة
            </label>
            <input
              readOnly
              value={nextClaimNo()}
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              رقم الوثيقة
            </label>
            <input
              list="c_pl_list"
              value={pno}
              onChange={(e) => setPno(e.target.value)}
              placeholder="اكتب أو اختر رقم الوثيقة"
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
            />
            <datalist id="c_pl_list">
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
              value={selectedDoc?.f.name || ''}
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              بيانات الوثيقة
            </label>
            <input
              readOnly
              value={
                selectedDoc
                  ? `${selectedDoc.cur === 'car' ? `سيارة — ${selectedDoc.f.use} — ${selectedDoc.f.plate}` : `عام — ${selectedDoc.f.kind}`} | من ${selectedDoc.f.start} إلى ${selectedDoc.end}`
                  : ''
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              تاريخ الحادث
            </label>
            <input
              type="date"
              value={ad}
              onChange={(e) => setAd(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              نوع التعويض
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            >
              {CTY.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              مبلغ المطالبة (ج.م)
            </label>
            <input
              type="number"
              min={0}
              value={am}
              onChange={(e) => setAm(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              وصف الحادث
            </label>
            <input
              value={ds}
              onChange={(e) => setDs(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            صور المعاينة والمستندات (بحد أقصى 6 صور)
          </label>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleImages}
            className="text-sm"
          />
          {imgs.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {imgs.map((src, i) => (
                <div key={i} className="relative">
                  <img src={src} alt="معاينة" className="h-20 rounded-lg border border-slate-300" />
                  <button
                    type="button"
                    onClick={() => setImgs((p) => p.filter((_, idx) => idx !== i))}
                    className="absolute top-1 left-1 w-5 h-5 rounded-full bg-red-600 text-white text-xs leading-none cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {err && <div className="text-sm text-red-600 dark:text-red-400">{err}</div>}
        {ok && <div className="text-sm text-emerald-600 dark:text-emerald-400">{ok}</div>}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
          >
            حفظ المطالبة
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
          المطالبات المسجَّلة ({visibleClaims.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2 text-right font-semibold">رقم المطالبة</th>
                <th className="px-3 py-2 text-right font-semibold">رقم الوثيقة</th>
                <th className="px-3 py-2 text-right font-semibold">العميل</th>
                <th className="px-3 py-2 text-right font-semibold">النوع</th>
                <th className="px-3 py-2 text-right font-semibold">تاريخ الحادث</th>
                <th className="px-3 py-2 text-right font-semibold">المبلغ</th>
                <th className="px-3 py-2 text-right font-semibold">الحالة</th>
                <th className="px-3 py-2 text-right font-semibold">المُسجِّل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {visibleClaims.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                    لا توجد مطالبات مسجلة
                  </td>
                </tr>
              ) : (
                visibleClaims.map((c) => (
                  <tr key={c.no} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-mono">{c.no}</td>
                    <td className="px-3 py-2 font-mono">{c.pno}</td>
                    <td className="px-3 py-2">{c.client}</td>
                    <td className="px-3 py-2">{c.type}</td>
                    <td className="px-3 py-2 font-mono">{c.ad}</td>
                    <td className="px-3 py-2 tabular-nums">{fmt(c.am)}</td>
                    <td className="px-3 py-2">{c.st}</td>
                    <td className="px-3 py-2">{c.by}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
