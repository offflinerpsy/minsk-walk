"""Supplementary visual inspection on slow software GL. Never a performance benchmark."""
import os,sys,json,hashlib,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
from io import BytesIO
w=int(sys.argv[1]);h={390:844,1350:875}[w];pkg=Path('dist/mobile-performance').resolve();out=Path(sys.argv[2])/f'webgl-{w}';out.mkdir(parents=True,exist_ok=True)
D={'purpose':'visual inspection only, real app draw advanced on demand; not a speed test','viewport':[w,h],'manifest':json.loads((pkg/'manifest.json').read_text()),'screens':{},'exceptions':[]}
pace="""(()=>{const native=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window),q=new Map();let no=10,armed=0;window.__hold=false;
const flush=t=>{const v=Array.from(q.values());q.clear();for(const f of v)f.call(window,t)};
const schedule=()=>{if(!armed&&!window.__hold)armed=native(t=>{armed=0;if(!window.__hold){flush(t);if(q.size)schedule()}})};
window.requestAnimationFrame=cb=>{let id=++no;q.set(id,cb);schedule();return id};window.cancelAnimationFrame=id=>q.delete(id);
window.__advance=()=>{if(armed)cancel(armed);armed=0;flush(performance.now())}})()"""
def save(): (out/'visual.json').write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-gpu-watchdog','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--allow-file-access-from-files'])
 p=b.new_page(viewport={'width':w,'height':h},has_touch=True,device_scale_factor=1);p.set_default_timeout(180000);p.add_init_script(pace);p.on('pageerror',lambda e:D['exceptions'].append(str(e)))
 p.route('http**://**/*',lambda r:r.abort());c=p.context.new_cdp_session(p)
 def advance():p.evaluate('()=>__advance()')
 def click(selector):p.eval_on_selector(selector,'e=>e.click()')
 def phase(s):
  for i in range(3):
   if p.locator('#vTime').get_attribute('title').endswith(s):return
   click('#vTime')
  raise RuntimeError('phase '+s)
 def pic(name):
  advance()
  bs=base64.b64decode(c.send('Page.captureScreenshot',dict(format='jpeg',quality=70,fromSurface=True,captureBeyondViewport=False,optimizeForSpeed=True))['data'])
  (out/(name+'.jpg')).write_bytes(bs);D['screens'][name]={'size':Image.open(BytesIO(bs)).size,'sha256':hashlib.sha256(bs).hexdigest(),'view':p.locator('#vTitle').inner_text(),'phase':p.locator('#vTime').get_attribute('title')};save();print(name,flush=True)
 try:
  p.goto((pkg/'index.html').as_uri()+'?visit=gates&angle=1',wait_until='domcontentloaded',timeout=180000)
  p.locator('#loading').wait_for(state='hidden',timeout=420000);p.locator('#vTitle').wait_for()
  assert p.evaluate("new URL(location.href).searchParams.get('visit')==='gates' && document.body.classList.contains('live') && document.getElementById('vImage').hidden")
  p.evaluate('()=>{window.__hold=true}');print('real visit ready; stationary capture',w,flush=True)
  first=p.locator('#vTitle').inner_text();phase('День');pic('both-towers-day');phase('Ночь');pic('both-towers-night')
  click('[data-camera="1"]');clock=p.locator('#vTitle').inner_text();assert 'час' in clock.lower() and first!=clock
  pic('clock-night');phase('День');pic('clock-day');click('#vPair')
  photo=p.locator('#vImage').evaluate("e=>e.decode().then(()=>[e.src.split('/').pop(),e.naturalWidth,e.naturalHeight])")
  p.set_viewport_size({'width':h,'height':w});advance();assert p.evaluate('innerWidth')==h
  click('#vPlus');assert p.locator('#vImage').evaluate("e=>new DOMMatrix(getComputedStyle(e).transform).a")>1;pic('gallery-rotated')
  after=p.locator('#vImage').evaluate("e=>[e.src.split('/').pop(),e.naturalWidth,e.naturalHeight]");assert after==photo
  click('#vCenter');p.set_viewport_size({'width':w,'height':h});advance();click('#vReturn');assert p.locator('#vTitle').inner_text()==clock
  click('#vRoute');assert p.locator('#sequence').is_visible()
  D.update(status='pass',photo=photo,photoAfterRotation=after,returnedTo=clock,tourRestored=True,engine=b.version)
 finally:save();b.close()
