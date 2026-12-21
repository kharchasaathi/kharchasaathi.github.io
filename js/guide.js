/* Read-only help. No navigation, data writes or business event handlers. */
(() => {
  "use strict";
  const lang = window.KSLanguage;
  const trigger = document.getElementById("ksGuideOpen");
  if (!lang || !trigger) return;

  const topics = Object.keys(window.KSShopCopy.guides.en);
  const dialog = document.createElement("dialog");
  dialog.id = "ksGuide";
  dialog.setAttribute("aria-labelledby", "ksGuideTitle");
  dialog.innerHTML = `
    <header>
      <div><span>KharchaSaathi</span><h2 id="ksGuideTitle"></h2></div>
      <button type="button" class="guide-close" autofocus>×</button>
    </header>
    <div class="guide-paper">
      <div class="guide-controls">
        <label><span></span><select id="ksGuideTopic"></select></label>
        <label><span></span><select id="ksGuideLanguage"></select></label>
      </div>
      <article aria-live="polite" aria-atomic="true">
        <small></small>
        <h3></h3><p></p>
        <h4></h4><ol></ol>
      </article>
    </div>
    <footer><button type="button" class="guide-back"></button><button type="button" class="guide-next"></button></footer>`;
  document.body.append(dialog);
  const get = selector => dialog.querySelector(selector);
  const topic = get("#ksGuideTopic");
  const language = get("#ksGuideLanguage");
  const back = get(".guide-back");
  const next = get(".guide-next");
  const close = get(".guide-close");
  for (const [code, name] of lang.languages) language.add(new Option(name, code));

  function render(id) {
    const index = Math.max(0, topics.indexOf(id));
    const code = language.value;
    const text = key => lang.phrase(key, code);
    dialog.lang = code;
    dialog.dir = "ltr";
    get("h2").textContent = text("User guide");
    close.setAttribute("aria-label",text("Close"));
    get("label:first-child span").textContent = text("Topic");
    get("label:last-child span").textContent = text("Language");
    topic.replaceChildren(...topics.map(key => new Option(lang.topic(key,code)[0],key)));
    topic.selectedIndex = index;
    const [name, benefit, ...steps] = lang.topic(topic.value, code);
    get("small").textContent = String(index+1).padStart(2, "0")+" / "+topics.length;
    get("h3").textContent = name;
    get("p").textContent = benefit;
    get("h4").textContent = text("How to use it");
    get("ol").replaceChildren(...steps.map(step => {
      const item = document.createElement("li");
      item.textContent = step;
      return item;
    }));
    get("article").classList.toggle("caution", topic.value==="reset");
    back.textContent = "← "+text("Back");
    next.textContent = text("Next")+" →";
    back.disabled = index===0;
    next.disabled = index===topics.length-1;
    get(".guide-paper").scrollTop = 0;
  }

  function openGuide(id) {
    language.value = lang.isReviewed(lang.get()) ? lang.get() : "en";
    render(id);
    dialog.showModal();
  }
  trigger.onclick = () => openGuide(document.querySelector(".section.active:not([hidden])")?.id || trigger.dataset.topic);
  document.addEventListener("click", event => {
    if (event.target.closest("#ksSetupGuide")) openGuide("profile");
  });
  close.onclick = () => dialog.close();
  topic.onchange = language.onchange = () => render(topic.value);
  back.onclick = () => render(topics[topic.selectedIndex-1]);
  next.onclick = () => render(topics[topic.selectedIndex+1]);
  dialog.addEventListener("keydown",event => {
    event.stopPropagation();
    if (event.target.tagName==="SELECT" || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key==="ArrowRight") next.click();
    if (event.key==="ArrowLeft") back.click();
  });
})();
