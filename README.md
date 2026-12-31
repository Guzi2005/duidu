<div align="center">

# 对读

**旧书和报刊的 OCR 校勘工具。逐字对照扫描件，用同一版上的字样修补残字。**

[在线使用](https://duidu.fluorescentmice.fun/) · [报刊排版](https://duidu.fluorescentmice.fun/press) · [体验 16 组样页](https://duidu.fluorescentmice.fun/samples) · [使用手册](GUIDE.md) · [评测数据](benchmark/README.md)

</div>

[![《申报》原位嵌字示例，依次为模拟磨损、同版参照、修补结果和加损前的原印。](benchmark/inlay.svg)](https://duidu.fluorescentmice.fun/press)

图中三个字取自 1912 年《申报》第 11 版。在模拟磨损的「力」上，借用同版三枚字样，笔画重合度从 **62.42% 提高到 94.77%**。「骨」修后反而丢了笔画，可以直接保留原印。[查看 768 次修补实验](benchmark/README.md#原位嵌字实验)

## 快速开始

1. 打开[校勘台](https://duidu.fluorescentmice.fun/)，拖入图片或 PDF，选择语言和排向。没有扫描件也可以点《说文解字叙》试用。
2. 用 **← →** 跳到疑字，右键或按 **Shift + F10** 查看原字和各引擎读法。点选候选字或手动改录。
3. 点「保存」在本浏览器继续校勘，点「下载」导出本页或全卷。换设备前请先下载。

浏览器模式无需安装，扫描件留在本机。已配置 OvisOCR3 的用户可按[连接指南](GUIDE.md#识别方式)接入，导入时选择「波兰语」或「立陶宛语」对应的 **浏览器 + OvisOCR3** 模式。

## 核心功能

| 功能 | 用法 |
| --- | --- |
| [原位嵌字](GUIDE.md#同版集字) | 从同版找同字，核准供字后对齐笔画，可局部修补、整字替换或保留原印。原扫描与修补图分开保存。 |
| [报刊分栏](GUIDE.md#报刊版面) | 框选标题、正文和插图，按横排或竖排识别，调整栏序，再按原版字距排印。 |
| [多引擎校勘](GUIDE.md#识别方式) | 点字回到原图，保留各引擎初稿。把异体字的规范写法放进检索词典，正文照原印录入。 |
| [日文识读](GUIDE.md#日文字形) | 支持横排、竖排右起、旧字和振假名校勘。印刷页在浏览器内逐行复读，首次下载约 20 MB 模型及运行库。 |
| [西文识读](GUIDE.md#西文识别与排印) | 支持波兰语、立陶宛语、拉脱维亚语、俄语、英语、德语、法语和西班牙语。 |

<details>
<summary>查看校勘界面 · 如何区分「晴」和「睛」</summary>

![左侧定位扫描字形，右侧显示初稿和复读候选。](benchmark/proof.png)

[模糊样页](https://duidu.fluorescentmice.fun/samples#blur-2)原文为「甲本作晴，乙本作睛」。OvisOCR3 两处都读成「睛」。第一处的候选菜单保留「晴」和「睛」，百分比是加权票数。校勘者确认后才改稿。

</details>

## 馆藏书影实测

三部馆藏旧书，每部取两张扫描。每张取正文起首六行或六列单独识别，共 **1,311 字**。只对逐字转录的选段计分。下面的书影可点开看整页，点书名可逐行切换引擎。

![六段实测。日语浏览器 97.09%，本机 NDLOCR-Lite 98.38%。波兰语融合 99.78%，立陶宛语融合 98.71%。](benchmark/scans/accuracy.svg)

| 原扫描 | 书目与输出 | 自动识别片段 |
| :---: | --- | --- |
| [<img src="benchmark/scans/ja12.jpg" width="150" alt="日文对开原页">](benchmark/scans/ja12.jpg) | [《吾輩ハ猫デアル》](https://duidu.fluorescentmice.fun/samples#ja12)<br>夏目漱石 · 日语竖排 | **浏览器**<br>に大きな猫が前後不覺に寐て居る。彼は吾輩の近付くのも一向心付かざる |
| [<img src="benchmark/scans/pl13.jpg" width="106" alt="Lalka 第 3 页">](benchmark/scans/pl13.jpg) | [Lalka](https://duidu.fluorescentmice.fun/samples#pl13)<br>Bolesław Prus · 波兰语 · 1890 | **本机融合**<br>stauracyi, sklep zostawił na Opatrzności boskiej,<br>**OvisOCR3**<br>stauracji, sklep zostawiał na Opatrzności boskiej, |
| [<img src="benchmark/scans/lt12.jpg" width="106" alt="立陶宛故事集第 12 页">](benchmark/scans/lt12.jpg) | [Lietuviškos Pasakos Yvairios](https://duidu.fluorescentmice.fun/samples#lt12)<br>Jonas Basanavičius · 立陶宛语 · 1903 | **本机融合**<br>vērē, o paskui ji įējo į tą stubą ir viskas buvo teip, kaip<br>**OvisOCR3**<br>vērē, o paskui ji iējo i tā stubā ir viskas buvo teip, kaip |

**本机融合**保留浏览器的行框和断行，用放大复读和 OvisOCR3 交叉核字。波兰语从浏览器的 5 次编辑减到 **1 次**，立陶宛语从 25 次减到 **7 次**。通用本机直接用 OvisOCR3 起稿，分别需要 19 和 24 次编辑。四个选段参与过规则调试，结果用于回归测试。

**日语竖排**使用 PARSeq 复读后，原来两段从 66.02% 提升到 **97.09%**。同册[另两段](benchmark/README.md#日文追加两段)单独计分，249 字需 3 次编辑。

[所有原图和初稿](https://duidu.fluorescentmice.fun/samples) · [来源与逐页分数](benchmark/README.md#馆藏扫描件) · [融合规则与错例](benchmark/README.md#西文融合复测) · [下载融合输出](benchmark/scans/fusion.json)

## 中文 OCR 与版面还原

18 张合成印刷页，含清晰单栏、缩小模糊页和双栏。共 126 个参考行框。整行与读序 F1 要求整行文字正确且顺序一致，行框 F1 只看位置。

| 识别方式 | 字符准确率 | 整行与读序 F1 | 行框 F1 |
| --- | ---: | ---: | ---: |
| **对读 · 通用本机** | **96.84%** | **97.62%** | **100.00%** |
| OvisOCR3 纯文本 | 96.84% | 97.62% | 无行框 |
| RapidOCR · PP-OCRv4 | 80.39% | 84.92% | 100.00% |
| 对读 · 浏览器 | 71.92% | 45.14% | 70.82% |
| Tesseract.js | 70.21% | 45.14% | 70.82% |

通用本机增加行框定位与异读候选。另取三页单批计时，OvisOCR3 纯文本用时 19.59 秒，对读含校勘页生成用时 22.67 秒。[运行环境与计时](benchmark/README.md#本机计时)

<details>
<summary>展开分版式对比图和多语种合成样页</summary>

[清晰单栏](https://duidu.fluorescentmice.fun/samples#print-1) · [模糊页](https://duidu.fluorescentmice.fun/samples#blur-2) · [双栏](https://duidu.fluorescentmice.fun/samples#columns-4)

![中文三种版式的字符准确率](benchmark/accuracy.svg)
![中文整行与读序、行框定位 F1](benchmark/fidelity.svg)

[日文横排与竖排](benchmark/README.md#日语印刷页) · [西文附加符号测试](benchmark/README.md#多语种样页)

![日文横竖排](benchmark/languages/japanese.svg)
![波兰语、立陶宛语与拉脱维亚语](benchmark/languages/names.svg)

</details>

## 本地开发

使用 Node.js 24。首次构建会从正式站下载缺少的日文模型并校验摘要。

```sh
npm ci
npm test
npm run build
npx wrangler dev --local
```

用 `python benchmark/score_scans.py` 复算馆藏选段，用 `python benchmark/score.py` 复算中文样页。复算不需要模型。

[开发说明](GUIDE.md#开发) · [评测方法](benchmark/README.md) · [组件与字库许可](static/credits.txt) · [日文模型署名](static/japanese/NOTICE.txt) · [报刊来源](GUIDE.md#民国报刊用例)
