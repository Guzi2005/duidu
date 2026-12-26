// Clockwise correction in screen coordinates. The scan itself never moves.
export function rotation([l,t,r,b],degrees){
 const w=r-l,h=b-t,a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 const width=Math.ceil(Math.abs(w*c)+Math.abs(h*s)),height=Math.ceil(Math.abs(w*s)+Math.abs(h*c))
 function inverse(x,y){
  x-=width/2;y-=height/2
  return [l+w/2+c*x+s*y,t+h/2-s*x+c*y]
 }
 function box([x,y,u,v]){
  const pts=[[x,y],[u,y],[u,v],[x,v]].map(([i,j])=>inverse(i,j))
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
  const left=Math.max(l,Math.min(r-1,Math.min(...xs))),top=Math.max(t,Math.min(b-1,Math.min(...ys)))
  return [left,top,Math.min(r,Math.max(left+1,...xs)),Math.min(b,Math.max(top+1,...ys))]
 }
 return {width,height,a,inverse,box}
}
export function upright(source,degrees){
 if(!degrees)return source
 const {width,height,a}=rotation([0,0,source.width,source.height],degrees)
 if(width*height>32000000)throw Error('请缩小斜排选区。')
 const c=document.createElement('canvas');c.width=width;c.height=height
 const g=c.getContext('2d')
 g.fillStyle='white';g.fillRect(0,0,width,height)
 g.translate(width/2,height/2);g.rotate(a);g.drawImage(source,-source.width/2,-source.height/2)
 return c
}
export const corners={
 bl:[[0,0],[1,1],[0,1]],br:[[1,0],[1,1],[0,1]],
 tl:[[0,0],[1,0],[0,1]],tr:[[0,0],[1,0],[1,1]]
}
