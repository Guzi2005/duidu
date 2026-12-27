const database=new Promise((resolve,reject)=>{
 const req=indexedDB.open('duidu',1)
 req.onupgradeneeded=()=>{for(const store of ['books','titles'])req.result.createObjectStore(store)}
 req.onerror=()=>reject(req.error)
 req.onsuccess=()=>resolve(req.result)
})
async function shelf(method,id,book){
 const db=await database
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['books','titles'],book||method==='delete'?'readwrite':'readonly')
  const titles=tx.objectStore('titles'),books=tx.objectStore('books')
  let query
  tx.onabort=()=>reject(tx.error)
  tx.oncomplete=()=>resolve(query?.result)
  if(method==='put'){
   titles.put({id,name:book[0].name,count:book.length,time:Date.now(),engine:book[0].engine,ocrLanguage:book[0].ocrLanguage},id)
   books.put(book,id)
  }else if(method==='delete'){
   titles.delete(id);books.delete(id)
   try{
    const last=JSON.parse(sessionStorage.getItem('duidu/import-v1'))
    if(last?.rows.some(x=>x.id.startsWith(id+'-')))sessionStorage.removeItem('duidu/import-v1')
   }catch{}
   localStorage.removeItem('duidu/resume/1/'+id)
   for(const key of Object.keys(localStorage))if(key.includes('/'+id+'-'))localStorage.removeItem(key)
  }else query=id?books.get(id):titles.getAll()
 })
}

