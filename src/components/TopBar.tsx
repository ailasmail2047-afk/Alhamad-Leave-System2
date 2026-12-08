import React from 'react';
import { Menu, KeyRound, LogOut, Moon, Sun, AlertTriangle, FolderArchive } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PERMS } from '../lib/constants';
import type { RouteKey } from '../lib/types';
import { PWAInstallButton } from './PWAInstallButton';

const ROUTE_TITLES: Record<RouteKey, string> = {
  home: 'لوحة التحكم الرئيسية',
  apps: 'طلبات التأمين',
  sgen: 'وثائق التأمينات العامة',
  scar: 'وثائق تأمين السيارات',
  gen: 'إصدار وثيقة تأمين عام',
  car: 'إصدار وثيقة تأمين سيارة',
  rep: 'التقارير العامة للوثائق',
  usr: 'المستخدمون والصلاحيات',
  clm: 'إنشاء وإدارة التعويضات',
  crep: 'تقارير التعويضات',
  ri: 'اتفاقيات إعادة التأمين',
  ra: 'حساب إعادة التأمين للوثيقة',
  end_chg: 'الملاحق — تغييرات عامة',
  end_add: 'الملاحق — ملحق إضافة',
  end_ext: 'الملاحق — مد فترة التأمين',
  end_red: 'الملاحق — تقليل فترة التأمين',
  end_ren: 'الملاحق — تجديد وثيقة',
  end_int: 'الملاحق — إسناد داخلي',
  end_cls: 'الملاحق — إلغاء بالتصفية',
  end_clsf: 'الملاحق — إلغاء مع استرجاع القسط',
  end_list: 'سجل الملاحق',
  prt: 'مركز الطباعة والتقارير',
  upl: 'رفع ومرفقات المستندات',
  cust: 'تكويد العملاء',
  sec: 'سجل الأمان وحماية البيانات',
  ast: 'أصول الشركة — الباركود',
  conds: 'قائمة الشروط المعتمدة',
};

export const TopBar: React.FC<{ onOpenMobile: () => void }> = ({ onOpenMobile }) => {
  const { me, can, isAdmin, route, navigate, openPwModal, logout, theme, toggleTheme } = useApp();

  const hasCar = PERMS.some((p) => p[0].startsWith('car') && can(p[0]));
  const depParts: string[] = [];
  if (can('gen')) depParts.push('التأمينات العامة');
  if (hasCar) depParts.push('تأمين السيارات');
  if (!isAdmin && (can('cust') || can('prod') || can('ast'))) depParts.push('التكويد');
  const depText = depParts.join(' + ') || '—';

  const dateText = new Date().toLocaleDateString('ar-EG', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="no-print">
      <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobile}
            className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            aria-label="فتح القائمة"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {ROUTE_TITLES[route]}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-2">
              <span>{me?.n}</span>
              <span aria-hidden="true">·</span>
              <span>{me?.role}</span>
              <span aria-hidden="true">·</span>
              <span className="hidden sm:inline">{depText}</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden md:inline tabular-nums">{dateText}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          {window.location.protocol !== 'file:' && (
            <a
              href="/downloads/alhamad-insurance-app.zip"
              download="alhamad-insurance-app.zip"
              title="تنزيل ملف البرنامج بالكامل بصيغة ZIP"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderArchive className="w-3.5 h-3.5 text-[#0f4c81] dark:text-sky-400" />
              <span className="hidden md:inline">تنزيل البرنامج ZIP</span>
            </a>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => openPwModal(false)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">كلمة المرور</span>
          </button>
          <button
            type="button"
            onClick={() => logout()}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">خروج</span>
          </button>
        </div>
      </header>

      {me?.def && (
        <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 px-4 lg:px-6 py-2.5 flex items-center justify-between gap-3 flex-wrap text-sm text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>كلمة مرور المدير ما زالت الافتراضية، يرجى تغييرها الآن لحماية المنظومة.</span>
          </div>
          <button
            type="button"
            onClick={() => navigate('usr')}
            className="px-3 py-1 text-xs font-semibold bg-amber-600 text-white rounded-md hover:bg-amber-700 cursor-pointer"
          >
            فتح المستخدمين
          </button>
        </div>
      )}
    </div>
  );
};
