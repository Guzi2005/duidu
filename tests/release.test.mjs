import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,statSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
execFileSync(process.execPath,['build.mjs'])
test('发布包不含本机批次、模型或个人资料',()=>{
 const files=readdirSync('dist',{recursive:true})
 for(const f of files){
  assert.doesNotMatch(f,/(\.safetensors|\.pdf|\.jpg|\.png|\.cmd|\.ps1|\.env|pages\.json|proof\.txt)$/i)
  assert.ok(statSync('dist/'+f).size<25*1024**2)
 }
 for(const f of ['index.html','read.html','app.js','db.js']){
  assert.doesNotMatch(readFileSync('dist/'+f,'utf8'),/__\w+__|[A-Z]:[\\/]Users|collated5|E:[\\/]OvisOCR3/)
 }
})
test('校勘、描红、PDF 和 OCR 资源齐备',()=>{
 for(const f of ['ink-data.js','shape-data.js','vendor/pdf.worker.min.mjs','vendor/chi_sim.traineddata.gz','vendor/eng.traineddata.gz','vendor/worker.min.js','vendor/tesseract-core-lstm.wasm.js']){
  assert.ok(statSync('dist/'+f).size>0)
 }
 assert.match(readFileSync('dist/read.html','utf8'),/id="traceOn"/)
})

