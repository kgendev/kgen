// ====== KGEN main.js · v1.24.3 · 2026-12-27 ======
// ── Offline support (PWA) ────────────────────────────────────────
// Registers sw.js so KGEN keeps working without a network connection.
// Service workers need https:// or localhost; on file:// this is skipped.
// sw.js sits next to main.js at the site root; resolve it from this
// script's URL so feature pages in sub-folders register the same worker.
var KGEN_SW_URL = document.currentScript ? new URL("sw.js", document.currentScript.src).href : "/sw.js";
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register(KGEN_SW_URL).catch(function () {});
  });
}
