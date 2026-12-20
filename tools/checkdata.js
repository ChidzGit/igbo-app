/* Data checks run on every pull request. Run from the project folder: node tools/checkdata.js
   Plain node, no dependencies. Prints one plain-English line per problem and exits 1 if there is any.
   Needs origin/main to compare against: git fetch origin main */
const vm = require("vm"), fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const problems = [];
const fail = (m) => problems.push(m);
const dupes = (list) => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];

function parseCurriculum(src) {
  const w = {};
  vm.runInNewContext(src, { window: w });
  const c = w.CURRICULUM;
  if (!c || !Array.isArray(c.sections) || !c.sections.length) throw new Error("data/curriculum.js has no sections");
  return { c, lessons: c.sections.flatMap((s) => s.lessons.map((l) => l.id)), sections: c.sections.map((s) => s.id) };
}

// Retired ids are written in the header comment as "RETIRED ... ids (...): a, b, c." (whole ids, comma separated).
function retiredIds(src) {
  const head = src.slice(0, src.indexOf("*/"));
  const ids = new Set();
  for (const m of head.matchAll(/RETIRED[^:]*:([^.]*)\./g)) for (const id of m[1].split(/[\s,]+/).filter(Boolean)) ids.add(id);
  return ids;
}

// Pages is case-sensitive but Windows is not, so compare each path segment with the real directory listing.
const listings = new Map();
function existsExact(rel) {
  let dir = ROOT;
  for (const seg of rel.split("/").filter(Boolean)) {
    if (!listings.has(dir)) listings.set(dir, fs.existsSync(dir) ? fs.readdirSync(dir) : []);
    if (!listings.get(dir).includes(seg)) return false;
    dir = path.join(dir, seg);
  }
  return true;
}

// a. the curriculum itself
const src = fs.readFileSync(path.join(ROOT, "data/curriculum.js"), "utf8");
const cur = parseCurriculum(src);
if (!cur.lessons.length) fail("Found no lessons in data/curriculum.js, so the checks below would mean nothing.");
for (const id of dupes(cur.lessons)) fail(`Lesson id "${id}" is used by more than one lesson.`);
for (const id of dupes(cur.sections)) fail(`Section id "${id}" is used by more than one section.`);
const inStages = cur.c.stages.flatMap((s) => s.units);
const path_ = cur.c.sections.filter((s) => !s.reference).map((s) => s.id);
if (!inStages.length) fail("No stage lists any unit.");
for (const id of path_) if (!inStages.includes(id)) fail(`Section "${id}" is on the Learn path but no stage lists it.`);
for (const id of inStages) if (!path_.includes(id)) fail(`A stage lists "${id}" but there is no such section (or it is a reference section).`);
for (const id of dupes(inStages)) fail(`Section "${id}" is listed in more than one stage.`);

// b. ids that were published must never vanish or come back
const retired = retiredIds(src);
if (!retired.size) fail("Found no retired ids in the header of data/curriculum.js. Did its format change?");
for (const id of retired) {
  if (cur.lessons.includes(id)) fail(`Lesson id "${id}" is listed as retired but a lesson uses it again.`);
  if (cur.sections.includes(id)) fail(`Section id "${id}" is listed as retired but a section uses it again.`);
}
let old = null;
try {
  old = parseCurriculum(execFileSync("git", ["show", "origin/main:data/curriculum.js"], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 26 }));
} catch (e) {
  fail("Could not read data/curriculum.js from origin/main, so removed ids cannot be checked. Run: git fetch origin main");
}
if (old) {
  if (!old.lessons.length || !old.sections.length) fail("origin/main has no lessons or sections to compare with.");
  for (const id of old.lessons) if (!cur.lessons.includes(id) && !retired.has(id)) fail(`Lesson id "${id}" is on main but missing here, and it is not in the retired list in the header of data/curriculum.js. Saved progress uses it.`);
  for (const id of old.sections) if (!cur.sections.includes(id) && !retired.has(id)) fail(`Section id "${id}" is on main but missing here, and it is not in the retired list in the header of data/curriculum.js. Saved progress uses it.`);
}

// c. every recording in data/audio.js is on disk
const aw = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/audio.js"), "utf8"), { window: aw });
const clips = Object.entries(aw.AUDIO || {});
if (!clips.length) fail("Found no recordings in data/audio.js, so the check would mean nothing.");
for (const [word, e] of clips) {
  if (!e || typeof e.file !== "string" || !e.file) fail(`Recording for "${word}" in data/audio.js has no file.`);
  else if (!existsExact(e.file)) fail(`Recording for "${word}" points at ${e.file}, which is not in the repository (check spelling and capital letters).`);
}

// c2. every word picture is on disk
const pics = cur.c.sections.flatMap((s) => s.lessons.flatMap((l) => (l.items || []).filter((it) => "img" in it)));
for (const it of pics) if (typeof it.img !== "string" || !existsExact(it.img)) fail(`Picture for "${it.ig}" points at ${it.img}, which is not in the repository (check spelling and capital letters).`);

// d. every file the service worker precaches is on disk
const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
const m = sw.match(/const SHELL = (\[[\s\S]*?\]);/);
const shell = m ? vm.runInNewContext(m[1]) : [];
if (!shell.length) fail("Found no SHELL list in sw.js, so the check would mean nothing.");
for (const f of shell) if (f !== "./" && !existsExact(f)) fail(`sw.js SHELL lists ${f}, which is not in the repository (check spelling and capital letters). The app would fail to install offline.`);

if (problems.length) {
  console.error(problems.map((p) => "FAIL  " + p).join("\n") + `\n\n${problems.length} problem(s) found.`);
  process.exit(1);
}
console.log(`ok  ${cur.lessons.length} lessons, ${cur.sections.length} sections, ${retired.size} retired ids, ${clips.length} recordings, ${pics.length} pictures, ${shell.length} shell files`);
