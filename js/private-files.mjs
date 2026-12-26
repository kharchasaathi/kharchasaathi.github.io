// Opt-in adapter. No calls are made by loading this module. Pass the current
// Firebase Auth instance when the private bucket and same-origin route are approved.
export function privateFiles(auth,send=fetch) {
  const root="/api/files";
  const intents=new WeakMap();
  function idPath(id){
    if(typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id))throw Error("Invalid file ID.");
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
    upload(file,uploadId){
      if(!(file instanceof Blob) || file.size<1 || file.size>25*1024*1024)throw Error("Choose a file up to 25 MiB.");
      const owner=auth.currentUser,prev=intents.get(file);
      if(prev && prev.owner!==owner)throw Error("Account changed. Select the file again.");
      const id=uploadId??prev?.id??crypto.randomUUID();
      idPath(id);
      intents.set(file,{owner,id});
      return request(root,"POST",file,{"x-file-name":file.name,"content-type":file.type,"x-upload-id":id},owner);
    },
    async download(id){
      const owner=auth.currentUser;
      const {path}=await request(idPath(id)+"/ticket","POST");
      if(typeof path!=="string"||!path.startsWith(idPath(id)+"?"))throw Error("Invalid download.");
      return request(path,"GET",undefined,{},owner);
    },
    remove(id,confirmedId){
      if(id!==confirmedId)throw Error("Confirm the selected file before deletion.");
      return request(idPath(id),"DELETE",undefined,{"x-confirm-delete":id});
    }
  });
}
