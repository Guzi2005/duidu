import test from 'node:test'
import assert from 'node:assert/strict'
import {measureType,pressWeight} from '../static/press-metrics.mjs'
import {pressPlan,proofCells} from '../static/press-type.mjs'
import {advertisement} from '../static/paper-layout.mjs'
import {coarseJobs} from '../static/sh11-review.mjs'

// Simulated type with unequal character and column advances. Keep one
// genuine word gap and optionally drop readings while preserving the ink.
function sample({vertical=true,count=10,omit=[],gap=[],inset=1,thick=3}={}){
 const width=24,height=28
 const range=Array.from({length:count},(_,i)=>i)
 const slots=range.filter(i=>!gap.includes(i)&&!omit.includes(i))
 const box=vertical?[0,0,width,height*count]:[0,0,height*count,width]
 const pixels=new Uint8ClampedArray(box[2]*box[3]*4).fill(255)
 for(const i of range){
  if(gap.includes(i))continue
  for(let y=3;y<25;y++)for(let x=inset;x<width-inset;x++){
   if(x>=inset+thick&&x<width-inset-thick&&y>=3+thick&&y<25-thick&&Math.abs(y-14)>thick/2)continue
   const k=vertical?(height*i+y)*width+x:x*box[2]+height*i+y
   pixels.fill(0,k*4,k*4+3)
  }
 }
 const cells=slots.map(i=>vertical?[0,28*i+2,width,28*i+26]:[28*i+2,0,28*i+26,width])
 if(!vertical)cells.reverse()
 const text='測'.repeat(slots.length)
 return {row:{text,value:text,cells,box,regionIndex:0},read:()=>pixels,region:{box,dir:vertical?'v':'h'}}
}

test('按原墨迹校正窄字框和异常中心，纵向字距独立于列宽',()=>{
 const {row,region,read}=sample({inset:3})
 row.cells[4]=[0,107,24,110]
 const original=structuredClone(row)
 const p=pressPlan([row],[region],'chi_tra',read).get(row)
 assert(p.cells)
 assert(p.size>p.width&&p.width>18&&p.size<28)
 const out=proofCells(p,row,p.cells)
 const mid=i=>(out.boxes[i][1]+out.boxes[i][3])/2
 assert(Math.abs(mid(4)-126)<1)
 assert(Math.abs(mid(4)-mid(3)-28)<1)
 assert.deepEqual(row,original)
})

test('横排从右向左，空行不挪字，漏识整段不擦除或补造文字',()=>{
 for(const vertical of [true,false]){
  const {row,read}=sample({vertical,gap:[2],omit:[5,6]})
  const p=measureType(read,row,vertical,24)
  const axis=vertical?1:0
  assert.equal(p.cells.length,7)
  assert.equal(p.mask.length,7)
  assert(!p.mask.some(b=>[2,5,6].some(i=>b[axis]<i*28+14&&b[axis+2]>i*28+14)))
  assert.equal(p.cells[0][axis]<p.cells.at(-1)[axis],vertical)
 }
})

test('单个缺位仅在校勘稿平摊，长留白和手改位置不跟随移动',()=>{
 const {row,region,read}=sample({omit:[4]})
 const p=pressPlan([row],[region],'chi_tra',read).get(row)
 const raw=structuredClone(p.cells)
 const {boxes}=proofCells(p,row,p.cells)
 assert(boxes[4][1]-boxes[3][1]<38)
 const changed={...row,value:'改'+row.text.slice(1)}
 assert.deepEqual(proofCells(p,changed,structuredClone(p.cells)).boxes,boxes)
 assert.deepEqual(raw,p.cells)
 assert(raw[4][1]-raw[3][1]>50)
 const blank=sample({gap:[4]})
 const plan=pressPlan([blank.row],[blank.region],'chi_tra',blank.read).get(blank.row)
 const out=proofCells(plan,blank.row,plan.cells)
 assert(out.boxes[4][1]-out.boxes[3][1]>50)
})

test('浓淡与横竖笔画差异控制字体，近邻细分栏共用字重',()=>{
 assert.equal(pressWeight('tc',.31,1.2),'tc-bold')
 assert.equal(pressWeight('sc',.31,1.01),'sc-black')
 assert.equal(pressWeight('tc',.16),'tc')
 assert.equal(pressWeight('jp',.4),'jp')
 const a=sample({thick:1}),b=sample({thick:4})
 const left={...a.row,typeBlock:0,typeBox:a.row.box}
 const right={...b.row,typeBlock:1,box:[24,0,48,280],typeBox:[24,0,48,280]}
 const plan=pressPlan([left,right],[a.region],'chi_tra',x=>x?a.read():b.read())
 assert.equal(plan.get(left).face,plan.get(right).face)
 assert.equal(plan.get(left).spread,plan.get(right).spread)
})

test('无字、极小框和保护字不误判，有上限地读取图像',()=>{
 const {row,region}=sample()
 const blank=()=>new Uint8ClampedArray(24*280*4).fill(255)
 assert.equal(measureType(blank,row,true,24),undefined)
 const fail=()=>assert.fail('不应读取')
 assert.equal(measureType(fail,{...row,box:[0,0,3,8000]},true,3),undefined)
 assert.equal(measureType(fail,{...row,box:[0,0,90,100000]},true,90),undefined)
 assert.equal(pressPlan([{...row,preserve:true}],[region],'chi_sim',fail).size,0)
})

test('副本重读只选已有旧式粗栏，排除已细分、手调、已校、导入和保护区域',()=>{
 const page={paperSample:'sh11',w:2382,h:3700}
 const old={...advertisement(page.w,page.h,true)[14],rows:[{text:'測'}]}
 const input=[old,{...old,rows:[{typeBlock:0}]},{...old,auto:false},{...old,imported:true},{...old,preserve:true},{...old,reviewed:true}]
 const original=structuredClone(input)
 assert.deepEqual(coarseJobs(page,'chi_tra',input),[old])
 assert.deepEqual(coarseJobs(page,'eng',input),[])
 assert.deepEqual(input,original)
})
