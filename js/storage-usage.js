/* =========================================================
   KHARCHASAATHI — STORAGE & DATA USAGE (CLIENT ESTIMATE)
   Measures currently hydrated business payload only. It is
   not a Firebase billing/quota meter and excludes indexes,
   Firestore document overhead and unloaded historical docs.
========================================================= */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const encoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
  const bytesOf = (value) => {
    const json = JSON.stringify(value ?? null);
    return encoder ? encoder.encode(json).length : unescape(encodeURIComponent(json)).length;
  };
  const formatBytes = (bytes) => {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return (bytes / Math.pow(1024, index)).toFixed(index ? 2 : 0) + " " + units[index];
  };
  const groups = [
    { key: "creditBookEntries", label: "Customer Khata Book" },
    { key: "sales", label: "Sales" },
    { key: "collections", label: "Collections" },
    { key: "stock", label: "Stock" },
    { key: "expenses", label: "Expenses" },
    { key: "services", label: "Services" },
    { key: "types", label: "Categories" },
    { key: "wanting", label: "Wanting list" },
    { key: "withdrawals", label: "Withdrawals" }
  ];
  function render() {
    const root = $("ksStorageUsage");
    if (!root) return;
    const rows = groups.map((group) => ({
      ...group,
      bytes: bytesOf(Array.isArray(window[group.key]) ? window[group.key] : [])
    }));
    const currentLedger = window.ledgerEngine?.getCurrent?.() || window.ledger || {};
    const ledgerBytes = bytesOf(currentLedger);
    rows.push({ key: "ledger", label: "Current Daily Ledger (loaded)", bytes: ledgerBytes });
    const total = rows.reduce((sum, row) => sum + row.bytes, 0);
    const list = $("ksStorageBreakdown");
    if (list) {
      list.innerHTML = rows.map((row) =>
        '<div class="ks-storage-row"><span>' + row.label + '</span><strong>' + formatBytes(row.bytes) + '</strong></div>'
      ).join("");
    }
    const used = $("ksStorageUsed");
    if (used) used.textContent = formatBytes(total);
    const updated = $("ksStorageUpdated");
    if (updated) updated.textContent = "Updated " + new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
    const quota = $("ksStorageRemaining");
    if (quota) quota.textContent = "Not configured";
    const note = $("ksStorageNote");
    if (note) note.textContent = "This is an estimate of business data currently loaded in this browser. It does not include all historical Daily Ledger documents, Firestore indexes or storage overhead. No per-user storage quota is configured, so remaining capacity and Firebase billing usage cannot yet be stated accurately.";
  }
  document.addEventListener("DOMContentLoaded", () => {
    render();
    window.addEventListener("cloud-data-loaded", render);
    window.addEventListener("credit-book-updated", render);
    window.addEventListener("ledger-updated", render);
    window.addEventListener("ledger-ready", render);
    window.addEventListener("storage", render);
    $("ksStorageRefresh")?.addEventListener("click", render);
  });
  window.renderStorageUsageEstimate = render;
})();