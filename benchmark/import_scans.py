"""Export only the initial transcripts of public inputs. Run scans_local.ps1 first."""
from pathlib import Path
from hashlib import sha256
import json
from score import ROOT, load

work = ROOT / 'ovis-raw/library'
html = (work/'batch/index.html').read_text(encoding='utf8')
pages = json.loads(html.split('const batch=',1)[1].split(', $=id=>document.getElementById',1)[0])
batch = {p['name']:p for p in pages}
results = {}
for key,source in load('scans/sources').items():
    if source.get('holdout'):
        continue
    results[key] = {}
    for ext,mode in [('png','document'),('jpg','page')]:
        name = key if ext == 'png' else key+'-full'
        raw = (ROOT/'scans'/f'{key}.{ext}').read_bytes()
        if raw != (work/f'{name}.{ext}').read_bytes():
            raise ValueError('Changed input '+name)
        plain = work/'plain'/(name+'-plain_ocr')
        record = json.loads(plain.with_suffix('.json').read_text(encoding='utf8'))
        if record['limit_reached'] or batch[name]['limited']:
            raise ValueError('Truncated '+name)
        def lines(text):
            return [s for s in text.splitlines() if s.strip()]
        results[key][mode] = dict(sha256=sha256(raw).hexdigest(),
            desk=lines(batch[name]['proof']),ovis=lines(plain.with_suffix('.txt').read_text(encoding='utf8')))
        if not results[key][mode]['desk'] or not results[key][mode]['ovis']:
            raise ValueError('Empty '+name)
timing = json.loads((work/'timing.json').read_text(encoding='utf-8-sig'))
for filename,data in [('local',results),('timing',timing)]:
    (ROOT/'scans'/f'{filename}.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
