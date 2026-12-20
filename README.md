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

