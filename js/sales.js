/* 클래스픽 관리자 「학원 영업」 탭 — 동네 학원 전체 목록과 입점 현황, 영업 연락처·기록.
 *
 * 학원 목록(원장 이름·전화번호가 들어간 파일)은 저장소에 넣지 않는다: 이 저장소는 공개라서다.
 * 관리자가 C:\학원자료\운영 의 목록 파일(.xlsx 또는 .csv)을 이 탭에 끌어다 놓으면 이 브라우저에만 저장된다.
 * 영업 기록(담당자·상태·다음 연락일·메모)도 같은 곳에 저장되고, CSV 로 내려받아 다른 영업사원과 나눈다.
 * 입점 현황은 자동으로 맞춘다: data/academies.js 에 있으면 「입점」, 입점 신청이 접수돼 있으면 「신청 접수」.
 */
(function () {
  "use strict";
  var LIST = "classpick:prospects:v1", LOG = "classpick:sales:v1";
  var STATUS = ["미연락", "연락함", "관심 있음", "자료 보냄", "보류", "거절"];
  function E(s) { return window.CP ? CP.esc(s) : String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function toast(m) { if (window.CP && CP.toast) CP.toast(m); }

  /* 이름 맞추기: 공백·괄호·「학원」「교습소」「(주)」를 걷어 내고 비교 */
  function norm(s) { return String(s || "").replace(/\(주\)|주식회사|㈜/g, "").replace(/\([^)]*\)/g, "").replace(/[\s()·\-_.,]/g, "").replace(/학원$|교습소$/g, "").toLowerCase(); }
  function key(p) { return norm(p.name) + "|" + norm(p.branch || "") + "|" + norm(p.phone || p.address || ""); }

  /* 머리글 자동 인식 — 교육청 학원·교습소 목록, 직접 만든 표 모두 받도록 넓게 */
  var COLS = {
    name: /^(학원명|학원|상호|상호명|기관명|교습소명|이름|학원\s*이름)$/,
    branch: /지점/,
    gu: /^(구|구군|시군구|자치구)$/,
    zone: /권역/,
    area: /^(동네|지역|행정동|법정동|동)$/,
    address: /^(주소|도로명주소|소재지|소재지주소)$/,
    phone: /^(전화|전화번호|연락처|tel|대표전화|휴대폰)$/i,
    owner: /원장|대표자|설립자|운영자/,
    subject: /^(분야|교습과정|과정|과목|계열|교습계열)$/,
    detail: /세부과목/,
    kind: /^(구분|종류|학원구분|유형)$/,
    fee: /신고 최저 월학원비|최저 월학원비/,
    cap: /^정원/,
    est: /설립일|등록일/,
    map: /구글지도url|지도url/i,
    email: /메일|email/i,
    note: /비고|메모/
  };
  function mapHeader(h) {
    var m = {};
    h.forEach(function (t, i) {
      var s = String(t || "").trim();
      Object.keys(COLS).forEach(function (k) { if (m[k] === undefined && COLS[k].test(s)) m[k] = i; });
    });
    return m;
  }
  function rowsToList(rows, src) {
    var hi = rows.findIndex(function (r) { var m = mapHeader(r); return m.name !== undefined; });
    if (hi < 0) throw new Error("머리글에서 「학원명」 칸을 찾지 못했습니다. 첫 줄에 학원명·주소·전화번호 같은 제목이 있어야 합니다.");
    var m = mapHeader(rows[hi]), out = [];
    rows.slice(hi + 1).forEach(function (r) {
      var g = function (k) { return m[k] === undefined ? "" : String(r[m[k]] == null ? "" : r[m[k]]).trim(); };
      var p = { name: g("name"), branch: g("branch"), gu: g("gu"), zone: g("zone"), area: g("area"), address: g("address"), phone: g("phone"), owner: g("owner"), subject: g("subject"), detail: g("detail"), kind: g("kind"), fee: g("fee"), cap: g("cap"), est: g("est"), map: g("map"), email: g("email"), note: g("note"), src: src };
      if (p.area === "기타") p.area = "";
      Object.keys(p).forEach(function (k) { if (!p[k]) delete p[k]; });
      if (!p.name) return;
      if (!p.area && p.address) { var d = p.address.match(/(우[1-4]동|재송\d?동|반여\d?동|좌\d?동|중\d?동|사직\d?동|온천\d?동|명륜동|복천동|수안동|안락\d?동|명장\d?동|[가-힣]+\d?동)/); if (d) p.area = d[1]; }
      p.id = key(p);
      out.push(p);
    });
    return out;
  }
  function parseCSV(text) {
    var rows = [], row = [], cell = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === "," || c === "\t") { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (c !== "\r") cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function loadXLSX() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise(function (ok, no) {
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
      s.onload = function () { ok(window.XLSX); }; s.onerror = function () { no(new Error("엑셀 읽기 도구를 불러오지 못했습니다. CSV 로 저장해서 올려 주세요.")); };
      document.head.appendChild(s);
    });
  }
  async function readFile(f) {
    var lower = f.name.toLowerCase();
    if (/\.(xlsx|xls)$/.test(lower)) {
      var X = await loadXLSX(), wb = X.read(await f.arrayBuffer(), { type: "array" }), all = [];
      var names = wb.SheetNames.indexOf("전체") >= 0 ? ["전체"] : wb.SheetNames;
      names.forEach(function (n) { try { all = all.concat(rowsToList(X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: "" }), f.name)); } catch (e) {} });
      if (!all.length) throw new Error("「" + f.name + "」에서 학원명 칸이 있는 시트를 찾지 못했습니다.");
      return all;
    }
    var buf = await f.arrayBuffer(), text = new TextDecoder("utf-8").decode(buf);
    if (text.indexOf("\uFFFD") >= 0) text = new TextDecoder("euc-kr").decode(buf); // 엑셀에서 저장한 CSV
    return rowsToList(parseCSV(text.replace(/^\uFEFF/, "")), f.name);
  }

  /* 입점 현황: 공개 학원(data/academies.js) · 입점 신청(백엔드 연결 시) */
  var pendingNames = null;
  function listedNames() { return (window.CP && CP.academies ? CP.academies() : window.CP_ACADEMIES || []).map(function (a) { return norm(a.name); }); }
  async function loadPending() {
    pendingNames = [];
    try {
      if (window.CPB && CPB.mode !== "mock" && CPB.isAdmin()) {
        var subs = await CPB.listSubmissions("pending");
        pendingNames = subs.filter(function (s) { return s.kind === "academy"; }).map(function (s) { return norm((s.payload || {}).name); });
      }
    } catch (e) { pendingNames = []; }
  }
  function regOf(p) {
    var n = norm(p.name);
    if (listedNames().indexOf(n) >= 0) return "입점";
    if ((pendingNames || []).indexOf(n) >= 0) return "신청 접수";
    return "미등록";
  }

  function csvCell(v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }

  /* 클래스픽 지역 = 교육청 권역 「센텀권」 + 「사직 학원가」. 교과 = 보습/입시·국영수·과학·사회·외국어 */
  var CP_ZONES = ["센텀권", "사직 학원가"];
  var EDU = /보습|수학|영어|국어|논술|과학|사회|외국어/, ARTS = /미술|음악|피아노|태권|댄스|무용|발레|체육|수영|바둑|웅변|컴퓨터|코딩|간호|요리|미용|드론/;
  function isEdu(p) { return !p.subject || (EDU.test(p.subject + " " + (p.detail || "")) && !ARTS.test(p.name)); }
  function telFmt(t) { var d = String(t || "").replace(/[^0-9]/g, ""); if (!d) return ""; if (/^02/.test(d)) return d.replace(/^(02)(\d{3,4})(\d{4})$/, "$1-$2-$3"); return d.replace(/^(0\d{2})(\d{3,4})(\d{4})$/, "$1-$2-$3"); }
  function inCP(p) { return CP_ZONES.indexOf(p.zone) >= 0 || (!p.zone && /센텀|사직/.test((p.area || "") + (p.address || ""))); }
  function won(v) { var n = Number(String(v || "").replace(/[^0-9]/g, "")); return n ? n.toLocaleString("ko-KR") + "원" : ""; }

  function view(el) {
    var list = load(LIST, []), log = load(LOG, {});
    var f = { q: "", reg: "미등록", st: "", who: "", scope: "cp", zone: "", edu: true, phone: false, limit: 150 };
    var css = "<style>.sl-drop{display:block;margin:6px 0 4px;border:2px dashed var(--line);border-radius:var(--r);padding:18px 22px;text-align:center;background:var(--surface);cursor:pointer}.sl-drop.on{border-color:var(--accent,#2BE3B8);background:var(--soft)}"
      + ".sl-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0}.sl-kpi{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:14px 16px}.sl-kpi b{display:block;font-size:26px;letter-spacing:-.03em}.sl-kpi span{font-size:13px;color:var(--ink2)}"
      + ".sl-pill{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:800;white-space:nowrap}.sl-pill.in{background:#DDF7EE;color:#0B6E4F}.sl-pill.wait{background:#FFF1D6;color:#8A5A00}.sl-pill.no{background:#F1F1F4;color:#55555F}"
      + ".sl-tbl select,.sl-tbl input{font:inherit;font-size:13px;padding:4px 6px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:inherit;max-width:130px}.sl-tbl textarea{font:inherit;font-size:13px;width:180px;min-height:34px;padding:4px 6px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:inherit}"
      + ".sl-tel{font-weight:800;white-space:nowrap;text-decoration:none;color:inherit}.sl-sub{font-size:12.5px;color:var(--ink2)}.sl-chk{display:inline-flex;align-items:center;gap:5px;font-size:13px;white-space:nowrap}.sl-more{display:block;margin:12px auto 0}@media(max-width:760px){.sl-kpis{grid-template-columns:1fr 1fr}}</style>";

    function draw() {
      var withReg = list.map(function (p) { return { p: p, l: log[p.id] || {}, reg: regOf(p) }; });
      var gus = Array.from(new Set(list.map(function (p) { return p.gu; }).filter(Boolean))).sort();
      var zones = Array.from(new Set(list.filter(function (p) { return f.scope === "cp" ? inCP(p) : f.scope === "all" || p.gu === f.scope; }).map(function (p) { return p.zone; }).filter(Boolean))).sort();
      var who = Array.from(new Set(Object.keys(log).map(function (k) { return log[k].who; }).filter(Boolean))).sort();
      var scoped = withReg.filter(function (x) {
        var p = x.p;
        if (f.scope === "cp" && !inCP(p)) return false;
        if (f.scope !== "cp" && f.scope !== "all" && p.gu !== f.scope) return false;
        if (f.zone && p.zone !== f.zone) return false;
        if (f.edu && !isEdu(p)) return false;
        if (f.phone && !p.phone) return false;
        return true;
      });
      var n = function (r) { return scoped.filter(function (x) { return x.reg === r; }).length; };
      var rows = scoped.filter(function (x) {
        var t = [x.p.name, x.p.branch, x.p.address, x.p.owner, x.p.subject, x.p.detail, x.p.phone, x.p.area].join(" ").toLowerCase();
        return (!f.q || t.indexOf(f.q.toLowerCase()) >= 0) && (!f.reg || x.reg === f.reg) && (!f.st || (x.l.st || "미연락") === f.st) && (!f.who || x.l.who === f.who);
      }).sort(function (a, b) {
        var an = a.l.next || "9999", bn = b.l.next || "9999";
        if (an !== bn) return an < bn ? -1 : 1;
        if (!!a.p.phone !== !!b.p.phone) return a.p.phone ? -1 : 1;
        return a.p.name.localeCompare(b.p.name, "ko");
      });
      var today = new Date().toISOString().slice(0, 10);
      var due = scoped.filter(function (x) { return x.reg === "미등록" && x.l.next && x.l.next <= today; }).length;
      var shown = rows.slice(0, f.limit);
      var opt = function (v, label, cur) { return '<option value="' + E(v) + '"' + (cur === v ? " selected" : "") + ">" + E(label) + "</option>"; };

      el.innerHTML = css
        + (list.length ? "" : '<p class="ops-note">학원 목록이 아직 없습니다. <b>C:\\학원자료\\운영\\부산_학원지도.xlsx</b> 를 아래 칸에 끌어다 놓으세요(교육청 신고 학원 9천여 곳 · 「전체」 시트를 읽습니다). 이 브라우저에만 저장되고 서버·저장소에는 올라가지 않습니다.</p>')
        + '<div class="sl-drop" id="sl-drop" role="button" tabindex="0"><input type="file" id="sl-file" accept=".xlsx,.xls,.csv,.tsv,.txt" multiple style="display:none"><b style="display:block;font-size:15px">' + (list.length ? "목록 파일 다시 올리기 · 더 올리기" : "학원 목록 파일 올리기") + '</b><span class="sl-sub">.xlsx 또는 .csv를 끌어다 놓거나 누르세요 · 「학원명」 칸만 있으면 구·권역·동·주소·전화·분야 칸은 자동으로 찾고, 같은 학원은 합칩니다 · 영업 기록은 그대로 남습니다</span></div>'
        + (list.length ? '<div class="sl-kpis"><div class="sl-kpi"><b>' + scoped.length.toLocaleString("ko-KR") + '</b><span>' + (f.scope === "cp" ? "클래스픽 지역(센텀권·사직 학원가)" : f.scope === "all" ? "목록 전체" : E(f.scope)) + (f.edu ? " 교과 학원" : " 학원") + '</span></div><div class="sl-kpi"><b>' + n("입점") + '</b><span>입점</span></div><div class="sl-kpi"><b>' + n("신청 접수") + '</b><span>입점 신청 접수</span></div><div class="sl-kpi"><b>' + n("미등록").toLocaleString("ko-KR") + '</b><span>미등록' + (due ? " · 오늘 연락할 곳 " + due : "") + "</span></div></div>"
          + '<div class="ops-tools"><input type="search" id="sl-q" placeholder="학원명·주소·전화·과목" value="' + E(f.q) + '" aria-label="학원 찾기">'
          + '<select id="sl-scope" aria-label="지역">' + opt("cp", "클래스픽 지역", f.scope) + opt("all", "부산 전체", f.scope) + gus.map(function (g) { return opt(g, g, f.scope); }).join("") + "</select>"
          + (zones.length > 1 ? '<select id="sl-zone" aria-label="권역">' + opt("", "권역 전체", f.zone) + zones.map(function (z) { return opt(z, z, f.zone); }).join("") + "</select>" : "")
          + '<select id="sl-reg" aria-label="입점 현황">' + opt("", "입점 현황 전체", f.reg) + ["미등록", "신청 접수", "입점"].map(function (s) { return opt(s, s, f.reg); }).join("") + "</select>"
          + '<select id="sl-st" aria-label="영업 상태">' + opt("", "영업 상태 전체", f.st) + STATUS.map(function (s) { return opt(s, s, f.st); }).join("") + "</select>"
          + (who.length ? '<select id="sl-who" aria-label="담당자">' + opt("", "담당자 전체", f.who) + who.map(function (s) { return opt(s, s, f.who); }).join("") + "</select>" : "")
          + '<label class="sl-chk"><input type="checkbox" id="sl-edu"' + (f.edu ? " checked" : "") + '>교과 학원만</label><label class="sl-chk"><input type="checkbox" id="sl-phone"' + (f.phone ? " checked" : "") + ">전화 있는 곳만</label>"
          + '<span style="flex:1"></span><span class="sl-sub">' + rows.length.toLocaleString("ko-KR") + '곳</span><button type="button" class="btn sm" id="sl-csv">CSV 내려받기</button><button type="button" class="btn sm" id="sl-clear">목록 지우기</button></div>'
          + (rows.length ? '<div class="ops-wrap"><table class="ops-tbl sl-tbl"><tr><th>학원</th><th>연락처</th><th>입점</th><th>영업 상태</th><th>담당자</th><th>다음 연락</th><th>메모</th></tr>' + shown.map(function (x) {
              var p = x.p, l = x.l, tel = String(p.phone || "").replace(/[^0-9]/g, "");
              var facts = [p.kind, p.cap ? "정원 " + p.cap + "명" : "", won(p.fee) ? "월 " + won(p.fee) + "부터" : "", p.est ? String(p.est).slice(0, 4) + "년 설립" : ""].filter(Boolean).join(" · ");
              return '<tr data-id="' + E(p.id) + '"><td><b>' + E(p.name) + "</b>" + (p.branch ? " " + E(p.branch) : "") + '<div class="sl-sub">' + E([p.gu, p.zone, p.area].filter(Boolean).join(" · ")) + '</div><div class="sl-sub">' + E(p.subject || "") + (facts ? " · " + E(facts) : "") + '</div><div class="sl-sub">' + E(p.address || "") + (p.map ? ' <a href="' + E(p.map) + '" target="_blank" rel="noopener">지도</a>' : "") + "</div></td>"
                + "<td>" + (tel ? '<a class="sl-tel" href="tel:' + E(tel) + '">' + E(telFmt(p.phone)) + "</a>" : '<span class="sl-sub">전화번호 없음</span>') + (p.owner ? '<div class="sl-sub">' + E(p.owner) + "</div>" : "") + (p.email ? '<div class="sl-sub">' + E(p.email) + "</div>" : "") + "</td>"
                + '<td><span class="sl-pill ' + (x.reg === "입점" ? "in" : x.reg === "신청 접수" ? "wait" : "no") + '">' + x.reg + "</span></td>"
                + '<td><select data-k="st">' + STATUS.map(function (s) { return "<option" + ((l.st || "미연락") === s ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select>" + (l.at ? '<div class="sl-sub">' + E(l.at) + " 기록</div>" : "") + "</td>"
                + '<td><input data-k="who" value="' + E(l.who || "") + '" placeholder="이름" list="sl-who-list"></td>'
                + '<td><input data-k="next" type="date" value="' + E(l.next || "") + '"></td>'
                + '<td><textarea data-k="memo" placeholder="통화 내용">' + E(l.memo || "") + "</textarea></td></tr>";
            }).join("") + '</table><datalist id="sl-who-list">' + who.map(function (w) { return "<option>" + E(w) + "</option>"; }).join("") + "</datalist></div>"
            + (rows.length > shown.length ? '<button type="button" class="btn sm sl-more" id="sl-more">' + (rows.length - shown.length).toLocaleString("ko-KR") + "곳 더 보기</button>" : "")
            : '<div class="empty">조건에 맞는 학원이 없습니다.</div>')
          : "");

      var drop = $("#sl-drop", el), file = $("#sl-file", el);
      drop.addEventListener("dragover", function (e) { e.preventDefault(); drop.classList.add("on"); });
      drop.addEventListener("dragleave", function () { drop.classList.remove("on"); });
      drop.addEventListener("drop", function (e) { e.preventDefault(); drop.classList.remove("on"); take(e.dataTransfer.files); });
      file.onchange = function () { take(file.files); };
      drop.onclick = function (e) { if (e.target !== file) file.click(); };
      drop.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); file.click(); } };
      if (!list.length) return;
      $("#sl-q", el).oninput = function () { f.q = this.value.trim(); f.limit = 150; clearTimeout(this._t); var inp = this; this._t = setTimeout(function () { draw(); var q = $("#sl-q", el); q.focus(); q.setSelectionRange(inp.value.length, inp.value.length); }, 250); };
      [["sl-scope", "scope"], ["sl-zone", "zone"], ["sl-reg", "reg"], ["sl-st", "st"], ["sl-who", "who"]].forEach(function (k) { var s = $("#" + k[0], el); if (s) s.onchange = function () { f[k[1]] = this.value; if (k[1] === "scope") f.zone = ""; f.limit = 150; draw(); }; });
      $("#sl-edu", el).onchange = function () { f.edu = this.checked; f.limit = 150; draw(); };
      $("#sl-phone", el).onchange = function () { f.phone = this.checked; f.limit = 150; draw(); };
      var more = $("#sl-more", el); if (more) more.onclick = function () { var y = window.scrollY; f.limit += 300; draw(); window.scrollTo(0, y); };
      $$("tr[data-id] [data-k]", el).forEach(function (i) {
        i.onchange = function () {
          var id = i.closest("tr").dataset.id, l = log[id] = log[id] || {};
          l[i.dataset.k] = i.value.trim(); l.at = new Date().toISOString().slice(0, 10);
          save(LOG, log); toast("저장했습니다.");
        };
      });
      $("#sl-csv", el).onclick = function () {
        var head = ["학원명", "지점", "구", "권역", "동", "분야", "세부과목", "구분", "정원", "신고 최저 월학원비", "설립일", "주소", "전화번호", "원장·대표", "이메일", "입점 현황", "영업 상태", "담당자", "다음 연락", "메모", "마지막 기록", "지도"];
        var csv = "\uFEFF" + [head].concat(rows.map(function (x) { var p = x.p, l = x.l; return [p.name, p.branch, p.gu, p.zone, p.area, p.subject, p.detail, p.kind, p.cap, p.fee, p.est, p.address, p.phone, p.owner, p.email, x.reg, l.st || "미연락", l.who, l.next, l.memo, l.at, p.map]; })).map(function (r) { return r.map(csvCell).join(","); }).join("\r\n");
        var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "클래스픽_학원영업_" + new Date().toISOString().slice(0, 10) + ".csv"; a.click();
      };
      $("#sl-clear", el).onclick = function () {
        if (!confirm("이 브라우저에 저장된 학원 목록 " + list.length.toLocaleString("ko-KR") + "곳을 지웁니다. 영업 기록(담당자·메모)은 남겨 둡니다. 원본 파일은 그대로입니다.")) return;
        list = []; save(LIST, list); draw();
      };
    }
    async function take(files) {
      var added = 0, merged = 0;
      toast("학원 목록을 읽는 중입니다…");
      try {
        var byId = {}; list.forEach(function (x) { byId[x.id] = x; });
        for (var i = 0; i < files.length; i++) {
          var got = await readFile(files[i]);
          got.forEach(function (p) {
            var old = byId[p.id];
            if (old) { Object.keys(p).forEach(function (k) { if (!old[k] && p[k]) old[k] = p[k]; }); merged++; } else { list.push(p); byId[p.id] = p; added++; }
          });
        }
        try { save(LIST, list); }
        catch (e) {
          // 브라우저 저장 한도(보통 5MB)를 넘으면 교과 학원만 남긴다
          var before = list.length;
          list = list.filter(isEdu);
          list.forEach(function (p) { delete p.detail; delete p.src; });
          save(LIST, list);
          toast("브라우저 저장 한도 때문에 교과 학원 " + list.length.toLocaleString("ko-KR") + "곳만 남겼습니다(" + (before - list.length).toLocaleString("ko-KR") + "곳 제외).");
          draw(); return;
        }
        toast("학원 " + added.toLocaleString("ko-KR") + "곳을 새로 넣었습니다" + (merged ? " (이미 있던 " + merged.toLocaleString("ko-KR") + "곳은 빈칸만 채움)" : "") + ".");
      } catch (e) { toast(e.message); }
      draw();
    }
    loadPending().then(draw);
    draw();
  }

  function register() {
    if (!window.CPOps) return setTimeout(register, 30);
    if (!CPOps.tabs.some(function (t) { return t[0] === "ops-sales"; })) CPOps.tabs.splice(1, 0, ["ops-sales", "학원 영업"]);
    var old = CPOps.render;
    CPOps.render = function (k, el) { if (k === "ops-sales") return view(el); return old.call(CPOps, k, el); };
  }
  register();
  window.CPSales = { parseCSV: parseCSV, rowsToList: rowsToList, norm: norm };
})();
