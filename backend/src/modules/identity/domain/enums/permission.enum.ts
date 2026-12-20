export const PermissionCode = {
  // Users
  USERS_VIEW: 'users.view',
  USERS_CREATE: 'users.create',
  USERS_UPDATE: 'users.update',
  USERS_ACTIVATE: 'users.activate',
  USERS_ASSIGN_ROLES: 'users.assign_roles',

  // Roles & Permissions
  ROLES_VIEW: 'roles.view',
  ROLES_CREATE: 'roles.create',
  ROLES_UPDATE: 'roles.update',
  PERMISSIONS_VIEW: 'permissions.view',

  // Master Data
  CATEGORIES_VIEW: 'categories.view',
  CATEGORIES_MANAGE: 'categories.manage',
  PRODUCTS_VIEW: 'products.view',
  PRODUCTS_CREATE: 'products.create',
  PRODUCTS_UPDATE: 'products.update',
  PRODUCTS_ACTIVATE: 'products.activate',
  PARTIES_VIEW: 'parties.view',
  PARTIES_CREATE: 'parties.create',
  PARTIES_UPDATE: 'parties.update',
  PARTIES_ACTIVATE: 'parties.activate',
  PARTIES_STATEMENT: 'parties.statement',

  // Sales
  SALES_VIEW: 'sales.invoice.view',
  SALES_CREATE: 'sales.invoice.create',
  SALES_EDIT_DRAFT: 'sales.invoice.edit_draft',
  SALES_POST: 'sales.invoice.post',
  SALES_CANCEL: 'sales.invoice.cancel',
  SALES_PRINT: 'sales.invoice.print',

  // Purchases
  PURCHASES_VIEW: 'purchases.invoice.view',
  PURCHASES_CREATE: 'purchases.invoice.create',
  PURCHASES_EDIT_DRAFT: 'purchases.invoice.edit_draft',
  PURCHASES_POST: 'purchases.invoice.post',
  PURCHASES_CANCEL: 'purchases.invoice.cancel',
  PURCHASES_PRINT: 'purchases.invoice.print',

  // Cashbox, Expenses & Other Income
  CASHBOX_VIEW: 'cashbox.view',
  CASHBOX_RECEIPT: 'cashbox.receipt',
  CASHBOX_PAYMENT: 'cashbox.payment',
  CASHBOX_ADJUST: 'cashbox.adjust',
  CASHBOX_REVERSE: 'cashbox.reverse',
  CASHBOX_STATEMENT: 'cashbox.statement',
  EXPENSES_VIEW: 'expenses.view',
  EXPENSES_CREATE: 'expenses.create',
  EXPENSES_REVERSE: 'expenses.reverse',
  OTHER_INCOME_VIEW: 'other_income.view',
  OTHER_INCOME_CREATE: 'other_income.create',
  OTHER_INCOME_REVERSE: 'other_income.reverse',

  // Debts
  DEBTS_VIEW: 'debts.view',

  // Inventory
  INVENTORY_VIEW: 'inventory.view',
  INVENTORY_ADJUST: 'inventory.adjust',
  INVENTORY_LOW_STOCK: 'inventory.low_stock',
  INVENTORY_RECONCILE: 'inventory.reconcile',

  // Dashboard, Reports, Settings, Backup & Audit
  DASHBOARD_VIEW: 'dashboard.view',
  REPORTS_VIEW: 'reports.view',
  SETTINGS_VIEW: 'settings.view',
  SETTINGS_UPDATE: 'settings.update',
  BACKUP_CREATE: 'backup.create',
  BACKUP_RESTORE: 'backup.restore',
  AUDIT_VIEW: 'audit.view',
} as const;

export type PermissionCodeType =
  (typeof PermissionCode)[keyof typeof PermissionCode];

export interface PermissionDefinition {
  code: PermissionCodeType;
  name: string;
  module: string;
}

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  { code: PermissionCode.USERS_VIEW, name: 'عرض المستخدمين', module: 'users' },
  { code: PermissionCode.USERS_CREATE, name: 'إنشاء مستخدم', module: 'users' },
  { code: PermissionCode.USERS_UPDATE, name: 'تعديل مستخدم', module: 'users' },
  { code: PermissionCode.USERS_ACTIVATE, name: 'تفعيل/تعطيل مستخدم', module: 'users' },
  { code: PermissionCode.USERS_ASSIGN_ROLES, name: 'تعيين أدوار للمستخدم', module: 'users' },

  { code: PermissionCode.ROLES_VIEW, name: 'عرض الأدوار', module: 'roles' },
  { code: PermissionCode.ROLES_CREATE, name: 'إنشاء دور', module: 'roles' },
  { code: PermissionCode.ROLES_UPDATE, name: 'تعديل دور', module: 'roles' },
  { code: PermissionCode.PERMISSIONS_VIEW, name: 'عرض الصلاحيات', module: 'roles' },

  { code: PermissionCode.CATEGORIES_VIEW, name: 'عرض التصنيفات', module: 'categories' },
  { code: PermissionCode.CATEGORIES_MANAGE, name: 'إدارة التصنيفات', module: 'categories' },
  { code: PermissionCode.PRODUCTS_VIEW, name: 'عرض المنتجات', module: 'products' },
  { code: PermissionCode.PRODUCTS_CREATE, name: 'إنشاء منتج', module: 'products' },
  { code: PermissionCode.PRODUCTS_UPDATE, name: 'تعديل منتج', module: 'products' },
  { code: PermissionCode.PRODUCTS_ACTIVATE, name: 'تفعيل/تعطيل منتج', module: 'products' },
  { code: PermissionCode.PARTIES_VIEW, name: 'عرض الأطراف', module: 'parties' },
  { code: PermissionCode.PARTIES_CREATE, name: 'إنشاء طرف', module: 'parties' },
  { code: PermissionCode.PARTIES_UPDATE, name: 'تعديل طرف', module: 'parties' },
  { code: PermissionCode.PARTIES_ACTIVATE, name: 'تفعيل/تعطيل طرف', module: 'parties' },
  { code: PermissionCode.PARTIES_STATEMENT, name: 'عرض كشف حساب طرف', module: 'parties' },

  { code: PermissionCode.SALES_VIEW, name: 'عرض فواتير البيع', module: 'sales' },
  { code: PermissionCode.SALES_CREATE, name: 'إنشاء مسودة بيع', module: 'sales' },
  { code: PermissionCode.SALES_EDIT_DRAFT, name: 'تعديل مسودة بيع', module: 'sales' },
  { code: PermissionCode.SALES_POST, name: 'اعتماد فاتورة بيع', module: 'sales' },
  { code: PermissionCode.SALES_CANCEL, name: 'إلغاء/عكس فاتورة بيع', module: 'sales' },
  { code: PermissionCode.SALES_PRINT, name: 'طباعة فاتورة بيع', module: 'sales' },

  { code: PermissionCode.PURCHASES_VIEW, name: 'عرض فواتير الشراء', module: 'purchases' },
  { code: PermissionCode.PURCHASES_CREATE, name: 'إنشاء مسودة شراء', module: 'purchases' },
  { code: PermissionCode.PURCHASES_EDIT_DRAFT, name: 'تعديل مسودة شراء', module: 'purchases' },
  { code: PermissionCode.PURCHASES_POST, name: 'اعتماد فاتورة شراء', module: 'purchases' },
  { code: PermissionCode.PURCHASES_CANCEL, name: 'إلغاء/عكس فاتورة شراء', module: 'purchases' },
  { code: PermissionCode.PURCHASES_PRINT, name: 'طباعة فاتورة شراء', module: 'purchases' },

  { code: PermissionCode.CASHBOX_VIEW, name: 'عرض الصندوق', module: 'cashbox' },
  { code: PermissionCode.CASHBOX_RECEIPT, name: 'تسجيل قبض نقدي', module: 'cashbox' },
  { code: PermissionCode.CASHBOX_PAYMENT, name: 'تسجيل صرف نقدي', module: 'cashbox' },
  { code: PermissionCode.CASHBOX_ADJUST, name: 'تسوية الصندوق', module: 'cashbox' },
  { code: PermissionCode.CASHBOX_REVERSE, name: 'عكس حركة صندوق', module: 'cashbox' },
  { code: PermissionCode.CASHBOX_STATEMENT, name: 'كشف حساب الصندوق', module: 'cashbox' },
  { code: PermissionCode.EXPENSES_VIEW, name: 'عرض المصروفات', module: 'expenses' },
  { code: PermissionCode.EXPENSES_CREATE, name: 'تسجيل مصروف', module: 'expenses' },
  { code: PermissionCode.EXPENSES_REVERSE, name: 'عكس مصروف', module: 'expenses' },
  { code: PermissionCode.OTHER_INCOME_VIEW, name: 'عرض الإيرادات الأخرى', module: 'other_income' },
  { code: PermissionCode.OTHER_INCOME_CREATE, name: 'تسجيل إيراد آخر', module: 'other_income' },
  { code: PermissionCode.OTHER_INCOME_REVERSE, name: 'عكس إيراد آخر', module: 'other_income' },

  { code: PermissionCode.DEBTS_VIEW, name: 'عرض الديون', module: 'debts' },

  { code: PermissionCode.INVENTORY_VIEW, name: 'عرض المخزون', module: 'inventory' },
  { code: PermissionCode.INVENTORY_ADJUST, name: 'تسوية المخزون', module: 'inventory' },
  { code: PermissionCode.INVENTORY_LOW_STOCK, name: 'تقرير نواقص المخزون', module: 'inventory' },
  { code: PermissionCode.INVENTORY_RECONCILE, name: 'مطابقة المخزون', module: 'inventory' },

  { code: PermissionCode.DASHBOARD_VIEW, name: 'عرض لوحة المعلومات', module: 'dashboard' },
  { code: PermissionCode.REPORTS_VIEW, name: 'عرض التقارير', module: 'reports' },
  { code: PermissionCode.SETTINGS_VIEW, name: 'عرض الإعدادات', module: 'settings' },
  { code: PermissionCode.SETTINGS_UPDATE, name: 'تعديل الإعدادات', module: 'settings' },
  { code: PermissionCode.BACKUP_CREATE, name: 'إنشاء نسخة احتياطية', module: 'backups' },
  { code: PermissionCode.BACKUP_RESTORE, name: 'استعادة نسخة احتياطية', module: 'backups' },
  { code: PermissionCode.AUDIT_VIEW, name: 'عرض سجل التدقيق', module: 'audit' },
];
