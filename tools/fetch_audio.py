"""Fetch native-speaker Igbo audio from Wikimedia Commons (Lingua Libre).

Run from the project folder:   python -I tools/fetch_audio.py

What it does
  1. Lists every file in the Commons category "Lingua Libre pronunciation-ibo".
  2. Matches each curriculum item's `ig` (and `alt`) to a recording, after
     normalising both sides (case, tone marks stripped, dots ị ọ ụ ṅ kept,
     punctuation like ?!… removed).
  3. Downloads a SMALL version of each match into audio/ (the Commons MP3
     transcode when there is one, else the original if it is <= 150 KB).
  4. MERGES into data/audio.js:  window.AUDIO = { "<ig>": {file, author, license, source}, ... }
     Entries from other sources (e.g. tools/fetch_audio_igboapi.py) are kept
     untouched. Stale Lingua Libre clips (used by a previous Commons entry,
     unused now) are only LISTED; they are deleted only with --prune.

Re-runnable: files already in audio/ are not downloaded again, and the
category listing is cached in tools/.audio_cache.json for a day.
All recordings are CC0 / CC BY / CC BY-SA, so credits are shown in the app
(More -> Audio credits). Only the standard library is used.
"""
import hashlib
import json
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CURRICULUM = os.path.join(ROOT, "data", "curriculum.js")
AUDIO_DIR = os.path.join(ROOT, "audio")
OUT_JS = os.path.join(ROOT, "data", "audio.js")
CACHE = os.path.join(ROOT, "tools", ".audio_cache.json")

API = "https://commons.wikimedia.org/w/api.php"
CATEGORY = "Category:Lingua Libre pronunciation-ibo"
UA = "MmutaIgboApp/1.0 (https://github.com/ChidzGit/igbo-app; Igbo learning PWA, fetches pronunciation clips)"
DELAY = 1.0          # seconds between API calls
MAX_ORIGINAL = 150 * 1024

sys.stdout.reconfigure(encoding="utf-8")

TONES = {"̀", "́", "̂", "̄", "̌"}  # grave acute circumflex macron caron
KEEP = {"̣", "̇"}                                  # dot below, dot above


def norm(s):
    """Lower-case, strip tone marks and punctuation, keep dots; collapse spaces."""
    s = unicodedata.normalize("NFD", s.replace("’", "'").replace("_", " "))
    out = []
    for ch in s:
        if ch in TONES:
            continue
        if ch in KEEP or ch.isalnum() or ch == "'":
            out.append(ch.lower())
        else:
            out.append(" ")  # punctuation, hyphens, spaces
    return unicodedata.normalize("NFC", " ".join("".join(out).split()))


def same_word(a, b):
    """True when two spellings are the same spoken words: only dots, tones, spacing, punctuation or doubled letters differ.
    An alternative answer such as efu for oroghoro is right to type, but its recording says another word."""
    def fold(s):
        s = "".join(c for c in unicodedata.normalize("NFD", s.lower()) if c.isalnum())
        return re.sub(r"(.)\1+", r"\1", s)
    return fold(a) == fold(b)


# The only recording found belongs to another word that differs in tone: enyi (friend), afọ (year).
NO_CLIP = {"ényí", "Afọ"}


def slug(key):
    base = unicodedata.normalize("NFD", key)
    base = "".join(c for c in base if not unicodedata.combining(c))
    base = re.sub(r"[^a-z0-9]+", "-", base.lower()).strip("-")[:40] or "clip"
    return base + "-" + hashlib.sha1(key.encode("utf-8")).hexdigest()[:6]


def get(url, binary=False):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            return data if binary else json.loads(data)
        except Exception as e:  # noqa: BLE001 - network hiccups / 429s
            wait = 5 * (attempt + 1)
            print(f"  retry in {wait}s ({e})")
            time.sleep(wait)
    raise RuntimeError("giving up on " + url)


def api(params):
    params = dict(params, format="json", formatversion="2", maxlag="5")
    d = get(API + "?" + urllib.parse.urlencode(params))
    time.sleep(DELAY)
    return d


def list_category():
    if os.path.exists(CACHE) and time.time() - os.path.getmtime(CACHE) < 86400:
        with open(CACHE, encoding="utf-8") as f:
            return json.load(f)
    titles, cont = [], None
    while True:
        p = {"action": "query", "list": "categorymembers", "cmtitle": CATEGORY,
             "cmlimit": "500", "cmprop": "title", "cmtype": "file"}
        if cont:
            p["cmcontinue"] = cont
        d = api(p)
        titles += [m["title"] for m in d["query"]["categorymembers"]]
        print(f"  listed {len(titles)} files…")
        cont = d.get("continue", {}).get("cmcontinue")
        if not cont:
            break
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(titles, f, ensure_ascii=False)
    return titles


COMMONS = "commons.wikimedia.org"
HEADER = ("/* Native-speaker audio (Wikimedia Commons / Lingua Libre and the Nkọwa okwu\n"
          "   IgboAPI dataset). Generated by tools/fetch_audio.py and\n"
          "   tools/fetch_audio_igboapi.py; do not edit by hand. Credits: More -> Audio credits. */\n")


def load_audio_js():
    """Return the current window.AUDIO map ({} only if data/audio.js is missing)."""
    if not os.path.exists(OUT_JS):
        return {}
    src = open(OUT_JS, encoding="utf-8").read()
    m = re.search(r"window\.AUDIO\s*=\s*(\{.*\})\s*;", src, re.S)
    if not m:  # never return {}: the next write would silently drop every entry
        sys.exit("data/audio.js exists but its format is not recognised; fix it (git can restore it). Nothing was written.")
    return json.loads(m.group(1))


def write_audio_js(entries):
    with open(OUT_JS, "w", encoding="utf-8", newline="\n") as f:
        f.write(HEADER)
        f.write("window.AUDIO = " + json.dumps(dict(sorted(entries.items())), ensure_ascii=False, indent=1) + ";\n")


def read_items():
    src = open(CURRICULUM, encoding="utf-8").read()
    items = []
    for line in src.splitlines():
        m = re.search(r'\{\s*ig:\s*"([^"]+)"', line)
        if not m:
            continue
        alt = []
        a = re.search(r"alt:\s*\[([^\]]*)\]", line)
        if a:
            alt = re.findall(r'"([^"]+)"', a.group(1))
        items.append((m.group(1), alt))
    return items


def tidy_author(a):
    """Lingua Libre credits read 'Speaker: X Recorder: Y'; shorten when X == Y."""
    m = re.match(r"Speaker:\s*(.+?)\s+Recorder:\s*(.+)$", a)
    if m and m.group(1) == m.group(2):
        return m.group(1)
    return a


def strip_html(s):
    s = re.sub(r"<[^>]+>", "", s or "")
    return " ".join(s.replace("&amp;", "&").replace("&#039;", "'").replace("&quot;", '"').split())


def main():
    prune = "--prune" in sys.argv
    previous = load_audio_js()  # first, so a damaged audio.js stops the run before any download
    print("Listing", CATEGORY)
    titles = list_category()
    index = {}  # normalised word -> [titles]
    for t in titles:
        m = re.match(r"File:LL-Q33578 \(ibo\)-([^-]+)-(.+)\.(wav|ogg|flac|mp3|webm)$", t)
        if m:
            index.setdefault(norm(m.group(2)), []).append(t)
    for v in index.values():
        v.sort()

    items = read_items()
    wanted = {}   # ig -> commons title
    unmatched = []
    for ig, alt in items:
        if ig in wanted or ig in NO_CLIP:
            continue
        alt = [w for w in alt if same_word(w, ig)]
        hit = next((index[norm(w)][0] for w in [ig] + alt if norm(w) in index), None)
        if hit:
            wanted[ig] = hit
        else:
            unmatched.append(ig)

    # Metadata + transcodes, 40 titles per request.
    meta = {}
    uniq = sorted(set(wanted.values()))
    for i in range(0, len(uniq), 40):
        batch = uniq[i:i + 40]
        d = api({"action": "query", "titles": "|".join(batch), "prop": "videoinfo",
                 "viprop": "url|size|mime|extmetadata|derivatives",
                 "viextmetadatafilter": "Artist|LicenseShortName|UsageTerms"})
        for p in d["query"]["pages"]:
            if p.get("videoinfo"):
                meta[p["title"]] = p["videoinfo"][0]
        print(f"  metadata {min(i + 40, len(uniq))}/{len(uniq)}")

    os.makedirs(AUDIO_DIR, exist_ok=True)
    out, skipped = {}, []
    for ig, title in wanted.items():
        if ig in previous and COMMONS not in previous[ig].get("source", ""):
            continue  # another source (e.g. family recording) already covers this word: don't download an unused clip
        info = meta.get(title)
        if not info:
            skipped.append(ig)
            continue
        url, ext = None, None
        for dv in info.get("derivatives", []):
            if "mp3" in dv.get("type", "") or dv.get("src", "").endswith(".mp3"):
                url, ext = dv["src"], ".mp3"
                break
        if not url and info.get("size", 1 << 30) <= MAX_ORIGINAL:
            url = info["url"]
            ext = os.path.splitext(urllib.parse.urlparse(url).path)[1].lower()
        if not url:
            skipped.append(ig)
            continue
        name = slug(norm(ig)) + ext
        path = os.path.join(AUDIO_DIR, name)
        if not os.path.exists(path) or os.path.getsize(path) == 0:
            data = get(url, binary=True)
            with open(path, "wb") as f:
                f.write(data)
            time.sleep(1.5)  # upload.wikimedia.org rate-limits bursts (HTTP 429)
        em = info.get("extmetadata", {})
        speaker = re.match(r"File:LL-Q33578 \(ibo\)-([^-]+)-", title).group(1)
        out[ig] = {
            "file": "audio/" + name,
            "author": tidy_author(strip_html(em.get("Artist", {}).get("value")) or speaker),
            "license": strip_html(em.get("LicenseShortName", {}).get("value")) or "see source",
            "source": "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_"), safe=":()"),
        }

    # Merge: keep entries from other sources; Lingua Libre entries are replaced.
    merged = {k: v for k, v in previous.items() if COMMONS not in v.get("source", "")}
    for k, v in out.items():
        merged.setdefault(k, v)  # never overwrite another source's entry (incl. source "parent" family recordings)
    for k in skipped:  # the API gave no info this run: keep the old entry and its file
        if k in previous:
            merged.setdefault(k, previous[k])

    # Our own stale clips (used by an old Commons entry, unused now): list them, delete only with --prune.
    used = {os.path.basename(v["file"]) for v in merged.values()}
    ours_before = {os.path.basename(v["file"]) for v in previous.values() if COMMONS in v.get("source", "")}
    stale = sorted(f for f in ours_before - used if os.path.exists(os.path.join(AUDIO_DIR, f)))
    for f in stale:
        print(("Deleting stale clip: " if prune else "Stale clip (kept; --prune deletes it): ") + f)
        if prune:
            os.remove(os.path.join(AUDIO_DIR, f))

    write_audio_js(merged)

    total = sum(os.path.getsize(os.path.join(AUDIO_DIR, f)) for f in used if os.path.exists(os.path.join(AUDIO_DIR, f)))
    print(f"\nCategory files: {len(titles)}  distinct words: {len(index)}")
    dropped = sorted(set(previous) - set(merged))
    print(f"Curriculum items: {len(items)}  Lingua Libre matched: {len(out)}  total in audio.js: {len(merged)}  unmatched: {len(unmatched)}  no small file: {len(skipped)}")
    print(f"Entries in audio.js before: {len(previous)}  dropped by this run: {len(dropped)}" + (": " + ", ".join(dropped) if dropped else ""))
    print(f"Audio folder: {len(used)} files, {total / 1048576:.2f} MB")
    unmatched = [w for w in unmatched if w not in merged]
    if unmatched:
        print("Unmatched (no clip from any source):", ", ".join(unmatched))
    if skipped:
        print("Skipped (no small version):", ", ".join(skipped))


if __name__ == "__main__":
    main()
