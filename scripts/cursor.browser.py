"""Replay the companion on the local homepage with real browser inputs."""
import argparse
import json
import math
import mimetypes
import subprocess
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parents[1]
CANVAS = "[data-companion]"
MODULES = {"player.js", "sprites.js", "tabby.js", "coat.js", "arrival.js"}


def homepage(page, revision=None, fallback=False):
    page.add_init_script("window.cursorFrames = []")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def serve(route):
        url = urlsplit(route.request.url)
        if url.hostname != "cursor.test":
            return route.abort()
        path = unquote(url.path).strip("/") or "index.html"
        file = REPO / "docs" / path
        if not file.is_file() or not file.resolve().is_relative_to(REPO / "docs"):
            return route.fulfill(status=404, body="Missing file")
        if fallback and file.name == "coat.js":
            return route.abort()
        if fallback and "/poses/" in url.path and file.name != "first.webp":
            return route.abort()
        kind = mimetypes.guess_type(file)[0] or "application/octet-stream"
        if file.name not in MODULES:
            return route.fulfill(path=file, content_type=kind)
        if revision:
            source = subprocess.check_output(
                ["git", "show", f"{revision}:docs/{path}"], cwd=REPO, text=True, encoding="utf-8"
            )
        else:
            source = file.read_text(encoding="utf-8")
        if file.name == "player.js":
            marker = "      const complete = renderPose(pixel, "
            assert marker in source
            source = source.replace(
                marker,
                """      window.cursorDraw = { next, index, look, view, x, y, size, destX, destY,
        at: duration / clips[next][1], windup: roll?.windup, remaining: roll?.remaining }
"""
                + marker,
            )
            marker = "      const visible = complete || "
            assert marker in source
            source = source.replace(
                marker,
                "      window.cursorFrames.push({ ...window.cursorDraw, complete, visiblePose: window.cursorPose });\n"
                + marker,
            )
        elif file.name == "sprites.js":
            marker = "        state.last = pose"
            assert marker in source
            source = source.replace(marker, marker + "\n        window.cursorPose = pose")
            marker = "  if (img) ctx.drawImage("
            assert marker in source
            source = source.replace(marker, "  window.cursorPose = { ...pose, reflected };\n" + marker)
        return route.fulfill(body=source, content_type="text/javascript")

    page.route("**/*", serve)
    page.goto("http://cursor.test/", wait_until="domcontentloaded")
    page.locator("h1").wait_for()
    page.clock.install()
    return errors


def frames(page):
    return page.evaluate("window.cursorFrames.splice(0)")


def advance(page, milliseconds):
    page.clock.run_for(milliseconds)


def click(page, button="left"):
    page.mouse.click(*page.evaluate("window.cursorPoint"), button=button)


def point(page, x, y, steps=1):
    page.mouse.move(x, y, steps=steps)
    page.evaluate("([x,y]) => window.cursorPoint = [x,y]", [x, y])


def phase_delta(a, b):
    return (a - b + 0.5) % 1 - 0.5


def angle_distance(a, b):
    return abs((a - b + 4) % 8 - 4) * 45


def press(page, name, button, impact):
    frames(page)
    click(page, button)
    advance(page, impact)
    sample = [f for f in frames(page) if f["next"] == name and f["complete"]]
    assert sample, name
    return sample


def burst(page, width, cadence, button="left", origin=820):
    advance(page, 770)
    point(page, origin - 57, 252)
    advance(page, 260)
    point(page, origin, 252, steps=4)
    advance(page, 300)
    frames(page)
    for index in range(8):
        x = origin - (width if index % 2 else 0)
        point(page, x, 252, steps=3)
        advance(page, 32)
        click(page, button=button)
        advance(page, cadence - 32)
    advance(page, 530)
    samples = frames(page)
    contacts = [f for f in samples if f["next"] == button and f["index"] == 8]
    offset = [f["destX"] for f in samples]
    return {
        "width": width, "cadence": cadence, "button": button,
        "turn": max(angle_distance(2, f["view"]) for f in samples),
        "travel": max(offset) - min(offset),
        "shakes": sum(f["next"] in ("purr", "dizzy") for f in samples),
        "landings": len(contacts),
        "error": max((impact_error(f) for f in contacts), default=None),
    }


def impact_error(frame):
    pose = frame["visiblePose"]
    if not pose:
        return None
    ids = {"left": [7], "right": [11], "both": [7, 11]}[frame["next"]]
    coords = [pose["points"][i] for i in ids]
    x, y, z = (sum(values) / len(coords) for values in zip(*coords))
    if pose.get("reflected"):
        x = -x
    return math.hypot(
        frame["destX"] + frame["size"] * x / 3.92,
        frame["destY"] + frame["size"] * (-(y - 0.96) * math.cos(0.278) + z * math.sin(0.278)) / 3.92,
    )


def joint_jump(first, last):
    a = first["visiblePose"]
    b = last["visiblePose"]
    return max(math.dist(v, w) for v, w in zip(a["points"], b["points"]))


def scenario(browser, args, fallback=False):
    page = browser.new_page(viewport={"width": 1440, "height": 910}, reduced_motion="no-preference")
    errors = homepage(page, args.revision, fallback=fallback)
    # Prevent document scroll while exercising the same browser wheel input.
    page.evaluate("document.documentElement.style.overflow = 'hidden'")
    point(page, 760, 252)
    page.wait_for_selector(CANVAS + ":not([hidden])")
    advance(page, 300)
    point(page, 800, 252, steps=4)
    advance(page, 310)
    before = frames(page)[-1]["view"]
    page.clock.pause_at(page.evaluate("Date.now()") + 32)
    frames(page)

    repeated = []
    for index, x in enumerate([800, 798, 800, 798, 800]):
        point(page, x, 252)
        sample = press(page, "left", "left", 260)
        strike = next(f for f in sample if f["index"] == 8)
        repeated.append(
            {"x": x, "view": strike["view"], "look": strike["look"], "error": impact_error(strike)}
        )
        if args.evidence and not fallback and index in (0, 1):
            page.screenshot(path=args.evidence / f"click-{index}.png", clip={"x": 660, "y": 150, "width": 280, "height": 210})
    sample = press(page, "left", "left", 256)
    first = next(f for f in press(page, "left", "left", 16) if f["index"] == 0)
    restart_jump = joint_jump(sample[-1], first)
    advance(page, 548)
    point(page, 730, 252, steps=8)
    advance(page, 340)
    opposite = press(page, "left", "left", 260)
    intentional = next(f for f in opposite if f["index"] == 8)["view"]
    advance(page, 300)
    point(page, 800, 252, steps=8)
    quick_turn = press(page, "left", "left", 390)
    turn_error = impact_error(next(f for f in quick_turn if f["index"] == 8))
    max_turn_step = max(angle_distance(a["view"], b["view"]) for a, b in zip(quick_turn, quick_turn[1:]))
    right = press(page, "right", "right", 260)
    both = press(page, "both", "middle", 290)
    advances = []
    for dy in (120, -120):
        advance(page, 760)
        frames(page)
        page.mouse.wheel(0, dy)
        advance(page, 580)
        before_reverse = frames(page)
        page.mouse.wheel(0, -dy)
        advance(page, 780)
        after_reverse = frames(page)
        started = [f for f in before_reverse if f["next"] == "roll" and f["complete"]]
        reversed_ = [f for f in after_reverse if f["next"] == "roll" and f["complete"]]
        assert started and reversed_, (dy, before_reverse[-2:])
        advances.append(
            {
                "dy": dy,
                "start": started[0]["at"],
                "before": started[-1]["at"],
                "after": reversed_[0]["at"],
                "turn": [round(f["at"], 3) for f in reversed_[:16]],
                "reverse_travel": sum(
                    phase_delta(last["at"], first["at"]) for first, last in zip(reversed_[6:15], reversed_[7:16])
                ),
                "poseJump": joint_jump(started[-1], reversed_[0]),
                "finished": after_reverse[-1]["next"] != "roll",
                "scrollY": page.evaluate("scrollY"),
            }
        )
    point(page, 90, 250)
    advance(page, 250)
    point(page, 108, 250, steps=3)
    advance(page, 250)
    boundary = []
    for x in (108, 104, 108, 104):
        point(page, x, 250)
        strike = next(f for f in press(page, "left", "left", 260) if f["index"] == 8)
        boundary.append(strike["view"])
    bursts = [burst(page, *args_) for args_ in (
        (6, 260), (15, 260), (38, 475), (80, 80), (175, 260), (80, 140, "right")
    )]
    # At 20 fps the normal sampling sequence visits frame 7 then 9. The
    # contact pose, its screen coordinate and its sound must survive that gap.
    slow = {}
    for key, button, interval, contact in [("left", "left", 50, 8), ("right", "right", 50, 8), ("both", "middle", 60, 10)]:
        advance(page, 600)
        frames(page)
        click(page, button)
        for _ in range(11):
            page.clock.fast_forward(interval)
        samples = [f for f in frames(page) if f["next"] == key and f["complete"]]
        hits = [impact_error(f) for f in samples if f["index"] == contact]
        slow[key] = {"step_ms": interval, "frames": [f["index"] for f in samples], "errors": hits}
    # Holding down across a real drag is separate from alternating clicks.
    advance(page, 700)
    point(page, 850, 252)
    advance(page, 300)
    page.mouse.down()
    for i in range(1, 14):
        point(page, 850 - i * 9, 252)
        advance(page, 26)
    page.mouse.up()
    drag_turn = angle_distance(2, frames(page)[-1]["view"])
    sizes = {}
    for selector in ("body", ".floor-case", ".tea", ".today", ".mast nav a:nth-child(2)"):
        r = page.locator(selector).bounding_box()
        point(page, r["x"] + r["width"]/2, r["y"] + r["height"]/2)
        advance(page, 300)
        sizes[selector] = frames(page)[-1]["size"]
    page.clock.resume()

    box = page.locator(".floor-case")
    rect = box.bounding_box()
    assert rect, "The original box drag entry is missing"
    x, y = rect["x"] + rect["width"] / 2, rect["y"] + rect["height"] / 2
    point(page, x, y)
    page.mouse.down()
    point(page, min(1400, x + 76), max(100, y - 38), steps=8)
    assert box.get_attribute("data-carrying") is not None
    page.wait_for_function("document.querySelector('[data-companion]').dataset.action === 'push'")
    page.keyboard.press("Escape")
    assert box.get_attribute("data-carrying") is None
    assert page.locator(CANVAS).is_hidden()
    page.wait_for_timeout(100)
    assert page.locator(CANVAS).is_hidden()
    page.mouse.up()

    page.keyboard.press("Tab")
    assert page.locator(CANVAS).is_hidden()
    point(page, 808, 250)
    page.wait_for_selector(CANVAS + ":not([hidden])")
    page.emulate_media(reduced_motion="reduce")
    page.locator(CANVAS).wait_for(state="hidden")
    page.locator("[data-player-switch]").click()
    point(page, 805, 250)
    page.wait_for_selector(CANVAS + ":not([hidden])")
    page.reload(wait_until="domcontentloaded")
    point(page, 807, 250)
    page.wait_for_selector(CANVAS + ":not([hidden])")
    assert not errors, errors
    result = {
        "baseline_view": before,
        "bursts": bursts,
        "slow": slow,
        "drag_turn": drag_turn,
        "sizes": sizes,
        "repeated": repeated,
        "max_click_turn_degrees": max(angle_distance(before, f["view"]) for f in repeated),
        "same_click_pose_jump": restart_jump,
        "intentional_turn_degrees": angle_distance(before, intentional),
        "quick_turn_degrees": angle_distance(intentional, quick_turn[-1]["view"]),
        "max_turn_step_degrees": max_turn_step,
        "turn_click_error_px": turn_error,
        "edge_click_turn_degrees": max(angle_distance(boundary[0], view) for view in boundary),
        "right_error_px": impact_error(next(f for f in right if f["index"] == 8)),
        "both_error_px": impact_error(next(f for f in both if f["index"] == 10)),
        "roll": advances,
    }
    page.close()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--revision", help="Replay the companion modules from a Git revision")
    parser.add_argument("--evidence", type=Path, help="Write screenshots and measurements here")
    parser.add_argument("--report-only", action="store_true", help="Record measurements without asserting fix")
    parser.add_argument("--fallback", action="store_true", help="Block vector rendering and WebGL")
    parser.add_argument("--browser", choices=("chromium", "firefox", "webkit"), default="chromium")
    args = parser.parse_args()
    if args.evidence:
        args.evidence.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        engine = getattr(playwright, args.browser)
        browser = engine.launch(args=["--disable-webgl"] if args.fallback and args.browser == "chromium" else [])
        result = scenario(browser, args, fallback=args.fallback)
        result["browser"] = f"{args.browser} {browser.version}"
        browser.close()
    report = json.dumps(result, ensure_ascii=False, indent=2)
    print(report)
    if args.evidence:
        (args.evidence / "measurements.json").write_text(report + "\n", encoding="utf-8")
    if args.report_only:
        return
    assert result["max_click_turn_degrees"] <= 5, result
    assert result["edge_click_turn_degrees"] <= 5, result
    for trial in result["slow"].values():
        assert len(trial["errors"]) == 1 and trial["errors"][0] < 1, trial
    for trial in result["bursts"]:
        assert trial["turn"] <= 5 and trial["shakes"] == 0, trial
        assert trial["travel"] < 14 and trial["landings"] >= 2 and trial["error"] < 1, trial
    assert result["drag_turn"] >= 130, result
    assert set(result["sizes"].values()) == {171}, result
    if not args.fallback:
        assert result["same_click_pose_jump"] < 0.005, result
        assert result["max_turn_step_degrees"] <= 30, result
    assert result["intentional_turn_degrees"] >= 130, result
    assert result["quick_turn_degrees"] >= 130, result
    assert max(f["error"] for f in result["repeated"]) < 1, result
    assert result["turn_click_error_px"] < 1, result
    assert result["right_error_px"] < 1 and result["both_error_px"] < 1, result
    for roll in result["roll"]:
        assert roll["finished"] and roll["scrollY"] == 0, roll
        assert roll["reverse_travel"] * roll["dy"] < -5, roll


if __name__ == "__main__":
    main()
