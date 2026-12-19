(function () {
  const { db, esc } = App;
  const L = (ar, en) => window.I18N?.lang === "en" ? en : ar;
  const field = (label, value) =>
    `<div class="proof-field"><dt>${label}</dt><dd><code dir="ltr">${esc(value)}</code></dd></div>`;

  function remembered(id, proof, observe) {
    const key = "peakz.drawCommitment:" + id;
    try {
      const previous = localStorage.getItem(key);
      if (!previous && observe) localStorage.setItem(key, proof.commitment);
      return previous;
    } catch { return null; }
  }

  async function open(id, giveaway) {
    const proof = giveaway.drawProof;
    const revealed = giveaway.status === "drawn" && typeof proof.seed === "string";
    const prior = remembered(id, proof, !revealed);
    const dialog = document.createElement("dialog");
    dialog.className = "draw-proof-dialog";
    dialog.setAttribute("aria-labelledby", "drawProofTitle");
    dialog.innerHTML = `
      <header class="proof-header">
        <div class="proof-mark" data-state="pending" aria-hidden="true">•</div>
        <div><h2 id="drawProofTitle">${L("إثبات السحب", "Draw proof")}</h2><p dir="auto">${esc(giveaway.title)}</p></div>
        <button type="button" class="proof-close" aria-label="${L("إغلاق", "Close")}">×</button>
      </header>
      <div class="proof-body">
        <p class="proof-state" data-state="pending" role="status"></p>
        <dl class="proof-fields">${field(L("البصمة المنشورة قبل السحب", "Commitment published before the draw"), proof.commitment)}</dl>
        <div class="proof-output"></div>
        <div class="proof-actions">
          <button class="btn ghost small proof-copy" type="button">${L("نسخ البصمة", "Copy commitment")}</button>
          ${revealed ? `<button class="btn primary small proof-recheck" type="button">${L("إعادة التحقق", "Verify again")}</button>` : ""}
        </div>
      </div>`;
    document.body.append(dialog);
    const close = dialog.querySelector(".proof-close");
    const mark = dialog.querySelector(".proof-mark");
    const status = dialog.querySelector(".proof-state");
    const output = dialog.querySelector(".proof-output");
    const copy = dialog.querySelector(".proof-copy");
    close.onclick = () => dialog.close();
    dialog.onclick = (event) => { if (event.target === dialog) dialog.close(); };
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    dialog.showModal();

    function showState(state, message) {
      mark.dataset.state = status.dataset.state = state;
      mark.textContent = { pass: "✓", fail: "!", pending: "•" }[state];
      status.textContent = message;
    }

    let copyValue = proof.commitment;
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(copyValue);
        App.toast(L("تم النسخ", "Copied"));
      } catch { App.toast(L("تعذّر النسخ. تقدر تحدّد النص وتنسخه.", "Select and copy the value instead.")); }
    };
    if (!revealed) {
      showState("pending", proof.cancelledAt ? L("أُلغيت المسابقة بدون نتيجة.", "This giveaway was cancelled.")
        : L("السيد مخفي حتى تُعلن النتيجة.", "The seed stays hidden until the result is published."));
      return;
    }

    const again = dialog.querySelector(".proof-recheck");
    const verifyResult = async () => {
      again.disabled = true;
      showState("pending", L("جاري إعادة حساب السحب…", "Recalculating the draw…"));
      try {
        const snapshot = await db.ref("giveawayDrawParticipants/" + id).once("value");
        if (!snapshot.exists()) throw new Error("missing snapshot");
        const checked = await PeakzDraw.verify(id, giveaway, snapshot.val()?.participants || []);
        if (!dialog.open) return;
        const originalMatches = !prior || prior === proof.commitment;
        const passed = checked.ok && originalMatches;
        const message = passed ? L("تم التحقق من السيد وقائمة المشاركين والنتيجة.", "Seed, participant list and result verified.")
          : L("البيانات ما تطابق نتيجة السحب المنشورة.", "The data does not match the published draw.");
        showState(passed ? "pass" : "fail", originalMatches ? message
          : L("البصمة تغيّرت عن النسخة المحفوظة بهذا المتصفح.", "The commitment differs from the one saved in this browser."));
        copy.textContent = L("نسخ إثبات السحب", "Copy draw proof");
        copyValue = JSON.stringify({
          giveaway: id, version: proof.version, seed: proof.seed, commitment: proof.commitment,
          participantHash: proof.poolHash, winnersCount: giveaway.winnersCount, winners: giveaway.winners || {},
          order: proof.winnerOrder || [], participants: checked.list,
        }, null, 2);
        output.innerHTML = `
          <dl class="proof-fields">
            ${field(L("السيد بعد النتيجة", "Revealed seed"), proof.seed)}
            ${field(L("البصمة المحسوبة من السيد · SHA-256", "Recomputed seed hash · SHA-256"), checked.seedHash)}
            ${field(L("بصمة قائمة المشاركين", "Participant list hash"), proof.poolHash)}
          </dl>
          <section class="proof-result"><h3>${L("نتيجة إعادة الحساب", "Recomputed result")}</h3>
            ${checked.picks.length ? `<ol>${checked.picks.map((pick) => `<li><bdi>${esc(pick.name)}</bdi></li>`).join("")}</ol>`
              : `<p>${L("ما في مشاركين مؤهلين.", "No eligible participants.")}</p>`}
          </section>
          ${checked.picks.length ? `<details class="proof-detail"><summary>${L("تفاصيل الحساب · HMAC‑SHA‑256", "Calculation details · HMAC‑SHA‑256")}</summary>
            <div class="proof-rounds">${checked.picks.map((pick, round) => `
              <article><h3>${L("الفائز", "Winner")} ${round + 1} · <bdi>${esc(pick.name)}</bdi></h3>
                <dl class="proof-fields">
                  ${field(L("رسالة الحساب", "Input message"), pick.message)}
                  ${field("HMAC-SHA-256", pick.hmac)}
                  ${field(L("الرقم المقبول وموقعه في القائمة", "Accepted number and position"), `${pick.sample} < ${pick.limit} · ${round} + (${pick.sample} % ${pick.size}) = ${pick.index}`)}
                </dl>
              </article>`).join("")}</div></details>` : ""}
          <details class="proof-detail"><summary>${L("قائمة المشاركين", "Participants")} · ${checked.list.length}</summary>
            <div class="proof-names">${checked.list.map(([, name]) => `<span><bdi>${esc(name)}</bdi></span>`).join("")}</div>
          </details>`;
      } catch {
        showState("fail", L("تعذّر تحميل إثبات السحب. جرّب مرة ثانية.", "Could not load the draw proof. Try again."));
      } finally { again.disabled = false; }
    };
    again.onclick = verifyResult;
    verifyResult();
  }

  App.openDrawProof = open;
})();
