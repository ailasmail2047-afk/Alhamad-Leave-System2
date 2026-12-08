import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { FORM_FIELDS } from '../lib/constants';
import { today } from '../lib/storage';
import { useApp } from '../context/AppContext';
import type { PolicyRecord } from '../lib/types';

interface BasicPolicyModalProps {
  open: boolean;
  policy: PolicyRecord | null;
  allowSum?: boolean;
  onClose: () => void;
  onSaved?: (changes: { id: string; lbl: string; ov: string; nv: string }[]) => void;
}

export const BasicPolicyModal: React.FC<BasicPolicyModalProps> = ({
  open,
  policy,
  allowSum = false,
  onClose,
  onSaved,
}) => {
  const { docs, saveDocs, me, audit } = useApp();
  const [values, setValues] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  useEffect(() => {
    if (open && policy) {
      setValues({ ...policy.f });
      setErr('');
      setOk('');
    }
  }, [open, policy]);

  if (!open || !policy) return null;

  const excludedFields = allowSum ? ['start', 'months'] : ['start', 'months', 'sum'];
  const editFields = FORM_FIELDS[policy.cur].filter(([id]) => !excludedFields.includes(id));

  const handleSave = () => {
    setErr('');
    setOk('');
    const changes: { id: string; lbl: string; ov: string; nv: string }[] = [];
    editFields.forEach(([id, lbl]) => {
      const nv = (values[id] || '').trim();
      const ov = String(policy.f[id] || '');
      if (nv !== ov) {
        changes.push({ id, lbl, ov, nv });
      }
    });
    if (!changes.length) {
      setErr('لم يتم إجراء أي تغيير على البيانات الأساسية');
      return;
    }

    const updatedDocs = docs.map((d) => {
      if (d.no !== policy.no) return d;
      const nextF = { ...d.f };
      changes.forEach((c) => {
        nextF[c.id] = c.nv;
      });
      return {
        ...d,
        f: nextF,
        edited: today(),
        editedBy: me?.n || '',
      };
    });
    saveDocs(updatedDocs);
    audit('doc-edit-end', `${policy.no} (${changes.map((c) => c.lbl).join('، ')})`);
    setOk('تم حفظ تعديلات البيانات الأساسية للوثيقة بنجاح');
    onSaved?.(changes);
    setTimeout(onClose, 500);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-4 pt-8 overflow-y-auto no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
          <h3 className="font-bold text-slate-900 dark:text-slate-100">
            تعديل البيانات الأساسية للوثيقة — <span className="font-mono">{policy.no}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-sm text-[#0f4c81] dark:text-sky-400 bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 rounded-lg px-4 py-2.5 flex flex-wrap gap-4">
            <span>
              <b>رقم الوثيقة:</b> <span className="font-mono">{policy.no}</span>
            </span>
            <span>
              <b>القسم:</b> {policy.cur === 'car' ? 'تأمين السيارات' : 'التأمينات العامة'}
            </span>
            <span>
              <b>الفترة:</b> <span className="font-mono">{policy.f.start} ← {policy.end}</span>
            </span>
            {allowSum && (
              <span>
                <b>مبلغ التأمين:</b>{' '}
                <span className="font-mono tabular-nums">{policy.f.sum || '0'}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {editFields.map(([id, label, type, options]) => (
              <div key={id}>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {label}
                </label>
                {type === 'select' ? (
                  <select
                    value={values[id] || ''}
                    onChange={(e) => setValues((p) => ({ ...p, [id]: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800"
                  >
                    {(options || []).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={type}
                    value={values[id] || ''}
                    onChange={(e) => setValues((p) => ({ ...p, [id]: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800"
                  />
                )}
              </div>
            ))}
          </div>

          {err && <div className="text-sm text-red-600 dark:text-red-400">{err}</div>}
          {ok && <div className="text-sm text-emerald-600 dark:text-emerald-400">{ok}</div>}

          <div className="flex gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
            >
              حفظ التعديلات على الوثيقة
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-sm font-semibold border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
