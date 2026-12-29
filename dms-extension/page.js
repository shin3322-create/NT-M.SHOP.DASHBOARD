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
  let auto0days = 40;
  const OPEN_DAYS = 40;   // [미종료 RO] 버튼: RO발행일 기준 최근 40일   // 버튼으로 시작한 조회: { steps:[basis…], idx, total }

  function toast(msg, warn){
    let el = document.getElementById("nt-dms-toast");
    if (!el){
      el = document.createElement("div"); el.id = "nt-dms-toast";
      el.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:99999;padding:8px 12px;border-radius:6px;font:12px/1.4 'Malgun Gothic',sans-serif;color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.25);max-width:360px";
      document.body.appendChild(el);
    }
    el.style.background = warn ? "#c0392b" : "#1c3c6e";
    el.textContent = msg; el.style.display = "block";
    clearTimeout(el._t); el._t = setTimeout(() => { el.style.display = "none"; }, /캡처/.test(msg) ? 60000 : warn ? 9000 : 6000);
  }
  const report = (msg, ok) => { try { window.top.postMessage({ source: "nt-dms-ui", type: "done", kind: KIND, msg, ok }, location.origin); } catch(e){} };
  function val(id){ try { const e = document.getElementById(id); return e ? String(e.value || "") : ""; } catch(e){ return ""; } }
  function grid(){ const j = $(); return j && (j("#grid").data("kendoExtGrid") || j("#grid").data("kendoGrid")); }

  /* RO 리포트: 인보이스 안 된 금액(대략) = 미완료 부품 판매가 + 미완료 공임 판매가
     내부처리만 있는 RO는 따로 표시, 상태 기준일시 = 공정마감일시(없으면 RO갱신일시) — 표의 칸 제목으로 필드를 찾음 */
  let roFields = null;
  function findRoFields(g){
    if (roFields) return roFields;
    const map = {};
    const walk = (cols) => (cols || []).forEach(c => { if (c.columns) walk(c.columns); if (c.field) map[String(c.title || "").replace(/<[^>]*>|\s/g, "")] = c.field; });
    try { walk(g.columns); } catch(e){}
    roFields = { up: map["미완료부품판매가"] || null, ul: map["미완료공임판매가"] || null,
                 close: map["공정마감일시"] || null, upd: map["RO갱신일시"] || null };
    return roFields;
  }
  function roExtra(o, F){
    const n = (k) => (k && o[k] != null && o[k] !== "") ? (Number(String(o[k]).replace(/,/g, "")) || 0) : 0;
    const codes = String(o.calcTpCds || "").split(/[,\s]+/).filter(Boolean);
    return { _amt: (F.up || F.ul) ? Math.round(n(F.up) + n(F.ul)) : null,
             _int: codes.length > 0 && codes.every(c => c === "I") ? 1 : 0,
             _at: String((F.close && o[F.close]) || (F.upd && o[F.upd]) || "") };
  }
  function capture(g){
    try {
      const ds = g.dataSource;
      const F = KIND === "ro" ? findRoFields(g) : null;
      const rows = ds.view().map(r => { const o = r.toJSON ? r.toJSON() : Object.assign({}, r); if (F) Object.assign(o, roExtra(o, F)); DROP.forEach(k => delete o[k]); return o; });
      const page = ds.page() || 1, pages = ds.totalPages() || 1;
      if (rows.length){
        window.postMessage({ source: "nt-dms", type: "capture", kind: KIND, mode: auto ? auto.mode : "", rows, page, pages, total: ds.total(),
                             basis: val("sDay"), start: val("sSearchStartDt"), end: val("sSearchEndDt"), at: new Date().toISOString() }, location.origin);
      }
      const name = KIND === "ro" ? "RO" : "예약";
      if (auto){
        clearTimeout(watchdog);
        auto.total += rows.length;
        if (page < pages) { setTimeout(() => ds.page(page + 1), 1500); return; }   // 버튼 조회: 마지막 쪽까지 넘김
        auto.idx++;
        if (auto.idx < auto.steps.length) { setTimeout(() => runStep(), 800); return; }
        const msg = auto.mode === "pending" ? `미정산 금액 반영 완료: ${auto.total}건 ✓ (대시보드 주간보고)` : auto.mode === "lookup" ? `RO ${auto.steps[0].ro} 조회 완료 (${auto.total}건) ✓` : auto.mode === "open" ? `미종료 RO 확인 완료: 최근 ${auto0days}일 RO ${auto.total}건 확인 ✓ (대시보드 목록 갱신)` : `대시보드 반영 완료: ${name} ${auto.total}건 ✓`;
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
  /* 지점 선택: 군산·목포·서산만 체크 — 리셉션=예약 지점, 어드바이저=AS 지점
     화면 구조를 모르는 부분이 있어, 이름(군산/목포/서산)으로 고르고 안 되면 코드(38/36/35)로 고름 */
  const MY_NAMES = /군산|목포|서산/;
  const MY_CODES = ["38", "36", "35"];
  function kendoWidgets(el){
    const j = $(), out = [];
    j(el).each((i, e) => { const d = j(e).data() || {}; Object.keys(d).forEach(k => { if (/^kendo/.test(k) && d[k] && typeof d[k].value === "function") out.push([k, d[k]]); }); });
    return out;
  }
  function branchControls(){
    const j = $();
    const label = KIND === "ro" ? /AS\s*지점|정비\s*지점|^\s*지점\s*$/ : /예약\s*지점|^\s*지점\s*$/;
    const found = [];
    // ① id/name 에 Brch 가 들어간 칸 (판매지점 sSal… 은 제외)
    j("[id*=Brch],[name*=Brch]").filter((i, e) => !/Sal/i.test(e.id + e.name)).each((i, e) => found.push(e));
    // ② 화면 글자 'AS 지점' / '예약 지점' 옆 칸
    j("th,label,span,td,div").filter((i, e) => e.children.length === 0 && label.test(e.textContent.trim())).each((i, e) => {
      const row = j(e).closest("tr,li,.form-group,dl").length ? j(e).closest("tr,li,.form-group,dl") : j(e).parent();
      row.find("input,select").each((k, x) => found.push(x));
    });
    return [...new Set(found)];
  }
  function setBranches(){
    const j = $();
    const ctrls = branchControls();
    for (const el of ctrls) {
      for (const [k, w] of kendoWidgets(el)) {
        try {
          const vf = w.options.dataValueField || "value", tf = w.options.dataTextField || "text";
          const items = (w.dataSource && w.dataSource.data && w.dataSource.data().toJSON ? w.dataSource.data().toJSON() : []);
          let vals = items.filter(it => MY_NAMES.test(String(it[tf] || ""))).map(it => it[vf]);
          if (!vals.length) { if (!/Brch/i.test((el.id || "") + (el.name || ""))) continue; vals = MY_CODES; }   // 지점 목록이 아닌 칸은 건드리지 않음
          w.value(vals); w.trigger("change");
          const now = w.value();
          if (now && (Array.isArray(now) ? now.length : String(now))) return `${k}#${el.id || el.name}=${JSON.stringify(now)}`;
        } catch(e){}
      }
    }
    // 체크박스 목록: 글자(군산/목포/서산) 또는 값(38/36/35)로 체크
    const boxes = j(ctrls).filter("input[type=checkbox]");
    if (boxes.length) {
      boxes.each((i, b) => {
        const txt = (j(b).closest("label").text() || j(b).next().text() || "") + " " + b.value;
        const on = MY_NAMES.test(txt) || MY_CODES.indexOf(String(b.value)) >= 0;
        if (b.checked !== on) { b.click(); }
      });
      return "체크박스 " + boxes.length + "개";
    }
    return "지점 칸을 찾지 못함 (후보 " + ctrls.length + "개)";
  }
  /* RO상태 칸: [미정산 금액] 버튼일 때만 상태 하나씩 골라 조회, 평소 조회에서는 비움(전체) */
  function statusControls(){
    const j = $(), found = [];
    j("[id*=RoStat],[name*=RoStat]").each((i, e) => found.push(e));
    j("th,label,span,td").filter((i, e) => e.children.length === 0 && /^\s*RO\s*상태\s*$/.test(e.textContent)).each((i, e) => {
      const row = j(e).closest("tr,li,.form-group,dl").length ? j(e).closest("tr,li,.form-group,dl") : j(e).parent();
      row.find("input,select").each((k, x) => found.push(x));
    });
    return [...new Set(found)];
  }
  function setRoStatus(re){        // re = 정규식(그 상태만) 또는 null(전체)
    for (const el of statusControls()) {
      for (const [k, w] of kendoWidgets(el)) {
        try {
          const vf = w.options.dataValueField || "value", tf = w.options.dataTextField || "text";
          const items = (w.dataSource && w.dataSource.data ? w.dataSource.data().toJSON() : []);
          const multi = Array.isArray(w.value());
          if (!re) { w.value(multi ? [] : ""); w.trigger("change"); return "전체"; }
          const hit = items.filter(it => re.test(String(it[tf] || "")));
          if (!hit.length) continue;
          w.value(multi ? hit.map(it => it[vf]) : hit[0][vf]); w.trigger("change");
          return hit.map(it => it[tf]).join(",");
        } catch(e){}
      }
    }
    return re ? null : "칸 없음";
  }
  function statusDiag(){
    const out = [];
    for (const el of statusControls().slice(0, 6)) {
      const ws = kendoWidgets(el);
      if (!ws.length) { out.push(`${el.tagName}#${el.id || "-"}(${el.type || ""}) 위젯 없음`); continue; }
      for (const [k, w] of ws) {
        let items = []; try { items = w.dataSource.data().toJSON().map(it => (it[w.options.dataTextField || "text"] || "") + "=" + (it[w.options.dataValueField || "value"] || "")); } catch(e){}
        out.push(`${el.id || el.name || el.tagName} ${k} 목록:[${items.join(", ")}]`);
      }
    }
    return out.length ? out.join(" / ") : "RO상태 칸 후보 없음";
  }
  /* 지점 칸 진단: [어드바이저]·[리셉션]을 Ctrl 누른 채 클릭하면 화면에 표시 (캡처해서 보내기용) */
  function branchDiag(){
    const j = $();
    const lines = branchControls().slice(0, 12).map(el => {
      const ws = kendoWidgets(el).map(([k, w]) => {
        let items = []; try { items = w.dataSource.data().toJSON().slice(0, 8).map(it => (it[w.options.dataTextField] || "") + "=" + (it[w.options.dataValueField] || "")); } catch(e){}
        return k + " 값:" + JSON.stringify(w.value()) + " 목록:" + items.join(",");
      }).join(" | ");
      return `${el.tagName}#${el.id || "-"} name=${el.name || "-"} type=${el.type || "-"} ${ws}`;
    });
    return "■ 지점 칸\n" + (lines.length ? lines.join("\n") : "후보 없음") + (KIND === "ro" ? "\n\n■ RO상태 칸\n" + statusDiag().split(" / ").join("\n") : "");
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
      if (KIND === "ro") {
        const r = setRoStatus(st.stat || null);
        diag.stat = r;
        if (st.stat && !r) throw new Error("RO상태 칸에서 '" + st.label + "' 항목을 찾지 못했습니다 → 이 화면을 캡처해서 보내 주세요. [" + statusDiag() + "]");
      }
      // RO번호 칸: [RO 조회](대시보드 🔍)일 때만 넣고, 평소 조회에서는 비움
      const roEl = j("#sRoNo");
      if (st.ro && !roEl.length) throw new Error("RO번호 입력칸(sRoNo)을 찾지 못했습니다");
      if (roEl.length) { roEl.val(st.ro || "").trigger("change"); diag.ro = roEl.val(); }
      const btn = j("#btnSearch");
      diag.btn = btn.length ? "있음" : "없음";
      btn.trigger("click");
    } catch(e){
      diag.err = e.message || String(e);
      if (auto && (auto.mode === "lookup" || auto.mode === "pending")) { const m = "RO 조회 실패: " + diag.err; auto = null; toast(m, true); report(m, false); return; }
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
    toast(mode === "pending" ? "미정산 금액: End Control 요청·공정마감·가정산 완료 RO 조회 중…" : mode === "lookup" ? `RO ${steps[0].ro} 조회 중…` : mode === "open" ? `미종료 RO: 최근 ${auto0days}일 RO 확인 중… (${auto0days > 30 ? "2~3분" : "1분 정도"} 걸립니다)` : KIND === "ro" ? "어드바이저: 오늘 RO 조회 중…" : "리셉션: 오늘 예약 조회 중…");
    runStep();
  }
  // 상단 버튼(topui.js)에서 오는 명령
  window.addEventListener("message", (ev) => {
    const d = ev.data;
    if (!d || d.source !== "nt-dms-cmd" || d.kind !== KIND) return;
    if (d.cmd === "ping") { try { ev.source.postMessage({ source: "nt-dms-ui", type: "ready", kind: KIND, ready: !!grid() }, location.origin); } catch(e){} }
    if (d.cmd === "diag") { const t = branchDiag(); try { ev.source.postMessage({ source: "nt-dms-ui", type: "diag", kind: KIND, text: t }, location.origin); } catch(e){} return; }
    if (d.cmd === "query") {
      if (KIND === "ro" && d.mode === "pending") {            // [미정산 금액]: 정비완료·엔드컨트롤·가정산 상태만 최근 40일
        start([{ basis: "csltEndDt", from: -40, stat: /공정\s*마감|정비\s*완료/, label: "공정마감(정비완료)" },
               { basis: "csltEndDt", from: -40, stat: /엔드\s*컨트롤|End\s*Control/i, label: "엔드컨트롤" },
               { basis: "csltEndDt", from: -40, stat: /가정산/, label: "가정산" }], "pending");
      } else if (KIND === "ro" && d.mode === "lookup" && d.ro) {       // 대시보드 🔍: 그 RO만 조회 (RO발행일 ~ 오늘)
        let from = -90;
        if (/^\d{4}-\d{2}-\d{2}$/.test(d.from || "")) from = -Math.max(1, Math.ceil((Date.now() - new Date(d.from + "T00:00:00+09:00").getTime()) / 86400e3) + 1);
        start([{ basis: "csltEndDt", from, ro: String(d.ro) }], "lookup");
      } else if (KIND === "ro" && d.mode === "open") { auto0days = d.days === 90 ? 90 : OPEN_DAYS; start([{ basis: "csltEndDt", from: -auto0days }], "open"); }   // RO발행일 최근 40일(Shift 90일) → 인보이스 미종료 확인
      else start(KIND === "ro" ? [{ basis: "calcDt" }, { basis: "csltEndDt" }] : [{ basis: "resvDt" }], "today");   // RO: 정산완료일 → RO발행일(마지막 화면 = 오늘 발행 RO) / 예약: 예약일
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
