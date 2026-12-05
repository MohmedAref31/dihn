# دليل النشر المجاني لتطبيق ذِهن (Dihn — 0$/شهر)

هذا الدليل يشرح نشر التطبيق بالكامل مجاناً باستخدام **Neon** (قاعدة البيانات) + **Render** (الـ API) + **Vercel** (الواجهة) + **UptimeRobot** (منع السكون اختيارياً).

---

## 1) قاعدة البيانات — Neon (مجاني دائم)
1. أنشئ مشروعاً جديداً على [Neon](https://neon.tech) باسم `dihn`.
2. انسخ رابط الاتصال (`Connection string`) الذي ينتهي بـ `?sslmode=require` (مثال: `postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require`).

---

## 2) الواجهة — Vercel (أولاً للحصول على الرابط)
1. ارفع المستودع إلى GitHub ثم استورده في [Vercel](https://vercel.com).
2. عيّن **Root Directory** إلى `apps/web` (أو اتركه في الجذر إذا استخدمت الإعدادات التلقائية لـ Turborepo، مع `Install Command: pnpm install` و `Build Command: cd ../.. && pnpm --filter @adhd-sec-brain/shared build && pnpm --filter @adhd-sec-brain/web build`).
   - أسهل خيار مضمون في Vercel لـ monorepo:
     - **Root Directory**: اتركه جذر المشروع (`.`).
     - **Build Command**: `pnpm --filter @adhd-sec-brain/shared build && pnpm --filter @adhd-sec-brain/web build`
     - **Output Directory**: `apps/web/.next`
3. انشر مؤقتاً واحفظ رابط موقعك على Vercel (مثال: `https://dihn.vercel.app`) — سنحدّث فيه `NEXT_PUBLIC_API_URL` في الخطوة 4.

---

## 3) الخادم — Render (Free Web Service)
1. في [Render](https://render.com)، اختر **New + → Blueprint** واربط المستودع (سيقرأ ملف [render.yaml](render.yaml) تلقائياً).
2. أدخل المتغيرات المطلوبة:
   - `DATABASE_URL`: رابط Neon من الخطوة 1.
   - `FRONTEND_URL`: رابط Vercel من الخطوة 2 (مثال: `https://dihn.vercel.app`).
   - `APP_PASSCODE`: رمز سري خاص بك لحماية مهامك وأفكارك (اختياري لكنه مهم جداً قبل المشاركة أو الاستخدام العام).
   - `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY`: مفاتيح الذكاء الاصطناعي المجانية الخاصة بك.
3. بعد اكتمال البناء وتشغيل الترحيلات (`RUN_MIGRATIONS=true`)، تأكد من فتح `https://<your-render-service>.onrender.com/health` وظهور `{ "status": "ok", "database": "up" }`.

---

## 4) ربط الواجهة بالخادم وإعادة النشر على Vercel
1. في إعدادات مشروعك على **Vercel → Environment Variables**، أضف:
   - `NEXT_PUBLIC_API_URL` = `https://<your-render-service>.onrender.com`
2. اضغط **Redeploy** في Vercel.
3. افتح رابط Vercel وأدخل `APP_PASSCODE` مرة واحدة ليُحفظ في المتصفح.

---

## 5) منع سكون Render (اختياري ومجاني)
- أنشئ حساباً مجانياً على [UptimeRobot](https://uptimerobot.com) وأضف مراقب HTTP كل 10 دقائق على رابط `https://<your-render-service>.onrender.com/health`.
- حتى بدون UptimeRobot، ستظهر رسالة هادئة للمستخدم أثناء استيقاظ الخادم (`جاري إيقاظ الخادم بهدوء...`) دون أخطاء.
