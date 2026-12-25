import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../auth/context/AuthContext';

const TABS = [
  {
    to: '/inventory',
    label: 'أرصدة المخزون',
    icon: Boxes,
    end: true,
    permission: 'inventory.view',
  },
  {
    to: '/inventory/movements',
    label: 'سجل الحركات',
    icon: ArrowLeftRight,
    permission: 'inventory.view',
  },
  {
    to: '/inventory/low-stock',
    label: 'نواقص المخزون',
    icon: AlertTriangle,
    permission: 'inventory.low_stock',
  },
  {
    to: '/inventory/adjustments',
    label: 'تسويات المخزون',
    icon: SlidersHorizontal,
    permission: 'inventory.view',
  },
  {
    to: '/inventory/reconciliation',
    label: 'مطابقة المخزون',
    icon: CheckCircle2,
    permission: 'inventory.reconcile',
  },
];

export function InventorySubNav() {
  const { hasPermission } = useAuth();
  const visible = TABS.filter((tab) => hasPermission(tab.permission));

  return (
    <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3 print:hidden">
      {visible.map((tab) => {
        const Icon = tab.icon;
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            <span>{tab.label}</span>
          </NavLink>
        );
      })}
    </div>
  );
}
