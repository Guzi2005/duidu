"""Render independent reference rows before OCR. Run from the repository root."""
import json
from pathlib import Path

ROOT = Path(__file__).parent
TEXTS = [
    ("渡口纪事", "清早六时，江上的雾还没有散。", "两只木船停在柳树下，等候开渡。", "掌舵的人姓徐，家住河西村。", "他指着对岸说，那就是旧码头。", "七点一刻，第一班船离了岸。", "岸上只剩一把竹椅和半篓梨。"),
    ("校勘札记", "甲本作“晴”，乙本作“睛”。", "末笔已残，右旁仍然看得清。", "第十二页有朱笔圈点三处。", "页边一行小字疑为藏书人所题。", "原刊的错字照录，另附校记。", "重印时，请把两种读法都留下。"),
    ("山城邮路", "民国二十五年，车站迁到城北。", "每星期二、四、六，邮车进山。", "往返八十余里，中间歇脚两次。", "一封信从县城寄到茶园要几天？", "若遇雨季塌方，就得改走水路。", "六月初三，最后一袋邮件送达。"),
    ("新书目录", "一、江南水利图考，共四卷。", "二、北方方言调查，附录两篇。", "三、乡村教育年鉴，精装一册。", "订购单请寄上海福州路十八号。", "每册定价三元五角，邮费另计。", "本社收款后，十日以内寄出。"),
    ("观测日记", "测站编号为A17，海拔320米。", "上午8时，气温由零下转到零上。", "东风三级，能见度约为12公里。", "下午2时开始降雨，历时45分钟。", "记录纸第3栏有水渍，请复核。", "次日补记，雨量合计为8.6毫米。"),
    ("戏园小报", "今晚开演《白蛇传》，共五场。", "头场由陈月华、吴玉兰合演。", "前排凭票入座，后排随到随坐。", "散场以后，门口备有两辆马车。", "遗失的蓝布包，请到柜台认领。", "明日如遇大雨，午场暂停一次。")
]

def render():
    from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
    pages = {}
    for i, lines in enumerate(TEXTS, 1):
        font = ("simsun.ttc", "simkai.ttf", "simhei.ttf")[(i-1) % 3]
        for group in ("print", "blur", "columns"):
            columns = group == "columns"
            w, h = (1450, 410) if columns else (820, 600)
            image = Image.new("L", (w, h), 255)
            rows = []
            for j, text in enumerate(lines):
                face = ImageFont.truetype(font, 82 if not j else 38)
                layer = Image.new("L", image.size)
                x = w//2 if not j else 54 + (713*((j-1)//3) if columns else 0)
                y = 77 if not j else 185 + ((j-1) % (3 if columns else 6))*68
                ImageDraw.Draw(layer).text((x,y), text, font=face, fill=255, anchor="mm" if not j else "lm")
                image.paste(24, mask=layer)
                factor = 2 if group == "blur" else 1
                rows.append([text, [round(b/factor) for b in layer.getbbox()]])
            if group == "blur":
                image = ImageOps.colorize(image.resize((w//2,h//2), Image.Resampling.LANCZOS)
                                          .filter(ImageFilter.GaussianBlur(.65)), "#585349", "#f1e9d7")
            key = f"{group}-{i}"
            image.convert("RGB").save(ROOT/"pages"/f"{key}.png")
            pages[key] = rows
    save("reference", pages)

def save(name, data):
    (ROOT/f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, indent=2)+"\n", encoding="utf8")

if __name__ == "__main__":
    render()
