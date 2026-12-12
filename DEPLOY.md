# دليل النشر المجاني لتطبيق ذِهن (Dihn — 0$/شهر)

هذا الدليل يشرح نشر التطبيق بالكامل مجاناً باستخدام **Neon** (قاعدة البيانات) + **Vercel Functions** على Fluid Compute (الـ API) + **Vercel** (الواجهة).

---

## 1) قاعدة البيانات — Neon (مجاني دائم)
1. أنشئ مشروعاً جديداً على [Neon](https://neon.tech) باسم `dihn`.
2. انسخ رابط الاتصال المجمّع (**Pooled connection string** الذي يحتوي `-pooler` وينتهي بـ `?sslmode=require`) لتجنّب استنفاد اتصالات Postgres مع دوال Vercel السحابية.

---

## 2) الخادم (`dihn-api`) — Vercel Functions (NestJS on Fluid Compute)
أنشئ مشروعاً ثانياً على [Vercel](https://vercel.com) مرتبطاً بنفس المستودع:

1. **إعدادات المشروع:**
   - **Root Directory**: `apps/api`
   - **Framework Preset**: `NestJS`
   - **Build Command**: `cd ../.. && pnpm --filter @adhd-sec-brain/shared build && pnpm --filter @adhd-sec-brain/api build:vercel`
   - **Deployment Protection (Production)**: تأكد من تعطيل حماية الدخول (Vercel Authentication) على بيئة Production حتى تتمكن الواجهة وإضافة كروم من الوصول إلى الـ API.

2. **متغيرات البيئة المطلوبة (Environment Variables):**
   - `NODE_ENV` = `production`
   - `DATABASE_SSL` = `true`
   - `RUN_MIGRATIONS` = `false` *(مهم: لا تشغّل الترحيلات عند كل cold start)*
   - `RUN_BUILD_MIGRATIONS` = `true` *(لتشغيل الترحيلات مرة واحدة أثناء البناء عبر `build:vercel`)*
   - `ALLOW_SERVER_AI_FALLBACK` = `false`
   - `AI_PROVIDER_ORDER` = `gemini,groq,openrouter,deterministic`
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite`
   - `GROQ_MODEL` = `llama-3.3-70b-versatile`
   - `OPENROUTER_MODEL` = `openrouter/free`
   - `DATABASE_URL` = رابط Neon المجمّع (`-pooler`)
   - `FRONTEND_URL` = رابط الواجهة على Vercel (مثال: `https://dihn-navy.vercel.app`)
   - `JWT_SECRET` = سرّ عشوائي طويل (إذا كنت ترحّل من Render، انسخ نفس القيمة حرفياً للحفاظ على الجلسات)
   - `ENCRYPTION_KEY` = مفتاح تشفير 32+ حرفاً (إذا كنت ترحّل من Render، انسخ نفس القيمة حرفياً لبقاء مفاتيح BYOK المشفّرة قابلة لفك التشفير)
   - `EXTENSION_IDS` *(اختياري)* = معرّفات إضافة كروم المفصولة بفاصلة لتقييد CORS

3. بعد النشر، افتح `https://<your-api-project>.vercel.app/health` وتأكد من ظهور `{ "status": "ok", "database": "up" }`.

> **مزايا وقيود Vercel Fluid Compute مقارنة بـ Render Free:**
> - **بدون سكون (No sleep)** وبمهلة تنفيذ افتراضية **300 ثانية** على خطة Hobby، فلا حاجة لـ UptimeRobot.
> - **حد حجم الطلب/الرد 4.5 MB**: يكفي تماماً للنصوص والمقاطع الصوتية القصيرة في التفريغ الذهني؛ المقاطع الكبيرة جداً تتجاوز حد الدوال القياسي.

---

## 3) الواجهة (`dihn`) — Vercel (Next.js)
1. في مشروع الواجهة على Vercel (إعدادات الجذر `.` أو `apps/web`):
   - **Build Command**: `pnpm --filter @adhd-sec-brain/shared build && pnpm --filter @adhd-sec-brain/web build`
   - **Output Directory**: `apps/web/.next`
2. في **Settings → Environment Variables**:
   - عيّن `NEXT_PUBLIC_API_URL` = `https://<your-api-project>.vercel.app` *(بدون `/` في النهاية)*.
3. اضغط **Redeploy** للواجهة وتأكد من تسجيل الدخول وعمل لوحة التركيز والتفريغ الذهني.
4. إذا كنت تستخدم إضافة كروم (`apps/extension`)، حدّث رابط الـ API داخل نافذة الإضافة إلى رابط الـ API الجديد على Vercel.
