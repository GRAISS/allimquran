"""Build plain-text, per-surah assets from Quranpedia's official book 308 dump."""
import argparse
import gzip
import hashlib
import json
import re
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path


class TextOnly(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style", "iframe", "object"}:
            self.skip += 1
        if not self.skip and tag in {"br", "p", "div", "tr"}:
            self.parts.append("\n")
        if not self.skip and tag == "td":
            self.parts.append("\t")

    def handle_endtag(self, tag):
        if tag in {"script", "style", "iframe", "object"}:
            self.skip = max(0, self.skip - 1)
        if not self.skip and tag in {"p", "div", "tr", "table"}:
            self.parts.append("\n")

    def handle_data(self, text):
        if not self.skip:
            self.parts.append(text)


def plain_text(html):
    parser = TextOnly()
    parser.feed(html)
    parser.close()
    return re.sub(r"\n[ \t\n]*\n", "\n\n", "".join(parser.parts).replace("\r", "\n")).strip()


def build(source, destination):
    raw = source.read_bytes()
    data = json.loads(gzip.decompress(raw))
    if data["book"]["id"] != 308:
        raise ValueError("Expected Quranpedia book 308; do not mix editions")
    version = data["license"]["version"]
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", version):
        raise ValueError("Missing source build version")
    chapters = defaultdict(list)
    page_keys = set()
    for row in data["ayahs"]:
        surah, ayah = row["surah"], row["ayah"]
        if not (isinstance(surah, int) and 1 <= surah <= 114 and isinstance(ayah, int) and 1 <= ayah <= 286):
            raise ValueError("Invalid source anchor")
        pages = []
        for item in row["content"]:
            key = (str(item["part"]), item["page"])
            if key in page_keys:
                raise ValueError("Duplicate printed page; review source mapping")
            page_keys.add(key)
            text = plain_text(item["text"])
            if not text:
                raise ValueError("Empty source page")
            pages.append({"part": str(item["part"]), "page": item["page"], "text": text})
        chapters[surah].append({"ayah": ayah, "pages": pages})
    if set(chapters) != set(range(1, 115)):
        raise ValueError("The source does not contain all 114 surahs")
    destination.mkdir(parents=True, exist_ok=True)
    manifest = {
        "source": "https://quranpedia.net/book/308",
        "download": "https://api.quranpedia.net/dumps/tafsir-book-308.json.gz",
        "source_version": version,
        "source_sha256": hashlib.sha256(raw).hexdigest(),
        "book": data["book"], "license": data["license"],
        "mapping": "Source anchors only; gaps are not inferred verse ranges. Appendices retain source placement.",
        "surahs": {},
    }
    for surah, entries in sorted(chapters.items()):
        entries.sort(key=lambda row: row["ayah"])
        if len({row["ayah"] for row in entries}) != len(entries):
            raise ValueError("Duplicate ayah anchor")
        result = {"schema": 1, "book": 308, "version": version, "surah": surah, "entries": entries}
        payload = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
        (destination / (str(surah) + ".json")).write_text(payload, encoding="utf-8")
        manifest["surahs"][str(surah)] = {
            "anchors": [row["ayah"] for row in entries],
            "pages": sum(len(row["pages"]) for row in entries),
            "sha256": hashlib.sha256(payload.encode()).hexdigest(),
        }
    (destination / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Built {len(chapters)} surahs, {len(data['ayahs'])} source anchors, {len(page_keys)} pages; source {version}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dump", type=Path)
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1] / "allimquran/public/data/adwa-bayan")
    args = parser.parse_args()
    build(args.dump, args.output)
