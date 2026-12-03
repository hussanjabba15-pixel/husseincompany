# غرفة قيادة الشركة — نسخة GitHub Pages + Firebase

موقع ثابت (بدون خادم) يعمل على GitHub Pages، وقاعدة بياناته Cloud Firestore، ودخوله محمي بـ Firebase Authentication.

## 1) إنشاء مشروع Firebase
1. https://console.firebase.google.com ← Add project.
2. **Build → Firestore Database** ← Create database (Production mode).
3. **Build → Authentication** ← Get started ← فعّل **Email/Password** (وأوقف أي تسجيل ذاتي؛ المستخدمون تضيفهم أنت فقط من تبويب Users ← Add user).
4. **Project settings → Your apps → Web (</>)** ← انسخ كائن `firebaseConfig`.
5. افتح `firebase-config.js` والصق القيم (apiKey, authDomain, projectId, appId...). مفتاح apiKey هنا ليس سراً، الحماية تأتي من القواعد.

## 2) قواعد الحماية (مهم جداً)
في `firestore.rules` غيّر `you@example.com` ببريدك (وبريد من تريد). ثم الصق الملف في Firestore → Rules → Publish. بدون هذه الخطوة أي شخص يعرف الرابط قد يقرأ بياناتك.

## 3) النشر على GitHub Pages
1. ارفع كل محتويات هذا المجلد إلى مستودع GitHub.
2. Settings → Pages → Source: Deploy from a branch → main / root.
3. انسخ نطاقك (`username.github.io`) وأضفه في Firebase: **Authentication → Settings → Authorized domains**. بدونه يفشل تسجيل الدخول.

## 4) المستشار الذكي
يعمل بإحدى طريقتين (من «مكتب المدير ← إعدادات الذكاء الاصطناعي»):
- **مفتاح API مباشر**: الصق مفتاح Anthropic، يُحفظ في هذا المتصفح فقط. بسيط لكنه مكشوف لأي شخص يستعمل نفس المتصفح، ولا تستعمله على جهاز مشترك.
- **وسيط Cloud Function (الأفضل)**: المفتاح يبقى سراً على الخادم. يتطلب خطة Blaze في Firebase (الاستهلاك الصغير شبه مجاني):
  ```
  npm i -g firebase-tools && firebase login
  firebase functions:secrets:set ANTHROPIC_API_KEY
  firebase deploy --only functions
  ```
  عدّل بريدك في `functions/index.js`، ثم ضع رابط الدالة في خانة «رابط الوسيط».
  اضغط «اختبار الاتصال» للتأكد.

## 5) الأرشيف والملفات
- بدون Storage: الملفات تُحفظ داخل Firestore (حد ~520KB للملف؛ الصور تُضغط تلقائياً).
- مع Storage (خطة Blaze): فعّل Storage، ضع `useStorage:true` في `firebase-config.js`، وانشر `storage.rules` (بعد تعديل البريد). الحد 25MB.

## ملاحظات
- بدون ملء `firebase-config.js` يعمل الموقع بوضع محلي تجريبي (بيانات على المتصفح فقط).
- ملف PDF للكتب الرسمية صور عالية الدقة (النص غير قابل للتحديد).
- قوالب الكتب عامة؛ راجعها قانونياً قبل الاعتماد.
- الصلاحيات حالياً: كل من في قائمة البريد المسموح له صلاحية كاملة.
- خذ نسخة احتياطية دورية من «مكتب المدير».
