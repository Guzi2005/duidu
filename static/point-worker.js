import {pointCut} from './point-cut.mjs'
let scan
self.onmessage=({data:{image,x,y}})=>{
 try{
  if(image)scan=image
  const cut=pointCut(scan.data,scan.width,scan.height,x,y)
  if(!cut)throw Error('没有找到独立插图，请点在图案内部。')
  self.postMessage(cut,[cut.data.buffer])
 }catch(e){self.postMessage({error:e.message})}
}
