import React from 'react';
import {
  Home,
  FileCheck2,
  FileText,
  Car,
  Upload,
  Users,
  Tag,
  Barcode,
  FilePlus2,
  ClipboardList,
  Scale,
  Printer,
  BarChart3,
  ShieldAlert,
  UserCog,
  RefreshCw,
  Layers,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PERMS } from '../lib/constants';
import type { RouteKey } from '../lib/types';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  key?: RouteKey;
  label: string;
  icon: React.ReactNode;
  action?: () => void;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const { route, navigate, can, isAdmin, setProdModalOpen, openRenModal } = useApp();

  const hasCar = PERMS.some((p) => p[0].startsWith('car') && can(p[0]));
  const hasIns = can('gen') || hasCar;

  const groups: NavGroup[] = [
    {
      title: 'الرئيسية',
      items: [
        { key: 'home', label: 'لوحة التحكم', icon: <Home className="w-4 h-4" /> },
        { key: 'apps', label: 'طلبات التأمين', icon: <FileCheck2 className="w-4 h-4" /> },
      ],
    },
  ];

  const docItems: NavItem[] = [];
  if (can('gen')) {
    docItems.push({ key: 'sgen', label: 'وثائق التأمينات العامة', icon: <FileText className="w-4 h-4" /> });
  }
  if (hasCar) {
    docItems.push({ key: 'scar', label: 'وثائق تأمين السيارات', icon: <Car className="w-4 h-4" /> });
  }
  if (hasIns) {
    docItems.push({ key: 'upl', label: 'رفع المستندات', icon: <Upload className="w-4 h-4" /> });
  }
  if (docItems.length) {
    groups.push({ title: 'الوثائق والإصدار', items: docItems });
  }

  if (hasIns) {
    groups.push({
      title: 'الملاحق والتجديد',
      items: [
        { key: 'end_chg', label: 'ملحق تغييرات عامة', icon: <FilePlus2 className="w-4 h-4" /> },
        { key: 'end_add', label: 'ملحق إضافة', icon: <FilePlus2 className="w-4 h-4" /> },
        { key: 'end_ext', label: 'ملحق مد فترة التأمين', icon: <FilePlus2 className="w-4 h-4" /> },
        { key: 'end_red', label: 'ملحق تقليل فترة التأمين', icon: <FilePlus2 className="w-4 h-4" /> },
        {
          label: 'تجديد وثيقة',
          icon: <RefreshCw className="w-4 h-4" />,
          action: () => openRenModal(''),
        },
        { key: 'end_int', label: 'ملحق إسناد داخلي', icon: <FilePlus2 className="w-4 h-4" /> },
        { key: 'end_cls', label: 'ملحق إلغاء بالتصفية', icon: <FilePlus2 className="w-4 h-4" /> },
        { key: 'end_clsf', label: 'إلغاء مع استرجاع القسط', icon: <FilePlus2 className="w-4 h-4" /> },
        { key: 'end_list', label: 'سجل الملاحق', icon: <ClipboardList className="w-4 h-4" /> },
      ],
    });
  }

  const claimItems: NavItem[] = [];
  if (hasIns && can('clm')) {
    claimItems.push({ key: 'clm', label: 'إنشاء تعويض', icon: <ClipboardList className="w-4 h-4" /> });
  }
  if (can('rep')) {
    claimItems.push({ key: 'crep', label: 'تقارير التعويضات', icon: <BarChart3 className="w-4 h-4" /> });
  }
  if (claimItems.length) {
    groups.push({ title: 'التعويضات', items: claimItems });
  }

  const codeItems: NavItem[] = [];
  if (can('cust')) {
    codeItems.push({ key: 'cust', label: 'تكويد العملاء', icon: <Users className="w-4 h-4" /> });
  }
  if (can('prod')) {
    codeItems.push({
      label: 'تكويد المنتجين',
      icon: <Tag className="w-4 h-4" />,
      action: () => setProdModalOpen(true),
    });
  }
  if (can('ast')) {
    codeItems.push({ key: 'ast', label: 'أصول الشركة (باركود)', icon: <Barcode className="w-4 h-4" /> });
  }
  if (codeItems.length) {
    groups.push({ title: 'التكويد والأصول', items: codeItems });
  }

  const opsItems: NavItem[] = [
    { key: 'conds', label: 'الشروط المعتمدة', icon: <Scale className="w-4 h-4" /> },
    { key: 'prt', label: 'نموذج الطباعة', icon: <Printer className="w-4 h-4" /> },
  ];
  if (can('rep')) {
    opsItems.push({ key: 'rep', label: 'التقارير العامة', icon: <BarChart3 className="w-4 h-4" /> });
  }
  groups.push({ title: 'الشروط والطباعة والتقارير', items: opsItems });

  if (isAdmin) {
    groups.push({
      title: 'إعادة التأمين والإدارة',
      items: [
        { key: 'ri', label: 'اتفاقيات إعادة التأمين', icon: <Layers className="w-4 h-4" /> },
        { key: 'ra', label: 'حساب إعادة التأمين للوثيقة', icon: <Layers className="w-4 h-4" /> },
        { key: 'usr', label: 'المستخدمون والصلاحيات', icon: <UserCog className="w-4 h-4" /> },
        { key: 'sec', label: 'سجل الأمان', icon: <ShieldAlert className="w-4 h-4" /> },
      ],
    });
  }

  const isRouteActive = (k?: RouteKey) => {
    if (!k) return false;
    if (k === 'sgen' && (route === 'sgen' || route === 'gen')) return true;
    if (k === 'scar' && (route === 'scar' || route === 'car')) return true;
    return route === k;
  };

  const navContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800">
      <div className="flex items-center justify-between px-4 h-16 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          onClick={() => {
            navigate('home');
            onCloseMobile();
          }}
          className="text-base font-bold text-[#0f4c81] dark:text-sky-400 whitespace-nowrap cursor-pointer"
        >
          الحمد للتأمين العام
        </button>
        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="إغلاق القائمة"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((grp) => (
          <div key={grp.title}>
            <div className="px-2.5 mb-1.5 text-xs font-semibold text-slate-400 dark:text-slate-500">
              {grp.title}
            </div>
            <div className="space-y-0.5">
              {grp.items.map((item) => {
                const active = isRouteActive(item.key);
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      if (item.action) item.action();
                      else if (item.key) navigate(item.key);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer text-right ${
                      active
                        ? 'bg-[#0f4c81] text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 no-print sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-72 max-w-[85vw] h-full">{navContent}</div>
          <div className="flex-1 bg-black/50" onClick={onCloseMobile} />
        </div>
      )}
    </>
  );
};
