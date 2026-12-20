// Measured on 659×850 and 771×1100 reference renders. No OCR text is supplied.
export function paperLayout(key,w,h){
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
 if(polygons&&kind==='column'){
  for(const ring of polygons.flat()){
   path.moveTo(x+ring[0][0]*(r-l),y+ring[0][1]*(b-t))
   for(const [u,v] of ring)path.lineTo(x+u*(r-l),y+v*(b-t))
   path.closePath()
  }
 }else if(!outline||kind!=='column')path.rect(x,y,r-l,b-t)
 else{
  for(const [u,v] of outline)path.lineTo(x+u*(r-l),y+v*(b-t))
  path.closePath()
 }
 return path
}
