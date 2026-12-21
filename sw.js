/* Mmụta Igbo service worker — offline support.
   index.html, js/app.js, css/style.css and data/*.js are network-first (4 s
   timeout, then the saved copy), so an update shows on the first open when
   online. Bump CACHE_VERSION when a SHELL file is added or removed, or the
   icons change; it also refreshes the offline copies.
   audio/ clips are cache-first in a separate runtime cache that survives
   version bumps, so every clip played once also works offline.
   Google Fonts (fonts.googleapis.com CSS + fonts.gstatic.com files) are
   stale-while-revalidate in their own runtime cache, so Nunito / Noto Sans
   keep working offline after the first online visit. */
const CACHE_VERSION = "v46"; // Match local CSS and JS query strings in index.html.
const AUDIO_CACHE = "mmuta-igbo-audio-2"; // Rename when clips in audio/ change, so saved copies are replaced.
const OLD_AUDIO_CACHE = "mmuta-igbo-audio"; // The name before that: still plays offline until each new copy arrives.
const FONT_CACHE = "mmuta-igbo-fonts";
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];
const CACHE = "mmuta-igbo-" + CACHE_VERSION;
const SHELL = [
  "./",
  "index.html",
  "css/style.css",
  "js/app.js",
  "data/curriculum.js",
  "data/places.js",
  "img/town.webp",
  "img/words/boy.webp",
  "img/words/bread.webp",
  "img/words/chicken.webp",
  "img/words/child.webp",
  "img/words/fish.webp",
  "img/words/food.webp",
  "img/words/girl.webp",
  "img/words/man.webp",
  "img/words/meat.webp",
  "img/words/oil.webp",
  "img/words/orange.webp",
  "img/words/pepper.webp",
  "img/words/person.webp",
  "img/words/rice.webp",
  "img/words/salt.webp",
  "img/words/soup.webp",
  "img/words/ugu.webp",
  "img/words/water.webp",
  "img/words/woman.webp",
  "img/words/yam.webp",
  "data/guides.js",
  "data/sentences.js",
  "data/dialogues.js",
  "data/audio.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png"
];
const NETWORK_FIRST = ["data/curriculum.js", "data/places.js", "data/guides.js", "data/sentences.js", "data/dialogues.js", "data/audio.js", "index.html", "js/app.js", "css/style.css"];
const NET_WAIT_MS = 4000;

self.addEventListener("install", (e) => {
  const files = SHELL.map((p) => {
    const url = /\.(css|js)$/.test(p) ? `${p}?v=${CACHE_VERSION.slice(1)}` : p;
    return new Request(url, { cache: "reload" });
  });
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(files)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("mmuta-igbo-") && k !== CACHE && k !== AUDIO_CACHE && k !== OLD_AUDIO_CACHE && k !== FONT_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function relPath(url) {
  const scope = new URL(self.registration.scope);
  return url.pathname.startsWith(scope.pathname) ? url.pathname.slice(scope.pathname.length) : url.pathname;
}

function isNetworkFirst(req, url) {
  if (req.mode === "navigate") return true;
  const rel = relPath(url);
  return rel === "" || NETWORK_FIRST.includes(rel);
}

// Audio: cache-first. Range requests (some browsers ask for partial content)
// are answered from the full cached file when we have it.
async function audioFirst(req) {
  const cache = await caches.open(AUDIO_CACHE);
  const key = new Request(new URL(req.url).pathname);
  let hit = await cache.match(key);
  if (!hit) {
    const res = await fetch(key, { cache: "no-cache" }).catch(() => null); // this copy is kept for good, so never a stale one
    if (res && res.status === 200) {
      await cache.put(key, res.clone());
      hit = await cache.match(key);
      await caches.open(OLD_AUDIO_CACHE).then((c) => c.delete(key));
    } else {
      hit = await caches.match(key, { cacheName: OLD_AUDIO_CACHE });
      if (!hit) return res || Response.error();
    }
  }
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
  if (!range) return hit;
  // Safari insists on 206 Partial Content for media, so slice the cached file.
  const buf = await hit.arrayBuffer();
  const start = range[1] ? +range[1] : Math.max(0, buf.byteLength - +range[2]);
  const end = range[1] && range[2] ? Math.min(+range[2], buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": hit.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${buf.byteLength}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes"
    }
  });
}

// Fonts: answer from cache at once, refresh in the background. Opaque (no-cors)
// stylesheet responses are cached too; font files arrive as CORS responses.
async function fontSWR(e) {
  const cache = await caches.open(FONT_CACHE);
  const hit = await cache.match(e.request);
  const update = fetch(e.request).then((res) => {
    if (res && (res.ok || res.type === "opaque")) return cache.put(e.request, res.clone()).then(() => res);
    return res;
  }).catch(() => hit);
  if (hit) { e.waitUntil(update.catch(() => {})); return hit; }
  const res = await update;
  if (res) return res;
  return new Response("", { status: 504, statusText: "Font unavailable offline" });
}

// Network first, but never wait more than NET_WAIT_MS when a saved copy exists. Only plain
// OK responses are saved: a redirect (e.g. a Wi-Fi login page) must not replace a good file.
async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const saved = async () => (await cache.match(req, { ignoreSearch: true })) ||
    (req.mode === "navigate" ? (await cache.match("index.html")) || (await cache.match("./")) : null);
  const net = fetch(req, { cache: "no-cache" }).then(async (res) => {
    if (res.ok && !res.redirected) await cache.put(req, res.clone()).catch(() => {});
    return res;
  });
  net.catch(() => {}); // when the saved copy wins the race, a later failure is not an error
  try {
    return (await Promise.race([net, new Promise((r) => setTimeout(r, NET_WAIT_MS))])) || (await saved()) || net;
  } catch (err) {
    const hit = await saved();
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req) {
  const hit = await caches.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok && res.type === "basic") (await caches.open(CACHE)).put(req, res.clone());
  return res;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (FONT_HOSTS.includes(url.hostname)) return e.respondWith(fontSWR(e));
  if (url.origin !== self.location.origin) return; // external links (e.g. Nkọwa okwu) go straight to the network
  if (relPath(url).startsWith("audio/")) return e.respondWith(audioFirst(req));
  e.respondWith(isNetworkFirst(req, url) ? networkFirst(req) : cacheFirst(req));
});
