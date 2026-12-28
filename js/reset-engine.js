/* ===========================================================
   reset-engine.js — single, cloud-confirmed business data reset
   Keeps authentication, business profile and account settings.
=========================================================== */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const emptyOffsets = () => ({
    net: 0, sale: 0, service: 0, stock: 0,
    servInv: 0, expenses: 0, expensesLive: 0, expensesSettled: 0
  });

  function openDialog() {
    const modal = $("resetConfirmModal");
    const input = $("resetConfirmText");
    const confirmButton = $("confirmResetBtn");
    if (!modal || !input || !confirmButton) return;
    input.value = "";
    confirmButton.disabled = true;
    modal.hidden = false;
    input.focus();
  }

  function closeDialog() {
    const modal = $("resetConfirmModal");
    if (modal) modal.hidden = true;
  }

  // Copy the complete Daily Ledger to a per-user archive and verify it
  // before deleting any live ledger documents. Khata entries and posting
  // receipts remain in their original collections and are never rewritten.
  async function archiveUserLedger(uid) {
    const userRef = window.db.collection("users").doc(uid);
    const ledgerRef = userRef.collection("ledger");
    const archiveId = "reset-" + new Date().toISOString().replace(/[:.]/g, "-") +
      "-" + Math.random().toString(36).slice(2, 8);
    const archiveRef = userRef.collection("resetArchives").doc(archiveId);
    const archiveLedgerRef = archiveRef.collection("ledger");
    const createdAt = Date.now();

    await archiveRef.set({
      archiveId,
      type: "business-reset-ledger-archive",
      schemaVersion: 1,
      status: "copying",
      createdAt,
      sourceCollection: "users/" + uid + "/ledger",
      khataPreserved: true,
      ledgerPostingReceiptsPreserved: true
    });

    let cursor = null;
    let copied = 0;
    while (true) {
      let query = ledgerRef.orderBy(window.firebase.firestore.FieldPath.documentId()).limit(350);
      if (cursor) query = query.startAfter(cursor);
      const page = await query.get({ source: "server" });
      if (page.empty) break;

      const batch = window.db.batch();
      page.docs.forEach((doc) => {
        batch.set(archiveLedgerRef.doc(doc.id), {
          sourceDocumentId: doc.id,
          sourceData: doc.data()
        });
      });
      await batch.commit();
      copied += page.size;
      cursor = page.docs[page.docs.length - 1];
      if (page.size < 350) break;
    }

    const archived = await archiveLedgerRef.get({ source: "server" });
    if (archived.size !== copied) {
      throw new Error("Ledger archive verification failed: expected " + copied +
        " records but found " + archived.size);
    }

    await archiveRef.set({
      status: "verified",
      ledgerDocumentCount: copied,
      verifiedAt: Date.now()
    }, { merge: true });

    const header = await archiveRef.get({ source: "server" });
    if (!header.exists || header.data()?.status !== "verified" ||
        Number(header.data()?.ledgerDocumentCount) !== copied) {
      throw new Error("Ledger archive header verification failed.");
    }
    return { archiveId, copied };
  }

  async function clearUserLedger(uid) {
    const ledgerRef = window.db.collection("users").doc(uid).collection("ledger");
    let deleted = 0;
    while (true) {
      const snapshot = await ledgerRef.limit(400).get({ source: "server" });
      if (snapshot.empty) break;
      const batch = window.db.batch();
      snapshot.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
      deleted += snapshot.size;
      if (snapshot.size < 400) break;
    }
    const remaining = await ledgerRef.get({ source: "server" });
    if (!remaining.empty) {
      throw new Error("Daily Ledger deletion verification failed: " + remaining.size + " documents remain.");
    }
    return deleted;
  }

  async function writeResetState(uid) {
    const userData = window.db.collection("users").doc(uid).collection("data");
    const resetValues = {
      types: [],
      stock: [],
      sales: [],
      services: [],
      expenses: [],
      collections: [],
      wanting: [],
      withdrawals: [],
      withdraws: [],
      offsets: emptyOffsets(),
      dashboardOffset: 0,
      unMetrics: {}
    };
    const batch = window.db.batch();
    const updated = Date.now();
    Object.entries(resetValues).forEach(([key, value]) => {
      batch.set(userData.doc(key), { value, updated });
    });
    await batch.commit();
    return resetValues;
  }

  async function verifyResetState(uid, resetValues) {
    const userData = window.db.collection("users").doc(uid).collection("data");
    const checks = await Promise.all(Object.entries(resetValues).map(async ([key, expected]) => {
      const snap = await userData.doc(key).get({ source: "server" });
      if (!snap.exists) throw new Error("Reset verification failed: missing " + key);
      const actual = snap.data()?.value;
      const stable = value => {
        if (Array.isArray(value)) return value.map(stable);
        if (value && typeof value === "object") {
          return Object.keys(value).sort().reduce((out, name) => {
            out[name] = stable(value[name]);
            return out;
          }, {});
        }
        return value;
      };
      if (JSON.stringify(stable(actual)) !== JSON.stringify(stable(expected))) {
        throw new Error("Reset verification failed: " + key + " is not empty");
      }
    }));
    const ledger = await window.db.collection("users").doc(uid).collection("ledger").get({ source: "server" });
    if (!ledger.empty) throw new Error("Reset verification failed: historical ledger documents remain");
    return true;
  }

  function clearLocalBusinessState() {
    window.types = [];
    window.stock = [];
    window.sales = [];
    window.services = [];
    window.expenses = [];
    window.collections = [];
    window.wanting = [];
    window.withdrawals = [];
    window.withdraws = [];
    // Withdrawal History renders from __withdrawals (the cloud-backed source).
    window.__withdrawals = [];
    window.__withdrawHistory = [];
    window.__offsets = emptyOffsets();
    window.__dashboardOffset = 0;
    window.__dashboardViewCleared = false;
    window.__unMetrics = {};
    window.ledger = [];
    window.gst = [];

    const ledger = window.ledgerEngine?.getCurrent?.();
    if (ledger) {
      Object.assign(ledger, {
        salesProfit: 0, serviceProfit: 0,
        salesInvestmentReturn: 0, serviceInvestmentReturn: 0,
        expensesTotal: 0, withdrawalsTotal: 0,
        stockWithdrawTotal: 0, serviceWithdrawTotal: 0,
        openingWithdraw: 0, gstCollected: 0, gstPaid: 0,
        netFlow: 0
      });
    }
  }

  async function refreshBusinessUI() {
    const calls = [
      "renderTypes", "renderStock", "renderSales", "renderCreditBook", "renderWanting",
      "renderExpenses", "renderCollection", "renderUniversalBar",
      "renderAnalytics", "updateSummaryCards", "renderLedger", "renderWithdraw"
    ];
    calls.forEach((name) => {
      try { if (typeof window[name] === "function") window[name](); }
      catch (error) { console.warn("Reset UI refresh failed:", name, error); }
    });
    try { window.__svcRefresh?.(); } catch (error) {
      console.warn("Service UI refresh failed:", error);
    }
    window.dispatchEvent(new Event("cloud-data-loaded"));
    window.dispatchEvent(new Event("ledger-updated"));
    window.dispatchEvent(new Event("ledger-ready"));
    if (window.ledgerEngine?.refresh) await window.ledgerEngine.refresh();
  }

  async function performReset() {
    const button = $("confirmResetBtn");
    if (!button || button.disabled || $("resetConfirmText")?.value.trim().toUpperCase() !== "RESET") return;
    const user = window.auth?.currentUser;
    if (!user || !window.db || !window.__cloudReady ||
        typeof window.pauseCloudSavesAndFlush !== "function") {
      alert("Cloud connection is not ready. No reset was performed. Please refresh and try again.");
      return;
    }

    button.disabled = true;
    button.textContent = "Resetting…";
    let resetPaused = false;
    try {
      // Protect the independent Customer Khata Book. A global reset is blocked
      // while any customer still owes money because live Sale snapshots are
      // required for future installment investment/profit/GST posting.
      const khataRows = Array.isArray(window.creditBookEntries) ? window.creditBookEntries : [];
      if(window.__financialWrite||khataRows.some(x=>x?.kind==="payment"&&
          (x.ledgerPostingPending || (x.accountingPostingVersion>=1 && x.allocations?.length && !x.ledgerPosted)))){
        alert("Reset blocked. Confirm all pending receipts first.");
        return;
      }
      const customerBalances = new Map();
      khataRows.forEach((entry) => {
        if (!entry?.customerId || entry.kind === "customer" || entry.kind === "payment") return;
        const amount = Math.max(0, Number(entry.amount) || 0);
        const paid = Math.min(amount, Math.max(0, Number(entry.paidAmount) || 0));
        customerBalances.set(entry.customerId, (customerBalances.get(entry.customerId) || 0) + amount - paid);
      });
      const outstanding = [...customerBalances.values()].reduce((sum, amount) => sum + amount, 0);
      const pendingCustomers = [...customerBalances.entries()].filter(([, amount]) => window.KSMoney.minor(amount) > 0).length;
      if (window.KSMoney.minor(outstanding) > 0) {
        alert("Business Reset blocked. Customer Khata is preserved, and " + pendingCustomers +
          " customer account(s) still have " + window.KSMoney.format(outstanding) +
          " outstanding. Settle the balances first. This protects the Sale accounting snapshots needed for future credit installments.");
        return;
      }

      // Stop delayed saves and wait for already-running writes before clearing data.
      await window.pauseCloudSavesAndFlush();
      resetPaused = true;

      // Preserve a verified copy of the old Daily Ledger before clearing it.
      // If archive copy or verification fails, stop here and leave live records untouched.
      const ledgerArchive = await archiveUserLedger(user.uid);
      const deletedLedgerDocs = await clearUserLedger(user.uid);
      const resetValues = await writeResetState(user.uid);

      // Do not report success until the server confirms every empty snapshot and ledger deletion.
      await verifyResetState(user.uid, resetValues);
      clearLocalBusinessState();
      await refreshBusinessUI();
      closeDialog();
      alert("Business data reset completed and verified. Your login, Business Profile, Customer Khata, and payment posting receipts were kept. A verified Daily Ledger archive was saved (" + ledgerArchive.copied + " records).");
      console.info("Business data reset completed and verified. Ledger archive:", ledgerArchive.archiveId, "records:", ledgerArchive.copied, "deleted:", deletedLedgerDocs);
    } catch (error) {
      console.error("Business data reset failed:", error);
      alert("Reset could not be fully completed or verified. Your data has not been reported as reset. Keep this page open and contact support with the browser console error.");
    } finally {
      if (resetPaused) window.resumeCloudSaves?.();
      button.textContent = "Reset permanently";
      button.disabled = $("resetConfirmText")?.value.trim().toUpperCase() !== "RESET";
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    $("resetAllDataBtn")?.addEventListener("click", openDialog);
    $("cancelResetBtn")?.addEventListener("click", closeDialog);
    $("resetConfirmText")?.addEventListener("input", (event) => {
      $("confirmResetBtn").disabled = event.target.value.trim().toUpperCase() !== "RESET";
    });
    $("confirmResetBtn")?.addEventListener("click", performReset);
    $("resetConfirmModal")?.addEventListener("click", (event) => {
      if (event.target === $("resetConfirmModal")) closeDialog();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !$("resetConfirmModal")?.hidden) closeDialog();
    });
  });
})();
