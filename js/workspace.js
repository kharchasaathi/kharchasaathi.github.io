// Navigation only. Existing renderers and the profile's module list remain authoritative.
(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const more = byId("ksMoreSheet");
  const trigger = document.querySelector('[data-ks-bottom="more"]');
  const mobile = matchMedia("(max-width:900px)");
  const header = document.querySelector(".topbar");
  if (window.ResizeObserver) {
    new ResizeObserver(() => {
      document.body.style.setProperty("--header-bottom",header.offsetHeight+"px");
    }).observe(header);
  }
  const dock = document.querySelector(".ks-bottom-nav");
  const buttons = [...document.querySelectorAll("[data-ks-bottom]")];
  const sidebar = [...document.querySelectorAll(".tab[data-tab]")];
  const shortcuts = [...document.querySelectorAll("[data-jump],[data-module]")];
  const tool = new URLSearchParams(location.search).get("tool");
  const supported = ["financialOverview","stock","sales","creditBook","service","expenses"];
  let pending = supported.includes(tool) ? tool : null;
  function enabled(id) {
    const panel = byId(id);
    return panel && panel.classList.contains("section") && !panel.hidden;
  }
  function syncNavigation() {
    for (const link of shortcuts) link.hidden = !enabled(link.dataset.jump || link.dataset.module);
    for (const button of buttons) {
      const id = button.dataset.ksBottom;
      button.hidden = id !== "more" && !enabled(id);
    }
    dock.style.setProperty("--dock-count",buttons.filter(button=>!button.hidden).length);
    const label = window.ksBusinessProfile?.businessName;
    if (typeof label === "string" && label.trim()) byId("shopLabel").textContent = label;
    if (pending) {
      const target = pending;
      pending = null;
      if (enabled(target)) window.ksNavigateModule(target);
    }
    if (!document.querySelector(".section.active:not([hidden])")) window.ksNavigateModule("financialOverview");
  }

  window.ksSetBottomActive = target => {
    for (const item of [...buttons,...sidebar,...shortcuts]) {
      const id = item.dataset.tab || item.dataset.ksBottom || item.dataset.module || item.dataset.jump;
      const active = id===target || (id==="more" && !buttons.some(b=>b.dataset.ksBottom===target));
      if (active) item.setAttribute("aria-current","page");
      else item.removeAttribute("aria-current");
    }
    const khata=document.querySelector('[aria-label="Open Customer Khata Book"]');
    if (target==="creditBook") khata.setAttribute("aria-current","page");
    else khata.removeAttribute("aria-current");
  };
  window.ksNavigateModule = target => {
    if (!enabled(target)) return;
    pending = null;
    window.ksCloseMoreModules();
    window.switchTab(target);
    window.scrollTo({top:0,behavior:"instant"});
  };
  window.ksOpenMoreModules = () => {
    if (!mobile.matches) return;
    more.hidden=false;
    trigger.setAttribute("aria-expanded","true");
    byId("dismissMore").focus();
  };
  window.ksCloseMoreModules = () => {
    if (more.hidden) return;
    more.hidden=true;
    trigger.setAttribute("aria-expanded","false");
    trigger.focus({preventScroll:true});
  };
  trigger.setAttribute("aria-controls",more.id);
  trigger.setAttribute("aria-expanded","false");
  mobile.addEventListener("change",window.ksCloseMoreModules);
  document.addEventListener("keydown",e=>{
    if (more.hidden) return;
    if (e.key==="Escape") window.ksCloseMoreModules();
    if (e.key!=="Tab") return;
    const all=more.querySelectorAll("a[href],button:not([hidden])");
    const first=all[0],last=all[all.length-1];
    if ((e.shiftKey && document.activeElement===first) || (!e.shiftKey && document.activeElement===last)){
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });
  for (const link of shortcuts) {
    if (link.dataset.jump) link.onclick = () => window.ksNavigateModule(link.dataset.jump);
  }
  window.addEventListener("ks-modules-applied",syncNavigation);
  window.addEventListener("ks-business-profile-ready",syncNavigation);
  window.ksSetBottomActive(document.querySelector(".section.active")?.id);
  if (window.ksBusinessProfile?.onboardingCompleted) syncNavigation();
})();
