// Enabling this flag is a separate release after the same-origin Worker is ready.
// Query strings, local storage and account values cannot enable a test server.
(() => {
  const released = false;
  const enabled = released && location.origin === "https://kharchasaathi.in";
  async function request(user, otp) {
    const current = () => user && user === window.auth?.currentUser && user.uid && !user.emailVerified;
    if (!enabled || !current()) throw Error("Unavailable");
    const verify = otp !== undefined;
    if (verify && (typeof otp !== "string" || !/^[0-9]{6}$/.test(otp))) throw Error("Invalid code");
    const token = await user.getIdToken(true);
    if (!current() || !token) throw Error("Session changed");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 40000);
    try {
      const response = await fetch(verify ? "/api/email-otp/verify" : "/api/email-otp/send", {
        method:"POST", mode:"same-origin", credentials:"omit", redirect:"error",
        cache:"no-store", referrerPolicy:"no-referrer", signal:controller.signal,
        headers:{"Content-Type":"application/json", Authorization:"Bearer "+token},
        body:JSON.stringify(verify ? {otp} : {})
      });
      if (response.status !== 200 || (await response.json()).ok !== true || !current())
        throw Error("Could not confirm", {cause:response.status});
    } finally {
      clearTimeout(timeout);
    }
  }
  window.ksRegistrationCode = Object.freeze({enabled, send:user=>request(user),
    verify:(user,otp)=>request(user,otp ?? "")});
})();
