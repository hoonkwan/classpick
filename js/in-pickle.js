/* 클래스픽 — 성적향상 제1원칙 Pickle 스타일 아이엔(iN) 수업 매칭 비서
 * 시간표·선생님·난이도를 사용자가 일일이 찾지 않고, 아이엔이 먼저 묻고 겹침 없는 최적 반을 매칭해 원클릭으로 담아 줌 */
(function () {
  "use strict";
  var DISMISS_K = "classpick:pickle-dismiss:v1";
  var open = false, nudgeIdx = 0, dismissed = false, turns = [];
  try { dismissed = sessionStorage.getItem(DISMISS_K) === "1"; } catch (e) {}

  function C() { return window.CP; }
  function S() { return window.CPS; }
  function E(s) { return C() ? C().esc(s) : String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  var NUDGES = [
    {
      line: "시간표 일일이 비교하기 귀찮으시죠? 학교·학년·목표만 알려주시면 성적 제일 잘 오를 반을 아이엔이 딱 매칭해 드릴게요!",
      chips: [
        { label: "성적 오를 수업 매칭받기", prompt: "성적 올릴 수업 매칭해줘" },
        { label: "학교별 내신 1등급 반", prompt: "고1 고2 학교별 내신 1등급 반 추천해줘" }
      ]
    },
    {
      line: "내 시간표와 안 겹치면서 내신 1등급 노릴 수 있는 반, 아이엔이 10초 만에 찾아드릴까요? ⚡",
      chips: [
        { label: "예비고1 최상위 도약반", prompt: "예비고1 PRE H 심화반 추천해줘" },
        { label: "주말에 듣는 수업 찾기", prompt: "주말 토 일 수업 추천해줘" }
      ]
    },
    {
      line: "센텀·사직 어느 캠퍼스가 편하세요? 현재 성적과 목표에 딱 맞는 선생님·반을 바로 골라드릴게요!",
      chips: [
        { label: "센텀 1등급 심화반", prompt: "센텀 심화 1등급 수업 추천해줘" },
        { label: "사직 직영관 추천반", prompt: "사직 수업 추천해줘" }
      ]
    }
  ];

  function allCourses() { return (C() && C().all) ? C().all() : []; }

  function detectSchool(q, list) {
    var schools = {};
    list.forEach(function (c) { if (c.school) schools[c.school] = 1; });
    var names = Object.keys(schools).sort(function (a, b) { return b.length - a.length; });
    for (var i = 0; i < names.length; i++) {
      var sc = names[i];
      if (q.indexOf(sc.toLowerCase()) >= 0 || q.indexOf(sc.replace(/여?고$/, "").toLowerCase()) >= 0 && sc.length >= 3) {
        return sc;
      }
    }
    return "";
  }

  function fmtT(s) { return String(s || "").replace(/^0/, ""); }

  function courseSchedText(c) {
    if (!c.secs || !c.secs.length) return c.freq || "시간표 확인";
    var parts = [];
    c.secs.forEach(function (sec) {
      var allSlots = sec.slots || [];
      if (!allSlots.length && sec.t) {
        var raw = sec.t.filter(function (x) { return x.indexOf("|") < 0; }).join(" · ");
        if (raw) parts.push((sec.l ? "[" + sec.l + "] " : "") + raw);
        return;
      }
      var main = allSlots.filter(function (sl) { return !sl.label; });
      var extras = allSlots.filter(function (sl) { return !!sl.label; });
      var segs = [];
      if (main.length) {
        var same = main.every(function (sl) { return sl.start === main[0].start && sl.end === main[0].end; });
        if (same) {
          var days = [];
          main.forEach(function (sl) {
            (sl.days || []).forEach(function (d) { if (days.indexOf(d) < 0) days.push(d); });
          });
          segs.push(days.join("·") + " " + fmtT(main[0].start) + "–" + fmtT(main[0].end));
        } else {
          main.forEach(function (sl) {
            segs.push((sl.days || []).join("·") + " " + fmtT(sl.start) + "–" + fmtT(sl.end));
          });
        }
      }
      extras.forEach(function (sl) {
        segs.push("[" + sl.label + "] " + (sl.days || []).join("·") + " " + fmtT(sl.start) + "–" + fmtT(sl.end));
      });
      if (segs.length) {
        var lbl = sec.label || sec.l || "";
        parts.push((lbl ? "[" + lbl + "] " : "") + segs.join(" · "));
      }
    });
    return parts.length ? parts.join(" / ") : (c.freq || "시간표 확인");
  }

  function buildWhy(c, ctx) {
    var parts = [];
    if (ctx.school && c.school === ctx.school) parts.push(ctx.school + " 내신 출제·부교재 밀착 대비");
    else if (c.school) parts.push(c.school + " 전용 내신 집중반");
    else if (c.prog === "PRE H") parts.push("고등 첫 시험 1등급 선점 커리큘럼");
    else if (/H\+\+|심화|고난도|SU\.MID/i.test((c.name || "") + " " + (c.content || "") + " " + (c.prog || ""))) parts.push("상위권 도약·고난도 사고력 집중");
    else parts.push("개념 완성 + 오답 클리닉으로 성적 안정 상승");

    if (ctx.wantClinic || /클리닉/.test(JSON.stringify(c.secs || ""))) parts.push("1:1 클리닉 연계");
    if (c.teacher) parts.push(c.teacher + "T 직강");
    return parts.join(" · ");
  }

  function matchClasses(raw) {
    var list = allCourses();
    var q = raw.toLowerCase();
    var school = detectSchool(q, list);
    var area = /센텀/.test(q) ? "센텀" : /사직/.test(q) ? "사직" : "";
    var subj = /국어/.test(q) ? "국어" : /영어/.test(q) ? "영어" : /수학/.test(q) ? "수학" : /과학|과탐/.test(q) ? "과학" : /사회|사탐/.test(q) ? "사회" : "";
    var grade = "";
    if (/예비\s*고1|예비고|pre\s*h/.test(q)) grade = "예비고1";
    else if (/고1/.test(q)) grade = "고1";
    else if (/고2/.test(q)) grade = "고2";
    else if (/고3|수능|정시/.test(q)) grade = "고3";
    else if (/중1/.test(q)) grade = "중1";
    else if (/중2/.test(q)) grade = "중2";
    else if (/중3/.test(q)) grade = "중3";
    else if (/중등|중학/.test(q)) grade = "중등";
    else if (/고등|내신/.test(q)) grade = "고등";

    var wantAdv = /1등급|심화|최상위|선행|고난도|h\+\+|pre\s*h\+|상위/.test(q);
    var wantBase = /기초|개념|3등급|4등급|기본|클리닉|따라/.test(q);
    var wantWeekend = /주말|토|일/.test(q);
    var wantWeekday = /평일|월|화|수|목|금/.test(q);

    // 아직 조건이 아무것도 없으면 1-tap 성적향상 매칭 질문 던지기!
    if (!school && !area && !subj && !grade && !wantAdv && !wantBase && !wantWeekend && !wantWeekday) {
      return {
        text: "성적 가장 잘 오를 반으로 바로 매칭해 드릴게요! 지금 학년이나 학교, 가장 올리고 싶은 과목을 골라 주세요 👇",
        chips: [
          { label: "예비고1 1등급 선점반", prompt: "예비고1 PRE H 심화반 추천해줘" },
          { label: "해운대고·부일고 내신반", prompt: "해운대고 고1 내신 1등급 반 추천해줘" },
          { label: "센텀고·센텀여고 내신반", prompt: "센텀고 고1 내신 반 추천해줘" },
          { label: "중등 개념·심화 정규반", prompt: "중등 수학 영어 정규반 추천해줘" },
          { label: "사직 직영관 수업", prompt: "사직 수업 추천해줘" }
        ]
      };
    }

    var scored = list.map(function (c) {
      var sc = 0;
      var grades = Array.isArray(c.grades) ? c.grades : (c.grade ? [c.grade] : []);
      var blob = ((c.name || "") + " " + (c.content || "") + " " + (c.prog || "") + " " + (c.target || "") + " " + (c.teacher || "")).toLowerCase();
      if (school && c.school === school) sc += 55;
      if (area && c.area === area) sc += 25;
      if (subj && c.subject === subj) sc += 32;
      if (grade) {
        if (grades.indexOf(grade) >= 0) sc += 32;
        else if (grade === "고등" && grades.some(function (g) { return /^고|예비고/.test(g); })) sc += 20;
        else if (grade === "중등" && grades.some(function (g) { return /^중/.test(g); })) sc += 20;
      }
      if (wantAdv && /h\+\+|pre h\+|심화|고난도|최고난도|su\.mid/.test(blob)) sc += 22;
      if (wantBase && /기본|개념|클리닉|m\b|pre h\b/.test(blob)) sc += 20;
      var sched = courseSchedText(c);
      if (wantWeekend && /[토일]/.test(sched)) sc += 18;
      if (wantWeekday && /[월화수목금]/.test(sched)) sc += 14;

      // 내 시간표와 안 겹치는 반에 성적향상+편의성 가산점!
      var conf = S() && S().conflictsWith ? S().conflictsWith(c.id) : [];
      if (conf.length === 0) sc += 10;
      else sc -= 12;

      return { c: c, sc: sc, conf: conf };
    }).filter(function (x) { return x.sc > 10; }).sort(function (a, b) { return b.sc - a.sc; });

    if (subj) {
      var onlySubj = scored.filter(function (x) { return x.c.subject === subj; });
      if (onlySubj.length) scored = onlySubj;
    }
    if (area) {
      var onlyArea = scored.filter(function (x) { return x.c.area === area; });
      if (onlyArea.length) scored = onlyArea;
    }

    var picks = scored.slice(0, 3);
    if (!picks.length) {
      picks = list.slice(0, 3).map(function (c) {
        return { c: c, sc: 10, conf: S() && S().conflictsWith ? S().conflictsWith(c.id) : [] };
      });
    }

    var tagParts = [area, school, grade, subj].filter(Boolean);
    var tagTitle = tagParts.length ? tagParts.join(" · ") : "목표 성적";
    var nextChips = [];
    if (!subj) {
      nextChips.push({ label: "국어 반만 매칭", prompt: (tagParts.join(" ") || "고1") + " 국어 수업 추천해줘" });
      nextChips.push({ label: "영어 반만 매칭", prompt: (tagParts.join(" ") || "고1") + " 영어 수업 추천해줘" });
      nextChips.push({ label: "수학 반만 매칭", prompt: (tagParts.join(" ") || "고1") + " 수학 수업 추천해줘" });
    } else {
      var other = subj === "수학" ? "영어" : "수학";
      nextChips.push({ label: "안 겹치는 " + other + " 반 추가 매칭", prompt: [area, school, grade, other].filter(Boolean).join(" ") + " 수업 추천해줘" });
      nextChips.push({ label: "주말 반만 보기", prompt: [area, school, grade, subj, "주말"].filter(Boolean).join(" ") + " 추천해줘" });
      nextChips.push({ label: "사직/센텀 바꿔보기", prompt: [(area === "사직" ? "센텀" : "사직"), grade, subj].filter(Boolean).join(" ") + " 추천해줘" });
    }

    return {
      text: tagTitle + " 기준으로 성적 상승 효율이 가장 높은 반 " + picks.length + "개를 매칭했어요! 바로 시간표에 담거나 상세를 확인해 보세요 ⚡",
      matches: picks.map(function (x) {
        return { course: x.c, conf: x.conf, why: buildWhy(x.c, { school: school, wantClinic: wantBase }) };
      }),
      chips: nextChips
    };
  }

  function welcomeTurn() {
    return {
      role: "bot",
      text: "안녕하세요, 클래스픽 학습 매칭 비서 아이엔이에요 😊\n복잡한 시간표를 직접 뒤지지 않으셔도 돼요. 학교·학년·목표 성적만 알려주시면 내 시간표와 안 겹치면서 성적이 가장 잘 오를 반을 바로 매칭해 드릴게요!",
      chips: [
        { label: "🚀 예비고1 1등급 선점반", prompt: "예비고1 PRE H 심화반 추천해줘" },
        { label: "🏫 해운대고·부일고 내신반", prompt: "해운대고 고1 내신 1등급 반 추천해줘" },
        { label: "📐 센텀 수학 심화반", prompt: "센텀 수학 심화 1등급 수업 추천해줘" },
        { label: "🗓️ 주말 집중 수업 찾기", prompt: "주말 토 일 수업 추천해줘" }
      ]
    };
  }

  var root = document.createElement("aside");
  root.className = "inpk-root";
  root.setAttribute("aria-label", "아이엔 수업 매칭 비서");
  document.body.appendChild(root);

  function syncTrayOffset() {
    var tray = document.getElementById("tray");
    var has = !!(tray && tray.innerHTML.trim());
    document.body.classList.toggle("has-tray", has);
  }

  function renderTurn(t) {
    var html = '<div class="inpk-msg ' + t.role + '"><div class="inpk-bbl">' + E(t.text) + "</div>";
    if (t.matches && t.matches.length) {
      html += '<div class="inpk-recs">' + t.matches.map(function (m) {
        var c = m.course;
        var picked = !!(S() && S().has && S().has(c.id));
        var fitHtml = m.conf && m.conf.length
          ? '<span class="inpk-fit warn">⚠️ 시간 겹침 (' + E(m.conf[0].day) + ")</span>"
          : '<span class="inpk-fit">✓ 시간표 겹침 없음</span>';
        var gradeLabel = (Array.isArray(c.grades) && c.grades.length ? c.grades.join("·") : "") || c.grade || c.target || "";
        var schedTxt = courseSchedText(c);
        var metaLine = [schedTxt, c.start ? "개강 " + c.start : ""].filter(Boolean).join(" · ");
        return '<div class="inpk-rec">'
          + '<div class="inpk-rec-top"><span class="inpk-rec-sub">' + E(c.area || "") + " · " + E(c.subject || "") + " · " + E(gradeLabel) + "</span>" + fitHtml + "</div>"
          + '<div class="inpk-rec-title">' + E(c.name) + "</div>"
          + '<div class="inpk-rec-meta">' + E(metaLine) + "</div>"
          + '<div class="inpk-rec-why">성적향상 포인트: ' + E(m.why) + "</div>"
          + '<div class="inpk-rec-acts">'
          + '<button type="button" class="pri" data-inpk-pick="' + E(c.id) + '" aria-pressed="' + picked + '">' + (picked ? "✓ 내 시간표에 담김" : "+ 내 시간표에 담기") + "</button>"
          + '<button type="button" data-inpk-open-course="' + E(c.id) + '">수업 상세</button>'
          + "</div></div>";
      }).join("") + "</div>";
    }
    if (t.chips && t.chips.length) {
      html += '<div class="inpk-chips">' + t.chips.map(function (ch) {
        return '<button type="button" data-inpk-ask="' + E(ch.prompt) + '">' + E(ch.label) + "</button>";
      }).join("") + "</div>";
    }
    return html + "</div>";
  }

  function render() {
    syncTrayOffset();
    var active = NUDGES[nudgeIdx % NUDGES.length];
    if (!open) {
      root.innerHTML =
        (!dismissed
          ? '<div class="inpk-nudge" role="region" aria-label="아이엔 수업 매칭 안내">'
            + '<div class="inpk-nudge-top"><span class="inpk-badge"><span class="inpk-dot"></span>아이엔 · 성적향상 반 매칭</span>'
            + '<button type="button" class="inpk-x" id="inpk-dismiss" aria-label="안내 닫기">×</button></div>'
            + '<p class="inpk-nudge-line">' + E(active.line) + "</p>"
            + '<div class="inpk-nudge-chips">' + active.chips.map(function (c) {
                return '<button type="button" data-inpk-open="' + E(c.prompt) + '">' + E(c.label) + "</button>";
              }).join("") + "</div></div>"
          : "")
        + '<button type="button" class="inpk-orb" id="inpk-toggle" aria-label="아이엔 수업 매칭 열기">'
        + '<span class="inpk-face" aria-hidden="true"><span class="inpk-eyes"><i></i><i></i></span><span class="inpk-smile"></span></span>'
        + '<span class="inpk-orb-txt"><b>아이엔 수업 매칭</b><small>성적향상 제1원칙 추천</small></span></button>';
    } else {
      root.innerHTML =
        '<section class="inpk-panel" role="dialog" aria-label="아이엔 수업 매칭 비서">'
        + '<header class="inpk-head">'
        + '<span class="inpk-face" aria-hidden="true"><span class="inpk-eyes"><i></i><i></i></span><span class="inpk-smile"></span></span>'
        + '<div class="inpk-head-info"><div class="inpk-head-t"><strong>아이엔</strong><span class="inpk-pill">성적향상 매칭</span></div>'
        + "<p>학교·성적·시간표 겹침까지 고려해 최적 반 매칭</p></div>"
        + '<button type="button" class="inpk-ibtn" id="inpk-reset" title="처음으로" aria-label="초기화">↺</button>'
        + '<button type="button" class="inpk-ibtn" id="inpk-close" aria-label="닫기">×</button></header>'
        + '<div class="inpk-body" id="inpk-body">' + turns.map(renderTurn).join("") + "</div>"
        + '<form class="inpk-form" id="inpk-form">'
        + '<input id="inpk-inp" maxlength="120" placeholder="예: 해운대고 1학년 수학 1등급 반 추천해줘" aria-label="수업 매칭 질문">'
        + '<button type="submit" class="inpk-send" aria-label="보내기">↑</button></form></section>';
      var body = document.getElementById("inpk-body");
      if (body) body.scrollTop = body.scrollHeight;
    }
    bind();
  }

  function ask(promptText) {
    var text = String(promptText || "").trim();
    if (!text) return;
    if (!turns.length) turns.push(welcomeTurn());
    turns.push({ role: "user", text: text });
    var res = matchClasses(text);
    turns.push({ role: "bot", text: res.text, matches: res.matches, chips: res.chips });
    open = true;
    render();
  }

  function bind() {
    var dis = document.getElementById("inpk-dismiss");
    if (dis) dis.onclick = function () { dismissed = true; try { sessionStorage.setItem(DISMISS_K, "1"); } catch (e) {} render(); };
    var tog = document.getElementById("inpk-toggle");
    if (tog) tog.onclick = function () { open = true; if (!turns.length) turns.push(welcomeTurn()); render(); var inp = document.getElementById("inpk-inp"); if (inp) inp.focus(); };
    var cl = document.getElementById("inpk-close");
    if (cl) cl.onclick = function () { open = false; render(); };
    var rst = document.getElementById("inpk-reset");
    if (rst) rst.onclick = function () { turns = [welcomeTurn()]; render(); };
    var form = document.getElementById("inpk-form");
    if (form) form.onsubmit = function (e) { e.preventDefault(); var inp = document.getElementById("inpk-inp"); var v = inp ? inp.value.trim() : ""; if (v) ask(v); };

    root.querySelectorAll("[data-inpk-open]").forEach(function (b) { b.onclick = function () { ask(b.getAttribute("data-inpk-open")); }; });
    root.querySelectorAll("[data-inpk-ask]").forEach(function (b) { b.onclick = function () { ask(b.getAttribute("data-inpk-ask")); }; });
    root.querySelectorAll("[data-inpk-pick]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-inpk-pick");
        if (S() && S().toggle) {
          S().toggle(id);
          var on = S().has(id);
          b.setAttribute("aria-pressed", String(on));
          b.textContent = on ? "✓ 내 시간표에 담김" : "+ 내 시간표에 담기";
          syncTrayOffset();
        }
      };
    });
    root.querySelectorAll("[data-inpk-open-course]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-inpk-open-course");
        if (C() && C().openCourse) { open = false; render(); C().openCourse(id); }
      };
    });
  }

  render();
  setInterval(function () {
    syncTrayOffset();
    if (!open && !dismissed) { nudgeIdx++; render(); }
  }, 7000);
})();
