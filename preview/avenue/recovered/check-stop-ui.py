"""Test deliberate closed-end UX and actual return via the same isolated app."""
import argparse,hashlib,json,math
from pathlib import Path
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('html',type=Path);ap.add_argument('out',type=Path);a=ap.parse_args()
a.out.mkdir(exist_ok=True,parents=True)
url=a.html.resolve().as_uri()
receipt={'HTML_SHA256':hashlib.sha256(a.html.read_bytes()).hexdigest(),'trials':[],'errors':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/mw-shared-chrome/chrome-headless-shell-linux64/chrome-headless-shell',args=['--no-sandbox','--disable-webgl','--disable-gpu','--disable-dev-shm-usage'])
 for width,height in [(390,844),(1350,875)]:
  c=b.new_context(viewport={'width':width,'height':height},has_touch=width==390,is_mobile=width==390,reduced_motion='reduce',device_scale_factor=1)
  g=c.new_page();g.route('http**',lambda r:r.abort());g.on('pageerror',lambda e:receipt['errors'].append(str(e)));g.set_default_timeout(12_000)
  for track,limit,tag in [('preview-avenue',457.640893,'october'),('victory-rim',61.292965,'victory')]:
   for side in ['west','east']:
    marker=0 if side=='west' else limit-.0001
    g.goto(url+f'?walk={track}&metres={marker}#{tag}',wait_until='domcontentloaded')
    g.locator('#loading').wait_for(state='hidden')
    panel=g.locator('#trailGuard');panel.wait_for(state='visible')
    assert panel.get_attribute('data-side')==side,(track,side,panel.inner_text())
    assert g.locator('#trailGuardTitle').inner_text().startswith('Стоп')
    before=float(g.locator('#trailBar').input_value())
    assert abs(before-(0 if side=='west' else limit))<.005,(track,side,before)
    file=a.out/f'{width}-{track}-{side}.jpg'
    g.screenshot(path=str(file),type='jpeg',quality=87)
    button=g.locator('#trailGuardReturn')
    if width==390:button.tap()
    else:button.press('Enter')
    after=float(g.locator('#trailBar').input_value())
    if side=='west':assert after>before
    else:assert after<before
    assert 0<=after<=limit+.001
    assert g.locator('#trailPanel').is_visible()
    assert 'walk='+track in g.url
    rt=g.locator('#trailTitle').inner_text()
    receipt['trials'].append({'width':width,'height':height,'track':track,'side':side,'firstMetres':before,'returnMetres':after,'returnsToDiscreteScene':rt,'input':'touch' if width==390 else 'keyboard Enter','file':file.name})
  c.close()
 b.close()
(a.out/'guards.json').write_text(json.dumps(receipt,indent=2,ensure_ascii=False)+'\n')
assert len(receipt['trials'])==8 and not receipt['errors']
