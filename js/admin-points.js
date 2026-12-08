// أدمن النقاط: الريست (يدوي)، زيادة/خصم نقاط لأي شخص، قائمة الأعلى، وسجل العمليات
(function () {
  const { db, esc } = App, C = window.CONFIG, root = document.getElementById("root");
  App.shell("giveaways");
  const TABS = `<h1 class="plain">لوحة التحكم</h1><div class="atabs"><a href="admin.html">🎟️ المسابقات</a><a href="admin-bonus.html">🎯 البونص هانت</a><a href="admin-tournaments.html">⚔️ البطولات</a><a href="admin-slots.html">🎰 السلوت كول</a><a href="admin-profiles.html">👤 البروفايلات</a><a href="admin-stats.html">📊 الإحصائيات</a><a href="admin-points.html" class="on">🏆 النقاط</a><a href="admin-support.html">💬 الدعم</a><a href="admin-database.html">🗄️ قاعدة البيانات</a></div>`;
  const fmt = (n) => Math.floor(n || 0).toLocaleString("en");
  const left = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600); return d + " يوم و " + h + " ساعة"; };
  const when = (t) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  let pts = {}, users = {}, meta = null, logs = [], pick = null, started = false;

  App.onUser((u) => {
    if (!u) { root.innerHTML = TABS + '<div class="empty"><div>سجّل دخولك بحساب الأدمن على كيك</div><div class="center"><button class="btn primary" id="l">تسجيل الدخول بكيك</button></div></div>'; document.getElementById("l").onclick = () => App.login("admin-points.html"); }
    else if (!u.admin) root.innerHTML = `<div class="empty"><div>حسابك (${esc(u.name)}) مو أدمن</div></div>`;
    else if (!started) { started = true; start(); }
  });

  async function api(path, body) {
    const t = await firebase.auth().currentUser.getIdToken();
    const r = await fetch(C.workerUrl + path, { method: "POST", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || r.status);
    return j;
  }

  function start() {
    root.innerHTML = TABS + `
      <div class="panel" style="margin-bottom:14px"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">
        <div><b>الدور الحالي</b><div class="msg" id="pmeta" style="text-align:start"></div></div>
        <button class="btn danger" id="preset">ريست النقاط للكل الآن</button></div></div>
      <div class="panel" style="margin-bottom:14px"><b>زيادة / خصم نقاط</b>
        <div class="field"><label>ابحث بالاسم</label><input id="psearch" autocomplete="off" placeholder="اكتب اسم المستخدم"></div>
        <div id="pres" class="row" style="gap:6px;flex-wrap:wrap"></div>
        <div class="msg" id="ppick" style="text-align:start"></div>
        <div class="row" style="gap:10px;flex-wrap:wrap"><div class="field" style="flex:1;min-width:120px"><label>عدد النقاط</label><input id="pamt" type="number" min="1" step="1" dir="ltr" placeholder="مثلاً 500"></div>
        <div class="field" style="flex:2;min-width:180px"><label>السبب (اختياري)</label><input id="preason" maxlength="120"></div></div>
        <div class="row" style="justify-content:center"><button class="btn primary" id="padd">إضافة</button><button class="btn danger" id="psub">خصم</button></div></div>
      <div class="panel" style="margin-bottom:14px"><b>الأعلى (50)</b><div class="utable-wrap"><table class="utable"><thead><tr><th>#</th><th>الاسم</th><th>النقاط</th><th>جيفتات</th><th></th></tr></thead><tbody id="ptop"></tbody></table></div></div>
      <div class="panel"><b>آخر العمليات</b><div id="plog" class="msg" style="text-align:start"></div></div>`;
    document.getElementById("preset").onclick = async () => {
      if (!confirm("متأكد؟ رح تنمسح نقاط كل الناس ويبدأ دور جديد. أعلى 10 بينحفظوا بالأرشيف.")) return;
      try { const r = await api("/guard/pts-reset"); App.toast("تم الريست ✓ (" + r.users + " مستخدم)"); } catch (e) { App.toast("فشل الريست"); }
    };
    const go = async (sign) => {
      if (!pick) return App.toast("اختر شخص أول");
      const n = Math.floor(Number(document.getElementById("pamt").value));
      if (!(n > 0)) return App.toast("اكتب عدد النقاط");
      try { const r = await api("/guard/pts-adjust", { uid: pick.uid, delta: sign * n, reason: document.getElementById("preason").value.trim() }); App.toast("تم ✓ (" + fmt(r.before) + " → " + fmt(r.after) + ")"); document.getElementById("pamt").value = ""; }
      catch (e) { App.toast("فشلت العملية"); }
    };
    document.getElementById("padd").onclick = () => go(1);
    document.getElementById("psub").onclick = () => go(-1);
    document.getElementById("psearch").oninput = search;
    db.ref("pts").orderByChild("p").limitToLast(50).on("value", (s) => { pts = s.val() || {}; paint(); });
    db.ref("users").once("value").then((s) => { users = s.val() || {}; }).catch(() => {});
    db.ref("ptsMeta").on("value", (s) => { meta = s.val(); paint(); });
    db.ref("ptsLog").orderByKey().limitToLast(20).on("value", (s) => { logs = Object.values(s.val() || {}).sort((a, b) => b.at - a.at); paint(); });
    setInterval(paint, 60000);
  }
  function choose(uid, name) { pick = { uid, name }; document.getElementById("ppick").textContent = "المختار: " + name + " — نقاطه الحالية: " + fmt((pts[uid] || {}).p); document.getElementById("pres").innerHTML = ""; document.getElementById("pamt").focus(); }
  function search() {
    const q = document.getElementById("psearch").value.trim().toLowerCase(), el = document.getElementById("pres");
    if (q.length < 2) { el.innerHTML = ""; return; }
    const hit = Object.entries(users).filter(([uid, u]) => /^kick_\d+$/.test(uid) && String((u && u.name) || "").toLowerCase().includes(q)).slice(0, 8);
    el.innerHTML = hit.map(([uid, u]) => `<button class="btn ghost small" data-u="${esc(uid)}" data-n="${esc(u.name)}">${esc(u.name)}</button>`).join("") || '<span class="msg">ما في نتائج</span>';
    el.querySelectorAll("[data-u]").forEach((b) => (b.onclick = () => choose(b.dataset.u, b.dataset.n)));
  }
  function paint() {
    const m = document.getElementById("pmeta"); if (!m) return;
    m.textContent = meta && meta.endsAt ? "بدأ " + when(meta.startAt) + " — ينتهي " + when(meta.endsAt) + " (باقي " + left(meta.endsAt - App.now()) + ")" : "لسا ما بدأ، بيبدأ تلقائياً مع أول تشغيل للـ Worker";
    const rows = Object.entries(pts).map(([uid, x]) => ({ uid, ...x })).sort((a, b) => b.p - a.p);
    document.getElementById("ptop").innerHTML = rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name || r.uid)}${r.sub ? " (مشترك)" : ""}</td><td dir="ltr">${fmt(r.p)}</td><td>${r.gifts || 0}</td><td><button class="btn ghost small" data-e="${esc(r.uid)}" data-n="${esc(r.name || r.uid)}">تعديل</button></td></tr>`).join("") || '<tr><td colspan="5" class="msg">ما في نقاط</td></tr>';
    document.querySelectorAll("#ptop [data-e]").forEach((b) => (b.onclick = () => { choose(b.dataset.e, b.dataset.n); window.scrollTo({ top: 0, behavior: "smooth" }); }));
    document.getElementById("plog").innerHTML = logs.map((l) => l.act === "reset" ? `<div>ريست (${esc(l.by)}) — ${when(l.at)} — ${l.users || 0} مستخدم</div>` : `<div>${esc(l.name || l.uid)}: ${l.delta > 0 ? "+" : ""}${fmt(l.delta)} (${fmt(l.before)} → ${fmt(l.after)}) ${l.reason ? "— " + esc(l.reason) : ""} <small>${esc(l.by)} · ${when(l.at)}</small></div>`).join("") || "ما في عمليات";
  }
})();
