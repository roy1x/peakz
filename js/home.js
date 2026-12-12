// الصفحة الرئيسية: حالة البث + روابط التواصل
(function () {
  const { C } = App;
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

  // تنقّل الأقسام: نقاط جانبية + ظهور تدريجي
  (function () {
    document.documentElement.classList.add("home");
    const secs = [...document.querySelectorAll(".hmain .pg")], dots = $("hdots");
    dots.innerHTML = secs.map((s) => `<a href="#${s.id}"></a>`).join("");
    const ds = [...dots.children];
    App.onPageVisibility(() => {
      secs.forEach((section, index) => { ds[index].hidden = section.hidden; });
      const next = secs.slice(1).find((section) => !section.hidden);
      const scrollLink = document.querySelector(".hscroll");
      scrollLink.hidden = !next;
      if (next) scrollLink.href = "#" + next.id;
    });
    if (!("IntersectionObserver" in window)) return;
    // كل قسم بيعيد حركة ظهوره كل ما توصله (وبيرجع يختفي لما يطلع من الشاشة)
    const vis = new Map();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => vis.set(e.target, e.intersectionRatio));
      let best = null, bestR = 0;
      secs.forEach((s) => { const r = s.hidden ? 0 : (vis.get(s) || 0); if (r > bestR) { bestR = r; best = s; } if (r >= 0.4) s.classList.add("in"); else if (r < 0.05) s.classList.remove("in"); });
      if (best) { const i = secs.indexOf(best); ds.forEach((d, k) => d.classList.toggle("on", k === i)); }
    }, { threshold: [0, 0.05, 0.2, 0.4, 0.6, 0.8, 1] });
    secs.forEach((s) => { s.classList.add("rv"); io.observe(s); });
  })();
})();
