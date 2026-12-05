"""Fix rows of the activity table.

    python activity_tables/update_table.py [path/to/table.csv]

Without a path it updates activity_tables/2024_compendium_exercise_recommendations.csv
in place. Running it again changes nothing.

`ROW_FIXES` lists every hand fix, by Compendium code, with the reason. Suggestions use only the
Compendium's own columns (major_heading, activity_code, met_value, activity_description) and the
team's columns; columns added earlier for grouping (`family`, `type`) are taken out.
"""
import csv
import sys
from pathlib import Path

DEFAULT_CSV = Path(__file__).resolve().parent / "2024_compendium_exercise_recommendations.csv"

# Columns this script used to add; dropped from the table when it runs.
DROPPED = ("family", "type")

# ---------------------------------------------------------------- row fixes

NOT_EXERCISE = "not something to coach as exercise"
ROW_FIXES = {
    # Daily living, chores and riding as a passenger: exercise_rec 1 -> 0.
    **{code: ({"exercise_rec": "0"}, NOT_EXERCISE) for code in [
        "17140", "17142",          # using crutches
        "17145",                   # using a medical knee scooter
        "17105",                   # pushing a wheelchair
        "18012",                   # power boating, passenger
        "19006",                   # dog sledding, passenger
        "19202",                   # snowmobiling, passenger
        "15408",                   # horse cart, driving, standing or sitting
        "02135",                   # whirlpool, sitting
        "19011",                   # ice fishing
        "17016", "17018", "17019", # carrying loads (suitcase, boxes, furniture, feed)
        "17021",                   # carrying a child, slow walking
        "17025", "17026", "17027", "17028", "17029", "17030",  # carrying loads upstairs
        "17031",                   # loading or unloading a car
        "17076",                   # hauling water on the head
    ]},
    # Rows with no place marked, so they could never be suggested.
    **{code: ({"loc_outside": "1"}, "done outside") for code in [
        "01070",                   # unicycling
        "01080", "01084", "01088", # e-bike
    ]},
    **{code: ({"loc_gym": "1"}, "a gym machine") for code in [
        "18114",                   # rowing ergometer on slides
        "19045", "19046", "19047", "19048",  # skating treadmill
    ]},
    **{code: ({"at_home": "1"}, "played at home") for code in [
        "22200", "22240", "22280", "22320", "22360",  # active video games, VR fitness
    ]},
    # Running at a set pace, uphill, downhill or with a stroller can't be done at home
    # (it stays at the gym, on a treadmill, and outside). Jogging in place, on a
    # mini-trampoline and running up stairs stay at home.
    **{code: ({"at_home": "0"}, "needs a track, road or treadmill") for code in [
        "12010", "12020", "12026", "12028", "12029", "12030", "12045", "12050", "12060",
        "12070", "12080", "12090", "12100", "12110", "12115", "12120", "12130", "12132",
        "12134", "12135", "12145", "12150", "12255", "12260", "12265", "12325", "12335",
        "12337", "12339", "12341", "12343", "12345", "12350", "12352", "12353", "12355",
        "12358", "12361", "12508", "12510", "12512", "12514", "12555", "12560", "12565",
        "12585", "12588", "12593", "12595", "12620",
    ]},
}

# ---------------------------------------------------------------- main


def update(path=DEFAULT_CSV):
    path = Path(path)
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        columns = [c for c in reader.fieldnames if c not in DROPPED]
        rows = list(reader)

    by_code = {r["activity_code"].zfill(5): r for r in rows}
    unknown = sorted(set(ROW_FIXES) - set(by_code))
    if unknown:
        raise SystemExit(f"{path.name}: no row with code(s) {', '.join(unknown)}")

    changed = 0
    for code, (fix, _reason) in ROW_FIXES.items():
        row = by_code[code]
        for column, value in fix.items():
            if row[column] != value:
                row[column] = value
                changed += 1

    with open(path, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=columns, lineterminator="\n")
        writer.writeheader()
        writer.writerows({c: r[c] for c in columns} for r in rows)
    return changed


if __name__ == "__main__":
    n = update(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_CSV)
    print(f"{n} value(s) fixed.")
