// ليدر بورد المتفاعلين (نقاط الشات والتواجد والجيفت): pts/{uid} = {name, p, sub, gifts ...}  ptsMeta = {startAt, endsAt}  ptsPrizes/{1..10}
(function () {
  const { db, esc } = App, box = document.getElementById("lb");
  App.shell("leaderboard");
  const L = (ar, en) => (window.I18N && I18N.lang === "en" ? en : ar);   // نصوص ثنائية اللغة مباشرة (بدون قاموس)
  const fmt = (n) => Math.floor(n || 0).toLocaleString("en");
  const CROWN = '<svg class="ccl-crown" viewBox="0 0 24 24" fill="currentColor"><path d="M3 18h18l1-11-5 4-5-8-5 8-5-4z"/></svg>';
  const link = (r) => (/^kick_\d+$/.test(r.uid) ? `<a href="user.html?id=${r.uid}">${esc(r.name)}</a>` : esc(r.name));
  const ini = (r) => esc((String(r.name || "?").charAt(0) || "?").toUpperCase());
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
  let rows = [], meta = null, me = null, prizes = {};
  const archiveItems = [];
  const archivePageSize = 12;
  let archiveKey, moreRounds = true, loadingArchive = false, archiveError = false;

  box.innerHTML = '<div class="ccl-end"><div class="ccl-cd" id="lbCd" style="direction:ltr"></div><div class="ccl-upd" id="lbYou"></div></div><div id="lbMain"></div><section class="panel lb-archive" id="lbArchive" hidden></section>';
  const archive = document.getElementById("lbArchive");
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
    main.innerHTML = podium() + table + empty + how;
  }
  const historyDate = (round) => {
    const at = Number(round.at || round.key);
    return at > 0 && Number.isFinite(new Date(at).getTime())
      ? new Intl.DateTimeFormat(L("ar", "en-GB"), { dateStyle: "long", numberingSystem: "latn" }).format(at)
      : round.key;
  };
  const roundLeaders = (round) => Object.entries(round?.top || {}).map(([, row]) => row)
    .filter((row) => row && typeof row === "object").slice(0, 10);

  function renderArchive() {
    const selected = archiveItems.find((round) => round.key === archiveKey) || archiveItems[0];
    archive.hidden = !selected && !loadingArchive && !archiveError && !moreRounds;
    if (archive.hidden) return;
    archive.innerHTML = `
      <div class="lb-archive-head"><h2>${L("أرشيف الليدر بورد", "Leaderboard archive")}</h2>
      ${selected ? `<label for="lbRound">${L("الجولة", "Round")}
        <select id="lbRound">${archiveItems.map((round) => `<option value="${esc(round.key)}"${round === selected ? " selected" : ""}>${esc(historyDate(round))}</option>`).join("")}</select></label>` : ""}</div>
      ${selected ? '<div id="lbArchiveRows" aria-live="polite"></div>' : ""}
      ${loadingArchive || archiveError ? `<p class="hint" role="status">${loadingArchive
        ? L("جاري تحميل الجولات…", "Loading rounds…") : L("تعذّر تحميل الجولات.", "Could not load rounds.")}</p>` : ""}
      ${moreRounds && !loadingArchive ? `<button class="btn ghost small" id="lbOlder" type="button">${archiveError
        ? L("إعادة المحاولة", "Try again") : L("تحميل جولات أقدم", "Load older rounds")}</button>` : ""}`;
    const select = document.getElementById("lbRound");
    if (select) {
      const display = () => {
        archiveKey = select.value;
        const round = archiveItems.find((item) => item.key === archiveKey);
        document.getElementById("lbArchiveRows").innerHTML = `<div class="ccl-table">${head(L("الجائزة", "Prize"))}
          ${roundLeaders(round).map((row, index) => `<div class="ccl-tr c3">
            <span class="ccl-pl">${index + 1}</span>
            <span class="ccl-us"><span class="ccl-av">${ini(row)}</span><span class="lb-user-name">${link(row)}</span></span>
            <span class="ccl-w">${fmt(row.p)}</span><span>${row.prize ? `<span class="ccl-prize">${esc(row.prize)}</span>` : "—"}</span></div>`).join("")}</div>`;
      };
      select.addEventListener("change", display);
      display();
    }
    const older = document.getElementById("lbOlder");
    if (older) older.onclick = loadArchive;
  }

  let archiveCursor;
  async function loadArchive() {
    if (loadingArchive || !moreRounds) return;
    loadingArchive = true;
    archiveError = false;
    renderArchive();
    try {
      let query = db.ref("ptsHistory").orderByKey();
      if (archiveCursor) query = query.endBefore(archiveCursor);
      const snap = await query.limitToLast(archivePageSize + 1).once("value");
      const page = [];
      snap.forEach((child) => { page.push({ ...child.val(), key: child.key }); });
      moreRounds = page.length > archivePageSize;
      const rounds = page.reverse().slice(0, archivePageSize);
      archiveCursor = rounds.at(-1)?.key || archiveCursor;
      archiveItems.push(...rounds.filter((round) => roundLeaders(round).length));
    } catch {
      archiveError = true;
    } finally {
      loadingArchive = false;
      renderArchive();
    }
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
  loadArchive();
  App.onUser((u) => { me = u; render(); });
  window.addEventListener("langchange", () => { render(); renderArchive(); });
  setInterval(tick, 1000);
})();
