import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, FileText, Plus, Power, Scale, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  MoneyDisplay,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
  useToast,
  type DataTableColumn,
} from '../../../components/ui';
import { usePermission } from '../../../hooks/usePermission';
import { parseApiError, toDateInputValue } from '../../../utils/format';
import {
  partiesApi,
  type PartyItem,
  type PartyType,
} from '../services/parties-api';

const PARTY_TYPE_LABELS: Record<PartyType, string> = {
  CUSTOMER: 'عميل',
  SUPPLIER: 'مورد',
  BOTH: 'عميل ومورد',
};

export function PartiesPage() {
  const qc = useQueryClient();
  const toast = useToast();

  const canCreate = usePermission('parties.create');
  const canUpdate = usePermission('parties.update');
  const canToggle = usePermission('parties.activate');
  const canStatement = usePermission('parties.statement');

  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');

  // Create/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PartyItem | null>(null);
  const [partyType, setPartyType] = useState<PartyType>('CUSTOMER');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Opening balance modal (AL-028)
  const [openingTarget, setOpeningTarget] = useState<PartyItem | null>(null);
  const [openingKind, setOpeningKind] = useState<'RECEIVABLE' | 'PAYABLE'>(
    'RECEIVABLE',
  );
  const [openingAmount, setOpeningAmount] = useState('');
  const [openingDate, setOpeningDate] = useState(toDateInputValue());
  const [openingNote, setOpeningNote] = useState('');

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['parties', { page, typeFilter, search }],
    queryFn: () =>
      partiesApi.list({
        page,
        limit: 20,
        type: typeFilter || undefined,
        search: search.trim() || undefined,
      }),
  });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['parties'] });
    void qc.invalidateQueries({ queryKey: ['lookup-customers-active'] });
    void qc.invalidateQueries({ queryKey: ['lookup-suppliers-active'] });
    void qc.invalidateQueries({ queryKey: ['debts-summary'] });
  };

  const openNew = () => {
    setEditing(null);
    setPartyType(typeFilter === 'SUPPLIER' ? 'SUPPLIER' : 'CUSTOMER');
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (p: PartyItem) => {
    setEditing(p);
    setPartyType(p.partyType);
    setName(p.name);
    setPhone(p.phone ?? '');
    setEmail(p.email ?? '');
    setAddress(p.address ?? '');
    setNotes(p.notes ?? '');
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      editing
        ? partiesApi.update(editing.id, {
            partyType,
            name: name.trim(),
            phone: phone.trim() || null,
            email: email.trim() || null,
            address: address.trim() || null,
            notes: notes.trim() || null,
          })
        : partiesApi.create({
            partyType,
            name: name.trim(),
            phone: phone.trim() || undefined,
            email: email.trim() || undefined,
            address: address.trim() || undefined,
            notes: notes.trim() || undefined,
          }),
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      toast.success(editing ? 'تم تحديث بيانات الطرف' : 'تم إضافة الطرف بنجاح');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      partiesApi.setStatus(id, isActive),
    onSuccess: () => {
      invalidate();
      toast.success('تم تحديث حالة الطرف');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const openingMutation = useMutation({
    mutationFn: () =>
      partiesApi.postOpeningBalance(openingTarget!.id, {
        kind: openingKind,
        amount: openingAmount,
        entryDate: `${openingDate}T12:00:00Z`,
        note: openingNote.trim(),
      }),
    onSuccess: () => {
      invalidate();
      setOpeningTarget(null);
      setOpeningAmount('');
      setOpeningNote('');
      toast.success('تم تسجيل الرصيد الافتتاحي في كشف حساب الطرف');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const columns: DataTableColumn<PartyItem>[] = [
    {
      key: 'name',
      header: 'الاسم',
      render: (r) => <span className="font-medium">{r.name}</span>,
    },
    {
      key: 'type',
      header: 'النوع',
      render: (r) => (
        <StatusBadge
          label={PARTY_TYPE_LABELS[r.partyType]}
          tone={
            r.partyType === 'CUSTOMER'
              ? 'blue'
              : r.partyType === 'SUPPLIER'
                ? 'indigo'
                : 'emerald'
          }
        />
      ),
    },
    { key: 'phone', header: 'الهاتف', render: (r) => r.phone ?? '—' },
    {
      key: 'receivable',
      header: 'لنا عليه (عميل)',
      render: (r) => (
        <MoneyDisplay
          amount={r.receivableBalance}
          className={Number(r.receivableBalance) > 0 ? 'text-emerald-700 font-semibold' : ''}
        />
      ),
    },
    {
      key: 'payable',
      header: 'علينا له (مورد)',
      render: (r) => (
        <MoneyDisplay
          amount={r.payableBalance}
          className={Number(r.payableBalance) > 0 ? 'text-red-600 font-semibold' : ''}
        />
      ),
    },
    {
      key: 'status',
      header: 'الحالة',
      render: (r) => (
        <StatusBadge
          label={r.isActive ? 'فعال' : 'معطل'}
          tone={r.isActive ? 'emerald' : 'slate'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'إجراءات',
      render: (r) => (
        <div className="flex items-center gap-1">
          {canUpdate && (
            <>
              <button
                type="button"
                onClick={() => openEdit(r)}
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                title="تعديل"
              >
                <Edit className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpeningTarget(r);
                  setOpeningKind(
                    r.partyType === 'SUPPLIER' ? 'PAYABLE' : 'RECEIVABLE',
                  );
                  setOpeningAmount('');
                  setOpeningNote('');
                }}
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                title="رصيد افتتاحي"
              >
                <Scale className="h-4 w-4" />
              </button>
            </>
          )}
          {canStatement && (
            <Link
              to="/debts"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              title="كشف الحساب"
            >
              <FileText className="h-4 w-4" />
            </Link>
          )}
          {canToggle && (
            <button
              type="button"
              onClick={() =>
                toggleMutation.mutate({ id: r.id, isActive: !r.isActive })
              }
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              title={r.isActive ? 'تعطيل' : 'تفعيل'}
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
        title="العملاء والموردون (جدول أطراف موحد)"
        subtitle="إدارة حسابات العملاء والموردين والأرصدة الافتتاحية وكشوف الحساب"
        actions={
          canCreate && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={openNew}>
              طرف جديد
            </Button>
          )
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {(
          [
            ['', 'الكل'],
            ['CUSTOMER', 'العملاء'],
            ['SUPPLIER', 'الموردون'],
            ['BOTH', 'عميل ومورد'],
          ] as Array<[string, string]>
        ).map(([val, label]) => (
          <button
            key={val || 'all'}
            type="button"
            onClick={() => {
              setTypeFilter(val);
              setPage(1);
            }}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              typeFilter === val
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Card className="p-4">
        <div className="relative max-w-md">
          <Input
            placeholder="بحث بالاسم أو رقم الهاتف..."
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
        data={data?.data ?? []}
        rowKey={(r) => r.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={parseApiError(error)}
        emptyMessage="لا توجد أطراف مسجلة"
        page={data?.meta.page ?? page}
        totalPages={data?.meta.totalPages ?? 1}
        total={data?.meta.total}
        onPageChange={setPage}
      />

      <Modal
        open={modalOpen}
        title={editing ? 'تعديل بيانات الطرف' : 'إضافة طرف جديد'}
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
          <Select
            label="نوع الطرف"
            required
            value={partyType}
            onChange={(e) => setPartyType(e.target.value as PartyType)}
          >
            <option value="CUSTOMER">عميل</option>
            <option value="SUPPLIER">مورد</option>
            <option value="BOTH">عميل ومورد معاً</option>
          </Select>
          <Input
            label="الاسم"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="الهاتف"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label="البريد الإلكتروني"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Input
            label="العنوان"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <Textarea
            label="ملاحظات"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </Modal>

      <Modal
        open={Boolean(openingTarget)}
        title={`تسجيل رصيد افتتاحي — ${openingTarget?.name ?? ''}`}
        onClose={() => setOpeningTarget(null)}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setOpeningTarget(null)}
            >
              إلغاء
            </Button>
            <Button
              isLoading={openingMutation.isPending}
              onClick={() => openingMutation.mutate()}
            >
              ترحيل الرصيد
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
            يؤثر الرصيد الافتتاحي في كشف حساب الطرف فقط ولا ينشئ حركة في الصندوق
            أو المخزون.
          </p>
          <Select
            label="طبيعة الرصيد"
            value={openingKind}
            onChange={(e) =>
              setOpeningKind(e.target.value as 'RECEIVABLE' | 'PAYABLE')
            }
          >
            {(openingTarget?.partyType === 'CUSTOMER' ||
              openingTarget?.partyType === 'BOTH') && (
              <option value="RECEIVABLE">مدين (مستحق للمتجر على العميل)</option>
            )}
            {(openingTarget?.partyType === 'SUPPLIER' ||
              openingTarget?.partyType === 'BOTH') && (
              <option value="PAYABLE">دائن (مستحق للمورد على المتجر)</option>
            )}
          </Select>
          <Input
            label="المبلغ (YER)"
            type="number"
            step="0.01"
            min="0.01"
            required
            value={openingAmount}
            onChange={(e) => setOpeningAmount(e.target.value)}
          />
          <Input
            label="التاريخ"
            type="date"
            required
            value={openingDate}
            onChange={(e) => setOpeningDate(e.target.value)}
          />
          <Textarea
            label="البيان / المرجع (إلزامي)"
            required
            value={openingNote}
            onChange={(e) => setOpeningNote(e.target.value)}
            placeholder="رصيد افتتاحي من السجلات الورقية"
          />
        </div>
      </Modal>
    </div>
  );
}
