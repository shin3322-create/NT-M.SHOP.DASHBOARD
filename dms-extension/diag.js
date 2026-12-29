/* NT DMS 확장팩 - 화면 표 구조 진단 (Ctrl+Shift+D)
   DMS에 요청하지 않음: 지금 화면에 이미 떠 있는 표의 칸 이름과 첫 줄 값만 보여 줌. 이름·전화번호는 가림 */
(function(){
  "use strict";
  if (window.__ntDmsDiag) return; window.__ntDmsDiag = true;
  const MASK = /(nm|name|phone|hp|tel|addr|mail|birth|juminNo|custNo)$/i;
  function dump(){
    const j = window.jQuery; if (!j) return "jQuery 없음";
    const out = ["주소: " + location.pathname];
    j("[data-role]").each((i, el) => {
      const d = j(el).data() || {};
      Object.keys(d).forEach(k => {
        const g = d[k];
        if (!/^kendo.*Grid$/i.test(k) || !g || !g.dataSource) return;
        out.push("", `■ 표 #${el.id || "-"} (${k}) 줄 수 ${g.dataSource.total ? g.dataSource.total() : "?"}`);
        const cols = []; const walk = (cs) => (cs || []).forEach(c => { if (c.columns) walk(c.columns); else if (c.field) cols.push(String(c.title || "").replace(/<[^>]*>/g, "").trim() + "=" + c.field); });
        try { walk(g.columns); } catch(e){}
        out.push("칸: " + cols.join(" | "));
        const rows = g.dataSource.view ? g.dataSource.view().slice(0, 2) : [];
        rows.forEach((r, n) => {
          const o = r.toJSON ? r.toJSON() : r;
          out.push(`첫 ${n + 1}줄: ` + Object.keys(o).map(key => key + "=" + (MASK.test(key) ? "***" : String(o[key]).slice(0, 30))).join(", "));
        });
      });
    });
    return out.length > 1 ? out.join("\n") : "이 화면에서 표를 찾지 못함 (" + location.pathname + ")";
  }
  // 상단 [진단] 아이콘에서 오는 요청: 지금 보이는 탭의 표만 답함
  window.addEventListener("message", (ev) => {
    const d = ev.data;
    if (!d || d.source !== "nt-dms-cmd" || d.cmd !== "diagAll" || window.top === window) return;
    let visible = true; try { visible = !!(window.frameElement && window.frameElement.offsetParent); } catch(e){}
    if (!visible) return;
    const text = dump();
    if (text.indexOf("표를 찾지 못함") >= 0) return;
    try { ev.source.postMessage({ source: "nt-dms-ui", type: "diagAll", text }, location.origin); } catch(e){}
  });
  window.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey && e.shiftKey && (e.key === "D" || e.key === "d"))) return;
    const text = dump();
    if (text.indexOf("표를 찾지 못함") >= 0 && window.top !== window) return;   // 표 없는 프레임은 조용히
    const box = document.createElement("pre");
    box.textContent = "NT 확장팩 화면 진단 — 이 창을 캡처하거나 클로드에게 '진단 열었어'라고 알려 주세요 (클릭하면 닫힘)\n\n" + text;
    box.style.cssText = "position:fixed;left:10px;top:10px;right:10px;max-height:85vh;overflow:auto;z-index:100002;background:#fff;color:#111;border:2px solid #1c3c6e;padding:10px;font:11px/1.45 Consolas,'Malgun Gothic',monospace;white-space:pre-wrap;word-break:break-all;box-shadow:0 4px 16px rgba(0,0,0,.3)";
    box.addEventListener("click", () => box.remove());
    document.body.appendChild(box);
  }, true);
})();
