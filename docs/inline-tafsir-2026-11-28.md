# Inline Adwa al-Bayan reader

`/learn?view=tafsir` previously offered four editorial cards and links to Quranpedia book 308. This change adds Arabic source pages inside the current view: choose the selected ayah's source anchor or read the surah's materials, four printed pages at a time. The existing card assistant remains limited to the editorial card and is labelled accordingly.

The bundled official source includes entries for all 114 surahs, 1,363 anchors, and 4,342 pages. Exact ayah mapping is incomplete and sometimes offset in the provider's index: 2:2 is discussed inside the entry labelled 2:3. Missing anchors explicitly offer the surah materials instead of inventing an interpretation. Source page/volume and original/continuation attribution remain visible. See the dataset README and manifest under `allimquran/public/data/adwa-bayan/` for provenance, license, update procedure and source limitations.

The reader changes are limited to the existing learn page, static data, a reproducible importer and tests. The accompanying optional AI search is described in [its activation handoff](tafsir-ai-2026-11-29.md). It uses native HTML/CSS/JavaScript. No schema change, secret or external runtime dependency is added.

## Review and installation

The base is upstream `main` at `24a9b74403ee8052f325dba3511d5442fd4d00c6`. Production's learn layout has additional presentation changes compared with this base. Review these narrow additions against the deployed source before normal source synchronization; do not overwrite unrelated production layout changes or bypass the existing drift guard. Existing PRs and branches are untouched.

After review/merge, the maintainer should use the existing source preflight and migration workflow from `docs/deployment.md`. The source-managed learn page must be synchronized and static assets made available by the normal application build/deploy process. There is no manual database edit or new setup dependency. A source-drift conflict requires reconciliation before deployment. Live install/migration was not performed in this task.

## Validation

- 99 Node tests passed, including seven source/reader tests: checksums and all surahs; missing anchors; no truncation across pagination; stale-response protection; timeout/retry/invalid-source recovery; text-only Arabic rendering and hidden-view lazy loading.
- JavaScript syntax passed for all 43 scripts.
- Source tests: 11 passed, one private migration-snapshot check skipped; setup/migration guard tests: nine passed using mocks.
- Re-import produced all 115 JSON files byte-for-byte; HTML extraction preserved Arabic and discarded executable markup.
- Browser review used the actual canonical learn HTML/CSS/JS and bundled assets, on an isolated local server: RU/EN/AR, Arabic RTL, surah/ayah controls, absent anchor 2:2, full surah mode, continuation 114:1, source URLs and pagination.
- Responsive layout inspected in a real 390px iframe viewport: no horizontal overflow. Browser automation could inspect this frame but could not dispatch clicks into it; pagination interaction was verified at desktop width.

A full local bench installation, production deployment, live Quran catalogue service, account flows, teacher/LMS integrations and a real mobile device were not tested. The source-only preview intentionally returned 404 for unrelated APIs. Existing catalogue fallback therefore showed the local subset of surahs in the preview; this change does not alter catalogue retrieval.
