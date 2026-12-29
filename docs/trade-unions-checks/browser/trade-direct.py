import json,sys,os,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
r=Path(sys.argv[1]); out=Path(sys.argv[2])
path=r/'dist/index.html'
data=json.loads((r/'data/trade-unions-visit.json').read_text())
rows=[]
with sync_playwright() as p:
 c=p.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-webgl'])
 for w,h in [(390,844),(1350,875)]:
  page=c.new_page(viewport=dict(width=w,height=h)); errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
  for i,v in enumerate(data['views'],1):
   query=f'?visit=trade-unions&angle={i}#trade-unions'
   page.goto(path.as_uri()+query,wait_until='domcontentloaded')
   page.locator('#loading').wait_for(state='hidden',timeout=90000)
   assert page.locator('#vTitle').inner_text()==v['title'],(i,page.url)
   link=page.locator('#tradeField'); assert link.is_visible() and link.get_attribute('href')==v['fieldSource'],(i,query)
   link.focus(); assert page.evaluate("document.activeElement.id")=='tradeField'
   page.locator('#vImage').evaluate('el=>el.decode()')
   assert not errors,(i,errors)
   rows.append(dict(width=w,height=h,query=query,h1=v['title'],field=v['fieldSource'],defaultFallback=True,externalLinkFocusable=True))
  page.close()
 c.close()
out.write_text(json.dumps(dict(buildSHA256=hashlib.sha256(path.read_bytes()).hexdigest(),rows=rows),indent=2,ensure_ascii=False)+'\n')
print(len(rows),'fresh links; external field link visible and focusable')
