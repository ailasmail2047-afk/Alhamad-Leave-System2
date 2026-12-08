import React, { useMemo, useState } from 'react';
import { Printer, Download, FileArchive, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ET, PRT_REPORTS } from '../lib/constants';
import { fmt, today } from '../lib/storage';
import { dlXlsx, dlXlsxZip, docSheets } from '../lib/xlsx';
import { PolicyDocumentView } from '../components/PolicyDocumentView';
import { EndorsementDocumentView } from '../components/EndorsementDocumentView';

export const PrintCenterPage: React.FC = () => {
  const { myDocs, ends, prods, ris, isAdmin, me } = useApp();

  const visibleDocs = myDocs();
  const facAgs = useMemo(() => ris.filter((r) => /Facultative|اختيارية/.test(r.t)), [ris]);

  const [selKey, setSelKey] = useState<string | null>(null);
  const [pno, setPno] = useState('');
  const [eno, setEno] = useState('');
  const [who, setWho] = useState<'المشترك' | 'المنتج'>('المشترك');
  const [refEnd, setRefEnd] = useState('');
  const [agNo, setAgNo] = useState('');
  const [d1, setD1] = useState('');
  const [d2, setD2] = useState('');
  const [err, setErr] = useState('');
  const [previewActive, setPreviewActive] = useState(false);

  const selectedDoc = visibleDocs.find((d) => d.no === pno.trim());
  const selectedEnd = ends.find((x) => x.no === eno.trim());

  const handleSelectReport = (k: string) => {
    setSelKey(k);
    setPno('');
    setEno('');
    setRefEnd('');
    setAgNo(facAgs[0]?.no || '');
    setErr('');
    setPreviewActive(false);
  };

  const need = useMemo(() => {
    const map: Record<string, string[]> = {
      A: ['p', 'c'],
      C: ['en'],
      E: ['p', 'c', 'who', 'ref'],
      G: ['p', 'c', 'ag'],
      H: ['p', 'c', 'ag'],
      D: ['d1', 'd2'],
    };
    return selKey ? map[selKey] || [] : [];
  }, [selKey]);

  // Validation for preview
  const previewValidationError = useMemo(() => {
    if (!selKey) return 'اختر تقريرًا من القائمة';
    if (selKey === 'A') return selectedDoc ? '' : 'اختر رقم وثيقة صحيح';
    if (selKey === 'C') return selectedEnd ? '' : 'اختر رقم ملحق صحيح';
    if (selKey === 'D') return '';
    if (!selectedDoc) return 'اختر رقم وثيقة صحيح';
    if (selKey === 'E') {
      const e = refEnd ? ends.find((x) => x.no === refEnd) : null;
      if (who === 'المشترك') {
        if (e && !e.amt) return 'هذا الملحق لا يترتب عليه أثر مالي';
      } else {
        const prodStr = selectedDoc.f.prod || '';
        if (!prodStr || prodStr === 'مباشر') return 'الوثيقة مباشرة بدون منتج — لا يوجد إشعار عمولة';
        const m = /^(\d+) — /.exec(prodStr);
        const P = m ? prods.find((x) => String(x.code) === m[1]) : null;
        if (!e && !(P && P.comm > 0) && !selectedDoc.pm) {
          return 'لا توجد نسبة عمولة للمنتج ولا تفاصيل تغطيات في هذه الوثيقة';
        }
        if (e && (!e.amt || !(P && P.comm > 0))) {
          return 'لا توجد عمولة على هذا الملحق (لا أثر مالي أو لا توجد نسبة عمولة للمنتج)';
        }
      }
      return '';
    }
    if (selKey === 'G' || selKey === 'H') {
      return ris.some((x) => x.no === agNo) ? '' : 'اختر اتفاقية إعادة تأمين اختيارية';
    }
    return '';
  }, [selKey, selectedDoc, selectedEnd, who, refEnd, ends, prods, ris, agNo]);

  const handlePreview = () => {
    if (previewValidationError) {
      setErr(previewValidationError);
      setPreviewActive(false);
      return false;
    }
    setErr('');
    setPreviewActive(true);
    return true;
  };

  const distDocs = useMemo(() => {
    const a = d1 || '0000-00-00';
    const b = d2 || '9999-99-99';
    return visibleDocs.filter((d) => d.date >= a && d.date <= b);
  }, [visibleDocs, d1, d2]);

  const renderPreviewContent = () => {
    if (!previewActive || !selKey) return null;

    if (selKey === 'A' && selectedDoc) {
      return <PolicyDocumentView policy={selectedDoc} showActions={false} />;
    }

    if (selKey === 'C' && selectedEnd) {
      return (
        <EndorsementDocumentView
          endorsement={selectedEnd}
          policy={visibleDocs.find((x) => x.no === selectedEnd.pno)}
          showPrintButton={false}
        />
      );
    }

    if (selKey === 'D') {
      const grp = (fn: (d: (typeof distDocs)[number]) => string) => {
        const m: Record<string, { n: number; t: number }> = {};
        distDocs.forEach((d) => {
          const x = fn(d);
          m[x] = m[x] || { n: 0, t: 0 };
          m[x].n++;
          m[x].t += d.c.tot;
        });
        return Object.entries(m);
      };
      const renderTbl = (h: string, g: [string, { n: number; t: number }][]) => (
        <div className="mt-4">
          <h4 className="font-bold text-[#0f4c81] mb-1.5">{h}</h4>
          <table>
            <thead>
              <tr>
                <th>البند</th>
                <th>عدد الوثائق</th>
                <th>إجمالي الأقساط</th>
              </tr>
            </thead>
            <tbody>
              {g.length ? (
                g.map(([x, v]) => (
                  <tr key={x}>
                    <td>{x}</td>
                    <td className="tabular-nums">{v.n}</td>
                    <td className="tabular-nums">{fmt(v.t)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3}>لا توجد بيانات</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      );

      return (
        <div className="print-doc">
          <div className="text-center font-bold text-lg text-[#0f4c81]">الحمد للتأمين العام</div>
          <h3 className="text-center text-xl font-bold text-[#0f4c81]">
            Policy Distribution Report — تقرير توزيع الوثائق
          </h3>
          <div className="text-center text-sm text-slate-600 mb-3">
            التاريخ: {today()} &nbsp;|&nbsp; أعدّه: {me?.n}
          </div>
          <p className="text-sm">
            الفترة: {d1 || 'البداية'} إلى {d2 || 'اليوم'} — عدد الوثائق: {distDocs.length} — إجمالي الأقساط:{' '}
            {fmt(distDocs.reduce((n, d) => n + d.c.tot, 0))}
          </p>
          {renderTbl('حسب نوع الوثيقة', grp((d) => (d.cur === 'car' ? `سيارات — ${d.f.use}` : `عام — ${d.f.kind}`)))}
          {renderTbl('حسب المنتج', grp((d) => d.f.prod || 'مباشر'))}
          {renderTbl('حسب حالة الوثيقة', grp((d) => (d.closed ? 'ملغاة' : d.end >= today() ? 'سارية' : 'منتهية')))}
          {renderTbl('حسب المُصدِر', grp((d) => d.by))}
        </div>
      );
    }

    if (selKey === 'E' && selectedDoc) {
      const f = selectedDoc.f;
      const e = refEnd ? ends.find((x) => x.no === refEnd) : null;
      let docTitle = '';
      let docNo = '';
      let rows: [string, number][] = [];
      let total = 0;
      let totalLabel = '';

      if (who === 'المشترك') {
        if (!e) {
          docTitle = 'إشعار مدين — للمشترك';
          docNo = 'DN-' + selectedDoc.no;
          const p = selectedDoc.pm;
          rows = p
            ? [['القسط المستحق', p.due], ...p.fees.filter((x) => x[1] > 0), ['مصاريف الإصدار', p.admin]]
            : [
                ['القسط', selectedDoc.c.prem],
                ['الرسوم والدمغات', Math.max(0, selectedDoc.c.tot - selectedDoc.c.prem - (selectedDoc.c.fee || 0))],
                ['مصاريف الإصدار', selectedDoc.c.fee || 0],
              ];
          total = selectedDoc.c.tot;
          totalLabel = 'الإجمالي المستحق على المشترك';
        } else if (e.amt > 0) {
          docTitle = 'إشعار مدين — للمشترك (ملحق)';
          docNo = 'DN-' + e.no;
          rows = [
            ['قسط الملحق', e.amt],
            ['الرسوم والدمغات', e.fees],
          ];
          total = e.amt + e.fees;
          totalLabel = 'الإجمالي المستحق على المشترك';
        } else {
          docTitle = 'إشعار دائن — للمشترك (قسط مسترد)';
          docNo = 'CN-' + e.no;
          rows = [['القسط المسترد', -e.amt]];
          total = -e.amt;
          totalLabel = 'المبلغ المستحق للمشترك';
        }
      } else {
        const m = /^(\d+) — /.exec(f.prod || '');
        const P = m ? prods.find((x) => String(x.code) === m[1]) : null;
        if (!e) {
          docTitle = 'إشعار دائن — عمولة المنتج';
          docNo = 'CN-' + selectedDoc.no;
          if (P && P.comm > 0) {
            const b = (selectedDoc.pm ? selectedDoc.pm.due : selectedDoc.c.prem) || 0;
            rows = [[`عمولة المنتج ${P.comm}% على القسط ${fmt(b)}`, (b * P.comm) / 100]];
            total = (b * P.comm) / 100;
          } else if (selectedDoc.pm) {
            rows = selectedDoc.pm.rows
              .filter((x) => x.on)
              .map((x) => [
                `${x.n} (${x.cman ? 'يدوي' : `${x.cp}%`})`,
                x.cman ? x.cm || 0 : ((x.net || 0) * (x.cp || 0)) / 100,
              ]);
            total = rows.reduce((n, x) => n + x[1], 0);
          }
          totalLabel = 'إجمالي العمولة المستحقة للمنتج';
        } else if (P && P.comm > 0) {
          const c = (Math.abs(e.amt) * P.comm) / 100;
          const cr = e.amt > 0;
          docTitle = cr ? 'إشعار دائن — عمولة المنتج (ملحق)' : 'إشعار مدين — استرداد عمولة المنتج (ملحق)';
          docNo = (cr ? 'CN-' : 'DN-') + e.no;
          rows = [[`عمولة ${P.comm}% على ${fmt(Math.abs(e.amt))}`, c]];
          total = c;
          totalLabel = cr ? 'العمولة المستحقة للمنتج' : 'العمولة المستردة من المنتج';
        }
      }

      return (
        <div className="print-doc space-y-4">
          <div className="text-center font-bold text-lg text-[#0f4c81]">الحمد للتأمين العام</div>
          <h3 className="text-center text-xl font-bold text-[#0f4c81]">{docTitle}</h3>
          <div className="text-center text-sm text-slate-600">
            رقم: {docNo} &nbsp;|&nbsp; التاريخ: {today()} &nbsp;|&nbsp; أعدّه: {me?.n}
          </div>
          <table>
            <tbody>
              <tr>
                <th>{who === 'المشترك' ? 'المشترك' : 'المنتج'}</th>
                <td>{who === 'المشترك' ? f.name : f.prod}</td>
                <th>رقم الوثيقة</th>
                <td className="font-mono">{selectedDoc.no}</td>
              </tr>
              <tr>
                <th>{who === 'المشترك' ? 'نوع التأمين' : 'المشترك'}</th>
                <td>{who === 'المشترك' ? (selectedDoc.cur === 'car' ? `سيارات — ${f.use}` : `عام — ${f.kind}`) : f.name}</td>
                <th>مدة الوثيقة</th>
                <td className="font-mono">
                  {f.start} ← {selectedDoc.end}
                </td>
              </tr>
              {e && (
                <tr>
                  <th>الملحق</th>
                  <td colSpan={3}>
                    {ET[e.type]} — {e.no}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <table>
            <thead>
              <tr>
                <th>البيان</th>
                <th>المبلغ</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.map(([lbl, val], i) => (
                <tr key={i}>
                  <td>{lbl}</td>
                  <td>{fmt(val)}</td>
                </tr>
              ))}
              <tr>
                <th>{totalLabel}</th>
                <td className="font-bold">{fmt(total)}</td>
              </tr>
            </tbody>
          </table>

          <div className="flex justify-around mt-10 text-center text-sm">
            <div>
              <span className="inline-block border-t border-slate-800 pt-1.5 min-w-36 mt-8">إعداد</span>
            </div>
            <div>
              <span className="inline-block border-t border-slate-800 pt-1.5 min-w-36 mt-8">مراجعة</span>
            </div>
            <div>
              <span className="inline-block border-t border-slate-800 pt-1.5 min-w-36 mt-8">اعتماد</span>
            </div>
          </div>
        </div>
      );
    }

    if ((selKey === 'G' || selKey === 'H') && selectedDoc) {
      const ag = ris.find((x) => x.no === agNo);
      if (!ag) return null;
      const f = selectedDoc.f;
      const base = (selectedDoc.pm ? selectedDoc.pm.due : selectedDoc.c.prem) || 0;
      const c = ag.c / 100;
      const ced = base * c;
      const cs = (+f.sum || 0) * c;
      const cm = (ced * (ag.m || 0)) / 100;
      const net = ced - cm;

      return (
        <div className="print-doc space-y-4">
          <div className="text-center font-bold text-lg text-[#0f4c81]">الحمد للتأمين العام</div>
          <h3 className="text-center text-xl font-bold text-[#0f4c81]">
            {selKey === 'G'
              ? 'Facultative Closing Slip — فاك كلوزنج سليب'
              : 'إشعار مدين / دائن — لمعيد التأمين (اختياري)'}
          </h3>
          <div className="text-center text-sm text-slate-600">
            رقم: {selKey === 'G' ? `${ag.no}/${selectedDoc.no}` : `RN-${ag.no}/${selectedDoc.no}`} &nbsp;|&nbsp;
            التاريخ: {today()} &nbsp;|&nbsp; أعدّه: {me?.n}
          </div>

          <table>
            <tbody>
              <tr>
                <th>رقم الاتفاقية</th>
                <td className="font-mono">{ag.no}</td>
                <th>معيد التأمين</th>
                <td>{ag.r}</td>
              </tr>
              <tr>
                <th>رقم الوثيقة</th>
                <td className="font-mono">{selectedDoc.no}</td>
                <th>المؤمَّن له</th>
                <td>{f.name}</td>
              </tr>
            </tbody>
          </table>

          {selKey === 'G' ? (
            <table>
              <tbody>
                <tr>
                  <th>نسبة الإسناد</th>
                  <td className="tabular-nums">{ag.c}%</td>
                  <th>مبلغ التأمين المسند</th>
                  <td className="tabular-nums">{fmt(cs)}</td>
                </tr>
                <tr>
                  <th>القسط المسند</th>
                  <td className="tabular-nums">{fmt(ced)}</td>
                  <th>عمولة إعادة التأمين ({ag.m}%)</th>
                  <td className="tabular-nums">{fmt(cm)}</td>
                </tr>
                <tr>
                  <th>صافي القسط للمعيد</th>
                  <td className="tabular-nums font-bold">{fmt(net)}</td>
                  <th>تاريخ الإسناد</th>
                  <td className="font-mono">{today()}</td>
                </tr>
              </tbody>
            </table>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>البيان</th>
                  <th>مدين</th>
                  <th>دائن</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                <tr>
                  <td>القسط المسند ({ag.c}%)</td>
                  <td>{fmt(ced)}</td>
                  <td>—</td>
                </tr>
                <tr>
                  <td>عمولة إعادة التأمين ({ag.m}%)</td>
                  <td>—</td>
                  <td>{fmt(cm)}</td>
                </tr>
                <tr>
                  <th>الصافي المستحق على المعيد</th>
                  <td colSpan={2} className="font-bold">
                    {fmt(net)}
                  </td>
                </tr>
              </tbody>
            </table>
          )}

          <div className="flex justify-around mt-10 text-center text-sm">
            <div>
              <span className="inline-block border-t border-slate-800 pt-1.5 min-w-36 mt-8">إعداد</span>
            </div>
            <div>
              <span className="inline-block border-t border-slate-800 pt-1.5 min-w-36 mt-8">مراجعة</span>
            </div>
            <div>
              <span className="inline-block border-t border-slate-800 pt-1.5 min-w-36 mt-8">اعتماد</span>
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  const reports = PRT_REPORTS.filter((x) => isAdmin || (x[0] !== 'G' && x[0] !== 'H'));

  return (
    <div className="space-y-5">
      <div className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <h2 className="text-base font-bold text-[#0f4c81] dark:text-sky-400">نموذج الطباعة</h2>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-sm">
            <thead className="bg-slate-700 text-white">
              <tr>
                <th className="px-3 py-2 text-right">تفاصيل التقرير</th>
                <th className="px-3 py-2 text-center w-24">عرض</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {reports.map(([k, n]) => (
                <tr
                  key={k}
                  onClick={() => handleSelectReport(k)}
                  className={`cursor-pointer ${
                    selKey === k
                      ? 'bg-sky-50 dark:bg-sky-950/40 font-semibold'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <td className="px-3 py-2.5 text-[#0f4c81] dark:text-sky-400">{n}</td>
                  <td className="px-3 py-2.5 text-center">
                    <button
                      type="button"
                      className="p-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selKey && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="text-sm font-bold">مدخلات التقرير</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  اسم التقرير
                </label>
                <input
                  readOnly
                  value={PRT_REPORTS.find((x) => x[0] === selKey)?.[1] || ''}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-100 dark:bg-slate-800"
                />
              </div>

              {need.includes('p') && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    رقم وثيقة التأمين
                  </label>
                  <input
                    list="rt_pl_list"
                    value={pno}
                    onChange={(e) => {
                      setPno(e.target.value);
                      setRefEnd('');
                    }}
                    placeholder="اكتب أو اختر رقم الوثيقة"
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                  <datalist id="rt_pl_list">
                    {visibleDocs.map((d) => (
                      <option key={d.no} value={d.no}>
                        {d.f.name}
                      </option>
                    ))}
                  </datalist>
                </div>
              )}

              {need.includes('c') && (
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
              )}

              {need.includes('en') && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    رقم الملحق
                  </label>
                  <input
                    list="rt_el_list"
                    value={eno}
                    onChange={(e) => setEno(e.target.value)}
                    placeholder="اكتب أو اختر رقم الملحق"
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                  <datalist id="rt_el_list">
                    {ends.map((x) => (
                      <option key={x.no} value={x.no}>
                        {ET[x.type]} — {x.client}
                      </option>
                    ))}
                  </datalist>
                </div>
              )}

              {need.includes('who') && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    الجهة
                  </label>
                  <select
                    value={who}
                    onChange={(e) => setWho(e.target.value as 'المشترك' | 'المنتج')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="المشترك">المشترك</option>
                    <option value="المنتج">المنتج</option>
                  </select>
                </div>
              )}

              {need.includes('ref') && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    المرجع
                  </label>
                  <select
                    value={refEnd}
                    onChange={(e) => setRefEnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="">الوثيقة الأصلية</option>
                    {selectedDoc &&
                      ends
                        .filter((x) => x.pno === selectedDoc.no)
                        .map((x) => (
                          <option key={x.no} value={x.no}>
                            {x.no} — {ET[x.type]}
                          </option>
                        ))}
                  </select>
                </div>
              )}

              {need.includes('ag') && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    اتفاقية إعادة التأمين
                  </label>
                  <select
                    value={agNo}
                    onChange={(e) => setAgNo(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800"
                  >
                    {facAgs.length === 0 ? (
                      <option value="">لا توجد اتفاقيات اختيارية</option>
                    ) : (
                      facAgs.map((r) => (
                        <option key={r.no} value={r.no}>
                          {r.no} — {r.n} — {r.r}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              {need.includes('d1') && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    من تاريخ الإصدار
                  </label>
                  <input
                    type="date"
                    value={d1}
                    onChange={(e) => setD1(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>
              )}

              {need.includes('d2') && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    إلى تاريخ الإصدار
                  </label>
                  <input
                    type="date"
                    value={d2}
                    onChange={(e) => setD2(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>
              )}
            </div>

            {err && <div className="text-sm text-red-600 dark:text-red-400">{err}</div>}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handlePreview}
                className="px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
              >
                عرض قبل الطباعة
              </button>
              <button
                type="button"
                onClick={() => {
                  if (handlePreview()) setTimeout(() => window.print(), 100);
                }}
                className="px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                تصدير PDF / طباعة
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelKey(null);
                  setPreviewActive(false);
                }}
                className="px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}
      </div>

      {previewActive && (
        <div className="space-y-3">
          <div className="no-print flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة</span>
            </button>
            {selKey === 'D' && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    dlXlsx(
                      'policy-distribution',
                      docSheets(distDocs, { ends, prods, from: d1, to: d2, allDocs: visibleDocs }),
                    )
                  }
                  className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>تنزيل Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    dlXlsxZip(
                      'policy-distribution',
                      docSheets(distDocs, { ends, prods, from: d1, to: d2, allDocs: visibleDocs }),
                    )
                  }
                  className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg cursor-pointer"
                >
                  <FileArchive className="w-4 h-4" />
                  <span>تنزيل ZIP</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setPreviewActive(false)}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>إغلاق المعاينة</span>
            </button>
          </div>
          {renderPreviewContent()}
        </div>
      )}
    </div>
  );
};
