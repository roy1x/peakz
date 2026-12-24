// الأساس المشترك: Firebase + تسجيل الدخول بكيك + الشريط الجانبي
(function () {
  const C = window.CONFIG;
  firebase.initializeApp(C.firebase);
  const auth = firebase.auth();
  const db = firebase.database();

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const App = (window.App = { C, auth, db, esc, user: null, verified: null, offset: 0, listeners: [] });
  App.now = () => Date.now() + App.offset;
  db.ref(".info/serverTimeOffset").on("value", (s) => (App.offset = s.val() || 0));

  App.toast = (t) => {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = t;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  };


  /* سجل نشاط الأدمن: أي كتابة من حساب أدمن على بيانات الإدارة بتنسجّل (مين، وشو، وأي مسار). الكتابات المتكررة على نفس المسار بتتجمّع كل 30 ثانية */
  (function auditLog() {
    const R = firebase.database.Reference && firebase.database.Reference.prototype; if (!R || R.__audited) return; R.__audited = true;
    const WATCH = /^(giveaways|hunts|tournaments|levels|cosmetics|commands|timers|config|badgeCatalog|slotcalls|cleared|blocked)(\/|$)/, seen = {};
    const log = (act, ref) => {
      try {
        const u = App.user; if (!u || !u.admin) return;
        const path = ref.toString().replace(/^https?:\/\/[^/]+\/?/, "").split("?")[0]; if (!WATCH.test(path)) return;
        if (/^config\/(liveState|notifyLast|botLast|webhook|chatAuth)/.test(path)) return;
        const seg = path.split("/"), key = u.uid + "|" + seg.slice(0, 2).join("/") + "|" + act, now = Date.now();
        if (seen[key] && now - seen[key] < 30000) return; seen[key] = now;
        db.ref("audit").push({ uid: u.uid, name: u.name, act, path: seg.slice(0, 3).join("/"), at: firebase.database.ServerValue.TIMESTAMP }).catch(() => {});
      } catch (e) {}
    };
    ["set", "update", "remove"].forEach((m) => { const o = R[m]; R[m] = function () { log(m, this); return o.apply(this, arguments); }; });
    const transaction = R.transaction;
    R.transaction = function () {
      return transaction.apply(this, arguments).then((result) => {
        if (result?.committed) log("update", this);
        return result;
      });
    };
  })();

  App.login = (returnTo) => {
    const r = returnTo ? "?r=" + encodeURIComponent(returnTo) : "";
    location.href = C.workerUrl + "/login" + r;
  };
  App.logout = () => auth.signOut().then(() => location.reload());
  // تنبيه ديسكورد (للأدمن): يطلب من الـ Worker يرسل رسالة عن مسابقة/هانت/بطولة جديدة. فشله ما يأثر على الإنشاء
  App.notify = async (type, id) => {
    try {
      const t = await auth.currentUser.getIdToken();
      const r = await fetch(C.workerUrl + "/guard/notify", { method: "POST", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ type, id }) });
      return await r.json().catch(() => ({}));
    } catch (e) { return null; }
  };
  // نافذة تأكيد تسجيل الخروج
  App.confirmLogout = () => {
    if (document.getElementById("logoutModal")) return;
    const m = document.createElement("div"); m.id = "logoutModal"; m.className = "lo-modal";
    m.innerHTML = `<div class="lo-box" role="dialog" aria-modal="true"><h3>تسجيل الخروج</h3><p>هل تريد حقاً تسجيل الخروج؟</p>
      <div class="lo-btns"><button type="button" class="btn ghost" id="loNo">إلغاء</button><button type="button" class="btn danger" id="loYes">تسجيل الخروج</button></div></div>`;
    document.body.appendChild(m);
    const close = () => m.remove();
    document.getElementById("loNo").onclick = close;
    document.getElementById("loYes").onclick = () => { close(); App.logout(); };
    m.addEventListener("click", (e) => { if (e.target === m) close(); });
    document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", k); } });
  };
  document.addEventListener("click", (e) => { const m = document.getElementById("umenu"); if (m && !m.hidden && !e.target.closest(".uwrap")) { m.hidden = true; const c = document.getElementById("uchip"); if (c) c.setAttribute("aria-expanded", "false"); } });
  let userRevision = 0;
  function notifyUser() {
    userRevision++;
    App.listeners.forEach((fn) => fn(App.user));
  }
  App.onUser = (fn) => {
    App.listeners.push(fn);
    if (!App.ready) return;
    const revision = userRevision;
    queueMicrotask(() => {
      if (revision === userRevision) fn(App.user);
    });
  };
  App.scrollToLinkedEvent = (() => {
    let followedHash = "";
    return () => {
      const hash = location.hash;
      if (!hash.startsWith("#event-") || hash === followedHash) return;
      let id;
      try { id = decodeURIComponent(hash.slice(1)); } catch (e) { return; }
      const target = document.getElementById(id);
      if (!target || target.closest("[hidden]")) return;
      followedHash = hash;
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    };
  })();

  // التوكن العائد من الـ Worker يجي بالـ hash: #token=...&avatar=...
  async function consumeToken() {
    if (!location.hash.includes("token=")) return;
    const p = new URLSearchParams(location.hash.slice(1));
    const token = p.get("token");
    const avatar = p.get("avatar");
    history.replaceState(null, "", location.pathname + location.search);
    if (avatar) try { localStorage.setItem("avatar", avatar); } catch (e) {}
    if (token) {
      try { await auth.signInWithCustomToken(token); }
      catch (e) { App.toast("فشل تسجيل الدخول، حاول مرة ثانية"); console.error(e); }
    }
  }


  /* بصمة الجهاز/المتصفح: معرّف عشوائي ثابت بالمتصفح + بصمة عتاد، بتنبعث للـ Worker مرة بالجلسة لكشف الحسابات المكررة */
  async function sha256hex(s) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 32); }
  function deviceId() {
    let id = ""; try { id = localStorage.getItem("did") || (document.cookie.match(/(?:^|; )did=([a-f0-9]{32})/) || [])[1] || ""; } catch (e) {}
    if (!/^[a-f0-9]{32}$/.test(id)) id = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
    try { localStorage.setItem("did", id); } catch (e) {}
    try { document.cookie = "did=" + id + "; max-age=31536000; path=/; SameSite=Lax"; } catch (e) {}
    return id;
  }
  async function hwPrint() {
    const p = [screen.width, screen.height, screen.colorDepth, devicePixelRatio, Intl.DateTimeFormat().resolvedOptions().timeZone, (navigator.languages || []).join(","), navigator.hardwareConcurrency, navigator.deviceMemory, navigator.platform, navigator.maxTouchPoints];
    try {
      const cv = document.createElement("canvas"); cv.width = 200; cv.height = 40; const g = cv.getContext("2d");
      g.textBaseline = "top"; g.font = "16px Arial"; g.fillStyle = "#f60"; g.fillRect(10, 5, 80, 20); g.fillStyle = "#069"; g.fillText("peakz fp 😀 ƒ", 4, 12); p.push(cv.toDataURL());
      const gl = document.createElement("canvas").getContext("webgl"), ex = gl && gl.getExtension("WEBGL_debug_renderer_info");
      if (ex) p.push(gl.getParameter(ex.UNMASKED_VENDOR_WEBGL), gl.getParameter(ex.UNMASKED_RENDERER_WEBGL));
    } catch (e) {}
    return sha256hex(p.join("|"));
  }
  async function trackDevice(u) {
    try {
      const last = sessionStorage.getItem("trk") || ""; const [lu, lt] = last.split("|");
      if (lu === u.uid && Date.now() - Number(lt || 0) < 20 * 60000) return;
      const tok = await firebase.auth().currentUser.getIdToken();
      const r = await fetch(C.workerUrl + "/guard/track", { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ dev: deviceId(), fp: await hwPrint() }) });
      if (r.ok) sessionStorage.setItem("trk", u.uid + "|" + Date.now());
    } catch (e) {}
  }
  App.trackDevice = trackDevice;
  setInterval(() => { if (App.user && !App.user.admin) trackDevice(App.user); }, 5 * 60000);


  /* بوابة VPN: لو الزائر على VPN/بروكسي/Tor ما بيدخل الموقع لين يطفيه (الأدمن مستثنى، والفشل = سماح) */
  (function vpnGate() {
    if (/overlay/.test(location.pathname)) return;
    let adm = false; try { adm = JSON.parse(localStorage.getItem("lastUser") || "{}").admin === true; } catch (e) {}
    if (adm && !/[?&]vpntest=1/.test(location.search)) return;   // الأدمن مستثنى (للتجربة: أضف ?vpntest=1 للرابط)
    const show = () => {
      if (document.getElementById("vpnGate") || (App.user && App.user.admin && !/[?&]vpntest=1/.test(location.search))) return;
      const d = document.createElement("div"); d.id = "vpnGate";
      d.style.cssText = "position:fixed;inset:0;z-index:99999;background:#05070f;color:#eef3ff;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font-family:inherit";
      d.innerHTML = '<div style="max-width:420px"><h2 style="margin:10px 0">أوقف الـ VPN أو البروكسي</h2><p style="color:#9aa8c7;line-height:1.8">الموقع ما بيشتغل مع VPN أو بروكسي أو Tor. طفّيه وحدّث الصفحة عشان تدخل.</p><button class="btn primary" id="vpnRetry" style="margin-top:14px">حدّثت، جرّب مرة ثانية</button></div>';
      (document.body || document.documentElement).appendChild(d);
      document.getElementById("vpnRetry").onclick = () => { try { sessionStorage.removeItem("vpnok"); } catch (e) {} location.reload(); };
    };
    const hide = () => { const d = document.getElementById("vpnGate"); if (d) d.remove(); };
    App.hideVpnGate = hide;
    try { if (Date.now() - Number(sessionStorage.getItem("vpnok") || 0) < 5 * 60000) return; } catch (e) {}
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 5000);
    fetch(C.workerUrl + "/guard/vpn", { signal: ctl.signal }).then((r) => r.json()).then((j) => {
      if (j && j.blocked) { if (document.body) show(); else document.addEventListener("DOMContentLoaded", show); }
      else { try { sessionStorage.setItem("vpnok", String(Date.now())); } catch (e) {} }
    }).catch(() => {});
  })();

  let verRef = null;
  auth.onAuthStateChanged(async (u) => {
    if (verRef) { verRef.off(); verRef = null; }
    App.verified = null;
    if (!u) { App.user = null; try { localStorage.removeItem("lastUser"); } catch (e) {} }
    else {
      let res;
      try { res = await u.getIdTokenResult(true); } catch (e) { try { res = await u.getIdTokenResult(); } catch (e2) { res = { claims: {} }; } }   // لو انقطع النت ما نعلّق الواجهة
      let avatar = ""; try { avatar = localStorage.getItem("avatar") || ""; } catch (e) {}
      App.user = { uid: u.uid, name: res.claims.kickName || "user", admin: res.claims.admin === true, avatar };
      try { let prev = null; try { prev = JSON.parse(localStorage.getItem("lastUser") || "null"); } catch (e) {}
        const o = { name: App.user.name, admin: App.user.admin, avatar }; if (prev && prev.name === o.name && typeof prev.ver === "boolean") o.ver = prev.ver;   // نحتفظ بآخر حالة توثيق معروفة عشان ما تومض الواجهة
        localStorage.setItem("lastUser", JSON.stringify(o)); } catch (e) {}
      verRef = db.ref("verified/" + u.uid + "/ok");
      verRef.on("value", (x) => {
        App.verified = x.val() === true;
        try { const l = JSON.parse(localStorage.getItem("lastUser") || "null"); if (l && l.name === App.user.name) { l.ver = App.verified; localStorage.setItem("lastUser", JSON.stringify(l)); } } catch (e) {}
        notifyUser(); renderUserBox();
      }, () => {});
      if (!App.user.admin) trackDevice(App.user);
      db.ref("users/" + u.uid).update({ name: App.user.name, avatar, lastLogin: firebase.database.ServerValue.TIMESTAMP }).catch(() => {});
      db.ref("users/" + u.uid + "/createdAt").transaction((v) => v || Date.now()).catch(() => {});
    }
    if (App.user && App.user.admin && App.hideVpnGate && !/[?&]vpntest=1/.test(location.search)) App.hideVpnGate();
    App.ready = true; document.body.classList.add("ready");
    renderUserBox();
    notifyUser();
  });

  const ICONS = {
    gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>'
  };
  App.icon = (n) => ICONS[n] || "";

  // أيقونات خطّية بسيطة (SVG) للتنقل
  const svg = (d) => `<svg class="ni" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const NI = {
    home: svg('<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h5v-6h4v6h5V10"/>'),
    gift: svg('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v8H5v-8M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5"/>'),
    tag: svg('<path d="M4 4h8l8 8-8 8-8-8V4z"/><circle cx="8.5" cy="8.5" r="1"/>'),
    dice: svg('<rect x="2" y="10" width="12" height="12" rx="2"/><path d="m7 7 5-5a2 2 0 0 1 3 0l7 7a2 2 0 0 1 0 3l-5 5M13 7h.25M18 10h.25M5 13h.25M8 16h.25M11 19h.25" />'),
    menu: svg('<path d="M3 6h18M3 12h18M3 18h18"/>'),
    target: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
    bracket: svg('<path d="M4 5h5v5H4zM4 14h5v5H4zM15 9.5h5v5h-5zM9 7.5h2.5v9H9M11.5 12H15"/>'),
    trophy: svg('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'),
    globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
    chev: svg('<path d="m6 9 6 6 6-6"/>'),
    more: svg('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
    chat: svg('<path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5 8.6 8.6 0 0 1-3.8-.9L3 21l1.9-5.4A8.4 8.4 0 0 1 4 11.5 8.5 8.5 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5z"/>'),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    grid: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
    chart: svg('<path d="M4 4v16h16M9 16v-4m5 4V9m5 7V6"/>'),
    card: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18m-14 5h3"/>'),
    database: svg('<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>'),
    out: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'),
  };
  // الصفحات: [الرابط، الأيقونة، الاسم، المفتاح، وصف قصير]
  const PAGES = {
    home: ["index.html", "home", "الرئيسية", "home"],
    giveaways: ["giveaways.html", "gift", "المسابقات", "giveaways", "سحوبات مباشرة على البث"],
    bonus: ["bonus.html", "target", "البونص هانت", "bonus", "خمّن الربح واربح الجوائز"],
    tournaments: ["tournaments.html", "bracket", "البطولات", "tournaments", "تحدّي لاعبين بشجرة مباشرة"],
    leaderboard: ["leaderboard.html", "trophy", "ليدر بورد", "leaderboard"],
    stats: ["stats.html", "trophy", "الإحصائيات", "stats"],
    offers: ["offers.html", "tag", "العروض", "offers"],
    "rtp-levels": ["rtp-levels.html", "trophy", "مستويات المكافآت"],
    profile: ["profile.html", "user", "بروفايلي"],
    user: ["profile.html", "user", "البروفايل العام"],
    faq: ["faq.html", "chat", "الأسئلة الشائعة"],
    legal: ["legal.html", "user", "الخصوصية والشروط"],
  };
  const EVENTS = ["giveaways", "bonus", "tournaments"];
  const pageModes = { active: "مفعّلة", soon: "قريبًا", stopped: "موقوفة" };
  const visibilityRef = db.ref("config/pageVisibility");
  let pageVisibility = null, visibilityUnavailable = false;

  App.pages = PAGES;
  App.pageModes = pageModes;
  App.pageMode = (key) => pageVisibility?.[key] || "active";
  App.isPageActive = (key) => pageVisibility !== null && App.pageMode(key) === "active";
  App.isPageListed = (key) => pageVisibility !== null && App.pageMode(key) !== "stopped";
  App.onPageVisibility = (listener) => {
    const notify = () => listener(pageVisibility !== null, visibilityUnavailable);
    window.addEventListener("pagevisibilitychange", notify);
    notify();
    return () => window.removeEventListener("pagevisibilitychange", notify);
  };
  App.setPageMode = (key, mode) => {
    if (!App.user?.admin || !Object.hasOwn(PAGES, key) || !Object.hasOwn(pageModes, mode)) {
      return Promise.reject(new Error("Invalid page settings"));
    }
    return visibilityRef.child(key).set(mode);
  };

  App.syncPageLinks = (root = document) => {
    root.querySelectorAll("[data-page-link]").forEach((element) => {
      element.hidden = !App.isPageListed(element.dataset.pageLink);
    });
    root.querySelectorAll("[data-page-group]").forEach((element) => {
      element.hidden = !element.dataset.pageGroup.split(" ").some(App.isPageListed);
    });
    root.querySelectorAll("[data-page-content]").forEach((element) => {
      element.hidden = !App.isPageActive(element.dataset.pageContent);
    });
    root.querySelectorAll("[data-page-soon]").forEach((element) => {
      element.hidden = App.pageMode(element.dataset.pageSoon) !== "soon";
    });
    root.querySelectorAll(".brand").forEach((brand) => {
      if (App.isPageListed("home")) brand.href = PAGES.home[0];
      else brand.removeAttribute("href");
    });
  };

  function initPageVisibility() {
    const pathname = location.pathname.replace(/\/+$/, "").split("/").pop() || "index";
    const file = pathname.replace(/\.html$/, "") + ".html";
    const publicProfile = file === "user.html" || (file === "profile.html" && new URLSearchParams(location.search).has("id"));
    const key = publicProfile ? "user" : Object.keys(PAGES).find((id) => PAGES[id][0] === file);
    const main = key ? document.querySelector("main") : null;
    let notice, retry, heading;
    if (main) {
      main.classList.add("site-page-content");
      main.hidden = true;
      notice = document.createElement("section");
      notice.className = "page site-page-notice";
      notice.setAttribute("role", "status");
      notice.hidden = true;
      notice.innerHTML = `<div class="panel"><h1></h1><button class="btn ghost" type="button" hidden>إعادة المحاولة</button></div>`;
      main.before(notice);
      heading = notice.querySelector("h1");
      retry = notice.querySelector("button");
      retry.onclick = () => location.reload();
    }
    document.documentElement.classList.remove("page-status-loading");

    const showNotice = (text, failed = false) => {
      if (!notice) return;
      const wasHidden = main.hidden;
      notice.hidden = !text;
      main.hidden = Boolean(text);
      if (text) heading.textContent = text;
      retry.hidden = !failed;
      if (wasHidden && !text) App.scrollToLinkedEvent();
    };
    const unavailable = () => {
      if (pageVisibility !== null || visibilityUnavailable) return;
      visibilityUnavailable = true;
      showNotice("تعذّر تحميل حالة الصفحة", true);
      window.dispatchEvent(new Event("pagevisibilitychange"));
    };
    const timeout = setTimeout(unavailable, 6500);
    visibilityRef.on("value", (snapshot) => {
      clearTimeout(timeout);
      const saved = snapshot.val() || {};
      pageVisibility = Object.fromEntries(Object.keys(PAGES).map((id) => [id, Object.hasOwn(pageModes, saved[id]) ? saved[id] : "active"]));
      visibilityUnavailable = false;
      const mode = App.pageMode(key);
      showNotice(mode === "soon" ? pageModes.soon : mode === "stopped" ? "هذه الصفحة تم إيقافها بواسطة الإدارة" : "");
      App.syncPageLinks();
      window.dispatchEvent(new Event("pagevisibilitychange"));
    }, unavailable);
  }

  // ===== حركات الواجهة: إمالة المربعات + دخول تدريجي للكروت =====
  (function () {
    const rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (rm) return;
    // 1) إمالة ثلاثية الأبعاد خفيفة للمربعات (.ht) مع لمعة تتبع الماوس. بالأجهزة الي فيها ماوس بس
    if (matchMedia("(hover: hover)").matches) {
      let cur = null;
      const reset = (el) => { el.classList.remove("moving"); el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); };
      document.addEventListener("pointermove", (e) => {
        const el = e.target.closest && e.target.closest(".ht");
        if (cur && cur !== el) { reset(cur); cur = null; }
        if (!el) return;
        cur = el; el.classList.add("moving");
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.setProperty("--ry", ((x - 0.5) * 14).toFixed(2) + "deg");
        el.style.setProperty("--rx", ((0.5 - y) * 12).toFixed(2) + "deg");
        el.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); el.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      }, { passive: true });
      document.addEventListener("pointerleave", () => { if (cur) { reset(cur); cur = null; } }, true);
    }
    // 2) دخول الكروت وحدة ورا الثانية: بس لأول ثانيتين ونص من فتح الصفحة (حتى ما تتكرر الحركة مع كل تحديث بيانات)
    if (/admin|overlay/.test(location.pathname) || /(^|\/)(index(\.html)?)?$/.test(location.pathname)) return;
    const SEL = ".ticket, .gbox, .panel, .hunt, .tw, .pod, .st-card", t0 = Date.now(); let n = 0;
    const mark = (el) => { if (el.dataset.stg || el.closest(".top, .toast, .ddp, .umenu")) return; el.dataset.stg = "1"; el.style.setProperty("--d", Math.min(n++, 9) * 70 + "ms"); el.classList.add("stg"); };
    const mo = new MutationObserver((ms) => {
      if (Date.now() - t0 > 2500) return mo.disconnect();
      for (const m of ms) for (const nd of m.addedNodes) if (nd.nodeType === 1) { if (nd.matches(SEL)) mark(nd); nd.querySelectorAll && nd.querySelectorAll(SEL).forEach(mark); }
    });
    const start = () => { const m = document.querySelector("main"); if (!m) return; m.querySelectorAll(SEL).forEach(mark); mo.observe(m, { childList: true, subtree: true }); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  })();

  App.shell = function (active) {
    if (!document.documentElement.classList.contains("fx") && !/overlay/.test(location.pathname)) {
      document.documentElement.classList.add("fx");
      const bg = document.createElement("div"); bg.className = "bgfx"; bg.setAttribute("aria-hidden", "true");
      bg.innerHTML = "<i></i><i></i><i></i><canvas></canvas>"; document.body.prepend(bg);
      try {
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
          const cv = bg.querySelector("canvas"), x = cv.getContext("2d"); let W = 0, H = 0, P = [], raf = 0;
          const rs = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; P = Array.from({ length: Math.round(Math.min(40, W / 36)) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + .5, v: Math.random() * .12 + .04, a: Math.random() * .4 + .25 })); };
          const step = () => { x.clearRect(0, 0, W, H); for (const p of P) { p.y -= p.v; if (p.y < -4) { p.y = H + 4; p.x = Math.random() * W; } x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.3); x.fillStyle = "rgba(190,210,255," + p.a + ")"; x.fill(); } raf = requestAnimationFrame(step); };
          rs(); addEventListener("resize", rs); step();
          document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); if (!document.hidden) step(); });
        }
      } catch (e) {}
    }
    if (!document.getElementById("siteFoot")) {
      const f = document.createElement("footer"); f.id = "siteFoot"; f.className = "site-foot";
      f.innerHTML = `© ${new Date().getFullYear()} <b>peakz.live</b> — جميع الحقوق محفوظة<div class="site-foot-links"><a href="faq.html" data-page-link="faq">الأسئلة الشائعة</a><a href="legal.html#privacy" data-page-link="legal">سياسة الخصوصية</a><a href="legal.html#terms" data-page-link="legal">شروط الاستخدام</a></div>`;
      document.body.appendChild(f);
    }
    const link = (k) => { const [href, , label] = PAGES[k]; return `<a href="${href}" data-page-link="${k}" class="${k === active ? "active" : ""}">${label}</a>`; };
    const nav = document.getElementById("nav");
    if (nav) {
      const evOn = EVENTS.includes(active);
      nav.innerHTML = link("home") +
        `<div class="dd ${evOn ? "active" : ""}" data-page-group="${EVENTS.join(" ")}"><button type="button" class="ddb" id="ddBtn" aria-haspopup="true" aria-expanded="false">الفعاليات ${NI.chev}</button>
          <div class="ddp" id="ddPanel" hidden>${EVENTS.map((k) => { const [href, ic, label] = PAGES[k]; return `<a href="${href}" data-page-link="${k}" class="ddi ${k === active ? "active" : ""}"><span class="ddic">${NI[ic]}</span><span><b>${label}</b></span></a>`; }).join("")}</div></div>` +
        link("leaderboard") + link("stats") + link("offers");
      const btn = document.getElementById("ddBtn"), pn = document.getElementById("ddPanel");
      btn.onclick = (e) => { e.stopPropagation(); const o = pn.hidden; pn.hidden = !o; btn.setAttribute("aria-expanded", String(o)); };
      document.addEventListener("click", (e) => { if (!pn.hidden && !e.target.closest(".dd")) { pn.hidden = true; btn.setAttribute("aria-expanded", "false"); } });
    }
    // شريط سفلي بالجوال
    if (!document.getElementById("mbar")) {
      const m = document.createElement("nav"); m.id = "mbar"; m.className = "mbar";
      const mobilePages = ["home", "giveaways", "bonus", "offers", "leaderboard"];
      const mobileLink = (key) => {
        const [href, icon, label] = PAGES[key];
        const current = key === active ? ' class="active" aria-current="page"' : "";
        return `<a href="${href}" data-page-link="${key}"${current}>${NI[icon]}<span>${key === "bonus" ? "هانت" : label}</span></a>`;
      };
      const extraPages = ["tournaments", "stats"];
      m.dataset.pageGroup = [...mobilePages, ...extraPages].join(" ");
      m.innerHTML = mobilePages.map(mobileLink).join("") +
        `<div class="mbar-more" data-page-group="${extraPages.join(" ")}"><button type="button"${extraPages.includes(active) ? ' class="active"' : ""} aria-expanded="false" aria-controls="mbarMore">${NI.more}<span>المزيد</span></button>` +
        `<div id="mbarMore" class="mbar-panel" hidden>${extraPages.map(mobileLink).join("")}</div></div>`;
      document.body.appendChild(m);
      const button = m.querySelector("button");
      const panel = m.querySelector("#mbarMore");
      const setOpen = (open) => {
        panel.hidden = !open;
        button.setAttribute("aria-expanded", String(open));
      };
      button.onclick = () => setOpen(panel.hidden);
      document.addEventListener("click", (event) => {
        if (!panel.hidden && !event.target.closest(".mbar-more")) setOpen(false);
      });
      document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || panel.hidden) return;
        const focusInside = panel.contains(document.activeElement);
        setOpen(false);
        if (focusInside) button.focus();
      });
    }
    const b = document.querySelector(".brand");
    if (b) b.innerHTML = `<img class="mark" src="img/logo.png" alt=""><span>${esc(C.siteName)}</span>`;
    const te = document.querySelector(".top-end");
    if (te && window.I18N && I18N.enabled && !document.getElementById("langBtn")) {       // زر اللغة بالشريط
      const lb = document.createElement("button");
      lb.id = "langBtn"; lb.className = "langp"; lb.type = "button"; lb.setAttribute("translate", "no");
      const upd = () => { lb.innerHTML = NI.globe + `<span>${I18N.lang === "en" ? "English" : "العربية"}</span>`; lb.title = I18N.lang === "en" ? "العربية" : "English"; };
      lb.onclick = () => I18N.set(I18N.lang === "en" ? "ar" : "en"); upd();
      window.addEventListener("langchange", () => { upd(); renderUserBox(); });
      te.insertBefore(lb, te.firstChild);
    }
    renderUserBox();
    App.syncPageLinks();
    if (te && !document.getElementById("notificationScript")) {
      const script = document.createElement("script");
      script.id = "notificationScript";
      script.src = "js/notifications.js?v=site-features";
      document.head.appendChild(script);
    }
    if (!/overlay|admin-support/.test(location.pathname) && !window.__spwLoad) { window.__spwLoad = 1; const sc = document.createElement("script"); sc.src = "js/support-widget.js?v=site-features"; document.body.appendChild(sc); }
  };

  // حالة التوثيق بالشريط: قبل ما توصل القيمة الحقيقية من Firebase نعرض آخر قيمة معروفة (أو لا شيء) بدل ما نومض "غير موثّق"
  function verLabel(u) {
    let v = null;
    if (App.ready && App.verified !== null) v = App.verified;
    else { try { const l = JSON.parse(localStorage.getItem("lastUser") || "null"); if (l && l.name === u.name && typeof l.ver === "boolean") v = l.ver; } catch (e) {} }
    return v === null ? "" : v ? "موثّق" : "غير موثّق";
  }
  function renderUserBox() {
    const box = document.getElementById("userbox");
    if (!box) return;
    let u = App.user;
    if (!App.ready) {                                    // قبل ما يتأكد Firebase: نعرض آخر مستخدم محفوظ (أو لا شيء) بدل زر تسجيل الدخول
      try { u = JSON.parse(localStorage.getItem("lastUser") || "null"); } catch (e) { u = null; }
      if (!u) { box.innerHTML = ""; return; }
    }
    if (!u) { box.innerHTML = `<button class="btn primary" id="loginBtn">تسجيل الدخول بكيك</button>`; document.getElementById("loginBtn").onclick = () => App.login(location.pathname.split("/").pop() || ""); return; }
    const av = u.avatar ? `<img src="${esc(u.avatar)}" alt="">` : `<div class="av">${esc(u.name[0].toUpperCase())}</div>`;
    box.innerHTML = `<div class="uwrap">
        <button type="button" class="userchip ${verLabel(u) === "غير موثّق" ? "unv" : ""}" id="uchip" aria-haspopup="true" aria-expanded="false">${av}<div class="un"><b>${esc(u.name)}</b><small>${u.admin ? "أدمن · " : ""}${verLabel(u)}</small></div>${NI.chev}</button>
        <div class="umenu" id="umenu" hidden>
          <a href="profile.html" class="uitem" data-page-link="profile">${NI.user}<span>بروفايلي</span></a>
          <a href="#support" class="uitem" onclick="event.preventDefault();window.openSupport&&openSupport()">${NI.chat}<span>الدعم الفني</span></a>
          ${u.admin ? `<a href="admin.html" class="uitem">${NI.grid}<span>لوحة التحكم</span></a><a href="admin-pages.html" class="uitem">${NI.gear}<span>إدارة الصفحات</span></a>` : ""}
          <div class="usep"></div>
          <button type="button" class="uitem out" id="logoutBtn">${NI.out}<span>تسجيل الخروج</span></button>
        </div>
      </div>`;
    const menu = document.getElementById("umenu"), chip = document.getElementById("uchip");
    chip.onclick = (e) => { e.stopPropagation(); const open = menu.hidden; menu.hidden = !open; chip.setAttribute("aria-expanded", String(open)); };
    document.getElementById("logoutBtn").onclick = () => { menu.hidden = true; App.confirmLogout(); };
    App.syncPageLinks(box);
  }

  const adminPages = [
    ["admin.html", "gift", "المسابقات"],
    ["admin-bonus.html", "target", "البونص هانت"],
    ["admin-tournaments.html", "bracket", "البطولات"],
    ["admin-slots.html", "grid", "السلوت كول"],
    ["admin-slot-picker.html", "dice", "اختيار سلوت"],
    ["admin-profiles.html", "user", "البروفايلات"],
    ["admin-stats.html", "chart", "الإحصائيات"],
    ["admin-payouts.html", "card", "عناوين الاستلام"],
    ["admin-points.html", "trophy", "النقاط"],
    ["admin-support.html", "chat", "الدعم"],
    ["admin-database.html", "database", "قاعدة البيانات"],
    ["admin-pages.html", "gear", "إدارة الصفحات"],
  ];
  App.adminNav = (currentPage) => {
    const links = adminPages.map(([href, icon, label]) =>
      `<a href="${href}"${href === currentPage ? ' class="on" aria-current="page"' : ""}>${NI[icon]}<span>${label}</span></a>`
    );
    const activeLabel=adminPages.find(([href])=>href===currentPage)?.[2] || "لوحة التحكم";
    const toggleLabel=["admin-slot-picker.html","admin-pages.html"].includes(currentPage) ? "لوحة التحكم" : activeLabel;
    return `<aside class="pk-aside"><div class="admin-rail">
      <button type="button" id="adminNavToggle" aria-expanded="false" aria-controls="adminNavLinks">${NI.menu}<span>${toggleLabel}</span>${NI.chev}</button>
      <h2>لوحة التحكم</h2>
      <nav id="adminNavLinks" class="atabs" aria-label="التنقّل في لوحة التحكم">${links.join("")}</nav>
    </div></aside>`;
  };

  // The page scripts replace #root when data changes. Delegate to keep each new menu live.
  if (document.querySelector("main.admin-area")) {
    App.onUser(user => document.body.classList.toggle("admin-ready",user?.admin === true));
    document.addEventListener("click", e => {
      const button=e.target.closest("#adminNavToggle");
      if(button) button.setAttribute("aria-expanded",String(button.getAttribute("aria-expanded")!=="true"));
    });
    document.addEventListener("keydown", e => {
      if(e.key!=="Escape" || !e.target.closest?.(".pk-aside")) return;
      const button=document.querySelector('#adminNavToggle[aria-expanded="true"]');
      if(button){button.setAttribute("aria-expanded","false");button.focus();}
    });
  }

  // لوحة رابط أوفرلاي OBS مع زر نسخ (تُستعمل بصفحات الأدمن)
  App.manualKey = (name) => "manual_" + (String(name).trim().toLowerCase().replace(/[^a-z0-9\u0600-\u06FF_-]+/g, "") || Math.random().toString(36).slice(2, 8));
  App.addManualEntry = async (gid) => {
    const name = (prompt("اسم المشارك (اسم كيك):") || "").trim().slice(0, 40); if (!name) return;
    const key = App.manualKey(name), ref = db.ref("entries/" + gid + "/" + key);
    if ((await ref.once("value")).exists()) return App.toast("هذا الاسم مضاف أصلاً");
    await ref.set({ name, source: "manual", at: firebase.database.ServerValue.TIMESTAMP });
    App.toast("تمت إضافة " + name + " ✓");
  };
  App.overlayPanel = (file, title, hint) => {
    const url = new URL(file, location.href).href;
    return `<div class="panel"><h2>${esc(title)} — أوفرلاي OBS</h2><div class="ovl"><input readonly value="${esc(url)}" onclick="this.select()"><button class="btn primary small" data-copyurl="${esc(url)}">نسخ الرابط</button><a class="btn ghost small" href="${esc(url)}" target="_blank" rel="noopener">معاينة</a></div><div class="hint" style="margin-top:8px">${hint}</div></div>`;
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-copyurl]"); if (!b) return;
    const u = b.dataset.copyurl;
    (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => App.toast("تم نسخ الرابط ✓"), () => { const i = b.parentNode.querySelector("input"); i.select(); document.execCommand("copy"); App.toast("تم نسخ الرابط ✓"); });
  });

  initPageVisibility();
  consumeToken();
})();
