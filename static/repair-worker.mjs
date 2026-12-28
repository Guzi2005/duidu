import {repairBatch} from './ink-repair.mjs'
import {crossRead} from './type-groups.mjs'
self.onmessage=({data})=>self.postMessage(data.queries?crossRead(data.samples,data.queries):repairBatch(data))
