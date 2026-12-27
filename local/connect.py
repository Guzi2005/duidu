"""Loopback-only bridge to the existing local proofing pipeline."""
import base64, json, secrets, subprocess, sys, tempfile, threading, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from PIL import Image
import ndl

ROOT = Path("E:/OvisOCR3")
PROOF = Path.home()/".codex/skills/historical-document-ocr/scripts/proof.py"
ORIGIN = "https://duidu.fluorescentmice.fun"
PORT = 18736
LOCK = threading.Lock()
TOKEN = secrets.token_urlsafe(24)

def process(raw):
    with tempfile.TemporaryDirectory(dir=ROOT/"temp") as folder:
        src = Path(folder)/"input.png"
        out = Path(folder)/"batch"
        src.write_bytes(raw)
        with Image.open(src) as im:
            if im.format not in ("PNG", "JPEG", "WEBP") or im.width*im.height > 24000000:
                raise ValueError("invalid image")
            im.verify()
        subprocess.run([sys.executable,str(PROOF),str(src),"--out",str(out)],check=True,timeout=1200)
        html = (out/"index.html").read_text(encoding="utf-8")
        data = json.loads(html.split("const batch=",1)[1].split(", $=id=>document.getElementById",1)[0])
        assert len(data)==1 and str(data[0]["id"]).isdigit()
        page = out/str(data[0]["id"])
        metrics = json.loads((page/"metrics.json").read_text("utf8"))
        text = (page/"ovis.txt").read_text("utf8").strip()
        scores = metrics.get("charScores")
        if scores is not None and len(scores)==len(text) and data[0]["proof"].strip()==text:
            data[0]["charScores"]=scores
            data[0]["scoreMethod"]=metrics.get("scoreMethod")
        image = (page/"source.png").read_bytes()
        return {"pages":data,"png":base64.b64encode(image).decode("ascii")}

class Bridge(BaseHTTPRequestHandler):
    def log_message(self,*args): pass

    def allowed(self):
        return self.headers.get("Host")==f"127.0.0.1:{PORT}" and self.headers.get("Origin")==ORIGIN

    def reply(self,status,body):
        raw=json.dumps(body).encode()
        self.send_response(status)
        if self.allowed():
            self.send_header("Access-Control-Allow-Origin",ORIGIN)
            self.send_header("Access-Control-Allow-Headers","authorization, content-type")
            self.send_header("Access-Control-Allow-Methods","POST, OPTIONS")
            self.send_header("Access-Control-Allow-Private-Network","true")
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length",str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self):
        self.reply(200 if self.allowed() else 403,{})

    def do_POST(self):
        if not self.allowed() or not secrets.compare_digest(self.headers.get("Authorization","").encode(),("Bearer "+TOKEN).encode()):
            return self.reply(403,{})
        if self.path=="/check":
            return self.reply(200,{"service":"OvisOCR3","busy":LOCK.locked(),"ndl":ndl.executable(ROOT).is_file(),"japanesePrint":ndl.executable(ROOT).is_file()})
        if self.path in ("/ndl","/japanese") and not ndl.executable(ROOT).is_file():
            return self.reply(503,{})
        if self.path not in ("/ocr","/ndl","/japanese"):
            return self.reply(404,{})
        size=self.headers.get("Content-Length","")
        if not size.isdecimal() or not 0<int(size)<=50000000:
            return self.reply(413,{})
        if not LOCK.acquire(False):
            return self.reply(409,{})
        try:
            self.connection.settimeout(30)
            raw=self.rfile.read(int(size))
            result=process(raw) if self.path=="/ocr" else ndl.recognize(ROOT,raw,review=self.path=="/japanese")
        except Exception as e:
            print("OCR failed:",e)
            return self.reply(500,{})
        finally:
            LOCK.release()
        self.reply(200,result)

if __name__=="__main__":
    for path in [PROOF,ROOT/"model/config.json",ROOT/"runtime/venv/Scripts/python.exe"]:
        if not path.exists(): sys.exit(f"Missing: {path}")
    with ThreadingHTTPServer(("127.0.0.1",PORT),Bridge) as server:
        print(("OvisOCR3 + NDLOCR-Lite" if ndl.executable(ROOT).is_file() else "OvisOCR3")+" 已启动，关闭窗口即可断开。备用接入码",TOKEN)
        webbrowser.open(ORIGIN+"/#ovis="+TOKEN)
        server.serve_forever()

