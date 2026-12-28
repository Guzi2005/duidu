import {paperLayout,advertisement} from './paper-layout.mjs'
// Original scan pixels. Reading order and layout only, no supplied readings.
export function sh11Review(w=2382,h=3700){
 const src=paperLayout('sh11',2382,3700),list=[]
 function add(label,x,y,r,b,dir='v',role='ad',extra={}){
  list.push({label,box:[x,y,r,b],kind:'column',rows:[],dir:dir==='r'?'h':dir,role,rtl:dir==='r',...extra})
 }
 function old(i,extra={}){list.push({...src[i],...extra})}
 function strip(name,xs,y,b,role='ad'){
  for(let j=xs.length-1;j>0;j--)add(name+' · '+(xs.length-j),xs[j-1],y,xs[j],b,'v',role)
 }
 old(0);add('报眉 · 星期',1310,55,1423,110,'r','date')
 add('报眉 · 报名',1082,54,1290,111,'r','masthead')
 add('报眉 · 旧历',473,54,1069,110,'r','date');add('版次',63,56,322,111,'r','folio')
 old(1);old(2);add('磨粉机 · 左栏',1485,306,1668,1123);add('机器插图编号',1818,1055,1912,1116,'h','note',{language:'eng'})
 old(5);old(6)
 strip('机器厂告白',[1584,1792,1968,2144,2354],1480,1873)
 old(8)
 add('天缘丸 · 右侧',1388,195,1425,1246)
 add('天缘丸 · 标题',1303,129,1388,1251,'v','title')
 add('天缘丸 · 下段',1303,1246,1425,1871)
 strip('天缘丸 · 正文',[1168,1235,1303],128,1873)
 add('储蓄会 · 特色',1102,127,1165,615,'v','title')
 add('储蓄会 · 上段',1024,128,1097,615)
 strip('储蓄会 · 下段',[1024,1095,1166],615,1872)
 add('储蓄会 · 标题',951,126,1025,1240,'v','title')
 add('储蓄会 · 末段',951,1240,1025,1874)
 add('陈胶 · 标题',860,128,951,692,'v','title')
 add('陈胶 · 左段',810,128,860,692)
 strip('陈胶 · 正文',[811,858,902,951],692,1873)
 add('挂面机 · 标题',697,128,810,781,'v','title')
 add('挂面机 · 正文',697,781,810,1430)
 add('挂面机 · 末段',697,1430,810,1875)
 add('麦乳 · 商标',124,131,396,194,'r','title')
 add('麦乳 · 地址',128,206,396,283,'r')
 add('麦乳 · 经销',62,134,123,627)
 add('麦乳 · 品名',125,966,618,1050,'r','title')
 add('麦乳 · 题字',117,1057,605,1248,'v','title')
 for(let i=0;i<6;i++)add('麦乳说明 · '+(i+1),i===4?99:55,1351+91*i,661,1428+91*i,'r')
 add('麦乳 · 编号',26,1739,99,1783,'h','note',{language:'eng'})
 add('右栏 · 题字',2258,1910,2355,2311,'v','title')
 strip('右栏 · 告白',[2259,2306,2356],2311,3676)
 add('右栏 · 店名',2183,1910,2252,2628,'v','title')
 add('右栏 · 说明',2183,2628,2252,3676)
 add('雪花膏 · 商标字样',1686,1923,2069,2002,'h','title',{language:'eng'})
 add('雪花膏 · 商标',2090,1923,2145,2005)
 add('雪花膏 · 品名',1559,2015,2097,2111,'r','title',{polygons:[[[[0,0],[1,0],[1,1],[0,1]],[[.37,0],[.46,0],[.46,.76],[.37,.76]]]]})
 add('雪花膏 · 英文',1710,2116,1997,2202,'h','title',{language:'eng'})
 strip('雪花膏 · 右段',[2047,2125,2175],2206,3276)
 add('雪花膏 · 邮费',1580,2208,1610,2411)
 add('雪花膏 · 瓶右',2013,2207,2047,2597)
 add('雪花膏 · 左段',1610,2208,1706,2716)
 add('雪花膏 · 小商字',2098,2025,2137,2076,'h','note')
 add('雪花膏 · 下段',1726,2597,2047,3221,'v','ad',{outline:[[0,0],[1,0],[1,1],[0,.47]]})
 old(17)
 add('雪花膏 · 角码',1590,3194,1658,3269,'h','note',{turn:45,language:'eng'})
 add('药厂广告 · 题字',1595,3305,2149,3394,'r','title')
 add('药厂广告 · 正文',1590,3395,2177,3675)
 add('药瓶 · 右侧',1490,1918,1553,2411)
 add('药瓶 · 左侧',22,1915,86,2416)
 add('药标 · 上题',652,1933,944,2004,'r','title')
 for(const i of [22,21,23,24,25])old(i)
 strip('药标说明',[83,290,497,699,904,1109,1314,1488],2420,2602)
 add('药标 · 右注',1488,2423,1554,2604)
 add('药标 · 左注',26,2422,83,2601)
 add('短广告 · 上款',1280,2614,1533,2667,'r','title')
 add('短广告 · 品名',1284,2667,1534,2726,'r','title')
 add('短广告 · 上段',1258,2726,1554,2895)
 add('短广告 · 中题',1260,2904,1554,3008,'r','title')
 add('短广告 · 中段',1258,3009,1554,3341)
 add('短广告 · 下题',1260,3348,1554,3402,'r','title')
 add('短广告 · 下段',1258,3403,1554,3676)
 old(29);old(30)
 add('雪花膏盒 · 英文',1726,2392,1899,2486,'h','title',{language:'eng'})
 add('左瓶 · 标签',171,2081,312,2135,'r','note')
 add('右瓶 · 英文',1231,2103,1409,2128,'h','note',{language:'eng'})
 add('右瓶 · 药名',1231,2127,1411,2155,'r','note')
 add('右瓶 · 小字',1231,2161,1412,2332,'v','note')
 add('牛图 · 罐身',567,251,639,378,'h','note',{language:'eng'})
 add('磨粉机 · 机身',1745,846,1950,976,'h','note')
 add('雪花膏 · 编号',1577,2670,1614,2748,'h','note',{language:'eng',turn:-90})
 add('机器厂 · 编号',1441,1789,1475,1878,'h','note',{language:'eng',turn:-90})
 add('雪花膏 · 牌记',1759,2018,1806,2084,'h','note')
 add('磨粉机 · 左侧款',1437,308,1485,1123)
 add('雪花膏 · 商标英文小字',1561,1925,1689,1981,'h','note',{language:'eng'})
 // Narrow columns are cut at the gutters before browser OCR.
 const cuts={
  6:[2120,2166,2211,2257,2303],7:[1530,1573,1619],
  11:[2172,2202,2231,2262,2291,2319],12:[1997,2026,2055,2085,2113],
  13:[1821,1851,1880,1910,1939],14:[1619,1648,1677,1706,1735,1764],
  15:[1521],18:[1324,1346,1368,1391],19:[1256,1279],20:[1189,1212],22:[1052,1074],23:[1119,1141],24:[1051,1074],
  26:[973,996],28:[836],29:[925],30:[880],31:[836],33:[721,744,766,788],
  39:[258,380,505],48:[2331],49:[2283],51:[2212,2234],57:[2093],60:[1641,1673],
  62:[1786,1820,1864,1907,1950,1995],75:[1342,1371,1400,1429,1457],76:[1137,1169,1198,1226,1254,1284],
  77:[933,963,992,1022,1051,1078],78:[730,758,788,817,845,875],79:[524,556,583,612,642,671],
  80:[320,351,376,407,438,464],81:[115,143,174,203,232,261],
  86:[1282,1304,1328,1350,1371,1394,1415,1438,1461,1483,1505,1527],
  88:[1287,1317,1345,1374,1404,1434,1463,1493,1521],
  90:[1281,1304,1326,1349,1372,1394,1417,1440,1463,1485,1508,1531],
  91:[868,1053],92:[83,159,239,332,420,506,599]
 }
 // The end of a column need not coincide with the bottom of the ad.
 // The Chen Jiao ad changes from two lanes to one and back twice.
 // Keep the same review sections, with a separate grid for each run.
 const splitRuns={
  18:[[1391,1246,1425,1716],[1368,1251,1391,1871],[1346,1251,1368,1871],[1324,1251,1346,1871],[1303,1251,1324,1871]],
  29:[[925,692,951,919],[902,692,925,919],[902,919,951,1202],
      [925,1202,951,1819],[902,1202,925,1819],[902,1819,951,1873]]
 }
 for(const [i,boxes] of Object.entries(splitRuns)){
  list[i].runs=boxes.map(box=>box.map((v,k)=>Math.round(v*(k%2?h/3700:w/2382))))
 }
 for(const i of [7,18,29,30,31,39,62])list[i].separateLines=true
 for(const [i,xs] of Object.entries(cuts))list[i].cuts=xs.map(x=>Math.round(x*w/2382))
 return list.map(a=>({...a,box:a.box.map((v,i)=>Math.round(v*(i%2?h/3700:w/2382)))}))
}

// The two reading modes share the same gutters, including the sloping edge
// under the cream jar. Never extend a strip outside the current selection.
export function columnStrips(a){
 if(a.runs){
  const [l,t,r,b]=a.box
  return a.runs.map(([x,y,u,v])=>({...a,runs:null,single:true,
   box:[Math.max(x,l),Math.max(y,t),Math.min(u,r),Math.min(v,b)]}))
   .filter(({box:[x,y,u,v]})=>x<u&&y<v)
 }
 if(!a.cuts)return [a]
 const [x,y,r,b]=a.box,xs=[x,...a.cuts.filter(u=>u>x&&u<r),r],parts=[]
 for(let j=xs.length-1;j>0;j--){
  const t=a.outline?Math.min(b,Math.round(y+(b-y)*(.47+.53*(xs[j]-x)/(r-x)))):b
  if(xs[j]>xs[j-1])parts.push({...a,single:true,outline:null,box:[xs[j-1],y,xs[j],t]})
 }
 return parts
}

function subcolumns(a,templates,detail){
 if(!a.auto||a.rtl||a.preserve||a.outline||a.polygons||a.turn||a.art||a.transcript||a.reviewed||a.imported)return []
 if(!templates.some(t=>t.label===a.label&&t.dir===a.dir&&t.role===a.role&&t.kind===a.kind&&t.box.every((v,i)=>v===a.box[i])))return []
 const [l,t,r,b]=a.box,blocks=[]
 for(const part of detail){
  if(part.preserve||part.outline||part.polygons||part.language||part.turn)continue
  const [x,y,u,v]=part.box
  const box=[Math.max(l,x),Math.max(t,y),Math.min(r,u),Math.min(b,v)]
  const w=box[2]-box[0],h=box[3]-box[1]
  if(w<1||h<1||w*h<(u-x)*(v-y)*.84)continue
  blocks.push({...part,box,single:part.role==='title'||part.single})
 }
 return blocks.some(p=>p.cuts||p.rtl)?blocks:[]
}

// A saved coarse layout stays immutable until the reader explicitly
// requests a new copy. Never send reviewed or custom work to the recognizer.
export function coarseJobs(page,lang,regions){
 if(page.paperSample!=='sh11'||lang!=='chi_tra')return []
 const templates=advertisement(page.w,page.h,true),detail=sh11Review(page.w,page.h)
 templates.push(...advertisement(page.w,page.h))
 return regions.filter(a=>a.kind==='column'&&a.rows.length&&!a.rows.some(r=>r.typeBlock!=null)&&subcolumns(a,templates,detail).length)
}

// Retain the editable parent regions and their masks. Each result still
// belongs to its original selection, with a separate scale for each block.
export function pressJobs(page,lang,jobs){
 const refine=page.paperSample==='sh11'&&lang==='chi_tra'
 // The first sample release clipped three outer lanes. Recognize old
 // unmodified templates too, without expanding the user's saved boxes.
 const templates=refine?[...advertisement(page.w,page.h),...advertisement(page.w,page.h,true)]:[]
 const detail=refine?sh11Review(page.w,page.h):[]
 const parts=[],owners=[]
 jobs.forEach((job,index)=>{
  const blocks=refine?subcolumns(job,templates,detail):[]
  if(!blocks.length){parts.push(job);owners.push({index});return}
  blocks.forEach((block,typeBlock)=>{
   const {box,dir,role}=block
   for(const [i,strip] of columnStrips(block).entries()){
    parts.push(strip)
    const layout=block.runs?{typeBlock:typeBlock+'.'+i,typeBox:strip.box}:{typeBlock,typeBox:box}
    owners.push({index,layout:{...layout,typeDir:dir,typeRole:role}})
   }
  })
 })
 function collect(results){
  const out=jobs.map(()=>({rows:[],rules:[]}))
  results.forEach(({rows,rules},i)=>{
   const {index,layout}=owners[i]
   out[index].rows.push(...(layout?rows.map(row=>({...row,...layout})):rows))
   out[index].rules.push(...rules)
  })
  return out
 }
 return {parts,collect}
}
