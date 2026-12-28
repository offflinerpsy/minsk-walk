"""Assemble the eight source/day/night references from existing local images.
Run from repository root after postcard capture; needs Pillow and DejaVu Sans.
This only scales/letterboxes photos. The portal/door crops predate this sheet.
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT / "data/visit-music.json").read_text())
out = ROOT / "docs/evidence/music44/pairs"
out.mkdir(parents=True, exist_ok=True)

def font(size, bold=False):
    name = "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"
    return ImageFont.truetype(name, size)

for index, view in enumerate(data["views"], 1):
    data_photo = next((p for p in data["photos"] if p["photo"] == view["match"]), None)
    if data_photo:
        credit = data_photo["credit"] + ", " + str(data_photo["year"]) + " · " + data_photo["license"]
    else:
        credit = "Homoatrox, 2019 · CC BY-SA 3.0"
    source = view.get("compareCrop", view["match"])
    sheet = Image.new("RGB", (1512, 450), "#172025")
    draw = ImageDraw.Draw(sheet)
    draw.text((18, 13), f"Музыкальный переулок  /  {index:02d}  /  {view['title']}", font=font(23, True), fill="#ffffff")
    for col, (label, ref) in enumerate([
        ("Фотография" + (" · фрагмент" if "compareCrop" in view else ""), source),
        ("Модель · день", f"visits/music-{index}.webp"),
        ("Модель · ночь", f"visits/music-{index}-night.webp"),
    ]):
        x, y = 14 + col * 500, 83
        draw.text((x, 53), label, font=font(16, True), fill="#c0cfd3")
        with Image.open(ROOT / "public" / ref) as raw:
            img = ImageOps.exif_transpose(raw).convert("RGB")
            img.thumbnail((483, 308), Image.Resampling.LANCZOS)
            sheet.paste(img, (x + (483-img.width)//2, y + (308-img.height)//2))
    draw.text((18,411), credit + "  ·  фото: Wikimedia Commons; источник и обработка — в music44.md.", font=font(16), fill="#d9e1df")
    sheet.save(out / f"{index:02d}.jpg", quality=88, optimize=True)

# Extra close-up, independent of the public visitor cameras. IKS's full view
# remains accessible as photo 1; the numbers below are pixels in its 960×720 preview.
near = out.parent / 'music-1-sill.webp'
if near.exists() and near.with_name('music-1-sill-night.webp').exists():
    sheet = Image.new('RGB', (1200,370), '#172025'); d = ImageDraw.Draw(sheet)
    d.text((16,10),'Дом №1 · низ двери и наклон мощения',font=font(25,True),fill='white')
    for i,(name,file) in enumerate([('IKS, 2016 · фрагмент',ROOT/'public/gallery/music-corner.jpg'),('Модель · день',near),('Модель · ночь',near.with_name('music-1-sill-night.webp'))]):
        x = 12+i*396; d.text((x,53),name,font=font(16,True),fill='#d9e1df')
        with Image.open(file) as raw:
            img=ImageOps.exif_transpose(raw).convert('RGB')
            if not i: img=img.crop((642,430,879,691))
            img.thumbnail((380,235),Image.Resampling.LANCZOS)
            sheet.paste(img,(x+(380-img.width)//2,83+(235-img.height)//2))
    d.text((16,336),'Фотография: IKS / Wikimedia Commons, CC BY-SA 4.0. Источник и границы кадрирования — в R2.md.',font=font(15),fill='#c6d6d7')
    sheet.save(out/'01-sill.jpg', quality=88, optimize=True)

# Optional counter-views looking UP the lane, never used as substitutes for
# the real in-app links and viewport captures. No photo crop or retouch.
for slug,number,ru in [('upper-approach','03','Верхний вход'),('lower-approach','04','Нижний вход')]:
    day=out.parent/'r3'/f'{slug}.webp'
    night=day.with_name(slug+'-night.webp')
    if not(day.exists() and night.exists()):continue
    sheet=Image.new('RGB',(1512,447),'#172025');draw=ImageDraw.Draw(sheet)
    draw.text((16,12),ru+' · дополнительный взгляд снизу переулка',font=font(22,True),fill='white')
    for i,(label,pic) in enumerate([('Оригинальный кадр · 19.06.2018',ROOT/'public/gallery'/f'music-house3-{number}.jpg'),('Модель · день',day),('Модель · ночь',night)]):
        x=16+500*i;draw.text((x,52),label,font=font(16),fill='#d9e1df')
        with Image.open(pic) as im:
            im=ImageOps.exif_transpose(im).convert('RGB');im.thumbnail((482,312),Image.Resampling.LANCZOS)
            sheet.paste(im,(x+(482-im.width)//2,82+(312-im.height)//2))
    draw.text((16,411),'Фотография: Čachovič Uladzislaŭ / Wikimedia Commons, CC BY-SA 3.0. Уменьшено без кадрирования. Полные ссылки в README.md.',font=font(16),fill='#d9e1df')
    sheet.save(day.with_suffix('.jpg'),quality=90,optimize=True)
