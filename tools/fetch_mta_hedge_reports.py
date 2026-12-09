"""Download and parse MTA's monthly "Fuel Hedge Program" reports (Nov 2020 - Apr 2025).

The open-data hedge export in raw/ only starts in March 2025. MTA posts the same
table (gallons hedged, % hedged, weighted average hedge price, budget forecast)
with each monthly board book; this script pulls those reports from mta.info and
stacks them into one tidy CSV that the notebook can read as raw input.

Usage (from the repo root):
    .venv\\Scripts\\python.exe tools\\fetch_mta_hedge_reports.py           # download + parse + validate
    .venv\\Scripts\\python.exe tools\\fetch_mta_hedge_reports.py --offline # parse files already in raw/
"""
from __future__ import annotations

import argparse
import re
import sys
import time
import shutil
import subprocess
from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "raw" / "mta_hedge_reports"
OUT_CSV = OUT_DIR / "mta_hedge_reports_2020_2025.csv"
URL = "https://www.mta.info/document/{}"
# mta.info's CDN answers 403 to Python's urllib (and to custom User-Agents) but serves
# plain curl, so downloads go through the curl that ships with Windows 10+/Git Bash.

# doc id -> board-meeting label the report was posted under on mta.info
DOCS = {
    # xlsx
    26751: "Nov2020", 26721: "Dec2020", 33681: "Feb2021", 42426: "May2021",
    43886: "Jun2021", 51956: "Jul2021", 58566: "Sep2021", 76616: "Jan2022",
    109251: "Mar2023", 111666: "Apr2023", 127596: "Nov2023", 151906: "Sep2024",
    154886: "Oct2024", 160331: "Dec2024", 163061: "Jan2025", 164741: "Feb2025",
    167011: "Mar2025", 170436: "Apr2025",
    # pdf
    64016: "Oct2021", 68116: "Nov2021", 71966: "Dec2021", 79031: "Feb2022",
    85486: "Mar2022", 87451: "Apr2022", 89561: "May2022", 91306: "Jun2022",
    94991: "Aug2022", 98116: "Sep2022", 100226: "Oct2022", 102636: "Nov2022",
    104726: "Dec2022", 105816: "Jan2023", 107476: "Mar2023", 121006: "Aug2023",
    124151: "Oct2023", 131711: "Jan2024", 133376: "Feb2024", 135361: "Mar2024",
    138301: "Apr2024", 140416: "May2024", 143396: "Jun2024", 146981: "Jul2024",
}
LABEL_NOTES = {163061: "mta.info labels this 'January 2024'; content is the Jan 2025 report"}

MONTHS = {m: i for i, m in enumerate(
    ["january", "february", "march", "april", "may", "june", "july", "august",
     "september", "october", "november", "december"], start=1)}


# ---------------------------------------------------------------- download
def existing_file(doc_id: int) -> Path | None:
    for ext in ("xlsx", "pdf"):
        p = OUT_DIR / f"{doc_id}.{ext}"
        if p.exists() and p.stat().st_size > 0:
            return p
    return None


def download(doc_id: int) -> tuple[Path | None, str]:
    p = existing_file(doc_id)
    if p:
        return p, "present"
    curl = shutil.which("curl") or shutil.which("curl.exe")
    if not curl:
        return None, "failed: curl not found"
    last = ""
    for attempt in range(4):
        r = subprocess.run([curl, "-s", "-L", "-m", "90", "--fail", URL.format(doc_id)],
                           capture_output=True)
        if r.returncode == 0 and r.stdout:
            data = r.stdout
            break
        last = f"curl exit {r.returncode}"
        time.sleep(2 ** attempt)
    else:
        return None, f"failed: {last}"
    if data[:2] == b"PK":
        ext = "xlsx"
    elif data[:4] == b"%PDF":
        ext = "pdf"
    else:
        return None, f"failed: unexpected content {data[:40]!r}"
    p = OUT_DIR / f"{doc_id}.{ext}"
    p.write_bytes(data)
    time.sleep(0.5)
    return p, "downloaded"


# ---------------------------------------------------------------- parsing
def _num(x):
    if x is None:
        return None
    if isinstance(x, (int, float)):
        return float(x)
    s = str(x).replace(",", "").replace("$", "").replace("%", "").strip()
    if s in ("", "-"):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def _forecast_basis(header: str) -> str | None:
    m = re.search(r"(20\d\d)", header or "")
    return m.group(1) if m else None


def parse_xlsx(path: Path) -> tuple[list[dict], dict]:
    import openpyxl
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    ws = wb.worksheets[0]
    rows = [list(r) for r in ws.iter_rows(values_only=True)]
    hi = next(i for i, r in enumerate(rows)
              if r and isinstance(r[0], str) and r[0].strip().lower().startswith("date"))
    header = [str(h).strip() if h is not None else "" for h in rows[hi]]
    fc_cols = [j for j in range(4, len(header)) if header[j]]
    fc_col = fc_cols[-1] if fc_cols else None
    out = []
    for r in rows[hi + 1:]:
        if not r or r[0] is None:
            continue
        d = r[0]
        if isinstance(d, (int, float)):
            d = datetime(1899, 12, 30) + timedelta(days=float(d))
        if not isinstance(d, datetime):
            continue
        out.append({
            "fuel_month": pd.Timestamp(d.year, d.month, 1),
            "gallons_hedged": _num(r[1]),
            "pct_hedged": _num(r[2]),
            "avg_hedge_price": _num(r[3]),
            "forecast_price": _num(r[fc_col]) if fc_col is not None and fc_col < len(r) else None,
        })
    fh = header[fc_col] if fc_col is not None else None
    meta = {"as_of_date": None, "forecast_header": fh, "forecast_basis": _forecast_basis(fh)}
    return out, meta


# A table row: optional "Month-YY" label, gallons (pdfplumber sometimes splits it,
# e.g. "2 ,854,250" or "8 58,586"), integer percent (must not take a decimal, or the
# greedy gallons group swallows it), price, then 1-2 forecast prices.
ROW_RE = re.compile(
    r"^(?P<label>[A-Za-z]+\s*-\s*\d{2,4})?\s*"
    r"(?P<gal>[\d, ]*\d)\s+(?P<pct>\d{1,3})%?\s+\$?(?P<price>\d+\.\d{2})"
    r"(?P<rest>(?:\s+\$?\d+\.\d{2})*)\s*$")
YEAR_HDR_RE = re.compile(r"(20\d\d)\s+((?:Adopted|Final|Proposed|November|July|February|Mid)[A-Za-z\- ]*?Budget)")
LABEL_RE = re.compile(r"([A-Za-z]+)\s*-?\s*(\d{2,4})")


def _label_month(label: str):
    m = LABEL_RE.search(label or "")
    if not m:
        return None
    mon = MONTHS.get(m.group(1).lower()) or next(
        (v for k, v in MONTHS.items() if k.startswith(m.group(1).lower()[:3])), None)
    if not mon:
        return None
    y = int(m.group(2))
    y = y + 2000 if y < 100 else y
    return pd.Timestamp(y, mon, 1)


def parse_pdf(path: Path) -> tuple[list[dict], dict]:
    import pdfplumber
    with pdfplumber.open(path) as pdf:
        text = "\n".join((pg.extract_text() or "") for pg in pdf.pages)
    as_of = None
    m = re.search(r"as of\s+([A-Za-z]+\s+\d{1,2},\s*\d{4})", text, re.I)
    if m:
        as_of = pd.to_datetime(m.group(1), errors="coerce")
    raw, header_lines = [], []
    for line in text.splitlines():
        rm = ROW_RE.match(line.strip())
        if not rm:
            if not raw:
                header_lines.append(line.strip())
            continue
        gal = rm.group("gal").replace(",", "").replace(" ", "")
        rest = [float(x.replace("$", "")) for x in rm.group("rest").split()]
        raw.append({"label": rm.group("label"), "gal": float(gal),
                    "pct": float(rm.group("pct")), "price": float(rm.group("price")),
                    "fc": rest[-1] if rest else None, "n_fc": len(rest)})
    header = " ".join(header_lines)
    found = YEAR_HDR_RE.findall(header)
    years = [y for y, _ in found]
    first = next((i for i, r in enumerate(raw) if _label_month(r["label"])), None)
    if first is None:
        raise ValueError(f"{path.name}: no month label found")
    start = _label_month(raw[first]["label"]) - pd.DateOffset(months=first)
    out, mismatches = [], 0
    for i, r in enumerate(raw):
        fm = start + pd.DateOffset(months=i)
        lm = _label_month(r["label"])
        if lm is not None and lm != fm:
            mismatches += 1
        out.append({"fuel_month": fm, "gallons_hedged": r["gal"], "pct_hedged": r["pct"],
                    "avg_hedge_price": r["price"], "forecast_price": r["fc"],
                    "_label_missing": lm is None})
    assert mismatches == 0, f"{path.name}: {mismatches} month labels out of sequence"
    meta = {"as_of_date": as_of,
            "forecast_header": " ".join(found[-1]) + " forecast" if found else None,
            "forecast_basis": years[-1] if years else None}
    return out, meta


def parse_all() -> pd.DataFrame:
    frames = []
    for doc_id, label in DOCS.items():
        p = existing_file(doc_id)
        if p is None:
            continue
        ftype = p.suffix[1:]
        rows, meta = (parse_xlsx if ftype == "xlsx" else parse_pdf)(p)
        df = pd.DataFrame(rows)
        if df.empty:
            continue
        df.insert(0, "doc_id", doc_id)
        df.insert(1, "source_url", URL.format(doc_id))
        df.insert(2, "file_type", ftype)
        df.insert(3, "meeting_label", label)
        df.insert(4, "report_month", df["fuel_month"].min())
        df.insert(5, "as_of_date", meta["as_of_date"])
        df["forecast_header"] = meta["forecast_header"]
        df["forecast_basis"] = meta["forecast_basis"]
        df["precision"] = "exact" if ftype == "xlsx" else "rounded"
        df["label_note"] = LABEL_NOTES.get(doc_id)
        frames.append(df)
    out = pd.concat(frames, ignore_index=True)
    if "_label_missing" in out:
        out["month_label_inferred"] = out.pop("_label_missing").fillna(False).astype(bool)
    return out.sort_values(["report_month", "doc_id", "fuel_month"]).reset_index(drop=True)


# ---------------------------------------------------------------- validation
OPEN_DATA = ROOT / "raw" / "MTA_Fuel_Hedging_20261113 (1).xlsx"   # data.ny.gov dips-jfpb export


def validate(df: pd.DataFrame) -> None:
    print("\n== rows per report ==")
    bad = []
    for doc_id, g in df.groupby("doc_id", sort=False):
        months = pd.DatetimeIndex(g["fuel_month"]).sort_values()
        expect = pd.date_range(months[0], periods=len(months), freq="MS")
        consecutive = months.equals(expect)
        if len(g) != 23 or not consecutive:
            bad.append(doc_id)
        print(f"{doc_id:>7} {g.meeting_label.iat[0]:<8} report {g.report_month.iat[0]:%Y-%m} "
              f"rows {len(g):>2} fuel {months[0]:%Y-%m}..{months[-1]:%Y-%m} "
              f"{'ok' if consecutive else 'GAP'}")
    print("reports not 23 consecutive months:", bad or "none")

    print("\n== anomalies (kept, not fixed) ==")
    flags = df[(df.avg_hedge_price < 1.0) | (df.pct_hedged <= 0) | (df.gallons_hedged <= 0)]
    print(flags[["doc_id", "fuel_month", "gallons_hedged", "pct_hedged", "avg_hedge_price"]]
          .to_string(index=False) if len(flags) else "none")
    dup = df.groupby("report_month").doc_id.nunique().loc[lambda s: s > 1]
    print("report months with more than one report:", dict(dup) or "none")

    if not OPEN_DATA.exists():
        print("open-data export not found; skipping cross-check")
        return
    od = pd.read_excel(OPEN_DATA)
    od.columns = ["fuel_month", "gallons_hedged", "pct_hedged", "avg_hedge_price",
                  "forecast_price", "posted_date"]
    print("\n== cross-check vs open data (dips-jfpb) ==")
    for doc_id in (167011, 170436):
        r = df[df.doc_id == doc_id].copy()
        if r.empty:
            continue
        rm = r.report_month.iat[0]
        # the open data is keyed by Posted Date; find the posting whose first fuel month = report_month
        firsts = od.groupby("posted_date").fuel_month.min()
        posted = firsts[firsts == rm].index
        if len(posted) == 0:
            print(f"{doc_id}: no open-data posting starts at {rm:%Y-%m}")
            continue
        o = od[od.posted_date == posted[0]]
        m = r.merge(o, on="fuel_month", suffixes=("", "_od"))
        g_ok = ((m.gallons_hedged - m.gallons_hedged_od).abs() <= 1).mean()  # open data truncates
        p_ok = (np.floor(m.pct_hedged + 1e-9) == m.pct_hedged_od).mean()  # open data truncates %
        pr_ok = ((m.avg_hedge_price - m.avg_hedge_price_od).abs() < 0.0051).mean()
        f_ok = ((m.forecast_price - m.forecast_price_od).abs() < 0.0051).mean()
        print(f"{doc_id} report {rm:%Y-%m} <-> posted {posted[0]:%Y-%m-%d}: {len(m)}/{len(r)} months matched; "
              f"gallons {g_ok:.0%} (within 1 gal), pct {p_ok:.0%} (truncated), price {pr_ok:.0%}, forecast {f_ok:.0%} (to the cent)")
        diff = m[((m.gallons_hedged - m.gallons_hedged_od).abs() > 1) | (np.floor(m.pct_hedged + 1e-9) != m.pct_hedged_od)
                 | ((m.avg_hedge_price - m.avg_hedge_price_od).abs() >= 0.0051)]
        if len(diff):
            print(diff[["fuel_month", "gallons_hedged", "gallons_hedged_od", "pct_hedged", "pct_hedged_od",
                        "avg_hedge_price", "avg_hedge_price_od"]].to_string(index=False))


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true", help="skip downloads")
    a = ap.parse_args(argv)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    if not a.offline:
        failed = []
        for doc_id in DOCS:
            p, status = download(doc_id)
            print(f"{doc_id:>7} {DOCS[doc_id]:<8} {status} {p.name if p else ''}")
            if p is None:
                failed.append(doc_id)
        if failed:
            print("FAILED downloads:", failed)
    df = parse_all()
    df.to_csv(OUT_CSV, index=False, date_format="%Y-%m-%d")
    print(f"wrote {OUT_CSV.relative_to(ROOT)}: {len(df)} rows from {df.doc_id.nunique()} reports")
    validate(df)
    return df


if __name__ == "__main__":
    main()
