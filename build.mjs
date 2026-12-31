import {buildSamples} from './tools/build-samples.mjs'
import {cpSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {existsSync} from 'node:fs'
import {createHash} from 'node:crypto'

// Weights are not in Git. Check the local release files, or restore
// the exact matching models from the public build before replacing dist.
for(const [file,hash] of Object.entries({
 'print50.onnx':'fa173e2d538343a414687420164c7fc3182c9e62d0987e98fc828fb826ef6082',
 'hand.onnx':'b7c9f34122de14a5bf24a3eeaf6e404a5d00f29a1df64459b2c794c98a7de0c9',
 'kana49.onnx':'eb0553639577eabbedea5a9b17a9b0fb97a132f5f57e11bfeb8b857de26a66ee'
})){
 const path='static/japanese/'+file
 let bytes
 if(existsSync(path))bytes=readFileSync(path)
 else{
  const response=await fetch('https://duidu.fluorescentmice.fun/japanese/'+file,{signal:AbortSignal.timeout(120000)})
  if(!response.ok)throw Error('缺少日文识别模型 '+path)
  bytes=new Uint8Array(await response.arrayBuffer())
 }
 if(createHash('sha256').update(bytes).digest('hex')!==hash)throw Error('日文模型校验失败 '+path)
 if(!existsSync(path))writeFileSync(path,bytes)
}
const read=f=>readFileSync(f,'utf8').replace(/^\uFEFF/,'')
rmSync('dist',{force:true,recursive:true})
cpSync('static','dist',{recursive:true})
buildSamples()
const home=read('static/index.html').replace('__PAPERS__',read('src/papers.html'))
writeFileSync('dist/index.html',home)
writeFileSync('dist/press.html',home
 .replace('<html lang="zh-CN">','<html lang="zh-CN" data-press>')
 .replace('<title>对读　文献校勘台</title>','<title>报刊　对读</title>')
 .replace('id="modeSwitch"','id="modeSwitch" data-right')
 .replace('href="/" aria-current="page"','href="/"')
 .replace('href="/press"','href="/press" aria-current="page"'))
let html=read('src/desk.html')
for(const [key,f] of Object.entries({PRESS_UI:'press.html',PRESS_STYLE:'press.css',CLIPS:'clips.js',INK_UI:'ink.html',INK_STYLE:'ink.css',INK_SCRIPT:'ink.js',SHAPE:'shape.js',SKIN:'scan.css',MODAL:'scan.html',PROCESSING:'scan.js'}))
 html=html.replace('__'+key+'__',()=>read('src/'+f))
writeFileSync('dist/read.html',html)
const deskStyle=html.slice(html.indexOf('*{box-sizing'),html.indexOf('#status{white-space'))
const brand=html.match(/<a href="\/" class="brand".*?<\/a>/)[0]
writeFileSync('dist/metadata.html',read('src/metadata.html')
 .replace('__DESK__',()=>deskStyle).replace('__BRAND__',()=>brand)
 .replace('__CATALOG__',()=>read('static/catalog.mjs').replace(/^export /gm,''))
 .replace('__APP__',()=>read('src/metadata.js')))
function vendor(path,name=path.split('/').pop()){
 cpSync('node_modules/'+path,'dist/vendor/'+name,{recursive:true})
}
for(const lib of ['pdfjs-dist','tesseract.js','tesseract.js-core'])vendor(lib+(lib==='tesseract.js'?'/LICENSE.md':'/LICENSE'),lib+'.txt')
for(const file of ['worker.min.js','tesseract.min.js']){
 vendor('tesseract.js/dist/'+file)
 vendor('tesseract.js/dist/'+file+'.LICENSE.txt')
}
for(const type of ['','-simd','-relaxedsimd'])vendor('tesseract.js-core/tesseract-core'+type+'-lstm.wasm.js')
for(const lang of ['eng','rus','deu','fra','spa','lit','lav','pol','chi_sim','chi_tra','chi_sim_vert','chi_tra_vert','jpn','jpn_vert'])vendor('@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz')
for(const file of ['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'])
 cpSync('node_modules/onnxruntime-web/dist/'+file,'dist/japanese/'+file)
for(const file of ['pdf.min.mjs','pdf.worker.min.mjs'])vendor('pdfjs-dist/build/'+file)
for(const dir of ['cmaps','standard_fonts','wasm'])vendor('pdfjs-dist/'+dir)
writeFileSync('dist/LGPL.txt',JSON.parse(read('node_modules/spdx-license-list/licenses/LGPL-3.0-only.json')).licenseText)


import {printFonts,brushFonts,regionalFonts} from './static/print-fonts.mjs'
vendor('polygon-clipping/dist/polygon-clipping.umd.min.js','polygon.js')
vendor('polygon-clipping/LICENSE.md','polygon-license.txt')
let sheet=''
const catalog=['sc','tc','hk','jp'].map(tag=>[tag,'noto-serif-'+tag])
catalog.push(['zen','zen-old-mincho'],['ship','shippori-mincho'],['wen','lxgw-wenkai-tc'],['sans','noto-sans-sc'],['thin','noto-serif-sc',300],['bold','noto-serif-sc',700])
catalog.push(['latin-serif','noto-serif',400,true],['baskerville','libre-baskerville',400,true],['roboto','roboto',400,true])
for(const [pkg] of brushFonts)catalog.push([pkg,pkg])
for(const {pkg,weight,font} of [...regionalFonts,...printFonts])catalog.push([pkg,pkg,weight,true,font[2]])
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
