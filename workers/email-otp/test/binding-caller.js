// Local Wrangler harness only. These requests never leave the test runtime.
export default {
  async fetch(request,env) {
    const {pathname}=new URL(request.url);
    if(pathname==="/private-test")return env.INTERNAL.fetch("https://local.test/run");
    if(pathname==="/disabled" || pathname==="/dashboard"){
      const target=pathname==="/disabled" ? env.DISABLED : env.DASHBOARD;
      return target.fetch("https://kharchasaathi.in/api/email-otp/send",{
        method:"POST",headers:{"Content-Type":"application/json","Origin":"https://kharchasaathi.in"},body:"{}"
      });
    }
    const destination=pathname==="/ordinary" ? env.ORDINARY :
      pathname==="/expired" ? env.EXPIRED : pathname==="/unset" ? env.UNSET :
      pathname==="/future" ? env.FUTURE : env.PRIVATE;
    const endpoint=pathname==="/unknown" ? "unknown" : "check";
    return destination.fetch("https://kharchasaathi.in/api/email-otp/"+endpoint,{
      method:"POST",headers:{"Content-Type":"application/json","Origin":"https://kharchasaathi.in"},body:"{}"
    });
  }
};
