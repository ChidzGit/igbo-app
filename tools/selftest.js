/* Self-check for the code that protects progress and answers. Run from the project folder: node tools/selftest.js
   Loads js/app.js in node with a tiny fake browser (no dependencies) and asserts the rules below. */
const vm = require("vm"), fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// Any property of the fake document/element is another fake that can be called, set or chained.
const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => "" : k === "length" ? 0 : k === "then" ? undefined : stub), apply: () => stub, construct: () => stub, set: () => true });

// Loads the app with the given localStorage contents; returns { dbg (the debug hooks), C (curriculum), ls (the storage map) }.
function load(stored) {
  const ls = Object.assign({}, stored);
  const w = {
    document: stub, navigator: {}, console, URL, setTimeout: () => 0, Audio: function () { return stub; }, matchMedia: () => ({ matches: false }),
    getComputedStyle: () => ({ getPropertyValue: () => "250" }), location: { hash: "", hostname: "localhost" },
    localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } }
  };
  w.window = w; w.addEventListener = () => {}; w.scrollTo = () => {};
  vm.createContext(w);
  ["data/curriculum.js", "data/audio.js", "js/app.js"].forEach((f) => vm.runInContext(read(f), w, { filename: f }));
  return { dbg: w.__mmutaDebug, C: w.CURRICULUM, ls };
}
const KEY = "mmuta-igbo-v1", BACKUP = KEY + "-backup";
const json = (v) => JSON.parse(JSON.stringify(v)); // vm objects -> plain objects, so deepStrictEqual works across realms
let n = 0;
const test = (name, f) => { f(); n++; console.log("ok  " + name); };

const base = load({});
const { dbg, C } = base;
const lessons = C.sections.filter((s) => !s.reference).flatMap((s) => s.lessons);
const items = dbg.items();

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

console.log("\nall " + n + " checks passed");
