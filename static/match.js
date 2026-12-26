import {printFonts,brushFonts} from './print-fonts.mjs'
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
const western=[
 ['times','Times New Roman','Times New Roman'],['georgia','Georgia','Georgia'],['arial','Arial','Arial'],
 ['calibri','Calibri','Calibri'],['cambria','Cambria','Cambria'],['courier','Courier New','Courier New'],
 ['latin-serif','Noto Serif','Noto Serif'],['baskerville','Libre Baskerville','Libre Baskerville'],['roboto','Roboto','Roboto']
]
western.push(...printFonts.map(f=>f.font))
fonts.push(...brushFonts,...western)
export const latinText=text=>/[\p{Script=Latin}\p{Script=Cyrillic}]/u.test(text)&&!/[\p{Script=Han}ぁ-ヿ]/u.test(text)
export const family=([,,...names])=>names.map(s=>'"'+s+'"').join(',')
import {sample,glyph,similarity,degraded} from './glyphs.js'
const web=new Set([...brushFonts.map(f=>f[0]),...printFonts.map(f=>f.font[0]),'latin-serif','baskerville','roboto','sc','tc','hk','jp','thin','bold','wen','sans','neo','zen','ship'])
const available=new Map()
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

export async function rank({image,text,boxes},report,candidates=fonts){
 const latin=latinText(text)
 const letters=Array.from(text)
 if(/\p{Script=Cyrillic}/u.test(text))candidates=candidates.filter(f=>!['baskerville','georgia'].includes(f[0]))
 candidates=candidates.filter(f=>f[0].startsWith('local')||western.includes(f)===latin)
 const samples=letters.map((ch,i)=>({ch,box:boxes[i]})).filter(o=>o.box&&(latin?/[\p{Script=Latin}\p{Script=Cyrillic}]/u:/[\p{Script=Han}ぁ-ヿ]/u).test(o.ch)).slice(0,10)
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
   if(!await load(font,word))return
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
   report(font[0],Math.min(1,mean*(scores.length/count)**.5))
  }catch{ /* Unavailable fonts are never ranked. */ }
 }))
}
