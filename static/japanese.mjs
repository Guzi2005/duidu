// Japanese OCR alternatives. Neither the character table nor a
// second threshold applied to the same picture is an independent OCR vote.
const jpVariants=new Map()
for(const pair of `
亜亞 悪惡 圧壓 囲圍 為爲 医醫 壱壹 稲稻 飲飮 隠隱 営營 栄榮 衛衞 駅驛 円圓 縁緣 艶艷 塩鹽
応應 桜櫻 奥奧 横橫 温溫 穏穩 仮假 価價 画畫 会會 壊壞 懐懷 絵繪 概槪 拡擴 学學 岳嶽
楽樂 渇渴 巻卷 陥陷 勧勸 関關 観觀 顔顏 帰歸 気氣 亀龜 旧舊 拠據 挙擧 峡峽 挟挾 狭狹 郷鄕
暁曉 区區 駆驅 勲勳 径徑 恵惠 掲揭 渓溪 経經 継繼 茎莖 県縣 険險 検檢 権權 顕顯 験驗 厳嚴
広廣 効效 恒恆 鉱鑛 号號 国國 黒黑 済濟 斎齋 剤劑 雑雜 参參 惨慘 桟棧 蚕蠶 残殘 糸絲
歯齒 児兒 辞辭 湿濕 実實 舎舍 写寫 釈釋 寿壽 収收 従從 渋澁 獣獸 縦縱 処處 叙敍 将將 焼燒
乗乘 畳疊 穣穰 触觸 図圖 粋粹 酔醉 随隨 髄髓 数數 枢樞 瀬瀨 声聲 静靜 斉齊 摂攝 専專 浅淺 戦戰
践踐 銭錢 潜潛 曽曾 双雙 壮壯 捜搜 挿插 巣巢 総總 装裝 増增 蔵藏 属屬 続續 堕墮
体體 対對 帯帶 台臺 滝瀧 択擇 沢澤 単單 断斷 団團 遅遲 昼晝 虫蟲 鋳鑄 庁廳 聴聽 鎮鎭 逓遞 鉄鐵
転轉 点點 伝傳 灯燈 当當 党黨 盗盜 徳德 独獨 読讀 届屆 縄繩 弐貳 悩惱 脳腦 覇霸 廃廢 拝拜
売賣 発發 髪髮 抜拔 秘祕 浜濱 払拂 仏佛 並竝 変變 辺邊 宝寶 没沒 万萬 満滿 黙默 弥彌 薬藥
訳譯 予豫 余餘 与與 誉譽 揺搖 様樣 謡謠 来來 頼賴 乱亂 覧覽 竜龍 両兩 猟獵 礼禮 霊靈
齢齡 恋戀 炉爐 楼樓 湾灣 高髙 崎﨑 吉\u{20bb7} 神神 梅梅 福福 緒緖 晴晴 黄黃 青靑 緑綠 涼凉
`.trim().split(/\s+/)){
 const [modern,original]=Array.from(pair)
 if(modern!==original){jpVariants.set(modern,original);jpVariants.set(original,modern)}
}
const kanaPairs={い:'ゐ',え:'ゑ',イ:'ヰ',エ:'ヱ','ゐ':'い','ゑ':'え','ヰ':'イ','ヱ':'エ'}
// Unicode 17.0 NamesList, U+1B002..U+1B11E in code point order.
// A graph may carry more than one reading. Keep the record reversible.
const historic='安あ 愛あ 阿あ 惡あを 以い 伊い 意い 移い 宇う 宇う 憂う 有う 雲う 盈え 縁え 衣え 衣え 要え 於お 於お 隱お 佳か 加か 可か 可か 嘉か 我か 歟か 賀か 閑か 香か 駕か 家かけ 喜き 幾き 幾き 支き 木き 祈き 貴き 起き 久く 久く 九く 供く 倶く 具く 求く 介け 介け 希け 氣け 計け 遣け 古こ 故こ 許こ 期こき 乍さ 佐さ 佐さ 左さ 差さ 散さ 斜さ 沙さ 之し 之し 事し 四し 志し 新し 受す 壽す 數す 數す 春す 春す 須す 須す 世せ 世せ 世せ 勢せ 聲せ 所そ 所そ 曾そ 曾そ 楚そ 蘇そ 處そ 堂た 多た 多た 當た 千ち 地ち 智ち 知ち 知ち 致ち 遲ち 川つ 川つ 津つ 都つ 徒つと 亭て 低て 傳て 天て 天て 天て 帝て 弖て 轉て 土と 度と 東と 登と 登と 砥と 等とら 南な 名な 奈な 奈な 奈な 菜な 那な 那な 難な 丹に 二に 仁に 兒に 爾に 爾に 耳に 而にて 努ぬ 奴ぬ 怒ぬ 年ね 年ね 年ね 根ね 熱ね 禰ね 子ねこ 乃の 濃の 能の 能の 農の 八は 半は 婆は 波は 盤は 盤は 破は 者は 者は 葉は 頗は 悲ひ 日ひ 比ひ 避ひ 非ひ 飛ひ 飛ひ 不ふ 婦ふ 布ふ 倍へ 弊へ 弊へ 遍へ 邊へ 邊へ 部へ 保ほ 保ほ 報ほ 奉ほ 寶ほ 本ほ 本ほ 豐ほ 万ま 末ま 末ま 滿ま 滿ま 萬ま 麻ま 三み 微み 美み 美み 美み 見み 身み 武む 無む 牟む 舞む 免め 面め 馬めま 母も 毛も 毛も 毛も 茂も 裳も 也や 也や 屋や 耶や 耶や 夜やよ 游ゆ 由ゆ 由ゆ 遊ゆ 代よ 余よ 與よ 與よ 與よ 餘よ 羅ら 良ら 良ら 良ら 利り 利り 李り 梨り 理り 里り 離り 流る 留る 留る 留る 累る 類る 禮れ 禮れ 連れ 麗れ 呂ろ 呂ろ 婁ろ 樓ろ 路ろ 露ろ 倭わ 和わ 和わ 王わ 王わ 井ゐ 井ゐ 居ゐ 爲ゐ 遺ゐ 惠ゑ 衞ゑ 衞ゑ 衞ゑ 乎を 乎を 尾を 緒を 越を 遠を 遠を 无んむも 无んむも'.split(' ').map((item,i)=>({
 glyph:String.fromCodePoint(0x1b002+i),source:item[0],kana:item.slice(1)
}))
function historicEntry(glyph){return historic[glyph.codePointAt(0)-0x1b002]}
export function japaneseForms(glyph){
 const sounds=historicEntry(glyph)?.kana||glyph
 return historic.filter(item=>Array.from(sounds).some(c=>item.kana.includes(c)))
}
export function japaneseAlternates(glyph){
 if(isJapaneseMark(glyph))return japaneseMarkChoices(glyph)
 const entry=historicEntry(glyph)
 if(entry)return Array.from(entry.kana)
 const other=jpVariants.get(glyph)||kanaPairs[glyph]
 return other?[other]:[]
}
export function jpReviewTargets(rows){
 const found=[]
 rows.forEach((r,row)=>{
  const letters=Array.from(r.value??r.text)
  letters.forEach((c,at)=>{
   if(historicEntry(c)||isJapaneseMark(c)||jpVariants.has(c)||/\p{Script=Han}/u.test(c)||'いえイエゐゑヰヱゝゞヽヾ□'.includes(c))
    found.push({row,at,glyph:c,context:letters.slice(Math.max(0,at-2),at+3).join('')})
  })
 })
 return found
}
const jpLoads=new Map()
function cached(name,load){
 if(!jpLoads.has(name))jpLoads.set(name,load().catch(e=>{jpLoads.delete(name);throw e}))
 return jpLoads.get(name)
}
async function localBytes(file){
 if(location.protocol!=='file:'){
  const response=await fetch('./japanese/'+file)
  if(!response.ok)throw Error('日文字库未能加载，稍后可重试。')
  return new Uint8Array(await response.arrayBuffer())
 }
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='japanese/'+file+'.js'
  script.onload=()=>{
   try{
    const binary=atob(script.dataset.bytes)
    const raw=new Uint8Array(binary.length)
    for(let i=0;i<raw.length;i++)raw[i]=binary.charCodeAt(i)
    resolve(raw)
   }catch(e){reject(e)}finally{script.remove()}
  }
  script.onerror=()=>{script.remove();reject(Error('缺少离线日文字库，请重新生成本机校勘页。'))}
  document.head.append(script)
 })
}
function runtime(){
 return cached('runtime',async()=>{
  const files=['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm']
  const [loader,helper,wasm]=await Promise.all(files.map(localBytes))
  const blob=bytes=>URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}))
  const moduleURL=blob(loader),helperURL=blob(helper)
  try{
   const ort=await import(moduleURL)
   ort.env.wasm.numThreads=1
   const wasmURL=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}))
   ort.env.wasm.wasmPaths={mjs:helperURL,wasm:wasmURL}
   return ort
  }finally{URL.revokeObjectURL(moduleURL)}
 })
}
async function getClassifier(mode){
 const name=mode==='kuzu'?'kana49':'hand'
 return cached(name,async()=>{
  const [ort,model,json]=await Promise.all([runtime(),localBytes(name+'.onnx'),localBytes(name+'.json')])
  const labels=JSON.parse(new TextDecoder().decode(json))
  if(labels.length!==(name==='hand'?6541:49))throw Error('模型与字表不匹配。')
  const session=await ort.InferenceSession.create(model,{executionProviders:['wasm']})
  return {ort,session,labels}
 })
}
export function jpRank(logits,labels,count=8){
 let best=-Infinity
 for(const score of logits)best=Math.max(best,score)
 let sum=0
 for(const score of logits)sum+=Math.exp(score-best)
 const indices=Array.from(logits.keys()).sort((a,b)=>logits[b]-logits[a]).slice(0,count)
 const guesses=indices.filter(i=>labels[i]!=='REJECT').map(i=>({glyph:labels[i],score:Math.exp(logits[i]-best)/sum}))
 return {guesses,reject:labels[indices[0]]==='REJECT'||!(guesses[0]?.score>=.5)}
}
function grayRaster(image,box){
 const [l,t,r,b]=box,w=r-l,h=b-t
 if(w<=0||h<=0||w*h>40000000)throw Error('请缩小识别范围。')
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 const ctx=c.getContext('2d',{willReadFrequently:true})
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(image,l,t,w,h,0,0,w,h)
 const values=ctx.getImageData(0,0,w,h).data
 const data=new Uint8Array(w*h)
 for(let i=0;i<data.length;i++)data[i]=(values[4*i]*3+values[4*i+1]*6+values[4*i+2])/10
 return {data,w,h}
}
function levels({data}){
 const histogram=new Uint32Array(256)
 for(const v of data)histogram[v]++
 let total=0,dark=0,paper=255
 for(let i=0;i<256;i++){
  total+=histogram[i]
  if(total<=data.length*.02)dark=i+1
  if(total>=data.length*.9){paper=i;break}
 }
 if(paper-dark<24)dark=histogram.findIndex(n=>n>0)
 return [dark,paper]
}
// Crop ink and preserve aspect. KanjiDNN expects a black background with
// white ink. The K49 samples use 28px squares and continuous ink levels.
export function jpTensor(raster,kuzu=false,fraction=.53,fill=.8){
 const {data,w,h}=raster,[dark,paper]=levels(raster)
 if(paper-dark<24)return null
 const limit=dark+fraction*(paper-dark)
 let l=w,t=h,r=-1,b=-1
 for(let i=0;i<data.length;i++)if(data[i]<limit){
  const x=i%w,y=Math.floor(i/w)
  l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
 }
 if(l>r||t>b||Math.max(b-t,r-l)<2)return null
 const side=kuzu?28:64,sw=r-l+1,sh=b-t+1,scale=side*fill/Math.max(sw,sh)
 const cols=Math.max(1,Math.round(sw*scale)),rows=Math.max(1,Math.round(sh*scale))
 const left=Math.floor((side-cols)/2),top=Math.floor((side-rows)/2),out=new Float32Array(side*side)
 const ink=(x,y)=>{
  const value=data[(t+y)*w+l+x]
  return kuzu?Math.min(1,Math.max(0,(paper-value)/(paper-dark))):Number(value<limit)
 }
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const x=Math.min(sw-1,Math.max(0,(i+.5)*sw/cols-.5)),y=Math.min(sh-1,Math.max(0,(j+.5)*sh/rows-.5))
  const u=Math.floor(x),v=Math.floor(y),a=Math.min(u+1,sw-1),b=Math.min(v+1,sh-1)
  const dx=x-u,dy=y-v
  out[(j+top)*side+i+left]=(1-dy)*((1-dx)*ink(u,v)+dx*ink(a,v))+dy*((1-dx)*ink(u,b)+dx*ink(a,b))
 }
 return out
}
async function infer(mode,tensors){
 const {ort,session,labels}=await getClassifier(mode),side=mode==='kuzu'?28:64
 const data=new Float32Array(side*side*tensors.length)
 tensors.forEach((tensor,i)=>data.set(tensor,i*side*side))
 const input=new ort.Tensor('float32',data,[tensors.length,1,side,side])
 const result=await session.run({image:input})
 const logits=result.logits.data
 return {labels,logits}
}
export async function japaneseGlyph(image,box,mode='hand'){
 const raster=grayRaster(image,box),kuzu=mode==='kuzu'
 const params=kuzu?[[.45,.92],[.54,.98],[.55,.85]]:[[.44,.78],[.57,.78],[.64,.78],[.44,.69],[.57,.69],[.64,.69],[.44,.84],[.57,.84],[.64,.84]]
 const tensors=params.map(([threshold,fill])=>jpTensor(raster,kuzu,threshold,fill)).filter(Boolean)
 if(!tensors.length)return {guesses:[],reject:true}
 const {labels,logits}=await infer(mode,tensors),combined=new Float32Array(labels.length)
 for(let i=0;i<logits.length;i++)combined[i%labels.length]+=logits[i]/tensors.length
 return jpRank(combined,labels)
}

// Group ink in reading order. Only cut along a plausible gap. A connected
// cursive run is left for manual boxing instead of guessing a fixed grid.
function inkRuns(projection,minInk,gap){
 const runs=[]
 for(let i=0;i<projection.length;i++)if(projection[i]>=minInk){
  const previous=runs.at(-1)
  if(previous&&i-previous[1]<=gap)previous[1]=i+1
  else runs.push([i,i+1])
 }
 return runs
}
export function japaneseGrid(raster,vertical=false){
 const {data,w,h}=raster,[dark,paper]=levels(raster)
 if(paper-dark<24)return []
 const limit=dark+.56*(paper-dark)
 const height=vertical?w:h,width=vertical?h:w
 const idx=(i,j)=>vertical?i*w+j:j*w+i
 const proj=new Uint32Array(height)
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[idx(x,y)]<limit)proj[y]++
 const big=inkRuns(proj,Math.max(1,Math.floor(width*.001)),Math.max(1,Math.round(Math.min(height,width)*.007)))
 const maxHeight=Math.max(0,...big.map(([a,b])=>b-a))
 if(maxHeight<3)return []
 const lines=inkRuns(proj,Math.max(1,Math.floor(width*.001)),Math.max(2,Math.floor(maxHeight*.21)))
 if(vertical)lines.reverse()
 const out=[]
 for(const [t,b] of lines){
  if(b-t<Math.max(3,maxHeight*.18))continue
  const profile=new Uint32Array(width)
  for(let y=t;y<b;y++)for(let x=0;x<width;x++)if(data[idx(x,y)]<limit)profile[x]++
  const chars=inkRuns(profile,1,Math.max(1,Math.floor((b-t)*.13)))
  // A kana may have two distant strokes (い, は, に). Merge only
  // narrow fragments that fit within one line height, nearest first.
  const size=b-t
  const gaps=chars.slice(1).map(([l],i)=>[l-chars[i][1],i]).sort((a,b)=>a[0]-b[0])
  const merged=chars.slice()
  for(const [gap,i] of gaps){
   if(gap>size*.48)break
   const left=merged[i],right=merged[i+1]
   if(right[1]-left[0]>size*1.04||Math.min(left[1]-left[0],right[1]-right[0])>size*.39)continue
   const end=right[1]
   for(let j=i+1;merged[j]===right;j++)merged[j]=left
   left[1]=end
  }
  const cells=[]
  for(const [l,r] of new Set(merged)){
   if(r-l<2)continue
   let top=b,bottom=t
   for(let y=t;y<b;y++)for(let x=l;x<r;x++)if(data[idx(x,y)]<limit){
    top=Math.min(top,y);bottom=Math.max(bottom,y+1)
   }
   cells.push(vertical?[top,l,bottom,r]:[l,top,r,bottom])
  }
  if(cells.length)out.push(cells)
 }
 return out
}
export async function japaneseManuscript(image,vertical=false,mode='hand',onProgress=()=>{}){
 const width=image.naturalWidth||image.width,height=image.naturalHeight||image.height
 const grid=japaneseGrid(grayRaster(image,[0,0,width,height]),vertical)
 const cells=grid.flat()
 const kuzu=mode==='kuzu',engine=kuzu?'古籍假名':'日文手写'
 if(cells.length>5000)throw Error('字框过多，请按栏分区识别。')
 const readings=[]
 for(let start=0;start<cells.length;start+=32){
  onProgress(start,cells.length)
  const chunk=cells.slice(start,start+32)
  const tensors=chunk.map(box=>jpTensor(grayRaster(image,box),kuzu,.55,kuzu ? .93 : .79))
  const valid=tensors.filter(Boolean)
  const {labels,logits}=valid.length?await infer(mode,valid):{}
  let k=0
  for(let i=0;i<chunk.length;i++){
   const [l,t,r,b]=chunk[i],joined=vertical?b-t>1.95*(r-l):r-l>1.95*(b-t)
   if(!tensors[i]){readings.push({glyph:'□',level:3});continue}
   const scores=logits.subarray(k*labels.length,++k*labels.length)
   const {guesses,reject}=jpRank(scores,labels,3)
   readings.push({glyph:reject||joined?'□':guesses[0].glyph,level:reject||joined?3:guesses[0].score<.88?2:1})
  }
 }
 let n=0
 const rows=grid.map(cells=>{
  const line=readings.slice(n,n+=cells.length),text=line.map(s=>s.glyph).join('')
  const box=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...cells.map(c=>c[i])))
  return {text,box,cells,variants:{[engine]:text},heat:line.map(s=>s.level)}
 })
 if(!kuzu&&rows.length)await readJapaneseSymbols(image,rows,vertical,true)
 return rows
}

export function openJapaneseDesk({saveBox,rows,index,at,image,bounds,pick,change,reading,notify,kuzu=false}){
 if(document.getElementById('jpDesk'))return
 const dialog=document.createElement('dialog')
 dialog.id='jpDesk'
 dialog.setAttribute('aria-label','日文字形校勘')
 dialog.innerHTML=`<style>
 #jpDesk{width:min(645px,96vw);max-height:94dvh;background:#faf9f5;padding:18px 21px;line-height:1.5}
 #jpDesk .jpFlex{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;margin-bottom:9px}
 #jpDesk select,#jpDesk input{max-width:100%;min-width:0;font:inherit;background:transparent;border:0;border-bottom:1px solid #aaa;padding:4px;color:inherit}
 #jpDesk select{flex:1 1 145px;text-overflow:ellipsis}
 #jpDesk canvas{display:block;width:min(100%,224px);height:auto;cursor:crosshair;touch-action:none;margin:auto}
 #jpDesk .jpView{display:grid;grid-template-columns:40% 1fr;gap:17px;margin:14px 0}
 #jpDesk small{font-size:13px;color:#595550;display:block}
 #jpDesk [data-j=letters]{display:flex;overflow:auto;gap:0;padding:0 0 5px}
 #jpDesk button[lang=ja]{font:22px/1.25 DuiduKana,"Yu Mincho","Noto Serif CJK JP",serif;padding:4px 6px;flex:none}
 #jpDesk .jpCandidates{display:flex;flex-wrap:wrap;min-height:36px;margin:4px 0 7px}
 #jpDesk [data-j=guesses],#jpDesk [data-j=similar]{height:44px;flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;scrollbar-width:thin}
 #jpDesk [data-j=other]{flex-wrap:wrap}
 #jpDesk [aria-current=true],#jpDesk button[lang=ja]:hover{background:#076c6c;color:white}
 #jpDesk [data-j=status]{min-height:2.8em;overflow-wrap:anywhere}
 #jpDesk [data-j=forms] button[lang=ja]{font:36px/1.4 DuiduKana,serif;flex-direction:column;min-width:50px;gap:1px}
 #jpDesk [data-j=forms] button small{font:13px/1.5 var(--serif);color:inherit}
 #jpDesk [data-j=manual]{width:5em}
 #jpDesk [data-j=original]{overflow-wrap:anywhere}
 @media(max-width:500px){#jpDesk{padding:11px}#jpDesk .jpView{grid-template-columns:1fr;gap:7px}#jpDesk canvas{width:155px}}
 </style>
 <div class="jpFlex"><b style="font-size:18px">日文字形</b><span style="flex:1"></span><button data-j="close">完成</button></div>
 <div class="jpFlex"><select data-j="rows" aria-label="切换行"></select><select data-j="review" aria-label="定位新旧字或疑字"></select><button data-j="scan" title="按字框检查本页新旧写法，不改稿">查本页</button></div>
 <small data-j="report" role="status"></small>
 <div data-j="letters"></div>
 <div class="jpView">
 <div><canvas width="420" height="420" data-j="canvas" aria-label="原图，可拖框选择单字"></canvas>
 <small style="margin-top:5px">拖框重选单字，可避开邻字或注音。</small>
 <button data-j="keepBox">保存字框</button><button data-j="reset">还原字框</button></div>
 <div>
 <div class="jpFlex"><select data-j="mode" aria-label="选择日文识别模型"><option value="hand">手写、旧字与假名</option><option value="mark">横排与全角标点</option><option value="vmark">竖排标点</option><option value="kuzu">古籍草写假名 · 49 类</option></select></div>
 <small data-j="status" role="status"></small>
 <div class="jpCandidates" data-j="guesses"></div>
 <small data-j="caption">日本汉字字形比对</small>
 <div class="jpCandidates" data-j="similar"></div>
 <small data-j="original"></small>
 <div class="jpFlex" style="margin:7px 0"><small>新旧写法参考</small><div data-j="other" style="display:flex"></div></div>
 <small>点字即采纳。参考写法不计入识别票数。</small>
 </div></div>
 <details data-j="historic"><summary style="cursor:pointer;margin-bottom:8px">变体假名 · 按读音查字形和字母</summary>
 <div class="jpFlex"><select data-j="sound" aria-label="假名读音"></select><small>下方为来源汉字。点大字采纳对应的变体。</small></div>
 <div data-j="forms" class="jpCandidates"></div>
 </details>
 <div class="jpFlex"><button data-j="prev">上一字</button><button data-j="next">下一字</button><span style="flex:1"></span>
 <input lang="ja" aria-label="另填一个字" data-j="manual" placeholder="手填一字"><button data-j="apply" class="solid">采纳</button></div>
 <small data-j="note" aria-live="polite"></small>`
 const el=name=>dialog.querySelector('[data-j="'+name+'"]')
 const line=el('rows'),jump=el('review'),mode=el('mode'),canvas=el('canvas'),ctx=canvas.getContext('2d')
 mode.value=kuzu?'kuzu':'hand'
 const sound=el('sound')
 for(const c of 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわゐゑをん')
  sound.add(new Option(c,c))
 function showForms(c){
  const reading=historicEntry(c)?.kana[0]||c
  if(!japaneseForms(reading).length)return
  sound.value=reading
  const forms=el('forms')
  forms.replaceChildren()
  for(const form of japaneseForms(reading)){
   const b=button(form.glyph,()=>apply(form.glyph))
   const caption=document.createElement('small')
   caption.textContent=form.source
   b.title='源自「'+form.source+'」　U+'+form.glyph.codePointAt(0).toString(16).toUpperCase()
   b.append(caption);forms.append(b)
  }
 }
 sound.onchange=()=>showForms(sound.value)
 const letters=i=>Array.from(rows[i].value)
 const positions=[]
 rows.forEach((r,i)=>{
  if(!r.value.trim())return
  line.add(new Option((i+1)+'　'+r.value,String(i)))
  letters(i).forEach((c,j)=>{if(c.trim())positions.push([i,j])})
 })
 if(!positions.length){notify('当前页还没有可核对的字。');return}
 let pos=positions.findIndex(([i,j])=>i===index&&j>=at)
 if(pos<0)pos=0
 let box,originalBox,view,drag,token=0
 const width=image.naturalWidth||image.width,height=image.naturalHeight||image.height
 const clamp=([l,t,r,b])=>[Math.max(0,Math.floor(l)),Math.max(0,Math.floor(t)),Math.min(width,Math.ceil(r)),Math.min(height,Math.ceil(b))]
 const flagged=new Map()
 function rebuild(){
  const list=jpReviewTargets(rows)
  jump.replaceChildren(new Option(flagged.size?'优先核对 '+flagged.size+' 处':'定位新旧字或疑字',''))
  const key=p=>p.row+','+p.at
  list.sort((a,b)=>Number(flagged.has(key(b)))-Number(flagged.has(key(a))))
  for(const p of list){
   const alt=flagged.get(key(p))
   jump.add(new Option((alt?'＊':'')+(p.row+1)+'　'+p.context+'　〔'+p.glyph+(alt?' / '+alt:'')+'〕',key(p)))
  }
 }
 function initialBox(row,j,boxes){
  const [l,t,r,b]=boxes[j]||row.box
  const unit=Math.max(1,Math.min(r-l,b-t)),pad=unit*.045,edge=unit*.09
  const vertical=row.box[3]-row.box[1]>row.box[2]-row.box[0]
  return clamp([l-(vertical?pad:j===0?edge:0),t-(vertical?j===0?edge:0:pad),
   r+(vertical?pad:j===boxes.length-1?edge:0),b+(vertical?j===boxes.length-1?edge:0:pad)])
 }
 let scanID=0
 el('scan').onclick=async()=>{
  const id=++scanID,report=el('report'),scan=el('scan')
  if(scan.textContent==='停止'){scan.textContent='查本页';report.textContent='已停止，保留已有提示。';return}
  const targets=jpReviewTargets(rows).filter(p=>!rows[p.row].checked?.has(p.at))
  const boxes=new Map()
  flagged.clear();rebuild()
  scan.textContent='停止'
  try{
   const [marks,kanji]=await Promise.all([loadVisual('marks'),loadVisual('kanji')])
   for(let start=0;start<targets.length;start+=16){
    if(id!==scanID||!dialog.open)return
    report.textContent='正在检查字形与标点　'+start+' / '+targets.length
    const work=[]
    for(const p of targets.slice(start,start+16)){
     const r=rows[p.row]
     if(!boxes.has(r))boxes.set(r,bounds(r))
     const roi=initialBox(r,p.at,boxes.get(r))
     const raster=grayRaster(image,roi)
     if(isJapaneseMark(p.glyph)){
      const vertical=r.box[3]-r.box[1]>r.box[2]-r.box[0]
      const guess=nearestGlyphs(marks,glyphSignature(raster),true,vertical,1)[0]
      if(guess?.score>=.8&&guess.glyph!==japaneseMark(p.glyph))flagged.set(p.row+','+p.at,guess.glyph)
      continue
     }
     const input=jpTensor(raster)
     if(input)work.push({p,input,raster})
    }
    if(!work.length){rebuild();continue}
    const {labels,logits}=await infer('hand',work.map(w=>w.input))
    if(id!==scanID||!dialog.open)return
    work.forEach(({p,raster},i)=>{
     const r=rows[p.row]
     if(r.checked?.has(p.at)||letters(p.row)[p.at]!==p.glyph)return
     const {guesses}=jpRank(logits.subarray(i*labels.length,(i+1)*labels.length),labels,3)
     // OCR can also read an old form as a completely unrelated kanji.
     // Only flag such a mismatch if the top result is a known pair.
     const top=guesses[0]
     const alt=guesses.find(g=>japaneseAlternates(p.glyph).includes(g.glyph)||p.glyph==='□')
      ||(top?.score>.55&&jpVariants.has(top.glyph)&&/\p{Script=Han}/u.test(p.glyph)?top:null)
     if(alt&&alt.score>.06&&guesses[0].glyph!==p.glyph)flagged.set(p.row+','+p.at,alt.glyph)
     if(top?.score<.45||p.glyph==='□'){
      const [first,next]=nearestGlyphs(kanji,glyphSignature(raster),false,false,2)
      if(first?.score>.86&&first.glyph!==p.glyph&&first.score-(next?.score||0)>.025)flagged.set(p.row+','+p.at,first.glyph)
     }
    })
    rebuild()
    await new Promise(r=>setTimeout(r,0))
   }
   if(id===scanID)report.textContent='已查 '+targets.length+' 处。标 ＊ 的字可从上方菜单逐个复核，未改稿。'
  }catch(e){if(id===scanID)report.textContent=e.message}
  finally{if(id===scanID)scan.textContent='查本页'}
 }
 function paint(){
  const [x,y,size]=view,k=canvas.width/size
  ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(image,x,y,size,size,0,0,canvas.width,canvas.height)
  ctx.lineWidth=3;ctx.strokeStyle='#00797b'
  ctx.strokeRect((box[0]-x)*k,(box[1]-y)*k,(box[2]-box[0])*k,(box[3]-box[1])*k)
 }
 function apply(c){
  if(Array.from(c).length!==1||!c.trim()){el('note').textContent='请填写一个字。';return}
  const [i,j]=positions[pos],a=letters(i),old=a[j]
  pick(i,j,false);a[j]=c;change(a.join(''),true)
  line.selectedOptions[0].textContent=(i+1)+'　'+rows[i].value
  flagged.delete(i+','+j);rebuild();display()
  el('note').textContent=(old===c?'已确认「'+c+'」':'已将「'+old+'」改为「'+c+'」')+'，关闭后可撤销。'
 }
 function button(c,fn){
  const b=document.createElement('button');b.lang='ja';b.textContent=c;b.onclick=fn;b.title='U+'+c.codePointAt(0).toString(16).toUpperCase()
  return b
 }
 function busy(){
  for(const container of [el('guesses'),el('similar')])container.inert=true
 }
 async function recognize(){
  const task=++token
  const status=el('status'),out=el('guesses'),similar=el('similar')
  const [i,j]=positions[pos],row=rows[i],mark=mode.value.endsWith('mark'),grass=mode.value==='kuzu'
  const vertical=mark?mode.value==='vmark':row.box[3]-row.box[1]>row.box[2]-row.box[0]
  busy();status.textContent='正在识别字形，首次使用会加载字库…'
  function offer(section,letters){
   section.replaceChildren(...letters.map(glyph=>button(glyph,()=>apply(glyph))))
   section.inert=false;section.scrollLeft=0
  }
  try{
   const [model,similarity]=await Promise.all([
    mark?null:japaneseGlyph(image,box,mode.value).catch(e=>({error:e.message,guesses:[]})),
    grass?null:visualJapanese(image,box,vertical,mark).catch(e=>({error:e.message,kanji:[],marks:[]}))
   ])
   if(task!==token||!dialog.open)return
   const guesses=mark?similarity.marks:model.guesses
   const candidates=guesses.map(g=>g.glyph)
   const variants=mark?Array.from(new Set(candidates.slice(0,4).flatMap(japaneseMarkChoices))).filter(c=>!candidates.includes(c)):similarity?.kanji.map(g=>g.glyph)||[]
   el('caption').textContent=mark?'相关全角、半角和竖排字形':'日本汉字字形比对'
   el('caption').hidden=similar.hidden=grass
   offer(out,candidates);offer(similar,variants)
   status.textContent=similarity?.error||model?.error||(!guesses.length?'没有辨出笔画，请重新框选。':mark?'请对照标点的方向和宽度。竖写可保留通用码位。':model.reject?'首选不确定，请对照原图。':grass?'草写假名的读法，具体字形请展开下方对照。':'按图像相似度排列，请核对后采纳。')
   if(grass&&guesses[0]&&!el('historic').open)showForms(guesses[0].glyph)
  }catch(e){
   if(task===token){offer(out,[]);offer(similar,[]);status.textContent='识别失败。'+e.message}
  }
 }
 let lastMark=false
 function display(){
  const [i,j]=positions[pos],row=rows[i],a=letters(i)
  const punct=isJapaneseMark(a[j])
  if(punct&&!lastMark)mode.value=row.box[3]-row.box[1]>row.box[2]-row.box[0]?'vmark':'mark'
  if(!punct&&lastMark&&mode.value.endsWith('mark'))mode.value=kuzu?'kuzu':'hand'
  lastMark=punct
  drag=null;line.value=String(i);jump.value='';el('manual').value=''
  el('prev').disabled=!pos;el('next').disabled=pos===positions.length-1
  el('note').textContent=mode.value==='kuzu'?'草写模型只读 49 类假名。汉字、片假名请切回手写模型。':'保留历史假名遣和原字。现代写法仅供比对。'
  showForms(japaneseForms(a[j]).length?a[j]:'あ')
  const bar=el('letters')
  bar.replaceChildren(...a.map((c,k)=>{
   const b=button(c,()=>go(i,k));b.disabled=!c.trim();b.setAttribute('aria-current',String(k===j));return b
  }))
  bar.scrollLeft=bar.children[j].offsetLeft-bar.offsetLeft-bar.clientWidth/2
  const sources=Array.from(reading(row)[j]||[],([glyph,names])=>names.join('、')+'「'+glyph+'」')
  el('original').textContent='校勘稿「'+a[j]+'」'+(sources.length?'　'+sources.join('　'):'')
  const other=el('other'),alts=japaneseAlternates(a[j])
  other.replaceChildren(...alts.map(c=>button(c,()=>apply(c))))
  if(!alts.length)other.textContent='—'
  originalBox=box=initialBox(row,j,bounds(row))
  const [l,t,r,b]=box
  const size=Math.max(r-l,b-t,8)*3
  view=[(l+r-size)/2,(t+b-size)/2,size]
  paint();recognize()
 }
 function go(i,j){const p=positions.findIndex(([u,v])=>u===i&&v>=j);if(p>=0){pos=p;display()}}
 function point(e){
  const rect=canvas.getBoundingClientRect()
  return [view[0]+(e.clientX-rect.left)*view[2]/rect.width,view[1]+(e.clientY-rect.top)*view[2]/rect.height]
 }
 canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  canvas.setPointerCapture(e.pointerId);drag={p:point(e),before:box};token++;busy()
 }
 canvas.onpointermove=e=>{
  if(!drag||!e.isPrimary)return
  const [x,y]=point(e),[l,t]=drag.p
  box=clamp([Math.min(l,x),Math.min(t,y),Math.max(l,x),Math.max(t,y)]);paint()
 }
 canvas.onpointerup=canvas.onpointercancel=e=>{
  if(!drag||!e.isPrimary)return
  if(e.type==='pointercancel'||box[2]-box[0]<3||box[3]-box[1]<3)box=drag.before
  drag=null;paint();recognize()
 }
 el('keepBox').hidden=!saveBox
 el('keepBox').onclick=()=>{
  const [i,j]=positions[pos]
  if(box===originalBox){el('note').textContent='请在原图上拖出新字框。';return}
  const result=saveBox(rows[i],j,[...box])
  originalBox=box;el('note').textContent=result
 }
 el('reset').onclick=()=>{
  if(!saveBox){box=originalBox;paint();recognize();return}
  const [i,j]=positions[pos]
  const result=saveBox(rows[i],j,null)
  display();el('note').textContent=result
 }
 el('prev').onclick=()=>{pos--;display()};el('next').onclick=()=>{pos++;display()}
 el('apply').onclick=()=>apply(el('manual').value)
 el('manual').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)el('apply').click()}
 line.onchange=()=>go(Number(line.value),0)
 jump.onchange=()=>{if(jump.value)go(...jump.value.split(',').map(Number))}
 mode.onchange=()=>{el('note').textContent=mode.value==='kuzu'?'草写模型只读 49 类假名，请勿用于汉字。':'请核对原图中的字形。';recognize()}
 el('close').onclick=()=>dialog.close()
 dialog.onclose=()=>{token++;scanID++;dialog.remove()}
 document.body.append(dialog);rebuild();dialog.showModal();display()
}

// Printed Japanese pages have a nearly regular advance. Tesseract can
// merge multiple glyphs under one symbol and silently omit a later one.
// Only trust independent ink runs if their centres also agree on a pitch.
export function japanesePrintCells(raster,vertical,expected){
 const {w,h,data}=raster,[dark,paper]=levels(raster)
 if(paper-dark<24||expected<5)return
 const size=vertical?w:h,length=vertical?h:w,threshold=dark+.55*(paper-dark)
 const projection=new Uint32Array(length)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[y*w+x]<threshold)projection[vertical?y:x]++
 const runs=inkRuns(projection,1,Math.floor(size*.045))
 if(runs.length<expected||runs.length>expected+1)return
 const centres=runs.map(([a,b])=>(a+b)/2)
 const pitch=(centres.at(-1)-centres[0])/(centres.length-1)
 if(pitch<size*.75||pitch>size*1.45)return
 if(centres.some((c,i)=>Math.abs(c-centres[0]-pitch*i)>.32*pitch))return
 return runs.map(([a,b],i)=>{
  const start=Math.max(0,Math.floor(a-Math.min(size*.055,i?(a-runs[i-1][1])/2:0)))
  const end=Math.min(length,Math.ceil(b+Math.min(size*.055,i===runs.length-1?0:(runs[i+1][0]-b)/2)))
  return vertical?[0,start,w,end]:[start,0,end,h]
 })
}
// Find the best insertion point. Require matching neighbours on both
// sides. Uncertain or competing alignments keep the original OCR intact.
export function japaneseGap(text,choices){
 const chars=Array.from(text)
 if(choices.length!==chars.length+1)return
 function score(i,c){
  const ranked=choices[i].guesses
  const rank=ranked.findIndex(g=>g.glyph===c||japaneseAlternates(c).includes(g.glyph))
  return rank===0?3:rank===1?2:rank>1?1:0
 }
 const options=[]
 for(let k=1;k<chars.length;k++){
  if(!score(k-1,chars[k-1])||!score(k+1,chars[k]))continue
  const points=chars.reduce((total,c,i)=>total+score(i<k?i:i+1,c),0)
  options.push({k,points})
 }
 options.sort((a,b)=>b.points-a.points)
 if(!options.length||options[0].points<1.25*chars.length||options[0].points-(options[1]?.points||0)<2)return
 const {k}=options[0],top=choices[k].guesses[0]
 const glyph=!choices[k].reject&&top?.score>=.8?top.glyph:'□'
 chars.splice(k,0,glyph)
 return {k,glyph,text:chars.join('')}
}
export async function repairJapanesePrint(image,rows,vertical){
 for(const row of rows){
  const [l,t,r,b]=row.box,n=Array.from(row.text).length
  if(n<5||n>120)continue
  const size=vertical?r-l:b-t
  if(row.cells?.length===n&&row.cells.every(([x,y,u,v])=>(vertical?v-y:u-x)<1.42*size))continue
  const local=japanesePrintCells(grayRaster(image,row.box),vertical,n)
  if(!local)continue
  const cells=local.map(([x,y,u,v])=>[x+l,y+t,u+l,v+t])
  if(cells.length===n){row.cells=cells;continue}
  if(cells.length!==n+1)continue
  const tensors=cells.map(box=>jpTensor(grayRaster(image,box)))
  if(tensors.some(t=>!t))continue
  const choices=[]
  for(let i=0;i<tensors.length;i+=24){
   const {labels,logits}=await infer('hand',tensors.slice(i,i+24))
   for(let j=0;j<logits.length;j+=labels.length)choices.push(jpRank(logits.subarray(j,j+labels.length),labels))
  }
  const repair=japaneseGap(row.text,choices)
  if(!repair)continue
  row.cells=cells;row.text=repair.text
  row.heat.splice(repair.k,0,3)
  row.jpSupplement={at:repair.k,glyph:repair.glyph}
 }
 await readJapaneseSymbols(image,rows,vertical)
}

// Horizontal text is the interchange form. Vertical presentation forms
// remain available as explicit alternatives for diplomatic transcription.
const verticalMarkPairs='︐，︑、︒。︓：︔；︕！︖？︗〖︘〗︙…︰‥︱—︲–︳＿︴＿︵（︶）︷｛︸｝︹〔︺〕︻【︼】︽《︾》︿〈﹀〉﹁「﹂」﹃『﹄』﹇［﹈］﹏～'.match(/../gu)
const markMap=new Map(verticalMarkPairs.map(p=>[p[0],p[1]]))
const markGroup=['、､','。｡','，,','．.','！!','？?','：:','；;','「｢','」｣','・･','（(','）)','［[','］]','｛{','｝}','～~〜','ー―—─｜|','…⋯','‥︰','／/','＼\\','＋+','－-','＝=','＜<','＞>','＃#','＄$','％%','＆&','＊*','＠@','＿_','＂"','＇\'','○〇','゛〃']
export function japaneseMark(c){return markMap.get(c)||c}
export function isJapaneseMark(c){return !!c&&c!=='□'&&(markMap.has(c)||'、。，．！？：；・…‥—―ー～〜「」『』（）〔〕［］｛｝【】〈〉《》〖〗〘〙〚〛“”‘’〝〟％＆＃＊＋－＝／＼｜＠＄＾＿｀＂＇＜＞｡､｢｣･々〻ゝゞヽヾ〆゛゜※○◎〇●×△□☆♪〜〳〴〵'.includes(c)||/^[.,!?:;()\[\]{}]$/.test(c))}
export function japaneseMarkChoices(c){
 const base=japaneseMark(c)
 const equivalents=markGroup.find(g=>g.includes(base))||base
 return [...new Set([...equivalents,...verticalMarkPairs.filter(p=>equivalents.includes(p[1])).map(p=>p[0])])].filter(g=>g!==c)
}
// 20x20 area averages of a cropped glyph. Keep the aspect ratio separate
// so that even a very thin vertical bracket can be compared with a model.
export function glyphSignature(raster){
 const {data,w,h}=raster,[dark,paper]=levels(raster)
 if(w<1||h<1)return
 const solid=paper-dark<24
 if(solid&&paper>112)return
 const limit=solid?255:dark+(paper-dark)*.68
 let l=w,t=h,r=-1,b=-1
 for(let i=0;i<data.length;i++)if(data[i]<limit){
  const x=i%w,y=Math.floor(i/w)
  l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b)
 }
 if(l>r||t>b)return
 const width=r-l+1,height=b-t+1
 const values=new Float32Array(400)
 let norm=0
 for(let j=0;j<20;j++)for(let i=0;i<20;i++){
  const x0=l+i*width/20,y0=t+j*height/20,x1=l+(i+1)*width/20,y1=t+(j+1)*height/20
  let sum=0
  for(let y=Math.floor(y0);y<y1;y++)for(let x=Math.floor(x0);x<x1;x++){
   const ink=solid?1:Math.min(1,Math.max(0,(paper-data[y*w+x])/(paper-dark)))
   sum+=ink*(Math.min(x1,x+1)-Math.max(x0,x))*(Math.min(y1,y+1)-Math.max(y0,y))
  }
  values[j*20+i]=sum;norm+=sum*sum
 }
 if(!norm)return
 const scale=1/Math.sqrt(norm)
 for(let i=0;i<400;i++)values[i]*=scale
 return {values,aspect:width/(width+height),width,height,
  cx:(l+r+1)/(2*w),cy:(t+b+1)/(2*h),extent:Math.max(width,height)/Math.max(w,h)}
}
export function glyphIndex(bytes){
 if(!bytes.length||bytes.length%206)throw Error('字形索引不完整')
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
 const count=bytes.length/206,values=new Uint8Array(count*400),info=[]
 for(let p=0,k=0;p<bytes.length;p+=206){
  let norm=0
  for(let j=p+6;j<p+206;j++){
   const a=bytes[j]>>4,b=bytes[j]&15
   values[k++]=a;values[k++]=b;norm+=a*a+b*b
  }
  info.push({glyph:String.fromCodePoint(view.getUint32(p,true)),flag:bytes[p+4],aspect:bytes[p+5]/255,scale:1/Math.sqrt(norm||1)})
 }
 return {values,info}
}
export function nearestGlyphs(index,signature,marks=false,vertical=false,count=6){
 if(!signature)return []
 const vector=signature.values,out=[]
 const corner=marks&&signature.extent<.52&&(vertical
  ?signature.cx>.57&&signature.cy<.43:signature.cx<.43&&signature.cy>.57)
 let cutoff=0
 for(let i=0;i<index.info.length;i++){
  const {aspect,flag,scale,glyph}=index.info[i]
  const diff=Math.abs(signature.aspect-aspect)
  if(!marks&&diff>.21)continue
  let dot=0
  for(let k=i*400,j=0;j<400;j++)dot+=index.values[k++]*vector[j]
  const score=dot*scale-diff*(marks?1.3:.6)-(marks&&((flag===2)!==vertical)?.045:0)
    -(marks&&'゜〇○〳〴〵ゝゞヽヾ'.includes(glyph)?.09:0)
    -(marks&&'｀＇＂'.includes(glyph)?.05:0)
    +(corner&&'。、'.includes(japaneseMark(glyph))?.13:0)
  if(score<cutoff)continue
  const c=marks?({'｡':'。','､':'、','｢':'「','｣':'」','･':'・'}[glyph]||japaneseMark(glyph)):glyph
  const previous=out.findIndex(item=>item.glyph===c)
  if(previous!==-1){
   if(score<=out[previous].score)continue
   out.splice(previous,1)
  }
  out.push({glyph:c,score})
  out.sort((a,b)=>b.score-a.score)
  if(out.length>count)out.pop()
  if(out.length===count)cutoff=out.at(-1).score
 }
 return out
}
async function loadVisual(name){return cached(name,async()=>glyphIndex(await localBytes(name+'.dat')))}
export async function visualJapanese(image,box,vertical=false,onlyMarks=false){
 const signature=glyphSignature(grayRaster(image,box))
 if(!signature)return {kanji:[],marks:[]}
 const [marks,kanji]=await Promise.all([loadVisual('marks'),onlyMarks?null:loadVisual('kanji')])
 return {marks:nearestGlyphs(marks,signature,true,vertical,8),kanji:kanji?nearestGlyphs(kanji,signature):[]}
}

// Keep shape search and ONNX inference away from pointermove. The parent
// supplies assets because an offline file:// worker cannot fetch siblings.
function japanesePenWorker(){
 const pending=new Map()
 let sequence=0
 self.loadAsset=file=>new Promise((resolve,reject)=>{
  const request=++sequence
  pending.set(request,{resolve,reject})
  postMessage({file,request})
 })
 let active=false,next
 self.onmessage=async({data})=>{
  if(data.request){
   const job=pending.get(data.request)
   pending.delete(data.request)
   if(data.error)job.reject(Error(data.error))
   else job.resolve(data.bytes)
   return
  }
  next=data
  if(active)return
  active=true
  while(next){
   const {ticket,raster,vertical,kind}=next
   next=null
   try{
    const signature=glyphSignature(raster)
    const labels=kind==='jp'
    const [marks,index,guess]=await Promise.all([
     loadVisual('marks'),
     labels?loadVisual('kanji'):null,
     labels?handwritingGuess(raster):[]
    ])
    const symbols=nearestGlyphs(marks,signature,true,vertical,10)
    const kanji=index?nearestGlyphs(index,signature,false,false,5):[]
    postMessage({ticket,symbols,kanji,guess})
   }catch(e){postMessage({ticket,error:e.message})}
  }
  active=false
 }
}
async function handwritingGuess(raster){
 const batch=[.72,.81].map(fill=>jpTensor(raster,false,.58,fill)).filter(Boolean)
 if(!batch.length)return []
 const {labels,logits}=await infer('hand',batch)
 const combined=new Float32Array(labels.length)
 for(let j=0;j<logits.length;j++)combined[j%combined.length]+=logits[j]/batch.length
 return jpRank(combined,labels,7).guesses.map(item=>item.glyph)
}
let penWorker,penTicket=0,penJob
export function recognizePen(raster,kind,vertical,done){
 if(!penWorker){
  const source=[
   'const jpLoads=new Map(),markMap=new Map('+JSON.stringify(Array.from(markMap))+');',
   'const localBytes=file=>self.loadAsset(file);',
   ...[cached,runtime,getClassifier,jpRank,levels,jpTensor,infer,handwritingGuess,japaneseMark,glyphSignature,glyphIndex,nearestGlyphs,loadVisual].map(f=>f.toString()),
   '('+japanesePenWorker.toString()+')()'
  ].join('\n')
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
  try{penWorker=new Worker(url)}finally{URL.revokeObjectURL(url)}
  const worker=penWorker
  worker.onmessage=async({data})=>{
   if(data.file){
    const request=data.request
    try{
     const bytes=await localBytes(data.file)
     worker.postMessage({request,bytes},[bytes.buffer])
    }catch(e){worker.postMessage({request,error:e.message})}
   }else if(data.ticket===penTicket)penJob(data)
  }
  worker.onerror=()=>{
   worker.terminate()
   if(worker===penWorker){penWorker=null;penJob?.({error:'无法启动手写识别'})}
  }
 }
 penJob=done
 penWorker.postMessage({ticket:++penTicket,raster,kind,vertical},[raster.data.buffer])
}

// Tiny dots and long straight strokes easily become indistinguishable
// after bounding-box normalisation. Use the original pen movements too.
export function penPunctuation(lines,vertical=false){
 if(!lines.length||lines.length>4)return []
 const parts=lines.map(points=>{
  let x=Infinity,y=Infinity,r=-Infinity,b=-Infinity
  for(const [u,v] of points){x=Math.min(x,u);r=Math.max(r,u);y=Math.min(y,v);b=Math.max(b,v)}
  return {x,y,w:r-x,h:b-y,cx:(x+r)/2,cy:(y+b)/2,length:Math.max(r-x,b-y),points}
 })
 const [first,last]=parts.slice().sort((a,b)=>b.length-a.length)
 if(parts.length===1){
  const {points,w,h,length}=first
  const [x,y]=points[0],[u,v]=points.at(-1)
  if(length<24)return ['・','．','。']
  if(Math.min(w,h)>.55*length&&Math.hypot(x-u,y-v)<length*.25)return ['。','〇','○']
  if(length<170&&w>.15*h&&h>.2*w)return ['、','，']
  if(h>8*w)return vertical?['ー','―','｜']:['｜','！']
  if(w>8*h)return ['―','ー','－']
 }
 if(parts.length===2&&last.length<Math.max(20,first.length*.35)&&first.length>70&&last.cy>first.cy+first.h*.48){
  if(first.w<first.h*.25&&Math.abs(first.cx-last.cx)<first.h*.3)return ['！','!']
  if(first.w>first.h*.35&&Math.abs(first.cx-last.cx)<first.w*.65)return ['？','?']
 }
 if(parts.length>=2&&parts.every(s=>s.length<65)){
  const spread=k=>Math.max(...parts.map(p=>p[k]))-Math.min(...parts.map(p=>p[k]))
  const upright=spread('cx')<spread('cy')*.4
  if(parts.length===3)return upright?['…','︙']:['…','⋯']
  if(parts.length===2)return upright?['：','‥']:['‥','：','゛']
 }
 return []
}

// Retain the source engine's text. Fill a tentative reading only when
// the image supports it, and mark that position for manual review.
export async function readJapaneseSymbols(image,rows,vertical,handwritten=false){
 const index=await loadVisual('marks')
 for(const row of rows){
  const chars=Array.from(row.text),cells=row.cells
  if(!cells||cells.length!==chars.length)continue
  const [l,t,r,b]=row.box,em=vertical?r-l:b-t
  for(let i=0;i<chars.length;i++){
   const old=chars[i],box=cells[i]
   const w=box[2]-box[0],h=box[3]-box[1]
   const thin=Math.min(w,h)<em*.54,unknown=old==='□'||old==='�'
   if(!isJapaneseMark(old)&&!unknown&&!thin&&row.heat[i]<2)continue
   const signature=glyphSignature(grayRaster(image,box.map(Math.round)))
   if(!signature)continue
   const hits=nearestGlyphs(index,signature,true,vertical,3)
   const best=hits[0]
   if(!best||best.glyph===old||best.score<.8)continue
   const logical=best.glyph
   if(!'。、「」『』，．！？：；（）【】［］《》〈〉…‥・'.includes(logical))continue
   if(!isJapaneseMark(old)&&!unknown&&(!thin||best.score<.9))continue
   if(!thin&&'。、，．・'.includes(logical))continue
   if(['。','、','，','．','・'].includes(logical)&&Math.max(w,h)>.58*em)continue
   if(!unknown&&isJapaneseMark(old)&&!/^([.,!?:;()[\]{}]|[｡-ﾟ])$/.test(old))continue
   if(!unknown&&!isJapaneseMark(old)&&!handwritten&&row.heat[i]===0)continue
   if(best.score-hits[1]?.score<.025&&best.score<.9)continue
   ;(row.jpMarks??={})[i]=logical
   chars[i]=logical;row.heat[i]=3
  }
  row.text=chars.join('')
 }
 return rows
}

// Loaded only by the dedicated print worker. Keep UI and pen recognition responsive.
export async function printSession(){
 const [ort,model,data]=await Promise.all([runtime(),localBytes('print50.onnx'),localBytes('print50.json')])
 const labels=JSON.parse(new TextDecoder().decode(data))
 if(labels.length!==7141)throw Error('日文印刷模型与字表不匹配')
 const session=await ort.InferenceSession.create(model,{executionProviders:['wasm']})
 return {ort,session,labels}
}
let printWorker,printID=0,printTimer
const pendingPrint=new Map()
function stopPrint(error){
 clearTimeout(printTimer)
 printWorker?.terminate()
 printWorker=null
 for(const job of pendingPrint.values()){clearTimeout(job.timeout);job.reject(error)}
 pendingPrint.clear()
}
function printLine(pixels){
 clearTimeout(printTimer)
 if(!printWorker){
  printWorker=new Worker(new URL('./print-worker.mjs',import.meta.url),{type:'module'})
  printWorker.onerror=e=>stopPrint(Error(e.message||'印刷引擎启动失败'))
  printWorker.onmessage=({data})=>{
   const job=pendingPrint.get(data.id)
   if(!job)return
   if(data.error){stopPrint(Error(data.error));return}
   pendingPrint.delete(data.id);clearTimeout(job.timeout);job.resolve(data)
   if(!pendingPrint.size)printTimer=setTimeout(stopPrint,90000)
  }
 }
 return new Promise((resolve,reject)=>{
  const id=++printID
  const timeout=setTimeout(()=>stopPrint(Error('日文印刷识别超时')),90000)
  pendingPrint.set(id,{resolve,reject,timeout})
  printWorker.postMessage({id,pixels},[pixels.buffer])
 })
}

// Remove empty projection tails from loose line boxes and ignore isolated ink flecks.
// Read vertically printed lines top-to-bottom by rotating the crop counterclockwise.
export function printRaster(raster,vertical){
 const {data,w,h}=raster
 const length=vertical?h:w,size=vertical?w:h
 if(size<6||length<9||size*length>2000000)return
 const [dark,paper]=levels(raster)
 if(paper-dark<28)return
 const xCount=new Uint32Array(length),yCount=new Uint32Array(size)
 const index=(x,y)=>vertical?x*w+w-y-1:y*w+x
 const cutoff=(dark+paper)*.5
 for(let y=0;y<size;y++)for(let x=0;x<length;x++){
  if(data[index(x,y)]<cutoff){xCount[x]++;yCount[y]++}
 }
 // Dust at the end of a short dialogue can extend its box across an entire page.
 const ink=(n,i)=>n>=2&&n+(xCount[i-1]||0)+(xCount[i+1]||0)>=Math.max(5,size*.25)
 const l=xCount.findIndex(ink),r=xCount.findLastIndex(ink)
 const t=yCount.findIndex(n=>n>=2),b=yCount.findLastIndex(n=>n>=2)
 const span=r-l+1,em=b-t+1
 if(l<0||t<0||em<6||span<em*.95||span>em*65)return
 const pad=Math.max(1,Math.round(em*.045))
 const at=(x,y)=>x<l||x>r||y<t||y>b?paper:data[index(x,y)]
 const pixels=new Uint8Array(384*24)
 for(let j=0;j<24;j++){
  const v=t-pad+(j+.5)*(em+pad*2)/24-.5,y=Math.floor(v),dy=v-y
  for(let i=0;i<384;i++){
   const u=l-pad+(i+.5)*(span+pad*2)/384-.5,x=Math.floor(u),dx=u-x
   pixels[j*384+i]=Math.round((at(x,y)*(1-dx)+at(x+1,y)*dx)*(1-dy)+(at(x,y+1)*(1-dx)+at(x+1,y+1)*dx)*dy)
  }
 }
 return pixels
}
export function adoptPrintLine(row,{text,scores}){
 const chars=Array.from(text),n=chars.length,prior=Array.from(row.text)
 if(!n||n>50||scores.length!==n||scores.some(s=>!Number.isFinite(s))||
    (/(.{1,4})\1{5,}/u.test(text)&&text!==row.text)||
    n<prior.length*.55||n>prior.length*1.8+2||scores.reduce((a,b)=>a+b,0)<n*55)return false
 row.variants={...row.variants,'NDL PARSeq':text}
 row.text=text
 row.scores=scores
 row.heat=scores.map((s,i)=>s<65?2:n===prior.length&&prior[i]!==chars[i]?1:0)
 if(n!==prior.length){
  delete row.cells
  if(row.em)row.em=Math.min(row.box[2]-row.box[0],(row.box[3]-row.box[1])/n)*1.07
 }
 return true
}
export async function rereadJapanese(image,rows,vertical,progress=()=>{},offsetX=0,offsetY=0){
 if(location.protocol==='file:')return 0
 let count=0
 try{
  for(const [i,row] of rows.entries()){
   if(Array.from(row.text).length>50)continue
   const [x,y,r,b]=row.box
   if((r-x)*(b-y)>2000000)continue
   const raster=grayRaster(image,[x-offsetX,y-offsetY,r-offsetX,b-offsetY].map(Math.round))
   const pixels=printRaster(raster,vertical)
   if(!pixels)continue
   progress(i+1,rows.length)
   if(adoptPrintLine(row,await printLine(pixels))){
    count++
    if(!row.cells){
     const n=row.scores.length
     const cells=japanesePrintCells(raster,vertical,n)
     if(cells?.length===n)row.cells=cells.map(([l,t,u,v])=>[x+l,y+t,x+u,y+v])
    }
   }
  }
 }catch(e){console.warn('日文印刷复读未完成，保留已有初稿。',e.message)}
 return count
}

// In a scanned spread the binding and photographed edges can run the full
// height of the paper. Mask only the working raster, never the stored scan.
// Input has already been rotated counterclockwise for Tesseract.
export function spreadMasks({w,h,data}){
 if(w<500||h<w||h>2.5*w)return []
 const across=new Uint32Array(w),along=new Uint32Array(h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[y*w+x]<140){
  along[y]++;across[x]++
 }
 const bands=inkRuns(along,Math.ceil(.46*w),Math.ceil(h*.008))
 if(!bands.some(([a,b])=>a>h*.25&&b<h*.75&&b-a>h*.004))return []
 const top=across.findIndex(n=>n>h*.17),bottom=across.findLastIndex(n=>n>h*.17)
 if(top<0||top>w*.16||bottom<w*.84)return []
 const pad=Math.ceil(h*.01),masks=[]
 for(const [a,b] of bands){
  if(b-a>h*.09)return []
  masks.push([0,Math.max(0,a-pad),w,Math.min(h,b+pad+1)])
 }
 // Find a gap after the border before erasing it. Keep folios in the margin.
 for(const [,start,,end] of masks){
  for(let y=start;y<end;y++)for(let x=0;x<w;x++)if(data[y*w+x]<140)across[x]--
 }
 const gap=Math.ceil(w*.013)
 for(const dir of [1,-1]){
  let blank=0
  for(let x=dir>0?top:bottom;x>=0&&x<w;x+=dir){
   if(x>w*.14&&x<w*.86)break
   blank=across[x]<h*.011?blank+1:0
   if(blank<gap)continue
   masks.push(dir>0?[0,0,x,h]:[x,0,w,h])
   break
  }
 }
 return masks
}
export function maskJapaneseSpread(canvas){
 const {width:w,height:h}=canvas
 if(h<w||w<500)return
 const masks=spreadMasks(grayRaster(canvas,[0,0,w,h]))
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='white'
 for(const [x,y,r,b] of masks)ctx.fillRect(x,y,r-x,b-y)
}
