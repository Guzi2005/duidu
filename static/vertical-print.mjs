// The source string is never normalized. A SVG glyph sits in a square with
// its own baseline, so it must not inherit the vertical paragraph origin.
export function verticalSign(c,box,em,fill,font){
 const [l,t,u,v]=box
 const mark=({'｡':'。','､':'、','｢':'「','｣':'」','･':'・','(':'（',')':'）','[':'［',']':'］','{':'｛','}':'｝'})[c]||c
 const tight=Math.max(u-l,v-t)<em*.67
 const size=tight?Math.max(2,Math.max(u-l,v-t)):Math.min(u-l,v-t,em)
 const cx=(l+u)/2,cy=(t+v)/2
 const corner=tight?0:.29
 const group=inside=>'<g class="glyph" transform="translate('+cx+' '+cy+') scale('+size+')" fill="'+fill+'">'+inside+'</g>'
 const dot=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>'
 const path=(d,w)=>'<path d="'+d+'" stroke="'+fill+'" stroke-width="'+w+'" fill="none"/>'
 if(mark==='。')return group('<circle cx="'+corner+'" cy="'+(-corner)+'" r="'+(tight?.33:.095)+'" stroke="'+fill+'" stroke-width="'+(tight?.1:.032)+'" fill="none"/>')
 if('、，,'.includes(mark))return group('<path transform="translate('+corner+' '+(-corner)+') scale('+(tight?3:1)+')" d="M-.124 -.11 Q.072 -.055 .103 .037 C.134 .145 .048 .165 .01 .094 Q-.03 -.013 -.124 -.11"/>')
 if('．.'.includes(mark))return group(dot(corner,-corner,tight?.36:.067))
 if(mark==='・')return group(dot(0,0,tight?.36:.085))
 if('…⋯‥'.includes(mark))return group((mark==='‥'?[-.18,.18]:[-.31,0,.31]).map(y=>dot(0,y,.051)).join(''))
 if('「」『』'.includes(mark)){
  const double='『』'.includes(mark)
  return group('<g transform="rotate('+('」』'.includes(mark)?180:0)+')">'+path('M-.12 -.36 H.31 V.13',double?.029:.049)+(double?path('M-.12 -.285 H.23 V.13',.029):'')+'</g>')
 }
 if('ー―—–'.includes(mark))return group(path('M0 -.42 V.42',mark==='ー'?.065:.04))
 if(!'（）［］｛｝【】〔〕〈〉《》〖〗〘〙〚〛～〜：；:;'.includes(mark))return ''
 return '<text class="glyph" lang="ja" style="font-family:'+font+';fill:'+fill+'" text-anchor="middle" x="0" y="'+size*.35+'" font-size="'+size+'" transform="translate('+cx+' '+cy+') rotate(90)">'+mark+'</text>'
}

export function cropOverrides(row, boxes, mapping){
 if(!row.jpCrops)return boxes
 return boxes.map((q,j)=>row.jpCrops[mapping[j]]||q)
}

export function loadCrops(row,key){
 try{
  const saved=JSON.parse(localStorage.getItem(key)||'{}')
  row.jpCrops={}
  for(const [j,box] of Object.entries(saved)){
   if(!/^\d+$/.test(j)||Number(j)>=Array.from(row.text).length||!Array.isArray(box)||box.length!==4||!box.every(Number.isFinite))continue
   const [l,t,r,b]=box
   if(l>=0&&t>=0&&r>l&&b>t)row.jpCrops[j]=box
  }
  if(!Object.keys(row.jpCrops).length)delete row.jpCrops
 }catch{}
}
