export async function localRequest(key,path,body){
 let response
 try{
  response=await fetch('http://127.0.0.1:18736/'+path,{method:'POST',headers:{Authorization:'Bearer '+key},body,credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(body?1230000:10000)})
 }catch{throw Error('未连接到本机。请启动连接器，检查浏览器的本地网络权限后重试。')}
 if(response.status===403)throw Error('接入码无效，请使用当前启动窗口中的接入码。')
 if(response.status===409)throw Error('本机正在识别其他页面，请稍后重试。')
 if(!response.ok)throw Error('本机识别未完成，请查看连接器窗口。')
 return response.json()
}

export async function readLocal(canvas){
 const key=sessionStorage.getItem('ovisToken')
 if(!key)throw Error('请先在本标签页的书架接入本机 OvisOCR3。')
 if(canvas.width*canvas.height>24000000)throw Error('请缩小选区至 2400 万像素以内。')
 const blob=await new Promise(ok=>canvas.toBlob(ok))
 if(!blob)throw Error('选区无法编码。')
 const {pages}=await localRequest(key,'ocr',blob)
 const lines=pages?.[0]?.proof?.split(/\r?\n/).map(t=>t.trim()).filter(Boolean)
 if(!lines?.length)throw Error('本机没有读出文字。请调整范围或直接校改。')
 return lines
}
