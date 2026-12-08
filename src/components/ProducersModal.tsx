import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { today } from '../lib/storage';
import type { Producer } from '../lib/types';

export const ProducersModal: React.FC = () => {
  const { prodModalOpen, setProdModalOpen, prods, saveProds, docs, me, isAdmin, can } = useApp();
  const [editCode, setEditCode] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState('وسيط');
  const [phone, setPhone] = useState('');
  const [comm, setComm] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [confirmDelIdx, setConfirmDelIdx] = useState<number | null>(null);
  const [delError, setDelError] = useState('');

  const nextPCode = () => String(Math.max(1000, ...prods.map((x) => +x.code || 0)) + 1);

  const resetForm = () => {
    setEditCode(null);
    setCode(nextPCode());
    setName('');
    setType('وسيط');
    setPhone('');
    setComm('');
    setErr('');
    setOk('');
    setConfirmDelIdx(null);
    setDelError('');
  };

  useEffect(() => {
    if (prodModalOpen) resetForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prodModalOpen]);

  if (!prodModalOpen || !can('prod')) return null;

  const handleSave = () => {
    setErr('');
    setOk('');
    const n = name.trim();
    const m = +comm || 0;
    if (!n) {
      setErr('أدخل اسم المنتج');
      return;
    }
    if (m < 0 || m > 100) {
      setErr('نسبة العمولة من 0 إلى 100');
      return;
    }
    if (prods.some((x) => x.name === n && x.code !== editCode)) {
      setErr('اسم المنتج مسجل مسبقًا');
      return;
    }
    const c = code.trim() || nextPCode();
    if (!/^\d{1,10}$/.test(c)) {
      setErr('كود المنتج أرقام فقط (حتى 10 أرقام)');
      return;
    }
    if (prods.some((x) => String(x.code) === c && String(x.code) !== String(editCode))) {
      setErr('كود المنتج مستخدم لمنتج آخر');
      return;
    }

    const rec: Producer = { code: c, name: n, type, phone: phone.trim(), comm: m };
    let next: Producer[];
    if (editCode) {
      next = prods.map((x) => (x.code === editCode ? { ...x, ...rec } : x));
    } else {
      next = [...prods, { ...rec, date: today(), by: me?.n || '' }];
    }
    saveProds(next);
    resetForm();
    setOk(`تم حفظ المنتج كود ${c}`);
  };

  const handleEdit = (x: Producer) => {
    setEditCode(x.code);
    setCode(x.code);
    setName(x.name);
    setType(x.type);
    setPhone(x.phone || '');
    setComm(String(x.comm || ''));
    setErr('');
    setOk('');
  };

  const handleDelete = (idx: number) => {
    const x = prods[idx];
    const usedCount = docs.filter((d) => (d.f.prod || '').startsWith(x.code + ' — ')).length;
    if (usedCount) {
      setDelError(`المنتج ${x.name} مستخدم في ${usedCount} وثيقة ولا يمكن حذفه`);
      setConfirmDelIdx(null);
      return;
    }
    if (confirmDelIdx !== idx) {
      setConfirmDelIdx(idx);
      setDelError('');
      return;
    }
    const next = prods.filter((_, i) => i !== idx);
    saveProds(next);
    resetForm();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-4 pt-10 overflow-y-auto no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) setProdModalOpen(false);
      }}
    >
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
          <h3 className="font-bold text-slate-900 dark:text-slate-100">تكويد المنتجين</h3>
          <button
            type="button"
            onClick={() => setProdModalOpen(false)}
            className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg p-4">
            <h4 className="text-sm font-bold text-[#0f4c81] dark:text-sky-400 mb-3">بيانات المنتج</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                  الكود (يدوي أو تلقائي)
                </label>
                <input
                  value={code}
                  readOnly={!!editCode}
                  inputMode="numeric"
                  maxLength={10}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 font-mono read-only:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">اسم المنتج</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">النوع</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900"
                >
                  <option>وسيط</option>
                  <option>وكيل</option>
                  <option>سمسار</option>
                  <option>بنك</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">الهاتف</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">نسبة العمولة %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={comm}
                  onChange={(e) => setComm(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 font-mono"
                />
              </div>
            </div>

            {err && <div className="text-sm text-red-600 dark:text-red-400 mt-3">{err}</div>}
            {ok && <div className="text-sm text-emerald-600 dark:text-emerald-400 mt-3">{ok}</div>}

            <div className="flex gap-2 mt-4">
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
              >
                حفظ
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 text-sm font-semibold border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                جديد
              </button>
            </div>
          </div>

          {delError && <div className="text-sm text-red-600 dark:text-red-400">{delError}</div>}

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                <tr>
                  <th className="px-3 py-2 text-right font-semibold">الكود</th>
                  <th className="px-3 py-2 text-right font-semibold">اسم المنتج</th>
                  <th className="px-3 py-2 text-right font-semibold">النوع</th>
                  <th className="px-3 py-2 text-right font-semibold">الهاتف</th>
                  <th className="px-3 py-2 text-right font-semibold">العمولة %</th>
                  <th className="px-3 py-2 text-right font-semibold">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {prods.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-4 text-center text-slate-500">
                      لا يوجد منتجون بعد
                    </td>
                  </tr>
                ) : (
                  prods.map((x, idx) => (
                    <tr key={x.code} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="px-3 py-2 font-mono">{x.code}</td>
                      <td className="px-3 py-2 font-medium">{x.name}</td>
                      <td className="px-3 py-2">{x.type}</td>
                      <td className="px-3 py-2 font-mono">{x.phone || '—'}</td>
                      <td className="px-3 py-2 font-mono">{x.comm || 0}%</td>
                      <td className="px-3 py-2 whitespace-nowrap space-x-2 space-x-reverse">
                        <button
                          type="button"
                          onClick={() => handleEdit(x)}
                          className="px-2.5 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded hover:bg-slate-200 cursor-pointer"
                        >
                          تعديل
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDelete(idx)}
                            className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                          >
                            {confirmDelIdx === idx ? 'تأكيد الحذف؟' : 'حذف'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
