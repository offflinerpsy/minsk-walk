"""Local real-input verification. Arguments: chromium, width, webgl|fallback, [day-only].
Full SHA and results are saved under docs/evidence/alexander-square/browser.
"""
import sys, json, hashlib, base64, os
from urllib.parse import unquote, urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
build=root/os.environ.get("ALEXANDER_BUILD","dist/index.html")
entry=os.environ.get("ALEXANDER_URL") or build.as_uri()
local=urlsplit(entry)
if local.scheme != 'file' and (local.scheme != 'http' or local.hostname != '127.0.0.1' or not local.port or local.username):
 raise ValueError("Use an offline file or an isolated loopback origin")
w=int(sys.argv[2]);h={390:844,1350:875}[w];live=sys.argv[3]=='webgl'
dayonly='day-only' in sys.argv[4:]
mesa=live and 'mesa' in sys.argv[4:]
mode=sys.argv[3];phase_set=[('day','День')] if dayonly else [('day','День'),('night','Ночь')]
dump=root/os.environ.get('ALEXANDER_EVIDENCE','docs/evidence/alexander-square/browser');dump.mkdir(exist_ok=True)
D={'width':w,'height':h,'mode':mode,'success':False,'profiles':phase_set,'buildSha256':hashlib.sha256(build.read_bytes()).hexdigest(),'runs':[],'errors':[]}
data=json.loads((root/'data/visit-alexander-square.json').read_text());photos=json.loads((root/'docs/alexander-square-photos.json').read_text());by={i['photo']:i for i in photos}
probe="""(()=>{const P=WebGL2RenderingContext.prototype,L=new WeakMap(),VP=new WeakMap(),g=P.getUniformLocation,z=P.viewport,m=P.uniformMatrix4fv;
 P.getUniformLocation=function(a,n){let o=g.call(this,a,n);if(o&&n==='viewMatrix')L.set(o,n);return o};
 P.viewport=function(x,y,w,h){VP.set(this,[w,h]);return z.call(this,x,y,w,h)};
 P.uniformMatrix4fv=function(...a){const v=VP.get(this);if(L.has(a[0])&&this.canvas.id==='world'&&v&&v[0]===this.drawingBufferWidth&&v[1]===this.drawingBufferHeight&&v[0]!==v[1]){const q=a[2];
 if(Math.abs(q[12])+Math.abs(q[14])>5&&Math.abs(q[15]-1)<.001){window.__view=Array.from(q);window.__count=(window.__count||0)+1}}return m.apply(this,a)};})()"""
helpers="""()=>{window.Q={k:id=>document.getElementById(id),frame:()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))),angle:()=>1+Number(document.querySelector('[data-camera][aria-pressed=true]').dataset.camera),cam:i=>document.querySelector('[data-camera="'+(i-1)+'"]').click(),digest:async s=>{const b=s.startsWith('data:')?Uint8Array.from(atob(s.split(',',2)[1]),c=>c.charCodeAt(0)):new Uint8Array(await (await fetch(s)).arrayBuffer());return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),b=>b.toString(16).padStart(2,'0')).join('')},route:()=>({url:location.search+location.hash,d:+document.getElementById('trailBar').value,phase:document.documentElement.dataset?.phase,step:Q.k('trailStage').textContent,matrix:window.__view?.slice()||null})}}"""
def same(a,b,threshold=1e-5):
 return a is not None and b is not None and max(abs(i-j) for i,j in zip(a,b))<threshold
def record(page,label):
 b=page.screenshot(type='jpeg',quality=75,timeout=90000)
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
  page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='reduce')
  def own_request(r):
   t=urlsplit(r.request.url)
   if t.scheme in ('http','https') and (t.scheme,t.netloc)!=(local.scheme,local.netloc):return r.abort()
   return r.continue_()
  page.route('**/*',own_request)
  if live:page.add_init_script(probe)
  page.set_default_timeout(90000)
  page.on('pageerror',lambda e:D['errors'].append(str(e)))
  page.goto(entry+'?walk=alexander-square#alexander-square',wait_until='domcontentloaded',timeout=180000)
  page.locator('#loading').wait_for(state='hidden',timeout=360000);page.locator('#trailPanel').wait_for()
  page.evaluate(helpers)
  assert page.evaluate("document.body.classList.contains('live')")==live
  D['engine']=b.version
  D['renderer']=page.evaluate('''()=>{const c=document.getElementById('world'),g=c?.getContext('webgl2'),e=g?.getExtension('WEBGL_debug_renderer_info');return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null}''') if live else None
  if live:
   page.evaluate("()=>{let s=Q.k('trailBar');s.value='135.47';s.dispatchEvent(new Event('input'))}")
   old=page.evaluate("async()=>{await Q.frame();return Q.route()}")
   drag(page,'world')
   before=page.evaluate("async()=>{await Q.frame();return Q.route()}")
   assert not same(old['matrix'],before['matrix'],.001) and abs(before['d']-135.47)<1e-5,(old,before)
  else:
   page.locator('#trailNext').click();page.locator('#trailNext').click()
   before=page.evaluate("async()=>{const r=Q.route(),s=Q.k('still');await s.decode();return {...r,tile:await Q.digest(s.src)}}")
   assert before['d']>100
  D['routeBefore']=before
  page.locator('#trailPhoto').click();page.locator('#openVisit').click()
  page.locator('#vCounter').wait_for()
  assert page.evaluate("new URL(location.href).searchParams.get('visit')")=='alexander-square'
  for phase,tag in phase_set:
   page.evaluate("""tag=>{for(let i=0;i<4&&!Q.k('vTime').title.includes(tag);i++)Q.k('vTime').click();if(!Q.k('vTime').title.includes(tag))throw Error(tag)}""",tag)
   for i,view in enumerate(data['views'],1):
    page.evaluate("i=>Q.cam(i)",i)
    before_view=page.evaluate("""async([i,gl,x,z,targetX,targetZ])=>{
      const {k,digest}=Q
      const err=()=>{const m=window.__view;if(!m)return 1e5;return Math.hypot(-(m[0]*m[12]+m[1]*m[13]+m[2]*m[14])-x,-(m[8]*m[12]+m[9]*m[13]+m[10]*m[14])-z)}
      const headingError=()=>{const m=window.__view;if(!m)return Math.PI
        const a=targetX-x,b=targetZ-z, u=-m[2],v=-m[10]
        return Math.abs(Math.atan2(u*b-v*a,u*a+v*b))
      };
      if(gl)await Q.frame();
      let n=0;while(gl&&(err()>.022||headingError()>.003)&&n++<48)await new Promise(r=>requestAnimationFrame(r));
      const m=gl?window.__view?.slice():null,j=k('vImage'),pane=k('vPanel'),body=k('vBody')
      if(!gl)await j.decode()
      return {i,angle:Q.angle(),hash:location.search+location.hash,title:k('vTitle').textContent,gl:j.hidden,look:m,posErr:gl?err():0,headingErr:gl?headingError():0,
       image:gl?null:await digest(j.src),overflow:pane.scrollWidth-pane.clientWidth>1||body.scrollWidth-body.clientWidth>1,pins:k('vSpots').childElementCount}
    }""",[i,live,*view['pose'][:2],*view['pose'][3:5]])
    assert before_view['angle']==i and before_view['gl']==live and before_view['title']==view['title'] and not before_view['overflow'],before_view
    if live: assert before_view['posErr']<.022 and before_view['headingErr']<.003,before_view
    else:assert before_view['image']==sha(f"visits/alexander-square-{i}{'-night' if phase=='night' else ''}.webp")
    if i==3:
     label=page.locator('#vSpots button span').first.bounding_box()
     frame=page.locator('#vFrame').bounding_box()
     before_view['rimLabelPx']=label
     assert label and label['x'] + label['width'] < frame['width']*.40 and label['y'] > frame['height']*.53,(label,frame)
    if i in (2,3,4,5,6,7):before_view['shot']=record(page,phase+'-view-'+str(i))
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
    # Click the actual button (with touch-sized layout at 390 px), read the
    # displayed image checksum and credited original, then hit the return.
    page.locator('#vPair').click()
    photo=page.evaluate("""async()=>{const j=Q.k('vImage');await j.decode();return{src:Q.k('vCredit').querySelector('a').href,sha:await Q.digest(j.src),w:j.naturalWidth,h:j.naturalHeight}}""")
    assert unquote(photo['src'])==unquote(by[view['match']]['source']) and photo['sha']==sha(view['match']),photo
    page.locator('#vReturn').click()
    result=page.evaluate("async()=>{if(document.body.classList.contains('live'))await Q.frame();return {angle:Q.angle(),hash:location.search+location.hash,look:window.__view?.slice(),transform:Q.k('vImage').style.transform}}")
    assert result['angle']==i and result['hash']==before_view['hash'],result
    if manual is not None:
     assert same(manual,result['look']) if live else result['transform']==manual
     page.locator('#vCenter').click()
    if live and manual is None:assert same(before_view['look'],result['look']),result
    pins=page.locator('#vSpots button')
    if not pins.count():
     D.setdefault('pinMiss',[]).append([phase,i])
    else:
     pin=pins.first;to=int(pin.get_attribute('data-spot'))
     hit=pin.evaluate("""e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===e}""")
     assert hit,(phase,i,to)
     pin.click()
     assert page.evaluate('Q.angle()')==to
     page.evaluate("i=>Q.cam(i)",i);page.locator('#vSpots button').first.focus();page.keyboard.press('Enter')
     assert page.evaluate('Q.angle()')==to
     before_view['pin']=to
    D['runs'].append({**before_view,'photo':photo,'sameAngle':True,'exactUserViewRestoration':manual is not None})
    print(mode,w,phase,i,'ok',flush=True)
  page.evaluate("""()=>{for(let i=0;i<4&&!Q.k('vTime').title.includes('День');i++)Q.k('vTime').click()}""")
  page.locator('#vClose').click()
  after=page.evaluate("""async gl=>{const r=Q.route(),s=Q.k('still');if(gl){await Q.frame();return Q.route()}await s.decode();return {...r,tile:await Q.digest(s.src)}}""",live)
  D['routeAfter']=after
  assert before['url']==after['url'] and abs(before['d']-after['d'])<1e-5 and before['step']==after['step'],(before,after)
  assert same(before['matrix'],after['matrix']) if live else before['tile']==after['tile']
  page.locator('#trailMap').click()
  assert page.locator('#atlas').is_visible()
  page.keyboard.press('Escape');page.locator('#trailExit').click()
  if page.locator('#mobileSearch').is_visible():page.locator('#mobileSearch').click()
  page.locator('#query').fill('Мальчик с лебедем')
  assert 'Александровский сквер' in page.locator('#results').inner_text()
  assert not D['errors'],D['errors']
  D['success']=not D.get('pinMiss');b.close()
  assert D['success'],D.get('pinMiss')
try:run()
except Exception as error:
 D['failure']=repr(error);raise
finally:
 (dump/f"{mode}-{w}x{h}{'-day-only' if dayonly else ''}.json").write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
