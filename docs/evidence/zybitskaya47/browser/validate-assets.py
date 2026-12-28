import json, sys, hashlib, math, pathlib
from PIL import Image
root=pathlib.Path(sys.argv[1]); slug=sys.argv[2]
h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
v=json.loads((root/"data"/f"visit-{slug}.json").read_text())
places=json.loads((root/"data"/"places.json").read_text())
assert sum(1 for p in places if p["id"]==slug)==1
refer=set()
for p in v["views"]:
    assert len(p["pose"])==6 and all(math.isfinite(i) for i in p["pose"])
    assert math.hypot(p["pose"][3]-p["pose"][0],p["pose"][4]-p["pose"][1])>0.1
    refer.add(p["match"])
assets=[]
for i,p in enumerate(v["views"],1):
    files=[root/"public"/"visits"/(f"{slug}-{i}{suffix}.webp") for suffix in ["","-night"]]
    assert files[0].is_file() and files[1].is_file(),files
    d,n=map(h,files); assert d!=n,(i,d)
    dims=[Image.open(f).size for f in files]; assert len(set(dims))==1
    compared=p.get("compareCrop", p["match"]); photo=root/"public"/compared; assert photo.is_file()
    x,z,e,tx,tz,te=p["pose"]
    assets.append({"angle":i,"view":p["title"],"camera":[x,z,e],"target":[tx,tz,te],"headingEastOfNorth":round(math.degrees(math.atan2(tx-x,z-tz))%360,2),"relativeLink":f"?visit={slug}&angle={i}","sourceAsset":p["match"],"comparedPhoto":compared,"photoSHA256":h(photo),"daySHA256":d,"nightSHA256":n,"renderDimensions":dims[0]})
assert len({x["daySHA256"] for x in assets})==len(assets)
assert len({x["nightSHA256"] for x in assets})==len(assets)
result={"stop":slug,"offlineSHA256":h(root/"dist/index.html"),"siteEntrySHA256":h(root/"index.html"),"views":assets}
print(json.dumps(result,ensure_ascii=False,indent=2))
