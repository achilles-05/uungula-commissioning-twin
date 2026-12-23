"""Build data/murra_warra.json from AEMO's public dispatch SCADA archive.

Usage: python tools/prepare_data.py [cache_dir]

Downloads DISPATCH_UNIT_SCADA (5 minute MW per unit) from the MMSDM archive on
nemweb.com.au, keeps the two Murra Warra units, and writes one row per day.
This is the same table that the NEMOSIS package reads. Reading the archive
directly avoids storing the other units, so only pandas is needed.

MUWAWF2 = Murra Warra II (38 GE turbines, 209 MW), the farm being checked.
MUWAWF1 = Murra Warra I, next door and already running, used as the wind reference.
"""
import csv, io, json, sys, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
CACHE = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "data" / "cache"
URL = ("https://nemweb.com.au/Data_Archive/Wholesale_Electricity/MMSDM/{y}/MMSDM_{y}_{m:02d}/"
       "MMSDM_Historical_Data_SQLLoader/DATA/PUBLIC_DVD_DISPATCH_UNIT_SCADA_{y}{m:02d}010000.zip")
MONTHS = [(2021, m) for m in range(8, 13)] + [(2022, m) for m in range(1, 13)]
UNITS = {"MUWAWF1", "MUWAWF2"}
MW1, MW2 = 225.7, 209.0


def fetch(ym):
    y, m = ym
    out = CACHE / f"scada_{y}{m:02d}.csv"
    if out.exists():
        return out
    req = urllib.request.Request(URL.format(y=y, m=m), headers={"User-Agent": "Mozilla/5.0"})
    z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(req, timeout=120).read()))
    rows, head = [], None
    with z.open(z.namelist()[0]) as fh:
        for r in csv.reader(io.TextIOWrapper(fh, "utf8")):
            if r[0] == "I":
                head = r
            elif r[0] == "D" and r[head.index("DUID")] in UNITS:
                rows.append([r[head.index(c)] for c in ("SETTLEMENTDATE", "DUID", "SCADAVALUE")])
    with open(out, "w", newline="") as fh:
        csv.writer(fh).writerows(rows)
    return out


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(4) as ex:
        files = list(ex.map(fetch, MONTHS))
    d = pd.concat([pd.read_csv(f, names=["t", "u", "mw"]) for f in files]).drop_duplicates(["t", "u"])
    d["t"] = pd.to_datetime(d.t)
    p = d.pivot(index="t", columns="u", values="mw").clip(lower=0)
    half = p.resample("30min", closed="right", label="left").mean()
    day = half.resample("D").agg(["max", "mean"])
    days = day.loc["2022-02-15":"2022-12-31"]
    rows = [[t.strftime("%Y-%m-%d"), round(r[("MUWAWF2", "max")], 1), round(r[("MUWAWF2", "mean")], 2),
             round(r[("MUWAWF1", "mean")] / MW1, 4)] for t, r in days.iterrows()]
    ref = half["MUWAWF1"].loc["2021-08-15":"2022-01-15"] / MW1
    refmax = ref.resample("D").max()
    text = json.dumps({
        "source": "AEMO MMSDM archive, table DISPATCH_UNIT_SCADA, units MUWAWF1 and MUWAWF2",
        "columns": ["date", "mw2_max_30min_mw", "mw2_mean_mw", "mw1_capacity_factor"],
        "reference": {"period": "2021-08-15 to 2022-01-15", "unit": "MUWAWF1",
                      "mean_cf": round(float(ref.mean()), 4),
                      "share_days_over_85pct": round(float((refmax >= 0.85).mean()), 3)},
        "missing_days": int(days.isna().any(axis=1).sum()),
        "rows": rows}, separators=(",", ":"))
    (ROOT / "data" / "murra_warra.json").write_text(text)
    (ROOT / "data" / "murra_warra.js").write_text(
        "/* Generated from murra_warra.json so the page also works when opened from disk. */\n"
        "window.MURRA_DATA=" + text + ";\n")
    print(len(rows), "days", rows[0], rows[-1], float(ref.mean()), float((refmax >= .85).mean()))


if __name__ == "__main__":
    main()
