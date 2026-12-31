// Use real stored connector output so reproducing fusion needs no GPU.
// Verify every request against its original image, including the full scans.
const {withImporter}=require('./web.cjs')
const {readFileSync,writeFileSync}=require('node:fs')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {join}=require('node:path')
const local=require('./scans/local.json')
const baseline=require('./scans/browser.json')
withImporter(async page=>{
 const results={}
 let key,mode,bytes
 await page.route('http://127.0.0.1:18736/**',route=>{
  const request=route.request()
  const headers={'Access-Control-Allow-Origin':'http://127.0.0.1','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Private-Network':'true'}
  if(request.method()==='OPTIONS')return route.fulfill({headers,status:200})
  if(request.url().endsWith('/check'))return route.fulfill({headers,json:{service:'OvisOCR3'}})
  assert(request.postDataBuffer().equals(bytes))
  return route.fulfill({headers,json:{pages:[{proof:local[key][mode].desk.join('\n')}]}})
 })
 await page.evaluate(()=>sessionStorage.setItem('ovisToken','x'.repeat(32)))
 await page.reload()
 for(key of ['pl12','pl13','lt12','lt13']){
  results[key]={}
  for(mode of ['document','page']){
   const ext=mode==='document'?'png':'jpg'
   bytes=readFileSync(join(__dirname,'scans',key+'.'+ext))
   assert.equal(createHash('sha256').update(bytes).digest('hex'),local[key][mode].sha256)
   const job=page.evaluate(async({data,key,ext})=>{
    window.baseline={}
    const [item]=await window.readFiles([new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],key,{type:ext==='jpg'?'image/jpeg':'image/png'})])
    return {rows:item.rows,note:item.note,engine:item.engine,proof:item.proof}
   },{data:bytes.toString('base64'),key,ext})
   await page.selectOption('#ocrEngine',key.startsWith('pl')?'fusion-pol':'fusion-lit')
   await page.click('#ocrSetup [value=start]')
   const {rows,note,engine,proof}=await job
   console.log(key,mode,note)
   assert.equal(engine,'Tesseract + OvisOCR3')
   assert.deepEqual(rows.map(r=>r.variants.Tesseract),baseline[key][mode])
   for(const r of rows){
    assert.equal(proof.slice(r.at,r.at+r.text.length),r.text)
    for(const k of ['cells','heat','scores'])if(r[k])assert.equal(r[k].length,Array.from(r.text).length)
    if(mode==='document')assert(r.variants.OvisOCR3&&r.variants['放大复读'])
   }
   results[key][mode]=rows.map(r=>r.text)
  }
 }
 writeFileSync(join(__dirname,'scans/fusion.json'),JSON.stringify(results,null,2)+'\n')
}).catch(e=>{console.error(e);process.exitCode=1})
