import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,statSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
execFileSync(process.execPath,['build.mjs'])
test('发布包不含本机批次、模型或个人资料',()=>{
 const files=readdirSync('dist',{recursive:true})
 const allowed=new Map(['ja-vertical','ja-horizontal','pol','lit','lav','print-1','blur-2','columns-4'].map(key=>[
  'samples/'+key+'.png','benchmark/'+(/^(print|blur|columns)-/.test(key)?'pages':'languages')+'/'+key+'.png'
 ]))
 for(const id of ['ja12','ja13','ja14','ja15','pl12','pl13','lt12','lt13']){
  for(const ext of ['jpg','png'])allowed.set('samples/'+id+'.'+ext,'benchmark/scans/'+id+'.'+ext)
 }
 for(const f of files){
  assert.ok(statSync('dist/'+f).size<25*1024**2)
  const path=f.replaceAll('\\','/')
  if(allowed.has(path)){
   assert.deepEqual(readFileSync('dist/'+f),readFileSync(allowed.get(path)))
   allowed.delete(path)
   continue
  }
  assert.doesNotMatch(f,/(\.safetensors|\.pdf|\.jpg|\.png|\.cmd|\.ps1|\.env|pages\.json|proof\.txt)$/i)
 }
 assert.equal(allowed.size,0)
 const rows=JSON.parse(readFileSync('dist/samples/rows.json','utf8'))
 assert.equal(Object.keys(rows).length,16)
 for(const id of ['ja12','ja13','pl12','pl13','lt12','lt13']){
  assert.equal(rows[id].reference.length,6)
  for(const modes of [rows[id].outputs,rows[id].scan.outputs]){
   if(!id.startsWith('ja'))assert.ok(modes['对读 · 本机融合'].length)
   assert.ok(modes['对读 · 通用本机'].length)
   assert.ok(modes['OvisOCR3 · 纯文本'].length)
  }
  assert.ok(rows[id].scan.outputs['文献 · 浏览器'].length>6)
  assert.ok(rows[id].outputs['文献 · 浏览器'].length)
  if(id.startsWith('ja'))assert.ok(rows[id].scan.outputs['本机 · NDLOCR-Lite'].length)
 }
 for(const id of ['ja14','ja15']){
  assert.ok(rows[id].scan.holdout)
  assert.equal(rows[id].reference.length,4)
  assert.ok(rows[id].outputs['浏览器 · 改版前'].length)
 }
 for(const [key,row] of Object.entries(rows)){
  assert.ok(statSync('dist/samples/'+key+'.png').size>0)
  assert.ok(row.reference.length && Object.keys(row.outputs).length>=3)
 }
 for(const f of ['index.html','read.html','app.js','db.js','samples.html','samples/rows.json']){
  assert.doesNotMatch(readFileSync('dist/'+f,'utf8'),/__\w+__|[A-Z]:[\\/]Users|collated5|E:[\\/]OvisOCR3/)
 }
})
test('校勘、描红、PDF 和 OCR 资源齐备',()=>{
 for(const f of ['ink-data.js','shape-data.js','vendor/pdf.worker.min.mjs','vendor/chi_sim.traineddata.gz','vendor/eng.traineddata.gz','vendor/worker.min.js','vendor/tesseract-core-lstm.wasm.js']){
  assert.ok(statSync('dist/'+f).size>0)
 }
 assert.match(readFileSync('dist/read.html','utf8'),/id="traceOn"/)
})

test('字体列表和分区字库',()=>{
 const sheet=readFileSync('dist/fonts.css','utf8')
 for(const tag of ['sc','tc','hk','jp']){
  assert.ok(sheet.includes('Noto Serif '+tag.toUpperCase()))
  assert.ok(statSync('dist/files/LICENSE-'+tag+'.txt').size>0)
 }
 for(const [,path] of sheet.matchAll(/url\(\.\/([^)]+)\)/g))assert.ok(statSync('dist/'+path).size>0)
 const desk=readFileSync('dist/read.html','utf8')
 assert.doesNotMatch(desk,/<select id="typeSelect"/)
 assert.match(desk,/showPicker/)
})

test('文献与报刊直达链接共用切换内容，首屏选中状态对应地址',()=>{
 for(const [file,href] of [['index.html','/'],['press.html','/press']]){
  const html=readFileSync('dist/'+file,'utf8')
  assert.ok(html.includes('href="'+href+'" aria-current="page"'))
  assert.equal(html.includes('data-press>'),href==='/press')
  assert.equal(html.includes('id="modeSwitch" data-right'),href==='/press')
  assert.ok(html.includes('id="sample"')&&html.includes('data-paper="xplor"'))
  assert.doesNotMatch(html,/__PAPERS__/)
 }
})

test('本机连接与已有批次入口放在接入窗口内',()=>{
 const s=readFileSync('dist/index.html','utf8')
 assert.doesNotMatch(s,/如何接入本机 OvisOCR3/)
 assert.match(s,/id="batch">接入本机引擎/)
 assert.match(s,/id="connect"[\s\S]*id="accessCode" type="password"[\s\S]*id="offlineImport"/)
 assert.match(s,/id="ocrSetup"[\s\S]*id="ocrEngine"[\s\S]*value="ovis"[\s\S]*value="ndl">NDLOCR-Lite[\s\S]*value="web"/)
})

test('扉页核验使用公共入口，发布文件不包含本地核验数据',()=>{
 const html=readFileSync('dist/metadata.html','utf8')
 assert.match(html,/const localBooks=\/\*PRIVATE\*\/null/)
 assert.doesNotMatch(html,/WW-BIB-|file:\/\/\/|__DESK__|__CATALOG__|__APP__|__BRAND__/)
 assert.match(readFileSync('dist/index.html','utf8'),/href="\/metadata"/)
 assert.ok(statSync('dist/catalog.mjs').size>0)
})

test('普通文献与报刊都能选择波兰语和波罗的海语种，并随包提供识别字库',()=>{
 for(const [lang,label] of [['pol','波兰语'],['lit','立陶宛语'],['lav','拉脱维亚语']]){
  for(const [file,id] of [['index','ocrLanguage'],['read','pressLang']]){
   const html=readFileSync('dist/'+file+'.html','utf8')
   const menu=html.split('id="'+id+'"')[1].split('</select>')[0]
   assert.ok(menu.includes('<option value="'+lang+'">'+label+'</option>'))
  }
  assert.ok(statSync('dist/vendor/'+lang+'.traineddata.gz').size>0)
 }
})
