# دليل النشر المجاني لتطبيق ذِهن (Dihn — 0$/شهر)

هذا الدليل يشرح نشر التطبيق بالكامل مجاناً باستخدام **Neon** (قاعدة البيانات) + **Render** (الـ API) + **Vercel** (الواجهة) + **UptimeRobot** (منع السكون اختيارياً).

---

## 1) قاعدة البيانات — Neon (مجاني دائم)
1. أنشئ مشروعاً جديداً على [Neon](https://neon.tech) باسم `dihn`.
2. انسخ رابط الاتصال (`Connection string`) الذي ينتهي بـ `?sslmode=require`.

---

## 2) الواجهة — Vercel (أولاً للحصول على الرابط)
1. ارفع المستودع إلى GitHub ثم استورده في [Vercel](https://vercel.com).
2. عيّن الإعدادات في Vercel (في جذر المشروع `.`):
   - **Build Command**: `pnpm --filter @adhd-sec-brain/shared build && pnpm --filter @adhd-sec-brain/web build`
   - **Output Directory**: `apps/web/.next`
3. انشر مؤقتاً واحفظ رابط موقعك على Vercel (مثال: `https://dihn.vercel.app`).

---

## 3) الخادم — Render (Free Web Service)
1. في [Render](https://render.com)، اختر **New + → Blueprint** واربط المستودع (سيقرأ ملف [render.yaml](render.yaml) تلقائياً ويولّد `JWT_SECRET` و `ENCRYPTION_KEY` بأمان).
2. أدخل المتغيرات المطلوبة فقط:
   - `DATABASE_URL`: رابط Neon من الخطوة 1.
   - `FRONTEND_URL`: رابط Vercel من الخطوة 2 (مثال: `https://dihn.vercel.app`).
3. بعد اكتمال البناء وتشغيل الترحيلات (`RUN_MIGRATIONS=true`)، تأكد من فتح `https://<your-render-service>.onrender.com/health` وظهور `{ "status": "ok", "database": "up" }`.

---

## 4) ربط الواجهة بالخادم وإعادة النشر على Vercel
1. في **Vercel → Settings → Environment Variables**، أضف:
   - `NEXT_PUBLIC_API_URL` = `https://<your-render-service>.onrender.com`
2. اضغط **Redeploy** في Vercel.
3. افتح `/register` لإنشاء حسابك الخاص، ومن داخل التطبيق اضغط **⚙ مفاتيح AI** لحفظ مفتاح Gemini/Groq/OpenRouter الخاص بك مشفّراً بـ `AES-256-GCM`.

---

## 5) منع سكون Render (اختياري ومجاني)
- يمكنك إضافة مراقب مجاني على [UptimeRobot](https://uptimerobot.com) ليفحص `https://<your-render-service>.onrender.com/health` كل 10 دقائق.
- حتى بدون UptimeRobot، ستظهر رسالة هادئة للمستخدم أثناء استيقاظ الخادم (`جاري إيقاظ الخادم بهدوء...`).
