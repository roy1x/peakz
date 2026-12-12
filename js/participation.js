(function () {
  const { db, esc } = App;
  const size = 20;
  const labels = { giveaways: "المسابقات", hunts: "البونص هانت", tournaments: "البطولات" };
  const read = (path) => db.ref(path).once("value").then((snapshot) => snapshot.val());
  const open = (event) => event?.status === "open" && Number(event.endsAt) > App.now();

  async function giveaway(id, event, uid) {
    if (event.tournament) return null;
    const entry = await read(`entries/${id}/${uid}`);
    const won = Boolean(event.winners?.[uid]);
    if (!entry && !won) return null;
    const status = won ? "فزت بالسحب" : event.status !== "open" ? "انتهى السحب"
      : open(event) ? "تم تسجيل مشاركتك" : "بانتظار السحب";
    return { status, highlight: won, at: entry?.at };
  }

  async function hunt(id, event, uid) {
    const guess = await read(`huntGuesses/${id}/${uid}`);
    const winner = Object.values(event.final?.winners || {}).find((result) => result?.uid === uid);
    if (!guess && !winner) return null;
    const value = guess?.value ?? winner?.value;
    const status = winner ? "من الفائزين" : event.phase === "ended" ? "انتهى الهانت"
      : event.phase === "opening" ? "جاري التفتيح"
      : event.guessOpen === true && (!event.guessEndsAt || Number(event.guessEndsAt) > App.now()) ? "التخمين مفتوح" : "التخمين مقفول";
    return { status, highlight: Boolean(winner), at: guess?.at, value: value == null ? null : Hunt.money(value, event.currency) };
  }

  async function tournament(id, event, uid) {
    const entry = event.gid ? await read(`entries/${event.gid}/${uid}`) : null;
    const finals = event.final || {};
    const placement = ["champion", "runnerUp", "third"].findIndex((key) => finals[key]?.uid === uid);
    const rounds = Object.values(event.bracket || {});
    const selected = rounds.some((round) => Object.values(round || {}).some((match) => match?.a?.uid === uid || match?.b?.uid === uid));
    if (!entry && !selected && placement < 0) return null;
    let status;
    if (placement >= 0) status = ["المركز الأول", "المركز الثاني", "المركز الثالث"][placement];
    else if (rounds.length && !selected) status = "لم يتم اختيارك في القرعة";
    else if (event.status === "ended") status = "انتهت البطولة";
    else if (event.status === "live") status = "البطولة جارية";
    else if (event.status === "seeded") status = "تم اختيارك في القرعة";
    else {
      const registration = event.gid ? await read(`giveaways/${event.gid}`) : null;
      status = open(registration) ? "تم تسجيل مشاركتك" : "بانتظار القرعة";
    }
    return { status, highlight: placement >= 0, at: entry?.at };
  }

  const resolve = { giveaways: giveaway, hunts: hunt, tournaments: tournament };

  App.mountParticipation = (root, uid) => {
    const states = Object.fromEntries(Object.keys(labels).map((key) => [key, { rows: [], started: false, loading: false, error: false, more: true, cursor: null }]));
    let current = "giveaways";
    root.innerHTML = `
      <div class="participation-head"><h2>مشاركاتي</h2><p class="hint">تابع مشاركاتك وتخميناتك ونتائجك.</p></div>
      <div class="tabs participation-tabs" role="group" aria-label="أنواع المشاركات">
        ${Object.entries(labels).map(([key, label]) => `<button type="button" data-part="${key}" aria-pressed="false">${label}</button>`).join("")}
      </div>
      <div class="participation-list"></div>
      <p class="hint participation-status" role="status"></p>
      <button type="button" class="btn ghost small participation-more" hidden>عرض الأقدم</button>`;
    const tabs = [...root.querySelectorAll("[data-part]")];
    const list = root.querySelector(".participation-list");
    const message = root.querySelector(".participation-status");
    const more = root.querySelector(".participation-more");

    function render() {
      const state = states[current];
      const locale = window.I18N?.lang === "en" ? "en-GB" : "ar";
      const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
      const date = (at) => {
        const value = Number(at);
        return value > 0 && Number.isFinite(new Date(value).getTime())
          ? dateFormat.format(value) : "";
      };

      tabs.forEach((tab) => {
        const selected = tab.dataset.part === current;
        tab.classList.toggle("on", selected);
        tab.setAttribute("aria-pressed", String(selected));
      });
      list.innerHTML = state.rows.map((row) => {
        const when = date(row.at);
        return `<article class="participation-card">
          <div><h3 ${row.title ? 'translate="no"' : ""} dir="auto">${esc(row.title || labels[current])}</h3>${when ? `<small>${esc(when)}</small>` : ""}</div>
          <span class="badge ${row.highlight ? "open" : ""}">${row.status}</span>
          ${row.value == null ? "" : `<p class="participation-guess"><span>آخر تخمين</span><bdi dir="ltr">${esc(row.value)}</bdi></p>`}
        </article>`;
      }).join("");
      message.textContent = state.loading ? "جاري تحميل المشاركات..." : state.error ? "تعذّر تحميل المشاركات"
        : state.rows.length ? "" : state.more ? "ما في مشاركات في أحدث الفعاليات المعروضة" : "ما في مشاركات من هذا النوع";
      more.hidden = state.loading || (!state.more && !state.error);
      more.textContent = state.error ? "إعادة المحاولة" : "عرض الأقدم";
    }

    async function load(key) {
      const state = states[key];
      if (state.loading || !state.more) return;
      state.started = true;
      state.loading = true;
      state.error = false;
      render();
      try {
        let query = db.ref(key).orderByChild("createdAt");
        if (state.cursor) query = query.endBefore(state.cursor.at, state.cursor.key);
        const snapshot = await query.limitToLast(size + 1).once("value");
        const records = [];
        snapshot.forEach((child) => { records.push({ key: child.key, event: child.val() }); });
        const batch = records.reverse().slice(0, size);
        const rows = await Promise.all(batch.map(async ({ key: id, event }) => {
          if (!event || typeof event !== "object") return null;
          const result = await resolve[key](id, event, uid);
          return result ? { ...result, title: event.title, at: result.at ?? event.createdAt } : null;
        }));
        state.rows.push(...rows.filter(Boolean));
        state.more = records.length > size;
        const last = batch.at(-1);
        state.cursor = state.more ? { at: last.event?.createdAt ?? null, key: last.key } : null;
      } catch (error) {
        state.error = true;
      } finally {
        state.loading = false;
        if (current === key && root.isConnected) render();
      }
    }

    tabs.forEach((tab) => {
      tab.onclick = () => {
        current = tab.dataset.part;
        if (!states[current].started) load(current);
        else render();
      };
    });
    more.onclick = () => load(current);
    window.addEventListener("langchange", render);
    load(current);
    return () => window.removeEventListener("langchange", render);
  };
})();
