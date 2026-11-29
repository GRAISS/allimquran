# Adwa al-Bayan text assets

These JSON files contain a plain-text rendering of Quranpedia's official book **308**, *أضواء البيان*, including the continuation through surah 114 and appendices in their source placement. They are source material, separate from ALLIM's editorial cards and card assistant.

- Source: https://quranpedia.net/book/308
- Official export: https://api.quranpedia.net/dumps/tafsir-book-308.json.gz
- Source file build version: **2026-08-10** (`license.version`), obtained from the official downloads catalogue dated 2026-11-24.
- 114 surahs, 1,363 source anchors, 4,342 printed pages. These counts describe the export, not 6,236 independently verified ayah commentaries or a new scholarly verification of the text.
- `manifest.json` credits Quranpedia, includes its supplied license, original export SHA-256, and checksums of all generated surah files. The text/data carry the supplied Quranpedia terms; the application's code license does not replace them.

Source anchors are preserved without inventing coverage ranges. For example, this export has no anchor for 2:2 or 114:6. Its 2:3 entry includes the discussion of `هدى للمتقين` from 2:2. The UI therefore says **source anchor**, exposes the printed volume/page, and offers the surah materials when an exact anchor is absent. It does not silently return a different tafsir or assert that the author did not discuss an unindexed verse. Appendices assigned to surah 114 remain there, as in the source. In this edition, volume 9 pages 195 onward contain mixed-authorship appendix materials; these receive a neutral label instead of automatically inheriting the continuation author.

Rebuild with Python's standard library after downloading the official file:

```sh
python3 scripts/import_adwa_tafsir.py /path/to/tafsir-book-308.json.gz
node --test tests/inline-tafsir.test.cjs
```

HTML is converted to text, retaining paragraph/line breaks and poetry table cell boundaries. Arabic characters, diacritics, references, and printed page numbers are retained; presentation markup is removed. The browser uses `textContent`, never source HTML.

The files total about 22.3 MB uncompressed; only the selected surah loads (largest: surah 22, about 3.17 MB). The reader retains at most three surahs in memory and renders four printed pages at a time. The normal asset server should retain compression and cache support. No external script, iframe, API key, subscription, or live provider request is needed to read the bundled version. Reading is not a live synchronization with later source corrections.

Before updating, consult the source changes endpoint recorded in `manifest.json`, download the current official export, inspect changes to license, anchors and pages, rerun the importer/tests, and update the reader's asset revision query when changing the bundled version. Update the version/counters in this note and dataset assertions if the source changes. No scraping or scheduled synchronization is included.
