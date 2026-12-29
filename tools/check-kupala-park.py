"""Local real-input verification. Arguments: chromium, width, webgl|fallback, [day-only].
Exact assembly hash and results are saved under docs/evidence/kupala-park/browser. Append mesa for native software Mesa WebGL2.
"""
import sys, json, hashlib, base64, os
pace='(()=>{const native=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window),q=new Map();let no=10,armed=0,clock=0;window.__qaHold=false;\nconst flush=t=>{const v=Array.from(q.values());q.clear();for(const f of v)f.call(window,t)};\nconst schedule=()=>{if(!armed&&!window.__qaHold)armed=native(t=>{armed=0;if(!window.__qaHold){flush(t);if(q.size)schedule()}})};\nwindow.requestAnimationFrame=cb=>{let id=++no;q.set(id,cb);schedule();return id};window.cancelAnimationFrame=id=>q.delete(id);\nwindow.__qaAdvance=(ms=0)=>{if(armed)cancel(armed);armed=0;clock=Math.max(clock,performance.now())+ms;flush(clock);return Promise.resolve()}})()'
from kupala_park_map_qa import map_and_find
from urllib.parse import unquote
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
build=root/os.environ.get("KUPALA_BUILD","dist/index.html")
w=int(sys.argv[2]);h={390:844,1350:875}[w];live=sys.argv[3]=='webgl'
dayonly='day-only' in sys.argv[4:]
r3='r3-targets' in sys.argv[4:]
focused=r3 or 'r2-targets' in sys.argv[4:]
selected=(2,4,6,8,10) if r3 else (4,6,8) if focused else tuple(range(1,11))
mesa=live and 'mesa' in sys.argv[4:]
mode=sys.argv[3];phase_set=[('day','День')] if dayonly else [('day','День'),('dusk','Закат'),('night','Ночь')]
dump=root/os.environ.get('KUPALA_EVIDENCE','docs/evidence/kupala-park')/'browser';dump.mkdir(exist_ok=True,parents=True)
D={'width':w,'height':h,'mode':mode,'success':False,'profiles':phase_set,'selectedViews':selected,'buildSha256':hashlib.sha256(build.read_bytes()).hexdigest(),'runs':[],'errors':[]}
data=json.loads((root/'data/visit-kupala-park.json').read_text());photos=json.loads((root/'docs/kupala-park-photos.json').read_text());by={i['photo']:i for i in photos}
probe="""(()=>{const P=WebGL2RenderingContext.prototype,L=new WeakMap(),VP=new WeakMap(),g=P.getUniformLocation,z=P.viewport,m=P.uniformMatrix4fv;
 P.getUniformLocation=function(a,n){let o=g.call(this,a,n);if(o&&n==='viewMatrix')L.set(o,n);return o};
 P.viewport=function(x,y,w,h){VP.set(this,[w,h]);return z.call(this,x,y,w,h)};
 P.uniformMatrix4fv=function(...a){const v=VP.get(this);if(L.has(a[0])&&this.canvas.id==='world'&&v&&v[0]===this.drawingBufferWidth&&v[1]===this.drawingBufferHeight&&v[0]!==v[1]){const q=a[2];
 if(Math.abs(q[12])+Math.abs(q[14])>5&&Math.abs(q[15]-1)<.001){window.__view=Array.from(q);window.__count=(window.__count||0)+1}}return m.apply(this,a)};})()"""
helpers="""()=>{window.Q={k:id=>document.getElementById(id),frame:()=>window.__qaHold?window.__qaAdvance(34):new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))),angle:()=>1+Number(document.querySelector('[data-camera][aria-pressed=true]').dataset.camera),cam:i=>document.querySelector('[data-camera="'+(i-1)+'"]').click(),digest:async s=>{const b=s.startsWith('data:')?Uint8Array.from(atob(s.split(',',2)[1]),c=>c.charCodeAt(0)):new Uint8Array(await (await fetch(s)).arrayBuffer());return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),b=>b.toString(16).padStart(2,'0')).join('')},route:()=>({url:location.search+location.hash,d:+document.getElementById('trailBar').value,phase:document.documentElement.dataset?.phase,step:Q.k('trailStage').textContent,matrix:window.__view?.slice()||null})}}"""
def same(a,b,threshold=1e-5):
 return a is not None and b is not None and max(abs(i-j) for i,j in zip(a,b))<threshold
def record(page,label):
 session=page.context.new_cdp_session(page)
 try: b=base64.b64decode(session.send('Page.captureScreenshot',{'format':'jpeg','quality':67,'fromSurface':True,'captureBeyondViewport':False})['data'])
 finally: session.detach()
 suffix=('-day-only' if dayonly else '')
 name=f'{mode}-{w}x{h}-{label}{suffix}.jpg';(dump/name).write_bytes(b)
 return {'file':name,'sha256':hashlib.sha256(b).hexdigest(),'size':len(b)}
def sha(f):return hashlib.sha256((root/'public'/f).read_bytes()).hexdigest()
def drag(page,who):
 x,y=page.evaluate("""id=>{for(let t of [.28,.38,.45,.54])for(let r of [.36,.45,.51,.62]){const x=Math.floor(innerWidth*r),y=Math.floor(innerHeight*t); if(document.elementFromPoint(x,y)?.id===id)return[x,y]} throw Error('no exposed '+id)}""",who)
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
  page.goto(os.environ.get('KUPALA_URL',build.as_uri())+'?walk=kupala-park#kupala-park',wait_until='domcontentloaded',timeout=180000)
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
   pointer(e)

  assert page.evaluate("document.body.classList.contains('live')")==live
  D['engine']=b.version
  D['renderer']=page.evaluate('''()=>{const c=document.getElementById('world'),g=c?.getContext('webgl2'),e=g?.getExtension('WEBGL_debug_renderer_info');return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null}''') if live else None
  junction=686.0694790301436
  if live:
   D['firstRouteInteractiveMs']=page.evaluate('performance.now()')
   if w==390 and not focused:
    segments=[]
    for lab,start in [('sun',51.5),('canopy',264.0),('shore',346.0)]:
     page.evaluate("m=>{const s=Q.k('trailBar');s.value=m;s.dispatchEvent(new Event('input'));Q.k('trailPlay').click()}",start)
     frames=[]
     for j in range(3):
      row=page.evaluate("async()=>{for(let i=0;i<5;i++)await window.__qaAdvance(225);return Q.route()}")
      assert row['matrix'] and (row['d']>frames[-1]['d'] if frames else row['d']>start),(lab,row)
      row['shot']=record(page,f'walk-{lab}-{j+1}');frames.append(row)
     page.evaluate("Q.k('trailPlay').click()")
     segments.append({'name':lab,'startMetres':start,'frames':frames})
    D['ordinaryApproachSamples']=segments
   page.evaluate("m=>{let s=Q.k('trailBar');s.value=m;s.dispatchEvent(new Event('input'))}",junction)
   old=page.evaluate("async()=>{await Q.frame();return Q.route()}")
   drag(page,'world')
   before=page.evaluate("async()=>{await Q.frame();return Q.route()}")
   assert not same(old['matrix'],before['matrix'],.001) and abs(before['d']-junction)<1e-5,(old,before)
  else:
   for _ in range(7):click('#trailNext')
   before=page.evaluate("async()=>{const r=Q.route(),s=Q.k('still');await s.decode();return {...r,tile:await Q.digest(s.src)}}")
  assert abs(before['d']-junction)<1e-7 and '8' in before['step'],before
  D['junctionXZ']=[564.1,118.5]
  if live:
   def fromMatrix(m):return [-sum(m[i+j]*m[12+j] for j in range(3)) for i in (0,8)]
   def atJunction(m):
    point=fromMatrix(m)
    assert max(abs(x-y) for x,y in zip(point,D['junctionXZ']))<.001,point
    return point
   D['measuredJunctionBeforeXZ']=atJunction(before['matrix'])
  else:assert before['tile']==sha('visits/kupala-park-8.webp')
  D['junctionBeforeScreenshot']=record(page,'museum-junction-before')
  D['routeBefore']=before
  click('#trailPhoto');click('#openVisit')
  page.locator('#vCounter').wait_for()
  assert page.evaluate("new URL(location.href).searchParams.get('visit')")=='kupala-park'
  for phase,tag in phase_set:
   page.evaluate("""tag=>{for(let i=0;i<4&&!Q.k('vTime').title.includes(tag);i++)Q.k('vTime').click();if(!Q.k('vTime').title.includes(tag))throw Error(tag)}""",tag)
   for i in selected:
    view=data['views'][i-1]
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
    else:assert before_view['image']==sha(f"visits/kupala-park-{i}{'-night' if phase=='night' else '-dusk' if phase=='dusk' else ''}.webp")
    if phase!='dusk' or i in (1,5,6,7,10):before_view['shot']=record(page,phase+'-view-'+str(i))
    if i==10 and phase in ('day','night'):
     click('#vWide')
     assert page.evaluate("document.body.classList.contains('vWide')") and not page.locator('#vSpots button').count()
     if live:page.evaluate('Q.frame()')
     before_view['cleanShot']=record(page,phase+'-view-10-no-markers')
     click('#vWide')
     assert page.locator('#vSpots button[data-detail]').count()==1
     if live:page.evaluate('Q.frame()')
    manual=None
    if i==(4 if focused else 3) and phase=='day':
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
     if i in (4,6,10):
      fact=page.locator('#vViewFact a')
      assert fact.is_visible() and fact.get_attribute('href')==data['sources'][view['source']]['url']
      before_view['sourceGeoURL']=fact.get_attribute('href')
     before_view['motionReference']=ref.get_attribute('href')
    # Click the actual button (with touch-sized layout at 390 px), read the
    # displayed image checksum and credited original, then hit the return.
    click('#vPair')
    photo=page.evaluate("""async()=>{const j=Q.k('vImage');await j.decode();return{src:Q.k('vCredit').querySelector('a').href,sha:await Q.digest(j.src),w:j.naturalWidth,h:j.naturalHeight}}""")
    marker=page.locator('#vPhotoMark')
    if view.get('photoMarker'):
     assert marker.is_visible() and marker.inner_text()==view['photoMarker']['label']
     before_view['photoMarker']=marker.inner_text()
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
     D.setdefault('pinMiss',[]).append([phase,i])
    else:
     pin=pins.first;detail=pin.get_attribute('data-detail');to=i if detail else int(pin.get_attribute('data-spot'))
     hit=pin.evaluate("""e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===e}""")
     assert hit,(phase,i,to)
     clearance=pin.evaluate("""e=>{const a=e.parentNode.getBoundingClientRect(),px=a.x+Number(e.dataset.subjectX),py=a.y+Number(e.dataset.subjectY),r=e.getBoundingClientRect(),t=e.querySelector('span').getBoundingClientRect(),dx=Math.max(t.left-px,0,px-t.right);return {point:[px,py],labelClearancePx:dx,buttonCenterOffsetPx:Math.abs((r.left+r.right)/2-px),pointHasControl:!!document.elementFromPoint(px,py)?.closest('.vSpot')}}""")
     assert not clearance['pointHasControl'] and clearance['labelClearancePx']>=9 and clearance['buttonCenterOffsetPx']>=65,clearance
     before_view['subjectClearance']=clearance
     if detail:
      assert int(detail)==i and i in (4,6,10) and pin.get_attribute('data-spot') is None
      before_detail=page.evaluate("async()=>{await Q.frame();return{angle:Q.angle(),hash:location.search+location.hash,look:window.__view?.slice(),transform:Q.k('vImage').style.transform}}")
      triggers=[]
      for method in ('pointer','Enter'):
       pin=page.locator('#vSpots button[data-detail]')
       if method=='pointer':pointer(pin)
       else:pin.evaluate('(e)=>e.focus()');page.keyboard.press('Enter')
       assert page.locator('#vReturn').is_visible(),(phase,i,method)
       assert not page.locator('#vSpots button').count()
       close=page.evaluate("""async()=>{const j=Q.k('vImage');await j.decode();return {sha:await Q.digest(j.src),photo:Q.k('vTitle').textContent,marker:Q.k('vPhotoMark').textContent,source:Q.k('vCredit').querySelector('a').href,online:[...Q.k('vCredit').querySelectorAll('a')].at(-1)?.href}}""")
       assert close['sha']==sha(view['match']) and unquote(close['source'])==unquote(by[view['match']]['source']) and close['marker']==view['photoMarker']['label'],(i,close)
       assert unquote(close['online'])==unquote(view['reference']['url'])
       if phase in ('day','night') and method=='pointer':close['screenshot']=record(page,phase+'-detail-'+str(i))
       pointer(page.locator('#vReturn'))
       back=page.evaluate("async()=>{await Q.frame();return{angle:Q.angle(),hash:location.search+location.hash,look:window.__view?.slice(),transform:Q.k('vImage').style.transform}}")
       assert back['angle']==i and back['hash']==before_detail['hash']
       assert same(before_detail['look'],back['look']) if live else back['transform']==before_detail['transform'],(phase,i,back,before_detail)
       if phase in ('day','night') and method=='pointer':close['returnScreenshot']=record(page,phase+'-from-detail-'+str(i))
       triggers.append({'input':method,**close,'returned':i})
      nav=page.locator('#vContinue')
      if i==10:assert not nav.is_visible()
      else:
       assert nav.is_visible() and 'Далее:' in nav.inner_text() and nav.evaluate("e=>e.closest('#vSpots')===null")
       pointer(nav); assert page.evaluate('Q.angle()')==i+1
      before_view['detailChain']={'detail':i,'triggers':triggers,'separateNext':None if i==10 else i+1}
      before_view['pin']=i
     else:
      assert not page.locator('#vContinue').is_visible()
      pointer(pin)
      assert page.evaluate('Q.angle()')==to
      page.evaluate("i=>Q.cam(i)",i);page.locator('#vSpots button').first.evaluate('(e)=>e.focus()');page.keyboard.press('Enter')
      assert page.evaluate('Q.angle()')==to
      before_view['pin']=to
      if i in (2,5,7,8,9):
       expected=data['views'][to-1]; assert page.locator('#vTitle').inner_text()==expected['title']
       pointer(page.locator('#vPair')); image_info=page.locator('#vImage').evaluate('async e=>{await e.decode(); return Q.digest(e.src)}')
       assert image_info==sha(expected.get('locator',{}).get('photo',expected['match']))
       pointer(page.locator('#vReturn'));assert page.evaluate('Q.angle()')==to
       before_view['detailChain']={'pin':to,'title':expected['title'],'photo':expected.get('locator',{}).get('photo',expected['match']),'sha256':image_info,'input':'touch' if w==390 else 'mouse','returned':to}
    D['runs'].append({**before_view,'photo':photo,'sameAngle':True,'exactUserViewRestoration':manual is not None})
    (dump/f'{mode}-{w}x{h}.json').write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
    print(mode,w,phase,i,'ok',flush=True)
  page.evaluate("""()=>{for(let i=0;i<4&&!Q.k('vTime').title.includes('День');i++)Q.k('vTime').click()}""")
  click('#vClose')
  after=page.evaluate("""async gl=>{const r=Q.route(),s=Q.k('still');if(gl){await Q.frame();return Q.route()}await s.decode();return {...r,tile:await Q.digest(s.src)}}""",live)
  D['routeAfter']=after
  if live:D['measuredJunctionAfterXZ']=atJunction(after['matrix'])
  else:assert after['tile']==sha('visits/kupala-park-8.webp')
  D['junctionAfterScreenshot']=record(page,'museum-junction-after')
  assert before['url']==after['url'] and abs(before['d']-after['d'])<1e-5 and before['step']==after['step'],(before,after)
  assert same(before['matrix'],after['matrix']) if live else before['tile']==after['tile']
  page.set_viewport_size({'width':h,'height':w})
  assert page.locator('#trailPanel').is_visible()
  page.set_viewport_size({'width':w,'height':h})
  D['rotatedAndReturned']=True
  D['atlasAndSearch']=map_and_find(page,w,h,mode)
  if not live:
   page.close()
   direct=[]
   for key,sel,asset in [('visit=kupala-park&angle=4','#vImage','visits/kupala-park-4-dusk.webp'),('walk=kupala-park','#still','visits/kupala-park-1-dusk.webp')]:
    for anchor in ['','#kupala-park']:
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
