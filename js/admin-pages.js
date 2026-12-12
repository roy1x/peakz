(function () {
  const { esc, pages, pageModes } = App;
  const root = document.getElementById("root");
  let unsubscribe;

  App.shell("");

  function render(user) {
    if (!user?.admin) {
      unsubscribe?.();
      unsubscribe = null;
      root.innerHTML = user
        ? '<div class="empty">هذه الصفحة متاحة للإدارة فقط</div>'
        : '<div class="empty"><p>سجّل دخولك بحساب الأدمن على كيك</p><button type="button" class="btn primary">تسجيل الدخول بكيك</button></div>';
      const login = root.querySelector("button");
      if (login) login.onclick = () => App.login("admin-pages.html");
      return;
    }
    if (unsubscribe) return;

    const options = Object.entries(pageModes)
      .map(([mode, label]) => `<option value="${mode}">${esc(label)}</option>`).join("");
    root.innerHTML = `
      <div class="atabs"><a href="admin.html">لوحة التحكم</a><a class="on" href="admin-pages.html" aria-current="page">إدارة الصفحات</a></div>
      <h1 class="plain">إدارة الصفحات</h1>
      <p class="hint page-controls-hint">روابط الصفحات القادمة تظل ظاهرة. الصفحات الموقوفة تختفي من الرئيسية والتنقل. تبقى بيانات الصفحات محفوظة.</p>
      <div class="panel page-controls">
        ${Object.entries(pages).map(([key, [href, , label]]) => `
          <div class="page-control">
            <label for="page-mode-${key}">${esc(label)}</label>
            <div class="page-control-actions">
              <a class="btn ghost small" href="${esc(key === "user" ? href + "?id=" + encodeURIComponent(user.uid) : href)}" target="_blank" rel="noopener">معاينة</a>
              <select id="page-mode-${key}" data-page-mode="${key}" disabled>${options}</select>
            </div>
          </div>`).join("")}
      </div>
      <p id="page-controls-status" class="hint" role="status">جاري تحميل حالات الصفحات…</p>`;

    const status = root.querySelector("#page-controls-status");
    const selects = [...root.querySelectorAll("[data-page-mode]")];
    let ready = false;
    const saving = new Set();
    unsubscribe = App.onPageVisibility((available, unavailable) => {
      if (available && !ready) status.textContent = "";
      if (unavailable) status.textContent = "تعذّر تحميل حالة الصفحة";
      ready = available;
      selects.forEach((select) => {
        const key = select.dataset.pageMode;
        select.disabled = !ready || saving.has(key);
        if (!saving.has(key)) select.value = App.pageMode(key);
      });
    });

    selects.forEach((select) => {
      select.onchange = async () => {
        const key = select.dataset.pageMode;
        const value = select.value;
        if (!ready || saving.has(key)) return;
        saving.add(key);
        select.disabled = true;
        status.textContent = "جاري حفظ الحالة…";
        try {
          await App.setPageMode(key, value);
          status.textContent = "تم تحديث حالة الصفحة";
          App.toast(status.textContent);
        } catch (error) {
          select.value = App.pageMode(key);
          status.textContent = "تعذّر حفظ الحالة، جرّب مرة ثانية";
          App.toast(status.textContent);
        } finally {
          saving.delete(key);
          select.disabled = !ready;
        }
      };
    });
  }

  App.onUser(render);
  if (App.ready) render(App.user);
})();
