(function () {
  const header = document.querySelector(".top-end");
  if (!header) return;
  const { db, esc } = App;
  const L = (ar, en) => window.I18N?.lang === "en" ? en : ar;
  const wrapper = document.createElement("div");
  wrapper.className = "notify-wrap";
  wrapper.hidden = true;
  wrapper.innerHTML = `
    <button type="button" class="notify-bell" id="notificationBell" aria-expanded="false" aria-controls="notificationPanel">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
      <span class="notify-count" hidden aria-hidden="true"></span>
    </button>
    <section class="notify-panel" id="notificationPanel" aria-labelledby="notificationTitle" hidden>
      <div class="notify-head"><h2 id="notificationTitle"></h2><button type="button" class="btn ghost small notify-all"></button></div>
      <div class="notify-list"></div>
    </section>`;
  header.insertBefore(wrapper, header.querySelector("#userbox"));
  const bell = wrapper.querySelector("button");
  const panel = wrapper.querySelector(".notify-panel");
  const badge = wrapper.querySelector(".notify-count");
  const title = wrapper.querySelector("h2");
  const list = wrapper.querySelector(".notify-list");
  const markAll = wrapper.querySelector(".notify-all");
  const labels = {
    win: ["فزت بالمسابقة", "You won the giveaway"],
    reply: ["رد جديد من الدعم", "New support reply"],
  };
  let uid, query, onGiveaways, drawItems = [], items = [], loading = false, failed = false;
  let seen = new Set();
  const readKey = () => "peakz.notificationRead:" + uid;
  const restoreRead = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(readKey()) || "[]");
      return new Set(Array.isArray(saved) ? saved.filter((value) => typeof value === "string") : []);
    } catch {
      return new Set();
    }
  };
  function markSeen(keys) {
    seen = new Set([...restoreRead(), ...seen]);
    for (const key of keys) {
      seen.delete(key);
      seen.add(key);
    }
    try { localStorage.setItem(readKey(), JSON.stringify([...seen].slice(-200))); } catch {}
  }

  function render() {
    if (!uid) return;
    const support = App.supportNotifications;
    const replies = support?.uid === uid ? support.tickets.map((ticket) => ({
      key: "reply:" + ticket.tid + ":" + (ticket.lastReplyId || ticket.updatedAt || 0),
      id: ticket.tid,
      type: "reply",
      title: ticket.subject,
      at: ticket.updatedAt,
      alreadyRead: !ticket.unreadUser,
    })) : [];
    const draws = App.isPageActive("giveaways") ? drawItems : [];
    items = [...draws, ...replies].sort((a, b) => Number(b.at || 0) - Number(a.at || 0));
    const unread = items.filter((item) => !item.alreadyRead && !seen.has(item.key)).length;
    const heading = L("الإشعارات", "Notifications");
    badge.hidden = !unread;
    badge.textContent = unread > 99 ? "99+" : unread;
    bell.setAttribute("aria-label", unread ? L(`الإشعارات، ${unread} غير مقروءة`, `Notifications, ${unread} unread`) : heading);
    title.textContent = heading;
    markAll.textContent = L("قرأت الكل", "Mark all read");
    markAll.hidden = !unread;
    if (panel.hidden) return;

    const focusedKey = document.activeElement?.dataset.notice;
    list.innerHTML = items.map((item) => {
      const highlight = !item.alreadyRead && !seen.has(item.key);
      const name = L(...labels[item.type]);
      const row = `<span class="notify-row-text"><b>${name}</b><span dir="auto">${esc(item.title || "")}</span></span>
        ${highlight ? '<span class="notify-dot" aria-hidden="true"></span>' : ""}`;
      const attributes = `class="notify-row notify-${item.type}" data-notice="${esc(item.key)}"`;
      return item.type === "reply" ? `<button type="button" ${attributes}>${row}</button>`
        : `<a href="giveaways.html#event-${encodeURIComponent(item.id)}" ${attributes}>${row}</a>`;
    }).join("") + (loading || failed || !items.length ? `<p class="notify-empty" role="status">${failed
      ? L("تعذّر تحميل نتائج المسابقات.", "Giveaway results could not be loaded.") : loading
        ? L("جاري تحميل الإشعارات…", "Loading notifications…") : L("ما عندك إشعارات حالياً.", "No notifications yet.")}</p>` : "");
    if (focusedKey) {
      const target = [...list.querySelectorAll("[data-notice]")].find((item) => item.dataset.notice === focusedKey);
      (target || bell).focus({ preventScroll: true });
    }
  }
  function toggle(show, focus = false) {
    panel.hidden = !show;
    bell.setAttribute("aria-expanded", String(show));
    if (show) render();
    if (focus) bell.focus();
  }
  bell.onclick = () => toggle(panel.hidden);
  markAll.onclick = () => { markSeen(items.map((item) => item.key)); render(); bell.focus(); };
  list.onclick = (event) => {
    const row = event.target.closest("[data-notice]");
    const item = row && items.find((notice) => notice.key === row.dataset.notice);
    if (!item) return;
    if (item.type === "reply" && !App.openSupportTicket?.(item.id)) {
      App.toast(L("تعذّر فتح التذكرة.", "Could not open the ticket."));
      return;
    }
    markSeen([item.key]);
    toggle(false);
    render();
  };
  document.addEventListener("click", (event) => {
    if (!panel.hidden && !wrapper.contains(event.target)) toggle(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) toggle(false, true);
  });
  window.addEventListener("supportnotifications", render);
  window.addEventListener("langchange", render);
  App.onPageVisibility(render);
  window.addEventListener("storage", (event) => {
    if (uid && event.key === readKey()) { seen = restoreRead(); render(); }
  });

  App.onUser((user) => {
    const next = user?.uid || null;
    if (uid === next) return;
    if (query && onGiveaways) query.off("value", onGiveaways);
    uid = next;
    drawItems = [];
    items = [];
    list.replaceChildren();
    failed = false;
    wrapper.hidden = !uid;
    toggle(false);
    if (!uid) return;
    seen = restoreRead();
    loading = true;
    render();
    const viewer = uid;
    const giveaways = db.ref("giveaways").orderByChild("createdAt").limitToLast(36);
    query = giveaways;
    onGiveaways = (snapshot) => {
      if (viewer !== uid || query !== giveaways) return;
      drawItems = Object.entries(snapshot.val() || {})
        .filter(([, draw]) => draw?.status === "drawn" && !draw.tournament && Boolean(draw.winners?.[viewer]))
        .map(([id, draw]) => ({
          key: "win:" + id, id, type: "win", title: draw.title,
          at: draw.drawnAt || draw.endsAt || draw.createdAt,
        }));
      loading = false;
      failed = false;
      render();
    };
    giveaways.on("value", onGiveaways, () => {
      if (viewer !== uid || query !== giveaways) return;
      failed = true;
      loading = false;
      render();
    });
  });
})();
