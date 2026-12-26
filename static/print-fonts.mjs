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
