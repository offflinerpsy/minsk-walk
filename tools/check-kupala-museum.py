"""Local real-input verification. Arguments: chromium, width, webgl|fallback, [day-only].
Exact assembly hash and results are saved under docs/evidence/kupala-museum/browser. Append mesa for native software Mesa WebGL2.
"""
import sys, json, hashlib, base64, os
pace='(()=>{const native=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window),q=new Map();let no=10,armed=0,clock=0;window.__qaHold=false;\nconst flush=t=>{const v=Array.from(q.values());q.clear();for(const f of v)f.call(window,t)};\nconst schedule=()=>{if(!armed&&!window.__qaHold)armed=native(t=>{armed=0;if(!window.__qaHold){flush(t);if(q.size)schedule()}})};\nwindow.requestAnimationFrame=cb=>{let id=++no;q.set(id,cb);schedule();return id};window.cancelAnimationFrame=id=>q.delete(id);\nwindow.__qaAdvance=(ms=0)=>{if(armed)cancel(armed);armed=0;clock=Math.max(clock,performance.now())+ms;flush(clock);return Promise.resolve()}})()'
import runpy
map_and_find=runpy.run_path(str(__import__('pathlib').Path(__file__).with_name('kupala-map-qa.py')))['verify']
from urllib.parse import unquote
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
build=root/os.environ.get("MUSEUM_BUILD","dist/index.html")
w=int(sys.argv[2]);h={390:844,1350:875}[w];live=sys.argv[3]=='webgl'
dayonly='day-only' in sys.argv[4:]
mesa=live and 'mesa' in sys.argv[4:]
mode=sys.argv[3];phase_set=[('day','День')] if dayonly else [('day','День'),('dusk','Закат'),('night','Ночь')]
dump=root/'docs/evidence/kupala-museum/browser';dump.mkdir(exist_ok=True,parents=True)
D={'width':w,'height':h,'mode':mode,'success':False,'profiles':phase_set,'buildSha256':hashlib.sha256(build.read_bytes()).hexdigest(),'runs':[],'errors':[]}
data=json.loads((root/'data/visit-kupala-museum.json').read_text());a=next(x for x in json.loads((root/'data/places.json').read_text()) if x['id']==data['id']);by={i['photo']:i for i in data['photos']};by[a['photo']]={'source':a['photoPage']}
probe="""(()=>{const P=WebGL2RenderingContext.prototype,L=new WeakMap(),VP=new WeakMap(),g=P.getUniformLocation,z=P.viewport,m=P.uniformMatrix4fv;
 P.getUniformLocation=function(a,n){let o=g.call(this,a,n);if(o&&n==='viewMatrix')L.set(o,n);return o};
 P.viewport=function(x,y,w,h){VP.set(this,[w,h]);return z.call(this,x,y,w,h)};
 P.uniformMatrix4fv=function(...a){const v=VP.get(this);if(L.has(a[0])&&this.canvas.id==='world'&&v&&v[0]===this.drawingBufferWidth&&v[1]===this.drawingBufferHeight&&v[0]!==v[1]){const q=a[2];
 if(Math.abs(q[12])+Math.abs(q[14])>5&&Math.abs(q[15]-1)<.001){window.__view=Array.from(q);window.__count=(window.__count||0)+1}}return m.apply(this,a)};})()"""
helpers="""()=>{window.Q={k:id=>document.getElementById(id),frame:()=>window.__qaHold?window.__qaAdvance(34):new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))),angle:()=>1+Number(document.querySelector('[data-camera][aria-pressed=true]').dataset.camera),cam:i=>document.querySelector('[data-camera="'+(i-1)+'"]').click(),digest:async s=>{const b=s.startsWith('data:')?Uint8Array.from(atob(s.split(',',2)[1]),c=>c.charCodeAt(0)):new Uint8Array(await (await fetch(s)).arrayBuffer());return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),b=>b.toString(16).padStart(2,'0')).join('')},route:()=>({url:location.search+location.hash,d:+document.getElementById('trailBar').value,phase:Q.k('time').getAttribute('aria-label'),step:Q.k('trailStage').textContent,matrix:window.__view?.slice()||null})}}"""
def same(a,b,threshold=1e-5):
 return a is not None and b is not None and max(abs(i-j) for i,j in zip(a,b))<threshold
def record(page,label):
 b=base64.b64decode(page.context.new_cdp_session(page).send('Page.captureScreenshot',{'format':'jpeg','quality':67,'fromSurface':True,'captureBeyondViewport':False})['data'])
 suffix=('-day-only' if dayonly else '')
 name=f'{mode}-{w}x{h}-{label}{suffix}.jpg';(dump/name).write_bytes(b)
 return {'file':name,'sha256':hashlib.sha256(b).hexdigest(),'size':len(b)}
def sha(f):return hashlib.sha256((root/'public'/f).read_bytes()).hexdigest()
def drag(page,who):
 x,y=page.evaluate("""id=>{for(let t of [.28,.38,.45,.54])for(let r of [.36,.45,.51,.62]){const x=Math.floor(innerWidth*r),y=Math.floor(innerHeight*t); if(document.elementFromPoint(x,y)?.id===id)return[x,y]} throw Error('no exposed '+id)}""",who)
 if w==390:
  cd=page.context.new_cdp_session(page)
  for typ,points in [('touchStart',[(x,y)]),('touchMove',[(x+12,y+4)]),('touchMove',[(x+29,y+11)]),('touchEnd',[])]:
   cd.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[{'x':xx,'y':yy,'radiusX':3,'radiusY':3} for xx,yy in points]})
  cd.detach()
 else:
  page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+29,y+11,steps=2);page.mouse.up()
def run():
 with sync_playwright() as pw:
  flags=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--disable-component-update']
  env={**os.environ}
  if mesa:
   flags+=['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--disable-vulkan','--disable-gpu-watchdog']
   env.update(LIBGL_ALWAYS_SOFTWARE='1',GALLIUM_DRIVER='llvmpipe',EGL_PLATFORM='surfaceless',LP_NUM_THREADS='3')
  elif live: flags+=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-watchdog']
  else:flags+=['--disable-gpu','--disable-webgl']
  b=pw.chromium.launch(executable_path=sys.argv[1],args=flags,env=env)
  page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='reduce',has_touch=w==390)
  page.route('**/*',lambda r:r.abort() if r.request.url.startswith(('https:','http:')) and not r.request.url.startswith('http://127.0.0.1:') else r.continue_())
  if live:page.add_init_script(probe);page.add_init_script(pace)
  page.set_default_timeout(90000)
  page.on('pageerror',lambda e:D['errors'].append(str(e)))
  page.goto(os.environ.get('MUSEUM_URL',build.as_uri())+'?walk=kupala-museum&time=dusk#kupala-museum',wait_until='domcontentloaded',timeout=180000)
  page.locator('#loading').wait_for(state='hidden',timeout=360000);page.locator('#trailPanel').wait_for()
  page.evaluate(helpers)
  if live:page.evaluate('window.__qaHold=true')
  D['method']='Real offline build in Chromium. WebGL loop is stepped for deterministic input and GPU camera matrices, not device FPS.'
  def pointer(e):
   # Native browser input; a DOM click can pass even under an overlay.
   x,y=e.evaluate("""el=>{el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(!el.contains(document.elementFromPoint(x,y)))throw Error('obstructed: '+el.outerHTML.slice(0,135));return [x,y]}""")
   if w==390:page.touchscreen.tap(x,y)
   else:page.mouse.click(x,y)
  def click(selector):
   e=page.locator(selector);assert e.is_visible() and e.is_enabled(),selector
   e.evaluate('(e)=>e.click()') if live else e.click()

  assert page.evaluate("document.body.classList.contains('live')")==live
  D['engine']=b.version
  D['renderer']=page.evaluate('''()=>{const c=document.getElementById('world'),g=c?.getContext('webgl2'),e=g?.getExtension('WEBGL_debug_renderer_info');return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null}''') if live else None
  if live:
   D['firstRouteInteractiveMs']=page.evaluate('performance.now()')
   page.evaluate("()=>{let s=Q.k('trailBar');s.value='45.34';s.dispatchEvent(new Event('input'))}")
   old=page.evaluate("async()=>{await Q.frame();return Q.route()}")
   drag(page,'world')
   before=page.evaluate("async()=>{await Q.frame();return Q.route()}")
   assert not same(old['matrix'],before['matrix'],.001) and abs(before['d']-45.34)<1e-5,(old,before)
  else:
   page.locator('#trailNext').click();page.locator('#trailNext').click()
   before=page.evaluate("async()=>{const r=Q.route(),s=Q.k('still');await s.decode();return {...r,tile:await Q.digest(s.src)}}")
   assert before['d']>0
  assert 'Закат' in before['phase'],before
  D['routeBefore']=before
  D['duskRouteBeforeShot']=record(page,'dusk-route-before')
  click('#trailPhoto');click('#openVisit')
  page.locator('#vCounter').wait_for()
  assert page.evaluate("new URL(location.href).searchParams.get('visit')")=='kupala-museum'
  for phase,tag in phase_set:
   page.evaluate("""tag=>{for(let i=0;i<4&&!Q.k('vTime').title.includes(tag);i++)Q.k('vTime').click();if(!Q.k('vTime').title.includes(tag))throw Error(tag)}""",tag)
   for i,view in enumerate(data['views'],1):
    page.evaluate("i=>Q.cam(i)",i)
    before_view=page.evaluate("""async([i,gl,x,z,targetX,targetZ])=>{
      const {k,digest}=Q
      const err=()=>{const m=window.__view;if(!m)return 1e5;return Math.hypot(-(m[0]*m[12]+m[1]*m[13]+m[2]*m[14])-x,-(m[8]*m[12]+m[9]*m[13]+m[10]*m[14])-z)}
      const headingError=()=>{const m=window.__view;if(!m)return Math.PI
        const a=targetX-x,b=targetZ-z,u=-m[2],v=-m[10]
        return Math.abs(Math.atan2(u*b-v*a,u*a+v*b))
      };
      if(gl)await Q.frame();
      let n=0;while(gl&&(err()>.022||headingError()>.003)&&n++<48)await Q.frame();
      const m=gl?window.__view?.slice():null,j=k('vImage'),pane=k('vPanel'),body=k('vBody')
      if(!gl)await j.decode()
      return {i,angle:Q.angle(),hash:location.search+location.hash,title:k('vTitle').textContent,gl:j.hidden,look:m,posErr:gl?err():0,headingErr:gl?headingError():0,
       image:gl?null:await digest(j.src),overflow:pane.scrollWidth-pane.clientWidth>1||body.scrollWidth-body.clientWidth>1,pins:k('vSpots').childElementCount}
    }""",[i,live,*view['pose'][:2],*view['pose'][3:5]])
    assert before_view['angle']==i and before_view['gl']==live and before_view['title']==view['title'] and not before_view['overflow'],before_view
    if live: assert before_view['posErr']<.022 and before_view['headingErr']<.003,before_view
    else:assert before_view['image']==sha(f"visits/kupala-museum-{i}{'-night' if phase=='night' else '-dusk' if phase=='dusk' else ''}.webp")
    if phase!='dusk' or i in (1,3,4,5,7):before_view['shot']=record(page,phase+'-view-'+str(i))
    manual=None
    if i==3 and phase=='day':
     if live:
      drag(page,'vFrame')
      manual=page.evaluate("async()=>{await Q.frame();return window.__view?.slice()}")
      assert not same(manual,before_view['look'],.001),'manual view rotation did not change camera'
     else:
      page.locator('#vPlus').click()
      manual=page.locator('#vImage').evaluate('(e)=>e.style.transform')
      assert '1.38' in manual,manual
    if view.get('reference'):
     ref=page.locator('#vViewReference a')
     assert ref.count()==1 and ('нужна сеть' in page.locator('#vViewReference').inner_text())
     assert ref.get_attribute('href')==view['reference']['url']
     before_view['motionReference']=ref.get_attribute('href')
    # Click the actual button (with touch-sized layout at 390 px), read the
    # displayed image checksum and credited original, then hit the return.
    click('#vPair')
    photo=page.evaluate("""async()=>{const j=Q.k('vImage');await j.decode();return{src:Q.k('vCredit').querySelector('a').href,sha:await Q.digest(j.src),w:j.naturalWidth,h:j.naturalHeight}}""")
    assert unquote(photo['src'])==unquote(by[view['match']]['source']) and photo['sha']==sha(view.get('locator',{}).get('photo',view['match'])),photo
    click('#vReturn')
    result=page.evaluate("async()=>{if(document.body.classList.contains('live'))await Q.frame();return {angle:Q.angle(),hash:location.search+location.hash,look:window.__view?.slice(),transform:Q.k('vImage').style.transform}}")
    assert result['angle']==i and result['hash']==before_view['hash'],result
    if manual is not None:
     assert same(manual,result['look']) if live else result['transform']==manual
     click('#vCenter')
    if live and manual is None:assert same(before_view['look'],result['look']),result
    pins=page.locator('#vSpots button')
    if not pins.count():
     if i==1:
      before_view['unlabelledFacade']=True
      assert not before_view['pins']
     else: D.setdefault('pinMiss',[]).append([phase,i])
    else:
     pin=pins.first;to=int(pin.get_attribute('data-spot'))
     hit=pin.evaluate("""e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===e}""")
     assert hit,(phase,i,to)
     if i==7:
      assert to==7 and pin.get_attribute('data-spot-photo') is not None and pin.inner_text()=='Окно торца' and pin.get_attribute('aria-label')=='Окно торца · открыть фотодеталь'
      expected=view['locator']; shots={}
      def verify_window():
       photo=page.locator('#vImage').evaluate('async e=>{await e.decode();return Q.digest(e.src)}')
       assert photo==sha(expected['photo'])
       assert page.locator('#vCredit h3').inner_text()==expected['title']
       assert unquote(page.locator('#vCredit a').first.get_attribute('href'))==unquote(by[view['match']]['source'])
       assert page.locator('#vReturn').evaluate('e=>document.activeElement===e')
       return photo
      pointer(pin)
      image_info=verify_window()
      if phase=='dusk': shots['opened']=record(page,'dusk-window-photo')
      pointer(page.locator('#vReturn'))
      detail_return=page.evaluate("""async()=>{await Q.frame();return{angle:Q.angle(),url:location.search+location.hash,look:window.__view?.slice(),shown:Q.k('vImage').src.startsWith('data:'),time:Q.k('vTime').title}}""")
      assert detail_return['angle']==7 and detail_return['url']==before_view['hash'] and tag in detail_return['time'],detail_return
      if live:assert same(detail_return['look'],before_view['look']),detail_return
      else: assert page.locator('#vImage').evaluate('async e=>{await e.decode();return Q.digest(e.src)}')==before_view['image']
      if phase=='dusk': shots['returned']=record(page,'dusk-window-return')
      pin=page.locator('#vSpots button[data-spot-photo]');pin.focus();page.keyboard.press('Enter')
      verify_window()
      page.keyboard.press('Enter')
      assert page.evaluate('Q.angle()')==7 and page.evaluate('location.search+location.hash')==before_view['hash']
      if live:assert same(page.evaluate('async()=>{await Q.frame();return window.__view}'),before_view['look'])
      before_view['pin']=to
      before_view['detailChain']={'pinLabel':'Окно торца','from':7,'photo':expected['photo'],'sha256':image_info,'input':'touch' if w==390 else 'mouse','keyboard':True,'returned':7,'exactCameraOrImage':True,'samePhase':True,'shots':shots}
     else:
      pointer(pin)
      assert page.evaluate('Q.angle()')==to
      page.evaluate("i=>Q.cam(i)",i);page.locator('#vSpots button').first.evaluate('(e)=>e.focus()');page.keyboard.press('Enter')
      assert page.evaluate('Q.angle()')==to
      before_view['pin']=to
    D['runs'].append({**before_view,'photo':photo,'sameAngle':True,'exactUserViewRestoration':manual is not None})
    (dump/f'{mode}-{w}x{h}.json').write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
    print(mode,w,phase,i,'ok',flush=True)
  page.evaluate("""()=>{for(let i=0;i<4&&!Q.k('vTime').title.includes('Закат');i++)Q.k('vTime').click()}""")
  click('#vClose')
  after=page.evaluate("""async gl=>{const r=Q.route(),s=Q.k('still');if(gl){await Q.frame();return Q.route()}await s.decode();return {...r,tile:await Q.digest(s.src)}}""",live)
  D['routeAfter']=after
  assert 'Закат' in after['phase'],after
  D['duskRouteAfterShot']=record(page,'dusk-route-after')
  assert before['url']==after['url'] and abs(before['d']-after['d'])<1e-5 and before['step']==after['step'],(before,after)
  assert same(before['matrix'],after['matrix']) if live else before['tile']==after['tile']
  page.set_viewport_size({'width':h,'height':w})
  assert page.locator('#trailPanel').is_visible()
  page.set_viewport_size({'width':w,'height':h})
  rotated=page.evaluate("async gl=>{await Q.frame();return Q.route()}",live)
  assert abs(rotated['d']-after['d'])<1e-5 and rotated['url']==after['url'],('orientation changed route',rotated,after)
  if live:assert same(rotated['matrix'],after['matrix']),('orientation changed original heading',rotated,after)
  D['afterOrientation']=rotated
  D['rotatedAndReturned']=True
  D['manualPanInput']=('single-finger touch' if w==390 else 'mouse drag') if live else 'photo zoom'
  # Independently open and return from the actual route end: same #76 alley
  # junction, but different camera direction from the approach.
  page.locator('#trailMarks button').last.evaluate('e=>e.click()')
  checkpoint="""async gl=>{await Q.frame();const r=Q.route(),s=Q.k('still');if(gl)return r;await s.decode();return {...r,tile:await Q.digest(s.src)}}"""
  alley=page.evaluate(checkpoint,live)
  assert alley['step']=='Остановка 6 из 6' and 'Закат' in alley['phase'] and alley['d']>166
  if not live: assert alley['tile']==sha('trail/kupala-tour-6-dusk.webp')
  click('#trailPhoto');click('#openVisit');page.evaluate('()=>Q.cam(7)')
  click('#vClose')
  alley_after=page.evaluate(checkpoint,live)
  assert all(alley[k]==alley_after[k] for k in ['step','phase','d','url']),(alley,alley_after)
  assert same(alley['matrix'],alley_after['matrix']) if live else alley['tile']==alley_after['tile']
  D['duskAlleyExit']={'before':alley,'after':alley_after,'shot':record(page,'dusk-alley-exit')}
  if live:
   # Real inputs drive the same world.translate / walkStep path as the freely controlled city.
   # Start from the existing central porch stop and leave the route without moving the camera.
   page.locator('#trailMarks button').nth(2).evaluate('e=>e.click()')
   click('#trailExit')
   assert not page.locator('#trailPanel').is_visible()
   read_eye="""async()=>{await Q.frame();const m=window.__view,p=i=>-(m[i]*m[12]+m[i+1]*m[13]+m[i+2]*m[14]);const x=p(0), y=p(4),z=p(8),a=Math.atan2(24.6,24.7),U=(x-548.15)*Math.cos(a)-(z-101.53)*Math.sin(a),V=(x-548.15)*Math.sin(a)+(z-101.53)*Math.cos(a);return {x,y,z,u:U,v:V}}"""
   eye_first=page.evaluate(read_eye); assert .43<eye_first['v']<.47,eye_first
   page.keyboard.down('w')
   forward=[page.evaluate(read_eye) for _ in range(15)]
   page.keyboard.up('w')
   assert .2345<forward[-1]['v']<eye_first['v']-.025,forward
   assert all(p['v']>.2345 and abs(p['y']-eye_first['y'])<.0001 for p in forward),forward
   page.keyboard.down('s')
   backward=[page.evaluate(read_eye) for _ in range(5)]
   page.keyboard.up('s')
   assert backward[-1]['v']>forward[-1]['v']+.025 and all(abs(p['y']-eye_first['y'])<.0001 for p in backward),backward
   D['nativeFreeApproach']={'from':eye_first,'forward':forward,'backward':backward,'dusk':True,'shot':record(page,'dusk-free-threshold')}
   page.locator('#trailEntry').evaluate('e=>e.click()')
   page.locator('#route-kupala-museum').evaluate('e=>e.click()')
   page.locator('#trailPanel').wait_for()
  else:
   D['freeWalkModeNote']='Static fallback has no free walking by design; scoped mesh + walkStep tests run separately.'
  D['atlasAndSearch']=map_and_find(page,w,h,mode)
  if not live:
   page.close()
   direct=[]
   for key,sel,asset in [('visit=kupala-museum&angle=4','#vImage','visits/kupala-museum-4-dusk.webp'),('walk=kupala-museum','#still','trail/kupala-tour-1-dusk.webp')]:
    for anchor in ['','#kupala-museum']:
     page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='reduce',has_touch=w==390);page.route('http**://**/*',lambda r:r.abort());page.on('pageerror',lambda e:D['errors'].append(str(e)))
     q='?'+key+'&time=dusk'+anchor;page.goto(build.as_uri()+q,wait_until='domcontentloaded',timeout=120000)
     page.locator('#loading').wait_for(state='hidden',timeout=180000);page.locator('#vCounter' if key.startswith('visit') else '#trailPanel').wait_for();page.evaluate(helpers)
     tag=page.locator('#time').get_attribute('aria-label');observed=page.locator(sel).evaluate('async e=>{await e.decode();return Q.digest(e.src)}')
     assert 'Закат' in tag and observed==sha(asset),(q,tag,observed)
     direct.append({'query':q,'timeLabel':tag,'imageSha256':observed});page.close()
   D['staticDuskDirect']=direct
  assert not D['errors'],D['errors']
  D['success']=not D.get('pinMiss');b.close()
  assert D['success'],D.get('pinMiss')
try:run()
except Exception as error:
 D['failure']=repr(error);raise
finally:
 (dump/f"{mode}-{w}x{h}{'-day-only' if dayonly else ''}.json").write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
