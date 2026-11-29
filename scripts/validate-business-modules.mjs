import fs from "node:fs";
import assert from "node:assert/strict";

const dashboard = fs.readFileSync("tools/business-dashboard.html", "utf8");
const service = fs.readFileSync("js/service.js", "utf8");
const setup = fs.readFileSync("js/business-setup.js", "utf8");
const firebase = fs.readFileSync("js/firebase.js", "utf8");

const requiredDashboardIds = [
  "svcWorkType","svcServiceCategory","svcServiceName","svcAddress","svcScheduledAt","svcDueDate",
  "svcAssignedTo","svcDescription","svcCharge","svcMaterialCost",
  "svcLabourCost","svcOtherCost","svcTotalJobs","svcScheduledCount",
  "svcInProgressCount","svcPaymentPendingCount","svcRevenueTotal"
];
for (const id of requiredDashboardIds) {
  assert.match(dashboard, new RegExp('id="' + id + '"'), "Missing dashboard element: " + id);
}
assert.match(dashboard, /\/js\/business-setup\.js/, "Business setup script is not loaded");
assert.match(dashboard, /data-ks-open-profile/, "Business Profile editor button is missing");
assert.match(dashboard, /Services &amp; Work Manager/, "Universal service manager heading is missing");
assert.doesNotMatch(dashboard, /id="clearServiceBtn"/, "Destructive clear-all service button must not be exposed");
assert.match(setup, /businessSetupRequired/, "New-account onboarding flag is not checked");
assert.match(setup, /onboardingCompleted/, "Business profile completion state is not checked");
assert.match(setup, /collection\("settings"\)\.doc\("businessProfile"\)/, "User-scoped profile document path is missing");
assert.match(firebase, /businessSetupRequired:\s*true/, "New users are not marked for onboarding");
assert.match(service, /workType:/, "Universal service workType field is missing");
assert.match(service, /serviceCategory:/, "Business service category is not stored with the job");
assert.match(setup, /applyServiceCategories/, "Business service categories are not connected to the service form");
assert.match(service, /materialCost:/, "Service material cost field is missing");
assert.match(service, /workStatus:/, "Work lifecycle status field is missing");
assert.match(service, /Service history retained after ledger close/, "Service history retention guard is missing");
console.log("KharchaSaathi business setup and universal services checks passed.");
