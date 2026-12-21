import { useQuery } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../../features/auth/components/ProtectedRoute';
import { RequirePermission } from '../../features/auth/components/RequirePermission';
import { LoginPage } from '../../features/auth/pages/LoginPage';
import { PurchaseInvoiceDetailPage } from '../../features/purchases/pages/PurchaseInvoiceDetailPage';
import { PurchaseInvoiceFormPage } from '../../features/purchases/pages/PurchaseInvoiceFormPage';
import { PurchaseInvoicePrintPage } from '../../features/purchases/pages/PurchaseInvoicePrintPage';
import { PurchasesListPage } from '../../features/purchases/pages/PurchasesListPage';
import { SalesInvoiceDetailPage } from '../../features/sales/pages/SalesInvoiceDetailPage';
import { SalesInvoiceFormPage } from '../../features/sales/pages/SalesInvoiceFormPage';
import { SalesInvoicePrintPage } from '../../features/sales/pages/SalesInvoicePrintPage';
import { SalesListPage } from '../../features/sales/pages/SalesListPage';
import { apiClient } from '../../services/api/api-client';
import type { ApiSuccess, HealthResponse } from '../../types/api.types';
import { AppLayout } from '../layouts/AppLayout';

function DashboardHome() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      const response = await apiClient.get<ApiSuccess<HealthResponse>>('/health');
      return response.data;
    },
  });

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">
          مرحباً بك في نظام المحاسبة المصغر
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          تم تهيئة هيكل المشروع الأساسي والاتصال بالخادم وفق قواعد المحاسبة
          المعتمدة (عملة واحدة YER، نقداً فقط، جدول أطراف موحد).
        </p>

        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
          <div className="font-semibold text-slate-800">حالة الخادم (API):</div>
          {isLoading && (
            <p className="mt-1 text-slate-500">جارٍ التحقق من الاتصال...</p>
          )}
          {isError && (
            <p className="mt-1 text-amber-700">
              تعذر الاتصال بالخادم حالياً — تأكد من تشغيل Backend على المنفذ
              3000.
            </p>
          )}
          {data && (
            <p className="mt-1 text-emerald-700">
              متصل بنجاح · الحالة: <strong>{data.data.status}</strong> · المعرّف:{' '}
              <code className="text-xs">{data.meta.requestId}</code>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function ModulePlaceholder({ title }: { title: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <h2 className="text-lg font-semibold text-slate-800">{title}</h2>
      <p className="mt-2 text-sm text-slate-500">
        سيتم تنفيذ هذه الوحدة في المراحل القادمة وفق خطة التنفيذ المعتمدة.
      </p>
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardHome />} />

            <Route element={<RequirePermission permission="sales.invoice.view" />}>
              <Route path="sales" element={<SalesListPage />} />
              <Route path="sales/:id" element={<SalesInvoiceDetailPage />} />
            </Route>
            <Route element={<RequirePermission permission="sales.invoice.create" />}>
              <Route path="sales/new" element={<SalesInvoiceFormPage />} />
            </Route>
            <Route element={<RequirePermission permission="sales.invoice.edit_draft" />}>
              <Route path="sales/:id/edit" element={<SalesInvoiceFormPage />} />
            </Route>
            <Route element={<RequirePermission permission="sales.invoice.print" />}>
              <Route path="sales/:id/print" element={<SalesInvoicePrintPage />} />
            </Route>

            <Route element={<RequirePermission permission="purchases.invoice.view" />}>
              <Route path="purchases" element={<PurchasesListPage />} />
              <Route path="purchases/:id" element={<PurchaseInvoiceDetailPage />} />
            </Route>
            <Route element={<RequirePermission permission="purchases.invoice.create" />}>
              <Route path="purchases/new" element={<PurchaseInvoiceFormPage />} />
            </Route>
            <Route element={<RequirePermission permission="purchases.invoice.edit_draft" />}>
              <Route path="purchases/:id/edit" element={<PurchaseInvoiceFormPage />} />
            </Route>
            <Route element={<RequirePermission permission="purchases.invoice.print" />}>
              <Route path="purchases/:id/print" element={<PurchaseInvoicePrintPage />} />
            </Route>

            <Route
              element={
                <RequirePermission anyOf={['products.view', 'categories.view']} />
              }
            >
              <Route
                path="products"
                element={<ModulePlaceholder title="المنتجات والتصنيفات" />}
              />
            </Route>

            <Route element={<RequirePermission permission="parties.view" />}>
              <Route
                path="parties"
                element={<ModulePlaceholder title="العملاء والموردون (جدول موحد)" />}
              />
            </Route>

            <Route
              element={
                <RequirePermission
                  anyOf={[
                    'cashbox.view',
                    'cashbox.statement',
                    'expenses.view',
                    'other_income.view',
                  ]}
                />
              }
            >
              <Route
                path="cashbox"
                element={<ModulePlaceholder title="الصندوق والمصروفات والإيرادات" />}
              />
            </Route>

            <Route
              element={
                <RequirePermission anyOf={['debts.view', 'parties.statement']} />
              }
            >
              <Route
                path="debts"
                element={<ModulePlaceholder title="الديون وكشوف الحساب" />}
              />
            </Route>

            <Route
              element={
                <RequirePermission anyOf={['inventory.view', 'inventory.low_stock']} />
              }
            >
              <Route
                path="inventory"
                element={<ModulePlaceholder title="المخزون والتسويات" />}
              />
            </Route>

            <Route element={<RequirePermission permission="reports.view" />}>
              <Route
                path="reports"
                element={<ModulePlaceholder title="التقارير" />}
              />
            </Route>

            <Route element={<RequirePermission permission="users.view" />}>
              <Route
                path="users"
                element={<ModulePlaceholder title="إدارة المستخدمين" />}
              />
            </Route>

            <Route element={<RequirePermission permission="roles.view" />}>
              <Route
                path="roles"
                element={<ModulePlaceholder title="الأدوار والصلاحيات" />}
              />
            </Route>

            <Route element={<RequirePermission permission="audit.view" />}>
              <Route
                path="audit-logs"
                element={<ModulePlaceholder title="سجل التدقيق" />}
              />
            </Route>

            <Route element={<RequirePermission permission="settings.view" />}>
              <Route
                path="settings"
                element={<ModulePlaceholder title="إعدادات المتجر" />}
              />
            </Route>

            <Route
              element={
                <RequirePermission anyOf={['backup.create', 'backup.restore']} />
              }
            >
              <Route
                path="backups"
                element={<ModulePlaceholder title="النسخ الاحتياطي والاستعادة" />}
              />
            </Route>
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
