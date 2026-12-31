# 对读 · 文献校勘与原位嵌字

[打开对读](https://duidu.fluorescentmice.fun/)　｜　[报刊版面](https://duidu.fluorescentmice.fun/press)　｜　[旧书扫描实测](#馆藏书影实测)　｜　[原图与识别稿](https://duidu.fluorescentmice.fun/samples)　｜　[多语种识读](#多语种识读)　｜　[使用手册](GUIDE.md)　｜　[评测与复算](benchmark/README.md)

一本旧报里的「力」字褪了墨。识别出它读作「力」之后，怎样让它回到原来的字位，还能保留本版的笔锋和墨色？

**对读可以从同一版报纸上找出另外几枚「力」，对齐笔画，只修补有依据的部分。** 原始扫描、校勘文本和修补图分别保存。读者可以回看每个字的出处，决定用哪一枚，或保留原印。

## 从同版集字到原位嵌字

![《申报》实测字样。模拟褪墨的力、洇墨的不和断画的骨，从左至右对照受损字、同版参照、局部修补和加损前原印。](benchmark/inlay.svg)

图中用 1912 年 12 月 1 日《申报》第 11 版的真实字样**模拟磨损**。「力」字借了同版另外三枚印迹，笔画重合度从 62.42% 升到 94.77%。「骨」字的修补却损伤了原有笔画，应该保留原印。右端的加损前原印只供评分。

- **按原位修补**　校勘台打开「集字 → 同字融合」，逐枚核准原位和供字。进入「原位嵌字」，对照局部修补、整字替换和保留原印。缺少可靠参照时保留原印，可下载修补图与核样记录。
- **按原版重排**　在「版面 → 消除与嵌字」中框选横排、竖排或弧形字行。可以回嵌原字，也可以按原稿匹配字体、字距和字宽。遇到插图先圈定保护区，再检查纸纹和网点。
- **把释文和图像分开**　原书的异体、旧称乃至误植都可能是证据。改校勘稿、修补印迹或给词典加规范名，各有独立的用途。发布修补图时请标明处理范围，并保留原扫描供复核。

[打开报刊版面](https://duidu.fluorescentmice.fun/press) · [同版集字操作](GUIDE.md#同版集字) · [匹配原稿字体](GUIDE.md#按原稿匹配字体)

### 修了哪些地方，修得怎样

**原版检查**　在同一版 650 枚已核字样上，55 处用多枚参照修补，7 处用单枚，588 处保留。对比整版 1,375 万余个像素，实际改动 1,381 个，**修补字框外改动为零**。原报没有磨损前的底稿，这项检查只回答改动范围。

**模拟磨损**　选 48 个不同的字，分别施加 8 类损伤、每类 2 档，共 768 次。平均笔画重合度（Dice）从 **88.42% 升至 90.56%**，整字替换策略为 86.28%。局部修补有 389 次改善、326 次持平、53 次下降。另有 48 枚未加损对照，其中 7 枚的笔画发生变化。逐字复核仍然必要。

[查看《申报》原图、逐字取舍与复算方法](benchmark/README.md#原位嵌字实验)

## 一个字，为什么要对着原页读

[《校勘札记》样页](benchmark/pages/blur-2.png)第一行写的是「甲本作**晴**，乙本作**睛**」。缩小、模糊后，OvisOCR3 把两处都读成了「睛」。句子依然通顺，两种版本的差别却消失了。

![对读本机校勘台实测。左侧框出原字，右侧保留初稿，候选菜单列出晴和睛。](benchmark/proof.png)

本机复读在第一处提出了「晴」，字形比对也支持这个读法。图中的 60% 和 40% 是候选的加权票数。**校勘者确认之前，初稿仍是「睛」。** [查看这行的两份读法和字形票](benchmark/variants.json)

做文献整理时，原书的异体、旧称乃至误植都可能是证据。对读把原字、机器读法和人的判断分开保存。词典可以把「着物」关联到「和服」，正文仍照原书写。遇到串栏，先核阅读顺序，再逐字校正。

## 馆藏书影实测

夏目漱石笔下的「大きな猫」，旧版浏览器读作「大きな洛」。新版先定位每列，再用日文印刷模型逐列复读。「猫」读对了，原来的读法也保留在校勘候选里。两段竖排正文的字符准确率从 **66.02% 提升到 97.09%**。

三部旧书各取连续两张扫描，先把整张图送入「对读」，再从每张图的正文开头取六行或六列单独识别。**下图只统计逐字核过的六段，共 1,311 字。** 整页初稿保留页码、错序和漏读，未计分。

![馆藏书影选段。浏览器日语、波兰语、立陶宛语字符准确率为 97.09%、98.91%、95.39%。通用本机与 OvisOCR3 分别为 84.14%、95.87%、95.57%。日语专用本机为 98.38%。](benchmark/scans/accuracy.svg)

**为什么通用本机和 OvisOCR3 同分？** 通用本机用 OvisOCR3 起稿，另做行框定位和异读比对，留给人核定。把同样的六张整图和六张选段分别跑完两套流程，忽略空白后，12 份初稿的文字逐一相同。[逐行核对两套输出](benchmark/scans/local.json) · [耗时与复测方法](benchmark/README.md#六段复算结果)

### 日语 · 夏目漱石《吾輩ハ猫デアル》上卷

[日本国立国会图书馆藏本](https://ndlsearch.ndl.go.jp/books/R100000039-I888725)，取右页从右向左的六列。下方是两次整幅输入，点击书影可看大图。页码链接直达整幅识别稿。

| [印页 14 · 整幅初稿](https://duidu.fluorescentmice.fun/samples#ja12/page) | [印页 16 · 整幅初稿](https://duidu.fluorescentmice.fun/samples#ja13/page) |
| --- | --- |
| [![日文第 14、15 页原扫描](benchmark/scans/ja12.jpg)](benchmark/scans/ja12.jpg) | [![日文第 16、17 页原扫描](benchmark/scans/ja13.jpg)](benchmark/scans/ja13.jpg) |

| [印页 14 · 计分区域](https://duidu.fluorescentmice.fun/samples#ja12) | 第一列 · 新旧读法 |
| :---: | --- |
| [<img src="benchmark/scans/ja12.png" width="116" alt="原页右起六列">](benchmark/scans/ja12.png) | **新版浏览器与本机 NDLOCR-Lite**<br>に大きな猫が前後不覺に寐て居る。彼は吾輩の近付くのも一向心付かざる<br><br>**浏览器 · 改版前**<br>大きな洛が前後不発に寮て居る波は吾胡の近付くの6も一向心作かぎる |

两段共 309 字。浏览器需要的编辑从 **105 次降至 9 次**，12 列中有 8 列文字和读序都对。本机日文专用引擎 NDLOCR-Lite 需要 5 次编辑，差异都在重复符号和长音记号上。通用本机与 OvisOCR3 各需 49 次。原印「强いた極つて」里的「た」按[印页 16 第三列](https://duidu.fluorescentmice.fun/samples#ja13)照录。

**再翻两页**　同一册的[印页 18](https://duidu.fluorescentmice.fun/samples#ja14)和[印页 20](https://duidu.fluorescentmice.fun/samples#ja15)各取右起四列，共 249 字。浏览器从 78 次编辑降至 3 次，字符准确率从 68.67% 升至 **98.80%**。这两段只比较新旧浏览器，单独计分。它们不能代表其他书体或版本。

### 波兰语 · Bolesław Prus《Lalka》第一卷

[Polona 藏本，华沙，1890 年](https://commons.wikimedia.org/wiki/File:PL_Bolesław_Prus_-_Lalka_Tom1.djvu)。两段共 460 字，选波兰语字库需要 5 次编辑，误选英语字库需要 31 次。

| [印页 2 · 整页初稿](https://duidu.fluorescentmice.fun/samples#pl12/page) | [印页 3 · 整页初稿](https://duidu.fluorescentmice.fun/samples#pl13/page) | [印页 3 · 前六行](https://duidu.fluorescentmice.fun/samples#pl13) |
| :---: | :---: | :---: |
| [<img src="benchmark/scans/pl12.jpg" width="128" alt="Lalka 第 2 页原扫描">](benchmark/scans/pl12.jpg) | [<img src="benchmark/scans/pl13.jpg" width="128" alt="Lalka 第 3 页原扫描">](benchmark/scans/pl13.jpg) | [<img src="benchmark/scans/pl13.png" width="510" alt="第 3 页计分区域">](benchmark/scans/pl13.png) |

**第五行原印**　stauracyi, sklep zostawił na Opatrzności boskiej,<br>
**浏览器初稿**　stauracyi, sklep zostawil na Opatrzności boskiej,<br>
**通用本机与 OvisOCR3**　stauracji, sklep zostawiał na Opatrzności boskiej,

浏览器丢了「zostawił」末尾的斜画。本机和 OvisOCR3 把行首的「stauracyi」改成了「stauracji」，还多读了一个「a」。按原书拼写和断行核算，浏览器 **98.91%**，通用本机和 OvisOCR3 均为 **95.87%**，各需 19 次编辑。

### 立陶宛语 · Jonas Basanavičius《Lietuviškos Pasakos Yvairios》第一卷

[HathiTrust 书影，芝加哥，1903 年](https://commons.wikimedia.org/wiki/File:Jonas_Basanavičius_-_Lietuviškos_Pasakos_Yvairios_Dalis_I.djvu)。两段共 542 字，选立陶宛语字库需要 25 次编辑，误选英语字库需要 59 次。

| [印页 12 · 整页初稿](https://duidu.fluorescentmice.fun/samples#lt12/page) | [印页 13 · 整页初稿](https://duidu.fluorescentmice.fun/samples#lt13/page) | [印页 12 · 前六行](https://duidu.fluorescentmice.fun/samples#lt12) |
| :---: | :---: | :---: |
| [<img src="benchmark/scans/lt12.jpg" width="128" alt="立陶宛故事集第 12 页原扫描">](benchmark/scans/lt12.jpg) | [<img src="benchmark/scans/lt13.jpg" width="128" alt="立陶宛故事集第 13 页原扫描">](benchmark/scans/lt13.jpg) | [<img src="benchmark/scans/lt12.png" width="510" alt="第 12 页计分区域">](benchmark/scans/lt12.png) |

**第一行原印**　vērē, o paskui ji įējo į tą stubą ir viskas buvo teip, kaip<br>
**浏览器初稿**　vėrč, o paskui ji įėjo į tą stubą ir viskas buvo teip, kaip<br>
**通用本机与 OvisOCR3**　vērē, o paskui ji iējo i tā stubā ir viskas buvo teip, kaip

浏览器漏读了「ē」上的长音符，本机和 OvisOCR3 读对了「vērē」，却把「į」读成了「i」。通用本机和 OvisOCR3 均为 **95.57%**，各需 24 次编辑，比浏览器的 **95.39%** 少 1 次。三者都只有 2 行文字和次序完全正确。

[切换原图、选段与识别方式](https://duidu.fluorescentmice.fun/samples) · [书影来源、逐段得分及复测步骤](benchmark/README.md#馆藏扫描件) · [未校改的浏览器输出](benchmark/scans/browser.json) · [改版前的日文初稿](benchmark/scans/previous.json) · [日文本机输出](benchmark/scans/ndl.json)

## 多语种识读

下列八张[合成样页](https://duidu.fluorescentmice.fun/samples#ja-vertical)用来单独检查排向、语言字库和版式。它们与上面的馆藏书影分开计分。

### 日语横排与竖排

同一页里，正文用新字「図書館」，藏书印的引文却用旧字「圖書館」。把它们都录成「図書館」，就丢掉了这处区别。

| [横排 · 查看初稿](https://duidu.fluorescentmice.fun/samples#ja-horizontal) | [竖排右起 · 查看初稿](https://duidu.fluorescentmice.fun/samples#ja-vertical) |
| :---: | :---: |
| [<img src="benchmark/languages/ja-horizontal.png" alt="横排原图，第三行保留圖書館" width="460">](benchmark/languages/ja-horizontal.png) | [<img src="benchmark/languages/ja-vertical.png" alt="竖排原图，从右数第三列保留圖書館" width="213">](benchmark/languages/ja-vertical.png) |

![日语合成印刷页。浏览器复读和本机 NDLOCR-Lite 在横竖两页都保留了圖書館和小さな。](benchmark/languages/japanese.svg)

以上是同一段自拟短文的两种排印，每页 **80 字**。Tesseract 原读横排错 1 字、竖排错 2 字。新版浏览器文献导入、报刊单栏和本机 NDLOCR-Lite 在两页都保留了新旧字的区别，忽略空白后与参考稿一致。手写、连绵假名和带振假名的书页需要另测。

导入时选择「日语 · 横排」或「日语 · 竖排右起」。首次复读需下载约 20 MB 的印刷模型和运行库，图像留在浏览器内。下载失败或行文过长时，保留基础识别结果。遇到旧字，在「日文」面板对着原图核字，将现代写法留作检索参考。[日文字形与手写查字](GUIDE.md#日文字形) · [原始读数和复测步骤](benchmark/README.md#日语印刷页)

### 波兰语与波罗的海语言

**波兰语、立陶宛语、拉脱维亚语**各有独立的浏览器 OCR 字库。做地名、人名和书目索引时，一个附加符号就可能改变检索结果。比如同一行波兰文，英语字库把城市名 Łódź 读成了 L6dz。

![文献导入实测。换用对应字库后，Łódź、Klaipėda、Rīga 和 Liepāja 都保留了原拼写。三张样页的字符编辑次数分别从 32、23、29 降到 0。](benchmark/languages/names.svg)

三张清晰的合成样页共 556 个非空白字符。选用对应语种后，文献导入和报刊横栏均与参考文本一致。图中显示首行地名，编辑次数按整页统计。旧书的印刷、断词和扫描质量都会影响结果。

- **文献**　导入图片或 PDF，选「浏览器本地识别」，再选书页的主要语言。
- **报刊**　打开「版面」，在「识别字库」中选择语言，按横排框选正文栏。跨语言的栏目可分开识别。
- **其他语言**　西文还支持英语、俄语、德语、法语和西班牙语。中文可用中英混排，报刊可选简体或繁体。日文印刷页可选横排或竖排右起。

| [波兰语 · Łódź](https://duidu.fluorescentmice.fun/samples#pol) | [立陶宛语 · Klaipėda](https://duidu.fluorescentmice.fun/samples#lit) | [拉脱维亚语 · Rīga](https://duidu.fluorescentmice.fun/samples#lav) |
| --- | --- | --- |
| [![波兰语测试原页](benchmark/languages/pol.png)](benchmark/languages/pol.png) | [![立陶宛语测试原页](benchmark/languages/lit.png)](benchmark/languages/lit.png) | [![拉脱维亚语测试原页](benchmark/languages/lav.png)](benchmark/languages/lav.png) |

[查看三种语言的样页与逐行结果](benchmark/README.md#多语种样页) · [分区识别与校对提示](GUIDE.md#西文识别与排印)

## 试读一页

1. 打开[校勘台](https://duidu.fluorescentmice.fun/)，点击《说文解字叙》示例体验模拟分歧，或拖入自己的图片、PDF。普通印刷页可直接选「中英混排」。
2. 左右方向键移到疑字，右键或 Shift+F10 查看候选。难字可用「手改」描红、拆字或按笔顺检索。阅读报刊时，先在「版面」中划分栏目并检查先后。
3. 用「保存」在当前浏览器记住进度。用「下载」另存本页或全卷，注音、校勘词典可单独导出。换设备或清除站点数据前请先下载。

浏览器版在本机浏览器内识别。已有 OvisOCR3 校勘环境的用户可以[接入本机引擎](https://duidu.fluorescentmice.fun/#import)，由本机程序生成初稿和异读。两种方式都在本机处理扫描件，书架和草稿按浏览器保存。[识别方式与连接器设置](GUIDE.md#识别方式)

## 对读与 OvisOCR3 的分工

对读本机版用 OvisOCR3 起草正文，再用 RapidOCR 定位行框、提供异读，用字形比对辅助核查。本次 18 页的两份初稿逐页去掉空白后完全相同，字符准确率均为 **96.84%**。候选留给校勘者判断，没有自动替换。上面的同版集字和嵌字另在报刊工作台完成。

| 同一批输入 | OvisOCR3 纯文本模式 | 对读本机校勘流程 |
| --- | --- | --- |
| 18 页文字初稿 | 50 次字符编辑 | 50 次字符编辑 |
| 18 页回到原图 | 该模式不输出行框 | 126 个参考行框全部命中 |
| 另取 3 页单批计时 | 19.59 秒 | 22.67 秒，含复读、定位、生成校勘页 |

这次多用 **3.08 秒**。计时包含启动与加载，不含人工校勘和后续嵌字。单机单轮只能说明本次开销。[计时条件与脚本](benchmark/README.md#本机计时)

## 同页 OCR 实测

用六篇自拟短文分别排成清晰单栏、缩小模糊页和横排双栏，共 **18 页、1,581 个字符、126 行**。五路结果使用相同 PNG，均取自动初稿，未手动分栏或改字。首页演示稿没有参与计分。

| [清晰单栏 · 渡口纪事](https://duidu.fluorescentmice.fun/samples#print-1) | [缩小模糊 · 校勘札记](https://duidu.fluorescentmice.fun/samples#blur-2) | [横排双栏 · 新书目录](https://duidu.fluorescentmice.fun/samples#columns-4) |
| --- | --- | --- |
| [![清晰单栏原页](benchmark/pages/print-1.png)](benchmark/pages/print-1.png) | [![缩小模糊原页](benchmark/pages/blur-2.png)](benchmark/pages/blur-2.png) | [![双栏原页](benchmark/pages/columns-4.png)](benchmark/pages/columns-4.png) |

![分版式字符准确率。对读本机与 OvisOCR3 在清晰、模糊、双栏分别为 100%、99.81%、90.70%，对读浏览器分别为 90.13%、84.82%、40.80%。完整数字见评测记录。](benchmark/accuracy.svg)

浏览器版初稿的总体字符准确率为 **71.92%**。看版面时，RapidOCR 找全了行框，但双栏文字的先后顺序仍会出错。

![还原度对照。对读本机的整行与读序 F1 为 97.62%，行框定位 F1 为 100%。浏览器版分别为 45.14% 和 70.82%。](benchmark/fidelity.svg)

<details>
<summary>查看五路汇总数字与编辑次数</summary>

| 识别方式 | 字符准确率 | 编辑次数 | 整行与读序 F1 | 行框定位 F1 |
| --- | ---: | ---: | ---: | ---: |
| **对读 · 本机** | **96.84%** | 50 | 97.62% | 100.00% |
| OvisOCR3 纯文本 | 96.84% | 50 | 97.62% | 无行框 |
| RapidOCR · PP-OCRv4 | 80.39% | 310 | 84.92% | 100.00% |
| **对读 · 浏览器** | **71.92%** | 444 | 45.14% | 70.82% |
| Tesseract.js 原始识别 | 70.21% | 471 | 45.14% | 70.82% |

</details>

### 怎样读这些数字

- **字符准确率**按 1 − 字符错误率（CER）计算。保留标点、大小写和原字，去掉空白，按页计算增、删、替换次数后汇总。双栏先读完左栏再读右栏，串读也会扣分。
- **还原度**分两项。整行与读序要求文字、断行和先后都对。行框定位只看文字框和参考墨迹框能否对上，交并比须大于 0.5。两项均用 F1 衡量漏检和多检。这两项与前面的嵌字笔画重合度分别计分。
- **浏览器版**复用 Tesseract.js 的识别结果，经过标题与字框处理，总计少了 27 次字符编辑，整行与行框得分持平。
- **双栏最值得回看。** [《新书目录》](benchmark/pages/columns-4.png)里，本机初稿把右栏订购说明插进了左栏书目。仅这一页就产生了 49 次字符编辑。扫描多栏报纸时，建议先划栏。

这批合成短页只覆盖三种字体和横排简体中文。分数不能外推到真实旧报、竖排、繁体或手稿，也没有测人工校改后的准确率和用时。[逐版式分数、运行环境与复算命令](benchmark/README.md) · [样页](benchmark/pages) · [参考文本与行框](benchmark/reference.json)

## 按任务查阅

| 要做的事 | 入口 |
| --- | --- |
| 读日文旧字、振假名和手写字 | [日文字形](GUIDE.md#日文字形) · [校勘注音](GUIDE.md#校勘注音) |
| 整理报刊、切栏、核对同版字样 | [报刊版面](GUIDE.md#报刊版面) · [同版集字](GUIDE.md#同版集字) · [民国报刊用例](GUIDE.md#民国报刊用例) |
| 查书名、译者和版次 | [扉页核验](https://duidu.fluorescentmice.fun/metadata) · [著录与导出](GUIDE.md#扉页核验) |
| 比较字形、按原稿试排 | [字体识别](https://duidu.fluorescentmice.fun/identify) · [按原稿匹配字体](GUIDE.md#按原稿匹配字体) |
| 整理异名或迁移进度 | [校勘词典](GUIDE.md#校勘词典) · [画板快捷键](GUIDE.md#画板快捷键) |

## 本地开发

使用 Node.js 24，在仓库根目录运行以下命令。构建会检查日文模型，缺少时从正式站补齐并校验摘要。

```sh
npm ci
npm test
npm run build
npx wrangler dev --local
```

仅复算 OCR 分数可运行 `python benchmark/score.py`，无需模型。请勿提交私人扫描批次、密钥、未经许可的字体文件或模型权重。

[开发说明](GUIDE.md#开发) · [组件与字库许可](static/credits.txt) · [日文资源说明](static/japanese/NOTICE.txt) · [报刊用例来源](GUIDE.md#民国报刊用例)
