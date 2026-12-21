/* Mmụta Igbo — a small Duolingo-style trainer. No build step, no server: open index.html. */
(function () {
  "use strict";

  const C = window.CURRICULUM;
  const STORE_KEY = "mmuta-igbo-v1", BACKUP_KEY = STORE_KEY + "-backup", CORRUPT_KEY = STORE_KEY + "-corrupt";
  const app = document.getElementById("app");
  if (!C || !C.sections) { app.innerHTML = '<p class="text-body">Could not load the lessons. Check your connection and reload the page.</p>'; return; }
  const SRS_DAYS = [0, 1, 2, 4, 7, 14];
  const DAILY_LEN = 10;

  /* ───────────── helpers ───────────── */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = (a, n) => shuffle(a).slice(0, n);
  const memo = (f) => { const m = new Map(); return (s) => { let r = m.get(s); if (r === undefined) { r = f(s); m.set(s, r); } return r; }; }; // pure string -> string helpers used in hot loops
  const today = () => dayKey(new Date());
  function dayKey(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function addDays(key, n) { const [y, m, d] = key.split("-").map(Number); const dt = new Date(y, m - 1, d); dt.setDate(dt.getDate() + n); return dayKey(dt); }
  // Toast duration comes from the dur-toast design token (falls back to 2200ms).
  const durBase = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--dur-base")) || 250;
  const toastMs = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--dur-toast")) || 2200;
  function toast(msg) { const t = document.createElement("div"); t.className = "mi-toast text-body"; t.setAttribute("role", "status"); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), toastMs()); }

  // Screen readers need the language. One place tags every rendered .mi-ig; named elements have English labels, so they are left alone.
  const tagIgbo = (root) => root.querySelectorAll(".mi-ig:not([lang]):not([aria-label]), #built.mi-ig > :not([lang])").forEach((el) => el.setAttribute("lang", "ig"));
  if (window.MutationObserver) new MutationObserver(() => tagIgbo(document)).observe(document.body, { childList: true, subtree: true });

  // One live region that is always on the page (index.html): a region added along with its text is often not read.
  const announce = (html) => { const el = document.getElementById("say"); if (el) el.innerHTML = html; };
  function announceSheet(sheet) {
    const copy = sheet.cloneNode?.(true);
    if (!copy) return;
    copy.querySelectorAll("button, a").forEach((b) => b.matches(".mi-tap") ? b.replaceWith(b.textContent) : b.remove()); // words stay, controls go
    tagIgbo(copy);
    announce(copy.innerHTML);
  }

  /* Interface icons: inline SVG, 24×24, 2px round stroke, currentColor (design system v2). */
  const svg = (inner, cls) => `<svg class="mi-icon${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
  const ICON = {
    speaker: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/>'),
    stop: svg('<rect x="7" y="7" width="10" height="10" rx="2"/>', "mi-icon--fill"),
    flame: svg('<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z"/>'),
    star: svg('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
    search: svg('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>'),
    trophy: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4M8 20h8"/>'),
    test: svg('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9z"/><path d="M9 14l2 2 4-4"/>'),
    dumbbell: svg('<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>'),
    chat: svg('<path d="M4 5h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9l-4 3.5V14a2 2 0 0 1-1-1.7V7a2 2 0 0 1 1-2z"/><path d="M19 9h1a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1v3l-3-3h-5"/>'),
    book: svg('<path d="M4 19V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M8 7h8"/>')
  };
  const flagHtml = (full, said) => `<span class="mi-flag text-label" lang="en" title="Waiting for a native speaker to confirm"${full ? "" : ' role="img" aria-label="Being checked"'}>⚑${full ? said ? " family answered" : " being checked" : ""}</span>`;
  // Last 7 days as a streak row: a day counts when any XP was earned on it.
  function weekRow() {
    const names = ["S", "M", "T", "W", "T", "F", "S"], t = today();
    let html = "";
    const active = []; // role="img" hides the dots, so the name lists the days
    for (let i = 6; i >= 0; i--) {
      const d = addDays(t, -i), [y, m, dd] = d.split("-").map(Number), on = (S.xpByDay[d] || 0) > 0;
      if (on) active.push(new Date(y, m - 1, dd).toLocaleDateString("en-GB", { weekday: "long" }));
      html += `<div class="mi-week-day${on ? " is-on" : ""}${i === 0 ? " is-today" : ""}"><span class="mi-week-dot">${on ? ICON.check : ""}</span><span class="text-caption">${names[new Date(y, m - 1, dd).getDay()]}</span></div>`;
    }
    return `<div class="mi-week" role="img" aria-label="Active days this week: ${active.join(", ") || "none"}">${html}</div>`;
  }

  // Answer normalising: tone marks are always ignored; dots (ị ọ ụ ṅ) count, but a
  // dot-less answer is accepted with a warning.
  const TONES = /[̀́̂̄̌]/g;
  const DOTS = /[̣̇]/g;
  const strictKey = memo((s) => String(s).normalize("NFD").replace(TONES, "").toLowerCase().replace(/[^\p{L}̣̇]/gu, "").normalize("NFC"));
  function looseKey(s) { return strictKey(s).normalize("NFD").replace(DOTS, ""); }
  const listenUrl = (w) => "https://nkowaokwu.com/search?word=" + encodeURIComponent(String(w).replace(/[?!.,…]/g, "").trim());

  /* ───────────── native-speaker audio (Lingua Libre via Commons + Nkọwa okwu dataset, data/audio.js) ───────────── */
  const AUDIO = (window.AUDIO && typeof window.AUDIO === "object") ? window.AUDIO : {};
  // Exact lookup only (tone marks kept, NFC): no sound is better than another tone's clip.
  // Family recordings (source "parent") always win.
  const nfc = (s) => String(s).normalize("NFC");
  const audioExact = {};
  Object.keys(AUDIO).forEach((k) => { if (AUDIO[k] && AUDIO[k].file) audioExact[nfc(k)] = AUDIO[k]; });
  function audioFor(it) {
    if (!it) return null;
    const words = [it.ig, ...(it.alt || [])];
    for (const w of words) { const a = audioExact[nfc(w)]; if (a && a.source === "parent") return a; }
    return audioExact[nfc(it.ig)] || null; // an alternative answer may be a different spoken word
  }
  // One shared, never-attached Audio element (no native controls bar). Every 🔊 press
  // stops whatever is playing, rewinds to 0 and calls play() synchronously inside the
  // click handler, which is what iOS Safari needs to allow playback.
  let player = null, playingBtn = null, playToken = 0, playFail = null, hooks = null, stallTimer = null;
  const SLOW = 0.7; // the browser keeps the pitch, so the tones stay
  const STALL_MS = 12000; // with hooks: give up after this long without playback progress
  function dropHooks() { hooks = null; clearTimeout(stallTimer); }
  function watchStall() {
    clearTimeout(stallTimer);
    const token = playToken;
    stallTimer = setTimeout(() => { player.removeAttribute("src"); handleAudioFail(token); }, STALL_MS); // without src the next try loads afresh
  }
  function clearPlaying() { if (playingBtn) playingBtn.classList.remove("is-playing"); playingBtn = null; }
  function handleAudioFail(token) {
    if (token !== playToken) return;
    const cb = playFail; playFail = null; dropHooks();
    clearPlaying();
    if (cb) cb();
  }
  function getPlayer() {
    if (player) return player;
    player = new Audio();
    player.preload = "auto";
    player.controls = false;
    player.setAttribute("playsinline", "");
    player.setAttribute("webkit-playsinline", "");
    player.addEventListener("ended", () => {
      if (hooks && !player.ended) return; // late event from before a restart
      const cb = hooks?.ended; playFail = null; dropHooks();
      clearPlaying();
      cb?.();
    });
    player.addEventListener("pause", () => { if (hooks && player.paused && !player.ended) hooks.paused(); });
    player.addEventListener("timeupdate", () => { if (hooks) watchStall(); });
    player.addEventListener("error", () => handleAudioFail(playToken));
    return player;
  }
  // "Say it along": the clip three times, each gap as long as the clip. Stopping the audio or playing any other clip ends it.
  let along = null;
  function endAlong() { const a = along; along = null; if (a) { clearTimeout(a.timer); a.done(); } }
  function sayAlong(file, show) { // show(text): what to do now, "" when it is over
    if (along) return stopAudio();
    stopAudio();
    let n = 0;
    const play = () => {
      n++; show(`Say it with the speaker: ${n} of 3`);
      playClip(file, null, false, { along: true, paused: stopAudio, failed: () => { endAlong(); toast("Could not play this sound."); },
        ended: () => { if (n === 3) return endAlong(); show("Now say it yourself"); along.timer = setTimeout(play, 1000 * (Number.isFinite(player.duration) ? player.duration : 1)); } });
    };
    along = { timer: null, done: () => show("") };
    play();
  }
  function stopAudio() { endAlong(); playToken++; freeVoices(); playFail = null; dropHooks(); if (player) { try { player.pause(); } catch (e) {} } clearPlaying(); }
  // Optional on = { ended, failed, paused }: called for this clip only, never after stopAudio or another playClip.
  function playClip(file, btn, auto, on, rate = 1) {
    if (!on?.along) endAlong();
    const p = getPlayer();
    try { p.pause(); } catch (e) {}
    clearPlaying();
    const url = new URL(file, document.baseURI).href;
    const token = ++playToken;
    playingBtn = btn || null;
    dropHooks();
    if (on) { hooks = on; watchStall(); }
    playFail = on ? on.failed : () => {
      const cur = R && !R.state.answered && R.queue[R.i];
      if (cur && cur.type === "mc-lhear" && !cur.noAudio) {
        toast("Could not play this sound.");
        showLetterHint(cur);
      } else if (!auto) {
        toast("Could not play this sound.");
      }
    };
    if (btn) btn.classList.add("is-playing");
    if (p.src !== url || p.error) { p.src = url; try { p.load(); } catch (e) {} }
    else { try { p.currentTime = 0; } catch (e) { /* metadata not loaded yet: starts at 0 anyway */ } }
    p.playbackRate = rate; // set on every play, after load() (which resets it)
    let pr;
    try { pr = p.play(); } catch (e) { handleAudioFail(token); return; }
    // Autoplay blocked or interrupted by another clip: just drop the playing state.
    if (pr && pr.catch) pr.catch((err) => {
      if (token !== playToken) return;
      if (on && err?.name === "AbortError") return; // the pause event or the stall timer reports it
      if (!on && err && (err.name === "AbortError" || (auto && err.name === "NotAllowedError"))) { playFail = null; clearPlaying(); return; }
      handleAudioFail(token);
    });
  }
  // 🔊 control: plays in-app when we have a clip, otherwise links to Nkọwa okwu.
  // SpeakerButton (44px). badge=true adds the "native speaker" Badge after in-app clips.
  const slowBtn = (a) => `<button type="button" class="mi-speaker mi-slow text-label" data-audio="${esc(a.file)}" data-slow title="Play slowly" aria-label="Slow replay">Slow</button>`;
  function speakerBtn(it, badge, slow) {
    const a = audioFor(it);
    if (a) return `<button type="button" class="mi-speaker" data-audio="${esc(a.file)}" title="Play native speaker audio" aria-label="Play ${esc(it.ig)}">${ICON.speaker}</button>${slow ? slowBtn(a) : ""}${badge ? `<span class="mi-badge mi-badge--native text-label" title="Recorded by a native speaker">native speaker</span>` : ""}`;
    return `<a class="mi-speaker mi-speaker--link" href="${listenUrl(it.ig)}" target="_blank" rel="noopener" title="Hear it on Nkọwa okwu" aria-label="Hear ${esc(it.ig)} on Nkọwa okwu (opens a new tab)">${ICON.speaker}</a>`;
  }
  /* Family recordings (kept by the family check) are for showing a word: cards, answer sheets, lists, the phrasebook.
     Questions, tests and Listen and speak use speakerBtn and audioFor, which never see them, so grading stays fair. */
  const famOn = () => S.famVoice !== false && famClips.size > 0;
  // Only a clip nobody questioned stands for the taught word: "That's right", or no verdict.
  const famPlays = (it) => !!it && famOn() && famClips.has(it.ig) && ["yes", undefined].includes(S.family?.[it.ig]?.v);
  const famBtn = (ig, label) => `<span class="mi-playback-item"><button type="button" class="mi-speaker" data-voice="${esc(ig)}" title="Play your family's recording" aria-label="${esc(label)}">${ICON.speaker}</button><span class="text-caption mi-muted" aria-hidden="true">Family</span></span>`;
  const voiceBtn = (it, badge, slow) => famPlays(it) ? famBtn(it.ig, `Play ${it.ig}, family recording`) : speakerBtn(it, badge, slow);
  // Object URLs are made when a speaker is pressed and released when the sound is stopped (every screen change does that).
  const voices = new Map();
  function freeVoices() { voices.forEach((p) => p.then((u) => { if (u) URL.revokeObjectURL(u); })); voices.clear(); }
  function voiceUrl(ig) {
    if (!voices.has(ig)) voices.set(ig, famDb("readonly", (s) => s.get(ig)).then((clip) => clip ? URL.createObjectURL(clip) : "").catch(() => ""));
    return voices.get(ig);
  }
  function playVoice(ig, btn, auto) {
    const token = playToken;
    return voiceUrl(ig).then((url) => {
      if (token !== playToken) return; // stopped, or another sound was started meanwhile
      const failed = () => {
        const a = S.family?.[ig]?.v !== "diff" && audioFor(itemIndex[ig]?.item || { ig }); // the app's word is not "how your family says it"
        if (a) playClip(a.file, btn, auto); else { clearPlaying(); if (!auto) toast("Could not play this sound."); }
      };
      if (url) playClip(url, btn, auto, { ended() {}, failed, paused() { dropHooks(); clearPlaying(); } }); else failed();
    });
  }
  const famSaid = (it) => /^(yes|diff)$/.test(S.family?.[it.ig]?.v);
  // WordRow: Igbo + flag, English (· section), optional strength meter, speaker.
  function wordRow(it, sub, strength, opens) { // opens: the text is a button for the word's detail view
    const side = (strength === undefined ? "" : `<span class="mi-strength" role="img" title="Strength ${strength}/5" aria-label="Strength ${strength} of 5">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= strength ? "is-on" : ""}"></i>`).join("")}</span>`) + voiceBtn(it, false);
    const p = opens ? "span" : "p", main = opens ? `button type="button" data-word="${esc(it._key)}" aria-haspopup="dialog"` : "div";
    return `<div class="mi-word-row"><${main} class="mi-word-row-main"><${p} class="mi-word-row-ig mi-ig text-option">${esc(it.ig)}${it.unsure ? " " + flagHtml(famSaid(it), true) : ""}</${p}><${p} class="mi-word-row-en text-caption">${esc(sub)}</${p}></${opens ? "button" : "div"}><div class="mi-word-row-side">${side}</div></div>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("button[data-audio], button[data-voice]");
    if (b) { e.preventDefault(); e.stopPropagation(); if (b.dataset.voice) playVoice(b.dataset.voice, b); else playClip(b.dataset.audio, b, false, undefined, "slow" in b.dataset ? SLOW : 1); }
  }, true);
  // Read the clip as the finger goes down, so play() can still run inside the tap (iOS needs that).
  document.addEventListener("pointerdown", (e) => { const b = e.target.closest?.("button[data-voice]"); if (b) voiceUrl(b.dataset.voice); }, true);

  /* ───────────── catalogue ───────────── */
  const allLessons = [];
  const itemIndex = {}; // key -> {item, lesson, section}
  C.sections.forEach((sec) => sec.lessons.forEach((les, li) => {
    allLessons.push({ sec, les, li });
    les.items.forEach((it) => {
      it._key = it.ig; // ig is unique across the curriculum, so progress survives a word moving between lessons
      Object.defineProperty(it, "_ctx", { value: { les, sec }, enumerable: false });
      itemIndex[it._key] = { item: it, lesson: les, section: sec };
    });
  }));
  const findLesson = (id) => allLessons.find((x) => x.les.id === id);
  // Optional data/sentences.js: extra graded sentences per lesson id. Kept out of les.items (groups, levels, unlocking stay as they are); a bad or duplicate entry is skipped.
  const SENT = window.SENTENCES && typeof window.SENTENCES === "object" ? window.SENTENCES : {};
  allLessons.forEach(({ sec, les }) => {
    const out = [];
    (Array.isArray(SENT[les.id]) ? SENT[les.id] : []).forEach((raw) => {
      if (!raw || typeof raw.ig !== "string" || typeof raw.en !== "string" || !raw.ig.trim() || !raw.en.trim() || itemIndex[raw.ig]) return;
      const it = Object.assign({}, raw); it._key = it.ig; Object.defineProperty(it, "_ctx", { value: { les, sec }, enumerable: false });
      itemIndex[it._key] = { item: it, lesson: les, section: sec }; out.push(it);
    });
    Object.defineProperty(les, "_sent", { value: out, enumerable: false });
  });
  const itemsOf = (l) => l.items.concat(l._sent || []);

  /* ───────────── state ───────────── */
  const defaults = () => ({ xp: 0, streak: 0, lastActive: null, completed: {}, levels: {}, nodes: {}, words: {}, daily: {}, xpByDay: {}, goal: 30, seenVersion: null, speakOn: true, speakAuto: true, autoAudio: true });
  // Shape check for saved or imported progress: false when a field has the wrong type (such data would crash the app or print junk).
  function okState(d) {
    const o = (v) => !!v && typeof v === "object" && !Array.isArray(v), n = (v) => typeof v === "number" && v >= 0 && v <= 1e9; // NaN and Infinity fail too
    const none = (v) => v === undefined || v === null; // a partial word record: grade() and migrateState fill it
    const each = (v, f) => v === undefined || (o(v) && Object.values(v).every(f));
    return o(d) && n(d.xp) && o(d.completed) && o(d.words) && ["streak", "goal"].every((k) => d[k] === undefined || n(d[k])) && (d.goal === undefined || d.goal > 0)
      && each(d.words, (w) => o(w) && (none(w.s) || (Number.isInteger(w.s) && w.s >= 0 && w.s <= 5)) && [w.seen, w.wrong].every((v) => none(v) || n(v)) && each(w.mix, n)) && each(d.completed, o) && each(d.nodes, o)
      && each(d.levels, (l) => o(l) && o(l.r) && (l.carry === undefined || Array.isArray(l.carry)))
      && each(d.daily, (x) => o(x) && n(x.score) && n(x.total) && x.score <= x.total) && each(d.xpByDay, n)
      && each(d.family, (a) => o(a) && ["yes", "diff", "unsure"].includes(a.v) && (a.alt === undefined || (typeof a.alt === "string" && a.alt.length <= 200)) && (a.date === undefined || /^\d{4}-\d\d-\d\d$/.test(a.date)))
      && (d.famVoice === undefined || typeof d.famVoice === "boolean")
      && Object.keys(d.family || {}).every((k) => k.length <= 200) && each(d.familyAt, (k) => typeof k === "string" && k.length <= 200)
      && each(d.marks, (x) => typeof x === "string" && /^(\d{4}-\d\d-\d\d)?$/.test(x)) // milestones: id -> the day it was reached, "" when it was reached before days were kept
      && (d.rush === undefined || (o(d.rush) && ["best", "calm", "xp", "combo"].every((k) => d.rush[k] === undefined || (n(d.rush[k]) && d.rush[k] >= 0)) && (d.rush.day === undefined || typeof d.rush.day === "string"))) // Word rush: best scores with and without the timer, the longest combo, and the XP it gave on one day
      && (d.ears === undefined || (o(d.ears) && (d.ears.xp === undefined || (n(d.ears.xp) && d.ears.xp >= 0)) && (d.ears.day === undefined || typeof d.ears.day === "string") && each(d.ears.weak, (v) => Number.isInteger(v) && v >= 0 && v <= EARS.weakMax))) // Sharp ears: how often each contrast is confused, and the XP it gave on one day
      && (d.tips === undefined || (Array.isArray(d.tips) && d.tips.length <= 50 && d.tips.every((t) => typeof t === "string" && t.length <= 40))) // ids of the welcome and the tips already shown
      && (d.starred === undefined || (Array.isArray(d.starred) && d.starred.length <= STAR_MAX && d.starred.every((k) => typeof k === "string" && k.length <= 200))) // My words: item keys
      && (d.mission === undefined || okMission(d.mission));
  }
  // Say it for real: { week: its Monday, ig, used: phrases said to someone, oldest first, said?: true, how? }. A function, because okState runs at once.
  function okMission(m) {
    const ig = (v) => typeof v === "string" && v.length <= 200;
    return !!m && typeof m === "object" && /^\d{4}-\d\d-\d\d$/.test(m.week) && ig(m.ig) && Array.isArray(m.used) && m.used.length <= 200 && m.used.every(ig)
      && (m.said === undefined || m.said === true) && (m.how === undefined || ["good", "fixed", "shy"].includes(m.how));
  }
  const STAR_MAX = 300;
  const EARS = { rounds: 10, need: 3, weakMax: 5, xpRound: 5, xpDay: 10 }; // Sharp ears; up here because okState runs at once
  // For progress already in this browser (import refuses instead): one odd value must not cost the rest.
  // Keeps everything okState accepts and drops only what it rejects; null when it is not recognisably progress.
  function repairState(d) {
    const o = (v) => !!v && typeof v === "object" && !Array.isArray(v);
    if (!o(d) || !(o(d.completed) || o(d.words))) return null;
    Object.values(d.words || {}).forEach((w) => { if (o(w) && Number.isFinite(w.s)) w.s = Math.max(0, Math.min(5, Math.round(w.s))); });
    const keep = (v, wrap) => {
      if (okState(wrap(v))) return v;
      if (!o(v)) return undefined;
      const out = {};
      Object.entries(v).forEach(([k, x]) => { const y = keep(x, (z) => wrap({ ...out, [k]: z })); if (y !== undefined) out[k] = y; });
      return okState(wrap(out)) ? out : undefined;
    };
    return keep(d, (x) => ({ xp: 0, completed: {}, words: {}, ...x }));
  }
  function parseState(raw) {
    if (!raw) return null;
    try { const d = JSON.parse(raw); return okState(d) ? d : repairState(d); } catch (e) { return null; }
  }
  let S = defaults(), rawSaved = null, lastRaw = null;
  try {
    rawSaved = localStorage.getItem(STORE_KEY);
    if (rawSaved) {
      const d = parseState(rawSaved);
      if (!d) throw new Error("bad shape");
      if (!okState(JSON.parse(rawSaved))) localStorage.setItem(CORRUPT_KEY, rawSaved); // repaired: keep the original
      S = Object.assign(defaults(), d);
      lastRaw = rawSaved;
    }
  } catch (e) {
    S = defaults();
    if (rawSaved) {
      try { localStorage.setItem(CORRUPT_KEY, rawSaved); } catch (e2) { /* nothing more we can do */ }
      let canRestore = false;
      try { canRestore = !!parseState(localStorage.getItem(BACKUP_KEY)); } catch (e2) { /* storage blocked */ }
      toast(canRestore ? "Your saved progress could not be read. You can restore your backup in More, Restore." : "Your saved progress could not be read. A copy was kept in this browser.");
    }
  }

  /* ───────────── levels (work packages A/B): data-driven, 3 levels per skill now, 5 later ─────────────
     Switch to 5 levels: set `levelsPerSkill: 5` in data/curriculum.js (or change LEVELS_PER_SKILL below).
     Progress is stored per level KEY (not index), so S.levels survives a change from 3 to 5:
       S.levels[lessonId] = { r: { meet: {acc, best, n, date}, build: {...}, recap: {...} }, carry: [itemKey, ...], migrated?: true }
     S.completed[lessonId] keeps its old meaning ("node complete", gates the next lesson) and is never removed. */
  const LEVELS_PER_SKILL = Math.max(1, Math.min(5, Math.round(+C.levelsPerSkill) || 3));
  // Level template table: all 5 Duolingo-style levels. With 3 levels we use meet / build / recap.
  const LEVEL_DEFS = {
    meet:    { name: "Meet",    xp: 10 },
    practise:{ name: "Practise", xp: 10 },
    build:   { name: "Build",   xp: 10 },
    produce: { name: "Produce", xp: 10 },
    recap:   { name: "Recap",   xp: 20 }
  };
  const LEVEL_SETS = { 1: ["recap"], 2: ["meet", "recap"], 3: ["meet", "build", "recap"], 4: ["meet", "practise", "build", "recap"], 5: ["meet", "practise", "build", "produce", "recap"] };
  // levelsFor(lesson): ordered level keys for a skill node (letters lessons: one level; D/H hook: path nodes read this).
  function levelsFor(les) { return (les.type === "letters" || les.levels === 1) ? ["recap"] : LEVEL_SETS[Math.min(5, Math.max(1, +les.levels || LEVELS_PER_SKILL))].slice(); }
  function levelRec(id) { if (!S.levels) S.levels = {}; return S.levels[id] || (S.levels[id] = { r: {}, carry: [] }); }
  function nodeProgress(les) {
    const keys = levelsFor(les), r = (S.levels && S.levels[les.id] && S.levels[les.id].r) || {};
    const done = keys.filter((k) => r[k]).length;
    return { keys, done, total: keys.length, next: keys.find((k) => !r[k]) || null, complete: done === keys.length };
  }
  // Word progress used to be keyed "lessonId|ig"; it is now keyed by "ig" alone.
  const igOf = (k) => String(k).slice(String(k).indexOf("|") + 1);
  // Migration (idempotent): an old completed lesson => every level done (never touches S.completed);
  // old "lessonId|ig" word and carry keys => "ig", keeping per ig the strongest record (then the most recent).
  function migrateState() {
    if (!S.levels || typeof S.levels !== "object") S.levels = {};
    if (!S.nodes || typeof S.nodes !== "object") S.nodes = {}; // optional path nodes: practice "pr:<unit>:<n>", unit review "ur:<unit>", dialogues "dlg-..." -> { n, best, date, passed? }
    Object.keys(S.completed || {}).forEach((id) => {
      const rec = S.levels[id];
      if (rec && rec.r) return;
      const c = S.completed[id] || {};
      const r = {}; Object.keys(LEVEL_DEFS).forEach((k) => { r[k] = { acc: c.best || 0, best: c.best || 0, n: c.times || 1, date: c.date || null, migrated: true }; });
      S.levels[id] = { r, carry: [], migrated: true };
    });
    const words = {};
    Object.values(S.words).forEach((w) => { if (!Number.isInteger(w.s)) w.s = 0; });
    Object.keys(S.words).forEach((k) => { const g = igOf(k), a = S.words[k], b = words[g]; if (!b || a.s > b.s || (a.s === b.s && (a.last || "") > (b.last || ""))) words[g] = a; });
    S.words = words;
    Object.values(S.levels).forEach((l) => { if (Array.isArray(l.carry)) l.carry = [...new Set(l.carry.map(igOf))]; });
  }
  migrateState();
  function adoptRaw(raw) {
    const d = parseState(raw);
    if (!d) return false;
    S = Object.assign(defaults(), d);
    migrateState(); stampMarks();
    lastRaw = raw;
    return true;
  }
  function syncFromStorage() {
    let cur = null;
    try { cur = localStorage.getItem(STORE_KEY); } catch (e) { return false; }
    if (!cur || cur === lastRaw) return false;
    return adoptRaw(cur);
  }
  function save(fn, opts) {
    const replace = opts && opts.replace, rollback = opts && opts.rollback;
    if (!replace) syncFromStorage();
    const prev = rollback ? JSON.stringify(S) : null;
    if (fn) fn();
    stampMarks();
    const raw = JSON.stringify(S);
    try {
      localStorage.setItem(STORE_KEY, raw);
      lastRaw = raw;
      return true;
    } catch (e) {
      if (rollback) { S = Object.assign(defaults(), JSON.parse(prev)); migrateState(); }
      toast("This browser can't save your progress. Use Export to keep a copy.");
      return false;
    }
  }
  // Nothing learned or answered yet. Unreadable progress was kept as a copy, so that learner is not new.
  function isNew() {
    try { if (localStorage.getItem(CORRUPT_KEY)) return false; } catch (e) { /* storage blocked */ }
    return !S.xp && !S.streak && !S.lastActive && !S.rush && ["completed", "nodes", "words", "daily", "xpByDay", "family", "familyAt"].every((k) => !Object.keys(S[k] || {}).length)
      && Object.values(S.levels).every((l) => !Object.keys(l.r || {}).length);
  }
  const tipSeen = (id) => !!S.tips?.includes(id);
  const markTip = (id) => { if (!tipSeen(id)) S.tips = [...(S.tips || []), id]; };
  // Each tip shows once, the first time its target is on the screen: at most one per screen.
  const TIPS = {
    slow: [".mi-runner [data-slow]", "Too fast? Tap Slow to hear it slowly."],
    word: [".mi-runner .mi-tap", "Tap an underlined word to see its meaning."],
    review: ["#review", "Review brings words back before you forget them."]
  };
  function showTip() {
    const id = Object.keys(TIPS).find((k) => !tipSeen(k) && app.querySelector(TIPS[k][0]));
    if (!id) return;
    app.querySelector(id === "review" ? "#review" : ".mi-runner-body").insertAdjacentHTML("afterend",
      `<div class="mi-tip text-gloss" role="note" aria-label="Tip"><span>${TIPS[id][1]}</span><button type="button" class="mi-link text-button" data-tip="${id}">Dismiss</button></div>`);
    save(() => markTip(id));
  }
  function liveStreak() {
    if (!S.lastActive) return 0;
    const t = today();
    return (S.lastActive === t || S.lastActive === addDays(t, -1) || S.lastActive === addDays(t, 1)) ? S.streak : 0;
  }
  function markActive() {
    const t = today();
    if (S.lastActive === t || S.lastActive === addDays(t, 1)) return;
    S.streak = S.lastActive === addDays(t, -1) ? S.streak + 1 : 1;
    S.lastActive = t;
  }
  function addXp(n) { S.xp += n; S.xpByDay[today()] = (S.xpByDay[today()] || 0) + n; }
  // looked: the meaning was opened before a right answer, so the word was not recalled. Strength, due date and "answered today" stay.
  // mixed: the word a wrong answer took it for, counted in the optional field `mix`.
  function grade(key, ok, looked, mixed) {
    const w = S.words[key] || { s: 0, seen: 0, wrong: 0, due: today() }, again = w.last === today();
    w.seen = (w.seen || 0) + 1; S.words[key] = w;
    if (ok && looked) return;
    w.last = today();
    // Strength counts days, not answers: several right answers in one session raise it once.
    if (ok) { if (!again) w.s = Math.min(5, w.s + 1); } else { w.s = Math.max(0, w.s - 2); w.wrong = (w.wrong || 0) + 1; if (mixed) { w.mix ||= {}; w.mix[mixed] = (w.mix[mixed] || 0) + 1; } }
    w.due = addDays(today(), ok ? SRS_DAYS[w.s] : 0);
  }
  // "Got it" on a card saves seen 0: shown, not answered yet.
  const answered = (key) => !!S.words[key] && S.words[key].seen !== 0;
  function refreshStats() {
    document.getElementById("stat-streak").textContent = liveStreak();
    document.getElementById("stat-xp").textContent = S.xp;
  }

  function lessonUnlocked(sec, li) { return li === 0 || !!S.completed[sec.lessons[li - 1].id]; }
  // Item groups introduced by a skill: A in the first level, B in the second (lessons of up to 5 items: all in A).
  function groupsFor(les) { const n = les.items.length, k = n <= 5 ? n : Math.ceil(n / 2); return { A: les.items.slice(0, k), B: les.items.slice(k) }; }
  // Words join the daily test once their level is done (A after level 1, B after level 2, all when the node is complete).
  function learnedOf(les) {
    const sent = (les._sent || []).filter((it) => answered(it._key)); // extra sentences count once practised
    if (S.completed[les.id]) return les.items.concat(sent);
    const keys = levelsFor(les), r = (S.levels[les.id] && S.levels[les.id].r) || {}, g = groupsFor(les);
    return [...(r[keys[0]] ? g.A : []), ...(keys[1] && r[keys[1]] ? g.B : []), ...sent];
  }
  // The totals and the daily test leave out a word that was only shown on a card.
  function learnedItems() { return allLessons.flatMap((x) => learnedOf(x.les).filter((it) => S.words[it._key]?.seen !== 0).map((it) => ({ it, x }))); }
  // "Words learned" and "due" everywhere on screen: learned items without the alphabet.
  function learnedWords() { return learnedItems().filter(({ x }) => !x.sec.reference); }
  // My words. A saved key that no item has now is skipped here, never deleted.
  const isStarred = (key) => !!S.starred?.includes(key);
  const starredWords = () => allLessons.filter((x) => !x.sec.reference).flatMap((x) => itemsOf(x.les).filter((it) => isStarred(it._key)).map((it) => ({ it, x })));
  function setStar(key, on) {
    syncFromStorage(); // count what another tab starred too
    if (on && !isStarred(key) && (S.starred || []).length >= STAR_MAX) { toast(`You can star up to ${STAR_MAX} words. Take a star off another word first.`); return; }
    save(() => { S.starred = (S.starred || []).filter((k) => k !== key).concat(on ? key : []); }, { rollback: true });
  }
  const dueOf = (it) => S.words[it._key]?.due || "0";
  function dueWords() { return learnedWords().filter(({ it }) => dueOf(it) <= today()); }

  /* ───────────── exercise builders ───────────── */
  /* Plausible wrong answers. Candidates are always real curriculum items/tokens, ranked by
     how easy they are to confuse with the answer; we pick n at random from the best ~6. */
  let allItems = null;
  const ALL_ITEMS = () => allItems || (allItems = Object.values(itemIndex).map((v) => v.item));
  // Plain form for comparing: no tones, no dots, no punctuation, lower case, single spaces.
  const plain = memo((s) => String(s).normalize("NFD").replace(TONES, "").replace(DOTS, "").toLowerCase().replace(/[^\p{L}\s]/gu, "").replace(/\s+/g, " ").trim());
  // Text as shown, ignoring only case/punctuation/spacing ("Ọ dị mma" == "Ọ dị mma.").
  const shown = memo((s) => String(s).normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s]/gu, "").replace(/\s+/g, " ").trim());
  // English meanings: "goodbye / see you; (formal)" -> parts {goodbye, see you}. Used so that two items that
  // mean the same thing are never offered as right-vs-wrong, and either is accepted when typing.
  const enNorm = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  const enPartsCache = new Map();
  function enParts(en) {
    let r = enPartsCache.get(en);
    if (!r) {
      const base = String(en).replace(/\([^)]*\)/g, " ");
      r = base.split(/[\/;]/).map(enNorm).filter(Boolean);
      if (!r.length) r = [enNorm(en)];
      enPartsCache.set(en, r);
    }
    return r;
  }
  const enKey = (en) => enParts(en).slice().sort().join("|");
  // Meanings to compare: brackets removed AND kept, no leading "to " ("Thank you" / "Thank you (very much)", "give" / "to give").
  const enForms = memo((en) => { const split = (t) => t.split(/[\/;]/).map((x) => enNorm(x).replace(/^to /, "")).filter(Boolean); return [...new Set(split(en.replace(/\([^)]*\)/g, " ")).concat(split(en.replace(/[()]/g, " "))))]; });
  const inWords = (x, y) => (" " + x + " ").includes(" " + y + " ");
  // Two items overlap when a meaning is the same, or one holds the other as 2+ whole words ("thank you" in "thank you very much").
  const enOverlap = (a, b) => { const fb = enForms(b.en); return enForms(a.en).some((x) => fb.some((y) => x === y || (y.includes(" ") && inWords(x, y)) || (x.includes(" ") && inWords(y, x)))); };
  // Numbers as digits or words ("500" / "Five hundred naira") for the same-answer check.
  const UNITS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
  function wordsNum(en) {
    let tot = 0, cur = 0, any = false;
    for (const t of enNorm(en).split(" ")) {
      const u = UNITS.indexOf(t), d = TENS.indexOf(t);
      if (u >= 0) cur += u; else if (d >= 2) cur += d * 10; else if (t === "hundred") cur = (cur || 1) * 100; else if (t === "thousand") { tot += (cur || 1) * 1000; cur = 0; } else if (t !== "and" || !any) break;
      if (t !== "and") any = true;
    }
    return any ? tot + cur : null;
  }
  const nvCache = new Map();
  const numVal = (it) => { let v = nvCache.get(it); if (v === undefined) { v = numOf(it); if (v === null) v = wordsNum(it.en); nvCache.set(it, v); } return v; };
  let enKeyIndex = null;
  function sameEnItems(it) {
    if (!enKeyIndex) { enKeyIndex = new Map(); ALL_ITEMS().forEach((p) => { if (p._ctx.les.type === "letters") return; const k = enKey(p.en); if (!enKeyIndex.has(k)) enKeyIndex.set(k, []); enKeyIndex.get(k).push(p); }); }
    return enKeyIndex.get(enKey(it.en)) || [it];
  }
  // Every accepted Igbo answer: the item, its alternatives, and any item with exactly the same English meaning (goodbye: Ka ọ dị / Ka ọmesịa).
  const answersFor = (it) => sameEnItems(it).flatMap((p) => [p.ig, ...(p.alt || [])]).concat(it.ig, it.alt || []);
  // Typed answer: "strict" (dots right), "loose" (only the dots under ị ọ ụ ṅ missing) or null (wrong). Tone marks never count.
  // heard: another word with the same meaning is not what the recording says.
  const typedGrade = (it, v, heard) => { const a = heard ? [it.ig, ...(it.alt || [])] : answersFor(it); return a.some((x) => strictKey(x) === strictKey(v)) ? "strict" : a.some((x) => looseKey(x) === looseKey(v)) ? "loose" : null; };
  // Split on a separator outside parentheses.
  function splitTop(s, sep) { const out = []; let d = 0, cur = ""; for (const ch of String(s)) { if (ch === "(") d++; else if (ch === ")") d = Math.max(0, d - 1); if (ch === sep && !d) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()); }
  // "he / she" is one subject, not two meanings of the whole sentence.
  const PRONOUNS = /\b(he|she|him|her|his) \/ (she|he|her|him|hers)\b/gi;
  // English prompt for en->ig exercises: first meaning big, the rest small as a hint.
  function enPromptHtml(en) {
    const parts = splitTop(String(en).replace(PRONOUNS, "$1/$2"), "/");
    if (parts.length < 2 || parts.some((x) => !/\p{L}/u.test(x))) return `<span class="text-word">${esc(en)}</span>`;
    return `<span class="text-word">${esc(parts[0])}</span><span class="mi-prompt-alt text-caption mi-muted">also: ${esc(parts.slice(1).join(" / "))}</span>`;
  }
  const wordCount = memo((s) => String(s).trim().split(/\s+/).filter(Boolean).length);
  const cleanTok = (t) => String(t).normalize("NFC").toLowerCase().replace(/[.,!?;:…"“”]+$/u, "").replace(/^["“”]+/u, "");
  // Place in the course, for choosing wrong answers only. What a learner may be asked comes from shownSoFar().
  const lessonPos = new Map(), firstTaught = new Map(); // lesson -> place in the path; word -> place of the first lesson that teaches it
  (() => {
    const byId = {}, seen = new Set(), order = [];
    C.sections.forEach((s) => { byId[s.id] = s; });
    (Array.isArray(C.stages) ? C.stages : []).forEach((st) => (st.units || []).forEach((id) => { if (byId[id] && !seen.has(id)) { seen.add(id); order.push(byId[id]); } }));
    C.sections.forEach((s) => { if (!seen.has(s.id) && !s.reference) order.push(s); });
    order.forEach((s) => s.lessons.forEach((l) => {
      const at = lessonPos.size; lessonPos.set(l, at);
      l.items.forEach((it) => { if (wordCount(it.ig) <= 2) it.ig.split(/\s+/).forEach((w) => { const k = strictKey(w); if (k && !firstTaught.has(k)) firstTaught.set(k, at); }); });
    }));
  })();
  const posOf = (les) => lessonPos.has(les) ? lessonPos.get(les) : Infinity; // reference lessons are off the path: everything counts
  const taughtBy = (w, at) => firstTaught.has(w) && firstTaught.get(w) <= at;
  function editSim(a, b) {
    if (!a.length || !b.length) return 0;
    let prev = new Uint16Array(b.length + 1), cur = new Uint16Array(b.length + 1); // two reused rows: this runs ~1000x per question
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      cur[0] = i;
      const ca = a.charCodeAt(i - 1);
      for (let j = 1; j <= b.length; j++) {
        let m = prev[j - 1] + (ca === b.charCodeAt(j - 1) ? 0 : 1);
        if (prev[j] + 1 < m) m = prev[j] + 1;
        if (cur[j - 1] + 1 < m) m = cur[j - 1] + 1;
        cur[j] = m;
      }
      const t = prev; prev = cur; cur = t;
    }
    return 1 - prev[b.length] / Math.max(a.length, b.length);
  }
  // Letters that learners mix up (dotted twins, digraph families, near sounds).
  const CONFUSABLE = [["i", "ị"], ["o", "ọ"], ["u", "ụ"], ["n", "ṅ", "ny", "nw", "m"], ["g", "gb", "gh", "gw"], ["k", "kp", "kw"],
    ["s", "sh"], ["ch", "j"], ["a", "e"], ["b", "gb", "p"], ["p", "kp"], ["w", "gw", "kw", "nw"], ["y", "ny"], ["h", "gh"], ["d", "t"], ["f", "v"], ["r", "l"], ["s", "z"]];
  const confusable = (a, b) => { a = a.toLowerCase(); b = b.toLowerCase(); return CONFUSABLE.some((g) => g.includes(a) && g.includes(b)); };
  // How alike two Igbo strings look/sound (0 … ~10).
  function igSim(a, b) {
    const pa = plain(a), pb = plain(b);
    let s = 4 * editSim(pa.replace(/ /g, ""), pb.replace(/ /g, ""));
    if (pa === pb) s += 4; // dotted/undotted or tone twins (isi / ịsị, àkwá / ákwà)
    const wa = String(a).split(/\s+/).map(strictKey).filter(Boolean), wb = String(b).split(/\s+/).map(strictKey).filter(Boolean);
    const setB = new Set(wb), shared = [...new Set(wa)].filter((w) => setB.has(w)).length;
    s += 3 * shared / Math.max(1, Math.max(new Set(wa).size, setB.size)); // shared words ("Ana m eri nri" / "Ana m aga ahịa")
    if (wa.length === wb.length) {
      s += 0.7;
      if (wa.length > 1 && wa.filter((w, k) => w === wb[k]).length === wa.length - 1) s += 1.5; // same frame, one word swapped
    }
    let pre = 0; while (pre < Math.min(pa.length, pb.length, 4) && pa[pre] === pb[pre]) pre++;
    s += 0.3 * pre;
    s += 0.8 * (1 - Math.abs(pa.length - pb.length) / Math.max(pa.length, pb.length, 1));
    return s;
  }
  const numOf = (it) => { const m = /^\s*([\d,]+)/.exec(it.en); return m ? +m[1].replace(/,/g, "") : null; };
  const kindCache = new Map();
  function kindOf(it) {
    let k = kindCache.get(it);
    if (k === undefined) { const c = it._ctx; k = c && c.les.type === "letters" ? "letter" : numOf(it) !== null ? "number" : c ? c.sec.id : ""; kindCache.set(it, k); }
    return k;
  }
  // Random pick without replacement that favours the best-ranked candidates.
  function pickRanked(list, n) {
    const pool = list.map((x, r) => ({ x, w: 1 / (r + 1.5) })), out = [];
    while (out.length < n && pool.length) {
      let t = Math.random() * pool.reduce((a, b) => a + b.w, 0), k = 0;
      while (k < pool.length - 1 && (t -= pool[k].w) > 0) k++;
      out.push(pool.splice(k, 1)[0].x);
    }
    return out;
  }
  // In Meet, wrong options are things the learner has been shown; others only fill the gap. Outside Meet nothing counts as met, so the pick is unchanged.
  const metInMeet = (of) => new Set(R?.level === "meet" ? Object.keys(S.words).flatMap((k) => itemIndex[k] ? of(itemIndex[k].item) : []) : []);
  function pickMet(list, n, isMet) { const out = pickRanked(list.filter(isMet), n); return out.concat(pickRanked(list.filter((x) => !isMet(x)), n - out.length)); }
  // The fixed part of each candidate's score, by position in ALL_ITEMS() (NaN = never offered). Items never change, so it is worked out once.
  const distractScores = { ig: new WeakMap(), en: new WeakMap() };
  function scoreDistractors(item, field) {
    let out = distractScores[field].get(item);
    if (out) return out;
    // Never offer a distractor that shares the Igbo OR English text with the answer
    // (e.g. "Ọ dị mma" appears in two lessons with slightly different glosses), nor one
    // that is an accepted alternative answer, nor two options with the same text.
    const answers = new Set([item.ig, ...(item.alt || [])].map(shown));
    const ctx = item._ctx || {}, kind = kindOf(item), isLetter = kind === "letter", num = numOf(item), nv = numVal(item);
    const all = ALL_ITEMS();
    out = new Float64Array(all.length).fill(NaN);
    for (let i = 0; i < all.length; i++) {
      const p = all[i];
      if (p === item || shown(p.ig) === shown(item.ig) || shown(p.en) === shown(item.en)) continue;
      if ([p.ig, ...(p.alt || [])].some((a) => answers.has(shown(a)))) continue;
      if (!isLetter && (enOverlap(item, p) || plain(p.ig) === plain(item.ig) || (nv !== null && numVal(p) === nv))) continue; // same meaning, a tone/dot twin or the same number = also a right answer
      const pk = kindOf(p), pc = p._ctx || {};
      if (isLetter !== (pk === "letter")) continue; // letters only against letters
      let s = 0;
      if (pc.les === ctx.les) s += 2; else if (pc.sec === ctx.sec) s += 1;
      if (pk === kind) s += 2;
      if (isLetter && confusable(p.ig, item.ig)) s += 8;
      if (field === "ig") s += 1.2 * igSim(item.ig, p.ig);
      else {
        s += 0.4 * igSim(item.ig, p.ig);
        s += 2 * editSim(plain(item.en), plain(p.en)) + 1.5 * (1 - Math.abs(item.en.length - p.en.length) / Math.max(item.en.length, p.en.length));
        if (item.en.split(/\s+/).length === p.en.split(/\s+/).length) s += 0.5;
      }
      const pn = numOf(p);
      if (num !== null && pn !== null) s += 3 / (1 + Math.abs(Math.log((pn + 1) / (num + 1))) * 3); // neighbouring numbers
      out[i] = s;
    }
    distractScores[field].set(item, out);
    return out;
  }
  // English meanings too alike to sit side by side: the same, or one inside the other, ignoring contractions, brackets and yes/no.
  const gist = memo((en) => " " + en.toLowerCase().replace(/’/g, "'").replace(/\([^)]*\)/g, " ").replace(/^\s*(yes|no)\s*[,.!;:]/, "")
    .replace(/\bcan't\b/g, "can not").replace(/\bwon't\b/g, "will not").replace(/n't\b/g, " not").replace(/'m\b/g, " am").replace(/'re\b/g, " are").replace(/\b(it|he|she|that|what|there)'s\b/g, "$1 is")
    .replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim() + " ");
  const nearEn = (a, b) => { const x = gist(a), y = gist(b); return x.trim() !== "" && y.trim() !== "" && (x.includes(y) || y.includes(x)); };
  function distract(item, field, n, avoid) { // avoid: keys never offered
    const base = scoreDistractors(item, field), scored = [];
    ALL_ITEMS().forEach((p, i) => { if (!Number.isNaN(base[i]) && !avoid?.has(p._key)) scored.push({ p, s: base[i] + Math.random() * 0.8 }); });
    const met = metInMeet((p) => [p._key]), isMet = (p) => met.has(p._key);
    scored.sort((a, b) => isMet(b.p) - isMet(a.p) || b.s - a.s);
    const top = [], seen = new Set([shown(item[field])]);
    const near = field === "en" && kindOf(item) !== "letter" ? (p) => [item, ...top].some((q) => nearEn(p.en, q.en)) : () => false;
    for (const met of [true, false]) { // near-alike meanings only fill a gap, and a shown one still comes before an unseen one
      const alike = [];
      for (const { p } of scored) {
        if (top.length >= Math.max(6, n)) break;
        const k = shown(p[field]);
        if (isMet(p) !== met || seen.has(k)) continue;
        if (near(p)) { alike.push(p); continue; }
        seen.add(k); top.push(p);
      }
      for (const p of alike) { const k = shown(p[field]); if (top.length >= n) break; if (!seen.has(k)) { seen.add(k); top.push(p); } }
    }
    return pickMet(top, n, isMet);
  }
  // Listening decoys: taught items that sound clearly different (never a near-copy of the answer or a second right answer).
  function listenDecoys(it, n) {
    const at = posOf(it._ctx.les), a = plain(it.ig).replace(/ /g, ""), wc = wordCount(it.ig);
    const c = ALL_ITEMS().filter((p) => p !== it && notLetters(p) && p._ctx.les.items.includes(p) && !p.ig.includes("…") && posOf(p._ctx.les) <= at && Math.abs(wordCount(p.ig) - wc) <= 1
      && plain(p.ig) !== plain(it.ig) && !enOverlap(it, p) && editSim(a, plain(p.ig).replace(/ /g, "")) < 0.6);
    const met = metInMeet((p) => [p._key]);
    return pickMet(shuffle(c).sort((x, y) => (y._ctx.sec === it._ctx.sec) - (x._ctx.sec === it._ctx.sec)), n, (p) => met.has(p._key));
  }
  // Word-bank decoys: real tokens from the curriculum that look like the sentence's own words.
  const tokenCtx = (() => {
    const m = new Map(); // token -> {les:Set, sec:Set}
    ALL_ITEMS().filter((it) => it._ctx.les.type !== "letters").forEach((it) => it.ig.split(/\s+/).forEach((t) => {
      t = cleanTok(t);
      if (!t || t.includes("…")) return;
      if (!m.has(t)) m.set(t, { les: new Set(), sec: new Set() });
      m.get(t).les.add(it._ctx.les); m.get(t).sec.add(it._ctx.sec);
    }));
    return m;
  })();
  // strict (listening tiles): only taught words that do not look like a tile. known: only these words, whatever the lesson.
  function bankDecoys(item, tokens, n, strict, known) {
    const own = new Set(tokens.map(shown)), ownPlain = new Set(tokens.map(plain)), ctx = item._ctx;
    const scored = [];
    for (const [t, c] of tokenCtx) {
      // never a dot/tone twin of a real tile (i/ị, o/ọ, n/ṅ, or same letters ignoring tones)
      if (own.has(shown(t)) || !shown(t) || ownPlain.has(plain(t))) continue;
      if (strict && (!(known ? known.has(strictKey(t)) : taughtBy(strictKey(t), posOf(ctx.les))) || tokens.some((w) => editSim(plain(w), plain(t)) >= 0.6))) continue;
      let best = 0;
      for (const w of tokens) {
        let s = 4 * editSim(plain(w), plain(t));
        if (plain(w).slice(0, 2) === plain(t).slice(0, 2)) s += 0.5;
        best = Math.max(best, s);
      }
      if (c.les.has(ctx.les)) best += 2; else if (c.sec.has(ctx.sec)) best += 1;
      scored.push({ t, s: best + Math.random() * 0.8 });
    }
    const met = metInMeet((p) => p.ig.split(/\s+/).map(cleanTok)), isMet = (t) => met.has(t);
    scored.sort((a, b) => isMet(b.t) - isMet(a.t) || b.s - a.s);
    const top = [], seen = new Set();
    for (const { t } of scored) { const k = plain(t); if (seen.has(k)) continue; seen.add(k); top.push(t); if (top.length >= 6) break; }
    return pickMet(top, n, isMet);
  }
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__mmutaDebug = { distract, nearEn, bankDecoys, items: ALL_ITEMS, get R() { return R; }, get S() { return S; }, buildLevel: (id, k) => { const x = findLesson(id); return buildLevel(x.sec, x.les, k); }, findLesson, startLevel: (id, k) => startLevel(findLesson(id), k), listenDecoys };
  function mk(type, item, sec, les) { return { type, item, lesson: les, letters: les.type === "letters" }; }
  const CAP = 15; // exercises in a fresh lesson, before re-queued mistakes
  const letterWord = (it) => { const w = String(it.ex || "").split(/\s+[—–-]\s+/)[0].trim(); return plain(w).startsWith(plain(it.ig)) ? w : ""; }; // only real example words that start with the letter
  const primaryType = (les) => les.type === "letters" ? "mc-lhear" : "mc-ig2en";
  // Extra exercise types an item can take (one is picked per item); the bank/typing rules are typeOpts, the same as in the levels.
  // Sentences of more than 8 words get none: they rely on "choose the meaning".
  function extraTypes(item, les) {
    if (les.type === "letters") return letterWord(item) ? ["mc-lword"] : [];
    if (les.lessonMode === "read" || wordCount(item.ig) > 8) return [];
    const o = typeOpts(item);
    return ["mc-en2ig", ...(o.bank ? ["bank"] : []), ...(o.type ? ["type"] : []), ...(okListenType(item) ? ["listen-type"] : []), ...(okListenGap(item) ? ["listen-gap"] : [])];
  }
  function typePicker() {
    let speak = 0;
    return (it, les, withPrimary) => {
      const pool = [...(withPrimary ? [primaryType(les)] : []), ...extraTypes(it, les)];
      if (S.speakOn && notLetters(it) && hasAudio(it) && !speak && Math.random() < 0.25) { speak++; return "speak"; }
      return pick(pool.length ? pool : [primaryType(les)], 1)[0];
    };
  }
  // Match sets never hold two items with the same English meaning.
  function matchSet(items, max) {
    const out = [];
    for (const it of shuffle(items)) { if (out.length >= max) break; if (!out.some((o) => enOverlap(o, it) || shown(o.ig) === shown(it.ig))) out.push(it); }
    return out;
  }
  function buildLesson(sec, les, opts) {
    const items = les.items, letters = les.type === "letters";
    const repeat = !!S.completed[les.id] || !!(opts && (opts.quiz || opts.repeat));
    const prim = primaryType(les), q = [];
    // Listen & read lessons (long sentences, proverbs): card + "what does it mean?" only, no typing or word banks.
    if (les.lessonMode === "read") {
      items.forEach((it) => { if (!repeat) q.push(mk("intro", it, sec, les)); });
      shuffle(items).forEach((it) => q.push(mk("mc-ig2en", it, sec, les)));
      return repeat ? showFirst(q) : q;
    }
    const matchEx = () => { const m = matchSet(repeat && !letters ? items.filter((it) => answered(it._key)) : items, 5); return m.length >= 2 ? { type: "match", items: m, lesson: les } : null; };
    if (!repeat) {
      // New = not met before in another lesson.
      const met = new Set();
      Object.values(itemIndex).forEach((v) => { if (v.lesson !== les && S.words[v.item._key]) met.add(shown(v.item.ig)); });
      const m = matchEx();
      const intros = items.filter((it) => !met.has(shown(it.ig)));
      const primSlots = Math.max(0, CAP - intros.length - (m ? 1 : 0));
      const gets = new Set(shuffle(items).slice(0, primSlots));
      items.forEach((it) => { if (!met.has(shown(it.ig))) q.push(mk("intro", it, sec, les)); if (gets.has(it)) q.push(mk(prim, it, sec, les)); });
      if (m) q.push(m);
      const pickT = typePicker(), spare = CAP - q.length;
      shuffle(items.filter((it) => extraTypes(it, les).length)).slice(0, Math.max(0, spare)).forEach((it) => q.push(mk(pickT(it, les, false), it, sec, les)));
    } else {
      const m = matchEx(); if (m) q.push(m);
      const pickT = typePicker();
      shuffle(items).concat(pick(items, 3)).slice(0, letters ? 12 : 11).forEach((it, k) => q.push(mk(letters && k % 2 ? "mc-lword" : pickT(it, les, true), it, sec, les)));
      if (!letters) return showFirst(q);
    }
    return q.map((e) => e.type === "mc-lword" && !letterWord(e.item) ? Object.assign(e, { type: "mc-lhear" }) : e);
  }

  /* ───────────── teach before test ─────────────
     What this learner has been shown, from saved progress and never from their place in the course. */
  const toksOf = memo((s) => s.split(/\s+/).map(strictKey).filter(Boolean));
  // Small phrases with a card of their own (C.helpers). They are not lesson items: only their card and S.words know them.
  const HELPERS = (C.helpers || []).map((h) => ({ ig: h.ig, en: h.en, ex: h.from, _key: h.ig })).sort((a, b) => toksOf(b.ig).length - toksOf(a.ig).length); // longest first
  const MAX_HELPERS = 2; // new helper cards per level
  const BUILDS = new Set(["bank", "fill-blank", "type", "listen-tap", "bank-en", "pattern"]); // the learner puts the sentence together
  // hide: keys whose card is still to come in this level, so they do not count yet.
  function shownSoFar(hide) {
    const words = new Set([strictKey("Igbo")]), shown = new Set(), helpers = new Set(HELPERS.filter((h) => S.words[h._key]));
    // plan: the new helper cards this level may show
    const k = { words, shown, helpers, plan: new Set() };
    k.meet = (it) => { shown.add(it._key); [it.ig, ...(it.alt || [])].map(toksOf).forEach((t) => { if (t.length <= 2) t.forEach((w) => words.add(w)); }); };
    Object.keys(S.words).forEach((key) => { const v = itemIndex[key]; if (v && !v.section.reference && !hide?.has(key)) k.meet(v.item); }); // helper keys have no item; the letter "a" is not the word
    // The share of a sentence's words that are known, or sit inside a helper phrase that is known or in `extra`, and the extra cards that takes.
    k.cover = (it, extra) => {
      const t = toksOf(it.ig), ok = t.map((w) => words.has(w)), cards = [];
      const lay = (h) => { const p = toksOf(h.ig); let hit = false; t.forEach((_, i) => { if (p.every((w, j) => t[i + j] === w)) p.forEach((_, j) => { hit = hit || !ok[i + j]; ok[i + j] = true; }); }); return hit; };
      helpers.forEach(lay);
      [...(extra || k.plan)].forEach((h) => { if (!helpers.has(h) && lay(h)) cards.push(h); });
      return { share: ok.filter(Boolean).length / ok.length, cards };
    };
    // True when every word is covered; plans the helper cards that needs, while there is room for them.
    k.usable = (it) => {
      if (k.cover(it).share === 1) return true;
      const c = k.cover(it, HELPERS), more = c.cards.filter((h) => !k.plan.has(h));
      if (c.share < 1 || k.plan.size + more.length > MAX_HELPERS) return false;
      more.forEach((h) => k.plan.add(h));
      return true;
    };
    // May `it` be asked as `type` in a level of `les`? Its own sentences once shown (to build one, 2/3 of the words, or a right answer before this level); any other only when covered.
    // Typing a whole sentence takes both: 2/3 of the words and a right answer before this level.
    k.fits = (type, it, les, extra) => {
      if (!isSent(it)) return true;
      const share = k.cover(it, extra).share, right = R?.right ? R.right.has(it._key) : S.words[it._key]?.s >= 1;
      if (type === "type" && !(right && share >= 2 / 3)) return false;
      if (!les.items.includes(it) || !shown.has(it._key)) return share === 1;
      return !BUILDS.has(type) || right || share >= 2 / 3;
    };
    return k;
  }
  // Daily test, practice and repeats ask learned items. A lesson finished long ago can hold an item added since: its card comes first, then "what does it mean?".
  function showFirst(q) {
    const seen = new Set();
    return q.flatMap((e) => {
      const it = e.item;
      if (!it || e.letters || answered(it._key) || seen.has(it)) return [e];
      seen.add(it);
      return [mk("intro", it, null, it._ctx.les), Object.assign(e, { type: notLetters(it) ? pick(["mc-ig2en", "mc-en2ig"], 1)[0] : "mc-ig2en", hard: false })];
    });
  }

  /* ───────────── tap a word for its meaning ─────────────
     Only from our own short items (one or two words, with their other spellings) and helper phrases. No meaning: plain text. */
  let glosses = null; // "nwa nwoke" -> what our items say it means, tone marks ignored: [{ ig, en, unsure }]
  function glossFor(words) {
    if (!glosses) {
      glosses = new Map();
      const add = (it, spelling) => {
        const t = toksOf(spelling), k = t.join(" "), list = glosses.get(k) || [];
        if (!t.length || spelling.includes("…") || (it._ctx && t.length > 2) || list.some((o) => o.en === it.en)) return;
        // Another word or a shorter form ("egusi" for "ofe egusi") is shown as itself, with its own clip only: the full name may be the missing word.
        const bare = (s) => plain(s).replace(/ /g, "");
        glosses.set(k, [...list, { ig: bare(spelling) === bare(it.ig) ? it.ig : spelling, en: it.en, unsure: it.unsure }]);
      };
      ALL_ITEMS().filter((it) => !it._ctx.sec.reference && wordCount(it.ig) <= 2).concat(HELPERS).forEach((it) => [it.ig, ...(it.alt || [])].forEach((w) => add(it, w)));
    }
    return glosses.get(words);
  }
  const canTap = "popover" in (window.HTMLElement?.prototype || {}); // an older browser keeps plain text
  // Igbo text to read -> HTML where each word with a meaning is a button. it: an item, or { ig } for other text.
  // blank: place of a word left out; hl(k): words to highlight. A phrase never reaches over the blank, a comma or a full stop.
  function tapHtml(it, { blank = -1, hl } = {}) {
    const words = it.ig.trim().split(/\s+/), keys = words.map((w, k) => k === blank ? "" : strictKey(w)), on = canTap && (R?.mode !== "test" || R.state.answered) && (!it._ctx || notLetters(it));
    const phrase = (a, n) => { const p = keys.slice(a, a + n); return p.length === n && p.every(Boolean) && words.slice(a, a + n - 1).every((w) => /[\p{L}\p{M}'’-]$/u.test(w)) && glossFor(p.join(" ")) ? p.join(" ") : ""; };
    const longest = (k) => { for (let n = words.length; n; n--) for (let a = Math.max(0, k - n + 1); a <= k; a++) { const p = phrase(a, n); if (p) return p; } return ""; };
    let any = false;
    const html = words.map((w, k) => {
      if (k === blank) return '<span class="mi-blank" lang="en" role="img" aria-label="blank">&nbsp;</span>';
      const key = on && longest(k);
      if (key) any = true;
      const word = key ? `<button type="button" class="mi-tap" data-tap="${esc(key)}" aria-haspopup="dialog">${esc(w)}</button>` : esc(w);
      return hl?.(k) ? `<mark class="mi-hl">${word}</mark>` : word;
    }).join(" ");
    return any ? `<span role="group" aria-label="${esc(words.map((w, k) => k === blank ? "blank" : w).join(" "))}">${html}</span>` : html; // the label lets a screen reader say the whole sentence
  }
  // Real recordings only: no clip, no speaker.
  const meaningHtml = (key) => glossFor(key).map((it) => `<div class="mi-meaning-row"><p><span class="mi-ig mi-ig-em">${esc(it.ig)}</span> ${esc(it.en)}${it.unsure ? " " + flagHtml(true) : ""}</p>${audioFor(it) ? speakerBtn(it, false) : ""}</div>`).join("");
  const closeMeaning = () => document.getElementById("meaning")?.hidePopover();
  function showMeaning(word) {
    if (R && !R.state.answered) R.state.looked = true;
    document.getElementById("meaning")?.remove(); // one at a time
    const pop = document.createElement("div"), key = word.dataset.tap;
    Object.assign(pop, { id: "meaning", className: "mi-meaning text-body", popover: "auto", tabIndex: -1, innerHTML: meaningHtml(key) });
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", glossFor(key).map((it) => it.ig + ": " + it.en + (it.unsure ? ", being checked" : "")).join("; "));
    pop.addEventListener("toggle", (e) => {
      if (e.newState !== "closed") return;
      if (word.isConnected && (document.activeElement === document.body || pop.contains(document.activeElement))) word.focus({ preventScroll: true });
      pop.remove();
    });
    word.after(pop); // next in the Tab order
    word.focus({ preventScroll: true }); // the browser gives focus back to it on Escape
    pop.showPopover();
    placeMeaning();
    pop.focus({ preventScroll: true }); // a screen reader says the label
  }
  // Under the word, or over it when there is more room there; always inside the window.
  function placeMeaning() {
    const pop = document.getElementById("meaning"), word = pop?.previousElementSibling;
    if (!word) return;
    const w = word.getBoundingClientRect(), b = pop.getBoundingClientRect(), { clientWidth: wide, clientHeight: high } = document.documentElement, gap = 8;
    if (w.bottom < 0 || w.top > high) return closeMeaning();
    const below = high - w.bottom, over = below < pop.scrollHeight + 3 * gap && w.top > below;
    pop.style.maxHeight = (over ? w.top : below) - 2 * gap + "px";
    pop.style.left = Math.max(gap, Math.min(w.left + w.width / 2 - b.width / 2, wide - b.width - gap)) + "px";
    pop.style.top = over ? "auto" : w.bottom + gap + "px";
    pop.style.bottom = over ? high - w.top + gap + "px" : "auto";
  }
  document.addEventListener("click", (e) => { const word = e.target.closest?.(".mi-tap"); if (word) showMeaning(word); });
  window.addEventListener("scroll", placeMeaning, true);
  window.addEventListener("resize", placeMeaning);

  /* ───────────── level builder (WP B) ───────────── */
  // Exercise instruction texts (fixed catalogue).
  const INSTR = {
    "mc-ig2en": "Select the correct meaning", "mc-en2ig": "Select the correct Igbo",
    "bank": "Translate this sentence", "type": "Write this in Igbo", "match": "Tap the pairs", "speak": "Speak this sentence",
    "recall": "Say this in Igbo", "fill-blank": "Fill in the blank",
    "bank-en": "Write this in English", "listen-tap": "Tap what you hear", "listen-mc": "What did you hear?", "listen-type": "Type what you hear", "listen-gap": "Listen. Which word is missing?",
    "pattern": "Select the missing word", "next-line": "What comes next?"
  };
  // Extension registry for new exercise types (G/I): EXT[type] = { render(ex) -> {body, foot?}, bind(ex) }. Call submit(ok, solution) to grade.
  const EXT = {};
  // k: what has been shown (a level passes its own; daily test, practice and review use the saved progress).
  const typeOpts = (it, k) => { const n = wordCount(it.ig), b = it.ig.includes("…"); return { bank: n >= 2 && n <= 8 && !b, type: n <= 6 && !b && (n < 3 || (k || shownSoFar()).fits("type", it, it._ctx.les)), "fill-blank": n >= 3 && n <= 8 && !b }; };
  const isMcType = (t) => t.startsWith("mc") || t === "fill-blank";

  /* ───────────── new exercise types (WP G): listen-mc, listen-tap, bank-en, pattern — all registered in EXT ───────────── */
  const hasAudio = (it) => !!audioFor(it);
  const igToks = (it) => it.ig.split(/\s+/).map(cleanTok).filter(Boolean);
  const notLetters = (it) => it._ctx && it._ctx.les.type !== "letters" && it._ctx.les.lessonMode !== "read";
  // Audio-only types are only ever scheduled for items that have a clip (never a silent speaker).
  const okListenMc = (it) => notLetters(it) && hasAudio(it) && !it.ig.includes("…") && wordCount(it.ig) <= 8;
  const okListenTap = (it) => { const n = igToks(it).length; return notLetters(it) && hasAudio(it) && !it.ig.includes("…") && n >= 2 && n <= 7; };
  // Typed by ear: one or two words, right at least once before this run.
  const okListenType = (it) => notLetters(it) && hasAudio(it) && wordCount(it.ig) <= 2 && typeOpts(it).type && (R?.right ? R.right.has(it._key) : S.words[it._key]?.s >= 1);
  // Hear the gap: a sentence met before, its own clip (not one of another spelling), every word shown. The gap is a word of 3 letters or more that the sentence holds once.
  const gapSpots = (it) => { const t = it.ig.split(/\s+/).map(plain); return t.map((_, k) => k).filter((k) => t[k].length >= 3 && t.indexOf(t[k]) === t.lastIndexOf(t[k])); };
  const okListenGap = (it, k) => isSent(it) && wordCount(it.ig) <= 8 && notLetters(it) && answered(it._key) && hasAudio(it) && audioFor(it) === audioExact[nfc(it.ig)] && gapSpots(it).length > 0 && (k || shownSoFar()).cover(it).share === 1;
  // English tiles for an Igbo sentence: first meaning, lower-case, no punctuation, 2-6 words.
  const enRaw = (it) => String(it.en).replace(PRONOUNS, "$1").replace(/\([^)]*\)/g, " ").split(/[\/;]/)[0].replace(/\s+/g, " ").trim();
  const enToks = (it) => enRaw(it).split(" ").map((t) => t.toLowerCase().replace(/[.,!?;:…"“”]+$/u, "").replace(/^["“”]+/u, "")).filter(Boolean);
  const EN_WORD = /^[a-z][a-z'’-]*$/;
  const okBankEn = (it) => { const t = enToks(it); return notLetters(it) && !it.ig.includes("…") && t.length >= 2 && t.length <= 6 && t.every((w) => EN_WORD.test(w)); };
  let enWordPool = null;
  function enDecoys(it, toks, n) {
    if (!enWordPool) { enWordPool = new Map(); ALL_ITEMS().filter(notLetters).forEach((p) => enToks(p).forEach((w) => { if (!EN_WORD.test(w) || w.length < 2) return; if (!enWordPool.has(w)) enWordPool.set(w, new Set()); enWordPool.get(w).add(p._ctx.sec); })); }
    const own = new Set(toks), met = metInMeet(enToks), known = [], same = [], other = [];
    for (const [w, secs] of enWordPool) { if (own.has(w)) continue; (met.has(w) ? known : secs.has(it._ctx.sec) ? same : other).push(w); }
    return shuffle(known).concat(shuffle(same)).slice(0, n).concat(shuffle(other)).slice(0, n);
  }
  // NEW PATTERN: three sentences of the same lesson that share their first two or last two words.
  // Two become examples, the third is the blank. Returns null when the lesson has no such trio (then no pattern exercise).
  function findPattern(les) {
    if (les.type === "letters" || les.lessonMode === "read") return null;
    const groups = new Map();
    les.items.forEach((it) => {
      if (it.ig.includes("…")) return;
      const raw = it.ig.split(/\s+/), c = raw.map(cleanTok);
      if (raw.length < 3 || raw.length > 6 || c.some((w) => !w)) return;
      [["s", c.slice(0, 2)], ["e", c.slice(-2)]].forEach(([side, fr]) => {
        const k = side + "|" + fr.join(" ");
        if (!groups.has(k)) groups.set(k, { side, frame: fr, list: [] });
        groups.get(k).list.push({ it, raw, c });
      });
    });
    const ok = [...groups.values()].filter((g) => new Set(g.list.map((x) => shown(x.it.ig))).size >= 3);
    if (!ok.length) return null;
    const g = shuffle(ok).sort((a, b) => b.list.length - a.list.length)[0], list = shuffle(g.list);
    const tgt = list[0], exs = list.slice(1, 3);
    const idxs = tgt.c.map((w, k) => k).filter((k) => g.side === "s" ? k >= 2 : k < tgt.c.length - 2);
    return { side: g.side, frame: g.frame, target: tgt.it, examples: exs.map((x) => x.it), blankIdx: pick(idxs, 1)[0] };
  }
  const hlSentence = (it, side) => { const n = wordCount(it.ig); return tapHtml(it, { hl: (k) => side === "s" ? k < 2 : k >= n - 2 }); };

  // Shared bits for the new types.
  const listenOnly = (it) => { const a = audioFor(it); return `<button type="button" class="mi-speaker mi-speaker--big" data-audio="${esc(a.file)}" title="Play the audio" aria-label="Play the audio">${ICON.speaker}</button>${slowBtn(a)}`; };
  const checkBtn = (btn) => btn("check", "Check").replace(">Check", " disabled>Check");
  const skipListen = '<button class="mi-btn mi-btn--secondary mi-btn--block text-button mi-mt-2" id="skip-listen" type="button">Can\'t listen now</button>';
  function bindSkipListen(ex, to) {
    const b = document.getElementById("skip-listen"); if (!b) return;
    // No penalty: the same item comes back as a text exercise.
    b.onclick = () => { const o = typeOpts(ex.item); R.queue[R.i] = Object.assign({}, ex, { type: to === "bank" && !o.bank ? "mc-ig2en" : to, no: [...(ex.no || []), "listen-mc"] }); renderStep(); };
  }
  function bankMarkup(c, label, promptHtml, tokens, decoys, cls) {
    R.state.tokens = tokens; R.state.built = []; R.state.tiles = shuffle([...tokens, ...decoys]);
    return `${c.head(label)}<div class="mi-prompt-word">${promptHtml}</div>
      <div class="mi-bank-answer${cls}" id="built" role="group" aria-label="Your answer"></div>
      <div class="mi-bank${cls}">${R.state.tiles.map((t, k) => `<button class="mi-tile text-option" data-t="${k}">${esc(t)}</button>`).join("")}</div>`;
  }
  const mcMarkup = (opts, ig) => `<div class="mi-choices">${opts.map((o, k) => `<button class="mi-choice text-option" aria-pressed="false" data-v="${esc(o)}"><span class="mi-choice-key text-caption" aria-hidden="true">${k + 1}</span><span class="mi-choice-text${ig ? " mi-ig" : ""}">${esc(o)}</span></button>`).join("")}</div>`;
  function bindMc() {
    const check = document.getElementById("check");
    app.querySelectorAll(".mi-choice").forEach((b) => b.onclick = () => {
      if (R.state.answered) return;
      app.querySelectorAll(".mi-choice").forEach((x) => { x.classList.remove("is-selected"); x.setAttribute("aria-pressed", x === b); });
      b.classList.add("is-selected"); R.state.value = b.dataset.v; check.disabled = false;
    });
    check.onclick = () => submit(R.state.value === R.state.correct, R.state.solution);
  }
  function bindBank(isRight, solution) {
    const check = document.getElementById("check"), built = document.getElementById("built");
    const redraw = () => {
      built.innerHTML = R.state.built.map((k, n) => `<button class="mi-tile text-option" data-n="${n}">${esc(R.state.tiles[k])}</button>`).join("");
      app.querySelectorAll(".mi-bank .mi-tile").forEach((b) => { const used = R.state.built.includes(+b.dataset.t); b.classList.toggle("is-used", used); b.disabled = used; b.setAttribute("aria-hidden", used ? "true" : "false"); });
      built.querySelectorAll(".mi-tile").forEach((b) => b.onclick = () => { if (R.state.answered) return; R.state.built.splice(+b.dataset.n, 1); redraw(); });
      check.disabled = !R.state.built.length;
    };
    app.querySelectorAll(".mi-bank .mi-tile").forEach((b) => b.onclick = () => { if (R.state.answered || b.classList.contains("is-used")) return; R.state.built.push(+b.dataset.t); redraw(); });
    check.onclick = () => submit(isRight(R.state.built.map((k) => R.state.tiles[k]).join(" ")), solution);
  }
  const igRight = (it) => (b) => [it.ig, ...(it.alt || [])].some((a) => shown(a) === shown(b));

  EXT["listen-mc"] = {
    render(ex, c) {
      const it = ex.item, bad = listenDecoys(it, 2);
      if (bad.length < 2) bad.push(...distract(it, "ig", 5).filter((p) => !bad.includes(p)).slice(0, 2 - bad.length)); // tiny pools only
      const opts = shuffle([it, ...bad]).map((o) => o.ig);
      R.state.correct = it.ig; R.state.solution = it.ig;
      return { body: `${c.head(INSTR["listen-mc"])}<div class="mi-prompt-word mi-listen">${listenOnly(it)}</div>${mcMarkup(opts, true)}`, foot: checkBtn(c.btn) + skipListen };
    },
    bind(ex) { bindMc(); bindSkipListen(ex, "mc-ig2en"); }
  };
  EXT["listen-tap"] = {
    render(ex, c) {
      const it = ex.item, toks = igToks(it);
      return { body: bankMarkup(c, INSTR["listen-tap"], `<span class="mi-listen">${listenOnly(it)}</span>`, toks, bankDecoys(it, toks, Math.max(1, Math.min(2, 8 - toks.length)), true), " mi-ig"), foot: checkBtn(c.btn) + skipListen };
    },
    bind(ex) { bindBank(igRight(ex.item), ex.item.ig); bindSkipListen(ex, "bank"); }
  };
  // The English stays hidden until the answer: the sound decides. Wrong words sound clearly different from every word of the sentence and of its other spellings.
  EXT["listen-gap"] = {
    render(ex, c) {
      const it = ex.item, k = ex.blankIdx ??= pick(gapSpots(it), 1)[0], ans = cleanTok(it.ig.split(/\s+/)[k]);
      const own = [it.ig, ...(it.alt || [])].flatMap((ig) => igToks({ ig })), bad = bankDecoys(it, own, 2, true, shownSoFar().words);
      if (bad.length < 2) bad.push(...bankDecoys(it, own.concat(bad), 2 - bad.length, true)); // few words shown yet
      R.state.correct = ans; R.state.solution = it.ig;
      return { body: `${c.head(INSTR["listen-gap"])}<div class="mi-prompt-word mi-listen">${listenOnly(it)}</div>
        <p class="mi-fill mi-ig text-word">${tapHtml(it, { blank: k })}</p>${mcMarkup(shuffle([ans, ...bad]), true)}`, foot: checkBtn(c.btn) + skipListen };
    },
    bind(ex) { bindMc(); bindSkipListen(ex, "fill-blank"); }
  };
  EXT["bank-en"] = {
    render(ex, c) {
      const it = ex.item, toks = enToks(it);
      R.state.enSolution = toks.join(" ");
      return { body: bankMarkup(c, INSTR["bank-en"], `<span class="text-word mi-ig">${tapHtml(it)}</span>${speakerBtn(it, false)}${it.unsure ? flagHtml(true) : ""}`, toks, enDecoys(it, toks, Math.max(1, Math.min(2, 8 - toks.length))), ""), foot: checkBtn(c.btn) };
    },
    bind(ex) { const it = ex.item; bindBank((b) => sameEnItems(it).concat(it).some((p) => enParts(p.en).includes(enNorm(b))), R.state.enSolution); }
  };
  EXT.pattern = {
    render(ex, c) {
      const p = ex.pat, it = ex.item, toks = it.ig.split(/\s+/), k = p.blankIdx, ans = cleanTok(toks[k]);
      const opts = shuffle([ans, ...bankDecoys(it, toks.map(cleanTok), 2)]);
      R.state.correct = ans; R.state.solution = it.ig;
      const exHtml = p.examples.map((e) => `<div class="mi-pat-ex"><p class="mi-ig text-word">${hlSentence(e, p.side)}${e.unsure ? " " + flagHtml(false) : ""}</p><p class="text-caption mi-muted">${esc(e.en)}</p></div>`).join("");
      return { body: `${c.head(INSTR.pattern)}<div class="mi-pat" role="group" aria-label="Two examples of the pattern">${exHtml}</div>
        <div class="mi-prompt-word">${enPromptHtml(it.en)}</div>
        <p class="mi-fill mi-ig text-word">${tapHtml(it, { blank: k })}</p>${mcMarkup(opts, true)}`, foot: checkBtn(c.btn) };
    },
    bind() { bindMc(); }
  };
  // Word pictures. The alt text is the English meaning, so a picture never gives the Igbo away.
  const picHtml = (it, cls) => it.img ? `<img class="mi-pic${cls ? " " + cls : ""}" src="${esc(it.img)}" alt="${esc(enRaw(it))}" width="320" height="320" loading="lazy" decoding="async">` : "";
  // A broad word is never offered with a picture it also fits: [word, ...words whose picture would also be right for it].
  const PIC_CLASH = [["onye", "nwoke", "nwaanyị", "nwa", "nwa nwoke", "nwa nwaanyị"], ["nwa", "nwa nwoke", "nwa nwaanyị"], ["anụ", "ọkụkọ", "azụ"],
    ["nri", "mmiri", "ji", "ofe", "osikapa", "anụ", "azụ", "ọkụkọ", "achịcha", "ose", "nnu", "mmanụ", "oroma", "ugu"]];
  const picClash = (a, b) => PIC_CLASH.some(([w, ...l]) => (a.ig === w && l.includes(b.ig)) || (b.ig === w && l.includes(a.ig)));
  // 3 or 4 pictures, words already shown first (keys in met), then the answer's own unit, no two where one also fits the other's word (broad words go last); null when there are too few.
  function picOpts(it, met) {
    const out = [it];
    const broad = (p) => PIC_CLASH.some(([w]) => w === p.ig);
    shuffle(ALL_ITEMS().filter((p) => p.img && p !== it && !enOverlap(it, p))).sort((a, b) => (met ? met.has(b._key) - met.has(a._key) : 0) || (b._ctx.sec === it._ctx.sec) - (a._ctx.sec === it._ctx.sec) || broad(a) - broad(b))
      .forEach((p) => { if (out.length < 4 && !out.some((o) => picClash(o, p))) out.push(p); });
    return out.length >= 3 ? shuffle(out) : null;
  }
  EXT["pic-mc"] = {
    render(ex, c) {
      const it = ex.item;
      R.state.correct = it._key; R.state.solution = it.ig;
      return { body: `${c.head(`Which one is <span class="mi-ig">${tapHtml(it)}</span>?`)}<div class="mi-prompt-word">${c.listen(it)}${it.unsure ? flagHtml(true) : ""}</div>
        <div class="mi-choices mi-pics">${ex.pics.map((o, k) => `<button class="mi-choice mi-pic-choice" aria-pressed="false" data-v="${esc(o._key)}"><span class="mi-choice-key text-caption" aria-hidden="true">${k + 1}</span>${picHtml(o)}</button>`).join("")}</div>`, foot: checkBtn(c.btn) };
    },
    bind() { bindMc(); }
  };
  const isCard = (e) => e.type === "intro"; // a card shows an item; everything else asks
  // Another question on the same item stays when this one goes.
  const spare = (body, e) => body.some((x) => x !== e && x.item === e.item && !isCard(x));
  // Swap some planned exercises for the new types (same items, so counts stay at <= 12 + HARD). Never twice for one exercise.
  function applyExtras(body, key, les, mkx, lv) {
    const plan = key === "meet" || key === "practise" ? { lmc: 1, ben: 1 } : key === "build" ? { ltap: 1, lmc: 1, ben: 1, pat: 1, lty: 1 } : key === "recap" ? { ltap: 2, lty: 1 } : { ltap: 1, ben: 1, lty: 1 };
    const conv = (n, to, ok, from) => { let c = 0; from.forEach((src) => body.forEach((e) => { if (c < n && e.type === src && !e.hard && !e.prev && !e.xconv && e.item && ok(e.item)) { e.type = to; e.xconv = true; c++; } })); };
    if (plan.pat) {
      const pt = findPattern(les);
      if (pt && lv.focus.includes(pt.target) && lv.can(pt.target)) { const ex = Object.assign(mkx("pattern", pt.target), { pat: pt, xconv: true }), at = body.findIndex((e) => (e.type === "fill-blank" || e.type === "bank") && !e.hard && !e.xconv && !e.prev && (e.item === pt.target || spare(body, e))); if (at >= 0) body[at] = ex; else if (body.length < lv.room) body.push(ex); }
    }
    if (plan.ltap) conv(plan.ltap, "listen-tap", (it) => okListenTap(it) && lv.can(it), ["bank", "fill-blank", "type"]);
    if (plan.lty) conv(plan.lty, "listen-type", okListenType, ["type", "mc-en2ig", "mc-ig2en"]);
    if (plan.lmc) conv(plan.lmc, "listen-mc", okListenMc, ["mc-ig2en", "mc-en2ig", "fill-blank"]);
    if (plan.ben) conv(plan.ben, "bank-en", (it) => okBankEn(it) && lv.can(it), ["mc-ig2en", "bank"]);
    return body;
  }
  // Never 3 of the same type in a row, never the same item twice in a row, as far as the order allows.
  // gate (levels): ready(e) = everything it needs has come; place(e) = the exercise with the helper cards that go before it.
  function smooth(list, gate) {
    const rest = list.slice(), out = [], ready = gate ? gate.ready : () => true;
    const ok = (a) => { const p = out[out.length - 1], pp = out[out.length - 2]; return ready(a) && !((a.item && p && p.item === a.item) || (pp && a.type === p.type && p.type === pp.type)); };
    while (rest.length) {
      // earliest allowed exercise, but a type that is running out of partners goes first (so no run of 3 is stranded at the end)
      const cnt = {}; rest.forEach((e) => { cnt[e.type] = (cnt[e.type] || 0) + 1; });
      let k = -1, best = -1; rest.forEach((e, n) => { if (ok(e) && (cnt[e.type] > best + 0 && (best < 0 || cnt[e.type] > best + 1))) { k = n; best = cnt[e.type]; } });
      if (k < 0) k = rest.findIndex(ok);
      if (k < 0) k = Math.max(0, rest.findIndex(ready));
      const e = rest.splice(k, 1)[0];
      out.push(...(gate ? gate.place(e) : [e]));
    }
    return out;
  }
  // A different exercise type for the same item (mistake re-asks).
  function altType(ex) {
    const it = ex.item, les = it._ctx.les;
    if (les.type === "letters") return ex.type === "mc-lhear" && letterWord(it) ? "mc-lword" : "mc-lhear";
    if (les.lessonMode === "read") return "mc-ig2en"; // reading lessons only ask for the meaning
    const o = typeOpts(it), same = ex.type;
    const c = ["mc-ig2en", "mc-en2ig", "listen-mc", "bank", "type", "fill-blank"].filter((t) => t !== same && (t === "listen-mc" ? okListenMc(it) : t.startsWith("mc") || o[t]) && !ex.no?.includes(t));
    return c.length ? pick(c, 1)[0] : same;
  }
  // A fourth question of one type in a row becomes another type that fits its item. Called when a level is built and, as mistakes come back in between, when a question is drawn.
  const VARIES = new Set(["mc-ig2en", "mc-en2ig", "listen-mc", "bank", "type", "fill-blank", "listen-type", "listen-gap"]);
  function vary(ex, before) {
    const last = before.filter((e) => e.type !== "card").slice(-3);
    if (VARIES.has(ex.type) && notLetters(ex.item) && last.length === 3 && last.every((e) => e.type === ex.type)) ex.type = altType(ex.first ? { ...ex, no: [...(ex.no || []), ...BUILDS] } : ex); // a first question stays recognition
  }
  const metBefore = (les) => { const met = new Set(); Object.values(itemIndex).forEach((v) => { if (v.lesson !== les && !v.section.reference && answered(v.item._key)) met.add(shown(v.item.ig)); }); return met; };
  // A "sentence" is an existing item of 3+ words (no gaps). Pools use 3-8 words so the bank/typing rules still hold.
  const isSent = (it) => !it.ig.includes("…") && wordCount(it.ig) >= 3;
  const SENT_TYPES = ["bank", "type", "fill-blank", "mc-ig2en", "mc-en2ig", "listen-tap", "listen-mc", "bank-en", "pattern", "speak"];
  const isSentEx = (e) => !!e.item && SENT_TYPES.includes(e.type) && isSent(e.item);
  // Sentences for a lesson, best first: its own (focus) -> earlier lessons of the unit -> learned items sharing a word with it -> previous unit / later lessons of the unit.
  const lastSent = {}; // lesson id -> sentences of its latest level: the next level prefers others
  function sentencePool(sec, les, focus, usable) {
    // a sentence from another lesson (or from data/sentences.js) is only used when every word in it has been shown
    const ok = (it) => isSent(it) && wordCount(it.ig) <= 8 && notLetters(it) && (les.items.includes(it) || usable(it));
    const fresh = (l) => { const u = lastSent[les.id] || new Set(); return l.filter((x) => !u.has(x.ig)).concat(l.filter((x) => u.has(x.ig))); };
    const order = (l) => fresh(shuffle(l).filter(ok).sort((a, b) => !!a.unsure - !!b.unsure)); // non-unsure first
    const si = C.sections.indexOf(sec), at = sec.lessons.indexOf(les);
    const mine = new Set(les.items.flatMap((it) => it.ig.split(/\s+/).map(strictKey)));
    const shared = (it) => it.ig.split(/\s+/).filter((w) => mine.has(strictKey(w))).length;
    const learned = allLessons.flatMap((x) => x.les === les ? [] : itemsOf(x.les)).filter((it) => answered(it._key) && shared(it));
    const prev = si > 0 ? C.sections[si - 1].lessons.flatMap(itemsOf) : [];
    const tiers = [les._sent || [], focus, sec.lessons.slice(0, at).flatMap(itemsOf), learned.sort((a, b) => shared(b) - shared(a)), prev.concat(sec.lessons.slice(at + 1).flatMap(itemsOf))];
    return [...new Set(tiers.flatMap((t, k) => k === 3 ? fresh(t.filter(ok)) : order(t)))];
  }
  // Aim for sentences, with those the learner is ready for: swap repeated single words for them. No minimum: without any, the level stays with words.
  function addSentences(body, hard, key, pool, lv) {
    const need = key === "recap" ? 4 : key === "build" ? 2 : 0; // Meet keeps to the lesson's own words
    const all = () => body.concat(hard).filter((e) => !isCard(e)), count = () => all().filter(isSentEx).length;
    // Sentence-led: aim for 50% in Build, 60% in Recap.
    const share = key === "recap" ? 0.6 : key === "build" ? 0.5 : 0, goal = () => Math.max(need, Math.ceil(share * all().length));
    const prefs = key === "recap" ? ["type", "bank", "fill-blank"] : ["bank", "fill-blank", "type"];
    const single = (e) => e.item && !e.first && !e.prev && !isSentEx(e) && !["intro", "speak", "match", "listen-type"].includes(e.type) && wordCount(e.item.ig) < 3;
    let added = 0;
    for (const it of pool) {
      if (!need || count() >= goal()) return;
      if (all().some((e) => e.item === it && !e.first)) continue; // a sentence at most once per level, after its first question
      const o = lv.opts(it);
      const types = (added % 2 && okListenTap(it) && lv.can(it) ? ["listen-tap"] : []).concat(prefs, "mc-ig2en").filter((t) => t.startsWith("mc") || o[t] || t === "listen-tap");
      // a single-word HARD item (its word still has a question) becomes a typed/bank sentence first: Duolingo's hard exercises are sentences
      const h = hard.findIndex((e) => !isSentEx(e) && spare(body, e));
      if (h >= 0 && (o.type || o.bank)) { hard[h] = mk(o.type ? "type" : "bank", it, it._ctx.sec, it._ctx.les); hard[h].hard = true; added++; continue; }
      const ex = mk(types[0], it, it._ctx.sec, it._ctx.les), v = body.findIndex((e) => single(e) && spare(body, e)); // every word keeps a question
      if (v >= 0) body[v] = ex; else if (body.length < lv.room) body.push(ex); else continue;
      added++;
    }
  }
  // A sentence at most once per level: a repeat is swapped for an unused sentence of the pool, else dropped (the first use stays) while the level keeps 10+ cards and questions, 8+ of them questions.
  function dedupeSentences(body, hard, pool, lv) {
    const seen = new Set(), can = (t, p) => t.startsWith("mc") || (BUILDS.has(t) && !lv.can(p) ? false : t === "listen-tap" ? okListenTap(p) : t === "listen-mc" ? okListenMc(p) : t === "bank-en" ? okBankEn(p) : t === "speak" ? hasAudio(p) : lv.opts(p)[t]);
    [body, hard].forEach((list) => {
      for (let k = 0; k < list.length; k++) {
        const e = list[k];
        if (!isSentEx(e) || e.first || e.type === "pattern" || !seen.has(e.item)) { if (e.item && !isCard(e) && !e.first) seen.add(e.item); continue; }
        const used = new Set(body.concat(hard).filter((x) => !isCard(x) && !x.first).map((x) => x.item)); let c = null, t = null; // same type if the pool allows it, else a plain sentence type
        for (t of [e.type, ...(e.hard ? ["type", "bank"] : ["bank", "fill-blank", "mc-ig2en"])]) if ((c = pool.find((p) => !seen.has(p) && !used.has(p) && can(t, p)))) break;
        if (c) { list[k] = Object.assign(mk(t, c, c._ctx.sec, c._ctx.les), e.hard ? { hard: true } : {}); seen.add(c); }
        else if (body.length + hard.length > 10 && body.concat(hard).filter((x) => !isCard(x)).length > 8) list.splice(k--, 1);
      }
    });
  }
  // Each card comes before the questions on its item, with at most two items shown and not asked yet.
  function cardGate(cards) {
    const hidden = new Set(cards), open = new Set();
    return {
      open,
      ready: (e) => isCard(e) ? open.size < 2 : !hidden.has(e.item),
      place: (e) => { if (isCard(e)) { hidden.delete(e.item); open.add(e.item); } else open.delete(e.item); return [e]; }
    };
  }
  function buildLevel(sec, les, key) {
    const keys = levelsFor(les), idx = Math.max(0, keys.indexOf(key)), g = groupsFor(les), items = les.items;
    const single = keys.length === 1, meet = key === "meet"; // Meet: no typing, no sentences from outside the lesson
    const newGroup = single ? items : idx === 0 ? g.A : idx === 1 ? g.B : [];
    let focus = idx === 0 ? (single ? items : g.A) : items;
    const rec = S.levels[les.id] || {};
    const missed = idx > 0 ? (rec.carry || []).map((k) => itemIndex[k] && itemIndex[k].item).filter((it) => it && it._ctx.les === les && answered(it._key)) : [];
    if (les.type === "letters") return buildLesson(sec, les);
    const met = metBefore(les);
    const mkx = (type, it, extra) => Object.assign(mk(type, it, sec, les), extra || {});
    // Listen & read lessons: card + meaning, per level (new cards for this level's group, then meaning questions).
    if (les.lessonMode === "read") {
      const cards = newGroup.concat(focus.filter((it) => !newGroup.includes(it) && !answered(it._key))).slice(0, Math.max(5, newGroup.length)); // the rest wait, as below
      const q = cards.map((it) => mkx("intro", it));
      focus = focus.filter((it) => answered(it._key) || cards.includes(it));
      shuffle(focus).sort((a, b) => cards.includes(b) - cards.includes(a)).forEach((it) => q.push(mkx("mc-ig2en", it)));
      missed.slice(0, 3).forEach((it) => q.push(mkx("mc-ig2en", it, { prev: true })));
      return smooth(q.slice(0, CAP), cardGate(cards));
    }
    // This level's group, then any earlier item never answered (added to a lesson finished long ago). They come first; what does not fit waits.
    const fresh = newGroup.concat(focus.filter((it) => !newGroup.includes(it) && !answered(it._key))).slice(0, Math.max(5, newGroup.length));
    focus = focus.filter((it) => answered(it._key) || fresh.includes(it));
    const isNew = (it) => !answered(it._key) && !met.has(shown(it.ig)), hide = new Set(fresh.filter(isNew).map((it) => it._key));
    const now = shownSoFar(hide), end = shownSoFar(hide); // what has been shown at this point of the queue, and by the end of it
    now.plan = end.plan;
    fresh.filter((it) => !isSent(it)).forEach(end.meet);
    const cards = new Set(fresh.filter((it) => isNew(it) || (isSent(it) && !now.shown.has(it._key) && !end.usable(it)))); // new items, and sentences met elsewhere that hold words never shown
    fresh.forEach(end.meet);
    const carry = missed.filter((it) => les.items.includes(it) || end.usable(it)).slice(0, 3); // a missed extra sentence waits in rec.carry until its words are shown
    const pool = meet ? [] : sentencePool(sec, les, focus, end.usable);
    const can = (it) => end.fits("bank", it, les), opts = (it) => can(it) ? { ...typeOpts(it, end), ...(meet && { type: false }) } : {};
    const used = new Map(), norm = [];
    let flip = Math.random() < 0.5; const choices = () => (flip = !flip) ? ["mc-ig2en", "mc-en2ig"] : ["mc-en2ig", "mc-ig2en"]; // recognition takes turns
    const take = (it, prefs) => { const o = opts(it), u = used.get(it) || new Set(); const c = can(it) ? prefs.filter((t) => t.startsWith("mc") || o[t]) : choices(); const t = c.find((x) => !u.has(x)) || c[0] || "mc-en2ig"; u.add(t); used.set(it, u); return mkx(t, it); };
    // One pass over (up to 5 of) the items; prefs is one preference list, or a list of lists rotated per item for variety.
    const pass = (list, prefs, max) => list.slice(0, max || 5).forEach((it, k) => norm.push(take(it, (Array.isArray(prefs[0]) ? prefs[k % prefs.length] : prefs).concat("mc-en2ig"))));
    const freshFirst = shuffle(focus).sort((a, b) => fresh.includes(b) - fresh.includes(a)); // every new item gets a question
    const matchEx = () => { const m = matchSet(focus, 5); if (m.length >= 2) norm.push({ type: "match", items: m, lesson: les }); };
    // Cards, then the first question on every fresh item: always recognition. No later step changes or drops these.
    cards.forEach((it) => norm.push(mkx("intro", it)));
    fresh.forEach((it) => { const t = okListenMc(it) && Math.random() < 1 / 3 ? "listen-mc" : choices()[0]; used.set(it, new Set([t])); norm.push(mkx(t, it, { first: true, xconv: true })); });
    if (key === "meet" || key === "practise") {
      matchEx(); pass(freshFirst, [["bank"], ["fill-blank", "bank"]], 6); shuffle(focus).forEach((it, k) => norm.push(take(it, k % 2 ? ["fill-blank", "mc-ig2en", "mc-en2ig"] : ["mc-ig2en", "mc-en2ig", "fill-blank"])));
    } else if (key === "build") {
      pass(freshFirst, [["fill-blank", "bank"], ["bank", "fill-blank"], ["type", "bank"], ["bank", "type"]]); matchEx(); pass(shuffle(focus), [["type", "fill-blank", "bank"], ["bank", "type"], ["fill-blank", "type"]]);
    } else if (key === "produce") {
      pass(freshFirst, [["type", "bank"], ["fill-blank", "type"], ["bank", "type"]]); pass(shuffle(focus), [["type", "fill-blank"], ["bank", "fill-blank"]]);
    } else { // recap: typed / gap-fill / bank only, no matching
      pass(freshFirst, [["type", "bank"], ["bank", "type"], ["fill-blank", "type"]]); pass(shuffle(focus), [["bank", "type"], ["type", "fill-blank"], ["fill-blank", "bank"]]);
    }
    // HARD: en->ig. Meet: sentence bank (else choose). Practise: sentence bank (else typing); later levels: typing (else bank). Items the learner can build go first.
    const nHard = key === "meet" || key === "practise" || key === "build" ? 2 : 3, early = key === "meet" || key === "practise";
    const hard = [];
    for (const it of shuffle(focus).sort((a, b) => can(b) - can(a)).slice(0, nHard)) {
      const o = opts(it);
      hard.push(mkx((early ? ["bank", "type"] : ["type", "bank"]).find((t) => o[t]) || "mc-en2ig", it, { hard: true }));
    }
    const space = CAP - nHard - end.plan.size; // cards count in the 15
    carry.splice(Math.max(0, space - 2 * fresh.length)); // the rest stays in rec.carry for the next level
    const room = space - carry.length, lv = { room, focus, can, opts };
    let body = norm.slice(0, room);
    if (S.speakOn && key !== "meet" && Math.random() < 0.25) { const c = body.filter((e) => e.item && !e.first && !isCard(e) && audioFor(e.item)); if (c.length) pick(c, 1)[0].type = "speak"; }
    applyExtras(body, key, les, mkx, lv); addSentences(body, hard, key, pool, lv); dedupeSentences(body, hard, pool, lv);
    const pictured = new Set(); // a word with a picture: its first "choose" question becomes a picture question
    body.forEach((e) => { const p = e.item?.img && !pictured.has(e.item) && (e.type === "mc-ig2en" || e.type === "mc-en2ig") && picOpts(e.item); if (p) { pictured.add(e.item); Object.assign(e, { was: e.type, type: "pic-mc", pics: p }); } });
    const gate = cardGate(cards), past = [], cardsInRow = () => { let n = 0; while (n < past.length && isCard(past[past.length - 1 - n])) n++; return n; };
    const helpersFor = (e) => isCard(e) || now.fits(e.type, e.item, les, []) ? [] : now.cover(e.item).cards;
    const ready = (e) => {
      if (isCard(e)) return gate.ready(e) && cardsInRow() < 2;
      if (e.type === "match") return e.items.every((it) => now.shown.has(it._key));
      return gate.ready(e) && (e.first || (!gate.open.has(e.item) && (!les.items.includes(e.item) || now.shown.has(e.item._key)))) && now.fits(e.type, e.item, les) && cardsInRow() + helpersFor(e).length <= 2;
    };
    const tooSoon = (it) => [...BUILDS].filter((t) => (meet && t === "type") || !now.fits(t, it, les, []));
    const place = (e) => {
      if (!e.item) { past.push(e); return [e]; }
      e.no = tooSoon(e.item); vary(e, past);
      const helpers = helpersFor(e); // just before the sentence that needs them
      helpers.forEach((h) => now.helpers.add(h));
      gate.place(e);
      e.no = tooSoon(e.item); // a mistake on it does not come back as these
      if (meet && e.pics) e.pics = picOpts(e.item, now.shown) || e.pics;
      now.meet(e.item);
      const add = [...helpers.map((h) => mkx("intro", h)), e];
      past.push(...add);
      return add;
    };
    body = smooth(body, { ready, place });
    let pics = 0; body.forEach((e) => { if (isCard(e) || e.type === "card") return; pics = e.type === "pic-mc" ? pics + 1 : 0; if (pics > 2) { e.type = e.was; delete e.pics; pics = 0; } }); // cards between them do not break a run of picture questions
    carry.forEach((it) => body.push(...place(mkx(typeOpts(it, now).bank && now.fits("bank", it, les) ? "bank" : choices()[0], it, { prev: true }))));
    const out = body.slice();
    lastSent[les.id] = new Set(body.concat(hard).filter(isSentEx).map((e) => e.item.ig));
    const lastItem = body.length ? body[body.length - 1].item : null;
    hard.sort((a, b) => helpersFor(a).length - helpersFor(b).length);
    if (hard.length > 1 && hard[0].item === lastItem) hard.push(hard.shift());
    // These say nothing about Igbo, so they give way to two phrase cards: never three screens without a question.
    if (key === "recap") { if (!out.slice(0, 2).every(isCard)) out.unshift({ type: "card", text: "Try the hardest exercises from this level!" }); }
    else if (hard.length && helpersFor(hard[0]).length < 2) out.push({ type: "card", text: "Let's make this a bit harder!" });
    hard.forEach((h) => out.push(...place(h)));
    return out;
  }
  /* ───────────── tricky words ─────────────
     Missed 3 times or more, at least once in every 4 answers, and still weak: asking again the same way does not help. Three good days (strength 3) and a word leaves. */
  const TRICKY = { misses: 3, share: 4, weak: 2, round: 5 };
  const isTricky = (it) => { const w = S.words[it._key]; return !!w && w.wrong >= TRICKY.misses && w.wrong * TRICKY.share >= w.seen && w.s <= TRICKY.weak; };
  const trickyWords = () => learnedWords().map(({ it }) => it).filter(isTricky).sort((a, b) => S.words[b._key].wrong - S.words[a._key].wrong || S.words[a._key].s - S.words[b._key].s);
  // Short words that look or sound nearly the same but mean something else: 2 = the same letters without dots and tones.
  const lookAlike = (a, b) => {
    if (a === b || ![a, b].every((x) => notLetters(x) && wordCount(x.ig) <= 2 && !x.ig.includes("…"))) return 0;
    const [x, y] = [a, b].map((i) => plain(i.ig).replace(/ /g, "")), sim = Math.abs(x.length - y.length) > 0.4 * Math.max(x.length, y.length) ? 0 : editSim(x, y);
    const swap = x.length === 3 && y.length === 3 && [...x].findIndex((c, k) => c !== y[k]); // nna / nne: three letters, one of them easy to confuse
    const like = x === y ? 2 : sim >= 0.7 || (sim > 0.6 && swap !== false && confusable(x[swap], y[swap])) ? sim : 0;
    return like && !enOverlap(a, b) ? like : 0;
  };
  // The learned word it is mixed up with: the one picked for it twice or more, else its closest look-alike. None: undefined.
  function twinOf(it) {
    const mix = S.words[it._key]?.mix || {}, best = (f, min) => learnedWords().map((w) => ({ p: w.it, n: w.it === it ? 0 : f(w.it) })).filter((x) => x.n >= min).sort((a, b) => b.n - a.n)[0]?.p;
    return best((p) => mix[p._key] || 0, 2) || best((p) => lookAlike(it, p), 0.6);
  }
  // One sentence with the word in it and no word that was never shown. Its English must hold the word's own meaning: tones are not compared, so "akwa" can be egg or cloth.
  function trickyExample(it) {
    const k = shownSoFar(), means = enNorm(enRaw(it)).split(" ").filter((w) => w.length > 2 && !/^(the|and|for|you|are|not|with|that|this)$/.test(w));
    return examplesFor(it.ig, ALL_ITEMS().filter((x) => isSent(x) && notLetters(x) && enNorm(x.en).split(" ").some((w) => means.some((m) => w.startsWith(m))) && k.cover(x).share === 1))[0];
  }
  // Each tricky word in a queue: its card again, an easy question without its look-alikes, and a harder question a few steps later (for the first few words).
  function helpTricky(q) {
    const out = [], later = [], helped = new Set(), k = shownSoFar();
    const harder = (e) => {
      const it = e.item, les = it._ctx.les, fit = notLetters(it) ? ["type", "bank", "fill-blank"].filter((t) => typeFits(t, it) && k.fits(t, it, les)) : [];
      return { ...mk(fit.length ? pick(fit, 1)[0] : notLetters(it) ? "mc-en2ig" : "mc-ig2en", it, null, les), ...(e.hard && { hard: true }) };
    };
    q.forEach((e, i) => {
      const it = e.item, wait = later.findIndex((x) => x.e.item === it);
      if (it && wait >= 0) out.push(harder(later.splice(wait, 1)[0].e)); // the queue asks it again anyway
      else if (it && !isCard(e) && !helped.has(it) && isTricky(it)) {
        const avoid = new Set([...Object.keys(S.words[it._key].mix || {}), ...ALL_ITEMS().filter((p) => lookAlike(it, p)).map((p) => p._key)]);
        out.push({ ...mk("intro", it, null, it._ctx.les), again: true }, { ...mk(notLetters(it) && helped.size % 2 ? "mc-en2ig" : "mc-ig2en", it, null, it._ctx.les), avoid });
        helped.add(it);
        if (helped.size <= TRICKY.round) later.push({ e, at: out.length + 3 });
      } else out.push(e);
      if (later.length && later[0].at <= out.length && later[0].e.item !== q[i + 1]?.item && later[0].e.item !== out[out.length - 1].item) out.push(harder(later.shift().e));
    });
    return out.concat(later.map((x) => harder(x.e)));
  }
  const buildTricky = () => helpTricky(trickyWords().slice(0, TRICKY.round).map((it) => mk("mc-ig2en", it, null, it._ctx.les)));
  // The part of a card only a tricky word has.
  function trickyHtml(it) {
    const x = trickyExample(it), twin = twinOf(it);
    const side = (p) => `<div>${picHtml(p, "mi-pic--sm")}<p class="mi-ig text-option">${esc(p.ig)}${p.unsure ? " " + flagHtml(false) : ""}</p><p class="text-caption mi-muted">${esc(p.en)}</p>${audioFor(p) ? speakerBtn(p, false) : ""}</div>`;
    return (x ? `<div class="mi-inset text-gloss mi-meaning-row"><p>Example: <span class="mi-ig mi-ig-em">${tapHtml(x)}</span>${x.unsure ? " " + flagHtml(false) : ""}<br>${esc(x.en)}</p>${audioFor(x) ? speakerBtn(x, false) : ""}</div>` : "")
      + (twin ? `<div class="mi-inset text-gloss"><b>Often mixed up with <span class="mi-ig">${esc(twin.ig)}</span></b><div class="mi-twins">${side(it)}${side(twin)}</div></div>` : "");
  }
  // Mini-lesson of just the missed items: two different exercises each, shuffled.
  function buildPractice(missed) {
    const q = [];
    missed.forEach((it) => {
      const les = it._ctx.les, sec = it._ctx.sec, ex = extraTypes(it, les);
      q.push(mk(primaryType(les), it, sec, les));
      if (ex.length) q.push(mk(pick(ex, 1)[0], it, sec, les));
    });
    return helpTricky(shuffle(q).slice(0, 14));
  }
  // The daily test. It is scored once, so tricky words get no help here.
  function buildReview(n) {
    let pool = learnedWords();
    if (!pool.length) pool = learnedItems(); // only letters learned so far
    if (!pool.length) return [];
    const t = today();
    const score = ({ it }) => { const w = S.words[it._key]; if (!w) return -1; return (w.due <= t ? 0 : 10) + w.s + Math.random() * 2; };
    let chosen = shuffle(pool.slice().sort((a, b) => score(a) - score(b)).slice(0, n));
    if (chosen.length > 1 && chosen.length < ROUND_MIN) chosen = chosen.concat(chosen).slice(0, n); // same order again, so never the same word twice in a row
    const pickT = typePicker();
    return showFirst(chosen.map(({ it, x }) => mk(pickT(it, x.les, true), it, x.sec, x.les)));
  }
  /* Review rounds: up to DAILY_LEN different words, most overdue first. They run as practice, so the daily score never changes. */
  const ROUND_MIN = 5;
  const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  // The question types a word can take in a round of one kind. k: what has been shown.
  const ROUND_TYPES = {
    listen: (it, k) => [okListenMc(it) && "listen-mc", okListenTap(it) && k.fits("listen-tap", it, it._ctx.les) && "listen-tap", okListenGap(it, k) && "listen-gap"],
    speak: (it) => [S.speakOn && canRecord() && notLetters(it) && hasAudio(it) && "speak"],
    write: (it, k) => [notLetters(it) && typeOpts(it, k).type && "type"]
  };
  function roundPool(kind) {
    if (kind === "mixed") return learnedWords();
    if (kind === "starred") return starredWords(); // may hold words never met: showFirst puts their card first
    const k = shownSoFar(); // a word not answered yet starts with its card and meaning, so it waits for a mixed round
    return learnedWords().filter(({ it }) => answered(it._key)).map((w) => ({ ...w, types: ROUND_TYPES[kind](w.it, k).filter(Boolean) })).filter((w) => w.types.length);
  }
  function buildRound(kind, dueOnly) {
    const pickT = typePicker(), strength = (it) => S.words[it._key]?.s ?? 0;
    const words = shuffle(dueOnly ? dueWords() : roundPool(kind)).sort((a, b) => dueOf(a.it).localeCompare(dueOf(b.it)) || strength(a.it) - strength(b.it)).slice(0, DAILY_LEN);
    const q = showFirst(words.map(({ it, x, types }) => mk(types ? pick(types, 1)[0] : pickT(it, x.les, true), it, x.sec, x.les)));
    return ROUND_TYPES[kind] ? q : helpTricky(q); // the other rounds keep one type
  }
  function startRound(kind, dueOnly) { startRun({ mode: "practice", round: kind, queue: buildRound(kind, dueOnly) }); }
  const oneKind = () => !!ROUND_TYPES[R.round]; // listen, speak and write rounds keep their type

  // "I know this: test me". The one deliberate exception to "show, then ask": the learner says they know these words, so there are no cards.
  // Up to CAP questions, taken from each lesson in turn; items still being checked are asked last. No word is saved until the test is passed (finishRun).
  function buildTest(sec, lessons) {
    const decks = lessons.map((l) => shuffle(l.items).sort((a, b) => !!a.unsure - !!b.unsure)), items = [];
    for (let k = 0; items.length < CAP && decks.some((d) => d[k]); k++) items.push(...shuffle(decks.filter((d) => d[k])).map((d) => d[k]));
    const n = { "mc-ig2en": 0, "mc-en2ig": 0, "listen-mc": 0 };
    let last = "";
    return shuffle(items.slice(0, CAP)).map((it) => {
      const fits = Object.keys(n).filter((t) => t === "mc-ig2en" || (t === "listen-mc" ? okListenMc(it) : notLetters(it) && wordCount(it.ig) <= 8));
      last = shuffle(fits).sort((a, b) => (a === last) - (b === last) || n[a] - n[b])[0];
      n[last]++;
      return mk(last, it, sec, it._ctx.les);
    });
  }
  function startTest(sec) {
    const lessons = sec.lessons.filter((l) => !S.completed[l.id]);
    startRun({ mode: "test", sec, lessons, pip: "Test · " + sec.title, queue: buildTest(sec, lessons) });
  }

  // After a passed test: a Write round on the lessons it skipped, words the test asked first. Empty when too few can be typed.
  function buildTestWrite(lessons) {
    const k = shownSoFar(), items = shuffle(lessons.flatMap((l) => l.items)).filter((it) => ROUND_TYPES.write(it, k)[0]).sort((a, b) => !answered(a._key) - !answered(b._key)).slice(0, DAILY_LEN);
    if (items.length < ROUND_MIN) return [];
    return showFirst(items.map((it) => mk("type", it, null, it._ctx.les))).map((e) => e.type === "intro" ? e : Object.assign(e, { type: "type" })); // a new word: its card, then still typed
  }

  // Speaking from memory: a word at strength 3 or more, outside a skill's first level, whose English does not hold the Igbo.
  const okRecall = (it) => R.level !== "meet" && S.words[it._key]?.s >= 3 && notLetters(it) && wordCount(it.ig) <= 8 && !it.ig.includes("…") && !tellsIgbo(it);
  // When another learned word could answer the same English: the number of words, and the first letters that tell them apart.
  function recallHint(it) {
    const low = (p) => nfc(p.ig).toLowerCase(), rivals = ALL_ITEMS().filter((p) => p._key !== it._key && notLetters(p) && answered(p._key) && enOverlap(p, it)).map(low);
    if (!rivals.length) return "";
    const ch = low(it).match(/\P{M}\p{M}*/gu), start = (n) => ch.slice(0, n).join("");
    let n = 1;
    while (n < ch.length - 1 && (ch[n - 1] === " " || rivals.some((w) => w.startsWith(start(n))))) n++;
    const words = wordCount(it.ig);
    return `Hint: ${words} word${words > 1 ? "s" : ""}${n < ch.length ? `, starting with “${start(n).trim()}”` : ""}`;
  }

  /* ───────────── runner ───────────── */
  let R = null; // current run
  function startRun(opts) {
    if (!opts.queue.length) { toast("Finish a lesson first to unlock this!"); return; }
    if (!history.state?.run) {
      if (!history.state?.sheet) remember(opts.from);
      const { sheet, ...origin } = history.state;
      history[sheet ? "replaceState" : "pushState"]({ run: true, origin }, "");
    }
    document.body.classList.remove("results");
    R = Object.assign({ i: 0, correct: 0, wrong: 0, answered: 0, failed: [], reviewDone: false, carryOk: new Set(), start: Date.now(), firstTry: {}, missed: new Map(), maxPct: 0 }, opts);
    const q1 = R.queue.find((e) => e.type !== "card" && !isCard(e));
    if (q1?.type === "speak" && R.round !== "speak") q1.type = altType({ ...q1, no: [...BUILDS] }); // nobody starts by speaking unless they chose a Speak round: recognise it first
    R.right = new Set(Object.keys(S.words).filter((k) => S.words[k].s >= 1)); // right before this run
    document.body.classList.add("in-lesson");
    renderStep();
  }
  function leaveRun() {
    if (R?.mode === "listen") {
      if (LISTEN_STEPS[R.phase]) { holdListen("paused"); return false; } // Back pauses first, then leaves
      endListen();
    } else if (R?.mode === "rush") {
      if (R.phase === "play") { pauseRush(); return false; } // the same: Back pauses first
      if (R.phase === "paused" && R.score && !confirm("Leave without saving this round's points?")) return false;
    } else if (R && (R.i > 0 || R.state.answered) && !confirm(R.mode === "test" ? "Leave the test? Your lessons stay as they are." : "Quit? Your progress in this lesson will be lost.")) return false;
    R?.stopMic?.();
    R = null;
    return true;
  }
  // Never goes backwards when a mistake is re-queued and the total grows.
  function progressPct() { R.maxPct = Math.max(R.maxPct || 0, Math.round((R.i / R.queue.length) * 100)); return R.maxPct; }
  const MEET_REASKS = 3; // mistakes add at most this many questions to Meet; every miss is still carried to the next level
  const endReview = () => !R.reviewDone && R.mode !== "daily" && R.mode !== "dialogue" && R.level !== "meet" ? R.failed.slice(0, 3) : [];
  // "n/N" over every question still to come, re-asked mistakes included (cards are not counted).
  function countText() {
    let pos = 0, all = endReview().length;
    R.queue.forEach((q, k) => { if (q.type === "card" || isCard(q) || q.noCount) return; all++; if (k <= R.i) pos++; });
    return Math.max(1, pos) + "/" + all;
  }
  const letterHint = (it) => String(it.en).replace(/^[a-z]+ '[^']*' — /, "");
  const letterHintHtml = (it) => `<span class="text-gloss">${esc(letterHint(it))}</span>`;
  function showLetterHint(ex) {
    ex.noAudio = true;
    const p = app.querySelector(".mi-prompt"), w = app.querySelector(".mi-prompt-word");
    if (p) p.textContent = "Which letter sounds like this?";
    if (w) w.innerHTML = letterHintHtml(ex.item);
    document.getElementById("skip-listen")?.remove();
  }
  const levelName = (key) => (LEVEL_DEFS[key] || {}).name || key;

  function renderStep() {
    if (R.mode === "listen") return openListen();
    if (R.mode === "rush") return openRush();
    if (R.mode === "ears") return openEars();
    R.stopMic?.();
    R.stopMic = null;
    let ex = R.queue[R.i];
    const again = ex ? [] : endReview();
    if (again.length) {
      // "Let's review what you missed!" then the failed exercises again as PREVIOUS MISTAKE (max 3).
      R.reviewDone = true;
      R.queue.push({ type: "card", text: "Let's review what you missed!" });
      again.forEach((f) => R.queue.push(Object.assign({}, f, { reviewEx: true, extra: true, answeredOnce: false, hard: false })));
      ex = R.queue[R.i];
    }
    if (!ex) return finishRun();
    if (ex.item && !oneKind() && !ex.avoid && R.mode !== "test") vary(ex, R.queue.slice(0, R.i));
    R.state = { answered: false };
    const flag = (it) => it && it.unsure ? flagHtml(true) : "";
    const listen = (it) => speakerBtn(it, true);
    const btn = (id, label, extra) => `<button class="mi-btn mi-btn--block text-button${extra ? " " + extra : ""}" id="${id}">${label}</button>`;
    let body = "", foot = btn("check", "Check").replace(">Check", " disabled>Check");
    const badges = [];
    if (ex.type === "pattern" && !ex.reviewEx) badges.push(["new", "New pattern"]);
    if (ex.hard) badges.push(["hard", "Hard"]);
    if (ex.prev || ex.reviewEx) badges.push(["prev", "Previous mistake"]);
    const head = (label) => (badges.length ? `<div class="mi-ex-meta">${badges.map(([c, t]) => `<span class="mi-badge mi-badge--${c} text-label">${t}</span>`).join("")}</div>` : "") + `<h1 class="mi-prompt text-title">${label}</h1>`;

    if (EXT[ex.type]) {
      const r = EXT[ex.type].render(ex, { head, btn, esc, listen });
      body = r.body; if (r.foot) foot = r.foot;
    } else if (ex.type === "card") {
      body = `<div class="mi-card mi-intro mi-gear"><p class="text-title">${esc(ex.text)}</p></div>`;
      foot = btn("next", "Continue");
    } else if (ex.type === "intro") {
      const it = ex.item;
      body = `<div class="mi-card mi-intro">
        <span class="mi-badge mi-badge--${ex.again ? "prev" : "new"} text-label">${ex.again ? "Tricky" : "New"} ${ex.letters ? "letter" : wordCount(it.ig) > 1 ? "phrase" : "word"}</span>
        ${picHtml(it)}<div class="mi-intro-word"><span class="mi-ig text-word">${it._ctx && isSent(it) ? tapHtml(it) : esc(it.ig)}</span>${voiceBtn(it, true, true)}</div>
        <p class="mi-intro-gloss text-gloss mi-muted">${esc(it.en)}${flag(it)}</p>
        ${ex.again ? "" : it.ex ? `<div class="mi-inset text-gloss">Example: <span class="mi-ig mi-ig-em">${it._ctx ? esc(it.ex) : tapHtml({ ig: it.ex })}</span></div>` : ""}
        ${it.note ? `<div class="mi-inset text-gloss"><b>Tip:</b> ${esc(it.note)}</div>` : ""}
        ${ex.again ? trickyHtml(it) : ""}
      </div>`;
      foot = btn("next", "Got it");
    } else if (ex.type === "mc-lhear" || ex.type === "mc-lword") {
      // Letters, audio first: nothing in the prompt or options gives the letter away.
      const it = ex.item, hear = ex.type === "mc-lhear";
      let correct, opts, prompt, label;
      if (hear) {
        correct = it.ig; opts = shuffle([it, ...distract(it, "ig", 3)]).map((o) => o.ig);
        if (audioFor(it) && !ex.noAudio) { label = "Which letter do you hear?"; prompt = speakerBtn(it, true, true); foot += skipListen; }
        else { label = "Which letter sounds like this?"; prompt = letterHintHtml(it); }
      } else {
        const w = letterWord(it); correct = w; label = "Which word starts with this letter?";
        const L = plain(it.ig), bad = ALL_ITEMS().filter((p) => p !== it && p._ctx.les.type === "letters").map(letterWord).filter((x) => x && !plain(x).startsWith(L) && x !== w);
        opts = shuffle([w, ...pick([...new Set(bad)], 3)]);
        prompt = `<span class="text-word mi-ig">${esc(it.ig)}</span>`;
      }
      R.state.correct = correct; R.state.solution = correct;
      body = `${head(label)}
        <div class="mi-prompt-word">${prompt}</div>${mcMarkup(opts, true)}`;
    } else if (ex.type === "fill-blank") {
      const it = ex.item, toks = it.ig.split(/\s+/);
      const cand = toks.map((t, k) => k).filter((k) => cleanTok(toks[k]) && !toks[k].includes("…"));
      if (ex.blankIdx === undefined) ex.blankIdx = pick(cand, 1)[0];
      const k = ex.blankIdx, ans = cleanTok(toks[k]);
      const opts = shuffle([ans, ...bankDecoys(it, toks.map(cleanTok), 2)]);
      R.state.correct = ans; R.state.solution = it.ig;
      body = `${head(INSTR["fill-blank"])}<div class="mi-prompt-word">${enPromptHtml(it.en)}</div>
        <p class="mi-fill mi-ig text-word">${tapHtml(it, { blank: k })}</p>
        ${mcMarkup(opts, true)}`;
    } else if (ex.type === "mc-ig2en" || ex.type === "mc-en2ig") {
      const it = ex.item, toEn = ex.type !== "mc-en2ig";
      const field = toEn ? "en" : "ig";
      const opts = shuffle([it, ...distract(it, field, 3, ex.avoid)]);
      R.state.correct = it[field];
      const label = ex.letters ? (toEn ? "What sound does this letter make?" : "Which letter is this?") : INSTR[ex.type];
      body = `${head(label)}
        <div class="mi-prompt-word">${toEn ? `<span class="text-word mi-ig">${tapHtml(it)}</span>` + listen(it) + flag(it) : enPromptHtml(it.en)}</div>
        ${mcMarkup(opts.map((o) => o[field]), !toEn)}`;
    } else if (ex.type === "type" || ex.type === "listen-type") {
      const it = ex.item, hear = ex.type === "listen-type";
      if (hear) foot += skipListen;
      body = `${head(INSTR[ex.type])}
        <div class="mi-prompt-word${hear ? " mi-listen" : ""}">${hear ? listenOnly(it) : enPromptHtml(it.en)}</div>
        <textarea class="mi-input mi-ig text-option" id="answer" placeholder="Type in Igbo…" aria-label="Your answer in Igbo" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
        <p class="mi-input-hint text-caption mi-muted">Use your keyboard; tap a key below for ị ọ ụ ṅ</p>
        <div class="mi-keys" role="group" aria-label="Igbo letters">${["ị", "ọ", "ụ", "ṅ", "Ị", "Ọ", "Ụ", "'"].map((k) => `<button class="mi-key mi-ig text-option" data-k="${k}" aria-label="Insert ${k}">${k}</button>`).join("")}</div>`;
    } else if (ex.type === "bank") {
      const it = ex.item;
      const tokens = it.ig.split(/\s+/).map(cleanTok).filter(Boolean); // lower-case, no final punctuation: no capital giveaway
      body = bankMarkup({ head }, INSTR.bank, enPromptHtml(it.en), tokens, bankDecoys(it, tokens, Math.max(0, Math.min(2, 8 - tokens.length))), " mi-ig"); // 3-8 tiles, 1-2 decoys
    } else if (ex.type === "speak" && okRecall(ex.item)) {
      // No Igbo and no clip in the page until the learner has tried (see reveal in bindSpeak).
      const it = ex.item, hint = recallHint(it), mic = canRecord();
      R.state.recall = true;
      body = `${head(INSTR.recall)}
        <div class="mi-prompt-word">${enPromptHtml(it.en)}</div>${hint ? `<p class="text-gloss mi-muted mi-center">${esc(hint)}</p>` : ""}
        <div class="mi-speak-area"><button class="mi-mic" id="mic" aria-label="Record"${mic ? "" : " hidden"}>${ICON.mic}</button>
          <p class="text-caption mi-muted" id="mic-status" role="status">${mic ? "Tap the mic, say it, tap again to stop. Or say it out loud and tap Show me." : "Say it out loud, then tap Show me."}</p></div>
        <div class="mi-speak-result" id="speak-result" role="group" aria-label="Answer" tabindex="-1"></div>`;
      foot = `${btn("show-me", "Show me")}<button class="mi-btn mi-btn--secondary mi-btn--block text-button" id="skip-speak">Can't speak now</button>`;
    } else if (ex.type === "speak") {
      const it = ex.item, one = wordCount(it.ig) === 1;
      body = `${head(one ? "Speak this word" : INSTR.speak)}
        <div class="mi-card mi-intro">
          <div class="mi-intro-word"><span class="mi-ig text-word">${tapHtml(it)}</span>${listen(it)}</div>
          <p class="mi-intro-gloss text-gloss mi-muted">${esc(it.en)}${flag(it)}</p>
          <p class="mi-hint text-caption mi-muted mi-mt-3">Hear a native speaker first, then record yourself.</p>
          ${hasAudio(it) ? `<button type="button" class="mi-btn mi-btn--secondary text-button" id="along">Say it along</button><p class="text-caption mi-muted" id="along-status" role="status"></p>` : ""}
        </div>
        <div class="mi-speak-area"><button class="mi-mic" id="mic" aria-label="Record">${ICON.mic}</button>
          <p class="text-caption mi-muted" id="mic-status" role="status">Tap the mic, say the ${one ? "word" : "phrase"}, tap again to stop.</p></div>
        <div class="mi-speak-result" id="speak-result"></div>`;
      foot = `<button class="mi-btn mi-btn--secondary mi-btn--block text-button" id="skip-speak">Can't speak now</button><p class="text-caption mi-muted mi-center">Skips speaking for the rest of this lesson. It doesn't affect your score.</p>`;
    } else if (ex.type === "match") {
      R.state.left = shuffle(ex.items); R.state.right = shuffle(ex.items); R.state.done = 0; R.state.mistakes = 0;
      body = `${head(INSTR.match)}
        <div class="mi-match">
          <div class="mi-choices">${R.state.left.map((it) => `<button class="mi-choice mi-ig text-option" data-side="l" aria-pressed="false" data-key="${esc(it._key)}">${esc(it.ig)}</button>`).join("")}</div>
          <div class="mi-choices">${R.state.right.map((it) => `<button class="mi-choice text-option" data-side="r" aria-pressed="false" data-key="${esc(it._key)}">${esc(ex.lesson.type === "letters" ? it.en.split(" — ")[1] || it.en : it.en)}</button>`).join("")}</div>
        </div>`;
      foot = btn("check", "Continue").replace(">Continue", " disabled>Continue");
    }

    const pct = progressPct();
    const lesson = R.level && findLesson(R.lessonId).les;
    app.innerHTML = `<div class="mi-runner">
      <div class="mi-runner-top"><button class="mi-close" id="quit" aria-label="Quit lesson">${ICON.close}</button><div class="mi-pbar" role="progressbar" aria-label="Lesson progress" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><span class="mi-count text-caption">${countText()}</span></div>
      ${R.level ? `<p class="mi-level-pip text-caption mi-muted">${esc(lesson.title)} <em>/</em> ${esc(levelName(R.level))} · Level ${R.levelIdx + 1} of ${R.levelTotal}</p>` : R.pip ? `<p class="mi-level-pip text-caption mi-muted">${esc(R.pip)}</p>` : ""}
      <div class="mi-runner-body">${body.includes("<h1") ? "" : `<h1 class="sr-only">${esc(lesson?.title || R.pip || "Practice")}</h1>`}${body}</div>
      <div class="mi-sheet" id="foot">${foot}</div>
    </div>`;
    window.scrollTo(0, 0);
    stopAudio();
    announce("");
    bindStep(ex);
    if (document.activeElement === document.body) { // the last Continue is gone: start keyboard and screen reader on the question
      const q = app.querySelector(".mi-prompt") || app; q.setAttribute("tabindex", "-1"); q.focus({ preventScroll: true });
    }
    showTip();
    // "Hear it first": auto-play once on new cards and speaking prompts.
    if (S.autoAudio && !R.state.recall && (ex.type === "intro" || ex.type === "speak" || ex.type === "mc-lhear" || ex.type === "listen-mc" || ex.type === "listen-tap" || ex.type === "listen-type" || ex.type === "listen-gap")) {
      const own = ex.type === "intro" && famPlays(ex.item), a = audioFor(ex.item), btn = app.querySelector(".mi-runner-body button[data-audio], .mi-runner-body button[data-voice]");
      if (own || a) setTimeout(() => { if (R && R.queue[R.i] === ex && !R.state.answered && !ex.noAudio) { if (own) playVoice(ex.item.ig, btn, true); else playClip(a.file, btn, true); } }, durBase());
    }
  }

  function bindStep(ex) {
    document.getElementById("quit").onclick = () => backTo();
    const check = document.getElementById("check");
    const next = document.getElementById("next");
    if (next) {
      next.onclick = () => {
        const k = ex.type === "intro" && !ex.letters && ex.item._key;
        if (k) save(() => { S.words[k] ||= { s: 0, seen: 0, wrong: 0, due: today() }; }); // shown, not answered yet
        R.i++; renderStep();
      };
      next.focus(); return;
    }

    if (EXT[ex.type]) { EXT[ex.type].bind(ex, { submit }); return; }
    if (isMcType(ex.type)) {
      R.state.solution ||= ex.item[ex.type === "mc-en2ig" ? "ig" : "en"];
      bindMc();
      if (ex.type === "mc-lhear") { const sk = document.getElementById("skip-listen"); if (sk) sk.onclick = () => { stopAudio(); showLetterHint(ex); }; }
    }
    if (ex.type === "type" || ex.type === "listen-type") {
      bindSkipListen(ex, "type");
      const ta = document.getElementById("answer");
      ta.focus();
      ta.oninput = () => { check.disabled = !ta.value.trim(); };
      ta.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); if (!check.disabled) check.click(); } };
      app.querySelectorAll(".mi-key").forEach((b) => b.onclick = () => {
        const s = ta.selectionStart, e = ta.selectionEnd;
        ta.value = ta.value.slice(0, s) + b.dataset.k + ta.value.slice(e);
        ta.selectionStart = ta.selectionEnd = s + b.dataset.k.length; ta.focus(); ta.oninput();
      });
      check.onclick = () => {
        const g = typedGrade(ex.item, ta.value, ex.type === "listen-type");
        ta.disabled = true;
        ta.classList.add(g ? "is-correct" : "is-wrong");
        submit(!!g, ex.item.ig, g === "loose" ? "Almost! Watch the dots: " : null);
      };
    }
    if (ex.type === "bank") {
      bindBank((b) => answersFor(ex.item).some((a) => shown(a) === shown(b)), ex.item.ig);
    }
    if (ex.type === "speak") bindSpeak(ex);
    if (ex.type === "match") {
      let sel = null;
      app.querySelectorAll(".mi-match .mi-choice").forEach((b) => b.onclick = () => {
        if (b.classList.contains("is-matched") || b.classList.contains("is-correct")) return;
        if (!sel || sel.dataset.side === b.dataset.side) {
          if (sel) { sel.classList.remove("is-selected"); sel.setAttribute("aria-pressed", "false"); }
          sel = b; b.classList.add("is-selected"); b.setAttribute("aria-pressed", "true"); return;
        }
        const ok = sel.dataset.key === b.dataset.key;
        const pair = [sel, b]; sel = null;
        pair.forEach((x) => { x.classList.remove("is-selected"); x.setAttribute("aria-pressed", "false"); x.classList.add(ok ? "is-correct" : "is-wrong"); });
        announce(`${ok ? "Matched" : "Not a match"}: ${pair.map((x) => x.dataset.side === "l" ? `<span lang="ig">${esc(x.textContent)}</span>` : esc(x.textContent)).join(", ")}.`);
        save(() => { const [a, b] = pair.map((x) => x.dataset.key); grade(a, ok, false, b); if (!ok) grade(b, false, false, a); });
        if (!ok) { R.state.mistakes++; pair.forEach((x) => { const v = itemIndex[x.dataset.key]; if (v) R.missed.set(v.item._key, v.item); }); }
        setTimeout(() => {
          if (!R || R.queue[R.i] !== ex) return; // quit or moved on meanwhile
          pair.forEach((x) => { x.classList.remove("is-correct", "is-wrong"); if (ok) { x.classList.add("is-matched"); x.disabled = true; } });
          if (ok && ++R.state.done === ex.items.length) check.onclick(); // last pair: move straight on
        }, ok ? durBase() : 2 * durBase());
      });
      check.onclick = () => { R.answered++; if (R.state.mistakes === 0) R.correct++; else R.wrong++; R.i++; renderStep(); };
    }
  }

  /* ── speaking ──
     1. Records you (MediaRecorder) so you can play yourself back next to a native speaker.
     2. If the browser offers speech recognition for Igbo (ig-NG), it also auto-checks what it heard.
        Igbo support in browsers is patchy, so when it's unavailable you grade yourself. */
  function similarity(a, b) {
    a = looseKey(a); b = looseKey(b);
    if (!a.length || !b.length) return 0;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return 1 - d[a.length][b.length] / Math.max(a.length, b.length);
  }
  // family: { done(blob), failed() } from the family check. Then it only records: no run, no grading, no speech recognition.
  // practice: record and compare only, nothing is scored (a story line you play).
  function bindSpeak(ex, family, practice) {
    const mic = document.getElementById("mic"), status = document.getElementById("mic-status"), out = document.getElementById("speak-result");
    const recall = !!R?.state.recall, showMe = document.getElementById("show-me"), alongBtn = document.getElementById("along");
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    let rec = null, recog = null, chunks = [], heard = [], recording = false, starting = false, disposed = false;
    let stream = null, autoFailed = !!family || recall || !SR || !S.speakAuto, maxTimer = null, endTimer = null, recSession = 0;
    const clearTimers = () => { clearTimeout(maxTimer); maxTimer = null; clearTimeout(endTimer); endTimer = null; };
    const releaseMic = () => { if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } };
    const resetMicUi = () => { recording = false; mic.classList.remove("is-recording"); mic.innerHTML = ICON.mic; mic.setAttribute("aria-label", "Record"); };
    (family || R).stopMic = () => {
      if (along) stopAudio();
      disposed = true; recording = false; recSession++;
      clearTimers();
      if (rec) { rec.onstop = null; rec.onerror = null; try { if (rec.state !== "inactive") rec.stop(); } catch (e) {} rec = null; }
      releaseMic();
      if (recog) { try { recog.abort(); } catch (e) {} recog = null; }
    };
    if (!family && !practice) document.getElementById("skip-speak").onclick = () => {
      if (R.round === "speak" && !R.answered) return backTo(); // nothing done yet, so no results
      // Like Duolingo: skip speaking for the rest of this session.
      if (R.mode === "daily") { // the test keeps its length, so swap instead of dropping
        R.queue.forEach((q, k) => { if (k >= R.i && q.type === "speak") q.type = "mc-ig2en"; });
        return renderStep();
      }
      R.queue = R.queue.filter((q, k) => k <= R.i || q.type !== "speak");
      R.i++; renderStep();
    };
    const selfGrade = (note, prefix) => {
      if (family) return family.failed();
      if (practice) { out.innerHTML = `${note ? `<p class="text-caption mi-center">${note}</p>` : ""}${prefix || ""}`; status.textContent = "Tap the mic to try again, or continue."; return; }
      out.innerHTML = `${note ? `<p class="text-caption mi-center">${note}</p>` : ""}${prefix || ""}
        <p class="text-gloss mi-center">Compare with the native speaker. How did you do?</p>
        <div class="mi-btnrow"><button class="mi-btn mi-btn--secondary text-button" id="sg-no">Needs practice</button><button class="mi-btn text-button" id="sg-yes">I said it well</button></div>`;
      document.getElementById("sg-yes").onclick = () => submit(true, ex.item.ig);
      document.getElementById("sg-no").onclick = () => submit(false, ex.item.ig);
    };
    // Speaking from memory: the answer appears once, after the try, and the learner is the judge.
    const reveal = (playback) => {
      const it = ex.item, also = [...new Set(sameEnItems(it).filter((p) => p === it || !p.unsure).flatMap((p) => [p.ig, ...(p.alt || [])]))].filter((w) => shown(w) !== shown(it.ig));
      mic.parentElement.remove(); showMe.remove();
      out.innerHTML = `<div class="mi-card mi-intro"><div class="mi-intro-word"><span class="mi-ig text-word">${esc(it.ig)}</span>${playback ? "" : speakerBtn(it, true)}</div>
          <p class="mi-intro-gloss text-gloss mi-muted">${esc(it.en)}${it.unsure ? flagHtml(true) : ""}</p>
          ${also.length ? `<p class="text-caption mi-muted">Also right: <span class="mi-ig">${also.map(esc).join(" / ")}</span></p>` : ""}</div>
        <div class="mi-mt-3">${playback}</div><p class="text-gloss mi-center">Did you say it?</p>
        <div class="mi-btnrow"><button class="mi-btn mi-btn--secondary text-button" id="sg-no">Not yet</button><button class="mi-btn text-button" id="sg-yes">I said it</button></div>`;
      document.getElementById("sg-yes").onclick = () => submit(true, it.ig);
      document.getElementById("sg-no").onclick = () => submit(false, it.ig);
      out.focus();
    };
    if (showMe) showMe.onclick = () => { if (recording) return mic.onclick(); recSession++; reveal(""); }; // a mic request still open is dropped
    if (alongBtn) alongBtn.onclick = () => {
      if (recording || starting) return;
      sayAlong(audioFor(ex.item).file, (text) => { alongBtn.textContent = text ? "Stop" : "Say it along"; document.getElementById("along-status").textContent = text; });
    };
    const finish = (errNote) => {
      clearTimers();
      releaseMic();
      if (disposed || !mic.isConnected) return;
      resetMicUi();
      const mime = rec?.mimeType || "";
      rec = null;
      if (errNote && recall) { status.textContent = "Recording didn't work. Say it out loud, then tap Show me."; return; }
      if (errNote) { status.textContent = "Tap the mic to try again."; return selfGrade(errNote); }
      if (family) return chunks.length ? family.done(new Blob(chunks, { type: mime })) : family.failed();
      // Original / You: two SpeakerButtons instead of a native <audio controls> bar.
      const own = chunks.length ? URL.createObjectURL(new Blob(chunks, { type: mime })) : "";
      const playback = own ? `<div class="mi-playback">
          ${practice && !audioFor(ex.item) ? "" : `<div class="mi-playback-item">${speakerBtn(ex.item, false)}<span class="text-caption mi-muted">Original</span></div>`}
          <div class="mi-playback-item"><button type="button" class="mi-speaker" data-audio="${esc(own)}" aria-label="Play your recording">${ICON.speaker}</button><span class="text-caption mi-muted">You</span></div>
        </div>` : "";
      if (!autoFailed && heard.length) {
        const best = heard.map((h) => ({ h, s: similarity(h, ex.item.ig) })).sort((a, b) => b.s - a.s)[0];
        status.textContent = "";
        out.innerHTML = `${playback}<p class="text-gloss mi-center">We heard: <span class="mi-ig mi-ig-em">${esc(best.h)}</span> (${Math.round(best.s * 100)}% match)</p>`;
        if (practice) { status.textContent = "Tap the mic to try again, or continue."; return; }
        if (best.s >= 0.75) return submit(true, ex.item.ig);
        out.innerHTML += `<div class="mi-btnrow"><button class="mi-btn mi-btn--secondary text-button" id="again">Try again</button><button class="mi-btn mi-btn--secondary text-button" id="self">Grade myself</button></div>`;
        document.getElementById("again").onclick = () => { out.innerHTML = ""; heard = []; chunks = []; status.textContent = "Tap the mic and try again."; };
        document.getElementById("self").onclick = () => selfGrade("", playback);
        return;
      }
      if (recall) return reveal(playback);
      status.textContent = "";
      selfGrade(playback ? "Play yourself back:" : "", playback);
    };
    mic.onclick = async () => {
      if (R?.state.answered || starting) return;
      if (recording) {
        clearTimers();
        try { recog && recog.stop(); } catch (e) {}
        if (rec && rec.state !== "inactive") { try { rec.stop(); return; } catch (e) {} }
        finish();
        return;
      }
      clearTimers(); releaseMic();
      chunks = []; heard = []; out.innerHTML = ""; stopAudio();
      const session = ++recSession;
      let myRec = null;
      starting = true; status.textContent = "Opening the microphone…"; // taps are ignored until it is open
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (disposed || !mic.isConnected || R?.state?.answered || session !== recSession) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        myRec = new MediaRecorder(stream);
        rec = myRec;
        myRec.ondataavailable = (e) => { if (session === recSession && e.data.size) chunks.push(e.data); };
        myRec.onstop = () => {
          if (session !== recSession) return;
          clearTimers(); releaseMic();
          endTimer = setTimeout(() => { if (session === recSession) finish(); }, autoFailed ? 0 : 400);
        };
        myRec.onerror = () => {
          if (session !== recSession) return;
          try { recog && recog.abort(); } catch (e) {}
          recog = null;
          myRec.onstop = null; myRec.onerror = null;
          finish("Recording didn't work." + (practice ? "" : " Tap the mic to try again, or grade yourself:"));
        };
        myRec.start();
      } catch (e) {
        releaseMic();
        rec = null;
        if (session !== recSession) return; // left or revealed meanwhile
        if (recall) { mic.hidden = true; status.textContent = "Microphone isn't available here. Say it out loud, then tap Show me."; showMe.focus(); return; }
        status.textContent = "";
        return selfGrade("Microphone isn't available here (check the browser's mic permission). Say it out loud anyway!");
      } finally {
        starting = false;
      }
      if (!autoFailed) {
        let srFailed = false;
        try {
          const myRecog = new SR();
          recog = myRecog;
          myRecog.lang = "ig-NG"; myRecog.maxAlternatives = 5; myRecog.interimResults = false;
          myRecog.onresult = (e) => { if (session === recSession) for (const r of e.results) for (const alt of r) heard.push(alt.transcript); };
          myRecog.onerror = (e) => {
            srFailed = true;
            if (["language-not-supported", "not-allowed", "service-not-allowed", "network"].includes(e.error)) { autoFailed = true; save(() => { S.speakAuto = false; }); }
          };
          myRecog.onend = () => { if (session === recSession && !autoFailed && !srFailed && recording && rec === myRec && rec.state !== "inactive") { try { rec.stop(); } catch (e) { finish(); } } };
          myRecog.start();
        } catch (e) { autoFailed = true; }
      }
      recording = true; mic.classList.add("is-recording"); mic.innerHTML = ICON.stop; mic.setAttribute("aria-label", "Stop recording"); status.textContent = "Recording… tap stop when you've finished.";
      maxTimer = setTimeout(() => {
        if (session === recSession && recording && rec === myRec && rec.state !== "inactive") {
          try { recog && recog.stop(); } catch (e) {}
          try { rec.stop(); } catch (e) { finish(); }
        }
      }, 8000);
    };
  }

  function shortTip(t) { t = String(t).trim(); if (t.length <= 150) return t; const cut = t.slice(0, 150), k = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; ")); return k > 60 ? cut.slice(0, k + 1) : cut.replace(/\s+\S*$/, "") + "…"; }
  // The word behind the wrong option that was picked, if the options were whole words.
  const pickedKey = (ex) => /^(mc-ig2en|mc-en2ig|listen-mc|pic-mc)$/.test(ex.type) && !ex.letters && (itemIndex[R.state.value]?.item || ALL_ITEMS().find((p) => p.en === R.state.value))?._key;
  const CONT_WAIT = 400; // Continue appears where Check was, so a double tap on Check must not skip the correction
  function submit(ok, solution, almost) {
    if (R.state.answered) return;
    R.state.answered = true;
    if (along) stopAudio();
    closeMeaning();
    const ex = R.queue[R.i];
    const firstAttempt = !ex.answeredOnce;
    ex.answeredOnce = true;
    R.answered++;
    if (ok) R.correct++; else R.wrong++;
    if (ok && ex.prev) R.carryOk.add(ex.item._key);
    // Mistakes (not in the daily test or a unit test, which are scored once): re-asked 4-6 exercises later as a DIFFERENT type,
    // then again at the end of the level as PREVIOUS MISTAKE (see renderStep), and carried to the next level. Meet: a few re-asks and no end round.
    if (!ok && R.mode !== "daily" && R.mode !== "test" && R.mode !== "dialogue" && firstAttempt && !ex.reviewEx && !ex.extra && !(R.level === "meet" && R.queue.filter((q) => q.reask).length >= MEET_REASKS)) {
      if (!R.failed.some((f) => f.item === ex.item)) R.failed.push(ex);
      const at = Math.min(R.queue.length, R.i + 1 + 4 + Math.floor(Math.random() * 3));
      R.queue.splice(at, 0, { type: oneKind() ? ex.type : altType(ex), item: ex.item, lesson: ex.lesson, letters: ex.letters, no: ex.no, reask: true, extra: true });
    }
    if (!ok) R.missed.set(ex.item._key, ex.item);
    if (R.mode === "daily" || R.mode === "test") R.firstTry[R.i] = ok;

    app.querySelectorAll(".mi-choices .mi-choice").forEach((b) => {
      b.disabled = true;
      const right = b.dataset.v === R.state.correct, picked = b.classList.contains("is-selected");
      if (right || picked) {
        b.classList.remove("is-selected");
        b.classList.add(right ? "is-correct" : "is-wrong");
        b.insertAdjacentHTML("beforeend", `<span class="mi-choice-mark">${right ? ICON.check : ICON.close}</span><span class="sr-only">${right ? "correct answer" : "your answer, wrong"}</span>`);
      }
    });
    const foot = document.getElementById("foot");
    foot.className = "mi-sheet " + (ok ? "mi-sheet--correct" : "mi-sheet--wrong");
    const praise = pick(["Ọ dị mma! (Good!)", "Jisie ike! (Well done!)", "Ezigbo! (Excellent!)", "Correct!"], 1)[0];
    const msg = ok ? (almost ? almost.replace(/[:\s]+$/, "") : praise) : "Not quite.";
    const showSol = !ok || almost;
    const it = ex.item;
    // Answer line: the Igbo in mi-ig 600 with a replay speaker; when right, "X means Y".
    const igSol = solution === it.ig || ex.q?.type === "next-line";
    const sol = showSol ? `Correct answer: <span class="${igSol ? "mi-ig " : ""}mi-ig-em">${igSol ? tapHtml(solution === it.ig ? it : { ig: solution }) : esc(solution)}</span>${ex.type === "listen-type" || ex.type === "listen-gap" ? " means " + esc(it.en) : ""}`
      : `<span class="mi-ig mi-ig-em">${tapHtml(it)}</span> means ${esc(it.en)}`;
    foot.innerHTML = `<p class="mi-sheet-head text-heading"><span class="mi-sheet-mark">${ok ? ICON.check : ICON.close}</span>${esc(msg)}</p>
      ${ex.type === "pic-mc" && ok ? "" : picHtml(it, "mi-pic--sm")}<div class="mi-sheet-sol text-body"><span>${sol}</span>${voiceBtn(it, false)}</div>
      ${!ok && (it.note || (ex.lesson && ex.lesson.tip)) ? `<p class="mi-sheet-note mi-sheet-tip text-caption"><b>Tip:</b> ${esc(shortTip(it.note || ex.lesson.tip))}</p>` : ""}
      ${it.unsure ? `<p class="mi-sheet-note text-caption">${flagHtml(true)} Still being checked with a native speaker.</p>` : ""}
      <button class="mi-btn mi-btn--block text-button${ok ? "" : " mi-btn--danger"}" id="cont">Continue</button>`;
    announceSheet(foot);
    const cont = document.getElementById("cont");
    cont.focus();
    const shownAt = Date.now();
    cont.onclick = (e) => { if (e?.isTrusted && Date.now() - shownAt < CONT_WAIT) return; R.i++; renderStep(); };
    if (R.mode !== "test") save(() => grade(ex.item._key, ok, R.state.looked, !ok && pickedKey(ex))); // a test saves its words only when passed
  }

  /* What the results screen may say: only words met, only dates and XP that are saved. */
  const metWords = (les) => les.items.filter((it) => S.words[it._key]);
  function tomorrowLine() {
    const next = addDays(today(), 1), due = learnedWords().filter(({ it }) => dueOf(it) === next).length, left = S.goal - (S.xpByDay[today()] || 0);
    return (due ? `${due} word${due === 1 ? "" : "s"} will be ready to review tomorrow. ` : "") + (left > 0 ? `${left} XP left for today's goal.` : "Today's goal is met.");
  }
  // One short phrase already shown, to use on a real person: this lesson before the rest of its unit, recorded and two words or more first.
  function sayPhrase(sec, les) {
    if (!sec || sec.reference) return null;
    const fits = (it) => S.words[it._key] && !it.unsure && wordCount(it.ig) <= 4 && !/…|\.\.\.|_/.test(it.ig);
    const rank = (it) => (les.items.includes(it) ? 4 : 0) + (audioFor(it) ? 2 : 0) + (wordCount(it.ig) > 1 ? 1 : 0);
    const found = sec.lessons.flatMap((l) => l.items).filter(fits), best = Math.max(...found.map(rank));
    return found.length ? pick(found.filter((it) => rank(it) === best), 1)[0] : null;
  }
  function finishRun() {
    const r = R; R = null;
    syncFromStorage();
    document.body.classList.remove("in-lesson");
    const scored = r.answered || 1;
    const acc = Math.round((r.correct / scored) * 100);
    let xp = 0, title = "Lesson complete!", extra = "", unlocked = "", levelLine = "", nextKey = null, nextX = null;
    const perfect = r.wrong === 0 && r.answered > 0, failed = r.mode === "test" && acc < 80;
    if (r.mode === "lesson" && r.level) {
      // Level result: stored per level KEY so it survives a switch from 3 to 5 levels per skill.
      const fx = findLesson(r.lessonId), les = fx.les, keys = levelsFor(les), rec = levelRec(les.id);
      const firstLvl = !rec.r[r.level] || rec.r[r.level].migrated, isLast = r.level === keys[keys.length - 1], old = rec.r[r.level] || {};
      xp = firstLvl ? (LEVEL_DEFS[r.level] || {}).xp || 10 : 5;
      rec.r[r.level] = { acc, best: Math.max(acc, old.best || 0), n: (old.n || 0) + 1, date: today() };
      // carry: this level's misses + earlier carried items not yet answered right (a level asks 3; the rest wait, so none is dropped)
      const mine = [...r.missed.keys()].filter((k) => itemIndex[k] && itemIndex[k].lesson === les);
      rec.carry = [...new Set([...mine, ...(rec.carry || []).filter((k) => itemIndex[k] && !r.carryOk.has(k))])]; // rec is read now: another tab may have added to it
      const prog = nodeProgress(les);
      if (prog.complete) {
        const first = !S.completed[les.id], nx = fx.sec.lessons[fx.li + 1];
        if (first && nx) unlocked = nx.title;
        const prev = S.completed[les.id] || { times: 0, best: 0 };
        S.completed[les.id] = { times: prev.times + (isLast ? 1 : 0), best: Math.max(prev.best, acc), date: today() };
        if (first) extra = "New words added to your daily test.";
      }
      title = perfect ? "Perfect lesson!" : "Level " + (keys.indexOf(r.level) + 1) + " complete!";
      levelLine = prog.complete ? "All " + prog.total + " levels complete" : "Level " + (keys.indexOf(r.level) + 1) + " of " + prog.total + " complete";
      nextKey = prog.next; nextX = fx;
    } else if (r.mode === "lesson") {
      const first = !S.completed[r.lessonId];
      const fx = findLesson(r.lessonId), nx = fx && fx.sec.lessons[fx.li + 1];
      if (first && nx && !fx.sec.reference) unlocked = nx.title;
      xp = first ? 15 : 8;
      const prev = S.completed[r.lessonId] || { times: 0, best: 0 };
      S.completed[r.lessonId] = { times: prev.times + 1, best: Math.max(prev.best, acc), date: today() };
      if (first && !fx.sec.reference) extra = "New words added to your daily test.";
    } else if (r.mode === "node" || r.mode === "dialogue") {
      // Optional nodes: practice, unit review, story. XP + word strength (grade() ran per answer); never gate anything.
      const nd = r.node, prev = S.nodes[nd.id] || { n: 0, best: 0 };
      const rec = { n: prev.n + 1, best: Math.max(prev.best || 0, acc), date: today() };
      if (prev.part || r.queue.some((ex) => ex.type === "dlg-part")) rec.part = true; // played as one of the speakers
      if (nd.kind === "review") {
        const passed = acc >= 70; rec.passed = !!prev.passed || passed;
        xp = passed ? (prev.passed ? 10 : 20) : 8; title = passed ? "Unit review passed!" : "Almost there!";
        extra = passed ? "Pass mark (70%) reached." : "Pass mark is 70%. Try again whenever you like. It never blocks the next unit.";
      } else if (nd.kind === "dialogue") {
        xp = prev.n ? 5 : 15; title = "Story complete!"; extra = r.answered ? `${r.correct} of ${r.answered} questions right.` : "";
      } else { xp = prev.n ? 5 : 10; title = "Practice done!"; extra = "Your weakest words got extra attention."; }
      S.nodes[nd.id] = rec;
    } else if (r.mode === "test") {
      const left = r.lessons.filter((l) => !S.completed[l.id]); // read now: another tab may have finished some
      extra = `You got ${r.correct} of ${r.answered} right.`;
      if (failed) {
        title = "Good try!"; extra += " You need 80% to skip these lessons. Nothing was lost, and the lessons will teach you the rest.";
        if (left.length) { nextX = findLesson(left[0].id); nextKey = nodeProgress(left[0]).next; }
      } else {
        title = "You passed!"; xp = left.length ? 20 : 0;
        Object.entries(r.firstTry).forEach(([k, ok]) => grade(r.queue[k].item._key, ok));
        left.forEach((les) => {
          const rec = levelRec(les.id);
          levelsFor(les).forEach((k) => { rec.r[k] ||= { acc, best: acc, n: 1, date: today() }; }); // levels already done keep their records
          rec.carry = [...new Set([...(rec.carry || []), ...les.items.map((it) => it._key).filter((k) => r.missed.has(k))])];
          S.completed[les.id] = { times: 1, best: acc, date: today() };
          // A word never asked has no record, so review shows its card first. One left at seen 0 (card seen, never answered) would stay out of review.
          les.items.forEach((it) => { const w = S.words[it._key]; if (w && !w.seen) Object.assign(w, { seen: 1, due: today() }); });
        });
        extra += ` ${left.length} lesson${left.length === 1 ? "" : "s"} marked as done. Words you missed or were not asked will come up in your daily test.`;
      }
    } else if (r.mode === "daily") {
      const right = Object.values(r.firstTry).filter(Boolean).length;
      const total = Object.keys(r.firstTry).length;
      xp = 10 + right;
      title = "Daily test done!";
      const prev = S.daily[today()];
      if (!prev || right > prev.score) S.daily[today()] = { score: right, total };
      extra = `You scored ${right} / ${total}.`;
    } else { xp = 5; title = "Practice done!"; }
    addXp(xp); markActive(); save(); refreshStats();
    const write = r.mode === "test" && !failed ? buildTestWrite(r.lessons) : [];
    const secs = Math.max(1, Math.round((Date.now() - r.start) / 1000));
    const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
    // Title follows the outcome.
    if (r.mode === "lesson" && !r.level && acc < 90) title = acc >= 60 ? "Good effort!" : "Keep going!";
    else if (r.level && perfect) title = "Perfect lesson!";
    else if (r.level && acc < 60) title = "Level done — keep going!";
    const cheer = failed ? "" : perfect ? "No mistakes at all. Ezigbo ọrụ!" : acc >= 90 ? "Ezigbo ọrụ — great work." : acc >= 60 ? "Jisie ike — keep it up." : "Mistakes come back for practice. Ị ga-eme ya!";
    // Key-word recap: the lesson's items, or every word met in a daily/practice round.
    const seen = new Set(), words = [];
    const les = r.mode === "lesson" ? findLesson(r.lessonId) : null;
    (les ? metWords(les.les) : r.queue.flatMap((q) => q.item ? [q.item] : (q.items || []))).forEach((it) => { if (!seen.has(it._key)) { seen.add(it._key); words.push(it); } });
    const more = r.mode === "daily" || r.mode === "practice" ? Math.min(DAILY_LEN, dueWords().length) : 0;
    const streak = liveStreak(), missed = failed ? [] : [...r.missed.values()]; // after a failed test the lessons teach these words first
    const sec = les?.sec || r.sec || units.get(r.node?.unitId);
    const context = [placeFor(sec?.id)?.name, les?.les.title || sec?.title].filter(Boolean).map(esc).join(" &nbsp; / &nbsp; ");
    const practised = new Set(r.queue.filter((q) => q.type !== "intro").flatMap((q) => q.item ? [q.item._key] : (q.items || []).map((it) => it._key))).size;
    const score = acc >= 60 ? `<div><strong>${acc}%</strong>Accuracy</div>` : practised ? `<div><strong>${practised}</strong>${practised === 1 ? "word" : "words"} practised</div>` : "";
    const say = r.mode === "lesson" && r.level && les ? sayPhrase(les.sec, les.les) : null;
    document.body.classList.add("results");
    app.className = "";
    app.innerHTML = `<div class="mi-results">
      <div class="win">
        <div class="medal"><div>${icon("sun")}</div></div>
        <span class="s1">${icon("spark")}</span><span class="s2">${icon("spark")}</span><span class="s3">${icon("spark")}</span>
        ${context ? `<small>${context}</small>` : ""}
        <h1>${title}</h1>
        ${levelLine ? `<div class="level">${levelMarks(nextX.les)}${esc(levelLine)}</div>` : ""}
        <svg viewBox="0 0 210 20" class="flourish" aria-hidden="true"><path d="M1 14c40 0 56-10 72-10s12 12 3 10c-9-3 5-10 20-4m18 0c15-6 29 1 20 4-9 2-13-10 3-10s32 10 72 10"/><path d="m105 5 5 5-5 5-5-5Z" fill="currentColor"/></svg>
      </div>
      <div class="wrap">
      <div class="statline">
        <div><strong>+${xp}</strong>XP</div>${score}<div><strong>${time}</strong>Time</div>
      </div>
      <p class="streak">${icon("fire")}${streak}-day streak</p>${weekRow()}
      ${newMarks()}
      ${unlocked ? `<p class="mi-unlocked text-body"><b>Next lesson unlocked:</b> ${esc(unlocked)}</p>` : ""}
      ${nextKey ? `<button class="gold" id="next-level">${failed ? "Start the lessons" : `Next: Level ${nodeProgress(nextX.les).keys.indexOf(nextKey) + 1} · ${esc(levelName(nextKey))}`}${icon("go")}</button>` : ""}
      ${more ? `<button class="gold" id="review-more">Review ${more} more${icon("go")}</button>` : ""}
      <button class="${nextKey || more ? "wide" : "gold"}" id="done">${nextKey ? "Back to the town" : "Continue"}</button>
      ${write.length ? `<button class="wide" id="write-them">Now write them${icon("go")}</button>` : ""}
      <p class="text-gloss mi-muted">${esc(cheer)}${extra ? " " + esc(extra) : ""}</p>
      <p class="text-gloss mi-muted">${esc(tomorrowLine())}</p>
      ${say ? `<div class="mi-card mi-card--rows"><h2 class="text-heading">Try this on someone today</h2><div class="mi-meaning-row"><p><span class="mi-ig text-word">${esc(say.ig)}</span><br><span class="text-caption mi-muted">${esc(say.en)}</span></p>${audioFor(say) ? speakerBtn(say, false) : ""}</div></div>` : ""}
      ${missed.length ? `<div class="mi-card mi-card--rows"><h2 class="text-heading">Words to review</h2>${missed.map((it) => wordRow(it, it.en)).join("")}<button class="mi-btn mi-btn--secondary mi-btn--block text-button mi-mt-3" id="practise-missed">Practise these</button></div>` : ""}
      ${words.length && !(words.length === missed.length && missed.every((it) => seen.has(it._key))) ? `<div class="mi-card mi-card--rows"><h2 class="text-heading">Words from this ${r.mode === "lesson" ? "lesson" : "round"}</h2>${words.map((it) => wordRow(it, it.en)).join("")}</div>` : ""}
    </div></div>`;
    window.scrollTo(0, 0);
    const nl = document.getElementById("next-level");
    if (nl) { nl.onclick = () => startLevel(nextX, nextKey); nl.focus({ preventScroll: true }); } else document.getElementById("done").focus({ preventScroll: true });
    document.getElementById("done").onclick = () => r.mode === "dialogue" && curView === "stories" ? backTo() : go(r.mode === "daily" || (r.round && curView === "daily") ? "daily" : r.round === "starred" ? "words" : r.mode === "lesson" && findLesson(r.lessonId).sec.reference ? "letters" : "home");
    if (more) document.getElementById("review-more").onclick = () => startRound("mixed", true);
    if (write.length) document.getElementById("write-them").onclick = () => startRun({ mode: "practice", round: "write", queue: write });
    const pm = document.getElementById("practise-missed");
    if (pm) pm.onclick = () => startRun({ mode: "practice", queue: buildPractice(missed) });
  }

  // The next unfinished level of a skill; a finished skill gets a plain practice quiz.
  function playSkill(x) {
    const np = nodeProgress(x.les);
    if (np.next) startLevel(x, np.next); else startRun({ mode: "lesson", lessonId: x.les.id, queue: buildLesson(x.sec, x.les, { repeat: true }) });
  }
  function startLevel(x, key) {
    const keys = levelsFor(x.les), np = nodeProgress(x.les);
    if (np.next && keys.indexOf(key) > keys.indexOf(np.next)) key = np.next; // levels open in order: never skip an unfinished one
    startRun({ mode: "lesson", lessonId: x.les.id, level: key, levelIdx: keys.indexOf(key), levelTotal: keys.length, queue: buildLevel(x.sec, x.les, key) });
  }

  /* ───────────── path nodes (WP D/H/I): skill, dialogue, practice, unit review ─────────────
     Unit rhythm: skills in order; a Dialogue after the 2nd skill (when DIALOGUES has one for the unit); a Practice after every
     2 skills (and after a lone skill); Unit Review last. Practice, Dialogue and Review are OPTIONAL: they never gate the next skill.
     Progress: skills keep S.completed + S.levels; the others live in S.nodes[id] = { n, best, date, passed? }. */
  const DLG = () => (window.DIALOGUES && typeof window.DIALOGUES === "object") ? window.DIALOGUES : {};
  const dialoguesFor = (unitId) => (Array.isArray(DLG()[unitId]) ? DLG()[unitId] : []).filter((d) => d && d.id && Array.isArray(d.lines) && d.lines.length);
  const guideFor = (unitId) => (window.GUIDES && typeof window.GUIDES === "object" && window.GUIDES[unitId]) || null;
  const secVar = (sec) => `--section: var(--section-${sec.id === "intro" ? "introductions" : sec.id}, ${esc(sec.color || "#157a43")})`;
  function unitNodes(sec) {
    const L = sec.lessons, dl = dialoguesFor(sec.id), nodes = [];
    let pr = 0;
    L.forEach((les, li) => {
      nodes.push({ kind: "skill", id: les.id, les, li, sec });
      dl.forEach((d, k) => { if (li === Math.min(1 + 2 * k, L.length - 1)) nodes.push({ kind: "dialogue", id: d.id, d, after: les, sec }); });
      if (li % 2 === 1 || (L.length === 1)) nodes.push({ kind: "practice", id: "pr:" + sec.id + ":" + (++pr), upto: li + 1, after: les, sec });
    });
    nodes.push({ kind: "review", id: "ur:" + sec.id, sec });
    return nodes;
  }
  function nodeState(n) {
    const rec = S.nodes[n.id];
    if (n.kind === "skill") {
      const prev = n.sec.lessons[n.li - 1];
      return { done: !!S.completed[n.id], locked: !lessonUnlocked(n.sec, n.li), why: prev ? `Finish “${prev.title}” first to unlock this lesson.` : "" };
    }
    if (n.kind === "review") {
      const open = n.sec.lessons.every((l) => S.completed[l.id]);
      return { done: !!(rec && rec.passed), locked: !open, why: "Complete every lesson in this unit to unlock the review." };
    }
    return { done: !!rec, locked: !S.completed[n.after.id], why: `Finish “${n.after.title}” to unlock this ${n.kind === "dialogue" ? "story" : "practice"}.` };
  }

  // Practice / Unit review queues: only words already learned, weakest and most-missed first.
  const wOf = (it) => { const w = S.words[it._key], carry = ((S.levels[it._ctx.les.id] || {}).carry) || []; let x = w ? 6 - w.s : 4; if (w && w.due && w.due <= today()) x += 2; if (carry.includes(it._key)) x += 4; return Math.max(1, x); };
  function wsample(items, n) {
    const out = []; let pool = items.slice();
    while (out.length < n && items.length) {
      if (!pool.length) pool = items.slice();
      const ws = pool.map(wOf); let t = Math.random() * ws.reduce((a, b) => a + b, 0), k = 0;
      while (k < pool.length - 1 && (t -= ws[k]) > 0) k++;
      out.push(pool.splice(k, 1)[0]);
    }
    return out;
  }
  const typeFits = (t, it) => it._ctx.les.lessonMode === "read" ? t === "mc-ig2en" : t === "listen-tap" ? okListenTap(it) : t === "listen-mc" ? okListenMc(it) : t === "listen-type" ? okListenType(it) : t === "listen-gap" ? okListenGap(it) : t === "bank-en" ? okBankEn(it) : t.startsWith("mc") ? true : !!typeOpts(it)[t];
  function nodeQueue(sec, kind, lessons) {
    const pool = lessons.filter((l) => l.type !== "letters").flatMap((l) => learnedOf(l));
    if (!pool.length) return [];
    const review = kind === "review", used = new Map(), q = [];
    const mkx = (type, it, extra) => Object.assign(mk(type, it, sec, it._ctx.les), extra || {});
    const pickType = (it, hardLean) => {
      const s = (S.words[it._key] || {}).s || 0;
      const prefs = hardLean ? ["type", "bank", "listen-tap", "listen-type", "listen-gap", "fill-blank", "bank-en", "mc-en2ig"]
        : s <= 2 ? ["mc-ig2en", "mc-en2ig", "listen-gap", "fill-blank", "bank", "listen-mc", "bank-en"] : ["bank", "fill-blank", "listen-gap", "listen-mc", "type", "listen-tap", "listen-type", "mc-en2ig", "bank-en"];
      const u = used.get(it) || new Set(), c = prefs.filter((t) => typeFits(t, it)), fresh = c.filter((t) => !u.has(t));
      const t = fresh.length ? pick(fresh.slice(0, 3), 1)[0] : (c[0] || "mc-ig2en");
      u.add(t); used.set(it, u); return t;
    };
    if (!review) { const m = matchSet(pool.filter((it) => answered(it._key) && !isTricky(it)), 4); if (m.length >= 3) q.push({ type: "match", items: m, lesson: m[0]._ctx.les }); }
    const n = review ? 15 : 11, chosen = wsample(pool, n);
    chosen.forEach((it, k) => { const hard = review && k >= n - 4; q.push(mkx(pickType(it, review), it, hard ? { hard: true } : null)); });
    return helpTricky(showFirst(smooth(q)));
  }
  function startNode(n) {
    if (n.kind === "dialogue") return startDialogue(n);
    const lessons = n.kind === "practice" ? n.sec.lessons.slice(0, n.upto) : n.sec.lessons;
    startRun({ mode: "node", node: { kind: n.kind, id: n.id, unitId: n.sec.id }, pip: (n.kind === "review" ? "Unit review" : "Practice") + " · " + n.sec.title, queue: nodeQueue(n.sec, n.kind, lessons) });
  }

  /* ── Dialogue node (WP I): lines appear one by one, questions are interleaved, no penalty ── */
  let igByText = null;
  function itemForIg(ig, unitId) {
    if (!igByText) { igByText = new Map(); ALL_ITEMS().filter((it) => it._ctx.les.type !== "letters").forEach((it) => { const k = shown(it.ig); if (!igByText.has(k)) igByText.set(k, []); igByText.get(k).push(it); }); }
    const list = igByText.get(shown(ig)) || [];
    return list.find((it) => it._ctx.sec.id === unitId && hasAudio(it)) || list.find((it) => it._ctx.sec.id === unitId) || list.find(hasAudio) || list[0] || null;
  }
  // Two True/false questions from the dialogue's own lines: one true ("<speaker> says <English>"), one with the other speaker named. Needs two speakers and a line that has an item.
  function dlgTf(d, lines) {
    const who = [...new Set(lines.map((l) => l.who))], role = (w) => (d.roles && d.roles[w]) || w;
    if (who.length < 2) return [];
    const cand = shuffle(lines.map((l, a) => ({ l, a })).filter(({ l, a }) => a > 0 && l.item && l.en && !lines.some((o) => o.who !== l.who && shown(o.ig) === shown(l.ig))));
    return cand.slice(0, 2).map(({ l, a }, k) => {
      const ok = k === 0, w = ok ? l.who : who.find((x) => x !== l.who);
      return { q: { type: "tf", prompt: `True or false: ${role(w)} says “${l.en}”`, answer: ok ? "True" : "False", options: ["True", "False"] }, a, item: l.item };
    });
  }
  /* "Play a part": you are one of the speakers and pick your own lines from an English cue. */
  // Lines that do the same job in a talk, so one is never offered as wrong for another.
  const SAME_JOB = [/^(hello|hi|welcome|good (morning|afternoon|evening|day))\b/, /^(goodbye|bye|see you|good night)\b/, /^(yes|ok|okay|fine|it is (fine|good|okay|true)|i agree|no problem)\b/];
  const enClauses = memo((en) => enParts(en.replace(/['’]m\b/g, " am").replace(/\b(it|that|what)['’]s\b/gi, "$1 is").replace(/\blet['’]s\b/gi, "let us").replace(/[,.!?]+/g, " ; ")));
  function partClash(a, b) {
    const x = enClauses(a.en), y = enClauses(b.en);
    return plain(a.ig) === plain(b.ig) || enOverlap(a, b) || x.some((c) => y.includes(c)) || SAME_JOB.some((re) => x.some((c) => re.test(c)) && y.some((c) => re.test(c)));
  }
  // The question for line i: its own text and two other lines of this story that clearly do not fit.
  function partQ(lines, i) {
    const l = lines[i], right = [l, l.item, ...(l.item.alt || []).map((ig) => ({ ig, en: l.en }))], wrong = [];
    shuffle(lines).forEach((c) => { if (wrong.length < 2 && !right.some((x) => partClash(x, c)) && !wrong.some((w) => plain(w.ig) === plain(c.ig))) wrong.push(c); });
    return { type: "next-line", prompt: "Say: " + l.en, answer: l.ig, options: shuffle([l, ...wrong]).map((o) => o.ig) };
  }
  function partQueue(d, lines, me, opts) {
    const base = { d, opts, lines, me };
    return lines.flatMap((l, i) => {
      if (l.who === me) opts.seen.add(i); // "Listen first" never hides a line you just picked
      const line = Object.assign({ type: "dlg-line", idx: i, item: l.item, noCount: true }, base);
      // A line with no matching word item cannot be graded, so it is only shown.
      return l.who === me && l.item ? [Object.assign({ type: "dlg-part", idx: i, item: l.item, q: partQ(lines, i) }, base), line] : [line];
    }).concat(Object.assign({ type: "dlg-end", noCount: true }, base, { opts: null })); // no opts: nothing stays hidden at the end
  }
  // Who you can be: only in a finished story with two speakers or more.
  function partRoles(d, lines) {
    const who = [...new Set(lines.map((l) => l.who))];
    return S.nodes[d.id] && who.length > 1 ? who.filter((w) => lines.some((l) => l.who === w && l.item)) : [];
  }
  // The questions a story asks: the run and its preview sheet count the same list.
  function dlgQuestions(d, lines, unitId) {
    return (d.questions || []).map((q) => {
      const m = /"([^"]+)"/.exec(q.prompt || ""); let a = m ? lines.findIndex((l) => shown(l.ig) === shown(m[1])) : -1; if (a < 0) a = lines.length - 1;
      const item = q.type === "next-line" ? (itemForIg(q.answer, unitId) || lines[a].item) : lines[a].item;
      return { q, a, item };
    }).filter((x) => x.item && x.q.options && x.q.options.includes(x.q.answer)).concat(dlgTf(d, lines));
  }
  function startDialogue(n) {
    const d = n.d, unitId = n.sec.id, lines = d.lines.map((l) => Object.assign({}, l, { item: itemForIg(l.ig, unitId) }));
    const qs = dlgQuestions(d, lines, unitId);
    // "Listen first": offered when most lines have audio; opts is shared by every step of this story.
    const opts = { listen: false, seen: new Set(), can: lines.filter((l) => l.item && audioFor(l.item)).length >= 0.6 * lines.length };
    const queue = [{ type: "dlg-title", d, opts, lines, noCount: true }];
    lines.forEach((l, i) => { queue.push({ type: "dlg-line", d, opts, lines, idx: i, item: l.item, noCount: true }); qs.forEach((x) => { if (x.a === i) queue.push({ type: "dlg-q", d, opts, lines, upto: i, q: x.q, item: x.item }); }); });
    startRun({ mode: "dialogue", node: { kind: "dialogue", id: d.id, unitId }, pip: "Story · " + d.title, queue });
  }
  function dlgTranscript(ex, upto, reveal) {
    const d = ex.d, from = reveal ? 0 : Math.max(0, upto - 2);
    return `<div class="mi-dlg" role="list">${ex.lines.slice(from, upto + 1).map((l, k) => {
      const now = reveal && from + k === upto, role = ((d.roles && d.roles[l.who]) || l.who) + (ex.me === l.who ? " (you)" : ""), a = l.item && audioFor(l.item) ? speakerBtn(l.item, false) : "";
      const hide = reveal && ex.opts && ex.opts.listen && a && !ex.opts.seen.has(from + k); // listen first: text stays hidden until tapped
      const inner = `<span class="mi-dlg-who text-caption">${esc(role)}</span><span class="mi-ig text-option"${hide ? " hidden" : ""}>${tapHtml({ ig: l.ig })}${l.item && l.item.unsure ? " " + flagHtml(false) : ""}</span><span class="mi-dlg-en text-caption" hidden>${esc(l.en)}</span>${reveal ? `<button type="button" class="mi-dlg-more text-caption" data-i="${from + k}" aria-expanded="false">${hide ? "Listen, then tap to read" : "Show English"}</button>` : ""}`;
      return `<div class="mi-dlg-row mi-dlg-row--${l.who === "B" ? "b" : "a"}${now ? " is-now" : ""}" role="listitem"><div class="mi-dlg-bub">${inner}</div>${a}</div>`;
    }).join("")}</div>`;
  }
  function bindDlgReveal(ex) {
    app.querySelectorAll(".mi-dlg-bub").forEach((bub) => bub.onclick = (e) => { // a tap anywhere in the bubble, except on a word or its meaning
      if (e.target.closest(".mi-tap, #meaning")) return;
      const b = bub.querySelector(".mi-dlg-more"), ig = bub.querySelector(".mi-ig"), en = bub.querySelector(".mi-dlg-en");
      if (ig.hidden) { ig.hidden = false; ex.opts.seen.add(+b.dataset.i); b.textContent = "Show English"; return; }
      en.hidden = !en.hidden; b.setAttribute("aria-expanded", String(!en.hidden)); b.textContent = en.hidden ? "Show English" : "Hide English";
    });
  }
  const dnextBtn = (label) => `<button class="mi-btn mi-btn--block text-button" id="dnext">${label}</button>`;
  function bindDnext() { const b = document.getElementById("dnext"); b.onclick = () => { R.i++; renderStep(); }; b.focus(); }
  EXT["dlg-title"] = {
    render(ex) {
      const d = ex.d, roles = d.roles ? Object.keys(d.roles).map((k) => `<li><b>${esc(k)}</b> ${esc(d.roles[k])}</li>`).join("") : "";
      return { body: `<div class="mi-card mi-intro"><span class="mi-badge mi-badge--new text-label">Story</span><h1 class="text-title mi-mt-2">${esc(d.title)}</h1>
        ${d.setting ? `<p class="text-gloss mi-muted">${esc(d.setting)}</p>` : ""}${roles ? `<ul class="mi-dlg-roles text-caption">${roles}</ul>` : ""}
        <p class="text-caption mi-muted mi-mt-3">Tap a line to see the English, or an underlined word for its meaning. No lives are lost in a story.</p>
        ${ex.opts && ex.opts.can ? `<label class="mi-toggle text-body mi-mt-3">Listen first (text hidden until you tap)<input type="checkbox" role="switch" id="dlg-listen" ${ex.opts.listen ? "checked" : ""}></label>` : ""}
        ${d.flag ? `<div class="mi-inset text-gloss mi-dlg-flag" role="note">${flagHtml(false)} Some lines are still being checked with a native speaker.</div>` : ""}</div>${partMarkup(ex)}`, foot: dnextBtn(partRoles(d, ex.lines).length ? "Read the story" : "Start") };
    },
    bind(ex) {
      bindDnext(); const t = document.getElementById("dlg-listen"); if (t) t.onchange = () => { ex.opts.listen = t.checked; };
      app.querySelectorAll("[data-part]").forEach((b) => b.onclick = () => {
        ex.opts.harder = document.getElementById("dlg-harder").checked;
        R.queue = [ex, ...partQueue(ex.d, ex.lines, b.dataset.part, ex.opts)]; R.i++; renderStep();
      });
    }
  };
  function partMarkup(ex) {
    const roles = partRoles(ex.d, ex.lines);
    return roles.length ? `<div class="mi-card mi-mt-3"><h2 class="text-heading">Play a part</h2><p class="text-gloss mi-muted">Choose who to be, then say your lines in Igbo.</p>
      <div class="mi-btnrow mi-mt-3">${roles.map((w) => `<button type="button" class="mi-btn mi-btn--secondary text-button" data-part="${esc(w)}">Be ${esc((ex.d.roles && ex.d.roles[w]) || w)}</button>`).join("")}</div>
      <label class="mi-toggle text-body mi-mt-3">Harder (choices hidden until you tap)<input type="checkbox" role="switch" id="dlg-harder"></label></div>` : "";
  }
  EXT["dlg-part"] = {
    render(ex, c) {
      R.state.correct = R.state.solution = ex.q.answer;
      const before = ex.idx ? dlgTranscript(ex, ex.idx - 1, false) : "";
      return { body: `${before}${c.head("Your turn")}<div class="mi-prompt-word"><span class="text-heading">${esc(ex.q.prompt)}</span>${ex.item.unsure ? flagHtml(true) : ""}</div>${ex.opts.harder ? `<p class="text-gloss mi-muted mi-center">Try to say it first.</p><button type="button" class="mi-btn mi-btn--secondary mi-btn--block text-button mi-mt-3" id="part-show">Show the choices</button>` : mcMarkup(ex.q.options, true)}`, foot: checkBtn(c.btn) };
    },
    bind(ex) {
      const show = document.getElementById("part-show");
      if (show) show.onclick = () => { show.outerHTML = mcMarkup(ex.q.options, true); bindMc(); app.querySelector(".mi-choice").focus(); };
      else bindMc();
    }
  };
  EXT["dlg-end"] = {
    render(ex, c) { return { body: `${c.head("The whole conversation")}${dlgTranscript(ex, ex.lines.length, true)}`, foot: dnextBtn("Finish") }; },
    bind(ex) { bindDlgReveal(ex); app.querySelectorAll(".mi-dlg-more").forEach((b) => b.click()); bindDnext(); }
  };
  const canSay = () => S.speakOn && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  EXT["dlg-line"] = {
    render(ex) { return { body: `${dlgTranscript(ex, ex.idx, true)}<p class="text-caption mi-muted mi-center mi-mt-3">Line ${ex.idx + 1} of ${ex.lines.length}</p>${ex.me === ex.lines[ex.idx].who && canSay() ? `<div id="say-area"><button type="button" class="mi-btn mi-btn--secondary mi-btn--block text-button mi-mt-3" id="say-line">${ICON.mic}Say it</button></div>` : ""}`, foot: dnextBtn("Continue") }; },
    bind(ex) {
      bindDnext(); bindDlgReveal(ex);
      const say = document.getElementById("say-line");
      if (say) say.onclick = () => {
        document.getElementById("say-area").innerHTML = `<div class="mi-speak-area"><button type="button" class="mi-mic" id="mic" aria-label="Record">${ICON.mic}</button><p class="text-caption mi-muted" id="mic-status" role="status">Tap the mic, say your line, tap again to stop. This is not scored.</p></div><div class="mi-speak-result" id="speak-result"></div>`;
        bindSpeak({ item: ex.item || ex.lines[ex.idx] }, null, true); document.getElementById("mic").focus();
      };
      const a = ex.item && audioFor(ex.item), btn = app.querySelector(".mi-dlg-row.is-now [data-audio]");
      if (a && S.autoAudio) setTimeout(() => { if (R && R.queue[R.i] === ex) playClip(a.file, btn, true); }, durBase());
    }
  };
  EXT["dlg-q"] = {
    render(ex, c) {
      const q = ex.q; R.state.correct = q.answer; R.state.solution = q.answer;
      return { body: `${dlgTranscript(ex, ex.upto, false)}${c.head(esc(q.prompt))}${mcMarkup(q.options, q.type === "next-line")}`, foot: checkBtn(c.btn) };
    },
    bind() { bindMc(); }
  };

  /* ───────────── bottom sheet for a path node (like Duolingo's node popover) ───────────── */
  let sheetEl = null, sheetTrigger = null;
  function closeSheet(noFocus) {
    if (!sheetEl) return;
    if (!noFocus && sheetTrigger && history.state?.sheet) return backTo();
    sheetEl.remove(); sheetEl = null;
    const t = sheetTrigger; sheetTrigger = null;
    if (!noFocus && t && document.contains(t)) t.focus();
  }
  // In-page yes/no (no window.confirm). Reuses the sheet slot, so Escape, Tab trapping and focus return already work.
  function confirmBox(title, text, okLabel, onOk) {
    closeSheet(true);
    const trigger = document.activeElement;
    const el = document.createElement("div");
    el.className = "mi-pop";
    el.innerHTML = `<div class="mi-pop-scrim" data-close></div><div class="mi-pop-card" role="alertdialog" aria-modal="true" aria-labelledby="cf-t">
      <h2 class="text-title" id="cf-t">${esc(title)}</h2><p class="text-gloss">${esc(text)}</p>
      <button class="mi-btn mi-btn--block text-button" id="cf-ok">${esc(okLabel)}</button>
      <button class="mi-btn mi-btn--secondary mi-btn--block text-button" data-close>Cancel</button></div>`;
    document.body.appendChild(el);
    sheetEl = el; sheetTrigger = trigger;
    el.querySelectorAll("[data-close]").forEach((b) => b.onclick = () => closeSheet());
    document.getElementById("cf-ok").onclick = () => { closeSheet(true); onOk(); };
    document.getElementById("cf-ok").focus();
  }
  function openSheet(n, trigger) {
    closeSheet(true);
    const st = nodeState(n), sec = n.sec, rec = S.nodes[n.id], guide = `<button class="mi-btn mi-btn--secondary mi-btn--block text-button mi-mt-2" id="pop-guide">${ICON.book}Guidebook</button>`;
    let kind = "", title = "", meta = "", btns = "";
    const best = rec ? `<p class="text-caption mi-muted">Best: ${esc(rec.best)}% · done ${esc(rec.n)}×</p>` : "";
    if (n.kind === "skill") {
      const np = nodeProgress(n.les);
      kind = "Lesson · " + sec.title; title = n.les.title;
      if (st.locked) {
        meta = `<p class="text-gloss">${esc(st.why)} If you know this unit already, take a test to skip its lessons.</p>`;
        btns = '<button class="mi-btn mi-btn--block text-button" id="pop-test">I know this: test me</button>';
      } else {
        meta = `<p class="text-gloss"><b>${np.complete ? "All " + np.total + " levels complete" : "Level " + Math.min(np.done + 1, np.total) + " of " + np.total + (np.next ? " · " + esc(levelName(np.next)) : "")}</b></p>
          <div class="mi-level-prog">${levelMarks(n.les)}<span class="text-caption mi-muted">${n.les.items.length} ${n.les.type === "letters" ? "letters" : "words & phrases"}</span></div>`;
        btns = `<button class="mi-btn mi-btn--block text-button" id="pop-go">${np.next ? (np.done ? "Continue" : "Start") : "Practise"}${icon("go")}</button>`;
        if (np.keys.length > 1 && np.done) btns += `<div class="mi-btnrow mi-mt-2">${np.keys.map((k, i) => (S.levels[n.les.id] && S.levels[n.les.id].r[k]) ? `<button class="mi-btn mi-btn--secondary mi-btn--small text-button" data-lv="${k}" aria-label="Replay level ${i + 1}, ${esc(levelName(k))}">Level ${i + 1}</button>` : "").join("")}</div>`;
        btns += `<button class="mi-link text-button" id="pop-words">See the words</button>`;
      }
    } else if (n.kind === "practice") {
      kind = "Practice · optional"; title = "Practice: " + sec.title;
      meta = st.locked ? `<p class="text-gloss">${esc(st.why)}</p>` : `<p class="text-gloss">About 12 questions mixing what you have learned so far in this unit, weakest words first. You can skip it any time.</p>${best}`;
      if (!st.locked) btns = `<button class="mi-btn mi-btn--block text-button" id="pop-go">${rec ? "Practise again" : "Start"}</button>`;
    } else if (n.kind === "review") {
      kind = "Unit review · optional"; title = "Unit review: " + sec.title;
      meta = st.locked ? `<p class="text-gloss">${esc(st.why)}</p>` : `<p class="text-gloss">15 harder questions across the whole unit. Pass mark 70%. It never blocks the next unit.</p>${best}`;
      if (!st.locked) btns = `<button class="mi-btn mi-btn--block text-button" id="pop-go">${rec ? "Try again" : "Start"}</button>`;
    } else {
      kind = "Story"; title = n.d.title;
      meta = st.locked ? `<p class="text-gloss">${esc(st.why)}</p>` : `<p class="text-gloss">${esc(n.d.setting || "A short conversation.")}</p><p class="text-caption mi-muted">${n.d.lines.length} lines · ${dlgQuestions(n.d, n.d.lines.map((l) => ({ ...l, item: itemForIg(l.ig, sec.id) })), sec.id).length} questions</p>${n.d.flag ? `<p class="text-caption">${flagHtml(false)} Some lines are still being checked.</p>` : ""}${best}`;
      if (!st.locked) btns = `<button class="mi-btn mi-btn--block text-button" id="pop-go">${rec ? "Read again" : "Start"}</button>`;
    }
    const el = document.createElement("div");
    el.className = "mi-pop";
    el.innerHTML = `<div class="mi-pop-scrim" data-close></div><div class="mi-pop-card" role="dialog" aria-modal="true" aria-labelledby="pop-t">
      <div class="grip"></div>
      <button class="mi-close mi-pop-x" data-close aria-label="Close">${ICON.close}</button>
      <p class="mi-pop-kind">${esc(kind)}</p><h2 class="text-title" id="pop-t">${esc(title)}</h2>${meta}${btns}${guide}</div>`;
    document.body.appendChild(el);
    sheetEl = el; sheetTrigger = trigger || null;
    el.querySelectorAll("[data-close]").forEach((b) => b.onclick = () => closeSheet());
    const q = (id) => document.getElementById(id);
    if (q("pop-guide")) q("pop-guide").onclick = () => { closeSheet(true); openGuide(sec.id); };
    if (q("pop-go")) q("pop-go").onclick = () => {
      closeSheet(true);
      if (n.kind === "skill") playSkill(findLesson(n.id)); else startNode(n);
    };
    if (q("pop-test")) q("pop-test").onclick = () => { closeSheet(true); startTest(sec); };
    if (q("pop-words")) q("pop-words").onclick = () => { closeSheet(true); go("lesson-" + n.id); };
    el.querySelectorAll("[data-lv]").forEach((b) => b.onclick = () => { closeSheet(true); startLevel(findLesson(n.id), b.dataset.lv); });
    (q("pop-go") || q("pop-test") || q("pop-guide")).focus();
  }
  document.addEventListener("keydown", (e) => {
    if (!sheetEl) return;
    if (e.key === "Escape") { e.preventDefault(); closeSheet(); return; }
    if (e.key === "Tab") { // keep focus inside the open sheet
      const f = [...sheetEl.querySelectorAll("button, a[href]")].filter((b) => !b.disabled && b.offsetParent !== null);
      if (!f.length) return;
      const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } else if (!sheetEl.contains(document.activeElement)) { e.preventDefault(); a.focus(); }
    }
  });

  /* ───────────── Guidebook (WP E): goal, 5 key phrases, tips; falls back to the unit's own tips and items ───────────── */
  function openGuide(unitId) { go("guide-" + unitId); }
  function guideData(sec) {
    const G = guideFor(sec.id);
    if (G && Array.isArray(G.keyPhrases) && G.keyPhrases.length) return { goal: G.goal || sec.description, phrases: G.keyPhrases.slice(0, 5), tips: Array.isArray(G.tips) ? G.tips : [], built: false };
    // fallback: one phrase per lesson (spread), then fill from the first lesson; tips from the lessons' own tips
    const ls = sec.lessons.filter((l) => l.type !== "letters"), picked = [];
    ls.forEach((l) => { const it = l.items.find((x) => wordCount(x.ig) >= 2 && !x.unsure) || l.items.find((x) => !x.unsure) || l.items[0]; if (it && !picked.includes(it)) picked.push(it); });
    ls.forEach((l) => l.items.forEach((it) => { if (picked.length < 5 && !picked.includes(it)) picked.push(it); }));
    return {
      goal: sec.description, built: true,
      phrases: picked.slice(0, 5).map((it) => ({ ig: it.ig, en: it.en, note: it.note, flag: !!it.unsure })),
      tips: ls.filter((l) => l.tip).slice(0, 3).map((l) => ({ title: l.title, body: l.tip, ex: l.items.slice(0, 2).map((it) => ({ ig: it.ig, en: it.en })) }))
    };
  }
  function viewGuide(unitId) {
    const sec = C.sections.find((s) => s.id === unitId && !s.reference);
    if (!sec) { go("home"); return; }
    const g = guideData(sec), exRow = (e) => `<div class="mi-word-row"><div class="mi-word-row-main"><p class="mi-word-row-ig mi-ig text-option">${esc(e.ig)}</p><p class="mi-word-row-en text-caption">${esc(e.en)}</p></div><div class="mi-word-row-side">${voiceBtn({ ig: e.ig }, false)}</div></div>`;
    app.innerHTML = `<button class="mi-link text-button" id="back">${ICON.back}Back</button>
      <section style="${secVar(sec)}"><div class="mi-unit-banner mi-unit-banner--guide"><div class="mi-unit-banner-main">
        <p class="text-label mi-unit-kicker">Guidebook · ${esc(sec.title)}</p><h1 class="text-title">${esc(g.goal)}</h1>${sec.igTitle ? `<p class="mi-ig text-gloss">${esc(sec.igTitle)}</p>` : ""}</div></div></section>
      <div class="mi-card mi-card--rows"><h2 class="text-heading">${ICON.star}Key phrases</h2>
        ${g.phrases.map((p) => `<div class="mi-word-row mi-kp"><div class="mi-word-row-main"><p class="mi-word-row-ig mi-ig text-word">${esc(p.ig)}${p.flag ? " " + flagHtml(false) : ""}</p><p class="mi-word-row-en text-gloss">${esc(p.en)}</p>${p.note ? `<p class="text-caption mi-muted">${esc(p.note)}</p>` : ""}</div><div class="mi-word-row-side">${voiceBtn({ ig: p.ig }, false)}</div></div>`).join("")}
        ${g.phrases.some((p) => p.flag) ? `<p class="text-caption mi-muted mi-mt-3">${flagHtml(false)} marks phrases still being checked with a native speaker.</p>` : ""}</div>
      ${g.tips.map((t) => `<div class="mi-card"><h2 class="text-heading">${ICON.book}${esc(t.title)}</h2><p class="text-body">${esc(t.body)}</p>${(t.ex || []).length ? `<div class="mi-card--rows">${t.ex.map(exRow).join("")}</div>` : ""}</div>`).join("")}
      <div class="mi-card mi-card--rows"><details><summary>Words in this unit</summary>${sec.lessons.filter((l) => l.type !== "letters").map((l) => `<h3 class="text-label mi-muted">${esc(l.title)}</h3>${l.items.map((it) => wordRow(it, it.en)).join("")}`).join("")}</details></div>
      <button class="mi-btn mi-btn--block text-button mi-mt-3" id="back2">Back</button>`;
    const back = () => backTo("unit-" + unitId);
    document.getElementById("back").onclick = back; document.getElementById("back2").onclick = back;
  }

  /* ───────────── screens ───────────── */
  // Places group units for browsing only. Continue always follows the curriculum.
  const units = new Map(C.sections.filter((s) => !s.reference).map((s) => [s.id, s]));
  const stages = (C.stages || []).map((s) => ({ ...s, units: s.units.filter((id) => units.has(id)) }));
  const ordered = stages.flatMap((s) => s.units);
  const rest = [...units.keys()].filter((id) => !ordered.includes(id));
  if (rest.length) stages.push({ title: "More topics", units: rest });
  const path = ordered.concat(rest).map((id) => units.get(id));
  const places = window.PLACES || [];
  const placeFor = (id) => places.find((p) => p.units.includes(id));
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const complete = (s) => s.lessons.every((l) => S.completed[l.id]);
  const doneCount = (lessons) => lessons.filter((l) => S.completed[l.id]).length;
  const icon = (id) => `<svg aria-hidden="true" class="icon"><use href="#town-${id}"/></svg>`;
  const unitLabel = (id) => {
    const s = stages.find((s) => s.units.includes(id));
    return `${s.number ? `Section ${s.number} <em>/</em> ` : ""}Unit ${s.units.indexOf(id) + 1}`;
  };
  function nextSkill() {
    for (const sec of path) {
      const next = unitNodes(sec).find((n) => n.kind === "skill" && !nodeState(n).locked && nodeProgress(n.les).next);
      if (next) return findLesson(next.id);
    }
  }
  function levelMarks(les) {
    const np = nodeProgress(les);
    return `<span class="pips" aria-hidden="true">${np.keys.map((k) => `<i class="${S.levels[les.id]?.r[k] ? "done" : k === np.next ? "current" : ""}"></i>`).join("")}</span>`;
  }
  const listenBtn = (sec, cls) => `<button class="${cls}" data-listen="${sec.id}">${icon("phones")}<span>Listen and speak<small>5 min</small></span>${icon("right")}</button>`;
  const heading = (name, action, label, symbol) => `<header class="heading">
    <button id="back" class="square" aria-label="Back">${icon("back")}</button>
    <h1>${esc(name)}</h1><button class="minor" data-route="${action}">${icon(symbol)}${label}</button></header>`;

  function viewHome(choose = false) {
    const next = nextSkill(), current = next && placeFor(next.sec.id);
    const selected = choose ? places.find((p) => p.id === history.state?.place) || current || places[0] : current;
    const number = (n) => String(n).padStart(2, "0");
    const titleTag = choose ? "h2" : "h1";
    const name = `<div class="place-title${selected?.name.length > 9 ? " long" : ""}"><small>${choose ? `Place ${number(places.indexOf(selected) + 1)} / ${number(places.length)}` : next ? "Up next" : "Course complete"}</small>
      <${titleTag}>${esc(selected?.name || (next ? "All units" : "The town"))}</${titleTag}></div>`;
    // Tab across each row of landmarks from left to right.
    const pins = [...places].sort((a, b) => a.y - b.y || a.x - b.x).map((p) => {
      const active = p === selected;
      const awake = p.units.some((id) => units.get(id)?.lessons.some((l) => S.completed[l.id] || nodeProgress(l).done));
      return `<button class="pin${active ? " active" : ""}${awake ? " awake" : ""}" style="--x:${p.x}%;--y:${p.y}%"
        data-pin="${p.id}" aria-pressed="${active}" aria-label="${esc(p.name)}, ${p.units.length} units${awake ? ", started" : ""}">
        <span class="gem">${icon(p.id)}</span><span class="tag">${p.id === "home" ? "Compound" : esc(p.name)}</span></button>`;
    }).join("");
    const xp = S.xpByDay[today()] || 0, due = choose ? 0 : dueWords().length;
    let panel;
    if (choose) {
      const secs = selected.units.map((id) => units.get(id)).filter(Boolean);
      panel = `<div class="chooser"><button class="square" data-turn="-1" aria-label="Previous place">${icon("back")}</button>${name}
        <button class="square" data-turn="1" aria-label="Next place">${icon("right")}</button></div>
        <div class="preview" aria-live="polite"><span class="sr-only">${esc(selected.name)}</span>
        <div class="preview-meta">${secs.length} units <span>·</span> ${secs.filter(complete).length} complete</div>
        <p>${secs.slice(0, 2).map((s) => esc(s.title)).join(" &nbsp;•&nbsp; ")} ${secs.length > 2 ? `<span class="morecount">+ ${secs.length - 2} more</span>` : ""}</p></div>
        <button class="gold" data-route="place-${selected.id}">Enter place${icon("go")}</button>`;
    } else {
      const np = next && nodeProgress(next.les);
      panel = `<div class="mission">${next ? `<div class="missionline"><small>${unitLabel(next.sec.id)}</small>
        <button class="unitlink" data-route="unit-${next.sec.id}">${esc(next.sec.title)}${icon("right")}</button></div>
        <h2>${esc(next.les.title)}</h2><div class="level">${levelMarks(next.les)} Level ${np.keys.indexOf(np.next) + 1} of ${np.total} <span>·</span> ${esc(levelName(np.next))}</div>
        <button class="gold" id="continue">Continue${icon("go")}</button>` :
        `<h2>All lessons complete</h2><button class="gold" data-route="units">Practise a lesson${icon("go")}</button>`}</div>
        ${due ? `<button class="listen-row review-row" id="review">${icon("replay")}<span>Review ${due} word${due > 1 ? "s" : ""}${due > DAILY_LEN ? ` <small>${DAILY_LEN} at a time</small>` : ""}</span>${icon("right")}</button>` : ""}
        <div class="shortcuts">
          ${listenBtn(next?.sec || path[path.length - 1], "shortcut")}
          <button class="shortcut" data-route="units">${icon("list")}<span>All units<small>${plural(doneCount(path.flatMap((s) => s.lessons)), "lesson")} done</small></span>${icon("right")}</button>
        </div>
        <div class="goal-line">Daily goal <progress aria-label="Daily XP goal" max="${S.goal}" value="${xp}"></progress>${xp}/${S.goal} XP</div>`;
    }
    app.innerHTML = `${choose ? "" : '<button class="skip" data-route="units">Skip to all units</button>'}
      <div class="world${choose ? " choosing" : ""}">
        ${choose ? heading("Choose a place", "units", "List", "list") : ""}
        <div class="land"><div class="mapbox${choose ? " picking" : ""}">
          <div class="mapart" style="--origin:${selected?.x || 50}% ${selected?.y || 50}%">
          <img src="img/town.webp" alt="Town at dusk. A masquerade performs beside the town hall with two drummers." draggable="false">${pins}</div></div>
          ${choose ? "" : `<div class="overlay">${name}<button class="minor glass" data-route="choose">${icon("compass")}Choose place</button></div>`}</div>
        <section class="console">${panel}</section>
      </div>`;
    if (!choose) {
      if (next) document.getElementById("continue").onclick = () => playSkill(next);
      if (due) document.getElementById("review").onclick = () => startRound("mixed", true);
      if (S.seenVersion !== C.version) {
        app.insertAdjacentHTML("beforeend", `<details class="mi-card update"><summary>Curriculum v${esc(C.version)} · updated ${esc(C.updated)}</summary>
          <ul class="mi-list text-gloss">${(C.changelog?.[0]?.changes || []).map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
          <button class="mi-link text-button" id="seen">Dismiss</button></details>`);
        document.getElementById("seen").onclick = () => { if (save(() => { S.seenVersion = C.version; }, { rollback: true })) app.querySelector(".update").remove(); };
      }
      showTip();
    } else document.getElementById("back").onclick = () => backTo("home");

    app.querySelectorAll("[data-pin], [data-turn]").forEach((b) => b.onclick = () => {
      const id = b.dataset.pin || places[(places.indexOf(selected) + +b.dataset.turn + places.length) % places.length].id;
      if (!choose) return go("choose", { place: id });
      if (id === selected.id) return go("place-" + id);
      history.replaceState({ ...history.state, place: id }, "");
      app.className = "";
      viewHome(true);
      app.querySelector(b.dataset.pin ? ".pin.active" : `[data-turn="${b.dataset.turn}"]`).focus({ preventScroll: true });
    });
  }

  /* ───────────── welcome: two questions, shown once to a new learner. More reopens it as #welcome ───────────── */
  let greeting = false; // the first-time welcome is on the screen
  const KNOWS = [["home", "book", "None yet", "Start with your first words"], ["start-some", "phones", "I understand some", "Skip what you know"], ["start-speak", "say", "I speak it", "Help your family learn"]];
  const MINUTES = [[5, 10], [10, 20], [15, 30]]; // minutes a day, daily XP goal: a level gives about 10 XP
  function viewWelcome() {
    const again = location.hash === "#welcome";
    greeting = !again;
    const ask = (n, title, rows, onPick) => {
      app.innerHTML = `<div class="world"><div class="land"><div class="mapbox"><div class="mapart"><img src="img/town.webp" alt="" draggable="false"></div></div>
          <div class="overlay"><div class="place-title"><small>Welcome to</small><h1 lang="ig">Mmụta Igbo</h1></div></div></div>
        <section class="console"><div class="mission"><div class="missionline"><small>Question ${n} of 2</small><button class="unitlink" id="skip">${again ? "Close" : "Skip"}</button></div>
          <h2 id="ask" tabindex="-1">${title}</h2>
          ${rows.map(([symbol, label, small], k) => `<button class="listen-row" data-pick="${k}">${icon(symbol)}<span>${label}<small>${small}</small></span>${icon("right")}</button>`).join("")}</div></section></div>`;
      document.getElementById("skip").onclick = () => again ? backTo("more") : endWelcome("home");
      app.querySelectorAll("[data-pick]").forEach((b) => b.onclick = () => onPick(+b.dataset.pick));
    };
    ask(1, "How much Igbo do you know?", KNOWS.map((k) => k.slice(1)), (k) => {
      const goals = MINUTES.map(([min, xp]) => ["time", min + " minutes", `${xp} XP a day${again && xp === S.goal ? ", your goal now" : ""}`, xp]);
      if (again && !MINUTES.some(([, xp]) => xp === S.goal)) goals.push(["check", "Keep my goal", S.goal + " XP a day", S.goal]);
      ask(2, "How long each day?", goals, (g) => {
        endWelcome(KNOWS[k][0], goals[g][3]);
        const next = !k && isNew() && nextSkill(); // someone with progress goes Home, not into a lesson
        if (next) playSkill(next);
      });
      document.getElementById("ask").focus();
    });
  }
  // Home takes the place of the welcome in the history, so Back never returns to the questions.
  function endWelcome(to, goal) {
    greeting = false;
    save(() => { if (goal) S.goal = goal; markTip("welcome"); });
    history.replaceState({ from: history.state?.from }, "", "#home");
    curView = "home";
    if (to === "home") renderRoute(); else go(to);
  }
  function viewStart(speaks) {
    const next = nextSkill(), tests = path.filter((s) => !complete(s)).slice(0, 3);
    const lesson = next ? `<button class="listen-row" id="continue">${icon("book")}<span>${esc(next.les.title)}<small>${esc(next.sec.title)}</small></span>${icon("right")}</button>` : "";
    app.innerHTML = `${heading("Where to start", "units", "All units", "list")}<div class="stack">${speaks ?
      `<h2>Family check</h2><p>Say if our words are right, and record how you say them.</p>
        <button class="gold mi-start" data-route="family">Open family check${icon("go")}</button>
        ${lesson && `<h2>Or take a lesson</h2>${lesson}`}` :
      `${tests.length ? `<h2>Skip what you know</h2><p>Pass a short test and that unit is done.</p>
        ${tests.map((s) => `<button class="listen-row" data-test="${s.id}">${icon("spark")}<span>${esc(s.title)}<small>Test me</small></span>${icon("right")}</button>`).join("")}` : ""}
        <h2>Practise speaking</h2>${listenBtn(next?.sec || path[path.length - 1], "listen-row")}
        ${lesson && `<h2>Or take a lesson</h2>${lesson}`}`}</div>`;
    document.getElementById("back").onclick = () => backTo("home");
    if (next) document.getElementById("continue").onclick = () => playSkill(next);
    app.querySelectorAll("[data-test]").forEach((b) => b.onclick = () => startTest(units.get(b.dataset.test)));
  }

  function viewUnits(place, target) {
    const next = nextSkill(), nodes = new Map();
    const expanded = target || (place && !place.units.includes(next?.sec.id) ? place.units[0] : next?.sec.id);
    function row(id) {
      const sec = units.get(id);
      if (!sec) return "";
      const dest = placeFor(id), count = doneCount(sec.lessons);
      const list = unitNodes(sec).map((n) => {
        nodes.set(n.id, n);
        const { done, locked } = nodeState(n), current = n.id === next?.les.id;
        const label = n.les ? n.les.title : n.d ? n.d.title : n.kind === "review" ? "Unit review" : "Practice";
        const symbol = locked ? icon("lock") : done ? icon("check") :
          n.les ? icon("star") : n.d ? ICON.chat : n.kind === "review" ? ICON.trophy : ICON.dumbbell;
        const np = n.les && nodeProgress(n.les);
        const type = n.les ? "Lesson" : n.d ? "Story" : "Optional";
        return `<button class="node ${n.kind} ${locked ? "locked" : done ? "done" : "ready"}" data-node="${esc(n.id)}"
          aria-haspopup="dialog"${current ? ' aria-current="step"' : ""}>
          <span class="node-icon" aria-hidden="true">${symbol}</span>
          <span><span class="sr-only">${type}${locked ? ", locked" : done ? ", done" : ""} </span>${n.d ? '<small aria-hidden="true">Story</small>' : ""}${esc(label)}</span>
          ${np && !locked && !done ? `<span class="count">${np.done}/${np.total}<span class="sr-only"> levels complete</span></span>` : ""}${icon("right")}</button>`;
      }).join("");
      return `<details class="unit" id="unit-${id}" style="${secVar(sec)}"${id === expanded ? " open" : ""}>
        <summary><span><small>${unitLabel(id)}${!place && dest ? " · " + esc(dest.name) : ""}</small>${esc(sec.title)}</span>
          ${complete(sec) ? icon("check") + '<span class="sr-only">Completed</span>' : ""}${icon("right")}</summary>
        <div class="unitbody">
          <div class="unit-meta"><span class="mi-ig" lang="ig">${esc(sec.igTitle)}</span> ${count}/${sec.lessons.length} lessons</div>
          <div class="goal"><p>${esc(guideFor(id)?.goal || sec.description)}</p><button class="guide" data-guide="${id}" aria-label="Guidebook for ${esc(sec.title)}">${icon("book")}Guidebook</button></div>
          ${listenBtn(sec, "listen-row")}
          ${complete(sec) ? "" : `<button class="listen-row" data-test="${id}">${icon("spark")}<span>I know this: test me<small>Skip ahead</small></span>${icon("right")}</button>`}
          ${list}</div></details>`;
    }
    const course = (s) => {
      const lessons = s.units.flatMap((id) => units.get(id).lessons);
      return `<details class="course" id="section-${s.number || "more"}"${s.units.includes(expanded) ? " open" : ""}>
        <summary><span>${s.number ? `<small>Section ${s.number} / ${esc(s.cefr)}</small>` : ""}${esc(s.title)}</span>${icon("right")}</summary>
        <p>${esc(s.focus)} ${lessons.length ? `${doneCount(lessons)}/${lessons.length} lessons` : "Coming next"}</p>${s.units.map(row).join("")}</details>`;
    };
    const hall = place?.id === "hall";
    app.innerHTML = place ? `${heading(place.name, "units", "All units", "list")}
      <div class="crop${hall ? " hall" : ""}" style="--cx:${place.x}%;--cy:${place.y}%">
        <span>${place.units.length} units</span>${hall ? '<button class="hall-link" data-route="unit-igboland" aria-label="Masquerade with two drummers. Open the Igboland unit">Masquerade · ' + esc(units.get("igboland")?.title) + icon("right") + '</button>' : ""}</div>
      <div class="stack">${place.units.map(row).join("")}</div>` :
      `${heading("All units", "home", "Town", "map")}<div class="stack">${stages.map(course).join("")}
      <p class="text-caption mi-muted mi-center">Every unit’s first lesson is open. Jump into any topic you like.</p></div>`;
    document.getElementById("back").onclick = () => backTo(place ? "choose" : "home", { place: place?.id });
    app.querySelectorAll("[data-guide]").forEach((b) => b.onclick = () => openGuide(b.dataset.guide));
    app.querySelectorAll("[data-test]").forEach((b) => b.onclick = () => startTest(units.get(b.dataset.test)));
    app.querySelectorAll("[data-node]").forEach((b) => b.onclick = () => {
      remember();
      history.pushState({ ...history.state, sheet: b.dataset.node }, "");
      openSheet(nodes.get(b.dataset.node), b);
    });
    const sheet = history.state?.sheet;
    if (sheet && nodes.has(sheet)) {
      const trigger = [...app.querySelectorAll("[data-node]")].find((b) => b.dataset.node === sheet);
      openSheet(nodes.get(sheet), trigger);
    } else if (target) {
      const summary = document.getElementById("unit-" + target).querySelector("summary");
      summary.focus({ preventScroll: true });
      summary.scrollIntoView({ block: "start" });
    }
  }

  /* ───────────── Your journey: a level from words really known, the town lighting up, milestones and practice days ───────────── */
  // Word strength counts days answered right, so 3 takes at least three days. Letters and extra sentences are not counted.
  const knownWords = (from = 3) => Object.entries(S.words).filter(([k, w]) => { const v = itemIndex[k]; return w.s >= from && v && !v.section.reference && v.lesson.items.includes(v.item); }).length;
  const LEVELS = [
    { at: 0, name: "First steps" },
    { at: 10, name: "Friendly hello", can: "greet someone and be polite" },
    { at: 25, name: "New neighbour", can: "say hello and a little about yourself" },
    { at: 50, name: "Welcome guest", can: "follow greetings and simple family talk" },
    { at: 100, name: "Familiar face", can: "pick out words you know in everyday talk" },
    { at: 250, name: "Good company", can: "join in short, simple chats" },
    { at: 500, name: "Regular visitor", can: "manage many everyday situations" },
    { at: 1000, name: "Part of the town", can: "follow a good part of everyday talk" }
  ];
  const placeLessons = (p) => p.units.flatMap((id) => units.get(id)?.lessons || []);
  const stories = () => Object.entries(S.nodes).filter(([id]) => id.startsWith("dlg-"));
  const storyCount = () => stories().length, known = () => knownWords();
  // The longest run the saved days prove. Listening gives no XP, so the saved streak can be the longer one.
  function longestStreak() {
    let run = 0, best = S.streak, prev = null;
    Object.keys(S.xpByDay).filter((d) => S.xpByDay[d] > 0).sort().forEach((d) => { run = prev && d === addDays(prev, 1) ? run + 1 : 1; prev = d; best = Math.max(best, run); });
    return best;
  }
  // Reached when have() gets to need. Ids are saved in S.marks: never rename or reuse one.
  const MARKS = [
    { id: "lesson", name: "First light", art: icon("star"), need: 1, how: "Finish every level of one lesson.", have: () => Object.keys(S.completed).length },
    { id: "story", name: "Story time", art: ICON.chat, need: 1, how: "Finish a story in any unit.", have: storyCount },
    { id: "part", name: "In character", art: icon("say"), need: 1, how: "Open a story you have finished and play a part.", have: () => stories().filter(([, n]) => n.part).length },
    { id: "review", name: "Unit passed", art: ICON.trophy, need: 1, how: "Finish a unit’s lessons, then score 70% in its review.", have: () => Object.entries(S.nodes).filter(([id, n]) => id.startsWith("ur:") && n.passed).length },
    { id: "daily", name: "Full marks", art: ICON.test, need: 1, how: "Get every answer right in a daily test.", have: () => Object.values(S.daily).filter((d) => d.total > 0 && d.score === d.total).length },
    { id: "streak7", name: "One week", art: icon("fire"), need: 7, how: "Practise 7 days in a row.", have: longestStreak },
    { id: "words50", name: "50 words", art: "50", need: 50, how: "Know 50 words well.", have: known },
    { id: "combo", name: "Quick thinker", art: icon("time"), need: 12, how: "Get 12 in a row in one Word rush.", have: () => S.rush?.combo || 0 },
    { id: "family", name: "Family approved", art: icon("home"), need: 1, how: "Have a relative mark a word as right in Family check.", have: () => Object.values(S.family || {}).filter((a) => a.v === "yes").length },
    { id: "town", name: "Round the town", art: icon("compass"), need: places.length, how: "Finish a lesson in every place in town.", have: () => places.filter((p) => doneCount(placeLessons(p))).length },
    { id: "stories5", name: "Storyteller", art: icon("book"), need: 5, how: "Finish 5 different stories.", have: storyCount },
    { id: "words100", name: "100 words", art: "100", need: 100, how: "Know 100 words well.", have: known },
    { id: "streak30", name: "A whole month", art: icon("daily"), need: 30, how: "Practise 30 days in a row.", have: longestStreak },
    { id: "words250", name: "250 words", art: "250", need: 250, how: "Know 250 words well.", have: known },
    { id: "place", name: "Lights on", art: icon("sun"), need: 1, how: "Finish every lesson in one place.", have: () => places.filter((p) => placeLessons(p).every((l) => S.completed[l.id])).length }
  ];
  const fresh = new Set(); // reached now, not yet shown on a results screen
  // Runs on every save. A day is kept once set, even if words fade later. Progress from before milestones existed is filled in without a day or a message.
  function stampMarks() {
    const quiet = !S.marks;
    if (quiet) S.marks = {};
    MARKS.forEach((m) => {
      if (Object.hasOwn(S.marks, m.id) || m.have() < m.need) return;
      S.marks[m.id] = quiet ? "" : today();
      if (!quiet) fresh.add(m.id);
    });
  }
  const emblem = (m, on) => `<span class="mark-art${on ? " is-on" : ""}" aria-hidden="true"><span>${m.art}</span></span>`;
  function newMarks() {
    const got = MARKS.filter((m) => fresh.has(m.id) && Object.hasOwn(S.marks, m.id));
    fresh.clear();
    return got.length ? `<p class="mark-new">${emblem(got[0], true)}<span>New milestone${got.length > 1 ? "s" : ""}: <b>${got.map((m) => m.name).join(", ")}</b></span></p>` : "";
  }
  function viewJourney() {
    const n3 = known(), growing = knownWords(1) - n3, at = LEVELS.filter((l) => n3 >= l.at).length - 1, lv = LEVELS[at], next = LEVELS[at + 1];
    const words = (n) => plural(n, "word");
    const day = (d) => { const [y, m, dd] = d.split("-").map(Number); return new Date(y, m - 1, dd).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); };
    const tiles = places.map((p) => {
      const all = placeLessons(p), done = doneCount(all), lit = done / all.length;
      return `<button class="lit" data-route="place-${p.id}" style="--cx:${p.x}%;--cy:${p.y}%;--lit:${lit.toFixed(3)}"><span class="lit-name">${icon(p.id)}${esc(p.name)}</span>
        <span class="lit-count">${done}<span aria-hidden="true">/</span><span class="sr-only"> of </span>${all.length} lessons</span><i aria-hidden="true"></i></button>`;
    }).join("");
    const got = MARKS.filter((m) => Object.hasOwn(S.marks, m.id));
    const left = MARKS.filter((m) => !got.includes(m)).map((m) => ({ m, n: m.have() })).sort((a, b) => b.n / b.m.need - a.n / a.m.need); // nearest first
    const soon = left.filter((x) => !left.some((o) => o.m.have === x.m.have && o.m.need < x.m.need)).slice(0, 3), later = left.filter((x) => !soon.includes(x)); // not 100 and 250 words side by side
    const row = ({ m, n }) => `<li>${emblem(m)}<span><b>${m.name}</b>${m.how}</span>${m.need > 1 ? `<span class="mark-count">${n}<span aria-hidden="true">/</span><span class="sr-only"> of </span>${m.need}</span>` : ""}</li>`;
    // 12 weeks, one column a week from Monday; days still to come stay empty.
    const t = today(), [y, mo, d] = t.split("-").map(Number), first = addDays(t, -77 - (new Date(y, mo - 1, d).getDay() + 6) % 7);
    let days = "", active = 0;
    for (let i = 0; i < 84; i++) { const k = addDays(first, i), on = S.xpByDay[k] > 0 && k <= t; if (on) active++; days += `<i class="${on ? "on" : k > t ? "later" : ""}${k === t ? " now" : ""}"></i>`; }
    app.innerHTML = `${heading("Your journey", "home", "Town", "map")}
      <section class="rank"><small>Level ${at + 1} of ${LEVELS.length}</small><h2>${lv.name}</h2>
        <p>You know ${words(n3)}${growing ? `, and ${words(growing)} practised and on the way` : ""}. ${next ? `Next: ${next.at}, enough to ${next.can}.` : `That is enough to ${lv.can}.`}</p>
        ${next ? `<progress aria-label="Words towards the next level" max="${next.at - lv.at}" value="${n3 - lv.at}"></progress>` : ""}
        <p class="rank-note">A word counts once you get it right on three different days.</p></section>
      <div class="stack journey">
        <section><h2>The town</h2><p>Each lesson you finish lights a place up.</p><div class="lits">${tiles}</div></section>
        <section><h2>Milestones <span class="mark-count">${got.length}<span aria-hidden="true">/</span><span class="sr-only"> of </span>${MARKS.length}</span></h2>
          ${got.length ? `<ul class="marks-got" aria-label="Reached">${got.map((m) => `<li>${emblem(m, true)}<b>${m.name}</b>${S.marks[m.id] ? `<small>${day(S.marks[m.id])}</small>` : ""}</li>`).join("")}</ul>` : ""}
          ${left.length ? `<h3>Next up</h3><ul class="marks">${soon.map(row).join("")}</ul>` : ""}
          ${later.length ? `<details id="marks-more"><summary>${later.length} more to reach${icon("right")}</summary><ul class="marks">${later.map(row).join("")}</ul></details>` : ""}</section>
        <section><h2>Practice days</h2><p>${active ? `You earned XP on ${active} day${active === 1 ? "" : "s"} in the last 12 weeks.` : "Days you earn XP light up here."}</p>
          ${S.mission?.used.length ? `<p>You have said ${S.mission.used.length} phrase${S.mission.used.length === 1 ? "" : "s"} to someone in real life.</p>` : ""}<div class="days" aria-hidden="true">${days}</div><p class="days-key" aria-hidden="true"><span>12 weeks ago</span><span>This week</span></p></section>
      </div>`;
    document.getElementById("back").onclick = () => backTo("home");
  }

  function lessonIntro(x) {
    const { sec, les } = x;
    const rec = S.completed[les.id], np = nodeProgress(les);
    app.innerHTML = `<button class="mi-link text-button" id="back">${ICON.back}Back</button>
      <div class="mi-card"><p class="text-label mi-muted">${esc(sec.title)} · <span class="mi-ig">${esc(sec.igTitle)}</span></p>
      <h1 class="text-title">${esc(les.title)}</h1>
      ${les.tip ? `<div class="mi-inset text-gloss"><b>Tip:</b> ${esc(les.tip)}</div>` : ""}
      <p class="text-caption mi-muted mi-mt-3">${les.items.length} ${les.type === "letters" ? "letters" : "words & phrases"}${rec ? ` · completed ${esc(rec.times)}× · best ${esc(rec.best)}%` : ""}</p>
      <p class="text-caption mi-muted mi-mt-2">Levels: ${np.keys.map((k) => levelName(k) + (S.levels[les.id] && S.levels[les.id].r[k] ? " ✓" : "")).join(" · ")}</p>
      <button class="mi-btn mi-btn--block text-button" id="start">${np.next ? (np.done ? "Continue" : "Start lesson") : "Practise"}</button>
      ${np.keys.length > 1 ? `<div class="mi-btnrow mi-mt-3">${np.keys.map((k, n) => `<button class="mi-btn mi-btn--secondary mi-btn--small text-button" data-lv="${k}"${np.next && n > np.keys.indexOf(np.next) ? " disabled" : ""}>Level ${n + 1}</button>`).join("")}</div>` : ""}</div>
      <div class="mi-card mi-card--rows"><h2 class="text-heading">In this lesson</h2>${les.items.map((it) => wordRow(it, it.en)).join("")}</div>`;
    document.getElementById("back").onclick = () => backTo("unit-" + sec.id);
    document.getElementById("start").onclick = () => playSkill(x);
    app.querySelectorAll("[data-lv]").forEach((b) => b.onclick = () => startLevel(x, b.dataset.lv));
  }

  /* ───────────── Listen and speak: hands-free listening, recall and repeating. Only the streak is saved, at the end ───────────── */
  // Milliseconds. Every pause length is here.
  const LISTEN = {
    between: 1200,                                          // first model to second model
    recall: 5500, recallWord: 1000, recallMax: 10000,       // silence to remember: first word, each further word, longest
    shortDeck: 1500,                                        // extra per recall with six phrases
    repeat: 3500, repeatWord: 500, repeatMax: 6000,         // silence to say it again
    more: 5000,                                             // the More time button
    voice: 8000, check: 12000,                              // give up on the English voice, on checking recordings
    tap: 350                                                // ignore the second half of a double tap after the buttons change
  };
  const recallMs = (t) => Math.min(LISTEN.recallMax, LISTEN.recall + LISTEN.recallWord * (wordCount(t.ig) - 1)) + (R.deck.length < 8 ? LISTEN.shortDeck : 0);
  const repeatMs = (t) => Math.min(LISTEN.repeatMax, LISTEN.repeat + LISTEN.repeatWord * (wordCount(t.ig) - 1));
  // Turn order. A–E are new here (A–F in a six-phrase deck), X–Z were practised before. Gaps between turns of a phrase grow.
  const LISTEN_ORDER = { 8: ["ABCDEXYZ", "ABABCXDACBYDEXZCEYDZAEBXCYZDE"], 6: ["ABCDEF", "ABACBADCDBEADCEFBDFEACFDBE"] };
  // phase: icon, label, instruction, second button and its icon
  const LISTEN_STEPS = {
    hear: ["phones", "Listen", "Listen twice.", "Play again", "replay"],
    repeat: ["say", "Repeat", "Say it again.", "Play again", "replay"],
    recall: ["say", "Your turn", "Say it in Igbo.", "Hear answer", "volume"],
    reveal: ["volume", "Answer", "Listen to the answer.", "Play again", "replay"]
  };
  const LISTEN_STOPS = {
    paused: ["Paused", "Take your time. We’ll restart this turn."],
    interrupted: ["Session paused", "Welcome back. We’ll restart this turn."],
    failed: ["Sound unavailable", "Check your connection and try this turn again."]
  };

  const bareWords = (s) => plain(String(s).replace(/[^\p{L}\p{M}]+/gu, " "));
  const tellsIgbo = (it) => [it.ig, ...(it.alt || [])].some((w) => inWords(bareWords(it.en), bareWords(w)));
  // Confirmed path phrases with a real recording, under the spelling that was recorded. Not those whose English holds the Igbo: recall would show the answer.
  function listenPool() {
    return shuffle(path.flatMap((sec) => sec.lessons.filter((l) => l.type !== "letters").flatMap((l) => l.items))).flatMap((it) => {
      const clip = !it.unsure && audioFor(it);
      const ig = clip && [it.ig, ...(it.alt || [])].find((w) => audioExact[nfc(w)] === clip);
      return !clip || /…|\.\.\./.test(it.ig + ig + it.en) || tellsIgbo(it) ? [] : [{ key: it._key, ig, en: it.en, file: clip.file, sec: it._ctx.sec }];
    });
  }
  // Five phrases to practise and three to revisit, or six in all when there is little to revisit. Empty when even six are not there.
  function planListen(pool, sec) {
    const greet = units.get("greetings"), t0 = today(), isDue = (w) => !(w.due > t0), long = (t) => wordCount(t.ig) > 3;
    const by = (f) => (a, b) => f(a) - f(b); // the pool is shuffled, so ties stay random
    const rank = (t) => { const w = answered(t.key) && S.words[t.key]; return (w ? w.s <= 2 && isDue(w) ? 0 : 2 + w.s : 1) * 2 + long(t); };
    const review = (t) => !isDue(S.words[t.key]) * 4 + (t.sec !== sec) * 2 + long(t);
    const deck = [], same = (a, b) => strictKey(a.ig) === strictKey(b.ig) || enForms(a.en).some((e) => enForms(b.en).includes(e));
    const take = (from, n) => from.forEach((t) => { if (deck.length < n && !deck.some((d) => same(d, t))) deck.push(t); });
    const fresh = [...new Set([sec, greet, ...path])].flatMap((s) => pool.filter((t) => t.sec === s).sort(by(rank)));
    take(fresh, 5);
    take(pool.filter((t) => answered(t.key)).sort(by(review)), 8);
    let revisit = deck.length - 5;
    if (revisit < 3) {
      if (revisit === 2) deck.splice(4, 1);
      take(fresh, 6);
      if (deck.length < 6) return { deck: [], queue: [{}] };
      revisit = Math.max(0, revisit);
    }
    const [letters, order] = LISTEN_ORDER[deck.length], practise = deck.length - revisit, away = deck.filter((t) => t.sec !== sec);
    return {
      deck, practise, revisit,
      mix: !away.length ? "" : away.every((t) => t.sec === greet) ? "Includes Greetings" : "Includes other units",
      queue: [...order].map((c, i) => { const k = letters.indexOf(c); return { ...deck[k], hear: k < practise && order.indexOf(c) === i }; })
    };
  }

  function startListen(sec) { startRun({ mode: "listen", sec, from: sec.id, queue: [{}], state: {} }); }
  function openListen() {
    const bars = `<span class="waves">${[3, 5, 9, 5, 12, 22, 13, 7, 17, 34, 46, 26, 11, 21, 13, 5, 3].map((h) => `<i style="height:${h}px"></i>`).join("")}</span>`;
    app.className = "";
    app.innerHTML = `<section class="listen"><header class="heading"><button class="square" data-act="back" aria-label="Back">${icon("back")}</button>
      <h1>Listen and speak</h1><span class="position"></span></header><div class="track"><div></div></div>
      <div class="stage"><div class="sky" aria-hidden="true"><div class="crest">${bars}<div class="emblem">${icon("phones")}</div>${bars}</div></div><div class="copy"></div></div>
      <footer></footer><div class="sr-only" role="status" aria-atomic="true"></div></section>`;
    const root = app.querySelector(".listen");
    root.onclick = listenAct;
    root.onchange = (e) => { R.english = e.target.checked; }; // the only field is "Read English aloud"
    stopAudio();
    window.speechSynthesis?.getVoices(); // the first call only starts loading the list
    setupListen(R.sec);
  }
  // Fetch every clip of the deck first (the service worker keeps them), swapping out any that will not load.
  async function setupListen(sec) {
    const run = R, pool = listenPool(), known = new Map();
    run.check?.abort();
    const check = run.check = new AbortController(), timer = setTimeout(() => check.abort(), LISTEN.check);
    const plan = () => Object.assign(run, planListen(pool.filter((t) => known.get(t.file) ?? !check.signal.aborted), sec));
    Object.assign(run, { sec, ready: false });
    plan();
    const gap = () => !run.deck.length ? "few" : run.deck.some((t) => t.sec === sec) ? "" : sec.id === "greetings" ? "few" : "none"; // the unit's own phrases always come first in a deck
    run.gap = gap();
    for (let todo; !run.gap && (todo = run.deck.filter((t) => !known.has(t.file))).length; plan()) {
      showListen("start");
      await Promise.all(todo.map((t) => fetch(t.file, { signal: check.signal }).then((r) => r.ok && r.blob()).then((b) => known.set(t.file, !!b?.size), () => known.set(t.file, false))));
      if (R !== run || run.check !== check) return;
    }
    clearTimeout(timer);
    run.gap = gap(); // a unit whose own recordings all failed is not quietly filled from elsewhere
    run.ready = true;
    showListen("start");
  }

  function showListen(phase) {
    const root = app.querySelector(".listen"), q = (s) => root.querySelector(s), foot = q("footer"), say = q("[role=status]");
    const step = LISTEN_STEPS[phase], swap = R.phase !== phase && !(step && LISTEN_STEPS[R.phase]), t = R.queue[R.i], unit = esc(R.sec.title);
    const gold = (act, text) => `<button class="gold" data-act="${act}">${text}${icon("go")}</button>`;
    const quiet = (act, text) => `<button class="again" data-act="${act}">${text}</button>`;
    const art = (id) => q(".emblem use").setAttribute("href", "#town-" + id);
    R.phase = root.dataset.phase = phase;
    if (swap) R.swapped = performance.now();
    q(".position").textContent = phase === "start" || phase === "finished" ? "" : `${R.i + 1} / ${R.queue.length}`;
    q(".track div").style.width = (phase === "start" ? 0 : phase === "finished" ? 100 : R.i / R.queue.length * 100) + "%";
    if (step) {
      const [symbol, label, hint, action, glyph] = step;
      art(symbol);
      // On recall the answer is nowhere in the page, not even in a label.
      q(".copy").innerHTML = `<div class="phase"><small>${label}</small></div><div class="phrase">${phase === "recall" ? `<h2>${esc(t.en)}</h2>` : `<h2 lang="ig">${esc(t.ig)}</h2><p class="meaning">${esc(t.en)}</p>`}</div><p class="instruction">${hint}</p>`;
      const box = q(".phrase");
      if (swap) foot.innerHTML = `<p class="notice"></p><div class="pair"><button data-act="more">${icon("time")}More time</button><button data-act="model"></button></div><button class="gold" data-act="pause">${icon("pause")}Pause</button>`;
      q("[data-act=model]").innerHTML = icon(glyph) + action;
      listenNotice();
      for (let fit = 0.9; fit > 0.4 && box.scrollHeight > box.clientHeight; fit -= 0.1) box.style.setProperty("--fit", fit); // long phrases: smaller text, so Pause stays on screen
      say.textContent = phase === "recall" ? "Your turn. Say this in Igbo." + (R.english && spokenCue(t) ? "" : " " + t.en) : phase === "repeat" ? "Your turn. Say it again." : "";
    } else if (phase === "start") {
      const place = placeFor(R.sec.id)?.name, minutes = Math.round(R.queue.reduce((ms, x) => ms + repeatMs(x) + (x.hear ? LISTEN.between + 2200 : recallMs(x) + 1100), 0) / 60000); // a clip lasts about 1.1 s
      const gap = { none: "No recordings here yet.", few: "Too few recordings available. Connect and try again." }[R.gap] || "";
      art("phones");
      say.textContent = gap;
      q(".copy").innerHTML = `${place ? `<small>${esc(place)}</small>` : ""}<h2>${unit}</h2>` + (gap ? `<p>${gap}</p>` :
        `<p class="facts">${minutes} min <b>·</b> ${R.practise} to practise${R.revisit ? ` <b>·</b> ${R.revisit} to revisit` : ""}${R.mix ? `<br>${R.mix}` : ""}</p>
        <p>Listen, then repeat. When you see just the English, try saying it in Igbo.</p><p class="sub">No mic or score. You can answer silently.</p>`);
      if (R.gap) foot.innerHTML = R.gap === "none" ? gold("greetings", "Practise Greetings") : gold("check", "Try again");
      else if (!q("footer input")) { // keep the switch in place (and focused) while the recordings are checked
        foot.innerHTML = `<label class="mi-toggle">Read English aloud<input type="checkbox" role="switch"${R.english ? " checked" : ""}></label><p class="sub">Keep this screen open and unlocked.</p>${gold("begin", "")}`;
      }
      if (!R.gap) { const b = q("[data-act=begin]"); b.disabled = !R.ready; b.innerHTML = R.ready ? "Start" + icon("go") : "Checking recordings…"; }
    } else if (phase === "finished") {
      const streak = R.saved ? "You kept your streak today." : "Couldn’t save your streak.";
      art("check");
      q(".copy").innerHTML = `<small>${unit}</small><h2>Session complete</h2><p>${R.deck.length} phrases practised · ${R.queue.filter((x) => !x.hear).length} turns to recall</p><p class="streak">${icon("fire")}${streak}</p>${newMarks()}`;
      foot.innerHTML = `<div class="recap">${R.deck.map((x) => `<button data-audio="${esc(x.file)}" aria-label="Play ${esc(x.en)}"><span lang="ig">${esc(x.ig)}</span><span>${esc(x.en)}</span>${icon("volume")}</button>`).join("")}</div>${quiet("again", icon("replay") + "Practise again")}${gold("exit", "Done")}`;
      say.textContent = "Session complete. " + streak;
    } else {
      const [title, note] = LISTEN_STOPS[phase];
      art(phase === "failed" ? "volume" : "pause");
      q(".copy").innerHTML = `<small>${unit}</small><h2>${title}</h2><p>${note}</p>`;
      foot.innerHTML = quiet("exit", "End session") + (phase === "failed" ? gold("retry", "Try again") : gold("resume", "Resume"));
      say.textContent = title;
    }
    if (swap) { app.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  }
  function listenNotice() {
    app.querySelector(".listen .notice").textContent = R.extra ? "Take a little longer." : R.warn || "";
    app.querySelector(".listen [data-act=more]").setAttribute("aria-disabled", String(!!R.extra));
  }

  // One timer at a time, one clip at a time. stopListen ends them all, so nothing left over can move the session on.
  let listenTimer = null, speech = null, wake = null;
  function stopListen() {
    clearTimeout(listenTimer);
    R.wait = null;
    if (speech) { speech = null; window.speechSynthesis.cancel(); }
    stopAudio();
  }
  function endListen() {
    stopListen();
    R.check?.abort();
    wake?.release().catch(() => {}); wake = null;
  }
  function holdListen(phase) { endListen(); showListen(phase); }
  function interruptListen() {
    if (R?.mode === "rush") return pauseRush();
    if (R?.mode !== "listen") return;
    if (LISTEN_STEPS[R.phase]) holdListen("interrupted"); else stopAudio();
  }
  function keepAwake() {
    if (!wake) navigator.wakeLock?.request("screen").then((lock) => { if (wake || !LISTEN_STEPS[R?.phase]) lock.release(); else wake = lock; }).catch(() => {});
  }
  function silence(ms, then) {
    R.wait = { then, until: performance.now() + ms + (R.extra ? LISTEN.more : 0) };
    runWait();
  }
  function runWait() {
    clearTimeout(listenTimer);
    const { then, until } = R.wait;
    listenTimer = setTimeout(() => { R.wait = null; then(); }, until - performance.now());
  }
  // A name with Igbo letters is never given to an English voice.
  const spokenCue = (t) => /[^\x00-\x7f‘’“”–—]/.test(t.en) ? "" : t.en.replace(/\s*\/\s*/g, " or ").replace(/\s*[()]\s*/g, ", ");
  function listenCue(then) {
    const t = R.queue[R.i], text = spokenCue(t), synth = window.speechSynthesis;
    if (!R.english || !text) return then();
    const voice = synth?.getVoices().find((v) => v.localService && /^en([-_]|$)/i.test(v.lang));
    const fail = () => {
      R.english = false; R.warn = "English voice unavailable. Read the cue.";
      listenNotice();
      if (R.phase === "recall") app.querySelector(".listen [role=status]").textContent = "Your turn. Say this in Igbo. " + t.en;
      then();
    };
    if (!voice) return fail();
    const u = speech = new SpeechSynthesisUtterance(text);
    const done = (next) => { if (speech !== u) return; clearTimeout(listenTimer); speech = null; next(); };
    u.voice = voice; u.lang = voice.lang;
    u.onend = () => done(then);
    u.onerror = () => done(fail);
    listenTimer = setTimeout(() => done(() => { synth.cancel(); fail(); }), LISTEN.voice);
    synth.speak(u);
  }
  function listenTurn() {
    if (R.queue[R.i].hear) return listenModel();
    stopListen(); R.extra = false;
    showListen("recall");
    listenCue(() => silence(recallMs(R.queue[R.i]), listenModel));
  }
  function listenModel() {
    stopListen(); R.extra = false;
    const t = R.queue[R.i];
    const play = (ended) => playClip(t.file, null, false, { ended, failed: () => holdListen("failed"), paused: () => holdListen("interrupted") });
    const echo = () => { showListen("repeat"); silence(repeatMs(t), nextListen); };
    showListen(t.hear ? "hear" : "reveal");
    if (!t.hear) return play(echo);
    play(() => { listenTimer = setTimeout(() => play(() => listenCue(echo)), LISTEN.between); });
  }
  function nextListen() {
    if (R.i < R.queue.length - 1) { R.i++; return listenTurn(); }
    R.saved = save(markActive, { rollback: true });
    if (R.saved) refreshStats();
    holdListen("finished");
  }
  function listenAct(e) {
    const act = e.target.closest("[data-act]")?.dataset.act;
    const now = performance.now();
    if (!act || (!(act === "back" && LISTEN_STEPS[R.phase]) && now - R.swapped < LISTEN.tap) || (act === "model" && now - R.replayed < LISTEN.tap)) return; // Pause and Back work at any time except as the second half of a double tap
    if (act === "back" || act === "exit") backTo();
    else if (act === "pause") holdListen("paused");
    else if (act === "greetings") setupListen(units.get("greetings"));
    else if (act === "check") setupListen(R.sec);
    else if (act === "more") {
      if (R.extra) return;
      R.extra = true;
      listenNotice();
      app.querySelector(".listen [role=status]").textContent = "Take a little longer.";
      if (R.wait) { R.wait.until += LISTEN.more; runWait(); }
    } else { // begin, again, resume, retry, model: sound may start here, inside the tap
      if (act === "begin" || act === "again") { R.i = 0; R.warn = ""; }
      if (act === "model") R.replayed = now; // a double tap on Hear answer must not also restart it
      if (act === "retry" || act === "model") listenModel(); else listenTurn();
      keepAwake();
    }
  }


  function startDaily() { startRun({ mode: "daily", queue: buildReview(DAILY_LEN) }); }

  // BarChart: one column per entry; label under each bar, value in the title.
  function barChart(entries, label) {
    return `<div class="mi-chart" role="img" aria-label="${esc(label + ": " + entries.map((e) => e.title).join("; "))}">${entries.map(({ pct, title, tick }) => `<div class="mi-chart-col" title="${esc(title)}"><div class="mi-chart-bar${pct > 0 ? "" : " is-empty"}" style="height:${pct}%"></div><span class="text-caption">${esc(tick)}</span></div>`).join("")}</div>`;
  }

  function viewDaily() {
    const hist = Object.entries(S.daily).sort().slice(-14);
    const dailyDone = S.daily[today()];
    const learnedN = learnedWords().length, due = dueWords().length, any = learnedItems().length; // letters alone also open the test
    const rounds = [["mixed", "Mixed", "learned words"], ["listen", "Listen", "practised words with a recording"], ["speak", "Speak", "practised words with a recording"], ["write", "Write", "practised words you can type"]].map(([kind, label, needs]) => {
      const why = kind === "speak" && !S.speakOn ? "Speaking is off in More" : kind === "speak" && !canRecord() ? "This browser can't record" : roundPool(kind).length < ROUND_MIN ? `Needs ${ROUND_MIN} ${needs}` : "";
      return `<button class="mi-btn mi-btn--secondary text-button" data-round="${kind}"${why ? " disabled" : ""}><span>${label}${why ? ` <small class="text-caption">${why}</small>` : ""}</span></button>`;
    }).join("");
    const rushShort = RUSH.need - rushPool().length, tricky = trickyWords(), top = tricky.slice(0, TRICKY.round);
    app.innerHTML = `<h1 class="text-title">Daily test</h1>
      <div class="mi-card"><p class="text-body">Up to ${DAILY_LEN} questions picked from words you've learned. Words you get wrong come back sooner; words you know well come back less often (spaced repetition).</p>
      <p class="text-caption mi-muted">${plural(learnedN, "word")} learned · ${due} due for review today</p>
      ${dailyDone ? `<p class="text-body">Today's score: <b>${dailyDone.score}/${dailyDone.total}</b>. You can retake it — your best score counts.</p>` : ""}
      <button class="mi-btn mi-btn--block text-button" id="go" ${any ? "" : "disabled"}>${dailyDone ? "Retake today's test" : "Start today's test"}</button>
      ${any ? "" : `<p class="text-caption mi-muted mi-mt-2">Complete your first lesson to unlock the daily test.</p>`}</div>
      ${top.length ? `<div class="mi-card"><h2 class="text-heading">Tricky words</h2><p class="text-caption mi-muted">You have ${tricky.length} tricky ${tricky.length === 1 ? "word" : "words"}.${tricky.length > top.length ? ` These ${top.length} come first.` : ""} See each one again, then try an easy question and a harder one.</p>
      ${top.map((it) => wordRow(it, it.en)).join("")}
      <button class="mi-btn mi-btn--secondary mi-btn--block text-button mi-mt-3" id="tricky">Practise ${top.length === 1 ? "this word" : `these ${top.length} words`}</button></div>` : ""}
      <div class="mi-card"><h2 class="text-heading">Practise your way</h2><p class="text-caption mi-muted">Up to ${DAILY_LEN} words, most overdue first. Your daily score stays the same.</p>
      <div class="mi-rounds">${rounds}</div></div>
      <div class="mi-card"><h2 class="text-heading">Word rush</h2><p class="text-caption mi-muted">${rushShort > 0 ? `Learn ${rushShort} more short ${rushShort === 1 ? "word" : "words"} to unlock this 60-second game.` : "60 seconds, two answers. Get words right in a row to multiply your score."}${S.rush?.best ? ` Best: ${S.rush.best}.` : ""}</p>
      <button class="mi-btn mi-btn--secondary mi-btn--block text-button" id="rush" ${rushShort > 0 ? "disabled" : ""}>Play</button></div>
      <div class="mi-card"><h2 class="text-heading">${ICON.flame.replace('class="mi-icon"', 'class="mi-icon mi-icon--streak"')}${liveStreak()}-day streak</h2>${weekRow()}</div>
      <div class="mi-card"><h2 class="text-heading">Last 14 tests</h2>${hist.length ? barChart(hist.map(([d, v]) => ({ pct: (v.score / (v.total || 1)) * 100, title: `${d}: ${v.score}/${v.total}`, tick: d.slice(8) })), "Daily test scores, last 14 tests") : `<p class="text-body mi-muted">No tests yet.</p>`}</div>`;
    document.getElementById("go").onclick = startDaily;
    app.querySelectorAll("[data-round]").forEach((b) => b.onclick = () => startRound(b.dataset.round));
    document.getElementById("rush").onclick = startRush;
    if (top.length) document.getElementById("tricky").onclick = () => startRun({ mode: "practice", round: "tricky", queue: buildTricky() });
    showMission();
  }

  /* ───────────── Say it for real: one learned phrase a week to say to someone. The last card on Daily ───────────── */
  const MISSION = { groups: ["greet", "family", "table", "thanks", "leave", "understand"], need: 3, xp: 5, kept: 200 };
  const MISSION_HOW = { good: ["They understood", "Well done, that is what it is all for."], fixed: ["They corrected me", "Good, now you can learn how they say it. Ask them to record it for you."], shy: ["I was too shy", "That's fine. It gets easier each time."] };
  const weekOf = (day) => { const [y, m, d] = day.split("-").map(Number); return addDays(day, -(new Date(y, m - 1, d).getDay() + 6) % 7); };
  function missionPool() {
    const learned = new Set(learnedItems().map(({ it }) => it));
    return [...new Set(PHRASEBOOK.filter((p) => MISSION.groups.includes(p.id)).flatMap((p) => phraseItems(p.say)))].filter((it) => !it.unsure && learned.has(it) && plain(it.ig).length > 3); // not "Ee" or "Mba" alone
  }
  // Phrases never said to anyone first, from a place that moves on each week, then the ones said longest ago.
  function missionOrder(week, pool) {
    const used = S.mission?.used || [], fresh = pool.filter((it) => !used.includes(it.ig)), at = Math.floor(Date.parse(week) / 6048e5) % (fresh.length || 1);
    return [...fresh.slice(at), ...fresh.slice(0, at), ...pool.filter((it) => used.includes(it.ig)).sort((a, b) => used.indexOf(a.ig) - used.indexOf(b.ig))];
  }
  // This week's record: the saved one while it holds, otherwise a new one. null: nothing to show yet.
  function mission() {
    const m = S.mission, t = today(), now = !!m && [weekOf(t), weekOf(addDays(t, 1))].includes(m.week); // tomorrow's week too: a time zone change must not give a second one
    if (now && m.said) return itemIndex[m.ig]?.item ? m : null;
    const pool = missionPool();
    if (pool.length < MISSION.need) return null;
    if (now && pool.some((it) => it.ig === m.ig)) return m;
    const week = now ? m.week : weekOf(t);
    return { week, ig: missionOrder(week, pool)[0].ig, used: m?.used || [] };
  }
  function swapMission() {
    return save(() => {
      const m = mission();
      if (!m || m.said) return;
      const order = missionOrder(m.week, missionPool());
      S.mission = { ...m, ig: order[(order.findIndex((it) => it.ig === m.ig) + 1) % order.length].ig };
    }, { rollback: true });
  }
  function saidMission(ig) { // ig: the phrase on the screen, which another tab may have swapped since
    return save(() => {
      const m = mission();
      if (!m || m.said) return;
      S.mission = { ...m, ig, said: true, used: [...m.used.filter((k) => k !== ig), ig].slice(-MISSION.kept) };
      addXp(MISSION.xp); markActive();
    }, { rollback: true });
  }
  function showMission(focus) {
    document.getElementById("mission")?.remove();
    // Saved when first shown, so finishing a lesson does not change the phrase.
    if (mission() !== (S.mission || null)) save(() => { const m = mission(); if (m) S.mission = m; });
    const m = mission();
    if (!m) return;
    const it = itemIndex[m.ig].item, how = MISSION_HOW[m.how];
    app.insertAdjacentHTML("beforeend", `<section class="mi-card" id="mission" aria-labelledby="mission-title"><h2 class="text-heading" id="mission-title">${ICON.chat}Say it for real</h2>
      ${m.said ? `<p class="text-body" id="mission-said" tabindex="-1">You said it this week: +${MISSION.xp} XP. ${how ? how[1] : "How did it go?"}</p>` : `<p class="text-body">This week, say this to someone:</p>`}
      <div class="mi-word-row"><div class="mi-word-row-main" id="mission-phrase"><p class="mi-word-row-ig mi-ig text-option" lang="ig">${esc(it.ig)}</p><p class="mi-word-row-en text-caption">${esc(it.en)}${it.note ? `<br>${esc(it.note)}` : ""}</p></div>
        ${famPlays(it) || audioFor(it) ? `<div class="mi-word-row-side">${voiceBtn(it, false)}</div>` : ""}</div>
      ${!m.said ? `<div class="mi-btnrow mi-mt-3"><button type="button" class="mi-btn text-button" id="mission-did">I said it</button><button type="button" class="mi-btn mi-btn--secondary text-button" id="mission-swap" aria-describedby="mission-phrase">Another one</button></div>` :
        !how ? `<div class="mi-rounds">${Object.entries(MISSION_HOW).map(([k, [label]]) => `<button type="button" class="mi-btn mi-btn--secondary text-button" data-how="${k}">${label}</button>`).join("")}</div>` :
        m.how === "fixed" ? `<button type="button" class="mi-btn mi-btn--secondary mi-btn--block text-button mi-mt-3" id="mission-family">Record it in Family check</button>` : ""}</section>`);
    const on = (id, fn) => { const b = document.getElementById(id); if (b) b.onclick = fn; };
    on("mission-swap", () => { stopAudio(); if (swapMission()) showMission("mission-swap"); });
    on("mission-did", () => { stopAudio(); if (saidMission(it.ig)) { refreshStats(); viewDaily(); document.getElementById("mission-said")?.focus({ preventScroll: true }); } }); // the streak card changes too
    on("mission-family", () => { go("family"); history.pushState({ ...history.state, fam: "mission" }, ""); famOpen("mission"); });
    const shownAt = Date.now(); // these answers appear where "I said it" was
    app.querySelectorAll("[data-how]").forEach((b) => b.onclick = (e) => { if (e?.isTrusted && Date.now() - shownAt < CONT_WAIT) return; if (save(() => { if (S.mission?.said) S.mission.how = b.dataset.how; }, { rollback: true })) showMission("mission-said"); });
    if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  }

  /* ───────────── Word rush: a 60-second arcade round on learned words ─────────────
     Picking one of two is weak evidence, so nothing here calls grade(): a miss only makes the word due today. */
  const RUSH = { secs: 60, bonus: 1, bonusMax: 30, words: 20, need: 8, flash: 160, settle: 120, miss: 1100, missCalm: 2600, back: 4, tick: 100, xpRound: 10, xpDay: 20 };
  const rushMult = (combo) => combo >= 12 ? 4 : combo >= 8 ? 3 : combo >= 4 ? 2 : 1;
  let rushTimer = null, rushCalm = false; // calm: no timer, a fixed number of words
  // Short learned words. Not letters or gaps, nor a word whose English holds the Igbo.
  const rushPool = () => learnedItems().map(({ it }) => it).filter((it) => notLetters(it) && !it.ig.includes("…") && wordCount(it.ig) <= 3 && it.en.length <= 40 && !inWords(plain(it.en), plain(it.ig)));
  // Two pictures when the word has one (shown beside the word, its picture would give the answer away), otherwise two meanings. The wrong one is a learned word where possible.
  function rushQuestion(it, known) {
    const pics = it.img && picOpts(it), near = (pics || distract(it, "en", 6)).filter((p) => p !== it);
    const wrong = near.find((p) => known.has(p._key)) || near.find((p) => p.en.length <= 40) || near[0];
    return { it, pics: !!pics, opts: shuffle([it, wrong]) };
  }
  function rushScore(r, ok) {
    r.points = 0;
    if (!ok) { r.combo = 0; return; }
    r.combo++; r.right++;
    r.longest = Math.max(r.longest, r.combo);
    r.points = 10 * rushMult(r.combo); r.score += r.points;
    const more = r.calm ? 0 : Math.min(RUSH.bonus, RUSH.bonusMax - r.added);
    r.added += more; r.left += more;
  }
  const rushXp = (right) => Math.min(Math.ceil(right / 2), RUSH.xpRound, Math.max(0, RUSH.xpDay - (S.rush?.day === today() ? S.rush.xp || 0 : 0)));
  function startRush() {
    const pool = rushPool();
    if (pool.length < RUSH.need) return;
    startRun({ mode: "rush", queue: [{ type: "rush" }], state: {}, pool, known: new Set(pool.map((it) => it._key)), phase: "ready" });
  }
  function openRush() {
    app.className = "";
    showRush("ready");
  }
  // The ready and paused screens. Pausing hides the word, so it cannot be used to think longer.
  function showRush(phase) {
    R.phase = phase;
    const ready = phase === "ready";
    app.innerHTML = `<section class="rush"><header class="heading"><button class="square" id="rush-back" aria-label="Back">${icon("back")}</button><h1>Word rush</h1></header>
      <div class="rush-sky"></div><div class="rush-copy"><h2>${ready ? "Ready?" : "Paused"}</h2>${ready ? `<p>Pick the right meaning, fast. Words in a row multiply your score: x2 at 4, x3 at 8, x4 at 12.</p><p class="rush-keys">Keys: left and right arrows, or 1 and 2.</p>` : `<p>${R.score} points so far. End the round to keep them.</p>`}</div>
      <footer>${ready ? `<label class="mi-toggle">No timer (${RUSH.words} words)<input type="checkbox" role="switch" id="rush-calm"${rushCalm ? " checked" : ""}></label>` : '<button class="wide" id="rush-end">End round</button>'}<button class="gold" id="rush-go">${ready ? "Start" : "Resume"}${icon("go")}</button></footer></section>`;
    const q = (id) => document.getElementById(id);
    q("rush-back").onclick = () => backTo();
    if (ready) q("rush-calm").onchange = (e) => { rushCalm = e.target.checked; }; else q("rush-end").onclick = finishRush;
    q("rush-go").onclick = ready ? beginRush : playRush;
    q("rush-go").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  function beginRush() {
    Object.assign(R, { calm: rushCalm, left: RUSH.secs, added: 0, score: 0, combo: 0, longest: 0, right: 0, asked: 0, points: 0, line: [], q: null, note: "", warned: false });
    playRush();
  }
  function playRush() {
    R.phase = "play";
    app.innerHTML = `<section class="rush is-play" data-mult="1"><header class="heading"><button class="square" id="rush-back" aria-label="Pause and leave">${icon("back")}</button>
      <p class="rush-score"><b id="rush-score">0</b><span class="sr-only"> points</span><span id="rush-pop" aria-hidden="true"></span></p><p class="rush-left" id="rush-left"${R.calm ? "" : ' role="timer"'}></p><button class="square" id="rush-pause" aria-label="Pause">${icon("pause")}</button></header>
      <div class="rush-bar" aria-hidden="true"><i id="rush-bar"></i></div>
      <div class="rush-sky"><p class="rush-combo" id="rush-combo"></p><div class="rush-word" id="rush-word"></div></div>
      <div class="rush-opts">${[1, 2].map((k) => `<button class="mi-choice" id="rush-${k}"></button>`).join("")}</div>
      <div class="sr-only" role="status" aria-atomic="true" id="rush-say"></div></section>`;
    document.getElementById("rush-back").onclick = () => backTo();
    document.getElementById("rush-pause").onclick = pauseRush;
    [0, 1].forEach((k) => { document.getElementById("rush-" + (k + 1)).onclick = () => answerRush(k); });
    app.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    R.at = performance.now();
    if (R.q && !R.q.done) askRush(); else dealRush();
    if (R?.phase === "play" && !R.calm) rushTimer = setTimeout(tickRush, RUSH.tick);
  }
  function pauseRush() {
    if (R?.phase !== "play") return;
    stopRush();
    showRush("paused");
  }
  function stopRush() { clearTimeout(rushTimer); clearTimeout(R.next); stopAudio(); }
  function tickRush() {
    const now = performance.now(), gone = Math.min(now - R.at, 500) / 1000; // a long gap is a sleeping device, not thinking time
    R.at = now;
    if (!R.held) R.left -= gone; // the clock waits while a right answer is shown after a miss
    if (R.left <= 0) return finishRush();
    if (R.left <= 10 && !R.warned) { R.warned = true; document.getElementById("rush-say").textContent = "10 seconds left"; }
    rushClock();
    rushTimer = setTimeout(tickRush, RUSH.tick);
  }
  function rushClock() {
    document.getElementById("rush-left").textContent = R.calm ? `${R.asked} / ${RUSH.words}` : Math.ceil(R.left);
    document.getElementById("rush-bar").style.transform = `scaleX(${R.calm ? (R.asked - 1) / RUSH.words : Math.min(1, R.left / RUSH.secs)})`;
  }
  function dealRush() {
    if (R.calm && R.asked >= RUSH.words) return finishRush();
    if (!R.line.length) { R.line = shuffle(R.pool); if (R.line[0] === R.q?.it) R.line.push(R.line.shift()); }
    R.asked++;
    R.q = rushQuestion(R.line.shift(), R.known);
    askRush();
  }
  function askRush() {
    const { it, opts, pics } = R.q, mult = rushMult(R.combo), a = audioFor(it);
    R.held = false; R.shownAt = performance.now();
    app.querySelector(".rush").dataset.mult = mult;
    document.getElementById("rush-score").textContent = R.score;
    document.getElementById("rush-combo").innerHTML = R.combo > 1 ? `<b>${R.combo} in a row</b>${mult > 1 ? `<span class="rush-mult">x${mult}</span>` : ""}` : "";
    document.getElementById("rush-word").innerHTML = `<span lang="ig">${esc(it.ig)}</span>${it.unsure ? flagHtml(false) : ""}`;
    app.querySelector(".rush-opts").classList.toggle("mi-pics", pics);
    opts.forEach((o, k) => {
      const b = document.getElementById("rush-" + (k + 1));
      b.className = "mi-choice" + (pics ? " mi-pic-choice" : "");
      b.innerHTML = `<span class="mi-choice-key text-caption" aria-hidden="true">${k + 1}</span>${pics ? picHtml(o) : `<span class="mi-choice-text">${esc(o.en)}</span>`}`;
    });
    rushClock();
    // One message a word: what to answer, led by a miss or a new multiplier. The score is read at a pause and at the end.
    document.getElementById("rush-say").innerHTML = `${esc(R.note)} <span lang="ig">${esc(it.ig)}</span>. 1, ${esc(pics ? enRaw(opts[0]) : opts[0].en)}. 2, ${esc(pics ? enRaw(opts[1]) : opts[1].en)}.`;
    R.note = "";
    if (a && S.autoAudio) playClip(a.file, null, true);
  }
  function answerRush(k) {
    if (R?.phase !== "play" || R.q.done || performance.now() - R.shownAt < RUSH.settle) return; // the second half of a double tap is not an answer
    const { it, opts } = R.q, ok = opts[k] === it, was = rushMult(R.combo);
    R.q.done = true;
    rushScore(R, ok);
    opts.forEach((o, j) => { if (o === it) document.getElementById("rush-" + (j + 1)).classList.add("is-correct"); else if (j === k) document.getElementById("rush-" + (j + 1)).classList.add("is-wrong"); });
    if (ok) {
      const mult = rushMult(R.combo);
      if (mult > was) R.note = `Times ${mult}.`;
      document.getElementById("rush-pop").innerHTML = `<i>+${R.points}</i>`;
    } else {
      R.missed.set(it._key, it);
      R.line = R.line.filter((x) => x !== it);
      R.line.splice(RUSH.back, 0, it);
      R.held = true;
      document.getElementById("rush-combo").innerHTML = "";
      app.querySelector(".rush").dataset.mult = 1;
      document.getElementById("rush-say").innerHTML = `No. <span lang="ig">${esc(it.ig)}</span> means ${esc(it.en)}.`;
    }
    R.next = setTimeout(dealRush, ok ? RUSH.flash : R.calm ? RUSH.missCalm : RUSH.miss);
  }
  function rushKey(e) {
    if (R.phase !== "play" || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.repeat && e.key === "Enter") return e.preventDefault(); // a held key must not answer the next word too
    const k = { ArrowLeft: 0, 1: 0, ArrowRight: 1, 2: 1 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    if (!e.repeat) answerRush(k);
  }
  function finishRush() {
    const r = R, slot = r.calm ? "calm" : "best";
    let xp = 0, old = 0;
    stopRush();
    R = null;
    save(() => {
      old = S.rush?.[slot] || 0; xp = rushXp(r.right);
      S.rush = { ...S.rush, [slot]: Math.max(old, r.score), combo: Math.max(S.rush?.combo || 0, r.longest), day: today(), xp: (S.rush?.day === today() ? S.rush.xp || 0 : 0) + xp };
      r.missed.forEach((it, key) => { const w = S.words[key]; if (w && w.due > today()) w.due = today(); });
      if (r.right) { if (xp) addXp(xp); markActive(); }
    }, { rollback: true });
    refreshStats();
    const isBest = r.score > old, missed = [...r.missed.values()];
    document.body.classList.remove("in-lesson");
    document.body.classList.add("results");
    app.className = "";
    app.innerHTML = `<div class="mi-results rush-end${isBest ? " is-best" : ""}">
      <div class="win">${isBest ? `<div class="medal"><div>${icon("sun")}</div></div><span class="s1">${icon("spark")}</span><span class="s2">${icon("spark")}</span><span class="s3">${icon("spark")}</span>` : ""}
        <small>Word rush${r.calm ? ", no timer" : ""}</small><h1>${isBest ? "New best!" : r.calm ? "Round done" : "Time!"}</h1><p class="rush-total">${r.score}<span class="sr-only"> points</span></p></div>
      <div class="wrap"><div class="statline"><div><strong>${Math.max(old, r.score)}</strong>Best</div><div><strong>${r.longest}</strong>Longest combo</div><div><strong>${r.right}</strong>Right</div></div>
      <p class="text-gloss mi-muted">${xp ? `+${xp} XP` : r.right ? "You have today's XP from Word rush. Play on for fun." : "Get one word right to earn XP."}</p>
      ${newMarks()}
      <button class="gold" id="rush-again">Play again${icon("replay")}</button><button class="wide" id="done">Done</button>
      ${missed.length ? `<div class="mi-card mi-card--rows"><h2 class="text-heading">Words you missed</h2>${missed.map((it) => wordRow(it, it.en)).join("")}</div>` : ""}</div>
      <div class="sr-only" role="status" id="rush-say"></div></div>`;
    document.getElementById("rush-say").textContent = `${isBest ? "New best. " : ""}${r.score} points. Longest combo ${r.longest}.`;
    window.scrollTo(0, 0);
    document.getElementById("rush-again").onclick = () => { startRush(); if (R) beginRush(); };
    document.getElementById("done").onclick = () => go("daily");
    app.focus({ preventScroll: true }); // not on a button: a key pressed as time runs out must not start a new round
  }

  /* ───────────── Sharp ears: which of two near twins was that? ─────────────
     It trains sounds, not meanings, so the words need not have been learned ("show, then ask" does not apply)
     and nothing here touches S.words: no strength, no review dates. */
  // In order of importance. A contrast appears once the course has EARS.need recorded pairs for it.
  const EAR_SETS = [["dots", ["i", "ị"], ["o", "ọ"], ["u", "ụ"]], ["gb", ["b", "gb"]], ["kp", ["p", "kp"]], ["ny", ["n", "ny"]], ["ng", ["n", "ṅ"]],
    ["o-u-dotted", ["ọ", "ụ"]], ["a-o-dotted", ["a", "ọ"]], ["o-u", ["o", "u"]], ["e-i", ["e", "i"]]].map(([id, ...sets]) => ({ id, sets, name: sets.map((x) => x.join(" / ")).join(", ") }));
  const earToks = (ig) => nfc(ig).match(/(?:ch|g[bhw]|k[pw]|n[wy]|sh|\p{L})\p{M}*/giu) || []; // a double letter is one letter
  const isLetter = (it) => it._ctx.les.type === "letters"; // not notLetters: words of reading lessons have recordings too
  let earCache = null;
  // [{ id, name, pairs: [{ id, a, b, at }] }]: confirmed single words (and the vowels alone) that differ only in that contrast. at: the places that differ.
  function earContrasts() {
    if (earCache) return earCache;
    const words = ALL_ITEMS().filter((it) => !it.unsure && !/[^\p{L}\p{M}]/u.test(it.ig) && (!isLetter(it) || /^vowel /.test(it.en)) && audioFor(it) && audioFor(it) === audioExact[nfc(it.ig)]) // not the clip of an alternative answer
      .map((it) => ({ it, t: earToks(it.ig).map(strictKey) }));
    const all = EAR_SETS.map((c) => ({ ...c, pairs: [] }));
    words.forEach((x, i) => words.slice(i + 1).forEach((y) => {
      if (x.t.length !== y.t.length || audioFor(x.it).file === audioFor(y.it).file) return;
      const at = x.t.flatMap((l, k) => l === y.t[k] ? [] : [k]);
      if (!at.length) return; // tone twins
      const c = all.find(({ sets }) => at.every((k) => sets.some((s) => s.includes(x.t[k]) && s.includes(y.t[k]))));
      if (!c) return;
      const swap = c.sets.some((s) => s[1] === x.t[at[0]]); // the plain letter goes first
      c.pairs.push({ id: c.id, a: swap ? y.it : x.it, b: swap ? x.it : y.it, at });
    }));
    return earCache = all.filter((c) => c.pairs.length >= EARS.need);
  }
  // Every contrast gets a turn; one that is often confused gets up to six times the weight.
  function planEars() {
    const cs = earContrasts().map((c) => ({ w: 1 + (S.ears?.weak?.[c.id] || 0), used: 0, left: shuffle(c.pairs) })), out = [];
    while (out.length < EARS.rounds) {
      const c = cs.filter((x) => x.left.length).sort((p, q) => q.w / (q.used + 1) - p.w / (p.used + 1))[0];
      if (!c) break;
      c.used++; out.push(c.left.pop());
    }
    return shuffle(out).map((p) => ({ type: "ears", ...p, ask: pick([p.a, p.b], 1)[0] }));
  }
  const earWord = (it, at) => `<span class="ears-ig mi-ig" lang="ig">${earToks(it.ig).map((l, k) => at.includes(k) ? `<b>${esc(l)}</b>` : esc(l)).join("")}</span>`;
  const earLetter = (it, at) => { const l = strictKey(earToks(it.ig)[at[0]]), p = plain(l); return "letter " + (p === l ? l : p + " with a dot"); }; // for screen readers, which may read both spellings alike
  const earMeaning = (it) => isLetter(it) ? letterHint(it) : it.en;
  // What the Letters tab says about the two sounds. No tip when it says nothing, or when the round already shows it.
  function earTip({ a, b, at }) {
    const ls = [a, b].map((it) => itemIndex[strictKey(earToks(it.ig)[at[0]])]?.item);
    return isLetter(a) || ls.some((l) => !l || l.unsure) ? "" : ls.map((l) => `<b lang="ig">${esc(l.ig)}</b>: ${esc(letterHint(l))}.`).join(" ");
  }
  function startEars() { startRun({ mode: "ears", queue: planEars(), state: {}, heard: [] }); }
  function openEars() {
    const ex = R.queue[R.i], pct = progressPct();
    if (!ex) return finishEars();
    R.state = { answered: false };
    stopAudio();
    app.innerHTML = `<div class="mi-runner">
      <div class="mi-runner-top"><button class="mi-close" id="quit" aria-label="Quit Sharp ears">${ICON.close}</button><div class="mi-pbar" role="progressbar" aria-label="Progress" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><span class="mi-count text-caption">${countText()}</span></div>
      <div class="mi-runner-body"><h1 class="mi-prompt text-title">Which one do you hear?</h1>
        <div class="mi-prompt-word"><button type="button" class="mi-speaker mi-speaker--big" id="ear-play" aria-label="Play the sound">${ICON.speaker}</button></div>
        <p class="ears-say text-body" id="ear-say" role="status"></p>
        <div class="ears-opts" id="ear-opts">${[ex.a, ex.b].map((it, k) => `<button type="button" class="mi-choice" id="ear-${k + 1}" aria-label="${k + 1}: ${esc(it.ig)}, ${esc(earLetter(it, ex.at))}" disabled><span class="mi-choice-key text-caption" aria-hidden="true">${k + 1}</span>${earWord(it, ex.at)}</button>`).join("")}</div></div>
      <div class="mi-sheet" id="foot"><button type="button" class="mi-btn mi-btn--secondary mi-btn--block text-button" id="ear-skip" hidden>Skip this sound</button><button type="button" class="mi-btn mi-btn--secondary mi-btn--block text-button mi-mt-2" id="ear-stop">Can't listen now</button></div></div>`;
    const q = (id) => document.getElementById(id);
    q("quit").onclick = () => backTo();
    q("ear-play").onclick = () => playEars();
    q("ear-1").onclick = () => answerEars(0);
    q("ear-2").onclick = () => answerEars(1);
    q("ear-skip").onclick = () => { R.i++; renderStep(); };
    q("ear-stop").onclick = finishEars; // without sound there is nothing to ask: keep what was answered
    q("ear-play").focus({ preventScroll: true });
    window.scrollTo(0, 0);
    if (S.autoAudio) setTimeout(() => { if (R && R.queue[R.i] === ex && !R.state.heard) playEars(true); }, durBase());
    else q("ear-say").textContent = "Tap the speaker to listen.";
  }
  // Choices open once the clip has started, so nobody has to guess.
  function playEars(auto) {
    const ex = R.queue[R.i], q = (id) => document.getElementById(id);
    const ready = (on) => { R.state.heard = on; q("ear-1").disabled = q("ear-2").disabled = !on; };
    if (R.state.answered) return playClip(audioFor(ex.ask).file, q("ear-play")); // only a replay: the answer buttons are gone
    ready(true); q("ear-say").textContent = "";
    playClip(audioFor(ex.ask).file, q("ear-play"), auto, { paused: stopAudio, failed() {
      if (!R || R.queue[R.i] !== ex || R.state.answered) return;
      ready(false);
      q("ear-say").textContent = auto ? "Tap the speaker to listen." : "This sound did not play. Try again or skip it.";
      if (!auto) q("ear-skip").hidden = false;
    } });
  }
  function answerEars(k) {
    if (R?.mode !== "ears" || !R.state.heard || R.state.answered) return;
    const ex = R.queue[R.i], its = [ex.a, ex.b], ok = its[k] === ex.ask, tip = earTip(ex), foot = document.getElementById("foot");
    R.state.answered = true; R.answered++;
    if (ok) R.correct++;
    R.heard.push({ ex, ok });
    document.getElementById("ear-say").textContent = "Play both and compare.";
    document.getElementById("ear-opts").innerHTML = its.map((it, j) => `<div class="mi-choice${it === ex.ask ? " is-correct" : j === k ? " is-wrong" : ""}">${earWord(it, ex.at)}<span class="text-caption">${esc(earMeaning(it))}</span>${speakerBtn(it, false)}<span class="ears-mark text-label">${it === ex.ask ? ICON.check + "You heard this" : j === k ? ICON.close + "Your answer" : ""}</span></div>`).join("");
    foot.className = "mi-sheet " + (ok ? "mi-sheet--correct" : "mi-sheet--wrong");
    foot.innerHTML = `<p class="mi-sheet-head text-heading"><span class="mi-sheet-mark">${ok ? ICON.check : ICON.close}</span>${ok ? "Correct!" : "Not quite."}<span class="sr-only"> You heard <span lang="ig">${esc(ex.ask.ig)}</span>, ${esc(earLetter(ex.ask, ex.at))}.</span></p>
      ${tip ? `<p class="ears-tip text-caption">${tip}</p>` : ""}<button type="button" class="mi-btn mi-btn--block text-button${ok ? "" : " mi-btn--danger"}" id="cont">Continue</button>`;
    announceSheet(foot);
    const cont = document.getElementById("cont");
    cont.onclick = () => { R.i++; renderStep(); };
    cont.focus({ preventScroll: true });
  }
  function earsKey(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.repeat && e.key === "Enter") return e.preventDefault(); // a held key must not answer and move on
    if (e.repeat || !/^[12]$/.test(e.key)) return;
    e.preventDefault();
    if (R.state.answered) app.querySelectorAll("#ear-opts [data-audio]")[e.key - 1]?.click(); // 1 and 2 now compare the two
    else answerEars(e.key - 1);
  }
  function finishEars() {
    const r = R, missed = r.heard.filter((h) => !h.ok).map((h) => h.ex);
    let xp = 0;
    stopAudio();
    R = null;
    if (!r.answered) return go("letters");
    save(() => {
      const weak = { ...S.ears?.weak }, used = S.ears?.day === today() ? S.ears.xp || 0 : 0;
      r.heard.forEach(({ ex, ok }) => { weak[ex.id] = Math.max(0, Math.min(EARS.weakMax, (weak[ex.id] || 0) + (ok ? -1 : 2))); });
      xp = Math.min(Math.ceil(r.correct / 2), EARS.xpRound, Math.max(0, EARS.xpDay - used));
      S.ears = { weak, day: today(), xp: used + xp };
      if (xp) addXp(xp);
      if (r.correct) markActive();
    }, { rollback: true });
    refreshStats();
    const names = EAR_SETS.filter((c) => missed.some((m) => m.id === c.id)).map((c) => c.name);
    document.body.classList.remove("in-lesson");
    document.body.classList.add("results");
    app.innerHTML = `<div class="mi-results"><div class="win"><small>Sharp ears</small><h1>Round done</h1><p class="rush-total">${r.correct}/${r.answered}<span class="sr-only"> right</span></p></div>
      <div class="wrap"><p class="text-gloss mi-muted">${xp ? `+${xp} XP` : r.correct ? "You have today's XP from Sharp ears. Play on for practice." : "Get one right to earn XP."}</p>
      ${names.length ? `<p class="text-body">Tricky for you: <span lang="ig">${esc(names.join("; "))}</span>. You will hear these more often.</p>` : ""}
      <button class="gold" id="ears-again">Play again${icon("replay")}</button><button class="wide" id="done">Done</button>
      ${missed.length ? `<div class="mi-card mi-card--rows"><h2 class="text-heading">Pairs you missed</h2>${missed.map((m) => wordRow(m.a, earMeaning(m.a)) + wordRow(m.b, earMeaning(m.b))).join("")}</div>` : ""}</div></div>`;
    window.scrollTo(0, 0);
    document.getElementById("ears-again").onclick = startEars;
    document.getElementById("done").onclick = () => go("letters");
    app.focus({ preventScroll: true });
  }

  // How well an item matches what was typed: 0 exact, 1 starts with, 2 contains, -1 not at all. Dots and tones are optional.
  function wordRank(query) {
    const k = looseKey(query), e = query.trim().normalize("NFC").toLowerCase();
    return (it) => {
      const ig = looseKey(it.ig), en = it.en.toLowerCase(), parts = en.split(/[\/;,()]/).map((s) => s.trim());
      if ((k && ig === k) || en === e || parts.includes(e)) return 0;
      if ((k && ig.startsWith(k)) || parts.some((s) => s.startsWith(e))) return 1;
      return (k && ig.includes(k)) || en.includes(e) ? 2 : -1;
    };
  }
  // Up to 3 story lines or sentences (3 words or more) that use the word as whole words (dots count, tones do not). Confirmed and short first.
  function examplesFor(ig, pool) {
    const word = toksOf(ig), seen = new Set([word.join(" ")]);
    if (!word.length) return [];
    return pool.filter((x) => {
      const t = toksOf(x.ig), k = t.join(" ");
      if (seen.has(k) || (!x.story && t.length < 3) || !` ${k} `.includes(` ${word.join(" ")} `)) return false;
      seen.add(k);
      return true;
    }).sort((a, b) => !!a.unsure - !!b.unsure || toksOf(a.ig).length - toksOf(b.ig).length).slice(0, 3);
  }
  function examplePool() {
    const story = Object.entries(DLG()).flatMap(([unitId]) => dialoguesFor(unitId).flatMap((d) => d.lines.map((l) => {
      const item = itemForIg(l.ig, unitId);
      return { ig: l.ig, en: l.en, story: d.title, unsure: item ? item.unsure : d.flag };
    })));
    return story.concat(ALL_ITEMS());
  }
  function reviewText(key) {
    const w = S.words[key];
    if (!w) return "Not learned yet.";
    if (w.seen === 0) return "Seen on a card, not practised yet.";
    const days = w.due ? Math.round((Date.parse(w.due) - Date.parse(today())) / 864e5) : 0;
    return `Strength ${w.s} of 5. ${days <= 0 ? "Due for review today." : days === 1 ? "Next review tomorrow." : `Next review in ${days} days.`}`;
  }
  // Word detail: the same sheet slot as a path node, so Back, Escape, Tab trapping and focus return already work.
  function openWord(key, trigger, onStar) {
    closeSheet(true);
    const { item: it, lesson: les } = itemIndex[key];
    const said = S.family?.[it.ig], theirs = said?.v === "diff" && famOn() && famClips.has(it.ig);
    const ex = les.type === "letters" ? [] : examplesFor(it.ig, examplePool()); // a single letter is not a word in a sentence
    const el = document.createElement("div");
    el.className = "mi-pop";
    el.innerHTML = `<div class="mi-pop-scrim" data-close></div><div class="mi-pop-card" role="dialog" aria-modal="true" aria-labelledby="pop-t">
      <div class="grip"></div>
      <button class="mi-close mi-pop-x" data-close aria-label="Close">${ICON.close}</button>
      ${picHtml(it, "mi-pic--sm")}<h2 class="text-title mi-ig" id="pop-t">${esc(it.ig)}</h2>
      <div class="mi-meaning-row"><p class="text-gloss">${esc(it.en)}</p>${voiceBtn(it, false)}</div>
      ${said?.v === "diff" && (said.alt || theirs) ? `<div class="mi-meaning-row"><p class="text-gloss">Your family says${said.alt ? `: <span class="mi-ig mi-ig-em" lang="ig">${esc(said.alt)}</span>` : " it like this"}</p>${theirs ? famBtn(it.ig, "Play how your family says it") : ""}</div>` : ""}
      ${it.note ? `<p class="text-caption">${esc(it.note)}</p>` : ""}
      ${it.unsure ? `<p class="text-caption">${flagHtml(true)} Still being checked with a native speaker.</p>` : ""}
      <p class="text-caption mi-muted">${esc(reviewText(key))}</p>
      <button type="button" class="mi-chip text-caption" id="star" aria-pressed="${isStarred(key)}">${ICON.star}Star this word</button>
      ${ex.length ? `<h3 class="text-label mi-muted">Examples</h3>${ex.map((x) => `<div class="mi-pat-ex mi-meaning-row mi-mt-2"><p><span class="mi-ig text-option">${esc(x.ig)}</span>${x.unsure ? " " + flagHtml(false) : ""}<br><span class="text-caption mi-muted">${esc(x.en)}${x.story ? ` · Story: ${esc(x.story)}` : ""}</span></p>${audioFor(x) || famPlays(x) ? voiceBtn(x, false) : ""}</div>`).join("")}` : ""}</div>`;
    document.body.appendChild(el);
    sheetEl = el; sheetTrigger = trigger;
    el.querySelectorAll("[data-close]").forEach((b) => b.onclick = () => closeSheet());
    const star = el.querySelector("#star");
    star.onclick = () => { setStar(key, star.getAttribute("aria-pressed") !== "true"); star.setAttribute("aria-pressed", isStarred(key)); onStar(key); };
    el.querySelector(".mi-pop-x").focus();
  }

  const WORD_PAGE = 60;
  let wordFilter = null, wordQuery = "", wordShown = WORD_PAGE; // wordFilter null: no chip tapped yet
  function viewWords() {
    const learnedSet = new Set(learnedWords().map((x) => x.it._key));
    const rows = [];
    C.sections.filter((sec) => !sec.reference).forEach((sec) => sec.lessons.forEach((les) => les.items.concat((les._sent || []).filter((it) => learnedSet.has(it._key) || isStarred(it._key))).forEach((it) => rows.push({ it, sec, les }))));
    // Until a chip is tapped: Learned once there is something in it, but a search covers every word.
    const active = () => wordFilter || (!wordQuery.trim() && rows.some(({ it }) => learnedSet.has(it._key)) ? "learned" : "all");
    const matches = () => {
      const f = active(), list = rows.filter(({ it }) => {
        if (f === "learned") return learnedSet.has(it._key);
        if (f === "weak") return learnedSet.has(it._key) && (S.words[it._key]?.s ?? 0) <= 2;
        if (f === "starred") return isStarred(it._key);
        return f !== "unsure" || !!it.unsure;
      });
      if (!wordQuery.trim()) return list;
      const rank = wordRank(wordQuery);
      return list.map((row) => ({ row, r: rank(row.it) })).filter((x) => x.r >= 0).sort((a, b) => a.r - b.r).map((x) => x.row);
    };
    const nLearned = rows.filter(({ it }) => learnedSet.has(it._key)).length;
    const nWeak = rows.filter(({ it, les }) => learnedSet.has(it._key) && (S.words[it._key]?.s ?? 0) <= 2).length;
    const nUnsure = rows.filter(({ it }) => it.unsure).length;
    const chip = (id, label) => `<button class="mi-chip text-caption" aria-pressed="${active() === id}" data-f="${id}">${label}</button>`;
    app.innerHTML = `<h1 class="text-title">Words</h1>
      <button class="mi-link text-button" data-route="phrasebook">${ICON.chat}Phrasebook: what to say with family</button>
      <div class="mi-stat-tiles">
        <div class="mi-stat-tile mi-stat-tile--acc"><b class="text-heading">${nLearned}</b><span class="text-caption mi-muted">Learned</span></div>
        <div class="mi-stat-tile"><b class="text-heading">${nWeak}</b><span class="text-caption mi-muted">Weak</span></div>
      </div>
      <div class="mi-words-tools">
        <div class="mi-search-wrap">${ICON.search}<input class="mi-search mi-ig text-body" type="search" id="q" placeholder="Search Igbo or English…" aria-label="Search words" value="${esc(wordQuery)}" autocomplete="off" spellcheck="false"></div>
        <div class="mi-chips" role="group" aria-label="Filter words">${chip("all", "All")}${chip("learned", "Learned")}${chip("weak", "Weak")}${chip("starred", "Starred")}${chip("unsure", `⚑ Being checked (${nUnsure})`)}</div>
        <p class="text-caption mi-muted" id="word-count" role="status"></p>
      </div>
      <div class="mi-card mi-card--rows" id="word-list"></div>`;
    const q = document.getElementById("q"), box = document.getElementById("word-list");
    const rowHtml = ({ it, sec }) => wordRow(it, `${it.en} · ${sec.title}`, S.words[it._key]?.s ?? 0, true);
    // Only the list and count are redrawn, so the search box keeps its focus and cursor.
    const draw = () => {
      app.querySelectorAll(".mi-chip").forEach((b) => b.setAttribute("aria-pressed", b.dataset.f === active()));
      const found = matches(), more = found.length - wordShown;
      document.getElementById("word-count").textContent = `${plural(found.length, "item")} · green speaker plays a native speaker here, grey opens Nkọwa okwu`;
      const none = wordQuery.trim() ? `No word matches “${wordQuery.trim()}”${active() === "all" ? "" : " in this filter"}.` : active() === "starred" ? "No starred words yet. Open a word and tap “Star this word”." : "Nothing here yet.";
      box.innerHTML = (active() === "starred" && starredWords().length ? `<button type="button" class="mi-btn mi-btn--block text-button" id="practise-starred">Practise my words</button>` : "") + (found.slice(0, wordShown).map(rowHtml).join("") + (more > 0 ? `<button type="button" class="mi-btn mi-btn--secondary mi-btn--block text-button mi-mt-2" id="word-more">Show more (${more} left)</button>` : "") || `<p class="text-body mi-muted">${esc(none)}</p>`);
    };
    draw();
    const rowOf = (key) => [...box.querySelectorAll("[data-word]")].find((b) => b.dataset.word === key);
    // The list behind the open word is redrawn, so closing the word needs a button that still exists to give focus back to.
    const onStar = (key) => { draw(); sheetTrigger = rowOf(key) || app.querySelector('.mi-chip[data-f="starred"]'); };
    q.oninput = () => { wordQuery = q.value; wordShown = WORD_PAGE; draw(); };
    box.onclick = (e) => {
      const word = e.target.closest("[data-word]");
      if (word) {
        remember();
        history.pushState({ ...history.state, sheet: "word:" + word.dataset.word }, "");
        openWord(word.dataset.word, word, onStar);
      } else if (e.target.closest("#practise-starred")) {
        startRound("starred");
      } else if (e.target.closest("#word-more")) {
        const first = wordShown;
        wordShown += WORD_PAGE; draw();
        box.querySelectorAll("[data-word]")[first]?.focus();
      }
    };
    app.querySelectorAll(".mi-chip").forEach((b) => b.onclick = () => { wordFilter = b.dataset.f; wordShown = WORD_PAGE; viewWords(); const n = app.querySelector(`.mi-chip[data-f="${wordFilter}"]`); if (n) n.focus(); });
    const open = String(history.state?.sheet || ""); // Forward or reload onto an open word
    if (open.startsWith("word:") && itemIndex[open.slice(5)]) openWord(open.slice(5), rowOf(open.slice(5)) || q, onStar);
  }

  /* ───────────── all recordings on the phone, for use with no internet ───────────── */
  // Fetching a clip through the page makes sw.js keep it, so the cache itself says where to carry on. Saved progress is not involved.
  const AUDIO_CACHE = "mmuta-igbo-audio-2"; // the same name as in sw.js (checked in tools/selftest.js)
  const CLIP_MB = 34;
  const clipFiles = [...new Set(Object.values(AUDIO).map((a) => a && a.file).filter(Boolean))];
  const clipPath = (f) => new URL(f, document.baseURI).pathname;
  const offline = { run: null, saved: 0, msg: "", said: "" };
  async function unsavedClips(cache) {
    const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
    return clipFiles.filter((f) => !have.has(clipPath(f)));
  }
  // At most 4 at a time. A network or storage error ends the run and is returned; a missing file is passed over.
  async function saveClips(files, cache, signal, tick) {
    let next = 0, broke = null;
    await Promise.all([1, 2, 3, 4].map(async () => {
      while (next < files.length && !broke && !signal.aborted) {
        const f = files[next++];
        try {
          const res = await fetch(f, { signal });
          if (!res.ok) continue;
          if (/html/.test(res.headers.get("content-type"))) { await cache.delete(clipPath(f)); throw new Error("not a recording"); } // a Wi-Fi sign-in page
          if (!(await cache.match(clipPath(f)))) throw new Error("not kept");
          tick();
        } catch (e) { broke = e; }
      }
    }));
    return broke;
  }
  if (window.__mmutaDebug) Object.assign(window.__mmutaDebug, { clipFiles, unsavedClips, saveClips, AUDIO_CACHE, CLIP_MB });
  function offlinePaint() {
    const btn = document.getElementById("offline-btn"); if (!btn) return;
    const count = document.getElementById("offline-count"), say = document.getElementById("offline-say"), total = clipFiles.length, done = offline.saved === total;
    count.textContent = done ? "All recordings are saved on this phone" : offline.saved || offline.run ? `Saved ${offline.saved} of ${total}` : "";
    document.getElementById("offline-msg").textContent = offline.msg;
    if (done && document.activeElement === btn) count.focus();
    btn.hidden = done;
    btn.textContent = offline.run ? "Stop" : offline.saved ? "Save the rest" : "Save all recordings";
    if (say.textContent !== offline.said) say.textContent = offline.said; // spoken at the start, each quarter and the end only
  }
  async function offlineCheck() {
    try { if (!offline.run) offline.saved = clipFiles.length - (await unsavedClips(await caches.open(AUDIO_CACHE))).length; } catch (e) { /* storage blocked */ }
    offlinePaint();
  }
  async function offlineToggle() {
    if (offline.run) return offline.run.abort();
    if (!navigator.serviceWorker.controller) { offline.msg = offline.said = "Not ready yet. Close the app, open it again, then try."; return offlinePaint(); }
    const run = offline.run = new AbortController(), total = clipFiles.length;
    offline.msg = ""; offline.said = "Saving recordings."; offlinePaint();
    let broke;
    try {
      const cache = await caches.open(AUDIO_CACHE), todo = await unsavedClips(cache);
      offline.saved = total - todo.length;
      let quarter = Math.floor((offline.saved * 4) / total);
      broke = await saveClips(todo, cache, run.signal, () => {
        offline.saved++;
        const q = Math.floor((offline.saved * 4) / total);
        if (q > quarter && q < 4) { quarter = q; offline.said = `Saved ${offline.saved} of ${total}`; }
        offlinePaint();
      });
    } catch (e) { broke = e; }
    offline.run = null;
    offline.msg = offline.saved === total ? "" : run.signal.aborted ? "Stopped. What is saved is kept."
      : !broke ? "Some recordings could not be saved. Try again later."
      : navigator.onLine === false ? "Stopped: you are offline. What is saved is kept." : "Stopped. Check your internet and free space. What is saved is kept.";
    offline.said = offline.msg || "All recordings are saved on this phone";
    offlinePaint();
  }
  const offlineCard = () => !(navigator.serviceWorker && window.caches) ? "" : `<div class="mi-card"><h2 class="text-heading">${ICON.speaker}Use it without internet</h2>
        <p class="text-gloss">Lessons already work offline. Save all ${clipFiles.length} recordings (about ${CLIP_MB} MB) so they play offline too. Saving carries on while the app is open.</p>
        ${navigator.connection?.saveData ? `<p class="text-caption mi-muted">Data saver is on. Saving uses about ${CLIP_MB} MB of data.</p>` : ""}
        <p class="text-body" id="offline-count" tabindex="-1"></p><p class="text-caption mi-muted" id="offline-msg"></p>
        <button type="button" class="mi-btn mi-btn--secondary mi-btn--block text-button" id="offline-btn">Save all recordings</button>
        <div class="sr-only" role="status" id="offline-say"></div></div>`;

  function viewMore() {
    const days = []; for (let i = 13; i >= 0; i--) days.push(addDays(today(), -i));
    const max = Math.max(S.goal, ...days.map((d) => S.xpByDay[d] || 0));
    const words = Object.values(itemIndex).filter((v) => !v.section.reference), learned = learnedWords().length, total = words.length;
    const unsure = Object.values(itemIndex).filter((v) => v.item.unsure).length;
    const clips = Object.entries(AUDIO).sort((a, b) => a[0].localeCompare(b[0]));
    let backup = null; try { backup = localStorage.getItem(BACKUP_KEY); } catch (e) { /* storage blocked */ }
    const backupData = parseState(backup);
    app.innerHTML = `<h1 class="text-title">More</h1>
      <div class="mi-card"><h2 class="text-heading">${ICON.chat}Phrasebook</h2><p class="text-gloss">Ready phrases for being with family, to say, hear or show.</p>
        <button class="mi-btn mi-btn--block text-button" data-route="phrasebook">Open the phrasebook</button>
        <button class="mi-link text-button" data-route="stories">${ICON.chat}Stories: every conversation</button></div>
      <div class="mi-card"><h2 class="text-heading">Your progress</h2>
        <p class="text-body">${S.xp} XP · ${liveStreak()}-day streak · ${Object.keys(S.completed).length}/${allLessons.length} lessons · ${learned}/${total} words</p>
        ${barChart(days.map((d) => ({ pct: ((S.xpByDay[d] || 0) / max) * 100, title: `${d}: ${S.xpByDay[d] || 0} XP`, tick: d.slice(8) })), "XP earned per day, last 14 days")}
        <button class="mi-btn mi-btn--secondary mi-btn--block text-button mi-mt-3" data-route="journey">Your journey</button>
        <div class="mi-field"><label class="text-body" for="goal">Daily XP goal</label>
          <span class="mi-select-wrap"><select class="mi-select text-body" id="goal">${[...new Set([10, 20, 30, 50, 80, S.goal])].sort((a, b) => a - b).map((g) => `<option value="${g}" ${g === S.goal ? "selected" : ""}>${g} XP</option>`).join("")}</select></span></div>
        <button class="mi-btn mi-btn--secondary mi-btn--block text-button" data-route="welcome">Change my level</button>
      </div>
      <div class="mi-card"><h2 class="text-heading">${ICON.chat}Family check</h2>
        <p class="text-body">Ask a relative who speaks Igbo to check words and record how they say them.</p>
        ${famSwitch()}
        <button class="mi-btn mi-btn--secondary mi-btn--block text-button" data-route="family">Open family check</button></div>
      <div class="mi-card"><h2 class="text-heading">${ICON.mic}Speaking</h2>
        <label class="mi-toggle text-body">Include speaking exercises in lessons and the daily test<input type="checkbox" role="switch" id="speak-on" ${S.speakOn ? "checked" : ""}></label>
        <p class="text-caption mi-muted">You'll record yourself, play it back, and compare with a native speaker. ${S.speakAuto ? "If your browser can recognise Igbo speech, it also checks you automatically." : "Automatic checking isn't available in this browser, so you grade yourself."}</p>
        ${S.speakAuto ? "" : `<button class="mi-link text-button" id="speak-retry">Try automatic checking again</button>`}</div>
      <div class="mi-card"><h2 class="text-heading">${ICON.speaker}Sound</h2>
        <label class="mi-toggle text-body">Sound effects / auto-play audio<input type="checkbox" role="switch" id="auto-audio" ${S.autoAudio ? "checked" : ""}></label>
        <p class="text-caption mi-muted">Plays the native-speaker recording automatically on new words and speaking exercises ("hear it first"). You can always tap the speaker to play it yourself.
        ${words.filter((v) => audioFor(v.item)).length} of ${total} words have in-app audio; the rest link to Nkọwa okwu.</p></div>
      ${offlineCard()}
      <div class="mi-card"><h2 class="text-heading">About the curriculum</h2>
        <p class="text-body">Version <b>${esc(C.version)}</b>, updated ${esc(C.updated)}. ${allLessons.length} lessons across ${C.sections.length} sections.</p>
        <p class="text-gloss">${flagHtml(false)} <b>${unsure}</b> words/phrases are flagged as <i>being checked</i> with a native speaker — see <code>QUESTIONS-FOR-PARENT.md</code>. They're still taught, but double-check them.</p>
        <p class="text-gloss">Standard Igbo is used (based on the Owerri/Umuahia dialects). Your family's dialect may differ — that's normal!</p>
        ${C.changelog ? `<details><summary>What's new</summary><div>${C.changelog.slice(0, 5).map((c) => `<h3 class="text-label mi-muted">${esc(c.date)} · v${esc(c.version)}</h3><ul class="mi-list text-gloss">${c.changes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`).join("")}</div></details>` : ""}
      </div>
      <div class="mi-card"><h2 class="text-heading">Free sources used</h2><ul class="mi-list text-gloss">${C.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a> — <span class="mi-muted">${esc(s.note)}</span></li>`).join("")}<li>Word pictures — <span class="mi-muted">made for this app with an AI image generator</span></li></ul></div>
      <div class="mi-card" id="audio-credits"><h2 class="text-heading">Audio credits</h2>
        <p class="text-gloss">Native-speaker recordings come from <a href="https://lingualibre.org" target="_blank" rel="noopener">Lingua Libre</a>, a Wikimedia project where volunteers record words in their language, via <a href="https://commons.wikimedia.org/wiki/Category:Lingua_Libre_pronunciation-ibo" target="_blank" rel="noopener">Wikimedia Commons</a>. Each clip is free to reuse under the licence shown. Daalụ to every speaker!</p>
        <p class="text-gloss">More recordings come from the <a href="https://huggingface.co/datasets/nkowaokwu/ibo-dict" target="_blank" rel="noopener">Nkọwa okwu / IgboAPI dataset</a> by Nkọwa okwu and the IgboAPI contributors, used under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Clips were selected to match the words in this app and renamed (a few were converted to MP3). The volume of most clips from both sources was also evened out; each adjusted clip keeps the licence shown.</p>
        ${clips.length ? `<details><summary>${clips.length} clips by ${new Set(clips.map(([, a]) => a.author)).size} speaker(s) / source(s) — show all</summary>
        <ul class="mi-list text-caption mi-credits">${clips.map(([w, a]) => `<li><b class="mi-ig">${esc(w)}</b> — ${esc(a.author)} · ${esc(a.license)} · <a href="${esc(a.source)}" target="_blank" rel="noopener">${/huggingface\.co/.test(a.source || "") ? "Nkọwa okwu dataset" : /wikimedia\.org/.test(a.source || "") ? "Wikimedia Commons" : "source"}</a></li>`).join("")}</ul></details>` : `<p class="text-caption mi-muted">No audio files loaded.</p>`}</div>
      <div class="mi-card"><h2 class="text-heading">Install on your phone</h2>
        ${isStandalone() ? `<p class="text-gloss">You're using the installed app. It works offline too.</p>`
          : installPrompt ? `<p class="text-gloss">Add Mmụta Igbo to your home screen — it opens like an app and works offline.</p><p><button class="mi-btn mi-btn--small text-button" id="install">Install app</button></p>`
          : `<ul class="mi-list text-gloss"><li><b>iPhone/iPad:</b> open this page in Safari → tap Share → <i>Add to Home Screen</i>.</li><li><b>Android:</b> in Chrome tap ⋮ → <i>Install app</i> (or <i>Add to Home screen</i>).</li></ul>`}
        <p class="text-caption mi-muted mi-mt-3">Progress is saved separately on each device/browser. Use <b>Export</b> / <b>Import</b> below to move it.</p></div>
      <div class="mi-card mi-backup"><h2 class="text-heading">Backup</h2><p class="text-caption mi-muted">Progress is saved in this browser only. Export a backup to move it to another device.</p>
        <div class="mi-btnrow">
          <button class="mi-btn mi-btn--secondary mi-btn--small text-button" id="export">Export</button>
          <button class="mi-btn mi-btn--secondary mi-btn--small text-button" id="import">Import</button>
          ${backupData ? `<button class="mi-btn mi-btn--secondary mi-btn--small text-button" id="restore">Restore backup</button>` : ""}
        </div>
        ${backupData ? `<p class="text-caption mi-muted">Importing or restoring first saves your current progress as a backup copy in this browser.</p>` : ""}
        <button class="mi-btn mi-btn--danger mi-btn--small mi-btn--block text-button" id="reset">Reset everything</button>
        <input type="file" id="file" accept="application/json" hidden></div>`;
    document.getElementById("goal").onchange = (e) => {
      const v = +e.target.value;
      if (save(() => { S.goal = v; }, { rollback: true })) { refreshStats(); toast("Goal saved"); }
      else e.target.value = String(S.goal);
    };
    document.getElementById("speak-on").onchange = (e) => {
      const v = e.target.checked;
      if (save(() => { S.speakOn = v; }, { rollback: true })) { refreshStats(); toast(S.speakOn ? "Speaking on" : "Speaking off"); }
      else e.target.checked = S.speakOn;
    };
    document.getElementById("auto-audio").onchange = (e) => {
      const v = e.target.checked;
      if (save(() => { S.autoAudio = v; }, { rollback: true })) { refreshStats(); toast(S.autoAudio ? "Auto-play on" : "Auto-play off"); }
      else e.target.checked = S.autoAudio;
    };
    bindFamSwitch();
    const ob = document.getElementById("offline-btn"); if (ob) { ob.onclick = offlineToggle; offlineCheck(); }
    const sr = document.getElementById("speak-retry"); if (sr) sr.onclick = () => { if (save(() => { S.speakAuto = true; }, { rollback: true })) { refreshStats(); viewMore(); } };
    const ib = document.getElementById("install");
    if (ib) ib.onclick = async () => {
      const p = installPrompt; installPrompt = null;
      try { p.prompt(); const r = await p.userChoice; if (r && r.outcome === "accepted") toast("Installing…"); } catch (e) { /* prompt unavailable */ }
      viewMore();
    };
    document.getElementById("export").onclick = () => {
      const blob = new Blob([JSON.stringify(S, null, 2)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `mmuta-igbo-progress-${today()}.json`; a.click();
    };
    const file = document.getElementById("file");
    document.getElementById("import").onclick = () => file.click();
    // Replace the whole state after an in-page confirmation. The current progress goes to BACKUP_KEY first
    // (so a restore can itself be undone); if that copy or the new state can't be written, nothing is replaced.
    const askReplace = (d, title, okLabel) => {
      syncFromStorage();
      confirmBox(title,
        `You have ${S.xp} XP and ${plural(Object.keys(S.completed).length, "lesson")} done. The replacement has ${d.xp} XP and ${Object.keys(d.completed).length}. Your current progress is kept as a backup copy first.`, okLabel, async () => {
          await famLoad().catch(() => {}); // famKeep needs the clips another tab has recorded
          syncFromStorage();
          let prevBackup = null; try { prevBackup = localStorage.getItem(BACKUP_KEY); } catch (e) {}
          try { localStorage.setItem(BACKUP_KEY, JSON.stringify(S)); } catch (e) { return toast("Couldn't keep a backup copy, so nothing was changed."); }
          if (!save(() => { S = Object.assign(defaults(), famKeep(d)); migrateState(); }, { replace: true, rollback: true })) {
            try { if (prevBackup === null) localStorage.removeItem(BACKUP_KEY); else localStorage.setItem(BACKUP_KEY, prevBackup); } catch (e) {}
            refreshStats(); viewMore();
            return;
          }
          refreshStats(); toast("Progress replaced"); viewMore();
        });
    };
    file.onchange = async () => {
      let d; try { d = JSON.parse(await file.files[0].text()); } catch (e) { /* not JSON */ }
      file.value = "";
      if (!okState(d)) return toast("That file isn't a valid backup. Nothing was changed.");
      askReplace(d, "Replace your progress with this file?", "Replace");
    };
    const rb = document.getElementById("restore");
    if (rb) rb.onclick = () => {
      let raw = backup; try { raw = localStorage.getItem(BACKUP_KEY); } catch (e) {}
      const d = parseState(raw);
      if (!d) return toast("The backup copy can't be used.");
      askReplace(d, "Restore the backup copy?", "Restore");
    };
    document.getElementById("reset").onclick = async () => {
      if (confirm("Delete ALL progress? This cannot be undone. Family recordings on this device stay, with the answers given for them. You can delete them in Family check.")) {
        await famLoad().catch(() => {}); // clips another tab has recorded
        if (save(() => { S = famKeep(defaults()); }, { replace: true, rollback: true })) { refreshStats(); go("home"); }
      }
    };
  }

  /* ───────────── family check: a relative says whether each word is right, and can record it ─────────────
     Answers: S.family[ig] = { v: "yes"|"diff"|"unsure", alt?, date }; S.familyAt[mode] = the word on screen when they stopped.
     Recordings: IndexedDB on this device only. Nothing here changes a lesson or clears a ⚑: a person reviews the answers. */
  const FAM_V = { yes: "That's right", diff: "We say it differently", unsure: "Not sure" };
  const FAM_LISTS = { unsure: "Words being checked", audio: "Words with no recording", mission: "This week's phrase" }; // mission opens from Say it for real only
  let fam = null, famClips = new Set(), famStore = true, famNote = ""; // fam: { mode, list, i, stopMic, leave } while a word is open; famNote: said once on the way back to the lists
  // Words from the learner's current, earlier and already started units first, then the rest, in course order.
  function famList(mode) {
    if (mode === "mission") return [itemIndex[S.mission?.ig]?.item].filter(Boolean);
    const next = nextSkill(), at = next ? path.indexOf(next.sec) : path.length;
    const secs = [...path, ...C.sections.filter((s) => !path.includes(s))];
    const later = (s) => path.indexOf(s) > at && !s.lessons.some((l) => learnedOf(l).length);
    return [...secs.filter((s) => !later(s)), ...secs.filter(later)].flatMap((s) => s.lessons.flatMap((l) => l.items))
      .filter((it) => mode === "audio" ? !audioFor(it) : it.unsure);
  }
  const famHandled = (mode, it) => mode === "audio" ? famClips.has(it.ig) : !!S.family?.[it.ig];
  // Resolves only once the transaction is on disk, so a full device is reported and the old clip stays.
  const famDb = (mode, fn) => new Promise((res, rej) => {
    const q = indexedDB.open("mmuta-igbo-family", 1);
    q.onupgradeneeded = () => q.result.createObjectStore("clips");
    q.onerror = () => rej(q.error);
    q.onsuccess = () => {
      const db = q.result;
      try {
        const t = db.transaction("clips", mode), r = fn(t.objectStore("clips"));
        t.oncomplete = () => { db.close(); res(r.result); };
        t.onabort = () => { db.close(); rej(t.error); };
      } catch (e) { db.close(); rej(e); }
    };
  });
  const famLoad = () => famDb("readonly", (s) => s.getAllKeys()).then((keys) => { famClips = new Set(keys); });
  // Resetting or replacing progress leaves the clips, so their verdicts stay too: without "We say it differently" a clip would play as the taught word.
  function famKeep(d) {
    const kept = Object.entries(S.family || {}).filter(([ig]) => famClips.has(ig));
    return kept.length ? { ...d, family: { ...d.family, ...Object.fromEntries(kept) } } : d;
  }
  const famSwitch = () => `<label class="mi-toggle text-body">Family voices<input type="checkbox" role="switch" id="fam-voice" aria-describedby="fam-voice-note" ${famOn() ? "checked" : ""} ${famClips.size ? "" : "disabled"}></label>
        <p class="text-caption mi-muted" id="fam-voice-note">${famClips.size ? "Plays your family's recordings on cards, answers, word lists and the phrasebook. Questions keep the app's own recordings." : "Record a word in Family check to hear your family here."}</p>`;
  function bindFamSwitch() {
    const box = document.getElementById("fam-voice");
    if (box) box.onchange = () => {
      const v = box.checked;
      if (save(() => { S.famVoice = v; }, { rollback: true })) toast(v ? "Family voices on" : "Family voices off");
      else box.checked = famOn();
    };
  }
  // Rows for QUESTIONS-FOR-PARENT.md. Markdown signs and line breaks in an answer must not break the table.
  function famText(answers, clips) {
    const cell = (s) => String(s ?? "").replace(/\s+/g, " ").trim().replace(/[\\`*_[\]<>|]/g, "\\$&");
    const said = (ig, a) => a.alt || (clips.has(ig) ? "(recorded)" : "");
    return ["| Igbo in the app | English in the app | Verdict | Their version |", "|---|---|---|---|",
      ...Object.entries(answers).map(([ig, a]) => `| ${[ig, itemIndex[ig]?.item.en, FAM_V[a.v], said(ig, a)].map(cell).join(" | ")} |`)].join("\n");
  }
  // The number keeps àkwá and ákwà apart once their marks are gone; the English says which is which.
  function famFile(n, ig, type) {
    const slug = (s) => plain(s).replace(/[^a-z]+/g, "-").slice(0, 40).replace(/^-|-$/g, "");
    const ext = /mp4|aac/.test(type) ? "m4a" : /ogg/.test(type) ? "ogg" : "webm";
    return [String(n).padStart(3, "0"), slug(ig), slug(itemIndex[ig]?.item.en ?? "")].filter(Boolean).join("-") + "." + ext;
  }
  // An open word has its own history entry (state.fam = the list), so Back returns to the lists and a reload to the word.
  function famOpen(mode) {
    const l = famList(mode), at = l.findIndex((it) => it.ig === S.familyAt?.[mode]);
    famWord(mode, l, at >= 0 ? at : Math.max(0, l.findIndex((it) => !famHandled(mode, it))));
  }
  function viewFamily() {
    const mode = history.state?.fam, note = famNote;
    famNote = "";
    if (Object.hasOwn(FAM_LISTS, mode) && famList(mode).length) famOpen(mode); else famIntro(note);
    famLoad().then(() => { famStore = true; }, () => { famStore = false; })
      .then(() => { if (!fam && document.getElementById("fam-intro")) famIntro(note); });
  }
  function famIntro(note) {
    fam = null;
    document.body.classList.remove("in-lesson");
    const answers = S.family || {}, n = Object.keys(answers).length;
    const list = (mode) => {
      const l = famList(mode), done = l.filter((it) => famHandled(mode, it)).length;
      return `<button class="mi-choice text-option mi-mt-3" data-fam="${mode}"><span class="mi-choice-text">${FAM_LISTS[mode]}<br><span class="text-caption mi-muted">${done} of ${l.length} ${mode === "audio" ? "recorded" : "answered"}</span></span></button>`;
    };
    app.innerHTML = `<button class="mi-link text-button" id="back">${ICON.back}Back</button>
      <h1 class="text-title" id="fam-intro">Family check</h1>
      ${note ? `<p class="mi-inset text-body" role="status">${esc(note)}</p>` : ""}
      <div class="mi-card"><p class="text-body">Hand the phone to someone in your family who speaks Igbo. They see one word at a time and say if it is right.</p>
        <p class="text-gloss">Stop whenever you like. It carries on from the same word next time.</p>
        ${list("unsure")}${list("audio")}</div>
      ${famClips.size ? `<div class="mi-card"><h2 class="text-heading">${ICON.speaker}Hear them in the app</h2>${famSwitch()}</div>` : ""}
      <div class="mi-card"><h2 class="text-heading">Send the answers on</h2>
        <p class="text-gloss">Answers do not change the lessons by themselves. Someone reads them first.</p>
        <button class="mi-btn mi-btn--block text-button" id="fam-share" ${n ? "" : "disabled"}>Share answers (${n})</button>
        <button class="mi-btn mi-btn--secondary mi-btn--block text-button mi-mt-3" id="fam-export" ${famClips.size ? "" : "disabled"}>Export recordings (${famClips.size})</button>
        <div id="fam-out"></div></div>
      <div class="mi-card"><h2 class="text-heading">${ICON.lock}Private</h2>
        <p class="text-gloss">${famStore ? "Recordings stay in this browser on this device. They are never uploaded and are not in your progress backup, so export them to keep a copy." : "This browser can't keep recordings here. Answers still work."}</p>
        <p class="text-gloss">Answers are saved with your progress. They leave this device only if you share them or export a backup.</p>
        ${famClips.size ? `<button class="mi-btn mi-btn--danger mi-btn--small mi-btn--block text-button" id="fam-clear">Delete family recordings</button>` : ""}</div>`;
    bindFamSwitch();
    const clear = document.getElementById("fam-clear");
    if (clear) clear.onclick = () => confirmBox("Delete family recordings?", `This deletes every family recording on this device (${famClips.size}). They can't be brought back, so export them first to keep a copy. Answers stay.`, "Delete recordings", async () => {
      try { await famDb("readwrite", (s) => s.clear()); } catch (e) { return toast("The recordings could not be deleted. Try again."); }
      famClips.clear(); stopAudio();
      if (!fam && document.getElementById("fam-intro")) { famIntro("Family recordings deleted."); app.focus({ preventScroll: true }); }
    });
    document.getElementById("back").onclick = () => backTo("more");
    app.querySelectorAll("[data-fam]").forEach((b) => b.onclick = () => {
      if (!famList(b.dataset.fam).length) return;
      history.pushState({ ...history.state, fam: b.dataset.fam }, "");
      famOpen(b.dataset.fam);
    });
    document.getElementById("fam-share").onclick = async () => {
      const text = famText(answers, famClips);
      if (navigator.share) {
        try { return await navigator.share({ title: "Igbo family check", text }); } catch (e) { if (e.name === "AbortError") return; }
      }
      try { await navigator.clipboard.writeText(text); toast("Answers copied. Paste them into a message."); } catch (e) {
        const out = document.getElementById("fam-out");
        if (!out) return;
        out.innerHTML = `<label class="text-gloss" for="fam-text">Copy this text:</label><textarea class="mi-input text-caption" id="fam-text" readonly></textarea>`;
        const ta = document.getElementById("fam-text"); ta.value = text; ta.focus(); ta.select();
      }
    };
    document.getElementById("fam-export").onclick = async (e) => {
      const b = e.currentTarget, keys = [...famClips];
      b.disabled = true;
      try {
        for (let i = 0; i < keys.length && b.isConnected; i++) {
          b.textContent = `Saving ${i + 1} of ${keys.length}…`;
          const clip = await famDb("readonly", (s) => s.get(keys[i]));
          if (!clip) continue; // deleted in another tab
          const a = document.createElement("a"); a.href = URL.createObjectURL(clip); a.download = famFile(i + 1, keys[i], clip.type); a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 60000);
          await new Promise((r) => setTimeout(r, 800)); // browsers drop downloads that start together
        }
        if (b.isConnected) toast("Check your downloads. If some are missing, allow several downloads and try again.");
      } catch (err) { toast("The recordings could not be read. Try again."); }
      b.disabled = false; b.textContent = `Export recordings (${keys.length})`;
    };
  }
  function famWord(mode, list, i) {
    fam?.stopMic?.(); stopAudio();
    const it = list[i];
    if (!it) {
      if (!fam) return; // already on the way back
      save(() => { if (S.familyAt) delete S.familyAt[mode]; });
      const left = list.filter((x) => !famHandled(mode, x)).length;
      fam = null;
      famNote = left ? `That's the end of the list. ${left} skipped. Open it again to go back to them.` : "That's every word in this list. Daalụ!";
      return history.back();
    }
    const me = fam = { mode, list, i }, a = S.family?.[it.ig];
    if (S.familyAt?.[mode] !== it.ig) save(() => { S.familyAt = { ...S.familyAt, [mode]: it.ig }; });
    document.body.classList.add("in-lesson");
    app.innerHTML = `<div class="mi-runner">
      <div class="mi-runner-top"><button class="mi-close" id="fam-stop" aria-label="Stop family check">${ICON.close}</button><div class="mi-pbar" role="progressbar" aria-label="Words seen" aria-valuenow="${i + 1}" aria-valuemin="0" aria-valuemax="${list.length}"><i style="width:${((i + 1) / list.length) * 100}%"></i></div><span class="mi-count text-caption">${i + 1}/${list.length}</span></div>
      <div class="mi-runner-body"><h1 class="mi-prompt text-title" tabindex="-1">Is this how you say it?</h1>
        <div class="mi-card mi-intro"><div class="mi-intro-word"><span class="mi-ig text-word" lang="ig">${esc(it.ig)}</span>${audioFor(it) ? speakerBtn(it, false) : ""}</div>
          <p class="mi-intro-gloss text-option">${esc(it.en)}</p>${audioFor(it) ? "" : `<p class="text-caption mi-muted">The app has no recording of this yet.</p>`}</div>
        <div class="mi-choices mi-mt-3">${Object.keys(FAM_V).map((v) => `<button class="mi-choice text-option${a?.v === v ? " is-selected" : ""}" data-fv="${v}" ${v === "diff" ? `aria-expanded="${a?.v === v}" aria-controls="fam-diff"` : `aria-pressed="${a?.v === v}"`}>${FAM_V[v]}</button>`).join("")}</div>
        <div id="fam-diff" class="mi-mt-3" ${a?.v === "diff" ? "" : "hidden"}><label class="text-body" for="fam-alt">How do you say it?</label>
          <textarea class="mi-input mi-ig text-option" id="fam-alt" lang="ig" maxlength="200" placeholder="Type in Igbo…" autocomplete="off" autocapitalize="off" spellcheck="false">${esc(a?.alt)}</textarea>
          <div class="mi-keys" role="group" aria-label="Igbo letters">${["ị", "ọ", "ụ", "ṅ", "Ị", "Ọ", "Ụ", "'"].map((k) => `<button class="mi-key mi-ig text-option" data-k="${k}" aria-label="Insert ${k}">${k}</button>`).join("")}</div>
          <button class="mi-btn mi-btn--block text-button mi-mt-3" id="fam-save">Save and go on</button></div>
        <div class="mi-speak-area">${famStore ? `<h2 class="text-heading">Record how you say it</h2><p class="text-caption mi-muted">Kept on this device only. Never uploaded.</p>
          <button class="mi-mic" id="mic" aria-label="Record">${ICON.mic}</button><p class="text-caption mi-muted" id="mic-status" role="status">Tap the mic, say it, then tap stop.</p>` : `<p class="text-caption mi-muted">This browser can't keep recordings here. Answers still work.</p>`}</div>
        <div class="mi-speak-result" id="speak-result"></div></div>
      <div class="mi-sheet"><div class="mi-btnrow"><button class="mi-btn mi-btn--secondary text-button" id="fam-prev" ${i ? "" : "disabled"}>Previous</button><button class="mi-btn mi-btn--secondary text-button" id="fam-next">${famHandled(mode, it) ? "Next" : "Skip"}</button></div></div>
    </div>`;
    window.scrollTo(0, 0);
    app.querySelector("h1").focus({ preventScroll: true });
    const $ = (id) => document.getElementById(id), ta = $("fam-alt");
    const status = (t) => { if (fam === me) $("mic-status").textContent = t; };
    const put = (v, alt) => save(() => { S.family = { ...S.family, [it.ig]: { v, ...(alt ? { alt } : {}), date: today() } }; }, { rollback: true });
    const typed = () => ta.value.trim();
    const recording = () => { const on = !!$("mic")?.classList.contains("is-recording"); if (on) toast("Tap stop to finish the recording first."); return on; };
    // Forward goes to the next word still to do. Text typed but not saved is kept, never dropped.
    me.leave = () => !recording() && ($("fam-diff").hidden || !typed() || typed() === (a?.alt || "") || put("diff", typed()));
    const leave = (then) => { if (me.leave()) then(); };
    const onward = () => { const n = list.findIndex((x, k) => k > i && !famHandled(mode, x)); famWord(mode, list, n < 0 ? list.length : n); };
    $("fam-stop").onclick = () => backTo(); // popstate asks me.leave
    $("fam-prev").onclick = () => leave(() => famWord(mode, list, i - 1));
    $("fam-next").onclick = () => leave(onward);
    app.querySelectorAll("[data-fv]").forEach((b) => b.onclick = () => {
      if (b.dataset.fv === "diff") { const p = $("fam-diff"); p.hidden = !p.hidden; b.setAttribute("aria-expanded", !p.hidden); if (!p.hidden) ta.focus(); }
      else if (!recording() && put(b.dataset.fv)) onward();
    });
    app.querySelectorAll(".mi-key").forEach((b) => b.onclick = () => { if (ta.value.length < 200) ta.setRangeText(b.dataset.k, ta.selectionStart, ta.selectionEnd, "end"); ta.focus(); });
    ta.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); $("fam-save").click(); } };
    $("fam-save").onclick = () => {
      if (recording()) return;
      if (!typed() && !famClips.has(it.ig)) { toast("Type it, or record it below."); return ta.focus(); }
      if (put("diff", typed())) onward();
    };
    if (!famStore) return;
    const showClip = async () => {
      let clip = null;
      try { clip = await famDb("readonly", (s) => s.get(it.ig)); } catch (e) { status("The recording could not be read."); }
      if (fam !== me || $("mic").classList.contains("is-recording")) return;
      if (me.url) URL.revokeObjectURL(me.url);
      me.url = clip ? URL.createObjectURL(clip) : "";
      $("speak-result").innerHTML = clip ? `<div class="mi-playback"><div class="mi-playback-item"><button type="button" class="mi-speaker" data-audio="${esc(me.url)}" aria-label="Play your recording">${ICON.speaker}</button><span class="text-caption mi-muted">Play</span></div></div>
        <div class="mi-btnrow"><button class="mi-btn mi-btn--secondary text-button" id="fam-redo">Record again</button><button class="mi-btn mi-btn--secondary text-button" id="fam-del">Delete</button></div>` : "";
      $("fam-next").textContent = famHandled(mode, it) ? "Next" : "Skip";
      if (!clip) return;
      $("fam-redo").onclick = () => { $("mic").click(); $("mic").focus(); };
      $("fam-del").onclick = () => confirmBox("Delete this recording?", "It is only on this device, so it can't be brought back.", "Delete", async () => {
        try { await famDb("readwrite", (s) => s.delete(it.ig)); famClips.delete(it.ig); status("Recording deleted."); } catch (e) { status("The recording could not be deleted. Try again."); }
        if (fam === me) { stopAudio(); showClip(); $("mic").focus(); }
      });
    };
    me.failed = () => { status("That didn't record. Check that the browser may use the microphone, then try again."); showClip(); };
    me.done = async (blob) => {
      try { await famDb("readwrite", (s) => s.put(blob, it.ig)); famClips.add(it.ig); status("Recording kept on this device."); } catch (e) {
        status(e?.name === "QuotaExceededError" ? "This device is out of space, so the recording was not kept." : "The recording could not be kept. Try again.");
      }
      showClip();
    };
    bindSpeak({ item: it }, me);
    showClip();
  }

  /* ───────────── installable app (PWA) ───────────── */
  let installPrompt = null;
  function isStandalone() { return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true; }
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; if (location.hash === "#more" && !R) viewMore(); });
  window.addEventListener("appinstalled", () => { installPrompt = null; toast("App installed"); });
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => { /* offline support unavailable */ }); });
  }

  /* ───────────── Letters tab (reference section: the alphabet) ───────────── */
  function viewLetters() {
    const sec = C.sections.find((s) => s.reference && s.id === "alphabet") || C.sections.find((s) => s.reference);
    if (!sec) { app.innerHTML = `<h1 class="text-title">Letters</h1><p class="text-body mi-muted">No letters yet.</p>`; return; }
    const les = (id) => sec.lessons.find((l) => l.id === id);
    const groups = [
      { title: "Vowels", ids: ["alpha-vowels"] },
      { title: "Consonants", ids: ["alpha-consonants-1", "alpha-consonants-2"] },
      { title: "Double letters & ṅ", ids: ["alpha-digraphs"] }
    ];
    const tile = (it) => {
      const parts = String(it.ex || "").split(/\s+[—–-]\s+/);
      const word = parts[0], meaning = parts.slice(1).join(" — ");
      const a = audioFor(it);
      const body = `<span class="mi-letter-big mi-ig" aria-hidden="true">${esc(it.ig)}</span>
        <span class="mi-letter-ex mi-ig text-caption">${esc(word)}</span>${meaning ? `<span class="mi-letter-mean text-caption mi-muted">${esc(meaning)}</span>` : ""}
        <span class="mi-letter-say text-caption mi-muted">${esc(String(it.en).replace(/^(vowel|letter) '[^']*' — /, ""))}</span>`;
      const label = `${it.ig}${word ? ", " + word : ""}${meaning ? ", " + meaning : ""}`;
      if (famPlays(it)) return `<button type="button" class="mi-letter" data-voice="${esc(it.ig)}" aria-label="Play ${esc(label)}, family recording">${body}<span class="text-caption mi-muted">Family</span></button>`;
      if (a) return `<button type="button" class="mi-letter" data-audio="${esc(a.file)}" aria-label="Play ${esc(label)}">${body}</button>`;
      return `<div class="mi-letter mi-letter--quiet">${body}<a class="mi-link text-caption" href="${listenUrl(it.ig)}" target="_blank" rel="noopener" aria-label="Hear ${esc(it.ig)} on Nkọwa okwu (opens a new tab)">Nkọwa okwu</a></div>`;
    };
    let html = `<h1 class="text-title">Letters</h1>
      <p class="text-gloss">Igbo has 36 letters: 8 vowels and 28 consonants, 9 of them double letters. Tap a letter to hear it.</p>
      ${earContrasts().length ? `<div class="mi-card"><h2 class="text-heading">Sharp ears</h2><p class="text-caption mi-muted">Some Igbo sounds are hard to tell apart. Hear a word, then pick which of two spellings it was. ${EARS.rounds} rounds.</p>
      <button type="button" class="mi-btn mi-btn--block text-button" id="ears">Start</button></div>` : ""}`;
    groups.forEach((g, gi) => {
      const ls = g.ids.map(les).filter(Boolean);
      if (!ls.length) return;
      html += `<section class="mi-letters-group" aria-labelledby="lg-${gi}"><h2 class="text-heading" id="lg-${gi}">${esc(g.title)}</h2>
        <div class="mi-letter-grid">${ls.flatMap((l) => l.items).map(tile).join("")}</div>
        <div class="mi-letters-practise">${ls.map((l) => `<button type="button" class="mi-btn mi-btn--secondary text-button" data-practise="${l.id}">Practise${ls.length > 1 ? " " + esc(l.title.replace(/^The /, "")) : ""}</button>`).join("")}</div></section>`;
    });
    app.innerHTML = html;
    const ears = document.getElementById("ears"); if (ears) ears.onclick = startEars;
    app.querySelectorAll("[data-practise]").forEach((b) => b.onclick = () => { stopAudio(); const x = findLesson(b.dataset.practise); if (x) startRun({ mode: "lesson", lessonId: x.les.id, queue: buildLesson(x.sec, x.les, { quiz: true }) }); });
  }

  /* ───────────── Phrasebook: ready phrases by situation, for using with family ───────────── */
  // Each entry is the exact `ig` of an existing item or sentence, looked up at run time. Viewing saves nothing.
  const PHRASEBOOK = [
    { id: "greet", title: "Greeting elders",
      say: ["Ndewo", "Ụtụtụ ọma", "Ehihie ọma", "Mgbede ọma", "Ị bọọla chi?", "Ndewo, kedụ ka ị mere?", "Adị m mma", "Adị m mma, daalụ", "Daalụ", "Ị meela"],
      hear: ["Nnọọ", "Kedụ ka ị mere?", "Ị bọọla chi?", "Bata n'ime ụlọ", "Nnọọ n'ime obodo anyị", "Chineke gọzie gị", "Ị dịkwa mma?", "Oga diri gị, nwa m"] },
    { id: "family", title: "Meeting family",
      say: ["Kedụ aha gị?", "Aha m bụ Ada", "E si m England", "Ana m asụ ntakịrị Igbo", "Nke a bụ nne m", "Nke a bụ nna m", "Nke a bụ di m", "Nke a bụ nwunye m", "Ezinaụlọ m dị mma", "Ọ dị m ụtọ ịhụ gị"] },
    { id: "table", title: "At the table",
      say: ["Daalụ", "Nri a dị ụtọ", "Ọ dị ụtọ", "Nri a tọrọ ụtọ", "Biko, nye m mmiri", "Achọrọ m mmiri", "Agụụ na-agụ m", "Ee", "Mba", "Afọ ejuola m"],
      hear: ["Bịa rie nri", "Ị chọrọ mmiri?", "Ị chọrọ anụ?", "Kedụ mmanya ị chọrọ?", "Rie nke ọma", "nọdụ ala", "Biko, nọdụ ala", "Bịa ṅụọ mmiri"] },
    { id: "thanks", title: "Thanks and sorry",
      say: ["Daalụ", "Ị meela", "Daalụ nke ukwuu", "Biko", "Ndo", "Gbaghara m", "Biko, gbaghara m", "Nsogbu adịghị", "Jisie ike"] },
    { id: "wishes", title: "Christmas and good wishes",
      say: ["Ekene Ekeresimesi", "Ekene afọ ọhụụ", "Ekene ncheta ọmụmụ", "Ya gaziere gị", "Chineke gọzie gị", "Gbakee ngwa ngwa", "Ị nwaka!", "Mma mma nụ!", "Chukwu alụka!"] },
    { id: "leave", title: "Leaving",
      say: ["Ka ọ dị", "Ka chi foo", "Ka ọ dị echi", "Ka ọmesịa", "Daalụ", "Ijeọma", "Ya gaziere gị", "Ka Chineke nọnyere gị"] },
    { id: "understand", title: "I don't understand",
      say: ["Aghọtaghị m", "Biko kwuo ya ọzọ", "Biko jiri nwayọ kwuo okwu", "Ana m asụ ntakịrị Igbo", "Ị na-asụ Bekee?", "Ana m asụ Bekee", "Amaghị m", "Biko detuo ya", "Aghọtara m", "Gịnị ka a na-akpọ 'water' n'Igbo?"] },
    { id: "ask", title: "Asking questions and help",
      say: ["Ebee ka ụlọ mposi dị?", "Gịnị bụ nke a?", "Kedụ aha gị?", "Biko chere", "Nyere m aka!", "Ahụ adịghị m mma", "Gịnị?", "Ebee?", "Onye?", "Olee mgbe?", "Ị ga-enyere m aka?", "Biko, chetụ"] }
  ];
  const phraseRank = (it) => (it.unsure ? 2 : audioFor(it) ? 0 : 1); // checked and recorded first
  const phraseItems = (keys) => (keys || []).map((k) => itemIndex[k]?.item).filter(Boolean).sort((a, b) => phraseRank(a) - phraseRank(b));
  const backBtn = (to) => { document.getElementById("back").onclick = () => backTo(to); };
  function viewPhrasebook() {
    app.innerHTML = `<button class="mi-link text-button" id="back">${ICON.back}Back</button>
      <h1 class="text-title">Phrasebook</h1><p class="text-gloss">What do you need to say?</p>
      <div class="mi-pb-grid">${PHRASEBOOK.map((p) => `<button type="button" class="mi-btn mi-btn--secondary text-option" data-route="phrases-${p.id}">${esc(p.title)}</button>`).join("")}</div>`;
    backBtn("more");
    // Fetching a clip once makes the service worker keep it, so the phrasebook then works offline.
    if (navigator.serviceWorker?.controller) PHRASEBOOK.flatMap((p) => phraseItems(p.say.concat(p.hear || []))).forEach((it) => { const a = audioFor(it); if (a) fetch(a.file).catch(() => {}); });
  }
  function viewPhrases(p) {
    const list = [];
    const row = (it) => {
      const i = list.push(it) - 1, a = audioFor(it);
      return `<li class="mi-card mi-phrase"><p class="text-title">${esc(it.en)}</p><p class="mi-ig text-option" lang="ig">${esc(it.ig)}${it.unsure ? " " + flagHtml(true) : ""}</p>
        ${it.note ? `<p class="text-caption mi-muted">${esc(it.note)}</p>` : ""}
        ${famPlays(it) ? "" : a ? `<p class="text-caption mi-muted" data-net="${i}" hidden>Sound needs the internet the first time.</p>` : `<p class="text-caption mi-muted">No recording yet. The grey speaker needs the internet.</p>`}
        <div class="mi-phrase-act">${voiceBtn(it, false)}<button type="button" class="mi-btn mi-btn--secondary text-button" data-show="${i}" aria-label="Show to someone: ${esc(it.en)}">Show to someone</button></div></li>`;
    };
    const block = (keys) => `<ul class="mi-phrases">${phraseItems(keys).map(row).join("")}</ul>`;
    app.innerHTML = `<button class="mi-link text-button" id="back">${ICON.back}Back</button>
      <h1 class="text-title">${esc(p.title)}</h1>${p.hear ? `<h2 class="text-heading">You say</h2>` : ""}${block(p.say)}
      ${p.hear ? `<h2 class="text-heading">They might say</h2>${block(p.hear)}` : ""}`;
    backBtn("phrasebook");
    app.querySelectorAll("[data-show]").forEach((b) => b.onclick = () => showPhrase(list[+b.dataset.show]));
    const shownIt = list.find((it) => history.state?.sheet === "show:" + it.ig); // Forward or reload onto an open card
    if (shownIt) showPhrase(shownIt);
    list.forEach(async (it, i) => {
      const a = audioFor(it), note = app.querySelector(`[data-net="${i}"]`);
      if (!a || !note) return;
      const path = new URL(a.file, document.baseURI).pathname;
      try {
        if (navigator.serviceWorker?.controller) await fetch(a.file);
        note.hidden = !!(await window.caches?.match(path));
      } catch (e) { note.hidden = false; }
    });
  }
  let showEl = null;
  function showPhrase(it) {
    const d = showEl = document.createElement("dialog");
    d.className = "mi-show";
    d.setAttribute("aria-label", "Show to someone");
    d.innerHTML = `<p class="mi-show-ig mi-ig" lang="ig">${esc(it.ig)}</p><p class="text-body mi-muted">${esc(it.en)}</p>${it.unsure ? `<p>${flagHtml(true)}</p>` : ""}
      <div class="mi-phrase-act">${voiceBtn(it, false)}<button type="button" class="mi-btn text-button" autofocus>Close</button></div>`;
    d.querySelector(".mi-btn").onclick = () => d.close();
    d.onclose = () => { stopAudio(); d.remove(); if (String(history.state?.sheet).startsWith("show:")) backTo(); };
    d.onkeydown = (e) => { if (e.key === "Escape") e.stopPropagation(); }; // Escape closes this, not the screen behind
    document.body.appendChild(d);
    d.showModal();
    // Its own history entry, so the phone's Back closes only the card.
    if (history.state?.sheet !== "show:" + it.ig) { remember(); history.pushState({ ...history.state, sheet: "show:" + it.ig }, ""); }
  }

  /* ───────────── Stories: every conversation in course order, opened with the unit screen's own sheet ───────────── */
  function viewStories() {
    const nodes = path.flatMap(unitNodes).filter((n) => n.kind === "dialogue"), byId = new Map(nodes.map((n) => [n.id, n]));
    const row = (n) => {
      const { done, locked, why } = nodeState(n);
      const state = locked ? why.replace(" this story.", "").replace("to unlock", "to open") : done ? (S.nodes[n.id].part ? "Played a part" : "Read") : "Not read yet";
      return `<li><button type="button" class="listen-row" data-story="${esc(n.id)}" aria-haspopup="dialog">${icon(locked ? "lock" : done ? "check" : "right")}
        <span>${esc(n.d.title)}<small>${unitLabel(n.sec.id)} · ${esc(n.sec.title)}</small><small>${esc(state)}</small></span></button></li>`;
    };
    app.innerHTML = `<button class="mi-link text-button" id="back">${ICON.back}Back</button>
      <h1 class="text-title">Stories</h1><p class="text-gloss">${nodes.filter((n) => S.nodes[n.id]).length} of ${nodes.length} read</p>
      <ul class="mi-stories">${nodes.map(row).join("")}</ul>`;
    backBtn("more");
    app.querySelectorAll("[data-story]").forEach((b) => b.onclick = () => {
      remember();
      history.pushState({ ...history.state, sheet: b.dataset.story }, "");
      openSheet(byId.get(b.dataset.story), b);
    });
    const sheet = history.state?.sheet;
    if (byId.has(sheet)) openSheet(byId.get(sheet), [...app.querySelectorAll("[data-story]")].find((b) => b.dataset.story === sheet));
  }

  /* ───────────── router ───────────── */
  const views = { home: viewHome, daily: viewDaily, words: viewWords, letters: viewLetters, more: viewMore, family: viewFamily, journey: viewJourney };
  let curView = null;
  // Keep scroll and open panels with the browser entry, separate from saved progress.
  function remember(listen) { // listen: the unit whose Listen and speak button gets focus back
    const open = [...app.querySelectorAll("details[id][open]")].map((el) => el.id);
    history.replaceState({ ...history.state, open, y: window.scrollY, listen }, "");
  }
  function go(name, state = {}) {
    if (R) return;
    const temporary = history.state?.sheet || history.state?.run;
    if (!temporary) remember();
    if (temporary || curView === name) history.replaceState({ ...state, from: history.state?.sheet ? curView : history.state?.from }, "", "#" + name);
    else history.pushState({ ...state, from: curView }, "", "#" + name);
    renderRoute();
  }
  // A second tap can reach either the old button or its replacement after popstate.
  let backPending = false, lastBack = -Infinity;
  function backTo(fallback, state) {
    if (backPending || performance.now() - lastBack < 220) return;
    if (R && !leaveRun()) return;
    lastBack = performance.now();
    if (!fallback || history.state?.from) {
      backPending = true;
      return history.back();
    }
    // A deep link has no parent in this tab. Back must not create a loop.
    history.replaceState(state || null, "", "#" + fallback);
    renderRoute();
  }
  let restoreOrigin = null;
  function renderRoute() {
    // On reload or Forward, collapse [parent, origin, expired run] to [parent, origin].
    if (history.state?.run) {
      const origin = history.state.origin;
      if (!origin?.from) return history.back(); // direct link, no in-app parent
      restoreOrigin = { origin, url: location.href };
      return history.go(-2);
    }
    const state = history.state || {}, name = location.hash.slice(1) || "home";
    const place = places.find((p) => "place-" + p.id === name);
    const unit = name.startsWith("unit-") && units.get(name.slice(5));
    const guide = name.startsWith("guide-") && units.get(name.slice(6));
    const intro = name.startsWith("lesson-") && findLesson(name.slice(7));
    const choose = name === "choose" && places.length > 0;
    const phrases = PHRASEBOOK.find((p) => "phrases-" + p.id === name);
    const tab = Object.hasOwn(views, name) ? name : phrases || name === "phrasebook" || name === "stories" ? "more" : "home";
    showEl?.remove();
    closeSheet(true);
    stopAudio(); fam?.stopMic?.(); fam = null;
    document.body.classList.remove("in-lesson", "results");
    document.querySelectorAll(".tab").forEach((b) => {
      if (b.dataset.nav === (tab === "family" || tab === "journey" ? "more" : tab)) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    app.className = choose ? "select-in" : place || unit ? "enter-in" : "";
    window.scrollTo(0, 0);
    if (isNew()) S.seenVersion = C.version; // nothing is "new" to a new learner
    if (greeting && name !== "home") { greeting = false; save(() => markTip("welcome")); } // left by a tab: shown once is enough
    if (name === "welcome" || (name === "home" && isNew() && !tipSeen("welcome"))) viewWelcome();
    else if (name === "start-some" || name === "start-speak") viewStart(name === "start-speak");
    else if (place || unit) viewUnits(place || placeFor(unit.id), unit?.id);
    else if (name === "units") viewUnits();
    else if (choose) viewHome(true);
    else if (guide) viewGuide(guide.id);
    else if (name === "phrasebook") viewPhrasebook();
    else if (phrases) viewPhrases(phrases);
    else if (name === "stories") viewStories();
    else if (intro && !intro.sec.reference && lessonUnlocked(intro.sec, intro.li)) lessonIntro(intro);
    else views[tab]();
    if (state.open) {
      app.querySelectorAll("details[id]").forEach((d) => { d.open = state.open.includes(d.id); });
      window.scrollTo(0, state.y);
    }
    if (curView && !unit && !sheetEl) app.focus({ preventScroll: true });
    if (state.listen) app.querySelector(`[data-listen="${state.listen}"]`)?.focus({ preventScroll: true });
    curView = name;
    refreshStats();
  }
  history.scrollRestoration = "manual";
  // Cancel a new hash before it enters history when the browser supports this.
  window.navigation?.addEventListener("navigate", (e) => {
    if (R && e.hashChange && e.navigationType === "push" && e.cancelable && !leaveRun()) e.preventDefault();
  });
  window.addEventListener("popstate", () => {
    backPending = false;
    if (restoreOrigin) {
      history.pushState(restoreOrigin.origin, "", restoreOrigin.url);
      restoreOrigin = null;
    }
    if (R && history.state?.run) return; // restoring the run after a cancelled navigation
    if (R && !leaveRun()) {
      if ((location.hash.slice(1) || "home") === curView) history.forward();
      else history.back();
      return;
    }
    if (fam && location.hash === "#family") {
      if (history.state?.fam) return; // back on the word after a refused Back
      if (sheetEl) { closeSheet(true); return history.forward(); } // Back closes the question about deleting, not the word
      if (!fam.leave()) return history.forward();
    }
    if (sheetTrigger && !history.state?.sheet && curView === location.hash.slice(1)) return closeSheet();
    if (showEl?.open && !history.state?.sheet && curView === location.hash.slice(1)) return showEl.close();
    renderRoute();
  });
  document.addEventListener("click", (e) => {
    const tip = e.target.closest("[data-tip]");
    if (tip) {
      const about = app.querySelector(TIPS[tip.dataset.tip][0]);
      if (clicked === tip) clicked = about; // after a tap, Enter still checks the answer
      tip.parentElement.remove();
      about?.focus({ preventScroll: true });
      return;
    }
    const b = e.target.closest("[data-nav], [data-route], [data-listen]");
    if (b?.dataset.listen) startListen(units.get(b.dataset.listen));
    else if (b) go(b.dataset.nav || b.dataset.route);
  });
  document.addEventListener("keydown", (e) => {
    if (R || sheetEl || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (curView === "choose" && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      app.querySelector(`[data-turn="${e.key === "ArrowLeft" ? -1 : 1}"]`)?.click();
    }
    if (e.key === "Escape") (document.getElementById("back") || document.getElementById("fam-stop") || (curView === "welcome" && document.getElementById("skip")))?.click?.();
  });
  let clicked = null;
  document.addEventListener("pointerdown", (e) => {
    clicked = e.target.closest?.("button, a[href]");
    if (!e.target.closest?.("#meaning")) closeMeaning(); // iOS before 18.3 does not close a popover on a tap elsewhere
  });
  document.addEventListener("keydown", (e) => {
    if (!R) return;
    if (e.key === "Escape") { if (!e.repeat && !document.getElementById("meaning")) backTo(); return; } // an open meaning closes first, by itself
    if (R.mode === "rush") return rushKey(e);
    if (R.mode === "ears") return earsKey(e);
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "textarea" || tag === "input") return;
    if (/^[1-4]$/.test(e.key)) { const b = app.querySelectorAll(".mi-choices .mi-choice")[+e.key - 1]; if (b && !R.queue[R.i].type.startsWith("match")) { b.click(); b.focus(); clicked = b; } } // so Enter checks it, even after a word was looked up
    if (e.key === "Tab") clicked = null;
    // A button reached by keyboard keeps its own Enter. On the one just clicked, Enter still checks the answer.
    const btn = e.target.closest?.("button, a[href]");
    if (e.key === "Enter" && !e.repeat && (!btn || btn === clicked)) { const b = document.getElementById("cont") || document.getElementById("next") || document.getElementById("dnext") || document.getElementById("check"); if (b && !b.disabled) { e.preventDefault(); b.click(); } }
  });
  function onExternalSync() {
    refreshStats();
    if (!R && !fam && !sheetEl && !history.state?.run && !document.body.classList.contains("results")) renderRoute();
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== STORE_KEY || !e.newValue || e.newValue === lastRaw) return;
    if (adoptRaw(e.newValue)) onExternalSync();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) interruptListen();
    if (!document.hidden && syncFromStorage()) onExternalSync();
  });
  window.addEventListener("pagehide", interruptListen);
  if (window.__mmutaDebug) Object.assign(window.__mmutaDebug, { tapHtml, meaningHtml, learnedItems, listenPool, planListen, startListen, listenAct, leaveRun, playClip, stopAudio, units, nextSkill, okState, typedGrade, grade, save, liveStreak, markActive, finishRun, strictKey, looseKey, levelsFor, findPattern, unitNodes, nodeQueue, buildReview, buildLesson, altType, submit, startNode, nodeState, okListenTap, okListenMc, okBankEn, enToks, igToks, dialoguesFor, guideData, groupsFor, isSent, isSentEx, dlgTf, plain, enOverlap, numVal, picOpts, picClash, PIC_CLASH, wordRank, examplesFor, learnedWords, dueWords, roundPool, buildRound, startRound, renderRoute, buildTest, startTest, PHRASEBOOK, phraseItems, famList, famText, famFile, partQueue, partRoles, partClash, itemForIg, buildTestWrite, startRush, beginRush, rushPool, rushQuestion, rushScore, answerRush, okListenType, startRun, renderStep, metWords, tomorrowLine, sayPhrase, recallHint, MARKS, LEVELS, knownWords, newMarks, earContrasts, planEars, startEars, openEars, answerEars, finishEars, famPlays, voiceBtn, speakerBtn, playVoice, famKeep, famClips: () => famClips, isNew, endWelcome, showTip, isTricky, trickyWords, lookAlike, twinOf, trickyExample, helpTricky, buildTricky, buildPractice, okListenGap, gapSpots, shownSoFar, tagIgbo, missionPool, mission, swapMission, saidMission, setStar, starredWords });
  stampMarks();
  renderRoute();
  // The list of clips arrives just after the first screen: draw it again so its speakers can use them.
  famLoad().then(() => { if (famOn() && !R && !fam && !history.state?.run && (!sheetEl || String(history.state?.sheet || "").startsWith("word:"))) renderRoute(); }, () => {});
})();
