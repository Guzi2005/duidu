const {withImporter}=require('./web.cjs')
const {readFileSync,writeFileSync}=require('node:fs')
const {join}=require('node:path')
const {createHash}=require('node:crypto')
const dir=join(__dirname,'scans')
const sources=require('./scans/sources.json')
withImporter(async(page,recognize)=>{
 const results={}
 for(const [key,{model,sha256,box}] of Object.entries(sources)){
  const bytes=readFileSync(join(dir,key+'.jpg'))
  if(createHash('sha256').update(bytes).digest('hex')!==sha256)throw Error('Unexpected scan '+key)
  const image=bytes.toString('base64')
  const crop=await page.evaluate(async({image,box})=>{
   const img=new Image()
   img.src='data:image/jpeg;base64,'+image
   await img.decode()
   const [x,y,r,b]=box
   if(x<0||y<0||r>img.width||b>img.height)throw Error('Invalid rectangle')
   const canvas=document.createElement('canvas')
   canvas.width=r-x;canvas.height=b-y
   canvas.getContext('2d').drawImage(img,-x,-y)
   return canvas.toDataURL().split(',')[1]
  },{image,box})
  const file=join(dir,key+'.png')
  if(process.argv.includes('--extract'))writeFileSync(file,Buffer.from(crop,'base64'))
  if(process.argv.includes('--extract-only'))continue
  const region=readFileSync(file).toString('base64')
  const text=async(lang,data,type='image/png')=>(await recognize([[key,data,type]],lang)).duidu[key].map(row=>row[0])
  const pageRows=await text(model,image,'image/jpeg')
  const document=await text(model,region)
  const press=await page.evaluate(async({region,model})=>{
   const {recognize}=await import('/press-ocr.js')
   const img=new Image()
   img.src='data:image/png;base64,'+region
   await img.decode()
   const vertical=model==='jpn_vert'
   const [column]=await recognize(img,[{kind:'column',dir:vertical?'v':'h',box:[0,0,img.width,img.height]}],vertical?'jpn':model,()=>{})
   return column.rows.map(row=>row.text)
  },{region,model})
  results[key]={page:pageRows,document,press}
  if(model!=='jpn_vert')results[key].english=await text('eng',region)
  console.log(key,pageRows.length,'page rows',document.length,'excerpt rows')
 }
 if(Object.keys(results).length)writeFileSync(join(dir,'browser.json'),JSON.stringify(results,null,2)+'\n')
}).catch(e=>{console.error(e);process.exitCode=1})
