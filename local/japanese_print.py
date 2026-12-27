"""Fit vertical metal type to the scan. Keep ruby and comparison readings separate."""
from pathlib import Path
import json
import re
import subprocess
import sys
import numpy as np
from PIL import Image

HAN = re.compile(r'[一-鿿豈-﫿々〆〇𠀀-𲎯]+')
END = set('。、「」』．，、,.､｡')
KANA = re.compile(r'[ぁ-ゖァ-ヺーゝゞヽヾ゛゜]+')

def u16(s):
    return len(s.encode('utf-16-le')) // 2


def line_cells(gray, row, typical):
    x,y,u,v = row['box']
    text = row['text']
    n = len(text)
    w,h = u-x,v-y
    if n<2 or h<1.7*w or min(w,h)<8 or n>300:
        return
    # A punctuation stop often ends high inside its final square.
    pitch = h / (n - (.46 if text[-1] in '。、，．.' else 0))
    if pitch < 7 or not .43 < pitch/w < 2.2:
        return
    if typical and .83 < pitch/typical < 1.17:
        pitch = typical
    col = gray[y:v,x:u]
    lo,hi=np.percentile(col,[6,86])
    if hi-lo<24:
        return
    threshold = min(hi-28,lo*.42+hi*.58)
    ink = col < threshold
    # The line detector can include the ruby at the right edge. Choose the
    # densest body-width band with a small penalty for cutting through ink.
    em = min(w,max(7,round(pitch)))
    density = ink.mean(axis=0)
    band = np.convolve(density,np.ones(em),'valid')
    sides = density[:len(band)] + density[em-1:]
    left = x+int(np.argmax(band-1.5*sides))
    right = left+em
    if w < .85*pitch:
        left=max(0,round((u+x-pitch)/2))
        right=min(gray.shape[1],round((u+x+pitch)/2))
    Y=max(0,round(y-.24*pitch))
    V=min(gray.shape[0],round(v+(.74 if text[-1] in END else .22)*pitch))
    profile=(gray[Y:V,left:right]<threshold).mean(axis=1)
    cuts=np.convolve(profile,np.ones(3)/3,'same')
    high=round(v-Y + (.46*pitch if text[-1] in '。、，．.' else 0))
    origin=y-Y
    # Dynamic programming over gutters. Keep a full slot for small marks,
    # allow an occasional indentation, and make cuts through ink expensive.
    cells=[]
    cost=None
    for j in range(n+1):
        expected=origin+(high-origin)*j/n
        radius=pitch*(.24 if j in (0,n) else min(2,.45+abs((high-origin)/pitch-n)))
        a=max(0,round(expected-radius))
        b=min(len(profile),round(expected+radius)+1)
        positions=np.arange(a,b)
        if not len(positions):
            return
        base=cuts[positions]*8+.19*((positions-expected)/pitch)**2
        if cost is None:
            cost=base;prev=None
        else:
            gap=(positions[:,None]-last[None,:])/pitch
            target=.75 if text[j-1].isspace() else 1
            penalty=(gap-target)**2*3.6
            penalty[gap<.45]=1e8
            matrix=cost[None,:]+penalty
            prev=np.argmin(matrix,axis=1)
            cost=base+matrix[np.arange(len(positions)),prev]
        cells.append((positions,prev))
        last=positions
    k=int(cost.argmin())
    if cost[k]>=1e8:return
    limits=[]
    for positions,prev in cells[::-1]:
        limits.append(int(positions[k])+Y)
        if prev is not None:k=prev[k]
    limits.reverse()
    # Track column slant by fitting local gutters over seven glyphs.
    row['cells']=[]
    for j,(a,b) in enumerate(zip(limits,limits[1:])):
        l,r=int(left),int(right)
        if n>=6 and .72*pitch<=w<=1.8*pitch:
            first=max(0,x-round(.22*pitch))
            end=min(gray.shape[1],u+round(.19*pitch))
            area=gray[limits[max(0,j-3)]:limits[min(n,j+4)],first:end]
            ink=(area<threshold).mean(axis=0)
            width=round(pitch)
            if len(ink)>width:
                density=np.convolve(ink,np.ones(width),'valid')
                edges=ink[:len(density)]+ink[width-1:]
                score=density-2*edges-.16*np.abs((np.arange(len(density))+first-left)/pitch)
                l=first+int(np.argmax(score));r=l+width
        row['cells'].append([l,a,r,b])
    row['box']=[min(x,min(c[0] for c in row['cells'])),min(y,limits[0]),
                max(u,max(c[2] for c in row['cells'])),max(v,limits[-1])]
    return pitch,threshold


def detect(page,image):
    gray=np.asarray(image.convert('L'))
    pitches=[]
    for r in page['rows']:
        x,y,u,v=r['box']
        m=len(r['text'])
        if m>14 and .55 < (v-y)/(u-x)/m < 1.25:
            pitches.append((v-y)/m)
    typical=float(np.median(pitches)) if len(pitches)>=4 else None
    readings=[]
    for i,r in enumerate(page['rows']):
        fit=line_cells(gray,r,typical)
        if not fit:continue
        pitch,threshold=fit
        if pitch<15:continue
        cells=r['cells']
        for m in HAN.finditer(r['text']):
            lo,hi=m.span()
            if hi-lo>9:continue
            edge=int(np.median([c[2] for c in cells[lo:hi]]))
            x=max(0,edge)
            u=min(gray.shape[1],round(edge+.55*pitch))
            y=cells[lo][1];v=cells[hi-1][3]
            if u-x<6 or v-y>pitch*(hi-lo+.8):continue
            # Reading can continue next to the following kana (ぶつしやう).
            if hi<len(cells) and r['text'][hi] not in '・「『（':
                v=min(gray.shape[0],v+round(.52*pitch))
            first=max(0,x-round(.13*pitch))
            end=min(u,x+round(.09*pitch)+1)
            band=gray[y:v,first:end]
            if band.size:
                x=first+int(np.argmin((band<threshold).mean(axis=0)+.065*np.abs(np.arange(first,end)-edge)/pitch))
            strip=gray[y:v,x:u]<threshold
            # Require substantial ink at the smaller type size, beyond the
            # body boundary. Reject sparse specks and the next full column.
            profile=strip.sum(axis=0)
            cols=np.flatnonzero(profile>max(1,(v-y)*.035))
            if len(cols)<.23*pitch or strip.mean()>.42 or strip.mean()<.046:continue
            ys=np.flatnonzero(strip[:,max(1,round(.09*pitch)):].sum(axis=1)>=max(1,pitch*.038))
            if not len(ys) or ys[-1]-ys[0]<.22*pitch:continue
            top=y+int(ys[0]);bottom=y+int(ys[-1])+1
            while lo+1<hi and cells[lo][3]<=top+.12*pitch:lo+=1
            while hi>lo+1 and cells[hi-1][1]>=bottom-.12*pitch:hi-=1
            start,end=u16(r['text'][:lo]),u16(r['text'][:hi])
            readings.append(dict(row=i,base=r['text'][lo:hi],start=start,end=end,
                box=[max(0,x+int(cols[0])-1),max(y,top-2),min(u,x+int(cols[-1])+2),min(v,bottom+2)]))
    return readings


def enrich(page,path,python):
    with Image.open(path) as im:
        candidates=detect(page,im)
    if not candidates:return
    job=Path(path).with_suffix('.ruby.json')
    job.write_text(json.dumps([m['box'] for m in candidates]),'utf8')
    run=subprocess.run([str(python),str(Path(__file__).resolve()),str(Path(path).resolve()),str(job.resolve())],
                       timeout=300,check=True,capture_output=True)
    values=json.loads(run.stdout)
    page['readings']=suggestions(candidates,values)


def suggestions(candidates,values):
    out=[]
    for m,value in zip(candidates,values):
        reading=''.join(value.split())
        if KANA.fullmatch(reading) and len(reading)<=len(m['base'])*4+1:
            out.append(dict(m,reading=reading,kind='NDL 旁注'))
    return out


def recognize():
    # Run in the official NDLOCR-Lite venv, separate from the Ovis runtime.
    from parseq import PARSEQ
    from model_download import model_cache_dir, MODELS
    from yaml import safe_load
    import parseq
    config=Path(parseq.__file__).parent/'config'/'NDLmoji.yaml'
    alphabet=list(safe_load(config.read_text('utf8'))['model']['charset_train'])
    name=MODELS['rec_weights30'][0]
    recognizer=PARSEQ(str(model_cache_dir()/name),alphabet,device='cpu')
    for a,b in zip(sys.argv[1::2],sys.argv[2::2]):
        im=np.asarray(Image.open(a).convert('RGB'))
        boxes=json.loads(Path(b).read_text('utf8'))
        values=[recognizer.read(im[y:v,x:u]) for x,y,u,v in boxes]
        if len(sys.argv)==3:
            print(json.dumps(values))
        else:
            Path(b).with_suffix('.out').write_text(json.dumps(values,ensure_ascii=False),'utf8')


def compare_ovis(page, text):
    """Project matching paragraphs to the NDL lines. Never invent votes for gaps."""
    from rapidfuzz.distance import Levenshtein
    compact=lambda s: ''.join(s.split())
    source=[compact(r['text']) for r in page['rows']]
    reference=''.join(source)
    other=compact(text)
    if not reference or not other or max(len(reference),len(other))>20000:
        return 0
    # Keep the punctuation and old forms from both outputs.
    offsets=[0]
    for tag,a,b,c,d in Levenshtein.opcodes(reference,other):
        if tag=='insert':
            offsets[-1]=d
        else:
            offsets.extend(c+min(i,d-c) for i in range(1,b-a+1))
    matched=0
    at=0
    for r,main in zip(page['rows'],source):
        part=other[offsets[at]:offsets[at+len(main)]]
        at+=len(main)
        if part and main and (part==main or
            (len(main)>=4 and Levenshtein.normalized_similarity(main,part)>=.56)):
            r['variants']['OvisOCR3']=part
            matched+=1
    return matched

if __name__=='__main__':
    recognize()
