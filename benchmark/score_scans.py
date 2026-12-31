"""Count character and line errors only on transcribed excerpts, never on full pages."""
from hashlib import sha256
from score import ROOT, load, measure

def report():
    sources, ref, web, ndl, local, previous = (load('scans/'+k) for k in
        ('sources','reference','browser','ndl','local','previous'))
    assert sources.keys() == ref.keys() == web.keys()
    fusion = load('scans/fusion')
    assert set(fusion)=={k for k,v in sources.items() if v['lang'] in ('pl','lt')}
    counts = {}
    for key, source in sources.items():
        def digest(ext):
            return sha256((ROOT/'scans'/f'{key}.{ext}').read_bytes()).hexdigest()
        assert digest('jpg') == source['sha256']
        rows = ref[key]
        held = source.get('holdout',False)
        assert len(rows) == (4 if held else 6) and web[key]['page']
        outputs = {k:web[key][k] for k in ['document','press']}
        if key in fusion:
            assert fusion[key]['page'] and fusion[key]['document']
            outputs['fusion']=fusion[key]['document']
        if key in previous:
            outputs['previous'] = previous[key]
        if key in ndl:
            outputs['ndl'] = ndl[key]['document']
        if 'english' in web[key]:
            outputs['english'] = web[key]['english']
        if not held:
            for mode,ext in [('document','png'),('page','jpg')]:
                assert digest(ext) == local[key][mode]['sha256']
            for k in ['desk','ovis']:
                outputs[k] = local[key]['document'][k]
        def pairs(lines):
            return [(line,None) for line in lines]
        for engine,lines in outputs.items():
            n,e,a,b,m,_ = measure(pairs(rows),pairs(lines))
            print(f'{key} {engine:9} {e}/{n}  {1-e/n:.2%}  ordered lines {m//2}/{a}+{b}')
            group = 'holdout' if held else source['lang']
            total = counts.setdefault((group,engine),[0,0,0,0])
            for i,x in enumerate([n,e,m,a+b]):
                total[i] += x
    for k,(n,e,m,t) in counts.items():
        print(*k, f'{e}/{n}  {1-e/n:.2%}  ordered F1 {m/t:.2%}')
    return counts

if __name__=='__main__':
    report()
