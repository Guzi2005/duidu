"""Generate the README figures from the same per-page counts as score.py."""
from html import escape
from score import ROOT, load, measure

ink, green, gray, rule = '#20201e', '#087366', '#64635d', '#d4d1c9'
systems = [('desk','对读 · 本机'), ('ovis','OvisOCR3'), ('rapid','RapidOCR'),
           ('duidu','对读 · 浏览器'), ('tesseract','Tesseract.js')]
groups = [('print','清晰单栏'), ('blur','缩小模糊'), ('columns','横排双栏')]
ref = load('reference')
icon = (ROOT.parent/'static/icon.svg').read_text(encoding='utf8')
mark = icon[icon.index('<path'):icon.index('</svg>')]

def metrics(key):
    data = load(key)
    if data.keys() != ref.keys():
        raise ValueError(key)
    results = {p:measure(r,data[p]) for p,r in ref.items()}
    accuracy = []
    for group,_ in groups:
        rows = [row for p,row in results.items() if p.startswith(group+'-')]
        accuracy.append(1-sum(r[1] for r in rows)/sum(r[0] for r in rows))
    rows = list(results.values())
    total = sum(r[2]+r[3] for r in rows)
    ordered = sum(r[4] for r in rows)/total
    boxes = None if any(r[5] is None for r in rows) else 2*sum(r[5] for r in rows)/total
    return accuracy, [ordered, boxes]

scores = {key:metrics(key) for key,_ in systems}

def draw(filename, index, title, subtitle, headings, note):
    items = [f'''<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="542" viewBox="0 0 1080 542" role="img" aria-labelledby="title desc">
<title id="title">对读与三种 OCR 的{title}</title>
<desc id="desc">{note}详细分数见正文表格和评测记录。</desc>
<rect width="1080" height="542" fill="#faf9f6"/>
<g font-family="KingHwaOldSong, 京華老宋体, STSong, SimSun, Noto Serif CJK SC, serif">
<g transform="translate(36 31)">{mark}</g>''']
    def text(x,y,s,size=21,color=ink,anchor='start'):
        items.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}" text-anchor="{anchor}">{escape(s)}</text>')
    def line(y,color=rule,width=1):
        items.append(f'<path d="M36 {y}H1044" stroke="{color}" stroke-width="{width}"/>')
    step = 801//len(headings)
    width = step-133
    text(81,57,'对读',28)
    text(173,56,title,26)
    text(1044,55,subtitle,19,gray,'end')
    line(83,ink,2)
    text(36,130,'识别方式',21,gray)
    for j,label in enumerate(headings):
        text(244+step*j+step//2-12,130,label,22,ink,'middle')
    line(151,ink)
    for i,(key,name) in enumerate(systems):
        y = 191+i*61
        focus = key in ('desk','duidu')
        color = green if focus else ink
        text(36,y,name,22,color)
        for j,score in enumerate(scores[key][index]):
            x = 244+j*step
            if score is None:
                text(x+step//2-12,y,'未输出行框',19,gray,'middle')
                continue
            items.append(f'<path d="M{x} {y-7}h{width}" stroke="#dedbd3" stroke-width="7"/>')
            items.append(f'<path d="M{x} {y-7}h{width*max(0,score):.2f}" stroke="{green if focus else "#716e64"}" stroke-width="7"/>')
            text(x+step-28,y,f'{score:.2%}',21,color,'end')
        line(y+21,ink if i==4 else rule)
    text(36,506,note,19,gray)
    text(1044,506,'0 — 100%',18,gray,'end')
    items.append('</g></svg>')
    (ROOT/filename).write_text('\n'.join(items)+'\n',encoding='utf8')

draw('accuracy.svg',0,'字符准确率','同页对照　／　六篇短文，三种版式',[label for _,label in groups],
     '每组 527 字，含标点。双栏从左栏读到右栏，串栏计入错误。')
draw('fidelity.svg',1,'版面还原度','整页识别　／　十八页，一百二十六行',['整行与读序 F1','行框定位 F1'],
     '左栏核对行文和先后，右栏只核对位置。未输出行框的引擎不计该项。')

# The same scan read twice. Keep the engine's spelling, including its mistakes.
def language_examples():
    rows = load('languages/results')
    items = ['''<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="372" viewBox="0 0 1080 372" role="img" aria-labelledby="ttl details">
<title id="ttl">三种语言的地名识读</title>
<desc id="details">左栏为英语字库识别，中栏为相应语种字库识别，右栏是整页的字符编辑次数。</desc>
<rect width="1080" height="372" fill="#faf9f6"/>
<g font-family="KingHwaOldSong, 京華老宋体, STSong, SimSun, serif" fill="#20201e">''',
        f'<g transform="translate(36 27)">{mark}</g>']
    def label(x,y,s,size=21,color=ink,latin=False):
        family = ' font-family="Cambria, Georgia, Times New Roman, serif"' if latin else ''
        items.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}"{family}>{escape(s)}</text>')
    label(81,53,'对读',28)
    label(173,52,'地名中的字母与附加符号',25)
    items.append('<path d="M36 76H1044" stroke="#20201e" stroke-width="2"/>')
    for x,s in [(36,'语种'),(235,'英语字库'),(533,'对应语种字库'),(885,'全页编辑次数')]:
        label(x,119,s,20,gray)
    items.append('<path d="M36 139H1044" stroke="#20201e"/>')
    for i,(code,name) in enumerate([('pol','波兰语'),('lit','立陶宛语'),('lav','拉脱维亚语')]):
        row = rows[code]
        def compare(key):
            return measure([(t,None) for t in row['reference']],[(t,None) for t in row[key]])[:2]
        n,en = compare('english')
        _,doc = compare('document')
        _,press = compare('press')
        print(code,n,'characters, edits (eng / document / press)',en,doc,press)
        y = 184+i*68
        label(36,y,name,23)
        label(235,y,row['english'][0],26,ink,True)
        label(533,y,row['document'][0],26,green,True)
        label(903,y,f'{en} → {doc}',25,green,True)
        items.append(f'<path d="M36 {y+23}H1044" stroke="{ink if i==2 else rule}"/>')
    items.append('</g></svg>')
    (ROOT/'languages/names.svg').write_text('\n'.join(items)+'\n',encoding='utf8')

language_examples()

def japanese_examples():
    rows, local = load('languages/japanese'), load('languages/ndl')
    items = ['''<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="368" viewBox="0 0 1080 368" role="img" aria-labelledby="ttl details">
<title id="ttl">日文横排与竖排识读</title>
<desc id="details">摘取第三行的旧字与第五行的假名。按整页计算字符编辑次数，保留标点与原字。</desc>
<rect width="1080" height="368" fill="#faf9f6"/>
<g font-family="KingHwaOldSong, 京華老宋体, STSong, SimSun, serif" fill="#20201e">''',
             f'<g transform="translate(36 27)">{mark}</g>']
    def label(x,y,s,size=21,color=ink):
        items.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}">{escape(s)}</text>')
    label(81,53,'对读',28)
    label(173,52,'日文印刷页　／　旧字与假名',25)
    label(877,51,'每页八十字',20,gray)
    items.append('<path d="M36 76H1044" stroke="#20201e" stroke-width="2"/>')
    for x,s in [(36,'排向'),(220,'原文'),(491,'浏览器初稿'),(770,'本机初稿')]:
        label(x,118,s,20,gray)
    items.append('<path d="M36 137H1044" stroke="#20201e"/>')
    for i,(key,name) in enumerate([('ja-horizontal','横排'),('ja-vertical','竖排右起')]):
        row=rows[key]
        def as_lines(lines):
            return [(t,None) for t in lines]
        def compare(lines):
            return measure(as_lines(row['reference']),as_lines(lines))[:2]
        n,web=compare(row['document'])
        _,desk=compare(local[key])
        print(key,n,'edits (document / press / Tesseract / NDLOCR-Lite)',web,
              compare(row['press'])[1],compare(row['tesseract'])[1],desk)
        y=183+86*i
        label(36,y,name,23)
        for x,lines,edits in [(220,row['reference'],None),(491,row['document'],web),(770,local[key],desk)]:
            third=''.join(lines[2].split()).partition('「')[2].partition('」')[0]
            fifth=''.join(lines[4].split())[:3]
            label(x,y,third+'　'+fifth,26,green if edits==0 else ink)
            if edits is not None:
                label(x,y+31,f'{edits} 次编辑　{1-edits/n:.2%}',19,green if edits==0 else gray)
        items.append(f'<path d="M36 {y+46}H1044" stroke="{ink if i else rule}"/>')
    label(36,350,'摘录第三行和第五行。全页计分，忽略空白。本机使用 NDLOCR-Lite。',19,gray)
    items.append('</g></svg>')
    (ROOT/'languages/japanese.svg').write_text('\n'.join(items)+'\n',encoding='utf8')

japanese_examples()

# Historical scans are reported independently of the eight typeset demonstration pages.
def scan_chart():
    from score_scans import report
    counts = report()
    items = ['''<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="751" viewBox="0 0 1080 751" role="img" aria-labelledby="title desc">
<title id="title">馆藏书影的识别结果</title>
<desc id="desc">每种语言抽两段，分别显示字符准确率和文字、断行、读序均正确的整行 F1。</desc>
<rect width="1080" height="751" fill="#faf9f6"/>
<g font-family="KingHwaOldSong, 京華老宋体, STSong, SimSun, serif" fill="#20201e">''',
             f'<g transform="translate(36 27)">{mark}</g>']
    def label(x,y,s,size=21,color=ink,anchor='start'):
        items.append(f'<text x="{x}" y="{y}" font-size="{size}" text-anchor="{anchor}" fill="{color}">{escape(s)}</text>')
    label(81,53,'对读',28)
    label(173,52,'馆藏书影　／　六段正文',25)
    label(1044,51,'每种语言十二行',20,gray,'end')
    items.append('<path d="M36 76H1044" stroke="#20201e" stroke-width="2"/>')
    for x,s in [(36,'语种与排向'),(272,'识别方式'),(533,'字符准确率'),(811,'整行与读序 F1')]:
        label(x,116,s,20,gray)
    items.append('<path d="M36 134H1044" stroke="#20201e"/>')
    rows=[('ja','document','日语 · 竖排','浏览器 · 新版'),
          ('ja','previous','','浏览器 · 改版前'),
          ('ja','ndl','','本机 NDLOCR-Lite'),
          ('ja','desk','','通用本机 / OvisOCR3'),
          ('pl','fusion','波兰语 · 横排','对读 · 本机融合'),
          ('pl','document','','浏览器'),
          ('pl','ovis','','通用本机 / OvisOCR3'),
          ('lt','fusion','立陶宛语 · 横排','对读 · 本机融合'),
          ('lt','document','','浏览器'),
          ('lt','ovis','','通用本机 / OvisOCR3')]
    for i,(lang,engine,name,system) in enumerate(rows):
        n,e,m,t=counts[lang,engine]
        y=171+i*57
        focus=green if engine=='fusion' or (lang=='ja' and engine=='document') else gray
        label(36,y,name,22)
        label(272,y,system,21,focus)
        for x,rate in [(533,1-e/n),(811,m/t)]:
            items.append(f'<path d="M{x} {y-7}h125" stroke="#dfddd6" stroke-width="7"/>')
            if rate:
                items.append(f'<path d="M{x} {y-7}h{125*rate:.2f}" stroke="{focus}" stroke-width="7"/>')
            label(x+232,y,f'{rate:.2%}',22,focus,'end')
        items.append(f'<path d="M36 {y+21}H1044" stroke="{ink if i in (3,6,9) else rule}"/>')
    label(36,738,'只计独立识别的六行选段。忽略空白，保留标点、旧字、附加符号与行末连字符。',19,gray)
    items.append('</g></svg>')
    (ROOT/'scans/accuracy.svg').write_text('\n'.join(items)+'\n',encoding='utf8')

scan_chart()
