const DEF = { url: "https://nt-server.tail55a6d4.ts.net", anon: "" };
const $ = (id) => document.getElementById(id);
async function load(){
  const c = await chrome.storage.local.get(["url","anon","token","status"]);
  $("url").value = c.url || DEF.url;
  $("anon").value = c.anon || "";
  $("anon").placeholder = "(기본값 사용)";
  $("token").value = c.token || "";
  show(c.status);
}
function show(st){
  if (!st) { $("st").textContent = "아직 실행 기록이 없습니다.\nDMS의 RO 리포트·예약 현황 리포트에서 [조회]를 누르면 화면 내용이 대시보드에 반영됩니다."; return; }
  const t = new Date(st.at).toLocaleString("ko-KR");
  $("st").textContent = (st.ok ? "✅ 정상" : "⚠️ 확인 필요") + "  (" + t + ")\n" + (st.msg || "");
}
$("save").onclick = async () => {
  const v = { url: $("url").value.trim() || DEF.url, token: $("token").value.trim() };
  if ($("anon").value.trim()) v.anon = $("anon").value.trim(); else await chrome.storage.local.remove("anon");
  await chrome.storage.local.set(v);
  $("st").textContent = "저장했습니다. DMS 리포트 화면에서 [조회]를 눌러 확인해 보세요.";
};

chrome.storage.onChanged.addListener((ch) => { if (ch.status) show(ch.status.newValue); });
load();
