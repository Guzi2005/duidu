// Only published data. Keep Wiki scripts in a clean, isolated browser.
import {createRequire} from 'node:module'
import {writeFile} from 'node:fs/promises'
const {chromium}=createRequire(import.meta.url)(process.env.DUIDU_PLAYWRIGHT || 'playwright-core')
const browser=await chromium.launch()
try{
 const page=await browser.newPage()
 await page.goto('https://ww-wiki.fluorescentmice.fun/library-version.json',{timeout:60000})
 const data=await page.evaluate(async()=>{
  const {version}=await (await fetch('/library-version.json')).json()
  if(!/^library-[\w-]+$/.test(version))throw Error('unexpected Wiki version')
  const load=name=>import('/'+version+'/'+name+'.js')
  const [wiki,vocabulary,{wikiNames}]=await Promise.all(['authority','motif-vocabulary','authority-data'].map(load))
  const rows=[]
  for(const r of wiki.mappedRows){
   const exact=r.refs.filter(z=>z.status==='verified'&&z.relation==='exact')
   const wd=exact.find(z=>z.system==='Wikidata')
   if(!r.name||!r.href?.startsWith('#/')||!r.id&&!wd)continue
   const aliases=[]
   if(!r.subject&&wd){
    const meta=wikiNames[wd.value]
    if(meta?.version===wd.edition)aliases.push(...Object.values(meta.names),...meta.aliases)
   }
   if(r.kind==='纹样'){
    const term=vocabulary.terms.find(t=>t.zh===r.name)
    if(term)aliases.push(...vocabulary.names(term.key))
   }
   const id=r.id||'Wikidata:'+wd.value
   rows.push({id,name:r.name,kind:r.kind,href:r.href,aliases:[...new Set(aliases.filter(a=>typeof a==='string'&&a.trim()&&a!==r.name))]})
  }
  return {version,rows}
 })
 if(!data.rows.some(t=>t.aliases.includes('ねじ梅'))||new Set(data.rows.map(t=>t.id)).size!==data.rows.length)throw Error('Incomplete or ambiguous Wiki records')
 console.log(data.version,data.rows.length)
 await writeFile(new URL('../static/wiki-terms.json',import.meta.url),JSON.stringify(data)+'\n')
}finally{await browser.close()}
