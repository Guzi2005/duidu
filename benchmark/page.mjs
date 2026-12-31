import {createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const {chromium}=createRequire(import.meta.url)(process.env.DUIDU_PLAYWRIGHT||'playwright-core')
const samples=JSON.parse(readFileSync(new URL('press-samples.json',import.meta.url)))
const browser=await chromium.launch({channel:process.env.BROWSER||'msedge'})
try{
 const page=await browser.newPage()
 await page.route('**/*',route=>{
  const {origin,pathname}=new URL(route.request().url())
  if(origin!=='http://127.0.0.1')return route.abort()
  if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'})
  if(!/^\/[a-z-]+\.mjs$/.test(pathname)&&pathname!=='/papers/sh11-native.webp')return route.abort()
  const path=fileURLToPath(new URL('../static'+pathname,import.meta.url))
  return route.fulfill({path,contentType:path.endsWith('webp')?'image/webp':'text/javascript'})
 })
 await page.goto('http://127.0.0.1/')
 const result=await page.evaluate(async ({page,pool})=>{
  const {pageId}=await import('/ink-record.mjs')
  const {paperLayout}=await import('/paper-layout.mjs')
  const {prepareRepairs,localPlans,inlayCanvas}=await import('/inlay.mjs')
  const src=await (await fetch('/papers/sh11-native.webp')).blob()
  if(await pageId(src)!==page)throw Error('Scan mismatch')
  const img=await createImageBitmap(src),{width,height}=img
  const press={regions:paperLayout('sh11',width,height)}
  const review={approved:new Set(pool.map(s=>s.id)),repairs:{baseline:true},keep:new Set(),singleOnly:new Set()}
  const items=[],out=[]
  for(const s of pool)items[s.id]=out[s.id]=s
  const before=inlayCanvas(img,new Map()).getContext('2d').getImageData(0,0,width,height).data
  const gray=new Uint8Array(width*height)
  for(let i=0;i<gray.length;i++)gray[i]=before[4*i]
  const model={img,scan:{width,height,gray},press,items,out,review}
  await prepareRepairs(model)
  const plans=localPlans(model)
  const after=inlayCanvas(img,plans).getContext('2d').getImageData(0,0,width,height).data
  const mask=new Uint8Array(width*height)
  const counts={original:0,single:0,fused:0}
  for(const {box:[x,y,r,b],mode} of plans.values()){
   counts[mode]++
   if(mode!=='original')for(let j=y;j<b;j++)mask.fill(1,j*width+x,j*width+r)
  }
  let changed=0,outside=0
  for(let i=0;i<mask.length;i++){
   const k=4*i
   if(before[k]===after[k]&&before[k+1]===after[k+1]&&before[k+2]===after[k+2]&&before[k+3]===after[k+3])continue
   changed++
   if(!mask[i])outside++
  }
  return {width,height,counts,changed,outside,plans:[...plans.values()].map(({id,mode,reason})=>({id,mode,reason}))}
 },samples)
 const {plans,...stats}=result
 console.log(stats)
 if(stats.outside||!stats.changed||plans.length!==samples.pool.length)throw Error('Unexpected repair footprint')
 writeFileSync(new URL('page-result.json',import.meta.url),JSON.stringify(result)+'\n')
}finally{await browser.close()}
