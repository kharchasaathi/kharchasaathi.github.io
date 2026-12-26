// Optional dashboard bundle only. Do not route the setup page in the normal Worker.
const checkRoot="https://kharchasaathi.in/api/admin-auth/shop-check";
function controlledResponse(body,type,status=200){
  return new Response(body,{status,headers:{
    "Content-Type":type+"; charset=utf-8","Cache-Control":"private, no-store",
    "Content-Security-Policy":[
      "default-src 'none'","base-uri 'none'","form-action 'none'","frame-ancestors 'none'",
      "script-src 'self' https://www.gstatic.com/firebasejs/9.6.11/ https://accounts.google.com/gsi/client",
      "style-src 'unsafe-inline' https://accounts.google.com/gsi/style",
      "connect-src 'self' https://accounts.google.com/gsi/ https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com",
      "frame-src https://accounts.google.com/gsi/ https://kharchasaathi-main.firebaseapp.com/__/auth/"
    ].join("; "),
    "Cross-Origin-Opener-Policy":"same-origin-allow-popups","Referrer-Policy":"strict-origin-when-cross-origin",
    "X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","X-Robots-Tag":"noindex, nofollow"
  }});
}
export default {
  async fetch(request,env){
    if(request.method==="GET"){
      if(request.url===checkRoot)return controlledResponse(shopHtml,"text/html");
      if(request.url===checkRoot+".js")return controlledResponse(shopClient,"text/javascript");
      if(request.url===checkRoot+"/config"){
        // Only public Web metadata from the original Hosting project. No Worker settings.
        try{
          const result=await fetch("https://kharchasaathi-main.web.app/__/firebase/init.json",{
            redirect:"error",credentials:"omit",signal:AbortSignal.timeout(5000)
          });
          if(!result.ok||result.redirected)throw Error();
          const {projectId,authDomain,appId,apiKey}=await result.json();
          if(projectId!=="kharchasaathi-main"||authDomain!=="kharchasaathi-main.firebaseapp.com"||
              appId!=="1:116390837159:web:a9c45a99d933849f4c9482"||typeof apiKey!=="string"||!apiKey)throw Error();
          return controlledResponse(JSON.stringify({projectId,authDomain,appId,apiKey}),"application/json");
        }catch{return controlledResponse("{}","application/json",503);}
      }
    }
    return adminService.fetch(request,env);
  }
};
