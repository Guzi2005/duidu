"""Read individual OCR training samples locally without unpacking any paths."""
from pathlib import Path
from zipfile import ZipFile
from io import BytesIO
from PIL import Image
from struct import pack
import sys

archive = Path(sys.argv[1])
subset = sys.argv[2]
if subset not in ("train_data", "val_data", "test_data"):
    raise ValueError(subset)
with ZipFile(archive) as z, open(sys.argv[3], "xb") as out:
    for name in sorted(z.namelist()):
        if not name.startswith("char_imgs/" + subset + "/") or not name.endswith(".png"):
            continue
        label = name.rsplit("/", 1)[-1].split("-")[0]
        if len(label) != 1:
            continue
        with Image.open(BytesIO(z.read(name))) as im:
            if im.mode != "L" or max(im.size) > 256:
                raise ValueError((name, im.mode, im.size))
            out.write(pack("<IHH", ord(label), *im.size))
            out.write(im.tobytes())
