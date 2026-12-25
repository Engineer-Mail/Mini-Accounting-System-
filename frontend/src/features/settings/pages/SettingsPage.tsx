import { Hash, Lock, Save, Store } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  Button,
  Card,
  ConfirmDialog,
  Input,
  PageHeader,
  StatusBadge,
  Textarea,
  useToast,
} from '../../../components/ui';
import { formatDateTime, parseApiError } from '../../../utils/format';
import { useAuth } from '../../auth/context/AuthContext';
import {
  useInvoiceNumbering,
  useSettingsMutations,
  useStoreSettings,
} from '../hooks/useSettings';

export function SettingsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canUpdate = hasPermission('settings.update');

  const {
    data: store,
    isLoading: loadingStore,
    isError: storeError,
    error: storeErrObj,
  } = useStoreSettings();
  const {
    data: numbering,
    isLoading: loadingNumbering,
  } = useInvoiceNumbering();
  const { saveStore, saveNumbering } = useSettingsMutations();

  // Store settings state
  const [storeName, setStoreName] = useState('');
  const [currencyCode, setCurrencyCode] = useState('YER');
  const [currencyName, setCurrencyName] = useState('ريال يمني');
  const [defaultReorderLevel, setDefaultReorderLevel] = useState('5.000');
  const [allowWalkInSales, setAllowWalkInSales] = useState(true);
  const [storePhone, setStorePhone] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [invoiceFooterNote, setInvoiceFooterNote] = useState('');

  // Invoice numbering state
  const [salesStart, setSalesStart] = useState('1');
  const [purchaseStart, setPurchaseStart] = useState('1');
  const [confirmNumberingOpen, setConfirmNumberingOpen] = useState(false);

  useEffect(() => {
    if (!store) return;
    setStoreName(store.storeName);
    setCurrencyCode(store.currencyCode);
    setCurrencyName(store.currencyName);
    setDefaultReorderLevel(store.defaultReorderLevel);
    setAllowWalkInSales(store.allowWalkInSales);
    setStorePhone(store.storePhone ?? '');
    setStoreAddress(store.storeAddress ?? '');
    setInvoiceFooterNote(store.invoiceFooterNote ?? '');
  }, [store]);

  useEffect(() => {
    if (!numbering) return;
    setSalesStart(String(numbering.salesNextNumber));
    setPurchaseStart(String(numbering.purchaseNextNumber));
  }, [numbering]);

  const handleSaveStore = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await saveStore.mutateAsync({
        storeName: storeName.trim(),
        currencyCode: store?.isCurrencyLocked ? undefined : currencyCode.trim(),
        currencyName: store?.isCurrencyLocked ? undefined : currencyName.trim(),
        defaultReorderLevel: defaultReorderLevel.trim(),
        allowWalkInSales,
        storePhone: storePhone.trim() || null,
        storeAddress: storeAddress.trim() || null,
        invoiceFooterNote: invoiceFooterNote.trim() || null,
      });
      toast.success('تم حفظ إعدادات المتجر بنجاح');
    } catch (err) {
      toast.error(parseApiError(err, 'تعذر حفظ إعدادات المتجر'));
    }
  };

  const handleConfirmNumbering = async () => {
    if (!numbering) return;
    try {
      await saveNumbering.mutateAsync({
        year: numbering.year,
        salesInvoiceStartNumber: Number(salesStart),
        purchaseInvoiceStartNumber: Number(purchaseStart),
        defaultReorderLevel: defaultReorderLevel.trim(),
      });
      toast.success('تم تحديث إعدادات ترقيم الفواتير بنجاح');
      setConfirmNumberingOpen(false);
    } catch (err) {
      toast.error(parseApiError(err, 'تعذر تحديث ترقيم الفواتير'));
      setConfirmNumberingOpen(false);
    }
  };

  if (loadingStore || loadingNumbering) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        جارٍ تحميل إعدادات النظام...
      </div>
    );
  }

  if (storeError) {
    return (
      <Card className="p-6 text-center text-red-600">
        {parseApiError(storeErrObj, 'تعذر تحميل إعدادات المتجر')}
      </Card>
    );
  }

  const previewSales = numbering
    ? `S-${numbering.year}-${String(Math.max(1, Number(salesStart) || 1)).padStart(6, '0')}`
    : '';
  const previewPurchase = numbering
    ? `P-${numbering.year}-${String(Math.max(1, Number(purchaseStart) || 1)).padStart(6, '0')}`
    : '';

  return (
    <div className="space-y-6">
      <PageHeader
        title="إعدادات المتجر وترقيم الفواتير"
        subtitle="إدارة هوية المتجر، العملة المعتمدة، حد إعادة الطلب الافتراضي، وتسلسل أرقام الفواتير"
      />

      {!canUpdate && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          وضع القراءة فقط — لا تملك صلاحية تعديل الإعدادات.
        </div>
      )}

      {/* Store Settings Form */}
      <form onSubmit={handleSaveStore}>
        <Card className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <Store className="h-5 w-5 text-slate-700" />
              <h3 className="text-base font-bold text-slate-900">
                بيانات المتجر والإعدادات العامة
              </h3>
            </div>
            {store && (
              <span className="text-xs text-slate-500">
                آخر تحديث: {formatDateTime(store.updatedAt)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              label="اسم المتجر"
              required
              disabled={!canUpdate}
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
            />
            <Input
              label="رقم هاتف المتجر"
              disabled={!canUpdate}
              placeholder="مثال: 770000000"
              value={storePhone}
              onChange={(e) => setStorePhone(e.target.value)}
            />
            <Input
              label="العنوان"
              disabled={!canUpdate}
              placeholder="عنوان المتجر الظاهر في ترويسة الفواتير والتقارير"
              value={storeAddress}
              onChange={(e) => setStoreAddress(e.target.value)}
            />
            <Input
              label="حد إعادة الطلب الافتراضي للمنتجات الجديدة"
              type="number"
              step="0.001"
              min="0"
              required
              disabled={!canUpdate}
              value={defaultReorderLevel}
              onChange={(e) => setDefaultReorderLevel(e.target.value)}
              hint="القيمة الأساسية المعتمدة هي 5 وحدات ويمكن تخصيصها لكل منتج"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-800">
                العملة المعتمدة للمتجر (عملة واحدة فقط في الإصدار الأول)
              </span>
              {store?.isCurrencyLocked && (
                <StatusBadge label="مقفلة لوجود حركات مسجلة" tone="amber" />
              )}
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="رمز العملة"
                disabled={!canUpdate || Boolean(store?.isCurrencyLocked)}
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
              />
              <Input
                label="اسم العملة"
                disabled={!canUpdate || Boolean(store?.isCurrencyLocked)}
                value={currencyName}
                onChange={(e) => setCurrencyName(e.target.value)}
              />
            </div>
            {store?.isCurrencyLocked && (
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <Lock className="h-3.5 w-3.5" />
                <span>
                  لا يمكن تغيير العملة بعد تسجيل فواتير أو حركات مالية حفاظاً على
                  سلامة السجلات التاريخية.
                </span>
              </p>
            )}
          </div>

          <Textarea
            label="ملاحظة أسفل الفاتورة عند الطباعة"
            disabled={!canUpdate}
            placeholder="مثال: البضاعة المباعة لا ترد ولا تستبدل بعد 3 أيام..."
            value={invoiceFooterNote}
            onChange={(e) => setInvoiceFooterNote(e.target.value)}
          />

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              disabled={!canUpdate}
              checked={allowWalkInSales}
              onChange={(e) => setAllowWalkInSales(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>السماح بالبيع المباشر لعميل نقدي عام (دون اختيار عميل مسجل)</span>
          </label>

          {canUpdate && (
            <div className="flex justify-end border-t border-slate-100 pt-4">
              <Button
                type="submit"
                icon={<Save className="h-4 w-4" />}
                isLoading={saveStore.isPending}
              >
                حفظ إعدادات المتجر
              </Button>
            </div>
          )}
        </Card>
      </form>

      {/* Invoice Numbering Card */}
      {numbering && (
        <Card className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <Hash className="h-5 w-5 text-slate-700" />
              <h3 className="text-base font-bold text-slate-900">
                ترقيم الفواتير للسنة المالية ({numbering.year})
              </h3>
            </div>
            <StatusBadge label="تسلسل تصاعدي لا يُعاد استخدامه" tone="blue" />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>آخر رقم بيع صادر: {numbering.salesLastNumber}</span>
                <span className="font-mono font-semibold text-slate-800" dir="ltr">
                  {previewSales}
                </span>
              </div>
              <Input
                label="رقم فاتورة البيع التالي"
                type="number"
                min={numbering.salesNextNumber}
                disabled={!canUpdate}
                value={salesStart}
                onChange={(e) => setSalesStart(e.target.value)}
                hint={`الحد الأدنى المسموح به: ${numbering.salesNextNumber}`}
              />
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>آخر رقم شراء صادر: {numbering.purchaseLastNumber}</span>
                <span className="font-mono font-semibold text-slate-800" dir="ltr">
                  {previewPurchase}
                </span>
              </div>
              <Input
                label="رقم فاتورة الشراء التالي"
                type="number"
                min={numbering.purchaseNextNumber}
                disabled={!canUpdate}
                value={purchaseStart}
                onChange={(e) => setPurchaseStart(e.target.value)}
                hint={`الحد الأدنى المسموح به: ${numbering.purchaseNextNumber}`}
              />
            </div>
          </div>

          {canUpdate && (
            <div className="flex justify-end border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="primary"
                icon={<Save className="h-4 w-4" />}
                onClick={() => setConfirmNumberingOpen(true)}
              >
                تحديث تسلسل الترقيم
              </Button>
            </div>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={confirmNumberingOpen}
        title="تأكيد تحديث تسلسل أرقام الفواتير"
        description={`سيتم ضبط رقم فاتورة البيع التالي على ${previewSales} ورقم فاتورة الشراء التالي على ${previewPurchase}. لا يمكن التراجع إلى رقم أقل بعد الحفظ.`}
        confirmLabel="تأكيد التحديث"
        variant="primary"
        isLoading={saveNumbering.isPending}
        onClose={() => setConfirmNumberingOpen(false)}
        onConfirm={() => void handleConfirmNumbering()}
      />
    </div>
  );
}
