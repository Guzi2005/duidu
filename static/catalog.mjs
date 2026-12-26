export const fields=['题名','卷册','丛书','责任者','译者','原题名','原作年代','出版地','出版社','出版时间','版次','印刷时间','书号','纸本页数']
export function validISBN(value){
 const s=value.replace(/[\s-]/g,'').toUpperCase()
 if(/^(978|979)\d{10}$/.test(s))return [...s].reduce((n,c,i)=>n+Number(c)*(i%2?3:1),0)%10===0
 return /^\d{9}[\dX]$/.test(s)&&[...s].reduce((n,c,i)=>n+(c==='X'?10:Number(c))*(10-i),0)%11===0
}

// 只解析所选页的明示著录，不用文件名、版权年、印次推断初版。
export function extract(text){
 const result={},quotes={},conflicts={}
 function set(key,value,line){
  value=value?.trim()
  if(!value||value.length>200)return
  if(result[key]&&result[key]!==value){
   conflicts[key]=[...new Set([...(conflicts[key]||[result[key]]),value])]
   return
  }
  result[key]=value
  quotes[key]=line
 }
 const lines=text.normalize('NFKC').split(/\r?\n/).map(l=>l.trim().replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu,''))
 for(const line of lines){
  const field=line.match(/^(书名|题名|著者|作者|编著|主编|责任者|译者|原题名|原作年代|卷册|丛书|出版地|出版发行|出版社|出版者|出版时间|出版年|出版日期|印刷时间|纸本页数|页数|版次|Title|Author|Publisher|Translator|Edition|Series)\s*:\s*(.+)$/i)
  if(field){
   const k=field[1].toLowerCase()
   const name=({书名:'题名',著者:'责任者',作者:'责任者',编著:'责任者',主编:'责任者',出版发行:'出版社',出版者:'出版社',出版年:'出版时间',出版日期:'出版时间',页数:'纸本页数',title:'题名',author:'责任者',publisher:'出版社',translator:'译者',edition:'版次',series:'丛书'})[k]||k
   if(k!=='版次'||!field[2].includes('年'))set(name,field[2]+(['主编','编著'].includes(k)?'（'+k+'）':''),line)
  }
  const pub=line.match(/([\u3400-\u9fff]{2,9})\s*:\s*([^:,，。]{2,32}(?:出版社|书店|印书馆|书局))[,，.。\s]+(\d{4})(?:[.年-](\d{1,2}))?/)
  if(pub){set('出版地',pub[1],line);set('出版社',pub[2],line);set('出版时间',pub[3]+(pub[4]?'-'+pub[4].padStart(2,'0'):''),line)}
  const cip=line.match(/^(.{1,90}?)\s*\/\s*(.{1,55}?(?:主编|编著|编|著|绘))(?=[.。;；,—-]|$)/)
  if(cip){set('题名',cip[1],line);set('责任者',cip[2],line)}
  for(const m of line.matchAll(/(\d{4})年(\d{1,2})月\s*(第[\d一二三四五六七八九十]+(?:次印刷|版))/g)){
   const edition=m[3].endsWith('版')
   set(edition?'出版时间':'印刷时间',m[1]+'-'+m[2].padStart(2,'0'),line)
   if(edition)set('版次',m[3],line)
  }
  for(const m of line.matchAll(/ISBN(?:-1[03])?\s*:?\s*((?:97[89][\s-]*)?(?:\d[\s-]*){9}[\dXx])(?!\d)/gi))set('书号',m[1].replace(/[\s-]/g,''),line)
 }
 return {proposed:result,quotes,conflicts}
}

export function recommend(book,key){
 const old=book.current[key]||'',value=book.proposed[key]
 if(book.review?.includes(key))return {action:'存疑',value:old,reason:book.note||'尚不能确定版本'}
 if(!value)return {action:'保留',value:old,reason:old?'保留原著录':'无依据，留空'}
 const hold=reason=>({action:'存疑',value:old,reason})
 if(book.conflicts?.[key])return hold('同页有多个候选值，需区分套书、卷册或版次')
 if(key==='书号'&&!validISBN(value)&&!book.legacyNumber)return hold('书号校验未通过，核对原页')

 if(value===old)return {action:'保留',value:old,reason:'著录相同'}
 if(!book.verified?.includes(key)){
  if(old)return hold('与原有著录不同，先保留原值')
  if(!book.quotes?.[key])return hold('缺少该字段的原页证据')
  const fold=s=>s.normalize('NFKC').replace(/\s/g,'')
  const quote=fold(book.quotes[key])
  const literal=key==='书号'?quote.replace(/-/g,'').includes(value.replace(/-/g,'')):quote.includes(fold(value))
  const date=key==='出版时间'||key==='印刷时间'
  const parsed=date&&extract(book.text||'').proposed[key]===value
  if(!quote||!fold(book.text||'').includes(quote)||!(literal||parsed))return hold('原文与候选值需比对')
 }
 return {action:'采纳',value,reason:book.verified?.includes(key)?'据本版原页或相符书目':'原文中可定位'}
}

export function parseRecords(input){
 const rows=Array.isArray(input)?input:input?.entries
 if(!Array.isArray(rows)||!rows.length||rows.length>3000)throw Error('请选择书目数组或含 entries 的 JSON')
 const seen=new Set()
 function values(obj={}){
  if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error('字段应为对象')
  for(const [k,v] of Object.entries(obj))if(!fields.includes(k)||typeof v!=='string')throw Error('请检查字段 '+k)
  return {...obj}
 }
 return rows.map(x=>{
  if(!x||typeof x.id!=='string'||!x.id.trim()||x.id in Object.prototype||seen.has(x.id)||typeof x.title!=='string')throw Error('书目需要唯一 id 和题名 title')
  seen.add(x.id)
  const sources=x.sources||[]
  if(!Array.isArray(sources)||sources.some(s=>typeof s!=='string'||!/^https?:\/\//i.test(s)||!URL.canParse(s)))throw Error('书目来源只接受网页地址')
  return {id:x.id,title:x.title,current:values(x.current),proposed:values(x.proposed),quotes:values(x.quotes),text:String(x.text||''),note:String(x.note||''),pdf:String(x.pdf||''),status:'导入书目',sources,proof:[],review:Object.keys(x.conflicts||{})}
 })
}
// 按识别行定位，坐标始终采用原图像素。只返回有文字证据的行。
function compact(s){
 return s.normalize('NFKC').toLowerCase()
  .replace(/[國術織繡飾歷冊編譯書圖華臺灣]/g,c=>'国术织绣饰历册编译书图华台湾'['國術織繡飾歷冊編譯書圖華臺灣'.indexOf(c)])
  .replace(/十二月/g,'12月').replace(/十一月/g,'11月').replace(/十月/g,'10月')
  .replace(/[〇零一二三四五六七八九]/g,c=>'00123456789'['〇零一二三四五六七八九'.indexOf(c)])
  .replace(/[\s\p{P}\p{S}]/gu,'')
}
export function locate(book,key,value){
 const source=book.lines||[]
 const raw=value||book.proposed[key]||book.current[key]||''
 const quote=compact(book.quotes?.[key]||'')
 const terms=[raw]
 if(key==='责任者'||key==='译者')terms.push(...raw.split(/[、；;]/).map(s=>s.replace(/（[^）]+）/g,'')))
 if(key==='题名'){
  terms.push(raw.split(/[·：（:]/)[0])
  if(book.proposed.卷册&&raw.includes(book.proposed.卷册.replace(/[^0-9]/g,'')))terms.push(book.proposed.卷册)
 }
 if(key==='卷册'){
  terms.push(raw.replace('卷','册'))
  const n=raw.match(/^第(\d+)卷$/)?.[1]
  if(n&&book.title.includes(n))terms.push(book.title)
 }
 if(key==='书号')terms.push(...raw.split(/\s*\/\s*/))
 if(key.endsWith('时间'))terms.push(raw.replace(/^(\d{4})-0?(\d+).*$/,'$1年$2月'),raw.replace('-0','-'))
 const normalized=terms.map(compact).filter(s=>s.length>=2)
 let hit=null,best=0
 for(const [page,rows] of source.entries()){
  for(const [i,row] of rows.entries()){
   const line=compact(row.text),next=rows[i+1]
   if(!line)continue
   let score=0,box=row.box
   if(quote.length>=3&&line.includes(quote))score=90
   for(const t of normalized){
    if(line.includes(t))score=Math.max(score,line===t?100:80)
    else if(!score&&t.length>=5&&next&&line.length&&next.box[1]>=row.box[1]&&next.box[1]-row.box[3]<3*(row.box[3]-row.box[1])){
     const tail=compact(next.text)
     if(!tail.includes(t)&&(line+tail).includes(t)){
      score=55
      box=[Math.min(row.box[0],next.box[0]),row.box[1],Math.max(row.box[2],next.box[2]),Math.max(row.box[3],next.box[3])]
     }
    }
   }
   if(!score)continue
   if(key==='出版时间'&&/第.{1,3}版/.test(line))score+=20
   if(key==='印刷时间'&&/印刷/.test(line))score+=20
   if(key==='出版社'&&/出版发行/.test(line))score+=15
   if(key==='纸本页数'&&!/页|頁|pages/i.test(line))continue
   if(score>best){best=score;hit={page,box}}
  }
 }
 return hit
}
