// Compare ink in normalized glyph boxes. All samples stay in this browser.
export const fonts=[
 ['song','宋体','SimSun','宋体'],['ming','細明體','MingLiU','細明體'],
 ['pming','新細明體','PMingLiU','新細明體'],['hkscs','細明體 HKSCS','MingLiU_HKSCS','細明體_HKSCS'],
 ['sct','宋体 繁','Songti TC'],['scs','宋体 简','Songti SC'],
 ['mincho','ＭＳ 明朝','MS Mincho','ＭＳ 明朝'],['yu','游明朝','Yu Mincho','YuMincho'],
 ['hira','ヒラギノ明朝','Hiragino Mincho ProN','Hiragino Mincho ProN W3'],
 ['sc','思源宋系 · 简中','Noto Serif SC'],['tc','思源宋系 · 台灣','Noto Serif TC'],
 ['hk','思源宋系 · 香港','Noto Serif HK'],['jp','明朝 · 日本','Noto Serif JP'],
 ['old','京華老宋体','KingHwaOldSong','京華老宋体'],['press','老報宋','Old Newspapers Sung','老報宋'],
 ['kai','楷体','KaiTi','楷体'],['stkai','华文楷体','STKaiti','华文楷体'],
 ['fang','仿宋','FangSong','仿宋'],['zhong','华文中宋','STZhongsong','华文中宋'],
 ['gbkai','楷体 GB2312','KaiTi_GB2312','楷体_GB2312'],['li','隶书','LiSu','隶书'],['light','华文细黑','STXihei','华文细黑'],['small','方正小标宋','方正小标宋简体','FZXiaoBiaoSong-B05S'],['biao','方正大标宋','方正大标宋_GBK','FZDaBiaoSong-B06'],['hei','黑体','SimHei','黑体'],['flat','方正粗雅宋扁','方正粗雅宋扁_GBK','FZYaSong-BC-GBK']
]
export const family=([,,...names])=>names.map(s=>'"'+s+'"').join(',')
const web=new Set(['sc','tc','hk','jp'])
const surface=n=>{const c=document.createElement('canvas');c.width=c.height=n;return c.getContext('2d',{willReadFrequently:true})}
const ctx=surface(96)
function mask(draw){
 ctx.fillStyle='white';ctx.fillRect(0,0,96,96);ctx.fillStyle='black';draw(ctx)
 const pixels=ctx.getImageData(0,0,96,96).data
 let x0=96,x1=0,y0=96,y1=0,dark=255
 for(let i=0;i<pixels.length;i+=4)dark=Math.min(dark,pixels[i+1])
 if(dark>218)return
 for(let y=0;y<96;y++)for(let x=0;x<96;x++){
  if(pixels[4*(y*96+x)+1]>(dark+255)*.5)continue
  x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
 }
 if(x1-x0<6||y1-y0<6)return
 const vec=new Float32Array(32*32)
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
  const i=(x-x0)*31/(x1-x0),j=(y-y0)*31/(y1-y0)
  const k=Math.floor(j)*32+Math.floor(i),a=i%1,b=j%1
  const ink=Math.max(0,235-pixels[(y*96+x)*4+1])
  vec[k]+=ink*(1-a)*(1-b)
  if(a)vec[k+1]+=ink*a*(1-b)
  if(b)vec[k+32]+=ink*(1-a)*b
  if(a*b)vec[k+33]+=ink*a*b
 }
 const norm=Math.hypot(...vec)
 return norm?vec.map(x=>x/norm):null
}
function similarity(a,b){
 let sum=0
 for(let i=0;i<a.length;i++)sum+=a[i]*b[i]
 return sum
}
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
export async function rank({image,text,boxes},report){
 const letters=Array.from(text)
 const samples=letters.map((ch,i)=>({ch,box:boxes[i]})).filter(o=>o.box&&/[\p{Script=Han}ぁ-ヿ]/u.test(o.ch)).slice(0,6)
 if(!samples.length)return
 const refs=samples.map(({box:[x,y,r,b]})=>{
  const len=Math.max(r-x,b-y,1),w=(r-x)*90/len,h=(b-y)*90/len
  return mask(c=>c.drawImage(image,x,y,r-x,b-y,(96-w)/2,(96-h)/2,w,h))
 })
 const word=samples.map(s=>s.ch).join('')
 if(!refs.some(Boolean))return
 await Promise.all(fonts.map(async font=>{
  try{   if(!await load(font,word))return
   const scores=[]
   samples.forEach(({ch},i)=>{
    if(!refs[i])return
    const candidate=mask(c=>{
     c.font='76px '+family(font);c.textAlign='center';c.textBaseline='middle';c.fillText(ch,48,49)
    })
    if(candidate)scores.push(similarity(refs[i],candidate))
   })
   if(!scores.length)return
   const score=scores.reduce((a,b)=>a+b)/scores.length
   report(font[0],score)
  }catch{}
 }))
}

