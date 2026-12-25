import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, Plus, Power, Search, Shield } from 'lucide-react';
import { useState } from 'react';
import {
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Input,
  Modal,
  PageHeader,
  StatusBadge,
  useToast,
  type DataTableColumn,
} from '../../../components/ui';
import { usePermission } from '../../../hooks/usePermission';
import { formatDateTime, parseApiError } from '../../../utils/format';
import { rolesApi } from '../../roles-permissions/services/roles-api';
import { usersApi, type UserItem } from '../services/users-api';

export function UsersPage() {
  const qc = useQueryClient();
  const toast = useToast();

  const canCreate = usePermission('users.create');
  const canUpdate = usePermission('users.update');
  const canActivate = usePermission('users.activate');
  const canAssignRoles = usePermission('users.assign_roles');

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  // Create/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserItem | null>(null);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);

  // Roles modal
  const [rolesTarget, setRolesTarget] = useState<UserItem | null>(null);
  const [assignRoleIds, setAssignRoleIds] = useState<string[]>([]);

  // Activate/deactivate confirm
  const [toggleTarget, setToggleTarget] = useState<UserItem | null>(null);

  const usersQuery = useQuery({
    queryKey: ['users', { page, search }],
    queryFn: () =>
      usersApi.list({
        page,
        limit: 20,
        q: search.trim() || undefined,
      }),
  });

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    queryFn: rolesApi.listRoles,
    enabled: canCreate || canAssignRoles,
  });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['users'] });
  };

  const openNew = () => {
    setEditing(null);
    setUsername('');
    setDisplayName('');
    setPassword('');
    setSelectedRoleIds([]);
    setModalOpen(true);
  };

  const openEdit = (u: UserItem) => {
    setEditing(u);
    setUsername(u.username);
    setDisplayName(u.displayName);
    setPassword('');
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      editing
        ? usersApi.update(editing.id, {
            displayName: displayName.trim(),
            password: password.trim() || undefined,
          })
        : usersApi.create({
            username: username.trim(),
            displayName: displayName.trim(),
            password,
            roleIds: selectedRoleIds,
          }),
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      toast.success(
        editing ? 'تم تحديث بيانات المستخدم' : 'تم إنشاء حساب المستخدم بنجاح',
      );
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const assignMutation = useMutation({
    mutationFn: () => usersApi.assignRoles(rolesTarget!.id, assignRoleIds),
    onSuccess: () => {
      invalidate();
      setRolesTarget(null);
      toast.success('تم تحديث أدوار المستخدم بنجاح');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const toggleMutation = useMutation({
    mutationFn: (target: UserItem) =>
      usersApi.setActivation(target.id, !target.isActive),
    onSuccess: (_, target) => {
      invalidate();
      setToggleTarget(null);
      toast.success(
        target.isActive ? 'تم تعطيل الحساب بنجاح' : 'تم تفعيل الحساب بنجاح',
      );
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const toggleId = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const columns: DataTableColumn<UserItem>[] = [
    {
      key: 'username',
      header: 'اسم الدخول',
      render: (r) => <span className="font-mono text-xs">{r.username}</span>,
    },
    {
      key: 'displayName',
      header: 'الاسم الظاهر',
      render: (r) => <span className="font-medium">{r.displayName}</span>,
    },
    {
      key: 'roles',
      header: 'الأدوار',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.roles.length === 0 ? (
            <span className="text-xs text-slate-400">بدون أدوار</span>
          ) : (
            r.roles.map((role) => (
              <StatusBadge key={role.id} label={role.name} tone="blue" />
            ))
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'الحالة',
      render: (r) => (
        <StatusBadge
          label={r.isActive ? 'فعال' : 'معطل'}
          tone={r.isActive ? 'emerald' : 'red'}
        />
      ),
    },
    {
      key: 'lastLogin',
      header: 'آخر دخول',
      render: (r) => (
        <span className="text-xs text-slate-600">
          {formatDateTime(r.lastLoginAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'إجراءات',
      render: (r) => (
        <div className="flex items-center gap-1">
          {canUpdate && (
            <button
              type="button"
              onClick={() => openEdit(r)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              title="تعديل"
            >
              <Edit className="h-4 w-4" />
            </button>
          )}
          {canAssignRoles && (
            <button
              type="button"
              onClick={() => {
                setRolesTarget(r);
                setAssignRoleIds(r.roles.map((x) => x.id));
              }}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              title="تعيين الأدوار"
            >
              <Shield className="h-4 w-4" />
            </button>
          )}
          {canActivate && (
            <button
              type="button"
              onClick={() => setToggleTarget(r)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              title={r.isActive ? 'تعطيل الحساب' : 'تفعيل الحساب'}
            >
              <Power className="h-4 w-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="إدارة المستخدمين"
        subtitle="إنشاء حسابات الموظفين، تعيين الأدوار، إعادة تعيين كلمات المرور، وتعطيل الحسابات"
        actions={
          canCreate && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={openNew}>
              مستخدم جديد
            </Button>
          )
        }
      />

      <Card className="p-4">
        <div className="relative max-w-md">
          <Input
            placeholder="بحث باسم الدخول أو الاسم..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={usersQuery.data?.data ?? []}
        rowKey={(r) => r.id}
        isLoading={usersQuery.isLoading}
        isError={usersQuery.isError}
        errorMessage={parseApiError(usersQuery.error)}
        emptyMessage="لا يوجد مستخدمون مطابقون"
        page={usersQuery.data?.meta.page ?? page}
        totalPages={usersQuery.data?.meta.totalPages ?? 1}
        total={usersQuery.data?.meta.total}
        onPageChange={setPage}
      />

      <Modal
        open={modalOpen}
        title={editing ? 'تعديل المستخدم' : 'إضافة مستخدم جديد'}
        onClose={() => setModalOpen(false)}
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
          {!editing && (
            <Input
              label="اسم الدخول"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="cashier1"
            />
          )}
          <Input
            label="الاسم الظاهر"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
          <Input
            label={
              editing
                ? 'كلمة مرور جديدة (اتركها فارغة لعدم التغيير)'
                : 'كلمة المرور (8 أحرف على الأقل)'
            }
            type="password"
            required={!editing}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {!editing && rolesQuery.data && (
            <div className="space-y-2">
              <div className="text-sm font-medium text-slate-700">الأدوار</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 rounded-lg border border-slate-200 p-3">
                {rolesQuery.data.map((role) => (
                  <label
                    key={role.id}
                    className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedRoleIds.includes(role.id)}
                      onChange={() =>
                        setSelectedRoleIds((prev) => toggleId(prev, role.id))
                      }
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <span>{role.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={Boolean(rolesTarget)}
        title={`تعيين أدوار — ${rolesTarget?.displayName ?? ''}`}
        onClose={() => setRolesTarget(null)}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRolesTarget(null)}>
              إلغاء
            </Button>
            <Button
              isLoading={assignMutation.isPending}
              onClick={() => assignMutation.mutate()}
            >
              حفظ الأدوار
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          {(rolesQuery.data ?? []).map((role) => (
            <label
              key={role.id}
              className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 text-sm cursor-pointer hover:bg-slate-50"
            >
              <input
                type="checkbox"
                checked={assignRoleIds.includes(role.id)}
                onChange={() =>
                  setAssignRoleIds((prev) => toggleId(prev, role.id))
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300"
              />
              <div>
                <div className="font-medium text-slate-900">{role.name}</div>
                {role.description && (
                  <div className="text-xs text-slate-500">
                    {role.description}
                  </div>
                )}
              </div>
            </label>
          ))}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'تعطيل حساب المستخدم' : 'تفعيل حساب المستخدم'}
        description={
          toggleTarget?.isActive
            ? `هل تريد تعطيل حساب "${toggleTarget.displayName}"؟ لن يتمكن من تسجيل الدخول وستبقى سجلاته التاريخية محفوظة.`
            : `هل تريد إعادة تفعيل حساب "${toggleTarget?.displayName ?? ''}"؟`
        }
        variant={toggleTarget?.isActive ? 'danger' : 'success'}
        confirmLabel={toggleTarget?.isActive ? 'تعطيل' : 'تفعيل'}
        isLoading={toggleMutation.isPending}
        onClose={() => setToggleTarget(null)}
        onConfirm={() => toggleTarget && toggleMutation.mutate(toggleTarget)}
      />
    </div>
  );
}
