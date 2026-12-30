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
def frames(p):
 return p.evaluate("""async()=>{const t=[],dr=[];let l=await new Promise(requestAnimationFrame),j=window.drawCount;
 for(let i=0;i<30;i++){const now=await new Promise(requestAnimationFrame); t.push(now-l);dr.push(window.drawCount-j);l=now;j=window.drawCount;}
 return {n:t.length,p95Ms:t.sort((x,y)=>x-y)[Math.ceil(.95*t.length)-1],meanDrawCalls:dr.reduce((x,y)=>x+y,0)/dr.length,usedJSHeapSize:performance.memory?.usedJSHeapSize??null,activeWebGL:document.body.classList.contains('live')};}""")
def cap(p,name): p.screenshot(path=str(out/(name+'.jpg')),type='jpeg',quality=83,timeout=50000)
def first(p, dest):
 import time as tm
 head,_,tail=dest.partition('#')
 dest=head+('&' if '?' in head else '?')+'mw84check='+str(tm.monotonic_ns())+('#'+tail if tail else '')
 t=time.monotonic();p.goto(dest,wait_until='domcontentloaded',timeout=65000 if os.environ.get('MW84_GL_SLOT')=='1' else 20000)
 ready(p);return round((time.monotonic()-t)*1000)
with sync_playwright() as pw:
 if mode=='webgl' and os.environ.get('MW84_GL_SLOT')!='1': raise RuntimeError('WebGL slot not assigned')
 args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--enable-precise-memory-info']+(['--disable-webgl'] if mode=='static' else ['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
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
    p.uniformMatrix4fv=function(location,transpose,value,...rest){if(views.has(location)&&value?.length===16)window.cameraMatrix=Array.from(value);return m.call(this,location,transpose,value,...rest);};
  }"""%str(mode!='static').lower())
  p=c.new_page();p.set_default_timeout(9000);p.on('pageerror',lambda er:results['errors'].append(str(er)));return c,p
 def save(): (out/'report.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
 try:
  c,p=page()
  # Common origin on the same local route for fair before/after comparison.
  c0,p0=page()
  for k,q,url in [('base',p0,based.resolve().as_uri()+'?walk=old-town#bridge'),('sameOrigin',p,built.resolve().as_uri()+'?walk=old-town#bridge')]:
   ms=first(q,url); results[k]=frames(q)|{'firstControlMs':ms}
  c0.close()
  ms=first(p,built.resolve().as_uri()+path('bridge')); results['preview']=frames(p)|{'firstControlMs':ms}
  assert results['preview']['activeWebGL']==(mode!='static')
  cap(p,mode+'-bridge-day')
  p.evaluate("document.querySelector('#time').click()")
  if mode=='webgl':p.evaluate("document.querySelector('#time').click()")
  p.wait_for_function("new URL(location.href).searchParams.get('time') === 'night'")
  cap(p,mode+'-bridge-night')
  if mode!='webgl':c.close()
  only=os.environ.get('MW84_ONLY','').split(',')
  for id,angle in targets:
   if only!=[''] and id not in only:continue
   if mode=='webgl':
    p.locator('#trailMarks button').nth([t[0] for t in targets].index(id)).click()
   else:
    c,p=page()
    first(p,built.resolve().as_uri()+path(id))
   if mode=='webgl':p.wait_for_function('window.cameraMatrix!==undefined')
   p.wait_for_timeout(240)
   state0=receipt(p)
   print('opening',id, flush=True)
   p.locator('#trailPhoto').click()
   p.wait_for_selector('#vClose'); p.locator('[data-camera="'+str(angle-1)+'"]').click()
   buttons=p.locator('.vSpotLink,.vSpot button')
   marker=buttons.count()>0 and buttons.first.is_visible()
   if marker:
    buttons.first.focus();buttons.first.press('Enter')
    p.locator('[data-camera="'+str(angle-1)+'"]').click()
   print('pair',id,flush=True)
   p.locator('#vPair').click()
   p.wait_for_function("document.querySelector('.photoVisit') && document.querySelector('#vImage')?.naturalWidth>0",timeout=14000)
   p.locator('#vClose').click()
   ready(p);p.wait_for_timeout(240);old=receipt(p)
   assert state0==old,(id,state0,old)
   results['steps'].append({'id':id,'angle':angle,'compared':True,'return':True,'markerVisible':marker})
   save()
   if mode!='webgl':c.close()
  if mode!='webgl':
   c,p=page()
   first(p,built.resolve().as_uri()+path('bridge'))
  p.locator('#trailMap').click()
  p.wait_for_selector('#atlas:visible');results['map']=True
  cap(p,mode+'-route-map')
  p.locator('#closeMap').click()
  p.locator('#trailExit').click()
  p.keyboard.press('/')
  p.locator('#query').fill('Богдановича')
  p.wait_for_function("document.querySelector('#results').textContent.includes('Богдановича')")
  results['search']=True
  save()
 finally:
  save();b.close()
