import {cpSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8').replace(/^\uFEFF/,'')
rmSync('dist',{force:true,recursive:true})
cpSync('static','dist',{recursive:true})
writeFileSync('dist/press.html',read('static/index.html')
 .replace('<html lang="zh-CN">','<html lang="zh-CN" data-press>')
 .replace('<title>对读　文献校勘台</title>','<title>报刊　对读</title>')
 .replace('href="/" aria-current="page"','href="/"')
 .replace('href="/press"','href="/press" aria-current="page"')
 .replace(/<select id="ocrLanguage".*?<\/select>/,'')
 .replace('打开一页文献','打开一版报刊')
 .replace('将扫描页与识别稿并排对读。遇到疑字，右键查看异读，或沿原字描红、拆字查找。','选一页报刊试读，或拖入自己的扫描件。对读会先分析版面，标出文字栏、标题和插图。')
 .replace(/<button disabled id="sample"[\s\S]*?<\/button>/,read('src/papers.html'))
 .replace('本机书架','本机报刊'))
let html=read('src/desk.html')
for(const [key,f] of Object.entries({PRESS_UI:'press.html',PRESS_STYLE:'press.css',CLIPS:'clips.js',INK_UI:'ink.html',INK_STYLE:'ink.css',INK_SCRIPT:'ink.js',SHAPE:'shape.js',SKIN:'scan.css',MODAL:'scan.html',PROCESSING:'scan.js'}))
 html=html.replace('__'+key+'__',()=>read('src/'+f))
writeFileSync('dist/read.html',html)
function vendor(path,name=path.split('/').pop()){
 cpSync('node_modules/'+path,'dist/vendor/'+name,{recursive:true})
}
for(const lib of ['pdfjs-dist','tesseract.js','tesseract.js-core'])vendor(lib+(lib==='tesseract.js'?'/LICENSE.md':'/LICENSE'),lib+'.txt')
for(const file of ['worker.min.js','tesseract.min.js']){
 vendor('tesseract.js/dist/'+file)
 vendor('tesseract.js/dist/'+file+'.LICENSE.txt')
}
for(const type of ['','-simd','-relaxedsimd'])vendor('tesseract.js-core/tesseract-core'+type+'-lstm.wasm.js')
for(const lang of ['eng','rus','deu','fra','spa','chi_sim','chi_tra','chi_sim_vert','chi_tra_vert'])vendor('@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz')
for(const file of ['pdf.min.mjs','pdf.worker.min.mjs'])vendor('pdfjs-dist/build/'+file)
for(const dir of ['cmaps','standard_fonts','wasm'])vendor('pdfjs-dist/'+dir)
writeFileSync('dist/LGPL.txt',JSON.parse(read('node_modules/spdx-license-list/licenses/LGPL-3.0-only.json')).licenseText)


import {printFonts} from './static/print-fonts.mjs'
vendor('polygon-clipping/dist/polygon-clipping.umd.min.js','polygon.js')
vendor('polygon-clipping/LICENSE.md','polygon-license.txt')
let sheet=''
const catalog=['sc','tc','hk','jp'].map(tag=>[tag,'noto-serif-'+tag])
catalog.push(['zen','zen-old-mincho'],['ship','shippori-mincho'],['wen','lxgw-wenkai-tc'],['sans','noto-sans-sc'],['thin','noto-serif-sc',300],['bold','noto-serif-sc',700])
catalog.push(['latin-serif','noto-serif',400,true],['baskerville','libre-baskerville',400,true],['roboto','roboto',400,true])
for(const {pkg,weight,font} of printFonts)catalog.push([pkg,pkg,weight,true,font[2]])
for(const [tag,name,weight=400,latin,alias] of catalog){
 const pkg='node_modules/@fontsource/'+name+'/'
 let css=read(pkg+(weight==='italic'?'400-italic':weight)+'.css').replace(/, url\([^)]*\.woff\) format\('woff'\)/g,'')
 if(alias)css=css.replace(/font-family:[^;]+;/g,"font-family:'"+alias+"';").replace(/font-weight: \d+/g,'font-weight: 400').replaceAll('font-style: italic','font-style: normal')
 else if(weight!==400)css=css.replaceAll("'Noto Serif SC'","'Duidu Serif "+weight+"'").replaceAll('font-weight: '+weight,'font-weight: 400')
 for(const [,file] of css.matchAll(/url\(\.\/(files\/[^)]+\.woff2)\)/g))
  cpSync(pkg+file,'dist/'+file)
 cpSync(pkg+'LICENSE','dist/files/LICENSE-'+tag+'.txt')
 sheet+=css
}
sheet+='@font-face{font-family:"LXGW Neo ZhiSong";src:url("/zhisong/LXGWNeoZhiSong.ttf") format("truetype");font-display:swap}'
writeFileSync('dist/fonts.css',sheet)
