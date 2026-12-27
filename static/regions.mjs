import {hierarchy} from './region-tree.mjs'
import {validShape} from './selection.mjs'
import {spacing} from './typeset.mjs'
// The editor uses original pixel edges [left,top,right,bottom].
export const roles={body:'正文',title:'标题',subtitle:'副标题',date:'日期',byline:'署名',caption:'图注',folio:'版次页码',ad:'广告',note:'附注',masthead:'报头'}
export const kinds={column:'栏目',group:'分组框',image:'插图',rule:'分隔线',heading:'装饰题头',frame:'装饰框',keep:'原图'}
export const inside=([x,y,r,b],[l,t,u,v])=>(x+r)/2>=l&&(x+r)/2<=u&&(y+b)/2>=t&&(y+b)/2<=v
export function clampBox(box,w,h){
 if(box.length!==4||!box.every(Number.isFinite))return
 const [x,y,r,b]=box.map((v,i)=>Math.round(Math.min(i%2?h:w,Math.max(0,v))))
 if(r>x&&b>y)return [x,y,r,b]
}
const rect=([x,y,w,h])=>[x,y,x+w,y+h]
function category(name){
 if(Object.hasOwn(kinds,name))return name
 if(/frame|border|框/i.test(name))return 'frame'
 if(/heading|headline|题头/i.test(name))return 'heading'
 if(/line|separator|rule|分隔|分割/i.test(name))return 'rule'
 if(/illustration|image|graphic|photo|figure|图片|插图/i.test(name))return 'image'
 return 'column'
}
function coords(el){
 const points=el.querySelector(':scope > Coords')?.getAttribute('points')
 if(points){
  const pairs=points.trim().split(/\s+/).map(p=>p.split(',').map(Number))
  const x=pairs.map(p=>p[0]),y=pairs.map(p=>p[1])
  return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]
 }
 const bbox=el.getAttribute('title')?.match(/\bbbox\s+([\d. ]+)/)
 if(bbox)return bbox[1].trim().split(/ +/).map(Number)
 return rect(['HPOS','VPOS','WIDTH','HEIGHT'].map(k=>parseFloat(el.getAttribute(k))))
}
export function parseRegions(raw,w,h,index=0){
 let W=w,H=h,out=[]
 const links=new Map(),parents=[]
 function add(box,kind,label,dir,lines=[],relative=false){
  const scale=a=>Array.isArray(a)&&a.every(Number.isFinite)&&clampBox(a.map((v,i)=>v*(i%2?h/(relative?100:H):w/(relative?100:W))),w,h)
  const bounded=scale(box)
  if(!bounded)return
  const rows=[]
  for(const line of lines){
   const b=scale(line.box)
   if(b&&line.text)rows.push(makeRow(line.text,b))
  }
  out.push({box:bounded,kind:category(kind),label:String(label||'').slice(0,120),dir:dir==='vl'?'vl':/vertical|top-to-bottom|tb-rl|^v/.test(dir)||lines.some(r=>r.box[3]-r.box[1]>2*(r.box[2]-r.box[0]))?'v':'h',rows})
 }
 if(/^\s*</.test(raw)){
  if(/<!ENTITY/i.test(raw))throw Error('不接受 XML 实体声明')
  const hocr=/\bocr_page\b/.test(raw)
  let doc
  if(hocr||/<area\b/i.test(raw)){
   // Parse into an inert template so source images and scripts are never requested.
   doc=document.createElement('template');doc.innerHTML=raw;doc=doc.content
  }else{
   doc=new DOMParser().parseFromString(raw,'application/xml')
   if(doc.querySelector('parsererror'))throw Error('XML 解析失败')
   for(const el of [...doc.querySelectorAll('*')].reverse())if(el.prefix){
    const copy=doc.createElement(el.localName)
    for(const a of el.attributes)if(!a.prefix)copy.setAttribute(a.name,a.value)
    copy.append(...el.childNodes);el.replaceWith(copy)
   }
  }
  if(!hocr&&doc.querySelector('area[coords]')){
   const maps=doc.querySelectorAll('map')
   const group=maps.length?maps[maps.length===1?0:index]:doc
   if(!group)throw Error('未找到对应版面')
   const source=[...doc.querySelectorAll('img[usemap]')].find(s=>s.getAttribute('usemap')==='#'+group.getAttribute?.('name'))
   W=+source?.getAttribute('width')||w;H=+source?.getAttribute('height')||h
   for(const area of group.querySelectorAll('area[coords]')){
    const nums=area.getAttribute('coords').trim().split(/[,\s]+/).map(Number)
    const xs=nums.filter((_,i)=>i%2===0),ys=nums.filter((_,i)=>i%2)
    if(nums.length>=4&&nums.length%2===0)add([Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],'column',area.getAttribute('title')||area.getAttribute('alt'))
   }
   if(out.length)return out
  }
  const all=doc.querySelectorAll('Page,.ocr_page'),p=all[all.length===1?0:index]
  if(!p)throw Error('未找到对应页')
  W=+(p.getAttribute('WIDTH')||p.getAttribute('imageWidth')||coords(p)[2])||w
  H=+(p.getAttribute('HEIGHT')||p.getAttribute('imageHeight')||coords(p)[3])||h
  const regionSelector='ComposedBlock,TextBlock,Illustration,GraphicalElement,TextRegion,ImageRegion,GraphicRegion,SeparatorRegion,.ocr_carea,.ocr_photo,.ocr_image,.ocr_separator'
  for(const el of p.querySelectorAll(regionSelector)){
   const container=el.parentElement?.closest(regionSelector)
   const count=out.length
   const box=coords(el)
   const kind=el.localName==='TextRegion'?'column':el.getAttribute('TYPE')||el.getAttribute('type')||el.getAttribute('class')||el.localName
   let type=el.localName==='ComposedBlock'||el.querySelector(regionSelector)?'group':category(kind)
   if(el.localName==='SeparatorRegion')type='rule'
   if(el.localName==='GraphicalElement'&&!el.hasAttribute('TYPE'))type=(box[2]-box[0])>10*(box[3]-box[1])||(box[3]-box[1])>10*(box[2]-box[0])?'rule':'keep'
   const lines=[...el.querySelectorAll('TextLine,.ocr_line,.ocrx_line')].filter(line=>line.closest(regionSelector)===el).map(line=>{
    const text=line.querySelector('Unicode')?.textContent||[...line.querySelectorAll('String,SP')].map(a=>a.getAttribute('CONTENT')||' ').join('')||(hocr?line.textContent:'')
    return {box:coords(line),text:text.trim()}
   })
   const name=el.getAttribute('LABEL')||el.id,dir=el.getAttribute('readingDirection')||el.getAttribute('DIRECTION')||''
   add(box,type,name,dir,type==='group'?[]:lines)
   if(out.length>count){
    const region=out.at(-1)
    if(container)parents.push([region,container])
    if(type==='group'){
     links.set(el,region)
     if(lines.length){
      const boxes=lines.map(line=>line.box)
      const text=[0,1,2,3].map(k=>boxes.reduce((v,b)=>k<2?Math.min(v,b[k]):Math.max(v,b[k]),boxes[0][k]))
      add(text,'column','',dir,lines)
      if(out.at(-1)!==region)parents.push([out.at(-1),el])
     }
    }
   }
  }
 }else{
  let data=JSON.parse(raw)
  if(data.type==='Manifest')data=data.items[data.items.length===1?0:index]
  if(data.items||data.regions||data.annotations||data.resources||data.shapes){W=+data.width||+data.imageWidth||w;H=+data.height||+data.imageHeight||h}
  const items=data.type==='Canvas'?data.annotations?.flatMap(a=>a.items||[]):data.regions||data.items||data.annotations||data.resources||data.shapes||(Array.isArray(data)?data:[data])
  for(const a of items||[]){
   const before=out.length
   const target=a.target||a.on||'',sel=target.selector||target
   const frag=String(sel.value||sel.id||target).match(/xywh=(percent:|pixel:)?([\d.,+-]+)/)
   const label=a.label===''?'':a.label?.none?.[0]||a.label?.zh?.[0]||a.label||a.body?.value||a.name
   const kind=a.kind||a.category||a.type
   if(frag){
    const count=out.length
    add(rect(frag[2].split(',').map(Number)),kind,label,a.dir,[],frag[1]==='percent:')
    if(out.length>count){
     const last=out.at(-1)
     if(validShape(a.polygons))last.polygons=a.polygons
     if(last.kind==='column'){
      if(Object.hasOwn(roles,a.role))last.role=a.role
      if(Number.isFinite(a.turn)&&Math.abs(a.turn)<=180&&a.turn){last.turn=a.turn;last.preserve=true}
      if(a.preserve)last.preserve=true
      if(a.rtl)last.rtl=true
      if(['hollow','disc','inverse'].includes(a.art))last.art=a.art
      if(typeof a.regionFont==='string')last.regionFont=a.regionFont
      if(Array.isArray(a.readings)){
       const scaled=c=>Array.isArray(c)&&c.length===4&&c.every(Number.isFinite)?clampBox(c.map((v,i)=>v*(i%2?h/H:w/W)),w,h):null
       for(const row of a.readings){
        const box=scaled(row?.box)
        if(!box||typeof row.text!=='string'||!row.text.trim())continue
        const cells=Array.isArray(row.cells)?row.cells.map(scaled):null
        last.rows.push(makeRow(row.text,box,cells?.every(Boolean)?cells:null))
       }
       if(last.rows.length){last.imported=true;last.reviewed=!!a.reviewed}
      }
      if(typeof a.transcript==='string'&&a.transcript.trim()){
       last.transcript=a.transcript.slice(0,1000)
       const cells=Array.isArray(a.cells)&&a.cells.every(c=>Array.isArray(c)&&c.length===4&&c.every(Number.isFinite))?a.cells.map(c=>clampBox(c.map((v,i)=>v*(i%2?h/H:w/W)),w,h)):null
       last.rows=[makeRow(last.transcript,last.box,cells?.every(Boolean)?cells:null)]
      }
     }
    }
   }
   else if(Array.isArray(a.points)&&a.points.length>=2){
    const xs=a.points.map(p=>p[0]),ys=a.points.map(p=>p[1])
    add([Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],kind,label,a.dir)
   }
   else if(Array.isArray(a.box))add(a.box,kind,label,a.dir)
   else if(Array.isArray(a.bbox))add(rect(a.bbox),kind,label,a.dir)
   else add(rect([a.x??a.left,a.y??a.top,a.width??a.w,a.height??a.h].map(Number)),kind,label,a.dir)
   if(out.length>before){
    const region=out.at(-1)
    if(a.id!=null||a.uid!=null)links.set(a.id??a.uid,region)
    if(a.parent!=null)parents.push([region,a.parent])
   }
  }
 }
 if(!out.length)throw Error('未找到有效区域，请检查文件格式和页码')
 if(parents.length){
  for(const [region,ref] of parents){
   const parent=links.get(ref)
   if(parent?.kind!=='group')continue
   parent.uid??=crypto.randomUUID()
   region.parent=parent.uid
  }
  return hierarchy(out).map(n=>n.item)
 }
 return out
}
// Never assign a line mean to individual glyphs. Ligatures or changed text
// without a one-to-one symbol mapping have no usable character score.
export function withSymbolScores(row,words,reverse=false){
 const symbols=words.flatMap(w=>w.symbols||[]).filter(s=>s.text.trim())
 if(reverse)symbols.reverse()
 const chars=Array.from(row.text),ink=chars.filter(c=>c.trim())
 if(!ink.length||ink.length!==symbols.length||ink.some((c,i)=>symbols[i].text!==c))return row
 let j=0
 row.scores=chars.map(c=>{
  const score=c.trim()?symbols[j++].confidence:null
  return Number.isFinite(score)&&score>=0&&score<=100?score:null
 })
 return row
}
export function makeRow(text,box,cells,confidence=100){
 const chars=Array.from(text)
 return {box,text,variants:{'版面识别':text.replace(/\s/g,'')},heat:chars.map(()=>confidence<65?1:0),...(cells?.length===chars.length?{cells}:{})}
}
export function annotations(regions,w,h,id){
 const source='urn:duidu:'+id
 const ids=new Map(regions.map((a,i)=>[a.uid,source+':region:'+i]))
 return {'@context':'http://www.w3.org/ns/anno.jsonld',type:'AnnotationPage',id:source+':layout',width:w,height:h,
 items:regions.map(({box:[x,y,r,b],label,kind,dir,role,turn,reviewed,polygons,outline,preserve,art,rtl,regionFont,transcript,rows,parent},i)=>({
  ...(parent&&ids.has(parent)?{parent:ids.get(parent)}:{}),
  ...(!transcript&&rows?.length?{readings:rows.map(({text,box,cells})=>({text,box,cells})),reviewed:!!reviewed}:{}),
  ...(role?{role}:{}),...(turn?{turn}:{}),
  ...(transcript&&rows?.[0]?.cells?{cells:rows[0].cells}:{}),
  ...(preserve?{preserve}:{}),...(art?{art}:{}),...(rtl?{rtl}:{}),...(regionFont?{regionFont}:{}),...(transcript?{transcript}:{}),
  ...(polygons||outline?{polygons:polygons||[[outline]]}:{}),
  id:source+':region:'+i,type:'Annotation',motivation:'describing',kind,dir,
  ...(!label?{label:''}:{}),body:{type:'TextualBody',value:label||kinds[kind]},target:source+'#xywh='+[x,y,r-x,b-y].join(',')
 }))}
}

// OCR words omit inter-word spaces. Map them to gaps, never divide a whole
// proportional line evenly just because the character counts differ.
export function horizontal(line,map=b=>[b.x0,b.y0,b.x1,b.y1]){
 const text=spacing(line.text.trim().replace(/\s+/g,' ').replace(/(?<=\p{Script=Han}) (?=\p{Script=Han})/gu,''))
 const chars=Array.from(text),syms=line.words.flatMap(w=>w.symbols||[]).filter(s=>s.text.trim())
 const box=map(line.bbox),r=makeRow(text,box,null,line.confidence)
 withSymbolScores(r,line.words)
 r.variants={Tesseract:text}
 if(syms.map(s=>s.text).join('')!==text.replace(/ /g,'')||syms.length!==chars.filter(c=>c!==' ').length)return r
 const boxes=syms.map(s=>map(s.bbox))
 let k=0
 r.cells=chars.map((c,i)=>{
  if(c!==' '){
   r.heat[i]=syms[k].confidence<65?2:0
   return boxes[k++]
  }
  r.heat[i]=0
  const x=boxes[k-1][2]
  return [x,box[1],Math.max(x+1,boxes[k][0]),box[3]]
 })
 return r
}
