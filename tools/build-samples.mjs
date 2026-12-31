import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'

// Only the listed public scans, typeset test inputs and their text rows belong in the public viewer.
const read=name=>JSON.parse(readFileSync('benchmark/'+name+'.json','utf8'))
export function buildSamples(){
 const samples={}
 mkdirSync('dist/samples',{recursive:true})
 function add(folder,key,title,lang,reference,outputs){
  copyFileSync('benchmark/'+folder+'/'+key+'.png','dist/samples/'+key+'.png')
  samples[key]={title,lang,reference,outputs}
 }
 const sources=read('scans/sources'),ref=read('scans/reference')
 const browser=read('scans/browser'),local=read('scans/ndl')
 const fusion=read('scans/fusion'),generic=read('scans/local'),previous=read('scans/previous')
 const books={
  ja:['日语','夏目漱石《吾輩ハ猫デアル》上卷'],
  pl:['波兰语','Bolesław Prus · Lalka I · 1890'],
  lt:['立陶宛语','Jonas Basanavičius · Lietuviškos Pasakos Yvairios I · 1903']
 }
 for(const key of ['ja12','ja13','ja14','ja15','pl12','pl13','lt12','lt13']){
  const {lang,printed,scan,book}=sources[key]
  const [label,title]=books[lang]
  const item=browser[key]
  function modes(mode){
   const outputs={}
   if(fusion[key])outputs['对读 · 本机融合']=fusion[key][mode]
   outputs['文献 · 浏览器']=item[mode]
   if(local[key])outputs['本机 · NDLOCR-Lite']=local[key][mode]
   if(generic[key]){
    outputs['对读 · 通用本机']=generic[key][mode].desk
    outputs['OvisOCR3 · 纯文本']=generic[key][mode].ovis
   }
   if(mode==='document'){
    if(previous[key])outputs['浏览器 · 改版前']=previous[key]
    outputs['报刊']=item.press
    if(item.english)outputs['文献 · 英语字库']=item.english
   }
   return outputs
  }
  add('scans',key,label+' · '+printed,lang,ref[key],modes('document'))
  copyFileSync('benchmark/scans/'+key+'.jpg','dist/samples/'+key+'.jpg')
  samples[key].scan={title,printed,book,scan,outputs:modes('page'),holdout:!!sources[key].holdout}
 }
 const japanese=read('languages/japanese'),ndl=read('languages/ndl')
 for(const [key,title] of [['ja-vertical','日语竖排'],['ja-horizontal','日语横排']]){
  const row=japanese[key]
  add('languages',key,title,'ja',row.reference,{
   '文献 · 浏览器':row.document,'报刊':row.press,'本机 · NDLOCR-Lite':ndl[key]})
 }
 const west=read('languages/results')
 for(const [key,title,lang] of [['pol','波兰语','pl'],['lit','立陶宛语','lt'],['lav','拉脱维亚语','lv']]){
  const row=west[key]
  add('languages',key,title,lang,row.reference,{
   '文献 · 对应字库':row.document,'报刊':row.press,'文献 · 英语字库':row.english})
 }
 const chinese=['reference','desk','duidu','ovis','rapid','tesseract'].map(read)
 for(const [key,title] of [['print-1','中文单栏'],['blur-2','中文模糊页'],['columns-4','中文双栏']]){
  const [ref,desk,web,ovis,rapid,tess]=chinese.map(set=>set[key].map(([line])=>line))
  add('pages',key,title,'zh-CN',ref,{
   '对读 · 本机':desk,'对读 · 浏览器':web,'OvisOCR3':ovis,'RapidOCR':rapid,'Tesseract.js':tess})
 }
 writeFileSync('dist/samples/rows.json',JSON.stringify(samples))
}
