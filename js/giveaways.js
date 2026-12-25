// صفحة المسابقات للمستخدمين
(function () {
  const { db, esc, C } = App;
  App.shell("giveaways");
  const L = (ar, en) => window.I18N?.lang === "en" ? en : ar;

  let tab = "current", linkedHash = location.hash, directId = "", directDraw = null;
  let all = {};                 // giveaways
  const entries = {};           // gid -> {uid: entry}
  const entryRefs = {};         // gid -> ref (مستمعات الدخول)

  const tabs = document.querySelectorAll(".tabs button");
  function select(next) {
    tabs.forEach(t=>t.setAttribute("aria-pressed",String(t.dataset.tab===next)));
    tab = next;
    tabs.forEach((button) => button.classList.toggle("on", button.dataset.tab === tab));
  }
  select(tab);
  tabs.forEach((button) => {
    button.onclick = () => {
      linkedHash = "";
      directId = "";
      directDraw = null;
      select(button.dataset.tab);
      render();
    };
  });

  db.ref("giveaways").orderByChild("createdAt").limitToLast(60).on("value", (s) => {
    all = s.val() || {};
    // استمع لدخول المسابقات الحالية فقط
    Object.keys(all).forEach((gid) => {
      if (isDone(all[gid]) || entryRefs[gid]) return;
      entryRefs[gid] = db.ref("entries/" + gid);
      entryRefs[gid].on("value", (es) => { entries[gid] = es.val() || {}; render(); });
    });
    render();
  });
  App.onUser(render);

  const isDone = (g) => g.status === "drawn" || g.status === "closed";
  const isOpen = (g) => g.status === "open" && g.endsAt > App.now();
  const fmt = (ms) => {
    const t = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return (h ? String(h).padStart(2, "0") + ":" : "") + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  };

  function card(gid, g) {
    const done = isDone(g), open = isOpen(g);
    const ent = entries[gid] || {};
    const count = done ? (g.entriesCount ?? 0) : Object.keys(ent).length;
    const winners = g.drawProof?.winnerOrder
      ? g.drawProof.winnerOrder.map((uid) => g.winners?.[uid]).filter(Boolean)
      : Object.values(g.winners || {});
    const mine = App.user && ent[App.user.uid];
    const badge = done ? '<span class="badge">منتهية</span>' : open ? '<span class="badge open">مفتوحة</span>' : '<span class="badge wait">بانتظار السحب</span>';
    let action = "";
    if (!done) {
      if (open) {
        const btn = !App.user ? `<button class="btn primary" data-login="1">سجّل دخول بكيك للمشاركة</button>`
          : mine ? `<button class="btn ghost is-entered" disabled>✓ تمت المشاركة</button>`
          : App.verified === false ? `<a class="btn primary" href="profile.html">وثّق حسابك أولاً لتدخل</a>`
          : `<button class="btn primary" data-enter="${gid}">ادخل السحب</button>`;
        action = `<div class="timer" role="timer" data-end="${g.endsAt}">${fmt(g.endsAt - App.now())}</div>${btn}
          <div class="hint">أو اكتب <code>${esc(g.keyword || C.defaultKeyword)}</code> بشات ${esc(C.streamerSlug)} على كيك</div>`;
      } else {
        action = `<div class="timer wait">انتهى وقت الدخول — بانتظار السحب على البث</div>`;
      }
    } else {
      action = winners.length
        ? `<div class="winners"><small>الفائزون</small><div class="chips">${winners.map((w) => `<span class="chip">${esc(w.name)}</span>`).join("")}</div></div>`
        : `<div class="hint">لا يوجد فائزون</div>`;
    }
    return `<div class="ticket" id="event-${esc(gid)}">
      <div class="t-stub"><img src="img/p-${g.tournament?"tournaments":"giveaways"}.svg" alt="" width="62" height="62">${badge}${g.prize?`<div class="big" dir="auto">${esc(g.prize)}</div><small>الجائزة</small>`:g.tournament?"<small>بطولة</small>":""}</div>
      <div class="t-body"><h3>${esc(g.title)}</h3>
        <div class="meta"><span><b>${count}</b> مشارك</span><span><b>${g.winnersCount || 1}</b> فائز</span></div>
        ${action}
        ${g.drawProof?.commitment ? `<button type="button" class="btn ghost small ticket-proof" data-proof="${esc(gid)}">${g.drawProof.seed
          ? L("سحب موثّق", "Verified draw") : L("بصمة السحب", "Draw commitment")}</button>` : ""}
      </div></div>`;
  }

  function render() {
    const draws = directDraw && !all[directId] ? { ...all, [directId]: directDraw } : all;
    if (linkedHash.startsWith("#event-")) {
      let id;
      try { id = decodeURIComponent(linkedHash.slice(7)); } catch { linkedHash = ""; }
      if (Object.hasOwn(draws, id)) {
        select(isDone(draws[id]) ? "past" : "current");
        linkedHash = "";
      }
    }
    const ids = Object.keys(draws).sort((a, b) => draws[b].createdAt - draws[a].createdAt);
    const list = ids.filter((id) => (!draws[id].archivedAt || id === directId) && (tab === "past") === isDone(draws[id]));
    const el = document.getElementById("list");
    if (!list.length) {
      el.innerHTML = `<div class="empty"><div>${tab === "current" ? "ما في سحوبات حالياً، ترقّب البث قريباً" : "لا توجد مسابقات سابقة"}</div></div>`;
      return;
    }
    const target = location.hash.slice(7);
    if (location.hash.startsWith("#event-") && list.includes(target)) list.unshift(...list.splice(list.indexOf(target),1));
    el.innerHTML = `<div class="tickets">${list.map((id) => card(id, draws[id])).join("")}</div>`;
    el.querySelectorAll("[data-login]").forEach((b) => (b.onclick = () => App.login("giveaways.html")));
    el.querySelectorAll("[data-enter]").forEach((b) => (b.onclick = () => enter(b.dataset.enter, b)));
    el.querySelectorAll("[data-proof]").forEach((button) => {
      button.onclick = () => App.openDrawProof(button.dataset.proof, draws[button.dataset.proof]);
    });
    App.scrollToLinkedEvent();
  }

  function followLink() {
    linkedHash = location.hash;
    directId = /^#event-(vd_[a-f0-9]{32})$/.exec(linkedHash)?.[1] || "";
    directDraw = null;
    const id = directId;
    if (id) {
      db.ref("giveaways/" + id).once("value").then((snapshot) => {
        if (directId !== id || !snapshot.exists()) return;
        directDraw = snapshot.val();
        render();
      }).catch(() => {});
    }
    render();
  }
  window.addEventListener("hashchange", followLink);
  followLink();

  async function enter(gid, btn) {
    btn.disabled = true;
    try {
      await db.ref(`entries/${gid}/${App.user.uid}`).set({ name: App.user.name, source: "site", at: firebase.database.ServerValue.TIMESTAMP });
      App.toast("تم دخولك السحب، بالتوفيق!");
    } catch (e) {
      console.error(e);
      App.toast("ما قدرنا ندخلك — يمكن انتهى الوقت");
      btn.disabled = false;
    }
  }

  // العدّاد: تحديث كل ثانية، وإعادة رسم لما يخلص الوقت
  setInterval(() => {
    let expired = false;
    document.querySelectorAll(".timer[data-end]").forEach((t) => {
      const left = Number(t.dataset.end) - App.now();
      if (left <= 0) expired = true; else t.textContent = fmt(left);
    });
    if (expired) render();
  }, 1000);
})();
