// الصفحة الرئيسية: حالة البث + روابط التواصل
(function () {
  const { C } = App;
  App.shell("home");
  const $ = (id) => document.getElementById(id);
  const url = "https://kick.com/" + C.streamerSlug;
  $("hSt").href = url; $("hKick").href = url; $("hKickPill").href = url; $("hKickTxt").textContent = "Kick.com/" + C.streamerSlug;
  if (C.discordInvite) $("hDiscord").href = C.discordInvite; else $("hDiscord").hidden = true;

  async function poll() {
    let d = null;
    try { const r = await fetch(C.workerUrl + "/channel"); if (r.ok) d = await r.json(); } catch (e) {}
    const live = !!(d && d.live), st = $("hSt");
    st.className = "st" + (live ? " live" : "");
    st.lastElementChild.textContent = !d ? "حالة البث غير متاحة" : live ? "مباشر الآن" : "أوفلاين";
  }
  poll(); setInterval(poll, 60000);


  const sections = Array.from(document.querySelectorAll(".classic > .pg"));
  const items = sections.map(section => {
    const a = document.createElement("a");
    a.href = "#" + section.id;
    $("hdots").append(a);
    return a;
  });
  function sectionNames() {
    const en = document.documentElement.lang === "en";
    const names = en ? ["Home","Offers","Leaderboard","Explore","Live events"] :
      ["الرئيسية","العروض","ليدر بورد","اختصارات الموقع","الفعاليات الجارية"];
    items.forEach((a,i) => a.setAttribute("aria-label",names[i]));
  }
  sectionNames();
  window.addEventListener("langchange", sectionNames);
  let current = -1, pending = false;
  function update() {
    pending = false;
    const anchor = innerHeight * .44;
    let next = 0;
    sections.forEach((el,i) => {
      if (!el.hidden && el.getBoundingClientRect().top <= anchor) next = i;
    });
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) next = sections.length - 1;
    if (current === next) return;
    current = next;
    items.forEach((a,i) => {
      a.classList.toggle("on",i === next);
      if (i === next) a.setAttribute("aria-current","location");
      else a.removeAttribute("aria-current");
    });
  }
  function schedule() {
    if (!pending) { pending = true; requestAnimationFrame(update); }
  }
  App.onPageVisibility(() => {
    items.forEach((a,i) => a.hidden = sections[i].hidden);
    const next = sections.slice(1).find(section => !section.hidden);
    const link = document.querySelector(".hscroll");
    link.hidden = !next;
    if (next) link.href = "#" + next.id;
    schedule();
  });
  window.addEventListener("scroll", schedule, {passive:true});
  window.addEventListener("resize", schedule);
  if ("ResizeObserver" in window) new ResizeObserver(schedule).observe(document.querySelector(".classic"));
  schedule();
})();
