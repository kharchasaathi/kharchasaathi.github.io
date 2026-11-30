/* ======================================================
   🗂 types.js — Universal Category Manager
   CLOUD ONLY — EXISTING DATA MODEL PRESERVED
   ------------------------------------------------------
   ✔ Categories remain { id, name } records
   ✔ Existing stock/sales/wanting dropdowns preserved
   ✔ Used categories cannot be deleted
   ✔ No destructive bulk-clear action
====================================================== */

/* ------------------------------------------------------
   🔁 SAFE RENDER WRAPPER
------------------------------------------------------ */
function safeRenderTypes(){
  renderTypes();
  updateTypeDropdowns();
}

/* ------------------------------------------------------
   📊 CATEGORY USAGE
   Category names are referenced by existing records.
   Do not delete a category while any record uses it.
------------------------------------------------------ */
function getCategoryUsage(name){
  const stock = (window.stock || []).filter(item => item.type === name).length;
  const sales = (window.sales || []).filter(item => item.type === name).length;
  const wanting = (window.wanting || []).filter(item => item.type === name).length;

  return { stock, sales, wanting, total: stock + sales + wanting };
}

/* ------------------------------------------------------
   ➕ ADD CATEGORY
------------------------------------------------------ */
function addType(){
  const input = document.getElementById("typeName");
  if(!input) return;

  const name = input.value.trim();
  if(!name) return alert("Please enter a category name.");
  if(name.length > 60) return alert("Category names must be 60 characters or fewer.");

  window.types = Array.isArray(window.types) ? window.types : [];

  const exists = window.types.some(
    item => String(item?.name || "").trim().toLowerCase() === name.toLowerCase()
  );

  if(exists){
    alert("This category already exists. Choose it from your category list.");
    input.focus();
    return;
  }

  window.types.push({
    id: uid("type"),
    name,
    subcategories: []
  });

  saveTypes?.();
  safeRenderTypes();

  input.value = "";
  input.focus();
}

/* ------------------------------------------------------
   🗑 DELETE ONE UNUSED CATEGORY
------------------------------------------------------ */
function deleteCategory(index){
  const category = (window.types || [])[index];
  if(!category) return;

  const usage = getCategoryUsage(category.name);

  if(usage.total > 0){
    alert(
      "This category is already linked to existing records and cannot be deleted.\n\n" +
      "Stock records: " + usage.stock + "\n" +
      "Sales records: " + usage.sales + "\n" +
      "Purchase list records: " + usage.wanting + "\n\n" +
      "Your records are being protected."
    );
    safeRenderTypes();
    return;
  }

  if(!confirm('Delete the unused category "' + category.name + '"?')) return;

  window.types.splice(index, 1);
  saveTypes?.();
  safeRenderTypes();
}

/* ------------------------------------------------------
   📋 RENDER CATEGORIES
------------------------------------------------------ */
function renderTypes(){
  const list = document.getElementById("typeList");
  if(!list) return;

  const types = Array.isArray(window.types) ? window.types : [];
  const count = document.getElementById("categoryCount");

  if(count){
    count.textContent = types.length + (types.length === 1 ? " category" : " categories");
  }

  if(!types.length){
    list.innerHTML = `
      <div class="category-empty">
        <div style="font-size:28px;margin-bottom:7px;">🗂️</div>
        <strong>No categories added yet</strong>
        <div style="font-size:12px;margin-top:5px;">Add a category above, such as Grocery, Clothing or Electronics.</div>
      </div>
    `;
    return;
  }

  list.innerHTML = types.map((category, index) => {
    const name = String(category?.name || "");
    const usage = getCategoryUsage(name);
    const deleteTitle = usage.total
      ? "This category is used by existing records and cannot be deleted."
      : "Delete this unused category";

    const subcategories=Array.isArray(category.subcategories)?category.subcategories:[];
    return `
      <article class="category-card">
        <div class="category-card-top">
          <div class="category-card-name">📁 ${esc(name)}</div>
          <button
            type="button"
            class="category-card-action"
            data-delete-category="${index}"
            title="${esc(deleteTitle)}"
            ${usage.total ? "disabled" : ""}
          >Delete</button>
        </div>
        <div class="category-card-usage" aria-label="Category usage">
          <span class="category-usage-item">📦 Stock <strong>${usage.stock}</strong></span>
          <span class="category-usage-item">📈 Sales <strong>${usage.sales}</strong></span>
          <span class="category-usage-item">🛒 Wanting <strong>${usage.wanting}</strong></span>
        </div>
        <div class="category-subcategory-panel">
          <div class="category-subcategory-heading">
            <span>Subcategories</span>
            <span class="category-subcategory-count">${subcategories.length} added</span>
          </div>
          <div class="category-subcategory-list">
            ${subcategories.map(sub=>`<span class="category-subcategory-chip">${esc(sub)}</span>`).join("")||'<span class="category-subcategory-empty">No subcategories yet. Add one below.</span>'}
          </div>
          <div class="category-subcategory-add">
            <input type="text" maxlength="60" placeholder="e.g. Standard, Premium, Small, Large, Type A" aria-label="New subcategory for ${esc(name)}" data-subcategory-input="${index}">
            <button type="button" data-add-subcategory="${index}">＋ Add subcategory</button>
          </div>
        </div>
      </article>`
  }).join("");
}

/* ------------------------------------------------------
   🔽 UPDATE EXISTING DROPDOWNS
   Keep the existing category-name data model so Stock,
   Sales and Wanting continue to work without migration.
------------------------------------------------------ */
function updateTypeDropdowns(){
  const types = Array.isArray(window.types) ? window.types : [];

  const addStockType = document.getElementById("ptype");
  const filterStock = document.getElementById("filterType");
  const stockSubcategory = document.getElementById("psubcategory");
  const saleType = document.getElementById("saleType");
  const wantType = document.getElementById("wantType");
  const wantSubcategory = document.getElementById("wantSubcategory");

  const options = types
    .map(item => `<option value="${esc(item.name)}">${esc(item.name)}</option>`)
    .join("");

  if(addStockType){
    const selected=addStockType.value;
    addStockType.innerHTML = `<option value="">Select category</option>` + options;
    if(types.some(item=>item.name===selected))addStockType.value=selected;
  }

  if(stockSubcategory){
    const category=types.find(item=>item.name===addStockType?.value);
    const subs=Array.isArray(category?.subcategories)?category.subcategories:[];
    const selected=stockSubcategory.value;
    stockSubcategory.innerHTML='<option value="">Select subcategory (optional)</option>'+subs.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join("");
    if(subs.includes(selected))stockSubcategory.value=selected;
  }

  if(filterStock)
    filterStock.innerHTML = `<option value="all">All categories</option>` + options;

  if(saleType)
    saleType.innerHTML = `<option value="all">All categories</option>` + options;

  if(wantType){
    const selected=wantType.value;
    wantType.innerHTML = `<option value="">Select Type</option>` + options;
    if(types.some(item=>item.name===selected))wantType.value=selected;
  }
  if(wantSubcategory){
    const category=types.find(item=>item.name===wantType?.value);
    const subs=Array.isArray(category?.subcategories)?category.subcategories:[];
    const selected=wantSubcategory.value;
    wantSubcategory.innerHTML=`<option value="">Select subcategory (optional)</option>`+subs.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join("");
    if(subs.includes(selected))wantSubcategory.value=selected;
  }
}

/* ------------------------------------------------------
   🖱 EVENTS
------------------------------------------------------ */
document.addEventListener("click", event => {
  const addButton = event.target.closest("#addTypeBtn");
  if(addButton){
    addType();
    return;
  }

  const suggestion = event.target.closest("[data-category-suggestion]");
  if(suggestion){
    const input = document.getElementById("typeName");
    if(input){
      input.value = suggestion.dataset.categorySuggestion || "";
      input.focus();
    }
    return;
  }

  const addSubcategory = event.target.closest("[data-add-subcategory]");
  if(addSubcategory){
    const index=Number(addSubcategory.dataset.addSubcategory);
    const category=(window.types||[])[index];
    const input=document.querySelector(`[data-subcategory-input="${index}"]`);
    const name=String(input?.value||"").trim();
    if(!category||!name)return;
    category.subcategories=Array.isArray(category.subcategories)?category.subcategories:[];
    if(category.subcategories.some(x=>String(x).toLowerCase()===name.toLowerCase()))return alert("Subcategory already exists.");
    category.subcategories.push(name);saveTypes?.();safeRenderTypes();return;
  }
  const deleteButton = event.target.closest("[data-delete-category]");
  if(deleteButton && !deleteButton.disabled){
    deleteCategory(Number(deleteButton.dataset.deleteCategory));
  }
});

document.getElementById("wantType")?.addEventListener("change", () => {
  const sub=document.getElementById("wantSubcategory");
  if(sub)sub.value="";
  updateTypeDropdowns();
});

document.getElementById("ptype")?.addEventListener("change", () => {
  const sub=document.getElementById("psubcategory");
  if(sub)sub.value="";
  updateTypeDropdowns();
});

document.addEventListener("keydown", event => {
  if(event.key === "Enter" && event.target?.id === "typeName"){
    event.preventDefault();
    addType();
  }
});

/* ------------------------------------------------------
   ☁️ CLOUD SYNC LISTENER
------------------------------------------------------ */
window.addEventListener("cloud-data-loaded", () => {
  safeRenderTypes();
});

/* ------------------------------------------------------
   🚀 INIT
------------------------------------------------------ */
window.addEventListener("load", () => {
  safeRenderTypes();
  setTimeout(safeRenderTypes, 400);
  setTimeout(safeRenderTypes, 800);
});

/* Keep the existing global function names used elsewhere. */
window.renderTypes = renderTypes;
window.updateTypeDropdowns = updateTypeDropdowns;
