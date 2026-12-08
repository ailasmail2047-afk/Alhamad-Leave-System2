import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Printer, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  RAK,
  RAN,
  RAO,
  RAT,
  raCalc,
  raItems,
  raLoc,
  raOk,
  raPrem,
} from '../lib/calculations';
import { fmt, n2, today } from '../lib/storage';
import type { ReinsuranceGroup } from '../lib/types';

export const ReinsuranceAccountPage: React.FC = () => {
  const {
    myDocs,
    docs,
    saveDocs,
    ris,
    me,
    audit,
    preselectedRaPolicy,
    setPreselectedRaPolicy,
  } = useApp();

  const visibleDocs = myDocs();
  const [pno, setPno] = useState('');
  const [raIdx, setRaIdx] = useState<number>(-1);
  const [group, setGroup] = useState<ReinsuranceGroup | null>(null);
  const [selRows, setSelRows] = useState<number[]>([]);
  const [retSelected, setRetSelected] = useState(false);
  const [propSummary, setPropSummary] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  // Protection & Treaty Properties Modal
  const [ppIdx, setPpIdx] = useState<number>(-1);
  const [ppRetOpen, setPpRetOpen] = useState(false);
  const [ppPct, setPpPct] = useState('');
  const [ppPrem, setPpPrem] = useState('');
  const [ppLimit, setPpLimit] = useState('');
  const [ppCommPct, setPpCommPct] = useState('');
  const [ppMsg, setPpMsg] = useState('');
  const [tableErr, setTableErr] = useState('');

  // Add Protection Row Modal (works with or without saved treaties)
  const [addOpen, setAddOpen] = useState(false);
  const [addTreatyNo, setAddTreatyNo] = useState('');
  const [addCode, setAddCode] = useState('');
  const [addDesc, setAddDesc] = useState('');
  const [addKind, setAddKind] = useState<'QS' | 'SP' | 'XL' | 'FA'>('QS');
  const [addPct, setAddPct] = useState('25');
  const [addPrem, setAddPrem] = useState('0');
  const [addLimit, setAddLimit] = useState('0');
  const [addCommPct, setAddCommPct] = useState('0');
  const [addErr, setAddErr] = useState('');

  const selectedDoc = visibleDocs.find((d) => d.no === pno.trim());
  const groups = selectedDoc?.ra?.groups || [];

  const openGroup = (doc: typeof selectedDoc, idx: number) => {
    if (!doc) {
      setGroup(null);
      setRaIdx(-1);
      return;
    }
    const gs = doc.ra?.groups || [];
    setRaIdx(idx);
    setSelRows([]);
    setRetSelected(false);
    setPpRetOpen(false);
    setAddOpen(false);
    setPropSummary('');
    setErr('');
    setTableErr('');
    setOk('');
    if (idx >= 0 && gs[idx]) {
      setGroup(JSON.parse(JSON.stringify(gs[idx])));
    } else {
      const nextNum = Math.max(0, ...gs.map((g) => +String(g.id).replace(/\D/g, '') || 0)) + 1;
      setGroup({
        id: 'risk' + nextNum,
        desc: '',
        items: 'ALL',
        basis: '',
        type: '',
        si: +doc.f.sum || 0,
        pml: +doc.f.sum || 0,
        np: raPrem(doc),
        risks: 1,
        man: false,
        rows: [],
        fixed: false,
        posted: null,
      });
    }
  };

  useEffect(() => {
    if (preselectedRaPolicy) {
      setPno(preselectedRaPolicy);
      const d = visibleDocs.find((x) => x.no === preselectedRaPolicy);
      if (d) {
        const gs = d.ra?.groups || [];
        openGroup(d, gs.length ? 0 : -1);
      }
      setPreselectedRaPolicy('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedRaPolicy]);

  const handlePolicyInput = (val: string) => {
    setPno(val);
    const d = visibleDocs.find((x) => x.no === val.trim());
    if (d) {
      const gs = d.ra?.groups || [];
      openGroup(d, gs.length ? 0 : -1);
    } else {
      setGroup(null);
      setRaIdx(-1);
    }
  };

  const calculated = useMemo(() => {
    if (!group || !selectedDoc) return null;
    return raCalc(group, selectedDoc, ris);
  }, [group, selectedDoc, ris]);

  const eligibleTreaties = useMemo(() => {
    if (!group || !selectedDoc) return [];
    const allowedKinds = RAT[group.type] || ['QS', 'SP', 'XL', 'FA'];
    return ris
      .filter((a) => raOk(a, selectedDoc) && allowedKinds.includes(RAK(a.t)))
      .sort((a, b) => RAO[RAK(a.t)] - RAO[RAK(b.t)]);
  }, [group, selectedDoc, ris]);

  const handleToggleItem = (name: string | 'ALL', checked: boolean) => {
    if (!group || !selectedDoc) return;
    const allNames = raItems(selectedDoc);
    let nextItems: 'ALL' | string[];
    if (name === 'ALL') {
      nextItems = checked ? 'ALL' : [];
    } else {
      const curSet = new Set(group.items === 'ALL' ? allNames : group.items);
      if (checked) curSet.add(name);
      else curSet.delete(name);
      nextItems = curSet.size === allNames.length ? 'ALL' : [...curSet];
    }
    const count = nextItems === 'ALL' ? allNames.length : nextItems.length;
    const tot = Math.max(1, allNames.length);
    const si = +(((+selectedDoc.f.sum || 0) * count) / tot).toFixed(2);
    setGroup({
      ...group,
      items: nextItems,
      si,
      risks: Math.max(1, count),
      pml: Math.min(group.pml || 0, si) || si,
    });
  };

  const handleToggleManual = (checked: boolean) => {
    if (!group || !selectedDoc) return;
    if (checked) {
      const c = raCalc({ ...group, man: false }, selectedDoc, ris);
      setGroup({
        ...group,
        man: true,
        rows: group.rows.map((r, i) =>
          r.k === 'XL' ? r : { ...r, pct: +c.rows[i].pct.toFixed(4) },
        ),
      });
    } else {
      setGroup({ ...group, man: false });
    }
  };

  const handleAutoDistribute = () => {
    setErr('');
    if (!group || !selectedDoc) return;
    if (!group.basis || !group.type) {
      setErr('اختر الأساس ونوع الإعادة');
      return;
    }
    const baseVal = group.basis === 'PML' ? group.pml : group.si;
    if (!(baseVal > 0)) {
      setErr(`أدخل ${group.basis === 'PML' ? 'PML' : 'مبلغ التأمين'} بقيمة أكبر من صفر`);
      return;
    }
    if (!eligibleTreaties.length) {
      setErr('لا توجد اتفاقيات إعادة سارية مناسبة لهذه الوثيقة — أضفها من قائمة إعادة التأمين');
      return;
    }
    setGroup({
      ...group,
      rows: eligibleTreaties.map((a) => ({
        ag: a.no,
        k: RAK(a.t),
        prem: 0,
        man: false,
      })),
    });
    setSelRows([]);
    setRetSelected(false);
  };

  const handleFixGroup = () => {
    setErr('');
    setOk('');
    if (!group || !selectedDoc || !calculated) return;
    if (!group.basis || !group.type) {
      setErr('اختر الأساس ونوع الإعادة');
      return;
    }
    if (Array.isArray(group.items) && !group.items.length) {
      setErr('اختر بندًا واحدًا على الأقل من قائمة البنود');
      return;
    }
    const baseVal = group.basis === 'PML' ? group.pml : group.si;
    if (!(baseVal > 0)) {
      setErr(`أدخل ${group.basis === 'PML' ? 'PML' : 'مبلغ التأمين'} بقيمة أكبر من صفر`);
      return;
    }
    if (group.pml > group.si) {
      setErr('PML لا يمكن أن يتجاوز مبلغ التأمين');
      return;
    }
    if (group.np < 0) {
      setErr('صافي القسط لا يمكن أن يكون سالبًا');
      return;
    }
    if (!group.rows.length) {
      setErr('أضف صفًا واحدًا على الأقل في جدول الحماية (عبر زر «إضافة» أو «نعم (توزيع تلقائي)»)');
      return;
    }
    if (calculated.rows.some((r) => !r.ag && !r.custom)) {
      setErr('توجد اتفاقية محذوفة من النظام — احذف الصف أو استبدله');
      return;
    }

    const fixedGroup: ReinsuranceGroup = { ...group, fixed: true, posted: null };
    const gs = groups.slice();
    let targetIdx = raIdx;
    if (raIdx >= 0) {
      gs[raIdx] = fixedGroup;
    } else {
      gs.push(fixedGroup);
      targetIdx = gs.length - 1;
    }

    const nextDocs = docs.map((d) =>
      d.no === selectedDoc.no ? { ...d, ra: { groups: gs, upd: today(), by: me?.n || '' } } : d,
    );
    saveDocs(nextDocs);
    audit('doc-ra', `${selectedDoc.no} ${fixedGroup.id}`);
    setRaIdx(targetIdx);
    setGroup(JSON.parse(JSON.stringify(fixedGroup)));
    setOk(`تم تثبيت حساب إعادة التأمين للمجموعة ${fixedGroup.id}`);
  };

  const handlePostGroup = () => {
    if (!selectedDoc || raIdx < 0 || !groups[raIdx] || groups[raIdx].posted || !calculated) return;
    const gs = groups.slice();
    gs[raIdx] = {
      ...gs[raIdx],
      posted: {
        date: today(),
        by: me?.n || '',
        prem: calculated.cPr,
        comm: calculated.cm,
        net: calculated.net,
      },
    };
    saveDocs(
      docs.map((d) =>
        d.no === selectedDoc.no ? { ...d, ra: { groups: gs, upd: today(), by: me?.n || '' } } : d,
      ),
    );
    audit('doc-ra-post', `${selectedDoc.no} ${gs[raIdx].id}`);
    setGroup(JSON.parse(JSON.stringify(gs[raIdx])));
    setOk('تم رفع قسط الإعادة');
  };

  const toggleRowSelection = (idx: number) => {
    setTableErr('');
    setSelRows((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]));
  };

  const openAddModal = () => {
    setErr('');
    setTableErr('');
    setAddErr('');
    if (!group || !calculated) return;
    const nextSeq = group.rows.length + 1;
    const defaultKind: 'QS' | 'SP' | 'XL' | 'FA' =
      group.type === 'N' ? 'XL' : group.type === 'F' ? 'FA' : 'QS';
    const remPct = Math.max(0, Math.min(100, +calculated.retPct.toFixed(2)));
    setAddTreatyNo('');
    setAddCode(`RI-D-${nextSeq}`);
    setAddDesc('إسناد إعادة تأمين مباشر');
    setAddKind(defaultKind);
    setAddPct(String(remPct > 0 ? remPct : 25));
    setAddPrem('0');
    setAddLimit('0');
    setAddCommPct('0');
    setAddOpen(true);
  };

  const handleSaveAddRow = () => {
    setAddErr('');
    if (!group) return;

    if (addTreatyNo) {
      const a = ris.find((x) => x.no === addTreatyNo);
      if (!a) {
        setAddErr('الاتفاقية المختارة غير موجودة');
        return;
      }
      if (group.rows.some((r) => r.ag === a.no)) {
        setAddErr('هذه الاتفاقية مضافة بالفعل في جدول الحماية');
        return;
      }
      setGroup({
        ...group,
        rows: [...group.rows, { ag: a.no, k: RAK(a.t), prem: 0, man: false }],
      });
      setAddOpen(false);
      return;
    }

    const code = addCode.trim() || `RI-D-${group.rows.length + 1}`;
    const desc = addDesc.trim() || 'إسناد إعادة تأمين مباشر';
    const lim = Math.max(0, +addLimit || 0);
    const cp = Math.min(100, Math.max(0, +addCommPct || 0));

    if (addKind === 'XL') {
      const pv = +addPrem;
      if (addPrem.trim() === '' || !(pv >= 0)) {
        setAddErr('أدخل قسط XOL بقيمة صحيحة (0 فأكثر)');
        return;
      }
      setGroup({
        ...group,
        rows: [
          ...group.rows,
          { ag: code, k: 'XL', prem: pv, man: true, custom: true, desc, limit: lim, commPct: 0 },
        ],
      });
    } else {
      const pc = +addPct;
      if (addPct.trim() === '' || !(pc >= 0 && pc <= 100)) {
        setAddErr('نسبة الإسناد % يجب أن تكون من 0 إلى 100');
        return;
      }
      setGroup({
        ...group,
        rows: [
          ...group.rows,
          { ag: code, k: addKind, prem: 0, man: true, pct: pc, custom: true, desc, limit: lim, commPct: cp },
        ],
      });
    }
    setAddOpen(false);
  };

  const openPropertiesModal = (rowIdx?: number) => {
    setErr('');
    setTableErr('');
    if (!group || !calculated) return;
    if (typeof rowIdx !== 'number' && !selRows.length && (retSelected || !group.rows.length)) {
      setPpIdx(-1);
      setPpRetOpen(true);
      return;
    }
    if (!group.rows.length) {
      setTableErr('لا توجد صفوف في جدول الحماية — اضغط «إضافة» أو «نعم (توزيع تلقائي)» أولًا');
      return;
    }
    const targetIdx =
      typeof rowIdx === 'number' && rowIdx >= 0 && rowIdx < group.rows.length
        ? rowIdx
        : selRows.length > 0 && selRows[0] >= 0 && selRows[0] < group.rows.length
          ? selRows[0]
          : 0;
    const calcRow = calculated.rows[targetIdx];
    const rawRow = group.rows[targetIdx];
    if (!calcRow || !rawRow) return;
    if (!selRows.includes(targetIdx)) {
      setSelRows((prev) => [...prev, targetIdx]);
    }
    setPpRetOpen(false);
    setPpIdx(targetIdx);
    setPpPct(String(+calcRow.pct.toFixed(6)));
    setPpPrem(String(+rawRow.prem || 0));
    setPpLimit(String(+(rawRow.limit ?? calcRow.limit ?? 0)));
    setPpCommPct(String(+(rawRow.commPct ?? calcRow.ag?.m ?? 0)));
    setPpMsg('');
  };

  const ppPreview = useMemo(() => {
    if (ppIdx < 0 || !group || !selectedDoc) return null;
    const clone: ReinsuranceGroup = JSON.parse(JSON.stringify(group));
    const target = clone.rows[ppIdx];
    if (!target) return null;
    if (target.custom) {
      target.limit = Math.max(0, +ppLimit || 0);
      target.commPct = Math.min(100, Math.max(0, +ppCommPct || 0));
    }
    if (target.k === 'XL') {
      target.prem = Math.max(0, +ppPrem || 0);
    } else {
      const pc = Math.min(100, Math.max(0, +ppPct || 0));
      target.man = true;
      target.pct = pc;
    }
    return raCalc(clone, selectedDoc, ris).rows[ppIdx];
  }, [ppIdx, ppPct, ppPrem, ppLimit, ppCommPct, group, selectedDoc, ris]);

  const stmtTotals = useMemo(() => {
    if (!selectedDoc || !groups.length) return null;
    const cs = groups.map((g) => raCalc(g, selectedDoc, ris));
    const T = cs.reduce(
      (a, c) => ({
        b: a.b + c.base,
        r: a.r + c.retSI,
        s: a.s + c.cSI,
        p: a.p + c.cPr,
        m: a.m + c.cm,
        n: a.n + c.net,
      }),
      { b: 0, r: 0, s: 0, p: 0, m: 0, n: 0 },
    );
    return { cs, T };
  }, [selectedDoc, groups, ris]);

  return (
    <div className="space-y-5">
      <div className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400">
          حساب إعادة التأمين للوثيقة
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              رقم الوثيقة
            </label>
            <input
              list="ra_pl_list"
              value={pno}
              onChange={(e) => handlePolicyInput(e.target.value)}
              placeholder="اكتب أو اختر رقم الوثيقة"
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
            />
            <datalist id="ra_pl_list">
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
                  ? `${selectedDoc.cur === 'car' ? `سيارة — ${selectedDoc.f.use} — ${selectedDoc.f.plate}` : `عام — ${selectedDoc.f.kind}`} | ${selectedDoc.f.start} ← ${selectedDoc.end}`
                  : ''
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              مبلغ التأمين / صافي القسط
            </label>
            <input
              readOnly
              value={selectedDoc ? `${fmt(selectedDoc.f.sum)} / ${fmt(raPrem(selectedDoc))}` : ''}
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 tabular-nums"
            />
          </div>
        </div>
      </div>

      {selectedDoc && (
        <div className="no-print grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 items-start">
          {/* Risk group tree */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 text-sm">
            <div className="font-bold text-slate-700 dark:text-slate-200">إعادة التأمين (Top)</div>
            <div className="pr-3 border-r border-dashed border-slate-300 dark:border-slate-700 space-y-1.5">
              {groups.map((g, i) => (
                <div key={g.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => openGroup(selectedDoc, i)}
                    className={`w-full text-right px-2.5 py-1.5 rounded-lg cursor-pointer ${
                      raIdx === i
                        ? 'bg-[#0f4c81] text-white font-semibold'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {g.id} {g.fixed ? '✓' : ''}
                  </button>
                  <div className="pr-3 text-xs text-slate-500 truncate">{raLoc(selectedDoc)}</div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => openGroup(selectedDoc, -1)}
                className={`w-full text-right px-2.5 py-1.5 rounded-lg cursor-pointer ${
                  raIdx < 0
                    ? 'bg-[#0f4c81] text-white font-semibold'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                [مجموعة خطر جديدة]
              </button>
            </div>
          </div>

          {/* Group Editor + Protection Table */}
          {group && calculated && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <h3 className="font-bold text-sm text-[#0f4c81] dark:text-sky-400">
                  مجموعة الخطر — {group.id} {raIdx < 0 ? '(جديدة)' : ''}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      وصف مجموعة الخطر
                    </label>
                    <input
                      value={group.desc}
                      onChange={(e) => setGroup({ ...group, desc: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      قائمة البنود
                    </label>
                    <div className="space-y-1 text-sm">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={group.items === 'ALL'}
                          onChange={(e) => handleToggleItem('ALL', e.target.checked)}
                        />
                        <span>جميع البنود</span>
                      </label>
                      {raItems(selectedDoc).map((item) => {
                        const checked =
                          group.items === 'ALL' || (Array.isArray(group.items) && group.items.includes(item));
                        return (
                          <label key={item} className="flex items-center gap-2 pr-4 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => handleToggleItem(item, e.target.checked)}
                            />
                            <span>{item}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      الأساس
                    </label>
                    <select
                      value={group.basis}
                      onChange={(e) => setGroup({ ...group, basis: e.target.value as any })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="">الرجاء الاختيار</option>
                      <option value="SI">مبلغ التأمين (SI)</option>
                      <option value="PML">الحد الأقصى المحتمل للخسارة (PML)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      نوع الإعادة
                    </label>
                    <select
                      value={group.type}
                      onChange={(e) => setGroup({ ...group, type: e.target.value as any })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="">الرجاء الاختيار</option>
                      <option value="P">نسبي (حصص / فائض)</option>
                      <option value="N">غير نسبي (Excess of Loss)</option>
                      <option value="F">اختياري (Facultative)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      [SI]
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={group.si}
                      onChange={(e) => setGroup({ ...group, si: +e.target.value || 0 })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      PML
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={group.pml}
                      onChange={(e) => setGroup({ ...group, pml: +e.target.value || 0 })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      صافي القسط
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={group.np}
                      onChange={(e) => setGroup({ ...group, np: +e.target.value || 0 })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Ceded Net Premium
                    </label>
                    <input
                      readOnly
                      value={n2(calculated.cPr)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      عدد الأخطار
                    </label>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={group.risks}
                      onChange={(e) =>
                        setGroup({ ...group, risks: Math.max(1, Math.floor(+e.target.value) || 1) })
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={group.man}
                        onChange={(e) => handleToggleManual(e.target.checked)}
                      />
                      <span>التوزيع اليدوي</span>
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleAutoDistribute}
                    className="px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
                  >
                    نعم (توزيع تلقائي)
                  </button>
                  <button
                    type="button"
                    onClick={handleFixGroup}
                    className="px-4 py-2 text-sm font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
                  >
                    تثبيت
                  </button>
                  <button
                    type="button"
                    onClick={() => openGroup(selectedDoc, raIdx >= 0 ? raIdx : groups.length ? 0 : -1)}
                    className="px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>

                {err && <div className="text-sm text-red-600 dark:text-red-400">{err}</div>}
                {ok && <div className="text-sm text-emerald-600 dark:text-emerald-400">{ok}</div>}
              </div>

              {/* Protection Table */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <h3 className="font-bold text-sm">حماية</h3>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-slate-700 text-white">
                      <tr>
                        <th className="p-2 text-right">الموقع</th>
                        <th className="p-2 text-right">مبلغ التأمين</th>
                        <th className="p-2 text-right">الاتفاقية</th>
                        <th className="p-2 text-right">الوصف</th>
                        <th className="p-2 text-right">النوع</th>
                        <th className="p-2 text-right">نسبة ريترو %</th>
                        <th className="p-2 text-right">مبلغ تأمين الإعادة</th>
                        <th className="p-2 text-right">XOL حدود</th>
                        <th className="p-2 text-right">قسط الإعادة</th>
                        <th className="p-2 text-right">العمولة</th>
                        <th className="p-2 text-right">رسالة</th>
                        <th className="p-2 text-center">اختيار</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700 tabular-nums">
                      <tr
                        onClick={() => {
                          setRetSelected((v) => !v);
                          setTableErr('');
                        }}
                        className={`cursor-pointer transition-colors ${
                          retSelected
                            ? 'bg-sky-50/90 dark:bg-sky-950/35'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <td
                          rowSpan={calculated.rows.length + 1}
                          onClick={(e) => e.stopPropagation()}
                          className="p-2 border border-slate-300 dark:border-slate-700 bg-emerald-100 dark:bg-emerald-950/50 text-slate-900 dark:text-emerald-100 font-bold align-top cursor-default"
                        >
                          {group.id}
                          <div className="font-normal text-[11px] mt-1">{raLoc(selectedDoc)}</div>
                        </td>
                        <td
                          rowSpan={calculated.rows.length + 1}
                          onClick={(e) => e.stopPropagation()}
                          className="p-2 border border-slate-300 dark:border-slate-700 bg-orange-100 dark:bg-orange-950/40 text-slate-900 dark:text-orange-100 text-center align-middle font-semibold cursor-default"
                        >
                          {n2(calculated.base)}
                        </td>
                        <td className="p-2 border border-slate-200 dark:border-slate-700" />
                        <td className="p-2 border border-slate-200 dark:border-slate-700" />
                        <td className="p-2 border border-slate-200 dark:border-slate-700">&lt;RI Retention&gt;</td>
                        <td className="p-2 border border-slate-200 dark:border-slate-700">
                          {n2(calculated.retPct)}
                        </td>
                        <td className="p-2 border border-slate-200 dark:border-slate-700">
                          {n2(calculated.retSI)}
                        </td>
                        <td className="p-2 border border-slate-200 dark:border-slate-700">0.00</td>
                        <td className="p-2 border border-slate-200 dark:border-slate-700">
                          {n2(calculated.np - calculated.cPr)}
                        </td>
                        <td className="p-2 border border-slate-200 dark:border-slate-700" />
                        <td className="p-2 border border-slate-200 dark:border-slate-700" />
                        <td
                          className="p-2 border border-slate-200 dark:border-slate-700 whitespace-nowrap text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={retSelected}
                            onChange={(e) => {
                              setRetSelected(e.target.checked);
                              setTableErr('');
                            }}
                            aria-label="اختيار صف الاحتفاظ"
                            className="w-4 h-4 accent-[#0f4c81] cursor-pointer align-middle"
                          />
                        </td>
                      </tr>
                      {calculated.rows.map((r, i) => {
                        const editablePct = (group.man || r.man) && r.k !== 'XL';
                        const isSelected = selRows.includes(i);
                        return (
                          <tr
                            key={`${r.ag?.no ?? 'row'}-${i}`}
                            onClick={() => toggleRowSelection(i)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-sky-50/90 dark:bg-sky-950/35'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            }`}
                          >
                            <td className="p-2 border border-slate-200 dark:border-slate-700 font-mono">
                              {r.ag ? r.ag.no : r.agCode || '—'}
                            </td>
                            <td className="p-2 border border-slate-200 dark:border-slate-700">
                              {r.ag ? r.ag.n : r.desc || 'إسناد مباشر'}
                            </td>
                            <td className="p-2 border border-slate-200 dark:border-slate-700">
                              {RAN[r.k]}
                            </td>
                            <td className="p-2 border border-slate-200 dark:border-slate-700">
                              {r.k === 'XL' ? (
                                '—'
                              ) : editablePct ? (
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  step="any"
                                  value={+r.pct.toFixed(4)}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => {
                                    const val = Math.min(100, Math.max(0, +e.target.value || 0));
                                    setGroup({
                                      ...group,
                                      rows: group.rows.map((x, idx) =>
                                        idx === i ? { ...x, pct: val } : x,
                                      ),
                                    });
                                  }}
                                  className="w-20 px-1.5 py-0.5 border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800"
                                />
                              ) : (
                                n2(r.pct)
                              )}
                            </td>
                            <td className="p-2 border border-slate-200 dark:border-slate-700">
                              {n2(r.ced)}
                            </td>
                            <td className="p-2 border border-slate-200 dark:border-slate-700">
                              {r.k === 'XL' ? n2(r.limit) : '0.00'}
                            </td>
                            <td className="p-2 border border-slate-200 dark:border-slate-700">
                              {r.k === 'XL' ? (
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={+r.prem || 0}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => {
                                    const val = Math.max(0, +e.target.value || 0);
                                    setGroup({
                                      ...group,
                                      rows: group.rows.map((x, idx) =>
                                        idx === i ? { ...x, prem: val } : x,
                                      ),
                                    });
                                  }}
                                  className="w-24 px-1.5 py-0.5 border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800"
                                />
                              ) : (
                                n2(r.prem)
                              )}
                            </td>
                            <td className="p-2 border border-slate-200 dark:border-slate-700">
                              {n2(r.comm)}
                            </td>
                            <td className="p-2 border border-slate-200 dark:border-slate-700 text-red-600">
                              {r.msg}
                            </td>
                            <td
                              className="p-2 border border-slate-200 dark:border-slate-700 whitespace-nowrap text-center"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center justify-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleRowSelection(i)}
                                  aria-label={`اختيار الاتفاقية ${r.ag ? r.ag.no : i + 1}`}
                                  className="w-4 h-4 accent-[#0f4c81] cursor-pointer"
                                />
                                <button
                                  type="button"
                                  onClick={() => openPropertiesModal(i)}
                                  title="الخصائص — عرض وتعديل خصائص الاتفاقية والحماية"
                                  className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-sky-100 dark:hover:bg-sky-900/50 cursor-pointer"
                                >
                                  <Search className="w-3.5 h-3.5 inline" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
                    <div className="text-xs text-slate-500">المسند (مبلغ التأمين)</div>
                    <div className="font-bold tabular-nums">{fmt(calculated.cSI)}</div>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
                    <div className="text-xs text-slate-500">قسط الإعادة</div>
                    <div className="font-bold tabular-nums">{fmt(calculated.cPr)}</div>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
                    <div className="text-xs text-slate-500">عمولة الإعادة</div>
                    <div className="font-bold tabular-nums">{fmt(calculated.cm)}</div>
                  </div>
                  <div className="bg-emerald-50 dark:bg-emerald-950/40 rounded-lg p-3">
                    <div className="text-xs text-emerald-700 dark:text-emerald-400">صافي المستحق للمعيد</div>
                    <div className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {fmt(calculated.net)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 justify-center items-center">
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const valid = selRows.filter((idx) => idx >= 0 && idx < group.rows.length);
                      if (!valid.length) {
                        setTableErr(
                          retSelected
                            ? 'صف الاحتفاظ التلقائي (<RI Retention>) لا يمكن حذفه — اختر اتفاقية من الجدول'
                            : 'اختر صفًا من جدول الحماية أولًا',
                        );
                        return;
                      }
                      setTableErr('');
                      const delSet = new Set(valid);
                      setGroup({ ...group, rows: group.rows.filter((_, idx) => !delSet.has(idx)) });
                      setSelRows([]);
                    }}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    حذف
                  </button>
                  <button
                    type="button"
                    onClick={() => openPropertiesModal()}
                    className="inline-flex items-center gap-1.5 px-5 py-1.5 text-xs font-bold text-[#0c3c66] dark:text-sky-100 bg-gradient-to-b from-white via-sky-50 to-sky-200/90 dark:from-sky-900/70 dark:to-sky-950 border border-[#3b7ab8] dark:border-sky-500/70 rounded-md shadow-xs hover:from-sky-50 hover:to-sky-200 dark:hover:from-sky-800/80 dark:hover:to-sky-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>الخصائص</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openGroup(selectedDoc, raIdx)}
                    className="px-3.5 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    ترجيع العرض
                  </button>
                  <button
                    type="button"
                    disabled={!(raIdx >= 0 && group.fixed) || !!group.posted}
                    onClick={handlePostGroup}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {group.posted ? 'تم رفع القسط ✓' : 'رفع قسط التأمين'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const valid = selRows.filter((idx) => idx >= 0 && idx < group.rows.length);
                      if (!valid.length) {
                        setTableErr('اختر صفًا من جدول الحماية أولًا');
                        return;
                      }
                      const nonXl = valid.filter((idx) => group.rows[idx].k !== 'XL');
                      if (!nonXl.length) {
                        setTableErr('قسط XOL يُدخَل يدويًا في الجدول أو من نافذة الخصائص');
                        return;
                      }
                      setTableErr('');
                      const editSet = new Set(nonXl);
                      setGroup({
                        ...group,
                        rows: group.rows.map((x, idx) =>
                          editSet.has(idx)
                            ? { ...x, pct: +calculated.rows[idx].pct.toFixed(4), man: true }
                            : x,
                        ),
                      });
                    }}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    تغيير
                  </button>
                </div>

                {tableErr && (
                  <div className="text-xs text-red-600 dark:text-red-400 text-center">{tableErr}</div>
                )}

                {propSummary && (
                  <div className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                    {propSummary}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Printable Statement */}
      {selectedDoc && stmtTotals && (
        <div className="space-y-3">
          <div className="no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة كشف حساب إعادة التأمين</span>
            </button>
          </div>

          <div className="print-doc space-y-4">
            <div className="text-center font-bold text-lg text-[#0f4c81]">الحمد للتأمين العام</div>
            <h3 className="text-center text-xl font-bold text-[#0f4c81] m-0">
              كشف حساب إعادة التأمين
            </h3>
            <div className="text-center text-sm text-slate-600">
              رقم الوثيقة: {selectedDoc.no} &nbsp;|&nbsp; التاريخ: {today()} &nbsp;|&nbsp; أعدّه: {me?.n}
            </div>

            <table>
              <tbody>
                <tr>
                  <th>رقم الوثيقة</th>
                  <td className="font-mono">{selectedDoc.no}</td>
                  <th>المؤمَّن له</th>
                  <td>{selectedDoc.f.name}</td>
                </tr>
                <tr>
                  <th>نوع التأمين</th>
                  <td>
                    {selectedDoc.cur === 'car'
                      ? `سيارات — ${selectedDoc.f.use}`
                      : `عام — ${selectedDoc.f.kind}`}
                  </td>
                  <th>مدة الوثيقة</th>
                  <td className="font-mono">
                    {selectedDoc.f.start} ← {selectedDoc.end}
                  </td>
                </tr>
                <tr>
                  <th>مبلغ التأمين</th>
                  <td className="tabular-nums">{fmt(selectedDoc.f.sum)}</td>
                  <th>صافي القسط</th>
                  <td className="tabular-nums">{fmt(raPrem(selectedDoc))}</td>
                </tr>
              </tbody>
            </table>

            <h4 className="font-bold text-[#0f4c81]">ملخص مجموعات الخطر</h4>
            <table>
              <thead>
                <tr>
                  <th>المجموعة</th>
                  <th>الأساس</th>
                  <th>مبلغ التأمين</th>
                  <th>المحتفظ به</th>
                  <th>المسند</th>
                  <th>قسط الإعادة</th>
                  <th>العمولة</th>
                  <th>صافي المستحق</th>
                  <th>الحالة</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {groups.map((g, i) => {
                  const c = stmtTotals.cs[i];
                  return (
                    <tr key={g.id}>
                      <td>{g.id}</td>
                      <td>{g.basis === 'PML' ? 'PML' : 'SI'}</td>
                      <td>{fmt(c.base)}</td>
                      <td>{fmt(c.retSI)}</td>
                      <td>{fmt(c.cSI)}</td>
                      <td>{fmt(c.cPr)}</td>
                      <td>{fmt(c.cm)}</td>
                      <td>{fmt(c.net)}</td>
                      <td>{g.posted ? `مرفوع ${g.posted.date}` : 'مثبّت'}</td>
                    </tr>
                  );
                })}
                <tr className="font-bold">
                  <th>الإجمالي</th>
                  <td />
                  <td>{fmt(stmtTotals.T.b)}</td>
                  <td>{fmt(stmtTotals.T.r)}</td>
                  <td>{fmt(stmtTotals.T.s)}</td>
                  <td>{fmt(stmtTotals.T.p)}</td>
                  <td>{fmt(stmtTotals.T.m)}</td>
                  <td>{fmt(stmtTotals.T.n)}</td>
                  <td />
                </tr>
              </tbody>
            </table>

            <div className="flex justify-around mt-10 text-center text-sm">
              <div>
                <span className="inline-block border-t border-slate-800 pt-1.5 min-w-36 mt-8">إعداد</span>
              </div>
              <div>
                <span className="inline-block border-t border-slate-800 pt-1.5 min-w-36 mt-8">
                  مراجعة وختم الشركة
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Treaty & Protection Properties Modal (الخصائص) */}
      {ppIdx >= 0 && group && group.rows[ppIdx] && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPpIdx(-1);
          }}
        >
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#0f4c81] dark:text-sky-400" />
                <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  خصائص الاتفاقية والحماية — Protection Properties
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setPpIdx(-1)}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                title="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm max-h-[82vh] overflow-y-auto">
              {group.rows.length > 1 && (
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    اختر الاتفاقية من جدول الحماية
                  </label>
                  <select
                    value={ppIdx}
                    onChange={(e) => openPropertiesModal(+e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                  >
                    {group.rows.map((row, idx) => {
                      const tr = ris.find((x) => x.no === row.ag);
                      return (
                        <option key={`${row.ag}-${idx}`} value={idx}>
                          {tr
                            ? `${tr.no} — ${tr.n} (${RAN[row.k]})`
                            : `${row.ag} — ${row.desc || 'إسناد مباشر'} (${RAN[row.k]})`}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {!ppPreview?.ag && group.rows[ppIdx].custom && (
                <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg p-3.5 space-y-2">
                  <div className="text-xs font-bold text-[#0f4c81] dark:text-sky-400">
                    إسناد مباشر (بدون اشتراط اتفاقية مسجلة)
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">رمز الإسناد: </span>
                      <span className="font-mono font-semibold">{group.rows[ppIdx].ag}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">الوصف: </span>
                      <span className="font-semibold">{group.rows[ppIdx].desc || 'إسناد مباشر'}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Treaty master info */}
              {ppPreview?.ag && (
                <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg p-3.5 space-y-2">
                  <div className="text-xs font-bold text-[#0f4c81] dark:text-sky-400">
                    بيانات الاتفاقية الأساسية
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-xs">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">رقم الاتفاقية: </span>
                      <span className="font-mono font-semibold">{ppPreview.ag.no}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">الاسم: </span>
                      <span className="font-semibold">{ppPreview.ag.n}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">النوع: </span>
                      <span>{ppPreview.ag.t}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">معيد التأمين: </span>
                      <span className="font-medium">{ppPreview.ag.r}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">القسم: </span>
                      <span>{ppPreview.ag.d}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">الفترة: </span>
                      <span className="font-mono tabular-nums">
                        {ppPreview.ag.s} ← {ppPreview.ag.e}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">إسناد الاتفاقية: </span>
                      <span className="font-mono tabular-nums">{ppPreview.ag.c}%</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">حد الاحتفاظ: </span>
                      <span className="font-mono tabular-nums">{fmt(ppPreview.ag.k)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">الحد الأقصى: </span>
                      <span className="font-mono tabular-nums">{fmt(ppPreview.ag.l)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">نسبة العمولة: </span>
                      <span className="font-mono tabular-nums">{ppPreview.ag.m}%</span>
                    </div>
                    {ppPreview.ag.o && (
                      <div className="col-span-2">
                        <span className="text-slate-500 dark:text-slate-400">ملاحظات: </span>
                        <span>{ppPreview.ag.o}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Editable Protection parameters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {group.rows[ppIdx].k === 'XL' ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      قسط الإعادة (Excess of Loss)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={ppPrem}
                      onChange={(e) => {
                        setPpPrem(e.target.value);
                        setPpMsg('');
                      }}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-mono tabular-nums"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      نسبة الإسناد (ريترو %) على هذه المجموعة
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      value={ppPct}
                      onChange={(e) => {
                        setPpPct(e.target.value);
                        setPpMsg('');
                      }}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-mono tabular-nums"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    وضع الاحتساب الحالي
                  </label>
                  <input
                    readOnly
                    value={
                      group.rows[ppIdx].custom
                        ? 'إسناد مباشر (يدوي)'
                        : group.rows[ppIdx].k === 'XL'
                          ? 'قسط مقطوع يدوي (XOL)'
                          : group.man || group.rows[ppIdx].man
                            ? 'تعديل يدوي للنسبة'
                            : 'تلقائي حسب شروط الاتفاقية'
                    }
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800"
                  />
                </div>

                {group.rows[ppIdx].custom && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        الحد الأقصى (0 = بدون حد)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={ppLimit}
                        onChange={(e) => {
                          setPpLimit(e.target.value);
                          setPpMsg('');
                        }}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-mono tabular-nums"
                      />
                    </div>
                    {group.rows[ppIdx].k !== 'XL' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          نسبة العمولة %
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="any"
                          value={ppCommPct}
                          onChange={(e) => {
                            setPpCommPct(e.target.value);
                            setPpMsg('');
                          }}
                          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-mono tabular-nums"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Calculated protection figures */}
              {ppPreview && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-2.5">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">مبلغ تأمين الإعادة</div>
                    <div className="font-bold font-mono tabular-nums">{n2(ppPreview.ced)}</div>
                  </div>
                  <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-2.5">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">حد الاتفاقية</div>
                    <div className="font-bold font-mono tabular-nums">{n2(ppPreview.limit)}</div>
                  </div>
                  <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-2.5">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">قسط الإعادة</div>
                    <div className="font-bold font-mono tabular-nums">{n2(ppPreview.prem)}</div>
                  </div>
                  <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-2.5">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">العمولة</div>
                    <div className="font-bold font-mono tabular-nums">{n2(ppPreview.comm)}</div>
                  </div>
                  <div className="border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-lg p-2.5 col-span-2">
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      صافي المستحق لمعيد التأمين
                    </div>
                    <div className="font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                      {fmt(ppPreview.prem - ppPreview.comm)}
                    </div>
                  </div>
                </div>
              )}

              {ppMsg && (
                <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{ppMsg}</div>
              )}
              {ppPreview?.msg && (
                <div className="text-xs text-amber-700 dark:text-amber-400">{ppPreview.msg}</div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = group.rows[ppIdx];
                      if (!target) return;
                      const nextLimit = target.custom ? Math.max(0, +ppLimit || 0) : target.limit;
                      const nextCommPct = target.custom
                        ? Math.min(100, Math.max(0, +ppCommPct || 0))
                        : target.commPct;
                      if (target.k === 'XL') {
                        const pv = +ppPrem;
                        if (ppPrem.trim() === '' || !(pv >= 0)) {
                          setPpMsg('أدخل قسط XOL بقيمة صحيحة (0 فأكثر)');
                          return;
                        }
                        setGroup({
                          ...group,
                          rows: group.rows.map((x, idx) =>
                            idx === ppIdx
                              ? { ...x, prem: pv, limit: nextLimit, commPct: nextCommPct }
                              : x,
                          ),
                        });
                      } else {
                        const pc = +ppPct;
                        if (ppPct.trim() === '' || !(pc >= 0 && pc <= 100)) {
                          setPpMsg('النسبة المئوية يجب أن تكون من 0 إلى 100');
                          return;
                        }
                        setGroup({
                          ...group,
                          rows: group.rows.map((x, idx) =>
                            idx === ppIdx
                              ? { ...x, man: true, pct: pc, limit: nextLimit, commPct: nextCommPct }
                              : x,
                          ),
                        });
                      }
                      if (ppPreview?.ag) {
                        const a = ppPreview.ag;
                        setPropSummary(
                          `خصائص الاتفاقية ${a.no}: ${a.n} — ${a.t} — معيد التأمين: ${a.r} — الإسناد ${a.c}% — الاحتفاظ ${fmt(a.k)} — الحد الأقصى ${fmt(a.l)} — العمولة ${a.m}%`,
                        );
                      }
                      setPpMsg('تم تطبيق التعديلات على الجدول — اضغط «تثبيت» في الشاشة لحفظها على الوثيقة');
                    }}
                    className="px-4 py-2 text-xs font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    احسب وطبق
                  </button>
                  {group.rows[ppIdx].k !== 'XL' &&
                    !group.rows[ppIdx].custom &&
                    (group.rows[ppIdx].man || group.man) && (
                    <button
                      type="button"
                      onClick={() => {
                        const updatedRows = group.rows.map((x, idx) => {
                          if (idx !== ppIdx) return x;
                          const { pct: _omit, ...rest } = x;
                          return { ...rest, man: false };
                        });
                        const nextGroup: ReinsuranceGroup = {
                          ...group,
                          man: false,
                          rows: updatedRows,
                        };
                        setGroup(nextGroup);
                        if (selectedDoc) {
                          const recalc = raCalc(nextGroup, selectedDoc, ris).rows[ppIdx];
                          if (recalc) setPpPct(String(+recalc.pct.toFixed(6)));
                        }
                        setPpMsg('تمت استعادة الاحتساب التلقائي وفق شروط الاتفاقية');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>استعادة التلقائي</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setPpIdx(-1)}
                  className="px-4 py-2 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Retention Row Properties Modal */}
      {ppRetOpen && group && calculated && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPpRetOpen(false);
          }}
        >
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#0f4c81] dark:text-sky-400" />
                <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  خصائص الاحتفاظ — RI Retention
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setPpRetOpen(false)}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                title="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">مبلغ الأساس ({group.basis || 'SI'})</div>
                  <div className="font-bold font-mono tabular-nums">{fmt(calculated.base)}</div>
                </div>
                <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">نسبة الاحتفاظ %</div>
                  <div className="font-bold font-mono tabular-nums">{n2(calculated.retPct)}%</div>
                </div>
                <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">مبلغ الاحتفاظ</div>
                  <div className="font-bold font-mono tabular-nums">{fmt(calculated.retSI)}</div>
                </div>
                <div className="border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-lg p-3">
                  <div className="text-xs text-emerald-700 dark:text-emerald-400">القسط المحتفظ به</div>
                  <div className="font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                    {fmt(calculated.np - calculated.cPr)}
                  </div>
                </div>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                يُحتسب صف الاحتفاظ تلقائيًا بالفرق بين إجمالي مبلغ المجموعة والمبالغ المسندة لاتفاقيات إعادة التأمين.
              </div>
              <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setPpRetOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Protection Row Modal (with or without saved treaty) */}
      {addOpen && group && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddOpen(false);
          }}
        >
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#0f4c81] dark:text-sky-400" />
                <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  إضافة صف حماية جديد
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                title="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-sm max-h-[82vh] overflow-y-auto">
              {ris.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    الربط باتفاقية مسجلة (اختياري)
                  </label>
                  <select
                    value={addTreatyNo}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAddTreatyNo(val);
                      setAddErr('');
                      if (val) {
                        const a = ris.find((x) => x.no === val);
                        if (a) {
                          setAddKind(RAK(a.t));
                          setAddPct(String(a.c));
                          setAddLimit(String(a.l));
                          setAddCommPct(String(a.m));
                        }
                      }
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="">إضافة مباشرة (بدون اشتراط اتفاقية إعادة تأمين)</option>
                    {ris.map((a) => (
                      <option key={a.no} value={a.no}>
                        {a.no} — {a.n} — {RAN[RAK(a.t)]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!addTreatyNo && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      رمز / رقم الإسناد
                    </label>
                    <input
                      value={addCode}
                      onChange={(e) => setAddCode(e.target.value)}
                      placeholder="RI-D-1"
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      نوع الإعادة
                    </label>
                    <select
                      value={addKind}
                      onChange={(e) => setAddKind(e.target.value as 'QS' | 'SP' | 'XL' | 'FA')}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="QS">Quota Share (حصص نسبية)</option>
                      <option value="SP">الفائض (Surplus)</option>
                      <option value="XL">Excess of Loss on Retention</option>
                      <option value="FA">اختيارية (Facultative)</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      الوصف / معيد التأمين
                    </label>
                    <input
                      value={addDesc}
                      onChange={(e) => setAddDesc(e.target.value)}
                      placeholder="مثال: إعادة تأمين اختيارية / شركة الإعادة"
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  {addKind === 'XL' ? (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        قسط الإعادة (XOL)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={addPrem}
                        onChange={(e) => setAddPrem(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono tabular-nums"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        نسبة الإسناد (ريترو %)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        value={addPct}
                        onChange={(e) => setAddPct(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono tabular-nums"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      الحد الأقصى (0 = بدون حد)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={addLimit}
                      onChange={(e) => setAddLimit(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono tabular-nums"
                    />
                  </div>
                  {addKind !== 'XL' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        نسبة العمولة %
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        value={addCommPct}
                        onChange={(e) => setAddCommPct(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono tabular-nums"
                      />
                    </div>
                  )}
                </div>
              )}

              {addErr && (
                <div className="text-xs text-red-600 dark:text-red-400">{addErr}</div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleSaveAddRow}
                  className="px-4 py-2 text-xs font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  إضافة للجدول
                </button>
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
