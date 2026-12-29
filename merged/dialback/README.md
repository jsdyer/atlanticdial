**[This section now runs in Atlantic Dial](https://coolcode.ca/atlanticdial/dialback/).** Run the commands below from `merged/dialback/`. Publish through the [host build](../../README.md). The original address remains a permanent shortcut.

# Dial Back

[Turn the dial on CoolCode](https://coolcode.ca/dialback/)

Did country stations take a bigger share of radio listening time in Alberta or Nova Scotia? [Try the 2007 question](https://coolcode.ca/dialback/#place=ab&year=2007&format=country&vs=ns&challenge=1), then jump to the year the two provinces were closest.

<!-- coolcode:guide -->
Turn the year dial or use the arrow keys to explore Canadian radio from 1999 to 2007. Choose Compare to put two provinces or two national audiences side by side. Pick a format, then jump to the closest or widest gap. Try Quiz for five rounds, or use Copy quiz link to challenge a friend to one question. The charts show each format’s share of radio listening time. A dash marks a missing entry. CSV downloads all years in the selected table.
<!-- /coolcode:guide -->

## Two ways to play

**Top format** gives you the three leading station formats for a province and year. Pick the one that received the most listening time. **Head to head** gives you a format and a year. Pick which group gave it the larger share of their listening time. Select Age groups first to play with national age bands. Five rounds, one point per correct answer. Each answer shows the original source lines and a link to inspect the full chart.

The head-to-head game draws a new format each round, excludes ties and skips aggregate groups. Custom comparisons also allow Canada overall and the adult totals. The page flags overlap when one group contains the other. Copy link opens your chart. Copy quiz link creates a single question from a pair of unequal published shares.

## Reproduce a number

- [Alberta vs Nova Scotia](https://coolcode.ca/dialback/#place=ab&year=2007&format=country&vs=ns) uses country stations in 22100099.csv, lines 1256 and 1178 including the header. Vectors v28465556 and v28465478 show 23.1% and 24.0% in 2007, a gap of 0.9 percentage points. Follow the same vectors through all nine years to find the widest gap in 2001 (10.7 points) and the closest in 2003 (0.2 points). The lead changed hands. These are differences between rounded survey estimates. They do not establish statistical significance.
- [Country in Saskatchewan](https://coolcode.ca/dialback/#place=sk&year=2007&format=country) uses Statistics Canada [table 22-10-0099-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=2210009901), [original ZIP](https://www150.statcan.gc.ca/n1/tbl/csv/22100099-eng.zip). In 22100099.csv filter VECTOR to v28465543. REF_DATE 1999 and 2007 are lines 102 and 1243 including the header. The change is 35.9 minus 39.7, or −3.8 percentage points.
- [Contemporary music among teens](https://coolcode.ca/dialback/#audience=teens&year=2007&format=contemporary) uses [table 22-10-0100-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=2210010001), [original ZIP](https://www150.statcan.gc.ca/n1/tbl/csv/22100100-eng.zip). In 22100100.csv vector v28465623, lines 47 and 1592, falls from 42.4% to 27.3% of radio listening time for Canadians aged 12–17.
- The selected observation reports the exact format name, table, line number, vector and coordinate. Download the active table as a normalized CSV, or open the original ZIP for definitions and all source columns.

## Scope and interpretation

Adapted from Statistics Canada, Radio Listening Databank, archived tables 22-10-0099-01 and 22-10-0100-01. [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence). CoolCode is responsible for the adaptation. Both archives were checked on 2026-12-24. This is a historical edition with no scheduled refresh.

The BBM Bureau of Measurement collected seven-day listening diaries from Canadians aged 12 and up over eight weeks in September and October. CRTC station classifications and definitions reflect the period. The share is the percentage of all radio listening time in that population and year devoted to each format. It cannot tell us listener counts or time spent on individual songs. CBC and US stations are grouped across genres.

The province table includes Canada overall and ten provinces (1,276 observations). The separate audience table covers Canada only, with 15 groups including overlapping 18+ totals (1,740 observations). Canada totals come from the source. No province-by-age intersection is estimated. The 13 formats include Dance from 2000 onward. Missing 1999 dance entries stay missing. A published 0.0% is shown as recorded and can reflect rounding. Group totals range from 99.8% to 100.3%. Ties share rank and a tied first place is excluded from quiz questions. Charts use zero baselines and scale within each comparison. Changes use the first and last available shares.

## Expand or customize

1. Edit presets in `scripts/edition.json`. For example, append `["Nova Scotia CBC", "place", "ns", 2004, "cbc"]`. The first entry is the opening example. To add a comparison, append an entry such as `["Talk", "place", "on", 2005, "talk", "bc"]` to `pairs`. Use two different groups with published observations in the same table. Group codes and format keys in the same file map to the original metadata member IDs in numeric order. The rounds setting is bounded by the available provinces. Every published year and format remains available without a preset.
2. Run `python3 scripts/import_radio.py` to rebuild `web/radio.json` from both official ZIPs, or use `--folder /path/to/files` with 22100099-eng.zip and 22100100-eng.zip. Append `--check` to compare without writing. The importer checks the SHA-256 of each uncompressed CSV, dimensions, labels, flags, coverage and totals before replacing the edition. An unexpected source change needs a review before editing the pinned hashes, capture date or coverage assertions. Keep the previous release in Git and review the public coverage notes and tests together with any changed inputs.
3. Run the checks below and inspect the local preview. The normal build uses the committed edition offline. Playwright is a test-only dependency.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

4. Review the changes and commit source files, tests and the validated edition to main. Push to GitHub. The Pages workflow runs checks and deploys a successful main build. Keep generated dist files out of Git. Verify the public deep links, then follow the [CoolCode lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) to synchronize catalogue, guide, unscheduled-source review and operational records. Keep the final navigation pass after all page generators.

## Privacy

The browser loads public static assets, a shared CoolCode visit counter and both archived tables. Selections live in the URL fragment and are included in copied links. Quiz choices, scores, generated tuning clicks and CSV creation stay in the tab and are discarded on reload. No microphone, external audio, account or local storage is used. Following a publisher link fetches that site.
