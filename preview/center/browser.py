"""Live rendering, same Chromium binary, one fresh context per trial. Uses only offline HTML."""
import sys,time,json,hashlib,math,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
from statistics import mean
after,base,out=map(Path,sys.argv[1:4]);width=int(sys.argv[4]);height={390:844,1350:875}[width];gl=sys.argv[5]=='webgl'
out.mkdir(exist_ok=True,parents=True)
def write(n,data):(out/n).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
key=f'{width}-'+('webgl' if gl else 'static')
gate=out/('pause-'+key)
if gate.exists():
 print(key,'waiting for test lane',flush=True)
 while gate.exists():time.sleep(1)
saved={}
if (out/(key+'.json')).exists():
 saved=json.loads((out/(key+'.json')).read_text())
 if saved.get('complete') and saved['combined']['sha256']==hashlib.sha256((after/'dist/index.html').read_bytes()).hexdigest() and saved['baseline']['sha256']==hashlib.sha256((base/'dist/index.html').read_bytes()).hexdigest() and all((out/(key+'-'+slug+'-'+phase+'.jpg')).exists() for slug in ['alexander-square','kupala-theatre','circus','gorky-park-gates'] for phase in ['day','night']):
  print(key,'already complete for identical input bytes');sys.exit()
def q95(a):return sorted(a)[max(0,math.ceil(len(a)*.95)-1)]
matrix_probe = "(()=>{const P=WebGL2RenderingContext.prototype,L=new WeakMap(),VP=new WeakMap(),g=P.getUniformLocation,z=P.viewport,m=P.uniformMatrix4fv;\n P.getUniformLocation=function(a,n){let o=g.call(this,a,n);if(o&&(n==='viewMatrix'||n==='projectionMatrix'))L.set(o,n);return o};\n P.viewport=function(x,y,w,h){VP.set(this,[w,h]);return z.call(this,x,y,w,h)};\n P.uniformMatrix4fv=function(...a){const n=L.get(a[0]),v=VP.get(this);if(n&&this.canvas.id==='world'&&v&&v[0]===this.canvas.width&&v[1]===this.canvas.height&&v[0]!==v[1]){\n const q=a[2];if(n==='projectionMatrix'&&Math.abs(q[15])<.001&&Math.abs(q[11]+1)<.001)window.__projection=Array.from(q);if(n==='viewMatrix'&&(Math.abs(q[12])+Math.abs(q[14])>5)&&Math.abs(q[15]-1)<.001){const b=window.__view;if(!b||q[12]!==b[12]||q[13]!==b[13]||q[14]!==b[14]||q[2]!==b[2]||q[6]!==b[6]||q[10]!==b[10])window.__view=Array.from(q);window.__vp=v;window.__seq=(window.__seq||0)+1}}return m.apply(this,a)};})()"
pace = "(()=>{const native=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window),q=new Map();let no=10,armed=0,clock=0;window.__qaHold=false;\nconst flush=t=>{const v=Array.from(q.values());q.clear();for(const f of v)f.call(window,t)};\nconst schedule=()=>{if(!armed&&!window.__qaHold)armed=native(t=>{armed=0;if(!window.__qaHold){flush(t);if(q.size)schedule()}})};\nwindow.requestAnimationFrame=cb=>{let id=++no;q.set(id,cb);schedule();return id};window.cancelAnimationFrame=id=>q.delete(id);\nwindow.__qaAdvance=(ms=0)=>{if(armed)cancel(armed);armed=0;clock=Math.max(clock,performance.now())+ms;flush(clock);return Promise.resolve()}})()"
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=__import__('os').environ.get('CHROME','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-component-update','--disable-extensions','--disable-gpu-watchdog']+(['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if gl else ['--disable-webgl']))
 report={'chromium':br.version,'viewport':[width,height],'method':'Software Chromium; actual offline HTML. One fresh context per build at ?walk=old-town#town-hall; DOM time to first route control, 12 consecutive RAF intervals and GL draw calls, CDP JS heap usage. Not physical performance.','errors':[]}
 def flush():write(key+'.json',report)
 for lab,root in [('baseline',base),('combined',after)]:
  html=(root/'dist/index.html').resolve()
  measured=saved.get(lab,{})
  if measured.get('sha256')!=hashlib.sha256(html.read_bytes()).hexdigest():measured={}
  if lab=='baseline' and measured:report[lab]=measured;print(key,'reusing completed metric for exact baseline '+measured['sha256'],flush=True);continue
  ctx=br.new_context(viewport={'width':width,'height':height},device_scale_factor=1,reduced_motion='reduce');ctx.route('http**://**/*',lambda r:r.abort())
  p=ctx.new_page();p.set_default_timeout(180000);p.on('pageerror',lambda err:report['errors'].append(str(err)))
  if gl:p.add_init_script(pace);p.add_init_script(matrix_probe)
  p.add_init_script("""window._draws=0;for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const P=WebGL2RenderingContext.prototype,old=P[k];P[k]=function(...args){window._draws++;return old.apply(this,args)}};const ready=()=>{const e=document.getElementById('trailNext'),l=document.getElementById('loading');if(e&&e.getClientRects().length&&!e.disabled&&(!l||!l.getClientRects().length)){window._control=performance.now();return}requestAnimationFrame(ready)};requestAnimationFrame(ready)""")
  p.goto(html.as_uri()+'?walk=old-town#town-hall',wait_until='domcontentloaded',timeout=300000);p.wait_for_function('window._control>0',timeout=300000);assert p.evaluate("document.body.classList.contains('live')")==gl
  obs=measured or p.evaluate("""async()=>{let t=performance.now(),a=[],b=[],n=window._draws;for(let j=0;j<13;j++){await new Promise(r=>requestAnimationFrame(r));let now=performance.now();if(j>0){a.push(now-t);b.push(window._draws-n)}n=window._draws;t=now}return {firstUsable_ms:_control,frame_ms:a,draws:b}}""")
  if not measured:obs.update(p95_ms=q95(obs['frame_ms']),medianLike_drawsMean=mean(obs['draws']),jsHeapUsed_bytes=ctx.new_cdp_session(p).send('Runtime.getHeapUsage')['usedSize'],offlineBytes=html.stat().st_size,sha256=hashlib.sha256(html.read_bytes()).hexdigest())
  report[lab]=obs;flush();print(key,lab,obs,flush=True)
  if lab=='baseline':ctx.close();continue
  if gl:p.evaluate("()=>{window.__qaHold=true}");print('paced manual tour frames',flush=True)
  c=ctx.new_cdp_session(p)
  if gl:
   report['renderer']=p.evaluate("()=>{const g=document.getElementById('world').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)}");flush()
  def frame():
   if gl:p.evaluate("async()=>{await window.__qaAdvance(18);await window.__qaAdvance(18)}")
   else:p.evaluate("()=>new Promise(r=>requestAnimationFrame(r))")
  def click(id):
   p.evaluate("id=>{const b=document.getElementById(id);if(!b||!b.getClientRects().length||b.disabled)throw Error('unavailable: '+id); b.click()}",id)
  def pose():
   frame()
   if gl:
    m=p.evaluate('window.__view?.slice()');assert m and len(m)==16,m
    return m
   return p.evaluate("""async()=>{const e=document.getElementById('still');await e.decode();return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(atob(e.src.split(',',2)[1]),x=>x.charCodeAt(0)))),n=>n.toString(16).padStart(2,'0')).join('')}""")
  def snap(name):
   frame();raw=c.send('Page.captureScreenshot',{'format':'jpeg','quality':67,'fromSurface':True,'captureBeyondViewport':False})['data'];(out/name).write_bytes(base64.b64decode(raw))
  R=[];report['pairs']=R
  report['routeReachability']={}
  for r in ['old-town','plaza','avenue','square-theatre','circus-gates','circus','alexander-square','kupala-theatre','gorky-park-gates']:
   click('trailExit');click('trailEntry');click('route-'+r);got=p.evaluate("new URL(location.href).searchParams.get('walk')");assert got==r,(r,got)
   report['routeReachability'][r]=p.locator('#trailTitle').inner_text()
  flush();print('Nine routes accessible',flush=True)
  for route,slug,other in [('square-theatre','alexander-square','kupala-theatre'),('circus-gates','circus','gorky-park-gates')]:
   # Route selection in the same scene, not consecutive page loads.
   p.evaluate("document.getElementById('trailExit').click();document.getElementById('trailEntry').click()")
   click('route-'+route);click('trailMap');print('map visible',route,flush=True);assert p.evaluate("document.getElementById('atlas').getClientRects().length>0");markers=p.locator('#labels [data-route-position]').count();assert markers>1;click('closeMap')
   if p.locator('#mobileSearch').is_visible():click('mobileSearch')
   print('searching',route,flush=True)
   query='Купаловский театр' if slug=='alexander-square' else 'Белгосцирк'
   found=p.evaluate("""needle=>{const q=document.getElementById('query');q.focus();q.value=needle;q.dispatchEvent(new Event('input',{bubbles:true}));const result=document.querySelector('#results button');if(!result||!result.getClientRects().length)throw Error('No visible search result: '+needle);return result.innerText}""",query);assert found
   p.keyboard.press('Escape')
   row={'route':route,'mapMarkerCount':markers,'search':found,'visits':[]};R.append(row)
   for end,expected in [(False,slug),(True,other)]:
    p.evaluate("end=>{const a=document.querySelectorAll('#trailMarks button');a[end?a.length-1:0].click()}",end)
    before=p.evaluate("()=>[location.search+location.hash,+trailBar.value,trailTitle.textContent]")
    print('checking',route,expected,flush=True);before_pose=pose();click('trailPhoto');assert p.evaluate("document.getElementById('vTitle').getClientRects().length>0");assert p.evaluate("new URL(location.href).searchParams.get('visit')")==expected,(expected,p.url)
    # Marker, visible photo, original credit, exact same angle on return.
    chosen=p.evaluate("""()=>{const s=document.querySelector('#vSpots button');if(!s)return null;const n=s.dataset.spot;s.click();return n}""")
    if not chosen:raise AssertionError('no camera marker '+expected)
    angle=p.evaluate("location.search+location.hash");click('vPair');p.locator('#vImage').evaluate('e=>e.decode()');credit=p.locator('#vCredit a').first.get_attribute('href');click('vReturn');assert p.evaluate("location.search+location.hash")==angle
    for phase in ['День','Ночь']:
     p.evaluate("x=>{const b=document.getElementById('vTime');for(let i=0;i<4&&!b.title.includes(x);i++)b.click();if(!b.title.includes(x))throw Error('phase')}",phase)
     snap(key+'-'+expected+'-'+('day' if phase=='День' else 'night')+'.jpg')
    p.evaluate("()=>{const b=document.getElementById('vTime');for(let i=0;i<4&&!b.title.includes('День');i++)b.click()}")
    click('vClose');assert p.evaluate("document.getElementById('trailPanel').getClientRects().length>0");after_pose=pose();delta=max(abs(i-j) for i,j in zip(before_pose,after_pose)) if gl else (0 if before_pose==after_pose else 1);assert delta<1e-5,(expected,before_pose,after_pose,delta);post=p.evaluate("()=>[location.search+location.hash,+trailBar.value,trailTitle.textContent]");assert before==post,(before,post);row['visits'].append({'slug':expected,'before':before,'after':post,'renderedRouteBefore':before_pose,'renderedRouteAfter':after_pose,'poseDelta':delta,'markerTarget':chosen,'photo':credit,'directLink':angle});flush()
  # Open one deep link after the continuous-route observations, no new site.
  p.goto(html.as_uri()+R[-1]['visits'][-1]['directLink'],wait_until='domcontentloaded',timeout=300000);p.locator('#vTitle').wait_for();report['directLinkReload']=p.locator('#vTitle').inner_text();flush();ctx.close()
 assert not report['errors'],report['errors'];report['complete']=True;flush();br.close()
