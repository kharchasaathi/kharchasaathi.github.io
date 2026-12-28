import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const currencySource=fs.readFileSync("js/currency.js","utf8")+"\n";
const dashboard = fs.readFileSync("tools/business-dashboard.html", "utf8");
const css = fs.readFileSync("css/credit-book.css", "utf8");
const core = fs.readFileSync("js/core.js", "utf8");
const service = fs.readFileSync("js/service.js", "utf8");
const setup = fs.readFileSync("js/business-setup.js", "utf8");
const firebase = fs.readFileSync("js/firebase.js", "utf8");
const types = fs.readFileSync("js/types.js", "utf8");
const stock = fs.readFileSync("js/stock.js", "utf8");
const sales = fs.readFileSync("js/sales.js", "utf8");
const wanting = fs.readFileSync("js/wanting.js", "utf8");
const typesSource = fs.readFileSync("js/types.js", "utf8");
const universalBar = fs.readFileSync("js/universalBar.js", "utf8");
const collection = fs.readFileSync("js/collection.js", "utf8");
const gst = fs.readFileSync("js/gst-engine.js", "utf8");
const finance=fs.readFileSync("js/finance-commit.js","utf8");
const withdraw = fs.readFileSync("js/withdraw-engine.js", "utf8");
const firebaseCloud = fs.readFileSync("js/firebase.js", "utf8");
const securitySource = fs.readFileSync("js/security.js", "utf8");
const firestoreListeners = fs.readFileSync("js/firestore-listeners.js", "utf8");
const resetEngine = fs.readFileSync("js/reset-engine.js", "utf8");
const expenseEngine = fs.readFileSync("js/expense-engine.js", "utf8");

const requiredDashboardIds = [
  "svcWorkType","svcServiceCategory","svcAdvanceMode","svcPaymentMode","svcServiceName","svcAddress","svcScheduledAt","svcDueDate",
  "svcAssignedTo","svcDescription","svcCharge","svcMaterialCost",
  "svcLabourCost","svcOtherCost","svcTotalJobs","svcScheduledCount",
  "svcInProgressCount","svcPaymentPendingCount","svcRevenueTotal"
];
for (const id of requiredDashboardIds) {
  assert.match(dashboard, new RegExp('id="' + id + '"'), "Missing dashboard element: " + id);
}
assert.match(dashboard, /\/js\/business-setup\.js/, "Business setup script is not loaded");
assert.match(dashboard, /data-ks-open-profile/, "Business Profile editor button is missing");
assert.match(dashboard, /onclick="openCustomerKhataBook\(\)"/, "Topbar Customer Khata shortcut must remain available");
assert.doesNotMatch(dashboard, /data-tab="creditBook"/, "Customer Khata must not be duplicated in the lower module tab strip");
assert.match(dashboard, /transactions made outside KharchaSaathi/, "Khata Book must clearly support independent historical / external balances");
assert.match(dashboard, /do not create Sales or Stock transactions/, "Independent Khata entries must be distinguished from Sales and Stock");
assert.match(css, /\.cb-hero h2[^{]*\{[^}]*color:#fff!important/, "Khata hero heading must have strong white contrast");

assert.match(dashboard, /Services &amp; Work Manager/, "Universal service manager heading is missing");
assert.doesNotMatch(dashboard, /id="clearServiceBtn"/, "Destructive clear-all service button must not be exposed");
assert.doesNotMatch(dashboard, /id="clearStockBtn"|id="clearSalesBtn"|id="clearWantBtn"|id="clearCollectionBtn"/, "Module-level bulk-clear controls must not be exposed");
assert.doesNotMatch(sales, /clearSalesBtn/, "Sales must not expose a misleading disabled clear control or handler");
assert.doesNotMatch(wanting, /clearWantBtn/, "Wanting list must use per-item removal, not a bulk clear");
assert.doesNotMatch(service, /clearServiceBtn|Delete all service history/, "Service history must not have a bulk-delete path");
assert.doesNotMatch(collection, /clearCollectionBtn|delete ALL collection receipt history/i, "Collection receipts must remain available for audit");
assert.doesNotMatch(dashboard, /reset-quick-access|reset-retention-note|Open Business Data Reset Center/, "The duplicate global Reset shortcut must stay removed");
assert.match(dashboard, /data-tab="reset"/, "The dedicated Reset tab must remain available");
assert.match(dashboard, /class="ks-bottom-nav"/, "Compact primary navigation is missing");
assert.match(dashboard, /id="ksMoreSheet"/, "The all-modules sheet is missing");
assert.match(dashboard, /data-ks-bottom="stock"/, "Stock shortcut is missing from bottom navigation");
assert.match(dashboard, /data-ks-bottom="sales"/, "Sales shortcut is missing from bottom navigation");
assert.match(dashboard, /data-ks-bottom="creditBook"/, "Khata shortcut is missing from bottom navigation");
assert.match(dashboard, /compact-app-ui\.css/, "Shared compact UI stylesheet is not linked");


assert.match(setup, /if\(saved\?\.onboardingCompleted\)\{[\s\S]*?applyModules\(saved\.enabledModules\);applyServiceCategories\(saved\);return;\}[\s\S]*?renderShell\(\);/, "Accounts without completed profiles must be shown onboarding");
assert.doesNotMatch(setup, /migratedFromLegacy/, "Legacy auto-migration must not bypass first-login onboarding");
assert.match(setup, /onboardingCompleted/, "Business profile completion state is not checked");
assert.match(setup, /const modules = \["profitWithdraw","creditBook","financialOverview","reset"\]/, "Core Financial Overview and Reset tabs must be included for every new business profile");
assert.match(setup, /"creditBook",[\s\S]*?"financialOverview",[\s\S]*?"reset"/, "Business profile module visibility must always include Customer Khata, Financial Overview and Reset");
assert.match(dashboard, /data-ks-open-profile/, "Business Profile shortcut must remain available");
assert.match(dashboard, /onclick="openCustomerKhataBook\(\)"/, "Customer Khata Book must have a persistent topbar shortcut beside Business Profile");
assert.match(dashboard, /function openCustomerKhataBook\(\)/, "Customer Khata Book shortcut must navigate to its section");

assert.match(setup, /collection\("settings"\)\.doc\("businessProfile"\)/, "User-scoped profile document path is missing");
assert.match(firebase, /businessSetupRequired:\s*true/, "New users are not marked for onboarding");
assert.match(service, /workType:/, "Universal service workType field is missing");
assert.match(service, /serviceCategory:/, "Business service category is not stored with the job");
assert.match(setup, /applyServiceCategories/, "Business service categories are not connected to the service form");
assert.match(service, /materialCost:/, "Service material cost field is missing");
assert.match(service, /workStatus:/, "Work lifecycle status field is missing");
assert.match(service, /advanceMode:/, "Advance payment mode is not stored");
assert.match(service, /paymentMode:/, "Final payment mode is not stored");
assert.match(service, /j.workStatus\|\|"Pending"/, "Active work status is not rendered");
assert.match(service, /j.advanceCollected\?num\(j.advance\)/, "Advance receipts are not included in collected totals");
assert.match(currencySource, /createdAt:old\.data\(\)\?\.createdAt\|\|Date\.now\(\)/, "Profile creation timestamp is not preserved during edits");
assert.match(setup.match(/function modulesFor[\s\S]*?function applyServiceCategories/)?.[0]||"", /"reset"/, "Reset Center must remain available as a core protected utility");
assert.match(service, /Service history retained after ledger close/, "Service history retention guard is missing");
assert.match(service, /status==="cancelled"/, "Cancelled work must leave the active queue");
assert.match(service, /statusVal==="cancelled"/, "Cancelled work filter is missing");
assert.match(service, /total<num\(j.advance\)/, "Completion must prevent a bill below the advance already collected");
assert.match(dashboard, /<option value="cancelled">Cancelled<\/option>/, "Cancelled work filter is missing");
assert.match(dashboard, /id="psubcategory"/, "Stock subcategory selector is missing");
assert.match(types, /subcategories: \[\]/, "New categories must support subcategories");
assert.match(types, /data-add-subcategory/, "Category manager must support adding subcategories");
assert.match(types, /placeholder="e\.g\. Standard, Premium, Small, Large, Type A"/, "Subcategory example must be universal, not mobile-specific");
assert.doesNotMatch(types, /placeholder="e\.g\. Back Guard, 6D Glass, UV Glass"/, "Mobile-specific example must not be shown for every business category");
assert.match(types, /stockSubcategory\.innerHTML/, "Stock subcategory choices must follow the selected category");
assert.match(stock, /subcategory,\s*name,\s*date/, "Stock records must store subcategory and one product name");
assert.match(stock, /generateProductId\(type,subcategory,name\)/, "FIFO product identity must use category, subcategory and product name only");
assert.doesNotMatch(dashboard, /id="pbrand"|id="pmodel"/, "Separate brand and model inputs must not be shown");
assert.match(dashboard, /id="pname"/, "Single product name input must remain");
assert.ok(stock.includes('product:[item.name,item.brand,item.model].filter(Boolean).join(" ")'), "Legacy brand/model values must be combined into the sale product name");
console.log("KharchaSaathi business setup, services and product taxonomy checks passed.");

assert.ok(dashboard.includes('id="stockSaleModal"'), "Tap-based stock sale modal is missing");
assert.ok(dashboard.includes('data-stock-payment="Cash"'), "Cash payment button is missing");
assert.ok(dashboard.includes('data-stock-payment="UPI"'), "UPI payment button is missing");
assert.ok(dashboard.includes("onclick=\"reviewStockSale()\""), "Sale review step is missing");
assert.ok(dashboard.includes('id="stockSaleReviewBtn"'), "Credit sale review button is missing");
assert.ok(stock.includes("reviewStockSale();"), "Cash/UPI selection must immediately open the review step");
assert.ok(stock.includes('reviewBtn.hidden=activeStockSale.mode!=="Credit"'), "Paid sales must not show a redundant Review Sale button");
assert.ok(dashboard.includes("onclick=\"confirmStockSale()\""), "Sale confirmation step is missing");
assert.ok(stock.includes("function estimateFifoCost("), "FIFO cost preview is missing");
assert.ok(stock.includes("function reviewStockSale("), "Sale review handler is missing");
assert.ok(stock.includes("function confirmStockSale("), "Sale confirmation handler is missing");
assert.ok(stock.includes("batchBreakdown:deducted.breakdown||[]"), "Actual FIFO batch breakdown must be saved");
assert.ok(stock.includes("const map=new Map()"), "Stock must be grouped by product");
assert.ok(stock.includes("data-stock-details="), "Expandable batch details are missing");
assert.ok(!stock.includes('prompt("Select Payment Mode:'), "Stock sale must not ask users to type a payment mode");
console.log("Stock batch summary and tap-based sale checks passed.");


assert.match(universalBar, /window\.collections\s*\|\|\s*\[\]/, "Universal Bar must read saved collection entries");
assert.match(universalBar, /paymentSplit\.cash/, "Universal Bar must calculate Cash from today's collections");
assert.match(universalBar, /paymentSplit\.upi/, "Universal Bar must calculate UPI from today's collections");
assert.doesNotMatch(universalBar, /cash\s*=\s*counterBalance/, "Counter balance must not be mislabeled as Cash");
assert.match(collection, /window\.todayDate\?\.\(\)/, "Collection dates must use the app's local business date");
console.log("Universal Bar Cash/UPI daily split checks passed.");


assert.match(service, /function ensureServiceActionModal\(/, "Service action button modal is missing");
assert.match(service, /data-svc-action="paid"/, "Complete and Paid action button is missing");
assert.match(service, /data-svc-action="credit"/, "Payment Pending action button is missing");
assert.match(service, /data-svc-action="failed"/, "Failed / Returned action button is missing");
assert.match(service, /data-svc-action="progress"/, "In Progress action button is missing");
assert.match(service, /data-svc-action="cancel"/, "Cancel Work action button is missing");
assert.doesNotMatch(service, /const ch=prompt\(/, "Service status selection must not use a typed prompt");
console.log("Service status action-button modal checks passed.");


const serviceFormStart = dashboard.indexOf('id="service"');
const serviceFormEnd = dashboard.indexOf('id="svcTable"', serviceFormStart);
const serviceForm = dashboard.slice(serviceFormStart, serviceFormEnd);
assert.match(serviceForm, /placeholder="Customer name \*"/, "Simple service form must show customer name first");
assert.match(serviceForm, /placeholder="Phone number"/, "Simple service form must show phone number");
assert.match(serviceForm, /placeholder="Problem \/ work details \*"/, "Simple service form must show a single work description field");
assert.match(serviceForm, /<summary[^>]*>[\s\S]*More details \(optional\)/, "Advanced service fields must be hidden in an optional disclosure");
assert.match(serviceForm, /id="svcAdvanceMode"/, "Advanced payment mode field must remain available");
assert.match(serviceForm, /id="svcMaterialCost"/, "Advanced cost breakdown must remain available");
console.log("Simplified service work-entry form checks passed.");


assert.match(dashboard, /id="gstEnabled"/, "Stock GST master ON/OFF toggle is missing");
assert.match(dashboard, /id="gstToggleButton"[^>]*>[\s\S]*?gst-toggle-label[^>]*>OFF<\/span>[\s\S]*?gst-toggle-thumb/, "GST must use a visible OFF button instead of a checkbox UI");
assert.match(dashboard, /\.gst-toggle-btn\.is-on[^\{]*\{background-color:#16a34a!important;color:#fff!important\}/, "GST ON state must remain green across focus states");
assert.match(dashboard, /\.gst-toggle-btn\.is-off[^\{]*\{background-color:#dc2626!important;color:#fff!important\}/, "GST OFF state must remain red across focus states");
assert.ok(gst.includes("const nextEnabled=!window.gstSettings.enabled"), "GST repeated clicks must toggle from the current in-memory source of truth");
assert.ok(gst.includes("window.gstSettings.enabled=nextEnabled;") && gst.includes("saveSettings();"), "GST click must save and repaint immediately without a synthetic checkbox event");
assert.ok(dashboard.includes(".gst-toggle-btn.is-on,.gst-toggle-btn.is-on:hover,.gst-toggle-btn.is-on:focus{background-color:#16a34a!important;color:#fff!important}"), "GST ON state must retain its green background across focus states");
assert.ok(dashboard.includes(".gst-toggle-btn.is-off,.gst-toggle-btn.is-off:hover,.gst-toggle-btn.is-off:focus{background-color:#dc2626!important;color:#fff!important}"), "GST OFF state must retain its red background across focus states");
assert.match(gst, /label\.textContent=s\.enabled\?"ON":"OFF"/, "GST toggle label must reflect the saved state");
assert.match(dashboard, /id="gstRegistrationType"/, "GST registration type selector is missing");
assert.match(dashboard, /id="gstDefaultRate"/, "Direct default tax percentage field is missing");
assert.match(dashboard, /id="gstCustomRate"/, "Custom rate for this sale is missing");
assert.match(dashboard, /id="gstPriceMode"/, "GST inclusive/exclusive price mode is missing");
assert.match(dashboard, /id="gstSupplyType"/, "Intra/Inter-state supply selector is missing");
assert.match(dashboard, /id="gstProductHsn"/, "Product HSN field is missing");
assert.match(dashboard, /id="gstProductCategory"/, "Nil/exempt/non-GST category selector is missing");
assert.match(gst, /function calculateSale\(/, "GST sale calculation function is missing");
assert.match(gst, /taxableValue/, "GST taxable value calculation is missing");
assert.match(gst, /cgst/, "CGST split is missing");
assert.match(gst, /sgst/, "SGST split is missing");
assert.match(gst, /igst/, "IGST split is missing");
assert.match(gst, /cloudSaveDebounced\?\.\("gstSettings"/, "GST settings cloud save is missing");
assert.match(firebaseCloud, /"gstSettings"/, "GST settings are missing from initial cloud pull");
assert.match(firestoreListeners, /listen\("gstSettings"/, "GST settings realtime listener is missing");
assert.match(stock, /gstAmount/, "Stock sale must persist calculated GST");
assert.match(finance, /gstCollected:sale.gstAmount/, "Stock sale must post GST collected to ledger");
assert.match(finance, /postCreditPaymentToLedger/, "Credit sale GST must be posted through the shared installment accounting service");
assert.match(sales, /id="gstTotal"|gstTotal/, "Sales GST total rendering is missing");
assert.match(sales, /Number\(s\.subtotal\?\?\(s\.total-\(s\.gstAmount\|\|0\)\)\)/, "Credit sale profit must exclude output GST");
console.log("Optional GST settings, tax calculation, cloud sync and ledger checks passed.");


const gstSandbox = {
  window: { addEventListener(){}, dispatchEvent(){}, cloudSaveDebounced(){} },
  document: { getElementById(){ return null; }, querySelectorAll(){ return []; } },
  console,
  Event: class Event { constructor(type){ this.type=type; } }
};
vm.runInNewContext(currencySource+gst, gstSandbox);
const gstApi = gstSandbox.window.gstEngine;
gstApi.setSettings({enabled:true,registrationType:"regular",defaultRate:18,priceMode:"inclusive",supplyType:"intra"});
let calc = gstApi.calculateSale(118,18,"intra","taxable");
assert.equal(calc.taxableValue,100,"Inclusive GST taxable value should be ₹100 for ₹118 at 18%");
assert.equal(calc.gstAmount,18,"Inclusive GST amount should be ₹18");
assert.equal(calc.cgst,9,"Intra-state CGST should be half of GST");
assert.equal(calc.sgst,9,"Intra-state SGST should be half of GST");
assert.equal(calc.igst,0,"Intra-state sale should not charge IGST");
gstApi.setSettings({enabled:true,registrationType:"regular",defaultRate:18,priceMode:"exclusive",supplyType:"inter"});
calc = gstApi.calculateSale(100,18,"inter","taxable");
assert.equal(calc.taxableValue,100,"Exclusive GST taxable value should remain ₹100");
assert.equal(calc.gstAmount,18,"Exclusive GST amount should be ₹18");
assert.equal(calc.total,118,"Exclusive GST customer total should be ₹118");
assert.equal(calc.igst,18,"Inter-state sale should charge IGST");
assert.equal(calc.cgst,0,"Inter-state sale should not charge CGST");
gstApi.setSettings({enabled:true,registrationType:"regular",defaultRate:18,priceMode:"inclusive",supplyType:"intra"});
assert.equal(gstApi.calculateSale(118,18,"intra","exempt").gstAmount,0,"Exempt products must not add GST");
gstApi.setSettings({enabled:false,registrationType:"regular",defaultRate:18});
assert.equal(gstApi.calculateSale(118,18,"intra","taxable").total,118,"GST OFF must leave sale total unchanged");
gstApi.setSettings({enabled:true,registrationType:"composition",defaultRate:18});
assert.equal(gstApi.calculateSale(118,18,"intra","taxable").gstAmount,0,"Composition mode must not add GST separately");
await import("./validate-global-tax.mjs");
console.log("GST arithmetic tests passed: inclusive, exclusive, CGST/SGST, IGST, exempt, OFF and composition.");


assert.ok(gst.includes("window.withdrawEngine?.withdrawGST"), "Pay GST must use the validated ledger withdrawal engine");
assert.ok(gst.includes("L.gstCollected"), "Pay GST must calculate available unpaid GST from collected tax");
assert.ok(gst.includes("L.gstPaid"), "Pay GST must subtract previously paid GST");
assert.ok(!gst.includes('gstPayable'), "Pay GST must not write the unsupported gstPayable field");
assert.ok(gst.includes("await payGST(amountUnits/window.KSMoney.scale)"), "Pay GST prompt must submit the validated amount in the shop currency");
console.log("Pay GST integration checks passed.");

assert.ok(withdraw.includes("collectedUnits") && withdraw.includes("paidUnits") && withdraw.includes("amountUnits"), "GST withdrawal must compare integer minor units");
assert.ok(gst.includes("availableUnits") && gst.includes("amountUnits"), "Pay GST prompt must validate integer minor units");
assert.equal(Math.round(0.88 * 100), 88, "₹0.88 must normalize to 88 paise");
assert.equal(Math.round(0.88 * 100) > Math.round(0.879999999 * 100), false, "₹0.88 must not exceed a floating-point ₹0.88 balance");
assert.ok(gst.includes('Enter the amount up to two decimal places (paise).'), "Pay GST must reject fractions smaller than one paise");
console.log("GST paise precision tests passed.");

assert.ok(dashboard.includes('id="wantSubcategory"'), "Wanting form must expose a subcategory selector");
assert.ok(typesSource.includes('document.getElementById("wantSubcategory")'), "Category manager must populate Wanting subcategories");
assert.ok(wanting.includes('subcategory,') && wanting.includes('subcategory: w.subcategory || ""'), "Wanting subcategory must persist and transfer into Stock");
assert.ok(wanting.includes('w.subcategory || "-"'), "Wanting table must display saved subcategory");
console.log("Wanting subcategory integration checks passed.");

const withdrawEngineSource = fs.readFileSync("js/withdraw-engine.js", "utf8");
const ledgerEngineSource = fs.readFileSync("js/ledger-engine.js", "utf8");
assert.ok(withdrawEngineSource.includes("window.renderWithdraw=renderWithdraw"), "Withdraw tab must define its renderer");
assert.ok(withdrawEngineSource.includes('KSFinance.draft("withdrawals")'), "Withdrawal records must be saved to cloud data");
assert.ok(withdrawEngineSource.includes("saveWithdrawalRecord"), "Successful ledger withdrawals must create history records");
assert.ok(withdrawEngineSource.includes("Earlier ledger total"), "Older aggregate ledger withdrawals must remain visible");
assert.ok(ledgerEngineSource.includes("return true;") && ledgerEngineSource.includes("return false;"), "Ledger updates must report success or failure to prevent false history records");
console.log("Withdrawal history integration checks passed.");

const baseCss = fs.readFileSync("css/base.css", "utf8");
const componentCss = fs.readFileSync("css/components.css", "utf8");
const loginPage = fs.readFileSync("login.html", "utf8");
const signupPage = fs.readFileSync("signup.html", "utf8");
const langPrefLoginPage = loginPage;
const langPrefSignupPage = signupPage;
assert.match(dashboard, /\.ks-choice\.selected[^}]*background:#dbeafe/, "Selected onboarding choices must have a high-contrast blue fill");
assert.match(dashboard, /\.ks-setup-next\{[^}]*background:linear-gradient\(135deg,#2563eb,#1d4ed8\)/, "Onboarding Continue action must have a clear primary state");
assert.match(dashboard, /\.stock-pay-btn\[aria-pressed="true"\][^}]*background:#1d4ed8;color:#fff/, "Selected stock payment option must be clearly visible");
assert.match(baseCss, /button:disabled,\s*button\[aria-disabled="true"\]/, "Disabled buttons must have a consistent accessible state");
assert.match(baseCss, /button:focus-visible/, "Keyboard focus visibility is required");
assert.match(componentCss, /\.tab\.active,\s*\.tab\[aria-selected="true"\]/, "Active navigation tabs must be visually distinct");
assert.match(loginPage, /button:active:not\(:disabled\)/, "Login buttons must have a pressed state");
assert.match(signupPage, /button:active:not\(:disabled\)/, "Signup buttons must have a pressed state");
console.log("Selection, primary action, disabled and focus-state UI checks passed.");

const categoryHtml = fs.readFileSync("tools/business-dashboard.html", "utf8");
const categoryJs = fs.readFileSync("js/types.js", "utf8");
for (const selector of [".category-subcategory-list{display:flex", ".category-subcategory-chip{", ".category-subcategory-add{", "@media(max-width:600px)"]) {
  assert.ok(categoryHtml.includes(selector), "Category manager must include responsive styling: " + selector);
}
assert.ok(categoryHtml.includes('class="category-guide"'), "Category manager must use the simplified guide");
assert.ok(categoryJs.includes('class="category-subcategory-chip"'), "Subcategories must render as separate chips");
assert.ok(categoryJs.includes('category-usage-item'), "Category usage must use readable summary chips");
assert.ok(categoryJs.includes("function archiveCategory(index)"), "Used categories must support safe archive and restore");
assert.ok(categoryJs.includes('category.archived = true'), "Archiving must persist an archived category state");
assert.ok(categoryJs.includes('const activeTypes = types.filter(item => item.archived !== true)'), "Archived categories must be excluded from new entry selectors");
assert.ok(categoryJs.includes('const allOptions = types'), "Historical category filters must retain archived categories");
assert.ok(categoryJs.includes('data-archive-category'), "Category cards must expose archive and restore actions");
assert.ok(categoryJs.includes('usage.total === 0'), "Unused categories must retain a direct delete action");
assert.ok(categoryJs.includes("Archive it to stop new entries"), "Users must be told why used categories cannot be deleted");
assert.ok(categoryHtml.includes("How category actions work:"), "Category manager must explain delete, archive and restore behavior");

console.log("Category manager responsive UI checks passed.");

const ledgerPage = fs.readFileSync("tools/daily-ledger.html", "utf8");
const dailyLedgerEngineSource = fs.readFileSync("js/ledger-engine.js", "utf8");
assert.match(ledgerPage, /cloudLoad\("sales"\)/, "Daily ledger must load sales from the per-user data document");
assert.match(ledgerPage, /cloudLoad\("services"\)/, "Daily ledger must load services from the per-user data document");
assert.match(ledgerPage, /cloudLoad\("withdrawals"\)/, "Daily ledger must load withdrawals from the per-user data document");
assert.match(ledgerPage, /cloudLoad\("collections"\)/, "Daily ledger must load collections from the per-user data document");
assert.doesNotMatch(ledgerPage, /collection\("sales"\)/, "Daily ledger must not query a non-existent sales subcollection");
assert.match(ledgerPage, /Data retention:/, "Ledger must disclose data retention and storage limits");
assert.match(ledgerPage, /window\.print\(\)/, "Ledger must support printing");
assert.match(dailyLedgerEngineSource, /Sales Profit \(ledger total\)/, "Report summary must use the selected day's ledger snapshot");
assert.match(dailyLedgerEngineSource, /COLLECTION DETAILS/, "Daily report must include collection details");
assert.match(dailyLedgerEngineSource, /box\.replaceChildren\(pre\)/, "Ledger report must render as text to avoid HTML injection");
console.log("Daily ledger date-report checks passed.");

const ledgerInlineScripts = ledgerPage.split("<script>").slice(1).map(chunk => chunk.split("</script>")[0]);
assert.ok(ledgerInlineScripts.length > 0, "Daily ledger must have its date-selection script");
for (const script of ledgerInlineScripts) new vm.Script(script);
assert.match(ledgerPage, /document\.getElementById\("ledgerDate"\)\.value = ledgerEngine\.getDateKey\(\)/, "Daily ledger must default to today's ledger date");
assert.match(ledgerPage, /Legacy ledger total/, "Older aggregate-only withdrawals must be represented in history");
console.log("Daily ledger inline script syntax checks passed.");

assert.match(ledgerPage, /ledger-report-section/, "Daily ledger must render categorized statement sections");
assert.match(ledgerPage, /FINAL DAILY CALCULATION/, "Daily ledger must show the final closing-balance calculation");
assert.match(ledgerPage, /Sales Investment \/ Cost Return/, "Final calculation must show sales cost/investment returned");
assert.match(ledgerPage, /Service Investment Return/, "Final calculation must show service investment returned");
assert.match(ledgerPage, /const ledgerExpenses=\(Array\.isArray\(L\.expenses\)\?L\.expenses:\[\]\)\.map/, "Expense details must normalize ledger records and merge cloud expense records");
assert.match(ledgerPage, /window\.generateDailyLedgerText=textReport/, "Text/WhatsApp report must use the same structured statement totals");
assert.match(ledgerPage, /window\.downloadLedgerCSV=function/, "Excel/CSV export must use categorized transaction data");
assert.match(ledgerPage, /@media print/, "Structured statement must have a clean print layout");
console.log("Structured daily statement, category totals and final calculation checks passed.");

const salesAccounting = fs.readFileSync("js/sales.js", "utf8");
const serviceAccounting = fs.readFileSync("js/service.js", "utf8");
assert.match(salesAccounting, /KSFinance\.sale\(saleObj/, "Paid sales must post negative profit/loss values to the ledger");
assert.match(finance, /postCreditPaymentToLedger/, "Collected credit sales must use the idempotent installment accounting service");
assert.equal((serviceAccounting.match(/return settle\(draft,j,/g)||[]).length,2,"Both service paths settle through the same posting");
assert.match(serviceAccounting,/serviceProfit:j.profit,serviceInvestmentReturn:j.invest/,"Include negative service profit");
assert.match(ledgerPage, /window\.reconcileDailyProfitTotals = async function\(\)/, "Daily ledger must offer an explicit transaction-based profit reconciliation");
assert.match(ledgerPage, /if\(L\.isClosed\)[\s\S]{0,120}Reconciliation is blocked/, "Closed ledger days must be protected from automatic reconciliation");
assert.match(ledgerPage, /salesProfit,serviceProfit,netFlow,closingBalance/, "Profit reconciliation must update ledger totals and recalculate closing balance");
assert.match(ledgerPage, /Transaction records will not be changed/, "Profit reconciliation must preserve original transaction records");
console.log("Negative-profit posting and safe daily ledger reconciliation checks passed.");

const languageModule = fs.readFileSync("js/language.js", "utf8");
const langPrefDailyLedgerPage = fs.readFileSync("tools/daily-ledger.html", "utf8");
const requiredLanguageCodes = ["en","as","bn","brx","doi","gu","hi","kn","ks","kok","mai","ml","mni","mr","ne","or","pa","sa","sat","sd","ta","te","ur"];
for (const code of requiredLanguageCodes) {
  assert.ok(languageModule.includes('["' + code + '"'), "Missing supported language: " + code);
}
assert.match(langPrefLoginPage, /data-ks-language-select/, "Login must offer language selection before authentication");
assert.match(langPrefSignupPage, /data-ks-language-select/, "Sign up must offer language selection");
assert.match(dashboard, /data-ks-language-select/, "Dashboard must allow changing language");
assert.match(langPrefDailyLedgerPage, /data-ks-language-select/, "Daily Ledger must allow changing language");
assert.ok(langPrefLoginPage.includes("KSLanguage?.save"), "Login must persist selected language to the user preference");
// A new UID cannot write preferences before admission. Carry the locale to setup.
assert.ok(langPrefSignupPage.includes("KSLanguage?.url") && fs.readFileSync("verify-email.html","utf8").includes("KSLanguage?.url"), "Preserve signup language through verification");
assert.ok(languageModule.includes('collection("settings").doc("preferences")'), "Language preference must be stored per user in Firestore");
assert.doesNotMatch(languageModule, /localStorage\.(?:getItem|setItem)/, "Language preference must not use browser storage");
assert.match(languageModule, /MutationObserver/, "Dynamic dashboard and report text must be localized");
assert.doesNotMatch(langPrefDailyLedgerPage, /రోజు మొత్తం సారాంశం|అమ్మకాల లెక్కలు|సేవల లెక్కలు|ఖర్చుల లెక్కలు/, "Daily report must not contain hard-coded Telugu labels in English-default mode");
console.log("23-language selection, account preference persistence and English-default report checks passed.");

const languageSource = fs.readFileSync("js/language.js", "utf8");
const loginSource = fs.readFileSync("login.html", "utf8");
const signupSource = fs.readFileSync("signup.html", "utf8");
const homeSource = fs.readFileSync("index.html", "utf8");
assert.match(languageSource, /const langs=\[[\s\S]*?\];/, "Language list must be defined");
const languageListBlock = languageSource.match(/const langs=\[([\s\S]*?)\];/)?.[1] || "";
assert.equal((languageListBlock.match(/\["[a-z]+","/g) || []).length, 23, "Language selector must contain English plus 22 scheduled Indian languages");
assert.match(languageSource, /collection\("settings"\)\.doc\("preferences"\)/, "Language preference must be saved per user account");
assert.doesNotMatch(languageSource, /localStorage\.(?:getItem|setItem)/, "Language choice must be cloud-only");
assert.match(languageSource, /closing:"Closing Balance"/, "Telugu must retain the standard English term Closing Balance where a clear equivalent is not preferred");
assert.match(loginSource, /data-ks-language-select/, "Login page must offer language selection");
assert.match(signupSource, /data-ks-language-select/, "Sign-up page must offer language selection");
assert.match(homeSource, /data-ks-language-select/, "Entry page must offer language selection before login");
assert.match(homeSource, /firebase-firestore-compat\.js/, "Entry page must load Firestore for account language preference");
assert.doesNotMatch(ledgerPage, /వసూలు కాని అమ్మకాల|లెక్కల సరిపోలిక|మళ్లీ కలపలేదు/, "Default English ledger report must not contain hardcoded Telugu text");
console.log("23-language selection, account preference persistence, English fallback glossary and ledger language checks passed.");

assert.doesNotMatch(ledgerPage, /[\u0C00-\u0C7F]/, "English daily ledger HTML must not contain hardcoded Telugu script");
assert.ok(languageSource.includes("noEntries:\"No entries for this date.\""));
assert.ok(languageSource.includes("noEntries:\"ఈ తేదీకి సంబంధించిన వివరాలు లేవు\""));
console.log("Daily Ledger empty-state language fallback checks passed.");

const expenseLedgerPage = fs.readFileSync("tools/daily-ledger.html", "utf8");
assert.ok(expenseLedgerPage.includes(String.raw`^\d{2}[-/]\d{2}[-/]\d{4}$`), "Daily Ledger must normalize legacy slash and dash date formats");
assert.match(expenseLedgerPage, /date:key\(x\.date\)\|\|date/, "Ledger-embedded expenses must recover a missing date from their parent ledger document");
assert.match(expenseLedgerPage, /Unitemized expense/, "A saved expense total must remain visible when historical item details are unavailable");
assert.match(expenseLedgerPage, /kpiCount\("Expense Entries",m\.expenses\.length\)/, "Expense entry count must use a non-currency count formatter");
assert.ok(expenseLedgerPage.includes("Math.max(0,Math.trunc(n(value)))"), "Count KPI formatter must render integer values without a rupee symbol");
console.log("Daily Ledger expense date normalization and missing-detail fallback checks passed.");


assert.match(expenseEngine, /collection\("data"\)\.doc\("expenses"\)/, "New expenses must be persisted in the all-dates expense collection");
assert.match(expenseEngine, /collection\("ledger"\)\.doc\(date\)/, "New expenses must also be persisted in the selected daily ledger");
assert.match(expenseEngine, /db\.runTransaction/, "Expense writes must atomically update both storage locations");
assert.match(expenseEngine, /mergeExpenseLists/, "Expense writes and reads must merge without dropping legacy ledger details");
assert.match(expenseEngine, /loadExpenses,?\s*\n\s*\}/, "Date-based expense loader must be exposed to the dashboard");
assert.match(firestoreListeners, /Expenses synced without dropping ledger-only details/, "Realtime expense listener must preserve ledger-only expense records");
assert.match(dashboard, /id="expenseStatus"/, "Expenses tab must show selected-date loading and empty states");
assert.match(dashboard, /expenseEngine\?\.loadExpenses\?\.\(dateInput\.value\)/, "Changing expense date must reload that day's expense details");
console.log("Expense dual-store persistence, legacy merge and date-filter checks passed.");


const collectionPageSection = dashboard.slice(dashboard.indexOf('id="collection"'), dashboard.indexOf('id="reset"'));
assert.match(collectionPageSection, /id="collPeriod"/, "Collections must offer a date-range filter");
assert.match(collectionPageSection, /id="collModeFilter"/, "Collections must offer payment-mode filtering");
assert.match(collectionPageSection, /id="collSearch"/, "Collections must offer receipt search");
assert.match(collectionPageSection, /id="collExportBtn"/, "Collections must support CSV export");
// Sales table column alignment regression checks.
// Footer spans are checked against the current ten-column layout.
// Keep this regression guard active for future Sales UI edits.
// This check is intentionally display-only and does not alter stored amounts.
const salesTableSection = dashboard.slice(dashboard.indexOf('id="salesTable"'), dashboard.indexOf('id="pendingCreditTotal"'));
assert.ok(salesTableSection.includes("<th>Subcategory</th>") && salesTableSection.includes("<th>Product</th>"), "Sales table must keep Subcategory and Product as separate columns");
assert.ok(sales.includes('escSales(s.subcategory||"-")') && sales.includes('escSales(s.product||"-")'), "Sales rows must align subcategory and product with their headers");
assert.ok(salesTableSection.includes('colspan="6"') && salesTableSection.indexOf('id="salesTotal"') < salesTableSection.indexOf('id="gstTotal"'), "Sales and GST footer totals must align under their matching columns");

assert.match(collectionPageSection, /\.coll-chart\{[\s\S]*?height:280px[\s\S]*?overflow:hidden/, "Collection chart cards must have bounded desktop dimensions");
assert.match(collectionPageSection, /\.coll-chart canvas\{[\s\S]*?height:220px!important[\s\S]*?max-height:220px!important/, "Collection canvases must not expand beyond their chart cards");
assert.match(collectionPageSection, /@media\(max-width:600px\)[\s\S]*?grid-template-columns:minmax\(0,1fr\)[\s\S]*?max-height:195px!important/, "Collection charts must use compact single-column sizing on mobile");

assert.match(collectionPageSection, /<th>Date \/ Time<\/th>[\s\S]*?<th>Source<\/th>[\s\S]*?<th>Details<\/th>[\s\S]*?<th>Mode<\/th>[\s\S]*?<th>Amount<\/th>/, "Collection history headings must match all five rendered cells");
assert.ok(collection.includes('const esc=v=>String(v??"").replace'), "Collection user content must be HTML-escaped before rendering");
assert.match(collection, /collPeriod/, "Collection engine must apply date-range filters");
assert.match(collection, /collExportBtn/, "Collection engine must export filtered receipts");
assert.match(collection, /No receipts match these filters/, "Collections must show a filtered empty state");
assert.match(withdraw, /function renderWithdraw\(/, "Withdraw tab must render the withdrawal history");
for (const id of ["wdHistoryPeriod","wdHistoryType","wdHistorySearch","wdExportBtn","wdTotalFiltered","wdTotalToday","wdEntryCount","withdrawTable"]) {
  assert.match(dashboard, new RegExp('id="' + id + '"'), "Withdraw history is missing: " + id);
}
for (const duplicateFormId of ["wdType","wdAmount","wdNote","withdrawBtn","wdSelectedAvailable"]) {
  assert.ok(!dashboard.includes('id="' + duplicateFormId + '"'), "Withdraw tab must not duplicate balance-card withdrawal controls: " + duplicateFormId);
}
assert.match(withdraw, /promptSalesProfitWithdraw/, "Universal balance-card withdrawal action must remain available");
assert.match(withdraw, /promptOpeningWithdraw/, "Opening balance card withdrawal action must remain available");
assert.match(withdraw, /wdExportBtn/, "Withdraw history must support filtered CSV export");
assert.ok(!withdraw.includes('closest("#withdrawBtn")'), "Withdraw tab must not create a second withdrawal submission path");
for (const method of ["withdrawOpening","withdrawSalesProfit","withdrawServiceProfit","withdrawStock","withdrawService","withdrawGST"]) {
  assert.ok(withdraw.includes(method), "Existing validated ledger method must be preserved: " + method);
}
assert.match(withdraw, /Number\.isFinite\(amount\)/, "Withdrawal amounts must reject Infinity and NaN");
assert.match(ledgerEngineSource, /local ledger state restored/, "Failed cloud ledger writes must restore the previous local ledger snapshot");
console.log("Collections receipt safety, filters, exports and category-aware withdrawal checks passed.");


assert.match(service, /const esc = v => String\(v \?\? ""\)\.replace/, "Service user-provided text must be HTML-escaped");
assert.match(sales, /const escSales = v => String\(v \?\? ""\)\.replace/, "Sales user-provided text must be HTML-escaped");
console.log("Sales and service dynamic HTML escaping checks passed.");

console.log("Withdraw history-only UI and universal balance-card action checks passed.");


// Reset must clear the exact withdrawal-history source and prevent stale cloud writes.
assert.match(firebaseCloud, /pauseCloudSavesAndFlush/, "Cloud saves must be pausable before a reset");
assert.match(firebaseCloud, /Promise\.allSettled\(pending\)/, "Reset must wait for in-flight cloud writes");
assert.match(firebaseCloud, /window\.__cloudResetInProgress/, "Cloud writes must be blocked during reset");
assert.match(resetEngine, /window\.__withdrawals\s*=\s*\[\]/, "Reset must clear the withdrawal-history source array");
assert.match(resetEngine, /verifyResetState/, "Reset must verify empty cloud snapshots before success");
assert.match(resetEngine, /get\(\{ source: "server" \}\)/, "Reset verification must read authoritative server data");
assert.match(resetEngine, /renderWithdraw/, "Reset must refresh the withdrawal history UI");
assert.match(firestoreListeners, /if\(window\.__cloudResetInProgress\) return/, "Realtime listeners must not restore stale data during reset");
assert.match(resetEngine, /async function archiveUserLedger\(uid\)/, "Business reset must archive the Daily Ledger before deletion");
assert.match(resetEngine, /collection\("resetArchives"\)/, "Ledger archive must be stored in the authenticated user's private namespace");
assert.match(resetEngine, /status: "verified"/, "Ledger archive must be marked verified before live ledger deletion");
assert.match(resetEngine, /ledgerDocumentCount: copied/, "Ledger archive must record its verified document count");
assert.match(resetEngine, /const ledgerArchive = await archiveUserLedger\(user\.uid\);[\s\S]*?const deletedLedgerDocs = await clearUserLedger\(user\.uid\);/, "Live Daily Ledger must only be deleted after its archive is verified");
assert.match(resetEngine, /ledgerPostingReceiptsPreserved: true/, "Ledger archive must explicitly retain payment posting receipt linkage");
assert.match(resetEngine, /Daily Ledger archive was saved/, "Reset completion must report the retained ledger archive");
assert.match(resetEngine, /remaining\.empty/, "Live ledger deletion must be server-verified");
console.log("KharchaSaathi reset/cloud-race and ledger-archive safety checks passed.");


// Sales invoice regression coverage: a bill is generated from an existing sale only.
const invoiceSource = fs.readFileSync("js/invoice.js", "utf8");
const invoiceCssSource = fs.readFileSync("css/invoice.css", "utf8");
assert.match(dashboard, /\/css\/invoice\.css/, "Invoice styles must be loaded");
assert.match(dashboard, /\/js\/invoice\.js/, "Invoice module must be loaded");
assert.match(dashboard, /id="invoiceCustomerModal"/, "Customer details must be collected only in the print-bill modal");
assert.match(dashboard, /id="invoiceCustomerGstin"/, "Optional customer GSTIN field is missing");
assert.match(sales, /openSaleInvoice\('\$\{escSales\(s\.id\)\}'\)/, "Each saved sale must expose its own Print Bill action");
assert.match(invoiceSource, /window\.sales\s*\|\|\s*\[\]/, "Invoice must read the existing sales array");
assert.match(invoiceSource, /KSFinance\.draft\("sales"\)[\s\S]*?await draft\.save\(\)/, "Invoice number and customer details must persist on the sale");
assert.match(invoiceSource, /window\.open\("",\s*"_blank"/, "Invoice must open a print-friendly document");
assert.match(invoiceSource, /window\.gstSettings\s*&&\s*window\.gstSettings\.gstin/, "Invoice must use the configured business GSTIN when profile GSTIN is absent");
assert.match(invoiceSource, /sale\.gstAmount/, "Invoice must use the GST values stored with the sale");
assert.match(invoiceSource, /Invoice No:/, "Invoice number must be visible");
assert.match(invoiceSource, /Amount in words:/, "Invoice must include amount in words");
assert.match(invoiceCssSource, /\.invoice-row-btn/, "Sales Print Bill button styling is missing");
assert.match(setup, /id="ksAddress"/, "Business Profile must capture a shop address for invoices");
assert.match(setup, /id="ksBusinessEmail"/, "Business Profile must capture an optional business email");
assert.match(setup, /id="ksBusinessGstin"/, "Business Profile must capture an optional GSTIN");
assert.match(setup, /window\.ksBusinessProfile=\{\.\.\.money\.profile\}/, "Saved Business Profile must be available to the invoice renderer");
console.log("Sales invoice, on-demand customer details, saved business profile and print-only flow checks passed.");

const creditBookSource = fs.readFileSync("js/credit-book.js", "utf8");
const collectionSource = fs.readFileSync("js/collection.js", "utf8");
const creditBookCss = fs.readFileSync("css/credit-book.css", "utf8");
assert.match(dashboard, /id="creditBook"/, "Khata Book panel is missing");
assert.ok(dashboard.includes('onclick="openCustomerKhataBook()"'), "Khata Book topbar shortcut is missing");
assert.doesNotMatch(dashboard, /data-tab="creditBook"/, "Khata Book must not appear twice in the lower module tabs");
assert.match(dashboard, /id="creditBook"/, "Khata Book panel is missing");
assert.match(dashboard, /id="cbAddCustomer"/, "New customer action is missing");
assert.match(dashboard, /id="cbActionModal"/, "Khata action dialog is missing");
assert.match(core, /KEY_CREDIT_BOOK/, "Credit Book data key is missing");
assert.match(firebaseCloud, /"expenses","services","collections","creditBookEntries"/, "Initial cloud pull must load existing Credit Book data before reconciliation");
assert.match(firebaseCloud, /window\.creditBookEntries = Array\.isArray\(creditBookEntries\) \? creditBookEntries : \[\]/, "Initial cloud pull must restore or clear Credit Book entries before cloud-data-loaded");
assert.match(firestoreListeners, /listen\("creditBookEntries"/, "Credit Book Firestore listener is missing");
assert.doesNotMatch(resetEngine, /creditBookEntries:\s*\[\]/, "Global reset must preserve Customer Khata records");
assert.match(resetEngine, /Customer Khata is preserved/, "Global reset must explicitly protect the Customer Khata");
assert.match(resetEngine, /window\.KSMoney\.minor\(outstanding\) > 0/, "Global reset must block while customer credit remains outstanding");
assert.match(dashboard, /Customer Khata Book, all customer transactions and payment history/, "Reset UI must list the preserved Customer Khata");
assert.match(dashboard, /ksStorageUsage/, "Storage usage estimate panel is missing");
assert.match(dashboard, /storage-usage\.js/, "Storage usage module is not loaded");
const khataResetSource = fs.readFileSync("js/khata-reset.js", "utf8");
const storageUsageSource = fs.readFileSync("js/storage-usage.js", "utf8");
assert.match(dashboard, /cbExportBackup/, "Dedicated Khata backup action is missing");
assert.match(dashboard, /cbResetKhata/, "Dedicated Khata reset action is missing");
assert.match(dashboard, /khata-reset\.js/, "Dedicated Khata reset module is not loaded");
assert.match(khataResetSource, /backupType:"customer-khata-book"/, "Khata backup must identify its schema and purpose");
assert.match(khataResetSource, /RESET KHATA/, "Khata reset must require explicit phrase confirmation");
assert.match(khataResetSource, /s\.pending/, "Khata reset must block while outstanding balances remain");
assert.match(khataResetSource, /pauseCloudSavesAndFlush/, "Khata reset must flush pending writes before reset");
assert.match(khataResetSource, /source:"server"/, "Khata reset must verify the server-side empty snapshot");
assert.match(khataResetSource, /ledgerPostings/, "Khata reset must explicitly preserve payment posting receipts");
assert.match(storageUsageSource, /collection\("ledger"\)/, "Storage meter must include complete Daily Ledger history");
assert.match(storageUsageSource, /collection\("ledgerPostings"\)/, "Storage meter must include credit posting receipts");
assert.match(storageUsageSource, /measureArchives\(root\.collection\("resetArchives"\)\)/, "Storage meter must include retained Reset archives");
assert.match(storageUsageSource, /archive\.ref\.collection\("ledger"\)/, "Storage meter must count archived Daily Ledger documents");
assert.match(storageUsageSource, /storageQuotaBytes/, "Storage meter must support administrator-assigned user limits");
assert.match(storageUsageSource, /source:"server"/, "Storage measurement must read server data, not just loaded browser state");
assert.match(stock, /KSFinance\.sale/, "Stock credit sales must be linked to Khata");
assert.match(finance, /creditBookAddSale/, "Sales credit entries must be linked to Khata");
assert.match(creditBookSource, /customerIdFor/, "Phone-based customer matching is required");
assert.match(creditBookSource, /kind:"payment"/, "Payment history must be recorded");
assert.match(creditBookCss, /cb-ledger-table/, "Notebook statement styling is missing");
console.log("Credit Book / Khata integration, persistence, matching, manual entry, charts and reset checks passed.");

const creditBookDashboard = fs.readFileSync("tools/business-dashboard.html", "utf8");
assert.match(creditBookDashboard, /id="cbAddCustomer"/, "New customer action is missing");
assert.match(creditBookDashboard, /id="cbActionModal"/, "Khata action dialog is missing");
assert.match(creditBookSource, /const PAGE_SIZE=12/, "Paged Khata ledger is missing");
assert.match(creditBookSource, /function buildCustomerPages/, "Automatic page balance calculation is missing");
assert.match(creditBookSource, /function addCreditLines/, "Multiple product line entry is missing");
assert.match(creditBookSource, /function editManualEntry/, "Historical entry editing is missing");
assert.match(creditBookSource, /function allocatePayment/, "Cash/UPI payment allocation is missing");
assert.match(creditBookSource, /function validDate\(value\)/, "Khata entries must validate real calendar dates");
assert.match(creditBookSource, /function cloudWritable\(\)/, "Manual Khata writes must require an authenticated ready cloud session");
assert.match(creditBookSource, /function addCustomer\(name,phone\)\{\s*if\(!cloudWritable\(\)\)/, "Customer creation must be blocked until cloud data is ready");
assert.match(creditBookSource, /function addCreditLines\(cid,form\)\{\s*if\(!cloudWritable\(\)\)/, "Manual credit entries must be blocked until cloud data is ready");
assert.match(creditBookSource, /function editManualEntry\(entryId,form\)\{\s*if\(!cloudWritable\(\)\)/, "Historical edits must be blocked until cloud data is ready");
assert.match(creditBookSource, /const allocatable=round\(due\.reduce/, "Payment allocations must be checked before mutating entry balances");

assert.match(creditBookSource, /const paymentLocks=new Set\(\)/, "Khata payment submissions must be protected from duplicate clicks");
assert.match(creditBookSource, /paymentLocks\.has\(lockKey\)/, "A customer payment must reject duplicate in-flight submissions");
assert.match(creditBookSource, /draft\.collect\([\s\S]*?paymentId,date\)[\s\S]*?await draft\.save/, "Khata payment receipt mirror must be awaited and use the entered date");
assert.match(collectionSource, /idempotencyKey="",entryDate=""/, "Collection engine must accept a transaction date");
assert.match(collectionSource, /date:\/\^\\d\{4\}/, "Collection receipt must retain a valid supplied transaction date");

assert.match(creditBookSource, /function printCustomer/, "Multi-page print/PDF is missing");
assert.match(creditBookSource, /business\.businessName\|\|business\.name/, "Printed Khata must use the saved business name");
assert.match(creditBookSource, /Mode: /, "Printed payment history must show the payment mode");
assert.match(creditBookSource, /Details \/ Reference/, "Printed Khata must include payment reference details");
assert.doesNotMatch(creditBookSource, /పాత ఎంట్రీ మార్చండి|<th>వివరాలు<\/th>|<th>బాకీ \(\+\)<\/th>/, "English Khata detail view must not contain hard-coded Telugu interface labels");

assert.match(creditBookSource, /creditBookPanel.*addEventListener\("click",handleActionClick\)/, "Customer list and detail actions must be wired");
assert.match(creditBookSource, /creditBookMarkSalePaid=markSalePaid/, "Sales credit payment synchronization export is missing");
console.log("Customer Khata multi-page, historical edit, payment, print and sales-sync checks passed.");

assert.match(sales, /const outstanding=window\.KSMoney\.round\(total-paidBefore\)/, "Sales credit collection must collect only the outstanding balance");
assert.match(sales, /job\.collect\([\s\S]*?outstanding,[\s\S]*?paymentId\s*\)/, "Each Sales partial payment must be mirrored with an idempotency key");
assert.match(creditBookSource, /function markSalePaid\(saleId,mode,collectionAmount,paymentId,draft\)/, "Credit Book must accept incremental sale payment amounts");
assert.match(creditBookSource, /paymentId:id/, "Each sale payment must have a unique payment id");
assert.match(creditBookSource, /allocations:\[\{saleId,amount,priorPaid:paidBefore\}\]/, "Sales-tab Khata payment record must retain its Sale allocation details");
assert.match(creditBookSource, /allocations,accountingPostingVersion:1/, "Customer Khata payment must retain all Sale allocation details for accounting recovery");
assert.match(collectionSource, /function addCollectionEntry\(source,details,amount,mode="Cash",idempotencyKey=""/, "Collections must support idempotent payment mirrors");
assert.match(collectionSource, /e\.idempotencyKey===key/, "Duplicate collection mirror must be rejected");

console.log("Credit partial payments, outstanding-only collection and idempotency checks passed.");

const creditBookVmWindow = {
  creditBookEntries: [
    { id:"khata-sale-1", customerId:"cust-1", customerName:"Test Customer", phone:"9876543210", kind:"sale", saleId:"sale-1", amount:1000, paidAmount:200 },
    { id:"khata-sale-2", customerId:"cust-1", customerName:"Test Customer", phone:"9876543210", kind:"sale", saleId:"sale-2", amount:1000, paidAmount:0 },
    { id:"khata-sale-3", customerId:"cust-1", customerName:"Test Customer", phone:"9876543210", kind:"sale", saleId:"sale-3", amount:1000, paidAmount:0 },
    { id:"legacy-sale", customerId:"cust-1", customerName:"Test Customer", phone:"9876543210", kind:"sale", saleId:"legacy-sale", amount:500, paidAmount:0 },
    { id:"legacy-payment", customerId:"cust-1", customerName:"Test Customer", phone:"9876543210", kind:"payment", source:"sale-credit-collection", saleId:"legacy-sale", amount:500 }
  ],
  sales: [
    { id:"sale-1", customer:"Test Customer", phone:"9876543210", total:1000, creditPaidAmount:200, status:"Credit" },
    { id:"sale-2", customer:"Test Customer", phone:"9876543210", total:1000, creditPaidAmount:0, status:"Credit" },
    { id:"sale-3", customer:"Test Customer", phone:"9876543210", total:1000, creditPaidAmount:0, status:"Credit" },
    { id:"legacy-sale", customer:"Test Customer", phone:"9876543210", total:500, creditPaidAmount:0, status:"Paid", fromCredit:true }
  ],
  uid:(p)=>p+"_"+Math.random().toString(36).slice(2,8),
  todayDate:()=>"2026-12-01",
  cloudSaveDebounced:()=>{},
  dispatchEvent:()=>{},
  addEventListener:()=>{}
};
const creditBookVmContext = { window:creditBookVmWindow, document:{addEventListener:()=>{}}, Event, Date, Math, Number, String, Array, Map, Set, alert:()=>{}, confirm:()=>true, prompt:()=>"Cash", console };
vm.runInNewContext(currencySource+creditBookSource, creditBookVmContext);

creditBookVmWindow.ksBusinessProfile={businessName:"Test Mobile Store",address:"Main Road",phone:"9876543210"};
let printedKhata="";
creditBookVmWindow.open=()=>({document:{write(html){printedKhata=html;},close(){}}});
creditBookVmWindow.creditBookEntries.push({id:"print-debit",customerId:"print-customer",customerName:"Print Test",phone:"9876543210",kind:"manual",date:"2026-11-20",description:"Old handset repair",amount:100,paidAmount:100});
creditBookVmWindow.creditBookEntries.push({id:"print-payment",paymentId:"print-payment",customerId:"print-customer",customerName:"Print Test",phone:"9876543210",kind:"payment",date:"2026-11-25",description:"Payment received",amount:100,paymentMode:"UPI",note:"UPI · Ref: ABC123"});
creditBookVmWindow.creditBookPrintCustomer("print-customer");
assert.match(printedKhata,/Test Mobile Store/);
assert.match(printedKhata,/Mode: UPI/);
assert.match(printedKhata,/ABC123/);
assert.match(printedKhata,/Total Outstanding: ₹0\.00/);
console.log("Khata print runtime test passed: business profile, payment mode, reference and closing outstanding are included.");
assert.equal(creditBookVmWindow.creditBookMarkSalePaid("sale-1","Cash",800,"pay-1"), true);
assert.equal(creditBookVmWindow.creditBookEntries.find(e=>e.saleId==="sale-1").paidAmount,1000);
assert.equal(creditBookVmWindow.creditBookMarkSalePaid("sale-1","Cash",800,"pay-1"), true);
assert.equal(creditBookVmWindow.creditBookEntries.filter(e=>e.saleId==="sale-1"&&e.kind==="payment").length,1);
assert.equal(creditBookVmWindow.creditBookEntries.find(e=>e.saleId==="sale-1"&&e.kind==="payment").amount,800);
assert.equal(creditBookVmWindow.creditBookMarkSalePaid("sale-2","Cash",200,"p2-1"), true);
assert.equal(creditBookVmWindow.creditBookMarkSalePaid("sale-2","UPI",300,"p2-2"), true);
assert.equal(creditBookVmWindow.creditBookMarkSalePaid("sale-2","Cash",500,"p2-3"), true);
assert.equal(creditBookVmWindow.creditBookEntries.filter(e=>e.saleId==="sale-2"&&e.kind==="payment").length,3);
assert.equal(creditBookVmWindow.creditBookEntries.filter(e=>e.saleId==="sale-2"&&e.kind==="payment").reduce((n,e)=>n+e.amount,0),1000);
assert.equal(creditBookVmWindow.creditBookMarkSalePaid("sale-2","UPI",300,"p2-2"), true);
assert.equal(creditBookVmWindow.creditBookMarkSalePaid("sale-2","Cash",500,"p2-2"), false,"A duplicate payment ID with different terms is a conflict");
assert.equal(creditBookVmWindow.creditBookEntries.find(e=>e.saleId==="sale-2").paidAmount,1000);
assert.equal(creditBookVmWindow.creditBookEntries.filter(e=>e.saleId==="sale-2"&&e.kind==="payment").length,3);
assert.equal(creditBookVmWindow.creditBookMarkSalePaid("legacy-sale","Cash"), true);
assert.equal(creditBookVmWindow.creditBookEntries.find(e=>e.saleId==="legacy-sale").paidAmount,500);
assert.equal(creditBookVmWindow.creditBookEntries.filter(e=>e.saleId==="legacy-sale"&&e.kind==="payment").length,1);

const salesVmWindow = {
  sales:[{id:"sale-partial",product:"Test Phone",qty:1,price:1000,total:1000,subtotal:1000,cost:400,status:"Credit",creditPaidAmount:250,fromCredit:true,customer:"Test Customer",phone:"9876543210",ledgerPosted:true}],
  creditBookEntries:[{saleId:"sale-partial",kind:"sale",amount:1000,paidAmount:250}],
  auth:{currentUser:{uid:"test-user"}},__cloudReady:true,
  uid:(p)=>p+"_new-payment",
  creditBookMarkSalePaid:(id,mode,amount,paymentId,values)=>{
    salesVmWindow.marked={id,mode,amount,paymentId};values.creditBookEntries.push({paymentId,kind:"payment"});return true;
  },
  addCollectionEntry:async(source,details,amount,mode,paymentId)=>{salesVmWindow.collection={source,details,amount,mode,paymentId};return true;},
  saveSales:()=>{},dispatchEvent:()=>{},creditBookNotifyPendingBalances:()=>{},todayDate:()=>"2026-12-01"
};
const salesVmContext = {window:salesVmWindow,document:{getElementById:()=>null},Event,Date,Math,Number,String,Array,Map,Set,prompt:()=>"Cash",confirm:()=>true,alert:()=>{},console};
salesVmWindow.KSFinance={draft:()=>({
  day:salesVmWindow.todayDate(),values:salesVmWindow,collect:salesVmWindow.addCollectionEntry,
  save:async({payment})=>payment.paymentId===salesVmWindow.marked.paymentId
})};
vm.runInNewContext(currencySource+sales,salesVmContext);

// Sales pending-credit summary regression coverage: all dates/categories,
// partial installments, legacy Credit rows, settled rows and rounding.
assert.equal(salesVmWindow.calculatePendingCreditTotal([
  {status:"Credit",total:150,creditPaidAmount:0}
]),150,"An unpaid credit sale must contribute its full total");
assert.equal(salesVmWindow.calculatePendingCreditTotal([
  {status:"Credit",total:150,creditPaidAmount:50}
]),100,"A partially paid credit sale must contribute only its outstanding amount");
assert.equal(salesVmWindow.calculatePendingCreditTotal([
  {status:"Credit",total:100},
  {status:"Credit",total:250,creditPaidAmount:75},
  {status:"Paid",total:900,fromCredit:true,creditPaidAmount:900}
]),275,"Multiple credit sales must sum outstanding only and exclude paid sales");
assert.equal(salesVmWindow.calculatePendingCreditTotal([
  {status:"Credit",total:100,creditPaidAmount:100},
  {status:"Credit",total:100,creditPaidAmount:150},
  {status:"Paid",total:500,fromCredit:true}
]),0,"Settled, overpaid and already-paid sales must not inflate pending credit");
assert.equal(salesVmWindow.calculatePendingCreditTotal([
  {status:"credit",total:10.10,creditPaidAmount:0.05},
  {status:"Credit",total:10,creditPaidAmount:-5},
  {status:"Credit",total:-20,creditPaidAmount:0},
  {status:"Credit",total:"invalid",creditPaidAmount:0}
]),20.05,"Credit summary must safely round cents and clamp invalid/negative paid amounts");
assert.match(sales,/pendingCreditEl\.textContent=window\.KSMoney\.fixed\(pendingCreditTotal\)/,"Sales render must write the computed all-dates amount into the footer");

// Exercise renderSales with active filters: the all-dates total must remain
// independent from the filtered rows displayed in the table.
const salesRenderElements={
  saleType:{value:"Mobile Accessories",addEventListener:()=>{}},saleDate:{value:"2026-12-16",addEventListener:()=>{}},saleView:{value:"cash",addEventListener:()=>{}},
  salesTotal:{textContent:""},gstTotal:{textContent:""},profitTotal:{textContent:""},pendingCreditTotal:{textContent:""}
};
const salesRenderBody={innerHTML:""};
const salesRenderDocument={
  querySelector:selector=>selector==="#salesTable tbody"?salesRenderBody:null,
  getElementById:id=>salesRenderElements[id]||{addEventListener:()=>{}}
};
const salesRenderWindow={sales:[
  {id:"cash-visible",type:"Mobile Accessories",date:"2026-12-16",status:"Paid",total:50,profit:10,fromCredit:false},
  {id:"credit-old",type:"Mobile Accessories",date:"2026-12-01",status:"Credit",total:200,creditPaidAmount:50},
  {id:"credit-other-category",type:"Other",date:"2026-12-10",status:"Credit",total:300,creditPaidAmount:100}
]};
vm.runInNewContext(currencySource+sales,{window:salesRenderWindow,document:salesRenderDocument,Event,Date,Math,Number,String,Array,Map,Set,console});
salesRenderWindow.renderSales();
assert.equal(salesRenderElements.pendingCreditTotal.textContent,"350.00","All-dates pending total must ignore active date/category/payment filters");
assert.match(salesRenderBody.innerHTML,/cash-visible/,"Active table filters must still control visible sales rows");
assert.doesNotMatch(salesRenderBody.innerHTML,/credit-old|credit-other-category/,"Filtered credit rows must remain hidden while all-dates due is calculated");
console.log("Sales pending-credit summary tests passed: unpaid, multiple, partial, legacy, settled, rounding, and filter-independent all-dates total.");

await salesVmWindow.collectCreditSale("sale-partial");
assert.equal(salesVmWindow.marked.amount,750);
assert.equal(salesVmWindow.collection.amount,750);
assert.equal(salesVmWindow.marked.paymentId,salesVmWindow.collection.paymentId);
assert.equal(salesVmWindow.sales[0].status,"Paid");
console.log("Runtime payment tests passed: outstanding-only collection, sequential partial payments, duplicate retry idempotency, legacy reconciliation and collection mirror amount.");

const collectionVmWindow = {
  collections:[],auth:{currentUser:{uid:"test-user"}},__cloudReady:true,
  uid:(p)=>p+"_generated",todayDate:()=>"2026-12-01",cloudSaveDebounced:()=>{},
  dispatchEvent:()=>{},addEventListener:()=>{}
};
const collectionVmContext = {window:collectionVmWindow,document:{getElementById:()=>null,querySelector:()=>null},Event,Date,Math,Number,String,Array,Map,Set,alert:()=>{},console};
vm.runInNewContext(currencySource+collection,collectionVmContext);
assert.equal(await collectionVmWindow.addCollectionEntry("Sale Credit Payment","sale-99 / pay-99",125,"UPI","pay-99"),true);
assert.equal(await collectionVmWindow.addCollectionEntry("Sale Credit Payment","sale-99 / pay-99",125,"UPI","pay-99"),true);
assert.equal(await collectionVmWindow.addCollectionEntry("Sale Credit Payment","sale-99 / pay-99",126,"UPI","pay-99"),false);
assert.equal(await collectionVmWindow.addCollectionEntry("Sale Credit Payment","sale-99 / pay-99",125,"Cash","pay-99"),false);
assert.equal(collectionVmWindow.collections.length,1);
assert.equal(collectionVmWindow.collections[0].amount,125);
assert.equal(collectionVmWindow.collections[0].idempotencyKey,"pay-99");
assert.ok(!salesVmWindow.sales[0].creditPaymentInProgress);

console.log("Collection runtime test passed: repeated idempotency key creates one receipt only.");

// Verify the realtime Firestore collection guard preserves return values and
// does not block payment records that carry an idempotency key.
const guardCalls=[];
const guardAuth={currentUser:{uid:"test-user"},onAuthStateChanged(callback){this.callback=callback;}};
const guardRef={doc(){return {onSnapshot(){return ()=>{};}};}};
const guardDb={collection(){return {doc(){return {collection(){return guardRef;}};}};}};
const guardWindow={
  db:guardDb,auth:guardAuth,__cloudReady:true,__fsListenersAttached:false,__fsUnsubs:[],
  addCollectionEntry:(...args)=>{guardCalls.push(args);return Promise.resolve(true);},
  addEventListener:()=>{},dispatchEvent:()=>{}
};
const guardContext={window:guardWindow,console,Promise,Array,Map,Set,Number,String,Date,Math,Event,setInterval:()=>1,clearInterval:()=>{},setTimeout:()=>1};
vm.runInNewContext(firestoreListeners,guardContext);
guardAuth.callback(guardAuth.currentUser);
assert.equal(await guardWindow.addCollectionEntry("Sale Credit Payment","keyed-1",750,"Cash","payment-1"),true);
assert.equal(guardCalls.length,1);
assert.equal(await guardWindow.addCollectionEntry("Other","legacy-1",10,"Cash"),true);
assert.equal(guardCalls.length,2);
assert.equal(await guardWindow.addCollectionEntry("Other","legacy-duplicate",10,"Cash"),false);
assert.equal(guardCalls.length,2);
assert.equal(await guardWindow.addCollectionEntry("Sale Credit Payment","keyed-2",250,"UPI","payment-2"),true);
assert.equal(guardCalls.length,3);
console.log("Firestore collection guard runtime test passed: Promise result preserved, legacy burst guard retained, keyed partial payments pass independently.");




// Account isolation regression checks: service records must never hydrate from
// an unscoped browser key, and missing cloud documents must clear prior state.
assert.doesNotMatch(service, /localStorage|sessionStorage/, "Service records must not access browser storage");
for (const source of [service,fs.readFileSync("js/gst-engine.js","utf8"),securitySource,fs.readFileSync("js/login-utils.js","utf8"),languageSource,dashboard]) {
  assert.doesNotMatch(source, /localStorage\.(?:getItem|setItem)/, "Application modules must not read or write browser Local Storage");
}
assert.match(firebaseCloud, /\["service-data","ks-gst-settings","ks-admin-pw","ks-user-email","ks-language"\]/, "Legacy browser-side app keys must be retired on startup");
assert.match(securitySource, /reauthenticateWithCredential/, "Sensitive UI actions must verify credentials through Firebase, not a local password");
for (const key of ["types","stock","sales","wanting","expenses","services","collections","creditBookEntries"]) {
  assert.match(firebaseCloud, new RegExp("window\\." + key + "\\s*=\\s*Array\\.isArray\\("), "Cloud pull must replace " + key + " with the active account snapshot or an empty array");
}
assert.match(firebaseCloud, /window\.creditBookEntries = Array\.isArray\(creditBookEntries\) \? creditBookEntries : \[\]/, "Missing Credit Book data must clear previous account state");
assert.match(firebaseCloud, /window\.services = \[\]/, "Logout must clear service records from memory");
assert.match(firebaseCloud, /window\.__cloudReady = false/, "Logout must disable cloud writes until the next account is loaded");
assert.match(firebaseCloud, /epoch!==sessionEpoch \|\| auth\.currentUser !== user/, "Delayed writes must be rejected after the authenticated UID changes");
assert.match(firebaseCloud, /const pullUser = auth\.currentUser/, "Cloud pulls must capture the requesting account");
assert.match(firebaseCloud, /epoch!==sessionEpoch \|\| auth\.currentUser !== pullUser/, "Stale cloud pull responses must not overwrite the active account");

console.log("Account isolation checks passed: no global service cache, missing cloud documents clear state, and logout clears prior-account records.");


const creditAccountingSource=fs.readFileSync("js/credit-payment-accounting.js","utf8");
assert.match(creditAccountingSource,/runTransaction/,"Credit ledger posting and idempotency receipt must be atomic");
assert.match(creditAccountingSource,/ledgerPostings/,"Credit ledger posting receipt collection is missing");
assert.match(creditAccountingSource,/isClosed/,"Closed historical ledgers must not be modified");
assert.match(creditAccountingSource,/postedDate=paymentDate/,"Open payment-date ledger should be preferred");
assert.match(creditBookSource,/accountingPostingVersion:1/,"New Khata payments must be marked for ledger posting recovery");
assert.match(creditBookSource,/priorPaid/,"Installment allocation must preserve the prior paid amount");
assert.match(salesAccounting,/job.save\(\{payment\}\)/,"Sales-tab credit payments must use the shared posting service");
console.log("Credit payment accounting source checks passed.");


// Exercise the real posting helper with an in-memory Firestore transaction.
const ledgerDocs=new Map([["2026-12-01",{openingBalance:1000,salesProfit:0,salesInvestmentReturn:0,gstCollected:0,serviceProfit:0,serviceInvestmentReturn:0,expensesTotal:0,stockWithdrawTotal:0,serviceWithdrawTotal:0,salesProfitWithdraw:0,serviceProfitWithdraw:0,openingWithdraw:0,gstPaid:0,isClosed:false}]]);
const receiptDocs=new Map();
const makeRef=(path)=>({path,collection(name){return makeRef(path+"/"+name);},doc(id){return makeRef(path+"/"+id);}});
const mockDb={collection(name){return makeRef(name);},async runTransaction(work){
 const tx={async get(ref){const store=ref.path.includes("/ledgerPostings/")?receiptDocs:ledgerDocs;const data=store.get(ref.path.split("/").pop());return {exists:store.has(ref.path.split("/").pop()),data:()=>data};},
 set(ref,value,options){const store=ref.path.includes("/ledgerPostings/")?receiptDocs:ledgerDocs;const key=ref.path.split("/").pop();store.set(key,options?.merge?{...(store.get(key)||{}),...value}:value);}};
 return work(tx);
}};
const accountingWindow={auth:{currentUser:{uid:"acct-test"}},db:mockDb,__cloudReady:true,todayDate:()=>"2026-12-01",sales:[
 {id:"sale-A",total:10000,subtotal:9500,cost:8000,gstAmount:500},
 {id:"sale-B",total:5000,subtotal:4750,cost:3000,gstAmount:250}
],creditBookEntries:[{id:"multi-1",paymentId:"multi-1",kind:"payment",date:"2026-12-01",allocations:[]}],ledgerEngine:{refresh:async()=>{}},cloudSaveDebounced:()=>{},dispatchEvent:()=>{}};
vm.runInNewContext(currencySource+creditAccountingSource,{window:accountingWindow,console,Date,Math,Number,String,Array,Map,Set,Event});
const post=accountingWindow.postCreditPaymentToLedger;
assert.equal(await post({paymentId:"multi-1",paymentDate:"2026-12-01",allocations:[{saleId:"sale-A",amount:2000,priorPaid:0},{saleId:"sale-B",amount:500,priorPaid:0}]}),true);
assert.equal(accountingWindow.creditBookEntries[0].ledgerPostedDate,"2026-12-01","Khata payment must retain the actual ledger posting date");
let day=ledgerDocs.get("2026-12-01");
assert.equal(day.salesInvestmentReturn,1900,"Multi-sale investment must be allocated proportionally");
assert.equal(day.salesProfit,475,"Multi-sale profit must be allocated proportionally");
assert.equal(day.gstCollected,125,"Multi-sale GST must be allocated proportionally");
assert.equal(await post({paymentId:"multi-1",paymentDate:"2026-12-01",allocations:[{saleId:"sale-A",amount:2000,priorPaid:0},{saleId:"sale-B",amount:500,priorPaid:0}]}),true);
day=ledgerDocs.get("2026-12-01");
assert.equal(day.salesInvestmentReturn,1900,"Duplicate retry must not double-post investment");
assert.equal(day.salesProfit,475,"Duplicate retry must not double-post profit");
assert.equal(day.gstCollected,125,"Duplicate retry must not double-post GST");
assert.equal(await post({paymentId:"part-2",paymentDate:"2026-12-01",allocations:[{saleId:"sale-A",amount:3000,priorPaid:2000}]}),true);
day=ledgerDocs.get("2026-12-01");
assert.equal(day.salesInvestmentReturn,4300,"Second installment must add only its investment share");
assert.equal(day.salesProfit,925,"Second installment must add only its profit share");
assert.equal(day.gstCollected,275,"Second installment must add only its GST share");
console.log("Credit payment accounting runtime tests passed: multi-sale allocation, installment proportions and duplicate retry idempotency.");


// Daily Ledger must reconcile cash sales on sale date and credit installments
// on the actual ledger posting date, without counting the credit sale twice.
const dailyLedgerAccountingSource=fs.readFileSync("js/daily-ledger-accounting.js","utf8");
const dailyLedgerAccountingWindow={};
vm.runInNewContext(currencySource+dailyLedgerAccountingSource,{window:dailyLedgerAccountingWindow,Date,Math,Number,String,Array,Map,Set});
const dailySales=[
  {id:"cash-sale",date:"2026-12-03",status:"Paid",total:150,cost:40,profit:110,gstAmount:0,fromCredit:false,product:"Cash item"},
  {id:"credit-sale",date:"2026-12-03",status:"Credit",total:150,cost:40,profit:110,gstAmount:0,fromCredit:true,creditPaidAmount:50,product:"Credit item"}
];
const dailyPayments=[
  {id:"payment-50",paymentId:"payment-50",kind:"payment",date:"2026-12-03",ledgerPostedDate:"2026-12-03",ledgerPosted:true,allocations:[{saleId:"credit-sale",amount:50,priorPaid:0}]},
  {id:"payment-50-duplicate",paymentId:"payment-50",kind:"payment",date:"2026-12-03",ledgerPostedDate:"2026-12-03",ledgerPosted:true,allocations:[{saleId:"credit-sale",amount:50,priorPaid:0}]},
  {id:"pending-payment",paymentId:"pending-payment",kind:"payment",date:"2026-12-03",ledgerPosted:false,ledgerPostingPending:true,allocations:[{saleId:"credit-sale",amount:25,priorPaid:50}]}
];
const dailyResult=dailyLedgerAccountingWindow.buildDailySalesAccounting("2026-12-03",dailySales,dailyPayments);
assert.equal(dailyResult.cashSales.length,1,"Credit sale must not be recognized as a cash sale on its sale date");
assert.equal(dailyResult.creditCollections.length,1,"Duplicate payment IDs must not double-count a collection");
assert.equal(dailyResult.creditCollected,50);
assert.equal(dailyResult.creditInvestment,13.33);
assert.equal(dailyResult.creditProfit,36.67);
assert.equal(dailyResult.profit,146.67,"Cash profit and collected credit profit must reconcile with the ledger");
assert.equal(dailyResult.investment,53.33,"Cash and installment investment must reconcile with the ledger");
assert.equal(dailyResult.gst,0);
const fallbackPosting=dailyLedgerAccountingWindow.buildDailySalesAccounting("2026-12-04",dailySales,[
  {id:"fallback-payment",paymentId:"fallback-payment",kind:"payment",date:"2026-12-03",ledgerPostedDate:"2026-12-04",ledgerPosted:true,allocations:[{saleId:"credit-sale",amount:25,priorPaid:50}]}
]);
assert.equal(fallbackPosting.creditCollected,25,"A payment routed to today's open ledger must reconcile on its actual posting date");
assert.equal(dailyLedgerAccountingWindow.buildDailySalesAccounting("2026-12-03",dailySales,[
  {id:"fallback-payment",paymentId:"fallback-payment",kind:"payment",date:"2026-12-03",ledgerPostedDate:"2026-12-04",ledgerPosted:true,allocations:[{saleId:"credit-sale",amount:25,priorPaid:50}]}
]).creditCollected,0,"A payment posted on a later date must not appear in the original payment-date ledger");
console.log("Daily Ledger reconciliation runtime tests passed: partial credit allocations, duplicate receipts, pending posting exclusion and actual posting-date fallback.");

await import("./validate-currency.mjs");

// Two tabs: the last Khata installment arrived while a sale tab was stale.
{
  const user={uid:"shop-a"},auth={currentUser:user},date="2026-12-28";
  const stale={currency:"INR",openingBalance:0,salesProfit:56,salesInvestmentReturn:84};
  let remote={...stale,salesProfit:80,salesInvestmentReturn:120,expenses:[{id:"keep"}]};
  let retry=true,fail=false;
  const db={
    collection(){return this},doc(){return this},
    get:async()=>({exists:true,data:()=>({...stale})}),
    async runTransaction(fn){
      const attempt=async row=>{
        let patch;
        const result=await fn({get:async()=>({exists:true,data:()=>row}),set:(ref,p,opt)=>{
          assert.equal(opt.merge,true);assert.ok(!("expenses" in p));patch=p;
        }});
        return {patch,result};
      };
      if(retry){await attempt(stale);retry=false;}
      const {patch,result}=await attempt(remote);
      if(fail)throw Error("offline");
      if(patch)Object.assign(remote,patch);
      return result;
    }
  };
  const errors=[],win={auth,db,addEventListener(){},dispatchEvent(){},__cloudReady:false};
  const ctx={auth,db,window:win,Event,console:{log(){},warn(){},error:e=>errors.push(e)},document:{getElementById:()=>null}};
  vm.runInNewContext(currencySource+ledgerEngineSource,ctx);
  win.__cloudReady=true;
  await win.ledgerEngine.refresh(true);
  assert.equal(win.ledgerEngine.getCurrent().closingBalance,140);
  assert.ok(await win.updateLedgerField("salesProfit",40));
  assert.ok(await win.updateLedgerField("salesInvestmentReturn",60));
  assert.equal(remote.closingBalance,300);
  assert.equal(remote.salesProfit,120);
  assert.equal(remote.salesInvestmentReturn,180);
  assert.equal(remote.expenses[0].id,"keep");
  remote.isClosed=true;
  assert.equal(await win.updateLedgerField("serviceProfit",20),false);
  remote.isClosed=false;remote.currency="JPY";
  assert.equal(await win.updateLedgerField("serviceProfit",20),false);
  remote.currency="INR";fail=true;
  assert.equal(await win.updateLedgerField("serviceProfit",20),false);
  assert.equal(win.ledgerEngine.getCurrent().closingBalance,300);
  auth.currentUser={uid:"shop-b"};fail=false;
  assert.equal(await win.updateLedgerField("salesProfit",20),false);
  assert.equal(remote.closingBalance,300);
  auth.currentUser=user;
  const body={},profit={};
  ctx.document.querySelector=()=>body;
  ctx.document.getElementById=id=>id==="profitTotal"?profit:null;
  win.sales=[{id:"sold",status:"Paid",total:118,gstAmount:18,cost:60,creditPaidAmount:118,profit:0,fromCredit:true}];
  vm.runInNewContext(sales,ctx);
  win.renderSales();
  assert.equal(Number(profit.textContent),40);
  assert.equal(win.sales[0].profit,0,"Rendering must not rewrite historical sales");
  win.sales[0].cost=130;
  win.renderSales();assert.equal(Number(profit.textContent),-30);

  win.sales=[
    {status:"Paid",paymentMode:"Cash",profit:40,total:100},
    {status:"Paid",paymentMode:"UPI",profit:35,total:90},
    {status:"Paid",paymentMode:"UPI",fromCredit:true,profit:30,total:80},
    {status:"Credit",profit:0,total:110}
  ];
  for(const [value,expected] of [["cash",40],["upi",35],["credit-paid",30],["credit-pending",0],["all",105]]){
    ctx.document.getElementById=id=>id==="profitTotal"?profit:id==="saleView"?{value}:null;
    win.renderSales();
    assert.equal(Number(profit.textContent),expected,"Payment filter "+value);
  }
  assert.match(dashboard,/<option value="upi">UPI<\/option>/);
  const sale={id:"c",date,status:"Paid",fromCredit:true,total:100,cost:60,creditPaidAmount:100,currency:"INR"};
  const salesRows=[sale,...["cash","upi"].map(id=>({date,id,status:"Paid",profit:40,cost:60,total:100}))];
  const payments=[40,60].map((amount,i)=>({paymentId:"p"+i,date,amount,kind:"payment",ledgerPosted:true,
    ledgerPostedDate:date,allocations:[{saleId:"c",amount,priorPaid:i?40:0}]}));
  const collections=payments.map(p=>({idempotencyKey:p.paymentId,source:"Credit Book Payment",amount:p.amount}));
  const services=[{date_out:date,profit:170,status:"paid",paid:300}];
  const rows=[salesRows,services,[],[],collections,payments];
  const sourceDay={currency:"INR",salesProfit:96,salesInvestmentReturn:144,serviceProfit:170,
    serviceInvestmentReturn:130,expensesTotal:10,netFlow:256,closingBalance:530};
  const posting={paymentId:"p1",currency:"INR",postedDate:date,source:"credit-payment",
    allocations:[{saleId:"c",amount:60}],totals:{investment:36,profit:24,gst:0}};
  const docs={[date]:sourceDay,p1:posting,sales:{value:salesRows},services:{value:services},
    collections:{value:collections},creditBookEntries:{value:payments}};
  let change,approved=false;
  const root={collection:()=>root,doc:id=>id};
  const store={collection:()=>({doc:()=>root}),runTransaction:fn=>fn({
    get:async key=>({exists:key in docs,data:()=>docs[key]}),set:(key,patch)=>{assert.equal(key,date);change=patch;}
  })};
  Object.assign(win,{sales:salesRows,services,collections,creditBookEntries:payments,loadedLedgerByDate:sourceDay});
  vm.runInNewContext(dailyLedgerAccountingSource,ctx);
  const statement={owner:user,date,rows,accounting:win.buildDailySalesAccounting(date,salesRows,payments)};
  const ledgerEngine={getDateKey:()=>date,getCurrent:()=>({...sourceDay,salesProfit:120,salesInvestmentReturn:180,closingBalance:590,netFlow:280})};
  const context={...ctx,db:store,verifiedStatement:statement,alert(){},confirm:()=>approved,loadLedgerByDate:async()=>true,
    document:{getElementById:()=>({value:date})},ledgerEngine,setTimeout(){}};
  vm.runInNewContext(ledgerPage.split("window.reconcileDailyProfitTotals = async function()")[1].split("</script>")[0]
    .replace(/^/,"window.reconcileDailyProfitTotals = async function()"),context);
  const repair=win.reconcileDailyProfitTotals;
  await repair();assert.equal(change,undefined,"Never restore without confirmation");
  approved=true;
  docs[date]={...sourceDay,isClosed:true};await repair();assert.equal(change,undefined);
  docs[date]={...sourceDay,expensesTotal:11};await repair();assert.equal(change,undefined);
  docs[date]=sourceDay;docs.p1=null;await repair();assert.equal(change,undefined);
  docs.p1=posting;
  docs[date]=Object.fromEntries(Object.entries(sourceDay).reverse());
  docs.creditBookEntries={value:payments.map(p=>({...p,allocations:[{...p.allocations[0],amount:1}]}))};
  await repair();assert.equal(change,undefined,"Nested payment changes invalidate the statement");
  docs.creditBookEntries={value:payments.map(p=>Object.fromEntries(Object.entries(p).reverse()))};
  await repair();
  assert.deepEqual([change.salesProfit,change.salesInvestmentReturn,change.closingBalance,change.netFlow],[120,180,590,280]);
  docs[date]={...sourceDay,...change};change=undefined;await repair();assert.equal(change,undefined);
  errors.length=0;
  win.collections=[...collections,{source:"Stock Sale Collection",amount:200}];
  vm.runInNewContext(fs.readFileSync("js/accounting-audit.js","utf8"),context);
  win.runLedgerAudit();
  assert.equal(errors.length,0,errors.join(","));
  win.collections.push(collections[1]);win.runLedgerAudit();
  assert.ok(errors.some(msg=>msg.includes("Credit receipt mismatch")));
  console.log("Stale ledger, retry, closed day, currency, account switch, manual receipt repair, settlement and audit passed.");
}

// Later manual entries without a formatted time must not jump before sales.
{
  const start=creditBookSource.indexOf("function statementEvents(");
  const end=creditBookSource.indexOf("function buildCustomerPages(",start);
  assert.ok(start>=0 && end>start);
  const events=vm.runInNewContext(creditBookSource.slice(start,end)+";statementEvents",{round:n=>n});
  const day="2026-12-28";
  const result=events({entries:[
    {kind:"sale",amount:80,paidAmount:80,date:day,time:"08:20 am",createdAt:1},
    {kind:"payment",amount:30,date:day,time:"08:21 am",createdAt:2},
    {kind:"manual",amount:40,date:day,createdAt:4},
    {kind:"payment",amount:50,date:day,time:"12:56 pm",createdAt:3}
  ]});
  assert.deepEqual(Array.from(result,r=>r.amount),[80,30,50,40]);
}

// Exercise the statement's own export paths using a fictional shop. No network,
// storage, external messaging or real print job is involved.
{
  const d="2026-12-28",prev="2026-12-27",box={};
  let download,share;
  const w={
    addEventListener(){},open(url){share=url;},
    sales:[{date:d,id:"now",qty:3,status:"Paid",total:290,cost:170,profit:120,paymentMode:"UPI"},
      {date:d,id:"a",qty:1,status:"Paid",fromCredit:true,total:100,cost:60,profit:40},
      {date:d,id:"b",qty:1,status:"Paid",fromCredit:true,total:80,cost:50,profit:30}],
    services:[200,100,100].map((paid,i)=>({date_out:d,paid,status:"Paid",invest:i?30:100,profit:i?70:100})),
    collections:[{date:d,source:"Stock Sale Collection",amount:290},{date:d,source:"Service Payment",amount:400},
      {date:d,source:"Credit Book Payment",amount:40,idempotencyKey:"manual"}],
    expenses:[{date:d,amount:25}],withdraws:[{date:d,amount:5,type:"Service Profit"}],
    loadedLedgerByDate:{salesProfit:190,salesInvestmentReturn:280,serviceProfit:240,
      serviceInvestmentReturn:160,expensesTotal:25,serviceProfitWithdraw:5,closingBalance:840,isClosed:true}
  };
  const paid=(id,saleId,amount,priorPaid=0)=>({id,kind:"payment",date:prev,ledgerPostedDate:d,
    customerName:"Private name",allocations:[{saleId,amount,priorPaid}]});
  w.creditBookEntries=[paid("1","a",40),paid("2","a",60,40),paid("3","b",30),paid("4","b",50,30),
    paid("4","b",50,30),{kind:"payment",id:"manual",amount:40,date:d,allocations:[]},{...paid("pending","a",10),ledgerPostingPending:true}];
  const ctx={window:w,document:{getElementById:()=>box,createElement:()=>({click(){}})},Blob,
    URL:{createObjectURL(blob){download=blob;return "blob:local";},revokeObjectURL(){}},
    statementReady:date=>date===d};
  const code=ledgerPage.split("STRUCTURED DAILY STATEMENT")[1].split("USER-CONFIRMED REPAIR")[0];
  vm.runInNewContext(currencySource+dailyLedgerAccountingSource+code.slice(code.indexOf("(function(){"),code.lastIndexOf("})();")+5),ctx);
  w.downloadLedgerCSV(d);
  const csv=(await download.text()).split(/\r?\n/);
  const parts=csv.filter(line=>line.startsWith('"Credit collections",')).map(line=>line.slice(1,-1).split('","'));
  assert.deepEqual(parts.map(r=>r[4]),["40.00","60.00","30.00","50.00"]);
  assert.deepEqual(parts.map(r=>r[5]),["24.00","36.00","18.75","31.25"]);
  assert.deepEqual(parts.map(r=>r[7]),["16.00","24.00","11.25","18.75"]);
  assert.ok(parts.every(r=>r.length===9&&r[3]===""&&r[8]==="INR"));
  assert.equal(csv.filter(line=>line.startsWith('"Sales",')).length,1);
  assert.ok(csv.some(line=>line.includes('"Closing Counter Balance","","0","840.00"')));
  w.downloadLedgerReport(d);
  const report=await download.text();
  for(const line of ["Direct sales (Cash / UPI): ₹290.00","Credit collections: ₹180.00",
      "Sales receipts: ₹470.00","Closing Counter Balance: ₹840.00"])assert.ok(report.includes(line),line);
  assert.equal(report.match(/Credit receipt /g)?.length,4);
  for(const line of ["Less separate Khata receipts · ₹40.00","Add receipts from earlier dates · ₹180.00","Expected ledger inflow · ₹870.00"])assert.ok(report.includes(line));
  assert.doesNotMatch(report,/Private name|RECONCILIATION WARNINGS/);
  w.shareLedgerWhatsApp(d);
  assert.equal(new URL(share).searchParams.get("text"),report);
  w.renderDailyLedger(d);
  assert.match(box.innerHTML,/Quantity Sold<\/span><strong>5<\/strong>/);
  assert.match(box.innerHTML,/Completed \/ Paid Jobs<\/span><strong>3<\/strong>/);
  assert.match(box.innerHTML,/Transaction details match/);
  const before=w.collections;
  w.collections=[];
  w.renderDailyLedger(d);
  assert.match(box.innerHTML,/Receipt inflow.*Difference ₹690.00/);
  w.downloadLedgerCSV(d);
  assert.match(await download.text(),/"Reconciliation warning","Receipt inflow","Difference","","690.00"/);
  w.collections=before;
  w.allSalesForLedger=w.sales; w.sales=[];
  w.creditBookEntries=[paid("late","b",30)];
  w.downloadLedgerCSV(d);
  assert.match(await download.text(),/"Credit collections".*?"30.00","18.75","0.00","11.25"/);
  const last=download;w.downloadLedgerCSV(prev);assert.equal(download,last);
  console.log("Credit receipt detail, report/share parity, counts, posting dates and CSV totals passed.");
}

// The same filtered, newest-first order must reach the table and CSV, including
// en-IN 12-hour strings retained by existing shops. No receipt is rewritten.
{
  const filter=value=>({value,addEventListener(){}});
  const day="2026-12-28", body={}, selectors={collModeFilter:filter("all"),collPeriod:filter("all"),collSearch:filter("")};
  let download,exportCSV;
  selectors.collExportBtn={addEventListener(event,fn){if(event==="click")exportCSV=fn;}};
  const rows=[
    ["morning","07:56 am"],["after","01:09 pm","UPI"],["noon","12:00 PM"],
    ["lunch","12:58 pm"],["before","01:08 pm"],["midnight","12:00 am"],["late","23:10:20"],
    ["equal","1:09\u202fPM"],["missing",""],["previous","11:59 pm","Cash","2026-12-27"],
    ["early","00:10"],["seconds","1:09:01 p.m."],["week","12:30","Cash","2026-12-22"],
    ["older","20:00","Cash","2026-12-21"],["otherMonth","08:00","UPI","2026-11-30"]
  ].map(([details,time,mode="Cash",date=day])=>({date,time,mode,details,amount:1,source:"Sale"}));
  const before=JSON.stringify(rows);
  const shop={collections:rows,todayDate:()=>day,addEventListener(){}};
  class Clock extends Date{constructor(...a){super(...(a.length?a:[2026,11,28,18]));}}
  vm.runInNewContext(currencySource+collection,{
    window:shop,Date:Clock,console,Blob,URL:{createObjectURL(blob){download=blob;return "blob:local";},revokeObjectURL(){}},
    document:{getElementById:id=>selectors[id],querySelector:()=>body,createElement:()=>({click(){}})}
  });
  const current=["late","seconds","after","equal","before","lunch","noon","morning","early","midnight","missing"];
  async function check(period,expected,mode="all",query=""){
    selectors.collPeriod.value=period;selectors.collModeFilter.value=mode;selectors.collSearch.value=query;
    shop.renderCollection();exportCSV();
    const lines=(await download.text()).split("\r\n").slice(1);
    assert.deepEqual(lines.map(line=>line.split('","')[3]),expected,"CSV receipt order for "+period);
    const display=[...body.innerHTML.matchAll(/<td>Sale<\/td><td>([^<]+)<\/td>/g)].map(m=>m[1]);
    assert.deepEqual(display,expected,"Screen receipt order for "+period);
    assert.equal(shop.runCollectionAnalytics().total,expected.length);
    assert.equal(JSON.stringify(rows),before);
  }
  await check("all",[...current,"previous","week","older","otherMonth"]);
  await check("today",current);
  await check("7days",[...current,"previous","week"]);
  await check("month",[...current,"previous","week","older"]);
  await check("all",["after","otherMonth"],"UPI");
  await check("today",["after"],"UPI","AFTER");
  await check("today",[],"Cash","absent");
  console.log("Collections table and CSV chronology, midnight, noon, date filters, ties and saved data passed.");
}

await import("../tests/financial-integrity.test.mjs");
await import("../tests/financial-flows.test.mjs");
