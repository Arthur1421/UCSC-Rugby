#!/usr/bin/env python3
"""Make fast-loading WebP copies of the photos in res/ (optional).

Run from the repository root:  pip install pillow && python3 tools/optimize_images.py
For every JPEG or PNG directly in res/, writes res/optimized/<stem>-480.webp,
-960.webp, and -1600.webp. Originals are never changed. Then set
"optimized": "<stem>" on the photo in data/gallery.json (the stem is the
file name in lowercase, with underscores turned into hyphens).
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "res"
OUT = RES / "optimized"
WIDTHS = (480, 960, 1600)


def stem_for(path):
    stem = path.stem.lower().replace("_", "-")
    return "-".join(part for part in stem.split("-") if part)


def main():
    OUT.mkdir(exist_ok=True)
    for path in sorted(RES.iterdir()):
        if path.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
            continue
        image = Image.open(path).convert("RGB")
        stem = stem_for(path)
        for width in WIDTHS:
            if width > image.width:
                continue
            target = OUT / f"{stem}-{width}.webp"
            if target.exists():
                continue
            height = round(image.height * width / image.width)
            image.resize((width, height), Image.LANCZOS).save(target, "WEBP", quality=78, method=6)
            print("wrote", target.relative_to(ROOT))
        print(f'{path.name}: "optimized": "{stem}", "width": {image.width}, "height": {image.height}')


if __name__ == "__main__":
    main()
