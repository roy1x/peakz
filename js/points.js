// ليدر بورد المتفاعلين (نقاط الشات والتواجد والجيفت): pts/{uid} = {name, p, sub, gifts ...}  ptsMeta = {startAt, endsAt}  ptsPrizes/{1..10}
(function () {
  const { db, esc } = App, box = document.getElementById("lb");
  App.shell("leaderboard");
  const L = (ar, en) => (window.I18N && I18N.lang === "en" ? en : ar);   // نصوص ثنائية اللغة مباشرة (بدون قاموس)
  const fmt = (n) => Math.floor(n || 0).toLocaleString("en");
  const CROWN = '<svg class="ccl-crown" viewBox="0 0 24 24" fill="currentColor"><path d="M3 18h18l1-11-5 4-5-8-5 8-5-4z"/></svg>';
  const link = (r) => (/^kick_\d+$/.test(r.uid) ? `<a href="user.html?id=${r.uid}">${esc(r.name)}</a>` : esc(r.name));
  const ini = (r) => esc((r.name || "?")[0].toUpperCase());
  const avatars = new Map();
  const avatar = (row, large = false) => {
    const src = avatars.get(row.uid);
    return `<span class="ccl-av${large ? " big" : ""}" aria-hidden="true">${ini(row)}${src ? `<img src="${esc(src)}" alt="" decoding="async">` : ""}</span>`;
  };
  function loadAvatars(visibleRows) {
    for (const { uid } of visibleRows) {
      if (!/^kick_\d+$/.test(uid) || avatars.has(uid)) continue;
      avatars.set(uid, null);
      db.ref(`users/${uid}/avatar`).once("value").then((snap) => {
        const url = snap.val();
        if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return;
        avatars.set(uid, url);
        render();
      }).catch(() => {});
    }
  }
  const tag = (r) => (r.sub ? `<span class="lbp-tag">${L("مشترك", "Subscriber")}</span>` : "");
  const prz = (i) => (prizes && prizes[i + 1] ? `<span class="ccl-prize">${esc(prizes[i + 1])}</span>` : "");
  const ownMark = (r) => r.uid === me?.uid ? `<span class="lb-own-mark">${L("أنت", "You")}</span>` : "";
  let rows = [], meta = null, last = null, me = null, prizes = {};

  box.innerHTML = '<div class="ccl-end"><div class="ccl-cd" id="lbCd" style="direction:ltr"></div><div class="ccl-upd" id="lbYou"></div></div><div id="lbMain"></div>';
  const cd = document.getElementById("lbCd"), you = document.getElementById("lbYou"), main = document.getElementById("lbMain");

  function tick() {
    if (!meta || !meta.endsAt) { cd.innerHTML = ""; return; }
    const t = Math.max(0, Math.floor((meta.endsAt - App.now()) / 1000)), d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    const c = (n, l) => `<div><b>${String(n).padStart(2, "0")}</b><small>${l}</small></div>`;
    cd.innerHTML = c(d, L("يوم", "Days")) + c(h, L("ساعة", "Hours")) + c(m, L("دقيقة", "Minutes")) + c(s, L("ثانية", "Seconds"));
  }
  function podium() {
    const P = (r, i) => `<div class="ccl-pod p${i + 1}${r.uid === me?.uid ? " me" : ""}">${i === 0 ? CROWN : ""}${avatar(r, true)}<span class="ccl-rank">${i + 1}</span><div class="ccl-name">${link(r)}</div>${ownMark(r)}<small>${L("النقاط", "POINTS")}</small><b>${fmt(r.p)}</b>${tag(r)}${prz(i)}</div>`;
    const t = rows.slice(0, 3);
    if (!t.length) return "";
    return `<div class="ccl-podium">${[1, 0, 2].filter((i) => t[i]).map((i) => P(t[i], i)).join("")}</div>`;
  }
  const head = (last4) => `<div class="ccl-th c3"><span>${L("المركز", "Rank")}</span><span>${L("المستخدم", "User")}</span><span>${L("النقاط", "Points")}</span><span>${last4}</span></div>`;
  function render() {
    tick();
    const idx = me ? rows.findIndex((r) => r.uid === me.uid) : -1;
    you.textContent = idx >= 0 ? L(`ترتيبك ${idx + 1} — ${fmt(rows[idx].p)} نقطة`, `Your rank ${idx + 1} — ${fmt(rows[idx].p)} points`) : "";
    loadAvatars(rows.slice(0, 3).concat(idx >= 3 ? [rows[idx]] : []));
    const rest = rows.slice(3);
    const table = rest.length ? `<div class="ccl-table">${head(L("الجائزة", "Prize"))}${rest.map((r, i) => `<div class="ccl-tr c3${me && r.uid === me.uid ? " me" : ""}"><span class="ccl-pl">${i + 4}</span><span class="ccl-us">${avatar(r)}<span class="lb-user-name">${link(r)}${ownMark(r)}${tag(r)}</span></span><span class="ccl-w">${fmt(r.p)}</span><span>${prz(i + 3)}</span></div>`).join("")}</div>` : "";
    const empty = rows.length ? "" : `<div class="panel soon"><b>${L("ما في نقاط لسا", "No points yet")}</b></div>`;
    const how = `<div class="panel lbp-how"><h2>${L("طريقة حساب النقاط", "How points are calculated")}</h2>
      <div class="rw"><span>${L("رسالة بالشات", "Chat message")}</span><b>${L("3 نقاط، مرة كل 45 ثانية", "3 points, once every 45 seconds")}</b></div>
      <div class="rw"><span>${L("التواجد بالبث", "Watching the stream")}</span><b>${L("نقطة لكل دقيقة، طالما تكتب بالشات خلال 5 دقائق", "1 point per minute, as long as you chat within 5 minutes")}</b></div>
      <div class="rw"><span>${L("المشترك بالقناة", "Channel subscriber")}</span><b>${L("×1.5 على الرسائل والتواجد", "×1.5 on messages and watch time")}</b></div>
      <div class="rw"><span>${L("إهداء اشتراكات (جيفت)", "Gifted subs")}</span><b>${L("200 نقطة لكل اشتراك، فوراً وبدون حد", "200 points per gifted sub, instantly and with no limit")}</b></div>
      <p>${L("النقاط بتنحسب أثناء البث فقط، وبدون سقف يومي. بيتصفّر الليدر بورد كل 30 يوم، وبنحفظ أعلى 10 بالدور السابق.", "Points count during live streams only, with no daily cap. The leaderboard resets every 30 days, and the top 10 of each round are saved.")}</p></div>`;
    const prev = last && last.top && last.top.length ? `<button class="panel lbp-prev" id="lbPrev" type="button"><span><b>${L("فائزو الدور السابق", "Previous round winners")}</b><small>${L("اضغط لعرض الترتيب", "Click to view the ranking")}</small></span><span class="lbp-top1">${esc(last.top[0].name)}</span></button>` : "";
    main.innerHTML = podium() + table + empty + how + prev;
    const pb = document.getElementById("lbPrev"); if (pb) pb.onclick = openPrev;
  }
  function openPrev() {
    if (!last || !last.top) return;
    const d = last.at ? new Date(last.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
    const m = document.createElement("div"); m.className = "lbm";
    m.innerHTML = `<div class="lbm-box"><button class="lbm-x" type="button" aria-label="Close">×</button><div class="ccl-title" style="font-size:18px;margin-bottom:2px">${L("فائزو الدور السابق", "Previous round winners")}</div>${d ? `<div class="ccl-upd" style="margin:0 0 12px">${L("انتهى بتاريخ ", "Ended on ")}${d}</div>` : ""}<div class="ccl-table">${head(L("الجائزة", "Prize"))}${last.top.slice(0, 10).map((r, i) => `<div class="ccl-tr c3"><span class="ccl-pl">${i + 1}</span><span class="ccl-us"><span class="ccl-av">${ini(r)}</span>${esc(r.name)}</span><span class="ccl-w">${fmt(r.p)}</span><span>${r.prize ? `<span class="ccl-prize">${esc(r.prize)}</span>` : ""}</span></div>`).join("")}</div></div>`;
    const close = () => { m.remove(); document.removeEventListener("keydown", esc2); };
    const esc2 = (e) => { if (e.key === "Escape") close(); };
    m.onclick = (e) => { if (e.target === m || e.target.classList.contains("lbm-x")) close(); };
    document.addEventListener("keydown", esc2);
    document.body.appendChild(m);
  }
  main.addEventListener("error", (event) => {
    if (event.target.matches?.(".ccl-av img")) event.target.remove();
  }, true);
  db.ref("pts").orderByChild("p").limitToLast(100).on("value", (s) => {
    const v = s.val() || {};
    rows = Object.entries(v).map(([uid, x]) => ({ uid, name: x.name || uid, p: Number(x.p) || 0, sub: x.sub === true, gifts: x.gifts || 0 })).filter((r) => r.p >= 1).sort((a, b) => b.p - a.p);
    render();
  });
  db.ref("ptsMeta").on("value", (s) => { meta = s.val(); render(); });
  db.ref("ptsPrizes").on("value", (s) => { prizes = s.val() || {}; render(); });
  db.ref("ptsHistory").orderByKey().limitToLast(1).once("value").then((s) => { const v = s.val(); last = v ? Object.values(v)[0] : null; render(); }).catch(() => {});
  App.onUser((u) => { me = u; render(); });
  window.addEventListener("langchange", render);
  setInterval(tick, 1000);
})();
