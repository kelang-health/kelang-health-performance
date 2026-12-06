"""Convert the checked HDC aggregate CSV export into the public NCD snapshot."""
import csv
import json
import math
import sys
from pathlib import Path

source = Path(sys.argv[1])
root = Path(__file__).resolve().parent.parent
facilities = json.loads((root / 'src/config/facilities.json').read_text())
areas = sorted(row['facility_code'] for row in facilities if row['active'] and row['area_unit'])
snapshot = {'areaUnits': areas, 'annual': {}, 'monthly': {}}
partial_years = set()

def rows(name):
    with (source / name).open(encoding='utf-8-sig', newline='') as file:
        yield from csv.DictReader(file)

for period, file in [('annual', 'ncd-annual.csv'), ('monthly', 'ncd-incidence-monthly.csv')]:
    for row in rows(file):
        unit = row['facility_code']
        if unit not in {*areas, 'ALL_AREA'}:
            raise ValueError(f'Unexpected unit {unit!r}')
        metric = row['metric']
        year = int(row['fiscal_year'])
        if row['data_status'] == 'year_to_date':
            partial_years.add(year)
        if period == 'monthly' and (year not in (2569, 2570) or row['period'] not in ('10', '11')):
            continue
        points = snapshot[period].setdefault(metric, {}).setdefault(unit, {})
        key = str(year) if period == 'annual' else f"{year}|{row['period']}"
        if key in points:
            raise ValueError(f'Duplicate: {period} {metric} {unit} {key}')
        value = float(row['chart_value']) if row['chart_value'] else None
        if value is not None and (not math.isfinite(value) or value < 0 or
                                  (row['unit'] == 'percent' and value > 100) or
                                  row['data_status'] not in ('complete', 'year_to_date')):
            raise ValueError(f'Invalid chart value: {period} {metric} {unit} {key}')
        points[key] = [value, row['data_status'], row['hdc_date_com_latest'] or None,
                       int(row['units_with_complete_data']), int(row['expected_units']),
                       int(row['denominator_valid_rows']) if row['denominator_valid_rows'] else None]

snapshot['partialFiscalYears'] = sorted(partial_years)
if len(snapshot['annual']) != 18 or len(snapshot['monthly']) != 2:
    raise ValueError('Unexpected NCD metric coverage')
(root / 'data/hdc-ncd-history.json').write_text(
    json.dumps(snapshot, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n', encoding='utf-8')
