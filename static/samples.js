const get=s=>document.querySelector(s)
const rows=await fetch('/samples/rows.json').then(r=>{
 if(!r.ok)throw Error('样页加载失败')
 return r.json()
}).catch(e=>{get('h1').textContent='样页加载失败，请刷新重试';throw e})
for(const [key,{title,scan}] of Object.entries(rows)){
 const a=document.createElement('a')
 a.href='#'+key
 a.textContent=title
 get(scan?'#scans':'#typeset').append(a)
}

// Trace the same unit-cost edit distance as benchmark/score.py back to both texts.
function compare(reference,result){
 const [a,b]=[reference,result].map(s=>Array.from(s.replace(/\s/g,'')))
 let i=a.length,j=b.length
 const d=Array.from({length:i+1},(_,x)=>Array.from({length:j+1},(_,y)=>x+y))
 for(let x=1;x<=i;x++)for(let y=1;y<=j;y++){
  d[x][y]=Math.min(d[x-1][y]+1,d[x][y-1]+1,d[x-1][y-1]+Number(a[x-1]!==b[y-1]))
 }
 get('#stats').textContent='原文 '+i+' 字　编辑 '+d[i][j]+' 次　准确率 '+((1-d[i][j]/i)*100).toFixed(2)+'%'
 const left=new Set(),right=new Set()
 while(i||j){
  if(i&&j&&a[i-1]===b[j-1]){i--;j--}
  else if(i&&j&&d[i][j]===1+d[i-1][j-1]){left.add(--i);right.add(--j)}
  else if(i&&d[i][j]===1+d[i-1][j])left.add(--i)
  else right.add(--j)
 }
 function paint(target,text,marks){
  let n=0
  target.replaceChildren()
  for(const c of text){
   if(/\s/.test(c)||!marks.has(n++))target.append(c)
   else{
    const mark=document.createElement('mark')
    mark.textContent=c
    target.append(mark)
   }
  }
 }
 paint(get('#ref'),reference,left)
 paint(get('#output'),result,right)
}
function show(){
 const [id,mode]=location.hash.slice(1).split('/')
 const key=Object.hasOwn(rows,id)?id:'ja12'
 const {title,lang,reference,scan}=rows[key]
 const full=Boolean(scan&&mode==='page')
 const outputs=full?scan.outputs:rows[key].outputs
 get('#scope').hidden=get('#origin').hidden=!scan
 get('details').hidden=get('#legend').hidden=full
 get('#kind').textContent=scan?(full?'整张书影':scan.holdout?'留出选段':'计分选段'):'测试原页'
 get('#scope').textContent=full?'回到选段':'看整页初稿'
 get('#scope').href='#'+key+(full?'':'/page')
 if(scan){
  get('#origin a').textContent=scan.title+' · 扫描序号 '+scan.scan+' ↗'
  get('#origin a').href='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(scan.book)+'?page='+scan.scan
 }
 for(const link of document.querySelectorAll('nav a')){
  if(link.hash==='#'+key)link.setAttribute('aria-current','page')
  else link.removeAttribute('aria-current')
 }
 get('h1').textContent=scan?title+' 页'+(lang==='ja'?' · 右页竖排':''):title+(key==='ja-vertical'?' · 从右向左':'')
 get('#paper').alt=title+'测试原图，点击放大'
 get('#save').textContent=full?'下载 JPG':'下载 PNG'
 get('#paper').src=get('#zoom').href=get('#save').href='/samples/'+key+(full?'.jpg':'.png')
 get('#output').lang=get('#ref').lang=lang
 const select=get('select')
 const before=select.value
 select.replaceChildren(...Object.keys(outputs).map(name=>new Option(name,name)))
 if(Object.hasOwn(outputs,before))select.value=before
 select.onchange=()=>{
  const text=outputs[select.value].join('\n')
  if(!full)return compare(reference.join('\n'),text)
  get('#stats').textContent='整张书影独立识别，未逐字校核，不计分。'
  get('#output').textContent=text
 }
 select.onchange()
 get('article').hidden=false
}
addEventListener('hashchange',show)
show()
