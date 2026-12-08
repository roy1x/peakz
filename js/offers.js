// شراكة DOPE: بتترسم بصفحة العروض (data-dope="full") وبالصفحة الرئيسية (data-dope="home")
(function () {
  const { esc } = App;
  const L = (ar, en) => (window.I18N && I18N.lang === "en" ? en : ar);
  const REG = "https://dope.xyz/r/PEAKZ9", PROMO = "https://dope.xyz/promotions/god-candle", TG = "https://t.me/DopeVVIP", CODE = "PEAKZ9";
  const hosts = [...document.querySelectorAll("[data-dope]")];
  if (!hosts.length) return;
  const tg = `<a class="dp-a" href="${TG}" target="_blank" rel="noopener" dir="ltr">@DopeVVIP</a>`;
  const reg = (cls) => `<a class="btn primary ${cls || ""}" href="${REG}" target="_blank" rel="noopener">${L("سجّل عبر الرابط", "Sign up with our link")}</a>`;
  const steps = () => [
    L(`سجّل حسابك من الرابط: <a class="dp-a" href="${REG}" target="_blank" rel="noopener" dir="ltr">dope.xyz/r/PEAKZ9</a>`, `Sign up from the link: <a class="dp-a" href="${REG}" target="_blank" rel="noopener" dir="ltr">dope.xyz/r/PEAKZ9</a>`),
    L("ادخل على حسابك ثم افتح تبويب <b dir=\"ltr\">Settings</b>.", "Log in to your account and open the <b>Settings</b> tab."),
    L(`تأكد من ظهور كود <b dir="ltr">${CODE}</b> تحت <b dir="ltr">REFERRAL CODE</b>.`, `Make sure the code <b>${CODE}</b> appears under <b>REFERRAL CODE</b>.`),
  ];
  const stepsHtml = () => `<ol class="dp-steps">${steps().map((s) => `<li>${s}</li>`).join("")}</ol>`;

  function full() {
    return `<div class="dp">
      <div class="dp-top">
        <div class="dp-ttl"><img class="dp-logo" src="img/logo.png" alt="PEAKZ" width="64" height="64"><div><small class="dp-k">${L("شراكة جديدة", "New partnership")}</small><h2 class="dp-t">${L("شراكة جديدة مع DOPE", "New partnership with DOPE")}</h2></div></div>
        <div class="dp-code"><small>${L("الكود", "CODE")}</small><b dir="ltr">${CODE}</b></div>
      </div>
      <div class="dp-grid">
        <div class="dp-box">
          <img class="dp-img" src="img/promo-55.png" alt="PEAKZ9" loading="lazy">
          <small class="dp-k">${L("عرض الموقع", "Site offer")}</small>
          <div class="dp-big" dir="ltr">$55</div><div class="dp-sub">${L("علينا", "On us")}</div>
          <h3>${L("حقق ويجر 1,000$ على السلوتس", "Wager $1,000 on slots")}</h3>
          <p>${L("للاعبين الجدد فقط، والعرض لفترة محدودة. المطلوب تحقيق ويجر بقيمة 1,000$ على ألعاب Slots المؤهلة، وبعد إتمام الشرط يتم استلام الـ 55$ عبر التواصل مع", "For new players only, for a limited time. Reach a $1,000 wager on eligible slot games, then claim your $55 by contacting")} ${tg} ${L("على تلغرام.", "on Telegram.")}</p>
          <a class="btn ghost small" href="${PROMO}" target="_blank" rel="noopener">${L("تفاصيل العرض", "Offer details")}</a>
        </div>
        <div class="dp-box">
          <img class="dp-img" src="img/promo-5.png" alt="PEAKZ9" loading="lazy">
          <small class="dp-k">${L("عرض بيكز", "PEAKZ offer")}</small>
          <div class="dp-big" dir="ltr">$5</div><div class="dp-sub">${L("تيب", "Tip")}</div>
          <h3>${L("إيداع 20$ + ويجر 3x", "Deposit $20 + 3x wager")}</h3>
          <p>${L("أي إيداع بقيمة 20$ أو أكثر مع تحقيق ويجر 3x لقيمة الإيداع يمنحك 5$ تيب من بيكز.", "Any deposit of $20 or more with a 3x wager of the deposit amount earns you a $5 tip from PEAKZ.")}</p>
        </div>
      </div>
      <div class="dp-how">
        <h3>${L("طريقة التسجيل والتأكد من الكود", "How to sign up and check the code")}</h3>
        ${stepsHtml()}
        <div class="dp-cta">${reg()}</div>
      </div>
    </div>`;
  }
  function home() {
    return `<div class="dp dp-home">
      <div class="dp-top dp-c">
        <div><small class="dp-k">${L("شراكة جديدة", "New partnership")}</small><h2 class="dp-t">${L("سجّل بـ DOPE واستلم عروضك", "Join DOPE and claim your offers")}</h2></div>
      </div>
      <div class="dp-hg"><div class="dp-hl">
      <img class="dp-img dp-hero" src="img/promo-code.png" alt="PEAKZ9" loading="lazy">
      <div class="dp-cta dp-cta-big">${reg("dp-reg")}</div>
      </div>
      <div class="dp-mini">
        <div class="dp-box"><div class="dp-big" dir="ltr">$55</div><h3>${L("عرض الموقع", "Site offer")}</h3><p>${L("للاعبين الجدد: ويجر 1,000$ على السلوتس.", "New players: wager $1,000 on slots.")}</p></div>
        <div class="dp-box"><div class="dp-big" dir="ltr">$5</div><h3>${L("عرض بيكز", "PEAKZ offer")}</h3><p>${L("إيداع 20$ أو أكثر مع ويجر 3x = 5$ تيب.", "Deposit $20+ with a 3x wager = $5 tip.")}</p></div>
      </div>
      </div>
      <div class="dp-how">
        <h3>${L("طريقة التسجيل", "How to sign up")}</h3>${stepsHtml()}
      </div>
      <div class="dp-cta"><a class="btn ghost" href="crowncases.html">${L("كل تفاصيل العروض", "All offer details")}</a></div>
    </div>`;
  }
  const draw = () => hosts.forEach((h) => { h.innerHTML = (h.dataset.dope === "home" ? home() : full()).replace(/(\d[\d,.]*)\$/g, "$$$1").replace(/\$\d[\d,.]*/g, '<bdi dir="ltr">$&</bdi>'); });
  draw();
  window.addEventListener("langchange", draw);
})();
