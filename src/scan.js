// Perspective rectification and inverse sampling of a bowed page with variable gutter magnification.
// Corners are ordered clockwise on screen: top-left, top-right, bottom-right, bottom-left.
function normalizeQuad(q){
 if(!Array.isArray(q)||q.length!==4)return null;
 const out=[];
 for(const p of q){
  if(!Array.isArray(p)||p.length<2)return null;
  const x=Number(p[0]),y=Number(p[1]);
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  out.push([x,y])
 }
 let area=0;
 for(let i=0;i<4;i++){const a=out[i],b=out[(i+1)%4];area+=a[0]*b[1]-b[0]*a[1]}
 if(!(area>1e-6))return null;
 for(let i=0;i<4;i++){
  const a=out[i],b=out[(i+1)%4],c=out[(i+2)%4];
  const cross=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
  if(!(cross>1e-8))return null
 }
 return out
}
function homography(q){
 // Map normalized rect coordinates (u,v) to source pixels, then invert for the forward projection.
 const [p0,p1,p2,p3]=q;
 const dx1=p1[0]-p2[0],dx2=p3[0]-p2[0],dx3=p0[0]-p1[0]+p2[0]-p3[0];
 const dy1=p1[1]-p2[1],dy2=p3[1]-p2[1],dy3=p0[1]-p1[1]+p2[1]-p3[1];
 const den=dx1*dy2-dx2*dy1;
 if(!Number.isFinite(den)||Math.abs(den)<1e-9)return null;
 const g=(dx3*dy2-dx2*dy3)/den,h=(dx1*dy3-dx3*dy1)/den;
 const a=p1[0]-p0[0]+g*p1[0],b=p3[0]-p0[0]+h*p3[0],c=p0[0];
 const d=p1[1]-p0[1]+g*p1[1],e=p3[1]-p0[1]+h*p3[1],f=p0[1];
 const A=e-f*h,B=c*h-b,C=b*f-c*e;
 const D=f*g-d,E=a-c*g,F=c*d-a*f;
 const G=d*h-e*g,H=b*g-a*h,I=a*e-b*d;
 const det=a*A+b*D+c*G;
 if(!Number.isFinite(det)||Math.abs(det)<1e-9)return null;
 return {m:[a,b,c,d,e,f,g,h,1],inv:[A/det,B/det,C/det,D/det,E/det,F/det,G/det,H/det,I/det]}
}
function project(m,x,y){
 const z=m[6]*x+m[7]*y+m[8];
 return [(m[0]*x+m[1]*y+m[2])/z,(m[3]*x+m[4]*y+m[5])/z]
}
function geometry(w,h,p){
 const a=(p.tilt?p.angle:0)*Math.PI/180, c=Math.cos(a),s=Math.sin(a);
 
 const k=p.flat?p.bend/100:0,dir=p.side==='right'?-1:1;
 function shape(u){
   const t=dir===1?u:1-u, g=(1-t)**3;
   return [u+dir*Math.abs(k)*.20*t*(1-t)**3,1+Math.abs(k)*.12*g,k*.085*g]
 }
 // Keep the whole original rectangle, including the outermost gutter, inside the page.
 const [,factor,shift]=shape(dir===1?0:1);
 const top=Math.min(-.5,(-.5-shift)/factor),bottom=Math.max(.5,(.5-shift)/factor);
 const center=(top+bottom)*h/2,H=(bottom-top)*h;
 const scale=Math.min(w/(w*c+H*Math.abs(s)),h/(H*c+w*Math.abs(s)));
 const qv=p.perspective!==false?normalizeQuad(p.quad||p.corners):null,hm=qv?homography(qv):null;
 function forward(x,y){
   let rx=x,ry=y;
   if(hm){const t=project(hm.inv,x,y);rx=t[0]*w;ry=t[1]*h}
   let lo=0,hi=1;
   for(let i=0;i<18;i++){let m=(lo+hi)/2;if(shape(m)[0]<rx/w)lo=m;else hi=m}
   const u=(lo+hi)/2,[,f,d]=shape(u),X=w*(u-.5),Y=(ry-h*(.5+d))/f-center;
   return [w/2+scale*(c*X-s*Y),h/2+scale*(s*X+c*Y)]
 }
 function inverse(x,y){
   const dx=(x-w/2)/scale,dy=(y-h/2)/scale,U=(dx*c+dy*s)/w+.5,V=dy*c-dx*s+center;
   if(U<0||U>1)return null;
   const [u,f,d]=shape(U),rx=u*w,ry=h*(.5+d)+V*f;
   if(hm){
     if(rx<0||ry<0||rx>w||ry>h)return null;
     return project(hm.m,rx/w,ry/h)
   }
   return [rx,ry]
 }
 return {c,s,scale,center,shape,forward,inverse,quad:hm?hm.m:null}
}
function estimate(src,w,h){
 // Maximize ink-edge projection in both horizontal and vertical directions (vertical newspapers).
 const hp=[],vp=[],step=Math.max(1,Math.floor(Math.max(w,h)/1050));
 for(let y=Math.ceil(.025*h);y<h*.975;y+=step)for(let x=Math.ceil(w*.035);x<w*.965;x+=step){
  const i=4*(y*w+x)+1;
  if(src[i]>=155)continue;
  if(y>=step&&src[i-w*4*step]-src[i]>45)hp.push(x-w/2,y);
  const left=x>=step?src[i-4*step]:255,right=x+step<w?src[i+4*step]:255;
  if(Math.max(left,right)-src[i]>45)vp.push(x-w/2,y-h/2)
 }
 if(hp.length<280&&vp.length<280)return null;
 const len=Math.ceil(w*1.30+h*1.30+40),offset=Math.ceil(w*.60+h*.10+8);
 function search(pts,vertical){
  const bins=new Float32Array(len);
  function score(a){
   bins.fill(0);
   const slope=Math.tan(Math.PI*a/180);
   for(let i=0;i<pts.length;i+=2){
    const pos=(vertical?pts[i]-pts[i+1]*slope:pts[i+1]+pts[i]*slope)+offset;
    const j=Math.floor(pos),t=pos-j;
    if(j<0||j+1>=len)continue;
    bins[j]+=1-t;bins[j+1]+=t
   }
   let n=0;for(let i=0;i<len;i++)n+=bins[i]*bins[i];return n
  }
  let best=0,peak=score(0),base=peak;
  for(let a=-8;a<=8;a+=.25){const v=score(a);if(v>peak){best=a;peak=v}}
  const around=best;
  for(let j=-5;j<=5;j++){let a=around+j*.05,v=score(a);if(v>peak){best=a;peak=v}}
  return {angle:Math.max(-8,Math.min(8,Math.round(best*20)/20)),peak,base,ratio:base>0?peak/base:0}
 }
 const hb=hp.length>=280?search(hp,false):null,vb=vp.length>=280?search(vp,true):null;
 const good=[hb,vb].filter(r=>r&&r.peak>=r.base*1.04).sort((a,b)=>b.ratio-a.ratio);
 if(good.length)return good[0].angle;
 const any=[hb,vb].filter(Boolean).sort((a,b)=>b.ratio-a.ratio);
 return any.length?0:null
}
function processPage(src,w,h,p){
 const dst=new Uint8ClampedArray(src.length);
 const {c,s,scale,center,shape,quad}=geometry(w,h,p);
 const lum=new Uint8Array(w*h);
 for(let j=0;j<lum.length;j++)lum[j]=(src[j*4]*77+src[j*4+1]*150+src[j*4+2]*29)>>8;
 // Estimate paper tone by a robust upper quantile per tile and interpolate between tiles.
 const unit=Math.max(10,Math.round(Math.min(w,h)/45)),cols=Math.ceil(w/unit),rows=Math.ceil(h/unit);
 const bg=new Float32Array(cols*rows),hist=new Uint32Array(256);
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
   hist.fill(0);let n=0;
   for(let j=y*unit;j<Math.min(h,(y+1)*unit);j++)for(let i=x*unit;i<Math.min(w,(x+1)*unit);i++){hist[lum[j*w+i]]++;n++}
   let t=0,b=255;while(b>0&&(t+=hist[b])<n*.12)b--;bg[y*cols+x]=b
 }
 const ref=bg.slice().sort()[Math.floor(bg.length*.78)];
 const a=p.shadow?p.strength/100:0,b=p.bleed?p.suppress/100:0;
 if(a||b)for(let y=0;y<h;y++){
  const ty=Math.max(0,Math.min(rows-1,y/unit-.5)),Y=Math.floor(ty),r=ty-Y,v=Y*cols,z=Math.min(Y+1,rows-1)*cols;
  for(let x=0;x<w;x++){
   const tx=Math.max(0,Math.min(cols-1,x/unit-.5)),X=Math.floor(tx),u=tx-X,Q=Math.min(cols-1,X+1);
   const paper=(bg[v+X]*(1-u)+bg[v+Q]*u)*(1-r)+(bg[z+X]*(1-u)+bg[z+Q]*u)*r;
   const i=y*w+x,k=i*4,l=lum[i],dist=(p.side==='right'?w-1-x:x)/w;
   const fade=Math.max(0,1-dist/(p.width/100)),mask=fade*fade*(3-2*fade);
   const gap=Math.max(0,ref-paper);
   const gain=1+mask*a*Math.min(1,gap/10)*Math.min(2,gap/Math.max(1,paper));
   const ink=Math.max(0,paper-l),protect=Math.min(1,Math.max(0,(ink-20)/65));
   const chroma=Math.max(src[k],src[k+1],src[k+2])-Math.min(src[k],src[k+1],src[k+2]);
   const lift=ink*b*(1-protect*protect*(3-2*protect))*Math.max(0,1-chroma/46);
   for(let ch=0;ch<3;ch++)src[k+ch]=(src[k+ch]+lift)*gain
  }
 }
 if(p.dust){
  // Bounded 8-connected components. Reject strokes, neighbouring type,
  // tinted marks and non-paper backgrounds before sampling the paper rim.
  const size=Math.max(1,Math.min(10,Math.round(p.diameter)||4))
  const gap=Math.max(5,Math.min(18,Math.round(Math.min(w,h)/240)))
  const seen=new Uint8Array(w*h),queue=new Int32Array(size*size+1)
  for(const [x,y,r,b] of p.reserved||[]){
   const left=Math.max(0,Math.floor(x)-1),right=Math.min(w,Math.ceil(r)+1)
   for(let j=Math.max(0,Math.floor(y)-1);j<Math.min(h,b+1);j++)seen.fill(2,j*w+left,j*w+right)
  }
  for(let i=0;i<lum.length;i++){
   if(lum[i]>170||seen[i])continue
   let l=i%w,r=l,t=Math.floor(i/w),b=t,n=1
   if(l<=gap||t<=gap||l>=w-gap-1||t>=h-gap-1)continue
   const paper=bg[Math.floor(t/unit)*cols+Math.floor(l/unit)]
   if(paper<190||paper-lum[i]<65)continue
   const threshold=paper-34
   queue[0]=i;seen[i]=1
   let ok=true
   search:for(let j=0;j<n;j++){
    const k=queue[j],x=k%w,y=Math.floor(k/w),z=k*4
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
    if(r-l>=size||b-t>=size||x<=gap||x>=w-gap-1||y<=gap||y>=h-gap-1||
     Math.max(src[z],src[z+1],src[z+2])-Math.min(src[z],src[z+1],src[z+2])>42){ok=false;break}
    for(let v=k-w;v<=k+w;v+=w)for(let m=v-1;m<=v+1;m++){
     if(lum[m]>=threshold)continue
     if(seen[m]===2||n>=queue.length){ok=false;break search}
     if(!seen[m]){seen[m]=1;queue[n++]=m}
    }
   }
   if(ok&&(r-l>2*(b-t+1)||b-t>2*(r-l+1)))ok=false
   if(ok){
    rim:for(let y=t-gap;y<=b+gap;y++)for(let x=l-gap;x<=r+gap;x++){
     const k=y*w+x
     if(seen[k]!==1&&lum[k]<threshold){ok=false;break rim}
    }
   }
   for(let j=0;j<n;j++)seen[queue[j]]=2
   if(!ok)continue
   for(let y=t-1;y<=b+1;y++)for(let x=l-1;x<=r+1;x++){
    const k=4*(y*w+x),a=4*(y*w+l-2),z=4*(y*w+r+2),u=(x-l+2)/(r-l+4)
    for(let c=0;c<3;c++)src[k+c]=src[a+c]*(1-u)+src[z+c]*u
   }
  }
 }
 if(!(p.flat&&p.bend||p.tilt&&p.angle||quad))return src;
 dst.fill(255);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const dx=(x-w/2)/scale,dy=(y-h/2)/scale,U=(dx*c+dy*s)/w+.5,V=dy*c-dx*s+center;
   if(U<0||U>1)continue;
   const [u,f,d]=shape(U),rx=u*w,ry=h*(.5+d)+V*f;
   let sx=rx,sy=ry;
   if(quad){
     if(rx<0||ry<0||rx>w||ry>h)continue;
     const pu=rx/w,pv=ry/h,z=quad[6]*pu+quad[7]*pv+quad[8];
     sx=(quad[0]*pu+quad[1]*pv+quad[2])/z;sy=(quad[3]*pu+quad[4]*pv+quad[5])/z
   }
   if(sx<0||sy<0||sx>w-1||sy>h-1)continue;
   const X=Math.min(w-2,Math.floor(sx)),Y=Math.min(h-2,Math.floor(sy)),t=sx-X,r=sy-Y;
   const dest=4*(y*w+x);
   for(let ch=0;ch<3;ch++){
    const i=(Y*w+X)*4+ch,j=i+4*w;
    dst[dest+ch]=(src[i]*(1-t)+src[i+4]*t)*(1-r)+(src[j]*(1-t)+src[j+4]*t)*r
   }
 }
 return dst
}

const blank={flat:false,bend:30,tilt:false,angle:0,shadow:false,width:30,strength:80,dust:false,diameter:4,bleed:false,suppress:60,side:'left',perspective:false,quad:null};
const cleanupKey=p=>'duidu/clean/1/'+p.key;
const hasQuad=p=>{
 if(!p||p.perspective===false)return false;
 const q=normalizeQuad(p.quad||p.corners);
 return !!(q&&homography(q))
};
const hasEffect=p=>!!((p.tilt&&p.angle)||(p.flat&&p.bend)||(p.shadow&&p.strength)||p.dust||(p.bleed&&p.suppress)||hasQuad(p));
function loadSettings(saved,p=page){
 const s={...blank,...saved};
 if(saved&&(saved.quad||saved.corners)&&saved.perspective===undefined)s.perspective=true;
 const q=normalizeQuad(s.quad||s.corners);
 s.quad=q&&homography(q)?q:null;if(!s.quad)s.perspective=false;
 return s
}
function copySettings(s=prep){return {...s,quad:s.quad?s.quad.map(v=>v.slice()):null}}
let resultSettings=null,prep={},camera={},split=.5,pair=false,rawImage,processed,task=0,worker,queued,displayURL,displayPage,auto=false;
let picking=false,quadDraft=[],quadError='';
const zone=$('deskView'),modal=$('prep'),controlsMap={bend:'flat',angle:'tilt',width:'shadow',strength:'shadow',suppress:'bleed',diameter:'dust'};
const code=[normalizeQuad,homography,project,geometry,estimate,processPage].map(fn=>fn.toString()).join('\n')+
  '\nlet image; onmessage=({data:d})=>{if(d.image)image=d.image;let {width:w,height:h,data:src}=image;let a=d.auto?estimate(src,w,h):null;if(d.auto)d.p.angle=a??0;const pixels=processPage(src.slice(),w,h,d.p);postMessage({id:d.id,a,pixels},[pixels.buffer])}';
const workerURL=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
function getCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function ready(ok,msg){
 $('layoutPrep').disabled=$('downloadPrep').disabled=$('usePrep').disabled=!ok;
 $('prepStatus').textContent=msg
}
function recolor(){
 for(const id of ['flat','tilt','shadow','bleed','dust']){
  $(id).checked=prep[id];$(id).closest('article').classList.toggle('off',!prep[id])
 }
 const on=hasQuad(prep);$('perspective').checked=on;$('perspective').closest('article').classList.toggle('off',!on);
 for(const id in controlsMap){
  $(id).value=prep[id];$(id+'Label').textContent=id==='angle'?Number(prep[id]).toFixed(2)+'°':prep[id]+(id==='diameter'?' px':'%')
 }
 $('west').classList.toggle('on',prep.side==='left');$('east').classList.toggle('on',prep.side==='right');
 updateQuadUI()
}
function updateQuadUI(){
 const on=hasQuad(prep),hint=$('quadHint'),btn=$('pickQuad');
 zone.classList.toggle('picking',picking);
 btn.textContent=picking?'取消拾取':'拾取四角';btn.classList.toggle('on',picking);
 if(quadError)hint.textContent=quadError;
 else if(picking)hint.textContent='在左侧原页依次点按'+['左上','右上','右下','左下'][quadDraft.length]+'角（已取 '+quadDraft.length+'/4）。';
 else if(on)hint.textContent='已取四角，可重新拾取调整；点「重置」清除透视。';
 else hint.textContent='依次点按左上、右上、右下、左下四角，再应用到本页。'
}
function cancelWork(){
 task++;clearTimeout(queued);worker?.terminate();worker=null
}
async function loadScan(p){
 const img=new Image();img.src=p.url;await img.decode();return img
}
async function prepare(p,resetView){
 cancelWork();const id=task;
 rawImage=null;processed=null;ready(false,'读取原页…');
 try{
  const img=await loadScan(p);if(id!==task)return;
  rawImage=img;
  if(quadError==='正在读取原页，请稍候。'){quadError='';if(modal.open)updateQuadUI()}
  if(resetView){if(!camera.line)fitScan();repaint()}
  startJob()
 }catch(e){if(id===task){ready(false,'无法载入原页，请重新生成本批次。');notify('无法读取预处理数据')}}
}
function startJob(){
 if(!rawImage)return;
 cancelWork();const id=task;
 if(!hasEffect(prep)&&!auto){processed=rawImage;finish();return}
 ready(false,'正在处理…');
 const buffer=getCanvas(page.w,page.h),ctx=buffer.getContext('2d');ctx.drawImage(rawImage,0,0);
 const image=ctx.getImageData(0,0,page.w,page.h);
 worker=new Worker(workerURL);
 worker.onerror=()=>{if(task===id)ready(false,'处理失败，请还原或重新试一次。')};
 worker.onmessage=({data})=>{
  if(task!==data.id)return;
  worker.terminate();worker=null;
  let msg='';
  if(auto){prep.angle=data.a??0;auto=false;recolor();if(data.a===null)msg='文字不足，请手动调节角度。'}
  ctx.putImageData(new ImageData(data.pixels,page.w,page.h),0,0);processed=buffer;finish(msg)
 };
 const reserved=prep.dust?(page.press?.regions??scanLayout(page.paperSample,page.w,page.h))
  .filter(a=>a.preserve||a.kind==='image'||a.kind==='keep').map(a=>a.box):[]
 worker.postMessage({id,image,p:{...prep,reserved},auto},[image.data.buffer])
}
function finish(msg){
 resultSettings=copySettings();

 if(modal.open){ready(!picking,msg||'另存并分版会新建一页，保留原稿。');repaint()}
 else if(hasEffect(prep))install()
}
function request(){
 if(picking){picking=false;quadDraft=[];quadError=''}
 recolor();cancelWork();ready(false,'正在处理…');
 if(!rawImage){prepare(page,false);return}
 queued=setTimeout(startJob,95)
}
function setPhoto(url,p){
 if(displayURL)URL.revokeObjectURL(displayURL);
 displayURL=url;displayPage=p;
 $('crop').src=$('photo').src=url||p.url
}
function positionRows(p,settings){
 const g=geometry(p.w,p.h,settings),quad=!!g.quad;
 const box=(x,y,a,b)=>{
  const pts=[[x,y],[a,y],[a,b],[x,b]].map(v=>g.forward(v[0],v[1]));
  const xs=pts.map(v=>v[0]),ys=pts.map(v=>v[1]);
  return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
 };
 const localScale=(x,y)=>{
  if(!quad)return g.scale;
  const d=Math.max(.5,Math.min(p.w,p.h)*.002);
  const ax=g.forward(x-d,y),bx=g.forward(x+d,y),ay=g.forward(x,y-d),by=g.forward(x,y+d);
  const ux=(bx[0]-ax[0])/(2*d),uy=(bx[1]-ax[1])/(2*d),vx=(by[0]-ay[0])/(2*d),vy=(by[1]-ay[1])/(2*d);
  return Math.sqrt(Math.abs(ux*vy-uy*vx))||g.scale
 };
 for(const r of p.rows){
  r.orig??=r.box.slice();
  r.projected=null;r.pageScale=1;
  if(r.cells&&(settings.flat||settings.tilt||quad)){
   r.pageScale=quad?localScale((r.orig[0]+r.orig[2])/2,(r.orig[1]+r.orig[3])/2):g.scale;
   r.projected=r.cells.map(([x,y,a,b])=>{
    if(quad)return box(x,y,a,b);
    const cy=(y+b)/2,cx=(x+a)/2;
    const [l]=g.forward(x,cy),[u]=g.forward(a,cy);
    return [l,g.forward(cx,y)[1],u,g.forward(cx,b)[1]]
   })
  }
  if(!hasEffect(settings)){r.box=r.orig.slice();continue}
  if(quad){r.box=box(r.orig[0],r.orig[1],r.orig[2],r.orig[3]);continue}
  const [x,y,a,b]=r.orig, mid=(x+a)/2,cy=(y+b)/2;
  const [X,Y]=g.forward(mid,cy),wide=Math.abs(g.forward(a,cy)[0]-g.forward(x,cy)[0])/2,high=Math.abs(g.forward(mid,b)[1]-g.forward(mid,y)[1])/2;
  r.box=[X-wide,Y-high,X+wide,Y+high]
 }
}
function install(){
 const p=page,settings=copySettings(),stamp=task;
 function place(blob){
  if(page!==p||task!==stamp)return;
  if(hasEffect(settings)&&!blob){ready(false,'无法生成处理页');return}
  p.cleanup=settings;
  setPhoto(blob?URL.createObjectURL(blob):null,p);
  positionRows(p,settings);$('prepBtn').classList.toggle('on',hasEffect(settings));
  try{localStorage.setItem(cleanupKey(p),JSON.stringify(settings))}catch{notify('设置仅本次生效')}
  draw();inspect();if(mode==='focus')focusBlock();
  if(modal.open){modal.close();notify('已更新本页视图，识别稿保持不变')}
  rawImage=processed=null
 }
 if(hasEffect(settings)){ready(false,'正在应用…');processed.toBlob(place,'image/png')}else place(null)
}
function restore(p){
 cancelWork();rawImage=processed=null;auto=false;
 if(!p.cleanup){try{p.cleanup=JSON.parse(localStorage.getItem(cleanupKey(p)))}catch{}}
 prep=loadSettings(p.cleanup,p);positionRows(p,blank);setPhoto(null,p);
 $('prepBtn').classList.toggle('on',hasEffect(prep));
 if(hasEffect(prep))prepare(p,false)
}
function fitScan(){
 const w=zone.clientWidth/(pair?2:1),h=zone.clientHeight;
 camera={x:page.w/2,y:page.h/2,z:Math.min((w-20)/page.w,(h-24)/page.h),fit:true};
 repaint()
}
function drawQuad(ctx,w,h,accent){
 const pts=picking?quadDraft:(hasQuad(prep)?prep.quad:null);
 if(!pts?.length)return;
 const z=camera.z,cx=pair?w*.25:w*.5,ox=cx-camera.x*z,oy=h/2-camera.y*z;
 ctx.save();
 ctx.beginPath();ctx.rect(0,0,pair?w*.5:w*split,h);ctx.clip();
 ctx.beginPath();
 pts.forEach(([x,y],i)=>{const X=ox+x*z,Y=oy+y*z;i?ctx.lineTo(X,Y):ctx.moveTo(X,Y)});
 if(pts.length===4){ctx.closePath();ctx.globalAlpha=.12;ctx.fillStyle=accent;ctx.fill();ctx.globalAlpha=1}
 ctx.strokeStyle=accent;ctx.lineWidth=1.5;ctx.setLineDash(pts.length===4?[]:[4,3]);ctx.stroke();ctx.setLineDash([]);
 ctx.font='11px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 pts.forEach(([x,y],i)=>{
  const X=ox+x*z,Y=oy+y*z;
  ctx.beginPath();ctx.arc(X,Y,10,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
  ctx.strokeStyle=accent;ctx.lineWidth=1.5;ctx.stroke();
  ctx.fillStyle=accent;ctx.fillText(String(i+1),X,Y+.5)
 });
 ctx.restore()
}
function repaint(){
 if(!modal.open||!camera.z)return;
 $('whole').classList.toggle('on',!!camera.fit);$('here').classList.toggle('on',!!camera.line);
 const canvas=$('comparison'),w=zone.clientWidth,h=zone.clientHeight,dpi=Math.min(window.devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*dpi)||canvas.height!==Math.round(h*dpi)){canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi)}
 const ctx=canvas.getContext('2d');ctx.setTransform(dpi,0,0,dpi,0,0);ctx.clearRect(0,0,w,h);
 const z=camera.z;
 camera.x=Math.min(page.w,Math.max(camera.x,0));camera.y=Math.min(page.h,Math.max(camera.y,0));
 for(let i=0;i<2;i++){
  const start=pair?w/2:w*split,center=pair?w*(.25+i*.5):w/2,img=i?processed:rawImage;
  if(!img)continue;
  ctx.save();ctx.beginPath();ctx.rect(i?start:0,0,i?w-start:start,h);ctx.clip();
  const [px,py]=i&&pair&&resultSettings&&!camera.fit ?geometry(page.w,page.h,resultSettings).forward(camera.x,camera.y):[camera.x,camera.y];
  ctx.drawImage(img,center-px*z,h/2-py*z,page.w*z,page.h*z);ctx.restore()
 }
 if(pair){ctx.fillStyle='#719094';ctx.fillRect(w/2,0,1,h)}
 const accent=getComputedStyle(document.documentElement).getPropertyValue('--inkAccent').trim()||'#161616';
 drawQuad(ctx,w,h,accent);
 $('split').hidden=pair;$('split').style.left=split*100+'%';$('split').setAttribute('aria-valuenow',Math.round(split*100));$('preZoom').textContent=Math.round(z*100)+'%'
}
function lineView(){
 const r=rows[sel];if(!r)return fitScan();
 const [l,t,u,b]=r.orig||r.box;
 const w=zone.clientWidth/(pair?2:1),h=zone.clientHeight,z=Math.min(12,(w-34)/Math.max(u-l,page.w*.29),h/Math.max((b-t)*5,page.h*.18));
 camera={x:(l+u)/2,y:(t+b)/2,z,fit:false,line:true};repaint()
}
$('here').onclick=lineView;
function magnify(f,x=0,y=0){
 const before=camera.z,after=Math.max(.02,Math.min(20,before*f));
 camera.fit=false;camera.line=false;camera.x+=x*(1/before-1/after);camera.y+=y*(1/before-1/after);camera.z=after;repaint()
}
function viewMode(value){
 pair=value;$('pair').classList.toggle('on',pair);$('wipe').classList.toggle('on',!pair);
 camera.fit?fitScan():camera.line?lineView():repaint()
}
$('pair').onclick=()=>viewMode(true);$('wipe').onclick=()=>viewMode(false);
$('whole').onclick=fitScan;$('reduce').onclick=()=>magnify(.8);$('enlarge').onclick=()=>magnify(1.25);$('preZoom').onclick=()=>magnify(1/camera.z);
zone.onwheel=e=>{
 e.preventDefault();const b=zone.getBoundingClientRect(),w=b.width/(pair?2:1);
 magnify(Math.exp(-Math.sign(e.deltaY)*.16),(e.clientX-b.x)%w-w/2,e.clientY-b.y-b.height/2)
};
let drag;
function pickCorner(e){
 const b=zone.getBoundingClientRect(),w=zone.clientWidth,h=zone.clientHeight;
 const cx=e.clientX-b.left,cy=e.clientY-b.top,limit=pair?w*.5:w*split;
 if(cx<0||cy<0||cx>limit||cy>h)return;
 const z=camera.z,center=pair?w*.25:w*.5;
 const x=(cx-(center-camera.x*z))/z,y=(cy-(h/2-camera.y*z))/z;
 if(x<0||y<0||x>page.w||y>page.h)return;
 if(quadDraft.length>=4)quadDraft=[];
 quadDraft.push([Math.round(x*100)/100,Math.round(y*100)/100]);quadError='';
 if(quadDraft.length===4){
  const q=normalizeQuad(quadDraft);
  if(!q||!homography(q)){
   quadDraft=[];quadError='四角顺序须为左上、右上、右下、左下，不得交叉、凹陷或共线。请重新拾取。'
  }else{
   prep.quad=q;prep.perspective=true;picking=false;auto=false;request();return
  }
 }
 updateQuadUI();repaint()
}
function beginPick(){
 if(!rawImage){quadError='正在读取原页，请稍候。';updateQuadUI();return}
 picking=true;quadDraft=[];quadError='';ready(false,'请依次选取原图四角');
 if(!pair)viewMode(true);else repaint();
 updateQuadUI();
}
zone.onpointerdown=e=>{
 if(!camera.z)return;
 if(picking){pickCorner(e);return}
 zone.setPointerCapture(e.pointerId);
 drag={divider:!!e.target.closest('#split'),x:e.clientX,y:e.clientY,cx:camera.x,cy:camera.y}
};
zone.onpointermove=e=>{
 if(!drag)return;
 if(drag.divider)split=Math.min(.99,Math.max(.01,(e.clientX-zone.getBoundingClientRect().x)/zone.clientWidth));
 else {camera.fit=false;camera.line=false;camera.x=drag.cx-(e.clientX-drag.x)/camera.z;camera.y=drag.cy-(e.clientY-drag.y)/camera.z}
 repaint()
};
zone.onlostpointercapture=zone.onpointerup=zone.onpointercancel=()=>drag=null;
$('split').onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();split=Math.min(1,Math.max(0,split+(e.key==='ArrowLeft'?-.05:.05)));repaint()}};
new ResizeObserver(()=>{if(modal.open)camera.fit?fitScan():repaint()}).observe(zone);
$('prepBtn').onclick=()=>{
 picking=false;quadDraft=[];quadError='';
 prep=loadSettings(page.cleanup,page);auto=false;split=.5;camera={fit:true};recolor();
 modal.showModal();viewMode(false);$('here').disabled=sel<0;prepare(page,true)
};
modal.onclose=()=>{
 picking=false;quadDraft=[];quadError='';zone.classList.remove('picking');
 cancelWork();rawImage=processed=null;if(page.cleanup&&hasEffect(page.cleanup)&&!displayURL)restore(page)
};
$('leave').onclick=()=>modal.close();
$('usePrep').onclick=install;
$('layoutPrep').onclick=async()=>{
 const id=crypto.randomUUID(),source=page,stamp=task
 if(!processed)return
 ready(false,'正在保存分版副本…')
 try{
  const canvas=getCanvas(source.w,source.h)
  canvas.getContext('2d').drawImage(processed,0,0)
  const image=await new Promise(ok=>canvas.toBlob(ok))
  if(!image)throw Error('无法生成副本')
  if(stamp!==task||!modal.open)return
  await shelf('put',id,[{id:'001',key:id+'-001',name:source.name+' · 矫正页',w:source.w,h:source.h,image,page:1,proof:'',rows:[],engine:'报刊',lang:source.press?.lang||source.lang}])
  if(stamp!==task||!modal.open)return
  sessionStorage.setItem('pressNew/'+id,'1')
  location.href='/read#'+id;location.reload()
 }catch(e){ready(true,'无法保存副本　'+e.message)}
};
$('clearPrep').onclick=()=>{auto=false;picking=false;quadDraft=[];quadError='';prep=loadSettings(null,page);request()};
$('autoAngle').onclick=()=>{prep.tilt=true;auto=true;request()};
$('pickQuad').onclick=()=>{
 if(picking){picking=false;quadDraft=[];quadError='';request();return}
 beginPick()
};
$('resetQuad').onclick=()=>{
 picking=false;quadDraft=[];quadError='';prep.quad=null;prep.perspective=false;auto=false;
 if(rawImage)request();else{recolor();repaint()}
};
$('perspective').onchange=()=>{
 auto=false;
 if($('perspective').checked){
  if(normalizeQuad(prep.quad)){prep.perspective=true;request()}
  else{prep.perspective=false;recolor();beginPick()}
 }else{picking=false;quadDraft=[];quadError='';prep.perspective=false;request()}
};
for(const id of ['flat','tilt','shadow','bleed','dust'])$(id).onchange=()=>{auto=false;prep[id]=$(id).checked;request()};
for(const [id,group] of Object.entries(controlsMap))$(id).oninput=()=>{auto=false;prep[group]=true;prep[id]=+$(id).value;request()};
$('west').onclick=()=>{prep.side='left';request()};$('east').onclick=()=>{prep.side='right';request()};
$('downloadPrep').onclick=()=>{
 const a=document.createElement('a');a.download=page.name.replace(/[\\/:*?"<>|]/g,'_')+'-'+page.id+'-预处理.png';
 if(processed===rawImage){a.href=rawImage.src;a.click();return}
 processed.toBlob(blob=>{if(!blob)return;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)})
};
