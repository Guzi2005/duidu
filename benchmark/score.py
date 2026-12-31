"""Recompute all totals offline. No OCR models or Python packages needed."""
from pathlib import Path
import json

ROOT = Path(__file__).parent
def load(key):
    return json.loads((ROOT/f"{key}.json").read_text(encoding="utf8"))

def distance(a, b, penalty):
    prev = list(range(len(b)+1))
    for i, x in enumerate(a, 1):
        curr = [i]
        for j, y in enumerate(b, 1):
            curr.append(min(prev[j]+1, curr[-1]+1, prev[j-1]+(0 if x == y else penalty)))
        prev = curr
    return prev[-1]

def iou(a,b):
    def area(v):
        return max(0,v[2]-v[0])*max(0,v[3]-v[1])
    intersection = area([max(a[0],b[0]),max(a[1],b[1]),min(a[2],b[2]),min(a[3],b[3])])
    return intersection / (area(a)+area(b)-intersection)

def measure(reference, output):
    def lines(rows):
        return [''.join(s.split()) for s,_ in rows if s.strip()]
    a,b = lines(reference),lines(output)
    text = ''.join(a)
    edits = distance(text,''.join(b),1)
    total = len(a)+len(b)
    # LCS matched lines, so one line can only earn credit once and in order.
    double_match = total-distance(a,b,2)
    hits = None
    if all(box for _,box in output):
        # Distinct reference lines do not overlap. A predicted box can
        # reach strictly more than 50% IoU with at most one of them.
        hits = sum(any(iou(box,other)>.5 for _,other in output) for _,box in reference)
    return len(text),edits,len(a),len(b),double_match,hits

def report():
    ref = load('reference')
    for key in ('desk','duidu','tesseract','rapid','ovis'):
        data = load(key)
        if data.keys()!=ref.keys():
            raise ValueError(f"{key}: missing or extra pages")
        results = {k:measure(v,data[k]) for k,v in ref.items()}
        for group in ('print','blur','columns','all'):
            cases = [row for k,row in results.items() if group=='all' or k.startswith(group+'-')]
            n,e,r,p,m,h = (sum(col) if None not in col else None for col in zip(*cases))
            boxes = '—' if h is None else f'{h} ({2*h/(r+p):.2%})'
            print(f'{key:10} {group:8} edits {e}/{n} ({1-e/n:.2%})  lines {m//2}/{r}+{p} ({m/(r+p):.2%})  boxes {boxes}')
if __name__=='__main__':
    report()
