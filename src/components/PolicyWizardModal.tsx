import React, { useEffect, useState } from 'react';
import { X, MoreHorizontal } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GEN } from '../lib/constants';
import { addMonths, today } from '../lib/storage';

export const PolicyWizardModal: React.FC = () => {
  const {
    wizOpen,
    setWizOpen,
    curCategory,
    can,
    custs,
    prods,
    myDocs,
    navigate,
    setWizardPrefill,
  } = useApp();

  const [op, setOp] = useState('');
  const [custCode, setCustCode] = useState('0');
  const [custName, setCustName] = useState('');
  const [custPickerOpen, setCustPickerOpen] = useState(false);
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState(addMonths(today(), 12));
  const [endTouched, setEndTouched] = useState(false);
  const [product, setProduct] = useState('');
  const [prodCode, setProdCode] = useState('');
  const [prodName, setProdName] = useState('');
  const [prodPickerOpen, setProdPickerOpen] = useState(false);
  const [currency, setCurrency] = useState('جنيه مصري');
  const [insured, setInsured] = useState('');
  const [insuredEditable, setInsuredEditable] = useState(false);
  const [err, setErr] = useState('');

  const isCar = curCategory === 'car';
  const opOptions = ['فردي', 'شركة'].map(
    (x) => `إصدار جديد - ${isCar ? 'سيارات' : 'تأمينات عامة'} - ${x}`,
  );
  const prodOptions: [string, string][] = isCar
    ? ['إجباري', 'خاص', 'تجاري']
        .filter((x) => can('car:' + x))
        .map((x) => [x, `سيارات — ${x === 'إجباري' ? 'إجباري' : `${x} (تكميلي)`}`])
    : Object.keys(GEN).map((x) => [x, `تأمينات عامة — ${x}`]);

  useEffect(() => {
    if (wizOpen) {
      const t = today();
      setOp(opOptions[0]);
      setCustCode('0');
      setCustName('');
      setCustPickerOpen(false);
      setStartDate(t);
      setEndDate(addMonths(t, 12));
      setEndTouched(false);
      setProduct('');
      setProdCode('');
      setProdName('');
      setProdPickerOpen(false);
      setCurrency('جنيه مصري');
      setInsured('');
      setInsuredEditable(false);
      setErr('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wizOpen, curCategory]);

  if (!wizOpen) return null;

  const codeOf = (name: string) => {
    const c = custs.find((x) => x.name === name);
    return c ? String(c.code) : '0';
  };

  const handleCustNameChange = (val: string) => {
    setCustName(val);
    setCustCode(codeOf(val.trim()));
    if (!insuredEditable) setInsured(val.trim());
  };

  const handleCustCodeChange = (val: string) => {
    setCustCode(val);
    const c = custs.find((x) => String(x.code) === val.trim());
    if (c) {
      setCustName(c.name);
      if (!insuredEditable) setInsured(c.name);
    }
  };

  const handleProdCodeChange = (val: string) => {
    setProdCode(val);
    const p = prods.find((x) => String(x.code) === val.trim());
    setProdName(p ? `${p.name} (${p.type})` : '');
  };

  const filteredCusts = custs.filter(
    (c) => !custName.trim() || c.name.includes(custName.trim()) || String(c.code).includes(custName.trim()),
  );

  const handleSubmit = () => {
    setErr('');
    const name = custName.trim();
    if (!name) {
      setErr('أدخل اسم العميل');
      return;
    }
    const cc = custCode.trim();
    if (cc && cc !== '0' && !custs.some((c) => String(c.code) === cc && c.name === name)) {
      setErr('كود العميل لا يطابق الاسم — اختر العميل من القائمة أو اترك الكود 0 لعميل جديد');
      return;
    }
    if (!startDate || !endDate || endDate <= startDate) {
      setErr('تاريخ النهاية يجب أن يكون بعد تاريخ البداية');
      return;
    }
    if (!product) {
      setErr('اختر المنتج');
      return;
    }
    if (!currency) {
      setErr('اختر عملة البوليصة');
      return;
    }
    const matchedProd = prods.find((x) => String(x.code) === prodCode.trim());
    if (prodCode.trim() && !matchedProd) {
      setErr('كود المنتج غير موجود في قائمة المنتجين');
      return;
    }

    const months = Math.max(
      1,
      Math.round((new Date(endDate).getTime() - new Date(startDate).getTime()) / 864e5 / 30.4375),
    );
    const ptype = op.split(' - ').pop() || 'فردي';
    const oldCust = custs.find((c) => c.name === name);
    const oldDoc = myDocs().find((d) => d.f.name === name);
    const addr = oldCust?.addr || oldDoc?.f.addr || '';

    setWizOpen(false);
    navigate(curCategory);
    setWizardPrefill({
      name,
      start: startDate,
      months,
      product,
      ptype,
      prod: matchedProd ? `${matchedProd.code} — ${matchedProd.name} (${matchedProd.type})` : 'مباشر',
      insured: insured.trim() && insured.trim() !== name ? insured.trim() : undefined,
      addr,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-4 pt-10 overflow-y-auto no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) setWizOpen(false);
      }}
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-emerald-50 dark:bg-emerald-950/40 border-b border-slate-200 dark:border-slate-700">
          <h3 className="font-bold text-slate-900 dark:text-slate-100">مساعد البوليصة</h3>
          <button
            type="button"
            onClick={() => setWizOpen(false)}
            className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-sm font-bold text-[#0f4c81] dark:text-sky-400 underline">
            تفاصيل الوثيقة
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">العملية</label>
            <select
              value={op}
              onChange={(e) => setOp(e.target.value)}
              className="sm:col-span-3 px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800"
            >
              {opOptions.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center relative">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">اسم العميل</label>
            <div className="sm:col-span-3 flex gap-2">
              <input
                value={custCode}
                onChange={(e) => handleCustCodeChange(e.target.value)}
                inputMode="numeric"
                title="كود العميل"
                className="w-24 px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 font-mono"
              />
              <input
                value={custName}
                onChange={(e) => handleCustNameChange(e.target.value)}
                placeholder="اسم العميل"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => setCustPickerOpen((v) => !v)}
                title="اختيار عميل سابق"
                className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
            {custPickerOpen && (
              <div className="sm:col-start-2 sm:col-span-3 max-h-44 overflow-y-auto border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCusts.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-slate-500">لا يوجد عملاء سابقون</div>
                ) : (
                  filteredCusts.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setCustName(c.name);
                        setCustCode(String(c.code));
                        if (!insuredEditable) setInsured(c.name);
                        setCustPickerOpen(false);
                      }}
                      className="w-full text-right px-3 py-2 text-sm hover:bg-sky-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className="font-mono text-slate-500">{c.code}</span> — {c.name}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                تاريخ البداية
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (!endTouched && e.target.value) setEndDate(addMonths(e.target.value, 12));
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                تاريخ النهاية
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setEndTouched(true);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">تاريخ الإصدار</label>
            <input
              type="date"
              value={today()}
              readOnly
              className="sm:col-span-3 max-w-xs px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono opacity-80"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">المنتج</label>
            <select
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              className="sm:col-span-3 px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800"
            >
              <option value="">الرجاء الاختيار</option>
              {prodOptions.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">الحالة الإنتاجية</label>
            <div className="sm:col-span-3 flex gap-2">
              <input
                value={prodCode}
                onChange={(e) => handleProdCodeChange(e.target.value)}
                placeholder="الكود"
                className="w-24 px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 font-mono"
              />
              <input
                value={prodName}
                readOnly
                placeholder="مباشر"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-slate-100 dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => setProdPickerOpen((v) => !v)}
                title="اختيار المنتج"
                className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
            {prodPickerOpen && (
              <div className="sm:col-start-2 sm:col-span-3 max-h-40 overflow-y-auto border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    handleProdCodeChange('');
                    setProdPickerOpen(false);
                  }}
                  className="w-full text-right px-3 py-2 text-sm hover:bg-sky-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  مباشر (بدون منتج)
                </button>
                {prods.map((x) => (
                  <button
                    key={x.code}
                    type="button"
                    onClick={() => {
                      handleProdCodeChange(String(x.code));
                      setProdPickerOpen(false);
                    }}
                    className="w-full text-right px-3 py-2 text-sm hover:bg-sky-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span className="font-mono">{x.code}</span> — {x.name} ({x.type})
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">عملة البوليصة</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="sm:col-span-3 px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800"
            >
              <option value="">الرجاء الاختيار</option>
              <option value="جنيه مصري">جنيه مصري</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">اسم المؤمَّن عليه</label>
            <div className="sm:col-span-3 flex gap-2">
              <input
                value={insured}
                readOnly={!insuredEditable}
                onChange={(e) => setInsured(e.target.value)}
                placeholder="نفس العميل"
                className={`flex-1 px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg ${
                  insuredEditable ? 'bg-white dark:bg-slate-800' : 'bg-slate-100 dark:bg-slate-800'
                }`}
              />
              <button
                type="button"
                onClick={() => setInsuredEditable(true)}
                title="تحديد مؤمَّن عليه مختلف"
                className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {err && <div className="text-sm text-red-600 dark:text-red-400">{err}</div>}

          <div className="flex gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleSubmit}
              className="px-5 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
            >
              متابعة لإدخال البيانات
            </button>
            <button
              type="button"
              onClick={() => setWizOpen(false)}
              className="px-5 py-2 text-sm font-semibold border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
