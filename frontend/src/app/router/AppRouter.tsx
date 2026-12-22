import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../../features/auth/components/ProtectedRoute';
import { RequirePermission } from '../../features/auth/components/RequirePermission';
import { LoginPage } from '../../features/auth/pages/LoginPage';
import { BackupsPage } from '../../features/backups/pages/BackupsPage';
import { DashboardPage } from '../../features/dashboard/pages/DashboardPage';
import { InventoryMovementsPage } from '../../features/inventory/pages/InventoryMovementsPage';
import { InventoryOverviewPage } from '../../features/inventory/pages/InventoryOverviewPage';
import { InventoryReconciliationPage } from '../../features/inventory/pages/InventoryReconciliationPage';
import { LowStockPage } from '../../features/inventory/pages/LowStockPage';
import { StockAdjustmentDetailPage } from '../../features/inventory/pages/StockAdjustmentDetailPage';
import { StockAdjustmentFormPage } from '../../features/inventory/pages/StockAdjustmentFormPage';
import { StockAdjustmentsListPage } from '../../features/inventory/pages/StockAdjustmentsListPage';
import { PurchaseInvoiceDetailPage } from '../../features/purchases/pages/PurchaseInvoiceDetailPage';
import { PurchaseInvoiceFormPage } from '../../features/purchases/pages/PurchaseInvoiceFormPage';
import { PurchaseInvoicePrintPage } from '../../features/purchases/pages/PurchaseInvoicePrintPage';
import { PurchasesListPage } from '../../features/purchases/pages/PurchasesListPage';
import { CashboxReportPage } from '../../features/reports/pages/CashboxReportPage';
import { ExpensesIncomesReportPage } from '../../features/reports/pages/ExpensesIncomesReportPage';
import { InventoryReportPage } from '../../features/reports/pages/InventoryReportPage';
import { LowStockReportPage } from '../../features/reports/pages/LowStockReportPage';
import { PartyBalancesReportPage } from '../../features/reports/pages/PartyBalancesReportPage';
import { PurchasesReportPage } from '../../features/reports/pages/PurchasesReportPage';
import { ReportsHomePage } from '../../features/reports/pages/ReportsHomePage';
import { SalesReportPage } from '../../features/reports/pages/SalesReportPage';
import { SalesInvoiceDetailPage } from '../../features/sales/pages/SalesInvoiceDetailPage';
import { SalesInvoiceFormPage } from '../../features/sales/pages/SalesInvoiceFormPage';
import { SalesInvoicePrintPage } from '../../features/sales/pages/SalesInvoicePrintPage';
import { SalesListPage } from '../../features/sales/pages/SalesListPage';
import { SettingsPage } from '../../features/settings/pages/SettingsPage';
import { AppLayout } from '../layouts/AppLayout';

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
            <Route element={<RequirePermission permission="dashboard.view" />}>
              <Route index element={<DashboardPage />} />
            </Route>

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

            {/* Inventory Module */}
            <Route element={<RequirePermission permission="inventory.view" />}>
              <Route path="inventory" element={<InventoryOverviewPage />} />
              <Route path="inventory/movements" element={<InventoryMovementsPage />} />
              <Route
                path="inventory/products/:productId/movements"
                element={<InventoryMovementsPage />}
              />
              <Route
                path="inventory/adjustments"
                element={<StockAdjustmentsListPage />}
              />
              <Route
                path="inventory/adjustments/:id"
                element={<StockAdjustmentDetailPage />}
              />
            </Route>
            <Route element={<RequirePermission permission="inventory.low_stock" />}>
              <Route path="inventory/low-stock" element={<LowStockPage />} />
            </Route>
            <Route element={<RequirePermission permission="inventory.adjust" />}>
              <Route
                path="inventory/adjustments/new"
                element={<StockAdjustmentFormPage />}
              />
              <Route
                path="inventory/adjustments/:id/edit"
                element={<StockAdjustmentFormPage />}
              />
            </Route>
            <Route element={<RequirePermission permission="inventory.reconcile" />}>
              <Route
                path="inventory/reconciliation"
                element={<InventoryReconciliationPage />}
              />
            </Route>

            {/* Reports Module */}
            <Route element={<RequirePermission permission="reports.view" />}>
              <Route path="reports" element={<ReportsHomePage />} />
              <Route path="reports/sales" element={<SalesReportPage />} />
              <Route path="reports/purchases" element={<PurchasesReportPage />} />
              <Route
                path="reports/expenses-incomes"
                element={<ExpensesIncomesReportPage />}
              />
              <Route
                path="reports/customer-balances"
                element={<PartyBalancesReportPage kind="CUSTOMER" />}
              />
              <Route
                path="reports/supplier-balances"
                element={<PartyBalancesReportPage kind="SUPPLIER" />}
              />
              <Route path="reports/cashbox" element={<CashboxReportPage />} />
              <Route path="reports/inventory" element={<InventoryReportPage />} />
              <Route path="reports/low-stock" element={<LowStockReportPage />} />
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

            {/* Settings Module */}
            <Route element={<RequirePermission permission="settings.view" />}>
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* Backups Module */}
            <Route
              element={
                <RequirePermission anyOf={['backup.create', 'backup.restore']} />
              }
            >
              <Route path="backups" element={<BackupsPage />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
