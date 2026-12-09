// أدمن النقاط: الريست (يدوي)، زيادة/خصم نقاط لأي شخص، جوائز المراكز (1-10)، قائمة الأعلى، وسجل العمليات
(function () {
  const { db, esc } = App, C = window.CONFIG, root = document.getElementById("root");
  App.shell("giveaways");
  const L = (ar, en) => (window.I18N && I18N.lang === "en" ? en : ar);
  const TABS = () => `<h1 class="plain">${L("لوحة التحكم", "Dashboard")}</h1><div class="atabs"><a href="admin.html">${L("🎟️ المسابقات", "🎟️ Giveaways")}</a><a href="admin-bonus.html">${L("🎯 البونص هانت", "🎯 Bonus Hunt")}</a><a href="admin-tournaments.html">${L("⚔️ البطولات", "⚔️ Tournaments")}</a><a href="admin-slots.html">${L("🎰 السلوت كول", "🎰 Slot Calls")}</a><a href="admin-profiles.html">${L("👤 البروفايلات", "👤 Profiles")}</a><a href="admin-stats.html">${L("📊 الإحصائيات", "📊 Stats")}</a><a href="admin-payouts.html">${L("💳 عناوين الاستلام", "💳 Payout Addresses")}</a><a href="admin-points.html" class="on">${L("🏆 النقاط", "🏆 Points")}</a><a href="admin-support.html">${L("💬 الدعم", "💬 Support")}</a><a href="admin-database.html">${L("🗄️ قاعدة البيانات", "🗄️ Database")}</a></div>`;
  const fmt = (n) => Math.floor(n || 0).toLocaleString("en");
  const left = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600); return L(d + " يوم و " + h + " ساعة", d + "d " + h + "h"); };
  const when = (t) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  let pts = {}, users = {}, meta = null, logs = [], prizes = {}, pick = null, started = false, isAdmin = false;

  App.onUser((u) => {
    isAdmin = !!(u && u.admin);
    if (!u) { root.innerHTML = TABS() + `<div class="empty"><div>${L("سجّل دخولك بحساب الأدمن على كيك", "Sign in with the admin Kick account")}</div><div class="center"><button class="btn primary" id="l">${L("تسجيل الدخول بكيك", "Sign in with Kick")}</button></div></div>`; document.getElementById("l").onclick = () => App.login("admin-points.html"); }
    else if (!u.admin) root.innerHTML = `<div class="empty"><div>${L("حسابك مو أدمن: ", "Not an admin account: ")}${esc(u.name)}</div></div>`;
    else { build(); if (!started) { started = true; start(); } }
  });
  window.addEventListener("langchange", () => { if (isAdmin) { build(); paint(); } });

  async function api(path, body) {
    const t = await firebase.auth().currentUser.getIdToken();
    const r = await fetch(C.workerUrl + path, { method: "POST", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || r.status);
    return j;
  }

  function build() {
    const pz = Array.from({ length: 10 }, (_, i) => `<div class="field" style="min-width:150px;flex:1"><label>${L("المركز", "Rank")} ${i + 1}</label><input data-pz="${i + 1}" maxlength="40" value="${esc((prizes[i + 1]) || "")}" placeholder="${L("مثلاً 25$", "e.g. $25")}"></div>`).join("");
    root.innerHTML = TABS() + `
      <div class="panel" style="margin-bottom:14px"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">
        <div><b>${L("الدور الحالي", "Current round")}</b><div class="msg" id="pmeta" style="text-align:start"></div></div>
        <button class="btn danger" id="preset">${L("ريست النقاط للكل الآن", "Reset all points now")}</button></div></div>
      <div class="panel" style="margin-bottom:14px"><b>${L("جوائز المراكز (أول 10)", "Rank prizes (top 10)")}</b>
        <div class="msg" style="text-align:start">${L("اكتب الجائزة لكل مركز، وبتظهر بصفحة الليدر بورد. اترك الخانة فاضية لو ما في جائزة.", "Enter a prize for each rank; it shows on the leaderboard page. Leave empty for no prize.")}</div>
        <div class="row" style="gap:10px;flex-wrap:wrap">${pz}</div>
        <div class="row" style="justify-content:center"><button class="btn primary" id="pzsave">${L("حفظ الجوائز", "Save prizes")}</button></div></div>
      <div class="panel" style="margin-bottom:14px"><b>${L("زيادة / خصم نقاط", "Add / remove points")}</b>
        <div class="field"><label>${L("ابحث بالاسم", "Search by name")}</label><input id="psearch" autocomplete="off" placeholder="${L("اكتب اسم المستخدم", "Type a username")}"></div>
        <div id="pres" class="row" style="gap:6px;flex-wrap:wrap"></div>
        <div class="msg" id="ppick" style="text-align:start"></div>
        <div class="row" style="gap:10px;flex-wrap:wrap"><div class="field" style="flex:1;min-width:120px"><label>${L("عدد النقاط", "Points")}</label><input id="pamt" type="number" min="1" step="1" dir="ltr" placeholder="${L("مثلاً 500", "e.g. 500")}"></div>
        <div class="field" style="flex:2;min-width:180px"><label>${L("السبب (اختياري)", "Reason (optional)")}</label><input id="preason" maxlength="120"></div></div>
        <div class="row" style="justify-content:center"><button class="btn primary" id="padd">${L("إضافة", "Add")}</button><button class="btn danger" id="psub">${L("خصم", "Remove")}</button></div></div>
      <div class="panel" style="margin-bottom:14px"><b>${L("الأعلى (50)", "Top 50")}</b><div class="utable-wrap"><table class="utable"><thead><tr><th>#</th><th>${L("الاسم", "Name")}</th><th>${L("النقاط", "Points")}</th><th>${L("جيفتات", "Gifts")}</th><th></th></tr></thead><tbody id="ptop"></tbody></table></div></div>
      <div class="panel"><b>${L("آخر العمليات", "Recent actions")}</b><div id="plog" class="msg" style="text-align:start"></div></div>`;
    document.getElementById("preset").onclick = async () => {
      if (!confirm(L("متأكد؟ رح تنمسح نقاط كل الناس ويبدأ دور جديد. أعلى 10 بينحفظوا بالأرشيف.", "Are you sure? Everyone's points will be wiped and a new round starts. The top 10 are saved to the archive."))) return;
      try { const r = await api("/guard/pts-reset"); App.toast(L("تم الريست (" + r.users + " مستخدم)", "Reset done (" + r.users + " users)")); } catch (e) { App.toast(L("فشل الريست", "Reset failed")); }
    };
    document.getElementById("pzsave").onclick = async () => {
      const o = {}; root.querySelectorAll("[data-pz]").forEach((i) => { const v = i.value.trim(); if (v) o[i.dataset.pz] = v; });
      try { await db.ref("ptsPrizes").set(Object.keys(o).length ? o : null); App.toast(L("تم حفظ الجوائز", "Prizes saved")); } catch (e) { console.error(e); App.toast(L("فشل الحفظ", "Save failed")); }
    };
    const go = async (sign) => {
      if (!pick) return App.toast(L("اختر شخص أول", "Pick a user first"));
      const n = Math.floor(Number(document.getElementById("pamt").value));
      if (!(n > 0)) return App.toast(L("اكتب عدد النقاط", "Enter the points"));
      try { const r = await api("/guard/pts-adjust", { uid: pick.uid, delta: sign * n, reason: document.getElementById("preason").value.trim() }); App.toast(L("تم", "Done") + " (" + fmt(r.before) + " → " + fmt(r.after) + ")"); document.getElementById("pamt").value = ""; }
      catch (e) { App.toast(L("فشلت العملية", "Action failed")); }
    };
    document.getElementById("padd").onclick = () => go(1);
    document.getElementById("psub").onclick = () => go(-1);
    document.getElementById("psearch").oninput = search;
    if (pick) choose(pick.uid, pick.name);
  }
  function start() {
    db.ref("pts").orderByChild("p").limitToLast(50).on("value", (s) => { pts = s.val() || {}; paint(); });
    db.ref("users").once("value").then((s) => { users = s.val() || {}; }).catch(() => {});
    db.ref("ptsMeta").on("value", (s) => { meta = s.val(); paint(); });
    db.ref("ptsPrizes").on("value", (s) => { prizes = s.val() || {}; root.querySelectorAll("[data-pz]").forEach((i) => { if (document.activeElement !== i) i.value = prizes[i.dataset.pz] || ""; }); });
    db.ref("ptsLog").orderByKey().limitToLast(20).on("value", (s) => { logs = Object.values(s.val() || {}).sort((a, b) => b.at - a.at); paint(); });
    setInterval(paint, 60000);
  }
  function choose(uid, name) { pick = { uid, name }; const el = document.getElementById("ppick"); if (!el) return; el.textContent = L("المختار: ", "Selected: ") + name + L(" — نقاطه الحالية: ", " — current points: ") + fmt((pts[uid] || {}).p); document.getElementById("pres").innerHTML = ""; document.getElementById("pamt").focus(); }
  function search() {
    const q = document.getElementById("psearch").value.trim().toLowerCase(), el = document.getElementById("pres");
    if (q.length < 2) { el.innerHTML = ""; return; }
    const hit = Object.entries(users).filter(([uid, u]) => /^kick_\d+$/.test(uid) && String((u && u.name) || "").toLowerCase().includes(q)).slice(0, 8);
    el.innerHTML = hit.map(([uid, u]) => `<button class="btn ghost small" data-u="${esc(uid)}" data-n="${esc(u.name)}">${esc(u.name)}</button>`).join("") || `<span class="msg">${L("ما في نتائج", "No results")}</span>`;
    el.querySelectorAll("[data-u]").forEach((b) => (b.onclick = () => choose(b.dataset.u, b.dataset.n)));
  }
  function paint() {
    const m = document.getElementById("pmeta"); if (!m) return;
    m.textContent = meta && meta.endsAt ? L("بدأ " + when(meta.startAt) + " — ينتهي " + when(meta.endsAt) + " (باقي " + left(meta.endsAt - App.now()) + ")", "Started " + when(meta.startAt) + " — ends " + when(meta.endsAt) + " (" + left(meta.endsAt - App.now()) + " left)") : L("لسا ما بدأ، بيبدأ تلقائياً مع أول تشغيل للـ Worker", "Not started yet; it starts automatically once the Worker runs");
    const rows = Object.entries(pts).map(([uid, x]) => ({ uid, ...x })).sort((a, b) => b.p - a.p);
    document.getElementById("ptop").innerHTML = rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name || r.uid)}${r.sub ? L(" (مشترك)", " (subscriber)") : ""}</td><td dir="ltr">${fmt(r.p)}</td><td>${r.gifts || 0}</td><td><button class="btn ghost small" data-e="${esc(r.uid)}" data-n="${esc(r.name || r.uid)}">${L("تعديل", "Edit")}</button></td></tr>`).join("") || `<tr><td colspan="5" class="msg">${L("ما في نقاط", "No points yet")}</td></tr>`;
    document.querySelectorAll("#ptop [data-e]").forEach((b) => (b.onclick = () => { choose(b.dataset.e, b.dataset.n); window.scrollTo({ top: 0, behavior: "smooth" }); }));
    document.getElementById("plog").innerHTML = logs.map((l) => l.act === "reset" ? `<div>${L("ريست", "Reset")} (${esc(l.by)}) — ${when(l.at)} — ${l.users || 0} ${L("مستخدم", "users")}</div>` : `<div>${esc(l.name || l.uid)}: ${l.delta > 0 ? "+" : ""}${fmt(l.delta)} (${fmt(l.before)} → ${fmt(l.after)}) ${l.reason ? "— " + esc(l.reason) : ""} <small>${esc(l.by)} · ${when(l.at)}</small></div>`).join("") || L("ما في عمليات", "No actions yet");
  }
})();
