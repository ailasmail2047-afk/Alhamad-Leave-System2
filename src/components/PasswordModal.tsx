import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { checkPw, pwErr, setPw } from '../lib/security';

export const PasswordModal: React.FC = () => {
  const { pwModalOpen, pwForced, closePwModal, me, setMe, users, setUsers, audit } = useApp();
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [repPw, setRepPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (pwModalOpen) {
      setCurPw('');
      setNewPw('');
      setRepPw('');
      setErr('');
    }
  }, [pwModalOpen]);

  if (!pwModalOpen || !me) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (!(await checkPw(me, curPw))) {
        audit('pw-change-fail', me.u);
        setErr('كلمة المرور الحالية غير صحيحة');
        return;
      }
      if (newPw !== repPw) {
        setErr('تأكيد كلمة المرور غير مطابق');
        return;
      }
      if (newPw === curPw) {
        setErr('اختر كلمة مرور مختلفة عن الحالية');
        return;
      }
      const pe = pwErr(newPw, me.u);
      if (pe) {
        setErr(pe);
        return;
      }
      const updated = { ...me };
      delete updated.def;
      await setPw(updated, newPw);
      setUsers(users.map((u) => (u.u === updated.u ? updated : u)));
      setMe(updated);
      audit('pw-change', me.u);
      closePwModal();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
          <h3 className="font-bold text-slate-900 dark:text-slate-100">تغيير كلمة المرور</h3>
          {!pwForced && (
            <button
              type="button"
              onClick={closePwModal}
              className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {pwForced && (
            <div className="text-sm bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded-lg p-3">
              كلمة المرور الحالية افتراضية ومعروفة للجميع. يجب تغييرها قبل المتابعة.
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              كلمة المرور الحالية
            </label>
            <input
              type="password"
              autoComplete="current-password"
              value={curPw}
              onChange={(e) => setCurPw(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              كلمة المرور الجديدة
            </label>
            <input
              type="password"
              autoComplete="new-password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              تأكيد كلمة المرور الجديدة
            </label>
            <input
              type="password"
              autoComplete="new-password"
              value={repPw}
              onChange={(e) => setRepPw(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            8 أحرف على الأقل، وتحتوي على حروف وأرقام، وليست شائعة.
          </p>

          {err && (
            <div className="text-sm text-red-600 dark:text-red-400">{err}</div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
            >
              حفظ كلمة المرور
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
