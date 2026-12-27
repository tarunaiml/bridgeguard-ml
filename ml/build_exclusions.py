"""Overlap guard for review uploads. No labels or training changes."""
from pathlib import Path
import json
import pandas as pd
from features import extract_features_from_dataframe

base = Path(__file__).resolve().parent
lib = base.parent / 'src/lib'
columns = json.loads((lib/'passageCandidates.json').read_text())['features']
frame, _, seconds = extract_features_from_dataframe(pd.read_excel(next((base/'data').glob('*Ponneri*/*.XLSX'))))
assert list(seconds) == list(range(53))
values = frame[columns].to_numpy().tolist()
(lib/'ponneriExclusions.json').write_text(json.dumps(values,separators=(',',':'))+'\n')
