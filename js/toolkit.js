// The catalogue has no account data. Only a signed-in user gets direct module links.
(() => {
  "use strict";
  const tools = [
    ["sales","Sales","sales","Review sales, print bills and check unpaid balances.",
      "Filter by date, category or payment status","View profit and tax for recorded sales","Find outstanding credit across all dates"],
    ["creditBook","Khata Book","khata","Keep customer credit and repayments together.",
      "Record an opening balance for a customer","Apply part payments to outstanding dues","Review each customer's payment history"],
    ["ledger","Daily Ledger","ledger","Follow cash flow from opening to closing balance.",
      "Choose a date to review the day's entries","Compare income, expenses and withdrawals","Print or download a daily statement"],
    ["expenses","Expenses","wallet","See what you spent and where it went.",
      "Record a payment with a date and category","Add notes for future reference","Review spending for a selected day"],
    ["service","Service","service","Track jobs from the first visit to final payment.",
      "Open a job with the customer's details","Track materials, labour and advance payments","Review delivery and payment status"],
    ["financialOverview","Overview","overview","Check balances, profit and cash flow in one view.",
      "Check opening and counter balances","Compare cash and UPI collections","Review investments, withdrawals and tax"],
    ["stock","Stock","stock","Manage purchases and sell from available stock.",
      "Add products and purchase batches","Set a low-stock threshold","Choose a product for a cash or credit sale"]
  ];
  const el = id => document.getElementById(id);
  const shelf = el("shelf"), ribbon = el("ribbon"), stage = el("toolkit");
  const count = tools.length, middle = Math.floor(count/2);
  const small = matchMedia("(max-width: 760px)");
  const dashboard = "/tools/business-dashboard.html";
  let index = 0, detail = false, signedIn = false;
  let gesture, ignoreClick = false;
  const num = n => String(n).padStart(2,"0");
  const objects = tools.map(([,name,art],i) => {
    const obj = document.createElement("button");
    obj.className = "tool-object";
    obj.style.order = (i+middle)%count;
    obj.type = "button";
    obj.setAttribute("aria-label",name);
    const image = document.createElement("img");
    image.alt = "";
    image.src = "/icons/counter/"+art+".webp";
    image.draggable = false;
    image.width = image.height = 600;
    const label = document.createElement("span");
    label.textContent = name;
    obj.append(image,label);
    obj.addEventListener("pointerenter",e => {
      if (e.pointerType==="mouse" && !small.matches && !detail) select(i);
    });
    obj.addEventListener("click",() => {
      if (ignoreClick) return;
      const open = !small.matches || i===index;
      select(i);
      if (open) expand(true);
    });
    shelf.append(obj);
    const jump = document.createElement("button");
    jump.textContent = name;
    jump.addEventListener("click",() => {
      select(i);
      if (small.matches) stage.scrollIntoView({block:"nearest"});
    });
    ribbon.append(jump);
    return obj;
  });

  const label = text => window.KSLanguage?.phrase(text) || text;
  const url = path => window.KSLanguage?.url(path) || path;
  function links() {
    const [id,name] = tools[index];
    const entry = el("businessTool"), open = el("openTool");
    entry.href = signedIn ? dashboard : url("/login.html");
    entry.firstElementChild.textContent = label(signedIn ? "Dashboard" : "Log in");
    el("createShop").hidden = signedIn;
    open.href = signedIn ? (id==="ledger" ? "/tools/daily-ledger.html" : dashboard+"?tool="+id) : url("/login.html");
    open.firstElementChild.textContent = signedIn ? label("Open")+" "+label(name) : label("Log in to dashboard");
  }

  // Keep the active shortcut in the visible part of its horizontal strip.
  // Scrolling the strip itself leaves the page and the guide in place.
  function revealShortcut() {
    if (ribbon.scrollWidth <= ribbon.clientWidth) return;
    const strip = ribbon.getBoundingClientRect();
    const active = ribbon.children[index].getBoundingClientRect();
    const delta = active.left < strip.left + 8 ? active.left-strip.left-8
      : active.right > strip.right - 8 ? active.right-strip.right+8 : 0;
    if (delta) ribbon.scrollBy({left:delta,behavior:"instant"});
  }

  function position() {
    objects.forEach((obj,i) => {
      const offset = (i-index+middle+count)%count-middle;
      obj.style.setProperty("--offset",offset);
      obj.classList.toggle("far",Math.abs(offset)>1);
      obj.classList.toggle("picked",i===index);
      obj.tabIndex = small.matches && Math.abs(offset)>1 ? -1 : 0;
      obj.setAttribute("aria-pressed",String(i===index));
      ribbon.children[i].setAttribute("aria-pressed",String(i===index));
    });
    revealShortcut();
  }

  function select(i) {
    index = (i+count)%count;
    const [id,name,,intro,...tips] = tools[index];
    const lang = window.KSLanguage;
    const help = lang && lang.get()!=="en" && lang.isReviewed(lang.get()) ? lang.topic(id) : null;
    const [,summary,...uses] = help || [name,intro,...tips];
    el("position").textContent = num(index+1)+" / "+num(count);
    el("toolName").textContent = label(name);
    el("toolIntro").textContent = summary;
    el("toolUses").replaceChildren(...uses.map(use => {
      const li = document.createElement("li");
      li.textContent = use;
      return li;
    }));
    links();
    position();
  }

  function expand(show) {
    detail = show;
    stage.classList.toggle("detail",show);
    el("toolDetails").hidden = el("backTools").hidden = !show;
    el("inspectTool").hidden = el("collectionTitle").hidden = show;
    el("inspectTool").setAttribute("aria-expanded",String(show));
    shelf.inert = show;
    el(show ? "backTools" : "inspectTool").focus({preventScroll:true});
  }

  el("inspectTool").onclick = () => expand(true);
  el("backTools").onclick = () => expand(false);
  el("previousTool").onclick = () => select(index-1);
  el("nextTool").onclick = () => select(index+1);
  window.addEventListener("keydown",e => {
    if (e.target.closest("select,input,textarea,dialog") || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key==="Escape" && detail) expand(false);
    if (e.key==="ArrowLeft" || e.key==="ArrowRight") {
      e.preventDefault();
      select(index+(e.key==="ArrowRight"?1:-1));
      if (shelf.contains(document.activeElement)) objects[index].focus({preventScroll:true});
      if (ribbon.contains(document.activeElement)) ribbon.children[index].focus({preventScroll:true});
    }
  });
  stage.addEventListener("pointerdown",e => {
    ignoreClick = false;
    if (e.isPrimary && e.pointerType!=="mouse") gesture = {x:e.clientX,y:e.clientY};
  });
  stage.addEventListener("pointercancel",() => { gesture = null; });
  stage.addEventListener("pointerup",e => {
    if (!e.isPrimary || !gesture) return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    gesture=null;
    if (Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.4) {
      ignoreClick=true;
      select(index+(dx<0?1:-1));
      setTimeout(()=>{ignoreClick=false;},400);
    }
  });
  small.addEventListener("change",position);
  if (window.ResizeObserver) new ResizeObserver(revealShortcut).observe(ribbon);
  window.addEventListener("ks-language-changed",() => {
    el("languageCode").textContent=el("ksHomeLanguage").selectedOptions[0].textContent;
    tools.forEach(([,name],i) => {
      const title=label(name);
      objects[i].setAttribute("aria-label",title);
      objects[i].querySelector("span").textContent=title;
      ribbon.children[i].textContent=title;
    });
    select(index);
  });
  window.auth?.onAuthStateChanged(user => {
    signedIn=Boolean(user);
    links();
  });
  select(0);
})();
