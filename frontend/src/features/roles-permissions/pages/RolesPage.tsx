import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, Plus, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  StatusBadge,
  Textarea,
  useToast,
} from '../../../components/ui';
import { usePermission } from '../../../hooks/usePermission';
import { parseApiError } from '../../../utils/format';
import {
  rolesApi,
  type PermissionItem,
  type RoleItem,
} from '../services/roles-api';

const MODULE_LABELS: Record<string, string> = {
  users: 'المستخدمون',
  roles: 'الأدوار والصلاحيات',
  categories: 'التصنيفات والوحدات',
  products: 'المنتجات',
  parties: 'العملاء والموردون',
  sales: 'المبيعات',
  purchases: 'المشتريات',
  cashbox: 'الصندوق',
  expenses: 'المصروفات',
  other_income: 'الإيرادات الأخرى',
  debts: 'الديون',
  inventory: 'المخزون',
  dashboard: 'لوحة المعلومات',
  reports: 'التقارير',
  settings: 'الإعدادات',
  backups: 'النسخ الاحتياطي',
  audit: 'سجل التدقيق',
};

export function RolesPage() {
  const qc = useQueryClient();
  const toast = useToast();

  const canCreate = usePermission('roles.create');
  const canUpdate = usePermission('roles.update');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RoleItem | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    queryFn: rolesApi.listRoles,
  });

  const permissionsQuery = useQuery({
    queryKey: ['permissions'],
    queryFn: rolesApi.listPermissions,
  });

  const groupedPermissions = useMemo(() => {
    const map = new Map<string, PermissionItem[]>();
    for (const perm of permissionsQuery.data ?? []) {
      const list = map.get(perm.module) ?? [];
      list.push(perm);
      map.set(perm.module, list);
    }
    return Array.from(map.entries());
  }, [permissionsQuery.data]);

  const openNew = () => {
    setEditing(null);
    setCode('');
    setName('');
    setDescription('');
    setSelectedCodes([]);
    setModalOpen(true);
  };

  const openEdit = (role: RoleItem) => {
    setEditing(role);
    setCode(role.code);
    setName(role.name);
    setDescription(role.description ?? '');
    setSelectedCodes([...(role.permissions ?? [])]);
    setModalOpen(true);
  };

  const toggleCode = (permCode: string) => {
    setSelectedCodes((prev) =>
      prev.includes(permCode)
        ? prev.filter((c) => c !== permCode)
        : [...prev, permCode],
    );
  };

  const toggleModule = (perms: PermissionItem[]) => {
    const codes = perms.map((p) => p.code);
    const allSelected = codes.every((c) => selectedCodes.includes(c));
    setSelectedCodes((prev) =>
      allSelected
        ? prev.filter((c) => !codes.includes(c))
        : [...new Set([...prev, ...codes])],
    );
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      editing
        ? rolesApi.updateRole(editing.id, {
            name: name.trim(),
            description: description.trim() || null,
            permissionCodes: selectedCodes,
          })
        : rolesApi.createRole({
            code: code.trim().toUpperCase(),
            name: name.trim(),
            description: description.trim() || null,
            permissionCodes: selectedCodes,
          }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roles'] });
      setModalOpen(false);
      toast.success(
        editing ? 'تم تحديث الدور والصلاحيات' : 'تم إنشاء الدور بنجاح',
      );
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="الأدوار والصلاحيات"
        subtitle="التحكم في مصفوفة الصلاحيات المطبقة على الخادم (Deny-by-default)"
        actions={
          canCreate && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={openNew}>
              دور جديد
            </Button>
          )
        }
      />

      {rolesQuery.isLoading && (
        <Card className="p-8 text-center text-slate-500">
          جارٍ تحميل الأدوار...
        </Card>
      )}
      {rolesQuery.isError && (
        <Card className="p-8 text-center text-red-600">
          {parseApiError(rolesQuery.error)}
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {(rolesQuery.data ?? []).map((role) => (
          <Card key={role.id} className="flex flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-slate-700" />
                  <h3 className="font-bold text-slate-900">{role.name}</h3>
                </div>
                {role.isSystemRole && (
                  <StatusBadge label="نظام أساسي" tone="indigo" />
                )}
              </div>
              <div className="mt-1 font-mono text-xs text-slate-400">
                {role.code}
              </div>
              {role.description && (
                <p className="mt-2 text-sm text-slate-600">
                  {role.description}
                </p>
              )}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-xs text-slate-500">
                عدد الصلاحيات: <strong>{role.permissions?.length ?? 0}</strong>
              </span>
              {canUpdate && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Edit className="h-3.5 w-3.5" />}
                  onClick={() => openEdit(role)}
                >
                  تعديل الصلاحيات
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? `تعديل دور: ${editing.name}` : 'إنشاء دور مخصص'}
        onClose={() => setModalOpen(false)}
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              isLoading={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              حفظ
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {!editing && (
              <Input
                label="رمز الدور (إنجليزي)"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="AUDITOR"
              />
            )}
            <Input
              label="اسم الدور"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <Textarea
            label="الوصف"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="space-y-3">
            <div className="text-sm font-bold text-slate-800">
              مصفوفة الصلاحيات ({selectedCodes.length} محددة)
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {groupedPermissions.map(([moduleKey, perms]) => {
                const allSelected = perms.every((p) =>
                  selectedCodes.includes(p.code),
                );
                return (
                  <div
                    key={moduleKey}
                    className="rounded-lg border border-slate-200 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                      <span className="text-sm font-semibold text-slate-900">
                        {MODULE_LABELS[moduleKey] ?? moduleKey}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleModule(perms)}
                        className="text-xs text-blue-600 hover:underline"
                      >
                        {allSelected ? 'إلغاء الكل' : 'تحديد الكل'}
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {perms.map((perm) => (
                        <label
                          key={perm.code}
                          className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selectedCodes.includes(perm.code)}
                            onChange={() => toggleCode(perm.code)}
                            className="h-3.5 w-3.5 rounded border-slate-300"
                          />
                          <span>{perm.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
