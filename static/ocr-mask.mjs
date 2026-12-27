// All coordinates here are original page pixel edges. The same rectangles
// are erased on the OCR copy and restored from the scan in the proof.
export function protectedRects(regions){
 const out=[]
 for(const {kind,box,polygons,outline,preserve} of regions){
  if(kind==='group'||kind==='column'&&!preserve)continue
  if(kind!=='frame'){out.push(polygons||outline?[...box,polygons||[[outline]]]:box);continue}
  const [x,y,r,b]=box
  const n=Math.max(1,Math.round(Math.min((r-x)/3,(b-y)/3,Math.max(5,Math.min(r-x,b-y)*.06))))
  out.push([x,y,r,y+n],[x,b-n,r,b],[x,y+n,x+n,b-n],[r-n,y+n,r,b-n])
 }
 return out
}

export function intersects([x,y,r,b],[l,t,u,v]){
 return x<u&&r>l&&y<v&&b>t
}

// Detect thin continuous rules left inside a column after page segmentation.
// Require both an absolute length and a high aspect ratio to spare glyphs.
export function ruleRects(pixels,w,h){
 const boxes=[]
 function scan(vertical){
  const length=vertical?h:w,depth=vertical?w:h
  const min=Math.max(88,Math.round(length*.17))
  if(length<min)return
  const tracks=[]
  for(let j=0;j<depth;j++){
   let start=-1,end=0
   for(let i=0;i<=length;i++){
    const k=4*(vertical?i*w+j:j*w+i)
    if(i<length&&pixels[k+3]>128&&pixels[k+1]<156){
     if(start<0)start=i
     end=i
    }
    if(start<0||(i<length&&i-end<=2))continue
    if(end-start+1>=min){
     let match
     for(let n=tracks.length-1;n>=0;n--){
      const t=tracks[n]
      if(j-t.y>1)break
      if(Math.min(end,t.r)-Math.max(start,t.l)>.8*(end-start)){match=t;break}
     }
     if(match){
      match.y=j;match.l=Math.min(match.l,start);match.r=Math.max(match.r,end)
     }else tracks.push({l:start,r:end,t:j,y:j})
    }
    start=-1
   }
  }
  for(const {l,r,t,y} of tracks){
   const width=y-t+1
   if(width>Math.max(3,depth*.012)||r-l<24*width)continue
   const top=Math.max(0,t-1),bottom=Math.min(depth,y+2)
   boxes.push(vertical?[top,l,bottom,r+1]:[l,top,r+1,bottom])
  }
 }
 scan(false);scan(true)
 return boxes
}
export function maskKey(column,rects,lang){
 return JSON.stringify([lang,column.dir,column.turn||0,column.role||null,column.box,column.polygons||column.outline||null,!!column.darkOverprint,column.art||'',column.rtl||false,rects.filter(b=>intersects(b,column.box))])
}
