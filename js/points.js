// ليدر بورد المتفاعلين (نقاط الشات والتواجد والجيفت): pts/{uid} = {name, p, sub, gifts ...}  ptsMeta = {startAt, endsAt}
(function () {
  const { db, esc } = App, box = document.getElementById("lb");
  App.shell("leaderboard");
  const fmt = (n) => Math.floor(n || 0).toLocaleString("en");
  const CROWN = '<svg class="ccl-crown" viewBox="0 0 24 24" fill="currentColor"><path d="M3 18h18l1-11-5 4-5-8-5 8-5-4z"/></svg>';
  const link = (r) => (/^kick_\d+$/.test(r.uid) ? `<a href="user.html?id=${r.uid}">${esc(r.name)}</a>` : esc(r.name));
  const ini = (r) => esc((r.name || "?")[0].toUpperCase());
  const tag = (r) => (r.sub ? '<span class="lbp-tag">مشترك</span>' : "");
  let rows = [], meta = null, last = null, me = null;

  box.innerHTML = '<div class="ccl-end"><div class="ccl-cd" id="lbCd" style="direction:ltr"></div><div class="ccl-upd" id="lbYou"></div></div><div id="lbMain"></div>';
  const cd = document.getElementById("lbCd"), you = document.getElementById("lbYou"), main = document.getElementById("lbMain");

  function tick() {
    if (!meta || !meta.endsAt) { cd.innerHTML = ""; return; }
    const t = Math.max(0, Math.floor((meta.endsAt - App.now()) / 1000)), d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    const c = (n, l) => `<div><b>${String(n).padStart(2, "0")}</b><small>${l}</small></div>`;
    cd.innerHTML = c(d, "يوم") + c(h, "ساعة") + c(m, "دقيقة") + c(s, "ثانية");
  }
  function podium() {
    const P = (r, i) => `<div class="ccl-pod p${i + 1}">${i === 0 ? CROWN : ""}<span class="ccl-av big">${ini(r)}</span><span class="ccl-rank">${i + 1}</span><div class="ccl-name">${link(r)}</div><small>النقاط</small><b>${fmt(r.p)}</b>${tag(r)}</div>`;
    const t = rows.slice(0, 3);
    if (!t.length) return "";
    return `<div class="ccl-podium">${[1, 0, 2].filter((i) => t[i]).map((i) => P(t[i], i)).join("")}</div>`;
  }
  function render() {
    tick();
    const idx = me ? rows.findIndex((r) => r.uid === me.uid) : -1;
    you.textContent = idx >= 0 ? `ترتيبك ${idx + 1} — ${fmt(rows[idx].p)} نقطة` : "";
    const rest = rows.slice(3);
    const table = rest.length ? `<div class="ccl-table"><div class="ccl-th c3"><span>المركز</span><span>المستخدم</span><span>النقاط</span><span>جيفتات</span></div>${rest.map((r, i) => `<div class="ccl-tr c3${me && r.uid === me.uid ? " me" : ""}"><span class="ccl-pl">${i + 4}</span><span class="ccl-us"><span class="ccl-av">${ini(r)}</span>${link(r)}${tag(r)}</span><span class="ccl-w">${fmt(r.p)}</span><span>${r.gifts || 0}</span></div>`).join("")}</div>` : "";
    const empty = rows.length ? "" : '<div class="panel soon"><b>ما في نقاط لسا</b></div>';
    const how = `<div class="panel lbp-how"><h2>طريقة حساب النقاط</h2>
      <div class="rw"><span>رسالة بالشات</span><b>3 نقاط، مرة كل 45 ثانية</b></div>
      <div class="rw"><span>التواجد بالبث</span><b>نقطة لكل دقيقة، طالما تكتب بالشات خلال 5 دقائق</b></div>
      <div class="rw"><span>المشترك بالقناة</span><b>×1.5 على الرسائل والتواجد</b></div>
      <div class="rw"><span>إهداء اشتراكات (جيفت)</span><b>200 نقطة لكل اشتراك، فوراً وبدون حد</b></div>
      <p>النقاط بتنحسب أثناء البث فقط، وبدون سقف يومي. بيتصفّر الليدر بورد كل 30 يوم، وبنحفظ أعلى 10 بالدور السابق.</p></div>`;
    const prev = last && last.top && last.top.length ? `<button class="panel lbp-prev" id="lbPrev" type="button"><span><b>فائزو الدور السابق</b><small>اضغط لعرض الترتيب</small></span><span class="lbp-top1">${esc(last.top[0].name)}</span></button>` : "";
    main.innerHTML = podium() + table + empty + how + prev;
    const pb = document.getElementById("lbPrev"); if (pb) pb.onclick = openPrev;
  }
  function openPrev() {
    if (!last || !last.top) return;
    const d = last.at ? new Date(last.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
    const m = document.createElement("div"); m.className = "lbm";
    m.innerHTML = `<div class="lbm-box"><button class="lbm-x" type="button" aria-label="إغلاق">×</button><div class="ccl-title" style="font-size:18px;margin-bottom:2px">فائزو الدور السابق</div>${d ? `<div class="ccl-upd" style="margin:0 0 12px">انتهى بتاريخ ${d}</div>` : ""}<div class="ccl-table"><div class="ccl-th c3"><span>المركز</span><span>المستخدم</span><span>النقاط</span><span></span></div>${last.top.slice(0, 10).map((r, i) => `<div class="ccl-tr c3"><span class="ccl-pl">${i + 1}</span><span class="ccl-us"><span class="ccl-av">${ini(r)}</span>${esc(r.name)}</span><span class="ccl-w">${fmt(r.p)}</span><span></span></div>`).join("")}</div></div>`;
    const close = () => { m.remove(); document.removeEventListener("keydown", esc2); };
    const esc2 = (e) => { if (e.key === "Escape") close(); };
    m.onclick = (e) => { if (e.target === m || e.target.classList.contains("lbm-x")) close(); };
    document.addEventListener("keydown", esc2);
    document.body.appendChild(m);
  }
  db.ref("pts").orderByChild("p").limitToLast(100).on("value", (s) => {
    const v = s.val() || {};
    rows = Object.entries(v).map(([uid, x]) => ({ uid, name: x.name || uid, p: Number(x.p) || 0, sub: x.sub === true, gifts: x.gifts || 0 })).filter((r) => r.p >= 1).sort((a, b) => b.p - a.p);
    render();
  });
  db.ref("ptsMeta").on("value", (s) => { meta = s.val(); render(); });
  db.ref("ptsHistory").orderByKey().limitToLast(1).once("value").then((s) => { const v = s.val(); last = v ? Object.values(v)[0] : null; render(); }).catch(() => {});
  App.onUser((u) => { me = u; render(); });
  setInterval(tick, 1000);
})();
