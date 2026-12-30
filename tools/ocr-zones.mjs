// node tools/ocr-zones.mjs zones.json > readings.json
// Paths are relative to the manifest. Boxes [x,y,right,bottom] use scan pixels.
import {readFile} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createWorker} from 'tesseract.js'
import {horizontal} from '../static/regions.mjs'

const manifest=resolve(process.argv[2])
const jobs=JSON.parse(await readFile(manifest,'utf8'))
const models=new Map(),result=[]
try{
 for(const {file,lang='lit',kind='column',box,id} of jobs){
  if(!['column','page','percent','line'].includes(kind)||!['eng','lit','lav','pol','fra','spa','deu','rus'].includes(lang))throw Error('未知版面或语种')
  const numeric=kind==='percent',model=numeric?'eng':lang
  if(!models.has(model)){
   const langPath=fileURLToPath(new URL('../node_modules/@tesseract.js-data/'+model+'/4.0.0_best_int/',import.meta.url))
   models.set(model,await createWorker(model,1,{langPath,cacheMethod:'none'}))
  }
  const worker=models.get(model)
  const options={tessedit_pageseg_mode:kind==='page'?'3':kind==='column'?'6':'7',tessedit_char_whitelist:numeric?'0123456789.,%–—-':''}
  if(box){
   const [left,top,right,bottom]=box
   if(box.length!==4||!box.every(Number.isInteger)||left<0||top<0||right<=left||bottom<=top)throw Error('无效选区 '+id)
   options.rectangle={left,top,width:right-left,height:bottom-top}
  }
  const {data}=await worker.recognize(resolve(dirname(manifest),file),options,{blocks:true})
  const rows=(data.blocks||[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines.filter(l=>l.text.trim()).map(l=>horizontal(l))))
  const text=rows.map(r=>r.text).join('\n')
  // Decimal commas lost in a scan can inflate 7,0% to 70%. Keep raw readings for review.
  const review=!text||numeric&&!/^(?:\d{1,3}[.,]\d+%|[-–—])$/.test(text)
  result.push({file,id,box,kind,model,text,review,rows})
 }
}finally{await Promise.all([...models.values()].map(w=>w.terminate()))}
process.stdout.write(JSON.stringify(result)+'\n')
