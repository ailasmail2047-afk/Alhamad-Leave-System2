import React, { useEffect, useState } from 'react';
import { Printer, Edit, Paperclip, FilePlus2, RefreshCw, Layers, Trash2, ShieldOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { noDefEx } from '../lib/calculations';
import { fmtDateSlash, fmtEn2, tafqeetEGP, today } from '../lib/storage';
import type { PolicyRecord } from '../lib/types';

interface PolicyDocumentViewProps {
  policy: PolicyRecord;
  showActions?: boolean;
  onEdit?: () => void;
  onAfterDelete?: () => void;
}

const FEE_ORDER = [
  'نصف الدمغة النسبية',
  'ضريبة الدمغة النوعية',
  'رسوم الإشراف والرقابة',
  'مقابل اعتماد ومراجعة',
  'اشتراك ضمان حملة الوثائق',
  'رسوم صندوق تكريم الشهداء',
];

export const PolicyDocumentView: React.FC<PolicyDocumentViewProps> = ({
  policy,
  showActions = true,
  onEdit,
  onAfterDelete,
}) => {
  const {
    docs,
    saveDocs,
    claims,
    prods,
    isAdmin,
    me,
    audit,
    navigate,
    setPreselectedUploadPolicy,
    setPreselectedEndPolicy,
    setPreselectedRaPolicy,
    openRenModal,
  } = useApp();

  const [isPrintingCopy, setIsPrintingCopy] = useState(false);
  const [confirmRemoveCopy, setConfirmRemoveCopy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [delErr, setDelErr] = useState('');

  useEffect(() => {
    setConfirmRemoveCopy(false);
    setConfirmDelete(false);
    setDelErr('');
  }, [policy.no]);

  useEffect(() => {
    const onBeforePrint = () => {
      setIsPrintingCopy((policy.printed || 0) > 0);
    };
    const onAfterPrint = () => {
      setIsPrintingCopy(false);
      const next = docs.map((d) =>
        d.no === policy.no ? { ...d, printed: (d.printed || 0) + 1, lastPrint: today() } : d,
      );
      saveDocs(next);
    };
    if (!showActions) return;
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, [policy.no, policy.printed, docs, saveDocs, showActions]);

  const f = policy.f;
  const k = policy.cur;
  const title = k === 'car' ? 'وثيقة تأمين سيارة' : `وثيقة تأمين عام — ${f.kind}`;

  const legacyTerms =
    k === 'car'
      ? [
          'تسري الوثيقة على السيارة الموضحة بياناتها خلال مدة التأمين المحددة.',
          'يلتزم المؤمَّن له بإبلاغ الشركة بأي حادث خلال 48 ساعة.',
          `نوع التأمين «${f.use}»${f.cover !== '—' ? ` بمستوى تغطية «${f.cover}»` : ''} وفق الشروط العامة والاستثناءات المرفقة.`,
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

  const handleRemoveCopy = () => {
    if (!isAdmin) return;
    if (!confirmRemoveCopy) {
      setConfirmRemoveCopy(true);
      return;
    }
    audit('copy-removed', policy.no);
    const next = docs.map((d) =>
      d.no === policy.no
        ? { ...d, printed: 0, copyRemoved: today(), copyRemovedBy: me?.n || '' }
        : d,
    );
    saveDocs(next);
    setConfirmRemoveCopy(false);
  };

  const handleDelete = () => {
    if (!isAdmin) return;
    const clmCount = claims.filter((c) => c.pno === policy.no).length;
    if (clmCount) {
      setDelErr(`لا يمكن الحذف: للوثيقة ${clmCount} مطالبة مسجلة`);
      setConfirmDelete(false);
      return;
    }
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    audit('doc-delete', policy.no);
    saveDocs(docs.filter((d) => d.no !== policy.no));
    onAfterDelete?.();
  };

  const printedCount = policy.printed || 0;

  // Resolve producer / broker info
  const prodRaw = (f.prod || '').trim();
  const prodMatch = /^(\d+)\s*—\s*(.+)$/.exec(prodRaw);
  const matchedProd = prodMatch
    ? prods.find((p) => String(p.code) === prodMatch[1])
    : prods.find((p) => p.name === prodRaw);
  const brokerName = prodMatch ? prodMatch[2] : matchedProd ? matchedProd.name : prodRaw || 'مباشر';
  const brokerRegNo = prodMatch ? prodMatch[1] : matchedProd ? String(matchedProd.code) : '-';

  // Coverages rows
  const coverageRows: { name: string; sum: number }[] = policy.pm
    ? policy.pm.rows
        .filter((x) => x.on)
        .map((x) => ({ name: x.n, sum: x.sum || 0 }))
    : [
        {
          name: k === 'car' ? (f.use === 'إجباري' ? 'التأمين الإجباري' : 'تأمين تكميلي') : f.kind || 'تغطية أساسية',
          sum: +f.sum || 0,
        },
      ];

  // Premium & fees lines ordered to match policy sheet
  const feeLines: [string, number][] = policy.pm
    ? policy.pm.fees
        .filter((x) => x[1] > 0)
        .slice()
        .sort((a, b) => {
          const ia = FEE_ORDER.indexOf(a[0]);
          const ib = FEE_ORDER.indexOf(b[0]);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        })
    : [
        ['ضريبة الدمغة', policy.c.stamp],
        ['رسوم الإشراف والرقابة', policy.c.sup],
      ].filter((x) => Number(x[1]) > 0) as [string, number][];

  const netSub = policy.pm ? policy.pm.due : policy.c.prem;
  const issueAdmin = policy.pm ? policy.pm.admin : policy.c.fee;
  const renewFee = policy.pm?.renFee || 0;
  const totalSub = policy.pm ? policy.pm.total : policy.c.tot;

  const carPairs: [string, string, string, string][] = [
    ['الماركة', f.brand || '—', 'الطراز', f.model || '—'],
    ['سنة الصنع', f.year || '—', 'مبلغ التأمين', fmtEn2(f.sum)],
    ['رقم الموتور', f.motor || '—', 'رقم اللوحة', f.plate || 'لم ترخص'],
    ['رقم الشاسية', f.chassis || '—', 'عدد الركاب', f.pax || '0'],
    [
      'شكل الهيكل',
      f.body || '—',
      'نوع التأمين',
      `${f.use || '—'}${f.cover && f.cover !== '—' ? ` — ${f.cover}` : ''}`,
    ],
  ];
  if (f.color || f.fuel || f.cc) {
    carPairs.push([
      'اللون / الوقود',
      [f.color, f.fuel].filter(Boolean).join(' — ') || '—',
      'السعة اللترية',
      f.cc ? `${f.cc} cc` : '—',
    ]);
  }

  const genPairs: [string, string, string, string][] = [
    ['نوع التأمين', f.kind || '—', 'مبلغ التأمين', fmtEn2(f.sum)],
    ['الشيء المؤمَّن عليه', f.item || '—', 'موقع الخطر', f.place || '—'],
    ['نوع العميل', f.ptype || '—', 'مدة التأمين', `${f.months} شهر`],
  ];

  const extraTermsExist = Boolean(
    policy.tm?.ded || policy.tm?.sp || (policy.tm && noDefEx(policy.tm.ex)) || (policy.imgs && policy.imgs.length > 0),
  );

  return (
    <div className="space-y-4">
      <div className={`print-doc policy-sheet ${isPrintingCopy ? 'iscopy' : ''}`}>
        {/* Top status / title bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-3 border-b border-slate-300 text-xs text-slate-600">
          <span className="font-bold text-sm text-slate-900">{title}</span>
          <div className="flex flex-wrap items-center gap-2">
            {policy.edited && (
              <span>
                آخر تعديل: <span className="font-mono">{fmtDateSlash(policy.edited)}</span> ({policy.editedBy})
              </span>
            )}
            {policy.closed && (
              <span className="text-red-700 font-bold">ملغاة بتاريخ {fmtDateSlash(policy.closed.date)}</span>
            )}
          </div>
        </div>

        {/* Policy Top Key-Value Metadata Block */}
        <div className="space-y-1 text-sm text-slate-900 mb-3">
          <div className="grid grid-cols-[7.5rem_1rem_1fr] items-baseline">
            <span className="font-bold">رقم الوثيقة</span>
            <span className="text-center font-bold">:</span>
            <span className="font-mono font-semibold">{policy.no}</span>
          </div>
          <div className="grid grid-cols-[7.5rem_1rem_1fr] items-baseline">
            <span className="font-bold">اسم المشترك</span>
            <span className="text-center font-bold">:</span>
            <span>{f.name || '—'}</span>
          </div>
          <div className="grid grid-cols-[7.5rem_1rem_1fr] items-baseline">
            <span className="font-bold">حيازة</span>
            <span className="text-center font-bold">:</span>
            <span>{f.insured || '-'}</span>
          </div>
          <div className="grid grid-cols-[7.5rem_1rem_1fr] items-baseline">
            <span className="font-bold">اسم المستفيد</span>
            <span className="text-center font-bold">:</span>
            <span>{f.bene || '-'}</span>
          </div>
          <div className="grid grid-cols-[7.5rem_1rem_1fr] items-baseline">
            <span className="font-bold">العنوان</span>
            <span className="text-center font-bold">:</span>
            <span>{f.addr || '—'}</span>
          </div>
          <div className="grid grid-cols-[7.5rem_1rem_1fr] items-baseline">
            <span className="font-bold">مدة التأمين</span>
            <span className="text-center font-bold">:</span>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-0.5">
              <span>
                <span className="font-semibold ml-1">من</span>
                <span className="font-mono tabular-nums">{fmtDateSlash(f.start)}</span>
              </span>
              <span>الثانية عشر ظهرا</span>
              <span>
                <span className="font-semibold ml-1">إلى</span>
                <span className="font-mono tabular-nums">{fmtDateSlash(policy.end)}</span>
              </span>
              <span>الثانية عشر ظهرا</span>
            </span>
          </div>
        </div>

        {/* Section 1: Insured Vehicle / Risk Box */}
        <div className="mt-2">
          <div className="text-sm font-bold text-slate-900 mb-1">
            {k === 'car' ? 'بيانات السيارة المؤمن عليها' : 'بيانات الخطر المؤمن عليه'}
          </div>
          <div className="border border-slate-900 px-4 py-2.5 space-y-1.5 text-sm text-slate-900">
            {(k === 'car' ? carPairs : genPairs).map(([l1, v1, l2, v2], idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                <div className="grid grid-cols-[6.75rem_1rem_1fr] items-baseline">
                  <span className="font-bold">{l1}</span>
                  <span className="text-center font-bold">:</span>
                  <span className={l1 === 'سنة الصنع' || l1 === 'رقم الشاسية' || l1 === 'رقم الموتور' ? 'font-mono tabular-nums' : ''}>
                    {v1}
                  </span>
                </div>
                <div className="grid grid-cols-[6.75rem_1rem_1fr] items-baseline">
                  <span className="font-bold">{l2}</span>
                  <span className="text-center font-bold">:</span>
                  <span className={l2 === 'مبلغ التأمين' || l2 === 'عدد الركاب' ? 'font-mono tabular-nums' : ''}>
                    {v2}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 2: Coverages & Sum Insured Table */}
        <div className="mt-2 border border-slate-900 text-sm text-slate-900">
          <div className="grid grid-cols-2 border-b border-slate-900 font-bold text-center">
            <div className="py-1 px-3 border-l border-slate-900">التغطيات</div>
            <div className="py-1 px-3">مبلغ التأمين</div>
          </div>
          <div className="divide-y divide-transparent">
            {coverageRows.map((row, idx) => (
              <div key={`${row.name}-${idx}`} className="grid grid-cols-2">
                <div className="py-1 px-3 border-l border-slate-900 text-right">{row.name}</div>
                <div className="py-1 px-3 text-center font-mono tabular-nums">
                  {row.sum > 0 ? fmtEn2(row.sum) : ''}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 3: Subscription / Premium Calculation Box */}
        <div className="mt-3">
          <div className="text-sm font-bold text-slate-900 mb-1">حساب الإشتراك</div>
          <div className="border border-slate-900 px-4 py-2.5 text-sm text-slate-900 space-y-1">
            <div className="grid grid-cols-[12.5rem_1rem_1fr] items-baseline">
              <span className="font-bold">العملة</span>
              <span className="text-center font-bold">:</span>
              <span>جنيه مصري</span>
            </div>
            <div className="grid grid-cols-[12.5rem_1rem_1fr] items-baseline">
              <span className="font-bold">الإشتراك الصافي</span>
              <span className="text-center font-bold">:</span>
              <span className="font-mono tabular-nums">{fmtEn2(netSub)}</span>
            </div>
            {feeLines.map(([name, val]) => (
              <div key={name} className="grid grid-cols-[12.5rem_1rem_1fr] items-baseline">
                <span className="font-bold">{name}</span>
                <span className="text-center font-bold">:</span>
                <span className="font-mono tabular-nums">{fmtEn2(val)}</span>
              </div>
            ))}
            <div className="grid grid-cols-[12.5rem_1rem_1fr] items-baseline">
              <span className="font-bold">مصاريف الإصدار</span>
              <span className="text-center font-bold">:</span>
              <span className="font-mono tabular-nums">{fmtEn2(issueAdmin)}</span>
            </div>
            {renewFee > 0 && (
              <div className="grid grid-cols-[12.5rem_1rem_1fr] items-baseline">
                <span className="font-bold">رسوم التجديد الإدارية</span>
                <span className="text-center font-bold">:</span>
                <span className="font-mono tabular-nums">{fmtEn2(renewFee)}</span>
              </div>
            )}
            <div className="grid grid-cols-[12.5rem_1rem_1fr] items-baseline pt-0.5">
              <span className="font-bold">إجمالي الإشتراك</span>
              <span className="text-center font-bold">:</span>
              <span className="font-mono font-bold tabular-nums">{fmtEn2(totalSub)}</span>
            </div>
            <div className="pt-1.5 text-xs sm:text-sm font-medium text-center text-slate-800">
              {tafqeetEGP(totalSub)}
            </div>
          </div>
        </div>

        {/* Section 4: Broker, Date & Company Signature Line */}
        <div className="mt-3 space-y-1 text-sm text-slate-900">
          <div className="grid grid-cols-[9.5rem_1rem_1fr] items-baseline">
            <span className="font-bold">أسم وسيط التأمين</span>
            <span className="text-center font-bold">:</span>
            <span>{brokerName}</span>
          </div>
          <div className="grid grid-cols-[9.5rem_1rem_1fr] items-baseline">
            <span className="font-bold">رقم القيد بالهيئة</span>
            <span className="text-center font-bold">:</span>
            <span className="font-mono">{brokerRegNo}</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-4 pt-1">
            <div className="grid grid-cols-[9.5rem_1rem_auto] items-baseline">
              <span className="font-bold">تحريرا في</span>
              <span className="text-center font-bold">:</span>
              <span className="font-mono tabular-nums">{fmtDateSlash(policy.date)}</span>
            </div>
            <div className="font-bold text-slate-900 pl-6">الحمد للتأمين العام</div>
          </div>
        </div>

        {/* Section 5: Terms, Exclusions, Attachments & Signatures */}
        <div className="mt-6 pt-4 border-t border-slate-300 space-y-3 text-slate-900">
          {extraTermsExist && policy.imgs && policy.imgs.length > 0 && (
            <div>
              <h4 className="mb-1.5 font-bold text-sm">المرفقات</h4>
              <div className="flex flex-wrap gap-2">
                {policy.imgs.map((s, idx) => (
                  <img
                    key={idx}
                    src={s}
                    alt="مرفق"
                    className="h-20 rounded border border-slate-300"
                    referrerPolicy="no-referrer"
                  />
                ))}
              </div>
            </div>
          )}

          <div>
            <h4 className="mb-1 font-bold text-sm">الشروط العامة</h4>
            <ol className="list-decimal pr-5 text-xs sm:text-sm space-y-1">
              {(policy.tm ? policy.tm.list : legacyTerms).map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ol>
          </div>

          {policy.tm?.ded && (
            <div>
              <h4 className="mb-1 font-bold text-sm">التحمل</h4>
              <p className="text-xs sm:text-sm whitespace-pre-line">{policy.tm.ded}</p>
            </div>
          )}
          {policy.tm?.sp && (
            <div>
              <h4 className="mb-1 font-bold text-sm">الشروط الخاصة</h4>
              <p className="text-xs sm:text-sm whitespace-pre-line">{policy.tm.sp}</p>
            </div>
          )}
          {policy.tm && noDefEx(policy.tm.ex) && (
            <div>
              <h4 className="mb-1 font-bold text-sm">الاستثناءات</h4>
              <p className="text-xs sm:text-sm whitespace-pre-line">{noDefEx(policy.tm.ex)}</p>
            </div>
          )}

          <div className="flex justify-around mt-8 text-center text-sm">
            <div>
              <span className="inline-block border-t border-slate-800 pt-1.5 min-w-36 mt-6">
                توقيع المؤمَّن له
              </span>
            </div>
            <div>
              <span className="inline-block border-t border-slate-800 pt-1.5 min-w-36 mt-6">
                توقيع وختم الشركة
              </span>
            </div>
          </div>
        </div>
      </div>

      {showActions && (
        <div className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-[#0f4c81] text-white rounded-lg hover:bg-[#0c3c66] cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة / حفظ PDF</span>
            </button>

            <span className="text-xs text-slate-500 dark:text-slate-400 px-2">
              {printedCount > 0
                ? `طُبعت ${printedCount} مرة — الطباعة التالية بعلامة COPY`
                : 'لم تُطبع بعد — أول طباعة تُعتبر الأصل'}
            </span>

            {isAdmin && onEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Edit className="w-4 h-4" />
                <span>تعديل الوثيقة</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setPreselectedUploadPolicy(policy.no);
                navigate('upl');
              }}
              className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Paperclip className="w-4 h-4" />
              <span>رفع المستندات</span>
            </button>

            {!policy.closed && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPreselectedEndPolicy(policy.no);
                    navigate('end_chg');
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>إصدار ملحق</span>
                </button>

                <button
                  type="button"
                  onClick={() => openRenModal(policy.no)}
                  className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>تجديد الوثيقة</span>
                </button>
              </>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setPreselectedRaPolicy(policy.no);
                  navigate('ra');
                }}
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Layers className="w-4 h-4" />
                <span>حساب إعادة التأمين</span>
              </button>
            )}

            {isAdmin && printedCount > 0 && (
              <button
                type="button"
                onClick={handleRemoveCopy}
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
              >
                <ShieldOff className="w-4 h-4" />
                <span>{confirmRemoveCopy ? 'تأكيد إزالة العلامة؟' : 'إزالة علامة COPY'}</span>
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={handleDelete}
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{confirmDelete ? 'تأكيد الحذف؟' : 'حذف الوثيقة'}</span>
              </button>
            )}
          </div>
          {delErr && <div className="text-sm text-red-600 dark:text-red-400">{delErr}</div>}
        </div>
      )}
    </div>
  );
};
