import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import {
  PERMISSION_CATALOG,
  PermissionCode,
  type PermissionCodeType,
} from '../src/modules/identity/domain/enums/permission.enum.js';

const prisma = new PrismaClient();

const ROLE_DEFINITIONS: Array<{
  code: string;
  name: string;
  description: string;
  permissions: PermissionCodeType[];
}> = [
  {
    code: 'SYSTEM_ADMIN',
    name: 'مدير النظام',
    description: 'صلاحيات كاملة لإدارة النظام والمستخدمين والإعدادات والنسخ الاحتياطي',
    permissions: PERMISSION_CATALOG.map((p) => p.code),
  },
  {
    code: 'OWNER',
    name: 'مالك المتجر',
    description: 'قراءة لوحة المعلومات والتقارير فقط',
    permissions: [
      PermissionCode.DASHBOARD_VIEW,
      PermissionCode.REPORTS_VIEW,
      PermissionCode.CASHBOX_STATEMENT,
      PermissionCode.PARTIES_STATEMENT,
      PermissionCode.DEBTS_VIEW,
      PermissionCode.INVENTORY_VIEW,
      PermissionCode.INVENTORY_LOW_STOCK,
    ],
  },
  {
    code: 'ACCOUNTANT',
    name: 'المحاسب',
    description: 'الاطلاع على السجلات المالية والتقارير وكشوف الحساب',
    permissions: [
      PermissionCode.DASHBOARD_VIEW,
      PermissionCode.REPORTS_VIEW,
      PermissionCode.SALES_VIEW,
      PermissionCode.PURCHASES_VIEW,
      PermissionCode.CASHBOX_VIEW,
      PermissionCode.CASHBOX_STATEMENT,
      PermissionCode.EXPENSES_VIEW,
      PermissionCode.OTHER_INCOME_VIEW,
      PermissionCode.DEBTS_VIEW,
      PermissionCode.PARTIES_VIEW,
      PermissionCode.PARTIES_STATEMENT,
      PermissionCode.INVENTORY_VIEW,
      PermissionCode.AUDIT_VIEW,
    ],
  },
  {
    code: 'CASHIER',
    name: 'أمين الصندوق',
    description: 'إدارة حركات الصندوق والتحصيل والدفع والمصروفات والإيرادات الأخرى',
    permissions: [
      PermissionCode.DASHBOARD_VIEW,
      PermissionCode.CASHBOX_VIEW,
      PermissionCode.CASHBOX_RECEIPT,
      PermissionCode.CASHBOX_PAYMENT,
      PermissionCode.CASHBOX_STATEMENT,
      PermissionCode.EXPENSES_VIEW,
      PermissionCode.EXPENSES_CREATE,
      PermissionCode.OTHER_INCOME_VIEW,
      PermissionCode.OTHER_INCOME_CREATE,
      PermissionCode.DEBTS_VIEW,
      PermissionCode.PARTIES_VIEW,
      PermissionCode.SALES_VIEW,
      PermissionCode.PURCHASES_VIEW,
    ],
  },
  {
    code: 'SALES_CLERK',
    name: 'موظف المبيعات',
    description: 'إنشاء مسودات المبيعات وعرض الفواتير والعملاء والمنتجات',
    permissions: [
      PermissionCode.DASHBOARD_VIEW,
      PermissionCode.PRODUCTS_VIEW,
      PermissionCode.CATEGORIES_VIEW,
      PermissionCode.PARTIES_VIEW,
      PermissionCode.SALES_VIEW,
      PermissionCode.SALES_CREATE,
      PermissionCode.SALES_EDIT_DRAFT,
      PermissionCode.SALES_PRINT,
    ],
  },
  {
    code: 'INVENTORY_CLERK',
    name: 'موظف المخزون والمشتريات',
    description: 'إدارة المنتجات والمشتريات وحركات وتسويات المخزون',
    permissions: [
      PermissionCode.DASHBOARD_VIEW,
      PermissionCode.CATEGORIES_VIEW,
      PermissionCode.CATEGORIES_MANAGE,
      PermissionCode.PRODUCTS_VIEW,
      PermissionCode.PRODUCTS_CREATE,
      PermissionCode.PRODUCTS_UPDATE,
      PermissionCode.PRODUCTS_ACTIVATE,
      PermissionCode.PARTIES_VIEW,
      PermissionCode.PURCHASES_VIEW,
      PermissionCode.PURCHASES_CREATE,
      PermissionCode.PURCHASES_EDIT_DRAFT,
      PermissionCode.PURCHASES_PRINT,
      PermissionCode.INVENTORY_VIEW,
      PermissionCode.INVENTORY_ADJUST,
      PermissionCode.INVENTORY_LOW_STOCK,
    ],
  },
];

async function main() {
  console.log('Seeding permissions...');
  const permissionMap = new Map<string, string>();
  for (const perm of PERMISSION_CATALOG) {
    const saved = await prisma.permission.upsert({
      where: { code: perm.code },
      update: { name: perm.name, module: perm.module },
      create: perm,
    });
    permissionMap.set(saved.code, saved.id);
  }

  console.log('Seeding baseline roles...');
  let adminRoleId: string | null = null;
  for (const roleDef of ROLE_DEFINITIONS) {
    const role = await prisma.role.upsert({
      where: { code: roleDef.code },
      update: {
        name: roleDef.name,
        description: roleDef.description,
        isSystemRole: true,
      },
      create: {
        code: roleDef.code,
        name: roleDef.name,
        description: roleDef.description,
        isSystemRole: true,
      },
    });

    if (role.code === 'SYSTEM_ADMIN') adminRoleId = role.id;

    for (const permCode of roleDef.permissions) {
      const permissionId = permissionMap.get(permCode);
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        update: {},
        create: { roleId: role.id, permissionId },
      });
    }
  }

  console.log('Seeding initial admin user...');
  const adminUsername = process.env.ADMIN_USERNAME ?? 'admin';
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'Admin@12345';
  const passwordHash = await argon2.hash(adminPassword, {
    type: argon2.argon2id,
  });

  const adminUser = await prisma.user.upsert({
    where: { username: adminUsername },
    update: {},
    create: {
      username: adminUsername,
      displayName: 'مدير النظام',
      passwordHash,
      isActive: true,
    },
  });

  if (adminRoleId) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: adminUser.id, roleId: adminRoleId } },
      update: {},
      create: { userId: adminUser.id, roleId: adminRoleId },
    });
  }

  console.log('Seeding store settings, units, and default cashbox...');
  const existingSettings = await prisma.storeSettings.findFirst();
  if (!existingSettings) {
    await prisma.storeSettings.create({
      data: {
        storeName: 'متجر المحاسبة المصغر',
        currencyCode: 'YER',
        currencyName: 'ريال يمني',
        defaultReorderLevel: '5.000',
        allowWalkInSales: true,
        updatedBy: adminUser.id,
      },
    });
  }

  const defaultUnits = [
    { name: 'قطعة', symbol: 'قطعة', allowDecimals: false },
    { name: 'كيلو', symbol: 'كجم', allowDecimals: true },
    { name: 'كرتون', symbol: 'كرتون', allowDecimals: false },
    { name: 'علبة', symbol: 'علبة', allowDecimals: false },
    { name: 'متر', symbol: 'م', allowDecimals: true },
    { name: 'لتر', symbol: 'ل', allowDecimals: true },
  ];
  for (const unit of defaultUnits) {
    await prisma.unit.upsert({
      where: { name: unit.name },
      update: {},
      create: { ...unit, createdBy: adminUser.id },
    });
  }

  const existingCashbox = await prisma.cashbox.findFirst({
    where: { isActive: true },
  });
  if (!existingCashbox) {
    await prisma.cashbox.create({
      data: {
        name: 'الصندوق الرئيسي',
        openingBalance: '0.00',
        currentBalance: '0.00',
        isActive: true,
        createdBy: adminUser.id,
      },
    });
  }

  console.log('Seeding default expense and income categories...');
  const defaultExpenseCategories = [
    { name: 'إيجار', description: 'إيجار المحل أو المستودع' },
    { name: 'كهرباء ومياه', description: 'فواتير الخدمات والمرافق' },
    { name: 'رواتب وأجور', description: 'رواتب الموظفين والعمالة' },
    { name: 'نقل ومواصلات', description: 'مصاريف الشحن والتوصيل' },
    { name: 'صيانة ومستلزمات', description: 'صيانة ومصروفات تشغيلية متنوعة' },
  ];
  for (const cat of defaultExpenseCategories) {
    await prisma.expenseCategory.upsert({
      where: { name: cat.name },
      update: {},
      create: { ...cat, createdBy: adminUser.id },
    });
  }

  const defaultIncomeCategories = [
    { name: 'إيرادات متنوعة', description: 'إيرادات غير ناتجة عن المبيعات' },
    { name: 'عمولات مكتسبة', description: 'عمولات وخدمات إضافية' },
    { name: 'تأجير أو عوائد أخرى', description: 'عوائد تشغيلية أخرى' },
  ];
  for (const cat of defaultIncomeCategories) {
    await prisma.incomeCategory.upsert({
      where: { name: cat.name },
      update: {},
      create: { ...cat, createdBy: adminUser.id },
    });
  }

  console.log('Seed complete.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
