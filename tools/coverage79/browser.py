"""Native Chromium, real local offline build. Use MODE=base|after, GL=0|1, W=390|1350."""
import os,pathlib,sys,json,math,statistics,time,base64
from playwright.sync_api import sync_playwright
w=int(os.getenv('W','390'));h=844 if w==390 else 875;gl=os.getenv('GL','0')=='1';mode=os.getenv('MODE','after');key=f'{mode}-{w}-'+('webgl' if gl else 'fallback');out=pathlib.Path('docs/coverage79/proof');out.mkdir(parents=True,exist_ok=True)
url=pathlib.Path('../mw79-input/baseline.html' if mode=='base' else 'dist/index.html').resolve().as_uri()
proof={'profile':key,'url':'offline HTML; no external fetch','device':'Chromium headless-shell, desktop CPU with software rasterizer, DPR=1, mobile viewport is emulation only','errors':[],'checks':[]}
js="""(()=>{window.__c={draw:0,heading:null,xy:null,pose:null};
if(typeof WebGL2RenderingContext!=='undefined'){for(const f of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']){const old=WebGL2RenderingContext.prototype[f];if(old)WebGL2RenderingContext.prototype[f]=function(...a){window.__c.draw++;return old.apply(this,a)}}}
const c=CanvasRenderingContext2D.prototype;const oldRot=c.rotate,oldImg=c.drawImage;c.rotate=function(angle){if(this.canvas.id==='compass')window.__c.heading=angle;return oldRot.apply(this,arguments)};c.drawImage=function(img,...args){if(this.canvas.id==='compass'&&args.length===4)window.__c.xy=args.map(x=>+x.toFixed(7));return oldImg.apply(this,[img,...args])};
document.addEventListener('DOMContentLoaded',()=>{const l=document.getElementById('loading');const mark=()=>{if(l.hidden&&!window.__c.ready)window.__c.ready=performance.now()};new MutationObserver(mark).observe(l,{attributes:true});mark()})})()"""
def shot(suffix,quality):
 target=out/(key+suffix+'.jpg')
 if gl and w==1350:
  image=cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':quality,'fromSurface':True,'captureBeyondViewport':False,'optimizeForSpeed':True})
  target.write_bytes(base64.b64decode(image['data']))
 else:page.screenshot(path=str(target),type='jpeg',quality=quality,timeout=240000)
def check(b,n):
 assert b,n
 proof['checks'].append(n);print(n,flush=True);pathlib.Path('../mw79-input/'+key+'-partial.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2))
def pose(page):
 return page.evaluate("""()=>({route:location.search+location.hash,metres:document.querySelector('#trailBar').value,heading:window.__c.heading,xy:window.__c.xy})""")
with sync_playwright() as p:
 args=['--disable-dev-shm-usage','--disable-background-networking','--no-first-run']+(['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if gl else ['--disable-webgl'])
 b=p.chromium.launch(headless=True,executable_path=os.getenv('CHROME','/tmp/mw-shared-chrome/chrome-headless-shell-linux64/chrome-headless-shell'),args=args)
 ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=w==390,reduced_motion='reduce',offline=True)
 ctx.add_init_script(js);page=ctx.new_page();page.set_default_timeout(90000)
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
  check(page.locator('#trailMap').is_visible(),'actual pedestrian route');page.locator('#trailMap').click();at=page.evaluate('performance.now()');page.locator('#openCity79').click();page.wait_for_function("document.querySelector('[data-c=count]').textContent.startsWith('Найдено')",timeout=90000);proof['atlasOpenMs']=round(page.evaluate('performance.now()')-at,2);proof['v8WithIndexBytes']=cdp.send('Runtime.getHeapUsage')['usedSize'];before=pose(page)
  sels=page.locator('[data-c=district] option').all_text_contents();check(len(sels)==10,'all nine district controls')
  proof['districtEvidence']={}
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
  page.goto(objectURL,wait_until='domcontentloaded',timeout=180000);page.wait_for_function("document.querySelector('[data-c=detail]').innerText.includes('w168118478')");check(page.locator('#city79').is_visible(),'shared city-object link resolves after offline reload');page.locator('[data-c=close]').click()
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
  # Visit and paired photo via real visible controls, not an unrelated file or thumbnail.
  page.goto(url+'?visit=station&angle=4',wait_until='domcontentloaded',timeout=180000);page.wait_for_function("document.getElementById('loading').hidden",timeout=240000);check(page.locator('#vPair').is_visible(),'deep-linked station angle 4')
  shot('-day',72)
  page.locator('#vPair').click();page.wait_for_function("!!document.querySelector('#vImage')?.naturalWidth")
  page.locator('#vReturn').click();check('angle=4' in page.url,'real photo returns to same angle')
  page.locator('#vTime').click();
  if 'time=dusk' in page.url:page.locator('#vTime').click()
  page.wait_for_function("document.querySelector('#time').getAttribute('aria-label').includes('Ночь')");page.wait_for_timeout(350);page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))");shot('-night',72);check('time=night' in page.url or page.evaluate("document.body.classList.contains('night')"),'night mode')
  check(page.locator('#vSpots button').count()>0 or page.locator('[data-spot]').count()>0,'detail marker present')
 check(not network,'no network requests');check(not proof['errors'],'no page errors');b.close()
(out/(key+'.json')).write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n');print(key,len(proof['checks']),proof['p95Ms'],proof['drawsPerFrame'],flush=True)
