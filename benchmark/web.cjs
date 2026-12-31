// npm install --no-save --package-lock=false playwright-core
// Run after npm run build. Serve only the local dist files to a fresh browser.
const {chromium}=require(process.env.DUIDU_PLAYWRIGHT || 'playwright-core')
const {readFileSync,writeFileSync,readdirSync}=require('node:fs')
const {join}=require('node:path')
async function withImporter(run){
 const browser=await chromium.launch({channel:process.env.BROWSER||'msedge'})
 try{
  console.log('Browser',browser.version())
  const page=await browser.newPage()
  page.on('pageerror',err=>console.error(err.message))
  await page.route('**/*',async route=>{
   const {origin,pathname}=new URL(route.request().url())
   if(origin!=='http://127.0.0.1')return route.abort()
   const file=join(__dirname,'../dist',pathname==='/'?'index.html':pathname)
   if(pathname!=='/app.js')return route.fulfill({path:file})
   // Observe raw Tesseract lines before any changes. Use the actual file importer.
   const marker="const {horizontal}=await import('./regions.mjs')"
   const source=readFileSync(file,'utf8')
   if(source.split(marker).length!==2)throw Error('Review the import pipeline and update probe')
   const probe=`window.baseline[name]=(data.blocks||[]).flatMap(b=>b.paragraphs.flatMap(p=>
     p.lines.filter(l=>l.text.trim()).map(({text,bbox:b})=>[text,[b.x0,b.y0,b.x1,b.y1]])))`
   await route.fulfill({contentType:'text/javascript',body:source.replace(marker,probe+'\n   '+marker)+'\nwindow.readFiles=readFiles'})
  })
  await page.goto('http://127.0.0.1/')
  async function recognize(inputs,language){
   const result=page.evaluate(async inputs=>{
    window.baseline={}
    const pages=await window.readFiles(inputs.map(([name,data,type='image/png'])=>
     new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],name,{type})))
    const duidu=Object.fromEntries(pages.map(p=>[p.name,p.rows.map(r=>[r.text,r.box])]))
    return {duidu,tesseract:window.baseline}
   },inputs)
   await page.locator('#ocrLanguage').selectOption(language)
   await page.locator('#ocrSetup [value=start]').click()
   return result
  }
  await run(page,recognize)
 }finally{await browser.close()}
}
module.exports={withImporter}
if(require.main===module)withImporter(async (page,recognize)=>{
  const inputs=readdirSync(join(__dirname,'pages')).filter(name=>name.endsWith('.png'))
   .map(name=>[name.slice(0,-4),readFileSync(join(__dirname,'pages',name)).toString('base64')])
  const result=await recognize(inputs,'chi_sim+eng')
  for(const [key,rows] of Object.entries(result)){
   console.log(key,Object.keys(rows).length)
   writeFileSync(join(__dirname,key+'.json'),JSON.stringify(rows,null,2)+'\n')
  }
}).catch(e=>{console.error(e);process.exitCode=1})
