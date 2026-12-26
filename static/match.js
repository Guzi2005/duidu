import {printFonts,brushFonts,regionalFonts,sansNames,scriptOf} from './print-fonts.mjs'
// Compare ink in normalized glyph boxes. All samples stay in this browser.
export const fonts=[
 ['yahei','微软雅黑','Microsoft YaHei','微软雅黑'],['jheng','微軟正黑體','Microsoft JhengHei','微軟正黑體'],
 ['song','宋体 · 本机','SimSun','宋体'],['ming','細明體','MingLiU','細明體'],
 ['pming','新細明體','PMingLiU','新細明體'],['hkscs','細明體 HKSCS','MingLiU_HKSCS','細明體_HKSCS'],
 ['sct','宋体 繁','Songti TC'],['scs','宋体 简','Songti SC'],
 ['mincho','ＭＳ 明朝','MS Mincho','ＭＳ 明朝'],['yu','游明朝','Yu Mincho','YuMincho'],
 ['hira','ヒラギノ明朝','Hiragino Mincho ProN','Hiragino Mincho ProN W3'],
 ['neo','霞鹜新致宋','LXGW Neo ZhiSong'],['thin','细宋 · 简中','Duidu Serif 300'],['bold','粗宋 · 简中','Duidu Serif 700'],
 ['wen','霞鹜文楷','LXGW WenKai TC'],['sans','思源黑系 · 简中','Noto Sans SC'],['zen','Zen 旧明朝','Zen Old Mincho'],['ship','しっぽり明朝','Shippori Mincho'],
 ['sc','宋体 · 简中','Noto Serif SC'],['tc','宋體 · 台灣','Noto Serif TC'],
 ['hk','宋體 · 香港','Noto Serif HK'],['jp','明朝 · 日本','Noto Serif JP'],
 ['old','京華老宋体','KingHwaOldSong','京華老宋体'],['press','老報宋','Old Newspapers Sung','老報宋'],
 ['kai','楷体','KaiTi','楷体'],['stkai','华文楷体','STKaiti','华文楷体'],
 ['fang','仿宋','FangSong','仿宋'],['zhong','华文中宋','STZhongsong','华文中宋'],
 ['gbkai','楷体 GB2312','KaiTi_GB2312','楷体_GB2312'],['li','隶书','LiSu','隶书'],['light','华文细黑','STXihei','华文细黑'],['small','方正小标宋','方正小标宋简体','FZXiaoBiaoSong-B05S'],['biao','方正大标宋','方正大标宋_GBK','FZDaBiaoSong-B06'],['hei','黑体','SimHei','黑体'],['flat','方正粗雅宋扁','方正粗雅宋扁_GBK','FZYaSong-BC-GBK']
]
fonts.push(...regionalFonts.map(f=>f.font),
 ['hkming','新細明體 HKSCS','PMingLiU_HKSCS'],['tai-kai','標楷體','DFKai-SB','標楷體','BiauKai'],
 ['hk-kai','楷體 · 香港','Kaiti HK'],['tc-kai','楷體 · 台灣','Kaiti TC'],
 ['hk-song','宋體 · 香港 本機','Songti HK'],['ping-tc','蘋方 · 台灣','PingFang TC'],
 ['ping-hk','蘋方 · 香港','PingFang HK'],['ping-sc','苹方 · 简中','PingFang SC'],
 ['you','幼圆','YouYuan','幼圆'],['xing','华文行楷','STXingkai','华文行楷'],
 ['stfang','华文仿宋','STFangsong','华文仿宋'],['stli','华文隶书','STLiti'],
 ['hwsong','华文宋体','STSong'],['hwhei','华文黑体','STHeiti'],['deng','等线','DengXian','等线'])
const western=[
 ['times','Times New Roman','Times New Roman'],['georgia','Georgia','Georgia'],['arial','Arial','Arial'],
 ['calibri','Calibri','Calibri'],['cambria','Cambria','Cambria'],['courier','Courier New','Courier New'],
 ['latin-serif','Noto Serif','Noto Serif'],['baskerville','Libre Baskerville','Libre Baskerville'],['roboto','Roboto','Roboto']
]
for(const name of ['Garamond','Palatino Linotype','Book Antiqua','Bookman Old Style','Baskerville','Bodoni MT','Bodoni MT Condensed','Century','Century Schoolbook','Constantia','Didot','Goudy Old Style','Lucida Bright','Rockwell','Sylfaen','Times','Arial Narrow','Arial Black','Verdana','Trebuchet MS','Helvetica','Tahoma','Aptos','Segoe UI']){
 western.push(['sys-'+name.toLowerCase().replaceAll(' ','-'),name,name])
}
western.push(...printFonts.map(f=>f.font))
fonts.push(...brushFonts,...western)
export const latinText=text=>/[\p{Script=Latin}\p{Script=Cyrillic}]/u.test(text)&&!/[\p{Script=Han}ぁ-ヿ]/u.test(text)
export const family=([,,...names])=>names.map(s=>'"'+s+'"').join(',')
import {sample,glyph,similarity,degraded} from './glyphs.js'
const web=new Set([...regionalFonts.map(f=>f.font[0]),...brushFonts.map(f=>f[0]),...printFonts.map(f=>f.font[0]),'latin-serif','baskerville','roboto','sc','tc','hk','jp','thin','bold','wen','sans','neo','zen','ship'])
const available=new Map()
export const groups={common:'常用',tc:'繁體 · 台灣',hk:'繁體 · 香港',sc:'简体中文',brush:'书法与手写',serif:'英文衬线',sans:'英文无衬线',other:'其他',all:'全部'}
const popular=new Set(['song','kai','hei','fang','yahei','sc','sans','bold','tc','hk','tc-bold','tc-sans','wen','tai-kai','ming','jheng','times','tinos-400','gelasio-400','georgia','cambria','arial','arimo-400','carlito-400','pt-serif-400','baskerville','source-serif-4-400','old-standard-tt-400'])
export function groupOf(f){
 const id=f[0]
 if(id==='caveat'||brushFonts.includes(f)||['xing','li','stli'].includes(id))return 'brush'
 if(western.includes(f)){
  if(id==='courier')return 'other'
  return sansNames.some(s=>f[1]===s||f[1].startsWith(s+' '))?'sans':'serif'
 }
 if(/^(hk|hkscs|ping-hk)/.test(id))return 'hk'
 if(/^(tc|tai-kai|jheng|ming|pming|sct|ping-tc|wen|old|press)/.test(id))return 'tc'
 return /^(ship|zen|jp|mincho|yu|hira|local)/.test(id)?'other':'sc'
}
export function fontStack(f){
 const g=groupOf(f),sans=/黑|sans|雅黑|蘋方|苹方/i.test(f[1])
 const regional=g==='tc'?'TC':g==='hk'?'HK':f[0]==='jp'?'JP':'SC'
 const face=sans&&regional!=='JP'?'Sans':'Serif'
 const fallback=g==='sans'?'Arial,sans-serif':g==='serif'?'"Times New Roman",serif':'"Noto '+face+' '+regional+'",'+(sans?'sans-serif':'serif')
 return family(f)+','+fallback
}
export function inGroup(f,g){return g==='all'||(g==='common'?popular.has(f[0]):groupOf(f)===g)}
export function fontSelect(select,group='all',keep=[]){
 const prev=select.value
 select.replaceChildren(...keep)
 for(const [key,title] of Object.entries(groups)){
  if(['common','all'].includes(key))continue
  const section=document.createElement('optgroup');section.label=title
  for(const f of fonts)if(groupOf(f)===key&&inGroup(f,group)){
   const local=!web.has(f[0])
   const option=new Option(f[1]+(!local||f[1].includes('本机')?'':' · 本机'),f[0])
   option.dataset.source=local?'local':'web'
   if(local)load(f,'A').then(ok=>{if(!ok){option.disabled=true;option.textContent=f[1]+' · 未安装'}})
   section.append(option)
  }
  if(section.children.length)select.append(section)
 }
 if([...select.options].some(o=>o.value===prev))select.value=prev
}
export function preferred(text,lang){
 const script=scriptOf(text,lang)
 return fonts.filter(f=>{
  if(f[0].startsWith('local'))return true
  const g=groupOf(f)
  if(script==='en'||script==='ru')return western.includes(f)
  if(script==='tc')return ['tc','hk'].includes(g)||['kai','fang','song','hei'].includes(f[0])
  if(script==='jp')return ['ship','zen','jp','mincho','yu','hira'].includes(f[0])
  return ['sc','brush'].includes(g)||['wen','wen-bold','tc'].includes(f[0])
 })
}
export async function load(font,text){
 const [key,,...names]=font
 if(key.startsWith('local'))return true
 if(web.has(key))return (await document.fonts.load('76px '+family(font),text)).length>0
 if(!available.has(key)){
  const local=new FontFace('test'+key,names.map(n=>'local("'+n+'")').join(','))
  available.set(key,local.load().then(()=>true,()=>false))
 }
 return available.get(key)
}

export async function rank({image,text,boxes,useLine=false},report,candidates=fonts){
 const latin=latinText(text)
 const letters=Array.from(text)
 if(/\p{Script=Cyrillic}/u.test(text))candidates=candidates.filter(f=>!['baskerville','georgia'].includes(f[0]))
 candidates=candidates.filter(f=>f[0].startsWith('local')||western.includes(f)===latin)
 const pool=letters.map((ch,i)=>({ch,box:boxes[i]})).filter(o=>o.box&&(latin?/[\p{Script=Latin}\p{Script=Cyrillic}]/u:/[\p{Script=Han}ぁ-ヿ]/u).test(o.ch))
 const distinct=[...new Map(pool.map(o=>[o.ch,o])).values()]
 const samples=distinct.length>10?Array.from({length:10},(_,i)=>distinct[Math.round(i*(distinct.length-1)/9)]):distinct.length>=4?distinct:pool.slice(0,10)
 let strip
 const line=text.trim()
 if(useLine&&line.length>=2&&line.length<=90&&boxes.length){
  const x=Math.min(...boxes.map(b=>b[0])),y=Math.min(...boxes.map(b=>b[1]))
  const w=Math.max(...boxes.map(b=>b[2]))-x,h=Math.max(...boxes.map(b=>b[3]))-y
  if(w>h&&h>=6){
   const c=document.createElement('canvas'),scale=Math.min(1,2200/w,180/h)
   c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale)
   const g=c.getContext('2d');g.drawImage(image,x,y,w,h,0,0,c.width,c.height)
   const data=g.getImageData(0,0,c.width,c.height).data
   strip=profile(data,c.width,c.height,Array.from(line).length)
  }
 }
 const refs=samples.map(({box})=>sample(image,box))
 const count=refs.filter(Boolean).length
 if(!count)return
 const spans=refs.flatMap((a,i)=>{
  if(!a)return []
  const [x,y,r,b]=samples[i].box,[l,t,u,v]=a.box
  return [Math.max(r-x,b-y)*Math.max(u-l,v-t)/104]
 }).sort((a,b)=>a-b)
 const em=Math.round(spans[Math.floor(spans.length*.65)]*1.08)
 const sizes=em<30?[Math.max(10,em-1),Math.max(11,em)]:em<65?[Math.min(56,em)]:[]
 const word=samples.map(s=>s.ch).join('')
 await Promise.all(candidates.map(async font=>{
  try{
   if(!await load(font,strip?line:word))return
   const scores=[]
   for(const [i,{ch}] of samples.entries()){
    if(!refs[i])continue
    if(web.has(font[0])&&!(await document.fonts.load('64px '+family(font),ch)).length)continue
    const f=glyph(family(font),ch)
    if(!f)continue
    let best=similarity(refs[i],f)
    if(best<.965)for(const size of sizes){
     const alt=degraded(family(font),ch,size)
     if(alt)best=Math.max(best,similarity(refs[i],alt))
    }
    scores.push(best)
   }
   if(!scores.length||scores.length<count*.7)return
   scores.sort((a,b)=>a-b)
   // A broken glyph, stray punctuation or OCR substitution shouldn't dominate the line.
   const values=scores.length>=5?scores.slice(1):scores
   const mean=values.reduce((a,b)=>a+b)/values.length
   const trial=strip&&printProfile(font,line,false)
   const score=trial?mean*.35+align(strip,trial)*.65:mean
   report(font[0],Math.min(1,score*(scores.length/count)**.5))
  }catch{ /* Unavailable fonts are never ranked. */ }
 }))
}

import {profile,align} from './strip-match.mjs'
function printProfile(font,text,vertical){
 const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true})
 const face='68px '+family(font)
 g.font=face
 const chars=Array.from(text)
 c.width=vertical?108:Math.ceil(g.measureText(text).width)+60
 c.height=vertical?chars.length*76+30:120
 g.font=face;g.fillStyle='#fff'
 if(vertical){
  g.textAlign='center'
  chars.forEach((ch,i)=>g.fillText(ch,54,74+i*76))
 }else g.fillText(text,24,85)
 const result=profile(g.getImageData(0,0,c.width,c.height).data,c.width,c.height,chars.length,'light',vertical)
 c.width=0
 return result
}
export async function matchLine(strip,text,{tone,vertical,group,lang},progress,valid){
 const chars=Array.from(text)
 if(!text.trim()||chars.length>90)throw Error('请框选并输入 1 到 90 个字的一行。')
 const {width:w,height:h}=strip
 const ref=profile(strip.getContext('2d').getImageData(0,0,w,h).data,w,h,chars.length,tone,vertical)
 if(!ref)throw Error('字迹不足，请核对选区和字迹颜色。')
 const found=[],latin=latinText(text),set=group==='all'?preferred(text,lang):fonts.filter(f=>inGroup(f,group))
 const candidates=set.filter(f=>f[0].startsWith('local')||western.includes(f)===latin)
 const example=[...new Set(chars.filter(c=>/[\p{L}\p{N}]/u.test(c)))]
 for(let i=0;i<candidates.length&&valid();i+=12){
  await Promise.all(candidates.slice(i,i+12).map(async f=>{
   try{
    if(!await load(f,text)||!valid())return
    if(web.has(f[0])&&(!latin||/\p{Script=Cyrillic}/u.test(text))){
     const checks=await Promise.all(example.map(ch=>document.fonts.load('68px '+family(f),ch)))
     if(checks.some(v=>!v.length))return
    }
    const trial=printProfile(f,text,vertical)
    if(!trial)return
    const ratio=Math.abs(Math.log(ref.aspect/trial.aspect))
    const score=align(ref,trial)*Math.exp(-Math.min(.9,ratio)*.09)
    found.push({font:f,score})
   }catch{ /* A failed subset must not take down the other candidates. */ }
  }))
  if(!valid())return
  progress(Math.min(i+12,candidates.length),candidates.length)
  await new Promise(done=>setTimeout(done,0))
 }
 return {found:found.sort((a,b)=>b.score-a.score).slice(0,5),height:Math.round(100*ref.height)}
}
