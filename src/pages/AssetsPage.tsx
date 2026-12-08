import React, { useMemo, useRef, useState } from 'react';
import { Barcode, Plus, Save } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ACAT, AICON } from '../lib/constants';
import { fmt, today } from '../lib/storage';
import type { AssetRecord } from '../lib/types';

export const AssetsPage: React.FC = () => {
  const { assets, saveAssets, me, isAdmin, can, audit } = useApp();

  const [scan, setScan] = useState('');
  const [editBc, setEditBc] = useState<string | null>(null);
  const [bc, setBc] = useState('');
  const [name, setName] = useState('');
  const [cat, setCat] = useState('أدوات');
  const [loc, setLoc] = useState('');
  const [hd, setHd] = useState('');
  const [dt, setDt] = useState('');
  const [vl, setVl] = useState('');
  const [st, setSt] = useState('سليم');
  const [nt, setNt] = useState('');

  const [catFilter, setCatFilter] = useState('');
  const [query, setQuery] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [confirmDelBc, setConfirmDelBc] = useState<string | null>(null);

  const scanRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const resetForm = (targetCat = catFilter) => {
    setEditBc(null);
    setBc('');
    setName('');
    setCat(ACAT.includes(targetCat) ? targetCat : 'أدوات');
    setLoc('');
    setHd('');
    setDt('');
    setVl('');
    setSt('سليم');
    setNt('');
    setScan('');
    setErr('');
    setTimeout(() => scanRef.current?.focus(), 0);
  };

  const fillAsset = (a: AssetRecord) => {
    setEditBc(a.bc);
    setBc(a.bc);
    setName(a.name);
    setCat(a.cat);
    setLoc(a.loc || '');
    setHd(a.hd || '');
    setDt(a.dt || '');
    setVl(a.vl ? String(a.vl) : '');
    setSt(a.st || 'سليم');
    setNt(a.nt || '');
  };

  const handleScanKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const scanned = scan.trim();
    if (!scanned) return;
    setOk('');
    const existing = assets.find((x) => x.bc === scanned);
    if (existing) {
      fillAsset(existing);
      setScan('');
      setErr('');
      setOk('الأصل موجود — يمكنك تعديل بياناته');
    } else {
      resetForm();
      setBc(scanned);
      setErr('باركود جديد — أكمل بيانات الأصل ثم احفظ');
      setTimeout(() => nameRef.current?.focus(), 0);
    }
  };

  const handleGenerateBarcode = () => {
    const maxN = Math.max(
      0,
      ...assets.map((a) => {
        const m = /^AST-(\d+)$/.exec(a.bc);
        return m ? +m[1] : 0;
      }),
    );
    setEditBc(null);
    setBc(`AST-${String(maxN + 1).padStart(5, '0')}`);
    setOk('');
    setErr('');
    setTimeout(() => nameRef.current?.focus(), 0);
  };

  const handleSave = () => {
    if (!can('ast')) return;
    setErr('');
    setOk('');
    const b = bc.trim();
    const nm = name.trim();
    const val = vl === '' ? 0 : +vl;

    if (!b) {
      setErr('أدخل الباركود أو امسحه');
      return;
    }
    if (!/^[A-Za-z0-9\-_.\/]{1,64}$/.test(b)) {
      setErr('الباركود حروف إنجليزية وأرقام وعلامات - _ . / فقط (حتى 64 حرفًا)');
      return;
    }
    if (!nm) {
      setErr('أدخل اسم الأصل');
      return;
    }
    if (!(val >= 0)) {
      setErr('القيمة غير صحيحة');
      return;
    }
    if (!editBc && assets.some((x) => x.bc === b)) {
      setErr('هذا الباركود مسجل مسبقًا');
      return;
    }

    const rec: AssetRecord = {
      bc: b,
      name: nm,
      cat,
      loc: loc.trim(),
      hd: hd.trim(),
      dt,
      vl: val,
      st,
      nt: nt.trim(),
    };

    if (editBc) {
      saveAssets(assets.map((x) => (x.bc === editBc ? { ...x, ...rec } : x)));
    } else {
      saveAssets([{ ...rec, date: today(), by: me?.n || '' }, ...assets]);
      audit('asset-add', b);
    }
    resetForm();
    setOk(`تم حفظ الأصل ${b}`);
  };

  const handleDelete = (targetBc: string) => {
    if (!isAdmin) return;
    if (confirmDelBc !== targetBc) {
      setConfirmDelBc(targetBc);
      return;
    }
    audit('asset-delete', targetBc);
    saveAssets(assets.filter((x) => x.bc !== targetBc));
    setConfirmDelBc(null);
    resetForm();
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter(
      (a) =>
        (!catFilter || a.cat === catFilter) &&
        (!q ||
          [a.bc, a.name, a.loc, a.hd].some((v) =>
            String(v || '').toLowerCase().includes(q),
          )),
    );
  }, [assets, catFilter, query]);

  const totalValue = useMemo(
    () => filtered.reduce((sum, a) => sum + (+a.vl || 0), 0),
    [filtered],
  );

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400 mb-4">
          أصول الشركة — إدخال الباركود
        </h2>

        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            امسح الباركود أو اكتبه ثم اضغط Enter
          </label>
          <input
            ref={scanRef}
            value={scan}
            onChange={(e) => setScan(e.target.value)}
            onKeyDown={handleScanKeyDown}
            autoComplete="off"
            placeholder="الباركود…"
            className="w-full px-3 py-2.5 text-base font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              الباركود
            </label>
            <input
              readOnly={Boolean(editBc)}
              value={bc}
              onChange={(e) => setBc(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 read-only:bg-slate-100 dark:read-only:bg-slate-800/60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              اسم الأصل
            </label>
            <input
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              التصنيف
            </label>
            <select
              value={cat}
              onChange={(e) => setCat(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            >
              {ACAT.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              الموقع / القسم
            </label>
            <input
              value={loc}
              onChange={(e) => setLoc(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              المسؤول عن العهدة
            </label>
            <input
              value={hd}
              onChange={(e) => setHd(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              تاريخ الشراء
            </label>
            <input
              type="date"
              value={dt}
              onChange={(e) => setDt(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              القيمة (ج.م)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={vl}
              onChange={(e) => setVl(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              الحالة
            </label>
            <select
              value={st}
              onChange={(e) => setSt(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            >
              <option value="سليم">سليم</option>
              <option value="يحتاج صيانة">يحتاج صيانة</option>
              <option value="تالف">تالف</option>
              <option value="خارج الخدمة">خارج الخدمة</option>
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              ملاحظات
            </label>
            <input
              value={nt}
              onChange={(e) => setNt(e.target.value)}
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
            onClick={handleGenerateBarcode}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Barcode className="w-4 h-4" />
            <span>توليد باركود تلقائي</span>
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

      {/* Assets ledger */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400">
            سجل الأصول
          </h2>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث بالباركود أو الاسم أو الموقع…"
            className="w-full sm:w-80 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
          />
        </div>

        {/* Category tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCatFilter('')}
            className={`px-3 py-1.5 text-sm rounded-lg cursor-pointer whitespace-nowrap ${
              catFilter === ''
                ? 'bg-[#0f4c81] text-white font-semibold'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            الكل
          </button>
          {ACAT.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`px-3 py-1.5 text-sm rounded-lg cursor-pointer whitespace-nowrap ${
                catFilter === c
                  ? 'bg-[#0f4c81] text-white font-semibold'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {AICON[c]} {c}
            </button>
          ))}
        </div>

        {/* KPI strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-sm">
          <div>
            <div className="text-xs text-slate-500">عدد الأصول</div>
            <div className="font-bold text-base tabular-nums">{filtered.length}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">إجمالي القيمة</div>
            <div className="font-bold text-base tabular-nums text-[#0f4c81] dark:text-sky-400">
              {fmt(totalValue)}
            </div>
          </div>
          {ACAT.map((c) => (
            <div key={c}>
              <div className="text-xs text-slate-500">
                {AICON[c]} {c}
              </div>
              <div className="font-bold text-base tabular-nums">
                {assets.filter((a) => a.cat === c).length}
              </div>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2.5 text-right font-semibold">الباركود</th>
                <th className="px-3 py-2.5 text-right font-semibold">اسم الأصل</th>
                <th className="px-3 py-2.5 text-right font-semibold">التصنيف</th>
                <th className="px-3 py-2.5 text-right font-semibold">الموقع</th>
                <th className="px-3 py-2.5 text-right font-semibold">العهدة</th>
                <th className="px-3 py-2.5 text-right font-semibold">تاريخ الشراء</th>
                <th className="px-3 py-2.5 text-right font-semibold">القيمة</th>
                <th className="px-3 py-2.5 text-right font-semibold">الحالة</th>
                <th className="px-3 py-2.5 text-right font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    لا توجد أصول
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.bc} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-mono">{a.bc}</td>
                    <td className="px-3 py-2 font-medium">{a.name}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {AICON[a.cat] || ''} {a.cat}
                    </td>
                    <td className="px-3 py-2">{a.loc || '—'}</td>
                    <td className="px-3 py-2">{a.hd || '—'}</td>
                    <td className="px-3 py-2 font-mono whitespace-nowrap">{a.dt || '—'}</td>
                    <td className="px-3 py-2 tabular-nums whitespace-nowrap">{fmt(a.vl || 0)}</td>
                    <td className="px-3 py-2">{a.st || ''}</td>
                    <td className="px-3 py-2 whitespace-nowrap space-x-1.5 space-x-reverse">
                      <button
                        type="button"
                        onClick={() => {
                          fillAsset(a);
                          setErr('');
                          setOk('');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-2.5 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        تعديل
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDelete(a.bc)}
                          className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                        >
                          {confirmDelBc === a.bc ? 'تأكيد الحذف؟' : 'حذف'}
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
  );
};
