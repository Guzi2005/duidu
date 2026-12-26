export const brushFonts=[
 ['ma-shan-zheng','马善政 · 毛笔楷书','Ma Shan Zheng'],
 ['zhi-mang-xing','志莽行书','Zhi Mang Xing'],
 ['long-cang','龙藏 · 手写','Long Cang'],
 ['liu-jian-mao-cao','刘建毛草','Liu Jian Mao Cao'],
 ['zcool-xiaowei','站酷小薇体','ZCOOL XiaoWei'],
 ['zcool-qingke-huangyou','站酷庆科黄油体','ZCOOL QingKe HuangYou']
]
export const printFonts=[]
for(const name of ['Caveat','Oswald']){
 const pkg=name.toLowerCase()
 printFonts.push({pkg,weight:400,font:[pkg,name,'DD '+pkg]})
}
for(const [name,weights] of [
 ['PT Serif',[400,700]],['PT Sans',[400,700]],['Source Serif 4',[300,400,500,600,700,900]],
 ['EB Garamond',[400,500,600,700]],['Merriweather',[300,400,700,900]],['Lora',[400,500,600,700]],
 ['Noto Serif',[300,500,600,700,900]],['Roboto',[300,500,700,900]]
]){
 const pkg=name.toLowerCase().replaceAll(' ','-')
 for(const weight of [...weights,'italic']){
  const key=pkg+'-'+weight
  printFonts.push({pkg,weight,font:[key,name+' '+(weight==='italic'?'Italic':weight),'DD '+key]})
 }
}

export const regionalFonts=[
 ['tc-light','宋體 · 台灣 細','noto-serif-tc',300],['tc-medium','宋體 · 台灣 中','noto-serif-tc',500],
 ['tc-bold','宋體 · 台灣 粗','noto-serif-tc',700],['tc-heavy','宋體 · 台灣 特粗','noto-serif-tc',900],
 ['hk-bold','宋體 · 香港 粗','noto-serif-hk',700],
 ['tc-sans','黑體 · 台灣','noto-sans-tc',400],['tc-black','黑體 · 台灣 粗','noto-sans-tc',700],
 ['hk-sans','黑體 · 香港','noto-sans-hk',400],['hk-black','黑體 · 香港 粗','noto-sans-hk',700],
 ['wen-bold','霞鶩文楷 · 繁體 粗','lxgw-wenkai-tc',700],
 ['sc-medium','宋体 · 简中 中','noto-serif-sc',500],['sc-heavy','宋体 · 简中 特粗','noto-serif-sc',900],
 ['sc-sans-light','黑体 · 简中 细','noto-sans-sc',300],['sc-black','黑体 · 简中 粗','noto-sans-sc',700]
].map(([id,label,pkg,weight])=>({pkg,weight,font:[id,label,'DD '+id]}))
export const sansNames=['Arial','Arial Narrow','Arial Black','Calibri','Carlito','Arimo','Roboto','PT Sans','Source Sans 3','Noto Sans','Libre Franklin','Barlow Condensed','Oswald','Verdana','Trebuchet MS','Helvetica','Tahoma','Aptos','Segoe UI']
for(const name of [
 'Tinos','Gelasio','Old Standard TT','Bodoni Moda','Cormorant Garamond','Crimson Text',
 'Gentium Book Plus','Playfair Display','Libre Caslon Text','Literata','Instrument Serif','Bitter',
 'Arimo','Carlito','Source Sans 3','Barlow Condensed','Libre Franklin','Noto Sans',
 'Libre Baskerville','Source Serif 4','EB Garamond','PT Serif','Noto Serif','Roboto'
]){
 const pkg=name.toLowerCase().replaceAll(' ','-')
 for(const [weight,label] of [[400,'Regular'],[700,'Bold'],['italic','Italic'],['700-italic','Bold Italic']]){
  if(name==='Instrument Serif'&&String(weight).startsWith('700')||name==='Old Standard TT'&&weight==='700-italic')continue
  const key=pkg+'-'+weight
  if(printFonts.some(f=>f.font[0]===key)||weight===400&&['libre-baskerville','noto-serif','roboto'].includes(pkg))continue
  printFonts.push({pkg,weight,font:[key,name+' '+label,'DD '+key]})
 }
}
export function scriptOf(text='',lang=''){
 if(/[ぁ-ヿ]/u.test(text))return 'jp'
 if(/\p{Script=Han}/u.test(text)){
  if(lang==='chi_tra'||/[豐萬與業東絲兩嚴個們傳體備傢儀兒黨內冊寫劃則劉創務動勝區醫華協單賣雙發變臺號嗎員國圖團圓報場壓處壽學實對廣廠應張後從復總戰書會時暫機構標檔櫃權歸漢為無營獨現畫當眾禮種節紙線經網織義聲聯藝術裝製見規計訂訊記設該誌語說課讀車過運進開間關陳際電頁顏風點龍門價補頭氣舊膠雜還錄錢長於樓鐵壞麼樣將邊數獎類讓詞輯腦譯達簡輕歐]/u.test(text))return 'tc'
  return 'sc'
 }
 return /\p{Script=Cyrillic}/u.test(text)?'ru':'en'
}
