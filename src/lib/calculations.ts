import {
  CAR_C,
  CAR_P,
  CAR_S,
  CAR_X,
  COVER,
  DEF_EX_MSG,
  FEES,
  GCOV,
  GEN,
  GX,
  ISSUE_FEE,
  KINDS,
} from './constants';
import type {
  ConditionItem,
  PolicyCategory,
  PolicyRecord,
  PremiumRow,
  ReinsuranceGroup,
  ReinsuranceRow,
  ReinsuranceTreaty,
} from './types';

export const dedText = (f: Record<string, string>): string => {
  if (!f.dedt || f.dedt === 'بدون تحمل') return '';
  return (
    f.dedt +
    (+f.dedp ? ' — ' + f.dedp + '% من قيمة الخسارة' : '') +
    (+f.dedv ? ' — ' + f.dedv + ' ج.م' : '')
  );
};

export function premRows(f: Record<string, string>, c: PolicyCategory): PremiumRow[] {
  const sum = +f.sum || 0;
  if (c === 'gen') {
    const b = (GEN[f.kind] || 0.002) * 100;
    return (GCOV[f.kind] || [['تغطية أساسية', 1]]).map(([n, k], i) => ({
      n,
      on: i === 0,
      sum,
      rate: +(b * k).toFixed(4),
      man: false,
      ann: 0,
      d: 0,
      l: 0,
      t: 0,
      cp: i === 0 ? 10 : 5,
      cman: false,
      cm: 0,
      basic: i === 0,
    }));
  }
  const k = KINDS[f.use] || 1;
  const cmp = f.use !== 'إجباري';
  const old = +f.year && +f.year < 2015;
  const R = (n: string, s: number, rate: number, o: Partial<PremiumRow> = {}): PremiumRow => ({
    n,
    on: false,
    sum: s,
    rate,
    man: false,
    ann: 0,
    d: 0,
    l: 0,
    t: 0,
    cp: 5,
    cman: false,
    cm: 0,
    basic: false,
    ...o,
  });
  return [
    R('التأمين الإجباري', sum, 0, { on: !cmp, man: true, ann: 600, cp: 10, basic: true }),
    R('خدمة مساعدة الطريق', 0, 0, { on: cmp, man: true, ann: 150 }),
    R('التأمين التكميلي', sum, +((COVER[f.cover] || 0) * 100 * k).toFixed(4), {
      on: cmp,
      cp: 10,
      basic: true,
      l: old ? 10 : 0,
    }),
    R('شغب واضطرابات', sum, +(0.15 * k).toFixed(4)),
    R('المسؤولية المدنية', 100000, +(0.8 * k).toFixed(4), { on: cmp }),
    R('حوادث شخصية للركاب', 50000, +(0.5 * k).toFixed(4)),
    R('الحوادث الشخصية (السائق)', 50000, +(0.4 * k).toFixed(4)),
    R('الأخطار الطبيعية', sum, +(0.1 * k).toFixed(4)),
    R('هلاك كلي', sum, +(0.2 * k).toFixed(4)),
  ];
}

export function premCompute(st: PremiumRow[], m: number, mc: boolean, mv: number) {
  const k = m / 12;
  const out: PremiumRow[] = [];
  let P = 0;
  let D = 0;
  let L = 0;
  let T = 0;
  let CB = 0;
  let CC = 0;

  st.forEach((r) => {
    if (!r.on) {
      out.push({ ...r, annual: 0, net: 0, tax: 0, comm: 0, due: 0 });
      return;
    }
    const annual = r.man ? r.ann : (r.sum * r.rate) / 100;
    const dd = ((annual * r.d) / 100) * k;
    const ll = ((annual * r.l) / 100) * k;
    const p = annual * k;
    const net = p - dd + ll;
    const tax = (net * r.t) / 100;
    const comm = r.cman ? r.cm || 0 : (net * r.cp) / 100;
    P += p;
    D += dd;
    L += ll;
    T += tax;
    if (r.basic) CB += comm;
    else CC += comm;
    out.push({ ...r, annual, net, tax, comm, due: net + tax });
  });

  const net = P - D + L;
  const due = mc ? mv : net + T;
  const fees: [string, number][] = FEES.map(([n, p, f]) => [
    n,
    due > 0 ? (p ? (due * p) / 100 : f || 0) : 0,
  ]);
  const feesSub = fees.reduce((a, x) => a + x[1], 0);
  const admin = due > 0 ? ISSUE_FEE : 0;

  return {
    rows: out,
    annual: out.reduce((a, r) => a + (r.annual || 0), 0),
    P,
    D,
    L,
    net,
    tax: T,
    due,
    comm: CB + CC,
    commB: CB,
    commC: CC,
    fees,
    feesSub,
    admin,
    total: due + feesSub + admin,
  };
}

function splitCondStr(s: string): { title: string; text: string } {
  const i = s.indexOf(':');
  if (i > 0 && i < 65) return { title: s.slice(0, i).trim(), text: s.slice(i + 1).trim() };
  return { title: 'شرط عام', text: s.trim() };
}

export function getBuiltInConds(delBuiltInConds: string[]): ConditionItem[] {
  const list: ConditionItem[] = [];
  CAR_X.forEach((s, i) => {
    const p = splitCondStr(s);
    list.push({
      id: 'b_cx_' + i,
      custom: false,
      type: 'general',
      cat: 'تأمين السيارات',
      title: p.title,
      text: p.text,
      by: 'شروط المنظومة الأساسية',
    });
  });
  CAR_P.forEach((s, i) => {
    const p = splitCondStr(s);
    list.push({
      id: 'b_cp_' + i,
      custom: false,
      type: 'general',
      cat: 'سيارات - خاص',
      title: p.title,
      text: p.text,
      by: 'شروط المنظومة الأساسية',
    });
  });
  CAR_C.forEach((s, i) => {
    const p = splitCondStr(s);
    list.push({
      id: 'b_cc_' + i,
      custom: false,
      type: 'general',
      cat: 'سيارات - تجاري',
      title: p.title,
      text: p.text,
      by: 'شروط المنظومة الأساسية',
    });
  });
  CAR_S.forEach(([t, x], i) =>
    list.push({
      id: 'b_sp_' + i,
      custom: false,
      type: 'special',
      cat: 'تأمين السيارات',
      title: t,
      text: x,
      by: 'شروط المنظومة الأساسية',
    }),
  );
  Object.entries(GX).forEach(([k, arr]) => {
    arr.forEach((s, i) => {
      const p = splitCondStr(s);
      list.push({
        id: `b_gx_${k}_${i}`,
        custom: false,
        type: 'general',
        cat: 'التأمينات العامة',
        title: `${p.title} (${k})`,
        text: p.text,
        by: 'شروط المنظومة الأساسية',
      });
    });
  });
  return list.filter((x) => !delBuiltInConds.includes(String(x.id)));
}

export function getAllConds(sysConds: ConditionItem[], delBuiltInConds: string[]): ConditionItem[] {
  return [...sysConds.map((x) => ({ ...x, custom: true })), ...getBuiltInConds(delBuiltInConds)];
}

export const noDefEx = (x: string | undefined): string =>
  String(x || '')
    .split('\n')
    .filter((l) => l.trim() && l.trim() !== DEF_EX_MSG.trim())
    .join('\n');

export function defTerms(
  c: PolicyCategory,
  f: Record<string, string>,
  sysConds: ConditionItem[],
  delBuiltInConds: string[],
): string[] {
  const delSet = new Set(delBuiltInConds);
  const base =
    c === 'car'
      ? [
          'تسري الوثيقة على السيارة الموضحة بياناتها خلال مدة التأمين المحددة.',
          'يلتزم المؤمَّن له بإبلاغ الشركة بأي حادث خلال 48 ساعة.',
          `نوع التأمين «${f.use}»${f.cover && f.cover !== '—' ? ` بمستوى تغطية «${f.cover}»` : ''} وفق الشروط العامة والاستثناءات المرفقة.`,
          'لا تسري الوثيقة إذا استُخدمت السيارة في غير الغرض المبيَّن بها.',
          'يحق للشركة إلغاء الوثيقة عند ثبوت تقديم بيانات غير صحيحة.',
        ]
      : [
          'تغطي الوثيقة الأخطار المؤمَّن ضدها فقط خلال مدة التأمين.',
          'يلتزم المؤمَّن له باتخاذ الاحتياطات المعقولة لمنع وقوع الخسارة.',
          'يجب إخطار الشركة فور وقوع أي حادث أو خسارة.',
          'يُحدد التعويض على أساس القيمة الفعلية بما لا يتجاوز مبلغ التأمين.',
          'يحق للشركة إلغاء الوثيقة عند ثبوت تقديم بيانات غير صحيحة.',
        ];
  const allC = getAllConds(sysConds, delBuiltInConds);
  const customAdded = allC
    .filter((x) => x.custom && x.type !== 'exception' && x.type !== 'special')
    .filter(
      (x) =>
        x.cat === 'الكل' ||
        (c === 'car'
          ? x.cat === 'تأمين السيارات' ||
            (f.use === 'خاص' && x.cat === 'سيارات - خاص') ||
            (f.use === 'تجاري' && x.cat === 'سيارات - تجاري') ||
            (f.use === 'إجباري' && x.cat === 'سيارات - إجباري')
          : x.cat === 'التأمينات العامة' || x.cat === `عام - ${f.kind}`),
    )
    .map((x) => x.title + (x.text ? ': ' + x.text : ''));
  const fCX = CAR_X.filter((_, i) => !delSet.has('b_cx_' + i));
  const fCP = CAR_P.filter((_, i) => !delSet.has('b_cp_' + i));
  const fCC = CAR_C.filter((_, i) => !delSet.has('b_cc_' + i));
  const fGX = (GX[f.kind] || []).filter((_, i) => !delSet.has(`b_gx_${f.kind}_${i}`));
  return base.concat(
    c === 'gen' ? fGX : [],
    c === 'car' && f.use !== 'إجباري' ? fCX.concat(f.use === 'خاص' ? fCP : f.use === 'تجاري' ? fCC : []) : [],
    customAdded,
    ['تسري الوثيقة داخل جمهورية مصر العربية ما لم يُنص على غير ذلك.'],
  );
}

export function specialTerms(
  c: PolicyCategory,
  f: Record<string, string>,
  sysConds: ConditionItem[],
  delBuiltInConds: string[],
): string[] {
  const allC = getAllConds(sysConds, delBuiltInConds);
  return allC
    .filter((x) => x.type === 'special')
    .filter(
      (x) =>
        x.cat === 'الكل' ||
        (c === 'car'
          ? x.cat === 'تأمين السيارات' ||
            (f.use === 'خاص' && x.cat === 'سيارات - خاص') ||
            (f.use === 'تجاري' && x.cat === 'سيارات - تجاري') ||
            (f.use === 'إجباري' && x.cat === 'سيارات - إجباري')
          : x.cat === 'التأمينات العامة' || x.cat === `عام - ${f.kind}`),
    )
    .map((x) => x.text || x.title);
}

export const RAK = (t: string): 'QS' | 'SP' | 'XL' | 'FA' =>
  /Quota/i.test(t) ? 'QS' : /Surplus/i.test(t) ? 'SP' : /Excess/i.test(t) ? 'XL' : 'FA';

export const RAN: Record<string, string> = {
  QS: 'Quota Share (حصص نسبية)',
  SP: 'الفائض (Surplus)',
  XL: 'Excess of Loss on Retention',
  FA: 'اختيارية (Facultative)',
};

export const RAT: Record<string, string[]> = {
  P: ['QS', 'SP'],
  N: ['XL'],
  F: ['FA'],
};

export const RAO: Record<string, number> = { QS: 1, SP: 2, XL: 3, FA: 4 };

export const raDept = (d: PolicyRecord): string =>
  d.cur === 'car' ? 'تأمين السيارات' : 'التأمينات العامة';

export const raOk = (a: ReinsuranceTreaty, d: PolicyRecord): boolean =>
  (a.d === 'الكل' || a.d === raDept(d)) && d.f.start >= a.s && d.f.start <= a.e;

export const raLoc = (d: PolicyRecord): string =>
  d.cur === 'car'
    ? [d.f.brand, d.f.model, d.f.plate].filter(Boolean).join(' ') +
      (d.f.chassis ? ' — شاسيه ' + d.f.chassis : '')
    : d.f.place || d.f.item || '—';

export const raItems = (d: PolicyRecord): string[] =>
  d.cur === 'car'
    ? ['رقم الشاسيه: ' + (d.f.chassis || d.f.plate || '—')]
    : ['الشيء المؤمَّن: ' + (d.f.item || d.f.place || '—')];

export const raPrem = (d: PolicyRecord): number => +((d.pm ? d.pm.due : d.c.prem) || 0);

export interface RaCalculatedRow extends Omit<ReinsuranceRow, 'ag'> {
  agCode: string;
  ag?: ReinsuranceTreaty;
  ced: number;
  pct: number;
  prem: number;
  comm: number;
  limit: number;
  msg: string;
}

export function raCalc(g: ReinsuranceGroup, d: PolicyRecord, ris: ReinsuranceTreaty[]) {
  const risks = Math.max(1, Math.floor(+g.risks) || 1);
  const base = (g.basis === 'PML' ? +g.pml : +g.si) || 0;
  const per = base / risks;
  const np = +g.np || 0;
  let rem = per;
  let cSI = 0;
  let cPr = 0;
  let cm = 0;
  const rows: RaCalculatedRow[] = [];

  g.rows.forEach((r) => {
    const ag = ris.find((x) => x.no === r.ag);
    const m: string[] = [];
    let ced = 0;
    let prem = 0;
    let limit = 0;
    let comm = 0;
    if (!ag && !r.custom) {
      m.push('الاتفاقية غير موجودة');
    } else if (ag) {
      if (!raOk(ag, d)) m.push('الاتفاقية خارج القسم أو فترة السريان');
      const cap = +ag.l > 0 ? +ag.l : Infinity;
      limit = +ag.l || 0;
      if (r.k === 'XL') {
        prem = +r.prem || 0;
      } else {
        const man = g.man || r.man;
        let w: number;
        if (man) w = (per * (+(r.pct ?? 0) || 0)) / 100;
        else if (r.k === 'SP') w = Math.max(rem - (+ag.k || 0), 0);
        else w = (per * (r.pct != null ? +r.pct : +ag.c)) / 100;
        ced = Math.min(w, cap, rem);
        if (w > cap) m.push('بلغ حد الاتفاقية');
        if (w > rem + 1e-6) m.push('تجاوز 100% — تم تقليص الإسناد');
        if (r.k === 'SP' && !man && rem <= (+ag.k || 0)) {
          m.push('الخطر ضمن حد الاحتفاظ — لا إسناد');
        }
        prem = per > 0 ? (np * ced) / per : 0;
        rem -= ced;
      }
      comm = r.k !== 'XL' ? (prem * (+ag.m || 0)) / 100 : 0;
    } else {
      const customLimit = +(r.limit ?? 0) || 0;
      const cap = customLimit > 0 ? customLimit : Infinity;
      limit = customLimit;
      if (r.k === 'XL') {
        prem = +r.prem || 0;
      } else {
        const w = (per * (+(r.pct ?? 0) || 0)) / 100;
        ced = Math.min(w, cap, rem);
        if (w > cap) m.push('بلغ حد الاتفاقية');
        if (w > rem + 1e-6) m.push('تجاوز 100% — تم تقليص الإسناد');
        prem = per > 0 ? (np * ced) / per : 0;
        rem -= ced;
      }
      comm = r.k !== 'XL' ? (prem * (+(r.commPct ?? 0) || 0)) / 100 : 0;
    }
    cSI += ced * risks;
    cPr += prem;
    cm += comm;
    rows.push({
      ...r,
      agCode: r.ag,
      ag,
      ced: ced * risks,
      pct: per > 0 ? (ced / per) * 100 : 0,
      prem,
      comm,
      limit,
      msg: m.join('، '),
    });
  });

  return {
    risks,
    base,
    per,
    np,
    rows,
    cSI,
    retSI: base - cSI,
    retPct: base > 0 ? 100 - (cSI / base) * 100 : 100,
    cPr,
    cm,
    net: cPr - cm,
  };
}
