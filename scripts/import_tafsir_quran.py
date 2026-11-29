"""Extract Hafs verse text from Quranpedia's official mushafs-1.json.gz export."""

import argparse
import gzip
import hashlib
import json
from pathlib import Path


def build(source, output):
	raw = source.read_bytes()
	data = json.loads(gzip.decompress(raw))
	if data["schema"] != "/v1/mushafs/1" or data["data"]["id"] != 1:
		raise ValueError("Expected the Hafs mushaf export")
	verses = {}
	for surah in data["data"]["surahs"]:
		for ayah in surah["ayahs"]:
			key = str(surah["id"]) + ":" + str(ayah["number"])
			if key in verses or not isinstance(ayah["text"], str) or not ayah["text"].strip():
				raise ValueError("Duplicate or empty verse")
			verses[key] = ayah["text"]
	catalogue = json.loads((output.parent / "account-storage-catalogue.json").read_text())["verses"]
	if set(verses) != set(catalogue) or len(verses) != 6236:
		raise ValueError("Hafs numbering does not match the application catalogue")
	result = {
		"source": "https://quranpedia.net",
		"download": "https://api.quranpedia.net/dumps/mushafs-1.json.gz",
		"source_sha256": hashlib.sha256(raw).hexdigest(),
		"license": data["license"],
		"verses": verses,
	}
	output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
	print("Imported", len(verses), "Hafs verses; source version", data["license"]["version"])


if __name__ == "__main__":
	parser = argparse.ArgumentParser(description=__doc__)
	parser.add_argument("dump", type=Path)
	parser.add_argument(
		"--output",
		type=Path,
		default=Path(__file__).resolve().parents[1] / "allimquran/public/data/quran-hafs-search.json",
	)
	args = parser.parse_args()
	build(args.dump, args.output)
