"""Measure the actual restored static postcard, distance and URL across phone orientation."""
import json,sys,hashlib,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
r=Path(__file__).resolve().parents[1];f=r/'dist/index.html';out={'buildSha256':hashlib.sha256(f.read_bytes()).hexdigest(),'profile':'390x844 touch, fallback'}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=sys.argv[1],args=['--no-sandbox','--disable-webgl','--disable-gpu','--disable-background-networking']);page=b.new_page(viewport={'width':390,'height':844},has_touch=True,reduced_motion='reduce');page.route('http**://**/*',lambda r:r.abort());page.goto(f.as_uri()+'?walk=kupala-museum&time=dusk#kupala-museum',wait_until='load')
 page.locator('#trailNext').tap();page.locator('#trailNext').tap();rows=[]
 for width,height in [(390,844),(844,390),(390,844)]:
  page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(200)
  bar=page.locator('#trailBar');j=page.locator('#still');img=j.evaluate('async e=>{await e.decode();return e.src}');assert img.startswith('data:');rows.append({'viewport':[width,height],'m':bar.input_value(),'url':page.evaluate('location.search+location.hash'),'currentFrame':hashlib.sha256(base64.b64decode(img.split(',',1)[1])).hexdigest(),'routeVisible':page.locator('#trailPanel').is_visible()})
 b.close()
assert all([p['m'],p['url'],p['currentFrame'],p['routeVisible']]==[rows[0]['m'],rows[0]['url'],rows[0]['currentFrame'],True] for p in rows)
out['beforeDuringAfter']=rows;print(json.dumps(out,ensure_ascii=False,indent=2))
