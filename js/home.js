// الصفحة الرئيسية: حالة البث + روابط التواصل
(function () {
  const { db, C, esc } = App;
  App.shell("home");
  const $ = (id) => document.getElementById(id);
  const url = "https://kick.com/" + C.streamerSlug;
  $("hSt").href = url; $("hKick").href = url; $("hKickPill").href = url; $("hKickTxt").textContent = "Kick.com/" + C.streamerSlug;
  if (C.discordInvite) $("hDiscord").href = C.discordInvite; else $("hDiscord").hidden = true;

  async function poll() {
    let d = null;
    try { const r = await fetch(C.workerUrl + "/channel"); if (r.ok) d = await r.json(); } catch (e) {}
    const live = !!(d && d.live), st = $("hSt");
    st.className = "st" + (live ? " live" : "");
    st.lastElementChild.textContent = !d ? "حالة البث غير متاحة" : live ? "مباشر الآن" : "أوفلاين";
  }
  poll(); setInterval(poll, 60000);

  // أول نزلة من الهيرو بس: بتنزل لحالها للقسم الثاني، وبعدها السكرول يدوي طبيعي
  (function () {
    let used = false, lock = false, ty = 0;
    const s2 = $("sp"); if (!s2) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const go = () => { used = true; lock = true; s2.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); setTimeout(() => { lock = false; }, 1000); };
    const atTop = () => scrollY < 40;
    addEventListener("wheel", (e) => {
      if (lock) { e.preventDefault(); return; }
      if (used) return;
      if (!atTop()) { used = true; return; }
      if (e.deltaY > 0) { e.preventDefault(); go(); }
    }, { passive: false });
    addEventListener("touchstart", (e) => { ty = e.touches[0].clientY; }, { passive: true });
    addEventListener("touchmove", (e) => {
      if (lock) { e.preventDefault(); return; }
      if (used) return;
      if (!atTop()) { used = true; return; }
      if (ty - e.touches[0].clientY > 24) { e.preventDefault(); go(); }
    }, { passive: false });
    addEventListener("keydown", (e) => {
      if (used || !atTop()) return;
      if (["ArrowDown", "PageDown", " ", "Spacebar"].includes(e.key) && !/INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ""))) { e.preventDefault(); go(); }
    });
    addEventListener("scroll", () => { if (scrollY > 200) used = true; }, { passive: true });
  })();
  // تنقّل الأقسام: نقاط جانبية + ظهور تدريجي
  (function () {
    document.documentElement.classList.add("home");
    const secs = [...document.querySelectorAll(".hmain .pg")], dots = $("hdots");
    dots.innerHTML = secs.map((s) => `<a href="#${s.id}"></a>`).join("");
    const ds = [...dots.children];
    if (!("IntersectionObserver" in window)) return;
    // كل قسم بيعيد حركة ظهوره كل ما توصله (وبيرجع يختفي لما يطلع من الشاشة)
    const vis = new Map();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => vis.set(e.target, e.intersectionRatio));
      let best = null, bestR = 0;
      secs.forEach((s) => { const r = vis.get(s) || 0; if (r > bestR) { bestR = r; best = s; } if (r >= 0.4) s.classList.add("in"); else if (r < 0.05) s.classList.remove("in"); });
      if (best) { const i = secs.indexOf(best); ds.forEach((d, k) => d.classList.toggle("on", k === i)); }
    }, { threshold: [0, 0.05, 0.2, 0.4, 0.6, 0.8, 1] });
    secs.forEach((s) => { s.classList.add("rv"); io.observe(s); });
  })();
})();
