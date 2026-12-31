"""Score the six hand-transcribed regions only. Do not compare full pages with excerpts."""
from hashlib import sha256
from score import ROOT, load, measure

def report():
    sources, reference, raw, ndl = (load('scans/'+k) for k in ('sources','reference','browser','ndl'))
    assert sources.keys() == reference.keys() == raw.keys()
    counts = {}
    for key, source in sources.items():
        assert sha256((ROOT/'scans'/(key+'.jpg')).read_bytes()).hexdigest() == source['sha256']
        rows = reference[key]
        assert len(rows) == 6 and raw[key]['page']
        outputs = {k:raw[key][k] for k in ['document','press']}
        if key in ndl:
            outputs['ndl'] = ndl[key]['document']
        else:
            outputs['english'] = raw[key]['english']
        def pairs(lines):
            return [(line,None) for line in lines]
        for engine,lines in outputs.items():
            n,e,a,b,m,_ = measure(pairs(rows),pairs(lines))
            print(f'{key} {engine:9} {e}/{n}  {1-e/n:.2%}  ordered lines {m//2}/{a}+{b}')
            total = counts.setdefault((source['lang'],engine),[0,0,0,0])
            for i,x in enumerate([n,e,m,a+b]):
                total[i] += x
    for k,(n,e,m,t) in counts.items():
        print(*k, f'{e}/{n}  {1-e/n:.2%}  ordered F1 {m/t:.2%}')
    return counts

if __name__=='__main__':
    report()
