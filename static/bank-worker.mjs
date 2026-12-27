import {buildBank} from './press-bank.mjs'
self.onmessage=({data})=>self.postMessage(buildBank(data))
