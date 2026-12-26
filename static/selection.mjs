// Polygon clipping uses page coordinates. Store normalized rings so resize and move
// can reuse the same outline. Outer rings and holes have opposite windings.
export function combine(clip,region,points,op){
 const incoming=[points]
 let polygons
 if(op==='new')polygons=clip.union(incoming)
 else{
  const [x,y,r,b]=region.box
  const shape=region.polygons||[[region.outline||[[0,0],[1,0],[1,1],[0,1]]]]
  const current=shape.map(poly=>poly.map(ring=>ring.map(([u,v])=>[x+u*(r-x),y+v*(b-y)])))
  polygons=clip[op==='add'?'union':op==='intersect'?'intersection':'difference'](current,incoming)
 }
 if(!polygons.length)throw Error('选区为空，请调整范围。')
 const box=[Infinity,Infinity,-Infinity,-Infinity]
 for(const [x,y] of polygons.flat(2)){
  box[0]=Math.min(box[0],Math.floor(x));box[1]=Math.min(box[1],Math.floor(y))
  box[2]=Math.max(box[2],Math.ceil(x));box[3]=Math.max(box[3],Math.ceil(y))
 }
 const [l,t,r,b]=box
 if(r-l<4||b-t<4)throw Error('选区太小。')
 return {box,polygons:polygons.map(poly=>poly.map(ring=>ring.map(([x,y])=>[(x-l)/(r-l),(y-t)/(b-t)])))}
}
export function validShape(data){
 return Array.isArray(data)&&data.length&&data.every(poly=>Array.isArray(poly)&&poly.length&&poly.every(ring=>Array.isArray(ring)&&ring.length>=3&&ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&x>=0&&x<=1))))
}

export function containsCentre({box:[l,t,r,b],polygons,outline,kind},[x,y,u,v]){
 const a=((x+u)/2-l)/(r-l),h=((y+v)/2-t)/(b-t)
 if(!(a>=0&&a<=1&&h>=0&&h<=1))return false
 if(kind==='frame'||(!polygons&&!outline))return true
 let hit=false
 for(const ring of polygons?.flat()||[outline]){
  let [px,py]=ring.at(-1)
  for(const [nx,ny] of ring){
   if((ny>h)!==(py>h)&&a<(px-nx)*(h-ny)/(py-ny)+nx)hit=!hit
   px=nx;py=ny
  }
 }
 return hit
}
