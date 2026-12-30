"""Serial, CPU-only baseline/stage comparison. RAF cadence is not GPU frame time."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import argparse,json,statistics,time
p=argparse.ArgumentParser()
p.add_argument('main',type=Path);p.add_argument('group',type=Path)
a=p.parse_args()
out=[]
with sync_playwright() as i:
 browser=i.chromium.launch(executable_path='/tmp/mw-shared-chrome/chrome-headless-shell-linux64/chrome-headless-shell',args=['--no-sandbox','--no-zygote','--disable-dev-shm-usage','--disable-webgl','--disable-gpu'])
 for w,h in [(390,844),(1350,875)]:
  for (name,f,path) in [('main',a.main,'?walk=avenue&metres=1439.595342#october'),('section',a.group,'?walk=preview-avenue&metres=203.3#october')]:
   for j in range(3):
    profile=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,is_mobile=w==390,has_touch=w==390,reduced_motion='reduce')
    pg=profile.new_page();pg.route('http**',lambda r:r.abort())
    t=time.monotonic();pg.goto(f.resolve().as_uri()+path,wait_until='domcontentloaded')
    pg.locator('#trailPanel').wait_for(state='visible')
    pg.locator('#loading').wait_for(state='hidden')
    readiness=(time.monotonic()-t)*1000
    t=time.monotonic();d0=pg.locator('#trailBar').evaluate('x=>x.value')
    selector=next((q for q in ("#trailPrev","#trailNext") if pg.locator(q).is_enabled()),None)
    if selector:pg.locator(selector).click(timeout=3000)
    d1=pg.locator('#trailBar').evaluate('x=>x.value')
    elapsed=(time.monotonic()-t)*1000
    metrics=pg.evaluate('''()=>new Promise(resolve=>{const d=[];let x;function f(t){if(x!==undefined)d.push(t-x);x=t;if(d.length>=36){d.sort((a,b)=>a-b);resolve({p95:d[34],n:d.length,heapBytes:performance.memory?.usedJSHeapSize??null})}else requestAnimationFrame(f)}requestAnimationFrame(f)})''')
    out.append({'group':name,'fileBytes':f.stat().st_size,'w':w,'h':h,'trial':j,'toVisibleControlMs':round(readiness,2),'verifiedCommandMs':round(elapsed,2) if d0!=d1 else None,'rafIdle':metrics,'drawCalls':None})
    profile.close()
 browser.close()
print(json.dumps({'scope':'CPU fallback, Chromium native executable, viewport emulation, independent context each trial. No GPU rendering. Measured waits include file read and parse. V8 usedJSHeapSize is not peak and may be rounded. Both positions in October vicinity; base and segment route types differ. CUA and real phones not used.', 'runs':out},indent=2))
