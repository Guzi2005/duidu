// Measured on 659×850 and 771×1100 reference renders. No OCR text is supplied.
export function paperLayout(key,w,h){
 if(key==='sh11')return advertisement(w,h)
 if(!['xplor','people'].includes(key))return []
 const regions=[],sx=w/(key==='people'?771:659),sy=h/(key==='people'?1100:850)
 function add(label,box,kind='column',dir='h',outline){
  regions.push({label,kind,dir,auto:true,rows:[],box:box.map((v,i)=>Math.round(v*(i%2?sy:sx))),
   ...(outline?{outline:outline.map(([x,y])=>[(x-box[0])/(box[2]-box[0]),(y-box[1])/(box[3]-box[1])])}:{})})
 }
 if(key==='xplor'){
  add('上图题头',[37,44,177,69],'heading')
  add('照片上排文',[36,70,189,360],'column','h',[
   [36,70],[188,70],[188,106],[173,106],[173,136],[187,136],[187,168],[179,168],[179,183],[163,183],[163,199],[170,199],[170,230],[175,230],[175,263],[163,263],[163,311],[179,311],[179,360],[36,360]])
  add('下图题头',[294,436,400,460],'heading')
  add('沿鹈鹕轮廓绕排',[294,462,617,626],'column','h',[
   [294,462],[590,462],[590,495],[607,495],[607,527],[617,527],[617,545],[601,545],[601,576],[607,576],[607,608],[570,608],[570,626],[466,626],[466,606],[431,606],[431,590],[399,590],[399,574],[370,574],[370,558],[343,558],[343,543],[322,543],[322,528],[311,528],[311,512],[304,512],[304,496],[298,496],[298,480],[294,480]])
  for(const region of regions)if(region.outline)region.darkOverprint=true
  return regions
 }
 const cols=(title,xs,y,b)=>xs.forEach((x,i)=>add(title+' '+(i+1),[x,y,x+119,b]))
 add('报头',[1,1,294,190],'heading')
 add('报眉',[299,7,385,188],'keep')
 add('报眼标题',[394,8,766,70])
 cols('报眼',[393,520,647],75,189)
 add('头条标题',[4,205,570,311])
 add('头条左栏',[4,319,188,711])
 add('会场照片',[197,322,567,555],'image')
 add('图片说明',[202,561,561,585])
 add('头条中栏',[194,597,378,711])
 add('头条右栏',[385,597,570,711])
 add('侧栏竖题',[701,205,764,656],'column','v')
 add('署名',[684,366,698,496],'column','v')
 add('侧栏正文',[583,202,680,662])
 add('侧栏续文',[583,662,765,711])
 for(const x of [4,393]){
  add('下栏标题',[x,725,x+373,828])
  cols('短讯',[x,x+127,x+254],831,872)
 }
 add('左下标题',[5,891,374,981])
 cols('左下正文',[4,131,258],984,1096)
 add('右下标题',[394,891,764,926])
 add('会见照片',[394,932,593,1095],'image')
 add('右下正文',[597,931,766,1055])
 add('会见图说',[597,1063,766,1097])
 return regions
}

export function outlinePath({box:[l,t,r,b],outline,polygons,kind},local=false){
 const path=new Path2D(),x=local?0:l,y=local?0:t
 if(polygons&&kind!=='frame'){
  for(const ring of polygons.flat()){
   path.moveTo(x+ring[0][0]*(r-l),y+ring[0][1]*(b-t))
   for(const [u,v] of ring)path.lineTo(x+u*(r-l),y+v*(b-t))
   path.closePath()
  }
 }else if(!outline||kind==='frame')path.rect(x,y,r-l,b-t)
 else{
  for(const [u,v] of outline)path.lineTo(x+u*(r-l),y+v*(b-t))
  path.closePath()
 }
 return path
}

// 1912-12-01, scan 11. Measurements only; OCR still reads the scan.
export function advertisement(w,h,legacy=false){
 const items=[]
 function add(label,box,kind='column',outline,dir='v'){
  const [l,t,r,b]=box
  items.push({kind,label,dir,rows:[],auto:true,box:box.map((c,i)=>Math.round(i%2?c*h/1150:c*w/740)),
   ...(outline?{outline:outline.map(([x,y])=>[(x-l)/(r-l),(y-t)/(b-t)])}:{})})
 }
 function art(label,box,style='',dir='h',rtl=true){
  add(label,box,'column',null,dir)
  Object.assign(items.at(-1),{role:'title',preserve:true,art:style,rtl:dir==='h'&&rtl})
 }
 art('报眉日期',[457,18,688,35])
 items.at(-1).role='date'
 art('磨粉机题字',[448,44,730,92])
 add('磨粉机 · 右栏',[643,97,731,349])
 add('磨粉机 · 左栏',[447,95,520,349])
 add('机器插图',[515,129,649,346],'image',[[526,129],[590,129],[579,167],[638,173],[638,226],[625,254],[649,322],[600,346],[554,346],[553,320],[515,317],[525,269],[530,189],[546,178]])
 art('机器厂题字 · 上行',[450,359,730,408])
 art('机器厂题字 · 下行',[450,409,730,455])
 add('机器厂 · 告白',[492,459,732,584],'column',null,'h')
 add('机器厂 · 地址',[450,477,491,584])
 add('中央广告右栏',[legacy?366:363,39,442,582])
 add('中央广告中栏',[251,39,legacy?365:362,582])
 add('中央广告左栏',[216,39,251,582])
 add('牛与人物',[24,42,215,298],'image',[[135,42],[177,42],[179,73],[210,76],[215,128],[186,142],[178,193],[215,215],[206,276],[147,298],[53,295],[24,274],[25,242],[49,236],[39,116],[95,100],[117,104]])
 add('左侧广告',[10,414,213,584],'column',null,'h')
 add('右下广告',[legacy?681:678,594,734,1141])
 add('雪花膏 · 绕图',[490,686,677,1019],'column',[[490,686],[529,686],[529,810],[625,810],[625,686],[677,686],[677,1019],[639,1019],[533,913],[532,872],[490,872]])
 add('雪花膏包装',[529,687,625,809],'image')
 add('斜排图注',[493,881,626,1015],'column',[[493,881],[626,1015],[533,1015],[493,975]])
 Object.assign(items.at(-1),{turn:45,role:'caption',preserve:true})
 add('底栏广告',[491,1027,676,1141],'column',null,'h')
 // The cap on the right touches a torn patch. Trace both silhouettes at scan resolution.
 function bottle(label,points){
  const xs=points.map(a=>a[0]),ys=points.map(a=>a[1])
  const l=Math.min(...xs),t=Math.min(...ys),r=Math.max(...xs),b=Math.max(...ys)
  items.push({kind:'image',label,dir:'v',rows:[],auto:true,
   box:[l,t,r,b].map((v,i)=>Math.round(i%2?(1940+v)*h/3700:(55+v)*w/2382)),
   outline:points.map(([x,y])=>[(x-l)/(r-l),(y-t)/(b-t)])})
 }
 bottle('益壽膠 · 左瓶',[[36,69],[41,58],[54,49],[83,40],[118,34],[177,30],[223,32],[269,39],[299,48],[314,56],[321,69],[316,84],[304,101],[298,141],[314,148],[321,163],[320,397],[316,406],[306,409],[304,422],[103,423],[43,400],[34,381],[34,157],[39,145],[57,131],[53,100],[39,86]])
 bottle('益壽膠 · 右瓶',[[1151,67],[1159,56],[1178,47],[1215,39],[1265,34],[1313,31],[1375,34],[1408,41],[1428,51],[1436,66],[1431,84],[1420,100],[1414,140],[1426,146],[1434,159],[1432,388],[1421,409],[1363,427],[1158,426],[1157,410],[1149,404],[1152,162],[1158,150],[1176,141],[1170,102],[1159,89]])
 art('菱形题字',[204,628,288,725])
 art('商标空心字 · 右',[310,645,360,701],'hollow')
 art('商标空心字 · 左',[131,645,182,701],'hollow')
 art('圆内镂空字 · 右',[274,719,341,752],'disc')
 art('圆内镂空字 · 左',[147,719,214,752],'disc')
 add('商标说明',[25,752,481,809],'column',null,'h')
 add('短广告上段',[390,814,483,900],'column',null,'h')
 add('短广告下段',[390,904,483,1141],'column',null,'h')
 art('大字书法',[215,812,387,1138],'','v')
 add('左下广告',[7,811,214,1138])
 return items
}
