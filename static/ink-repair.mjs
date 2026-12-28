import {describeType,largeFloor,typeFamilies} from './type-groups.mjs'
import {selectType,reconcile} from './type-guide.mjs'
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

function fractures(a,w){
 let gaps=0,ink=0
 for(let i=0;i<a.length;i++){
  if(a[i]>=128)ink++
  else if((i%w>0&&i%w<w-1&&a[i-1]>=128&&a[i+1]>=128)||
    (a[i-w]>=128&&a[i+w]>=128))gaps++
 }
 return gaps/Math.max(ink,1)
}

// An isolated fleck has no path to the printed stroke. Never use a
// low neighbor count alone to cut off a taper or a hook.
function flecks(old,w,median){
 const seen=new Uint8Array(old.length),spots=new Uint8Array(old.length)
 let count=0
 for(let i=0;i<old.length;i++){
  if(seen[i]||old[i]<105)continue
  const area=[i]
  seen[i]=1
  for(const p of area){
   const x=p%w
   for(let j=p-w;j<=p+w;j+=w)for(let z=j-(x>0);z<=j+(x<w-1);z++){
    if(z>=0&&z<old.length&&!seen[z]&&old[z]>=105){area.push(z);seen[z]=1}
   }
  }
  if(area.length>Math.max(8,old.length*.01)||area.some(p=>median[p]>80))continue
  count++
  for(const p of area)spots[p]=1
 }
 return count>=2?spots:null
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
 const mass=old.reduce((a,b)=>a+b,0),reference=median.reduce((a,b)=>a+b,0)
 const heavy=mass>reference*1.19
 const rough=mass<reference*.87&&fractures(old,w)>fractures(median,w)+.05
 const spots=flecks(old,w,median)
 // An empty margin gives no evidence of where a missing terminal ended.
 // Never extend the print more than one pixel beyond surviving ink.
 let left=w,right=-1,top=h,bottom=-1
 for(let i=0;i<old.length;i++)if(old[i]>=36){
  const x=i%w,y=i/w|0
  left=Math.min(left,x);right=Math.max(right,x)
  top=Math.min(top,y);bottom=Math.max(bottom,y)
 }
 const marks=new Int8Array(old.length),seed=new Uint8Array(old.length)
 for(let i=0;i<old.length;i++){
  const v=old[i],m=median[i],more=m>v,x=i%w,y=i/w|0
  if(Math.abs(m-v)<75||support[i]<Math.ceil(n*.6))continue
  if(more&&(x<left-1||x>right+1||y<top-1||y>bottom+1))continue
  if(more?m<151:m>65)continue
  let rim=0,near=0,opposite=0,bridge=0,extra=0,strong=0,blank=0,fade=0
  for(let j=Math.max(0,y-2);j<=Math.min(h-1,y+2);j++)for(let k=Math.max(0,x-2);k<=Math.min(w-1,x+2);k++){
   const p=j*w+k,d=(median[p]-old[p])*(more?1:-1)
   if(old[p]>145)rim++
   if(d>120)extra++
   if(d>182)strong++
   if(d>70&&old[p]>40&&old[p]<165)fade++
   if(d< -110)opposite++
   if(p===i||Math.max(Math.abs(x-k),Math.abs(y-j))>1)continue
   if(old[p]>145)near++
   if(old[p]<60)blank++
   if(p<i&&x*2-k>=0&&x*2-k<w&&old[p]>148&&old[2*i-p]>148)bridge++
  }
  if(spots?.[i]&&rim<=10){marks[i]=-1;seed[i]=1;continue}
  if(opposite>1)continue
  if(more){
   marks[i]=1
   // A contour displaced along a stroke can have a large total residual.
   // Look for a core away from that contour before propagating changes.
   const votes=support[i]>=Math.ceil(n*.75)
   const cavity=near>=7&&bridge>=3
   const openCore=rim<=8&&(near===0||extra>=9&&near<=2)
   if((rough&&bridge&&m>=171&&v<94&&near>=2&&support[i]>=Math.max(2,n*.75))||
    (m>205&&v<68&&votes&&cavity&&(rough||rim>=19))||
    (m>188&&extra>=7&&strong>=4&&opposite===0&&blank>=5&&(rough||openCore))||
    (v>=32&&m>160&&fade>=5))seed[i]=1
  }else{
   if(near<=1)continue
   marks[i]=-1
   if(m<32&&v>195&&opposite===0&&
    (extra>=8&&strong>=5&&near>=5&&(heavy||extra>=10&&strong>=7)))seed[i]=1
  }
 }
 if(seed.reduce((sum,x)=>sum+x,0)<Math.max(3,old.length*.006))return null
 // A few isolated disagreements are common even in intact type.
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
  if(dir>0&&!seed[i]&&support[i]<Math.ceil(n*.75))continue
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
export function repairTrial(samples,options){
 const items=samples.map(({ch,group,box,gray})=>({ch,group,region:0,box,crop:{box,gray},checked:true,score:100}))
 const out=buildBank({items}),target=out[0]
 if(!target)return null
 const refs=repairSources({},items,target,out.filter(Boolean))
 if(!refs.length)return null
 const old=printAlpha({},target),w=target.box[2]-target.box[0]
 const sources=refs.map(({id,matrix,score})=>({id:samples[id].id,matrix,score}))
 const base=mendPrint(old,w,refs),guide=options?.guide
 const within=options?.excluded.length?repairTrial([samples[0],...options.same])?.patch:base
 // A single aligned large impression may vote alongside same-size sources.
 const mixed=guide?mendPrint(old,w,[...refs,guide]):base
 const patch=reconcile(old,base,within,mixed,guide)
 return {sources,old,anchor:refs[0].alpha,base,patch,single:mendPrint(old,w,refs.slice(0,1))}
}

export function repairBatch(samples){
 const groups=new Map(),library=samples.map(describeType)
 const families=typeFamilies(library),floor=largeFloor(library)
 for(const s of samples){
  if(!groups.has(s.ch))groups.set(s.ch,[])
  groups.get(s.ch).push(s)
 }
 const results=new Map()
 for(const group of groups.values())for(const s of group){
  const peers=group.filter(e=>e!==s&&!intersects(s.box,e.box)).slice(0,96)
  const choice=selectType(s,peers,families,floor)
  const others=peers.filter(e=>e.group===s.group&&e.id!==choice.guide?.id)
  const trial=others.length?repairTrial([s,...others],choice):null
  const type={...families.get(s.id),large:Math.min(s.box[2]-s.box[0],s.box[3]-s.box[1])>=floor}
  if(choice.guide){
   const {id,similarity,score}=choice.guide
   type.guide={id,similarity,score}
  }
  if(trial||others.length||type.large||type.guide)results.set(s.id,{...trial,type})
 }
 return results
}
