"""Build the local shape lookup index from Japanese Noto variable fonts.
Run in the project root with Pillow, fonttools, numpy and OpenCV. Pass a
directory containing NotoSansJP-VF.ttf (2.04) and NotoSerifJP-VF.ttf (2.02).
Only the quantised comparison features are used by the app.
"""
import struct
import sys
from pathlib import Path

import cv2
import numpy as np
from fontTools.ttLib import TTFont
from PIL import ImageFont

PUNCT = '、。，．！？：；・…‥—―ー～〜「」『』（）〔〕［］｛｝【】〈〉《》〖〗〘〙〚〛“”‘’〝〟％＆＃＊＋－＝／＼｜＠＄＾＿｀＂＇＜＞　｡､｢｣･々〻ゝゞヽヾ〆゛゜※○◎〇●×△□☆♪〜〳〴〵'
VERT = '︐，︑、︒。︓：︔；︕！︖？︗〖︘〗︙…︰‥︱—︲–︳＿︴＿︵（︶）︷｛︸｝︹〔︺〕︻【︼】︽《︾》︿〈﹀〉﹁「﹂」﹃『﹄』﹇［﹈］﹏～'[::2]
DEST = Path('static/japanese')
SIDE = 20


def han(code):
    return (0x3400 <= code <= 0x9fff or 0xf900 <= code <= 0xfaff
            or 0x20000 <= code < 0x32400)


def jis_kanji():
    # Only the assigned rows of plane 2. The other rows fall back to JIS X 0212.
    for plane, rows in [(1, range(14, 95)), (2, [1, 3, 4, 5, 8, *range(12, 16), *range(78, 95)])]:
        for row in rows:
            for col in range(1, 95):
                encoded = (b'' if plane == 1 else b'\x8f') + bytes([row+160, col+160])
                glyph = encoded.decode('euc_jis_2004', errors='ignore')
                if len(glyph) == 1 and han(ord(glyph)):
                    yield glyph


def sample(font, glyph, rotate=False):
    mask = font.getmask(glyph, 'L')
    if not mask.getbbox():
        return
    x, y, u, v = mask.getbbox()
    ink = np.array(mask, dtype=np.uint8).reshape(mask.size[::-1])[y:v, x:u]
    if rotate:
        ink = np.rot90(ink, -1)
    h, w = ink.shape
    # Store aspect separately so a narrow handwritten form can still match.
    aspect = round(w * 255 / (w + h))
    scaled = cv2.resize(ink, (SIDE, SIDE), interpolation=cv2.INTER_AREA)
    cells = np.rint(scaled.ravel() / 17.).astype(np.uint8)
    return bytes([aspect]) + ((cells[::2] << 4) | cells[1::2]).tobytes()


def build(directory):
    jis = set(jis_kanji())
    assert len(jis) == 10050
    chars, marks = {}, bytearray()
    for name in ['NotoSansJP-VF.ttf', 'NotoSerifJP-VF.ttf']:
        path = directory / name
        cmap = TTFont(path).getBestCmap()
        font = ImageFont.truetype(str(path), 64)
        font.set_variation_by_axes([400])
        for glyph in dict.fromkeys(PUNCT + VERT):
            if ord(glyph) not in cmap or glyph.isspace():
                continue
            for rotate in ([False, True] if glyph in 'ー―…‥〜～〈〉《》「」『』〔〕（）［］【】〝〟：；' else [False]):
                desc = sample(font, glyph, rotate)
                if desc:
                    marks.extend(struct.pack('<IB', ord(glyph), 2 if rotate or glyph in VERT else 1) + desc)
        for code in sorted(filter(han, cmap)):
            glyph = chr(code)
            desc = sample(font, glyph)
            if desc:
                chars.setdefault(glyph, []).append(desc)
    assert jis.issubset(chars)
    index = bytearray()
    for glyph, samples in chars.items():
        for desc in samples:
            index.extend(struct.pack('<IB', ord(glyph), int(glyph in jis)) + desc)
    (DEST / 'kanji.dat').write_bytes(index)
    (DEST / 'marks.dat').write_bytes(marks)
    print('Han', len(chars), 'JIS', len(jis), 'marks', len(marks)//206)


if __name__ == '__main__':
    build(Path(sys.argv[1]))
