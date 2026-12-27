import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {suggestCrop} from '../static/auto-crop.mjs'
import {cropStore} from '../static/bank-crop.mjs'
import {contrast,describe,pairShapes,visualIndex,sim} from '../static/print-shape.mjs'
import {reviewHTML} from '../static/pair-review.mjs'

function page(...blocks){
 const gray=new Uint8Array(50*50).fill(255)
 for(const [l,t,r,b] of blocks)for(let y=t;y<b;y++)gray.fill(0,y*50+l,y*50+r)
 return {gray,width:50,height:50}
}
const entry={box:[12,12,32,32],quality:30}
const left=[15,8,17,27],right=[26,8,28,27],middle=[15,17,28,19]
test('沿断笔补到空隙，移出混入的下字，保留旧框和原像素',()=>{
 const scan=page(left,right,middle,[15,8,28,10],[14,29,28,33])
 const before=scan.gray.slice()
 const proposed=suggestCrop(scan,entry)
 assert.deepEqual(proposed.box,[12,7,32,28])
 assert.deepEqual(entry.box,[12,12,32,32])
 assert.deepEqual(scan.gray,before)
 assert.equal(suggestCrop(scan,{...entry,crop:{}}),null)
})
test('跨越字高的栏线才可剔除，字内长竖和无缝连笔保留原框',()=>{
 const base=[[15,14,17,30],middle]
 const rule=suggestCrop(page(...base,[30,5,32,42]),entry)
 assert.equal(rule.reason,'避栏线')
 assert.deepEqual(rule.box,[12,12,30,32])
 assert.equal(suggestCrop(page(...base,[30,12,32,32]),entry),null)
 assert.equal(suggestCrop(page([15,0,19,40]),entry),null)
 assert.equal(suggestCrop(page(),entry),null)
 assert.equal(suggestCrop(page([0,10,2,32]),{box:[0,10,20,32],quality:0}),null)
})
test('批量更新同一页的手修记录时只写一次，失败不留半批',t=>{
 const memory=new Map()
 let writes=0,fail=true
 t.mock.method(memory,'set',function(key,value){
  writes++
  if(fail)throw Error('full')
  return Map.prototype.set.call(this,key,value)
 })
 const old=globalThis.localStorage
 globalThis.localStorage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}
 t.after(()=>{if(old)globalThis.localStorage=old;else delete globalThis.localStorage})
 const store=cropStore('page'),a={...entry,line:1,j:0},b={...entry,line:1,j:1}
 assert.throws(()=>store.setMany([[a,entry],[b,entry]]),/full/)
 fail=false
 store.set(a,entry)
 assert.equal(JSON.parse(memory.get('page/crops-v1')).length,1)
 store.setMany([[a,null],[b,entry]])
 assert.equal(JSON.parse(memory.get('page/crops-v1')).length,1)
 assert.equal(writes,3)
})
test('晶报形似只对比两个已知字，略过估位、标题、一致字和相近分值',()=>{
 const a=page(left,right,middle),b=page([12,10,29,13],[12,22,29,25])
 const box=[10,6,32,31],shape=describe(a,box)
 const index=new Map([['廿',{n:4,shape}],['二',{n:8,shape:describe(b,box)}],['井',{n:2,shape}]])
 const c={a:'廿',b:'二',box}
 const sections=[{role:'title',cells:[c]},{cells:[{...c,same:true},{...c,estimated:true},c]}]
 const hints=pairShapes(sections,a,index)
 assert.deepEqual(Object.keys(hints),['3'])
 assert.equal(hints[3].ch,'廿')
 assert.deepEqual(pairShapes(sections,a,null),{})
 assert.equal(contrast(a,box,'廿','井',index),undefined)
 assert.equal(contrast(a,box,'廿','陌',index),undefined)
 const line=page([10,29,32,31])
 index.set('一',{n:8,shape:describe(line,box)})
 assert.equal(contrast(line,box,'一','廿',index),undefined)
 assert.equal(contrast(page(),box,'廿','二',index),undefined)
 const html=reviewHTML('申报','',sections,{},{},{},null,{},{},hints)
 assert.match(html,/value="shape"/)
 assert.match(html,/DATA\/PVYWKB/)
 assert.match(html,/"verified":\{\},"suggestions":\{\}/)
})
test('只发布带来源和授权的训练集聚合描述向量',()=>{
 const data=JSON.parse(readFileSync(new URL('../static/jingbao-shapes.json',import.meta.url)))
 assert.match(data.license,/by-sa\/4.0/)
 assert.equal(data.input,47977)
 const index=visualIndex(data)
 assert.equal(index.size,2099)
 let sum=0
 for(const {n,shape} of index.values()){
  assert.ok(n>=2)
  sum+=n
  assert.equal(shape.length,256)
  assert.ok(Math.abs(sim(shape,shape)-1)<1e-5)
 }
 assert.equal(sum,data.kept)
})
