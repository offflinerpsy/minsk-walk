"""Archive existing independent browser results for the exact current build.

Usage: python tools/music44-archive-qa.py /path/to/independent/results/music
Does not run the browser or mark failed/unfinished checks as passing.
"""
import hashlib
import json
import shutil
import sys
from pathlib import Path

repo = Path(__file__).resolve().parents[1]
incoming = Path(sys.argv[1]).resolve()
expected = hashlib.sha256((repo / "dist/index.html").read_bytes()).hexdigest()
out = repo / "docs/evidence/music44/browser"
observations = {}
for width, height in ((390, 844), (1350, 875)):
    for mode in ("static", "gl"):
        profile = f"{width}-{mode}"
        row = json.loads((incoming / (profile + ".json")).read_text())
        assert row["success"] and row["id"] == "music" and row["buildSHA256"] == expected, profile
        assert row["viewport"] == [width, height] and row["mode"] == mode and not row["browserErrors"]
        assert len(row["views"]) == 8 and len(row["route"]["before"]) > 0 and len(row["route"]["after"]) > 0
        for i, view in enumerate(row["views"], 1):
            assert view["photoSHA256"] and view["pins"] and view["keyboardEnterTo"]
            for phase in ("day", "night", "photo"):
                assert (incoming / profile / f"view-{i:02d}-{phase}.jpg").stat().st_size > 1023
        observations[profile] = row

out.mkdir(parents=True, exist_ok=True)
for profile, row in observations.items():
    shutil.copy(incoming / (profile + ".json"), out / (profile + ".json"))
    gallery = out / profile
    gallery.mkdir(exist_ok=True)
    for pic in sorted((incoming / profile).glob("view-*.jpg")):
        shutil.copy(pic, gallery / pic.name)
    digest = incoming / (profile + "-comparison.jpg")
    if digest.exists():
        shutil.copy(digest, out / digest.name)

lines = [
    "# Независимая проверка сборки №44",
    "",
    f"SHA-256 автономного HTML: `{expected}`. Ниже реальные кадры интерфейса с метками, ночным режимом и фотографиями. В WebGL использовался программный рендерер, а не физический телефон.",
    "",
    "| Экран | Движок | Виды / сравнения | Метки мышью / Enter | Фокус после Enter | Возврат к экскурсии | Полные кадры |",
    "|---|---|---:|---:|---:|---|---|",
]
for profile, row in observations.items():
    route = row["route"]
    n = len(row["views"])
    matches = sum("photoSHA256" in v for v in row["views"])
    keys = sum("keyboardEnterTo" in v for v in row["views"])
    pins = sum(len(v["pins"]) for v in row["views"])
    keep = sum(v.get("focusKeptAfterEnter", False) for v in row["views"])
    metric = route.get("maxMatrixChange", None)
    result = ("макс. Δ viewMatrix: " + str(metric)) if metric is not None else "тот же SHA кадра"
    position = float(route["after"]["metres"])
    lines.append(f"| {row['viewport'][0]}×{row['viewport'][1]} | {row['mode']} | {n} / {matches} | {pins} / {keys} | {keep} / {n} | {position:.6f} м; {result} | [кадры]({profile}/) · [проверки]({profile}.json) |")
lines.extend(["", "Шаблон filenames: `view-01-day.jpg`, `view-01-night.jpg`, `view-01-photo.jpg` … до 08. Снимки архитектуры, фотоатрибуции и пределы реконструкции: [паспорт](../../../music44.md).", ""])
(out / "README.md").write_text("\n".join(lines))
print("\n".join(lines))
