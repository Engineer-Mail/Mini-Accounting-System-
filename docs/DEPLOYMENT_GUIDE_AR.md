# دليل النشر والتشغيل المحلي — نظام المحاسبة المصغر (Release 1)

> يغطي هذا الدليل تثبيت وتشغيل النظام محلياً على جهاز واحد أو ضمن شبكة محلية (LAN) داخل المتجر، وفق قواعد الإصدار الأول المعتمدة (`YER`، نقداً فقط، متجر واحد، PostgreSQL محلي).

---

## 1. المتطلبات الأساسية

- نظام التشغيل: Windows 10/11 (أو Linux)
- **Node.js** (الإصدار LTS 20+ أو أحدث)
- **PostgreSQL** (الإصدار 15–19) مع أدوات `pg_dump` و`pg_restore`
- متصفح حديث: Google Chrome أو Microsoft Edge

---

## 2. إعداد قاعدة البيانات

1. أنشئ قاعدة بيانات جديدة باسم `mini_accounting_db`:

```sql
CREATE DATABASE mini_accounting_db;
```

2. تأكد من أن خدمة PostgreSQL تعمل (`services.msc` → `postgresql-x64-*` → Running).

---

## 3. إعداد متغيرات البيئة (`.env`)

### 3.1 الخادم الخلفي (`backend/.env`)

انسخ الملف `backend/.env.example` إلى `backend/.env` وقم بتعبئة القيم الفعلية (لا ترفع ملف `.env` إلى Git):

```env
PORT=3000
CORS_ORIGIN=http://localhost:5173
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/mini_accounting_db"

# مفاتيح JWT عشوائية قوية — ولّدها بالأمر: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_ACCESS_SECRET="STRONG_RANDOM_64_HEX_SECRET"
JWT_REFRESH_SECRET="ANOTHER_STRONG_RANDOM_64_HEX_SECRET"
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"

# إعدادات النسخ الاحتياطي والاستعادة
BACKUP_ROOT="./var/backups"
PG_BIN_PATH="C:\Program Files\PostgreSQL\19\bin"
APP_VERSION="1.0.0"
```

### 3.2 الواجهة الأمامية (`frontend/.env`)

```env
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

> عند التشغيل على شبكة محلية (LAN)، استبدل `localhost` بعنوان IP الخاص بجهاز الخادم (مثال: `http://192.168.1.10:3000/api/v1`) وأضف عنوان الواجهة في `CORS_ORIGIN`.

---

## 4. تثبيت الحزم وتشغيل الترحيلات والبيانات الأولية

### 4.1 الخادم الخلفي (`backend`)

```powershell
cd backend
npm.cmd install
.\node_modules\.bin\prisma.cmd migrate deploy
.\node_modules\.bin\prisma.cmd generate
.\node_modules\.bin\tsx.cmd prisma/seed.ts
```

ينشئ ملف `seed.ts` ما يلي:
- **56 صلاحية** و**6 أدوار أساسية** (`SYSTEM_ADMIN`, `OWNER`, `ACCOUNTANT`, `CASHIER`, `SALES_CLERK`, `INVENTORY_CLERK`)
- **حساب المدير الافتراضي:** `admin` / `Admin@12345` *(غيّر كلمة المرور فوراً بعد أول تسجيل دخول من شاشة المستخدمين!)*
- إعدادات المتجر الافتراضية (`YER`)، 6 وحدات قياس، الصندوق الرئيسي، وتصنيفات المصروفات والإيرادات الافتراضية.

### 4.2 الواجهة الأمامية (`frontend`)

```powershell
cd frontend
npm.cmd install
```

---

## 5. التشغيل في بيئة الإنتاج المحلية

### الخادم الخلفي
```powershell
cd backend
npm.cmd run build
npm.cmd run start:prod
```
- API: `http://localhost:3000/api/v1`
- فحص الحالة: `http://localhost:3000/api/v1/health`
- توثيق Swagger: `http://localhost:3000/api/docs`

### الواجهة الأمامية
```powershell
cd frontend
npm.cmd run build
npm.cmd run preview -- --host 0.0.0.0 --port 5173
```
*(أو خدمة مجلد `frontend/dist/` عبر Nginx / IIS / خادم ملفات ثابتة).*

---

## 6. خطوات التهيئة الأولى من داخل النظام (دون SQL)

1. سجّل الدخول بحساب `admin` وغيّر كلمة المرور من **المستخدمون**.
2. راجع **الإعدادات** (اسم المتجر، الهاتف، العنوان، تذييل الفاتورة، ترقيم الفواتير).
3. ادخل **الصندوق والمالية** ← **رصيد افتتاحي** لتسجيل النقدية الابتدائية (مرة واحدة فقط).
4. ادخل **المنتجات والتصنيفات** لإضافة التصنيفات والوحدات والمنتجات مع الكميات والتكاليف الافتتاحية.
5. ادخل **العملاء والموردون** لإضافة الأطراف وتسجيل أي أرصدة افتتاحية مرحّلة من السجلات الورقية.
6. أنشئ حسابات الموظفين وأسند الأدوار المناسبة من **المستخدمون** و**الأدوار والصلاحيات**.

---

## 7. النسخ الاحتياطي والاستعادة

- يمكنك إنشاء واستعادة النسخ الاحتياطية مباشرة من شاشة **النسخ الاحتياطي** (بصلاحية مدير النظام فقط).
- يحتفظ النظام بنسخة أمان تلقائية قبل أي عملية استعادة، ويتحقق من سلامة الملف والقاعدة بعد الاستعادة.
- **موصى به:** جدولة مهمة يومية في **Windows Task Scheduler** لتنفيذ `pg_dump` إلى قرص خارجي أو مجلد احتياطي منفصل.

```powershell
$env:PGPASSWORD="YOUR_DB_PASSWORD"
& "C:\Program Files\PostgreSQL\19\bin\pg_dump.exe" -U postgres -h localhost -F c -f "D:\Backups\mini_acc_$(Get-Date -Format yyyyMMdd_HHmm).dump" mini_accounting_db
```

---

## 8. التحقق والاختبارات

```powershell
# الخادم الخلفي
cd backend
npm.cmd run build
npm.cmd test
npm.cmd run lint

# الواجهة الأمامية
cd frontend
npm.cmd run build
npm.cmd run lint
```

---

## 9. ملاحظات أمنية للشبكة المحلية (LAN)

- افتح المنفذين `3000` و`5173` **داخل الشبكة الداخلية فقط** (Private Network Firewall Rule)، ولا تعرض قاعدة البيانات `5432` خارج جهاز الخادم.
- لا تشارك ملف `.env` ولا تلتزم بكلمات مرور افتراضية.
- راجع **سجل التدقيق** (`/audit-logs`) دورياً لمراجعة الإلغاءات والتسويات وتعديلات الصلاحيات.
