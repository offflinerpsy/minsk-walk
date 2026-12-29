"""Comparable WebGL frame counts at the distant town-hall camera; no site/network."""
import json,math,os,sys
from pathlib import Path
from hashlib import sha256
from playwright.sync_api import sync_playwright
width=int(sys.argv[1]);out=Path(sys.argv[2]);results=[]
with sync_playwright() as w:
 for variant,standalone in zip(['base','previous_combined','revised_combined'],sys.argv[3:],strict=True):
  h=Path(standalone).resolve(); browser=w.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu-watchdog','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  ctx=browser.new_context(viewport={'width':width,'height':844 if width==390 else 875},device_scale_factor=1,reduced_motion='reduce')
  ctx.route('http**://**/*',lambda r:r.abort());p=ctx.new_page()
  p.add_init_script("""const ready=()=>{const e=document.getElementById('trailNext'),l=document.getElementById('loading');if(e&&e.getClientRects().length&&!e.disabled&&l?.hidden){window._ready=performance.now();return}requestAnimationFrame(ready)};requestAnimationFrame(ready);window._draws=0;for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const o=WebGL2RenderingContext.prototype[k];WebGL2RenderingContext.prototype[k]=function(...a){++window._draws;return o.apply(this,a)}}""")
  p.goto(h.as_uri()+'?walk=old-town#town-hall',wait_until='domcontentloaded',timeout=240000)
  p.wait_for_function("document.body.classList.contains('live') && document.getElementById('loading')?.hidden",polling=150,timeout=300000)
  vals=p.evaluate("""async()=>{const rs=[],times=[];let prev=0,t=0;for(let i=0;i<13;i++){await new Promise(r=>requestAnimationFrame(r));const now=performance.now();if(i){rs.push(_draws-prev);times.push(now-t)}prev=_draws;t=now}return {calls:rs,ms:times}}""")
  cdp=ctx.new_cdp_session(p);vals.update(offlineBytes=h.stat().st_size,firstUsable_ms=p.evaluate('window._ready'),jsHeapUsed_bytes=cdp.send('Runtime.getHeapUsage')['usedSize'])
  # Capture the corrected view on the exact revised desktop file in this same
  # benchmark document after sampling. No result can affect the benchmark above.
  if variant=='revised_combined':
   import base64
   def click(key): p.evaluate("id=>document.getElementById(id).click()",key)
   vals['routeChecks']={}
   for key,needle in [('square-theatre','Купаловский театр'),('circus-gates','Белгосцирк')]:
    click('trailExit');click('trailEntry');click('route-'+key);click('trailMap');assert p.locator('#atlas').is_visible()
    count=p.locator('#labels [data-route-position]').count();assert count>1;click('closeMap')
    hit=p.evaluate("""text=>{query.focus();query.value=text;query.dispatchEvent(new Event('input',{bubbles:true}));const b=document.querySelector('#results button');if(!b?.getClientRects().length)throw Error('search');return b.innerText}""",needle)
    p.keyboard.press('Escape');vals['routeChecks'][key]={'markers':count,'result':hit}

   p.evaluate("document.querySelectorAll('#trailMarks button')[2].click()")
   metres=p.evaluate("+trailBar.value");assert abs(metres-54.835807453)<.001
   c=ctx.new_cdp_session(p);shots=[]
   def shot(name):
    f=out.parent/(str(width)+'-webgl-door-'+name+'.jpg')
    f.write_bytes(base64.b64decode(c.send('Page.captureScreenshot',{'format':'jpeg','quality':74,'captureBeyondViewport':False})['data']));shots.append(f.name)
   for name,phase in [('day','День'),('night','Ночь'),('reset','День')]:
    p.evaluate("phase=>{const e=document.getElementById('time');for(let i=0;i<4&&!e.getAttribute('aria-label').includes(phase);i++)e.click();if(!e.getAttribute('aria-label').includes(phase))throw Error('phase')}",phase)
    p.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
    if name!='reset':shot(name)
   click('trailPhoto');assert p.evaluate("new URL(location.href).searchParams.get('angle')")=='4'
   click('vPair');photo=p.evaluate("async()=>{await vImage.decode();return {size:[vImage.naturalWidth,vImage.naturalHeight],credit:vCredit.innerText,href:vCredit.querySelector('a').href}}")
   assert min(photo['size'])>0;shot('reference');click('vReturn');click('vClose');assert p.evaluate('+trailBar.value')==metres
   vals['door']={'metres':metres,'photo':photo,'shots':shots,'returnedToMetres':metres}
  ctx.close();browser.close();vals.update(variant=variant,sha=sha256(h.read_bytes()).hexdigest(),meanDrawCalls=sum(vals['calls'])/len(vals['calls']),p95_ms=sorted(vals['ms'])[math.ceil(.95*len(vals['ms']))-1])
  results.append(vals);out.write_text(json.dumps({'width':width,'samplesPerVersion':12,'chromium':browser.version,'results':results},indent=2)+'\n');print(variant,vals['meanDrawCalls'],flush=True)
