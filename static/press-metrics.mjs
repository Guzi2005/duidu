const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const percentile=(a,q)=>a.sort((x,y)=>x-y)[Math.floor((a.length-1)*q)]
const tau=2*Math.PI

// Look for recurring low-ink gutters. Search around both the column width
// and the observed advance. Neither OCR count nor square type is assumed.
function rhythm(profile,em,n){
 const length=profile.length,guess=length/n
 const gaps=[]
 let total=0
 for(let j=0;j<length;j++){
  const weight=Math.max(0,1-profile[j]/(em*.25))**2
  if(weight>.04){gaps.push([j+.5,weight]);total+=weight}
 }
 if(total<length*.032||total>length*.55)return
 const lo=Math.max(3,Math.floor(length/(em*1.52)))
 const hi=Math.min(220,Math.ceil(length/(em*.72)))
 let best
 for(let count=lo;count<=hi;count++){
  const pitch=length/count
  let re=0,im=0
  for(const [i,w] of gaps){
   re+=Math.cos(tau*i/pitch)*w
   im+=Math.sin(tau*i/pitch)*w
  }
  const phase=Math.atan2(im,re)/tau
  const strength=Math.hypot(re,im)/total
  const score=strength-Math.abs(phase)*.35-Math.abs(Math.log(pitch/em))*.23+(count===n?.07:0)
  if(!best||score>best.score)best={score,count,pitch,phase}
 }
 if(!best||best.score<.24||Math.abs(best.phase)>.31)return
 const {count,pitch,phase}=best,slots=[]
 for(let i=0;i<count;i++){
  const l=i?Math.round((i+phase)*pitch):0
  const r=i===count-1?length:Math.round((i+1+phase)*pitch)
  let a=l,b=r,ink=0
  for(let k=l;k<r;k++)ink+=profile[k]
  if(ink<em*pitch*.028)continue
  while(a<b&&profile[a]<em*.1)a++
  while(b>a&&profile[b-1]<em*.1)b--
  const center=(i+.5+phase)*pitch
  slots.push({l,r,center:clamp((a+b)/2,center-pitch*.09,center+pitch*.09),span:b-a,ink})
 }
 if(slots.length<n||slots.length<3||guess<em*.64)return
 return {pitch,slots}
}

// Assign readings to existing ink, in order. Never invent a reading for
// extra printed characters. Long omissions stay outside the erase mask.
function anchors(row,vertical,box,slots,n){
 const k=vertical?1:0,chars=Array.from(row.text)
 const indices=chars.flatMap((c,i)=>c.trim()?[i]:[])
 const src=row.cells
 if(!vertical&&src?.[indices[0]]?.[0]>src?.[indices.at(-1)]?.[0])indices.reverse()
 const cells=src?.slice()||[],mask=[],holes=[]
 let prev=-1
 for(const [j,i] of indices.entries()){
  const raw=src?.[i]
  const target=raw?(raw[k]+raw[k+2])/2-box[k]:(j+.5)*(box[k+2]-box[k])/n
  let best=prev+1
  while(best<slots.length-n+j&&Math.abs(slots[best+1].center-target)<Math.abs(slots[best].center-target))best++
  const s=slots[best],cell=box.slice()
  // A single missed slot between two uncertain readings is not a safe
  // boundary for compositing a scan fragment. Keep longer omissions only.
  if(best===prev+2&&slots[prev+1].r===s.l){
   cell[k]=box[k]+slots[prev+1].l
   if(prev>=0&&slots[prev].r===slots[prev+1].l)holes.push(j)
  }else cell[k]=box[k]+s.l
  prev=best
  cell[k+2]=box[k]+s.r
  mask.push(cell)
  cells[i]=cell.slice()
  const half=Math.min(s.center-s.l,s.r-s.center)
  cells[i][k]=box[k]+s.center-half;cells[i][k+2]=box[k]+s.center+half
 }
 if(slots.length===prev+2&&slots[prev].r===slots.at(-1).l)mask.at(-1)[k+2]=box[k]+slots.at(-1).r
 return {cells,mask,holes}
}

// Compare short horizontal and vertical ink runs. Uniform strokes are
// evidence for sans faces only at a resolution where the difference can
// be measured. Noisy small type keeps the regional body face.
function contrast(data,w,h,em){
 if(em<32)return
 const limit=Math.floor(em*.19)
 function stroke(step,length,lines,stride){
  let count=0,mass=0
  for(let a=0;a<lines;a++){
   let run=0
   for(let i=0;i<=length;i++){
    if(i<length&&data[4*(a*stride+i*step)+1]<144){run++;continue}
    if(run<=limit){count+=run;mass+=run*run}
    run=0
   }
  }
  return mass/count
 }
 const ratio=stroke(1,w,h,w)/stroke(w,h,w,1)
 if(Number.isFinite(ratio))return ratio
}

// Read one unprocessed line at a time. The profiles have source-pixel
// units, so zoom, backing-store scale and user font choices do not enter.
export function measureType(read,row,vertical,nominal){
 const box=(row.orig||row.box).map(Math.round)
 const [x,y,u,v]=box,w=u-x,h=v-y
 const len=vertical?h:w,cross=vertical?w:h
 const n=Array.from(row.text).filter(c=>c.trim()).length
 if(n<3||!read||cross<8||cross>nominal*1.8||len<nominal*2||w*h>1500000||len>16000)return
 const pixels=read(x,y,w,h)
 if(!pixels)return
 const along=new Float32Array(len),across=new Float32Array(cross)
 let ink=0
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const z=pixels[4*(j*w+i)+1]
  if(z>=172)continue
  const mass=Math.min(1,(172-z)/85)
  along[vertical?j:i]+=mass
  across[vertical?i:j]+=mass
  ink+=mass
 }
 if(ink<.055*w*h||ink>.65*w*h)return
 let a=0,b=cross
 while(a<b&&across[a]<len*.12)a++
 while(b>a&&across[b-1]<len*.12)b--
 if(b-a<nominal*.55)return
 const grid=(row.cells?.length===Array.from(row.text).length||!/\s/u.test(row.text))?rhythm(along,nominal,n):null
 const strokeRatio=contrast(pixels,w,h,nominal)
 const axis=box[vertical?0:1]+(a+b)/2
 const width=Math.min(nominal*1.16,(b-a)/.93)
 if(!grid)return {axis,width,strokeRatio,density:ink/(len*width)}
 const {pitch,slots}=grid
 const length=Math.min(pitch*.99,percentile(slots.map(s=>s.span),.75)/.93)
 if(length<nominal*.6)return
 const density=percentile(slots.map(s=>s.ink),.5)/(width*length)
 return {axis,width,length,density,strokeRatio,...anchors(row,vertical,box,slots,n)}
}

// One weight per block. Tiny scans need substantial evidence before
// changing weight. Sparse runs and isolated punctuation do not vote.
export function pressWeight(face,density,ratio){
 if(face!=='tc'&&face!=='sc')return face
 if(ratio>=.96&&ratio<=1.055)return density>=.28?face+'-black':face==='tc'?'tc-sans':'sans'
 if(density>=.405)return face+'-heavy'
 if(density>=.275)return face==='tc'?'tc-bold':'bold'
 if(density>=.21)return face+'-medium'
 return face
}
