# 对读

[打开文献校勘台](https://duidu.fluorescentmice.fun)　｜　[接入本机识别](https://duidu.fluorescentmice.fun/#import)

原页在左，校勘稿在右。单击确认一字，右键查看异读。遇到难辨的字，可以沿扫描原字描红、修正笔画或按部件检索。进入首页的《说文解字叙》示例即可体验模拟分歧。

## 两种识别方式

- 图片和 PDF 在浏览器内用 Tesseract 识别简体中文和英文。PDF 页码从 1 开始，每批最多 20 页。单引擎低置信提示只作定位参考。
- 已安装本机对读环境的用户可直接导入批次文件夹，保留 OvisOCR3、RapidOCR 与字形比对结果。将 local 下的两个文件放在一起，Windows 运行 online.cmd 还可以启动已有的 historical-document-ocr 流程。脚本默认使用 E 盘的 OvisOCR3 环境，识别完成后将资源管理器选中的目录拖到网页即可。

## 数据

Cloudflare 仅托管浏览器应用与识别资源。书架、原图和草稿按浏览器保存。清除网站数据前请导出校勘文本。网页端与本机版独立存稿，导入不会读取其他浏览器或本地页面的未导出草稿。字库来源见 [许可说明](static/credits.txt)。

## 开发

使用 Node.js 24，依次运行 `npm ci`、`npm test`、`npx wrangler dev --local`。执行 `npm run deploy` 构建并发布 dist。请勿将扫描批次、字体文件、密钥或模型权重加入仓库。


## 字体识别

在首页打开[字体识别](https://duidu.fluorescentmice.fun/identify)，粘贴一行横排截图，输入对应原字。校勘页的「字体识别」会直接读取当前行。左边列出可比较的字体，右边固定显示原稿和试排结果。数值是归一化字形的相似度，与 OCR 置信度无关。

简中、台湾、香港、日本四款 Noto Serif 由本站按需提供，其余系统字体依赖本机安装。选择字形差异大的样字有助于区分相近字体。

## 画板快捷键

- Ctrl+Z 撤销，Ctrl+Y 或 Ctrl+Shift+Z 重做。macOS 可使用 Command 代替 Ctrl。
- 手写和描红时，Backspace 或 Delete 退笔，Shift+Delete 清空，Ctrl+Enter 确认选字。
- 修形时，Delete 删选中点，Shift+Delete 删整笔。文字输入框保留系统编辑操作。
