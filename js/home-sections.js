// أقسام الصفحة الرئيسية: إحصائيات + فعاليات جارية + أعلى المستويات + آخر الفائزين (كلها من بيانات الموقع)
(function () {
  const { db, esc } = App, box = document.getElementById("hx");
  if (!box) return;
  const val = (p, n) => db.ref(p).orderByChild("createdAt").limitToLast(n).once("value").then((s) => s.val() || {}).catch(() => ({}));
  const left = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60); return d ? d + "d " + h + "h" : h ? h + "h " + m + "m" : m + "m"; };
  async function load() {
    const [gs, hs, ts, topRaw, meta] = await Promise.all([val("giveaways", 60), val("hunts", 40), val("tournaments", 40), db.ref("pts").orderByChild("p").limitToLast(10).once("value").then((s) => s.val() || {}).catch(() => ({})), db.ref("ptsMeta").once("value").then((s) => s.val()).catch(() => null)]);
    const top = Object.entries(topRaw).map(([uid, x]) => ({ uid, name: x.name || uid, p: Number(x.p) || 0, sub: x.sub === true })).filter((r) => r.p >= 1).sort((a, b) => b.p - a.p);
    const G = Object.entries(gs).map(([id, g]) => ({ id, ...g })).filter((g) => !g.tournament).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const now = App.now(), done = G.filter((g) => g.status !== "open" || g.endsAt <= now);
    const winSet = new Set();
    done.forEach((g) => Object.keys(g.winners || {}).forEach((k) => winSet.add(k)));
    Object.values(hs).forEach((h) => ((h.final && h.final.winners) || []).forEach((w) => winSet.add(w.uid || w.name)));
    Object.values(ts).forEach((t) => { const f = t.final || {}; [f.champion, f.runnerUp, f.third].forEach((p) => { if (p) winSet.add(p.uid || p.name); }); });
    const winnersN = winSet.size;
    const hDone = Object.values(hs).filter((h) => h.phase === "ended").length, tDone = Object.values(ts).filter((t) => t.final).length;
    const stats = [["مسابقات منتهية", done.length], ["فائزون", winnersN], ["بونص هانت", hDone], ["بطولات", tDone]];
    let html = "";
    const ev = [];
    G.filter((g) => g.status === "open" && g.endsAt > now).forEach((g) => ev.push(["مسابقة", g.title, g.prize || "", "تنتهي بعد " + left(g.endsAt - now), "giveaways.html", "شارك الآن"]));
    Object.values(hs).filter((h) => h.phase && h.phase !== "ended").forEach((h) => ev.push(["بونص هانت", h.title, "", h.guessOpen ? "التخمين مفتوح" : "جاري", "bonus.html", "شارك الآن"]));
    Object.values(ts).filter((t) => !t.final && t.title).forEach((t) => ev.push(["بطولة", t.title, "", t.status === "live" ? "جارية الآن" : "التسجيل مفتوح", "tournaments.html", "التفاصيل"]));
    const side = top.length ? `<div class="panel hx-top"><div class="hx-h"><h2>أعلى المتفاعلين</h2><a href="leaderboard.html">عرض الكل</a></div>${top.map((r, i) => `<div class="hx-r"><b>${i + 1}</b><span>${/^kick_\d+$/.test(r.uid) ? `<a href="user.html?id=${r.uid}">${esc(r.name)}</a>` : esc(r.name)}${r.sub ? "" : ""}</span><small>${Math.floor(r.p).toLocaleString("en")}</small></div>`).join("")}${meta && meta.endsAt ? `<div class="hx-r" style="justify-content:center;color:var(--muted);font-size:13px">الريست بعد ${left(meta.endsAt - now)}</div>` : ""}</div>` : "";
    if (ev.length || side) html += `<div class="hx-grid"><div>${ev.length ? `<div class="hx-h"><h2>الفعاليات الجارية</h2></div><div class="hx-ev">${ev.slice(0, 4).map((e) => `<a class="panel hx-c" href="${e[4]}"><small>${e[0]}</small><h3>${esc(e[1])}</h3>${e[2] ? `<div class="hx-p">${esc(e[2])}</div>` : ""}<div class="hx-t">${esc(e[3])}</div><span class="btn primary small">${e[5]}</span></a>`).join("")}</div>` : ""}</div>${side}</div>`;
    const wins = [];
    done.forEach((g) => g.winners && Object.entries(g.winners).forEach(([uid, w]) => wins.push({ uid, name: w.name || uid, prize: g.prize || g.title || "" })));
    if (wins.length) {
      const item = (w) => `<div class="panel"><i>${esc((w.name || "?")[0].toUpperCase())}</i><div><b>${/^kick_\d+$/.test(w.uid) ? `<a href="user.html?id=${w.uid}">${esc(w.name)}</a>` : esc(w.name)}</b><small>${esc(w.prize)}</small></div></div>`;
      let seq = wins.slice(0, 16); while (seq.length < 8) seq = seq.concat(seq);
      const one = seq.map(item).join("");
      html += `<div class="hx-h"><h2>آخر الفائزين</h2></div><div class="hx-w"><div class="hx-wt" style="--dur:${Math.max(25, seq.length * 4)}s">${one}${one}</div></div>`;
    }
    box.innerHTML = html;
  }
  load().catch((e) => console.error(e));
})();
