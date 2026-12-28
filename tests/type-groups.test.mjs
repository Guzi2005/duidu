import test from 'node:test'
import assert from 'node:assert/strict'
import {describeType,likeness,typeFamilies,readType,largeVote,crossRead} from '../static/type-groups.mjs'
import {fitGuide,reconcile} from '../static/type-guide.mjs'
import {repairBatch} from '../static/ink-repair.mjs'
import {matchReprint} from '../tools/reprint-match.mjs'

function sample(id,w=24,variant=false,ch='中'){
 const x=id*80,gray=Uint8Array.from({length:w*w},(_,i)=>{
  const x=Math.floor(i%w*24/w),y=Math.floor(Math.floor(i/w)*24/w)
  const stroke=variant?(y===10||y===11||y===12||x===6||x===7):
   (x===11||x===12||x>=3&&x<=20&&y>=5&&y<=17&&(x<=4||x>=19||y<=6||y>=16))
  return stroke?0:255
 })
 return {id,ch,group:'v',box:[x,0,x+w,w],gray}
}
test('分开同码不同形，字号、分组、重叠框不混票，排序稳定',()=>{
 const a=[sample(1),sample(2),sample(3,24,true),sample(4,24,true),
  sample(5,48),{...sample(6),group:'h'},{...sample(7),box:sample(1).box}].map(describeType)
 const map=typeFamilies(a)
 assert.equal(map.get(1).cluster,map.get(2).cluster)
 assert.deepEqual(map.get(1).other,[3])
 for(const id of [3,4,5,6,7])assert.notEqual(map.get(id).cluster,map.get(1).cluster)
 assert.deepEqual(map,typeFamilies(a.reverse()))
 assert.ok(a.every(t=>Number.isFinite(likeness(t,t))))
})
test('跨号查询隐藏目标字码，导入记录不以编号碰撞排除另一枚',()=>{
 const a=sample(1),big=sample(3,48),query={...a,id:3,ch:'田'}
 const refs=[sample(2,24,true,'土'),sample(4,24,true,'土'),big]
 const votes=readType({...describeType(a),ch:'白'},refs.map(describeType))
 assert.equal(largeVote(votes).ch,'中')
 assert.equal(votes.large.id,3)
 assert.equal(crossRead(refs,[query])[0].large.ch,'中')
 assert.equal(readType(describeType(a),[describeType(a),describeType({...big,box:[0,0,100,48]})]).large,null)
 assert.equal(largeVote({large:votes.large,near:{ch:'田',score:.73}}),null)
})
test('大字可以配准，不能独自改写无同号参照的原印',()=>{
 const a=sample(1),big=sample(3,48)
 assert.ok(fitGuide(a,big).score>.9)
 assert.equal(fitGuide(a,{...big,ch:'口'}),undefined)
 assert.equal(fitGuide(a,{...big,box:[70,0,118,48]}),undefined)
 const result=repairBatch([a,sample(2,24,true,'口'),big]).get(1)
 assert.equal(result.type.guide.id,3)
 assert.ok(!result.patch)
})
test('异组剔除后消失的改动，缺乏大字支持时保留原印',()=>{
 const old=new Uint8Array([0,255,0]),base={alpha:new Uint8Array([255,0,255])}
 const within={alpha:new Uint8Array([0,255,255])}
 const guide={alpha:new Uint8Array([0,0,0])}
 assert.deepEqual([...reconcile(old,base,within,base,guide).alpha],[0,0,255])
 assert.equal(reconcile(old,base,null,base,null),null)
})
test('复刊定位同时看周围墨迹和字面，空白处不出候选',()=>{
 const a={width:80,height:80,gray:new Uint8Array(6400).fill(255)}
 const b={...a,gray:a.gray.slice()}
 assert.equal(matchReprint(a,b,[25,25,45,45],[6,6],8),null)
 for(let i=0;i<300;i++){
  const k=(16+(i*17%36))*80+16+(i*i%36)
  a.gray[k]=b.gray[k+8*80+4]=0
 }
 const m=matchReprint(a,b,[25,25,45,45],[6,6],8)
 assert.deepEqual(m.box,[29,33,49,53])
 assert.equal(m.glyph,1)
})
