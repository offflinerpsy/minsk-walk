"""Browser replay for one profile; run WebGL only in a scheduled slot."""
import sys,os,pathlib,json,hashlib,time
from playwright.sync_api import sync_playwright
built,out,mode,wh,based = sys.argv[1:]
built,out,based=map(pathlib.Path,(built,out,based)); w,h=map(int,wh.split('x'));out.mkdir(parents=True,exist_ok=True)
targets=[('music',3),('zybitskaya',1),('trinity',4),('bogdanovich',5),('bridge',6),('island',3)]
def path(id):return f'?walk=preview-svislach#{id}'
def ready(p):
 p.wait_for_function("!document.querySelector('#trailPanel').hidden",timeout=65000 if p.context.pages and os.environ.get('MW84_GL_SLOT')=='1' else 18000)
 return p.eval_on_selector('#trailTitle','e=>e.textContent')
def receipt(p):
 return p.evaluate("""() => ({route:location.href.split('?')[1], position:document.querySelector('#trailBar').value,direction:new URL(location.href).searchParams.get('back') || '0',viewMatrix:window.cameraMatrix??null, poster:window.holdMode===false?document.querySelector('#still').src.slice(-128):null})""")
positions={'music':[58.5,271.3],'bogdanovich':[-44.25,-113.72],'bridge':[-71.2,-296.7]}
def waitMain(p,id):
 p.wait_for_function("""([x,z])=>{
 const m=window.cameraMatrix;if(!m||m[5]<.5)return false;
 const c=[0,1,2].map(i=>-(m[4*i]*m[12]+m[4*i+1]*m[13]+m[4*i+2]*m[14]));
 return Math.hypot(c[0]-x,c[2]-z)<.007;
 }""",arg=positions[id],timeout=22000)
def frames(p):
 return p.evaluate("""() => new Promise(resolve=>{const t=[],dr=[];let l=performance.now(),j=window.drawCount,done=false;
 const finish=()=>{if(done)return;done=true;resolve({sampledIntervals:t.length,maxRafMs:t.length?Math.max(...t):null,meanDrawCalls:dr.length?dr.reduce((x,y)=>x+y,0)/dr.length:null,usedJSHeapSize:performance.memory?.usedJSHeapSize??null,activeWebGL:document.body.classList.contains('live')})};
 function f(now){if(done)return;t.push(now-l);dr.push(window.drawCount-j);l=now;j=window.drawCount;if(t.length>=5)finish();else requestAnimationFrame(f)};
 setTimeout(finish,8000);requestAnimationFrame(f);})""")
def cap(p,name): p.screenshot(path=str(out/(name+'.jpg')),type='jpeg',quality=83,timeout=50000)
def first(p, dest):
 import time as tm
 head,_,tail=dest.partition('#')
 dest=head+('&' if '?' in head else '?')+'mw84check='+str(tm.monotonic_ns())+('#'+tail if tail else '')
 t=time.monotonic();p.goto(dest,wait_until='domcontentloaded',timeout=65000 if os.environ.get('MW84_GL_SLOT')=='1' else 20000)
 ready(p);return round((time.monotonic()-t)*1000)
with sync_playwright() as pw:
 if mode=='webgl' and os.environ.get('MW84_GL_SLOT')!='1': raise RuntimeError('WebGL slot not assigned')
 args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--enable-precise-memory-info']+(['--disable-webgl'] if mode=='static' else ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=args)
 results={'mode':mode,'CSS':wh,'steps':[],'errors':[],'sha':hashlib.file_digest(built.open('rb'),'sha256').hexdigest()}
 def page():
  c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=w<500,is_mobile=w<500)
  c.route('http*://**/*',lambda r:r.abort())
  c.add_init_script("""window.drawCount=0;window.holdMode=%s;for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const proto=window.WebGL2RenderingContext?.prototype;if(proto?.[k]){const orig=proto[k];proto[k]=function(...args){window.drawCount++;return orig.apply(this,args)}}}
  const p=window.WebGL2RenderingContext?.prototype;
  if(p){
    const g=p.getUniformLocation,m=p.uniformMatrix4fv,views=new WeakSet();
    p.getUniformLocation=function(...args){const h=g.apply(this,args);if(h&&args[1]==='viewMatrix')views.add(h);return h;};
    p.uniformMatrix4fv=function(location,transpose,value,...rest){if(views.has(location)&&value?.length===16&&value[5]>.5)window.cameraMatrix=Array.from(value);return m.call(this,location,transpose,value,...rest);};
  }"""%str(mode!='static').lower())
  p=c.new_page();p.set_default_timeout(9000);p.on('pageerror',lambda er:results['errors'].append(str(er)));return c,p
 def save(): (out/'report.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
 try:
  c,p=page()
  # Common origin on the same local route for fair before/after comparison.
  results['scope']='Limited real WebGL smoke; no matched baseline or stable p95, no claim for all 42 live frames.'
  ms=first(p,built.resolve().as_uri()+path('bridge')); results['preview']=frames(p)|{'firstControlMs':ms}
  assert results['preview']['activeWebGL']==(mode!='static')
  print(wh,'live route ready',flush=True);save()
  if not os.environ.get('MW84_REUSE_FRAMES'):cap(p,mode+'-bridge-day')
  if not os.environ.get('MW84_REUSE_FRAMES'):
   p.evaluate("document.querySelector('#time').click()")
   if mode=='webgl':p.evaluate("document.querySelector('#time').click()")
   p.wait_for_function("new URL(location.href).searchParams.get('time') === 'night'")
  if not os.environ.get('MW84_REUSE_FRAMES'):cap(p,mode+'-bridge-night')
  if mode!='webgl':c.close()
  only=os.environ.get('MW84_ONLY','').split(',')
  for id,angle in targets:
   if only!=[''] and id not in only:continue
   if mode=='webgl':
    if not p.url.endswith('#'+id):p.locator('#trailMarks button').nth([t[0] for t in targets].index(id)).click()
   else:
    c,p=page()
    first(p,built.resolve().as_uri()+path(id))
   if mode=='webgl':waitMain(p,id)
   p.wait_for_timeout(240)
   state0=receipt(p)
   print('opening',id, flush=True)
   p.locator('#trailPhoto').evaluate('(b)=>b.click()')
   p.wait_for_selector('#vClose'); p.locator('[data-camera="'+str(angle-1)+'"]').evaluate('(b)=>b.click()')
   buttons=p.locator('.vSpotLink,.vSpot button')
   marker=buttons.count()>0 and buttons.first.is_visible()
   if marker and not os.environ.get('MW84_REUSE_FRAMES'):
    buttons.first.focus();buttons.first.press('Enter')
    p.locator('[data-camera="'+str(angle-1)+'"]').evaluate('(b)=>b.click()')
   print('pair',id,flush=True)
   p.locator('#vPair').evaluate('(b)=>b.click()')
   p.wait_for_function("document.querySelector('.photoVisit') && document.querySelector('#vImage')?.naturalWidth>0",timeout=14000)
   p.locator('#vReturn').evaluate('(b)=>b.click()')
   p.wait_for_function("!document.body.classList.contains('photoVisit')")
   p.locator('#vClose').evaluate('(b)=>b.click()')
   ready(p);waitMain(p,id);old=receipt(p)
   delta=max(abs(a-b) for a,b in zip(state0['viewMatrix'],old['viewMatrix'])); results['lastMatrixComparison']={'id':id,'maxMatrixElementOffset':delta,'before':state0,'after':old}; assert state0==old,(id,state0,old)
   results['steps'].append({'id':id,'angle':angle,'compared':True,'return':True,'markerVisible':marker,'markerActivated':bool(marker and not os.environ.get('MW84_REUSE_FRAMES')),'maxMatrixElementOffset':delta})
   save()
   if mode!='webgl':c.close()
  if mode!='webgl':
   c,p=page()
   first(p,built.resolve().as_uri()+path('bridge'))
  p.locator('#trailMap').evaluate('(b)=>b.click()')
  p.wait_for_selector('#atlas:visible');results['map']=True
  if not os.environ.get('MW84_REUSE_FRAMES'):cap(p,mode+'-route-map')
  p.locator('#closeMap').evaluate('(b)=>b.click()')
  p.locator('#trailExit').evaluate('(b)=>b.click()')
  if w==390 and p.locator('#mobileSearch').is_visible():p.locator('#mobileSearch').click()
  else:p.keyboard.press('/')
  p.locator('#query').fill('Богдановича')
  p.wait_for_function("document.querySelector('#results').textContent.includes('Богдановича')")
  results['search']=True
  results['status']='passed-limited';save()
 except Exception as e:
  results['status']='blocked';results['failure']=str(e);results['url']=p.url
  raise
 finally:
  save();b.close()
