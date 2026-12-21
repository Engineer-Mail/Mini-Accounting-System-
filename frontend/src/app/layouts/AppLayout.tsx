import {
  BarChart3,
  Boxes,
  DatabaseBackup,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useState, type ComponentType } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../features/auth/context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  end?: boolean;
  anyOf?: string[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    label: 'لوحة المعلومات',
    icon: LayoutDashboard,
    end: true,
    anyOf: ['dashboard.view'],
  },
  {
    to: '/sales',
    label: 'المبيعات',
    icon: ShoppingCart,
    anyOf: ['sales.invoice.view'],
  },
  {
    to: '/purchases',
    label: 'المشتريات',
    icon: ShoppingBag,
    anyOf: ['purchases.invoice.view'],
  },
  {
    to: '/products',
    label: 'المنتجات والتصنيفات',
    icon: FileSpreadsheet,
    anyOf: ['products.view', 'categories.view'],
  },
  {
    to: '/parties',
    label: 'العملاء والموردون',
    icon: Users,
    anyOf: ['parties.view'],
  },
  {
    to: '/cashbox',
    label: 'الصندوق والمالية',
    icon: Wallet,
    anyOf: [
      'cashbox.view',
      'cashbox.statement',
      'expenses.view',
      'other_income.view',
    ],
  },
  {
    to: '/debts',
    label: 'الديون وكشوف الحساب',
    icon: Scale,
    anyOf: ['debts.view', 'parties.statement'],
  },
  {
    to: '/inventory',
    label: 'المخزون',
    icon: Boxes,
    anyOf: ['inventory.view', 'inventory.low_stock'],
  },
  {
    to: '/reports',
    label: 'التقارير',
    icon: BarChart3,
    anyOf: ['reports.view'],
  },
  {
    to: '/users',
    label: 'المستخدمون',
    icon: UserCog,
    anyOf: ['users.view'],
  },
  {
    to: '/roles',
    label: 'الأدوار والصلاحيات',
    icon: ShieldCheck,
    anyOf: ['roles.view'],
  },
  {
    to: '/audit-logs',
    label: 'سجل التدقيق',
    icon: History,
    anyOf: ['audit.view'],
  },
  {
    to: '/settings',
    label: 'الإعدادات',
    icon: Settings,
    anyOf: ['settings.view'],
  },
  {
    to: '/backups',
    label: 'النسخ الاحتياطي',
    icon: DatabaseBackup,
    anyOf: ['backup.create', 'backup.restore'],
  },
];

export function AppLayout() {
  const { user, logout, hasPermission } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleItems = NAV_ITEMS.filter(
    (item) =>
      !item.anyOf ||
      item.anyOf.length === 0 ||
      item.anyOf.some((code) => hasPermission(code)),
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden print:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 right-0 z-40 w-64 shrink-0 border-l border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 print:hidden ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              نظام المحاسبة المصغر
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              الريال اليمني (YER) · متجر واحد
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
            aria-label="إغلاق القائمة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="max-h-[calc(100vh-76px)] space-y-1 overflow-y-auto p-3">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6 print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="فتح القائمة"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-sm font-medium text-slate-600">
              {user ? `مرحباً، ${user.displayName}` : 'نظام المحاسبة المصغر'}
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 sm:inline-flex">
              {user?.roles.map((r) => r.name).join(' · ') || 'Release 1'}
            </span>
            {user && (
              <button
                type="button"
                onClick={() => void logout()}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>خروج</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
