/* NT DMS 확장팩 2.0 - 화면 읽기 전용
   - DMS에 직접 요청을 보내지 않습니다 (자동 조회·로그인 유지 없음).
   - 직원이 'RO 리포트' 또는 '예약 현황 리포트' 화면에서 [조회]를 누르거나 페이지를 넘기면,
     화면 표에 이미 나온 내용만 읽어서 대시보드로 보냅니다. */
(function(){
  "use strict";
  if (window.__ntDmsReader) return; window.__ntDmsReader = true;
  const path = location.pathname;
  const KIND = path.indexOf("selectRawRptByRoRptMain") >= 0 ? "ro"
             : path.indexOf("selectRawRptByResvStatMain") >= 0 ? "resv" : null;
  if (!KIND) return;                                   // 두 리포트 화면이 아니면 아무것도 안 함
  const DROP = ["custPhone","resvPhone","resvNm","custOpi","roNote","ordDlrOpinionMtr","inDlrOpinionMtr","dlrOpi","regUsrIp","custNo"];

  function toast(msg, warn){
    let el = document.getElementById("nt-dms-toast");
    if (!el){
      el = document.createElement("div"); el.id = "nt-dms-toast";
      el.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:99999;padding:8px 12px;border-radius:6px;font:12px/1.4 'Malgun Gothic',sans-serif;color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.25);max-width:340px";
      document.body.appendChild(el);
    }
    el.style.background = warn ? "#c0392b" : "#1c3c6e";
    el.textContent = msg; el.style.display = "block";
    clearTimeout(el._t); el._t = setTimeout(() => { el.style.display = "none"; }, warn ? 9000 : 6000);
  }
  function val(id){ try { const e = document.getElementById(id); return e ? String(e.value || "") : ""; } catch(e){ return ""; } }

  function capture(grid){
    try {
      const ds = grid.dataSource;
      const rows = ds.view().map(r => { const o = r.toJSON ? r.toJSON() : Object.assign({}, r); DROP.forEach(k => delete o[k]); return o; });
      if (!rows.length) return;
      const page = ds.page() || 1, pages = ds.totalPages() || 1, total = ds.total() || rows.length;
      window.postMessage({ source: "nt-dms", type: "capture", kind: KIND, rows, page, pages, total,
                           basis: val("sDay"), start: val("sSearchStartDt"), end: val("sSearchEndDt"), at: new Date().toISOString() }, location.origin);
      const name = KIND === "ro" ? "RO" : "예약";
      if (pages > 1 && page < pages) toast(`대시보드 반영: ${name} ${rows.length}건 (${page}/${pages}쪽) — 다음 쪽도 넘겨 주세요`, true);
      else toast(`대시보드 반영: ${name} ${rows.length}건` + (pages > 1 ? ` (${page}/${pages}쪽)` : "") + " ✓");
    } catch(e){ toast("대시보드 반영 실패: " + (e.message || e), true); }
  }
  // 표(grid)가 만들어질 때까지 기다렸다가 '표 내용이 바뀔 때(조회·페이지 이동)' 이벤트에만 연결
  let tries = 0;
  const timer = setInterval(() => {
    tries++;
    try {
      const $ = window.jQuery;
      const grid = $ && ($("#grid").data("kendoExtGrid") || $("#grid").data("kendoGrid"));
      if (grid){ clearInterval(timer); grid.bind("dataBound", () => capture(grid)); }
    } catch(e){}
    if (tries > 120) clearInterval(timer);   // 2분 안에 표가 없으면 포기 (화면 조작용 타이머일 뿐, DMS 요청 없음)
  }, 1000);
})();
