"""Run the local Japanese print adapter on the two public fixtures."""
import json
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent / 'local'))
from ndl import recognize

root = Path(sys.argv[1]).resolve()
results = {}
for name in ['ja-horizontal', 'ja-vertical']:
    raw = (here / 'languages' / (name + '.png')).read_bytes()
    page = recognize(root, raw, review=False)['pages'][0]
    results[name] = [row['text'] for row in page['rows']]
    print(name, results[name])
(here / 'languages/ndl.json').write_text(
    json.dumps(results, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
