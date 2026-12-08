import React, { useMemo, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { today } from '../lib/storage';
import type { Customer } from '../lib/types';

export const CustomersPage: React.FC = () => {
  const {
    custs,
    saveCusts,
    docs,
    me,
    isAdmin,
    can,
    canPII,
    curCategory,
    navigate,
    setProdModalOpen,
  } = useApp();

  const nextCCode = useMemo(
    () => String(Math.max(10000, ...custs.map((c) => +c.code || 0)) + 1),
    [custs],
  );

  const [editCode, setEditCode] = useState<string | null>(null);
  const [code, setCode] = useState(nextCCode);
  const [name, setName] = useState('');
  const [type, setType] = useState('فردي');
  const [nid, setNid] = useState('');
  const [phone, setPhone] = useState('');
  const [addr, setAddr] = useState('');
  const [query, setQuery] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [confirmDelCode, setConfirmDelCode] = useState<string | null>(null);
  const [blockedMsg, setBlockedMsg] = useState<{ code: string; msg: string } | null>(null);

  const nameLocked = useMemo(
    () => Boolean(editCode && docs.some((d) => d.f.name === name)),
    [editCode, docs, name],
  );

  const resetForm = (customNext?: string) => {
    setEditCode(null);
    setCode(customNext || nextCCode);
    setName('');
    setType('فردي');
    setNid('');
    setPhone('');
    setAddr('');
    setErr('');
  };

  const handleSave = () => {
    setErr('');
    setOk('');
    const n = name.trim();
    if (!n) {
      setErr('أدخل اسم العميل');
      return;
    }
    if (custs.some((c) => c.name === n && String(c.code) !== String(editCode))) {
      setErr('اسم العميل مكوَّد مسبقًا');
      return;
    }
    const cCode = code.trim() || nextCCode;
    if (!/^\d{1,10}$/.test(cCode)) {
      setErr('كود العميل أرقام فقط (حتى 10 أرقام)');
      return;
    }
    if (custs.some((c) => String(c.code) === cCode && String(c.code) !== String(editCode))) {
      setErr('كود العميل مستخدم لعميل آخر');
      return;
    }

    const rec: Customer = {
      code: cCode,
      name: n,
      type,
      addr: addr.trim(),
    };
    if (canPII) {
      rec.nid = nid.trim();
      rec.phone = phone.trim();
    }

    let updated: Customer[];
    if (editCode) {
      updated = custs.map((c) => (String(c.code) === String(editCode) ? { ...c, ...rec } : c));
    } else {
      updated = [...custs, { ...rec, date: today(), by: me?.n || '' }];
    }
    saveCusts(updated);
    const futureNext = String(Math.max(10000, ...updated.map((c) => +c.code || 0)) + 1);
    resetForm(futureNext);
    setOk(`تم حفظ العميل كود ${cCode}`);
  };

  const startEdit = (c: Customer) => {
    setEditCode(c.code);
    setCode(c.code);
    setName(c.name);
    setType(c.type || 'فردي');
    setNid(c.nid || '');
    setPhone(c.phone || '');
    setAddr(c.addr || '');
    setOk('');
    setErr(
      docs.some((d) => d.f.name === c.name) ? 'الاسم لا يُعدَّل لأن للعميل وثائق مصدرة' : '',
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (c: Customer) => {
    if (!isAdmin) return;
    const n = docs.filter((d) => d.f.name === c.name).length;
    if (n > 0) {
      setBlockedMsg({ code: c.code, msg: `له ${n} وثيقة` });
      setConfirmDelCode(null);
      return;
    }
    setBlockedMsg(null);
    if (confirmDelCode !== c.code) {
      setConfirmDelCode(c.code);
      return;
    }
    const updated = custs.filter((x) => x.code !== c.code);
    saveCusts(updated);
    setConfirmDelCode(null);
    const futureNext = String(Math.max(10000, ...updated.map((x) => +x.code || 0)) + 1);
    resetForm(futureNext);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return custs;
    return custs.filter((c) =>
      [c.code, c.name, canPII ? c.phone : '', canPII ? c.nid : ''].some((v) =>
        String(v || '').toLowerCase().includes(q),
      ),
    );
  }, [custs, query, canPII]);

  return (
    <div className="space-y-4">
      {/* Sub-navigation tabs matching PoliciesSearchPage */}
      <div className="flex flex-wrap gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2">
        <button
          type="button"
          onClick={() => navigate(curCategory === 'car' ? 'scar' : 'sgen')}
          className="px-4 py-2 text-sm font-medium rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          الوثائق
        </button>
        <button
          type="button"
          className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#0f4c81] text-white cursor-pointer"
        >
          العملاء
        </button>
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

      {/* Form */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400 mb-4">
          تكويد العملاء
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              كود العميل (يدوي أو تلقائي)
            </label>
            <input
              inputMode="numeric"
              maxLength={10}
              readOnly={Boolean(editCode)}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="رقم الكود"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 read-only:bg-slate-100 dark:read-only:bg-slate-800/60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              اسم العميل / الشركة
            </label>
            <input
              readOnly={nameLocked}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 read-only:bg-slate-100 dark:read-only:bg-slate-800/60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              نوع العميل
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            >
              <option value="فردي">فردي</option>
              <option value="شركة">شركة</option>
            </select>
          </div>
          {canPII && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  الرقم القومي / السجل التجاري
                </label>
                <input
                  value={nid}
                  onChange={(e) => setNid(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  الهاتف
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              العنوان
            </label>
            <input
              value={addr}
              onChange={(e) => setAddr(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
        </div>

        {err && <div className="mt-3 text-sm text-red-600 dark:text-red-400">{err}</div>}
        {ok && <div className="mt-3 text-sm text-emerald-700 dark:text-emerald-400 font-medium">{ok}</div>}

        <div className="flex flex-wrap gap-2 mt-4">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>حفظ</span>
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setOk('');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>جديد</span>
          </button>
        </div>
      </div>

      {/* Customers table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400">
            العملاء المكوَّدون
          </h2>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث بالكود أو الاسم…"
            className="w-full sm:w-80 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2.5 text-right font-semibold">الكود</th>
                <th className="px-3 py-2.5 text-right font-semibold">الاسم</th>
                <th className="px-3 py-2.5 text-right font-semibold">النوع</th>
                {canPII && (
                  <>
                    <th className="px-3 py-2.5 text-right font-semibold">الرقم القومي / السجل</th>
                    <th className="px-3 py-2.5 text-right font-semibold">الهاتف</th>
                  </>
                )}
                <th className="px-3 py-2.5 text-right font-semibold">العنوان</th>
                <th className="px-3 py-2.5 text-right font-semibold">عدد الوثائق</th>
                <th className="px-3 py-2.5 text-right font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canPII ? 8 : 6} className="px-4 py-8 text-center text-slate-500">
                    لا يوجد عملاء
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const docCount = docs.filter((d) => d.f.name === c.name).length;
                  const canEditRow = isAdmin || c.by === me?.n || me?.role === 'موظف تكويد';
                  const delLabel =
                    blockedMsg?.code === c.code
                      ? blockedMsg.msg
                      : confirmDelCode === c.code
                        ? 'تأكيد الحذف؟'
                        : 'حذف';
                  return (
                    <tr key={c.code} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2 font-mono">{c.code}</td>
                      <td className="px-3 py-2 font-medium">{c.name}</td>
                      <td className="px-3 py-2">{c.type || ''}</td>
                      {canPII && (
                        <>
                          <td className="px-3 py-2 font-mono">{c.nid || '—'}</td>
                          <td className="px-3 py-2 font-mono">{c.phone || '—'}</td>
                        </>
                      )}
                      <td className="px-3 py-2">{c.addr || '—'}</td>
                      <td className="px-3 py-2 tabular-nums">{docCount}</td>
                      <td className="px-3 py-2 whitespace-nowrap space-x-1.5 space-x-reverse">
                        {canEditRow && (
                          <button
                            type="button"
                            onClick={() => startEdit(c)}
                            className="px-2.5 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            تعديل
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDelete(c)}
                            className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                          >
                            {delLabel}
                          </button>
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
