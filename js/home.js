// الصفحة الرئيسية: حالة البث + بطاقة ليدر بورد CrownCases الصغيرة + روابط التواصل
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

  // بطاقة الليدر بورد (نفس بيانات صفحة الليدر بورد: ccBoard)
  const DAY = 86400000, WEEK = 7 * DAY, JO = 3 * 3600000;
  const money = (x) => { x = String(x || "").trim(); if (!x) return ""; const n = Number(x.replace(/[$,\s]/g, "")); return isFinite(n) && /\d/.test(x) ? "$" + n.toLocaleString("en", { maximumFractionDigits: 2 }) : x; };
  const defaultEnd = () => { const sh = new Date(Date.now() + JO), mid = Date.UTC(sh.getUTCFullYear(), sh.getUTCMonth(), sh.getUTCDate()); let k = (5 - sh.getUTCDay() + 7) % 7; if (k === 0) k = 7; return mid + k * DAY - JO; };
  const target = (v) => { let t = Number(v.endsAt) || 0; if (!t) return defaultEnd(); if (Date.now() > t && v.weekly !== false) t += Math.ceil((Date.now() - t) / WEEK) * WEEK; return t; };
  const pad = (n) => String(n).padStart(2, "0");
  const av = (name) => `<span class="ccl-av big">${esc((name || "").trim().charAt(0).toUpperCase())}</span>`;
  const crown = '<svg class="ccl-crown" viewBox="0 0 48 32" aria-hidden="true"><path d="M4 28 L2 8 l12 9 L24 2 l10 15 L46 8 l-2 20z" fill="currentColor"/></svg>';
  const pod = (r, i) => `<div class="ccl-pod p${i}">${i === 1 ? crown : ""}${av(r.name)}<span class="ccl-rank">${i}</span><div class="ccl-name">${r.name ? esc(r.name) : "—"}</div>${r.wager ? `<small>الويجر</small><b dir="ltr">${esc(money(r.wager))}</b>` : ""}${r.prize ? `<span class="ccl-prize" dir="ltr">${esc(money(r.prize))}</span>` : ""}</div>`;
  let v = {}, timer = null;
  function tick() {
    const el = $("hlbCd"); if (!el) return;
    const ms = target(v) - Date.now();
    if (ms <= 0) { el.innerHTML = ""; return; }
    el.innerHTML = [[Math.floor(ms / DAY), "الأيام"], [Math.floor(ms / 3600000) % 24, "الساعات"], [Math.floor(ms / 60000) % 60, "الدقائق"], [Math.floor(ms / 1000) % 60, "الثواني"]].map(([n, l]) => `<div><b>${pad(n)}</b><small>${l}</small></div>`).join("");
  }
  function render() {
    const rows = v.rows || {}, L = [1, 2, 3].map((i) => rows[i] || {});
    $("hlb").innerHTML = `<div class="hlbx-h"><span class="hlbx-t">ليدر بورد CrownCases</span><span class="hlb-chip" dir="ltr">$100</span></div>
      <div class="ccl-podium">${pod(L[1], 2)}${pod(L[0], 1)}${pod(L[2], 3)}</div>
      <div class="ccl-end"><div class="ccl-title">ينتهي الليدر بورد بعد</div><div class="ccl-cd" dir="ltr" id="hlbCd"></div></div>
      <a class="btn ghost" href="leaderboard.html">الليدر بورد كامل</a>`;
    tick(); clearInterval(timer); timer = setInterval(tick, 1000);
  }
  render();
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
  db.ref("ccBoard").on("value", (s) => { v = s.val() || {}; render(); }, () => {});
})();
