(function () {
  const hosts = document.querySelectorAll('[data-rtp]');
  if (!hosts.length) return;

  const L = (ar, en) => window.I18N?.lang === 'en' ? en : ar;
  const SITE = 'https://rtp.bet/';
  const COMPETITION_GAMES = 'https://rtp.bet/en-US/tag/lunatic-labs';
  const COMPETITION_STANDINGS = 'https://t.me/s/betrtp_official/35';
  const COMPETITION_ANNOUNCEMENT = 'https://x.com/betRTP/status/2131487227515461795?s=20';
  const WAGER_POINTS_ANNOUNCEMENT = 'https://t.me/betrtp_official/43';
  const competitionName = '<bdi dir="ltr">King of the Lab</bdi>';
  const CODE = 'PEAKZ9';
  const GUIDE = 'https://kick.com/peakz9/clips/clip_01M9RMGH3G4HRKMD4T7TQ8EMNY';
  const langParam = new URLSearchParams(location.search).get('lang');
  const pageHref = path => langParam === 'ar' || langParam === 'en' ? `${path}?lang=${window.I18N?.lang || langParam}` : path;
  const competitionEnd = '2026-12-31T23:59:00Z';
  const localDeadline = (date) => {
    const formatter = new Intl.DateTimeFormat(L('ar', 'en-GB'), {
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
      timeZoneName: 'short', numberingSystem: 'latn',
    });
    return `<time datetime="${date}"><bdi>${formatter.format(new Date(date))}</bdi></time>`;
  };
  const deadline = () => `<time datetime="${competitionEnd}">${L('31 ديسمبر 2026، الساعة', '31 December 2026 at')} <bdi dir="ltr">23:59 UTC</bdi></time>`;
  const numbers = value => new Intl.NumberFormat('en-US').format(value);
  const dollars = value => '$' + (Number.isInteger(value) ? numbers(value) : value.toFixed(2));
  const amount = value => `<bdi dir="ltr">${dollars(value)}</bdi>`;
  const allGamesPrizes = [1500, 1000, 750, 450, 300];
  const singleGamePrizes = [1000, 500, 300, 125, 75];
  const singleGames = [
    ['Glacier', 'glacier'], ['Harvest Hurlers', 'harvest'], ['Bootleggers', 'bootleggers'],
  ];
  const prizeTotal = prizes => prizes.reduce((sum, prize) => sum + prize, 0);
  const allGamesPool = prizeTotal(allGamesPrizes);
  const singleGamePool = prizeTotal(singleGamePrizes);
  const totalPool = allGamesPool + singleGames.length * singleGamePool;
  const levels = [
    ['Rookie I', '10K', 100, '5%', 20],
    ['Rookie II', '25K', 200, '8%', 20],
    ['Rookie III', '50K', 300, '10%', 20],
    ['Grinder III', '140K', 600, '12.5%', 25],
    ['High Roller III', '315K', 900, '14%', 30],
    ['Signature III', '600K', 1250, '16%', 40],
    ['Titan III', '1.1M', 2250, '19%', 50],
    ['Prestige III', '2.3M', 3450, '23%', 60],
    ['Noir III', '5.5M', 6000, '26%', 70],
    ['Elite III', '11.5M', 10500, '29%', 80],
    ['Chairman III', '25M', 20000, '32%', 90],
    ['Celestial III', '100M', 50000, '45%', 100],
    ['Sovereign', '500M', null, null, null],
  ];

  const levelLink = () => `<a class="btn ghost" href="${pageHref('rtp-levels.html')}" data-page-link="rtp-levels">${L('مستويات المكافآت', 'Reward levels')}</a>`;
  const siteLink = () => `<a class="btn primary" href="${SITE}" target="_blank" rel="noopener">${L('زيارة RTP.BET', 'Visit RTP.BET')}</a>`;
  const codeBox = () => `<div class="rtp-code">
    <label>${L('البرومو كود', 'Promo code')}<input data-rtp-code readonly value="${CODE}" dir="ltr" spellcheck="false"></label>
    <button class="btn ghost small" type="button" data-copy-rtp>${L('نسخ الكود', 'Copy code')}</button>
    <span class="rtp-copy-status" role="status"></span>
  </div>`;

  function hero(home, ended = false) {
    const tag = home ? 'h2' : 'h1';
    const title = home ? L(`بطولات ${competitionName}`, `${competitionName} tournaments`) : L('العروض', 'Offers');
    return `<section class="rtp-hero">
      <div>
        <span class="rtp-wordmark" dir="ltr">RTP<span>.BET</span></span>
        <${tag}>${title}</${tag}>
        <p>${home ? `${L('أربع بطولات لأعلى مضاعف حتى', 'Four highest-multiplier tournaments until')} ${deadline()}.`
          : `${ended ? L('انتهت بطولات أعلى مضاعف في', 'The highest-multiplier tournaments ended on')
            : L('أربع بطولات لأعلى مضاعف حتى', 'Four highest-multiplier tournaments until')} ${localDeadline(competitionEnd)}.`}</p>
        <div class="rtp-actions">${home
          ? `<a class="btn primary" href="${pageHref('offers.html')}" data-page-link="offers">${L('تفاصيل العروض', 'Offer details')}</a>`
          : siteLink()}${levelLink()}</div>
      </div>
      <div class="rtp-prize">
        <small>${L('مجموع جوائز البطولات', 'Total tournament prize pool')}</small>
        <strong>${amount(totalPool)}</strong>
        ${home ? `<small>${amount(allGamesPool)} ${L('لبطولة كل ألعاب Lunatic Labs', 'for the all-games tournament')}</small>
        <small>${amount(singleGamePool)} ${L('لكل بطولة من الثلاث الأخرى', 'for each of the three individual tournaments')}</small>` : ''}
      </div>
    </section>`;
  }

  function wagerPointsOffer() {
    return `<section class="rtp-wager" id="wager-points" aria-labelledby="wagerPointsTitle">
      <div class="rtp-wager-content">
        <h2 id="wagerPointsTitle"><bdi dir="ltr">1.5×</bdi> ${L('نقاط الرهان على ألعاب', 'Wager Points on')} <bdi dir="ltr">Lunatic Labs</bdi></h2>
        <p>${L('كل لفة على الألعاب المشمولة تحتسب لك', 'Every spin on the eligible games earns')} <bdi dir="ltr">1.5×</bdi>
          ${L('من نقاط الرهان للتقدّم إلى مستوى VIP التالي على', 'Wager Points toward your next VIP tier on')} <bdi dir="ltr">RTP.BET</bdi>.</p>
        <ul class="rtp-wager-games" aria-label="${L('الألعاب المشمولة', 'Eligible games')}">
          ${singleGames.map(([name]) => `<li><bdi dir="ltr">${name}</bdi></li>`).join('')}
        </ul>
        <p class="rtp-wager-date">${L('حتى', 'Until')} <time datetime="2026-12-31">${L('31 ديسمبر 2026', '31 December 2026')}</time>.</p>
        <p class="rtp-wager-terms">${L('للأعمار', 'Ages')} <bdi dir="ltr">18+</bdi> ${L('وفي المناطق المسموح بها فقط.', 'and permitted jurisdictions only.')}</p>
        <div class="rtp-actions"><a class="btn ghost small" href="${WAGER_POINTS_ANNOUNCEMENT}" target="_blank" rel="noopener">${L('إعلان العرض الرسمي', 'Official offer announcement')}</a></div>
      </div>
      <img loading="lazy" decoding="async" width="550" height="309" class="rtp-wager-image" src="img/offer-lunatic-wager-points.jpg" alt="${L('صورة عرض نقاط الرهان من RTP.BET وLunatic Labs', 'RTP.BET and Lunatic Labs wager points offer artwork')}" width="800" height="450" loading="lazy" decoding="async">
    </section>`;
  }

  function offers() {
    const places = L(['المركز الأول', 'المركز الثاني', 'المركز الثالث', 'المركز الرابع', 'المركز الخامس'],
      ['1st place', '2nd place', '3rd place', '4th place', '5th place']);
    const prizeList = prizes => `<ol class="rtp-prizes">${prizes.map((prize, i) => `<li><span>${places[i]}</span><strong>${amount(prize)}</strong></li>`).join('')}</ol>`;
    const tournaments = [
      [L('كل ألعاب', 'All games from') + ' <bdi dir="ltr">Lunatic Labs</bdi>', 'lunatic', allGamesPrizes],
      ...singleGames.map(([name, image]) => [`<bdi dir="ltr">${name}</bdi>`, image, singleGamePrizes]),
    ];
    const now = App.now();
    const cards = tournaments.map(([title, image, prizes]) => ({ title, image, prizes, endsAt: competitionEnd }));
    const groups = [
      [false, L('العروض المفتوحة', 'Open offers')],
      [true, L('العروض المنتهية', 'Ended offers')],
    ];
    const isEnded = (card) => Date.parse(card.endsAt) <= now;
    const tournamentCard = ({ title, image, prizes, endsAt }, ended) => `<article class="rtp-tournament rtp-tournament-${image}" data-offer-key="${image}">
      <div class="rtp-tournament-art"><img loading="lazy" src="img/offer-${image}.webp" alt="" width="408" height="546" decoding="async"></div>
      <div class="rtp-tournament-info">
        <div class="rtp-card-title"><h3>${title}</h3><span class="rtp-offer-status" data-ended="${ended}">${ended ? L('انتهى', 'Ended') : L('مفتوح', 'Open')}</span></div>
        <strong class="rtp-tournament-prize">${amount(prizeTotal(prizes))}</strong>
        <p class="rtp-tournament-deadline">${localDeadline(endsAt)}</p>
        <details class="rtp-tournament-details">
          <summary>${L('تفاصيل البطولة', 'Tournament details')}</summary>
          <div class="rtp-tournament-expanded">
            ${prizeList(prizes)}
            <div class="rtp-actions">
              <a href="#competition">${L('شروط المشاركة', 'Entry rules')}</a>
              ${image === 'lunatic' ? `<a href="${COMPETITION_STANDINGS}" target="_blank" rel="noopener">${L('ترتيب كل الألعاب', 'All-games standings')}</a>` : ''}
            </div>
          </div>
        </details>
      </div>
    </article>`;
    return `${hero(false, cards.every(isEnded))}
      <section class="rtp-tournaments" aria-labelledby="rtpTournamentTitle">
        <h2 id="rtpTournamentTitle">${L(`بطولات ${competitionName}`, `${competitionName} tournaments`)}</h2>
        ${groups.map(([ended, label]) => {
          const matches = cards.filter((card) => isEnded(card) === ended);
          if (!matches.length) return '';
          return `<section class="rtp-offer-group" data-offer-group="${ended ? 'ended' : 'open'}" aria-label="${label}">
            <h3>${label}</h3><div class="rtp-tournament-grid">${matches.map((card) => tournamentCard(card, ended)).join('')}</div></section>`;
        }).join('')}
      </section>
      ${wagerPointsOffer()}
      <div class="rtp-grid rtp-rules-grid">
        <section class="panel rtp-panel" id="competition">
          <h3>${L('طريقة المشاركة', 'How to enter')}</h3>
          <ol class="rtp-rules">
            <li>${L('تُحتسب الجولات على ألعاب Lunatic Labs في RTP.BET إذا تمت قبل الموعد المحدّد.', 'Rounds in Lunatic Labs games on RTP.BET qualify if played before the deadline.')}</li>
            <li>${L('الحد الأدنى للرهان الأساسي في الجولة المؤهلة', 'Minimum base bet per qualifying round')} ${amount(0.2)}.</li>
            <li>${L('كلما كان مضاعف الفوز أعلى، كان ترتيبك أعلى.', 'The higher your win multiplier, the higher you rank.')}</li>
            <li>${L('تقدر تتأهل لأكثر من لوحة ترتيب. الجولة نفسها ممكن تُحسب لترتيب لعبتها وترتيب كل الألعاب.', 'You can qualify for more than one leaderboard. The same round can count toward both its game leaderboard and the all-games leaderboard.')}</li>
            <li>${L('أول خمسة في كل لوحة ترتيب يربحون. تُضاف الجوائز بعملة', 'The top five on each leaderboard win. Prizes are credited in')} <bdi dir="ltr">$RTPBET</bdi> ${L('إلى حسابات الفائزين على RTP.BET.', 'to the winners’ RTP.BET accounts.')}</li>
          </ol>
          <div class="rtp-actions">
            <a class="btn primary" href="${COMPETITION_GAMES}" target="_blank" rel="noopener">${L('عرض ألعاب المسابقة', 'View competition games')}</a>
            <a class="btn ghost" href="${COMPETITION_STANDINGS}" target="_blank" rel="noopener">${L('ترتيب كل الألعاب', 'All-games standings')}</a>
            <a class="btn ghost" href="${COMPETITION_ANNOUNCEMENT}" target="_blank" rel="noopener">${L('الإعلان الرسمي على X', 'Official announcement on X')}</a>
          </div>
          <p class="rtp-note">${L('تخضع المسابقة لشروط الموقع.', 'The competition is subject to the site’s terms.')}</p>
        </section>
      </div>
      <div class="rtp-grid rtp-grid-even">
        <section class="panel rtp-panel">
          <h2>${L('مكافآت المستويات', 'Level rewards')}</h2>
          <p>${L('تعادل مكافآت المستويات ثلاثة أضعاف مكافآت المواقع الأخرى.', 'Level rewards are three times those on other sites.')}</p>
          <dl class="rtp-metrics">
            <div><dt>${L('مكافأة أول مستوى', 'First-level reward')}</dt><dd>${amount(100)}</dd></div>
            <div><dt>${L('الويجر المطلوب لأول مستوى', 'Wager required for the first level')}</dt><dd>${amount(10000)}</dd></div>
          </dl>
          <p>${L('تُحتسب جميع الألعاب بنسبة 100% ضمن الويجر.', 'All games count 100% toward the wager.')}</p>
          <div class="rtp-actions">${levelLink()}</div>
        </section>
        <section class="panel rtp-panel" id="registration">
          <h2>${L('التسجيل بالكود', 'Signing up with the code')}</h2>
          <p>${L('انتقلنا رسميًا إلى RTP.BET. سجّل يدويًا باستخدام بريدك الإلكتروني لإدخال الكود. التسجيل السريع عبر Google لا يربط الكود بحسابك.', 'We’ve officially moved to RTP.BET. Sign up manually with your email to enter the code. Quick sign-up with Google does not link it to your account.')}</p>
          ${codeBox()}
          <div class="rtp-actions">${siteLink()}<a class="btn ghost" href="${GUIDE}" target="_blank" rel="noopener">${L('فيديو طريقة التسجيل', 'Sign-up video')}</a></div>
        </section>
      </div>`;
  }

  function levelTable() {
    const columns = L(['المستوى', 'النقاط', 'إجمالي المكافآت', 'الكاش باك حتى', 'لفات مجانية أسبوعيًا'],
      ['Level', 'Points', 'Total rewards', 'Cashback up to', 'Weekly free spins']);
    const missing = `<span aria-label="${L('غير مذكور', 'Not listed')}">—</span>`;
    return `<section class="rtp-hero rtp-level-hero">
        <div><span class="rtp-wordmark" dir="ltr">RTP<span>.BET</span></span><h1>${L('مستويات المكافآت', 'Reward levels')}</h1>
        <div class="rtp-actions"><a class="btn ghost" href="${pageHref('offers.html')}" data-page-link="offers">${L('العودة إلى العروض', 'Back to offers')}</a></div></div>
      </section>
      <section class="panel rtp-panel rtp-level-panel">
        <table class="rtp-table" role="table" aria-label="${L('جدول مستويات RTP.BET', 'RTP.BET reward levels table')}">
          <thead role="rowgroup"><tr role="row">${columns.map(title => `<th scope="col" role="columnheader">${title}</th>`).join('')}</tr></thead>
          <tbody role="rowgroup">${levels.map(([name, points, reward, cashback, spins]) => {
            const values = [points, reward === null ? missing : dollars(reward), cashback ?? missing, spins ?? missing];
            return `<tr role="row"><th scope="row" role="rowheader"><bdi dir="ltr">${name}</bdi></th>${values.map((value, i) => `<td role="cell"><span class="rtp-cell-label" aria-hidden="true">${columns[i + 1]}</span><bdi dir="ltr">${value}</bdi></td>`).join('')}</tr>`;
          }).join('')}</tbody>
        </table>
        <p class="rtp-note">${L('الشرطة تعني أن القيمة غير مذكورة في الإعلان.', 'A dash means the value was not listed in the announcement.')}</p>
      </section>`;
  }

  for (const host of hosts) {
    host.addEventListener('click', async event => {
      if (!event.target.closest('[data-copy-rtp]')) return;
      const code = host.querySelector('[data-rtp-code]');
      const status = host.querySelector('.rtp-copy-status');
      try {
        await navigator.clipboard.writeText(code.value);
        status.textContent = L('تم نسخ الكود.', 'Code copied.');
      } catch {
        code.focus();
        code.select();
        status.textContent = L('الكود محدد. استخدم أمر النسخ.', 'Code selected. Use your copy command.');
      }
    });
  }
  const views = { home: () => hero(true), offers, levels: levelTable };
  function render() {
    for (const host of hosts) {
      host.innerHTML = views[host.dataset.rtp]();
      App.syncPageLinks(host);
    }
  }
  render();
  window.addEventListener('langchange', render);
  const offersHost = Array.from(hosts).find((host) => host.dataset.rtp === 'offers');
  if (offersHost) {
    const end = Date.parse(competitionEnd);
    const syncDeadline = () => {
      const remaining = end - App.now();
      if (remaining <= 0) {
        if (offersHost.querySelector('[data-offer-group="open"]')) {
          const expanded = [...offersHost.querySelectorAll('details[open]')].map((details) => details.closest('.rtp-tournament').dataset.offerKey);
          render();
          for (const key of expanded) {
            const details = offersHost.querySelector(`[data-offer-key="${key}"] details`);
            if (details) details.open = true;
          }
        }
        return;
      }
      setTimeout(syncDeadline, Math.min(60_000, remaining));
    };
    setTimeout(syncDeadline, 0);
  }
})();
