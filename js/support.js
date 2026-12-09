// الدعم الفني: تذاكر + شات + صور. نفس الملف للمستخدم (support.html) وللأدمن (admin-support.html data-admin=1)
// البيانات:  supportTickets/{uid}/{tid}  (معلومات التذكرة)   supportMsgs/{tid}/{mid}  (الرسائل)   supportFiles/{tid}/{mid}  (صورة dataURL)
(function () {
  const { db, esc } = App;
  const root = document.getElementById("root");
  const ADMIN = root.dataset.admin === "1";
  App.shell("giveaways");
  const TS = firebase.database.ServerValue.TIMESTAMP;
  const MAXTXT = 2000, IMG_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const TABS = `<h1 class="plain">لوحة التحكم</h1><div class="atabs"><a href="admin.html">🎟️ المسابقات</a><a href="admin-bonus.html">🎯 البونص هانت</a><a href="admin-tournaments.html">⚔️ البطولات</a><a href="admin-slots.html">🎰 السلوت كول</a><a href="admin-profiles.html">👤 البروفايلات</a><a href="admin-stats.html">📊 الإحصائيات</a><a href="admin-payouts.html">💳 عناوين الاستلام</a><a href="admin-points.html">🏆 النقاط</a><a href="admin-support.html" class="on">💬 الدعم</a><a href="admin-database.html">🗄️ قاعدة البيانات</a></div>`;

  let banned = {}, me = null, all = [], cur = null, msgsRef = null, filter = "all", query = "", composing = false, pending = null, lastSend = 0;
  const imgCache = {};

  const hm = (t) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const dayKey = (t) => new Date(t).toDateString();
  const dayLbl = (t) => { const d = new Date(t), n = new Date(); const y = new Date(n - 864e5); return d.toDateString() === n.toDateString() ? "اليوم" : d.toDateString() === y.toDateString() ? "أمس" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); };
  const ago = (t) => { const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? "الآن" : s < 3600 ? Math.floor(s / 60) + (window.I18N && I18N.lang === "en" ? "m" : "د") : s < 86400 ? Math.floor(s / 3600) + (window.I18N && I18N.lang === "en" ? "h" : "س") : new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" }); };
  const unreadOf = (t) => (ADMIN ? t.unreadAdmin : t.unreadUser) === true;

  App.onUser((u) => {
    me = u;
    if (!u) {
      root.innerHTML = (ADMIN ? TABS : "") + `<div class="empty"><div>${ADMIN ? "سجّل دخولك بحساب الأدمن على كيك" : "سجّل دخولك بكيك لتفتح تذكرة دعم فني"}</div><div class="center"><button class="btn primary" id="l">تسجيل الدخول بكيك</button></div></div>`;
      document.getElementById("l").onclick = () => App.login(ADMIN ? "admin-support.html" : "support.html");
    } else if (ADMIN && !u.admin) root.innerHTML = `<div class="empty"><div>حسابك (${esc(u.name)}) مو أدمن</div></div>`;
    else start();
  });

  function start() {
    root.innerHTML = (ADMIN ? TABS : `<h1 class="plain">الدعم الفني</h1>`) + `
      <div class="sp" id="sp">
        <aside class="sp-list">
          <div class="sp-lh">${ADMIN ? `<input id="spq" class="sp-search" placeholder="ابحث بالاسم أو العنوان" autocomplete="off">` : `<button class="btn primary" id="spNew">+ تذكرة جديدة</button>`}</div>
          ${ADMIN ? `<div class="sp-f" id="spF"><button data-f="all" class="on">الكل</button><button data-f="open">مفتوحة</button><button data-f="closed">مغلقة</button></div>` : ""}
          <div class="sp-items" id="spItems"><div class="empty">جاري التحميل...</div></div>
        </aside>
        <section class="sp-chat" id="spChat"></section>
      </div>`;
    const ref = ADMIN ? db.ref("supportTickets") : db.ref("supportTickets/" + me.uid);
    ref.on("value", (s) => {
      const v = s.val() || [];
      all = [];
      if (ADMIN) Object.entries(v).forEach(([uid, ts]) => Object.entries(ts || {}).forEach(([tid, t]) => all.push({ ...t, uid, tid })));
      else Object.entries(v).forEach(([tid, t]) => all.push({ ...t, uid: me.uid, tid }));
      all.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      if (cur && !all.find((t) => t.tid === cur.tid)) { cur = null; detach(); }
      renderList(); if (!cur && !composing) renderEmpty(); else if (cur) { renderHead(); }
      markRead();
    }, () => { document.getElementById("spItems").innerHTML = `<div class="empty">ما قدرت أحمّل التذاكر</div>`; });
    if (ADMIN) {
      db.ref("bans").on("value", (b) => { banned = {}; const v = b.val() || {}; Object.keys(v).forEach((k) => { if (v[k] && v[k].active === true) banned[k] = 1; }); renderList(); renderHead(); }, () => {});
      document.getElementById("spq").oninput = (e) => { query = e.target.value.trim().toLowerCase(); renderList(); };
      document.getElementById("spF").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; filter = b.dataset.f; [...document.querySelectorAll("#spF button")].forEach((x) => x.classList.toggle("on", x === b)); renderList(); };
    } else document.getElementById("spNew").onclick = newForm;
    renderEmpty();
    setInterval(() => { if (document.getElementById("spItems")) renderList(); }, 60000);
  }

  function renderList() {
    const box = document.getElementById("spItems"); if (!box) return;
    let L = all;
    if (ADMIN) {
      if (filter !== "all") L = L.filter((t) => t.status === filter);
      if (query) L = L.filter((t) => ((t.name || "") + " " + (t.subject || "")).toLowerCase().includes(query));
    }
    if (!L.length) { box.innerHTML = `<div class="sp-none">${all.length ? "ما في نتائج" : ADMIN ? "ما في تذاكر لسا" : "ما عندك تذاكر. اضغط «تذكرة جديدة» لتبدأ"}</div>`; return; }
    box.innerHTML = L.map((t) => `<button class="sp-it ${cur && cur.tid === t.tid ? "on" : ""} ${unreadOf(t) ? "unr" : ""}" data-t="${esc(t.tid)}" data-u="${esc(t.uid)}">
      <span class="sp-av">${ADMIN ? esc((t.name || "?")[0].toUpperCase()) : "💬"}</span>
      <span class="sp-tx"><b>${esc(t.subject || "")}</b><small>${ADMIN ? (banned[t.uid] ? "🚫 مبند · " : "") + esc(t.name || "") + " · " : ""}${esc(t.last || "")}</small></span>
      <span class="sp-mt"><i>${ago(t.updatedAt || t.createdAt || Date.now())}</i>${t.status === "closed" ? `<em>مغلقة</em>` : unreadOf(t) ? `<u></u>` : ""}</span></button>`).join("");
    box.querySelectorAll(".sp-it").forEach((b) => (b.onclick = () => openT(b.dataset.u, b.dataset.t)));
  }

  function detach() { if (msgsRef) { msgsRef.off(); msgsRef = null; } }
  const chat = () => document.getElementById("spChat");

  function renderEmpty() {
    composing = false; detach(); cur = null;
    document.getElementById("sp").classList.remove("show-chat");
    chat().innerHTML = `<div class="sp-empty"><div class="sp-eic">💬</div><b>${ADMIN ? "اختر محادثة من القائمة" : "كيف نقدر نساعدك؟"}</b><small>${ADMIN ? "كل تذاكر المستخدمين بتظهر هون" : "افتح تذكرة جديدة وفريق الدعم رح يرد عليك هون"}</small>${ADMIN ? "" : `<button class="btn primary" id="spNew2">+ تذكرة جديدة</button>`}</div>`;
    const b = document.getElementById("spNew2"); if (b) b.onclick = newForm;
    renderList();
  }

  // ---------- تذكرة جديدة (مستخدم) ----------
  function newForm() {
    composing = true; detach(); cur = null; pending = null;
    document.getElementById("sp").classList.add("show-chat");
    chat().innerHTML = `<div class="sp-top"><button class="sp-back" id="spBack" aria-label="رجوع">‹</button><div class="sp-hd"><b>تذكرة جديدة</b><small>اشرح مشكلتك وبنرد عليك بأقرب وقت</small></div></div>
      <div class="sp-new">
        <label>العنوان</label><input id="nsub" maxlength="80" placeholder="مثلاً: ما وصلتني الجائزة" autocomplete="off">
        <label>الرسالة</label><textarea id="ntxt" maxlength="${MAXTXT}" rows="6" placeholder="اكتب التفاصيل هون..."></textarea>
        <div id="npv"></div>
        <div class="sp-na"><button class="btn" id="natt" type="button">📎 إرفاق صورة</button><button class="btn primary" id="nsend" type="button">إرسال التذكرة</button></div>
        <div class="sp-err" id="nerr"></div>
        <input type="file" id="nfile" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
      </div>`;
    document.getElementById("spBack").onclick = renderEmpty;
    const pv = document.getElementById("npv");
    const setImg = async (f) => { try { pending = await pack(f); pv.innerHTML = `<div class="sp-pv"><img src="${pending}" alt=""><button type="button" id="nrm" aria-label="حذف">×</button></div>`; document.getElementById("nrm").onclick = () => { pending = null; pv.innerHTML = ""; }; } catch (e) { document.getElementById("nerr").textContent = String(e); } };
    document.getElementById("natt").onclick = () => document.getElementById("nfile").click();
    document.getElementById("nfile").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) setImg(f); };
    document.getElementById("ntxt").onpaste = (e) => { const f = [...(e.clipboardData.files || [])].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); setImg(f); } };
    document.getElementById("nsend").onclick = async () => {
      const sub = document.getElementById("nsub").value.trim(), txt = document.getElementById("ntxt").value.trim(), err = document.getElementById("nerr"), btn = document.getElementById("nsend");
      err.textContent = "";
      if (!sub) return (err.textContent = "اكتب عنوان للتذكرة");
      if (!txt && !pending) return (err.textContent = "اكتب رسالة أو أرفق صورة");
      btn.disabled = true;
      try {
        const tid = db.ref("supportTickets/" + me.uid).push().key;
        await db.ref("supportTickets/" + me.uid + "/" + tid).set({ name: me.name, subject: sub.slice(0, 80), status: "open", createdAt: TS, updatedAt: TS, last: (txt || "📷 صورة").slice(0, 80), lastBy: "user", unreadAdmin: true, unreadUser: false });
        await postMsg(me.uid, tid, txt, pending, true);
        pending = null; composing = false;
        openT(me.uid, tid);
      } catch (e) { console.error(e); err.textContent = "صار خطأ، جرب مرة ثانية"; btn.disabled = false; }
    };
  }

  // ---------- محادثة ----------
  function openT(uid, tid) {
    composing = false; detach();
    const t = all.find((x) => x.tid === tid); if (!t) return;
    cur = { uid, tid };
    document.getElementById("sp").classList.add("show-chat");
    chat().innerHTML = `<div class="sp-top"><button class="sp-back" id="spBack" aria-label="رجوع">‹</button><div class="sp-hd" id="spHd"></div><div class="sp-ac" id="spAc"></div></div>
      <div class="sp-msgs" id="spMsgs"></div>
      <div class="sp-pvw" id="spPv"></div>
      <form class="sp-cmp" id="spForm" autocomplete="off">
        <button type="button" class="sp-att" id="spAtt" aria-label="إرفاق صورة" title="إرفاق صورة"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11 12.2 20.2a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.2a1.8 1.8 0 0 1-2.6-2.6l8.5-8.5"/></svg></button>
        <textarea id="spTxt" rows="1" maxlength="${MAXTXT}" placeholder="اكتب رسالتك..."></textarea>
        <button type="submit" class="sp-send" id="spSend" aria-label="إرسال"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6l.1 6.5L15 12 3.5 13.9z"/></svg></button>
        <input type="file" id="spFile" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
      </form>`;
    document.getElementById("spBack").onclick = renderEmpty;
    renderHead(); renderList();
    const box = document.getElementById("spMsgs");
    let lastDay = "", firstLoad = true;
    msgsRef = db.ref("supportMsgs/" + tid);
    msgsRef.orderByChild("at").on("child_added", (s) => {
      const m = s.val() || {}, id = s.key, t0 = m.at || Date.now();
      const near = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
      if (dayKey(t0) !== lastDay) { lastDay = dayKey(t0); box.insertAdjacentHTML("beforeend", `<div class="sp-day">${dayLbl(t0)}</div>`); }
      const mine = ADMIN ? m.by === "admin" : m.by === "user";
      const who = m.by === "admin" ? (ADMIN ? esc(m.name || "الدعم") : "فريق الدعم") : ADMIN ? esc(m.name || "") : "";
      box.insertAdjacentHTML("beforeend", `<div class="sp-m ${mine ? "me" : "ot"} ${m.by === "admin" ? "ad" : ""}" id="m-${esc(id)}">${who && !mine ? `<small class="sp-w">${who}</small>` : ""}<div class="sp-b">${m.img ? `<div class="sp-im" data-m="${esc(id)}"><span class="sp-ld"></span></div>` : ""}${m.text ? `<div class="sp-t">${esc(m.text)}</div>` : ""}<i>${hm(t0)}</i></div></div>`);
      if (m.img) loadImg(tid, id);
      if (firstLoad || near || mine) box.scrollTop = box.scrollHeight;
    });
    db.ref("supportMsgs/" + tid).limitToLast(1).once("value").then(() => { firstLoad = false; box.scrollTop = box.scrollHeight; });
    const txt = document.getElementById("spTxt"), pv = document.getElementById("spPv");
    const grow = () => { txt.style.height = "auto"; txt.style.height = Math.min(140, txt.scrollHeight) + "px"; };
    txt.oninput = grow;
    txt.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); document.getElementById("spForm").requestSubmit(); } };
    const setImg = async (f) => { try { pending = await pack(f); pv.innerHTML = `<div class="sp-pv"><img src="${pending}" alt=""><button type="button" id="spRm" aria-label="حذف">×</button></div>`; document.getElementById("spRm").onclick = () => { pending = null; pv.innerHTML = ""; }; } catch (e) { pv.innerHTML = `<div class="sp-err">${esc(String(e))}</div>`; } };
    pending = null;
    document.getElementById("spAtt").onclick = () => document.getElementById("spFile").click();
    document.getElementById("spFile").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) setImg(f); };
    txt.onpaste = (e) => { const f = [...(e.clipboardData.files || [])].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); setImg(f); } };
    document.getElementById("spForm").onsubmit = async (e) => {
      e.preventDefault();
      const v = txt.value.trim(); if (!v && !pending) return;
      if (Date.now() - lastSend < 1200) return;
      lastSend = Date.now();
      const btn = document.getElementById("spSend"); btn.disabled = true;
      try { await postMsg(uid, tid, v, pending, false); txt.value = ""; grow(); pending = null; pv.innerHTML = ""; }
      catch (er) { console.error(er); pv.innerHTML = `<div class="sp-err">ما انرسلت الرسالة، جرب مرة ثانية</div>`; }
      btn.disabled = false; txt.focus();
    };
    markRead();
  }

  function renderHead() {
    if (!cur) return;
    const t = all.find((x) => x.tid === cur.tid); if (!t) return;
    const hd = document.getElementById("spHd"), ac = document.getElementById("spAc"); if (!hd) return;
    const closed = t.status === "closed";
    hd.innerHTML = `<b>${esc(t.subject || "")}</b><small>${ADMIN ? (banned[t.uid] ? "🚫 مبند · " : "") + (/^kick_\d+$/.test(t.uid) ? `<a href="user.html?id=${esc(t.uid)}">${esc(t.name || "")}</a>` : esc(t.name || "")) + " · " : ""}<span class="sp-st ${closed ? "c" : "o"}">${closed ? "مغلقة" : "مفتوحة"}</span></small>`;
    ac.innerHTML = `<button class="btn small" id="spTg">${closed ? "إعادة فتح" : "إغلاق التذكرة"}</button>${ADMIN ? `<button class="btn small danger" id="spDel">حذف</button>` : ""}`;
    document.getElementById("spTg").onclick = () => db.ref("supportTickets/" + cur.uid + "/" + cur.tid).update({ status: closed ? "open" : "closed", closedBy: closed ? null : (ADMIN ? "admin" : "user"), updatedAt: TS }).catch(() => {});
    if (ADMIN) document.getElementById("spDel").onclick = async () => {
      if (!confirm("حذف هالتذكرة وكل رسائلها نهائياً؟")) return;
      const { uid, tid } = cur;
      try { await db.ref().update({ ["supportTickets/" + uid + "/" + tid]: null, ["supportMsgs/" + tid]: null, ["supportFiles/" + tid]: null }); } catch (e) { console.error(e); alert("ما انحذفت: " + (e && e.code ? e.code : e) + "\nتأكد إنك عملت Publish لآخر قواعد Firebase"); }
    };
  }

  // ---------- إرسال ----------
  async function postMsg(ownerUid, tid, text, img, isFirst) {
    const mk = db.ref("supportMsgs/" + tid).push().key;
    const msg = { by: ADMIN ? "admin" : "user", uid: me.uid, name: me.name, at: TS };
    if (text) msg.text = text.slice(0, MAXTXT);
    if (img) msg.img = true;
    const up = {};
    up["supportMsgs/" + tid + "/" + mk] = msg;
    if (img) up["supportFiles/" + tid + "/" + mk] = img;
    if (!isFirst) {
      const base = "supportTickets/" + ownerUid + "/" + tid + "/";
      up[base + "updatedAt"] = TS; up[base + "last"] = (text || "📷 صورة").slice(0, 80); up[base + "lastBy"] = ADMIN ? "admin" : "user";
      if (ADMIN) { up[base + "unreadUser"] = true; up[base + "unreadAdmin"] = false; } else { up[base + "unreadAdmin"] = true; up[base + "unreadUser"] = false; up[base + "status"] = "open"; up[base + "closedBy"] = null; }
    }
    await db.ref().update(up);
  }

  function markRead() {
    if (!cur) return;
    const t = all.find((x) => x.tid === cur.tid);
    if (t && unreadOf(t) && document.visibilityState !== "hidden") db.ref("supportTickets/" + cur.uid + "/" + cur.tid + (ADMIN ? "/unreadAdmin" : "/unreadUser")).set(false).catch(() => {});
  }
  document.addEventListener("visibilitychange", markRead);

  // ---------- الصور ----------
  function loadImg(tid, mid) {
    const put = (d) => { const el = document.querySelector(`#m-${CSS.escape(mid)} .sp-im`); if (!el) return; if (!d || !IMG_OK.test(d)) { el.innerHTML = `<span class="sp-ld">الصورة غير متوفرة</span>`; return; } el.innerHTML = `<img src="${d}" alt="صورة مرفقة" loading="lazy">`; el.querySelector("img").onclick = () => lightbox(d); };
    if (imgCache[mid]) return put(imgCache[mid]);
    db.ref("supportFiles/" + tid + "/" + mid).once("value").then((s) => { imgCache[mid] = s.val(); put(s.val()); }).catch(() => put(null));
  }
  function lightbox(src) {
    const o = document.createElement("div"); o.className = "sp-lb"; o.innerHTML = `<img src="${src}" alt="">`;
    o.onclick = () => o.remove(); document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { o.remove(); document.removeEventListener("keydown", k); } });
    document.body.appendChild(o);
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
          const d = c.toDataURL("image/jpeg", q);
          if (d.length < 300000) return res(d);
          s *= 0.8; q = Math.max(0.5, q - 0.06);
        }
        rej("ما قدرت أصغّر الصورة، جرب صورة ثانية");
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej("ما قدرت أقرأ الصورة"); };
      img.src = url;
    });
  }
})();
