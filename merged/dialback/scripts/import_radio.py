"""Check both archived tables before replacing the static edition."""
import argparse
import csv
from collections import defaultdict
from hashlib import sha256
from io import BytesIO, StringIO
import json
from pathlib import Path
from urllib.request import Request, urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "web/radio.json"
CONFIG = Path(__file__).with_name("edition.json")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def parse_table(mode, config, formats, archive):
    number = config['id']
    with ZipFile(BytesIO(archive)) as zf:
        raw = zf.read(number + ".csv")
        require(sha256(raw).hexdigest() == config["sha256"], "Unexpected source CSV " + number)
        meta = list(csv.reader(StringIO(zf.read(number + "_MetaData.csv").decode("utf-8-sig"))))
    require(meta[1][1] == number and meta[1][5].startswith("ARCHIVED"), "Wrong edition")
    column = "GEO" if mode == "place" else "Audience characteristics"
    dim = "1" if mode == "place" else "3"

    def members(dimension, keys):
        names = {int(row[3]): row[1] for row in meta if len(row) == 8 and row[0] == dimension}
        require(set(names) == set(range(1, len(keys) + 1)), "Changed members")
        return {key: names[i] for i, key in enumerate(keys, 1)}

    groups = members(dim, config['groups'])
    labels = members("2", formats)
    by_group = {v: k for k, v in groups.items()}
    by_name = {v: k for k, v in labels.items()}
    sums = defaultdict(dict)
    rows = []
    for line, r in enumerate(csv.DictReader(StringIO(raw.decode('utf-8-sig'))), 2):
        year, group, fmt = int(r['REF_DATE']), by_group[r[column]], by_name[r["Radio station format"]]
        require(mode == "place" or r["GEO"] == "Canada", "National audiences only")
        require(r['UOM'] == "Percent" and r['DECIMALS'] == "1", "Unexpected units")
        require(not (r['STATUS'] or r['SYMBOL'] or r['TERMINATED']), "Review flagged value")
        value = float(r["VALUE"])
        require(0 <= value <= 100 and fmt not in sums[group, year], "Invalid or duplicate share")
        sums[group, year][fmt] = value
        rows.append([year, group, fmt, value, r["VECTOR"], r["COORDINATE"], line])
    for group in groups:
        for year in range(1999, 2008):
            shares = sums[group, year]
            require(set(shares) == set(labels) - ({"dance"} if year == 1999 else set()), "Missing format")
            require(abs(sum(shares.values()) - 100) < .4, "Shares outside rounding range")
    require(len(sums) == len(groups)*9, "Unexpected year")
    return dict(number=number, title=meta[1][0], groups=groups, labels=labels, rows=rows)


def extract(folder=None):
    config = json.loads(CONFIG.read_text())
    tables = {}
    for mode, source in config.pop("tables").items():
        name = source["id"] + "-eng.zip"
        url = "https://www150.statcan.gc.ca/n1/tbl/csv/" + name
        if folder:
            raw = (folder / name).read_bytes()
        else:
            request = Request(url, headers={"User-Agent": "CoolCode Dial Back (https://coolcode.ca/dialback/)"})
            with urlopen(request, timeout=60) as response:
                raw = response.read()
        tables[mode] = parse_table(mode, source, config["formats"], raw) | {"zip": url}
    require(tables['place']['labels'] == tables['audience']['labels'], "Inconsistent formats")
    for label, mode, group, year, fmt in config["presets"]:
        require(label and any(row[:3] == [year, group, fmt] for row in tables[mode]["rows"]), "Missing preset")
    for label, mode, group, year, fmt, vs in config["pairs"]:
        require(label and group != vs, "Comparison needs two different groups")
        for key in (group, vs):
            require(any(row[:3] == [year, key, fmt] for row in tables[mode]["rows"]), "Missing comparison")
    return json.dumps({**config, "tables": tables}, ensure_ascii=False, separators=(',', ':')) + '\n'


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--folder', type=Path, help="Directory with both original ZIPs")
    parser.add_argument('--check', action="store_true", help="Compare against the committed edition")
    options = parser.parse_args()
    data = extract(options.folder)
    if options.check:
        require(data == OUTPUT.read_text(), "Snapshot mismatch")
    else:
        temporary = OUTPUT.with_suffix(".tmp")
        temporary.write_text(data)
        temporary.replace(OUTPUT)
