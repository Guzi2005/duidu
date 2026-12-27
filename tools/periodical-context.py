"""Generate counts from a local ECPO zip and the segmented Shenbao CSV.

python tools/periodical-context.py ecpo.zip foundation_sb_section_seg.csv
Only statistics from texts in the two CC BY 4.0 datasets are distributed.
"""
import csv
from collections import Counter
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET
from zipfile import ZipFile

def record(counts, text):
    # Neither fold boundaries nor missing characters should create new words.
    for run in re.findall(r"[\u3400-\u4dbf\u4e00-\u9fff\U00020000-\U0002ffff]+", text):
        for n in (2, 3):
            counts.update(run[i:i+n] for i in range(len(run)-n+1))

def build(ecpo, shen):
    jing, shenbao = Counter(), Counter()
    with ZipFile(ecpo) as z:
        rev = z.comment.decode('ascii')
        folds = sorted(s for s in z.namelist() if '/jingbao-textGT/' in s and s.endswith('.xml'))
        for filename in folds:
            for para in ET.fromstring(z.read(filename)).iter('p'):
                text = ''.join(para.itertext())
                record(jing, re.sub(r'[ \t\r\n]+', '', text))
    with open(shen, encoding='utf-8-sig', newline='') as f:
        rows = list(csv.DictReader(f, delimiter=';'))
        kept = {row['DocId']: row['text_seg'] for row in rows if row['text_seg'].strip()}
        for text in kept.values():
            record(shenbao, text)
    pairs = {k:[jing[k],shenbao[k]] for k in sorted(jing.keys() | shenbao.keys())
             if jing[k]+shenbao[k] >= (3 if len(k)==2 else 2)}
    return dict(license='https://creativecommons.org/licenses/by/4.0/',
                changes='按段统计连续二、三字用例，筛去低频组合。仅供人工校读。',
                sources=[dict(author='Heidelberg University, Early Chinese Periodicals Online (ECPO)',
                              title='晶報 Jing bao · text ground truth', folds=len(folds),
                              url='https://github.com/hcts-hra/ecpo-data/tree/'+rev+'/jingbao-textGT'),
                         dict(author='Cécile Armand', title='A Ground-Truth Dataset for Article Separation in Historical Newspapers: A Shenbao corpus centered on 中華教育文化基金會 (1924–1947)',
                              rows=len(rows), used=len(kept), url='https://doi.org/10.5281/zenodo.17952993')],
                counts=pairs)

if __name__ == '__main__':
    data = build(*sys.argv[1:])
    if data['sources'][0]['folds'] != 80 or data['sources'][1]['used'] != 370:
        raise ValueError('Source changed. Check data and attribution before rebuilding.')
    path = Path(__file__).resolve().parents[1] / 'static' / 'periodical-counts.json'
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',',':'))+'\n', encoding='utf-8')
    print(len(data['counts']), path.stat().st_size)
