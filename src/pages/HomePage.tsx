import React from 'react';
import {
  FileText,
  Car,
  ClipboardList,
  FilePlus2,
  Users,
  Printer,
  LayoutDashboard,
  FileCheck2,
  FolderArchive,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PERMS } from '../lib/constants';
import { INSURANCE_APPLICATION_FORMS } from '../lib/insuranceApplications';
import { fmt, today } from '../lib/storage';
import { InsuranceApplicationsTab } from '../components/InsuranceApplicationsTab';

export const HomePage: React.FC = () => {
  const { myDocs, claims, ends, custs, can, route, navigate, setViewDocNo, setCurCategory } = useApp();

  const activeTab: 'overview' | 'apps' = route === 'apps' ? 'apps' : 'overview';

  const visibleDocs = myDocs();
  const t = today();
  const activeCount = visibleDocs.filter((d) => !d.closed && d.end >= t).length;
  const totalPrem = visibleDocs.reduce((s, d) => s + (+d.c.tot || 0), 0);
  const openClaims = claims.filter((c) => c.st === 'قيد الدراسة').length;
  const hasCar = PERMS.some((p) => p[0].startsWith('car') && can(p[0]));

  const quickActions = [
    can('gen') && {
      title: 'وثائق التأمينات العامة',
      desc: 'البحث وإصدار وثائق الحريق والسرقة والمسؤولية والممتلكات',
      icon: <FileText className="w-5 h-5 text-[#0f4c81] dark:text-sky-400" />,
      onClick: () => navigate('sgen'),
    },
    hasCar && {
      title: 'وثائق تأمين السيارات',
      desc: 'إصدار وإدارة وثائق السيارات الإجباري والتكميلي الخاص والتجاري',
      icon: <Car className="w-5 h-5 text-[#0f4c81] dark:text-sky-400" />,
      onClick: () => navigate('scar'),
    },
    (can('gen') || hasCar) && {
      title: 'إصدار ملحق وثيقة',
      desc: 'التغييرات العامة، الإضافة، المد، التقليل، الإسناد، والإلغاء',
      icon: <FilePlus2 className="w-5 h-5 text-[#0f4c81] dark:text-sky-400" />,
      onClick: () => navigate('end_chg'),
    },
    (can('gen') || hasCar) && can('clm') && {
      title: 'إنشاء تعويض جديد',
      desc: 'تسجيل مطالبات الحوادث وإرفاق صور المعاينة والمستندات',
      icon: <ClipboardList className="w-5 h-5 text-[#0f4c81] dark:text-sky-400" />,
      onClick: () => navigate('clm'),
    },
    can('cust') && {
      title: 'تكويد العملاء',
      desc: 'إدارة قاعدة بيانات العملاء والأكواد والبيانات التعاقدية',
      icon: <Users className="w-5 h-5 text-[#0f4c81] dark:text-sky-400" />,
      onClick: () => navigate('cust'),
    },
    {
      title: 'مركز الطباعة والتقارير',
      desc: 'جداول الوثائق، الملاحق، إشعارات الدائن والمدين، وتصدير Excel',
      icon: <Printer className="w-5 h-5 text-[#0f4c81] dark:text-sky-400" />,
      onClick: () => navigate('prt'),
    },
    {
      title: 'طلبات التأمين',
      desc: `استعراض ومعاينة وتحميل كافة نماذج طلبات التأمين (${INSURANCE_APPLICATION_FORMS.length} نموذج PDF)`,
      icon: <FileCheck2 className="w-5 h-5 text-[#0f4c81] dark:text-sky-400" />,
      onClick: () => navigate('apps'),
    },
    window.location.protocol !== 'file:' && {
      title: 'تنزيل البرنامج بالكامل (ZIP)',
      desc: 'تحميل ملفات البرنامج بالكامل (الكود المصدري ونماذج التأمين والإعدادات) بصيغة ZIP',
      icon: <FolderArchive className="w-5 h-5 text-[#0f4c81] dark:text-sky-400" />,
      onClick: () => {
        const a = document.createElement('a');
        a.href = '/downloads/alhamad-insurance-app.zip';
        a.download = 'alhamad-insurance-app.zip';
        document.body.appendChild(a);
        a.click();
        a.remove();
      },
    },
  ].filter(Boolean) as { title: string; desc: string; icon: React.ReactNode; onClick: () => void }[];

  const recentDocs = visibleDocs.slice(0, 8);

  return (
    <div className="space-y-5">
      {/* Home page tabs */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('home')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-[#0f4c81] text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>لوحة التحكم</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('apps')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'apps'
                ? 'bg-[#0f4c81] text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FileCheck2 className="w-4 h-4" />
            <span>طلبات التأمين</span>
            <span
              className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded ${
                activeTab === 'apps'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {INSURANCE_APPLICATION_FORMS.length}
            </span>
          </button>
        </div>

        {window.location.protocol !== 'file:' && (
          <a
            href="/downloads/alhamad-insurance-app.zip"
            download="alhamad-insurance-app.zip"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <FolderArchive className="w-4 h-4" />
            <span>تنزيل ملف البرنامج بالكامل (ZIP)</span>
          </a>
        )}
      </div>

      {activeTab === 'apps' ? (
        <InsuranceApplicationsTab />
      ) : (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              الحمد للتأمين العام — منظومة الإصدار والعمليات
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              إدارة متكاملة لوثائق التأمين العام والسيارات والملاحق والتعويضات وإعادة التأمين.
            </p>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5 pt-5 border-t border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">الوثائق السارية</div>
                <div className="text-2xl font-bold text-[#0f4c81] dark:text-sky-400 tabular-nums mt-0.5">
                  {activeCount}
                  <span className="text-xs font-normal text-slate-400 mr-1.5">/ {visibleDocs.length}</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">إجمالي الأقساط المصدرة</div>
                <div className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  {fmt(totalPrem)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">الملاحق المصدرة</div>
                <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  {ends.length}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">مطالبات قيد الدراسة</div>
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
                  {openClaims}
                  <span className="text-xs font-normal text-slate-400 mr-1.5">· عملاء: {custs.length}</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-3">العمليات السريعة</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {quickActions.map((act) => (
                <button
                  key={act.title}
                  type="button"
                  onClick={act.onClick}
                  className="text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0f4c81] dark:hover:border-sky-500 rounded-xl p-4 transition-colors cursor-pointer flex items-start gap-3"
                >
                  <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0">{act.icon}</div>
                  <div>
                    <div className="font-bold text-sm text-slate-900 dark:text-slate-100">{act.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{act.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">أحدث الوثائق المصدرة</h2>
              <span className="text-xs text-slate-500 tabular-nums">{recentDocs.length} وثيقة</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5 text-right font-semibold">رقم الوثيقة</th>
                    <th className="px-4 py-2.5 text-right font-semibold">العميل</th>
                    <th className="px-4 py-2.5 text-right font-semibold">القسم / النوع</th>
                    <th className="px-4 py-2.5 text-right font-semibold">النهاية</th>
                    <th className="px-4 py-2.5 text-right font-semibold">الإجمالي</th>
                    <th className="px-4 py-2.5 text-right font-semibold">الحالة</th>
                    <th className="px-4 py-2.5 text-right font-semibold">عرض</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {recentDocs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        لا توجد وثائق مصدرة حتى الآن. ابدأ بإصدار أول وثيقة من القائمة الجانبية.
                      </td>
                    </tr>
                  ) : (
                    recentDocs.map((d) => {
                      const status = d.closed ? 'ملغاة' : d.end >= t ? 'سارية' : 'منتهية';
                      return (
                        <tr key={d.no} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-2.5 font-mono font-medium">{d.no}</td>
                          <td className="px-4 py-2.5">{d.f.name}</td>
                          <td className="px-4 py-2.5">
                            {d.cur === 'car' ? `سيارات — ${d.f.use}` : `عام — ${d.f.kind}`}
                          </td>
                          <td className="px-4 py-2.5 font-mono">{d.end}</td>
                          <td className="px-4 py-2.5 tabular-nums font-medium">{fmt(d.c.tot)}</td>
                          <td className="px-4 py-2.5">
                            <span
                              className={
                                status === 'سارية'
                                  ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                  : status === 'ملغاة'
                                    ? 'text-red-600 dark:text-red-400 font-medium'
                                    : 'text-amber-600 dark:text-amber-400 font-medium'
                              }
                            >
                              {status}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                setCurCategory(d.cur);
                                navigate(d.cur);
                                setViewDocNo(d.no);
                              }}
                              className="px-3 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              عرض
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
