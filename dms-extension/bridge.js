/* page.js(DMS 리포트 화면) -> background.js(확장 프로그램) 연결 */
window.addEventListener("message", (ev) => {
  if (ev.source !== window || !ev.data || ev.data.source !== "nt-dms") return;
  try { chrome.runtime.sendMessage({ kind: "dms", payload: ev.data }); } catch (e) {}
});
