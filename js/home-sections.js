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
  let timer, eventMarkup = "";

  const url = (page, id) => page + ".html#event-" + encodeURIComponent(id);
  const isOpen = (g, now) => g?.status === "open" && Number(g.endsAt) > now;

  function timeLeft(ms) {
    const minutes = Math.max(1, Math.ceil(ms / 60000));
    const d = Math.floor(minutes / 1440), h = Math.floor(minutes / 60) % 24, m = minutes % 60;
    return d ? d + "d " + h + "h" : String(h).padStart(2,"0")+":"+String(m).padStart(2,"0");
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

    const byId=id=>document.getElementById(id);
    featured.hidden = !(first?.prize || first?.endsAt);
    byId("classicEvent").hidden = featuredLink.hidden = !first;
    const title=first?.title || first?.type || "PEAKZ";
    if(featuredTitle.textContent!==title) featuredTitle.textContent=title;
    featuredTitle.classList.toggle("long",title.length>21);
    if (first) {
      featuredLink.href = first.href;
      featuredLink.querySelector('span').textContent = first.action;
      byId("prizeCell").hidden=!first.prize;
      byId("leadPrize").textContent=first.prize||"";
      byId("timeCell").hidden=!first.endsAt;
      byId("leadTime").dataset.until=first.endsAt||0;
    }
    const cards = [...openEvents, ...events.filter(e => !e.open)].slice(0, 4);
    const html = !cards.length ? "" : '<div class="sectionTitle"><h2>الفعاليات الجارية</h2></div><div class="classicCards">' + cards.map((e,i) => {
      const art = e.page === "giveaways" && i === cards.findIndex(c => c.page === "giveaways");
      const when = e.endsAt ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><bdi dir="ltr" data-end="'+e.endsAt+'"></bdi>' : esc(e.status);
      return '<a class="classicCard panel" href="'+esc(e.href)+'">' +
        '<div class="eventArt '+(art?"eventPicture":"")+'"><img loading="lazy" alt="" src="img/'+(art?"hero-sm.webp":"p-"+e.page+".svg")+'"></div>' +
        '<div class="cardBody"><div class="eventMeta"><small>'+e.type+'</small><span class="when">'+when+'</span></div>' +
        '<h3 dir="auto">'+esc(e.title||e.type)+'</h3>' +
        '<div class="eventAction"><span>'+ (e.open ? e.action : (document.documentElement.lang==="en" ? "View details" : "عرض التفاصيل")) +'</span>' +
        (e.prize ? '<bdi dir="auto">'+esc(e.prize)+'</bdi>' : '') + '</div></div></a>';
    }).join("") + '</div>';
    if (html !== eventMarkup) { eventsBox.innerHTML = html; eventMarkup = html; }
    tick();
    const timed=openEvents.find(e=>e.endsAt);
    if(timed) timer=setTimeout(renderEvents,Math.min(60000,Math.max(20,timed.endsAt-now)));
  }
  function tick(){
    const t = document.getElementById("leadTime");
    if(t.dataset.until) {
      const sec=Math.max(0,Math.ceil((Number(t.dataset.until)-App.now())/1000));
      t.textContent=[Math.floor(sec/3600), Math.floor(sec/60)%60, sec%60].map(n=>String(n).padStart(2,"0")).join(":");
    }
    for (const el of eventsBox.querySelectorAll("[data-end]")){
      const left=Number(el.dataset.end)-App.now();
      const value=timeLeft(Math.max(left,0));
      if(el.textContent!==value)el.textContent=value;
    }
  }
  setInterval(()=>{if(!document.hidden)tick()},1000);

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
    winnersBox.innerHTML = '<div class="sectionTitle"><h2>آخر الفائزين</h2></div><div class="prizeStrip">'+wins.slice(0, 16).map(item).join("")+"</div>";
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
  window.addEventListener("langchange", renderEvents);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) renderEvents();
  });
})();
