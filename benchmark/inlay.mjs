import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {assess} from '../tools/ink-recovery.mjs'
import {intersects} from '../static/ocr-mask.mjs'

const {chromium}=createRequire(import.meta.url)(process.env.DUIDU_PLAYWRIGHT||'playwright-core')
const path=name=>new URL(name,import.meta.url)
const scan=readFileSync(path('../static/papers/sh11-native.webp'))
const {page,pool}=JSON.parse(readFileSync(path('press-samples.json')))
if(createHash('sha256').update(scan).digest('hex')!==page)throw Error('Scan does not match annotations')
const browser=await chromium.launch({channel:process.env.BROWSER||'msedge'})
try{
 const p=await browser.newPage()
 const crops=await p.evaluate(async ({pool,src})=>{
  const image=await createImageBitmap(new Blob([Uint8Array.from(atob(src),c=>c.charCodeAt(0))]))
  const canvas=document.createElement('canvas')
  canvas.width=image.width;canvas.height=image.height
  const g=canvas.getContext('2d',{willReadFrequently:true})
  g.drawImage(image,0,0)
  return pool.map(({box:[l,t,r,b]})=>{
   const {data}=g.getImageData(l,t,r-l,b-t)
   return btoa(Array.from({length:data.length/4},(_,i)=>String.fromCharCode(data[4*i])).join(''))
  })
 },{pool,src:scan.toString('base64')})
 pool.forEach((s,i)=>s.gray=Uint8Array.from(Buffer.from(crops[i],'base64')))
}finally{await browser.close()}

// Fix one target per character before damage, irrespective of the result.
const seen=new Set(),targets=pool.filter(s=>{
 if(seen.has(s.ch))return false
 const refs=pool.filter(t=>s.ch===t.ch&&s.group===t.group&&!intersects(s.box,t.box))
 if(refs.length<3)return false
 seen.add(s.ch)
 return true
})
const seed=314159
console.log('pool',pool.length,'targets',targets.length)
const rows=assess(pool,targets,seed)
const output=rows.map(({id,ch,kind,level,before,prior,after,restored,harmed,sources})=>
 [id,ch,kind,level,before,prior,after,restored,harmed,sources])
writeFileSync(path('ink-scores.json'),JSON.stringify({seed,fields:['id','ch','kind','level','before','prior','after','restored','harmed','sourceIds'],rows:output})+'\n')
const damaged=rows.filter(r=>r.level)
for(const [kind,cases] of Object.entries({...Object.groupBy(rows,r=>r.kind),total:damaged})){
 const avg=k=>(100*cases.reduce((s,r)=>s+r[k],0)/cases.length).toFixed(2)
 console.log(kind,cases.length,avg('before'),avg('prior'),avg('after'),cases.filter(r=>r.after>r.before).length,cases.filter(r=>r.after<r.before).length)
}

// Plot the actual binary masks used by Dice. No smoothing or font substitution.
const plate=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 606" width="1080" height="606" role="img" aria-labelledby="title desc">',
 '<title id="title">同版集字与原位嵌字</title><desc id="desc">《申报》字样的模拟损伤、同版参照、局部修补及原印对照。最后一行展示一次误修。</desc>',
 '<rect width="1080" height="606" fill="#faf9f6"/><g fill="#20201e" font-family="KingHwaOldSong, 京華老宋体, STSong, SimSun, Noto Serif CJK SC, serif">']
function label(x,y,text,size=21,color='#20201e',align='middle'){
 plate.push(`<text x="${x}" y="${y}" text-anchor="${align}" font-size="${size}" fill="${color}">${text}</text>`)
}
function rule(y,stroke='#d4d1c9',w=1){
 plate.push(`<path d="M36 ${y}H1044" stroke="${stroke}" stroke-width="${w}"/>`)
}
function plot(gray,w,x,y,side){
 const h=gray.length/w,scale=side/Math.max(w,h)
 let d=''
 for(let i=0;i<gray.length;i++){
  if(gray[i]>=128)continue
  const start=i
  while((i+1)%w&&gray[i+1]<128)i++
  const len=i-start+1
  d+='M'+(start%w)+' '+Math.floor(start/w)+'h'+len+'v1h-'+len+'Z'
 }
 plate.push(`<path transform="translate(${x-w*scale/2} ${y-h*scale/2}) scale(${scale})" d="${d}"/>`)
}
const icon=readFileSync(path('../static/icon.svg'),'utf8')
plate.push('<g transform="translate(36 31)">'+icon.slice(icon.indexOf('<path'),icon.indexOf('</svg>'))+'</g>')
label(81,57,'对读',28,'#20201e','start')
label(173,56,'原位嵌字',26,'#20201e','start')
label(1044,55,'《申报》　1912 年 12 月 1 日　第 11 版',19,'#64635d','end')
rule(83,'#20201e',2)
const green='#087366'
for(const [x,name] of [[95,'模拟损伤'],[241,'受损字'],[418,'同版参照'],[590,'局部修补'],[749,'加损前原印'],[944,'笔画重合度']])
 label(x,127,name,21,x===590?green:'#20201e')
rule(147,'#20201e')
const examples=[[42,'褪墨'],[270,'洇墨'],[564,'断画']]
for(const [i,[id,kind]] of examples.entries()){
 const r=damaged.find(row=>row.id===id&&row.kind===kind&&row.level===2)
 const y=212+129*i
 label(95,y+7,kind,21)
 plot(r.input,r.w,241,y,89)
 const refs=r.sources.slice(0,3)
 refs.forEach((key,j)=>{
  const sample=pool.find(s=>s.id===key)
  plot(sample.gray,sample.box[2]-sample.box[0],418+(j-(refs.length-1)/2)*54,y,46)
 })
 plate.push(`<rect x="536" y="${y-54}" width="108" height="108" stroke="${green}" fill="none"/>`)
 plot(r.result,r.w,590,y,89)
 plot(r.clean,r.w,749,y,89)
 const pct=v=>(100*v).toFixed(2)+'%'
 label(944,y-9,pct(r.before)+' → '+pct(r.after),20)
 label(944,y+25,r.after>r.before?'改善':'下降，需复核',18,r.after>r.before?green:'#94492e')
 rule(y+64,i===2?'#20201e':'#d4d1c9')
}
label(36,577,'同版参照最多展示三枚。右侧原印仅供评分，未参与修补。',19,'#64635d','start')
plate.push('</g></svg>')
writeFileSync(path('inlay.svg'),plate.join('\n')+'\n')
