"""Download EIA's NY Harbor heating oil / ULSD futures prices (NYMEX contracts 1-4) and average them by month.

Source: EIA "NYMEX Futures Prices", series EER_EPD2F_PE{1..4}_Y35NY_DPG ("New York Harbor No. 2 Heating Oil
Future Contract 1..4", dollars per gallon). NYMEX's heating oil contract became the ULSD contract in 2013 and EIA
kept the same series. Contract 1 is the next contract to expire, contract 4 about four months out. EIA stopped
updating these series on April 5, 2024. No free source found gives the 12-month-ahead contracts MTA hedges.

EIA's monthly file has gaps (a few months missing a contract), so this script averages the daily file instead.

Usage (from the repo root):
    .venv\\Scripts\\python.exe tools\\fetch_eia_ho_futures.py            # download + build the CSVs
    .venv\\Scripts\\python.exe tools\\fetch_eia_ho_futures.py --offline  # rebuild from raw/eia_ho_futures/daily.csv

Reading EIA's .xls needs the xlrd package (pip install xlrd); the notebook itself only reads the CSVs.
"""
from __future__ import annotations

import argparse
import io
import urllib.request
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "raw" / "eia_ho_futures"
DAILY_CSV = OUT_DIR / "eia_ny_harbor_ho_ulsd_futures_daily.csv"
MONTHLY_CSV = ROOT / "raw" / "eia_ny_harbor_ho_ulsd_futures_monthly.csv"
URL = "https://www.eia.gov/dnav/pet/hist_xls/EER_EPD2F_PE{}_Y35NY_DPGd.xls"


def download_daily() -> pd.DataFrame:
    out = None
    for i in range(1, 5):
        with urllib.request.urlopen(URL.format(i), timeout=60) as r:
            raw = r.read()
        d = pd.read_excel(io.BytesIO(raw), sheet_name=1, skiprows=2, engine="xlrd")
        d.columns = ["date", f"c{i}"]
        out = d if out is None else out.merge(d, on="date", how="outer")
    return out.sort_values("date").reset_index(drop=True)


def monthly(daily: pd.DataFrame) -> pd.DataFrame:
    m = daily.groupby(daily.date.dt.to_period("M").dt.to_timestamp())[["c1", "c2", "c3", "c4"]].mean().round(4)
    m.index.name = "month"
    # contracts 2 and 4 start in Feb 1994; the last month (Apr 2024) has only 4 trading days, so it is dropped
    return m.loc["1994-02":"2024-03"]


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--offline", action="store_true")
    a = p.parse_args()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    if a.offline:
        daily = pd.read_csv(DAILY_CSV, parse_dates=["date"])
    else:
        daily = download_daily()
        daily.to_csv(DAILY_CSV, index=False, date_format="%Y-%m-%d")
    m = monthly(daily)
    assert not m.isna().any().any(), "a month is missing a contract"
    m.to_csv(MONTHLY_CSV, date_format="%Y-%m-%d")
    print(f"{len(daily)} daily rows -> {len(m)} months ({m.index.min():%b %Y} - {m.index.max():%b %Y}) -> {MONTHLY_CSV}")


if __name__ == "__main__":
    main()
