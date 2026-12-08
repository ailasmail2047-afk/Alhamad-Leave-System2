import React from 'react';
import { Printer } from 'lucide-react';
import { ET } from '../lib/constants';
import { fmt } from '../lib/storage';
import type { EndorsementRecord, PolicyRecord } from '../lib/types';

interface EndorsementDocumentViewProps {
  endorsement: EndorsementRecord;
  policy?: PolicyRecord;
  showPrintButton?: boolean;
}

export const EndorsementDocumentView: React.FC<EndorsementDocumentViewProps> = ({
  endorsement: r,
  policy: d,
  showPrintButton = true,
}) => {
  const f = d ? d.f : {};

  const stmt =
    r.type === 'ren' && r.data.full
      ? 'تُجدَّد الوثيقة المذكورة عن الفترة الموضحة أعلاه بالبيانات الأساسية والشروط والاشتراطات والقسط الواردة بالوثيقة بعد التجديد، وتحل محل ما سبق من تاريخ بداية التجديد.'
      : r.type === 'red'
        ? 'تُقلَّص فترة التأمين للوثيقة المذكورة إلى تاريخ النهاية الجديد الموضح أعلاه، ويُرَدّ القسط عن المدة المتبقية، وتبقى باقي الشروط والاشتراطات الواردة بالوثيقة كما هي دون أي تعديل أو تغيير.'
        : r.type === 'ren'
          ? 'تُجدَّد الوثيقة المذكورة لمدة التجديد الموضحة أعلاه اعتبارًا من تاريخ نهايتها السابق، وتبقى باقي الشروط والاشتراطات الواردة بالوثيقة كما هي دون أي تعديل أو تغيير.'
          : r.type === 'int'
            ? 'يُسند جزء من الخطر المؤمَّن عليه بالوثيقة المذكورة داخليًا إلى الجهة الموضحة أعلاه بالنسبة المذكورة، ولا يترتب على ذلك أي أثر على المؤمَّن له، وتبقى باقي الشروط والاشتراطات الواردة بالوثيقة كما هي دون أي تعديل أو تغيير.'
            : r.type === 'ext'
              ? 'يُمدّ سريان الوثيقة المذكورة إلى تاريخ النهاية الجديد الموضح أعلاه، وتبقى باقي الشروط والاشتراطات الواردة بالوثيقة كما هي دون أي تعديل أو تغيير.'
              : r.type === 'cls'
                ? 'تُلغى الوثيقة المذكورة بالتصفية اعتبارًا من تاريخ سريان هذا الملحق، ولا تُقبل أي مطالبات عن حوادث تقع بعد هذا التاريخ.'
                : r.type === 'clsf'
                  ? 'تُلغى الوثيقة المذكورة اعتبارًا من تاريخ سريان هذا الملحق مع استرجاع كامل القسط المسدد للمؤمَّن له، وتُعتبر الوثيقة كأن لم تكن ولا تُقبل أي مطالبات عنها.'
                  : 'يُعتبر هذا الملحق جزءًا لا يتجزأ من الوثيقة الأصلية، وتبقى باقي الشروط والاشتراطات الواردة بالوثيقة كما هي دون أي تعديل أو تغيير.';

  return (
    <div className="space-y-3">
      <div className="print-doc">
        <div className="text-center font-bold text-lg text-[#0f4c81] mb-1">الحمد للتأمين العام</div>
        <h3 className="text-center text-xl font-bold text-[#0f4c81] m-0">{ET[r.type]}</h3>
        <div className="text-center text-sm text-slate-600 mt-1 mb-4">
          رقم الملحق: <span className="font-mono font-semibold">{r.no}</span> &nbsp;|&nbsp; تاريخ الإصدار:{' '}
          <span className="font-mono">{r.date}</span> &nbsp;|&nbsp; المُصدِر: {r.by}
        </div>

        <table>
          <tbody>
            <tr>
              <th className="w-[22%]">رقم الوثيقة الأصلية</th>
              <td className="font-mono">{r.pno}</td>
              <th className="w-[22%]">المؤمَّن له</th>
              <td>{r.client}</td>
            </tr>
            <tr>
              <th>نوع التأمين</th>
              <td>{d ? (d.cur === 'car' ? `سيارات — ${f.use}` : `عام — ${f.kind}`) : '—'}</td>
              <th>مدة الوثيقة</th>
              <td className="font-mono">
                {f.start || '—'} ← {d ? d.end : '—'}
              </td>
            </tr>
            <tr>
              <th>تاريخ سريان الملحق</th>
              <td colSpan={3} className="font-mono">
                {r.eff}
              </td>
            </tr>

            {r.type === 'chg' && (
              <>
                <tr>
                  <th>البيان المُعدَّل</th>
                  <td colSpan={3}>{r.data.lab}</td>
                </tr>
                <tr>
                  <th>القيمة السابقة</th>
                  <td>{r.data.old}</td>
                  <th>القيمة الجديدة</th>
                  <td>{r.data.nw}</td>
                </tr>
              </>
            )}

            {r.type === 'add' && (
              <>
                <tr>
                  <th>نوع الإضافة</th>
                  <td>{r.data.at}</td>
                  <th>{r.data.ac ? 'التغطية المضافة' : 'مبلغ التأمين المضاف'}</th>
                  <td className="tabular-nums">
                    {r.data.ac ? `${r.data.ac} — ` : ''}
                    {fmt(r.data.av)}
                  </td>
                </tr>
                <tr>
                  <th>نسبة القسط</th>
                  <td className="tabular-nums">{r.data.rate}%</td>
                  <th>القسط الإضافي</th>
                  <td className="tabular-nums">{fmt(r.amt)}</td>
                </tr>
                <tr>
                  <th>الرسوم والدمغات</th>
                  <td className="tabular-nums">{fmt(r.fees)}</td>
                  <th>الإجمالي المستحق</th>
                  <td className="tabular-nums font-bold">{fmt(r.amt + r.fees)}</td>
                </tr>
              </>
            )}

            {r.type === 'cls' && (
              <>
                <tr>
                  <th>سبب الإلغاء</th>
                  <td>{r.data.reason}</td>
                  <th>القسط المسدد</th>
                  <td className="tabular-nums">{fmt(r.data.base)}</td>
                </tr>
                <tr>
                  <th>خصم المصاريف</th>
                  <td className="tabular-nums">{r.data.dd}%</td>
                  <th>القسط المسترد بالتصفية</th>
                  <td className="tabular-nums font-bold">{fmt(-r.amt)}</td>
                </tr>
              </>
            )}

            {r.type === 'clsf' && (
              <>
                <tr>
                  <th>سبب الإلغاء</th>
                  <td>{r.data.reason}</td>
                  <th>القسط المسدد</th>
                  <td className="tabular-nums">{fmt(r.data.base)}</td>
                </tr>
                <tr>
                  <th>نسبة الاسترجاع</th>
                  <td>100% (استرجاع كامل)</td>
                  <th>القسط المسترد للعميل</th>
                  <td className="tabular-nums font-bold">{fmt(-r.amt)}</td>
                </tr>
              </>
            )}

            {r.type === 'red' && (
              <>
                <tr>
                  <th>نهاية الوثيقة السابقة</th>
                  <td className="font-mono">{r.data.oldEnd}</td>
                  <th>نهاية الوثيقة الجديدة</th>
                  <td className="font-mono font-bold">{r.data.newEnd}</td>
                </tr>
                <tr>
                  <th>مدة التقليل</th>
                  <td className="tabular-nums">{r.data.rm} شهر</td>
                  <th>القسط المسدد</th>
                  <td className="tabular-nums">{fmt(r.data.base)}</td>
                </tr>
                <tr>
                  <th>خصم المصاريف</th>
                  <td className="tabular-nums">{r.data.dd}%</td>
                  <th>القسط المسترد للمؤمَّن له</th>
                  <td className="tabular-nums font-bold">{fmt(-r.amt)}</td>
                </tr>
              </>
            )}

            {r.type === 'ren' && !r.data.full && (
              <>
                <tr>
                  <th>نهاية الوثيقة السابقة</th>
                  <td className="font-mono">{r.data.oldEnd}</td>
                  <th>نهاية الوثيقة بعد التجديد</th>
                  <td className="font-mono font-bold">{r.data.newEnd}</td>
                </tr>
                <tr>
                  <th>مدة التجديد</th>
                  <td className="tabular-nums">{r.data.nm} شهر</td>
                  <th>تعديل القسط</th>
                  <td className="tabular-nums">{r.data.adj}%</td>
                </tr>
                <tr>
                  <th>قسط التجديد</th>
                  <td className="tabular-nums">{fmt(r.amt)}</td>
                  <th>الرسوم والدمغات</th>
                  <td className="tabular-nums">{fmt(r.fees)}</td>
                </tr>
                <tr>
                  <th>الإجمالي المستحق</th>
                  <td colSpan={3} className="tabular-nums font-bold">
                    {fmt(r.amt + r.fees)}
                  </td>
                </tr>
              </>
            )}

            {r.type === 'ren' && r.data.full && (
              <>
                <tr>
                  <th>نهاية الوثيقة السابقة</th>
                  <td className="font-mono">{r.data.oldEnd}</td>
                  <th>فترة التجديد</th>
                  <td className="font-mono font-bold">
                    {r.data.newStart} ← {r.data.newEnd}
                  </td>
                </tr>
                <tr>
                  <th>مدة التجديد</th>
                  <td className="tabular-nums">{r.data.nm} شهر</td>
                  <th>قسط التجديد</th>
                  <td className="tabular-nums">{fmt(r.amt)}</td>
                </tr>
                <tr>
                  <th>الرسوم والدمغات ومصاريف الإصدار</th>
                  <td className="tabular-nums">{fmt(r.fees - (r.data.admin || 0))}</td>
                  <th>رسوم التجديد الإدارية</th>
                  <td className="tabular-nums">{fmt(r.data.admin || 0)}</td>
                </tr>
                <tr>
                  <th>الإجمالي المستحق</th>
                  <td colSpan={3} className="tabular-nums font-bold">
                    {fmt(r.amt + r.fees)}
                  </td>
                </tr>
              </>
            )}

            {r.type === 'int' && (
              <>
                <tr>
                  <th>الجهة المسند إليها</th>
                  <td colSpan={r.data.pc ? 1 : 3}>{r.data.to}</td>
                  {r.data.pc ? (
                    <>
                      <th>نسبة الإسناد</th>
                      <td className="tabular-nums">{r.data.pc}%</td>
                    </>
                  ) : null}
                </tr>
                <tr>
                  <th>مبلغ التأمين المسند</th>
                  <td className="tabular-nums">{fmt(r.data.sum)}</td>
                  <th>القسط المسند</th>
                  <td className="tabular-nums">{fmt(r.data.ced)}</td>
                </tr>
                <tr>
                  <th>عمولة الإسناد</th>
                  <td className="tabular-nums">{r.data.cm}%</td>
                  <th>صافي القسط المسند</th>
                  <td className="tabular-nums font-bold">{fmt(r.data.net)}</td>
                </tr>
              </>
            )}

            {r.type === 'ext' && (
              <>
                <tr>
                  <th>نهاية الوثيقة السابقة</th>
                  <td className="font-mono">{r.data.oldEnd}</td>
                  <th>نهاية الوثيقة الجديدة</th>
                  <td className="font-mono font-bold">{r.data.newEnd}</td>
                </tr>
                <tr>
                  <th>مدة التمديد</th>
                  <td className="tabular-nums">{r.data.xm} شهر</td>
                  <th>قسط التمديد</th>
                  <td className="tabular-nums">{fmt(r.amt)}</td>
                </tr>
                <tr>
                  <th>الرسوم والدمغات</th>
                  <td className="tabular-nums">{fmt(r.fees)}</td>
                  <th>الإجمالي المستحق</th>
                  <td className="tabular-nums font-bold">{fmt(r.amt + r.fees)}</td>
                </tr>
              </>
            )}
          </tbody>
        </table>

        {r.notes && (
          <>
            <h4 className="mt-4 mb-1 font-bold text-[#0f4c81]">ملاحظات</h4>
            <p className="text-sm">{r.notes}</p>
          </>
        )}

        <h4 className="mt-4 mb-1 font-bold text-[#0f4c81]">إقرار</h4>
        <p className="text-sm">
          {r.type === 'int' && !r.data.pc ? stmt.replace(' بالنسبة الموضحة', '') : stmt}
        </p>

        <div className="flex justify-around mt-10 text-center text-sm">
          <div>
            <span className="inline-block border-t border-slate-800 pt-1.5 min-w-36 mt-8">
              توقيع المؤمَّن له
            </span>
          </div>
          <div>
            <span className="inline-block border-t border-slate-800 pt-1.5 min-w-36 mt-8">
              توقيع وختم الشركة
            </span>
          </div>
        </div>
      </div>

      {showPrintButton && (
        <div className="no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة / حفظ PDF</span>
          </button>
        </div>
      )}
    </div>
  );
};
