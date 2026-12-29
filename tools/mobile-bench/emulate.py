"""Offline lab smoke, never a phone. Requires locally installed Python Playwright, Chromium.
Usage: CHROME=/path/to/chromium python tools/mobile-bench/emulate.py static 390 [output-dir]
First run MW_BENCH=1 npm run build. Each invocation is a fresh browser context.
"""
import sys, json, os, hashlib, datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
mode,width=sys.argv[1],int(sys.argv[2])
assert mode in ('static','webgl') and width in (390,1350)
height={390:844,1350:875}[width]; dest=Path(sys.argv[3] if len(sys.argv)>3 else 'dist/bench-logs')/f'{mode}-{width}';dest.mkdir(parents=True,exist_ok=True)
pkg=Path('dist/mobile-performance').resolve(); sha=lambda data:hashlib.sha256(data).hexdigest()
manifest=json.loads((pkg/'manifest.json').read_text());assert sha((pkg/'index.html').read_bytes())==manifest['indexSHA256']
info={'mode':mode,'class':'Chromium desktop, touch and viewport emulation; NOT a physical phone','manifest':manifest,'size':[width,height],'steps':{},'screens':{},'exceptions':[],'captureDateUTC':datetime.datetime.now(datetime.timezone.utc).isoformat()}
def write(): (dest/'smoke.json').write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-gpu-watchdog','--allow-file-access-from-files']+(['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if mode=='webgl' else ['--disable-webgl']))
 page=b.new_page(viewport={'width':width,'height':height},has_touch=True,is_mobile=True,device_scale_factor=1)
 page.set_default_timeout(90000);page.on('pageerror',lambda e:info['exceptions'].append(str(e)))
 page.route('http**://**/*',lambda r:r.abort()); c=page.context.new_cdp_session(page)
 def go(query):
  page.goto((pkg/'index.html').as_uri()+'?class=emulation&run=smoke&'+query,wait_until='domcontentloaded',timeout=180000)
  page.locator('#loading').wait_for(state='hidden',timeout=420000)
  assert page.evaluate("document.body.classList.contains('live')")== (mode=='webgl')
 def t(q): page.locator(q).first.tap(timeout=90000)
 def step(k): print(k,mode,width,flush=True);write()
 def view():
  if mode=='static':page.locator('#vImage').evaluate('(e)=>e.decode()')
  else:page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
 def phase(label):
  for i in range(3):
   if label==page.locator('#vTime').get_attribute('title').split(' · ')[-1]:return
   t('#vTime')
  raise ValueError('wrong phase: '+label)
 def pic(name):
  assert page.evaluate("new URL(location.href).searchParams.get('visit')==='gates'")
  if name.endswith('night'):assert page.locator('#vTime').get_attribute('title').endswith('Ночь')
  if name.endswith('day'):assert page.locator('#vTime').get_attribute('title').endswith('День')
  view();buf=page.screenshot(type='jpeg',quality=71,timeout=90000);(dest/(name+'.jpg')).write_bytes(buf);info['screens'][name]=sha(buf)
 try:
  if mode=='webgl':
   step('before free navigation');go('#gates');step('free scene loaded')
   xy=page.evaluate("()=>{for(let y of [.3,.4,.50,.58])for(let x of [.40,.48,.53,.58])if(document.elementFromPoint(innerWidth*x,innerHeight*y)?.id==='world')return [innerWidth*x,innerHeight*y];throw Error('no world touch target')}")
   p=dict(x=xy[0],y=xy[1]); c.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[p]))
   for dx in [10,33,48]:c.send('Input.dispatchTouchEvent',dict(type='touchMove',touchPoints=[dict(x=p['x']+dx,y=p['y']+3)]))
   c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
   page.wait_for_function("window.stationBench.report().navigationToCameraMs!==null",timeout=90000)
   r=page.evaluate('stationBench.report()');info['steps']['trustedSingleFingerToDraw']={k:r[k] for k in ['firstDrawMs','firstFingerMoveMs','navigationToCameraMs','inputToCameraMs','events']}
   assert r['inputToCameraMs']>=0
   step('finger changed camera');t('#visitEntry');t('[data-open="gates"]');page.locator('#vTitle').wait_for()
  else:go('visit=gates&angle=1')
  assert page.evaluate("new URL(location.href).searchParams.get('visit')==='gates'");step('entered towers')
  view();base=page.locator('#vTitle').inner_text();pic('both-towers-day'); phase('Ночь');pic('both-towers-night')
  t('[data-camera="1"]'); view();clock=page.locator('#vTitle').inner_text();assert base!=clock and 'час' in clock.lower();pic('clock-night');phase('День');pic('clock-day')
  t('#vPair'); photo=page.locator('#vImage').evaluate('(e)=>e.decode().then(()=>[e.src.split("/").pop(),e.naturalWidth,e.naturalHeight])')
  assert photo[1]>0 and photo[2]>0
  page.set_viewport_size({'width':height,'height':width});page.wait_for_function('([w,h])=>innerWidth===w&&innerHeight===h',arg=[height,width])
  after=page.locator('#vImage').evaluate('(e)=>[e.src.split("/").pop(),e.naturalWidth,e.naturalHeight]');assert after==photo
  t('#vPlus');assert page.locator('#vImage').evaluate("e=>new DOMMatrix(getComputedStyle(e).transform).a")>1
  pic('gallery-rotated'); t('#vCenter');page.set_viewport_size({'width':width,'height':height});t('#vReturn')
  assert page.locator('#vTitle').inner_text()==clock
  t('#vRoute');assert page.locator('#sequence').is_visible()
  info['steps'].update(towers=base,clock=clock,photoBefore=photo,photoAfterRotate=after,zoomReturnedTo=clock,tourRestored=True)
  info['status']='pass';info['engine']=b.version
 finally:
  write(); b.close()
print(info['status'],dest,flush=True)
