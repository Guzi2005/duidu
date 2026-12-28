// All samples must come from reviewed, labelled, non-overlapping targets
// on one scan. Hold out the query image even if it occurs under another ID.
import {describeType,typeFamilies,readType,largeVote,largeFloor} from '../static/type-groups.mjs'
import {repairTrial,mendPrint} from '../static/ink-repair.mjs'
import {selectType} from '../static/type-guide.mjs'
import {intersects} from '../static/ocr-mask.mjs'
import {applyInk,overlapScores} from '../static/ink-choice.mjs'
import {simulateWear,wearKinds} from './ink-wear.mjs'

export function evaluateReadings(samples){
 const library=samples.map(describeType),floor=largeFloor(library)
 return library.map(({ch,...query})=>{
  const votes=readType(query,library,floor),vote=largeVote(votes)
  const near=votes.near
  const fallback=near?.score>=.6&&near.gap>=.15?near.ch:null
  return {id:query.id,ch,...votes,fallback,combined:vote?.ch||fallback}
 })
}

function inkScore(gray,clean,old,patch){
 const rgba=new Uint8ClampedArray(gray.length*4)
 gray.forEach((v,i)=>{rgba.fill(v,4*i,4*i+3);rgba[4*i+3]=255})
 if(patch)applyInk(rgba,old,patch.alpha,new Uint8Array(gray.length).fill(1))
 const alpha=gray.map((_,i)=>255-rgba[4*i])
 const dice=overlapScores(clean.map(v=>255-v),alpha)[1]
 let harmed=0
 for(let i=0;i<gray.length;i++){
  if((clean[i]<128)===(gray[i]<128)&&(alpha[i]>=128)!==(clean[i]<128))harmed++
 }
 return {dice,harmed}
}

// Recompute the family assignment after damage. The original is used only
// by the scorer. Character identity is given for repair, hidden for reading.
export function evaluateGuides(samples,ids,seed){
 const library=samples.map(describeType),floor=largeFloor(library),rows=[]
 for(const target of samples){
  const {id,ch,gray:clean,box,group}=target,w=box[2]-box[0]
  if(!ids.has(id))continue
  const peers=samples.filter(p=>p.ch===ch&&id!==p.id&&!intersects(box,p.box)).slice(0,96)
  const descriptors=peers.map(describeType)
  for(let k=0;k<wearKinds.length;k++)for(const level of k?[1,2]:[0]){
   const gray=simulateWear(clean,w,k,level,seed+id*997+k*17+level*101)
   const s={...target,gray}
   const families=typeFamilies([...descriptors,describeType(s)])
   const options=selectType(s,peers,families,floor),{guide,same}=options
   const others=peers.filter(t=>t.group===group&&t.id!==guide?.id)
   const plain=repairTrial([s,...others])
   const within=options.excluded.length?repairTrial([s,...same]):plain
   const final=repairTrial([s,...others],options)
   const old=plain?.old||Uint8ClampedArray.from(gray,v=>255-v)
   const patches=[null,plain?.patch,within?.patch,guide&&mendPrint(old,w,[guide]),final?.patch]
   const [before,baseline,cluster,largeOnly,combined]=patches.map(p=>inkScore(gray,clean,old,p))
   rows.push({id,ch,kind:wearKinds[k],level,guide:guide?.id,before,baseline,cluster,largeOnly,combined})
  }
 }
 return rows
}
