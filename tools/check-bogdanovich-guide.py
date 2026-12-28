"""Check the guide chip in the offline build with no network or WebGL.
Usage: CHROME=/path/to/chrome-headless-shell python tools/check-bogdanovich-guide.py
Playwright Python is an optional acceptance tool, not a runtime dependency.
"""
from hashlib import sha256
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, re
base=Path(__file__).resolve().parents[1]
html=base/'dist/index.html'
out=base/'docs/qa-43'
def luminance(css):
    vals=[int(x)/255.0 for x in re.findall(r'\d+',css)[:3]]
    return sum(k*(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x,k in zip(vals,(.2126,.7152,.0722)))
def measure(button):
    vals=button.evaluate("""b=>{let s=getComputedStyle(b);return {color:s.color,background:s.backgroundColor,outline:s.outlineStyle,width:s.outlineWidth,focus:b.matches(':focus-visible'),stage:!!b.closest('#vStage')}}""")
    a,b=sorted([luminance(vals['color']),luminance(vals['background'])])
    vals['ratio']=round((b+.05)/(a+.05),2); assert vals['ratio']>=4.5 and not vals['stage'],vals
    return vals
results={'artifactSha256':sha256(html.read_bytes()).hexdigest(),'matrix':[]}
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-webgl','--disable-3d-apis','--disable-background-networking','--disable-dev-shm-usage'])
    results['chromium']=browser.version
    for width,height in [(390,844),(1350,875)]:
        context=browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce',device_scale_factor=1)
        page=context.new_page();page.goto(html.as_uri()+'?visit=bogdanovich&angle=3#bogdanovich',wait_until='domcontentloaded')
        button=page.locator('#vDetailSlot .vSpotLink');button.wait_for()
        row={'width':width,'height':height,'normal':measure(button)}
        button.hover();page.wait_for_timeout(400);row['hover']=measure(button)
        button.screenshot(path=out/f'{width}-hover.png',animations='disabled')
        page.mouse.down();page.wait_for_timeout(400);row['active']=measure(button);page.mouse.up()
        page.mouse.move(1,1);page.locator('.vHeading a').first.focus();page.keyboard.press('Tab')
        assert button.evaluate('e=>e===document.activeElement')
        row['focus']=measure(button);assert row['focus']['focus'] and row['focus']['outline']!='none'
        page.screenshot(path=out/f'{width}-focus.jpg',type='jpeg',quality=72)
        for key in ['Enter','Space']:
            dest=int(button.get_attribute('data-spot'));page.keyboard.press(key)
            assert f'{dest:02d} / 07' in page.locator('#vCounter').inner_text()
            assert button.evaluate('e=>e===document.activeElement')
            row[key]=dest
        page.keyboard.press('Tab');row['nextTab']=page.evaluate('document.activeElement.id');assert row['nextTab']=='vShare'
        context.close();results['matrix'].append(row)
    browser.close()
(out/'keyboard-contrast.json').write_text(json.dumps(results,indent=2,ensure_ascii=False)+'\n')
for row in results['matrix']:
    print(row['width'], {s: row[s]['ratio'] for s in ('normal','hover','active','focus')}, row['nextTab'])

