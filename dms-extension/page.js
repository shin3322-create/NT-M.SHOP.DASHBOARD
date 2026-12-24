/* NT DMS 확장팩 2.1 - 리포트 화면(iframe) 안에서 실행
   - 직원이 [조회]하거나 페이지를 넘기면 화면 표 내용을 대시보드로 보냄 (DMS에 직접 요청하지 않음)
   - 화면의 [리셉션]/[어드바이저] 버튼을 누르면: 오늘 날짜로 맞추고 DMS의 [조회] 버튼을 대신 눌러 줌 */
(function(){
  "use strict";
  if (window.__ntDmsReader) return; window.__ntDmsReader = true;
  const path = location.pathname;
  const KIND = path.indexOf("selectRawRptByRoRptMain") >= 0 ? "ro"
             : path.indexOf("selectRawRptByResvStatMain") >= 0 ? "resv" : null;
  if (!KIND) return;
  const DROP = ["custPhone","resvPhone","resvNm","custOpi","roNote","ordDlrOpinionMtr","inDlrOpinionMtr","dlrOpi","regUsrIp","custNo"];
  const $ = () => window.jQuery;
  let auto = null;
  let auto0days = 30;
  const OPEN_DAYS = 30;   // [미종료 RO] 버튼: RO발행일 기준 최근 30일   // 버튼으로 시작한 조회: { steps:[basis…], idx, total }

  function toast(msg, warn){
    let el = document.getElementById("nt-dms-toast");
    if (!el){
      el = document.createElement("div"); el.id = "nt-dms-toast";
      el.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:99999;padding:8px 12px;border-radius:6px;font:12px/1.4 'Malgun Gothic',sans-serif;color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.25);max-width:360px";
      document.body.appendChild(el);
    }
    el.style.background = warn ? "#c0392b" : "#1c3c6e";
    el.textContent = msg; el.style.display = "block";
    clearTimeout(el._t); el._t = setTimeout(() => { el.style.display = "none"; }, warn ? 9000 : 6000);
  }
  const report = (msg, ok) => { try { window.top.postMessage({ source: "nt-dms-ui", type: "done", kind: KIND, msg, ok }, location.origin); } catch(e){} };
  function val(id){ try { const e = document.getElementById(id); return e ? String(e.value || "") : ""; } catch(e){ return ""; } }
  function grid(){ const j = $(); return j && (j("#grid").data("kendoExtGrid") || j("#grid").data("kendoGrid")); }

  function capture(g){
    try {
      const ds = g.dataSource;
      const rows = ds.view().map(r => { const o = r.toJSON ? r.toJSON() : Object.assign({}, r); DROP.forEach(k => delete o[k]); return o; });
      const page = ds.page() || 1, pages = ds.totalPages() || 1;
      if (rows.length){
        window.postMessage({ source: "nt-dms", type: "capture", kind: KIND, mode: auto ? auto.mode : "", rows, page, pages, total: ds.total(),
                             basis: val("sDay"), start: val("sSearchStartDt"), end: val("sSearchEndDt"), at: new Date().toISOString() }, location.origin);
      }
      const name = KIND === "ro" ? "RO" : "예약";
      if (auto){
        clearTimeout(watchdog);
        auto.total += rows.length;
        if (page < pages) { setTimeout(() => ds.page(page + 1), 800); return; }   // 버튼 조회: 마지막 쪽까지 넘김
        auto.idx++;
        if (auto.idx < auto.steps.length) { setTimeout(() => runStep(), 800); return; }
        const msg = auto.mode === "lookup" ? `RO ${auto.steps[0].ro} 조회 완료 (${auto.total}건) ✓` : auto.mode === "open" ? `미종료 RO 확인 완료: 최근 ${auto0days}일 RO ${auto.total}건 확인 ✓ (대시보드 목록 갱신)` : `대시보드 반영 완료: ${name} ${auto.total}건 ✓`;
        auto = null; toast(msg); report(msg, true); return;
      }
      if (!rows.length) return;
      if (pages > 1 && page < pages) toast(`대시보드 반영: ${name} ${rows.length}건 (${page}/${pages}쪽) — 다음 쪽도 넘겨 주세요`, true);
      else toast(`대시보드 반영: ${name} ${rows.length}건` + (pages > 1 ? ` (${page}/${pages}쪽)` : "") + " ✓");
    } catch(e){ toast("대시보드 반영 실패: " + (e.message || e), true); }
  }

  /* 오늘 날짜 + 조회 기준을 맞추고 DMS의 [조회] 버튼을 누름 */
  function todayStr(sample, offset){
    const d = new Date(Date.now() + (offset || 0) * 86400e3), y = d.getFullYear(), m = String(d.getMonth()+1).padStart(2,"0"), dd = String(d.getDate()).padStart(2,"0");
    const mt = /^\d{4}([-.\/]?)\d{2}\1\d{2}$/.exec(String(sample || "").trim());
    const sep = mt ? mt[1] : "-";
    return y + sep + m + sep + dd;
  }
  function popupText(){   // DMS가 띄운 경고창/알림 문구
    const sel = ".k-window:visible .k-window-content, .k-dialog:visible .k-dialog-content, .k-notification:visible, .k-popup-edit-form:visible";
    try { return ($()(sel).map((i, e) => $()(e).text().trim()).get().filter(Boolean).join(" / ") || "").slice(0, 120); } catch(e){ return ""; }
  }
  /* 지점 선택: 군산·목포·서산(코드 38·36·35)만 체크 — 리셉션=예약 지점, 어드바이저=AS 지점 (둘 다 sBrchCdList 칸) */
  const MY_BRANCHES = ["38", "36", "35"];
  function setBranches(){
    const j = $();
    const el = j("#sBrchCdList");
    if (!el.length) return "칸 없음";
    // 1) 켄도 위젯(멀티 선택/체크 드롭다운)이면 value([...])
    const data = el.data() || {};
    for (const k of Object.keys(data)) {
      const w = data[k];
      if (w && typeof w.value === "function" && /^kendo/.test(k)) {
        try { w.value(MY_BRANCHES); w.trigger("change"); return k + ":" + JSON.stringify(w.value()); } catch(e){}
      }
    }
    // 2) 체크박스 목록이면 그 3곳만 체크
    const boxes = j("input[type=checkbox][name=sBrchCdList], #sBrchCdList input[type=checkbox]");
    if (boxes.length) {
      boxes.each((i, b) => { const on = MY_BRANCHES.indexOf(String(b.value)) >= 0; if (b.checked !== on) j(b).prop("checked", on).trigger("change"); });
      return "체크박스";
    }
    // 3) 일반 select multiple
    if (el.is("select")) { el.val(MY_BRANCHES).trigger("change"); return "select:" + JSON.stringify(el.val()); }
    return "설정 방법 모름";
  }
  let watchdog = null, diag = {};
  function runStep(){
    const j = $();
    diag = { step: auto.steps[auto.idx].basis };
    try {
      const st = auto.steps[auto.idx], basis = st.basis;
      const dd = j("#sDay").data("kendoExtDropDownList") || j("#sDay").data("kendoDropDownList");
      diag.dd = dd ? "있음" : "없음";
      if (dd && basis) { dd.value(basis); dd.trigger("change"); diag.basis = dd.value(); }
      [["sSearchStartDt", st.from || 0], ["sSearchEndDt", 0]].forEach(([id, off]) => {
        const el = j("#" + id);
        const dp = el.data("kendoExtMaskedDatePicker") || el.data("kendoDatePicker");
        const want = todayStr(el.val(), off);
        if (dp) { dp.value(want); if (!dp.value()) { const t = new Date(Date.now() + off * 86400e3); t.setHours(0,0,0,0); dp.value(t); } dp.trigger("change"); }
        else el.val(want).trigger("change");
        diag[id] = (dp ? "" : "(입력칸)") + el.val();
      });
      diag.brch = setBranches();
      // RO번호 칸: [RO 조회](대시보드 🔍)일 때만 넣고, 평소 조회에서는 비움
      const roEl = j("#sRoNo");
      if (st.ro && !roEl.length) throw new Error("RO번호 입력칸(sRoNo)을 찾지 못했습니다");
      if (roEl.length) { roEl.val(st.ro || "").trigger("change"); diag.ro = roEl.val(); }
      const btn = j("#btnSearch");
      diag.btn = btn.length ? "있음" : "없음";
      btn.trigger("click");
    } catch(e){
      diag.err = e.message || String(e);
      if (auto && auto.mode === "lookup") { const m = "RO 조회 실패: " + diag.err; auto = null; toast(m, true); report(m, false); return; }
    }
    clearTimeout(watchdog);
    watchdog = setTimeout(() => {      // 20초 안에 결과가 안 오면 원인 정보를 보여 줌
      if (!auto) return;
      const why = `기준 ${diag.basis || diag.step}(${diag.dd}) · 기간 ${diag.sSearchStartDt}~${diag.sSearchEndDt} · 지점 ${diag.brch} · 조회버튼 ${diag.btn}` +
                  (diag.err ? ` · 오류 ${diag.err}` : "") + (popupText() ? ` · DMS창: ${popupText()}` : "");
      const m = "자동 조회 응답 없음 → 이 화면을 캡처해서 보내 주세요. [" + why + "]";
      auto = null; toast(m, true); report(m, false);
    }, 20000);
  }
  function start(steps, mode){
    if (auto) return;
    if (!grid()) { report("화면이 아직 준비되지 않았습니다. 잠시 후 다시 눌러 주세요.", false); return; }
    auto = { steps, idx: 0, total: 0, mode };
    toast(mode === "lookup" ? `RO ${steps[0].ro} 조회 중…` : mode === "open" ? `미종료 RO: 최근 ${auto0days}일 RO 확인 중… (${auto0days > 30 ? "2~3분" : "1분 정도"} 걸립니다)` : KIND === "ro" ? "어드바이저: 오늘 RO 조회 중…" : "리셉션: 오늘 예약 조회 중…");
    runStep();
  }
  // 상단 버튼(topui.js)에서 오는 명령
  window.addEventListener("message", (ev) => {
    const d = ev.data;
    if (!d || d.source !== "nt-dms-cmd" || d.kind !== KIND) return;
    if (d.cmd === "ping") { try { ev.source.postMessage({ source: "nt-dms-ui", type: "ready", kind: KIND, ready: !!grid() }, location.origin); } catch(e){} }
    if (d.cmd === "query") {
      if (KIND === "ro" && d.mode === "lookup" && d.ro) {       // 대시보드 🔍: 그 RO만 조회 (RO발행일 ~ 오늘)
        let from = -90;
        if (/^\d{4}-\d{2}-\d{2}$/.test(d.from || "")) from = -Math.max(1, Math.ceil((Date.now() - new Date(d.from + "T00:00:00+09:00").getTime()) / 86400e3) + 1);
        start([{ basis: "csltEndDt", from, ro: String(d.ro) }], "lookup");
      } else if (KIND === "ro" && d.mode === "open") { auto0days = d.days === 90 ? 90 : OPEN_DAYS; start([{ basis: "csltEndDt", from: -auto0days }], "open"); }   // RO발행일 최근 30일 → 인보이스 미종료 확인
      else start(KIND === "ro" ? [{ basis: "csltEndDt" }, { basis: "calcDt" }] : [{ basis: "resvDt" }], "today");   // RO: RO발행일 → 정산완료일 / 예약: 예약일
    }
  });
  // 표가 만들어지면 '내용이 바뀔 때' 이벤트에 연결 (화면 확인용 타이머, DMS 요청 없음)
  let tries = 0;
  const t = setInterval(() => {
    tries++;
    const g = grid();
    if (g){ clearInterval(t); g.bind("dataBound", () => capture(g)); }
    if (tries > 120) clearInterval(t);
  }, 1000);
})();
