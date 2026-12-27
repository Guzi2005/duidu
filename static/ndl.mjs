// Match only reciprocal, unambiguous line boxes. Never attach a nearby ruby or split line.
function overlap([x,y,u,v],[a,b,c,d]){
 const w=u-x,h=v-y,l=c-a,k=d-b
 if(Math.min(w,h,l,k)<=0||(w<h)!==(l<k))return 0
 const hit=Math.max(0,Math.min(c,u)-Math.max(x,a))*Math.max(0,Math.min(d,v)-Math.max(y,b))
 return hit/Math.max(w*h,l*k)
}
export function matchLines(rows,lines){
 const hits=[],count=new Map()
 for(const row of rows){
  const matches=[]
  for(const line of lines){
   if(!line.text||overlap(row.box,line.box)<.52)continue
   count.set(line,(count.get(line)||0)+1)
   matches.push(line)
  }
  if(matches.length===1)hits.push([row,matches[0]])
 }
 return hits.filter(([,line])=>count.get(line)===1)
}
export function attachReadings(page,lines){
 const matches=matchLines(page.rows,lines)
 for(const [r,s] of matches){
  r.variants['NDLOCR-Lite']=s.text
  delete r.evidenceText
 }
 return matches.length
}
