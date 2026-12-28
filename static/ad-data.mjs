import {reading} from './ad-flow.mjs'
// Card boundaries are independent of OCR columns. Newspaper coordinates
// use half-open rectangles on the undecorated original scan.
const sh11=[
 ['最新磨粉機器','机械',[1783,156,2946,1421]],
 ['茂成洋行新式榨油機','机械',[1783,1421,2946,2364]],
 ['京都天寶齋','医药',[1455,156,1783,2364]],
 ['萬國儲蓄會','金融',[1188,156,1455,2364]],
 ['上海潤德堂陳膠出售','医药',[1014,156,1188,2364]],
 ['眞崎洋行做掛麵機器','机械',[870,156,1014,2364]],
 ['好立克麥精牛乳','食品',[11,146,870,2364]],
 ['前清御醫留滬','医疗',[2824,2364,2961,4598]],
 ['盈昌記','商业',[2723,2364,2824,4598]],
 ['夏士蓮雪花膏','日化',[1949,2364,2723,4121]],
 ['德國滿克藥廠廣告','医药',[1949,4121,2723,4598]],
 ['益壽膠','医药',[17,2364,1949,3256]],
 ['婦人白帶丸','医药',[1560,3256,1949,3619]],
 ['三井洋行','保险',[1560,3619,1949,4173]],
 ['印墨批發','商业',[1560,4173,1949,4598]],
 ['美最時洋行機器現貨招售廣告','机械',[17,3256,1560,4598]]
]
const advertisers=['英商茂成洋行','茂成洋行','京都天寶齋','萬國儲蓄會','上海潤德堂','眞崎洋行',
 '','','盈昌記','','德國滿克藥廠','','','三井洋行','','美最時洋行']
export function initialCards(p){
 const sample=p.paperSample==='sh11'
 const source=sample?{paper:'申报',date:'1912-12-01',issue:'14289',page:'11',url:'https://archive.org/details/shenbao-1912.12-324/page/n10/mode/1up'}:
  {paper:p.name||'',date:'',issue:'',page:'',url:''}
 const cards=sample?sh11.map(([title,category,box],i)=>({
  id:'ad-'+String(i+1).padStart(2,'0'),title,category,box:box.map((v,k)=>Math.round(v*(k%2?p.h/4623:p.w/2975))),
  advertiser:advertisers[i],note:'',transcript:'',checked:false
 })):[]
 return {source,cards,strokes:[],verified:[]}
}
export function validBox(b,w,h,test=Number.isInteger){
 return Array.isArray(b)&&b.length===4&&b.every(test)&&b[0]>=0&&b[1]>=0&&b[2]<=w&&b[3]<=h&&b[0]<b[2]&&b[1]<b[3]
}
export function contains(box,b){
 const x=(b[0]+b[2])/2,y=(b[1]+b[3])/2
 return x>=box[0]&&x<box[2]&&y>=box[1]&&y<box[3]
}
export const unicode=ch=>Array.from(ch,c=>'U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')).join(' ')
export function verifiedGlyphs(record,page,width,height){
 if(record?.format!=='duidu-ink-1'||record.page!==page||record.width!==width||record.height!==height||
   !Array.isArray(record.samples)||record.samples.length>18000)throw Error('核样记录与当前扫描图不符。')
 return record.samples.flatMap((s,id)=>{
  if(s?.review!=='confirmed'||!validBox(s.sample,width,height)||typeof s.ch!=='string'||!/^\p{Script=Han}$/u.test(s.ch))return []
  return [{id,ch:s.ch,box:s.sample}]
 })
}
// Do not assign a whole OCR row to an ad when a row spans multiple ads.
export function cardRecord(card,regions,verified){
 const {box}=card,lines=[]
 for(const r of regions)for(const row of r.rows||[]){
  const chars=Array.from(row.text||'')
  if(!chars.length)continue
  if(row.cells?.length===chars.length){
   const glyphs=chars.flatMap((ch,i)=>{
    const b=row.cells[i]
    return b&&contains(box,b)?[{ch,code:unicode(ch),box:b,score:row.scores?.[i]??null}]:[]
   })
   if(glyphs.length)lines.push({role:row.typeRole||r.role||'body',text:glyphs.map(t=>t.ch).join(''),glyphs})
  }else if(row.box&&row.box[0]>=box[0]&&row.box[1]>=box[1]&&row.box[2]<=box[2]&&row.box[3]<=box[3]){
   lines.push({role:row.typeRole||r.role||'body',text:row.text,box:row.box})
  }
 }
 const glyphs=verified.filter(e=>contains(box,e.box)).map(e=>({...e,code:unicode(e.ch),localBox:e.box.map((v,i)=>v-box[i%2])}))
 // A fresh scan opened from the sample picker has no local OCR yet.
 const aligned=card.ocr?.some(r=>r.glyphs?.some(g=>g.priorBox))&&card.ocr.length===lines.length&&lines.every((r,i)=>r.text===card.ocr[i].text&&r.role===card.ocr[i].role)
 const ocr=!aligned&&lines.length&&(!card.ocr?.length||lines.some(r=>!['title','masthead'].includes(r.role)))?lines:card.ocr||[]
 return {...card,ocr,verified:glyphs,reading:reading(card,ocr)}
}
export function readCards(record,page,w,h){
 const fail=()=>{throw Error('文件格式、坐标或原图指纹不符。')}
 if(record?.format!=='duidu-ads-1'||record.page!==page||record.width!==w||record.height!==h)fail()
 const {source,cards,strokes,verified}=record
 if(!Array.isArray(cards)||cards.length>2000||!Array.isArray(strokes)||strokes.length>30000||
    !Array.isArray(verified)||verified.length>18000)fail()
 const fields=(value,keys)=>Object.fromEntries(keys.map(k=>{
  if(typeof value?.[k]!=='string')fail()
  return [k,value[k]]
 }))
 let budget=1500000
 const ids=new Set(),samples=new Set()
 return {source:fields(source,['paper','date','issue','page','url']),
  cards:cards.map(c=>{
   const data=fields(c,['id','title','category','advertiser','note','transcript'])
   if(!validBox(c.box,w,h)||!data.id||ids.has(c.id))fail()
   ids.add(c.id)
   if(c.ocr!==undefined){
    if(!Array.isArray(c.ocr))fail()
    data.ocr=c.ocr.map(row=>{
     const line=fields(row,['role','text'])
     if(row.glyphs){
      if(!Array.isArray(row.glyphs))fail()
      line.glyphs=row.glyphs.map(({ch,box,score,estimated,priorBox,registration})=>{
       if(typeof ch!=='string'||[...ch].length!==1||!validBox(box,w,h,Number.isFinite)||!contains(c.box,box))fail()
       const fitted=validBox(priorBox,w,h,Number.isFinite)&&contains(c.box,priorBox)&&['ink','verified'].includes(registration)
       return {ch,code:unicode(ch),box,...(fitted?{priorBox,registration}:{}),score:Number.isFinite(score)?score:null,...(estimated===true?{estimated:true}:{})}
      })
      if(line.glyphs.map(g=>g.ch).join('')!==line.text)fail()
     }else if(validBox(row.box,w,h,Number.isFinite))line.box=row.box
     else fail()
     return line
    })
   }
   return {...data,box:c.box,checked:c.checked===true}
  }),
  verified:verified.map(({box,ch,id})=>{
   if(!validBox(box,w,h)||!Number.isInteger(id)||id<0||samples.has(id)||typeof ch!=='string'||!/^\p{Script=Han}$/u.test(ch))fail()
   samples.add(id)
   return {box,ch,id}
  }),
  strokes:strokes.map(({size,color,points,clip})=>{
   if(!Number.isFinite(size)||size<1||size>120||!validBox(clip,w,h)||
    (color!==null&&!(Array.isArray(color)&&color.length===3&&color.every(c=>Number.isInteger(c)&&c>=0&&c<=255)))||
    !Array.isArray(points)||!points.length||(budget-=points.length)<0||
    !points.every(p=>Array.isArray(p)&&p.length===2&&p.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=(i?h:w))))fail()
   return {size,color,points,clip}
  })
 }
}
