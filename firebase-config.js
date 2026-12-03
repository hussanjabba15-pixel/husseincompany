/*
  إعدادات Firebase الخاصة بك.
  1) من Firebase Console: Project settings > General > Your apps > Web app > SDK setup and configuration
  2) الصق القيم هنا مكان القيم الفارغة.
  بدون هذه القيم يشتغل الموقع بوضع تجريبي محلي (البيانات على نفس المتصفح فقط).
  ملاحظة: هذه القيم ليست أسراراً، الحماية الحقيقية تكون من ملف firestore.rules.
*/
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyB4Iccd0fHl8CEFvGsWhKCYp_zrvF2rGMM",
  authDomain: "cooooo-f5822.firebaseapp.com",
  projectId: "cooooo-f5822",
  storageBucket: "cooooo-f5822.firebasestorage.app",
  messagingSenderId: "88093784952",
  appId: "1:88093784952:web:3b57ffe08a6b803b5fa68d",
  // فعّلها (true) فقط إذا فعّلت Firebase Storage لحفظ مرفقات الأرشيف الكبيرة
  useStorage: false
};
