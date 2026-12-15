// عناوين الاستلام للأدمن. يوزر RTP.BET مستقل عن عناوين الدفع.
(function () {
  const { db, esc } = App, root = document.getElementById("root"), MAX = 4, SHOW = 80;
  App.shell("giveaways");
  const L = (ar, en) => (window.I18N && I18N.lang === "en" ? en : ar);
  const tabs = () => `<h1 class="plain">لوحة التحكم</h1>${App.adminNav("admin-payouts.html")}`;
  const norm = (s) => String(s || "").trim().toLowerCase();
  let users = {}, pay = {}, rtp = {}, query = "", adminUid, stop, rtpReady = false;

  App.onUser((user) => {
    const uid = user?.admin ? user.uid : null;
    if (uid && uid === adminUid) return;
    stop?.();
    stop = null;
    adminUid = uid;
    users = {};
    pay = {};
    rtp = {};
    rtpReady = false;
    query = "";
    if (!user) {
      root.innerHTML = tabs() + `<div class="empty"><div>${L("سجّل دخولك بحساب الأدمن على كيك", "Sign in with the admin Kick account")}</div><div class="center"><button class="btn primary" id="lg">${L("تسجيل الدخول", "Sign in")}</button></div></div>`;
      document.getElementById("lg").onclick = () => App.login();
    } else if (!uid) {
      root.innerHTML = `<div class="empty">${L("حسابك مو أدمن: ", "Not an admin account: ")}${esc(user.name)}</div>`;
    } else {
      build();
      stop = start(uid);
    }
  });
  window.addEventListener("langchange", () => { if (adminUid) { build(); paint(); } });

  const addrs = (uid) => Object.values(pay[uid]?.addrs || {}).filter(Boolean);
  const username = (uid) => rtp[uid] || pay[uid]?.site || "";
  const nm = (uid) => users[uid]?.name || uid;
  const who = (uid) => `<b>${esc(nm(uid))}</b>${username(uid) ? ` <small dir="ltr">(${esc(username(uid))})</small>` : ""}`;
  function owners(address, exceptUid) {
    const key = norm(address);
    return key ? Object.keys(pay).filter((uid) => uid !== exceptUid && addrs(uid).some((a) => norm(a) === key)) : [];
  }

  function build() {
    root.innerHTML = tabs() + `
      <section class="panel" aria-labelledby="matchTitle"><h2 id="matchTitle">${L("تحقق من المطابقة", "Match check")}</h2>
        <div class="payout-toolbar"><div class="field"><input id="chk" dir="ltr" autocomplete="off" spellcheck="false" placeholder="${L("العنوان", "Address")}" aria-label="${L("عنوان للمطابقة", "Address to match")}"></div>
        <button class="btn primary" id="chkBtn">${L("تحقق من المطابقة", "Check match")}</button></div>
        <div class="msg" id="chkRes" role="status" hidden></div></section>
      <section class="panel" aria-labelledby="payoutUsers"><div class="payout-toolbar"><h2 id="payoutUsers">${L("المستخدمين", "Users")}</h2>
        <div class="field"><input id="srch" autocomplete="off" placeholder="${L("ابحث بالاسم أو اليوزر أو العنوان", "Search by name, username or address")}" aria-label="${L("بحث", "Search")}" value="${esc(query)}"></div></div>
        <p class="hint" id="rtpRulesStatus" role="status" hidden></p>
        <p class="hint" id="cnt"></p><div class="payout-list" id="body"></div></section>`;
    document.getElementById("chkBtn").onclick = check;
    document.getElementById("chk").onkeydown = (event) => { if (event.key === "Enter") check(); };
    document.getElementById("srch").oninput = (event) => { query = event.target.value; paint(); };
  }

  function check() {
    const value = document.getElementById("chk").value.trim(), out = document.getElementById("chkRes");
    out.hidden = false;
    if (!value) { out.textContent = L("اكتب عنوان أولاً", "Enter an address first"); return; }
    const found = owners(value);
    out.innerHTML = found.length
      ? `<b>${L("مطابق: العنوان موجود مسبقاً عند", "Match: this address is already saved for")}</b> ${found.map(who).join("، ")}`
      : L("ما في تطابق: العنوان جديد", "No match: new address");
  }

  function updateUsernameFields() {
    document.querySelectorAll("#body [data-uid]").forEach((row) => {
      const field = row.querySelector(".ps"), button = row.querySelector(".p-save-user");
      if (field.dataset.dirty !== "true") field.value = username(row.dataset.uid);
      field.disabled = button.disabled = !rtpReady || field.dataset.saving === "true";
    });
  }

  function updateRows() {
    const body = document.getElementById("body");
    if (body?.contains(document.activeElement) || body?.querySelector('[data-dirty="true"]')) updateUsernameFields();
    else paint();
  }

  function paint() {
    const body = document.getElementById("body");
    if (!body || !adminUid) return;
    const key = norm(query);
    const ids = Object.keys(users).filter((uid) =>
      !key || [nm(uid), uid, username(uid), ...addrs(uid)].some((value) => norm(value).includes(key))
    ).sort((a, b) => Number(addrs(b).length > 0) - Number(addrs(a).length > 0) || nm(a).localeCompare(nm(b)));
    document.getElementById("cnt").textContent = L(
      `${ids.length} مستخدم` + (ids.length > SHOW ? ` (بعرض أول ${SHOW}، استعمل البحث)` : ""),
      `${ids.length} users` + (ids.length > SHOW ? ` (showing first ${SHOW}, use search)` : "")
    );
    body.innerHTML = ids.slice(0, SHOW).map((uid, index) => `
      <article class="payout-row" data-uid="${esc(uid)}">
        <div><span class="payout-label" dir="ltr">Kick</span><strong><bdi>${esc(nm(uid))}</bdi></strong></div>
        <div><form class="p-user-form">
          <label class="payout-label" for="rtp-${index}">${L("يوزر", "Username")} <bdi>RTP.BET</bdi></label>
          <input class="ps" id="rtp-${index}" dir="ltr" maxlength="60" value="${esc(username(uid))}" placeholder="${L("اسم المستخدم", "Username")}" autocomplete="off" spellcheck="false" required>
          <div class="payout-actions"><button class="btn primary small p-save-user">${L("حفظ اليوزر", "Save username")}</button></div>
        </form></div>
        <div><form class="p-address-form" aria-labelledby="p-address-${index}">
          <span class="payout-label" id="p-address-${index}">${L("عناوين الاستلام (حد أقصى 4)", "Payout addresses (max 4)")}</span>
          <div class="payout-fields"></div>
          <p class="payout-warning" role="status" hidden></p>
          <div class="payout-actions"><button class="btn ghost small p-add" type="button">${L("إضافة عنوان", "Add address")}</button>
            <button class="btn primary small p-save-address">${L("حفظ العناوين", "Save addresses")}</button></div>
        </form></div>
      </article>`).join("") || `<div class="empty">${L("ما في نتائج", "No results")}</div>`;
    body.querySelectorAll("[data-uid]").forEach(bindRow);
    updateUsernameFields();
  }

  function bindRow(row) {
    const uid = row.dataset.uid, field = row.querySelector(".ps"), fields = row.querySelector(".payout-fields");
    const warning = row.querySelector(".payout-warning"), add = row.querySelector(".p-add");
    const saveUsername = row.querySelector(".p-save-user"), saveAddresses = row.querySelector(".p-save-address");
    const saved = addrs(uid).slice(0, MAX);

    function addField(value = "") {
      const input = document.createElement("input");
      input.dir = "ltr";
      input.spellcheck = false;
      input.autocomplete = "off";
      input.maxLength = 120;
      input.placeholder = L("عنوان", "Address") + " " + (fields.childElementCount + 1);
      input.setAttribute("aria-label", input.placeholder);
      input.value = value;
      fields.append(input);
      add.disabled = fields.childElementCount >= MAX || saveAddresses.disabled;
      return input;
    }

    const values = () => Array.from(fields.querySelectorAll("input"), (input) => input.value.trim()).filter(Boolean);
    function warn() {
      const duplicates = [...new Set(values().flatMap((value) => owners(value, uid)))];
      warning.hidden = !duplicates.length;
      warning.textContent = duplicates.length ? L("مكرر عند: ", "Duplicate with: ") + duplicates.map(nm).join("، ") : "";
    }

    for (const value of saved.length ? saved : [""]) addField(value);
    warn();
    add.onclick = () => {
      if (fields.childElementCount < MAX) addField().focus();
    };
    fields.oninput = () => { fields.dataset.dirty = "true"; warn(); };
    field.oninput = () => { field.dataset.dirty = "true"; field.setCustomValidity(""); };

    row.querySelector(".p-user-form").onsubmit = async (event) => {
      event.preventDefault();
      const value = field.value.trim();
      if (!adminUid || !rtpReady || saveUsername.disabled) return;
      if (!value) {
        field.setCustomValidity(L("أدخل اسم المستخدم.", "Enter a username."));
        field.reportValidity();
        return;
      }
      field.dataset.saving = "true";
      field.disabled = saveUsername.disabled = true;
      try {
        await db.ref("rtpUsernames/" + uid).set(value);
        if (!row.isConnected) return;
        field.value = value;
        field.dataset.dirty = "false";
        App.toast(L("تم حفظ اليوزر", "Username saved"));
      } catch {
        if (row.isConnected) App.toast(L("تعذّر حفظ اليوزر", "Could not save username"));
      } finally {
        delete field.dataset.saving;
        field.disabled = saveUsername.disabled = !rtpReady;
      }
    };

    row.querySelector(".p-address-form").onsubmit = async (event) => {
      event.preventDefault();
      if (!adminUid || saveAddresses.disabled) return;
      const clean = [], seen = new Set();
      for (const value of values()) {
        const key = norm(value);
        if (!seen.has(key)) { seen.add(key); clean.push(value); }
      }
      saveAddresses.disabled = add.disabled = true;
      fields.querySelectorAll("input").forEach((input) => { input.disabled = true; });
      try {
        // تحديث العناوين وحدها يحافظ على اليوزر القديم وأي حقول إدارية أخرى.
        await db.ref("payouts/" + uid).update({ addrs: clean.length ? clean : null, updatedAt: firebase.database.ServerValue.TIMESTAMP });
        if (!row.isConnected) return;
        fields.replaceChildren();
        for (const value of clean.length ? clean : [""]) addField(value);
        fields.dataset.dirty = "false";
        warn();
        App.toast(L("تم حفظ العناوين", "Addresses saved"));
      } catch {
        if (row.isConnected) App.toast(L("تعذّر حفظ العناوين", "Could not save addresses"));
      } finally {
        saveAddresses.disabled = false;
        add.disabled = fields.childElementCount >= MAX;
        fields.querySelectorAll("input").forEach((input) => { input.disabled = false; });
      }
    };
  }

  function start(uid) {
    const userRef = db.ref("users"), payRef = db.ref("payouts"), rtpRef = db.ref("rtpUsernames");
    const readUsers = userRef.on("value", (s) => { if (adminUid === uid) { users = s.val() || {}; updateRows(); } });
    const readPay = payRef.on("value", (s) => { if (adminUid === uid) { pay = s.val() || {}; updateRows(); } });
    const readRtp = rtpRef.on("value", (s) => {
      if (adminUid !== uid) return;
      rtp = s.val() || {};
      rtpReady = true;
      document.getElementById("rtpRulesStatus").hidden = true;
      updateRows();
    }, () => {
      if (adminUid !== uid) return;
      rtpReady = false;
      const status = document.getElementById("rtpRulesStatus");
      status.textContent = L("ربط RTP.BET بحاجة لقواعد Firebase المحدّثة.", "RTP.BET linking requires the updated Firebase rules.");
      status.hidden = false;
      updateUsernameFields();
    });
    return () => {
      userRef.off("value", readUsers);
      payRef.off("value", readPay);
      rtpRef.off("value", readRtp);
    };
  }
})();
