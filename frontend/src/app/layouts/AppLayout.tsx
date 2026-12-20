import {
  BarChart3,
  Boxes,
  DatabaseBackup,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Scale,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Users,
  Wallet,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../features/auth/context/AuthContext';

const NAV_ITEMS = [
  { to: '/', label: 'لوحة المعلومات', icon: LayoutDashboard, end: true },
  { to: '/sales', label: 'المبيعات', icon: ShoppingCart },
  { to: '/purchases', label: 'المشتريات', icon: ShoppingBag },
  { to: '/products', label: 'المنتجات', icon: FileSpreadsheet },
  { to: '/parties', label: 'العملاء والموردون', icon: Users },
  { to: '/cashbox', label: 'الصندوق والمالية', icon: Wallet },
  { to: '/debts', label: 'الديون وكشوف الحساب', icon: Scale },
  { to: '/inventory', label: 'المخزون', icon: Boxes },
  { to: '/reports', label: 'التقارير', icon: BarChart3 },
  { to: '/settings', label: 'الإعدادات', icon: Settings },
  { to: '/backups', label: 'النسخ الاحتياطي', icon: DatabaseBackup },
];

export function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="w-64 shrink-0 border-l border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h1 className="text-lg font-bold text-slate-900">
            نظام المحاسبة المصغر
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            الريال اليمني (YER) · متجر واحد
          </p>
        </div>
        <nav className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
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
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div className="text-sm font-medium text-slate-600">
            {user ? `مرحباً، ${user.displayName}` : 'نظام المحاسبة المصغر'}
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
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

        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
