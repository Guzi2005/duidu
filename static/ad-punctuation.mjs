// Conservative, local punctuation for unpunctuated Chinese notices. Insert
// boundaries only. Preserve original wording, amounts, names and hard breaks.
const section=/^(?:另有|又有|至於|至于|附白|再啓|附啓|附啟|總而言之|总而言之|茲特|兹特|茲有|茲因|兹因|現因|现因|凡購|凡购|如欲|如有|價目|价目|欲知|詳情|详情|特此|本會現|本会现|本廠現|本厂现|諸君如|诸君如|電話|电话|地址|介紹人|介绍人|目下|更妙者|蓋此|由此觀之|以下各項)/
const sentence=/^(?:本公司|本廠|本厂|本會|本会|本號|本号|本店|本行|本堂|本局|本館|本馆|本報|本报|本藥|本药|此機|此机|此丸|此藥|此药|此膠|此丹|此酒|本機|本机|現有|现有|近因|近來|近来|倘蒙|倘有|敬請|敬请|諸君|诸君|凡經|凡经|凡有|凡多|此時|自開辦|全會每月|入會後|無論|无论|所有|故此|是以|所以|然則|然则|因此|此外|又可|至今|每小時|每小时|每大瓶|每年|中國各處|上海[一二三四五六七八九十東西南北福英虹拋]|即日|今特|茲將|兹将|自前年|此種|这种|此乃|其主治|專治|专治|惟本|特請|特请|○[一二三四五六七八九十])/
const clause=/^(?:不但|而且|不論|不论|弗論|無不|无不|不致|不難|不难|雖然|虽然|雖有|虽有|故非|故不|並有|并有|以及|即使|以便|以免|以供|以副|以圖|乘此|因其|若有|若能|若將|如蒙|如承|如有|則可|即可|即能|即成|即知|必能|自可|亦可|均可|方可|祗須|只須|只须|請即|请即|請認|請賜|請駕|請與|切勿|至為|尤為|尤爲|極為|極爲|皆為|皆爲|概不|仍有|祈請|其餘|其余|有志|隨機|隨時|即當|每部|每月於|每兩|每盒|每張|每瓶|每條|每料|每點鐘|價值|價値|定當|可謂|可谓|並各|並附|比較|計有|以上|惟此|與土法|與別|簡便|另售|如遠年|其性|其補|如在|均非|莫不|有一証|見效|於是|同時|同时|尤其|然而|例如|如果|但是|可以|需要|希望|請向|請至|均有|專保|共有|其功效|諸般|仍舊)/
const ending=/(?:也|矣|焉|耳|哉|乎|為止|爲止|為宜|爲宜|是幸|為盼|爲盼|可也|為要|謹啓|謹啟|告白|此布|此佈|佈聞|布告|堅固耐久|不相同|不同|爲合用|為合用|立驗|無比|皆碑|已久|久矣|知名|辦理妥善|特此聲明|相宜|合用|為至|爲至|足矣)$/
const punct=/[，。！？、；：,.?!;:…—「」『』“”‘’（）()【】\[\]\s]/
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh-Hant',{granularity:'word'}):null
const han=/\p{Script=Han}/u
function paragraph(text){
 if(!text||!han.test(text))return text
 const chars=Array.from(text),out=[]
 // Reject weak breaks inside modern words (e.g. 許可, 即可, 所有權).
 const protectedAt=new Set()
 if(segmenter){
  let k=0
  for(const {segment} of segmenter.segment(text)){
   const size=Array.from(segment).length
   for(let j=1;j<size;j++)protectedAt.add(k+j)
   k+=size
  }
 }
 let clauseSize=0,sentenceSize=0,paraSize=0,depth=0
 for(let i=0;i<chars.length;i++){
  const here=chars[i],prev=chars[i-1]
  let add=''
  if(i&&depth===0&&!punct.test(prev)&&!punct.test(here)&&han.test(prev)&&!/[也矣乎焉哉耳之者]/.test(here)&&!/[之與及向已將從在以至往按不並該所為爲]/.test(prev)){
   const next=chars.slice(i,i+8).join(''),prior=chars.slice(Math.max(i-6,0),i).join('')
   const strong=section.test(next)&&!/(?:奉上|請索|附寄|函索|批發|本行|每部|商議)$/.test(prior)
   if(/(?:古語云|本草云|如下|詳列於下|分列如下)$/.test(prior))add='：'
   else if(strong&&sentenceSize>=6&&clauseSize>=3)add='。'
   else if(sentenceSize>=6&&ending.test(prior)&&!/^[之者亦則]/.test(here))add=/[乎哉]$|何如$/.test(prior)?'？':'。'
   else if(clauseSize>=5&&sentence.test(next))add=sentenceSize>=13?'。':'，'
   else if(clauseSize>=5&&clause.test(next))add=sentenceSize>=36?'。':'，'
   else if(clauseSize>=12&&/^(?:且|而|乃|並|故|雖|凡|仍|因|惟|均|如|然|可|祇|則|亦|尚|或|即|請|蓋|其|若|又|但|該|爲|為|以|於)/.test(next)&&!/[之與而因所不何未尚並若即有無均亦可又皆如仍]/.test(prev))add=sentenceSize>32?'。':'，'
   if(!strong&&protectedAt.has(i)||/[而服許]/.test(prev)&&!ending.test(prior)||/(?:具有|最有|備有|所有|均有)$/.test(prior))add=''
   if(add&&(!chars[i+2]||punct.test(chars[i+1])||punct.test(chars[i+2])))add=''
   if(add&&chars.length-i>14&&(strong&&paraSize>=32||paraSize>=104&&add==='。'))add='。\n\n'
  }
  if(!add&&!depth&&!protectedAt.has(i)&&!/[向至與之該得服許而]/.test(prev)&&paraSize>=125&&clauseSize>=10&&/^[本此凡每若然今又如茲]/.test(here)&&han.test(prev)&&chars.length-i>18)add='。\n\n'
  if(add){out.push(add);clauseSize=0;if(add!=='，'&&add!=='：')sentenceSize=0;if(add.endsWith('\n'))paraSize=0}
  if(/[「『“（(【]/.test(here)&&/[」』”）)】]/.test(chars.slice(i+1,i+64).join('')))depth++
  if(/[」』”）)】]/.test(here))depth=Math.max(0,depth-1)
  out.push(here)
  if(han.test(here)){clauseSize++;sentenceSize++;paraSize++}
  if(/[，、；：,;:]/.test(here))clauseSize=0
  if(/[。！？!?]/.test(here)){
   clauseSize=sentenceSize=0
   if(!depth&&paraSize>=100&&chars.length-i>18&&han.test(chars[i+1])){out.push('\n\n');paraSize=0}
  }
 }
 if(sentenceSize>=1&&chars.length>=16&&han.test(chars.at(-1)))out.push(/[乎哉]$/.test(text)?'？':'。')
 return out.join('')
}
export function punctuate(text){
 return text.split(/(\r?\n+)/).map((part,i)=>i%2?part:paragraph(part)).join('')
}
