// عناوين الاستلام للأدمن. يوزر RTP.BET مستقل عن عناوين الدفع.
(function () {
  const { db, esc } = App, root = document.getElementById("root"), MAX = 4, SHOW = 80;
  App.shell("giveaways");
  const L = (ar, en) => (window.I18N && I18N.lang === "en" ? en : ar);
  const tabs = () => `<h1 class="plain">عناوين الاستلام</h1>${App.adminNav("admin-payouts.html")}`;
  const filters = {
    all: [(a, u) => true, "الكل", "All"],
    complete: [(a, u) => a && u, "مكتمل", "Complete"],
    noAddress: [(a, u) => !a, "ناقص عنوان", "Missing address"],
    noUsername: [(a, u) => !u, "ناقص يوزر", "Missing username"],
  };
  const norm = (s) => String(s || "").trim().toLowerCase();
  const rows = new Map();
  let users = {}, pay = {}, rtp = {}, addressOwners = new Map();
  let query = "", filter = "all", adminUid, stop, rtpReady = false, withoutDataLimit = SHOW;
  let usersLoaded = false, payoutsLoaded = false, usernamesLoaded = false, loadFailed = false;

  App.onUser((user) => {
    const uid = user?.admin ? user.uid : null;
    if (uid && uid === adminUid) return;
    stop?.();
    stop = null;
    adminUid = uid;
    users = {};
    pay = {};
    rtp = {};
    addressOwners.clear();
    rows.clear();
    rtpReady = usersLoaded = payoutsLoaded = usernamesLoaded = loadFailed = false;
    withoutDataLimit = SHOW;
    query = "";
    filter = "all";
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
  window.addEventListener("langchange", () => { if (adminUid) build(); });

  const addrs = (uid) => Object.values(pay[uid]?.addrs || {})
    .filter((value) => typeof value === "string" && value.trim());
  const username = (uid) => String(rtp[uid] || "").trim() || String(pay[uid]?.site || "").trim();
  const nm = (uid) => users[uid]?.name || uid;
  const who = (uid) => `<b>${esc(nm(uid))}</b>${username(uid) ? ` <small dir="ltr">(${esc(username(uid))})</small>` : ""}`;
  function indexAddresses() {
    addressOwners = new Map();
    for (const uid of Object.keys(pay)) {
      for (const address of addrs(uid)) {
        const key = norm(address);
        if (!addressOwners.has(key)) addressOwners.set(key, new Set());
        addressOwners.get(key).add(uid);
      }
    }
  }

  function owners(address, exceptUid) {
    return Array.from(addressOwners.get(norm(address)) || []).filter((uid) => uid !== exceptUid);
  }

  function build() {
    rows.clear();
    root.innerHTML = tabs() + `
      <section class="panel" aria-labelledby="matchTitle"><h2 id="matchTitle">${L("تحقق من المطابقة", "Match check")}</h2>
        <div class="payout-toolbar"><div class="field"><input id="chk" dir="ltr" autocomplete="off" spellcheck="false" placeholder="${L("العنوان", "Address")}" aria-label="${L("عنوان للمطابقة", "Address to match")}"></div>
        <button class="btn primary" id="chkBtn">${L("تحقق من المطابقة", "Check match")}</button></div>
        <div class="msg" id="chkRes" role="status" hidden></div></section>
      <section class="panel" aria-labelledby="payoutUsers"><div class="payout-toolbar"><h2 id="payoutUsers">${L("المستخدمين", "Users")}</h2>
        <div class="field"><input id="srch" autocomplete="off" placeholder="${L("ابحث بالاسم أو اليوزر أو العنوان", "Search by name, username or address")}" aria-label="${L("بحث", "Search")}" value="${esc(query)}"></div></div>
        <div class="payout-filters" id="payoutFilters" role="group" aria-label="${L("تصفية بيانات الاستلام", "Filter payout details")}">
          ${Object.entries(filters).map(([key, [, ar, en]]) => `<button type="button" class="btn ghost small" data-payout-filter="${key}" aria-pressed="${key === filter}" disabled>${L(ar, en)} <span class="payout-filter-count" hidden></span></button>`).join("")}
        </div>
        <p class="hint" id="rtpRulesStatus" role="status" hidden></p>
        <p class="hint" id="cnt" role="status"></p>
        <div class="payout-list" id="body">
          <section aria-labelledby="withAddressLabel" hidden>
            <h3 class="payout-label" id="withAddressLabel"></h3><div class="payout-list" id="withAddress"></div>
          </section>
          <section aria-labelledby="withUsernameLabel" hidden>
            <h3 class="payout-label" id="withUsernameLabel"></h3><div class="payout-list" id="withUsername"></div>
          </section>
          <section aria-labelledby="withoutDataLabel" hidden>
            <h3 class="payout-label" id="withoutDataLabel"></h3><div class="payout-list" id="withoutData"></div>
          </section>
          <div class="empty" id="noPayoutResults" hidden>${L("ما في نتائج", "No results")}</div>
        </div>
        <div id="payoutMoreArea" hidden><div class="payout-actions"><button type="button" class="btn ghost small" id="payoutMore">${L("عرض المزيد", "Show more")}</button></div></div>
      </section>`;
    document.getElementById("chkBtn").onclick = check;
    document.getElementById("chk").onkeydown = (event) => { if (event.key === "Enter") check(); };
    document.getElementById("srch").oninput = (event) => {
      query = event.target.value;
      withoutDataLimit = SHOW;
      paint();
    };
    document.getElementById("payoutFilters").onclick = (event) => {
      const button = event.target.closest("[data-payout-filter]");
      if (!button) return;
      filter = button.dataset.payoutFilter;
      withoutDataLimit = SHOW;
      paint();
    };
    document.getElementById("payoutMore").onclick = () => {
      withoutDataLimit += SHOW;
      paint();
    };
    paint();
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

  function paint() {
    const body = document.getElementById("body");
    if (!body || !adminUid) return;
    const count = document.getElementById("cnt");
    if (!usersLoaded || !payoutsLoaded || !usernamesLoaded) {
      count.textContent = loadFailed
        ? L("تعذّر تحميل بيانات الاستلام.", "Could not load payout details.")
        : L("جاري تحميل المستخدمين…", "Loading users…");
      return;
    }

    const key = norm(query), withAddress = [], withUsername = [], withoutData = [];
    const totals = Object.fromEntries(Object.keys(filters).map((key) => [key, 0]));
    for (const uid of Object.keys(users)) {
      const addresses = addrs(uid), name = nm(uid), rtpName = username(uid);
      if (key && ![name, uid, rtpName, ...addresses].some((value) => norm(value).includes(key))) continue;
      const hasAddress = addresses.length > 0, hasUsername = Boolean(rtpName);
      for (const [name, [matches]] of Object.entries(filters)) {
        if (matches(hasAddress, hasUsername)) totals[name]++;
      }
      if (!filters[filter][0](hasAddress, hasUsername)) continue;
      const group = hasAddress ? withAddress : hasUsername ? withUsername : withoutData;
      group.push({ uid, name, hasUsername: Boolean(rtpName) });
    }
    for (const button of document.querySelectorAll("#payoutFilters [data-payout-filter]")) {
      button.disabled = false;
      button.setAttribute("aria-pressed", String(button.dataset.payoutFilter === filter));
      const badge = button.querySelector(".payout-filter-count");
      badge.textContent = totals[button.dataset.payoutFilter];
      badge.hidden = false;
    }
    const alphabetical = (a, b) => a.name.localeCompare(b.name) || a.uid.localeCompare(b.uid);
    withAddress.sort((a, b) => Number(b.hasUsername) - Number(a.hasUsername) || alphabetical(a, b));
    withUsername.sort(alphabetical);
    withoutData.sort(alphabetical);

    const groups = [
      ["withAddress", L("عندهم عنوان استلام", "With a payout address"), withAddress, withAddress.length],
      ["withUsername", L("عندهم يوزر RTP.BET فقط", "With an RTP.BET username only"), withUsername, withUsername.length],
      ["withoutData", L("بدون بيانات استلام", "Without payout details"), withoutData.slice(0, withoutDataLimit), withoutData.length],
    ];
    const total = withAddress.length + withUsername.length + withoutData.length;
    count.textContent = L(`${total} مستخدم`, `${total} users`);
    document.getElementById("noPayoutResults").hidden = total !== 0;
    document.getElementById("payoutMoreArea").hidden = withoutData.length <= withoutDataLimit;

    // إعادة ترتيب العناصر الموجودة تحافظ على الحقول التي بدأ الأدمن بتعديلها.
    const active = document.activeElement;
    const visible = new Set(groups.flatMap(([, , list]) => list.map(({ uid }) => uid)));
    for (const [uid, entry] of rows) {
      if (visible.has(uid)) continue;
      entry.row.remove();
      if (!users[uid] || !entry.row.querySelector('[data-dirty="true"], [data-saving="true"]')) rows.delete(uid);
    }
    for (const [id, label, list, size] of groups) {
      const group = document.getElementById(id);
      group.parentElement.hidden = size === 0;
      document.getElementById(id + "Label").textContent = `${label} (${size})`;
      let cursor = group.firstElementChild;
      for (const { uid } of list) {
        const entry = rows.get(uid) || createRow(uid);
        if (entry.row === cursor) cursor = cursor.nextElementSibling;
        else group.insertBefore(entry.row, cursor);
        entry.sync();
      }
    }
    if (body.contains(active) && active !== document.activeElement) active.focus({ preventScroll: true });
  }

  function createRow(uid) {
    const row = document.createElement("details");
    const fieldId = encodeURIComponent(uid);
    row.className = "payout-row";
    row.dataset.uid = uid;
    row.innerHTML = `
      <summary class="payout-summary">
        <span class="payout-name"><small dir="ltr">Kick</small><strong><bdi class="p-kick-name"></bdi></strong></span>
        <span class="payout-name"><small dir="ltr">RTP.BET</small><bdi class="p-summary-user"></bdi></span>
        <span class="p-summary-count"></span>
        <span class="payout-chevron" aria-hidden="true"></span>
      </summary>
      <div class="payout-editor">
        <div><form class="p-user-form">
          <label class="payout-label" for="rtp-${fieldId}">${L("يوزر", "Username")} <bdi>RTP.BET</bdi></label>
          <input class="ps" id="rtp-${fieldId}" dir="ltr" maxlength="60" placeholder="${L("اسم المستخدم", "Username")}" autocomplete="off" spellcheck="false" required>
          <div class="payout-actions"><button class="btn primary small p-save-user">${L("حفظ اليوزر", "Save username")}</button></div>
        </form></div>
        <div><form class="p-address-form" aria-labelledby="p-address-${fieldId}">
          <span class="payout-label" id="p-address-${fieldId}">${L("عناوين الاستلام (حد أقصى 4)", "Payout addresses (max 4)")}</span>
          <div class="payout-fields"></div>
          <p class="payout-warning" role="status" hidden></p>
          <div class="payout-actions"><button class="btn ghost small p-add" type="button">${L("إضافة عنوان", "Add address")}</button>
            <button class="btn primary small p-save-address">${L("حفظ العناوين", "Save addresses")}</button></div>
        </form></div>
      </div>
    `;
    const entry = { row, sync: bindRow(row) };
    rows.set(uid, entry);
    return entry;
  }

  function bindRow(row) {
    const uid = row.dataset.uid, field = row.querySelector(".ps"), fields = row.querySelector(".payout-fields");
    const warning = row.querySelector(".payout-warning"), add = row.querySelector(".p-add");
    const saveUsername = row.querySelector(".p-save-user"), saveAddresses = row.querySelector(".p-save-address");
    const kickName = row.querySelector(".p-kick-name");
    const summaryUser = row.querySelector(".p-summary-user"), summaryCount = row.querySelector(".p-summary-count");
    let displayedAddresses;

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

    function showAddresses(addresses) {
      displayedAddresses = addresses;
      fields.replaceChildren();
      for (const value of addresses.length ? addresses : [""]) addField(value);
    }

    add.onclick = () => {
      if (fields.childElementCount >= MAX) return;
      fields.dataset.dirty = "true";
      addField().focus();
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
        field.value = value;
        delete field.dataset.dirty;
        if (row.isConnected) App.toast(L("تم حفظ اليوزر", "Username saved"));
      } catch {
        if (row.isConnected) App.toast(L("تعذّر حفظ اليوزر", "Could not save username"));
      } finally {
        delete field.dataset.saving;
        field.disabled = saveUsername.disabled = !rtpReady;
        if (rows.get(uid)?.row === row) paint();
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
      fields.dataset.saving = "true";
      saveAddresses.disabled = add.disabled = true;
      fields.querySelectorAll("input").forEach((input) => { input.disabled = true; });
      try {
        // تحديث العناوين وحدها يحافظ على اليوزر القديم وأي حقول إدارية أخرى.
        await db.ref("payouts/" + uid).update({ addrs: clean.length ? clean : null, updatedAt: firebase.database.ServerValue.TIMESTAMP });
        showAddresses(clean);
        delete fields.dataset.dirty;
        if (row.isConnected) App.toast(L("تم حفظ العناوين", "Addresses saved"));
      } catch {
        if (row.isConnected) App.toast(L("تعذّر حفظ العناوين", "Could not save addresses"));
      } finally {
        delete fields.dataset.saving;
        saveAddresses.disabled = false;
        add.disabled = fields.childElementCount >= MAX;
        fields.querySelectorAll("input").forEach((input) => { input.disabled = false; });
        if (rows.get(uid)?.row === row) paint();
      }
    };

    return () => {
      const currentUsername = username(uid), addressCount = addrs(uid).length;
      kickName.textContent = nm(uid);
      summaryUser.textContent = currentUsername || "—";
      summaryCount.dataset.saved = String(addressCount > 0);
      summaryCount.textContent = L(
        ["بدون عنوان", "عنوان واحد", "عنوانان"][addressCount] || addressCount + " عناوين",
        addressCount ? addressCount + (addressCount === 1 ? " address" : " addresses") : "No address"
      );
      if (!field.dataset.dirty && !field.dataset.saving && field.value !== currentUsername) field.value = currentUsername;
      field.disabled = saveUsername.disabled = !rtpReady || field.dataset.saving === "true";
      const saved = addrs(uid).slice(0, MAX);
      if (!fields.dataset.dirty && !fields.dataset.saving && JSON.stringify(saved) !== JSON.stringify(displayedAddresses)) {
        showAddresses(saved);
      }
      warn();
    };
  }

  function start(uid) {
    const userRef = db.ref("users"), payRef = db.ref("payouts"), rtpRef = db.ref("rtpUsernames");
    const failed = () => {
      if (adminUid !== uid) return;
      loadFailed = true;
      paint();
    };
    const readUsers = userRef.on("value", (s) => {
      if (adminUid !== uid) return;
      users = s.val() || {};
      usersLoaded = true;
      paint();
    }, failed);
    const readPay = payRef.on("value", (s) => {
      if (adminUid !== uid) return;
      pay = s.val() || {};
      payoutsLoaded = true;
      indexAddresses();
      paint();
    }, failed);
    const readRtp = rtpRef.on("value", (s) => {
      if (adminUid !== uid) return;
      rtp = s.val() || {};
      rtpReady = usernamesLoaded = true;
      document.getElementById("rtpRulesStatus").hidden = true;
      paint();
    }, () => {
      if (adminUid !== uid) return;
      rtpReady = false;
      usernamesLoaded = true;
      const status = document.getElementById("rtpRulesStatus");
      status.textContent = L("ربط RTP.BET بحاجة لقواعد Firebase المحدّثة.", "RTP.BET linking requires the updated Firebase rules.");
      status.hidden = false;
      paint();
    });
    return () => {
      userRef.off("value", readUsers);
      payRef.off("value", readPay);
      rtpRef.off("value", readRtp);
    };
  }
})();
