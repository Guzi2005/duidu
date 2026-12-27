import argparse, time, sys, os, json
from pathlib import Path
ROOT = Path(__file__).resolve().parent
MODEL = ROOT / "model"
def pages(value):
    ids = []
    for span in value.split(","):
        a, _, b = span.partition("-")
        a, b = int(a), int(b or a)
        if a < 1 or b < a or b-a > 5000:
            raise argparse.ArgumentTypeError("Use 1-based ranges, e.g. 1-3,7")
        ids.extend(range(a, b+1))
    return list(dict.fromkeys(ids))

parser = argparse.ArgumentParser(description="Local OvisOCR3. PDF page numbers start at 1.")
parser.add_argument("files", type=Path, nargs="+")
parser.add_argument("--pages", type=pages, default=[1])
parser.add_argument("--task", choices=["plain_ocr","document_markdown","document_layout","document_structured"], default="plain_ocr")
parser.add_argument("--max-pixels", type=int, default=1400000)
parser.add_argument("--max-tokens", type=int, default=2048)
parser.add_argument("--region",type=float,nargs=4,metavar=("LEFT","TOP","RIGHT","BOTTOM"),help="Normalized page region, 0 to 1")
parser.add_argument("--output", type=Path, default=ROOT/"output")
args=parser.parse_args()
if args.max_pixels < 448*448 or args.max_tokens<1:
    parser.error("max-pixels >= 200704 and max-tokens >= 1 required")
if args.region:
    l,t,r,b=args.region
    if not (0<=l<r<=1 and 0<=t<b<=1):parser.error("Invalid region")
for file in args.files:
    if not file.is_file(): parser.error(f"No file: {file}")
import torch
from PIL import Image,ImageOps
from transformers import AutoProcessor, Qwen3_5ForConditionalGeneration
if not torch.cuda.is_available():
    sys.exit("CUDA unavailable. Check the NVIDIA driver.")
print("CUDA:",torch.cuda.get_device_name(0),torch.__version__,flush=True)
processor=AutoProcessor.from_pretrained(MODEL,local_files_only=True)
model=Qwen3_5ForConditionalGeneration.from_pretrained(MODEL,local_files_only=True,dtype=torch.bfloat16,attn_implementation="sdpa").to("cuda").eval()
task=(MODEL/"prompts"/(args.task+".txt")).read_text(encoding="utf-8")
messages=[{"role":"user","content":[{"type":"image"},{"type":"text","text":task}]}]
prompt=processor.apply_chat_template(messages,tokenize=False,add_generation_prompt=True,enable_thinking=False)
def images(file):
    if file.suffix.lower()==".pdf":
        import pymupdf
        with pymupdf.open(file) as pdf:
            for n in args.pages:
                if n>len(pdf): raise ValueError(f"Page {n} exceeds {len(pdf)}")
                page=pdf[n-1]
                rect=page.rect
                if args.region:
                    x,y,r,b=args.region
                    rect=pymupdf.Rect(x*rect.width,y*rect.height,r*rect.width,b*rect.height)
                z=min(6.0,(args.max_pixels/(rect.width*rect.height))**0.5)
                pm=page.get_pixmap(clip=rect,matrix=pymupdf.Matrix(z,z),alpha=False,colorspace=pymupdf.csRGB)
                yield f"{file.stem}-p{n:03}",Image.frombytes("RGB",(pm.width,pm.height),pm.samples)
    else:
        with Image.open(file) as im:
            image=ImageOps.exif_transpose(im).convert("RGB")
            if args.region:
                x,y,r,b=args.region
                image=image.crop((x*image.width,y*image.height,r*image.width,b*image.height))
            yield file.stem,image

class GreedyConfidence:
    # Keep only the selected probability, never the full vocabulary per step.
    def __init__(self):
        self.steps=[]
    def __call__(self,input_ids,scores):
        self.steps.append(scores[0].float().softmax(-1).max())
        return scores

def character_scores(tokenizer,ids,probs,text):
    # Byte-level BPE. One token may cover several codepoints, and one
    # codepoint may cross token boundaries. Use the weakest covering token.
    visible=list(range(33,127))+list(range(161,173))+list(range(174,256))
    table={chr(b):b for b in visible}
    table.update({chr(256+i):b for i,b in enumerate(b for b in range(256) if b not in visible)})
    special=set(tokenizer.all_special_ids)
    raw=bytearray()
    weights=[]
    if len(ids)!=len(probs):return None
    for tid,prob in zip(ids,probs):
        if tid in special:continue
        token=tokenizer.convert_ids_to_tokens(tid)
        if not token or any(c not in table for c in token):return None
        raw.extend(table[c] for c in token)
        weights.extend([prob]*len(token))
    try:
        decoded=raw.decode('utf8')
    except UnicodeError:
        return None
    if decoded.strip()!=text:return None
    start=len(decoded)-len(decoded.lstrip())
    scores=[]
    k=0
    for c in decoded:
        end=k+len(c.encode('utf8'))
        scores.append(round(100*min(weights[k:end]),3))
        k=end
    return scores[start:start+len(text)]

args.output.mkdir(parents=True,exist_ok=True)
with torch.inference_mode():
    for file in args.files:
        for key,image in images(file):
            if args.region:
                key+="-region"
                if image.width*image.height < 500000:
                    scale=min(4,(500000/(image.width*image.height))**0.5)
                    image=image.resize((round(image.width*scale),round(image.height*scale)),Image.Resampling.LANCZOS)
            t=time.perf_counter()
            torch.cuda.reset_peak_memory_stats()
            inputs=processor(text=[prompt],images=[image],return_tensors="pt",images_kwargs={"size":{"shortest_edge":448**2,"longest_edge":args.max_pixels}}).to("cuda")
            print(key,image.size,inputs.image_grid_thw.tolist(),flush=True)
            confidence=GreedyConfidence()
            out=model.generate(**inputs,do_sample=False,num_beams=1,max_new_tokens=args.max_tokens,logits_processor=[confidence])
            ids=out[0,inputs.input_ids.shape[1]:]
            result=processor.decode(ids,skip_special_tokens=True).strip()
            base=key+"-"+args.task
            target=args.output/(base+(".md" if args.task=="document_markdown" else ".txt"))
            if target.exists() and target.read_text(encoding="utf-8").strip()!=result:
                base+="-"+str(time.time_ns())
                target=target.with_name(base+target.suffix)
            target.write_text(result+"\n",encoding="utf-8")
            stats={"file":str(file.resolve()),"region":args.region,"seconds":round(time.perf_counter()-t,2),"peak_MiB":round(torch.cuda.max_memory_allocated()/2**20),"tokens":len(ids),"limit_reached":len(ids)>=args.max_tokens}
            probs=torch.stack(confidence.steps).tolist() if confidence.steps else []
            stats["charScores"]=character_scores(processor.tokenizer,ids.tolist(),probs,result)
            stats["scoreMethod"]="greedy_min_token_probability_v1"
            (args.output/(base+".json")).write_text(json.dumps(stats,ensure_ascii=False,indent=2),encoding="utf-8")
            print(target,{k:v for k,v in stats.items() if k!="charScores"},flush=True)
