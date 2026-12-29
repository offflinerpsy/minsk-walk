from pathlib import Path
import os,sys,json,hashlib
from playwright.sync_api import sync_playwright
root,out,slug=Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3]
p0=root/'dist/index.html';d='trade-unions-visit' if slug=='trade-unions' else 'visit-'+slug
v=json.loads((root/'data'/(d+'.json')).read_text())['views'];rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-webgl'])
 for w,h in [[390,844],[1350,875]]:
  pg=b.new_page(viewport={'width':w,'height':h});pg.route('http**://**/*',lambda r:r.abort())
  err=[];pg.on('pageerror',lambda e:err.append(str(e)))
  for i,q in enumerate(v,1):
   pg.goto(p0.as_uri()+f'?visit={slug}&angle={i}#{slug}',wait_until='domcontentloaded');pg.locator('#loading').wait_for(state='hidden',timeout=60000)
   assert pg.locator('#vTitle').inner_text()==q['title']
   ph=pg.evaluate("""async()=>{let e=document.getElementById('vImage');await e.decode();let u=new URL(location.href);let id=u.searchParams.get('visit'),view=+document.querySelector('[data-camera][aria-pressed=true]').dataset.camera+1;let links=[...document.querySelectorAll('#visitShell a')].map(a=>({href:a.href,label:a.textContent}));return {asset:e.naturalWidth,view,slug:id,links}}""")
   assert ph['asset']>0 and ph['slug']==slug and int(ph['view'])==i
   if q.get('fieldOriginal'):
    pg.locator('#vPair').click(); pg.locator('#vImage').wait_for(); e=pg.locator('#tradeOriginal, #vCredit .compareSource a'); assert e.is_visible();e.focus(); assert e.evaluate('(node)=>document.activeElement===node') and 'сет' in e.inner_text().lower(); assert e.get_attribute('href')==q['fieldOriginal']
   rows.append(dict(width=w,height=h,direct=f'?visit={slug}&angle={i}#{slug}',view=i,title=q['title'],observedURLAfterCheckingLinks=pg.url.split('index.html',1)[1],photoWidth=ph['asset'],field=q.get('fieldOriginal'),focusedOriginal=bool(q.get('fieldOriginal'))))
  assert not err,err;pg.close()
 b.close()
out.write_text(json.dumps({'buildSHA256':hashlib.sha256(p0.read_bytes()).hexdigest(),'checks':len(rows),'rows':rows},ensure_ascii=False,indent=2)+'\n');print('fresh direct links',len(rows))
