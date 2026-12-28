import {repairBatch} from './ink-repair.mjs'
self.onmessage=({data})=>self.postMessage(repairBatch(data))
