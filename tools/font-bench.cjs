// npm install --no-save --package-lock=false playwright-core, then run against wrangler dev with full Git history.
const {chromium}=require('playwright-core')
;(async()=>{
const browser=await chromium.launch({channel:process.env.BROWSER || 'msedge',headless:true})
try{
const p=await browser.newPage({viewport:{width:1300,height:840}})
p.on('pageerror',e=>console.log('ERROR',e.message))
p.on('response',r=>{if(r.status()>=400)console.log(r.url(),r.status())})
await p.goto(new URL('/identify',process.argv[2] || 'http://127.0.0.1:8787').href)
const old=require('node:child_process').execFileSync('git',['show','9cf2398:static/match.js'],{encoding:'utf8'}).replaceAll('export ','')
await p.addScriptTag({content:'(()=>{'+old+';window.before={rank,fonts}})()'})
console.log(JSON.stringify(await p.evaluate(async()=>{
 const {rank,fonts}=await import('/match.js'),{segment}=await import('/glyphs.js')
 const cases=['song','kai','fang','hei','old','zhong','li','biao','sc','tc','jp','press']
 const stats=[],errors=[]
 for(const [style,size,x,y,blur,bg='#faf8f3',ink='#252526'] of [['tight',46,0,0,0],['margin',46,63,30,0],['blur',42,32,13,1],['small',19,21,10,.45],['dark',20,6,2,0,'#1c1c1c','#ddd'],['colour',20,6,2,0,'#ae3131','#008900'],['faint',20,6,2,0,'#444','#666']]){
 let prior=0,now=0,expanded=0,n=0
 for(const id of cases){
 const name=fonts.find(f=>f[0]===id)[2]
 const text=id==='jp'?'日本語明朝文字':id==='tc'?'臺灣報刊圖錄':'这是什么字'
 const family=size+'px "'+name+'"'
 if(!await (await import('/match.js')).load(fonts.find(f=>f[0]===id),text))continue
 const c=document.createElement('canvas');c.width=text.length*size+x+Math.round(x*.4);c.height=size+2*y
 const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height)
 g.fillStyle=ink;g.font=family;g.filter='blur('+blur+'px)';g.fillText(text,x,y+size*.85)
 const im=new Image();im.src=c.toDataURL();await im.decode()
 const w=c.width/text.length,boxes=Array.from(text,(_,i)=>[i*w,0,(i+1)*w,c.height])
 const a=[],b=[]
 await before.rank({image:im,text,boxes},(key,s)=>a.push([key,s]))
 await rank({image:im,text,boxes:segment(im,text)},(key,s)=>b.push([key,s]))
 const best=arr=>arr.sort((a,b)=>b[1]-a[1])[0]||[]
 const prev=best(a)[0],next=best(b)[0],base=best(b.filter(row=>before.fonts.some(f=>f[0]===row[0])))[0]
 if(style==='margin'&&id==='song'){window.demo=c.toDataURL();stats.push([a.slice(0,2),b.slice(0,2)])}
 n++;prior+=prev===id;now+=base===id;expanded+=next===id
 if(next!==id)errors.push([style,id,next])
 }
 stats.push({style,n,prior,now,expanded})
 }
 return {stats,errors}
})))
}finally{await browser.close()}
})()
