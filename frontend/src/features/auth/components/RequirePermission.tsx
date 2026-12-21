import { ShieldAlert } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function RequirePermission({
  permission,
  anyOf,
}: {
  permission?: string;
  anyOf?: string[];
}) {
  const { hasPermission } = useAuth();
  const allowed = permission
    ? hasPermission(permission)
    : anyOf && anyOf.length > 0
      ? anyOf.some((code) => hasPermission(code))
      : true;

  if (!allowed) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-8 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
        <h2 className="mt-3 text-lg font-bold text-slate-900">
          غير مصرح بالوصول
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          ليست لديك الصلاحية المطلوبة لعرض هذه الصفحة. تواصل مع مدير النظام عند
          الحاجة.
        </p>
      </div>
    );
  }

  return <Outlet />;
}
