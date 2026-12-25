import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  DataTable,
  Input,
  MoneyDisplay,
  PageHeader,
  Select,
  StatusBadge,
  type BadgeTone,
  type DataTableColumn,
} from '../../../components/ui';
import {
  formatDateTime,
  formatQty,
  parseApiError,
} from '../../../utils/format';
import { InventorySubNav } from '../components/InventorySubNav';
import { useInventoryMovements, useProductStock } from '../hooks/useInventory';
import type {
  InventoryMovementItem,
  InventoryMovementType,
} from '../types/inventory.types';

const MOVEMENT_META: Record<
  InventoryMovementType,
  { label: string; tone: BadgeTone }
> = {
  OPENING_STOCK: { label: 'رصيد افتتاحي', tone: 'blue' },
  PURCHASE: { label: 'شراء', tone: 'emerald' },
  SALE: { label: 'بيع', tone: 'indigo' },
  ADJUSTMENT_IN: { label: 'تسوية زيادة', tone: 'emerald' },
  ADJUSTMENT_OUT: { label: 'تسوية نقص', tone: 'amber' },
  REVERSAL: { label: 'حركة عكس', tone: 'red' },
};

function getSourceLink(sourceType: string, sourceId: string): string | null {
  switch (sourceType) {
    case 'SALES_INVOICE':
    case 'SALES_INVOICE_REVERSAL':
      return `/sales/${sourceId}`;
    case 'PURCHASE_INVOICE':
    case 'PURCHASE_INVOICE_REVERSAL':
      return `/purchases/${sourceId}`;
    case 'STOCK_ADJUSTMENT':
    case 'STOCK_ADJUSTMENT_REVERSAL':
      return `/inventory/adjustments/${sourceId}`;
    default:
      return null;
  }
}

export function InventoryMovementsPage() {
  const { productId } = useParams<{ productId?: string }>();
  const [movementType, setMovementType] = useState<InventoryMovementType | ''>(
    '',
  );
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const { data: productStock } = useProductStock(productId);
  const { data, isLoading, isError, error } = useInventoryMovements({
    productId,
    movementType,
    from: from || undefined,
    to: to || undefined,
    page,
    limit: 25,
  });

  const columns: DataTableColumn<InventoryMovementItem>[] = [
    {
      key: 'date',
      header: 'التاريخ والوقت',
      render: (m) => (
        <span className="text-xs text-slate-600">
          {formatDateTime(m.movementDate)}
        </span>
      ),
    },
    ...(productId
      ? []
      : [
          {
            key: 'product',
            header: 'المنتج',
            render: (m: InventoryMovementItem) => (
              <Link
                to={`/inventory/products/${m.productId}/movements`}
                className="font-medium text-slate-900 hover:underline"
              >
                {m.productName}{' '}
                <span className="font-mono text-xs text-slate-500">
                  ({m.productCode})
                </span>
              </Link>
            ),
          },
        ]),
    {
      key: 'type',
      header: 'نوع الحركة',
      render: (m) => {
        const meta = MOVEMENT_META[m.movementType] ?? {
          label: m.movementType,
          tone: 'slate' as BadgeTone,
        };
        return <StatusBadge label={meta.label} tone={meta.tone} />;
      },
    },
    {
      key: 'in',
      header: 'وارد',
      render: (m) =>
        Number(m.quantityIn) > 0 ? (
          <span className="font-mono font-semibold text-emerald-700" dir="ltr">
            +{formatQty(m.quantityIn)}
          </span>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
    {
      key: 'out',
      header: 'صادر',
      render: (m) =>
        Number(m.quantityOut) > 0 ? (
          <span className="font-mono font-semibold text-red-700" dir="ltr">
            -{formatQty(m.quantityOut)}
          </span>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
    {
      key: 'balanceAfter',
      header: 'الرصيد بعد الحركة',
      render: (m) => (
        <span className="font-mono font-semibold text-slate-900" dir="ltr">
          {formatQty(m.balanceAfter)} {m.unitName}
        </span>
      ),
    },
    {
      key: 'unitCost',
      header: 'تكلفة الوحدة',
      render: (m) =>
        m.unitCost ? <MoneyDisplay amount={m.unitCost} /> : <span>—</span>,
    },
    {
      key: 'source',
      header: 'المصدر / البيان',
      render: (m) => {
        const link = getSourceLink(m.sourceType, m.sourceId);
        return (
          <div className="max-w-xs truncate text-xs text-slate-600">
            {link ? (
              <Link to={link} className="font-medium text-blue-700 hover:underline">
                {m.description || m.sourceType}
              </Link>
            ) : (
              <span>{m.description || m.sourceType}</span>
            )}
          </div>
        );
      },
    },
    {
      key: 'actor',
      header: 'المستخدم',
      render: (m) => (
        <span className="text-xs text-slate-600">{m.createdByName ?? '—'}</span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={
          productStock
            ? `سجل حركة المنتج: ${productStock.productName}`
            : 'سجل حركات المخزون'
        }
        subtitle={
          productStock
            ? `الرمز: ${productStock.productCode} · الكمية الحالية: ${formatQty(productStock.currentQuantity)} ${productStock.unitName}`
            : 'كافة الحركات المخزنية المعتمدة (وارد، صادر، تسويات، وعكس)'
        }
        actions={
          productId && (
            <Link to="/inventory">
              <Button variant="secondary" icon={<ArrowRight className="h-4 w-4" />}>
                العودة لأرصدة المخزون
              </Button>
            </Link>
          )
        }
      />

      <InventorySubNav />

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Select
            label="نوع الحركة"
            value={movementType}
            onChange={(e) => {
              setMovementType(e.target.value as InventoryMovementType | '');
              setPage(1);
            }}
          >
            <option value="">جميع الحركات</option>
            <option value="OPENING_STOCK">رصيد افتتاحي</option>
            <option value="PURCHASE">شراء</option>
            <option value="SALE">بيع</option>
            <option value="ADJUSTMENT_IN">تسوية زيادة</option>
            <option value="ADJUSTMENT_OUT">تسوية نقص</option>
            <option value="REVERSAL">حركة عكس</option>
          </Select>

          <Input
            label="من تاريخ"
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />

          <Input
            label="إلى تاريخ"
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />

          <div className="flex items-end">
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => {
                setMovementType('');
                setFrom('');
                setTo('');
                setPage(1);
              }}
            >
              إعادة تعيين
            </Button>
          </div>
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        rowKey={(m) => m.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={parseApiError(error, 'تعذر تحميل سجل حركات المخزون')}
        emptyMessage="لا توجد حركات مخزون مطابقة للفترة المحددة"
        page={data?.meta.page ?? 1}
        totalPages={data?.meta.totalPages ?? 1}
        total={data?.meta.total}
        onPageChange={setPage}
      />
    </div>
  );
}
