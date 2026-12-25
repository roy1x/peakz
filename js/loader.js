// نخفي المحتوى إلى أن يقرأ السكربت حالة الصفحة.
if (!/\/(?:admin|overlay)(?:[.-]|\/|$)/.test(location.pathname)) {
  const html = document.documentElement;
  html.classList.add("page-status-loading");
  setTimeout(() => html.classList.remove("page-status-loading"), 8000);
}

// تنظيف الرابط: يخفي .html من شريط العنوان (الصفحة تفتح بالطريقتين)
(function () {
  try {
    if (!/^https?:$/.test(location.protocol)) return;
    const p = location.pathname;
    if (!/\.html$/.test(p)) return;
    const np = p.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
    history.replaceState(history.state, "", np + location.search + location.hash);
  } catch (e) {}
})();

