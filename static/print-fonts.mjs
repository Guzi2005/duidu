export const printFonts=[]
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
