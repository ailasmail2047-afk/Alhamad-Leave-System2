import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Check,
  Plus,
  Trash2,
  Calculator,
  Save,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  FORM_FIELDS,
  GEN,
  KINDS,
  LAY_BODY,
  LAY_HD,
  MODELS,
  REQ_FIELDS,
  COVER,
} from '../lib/constants';
import {
  dedText,
  defTerms,
  noDefEx,
  premCompute,
  premRows,
  specialTerms,
} from '../lib/calculations';
import { addMonths, fmt, monthsBetween, n2, today } from '../lib/storage';
import type { PolicyRecord, PremiumRow } from '../lib/types';
import { PolicyDocumentView } from '../components/PolicyDocumentView';

type Step = 1 | 2 | 3 | 4;

interface TermRowItem {
  id: string;
  text: string;
  checked: boolean;
}

export const PolicyIssuancePage: React.FC = () => {
  const {
    curCategory,
    docs,
    saveDocs,
    ends,
    saveEnds,
    sysConds,
    delBuiltInConds,
    can,
    isAdmin,
    me,
    audit,
    custAuto,
    nextPolicyNo,
    navigate,
    editState,
    setEditState,
    renewState,
    setRenewState,
    viewDocNo,
    setViewDocNo,
    copyDraft,
    setCopyDraft,
    wizardPrefill,
    setWizardPrefill,
  } = useApp();

  const isCar = curCategory === 'car';
  const [step, setStep] = useState<Step>(1);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [cycle, setCycle] = useState('12');
  const [formErr, setFormErr] = useState('');
  const [formInfo, setFormInfo] = useState('');

  // Step 2: Terms
  const [termRows, setTermRows] = useState<TermRowItem[]>([]);
  const [deductible, setDeductible] = useState('');
  const [specialNote, setSpecialNote] = useState('');
  const [exclusions, setExclusions] = useState('');

  // Step 3: Premium
  const [covRows, setCovRows] = useState<PremiumRow[]>([]);
  const [manualPremChecked, setManualPremChecked] = useState(false);
  const [manualPremVal, setManualPremVal] = useState('0');
  const [premErr, setPremErr] = useState('');

  const initDefaults = () => {
    const base: Record<string, string> = {};
    FORM_FIELDS[curCategory].forEach(([id, , type, opts]) => {
      if (type === 'select' && opts && opts.length) base[id] = opts[0];
      else base[id] = '';
    });
    if (isCar) {
      const allowedUses = Object.keys(KINDS).filter((u) => can('car:' + u));
      base.use = allowedUses[0] || 'خاص';
      base.cover = Object.keys(COVER)[0];
      base.brand = '';
      base.year = String(new Date().getFullYear());
    } else {
      base.kind = Object.keys(GEN)[0];
    }
    base.start = today();
    base.months = '12';
    setFields(base);
    setCycle('12');
    setFormErr('');
    setFormInfo('');
  };

  // Handle view / edit / copy / renew / wizard prefill initialization
  useEffect(() => {
    if (viewDocNo) {
      setStep(4);
      return;
    }

    initDefaults();
    setStep(1);

    if (editState) {
      const r = editState.orig;
      setFields({ ...r.f });
      const m = +r.f.months || 12;
      setCycle([12, 6, 3, 1].includes(m) ? String(m) : '0');
      setFormInfo(`وضع تعديل الوثيقة ${r.no} — عدّل البيانات ثم تابع حتى حفظ التعديلات`);
      return;
    }

    if (renewState) {
      const orig = docs.find((d) => d.no === renewState.no);
      if (orig) {
        const m = monthsBetween(renewState.start, renewState.end);
        setFields({
          ...orig.f,
          start: renewState.start,
          months: String(m),
        });
        setCycle([12, 6, 3, 1].includes(m) ? String(m) : '0');
        setFormInfo(
          `تجديد الوثيقة ${orig.no}${renewState.mode === 'same' ? ' (بنفس الرقم)' : ' (بوثيقة جديدة)'} — راجع البيانات الأساسية وعدّلها، ثم تابع لإضافة الشروط من جديد واحتساب القسط كإصدار جديد.`,
        );
      }
      return;
    }

    if (copyDraft) {
      const next: Record<string, string> = {};
      FORM_FIELDS[curCategory].forEach(([id, , type, opts]) => {
        if (id === 'start') next[id] = today();
        else if (id === 'months') next[id] = '12';
        else if (copyDraft.f[id] && copyDraft.f[id] !== '—') next[id] = copyDraft.f[id];
        else if (type === 'select' && opts && opts.length) next[id] = opts[0];
        else next[id] = '';
      });
      setFields(next);
      setCycle('12');
      setFormInfo(`تم نسخ بيانات الوثيقة ${copyDraft.no} — راجع البيانات ثم أصدر وثيقة جديدة.`);
      setCopyDraft(null);
      return;
    }

    if (wizardPrefill) {
      setFields((prev) => ({
        ...prev,
        name: wizardPrefill.name,
        start: wizardPrefill.start,
        months: String(wizardPrefill.months),
        [isCar ? 'use' : 'kind']: wizardPrefill.product,
        ptype: wizardPrefill.ptype,
        prod: wizardPrefill.prod,
        ...(wizardPrefill.insured ? { insured: wizardPrefill.insured } : {}),
        ...(wizardPrefill.addr ? { addr: wizardPrefill.addr } : {}),
      }));
      const m = wizardPrefill.months;
      setCycle([12, 6, 3, 1].includes(m) ? String(m) : '0');
      setWizardPrefill(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curCategory, viewDocNo, editState, renewState]);

  const viewedDoc = viewDocNo ? docs.find((d) => d.no === viewDocNo) : null;

  const fieldMap = useMemo(() => {
    const m: Record<string, (typeof FORM_FIELDS)['gen'][number]> = {};
    FORM_FIELDS[curCategory].forEach((f) => {
      m[f[0]] = f;
    });
    return m;
  }, [curCategory]);

  const endDatePreview =
    fields.start && +fields.months > 0 ? addMonths(fields.start, +fields.months) : '';

  const productLabel = isCar
    ? `تأمين سيارات — ${fields.use || ''}${fields.use === 'إجباري' ? '' : ` — ${fields.cover || ''}`}`
    : `تأمينات عامة — ${fields.kind || ''}`;

  const opLabel = `${renewState ? 'تجديد — ' : 'إصدار جديد — '}${isCar ? 'سيارات' : 'تأمينات عامة'}`;
  const policyNoPreview = renewState
    ? renewState.mode === 'same'
      ? `${renewState.no} (تجديد بنفس الرقم)`
      : 'يُولَّد تلقائيًا (وثيقة تجديد جديدة)'
    : editState
      ? editState.no
      : 'يُولَّد تلقائيًا عند الإصدار';

  const handleFieldChange = (id: string, val: string) => {
    setFields((prev) => ({ ...prev, [id]: val }));
  };

  // Step 1 -> Step 2
  const goToTerms = () => {
    const reqList = REQ_FIELDS[curCategory];
    const missing = FORM_FIELDS[curCategory]
      .filter(([id]) => reqList.includes(id) && !(fields[id] || '').trim())
      .map(([, label]) => label);
    if (missing.length) {
      setFormErr('من فضلك أكمل الحقول: ' + missing.join('، '));
      return;
    }
    if (!(+fields.sum > 0) || !(+fields.months > 0)) {
      setFormErr('تأكد من إدخال مبلغ ومدة صحيحين');
      return;
    }
    setFormErr('');

    const cleanFields = { ...fields };
    if (isCar && cleanFields.use === 'إجباري') cleanFields.cover = '—';
    setFields(cleanFields);

    const existingTerms = editState?.orig.tm;
    const defList = defTerms(curCategory, cleanFields, sysConds, delBuiltInConds);
    const spList = specialTerms(curCategory, cleanFields, sysConds, delBuiltInConds).filter(
      (x) => !defList.includes(x),
    );

    if (existingTerms) {
      const checkedRows: TermRowItem[] = existingTerms.list.map((t, i) => ({
        id: 'ex_' + i,
        text: t,
        checked: true,
      }));
      const uncheckedRows: TermRowItem[] = defList
        .concat(spList)
        .filter((x) => !existingTerms.list.includes(x))
        .map((t, i) => ({
          id: 'un_' + i,
          text: t,
          checked: false,
        }));
      setTermRows([...checkedRows, ...uncheckedRows]);
      setDeductible(existingTerms.ded || '');
      setSpecialNote(existingTerms.sp || '');
      setExclusions(noDefEx(existingTerms.ex));
    } else {
      const customEx = sysConds
        .filter((x) => x.type === 'exception')
        .filter(
          (x) =>
            x.cat === 'الكل' ||
            (isCar
              ? x.cat === 'تأمين السيارات' ||
                (cleanFields.use === 'خاص' && x.cat === 'سيارات - خاص') ||
                (cleanFields.use === 'تجاري' && x.cat === 'سيارات - تجاري') ||
                (cleanFields.use === 'إجباري' && x.cat === 'سيارات - إجباري')
              : x.cat === 'التأمينات العامة' || x.cat === `عام - ${cleanFields.kind}`),
        )
        .map((x) => x.title + (x.text ? ': ' + x.text : ''));

      setTermRows([
        ...defList.map((t, i) => ({ id: 'd_' + i, text: t, checked: true })),
        ...spList.map((t, i) => ({ id: 's_' + i, text: t, checked: false })),
      ]);
      setDeductible(dedText(cleanFields));
      setSpecialNote('');
      setExclusions(customEx.join('\n'));
    }

    setStep(2);
    window.scrollTo(0, 0);
  };

  // Step 2 -> Step 3
  const goToPremium = () => {
    const o = editState?.orig;
    const samePolicyCore = Boolean(
      o &&
        o.pm?.rows?.[0]?.d !== undefined &&
        ['sum', 'months', 'use', 'kind', 'cover', 'year'].every(
          (k) => String(o.f[k] ?? '') === String(fields[k] ?? ''),
        ),
    );
    const rows = samePolicyCore ? o!.pm!.rows.map((r) => ({ ...r })) : premRows(fields, curCategory);
    setCovRows(rows);
    setManualPremChecked(Boolean(samePolicyCore && o?.pm?.mc));
    setManualPremVal(samePolicyCore && o?.pm?.mc ? String(o.pm.mv) : '0');
    setPremErr('');
    setStep(3);
    window.scrollTo(0, 0);
  };

  const premResult = useMemo(
    () =>
      premCompute(covRows, +fields.months || 12, manualPremChecked, +manualPremVal || 0),
    [covRows, fields.months, manualPremChecked, manualPremVal],
  );

  const updateCovRow = (idx: number, patch: Partial<PremiumRow>) => {
    setCovRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  // Step 3 -> Issue Policy (Step 4)
  const handleIssue = () => {
    setPremErr('');
    if (!premResult.rows.some((r) => r.on)) {
      setPremErr('اختر تغطية واحدة على الأقل');
      return;
    }
    if (!(premResult.due > 0)) {
      setPremErr('القسط المستحق يجب أن يكون أكبر من صفر');
      return;
    }

    const tm = {
      list: termRows.filter((r) => r.checked).map((r) => r.text.trim()).filter(Boolean),
      ded: deductible.trim(),
      sp: specialNote.trim(),
      ex: exclusions.trim(),
    };

    const rf = renewState ? Math.max(0, +renewState.fee || 0) : 0;
    const no = editState
      ? editState.no
      : renewState && renewState.mode === 'same'
        ? renewState.no
        : nextPolicyNo(curCategory);

    const record: PolicyRecord = {
      no,
      cur: curCategory,
      f: { ...fields },
      c: {
        tot: premResult.total + rf,
        prem: premResult.due,
        stamp: 0,
        sup: 0,
        fee: premResult.admin + rf,
      },
      pm: {
        rows: premResult.rows.map((x) => ({
          n: x.n,
          on: x.on,
          sum: x.sum,
          rate: x.rate,
          annual: x.annual,
          net: x.net,
          man: x.man,
          ann: x.ann,
          d: x.d,
          l: x.l,
          t: x.t,
          cp: x.cp,
          cman: x.cman,
          cm: x.cm,
          basic: x.basic,
        })),
        mc: manualPremChecked,
        mv: +manualPremVal || 0,
        due: premResult.due,
        fees: premResult.fees,
        admin: premResult.admin,
        renFee: rf,
        total: premResult.total + rf,
      },
      tm,
      imgs: editState?.orig.imgs || [],
      end: addMonths(fields.start, +fields.months),
      date: today(),
      by: me?.n || '',
      byU: me?.u || '',
    };

    custAuto(fields);

    let msg = '';
    if (editState) {
      audit('doc-edit', editState.no);
      const o = editState.orig;
      const merged: PolicyRecord = {
        ...record,
        date: o.date,
        by: o.by,
        byU: o.byU,
        edited: today(),
        editedBy: me?.n || '',
        printed: o.printed,
        lastPrint: o.lastPrint,
      };
      saveDocs(docs.map((d) => (d.no === editState.no ? merged : d)));
      setEditState(null);
    } else if (renewState) {
      const o = docs.find((d) => d.no === renewState.no);
      if (!o) {
        setPremErr('الوثيقة الأصلية غير موجودة');
        return;
      }
      if (renewState.mode === 'same') {
        const snap = JSON.parse(
          JSON.stringify({
            f: o.f,
            c: o.c,
            pm: o.pm || null,
            tm: o.tm || null,
            end: o.end,
            cs: o.cs || null,
            renewals: o.renewals || 0,
            icess: o.icess || 0,
            ra: o.ra || null,
          }),
        );
        const updatedPolicy: PolicyRecord = {
          ...o,
          ...record,
          date: o.date,
          by: o.by,
          byU: o.byU,
          cs: o.cs || o.f.start,
          renewals: (o.renewals || 0) + 1,
          renewedOn: today(),
          renewedBy: me?.n || '',
          printed: 0,
          lastPrint: undefined,
          icess: 0,
          ra: null,
          edited: today(),
          editedBy: me?.n || '',
        };
        const yy = new Date().getFullYear();
        const mx2 = Math.max(
          0,
          ...ends.filter((x) => x.no.startsWith('END-' + yy)).map((x) => +x.no.split('-')[2] || 0),
        );
        const endRec = {
          no: `END-${yy}-${String(mx2 + 1).padStart(5, '0')}`,
          type: 'ren' as const,
          pno: o.no,
          cur: o.cur,
          client: fields.name,
          eff: fields.start,
          notes: renewState.notes || '',
          by: me?.n || '',
          byU: me?.u || '',
          date: today(),
          amt: premResult.due,
          fees: premResult.feesSub + premResult.admin + rf,
          data: {
            full: true,
            nm: +fields.months,
            oldEnd: o.end,
            newEnd: updatedPolicy.end,
            newStart: fields.start,
            adj: 0,
            base: +((o.pm ? o.pm.due : o.c.prem) || 0),
            admin: rf,
            snap,
          },
        };
        saveEnds([endRec, ...ends]);
        saveDocs(docs.map((d) => (d.no === o.no ? updatedPolicy : d)));
        audit('doc-renew', `${o.no} → ${fields.start} / ${updatedPolicy.end} (${endRec.no})`);
        msg = `تم تجديد الوثيقة ${o.no} بالملحق ${endRec.no} — وتم تحديث بياناتها وشروطها وقسطها`;
      } else {
        record.renewedFrom = o.no;
        const nextDocs = docs.map((d) => (d.no === o.no ? { ...d, renewedTo: no } : d));
        saveDocs([record, ...nextDocs]);
        audit('doc-renew-new', `${o.no} → ${no}`);
        msg = `تم إصدار وثيقة التجديد ${no} بدلًا من الوثيقة ${o.no}`;
      }
      setRenewState(null);
    } else {
      saveDocs([record, ...docs]);
    }

    setFormInfo(msg);
    setViewDocNo(no);
    setStep(4);
    window.scrollTo(0, 0);
  };

  if (step === 4 && viewedDoc) {
    return (
      <div className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
          <button
            type="button"
            onClick={() => {
              setViewDocNo(null);
              navigate(curCategory === 'car' ? 'scar' : 'sgen');
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>رجوع لقائمة الوثائق</span>
          </button>
          {formInfo && <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">{formInfo}</span>}
        </div>

        <PolicyDocumentView
          policy={viewedDoc}
          onEdit={() => {
            setViewDocNo(null);
            setEditState({ no: viewedDoc.no, orig: viewedDoc });
          }}
          onAfterDelete={() => {
            setViewDocNo(null);
            navigate(curCategory === 'car' ? 'scar' : 'sgen');
          }}
        />
      </div>
    );
  }

  const renderFieldInput = (id: string) => {
    const def = fieldMap[id];
    if (!def) return null;
    const [, label, type, opts] = def;
    const isReq = REQ_FIELDS[curCategory].includes(id);

    if (id === 'months') {
      return (
        <div key={id}>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            الدورة {isReq && <span className="text-red-500">*</span>}
          </label>
          <div className="flex gap-2">
            <select
              value={cycle}
              onChange={(e) => {
                const v = e.target.value;
                setCycle(v);
                if (v !== '0') handleFieldChange('months', v);
              }}
              className="flex-1 px-3 py-2 text-sm border border-rose-300 dark:border-rose-800 rounded-lg bg-rose-50/60 dark:bg-rose-950/20 text-slate-900 dark:text-slate-100"
            >
              <option value="12">سنوي</option>
              <option value="6">نصف سنوي</option>
              <option value="3">ربع سنوي</option>
              <option value="1">شهري</option>
              <option value="0">مدة أخرى (بالأشهر)</option>
            </select>
            {cycle === '0' && (
              <input
                type="number"
                min={1}
                value={fields.months || ''}
                onChange={(e) => handleFieldChange('months', e.target.value)}
                className="w-24 px-3 py-2 text-sm border border-rose-300 dark:border-rose-800 rounded-lg bg-rose-50/60 dark:bg-rose-950/20 font-mono"
                placeholder="شهور"
              />
            )}
          </div>
        </div>
      );
    }

    const disabled = isCar && id === 'cover' && fields.use === 'إجباري';
    const reqStyle =
      isReq && !disabled
        ? 'border-rose-300 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/20'
        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800';

    if (type === 'select') {
      let options = opts || [];
      if (isCar && id === 'use') {
        options = options.filter((u) => can('car:' + u));
      }
      return (
        <div key={id}>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            {label} {isReq && <span className="text-red-500">*</span>}
          </label>
          <select
            value={fields[id] || ''}
            disabled={disabled}
            onChange={(e) => handleFieldChange(id, e.target.value)}
            className={`w-full px-3 py-2 text-sm border rounded-lg disabled:opacity-50 ${reqStyle}`}
          >
            {id === 'brand' && <option value="">— اختر الماركة —</option>}
            {options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>
      );
    }

    const modelList = isCar && id === 'model' ? (MODELS[fields.brand] || '').split('،').filter(Boolean) : [];

    return (
      <div key={id}>
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
          {label} {isReq && <span className="text-red-500">*</span>}
        </label>
        <input
          type={type}
          min={type === 'number' ? 0 : undefined}
          list={id === 'model' ? 'car_models_dl' : undefined}
          placeholder={id === 'model' ? 'اكتب أو اختر الموديل' : undefined}
          value={fields[id] || ''}
          onChange={(e) => handleFieldChange(id, e.target.value)}
          className={`w-full px-3 py-2 text-sm border rounded-lg ${reqStyle}`}
        />
        {id === 'model' && (
          <datalist id="car_models_dl">
            {modelList.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Stepper */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {[
            [1, '1. تفاصيل الوثيقة والبند'],
            [2, '2. الشروط'],
            [3, '3. الأقساط والعمولة'],
            [4, '4. الإصدار'],
          ].map(([n, lbl]) => (
            <div
              key={n}
              className={`px-3 py-1.5 rounded-lg font-medium ${
                step === n
                  ? 'bg-[#0f4c81] text-white'
                  : step > (n as number)
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {lbl}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => navigate(curCategory === 'car' ? 'scar' : 'sgen')}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>رجوع لقائمة الوثائق</span>
        </button>
      </div>

      {/* Step 1: Form */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-bold text-sm text-[#0f4c81] dark:text-sky-400">
              تفاصيل الوثيقة — {renewState ? 'تجديد — ' : ''}
              {isCar ? 'بيانات وثيقة تأمين السيارة' : 'بيانات وثيقة التأمينات العامة'}
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {LAY_HD.map(renderFieldInput)}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  تاريخ النهاية
                </label>
                <input
                  readOnly
                  value={endDatePreview}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-sky-50/70 dark:bg-slate-800/70 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  العملة
                </label>
                <input
                  readOnly
                  value="جنيه مصري"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-sky-50/70 dark:bg-slate-800/70"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  العملية
                </label>
                <input
                  readOnly
                  value={opLabel}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-sky-50/70 dark:bg-slate-800/70"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  المنتج
                </label>
                <input
                  readOnly
                  value={productLabel}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-sky-50/70 dark:bg-slate-800/70"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  حالة الوثيقة
                </label>
                <input
                  readOnly
                  value="قيد الإصدار"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-sky-50/70 dark:bg-slate-800/70"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  رقم الوثيقة
                </label>
                <input
                  readOnly
                  value={policyNoPreview}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-sky-50/70 dark:bg-slate-800/70 font-mono"
                />
              </div>
            </div>
          </div>

          <div className="bg-amber-50/50 dark:bg-slate-900 border border-amber-200 dark:border-slate-800 rounded-xl p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {LAY_BODY[curCategory].map(renderFieldInput)}
            </div>
          </div>

          {formInfo && (
            <div className="text-sm text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-lg px-4 py-2.5">
              {formInfo}
            </div>
          )}
          {formErr && (
            <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-lg px-4 py-2.5">
              {formErr}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={goToTerms}
              className="flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
            >
              <span>التالي: الشروط</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={initDefaults}
              className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>مسح البيانات</span>
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Terms */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="bg-sky-50 dark:bg-slate-900 border border-sky-200 dark:border-slate-800 rounded-xl px-4 py-3 text-sm font-semibold text-[#0f4c81] dark:text-sky-400">
            شروط الوثيقة — {fields.name} — {isCar ? `${fields.use} — ${fields.plate}` : fields.kind}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                الشروط العامة{' '}
                <span className="text-xs font-normal text-slate-500 tabular-nums">
                  — المحدد {termRows.filter((r) => r.checked).length} من {termRows.length}
                </span>
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setTermRows((p) => p.map((r) => ({ ...r, checked: true })))}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  تحديد الكل
                </button>
                <button
                  type="button"
                  onClick={() => setTermRows((p) => p.map((r) => ({ ...r, checked: false })))}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  إلغاء التحديد
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const defList = defTerms(curCategory, fields, sysConds, delBuiltInConds);
                    const spList = specialTerms(curCategory, fields, sysConds, delBuiltInConds).filter(
                      (x) => !defList.includes(x),
                    );
                    setTermRows([
                      ...defList.map((t, i) => ({ id: 'd_' + i, text: t, checked: true })),
                      ...spList.map((t, i) => ({ id: 's_' + i, text: t, checked: false })),
                    ]);
                  }}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  الشروط الافتراضية
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      setTermRows((p) => [...p, { id: 'c_' + Date.now(), text: '', checked: true }])
                    }
                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة شرط</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {termRows.map((row) => (
                <div key={row.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={row.checked}
                    onChange={(e) =>
                      setTermRows((p) =>
                        p.map((x) => (x.id === row.id ? { ...x, checked: e.target.checked } : x)),
                      )
                    }
                    className="w-4 h-4 shrink-0 cursor-pointer"
                  />
                  <input
                    value={row.text}
                    readOnly={!isAdmin}
                    onChange={(e) =>
                      setTermRows((p) =>
                        p.map((x) => (x.id === row.id ? { ...x, text: e.target.value } : x)),
                      )
                    }
                    className={`flex-1 px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 ${
                      !row.checked ? 'opacity-50 line-through' : ''
                    }`}
                  />
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setTermRows((p) => p.filter((x) => x.id !== row.id))}
                      className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                      title="حذف الشرط"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="font-bold text-slate-900 dark:text-slate-100">الشروط الخاصة والاستثناءات</h3>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                التحمل (Deductible) — اختياري
              </label>
              <input
                value={deductible}
                readOnly={!isAdmin}
                onChange={(e) => setDeductible(e.target.value)}
                placeholder="مثال: 5% من قيمة الخسارة بحد أدنى 1000 ج.م"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                شروط خاصة بهذه الوثيقة
              </label>
              <textarea
                rows={3}
                value={specialNote}
                readOnly={!isAdmin}
                onChange={(e) => setSpecialNote(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                الاستثناءات
              </label>
              <textarea
                rows={3}
                value={exclusions}
                readOnly={!isAdmin}
                onChange={(e) => setExclusions(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={goToPremium}
              className="flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
            >
              <span>التالي: احتساب القسط</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>تعديل بيانات الوثيقة</span>
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Premium */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="bg-sky-50 dark:bg-slate-900 border border-sky-200 dark:border-slate-800 rounded-xl px-4 py-3 text-sm font-semibold text-[#0f4c81] dark:text-sky-400 flex flex-wrap justify-between gap-2">
            <span>
              احتساب قسط الوثيقة — {fields.name} — {isCar ? `${fields.use} — ${fields.plate}` : fields.kind}
            </span>
            <span className="font-mono">
              من {fields.start} إلى {endDatePreview}
            </span>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-700 text-white">
                  <tr>
                    <th className="px-3 py-2 text-right">الوصف</th>
                    <th className="px-3 py-2 text-right">مبلغ التأمين</th>
                    <th className="px-3 py-2 text-right">القسط المستحق</th>
                    <th className="px-3 py-2 text-center">اختيار</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-3 py-2.5">
                      {isCar ? `${fields.brand} ${fields.model} — ${fields.chassis}` : fields.item}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums font-medium">{fmt(fields.sum)}</td>
                    <td className="px-3 py-2.5 tabular-nums font-bold text-[#0f4c81] dark:text-sky-400">
                      {fmt(premResult.due)}
                    </td>
                    <td className="px-3 py-2.5 text-center text-emerald-600">
                      <Check className="w-4 h-4 inline" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Coverages matrix */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">
              التغطيات
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-700 text-white">
                  <tr>
                    <th className="px-2 py-2 text-center">تفعيل</th>
                    <th className="px-2 py-2 text-right">التغطية</th>
                    <th className="px-2 py-2 text-right">مبلغ التأمين</th>
                    <th className="px-2 py-2 text-right">النسبة %</th>
                    <th className="px-2 py-2 text-center">يدوي</th>
                    <th className="px-2 py-2 text-right">القسط السنوي</th>
                    <th className="px-2 py-2 text-right">خصم %</th>
                    <th className="px-2 py-2 text-right">تحميل %</th>
                    <th className="px-2 py-2 text-right">ضريبة %</th>
                    <th className="px-2 py-2 text-right">عمولة %</th>
                    <th className="px-2 py-2 text-center">يدوي</th>
                    <th className="px-2 py-2 text-right">العمولة</th>
                    <th className="px-2 py-2 text-right">القسط المستحق للمدة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {premResult.rows.map((r, i) => (
                    <tr key={r.n} className={!r.on ? 'opacity-50' : ''}>
                      <td className="px-2 py-1.5 text-center">
                        <input
                          type="checkbox"
                          checked={r.on}
                          onChange={(e) => updateCovRow(i, { on: e.target.checked })}
                          className="cursor-pointer"
                        />
                      </td>
                      <td className="px-2 py-1.5 font-medium whitespace-nowrap">{r.n}</td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={!r.on}
                          value={r.sum}
                          onChange={(e) => updateCovRow(i, { sum: +e.target.value || 0 })}
                          className="w-24 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={!r.on || r.man}
                          value={r.rate}
                          onChange={(e) => updateCovRow(i, { rate: +e.target.value || 0 })}
                          className="w-20 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono disabled:opacity-45"
                        />
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <input
                          type="checkbox"
                          disabled={!r.on}
                          checked={r.man}
                          onChange={(e) => updateCovRow(i, { man: e.target.checked })}
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={!r.on || !r.man}
                          value={r.man ? r.ann : r.on ? (r.annual || 0).toFixed(2) : ''}
                          onChange={(e) => updateCovRow(i, { ann: +e.target.value || 0 })}
                          className="w-24 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono disabled:opacity-55"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={!r.on}
                          value={r.d}
                          onChange={(e) => updateCovRow(i, { d: +e.target.value || 0 })}
                          className="w-16 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={!r.on}
                          value={r.l}
                          onChange={(e) => updateCovRow(i, { l: +e.target.value || 0 })}
                          className="w-16 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={!r.on}
                          value={r.t}
                          onChange={(e) => updateCovRow(i, { t: +e.target.value || 0 })}
                          className="w-16 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={!r.on}
                          value={r.cp}
                          onChange={(e) => updateCovRow(i, { cp: +e.target.value || 0 })}
                          className="w-16 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono"
                        />
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <input
                          type="checkbox"
                          disabled={!r.on}
                          checked={!!r.cman}
                          onChange={(e) => updateCovRow(i, { cman: e.target.checked })}
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={!r.on || !r.cman}
                          value={r.cman ? r.cm || 0 : r.on ? (r.comm || 0).toFixed(2) : ''}
                          onChange={(e) => updateCovRow(i, { cm: +e.target.value || 0 })}
                          className="w-24 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono disabled:opacity-55"
                        />
                      </td>
                      <td className="px-2 py-1.5 font-mono font-semibold text-left">
                        {n2(r.due || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary Matrix */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden p-4 space-y-4">
            <div className="font-bold text-sm flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#0f4c81]" />
              <span>مجموع الأقساط والرسوم</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-center border-collapse">
                <thead className="bg-slate-700 text-white">
                  <tr>
                    <th className="p-2">القسط المستحق</th>
                    <th className="p-2">مصاريف إدارية</th>
                    <th className="p-2">مبلغ الزيادة</th>
                    <th className="p-2">مبلغ التخفيض</th>
                    <th className="p-2">العمولة</th>
                    <th className="p-2">صافي القسط</th>
                    <th className="p-2">القسط السنوي</th>
                    <th className="p-2">ضريبة / رسوم</th>
                    <th className="p-2">إضافة</th>
                    <th className="p-2">القسم</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  <tr className="bg-sky-100 dark:bg-sky-950/60 text-slate-900 dark:text-sky-100">
                    <td className="p-2 border border-slate-300 dark:border-slate-700">{n2(premResult.due)}</td>
                    <td className="p-2 border border-slate-300 dark:border-slate-700">{n2(0)}</td>
                    <td className="p-2 border border-slate-300 dark:border-slate-700">{n2(premResult.L)}</td>
                    <td className="p-2 border border-slate-300 dark:border-slate-700">{n2(premResult.D)}</td>
                    <td className="p-2 border border-slate-300 dark:border-slate-700">{n2(0)}</td>
                    <td className="p-2 border border-slate-300 dark:border-slate-700">{n2(premResult.net)}</td>
                    <td className="p-2 border border-slate-300 dark:border-slate-700">{n2(premResult.annual)}</td>
                    <td className="p-2 border border-slate-300 dark:border-slate-700">{n2(premResult.tax)}</td>
                    <td className="p-2 border border-slate-300 dark:border-slate-700">المجموع الفرعي</td>
                    <td className="p-2 border border-slate-300 dark:border-slate-700">
                      {isCar ? 'سيارات' : fields.kind}
                    </td>
                  </tr>
                  <tr className="bg-amber-50 dark:bg-slate-800/60">
                    <td colSpan={4} className="p-1.5 border border-slate-200 dark:border-slate-700" />
                    <td className="p-1.5 border border-slate-200 dark:border-slate-700">{n2(premResult.commB)}</td>
                    <td colSpan={4} className="p-1.5 border border-slate-200 dark:border-slate-700" />
                    <td className="p-1.5 border border-slate-200 dark:border-slate-700">عمولة أساسية</td>
                  </tr>
                  <tr className="bg-amber-50 dark:bg-slate-800/60">
                    <td colSpan={4} className="p-1.5 border border-slate-200 dark:border-slate-700" />
                    <td className="p-1.5 border border-slate-200 dark:border-slate-700">{n2(premResult.commC)}</td>
                    <td colSpan={4} className="p-1.5 border border-slate-200 dark:border-slate-700" />
                    <td className="p-1.5 border border-slate-200 dark:border-slate-700">عمولة تكميلية</td>
                  </tr>
                  <tr className="bg-sky-100 dark:bg-sky-950/60">
                    <td colSpan={4} className="p-1.5 border border-slate-200 dark:border-slate-700" />
                    <td className="p-1.5 border border-slate-200 dark:border-slate-700 font-bold">{n2(premResult.comm)}</td>
                    <td colSpan={3} className="p-1.5 border border-slate-200 dark:border-slate-700" />
                    <td className="p-1.5 border border-slate-200 dark:border-slate-700">المجموع الفرعي</td>
                    <td className="p-1.5 border border-slate-200 dark:border-slate-700" />
                  </tr>
                  {premResult.fees.map(([name, val]) => (
                    <tr key={name} className="bg-amber-50 dark:bg-slate-800/60">
                      <td colSpan={7} className="p-1.5 border border-slate-200 dark:border-slate-700" />
                      <td className="p-1.5 border border-slate-200 dark:border-slate-700">{n2(val)}</td>
                      <td className="p-1.5 border border-slate-200 dark:border-slate-700" />
                      <td className="p-1.5 border border-slate-200 dark:border-slate-700">{name}</td>
                    </tr>
                  ))}
                  <tr className="bg-amber-50 dark:bg-slate-800/60">
                    <td className="p-1.5 border border-slate-200 dark:border-slate-700" />
                    <td className="p-1.5 border border-slate-200 dark:border-slate-700">{n2(premResult.admin)}</td>
                    <td colSpan={7} className="p-1.5 border border-slate-200 dark:border-slate-700" />
                    <td className="p-1.5 border border-slate-200 dark:border-slate-700">مصاريف الإصدار</td>
                  </tr>
                  <tr className="bg-emerald-700 text-white font-bold">
                    <td className="p-2 border border-emerald-800">{n2(premResult.total)}</td>
                    <td className="p-2 border border-emerald-800">{n2(premResult.admin)}</td>
                    <td className="p-2 border border-emerald-800">{n2(premResult.L)}</td>
                    <td className="p-2 border border-emerald-800">{n2(premResult.D)}</td>
                    <td className="p-2 border border-emerald-800">{n2(premResult.comm)}</td>
                    <td className="p-2 border border-emerald-800">{n2(premResult.net)}</td>
                    <td className="p-2 border border-emerald-800">{n2(premResult.annual)}</td>
                    <td className="p-2 border border-emerald-800">{n2(premResult.feesSub)}</td>
                    <td className="p-2 border border-emerald-800" />
                    <td className="p-2 border border-emerald-800">المجموع النهائي</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={manualPremChecked}
                  onChange={(e) => setManualPremChecked(e.target.checked)}
                />
                <span>القسط اليدوي (تحديد القسط المستحق يدويًا)</span>
              </label>
              <input
                type="number"
                min={0}
                disabled={!manualPremChecked}
                value={manualPremVal}
                onChange={(e) => setManualPremVal(e.target.value)}
                className="w-44 px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-mono disabled:opacity-45"
              />
            </div>

            {premErr && <div className="text-sm text-red-600 dark:text-red-400">{premErr}</div>}

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={handleIssue}
                className="flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>حفظ وإصدار الوثيقة</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>رجوع للشروط</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
