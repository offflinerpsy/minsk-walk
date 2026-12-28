"""Map entry, four fallback images, and a real keyboard/contrast smoke on dist.

Usage: python tools/music44-map-check.py /path/to/chrome
Uses Python Playwright; all data in dist/index.html is local.
"""
import json
import sys
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
from playwright.sync_api import sync_playwright


def checksum(data):
    return sha256(data).hexdigest()


def css_contrast(button):
    return button.evaluate("""el => {
        const css = getComputedStyle(el);
        const lum = color => {
            const [r, g, b] = color.match(/[0-9.]+/g).slice(0, 3).map(Number)
                .map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
            return .2126 * r + .7152 * g + .0722 * b;
        };
        const fg = lum(css.color), bg = lum(css.backgroundColor);
        return { fg: css.color, bg: css.backgroundColor, ratio: (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05)
        };
    }""")


root = Path(__file__).resolve().parents[1]
standalone = root / "dist/index.html"
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=str(Path(sys.argv[1]).resolve()),
        args=["--no-sandbox", "--disable-webgl", "--disable-background-networking"],
    )
    page = browser.new_page(viewport={"width": 1350, "height": 875}, reduced_motion="reduce")
    page.goto(standalone.as_uri() + "#gates", wait_until="domcontentloaded", timeout=90000)
    loc = page.locator
    loc("#loading").wait_for(state="hidden")
    evidence = {"build": checksum(standalone.read_bytes()), "cards": {}}

    def assert_selected():
        assert loc("#name").inner_text() == "Музыкальный переулок"

    def snapshot(label, ref):
        image = loc("#still")
        image.evaluate("i => i.decode()")
        actual = checksum(b64decode(image.get_attribute("src").split(",", 1)[1]))
        assert actual == checksum((root / "public" / ref).read_bytes()), ref
        evidence["cards"][label] = actual

    query = loc("#query")
    query.fill("Дом Ключинского")
    query.press("Enter")
    assert_selected()
    evidence["query"] = "Дом Ключинского → Музыкальный переулок"

    snapshot("day / aerial", "views/music.jpg")
    loc("#walk").click()
    snapshot("day / pedestrian", "street/music.jpg")
    loc("#time").click()
    snapshot("night / pedestrian", "night/street/music.webp")
    loc("#fly").click()
    snapshot("night / aerial", "night/views/music.webp")

    loc("#next").click()
    neighbor = loc("#name").inner_text()
    assert neighbor != "Музыкальный переулок"
    loc("#prev").click()
    assert_selected()
    loc("#map").click()
    pin = loc("#labels button[aria-label='Музыкальный переулок']")
    pin.focus()
    pin.press("Enter")
    assert loc("#atlas").is_hidden()
    assert_selected()
    loc("#read").click()
    assert loc("#vTitle").inner_text() == "С Герцена: дом №1"

    marker = loc("#vDetailSlot .vSpotLink")
    evidence["guideContrast"] = {"rest": css_contrast(marker)}
    marker.hover()
    page.wait_for_timeout(350)
    evidence["guideContrast"]["hover"] = css_contrast(marker)
    page.mouse.down()
    page.wait_for_timeout(350)
    evidence["guideContrast"]["active"] = css_contrast(marker)
    page.mouse.move(0, 0)
    page.mouse.up()
    marker.press("Shift+Tab")
    page.keyboard.press("Tab")
    assert marker.evaluate("el => el.matches(':focus-visible')")
    evidence["guideContrast"]["focus"] = css_contrast(marker)
    assert min(v["ratio"] for v in evidence["guideContrast"].values()) >= 4.5
    page.keyboard.press("Enter")
    assert loc("#vTitle").inner_text() == "Вниз по Музыкальному"
    assert marker.evaluate("el => el === document.activeElement")
    page.keyboard.press("Space")
    assert loc("#vTitle").inner_text() == "№3: верхний вход"
    evidence["keyboard"] = "Tab → Enter → Space: виды 1 → 2 → 3; после Enter фокус остался на кнопке"

    loc("#vClose").click()
    assert_selected()
    evidence.update(map="focus + Enter on place", neighborOutAndBack=neighbor,
                    cardVisitClosedTo=loc("#name").inner_text())
    print(json.dumps(evidence, ensure_ascii=False, indent=2))
    browser.close()
