/* Self-check for the code that protects progress and answers. Run from the project folder: node tools/selftest.js
   Loads js/app.js in node with a tiny fake browser (no dependencies) and asserts the rules below.
   The slow checks run side by side: the script starts one copy of itself per group (--group=name) and adds up the results. */
const vm = require("vm"), fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// A test runs in the group(s) it names, "rest" if none. Tests that share courseRuns or gapLines must share a group.
const GROUPS = ["rest", "course", "cold", "choices", "mistakes"]; // at most 6, one process each
const GROUP = (process.argv.find((a) => a.startsWith("--group=")) || "").slice(8);
const DONE = "group finished"; // a child that exits without printing this did not get to its end
if (!GROUP) return runGroups();
assert.ok(GROUPS.includes(GROUP), "unknown group " + GROUP);
function runGroups() {
  const { spawn } = require("child_process"), names = new Set();
  const runs = GROUPS.map((g) => new Promise((resolve) => {
    const child = spawn(process.execPath, [__filename, ...process.argv.slice(2), "--group=" + g]);
    let out = "";
    child.stdout.setEncoding("utf8").on("data", (d) => (out += d)); child.stderr.setEncoding("utf8").on("data", (d) => (out += d));
    child.on("error", (e) => (out += e.stack + "\n"));
    child.on("close", (code, signal) => resolve({ g, out, code, signal }));
  }));
  (async () => {
    const failed = [];
    for (const run of runs) { // printed in the order of GROUPS, each as soon as it and those before it are done
      const { g, out, code, signal } = await run, lines = out.trimEnd().split("\n"), done = lines[lines.length - 1] === DONE, ran = lines.filter((l) => l.startsWith("ok  "));
      console.log("── " + g + " ──\n" + (done ? lines.slice(0, -1) : lines).join("\n"));
      ran.forEach((l) => names.add(l.slice(4)));
      if (code !== 0 || !done || !ran.length) failed.push(g + " (" + (signal || "exit " + code) + ", " + ran.length + " passed" + (done ? "" : ", did not finish") + ")");
    }
    if (failed.length) { console.log("\nFAILED: " + failed.join("; ")); process.exitCode = 1; } else console.log("\nall " + names.size + " checks passed");
  })();
}

// Any property of the fake document/element is another fake that can be called, set or chained.
const tipTarget = (q) => /\[data-slow\]$|\.mi-tap$|^#review$/.test(q); // the fake page has none of these, so no tip is saved in other checks
const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => "" : k === "length" ? 0 : k === "then" ? undefined : k === "querySelector" ? (q) => (tipTarget(q) ? null : stub) : stub), apply: () => stub, construct: () => stub, set: () => true });

// Loads the app with the given localStorage contents; returns { dbg (the debug hooks), C (curriculum), ls (the storage map) }.
function load(stored, sentences, opts) {
  opts = opts || {};
  const ls = opts.sharedLs || Object.assign({}, stored);
  const listeners = {}, toasts = [];
  const docStub = new Proxy(stub, {
    get(t, k) {
      if (k === "createElement") return () => {
        const el = { setAttribute() {}, remove() {}, addEventListener() {}, showPopover() {}, focus() {}, className: "", _text: "" };
        Object.defineProperty(el, "textContent", { get: () => el._text, set: (v) => { el._text = String(v); toasts.push(el._text); } });
        return el;
      };
      if (k === "addEventListener") return (ev, fn) => { (listeners["doc:" + ev] = listeners["doc:" + ev] || []).push(fn); };
      if (k === "hidden") return false;
      if (k === "getElementById") return (id) => (id === "app" && opts.app) || (opts.ids && id in opts.ids ? opts.ids[id] : stub); // null: not on the page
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
  w.HTMLElement = function () {}; w.HTMLElement.prototype.popover = null; // a browser with popovers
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
  const node = (key) => page[key] || (page[key] = { innerHTML: "", textContent: "", dataset: {}, style: {}, isConnected: true, setAttribute() {}, insertAdjacentHTML() {}, focus() {}, classList: { add() {}, remove() {}, toggle() {} },
    querySelector: (q) => (q === "footer input" || tipTarget(q) ? null : node(q)), querySelectorAll: () => [] });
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
const test = (name, f, groups = "rest") => { if (!groups.split(" ").includes(GROUP)) return; f(); n++; console.log("ok  " + name); };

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

test("every word picture exists and belongs to a curriculum item", () => {
  const withImg = C.sections.flatMap((s) => s.lessons.flatMap((l) => l.items.filter((it) => "img" in it).map((it) => ({ it, s }))));
  assert.ok(withImg.length >= 20, "pictures found: " + withImg.length);
  withImg.forEach(({ it, s }) => { assert.ok(!s.reference && typeof it.img === "string" && fs.existsSync(path.join(ROOT, it.img)), it.ig + " -> " + it.img); assert.ok(items.some((x) => x.ig === it.ig && x.img === it.img), it.ig + " is not a curriculum item"); });
  dbg.PIC_CLASH.flat().forEach((w) => assert.ok(withImg.some(({ it }) => it.ig === w), "PIC_CLASH names " + w + ", which has no picture"));
  withImg.forEach(({ it }) => { for (let k = 0; k < 30; k++) { const p = dbg.picOpts(items.find((x) => x.ig === it.ig)); assert.ok(p && p.length >= 3 && p.every((o) => o.img), it.ig); } }); // options are random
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

test("one odd saved value is repaired on load, refused on import, and never costs the rest", () => {
  const word = { s: 3, seen: 4, wrong: 1, due: "2026-12-20", last: "2026-12-19" };
  const old = { xp: 120, streak: 3, lastActive: "2026-12-20", completed: { "greet-hello": { times: 1, best: 80 } }, words: { Ndewo: word }, goal: 45,
    daily: { "2026-12-20": { score: 8, total: 10 } }, xpByDay: { "2026-12-20": 30 }, family: { Ndewo: { v: "diff", alt: "x", date: "2026-12-20" } }, rush: { best: 9 } };
  const same = load({ [KEY]: JSON.stringify(old) });
  Object.entries(old).forEach(([k, v]) => assert.deepStrictEqual(json(same.dbg.S[k]), v, k));
  assert.ok(dbg.okState(old)); assert.strictEqual(same.ls[CORRUPT], undefined);

  const bad = { ...old, xp: -500, streak: 1e300, goal: null, words: { Ndewo: word, partial: { s: 2 }, bare: {}, nans: { s: null, seen: null, wrong: -1 }, high: { s: 9, seen: 1 }, junk: 5 },
    daily: { ...old.daily, "2026-12-16": { score: 99, total: 0 } }, xpByDay: { ...old.xpByDay, "2026-12-16": -50, "2026-12-17": null }, rush: { best: -1, combo: 4 },
    family: { Ndewo: { v: "diff", alt: "x", date: "<b>" } } };
  assert.ok(!dbg.okState(bad));
  const raw = JSON.stringify(bad), t = load({ [KEY]: raw }), S = json(t.dbg.S);
  assert.strictEqual(t.ls[CORRUPT], raw);
  assert.deepStrictEqual([S.xp, S.streak, S.goal, S.lastActive], [0, 0, 30, old.lastActive]);
  assert.deepStrictEqual(S.completed, old.completed); assert.deepStrictEqual(S.daily, old.daily); assert.deepStrictEqual(S.xpByDay, old.xpByDay);
  assert.deepStrictEqual(S.rush, { combo: 4 }); assert.deepStrictEqual(S.family, { Ndewo: { v: "diff", alt: "x" } });
  assert.deepStrictEqual(Object.keys(S.words), ["Ndewo", "partial", "bare", "nans", "high"]);
  assert.deepStrictEqual(S.words.Ndewo, word); assert.strictEqual(S.words.partial.s, 2); assert.strictEqual(S.words.high.s, 5);
  ["partial", "bare", "nans"].forEach((k) => { t.dbg.grade(k, false); const w = t.dbg.S.words[k]; assert.ok([w.s, w.seen, w.wrong].every(Number.isInteger), k); });
  assert.ok(t.dbg.okState(json(t.dbg.S)));
});

test("family check: stored answers are validated, order follows the learner, shared text and file names are safe", () => {
  const base = { xp: 5, completed: {}, words: {} }, q = lessons.flatMap((l) => l.items);
  const good = { ...base, family: { [q[0].ig]: { v: "diff", alt: "x".repeat(200), date: "2026-12-21" }, [q[1].ig]: { v: "yes" } }, familyAt: { unsure: q[0].ig } };
  assert.ok(dbg.okState(good));
  assert.ok(!("family" in dbg.S) && !("familyAt" in dbg.S), "a profile without answers gains no field");
  const r = load({ [KEY]: JSON.stringify(good) });
  assert.strictEqual(r.dbg.save(), true);
  assert.deepStrictEqual(JSON.parse(r.ls[KEY]).family, good.family); assert.deepStrictEqual(JSON.parse(r.ls[KEY]).familyAt, good.familyAt);
  [[], "x", { a: null }, { a: "yes" }, { a: { v: "maybe" } }, { a: { v: "diff", alt: 5 } }, { a: { v: "diff", alt: "x".repeat(201) } }, { a: { v: "yes", date: "<b>" } }, { ["k".repeat(201)]: { v: "yes" } }]
    .forEach((family) => assert.ok(!dbg.okState({ ...base, family }), "should reject family " + JSON.stringify(family)));
  assert.ok(!dbg.okState({ ...base, familyAt: { unsure: 5 } }));

  const secOf = (it) => C.sections.findIndex((s) => s.lessons.some((l) => l.items.includes(it))), list = dbg.famList("unsure");
  assert.strictEqual(list.length, C.sections.flatMap((s) => s.lessons.flatMap((l) => l.items)).filter((it) => it.unsure).length);
  assert.ok(dbg.famList("audio").every((it) => !r.W.AUDIO[it.ig]) && dbg.famList("audio").length);
  // A learner who has done one late unit: its unsure words come before those of units not started.
  const late = C.sections[secOf(list[list.length - 1])], done = Object.fromEntries(late.lessons.map((l) => [l.id, { times: 1, best: 90, date: "2026-12-01" }]));
  const mine = load({ [KEY]: JSON.stringify({ ...base, completed: done }) }), order = mine.dbg.famList("unsure").map((it) => it.ig);
  const rank = (it) => order.indexOf(it.ig), lateIgs = list.filter((it) => late.lessons.some((l) => l.items.includes(it)));
  const now = mine.dbg.nextSkill().sec.id, other = list.filter((it) => !lateIgs.includes(it) && C.sections[secOf(it)].id !== now);
  assert.ok(Math.max(...lateIgs.map(rank)) < Math.min(...other.map(rank)), "started units first");
  assert.deepStrictEqual([...order].sort(), [...list.map((it) => it.ig)].sort());

  const text = dbg.famText({ [q[0].ig]: { v: "diff", alt: "a|b\n| c <i> \\ `d`" }, [q[1].ig]: { v: "diff" }, [q[2].ig]: { v: "unsure" }, "gone|word": { v: "yes" } }, new Set([q[1].ig]));
  const rows = text.split("\n");
  assert.strictEqual(rows.length, 6);
  rows.forEach((l) => assert.strictEqual(l.replace(/\\./g, "").split("|").length, 6, "four cells: " + l));
  assert.ok(rows[2].includes("| We say it differently | a\\|b \\| c \\<i\\> \\\\ \\`d\\` |")); assert.ok(rows[3].endsWith("| (recorded) |")); assert.ok(rows[4].includes("| Not sure |"));
  q.forEach((it, n) => assert.match(dbg.famFile(n + 1, it.ig, "audio/webm;codecs=opus"), /^\d{3,}[a-z-]*\.webm$/));
  assert.match(dbg.famFile(1, "../../x", "audio/mp4"), /^001-x\.m4a$/);
});

test("family voices: only an unquestioned clip stands for the word, and questions never see one", () => {
  const plain0 = { xp: 5, completed: {}, words: {} }, words = lessons.filter((l) => l.type !== "letters").flatMap((l) => l.items), silent = words.find((it) => !base.W.AUDIO[it.ig]);
  const [yes, none, diff, unsure] = words.filter((it) => base.W.AUDIO[it.ig]);
  const r = load({ [KEY]: JSON.stringify({ ...plain0, family: { [yes.ig]: { v: "yes" }, [diff.ig]: { v: "diff", alt: "x" }, [unsure.ig]: { v: "unsure" } } }) }), d = r.dbg;
  const say = (it) => /data-voice/.test(d.voiceBtn(it));
  assert.ok(![yes, none, diff, unsure, silent].some(say), "no clips, no family speakers");
  [yes, none, diff, unsure, silent].forEach((it) => d.famClips().add(it.ig));
  assert.deepStrictEqual([yes, none, diff, unsure, silent].map(say), [true, true, false, false, true]);
  assert.ok(d.voiceBtn(silent).includes("family recording") && d.voiceBtn(diff).includes(r.W.AUDIO[diff.ig].file));
  assert.ok(!/data-voice/.test(d.speakerBtn(yes)), "questions keep the app's own recording");
  assert.ok(!d.okListenMc(silent) && !d.okListenTap(silent), "a family clip never makes a listening question");
  assert.ok(d.famList("audio").some((it) => it.ig === silent.ig), "it still counts as having no app recording");
  d.S.famVoice = false; assert.ok(![yes, none, silent].some(say)); delete d.S.famVoice;
  assert.ok(d.okState({ ...plain0, famVoice: false }) && !d.okState({ ...plain0, famVoice: "no" }));
  // Reset or import: the clips stay, so what was said about them stays too.
  const kept = d.famKeep({ ...plain0, family: { [diff.ig]: { v: "yes" }, other: { v: "yes" } } }).family;
  assert.strictEqual(kept[diff.ig].v, "diff"); assert.strictEqual(kept.other.v, "yes");
  d.famClips().clear(); assert.ok(!("family" in d.famKeep({ ...plain0 })), "nothing to keep without clips");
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
    daily: { "2026-12-15": { score: 9, total: 10 } }, xpByDay: { "2026-12-15": 60 }, tips: ["welcome", "slow", "word", "review"]
  };
  const r1 = load({ [KEY]: JSON.stringify(normal) });
  assert.strictEqual(r1.dbg.save(), true);
  assert.deepStrictEqual(JSON.parse(r1.ls[KEY]), { ...normal, marks: { lesson: "", streak7: "" } }); // milestones already reached are added, undated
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

test("welcome: only for a learner with no progress, once; the goal is saved; each tip shows once and one at a time", () => {
  const day = "2026-12-15", blank = { xp: 0, completed: {}, words: {} }, asks = (t) => t.page.app.innerHTML.includes("How much Igbo do you know?");
  const open = (d, more) => stage(d ? { [KEY]: JSON.stringify(d), ...more } : more);
  assert.ok(asks(open())); assert.ok(asks(open(blank)), "a saved setting is not progress");
  // any kind of progress, however old the save, and progress that could not be read
  [{ xp: 5 }, { streak: 1 }, { lastActive: day }, { words: { Ndewo: { s: 0, seen: 0 } } }, { completed: { x: {} } }, { nodes: { x: {} } }, { levels: { x: { r: { meet: {} } } } }, { daily: { [day]: { score: 1, total: 10 } } },
    { xpByDay: { [day]: 5 } }, { family: { Ndewo: { v: "yes" } } }, { familyAt: { unsure: "Ndewo" } }, { rush: { best: 9 } }].forEach((x) => assert.ok(!asks(open({ ...blank, ...x })), JSON.stringify(x)));
  assert.ok(!asks(stage({ [KEY]: "{BROKEN" }))); assert.ok(!asks(open(null, { [CORRUPT]: "{BROKEN" })));
  // answering saves the goal and nothing else is lost; the next start opens Learn without the changelog
  const t = open({ ...blank, speakOn: false }); t.dbg.endWelcome("home", 10);
  const saved = JSON.parse(t.ls[KEY]); assert.strictEqual(saved.goal, 10); assert.strictEqual(saved.speakOn, false); assert.ok(saved.tips.includes("welcome")); assert.ok(t.dbg.okState(saved));
  const again = open(saved); assert.ok(!asks(again)); assert.strictEqual(again.dbg.S.seenVersion, C.version);
  const skipped = open(); skipped.dbg.endWelcome("home"); assert.strictEqual(JSON.parse(skipped.ls[KEY]).goal, 30);
  // with every target on the page, each call shows the next unseen tip
  const u = open({ ...blank, xp: 5, tips: ["welcome"] }), n = () => u.dbg.S.tips.length; u.dbg.S.tips = []; u.page.app.querySelector = () => u.page.app;
  for (let k = 1; k <= 3; k++) { u.dbg.showTip(); assert.strictEqual(n(), k); }
  u.dbg.showTip(); assert.strictEqual(n(), 3); assert.deepStrictEqual(JSON.parse(u.ls[KEY]).tips, ["slow", "word", "review"]);
  assert.ok(u.dbg.okState({ ...blank, tips: [] }));
  [null, "slow", {}, [5], ["x".repeat(41)], Array(51).fill("x")].forEach((tips) => assert.ok(!u.dbg.okState({ ...blank, tips }), JSON.stringify(tips)));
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

test("screen readers: Igbo is tagged in one place, and feedback goes to a live region that is always there", () => {
  const set = [];
  dbg.tagIgbo({ querySelectorAll: (q) => { assert.ok(q.startsWith(".mi-ig:not([lang]):not([aria-label])"), q); return [{ setAttribute: (k, v) => set.push(k + "=" + v) }]; } });
  assert.deepStrictEqual(set, ["lang=ig"]);
  assert.ok(/<\/main>\s*<div class="sr-only" id="say" role="status"/.test(read("index.html")), "#say sits outside #app");
  assert.ok(!read("js/app.js").includes('foot.setAttribute("role"'), "the sheet is not a second live region");
  const shell = [...read("index.html").matchAll(/\bid="([\w-]+)"/g)].map((m) => m[1]);
  assert.deepStrictEqual(shell.filter((id) => read("js/app.js").includes(`id="${id}"`)), [], "a screen reuses an id of the page around it");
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

test("words search ranks exact, then starts with, then contains; examples use whole words only", () => {
  const rank = dbg.wordRank("ulo");
  assert.deepStrictEqual(["ụlọ", "ụlọ ahịa", "n'ụlọ", "mmiri"].map((ig) => rank({ ig, en: "x" })), [0, 1, 2, -1]);
  assert.deepStrictEqual(["a house", "house / home", "houses", "warehouse"].map((en) => dbg.wordRank("House ")({ ig: "x", en })), [2, 0, 1, 2]);
  assert.strictEqual(dbg.wordRank("?")({ ig: "ụlọ", en: "house" }), -1);
  const pool = ["Ụlọ", "Ụlọ akwụkwọ dị ebe a", "Gaa n'ụlọ", "Nke a bụ ụlọ.", "O nwere ụlọụka", "Ulo m", "Ụlọ m", "Ụlọ gị dị mma", "Ụlọ m!"].map((ig) => ({ ig }));
  assert.deepStrictEqual(dbg.examplesFor("ụlọ", pool).map((x) => x.ig), ["Nke a bụ ụlọ.", "Ụlọ gị dị mma", "Ụlọ akwụkwọ dị ebe a"]);
  assert.deepStrictEqual(dbg.examplesFor("ụlọ", [{ ig: "Ụlọ m", story: "s" }, { ig: "Ụlọ gị" }]).map((x) => x.ig), ["Ụlọ m"]); // a short story line counts, a short phrase does not
  assert.deepStrictEqual(dbg.examplesFor("lọ", pool), []);
});

test("type what you hear: only voiced words or two-word phrases, right before this run; graded by the sound", () => {
  const t = load({}), { dbg } = t, by = (ig) => dbg.items().find((i) => i.ig === ig), W = dbg.S.words, it = by("àkwá"), it2 = by("nsọ");
  const rec = (s, seen) => ({ s, seen, wrong: 0, due: "2026-01-01" });
  assert.ok(!dbg.okListenType(it), "never first contact"); W[it.ig] = rec(0, 0); assert.ok(!dbg.okListenType(it), "a card alone is not an answer");
  W[it.ig] = rec(0, 1); assert.ok(!dbg.okListenType(it)); W[it.ig] = rec(1, 1); assert.ok(dbg.okListenType(it));
  dbg.items().forEach((i) => { W[i.ig] = rec(3, 3); });
  const ok = dbg.items().filter(dbg.okListenType), clips = new Set(Object.keys(t.W.AUDIO).map((k) => k.normalize("NFC")));
  assert.ok(ok.length > 300); ok.forEach((i) => assert.ok([i.ig, ...(i.alt || [])].some((w) => clips.has(w.normalize("NFC"))) && i.ig.split(/\s+/).length <= 2 && !i.ig.includes("…") && i._ctx.les.type !== "letters" && i._ctx.les.lessonMode !== "read", i.ig));
  // right for the first time within the run: not yet
  delete W[it.ig]; dbg.startLevel(it._ctx.les.id, "meet"); dbg.grade(it.ig, true); assert.ok(!dbg.okListenType(it)); dbg.leaveRun();
  // twins: tones never count, a dot more or less is "almost"; another word with the same meaning is not what was heard
  ["ákwà", "akwa", "ákwá"].forEach((v) => assert.strictEqual(dbg.typedGrade(it, v, true), "strict")); assert.strictEqual(dbg.typedGrade(it2, "nso", true), "loose"); assert.strictEqual(dbg.typedGrade(by("nso"), "nsọ", true), "loose");
  const groups = {}; ok.forEach((i) => (groups[dbg.plain(i.ig)] ||= []).push(i)); let twins = 0;
  Object.values(groups).forEach((g) => g.forEach((a) => g.forEach((b) => { if (a !== b) twins++; assert.ok(dbg.typedGrade(a, b.ig, true), a.ig + " / " + b.ig); }))); assert.ok(twins > 10);
  const [a, b] = items.filter((x) => x._ctx.les.type !== "letters").flatMap((x) => items.filter((y) => x.en === y.en && dbg.looseKey(x.ig) !== dbg.looseKey(y.ig) && ![x.ig, ...(x.alt || [])].some((v) => dbg.looseKey(v) === dbg.looseKey(y.ig))).map((y) => [x, y]))[0];
  assert.strictEqual(dbg.typedGrade(a, b.ig), "strict"); assert.strictEqual(dbg.typedGrade(a, b.ig, true), null);
  // a mistake comes back as another type
  for (let k = 0; k < 50; k++) assert.notStrictEqual(dbg.altType({ type: "listen-type", item: it }), "listen-type");
  // it does turn up: in review, practice and later levels
  lessons.forEach((l) => { dbg.S.completed[l.id] = { times: 1, best: 80, date: "2026-01-01" }; });
  const sec = t.C.sections.find((s) => s.id === "family"), has = (f) => { for (let k = 0; k < 40; k++) if (f().some((e) => e.type === "listen-type")) return true; };
  assert.ok(has(() => dbg.buildReview(10))); ["practice", "review"].forEach((kind) => assert.ok(has(() => dbg.nodeQueue(sec, kind, sec.lessons)), kind));
  assert.ok(dbg.itemForIg("A na m amụ Igbo maka na ọ bụ asụsụ nne m", "questions"), "story lines from reading lessons resolve");
});

test("type what you hear: nothing gives the word away before the answer, Can't listen now asks in text, the meaning comes after", () => {
  const ids = { next: { focus() {} }, cont: { focus() {} }, check: {}, foot: { setAttribute() {}, innerHTML: "" }, "skip-listen": {}, answer: { focus() {}, classList: { add() {} } } }, page = new Proxy({ innerHTML: "" }, { get: (o, k) => (k in o ? o[k] : k === "querySelectorAll" ? () => [] : stub[k]) });
  const t = load({}, null, { ids, app: page }), it = t.dbg.items().find((i) => i.ig === "nsọ");
  const open = () => { t.dbg.startLevel(it._ctx.les.id, "meet"); const R = t.dbg.R; R.level = null; R.queue = [{ type: "card", text: "" }, { type: "listen-type", item: it, lesson: it._ctx.les }]; R.i = 0; const go = ids.next.onclick; ids.next = null; go(); ids.next = { focus() {} }; return R; };
  let R = open(); const text = page.innerHTML.replace(/data-audio="[^"]*"/g, "");
  assert.ok(text.includes("Type what you hear") && text.includes("skip-listen") && !text.includes(it.ig) && !/sacred|holy/.test(text.replace(/<p class="mi-level-pip.*?<\/p>/, "")));
  ids.answer.value = "nso"; ids.check.onclick(); assert.strictEqual(R.correct, 1); assert.ok(ids.foot.innerHTML.includes("Watch the dots") && ids.foot.innerHTML.includes("means " + it.en));
  R = open(); ids["skip-listen"].onclick(); assert.strictEqual(R.queue[1].type, "type"); assert.ok(R.queue[1].no.includes("listen-mc") && page.innerHTML.includes("sacred")); assert.strictEqual(R.wrong, 0);
  R = open(); ids.answer.value = "zzz"; ids.check.onclick(); assert.strictEqual(R.wrong, 1); assert.ok(R.queue.slice(2).every((e) => e.type !== "listen-type"));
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

// ── Teach before test ── plays the app as a new learner and works out "known" by itself, without the app's helpers.
const cached = (f) => { const m = new Map(); return (s) => m.get(s) ?? m.set(s, f(s)).get(s); }; // these pure helpers run millions of times
const key3 = cached((s) => s.normalize("NFD").replace(/[̣̇]/g, (c) => (c === "\u0323" ? "1" : "2")).replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}12]/gu, "")); // dots count, tones do not
const toks3 = cached((s) => s.split(/\s+/).map(key3).filter(Boolean));
const long3 = (it) => !it.ig.includes("…") && it.ig.trim().split(/\s+/).length >= 3;
const BUILDING = ["bank", "fill-blank", "type", "listen-tap", "bank-en", "pattern"];
function learner(t) { // what this learner has been shown, read from the saved progress
  const W = t.dbg.S.words, words = new Set(["igbo"]), shown = new Set(), phrases = new Set(), helpers = t.C.helpers || [];
  const meet = (it) => { shown.add(it.ig); [it.ig, ...(it.alt || [])].map(toks3).filter((x) => x.length <= 2).forEach((x) => x.forEach((w) => words.add(w))); };
  t.C.sections.filter((s) => !s.reference).forEach((s) => s.lessons.forEach((l) => l.items.concat(l._sent).forEach((it) => { if (W[it.ig]) meet(it); }))); // an alphabet letter is not a word
  helpers.forEach((h) => { if (W[h.ig]) phrases.add(h.ig); });
  const covered = (it) => {
    const x = toks3(it.ig), ok = x.map((w) => words.has(w));
    phrases.forEach((p) => { const h = toks3(p); x.forEach((_, i) => { if (h.every((w, k) => x[i + k] === w)) h.forEach((_, k) => { ok[i + k] = true; }); }); });
    return ok;
  };
  const share = (it) => { const ok = covered(it); return ok.filter(Boolean).length / ok.length; };
  const missing = (it) => { const ok = covered(it); return it.ig.split(/\s+/).filter((w) => key3(w)).filter((_, i) => !ok[i]); };
  return { shown, phrases, meet, share, missing, isHelper: (it) => helpers.some((h) => h.ig === it.ig) };
}
// The longest run of one type that could have been another (a choice or a building question).
const longestRun = (q) => { let n = 0, max = 0, last = ""; q.filter((e) => e.type !== "card").forEach((e) => { n = e.type === last ? n + 1 : 1; last = e.type; if (["mc-ig2en", "mc-en2ig", "listen-mc", "bank", "fill-blank", "type", "listen-type"].includes(e.type)) max = Math.max(max, n); }); return max; };
// A new item of a level: never answered (a card alone is not an answer), nor any path item with the same spelling.
const spelled = cached((s) => s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s]/gu, "").replace(/\s+/g, " ").trim());
const asks = (q) => q.filter((e) => e.type !== "card" && e.type !== "intro"); // cards are not questions
const RECOGNISE = ["mc-ig2en", "mc-en2ig", "listen-mc", "pic-mc"];
function cardBreaches(t, les, q, fail) {
  const W = t.dbg.S.words, known = new Set(); let row = 0;
  t.C.sections.filter((s) => !s.reference).forEach((s) => s.lessons.forEach((l) => l.items.concat(l._sent).forEach((it) => { if (W[it.ig] && W[it.ig].seen !== 0) known.add(spelled(it.ig)); })));
  const isNew = new Set(les.items.filter((it) => !known.has(spelled(it.ig))).map((it) => it.ig)), carded = new Set(), asked = new Set(), cards = new Set();
  q.forEach((e, i) => {
    if (e.type === "card") { row++; return; } // "Let's make this a bit harder!" teaches nothing, but is one more screen without a question
    if (e.type === "intro") {
      if (isNew.has(e.item.ig)) carded.add(e.item.ig);
      if (++row > 2 && asks(q.slice(i)).some((x) => (x.items || [x.item]).every((it) => cards.has(it.ig) || known.has(spelled(it.ig))))) fail("card 3", e, "a third card in a row");
      cards.add(e.item.ig); return;
    }
    row = 0;
    (e.items || [e.item]).forEach((it) => { if (isNew.has(it.ig) && !carded.has(it.ig)) fail("card 1", { type: e.type, item: it }, "asked before its card"); });
    if (e.items || !isNew.has(e.item.ig)) return;
    if (!asked.has(e.item.ig) && !RECOGNISE.includes(e.type)) fail("card 2", e, "the first question is not recognition");
    asked.add(e.item.ig);
  });
}
// Checks one queue against the rules, then saves what it showed and asked. Returns the rules it broke.
function playQueue(t, les, key, q, wrongRate) {
  const L = learner(t), W = t.dbg.S.words, before = new Set(Object.keys(W).filter((k) => W[k].s >= 1)), bad = [], first = new Map(), asked = new Set();
  const fail = (rule, e, why) => bad.push({ rule, at: les.id + "/" + key, why: why + ": " + (e.item ? e.type + " \"" + e.item.ig + "\"" : e.type) });
  const keys = t.dbg.levelsFor(les), g = t.dbg.groupsFor(les), fresh = keys.length === 1 ? les.items : key === keys[0] ? g.A : key === keys[1] ? g.B : [];
  let cards = 0; const missed = [];
  cardBreaches(t, les, q, fail);
  q.forEach((e, i) => {
    if (e.type === "card") return;
    if (e.type === "match") { e.items.forEach((it) => { if (!L.shown.has(it.ig)) fail(4, { type: "match", item: it }, "pair not introduced yet"); }); return; }
    const it = e.item;
    if (e.type === "intro") {
      if (L.isHelper(it)) { if (++cards > 2) fail(1, e, "more than 2 helper cards"); if (L.phrases.has(it.ig)) fail(1, e, "helper card shown again"); L.phrases.add(it.ig); } else { L.meet(it); first.set(it.ig, i); }
      return;
    }
    if (e.type === "pic-mc") { picQs++; picRules(e, L, fail); }
    if (e.type === "listen-type") { earQs++; if (!before.has(it.ig) || long3(it) || !t.dbg.okListenMc(it) || key === "meet" || key === "practise") fail("ear", e, "typed by ear too soon, or without a recording"); }
    const own = les.items.some((x) => x.ig === it.ig), share = L.share(it);
    if (long3(it)) {
      if (!own && share < 1) fail(1, e, "borrowed sentence with a word never shown");
      if (own && share < 1 && !L.shown.has(it.ig)) fail(2, e, "own sentence neither covered nor shown");
      [e.type, t.dbg.altType(e)].forEach((type, k) => {
        const why = (k ? "after a mistake, " : "") + Math.round(share * 100) + "% of its words shown, " + (before.has(it.ig) ? "" : "not ") + "right before";
        if (own && share < 2 / 3 && !before.has(it.ig) && BUILDING.includes(type)) fail(3, { type, item: it }, "building too soon, " + why);
        if (type === "type" && !(share >= 2 / 3 && before.has(it.ig))) fail("3b", { type, item: it }, "typing too soon, " + why);
      });
    }
    L.meet(it); if (first.has(it.ig)) asked.add(it.ig); else { first.set(it.ig, i); asked.add(it.ig); }
  });
  first.forEach((i, ig) => { if (!asked.has(ig)) fail(5, q[i], "no question after its introduction"); });
  fresh.forEach((it) => { if (![...first.keys()].includes(it.ig) || !asked.has(it.ig)) fail(5, { type: "new item", item: it }, "not introduced and then asked"); });
  let picRun = 0; asks(q).forEach((e) => { picRun = e.type === "pic-mc" ? picRun + 1 : 0; if (picRun === 3) fail("pic", e, "a third picture question in a row"); });
  if (longestRun(q) > 3 && les.lessonMode !== "read") fail("run", { type: "queue" }, longestRun(q) + " of one type in a row");
  const n = q.filter((e) => e.type !== "card").length; if (!n || n > 15) fail(5, { type: "queue" }, n + " exercises");
  const up = new Set(), put = (it, ok) => { const w = W[it.ig] = W[it.ig] || { s: 0, seen: 0, wrong: 0, due: "2026-01-01" }; if (ok === undefined) return; w.seen++; if (!ok) { w.s = Math.max(0, w.s - 2); w.wrong++; missed.push(it.ig); } else if (!up.has(it.ig)) { up.add(it.ig); w.s = Math.min(5, w.s + 1); } };
  q.forEach((e) => { if (e.type === "match") e.items.forEach((it) => put(it, wrongRate < 1)); else if (e.item) put(e.item, e.type === "intro" ? undefined : Math.random() >= wrongRate); });
  const rec = t.dbg.S.levels[les.id] = t.dbg.S.levels[les.id] || { r: {}, carry: [] };
  const done = new Set(q.filter((e) => e.prev && !missed.includes(e.item.ig)).map((e) => e.item.ig));
  rec.r[key] = { acc: 80, best: 80, n: 1 }; rec.carry = [...new Set(missed.filter((k) => les.items.concat(les._sent).some((x) => x.ig === k)).concat(rec.carry.filter((k) => !done.has(k))))]; // as finishRun keeps them, extra sentences too
  if (key === keys[keys.length - 1]) t.dbg.S.completed[les.id] = { times: 1, best: 80, date: "2026-01-01" };
  return bad;
}
// A picture question: only items with a picture, 3 or 4 of them with the answer, no two that both fit one word, and its word shown first.
let picQs = 0, earQs = 0;
const picClash = (a, b) => dbg.PIC_CLASH.some(([w, ...l]) => (a.ig === w && l.includes(b.ig)) || (b.ig === w && l.includes(a.ig)));
function picRules(e, L, fail) {
  const p = e.pics || [];
  if (!e.item.img || p.some((o) => !o.img)) fail("pic", e, "a picture question with an item that has no picture");
  if (p.length < 3 || p.length > 4 || !p.includes(e.item) || new Set(p).size !== p.length) fail("pic", e, p.length + " pictures, or the answer is missing");
  if (p.some((a) => p.some((b) => a !== b && picClash(a, b)))) fail("pic", e, "two pictures where one also fits the other's word");
  if (![...L.shown].some((g) => spelled(g) === spelled(e.item.ig))) fail("pic", e, "picture question before its card, or a word of the same spelling"); // as in the app, the same spelling met elsewhere counts
}
const isRead = (l) => l.type === "letters" || l.lessonMode === "read";
const perLevel = {}; // questions in each level as a learner meets it: "id/key" -> [how many, ...]
// Plays lessons in order as one learner; each(les, key, queue) sees every queue that is not letters or reading.
function playAll(list, each, opts) {
  const t = (opts && opts.t) || load({}), bad = []; let max = 0;
  t.dbg.S.speakOn = Math.random() < 0.5;
  list.forEach(({ id }) => { const les = t.dbg.findLesson(id).les; t.dbg.levelsFor(les).forEach((key) => {
    const q = t.dbg.buildLevel(id, key); if (!isRead(les)) { max = Math.max(max, q.filter((e) => e.type !== "card").length); if (each) each(les, key, q, t); }
    if (les.type !== "letters") (perLevel[les.id + "/" + key] ||= []).push(asks(q).length);
    const b = playQueue(t, les, key, q, opts && opts.wrong || 0.15); if (les.type !== "letters") bad.push(...b);
  }); });
  return { t, bad, max };
}
// The course in the order of the Learn path.
const pathSecs = (() => { const by = {}; C.sections.forEach((s) => (by[s.id] = s)); const o = C.stages.flatMap((st) => st.units.map((u) => by[u]).filter(Boolean)); return o.concat(C.sections.filter((s) => !o.includes(s) && !s.reference)); })();
const REPEATS = 4, courseRuns = []; // courseRuns: every level as a learner who finished all earlier lessons gets it
test("a new learner is never asked for a sentence before its words are shown (whole course in order, and every unit started cold)", () => {
  const report = (name, bad, levels, max) => {
    const by = {}; bad.forEach((b) => (by[b.rule] = by[b.rule] || []).push(b));
    console.log("    " + name + ": " + bad.length + " breaches in " + levels + " levels, longest queue " + max);
    Object.keys(by).forEach((r) => console.log("      rule " + r + ": " + by[r].length + ", e.g. " + by[r].slice(0, 2).map((b) => b.at + " " + b.why).join(" | ")));
  };
  let bad = [], levels = 0, max = 0; const cold = [], odd = [];
  if (GROUP === "course") {
  for (let k = 0; k < REPEATS; k++) { const r = playAll(pathSecs.flatMap((s) => s.lessons), (les, key, q, t) => { levels++; courseRuns.push({ id: les.id, key, q, t }); }); bad.push(...r.bad); max = Math.max(max, r.max); }
  report("course in order", bad, levels, max);
  }
  if (GROUP === "cold") {
  let run = 0;
  [["every unit cold", 0.15, REPEATS], ["every unit cold, all answers wrong", 1, 2]].forEach(([name, wrong, times]) => {
    const found = []; levels = max = 0;
    for (let k = 0; k < times; k++) { const t = load({}); pathSecs.forEach((s) => { const S = t.dbg.S; S.words = {}; S.levels = {}; S.completed = {}; const r = playAll(s.lessons, (les, key, q) => { levels++; if (wrong === 1) run = Math.max(run, longestRun(q)); }, { t, wrong }); found.push(...r.bad); max = Math.max(max, r.max); }); }
    report(name, found, levels, max); cold.push(...found);
  });
  console.log("    longest run of one type, all answers wrong: " + run);
  const t = load({}), levelLessons = lessons.filter((l) => l.type !== "letters"), any = (a) => a[Math.floor(Math.random() * a.length)]; levels = 400; max = 0;
  for (let k = 0; k < levels; k++) { // saves of any shape: some words and helper cards seen, leftover mistakes, any level of any lesson
    const S = t.dbg.S, p = Math.random(), les = t.dbg.findLesson(any(levelLessons).id).les, key = any(t.dbg.levelsFor(les));
    S.words = {}; S.completed = {}; S.levels = { [les.id]: { r: {}, carry: les.items.concat(les._sent).filter(() => Math.random() < 0.3).map((i) => i.ig) } };
    items.concat(C.helpers || []).forEach((i) => { if (Math.random() < p) S.words[i.ig] = Object.assign({ wrong: 0, due: "2026-01-01" }, any([{ s: 0, seen: 0 }, { s: 0, seen: 1 }, { s: 1, seen: 1 }, { s: 3, seen: 1 }])); }); // seen 0: only its card was shown
    const q = t.dbg.buildLevel(les.id, key); max = Math.max(max, q.filter((e) => e.type !== "card").length); odd.push(...playQueue(t, les, key, q, 0.15));
  }
  report("random saves", odd, levels, max);
  }
  const least = Object.entries(perLevel).map(([id, n]) => [id, Math.min(...n)]), all = Object.values(perLevel).flat().sort((a, b) => a - b), mode = (id) => (dbg.findLesson(id.split("/")[0]).les.lessonMode === "read" ? " (reading)" : "");
  console.log("    questions per level: min " + all[0] + ", median " + all[all.length >> 1] + ", max " + all[all.length - 1] + "; ever under 8: " + least.filter((x) => x[1] < 8).length + " of " + least.length + " levels; ever under 6: " + (least.filter((x) => x[1] < 6).map((x) => x.join(" ") + mode(x[0])).join(", ") || "none"));
  least.forEach(([id, n]) => assert.ok(n >= 8 || mode(id), id + " has a level of " + n + " questions"));
  console.log("    picture questions checked: " + picQs); assert.ok(picQs > 20, "the playthroughs ask picture questions");
  console.log("    typed by ear: " + earQs + " questions"); assert.ok(earQs > 50, "the playthroughs ask to type what you hear");
  assert.strictEqual(bad.length + cold.length + odd.length, 0);
}, "course cold");

test("a learner who stops after some cards sees them again, and a word only shown is not a learned word", () => {
  const next = { focus() {} }, cont = { focus() {} }, t = load({}, null, { ids: { next, cont }, env: { confirm: () => true } }), { dbg } = t;
  lessons.filter((l) => l.type !== "letters" && l.lessonMode !== "read").slice(0, 40).forEach((l) => {
    const S = dbg.S; S.words = {}; S.levels = {}; S.completed = {};
    dbg.startLevel(l.id, "meet"); let R = dbg.R, steps = 0;
    while (R.queue[R.i].type === "intro" || steps < 2) { if (R.queue[R.i].type === "intro") next.onclick(); else { dbg.submit(true, ""); cont.onclick(); } steps++; } // stops at a question, with at least one card unanswered or just answered
    const only = Object.keys(S.words).filter((k) => S.words[k].seen === 0); assert.ok(only.length, l.id);
    dbg.leaveRun(); dbg.startLevel(l.id, "meet"); R = dbg.R;
    only.forEach((k) => { const at = R.queue.findIndex((e) => (e.items || [e.item]).some((it) => it && it.ig === k)); assert.strictEqual(R.queue[at].type, "intro", l.id + ": " + k); });
    Object.keys(S.words).filter((k) => S.words[k].seen).forEach((k) => assert.ok(!R.queue.some((e) => e.type === "intro" && e.item.ig === k), "answered, so no card: " + k));
    const learned = () => dbg.learnedItems().map((x) => x.it.ig);
    assert.deepStrictEqual(json(learned()), [], "nothing is learned yet"); assert.strictEqual(dbg.buildReview(10).length, 0);
    S.completed[l.id] = { times: 1, best: 80, date: "2026-11-01" }; // a finished lesson that got new words later
    assert.ok(learned().every((k) => !only.includes(k))); for (let k = 0; k < 5; k++) assert.ok(dbg.buildReview(10).every((e) => !only.includes(e.item.ig)));
    const { sec, les } = dbg.findLesson(l.id); // practice teaches them first
    [dbg.nodeQueue(sec, "practice", [les]), dbg.buildLesson(sec, les, { repeat: true })].forEach((q) => cardBreaches(t, les, q, (rule, e, why) => { if (rule !== "card 3") assert.fail(rule + " " + e.item.ig + " " + why); }));
    const plan = dbg.planListen(dbg.listenPool(), sec); assert.ok(plan.queue.every((x, i) => !only.includes(x.key) || plan.queue.findIndex((y) => y.key === x.key) !== i || x.hear), "Listen and speak plays it before asking");
  });
  lessons.filter((l) => l.lessonMode === "read").forEach((l) => { dbg.S.words = {}; const { sec, les } = dbg.findLesson(l.id); dbg.buildLesson(sec, les, { repeat: true }).forEach((e) => assert.ok(["intro", "mc-ig2en"].includes(e.type), "a reading lesson only asks for the meaning")); });
});

// The learner the two checks below judge content by: every lesson before this one finished, and every helper card seen.
const finishedBefore = () => { const L = learner(load({})); (C.helpers || []).forEach((h) => L.phrases.add(h.ig)); return L; };

// Aim: Recap 4, Build 2 sentence exercises (Meet keeps to the lesson's own words). Where this learner is ready for fewer distinct sentences than that, it is a
// content gap: listed below (node tools/selftest.js --gaps also writes docs/SENTENCE-GAPS.md).
test("a learner who finished the earlier lessons gets sentences wherever they are ready for them", () => {
  const NEED = { build: 2, recap: 4 }, count = { build: [], recap: [] }, share = { build: [], recap: [] }, gaps = [], pools = {}, L = finishedBefore();
  const okS = (it) => long3(it) && it.ig.split(/\s+/).length <= 8 && !isRead(it._ctx.les), units = C.sections.filter((s) => !s.reference);
  pathSecs.forEach((sec) => {
    const mine = sec.lessons.flatMap((l) => l.items).filter(okS), at = units.indexOf(sec), prev = at ? units[at - 1].lessons.flatMap((l) => l.items).filter(okS) : [];
    sec.lessons.forEach((les) => {
      const keys = dbg.levelsFor(les), g = dbg.groupsFor(les), gap = { id: les.id, title: les.title, unit: sec.title || sec.id, unitSents: mine.length, bad: [] };
      keys.forEach((key) => {
        const focus = keys.length > 1 && key === keys[0] ? g.A : les.items;
        focus.forEach(L.meet);
        if (isRead(les) || !NEED[key]) return;
        const pool = pools[les.id + key] = new Set(mine.concat(prev, les._sent).filter((it) => !les.items.includes(it) && okS(it) && L.share(it) === 1).concat(focus.filter(okS))).size;
        if (pool < NEED[key]) gap.bad.push(key + " (" + pool + " sentences)");
      });
      if (gap.bad.length) { gap.noSent = les.items.filter((it) => !long3(it)).filter((it) => !items.some((o) => o !== it && long3(o) && toks3(it.ig).every((w) => toks3(o.ig).includes(w)))).map((it) => it.ig); gaps.push(gap); }
    });
  });
  let reached = 0;
  const aimed = courseRuns.filter((r) => NEED[r.key]);
  aimed.forEach(({ id, key, q }) => { const c = q.filter(dbg.isSentEx).length; count[key].push(c); share[key].push(c / asks(q).length); if (c >= Math.min(NEED[key], pools[id + key])) reached++; });
  const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  Object.keys(count).forEach((k) => console.log("    " + k + ": sentence exercises min " + Math.min(...count[k]) + ", median " + med(count[k]) + "; share min " + Math.round(100 * Math.min(...share[k])) + "%, median " + Math.round(100 * med(share[k])) + "%"));
  assert.ok(med(share.build) >= 0.4 && med(share.recap) >= 0.55, "sentence-led: median Build >= 40%, Recap >= 55%");
  console.log("    levels that reach the aim, or all the sentences there are: " + reached + " of " + aimed.length);
  assert.ok(reached >= 0.95 * aimed.length, "levels that reach the aim: " + reached + " of " + aimed.length); // the rest would have to drop a word's only question
  console.log("    content gaps: " + gaps.length + " of " + count.recap.length / REPEATS + " lessons cannot reach the aim with distinct sentences");
  gapLines = ["# Sentence gaps (to-do for the parent)", "", "**For the parent:** these lessons do not have enough existing sentences (items of 3+ words) to give every level the number of sentence questions it aims for (Build 2, Recap 4). The app uses what exists (it never asks for a sentence with a word the learner has not been shown). New sentences must be written and checked by you before they go in; none have been invented. Generated by `node tools/selftest.js --gaps`, for a learner who has finished all earlier lessons.", "", "A word is listed under \"no sentence anywhere\" if no sentence in the whole curriculum contains it.", ""];
  gaps.forEach((x) => gapLines.push("## " + x.id + " - " + x.title, "- Unit: " + x.unit + " (" + x.unitSents + " sentences in the unit)", "- Levels short of the aim: " + x.bad.join(", "), "- Words with no sentence anywhere: " + (x.noSent.length ? x.noSent.join("; ") : "none"), ""));
}, "course");

test("helper phrases: each is in an item that is not unsure, and none is a lesson item", () => {
  const H = json(C.helpers), keys = new Set(items.map((i) => i._key));
  assert.strictEqual(H.length, 16); assert.strictEqual(new Set(H.map((h) => h.ig)).size, 16);
  H.forEach((h) => {
    const from = items.find((i) => i.ig === h.from), p = toks3(h.ig), t = from ? toks3(from.ig) : [];
    assert.ok(h.en && from && !from.unsure && t.some((_, i) => p.every((w, k) => t[i + k] === w)), h.ig);
    assert.ok(!keys.has(h.ig), h.ig + " is also an item");
  });
});

test("phrasebook: every phrase exists, no situation is empty or repeats one, unchecked ones come last", () => {
  assert.strictEqual(new Set(dbg.PHRASEBOOK.map((p) => p.id)).size, dbg.PHRASEBOOK.length);
  dbg.PHRASEBOOK.forEach((p) => [p.say, p.hear].filter(Boolean).forEach((keys) => {
    assert.ok(keys.length, p.id);
    assert.strictEqual(new Set(keys).size, keys.length, p.id + " repeats a phrase");
    const got = dbg.phraseItems(keys);
    assert.strictEqual(keys.filter((k) => !got.some((i) => i.ig === k)).join(" / "), "", p.id + " has unknown phrases");
    assert.ok(got.every((it, i) => !i || !got[i - 1].unsure || it.unsure), p.id + " order");
  }));
});

test("say it for real: learned, checked phrases only; one a week that stays put; XP once a week; saved field checked", () => {
  const empty = { xp: 0, completed: {}, words: {} }, rec = { times: 1, best: 90, date: "2026-12-01" }, mon = "2026-12-21", sun = "2026-12-27", next = "2026-12-28";
  const at = (d, day) => load({ [KEY]: JSON.stringify({ ...empty, ...d }) }, null, { now: day + "T10:00:00" }), saved = (t) => JSON.parse(t.ls[KEY]);
  const some = { completed: { "greet-hello": rec } }, all = { completed: Object.fromEntries(lessons.map((l) => [l.id, rec])) };
  assert.strictEqual(at({}, mon).dbg.mission(), null, "hidden for a new learner");
  assert.strictEqual(at({}, mon).dbg.swapMission(), true); assert.ok(!("mission" in at({}, mon).dbg.S));
  const few = at(some, mon).dbg, hello = lessons.find((l) => l.id === "greet-hello").items;
  assert.ok(few.missionPool().length >= 3 && few.missionPool().every((it) => hello.some((h) => h.ig === it.ig)), "only what was learned");
  const full = at(all, mon).dbg.missionPool();
  assert.ok(full.length > 30 && full.every((it) => !it.unsure) && new Set(full.map((it) => it.ig)).size === full.length);
  // The phrase shown holds all week, also when more lessons are finished; without a saved one it is the same each time.
  const t = at(some, mon), first = json(t.dbg.mission());
  assert.deepStrictEqual(first, json(at(some, sun).dbg.mission())); assert.strictEqual(first.week, mon);
  const kept = at({ ...all, mission: first }, sun).dbg; assert.strictEqual(kept.mission().ig, first.ig);
  t.dbg.swapMission(); const second = saved(t).mission; assert.notStrictEqual(second.ig, first.ig);
  assert.deepStrictEqual(json(at({ ...some, mission: second }, sun).dbg.mission()), second, "a swap stays");
  // Said: XP and the streak once, also from another tab or a week-old screen; no swap afterwards.
  t.dbg.saidMission(second.ig); t.dbg.saidMission(first.ig); t.dbg.swapMission();
  assert.strictEqual(saved(t).xp, 5); assert.strictEqual(saved(t).streak, 1); assert.deepStrictEqual(saved(t).mission, { week: mon, ig: second.ig, used: [second.ig], said: true });
  const early = at(saved(t), "2026-12-20"); early.dbg.saidMission(first.ig); assert.strictEqual(saved(early).xp, 5, "a time zone change gives no second one");
  // Next week: a phrase never said comes first; once all were said, the one said longest ago.
  const later = at(saved(t), next); assert.ok(!later.dbg.mission().said && later.dbg.mission().ig !== second.ig);
  later.dbg.saidMission(later.dbg.mission().ig); assert.strictEqual(saved(later).xp, 10); assert.strictEqual(saved(later).mission.used.length, 2);
  const igs = few.missionPool().map((it) => it.ig).reverse();
  assert.strictEqual(at({ ...some, mission: { week: mon, ig: igs[0], used: igs } }, next).dbg.mission().ig, igs[0]);
  const long = at({ ...some, mission: { week: "2026-12-14", ig: "x", used: Array.from({ length: 200 }, (_, i) => "w" + i) } }, mon); long.dbg.saidMission(first.ig);
  assert.strictEqual(saved(long).mission.used.length, 200); assert.ok(dbg.okState(saved(long)));
  assert.strictEqual(at({ ...some, mission: { week: mon, ig: "constructor", used: [], said: true } }, mon).dbg.mission(), null, "a phrase that is gone");
  const good = { week: mon, ig: "Ndewo", used: ["Ndewo"], said: true, how: "fixed" };
  assert.ok(dbg.okState({ ...empty, mission: good }));
  [null, [], "x", {}, { ...good, week: "<b>" }, { ...good, ig: 5 }, { ...good, ig: "x".repeat(201) }, { ...good, used: "x" }, { ...good, used: [5] }, { ...good, used: Array(201).fill("a") }, { ...good, said: 1 }, { ...good, how: "<i>" }]
    .forEach((mission) => assert.ok(!dbg.okState({ ...empty, mission }), "should reject " + JSON.stringify(mission)));
});

test("Got it on a helper or sentence card saves it as shown, and never changes a record", () => {
  const next = { focus() {} }, id = "intro-iam", mine = lessons.find((l) => l.id === id), twoWords = { s: 3, seen: 5, wrong: 1, last: "2026-12-01", due: "2026-12-08" };
  const saved = { xp: 10, completed: {}, words: { ["nwoke"]: twoWords, [mine.items[1].ig]: twoWords } };
  const t = load({ [KEY]: JSON.stringify(saved) }, null, { ids: { next }, now: "2026-12-17T10:00:00" });
  t.dbg.startLevel(id, "meet"); const R = t.dbg.R, helper = t.C.helpers.find((h) => h.ig === "A bụ m");
  const cards = [{ type: "intro", item: { ig: helper.ig, en: helper.en, ex: helper.from, _key: helper.ig } }, { type: "intro", item: t.dbg.items().find((i) => i.ig === mine.items[0].ig) }, { type: "intro", item: t.dbg.items().find((i) => i.ig === mine.items[1].ig) }];
  R.queue = [{ type: "card", text: "" }, ...cards, { type: "card", text: "" }]; R.i = 0; R.mode = "practice"; next.onclick(); // whichever step was drawn first: only moves on
  while (R.i < 4) next.onclick();
  const W = JSON.parse(t.ls[KEY]).words, shown = { s: 0, seen: 0, wrong: 0, due: "2026-12-17" };
  assert.deepStrictEqual(W, { ["nwoke"]: twoWords, [mine.items[1].ig]: twoWords, [helper.ig]: shown, [mine.items[0].ig]: shown });
  // a key without an item: loads again, and is in no list of words
  const again = load({ [KEY]: t.ls[KEY] });
  assert.deepStrictEqual(json(again.dbg.S.words), W); assert.ok(!again.dbg.items().some((i) => i._key === helper.ig) && !again.dbg.listenPool().some((p) => p.key === helper.ig));
  again.dbg.grade(helper.from, true); assert.strictEqual(again.dbg.S.words[helper.from].s, 1, "shown today still counts as a first right answer");
});

test("all answers wrong, with mistakes coming back as in the app: no long run of one type, no typing too soon", () => {
  const next = { focus() {} }, cont = { focus() {} }; let most = 0, played = 0;
  ["greetings", "intro", "family", "arts", "time"].forEach((id) => {
    const t = load({}, null, { ids: { next, cont } }), S = () => t.dbg.S;
    t.C.sections.find((s) => s.id === id).lessons.filter((l) => !isRead(l)).forEach((l) => t.dbg.levelsFor(l).concat("recap", "recap").forEach((key) => {
      t.dbg.startLevel(l.id, key); const R = t.dbg.R, before = json(S().words); played++;
      while (t.dbg.R) {
        const e = R.queue[R.i];
        if (!e.item || e.type === "intro") { next.onclick(); continue; } // a card, a match, or the next step
        if (e.type === "type" && long3(e.item)) assert.ok((before[e.item.ig] || { s: 0 }).s >= 1, "typed too soon: " + e.item.ig);
        t.dbg.submit(false, ""); cont.onclick();
      }
      most = Math.max(most, longestRun(R.queue));
    }));
  });
  console.log("    longest run of one type in " + played + " levels: " + most); assert.ok(most <= 3, "a run of " + most);
}, "mistakes");

test("Meet is winnable: no typing, only the lesson's own items, mistakes add at most 3 questions, one honest count", () => {
  const next = { focus() {} }, cont = { focus() {} }, page = new Proxy({ innerHTML: "" }, { get: (o, k) => (k in o ? o[k] : k === "querySelectorAll" ? () => [] : stub[k]) });
  const t = load({}, null, { ids: { next, cont }, app: page }), { dbg } = t; let full = 0;
  lessons.filter((l) => !isRead(l) && dbg.levelsFor(l)[0] === "meet").filter((l, i) => i % 7 === 0).forEach((l) => { // every 7th lesson: enough, and quick
    dbg.S.words = {}; dbg.S.levels = {}; dbg.S.completed = {};
    dbg.startLevel(l.id, "meet"); const R = dbg.R, planned = R.queue.length, own = new Set(l.items.map((i) => i.ig)), helpers = new Set(t.C.helpers.map((h) => h.ig)), wrong = new Set(); let last = 0, count = [];
    while (dbg.R) {
      const e = R.queue[R.i], shownNow = new Set(Object.keys(dbg.S.words)); count = /mi-count[^>]*>(\d+)\/(\d+)</.exec(page.innerHTML).slice(1).map(Number);
      assert.ok(count[0] <= count[1] && count[1] >= last, "count " + count.join("/")); last = count[1];
      if (!e.item || e.type === "intro") { if (e.type === "intro") assert.ok(own.has(e.item.ig) || helpers.has(e.item.ig), "card " + e.item.ig); next.onclick(); continue; }
      assert.ok(e.type !== "type" && dbg.altType(e) !== "type", l.id + ": typing " + e.item.ig); assert.ok(own.has(e.item.ig), l.id + ": not in the lesson: " + e.item.ig);
      ["ig", "en"].forEach((f) => {
        const bad = dbg.distract(e.item, f, 3), fit = dbg.distract(e.item, f, 99).filter((p) => shownNow.has(p._key)); // distract lists what may stand next to the answer
        assert.strictEqual(bad.filter((p) => shownNow.has(p._key)).length, Math.min(3, fit.length), l.id + ": an unseen option for " + e.item.ig); if (fit.length >= 3) full++;
      });
      if (e.pics && R.i > 0) { const could = dbg.picOpts(e.item, shownNow); assert.ok(e.pics.filter((p) => shownNow.has(p._key)).length >= Math.min(2, could.filter((p) => shownNow.has(p._key)).length), "pictures already shown come first"); }
      wrong.add(e.item.ig); dbg.submit(false, ""); cont.onclick();
    }
    assert.strictEqual(count[0], count[1], "the last question reads n/n"); assert.ok(R.queue.length <= planned + 3, l.id + ": " + planned + " grew to " + R.queue.length);
    assert.deepStrictEqual([...wrong].filter((k) => !dbg.S.levels[l.id].carry.includes(k)), [], "every miss is carried");
  });
  assert.ok(full > 100, "enough shown options to choose from: " + full);
});

test("no run opens with a speaking question, and one word is called a word", () => {
  const page = new Proxy({ innerHTML: "" }, { get: (o, k) => (k in o ? o[k] : k === "querySelectorAll" ? () => [] : stub[k]) }), { dbg } = load({}, null, { app: page, ids: { next: { focus() {} } } });
  const word = dbg.items().find((i) => i.ig === "nne"), long = dbg.items().find((i) => long3(i) && !isRead(i._ctx.les)), q = (type, item) => ({ type, item, lesson: item._ctx.les });
  ["daily", "node", "practice", "lesson"].forEach((mode) => [word, long].forEach((it) => { for (let k = 0; k < 10; k++) {
    dbg.startRun({ mode, lessonId: it._ctx.les.id, queue: [q("intro", it), q("speak", it), q("speak", word)] });
    assert.ok(RECOGNISE.includes(dbg.R.queue[1].type), dbg.R.queue[1].type); assert.strictEqual(dbg.R.queue[2].type, "speak", "a later one stays");
  } }));
  dbg.startRun({ mode: "practice", round: "speak", queue: [q("speak", word)] }); assert.strictEqual(dbg.R.queue[0].type, "speak", "a Speak round is what they asked for");
  const prompt = (it) => { const l = q("mc-ig2en", it); dbg.startRun({ mode: "practice", queue: [l] }); l.type = "speak"; dbg.R.queue = [{ type: "card", text: "" }, l]; dbg.R.i = 1; dbg.R.stopMic = null; return dbg.renderStep() || page.innerHTML; };
  assert.ok(prompt(word).includes("Speak this word") && !page.innerHTML.includes("Speak this sentence")); assert.ok(prompt(long).includes("Speak this sentence"));
});

test("a carried extra sentence waits,and stays saved, until its words are shown", () => {
  const t = load({}), S = t.dbg.S, les = t.dbg.findLesson("fam-core").les, it = les._sent.find((x) => toks3(x.ig).includes("enyi")), rec = { s: 0, seen: 1, wrong: 1, due: "2026-01-01" };
  les.items.slice(0, 4).map((i) => i.ig).concat(it.ig).forEach((k) => { S.words[k] = Object.assign({}, rec); });
  S.levels[les.id] = { r: { meet: { acc: 0, best: 0, n: 1 } }, carry: [it.ig].concat(les.items.slice(0, 3).map((i) => i.ig)) };
  t.dbg.save(); t.dbg.startLevel(les.id, "build");
  assert.ok(!t.dbg.R.queue.some((e) => e.item && e.item.ig === it.ig));
  t.dbg.items().filter((i) => i._ctx.les === les).slice(0, 8).forEach((i) => { if (i.ig !== it.ig) t.dbg.R.missed.set(i.ig, i); }); // more mistakes than one level takes
  t.dbg.finishRun(); assert.ok(JSON.parse(t.ls[KEY]).levels[les.id].carry.includes(it.ig));
  items.forEach((i) => { t.dbg.S.words[i.ig] = Object.assign({}, rec); }); t.dbg.S.levels[les.id].carry = [it.ig];
  assert.ok(t.dbg.buildLevel(les.id, "recap").some((e) => e.prev && e.item.ig === it.ig), "asked once every word is shown");
});

test("results screen: only words met are listed, tomorrow is counted from saved dates, the phrase was shown and is checked", () => {
  const t = load({}, null, { now: "2026-12-21T12:00:00" }), { dbg } = t, S = dbg.S;
  const L = lessons.find((l) => l.type !== "letters" && !isRead(l) && dbg.levelsFor(l).length === 3), { sec, les } = dbg.findLesson(L.id);
  assert.strictEqual(dbg.metWords(les).length, 0); assert.strictEqual(dbg.sayPhrase(sec, les), null, "nothing shown, nothing to say");
  assert.strictEqual(dbg.tomorrowLine(), "30 XP left for today's goal.");
  S.completed[les.id] = { times: 1, best: 80, date: "2026-12-21" };
  const rec = (due) => ({ s: 1, seen: 1, wrong: 0, due });
  les.items.slice(0, 3).forEach((it, i) => { S.words[it._key] = rec(i < 2 ? "2026-12-22" : "2026-12-23"); });
  assert.deepStrictEqual(json(dbg.metWords(les).map((it) => it.ig)), json(les.items.slice(0, 3).map((it) => it.ig)));
  S.xpByDay["2026-12-21"] = 40;
  assert.strictEqual(dbg.tomorrowLine(), "2 words will be ready to review tomorrow. Today's goal is met.");
  lessons.forEach((l) => { const x = dbg.findLesson(l.id); x.les.items.forEach((it) => { S.words[it._key] = rec("2026-12-30"); });
    const p = dbg.sayPhrase(x.sec, x.les); if (x.sec.reference) assert.strictEqual(p, null); else if (p) assert.ok(!p.unsure && S.words[p._key] && p.ig.split(/\s+/).length <= 4 && x.sec.lessons.some((o) => o.items.includes(p)), p.ig); });
  S.words = {}; const shown = les.items.find((it) => !it.unsure && it.ig.split(/\s+/).length <= 4 && !it.ig.includes("…"));
  S.words[shown._key] = rec("2026-12-30"); assert.strictEqual(dbg.sayPhrase(sec, les), shown);
});

// What was right earlier in the same run does not make a sentence ready for typing.
test("a run does not ask to type a sentence first answered right within it", () => {
  const t = load({}), { dbg } = t, it = t.C.sections.flatMap((s) => s.lessons).filter((l) => l.type !== "letters" && !isRead(l)).flatMap((l) => l.items).find((x) => long3(x) && x.ig.split(/\s+/).length <= 6 && !x.ig.includes("…"));
  it.ig.split(/\s+/).forEach((w) => items.filter((x) => dbg.strictKey(x.ig) === dbg.strictKey(w)).forEach((x) => dbg.grade(x.ig, true)));
  const L = lessons.find((l) => l.items.some((x) => x.ig === it.ig)), types = () => { const s = new Set(); for (let k = 0; k < 200; k++) s.add(dbg.altType({ type: "mc-ig2en", item: it })); return s; };
  dbg.S.words[it.ig] = { s: 0, seen: 0, wrong: 0, due: "2026-01-01" };
  t.C.sections.flatMap((s) => s.lessons).flatMap((l) => l.items).filter((x) => x.ig.split(/\s+/).length <= 2).forEach((x) => { dbg.S.words[x.ig] ||= { s: 1, seen: 1, wrong: 0, due: "2026-01-01" }; });
  dbg.startLevel(L.id, "meet"); dbg.grade(it.ig, true);
  assert.ok(!types().has("type"), "typed in the run that taught it");
  dbg.finishRun(); dbg.startLevel(L.id, "meet");
  assert.ok(types().has("type"), "may be typed in a later run");
});

test("a miss saved by another tab is kept when this tab finishes the same level; a key no lesson holds is dropped", () => {
  const L = lessons.find((l) => l.type !== "letters" && !isRead(l)), shared = {}, A = load(null, null, { sharedLs: shared }), B = load(null, null, { sharedLs: shared });
  A.dbg.startLevel(L.id, "meet"); B.dbg.startLevel(L.id, "meet");
  A.dbg.R.missed.set(L.items[0].ig, A.dbg.findLesson(L.id).les.items[0]); A.dbg.finishRun();
  A.dbg.save(() => { A.dbg.S.levels[L.id].carry.push("no such word"); });
  B.dbg.finishRun();
  assert.deepStrictEqual(JSON.parse(shared[KEY]).levels[L.id].carry, [L.items[0].ig]);
});

test("daily test, practice, review and repeats show a sentence before asking it, if an old save never met it", () => {
  const t = load({}), S = t.dbg.S; lessons.forEach((l) => { S.completed[l.id] = { times: 1, best: 80, date: "2026-11-01" }; });
  let cards = 0;
  const check = (q) => { const L = learner(t); assert.ok(q.length); q.forEach((e) => { if (e.type === "type" && long3(e.item)) assert.ok(L.share(e.item) >= 2 / 3 && (S.words[e.item.ig] || { s: 0 }).s >= 1, "typed too soon: " + e.item.ig);(e.type === "match" ? e.items : [e.item]).forEach((it) => assert.ok(!long3(it) || e.type === "intro" || L.shown.has(it.ig), e.type + " " + it.ig)); if (e.type === "intro") { cards++; L.meet(e.item); } }); };
  for (let k = 0; k < 10; k++) check(t.dbg.buildReview(10));
  C.sections.filter((s) => !s.reference).forEach((s) => { const sec = t.C.sections.find((x) => x.id === s.id); ["practice", "review"].forEach((kind) => check(t.dbg.nodeQueue(sec, kind, sec.lessons))); sec.lessons.filter((l) => !isRead(l)).forEach((l) => check(t.dbg.buildLesson(sec, l, { repeat: true }))); });
  assert.ok(cards > 100);
  items.forEach((it) => { S.words[it._key] = { s: 1, seen: 1, wrong: 0, due: "2026-01-01" }; });
  for (let k = 0; k < 10; k++) assert.ok(t.dbg.buildReview(10).every((e) => e.type !== "intro"), "no cards for a learner with records");
});

test("review rounds: due words only, one type per round, no letters, no needless repeats, daily score untouched", () => {
  const now = "2026-12-21T12:00:00", env = { navigator: { mediaDevices: { getUserMedia() {} } }, MediaRecorder: function () {} };
  const t = load({}, null, { now, env }), { dbg } = t, S = dbg.S, on = (d) => "2026-12-" + d, keys = (q) => q.map((e) => e.item.ig);
  const letters = C.sections.flatMap((s) => s.lessons).find((l) => l.type === "letters"), rest = lessons.filter((l) => l.type !== "letters").slice(0, 60);
  const finish = (l) => { S.completed[l.id] = { times: 1, best: 80, date: "2026-11-01" }; };
  finish(letters); letters.items.forEach((it) => { S.words[it.ig] = { s: 1, seen: 1, wrong: 0, due: on("01") }; });
  assert.ok(dbg.buildReview(10).length, "letters are tested while nothing else is learned"); assert.strictEqual(dbg.dueWords().length, 0);
  rest.forEach((l, n) => { finish(l); l.items.forEach((it, i) => { S.words[it.ig] = { s: 1 + i % 4, seen: 2, wrong: 0, due: n < 3 ? on("10") : n < 30 ? on("21") : on("22") }; }); });
  const isLetter = new Set(letters.items.map((it) => it.ig)), late = new Set(rest.slice(0, 3).flatMap((l) => l.items.map((it) => it.ig)));
  assert.strictEqual(dbg.dueWords().length, rest.slice(0, 30).flatMap((l) => l.items).length, "due today or earlier, letters left out");
  const want = { listen: ["listen-mc", "listen-tap", "listen-gap"], speak: ["speak"], write: ["type"] };
  for (let k = 0; k < 20; k++) {
    [dbg.buildReview(10), dbg.buildRound("mixed"), dbg.buildRound("mixed", true)].forEach((q) => { assert.ok(q.length >= 8); assert.ok(q.every((e) => !isLetter.has(e.item.ig))); assert.strictEqual(new Set(keys(q)).size, q.length, "no word twice"); });
    assert.ok(keys(dbg.buildRound("mixed", true)).every((w) => late.has(w)), "most overdue first");
    Object.entries(want).forEach(([kind, types]) => { const q = dbg.buildRound(kind); assert.strictEqual(q.length, 10, kind); q.forEach((e, i) => { assert.ok(types.includes(e.type), kind + ": " + e.type); if (kind !== "write") assert.ok([e.item.ig, ...(e.item.alt || [])].some((w) => t.W.AUDIO[w]), "own recording"); assert.ok(!i || S.words[q[i - 1].item.ig].due <= S.words[e.item.ig].due); }); });
  }
  S.speakOn = false; assert.strictEqual(dbg.buildRound("speak").length, 0); S.speakOn = true;
  assert.strictEqual(load({ [KEY]: JSON.stringify(S) }, null, { now }).dbg.roundPool("speak").length, 0, "no recorder, no speaking");
  const one = rest[0].items[0].ig; delete S.words[one]; // an old save without a record: card first, and never in a one-type round
  const q = dbg.buildRound("mixed", true), at = q.findIndex((e) => e.item.ig === one); assert.strictEqual(q[at].type, "intro");
  Object.keys(want).forEach((kind) => assert.ok(!dbg.roundPool(kind).some((w) => w.it.ig === one)));
  S.daily[on("21")] = { score: 3, total: 10 }; dbg.save();
  dbg.startRound("write"); const R = dbg.R; dbg.submit(false, ""); assert.ok(R.queue.every((e) => e.type === "type"), "a mistake comes back as the same type");
  dbg.finishRun(); assert.deepStrictEqual(JSON.parse(t.ls[KEY]).daily, { [on("21")]: { score: 3, total: 10 } });
  const few = load({}, null, { now }), L = rest.find((l) => l.items.length >= 3); // three words: asked twice, never back to back
  L.items.slice(3).forEach((it) => { few.dbg.S.words[it.ig] = { s: 0, seen: 0, wrong: 0, due: on("21") }; });
  few.dbg.S.completed[L.id] = { times: 1, best: 80, date: "2026-11-01" }; L.items.slice(0, 3).forEach((it) => { few.dbg.S.words[it.ig] = { s: 1, seen: 1, wrong: 0, due: on("21") }; });
  const small = keys(few.dbg.buildReview(10)); assert.strictEqual(small.length, 6); small.forEach((w, i) => assert.notStrictEqual(w, small[i - 1]));
});

// Opens one speaking question on a stage; strength is a number, or a map of ig -> strength.
function speaking(ig, strength, run) {
  const el = () => ({ focus() {}, remove() {}, parentElement: { remove() {} }, isConnected: true, classList: { add() {}, remove() {} }, setAttribute() {}, innerHTML: "", textContent: "" });
  const ids = Object.fromEntries(["mic", "mic-status", "speak-result", "show-me", "skip-speak", "along", "along-status", "sg-yes", "sg-no", "foot", "cont"].map((k) => [k, el()])); ids.next = null; // no Continue button on these
  const words = Object.fromEntries(Object.entries(typeof strength === "number" ? { [ig]: strength } : strength).map(([k, s]) => [k, { s, seen: 4, wrong: 0, due: "2026-12-01" }]));
  const t = stage({ [KEY]: JSON.stringify({ xp: 0, completed: {}, words, autoAudio: true }) }, { ids, now: "2026-12-21T10:00:00" });
  const it = t.dbg.items().find((i) => i.ig === ig), ex = () => ({ type: "speak", item: it, lesson: it._ctx.les });
  t.dbg.startRun(Object.assign({ mode: "practice", round: "speak", queue: [ex(), { type: "card", text: "" }] }, run));
  return Object.assign(t, { ids, it, html: () => t.page.app.innerHTML });
}

test("my words: the saved list is checked, survives a save by another tab, and a word never met gets its card first", () => {
  const ok = json(load({}).dbg.S), star = (starred) => dbg.okState({ ...ok, starred });
  assert.ok(star([]) && star(["gone"]) && star(Array(300).fill("x")));
  [null, "x", {}, [5], [null], ["x".repeat(201)], Array(301).fill("x")].forEach((v) => assert.ok(!star(v), JSON.stringify(v)));
  const late = lessons.filter((l) => l.type !== "letters").slice(-1)[0].items.slice(0, 2).map((it) => it.ig), unsure = lessons.filter((l) => l.type !== "letters").flatMap((l) => l.items).find((it) => it.unsure && !late.includes(it.ig)).ig;
  const sharedLs = { [KEY]: JSON.stringify({ ...ok, starred: ["gone", "constructor"] }) }, a = load({}, null, { sharedLs }), b = load({}, null, { sharedLs });
  a.dbg.setStar(late[0], true); b.dbg.setStar(late[1], true); b.dbg.setStar(unsure, true); a.dbg.setStar(late[0], true);
  assert.deepStrictEqual(JSON.parse(sharedLs[KEY]).starred.sort(), ["gone", "constructor", unsure, ...late].sort(), "both tabs kept, no doubles, unknown keys not deleted");
  assert.deepStrictEqual(json(a.dbg.starredWords().map((x) => x.it.ig)).sort(), [unsure, ...late].sort(), "unknown keys are not shown");
  const q = a.dbg.buildRound("starred");
  assert.strictEqual(q.length, 6); q.forEach((e, i) => { if (i % 2) assert.ok(e.type !== "intro" && e.item === q[i - 1].item); else assert.strictEqual(e.type, "intro"); });
  assert.ok(q.find((e) => e.item.ig === unsure).item.unsure);
  a.dbg.S.words[late[0]] = { s: 1, seen: 1, wrong: 0, due: "2026-01-01" };
  assert.ok(a.dbg.buildRound("starred").every((e) => e.type !== "intro" || e.item.ig !== late[0]), "no card once answered");
  a.dbg.save(); a.dbg.setStar(late[0], false); assert.ok(!JSON.parse(sharedLs[KEY]).starred.includes(late[0]));
  const full = load({ [KEY]: JSON.stringify({ ...ok, starred: Array.from({ length: 300 }, (_, i) => "k" + i) }) });
  full.dbg.setStar(late[0], true); assert.strictEqual(full.dbg.S.starred.length, 300); assert.ok(dbg.okState(json(full.dbg.S)));
});

test("speaking: words at strength 3 or more are asked from English alone, weaker ones as before", () => {
  const voiced = items.filter((i) => i._ctx.les.type !== "letters" && base.W.AUDIO[i.ig]), ig = "nne";
  for (let s = 0; s <= 5; s++) assert.strictEqual(speaking(ig, s).html().includes("Say this in Igbo"), s >= 3, "strength " + s);
  assert.ok(!speaking(ig, 5, { mode: "lesson", level: "meet", lessonId: items.find((i) => i.ig === ig)._ctx.les.id }).html().includes("Say this in Igbo"), "not in a first level");
  assert.ok(speaking(ig, 3, { mode: "lesson", level: "recap", lessonId: items.find((i) => i.ig === ig)._ctx.les.id }).html().includes("Say this in Igbo"));
  let asked = 0;
  voiced.filter((_, k) => k % 25 === 0).forEach((i) => {
    const t = speaking(i.ig, 4), h = t.html(); if (!h.includes("Say this in Igbo")) return; asked++;
    assert.ok(!h.includes("data-audio") && !h.includes("data-tap") && !(" " + dbg.plain(h.replace(/<[^>]*>/g, " ").replace(/[^\p{L}\p{M}]+/gu, " ")) + " ").includes(" " + dbg.plain(i.ig) + " "), "the answer is on the page: " + i.ig);
    t.run(3000); assert.strictEqual(t.log.length, 0, "no clip before the answer is shown");
    t.ids["show-me"].onclick(); const out = t.ids["speak-result"].innerHTML; assert.ok(out.includes("data-audio") && out.includes("I said it") && out.includes("Not yet"));
  });
  assert.ok(asked > 10, "asked " + asked);
  let t = speaking(ig, 3); t.ids["show-me"].onclick(); t.ids["sg-no"].onclick(); assert.strictEqual(t.dbg.R.wrong, 1); assert.strictEqual(JSON.parse(t.ls[KEY]).words[ig].s, 1); assert.ok(t.dbg.R.queue.length > 2, "asked again later");
  t = speaking(ig, 3); t.ids["show-me"].onclick(); t.ids["sg-yes"].onclick(); assert.strictEqual(t.dbg.R.correct, 1); assert.strictEqual(JSON.parse(t.ls[KEY]).words[ig].s, 4);
});

test("speaking from memory: a hint only when another learned word has the same English, and it tells them apart", () => {
  assert.ok(!speaking("nne", 3).html().includes("Hint:"));
  let pairs = 0;
  const words = items.filter((i) => i._ctx.les.type !== "letters" && i._ctx.les.lessonMode !== "read");
  for (const a of words) {
    if (pairs === 12) break;
    const b = words.find((p) => p !== a && p.en === a.en && !p.ig.toLowerCase().startsWith(a.ig.toLowerCase())); if (!b) continue;
    const hint = speaking(a.ig, { [a.ig]: 4, [b.ig]: 4 }).dbg.recallHint(a), start = (hint.match(/“(.+)”/) || [])[1]; pairs++;
    assert.ok(hint.startsWith("Hint: "), a.ig); if (start) assert.ok(a.ig.toLowerCase().normalize("NFC").startsWith(start) && start !== a.ig.toLowerCase(), hint);
    if (start && a.ig.length > start.length + 1) assert.ok(!b.ig.toLowerCase().normalize("NFC").startsWith(start), a.ig + " / " + b.ig + ": " + hint);
  }
  assert.ok(pairs > 3, "pairs " + pairs);
});

test("say it along: three plays with a gap the length of the clip; nothing runs after leaving, answering or another clip", () => {
  const start = () => { const t = speaking("nne", 1); t.run(5000); t.log.length = 0; t.player.duration = 1; t.ids.along.onclick(); return t; };
  let t = start(); const t0 = t.log[0].at; t.run(20000);
  assert.deepStrictEqual(t.log.map((l) => l.at - t0), [0, 2000, 4000]); assert.strictEqual(t.timers.size, 0); assert.strictEqual(t.ids.along.textContent, "Say it along");
  const stops = { again: (t) => t.ids.along.onclick(), leave: (t) => { t.W.confirm = () => true; t.dbg.leaveRun(); }, skip: (t) => t.ids["skip-speak"].onclick(), answer: (t) => t.dbg.submit(true, "nne"), clip: (t) => t.dbg.playClip("x.mp3"), stop: (t) => t.dbg.stopAudio() };
  Object.entries(stops).forEach(([name, stop]) => [500, 1500].forEach((ms) => { // while the clip plays, and in the gap
    t = start(); t.run(ms); stop(t); const plays = t.log.length; t.run(20000);
    assert.strictEqual(t.log.length, plays, name + " at " + ms); assert.strictEqual(t.timers.size, 0, name); assert.strictEqual(t.ids.along.textContent, "Say it along"); assert.ok(t.player.paused);
  }));
});

test("hear the gap: a met sentence with its own clip and every word shown; three options, one right; Can't listen now asks in text", () => {
  // a learner who has played the whole path
  const { t } = playAll(pathSecs.flatMap((s) => s.lessons)), { dbg } = t, W = dbg.S.words, L = learner(t), clips = new Set(Object.keys(t.W.AUDIO).map((k) => k.normalize("NFC")));
  const ok = dbg.items().filter((i) => dbg.okListenGap(i)); console.log("    sentences to hear with a gap after the whole course: " + ok.length); assert.ok(ok.length >= 30);
  ok.forEach((i) => assert.ok(clips.has(i.ig.normalize("NFC")) && long3(i) && L.shown.has(i.ig) && L.share(i) === 1 && !isRead(i._ctx.les), i.ig));
  const one = ok[0], rec = W[one.ig]; delete W[one.ig]; assert.ok(!dbg.okListenGap(one), "never first contact"); W[one.ig] = { ...rec, seen: 0 }; assert.ok(!dbg.okListenGap(one), "a card alone is not an answer"); W[one.ig] = rec;
  const word = dbg.items().find((i) => i.ig === "nkịta"), dog = dbg.items().find((i) => i.ig === "Enwere m nkịta"), keep = W[word.ig]; if (ok.includes(dog)) { delete W[word.ig]; assert.ok(!dbg.okListenGap(dog), "a word that was never shown"); W[word.ig] = keep; }
  const ids = { next: { focus() {} }, cont: { focus() {} }, check: {}, foot: { setAttribute() {}, innerHTML: "" }, "skip-listen": {} }, page = new Proxy({ innerHTML: "" }, { get: (o, k) => (k in o ? o[k] : k === "querySelectorAll" ? () => [] : stub[k]) });
  const p = load({ [KEY]: JSON.stringify(dbg.S) }, null, { ids, app: page }), by = (ig) => p.dbg.items().find((i) => i.ig === ig);
  const open = (it) => { ids.next = { focus() {} }; p.dbg.startLevel(it._ctx.les.id, "meet"); const R = p.dbg.R; R.level = null; R.queue = [{ type: "card", text: "" }, { type: "listen-gap", item: it, lesson: it._ctx.les }]; R.i = 0; const go = ids.next.onclick; ids.next = null; go(); return R; };
  ok.forEach(({ ig }) => { for (let k = 0; k < 2; k++) {
    const it = by(ig), R = open(it), html = page.innerHTML, opts = [...html.matchAll(/data-v="([^"]*)"/g)].map((m) => m[1].replace(/&#39;/g, "'")), ans = R.state.correct;
    assert.ok(opts.length === 3 && new Set(opts.map(dbg.plain)).size === 3 && opts.filter((o) => o === ans).length === 1, ig + ": " + opts);
    const said = [it.ig, ...(it.alt || [])].flatMap((x) => x.split(/\s+/)).map(dbg.plain); opts.filter((o) => o !== ans).forEach((o) => assert.ok(!said.includes(dbg.plain(o)), ig + ": " + o + " is also in the sentence"));
    assert.ok(it.ig.split(/\s+/).filter((w) => dbg.plain(w) === dbg.plain(ans)).length === 1 && html.includes("mi-blank") && html.includes("skip-listen") && !html.includes(it.en), ig);
  } });
  let R = open(by(one.ig)); const gap = R.queue[1].blankIdx; ids["skip-listen"].onclick(); assert.ok(R.queue[1].type === "fill-blank" && R.queue[1].blankIdx === gap && R.wrong === 0 && R.queue[1].no.includes("listen-mc"));
  R = open(by(one.ig)); R.state.value = "x"; ids.check.onclick(); assert.strictEqual(R.wrong, 1); assert.ok(R.queue.slice(2).every((e) => e.type !== "listen-gap") && ids.foot.innerHTML.includes("means "));
  const turnsUp = (f) => { for (let k = 0; k < 60; k++) if (f().some((e) => e.type === "listen-gap")) return true; }, fam = p.C.sections.find((x) => x.id === one._ctx.sec.id);
  p.dbg.items().forEach((i) => { p.dbg.S.words[i.ig] = { s: ok.some((o) => o.ig === i.ig) ? 1 : 5, seen: 5, wrong: 0, due: "2026-01-01" }; }); // weakest first, so these come up
  assert.ok(turnsUp(() => p.dbg.buildRound("listen")) && turnsUp(() => p.dbg.nodeQueue(fam, "practice", fam.lessons)));
});

test("tricky words: missed often and still weak; card, easy question without look-alikes, harder one later", () => {
  const t = load({}, null, { now: "2026-12-21T12:00:00" }), { dbg } = t, W = dbg.S.words, by = (ig) => dbg.items().find((i) => i.ig === ig), rec = (s, seen, wrong, more) => ({ s, seen, wrong, due: "2026-12-21", ...more });
  lessons.filter((l) => l.type !== "letters").forEach((l) => { dbg.S.completed[l.id] = { times: 1, best: 80, date: "2026-11-01" }; }); dbg.items().forEach((i) => { W[i.ig] = rec(3, 3, 0); });
  assert.strictEqual(dbg.trickyWords().length, 0); assert.strictEqual(dbg.buildTricky().length, 0);
  const it = by("nna"), nne = by("nne");
  [[0, 3, 3, true], [2, 12, 3, true], [2, 13, 3, false], [3, 5, 4, false], [0, 2, 2, false]].forEach(([s, seen, wrong, want]) => { W[it.ig] = rec(s, seen, wrong); assert.strictEqual(dbg.isTricky(it), want, [s, seen, wrong].join()); });
  // mixed up with: the learner's own wrong picks first, else a learned look-alike; never a word not learned
  W[it.ig] = rec(0, 4, 3); assert.ok(dbg.lookAlike(it, nne)); const twin = dbg.twinOf(it); assert.ok(twin && dbg.lookAlike(it, twin));
  dbg.grade(it.ig, false, false, "mmiri"); assert.strictEqual(dbg.twinOf(it), twin, "once is not often"); dbg.grade(it.ig, false, false, "mmiri"); assert.strictEqual(dbg.twinOf(it).ig, "mmiri"); assert.deepStrictEqual(json(W[it.ig].mix), { mmiri: 2 });
  W.mmiri.seen = 0; assert.notStrictEqual(dbg.twinOf(it).ig, "mmiri"); W.mmiri.seen = 3;
  assert.ok(dbg.okState(json(dbg.S))); [5, [], { a: "2" }, { a: null }].forEach((mix) => assert.ok(!dbg.okState({ ...json(dbg.S), words: { x: { ...rec(0, 1, 1), mix } } }), JSON.stringify(mix)));
  assert.ok(load({ [KEY]: JSON.stringify(dbg.S) }).dbg.S.words[it.ig].mix.mmiri === 2, "kept when the save loads");
  // an example holds the word and only words that were shown
  const L = learner(t), x = dbg.trickyExample(it); assert.ok(x && toks3(x.ig).includes("nna") && L.share(x) === 1);
  const egg = dbg.trickyExample(by("àkwá")); assert.ok(!egg || /egg/i.test(egg.en), "never the other meaning of the same letters");
  // the shape of a round, for a fifth of the short words of the course
  const words = dbg.items().filter((i) => !isRead(i._ctx.les) && !i._ctx.sec.reference), check = (q, max) => {
    const first = new Map(); q.forEach((e, i) => { if (e.item && dbg.isTricky(e.item) && !first.has(e.item)) first.set(e.item, i); });
    let hard = 0;
    first.forEach((i, w) => {
      const [card, easy] = q.slice(i, i + 2); assert.ok(card.type === "intro" && card.again && easy.item === w && ["mc-ig2en", "mc-en2ig"].includes(easy.type) && !easy.hard, w.ig);
      dbg.distract(w, easy.type === "mc-ig2en" ? "en" : "ig", 3, easy.avoid).forEach((p) => assert.ok(!dbg.lookAlike(w, p) && !(W[w.ig].mix || {})[p.ig], w.ig + " beside " + p.ig));
      const at = q.findIndex((e, j) => j > i + 1 && e.item === w); if (at > 0) { hard++; if (first.size > 1) assert.ok(at > i + 2, "not straight after"); }
    });
    assert.strictEqual(hard, Math.min(max, first.size)); return first.size;
  };
  words.filter((w) => w.ig.split(/\s+/).length <= 2).forEach((w, k, all) => { if (k % 25) return; const five = all.slice(k, k + 5); five.forEach((i) => { W[i.ig] = rec(0, 4, 3); }); const q = dbg.buildTricky(); assert.strictEqual(check(q, 5), Math.min(5, dbg.trickyWords().length)); assert.ok(q.length <= 15); five.concat(it).forEach((i) => { W[i.ig] = rec(3, 3, 0); }); });
  words.slice(0, 40).forEach((i) => { W[i.ig] = { ...rec(1, 5, 4), due: "2026-12-01" }; });
  for (let k = 0; k < 5; k++) { const q = dbg.buildRound("mixed"); assert.strictEqual(check(q, 5), 10); assert.ok(q.length <= 25); }
  const sec = words[0]._ctx.sec; ["practice", "review"].forEach((kind) => { for (let k = 0; k < 20; k++) { const q = dbg.nodeQueue(sec, kind, sec.lessons), seen = new Set(); q.forEach((e) => { (e.items || []).forEach((i) => assert.ok(!dbg.isTricky(i), "no pairs with a tricky word")); if (e.item && dbg.isTricky(e.item) && !seen.has(e.item)) { assert.ok(e.again); seen.add(e.item); } }); } });
  assert.ok(dbg.buildReview(10).every((e) => e.type !== "intro"), "the daily test stays a test");
  // a wrong pick is counted under the word that was picked
  dbg.startRound("mixed"); const R = dbg.R; R.queue = [{ type: "mc-ig2en", item: it, lesson: it._ctx.les }]; R.i = 0; R.state = { answered: false, value: nne.en, correct: it.en }; dbg.submit(false, it.en); assert.strictEqual(W[it.ig].mix[nne.ig], 1);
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
  const L = lessons.find((l) => l.type !== "letters" && l.lessonMode !== "read" && l.items.length > 3), mine = { ig: L.items.filter((i) => i.ig.split(/s+/).length <= 2).slice(0, 2).map((i) => i.ig).join(" ") + " m ya", en: "Zzz is a test" }; // only words this learner has met, or the app skips it
  const met = Object.fromEntries(L.items.map((i) => i.ig).concat("mụ", "ya").map((k) => [k, { s: 1, seen: 1, wrong: 0, due: "2026-01-01" }]));
  const t = load({ [KEY]: JSON.stringify({ xp: 0, completed: {}, words: met }) }, { [L.id]: [mine, { ig: L.items[0].ig, en: "dup" }, { ig: "Bad", en: "" }] });
  assert.deepStrictEqual(json(t.dbg.findLesson(L.id).les._sent.map((i) => i.ig)), [mine.ig]);
  assert.ok([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].some(() => t.dbg.buildLevel(L.id, "recap").some((e) => e.item && e.item.ig === mine.ig)), "SENTENCES item is used in the recap");
  t.dbg.grade(mine.ig, true); assert.ok(t.dbg.S.words[mine.ig], "graded by ig");
});

test("a sentence is rarely repeated in a level; data/sentences.js entries no lesson can use are listed", () => {
  let dups = 0; // a repeat is only kept when dropping it would leave the level under 8 questions; the first question on a new sentence comes on top
  courseRuns.forEach(({ q }) => { const seen = new Set(); q.forEach((e) => { if (e.item && dbg.isSentEx(e) && !e.prev && !e.first) { if (seen.has(e.item)) dups++; seen.add(e.item); } }); });
  console.log("    repeated sentence slots: " + dups + " in " + courseRuns.length + " levels");
  assert.ok(dups <= courseRuns.length * 0.1, "too many repeated sentences per level: " + dups + " in " + courseRuns.length);
  // data/sentences.js entries no lesson can ever use (a word not shown even at the end of the next unit) -> docs/SENTENCE-GAPS.md
  const SENT = base.W.SENTENCES, dead = [], K = finishedBefore(); let entries = 0;
  pathSecs.forEach((sec, si) => {
    [sec, pathSecs[si + 1] || sec].forEach((s) => s.lessons.forEach((l) => l.items.forEach(K.meet)));
    sec.lessons.forEach(({ id }) => (SENT[id] || []).forEach((x) => { entries++; if (K.share(x) < 1) dead.push({ id, x, miss: K.missing(x) }); }));
  });
  console.log("    data/sentences.js entries never usable: " + dead.length + " of " + entries);
  const L = gapLines.concat(["", "# Sentences in data/sentences.js that can never be used yet", "", "**For the parent:** each entry below has at least one word that no short item (one or two words) or helper phrase in the curriculum teaches before the end of the next unit, so the app never shows it (a borrowed sentence may only use words the learner has been shown). Either teach the missing word in a lesson, or change or remove the sentence. Nothing was changed in the Igbo. " + dead.length + " of " + entries + " entries. Generated by `node tools/selftest.js`.", ""]);
  let last = ""; dead.forEach((d) => { if (d.id !== last) { L.push("## " + d.id); last = d.id; } L.push("- " + d.x.ig + " (" + d.x.en + ") - untaught: " + d.miss.join(", ")); });
  if (process.argv.includes("--gaps")) fs.writeFileSync(path.join(ROOT, "docs", "SENTENCE-GAPS.md"), L.join("\n") + "\n");
}, "course");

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
}, "choices");

test("English choices are not near-copies of each other or of the answer", () => {
  assert.ok(dbg.nearEn("I'm fine, thank you", "Yes, I am fine") && dbg.nearEn("I am fine", "Yes, I am fine") && dbg.nearEn("It's fine (okay)", "It is fine"));
  assert.ok(!dbg.nearEn("I am fine", "It is fine") && !dbg.nearEn("he", "the house") && !dbg.nearEn("No problem", "A problem shared"));
  items.filter((i) => i._ctx.les.type !== "letters").slice(0, 300).forEach((it) => {
    const set = [it, ...dbg.distract(it, "en", 3)];
    set.forEach((a, i) => set.slice(i + 1).forEach((b) => assert.ok(!dbg.nearEn(a.en, b.en), "near-copies offered: " + a.en + " / " + b.en)));
  });
}, "choices");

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

// ── "I know this: test me" ── answers each question in turn; wrong(k) says which are missed.
const sitTest = (t, id, wrong) => {
  t.dbg.startTest(t.dbg.units.get(id)); const R = t.dbg.R, q = R.queue.length;
  R.queue.forEach((e, k) => { R.i = k; R.state = { answered: false }; t.dbg.submit(!wrong(k), e.item.ig); });
  assert.strictEqual(R.queue.length, q, "a miss was asked again");
  return R;
};

test("a unit test covers every unfinished lesson, without cards, in types each item can take", () => {
  C.sections.filter((s) => !s.reference).forEach((s) => {
    const sec = dbg.units.get(s.id), q = dbg.buildTest(sec, sec.lessons);
    assert.strictEqual(q.length, Math.min(15, sec.lessons.reduce((k, l) => k + l.items.length, 0)), s.id);
    assert.strictEqual(new Set(q.map((e) => e.item)).size, q.length, s.id + ": an item asked twice");
    sec.lessons.forEach((l) => assert.ok(q.some((e) => e.lesson === l), l.id + " is not asked"));
    q.forEach((e) => assert.ok(e.type === "mc-ig2en" || (!isRead(e.lesson) && (e.type === "mc-en2ig" || (e.type === "listen-mc" && dbg.okListenMc(e.item)))), e.type + " " + e.item.ig));
  });
});

test("a passed unit test finishes its lessons, keeps older records and brings the rest to review", () => {
  const sec = C.sections.find((s) => s.id === "numbers"), [first, part] = sec.lessons, day = "2026-01-01";
  const t = load({ [KEY]: JSON.stringify({ xp: 7, words: { [part.items[0].ig]: { s: 0, seen: 0, wrong: 0, due: day } }, completed: { [first.id]: { times: 3, best: 97, date: day } },
    levels: { [first.id]: { r: { meet: { acc: 97, best: 97, n: 3 } }, carry: [] }, [part.id]: { r: { meet: { acc: 60, best: 99, n: 2, date: day } }, carry: ["old"] } } }) });
  const before = json(t.dbg.S), R = sitTest(t, sec.id, (k) => k < 3), asked = R.queue.map((e) => e.item.ig); // 12 of 15 is exactly 80%
  assert.ok(R.queue.every((e) => e.lesson.id !== first.id)); assert.deepStrictEqual(json(t.dbg.S), before, "saved before the end");
  t.dbg.finishRun(); const S = JSON.parse(t.ls[KEY]);
  assert.strictEqual(S.xp, 27); assert.ok(t.dbg.okState(S));
  assert.deepStrictEqual([S.completed[first.id], S.levels[first.id], S.levels[part.id].r.meet], [before.completed[first.id], before.levels[first.id], before.levels[part.id].r.meet]);
  assert.ok(S.levels[part.id].carry.includes("old"));
  sec.lessons.slice(1).forEach((l) => { assert.strictEqual(S.completed[l.id].best, 80); assert.ok(t.dbg.levelsFor(l).every((k) => S.levels[l.id].r[k])); });
  const reviewed = new Set(t.dbg.learnedItems().map((x) => x.it.ig));
  sec.lessons.slice(1).flatMap((l) => l.items).forEach(({ ig }) => {
    const k = asked.indexOf(ig), w = S.words[ig]; assert.ok(reviewed.has(ig), ig + " is not in review");
    if (k >= 3) assert.ok(w.s === 1 && w.due > t.dbg.S.lastActive, ig); else assert.ok(!w || (w.s === 0 && w.due <= t.dbg.S.lastActive), ig + " looks known");
  });
  assert.ok(!t.dbg.unitNodes(t.dbg.units.get(sec.id)).some((n) => t.dbg.nodeState(n).locked && n.kind === "skill"));
});

test("after a passed unit test, the Write round types its words, with a card first for a word never shown", () => {
  const t = load(), sec = t.dbg.units.get("numbers");
  sitTest(t, sec.id, () => false); t.dbg.finishRun();
  const q = t.dbg.buildTestWrite(sec.lessons), typed = q.filter((e) => e.type === "type");
  assert.ok(typed.length >= 5 && typed.length <= 10 && q.every((e) => e.type === "type" || e.type === "intro"));
  typed.forEach((e) => assert.ok(t.dbg.S.words[e.item.ig] || q[q.indexOf(e) - 1]?.item === e.item, e.item.ig));
  t.dbg.S.words = {};
  const fresh = t.dbg.buildTestWrite(sec.lessons);
  fresh.forEach((e, i) => e.type === "type" && assert.ok(fresh[i - 1].type === "intro" && fresh[i - 1].item === e.item, e.item.ig));
});

test("a failed or abandoned unit test changes no lesson, word or XP", () => {
  const t = load({}, null, { env: { confirm: () => true } }), keep = () => { const { completed, levels, words, xp } = json(t.dbg.S); return { completed, levels, words, xp }; }, before = keep();
  sitTest(t, "numbers", (k) => k < 4); t.dbg.finishRun(); assert.deepStrictEqual(keep(), before); // 11 of 15
  sitTest(t, "numbers", () => false); assert.strictEqual(t.dbg.leaveRun(), true); t.dbg.save(); assert.deepStrictEqual(keep(), before);
});

test("dialogue True/false: built from the dialogue's own lines, one true and one false", () => {
  const d = { roles: { A: "Ada", B: "Chike" } }, mkl = (who, ig, en) => ({ who, ig, en, item: { ig } });
  const lines = [mkl("A", "Ndewo!", "Hello!"), mkl("B", "Ndewo! Kedụ?", "Hello! How are you?"), mkl("A", "Adị m mma.", "I am fine.")];
  const tf = dbg.dlgTf(d, lines);
  assert.strictEqual(tf.length, 2);
  tf.forEach((x) => { assert.deepStrictEqual(json(x.q.options), ["True", "False"]); const l = lines[x.a]; assert.ok(x.q.prompt.includes(l.en)); assert.strictEqual(x.q.prompt.includes(d.roles[l.who]), x.q.answer === "True"); });
  assert.deepStrictEqual(json(dbg.dlgTf(d, lines.map((l) => Object.assign({}, l, { who: "A" })))), []); // one speaker: no question
});

test("Play a part: every turn of every story has one right line and two that clearly do not fit", () => {
  const w = {}; vm.runInNewContext(read("data/dialogues.js"), { window: w });
  const t = load({}), opts = { seen: new Set() }; t.W.DIALOGUES = w.DIALOGUES; let turns = 0, silent = 0;
  t.dbg.units.forEach((sec) => t.dbg.unitNodes(sec).filter((n) => n.kind === "dialogue").forEach((n) => {
    const lines = n.d.lines.map((l) => Object.assign({}, l, { item: t.dbg.itemForIg(l.ig, sec.id) })), who = [...new Set(lines.map((l) => l.who))];
    assert.deepStrictEqual(json(t.dbg.partRoles(n.d, lines)), [], "not before the story is finished: " + n.id);
    t.dbg.S.nodes[n.id] = { n: 1, best: 100 };
    assert.deepStrictEqual(json(t.dbg.partRoles(n.d, lines)), json(who));
    assert.deepStrictEqual(json(t.dbg.partRoles(n.d, lines.map((l) => Object.assign({}, l, { who: "A" })))), [], "one speaker: not offered");
    silent += lines.filter((l) => !l.item).length;
    who.forEach((me) => { for (let k = 0; k < 5; k++) {
      const q = t.dbg.partQueue(n.d, lines, me, opts), shownLines = q.filter((e) => e.type === "dlg-line"), mine = q.filter((e) => e.type === "dlg-part");
      assert.deepStrictEqual(json(shownLines.map((e) => e.idx)), json(lines.map((_, i) => i))); assert.strictEqual(q[q.length - 1].type, "dlg-end");
      assert.strictEqual(mine.length, lines.filter((l) => l.who === me && l.item).length, "a turn has no question: " + n.id);
      mine.forEach((e) => {
        const o = e.q.options, l = lines[e.idx]; turns++;
        assert.strictEqual(q[q.indexOf(e) + 1].idx, e.idx, "your line is shown next"); assert.strictEqual(e.q.prompt, "Say: " + l.en);
        assert.strictEqual(o.length, 3, n.id + ": " + l.ig); assert.strictEqual(new Set(o.map(dbg.plain)).size, 3, n.id + ": " + o.join(" / "));
        assert.strictEqual(o.filter((x) => x === l.ig).length, 1);
        o.filter((x) => x !== l.ig).forEach((x) => { const c = lines.find((y) => y.ig === x); assert.ok(c, "not from the story: " + x); assert.ok(!t.dbg.partClash(l, c), l.en + " / " + c.en); });
      });
    } });
  }));
  assert.ok(turns > 800); assert.ok(silent <= 1, silent + " story lines match no item, so they are shown but not asked");
  [["Yes", "Yes, I heard it"], ["Hello (respectful)", "Welcome"], ["I am fine", "I'm fine, thank you"], ["Goodbye", "See you later"], ["I agree", "It's fine (okay)"]].forEach(([a, b]) => assert.ok(t.dbg.partClash({ ig: "a", en: a }, { ig: "b", en: b }), a + " / " + b));
});

test("Stories shelf: lists every story, locked exactly as on the unit screen", () => {
  const w = {}; vm.runInNewContext(read("data/dialogues.js"), { window: w });
  const t = stage({}); t.W.DIALOGUES = w.DIALOGUES;
  const nodes = t.dbg.units.size && [...t.dbg.units.values()].flatMap((s) => t.dbg.unitNodes(s)).filter((n) => n.kind === "dialogue");
  const rows = () => { t.W.location.hash = "#stories"; t.dbg.renderRoute(); return new Map([...t.page.app.innerHTML.matchAll(/data-story="([^"]+)"[\s\S]*?<\/button>/g)].map((m) => [m[1], m[0]])); };
  const check = () => { const r = rows(); assert.strictEqual(r.size, nodes.length); nodes.forEach((n) => assert.strictEqual(r.get(n.id).includes("to open"), t.dbg.nodeState(n).locked, n.id)); return r; };
  assert.ok(check().get(nodes[0].id).includes("to open"));
  t.dbg.S.completed[nodes[0].after.id] = { times: 1, best: 100 };
  assert.ok(check().get(nodes[0].id).includes("Not read yet"));
  t.dbg.S.nodes[nodes[0].id] = { n: 1, best: 100, part: true };
  assert.ok(check().get(nodes[0].id).includes("Played a part"));
  assert.ok(t.page.app.innerHTML.includes(`1 of ${nodes.length} read`));
});

// ── Tap a word for its meaning ── the meanings are worked out here again from the data, without the app's helpers.
const split3 = (s) => s.trim().split(/\s+/);
const glossary = (() => {
  const m = new Map(), add = (it, s, max) => { const k = toks3(s); if (!k.length || k.length > max || s.includes("…")) return; const l = m.get(k.join(" ")) || m.set(k.join(" "), []).get(k.join(" ")); if (!l.includes(it)) l.push(it); };
  lessons.filter((l) => l.type !== "letters").forEach((l) => l.items.filter((it) => split3(it.ig).length <= 2).forEach((it) => [it.ig, ...(it.alt || [])].forEach((s) => add(it, s, 2))));
  C.helpers.forEach((h) => add(h, h.ig, 9));
  return m;
})();
// The words a tap on word k of a text shows: the longest phrase round it that has a meaning, not over a blank or the end of a clause.
function phraseAt(words, k, blank) {
  let best = [];
  for (let a = 0; a <= k; a++) for (let b = k; b < words.length; b++) {
    const part = words.slice(a, b + 1), key = part.map(key3);
    if (blank >= a && blank <= b || key.some((x) => !x) || part.slice(0, -1).some((w) => /[^\p{L}\p{M}'’-]$/u.test(w))) continue;
    if (glossary.has(key.join(" ")) && key.length > best.length) best = key;
  }
  return best.join(" ");
}
const real = (key) => key.replace(/1/g, "\u0323").replace(/2/g, "\u0307").normalize("NFC"); // key3 spelling -> the app's
const plainText = (h) => h.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
// What the app made tappable: one entry per word, "" for plain text.
const tapsOf = (html) => html.replace(/<span class="mi-blank".*?<\/span>/g, "_").replace(/<button type="button" class="mi-tap" data-tap="([^"]*)"[^>]*>([^<]*)<\/button>/g, (_, k) => "\u0001" + k.replace(/ /g, "\u0002")).replace(/<[^>]*>/g, "").trim().split(/\s+/).map((w) => (w[0] === "\u0001" ? plainText(w.slice(1)).split("\u0002").map(key3).join(" ") : ""));
const texts = () => { const w = {}; vm.runInNewContext(read("data/dialogues.js"), { window: w }); return Object.values(w.DIALOGUES).flat().flatMap((d) => d.lines.map((l) => ({ ig: l.ig }))); };

test("word rush: score, combo and time cap; one right option; word records only ever become due; XP capped a day", () => {
  const known = lessons.slice(0, 8), t0 = "2026-12-15T10:00:00", day = "2026-12-15", words = {};
  known.flatMap((l) => l.items).forEach((i) => { words[i.ig] = { s: 4, seen: 5, wrong: 1, last: "2026-12-14", due: "2026-12-21" }; });
  const saved = { xp: 50, streak: 2, lastActive: "2026-12-14", completed: Object.fromEntries(known.map((l) => [l.id, { times: 1, best: 90, date: "2026-12-14" }])), words };
  const t = stage({ [KEY]: JSON.stringify(saved) }, { now: t0 }), d = t.dbg, pool = d.rushPool(), before = json(d.S.words);
  assert.ok(pool.length >= 8); assert.strictEqual(load({}).dbg.rushPool().length, 0);
  // scoring: x2 from the 4th in a row, x3 from the 8th, x4 from the 12th; a miss drops the combo; at most 30 seconds are added
  const r = { combo: 0, longest: 0, score: 0, right: 0, left: 60, added: 0 }, pts = [];
  for (let k = 0; k < 40; k++) { d.rushScore(r, true); pts.push(r.points); }
  assert.deepStrictEqual(pts.slice(0, 13), [10, 10, 10, 20, 20, 20, 20, 30, 30, 30, 30, 40, 40]); assert.strictEqual(r.left, 90);
  d.rushScore(r, false); assert.deepStrictEqual([r.combo, r.longest, r.points, r.right], [0, 40, 0, 40]);
  // two different options, exactly one right, for every short word of the course
  const all = new Set(pool.map((i) => i._key));
  d.items().filter((i) => i._ctx.les.type !== "letters" && i.ig.split(" ").length <= 3).forEach((i) => {
    const q = d.rushQuestion(i, all), wrong = q.opts.find((o) => o !== i);
    assert.ok(q.opts.length === 2 && q.opts.includes(i) && wrong, i.ig);
    assert.ok(!d.enOverlap(i, wrong) && !d.picClash(i, wrong) && d.plain(i.ig) !== d.plain(wrong.ig) && i.en !== wrong.en, i.ig + " / " + wrong.ig);
    if (q.pics) assert.ok(q.opts.every((o) => o.img), i.ig);
  });
  // a whole round, the first word missed
  const play = (miss) => {
    d.startRush(); const R = d.R; d.beginRush(); let first = null, seen = 0;
    for (let k = 0; k < 2000 && d.R; k++) {
      t.run(200); if (!d.R || R.q.done) continue;
      const it = R.q.it; if (it === first) seen++;
      const no = !!miss && !first; if (no) first = it;
      d.answerRush(R.q.opts.findIndex((o) => (o === it) !== no));
    }
    assert.ok(!d.R, "the round ends"); if (miss) assert.ok(seen, "a missed word comes back"); return { R, first };
  };
  const { R, first } = play(true), after = json(d.S.words);
  assert.ok(R.right > 20); assert.strictEqual(d.S.rush.best, R.score);
  before[first._key].due = day; assert.deepStrictEqual(after, before);
  assert.strictEqual(d.S.xp, 60); assert.strictEqual(d.S.streak, 3);
  play(); play(); assert.strictEqual(d.S.xp, 70); assert.strictEqual(d.S.xpByDay[day], 20); assert.deepStrictEqual(json(d.S.words), before);
  // Back pauses first and stops the clock; leaving then changes nothing
  const kept = t.ls[KEY]; d.startRush(); d.beginRush(); t.run(3000); const left = d.R.left; assert.ok(left < 60);
  assert.strictEqual(d.leaveRun(), false); t.run(5000); assert.strictEqual(d.R.left, left); assert.strictEqual(d.leaveRun(), true); assert.strictEqual(t.ls[KEY], kept);
  const ok = { xp: 0, completed: {}, words: {} };
  assert.ok(d.okState({ ...ok, rush: { best: 90 } })); assert.ok(d.okState(json(d.S)));
  [null, 5, [], { best: "9" }, { best: -1 }, { calm: NaN }, { xp: "<b>" }, { day: 5 }].forEach((rush) => assert.ok(!d.okState({ ...ok, rush }), JSON.stringify(rush)));
});

test("journey: old saves fill in quietly, a day is kept once reached, each new milestone shows once, none is impossible", () => {
  const now = "2026-12-21T10:00:00", day = "2026-12-21", A = lessons[0], items50 = [...new Set(lessons.flatMap((l) => l.items))].slice(0, 50), w = (s) => ({ s, seen: 5, wrong: 0, last: "2026-12-20", due: "2026-12-30" });
  const base = { xp: 0, completed: {}, words: {} }, start = (d) => load({ [KEY]: JSON.stringify({ ...base, ...d }) }, null, { now });
  // an old save: reached ones get no invented day and no message
  const old = start({ streak: 2, completed: { [A.id]: { times: 1, best: 90, date: "2026-12-01" } }, xpByDay: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((k) => ["2026-11-0" + k, 10])) });
  assert.deepStrictEqual(json(old.dbg.S.marks), { lesson: "", streak7: "" }); assert.strictEqual(old.dbg.newMarks(), "");
  assert.strictEqual(old.dbg.save(), true); assert.ok(old.dbg.okState(JSON.parse(old.ls[KEY])));
  // the 50th word counts at strength 3, is dated and shown once, and stays when words fade
  const words = Object.fromEntries(items50.map((it) => [it.ig, w(3)])), last = items50[49].ig;
  const t = start({ words: { ...words, [last]: w(2) } }), d = t.dbg;
  assert.strictEqual(d.knownWords(), 49); assert.ok(!("words50" in d.S.marks));
  d.save(() => { d.S.words[last].s = 3; }); assert.strictEqual(d.knownWords(), 50); assert.strictEqual(d.S.marks.words50, day);
  assert.ok(d.newMarks().includes("50 words")); assert.strictEqual(d.newMarks(), "");
  d.save(() => { Object.values(d.S.words).forEach((x) => { x.s = 0; }); }); assert.strictEqual(d.knownWords(), 0);
  assert.strictEqual(JSON.parse(t.ls[KEY]).marks.words50, day); assert.strictEqual(d.newMarks(), "");
  // a finished course with everything played reaches all of them, and the top level
  const W = {}; vm.runInNewContext(read("data/dialogues.js"), { window: W });
  const all = start({ completed: Object.fromEntries(lessons.map((l) => [l.id, { times: 1, best: 90 }])), words: Object.fromEntries(lessons.flatMap((l) => l.items).map((it) => [it.ig, w(3)])),
    nodes: { ["ur:" + C.sections[1].id]: { n: 1, best: 80, passed: true }, ...Object.fromEntries(Object.values(W.DIALOGUES).flat().map((x) => [x.id, { n: 2, best: 90, part: true }])) },
    streak: 30, daily: { [day]: { score: 10, total: 10 } }, family: { x: { v: "yes" } }, rush: { combo: 12 } }).dbg;
  assert.deepStrictEqual(Object.keys(all.S.marks).sort(), json(all.MARKS.map((m) => m.id)).sort());
  assert.ok(all.knownWords() >= all.LEVELS[all.LEVELS.length - 1].at); assert.deepStrictEqual(json(all.LEVELS.map((l) => l.at)), [0, 10, 25, 50, 100, 250, 500, 1000]);
  assert.ok(d.okState({ ...base, marks: { lesson: "", story: day } }));
  [null, [], "x", { a: 5 }, { a: "<b>" }, { a: "2026-1-1" }].forEach((marks) => assert.ok(!d.okState({ ...base, marks }), JSON.stringify(marks)));
  assert.ok(!d.okState({ ...base, rush: { combo: "12" } }));
});

test("sharp ears: pairs differ in one contrast only and have two recordings; weak contrasts come more often; words untouched; saved field checked", () => {
  const words = Object.fromEntries(lessons[0].items.map((i) => [i.ig, { s: 2, seen: 3, wrong: 1, last: "2026-12-01", due: "2026-12-30" }]));
  const t = stage({ [KEY]: JSON.stringify({ xp: 0, completed: {}, words }) }, { now: "2026-12-15T10:00:00" }), d = t.dbg, cs = d.earContrasts(), A = t.W.AUDIO;
  const file = (i) => A[Object.keys(A).find((k) => k.normalize("NFC") === i.ig.normalize("NFC"))].file, bytes = (i) => fs.readFileSync(path.join(ROOT, file(i)));
  assert.strictEqual(cs[0].id, "dots"); assert.ok(cs.length >= 4);
  cs.forEach((c) => {
    assert.ok(c.pairs.length >= 3, c.id);
    c.pairs.forEach(({ a, b, at }) => {
      const name = a.ig + " / " + b.ig;
      assert.ok(!a.unsure && !b.unsure && at.length && !/\s/.test(a.ig + b.ig), name);
      assert.ok(!bytes(a).equals(bytes(b)), "same recording: " + name);
      // with the two letters of each set made equal, nothing else may differ
      const same = (ig) => c.sets.reduce((s, [x, y]) => s.replaceAll(y, x), d.strictKey(ig));
      assert.strictEqual(same(a.ig), same(b.ig), name); assert.notStrictEqual(d.strictKey(a.ig), d.strictKey(b.ig), name);
    });
  });
  const count = (id) => d.planEars().filter((x) => x.id === id).length, plan = d.planEars();
  assert.strictEqual(plan.length, 10); assert.strictEqual(new Set(plan.map((x) => x.a.ig + "/" + x.b.ig)).size, 10); assert.ok(plan.every((x) => x.ask === x.a || x.ask === x.b));
  cs.forEach((c) => assert.ok(count(c.id) >= 1, c.id));
  const before = json(d.S.words), usual = count("a-o-dotted");
  // a round: the dots always wrong, the rest right
  const play = (dots) => {
    d.startEars(); const R = d.R; d.answerEars(0); assert.strictEqual(R.answered, 0, "no answer before the sound");
    while (d.R && R.i < R.queue.length) { const x = R.queue[R.i]; t.run(1000); d.answerEars(((x.ask === x.b) === (dots || x.id !== "dots")) ? 1 : 0); assert.ok(R.state.answered); R.i++; if (R.queue[R.i]) d.openEars(); }
    d.finishEars(); assert.ok(!d.R); return R;
  };
  const R = play(false); assert.ok(R.correct < 10 && R.correct > 4);
  assert.ok(d.S.ears.weak.dots >= 2 && d.S.ears.weak["a-o-dotted"] === 0); assert.strictEqual(d.S.xp, Math.min(5, Math.ceil(R.correct / 2))); assert.strictEqual(d.S.streak, 1);
  d.S.ears.weak = { "a-o-dotted": 5 }; assert.ok(count("a-o-dotted") > usual, "a weak contrast comes more often");
  play(true); play(true); assert.strictEqual(d.S.xpByDay["2026-12-15"], 10, "daily cap");
  assert.deepStrictEqual(json(d.S.words), before);
  // stopping before any answer saves nothing
  const kept = t.ls[KEY]; d.startEars(); d.finishEars(); assert.strictEqual(t.ls[KEY], kept);
  // a clip that fails closes the choices again
  d.startEars(); t.audio.block = true; t.run(1000); d.answerEars(0); assert.strictEqual(d.R.answered, 0);
  const ok = { xp: 0, completed: {}, words: {} };
  assert.ok(d.okState(ok)); assert.ok(d.okState({ ...ok, ears: {} })); assert.ok(d.okState(json(d.S)));
  [null, 5, [], { xp: -1 }, { xp: "1" }, { day: 5 }, { weak: [] }, { weak: { dots: 9 } }, { weak: { dots: "<b>" } }, { weak: { dots: 1.5 } }].forEach((ears) => assert.ok(!d.okState({ ...ok, ears }), JSON.stringify(ears)));
});

test("tap a word: the longest phrase with a meaning wins, in every item, story line and helper example", () => {
  const all = items.filter((i) => !isRead(i._ctx.les)).concat(texts(), C.helpers.map((h) => ({ ig: h.from }))); let seen = 0;
  all.forEach((it) => { const w = split3(it.ig); assert.deepStrictEqual(tapsOf(dbg.tapHtml(it)), w.map((_, k) => phraseAt(w, k, -1)), it.ig); seen += w.length; });
  assert.ok(seen > 2000);
  const tap = (ig, o) => tapsOf(dbg.tapHtml({ ig }, o));
  assert.deepStrictEqual(tap("nwa nwoke"), ["nwa nwoke", "nwa nwoke"]); assert.deepStrictEqual(tap("nwa nwoke", { blank: 1 }), ["nwa", ""]);
  assert.deepStrictEqual(tap("nwa. Nwoke"), ["nwa", "nwoke"], "not over a full stop"); assert.deepStrictEqual(tap("zzz"), [""]);
  items.filter((i) => isRead(i._ctx.les)).forEach((i) => assert.ok(!dbg.tapHtml(i).includes("<button"), "reading and letters stay plain: " + i.ig));
  // how much has a meaning
  const miss = {}; let words = 0, found = 0;
  items.filter((i) => long3(i) && !isRead(i._ctx.les)).forEach((i) => tapsOf(dbg.tapHtml(i)).forEach((k, n) => { const w = split3(i.ig)[n]; if (!key3(w)) return; words++; if (k) found++; else { const x = w.toLowerCase().replace(/[^\p{L}\p{M}]+$/u, ""); miss[x] = (miss[x] || 0) + 1; } }));
  console.log("    words with a meaning in items of 3+ words: " + found + " of " + words + " (" + Math.round(100 * found / words) + "%); most common without: " + Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 20).map((x) => x.join(" ")).join(", "));
});

test("tap a word: no match reaches over the blank, for every position in every item and every pattern", () => {
  let n = 0;
  const told = {}, igOf = (key) => (told[key] ||= [...dbg.meaningHtml(real(key)).matchAll(/mi-ig-em">([^<]*)</g)].flatMap((m) => toks3(plainText(m[1])))); // the Igbo in a bubble
  const check = (it, blank) => {
    const w = split3(it.ig), got = tapsOf(dbg.tapHtml(it, { blank })), gone = key3(w[blank]), seen = w.filter((_, k) => k !== blank).map(key3); n++;
    assert.deepStrictEqual(got, w.map((_, k) => (k === blank ? "" : phraseAt(w, k, blank))), it.ig + " without word " + blank);
    got.filter(Boolean).forEach((key) => assert.ok(!gone || seen.includes(gone) || !igOf(key).includes(gone), it.ig + " without word " + blank + ": " + key + " shows it"));
  };
  items.filter((i) => !isRead(i._ctx.les)).forEach((it) => split3(it.ig).forEach((_, k) => check(it, k)));
  lessons.forEach((l) => { for (let k = 0; k < 5; k++) { const p = dbg.findPattern(dbg.findLesson(l.id).les); if (p) check(p.target, p.blankIdx); } });
  assert.ok(n > 2000);
});

test("tap a word: every meaning of a spelling, the being-checked flag, only real recordings, nothing longer than two words", () => {
  let several = 0, flagged = 0, silent = 0;
  glossary.forEach((list, key) => {
    const html = dbg.meaningHtml(real(key)), clips = new Set(Object.values(base.W.AUDIO).map((a) => a.file));
    if (new Set(list.map((i) => i.en)).size > 1) several++;
    list.forEach((it) => assert.ok(plainText(html).includes(it.en), key + ": " + it.en));
    assert.strictEqual((html.match(/being checked/g) || []).length >= 1, list.some((i) => i.unsure), key); if (list.some((i) => i.unsure)) flagged++;
    const sounds = [...html.matchAll(/data-audio="([^"]*)"/g)].map((m) => m[1]); sounds.forEach((f) => assert.ok(clips.has(f)));
    assert.ok(!html.includes("href="), "no link out instead of a recording"); if (!sounds.length) silent++;
  });
  assert.ok(several > 5 && flagged > 5 && silent > 5);
  items.filter((i) => split3(i.ig).length >= 3).forEach((i) => assert.ok(!glossary.get(toks3(i.ig).join(" "))?.includes(i)));
  const old = load({}, null, { env: { HTMLElement: function () {} } }); assert.ok(!old.dbg.tapHtml({ ig: "nwa nwoke" }).includes("<button"), "a browser without popovers shows plain text");
});

test("tap a word: looking costs nothing, but a right answer after it does not raise the word or move its date", () => {
  const ids = { next: { focus() {} }, cont: { focus() {} }, foot: { setAttribute() {}, innerHTML: "" } }, page = new Proxy({ innerHTML: "" }, { get: (o, k) => (k in o ? o[k] : stub[k]) });
  const it = items.find((i) => i.ig === "nne"), old = { s: 2, seen: 3, wrong: 0, last: "2026-12-01", due: "2026-12-10" };
  const run = (rec, steps, type) => {
    const t = load({ [KEY]: JSON.stringify({ xp: 0, completed: {}, words: rec ? { nne: rec } : {} }) }, null, { ids, app: page, now: "2026-12-17T10:00:00" }), mine = t.dbg.items().find((i) => i.ig === "nne");
    t.dbg.startLevel(it._ctx.les.id, "meet"); const R = t.dbg.R; R.queue = [{ type: "card", text: "" }, { type: type || "mc-ig2en", item: mine, lesson: mine._ctx.les }, { type: "card", text: "" }]; R.i = 0; R.correct = R.wrong = 0;
    ids.next.onclick(); if (R.i === 0) ids.next.onclick(); page.shown = page.innerHTML;
    const word = { dataset: { tap: "nne" }, after() {}, focus() {}, isConnected: true };
    steps.forEach((s) => { if (s === "look") t.emit("doc:click", { target: { closest: (q) => (q.includes("mi-tap") ? word : null) } }); else t.dbg.submit(s, "nne"); });
    return { w: JSON.parse(t.ls[KEY]).words.nne, R };
  };
  let r = run(old, ["look", true]); assert.deepStrictEqual(r.w, { ...old, seen: 4 }); assert.strictEqual(r.R.correct, 1); assert.strictEqual(r.R.missed.size, 0);
  assert.ok(page.shown.includes('data-tap="nne"') && ids.foot.innerHTML.includes('data-tap="nne"'), "the question and its answer sheet can be tapped");
  r = run(null, ["look", true]); assert.deepStrictEqual(r.w, { s: 0, seen: 1, wrong: 0, due: "2026-12-17" });
  r = run(old, ["look", false]); assert.deepStrictEqual(r.w, { s: 0, seen: 4, wrong: 1, last: "2026-12-17", due: "2026-12-17" }); assert.strictEqual(r.R.wrong, 1);
  r = run(old, [true, "look"]); assert.strictEqual(r.w.s, 3); assert.strictEqual(r.w.last, "2026-12-17");
  run(old, [], "mc-en2ig"); assert.ok(!page.shown.includes("mi-tap"), "answer options are not tappable");
  run(old, [], "type"); assert.ok(!page.shown.includes("mi-tap"));
});

test("pictures: on the card and answer sheet of a word that has one, and a picture question with English alt text only", () => {
  const ids = { next: { focus() {} }, cont: { focus() {} }, check: {}, foot: { setAttribute() {}, innerHTML: "" } }, page = new Proxy({ innerHTML: "" }, { get: (o, k) => (k in o ? o[k] : k === "querySelectorAll" ? () => [] : stub[k]) });
  const show = (ig, type) => {
    const t = load({}, null, { ids, app: page }), it = t.dbg.items().find((i) => i.ig === ig);
    t.dbg.startLevel(it._ctx.les.id, "meet"); const R = t.dbg.R; R.queue = [{ type: "card", text: "" }, { type, item: it, lesson: it._ctx.les, pics: t.dbg.picOpts(it) || undefined }]; R.i = 0; ids.next.onclick();
    const html = page.innerHTML; ids.foot.innerHTML = ""; if (type !== "intro") t.dbg.submit(true, it.ig);
    return { html, sheet: ids.foot.innerHTML, it };
  };
  const alts = (h) => [...h.matchAll(/<img [^>]*alt="([^"]*)"/g)].map((m) => m[1]);
  let r = show("nwoke", "intro"); assert.deepStrictEqual(alts(r.html), ["man"]); assert.ok(/loading="lazy"/.test(r.html) && /width="320" height="320"/.test(r.html));
  assert.ok(!show("nne", "intro").html.includes("<img"), "a word without a picture looks as before");
  r = show("nwa nwoke", "pic-mc"); const a = alts(r.html);
  assert.ok(a.length >= 3 && a.length <= 4 && a.includes("boy"), a.join(", ")); assert.ok(!r.sheet.includes("<img"), "a right picture answer adds no picture to the sheet");
  const igs = new Set(items.map((i) => i.ig.toLowerCase())); a.forEach((x) => assert.ok(!igs.has(x.toLowerCase()) || x === "Igbo", "alt is English: " + x));
  assert.ok(alts(show("ji", "mc-en2ig").sheet).includes("yam"), "the answer sheet shows the picture");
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

test("Slow plays the clip at 0.7 and every other play is at normal speed; no button without a recording", () => {
  const t = stage({}), rates = [], play = t.player.play, sec = t.C.sections.find((s) => s.id === "family");
  t.player.load = function () { this.playbackRate = 1; }; // as browsers do
  t.player.play = function () { rates.push(this.playbackRate); return play.call(this); };
  const press = (dataset) => { const b = { dataset, classList: { add() {}, remove() {} } }; t.emit("doc:click", { target: { closest: (q) => (q.includes("button[data-audio]") ? b : null) }, preventDefault() {}, stopPropagation() {} }); };
  press({ audio: "a.mp3", slow: "" }); press({ audio: "a.mp3" }); press({ audio: "a.mp3", slow: "" }); t.dbg.playClip("a.mp3", null, true); press({ audio: "b.mp3", slow: "" });
  assert.deepStrictEqual(rates.splice(0), [0.7, 1, 0.7, 1, 0.7]);
  t.begin(sec); t.run(60000); assert.ok(rates.length && rates.every((r) => r === 1), "Listen and speak is at normal speed");
  const next = { focus() {} }, page = new Proxy({ innerHTML: "" }, { get: (o, k) => (k in o ? o[k] : k === "querySelectorAll" ? () => [] : stub[k]) }), u = load({}, null, { ids: { next }, app: page });
  const card = (it, type) => { u.dbg.startLevel("intro-iam", "meet"); const R = u.dbg.R; R.queue = [{ type: "card", text: "" }, { type, item: it, lesson: it._ctx.les }]; R.i = 0; next.onclick(); return page.innerHTML; };
  const its = u.dbg.items(), voiced = its.find((i) => u.dbg.okListenTap(i)), mute = its.find((i) => i._ctx.les.type !== "letters" && !Object.keys(u.W.AUDIO).some((k) => k.normalize("NFC") === i.ig.normalize("NFC")) && !i.alt);
  ["intro", "listen-mc", "listen-tap"].forEach((type) => assert.ok(/<button[^>]*data-slow/.test(card(voiced, type)), type));
  assert.ok(!card(mute, "intro").includes("data-slow"));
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
  if (GROUP !== "rest") return console.log(DONE);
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
  { // family voices: this fake browser has no IndexedDB, so every clip is unreadable
    const s = stage({ [KEY]: JSON.stringify({ xp: 5, completed: {}, words: {}, family: { "Mba": { v: "diff" } } }) }), file = s.W.AUDIO["Ndewo"].file, silent = lessons.flatMap((l) => l.items).find((it) => !s.W.AUDIO[it.ig]).ig;
    await s.dbg.playVoice("Ndewo"); assert.ok(s.log.pop().play.endsWith(file), "falls back to the app's recording");
    const plays = s.log.length; await s.dbg.playVoice("Mba"); await s.dbg.playVoice(silent); assert.strictEqual(s.log.length, plays, "never the app's word as the family's version");
    assert.strictEqual(s.toasts.filter((x) => x === "Could not play this sound.").length, 2);
    const late = s.dbg.playVoice("Ndewo"); s.dbg.stopAudio(); await late; assert.strictEqual(s.log.length, plays, "stopped while loading");
    n++; console.log("ok  family voices: a clip that cannot be read falls back to the app's recording");
  }
  n++; console.log("ok  listen: an empty recording counts as missing, and a unit without working recordings says so");
  { // saving every recording for offline use
    const s = stage({}), d = s.dbg, kept = new Set(), where = (f) => new URL(f, "https://example.org/").pathname;
    const cache = { keys: async () => [...kept].map((p) => ({ url: "https://example.org" + p })), match: async (p) => kept.has(p), delete: async (p) => kept.delete(p) };
    assert.ok(read("sw.js").includes(`const AUDIO_CACHE = "${d.AUDIO_CACHE}"`), "the page and sw.js name the same cache");
    assert.strictEqual(Math.round(d.clipFiles.reduce((sum, f) => sum + fs.statSync(path.join(ROOT, f)).size, 0) / 1e6), d.CLIP_MB, "the size stated before saving");
    let busy = 0, most = 0, online = true, got = 0;
    s.W.fetch = async (f) => { most = Math.max(most, ++busy); await new Promise(setImmediate); busy--; if (!online) throw new TypeError("offline"); kept.add(where(f)); return { ok: true, headers: { get: () => "audio/mpeg" } }; };
    const run = new AbortController();
    await d.saveClips(await d.unsavedClips(cache), cache, run.signal, () => { if (++got === 10) run.abort(); });
    assert.ok(most === 4 && kept.size < 20, "4 at a time, and Stop stops");
    const left = await d.unsavedClips(cache); assert.strictEqual(left.length, d.clipFiles.length - kept.size, "carries on where it stopped");
    online = false; const before = kept.size; assert.ok(await d.saveClips(left, cache, new AbortController().signal, () => {})); assert.strictEqual(kept.size, before);
    online = true; assert.strictEqual(await d.saveClips(left, cache, new AbortController().signal, () => {}), null); assert.strictEqual((await d.unsavedClips(cache)).length, 0);
    n++; console.log("ok  offline sound: saves every recording once, 4 at a time, and stops and carries on cleanly");
  }
  console.log(DONE);
})();
