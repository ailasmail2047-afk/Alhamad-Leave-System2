import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { addMonths, monthsBetween, today } from '../lib/storage';

export const RenewalModal: React.FC = () => {
  const {
    renOpen,
    closeRenModal,
    renDefaultPolicy,
    myDocs,
    nextPolicyNo,
    navigate,
    setRenewState,
    setPreselectedClaimPolicy,
  } = useApp();

  const activePolicies = myDocs().filter((d) => !d.closed);

  const [pno, setPno] = useState('');
  const [mode, setMode] = useState<'same' | 'new'>('same');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [fee, setFee] = useState('0');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState('');

  const selectedDoc = activePolicies.find((d) => d.no === pno.trim());

  useEffect(() => {
    if (renOpen) {
      setPno(renDefaultPolicy || '');
      setMode('same');
      setFee('0');
      setNotes('');
      setErr('');
      const d = activePolicies.find((x) => x.no === (renDefaultPolicy || '').trim());
      if (d) {
        const m = Math.min(12, +d.f.months || 12);
        setStartDate(d.end);
        setEndDate(addMonths(d.end, m));
      } else {
        setStartDate('');
        setEndDate('');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renOpen, renDefaultPolicy]);

  if (!renOpen) return null;

  const handlePolicyChange = (val: string) => {
    setPno(val);
    const d = activePolicies.find((x) => x.no === val.trim());
    if (d) {
      const m = Math.min(12, +d.f.months || 12);
      setStartDate(d.end);
      setEndDate(addMonths(d.end, m));
    } else {
      setStartDate('');
      setEndDate('');
    }
  };

  const newPolicyNoLabel = selectedDoc
    ? mode === 'same'
      ? selectedDoc.no
      : `${nextPolicyNo(selectedDoc.cur)} (يُولَّد عند الإصدار)`
    : '';

  const handleRenew = () => {
    setErr('');
    if (!selectedDoc) {
      setErr('اختر رقم وثيقة صحيح (غير ملغاة) من القائمة');
      return;
    }
    if (mode === 'new' && selectedDoc.renewedTo) {
      setErr(`هذه الوثيقة سبق تجديدها بوثيقة جديدة رقم ${selectedDoc.renewedTo}`);
      return;
    }
    if (!startDate || !endDate || endDate <= startDate) {
      setErr('تاريخ نهاية التجديد يجب أن يكون بعد تاريخ البداية');
      return;
    }
    const diff = (new Date(startDate).getTime() - new Date(today()).getTime()) / 864e5;
    if (diff > 60 || diff < -30) {
      setErr('التجديد متاح لبداية تقع من 30 يومًا قبل اليوم حتى 60 يومًا بعده');
      return;
    }
    const rf = +fee || 0;
    if (rf < 0) {
      setErr('رسوم التجديد لا يمكن أن تكون سالبة');
      return;
    }
    const m = monthsBetween(startDate, endDate);
    closeRenModal();
    navigate(selectedDoc.cur);
    setRenewState({
      no: selectedDoc.no,
      mode,
      fee: rf,
      notes: notes.trim(),
      start: startDate,
      end: endDate,
    });
    // Note: PolicyIssuancePage reads renewState and pre-fills months = m
    void m;
  };

  const handleGoClaims = () => {
    const val = pno.trim();
    closeRenModal();
    if (val) setPreselectedClaimPolicy(val);
    navigate('clm');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-4 pt-10 overflow-y-auto no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeRenModal();
      }}
    >
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
          <h3 className="font-bold text-slate-900 dark:text-slate-100">تجديد البوليصة</h3>
          <button
            type="button"
            onClick={closeRenModal}
            className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">رقم الوثيقة الأصلية</label>
            <div className="sm:col-span-2">
              <input
                list="rn_pl_list"
                value={pno}
                onChange={(e) => handlePolicyChange(e.target.value)}
                placeholder="اكتب أو اختر رقم الوثيقة"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 font-mono"
              />
              <datalist id="rn_pl_list">
                {activePolicies.map((d) => (
                  <option key={d.no} value={d.no}>
                    {d.f.name}
                  </option>
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">المؤمَّن له</label>
            <input
              readOnly
              value={selectedDoc?.f.name || ''}
              className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-slate-100 dark:bg-slate-800"
            />
          </div>

          <div className="space-y-2 py-1">
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="radio"
                name="rn_m"
                checked={mode === 'same'}
                onChange={() => setMode('same')}
              />
              <span>تجديد بملحق — رقم الوثيقة نفسه</span>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="radio"
                name="rn_m"
                checked={mode === 'new'}
                onChange={() => setMode('new')}
              />
              <span>وثيقة جديدة — رقم وثيقة جديد</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">تاريخ بداية العقد</label>
              <input
                readOnly
                value={selectedDoc ? selectedDoc.cs || selectedDoc.f.start : ''}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">نهاية العقد</label>
              <input
                readOnly
                value={selectedDoc?.end || ''}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">تاريخ البداية (التجديد)</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">تاريخ النهاية (التجديد)</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">رقم الوثيقة بعد التجديد</label>
            <input
              readOnly
              value={newPolicyNoLabel}
              className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">رسوم التجديد الإدارية</label>
            <input
              type="number"
              min={0}
              step="any"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">ملاحظات</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800"
            />
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            بعد الضغط على «جدد» تُفتح بيانات الوثيقة الأساسية للتعديل، ثم الشروط من جديد، ثم يُحتسب القسط كإصدار جديد.
          </p>

          {err && <div className="text-sm text-red-600 dark:text-red-400">{err}</div>}

          <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleRenew}
              className="px-5 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
            >
              جدد
            </button>
            <button
              type="button"
              onClick={handleGoClaims}
              className="px-4 py-2 text-sm font-semibold border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              التعويضات
            </button>
            <button
              type="button"
              onClick={closeRenModal}
              className="px-4 py-2 text-sm font-semibold border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
