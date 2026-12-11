/* 클래스픽 · 부산 학원 찾기 + 내 동선
 * 데이터: data/busan/<구>.json (교육청 NEIS 학원·교습소 신고 자료를 정리한 부산_학원지도.xlsx 에서 뽑음)
 *   n 이름 · k 학원/교습소 · z 권역 · d 동 · f 분야 · s 세부과목 · e/m/h [최저,최고] 초·중·고 학원비 · min 신고 최저 · cap 정원 · est 설립일 · tel · addr · b 건물 키 · bn 같은 건물 학원 수 · fee 과정별 교습비
 * 동선: 담은 순서대로 학원 사이를 같은 건물 / 같은 권역 / 같은 구 / 다른 구로 나누고, 카카오맵 길찾기(sName·eName)로 넘긴다. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var GU = ["해운대구", "동래구", "수영구", "연제구", "부산진구", "남구", "금정구", "북구", "사하구", "강서구", "기장군", "사상구", "서구", "동구", "영도구", "중구"];
  var SUBJ = [["", "전체"], ["수학", "수학"], ["영어", "영어"], ["국어/논술", "국어·논술"], ["과학", "과학"], ["사회", "사회"], ["보습/입시", "보습·입시"], ["외국어", "외국어"], ["컴퓨터/코딩", "코딩"], ["미술", "미술"], ["음악", "음악"], ["체육/무용", "체육·무용"]];
  var OWN = /교육인\(in\)학원|교육인\(IN\)학원/i;
  var IDX = {}, CACHE = {}, rows = [], shown = 0, PAGE = 40;
  var f = { gu: "해운대구", zone: "", grade: "h", sort: "fee", q: "", subj: "", k1: true, k2: true, fee: false, bld: false, b: "" };
  var RK = "classpick:route";
  function rget() { try { return JSON.parse(localStorage.getItem(RK)) || { from: "", items: [] }; } catch (e) { return { from: "", items: [] }; } }
  function rset(v) { try { localStorage.setItem(RK, JSON.stringify(v)); } catch (e) {} }
  function won(v) { return v == null ? "" : v >= 10000 ? (Math.round(v / 1000) / 10).toString().replace(/\.0$/, "") + "만" : v.toLocaleString(); }
  var LOWFEE = 50000;   // 교육청 신고액이 이보다 낮으면 월 학원비가 아니라 회당·단기 특강 금액일 가능성이 높다
  function feeOf(a) { var r = a[f.grade]; return r && r[0] != null ? r : null; }
  function load(gu) {
    if (CACHE[gu]) return Promise.resolve(CACHE[gu]);
    return fetch("data/busan/" + encodeURIComponent(gu) + ".json").then(function (r) { return r.json(); }).then(function (j) { j.forEach(function (a, i) { a.gu = gu; a.id = gu + ":" + i; }); CACHE[gu] = j; return j; });
  }

  /* 조건 그리기 */
  $("#f-gu").innerHTML = GU.map(function (g) { return '<option' + (g === f.gu ? " selected" : "") + ">" + g + "</option>"; }).join("");
  $("#f-subj").innerHTML = SUBJ.map(function (s) { return '<button type="button" data-s="' + esc(s[0]) + '" aria-pressed="' + (s[0] === f.subj) + '">' + esc(s[1]) + "</button>"; }).join("");
  function zones() { var z = (IDX[f.gu] || {}).zones || []; $("#f-zone").innerHTML = '<option value="">전체</option>' + z.map(function (x) { return "<option" + (x === f.zone ? " selected" : "") + ">" + esc(x) + "</option>"; }).join(""); }

  function apply() {
    var list = CACHE[f.gu] || [], q = f.q.toLowerCase();
    rows = list.filter(function (a) {
      if (f.zone && a.z !== f.zone) return false;
      if (f.subj && (a.f || "").indexOf(f.subj) < 0) return false;
      if (!f.k1 && a.k === "학원") return false;
      if (!f.k2 && a.k === "교습소") return false;
      if (f.fee && !feeOf(a)) return false;
      if (f.bld && !a.bn) return false;
      if (f.b && a.b !== f.b) return false;
      if (q && (a.n + " " + (a.addr || "") + " " + (a.s || "") + " " + (a.z || "")).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var by = {
      fee: function (a, b) { var x = feeOf(a), y = feeOf(b), lo = function (v) { return !v ? 1e12 : v[0] < LOWFEE ? 5e11 + v[0] : v[0]; }; return lo(x) - lo(y); },   // 5만원 미만 신고액(회당·특강일 수 있음)은 뒤로
      feed: function (a, b) { var x = feeOf(a), y = feeOf(b); return (y ? y[1] : -1) - (x ? x[1] : -1); },
      cap: function (a, b) { return (b.cap || 0) - (a.cap || 0); },
      est: function (a, b) { return (b.est || "").localeCompare(a.est || ""); },
      name: function (a, b) { return a.n.localeCompare(b.n); }
    }[f.sort];
    rows.sort(function (a, b) { var o = (OWN.test(b.n) ? 1 : 0) - (OWN.test(a.n) ? 1 : 0); return o || by(a, b); });
    var fees = rows.map(feeOf).filter(Boolean).map(function (r) { return r[0]; }).sort(function (a, b) { return a - b; });
    var med = fees.length ? fees[Math.floor(fees.length / 2)] : null;
    var gname = { h: "고등", m: "중등", e: "초등" }[f.grade];
    $("#stat").innerHTML = "<div><dt>조건에 맞는 곳</dt><dd>" + rows.length.toLocaleString() + "<small>곳</small></dd></div><div><dt>" + gname + " 학원비 신고</dt><dd>" + fees.length.toLocaleString() + "<small>곳</small></dd></div><div><dt>" + gname + " 월 학원비 가운데값</dt><dd>" + (med ? won(med) + "<small>원</small>" : "—") + "</dd></div>";
    $("#count").innerHTML = esc(f.gu) + (f.zone ? " · " + esc(f.zone) : "") + (f.b ? " · " + esc(f.b) + " 건물" : "") + " — <b>" + rows.length.toLocaleString() + "</b>곳" + (f.b ? ' <button type="button" class="xi-bld" id="b-clear">건물 조건 풀기</button>' : "");
    var bc = $("#b-clear"); if (bc) bc.onclick = function () { f.b = ""; apply(); };
    shown = 0; $("#list").innerHTML = ""; more();
  }
  function item(a) {
    var r = rget(), inR = r.items.some(function (x) { return x.id === a.id; }), fe = feeOf(a), own = OWN.test(a.n);
    var tags = (a.s || a.f || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 6);
    var q = encodeURIComponent(a.addr || a.n);
    return '<li class="xi"><div><div class="xi-n"><b>' + esc(a.n) + '</b><span class="xi-k' + (a.k === "교습소" ? " t" : "") + '">' + esc(a.k || "") + "</span>" + (own ? '<span class="xi-own" title="클래스픽 운영사(교육인)가 직접 운영하는 학원이라 맨 위에 고정해 보여 줍니다">광고 · 클래스픽 운영사 직영</span>' : "") + "</div>"
      + '<p class="xi-m">' + [a.z, a.d, a.est ? a.est.slice(0, 4) + "년 설립" : ""].filter(Boolean).map(esc).join(" · ") + "</p>"
      + (tags.length ? '<div class="xi-tags">' + tags.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</div>" : "")
      + '<p class="xi-addr">' + esc(a.addr || "주소 미신고") + (a.bn && !f.b ? '<button type="button" class="xi-bld" data-b="' + esc(a.b) + '">같은 건물 학원 ' + a.bn + "곳</button>" : "") + "</p></div>"
      + '<div class="xi-fee">' + (fe ? "<small>" + { h: "고등", m: "중등", e: "초등" }[f.grade] + " 월 학원비</small><b>" + won(fe[0]) + (fe[1] && fe[1] !== fe[0] ? "~" + won(fe[1]) : "") + "원</b>" + (fe[0] < LOWFEE ? '<em class="xi-low" title="교육청 신고액이 5만원 미만이라 회당·단기 특강 금액일 수 있습니다">확인 필요</em>' : "") : '<span class="none">' + { h: "고등", m: "중등", e: "초등" }[f.grade] + " 학원비 미신고</span>") + (a.cap ? '<small class="cap">정원 ' + a.cap + "명</small>" : "") + "</div>"
      + '<div class="xi-act"><button type="button" class="add" data-add="' + esc(a.id) + '" aria-pressed="' + inR + '">' + (inR ? "동선에 담김" : "동선에 담기") + "</button>"
      + (a.tel ? '<a href="tel:' + esc(a.tel.replace(/[^0-9]/g, "")) + '">' + esc(a.tel) + "</a>" : "")
      + '<a href="https://map.kakao.com/?q=' + q + '" target="_blank" rel="noopener">지도</a></div>'
      + (a.fee ? "<details><summary>교육청 신고 과정별 교습비</summary><p>" + esc(a.fee) + "</p></details>" : "") + "</li>";
  }
  function more() {
    var next = rows.slice(shown, shown + PAGE);
    if (!rows.length) {
      $("#list").innerHTML = '<li class="xempty">조건에 맞는 학원이 없습니다. 과목이나 권역 조건을 풀어 보세요. <button type="button" class="xi-bld" id="x-reset">조건 초기화</button></li>';
      var xr = $("#x-reset");
      if (xr) xr.onclick = function () {
        f.zone = ""; f.subj = ""; f.q = ""; f.k1 = true; f.k2 = true; f.fee = false; f.bld = false; f.b = "";
        $("#f-zone").value = ""; $("#f-q").value = ""; $("#f-kind1").checked = true; $("#f-kind2").checked = true; $("#f-fee").checked = false; $("#f-bld").checked = false;
        Array.prototype.forEach.call($("#f-subj").children, function (x) { x.setAttribute("aria-pressed", String(x.dataset.s === "")); });
        apply();
      };
    }
    $("#list").insertAdjacentHTML("beforeend", next.map(item).join(""));
    shown += next.length; $("#more").hidden = shown >= rows.length;
    $("#more").textContent = "더 보기 (" + (rows.length - shown).toLocaleString() + "곳 남음)";
  }
  $("#more").onclick = more;
  $("#list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-b]"); if (b) { f.b = b.dataset.b; apply(); window.scrollTo({ top: $(".xr").offsetTop - 70, behavior: "smooth" }); return; }
    var ad = e.target.closest("[data-add]"); if (!ad) return;
    var a = (CACHE[f.gu] || []).filter(function (x) { return x.id === ad.dataset.add; })[0]; if (!a) return;
    var r = rget(), i = r.items.findIndex(function (x) { return x.id === a.id; });
    if (i >= 0) r.items.splice(i, 1); else r.items.push({ id: a.id, n: a.n, addr: a.addr, b: a.b, z: a.z, gu: a.gu });
    rset(r); ad.setAttribute("aria-pressed", String(i < 0)); ad.textContent = i < 0 ? "동선에 담김" : "동선에 담기"; route();
    if (i < 0 && r.items.length === 1) panel(true);
  });

  /* 내 동선 */
  function leg(a, b) {
    if (a.b && a.b === b.b) return ['<em class="same">같은 건물</em>', "엘리베이터로 이동"];
    if (a.z && a.z === b.z) return ["<em>같은 권역</em>", "걸어서 이동 가능한 거리"];
    if (a.gu === b.gu) return ["<em>같은 구 · 다른 권역</em>", "버스·차량 이동 권장"];
    return ['<em class="far">다른 구</em>', "이동 시간 여유 필요"];
  }
  function kakao(from, to) { return "https://map.kakao.com/?sName=" + encodeURIComponent(from) + "&eName=" + encodeURIComponent(to); }
  function route() {
    var r = rget(); $("#route-n").textContent = r.items.length; $("#route-from").value = r.from || "";
    $("#route-empty").hidden = !!r.items.length;
    var h = "";
    r.items.forEach(function (x, i) {
      if (i === 0 && r.from) h += '<li class="rt-leg">출발 · ' + esc(r.from) + '<a href="' + kakao(r.from, x.addr || x.n) + '" target="_blank" rel="noopener">길찾기</a></li>';
      if (i > 0) { var p = r.items[i - 1], l = leg(p, x); h += '<li class="rt-leg">' + l[0] + esc(l[1]) + '<a href="' + kakao(p.addr || p.n, x.addr || x.n) + '" target="_blank" rel="noopener">길찾기</a></li>'; }
      h += '<li class="rt"><div class="rt-b"><i>' + (i + 1) + "</i><span><b>" + esc(x.n) + "</b><small>" + esc([x.gu, x.z].filter(Boolean).join(" · ")) + "</small><small>" + esc(x.addr || "") + '</small></span><span class="ctl"><button type="button" data-up="' + i + '" aria-label="위로"' + (i === 0 ? " disabled" : "") + '>↑</button><button type="button" data-dn="' + i + '" aria-label="아래로"' + (i === r.items.length - 1 ? " disabled" : "") + '>↓</button><button type="button" data-rm="' + i + '" aria-label="빼기">×</button></span></div></li>';
    });
    $("#route-list").innerHTML = h;
  }
  $("#route-list").addEventListener("click", function (e) {
    var r = rget(), u = e.target.closest("[data-up]"), d = e.target.closest("[data-dn]"), m = e.target.closest("[data-rm]");
    if (u) { var i = +u.dataset.up; if (i > 0) { var t = r.items[i - 1]; r.items[i - 1] = r.items[i]; r.items[i] = t; } }
    else if (d) { var j = +d.dataset.dn; if (j < r.items.length - 1) { var t2 = r.items[j + 1]; r.items[j + 1] = r.items[j]; r.items[j] = t2; } }
    else if (m) r.items.splice(+m.dataset.rm, 1); else return;
    rset(r); route(); apply();
  });
  $("#route-from").onchange = function () { var r = rget(); r.from = this.value.trim(); rset(r); route(); };
  function panel(on) { $("#route").hidden = !on; document.body.classList.toggle("ro", on); }
  $("#route-open").onclick = function () { panel($("#route").hidden); };
  $("#route-x").onclick = function () { panel(false); };
  $("#route-clear").onclick = function () { rset({ from: rget().from, items: [] }); route(); apply(); };

  /* 조건 바뀜 */
  function go() { $("#count").textContent = "불러오는 중…"; load(f.gu).then(function () { zones(); apply(); }); }
  $("#f-gu").onchange = function () { f.gu = this.value; f.zone = ""; f.b = ""; go(); };
  $("#f-zone").onchange = function () { f.zone = this.value; apply(); };
  $("#f-grade").onchange = function () { f.grade = this.value; apply(); };
  $("#f-sort").onchange = function () { f.sort = this.value; apply(); };
  var qt; $("#f-q").oninput = function () { var v = this.value; clearTimeout(qt); qt = setTimeout(function () { f.q = v.trim(); apply(); }, 180); };
  $("#f-subj").onclick = function (e) { var b = e.target.closest("[data-s]"); if (!b) return; f.subj = b.dataset.s; Array.prototype.forEach.call(this.children, function (x) { x.setAttribute("aria-pressed", String(x === b)); }); apply(); };
  ["k1", "k2", "fee", "bld"].forEach(function (k) { var el = $("#f-" + (k === "k1" ? "kind1" : k === "k2" ? "kind2" : k)); el.onchange = function () { f[k] = el.checked; apply(); }; });

  var hp = new URLSearchParams(location.search); if (hp.get("gu") && GU.indexOf(hp.get("gu")) >= 0) { f.gu = hp.get("gu"); $("#f-gu").value = f.gu; } if (hp.get("q")) { f.q = hp.get("q").slice(0, 40); var qi = document.querySelector("#f-q, input[type=search]"); if (qi) qi.value = f.q; } if (hp.get("subj") && SUBJ.some(function (x) { return x[0] === hp.get("subj"); })) { f.subj = hp.get("subj"); Array.prototype.forEach.call($("#f-subj").children, function (x) { x.setAttribute("aria-pressed", String(x.dataset.s === f.subj)); }); }
  fetch("data/busan/index.json").then(function (r) { return r.json(); }).then(function (j) { IDX = j; go(); }).catch(function () { $("#count").textContent = "학원 자료를 불러오지 못했습니다. 새로고침해 주세요."; });
  route();
})();
