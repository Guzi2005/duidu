import {cpSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8').replace(/^\uFEFF/,'')
rmSync('dist',{force:true,recursive:true})
cpSync('static','dist',{recursive:true})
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
for(const lang of ['eng','chi_sim','chi_tra','chi_sim_vert','chi_tra_vert'])vendor('@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz')
for(const file of ['pdf.min.mjs','pdf.worker.min.mjs'])vendor('pdfjs-dist/build/'+file)
for(const dir of ['cmaps','standard_fonts','wasm'])vendor('pdfjs-dist/'+dir)
writeFileSync('dist/LGPL.txt',JSON.parse(read('node_modules/spdx-license-list/licenses/LGPL-3.0-only.json')).licenseText)


let sheet=''
for(const tag of ['sc','tc','hk','jp']){
 const pkg='node_modules/@fontsource/noto-serif-'+tag+'/'
 const css=read(pkg+'400.css').replace(/, url\([^)]*\.woff\) format\('woff'\)/g,'')
 for(const [,file] of css.matchAll(/url\(\.\/(files\/[^)]+\.woff2)\)/g))
  cpSync(pkg+file,'dist/'+file)
 cpSync(pkg+'LICENSE','dist/files/LICENSE-'+tag+'.txt')
 sheet+=css
}
writeFileSync('dist/fonts.css',sheet)
