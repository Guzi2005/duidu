import {buildBank} from './press-bank.mjs'
import {alignBank} from './type-fusion.mjs'
self.onmessage=({data})=>{
 const out=buildBank(data)
 self.postMessage(data.align?alignBank(data,data.items,out):out)
}
