"""Rebuild Tianma's learning cards from the author's pinned tables and Rime release."""
import argparse
import csv
import hashlib
import io
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

BASE = Path(__file__).resolve().parents[1]
AUTHOR = "https://raw.githubusercontent.com/soongsky/soongsky.github.io/119d7284d82ad02a9b10996e7e82f2f1b5b03e6e/"
YU = "https://raw.githubusercontent.com/forfudan/yu/35c072fd4a74ac4ba1cff9a09eece0b889735c79/"
SOURCES = {
    "code.js": (AUTHOR+"java/sky/code.js", "a426e647f0643e771ec76f09b52707464cbe0e84e0cd926aaa8b66316275d01b"),
    "root.js": (AUTHOR+"java/sky/root.js", "423550016bf3a18c22d080ea1748d8a453d7631630c1ea212669bd62ca43d559"),
    "sky.rime.rar": (AUTHOR+"download/sky/sky.rime.rar", "0b3e126568930f16f8cb570e10baa068de8892ba0228fc950fb8d368cb1b9e03"),
    "author-sky.woff": (AUTHOR+"css/sky.woff", "69777b6a81a2c476ed81610f1e97e965b3ceaceda6f257263e6036a7081c931d"),
    "zigen-tianma.csv": (YU+"src/public/zigen-tianma.csv", "edf7cf7344d656bb72503b8ebe93936353d52a47539f5830aa9375844e6d591e"),
}


def load_sources(cache):
    cache.mkdir(parents=True, exist_ok=True)
    for name, (url, digest) in SOURCES.items():
        target = cache / name
        if not target.is_file():
            with urlopen(url, timeout=90) as source:
                target.write_bytes(source.read())
        if hashlib.sha256(target.read_bytes()).hexdigest() != digest:
            raise ValueError("Source digest mismatch: "+name)


def records(file):
    # The author publishes plain string pairs in a JavaScript object.
    return dict(re.findall(r'^"([^"]+)":\s*"([^"]+)"',file.read_text(encoding="utf-8"),re.M))


def build(cache):
    order = json.loads((BASE/"public/data/shape-wangma-order.json").read_bytes())
    with (cache/"zigen-tianma.csv").open(encoding="utf-8-sig",newline="") as file:
        keys = {row["font"]:row["ma"] for row in csv.DictReader(file)}
    named_roots = records(cache/"root.js")
    keys.update(named_roots)
    original = records(cache/"code.js")
    # Rime carries real dictionary entries for words, including exceptions and short forms.
    extractor = shutil.which("bsdtar") or shutil.which("tar")
    if not extractor:
        raise RuntimeError("Reading the RAR release requires libarchive bsdtar (Windows tar.exe).")
    nested = subprocess.check_output([extractor,"-xOf",str(cache/"sky.rime.rar"),"sky.zip"])
    with ZipFile(io.BytesIO(nested)) as archive:
        dictionary = archive.read("sky/sky.dict.yaml").decode("utf-8-sig")
    entries = {}
    for line in dictionary.splitlines():
        fields = line.split("\t")
        if len(fields)>=2 and re.fullmatch("[a-z]{1,4}",fields[1]):
            entries.setdefault(fields[0],set()).add(fields[1])

    chars = []
    for glyph in dict.fromkeys([*order["characters"],*keys]):
        match = re.match(r"^([a-z]+)\[([^]]+)\]",original.get(glyph,""))
        if not match:
            continue
        code, split = match.groups()
        if code in entries.get(glyph,()) and all(part in keys for part in split):
            chars.append([glyph,code,split])
    included = {row[0] for row in chars}
    words = []
    for word in order["words"]:
        codes = entries.get(word)
        if codes and all(char in included for char in word):
            words.append([word, min(codes,key=lambda code:(-len(code),code))])
    attested = set(named_roots).union(*(row[2] for row in chars))
    result = {"version":1,"id":"tianma","name":"天码","source":"https://soongsky.com/sky/",
              "roots":[(glyph,code) for glyph,code in keys.items() if glyph in attested],"characters":chars,"words":words}
    return (json.dumps(result,ensure_ascii=False,separators=(",",":"))+"\n").encode()


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--cache",type=Path)
    ap.add_argument("--check",action="store_true")
    args=ap.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        cache=args.cache or Path(tmp)
        load_sources(cache)
        outputs={"public/data/shape-tianma.json":build(cache),"public/fonts/sky.woff":(cache/"author-sky.woff").read_bytes()}
        for name,content in outputs.items():
            path=BASE/name
            if args.check:
                if path.read_bytes()!=content:
                    raise SystemExit("Resource differs: "+name)
            else:
                path.write_bytes(content)


if __name__=="__main__":
    main()
