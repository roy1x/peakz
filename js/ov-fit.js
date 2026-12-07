// يكبّر/يصغّر الأوفرلاي (حجمه من CSS: --W و --H) ليملأ حجم الـBrowser Source أياً كان
(function () {
  function fit() { const f = document.getElementById("fit"); if (!f) return; const W = f.offsetWidth || 440, H = f.offsetHeight || 320; const s = Math.min(innerWidth / W, innerHeight / H); f.style.transform = "scale(" + (s > 0 ? s : 1) + ")"; }
  addEventListener("resize", fit); addEventListener("load", fit); fit();
})();
