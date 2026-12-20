// Inverse sampling of a bowed page with variable magnification near the gutter.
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
 function forward(x,y){
   let lo=0,hi=1;
   for(let i=0;i<18;i++){let m=(lo+hi)/2;if(shape(m)[0]<x/w)lo=m;else hi=m}
   const u=(lo+hi)/2,[,f,d]=shape(u),X=w*(u-.5),Y=(y-h*(.5+d))/f-center;
   return [w/2+scale*(c*X-s*Y),h/2+scale*(s*X+c*Y)]
 }
 return {c,s,scale,center,shape,forward}
}
function estimate(src,w,h){
 // Maximize horizontal ink projection, using adjacent differences to reject uniform dark borders.
 const pts=[],step=Math.max(1,Math.floor(Math.max(w,h)/1050));
 for(let y=Math.ceil(.025*h);y<h*.975;y+=step)for(let x=Math.ceil(w*.035);x<w*.965;x+=step){
  const i=4*(y*w+x)+1;
  if(src[i]<155&&src[i-w*4*step]-src[i]>45)pts.push(x-w/2,y);
 }
 if(pts.length<140)return null;
 const bins=new Float32Array(h+w+10);
 function score(a){
  bins.fill(0);const slope=Math.tan(Math.PI*a/180);
  for(let i=0;i<pts.length;i+=2){
   const y=(pts[i+1]+pts[i]*slope+w*.5)/step,j=Math.floor(y);
   bins[j]+=1+j-y;bins[j+1]+=y-j
  }
  let n=0;for(let v of bins)n+=v*v;return n
 }
 let best=0,peak=score(0),base=peak;
 for(let a=-8;a<=8;a+=.25){const v=score(a);if(v>peak){best=a;peak=v}}
 const around=best;
 for(let j=-5;j<=5;j++){let a=around+j*.05,v=score(a);if(v>peak){best=a;peak=v}}
 return peak<base*1.04?0:Math.max(-8,Math.min(8,Math.round(best*20)/20))
}
function processPage(src,w,h,p){
 const dst=new Uint8ClampedArray(src.length);
 const {c,s,scale,center,shape}=geometry(w,h,p);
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
 if(!(p.flat&&p.bend||p.tilt&&p.angle))return src;
 dst.fill(255);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const dx=(x-w/2)/scale,dy=(y-h/2)/scale,U=(dx*c+dy*s)/w+.5,V=dy*c-dx*s+center;
   if(U<0||U>1)continue;
   const [u,f,d]=shape(U),sx=u*w,sy=h*(.5+d)+V*f;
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

const blank={flat:false,bend:30,tilt:false,angle:0,shadow:false,width:30,strength:80,bleed:false,suppress:60,side:'left'};
const cleanupKey=p=>'duidu/clean/1/'+p.key;
const hasEffect=p=>!!((p.tilt&&p.angle)||(p.flat&&p.bend)||(p.shadow&&p.strength)||(p.bleed&&p.suppress));
let resultSettings=null,prep={},camera={},split=.5,pair=false,rawImage,processed,task=0,worker,queued,displayURL,displayPage,auto=false;
const zone=$('deskView'),modal=$('prep'),controlsMap={bend:'flat',angle:'tilt',width:'shadow',strength:'shadow',suppress:'bleed'};
const code=geometry.toString()+'\n'+estimate.toString()+'\n'+processPage.toString()+
  '\nlet image; onmessage=({data:d})=>{if(d.image)image=d.image;let {width:w,height:h,data:src}=image;let a=d.auto?estimate(src,w,h):null;if(d.auto)d.p.angle=a??0;const pixels=processPage(src.slice(),w,h,d.p);postMessage({id:d.id,a,pixels},[pixels.buffer])}';
const workerURL=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
function getCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function ready(ok,msg){
 $('downloadPrep').disabled=$('usePrep').disabled=!ok;
 $('prepStatus').textContent=msg
}
function recolor(){
 for(const id of ['flat','tilt','shadow','bleed']){
  $(id).checked=prep[id];$(id).closest('article').classList.toggle('off',!prep[id])
 }
 for(const id in controlsMap){
  $(id).value=prep[id];$(id+'Label').textContent=id==='angle'?Number(prep[id]).toFixed(2)+'°':prep[id]+'%'
 }
 $('west').classList.toggle('on',prep.side==='left');$('east').classList.toggle('on',prep.side==='right')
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
 worker.postMessage({id,image,p:prep,auto},[image.data.buffer])
}
function finish(msg){
 resultSettings={...prep};
 if(modal.open){ready(true,msg||'导出后可用「对读校勘」重新识别。');repaint()}
 else if(hasEffect(prep))install()
}
function request(){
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
 const g=geometry(p.w,p.h,settings);
 for(const r of p.rows){
  r.orig??=r.box.slice();
  r.projected=null;r.pageScale=1;
  if(r.cells&&(settings.flat||settings.tilt)){
   r.pageScale=g.scale;
   r.projected=r.cells.map(([x,y,a,b])=>{
    const cy=(y+b)/2,cx=(x+a)/2;
    const [l]=g.forward(x,cy),[u]=g.forward(a,cy);
    return [l,g.forward(cx,y)[1],u,g.forward(cx,b)[1]]
   })
  }
  if(!hasEffect(settings)){r.box=r.orig.slice();continue}
  const [x,y,a,b]=r.orig, mid=(x+a)/2,cy=(y+b)/2;
  const [X,Y]=g.forward(mid,cy),wide=Math.abs(g.forward(a,cy)[0]-g.forward(x,cy)[0])/2,high=Math.abs(g.forward(mid,b)[1]-g.forward(mid,y)[1])/2;
  r.box=[X-wide,Y-high,X+wide,Y+high]
 }
}
function install(){
 const p=page,settings={...prep},stamp=task;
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
 prep={...blank,...p.cleanup};positionRows(p,blank);setPhoto(null,p);
 $('prepBtn').classList.toggle('on',hasEffect(prep));
 if(hasEffect(prep))prepare(p,false)
}
function fitScan(){
 const w=zone.clientWidth/(pair?2:1),h=zone.clientHeight;
 camera={x:page.w/2,y:page.h/2,z:Math.min((w-20)/page.w,(h-24)/page.h),fit:true};
 repaint()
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
zone.onpointerdown=e=>{
 if(!camera.z)return;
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
 prep={...blank,...page.cleanup};auto=false;split=.5;camera={fit:true};recolor();
 modal.showModal();viewMode(false);$('here').disabled=sel<0;prepare(page,true)
};
modal.onclose=()=>{cancelWork();rawImage=processed=null;if(page.cleanup&&hasEffect(page.cleanup)&&!displayURL)restore(page)};
$('leave').onclick=()=>modal.close();
$('usePrep').onclick=install;
$('clearPrep').onclick=()=>{auto=false;prep={...blank};request()};
$('autoAngle').onclick=()=>{prep.tilt=true;auto=true;request()};
for(const id of ['flat','tilt','shadow','bleed'])$(id).onchange=()=>{auto=false;prep[id]=$(id).checked;request()};
for(const [id,group] of Object.entries(controlsMap))$(id).oninput=()=>{auto=false;prep[group]=true;prep[id]=+$(id).value;request()};
$('west').onclick=()=>{prep.side='left';request()};$('east').onclick=()=>{prep.side='right';request()};
$('downloadPrep').onclick=()=>{
 const a=document.createElement('a');a.download=page.name.replace(/[\\/:*?"<>|]/g,'_')+'-'+page.id+'-预处理.png';
 if(processed===rawImage){a.href=rawImage.src;a.click();return}
 processed.toBlob(blob=>{if(!blob)return;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)})
};
