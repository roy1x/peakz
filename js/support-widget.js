// ويدجت الدعم الفني العائم (زر بالزاوية يفتح نافذة محادثة) — يتحمّل من common.js على كل الصفحات
// نفس البيانات: supportTickets/{uid}/{tid}  supportMsgs/{tid}/{mid}  supportFiles/{tid}/{mid}
(function () {
  if (window.__spw || !window.App || !window.firebase) return;
  window.__spw = true;
  const { db, esc } = App;
  const TS = firebase.database.ServerValue.TIMESTAMP;
  const MAXTXT = 2000, IMG_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const ICON = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5 8.6 8.6 0 0 1-3.8-.9L3 21l1.9-5.4A8.4 8.4 0 0 1 4 11.5 8.5 8.5 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5z"/></svg>';
  const SEND = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6l.1 6.5L15 12 3.5 13.9z"/></svg>';
  const CLIP = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11 12.2 20.2a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.2a1.8 1.8 0 0 1-2.6-2.6l8.5-8.5"/></svg>';
  const HOME = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>';
  const MSG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="14" rx="3"/><path d="M8 22l3-4"/></svg>';
  const HELP = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/></svg>';

  let me = null, tickets = [], open = false, view = "home", cur = null, msgsRef = null, pending = null, lastSend = 0, tab = "home";
  const imgCache = {};
  const hm = (t) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const dayLbl = (t) => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? "اليوم" : d.toDateString() === new Date(n - 864e5).toDateString() ? "أمس" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }); };
  const ago = (t) => { const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? "الآن" : s < 3600 ? Math.floor(s / 60) + (window.I18N && I18N.lang === "en" ? "m" : "د") : s < 86400 ? Math.floor(s / 3600) + (window.I18N && I18N.lang === "en" ? "h" : "س") : new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" }); };

  const wrap = document.createElement("div"); wrap.id = "spw";
  wrap.innerHTML = `<button class="spw-fab" id="spwFab" type="button" aria-label="الدعم الفني" translate="no">${ICON}<u id="spwBadge" hidden></u></button>
    <div class="spw-panel" id="spwPanel" hidden role="dialog" aria-label="الدعم الفني"><div class="spw-v" id="spwV"></div><nav class="spw-tabs" id="spwTabs"></nav></div>`;
  document.body.appendChild(wrap);
  const $ = (id) => document.getElementById(id);
  const fab = $("spwFab"), panel = $("spwPanel"), V = $("spwV");

  const compact=matchMedia("(max-width:1320px)");
  const slot=document.querySelector(".top-end");
  const position=()=>{
    if(slot && compact.matches)slot.insertBefore(fab,slot.querySelector("#userbox"));
    else wrap.prepend(fab);
  };
  position();
  compact.addEventListener("change",position);
  fab.setAttribute("aria-controls","spwPanel");
  fab.setAttribute("aria-expanded","false");
  const refresh=()=>{fab.setAttribute("aria-expanded",String(!panel.hidden));
    if(panel.hidden) fab.focus({preventScroll:true});
    else panel.querySelector("#spwX,#spwX2,#spwBk")?.focus({preventScroll:true});
  };
  new MutationObserver(refresh).observe(panel,{attributeFilter:["hidden"]});
  document.addEventListener("click",e=>{if(open&&e.target.closest(".top")&&!e.target.closest("#spwFab,.uwrap")){open=false;panel.hidden=true;fab.classList.remove("on")}});
  fab.onclick = () => {
    if (me && me.admin) { location.href = "admin-support.html"; return; }
    open = !open; panel.hidden = !open; fab.classList.toggle("on", open);
    if (open) { render(); markRead(); }
  };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && open && !document.querySelector(".sp-lb")) { open = false; panel.hidden = true; fab.classList.remove("on"); } });
  window.openSupport = () => { if (me && me.admin) { location.href = "admin-support.html"; return; } if (!open) fab.click(); };

  App.openSupportTicket = (tid) => {
    const ticket = tickets.find((item) => item.tid === tid && item.uid === me?.uid);
    if (!ticket) return false;
    cur = { uid: ticket.uid, tid: ticket.tid };
    view = "chat";
    open = true;
    panel.hidden = false;
    fab.classList.add("on");
    render();
    $("spwBk")?.focus();
    return true;
  };

  const onU = (u) => {
    me = u; detach(); tickets = []; cur = null;
    if (ref) { ref.off(); ref = null; }
    if (!u) { updBadge(); if (open) { view = "home"; render(); } return; }
    ref = u.admin ? db.ref("supportTickets") : db.ref("supportTickets/" + u.uid);
    ref.on("value", (s) => {
      const v = s.val() || {};
      tickets = [];
      if (u.admin) Object.entries(v).forEach(([uid, ts]) => Object.entries(ts || {}).forEach(([tid, t]) => tickets.push({ ...t, uid, tid })));
      else Object.entries(v).forEach(([tid, t]) => tickets.push({ ...t, uid: u.uid, tid }));
      tickets.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      updBadge();
      if (cur && !tickets.find((t) => t.tid === cur.tid)) { cur = null; view = "home"; }
      if (open && (view === "home" || view === "list")) render();
      else if (open && view === "chat") head();
      markRead();
    }, () => {});
  };
  let ref = null;
  App.onUser(onU);

  function unread() { return me ? tickets.filter((t) => (me.admin ? t.unreadAdmin : t.unreadUser) === true).length : 0; }
  function updBadge() {
    const b = $("spwBadge"), n = unread();
    b.hidden = !n;
    b.textContent = n > 9 ? "9+" : n;
    App.supportNotifications = {
      uid: me?.uid,
      tickets: tickets.filter((ticket) => ticket.uid === me?.uid && ticket.lastBy === "admin")
        .map(({ tid, subject, lastReplyId, updatedAt, unreadUser }) => ({ tid, subject, lastReplyId, updatedAt, unreadUser })),
    };
    window.dispatchEvent(new Event("supportnotifications"));
  }
  function detach() { if (msgsRef) { msgsRef.off(); msgsRef = null; } }
  function markRead() {
    if (!open || view !== "chat" || !cur || !me) return;
    const t = tickets.find((x) => x.tid === cur.tid);
    if (t && t.unreadUser === true) db.ref("supportTickets/" + cur.uid + "/" + cur.tid + "/unreadUser").set(false).catch(() => {});
  }
  document.addEventListener("visibilitychange", markRead);

  // ---------- العرض ----------
  function render() {
    detach();
    $("spwTabs").hidden = view === "chat" || view === "new";
    if (view === "chat" && cur) return chatView();
    if (view === "new") return newView();
    $("spwTabs").innerHTML = `<button data-t="home" class="${tab === "home" ? "on" : ""}">${HOME}<span>الرئيسية</span></button><button data-t="list" class="${tab === "list" ? "on" : ""}">${MSG}<span>الرسائل</span>${unread() ? `<u></u>` : ""}</button><a href="faq.html">${HELP}<span>المساعدة</span></a>`;
    $("spwTabs").querySelectorAll("button").forEach((b) => (b.onclick = () => { tab = view = b.dataset.t; render(); }));
    view = tab;
    if (!me) {
      V.innerHTML = hero() + `<div class="spw-body"><div class="spw-card"><b>سجّل دخولك لتتواصل مع الدعم</b><small>لازم تكون مسجّل بكيك عشان نقدر نرد عليك</small><button class="btn primary" id="spwLogin">تسجيل الدخول بكيك</button></div></div>`;
      $("spwLogin").onclick = () => App.login(location.pathname.split("/").pop() || "index.html");
      return;
    }
    if (view === "home") {
      const L = tickets.slice(0, 3);
      V.innerHTML = hero() + `<div class="spw-body">
        <button class="spw-card spw-start" id="spwNew"><span><b>ابدأ محادثة جديدة</b><small>فريق الدعم بيرد عليك هون</small></span><i>‹</i></button>
        ${L.length ? `<div class="spw-sec">آخر محادثاتك</div>${L.map(row).join("")}` : ""}
        <a class="spw-card spw-start" href="faq.html" data-page-link="faq"><span><b>الأسئلة الشائعة</b><small>جواب سريع لأكثر الأسئلة</small></span><i>‹</i></a></div>`;
      App.syncPageLinks(V);
    } else {
      V.innerHTML = `<div class="spw-top plain"><b>الرسائل</b><button class="btn primary small" id="spwNew">+ جديدة</button></div><div class="spw-body">${tickets.length ? tickets.map(row).join("") : `<div class="spw-none">ما عندك محادثات بعد</div>`}</div>`;
    }
    const nb = $("spwNew"); if (nb) nb.onclick = () => { view = "new"; render(); };
    V.querySelectorAll(".spw-row").forEach((b) => (b.onclick = () => { cur = { uid: b.dataset.u, tid: b.dataset.t }; view = "chat"; render(); }));
  }
  const hero = () => `<div class="spw-hero"><button class="spw-x" id="spwX" aria-label="إغلاق">×</button><small>مرحباً 👋</small><b>كيف نقدر نساعدك؟</b></div>`;
  const row = (t) => { const un = (me.admin ? t.unreadAdmin : t.unreadUser) === true; return `<button class="spw-row ${un ? "unr" : ""}" data-t="${esc(t.tid)}" data-u="${esc(t.uid)}"><span class="spw-tx"><b>${esc(t.subject || "")}</b><small>${t.lastBy === "admin" ? "الدعم: " : ""}${esc(t.last || "")}</small></span><span class="spw-mt"><i>${ago(t.updatedAt || t.createdAt || Date.now())}</i>${t.status === "closed" ? `<em>مغلقة</em>` : un ? `<u></u>` : ""}</span></button>`; };
  V.addEventListener("click", (e) => { if (e.target.closest("#spwX")) { open = false; panel.hidden = true; fab.classList.remove("on"); } });

  function newView() {
    pending = null;
    V.innerHTML = `<div class="spw-top"><button class="spw-bk" id="spwBk" aria-label="رجوع">‹</button><div class="spw-hd"><b>محادثة جديدة</b><small>اختر الموضوع واكتب رسالتك</small></div><button class="spw-x2" id="spwX2" aria-label="إغلاق">×</button></div>
      <div class="spw-new">
        <div class="spw-chips" id="chips">${["مشكلة بجائزة", "مسابقة أو سحب", "حسابي", "اقتراح", "أخرى"].map((c) => `<button type="button">${c}</button>`).join("")}</div>
        <input id="nsub" maxlength="80" placeholder="عنوان المحادثة" autocomplete="off">
        <textarea id="ntxt" maxlength="${MAXTXT}" rows="5" placeholder="اكتب التفاصيل هون..."></textarea>
        <div id="npv"></div>
        <div class="spw-na"><button class="btn" id="natt" type="button">📎 صورة</button><button class="btn primary" id="nsend" type="button">إرسال</button></div>
        <div class="sp-err" id="nerr"></div><input type="file" id="nfile" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
      </div>`;
    $("spwBk").onclick = () => { view = tab = "home"; render(); }; $("spwX2").onclick = () => { open = false; panel.hidden = true; fab.classList.remove("on"); };
    $("chips").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; $("nsub").value = b.textContent; [...$("chips").children].forEach((x) => x.classList.toggle("on", x === b)); };
    const pv = $("npv");
    const setImg = async (f) => { try { pending = await pack(f); pv.innerHTML = `<div class="sp-pv"><img src="${pending}" alt=""><button type="button" id="nrm" aria-label="حذف">×</button></div>`; $("nrm").onclick = () => { pending = null; pv.innerHTML = ""; }; } catch (e) { $("nerr").textContent = String(e); } };
    $("natt").onclick = () => $("nfile").click();
    $("nfile").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) setImg(f); };
    $("ntxt").onpaste = (e) => { const f = [...(e.clipboardData.files || [])].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); setImg(f); } };
    $("nsend").onclick = async () => {
      const sub = $("nsub").value.trim(), txt = $("ntxt").value.trim(), err = $("nerr"), btn = $("nsend"); err.textContent = "";
      if (!sub) return (err.textContent = "اكتب عنوان أو اختر موضوع");
      if (!txt && !pending) return (err.textContent = "اكتب رسالة أو أرفق صورة");
      btn.disabled = true;
      try {
        const tid = db.ref("supportTickets/" + me.uid).push().key;
        await db.ref("supportTickets/" + me.uid + "/" + tid).set({ name: me.name, subject: sub.slice(0, 80), status: "open", createdAt: TS, updatedAt: TS, last: (txt || "📷 صورة").slice(0, 80), lastBy: "user", unreadAdmin: true, unreadUser: false });
        await post(me.uid, tid, txt, pending, true);
        pending = null; cur = { uid: me.uid, tid }; view = "chat"; render();
      } catch (e) { console.error(e); err.textContent = "صار خطأ، جرب مرة ثانية"; btn.disabled = false; }
    };
  }

  function chatView() {
    const { uid, tid } = cur; pending = null;
    V.innerHTML = `<div class="spw-top"><button class="spw-bk" id="spwBk" aria-label="رجوع">‹</button><div class="spw-hd" id="spwHd"></div><button class="spw-x2" id="spwX2" aria-label="إغلاق">×</button></div>
      <div class="sp-msgs" id="spMsgs"></div><div class="sp-pvw" id="spPv"></div>
      <form class="sp-cmp" id="spForm" autocomplete="off"><button type="button" class="sp-att" id="spAtt" aria-label="إرفاق صورة">${CLIP}</button><textarea id="spTxt" rows="1" maxlength="${MAXTXT}" placeholder="اكتب رسالتك..."></textarea><button type="submit" class="sp-send" id="spSend" aria-label="إرسال">${SEND}</button><input type="file" id="spFile" accept="image/png,image/jpeg,image/webp,image/gif" hidden></form>`;
    $("spwBk").onclick = () => { view = tab = "list"; render(); }; $("spwX2").onclick = () => { open = false; panel.hidden = true; fab.classList.remove("on"); };
    head();
    const box = $("spMsgs"); let lastDay = "", first = true;
    msgsRef = db.ref("supportMsgs/" + tid);
    msgsRef.orderByChild("at").on("child_added", (s) => {
      const m = s.val() || {}, id = s.key, t0 = m.at || Date.now();
      const near = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
      const dk = new Date(t0).toDateString();
      if (dk !== lastDay) { lastDay = dk; box.insertAdjacentHTML("beforeend", `<div class="sp-day">${dayLbl(t0)}</div>`); }
      const mine = m.by === "user";
      box.insertAdjacentHTML("beforeend", `<div class="sp-m ${mine ? "me" : "ot ad"}" id="m-${esc(id)}">${!mine ? `<small class="sp-w">فريق الدعم</small>` : ""}<div class="sp-b">${m.img ? `<div class="sp-im"><span class="sp-ld"></span></div>` : ""}${m.text ? `<div class="sp-t">${esc(m.text)}</div>` : ""}<i>${hm(t0)}</i></div></div>`);
      if (m.img) loadImg(tid, id);
      if (first || near || mine) box.scrollTop = box.scrollHeight;
    });
    db.ref("supportMsgs/" + tid).limitToLast(1).once("value").then(() => { first = false; box.scrollTop = box.scrollHeight; });
    const txt = $("spTxt"), pv = $("spPv");
    const grow = () => { txt.style.height = "auto"; txt.style.height = Math.min(110, txt.scrollHeight) + "px"; };
    txt.oninput = grow;
    txt.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("spForm").requestSubmit(); } };
    const setImg = async (f) => { try { pending = await pack(f); pv.innerHTML = `<div class="sp-pv"><img src="${pending}" alt=""><button type="button" id="spRm" aria-label="حذف">×</button></div>`; $("spRm").onclick = () => { pending = null; pv.innerHTML = ""; }; } catch (e) { pv.innerHTML = `<div class="sp-err">${esc(String(e))}</div>`; } };
    $("spAtt").onclick = () => $("spFile").click();
    $("spFile").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) setImg(f); };
    txt.onpaste = (e) => { const f = [...(e.clipboardData.files || [])].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); setImg(f); } };
    $("spForm").onsubmit = async (e) => {
      e.preventDefault();
      const v = txt.value.trim(); if (!v && !pending) return;
      if (Date.now() - lastSend < 1200) return; lastSend = Date.now();
      const btn = $("spSend"); btn.disabled = true;
      try { await post(uid, tid, v, pending, false); txt.value = ""; grow(); pending = null; pv.innerHTML = ""; }
      catch (er) { console.error(er); pv.innerHTML = `<div class="sp-err">ما انرسلت الرسالة، جرب مرة ثانية</div>`; }
      btn.disabled = false; txt.focus();
    };
    markRead();
  }
  function head() {
    const t = cur && tickets.find((x) => x.tid === cur.tid), hd = $("spwHd"); if (!t || !hd) return;
    const closed = t.status === "closed", lock = closed && t.closedBy === "admin";
    hd.innerHTML = `<b>${esc(t.subject || "")}</b><small><span class="sp-st ${closed ? "c" : "o"}">${closed ? "مغلقة" : "مفتوحة"}</span>${lock ? "" : ` · <button type="button" class="spw-lnk" id="spwTg">${closed ? "إعادة فتح" : "إغلاق"}</button>`}</small>`;
    if (!lock) $("spwTg").onclick = () => db.ref("supportTickets/" + cur.uid + "/" + cur.tid).update({ status: closed ? "open" : "closed", closedBy: closed ? null : "user", updatedAt: TS }).catch(() => {});
    const f = $("spForm"), nt = $("spwLock");
    if (f) f.hidden = lock;
    if (lock && !nt) { f.insertAdjacentHTML("afterend", `<div class="spw-lock" id="spwLock"><span>التذكرة مغلقة من فريق الدعم. إذا احتجت مساعدة افتح محادثة جديدة.</span><button class="btn primary small" id="spwNew2">+ محادثة جديدة</button></div>`); $("spwNew2").onclick = () => { view = "new"; render(); }; }
    if (!lock && nt) nt.remove();
  }

  async function post(ownerUid, tid, text, img, isFirst) {
    const mk = db.ref("supportMsgs/" + tid).push().key;
    const msg = { by: "user", uid: me.uid, name: me.name, at: TS };
    if (text) msg.text = text.slice(0, MAXTXT);
    if (img) msg.img = true;
    const up = {}; up["supportMsgs/" + tid + "/" + mk] = msg;
    if (img) up["supportFiles/" + tid + "/" + mk] = img;
    if (!isFirst) { const b = "supportTickets/" + ownerUid + "/" + tid + "/"; up[b + "updatedAt"] = TS; up[b + "last"] = (text || "📷 صورة").slice(0, 80); up[b + "lastBy"] = "user"; up[b + "unreadAdmin"] = true; up[b + "unreadUser"] = false; up[b + "status"] = "open"; up[b + "closedBy"] = null; }
    await db.ref().update(up);
  }

  function loadImg(tid, mid) {
    const put = (d) => { const el = document.querySelector(`#m-${CSS.escape(mid)} .sp-im`); if (!el) return; if (!d || !IMG_OK.test(d)) { el.innerHTML = `<span class="sp-ld">الصورة غير متوفرة</span>`; return; } el.innerHTML = `<img src="${d}" alt="صورة مرفقة" loading="lazy">`; el.querySelector("img").onclick = () => lightbox(d); };
    if (imgCache[mid]) return put(imgCache[mid]);
    db.ref("supportFiles/" + tid + "/" + mid).once("value").then((s) => { imgCache[mid] = s.val(); put(s.val()); }).catch(() => put(null));
  }
  function lightbox(src) {
    const o = document.createElement("div"); o.className = "sp-lb"; o.innerHTML = `<img src="${src}" alt="">`; o.onclick = () => o.remove(); document.body.appendChild(o);
  }
  function pack(file) {
    return new Promise((res, rej) => {
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return rej("الملف لازم يكون صورة (PNG أو JPG أو WEBP)");
      if (file.size > 15 * 1024 * 1024) return rej("الصورة كبيرة كثير");
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let s = Math.min(1, 1280 / Math.max(img.width, img.height)), q = 0.82;
        for (let i = 0; i < 7; i++) {
          const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
          const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
          const d = c.toDataURL("image/jpeg", q); if (d.length < 300000) return res(d);
          s *= 0.8; q = Math.max(0.5, q - 0.06);
        }
        rej("ما قدرت أصغّر الصورة، جرب صورة ثانية");
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej("ما قدرت أقرأ الصورة"); };
      img.src = url;
    });
  }
})();
