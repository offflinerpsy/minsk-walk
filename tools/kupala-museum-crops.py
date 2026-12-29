"""Recreate four factual crops from the original Wikimedia Commons files (not thumbnails).
Use the numeric source IDs in data/visit-kupala-museum.json as <originals>/<ID>.jpg.
No changes to depicted content or colours; published derivatives retain original licences.
"""
from PIL import Image
from pathlib import Path
import sys
source=Path(sys.argv[1])
target=Path(__file__).resolve().parents[1]/'public/gallery'
crops={
 'entry-left-r2':(7,(1245,1320,2010,2315)),
 'entry-right-r2':(3,(394,680,677,964)),
 'cornice-east-r2':(3,(431,288,1120,671)),
 'east-window-r2':(6,(1530,846,2075,1450)),
}
for name,(i,rect) in crops.items():
 im=Image.open(source/f'{i}.jpg');im=im.crop(rect); im.thumbnail((800,850))
 im.save(target/f'kupala-museum-{name}.jpg',quality=89,optimize=True)
 print(name,i,rect,im.size)
