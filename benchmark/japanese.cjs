const {withImporter}=require('./web.cjs')
const {readFileSync,writeFileSync}=require('node:fs')
const {join}=require('node:path')
const dir=join(__dirname,'languages')
const reference=[
 '春の午後、図書館へ行った。',
 '古い地図に「東京」とある。',
 '表紙には「圖書館」の印が残る。',
 'ページをそっとめくると、',
 '小さな切符が一枚落ちた。',
 '裏にはカタカナで「キョウト」。'
]
withImporter(async (page,recognize)=>{
 const results={}
 await page.setViewportSize({width:1200,height:1000})
 await page.addStyleTag({url:'/fonts.css'})
 for(const vertical of [false,true]){
  const key=vertical?'ja-vertical':'ja-horizontal'
  const file=join(dir,key+'.png')
  if(process.argv.includes('--render')){
   await page.evaluate(async ({reference,vertical})=>{
    const lines=document.createElement('div')
    lines.id='fixture'
    lines.lang='ja'
    lines.style.cssText='position:fixed;inset:0 auto auto 0;z-index:99999;padding:36px;background:#faf9f6;color:#20201e;font:38px/1.6 "Noto Serif JP";letter-spacing:0;white-space:pre;writing-mode:'+(vertical?'vertical-rl':'horizontal-tb')
    lines.textContent=reference.join('\n')
    document.body.append(lines)
    if(!(await document.fonts.load('38px "Noto Serif JP"',lines.textContent)).length)throw Error('Japanese font missing')
    await document.fonts.ready
   },{reference,vertical})
   await page.locator('#fixture').screenshot({path:file})
   await page.locator('#fixture').evaluate(el=>el.remove())
  }
  const png=readFileSync(file).toString('base64')
  const {duidu,tesseract}=await recognize([[key,png]],vertical?'jpn_vert':'jpn')
  const press=await page.evaluate(async ({vertical,png})=>{
   const {recognize}=await import('/press-ocr.js')
   const img=new Image()
   img.src='data:image/png;base64,'+png
   await img.decode()
   const [column]=await recognize(img,[{kind:'column',dir:vertical?'v':'h',box:[0,0,img.width,img.height]}],'jpn',()=>{})
   return column.rows.map(r=>r.text)
  },{vertical,png})
  results[key]={reference,document:duidu[key].map(r=>r[0]),tesseract:tesseract[key].map(r=>r[0]),press}
  console.log(key,results[key])
 }
 writeFileSync(join(dir,'japanese.json'),JSON.stringify(results,null,2)+'\n')
}).catch(e=>{console.error(e);process.exitCode=1})
