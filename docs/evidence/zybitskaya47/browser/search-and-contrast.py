"""Minsk Walk acceptance: real lookup, deep links, and conservative contrast from rendered styles."""
import json,os,re,sys,pathlib
from playwright.sync_api import sync_playwright
root=pathlib.Path(sys.argv[1]).resolve(); slug=sys.argv[2]; width=int(sys.argv[3]); height={390:844,1350:875}[width]; live=sys.argv[4]=="webgl"
words={"zybitskaya":"Зыбицкая улица","bridge":"Горбатый мост","town-hall":"Ратуша"}
title=words[slug]; vid={"town-hall":"town-hall"}.get(slug,slug)
file=(root/"dist/index.html").as_uri(); data=json.loads((root/"data"/f"visit-{vid}.json").read_text())
def components(s):
 a=list(map(float,re.findall(r"[0-9.]+",s)))
 assert len(a) in (3,4),s
 return a[:3], a[3] if len(a)>3 else 1
def y(color):
 c=[v/255 for v in color];return sum(a*b for a,b in zip((.2126,.7152,.0722),[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c]))
def measure(elt):
 fg,bg=elt.evaluate("(e)=>[getComputedStyle(e).color,getComputedStyle(e).backgroundColor]")
 f,fa=components(fg);b,ba=components(bg);assert fa==1
 ratios=[]
 for v in [0,255]:
  b1=[i*ba+v*(1-ba) for i in b]; j,k=sorted([y(f),y(b1)]);ratios.append((k+.05)/(j+.05))
 return {"foreground":fg,"background":bg,"minimum":round(min(ratios),4)}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ["CHROME"],args=["--no-sandbox","--disable-dev-shm-usage","--disable-background-networking"]+(["--use-angle=swiftshader","--enable-unsafe-swiftshader"] if live else ["--disable-webgl"]))
 page=browser.new_page(viewport={"width":width,"height":height})
 page.set_default_timeout(30000); errs=[];page.on("pageerror",lambda e:errs.append(str(e)))
 def navigate(s):
  page.goto(file+s,wait_until="domcontentloaded",timeout=120000);page.locator("#loading").wait_for(state="hidden",timeout=120000)
 navigate("")
 assert page.evaluate("document.body.classList.contains('live')")==live
 mobile=page.locator("#mobileSearch")
 if mobile.is_visible(): mobile.click()
 field=page.locator("#query");field.fill(title)
 result=page.locator("#results button").filter(has_text=title).first
 result.wait_for(); text=result.inner_text()
 field.press("Enter")
 assert page.evaluate("location.hash")==f"#{slug}",page.url
 report=dict(searchQuery=title,result=text,searchUrl=page.url.split("index.html")[-1],width=width,height=height,mode=sys.argv[4],views=[])
 for i in range(1,len(data["views"])+1):
  # Reload once to prove that the external URL opens the requested exact view. Other views use the real controls.
  if i==1 or i==len(data["views"]): navigate(f"?visit={slug}&angle={i}#{slug}")
  else: page.locator(f"[data-camera='{i-1}']").evaluate("e=>e.click()")
  page.locator("#vTitle").wait_for()
  assert page.locator(f"[data-camera='{i-1}'][aria-pressed=true]").count()==1
  entry={"angle":i,"recordedUrl":page.url.split("index.html")[-1],"daypart":[]}
  for phase in ("День","Ночь"):
   for _ in range(4):
    if phase in page.locator("#vTime").get_attribute("title"): break
    page.locator("#vTime").evaluate("e=>e.click()")
   assert phase in page.locator("#vTime").get_attribute("title")
   info={"phase":phase,"markers":[]}
   for button in page.locator("#vSpots button:visible").all():
    span=button.locator("span")
    if not span.count():span=button
    page.mouse.move(width-2,height-2);page.locator("#vFrame").evaluate("e=>e.focus()")
    button.scroll_into_view_if_needed()
    idle=measure(span)
    button.hover()
    hovered=measure(span)
    page.mouse.move(width-2,height-2)
    page.keyboard.press("Tab")
    button.focus()
    assert button.evaluate("e=>e===document.activeElement && e.matches(':focus-visible')")
    focused=measure(span)
    assert min(idle["minimum"],hovered["minimum"],focused["minimum"])>=4.5,(i,phase,button.inner_text(),idle,hovered,focused)
    info["markers"].append(dict(label=button.inner_text(),rest=idle,hover=hovered,focus=focused))
   assert info["markers"],(i,phase)
   entry["daypart"].append(info)
  report["views"].append(entry)
 report["pageErrors"]=errs;assert not errs
 print(json.dumps(report,ensure_ascii=False,indent=2))
