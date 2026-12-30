// Local Wrangler harness only. These requests never leave the test runtime.
export default {
  async fetch(request,env) {
    const {pathname}=new URL(request.url);
    const destination=pathname==="/ordinary" ? env.ORDINARY : env.PRIVATE;
    const endpoint=pathname==="/unknown" ? "unknown" : "check";
    return destination.fetch("https://kharchasaathi.in/api/email-otp/"+endpoint,{
      method:"POST",headers:{"Content-Type":"application/json","Origin":"https://kharchasaathi.in"},body:"{}"
    });
  }
};
