// الملف الشخصي: ربط ديسكورد (توثيق بالرول) + يوزر ستيك + عنوان USDT (BSC)
(function () {
  const { db, esc, C } = App;
  App.shell("");
  const root = document.getElementById("root");
  let prof = null, ver = null, profileUid, stopProfile;

  const MSG = {
    ok: "تم التوثيق بنجاح",
    banned: "حسابك محظور — بتقدر تتفرّج بس",
    vpn: "أوقف الـ VPN/البروكسي وحدّث الصفحة عشان يرجع توثيقك",
    alt: "تم إيقاف توثيق حسابك بسبب تشابه مع حساب آخر، تواصل مع الإدارة",
    norole: "حسابك انربط، بس ما عندك رول التوثيق بالسيرفر",
    nomember: "حساب الديسكورد هذا مو موجود بسيرفرنا — انضم للسيرفر وجرّب مرة ثانية",
    dup: "حساب الديسكورد هذا مربوط بحساب ثاني على الموقع",
    locked: "حسابك مربوط بديسكورد مسبقاً، التغيير بس عن طريق الإدارة",
    denied: "ألغيت الربط", err: "صار خطأ بالربط، جرّب مرة ثانية",
  };
  // رجوع من ديسكورد
  const qs = new URLSearchParams(location.search), dc = qs.get("dc"), who = qs.get("who");
  if (dc) { history.replaceState(null, "", location.pathname); setTimeout(() => App.toast((MSG[dc] || MSG.err) + (dc === "dup" && who ? " (" + who + ")" : "")), 600); }

  App.onUser((u) => {
    const uid = u?.uid || null;
    if (uid === profileUid) {
      if (uid) paintStatus();
      return;
    }
    stopProfile?.();
    stopProfile = null;
    profileUid = uid;
    prof = null;
    ver = null;
    if (!uid) {
      root.innerHTML = `<div class="empty"><div>سجّل دخولك بكيك لتشوف ملفك وتوثّق حسابك</div><div class="center"><button class="btn primary" id="l">تسجيل الدخول بكيك</button></div></div>`;
      document.getElementById("l").onclick = () => App.login("profile.html");
    } else {
      start(uid);
      paintStatus();
    }
  });

  async function api(path, method) {
    const t = await firebase.auth().currentUser.getIdToken();
    const r = await fetch(C.workerUrl + path, { method: method || "GET", headers: { Authorization: "Bearer " + t } });
    return r.json();
  }

  function start(uid) {
    root.innerHTML = `
      <h1 class="plain">ملفي الشخصي</h1>
      <div class="panel" id="csPanel"><h2>تخصيص البروفايل <a class="btn ghost small" id="csView" href="user.html?id=${esc(uid)}">عرض بروفايلي</a></h2>
        <div class="csprev"><div class="ubanner" id="csBn"></div><div class="csav" id="csAv"></div></div>
        <div class="row" style="margin:12px 0;gap:8px;flex-wrap:wrap">
          <label class="btn ghost small">تغيير الصورة<input type="file" id="csAvF" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label>
          <label class="btn ghost small">تغيير البانر<input type="file" id="csBnF" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label>
          <button class="btn ghost small" id="csRm">إزالة التخصيص</button></div>
        <div class="field"><label>نبذة قصيرة (حتى 80 حرف)</label><input id="csBio" maxlength="80" placeholder="اكتب شي عنك..." autocomplete="off"></div>
        <div style="margin-top:12px"><button class="btn primary" id="csSave">حفظ</button></div>
        <p class="hint" style="text-align:start;margin-top:12px">اسمك وبادجاتك من كيك (OG وVIP وغيرها) بتظهر دايماً جنب اسمك وما بتتغير. الصور بتنقص بحجمها تلقائياً. ممنوع المحتوى المسيء، والإدارة بتحذف أي صورة مخالفة.</p></div>
      <section class="panel participation" id="myParticipation"></section>
      <div class="panel" id="lvPanel"><h2>مستواي</h2><div class="hint" id="lvBox">جاري التحميل...</div></div>
      <div class="panel" id="bdPanel"><h2>بادجاتي <small id="bdCount"></small></h2><div id="bdBox" class="bdgs"></div>
        <details class="bdmore"><summary>كل البادجات</summary><div id="bdAll" class="bdgs"></div></details></div>
      <div class="panel"><h2>توثيق الحساب (ديسكورد)</h2>
        <p class="hint" style="text-align:start;margin-bottom:12px;font-size:14px"><span class="dot" id="vDot"></span> <span id="vText">جاري الفحص...</span></p>
        <p class="hint" style="text-align:start;margin-bottom:14px">لازم تربط حسابك بالديسكورد وتكون موثّق بسيرفرنا (عندك رول التوثيق) عشان تقدر تدخل المسابقات. <b>بعد الربط ما بتقدر تغيّره</b> (الحسابات المتعددة ممنوعة)، وأي تعديل لازم يتم عن طريق الإدارة.</p>
        <div class="row"><button class="btn primary" id="dLink">ربط ديسكورد</button>
          <button class="btn ghost" id="dRe">تحديث الحالة</button>
          ${C.discordInvite ? `<a class="btn ghost" href="${esc(C.discordInvite)}" target="_blank" rel="noopener">انضم للسيرفر</a>` : ""}</div>
      </div>
`;
    document.getElementById("dLink").onclick = linkDiscord;
    document.getElementById("dRe").onclick = recheck;
    const profileRef = db.ref("profiles/" + uid), verifiedRef = db.ref("verified/" + uid);
    const unmountParticipation = App.mountParticipation(document.getElementById("myParticipation"), uid);
    const updateProfile = profileRef.on("value", (s) => {
      if (profileUid !== uid) return;
      prof = s.val() || {};
      paintStatus();
    });
    const updateVerification = verifiedRef.on("value", (s) => {
      if (profileUid !== uid) return;
      ver = s.val();
      paintStatus();
    });
    stopProfile = () => {
      profileRef.off("value", updateProfile);
      verifiedRef.off("value", updateVerification);
      unmountParticipation();
    };
    recheck(true);
    paintLevel(uid);
    initCos(uid);
  }

  // تخصيص البروفايل
  function initCos(uid) {
    const panel = document.getElementById("csPanel"), $ = (x) => panel.querySelector("#" + x);
    let csNew = {};
    const paint = (cs) => {
      if (!panel.isConnected) return;
      cs = cs || {};
      $("csBn").style.backgroundImage = Cos.ok(csNew.banner || cs.banner) ? `url('${csNew.banner || cs.banner}')` : "";
      const av = Cos.ok(csNew.avatar || cs.avatar) ? csNew.avatar || cs.avatar : App.user.avatar || "";
      $("csAv").style.backgroundImage = av ? `url('${av.replace(/'/g, "")}')` : "";
      $("csAv").textContent = av ? "" : (App.user.name || "?")[0].toUpperCase();
    };
    let cur = {};
    db.ref("cosmetics/" + uid).once("value").then((s) => { cur = s.val() || {}; if (document.activeElement !== $("csBio")) $("csBio").value = typeof cur.bio === "string" ? cur.bio : ""; paint(cur); }).catch(() => {});
    const pick = (inp, key, dim) => ($(inp).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { csNew[key] = await Cos.toDataUrl(f, dim[0], dim[1], dim[2]); paint(cur); App.toast("جاهزة، اضغط حفظ"); }
      catch (err) { App.toast(String(err.message) === "size" ? "الصورة كبيرة، جرّب صورة ثانية" : "نوع الصورة غير مدعوم"); }
      e.target.value = "";
    });
    pick("csAvF", "avatar", Cos.AV); pick("csBnF", "banner", Cos.BN);
    $("csSave").onclick = async () => {
      const up = { updatedAt: firebase.database.ServerValue.TIMESTAMP }, bio = $("csBio").value.replace(/<[^>]*>/g, "").replace(/[<>"&]/g, "").trim().slice(0, Cos.BIO);
      if (csNew.avatar) up.avatar = csNew.avatar; if (csNew.banner) up.banner = csNew.banner; up.bio = bio;
      try { await db.ref("cosmetics/" + uid).update(up); cur = { ...cur, ...up }; csNew = {}; App.toast("تم الحفظ ✓"); } catch (e) { console.error(e); App.toast("فشل الحفظ"); }
    };
    $("csRm").onclick = async () => { if (!confirm("تحذف الصورة والبانر والنبذة؟")) return; try { await db.ref("cosmetics/" + uid).remove(); cur = {}; csNew = {}; $("csBio").value = ""; paint({}); App.toast("تم"); } catch (e) { App.toast("فشل"); } };
  }

  // اللفل والبادجات
  async function paintLevel(uid) {
    const box = document.getElementById("lvBox");
    try {
      const [lv, st, tops] = await Promise.all([Lv.loadLevel(uid), Lv.loadStats(uid).catch(() => ({})), Lv.top(200).catch(() => [])]);
      if (!box.isConnected) return;
      const xp = lv.xp || 0, pr = Lv.progress(xp), i = xp > 0 ? tops.findIndex((x) => x.uid === uid) : -1;
      const stats = { ...st, level: pr.level, ab: lv.ab, subMonths: lv.subMonths || 0, msgs: lv.msgs || 0, hours: Math.floor((lv.mins || 0) / 60) };
      box.className = "";
      box.innerHTML = `<div class="lvrow"><div class="lvnum"><b>${pr.level}</b><small>المستوى</small></div>
        <div class="lvmain"><div class="lvtop"><span>${xp.toLocaleString("en")} XP</span><span class="m">${pr.level >= Lv.MAX ? "المستوى الأقصى" : "باقي " + pr.left.toLocaleString("en") + " للمستوى " + (pr.level + 1)}</span></div>
          <div class="bar"><i style="width:${pr.pct}%"></i></div>
          <div class="lvstats"><span>الرتبة <b>${i >= 0 ? `<span dir="ltr" style="unicode-bidi:isolate">#${i + 1}</span>` : "—"}</b></span><span>الرسائل <b>${stats.msgs.toLocaleString("en")}</b></span><span>ساعات التواجد <b>${stats.hours}</b></span><span>الاشتراك <b>${stats.subMonths ? stats.subMonths + " شهر" : "—"}</b></span></div></div></div>
        <p class="hint" style="text-align:start;margin-top:12px">النقاط من الرسائل بالبث، وتواجدك أثناء البث، واشتراكك بالقناة (كل شهر اشتراك بيرفعك). الأوامر بالشات <span dir="ltr" style="unicode-bidi:isolate">!level &nbsp;·&nbsp; !top</span></p>`;
      const all = Lv.badges(stats), got = all.filter((b) => b.ok);
      document.getElementById("bdCount").innerHTML = `<span dir="ltr" style="unicode-bidi:isolate">${got.length} / ${all.length}</span>`;
      document.getElementById("bdBox").innerHTML = got.length ? Lv.html(got, esc) : '<div class="hint">لسا ما عندك بادجات — شارك وخمّن وتفاعل بالبث</div>';
      document.getElementById("bdAll").innerHTML = Lv.html(all.filter((b) => !b.ok), esc);
    } catch (e) { console.error(e); box.textContent = "تعذّر تحميل المستوى"; }
  }

  function paintStatus() {
    const dot = document.getElementById("vDot"), tx = document.getElementById("vText"), link = document.getElementById("dLink"), re = document.getElementById("dRe");
    if (!dot) return;
    const d = prof && prof.discord;
    const ok = !!(ver && ver.ok);
    dot.classList.toggle("on", ok);
    link.style.display = d ? "none" : "";                 // بعد الربط مقفول
    link.textContent = "ربط ديسكورد";
    re.style.display = d ? "" : "none";
    tx.textContent = ok ? `موثّق ✓ — ديسكورد: ${d ? d.name : ""}`
      : !d ? "غير مربوط — اربط حساب الديسكورد"
      : ver && ver.status === "banned" ? "حسابك محظور — بتقدر تتفرّج بس."
      : ver && ver.status === "vpn" ? "أوقف الـ VPN/البروكسي وحدّث الصفحة عشان يرجع توثيقك."
      : ver && ver.status === "alt" ? "تم إيقاف توثيق حسابك بسبب تشابه مع حساب آخر. تواصل مع الإدارة لو هذا خطأ."
      : ver && ver.status === "nomember" ? `مربوط (${d.name}) بس حسابك مو موجود بالسيرفر`
      : `مربوط (${d.name}) بس ما عندك رول التوثيق`;
  }

  async function linkDiscord() {
    const b = document.getElementById("dLink"); b.disabled = true;
    try { const r = await api("/discord/start"); if (!r.url) throw new Error(r.error); location.href = r.url; }
    catch (e) { console.error(e); App.toast(String(e.message) === "locked" ? MSG.locked : String(e.message) === "banned" ? MSG.banned : "تعذّر بدء الربط"); b.disabled = false; }
  }
  async function recheck(silent) {
    try {
      const r = await api("/discord/recheck", "POST");
      if (r.error) throw new Error(r.error);
      if (silent !== true) App.toast(r.status === "ok" ? MSG.ok : r.status === "none" ? "اربط حساب الديسكورد أولاً" : MSG[r.status] || MSG.err);
    } catch (e) { if (silent !== true) App.toast("تعذّر تحديث الحالة"); }
  }
})();
