/* 클래스픽 운영 관리 — #/admin 의 「현황 · 강좌 점검 · 광고 슬롯」 탭
 * 백엔드(Supabase)가 꺼져 있어도 열린다: 공개 데이터(data/courses.js)만 읽고, 아무것도 서버에 쓰지 않는다.
 * 광고 슬롯은 이 브라우저에서 미리 보고 → data/promo.js 파일로 내려받아 저장소에 커밋하면 모두에게 반영된다. */
(function () {
  "use strict";
  function E(s) { return window.CP ? CP.esc(s) : String(s); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var DAYS = ["월", "화", "수", "목", "금", "토", "일"];
  var PREVIEW_KEY = "classpick:promo:preview";

  var css = document.createElement("style");
  css.textContent = ".ops-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:6px 0 22px}"
    + ".ops-kpi{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:14px 16px}.ops-kpi b{display:block;font-size:26px;font-weight:800;letter-spacing:-.03em}.ops-kpi span{font-size:13px;color:var(--sub);font-weight:600}"
    + ".ops-tbl{width:100%;border-collapse:collapse;font-size:14px;background:var(--surface);border:1px solid var(--line);border-radius:var(--r);overflow:hidden}.ops-tbl th,.ops-tbl td{padding:9px 12px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}.ops-tbl th{background:var(--soft);font-weight:700;color:var(--ink2);white-space:nowrap}.ops-tbl td.n,.ops-tbl th.n{text-align:right;font-variant-numeric:tabular-nums}"
    + ".ops-wrap{overflow-x:auto;margin-bottom:22px}.ops-bars{display:grid;gap:6px;margin-bottom:22px}.ops-bar{display:grid;grid-template-columns:90px 1fr 44px;gap:10px;align-items:center;font-size:14px;font-weight:600}.ops-bar i{display:block;height:10px;border-radius:99px;background:var(--brand,#2BE3B8)}"
    + ".ops-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}.ops-tools input,.ops-tools select{font-size:14px;padding:8px 12px;border:1px solid var(--line2);border-radius:999px;background:var(--surface)}"
    + ".ops-issue{display:inline-block;font-size:12px;font-weight:700;padding:2px 8px;border-radius:99px;background:#FFE9E2;color:#B5381A;margin:0 4px 4px 0}.ops-ok{color:var(--sub);font-size:13px}"
    + ".ops-note{font-size:14px;color:var(--ink2);background:var(--soft);border-radius:var(--r);padding:12px 14px;margin:0 0 16px}"
    + ".ops-promo{display:grid;gap:10px;background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:16px;margin-bottom:12px}.ops-promo .fgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:700px){.ops-promo .fgrid{grid-template-columns:1fr}}"
    + ".ops-promo input,.ops-promo textarea{font-size:15px;padding:10px 12px;border:1px solid var(--line2);border-radius:10px;width:100%;box-sizing:border-box}";
  document.head.appendChild(css);

  function allCourses() {
    if (!window.CP) return [];
    var out = [];
    CP.academies().forEach(function (a) { out = out.concat(CP.coursesOf(a.id)); });
    return out;
  }
  function count(list, fn) { var m = {}; list.forEach(function (x) { var k = fn(x) || "(없음)"; m[k] = (m[k] || 0) + 1; }); return Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); }
  function bars(rows) { var max = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat(1)); return '<div class="ops-bars">' + rows.map(function (r) { return '<div class="ops-bar"><span>' + E(r[0]) + '</span><i style="width:' + Math.max(2, r[1] / max * 100) + '%"></i><span>' + r[1] + "</span></div>"; }).join("") + "</div>"; }

  /* 강좌 한 줄마다 고칠 점을 찾는다 */
  function issues(c) {
    var out = [];
    if (!c.slots.length) out.push("요일·시간 없음");
    c.slots.forEach(function (s) { if (s.e <= s.s) out.push("끝 시각이 시작보다 빠름 " + s.start + "-" + s.end); if (s.s < 7 * 60 || s.e > 24 * 60) out.push("시간 범위 확인 " + s.start + "-" + s.end); });
    if (!c.teacher) out.push("강사 표기 없음");
    if (!c.grades.filter(Boolean).length) out.push("학년 없음");
    if (c.prog === "학교 내신" && !c.school) out.push("내신반인데 학교 없음");
    if (!c.content) out.push("수업 내용 없음");
    return out;
  }
  function dupKeys(list) {
    var m = {}; list.forEach(function (c) { var k = [c.acId, c.name, c.slots.map(function (s) { return s.days.join("") + s.start; }).join(",")].join("|"); (m[k] = m[k] || []).push(c.id); });
    var d = {}; Object.keys(m).forEach(function (k) { if (m[k].length > 1) m[k].forEach(function (id) { d[id] = m[k].length; }); });
    return d;
  }

  function overview() {
    var list = allCourses(), D = window.CP_DATA || {}, dup = dupKeys(list);
    var withIssue = list.filter(function (c) { return issues(c).length || dup[c.id]; });
    var acads = CP.academies();
    var byDay = DAYS.map(function (d) { return [d + "요일", list.filter(function (c) { return c.slots.some(function (s) { return s.days.indexOf(d) >= 0; }); }).length]; });
    return '<p class="ops-note">공개 화면과 같은 데이터(' + E(D.source || "data/courses.js") + ', 기준 ' + E(D.updated || D.version || "") + ')를 읽어 셉니다. 시간표 원본(구글 시트)이 바뀌면 매일 자동 동기화됩니다.</p>'
      + '<div class="ops-kpis"><div class="ops-kpi"><b>' + list.length + '</b><span>공개 강좌</span></div><div class="ops-kpi"><b>' + acads.length + '</b><span>입점 학원(지점)</span></div><div class="ops-kpi"><b>' + new Set(list.map(function (c) { return c.teacher; }).filter(Boolean)).size + '</b><span>강사</span></div><div class="ops-kpi"><b>' + withIssue.length + '</b><span>점검이 필요한 강좌</span></div></div>'
      + '<h2 class="h2">학원·지점별</h2><div class="ops-wrap"><table class="ops-tbl"><tr><th>학원</th><th>동네</th><th class="n">강좌</th><th class="n">점검 필요</th></tr>' + acads.map(function (a) { var cs = CP.coursesOf(a.id); return "<tr><td>" + E(a.full || a.name) + "</td><td>" + E(a.area) + '</td><td class="n">' + cs.length + '</td><td class="n">' + cs.filter(function (c) { return issues(c).length || dup[c.id]; }).length + "</td></tr>"; }).join("") + "</table></div>"
      + '<h2 class="h2">과목별</h2>' + bars(count(list, function (c) { return c.subject; }))
      + '<h2 class="h2">학년별</h2>' + bars(count(list, function (c) { return c.grades[0]; }))
      + '<h2 class="h2">요일별 (그 요일에 수업이 있는 강좌 수)</h2>' + bars(byDay)
      + '<p class="ops-note">학원 입점이 1곳뿐이면 「동네 학원 비교」라는 클래스픽의 약속이 약해집니다. 입점 문의는 「승인 대기」 탭(백엔드 연결 후)에서 처리합니다.</p>';
  }

  function checkView(el) {
    var list = allCourses(), dup = dupKeys(list), q = "", only = true, subj = "";
    el.innerHTML = '<div class="ops-tools"><input type="search" id="ops-q" placeholder="강좌명·강사·학교" aria-label="강좌 찾기"><select id="ops-s" aria-label="과목"><option value="">모든 과목</option>' + (CP.SUBJ || []).map(function (s) { return "<option>" + E(s) + "</option>"; }).join("") + '</select><label style="display:flex;gap:6px;align-items:center;font-size:14px;font-weight:700"><input type="checkbox" id="ops-only" checked> 점검 필요만</label><span style="flex:1"></span><button type="button" class="btn sm" id="ops-csv">CSV 내려받기</button></div><div id="ops-list"></div>'
      + '<p class="ops-note">고칠 곳은 시간표 원본(구글 시트)에서 고칩니다. 다음 자동 동기화 때 공개 화면에 반영됩니다. 급하면 data/courses.js 의 해당 id 를 고쳐 커밋합니다.</p>';
    function rows() {
      return list.filter(function (c) {
        var iss = issues(c); if (dup[c.id]) iss.push("중복 의심 " + dup[c.id] + "건");
        c._iss = iss;
        return (!only || iss.length) && (!subj || c.subject === subj) && (!q || (c.name + c.teacher + c.school + c.target).indexOf(q) >= 0);
      });
    }
    function draw() {
      var r = rows();
      $("#ops-list", el).innerHTML = r.length ? '<div class="ops-wrap"><table class="ops-tbl"><tr><th>id</th><th>강좌</th><th>학원</th><th>과목·학년</th><th>요일·시간</th><th>강사</th><th>점검</th></tr>' + r.map(function (c) {
        return "<tr><td>" + E(c.id) + "</td><td><b>" + E(c.name) + "</b>" + (c.school ? "<br><span class=\"ops-ok\">" + E(c.school) + "</span>" : "") + "</td><td>" + E(c.academy) + "</td><td>" + E(c.subject) + " · " + E(c.grades.join("·")) + "</td><td>" + c.slots.map(function (s) { return E(s.days.join("") + " " + s.start + "-" + s.end); }).join("<br>") + "</td><td>" + E(c.teacher) + "</td><td>" + (c._iss.length ? c._iss.map(function (i) { return '<span class="ops-issue">' + E(i) + "</span>"; }).join("") : '<span class="ops-ok">이상 없음</span>') + "</td></tr>";
      }).join("") + "</table></div>" : '<div class="empty">' + (only ? "점검이 필요한 강좌가 없습니다." : "찾는 강좌가 없습니다.") + "</div>";
    }
    $("#ops-q", el).oninput = function () { q = this.value.trim(); draw(); };
    $("#ops-s", el).onchange = function () { subj = this.value; draw(); };
    $("#ops-only", el).onchange = function () { only = this.checked; draw(); };
    $("#ops-csv", el).onclick = function () {
      only = false; var r = rows();
      var csv = "﻿id,학원,과목,학년,과정,강좌,학교,요일·시간,강사,점검\r\n" + r.map(function (c) { return [c.id, c.academy, c.subject, c.grades.join("·"), c.prog, c.name, c.school, c.slots.map(function (s) { return s.days.join("") + " " + s.start + "-" + s.end; }).join(" / "), c.teacher, c._iss.join(" / ")].map(function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }).join(","); }).join("\r\n");
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "classpick_강좌점검_" + new Date().toISOString().slice(0, 10) + ".csv"; a.click();
      only = $("#ops-only", el).checked;
    };
    draw();
  }

  /* ── 광고 슬롯 ───────────────────────────────────────────── */
  function promos() { try { var p = JSON.parse(localStorage.getItem(PREVIEW_KEY)); if (Array.isArray(p)) return p; } catch (e) {} return (window.CP_PROMO || []).slice(); }
  function promoView(el) {
    var list = promos();
    function draw() {
      el.innerHTML = '<p class="ops-note">홈 화면 강좌 목록 위에 <b>[광고]</b> 표시와 광고주 이름을 붙여 보여 줍니다. 검색·시간표 순서에는 영향을 주지 않습니다(README 광고 원칙). 여기서 고치면 <b>이 브라우저에서만</b> 미리 보이고, 「data/promo.js 내려받기」로 받은 파일을 저장소에 커밋하면 모두에게 반영됩니다.</p>'
        + list.map(function (p, i) {
          return '<div class="ops-promo" data-i="' + i + '"><div class="fgrid">'
            + '<label class="field">광고주 (반드시 표시)<input data-k="advertiser" value="' + E(p.advertiser || "") + '"></label><label class="field">노출 끝 (YYYY-MM-DD, 비우면 계속)<input data-k="until" value="' + E(p.until || "") + '"></label>'
            + '<label class="field">제목<input data-k="title" value="' + E(p.title || "") + '"></label><label class="field">링크<input data-k="href" value="' + E(p.href || "") + '"></label>'
            + '<label class="field" style="grid-column:1/-1">설명<textarea data-k="body" rows="2">' + E(p.body || "") + '</textarea></label>'
            + '<label class="field">대상 학년 (쉼표, 비우면 모두)<input data-k="grades" value="' + E((p.grades || []).join(",")) + '"></label>'
            + '<label style="display:flex;gap:8px;align-items:center;font-weight:700;font-size:15px"><input type="checkbox" data-k="on"' + (p.on ? " checked" : "") + "> 노출</label></div>"
            + '<div style="display:flex;gap:8px"><button type="button" class="btn sm" data-rm="' + i + '">이 슬롯 지우기</button></div></div>';
        }).join("")
        + '<div class="ops-tools"><button type="button" class="btn sm" id="pr-add">슬롯 추가</button><span style="flex:1"></span><button type="button" class="btn sm" id="pr-reset">미리 보기 지우기</button><button type="button" class="btn sm" id="pr-save">이 브라우저에서 미리 보기</button><button type="button" class="btn sm pri" id="pr-dl">data/promo.js 내려받기</button></div>';
      $$("[data-rm]", el).forEach(function (b) { b.onclick = function () { read(); list.splice(Number(b.dataset.rm), 1); draw(); }; });
      $("#pr-add", el).onclick = function () { read(); list.push({ id: "promo-" + Date.now().toString(36), advertiser: "", title: "", body: "", href: "", grades: [], until: "", on: false }); draw(); };
      $("#pr-save", el).onclick = function () { read(); localStorage.setItem(PREVIEW_KEY, JSON.stringify(list)); CP.toast("이 브라우저에서 미리 보기를 켰습니다. 홈 화면에서 확인하세요."); };
      $("#pr-reset", el).onclick = function () { localStorage.removeItem(PREVIEW_KEY); list = (window.CP_PROMO || []).slice(); draw(); CP.toast("저장소 버전으로 되돌렸습니다."); };
      $("#pr-dl", el).onclick = function () {
        read();
        var bad = list.filter(function (p) { return p.on && !p.advertiser; });
        if (bad.length) { CP.toast("노출하는 광고에는 광고주를 꼭 적어야 합니다."); return; }
        var js = "/* 클래스픽 광고 슬롯 — #/admin 「광고 슬롯」 탭에서 만든 파일. [광고] 표시와 광고주 이름이 항상 함께 나간다. */\nwindow.CP_PROMO = " + JSON.stringify(list, null, 2) + ";\n";
        var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([js], { type: "text/javascript" })); a.download = "promo.js"; a.click();
      };
    }
    function read() {
      $$(".ops-promo", el).forEach(function (box) {
        var p = list[Number(box.dataset.i)];
        $$("[data-k]", box).forEach(function (i) { var k = i.dataset.k; p[k] = k === "on" ? i.checked : k === "grades" ? i.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean) : i.value.trim(); });
      });
    }
    draw();
  }

  /* 공개 화면: 홈(지역 선택 화면 포함) 맨 위 강좌 영역 앞에 광고 한 줄 */
  function activePromo() {
    var today = new Date().toISOString().slice(0, 10);
    return promos().filter(function (p) { return p.on && p.advertiser && p.title && p.href && (!p.until || p.until >= today); })[0];
  }
  function injectPromo() {
    var old = document.getElementById("cp-promo"); if (old) old.remove();
    var h = (location.hash || "#/").replace(/^#\/?/, "").split("?")[0].split("/");
    var home = !h[0] || ((h[0] === "centum" || h[0] === "sajik") && !h[1]);
    if (!home) return;
    var p = activePromo(); if (!p) return;
    var app = document.getElementById("app"); if (!app) return;
    var box = document.createElement("aside");
    box.id = "cp-promo";
    box.setAttribute("aria-label", "광고");
    box.style.cssText = "margin:14px auto;max-width:1180px;padding:0 16px";
    box.innerHTML = '<a href="' + E(p.href) + '" target="_blank" rel="noopener sponsored" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;text-decoration:none;padding:14px 20px;border-radius:18px;background:linear-gradient(135deg,rgba(12,21,19,.96),rgba(19,34,58,.96));border:1px solid rgba(43,227,184,.28);box-shadow:0 12px 32px rgba(7,12,11,.22);color:#EDF2F0">'
      + '<span style="flex:none;font-size:11.5px;font-weight:900;padding:4px 9px;border-radius:999px;background:#F5BA46;color:#080E1C;letter-spacing:.03em">광고</span>'
      + '<span style="flex:1;min-width:200px"><b style="display:block;font-size:15.5px;color:#fff;letter-spacing:-.02em">' + E(p.title) + '</b><span style="font-size:13.5px;color:#B9C9C4">' + E(p.body || "") + "</span></span>"
      + '<span style="flex:none;display:inline-flex;align-items:center;gap:8px;font-size:12.5px;color:#9DB0AB"><span>광고주 ' + E(p.advertiser) + '</span><b style="color:#2BE3B8;font-size:13.5px">보기 ↗</b></span></a>';
    app.insertBefore(box, app.firstChild);
  }
  window.addEventListener("hashchange", function () { setTimeout(injectPromo, 0); });
  window.addEventListener("load", function () {
    setTimeout(injectPromo, 50);
    // 화면이 다시 그려져 광고 줄이 빠지면 다시 넣는다(홈에서만)
    var app = document.getElementById("app");
    if (app && window.MutationObserver) new MutationObserver(function () { if (!document.getElementById("cp-promo")) injectPromo(); }).observe(app, { childList: true });
  });

  window.CPOps = {
    tabs: [["ops-home", "현황"], ["ops-check", "강좌 점검"], ["ops-promo", "광고 슬롯"]],
    render: function (key, el) {
      if (key === "ops-home") el.innerHTML = overview();
      else if (key === "ops-check") checkView(el);
      else if (key === "ops-promo") promoView(el);
    },
    standalone: function (el) {
      var cur = "ops-home";
      function draw() {
        el.innerHTML = '<div class="adm-top"><h1>관리자</h1><span class="adm-who">운영 관리 (읽기 전용 데이터)</span></div>'
          + '<p class="ops-note">학원 입점 승인(학원·강사·수업)은 백엔드를 연결하면 이 화면에 함께 나타납니다 — <code>data/config.js</code> 에 클래스픽 전용 Supabase 주소와 공개키를 넣으세요.</p>'
          + '<div class="adm-tabs" role="tablist">' + window.CPOps.tabs.map(function (t) { return '<button type="button" role="tab" data-ops="' + t[0] + '" aria-selected="' + (cur === t[0]) + '">' + t[1] + "</button>"; }).join("") + '</div><div id="ops-body"></div>';
        $$("[data-ops]", el).forEach(function (b) { b.onclick = function () { cur = b.dataset.ops; draw(); }; });
        window.CPOps.render(cur, $("#ops-body", el));
      }
      draw();
    }
  };
})();
