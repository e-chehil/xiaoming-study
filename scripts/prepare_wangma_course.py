"""Generate teaching order and official image identifiers for the Wangma courses."""
import argparse
import hashlib
import json
import re
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE_SHA256 = "094133a06c5b3e0e49e034426aafa8683a71f142ccfea5bb7a6ee53aa8c87dea"


def prepare(archive_path):
    if hashlib.sha256(archive_path.read_bytes()).hexdigest() != ARCHIVE_SHA256:
        raise ValueError("Wangma source archive does not match the documented snapshot")
    with ZipFile(archive_path) as archive:
        manifest = json.loads(archive.read("image_manifest.json"))
    # prepare_wangma.py assigns image IDs using this exact original path order.
    paths = sorted(row["path"] for row in manifest["images"].values())
    image_names = [PurePosixPath(path).stem for path in paths]
    if len(image_names) != 866 or not all(re.fullmatch(r"[A-Y][0-9]{2}|[1-9][0-9]", name) for name in image_names):
        raise ValueError("Unrecognized original image identifiers")

    chars, words = {}, {}
    for name in ("learning-runtime.json", "traditional/learning-runtime.json"):
        data = json.loads((ROOT / "public/data" / name).read_bytes())
        for item in data["items"]:
            text = item["text"]
            if item["type"] == "char" and len(text) == 1:
                chars.setdefault(text, None)
            elif item["type"] == "word" and len(text) >= 2:
                words.setdefault(text, None)
    return {"version": 1, "characters": "".join(chars), "words": list(words), "imageNames": image_names}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    result = prepare(args.archive)
    encoded = (json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n").encode()
    path = ROOT / "public/data/shape-wangma-order.json"
    if args.check:
        if path.read_bytes() != encoded:
            raise SystemExit("Wangma teaching order differs from the checked-in resource")
    else:
        path.write_bytes(encoded)
    print(len(result["characters"]), "ordered characters,", len(result["words"]), "ordered words")


if __name__ == "__main__":
    main()
