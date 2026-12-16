/* Self-check for the code that protects progress and answers. Run from the project folder: node tools/selftest.js
   Loads js/app.js in node with a tiny fake browser (no dependencies) and asserts the rules below. */
const vm = require("vm"), fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// Any property of the fake document/element is another fake that can be called, set or chained.
const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => "" : k === "length" ? 0 : k === "then" ? undefined : stub), apply: () => stub, construct: () => stub, set: () => true });

// Loads the app with the given localStorage contents; returns { dbg (the debug hooks), C (curriculum), ls (the storage map) }.
function load(stored, sentences) {
  const ls = Object.assign({}, stored);
  const w = {
    history: { state: null, pushState(s) { this.state = s; }, replaceState(s) { this.state = s; } },
    document: stub, navigator: {}, console, URL, setTimeout: () => 0, Audio: function () { return stub; }, matchMedia: () => ({ matches: false }),
    getComputedStyle: () => ({ getPropertyValue: () => "250" }), location: { hash: "", hostname: "localhost" },
    localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } }
  };
  w.window = w; w.addEventListener = () => {}; w.scrollTo = () => {};
  vm.createContext(w);
  ["data/curriculum.js", "data/places.js", "data/sentences.js", "data/audio.js"].forEach((f) => vm.runInContext(read(f), w, { filename: f }));
  if (sentences) w.SENTENCES = sentences;
  vm.runInContext(read("js/app.js"), w, { filename: "js/app.js" });
  return { dbg: w.__mmutaDebug, C: w.CURRICULUM, ls, W: w };
}
const KEY = "mmuta-igbo-v1", BACKUP = KEY + "-backup";
const json = (v) => JSON.parse(JSON.stringify(v)); // vm objects -> plain objects, so deepStrictEqual works across realms
let n = 0;
const test = (name, f) => { f(); n++; console.log("ok  " + name); };

const base = load({});
const { dbg, C } = base;
let gapLines = []; // docs/SENTENCE-GAPS.md is written from the two sentence checks below
const lessons = C.sections.filter((s) => !s.reference).flatMap((s) => s.lessons);
const items = dbg.items();

test("local scripts and styles use the service worker release version", () => {
  const version = read("sw.js").match(/const CACHE_VERSION = "v(\d+)"/)[1];
  const base = new URL("https://example.org/");
  const refs = read("index.html").matchAll(/\b(?:href|src)=["']([^"']+)["']/gi);
  const assets = Array.from(refs, ([, ref]) => new URL(ref, base))
    .filter((url) => url.origin === base.origin && /\.(css|js)$/i.test(url.pathname));
  assert.ok(assets.length);
  for (const url of assets) assert.strictEqual(url.search, "?v=" + version, url.pathname);
});

test("town places cover every path unit exactly once", () => {
  const path = C.sections.filter((s) => !s.reference).map((s) => s.id);
  const mapped = json(base.W.PLACES).flatMap((p) => p.units);
  assert.deepStrictEqual(mapped.sort(), json(path).sort());
});

test("every ig is unique (progress is keyed by ig)", () => {
  assert.strictEqual(new Set(items.map((i) => i.ig)).size, items.length);
  assert.ok(!items.some((i) => i.ig.includes("|")));
});

test("old saved state (v1: completed lessons, per-lesson word keys) migrates without losing anything", () => {
  const [A, B] = lessons, a1 = A.items[0].ig, b1 = B.items[0].ig;
  const old = {
    xp: 120, streak: 3, lastActive: "2026-11-10", goal: 30,
    completed: { [A.id]: { times: 2, best: 80, date: "2026-11-01" }, "sch-verbs": { times: 1, best: 70, date: "2026-10-01" } },
    words: {
      [A.id + "|" + a1]: { s: 2, seen: 3, wrong: 1, last: "2026-11-01", due: "2026-11-03" },
      ["old-lesson|" + a1]: { s: 4, seen: 6, wrong: 0, last: "2026-11-02", due: "2026-11-09" }, // same word, moved: the stronger record wins
      [B.id + "|" + b1]: { s: 1, seen: 1, wrong: 0, last: "2026-11-01", due: "2026-11-02" }
    },
    levels: { [B.id]: { r: {}, carry: [B.id + "|" + b1] } },
    daily: { "2026-11-09": { score: 7, total: 10 } }, xpByDay: { "2026-11-09": 40 }
  };
  const S = json(load({ [KEY]: JSON.stringify(old) }).dbg.S);
  assert.strictEqual(S.xp, 120); assert.strictEqual(S.streak, 3); assert.strictEqual(S.lastActive, "2026-11-10");
  assert.deepStrictEqual(S.completed, old.completed); // retired ids stay
  assert.deepStrictEqual(S.daily, old.daily); assert.deepStrictEqual(S.xpByDay, old.xpByDay);
  ["meet", "build", "recap"].forEach((k) => assert.ok(S.levels[A.id].r[k], "level " + k + " done for the completed lesson"));
  assert.deepStrictEqual(Object.keys(S.words).sort(), [a1, b1].sort());
  assert.strictEqual(S.words[a1].s, 4); assert.strictEqual(S.words[b1].s, 1);
  assert.deepStrictEqual(S.levels[B.id].carry, [b1]);
  const again = json(load({ [KEY]: JSON.stringify(S) }).dbg.S); // migrating twice changes nothing
  assert.deepStrictEqual(again.words, S.words); assert.deepStrictEqual(again.levels, S.levels);
});

test("import / load validation rejects bad data", () => {
  const ok = { xp: 0, completed: {}, words: {} };
  assert.ok(dbg.okState(ok));
  assert.ok(dbg.okState(json(dbg.S)));
  [{}, [], null, "x", 5, { xp: 5 }, { xp: "5", completed: {}, words: {} }, { xp: NaN, completed: {}, words: {} }, { xp: 1, completed: [], words: {} },
    { xp: 1, completed: {}, words: null }, { xp: 1, completed: {}, words: { a: { s: 9 } } }, { xp: 1, completed: {}, words: { a: 5 } },
    { xp: 1, completed: {}, words: {}, goal: 0 }, { xp: 1, completed: {}, words: {}, levels: { x: { carry: [] } } },
    { xp: 1, completed: {}, words: {}, daily: { d: { score: "<b>", total: 1 } } }, { xp: 1, completed: {}, words: {}, xpByDay: { d: "<i>" } }
  ].forEach((bad) => assert.ok(!dbg.okState(bad), "should reject " + JSON.stringify(bad)));
  const r = load({ [KEY]: '{"xp":5}' }); // a damaged saved state is kept as a copy, not silently overwritten
  assert.strictEqual(r.ls[BACKUP], '{"xp":5}'); assert.strictEqual(r.dbg.S.xp, 0);
});

test("grading: alternatives and same-English items are accepted, wrong answers and a missing dot are not", () => {
  const alt = items.find((i) => i.alt && i.alt.length);
  assert.strictEqual(dbg.typedGrade(alt, alt.ig), "strict");
  assert.strictEqual(dbg.typedGrade(alt, alt.alt[0]), "strict");
  assert.strictEqual(dbg.typedGrade(alt, "zzzz qqqq"), null);
  assert.strictEqual(dbg.strictKey("àkwà"), dbg.strictKey("akwa")); // tones never count
  const dotted = items.find((i) => /[ịọụ]/.test(i.ig) && !i.alt);
  const dotless = dotted.ig.normalize("NFD").replace(/̣/g, "").normalize("NFC");
  assert.strictEqual(dbg.typedGrade(dotted, dotless), "loose"); // accepted with the "watch the dots" note
  assert.notStrictEqual(dbg.strictKey(dotted.ig), dbg.strictKey(dotless));
  const byEn = {}; items.forEach((i) => (byEn[i.en] = byEn[i.en] || []).push(i));
  const pair = Object.values(byEn).find((g) => g.length > 1 && dbg.strictKey(g[0].ig) !== dbg.strictKey(g[1].ig) && !(g[0].alt || []).includes(g[1].ig));
  assert.strictEqual(dbg.typedGrade(pair[0], pair[1].ig), "strict", "same English meaning is also right");
  const other = items.find((i) => i.en !== pair[0].en && dbg.strictKey(i.ig) !== dbg.strictKey(pair[0].ig));
  assert.strictEqual(dbg.typedGrade(pair[0], other.ig), null);
});

test("word strength rises once per day, falls on a wrong answer", () => {
  const k = items[0].ig;
  [1, 2, 3, 4].forEach(() => dbg.grade(k, true));
  assert.strictEqual(dbg.S.words[k].s, 1);
  dbg.S.words[k].last = "2000-01-01"; dbg.grade(k, true);
  assert.strictEqual(dbg.S.words[k].s, 2);
  dbg.grade(k, false);
  assert.strictEqual(dbg.S.words[k].s, 0);
});

test("every level of every lesson builds a non-empty quiz of at most 15 exercises", () => {
  let built = 0;
  lessons.concat(C.sections.filter((s) => s.reference).flatMap((s) => s.lessons)).forEach((les) => {
    dbg.levelsFor(les).forEach((key) => {
      for (let t = 0; t < 3; t++) {
        const q = dbg.buildLevel(les.id, key).filter((e) => e.type !== "card");
        assert.ok(q.length > 0 && q.length <= 15, les.id + "/" + key + " has " + q.length + " exercises");
        built++;
      }
    });
  });
  assert.ok(built > 300);
});

// Sentence rule: Recap >= 4, Meet/Build >= 2 sentence exercises (existing 3+ word items only). Where a lesson's pools hold fewer
// distinct sentences than that, it is a content gap: listed below (node tools/selftest.js --gaps also writes docs/SENTENCE-GAPS.md).
test("every level has enough sentence exercises where the existing content allows it", () => {
  const NEED = { meet: 2, build: 2, recap: 4 }, stats = { meet: [], build: [], recap: [] }, share = { meet: [], build: [], recap: [] }, gaps = [];
  const okS = (it) => dbg.isSent(it) && it.ig.split(/\s+/).length <= 8 && it._ctx.les.type !== "letters" && it._ctx.les.lessonMode !== "read";
  const unitSents = (sec) => sec.lessons.flatMap((l) => l.items).filter(okS);
  const tok = (it) => it.ig.split(/\s+/).map(dbg.strictKey).filter(Boolean);
  C.sections.filter((s) => !s.reference).forEach((sec, si, path) => {
    const prev = si ? unitSents(path[si - 1]) : [], mine = unitSents(sec);
    sec.lessons.forEach((les) => {
      if (les.type === "letters" || les.lessonMode === "read") return;
      const keys = dbg.levelsFor(les), g = dbg.groupsFor(les), gap = { id: les.id, title: les.title, unit: sec.title || sec.id, unitSents: mine.length, bad: [] };
      keys.forEach((key) => {
        if (!NEED[key]) return;
        const focus = keys.length > 1 && key === keys[0] ? g.A : les.items;
        const known = (it) => dbg.untaught(it, les) === 0; // borrowed sentences only count when every word is taught
        const pool = new Set(mine.filter((it) => it._ctx.les !== les && known(it)).concat(prev.filter(known), (les._sent || []).filter((it) => okS(it) && known(it)), focus.filter(okS))).size;
        for (let t = 0; t < 5; t++) {
          const lv = dbg.buildLevel(les.id, key), c = lv.filter((e) => dbg.isSentEx(e)).length;
          assert.ok(c >= Math.min(NEED[key], pool), les.id + "/" + key + " has " + c + " sentence exercises, pool " + pool);
          if (!t) { stats[key].push(c); share[key].push(c / lv.filter((e) => e.type !== "card").length); }
        }
        if (pool < NEED[key]) gap.bad.push(key + " (" + pool + " sentences)");
      });
      if (gap.bad.length) { gap.noSent = les.items.filter((it) => !dbg.isSent(it)).filter((it) => !items.some((o) => o !== it && dbg.isSent(o) && tok(it).every((w) => tok(o).includes(w)))).map((it) => it.ig); gaps.push(gap); }
    });
  });
  const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  Object.keys(stats).forEach((k) => console.log("    " + k + ": sentence exercises min " + Math.min(...stats[k]) + ", median " + med(stats[k]) + "; share min " + Math.round(100 * Math.min(...share[k])) + "%, median " + Math.round(100 * med(share[k])) + "%"));
  assert.ok(med(share.build) >= 0.4 && med(share.recap) >= 0.55, "sentence-led: median Build >= 40%, Recap >= 55% (was 50% / 60% before sentences had to be taught and used once per level)");
  console.log("    content gaps: " + gaps.length + " of " + stats.recap.length + " lessons cannot reach the minimum with distinct sentences");
  {
    const L = ["# Sentence gaps (to-do for the parent)", "", "**For the parent:** these lessons do not have enough existing sentences (items of 3+ words) to give every level its minimum of sentence questions (Meet 2, Build 2, Recap 4). The app uses what exists (it never uses a sentence with an untaught word). New sentences must be written and checked by you before they go in; none have been invented. Generated by `node tools/selftest.js`.", "", "A word is listed under \"no sentence anywhere\" if no sentence in the whole curriculum contains it.", ""];
    gaps.forEach((x) => L.push("## " + x.id + " - " + x.title, "- Unit: " + x.unit + " (" + x.unitSents + " sentences in the unit)", "- Levels short of the minimum: " + x.bad.join(", "), "- Words with no sentence anywhere: " + (x.noSent.length ? x.noSent.join("; ") : "none"), ""));
    gapLines = L;
  }
});

test("data/sentences.js: valid shape, 3-8 words, no ig repeated in the curriculum or in itself", () => {
  const S = base.W.SENTENCES, ids = new Set(lessons.map((l) => l.id)), seen = new Set(lessons.flatMap((l) => l.items.map((i) => i.ig))); // curriculum only: `items` also holds the SENTENCES entries
  assert.ok(S && typeof S === "object");
  Object.keys(S).forEach((id) => {
    assert.ok(ids.has(id), "unknown lesson id " + id); assert.ok(Array.isArray(S[id]));
    S[id].forEach((x) => {
      assert.ok(x && typeof x.ig === "string" && typeof x.en === "string" && x.ig.trim() && x.en.trim(), id + ": ig and en are required");
      const wc = x.ig.split(/\s+/).length; assert.ok(wc >= 3 && wc <= 8, id + ": " + x.ig + " must be 3-8 words");
      assert.ok(!seen.has(x.ig), id + ": duplicate ig " + x.ig); seen.add(x.ig);
    });
  });
  // app side: a SENTENCES item is used first and graded by ig; a duplicate of a curriculum ig and a bad entry are ignored
  const L = lessons.find((l) => l.type !== "letters" && l.lessonMode !== "read" && l.items.length > 3), mine = { ig: L.items.filter((i) => i.ig.split(/s+/).length <= 2).slice(0, 2).map((i) => i.ig).join(" ") + " m ya", en: "Zzz is a test" }; // only taught words, or the app skips it
  const t = load({}, { [L.id]: [mine, { ig: L.items[0].ig, en: "dup" }, { ig: "Bad", en: "" }] });
  assert.deepStrictEqual(json(t.dbg.findLesson(L.id).les._sent.map((i) => i.ig)), [mine.ig]);
  assert.ok([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].some(() => t.dbg.buildLevel(L.id, "recap").some((e) => e.item && e.item.ig === mine.ig)), "SENTENCES item is used in the recap");
  t.dbg.grade(mine.ig, true); assert.ok(t.dbg.S.words[mine.ig], "graded by ig");
});

// A borrowed sentence (another lesson's, or a data/sentences.js entry) may only hold words already taught at that point in the path.
const pathSecs = (() => { const by = {}; C.sections.forEach((s) => (by[s.id] = s)); const o = C.stages.flatMap((st) => st.units.map((u) => by[u]).filter(Boolean)); return o.concat(C.sections.filter((s) => !o.includes(s) && !s.reference)); })();
test("borrowed sentences contain only taught words (count must be 0); no sentence twice in a level", () => {
  let borrowed = 0, bad = 0;
  lessons.forEach((les) => dbg.levelsFor(les).forEach((key) => {
    if (les.type === "letters" || les.lessonMode === "read") return;
    for (let t = 0; t < 4; t++) dbg.buildLevel(les.id, key).forEach((e) => {
      if (!e.item || les.items.includes(e.item)) return;
      borrowed++; if (dbg.untaught(e.item, les)) { bad++; console.log("    untaught: " + les.id + "/" + key + ": " + e.item.ig); }
    });
  }));
  console.log("    borrowed items: " + borrowed + ", with untaught words: " + bad);
  assert.strictEqual(bad, 0);
  let dups = 0, total = 0; // a repeat is only kept when dropping it would leave the level under 10 exercises
  lessons.forEach((les) => dbg.levelsFor(les).forEach((key) => {
    if (les.type === "letters" || les.lessonMode === "read") return;
    const seen = new Set(); total++;
    dbg.buildLevel(les.id, key).forEach((e) => { if (e.item && dbg.isSentEx(e) && !e.prev) { if (seen.has(e.item)) dups++; seen.add(e.item); } });
  }));
  console.log("    repeated sentence slots: " + dups + " in " + total + " levels");
  assert.ok(dups <= total * 0.1, "too many repeated sentences per level");
  // data/sentences.js entries no lesson can ever use (a word untaught even at the end of the next unit) -> docs/SENTENCE-GAPS.md
  const SENT = base.W.SENTENCES, dead = []; let entries = 0;
  Object.keys(SENT).forEach((id) => SENT[id].forEach((x) => {
    entries++;
    const si = pathSecs.findIndex((s) => s.lessons.some((l) => l.id === id)), end = (pathSecs[si + 1] || pathSecs[si]).lessons.slice(-1)[0];
    if (dbg.untaught(x, dbg.findLesson(id).les) && dbg.untaught(x, end)) dead.push({ id, x, miss: x.ig.split(/\s+/).filter((w) => dbg.untaught({ ig: w }, end)) });
  }));
  console.log("    data/sentences.js entries never usable: " + dead.length + " of " + entries);
  const L = gapLines.concat(["", "# Sentences in data/sentences.js that can never be used yet", "", "**For the parent:** each entry below has at least one word that no short item (one or two words) in the curriculum teaches before the end of the next unit, so the app never shows it (a borrowed sentence may only use taught words). Either teach the missing word in a lesson, or change or remove the sentence. Nothing was changed in the Igbo. " + dead.length + " of " + entries + " entries. Generated by `node tools/selftest.js`.", ""]);
  let last = ""; dead.forEach((d) => { if (d.id !== last) { L.push("## " + d.id); last = d.id; } L.push("- " + d.x.ig + " (" + d.x.en + ") - untaught: " + d.miss.join(", ")); });
  if (process.argv.includes("--gaps")) fs.writeFileSync(path.join(ROOT, "docs", "SENTENCE-GAPS.md"), L.join("\n") + "\n");
});

test("multiple choice never offers a second right answer (tone twin, overlapping meaning, same number)", () => {
  let checked = 0;
  items.filter((i) => i._ctx.les.type !== "letters").slice(0, 400).forEach((it) => {
    for (let t = 0; t < 3; t++) ["ig", "en"].forEach((f) => dbg.distract(it, f, 3).forEach((p) => {
      checked++;
      assert.notStrictEqual(dbg.plain(p.ig), dbg.plain(it.ig), "tone twin offered: " + it.ig + " / " + p.ig);
      assert.ok(!dbg.enOverlap(it, p), "meaning overlap: " + it.en + " / " + p.en);
    }));
  });
  assert.ok(checked > 1000);
  assert.ok(dbg.enOverlap({ en: "Thank you" }, { en: "Thank you (very much)" }) && dbg.enOverlap({ en: "Thank you" }, { en: "Thank you very much" }));
  assert.ok(!dbg.enOverlap({ en: "Hello" }, { en: "Thank you" }));
  assert.strictEqual(dbg.numVal({ en: "500" }), 500); assert.strictEqual(dbg.numVal({ en: "Five hundred naira" }), 500); assert.strictEqual(dbg.numVal({ en: "Hello" }), null);
});

test("listening: wrong options are taught items that differ clearly from the answer", () => {
  let n = 0;
  items.filter((i) => dbg.okListenMc(i)).slice(0, 300).forEach((it) => {
    dbg.listenDecoys(it, 2).forEach((p) => { n++; assert.ok(p._ctx.les.items.includes(p)); assert.ok(!dbg.enOverlap(it, p)); assert.notStrictEqual(dbg.plain(p.ig), dbg.plain(it.ig)); });
  });
  assert.ok(n > 200);
});

test("a skill opens its levels in order and the banner names the level played", () => {
  const t = load({}), les = lessons.find((l) => l.type !== "letters" && l.lessonMode !== "read" && t.dbg.levelsFor(l).length === 3);
  t.dbg.startLevel(les.id, "recap"); // level 3 asked for on a fresh skill
  assert.strictEqual(t.dbg.R.level, "meet"); assert.strictEqual(t.dbg.R.levelIdx, 0);
  t.dbg.S.levels[les.id] = { r: { meet: { acc: 90, best: 90, n: 1 } }, carry: [] };
  t.dbg.startLevel(les.id, "recap"); assert.strictEqual(t.dbg.R.level, "build"); // level 2 is next
  t.dbg.startLevel(les.id, "meet"); assert.strictEqual(t.dbg.R.level, "meet"); // a finished level can be replayed
});

test("dialogue True/false: built from the dialogue's own lines, one true and one false", () => {
  const d = { roles: { A: "Ada", B: "Chike" } }, mkl = (who, ig, en) => ({ who, ig, en, item: { ig } });
  const lines = [mkl("A", "Ndewo!", "Hello!"), mkl("B", "Ndewo! Kedụ?", "Hello! How are you?"), mkl("A", "Adị m mma.", "I am fine.")];
  const tf = dbg.dlgTf(d, lines);
  assert.strictEqual(tf.length, 2);
  tf.forEach((x) => { assert.deepStrictEqual(json(x.q.options), ["True", "False"]); const l = lines[x.a]; assert.ok(x.q.prompt.includes(l.en)); assert.strictEqual(x.q.prompt.includes(d.roles[l.who]), x.q.answer === "True"); });
  assert.deepStrictEqual(json(dbg.dlgTf(d, lines.map((l) => Object.assign({}, l, { who: "A" })))), []); // one speaker: no question
});

console.log("\nall " + n + " checks passed");
