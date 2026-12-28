import {register,warp} from './type-fusion.mjs'
import {intersects} from './ocr-mask.mjs'

// We can measure consistency with the observed print, never its unworn shape.
// Use both grids: resampling the target alone can favor an over-smoothed tile.
export function overlapScores(a,b){
 return [96,128,160].map(t=>{
  let hits=0,total=0
  for(let i=0;i<a.length;i++){
   const x=a[i]>=t,y=b[i]>=t
   hits+=x&&y?2:0
   total+=Number(x)+Number(y)
  }
  return total?hits/total:0
 })
}
const diff=(a,b)=>a.map((v,i)=>v-b[i])
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
const mass=a=>a.reduce((x,y)=>x+y,0)
export function comparePrint(original,anchor,merged){
 const fit=register(original,anchor)
 if(!fit)return null
 const single=warp(original,anchor,fit.matrix)
 const scores=overlapScores(original.alpha,single)
 const baseline=mass(original.alpha)
 const ratio=mass(single)/baseline
 const result={fit,single,scores,ratio}
 if(merged){
  const other=register(anchor,original)
  const ref=warp(anchor,original,other.matrix)
  const fused=warp(original,merged,fit.matrix)
  const fusedScores=overlapScores(original.alpha,fused)
  const gain=diff(fusedScores,scores)
  const reverse=diff(overlapScores(ref,merged.alpha),overlapScores(ref,anchor.alpha))
  Object.assign(result,{fused,fusedScores,gain,reverse,fusedRatio:mass(fused)/baseline})
 }
 return result
}

// Synthetic boldening, clipping and uncertain registration must not win by
// improving just a few pixels at the binarization threshold.
const stableInk=v=>v>=.81&&v<=1.19
export function choosePrint(test,{collision=false,keep=false,singleOnly=false}={}){
 const original=reason=>({mode:'original',reason})
 const single=reason=>stableInk(test.ratio)?{mode:'single',reason}:original('单枚墨量变化过大')
 if(keep)return original('手动保留原印')
 if(collision)return original('与另一处字框重叠')
 if(!test||test.fit.score<.70||test.scores[1]<.67)return original('配准不足')
 if(singleOnly)return single('手动择优取一枚')
 if(!test.gain)return single('可用参照不足')
 if(!stableInk(test.fusedRatio))return single('融合墨量变化过大')
 if(Math.min(test.gain[1],test.reverse[1])<=0)return single('双向比对未同时改善')
 for(const gains of [test.gain,test.reverse]){
  if(Math.min(...gains)<-.005)return single('深浅笔画的结果不一致')
  if(mean(gains)<.005)return single('融合改善不足半个百分点')
 }
 return {mode:'fused',reason:'双向比对稳定改善'}
}

// Sweep the live destinations only. A rejected patch cannot erase its neighbor.
export function collisions(targets){
 const conflicts=new Set(),open=[]
 for(const e of [...targets].sort((a,b)=>a.box[0]-b.box[0])){
  for(let i=open.length-1;i>=0;i--){
   const other=open[i]
   if(other.box[2]<=e.box[0])open.splice(i,1)
   else if(intersects(other.box,e.box)){
    conflicts.add(e.id);conflicts.add(other.id)
   }
  }
  open.push(e)
 }
 return conflicts
}

// Modify ink coverage, retaining the local paper and printing color. The source
// is not a blank white rectangle. Removed pixels belong to the surrounding scan.
export function applyInk(pixels,old,ink,allowed){
 const paper=[0,0,0],black=[0,0,0]
 let n=0,m=0
 for(let i=0;i<ink.length;i++){
  if(!allowed[i]||pixels[4*i+3]!==255)continue
  const sample=old[i]<12?paper:old[i]>240?black:null
  if(!sample)continue
  if(sample===paper)n++
  else m++
  for(let j=0;j<3;j++)sample[j]+=pixels[4*i+j]
 }
 if(!n||!m)return false
 for(let i=0;i<ink.length;i++){
  if(!allowed[i]||pixels[4*i+3]!==255||old[i]===ink[i])continue
  const more=ink[i]>old[i]
  const f=more?(ink[i]-old[i])/(255-old[i]):(old[i]-ink[i])/old[i]
  for(let j=0;j<3;j++){
   const k=4*i+j,to=more?black[j]/m:paper[j]/n
   pixels[k]+=f*(to-pixels[k])
  }
 }
 return true
}
