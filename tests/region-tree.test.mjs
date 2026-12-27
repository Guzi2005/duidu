import test from 'node:test'
import assert from 'node:assert/strict'
import {annotations,parseRegions} from '../static/regions.mjs'
import {protectedRects} from '../static/ocr-mask.mjs'
import {hierarchy,nestNew,moveRegion,reparent,ungroup,splitRegion,partitionRows,cutRegions,removableHints} from '../static/region-tree.mjs'
import {areas} from '../static/restore.mjs'

const region=(uid,box,parent,kind='column')=>({uid,box,kind,dir:'v',label:uid,rows:[],...(parent?{parent}:{})})
const sample=()=>[
 region('book',[0,0,200,100],null,'group'),
 region('right',[100,0,200,100],'book','group'),
 region('title',[100,0,200,20],'right'),
 region('body',[100,20,200,100],'right'),
 region('left',[0,0,100,100],'book'),
 region('foot',[0,100,200,120])
]
const labels=list=>hierarchy(list).map(n=>n.item.label)
test('同级前移、后移和换组均以整棵子树为单位，不能移进自身',()=>{
 const list=sample()
 let nodes=hierarchy(list)
 assert.deepEqual(nodes.map(n=>n.number),['1','1.1','1.1.1','1.1.2','1.2','2'])
 assert.throws(()=>reparent(list,nodes[0],nodes[1]),/自身/)
 moveRegion(list,nodes[1],1)
 assert.deepEqual(labels(list),['book','left','right','title','body','foot'])
 nodes=hierarchy(list);moveRegion(list,nodes[2],-1)
 assert.deepEqual(labels(list),labels(sample()))
 nodes=hierarchy(list);reparent(list,nodes[1])
 assert.deepEqual(labels(list),['book','left','foot','right','title','body'])
 nodes=hierarchy(list);reparent(list,nodes[3],nodes[0])
 assert.deepEqual(labels(list),['book','left','right','title','body','foot'])
 nodes=hierarchy(list);ungroup(list,nodes[2])
 assert.deepEqual(labels(list),['book','left','title','body','foot'])
 assert.equal(list[2].parent,'book')
})
test('框选成组只接收完整包含的同级框，内层新框归入最小分组',()=>{
 const list=sample(),group=region('new',[90,0,200,100],null,'group')
 const index=nestNew(hierarchy(list),group)
 assert.equal(index,1)
 list.splice(index,0,group)
 const nodes=hierarchy(list)
 assert.deepEqual(labels(list),['book','new','right','title','body','left','foot'])
 assert.equal(group.parent,'book')
 assert.equal(list[5].parent,'book')
 const item=region('figure',[110,30,160,70],null,'image')
 nestNew(nodes,item)
 assert.equal(item.parent,'right')
})
test('手切分保留已校各行与原坐标。跨界行不复制造成重复',()=>{
 const list=sample(),a=list[4],row={box:[10,30,40,70],text:'香',cells:[[10,30,40,70]]}
 a.rows=[row];a.reviewed=true
 const parts=[{...a,box:[50,0,100,100],rows:[]},{...a,box:[0,0,50,100],rows:[]}]
 assert.equal(partitionRows(a,parts),true)
 assert.deepEqual(parts[1].rows,[row])
 assert.equal(parts[1].reviewed,true)
 assert.equal(partitionRows(a,[region('c',[0,0,25,100]),region('d',[25,0,50,100])]),false)
 splitRegion(list,hierarchy(list)[4],parts)
 assert.deepEqual(hierarchy(list).slice(4,7).map(n=>n.number),['1.2','1.2.1','1.2.2'])
 assert.equal(list[4].kind,'group')
 assert.deepEqual(list[4].rows,[])
})
test('上级不进入图像保护蒙版或正文绘制范围，插图仍受保护',()=>{
 const list=sample()
 const image=region('photo',[20,10,80,50],'book','image')
 assert.deepEqual(protectedRects([...list,image]),[image.box])
 assert.equal(areas({regions:list}).include.length,4)
 assert.deepEqual(areas({regions:list}).exclude,[])
})
test('标注跨尺寸往返，标识重分配不影响树，拒绝循环父子关系',()=>{
 const data=annotations(sample(),200,120,'page')
 const back=parseRegions(JSON.stringify(data),400,240)
 assert.deepEqual(labels(back),labels(sample()))
 assert.equal(back[2].parent,back[1].uid)
 assert.equal(back[2].parent===sample()[1].uid,false)
 assert.deepEqual(back[0].box,[0,0,400,200])
 assert.deepEqual(back[2].box,[200,0,400,40])
 data.items[0].parent=data.items[1].id
 assert.throws(()=>parseRegions(JSON.stringify(data),400,240),/循环/)
})
test('自动分区把不同方向的切分嵌套，同向切分保持并列，清理建议不误删人工分组',()=>{
 const item=region('title',[0,0,200,20])
 const a=region('a',[135,20,200,100]),b=region('b',[70,20,135,100]),c=region('c',[0,20,70,100])
 const tree={across:false,children:[item,{across:true,children:[a,{across:true,children:[b,c]}]}]}
 const list=cutRegions({tree,dir:'v'},r=>({...r,auto:true}))
 const nodes=hierarchy(list)
 assert.deepEqual(nodes.map(n=>n.number),['1','2','2.1','2.2','2.3'])
 assert.deepEqual(labels(list),['title','左右分栏','a','b','c'])
 assert.equal(removableHints(nodes).size,5)
 list[3].reviewed=true;list[3].rows=[{text:'已校'}]
 assert.deepEqual([...removableHints(nodes)].map(r=>r.uid).sort(),['a','c','title'])
 assert.deepEqual(labels(cutRegions({tree,dir:'v'},r=>({...r}),'vl')),['title','左右分栏','c','b','a'])
})
