// The stored order is depth first, so older column-based readers still
// consume the leaves in reading order. Parent links never depend on indices.
export const encloses=([l,t,r,b],[x,y,u,v])=>l<=x&&t<=y&&u<=r&&v<=b
const union=([l,t,r,b],[x,y,u,v])=>[Math.min(l,x),Math.min(t,y),Math.max(r,u),Math.max(b,v)]
const id=()=>crypto.randomUUID()

export function hierarchy(regions){
 const map=new Map(),roots=[],order=[]
 for(const item of regions){
  if(!item.uid||map.has(item.uid))item.uid=id()
  map.set(item.uid,{item,children:[]})
 }
 for(const node of map.values()){
  const parent=map.get(node.item.parent)
  if(parent?.item.kind==='group')node.parent=parent
  else delete node.item.parent
  const siblings=node.parent?.children||roots
  node.offset=siblings.length
  siblings.push(node)
 }
 const stack=roots.slice().reverse()
 while(stack.length){
  const n=stack.pop()
  n.index=order.length
  n.siblings=n.parent?.children||roots
  n.depth=n.parent?n.parent.depth+1:0
  n.number=(n.parent?n.parent.number+'.':'')+(n.offset+1)
  if(n.depth>64)throw Error('分区嵌套过深，请检查标注。')
  order.push(n)
  for(let i=n.children.length-1;i>=0;i--)stack.push(n.children[i])
 }
 if(order.length!==regions.length)throw Error('分区不能循环嵌套，请检查上级分区。')
 for(let i=order.length-1;i>=0;i--){
  const n=order[i]
  n.end=n.children.at(-1)?.end??i+1
  if(n.parent&&!encloses(n.parent.item.box,n.item.box))
   n.parent.item.box=union(n.parent.item.box,n.item.box)
 }
 return order
}

export function groupAt(nodes,box,except){
 let choice
 for(const n of nodes){
  if(n.item.kind!=='group'||n.item===except||!encloses(n.item.box,box))continue
  if(!choice||n.depth>choice.depth||n.depth===choice.depth&&encloses(choice.item.box,n.item.box))choice=n
 }
 return choice
}

// A hand-drawn group takes only fully enclosed siblings. A partial overlap
// must not pull a caption out of another article.
export function nestNew(nodes,item){
 const parent=groupAt(nodes,item.box,item)
 if(parent){item.parent=parent.item.uid;parent.item.auto=false}
 if(item.kind!=='group')return
 item.uid??=id()
 const covered=nodes.filter(n=>n.parent===parent&&n.item!==item&&encloses(item.box,n.item.box))
 for(const n of covered){n.item.parent=item.uid;n.item.auto=false}
 return covered[0]?.index
}

export function moveRegion(regions,node,step){
 const target=node.siblings[node.offset+step]
 if(!target)return
 const branch=regions.splice(node.index,node.end-node.index)
 regions.splice(step<0?target.index:target.end-branch.length,0,...branch)
 node.item.auto=false
}

export function reparent(regions,node,target){
 if(target&&(target.item.kind!=='group'||target.index>=node.index&&target.index<node.end))throw Error('不能将分区移入自身或其下级。')
 if(node.parent===target)return
 const branch=regions.splice(node.index,node.end-node.index)
 const at=target?target.end-(target.end>=node.end?branch.length:0):regions.length
 if(target){node.item.parent=target.item.uid;target.item.auto=false}
 else delete node.item.parent
 node.item.auto=false
 regions.splice(at,0,...branch)
}

export function ungroup(regions,node){
 for(const child of node.children){
  if(node.parent)child.item.parent=node.parent.item.uid
  else delete child.item.parent
 }
 regions.splice(node.index,1)
}

export function groupFor(source){
 return {kind:'group',uid:id(),box:[...source.box],label:'',rows:[],dir:source.dir,
  ...(source.parent?{parent:source.parent}:{})}
}

export function splitRegion(regions,node,parts){
 const old=node.item
 if(node.children.length)throw Error('请选中下一级分区继续切分。')
 const group=groupFor(old)
 group.label=old.label
 for(const part of parts){
  if(!part.parent||part.parent===old.parent)part.parent=group.uid
  if(!part.uid||part.uid===old.uid)part.uid=id()
  if(part.label===group.label)part.label=''
 }
 regions.splice(node.index,1,group,...parts)
 return group
}

// Keep whole lines with their original coordinates when the cut lies in
// the gutter. Do not silently duplicate a line across adjacent boxes.
export function partitionRows(source,parts){
 const output=parts.map(()=>[])
 for(const row of source.rows){
  const i=parts.findIndex(p=>p.kind==='column'&&encloses(p.box,row.box))
  if(i<0)return false
  output[i].push(row)
 }
 output.forEach((list,i)=>{
  if(!list.length)return
  const p=parts[i]
  p.rows=list;p.imported=true;p.reviewed=!!source.reviewed
  if(source.transcript&&list.length===1)p.transcript=source.transcript
 })
 return true
}

// Adjacent cuts along the same axis form siblings. A change of axis
// introduces a subgroup, e.g. a title above several side-by-side columns.
export function cutRegions(result,project,dir=result.dir){
 function visit(cut,axis){
  if(!cut)return []
  if(!cut.children){
   const item=project(cut)
   return item?[item]:[]
  }
  const children=cut.across&&dir==='vl'?[...cut.children].reverse():cut.children
  const branches=children.map(c=>visit(c,cut.across))
  const items=branches.flat()
  if(cut.divider){
   const rule=project(cut.divider)
   if(rule)items.push(rule)
  }
  if(axis==null||axis===cut.across||branches.filter(b=>b.length).length<2)return items
  const group=groupFor(items[0])
  group.dir=dir
  group.label=cut.across?'左右分栏':'上下分区'
  group.auto=items.every(a=>a.auto)
  for(const a of items){
   group.box=union(group.box,a.box)
   a.parent??=group.uid
  }
  return [group,...items]
 }
 return visit(result.tree)
}

export function removableHints(nodes){
 const hints=new Set()
 for(let i=nodes.length-1;i>=0;i--){
  const {item,children}=nodes[i]
  if(item.auto&&!item.rows.length&&!item.transcript&&children.every(c=>hints.has(c.item)))hints.add(item)
 }
 return hints
}
