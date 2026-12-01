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
      const snapshot = await ledgerRef.limit(400).get();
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
      "renderTypes", "renderStock", "renderSales", "renderWanting",
      "renderExpenses", "renderCollection", "renderUniversalBar",
      "renderAnalytics", "updateSummaryCards", "renderLedger"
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
    if (!user || !window.db || !window.__cloudReady) {
      alert("Cloud connection is not ready. No reset was performed. Please refresh and try again.");
      return;
    }

    button.disabled = true;
    button.textContent = "Resetting…";
    try {
      // Delete historical daily ledger documents, then atomically write empty data snapshots.
      const deletedLedgerDocs = await clearUserLedger(user.uid);
      await writeResetState(user.uid);
      clearLocalBusinessState();
      await refreshBusinessUI();
      closeDialog();
      alert("Business data reset completed. Your login, Business Profile and account settings were kept.");
      console.info("Business data reset completed for current user. Ledger documents deleted:", deletedLedgerDocs);
    } catch (error) {
      console.error("Business data reset failed:", error);
      alert("Reset could not be fully completed. Do not repeat it yet. Check your internet connection and contact support with the browser console error.");
    } finally {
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
