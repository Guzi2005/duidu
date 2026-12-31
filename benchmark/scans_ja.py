"""Run the Japanese print connector on the original spreads and scored regions."""
import json
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent / 'local'))
from ndl import recognize

root = Path(sys.argv[1]).resolve()
results = {}
for key in ['ja12','ja13']:
    results[key] = {}
    for ext,mode in [('png','document'),('jpg','page')]:
        data = (here / 'scans' / (key + '.' + ext)).read_bytes()
        page = recognize(root, data, review='--review' in sys.argv and ext=='png')['pages'][0]
        results[key][mode] = [row['text'] for row in page['rows']]
        print(key, mode, page['note'])
        if ext=='png':
            print(results[key][mode])
(here / 'scans/ndl.json').write_text(
    json.dumps(results, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
