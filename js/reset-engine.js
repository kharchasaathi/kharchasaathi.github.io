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
      const customerBalances = new Map();
      khataRows.forEach((entry) => {
        if (!entry?.customerId || entry.kind === "customer" || entry.kind === "payment") return;
        const amount = Math.max(0, Number(entry.amount) || 0);
        const paid = Math.min(amount, Math.max(0, Number(entry.paidAmount) || 0));
        customerBalances.set(entry.customerId, (customerBalances.get(entry.customerId) || 0) + amount - paid);
      });
      const outstanding = [...customerBalances.values()].reduce((sum, amount) => sum + amount, 0);
      const pendingCustomers = [...customerBalances.entries()].filter(([, amount]) => amount > 0.009).length;
      if (outstanding > 0.009) {
        alert("Business Reset blocked. Customer Khata is preserved, and " + pendingCustomers +
          " customer account(s) still have ₹" + outstanding.toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2}) +
          " outstanding. Settle the balances first. This protects the Sale accounting snapshots needed for future credit installments.");
        return;
      }

      // Stop delayed saves and wait for already-running writes before clearing data.
      await window.pauseCloudSavesAndFlush();
      resetPaused = true;

      // Remove daily ledger documents and reset business snapshots; Customer Khata is intentionally excluded.
      const deletedLedgerDocs = await clearUserLedger(user.uid);
      const resetValues = await writeResetState(user.uid);

      // Do not report success until the server confirms every empty snapshot and ledger deletion.
      await verifyResetState(user.uid, resetValues);
      clearLocalBusinessState();
      await refreshBusinessUI();
      closeDialog();
      alert("Business data reset completed and verified. Your login, Business Profile and account settings were kept.");
      console.info("Business data reset completed and verified. Ledger documents deleted:", deletedLedgerDocs);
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
