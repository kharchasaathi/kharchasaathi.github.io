// Set this to the deployed Cloudflare Worker URL ending in .workers.dev.
// Keep this value public; never put API keys or service-account credentials here.
window.KS_EMAIL_OTP_WORKER_URL = "";

// Keep disabled until each provider has passed its own release review.
// Endpoint must be a reviewed public origin without credentials, path or query.
window.KS_WHATSAPP_OTP_ENABLED = false;
window.ksEmailEndpoint = function () {
  try {
    const url=new URL(window.KS_EMAIL_OTP_WORKER_URL);
    if(url.protocol!=="https:" || url.username || url.password || url.port || url.href!==url.origin+"/") return "";
    if(!url.hostname.endsWith(".workers.dev") && url.origin!==location.origin) return "";
    return url.origin;
  } catch {return "";}
};
