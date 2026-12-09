// أدمن عناوين الاستلام: كل مستخدمي الموقع + يوزره بالموقع الجديد + لحد 4 عناوين + زر تحقق من المطابقة الحرفية
(function () {
  const { db, esc } = App, root = document.getElementById("root"), MAX = 4, SHOW = 80;
  App.shell("giveaways");
  const L = (ar, en) => (window.I18N && I18N.lang === "en" ? en : ar);
  const TABS = () => `<h1 class="plain">${L("لوحة التحكم", "Dashboard")}</h1><div class="atabs"><a href="admin.html">${L("🎟️ المسابقات", "🎟️ Giveaways")}</a><a href="admin-bonus.html">${L("🎯 البونص هانت", "🎯 Bonus Hunt")}</a><a href="admin-tournaments.html">${L("⚔️ البطولات", "⚔️ Tournaments")}</a><a href="admin-slots.html">${L("🎰 الكولات", "🎰 Slot Calls")}</a><a href="admin-database.html">${L("🗄️ قاعدة البيانات", "🗄️ Database")}</a><a href="admin-payouts.html" class="on">${L("💳 عناوين الاستلام", "💳 Payout Addresses")}</a><a href="admin-points.html">${L("🏆 النقاط", "🏆 Points")}</a><a href="admin-support.html">${L("💬 الدعم", "💬 Support")}</a></div>`;
  const norm = (s) => String(s || "").trim().toLowerCase();
  let users = {}, pay = {}, q = "", started = false, isAdmin = false;

  App.onUser((u) => {
    isAdmin = !!(u && u.admin);
    if (!u) { root.innerHTML = TABS() + `<div class="empty"><div>${L("سجّل دخولك بحساب الأدمن على كيك", "Sign in with the admin Kick account")}</div><div class="center"><button class="btn primary" id="lg">${L("تسجيل الدخول", "Sign in")}</button></div></div>`; const b = document.getElementById("lg"); if (b) b.onclick = () => App.login(); }
    else if (!u.admin) root.innerHTML = `<div class="empty"><div>${L("حسابك مو أدمن: ", "Not an admin account: ")}${esc(u.name)}</div></div>`;
    else { build(); if (!started) { started = true; start(); } }
  });
  window.addEventListener("langchange", () => { if (isAdmin) { build(); paint(); } });

  const addrs = (uid) => { const a = (pay[uid] && pay[uid].addrs) || []; return (Array.isArray(a) ? a : Object.values(a)).filter(Boolean); };
  // يلاقي أصحاب نفس العنوان حرفياً (بدون اعتبار حالة الأحرف)، ويستثني uid اللي بنعدله
  function owners(addr, exceptUid) {
    const k = norm(addr), out = [];
    if (!k) return out;
    Object.keys(pay).forEach((uid) => { if (uid !== exceptUid && addrs(uid).some((a) => norm(a) === k)) out.push(uid); });
    return out;
  }
  const nm = (uid) => (users[uid] && users[uid].name) || uid;
  const who = (uid) => `<b>${esc(nm(uid))}</b>${pay[uid] && pay[uid].site ? ` <small dir="ltr">(${esc(pay[uid].site)})</small>` : ""}`;

  function build() {
    root.innerHTML = TABS() + `
      <div class="panel" style="margin-bottom:14px"><b>${L("تحقق من المطابقة", "Match check")}</b>
        <div class="msg" style="text-align:start">${L("اكتب عنوان وبيتأكد إذا نفس العنوان بالضبط مسجّل عند أي مستخدم.", "Enter an address to see if the exact same address is saved for any user.")}</div>
        <div class="row" style="gap:10px;flex-wrap:wrap"><div class="field" style="flex:1;min-width:240px;margin:0"><input id="chk" dir="ltr" autocomplete="off" spellcheck="false" placeholder="${L("العنوان", "Address")}"></div>
        <button class="btn primary" id="chkBtn">${L("تحقق من المطابقة", "Check match")}</button></div>
        <div id="chkRes" style="margin-top:12px"></div></div>
      <div class="panel"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px"><b>${L("المستخدمين", "Users")}</b>
        <div class="field" style="margin:0;min-width:340px;flex:1;max-width:460px"><input id="srch" autocomplete="off" placeholder="${L("ابحث بالاسم أو اليوزر أو العنوان", "Search by name, username or address")}" value="${esc(q)}"></div></div>
        <div class="msg" id="cnt" style="text-align:start"></div>
        <div class="utable-wrap"><table class="utable"><thead><tr><th>${L("كيك", "Kick")}</th><th>${L("يوزر", "Username")}</th><th>${L("عناوين الاستلام (حد أقصى 4)", "Payout addresses (max 4)")}</th></tr></thead><tbody id="body"></tbody></table></div></div>`;
    document.getElementById("chkBtn").onclick = check;
    document.getElementById("chk").onkeydown = (e) => { if (e.key === "Enter") check(); };
    document.getElementById("srch").oninput = (e) => { q = e.target.value; paint(true); };
  }

  function check() {
    const v = document.getElementById("chk").value.trim(), out = document.getElementById("chkRes");
    if (!v) { out.innerHTML = `<div class="msg">${L("اكتب عنوان أولاً", "Enter an address first")}</div>`; return; }
    const o = owners(v);
    out.innerHTML = o.length
      ? `<div class="msg err" style="text-align:start"><b>${L("مطابق: العنوان موجود مسبقاً عند", "Match: this address is already saved for")}</b><div style="margin-top:6px;display:grid;gap:4px">${o.map((u) => `<div>${who(u)}</div>`).join("")}</div></div>`
      : `<div class="msg ok" style="text-align:start"><b>${L("ما في تطابق: العنوان جديد", "No match: new address")}</b></div>`;
  }

  async function save(uid, site, list) {
    const clean = [], seen = new Set();
    list.forEach((a) => { const t = a.trim(); if (t && !seen.has(norm(t))) { seen.add(norm(t)); clean.push(t); } });
    const s = site.trim().slice(0, 60), data = s || clean.length ? { site: s, addrs: clean.slice(0, MAX), updatedAt: firebase.database.ServerValue.TIMESTAMP } : null;
    try { await db.ref("payouts/" + uid).set(data); App.toast(L("تم الحفظ", "Saved")); } catch (e) { console.error(e); App.toast(L("فشل الحفظ", "Save failed")); }
  }

  function paint(force) {
    const body = document.getElementById("body"); if (!body) return;
    if (!force && body.contains(document.activeElement)) return;      // ما نعيد الرسم وهو عم يكتب
    const k = norm(q);
    const all = Object.keys(users).map((uid) => ({ uid, name: users[uid].name || uid })).sort((a, b) => (addrs(b.uid).length > 0) - (addrs(a.uid).length > 0) || a.name.localeCompare(b.name));
    const list = all.filter((r) => !k || [r.name, (pay[r.uid] || {}).site, ...addrs(r.uid)].some((x) => norm(x).includes(k)));
    document.getElementById("cnt").textContent = L(`${list.length} مستخدم` + (list.length > SHOW ? ` (بعرض أول ${SHOW}، استعمل البحث)` : ""), `${list.length} users` + (list.length > SHOW ? ` (showing first ${SHOW}, use search)` : ""));
    body.innerHTML = list.slice(0, SHOW).map((r) => {
      const a = addrs(r.uid), n = Math.min(MAX, Math.max(a.length, 1));
      const ins = Array.from({ length: n }, (_, i) => `<input class="pa" dir="ltr" spellcheck="false" maxlength="120" value="${esc(a[i] || "")}" placeholder="${L("عنوان", "Address")} ${i + 1}" style="width:100%;margin-bottom:6px">`).join("");
      return `<tr data-u="${esc(r.uid)}"><td>${esc(r.name)}</td><td><input class="ps" dir="ltr" maxlength="60" value="${esc((pay[r.uid] || {}).site || "")}" placeholder="${L("اليوزر", "Username")}" style="min-width:150px"></td>
        <td><div class="pw">${ins}</div><div class="pdup" style="color:#ff8a8a;font-size:13px"></div>${a.length >= 1 && a.length < MAX ? `<button class="btn ghost small padd">${L("إضافة عنوان", "Add address")}</button>` : ""}</td></tr>`;
    }).join("") || `<tr><td colspan="3" class="empty">${L("ما في نتائج", "No results")}</td></tr>`;
    body.querySelectorAll("tr[data-u]").forEach((tr) => {
      const uid = tr.dataset.u, dupEl = tr.querySelector(".pdup");
      const vals = () => [...tr.querySelectorAll(".pa")].map((i) => i.value);
      const warn = () => { const d = []; vals().forEach((a) => owners(a, uid).forEach((o) => { if (!d.includes(o)) d.push(o); })); dupEl.textContent = d.length ? L("مكرر عند: ", "Duplicate with: ") + d.map(nm).join("، ") : ""; return d.length; };
      const commit = () => { const w = warn(); if (w) App.toast(L("تنبيه: العنوان موجود عند شخص ثاني", "Warning: address exists for another user")); save(uid, tr.querySelector(".ps").value, vals()); };
      tr.querySelectorAll("input").forEach((i) => { i.onchange = commit; });
      const add = tr.querySelector(".padd");
      if (add) add.onclick = () => { const w = tr.querySelector(".pw"), c = w.querySelectorAll(".pa").length; if (c >= MAX) return; const i = document.createElement("input"); i.className = "pa"; i.dir = "ltr"; i.maxLength = 120; i.placeholder = L("عنوان", "Address") + " " + (c + 1); i.style.cssText = "width:100%;margin-bottom:6px"; i.onchange = commit; w.appendChild(i); i.focus(); if (c + 1 >= MAX) add.remove(); };
      warn();
    });
  }

  function start() {
    db.ref("users").on("value", (s) => { users = s.val() || {}; paint(); });
    db.ref("payouts").on("value", (s) => { pay = s.val() || {}; paint(); });
  }
})();
