// Versioned, public verifier shared with the Worker.
(function (root) {
  const VERSION = 1;
  const enc = new TextEncoder();
  const space = 2 ** 32;
  const hex = (data) => Array.from(new Uint8Array(data), (n) => n.toString(16).padStart(2, "0")).join("");
  const validSeed = (seed) => typeof seed === "string" && /^[a-f0-9]{64}$/.test(seed);
  const bytes = (seed) => {
    if (!validSeed(seed)) throw new Error("invalid seed");
    return Uint8Array.from(seed.match(/../g), (part) => parseInt(part, 16));
  };
  const digest = async (input) => hex(await crypto.subtle.digest("SHA-256", input));
  const commitment = (seed) => digest(bytes(seed));
  const poolHash = (participants) => digest(enc.encode(JSON.stringify(participants)));

  function canonical(participants) {
    if (!Array.isArray(participants)) throw new Error("invalid participant list");
    const uids = new Set();
    const list = participants.map((pair) => {
      if (!Array.isArray(pair) || pair.length !== 2 || pair.some((value) => typeof value !== "string" || !value) ||
          uids.has(pair[0])) throw new Error("invalid participant");
      uids.add(pair[0]);
      return [pair[0], pair[1]];
    });
    return list.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  }

  async function select(seed, id, hash, participants, count) {
    if (!Number.isSafeInteger(count) || count < 1) throw new Error("invalid winner count");
    const key = await crypto.subtle.importKey("raw", bytes(seed), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const pool = participants.slice(), picks = [];
    const rounds = Math.min(count, pool.length);
    for (let round = 0; round < rounds; round++) {
      const size = pool.length - round, limit = Math.floor(space / size) * size;
      let attempt = 0, sample, hashBytes, message;
      do {
        message = JSON.stringify(["PEAKZ/DRAW/1", id, hash, round, attempt++]);
        hashBytes = await crypto.subtle.sign("HMAC", key, enc.encode(message));
        sample = new DataView(hashBytes).getUint32(0);
      } while (sample >= limit);
      const index = round + sample % size;
      [pool[round], pool[index]] = [pool[index], pool[round]];
      picks.push({ uid: pool[round][0], name: pool[round][1], message, hmac: hex(hashBytes), sample, size, limit, index });
    }
    return picks;
  }

  async function verify(id, giveaway, participants) {
    const proof = giveaway.drawProof;
    if (giveaway.status !== "drawn" || proof?.version !== VERSION || !validSeed(proof.seed)) throw new Error("unavailable proof");
    const list = canonical(participants);
    const [seedHash, hash] = await Promise.all([commitment(proof.seed), poolHash(list)]);
    const picks = await select(proof.seed, id, hash, list, giveaway.winnersCount);
    const winners = giveaway.winners || {};
    const seedMatches = seedHash === proof.commitment;
    const poolMatches = hash === proof.poolHash && giveaway.entriesCount === list.length;
    const winnersMatch = Object.keys(winners).length === picks.length &&
      JSON.stringify(picks.map((pick) => pick.uid)) === JSON.stringify(proof.winnerOrder || []) &&
      picks.every(({ uid, name }) => Object.hasOwn(winners, uid) && winners[uid].name === name);
    return { ok: seedMatches && poolMatches && winnersMatch, seedMatches, poolMatches, winnersMatch, seedHash, hash, list, picks };
  }

  root.PeakzDraw = Object.freeze({
    VERSION, commitment, poolHash, canonical, select, verify,
    seed: () => hex(crypto.getRandomValues(new Uint8Array(32))),
  });
})(globalThis);
