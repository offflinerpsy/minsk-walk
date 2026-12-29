"""Render actual meshes (CPU-only, neutral lighting). Not a photograph or full game scene."""
from PIL import Image,ImageDraw,ImageFont
from io import BytesIO
from pathlib import Path
import json,subprocess
root=Path(__file__).resolve().parents[1]; out=root/'docs/proof-77/r3'
p=subprocess.check_output(['node','tools/vianok-profile-r3.mjs'],cwd=root,text=True).splitlines();sheet=Image.new('RGB',(1240,880),'#e4e6de')
for i,l in enumerate(p):
 d=json.loads(l);im=Image.new('RGB',(d['W'],d['H']),'#e4e6de');z=ImageDraw.Draw(im)
 for _,xy,rgb in d['tris']:z.polygon(xy,fill=tuple(rgb))
 z.text((16,12),f"Minsk Walk R3 · actual mesh / {d['view']} · jets and labels off",fill='#233732')
 sheet.paste(im,(i%2*620,i//2*440))
sheet.save(out/'clean-mesh-profiles.jpg',quality=87,optimize=True)
