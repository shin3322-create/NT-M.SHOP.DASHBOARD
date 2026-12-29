/* NT DMS 확장팩 2.1 - DMS 메인 화면에 [리셉션] [어드바이저] 버튼 표시 (드래그로 위치 이동, 위치 기억) */
(function(){
  "use strict";
  if (window.top !== window || window.__ntDmsTopUi) return; window.__ntDmsTopUi = true;
  const REPORTS = {
    resv: { label: "리셉션",   menu: "예약 현황 리포트", path: "selectRawRptByResvStatMain" },
    ro:   { label: "어드바이저", menu: "RO 리포트",       path: "selectRawRptByRoRptMain" }
  };
  const POS_KEY = "nt-dms-btn-pos";
  // 대시보드 🔍 링크(#nt-ro=RO번호|발행일)로 열린 경우: 기억해 두고 주소에서 지움
  try {
    const m = /[#&]nt-ro=([^&]+)/.exec(location.hash);
    if (m) {
      sessionStorage.setItem("nt-ro-pending", decodeURIComponent(m[1]));
      history.replaceState(null, "", location.pathname + location.search);
    }
  } catch(e){}
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  function frameFor(kind){
    return [...document.querySelectorAll("iframe")].find(f => (f.getAttribute("src") || "").indexOf(REPORTS[kind].path) >= 0);
  }
  // 왼쪽 메뉴나 열려 있는 탭에서 이름이 정확히 같은 항목을 찾아 클릭
  function clickByText(text){
    const els = [...document.querySelectorAll("a, li, span, button, div")].filter(e => (e.textContent || "").trim() === text);
    const visibleFirst = els.sort((a, b) => (b.offsetParent ? 1 : 0) - (a.offsetParent ? 1 : 0));
    for (const e of visibleFirst){ const t = e.closest("a, li, button") || e; try { t.click(); return true; } catch(x){} }
    return false;
  }
  function ask(frame, kind){
    return new Promise((resolve) => {
      const h = (ev) => { const d = ev.data; if (d && d.source === "nt-dms-ui" && d.type === "ready" && d.kind === kind){ window.removeEventListener("message", h); resolve(d.ready); } };
      window.addEventListener("message", h);
      try { frame.contentWindow.postMessage({ source: "nt-dms-cmd", cmd: "ping", kind }, location.origin); } catch(e){}
      setTimeout(() => { window.removeEventListener("message", h); resolve(false); }, 700);
    });
  }
  async function go(kind, btn, mode, days, extra){
    const r = REPORTS[kind];
    btn.disabled = true; const old = btn.textContent; btn.textContent = "조회 중…";
    try {
      // 1) 리포트 탭 열기(또는 이미 열린 탭으로 이동)
      if (!clickByText(r.menu) && !frameFor(kind)) throw new Error(`왼쪽 메뉴에서 '${r.menu}'를 한 번 직접 열어 주세요.`);
      // 2) 화면 준비될 때까지 기다림 (최대 30초)
      let f = null, ready = false;
      for (let i = 0; i < 60 && !ready; i++){ await sleep(500); f = frameFor(kind); if (f) ready = await ask(f, kind); }
      if (!ready) throw new Error(`'${r.menu}' 화면이 열리지 않았습니다. 메뉴에서 직접 열어 주세요.`);
      // 3) 오늘 날짜로 조회 명령
      f.contentWindow.postMessage({ source: "nt-dms-cmd", cmd: "query", kind, mode: mode || "today", days: days || 0, ro: extra && extra.ro, from: extra && extra.from }, location.origin);
      const done = await new Promise((resolve) => {
        const h = (ev) => { const d = ev.data; if (d && d.source === "nt-dms-ui" && d.type === "done" && d.kind === kind){ window.removeEventListener("message", h); resolve(d); } };
        window.addEventListener("message", h);
        setTimeout(() => { window.removeEventListener("message", h); resolve({ ok: false, msg: "시간 초과 — 화면에서 결과를 확인해 주세요." }); }, (mode === "open" || mode === "pending") ? 600000 : 120000);
      });
      flash(btn, done.ok ? "✓ 완료" : "확인 필요", !done.ok, done.msg);
    } catch(e){ flash(btn, "확인 필요", true, e.message); }
    finally { setTimeout(() => { btn.textContent = old; btn.disabled = false; }, 2500); }
  }
  // Ctrl+클릭: 리포트 화면의 지점 칸 구조를 보여 줌 (지점 선택이 안 될 때 캡처용)
  async function diag(kind){
    const r = REPORTS[kind];
    clickByText(r.menu);
    let f = null; for (let i = 0; i < 40 && !f; i++){ await sleep(500); f = frameFor(kind); }
    if (!f) { alertBox(`'${r.menu}' 화면을 먼저 열어 주세요.`); return; }
    await sleep(1500);
    const text = await new Promise((resolve) => {
      const h = (ev) => { const d = ev.data; if (d && d.source === "nt-dms-ui" && d.type === "diag" && d.kind === kind){ window.removeEventListener("message", h); resolve(d.text); } };
      window.addEventListener("message", h);
      f.contentWindow.postMessage({ source: "nt-dms-cmd", cmd: "diag", kind }, location.origin);
      setTimeout(() => { window.removeEventListener("message", h); resolve("응답 없음"); }, 5000);
    });
    const box = document.createElement("pre");
    box.textContent = `[${r.menu}] 지점 칸 진단 — 이 창을 캡처해서 보내 주세요 (클릭하면 닫힘)\n\n` + text;
    box.style.cssText = "position:fixed;left:20px;top:60px;right:20px;max-height:70vh;overflow:auto;z-index:100001;background:#fff;color:#111;border:2px solid #1c3c6e;padding:12px;font:12px/1.5 Consolas,'Malgun Gothic',monospace;white-space:pre-wrap;box-shadow:0 4px 16px rgba(0,0,0,.3)";
    box.addEventListener("click", () => box.remove());
    document.body.appendChild(box);
  }
  async function diagVisible(){
    const texts = [];
    const h = (ev) => { const d = ev.data; if (d && d.source === "nt-dms-ui" && d.type === "diagAll") texts.push(d.text); };
    window.addEventListener("message", h);
    document.querySelectorAll("iframe").forEach(f => { try { f.contentWindow.postMessage({ source: "nt-dms-cmd", cmd: "diagAll" }, location.origin); } catch(e){} });
    await sleep(1500);
    window.removeEventListener("message", h);
    const box = document.createElement("pre");
    box.textContent = "NT 확장팩 화면 진단 (DMS 조회 없음, 이름·전화 가림) — 클로드에게 '진단 열었어'라고 알려 주세요 (클릭하면 닫힘)\n\n" + (texts.join("\n\n") || "지금 보이는 화면에서 표를 찾지 못했습니다. 리포트를 조회한 뒤 다시 눌러 주세요.");
    box.style.cssText = "position:fixed;left:10px;top:60px;right:10px;max-height:80vh;overflow:auto;z-index:100002;background:#fff;color:#111;border:2px solid #1c3c6e;padding:10px;font:11px/1.45 Consolas,'Malgun Gothic',monospace;white-space:pre-wrap;word-break:break-all;box-shadow:0 4px 16px rgba(0,0,0,.3)";
    box.addEventListener("click", () => box.remove());
    document.body.appendChild(box);
  }
  function flash(btn, text, warn, title){ btn.textContent = text; btn.title = title || ""; if (warn) alertBox(title); }
  function alertBox(msg){
    const el = document.createElement("div");
    el.textContent = msg;
    el.style.cssText = "position:fixed;left:50%;top:20px;transform:translateX(-50%);z-index:100000;background:#c0392b;color:#fff;padding:10px 16px;border-radius:6px;font:13px 'Malgun Gothic',sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.3)";
    document.body.appendChild(el); setTimeout(() => el.remove(), 8000);
  }

  function build(){
    if (document.getElementById("nt-dms-dock")) return;
    const dock = document.createElement("div"); dock.id = "nt-dms-dock";
    dock.style.cssText = "position:fixed;z-index:99999;display:flex;gap:6px;align-items:center;padding:6px;border-radius:10px;background:rgba(28,60,110,.92);box-shadow:0 3px 12px rgba(0,0,0,.3);font:13px 'Malgun Gothic',sans-serif;user-select:none";
    let pos = null; try { pos = JSON.parse(localStorage.getItem(POS_KEY) || "null"); } catch(e){}
    const place = (x, y) => { x = Math.max(0, Math.min(window.innerWidth - 60, x)); y = Math.max(0, Math.min(window.innerHeight - 30, y)); dock.style.left = x + "px"; dock.style.top = y + "px"; };
    const handle = document.createElement("span"); handle.textContent = "⠿"; handle.title = "끌어서 위치 이동";
    handle.style.cssText = "cursor:move;color:#cfe0ff;padding:0 4px;font-size:16px";
    dock.appendChild(handle);
    const BTNS = [
      { kind: "resv", mode: "today", label: "리셉션",   tip: "예약 현황 리포트 · 오늘 예약 조회 → 대시보드 반영" },
      { kind: "ro",   mode: "today", label: "어드바이저", tip: "RO 리포트 · 오늘 RO발행 + 오늘 정산완료 조회 → 대시보드 반영" },
      { kind: "ro",   mode: "pending", label: "미정산 금액", tip: "RO 리포트 · RO상태 End Control 요청·공정마감·가정산 완료만 최근 40일 조회 → 대시보드 주간보고 '정비 완료 · 인보이스 전 금액' 갱신" },
      { kind: "ro",   mode: "open",  label: "미종료 RO", tip: "RO 리포트 · RO발행일 최근 40일 조회 → 대시보드 '인보이스 미종료 RO(7일 초과)' 갱신 · 하루 1번 또는 주 1회" },
      { kind: "ro",   mode: "open90", label: "미종료 90일", tip: "RO 리포트 · RO발행일 최근 90일 조회 → 미종료 목록 정리 (처음 1번 또는 가끔만 · 조회 양이 많음)" } ];
    for (const d of BTNS){
      const b = document.createElement("button"); b.textContent = d.label; b.title = d.tip;
      b.style.cssText = "cursor:pointer;border:0;border-radius:6px;padding:7px 12px;font:600 13px 'Malgun Gothic',sans-serif;background:" + (d.mode === "open" || d.mode === "open90" ? "#ffe9c7" : d.mode === "pending" ? "#e3f4e1" : "#fff") + ";color:#1c3c6e";
      b.addEventListener("click", (e) => (e.ctrlKey ? diag(d.kind) :
        d.mode === "open90" ? go(d.kind, b, "open", 90) : go(d.kind, b, d.mode, d.mode === "open" && e.shiftKey ? 90 : 0)));
      dock.appendChild(b);
    }
    const dg = document.createElement("button"); dg.textContent = "🩺"; dg.title = "진단: 지금 보이는 리포트 화면의 표 구조 보기 (DMS 조회 없음 · 오류 날 때 클로드에게 보여 주기용)";
    dg.style.cssText = "cursor:pointer;border:0;border-radius:6px;padding:6px 8px;font-size:14px;background:#dfe7f3";
    dg.addEventListener("click", diagVisible);
    dock.appendChild(dg);
    document.body.appendChild(dock);
    if (pos) place(pos.x, pos.y); else place(window.innerWidth - 450, window.innerHeight - 70);
    // 대시보드에서 요청한 RO 조회 실행
    let pend = null; try { pend = sessionStorage.getItem("nt-ro-pending"); sessionStorage.removeItem("nt-ro-pending"); } catch(e){}
    if (pend) {
      const [ro, from] = pend.split("|");
      const roBtn = [...dock.querySelectorAll("button")].find(b => b.textContent === "어드바이저") || document.createElement("button");
      if (ro) setTimeout(() => go("ro", roBtn, "lookup", 0, { ro, from }), 1500);
    }
    // 드래그 이동 (손잡이 ⠿ 또는 버튼 사이 빈 곳을 잡고 이동)
    let drag = null;
    dock.addEventListener("mousedown", (e) => { if (e.target.tagName === "BUTTON") return; drag = { dx: e.clientX - dock.offsetLeft, dy: e.clientY - dock.offsetTop }; e.preventDefault(); });
    window.addEventListener("mousemove", (e) => { if (drag) place(e.clientX - drag.dx, e.clientY - drag.dy); });
    window.addEventListener("mouseup", () => { if (!drag) return; drag = null; try { localStorage.setItem(POS_KEY, JSON.stringify({ x: dock.offsetLeft, y: dock.offsetTop })); } catch(e){} });
  }
  // 로그인 화면에서는 표시하지 않음 (리포트 탭 영역이 생기면 표시)
  const t = setInterval(() => { if (document.querySelector("iframe[id^='tabMenuFrame']")) { clearInterval(t); build(); } }, 1500);
})();
