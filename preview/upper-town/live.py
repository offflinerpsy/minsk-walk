"""Two local WebGL smoke profiles, with deterministic render steps and tracked view matrices."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import sys, os, json, hashlib, base64, time
chrome,root,output,width=sys.argv[1:5]; w=int(width);h={390:844,1350:875}[w]
root=Path(root).resolve();out=Path(output);out.mkdir(exist_ok=True,parents=True)
class Silent(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Silent,directory=root))
Thread(target=srv.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{srv.server_port}/index.html?walk=preview-upper-town#town-hall'
D={'profile':[w,h],'method':'Mesa software WebGL 2, loopback only, frame scheduler stepped after initial hydration (not device FPS)','photos':[],'captures':[],'errors':[],'status':'incomplete'}
hook="""(()=>{
const r=window.requestAnimationFrame.bind(window),c=window.cancelAnimationFrame.bind(window),batch=new Map();
let serial=0,pending=0,paused=false,clock=0;
function emit(t){const items=Array.from(batch.values());batch.clear();for(const f of items)f(t)}
function plan(){if(pending||paused)return;pending=r(t=>{pending=0;if(!paused){emit(t);if(batch.size)plan()}})}
window.requestAnimationFrame=f=>{batch.set(++serial,f);plan();return serial};window.cancelAnimationFrame=id=>batch.delete(id);
window.qaHold=()=>{paused=true;if(pending){c(pending);pending=0}};
window.qaFrame=(dt=32)=>{clock=Math.max(clock,performance.now())+dt;emit(clock)};
const P=WebGL2RenderingContext.prototype,a=P.getUniformLocation,b=P.uniformMatrix4fv;
const locations=new WeakSet();
P.getUniformLocation=function(program,key){const p=a.call(this,program,key);if(p&&key==='viewMatrix')locations.add(p);return p};
P.uniformMatrix4fv=function(...args){if(locations.has(args[0]) && this.canvas?.id==='world'){const q=args[2];if(q?.length>=16&&Math.abs(q[15]-1)<.001&&Math.abs(q[12])+Math.abs(q[14])>5)window.qaView=Array.from(q.slice(0,16));}return b.apply(this,args)};
})()"""
def delta(a,b):return max(abs(x-y) for x,y in zip(a,b)) if a and b else None
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=chrome,args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--disable-vulkan','--disable-gpu-watchdog'],env={**os.environ,'LIBGL_ALWAYS_SOFTWARE':'1','GALLIUM_DRIVER':'llvmpipe','EGL_PLATFORM':'surfaceless','LP_NUM_THREADS':'3'})
  page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=w==390,reduced_motion='reduce')
  page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(f'http://127.0.0.1:{srv.server_port}/') else r.abort())
  page.on('pageerror',lambda e:D['errors'].append(str(e)))
  page.add_init_script(hook)
  page.goto(url,wait_until='domcontentloaded',timeout=65000)
  page.locator('#loading').wait_for(state='hidden',timeout=70000)
  page.locator('#trailPanel').wait_for(state='visible',timeout=15000)
  assert page.locator('body').evaluate("e=>e.classList.contains('live')"),'page fell back to still images'
  D['firstVisibleControlMs']=page.evaluate('performance.now()');D['engine']=b.version
  D['renderer']=page.evaluate("""()=>{const gl=document.querySelector('#world').getContext('webgl2');const info=gl.getExtension('WEBGL_debug_renderer_info');return info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)}""")
  D['buildSHA256']=hashlib.sha256((root/'index.html').read_bytes()).hexdigest()
  page.evaluate('qaHold()');cdp=page.context.new_cdp_session(page);cdp.send('Performance.enable')
  def tick(n=1,dt=0):
   for i in range(n):page.evaluate('n=>qaFrame(n)',dt)
  def pointer(s):
   e=page.locator(s)
   x,y=e.evaluate("""el=>{el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2; if(!el.contains(document.elementFromPoint(x,y)))throw Error('obstructed: '+el.outerHTML.slice(0,90));return[x,y]}""")
   if w==390:page.touchscreen.tap(x,y)
   else:page.mouse.click(x,y)
  def shot(name):
   n=f'{w}-webgl-{name}.jpg'
   buf=base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':73,'fromSurface':True})['data'])
   (out/n).write_bytes(buf);D['captures'].append({'name':n,'s256':hashlib.sha256(buf).hexdigest()})
  def state():
   return page.evaluate("""()=>({d:+document.querySelector('#trailBar').value,view:window.qaView??null,reverse:document.querySelector('#trailPanel').classList.contains('inReverse')})""")
  start=state()
  pointer('#trailPlay');tick(8,100);pointer('#trailPlay');tick()
  fwd=state();assert fwd['d']>start['d'],(start['d'],fwd['d'])
  pointer('#trailReverse');pointer('#trailPlay');tick(5,100);pointer('#trailPlay');tick()
  rev=state();assert rev['d']<fwd['d'],(fwd['d'],rev['d'])
  D['directionProbe']=[start,fwd,rev];shot('walk')
  pointer('#upperTownVisit');tick(12,130)
  assert '3D' in page.locator('#vCounter').inner_text()
  inView=page.evaluate('window.qaView')
  pointer('#vPair');page.locator('#vImage').evaluate('i=>i.decode()')
  pointer('#vReturn');tick(12,130)
  afterPhoto=page.evaluate('window.qaView')
  D['photoMatrixMaxDelta']=delta(inView,afterPhoto)
  assert D['photoMatrixMaxDelta'] is not None and D['photoMatrixMaxDelta']<1e-4
  shot('day-matched')
  pointer('#vTime');tick(4,100);pointer('#vTime');tick(8,100)
  assert 'Ночь' in page.locator('#vTime').get_attribute('title')
  sheet=page.add_style_tag(content='#vSpots,.vSpotDocked{visibility:hidden!important}')
  shot('night-matched-no-labels');sheet.evaluate('(node)=>node.remove()')
  shot('night-matched')
  pointer('#vClose');tick(12,100)
  returned=state();D['routeReturn']={'in':rev,'out':returned,'maxViewDelta':delta(rev['view'],returned['view'])}
  assert abs(rev['d']-returned['d'])<1e-6 and returned['reverse']==rev['reverse'],D['routeReturn']
  assert D['routeReturn']['maxViewDelta'] is not None and D['routeReturn']['maxViewDelta']<1e-4
  D['heapBytes']=next(m['value'] for m in cdp.send('Performance.getMetrics')['metrics'] if m['name']=='JSHeapUsedSize')
  assert not D['errors'],D['errors']
  D['status']='passed-smoke';b.close()
except Exception as e:
 D['failure']=str(e)
 raise
finally:
 srv.shutdown()
 (out/f'{w}-webgl.json').write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
