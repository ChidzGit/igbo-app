/* Self-check for the code that protects progress and answers. Run from the project folder: node tools/selftest.js
   Loads js/app.js in node with a tiny fake browser (no dependencies) and asserts the rules below. */
const vm = require("vm"), fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// Any property of the fake document/element is another fake that can be called, set or chained.
const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => "" : k === "length" ? 0 : k === "then" ? undefined : stub), apply: () => stub, construct: () => stub, set: () => true });

// Loads the app with the given localStorage contents; returns { dbg (the debug hooks), C (curriculum), ls (the storage map) }.
function load(stored, sentences, opts) {
  opts = opts || {};
  const ls = opts.sharedLs || Object.assign({}, stored);
  const listeners = {}, toasts = [];
  const docStub = new Proxy(stub, {
    get(t, k) {
      if (k === "createElement") return () => {
        const el = { setAttribute() {}, remove() {}, className: "", _text: "" };
        Object.defineProperty(el, "textContent", { get: () => el._text, set: (v) => { el._text = String(v); toasts.push(el._text); } });
        return el;
      };
      if (k === "addEventListener") return (ev, fn) => { (listeners["doc:" + ev] = listeners["doc:" + ev] || []).push(fn); };
      if (k === "hidden") return false;
      if (k === "getElementById" && opts.app) return (id) => (id === "app" ? opts.app : stub);
      if (k === "baseURI") return "https://example.org/";
      return stub[k];
    }
  });
  const w = {
    history: { state: null, pushState(s) { this.state = s; }, replaceState(s) { this.state = s; } },
    document: docStub, navigator: {}, console, URL, setTimeout: () => 0, clearTimeout() {}, Audio: function () { return stub; }, matchMedia: () => ({ matches: false }),
    getComputedStyle: () => ({ getPropertyValue: () => "250" }), location: { hash: "", hostname: "localhost" },
    localStorage: {
      getItem: (k) => (k in ls ? ls[k] : null),
      setItem: (k, v) => { if (opts.failSet && opts.failSet(k, String(v))) throw new Error("QuotaExceededError"); ls[k] = String(v); },
      removeItem: (k) => { delete ls[k]; }
    }
  };
  if (opts.env) Object.assign(w, opts.env);
  if (opts.now) {
    const RealDate = Date, fixed = new RealDate(opts.now).valueOf();
    w.Date = class FakeDate extends RealDate {
      constructor(...a) { super(...(a.length ? a : [fixed])); }
      static now() { return fixed; }
    };
  }
  w.window = w; w.addEventListener = (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); }; w.scrollTo = () => {};
  vm.createContext(w);
  ["data/curriculum.js", "data/places.js", "data/sentences.js", "data/audio.js"].forEach((f) => vm.runInContext(read(f), w, { filename: f }));
  if (sentences) w.SENTENCES = sentences;
  vm.runInContext(read("js/app.js"), w, { filename: "js/app.js" });
  const emit = (ev, e) => (listeners[ev] || []).forEach((fn) => fn(e));
  return { dbg: w.__mmutaDebug, C: w.CURRICULUM, ls, W: w, toasts, emit };
}

// A clock, an audio element and a page that the Listen and speak checks drive by hand. Every clip lasts 1 second.
function stage(stored, opts) {
  let now = 0, id = 0;
  const timers = new Map(), log = [], audio = {}, page = {};
  const node = (key) => page[key] || (page[key] = { innerHTML: "", textContent: "", dataset: {}, style: {}, isConnected: true, setAttribute() {}, insertAdjacentHTML() {}, focus() {}, classList: { add() {}, remove() {} },
    querySelector: (q) => (q === "footer input" ? null : node(q)), querySelectorAll: () => [] });
  const setTimeout = (fn, ms) => { timers.set(++id, { fn, at: now + (ms || 0) }); return id; };
  const clearTimeout = (t) => { timers.delete(t); };
  const player = { paused: true, ended: false, src: "", currentTime: 0, setAttribute() {}, removeAttribute() { this.src = ""; }, load() {}, on: {},
    addEventListener(e, f) { this.on[e] = f; },
    play() { this.paused = this.ended = false; log.push({ at: now, play: this.src }); if (audio.block) return { catch: (f) => f({ name: "NotAllowedError" }) }; clearTimeout(this.t); if (!audio.hang) this.t = setTimeout(() => this.finish(), 1000); },
    pause() { clearTimeout(this.t); this.paused = true; },
    finish() { this.paused = this.ended = true; this.on.ended(); } };
  const env = { setTimeout, clearTimeout, performance: { now: () => now }, Audio: function () { return player; }, AbortController,
    history: { state: null, pushState(s) { this.state = s; }, replaceState(s) { this.state = s; }, back() {} } };
  const t = load(stored, null, Object.assign({ env, app: node("app") }, opts));
  const run = (ms) => { // run the timers that fall due in the next ms
    for (const end = now + ms; ;) {
      const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) { now = end; return; }
      now = next[1].at; timers.delete(next[0]); next[1].fn();
    }
  };
  const begin = (sec, plan) => { // skip the recording check: it needs the network
    t.W.fetch = () => new Promise(() => {});
    t.dbg.startListen(sec); Object.assign(t.dbg.R, plan || {}, { ready: true }); run(1000); tap("begin");
  };
  const tap = (act) => t.dbg.listenAct({ target: { closest: () => ({ dataset: { act } }) } });
  return Object.assign(t, { run, begin, tap, log, audio, player, page, timers, now: () => now });
}
const KEY = "mmuta-igbo-v1", BACKUP = KEY + "-backup", CORRUPT = KEY + "-corrupt";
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

test("the service worker keeps clips saved before the volume change", () => {
  const on = {}, gone = [];
  const now = (v) => ({ then: (f) => now(f(v)) }); // runs callbacks at once, so this check stays synchronous
  const caches = { keys: () => now(["mmuta-igbo-v1", "mmuta-igbo-audio", "mmuta-igbo-fonts"]), delete: (k) => gone.push(k) };
  vm.runInNewContext(read("sw.js"), { self: { addEventListener: (e, f) => { on[e] = f; }, clients: { claim() {} } }, caches, Promise: { all: (x) => x } });
  on.activate({ waitUntil() {} });
  assert.deepStrictEqual(gone, ["mmuta-igbo-v1"]);
});

test("a Wikimedia clip says the word it is saved under", () => {
  const fold = (s) => s.normalize("NFD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "").replace(/(.)\1+/gu, "$1");
  const W = {}; vm.runInNewContext(read("data/audio.js"), { window: W });
  const clips = Object.entries(W.AUDIO).filter(([, a]) => a.source.includes("commons.wikimedia.org"));
  assert.ok(clips.length > 300);
  for (const [ig, a] of clips) assert.strictEqual(fold(decodeURIComponent(a.source).match(/\(ibo\)-[^-]+-(.+)\.\w+$/)[1]), fold(ig), ig);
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
  const r = load({ [KEY]: '{"xp":5}' }); // a damaged saved state is kept under its own key, not over a backup
  assert.strictEqual(r.ls[CORRUPT], '{"xp":5}'); assert.strictEqual(r.ls[BACKUP], undefined); assert.strictEqual(r.dbg.S.xp, 0);
});

test("normal and old-format profiles load and save with nothing lost", () => {
  const [A, B] = lessons, a1 = A.items[0].ig, b1 = B.items[0].ig;
  const normal = {
    xp: 340, streak: 7, lastActive: "2026-12-15", goal: 50, seenVersion: C.version,
    speakOn: false, speakAuto: false, autoAudio: false,
    completed: { [A.id]: { times: 2, best: 95, date: "2026-12-14" } },
    levels: { [A.id]: { r: { meet: { acc: 95, best: 95, n: 2, date: "2026-12-14" } }, carry: [a1] } },
    nodes: { "pr:greetings:1": { n: 1, best: 90, date: "2026-12-15" } },
    words: { [a1]: { s: 4, seen: 8, wrong: 1, last: "2026-12-15", due: "2026-12-22" } },
    daily: { "2026-12-15": { score: 9, total: 10 } }, xpByDay: { "2026-12-15": 60 }
  };
  const r1 = load({ [KEY]: JSON.stringify(normal) });
  assert.strictEqual(r1.dbg.save(), true);
  assert.deepStrictEqual(JSON.parse(r1.ls[KEY]), normal);
  const old = {
    xp: 85, streak: 2, lastActive: "2026-11-10", goal: 20,
    completed: { [A.id]: { times: 1, best: 80, date: "2026-11-01" }, "retired-id": { times: 1, best: 70, date: "2026-10-01" } },
    words: { [A.id + "|" + a1]: { s: 3, seen: 4, wrong: 0, last: "2026-11-01", due: "2026-11-05" }, [B.id + "|" + b1]: { s: 1, seen: 1, wrong: 0, last: "2026-11-01", due: "2026-11-02" } },
    levels: { [B.id]: { r: {}, carry: [B.id + "|" + b1] } },
    daily: { "2026-11-09": { score: 8, total: 10 } }, xpByDay: { "2026-11-09": 30 }
  };
  const r2 = load({ [KEY]: JSON.stringify(old) });
  assert.strictEqual(r2.dbg.save(), true);
  const savedOld = JSON.parse(r2.ls[KEY]);
  assert.strictEqual(savedOld.xp, 85); assert.strictEqual(savedOld.streak, 2);
  assert.deepStrictEqual(savedOld.completed, old.completed);
  assert.deepStrictEqual(savedOld.daily, old.daily); assert.deepStrictEqual(savedOld.xpByDay, old.xpByDay);
  assert.strictEqual(savedOld.words[a1].s, 3); assert.strictEqual(savedOld.words[b1].s, 1);
  assert.deepStrictEqual(savedOld.levels[B.id].carry, [b1]);
});

test("KPR-1: two tabs stay in sync, asleep tab catches up, in-progress lesson still counts", () => {
  const [A, B] = lessons;
  const seed = { xp: 50, streak: 1, lastActive: "2026-12-16", completed: {}, levels: {}, nodes: {}, words: {}, daily: {}, xpByDay: { "2026-12-16": 50 }, goal: 30, seenVersion: null, speakOn: true, speakAuto: true, autoAudio: true };
  const shared = { [KEY]: JSON.stringify(seed) };
  const tabA = load(null, null, { sharedLs: shared });
  const tabB = load(null, null, { sharedLs: shared });
  // Tab A saves newer progress; storage event updates Tab B immediately
  tabA.dbg.save(() => { tabA.dbg.S.xp += 10; tabA.dbg.S.completed[A.id] = { times: 1, best: 100, date: "2026-12-16" }; });
  tabB.emit("storage", { key: KEY, newValue: shared[KEY] });
  assert.strictEqual(tabB.dbg.S.xp, 60);
  assert.ok(tabB.dbg.S.completed[A.id]);
  // Tab B is asleep (no storage event) while Tab A saves again; Tab B catches up before saving a setting
  tabA.dbg.save(() => { tabA.dbg.S.xp += 15; tabA.dbg.S.nodes["n1"] = { n: 1, best: 100, date: "2026-12-16" }; });
  tabB.dbg.save(() => { tabB.dbg.S.autoAudio = false; });
  const afterSetting = JSON.parse(shared[KEY]);
  assert.strictEqual(afterSetting.xp, 75);
  assert.ok(afterSetting.nodes.n1);
  assert.strictEqual(afterSetting.autoAudio, false);
  // Tab B starts a lesson, Tab A saves while Tab B is asleep, Tab B finishes its lesson -> both count
  tabB.dbg.startLevel(B.id, "meet");
  tabA.dbg.save(() => { tabA.dbg.S.xp += 20; tabA.dbg.S.nodes["n2"] = { n: 1, best: 90, date: "2026-12-16" }; });
  tabB.dbg.finishRun();
  const afterFinish = JSON.parse(shared[KEY]);
  assert.strictEqual(afterFinish.xp, 105);
  assert.ok(afterFinish.nodes.n2);
  assert.ok(afterFinish.levels[B.id] && afterFinish.levels[B.id].r.meet);
});

test("KPR-2: damaged progress keeps valid backup intact and only points to Restore when usable", () => {
  const validBackup = JSON.stringify({ xp: 250, streak: 4, lastActive: "2026-12-15", completed: {}, levels: {}, nodes: {}, words: {}, daily: {}, xpByDay: {}, goal: 30 });
  const corrupt = '{"xp": 500, "completed": {BROKEN';
  const r1 = load({ [KEY]: corrupt, [BACKUP]: validBackup });
  assert.strictEqual(r1.ls[BACKUP], validBackup);
  assert.strictEqual(r1.ls[CORRUPT], corrupt);
  assert.ok(r1.toasts.some((t) => /Restore/i.test(t)));
  const r2 = load({ [KEY]: corrupt });
  assert.strictEqual(r2.ls[BACKUP], undefined);
  assert.strictEqual(r2.ls[CORRUPT], corrupt);
  assert.ok(r2.toasts.length > 0 && r2.toasts.every((t) => !/Restore/i.test(t)));
  const r3 = load({ [KEY]: corrupt, [BACKUP]: "{BAD" });
  assert.strictEqual(r3.ls[BACKUP], "{BAD");
  assert.strictEqual(r3.ls[CORRUPT], corrupt);
  assert.ok(r3.toasts.every((t) => !/Restore/i.test(t)));
});

test("KPR-3: save() reports failure, never silences later failures, and rolls back when requested", () => {
  const init = { xp: 100, streak: 2, lastActive: "2026-12-16", completed: {}, levels: {}, nodes: {}, words: {}, daily: {}, xpByDay: {}, goal: 30, seenVersion: null, speakOn: true, speakAuto: true, autoAudio: true };
  let block = false;
  const r = load({ [KEY]: JSON.stringify(init) }, null, { failSet: () => block });
  assert.strictEqual(r.dbg.save(), true);
  block = true;
  assert.strictEqual(r.dbg.save(() => { r.dbg.S.speakOn = false; }, { rollback: true }), false);
  assert.strictEqual(r.dbg.S.speakOn, true);
  assert.strictEqual(JSON.parse(r.ls[KEY]).speakOn, true);
  assert.strictEqual(r.toasts.length, 1);
  // Second failure must NOT be silenced
  assert.strictEqual(r.dbg.save(() => { r.dbg.S.autoAudio = false; }, { rollback: true }), false);
  assert.strictEqual(r.dbg.S.autoAudio, true);
  assert.strictEqual(r.toasts.length, 2);
  // Failed import replacement keeps old state in memory and storage
  assert.strictEqual(r.dbg.save(() => { r.dbg.S.xp = 999; }, { replace: true, rollback: true }), false);
  assert.strictEqual(r.dbg.S.xp, 100);
  assert.strictEqual(JSON.parse(r.ls[KEY]).xp, 100);
  assert.strictEqual(r.toasts.length, 3);
});

test("KPR-6: time zone 1 day ahead keeps streak and date; 2+ days ahead does not freeze streak", () => {
  const mk = (lastActive, streak) => load({ [KEY]: JSON.stringify({ xp: 200, streak, lastActive, completed: {}, words: {} }) }, null, { now: "2026-12-15T20:30:00" });
  // 1 day ahead (e.g. Lagos Dec 16 -> New York Dec 15)
  const ahead1 = mk("2026-12-16", 15);
  assert.strictEqual(ahead1.dbg.liveStreak(), 15);
  ahead1.dbg.markActive();
  assert.strictEqual(ahead1.dbg.S.streak, 15);
  assert.strictEqual(ahead1.dbg.S.lastActive, "2026-12-16");
  // 2 days ahead (wrong phone clock): must NOT freeze streak
  const ahead2 = mk("2026-12-17", 15);
  assert.strictEqual(ahead2.dbg.liveStreak(), 0);
  ahead2.dbg.markActive();
  assert.strictEqual(ahead2.dbg.S.streak, 1);
  assert.strictEqual(ahead2.dbg.S.lastActive, "2026-12-15");
  // Normal yesterday still increments
  const yest = mk("2026-12-14", 14);
  assert.strictEqual(yest.dbg.liveStreak(), 14);
  yest.dbg.markActive();
  assert.strictEqual(yest.dbg.S.streak, 15);
  assert.strictEqual(yest.dbg.S.lastActive, "2026-12-15");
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

// ── Listen and speak ──
const phrase = (ig, sec, en) => ({ key: ig, ig, en: en || "meaning of " + ig, file: "audio/" + ig + ".mp3", sec });
const runListen = (t, sec) => { t.begin(sec); const R = t.dbg.R; for (let k = 0; k < 5000 && R.phase !== "finished"; k++) t.run(500); assert.strictEqual(R.phase, "finished"); return R; };

test("listen: only confirmed phrases with their own exact recording, no letters or gaps", () => {
  const pool = dbg.listenPool(), A = base.W.AUDIO, files = new Map(Object.keys(A).map((k) => [k.normalize("NFC"), A[k].file]));
  assert.ok(pool.length);
  pool.forEach((p) => {
    const it = items.find((i) => i._key === p.key);
    assert.ok(!it.unsure && it._ctx.les.type !== "letters" && !/…|\.\.\./.test(it.ig + p.ig + p.en), p.ig);
    assert.ok([it.ig, ...(it.alt || [])].includes(p.ig));
    assert.strictEqual(files.get(p.ig.normalize("NFC")), p.file, "the clip is the one recorded for this exact spelling"); // tones included
  });
  const twin = load({}), it = twin.dbg.listenPool().map((p) => twin.dbg.items().find((i) => i._key === p.key)).find((i) => !(i.alt || []).length);
  it.ig = it.ig.normalize("NFD").replace(/([aeiou])/, "$1\u0300\u0301"); // another tone has no recording
  assert.ok(!twin.dbg.listenPool().some((p) => p.key === it._key));
});

test("listen: no unit asks for a phrase whose English already holds the Igbo", () => {
  const bare = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}]+/u).filter(Boolean).join(" ");
  const told = (en, words) => words.some((w) => ` ${bare(en)} `.includes(` ${bare(w)} `)), pool = dbg.listenPool();
  pool.forEach((p) => { const it = items.find((i) => i._key === p.key); assert.ok(!told(p.en, [p.ig, it.ig, ...(it.alt || [])]), p.ig + ": " + p.en); });
  assert.ok(items.some((i) => i.ig === "Enugu") && !pool.some((p) => p.ig === "Enugu" || p.ig === "Onitsha"));
  const t = load({}), some = pool.find((p) => p.sec.id === "greetings" && p.ig === p.key), it = t.dbg.items().find((i) => i._key === some.key), kept = () => t.dbg.listenPool().some((p) => p.key === it._key);
  it.alt = ["Ụ̀zọ́ ọma"]; it.en = "(uzo-oma) a name"; assert.ok(!kept(), "an alternative spelling, without its marks, counts");
  it.en = "uzo omaha"; assert.ok(kept(), "only whole words count");
});

test("listen: a deck never repeats a phrase, a tone twin or a meaning, and every unit gets one", () => {
  const pool = dbg.listenPool();
  [...dbg.units.values()].forEach((sec) => {
    const p = dbg.planListen(pool, sec);
    assert.strictEqual(p.deck.length, p.practise + p.revisit);
    assert.strictEqual(new Set(p.deck.map((x) => dbg.strictKey(x.ig))).size, p.deck.length);
    assert.strictEqual(new Set(p.deck.map((x) => x.en.toLowerCase())).size, p.deck.length);
    assert.ok([6, 8].includes(p.deck.length));
  });
  const U = [...dbg.units.values()], twins = ["isi", "ísì", "a", "b", "c", "d", "e"].map((x) => phrase(x, U[0]));
  assert.strictEqual(json(dbg.planListen(twins, U[0]).deck.map((x) => dbg.strictKey(x.ig))).filter((x) => x === "isi").length, 1);
});

test("listen: new, due and strong words take the right places; small units are topped up and say so", () => {
  const t = load({}), U = [...t.dbg.units.values()], greet = t.dbg.units.get("greetings"), S = t.dbg.S, deck = (pool, sec) => t.dbg.planListen(pool, sec);
  const many = (pre, n, sec) => Array.from({ length: n }, (_, k) => phrase(pre + "bcdefghklmnop"[k], sec)), sec = U[4];
  let p = deck(many("a", 10, sec), sec); // brand new: nothing to revisit
  assert.deepStrictEqual([p.practise, p.revisit, p.mix, p.queue.length], [6, 0, "", 26]);
  const w = (s, due) => ({ s, seen: 1, wrong: 0, due });
  const pool = many("a", 10, sec); S.words[pool[0].key] = w(1, "2000-01-01"); pool.slice(1, 5).forEach((x) => { S.words[x.key] = w(5, "2999-01-01"); });
  p = deck(pool, sec);
  assert.strictEqual(p.deck[0].key, pool[0].key, "due and weak first");
  assert.ok(p.deck.slice(1, 5).every((x) => !S.words[x.key]), "then unseen");
  assert.deepStrictEqual([p.practise, p.revisit, p.queue.length], [5, 3, 29]);
  const far = many("i", 1, U[9]); S.words[far[0].key] = w(4, "2000-01-01");
  assert.strictEqual(deck(pool.concat(far), sec).deck[5].key, far[0].key, "a due word from another unit comes before local words that are not due");
  delete S.words[far[0].key];
  p = deck(many("u", 2, sec).concat(many("e", 6, greet)), sec);
  assert.strictEqual(p.mix, "Includes Greetings"); assert.strictEqual(p.deck.filter((x) => x.sec === sec).length, 2);
  p = deck(many("u", 2, sec).concat(many("e", 2, greet), many("o", 4, U[9])), sec);
  assert.strictEqual(p.mix, "Includes other units"); assert.strictEqual(p.deck.filter((x) => x.sec === greet).length, 2);
  assert.strictEqual(deck(many("u", 5, sec), sec).deck.length, 0, "fewer than six in the whole town: no session");
  const two = many("y", 8, sec); S.words[two[6].key] = S.words[two[7].key] = w(5, "2999-01-01");
  p = deck(two, sec);
  assert.deepStrictEqual([p.practise, p.revisit], [4, 2]);
  assert.ok(p.queue.filter((x) => S.words[x.key]).every((x) => !x.hear), "revisited phrases start with recall");
});

test("listen: turns of a phrase come further and further apart", () => {
  const sec = [...dbg.units.values()][0], t = load({}), eight = "abcdefgh".split("").map((x) => phrase(x, sec));
  const short = t.dbg.planListen(eight, sec); "fgh".split("").forEach((x) => { t.dbg.S.words[x] = { s: 5, due: "2999-01-01" }; });
  const full = t.dbg.planListen(eight, sec);
  assert.strictEqual(full.queue.filter((x) => !x.hear).length, 24); assert.strictEqual(short.queue.filter((x) => !x.hear).length, 20);
  [full, short].forEach((p) => p.deck.forEach((d) => {
    const at = p.queue.flatMap((q, i) => (q.key === d.key ? [i] : [])), gaps = at.slice(1).map((x, i) => x - at[i]);
    assert.ok(gaps.length >= 2 && gaps.every((g, i) => !i || g > gaps[i - 1]), d.key + ": " + gaps);
    assert.strictEqual(p.queue[at[0]].hear, p.deck.indexOf(d) < p.practise);
  }));
});

test("listen: model, silence and answer follow in order with the set pauses, and recall never shows the answer", () => {
  const t = stage({}); t.begin(t.dbg.units.get("greetings"));
  const R = t.dbg.R, w = (i) => R.queue[i].ig.split(/\s+/).length - 1;
  const start = t.now(), seen = [];
  assert.strictEqual(R.phase, "hear"); assert.strictEqual(t.log.length, 1, "the first clip starts inside the tap");
  for (let last = "", k = 0; k < 400 && R.i < 4; k++) { const now = R.i + R.phase; if (now !== last) { seen.push([R.i, R.phase, t.now() - start]); last = now; } if (R.phase === "recall") Object.values(t.page).forEach((x) => assert.ok(!(x.innerHTML + x.textContent).includes(R.queue[R.i].ig))); t.run(100); }
  const echo = (i) => 3500 + 500 * w(i), hear = (i) => 3200 + echo(i), third = hear(0) + hear(1), ask = 5500 + 1000 * w(2) + 1500; // six phrases: 1.5 s more
  assert.deepStrictEqual(seen.slice(0, 7), [[0, "hear", 0], [0, "repeat", 3200], [1, "hear", hear(0)], [1, "repeat", hear(0) + 3200], [2, "recall", third], [2, "reveal", third + ask], [2, "repeat", third + ask + 1000]]);
});

test("listen: More time adds five seconds once, Hear answer and Pause leave nothing running", () => {
  const t = stage({}); t.begin(t.dbg.units.get("greetings")); const R = t.dbg.R;
  while (R.phase !== "recall") t.run(100);
  const ask = R.wait.until - t.now(); t.tap("more"); t.tap("more");
  assert.strictEqual(R.wait.until - t.now(), ask + 5000);
  t.run(ask + 4900); assert.strictEqual(R.phase, "recall"); t.run(100); assert.strictEqual(R.phase, "reveal");
  t.tap("more"); t.run(1000); assert.strictEqual(R.phase, "repeat"); // asked for while the clip played: counts for the next silence
  assert.strictEqual(R.wait.until - t.now(), 3500 + 500 * (R.queue[R.i].ig.split(/\s+/).length - 1) + 5000);
  while (R.phase !== "recall") t.run(100);
  t.run(1000); t.tap("model"); assert.strictEqual(R.phase, "reveal"); assert.strictEqual(R.wait, null);
  t.run(500); const turn = R.i; t.tap("pause");
  assert.strictEqual(R.phase, "paused"); assert.strictEqual(t.timers.size, 0); assert.ok(t.player.paused);
  t.run(60000); assert.strictEqual(R.phase, "paused"); assert.strictEqual(R.i, turn);
  t.tap("resume"); assert.strictEqual(R.phase, "recall"); assert.strictEqual(R.i, turn); t.tap("pause"); assert.strictEqual(R.phase, "recall", "a double tap on Resume does not pause"); t.run(400);
  t.tap("model"); t.run(100); const plays = t.log.length; t.tap("model"); assert.strictEqual(t.log.length, plays, "a double tap on Hear answer plays it once");
  t.tap("pause"); assert.strictEqual(R.phase, "paused", "Pause works straight after another button"); assert.ok(t.player.paused);
  t.tap("resume"); assert.strictEqual(R.phase, "paused", "a double tap on Pause does not resume"); t.run(400); t.tap("resume");
  assert.strictEqual(t.dbg.leaveRun(), false); assert.strictEqual(R.phase, "paused"); // Back pauses, Back again leaves
  assert.strictEqual(t.dbg.leaveRun(), true); assert.strictEqual(t.dbg.R, null);
});

test("listen: clip callbacks of a stopped or replaced clip are ignored; blocked, stalled and paused clips are reported", () => {
  const t = stage({}), got = [], on = (n) => ({ ended: () => got.push(n + " ended"), failed: () => got.push(n + " failed"), paused: () => got.push(n + " paused") });
  t.dbg.playClip("a.mp3", null, false, on("a")); t.run(500); t.dbg.playClip("a.mp3", null, false, on("b"));
  t.player.on.ended(); assert.deepStrictEqual(got, [], "a late ended event from before the restart"); t.run(1000); assert.deepStrictEqual(got, ["b ended"]);
  t.dbg.playClip("c.mp3", null, false, on("c")); t.dbg.stopAudio(); t.player.finish(); t.player.on.error(); t.player.on.pause(); t.run(20000); assert.strictEqual(got.length, 1);
  t.dbg.playClip("d.mp3", null, false, on("d")); t.player.pause(); t.player.on.pause(); assert.strictEqual(got.pop(), "d paused");
  t.audio.hang = true; t.dbg.playClip("e.mp3", null, false, on("e")); t.run(11000); t.player.on.timeupdate(); t.run(11900); assert.strictEqual(got.length, 1); t.run(100); assert.strictEqual(got.pop(), "e failed");
  t.audio.block = true; t.dbg.playClip("f.mp3", null, false, on("f")); assert.strictEqual(got.pop(), "f failed");
  assert.strictEqual(t.toasts.length, 0); t.dbg.playClip("g.mp3"); assert.deepStrictEqual(t.toasts, ["Could not play this sound."]); // ordinary buttons as before
});

test("listen: a failed clip is never skipped; Try again replays it in the tap", () => {
  const t = stage({}); t.begin(t.dbg.units.get("greetings")); const R = t.dbg.R;
  while (R.phase !== "reveal") t.run(100);
  const turn = R.i, clip = t.log[t.log.length - 1].play; t.player.on.error();
  assert.strictEqual(R.phase, "failed"); t.run(60000); assert.strictEqual(R.i, turn);
  t.tap("retry"); assert.strictEqual(R.phase, "reveal"); assert.strictEqual(R.i, turn); assert.strictEqual(t.log[t.log.length - 1].play, clip); assert.strictEqual(t.log[t.log.length - 1].at, t.now());
  t.run(1000); assert.strictEqual(R.phase, "repeat"); assert.ok(R.wait.until - t.now() >= 3500);
});

test("listen: finishing changes only the streak and its date, once a day; leaving early changes nothing", () => {
  const a = lessons[0].items[0].ig, saved = { xp: 70, streak: 4, lastActive: "2026-12-14", completed: { [lessons[0].id]: { times: 1, best: 80, date: "2026-12-01" } }, words: { [a]: { s: 3, seen: 4, wrong: 0, last: "2026-12-01", due: "2026-12-05" } }, goal: 30, xpByDay: { "2026-12-14": 70 } };
  const raw = JSON.stringify(saved), t = stage({ [KEY]: raw }, { now: "2026-12-15T10:00:00" }), before = json(t.dbg.S), sec = t.dbg.units.get("greetings");
  t.begin(sec); while (t.dbg.R.i < 9) t.run(500); t.run(400); t.dbg.leaveRun(); t.dbg.leaveRun();
  assert.strictEqual(t.ls[KEY], raw); assert.deepStrictEqual(json(t.dbg.S), before);
  const R = runListen(t, sec);
  assert.deepStrictEqual(json(t.dbg.S), Object.assign({}, before, { streak: 5, lastActive: "2026-12-15" }));
  assert.deepStrictEqual(JSON.parse(t.ls[KEY]), json(t.dbg.S)); assert.strictEqual(R.saved, true);
  const once = t.ls[KEY]; t.run(400); t.tap("again"); for (let k = 0; k < 5000 && R.phase !== "finished"; k++) t.run(500);
  assert.strictEqual(t.ls[KEY], once);
  // an old export (lesson-keyed words) loads, plays and keeps its words
  const old = stage({ [KEY]: JSON.stringify({ xp: 5, streak: 1, lastActive: "2026-11-10", completed: {}, words: { [lessons[0].id + "|" + a]: { s: 2, seen: 3, wrong: 1, last: "2026-11-01", due: "2026-11-03" } } }) });
  runListen(old, old.dbg.units.get("greetings")); assert.strictEqual(old.dbg.S.words[a].s, 2); assert.strictEqual(old.dbg.S.xp, 5);
});

test("listen: when the streak cannot be saved the session still completes and the old values stay", () => {
  let full = false; const t = stage({ [KEY]: JSON.stringify({ xp: 9, streak: 2, lastActive: "2026-12-14", completed: {}, words: {} }) }, { now: "2026-12-15T10:00:00", failSet: () => full });
  full = true; const R = runListen(t, t.dbg.units.get("greetings"));
  assert.strictEqual(R.saved, false); assert.strictEqual(t.dbg.S.streak, 2); assert.strictEqual(t.dbg.S.lastActive, "2026-12-14");
  assert.ok(t.page[".copy"].innerHTML.includes("Couldn’t save your streak.")); assert.ok(t.toasts.some((x) => /can't save your progress/.test(x)));
});

// Last, because it waits for promises.
(async () => {
  const t = stage({}), jobs = t.dbg.units.get("jobs"), greet = t.dbg.units.get("greetings"), pool = t.dbg.listenPool();
  const open = async (sec, answer) => { t.W.fetch = async (f) => answer(pool.find((p) => p.file === f).sec === sec); if (t.dbg.R) t.dbg.leaveRun(); t.dbg.startListen(sec); while (!t.dbg.R.ready) await new Promise(setImmediate); return t.dbg.R; };
  const ok = { ok: true, blob: async () => ({ size: 9 }) }, empty = { ok: true, blob: async () => ({ size: 0 }) }, missing = { ok: false };
  for (const [name, bad] of [["missing", missing], ["empty", empty]]) {
    assert.strictEqual((await open(jobs, (own) => (own ? bad : ok))).gap, "none", name + ": a unit with no working recording offers Greetings, it is not filled");
    assert.ok(/No recordings here yet/.test(t.page[".copy"].innerHTML) && /Practise Greetings/.test(t.page.footer.innerHTML));
    assert.strictEqual((await open(jobs, () => bad)).gap, "few", name + " everywhere");
    assert.strictEqual((await open(greet, (own) => (own ? bad : ok))).gap, "few", name + ": Greetings cannot offer itself");
  }
  let first = true; const R = await open(greet, () => (first ? ((first = false), empty) : ok));
  assert.strictEqual(R.gap, ""); assert.ok(R.deck.length >= 6 && R.deck.every((x) => x.sec === greet));
  n++; console.log("ok  listen: an empty recording counts as missing, and a unit without working recordings says so");
  console.log("\nall " + n + " checks passed");
})();
