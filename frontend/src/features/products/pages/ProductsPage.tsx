import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Edit,
  Plus,
  Power,
  Search,
} from 'lucide-react';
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
import { formatQty, parseApiError } from '../../../utils/format';
import {
  productsApi,
  type CategoryItem,
  type ProductItem,
  type UnitItem,
} from '../services/products-api';

type TabKey = 'products' | 'categories' | 'units';

export function ProductsPage() {
  const qc = useQueryClient();
  const toast = useToast();

  const canCreateProduct = usePermission('products.create');
  const canUpdateProduct = usePermission('products.update');
  const canToggleProduct = usePermission('products.activate');
  const canManageCats = usePermission('categories.manage');
  const canViewInventory = usePermission('inventory.view');

  const [tab, setTab] = useState<TabKey>('products');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');

  // Product modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [pCode, setPCode] = useState('');
  const [pName, setPName] = useState('');
  const [pCategoryId, setPCategoryId] = useState('');
  const [pUnitId, setPUnitId] = useState('');
  const [pPrice, setPPrice] = useState('0.00');
  const [pCost, setPCost] = useState('0.00');
  const [pReorder, setPReorder] = useState('5');
  const [pOpeningQty, setPOpeningQty] = useState('');
  const [pOpeningCost, setPOpeningCost] = useState('');
  const [pOpeningNote, setPOpeningNote] = useState('');

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryItem | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Unit modal
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<UnitItem | null>(null);
  const [uName, setUName] = useState('');
  const [uSymbol, setUSymbol] = useState('');
  const [uDecimals, setUDecimals] = useState(true);

  const productsQuery = useQuery({
    queryKey: ['products', { page, search, categoryFilter, activeFilter }],
    queryFn: () =>
      productsApi.listProducts({
        page,
        limit: 20,
        search: search.trim() || undefined,
        categoryId: categoryFilter || undefined,
        isActive: activeFilter || undefined,
      }),
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => productsApi.listCategories(false),
  });

  const unitsQuery = useQuery({
    queryKey: ['units'],
    queryFn: () => productsApi.listUnits(false),
  });

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ['products'] });
    void qc.invalidateQueries({ queryKey: ['categories'] });
    void qc.invalidateQueries({ queryKey: ['units'] });
    void qc.invalidateQueries({ queryKey: ['lookup-products-active'] });
  };

  const openNewProduct = () => {
    setEditingProduct(null);
    setPCode('');
    setPName('');
    setPCategoryId('');
    setPUnitId(unitsQuery.data?.find((u) => u.isActive)?.id ?? '');
    setPPrice('0.00');
    setPCost('0.00');
    setPReorder('5');
    setPOpeningQty('');
    setPOpeningCost('');
    setPOpeningNote('');
    setProductModalOpen(true);
  };

  const openEditProduct = (p: ProductItem) => {
    setEditingProduct(p);
    setPCode(p.code);
    setPName(p.name);
    setPCategoryId(p.categoryId ?? '');
    setPUnitId(p.unitId);
    setPPrice(p.sellingPrice);
    setPCost(p.referenceCost);
    setPReorder(p.reorderLevel);
    setPOpeningQty('');
    setPOpeningCost('');
    setPOpeningNote('');
    setProductModalOpen(true);
  };

  const saveProductMutation = useMutation({
    mutationFn: () => {
      if (editingProduct) {
        return productsApi.updateProduct(editingProduct.id, {
          code: pCode.trim(),
          name: pName.trim(),
          categoryId: pCategoryId || null,
          unitId: pUnitId,
          sellingPrice: pPrice,
          referenceCost: pCost,
          reorderLevel: pReorder,
        });
      }
      return productsApi.createProduct({
        code: pCode.trim(),
        name: pName.trim(),
        categoryId: pCategoryId || null,
        unitId: pUnitId,
        sellingPrice: pPrice,
        referenceCost: pCost,
        reorderLevel: pReorder || undefined,
        openingQuantity: pOpeningQty.trim() || undefined,
        openingUnitCost: pOpeningCost.trim() || undefined,
        openingNote: pOpeningNote.trim() || undefined,
      });
    },
    onSuccess: () => {
      invalidateAll();
      setProductModalOpen(false);
      toast.success(
        editingProduct ? 'تم تحديث بيانات المنتج' : 'تم إنشاء المنتج بنجاح',
      );
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const toggleProductMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      productsApi.setProductStatus(id, isActive),
    onSuccess: (_, vars) => {
      invalidateAll();
      toast.success(vars.isActive ? 'تم تفعيل المنتج' : 'تم تعطيل المنتج');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const saveCatMutation = useMutation({
    mutationFn: () =>
      editingCat
        ? productsApi.updateCategory(editingCat.id, {
            name: catName.trim(),
            description: catDesc.trim() || null,
          })
        : productsApi.createCategory({
            name: catName.trim(),
            description: catDesc.trim() || undefined,
          }),
    onSuccess: () => {
      invalidateAll();
      setCatModalOpen(false);
      toast.success(editingCat ? 'تم تحديث التصنيف' : 'تم إضافة التصنيف');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const toggleCatMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      productsApi.setCategoryStatus(id, isActive),
    onSuccess: () => {
      invalidateAll();
      toast.success('تم تحديث حالة التصنيف');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const saveUnitMutation = useMutation({
    mutationFn: () =>
      editingUnit
        ? productsApi.updateUnit(editingUnit.id, {
            name: uName.trim(),
            symbol: uSymbol.trim() || null,
            allowDecimals: uDecimals,
          })
        : productsApi.createUnit({
            name: uName.trim(),
            symbol: uSymbol.trim() || undefined,
            allowDecimals: uDecimals,
          }),
    onSuccess: () => {
      invalidateAll();
      setUnitModalOpen(false);
      toast.success(editingUnit ? 'تم تحديث الوحدة' : 'تم إضافة الوحدة');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const toggleUnitMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      productsApi.setUnitStatus(id, isActive),
    onSuccess: () => {
      invalidateAll();
      toast.success('تم تحديث حالة الوحدة');
    },
    onError: (err) => toast.error(parseApiError(err)),
  });

  const productColumns: DataTableColumn<ProductItem>[] = [
    {
      key: 'code',
      header: 'الرمز',
      render: (r) => <span className="font-mono text-xs">{r.code}</span>,
    },
    {
      key: 'name',
      header: 'اسم المنتج',
      render: (r) => <span className="font-medium">{r.name}</span>,
    },
    {
      key: 'category',
      header: 'التصنيف',
      render: (r) => r.categoryName ?? '—',
    },
    {
      key: 'unit',
      header: 'الوحدة',
      render: (r) => r.unitName,
    },
    {
      key: 'sellingPrice',
      header: 'سعر البيع',
      render: (r) => <MoneyDisplay amount={r.sellingPrice} />,
    },
    {
      key: 'avgCost',
      header: 'متوسط التكلفة',
      render: (r) => <MoneyDisplay amount={r.avgCost} />,
    },
    {
      key: 'qty',
      header: 'الكمية المتوفرة',
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="font-mono font-semibold">
            {formatQty(r.currentQuantity)}
          </span>
          {r.isLowStock && <StatusBadge label="منخفض" tone="amber" />}
        </div>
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
          {canUpdateProduct && (
            <button
              type="button"
              onClick={() => openEditProduct(r)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              title="تعديل"
            >
              <Edit className="h-4 w-4" />
            </button>
          )}
          {canViewInventory && (
            <Link
              to={`/inventory/products/${r.id}/movements`}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              title="سجل حركة المخزون"
            >
              <Activity className="h-4 w-4" />
            </Link>
          )}
          {canToggleProduct && (
            <button
              type="button"
              onClick={() =>
                toggleProductMutation.mutate({ id: r.id, isActive: !r.isActive })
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

  const categoryColumns: DataTableColumn<CategoryItem>[] = [
    { key: 'name', header: 'اسم التصنيف', render: (r) => r.name },
    { key: 'desc', header: 'الوصف', render: (r) => r.description ?? '—' },
    {
      key: 'count',
      header: 'عدد المنتجات',
      render: (r) => r.productsCount,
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
      render: (r) =>
        canManageCats ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setEditingCat(r);
                setCatName(r.name);
                setCatDesc(r.description ?? '');
                setCatModalOpen(true);
              }}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              title="تعديل"
            >
              <Edit className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                toggleCatMutation.mutate({ id: r.id, isActive: !r.isActive })
              }
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              title={r.isActive ? 'تعطيل' : 'تفعيل'}
            >
              <Power className="h-4 w-4" />
            </button>
          </div>
        ) : null,
    },
  ];

  const unitColumns: DataTableColumn<UnitItem>[] = [
    { key: 'name', header: 'اسم الوحدة', render: (r) => r.name },
    { key: 'symbol', header: 'الرمز', render: (r) => r.symbol ?? '—' },
    {
      key: 'decimals',
      header: 'تقبل الكسور',
      render: (r) => (r.allowDecimals ? 'نعم' : 'لا'),
    },
    { key: 'count', header: 'عدد المنتجات', render: (r) => r.productsCount },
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
      render: (r) =>
        canManageCats ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setEditingUnit(r);
                setUName(r.name);
                setUSymbol(r.symbol ?? '');
                setUDecimals(r.allowDecimals);
                setUnitModalOpen(true);
              }}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              title="تعديل"
            >
              <Edit className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                toggleUnitMutation.mutate({ id: r.id, isActive: !r.isActive })
              }
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              title={r.isActive ? 'تعطيل' : 'تفعيل'}
            >
              <Power className="h-4 w-4" />
            </button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="المنتجات والتصنيفات ووحدات القياس"
        subtitle="إدارة دليل المنتجات والأسعار والتكاليف المرجعية والكميات الافتتاحية"
        actions={
          <>
            {tab === 'products' && canCreateProduct && (
              <Button icon={<Plus className="h-4 w-4" />} onClick={openNewProduct}>
                منتج جديد
              </Button>
            )}
            {tab === 'categories' && canManageCats && (
              <Button
                icon={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setEditingCat(null);
                  setCatName('');
                  setCatDesc('');
                  setCatModalOpen(true);
                }}
              >
                تصنيف جديد
              </Button>
            )}
            {tab === 'units' && canManageCats && (
              <Button
                icon={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setEditingUnit(null);
                  setUName('');
                  setUSymbol('');
                  setUDecimals(true);
                  setUnitModalOpen(true);
                }}
              >
                وحدة جديدة
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {(
          [
            ['products', 'المنتجات'],
            ['categories', 'التصنيفات'],
            ['units', 'وحدات القياس'],
          ] as Array<[TabKey, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              tab === key
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'products' && (
        <>
          <Card className="p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="relative">
                <Input
                  placeholder="بحث برمز أو اسم المنتج..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="pl-9"
                />
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              </div>
              <Select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">كل التصنيفات</option>
                {(categoriesQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Select
                value={activeFilter}
                onChange={(e) => {
                  setActiveFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">الكل (فعال ومعطل)</option>
                <option value="true">الفعالة فقط</option>
                <option value="false">المعطلة فقط</option>
              </Select>
            </div>
          </Card>

          <DataTable
            columns={productColumns}
            data={productsQuery.data?.data ?? []}
            rowKey={(r) => r.id}
            isLoading={productsQuery.isLoading}
            isError={productsQuery.isError}
            errorMessage={parseApiError(productsQuery.error)}
            emptyMessage="لا توجد منتجات مسجلة"
            page={productsQuery.data?.meta.page ?? page}
            totalPages={productsQuery.data?.meta.totalPages ?? 1}
            total={productsQuery.data?.meta.total}
            onPageChange={setPage}
          />
        </>
      )}

      {tab === 'categories' && (
        <DataTable
          columns={categoryColumns}
          data={categoriesQuery.data ?? []}
          rowKey={(r) => r.id}
          isLoading={categoriesQuery.isLoading}
          isError={categoriesQuery.isError}
          errorMessage={parseApiError(categoriesQuery.error)}
          emptyMessage="لا توجد تصنيفات"
        />
      )}

      {tab === 'units' && (
        <DataTable
          columns={unitColumns}
          data={unitsQuery.data ?? []}
          rowKey={(r) => r.id}
          isLoading={unitsQuery.isLoading}
          isError={unitsQuery.isError}
          errorMessage={parseApiError(unitsQuery.error)}
          emptyMessage="لا توجد وحدات قياس"
        />
      )}

      {/* Product Modal */}
      <Modal
        open={productModalOpen}
        title={editingProduct ? 'تعديل المنتج' : 'إضافة منتج جديد'}
        onClose={() => setProductModalOpen(false)}
        size="lg"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setProductModalOpen(false)}
            >
              إلغاء
            </Button>
            <Button
              isLoading={saveProductMutation.isPending}
              onClick={() => saveProductMutation.mutate()}
            >
              حفظ
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="رمز المنتج"
            required
            value={pCode}
            onChange={(e) => setPCode(e.target.value)}
            placeholder="PRD-001"
          />
          <Input
            label="اسم المنتج"
            required
            value={pName}
            onChange={(e) => setPName(e.target.value)}
            placeholder="قهوة يمني"
          />
          <Select
            label="التصنيف"
            value={pCategoryId}
            onChange={(e) => setPCategoryId(e.target.value)}
          >
            <option value="">بدون تصنيف</option>
            {(categoriesQuery.data ?? [])
              .filter((c) => c.isActive || c.id === pCategoryId)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </Select>
          <Select
            label="وحدة القياس"
            required
            value={pUnitId}
            onChange={(e) => setPUnitId(e.target.value)}
          >
            <option value="">-- اختر الوحدة --</option>
            {(unitsQuery.data ?? [])
              .filter((u) => u.isActive || u.id === pUnitId)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
          </Select>
          <Input
            label="سعر البيع (YER)"
            type="number"
            step="0.01"
            min="0"
            required
            value={pPrice}
            onChange={(e) => setPPrice(e.target.value)}
          />
          <Input
            label="التكلفة المرجعية (YER)"
            type="number"
            step="0.01"
            min="0"
            required
            value={pCost}
            onChange={(e) => setPCost(e.target.value)}
          />
          <Input
            label="حد إعادة الطلب"
            type="number"
            step="0.001"
            min="0"
            value={pReorder}
            onChange={(e) => setPReorder(e.target.value)}
          />

          {!editingProduct && (
            <>
              <div className="sm:col-span-2 border-t border-slate-200 pt-3">
                <p className="text-xs font-semibold text-slate-600 mb-3">
                  رصيد افتتاحي اختياري (يُسجل كحركة مخزون موثقة OPENING_STOCK)
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    label="الكمية الافتتاحية"
                    type="number"
                    step="0.001"
                    min="0"
                    value={pOpeningQty}
                    onChange={(e) => setPOpeningQty(e.target.value)}
                  />
                  <Input
                    label="تكلفة الوحدة الافتتاحية"
                    type="number"
                    step="0.01"
                    min="0"
                    value={pOpeningCost}
                    onChange={(e) => setPOpeningCost(e.target.value)}
                    placeholder="تستخدم التكلفة المرجعية"
                  />
                  <Input
                    label="ملاحظة"
                    value={pOpeningNote}
                    onChange={(e) => setPOpeningNote(e.target.value)}
                    placeholder="جرد بداية المدة"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* Category Modal */}
      <Modal
        open={catModalOpen}
        title={editingCat ? 'تعديل التصنيف' : 'تصنيف جديد'}
        onClose={() => setCatModalOpen(false)}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCatModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              isLoading={saveCatMutation.isPending}
              onClick={() => saveCatMutation.mutate()}
            >
              حفظ
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="اسم التصنيف"
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
          />
          <Textarea
            label="الوصف"
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
          />
        </div>
      </Modal>

      {/* Unit Modal */}
      <Modal
        open={unitModalOpen}
        title={editingUnit ? 'تعديل وحدة القياس' : 'وحدة قياس جديدة'}
        onClose={() => setUnitModalOpen(false)}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setUnitModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              isLoading={saveUnitMutation.isPending}
              onClick={() => saveUnitMutation.mutate()}
            >
              حفظ
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="اسم الوحدة"
            required
            value={uName}
            onChange={(e) => setUName(e.target.value)}
          />
          <Input
            label="الرمز"
            value={uSymbol}
            onChange={(e) => setUSymbol(e.target.value)}
          />
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={uDecimals}
              onChange={(e) => setUDecimals(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>السماح بكميات عشرية (مثل الوزن والمتر)</span>
          </label>
        </div>
      </Modal>
    </div>
  );
}
