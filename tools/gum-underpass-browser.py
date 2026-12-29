"""Exercise both viewport sizes against the exact standalone build. Requires Playwright."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--chrome", required=True)
parser.add_argument("--mode", choices=["fallback", "webgl"], required=True)
parser.add_argument("--quick-live", action="store_true", help="Reuse one live scene and skip PNG capture")
parser.add_argument("--single-desktop-day", action="store_true", help="Repeat exact wide-day without reusing a narrow scene")
parser.add_argument("--report", required=True, type=Path)
a = parser.parse_args()
live = a.mode == "webgl"
quick = live and a.quick_live
build = Path(__file__).resolve().parents[1] / "dist/index.html"
app, build_sha = build.as_uri(), sha256(build.read_bytes()).hexdigest()
screens = a.report.parent
screens.mkdir(parents=True, exist_ok=True)
results = []

gallery = """async () => {
  const $=s=>document.getElementById(s), button=$('trailPhoto'), bar=$('trailBar')
  const before=Number(bar.value), compass=$('compass').toDataURL()
  const b=button.getBoundingClientRect()
  if(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('button')!==button)
    throw Error('Photo control not reachable at this viewport')
  button.click()
  if(!$('dialog').open) throw Error('Photo did not open')
  const picture=$('picture')
  if(!picture) throw Error('No actual photo in the expected GUM gallery')
  await picture.decode()
  const text=$('photoText').innerText
  if(!text.includes('Homoatrox')||!picture.naturalWidth)
    throw Error('Wrong or broken photo')
  $('close').click()
  if($('dialog').open||Number(bar.value)!==before||$('compass').toDataURL()!==compass)
    throw Error('Gallery lost the route or viewing direction')
  return {galleryReturnedToMetres:before,sameCompassRaster:true,galleryCaption:text}
}"""
with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=a.chrome, args=[
        '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
        '--disable-background-networking', '--disable-dev-shm-usage',
    ] if live else ['--disable-webgl', '--disable-dev-shm-usage', '--disable-background-networking'])
    page = None
    for width, height in ([(1350, 875)] if a.single_desktop_day else [(390, 844), (1350, 875)]):
        reused = quick and page is not None
        if reused:
            page.set_viewport_size({'width': width, 'height': height})
            errors.clear()
        else:
            ctx = browser.new_context(viewport={'width': width, 'height': height}, reduced_motion='reduce', service_workers='block')
            ctx.route('**/*', lambda route: route.abort() if route.request.url.startswith(('http:', 'https:')) else route.continue_())
            errors = []
            ctx.on('weberror', lambda err: errors.append(str(err.error)))
            page = ctx.new_page()
        page.set_default_timeout(90000)
        row = {"viewport": [width, height], "mode": a.mode, "browser": browser.version, "buildSHA256": build_sha, "phases": []}
        for phase in (('day',) if a.single_desktop_day else ('day', 'night')):
            start = not live or (phase == 'day' and not reused)
            if start:
                query = '?walk=avenue&metres=1115' + ('&back=1' if live else '') + ('&time=night' if phase == 'night' else '')
                page.goto(app + query + '#gum', wait_until='domcontentloaded')
                page.wait_for_function("document.getElementById('loading').hidden && !document.getElementById('trailPanel').hidden", timeout=210000)
            else:
                target = 'Ночь' if phase == 'night' else 'День'
                result = page.locator('#time').evaluate(
                    '(el,want)=>{for(let i=0;i<3&&!el.getAttribute("aria-label").includes(want);i++)el.click();return el.getAttribute("aria-label")}', target)
                assert target in result
                page.locator('#trailBar').evaluate("el=>{el.value='1115';el.dispatchEvent(new Event('input'))}")
            assert page.evaluate("[innerWidth,innerHeight]") == [width, height]
            assert page.evaluate("document.body.classList.contains('live')") == live
            assert page.locator('#trailPanel').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            meter = lambda: float(page.locator('#trailBar').evaluate('el=>el.value'))
            before = meter()
            if live:
                assert before == 1115 and 'back=1' in page.url and '#gum' in page.url
                assert 'переход' in page.locator('#trailHint').inner_text().lower()
                if a.single_desktop_day:
                    page.wait_for_function("""([width,height])=>{
                        const gl=document.getElementById('world').getContext('webgl2');
                        return gl&&!gl.isContextLost()&&gl.drawingBufferWidth===width&&gl.drawingBufferHeight===height;
                    }""", arg=[width,height], timeout=120000)
                renderer = page.locator('#world').evaluate("el=>{const gl=el.getContext('webgl2');return gl&&!gl.isContextLost()?{width:gl.drawingBufferWidth,height:gl.drawingBufferHeight}:null;}")
                assert renderer and all(renderer.values())
                if a.single_desktop_day:
                    assert renderer == {"width": width, "height": height}
            else:
                assert abs(before - 1047.5242092702176) < .001
                assert page.locator('#still').evaluate('el=>el.decode().then(()=>el.naturalWidth)') > 0
                renderer = None
            if not quick:
                page.screenshot(path=screens / f"{width}-{a.mode}-{phase}.png", timeout=120000)
            result = page.evaluate(gallery)
            assert result["galleryReturnedToMetres"] == before
            if live:
                page.locator('#trailPlay').evaluate('el=>el.click()')
                page.wait_for_function("Number(document.getElementById('trailBar').value)<1114.9", timeout=45000)
                page.locator('#trailPlay').evaluate('el=>el.click()')
                assert meter() < before
            moved = meter()
            map_ok = page.evaluate("""() => {
                const $=s=>document.getElementById(s)
                $('trailMap').click();if($('atlas').hidden)return false;
                $('closeMap').click();return $('atlas').hidden&&!$('trailPanel').hidden;
            }""")
            assert map_ok and meter() == moved
            row["phases"].append({"phase": phase, **result, "afterBackwardMovementMetres": moved, "webglBuffer": renderer, "mapReturns": True})
            print(json.dumps({"viewport": [width, height], "mode": a.mode, "phase": phase, "passed": True}, ensure_ascii=False), flush=True)
        assert not errors, errors
        if not quick:
            ctx.close()
        results.append(row)
        print(json.dumps(row, ensure_ascii=False), flush=True)
    browser.close()
a.report.write_text(json.dumps(results, indent=2, ensure_ascii=False) + '\n')
