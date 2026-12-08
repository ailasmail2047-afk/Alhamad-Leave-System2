import type { ClaimRecord, EndorsementRecord, PolicyRecord, Producer } from './types';
import { premCompute } from './calculations';
import { ET, FEES } from './constants';
import { fmtDateSlash, today } from './storage';

const crcT = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

const crc32 = (u: Uint8Array): number => {
  let c = 0xffffffff;
  for (let i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function zipStore(files: { name: string; data: string | Uint8Array }[]): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const cd: Uint8Array[] = [];
  const u16 = (n: number) => [n & 255, (n >> 8) & 255];
  const u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  let off = 0;
  files.forEach((f) => {
    const name = enc.encode(f.name);
    const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const lh = Uint8Array.from([
      0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21),
      ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0),
    ]);
    parts.push(lh, name, data);
    cd.push(
      Uint8Array.from([
        0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21),
        ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0),
        ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off),
      ]),
      name,
    );
    off += lh.length + name.length + data.length;
  });
  const cdl = cd.reduce((n, x) => n + x.length, 0);
  const end = Uint8Array.from([
    0x50, 0x4b, 5, 6, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length),
    ...u32(cdl), ...u32(off), ...u16(0),
  ]);
  const all = [...parts, ...cd, end];
  const out = new Uint8Array(all.reduce((n, x) => n + x.length, 0));
  let p = 0;
  all.forEach((x) => {
    out.set(x, p);
    p += x.length;
  });
  return out;
}

const xe = (v: unknown): string =>
  String(v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const xcol = (i: number): string => {
  let s = '';
  let idx = i + 1;
  while (idx > 0) {
    const m = (idx - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    idx = Math.floor((idx - 1) / 26);
  }
  return s;
};

export interface XlsxCell {
  v: string | number;
  kind?: 'currency' | 'fx4' | 'pct' | 'int' | 'text';
}

export type XlsxRowCell = string | number | XlsxCell;

export interface XlsxSheet {
  name: string;
  rows: XlsxRowCell[][];
  bannerRows?: number;
  headerRow?: number; // 1-indexed
  autoFilter?: boolean;
}

function unwrapCell(c: XlsxRowCell): { v: string | number; kind?: XlsxCell['kind'] } {
  if (c !== null && typeof c === 'object' && 'v' in c) return c;
  return { v: c };
}

export function xlsxBytes(sheets: XlsxSheet[]): Uint8Array {
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';

  // Style indices in xl/styles.xml:
  // 0 = default text
  // 1 = table header (bold, gray/slate fill, thin borders, wrap)
  // 2 = currency #,##0.00;(#,##0.00);0.00 (no border)
  // 3 = banner row (bold, light gray fill, bottom border)
  // 4 = data text (thin border, wrap)
  // 5 = data currency #,##0.00;(#,##0.00);0.00 (thin border)
  // 6 = data fx4 0.0000 (thin border)
  // 7 = data pct 0.00% (thin border)
  // 8 = data int #,##0 (thin border)

  const sx = (sh: XlsxSheet) => {
    const headerRow1 = sh.headerRow ?? 1;
    const bannerRows = sh.bannerRows ?? 0;
    const w: number[] = [];
    let maxCols = 1;

    sh.rows.forEach((r, ri) => {
      if (r.length > maxCols) maxCols = r.length;
      if (ri < bannerRows) return; // don't bloat column A width from banner title
      r.forEach((raw, i) => {
        const { v, kind } = unwrapCell(raw);
        const len = String(v == null ? '' : v).length;
        const minW = kind === 'currency' ? 16 : kind === 'fx4' || kind === 'pct' ? 13 : 12;
        w[i] = Math.min(46, Math.max(w[i] || minW, len + 5));
      });
    });

    const rows = sh.rows
      .map((r, ri) => {
        const rowNum = ri + 1;
        const isBanner = ri < bannerRows;
        const isHeader = rowNum === headerRow1;
        const hasTableGrid = headerRow1 > 1;

        return (
          `<row r="${rowNum}">` +
          r
            .map((raw, ci) => {
              const ref = xcol(ci) + rowNum;
              const { v, kind } = unwrapCell(raw);

              if (isBanner) {
                return `<c r="${ref}" t="inlineStr" s="3"><is><t xml:space="preserve">${xe(v == null ? '' : v)}</t></is></c>`;
              }
              if (isHeader) {
                if (typeof v === 'number' && isFinite(v)) {
                  return `<c r="${ref}" s="1"><v>${v}</v></c>`;
                }
                return `<c r="${ref}" t="inlineStr" s="1"><is><t xml:space="preserve">${xe(v == null ? '' : v)}</t></is></c>`;
              }
              if (typeof v === 'number' && isFinite(v)) {
                let sIdx = hasTableGrid ? 5 : 2;
                if (kind === 'fx4') sIdx = 6;
                else if (kind === 'pct') sIdx = 7;
                else if (kind === 'int') sIdx = 8;
                return `<c r="${ref}" s="${sIdx}"><v>${v}</v></c>`;
              }
              return `<c r="${ref}" t="inlineStr" s="${hasTableGrid ? 4 : 0}"><is><t xml:space="preserve">${xe(v == null ? '' : v)}</t></is></c>`;
            })
            .join('') +
          '</row>'
        );
      })
      .join('');

    const colsXml = Array.from({ length: maxCols }, (_, i) => {
      const width = w[i] || 15;
      return `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`;
    }).join('');

    const freezeXml =
      headerRow1 > 0
        ? `<pane ySplit="${headerRow1}" topLeftCell="A${headerRow1 + 1}" activePane="bottomLeft" state="frozen"/>`
        : '';

    const autoFilterXml =
      sh.autoFilter && sh.rows.length >= headerRow1
        ? `<autoFilter ref="A${headerRow1}:${xcol(maxCols - 1)}${sh.rows.length}"/>`
        : '';

    return (
      H +
      `<worksheet ${NS}><sheetViews><sheetView rightToLeft="1" workbookViewId="0">${freezeXml}</sheetView></sheetViews><cols>${colsXml}</cols><sheetData>${rows}</sheetData>${autoFilterXml}</worksheet>`
    );
  };

  const names = sheets.map(
    (x, i) => xe(String(x.name).replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31) || 'Sheet' + (i + 1)),
  );

  const stylesXml =
    H +
    `<styleSheet ${NS}>` +
    `<numFmts count="4">` +
    `<numFmt numFmtId="164" formatCode="#,##0.00;(#,##0.00);0.00"/>` +
    `<numFmt numFmtId="165" formatCode="0.0000"/>` +
    `<numFmt numFmtId="166" formatCode="0.00%"/>` +
    `<numFmt numFmtId="167" formatCode="#,##0;(#,##0);0"/>` +
    `</numFmts>` +
    `<fonts count="2">` +
    `<font><sz val="11"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><name val="Calibri"/></font>` +
    `</fonts>` +
    `<fills count="4">` +
    `<fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFD9D9D9"/><bgColor indexed="64"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/><bgColor indexed="64"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="3">` +
    `<border><left/><right/><top/><bottom/><diagonal/></border>` +
    `<border><left style="thin"><color rgb="FF94A3B8"/></left><right style="thin"><color rgb="FF94A3B8"/></right><top style="thin"><color rgb="FF94A3B8"/></top><bottom style="thin"><color rgb="FF94A3B8"/></bottom><diagonal/></border>` +
    `<border><bottom style="thin"><color rgb="FFCBD5E1"/></bottom></border>` +
    `</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="9">` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>` +
    `<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
    `<xf numFmtId="0" fontId="1" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>` +
    `<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>` +
    `<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>` +
    `<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>` +
    `<xf numFmtId="167" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>` +
    `</cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`;

  const files = [
    {
      name: '[Content_Types].xml',
      data:
        H +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        sheets
          .map(
            (_, i) =>
              `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
          )
          .join('') +
        `</Types>`,
    },
    {
      name: '_rels/.rels',
      data:
        H +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      data:
        H +
        `<workbook ${NS} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>` +
        names.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
        `</sheets></workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data:
        H +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        sheets
          .map(
            (_, i) =>
              `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
          )
          .join('') +
        `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    {
      name: 'xl/styles.xml',
      data: stylesXml,
    },
  ].concat(sheets.map((x, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sx(x) })));
  return zipStore(files);
}

export function dlXlsx(name: string, sheets: XlsxSheet[]): void {
  const bytes = xlsxBytes(sheets);
  const url = URL.createObjectURL(
    new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}-${today()}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function dlXlsxZip(name: string, sheets: XlsxSheet[]): void {
  const stamp = today();
  const xlsxData = xlsxBytes(sheets);
  const zipBytes = zipStore([{ name: `${name}-${stamp}.xlsx`, data: xlsxData }]);
  const url = URL.createObjectURL(
    new Blob([zipBytes.buffer as ArrayBuffer], {
      type: 'application/zip',
    }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}-${stamp}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export const dStatus = (d: PolicyRecord): string =>
  d.closed ? 'ملغاة' : d.end >= today() ? 'سارية' : 'منتهية';

const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function enMonthYear(d: string): string {
  const m = /^(\d{4})-(\d{2})/.exec((d || '').trim());
  if (!m) return '';
  const mo = parseInt(m[2], 10);
  if (mo < 1 || mo > 12) return '';
  return `${EN_MONTHS[mo - 1]} ${m[1]}`;
}

export interface DocSheetsOptions {
  ends?: EndorsementRecord[];
  prods?: Producer[];
  from?: string;
  to?: string;
  allDocs?: PolicyRecord[];
}

function resolveCommission(
  prodStr: string | undefined,
  netPrem: number,
  prods: Producer[],
  pmComm = 0,
): { pct: number; amt: number } {
  const m = /^(\d+)\s*—\s*/.exec(prodStr || '');
  const p = m
    ? prods.find((x) => String(x.code) === m[1])
    : prods.find((x) => x.name === (prodStr || '').trim());
  if (p && p.comm > 0) {
    const pct = p.comm / 100;
    return { pct, amt: +(netPrem * pct).toFixed(2) };
  }
  if (pmComm && netPrem) {
    const sign = netPrem < 0 ? -1 : 1;
    const amt = sign * Math.abs(pmComm);
    return { pct: Math.abs(pmComm / netPrem), amt };
  }
  return { pct: 0, amt: 0 };
}

function splitEndFees(amt: number, feesTotal: number): Record<string, number> {
  const map: Record<string, number> = {
    'نصف الدمغة النسبية': 0,
    'ضريبة الدمغة النوعية': 0,
    'رسوم الإشراف والرقابة': 0,
    'مقابل اعتماد ومراجعة': 0,
    'اشتراك ضمان حملة الوثائق': 0,
    'رسوم صندوق تكريم الشهداء': 0,
    admin: 0,
  };
  if (!feesTotal) return map;
  const sign = feesTotal < 0 ? -1 : 1;
  const absFees = Math.abs(feesTotal);
  const absAmt = Math.abs(amt);
  if (!absAmt) {
    map.admin = feesTotal;
    return map;
  }
  let assigned = 0;
  FEES.forEach(([name, pct, fixed]) => {
    const est = pct ? +((absAmt * pct) / 100).toFixed(2) : fixed || 0;
    const val = Math.min(est, Math.max(0, +(absFees - assigned).toFixed(2)));
    map[name] = sign * val;
    assigned = +(assigned + val).toFixed(2);
  });
  map.admin = +(sign * Math.max(0, +(absFees - assigned).toFixed(2))).toFixed(2);
  return map;
}

export function docSheets(l: PolicyRecord[], opts: DocSheetsOptions = {}): XlsxSheet[] {
  const { ends = [], prods = [], from = '', to = '', allDocs = l } = opts;

  const header: XlsxRowCell[] = [
    'الفرع',
    'فرع التأمين',
    'نوع الوثيقة',
    'رقم الوثيقة',
    'رقم الملحق',
    'رقم التجديد',
    'نوع الحركة',
    'اسم المشترك',
    'اسم المستفيد',
    'اسم الحائز',
    'تاريخ الاصدار',
    'تاريخ البدء',
    'تاريخ الانتهاء',
    'مبلغ التأمين',
    'العملة',
    'إضافات',
    'خصومات',
    'الإشتراك الأساسى',
    'صافي القسط',
    'نصف الدمغة النسبية',
    'الضريبة النوعية',
    'إشراف و رقابة',
    'رسوم مراجعة واعتماد',
    'صندوق حملة الوثائق',
    'Martyrs Honour Funds Fees',
    'مصاريف الاصدار',
    'إجمالي القسط قبل الارباح التكافلية',
    'خصم الارباح التكافلية',
    'المطلوب سداده',
    'حالة إنتاجية',
    'المجموعة',
    'شهر الاصدار',
    'سعر التحويل',
    'صافي القسط مقوم جم',
    'اجمالى القسط مقوم جم',
    'نسبة العمولة',
    'قيمة العمولة بالعملة الاصلية',
    'قيمة العمولة مقومه بالجنيه المصري',
    'Created by',
    'Notes',
    'Endorsement Notes',
    'الماركة',
    'الطراز',
  ];

  const padBanner = (text: string): XlsxRowCell[] => [
    text,
    ...Array(header.length - 1).fill(''),
  ];

  const fromLbl = from ? fmtDateSlash(from) : 'البداية';
  const toLbl = to ? fmtDateSlash(to) : fmtDateSlash(today());

  const banner: XlsxRowCell[][] = [
    padBanner('حافظة الإصدارات والملاحق - إكسل - حسب تاريخ الإصدار'),
    padBanner('الفرع : الرئيسي'),
    padBanner('الإدارة : ALL'),
    padBanner(`من تاريخ  ${fromLbl}  إلى تاريخ  ${toLbl}`),
  ];

  const cur = (v: number): XlsxCell => ({ v: +Number(v || 0).toFixed(2), kind: 'currency' });
  const fx4 = (v: number): XlsxCell => ({ v: +Number(v || 0).toFixed(4), kind: 'fx4' });
  const pctCell = (v: number): XlsxCell => ({ v: Number(v || 0), kind: 'pct' });
  const intCell = (v: number): XlsxCell => ({ v: Math.trunc(Number(v || 0)), kind: 'int' });

  const policyRows: XlsxRowCell[][] = l.map((d) => {
    const feeMap: Record<string, number> = {
      'نصف الدمغة النسبية': 0,
      'ضريبة الدمغة النوعية': 0,
      'رسوم الإشراف والرقابة': 0,
      'مقابل اعتماد ومراجعة': 0,
      'اشتراك ضمان حملة الوثائق': 0,
      'رسوم صندوق تكريم الشهداء': 0,
    };
    let adds = 0;
    let discs = 0;
    let basicSub = +d.c.prem || 0;
    let netPrem = +d.c.prem || 0;
    let adminFee = +d.c.fee || 0;
    let totalDue = +d.c.tot || 0;
    let pmComm = 0;

    if (d.pm) {
      const comp = premCompute(d.pm.rows, +d.f.months || 12, d.pm.mc, d.pm.mv);
      adds = comp.L;
      discs = comp.D;
      basicSub = comp.P;
      netPrem = d.pm.due;
      pmComm = comp.comm;
      d.pm.fees.forEach(([fn, fv]) => {
        if (fn in feeMap) feeMap[fn] = +fv || 0;
      });
      adminFee = +(d.pm.admin ?? 0) + +(d.pm.renFee ?? 0);
      totalDue = +d.pm.total || 0;
    } else {
      feeMap['نصف الدمغة النسبية'] = +d.c.stamp || 0;
      feeMap['رسوم الإشراف والرقابة'] = +d.c.sup || 0;
    }

    const comm = resolveCommission(d.f.prod, netPrem, prods, pmComm);

    return [
      d.f.gov || 'الرئيسي',
      d.cur === 'car' ? 'سيارات' : d.f.kind,
      d.cur === 'car' ? `وثيقة تأمين السيارات (${d.f.use})` : `وثيقة تأمين ${d.f.kind}`,
      d.no,
      intCell(0),
      intCell(d.renewals || 0),
      d.renewedFrom ? 'تجديد وثيقة' : 'وثيقة جديدة',
      d.f.name,
      d.f.bene || '',
      d.f.insured || '',
      fmtDateSlash(d.date),
      fmtDateSlash(d.f.start),
      fmtDateSlash(d.end),
      cur(+d.f.sum || 0),
      'جنيه مصري',
      cur(adds),
      cur(discs),
      cur(basicSub),
      cur(netPrem),
      cur(feeMap['نصف الدمغة النسبية']),
      cur(feeMap['ضريبة الدمغة النوعية']),
      cur(feeMap['رسوم الإشراف والرقابة']),
      cur(feeMap['مقابل اعتماد ومراجعة']),
      cur(feeMap['اشتراك ضمان حملة الوثائق']),
      cur(feeMap['رسوم صندوق تكريم الشهداء']),
      cur(adminFee),
      cur(totalDue),
      cur(0),
      cur(totalDue),
      d.f.prod || 'مباشر',
      d.f.ptype || '',
      enMonthYear(d.date),
      fx4(1),
      cur(netPrem),
      cur(totalDue),
      pctCell(comm.pct),
      cur(comm.amt),
      cur(comm.amt),
      d.by || '',
      d.cs || '',
      '',
      d.cur === 'car' ? d.f.brand || '' : '',
      d.cur === 'car' ? d.f.model || '' : '',
    ];
  });

  // Include Endorsements in the same issue date window [from, to]
  const aDate = from || '0000-00-00';
  const bDate = to || '9999-99-99';
  const filteredEnds = ends.filter((e) => e.date >= aDate && e.date <= bDate);

  const endRows: XlsxRowCell[][] = filteredEnds.map((e, idx) => {
    const parent = allDocs.find((d) => d.no === e.pno);
    const f = parent?.f || ({} as Record<string, string>);
    const endSeqMatch = /(\d+)$/.exec(e.no);
    const endNum = endSeqMatch ? parseInt(endSeqMatch[1], 10) : idx + 1;
    const amt = +e.amt || 0;
    const feesTotal = +e.fees || 0;
    const totalDue = +(amt + feesTotal).toFixed(2);
    const fMap = splitEndFees(amt, feesTotal);
    const comm = resolveCommission(f.prod, amt, prods, 0);

    return [
      f.gov || 'الرئيسي',
      e.cur === 'car' ? 'سيارات' : f.kind || 'تأمينات عامة',
      e.cur === 'car' ? `وثيقة تأمين السيارات (${f.use || ''})` : `وثيقة تأمين ${f.kind || 'عام'}`,
      e.pno,
      intCell(endNum),
      intCell(parent?.renewals || 0),
      ET[e.type] || e.type,
      e.client || f.name || '',
      f.bene || '',
      f.insured || '',
      fmtDateSlash(e.date),
      fmtDateSlash(e.eff || f.start),
      fmtDateSlash(String(e.data?.newEnd || parent?.end || '')),
      cur(+(e.data?.sum ?? f.sum) || 0),
      'جنيه مصري',
      cur(0),
      cur(0),
      cur(amt),
      cur(amt),
      cur(fMap['نصف الدمغة النسبية']),
      cur(fMap['ضريبة الدمغة النوعية']),
      cur(fMap['رسوم الإشراف والرقابة']),
      cur(fMap['مقابل اعتماد ومراجعة']),
      cur(fMap['اشتراك ضمان حملة الوثائق']),
      cur(fMap['رسوم صندوق تكريم الشهداء']),
      cur(fMap.admin),
      cur(totalDue),
      cur(0),
      cur(totalDue),
      f.prod || 'مباشر',
      f.ptype || '',
      enMonthYear(e.date),
      fx4(1),
      cur(amt),
      cur(totalDue),
      pctCell(comm.pct),
      cur(comm.amt),
      cur(comm.amt),
      e.by || '',
      e.no,
      e.notes || '',
      e.cur === 'car' ? f.brand || '' : '',
      e.cur === 'car' ? f.model || '' : '',
    ];
  });

  const det: XlsxRowCell[][] = [...banner, header, ...policyRows, ...endRows];

  const grp = (t: string, fn: (d: PolicyRecord) => string): XlsxRowCell[][] => {
    const m: Record<string, { n: number; t: number }> = {};
    l.forEach((d) => {
      const k = fn(d);
      m[k] = m[k] || { n: 0, t: 0 };
      m[k].n++;
      m[k].t += +d.c.tot || 0;
    });
    return Object.entries(m).map(([k, x]) => [t, k, x.n, x.t]);
  };
  const sum: XlsxRowCell[][] = [
    ['التصنيف', 'البند', 'العدد', 'الإجمالي (ج.م)'],
    ...grp('حسب النوع', (d) => (d.cur === 'car' ? 'تأمين السيارات' : 'عام — ' + d.f.kind)),
    ...grp('حسب المُصدِر', (d) => d.by),
    ...grp('حسب الشهر', (d) => d.date.slice(0, 7)),
    ...grp('حسب المنتج', (d) => d.f.prod || 'مباشر'),
    ...grp('حسب الحالة', dStatus),
  ];

  return [
    {
      name: 'حافظة الإصدارات والملاحق',
      rows: det,
      bannerRows: banner.length,
      headerRow: banner.length + 1,
      autoFilter: true,
    },
    { name: 'الملخص', rows: sum },
  ];
}

export function crepSheets(l: ClaimRecord[]): XlsxSheet[] {
  const ok = (c: ClaimRecord) => c.st === 'معتمدة' || c.st === 'مدفوعة';
  const detHeader: XlsxRowCell[][] = [
    ['رقم المطالبة', 'رقم الوثيقة', 'العميل', 'القسم', 'نوع التعويض', 'تاريخ الحادث', 'تاريخ الإبلاغ', 'المبلغ المطالب به (ج.م)', 'المبلغ المعتمد (ج.م)', 'الحالة', 'المُسجِّل'],
  ];
  const det: XlsxRowCell[][] = detHeader.concat(
    l.map((c) => [
      c.no,
      c.pno,
      c.client,
      c.cur === 'car' ? 'سيارات' : 'تأمينات عامة',
      c.type,
      c.ad,
      c.rd || '',
      +c.am || 0,
      ok(c) ? +c.ap || 0 : 0,
      c.st,
      c.by,
    ]),
  );
  const grp = (t: string, fn: (c: ClaimRecord) => string): XlsxRowCell[][] => {
    const m: Record<string, { n: number; a: number; p: number }> = {};
    l.forEach((c) => {
      const k = fn(c);
      m[k] = m[k] || { n: 0, a: 0, p: 0 };
      m[k].n++;
      m[k].a += +c.am || 0;
      m[k].p += ok(c) ? +c.ap || 0 : 0;
    });
    return Object.entries(m).map(([k, x]) => [t, k, x.n, x.a, x.p]);
  };
  const sum: XlsxRowCell[][] = [
    ['التصنيف', 'البند', 'العدد', 'المطالب به (ج.م)', 'المعتمد (ج.م)'],
    ...grp('حسب الحالة', (c) => c.st),
    ...grp('حسب نوع التعويض', (c) => c.type),
    ...grp('حسب القسم', (c) => (c.cur === 'car' ? 'تأمين السيارات' : 'التأمينات العامة')),
    ...grp('حسب المُسجِّل', (c) => c.by),
  ];
  return [
    { name: 'الملخص', rows: sum },
    { name: 'المطالبات', rows: det },
  ];
}
