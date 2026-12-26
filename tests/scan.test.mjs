import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const source=readFileSync(new URL('../src/scan.js',import.meta.url),'utf8')
const pure=source.slice(0,source.indexOf('\nconst blank='))
const api=vm.runInNewContext(pure+'\n;({normalizeQuad,homography,project,geometry,estimate,processPage})')
const {normalizeQuad,geometry,estimate,processPage}=api

const base=(extra={})=>({flat:false,bend:30,tilt:false,angle:0,shadow:false,width:30,strength:80,bleed:false,suppress:60,side:'left',perspective:false,quad:null,...extra})
const close=(a,b,eps=1e-2,msg='')=>assert.ok(Math.abs(a-b)<=eps,`${msg} expected ${b}, got ${a}`)

test('四角透视与曲面倾斜组合的几何正逆往返',()=>{
 const quad=[[120,90],[880,110],[930,1390],[70,1420]]
 const g=geometry(1000,1500,base({flat:true,bend:45,side:'left',tilt:true,angle:-3,perspective:true,quad}))
 for(const [x,y] of [[500,750],[300,400],[700,400],[700,1100],[300,1100],[430,260]]){
  const [X,Y]=g.forward(x,y),back=g.inverse(X,Y)
  assert.ok(back,'inverse should be inside page')
  close(back[0],x,2e-2,'x roundtrip')
  close(back[1],y,2e-2,'y roundtrip')
 }
})

test('旧参数与整页四角兼容且保持原行为',()=>{
 const old={flat:true,bend:25,tilt:true,angle:1.5,side:'left',shadow:false,width:30,strength:80,bleed:false,suppress:60}
 const a=geometry(300,400,old)
 const b=geometry(300,400,base({...old,perspective:false,quad:null}))
 for(const [x,y] of [[40,60],[150,200],[260,340]]){
  assert.deepEqual(b.forward(x,y),a.forward(x,y))
  const back=a.inverse(...a.forward(x,y))
  assert.ok(back)
  close(back[0],x,5e-3,'legacy x roundtrip')
  close(back[1],y,5e-3,'legacy y roundtrip')
 }
 const full=geometry(300,400,base({...old,perspective:true,quad:[[0,0],[300,0],[300,400],[0,400]]}))
 for(const [x,y] of [[40,60],[150,200],[260,340]]){
  const p=a.forward(x,y),q=full.forward(x,y)
  close(q[0],p[0],1e-4,'full-page quad x')
  close(q[1],p[1],1e-4,'full-page quad y')
 }
 const w=80,h=100,src=new Uint8ClampedArray(w*h*4).fill(255)
 const pages=processPage(src,w,h,base({flat:false,bend:30,tilt:false,angle:0}))
 assert.equal(pages,src)
})

test('错角、共线、凹陷、交叉与反向四边形被拒绝',()=>{
 const bad=[
  null,undefined,[],[[0,0],[10,0],[10,10]],
  [[0,0],[10,0],[10,10],[NaN,10]],
  [[0,0],[10,0],[20,0],[10,10]],
  [[0,0],[10,0],[4,4],[0,10]],
  [[0,0],[10,10],[10,0],[0,10]],
  [[0,0],[0,10],[10,10],[10,0]],
  [[0,0],[0,0],[10,10],[0,10]]
 ]
 for(const q of bad)assert.equal(normalizeQuad(q),null,JSON.stringify(q))
 assert.ok(normalizeQuad([[0,0],[10,0],[10,10],[0,10]]))
 const legacy=geometry(200,300,base({flat:true,bend:30,tilt:true,angle:2,side:'left'}))
 const ignored=geometry(200,300,base({flat:true,bend:30,tilt:true,angle:2,side:'left',perspective:true,quad:bad[5]}))
 for(const [x,y] of [[50,80],[120,160],[170,250]])assert.deepEqual(ignored.forward(x,y),legacy.forward(x,y))
})

test('逆采样像素与几何正投影一致',()=>{
 const w=240,h=320,quad=[[25,20],[215,30],[225,300],[18,295]]
 const src=new Uint8ClampedArray(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4
  src[i]=Math.round(x*255/(w-1));src[i+1]=Math.round(y*255/(h-1));src[i+2]=128;src[i+3]=255
 }
 const settings=base({perspective:true,quad})
 const g=geometry(w,h,settings),dst=processPage(src.slice(),w,h,settings)
 for(const [x,y] of [[120,160],[80,100],[170,200],[120,80],[120,250]]){
  const [X,Y]=g.forward(x,y),px=Math.round(X),py=Math.round(Y),back=g.inverse(px,py)
  assert.ok(back,'inverse should exist for projected point')
  const i=(py*w+px)*4
  close(dst[i],back[0]*255/(w-1),4,'red sampled by inverse geometry')
  close(dst[i+1],back[1]*255/(h-1),4,'green sampled by inverse geometry')
 }
})

test('worker 函数序列化包含四角透视辅助函数',()=>{
 const names=['normalizeQuad','homography','project','geometry','estimate','processPage']
 const isolated=vm.runInNewContext(names.map(n=>api[n].toString()).join('\n')+'\n;({geometry,processPage})')
 const w=180,h=240,quad=[[20,18],[165,25],[170,220],[15,225]]
 const settings=base({perspective:true,quad,flat:true,bend:30,tilt:true,angle:2,side:'left'})
 const ga=geometry(w,h,settings),gb=isolated.geometry(w,h,settings)
 for(const [x,y] of [[90,120],[60,70],[130,180]]){
  const pa=ga.forward(x,y),pb=gb.forward(x,y)
  close(pb[0],pa[0],1e-6);close(pb[1],pa[1],1e-6)
 }
 const src=new Uint8ClampedArray(w*h*4).fill(255)
 const out=processPage(src.slice(),w,h,settings),iso=isolated.processPage(src.slice(),w,h,settings)
 assert.deepEqual(Array.from(iso),Array.from(out))
})

function sheet(w,h,ink){
 const rgba=new Uint8ClampedArray(w*h*4).fill(255)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(ink(x,y)){
  const i=(y*w+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=0;rgba[i+3]=255
 }
 return rgba
}

test('自动倾斜估计兼顾竖排报刊与横排',()=>{
 const w=700,h=1000,phi=2.6,spacing=26,width=4,m=Math.tan(phi*Math.PI/180)
 const vertical=sheet(w,h,(x,y)=>{
  const phase=((x-m*y)%spacing+spacing)%spacing
  return phase<width
 })
 const va=estimate(vertical,w,h)
 assert.ok(va!==null,'vertical estimate should not be null')
 close(va,phi,.35,'vertical column skew correction')
 const m2=-Math.tan(2.4*Math.PI/180),w2=800,h2=600
 const horizontal=sheet(w2,h2,(x,y)=>{
  const phase=((y-m2*x)%24+24)%24
  return phase<width
 })
 const ha=estimate(horizontal,w2,h2)
 assert.ok(ha!==null,'horizontal estimate should not be null')
 close(ha,2.4,.35,'horizontal line skew correction')
 assert.equal(estimate(sheet(320,320,()=>false),320,320),null)
})

test('留白去点只填孤立黑点，保留邻近字迹、长线、彩墨和纸色',()=>{
 const w=120,h=80,src=new Uint8ClampedArray(w*h*4)
 for(let i=0;i<w*h;i++)src.set([248,240,233,255],4*i)
 const dot=(x,y,c=[0,0,0,255])=>src.set(c,4*(y*w+x))
 for(let y=19;y<=21;y++)for(let x=15;x<18;x++)dot(x,y)
 dot(40,40);dot(44,40);dot(60,50,[150,5,0,255])
 for(let x=80;x<=90;x++)dot(x,38)
 const expected=src.slice()
 for(let y=19;y<=21;y++)for(let x=15;x<18;x++)expected.set([248,240,233,255],4*(y*w+x))
 assert.deepEqual(processPage(src.slice(),w,h,base({dust:true,diameter:4})),expected)
 assert.deepEqual(processPage(src.slice(),w,h,base({dust:true,diameter:2})),src)
 assert.deepEqual(processPage(src.slice(),w,h,base({dust:true,diameter:4,reserved:[[14,15,20,26]]})),src)
})
