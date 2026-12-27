"""Single-image, local NDLOCR-Lite 2.0 adapter for the authenticated bridge."""
import base64
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile

from PIL import Image, ImageOps


def executable(root):
    return root / 'runtime/ndl/Scripts/ndlocr-lite.exe'


def convert(doc, width, height):
    rows, parts, offset = [], [], 0
    for block in doc['contents']:
        for line in block:
            text = line.get('text', '').strip()
            if not text:
                continue
            xs, ys = zip(*line['boundingBox'])
            box = [max(0, min(xs)), max(0, min(ys)), min(width, max(xs)), min(height, max(ys))]
            if box[0] >= box[2] or box[1] >= box[3]:
                continue
            rows.append(dict(text=text, box=box, variants={'NDLOCR-Lite': text},
                             at=offset, heat=[0] * len(text)))
            parts.append(text + '\n')
            # JS String.slice takes UTF-16 offsets, heat uses code points.
            offset += len(parts[-1].encode('utf-16-le')) // 2
    if not rows:
        raise ValueError('NDLOCR-Lite found no text lines')
    return dict(id='001', w=width, h=height, proof=''.join(parts), rows=rows,
                name='NDLOCR-Lite', engine='NDLOCR-Lite', missing=0,
                note='NDLOCR-Lite 2.0 · 日语印刷体。框为整行检测结果，字位按行估算，注音请对照原图另核。')


def recognize(root, raw):
    with tempfile.TemporaryDirectory(dir=root / 'temp') as folder:
        src = Path(folder) / 'input.png'
        with Image.open(io.BytesIO(raw)) as im:
            if im.format not in ('PNG', 'JPEG', 'WEBP') or im.width * im.height > 24000000:
                raise ValueError('invalid image')
            image = ImageOps.exif_transpose(im).convert('RGB')
            image.save(src)
        subprocess.run([str(executable(root)), '--sourceimg', src.name, '--output', 'out',
                        '--device', 'cpu', '--json-only'], cwd=folder, timeout=1200, check=True,
                       env={**os.environ, 'PYTHONUTF8': '1'})
        doc = json.loads((Path(folder) / 'out/input.json').read_text('utf8'))
        return {'pages': [convert(doc, *image.size)], 'png': base64.b64encode(src.read_bytes()).decode('ascii')}
