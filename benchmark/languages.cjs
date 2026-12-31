// Exercise the real document importer and the press column recognizer on identical pixels.
const {withImporter}=require('./web.cjs')
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs')
const path=require('node:path')
const dir=path.join(__dirname,'languages')
const reference={
 pol:[
  'Łódź i Gdańsk',
  'W środę pociąg ruszył z Łodzi o ósmej.',
  'Przy wejściu do biblioteki leżała książka.',
  'Na żółtej okładce ktoś zapisał datę.',
  'Czy możesz odczytać źle widoczny podpis?',
  'Wrócę tu jesienią, żeby porównać oba wydania.'
 ],
 lit:[
  'Vilnius ir Klaipėda',
  'Šį rytą į miestą atvyko traukinys.',
  'Prie upės auga senas ąžuolas.',
  'Bibliotekoje radau mažą užrašų knygelę.',
  'Pirmame puslapyje pažymėta birželio 3 diena.',
  'Rytoj grįšiu į skaityklą ir patikrinsiu datą.'
 ],
 lav:[
  'Rīga un Liepāja',
  'Šorīt bibliotēkā atradu vecu grāmatu.',
  'Uz vāka bija rakstīts ģimenes vārds.',
  'Pirmajā lappusē redzama neliela piezīme.',
  'Viņš lūdza pārbaudīt arī nākamo rindiņu.',
  'Ceļš gar ķieģeļu māju ved uz dzelzceļa staciju.'
 ]
}
mkdirSync(dir,{recursive:true})
withImporter(async (page,recognize)=>{
 const results={}
 await page.addStyleTag({url:'/fonts.css'})
 for(const [lang,lines] of Object.entries(reference)){
  const file=path.join(dir,lang+'.png')
  if(process.argv.includes('--render')){
   const png=await page.evaluate(async lines=>{
    const canvas=document.createElement('canvas')
    canvas.width=1050;canvas.height=410
    const g=canvas.getContext('2d')
    g.fillStyle='#faf9f6';g.fillRect(0,0,canvas.width,canvas.height)
    g.fillStyle='#20201e'
    g.font='32px "Noto Serif"'
    await document.fonts.load(g.font,lines.join(''))
    lines.forEach((line,i)=>{
     if(g.measureText(line).width>970)throw Error('Line too wide')
     g.fillText(line,40,63+57*i)
    })
    return canvas.toDataURL().split(',')[1]
   },lines)
   writeFileSync(file,Buffer.from(png,'base64'))
  }
  const png=readFileSync(file).toString('base64')
  const read=async code=>(await recognize([[lang,png]],code)).duidu[lang].map(r=>r[0])
  const documentRows=await read(lang)
  const english=await read('eng')
  const press=await page.evaluate(async ({lang,png})=>{
   const {recognize}=await import('/press-ocr.js')
   const img=new Image()
   img.src='data:image/png;base64,'+png
   await img.decode()
   const [column]=await recognize(img,[{kind:'column',dir:'h',box:[0,0,img.width,img.height]}],lang,()=>{})
   return column.rows.map(r=>r.text)
  },{lang,png})
  results[lang]={reference:lines,document:documentRows,english,press}
  console.log(lang,documentRows.length,press.length)
 }
 writeFileSync(path.join(dir,'results.json'),JSON.stringify(results,null,2)+'\n')
}).catch(e=>{console.error(e);process.exitCode=1})
