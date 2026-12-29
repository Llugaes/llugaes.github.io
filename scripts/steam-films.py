"""Build the shelf's video-only index from public Steam storefront metadata.

Run with an external cache directory. Only manifest paths are shipped, no movie
files, credentials, account state or requests to the store from the browser.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import math
from pathlib import Path
import re
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
APP = re.compile(r"^steam-(\d+)$")
MASTER = re.compile(r"^(\d+)/(\d+/[a-f0-9]+/\d+)/hls_264_master\.m3u8$")
VIDEO = re.compile(r"^hls_264_(\d+)_video\.m3u8$")
CDNS = ("akamai", "fastly")
LOOKUP = json.loads((ROOT / "scripts/film-sources.json").read_text(encoding="utf-8"))


def get(url, cors=False):
    request = Request(url, headers={"User-Agent": "LoftFilmIndex/1.0 (public Steam trailer metadata)"})
    with urlopen(request, timeout=12) as response:
        if cors and response.headers.get('Access-Control-Allow-Origin') != "*":
            raise ValueError("no cross-origin access")
        return response.read(1_000_000).decode('utf-8-sig')


def store(apps, language="schinese"):
    data = {"ids": [{"appid": n} for n in apps], "context": {"language": language, "country_code":"US"},
            "data_request": {"include_trailers": True, "include_basic_info": True}}
    query = urlencode({"input_json": json.dumps(data, separators=(",", ":"))})
    raw = get("https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?" + query)
    return json.loads(raw)["response"]["store_items"]


def source(row):
    trailers = row.get("trailers", {})
    seen = set()
    for film in trailers.get("highlights", []) + trailers.get("other_trailers", []):
        for stream in film.get("adaptive_trailers", []):
            path = stream.get("cdn_path", "")
            match = MASTER.fullmatch(path)
            if not match or path in seen or int(match[1]) != row["id"]:
                continue
            seen.add(path)
            name = film.get("trailer_name", "")
            # Prefer gameplay and launch trailers to dev diaries or soundtracks.
            score = int(bool(re.search(r'gameplay|launch|实机|发售|上市', name, re.I)))
            score -= 4 * int(bool(re.search(r'soundtrack|music video|ost\b|interview|dev diary|DLC|音乐', name, re.I)))
            if film.get("trailer_id") == LOOKUP["preferred"].get(str(row["id"]), -1):
                score += 20
            yield score, path, name


def inspect(path, cdn):
    base = f"https://video.{cdn}.steamstatic.com/store_trailers/"
    master = get(base + path, cors=True).splitlines()
    options = []
    for a, b in zip(master, master[1:]):
        video, height = VIDEO.fullmatch(b.strip()), re.search(r'RESOLUTION=\d+x(\d+)', a)
        if video and height and "avc1" in a:
            options.append((abs(int(height[1]) - 360), int(video[1]), int(height[1])))
    if not options:
        raise ValueError("no AVC video track")
    _, track, height = min(options)
    directory = path.rsplit('/', 1)[0]
    variant = get(base + directory + f"/hls_264_{track}_video.m3u8", cors=True)
    if not variant.startswith('#EXTM3U') or '#EXT-X-ENDLIST' not in variant or '#EXT-X-KEY' in variant or '_audio' in variant:
        raise ValueError("not a complete video playlist")
    length = sum(map(float, re.findall(r'#EXTINF:([\d.]+)', variant)))
    if not math.isfinite(length) or length < 3:
        raise ValueError("invalid length")
    return {"path":directory, "track":track, "duration":round(length, 1), "height":height, "cdn":cdn}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--catalog", type=Path, default=ROOT/"docs/journal-fallback.json")
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--build", action="store_true", help="Write the site's catalog after checking all manifests")
    args = parser.parse_args()
    games = json.loads(args.catalog.read_text(encoding='utf-8'))["games"]
    ids = list(dict.fromkeys([int(m[1]) for g in games if (m := APP.fullmatch(g["id"]))] + list(LOOKUP['appIds'].values())))
    args.cache.mkdir(parents=True, exist_ok=True)
    def file(n, kind):
        return args.cache / f"{n}-{kind}.json"
    def write(path, data):
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    missing = [n for n in ids if args.refresh or not file(n, 'meta').exists()]
    pending = set(missing)
    for pos in range(0, len(missing), 30):
        batch = missing[pos:pos+30]
        try:
            for row in store(batch):
                if row.get("id") in batch:
                    write(file(row["id"], 'meta'), row)
                    pending.discard(row["id"])
        except Exception as err:
            print("Metadata", pos, str(err), flush=True)
        time.sleep(.4)
    def check(app):
        dest = file(app, "video")
        info = file(app, "meta")
        if app in pending or not info.exists():
            return False
        item = json.loads(info.read_text(encoding="utf-8"))
        films = sorted(source(item), key=lambda t: -t[0])
        if not args.refresh and dest.exists() and films:
            current = json.loads(dest.read_text(encoding="utf-8"))
            if films[0][1].startswith(current['path'] + "/"):
                return True
        error = ""
        for _, path, name in films[:3]:
            for cdn in CDNS:
                try:
                    video = inspect(path, cdn)
                    write(dest, dict(video, title=name))
                    return True
                except Exception as err:
                    error = str(err)
        if error:
            print("No playable track", app, error, flush=True)
        return False
    if pending:
        raise RuntimeError(f"Missing fresh metadata for {sorted(pending)}. Keep the existing catalog.")
    verified = set()
    with ThreadPoolExecutor(5) as pool:
        for i, found in enumerate(pool.map(check, ids), 1):
            if found:
                verified.add(ids[i - 1])
            if i % 25 == 0 or i == len(ids):
                print("Checked", i, "of", len(ids), "verified", len(verified), flush=True)
    if args.build:
        failed = [n for n in ids if n not in verified and file(n, "video").exists()]
        if failed:
            raise RuntimeError(f"Previous streams could not be verified for {failed}. Keep the existing catalog.")
        rows = []
        for game in games:
            key = game['id']
            direct = APP.fullmatch(key)
            app = int(direct[1]) if direct else None
            if app not in verified:
                app = LOOKUP['appIds'].get(key)
            if app not in verified:
                print("No direct film:", key, game["title"])
                continue
            film = json.loads(file(app, 'video').read_text(encoding="utf-8"))
            if not film['path'].startswith(str(app) + '/') or film['cdn'] not in CDNS:
                raise ValueError(key)
            row = [key, game["title"], film['path'], film['track'], film['duration']]
            if film['cdn'] != CDNS[0]:
                row.append(film['cdn'])
            rows.append(json.dumps(row, ensure_ascii=False, separators=(",", ":")))
        if len(rows) < len(games) * .9:
            raise RuntimeError("Too many missing films. Inspect manifests before updating.")
        official = json.dumps(LOOKUP["official"], ensure_ascii=False, indent=2)
        output = ("// Generated by scripts/steam-films.py. Game, title, Steam path, video track, duration, optional CDN.\n"
                  "export const trailers = [\n  " + ",\n  ".join(rows) + "\n]\n"
                  "export const official = " + official + "\n")
        (ROOT / 'docs/loft/screenings.js').write_text(output, encoding='utf-8', newline='\n')
        print("Films:", len(rows), "of", len(games))


if __name__ == "__main__":
    main()
