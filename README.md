# رجال الفجر – الحضور

تطبيق بسيط لتسجيل حضور صلاة الفجر، مبني باستخدام React وVite وTailwind CSS، مع تخزين البيانات في Supabase لتتم مشاركتها بين الأجهزة. لا يوجد تسجيل دخول في التطبيق.

## المتطلبات

- Node.js
- npm
- حساب على [Supabase](https://supabase.com)

## إعداد Supabase

1. أنشئ مشروعًا جديدًا من لوحة Supabase.
2. من `Project Settings` ثم `API` انسخ:
   - `Project URL` وضعه في `VITE_SUPABASE_URL`.
   - `anon public` key وضعه في `VITE_SUPABASE_ANON_KEY`.
3. انسخ `.env.example` إلى `.env.local` واملأ القيم:

```bash
cp .env.example .env.local
```

- `VITE_APP_PASSCODE` (اختياري): رمز دخول بسيط للتطبيق. اتركه فارغًا لتعطيله.

4. افتح `SQL Editor` في Supabase وشغّل محتوى `supabase/schema.sql` بالكامل. هذا ينشئ جدولي `members` و`attendance`، ويفعّل Row Level Security مع سياسات تسمح لدور `anon` بالقراءة والكتابة (لأن التطبيق بلا تسجيل دخول).
5. ثبّت الحزم ثم أضف الأعضاء مرة واحدة:

```bash
npm install
npm run seed
```

يقرأ سكربت `scripts/seed.js` ملف `src/data/members.txt` ويضيف الأسماء إلى جدول `members` مع الحفاظ على الترتيب والأسماء المكررة. لن يضيف شيئًا إذا كان الجدول يحتوي على أعضاء بالفعل.

> ملاحظة أمنية: أي شخص لديه رابط التطبيق يمكنه تعديل البيانات. يمكن إضافة PIN بسيط أو Supabase Auth لاحقًا عند الحاجة.

## التشغيل أثناء التطوير

```bash
npm run dev
```

## بناء نسخة الإنتاج

```bash
npm run build
```

## معاينة نسخة الإنتاج

```bash
npm run preview
```

## النشر على Vercel

1. استورد مستودع المشروع في [Vercel](https://vercel.com).
2. اختر `Vite` كـ Framework Preset.
3. أمر البناء: `npm run build`، ومجلد الإخراج: `dist`.
4. أضف متغيري البيئة `VITE_SUPABASE_URL` و`VITE_SUPABASE_ANON_KEY` في إعدادات المشروع، لكل من Production وPreview وDevelopment.
   يدعم المشروع أيضًا الأسماء التي ينشئها تكامل Supabase مع Vercel: `SUPABASE_URL` و`SUPABASE_ANON_KEY`.
5. أعد النشر (Redeploy) بعد أي تغيير على متغيرات البيئة.

ينشر Vercel الموقع من الجذر `/` عند كل دفعة إلى المستودع.

## Deploy to GitHub Pages

The Vite `base` is set to `/rijal-al-fajr/`, matching the repository name.

1. Push the code to a public GitHub repository, on the `main` branch.
2. In the repo go to **Settings → Secrets and variables → Actions → New repository secret** and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Go to **Settings → Pages → Source** and choose **GitHub Actions**.
4. Push a commit (or run the workflow manually from the **Actions** tab), then open `https://USERNAME.github.io/REPO_NAME/`.

## البيانات القديمة

إذا كان `localStorage` يحتوي على حضور قديم من النسخة السابقة، سيظهر زر «رفع البيانات القديمة» في التطبيق. يرفع الحضور القديم إلى Supabase بمطابقة أسماء الأعضاء ثم يمسح البيانات المحلية.

## بنية المشروع

```text
scripts/
  seed.js
src/
  data/
    members.txt
  lib/
    storage.js
    supabase.js
  App.jsx
  index.css
  main.jsx
supabase/
  schema.sql
```
