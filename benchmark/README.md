# 同页 OCR 评测记录

[回到对读](../README.md)　｜　[馆藏扫描件](#馆藏扫描件)　｜　[合成中文样页](pages)　｜　[参考答案](reference.json)　｜　[评分代码](score.py)

这组测试回答两个问题。把一张整页直接交给识别器，交回的文字按原顺序读还差多少字？把结果放回扫描件上，行框能否对准原文？每一路都使用同一批文件，保留返回顺序，不用参考答案挑选候选，不做人工修订。对读的两条路径分别依赖下面的单引擎，五行数据有共同来源。

## 样本与参考答案

[生成脚本](render.py)先写定六篇短文和阅读顺序，然后用宋体、楷体、黑体各排两篇。每篇有一行标题、六行正文。每个版式包含相同的 527 个字符和 42 行。合计 18 页、1,581 字、126 行，只有六篇独立原文。

| 组别 | 图像规格 | 参考读序 |
| --- | --- | --- |
| [清晰单栏](pages/print-1.png) | 820 × 600，标题 82 px，正文 38 px | 从上到下 |
| [缩小模糊](pages/blur-2.png) | 单栏缩至 410 × 300，Lanczos 重采样，0.65 px 高斯模糊，调整纸色与墨色 | 从上到下 |
| [横排双栏](pages/columns-4.png) | 1,450 × 410，通栏标题，左右各三行 | 先标题，再左栏，最后右栏 |

参考行框取每行独立排字图层的非零墨迹外接矩形。模糊组把原框坐标等比缩小后取整。固定 PNG 和参考 JSON 已随仓库提供，复算不需要安装字体。重新排字会受字体版本影响。

## 五路输出

| 路径 | 字符准确率，单栏 / 模糊 / 双栏 | 按序整行命中 | 行框命中 | 输出行数 |
| --- | --- | ---: | ---: | ---: |
| [对读 · 本机](desk.json) | 100.00% / 99.81% / 90.70% | 123 | 126 | 126 |
| [OvisOCR3](ovis.json) | 100.00% / 99.81% / 90.70% | 123 | — | 126 |
| [RapidOCR](rapid.json) | 99.81% / 99.05% / 42.31% | 107 | 126 | 126 |
| [对读 · 浏览器](duidu.json) | 90.13% / 84.82% / 40.80% | 58 | 91 | 131 |
| [Tesseract.js](tesseract.json) | 86.91% / 84.82% / 38.90% | 58 | 91 | 131 |

所有 JSON 均按页名索引，每行保存文字与像素边界 [左, 上, 右, 下]。无框时为 null。仅保存评分字段和[本机异读](variants.json)。系统配置如下。

- **对读本机**使用与 [连接器](../local/connect.py) 相同的 historical-document-ocr 普通印刷页流程。由 OvisOCR3 写入初稿，RapidOCR 定位行框并提供异读，字形票只供核对。对读按初稿中的文字偏移恢复阅读顺序。新建批次，18 页均重新计算。另行运行的 OvisOCR3 纯文本结果逐页对照，除空白外与本机初稿相同。
- **OvisOCR3** 单独运行 [ocr.py](../local/ocr.py)，plain_ocr，最多 1,400,000 像素、2,048 个新词元，贪心解码。18 页均未触及输出上限。使用 NVIDIA RTX 4060 Laptop GPU、PyTorch 2.8.0+cu128。
- **RapidOCR** 使用 rapidocr-onnxruntime 1.4.4 默认参数，中文 PP-OCRv4 检测与识别模型。四边形转成水平外接框。对读内部的 RapidOCR 采用不同设置，检测长边上限 1,600，关闭方向分类，部分小字会再放大复读。因此独立输出和对读候选可能不同。
- **对读浏览器与 Tesseract.js** 在同一次导入里取两份结果。用项目版本 ae0d9a5 的 [readFiles](../static/app.js) 导入原始 PNG，选择中英混排 chi_sim+eng。Tesseract.js 7.0.0 使用站点自带语言包，整页分割模式 3，空页回退 6。先记录原始行，再记录经过 [horizontal](../static/regions.mjs) 和 [displayLayout](../static/layout.js) 的初稿。Windows、Node.js 24.15.0、Edge 159.0.4402.78、playwright-core 1.66.1。标题比对依赖系统字体。

## 如何评分

1. **字符准确率**。逐行去掉 Unicode 空白，保留繁简、大小写、标点和全半角。每页按输出顺序拼接，计算字符级 Levenshtein 距离，增、删、替换各计一次。准确率为 1 − 所有页面编辑次数之和 / 参考字符总数。它也体现读序错误。
2. **整行与读序 F1**。保留非空行，只有去空白后文字完全相同才算整行命中。逐页取两行序列的最长公共子序列长度，顺序颠倒、漏行、拆行和合行都会影响得分。各页命中数之和乘二，除以参考行数与输出行数之和。
3. **行框定位 F1**。逐页比对预测框与参考框，交并比（IoU）严格大于 0.5 视为命中，一个参考框最多计一次。本组参考框互不重叠，因此一个预测框不可能同时命中两个参考框。按同一 F1 公式汇总，不检查框内文字。纯文本没有几何输出，记为缺项。

例如 RapidOCR 的双栏行框全部命中，却会把两栏横着交替读。行框分数不能说明读序或字形正确。样页无复杂插图、透印、竖排或手写，未检验真实文献的版面复刻质量，未比较人工校改耗时。

## 离线复算

在仓库根目录运行。只需 Python 3.10 或以上版本的标准库，无需引擎或联网。评分程序会打印每组和总体的分母、编辑次数及三项分数。最后一条命令用同一批记录重画首页图表。

```sh
python benchmark/test_score.py
python benchmark/score.py
python benchmark/chart.py
```

## 重新识别

重新运行会更新对应输出。要与存档对照，先单独复制这份目录。使用随附 PNG 即可。需要重新排字时，在有上述 Windows 字体和 Pillow 13.0.0 的环境下运行 `python benchmark/render.py`。

**浏览器版及 Tesseract.js** 需要 Edge。运行器在全新浏览器上下文中以本地构建文件响应请求，拒绝外部来源，只对测试实例添加结果采集代码。

```sh
npm ci
npm run build
npm install --no-save --package-lock=false playwright-core@1.66.1
node benchmark/web.cjs
```

**RapidOCR** 可独立运行。实测采用 Python 3.12.11。

```sh
python -m pip install rapidocr-onnxruntime==1.4.4
python benchmark/local.py rapid
```

**OvisOCR3 与对读本机** 依赖已安装模型的本机环境及外部校勘程序，仓库不分发这些权重和完整环境。以下 PowerShell 命令适用于与连接器相同的目录布局。应在空的 ovis-raw 目录下开始，避免读到旧稿。校勘程序可复用本机识别缓存。

```powershell
$pages = (Get-ChildItem benchmark/pages/*.png).FullName
& E:/OvisOCR3/ocr.ps1 @pages --output benchmark/ovis-raw
python benchmark/local.py ovis
& "$HOME/.codex/skills/historical-document-ocr/scripts/run.ps1" @pages --out benchmark/ovis-raw/batch
python benchmark/local.py desk
python benchmark/score.py
```

[左图右稿的实例](proof.png)来自同一批次第二页，打开候选后截图，没有确认或改写。截图与样页只用于项目文档，不进入站点构建。

## 原位嵌字实验

来源为[《申报》1912 年 12 月 1 日第 11 版](https://archive.org/details/shenbao-1912.12-324/page/n10/mode/1up)。使用项目中的 [2,975 × 4,623 原图](../static/papers/sh11-native.webp)与[650 枚已核字样](press-samples.json)。复算前验证图像摘要。每枚记录只保留编号、字码、分组、取样框。字码和字框已知，因此本实验不计入 OCR 准确率。

### 整版改动范围

[整版脚本](page.mjs)使用报刊预设分区，调用产品的 prepareRepairs、localPlans 和 inlayCanvas，在浏览器中按默认同号策略生成原位稿。对比原图和合成画布全部 13,753,425 个像素的 RGBA 通道。保留原印 588 处，单枚修补 7 处，多枚修补 55 处。实际变化 1,381 个像素，62 个修补框的并集之外为零。[逐字决定与原因](page-result.json)

### 模拟磨损与回嵌

为取得可比的加损前原印，按核样记录顺序，每个字种取第一枚具有至少三个同组、同字且与目标框不相交的候选参照的字样，共 48 枚。随机种子 314159。每枚加 8 类损伤，每类两档。另保留一轮未加损对照。各轮只有目标字被加损，同版参照保持原状。修补器看不到加损前的目标、相交的供字和损伤掩码。

[复算脚本](inlay.mjs)使用现有[加损程序](../tools/ink-wear.mjs)和[单字对照程序](../tools/ink-recovery.mjs)，比较受损输入、整字择样及局部修补。整字策略可选单枚、融合或保留。局部策略按同字配准后只修有支持的差异。拒绝改动也计入均值。单字实验在取样框内进行，整版的邻字保护另由上面的整版检查验证。

| 模拟损伤 | 受损输入 | 整字择样 | 局部修补 | 改善 / 下降 |
| --- | ---: | ---: | ---: | ---: |
| 局部缺口 | 93.67% | 90.61% | 95.93% | 75 / 5 |
| 断画 | 94.59% | 90.93% | 95.94% | 56 / 12 |
| 针孔 | 88.47% | 85.87% | 89.33% | 16 / 8 |
| 褪墨 | 80.07% | 79.75% | 87.48% | 73 / 2 |
| 边缘磨蚀 | 91.27% | 88.38% | 91.54% | 27 / 11 |
| 洇墨 | 90.59% | 88.22% | 91.73% | 39 / 11 |
| 污点 | 92.72% | 90.34% | 95.46% | 70 / 3 |
| 混合 | 75.97% | 76.15% | 77.11% | 33 / 1 |
| **加损 768 次** | **88.42%** | **86.28%** | **90.56%** | **389 / 53** |
| 未加损 48 次 | 100.00% | 93.20% | 99.68% | 0 / 7 |

灰度小于 128 视为墨迹。逐次计算 Dice，即两图共同墨迹像素数的两倍除以各自墨迹像素数之和，各次等权平均。改善和下降均比较局部修补与受损输入，另有 326 次持平。[全部 816 条记录与供字编号](ink-scores.json) · [三枚字的实际二值笔画](inlay.svg)

图中挑选了两个改善明显的例子和一个下降例子，分别为编号 42、270 和 564 的第二档损伤。该版曾用于开发调试，且同一枚印迹反复加损。这是同版回归实验，不能据此估计陌生报纸的成功率。真实旧报没有磨损前的答案，遇到异形、细笔和自然断口尤其需要人工核对。

在仓库根目录安装上文的 playwright-core 和 Edge 后执行以下命令。两项测试只读取本地材料，重新生成结果 JSON 和嵌字图。

```sh
node benchmark/page.mjs
node benchmark/inlay.mjs
```

## 本机计时

在同一台 Windows 电脑上，从三种版式各取一张（print-1、blur-2、columns-4），按此顺序单批执行。用 Pillow 无损重存，并逐像素验证一致。先运行 OvisOCR3 plain_ocr，再启动对读本机普通校勘批次，两次均重新启动模型进程。校勘日志确认 3 页全部重新计算。环境沿用上文，GPU 为 RTX 4060 Laptop。模型在本机运行，部分算子回退到 PyTorch 实现。

| 处理范围 | 三页总耗时 |
| --- | ---: |
| OvisOCR3 纯文本与分数 | 19.59 秒 |
| 对读本机批次，含识别、复读、定位、回排及校勘页 | 22.67 秒 |

[计时脚本](timing.ps1)用 Stopwatch 从调用本机脚本计到返回，含进程启动、模型加载和写盘。不计准备图片、打开浏览器、人工校改或后续集字嵌字。只测一轮，未控制操作系统文件缓存、温度与后台负载，顺序也可能影响时间。这个差值不能当作固定开销或模型速度排名。[本次记录](timing.json)

已安装上述本机环境时，可在新工作目录运行 `pwsh -NoProfile -File benchmark/timing.ps1`。结果写入 benchmark/ovis-raw/timing。若本机已有同一批次缓存，须以 computed 字段判断实际重算页数，缓存复用的结果不宜直接比较。

## 馆藏扫描件

主测试每部取同一数字化文件第 12、13 张书影。日文为对开，取右页的正文起首六列，波兰语与立陶宛语各取页码以下六行。先向文献导入提交整幅 JPG，再独立提交选段 PNG。整幅输出保存在各记录的 page 字段。选段输出保存在 document 和 press，不能用选段分数推断整页精度。数字化项目与版本如下。

- **日语**　夏目漱石《吾輩ハ猫デアル》上，[日本国立国会图书馆 PID 888725](https://ndlsearch.ndl.go.jp/books/R100000039-I888725)，[Wikimedia Commons 扫描卷一](https://commons.wikimedia.org/wiki/File:NDL888725_吾輩ハ猫デアル_上_part1.pdf)。按 1,920 像素宽取图，右页印页 14、16。另取第 14、15 张书影的右页（印页 18、20）做浏览器追加测试。以大图复看印迹，印页 16 第三列的「强いた極つて」按所见字形转录。
- **波兰语**　Bolesław Prus，Lalka，第一卷，华沙，1890，[Polona 扫描本](https://commons.wikimedia.org/wiki/File:PL_Bolesław_Prus_-_Lalka_Tom1.djvu)。按 1,280 像素宽取图，印页 2、3。
- **立陶宛语**　Jonas Basanavičius 编，Lietuviškos Pasakos Yvairios，第一卷，芝加哥，1903，[HathiTrust hvd.32044100885953](https://babel.hathitrust.org/cgi/pt?id=hvd.32044100885953) · [扫描本](https://commons.wikimedia.org/wiki/File:Jonas_Basanavičius_-_Lietuviškos_Pasakos_Yvairios_Dalis_I.djvu)。按 1,280 像素宽取图，印页 12、13。

JPG 是 Wikimedia Commons 的原样分页预览，保留装订、纸色与噪点。仓库不含整本 PDF 或 DjVu。[来源清单](scans/sources.json)列出取图链接、扫描序号、印页、JPG 的 SHA-256 和选段坐标。框为左、上、右、下，右下边界不含在内。用原始像素尺寸截取 PNG，未重新排印、调色、增强或纠斜。

### 六段复算结果

每格为编辑次数与字符准确率。末栏在日文列出改版前的浏览器结果，西文列出误选英语字库的结果。浏览器文献导入与报刊单栏的选段读数相同。

| 整幅 | 选段 | 字数 | 浏览器 | 通用本机 | OvisOCR3 | 本机 NDLOCR-Lite | 旧版或英语字库 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [日语 14](scans/ja12.jpg) | [六列](scans/ja12.png) | 202 | 4 · 98.02% | 25 · 87.62% | 25 · 87.62% | 2 · 99.01% | 63 · 68.81% |
| [日语 16](scans/ja13.jpg) | [六列](scans/ja13.png) | 107 | 5 · 95.33% | 24 · 77.57% | 24 · 77.57% | 3 · 97.20% | 42 · 60.75% |
| [波兰语 2](scans/pl12.jpg) | [六行](scans/pl12.png) | 211 | 1 · 99.53% | 7 · 96.68% | 7 · 96.68% | — | 7 · 96.68% |
| [波兰语 3](scans/pl13.jpg) | [六行](scans/pl13.png) | 249 | 4 · 98.39% | 12 · 95.18% | 12 · 95.18% | — | 24 · 90.36% |
| [立陶宛语 12](scans/lt12.jpg) | [六行](scans/lt12.png) | 274 | 16 · 94.16% | 14 · 94.89% | 14 · 94.89% | — | 27 · 90.15% |
| [立陶宛语 13](scans/lt13.jpg) | [六行](scans/lt13.png) | 268 | 9 · 96.64% | 10 · 96.27% | 10 · 96.27% | — | 32 · 88.06% |

[通用本机与 OvisOCR3](scans/local.json) 用相同的六幅 JPG 和六张 PNG 分两批独立运行。每份输入都记录了 SHA-256。通用本机以 OvisOCR3 起稿，RapidOCR 提供异读和行框，未经人工采纳的候选不改写正文。忽略空白后，12 份输出逐一相同。在同一台 RTX 4060 Laptop GPU 机器上，先跑 OvisOCR3 纯文本用时 186.02 秒，再跑通用本机用时 202.57 秒，含校勘材料生成，多用 16.55 秒。[单次计时](scans/timing.json)包含启动开销，不能据此估算稳定吞吐量。

浏览器用 Tesseract 定位，在单独的工作线程里用 [NDLOCR-Lite](https://github.com/ndl-lab/ndlocr-lite) 2.0 的 PARSeq 逐行复读。只加载 50 字行模型，保留 Tesseract 候选。超过 50 字或复读置信度不足的行沿用基础流程。日语两段整行与读序 F1 从 0 升至 66.67%，专用本机为 83.33%。[模型转换和署名](../static/japanese/NOTICE.txt)

### 日文追加两段

同一册后续两张书影各取右页起首四列，独立于前六段。只跑新旧浏览器，整幅初稿仍不计分。

| 整幅 | 选段 | 字数 | 改版前 | 新版 |
| --- | --- | ---: | ---: | ---: |
| [日语 18](scans/ja14.jpg) | [四列](scans/ja14.png) | 136 | 42 · 69.12% | 3 · 97.79% |
| [日语 20](scans/ja15.jpg) | [四列](scans/ja15.png) | 113 | 36 · 68.14% | 0 · 100% |
| 合计 | 八列 | 249 | 78 · 68.67% | 3 · 98.80% |

整行与读序 F1 从 0 升至 75.00%。[浏览器改版前](scans/previous.json)保存四个选段的原读。

### 计分口径

[参考稿](scans/reference.json)按书影逐行转录并回看字形，未经第二人独立校订。空白不计，保留大小写、标点、行末断词线和原拼写。日文重复号用一个「〱」，拖长音用「ー」。NDLOCR-Lite 原读为「〳〵」和「-」「―」，严格按字符距离共计五次编辑。立陶宛文按原印保留「ē」，第 12 页第四行第二处「įējo」的中间字母墨迹残缺，参考同页第一行暂录「ē」。小样本及字符编码选择都会影响结果。

按选段分别计算距离后汇总编辑数，除以同语种的总字符数得到 CER。整行与读序 F1 按上文的最长公共子序列方法计分，换行错位和变音符号错误都会使整行失配。没有给整幅图或选段标注行框，故不报行框 F1。

[浏览器逐行输出](scans/browser.json) · [NDLOCR-Lite 主读](scans/ndl.json) · [在线对读](https://duidu.fluorescentmice.fun/samples#ja12)

### 复测步骤

从仓库根目录运行。前两条只读已有记录并重绘 README 图表，不需要 OCR 环境。

~~~sh
python benchmark/score_scans.py
python benchmark/chart.py
~~~

复跑浏览器需先按上文安装 Playwright 和构建站点。本次用 Edge 159.0.4402.78，日文用 jpn_vert，波兰语用 pol，立陶宛语用 lit。运行 `node benchmark/scans.cjs` 读取固定图像并写出浏览器结果。需要从 JPG 重新提取选段时加 `--extract`，仅重新取图用 `--extract --extract-only`。不同版本的 JPEG 解码器可能造成像素差异。

复跑通用本机与 OvisOCR3 需要已配置的 OvisOCR3 和 historical-document-ocr 环境。检查 [PowerShell 脚本](scans_local.ps1)中的两个本机入口，确保 benchmark/ovis-raw/library 尚不存在，脚本会新建该目录。运行 `pwsh -NoProfile -File benchmark/scans_local.ps1` 后执行 `python benchmark/import_scans.py`。导出脚本核对输入、检查截断，仅发布文字、输入摘要和计时。

日文连接器使用 NDLOCR-Lite 2.0 CPU。带 Pillow 的 Python 运行 `python benchmark/scans_ja.py <本机引擎根目录> --review` 复测日文。OvisOCR3 对两段分别匹配 6/6、4/6 行，匹配仅表示能对齐，两行未能复核。保存和计分只用主读。整幅图仅运行主读，省去 `--review` 可对选段也仅运行主读。

## 日语印刷页

同一段自拟日文用 Noto Serif JP 38 px 排成六行或六列，竖排从右起。用 Edge 159.0.4402.78 的原生竖排处理括号、标点和长音符号。两张图各 80 字，共用参考原文，独立于中文和西文计分。图中的藏书印是正文里的引文，没有模拟印章图像。

| 原图 | 文献浏览器 | 报刊单栏 | Tesseract.js 原读 | 本机 NDLOCR-Lite |
| --- | ---: | ---: | ---: | ---: |
| [横排](languages/ja-horizontal.png) | 0 / 100% | 0 / 100% | 1 / 98.75% | 0 / 100% |
| [竖排右起](languages/ja-vertical.png) | 0 / 100% | 0 / 100% | 2 / 97.50% | 0 / 100% |

每格为全页编辑次数与字符准确率。按阅读顺序拼接各行，忽略空白，保留新旧字、假名及标点。浏览器使用 jpn 或 jpn_vert 定位后由 PARSeq 复读，报刊按实际排向框全页为一个正文栏。本机通过 local/ndl.py 在 CPU 上运行 NDLOCR-Lite 2.0，不启用 OvisOCR3 复核。两种排向都保留了六行读序。清晰排印页只检验这两份输入，不能推断磨损旧书、手写和旁注的表现。

[逐字对照](https://duidu.fluorescentmice.fun/samples#ja-vertical) · [浏览器和报刊输出](languages/japanese.json) · [本机输出](languages/ndl.json) · [对照图](languages/japanese.svg)

安装上文浏览器依赖、构建后运行 `node benchmark/japanese.cjs`。仅在需要重新排印时追加 `--render`。已配置日文连接器的用户可用带 Pillow 的 Python 执行 `python benchmark/ja_local.py <本机引擎根目录>`。从仓库已有记录复算编辑次数、生成图表只需 `python benchmark/chart.py`。

## 多语种样页

在 Windows 的 Edge 159.0.4402.78 中，用站点自带的 Noto Serif 32 px 排印三段自拟短文，每张 1,050 × 410 像素、六行。普通文献用浏览器的 readFiles 分别选择对应语种和英语。报刊调用同一构建中的 press-ocr.js，每页作为单一横排正文栏，用对应语种识别。各组保留自动输出，未校改。英语字库仅用来展示选错语言对转录的影响。

| 样页 | 参考字符 | 文献英语字库编辑次数 | 文献对应字库编辑次数 | 报刊对应字库编辑次数 |
| --- | ---: | ---: | ---: | ---: |
| [波兰语](languages/pol.png) | 184 | 32 | 0 | 0 |
| [立陶宛语](languages/lit.png) | 184 | 23 | 0 | 0 |
| [拉脱维亚语](languages/lav.png) | 188 | 29 | 0 | 0 |

按页去掉空白后计算字符编辑距离，原大小写、标点、变音符号和长音符号都计分。三张清晰样页只用来检查字库与识别路径，独立于 18 张中文样页。请勿据此推断真实书刊的准确率。

另有[项目开发记录](../DEVLOG.md)中的立陶宛语书页测试。图梅纳斯 2002 年专著印页 156、190、203、217 各取一段，对照 PDF 文字层，忽略空格和断词线。在 1,705 个字符中，英语字库的编辑距离为 195，立陶宛语为 48。原书抽样采用不同计分规则，本轮没有重跑，也没有计入上表。

[逐行原文与三路读数](languages/results.json) · [测试脚本](languages.cjs) · [地名对照图](languages/names.svg)

安装上文的浏览器依赖并构建后，运行 `node benchmark/languages.cjs` 读取随附 PNG，运行 `python benchmark/chart.py` 复算编辑次数并重画图表。需要重新生成样页时才给第一条命令加 `--render`，重新排字受浏览器和字体版本影响。
