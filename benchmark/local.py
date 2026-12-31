"""Run RapidOCR, or import the untouched plain_ocr output from OvisOCR3."""
import json
import sys
from render import ROOT, save

pages = sorted((ROOT/"pages").glob("*.png"))
if sys.argv[1] == "rapid":
    from rapidocr_onnxruntime import RapidOCR
    ocr = RapidOCR()
    def row(hit):
        quad, text, _ = hit
        x,y = zip(*quad)
        return [text, [min(x), min(y), max(x), max(y)]]
    data = {}
    for path in pages:
        print(path.stem, flush=True)
        hits, _ = ocr(str(path))
        data[path.stem] = [row(h) for h in hits or []]
    save("rapid", data)
elif sys.argv[1] == "ovis":
    def lines(path):
        raw = (ROOT/"ovis-raw"/(path.stem+"-plain_ocr.txt")).read_text(encoding="utf8")
        return [[s,None] for s in raw.splitlines() if s.strip()]
    save("ovis", {p.stem:lines(p) for p in pages})
elif sys.argv[1] == "desk":
    # Match the connector's import format. The display rows are in spatial
    # order. Their offsets record where they occur in the actual transcript.
    html = (ROOT/"ovis-raw/batch/index.html").read_text(encoding="utf8")
    batch = json.loads(html.split("const batch=",1)[1].split(", $=id=>document.getElementById",1)[0])
    data = {}
    for page in batch:
        lines = [s.strip() for s in page["proof"].splitlines() if s.strip()]
        rows = sorted(page["rows"], key=lambda r:r["at"])
        if page["limited"] or lines != [r["text"].strip() for r in rows]:
            raise ValueError("Check missing or wrapped lines: "+page["name"])
        data[page["name"]] = [[s,r["box"]] for s,r in zip(lines,rows)]
    save("desk",data)
    # Export just the competing readings and shape vote, never the connector bundle.
    save("variants", {p["name"]:[
        {k:r[k] for k in ("text","box","variants","heat","shape") if k in r}
        for r in p["rows"] if any(r["heat"])] for p in batch})
else:
    sys.exit("choose rapid, ovis or desk")
