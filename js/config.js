// ============ إعدادات الموقع (عدّلها قبل الرفع) ============
window.CONFIG = {
  siteName: "PEAKZ",                 // اسم الموقع الظاهر
  streamerSlug: "peakz9",            // اسم قناة الستريمر على كيك (kick.com/peakz9)
  defaultKeyword: "peakz",           // الكلمة الافتراضية للدخول من الشات
  discordInvite: "https://discord.gg/y8bqeNZqy9",                 // رابط دعوة سيرفر الديسكورد (اختياري، بيظهر بصفحة الملف الشخصي)
  workerUrl: "https://kick-login.roy515.workers.dev", // رابط Cloudflare Worker
  slotCatalogUrl: "https://peakz-stake-catalog.roy515.workers.dev",

  // من Firebase Console > Project settings > Your apps > Web app
  firebase: {
    apiKey: "AIzaSyB3NWTMc_NXeyZdUhM5zNR4LP7I-lTKjRo",
    authDomain: "peakz-site.firebaseapp.com",
    databaseURL: "https://peakz-site-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "peakz-site",
    storageBucket: "peakz-site.firebasestorage.app",
    messagingSenderId: "541592322167",
    appId: "1:541592322167:web:f5b3edc1d4809dc9fe0672"
  }
};
