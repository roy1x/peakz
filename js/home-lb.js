// قسم الليدر بورد بالصفحة الرئيسية: العدّاد + منصة أول 3 + زر الليدر بورد الكامل
(function () {
  const { db, esc } = App, box = document.getElementById("hlb");
  if (!box) return;
  const L = (ar, en) => (window.I18N && I18N.lang === "en" ? en : ar);
  const fmt = (n) => Math.floor(n || 0).toLocaleString("en");
  const CROWN = '<svg class="ccl-crown" viewBox="0 0 24 24" fill="currentColor"><path d="M3 18h18l1-11-5 4-5-8-5 8-5-4z"/></svg>';
  let rows = [], meta = null, prizes = {};
  const link = (r) => (App.isPageListed("user") && /^kick_\d+$/.test(r.uid) ? `<a href="user.html?id=${r.uid}">${esc(r.name)}</a>` : esc(r.name));
  const tag = (r) => (r.sub ? `<span class="lbp-tag">${L("مشترك", "Subscriber")}</span>` : "");
  const prz = (i) => (prizes && prizes[i + 1] ? `<span class="ccl-prize">${esc(prizes[i + 1])}</span>` : "");
  function render() {
    const t = rows.slice(0, 3);
    let cd = "";
    if (meta && meta.endsAt) {
      const s0 = Math.max(0, Math.floor((meta.endsAt - App.now()) / 1000)), d = Math.floor(s0 / 86400), h = Math.floor((s0 % 86400) / 3600), m = Math.floor((s0 % 3600) / 60), s = s0 % 60;
      const c = (n, l) => `<div><b>${String(n).padStart(2, "0")}</b><small>${l}</small></div>`;
      cd = `<div class="ccl-cd" style="direction:ltr">${c(d, L("يوم", "Days"))}${c(h, L("ساعة", "Hours"))}${c(m, L("دقيقة", "Minutes"))}${c(s, L("ثانية", "Seconds"))}</div>`;
    }
    const P = (r, i) => `<div class="ccl-pod p${i + 1}">${i === 0 ? CROWN : ""}<span class="ccl-av big">${esc((r.name || "?")[0].toUpperCase())}</span><span class="ccl-rank">${i + 1}</span><div class="ccl-name">${link(r)}</div><small>${L("النقاط", "POINTS")}</small><b>${fmt(r.p)}</b>${tag(r)}${prz(i)}</div>`;
    const pod = t.length ? `<div class="ccl-podium">${[1, 0, 2].filter((i) => t[i]).map((i) => P(t[i], i)).join("")}</div>` : `<div class="panel soon"><b>${L("ما في نقاط لسا", "No points yet")}</b></div>`;
    box.innerHTML = `<div class="hlb2-h"><h2>${L("ليدر بورد المتفاعلين", "Top Chatters")}</h2></div>${cd}${pod}<div class="hlb2-b"><a class="btn primary" href="leaderboard.html">${L("عرض الليدر بورد بالكامل", "View full leaderboard")}</a></div>`;
  }
  db.ref("pts").orderByChild("p").limitToLast(3).on("value", (s) => {
    rows = Object.entries(s.val() || {}).map(([uid, x]) => ({ uid, name: x.name || uid, p: Number(x.p) || 0, sub: x.sub === true })).filter((r) => r.p >= 1).sort((a, b) => b.p - a.p);
    render();
  });
  db.ref("ptsMeta").on("value", (s) => { meta = s.val(); render(); });
  db.ref("ptsPrizes").on("value", (s) => { prizes = s.val() || {}; render(); });
  window.addEventListener("langchange", render);
  App.onPageVisibility(render);
  function updateTime() {
    if (!meta?.endsAt || document.hidden || box.hidden) return;
    const left = Math.max(0, Math.floor((meta.endsAt - App.now()) / 1000));
    const values = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
    box.querySelectorAll(".ccl-cd b").forEach((el, i) => {
      const value = String(values[i]).padStart(2, "0");
      if (el.textContent !== value) el.textContent = value;
    });
  }
  document.addEventListener("visibilitychange",updateTime);
  setInterval(updateTime,1000);
})();
