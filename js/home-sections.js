// حالات الفعاليات على الرئيسية تتحدّث مع Firebase وعند انتهاء وقت المشاركة.
(function () {
  const { db, esc } = App;
  const eventsBox = document.getElementById("homeEvents");
  const winnersBox = document.getElementById("homeWinners");
  const featured = document.getElementById("homeFeatured");
  const featuredTitle = document.getElementById("homeFeaturedTitle");
  const featuredLink = document.getElementById("homeFeaturedLink");
  let giveaways = null, hunts = {}, tournaments = {};
  const linkedGiveaways = new Map();
  let timer, eventMarkup = "", featuredHref = "";

  const url = (page, id) => page + ".html#event-" + encodeURIComponent(id);
  const isOpen = (g, now) => g?.status === "open" && Number(g.endsAt) > now;

  function timeLeft(ms) {
    const minutes = Math.max(1, Math.ceil(ms / 60000));
    const d = Math.floor(minutes / 1440), h = Math.floor(minutes / 60) % 24, m = minutes % 60;
    return d ? d + "d " + h + "h" : h ? h + "h " + m + "m" : m + "m";
  }

  function collectEvents(now) {
    const events = [];
    const drawTime = (open, endsAt) => open ? Number(endsAt) : 0;

    for (const [id, g] of Object.entries(giveaways || {})) {
      if (g.tournament || g.status !== "open") continue;
      const open = isOpen(g, now);
      events.push({
        page: "giveaways", type: "مسابقة", title: g.title, prize: g.prize, href: url("giveaways", id),
        open, endsAt: drawTime(open, g.endsAt), action: "شارك في السحب",
        status: open ? "تنتهي بعد" : "بانتظار السحب",
      });
    }

    for (const [id, h] of Object.entries(hunts)) {
      if (h.phase !== "collecting" && h.phase !== "opening") continue;
      const endsAt = Number(h.guessEndsAt) || 0;
      const open = h.phase === "collecting" && h.guessOpen === true && (!h.guessEndsAt || endsAt > now);
      const status = h.phase === "opening" ? "جاري التفتيح" : open ? "التخمين مفتوح" : "التخمين مقفول";
      events.push({ page: "bonus", type: "بونص هانت", title: h.title, href: url("bonus", id), open, endsAt: drawTime(open, endsAt), action: "أرسل تخمينك", status });
    }

    for (const [id, t] of Object.entries(tournaments)) {
      if (!t.title || !["reg", "seeded", "live"].includes(t.status)) continue;
      const g = giveaways?.[t.gid] || linkedGiveaways.get(t.gid)?.data;
      const open = t.status === "reg" && isOpen(g, now);
      const status = t.status === "live" ? "جارية الآن" : t.status === "seeded" ? "القرعة تمّت"
        : open ? "التسجيل مفتوح" : g ? "بانتظار القرعة" : "التسجيل غير متاح حالياً.";
      events.push({ page: "tournaments", type: "بطولة", title: t.title, href: url("tournaments", id), open, endsAt: open ? Number(g.endsAt) : 0, action: "سجّل في البطولة", status });
    }

    return events;
  }

  function renderEvents() {
    clearTimeout(timer);
    const now = App.now();
    const events = collectEvents(now).filter((event) => App.isPageActive(event.page));
    const openEvents = events.filter((event) => event.open);
    const deadline = (event) => event.endsAt || Number.MAX_SAFE_INTEGER;
    openEvents.sort((a, b) => deadline(a) - deadline(b));
    const first = openEvents[0];

    featured.hidden = !first;
    if (first && featuredHref !== first.href) {
      featuredTitle.textContent = first.title || first.type;
      featuredLink.href = first.href;
      featuredLink.textContent = first.action;
    }
    if (first && featuredTitle.textContent !== (first.title || first.type)) featuredTitle.textContent = first.title || first.type;
    featuredHref = first?.href || "";

    const cards = [...openEvents, ...events.filter((event) => !event.open)].slice(0, 4);
    const html = cards.length ? '<div class="hx-grid"><div><div class="hx-h"><h2>الفعاليات الجارية</h2></div><div class="hx-ev">' +
      cards.map((event) => {
        const time = event.type === "مسابقة" && event.open ? ` <bdi data-end="${event.endsAt}"></bdi>` : "";
        return `<a class="panel hx-c" href="${esc(event.href)}"><small>${event.type}</small><h3>${esc(event.title || event.type)}</h3>
          ${event.prize ? `<div class="hx-p">${esc(event.prize)}</div>` : ""}
          <div class="hx-t">${event.status}${time}</div><span class="btn ${event.open ? "primary" : "ghost"} small">${event.open ? "شارك الآن" : "التفاصيل"}</span></a>`;
      }).join("") + "</div></div></div>" : "";
    if (html !== eventMarkup) {
      eventsBox.innerHTML = html;
      eventMarkup = html;
    }
    eventsBox.querySelectorAll("[data-end]").forEach((countdown) => {
      const label = timeLeft(Number(countdown.dataset.end) - now);
      if (countdown.textContent !== label) countdown.textContent = label;
    });

    const nextDeadline = openEvents.find((event) => event.endsAt);
    if (nextDeadline) timer = setTimeout(renderEvents, Math.min(60000, Math.max(1, nextDeadline.endsAt - now)));
  }

  function watchRegistrationGiveaways() {
    if (!giveaways) return;
    // مسابقة تسجيل بطولة قد تكون أقدم من آخر 60 مسابقة.
    const missing = new Set(Object.values(tournaments)
      .filter((t) => t.status === "reg" && t.gid && !giveaways[t.gid]).map((t) => t.gid));
    for (const [id, linked] of linkedGiveaways) {
      if (missing.has(id)) continue;
      linked.ref.off("value", linked.update);
      linkedGiveaways.delete(id);
    }
    for (const id of missing) {
      if (linkedGiveaways.has(id)) continue;
      const ref = db.ref("giveaways/" + id);
      const linked = { ref, data: null, update: (snap) => {
        linked.data = snap.val();
        renderEvents();
      } };
      linkedGiveaways.set(id, linked);
      ref.on("value", linked.update, () => {
        linked.data = null;
        renderEvents();
      });
    }
  }

  function renderWinners() {
    if (!giveaways || !App.isPageActive("giveaways")) {
      winnersBox.replaceChildren();
      return;
    }
    const wins = [];
    const now = App.now();
    const ordered = Object.values(giveaways).filter((g) => !g.tournament && !g.archivedAt && g.winners && !isOpen(g, now))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    for (const g of ordered) {
      Object.entries(g.winners).forEach(([uid, w]) => wins.push({ uid, name: w.name || uid, prize: g.prize || g.title || "" }));
    }
    if (!wins.length) {
      winnersBox.replaceChildren();
      return;
    }

    const item = (w) => `<div class="panel"><i>${esc((w.name || "?")[0].toUpperCase())}</i><div><b>${App.isPageListed("user") && /^kick_\d+$/.test(w.uid) ? `<a href="user.html?id=${w.uid}">${esc(w.name)}</a>` : esc(w.name)}</b><small>${esc(w.prize)}</small></div></div>`;
    let seq = wins.slice(0, 16);
    while (seq.length < 8) seq = seq.concat(seq);
    const one = seq.map(item).join("");
    winnersBox.innerHTML = `<div class="hx-h"><h2>آخر الفائزين</h2></div><div class="hx-w"><div class="hx-wt" style="--dur:${Math.max(25, seq.length * 4)}s">${one}${one}</div></div>`;
  }

  const watch = (path, count, update) => db.ref(path).orderByChild("createdAt").limitToLast(count)
    .on("value", (snap) => update(snap.val() || {}), () => update({}));

  watch("giveaways", 60, (data) => {
    giveaways = data;
    watchRegistrationGiveaways();
    renderWinners();
    renderEvents();
  });
  watch("hunts", 40, (data) => {
    hunts = data;
    renderEvents();
  });
  watch("tournaments", 40, (data) => {
    tournaments = data;
    watchRegistrationGiveaways();
    renderEvents();
  });
  App.onPageVisibility(() => {
    renderWinners();
    renderEvents();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) renderEvents();
  });
})();
