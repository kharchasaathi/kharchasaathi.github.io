// Blank until a reviewed HTTPS origin, Worker, sender and trial policy are ready.
// A public setting cannot authorize a customer or grant a trial.
(() => {
  const approvedOrigin = "";
  window.KS_WHATSAPP_OTP_ENABLED = false;
  window.ksEmailEndpoint = function () {
    if (!approvedOrigin || !approvedOrigin.startsWith("https://") ||
        approvedOrigin !== location.origin) return "";
    return approvedOrigin + "/api/email-otp";
  };
})();
