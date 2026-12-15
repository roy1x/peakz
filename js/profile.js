// الملف الشخصي: التخصيص، توثيق ديسكورد، وربط اسم المستخدم في RTP.BET
(function () {
  const { db, esc, C } = App;
  App.shell("");
  const root = document.getElementById("root");
  const $ = (id) => document.getElementById(id);
  let prof = null, ver = null, rtpUsername, rtpReadError, profileUid, stopProfile;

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
    rtpUsername = undefined;
    rtpReadError = false;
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
    const { name, avatar } = App.user;
    root.innerHTML = `
      <div class="profile-title"><h1 class="plain">ملفي الشخصي</h1>
        <button type="button" class="btn ghost small" id="csOpen">تخصيص البروفايل</button></div>
      <section class="panel profile-hero" aria-label="ملخص الحساب">
        <div class="profile-banner" id="profileBanner"></div>
        <div class="profile-summary">
          <div class="profile-identity">
            <div class="profile-avatar">
              ${avatar ? `<img src="${esc(avatar)}" alt="">` : `<b>${esc(name[0]?.toUpperCase() || "?")}</b>`}
              <span id="profileLevelBadge" hidden></span>
            </div>
            <div class="profile-identity-text">
              <div class="profile-name"><h2><bdi>${esc(name)}</bdi></h2><span class="profile-pill" id="profileVerification">جاري الفحص...</span></div>
              <div class="profile-kick-id"><bdi>Kick ID · ${esc(uid.replace(/^kick_/, ""))}</bdi></div>
              <div class="kbs" id="profileKickBadges"></div>
              <p class="ubio" id="profileBio" dir="auto" hidden></p>
            </div>
          </div>
          <div class="profile-numbers">
            <div><small>النقاط</small><strong id="profilePoints">—</strong></div>
            <div><small>المستوى</small><strong id="profileLevel">—</strong></div>
          </div>
        </div>
        <div id="profileProgress" hidden>
          <div class="profile-progress-label"><span>التقدم للمستوى التالي</span><bdi id="profileXp"></bdi></div>
          <progress id="profileXpProgress" max="100" aria-label="التقدم للمستوى التالي"></progress>
        </div>
      </section>

      <div class="profile-links">
        <section class="panel profile-link-card" aria-labelledby="accountLinksTitle">
          <h2 id="accountLinksTitle">الحسابات المرتبطة</h2>
          <ul class="profile-account-list">
            <li><img class="profile-kick-icon" src="img/kick.png" alt="">
              <div><b dir="ltr">Kick</b><bdi>${esc(name)}</bdi></div><span class="profile-pill success">متصل</span></li>
            <li><img class="profile-discord-icon" src="img/discord.png" alt="">
              <div><b dir="ltr">Discord</b><bdi id="profileDiscordName"></bdi></div><span class="profile-pill" id="profileDiscordStatus">جاري الفحص...</span></li>
          </ul>
          <p class="hint profile-verification-hint"><span id="vText">جاري الفحص...</span></p>
          <div class="profile-actions">
            <button class="btn primary small" id="dLink" hidden>ربط ديسكورد</button>
            <button class="btn ghost small" id="dRe" hidden>تحديث الحالة</button>
            ${C.discordInvite ? `<a class="btn ghost small" href="${esc(C.discordInvite)}" target="_blank" rel="noopener">انضم للسيرفر</a>` : ""}
          </div>
        </section>

        <section class="panel profile-link-card" aria-labelledby="rtpTitle">
          <div class="profile-rtp-heading">
            <span class="profile-rtp-icon" aria-hidden="true">R</span>
            <h2 id="rtpTitle">حساب <bdi>RTP.BET</bdi></h2>
            <span class="profile-pill" id="rtpStatus" aria-live="polite">جاري التحميل...</span>
          </div>
          <form class="profile-rtp-form" id="rtpForm" hidden>
            <label for="rtpInput">اسم المستخدم على <bdi>RTP.BET</bdi></label>
            <div class="profile-rtp-field"><input id="rtpInput" dir="ltr" maxlength="60" placeholder="ExamplePlayer" autocomplete="off" spellcheck="false" required>
              <button type="submit" class="btn primary" id="rtpSubmit">ربط الحساب</button></div>
            <p class="hint">يمكنك تسجيل اسم المستخدم مرة واحدة.</p>
          </form>
          <div class="profile-rtp-locked" id="rtpLocked" hidden>
            <span class="profile-rtp-lock" aria-hidden="true">✓</span>
            <div><bdi id="rtpName"></bdi><p class="hint">اسم المستخدم مثبّت. التعديل متاح للإدارة.</p></div>
          </div>
          <p class="hint profile-rtp-note" id="rtpNote" hidden></p>
          <p class="hint" id="rtpError" role="status" hidden></p>
        </section>
      </div>

      <section class="panel" id="bdPanel"><h2>بادجاتي <small id="bdCount"></small></h2><div id="bdBox" class="bdgs"></div>
        <details class="bdmore"><summary>كل البادجات</summary><div id="bdAll" class="bdgs"></div></details></section>
      <section class="panel participation" id="myParticipation"></section>
      <section class="panel" id="lvPanel"><h2>مستواي</h2><div class="hint" id="lvBox">جاري التحميل...</div></section>

      <dialog id="csPanel" class="profile-dialog" aria-labelledby="csTitle">
        <form method="dialog">
          <h2 id="csTitle">تخصيص البروفايل</h2>
          <p class="hint">صورة البروفايل تُعرض من حسابك على <bdi>Kick</bdi>.</p>
          <div class="profile-banner" id="csBn"></div>
          <div class="profile-actions">
            <label class="btn ghost small profile-upload">تغيير البنر<input type="file" id="csBnF" accept="image/png,image/jpeg,image/webp,image/gif"></label>
            <button class="btn ghost small" type="button" id="csRm">إزالة البنر</button>
          </div>
          <div class="field"><label for="csBio">لمحة عني (حتى 80 حرف)</label><input id="csBio" dir="auto" maxlength="80" placeholder="اكتب شي عنك..." autocomplete="off"></div>
          <p class="hint" id="csStatus" role="status" hidden></p>
          <div class="profile-actions">
            <a class="btn ghost small profile-public-link" id="csView" href="user.html?id=${esc(uid)}">عرض بروفايلي</a>
            <button class="btn ghost small" value="cancel">رجوع</button>
            <button class="btn primary small" value="save" id="csSave">حفظ</button>
          </div>
        </form>
      </dialog>
      <dialog id="rtpDialog" class="profile-dialog" aria-labelledby="rtpConfirmTitle">
        <form method="dialog">
          <h2 id="rtpConfirmTitle">تأكيد ربط الحساب</h2>
          <p class="hint">بعد التأكيد، التعديل على اسم المستخدم متاح للإدارة.</p>
          <bdi class="profile-rtp-name" id="rtpPending"></bdi>
          <div class="profile-actions">
            <button class="btn ghost" value="cancel" autofocus>رجوع</button>
            <button class="btn primary" value="confirm">تأكيد الربط</button>
          </div>
        </form>
      </dialog>
`;
    document.getElementById("dLink").onclick = linkDiscord;
    document.getElementById("dRe").onclick = recheck;
    const profileRef = db.ref("profiles/" + uid), verifiedRef = db.ref("verified/" + uid);
    const rtpRef = db.ref("rtpUsernames/" + uid);
    const unmountParticipation = App.mountParticipation(document.getElementById("myParticipation"), uid);
    const updateProfile = profileRef.on("value", (s) => {
      if (profileUid !== uid) return;
      prof = s.val() || {};
      paintStatus();
    });
    const updateVerification = verifiedRef.on("value", (s) => {
      if (profileUid !== uid) return;
      ver = s.val() || {};
      paintStatus();
    });
    const updateRtp = rtpRef.on("value", (s) => {
      if (profileUid !== uid) return;
      rtpUsername = s.val() || "";
      rtpReadError = false;
      paintRtp();
    }, () => {
      if (profileUid !== uid) return;
      rtpReadError = true;
      paintRtp();
    });
    stopProfile = () => {
      rtpRef.off("value", updateRtp);
      profileRef.off("value", updateProfile);
      verifiedRef.off("value", updateVerification);
      unmountParticipation();
    };
    recheck(true);
    paintLevel(uid);
    initCos(uid);
    initRtp(uid, rtpRef);
    db.ref("pts/" + uid + "/p").once("value").then((s) => {
      if (profileUid === uid) $("profilePoints").textContent = (Number(s.val()) || 0).toLocaleString("en");
    }).catch(() => {});
  }

  function paintRtp() {
    const status = $("rtpStatus"), note = $("rtpNote");
    $("rtpForm").hidden = rtpReadError || rtpUsername === undefined || !!rtpUsername || ver?.ok !== true;
    $("rtpLocked").hidden = !rtpUsername;
    $("rtpName").textContent = rtpUsername || "";
    status.classList.toggle("success", !!rtpUsername);
    let label = "جاري التحميل...", message = "";
    if (rtpUsername) label = "مربوط";
    else if (rtpReadError) {
      label = "غير متاح";
      message = "تعذّر تحميل حساب RTP.BET. جرّب تحديث الصفحة.";
    } else if (rtpUsername !== undefined && ver !== null) {
      label = ver?.ok === true ? "بانتظار الربط" : "يتطلب التوثيق";
      if (ver?.ok !== true) message = "وثّق حسابك عبر Discord لتفعيل ربط RTP.BET.";
    }
    status.textContent = label;
    note.textContent = message;
    note.hidden = !message;
    if (rtpUsername) $("rtpError").hidden = true;
  }

  function initRtp(uid, rtpRef) {
    const form = $("rtpForm"), input = $("rtpInput"), dialog = $("rtpDialog");
    const pending = $("rtpPending"), submit = $("rtpSubmit"), error = $("rtpError");
    const canLink = () => profileUid === uid && ver?.ok === true && rtpUsername === "" && !rtpReadError;
    input.oninput = () => input.setCustomValidity("");
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!canLink() || submit.disabled) return;
      const username = input.value.trim();
      if (!username) {
        input.setCustomValidity("أدخل اسم المستخدم.");
        input.reportValidity();
        return;
      }
      pending.textContent = username;
      dialog.returnValue = "cancel";
      dialog.showModal();
    };
    dialog.onclose = async () => {
      if (dialog.returnValue !== "confirm" || !canLink()) return;
      submit.disabled = true;
      error.hidden = true;
      try {
        await rtpRef.set(pending.textContent);
        if (profileUid === uid) App.toast("تم ربط حساب RTP.BET");
      } catch {
        if (profileUid === uid && !rtpUsername) {
          error.textContent = "تعذّر ربط الحساب. تأكّد من التوثيق وجرّب مرة ثانية.";
          error.hidden = false;
        }
      } finally {
        submit.disabled = false;
      }
    };
  }

  function initCos(uid) {
    const panel = $("csPanel"), banner = $("profileBanner"), bio = $("profileBio"), preview = $("csBn"), bioInput = $("csBio");
    const upload = $("csBnF"), remove = $("csRm"), save = $("csSave"), status = $("csStatus"), open = $("csOpen");
    const ref = db.ref("cosmetics/" + uid);
    let current = {}, draftBanner = "", imageRevision = 0, saving = false;
    const paintBanner = (element, value) => {
      element.style.backgroundImage = Cos.ok(value) ? `url("${value}")` : "";
    };
    const paint = () => {
      paintBanner(banner, current.banner);
      bio.textContent = typeof current.bio === "string" ? current.bio : "";
      bio.hidden = !bio.textContent;
    };
    const message = (text) => {
      status.textContent = text;
      status.hidden = !text;
    };

    open.disabled = true;
    ref.once("value").then((s) => {
      if (!panel.isConnected) return;
      current = s.val() || {};
      paint();
      open.disabled = false;
    }).catch(() => {
      if (!panel.isConnected) return;
      open.disabled = false;
      open.onclick = () => App.toast("تعذّر تحميل تخصيص البروفايل. حدّث الصفحة.");
    });

    open.onclick = () => {
      draftBanner = Cos.ok(current.banner) ? current.banner : "";
      bioInput.value = typeof current.bio === "string" ? current.bio : "";
      paintBanner(preview, draftBanner);
      message("");
      remove.disabled = !draftBanner;
      panel.showModal();
    };
    upload.onchange = async () => {
      const file = upload.files[0];
      upload.value = "";
      if (!file) return;
      const revision = ++imageRevision;
      save.disabled = true;
      message("جارٍ تجهيز الصورة...");
      try {
        const image = await Cos.toDataUrl(file, ...Cos.BN);
        if (revision !== imageRevision) return;
        draftBanner = image;
        paintBanner(preview, draftBanner);
        remove.disabled = false;
        message("");
      } catch (err) {
        if (revision === imageRevision) message(err.message === "size" ? "الصورة كبيرة، جرّب صورة ثانية" : "نوع الصورة غير مدعوم");
      } finally {
        if (revision === imageRevision) save.disabled = false;
      }
    };
    remove.onclick = () => {
      ++imageRevision;
      draftBanner = "";
      paintBanner(preview, "");
      message("");
      remove.disabled = true;
      save.disabled = false;
    };
    panel.oncancel = (event) => {
      if (saving) event.preventDefault();
    };
    panel.onclose = () => {
      ++imageRevision;
      save.disabled = false;
    };
    panel.querySelector("form").onsubmit = async (event) => {
      if (saving || event.submitter?.value === "save") event.preventDefault();
      if (saving || event.submitter?.value !== "save" || save.disabled) return;
      const value = bioInput.value.replace(/<[^>]*>/g, "").replace(/[<>"&]/g, "").trim().slice(0, Cos.BIO);
      const update = { bio: value, updatedAt: firebase.database.ServerValue.TIMESTAMP };
      if (draftBanner !== (current.banner || "")) update.banner = draftBanner || null;
      saving = upload.disabled = remove.disabled = save.disabled = true;
      try {
        await ref.update(update);
        current = { ...current, ...update };
        paint();
        panel.close();
        if (panel.isConnected) App.toast("تم الحفظ");
      } catch {
        message("تعذّر حفظ التخصيص. جرّب مرة ثانية.");
      } finally {
        saving = upload.disabled = save.disabled = false;
        remove.disabled = !draftBanner;
      }
    };
  }

  // اللفل والبادجات
  async function paintLevel(uid) {
    const box = document.getElementById("lvBox");
    try {
      const [lv, st, tops] = await Promise.all([Lv.loadLevel(uid), Lv.loadStats(uid).catch(() => ({})), Lv.top(200).catch(() => [])]);
      if (!box.isConnected) return;
      const xp = lv.xp || 0, pr = Lv.progress(xp), i = xp > 0 ? tops.findIndex((x) => x.uid === uid) : -1;
      $("profileKickBadges").innerHTML = Cos.kickBadges(lv.kb);
      $("profileLevel").textContent = $("profileLevelBadge").textContent = pr.level.toLocaleString("en");
      $("profileLevelBadge").hidden = false;
      $("profileXp").textContent = pr.level >= Lv.MAX ? `${xp.toLocaleString("en")} XP` :
        `${(xp - pr.from).toLocaleString("en")} / ${(pr.to - pr.from).toLocaleString("en")} XP`;
      $("profileXpProgress").value = pr.pct;
      $("profileProgress").hidden = false;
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
    const tx = $("vText");
    if (!tx) return;
    const discord = prof?.discord, ok = ver?.ok === true;
    const profileStatus = $("profileVerification"), discordStatus = $("profileDiscordStatus");
    const discordName = discord?.username || discord?.name || "";
    $("profileDiscordName").textContent = discordName;
    profileStatus.classList.toggle("success", ok);
    discordStatus.classList.toggle("success", ok);
    profileStatus.textContent = ok ? "✓ موثّق على PEAKZ" : ver ? "غير موثّق" : "جاري الفحص...";
    discordStatus.textContent = ok ? "موثّق" : discord ? "مربوط" : prof ? "غير مربوط" : "جاري الفحص...";
    $("dLink").hidden = !prof || !!discord;
    $("dRe").hidden = !discord;
    tx.textContent = ok ? "" : !prof ? "جاري الفحص..." : !discord ? "اربط حساب الديسكورد للتوثيق."
      : ver?.status === "banned" ? MSG.banned
      : ver?.status === "vpn" ? MSG.vpn
      : ver?.status === "alt" ? MSG.alt
      : ver?.status === "nomember" ? MSG.nomember
      : MSG.norole;
    tx.hidden = !tx.textContent;
    paintRtp();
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
