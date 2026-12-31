"""Local real-input verification. Arguments: chromium, width, webgl|fallback, [day-only].
Exact assembly hash and results are saved under docs/evidence/kupala-crossing/browser. Append mesa for native software Mesa WebGL2.
"""
import sys, json, hashlib, os, time, base64, subprocess
from urllib.parse import unquote
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
build=root/os.environ.get("CROSSING_BUILD","dist/index.html")
w=int(sys.argv[2]);h={390:844,1350:875}[w];live=sys.argv[3]=='webgl'
dayonly='day-only' in sys.argv[4:]
mesa=live and 'mesa' in sys.argv[4:]
only_phase=os.getenv('MW75_PHASE')
only_range=os.getenv('MW75_RANGE')
bounds=tuple(map(int,only_range.split('-'))) if only_range else None
suffix=('-day-only' if dayonly else '')+(('-'+only_phase) if only_phase else '')+(('-'+only_range) if only_range else '')
mode=sys.argv[3];phase_set=[('day','День')] if dayonly else [('day','День'),('dusk','Закат'),('night','Ночь')]
if only_phase:phase_set=[p for p in phase_set if p[0]==only_phase]
assert phase_set
dump=root/'docs/evidence/kupala-crossing/browser';dump.mkdir(exist_ok=True,parents=True)
source_receipt=root/'docs/evidence/kupala-crossing/render-inputs.json'
if not source_receipt.exists():raise RuntimeError('Final render input receipt is not ready; do not test an intermediate scene.')
scene=json.loads(source_receipt.read_text())
assert scene['sourceSha256']==subprocess.check_output(['node','--input-type=module','-e',"import {fingerprint} from './tools/kupala-input-fingerprint.mjs';process.stdout.write(fingerprint().sha256)"],cwd=root,text=True)
D={'width':w,'height':h,'mode':mode,'success':False,'profiles':phase_set,'buildSha256':hashlib.sha256(build.read_bytes()).hexdigest(),'runs':[],'errors':[]}
riser=json.loads((root/'docs/evidence/kupala-crossing/riser-visibility-r3.json').read_text())
data=json.loads((root/'data/visit-kupala-crossing.json').read_text());photos=json.loads((root/'docs/kupala-crossing-photos.json').read_text());by={i['photo']:i for i in photos}
# Tests submit real WebGL draw calls on demand; no screenshot or matrix is mocked.
probe="(()=>{const P=WebGL2RenderingContext.prototype,L=new WeakMap(),VP=new WeakMap(),g=P.getUniformLocation,z=P.viewport,m=P.uniformMatrix4fv;\n P.getUniformLocation=function(a,n){let o=g.call(this,a,n);if(o&&(n==='viewMatrix'||n==='projectionMatrix'))L.set(o,n);return o};\n P.viewport=function(x,y,w,h){VP.set(this,[w,h]);return z.call(this,x,y,w,h)};\n P.uniformMatrix4fv=function(...a){const n=L.get(a[0]),v=VP.get(this);if(n&&this.canvas.id==='world'&&v&&v[0]===this.canvas.width&&v[1]===this.canvas.height&&v[0]!==v[1]){\n const q=a[2];if(n==='projectionMatrix'&&Math.abs(q[15])<.001&&Math.abs(q[11]+1)<.001)window.__projection=Array.from(q);if(n==='viewMatrix'&&(Math.abs(q[12])+Math.abs(q[14])>5)&&Math.abs(q[15]-1)<.001){const b=window.__view;if(!b||q[12]!==b[12]||q[13]!==b[13]||q[14]!==b[14]||q[2]!==b[2]||q[6]!==b[6]||q[10]!==b[10])window.__view=Array.from(q);window.__vp=v;window.__seq=(window.__seq||0)+1}}return m.apply(this,a)};})()"
pace='(()=>{const native=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window),q=new Map();let no=10,armed=0,clock=0;window.__qaHold=false;\nconst flush=t=>{const v=Array.from(q.values());q.clear();for(const f of v)f.call(window,t)};\nconst schedule=()=>{if(!armed&&!window.__qaHold)armed=native(t=>{armed=0;if(!window.__qaHold){flush(t);if(q.size)schedule()}})};\nwindow.requestAnimationFrame=cb=>{let id=++no;q.set(id,cb);schedule();return id};window.cancelAnimationFrame=id=>q.delete(id);\nwindow.__qaAdvance=(ms=0)=>{if(armed)cancel(armed);armed=0;clock=Math.max(clock,performance.now())+ms;flush(clock);return Promise.resolve()}})()'
helpers="""()=>{window.Q={k:id=>document.getElementById(id),frame:()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))),angle:()=>1+Number(document.querySelector('[data-camera][aria-pressed=true]').dataset.camera),cam:i=>document.querySelector('[data-camera="'+(i-1)+'"]').click(),digest:async s=>{const b=s.startsWith('data:')?Uint8Array.from(atob(s.split(',',2)[1]),c=>c.charCodeAt(0)):new Uint8Array(await (await fetch(s)).arrayBuffer());return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),b=>b.toString(16).padStart(2,'0')).join('')},route:()=>({url:location.search+location.hash,d:+document.getElementById('trailBar').value,phase:document.documentElement.dataset?.phase,step:Q.k('trailStage').textContent,matrix:window.__view?.slice()||null})}}"""
def same(a,b,threshold=1e-5):
 return a is not None and b is not None and max(abs(i-j) for i,j in zip(a,b))<threshold
def record(page,label):
 if live:
  raw=page.context.new_cdp_session(page); b=base64.b64decode(raw.send('Page.captureScreenshot',{'format':'jpeg','quality':75,'fromSurface':True,'captureBeyondViewport':False})['data']);raw.detach()
 else:b=page.screenshot(type='jpeg',quality=75,timeout=90000)
 name=f'{mode}-{w}x{h}-{label}{suffix}.jpg';(dump/name).write_bytes(b)
 return {'file':name,'sha256':hashlib.sha256(b).hexdigest(),'size':len(b)}
def sha(f):return hashlib.sha256((root/'public'/f).read_bytes()).hexdigest()
def drag(page,who):
 x,y=page.evaluate("""id=>{for(let t of [.28,.38,.45,.54])for(let r of [.36,.45,.51,.62]){const x=Math.floor(innerWidth*r),y=Math.floor(innerHeight*t); if(document.elementFromPoint(x,y)?.id===id)return[x,y]} throw Error('no exposed '+id)}""",who)
 page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+29,y+11,steps=2);page.mouse.up()
def run():
 # Optional local coordination only: never create this marker in the repository.
 # Wait before opening any renderer, so another local suite can use the slot.
 if live:
  gate=root/'.qa-local'/f'hold-webgl-{w}'
  if gate.exists(): print('waiting for the reserved WebGL lane',flush=True)
  while gate.exists(): time.sleep(2)
 with sync_playwright() as pw:
  flags=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--disable-component-update']
  env={**os.environ}
  if mesa:
   flags+=['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--disable-vulkan','--disable-gpu-watchdog']
   env.update(LIBGL_ALWAYS_SOFTWARE='1',GALLIUM_DRIVER='llvmpipe',EGL_PLATFORM='surfaceless',LP_NUM_THREADS='3')
  elif live: flags+=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-watchdog']
  else:flags+=['--disable-gpu','--disable-webgl']
  b=pw.chromium.launch(executable_path=sys.argv[1],args=flags,env=env)
  page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='reduce',has_touch=w==390)
  page.route('**/*',lambda r:r.abort() if r.request.url.startswith(('https:','http:')) and not r.request.url.startswith('http://127.0.0.1:') else r.continue_())
  if live:page.add_init_script(pace);page.add_init_script(probe)
  page.set_default_timeout(90000)
  page.on('pageerror',lambda e:D['errors'].append(str(e)))
  started=time.perf_counter()
  original_query='&metres=74' if w==390 else '&metres=87&back=1'
  page.goto(os.environ.get('CROSSING_URL',build.as_uri())+'?walk=kupala-crossing'+original_query+'#kupala-crossing',wait_until='domcontentloaded',timeout=180000)
  page.locator('#loading').wait_for(state='hidden',timeout=360000);page.locator('#trailPanel').wait_for()
  D['untilRouteUsableMs']=round(1000*(time.perf_counter()-started),1)
  page.evaluate(helpers)
  if live:
   actual_start=page.locator('#trailBar').evaluate('e=>+e.value')
   assert abs(actual_start-(69.70885412071819 if w==390 else 95.93966117304647))<1e-6,actual_start
   D['deepLink']={'urlQuery':original_query,'actualDistance':actual_start}
   page.evaluate("()=>{window.__qaHold=true;Q.frame=()=>window.__qaAdvance(17)}")
   D['renderSchedule']='Actual engine and shaders, on-demand RAF while actions run; no performance claim.'
  def click(sel):
   loc=page.locator(sel)
   if live:
    x,y=loc.evaluate("""e=>{e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(!r.width||!r.height||!e.contains(document.elementFromPoint(x,y)))throw Error('blocked '+e.id);return [x,y]}""")
    page.mouse.click(x,y)
   else:loc.click()
  assert page.evaluate("document.body.classList.contains('live')")==live
  D['engine']=b.version
  D['renderer']=page.evaluate('''()=>{const c=document.getElementById('world'),g=c?.getContext('webgl2'),e=g?.getExtension('WEBGL_debug_renderer_info');return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null}''') if live else None
  if live:
   page.evaluate("()=>{let s=Q.k('trailBar');s.value='27.5';s.dispatchEvent(new Event('input'))}")
   old=page.evaluate("async()=>{await Q.frame();return Q.route()}")
   drag(page,'world')
   before=page.evaluate("async()=>{await Q.frame();return Q.route()}")
   assert not same(old['matrix'],before['matrix'],.001) and abs(before['d']-27.5)<1e-5,(old,before)
  else:
   click('#trailNext');click('#trailNext')
   before=page.evaluate("async()=>{const r=Q.route(),s=Q.k('still');await s.decode();return {...r,tile:await Q.digest(s.src)}}")
   assert before['d']>10
  D['routeBefore']=before
  click('#trailPhoto');click('#openVisit')
  page.locator('#vCounter').wait_for()
  assert page.evaluate("new URL(location.href).searchParams.get('visit')")=='kupala-crossing'
  page.set_viewport_size({'width':h,'height':w});page.evaluate('async()=>await Q.frame()');
  assert page.locator('#vCounter').is_visible(); page.set_viewport_size({'width':w,'height':h});page.evaluate('async()=>await Q.frame()');D['rotatedAndRestored']=True
  if not bounds:
   c=page.locator('#vCycle');c.focus();page.keyboard.press('Enter')
   cycle=page.evaluate("async()=>{const i=Q.k('vCycleFilm').querySelector('img');await i.decode();return [i.naturalWidth,i.naturalHeight,await Q.digest(i.src)]}")
   assert cycle==[520,248,sha(data['modelReplay'])]
   c.focus();page.keyboard.press('Enter');assert page.locator('#vCycleFilm img').count()==0
   D['metricReplayOpenedAndStoppedWithEnter']=True;page.locator('#vBody').evaluate('e=>e.scrollTop=0')
  for phase,tag in phase_set:
   page.evaluate("""tag=>{for(let i=0;i<4&&!Q.k('vTime').title.includes(tag);i++)Q.k('vTime').click();if(!Q.k('vTime').title.includes(tag))throw Error(tag)}""",tag)
   for i,view in enumerate(data['views'],1):
    if bounds and not bounds[0]<=i<=bounds[1]:continue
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
    else:assert before_view['image']==sha(f"visits/kupala-crossing-{i}{'-'+phase if phase!='day' else ''}.webp")
    before_view['shot']=record(page,phase+'-view-'+str(i))
    manual=None
    if i==3 and phase=='day':
     if live:
      drag(page,'vFrame')
      manual=page.evaluate("async()=>{await Q.frame();return window.__view?.slice()}")
      assert not same(manual,before_view['look'],.001),'manual view rotation did not change camera'
     else:
      click('#vPlus')
      manual=page.locator('#vImage').evaluate('(e)=>e.style.transform')
      assert '1.38' in manual,manual
    if view.get('reference'):
     ref=page.locator('#vViewReference a')
     assert ref.count()==1 and ('нужна сеть' in ref.inner_text())
     assert ref.get_attribute('href')==view['reference']['url']
     before_view['motionReference']=ref.get_attribute('href')
    # Click the actual button (with touch-sized layout at 390 px), read the
    # displayed image checksum and credited original, then hit the return.
    click('#vPair')
    photo=page.evaluate("""async()=>{const j=Q.k('vImage');await j.decode();return{src:Q.k('vCredit').querySelector('a').href,sha:await Q.digest(j.src),w:j.naturalWidth,h:j.naturalHeight}}""")
    assert unquote(photo['src'])==unquote(by[view['match']]['source']) and photo['sha']==sha(view['match']),photo
    if view.get('photoFocus'):
     marker=page.locator('#vPhotoLocator')
     marker.wait_for(state='visible')
     point=marker.evaluate('e=>{const r=e.getBoundingClientRect(),f=Q.k("vFrame").getBoundingClientRect();return {x:r.left+r.width/2-f.left,y:r.top+r.height/2-f.top,w:f.width,h:f.height}}')
     assert 0<point['x']<point['w'] and 0<point['y']<point['h'],point
     before_view['photoLocator']=point
     if phase=='day':before_view['pairShot']=record(page,'pair-photo-view-'+str(i))
    click('#vReturn')
    result=page.evaluate("async()=>{if(document.body.classList.contains('live'))await Q.frame();return {angle:Q.angle(),hash:location.search+location.hash,look:window.__view?.slice(),transform:Q.k('vImage').style.transform}}")
    assert result['angle']==i and result['hash']==before_view['hash'],result
    if manual is not None:
     assert same(manual,result['look']) if live else result['transform']==manual
     click('#vCenter')
    if live and manual is None:assert same(before_view['look'],result['look']),result
    pins=page.locator('#vSpots button[data-spot-action="compare"]')
    if not pins.count():
     D.setdefault('pinMiss',[]).append([phase,i])
    else:
     assert pins.count()==1
     name=view['spot']['label']
     hit=pins.evaluate("""e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===e}""")
     assert hit and pins.inner_text()==name,(phase,i,name)
     if i==4:
      edge=page.evaluate("""([live,samples])=>{
       const bounds=Q.k('vSpots').getBoundingClientRect(),cap=document.querySelector('.vCaption').getBoundingClientRect();
       const label=Q.k('vSpots').querySelector('[data-label-side="above"] span'),tag=label.getBoundingClientRect();
       const m=window.__view,v=window.__projection;
       const mul=(a,b)=>[0,1,2,3].map(i=>a[i]*b[0]+a[4+i]*b[1]+a[8+i]*b[2]+a[12+i]*b[3]);
       const w=live?bounds.width:Math.min(bounds.width,bounds.height*1.6),h=live?bounds.height:w/1.6;
       return samples.map(row=>{
        let [u,k]=row.postcardNdc;
        if(live){if(!m||!v)throw Error('camera projection missing');const a=mul(v,mul(m,[...row.world,1]));[u,k]=[a[0]/a[3],a[1]/a[3]]}
        const x=bounds.left+(bounds.width+u*w)/2,y=bounds.top+(bounds.height-k*h)/2;
        return {x,y,inside:x>bounds.left&&x<bounds.right&&y>bounds.top&&y<bounds.bottom,
                noCaption:y<cap.top,aboveGap:y-tag.bottom,inTag:x>=tag.left&&x<=tag.right&&y>=tag.top&&y<=tag.bottom};
       });
      }""",[live,riser['screenTargets']])
      assert len(edge)==6 and all(q['inside'] and q['noCaption'] and not q['inTag'] for q in edge),(mode,w,phase,edge)
      before_view['riserFrameProof']=edge
     def verify_detail(input_method):
      c=page.locator('#vSpotDetail')
      assert c.locator('strong').inner_text()==name and view['detail'] in c.inner_text()
      value=page.evaluate("""async()=>{const j=Q.k('vImage');await j.decode();return {sha:await Q.digest(j.src),src:Q.k('vCredit').querySelector('a').href,title:Q.k('vTitle').textContent,model:Q.k('vReturn').getAttribute('aria-label')}}""")
      assert value['sha']==sha(view['match']) and unquote(value['src'])==unquote(by[view['match']]['source'])
      assert view['title'] in value['model']
      marker=page.locator('#vPhotoLocator')
      if view.get('photoFocus'):assert marker.is_visible()
      else:assert marker.is_hidden()
      if phase=='day' and input_method=='mouse':before_view['pinShot']=record(page,'pin-detail-view-'+str(i))
      click('#vReturn')
      same_pin=page.evaluate("async()=>{await Q.frame();return [Q.angle(),window.__view?.slice()]}")
      assert same_pin[0]==i,same_pin
      if live and manual is None:assert same(same_pin[1],before_view['look'])
      return value
     click('#vSpots button[data-spot-action="compare"]')
     before_view['pinnedPhoto']=verify_detail('mouse')
     if phase=='day':
      pins.focus();page.keyboard.press('Enter')
      verify_detail('keyboard')
     before_view['pin']=i
     before_view['pinLabel']=name
     if w==390 and phase=='day':
      box=pins.bounding_box()
      assert box and box['width']>=22 and box['height']>=22,(w,phase,box)
      page.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2)
      verify_detail('touch')
      before_view['markerTouched']=True
    D['runs'].append({**before_view,'photo':photo,'sameAngle':True,'exactUserViewRestoration':manual is not None})
    # Checkpoint only; success remains false until the exact tour is restored.
    (dump/f'{mode}-{w}x{h}{suffix}.json').write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
    print(mode,w,phase,i,'ok',flush=True)
  page.evaluate("""()=>{for(let i=0;i<4&&!Q.k('vTime').title.includes('День');i++)Q.k('vTime').click()}""")
  click('#vClose')
  after=page.evaluate("""async gl=>{const r=Q.route(),s=Q.k('still');if(gl){await Q.frame();return Q.route()}await s.decode();return {...r,tile:await Q.digest(s.src)}}""",live)
  D['routeAfter']=after
  assert before['url']==after['url'] and abs(before['d']-after['d'])<1e-5 and before['step']==after['step'],(before,after)
  assert same(before['matrix'],after['matrix']) if live else before['tile']==after['tile']
  if live:
   # The actual built app receives an input event and a reverse click, not a replacement controller.
   D['scrubUI']=[]
   for bank,target in ((65.09824698790607,74),(65.09824698790607,87),(99.5900836605305,74),(99.5900836605305,87)):
    for turn in (False,True):
     def seek(value):
      return page.evaluate("""async n=>{const s=Q.k('trailBar');s.value=String(n);s.dispatchEvent(new Event('input',{bubbles:true}));await Q.frame();const m=window.__view;return[+s.value,-(m[0]*m[12]+m[1]*m[13]+m[2]*m[14]),-(m[8]*m[12]+m[9]*m[13]+m[10]*m[14]),Q.k('trailHint').textContent]}""",value)
     seek(bank)
     if turn:click('#trailReverse')
     actual=seek(target)
     assert (abs(actual[0]-69.70885412071819)<.001 if bank<70 else abs(actual[0]-95.93966117304647)<.001),actual
     assert 'ползунком' in actual[3],actual
     D['scrubUI'].append({'from':bank,'wanted':target,'reverseButton':turn,'actualDistance':actual[0],'cameraXZ':actual[1:3]})
     if turn:click('#trailReverse')
  else:
   D['staticScrubHidden']=page.locator('#trailBar').is_hidden()
   assert D['staticScrubHidden']
   photos=[]
   def static_stop():
    return page.evaluate("""async()=>{const j=Q.k('still');await j.decode();return [Number(Q.k('trailBar').value),await Q.digest(j.src)]}""")
   while not page.locator('#trailPrev').is_disabled():click('#trailPrev')
   photos.append(static_stop())
   while not page.locator('#trailNext').is_disabled():
    assert len(photos)<6
    click('#trailNext');photos.append(static_stop())
   assert len(photos)==5 and len({x[1] for x in photos})==5 and photos[0][0]==0 and photos[-1][0]>152
   back=photos[-1:]
   while not page.locator('#trailPrev').is_disabled():
    assert len(back)<6
    click('#trailPrev');back.append(static_stop())
   assert back==photos[::-1]
   D['staticBothWays']=photos
  if live and w==1350:
   # Sample both directions via the actual tour controls and renderer, not
   # a fake camera. Collision continuity between these browser samples is
   # covered separately by the 10 cm mesh/footprint sweep.
   click('#trailReverse')
   D['walkReverse']=page.evaluate("""async()=>{
    const s=Q.k('trailBar'),limit=Number(s.max),visited=[];
    for(let i=8;i>=0;i--){
      s.value=String(limit*i/8);s.dispatchEvent(new Event('input'));await Q.frame();
      let m=window.__view;visited.push({d:Number(s.value),x:-(m[0]*m[12]+m[1]*m[13]+m[2]*m[14]),z:-(m[8]*m[12]+m[9]*m[13]+m[10]*m[14]),heading:Math.atan2(-m[2],m[10])});
    }
    return visited
   }""")
   click('#trailReverse')
   D['walkForward']=page.evaluate("""async()=>{
    const s=Q.k('trailBar'),limit=Number(s.max),visited=[];
    for(let i=0;i<=8;i++){
      s.value=String(limit*i/8);s.dispatchEvent(new Event('input'));await Q.frame();
      let m=window.__view;visited.push({d:Number(s.value),x:-(m[0]*m[12]+m[1]*m[13]+m[2]*m[14]),z:-(m[8]*m[12]+m[9]*m[13]+m[10]*m[14]),heading:Math.atan2(-m[2],m[10])});
    }
    return visited
   }""")
   from math import hypot
   assert abs(D['walkForward'][0]['d'])<.001 and D['walkForward'][-1]['d']>152
   assert hypot(D['walkForward'][0]['x']-692.62911,D['walkForward'][0]['z']-264.84948)<.05
   assert hypot(D['walkForward'][-1]['x']-620.24742,D['walkForward'][-1]['z']-238.14861)<.05
   for forward,backward in zip(D['walkForward'],reversed(D['walkReverse'])):
    if abs(forward['d']-backward['d'])>1e-6:
     assert abs(forward['d']-69.70885412071819)<1e-6 and abs(backward['d']-95.93966117304647)<1e-6,(forward,backward)
    else:assert hypot(forward['x']-backward['x'],forward['z']-backward['z'])<.05
  click('#trailMap')
  assert page.locator('#atlas').is_visible()
  atlas=page.evaluate("""()=>({title:document.querySelector('#atlasTop b').textContent,caption:document.querySelector('#atlasTop span').textContent,stops:document.querySelectorAll('#trailMarks button').length,bitmap:[Q.k('bigmap').width,Q.k('bigmap').height],shown:document.querySelectorAll('#labels button:not([hidden])').length})""")
  assert atlas['title']=='Пешком · 153 м' and atlas['stops']==5 and atlas['bitmap']==[w,h] and atlas['shown']>=1,atlas
  D['map']=atlas
  page.keyboard.press('Escape');click('#trailExit')
  if page.locator('#mobileSearch').is_visible():click('#mobileSearch')
  page.locator('#query').fill('купала переход')
  assert 'Улица Янки Купалы' in page.locator('#results').inner_text()
  assert not D['errors'],D['errors']
  assert not D.get('pinMiss'),D.get('pinMiss')
  b.close()
  D['success']=True
try:run()
except Exception as error:
 D['failure']=repr(error);raise
finally:
 (dump/f"{mode}-{w}x{h}{suffix}.json").write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
