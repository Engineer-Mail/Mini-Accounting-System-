import {
  AlertTriangle,
  Boxes,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Users,
  Wallet,
  Building2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, PageHeader } from '../../../components/ui';

const REPORT_CARDS = [
  {
    to: '/reports/sales',
    title: 'تقرير المبيعات',
    description:
      'صافي المبيعات المعتمدة حسب الفترة مع استبعاد المسودات والفواتير الملغاة وتفاصيل التحصيل والمتبقي.',
    icon: ShoppingCart,
    accent: 'bg-blue-50 text-blue-700',
  },
  {
    to: '/reports/purchases',
    title: 'تقرير المشتريات',
    description:
      'فواتير المشتريات المعتمدة حسب المورد أو المنتج مع إجمالي المدفوع والمتبقي للموردين.',
    icon: ShoppingBag,
    accent: 'bg-indigo-50 text-indigo-700',
  },
  {
    to: '/reports/expenses-incomes',
    title: 'تقرير المصروفات والإيرادات الأخرى',
    description:
      'ملخص وتفاصيل المصروفات والإيرادات غير الناتجة عن المبيعات المطابقة لحركات الصندوق.',
    icon: Receipt,
    accent: 'bg-rose-50 text-rose-700',
  },
  {
    to: '/reports/customer-balances',
    title: 'تقرير أرصدة العملاء',
    description:
      'المبالغ المستحقة على العملاء حتى تاريخ محدد مطابقة لكشوف الحساب الفردية.',
    icon: Users,
    accent: 'bg-emerald-50 text-emerald-700',
  },
  {
    to: '/reports/supplier-balances',
    title: 'تقرير أرصدة الموردين',
    description:
      'المبالغ المستحقة للموردين حتى تاريخ محدد مطابقة لكشوف الحساب الفردية.',
    icon: Building2,
    accent: 'bg-purple-50 text-purple-700',
  },
  {
    to: '/reports/cashbox',
    title: 'تقرير حركة الصندوق',
    description:
      'الرصيد الافتتاحي، المقبوضات، المدفوعات، والرصيد الختامي مع سجل الحركات النقدية.',
    icon: Wallet,
    accent: 'bg-teal-50 text-teal-700',
  },
  {
    to: '/reports/inventory',
    title: 'تقرير المخزون والحركة',
    description:
      'الكميات الافتتاحية، الوارد، الصادر، الرصيد الختامي، والتقييم الإداري بمتوسط التكلفة.',
    icon: Boxes,
    accent: 'bg-slate-100 text-slate-700',
  },
  {
    to: '/reports/low-stock',
    title: 'تقرير المنتجات منخفضة المخزون',
    description:
      'جميع المنتجات التي وصلت إلى حد إعادة الطلب أو نفدت مع مقدار النقص.',
    icon: AlertTriangle,
    accent: 'bg-amber-50 text-amber-700',
  },
];

export function ReportsHomePage() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="التقارير المالية والتشغيلية"
        subtitle="جميع التقارير تعتمد على السجلات المعتمدة فقط وتدعم الفلترة والطباعة المباشرة عبر المتصفح"
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {REPORT_CARDS.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.to} to={item.to} className="group block">
              <Card className="h-full p-5 transition-all group-hover:border-slate-400 group-hover:shadow-md">
                <div
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${item.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3.5 text-base font-bold text-slate-900 group-hover:text-slate-700">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
