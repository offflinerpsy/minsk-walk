"""Check the exact offline distribution at both viewport widths. No web requests, forms or telemetry."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, sys, json, hashlib, time, statistics, base64
from PIL import Image
from io import BytesIO
root=Path(__file__).resolve().parents[1]
out=root/'docs/proof-77/r3/browser';out.mkdir(exist_ok=True,parents=True)
chrome=os.environ.get('CHROME','/usr/bin/chromium')
mode=sys.argv[1]; gl=mode=='webgl'; widths=[int(x) for x in sys.argv[2:]] or [390,1350]
build=root/'dist/index.html';buildhash=hashlib.sha256(build.read_bytes()).hexdigest();good=lambda b:hashlib.sha256(b).hexdigest()
# Inspect actual camera uniforms, without writing camera or app state.
probe="""(()=>{const P=WebGL2RenderingContext.prototype,L=new WeakMap(),VP=new WeakMap(),g=P.getUniformLocation,z=P.viewport,m=P.uniformMatrix4fv;
 P.getUniformLocation=function(a,n){let o=g.call(this,a,n);if(o&&(n==='viewMatrix'||n==='projectionMatrix'))L.set(o,n);return o};
 P.viewport=function(x,y,w,h){VP.set(this,[w,h]);return z.call(this,x,y,w,h)};
 P.uniformMatrix4fv=function(...a){const n=L.get(a[0]),v=VP.get(this);if(n&&this.canvas.id==='world'&&v&&v[0]===this.canvas.width&&v[1]===this.canvas.height&&v[0]!==v[1]){
 const q=a[2];if(n==='projectionMatrix'&&Math.abs(q[15])<.001&&Math.abs(q[11]+1)<.001)window.__projection=Array.from(q);if(n==='viewMatrix'&&(Math.abs(q[12])+Math.abs(q[14])>5)&&Math.abs(q[15]-1)<.001){const b=window.__worldCam;if(!b||q[12]!==b[12]||q[13]!==b[13]||q[14]!==b[14]||q[2]!==b[2]||q[6]!==b[6]||q[10]!==b[10])window.__worldCam=Array.from(q);window.__vp=v;window.__seq=(window.__seq||0)+1}}return m.apply(this,a)};})()"""
# Pause the app animation pump *between* real frames to avoid busy-spinning SwiftShader
# while reading controls. We do not replace camera, objects, renderer, shaders or pixels.
pace="""(()=>{const raf=requestAnimationFrame.bind(window),caf=cancelAnimationFrame.bind(window),q=new Map();let armed=0,next=100;window.__hold=false;
const flush=t=>{const batch=[...q.values()];q.clear();for(const cb of batch)cb(t)};
const schedule=()=>{if(!armed&&!window.__hold)armed=raf(t=>{armed=0;if(!window.__hold){flush(t);if(q.size)schedule()}})};
window.requestAnimationFrame=f=>{const n=++next;q.set(n,f);schedule();return n};window.cancelAnimationFrame=n=>q.delete(n);
window.__step=()=>{if(armed)caf(armed);armed=0;flush(performance.now())}})()"""
vars=json.loads((root/'data/visit-vianok-fountain.json').read_text())
D=lambda p:p.evaluate("()=>[...document.querySelectorAll('#vSpots button')].map(e=>[e.dataset.spot,e.innerText])")
with sync_playwright() as pw:
 for width in widths:
  h=844 if width==390 else 875
  args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--renderer-process-limit=2']+(['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if gl else ['--disable-gpu','--disable-webgl'])
  browser=pw.chromium.launch(executable_path=chrome,args=args)
  ctx=browser.new_context(viewport={'width':width,'height':h},device_scale_factor=1,has_touch=width==390,reduced_motion='reduce')
  ctx.route('http**://**/*',lambda r:r.abort()); p=ctx.new_page();cdp=ctx.new_cdp_session(p);p.set_default_timeout(90000)
  if gl:p.add_init_script(pace)
  p.add_init_script(probe);p.add_init_script("document.addEventListener('webglcontextlost',()=>window.__lost=(window.__lost||0)+1,true)");errors=[];p.on('pageerror',lambda e:errors.append(str(e)));t0=time.perf_counter()
  # At an existing saved exact route point on the reverse leg.
  p.goto(build.as_uri()+'?walk=vianok-fountain&metres=40&back=1#vianok-fountain',wait_until='domcontentloaded',timeout=95000)
  p.locator('#loading').wait_for(state='hidden',timeout=420000);p.locator('#trailPanel').wait_for(); print('ready',mode,width,flush=True)
  rec={'width':width,'height':h,'engine':browser.version,'renderMode':mode,'buildSHA256':buildhash,'timeToAppReady_ms':round((time.perf_counter()-t0)*1000),'cameras':[],'errors':errors}
  assert p.evaluate("document.body.classList.contains('live')")==gl
  if gl:
   p.evaluate("window.__hold=true")
   rec['captureMethod']='Real WebGL draw, drained one native animation queue per step while paused between scene frames. 1× ordinary walking uses actual browser performance.now; not device FPS.'
  def frame(n=2):
   if gl:
    for j in range(n):p.evaluate("window.__step()")
    return
   p.evaluate("n=>new Promise(done=>{function r(){if(--n<=0)done();else requestAnimationFrame(r)}requestAnimationFrame(r)})",n)
  def shot(key):
   jpeg=base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':74,'fromSurface':True})['data']);image=Image.open(BytesIO(jpeg));assert image.size==(width,h),(image.size,width,h)
   name=f'{mode}-{width}-{key}.jpg';(out/name).write_bytes(jpeg);return name
  def k(id):
   el=p.locator('#'+id)
   if width==390:mouseEvent(el)
   else:el.focus();p.keyboard.press('Enter')
  def mouseEvent(el):
   assert el.is_visible() and el.is_enabled()
   x,y=el.evaluate("e=>{e.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(!e.contains(document.elementFromPoint(x,y)))throw Error('obstructed: '+e.outerHTML.slice(0,150));return[x,y]}")
   p.touchscreen.tap(x,y) if width==390 else p.mouse.click(x,y)
  def mat():return p.evaluate('window.__worldCam??null')
  # Map stops are actual interactive buttons. Exact filenames refer to app originals.
  k('trailMap');p.locator('#atlas').wait_for();buttons=p.locator('[data-route-position]:visible');bc=buttons.count();assert bc==5,bc
  rec['mapHitTests']=p.evaluate("()=>{const els=[...document.querySelectorAll('[data-route-position]:not([hidden])')];return els.map(e=>{const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {id:e.dataset.routePosition,clickable:e.contains(document.elementFromPoint(x,y)),overlap:els.filter(f=>{if(e===f)return false;const s=f.getBoundingClientRect();return r.left<s.right&&r.right>s.left&&r.top<s.bottom&&r.bottom>s.top}).length}})}")
  assert len(rec['mapHitTests'])==5 and all(f['clickable'] and not f['overlap'] for f in rec['mapHitTests']),rec['mapHitTests']
  rec['mapScreenshot']=shot('map')
  rr=p.locator('[data-route-position="3"]');mouseEvent(rr);assert 'За группой' in p.locator('#trailTitle').inner_text();assert p.locator('#atlas').is_hidden()
  phase=lambda:p.locator('#vTime').get_attribute('aria-label')
  def gotAngle(i):return int(p.evaluate("new URL(location.href).searchParams.get('angle')||1"))==i+1
  if gl:
   frame();atFirst=mat()
   x,y=p.evaluate("""()=>{for(let y of [.28,.35,.42,.49,.55])for(let x of [.35,.40,.50,.6,.64]){const a=Math.floor(innerWidth*x),b=Math.floor(innerHeight*y);if(document.elementFromPoint(a,b)?.id==='world')return[a,b]}throw Error('no free geometry canvas')}""")
   p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+31,y+12);p.mouse.up();frame(2);custom=mat()
   assert atFirst and custom and max(abs(j-k) for j,k in zip(atFirst,custom))>.001, 'manual route look was not observed'
   rec['manualRouteLook']=True
  frame();before={'distance':p.locator('#trailBar').input_value(),'dir':p.locator('#trailPanel').evaluate("e=>e.classList.contains('inReverse')"),'matrix':mat()}
  k('trailPhoto');p.locator('#vPanel').wait_for();assert p.locator('#vWater').is_visible()
  for i,v in enumerate(vars['views']):
   b=p.locator('[data-camera="'+str(i)+'"]');b.evaluate('e=>e.click()');assert gotAngle(i)
   frame(1)
   if not gl:
    p.locator('#vImage').evaluate('e=>e.decode()')
    raw=p.locator('#vImage').get_attribute('src');assert good(base64.b64decode(raw.split(',')[1]))==good((root/f'public/visits/vianok-fountain-{i+1}.webp').read_bytes())
   rect=p.locator('#vFrame').bounding_box();marks=D(p)
   entry={'angle':i+1,'markers':marks,'viewTitle':p.locator('#vTitle').inner_text(),'frame':rect}
   if gl:
    xx,zz=v['pose'][:2]
    for attempt in range(5):
     mm=mat()
     if mm:
      measured=[-sum(mm[axis+k]*mm[12+k] for k in range(3)) for axis in (0,4,8)]
      delta=((measured[0]-xx)**2+(measured[2]-zz)**2)**.5
      if delta<.03:break
     frame()
    assert mm and delta<.03,(i,mm,delta if mm else None)
    entry.update(actualEyeXYZ=measured,poseDeltaXZ=delta,viewMatrix=mm)
   entry['dayScreenshot']=shot(f'view-{i+1}-day')
   if i==1:k('vPair')
   else:p.locator('#vPair').evaluate('e=>e.click()')
   p.locator('#vImage').evaluate('e=>e.decode()');raw=p.locator('#vImage').get_attribute('src');bdata=base64.b64decode(raw.split(',')[1]);assert good(bdata)==good((root/'public'/v['match']).read_bytes()),v['title']
   entry['referenceSHA256']=good(bdata)
   assert vars['sources'][v['reference']]['url'] in p.locator('#vCredit a').evaluate_all("els=>els.map(e=>e.href)")
   if guide:=v.get('photoGuide'):
    mark=p.locator('#vPhotoMark');mark.wait_for()
    anch=p.evaluate("()=>{const a=document.getElementById('vPhotoMark'),i=document.getElementById('vImage'),r=i.getBoundingClientRect(),s=Math.min(r.width/i.naturalWidth,r.height/i.naturalHeight),b=a.getBoundingClientRect();return [.5+(b.x+b.width/2-(r.x+r.width/2))/(i.naturalWidth*s),.5+(b.y+b.height/2-(r.y+r.height/2))/(i.naturalHeight*s)]}")
    assert all(abs(x-y)<.003 for x,y in zip(anch,guide['at'])),anch
    links=p.locator('#vCredit .vPhotoPrimary a, #vCredit .vPhotoOriginals a').evaluate_all("els=>els.map(a=>[a.href,a.innerText])")
    assert [x[0] for x in links]==[guide['direct'],vars['sources'][v['reference']]['url'],guide['secondary']] and all('нужна сеть' in x[1] for x in links),links
    entry.update(annotatedPhoto=shot(f'reference-{i+1}'),photoGuideUV=anch,publisherLinks=links)
   if i==1:entry['pairUI']=shot('reference');k('vReturn')
   else:p.locator('#vReturn').evaluate('e=>e.click()')
   assert gotAngle(i);rec['cameras'].append(entry)
  assert {x[1] for x in rec['cameras'][0]['markers']}=={'Венок','Борт'},rec['cameras'][0]
  expected={1:{'Венок':5,'Борт':2},2:{'Низкая фигура':3},3:{'Верхний венок':5},4:{'Низкая фигура':3}}
  rec['waterMarkerProof']=[]
  for jets in [True,False]:
   if (p.locator('#vWater').get_attribute('aria-pressed')=='true')!=jets:k('vWater')
   for view,spots in expected.items():
    for name,to in spots.items():
     p.locator(f'[data-camera="{view-1}"]').evaluate('e=>e.click()');frame(1)
     buttons=p.locator('#vSpots button:visible');assert buttons.count()==len(spots),(view,jets,D(p))
     btn=buttons.filter(has_text=name);assert btn.count()==1
     if width!=390:btn.focus()
     vals=btn.evaluate("""e=>{const span=e.querySelector('span'),r=span.getBoundingClientRect(),b=e.getBoundingClientRect(),h=document.getElementById('vStage').getBoundingClientRect(),s=getComputedStyle(span),vis=e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),rgb=t=>t.match(/[.0-9]+/g).map(Number),lin=x=>(x<.04045?x/12.92:((x+.055)/1.055)**2.4),l=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722,[R,G,B,a=1]=rgb(s.backgroundColor);return {caption:span.innerText,visible:vis,withinStage:r.left>=h.left&&r.right<=h.right&&r.top>=h.top&&r.bottom<=h.bottom,contrastOnWhite:(l(rgb(s.color).slice(0,3).map(x=>lin(x/255)))+.05)/(l([R,G,B].map(c=>lin((c*a+255*(1-a))/255)))+.05),rect:[b.x,b.y,b.width,b.height]}}""")
     assert vals['visible'] and vals['withinStage'] and vals['contrastOnWhite']>=4.5,(view,jets,name,vals)
     vals['screenshot']=shot(f'marker-{view}-{to}-'+('on' if jets else 'off'))
     if width==390:mouseEvent(btn)
     else:p.keyboard.press('Enter')
     assert gotAngle(to-1),(view,to,jets);vals.update(view=view,to=to,jets=jets,input='touch' if width==390 else 'keyboard')
     rec['waterMarkerProof'].append(vals)
  k('vWater');assert p.locator('#vWater').get_attribute('aria-pressed')=='true'
  p.locator('[data-camera="0"]').evaluate('e=>e.click()');frame(1)
  t=p.locator('#vSpots button[data-spot="5"]')
  if width==390:mouseEvent(t)
  else:t.focus();p.keyboard.press('Enter')
  assert gotAngle(4)
  k('vPair');p.locator('#vImage').evaluate('e=>e.decode()');p.locator('#vPhotoMark').wait_for()
  rec['wreathToPairScreenshot']=shot('wreath-to-pair')
  k('vReturn');assert gotAngle(4);assert p.locator('#vPhotoMark').count()==0
  rec['wreathToPairAndBack']=True
  # Reproduce the exact reported path: axis pin -> close foreground granite
  # -> normal comparison. The caption must be panel text, not on top of stone.
  def choose_real(sel):
   b=p.locator(sel)
   if width==390:mouseEvent(b)
   else:b.focus();p.keyboard.press('Enter')
  p.locator('[data-camera="0"]').evaluate('e=>e.click()');frame(1)
  choose_real('#vSpots button[data-spot="2"]');frame(2)
  assert gotAngle(1) and p.locator('#vRimCaption').is_visible()
  def verify_rim_layout():
   return p.evaluate("""()=>{const f=document.querySelector('#vStage').getBoundingClientRect(),n=document.getElementById('vRimCaption'),r=n.getBoundingClientRect(),c=document.getElementById('vTitle'),s=getComputedStyle(c.parentElement);return {panelCaption:n.innerText,titleNotOnStone:s.clipPath==='inset(50%)',independent:r.left>=f.right-1||r.top>=f.bottom-1,stage:[f.width,f.height]}}""")
  rec['rimCheck']={'scene':verify_rim_layout(),'sceneScreenshot':shot('rim-after-pin')}
  assert rec['rimCheck']['scene']['titleNotOnStone'] and rec['rimCheck']['scene']['independent'],rec['rimCheck']
  k('vPair');p.locator('#vImage').evaluate('e=>e.decode()')
  rec['rimCheck']['photo']=verify_rim_layout();rec['rimCheck']['photoScreenshot']=shot('rim-photo-caption-below')
  assert rec['rimCheck']['photo']['titleNotOnStone'] and rec['rimCheck']['photo']['independent'],rec['rimCheck']
  k('vReturn');assert gotAngle(1)
  k('vMarks');assert p.locator('#vMarks').get_attribute('aria-pressed')=='false'
  rec['cleanSculptures']=[]
  for jets in [False,True]:
   if (p.locator('#vWater').get_attribute('aria-pressed')=='true')!=jets:k('vWater')
   for i in [2,3,4]:
    p.locator(f'[data-camera="{i}"]').evaluate('e=>e.click()');frame(1)
    assert gotAngle(i) and p.locator('#vSpots button').count()==0
    if not gl:
     p.locator('#vImage').evaluate('e=>e.decode()')
     m=p.locator('#vImage').get_attribute('src').split(',')[1]
     assert good(base64.b64decode(m))==good((root/'public/visits'/f"vianok-fountain-{i+1}{'' if jets else '-still'}.webp").read_bytes())
    rec['cleanSculptures'].append({'view':i+1,'jets':jets,'screenshot':shot(f"clean-{i+1}-{'wet' if jets else 'dry'}")})
  p.locator('[data-camera="4"]').evaluate('e=>e.click()')
  k('vTime');frame(1);k('vTime');frame(1);assert phase().endswith('Ночь')
  rec['cleanNight']=shot('clean-5-night')
  k('vTime');frame(1);assert phase().endswith('День')
  k('vMarks');assert p.locator('#vMarks').get_attribute('aria-pressed')=='true'
  print('rim and clean views pass',mode,width,flush=True)
  if not gl:
   # All 42 fallback files are decoded by the real gallery, including the three light modes with no jets.
   results=p.evaluate("""async()=>{const q=id=>document.getElementById(id),v=[];for(const jets of [true,false]){
    if((q('vWater').getAttribute('aria-pressed')==='true')!==jets)q('vWater').click();
    for(let phase=0;phase<3;phase++){for(let i=0;i<7;i++){document.querySelector('[data-camera="'+i+'"]').click();const img=q('vImage');await img.decode();
    const b=Uint8Array.from(atob(img.src.split(',')[1]),c=>c.charCodeAt(0));const h=await crypto.subtle.digest('SHA-256',b);v.push([i+1,phase,jets,img.naturalWidth,img.naturalHeight,Array.from(new Uint8Array(h),c=>c.toString(16).padStart(2,'0')).join('')]);}
    q('vTime').click();}}q('vWater').click();return v}""")
   for i,phaseId,waterOn,ww,hh,sh in results:
    path=root/'public/visits'/('vianok-fountain-'+str(i)+('' if waterOn else '-still')+['','-dusk','-night'][phaseId]+'.webp')
    assert good(path.read_bytes())==sh and (ww,hh)==(1280,800),(path,ww,hh)
   rec['allStaticStates']=results
  p.locator('[data-camera="0"]').evaluate('e=>e.click()');frame();rec['screens']=[shot('day')]
  # Use real keyboard/touch for a detail and state changes.
  if not D(p): # controlled 2nd viewpoint has a closer marker
   p.locator('[data-camera="1"]').evaluate('e=>e.click()');frame()
  pin=p.locator('#vSpots button:visible').first;assert pin.count(), 'no projected marker';rec['tappedMarker']=pin.get_attribute('aria-label');mouseEvent(pin)
  p.locator('#vWater').evaluate("e=>e.scrollIntoView({block:'nearest',behavior:'instant'})");k('vWater');assert p.locator('#vWater').get_attribute('aria-pressed')=='false'
  old=p.locator('#vTime').get_attribute('title');k('vTime');frame();assert phase().endswith('Закат')
  rec['screens'].append(shot('dusk'));k('vTime');frame();assert phase().endswith('Ночь');rec['screens'].append(shot('night-still'))
  if not gl:
   url=p.locator('#vImage').get_attribute('src');i=int(p.evaluate("new URL(location.href).searchParams.get('angle')||1"));assert good(base64.b64decode(url.split(',')[1]))==good((root/f'public/visits/vianok-fountain-{i}-still-night.webp').read_bytes())
  k('vWater')
  for i in range(len(vars['views'])):
   p.locator('[data-camera="'+str(i)+'"]').evaluate('e=>e.click()');frame();rec['cameras'][i]['nightScreenshot']=shot(f'view-{i+1}-night')
  k('vTime');frame();assert phase().endswith('День')
  r=p.locator('#vRing');r.focus();p.keyboard.press('Home');p.keyboard.press('ArrowRight');p.keyboard.press('ArrowRight');assert float(r.input_value())>0
  p.keyboard.press('End');p.keyboard.press('ArrowLeft');at=float(r.input_value());assert 95>at>94 or 95.35>at>=95.02,at;rec['rangeKeyboardMetres']=at
  beforeRot=float(r.input_value());p.set_viewport_size({'width':h,'height':width});frame();assert float(r.input_value())==beforeRot;p.set_viewport_size({'width':width,'height':h});frame()
  k('vClose');p.locator('#trailPanel').wait_for();frame()
  after={'distance':p.locator('#trailBar').input_value(),'dir':p.locator('#trailPanel').evaluate("e=>e.classList.contains('inReverse')"),'matrix':mat()}
  assert before['distance']==after['distance'] and before['dir']==after['dir'];rec['routeReturn']=[before,after]
  if gl:
   assert before['matrix'] and after['matrix'];rec['matrixMaxDelta']=max(abs(a-b) for a,b in zip(before['matrix'],after['matrix'])); assert rec['matrixMaxDelta']<.003,rec['matrixMaxDelta']
  if gl:
   # Actually take ordinary 1x steps in each direction, not merely reposition the camera.
   walks=[]
   assert p.locator('#trailSpeed').inner_text()=='1×'
   for sign in [-1,1]:
    if (p.locator('#trailPanel').evaluate("e=>e.classList.contains('inReverse')"))!=(sign<0):k('trailReverse')
    a=float(p.locator('#trailBar').input_value());k('trailPlay')
    for _ in range(12):
     p.wait_for_timeout(250);frame(1)
     if sign*(float(p.locator('#trailBar').input_value())-a)>.35:break
    else:raise AssertionError('1× walking did not move')
    k('trailPlay');z=float(p.locator('#trailBar').input_value());assert sign*(z-a)>.35
    walks.append({'startM':a,'endM':z,'direction':sign,'rate':'1×'});frame()
   rec['normalSpeedForwardAndBack']=walks
  else:
   # The same five landmarks remain reachable in both directions without 3D.
   seq=[]
   p.locator('#trailMarks button').first.evaluate('e=>e.click()')
   rev=p.locator('#trailPanel').evaluate("e=>e.classList.contains('inReverse')")
   if rev:k('trailReverse')
   for leg in [1,-1]:
    for _ in range(4):
     k('trailNext');fr=p.locator('#still');fr.evaluate('e=>e.decode()');seq.append([leg,p.locator('#trailTitle').inner_text(),good(base64.b64decode(fr.get_attribute('src').split(',')[1]))])
    k('trailReverse')
   assert len({e[1] for e in seq})==5
   rec['fallbackWalkBothDirections']=seq
  k('trailExit')
  for term in ['Венок','Вянок']:
   if p.locator('#mobileSearch').is_visible():k('mobileSearch')
   query=p.locator('#query');query.fill(term);assert 'Фонтан «Вянок»' in p.locator('#results').inner_text();query.press('Enter')
   assert p.evaluate('location.hash')=='#vianok-fountain'
  rec['search']=['Венок','Вянок'];rec['mapStops']=bc;rec['lostContexts']=p.evaluate('window.__lost||0');assert rec['lostContexts']==0 and not errors
  (out/f'browser-{mode}-{width}.json').write_text(json.dumps(rec,indent=2,ensure_ascii=False)+'\n')
  print('PASS',mode,width,rec['timeToAppReady_ms'],after['distance'],flush=True);browser.close()
