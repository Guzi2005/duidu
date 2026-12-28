import {buildBank} from './press-bank.mjs'
import {cut,register,warp} from './type-fusion.mjs'
import {intersects} from './ocr-mask.mjs'

// Keep isolated ink for the repair pass. It can be a speck or punctuation.
// Registration still uses cut()'s denoised plate.
export function printAlpha(scan,e){
 const [l,t,r,b]=e.box,w=r-l
 const alpha=new Uint8ClampedArray(w*(b-t))
 for(let i=0;i<alpha.length;i++){
  const g=e.crop?e.crop.gray[i]:scan.gray[(t+Math.floor(i/w))*scan.width+l+i%w]
  alpha[i]=255*Math.max(0,Math.min(1,(e.white-12-g)/(e.white-28)))
 }
 return alpha
}
export function repairSources(scan,items,target,candidates){
 const a=cut(scan,target),fits=[],ch=items[target.id]
 const valid=candidates.filter(e=>{
  if(e===target||e.id===target.id||e.quality<60||intersects(e.box,target.box))return false
  const ref=items[e.id]
  if(ref.group!==ch.group||ref.ch!==ch.ch)return false
  const [x,y,r,b]=e.box
  return Math.min(a.width/(r-x),(r-x)/a.width,a.height/(b-y),(b-y)/a.height)>=.8
 })
 valid.sort((p,q)=>q.quality-p.quality||p.id-q.id)
 for(const e of valid.slice(0,10)){
  const b=cut(scan,e),fit=register(a,b)
  if(!fit||fit.score<.58)continue
  fits.push({id:e.id,box:e.box,quality:e.quality,...fit,alpha:warp(a,b,fit.matrix)})
 }
 const chosen=[]
 for(const f of fits.sort((a,b)=>b.score-a.score+.002*(b.quality-a.quality))){
  if(f.score<fits[0].score-.15||chosen.some(v=>intersects(f.box,v.box)))continue
  chosen.push(f)
  if(chosen.length===6)break
 }
 return chosen
}

// Require evidence of a local defect, not a global preference for a print
// that happens to resemble the damaged scan. Preserve the surrounding ink.
export function mendPrint(old,w,refs){
 const n=refs.length,h=old.length/w
 if(!n)return null
 const alpha=old.slice(),median=new Float32Array(old.length),support=new Uint8Array(old.length)
 const values=new Float32Array(n)
 for(let i=0;i<old.length;i++){
  for(let j=0;j<n;j++)values[j]=refs[j].alpha[i]
  values.sort()
  median[i]=(values[n>>1]+values[(n-1)>>1])/2
  for(const v of values)if(median[i]>old[i]?v>=154:v<=80)support[i]++
 }
 // Broken outlines produce many one-pixel gaps between dark neighbors.
 let gaps=0,ink=0
 for(let i=0;i<old.length;i++){
  if(old[i]>=128)ink++
  else if((i%w>0&&i%w<w-1&&old[i-1]>=128&&old[i+1]>=128)||
    (old[i-w]>=128&&old[i+w]>=128))gaps++
 }
 const rough=gaps>ink*.10
 const marks=new Int8Array(old.length),seed=new Uint8Array(old.length)
 for(let i=0;i<old.length;i++){
  const v=old[i],m=median[i],more=m>v,x=i%w,y=i/w|0
  if(Math.abs(m-v)<75||support[i]<Math.ceil(n*.6))continue
  if(more?m<151:m>65)continue
  let near=0,opposite=0,bridge=0,extra=0,strong=0,blank=0,fade=0
  for(let j=Math.max(0,y-2);j<=Math.min(h-1,y+2);j++)for(let k=Math.max(0,x-2);k<=Math.min(w-1,x+2);k++){
   const p=j*w+k,d=(median[p]-old[p])*(more?1:-1)
   if(d>120)extra++
   if(d>182)strong++
   if(d>70&&old[p]>40&&old[p]<165)fade++
   if(d< -110)opposite++
   if(p===i||Math.max(Math.abs(x-k),Math.abs(y-j))>1)continue
   if(old[p]>145)near++
   if(old[p]<60)blank++
   if(p<i&&x*2-k>=0&&x*2-k<w&&old[p]>148&&old[2*i-p]>148)bridge++
  }
  if(opposite>1)continue
  if(more){
   marks[i]=1
   if((rough&&bridge&&m>=180&&v<94&&near>=3&&support[i]>=Math.max(2,n*.75))||
    (m>194&&v<68&&(bridge>=2||near>=6))||
    (m>194&&extra>=7&&strong>=4&&opposite===0&&blank>=5)||
    (v>=38&&m>188&&fade>=5&&extra>=3))seed[i]=1
  }else{
   marks[i]=-1
   if(m<32&&v>195&&opposite===0&&
    (near<=1&&blank>=6||extra>=8&&strong>=5&&near>=5))seed[i]=1
  }
 }
 // Only grow within a small neighborhood of a strongly supported defect.
 let add=0,erase=0
 for(let i=0;i<old.length;i++){
  const dir=marks[i]
  if(!dir)continue
  const x=i%w,y=i/w|0
  let count=0
  for(let j=Math.max(0,y-2);j<=Math.min(h-1,y+2);j++)for(let k=Math.max(0,x-2);k<=Math.min(w-1,x+2);k++){
   const p=j*w+k
   if(marks[p]===dir&&seed[p])count++
  }
  if(!seed[i]&&count<2)continue
  if((x===0||x===w-1||y===0||y===h-1)&&count<4)continue
  if(n===1&&(refs[0].score<.74||count<3))continue
  alpha[i]=median[i]
  if(dir>0)add++
  else erase++
 }
 const changes=add+erase
 if(changes<Math.max(5,old.length*.0065)||changes>old.length*.22)return null
 return {alpha,add,erase}
}

// Re-evaluate quality within this verified type, without competing OCR labels.
export function repairTrial(samples){
 const items=samples.map(({ch,group,box,gray})=>({ch,group,region:0,box,crop:{box,gray},checked:true,score:100}))
 const out=buildBank({items}),target=out[0]
 if(!target)return null
 const refs=repairSources({},items,target,out.filter(Boolean))
 if(!refs.length)return null
 const old=printAlpha({},target),w=target.box[2]-target.box[0]
 const sources=refs.map(({id,matrix,score})=>({id:samples[id].id,matrix,score}))
 return {sources,old,anchor:refs[0].alpha,patch:mendPrint(old,w,refs),single:mendPrint(old,w,refs.slice(0,1))}
}

export function repairBatch(samples){
 const groups=new Map()
 for(const s of samples){
  const key=s.ch+'/'+s.group
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(s)
 }
 const results=new Map()
 for(const group of groups.values())for(const s of group){
  const others=group.filter(e=>s.id!==e.id&&!intersects(s.box,e.box))
  if(others.length)results.set(s.id,repairTrial([s,...others.slice(0,64)]))
 }
 return results
}
