// Documentary evidence only. Counts are from other editions, not glyph labels.
let cached
export function loadCounts(){
 return cached??=fetch(new URL('./periodical-counts.json',import.meta.url))
  .then(r=>{if(!r.ok)throw Error('语料未载入');return r.json()})
  .then(data=>data.counts).catch(()=>{cached=null;return null})
}
const han=c=>typeof c==='string'&&/^\p{Script=Han}$/u.test(c)

export function evidence(counts,left,right,a,b){
 if(!counts||a===b||!han(a)||!han(b)||!han(left)&&!han(right))return null
 const tokens=ch=>[han(left)&&han(right)&&left+ch+right,han(left)&&left+ch,han(right)&&ch+right]
 const runs=[tokens(a),tokens(b)]
 const options=[]
 for(let side=0;side<2;side++)for(let i=0;i<3;i++){
  const term=runs[side][i],pair=counts[term]
  if(!pair)continue
  const [jing,shen]=pair,n=jing+shen
  const [j,s]=counts[runs[1-side][i]]||[0,0]
  const threshold=i===0?Math.max(2,3*(j+s)):Math.max(6,4*(j+s+1))
  if(n<threshold)continue
  const label=[jing&&'晶报 '+jing,shen&&'申报 '+shen].filter(Boolean).join(' · ')
  options.push({ch:side?b:a,term,label,n,three:i===0})
 }
 if(!options.length)return null
 options.sort((a,b)=>b.three-a.three||b.n-a.n)
 const best=options[0]
 if(options.some(o=>o.ch!==best.ch&&o.three===best.three))return null
 return {ch:best.ch,term:best.term,label:best.label}
}

export function periodicalHints(sections,counts){
 const result={}
 let id=0
 for(const {cells} of sections)for(let j=0;j<cells.length;j++,id++){
  const c=cells[j]
  if(c.same)continue
  const neighbour=k=>{
   const e=cells[k]
   return e&&e.line===c.line&&e.same&&e.a===e.b?e.a:null
  }
  const hit=evidence(counts,neighbour(j-1),neighbour(j+1),c.a,c.b)
  if(hit)result[id]=hit
 }
 return result
}
