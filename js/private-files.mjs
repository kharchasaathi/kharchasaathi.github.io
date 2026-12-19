// Opt-in adapter. No calls are made by loading this module. Pass the current
// Firebase Auth instance when the private bucket and same-origin route are approved.
export function privateFiles(auth,send=fetch) {
  const root="/api/files";
  function idPath(id){
    if(typeof id!=="string"||!/^[0-9a-f-]{36}$/.test(id))throw Error("Invalid file ID.");
    return root+"/"+id;
  }
  async function request(path,method="GET",body,headers={},owner=auth.currentUser) {
    if(!owner || owner!==auth.currentUser)throw Error("Sign in again.");
    const authorization="Bearer "+await owner.getIdToken();
    if(owner!==auth.currentUser)throw Error("Account changed.");
    const response=await send(path,{method,headers:{...headers,authorization},body,redirect:"error",
      credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer"});
    if(!response.ok)throw Error("File request failed. Check your account and connection.");
    const data=response.status===204?true:method==="GET" && path.startsWith(root+"/")?
      await response.blob():await response.json();
    if(owner!==auth.currentUser)throw Error("Account changed.");
    return data;
  }
  return Object.freeze({
    list(cursor=""){return request(root+(cursor?"?cursor="+encodeURIComponent(cursor):""));},
    upload(file){
      if(!(file instanceof Blob) || file.size<1 || file.size>25*1024*1024)throw Error("Choose a file up to 25 MiB.");
      return request(root,"POST",file,{"x-file-name":file.name,"content-type":file.type});
    },
    async download(id){
      const owner=auth.currentUser;
      const {path}=await request(idPath(id)+"/ticket","POST");
      if(typeof path!=="string"||!path.startsWith(idPath(id)+"?"))throw Error("Invalid download.");
      return request(path,"GET",undefined,{},owner);
    },
    remove(id){return request(idPath(id),"DELETE");}
  });
}
