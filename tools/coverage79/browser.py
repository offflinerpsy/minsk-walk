"""Native Chromium, real local offline build. Use MODE=base|after, GL=0|1, W=390|1350."""
import os,pathlib,sys,json,math,statistics,time,base64,hashlib,re,functools
from playwright.sync_api import sync_playwright
w=int(os.getenv('W','390'));h=844 if w==390 else 875;gl=os.getenv('GL','0')=='1';mode=os.getenv('MODE','after');key=f'{mode}-{w}-'+('webgl' if gl else 'fallback');out=pathlib.Path('docs/coverage79/r2-proof');out.mkdir(parents=True,exist_ok=True)
build=pathlib.Path('../mw79-input/r2-baseline.html' if mode=='base' else 'dist/index.html').resolve();url=build.as_uri()
expected=re.findall(r'^- №(\d+) · visit:([a-z-]+) · PR #(\d+) · `([0-9a-f]{40})`$',pathlib.Path('docs/coverage79/r2-owner-receipt.md').read_text(),re.M);assert len(expected)==6
proof={'profile':key,'url':'offline HTML; no external fetch','device':'Chromium headless-shell, desktop CPU with software rasterizer, DPR=1, mobile viewport is emulation only','sha256':hashlib.sha256(build.read_bytes()).hexdigest(),'errors':[],'checks':[],'benchmark':'continuous native animation before functional controls'}
js="""(()=>{window.__c={draw:0,heading:null,xy:null,pose:null};
if(typeof WebGL2RenderingContext!=='undefined'){for(const f of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']){const old=WebGL2RenderingContext.prototype[f];if(old)WebGL2RenderingContext.prototype[f]=function(...a){window.__c.draw++;return old.apply(this,a)}}}
const c=CanvasRenderingContext2D.prototype;const oldRot=c.rotate,oldImg=c.drawImage;c.rotate=function(angle){if(this.canvas.id==='compass')window.__c.heading=angle;return oldRot.apply(this,arguments)};c.drawImage=function(img,...args){if(this.canvas.id==='compass'&&args.length===4)window.__c.xy=args.map(x=>+x.toFixed(7));return oldImg.apply(this,[img,...args])};
document.addEventListener('DOMContentLoaded',()=>{const l=document.getElementById('loading');const mark=()=>{if(l.hidden&&!window.__c.ready)window.__c.ready=performance.now()};new MutationObserver(mark).observe(l,{attributes:true});mark()})})()"""
pace="""(()=>{const raf=requestAnimationFrame.bind(window),caf=cancelAnimationFrame.bind(window),q=new Map();let armed=0,next=100;window.__hold=false;
const flush=t=>{const batch=[...q.values()];q.clear();for(const cb of batch)cb(t)};
const schedule=()=>{if(!armed&&!window.__hold)armed=raf(t=>{armed=0;if(!window.__hold){flush(t);if(q.size)schedule()}})};
window.requestAnimationFrame=f=>{const n=++next;q.set(n,f);schedule();return n};window.cancelAnimationFrame=n=>q.delete(n);
window.__step=()=>{if(armed)caf(armed);armed=0;flush(performance.now())}})()"""
def frame():
 if gl:
  for _ in range(2):page.evaluate("window.__step()")
 else:page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
def hold():
 if gl:page.evaluate("window.__hold=true")
def shot(suffix,quality):
 frame()
 target=out/(key+suffix+'.jpg')
 if gl:
  image=cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':quality,'fromSurface':True,'captureBeyondViewport':False,'optimizeForSpeed':True})
  target.write_bytes(base64.b64decode(image['data']))
 else:page.screenshot(path=str(target),type='jpeg',quality=quality,timeout=240000)
def check(b,n):
 assert b,n
 proof['checks'].append(n);print(n,flush=True);pathlib.Path('../mw79-input/'+'r2-'+key+'-partial.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2))
def pose(page):
 return page.evaluate("""()=>({route:location.search+location.hash,metres:document.querySelector('#trailBar').value,heading:window.__c.heading,xy:window.__c.xy})""")
with sync_playwright() as p:
 args=['--disable-dev-shm-usage','--disable-background-networking','--no-first-run']+(['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if gl else ['--disable-webgl'])
 b=p.chromium.launch(headless=True,executable_path=os.getenv('CHROME','/tmp/mw-shared-chrome/chrome-headless-shell-linux64/chrome-headless-shell'),args=args)
 ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=w==390,reduced_motion='reduce',offline=True)
 ctx.add_init_script(js);
 if gl:ctx.add_init_script(pace)
 page=ctx.new_page();page.set_default_timeout(90000);page.wait_for_function=functools.partial(page.wait_for_function,polling=100)
 page.on('pageerror',lambda err:proof['errors'].append(str(err)));network=[];page.on('request',lambda req:network.append(req.url) if req.url.startswith(('http:','https:')) else None)
 t=time.time();page.goto(url+'?route=old-town#town-hall',wait_until='domcontentloaded',timeout=180000);page.wait_for_function("document.getElementById('loading').hidden",timeout=240000);page.keyboard.press('m');page.wait_for_function("!document.querySelector('#atlas').hidden");proof['firstControlMs']=page.evaluate('performance.now()');page.keyboard.press('m');page.wait_for_function("document.querySelector('#atlas').hidden");page.wait_for_timeout(300)
 actual=page.locator('body').evaluate("e=>e.classList.contains('live')");check(actual==gl,f'render mode {gl}');proof['readyMs']=page.evaluate('window.__c.ready');proof['chromium']=b.version
 sample=page.evaluate("""async()=>{let ts=[],ds=[],lastT=null,lastD=window.__c.draw;for(let i=0;i<25;i++){const t=await new Promise(requestAnimationFrame);if(lastT!==null){ts.push(t-lastT);ds.push(window.__c.draw-lastD)}lastT=t;lastD=window.__c.draw}return {ts,ds,heap:performance.memory?.usedJSHeapSize}}""")
 cdp=ctx.new_cdp_session(page);proof['v8UsedBytes']=cdp.send('Runtime.getHeapUsage')['usedSize'];proof['frameMs']=sample['ts'];proof['draws']=sample['ds'];proof['heapBytes']=sample.get('heap');proof['p95Ms']=sorted(sample['ts'])[math.ceil(len(sample['ts'])*.95)-1];proof['drawsPerFrame']=statistics.mean(sample['ds']);print('first input, p95 ms, GPU/frame, V8 bytes:',proof['firstControlMs'],proof['p95Ms'],proof['drawsPerFrame'],proof['v8UsedBytes'],flush=True)
 if mode=='after':
  # Explicitly start an actual route using its share address, then open the same map the visitor uses.
  page.goto(url+'?walk=old-town#town-hall',wait_until='domcontentloaded',timeout=180000);page.wait_for_function("document.getElementById('loading').hidden",timeout=240000);page.wait_for_timeout(200)
  if not page.locator('#trailMap').is_visible():
   page.goto(url+'?walk=avenue#independence',wait_until='domcontentloaded',timeout=180000);page.wait_for_function("document.getElementById('loading').hidden",timeout=240000)
  check(page.locator('#trailMap').is_visible(),'actual pedestrian route');hold();proof['functionalRender']='Real browser WebGL rendering; queue held between UI interactions' if gl else 'ordinary Canvas2D fallback';page.locator('#trailMap').click();at=page.evaluate('performance.now()');page.locator('#openCity79').click();page.wait_for_function("document.querySelector('[data-c=count]').textContent.startsWith('Найдено')",timeout=90000);proof['atlasOpenMs']=round(page.evaluate('performance.now()')-at,2);proof['v8WithIndexBytes']=cdp.send('Runtime.getHeapUsage')['usedSize'];before=pose(page)
  sels=page.locator('[data-c=district] option').all_text_contents();check(len(sels)==10,'all nine district controls')
  proof['districtEvidence']={}
  check('22/27' in page.locator('[data-c=stats]').inner_text() and '5/27' in page.locator('[data-c=stats]').inner_text(),'city counters 22/27 accepted and 5/27 public')
  page.locator('[data-c=district]').select_option('5');s5=page.locator('[data-c=stats]').inner_text()
  check('15/17' in s5 and '2/17' in s5,'Central counters 15/17 and 2/17')
  draft=[]
  for _,id,pr,sha in expected:
   query=page.locator('[data-c=query]');query.fill('visit:'+id)
   page.locator('[data-c=state]').select_option('accepted')
   hit=page.locator('[data-c=list] [data-id="visit:'+id+'"]');check(hit.count()==1,'exact accepted ID '+id);hit.click()
   card=page.locator('[data-c=detail]');assert sha in card.inner_text() and 'PR №'+pr in card.inner_text() and card.locator('a').count()==1
   href=card.locator('a').first.get_attribute('href').split('index.html',1)[-1];assert 'cityObject=visit%3A'+id in href
   page.locator('[data-c=state]').select_option('published');check(hit.count()==0,'not in public '+id)
   draft.append(dict(id=id,pr=int(pr),sha=sha,href=href))
  query.fill('');check(page.locator('[data-c=list] button').count()==2,'exact two central public cards')
  page.locator('[data-c=district]').select_option('-1');check(page.locator('[data-c=list] button').count()==5,'exact five public cards')
  page.locator('[data-c=state]').select_option('accepted');check(page.locator('[data-c=list] button').count()==22,'exact 22 accepted draft cards');shot('-accepted-list',73)
  proof['draftCards']=draft;proof['centralStats']=s5;page.locator('[data-c=state]').select_option('')
  for d in range(9):
   page.locator('[data-c=district]').select_option(str(d))
   proof['districtEvidence'][sels[d+1]]={}
   for kind in (0,3,4,5):
    page.locator('[data-c=kind]').select_option(str(kind));check(page.locator('[data-c=list] button').count()>0,'district '+str(d)+' kind '+str(kind));page.locator('[data-c=list] button').first.click()
    shown=page.locator('[data-c=detail]').inner_text();assert sels[d+1] in shown;proof['districtEvidence'][sels[d+1]][str(kind)]=shown
  page.locator('[data-c=district]').select_option('-1');page.locator('[data-c=kind]').select_option('-1')
  field=page.locator('[data-c=query]');field.fill('zzz-не-объект-9979');page.wait_for_function("document.querySelector('[data-c=count]').textContent.includes('Совпадений нет')")
  check(page.locator('[data-c=list] button').count()==0,'wrong query')
  field.fill('Красный костёл');page.wait_for_function("!!document.querySelector('[data-c=list] [data-id=\"w100418249\"]')");check(True,'real OSM alt-name search')
  field.fill('');page.locator('[data-c=state]').select_option('closed');page.locator('[data-c=list] button').first.click();check('ограничен' in page.locator('[data-c=detail]').inner_text(),'restricted OSM object')
  page.locator('[data-c=state]').select_option('');field.fill('Национальный аэропорт Минск')
  page.wait_for_function("document.querySelector('[data-c=list]').innerText.includes('аэропорт')");page.locator('[data-c=list] button').first.click();check('Вне 3D' in page.locator('[data-c=detail]').inner_text(),'detached airport shows location without navigation')
  page.locator('[data-c=overview]').click();shot('-overview',73);page.locator('[data-c=list] button').first.click()
  proof['airportCard']=page.locator('[data-c=detail]').inner_text(); objectURL=page.locator('[data-c=detail] a').first.get_attribute('href');check('cityObject=w168118478' in objectURL,'share link retains OSM id and underlying route')
  shot('-atlas',73)
  page.locator('[data-c=close]').click();page.locator('#closeMap').click();after=pose(page);proof['before']=before;proof['after']=after;check(before==after,'identical route, model heading and compass transform after outside-scene selection')
  page.goto(objectURL,wait_until='domcontentloaded',timeout=180000);page.wait_for_function("document.querySelector('[data-c=detail]').innerText.includes('w168118478')");check(page.locator('#city79').is_visible(),'shared city-object link resolves after offline reload');hold();page.locator('[data-c=close]').click()
  page.locator('#trailMap').click();page.locator('#openCity79').click();field=page.locator('[data-c=query]');field.fill('visit:town-hall');page.locator('[data-c=list] [data-id="visit:town-hall"]').click();page.get_by_text('Открыть проверенный визит',exact=True).click();check(page.locator('#vClose').is_visible(),'visit opens from city index');page.locator('#vClose').click();check(page.locator('#trailMap').is_visible() and page.locator('#trailBar').input_value()==before['metres'],'index to visit to same walk')
  # All three existing walks, with native marker controls: both traversal orders, both endpoints.
  routeVisits={}
  for route in ('avenue','plaza','old-town'):
   page.locator('#trailExit').click();page.locator('#trailEntry').click();page.locator('#route-'+route).click()
   markers=page.locator('#trailMarks button');N=markers.count();assert N>1
   points=[]
   for indices in (range(N),range(N-1,-1,-1)):
    if indices.step<0 and gl:page.locator('#trailReverse').click()
    elif indices.step<0:assert not page.locator('#trailReverse').is_visible(), 'fallback uses discrete stops, not free walking'
    seq=[]
    for i in indices:
     markers.nth(i).click();seq.append([float(page.locator('#trailBar').input_value()),page.locator('#trailTitle').inner_text()])
    points.append(seq)
   check(points[0]==list(reversed(points[1])) and 'walk='+route in page.url,'all stops forward and back: '+route)
   routeVisits[route]=points
  proof['walkMarkers']=routeVisits
  page.goto(url+draft[0]['href'],wait_until='domcontentloaded',timeout=180000)
  page.wait_for_function("document.querySelector('[data-c=detail]').innerText.includes('"+draft[0]['sha']+"')",timeout=180000);hold()
  check(page.locator('[data-c=detail] a').count()==1 and not page.locator('#vClose').is_visible(),'deep-linked accepted card cannot launch an unpublished visit')
  # Visit and paired photo via real visible controls, not an unrelated file or thumbnail.
  page.goto(url+'?visit=station&angle=4',wait_until='domcontentloaded',timeout=180000);page.wait_for_function("document.getElementById('loading').hidden",timeout=240000);check(page.locator('#vPair').is_visible(),'deep-linked station angle 4');hold()
  shot('-day',72)
  page.locator('#vPair').click();page.wait_for_function("!!document.querySelector('#vImage')?.naturalWidth")
  page.locator('#vReturn').click();check('angle=4' in page.url,'real photo returns to same angle')
  page.locator('#vTime').click();
  if 'time=dusk' in page.url:page.locator('#vTime').click()
  page.wait_for_function("document.querySelector('#time').getAttribute('aria-label').includes('Ночь')");page.wait_for_timeout(350);frame();shot('-night',72);check('time=night' in page.url or page.evaluate("document.body.classList.contains('night')"),'night mode')
  check(page.locator('#vSpots button').count()>0 or page.locator('[data-spot]').count()>0,'detail marker present')
 check(not network,'no network requests');check(not proof['errors'],'no page errors');b.close()
(out/(key+'.json')).write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n');print(key,len(proof['checks']),proof['p95Ms'],proof['drawsPerFrame'],flush=True)
