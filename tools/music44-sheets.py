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
