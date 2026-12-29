"""Fills the portraits folder from a folder of your pictures: python scripts/portraits.py <folder of pictures>

Each file is named after a person: "Naruto Uzumaki.png", or with an age, a form
or both in brackets, "Naruto Uzumaki (Part I, Nine-Tails Cloak).png". Ages: Young,
Part I, Shippuden, Adult.
A folder inside it holds more people, found by their full name only. The one called
"Stand-ins" holds background faces, named by what they show: "old man merchant 12.png".
The pictures are cropped and shrunk on the way; the originals aren't changed. What was
in the portraits folder is replaced. Run the build afterwards: it writes the list.
"""
import re, shutil, sys, unicodedata
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

WIDE = 0.8  # wider than this and the sides are cut away around the middle
MAIN, REST = ((300, 460), 82), ((220, 340), 75)  # size and quality; the inner folders hold hundreds, so theirs are smaller
WORDS = set("man woman boy girl person old ninja anbu medic doctor samurai monk nun noble official cook miner thug worker merchant traveller hyuga inuzuka "
            "leaf sand mist cloud stone sound rain grass waterfall hotwater frost star valley whirlpool snow pebble moon key flower craft iron allied".split())

def shrink(f, to, size, quality):
    im = Image.open(f).convert("RGB")
    w, h = im.size
    if w > h * WIDE:
        cut = round((w - h * WIDE) / 2)
        im = im.crop((cut, 0, w - cut, h))
    im.thumbnail(size, Image.LANCZOS)
    im.save(to, quality=quality, method=6)

if len(sys.argv) != 2 or not Path(sys.argv[1]).is_dir():
    sys.exit("Usage: python scripts/portraits.py <folder of pictures>")
top, out = Path(sys.argv[1]).resolve(), Path(__file__).resolve().parent.parent / "portraits"
if top == out or out in top.parents:
    sys.exit("Take the pictures from another folder: this one is replaced.")
done, looks, odd, jobs = Counter(), Counter(), set(), {}
for f in sorted([*top.glob("*.*"), *top.glob("*/*.*")]):
    if f.suffix.lower() not in (".png", ".jpg", ".jpeg", ".webp", ".avif"):
        continue
    inner, stem = "" if f.parent == top else f.parent.name, unicodedata.normalize("NFC", f.stem)
    if inner == "Stand-ins":
        odd.update(w for w in re.split(r"[\s,]+", stem.lower()) if w and not w.isdigit() and w not in WORDS)
    look = re.search(r" \(([^)]*)\)$", stem)
    looks.update(x.strip() for x in (look[1] if look else "").split(",") if x.strip())
    to = out / inner / f"{stem}.webp"
    if to in jobs:
        sys.exit(f"Two pictures would both become {to.name}: {jobs[to][0].name} and {f.name}")
    jobs[to] = (f, to, *(REST if inner else MAIN))
    done[inner or "main folder"] += 1
if not done:
    sys.exit("No pictures in that folder.")
if out.exists():
    for old in [*out.glob("*.webp"), *out.glob("*/*.webp")]:
        old.unlink()
for to in jobs:
    to.parent.mkdir(parents=True, exist_ok=True)
with ThreadPoolExecutor(8) as pool:
    list(pool.map(lambda job: shrink(*job), jobs.values()))
# Printed so a misspelled age, form or word stands out.
print("Pictures:", ", ".join(f"{k} ({n})" for k, n in done.items()))
if odd:
    print("Stand-in words nobody will match:", ", ".join(sorted(odd)))
print("Ages and forms:", ", ".join(f"{k} ({n})" for k, n in sorted(looks.items())) or "none")
