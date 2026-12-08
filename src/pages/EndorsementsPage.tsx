import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { ET, GCOV, PCT_FEES } from '../lib/constants';
import { addMonths, fmt, today } from '../lib/storage';
import type { EndorsementRecord, EndorsementType, PolicyRecord } from '../lib/types';
import { BasicPolicyModal } from '../components/BasicPolicyModal';
import { EndorsementDocumentView } from '../components/EndorsementDocumentView';

const FLD: Record<'all' | 'car' | 'gen', [string, string][]> = {
  all: [
    ['name', 'اسم المؤمَّن له'],
    ['addr', 'العنوان'],
  ],
  car: [
    ['plate', 'رقم اللوحة'],
    ['chassis', 'رقم الشاسيه'],
    ['motor', 'رقم الموتور'],
    ['color', 'اللون'],
    ['model', 'الموديل'],
    ['year', 'سنة الصنع'],
    ['bene', 'المستفيد'],
  ],
  gen: [
    ['item', 'وصف الشيء المؤمَّن عليه'],
    ['place', 'موقع الخطر'],
    ['bene', 'المستفيد'],
  ],
};

export const EndorsementsPage: React.FC = () => {
  const {
    route,
    navigate,
    curCategory,
    myDocs,
    docs,
    saveDocs,
    ends,
    saveEnds,
    claims,
    isAdmin,
    me,
    audit,
    openRenModal,
    preselectedEndPolicy,
    setPreselectedEndPolicy,
  } = useApp();

  const initialTab = route.replace('end_', '');
  const et: EndorsementType | null = ET[initialTab] ? (initialTab as EndorsementType) : null;

  const activePolicies = useMemo(() => myDocs().filter((d) => !d.closed), [myDocs]);

  const [pno, setPno] = useState('');
  const [eff, setEff] = useState(today());
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  // chg
  const [chgField, setChgField] = useState('');
  const [chgOldCustom, setChgOldCustom] = useState('');
  const [chgNew, setChgNew] = useState('');
  const [chgChassis, setChgChassis] = useState('');
  const [chgMotor, setChgMotor] = useState('');
  const [chgUpd, setChgUpd] = useState(true);

  // add
  const [addType, setAddType] = useState('زيادة مبلغ التأمين');
  const [addCov, setAddCov] = useState('');
  const [addVal, setAddVal] = useState('');
  const [addRate, setAddRate] = useState('');
  const [addPrem, setAddPrem] = useState('');
  const [addMan, setAddMan] = useState(false);

  // cls / clsf
  const [clsReason, setClsReason] = useState('طلب العميل');
  const [clsDedPct, setClsDedPct] = useState('0');

  // ext
  const [extMonths, setExtMonths] = useState('');
  const [extPrem, setExtPrem] = useState('');
  const [extMan, setExtMan] = useState(false);

  // red
  const [redMonths, setRedMonths] = useState('');
  const [redDedPct, setRedDedPct] = useState('0');

  // ren
  const [renMonths, setRenMonths] = useState('');
  const [renAdjPct, setRenAdjPct] = useState('0');

  // int
  const [intTo, setIntTo] = useState('');
  const [intSumCed, setIntSumCed] = useState('');
  const [intPremCed, setIntPremCed] = useState('');
  const [intCommPct, setIntCommPct] = useState('0');

  const [basicModalOpen, setBasicModalOpen] = useState(false);
  const [previewEnd, setPreviewEnd] = useState<EndorsementRecord | null>(null);
  const [confirmDelEnd, setConfirmDelEnd] = useState<string | null>(null);

  const selectedDoc = activePolicies.find((d) => d.no === pno.trim());

  const resetFields = (keepPolicy = false) => {
    if (!keepPolicy) setPno('');
    setEff(today());
    setNotes('');
    setErr('');
    setOk('');
    setChgField('');
    setChgOldCustom('');
    setChgNew('');
    setChgChassis('');
    setChgMotor('');
    setChgUpd(true);
    setAddType('زيادة مبلغ التأمين');
    setAddCov('');
    setAddVal('');
    setAddRate('');
    setAddPrem('');
    setAddMan(false);
    setClsReason('طلب العميل');
    setClsDedPct('0');
    setExtMonths('');
    setExtPrem('');
    setExtMan(false);
    setRedMonths('');
    setRedDedPct('0');
    setRenMonths('');
    setRenAdjPct('0');
    setIntTo('');
    setIntSumCed('');
    setIntPremCed('');
    setIntCommPct('0');
  };

  useEffect(() => {
    resetFields(Boolean(preselectedEndPolicy));
    setPreviewEnd(null);
    if (preselectedEndPolicy) {
      setPno(preselectedEndPolicy);
      const d = activePolicies.find((x) => x.no === preselectedEndPolicy);
      if (d) onSelectPolicy(d);
      setPreselectedEndPolicy('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);

  const onSelectPolicy = (d: PolicyRecord | undefined) => {
    if (!d) {
      setChgField('');
      return;
    }
    const fieldsList = [...FLD.all, ...FLD[d.cur]];
    setChgField(fieldsList[0][0]);
    const r = (d.pm?.rows || []).find((x) => x.on && x.rate);
    setAddRate(r ? String(r.rate) : '');
    if (et === 'ext' || et === 'ren') setEff(d.end);
    if (et === 'ren') setRenMonths(String(d.f.months || 12));
    if (et === 'chg' || et === 'add') setBasicModalOpen(true);
  };

  const handlePolicyInput = (val: string) => {
    setPno(val);
    const d = activePolicies.find((x) => x.no === val.trim());
    onSelectPolicy(d);
  };

  const basePaid = selectedDoc ? +((selectedDoc.pm ? selectedDoc.pm.due : selectedDoc.c.prem) || 0) : 0;

  const chgOptions = useMemo(() => {
    if (!selectedDoc) return [];
    return [...FLD.all, ...FLD[selectedDoc.cur], ['_', 'أخرى (وصف حر)']];
  }, [selectedDoc]);

  const chgOldValue = useMemo(() => {
    if (!selectedDoc || !chgField || chgField === '_') return '';
    return selectedDoc.f[chgField] || '—';
  }, [selectedDoc, chgField]);

  type EndCalcResult =
    | { kind: 'add'; addP: number; fees: number; rem: number; total: number }
    | { kind: 'cls'; rf: number; rem: number }
    | { kind: 'clsf'; rf: number }
    | { kind: 'ext'; newEnd: string; extP: number; fees: number; total: number }
    | { kind: 'red'; newEnd: string; rf: number }
    | { kind: 'ren'; newEnd: string; renP: number; fees: number; total: number }
    | { kind: 'int'; sumCed: number; ced: number; cmv: number; netCed: number }
    | null;

  // Financial calculations
  const calc = useMemo<EndCalcResult>(() => {
    if (!selectedDoc || !et) return null;
    const S = new Date(selectedDoc.f.start).getTime();
    const E = new Date(selectedDoc.end).getTime();
    const X = new Date(eff).getTime();
    const tot = Math.max(1, (E - S) / 864e5);
    const rem = eff ? Math.min(1, Math.max(0, (E - X) / 864e5 / tot)) : 0;

    if (et === 'add') {
      const autoP = ((+addVal || 0) * (+addRate || 0) / 100) * rem;
      const p = addMan ? +addPrem || 0 : autoP;
      const f = (p * PCT_FEES) / 100;
      return { kind: 'add', addP: p, fees: f, rem, total: p + f };
    }
    if (et === 'cls') {
      const dd = Math.min(100, Math.max(0, +clsDedPct || 0));
      const rf = basePaid * rem * (1 - dd / 100);
      return { kind: 'cls', rf, rem };
    }
    if (et === 'clsf') {
      return { kind: 'clsf', rf: basePaid };
    }
    if (et === 'ext') {
      const m0 = +selectedDoc.f.months || 12;
      const xm = +extMonths || 0;
      const newEnd = xm > 0 ? addMonths(selectedDoc.end, xm) : '';
      const autoP = (basePaid * xm) / m0;
      const p = extMan ? +extPrem || 0 : autoP;
      const f = (p * PCT_FEES) / 100;
      return { kind: 'ext', newEnd, extP: p, fees: f, total: p + f };
    }
    if (et === 'red') {
      const N = +redMonths || 0;
      const newEnd = N > 0 ? addMonths(selectedDoc.end, -N) : '';
      let rf = 0;
      if (newEnd) {
        const removed = Math.max(0, (E - new Date(newEnd).getTime()) / 864e5);
        const dd = Math.min(100, Math.max(0, +redDedPct || 0));
        rf = basePaid * Math.min(1, removed / tot) * (1 - dd / 100);
      }
      return { kind: 'red', newEnd, rf };
    }
    if (et === 'ren') {
      const m0 = +selectedDoc.f.months || 12;
      const nm = +renMonths || 0;
      const adj = +renAdjPct || 0;
      const newEnd = nm > 0 ? addMonths(selectedDoc.end, nm) : '';
      const p = Math.max(0, (basePaid * nm) / m0 * (1 + adj / 100));
      const f = (p * PCT_FEES) / 100;
      return { kind: 'ren', newEnd, renP: p, fees: f, total: p + f };
    }
    if (et === 'int') {
      const sumCed = Math.max(0, +intSumCed || 0);
      const ced = Math.max(0, +intPremCed || 0);
      const cm = Math.min(100, Math.max(0, +intCommPct || 0));
      const cmv = (ced * cm) / 100;
      return { kind: 'int', sumCed, ced, cmv, netCed: ced - cmv };
    }
    return null;
  }, [
    selectedDoc,
    et,
    eff,
    addVal,
    addRate,
    addMan,
    addPrem,
    clsDedPct,
    basePaid,
    extMonths,
    extMan,
    extPrem,
    redMonths,
    redDedPct,
    renMonths,
    renAdjPct,
    intSumCed,
    intPremCed,
    intCommPct,
  ]);

  const handleSave = () => {
    setErr('');
    setOk('');
    if (!et) return;
    if (!selectedDoc) {
      setErr('اختر رقم وثيقة صحيح (غير ملغاة) من القائمة');
      return;
    }
    const effectiveDate = et === 'red' && calc && 'newEnd' in calc && calc.newEnd ? calc.newEnd : eff;
    if (et !== 'red' && (!effectiveDate || effectiveDate < selectedDoc.f.start || effectiveDate > selectedDoc.end)) {
      setErr(`تاريخ سريان الملحق خارج مدة الوثيقة (${selectedDoc.f.start} إلى ${selectedDoc.end})`);
      return;
    }

    const rec: EndorsementRecord = {
      no: '',
      type: et,
      pno: selectedDoc.no,
      cur: selectedDoc.cur,
      client: selectedDoc.f.name,
      eff: effectiveDate,
      notes: notes.trim(),
      by: me?.n || '',
      byU: me?.u || '',
      date: today(),
      data: {},
      amt: 0,
      fees: 0,
    };

    const nextDoc: PolicyRecord = { ...selectedDoc, f: { ...selectedDoc.f } };

    if (et === 'chg') {
      const k = chgField;
      const nv = chgNew.trim();
      const nCh = chgChassis.trim();
      const nMt = chgMotor.trim();
      if (!nv && !nCh && !nMt) {
        setErr('أدخل القيمة الجديدة أو رقم الشاسيه / الماتور الجديد');
        return;
      }
      if (nv && k !== '_' && nv === String(selectedDoc.f[k] || '') && !nCh && !nMt) {
        setErr('القيمة الجديدة مطابقة للقيمة الحالية');
        return;
      }
      const extra: string[] = [];
      if (nCh) {
        if (nCh === String(selectedDoc.f.chassis || '')) {
          setErr('رقم الشاسيه الجديد مطابق للحالي');
          return;
        }
        extra.push(`الشاسيه: ${selectedDoc.f.chassis || '—'} ← ${nCh}`);
        if (chgUpd) nextDoc.f.chassis = nCh;
      }
      if (nMt) {
        if (nMt === String(selectedDoc.f.motor || '')) {
          setErr('رقم الماتور الجديد مطابق للحالي');
          return;
        }
        extra.push(`الماتور: ${selectedDoc.f.motor || '—'} ← ${nMt}`);
        if (chgUpd) nextDoc.f.motor = nMt;
      }
      const fieldLabel = chgOptions.find((x) => x[0] === k)?.[1] || 'بيان آخر';
      const mainLab = nv ? (k === '_' ? 'بيان آخر' : fieldLabel) : 'تعديل بيانات المركبة';
      rec.data = {
        k: nv ? k : '_',
        lab: extra.length ? (nv ? `${mainLab} + ${extra.join(' | ')}` : extra.join(' | ')) : mainLab,
        old: nv ? (k === '_' ? chgOldCustom || '—' : chgOldValue || '—') : '—',
        nw: nv ? (extra.length ? `${nv} (${extra.join(' | ')})` : nv) : extra.join(' | '),
        upd: chgUpd,
      };
      if (chgUpd && rec.data.k && rec.data.k !== '_') {
        nextDoc.f[rec.data.k] = nv;
      }
    }

    if (et === 'add' && calc && 'addP' in calc) {
      const av = +addVal;
      const p = calc.addP;
      const isCov = addType === 'إضافة تغطية';
      if (!(av > 0)) {
        setErr('أدخل المبلغ المضاف');
        return;
      }
      if (isCov && !addCov.trim()) {
        setErr('أدخل اسم التغطية المضافة');
        return;
      }
      if (!(p > 0)) {
        setErr('القسط الإضافي يجب أن يكون أكبر من صفر (أدخل النسبة أو القسط اليدوي)');
        return;
      }
      rec.data = { at: addType, ac: isCov ? addCov.trim() : '', av, rate: +addRate || 0 };
      rec.amt = p;
      rec.fees = calc.fees;
    }

    if (et === 'cls' && calc && 'rf' in calc) {
      rec.data = { reason: clsReason, base: basePaid, dd: +clsDedPct || 0 };
      rec.amt = -calc.rf;
    }

    if (et === 'clsf' && calc && 'rf' in calc) {
      rec.data = { reason: clsReason, base: basePaid, dd: 0, fullRefund: true };
      rec.amt = -calc.rf;
    }

    if (et === 'ext' && calc && 'extP' in calc) {
      const xm = +extMonths;
      if (!(xm >= 1) || xm !== Math.floor(xm)) {
        setErr('أدخل مدة التمديد بالأشهر (رقم صحيح 1 أو أكثر)');
        return;
      }
      if (!(calc.extP > 0)) {
        setErr('قسط التمديد يجب أن يكون أكبر من صفر');
        return;
      }
      rec.data = { xm, oldEnd: selectedDoc.end, newEnd: calc.newEnd };
      rec.amt = calc.extP;
      rec.fees = calc.fees;
      nextDoc.f.months = String((+selectedDoc.f.months || 0) + xm);
      nextDoc.end = calc.newEnd;
    }

    if (et === 'red' && calc && calc.kind === 'red') {
      const N = +redMonths;
      const ne = calc.newEnd;
      if (!(N >= 1) || N !== Math.floor(N)) {
        setErr('أدخل مدة التقليل بالأشهر (رقم صحيح 1 أو أكثر)');
        return;
      }
      if (!ne || ne <= selectedDoc.f.start) {
        setErr('لا يمكن أن تصبح نهاية الوثيقة قبل بدايتها أو مساوية لها');
        return;
      }
      if (ne < today()) {
        setErr('لا يمكن تقليل الفترة إلى تاريخ سابق لليوم');
        return;
      }
      const late = claims.filter((c) => c.pno === selectedDoc.no && c.ad > ne).length;
      if (late) {
        setErr(`توجد ${late} مطالبة بتاريخ حادث بعد النهاية الجديدة`);
        return;
      }
      rec.data = { rm: N, oldEnd: selectedDoc.end, newEnd: ne, base: basePaid, dd: +redDedPct || 0 };
      rec.amt = -calc.rf;
      nextDoc.f.months = String(Math.max(1, (+selectedDoc.f.months || 0) - N));
      nextDoc.end = ne;
    }

    if (et === 'ren' && calc && 'renP' in calc) {
      const nm = +renMonths;
      const diff = (new Date(selectedDoc.end).getTime() - new Date(today()).getTime()) / 864e5;
      if (!(nm >= 1) || nm !== Math.floor(nm)) {
        setErr('أدخل مدة التجديد بالأشهر (رقم صحيح 1 أو أكثر)');
        return;
      }
      if (diff > 60 || diff < -30) {
        setErr('التجديد متاح من 60 يومًا قبل نهاية الوثيقة حتى 30 يومًا بعدها');
        return;
      }
      if (!(calc.renP > 0)) {
        setErr('قسط التجديد يجب أن يكون أكبر من صفر');
        return;
      }
      rec.data = {
        nm,
        oldEnd: selectedDoc.end,
        newEnd: calc.newEnd,
        adj: +renAdjPct || 0,
        base: basePaid,
      };
      rec.amt = calc.renP;
      rec.fees = calc.fees;
      nextDoc.f.months = String((+selectedDoc.f.months || 0) + nm);
      nextDoc.end = calc.newEnd;
      nextDoc.renewals = (selectedDoc.renewals || 0) + 1;
    }

    if (et === 'int' && calc && 'ced' in calc) {
      const u = intTo.trim();
      const cm = +intCommPct || 0;
      if (!u) {
        setErr('أدخل الجهة المسند إليها داخليًا');
        return;
      }
      if (calc.sumCed < 0 || calc.ced < 0) {
        setErr('أدخل قيمًا صحيحة لمبلغ التأمين والقسط المسند');
        return;
      }
      if (cm < 0 || cm > 100) {
        setErr('عمولة الإسناد من 0 إلى 100');
        return;
      }
      rec.data = {
        to: u,
        cm,
        sum: calc.sumCed,
        ced: calc.ced,
        net: calc.netCed,
      };
    }

    const y = new Date().getFullYear();
    const mx = Math.max(
      0,
      ...ends.filter((x) => x.no.startsWith('END-' + y)).map((x) => +x.no.split('-')[2] || 0),
    );
    rec.no = `END-${y}-${String(mx + 1).padStart(5, '0')}`;

    if (et === 'cls' || et === 'clsf') {
      nextDoc.closed = {
        date: effectiveDate,
        reason: rec.data.reason,
        refund: -rec.amt,
        end: rec.no,
        type: et,
      };
      audit(et === 'clsf' ? 'doc-cancel-refund' : 'doc-cancel', selectedDoc.no);
    }

    saveEnds([rec, ...ends]);
    if (
      ['ext', 'red', 'ren', 'cls', 'clsf'].includes(et) ||
      (et === 'chg' && rec.data.upd)
    ) {
      saveDocs(docs.map((d) => (d.no === selectedDoc.no ? nextDoc : d)));
    }

    resetFields(false);
    setPreviewEnd(rec);
    setOk(`تم إصدار الملحق ${rec.no}`);
  };

  const handleDeleteEndorsement = (eno: string) => {
    if (!isAdmin) return;
    if (confirmDelEnd !== eno) {
      setConfirmDelEnd(eno);
      return;
    }
    const rec = ends.find((x) => x.no === eno);
    if (rec) {
      const d = docs.find((x) => x.no === rec.pno);
      if (d) {
        const reverted: PolicyRecord = { ...d, f: { ...d.f } };
        if ((rec.type === 'cls' || rec.type === 'clsf') && reverted.closed?.end === eno) {
          delete reverted.closed;
        }
        if (rec.type === 'ext' && rec.data?.oldEnd) {
          reverted.end = rec.data.oldEnd;
          reverted.f.months = String(Math.max(1, (+reverted.f.months || 0) - (+rec.data.xm || 0)));
        }
        if (rec.type === 'red' && rec.data?.oldEnd) {
          reverted.end = rec.data.oldEnd;
          reverted.f.months = String((+reverted.f.months || 0) + (+rec.data.rm || 0));
        }
        if (rec.type === 'ren' && rec.data?.snap) {
          Object.assign(reverted, JSON.parse(JSON.stringify(rec.data.snap)));
          if (!reverted.cs) delete reverted.cs;
          delete reverted.renewedOn;
          delete reverted.renewedBy;
        } else if (rec.type === 'ren' && rec.data?.oldEnd) {
          reverted.end = rec.data.oldEnd;
          reverted.f.months = String(Math.max(1, (+reverted.f.months || 0) - (+rec.data.nm || 0)));
          if ((reverted.renewals || 0) > 0) reverted.renewals!--;
        }
        if (rec.type === 'int' && rec.data?.pc) {
          reverted.icess = Math.max(0, (reverted.icess || 0) - (+rec.data.pc || 0));
        }
        if (rec.type === 'chg' && rec.data?.upd && rec.data.k && rec.data.old && rec.data.old !== '—') {
          reverted.f[rec.data.k] = rec.data.old;
        }
        saveDocs(docs.map((x) => (x.no === d.no ? reverted : x)));
      }
    }
    audit('end-delete', eno);
    saveEnds(ends.filter((x) => x.no !== eno));
    if (previewEnd?.no === eno) setPreviewEnd(null);
    setConfirmDelEnd(null);
  };

  const covSuggestions = selectedDoc
    ? selectedDoc.cur === 'car'
      ? [
          'خدمة مساعدة الطريق',
          'شغب واضطرابات',
          'حوادث شخصية للركاب',
          'الحوادث الشخصية (السائق)',
          'الأخطار الطبيعية',
          'هلاك كلي',
        ]
      : (GCOV[selectedDoc.f.kind] || []).slice(1).map((x) => x[0])
    : [];

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="no-print flex flex-wrap gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2">
        <button
          type="button"
          onClick={() => navigate(('s' + curCategory) as 'sgen' | 'scar')}
          className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          الوثائق
        </button>
        {(Object.keys(ET) as EndorsementType[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => (k === 'ren' ? openRenModal(pno.trim()) : navigate(('end_' + k) as any))}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
              et === k
                ? 'bg-[#0f4c81] text-white font-semibold'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {ET[k]}
          </button>
        ))}
        <button
          type="button"
          onClick={() => navigate('end_list')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
            !et
              ? 'bg-[#0f4c81] text-white font-semibold'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          سجل الملاحق
        </button>
      </div>

      {/* Endorsement creation form */}
      {et && (
        <div className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400">{ET[et]}</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                رقم الوثيقة
              </label>
              <input
                list="e_pl_list"
                value={pno}
                onChange={(e) => handlePolicyInput(e.target.value)}
                placeholder="اكتب أو اختر رقم الوثيقة"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
              />
              <datalist id="e_pl_list">
                {activePolicies.map((d) => (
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
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800/70"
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
                    ? `${selectedDoc.cur === 'car' ? `سيارة — ${selectedDoc.f.use} — ${selectedDoc.f.plate}` : `عام — ${selectedDoc.f.kind}`} | ${selectedDoc.f.start} ← ${selectedDoc.end}`
                    : ''
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800/70"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                تاريخ سريان الملحق
              </label>
              <input
                type="date"
                value={et === 'red' && calc && 'newEnd' in calc && calc.newEnd ? calc.newEnd : eff}
                readOnly={et === 'red'}
                onChange={(e) => setEff(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </div>
          </div>

          {et === 'chg' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  البيان المراد تغييره
                </label>
                <select
                  value={chgField}
                  onChange={(e) => setChgField(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                >
                  {chgOptions.map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  القيمة الحالية
                </label>
                <input
                  readOnly={chgField !== '_'}
                  value={chgField === '_' ? chgOldCustom : chgOldValue}
                  onChange={(e) => setChgOldCustom(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  القيمة الجديدة
                </label>
                <input
                  value={chgNew}
                  onChange={(e) => setChgNew(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={chgUpd}
                    onChange={(e) => setChgUpd(e.target.checked)}
                  />
                  <span>تحديث بيانات الوثيقة تلقائيًا</span>
                </label>
              </div>
              {selectedDoc?.cur === 'car' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      تعديل رقم الشاسيه (اختياري)
                    </label>
                    <input
                      value={chgChassis}
                      onChange={(e) => setChgChassis(e.target.value)}
                      placeholder={`الحالي: ${selectedDoc.f.chassis || '—'}`}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      تعديل رقم الماتور (اختياري)
                    </label>
                    <input
                      value={chgMotor}
                      onChange={(e) => setChgMotor(e.target.value)}
                      placeholder={`الحالي: ${selectedDoc.f.motor || '—'}`}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {et === 'add' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  نوع الإضافة
                </label>
                <select
                  value={addType}
                  onChange={(e) => setAddType(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                >
                  <option>زيادة مبلغ التأمين</option>
                  <option>إضافة تغطية</option>
                </select>
              </div>
              {addType === 'إضافة تغطية' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    التغطية المضافة
                  </label>
                  <input
                    list="e_acl_list"
                    value={addCov}
                    onChange={(e) => setAddCov(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                  />
                  <datalist id="e_acl_list">
                    {covSuggestions.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  مبلغ التأمين (ج.م)
                </label>
                <input
                  readOnly
                  value={selectedDoc?.f.sum || ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  المبلغ المضاف (ج.م)
                </label>
                <input
                  type="number"
                  min={0}
                  value={addVal}
                  onChange={(e) => setAddVal(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  النسبة %
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={addRate}
                  onChange={(e) => setAddRate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  القسط الإضافي (ج.م)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  readOnly={!addMan}
                  value={addMan ? addPrem : calc && 'addP' in calc ? calc.addP.toFixed(2) : ''}
                  onChange={(e) => setAddPrem(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addMan}
                    onChange={(e) => setAddMan(e.target.checked)}
                  />
                  <span>قسط يدوي</span>
                </label>
              </div>
            </div>
          )}

          {(et === 'cls' || et === 'clsf') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  سبب الإلغاء
                </label>
                <select
                  value={clsReason}
                  onChange={(e) => setClsReason(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                >
                  <option>طلب العميل</option>
                  <option>عدم السداد</option>
                  <option>بيع السيارة / زوال الخطر</option>
                  <option>هلاك كلي</option>
                  <option>أخرى</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  القسط المسدد (ج.م)
                </label>
                <input
                  readOnly
                  value={selectedDoc ? basePaid.toFixed(2) : ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
              {et === 'cls' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    نسبة خصم المصاريف %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    value={clsDedPct}
                    onChange={(e) => setClsDedPct(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  القسط المسترد (ج.م)
                </label>
                <input
                  readOnly
                  value={calc && 'rf' in calc ? calc.rf.toFixed(2) : ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
            </div>
          )}

          {et === 'ext' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  القسط المسدد للوثيقة (ج.م)
                </label>
                <input
                  readOnly
                  value={selectedDoc ? basePaid.toFixed(2) : ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  مدة التمديد (بالأشهر)
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={extMonths}
                  onChange={(e) => setExtMonths(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  تاريخ النهاية الجديد
                </label>
                <input
                  readOnly
                  value={calc && 'newEnd' in calc ? calc.newEnd : ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  قسط التمديد (ج.م)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  readOnly={!extMan}
                  value={extMan ? extPrem : calc && 'extP' in calc ? calc.extP.toFixed(2) : ''}
                  onChange={(e) => setExtPrem(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={extMan}
                    onChange={(e) => setExtMan(e.target.checked)}
                  />
                  <span>قسط يدوي</span>
                </label>
              </div>
            </div>
          )}

          {et === 'red' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  القسط المسدد للوثيقة (ج.م)
                </label>
                <input
                  readOnly
                  value={selectedDoc ? basePaid.toFixed(2) : ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  مدة التقليل (بالأشهر)
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={redMonths}
                  onChange={(e) => setRedMonths(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  تاريخ النهاية الجديد
                </label>
                <input
                  readOnly
                  value={calc && 'newEnd' in calc ? calc.newEnd : ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  نسبة خصم المصاريف %
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={redDedPct}
                  onChange={(e) => setRedDedPct(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  القسط المسترد (ج.م)
                </label>
                <input
                  readOnly
                  value={calc && 'rf' in calc ? calc.rf.toFixed(2) : ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
            </div>
          )}

          {et === 'ren' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  القسط السابق (ج.م)
                </label>
                <input
                  readOnly
                  value={selectedDoc ? basePaid.toFixed(2) : ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  مدة التجديد (بالأشهر)
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={renMonths}
                  onChange={(e) => setRenMonths(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  تعديل القسط %
                </label>
                <input
                  type="number"
                  step="any"
                  value={renAdjPct}
                  onChange={(e) => setRenAdjPct(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  تاريخ النهاية الجديد
                </label>
                <input
                  readOnly
                  value={calc && 'newEnd' in calc ? calc.newEnd : ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  قسط التجديد (ج.م)
                </label>
                <input
                  readOnly
                  value={calc && 'renP' in calc ? calc.renP.toFixed(2) : ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
            </div>
          )}

          {et === 'int' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  القسط المسدد (ج.م)
                </label>
                <input
                  readOnly
                  value={selectedDoc ? basePaid.toFixed(2) : ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  مبلغ التأمين (ج.م)
                </label>
                <input
                  readOnly
                  value={selectedDoc?.f.sum || ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  الجهة المسند إليها داخليًا
                </label>
                <input
                  list="e_iul_list"
                  value={intTo}
                  onChange={(e) => setIntTo(e.target.value)}
                  placeholder="مثال: إعادة التأمين الداخلي"
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                />
                <datalist id="e_iul_list">
                  <option value="إعادة التأمين الداخلي" />
                  <option value="فرع القاهرة" />
                  <option value="فرع الإسكندرية" />
                  <option value="قطاع الحريق والهندسي" />
                  <option value="قطاع السيارات" />
                  <option value="حساب الاحتفاظ المشترك" />
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  عمولة الإسناد %
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={intCommPct}
                  onChange={(e) => setIntCommPct(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  مبلغ التأمين المسند (ج.م)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={intSumCed}
                  onChange={(e) => setIntSumCed(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  القسط المسند (ج.م)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={intPremCed}
                  onChange={(e) => setIntPremCed(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  صافي القسط المسند (ج.م)
                </label>
                <input
                  readOnly
                  value={calc && 'netCed' in calc ? calc.netCed.toFixed(2) : ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              ملاحظات (اختياري)
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
            />
          </div>

          {calc && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {et === 'add' && 'addP' in calc && (
                <>
                  <div className="bg-sky-50 dark:bg-slate-800 rounded-lg p-3">
                    <div className="text-xs text-slate-500">القسط الإضافي</div>
                    <div className="font-bold tabular-nums">{fmt(calc.addP)}</div>
                  </div>
                  <div className="bg-sky-50 dark:bg-slate-800 rounded-lg p-3">
                    <div className="text-xs text-slate-500">الرسوم والدمغات</div>
                    <div className="font-bold tabular-nums">{fmt(calc.fees)}</div>
                  </div>
                  <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-lg p-3">
                    <div className="text-xs text-emerald-700 dark:text-emerald-400">الإجمالي المستحق</div>
                    <div className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {fmt(calc.total)}
                    </div>
                  </div>
                  <div className="bg-sky-50 dark:bg-slate-800 rounded-lg p-3">
                    <div className="text-xs text-slate-500">المدة المتبقية</div>
                    <div className="font-bold tabular-nums">{Math.round(calc.rem * 100)}%</div>
                  </div>
                </>
              )}
              {(et === 'cls' || et === 'clsf') && 'rf' in calc && (
                <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-lg p-3">
                  <div className="text-xs text-emerald-700 dark:text-emerald-400">القسط المسترد</div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {fmt(calc.rf)}
                  </div>
                </div>
              )}
              {et === 'ext' && calc.kind === 'ext' && (
                <>
                  <div className="bg-sky-50 dark:bg-slate-800 rounded-lg p-3">
                    <div className="text-xs text-slate-500">قسط التمديد</div>
                    <div className="font-bold tabular-nums">{fmt(calc.extP)}</div>
                  </div>
                  <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-lg p-3">
                    <div className="text-xs text-emerald-700 dark:text-emerald-400">الإجمالي المستحق</div>
                    <div className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {fmt(calc.total)}
                    </div>
                  </div>
                </>
              )}
              {et === 'red' && 'rf' in calc && (
                <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-lg p-3">
                  <div className="text-xs text-emerald-700 dark:text-emerald-400">القسط المسترد</div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {fmt(calc.rf)}
                  </div>
                </div>
              )}
              {et === 'int' && 'netCed' in calc && (
                <>
                  <div className="bg-sky-50 dark:bg-slate-800 rounded-lg p-3">
                    <div className="text-xs text-slate-500">القسط المسند</div>
                    <div className="font-bold tabular-nums">{fmt(calc.ced)}</div>
                  </div>
                  <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-lg p-3">
                    <div className="text-xs text-emerald-700 dark:text-emerald-400">صافي القسط المسند</div>
                    <div className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {fmt(calc.netCed)}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {err && <div className="text-sm text-red-600 dark:text-red-400">{err}</div>}
          {ok && <div className="text-sm text-emerald-600 dark:text-emerald-400">{ok}</div>}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
            >
              حفظ وإصدار الملحق
            </button>
            {(et === 'chg' || et === 'add') && (
              <button
                type="button"
                onClick={() => {
                  if (!selectedDoc) {
                    setErr('اختر رقم وثيقة صحيح أولاً لعرض وتعديل بياناتها الأساسية');
                    return;
                  }
                  setBasicModalOpen(true);
                }}
                className="px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                البيانات الأساسية للوثيقة
              </button>
            )}
            <button
              type="button"
              onClick={() => resetFields(false)}
              className="px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              مسح البيانات
            </button>
          </div>
        </div>
      )}

      {/* Endorsement ledger */}
      <div className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">
          سجل الملاحق ({ends.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2 text-right font-semibold">رقم الملحق</th>
                <th className="px-3 py-2 text-right font-semibold">النوع</th>
                <th className="px-3 py-2 text-right font-semibold">رقم الوثيقة</th>
                <th className="px-3 py-2 text-right font-semibold">العميل</th>
                <th className="px-3 py-2 text-right font-semibold">تاريخ السريان</th>
                <th className="px-3 py-2 text-right font-semibold">الأثر المالي</th>
                <th className="px-3 py-2 text-right font-semibold">المُصدِر</th>
                <th className="px-3 py-2 text-right font-semibold">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {ends.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                    لا توجد ملاحق بعد
                  </td>
                </tr>
              ) : (
                ends.map((x) => (
                  <tr key={x.no} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-mono">{x.no}</td>
                    <td className="px-3 py-2">{ET[x.type]}</td>
                    <td className="px-3 py-2 font-mono">{x.pno}</td>
                    <td className="px-3 py-2">{x.client}</td>
                    <td className="px-3 py-2 font-mono">{x.eff}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {x.amt > 0 ? `+${fmt(x.amt + x.fees)}` : x.amt < 0 ? `−${fmt(-x.amt)}` : '—'}
                    </td>
                    <td className="px-3 py-2">{x.by}</td>
                    <td className="px-3 py-2 whitespace-nowrap space-x-1.5 space-x-reverse">
                      <button
                        type="button"
                        onClick={() => setPreviewEnd(x)}
                        className="px-2.5 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 rounded hover:bg-slate-200 cursor-pointer"
                      >
                        عرض / طباعة
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteEndorsement(x.no)}
                          className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                        >
                          {confirmDelEnd === x.no ? 'تأكيد الحذف؟' : 'حذف'}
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

      {previewEnd && (
        <EndorsementDocumentView
          endorsement={previewEnd}
          policy={docs.find((x) => x.no === previewEnd.pno)}
        />
      )}

      <BasicPolicyModal
        open={basicModalOpen}
        policy={selectedDoc || null}
        allowSum={et === 'add'}
        onClose={() => setBasicModalOpen(false)}
        onSaved={(changes) => {
          if (et === 'chg' && changes.length === 1) {
            setChgField(changes[0].id);
            setChgNew(changes[0].nv);
          }
          if (et === 'add') {
            const sumChg = changes.find((c) => c.id === 'sum');
            if (sumChg && !addVal) {
              const diff = (+sumChg.nv || 0) - (+sumChg.ov || 0);
              if (diff > 0) setAddVal(String(diff));
            }
          }
        }}
      />
    </div>
  );
};
