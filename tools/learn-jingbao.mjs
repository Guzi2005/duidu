// node tools/learn-jingbao.mjs path/to/train_data.raw
// Each record is (Unicode code point, width, height, grayscale raster).
import fs from 'node:fs'
import {describe,normalize,sim} from '../static/print-shape.mjs'

const bytes=fs.readFileSync(process.argv[2]),groups=new Map()
let input=0
for(let off=0;off<bytes.length;){
 const ch=String.fromCodePoint(bytes.readUInt32LE(off)),width=bytes.readUInt16LE(off+4),height=bytes.readUInt16LE(off+6)
 off+=8
 if(!width||!height||off+width*height>bytes.length)throw Error('字图长度异常')
 const gray=bytes.subarray(off,off+width*height)
 off+=width*height;input++
 if(!/^\p{Script=Han}$/u.test(ch))continue
 const desc=describe({gray,width,height})
 if(!desc)continue
 if(!groups.has(ch))groups.set(ch,[])
 groups.get(ch).push(desc)
}
function centre(set){
 const v=new Float32Array(256)
 for(const a of set)for(let i=0;i<v.length;i++)v[i]+=a[i]
 return normalize(v)
}
if(input!==47977)throw Error('训练集条目数有变，确认来源与分组。实际 '+input)
const vectors=[]
let kept=0
for(const [ch,list] of groups){
 if(list.length<2)continue
 const mean=centre(list)
 const good=list.filter(f=>sim(mean,f)>.57)
 if(good.length<2)continue
 const v=centre(good)
 if(good.length<4&&good.some(f=>sim(v,f)<.82))continue
 const scale=126/Math.max(...v.map(Math.abs))
 vectors.push([ch,good.length,Buffer.from(v.map(x=>128+Math.round(x*scale))).toString('base64')])
 kept+=good.length
}
const data={
 title:'Jing bao ground truth – text block crops and annotations',
 authors:['Konstantin Henke','Matthias Arnold'],source:'https://doi.org/10.11588/DATA/PVYWKB',
 license:'https://creativecommons.org/licenses/by-sa/4.0/',
 adaptation:'仅用 jingbao_char_imgs.zip 内的 train_data。按墨迹范围归一化，过滤孤样及离群值，按字求平均描述向量并量化。仅作图形参照。',
 input,kept,vectors
}
console.log('train',input,'kept',kept,'classes',vectors.length)
fs.writeFileSync(new URL('../static/jingbao-shapes.json',import.meta.url),JSON.stringify(data)+'\n')
