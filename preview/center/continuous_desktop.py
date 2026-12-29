"""Evidence only: one Chromium page crosses both seams and checks four visit round trips."""
import base64,ast,functools,hashlib,http.server,json,math,os,sys,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
root,out,parpth=map(lambda s:Path(s).resolve(),sys.argv[1:4]);variant=sys.argv[4] if len(sys.argv)>4 else 'loopback'
assert variant in ['loopback','standalone']
width=int(sys.argv[5]) if len(sys.argv)>5 else 1350;height={390:844,1350:875}[width]
r3='--r3' in sys.argv[6:]
parity=json.loads(parpth.read_text());sha=lambda b:hashlib.sha256(b).hexdigest()
file=root/'dist/index.html';assert parity['everyOtherByteIdentical'] and sha(file.read_bytes())==parity['offlinePackageSHA256'] and sha((root/'index.html').read_bytes())==parity['localWebPackageSHA256']
assert parity['exactMatchingPublicImages']==465
constants={n.targets[0].id:ast.literal_eval(n.value) for n in ast.parse(Path(__file__).with_name('browser.py').read_text()).body if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id in ('pace','matrix_probe')}
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=None;url=file.as_uri();prefix=None
if variant=='loopback':
 srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 prefix=f'http://127.0.0.1:{srv.server_port}/';url=prefix+'index.html'
report={'viewport':[width,height],'variant':variant,'sha256Standalone':parity['offlinePackageSHA256'],'sha256LocalEntry':parity['localWebPackageSHA256'],'runs':[],'errors':[],'crashes':[],'singleSessionComplete':False,'viewportUsesDpr':1,'method':'Real WebGL drawing; animation advanced from the browser harness only to avoid queued frames, no application modifications. One Chromium process, one document, neither reloads nor programmatic camera edits.'}
def flush():out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-gpu-watchdog','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-extensions','--js-flags=--max-old-space-size=2048','--disable-gpu-shader-disk-cache'])
 ctx=b.new_context(viewport={'width':width,'height':height},device_scale_factor=1,reduced_motion='reduce')
 ctx.route('http**://**/*',lambda r:r.continue_() if prefix and r.request.url.startswith(prefix) else r.abort());p=ctx.new_page();p.set_default_timeout(90000)
 p.on('pageerror',lambda e:report['errors'].append(str(e)));p.on('crash',lambda _:report['crashes'].append('Chromium page crashed'))
 pace=constants['pace']
 if r3:
  pace=pace.replace("window.__qaHold=false;", "window.__qaHold=false;const realNow=performance.now.bind(performance);Object.defineProperty(performance,'now',{value:()=>clock||realNow()});")
  pace=pace.replace("clock=Math.max(clock,performance.now())+ms","clock=(clock||realNow())+ms")
 p.add_init_script(pace);p.add_init_script(Path(__file__).with_name('native-camera-probe.js').read_text() if r3 else constants['matrix_probe'])
 p.add_init_script("""window._oneRunNonce=String(performance.timeOrigin);const f=setInterval(()=>{const l=document.getElementById('loading');if(document.body?.classList.contains('live')&&l?.hidden){window.__qaHold=true;clearInterval(f)}},40)""")
 try:
  if width==390:p.add_init_script("""window._draws=0;const ready=()=>{const e=document.getElementById('trailNext');if(e?.getClientRects().length&&!e.disabled&&document.getElementById('loading')?.hidden){window._ready=performance.now();return}setTimeout(ready,25)};setTimeout(ready,0);for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const impl=WebGL2RenderingContext.prototype[k];WebGL2RenderingContext.prototype[k]=function(...a){++window._draws;return impl.apply(this,a)}}""")
  p.goto(url+('?walk=old-town#town-hall' if width==390 else '?walk=square-theatre#alexander-square'),wait_until='domcontentloaded',timeout=230000)
  p.wait_for_function('window.__qaHold',polling=80,timeout=230000)
  assert p.evaluate("[innerWidth,innerHeight,document.body.classList.contains('live')]")==[width,height,True]
  report['document']=p.evaluate('window._oneRunNonce');report['chromium']=b.version
  report['gpu']=p.evaluate("()=>{const c=document.querySelector('#world').getContext('webgl2'),r=c.getExtension('WEBGL_debug_renderer_info');return c.getParameter(r.UNMASKED_RENDERER_WEBGL)}")
  print('chapter loaded',flush=True);flush()
  if width==390 and not r3:
   obs=p.evaluate("""async()=>{window.__qaHold=false;let n=_draws,t=performance.now();const draws=[],ms=[];for(let i=0;i<13;i++){await new Promise(r=>requestAnimationFrame(r));const now=performance.now();if(i){draws.push(_draws-n);ms.push(now-t)}n=_draws;t=now}window.__qaHold=true;return {draws,ms,firstUsable_ms:window._ready}}""")
   obs.update(meanDrawCalls=sum(obs['draws'])/len(obs['draws']),p95_ms=max(obs['ms']),jsHeapUsed_bytes=ctx.new_cdp_session(p).send('Runtime.getHeapUsage')['usedSize'],offlineBytes=file.stat().st_size);report['mobileOldTownProfile']=obs;flush()
  def click(id):p.evaluate("id=>{const e=document.getElementById(id);if(!e||e.disabled||!e.getClientRects().length)throw Error('button unavailable: '+id);e.click()}",id)
  def frame(ms=20):p.evaluate('ms=>window.__qaAdvance(ms)',ms)
  cdp=ctx.new_cdp_session(p)
  def snap(name):
   target=out.parent/(str(width)+'-webgl-'+name+'.jpg');result=cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':73,'captureBeyondViewport':False});target.write_bytes(base64.b64decode(result['data']));return target.name
  def state():
   return p.evaluate("""()=>{const m=window.__view?.slice()||[];if(m.length!==16)throw Error('no native view matrix');const [x,y,z]=[0,4,8].map(i=>-(m[i]*m[12]+m[i+1]*m[13]+m[i+2]*m[14]));return {matrix:m,projection:window.__projection?.slice(),drawFrame:window.__seq,d:+trailBar.value,x,y,z,heading:Math.atan2(m[2],m[10]),route:new URL(location.href).searchParams.get('walk'),query:location.search+location.hash,back:trailPanel.classList.contains('inReverse'),title:trailTitle.textContent,doc:window._oneRunNonce}}""")
  def seek(d):p.evaluate("v=>{trailBar.value=String(v);trailBar.dispatchEvent(new Event('input',{bubbles:true}))}",d)
  def wait_pose():
   if not r3:frame();return state()
   old=p.evaluate("window.__seq||0")
   # World and route register callbacks independently; obtain a new main
   # native draw, not the last exhibit's cached matrix or a resize pass.
   frame(0);frame(0)
   pose=state();assert pose['drawFrame']>old and len(pose['projection'])==16,(pose,p.evaluate('window.__nativeProbe'))
   return pose
  def along(a,center,unit):return (a['x']-center[0])*unit[0]+(a['z']-center[1])*unit[1]
  for i,(route,seam,center,unit,names) in enumerate([
    ('square-theatre',260.6945918059616,[409.2716,657.4936],[0,1],['alexander-square','kupala-theatre']),
    ('circus-gates',1176.9427482753706,[901.21,290.004],[0.8458,0.5334],['circus','gorky-park-gates'])]):
   if i or width==390:click('trailExit');click('trailEntry');click('route-'+route)
   rec={'route':route,'seam_m':seam,'seamXZ':center,'passes':[],'visits':[]};report['runs'].append(rec)
   if width==390:
    click('trailMap');assert p.locator('#atlas').is_visible();rec['mapMarkers']=p.locator('#labels [data-route-position]').count();assert rec['mapMarkers']>1;click('closeMap')
    if p.locator('#mobileSearch').is_visible():click('mobileSearch')
    needle='Купаловский театр' if not i else 'Белгосцирк'
    rec['found']=p.evaluate("""text=>{query.focus();query.value=text;query.dispatchEvent(new Event('input',{bubbles:true}));const hit=document.querySelector('#results button');if(!hit?.getClientRects().length)throw Error('search');return hit.innerText}""",needle)
    p.keyboard.press('Escape')
   if width==390 and route=='circus-gates':
    p.evaluate("document.querySelectorAll('#trailMarks button')[2].click()");frame()
    door=state();assert abs(door['d']-54.835807453)<.001
    snap('door-day');p.keyboard.press('t');p.keyboard.press('t');frame();assert 'Ночь' in p.locator('#time').get_attribute('aria-label');snap('door-night');p.keyboard.press('t');frame()
    click('trailPhoto');assert p.evaluate("new URL(location.href).searchParams.get('angle')")=='4'
    click('vPair');size=p.evaluate("async()=>{const i=document.getElementById('vImage');await i.decode();return [i.naturalWidth,i.naturalHeight]}")
    assert min(size)>0;ref=p.locator('#vCredit a').first.get_attribute('href');snap('door-reference');click('vReturn');click('vClose');after=wait_pose()
    assert max(abs(a-b) for a,b in zip(door['matrix'],after['matrix'])) < 1e-5
    rec['doorPhoto']={'pose':door,'source':ref,'size':size,'return':after}
   if width==1350 and route=='circus-gates' and not r3:
    for di in [1,-1]:
     if di<0:click('trailReverse')
     seek(54.83580745306938-di*3.2);frame();click('trailPlay')
     for j in range(14):frame(250)
     wait_pose();snap('door-approach-'+str(di))
     for j in range(24):frame(250)
     r=wait_pose();snap('door-dwell-'+str(di));rec.setdefault('door',[]).append(r)
     for j in range(28):frame(250)
     wait_pose();snap('door-leave-'+str(di));click('trailPlay')
    click('trailReverse')
   for direction in [1,-1]:
    if direction==-1:click('trailReverse')
    seek(seam-direction*3.38)
    a=wait_pose();a['alongSide_m']=along(a,center,unit);assert a['alongSide_m']*direction < -2 and a['back']==(direction<0),(route,a)
    if direction==1:click('trailSpeed');click('trailSpeed');click('trailSpeed')
    click('trailPlay');samples=[];skipDwell=False
    for j in range(12):
     frame(250);s=state();s['alongSide_m']=along(s,center,unit);samples.append(s)
     if abs(s['d']-seam)<0.0002 and not skipDwell:
      click('trailPlay');click('trailPlay');skipDwell=True
     if s['alongSide_m']*direction > 1.5 and (s['d']-seam)*direction > 1.5:break
    click('trailPlay')
    q=wait_pose()
    for s in [a,*samples,q]:assert s['route']==route and s['doc']==report['document'] and s['back']==(direction<0)
    assert samples[-1]['alongSide_m']*direction>1.5, (route,direction,[s['alongSide_m'] for s in samples])
    assert max(math.dist([a['x'],a['y'],a['z']],[b['x'],b['y'],b['z']]) for a,b in zip([a,*samples],samples))<3.3
    rec['passes'].append({'dir':direction,'start':a,'trail':samples,'end':q,'skippedStationDwellByTogglingPlay':skipDwell});flush();print(route,'crossed',direction,flush=True)
   # Exercise preserved travel direction as well as camera/route. Open original through UI.
   for index,slug in enumerate(reversed(names)):
    p.evaluate("idx=>{const a=document.querySelectorAll('#trailMarks button');a[idx?a.length-1:0].click()}",1-index)
    before=wait_pose()
    if r3:before['screenshot']=snap(slug+'-route-before')
    click('trailPhoto')
    assert p.evaluate("new URL(location.href).searchParams.get('visit')")==slug
    p.evaluate("()=>document.querySelector('#vSpots button').click()");angle=p.evaluate("location.search+location.hash")
    click('vPair');size=p.evaluate("async()=>{const i=document.getElementById('vImage');await i.decode();return [i.naturalWidth,i.naturalHeight]}");assert min(size)>0
    original=p.locator('#vCredit a').first.get_attribute('href');assert original.startswith('https://');snap(slug+'-photo');click('vReturn')
    for phase,label in [('День','day'),('Ночь','night'),('День',None)]:
     p.evaluate("x=>{const b=document.getElementById('vTime');for(let i=0;i<4&&!b.title.includes(x);i++)b.click();if(!b.title.includes(x))throw Error('phase')}",phase);frame()
     if label:snap(slug+'-'+label)
    assert p.evaluate("location.search+location.hash")==angle
    click('vClose');after=wait_pose();delta=max(abs(a-b) for a,b in zip(before['matrix'],after['matrix']))
    if r3:
     after['screenshot']=snap(slug+'-route-after')
     proj=max(abs(a-b) for a,b in zip(before['projection'],after['projection']))
     assert proj<1e-5,(slug,'projection',proj)
    assert before['doc']==after['doc']==report['document'] and before['query']==after['query'] and before['d']==after['d'] and before['back']==after['back']==True and delta<1e-5, (slug,delta)
    rec['visits'].append({'id':slug,'routeBefore':before,'routeAfter':after,'poseDelta':delta,'visitUrl':angle,'source':original,'decodedPixels':size})
    flush();print(route,slug,'same frame matrix on return',delta,flush=True)
  if r3:
   for key,mark,back,delay in [('circus-gates',2,False,5),('circus-gates',2,True,5),('square-theatre',10,False,5)]:
    click('trailExit');click('trailEntry');click('route-'+key)
    if back:click('trailReverse')
    p.evaluate("(i)=>document.querySelectorAll('#trailMarks button')[i].click()",mark)
    initial=wait_pose()
    # A fresh route visit has the theatre endpoint in forward travel mode;
    # its 'Обратно' control automatically flips to the only valid direction.
    label=p.locator('#trailPlay').inner_text();click('trailPlay')
    for _ in range(delay):frame(40)
    v=wait_pose();click('trailReverse');instant=wait_pose()
    frame(40);after=wait_pose()
    dx=lambda u,v:math.hypot(u['x']-v['x'],u['z']-v['z'])
    assert dx(v,instant)<1e-6 and dx(instant,after)<=.16835,(key,v,instant,after)
    assert v['d']==instant['d']==after['d'] and v['back']!=instant['back'],(key,v,instant,after)
    after['screenshot']=snap(key+'-reverse-'+str(back))
    report.setdefault('reversals',[]).append(dict(route=key,initial=initial,before=v,handler=instant,after40=after,
     label=label,handlerJump_m=dx(v,instant),frameStep_m=dx(instant,after),elapsedBeforeReverse_ms=delay*40));flush()
    print(key,'direction reversal',dx(v,instant),dx(instant,after),flush=True)
  assert not report['errors'] and not report['crashes'] and len(ctx.pages)==1 and all(len(a['visits'])==len(a['passes'])==2 for a in report['runs'])
  if r3:report['nativeDrawProbe']=p.evaluate('window.__nativeProbe')
  report['singleSessionComplete']=True;print('PASS: both joins both ways and all four exact photo round trips in one document',flush=True)
 except Exception as exc:
  report['failure']=str(exc);raise
 finally:
  flush();ctx.close();b.close()
if srv:srv.shutdown()
