// لوحة تحكم المسابقات: إنشاء، متابعة، سحب
(function () {
  const { db, esc, C } = App;
  App.shell("giveaways");
  const SV = firebase.database.ServerValue;
  const root = document.getElementById("root");

  let all = {};
  const entries = {};      // gid -> {uid: entry}
  const entryRefs = {};

  const isOpen = (g) => g.status === "open" && g.endsAt > App.now();
  const canExtend = (g) => g && !g.tournament && (g.status === "open" || g.status === "closed") && !g.drawnAt && !Object.keys(g.winners || {}).length;
  const countdown = (ms) => {
    const left = Math.max(0, Math.floor(ms / 1000));
    return `⏱ ${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  };

  App.onUser((u) => {
    if (!u) {
      root.innerHTML = `<div class="empty"><div>سجّل دخولك بحساب الأدمن على كيك للوصول للوحة التحكم</div><div class="center"><button class="btn primary" id="l">تسجيل الدخول بكيك</button></div></div>`;
      document.getElementById("l").onclick = () => App.login("admin.html");
    } else if (!u.admin) {
      root.innerHTML = `<div class="empty"><div>حسابك (${esc(u.name)}) مو أدمن</div></div>`;
    } else start();
  });


  let started = false;
  function start() {
    if (started) return;
    started = true;
    root.innerHTML = `
      <h1 class="plain">لوحة التحكم</h1><div class="atabs"><a href="admin.html" class="on">🎟️ المسابقات</a><a href="admin-bonus.html">🎯 البونص هانت</a><a href="admin-tournaments.html">⚔️ البطولات</a><a href="admin-slots.html">🎰 السلوت كول</a><a href="admin-profiles.html">👤 البروفايلات</a><a href="admin-stats.html">📊 الإحصائيات</a><a href="admin-payouts.html">💳 عناوين الاستلام</a><a href="admin-points.html">🏆 النقاط</a><a href="admin-support.html">💬 الدعم</a><a href="admin-database.html">🗄️ قاعدة البيانات</a><a href="admin-pages.html">إدارة الصفحات</a></div>

      ${App.overlayPanel("overlay.html", "المسابقات", "بـ OBS: Sources ← Browser ← الصق الرابط. الحجم 440×320 (أو أي حجم بنفس النسبة، بيتكيّف تلقائياً). بيعرض المسابقة الجارية (الاسم، الجائزة، الفائزين، الوقت، المشاركين) أو \"لا يوجد مسابقات نشطة\".")}
      <div class="panel"><h2>🎁 مسابقة جديدة</h2>
        <div class="form">
          <div class="field"><label>العنوان</label><input id="fTitle" placeholder="سحب البث"></div>
          <div class="field"><label>الجائزة</label><input id="fPrize" placeholder="$50"></div>
          <div class="field"><label>الكلمة بالشات</label><input id="fKey" value="${esc(C.defaultKeyword)}"></div>
          <div class="field"><label>مدة الدخول (دقائق)</label><input id="fMin" type="number" min="1" value="10"></div>
          <div class="field"><label>عدد الفائزين</label><input id="fWin" type="number" min="1" value="1"></div>
          <div class="field"><label>&nbsp;</label><button class="btn primary" id="fCreate" style="width:100%">ابدأ المسابقة</button></div>
        </div>
      </div>

      <div class="panel"><h2>🟢 المسابقات الجارية / بانتظار السحب</h2><div class="alist" id="active"></div></div>
      <div class="panel"><h2>📜 المنتهية</h2><div class="alist" id="done"></div></div>
      <dialog class="extend-dialog" id="extendDraw" aria-labelledby="extendTitle" aria-describedby="extendHint">
        <form id="extendForm">
          <h2 id="extendTitle">تمديد وقت المسابقة</h2>
          <p id="extendName" dir="auto" translate="no"></p>
          <p id="extendHint" class="hint">تُضاف الدقائق للوقت المتبقي. إذا انتهى الوقت، يبدأ العد من الآن.</p>
          <div class="field"><label for="extendMinutes">الدقائق الإضافية</label><input id="extendMinutes" type="number" inputmode="numeric" min="1" step="1" required autofocus></div>
          <p id="extendStatus" class="hint" role="status"></p>
          <div class="row"><button class="btn primary small" id="extendSave" type="submit">إضافة الوقت</button><button class="btn ghost small" id="extendCancel" type="button">إلغاء</button></div>
        </form>
      </dialog>`;

    document.getElementById("fCreate").onclick = create;
    $("extendForm").onsubmit = extendTime;
    $("extendCancel").onclick = () => $("extendDraw").close();
    $("extendDraw").oncancel = (e) => { if ($("extendSave").disabled) e.preventDefault(); };

    db.ref("giveaways").orderByChild("createdAt").limitToLast(60).on("value", (s) => {
      all = s.val() || {};
      Object.keys(all).forEach((gid) => {
        if (entryRefs[gid]) return;
        entryRefs[gid] = db.ref("entries/" + gid);
        entryRefs[gid].on("value", (es) => { entries[gid] = es.val() || {}; renderLists(); });
      });
      renderLists();
    });
    setInterval(() => {
      const now = App.now();
      for (const timer of root.querySelectorAll("[data-giveaway-end]")) {
        const left = Number(timer.dataset.giveawayEnd) - now;
        if (left <= 0) { renderLists(); return; }
        timer.textContent = countdown(left);
      }
    }, 1000);
  }

  async function create() {
    const title = val("fTitle").trim() || "سحب البث";
    const min = Math.max(1, Number(val("fMin")) || 10);
    const g = {
      title, prize: val("fPrize").trim(),
      keyword: (val("fKey").trim() || C.defaultKeyword).toLowerCase(),
      winnersCount: Math.max(1, Number(val("fWin")) || 1),
      status: "open", createdAt: SV.TIMESTAMP,
      endsAt: App.now() + min * 60000,
    };
    try { const nr = await db.ref("giveaways").push(g); App.toast("انطلقت المسابقة 🎉"); App.notify("giveaway", nr.key); }
    catch (e) { console.error(e); App.toast("فشل الإنشاء — تأكد من قواعد Firebase وصلاحية الأدمن"); }
  }
  const val = (id) => document.getElementById(id).value;

  function showExtension(id) {
    const g = all[id], dialog = $("extendDraw");
    if (!canExtend(g) || dialog.open) return;
    dialog.dataset.gid = id;
    $("extendName").textContent = g.title;
    $("extendMinutes").value = "";
    $("extendStatus").textContent = "";
    dialog.showModal();
  }

  async function extendTime(e) {
    e.preventDefault();
    const dialog = $("extendDraw"), save = $("extendSave"), cancel = $("extendCancel"), status = $("extendStatus");
    if (save.disabled) return;
    const minutes = Number(val("extendMinutes")), duration = minutes * 60000;
    if (!Number.isSafeInteger(minutes) || minutes < 1 || !Number.isSafeInteger(App.now() + duration)) {
      status.textContent = "أدخل عدد دقائق صحيحًا وموجبًا.";
      return;
    }

    save.disabled = cancel.disabled = true;
    status.textContent = "جاري حفظ التمديد…";
    try {
      const ref = db.ref("giveaways/" + dialog.dataset.gid);
      await ref.once("value");
      const result = await ref.transaction((current) => {
        if (!canExtend(current)) return;
        const endsAt = Math.max(App.now(), Number(current.endsAt) || 0) + duration;
        if (!Number.isSafeInteger(endsAt)) return;
        return { ...current, status: "open", endsAt };
      }, undefined, false);
      if (!result.committed) {
        status.textContent = "تعذّر تمديد المسابقة. تحقّق من حالتها والمدة.";
        return;
      }
      dialog.close();
      App.toast("تم تمديد وقت المسابقة");
    } catch (error) {
      status.textContent = "تعذّر حفظ التمديد. حاول مرة أخرى.";
    } finally {
      save.disabled = cancel.disabled = false;
    }
  }

  const extensionButton = (id, g) => canExtend(g)
    ? `<button class="btn ghost small" type="button" data-extend="${esc(id)}">تمديد الوقت</button>` : "";

  function renderLists() {
    const a = document.getElementById("active"), d = document.getElementById("done");
    if (!a) return;
    const ids = Object.keys(all).sort((x, y) => all[y].createdAt - all[x].createdAt);
    const act = ids.filter((id) => all[id].status === "open");
    const fin = ids.filter((id) => all[id].status !== "open");
    a.innerHTML = act.length ? act.map((id) => {
      const g = all[id], n = Object.keys(entries[id] || {}).length, open = isOpen(g);
      const t = open ? `<bdi data-giveaway-end="${esc(g.endsAt)}">${countdown(g.endsAt - App.now())}</bdi>` : "انتهى الوقت";
      return `<div class="aitem"><div class="info"><b>${esc(g.title)}</b><small>${esc(g.prize || "")} · كلمة: ${esc(g.keyword)} · ${t} · ${n} مشارك · ${g.winnersCount} فائز</small></div>
        ${extensionButton(id, g)}
        ${open && g.tournament ? `<button class="btn ghost small" data-add="${id}">+5 دقائق</button>` : ""}
        ${open ? `<button class="btn ghost small" data-end="${id}">إنهاء الدخول الآن</button>` : ""}
        <button class="btn ghost small" data-ppl="${id}">👥 المشاركين (${n})</button>
        <button class="btn ghost small" data-man="${id}">➕ مشارك</button>
        <button class="btn primary small" data-draw="${id}" ${open ? "disabled title='أنهِ الدخول أولاً'" : ""}>🎲 سحب</button>
        <button class="btn danger small" data-del="${id}">حذف</button></div>`;
    }).join("") : `<div class="msg">ما في مسابقات جارية.</div>`;
    d.innerHTML = fin.length ? fin.map((id) => {
      const g = all[id], w = g.winners ? Object.values(g.winners).map((x) => x.name).join("، ") : "—";
      return `<div class="aitem"><div class="info"><b>${esc(g.title)}</b><small>${esc(g.prize || "")} · ${g.entriesCount ?? 0} مشارك · الفائزون: ${esc(w)}</small></div>
        ${extensionButton(id, g)}
        <button class="btn danger small" data-del="${id}">حذف</button></div>`;
    }).join("") : `<div class="msg">لسا ما في مسابقات منتهية.</div>`;

    root.querySelectorAll("[data-add]").forEach((b) => (b.onclick = () => db.ref("giveaways/" + b.dataset.add + "/endsAt").set(all[b.dataset.add].endsAt + 300000)));
    root.querySelectorAll("[data-extend]").forEach((b) => (b.onclick = () => showExtension(b.dataset.extend)));
    root.querySelectorAll("[data-end]").forEach((b) => (b.onclick = () => db.ref("giveaways/" + b.dataset.end + "/endsAt").set(App.now())));
    root.querySelectorAll("[data-ppl]").forEach((b) => (b.onclick = () => openPeople(b.dataset.ppl)));
    root.querySelectorAll("[data-man]").forEach((b) => (b.onclick = () => App.addManualEntry(b.dataset.man).catch(() => App.toast("فشل — تأكد من الصلاحيات"))));
    root.querySelectorAll("[data-draw]").forEach((b) => (b.onclick = () => openDraw(b.dataset.draw)));
    root.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
      if (!confirm("متأكد من الحذف؟")) return;
      try {
        await db.ref("giveaways/" + b.dataset.del).remove();
        await db.ref("entries/" + b.dataset.del).remove();
        App.toast("تم الحذف");
      } catch (e) { console.error(e); App.toast("فشل الحذف — حدّث قواعد Firebase (الخطوة المشروحة)"); }
    }));
  }

  // ---------------- قائمة المشاركين + استبعاد ----------------
  function openPeople(gid) {
    const g = all[gid]; if (!g) return;
    const o = document.createElement("div"); o.className = "ppl-ov";
    o.innerHTML = `<div class="ppl"><div class="ppl-h"><b>👥 مشاركين: ${esc(g.title)}</b><button class="btn ghost small" id="pplX">إغلاق</button></div>
      <input class="ppl-q" id="pplQ" placeholder="ابحث بالاسم" autocomplete="off"><div class="ppl-l" id="pplL"></div><small class="ppl-n">استبعاد مشارك (حساب ثانوي مثلاً) بيشيله من السحب نهائياً. السحب بيضل عشوائي بين الباقين.</small></div>`;
    document.body.appendChild(o);
    const render = () => {
      const q = $("pplQ").value.trim().toLowerCase();
      const L = Object.entries(entries[gid] || {}).map(([uid, e]) => ({ uid, ...e })).sort((a, b) => (a.at || 0) - (b.at || 0)).filter((e) => !q || String(e.name || "").toLowerCase().includes(q));
      $("pplL").innerHTML = L.length ? L.map((e, i) => `<div class="ppl-r"><span class="ppl-i">${i + 1}</span><span class="ppl-nm">${esc(e.name || e.uid)}${e.source === "manual" ? " <em>يدوي</em>" : ""}</span><small>${e.at ? new Date(e.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : ""}</small><button class="btn danger small" data-u="${esc(e.uid)}">استبعاد</button></div>`).join("") : `<div class="msg">ما في مشاركين</div>`;
      $("pplL").querySelectorAll("[data-u]").forEach((b) => (b.onclick = () => {
        if (!confirm("استبعاد هالمشارك من المسابقة؟")) return;
        db.ref("entries/" + gid + "/" + b.dataset.u).remove().then(() => App.toast("تم الاستبعاد")).catch(() => App.toast("فشل الاستبعاد"));
      }));
    };
    $("pplQ").oninput = render; $("pplX").onclick = () => { off(); o.remove(); };
    o.onclick = (e) => { if (e.target === o) { off(); o.remove(); } };
    const iv = setInterval(() => { if (!document.body.contains(o)) off(); else render(); }, 1500); const off = () => clearInterval(iv);
    render();
  }

  // ---------------- السحب ----------------
  const $ = (id) => document.getElementById(id);

  let dGid = null, winners = [], spinning = false;

  function openDraw(gid) {
    if (spinning) return;
    dGid = gid; const g = all[gid];
    winners = g.winners ? Object.entries(g.winners).map(([uid, w]) => ({ uid, name: w.name })) : [];
    $("dTitle").textContent = g.title;
    $("dPrize").textContent = g.prize ? "الجائزة: " + g.prize : "";
    $("dInfo").textContent = `${Object.keys(entries[gid] || {}).length} مشارك · ${g.winnersCount} فائز`;
    $("track").innerHTML = ""; $("case").classList.remove("done", "spinning");
    $("reveal").classList.remove("show"); $("reveal").textContent = "";
    renderWinners();
    $("dStart").style.display = winners.length >= g.winnersCount ? "none" : "";
    $("dMore").style.display = winners.length ? "" : "none";
    $("draw").classList.add("show");
  }
  $("drawClose").onclick = () => { if (!spinning) $("draw").classList.remove("show"); };
  $("dStart").onclick = () => runDraw(all[dGid].winnersCount - winners.length);
  $("dMore").onclick = () => runDraw(1);

  function renderWinners() {
    $("wlist").innerHTML = winners.map((w, i) => `<div>🏆 الفائز ${i + 1}: <span>${esc(w.name)}</span></div>`).join("");
  }

  let muted = false;
  $("dSound").onclick = () => { muted = !muted; Reel.setMuted(muted); $("dSound").textContent = muted ? "🔇 صامت" : "🔊 الصوت"; };

  async function runDraw(count) {
    if (spinning) return;
    const gid = dGid, g = all[gid];
    if (!g || isOpen(g)) return App.toast("أنهِ الدخول أولاً");      // ما بنسحب والدخول لسا مفتوح
    const ref = db.ref("giveaways/" + gid);
    const live = Object.entries(entries[gid] || {}).map(([uid, e]) => ({ uid, name: e.name }));
    const names = live.map((p) => p.name);
    let pool = live.filter((p) => !winners.some((w) => w.uid === p.uid));
    if (!pool.length) return App.toast("ما في مشاركين متبقين للسحب");
    spinning = true; $("dStart").disabled = $("dMore").disabled = true;
    count = Math.min(count, pool.length);
    try {
      const avatars = await Reel.loadAvatars(db, live);
      for (let i = 0; i < count; i++) {
        // الاختيار قبل الأنيميشن (Fair.pickWinners)، والشريط بس يعرضه.
        const pick = Fair.pickWinners(pool, 1)[0];
        pool = pool.filter((p) => p.uid !== pick.uid);
        $("reveal").classList.remove("show");
        await Reel.spin($("case"), $("track"), names, pick.name, { avatars });
        const result = await ref.transaction((current) => {
          if (!current || isOpen(current) || current.endsAt !== g.endsAt) return;
          const savedWinners = current.winners || {};
          if (Object.keys(savedWinners).length !== winners.length || winners.some((w) => !Object.hasOwn(savedWinners, w.uid))) return;
          return { ...current, winners: { ...savedWinners, [pick.uid]: { name: pick.name } }, status: "drawn", drawnAt: SV.TIMESTAMP, entriesCount: live.length };
        }, undefined, false);
        if (!result.committed) {
          $("draw").classList.remove("show");
          App.toast("تغيّرت المسابقة أثناء السحب. افتحها من جديد.");
          return;
        }
        $("reveal").textContent = "🏆 " + pick.name; $("reveal").classList.add("show");
        winners.push(pick); renderWinners();
        await new Promise((r) => setTimeout(r, 2800));
      }
      $("dStart").style.display = "none"; $("dMore").style.display = "";
      App.toast("تم حفظ الفائزين ✓");
    } catch (error) {
      $("draw").classList.remove("show");
      App.toast("تعذّر حفظ الفائز — تحقق من الاتصال");
    } finally {
      spinning = false;
      $("dStart").disabled = $("dMore").disabled = false;
    }
  }
})();
