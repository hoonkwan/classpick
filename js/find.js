/* 클래스픽 아이엔 — 목표에 맞는 수업 매칭
 *
 *  대원칙: 학생의 성적 향상. 아이엔은 「지금 성적 → 목표 → 점수가 새는 곳」을 먼저 묻고,
 *  그 차이를 가장 빨리 메우는 수업을 고른다. 다닐 달·동네·학교·요일·시간대는 그 다음.
 *  한 문장에 여러 답을 써도 한꺼번에 알아듣고 (js/in-agent.js), 남은 것만 묻는다.
 *
 *  - #/find : 아이엔 대화 화면 (전용 페이지)
 *  - 다른 화면 : 오른쪽 아래 아이엔 (눌러서 대화)
 *  - 과목을 바꾸면 그 과목의 성적·목표·약점만 다시 묻는다 (학년·요일 등은 그대로)
 *  - 탐구처럼 등록된 수업이 없으면 없다고 말한다. 추천 근거도 시간표에 있는 사실만 쓴다.
 *  - 학년: 12월까지는 지금 학년, 1~3월 수업은 3월 새 학년 기준 (1월 「해운대고2」 = 지금 고1)
 */
(function () {
  "use strict";
  var DAYS = ["월", "화", "수", "목", "금", "토", "일"];
  var SUBJS = ["국어", "영어", "수학", "탐구"];
  function C() { return window.CP; }
  function E(s) { return C().esc(s); }

  /* ───────── 학년 ───────── */
  var GRADES = [["중1", "중1"], ["중2", "중2"], ["중3", "중3", "예비고1"], ["고1", "고1"], ["고2", "고2", "예비고3"], ["N수", "고3·N수"]];
  function nextYear(m) { return m >= 1 && m <= 8; }
  function targetGrades(g, m) {
    var ny = nextYear(+m);
    var T = ny
      ? { "중1": ["중2", "중등"], "중2": ["중3", "중등"], "중3": ["예비고1", "고1"], "고1": ["고2"], "고2": ["고3"], "N수": ["고3"] }
      : { "중1": ["중1", "중등"], "중2": ["중2", "중등"], "중3": ["예비고1", "중3", "중등"], "고1": ["고1"], "고2": ["고2", "고3"], "N수": ["고3"] };
    var t = T[g] || [];
    if (g !== "중1" && g !== "중2" && !(g === "중3" && !ny)) t = t.concat(["고등"]);
    return t;
  }
  function isMid(g) { return g === "중1" || g === "중2"; }
  function isHigh(g, m) { return targetGrades(g, m).some(function (x) { return /^고|예비고1/.test(x); }); }
  function gradeWord(g, m) {
    var nw = { "중1": "중2", "중2": "중3", "중3": "고1", "고1": "고2", "고2": "고3", "N수": "N수" }[g];
    return nextYear(+m) && nw !== g ? g + " → 3월 " + nw : (g === "N수" ? "고3·N수" : g);
  }

  /* ───────── 과목별 기록 ───────── */
  function S(P, subj) { P.S = P.S || {}; subj = subj || P.subj; if (!subj) return {}; return P.S[subj] = P.S[subj] || {}; }
  function grLabel(n, P) {
    if (n === 0) return "아직 시험 전";
    if (isMid(P.g)) return ["", "90점 이상", "80점대", "70점대", "60점대", "60점 미만"][n] || n + "";
    return n >= 5 ? "5등급 이하" : n + "등급";
  }
  var WEAK = {
    "수학": [["concept", "개념이 흔들려요", "공식은 아는데 적용이 안 돼요"], ["hard", "고난도·킬러", "마지막 문제들에서 막혀요"], ["time", "시간이 모자라요", "다 못 풀고 끝나요"], ["mistake", "실수가 잦아요", "아는 문제를 틀려요"], ["essay", "서술형", "학교 서술형 감점"]],
    "영어": [["vocab", "단어·어휘", "모르는 단어가 많아요"], ["grammar", "어법·문법", "어법 문제·서술형"], ["reading", "독해·빈칸·순서", "지문을 읽어도 답이 안 보여요"], ["time", "시간이 모자라요", "뒤쪽을 못 풀어요"], ["essay", "서술형", "학교 서술형 감점"]],
    "국어": [["reading", "비문학·독서", "지문이 길면 무너져요"], ["lit", "문학", "작품 해석이 어려워요"], ["grammar", "문법·언매", "문법 개념이 약해요"], ["time", "시간이 모자라요", "80분이 부족해요"], ["essay", "서술형", "학교 서술형 감점"]]
  };
  var WEAK_FIX = {
    concept: "개념 빈틈부터 메우는 수업", hard: "고난도 문항을 직접 훈련하는 수업", time: "시간 안에 푸는 실전 훈련", mistake: "매주 테스트로 실수를 잡는 수업",
    essay: "학교 서술형까지 대비하는 수업", vocab: "어휘를 끝까지 잡아 주는 수업", grammar: "문법·어법을 정리하는 수업", reading: "지문 독해를 훈련하는 수업", lit: "문학 해석을 잡아 주는 수업"
  };

  /* ───────── 질문 ───────── */
  function goals(P) {
    if (isMid(P.g)) return [["naesin", "학교 시험 (내신)"], ["ahead", "다음 학년 선행"], ["basic", "기초부터 다시"]];
    var o = [["naesin", "내신", "학교 시험·서술형"], ["suneung", "모의고사·수능", "등급 올리기"], ["both", "둘 다"]];
    if (P.g === "중3") o = [["ahead", "고등 선행", "예비고1 준비"], ["naesin", "중3 내신"], ["basic", "기초부터 다시"]];
    if (P.g === "N수") o = [["suneung", "수능"]];
    return o;
  }
  function schools(P) {
    var tg = targetGrades(P.g, P.m || C().CUR_M);
    return C().uniq(C().any().filter(function (c) { return c.school && (!P.area || c.area === P.area) && c.grades.some(function (x) { return tg.indexOf(x) >= 0; }); }).map(function (c) { return c.school; }))
      .sort(function (a, b) { return a.localeCompare(b, "ko"); });
  }
  var slots = [
    { id: "g", ask: "먼저, 지금 몇 학년이에요?", note: "2026학년도 기준이에요. 1월부터 수업은 아이엔이 3월 새 학년에 맞춰 찾아요.", chips: GRADES,
      hint: "예) 고1 수학 3등급인데 2등급 가고 싶어요", after: function (P) { delete P.sc; } },
    { id: "subj", ask: "어떤 과목 점수를 올리고 싶어요?", note: "한 과목씩 끝까지 맞춰 드리고, 다른 과목도 이어서 볼 수 있어요.",
      chips: function () { return SUBJS.map(function (s) { return [s, s === "탐구" ? "탐구 (과학·사회)" : s]; }); },
      after: function (P) { if (P._pend) { var t = S(P); if (P._pend.cur != null && t.cur == null) t.cur = P._pend.cur; if (P._pend.tgt != null && t.tgt == null) t.tgt = P._pend.tgt; delete P._pend; } } },
    { id: "cur", num: 1, skip: function (P) { return P.subj === "탐구"; },
      ask: function (P) { return "지금 " + P.subj + " 성적은 어느 정도예요?"; },
      note: function (P) { return isMid(P.g) ? "최근 학교 시험 점수로 골라 주세요." : "최근 모의고사나 내신 등급으로 골라 주세요."; },
      chips: function (P) { return [1, 2, 3, 4, 5].map(function (n) { return [String(n), grLabel(n, P)]; }).concat([["0", "아직 시험 전", "", "ghost"]]); },
      get: function (P) { return S(P).cur; }, set: function (P, v) { S(P).cur = +v; }, clear: function (P) { delete S(P).cur; delete S(P).tgt; },
      label: function (v, P) { return grLabel(+v, P); } },
    { id: "tgt", num: 1, skip: function (P) { var c = S(P).cur; return P.subj === "탐구" || c === 0 || c === 1; },
      ask: function (P) { return "다음 시험에서 몇까지 올리고 싶어요?"; },
      chips: function (P) { var c = S(P).cur || 5, o = []; for (var n = 1; n < c; n++) o.push([String(n), grLabel(n, P), n === c - 1 ? "한 칸 위" : (c - n) + "칸 위"]); o.push([String(c), "지금 성적 지키기", "", "ghost"]); return o; },
      get: function (P) { return S(P).tgt; }, set: function (P, v) { S(P).tgt = +v; }, clear: function (P) { delete S(P).tgt; },
      label: function (v, P) { return +v === S(P).cur ? "지금 성적 지키기" : grLabel(+v, P); },
      ack: function (v, P) { var c = S(P).cur, g = c - v; return g > 0 ? "<b>" + E(grLabel(c, P)) + " → " + E(grLabel(+v, P)) + "</b>, " + g + "칸이네요. 그 " + g + "칸을 메우는 수업으로 고를게요." : ""; } },
    { id: "weak", skip: function (P) { return P.subj === "탐구"; },
      ask: function (P) { return P.subj + " 점수가 가장 많이 새는 곳은 어디예요?"; }, note: "여기를 다뤄 주는 수업부터 찾아볼게요.",
      chips: function (P) { return (WEAK[P.subj] || []).concat([["none", "잘 모르겠어요", "", "ghost"]]); },
      get: function (P) { return S(P).weak; }, set: function (P, v) { S(P).weak = v; }, clear: function (P) { delete S(P).weak; } },
    { id: "goal", skip: function (P) { return P.subj === "탐구" || goals(P).length === 1 && (S(P).goal = goals(P)[0][0]); },
      ask: function (P) { return "올리고 싶은 건 어떤 시험이에요?"; }, chips: function (P) { return goals(P); },
      get: function (P) { return S(P).goal; }, set: function (P, v) { S(P).goal = v; }, clear: function (P) { delete S(P).goal; delete P.sc; } },
    { id: "m", num: 1, ask: "언제부터 다닐 계획이에요?", note: "학원 시간표는 달마다 새로 나와요. 고른 달의 시간표로 찾아요.",
      chips: function () {
        return C().months().map(function (m) {
          var sub = ["센텀", "사직"].map(function (ar) { return C().baseTerm(ar, m) === m ? ar + " " + m + "월 시간표" : ""; }).filter(Boolean).join(" · ");
          return [String(m), C().monName(m) + (m === 1 ? " · 겨울방학" : m === 3 ? " · 신학기" : ""), sub || (m === C().CUR_M ? "지금 열린 수업" : "")];
        });
      },
      label: function (v) { return C().monName(+v) + "부터"; }, after: function (P, v) { C().setMonth(+v); delete P.sc; } },
    { id: "area", ask: "어느 동네가 다니기 편해요?", chips: [["센텀", "센텀", "해운대·센텀시티"], ["사직", "사직", "동래·사직 학원가"], ["", "어디든 괜찮아요"]],
      label: function (v) { return v || "어디든 괜찮아요"; }, after: function (P) { delete P.sc; } },
    { id: "sc", skip: function (P) { var g = S(P).goal; return P.subj === "탐구" || !(g === "naesin" || g === "both") || !isHigh(P.g, P.m) || !schools(P).length; },
      ask: function (P) { return P.g === "중3" ? "진학할 고등학교가 정해졌나요?" : "어느 학교에 다녀요?"; }, note: "학교별 내신반은 그 학교 기출·부교재로 수업해요.",
      chips: function (P) { return schools(P).map(function (x) { return [x, x]; }).concat([["", "목록에 없어요 / 아직 몰라요", "", "ghost"]]); },
      label: function (v) { return v || "목록에 없음"; },
      parse: function (t, P) { var hit = schools(P).filter(function (x) { return t.indexOf(x.replace(/고$/, "")) >= 0; })[0]; return hit || null; } },
    { id: "d", multi: 1, ask: "수업 들을 수 있는 요일을 모두 골라 주세요.", chips: DAYS.map(function (d) { return [d, d]; }), hint: "예) 평일 저녁 / 주말만 / 수요일 빼고",
      label: function (v) { return v.length ? v.join("·") : "요일 상관없음"; } },
    { id: "tb", multi: 1, ask: "어느 시간대가 좋아요?", chips: [["am", "오전·낮", "5시 전"], ["pm", "저녁", "5~8시"], ["nt", "밤", "8시 이후"]],
      label: function (v) { var m = { am: "낮", pm: "저녁", nt: "밤" }; return v.length ? v.map(function (x) { return m[x]; }).join("·") : "시간 상관없음"; } }
  ];

  /* ───────── 점수 매기기 — 「이 수업이 이 학생의 몇 칸을 메우나」 ───────── */
  var PROG_GOAL = {
    naesin: { "학교 내신": 40, "SU.MID": 12, "M": 18, "PRE H": 10 },
    suneung: { "수능대비": 40, "SU.MID": 30, "정시파이터": 32, "PRE H": 10 },
    both: { "학교 내신": 30, "수능대비": 30, "SU.MID": 28, "정시파이터": 22, "PRE H": 12 },
    ahead: { "PRE H": 40, "겨울특강": 34, "예비고1 특강": 26, "M": 12, "SU.MID": 10 },
    basic: { "겨울특강": 26, "M": 22, "SU.MID": 14, "PRE H": 14, "개별진도": 26 }
  };
  var LV = { 1: 4, 2: 3.2, 3: 2.5, 4: 1.8, 5: 1.2 };
  function courseLevel(c) {
    var t = c.level + " " + c.content, n = c.name.replace(/\s/g, "");
    if (/최상위/.test(t) || /\+\+\+/.test(n)) return 4;
    if (/상위권/.test(t) || /\+\+/.test(n)) return 3.2;
    if (/중위권/.test(t) || /\+$/.test(n)) return 2.4;
    if (/심화/.test(c.level) && !/준심화/.test(c.level)) return 3;
    if (/기본|준심화/.test(c.level)) return 1.6;
    var m = (c.level + c.content).match(/(\d)등급/); if (m) return LV[+m[1]] || null;
    return null;
  }
  function band(s) { return s < 17 * 60 ? "am" : s < 20 * 60 ? "pm" : "nt"; }
  function fitDays(slotsArr, P) { var ok = P.d && P.d.length ? P.d : DAYS, bad = []; slotsArr.forEach(function (sl) { sl.days.forEach(function (d) { if (ok.indexOf(d) < 0 && bad.indexOf(d) < 0) bad.push(d); }); }); return bad; }
  function offTime(slotsArr, P) { var ok = P.tb && P.tb.length ? P.tb : ["am", "pm", "nt"]; return slotsArr.filter(function (sl) { return ok.indexOf(band(sl.s)) < 0; }).length; }
  function bestSec(c, P) {
    if (c.secs.length < 2 || !c.slots.length) return { slots: c.slots };
    var pickable = c.secs.every(function (s) { return !/주간테스트|특강|정규/.test(s.label); });
    if (!pickable) return { slots: c.slots };
    var best = null;
    c.secs.forEach(function (s) { var sc = fitDays(s.slots, P).length * 10 + offTime(s.slots, P); if (!best || sc < best.sc) best = { sc: sc, slots: s.slots, label: s.label }; });
    return best;
  }
  function freqOf(c) { var f = c.freq + " " + c.name, m = f.match(/주\s*(\d)(?:\+(\d))?\s*회/); if (m) return +m[1] + (+m[2] || 0); if (/주5일/.test(f)) return 5; return C().uniq([].concat.apply([], c.slots.map(function (s) { return s.days; }))).length; }
  var WEAK_RE = {
    concept: [/기본|준심화|개념|PRE H|수파르타/, 14], hard: [/고난도|최상위|(^|[^준])심화|킬러|100점|1등급 목표|\+\+/, 14], time: [/모의고사|하프|실전|시행|수능 1등급|3모/, 14],
    mistake: [/테스트|시행|해설/, 8], essay: [/서술형|내신/, 14], vocab: [/보카|단어|어휘/, 18], grammar: [/문법|어법/, 16], reading: [/독해|비문학|독서|모의고사/, 12], lit: [/문학/, 14]
  };
  function score(c, P) {
    var t = S(P), s = 50, why = [], warn = [], goal = t.goal || "both";
    var pg = (PROG_GOAL[goal] || {})[c.prog] || 0;
    if ((goal === "naesin" || goal === "both") && c.prog === "학교 내신") {
      if (P.sc && c.school === P.sc) { pg += 25; why.push(P.sc + " 내신 전용반 — 그 학교 기출·부교재로 대비"); }
      else if (P.sc) return null;
      else pg -= 10;
    }
    if (goal === "suneung" && c.prog === "학교 내신") pg -= 14;
    s += pg;
    if (pg >= 28 && !why.length) why.push({ naesin: "내신 점수를 겨냥한 수업", suneung: "모의고사·수능 등급을 겨냥한 수업", both: "내신과 모의고사를 함께 잡는 수업", ahead: "다음 학년 선행으로 첫 시험을 앞서 준비", basic: "기초부터 다시 세우는 수업" }[goal]);
    /* 반 수준 — 지금보다 반 칸~한 칸 위가 가장 빨리 오른다 */
    var cl = courseLevel(c);
    if (t.cur && t.cur > 0 && cl != null) {
      var now = LV[Math.min(5, t.cur)], goalLv = LV[Math.min(5, t.tgt || t.cur)] || now;
      var aim = now + Math.min(.8, Math.max(0, goalLv - now) * .6), d = Math.abs(cl - aim);
      s += 18 - d * 11;
      if (d <= .7) why.push(cl > now + .3 ? "지금(" + grLabel(t.cur, P) + ")보다 한 단계 위 반" + (c.level ? " · " + c.level : "") : "지금 실력에 맞는 반" + (c.level ? " · " + c.level : ""));
      else if (cl > aim) warn.push("지금 실력보다 꽤 높은 반 — 레벨테스트 상담 권장");
      else warn.push("목표보다 쉬운 반");
    }
    /* 점수가 새는 곳 */
    var w = WEAK_RE[t.weak];
    if (w && w[0].test(c.name + " " + c.content + " " + c.prog + " " + c.level)) { s += w[1]; why.push(WEAK_FIX[t.weak]); }
    /* 격차가 크면 더 자주 */
    var fq = freqOf(c), gap = t.cur && t.tgt ? t.cur - t.tgt : 0;
    if (gap >= 2 && fq >= 2) { s += 7; why.push("주 " + fq + "회 — " + gap + "칸을 빨리 좁히는 빈도"); }
    /* 요일·시간 */
    var bs = bestSec(c, P), sl = bs.slots;
    if (!sl.length) { s -= 6; warn.push("시간은 학원에 문의"); }
    else {
      var bad = fitDays(sl, P);
      if (bad.length) { s -= 22 + bad.length * 6; warn.push(bad.join("·") + "요일에도 수업이 있어요"); }
      else if (P.d && P.d.length) { s += 10; why.push("고른 요일에 들을 수 있어요" + (bs.label ? " (" + bs.label + ")" : "")); }
      var off = offTime(sl, P);
      if (off) { s -= 8 * off; if (!bad.length) warn.push("원하는 시간대와 달라요"); } else if (P.tb && P.tb.length) s += 5;
    }
    if (c.teacher && C().photo(c.teacher)) s += 3;
    var conf = window.CPS && CPS.conflictsWith ? CPS.conflictsWith(c.id) : [];
    if (conf.length) { s -= 18; warn.push("내 시간표와 겹침 · " + conf[0].day + " " + conf[0].time); }
    return { c: c, s: s, why: why, warn: warn };
  }
  function pool(P, subj) {
    var tg = targetGrades(P.g, P.m), m = +P.m;
    return C().any().filter(function (c) { return c.subject === subj && C().inMonth(c, m) && (!P.area || c.area === P.area) && c.grades.some(function (x) { return tg.indexOf(x) >= 0; }); });
  }
  function recommend(P) { return pool(P, P.subj).map(function (c) { return score(c, P); }).filter(Boolean).sort(function (a, b) { return b.s - a.s || C().cmp(a.c, b.c); }); }

  /* ───────── 추천 보여 주기 ───────── */
  function card(r, top) {
    var c = r.c, who = c.teacher ? (C().isTeam(c.teacher) ? c.teacher : C().tName(c.teacher)) : "강사 학원 문의";
    var on = window.CPS && CPS.has(c.id);
    return '<div class="in-card' + (top ? ' top' : '') + '"><div class="in-card-k"><span>' + E(c.academy) + '</span>' + (top ? '<em>아이엔 1순위</em>' : '') + '</div>'
      + '<h4>' + E(c.name) + '</h4><div class="in-card-m">' + E([c.target !== c.name.split(" ")[0] ? c.target : "", c.level, who].filter(Boolean).join(" · ")) + '</div>'
      + C().schedHTML(c) + (c.start ? '<div class="in-card-m" style="margin-top:4px;color:#0f8a6c;font-weight:700">' + E(C().startText(c)) + '</div>' : '')
      + '<ul>' + r.why.slice(0, 3).map(function (w) { return '<li>' + E(w) + '</li>'; }).join("") + r.warn.slice(0, 2).map(function (w) { return '<li class="w">' + E(w) + '</li>'; }).join("") + '</ul>'
      + '<div class="in-card-acts"><button type="button" class="pick-in' + (on ? ' on' : '') + '" data-pick="' + E(c.id) + '" aria-pressed="' + !!on + '">' + (on ? "✓ 담김" : "+ 내 시간표에 담기") + '</button><button type="button" data-course="' + E(c.id) + '">자세히</button></div></div>';
  }
  var shown = 0, last = [];
  function finish(P, api) {
    var t = S(P), subj = P.subj;
    P.done = P.done || []; if (P.done.indexOf(subj) < 0) P.done.push(subj); api.save();
    if (subj === "탐구") {
      api.say("아직 클래스픽에 올라온 과학·사회 수업이 없어요. 탐구 수업이 등록되면 아이엔이 바로 골라 드릴게요. 지금은 국어·영어·수학 수업부터 같이 볼게요.");
      return others(P, api);
    }
    last = recommend(P); shown = 0;
    var gap = t.cur && t.tgt ? t.cur - t.tgt : 0;
    var head = (t.cur ? '<div class="in-gap"><span>' + E(grLabel(t.cur, P).replace("등급", "")) + '<small>' + (isMid(P.g) ? "지금" : "지금 등급") + '</small></span>' + (gap > 0 ? '<i>→</i><span class="to">' + E(grLabel(t.tgt, P).replace("등급", "")) + '<small>목표</small></span>' : '') + '</div>' : '')
      + (gap > 0 ? "지금 " + subj + " 등급이랑 목표까지 " + gap + "칸 차이를 보고 골랐어요." : t.cur === 1 ? subj + " 지금 1등급이라 그 수준에 맞는 수업으로 골랐어요." : "지금 " + subj + " 등급이랑 목표를 보고 골랐어요.")
      + (t.weak && t.weak !== "none" ? " 점수가 새는 <b>" + E(((WEAK[subj] || []).filter(function (x) { return x[0] === t.weak; })[0] || [0, ""])[1]) + "</b>부터 막는 수업을 앞에 뒀어요." : "");
    var notes = (P.area ? [P.area] : ["센텀", "사직"]).map(function (ar) { var n = C().termNote(ar, +P.m); return n ? ar + " " + n : ""; }).filter(Boolean);
    api.say(head + (notes.length ? '<small>' + E(notes.join(" / ")) + ' — 새 시간표가 나오면 다시 골라 드릴게요.</small>' : ''));
    if (!last.length) {
      api.say("조건에 맞는 " + E(subj) + " 수업을 찾지 못했어요." + (P.area ? " 동네를 넓히거나" : "") + " 요일·시간을 풀어 볼까요?");
      return api.chips([P.area ? { label: "센텀·사직 모두 보기", act: "widen-area", primary: 1 } : null, { label: "요일·시간 상관없이", act: "widen-time", primary: !P.area }, { label: "다른 과목 보기", act: "others" }].filter(Boolean));
    }
    more(P, api);
  }
  function more(P, api) {
    var batch = last.slice(shown, shown + 3); shown += batch.length;
    api.say('<div class="in-cards">' + batch.map(function (r, i) { return card(r, shown - batch.length + i === 0 && r.s >= 75 && !r.warn.length); }).join("") + '</div>', { cls: "wide" });
    var rest = last.length - shown, reg = P.area === "사직" ? "sajik" : "centum";
    api.say(rest > 0 ? "점수 올리기엔 위 " + shown + "개가 가장 잘 맞아요. 마음에 드는 수업을 담으면 시간표 겹침도 아이엔이 같이 볼게요." : "담은 수업은 「내 시간표」에서 요일별로 겹치는지 바로 볼 수 있어요.");
    api.chips([rest > 0 ? { label: "다음 추천 " + Math.min(3, rest) + "개", act: "more", primary: 1 } : null, { label: "다른 과목도 올리기", act: "others", primary: rest <= 0 }, { label: "내 시간표 보기" + (window.CPS && CPS.count() ? " · " + CPS.count() : ""), act: "plan" }, { label: "조건 바꾸기", act: "change" }].filter(Boolean));
  }
  function others(P, api) {
    var left = SUBJS.filter(function (s) { return s !== P.subj; });
    api.say("국영수탐 다 같이 올라가야 전체 성적이 올라요. 다음 과목도 볼까요? 학년·요일은 그대로 쓰고, 성적·목표·약점만 물어볼게요.");
    api.chips(left.map(function (s) { var dn = (P.done || []).indexOf(s) >= 0; return { label: (s === "탐구" ? "탐구 (과학·사회)" : s) + (dn ? " 다시 보기" : ""), act: "subj", val: s, sub: s === "탐구" ? "준비 중" : (P.g && P.m ? "후보 " + pool(P, s).length + "개" : "") }; }));
  }
  function onAct(a, P, api, el) {
    if (a === "more") return more(P, api);
    if (a === "others") return others(P, api);
    if (a === "subj") { P.subj = el.getAttribute("data-val"); api.save(); api.say("좋아요, <b>" + E(P.subj) + "</b>도 같이 볼게요."); return api.step(); }
    if (a === "plan") { location.hash = "#/plan"; return; }
    if (a === "widen-area") { P.area = ""; api.save(); return api.step(); }
    if (a === "widen-time") { P.d = []; P.tb = []; api.save(); return api.step(); }
    if (a === "change") {
      api.say("어떤 걸 바꿀까요? 아래에서 고르거나, 내 답 말풍선을 눌러도 돼요.");
      return api.chips([["cur", "지금 성적·목표"], ["weak", "약한 부분"], ["goal", "시험 종류"], ["m", "다닐 달"], ["area", "동네"], ["d", "요일"], ["tb", "시간대"], ["g", "학년"]].map(function (x) { return { label: x[1], act: "re", val: x[0] }; }));
    }
    if (a === "re") return api.ask(el.getAttribute("data-val"));
  }
  /* 직접 쓴 말에서 꺼낸 것 채우기 */
  function absorb(ex, P, cur, text, api) {
    var got = [];
    if (ex.g && ex.g !== P.g) { P.g = ex.g; delete P.sc; got.push(ex.g === "N수" ? "고3·N수" : ex.g); }
    if (ex.subj) {
      var first = ex.subj[0];
      if (first !== P.subj) { P.subj = first; got.push(first); }
      P.later = ex.subj.slice(1);
    }
    if (ex.cur != null || ex.tgt != null) {
      if (P.subj) { var t = S(P); if (ex.cur != null) { t.cur = Math.min(5, ex.cur); got.push("지금 " + grLabel(t.cur, P)); } if (ex.tgt != null) { t.tgt = Math.min(ex.tgt, t.cur || 5); got.push("목표 " + grLabel(t.tgt, P)); } }
      else { P._pend = { cur: ex.cur, tgt: ex.tgt }; got.push((ex.cur ? "지금 " + ex.cur + "등급" : "") + (ex.tgt ? " 목표 " + ex.tgt + "등급" : "")); }
    }
    if (ex.weak && P.subj && WEAK[P.subj]) { var ok = ex.weak.filter(function (w) { return WEAK[P.subj].some(function (x) { return x[0] === w; }); })[0]; if (ok) { S(P).weak = ok; got.push(WEAK[P.subj].filter(function (x) { return x[0] === ok; })[0][1]); } }
    if (ex.goal && P.subj && P.subj !== "탐구") { var gl = goals(P).map(function (x) { return x[0]; }); var gv = gl.indexOf(ex.goal) >= 0 ? ex.goal : (ex.goal === "both" && gl.indexOf("naesin") >= 0 ? "both" : null); if (gv) { S(P).goal = gv; got.push(goals(P).filter(function (x) { return x[0] === gv; })[0][1] || gv); } }
    if (ex.m != null) { var mm = ex.m === "now" ? C().CUR_M : ex.m; if (C().months().indexOf(mm) >= 0) { P.m = mm; C().setMonth(mm); delete P.sc; got.push(C().monName(mm) + "부터"); } }
    if (ex.area && ex.area !== P.area && !(ex.sc && cur && cur.id !== "area")) { P.area = ex.area; got.push(ex.area); }
    if (ex.sc) { P.sc = ex.sc; got.push(ex.sc); }
    if (ex.d) { P.d = ex.d; got.push(ex.d.join("·") + "요일"); }
    if (ex.tb) { P.tb = ex.tb; got.push(ex.tb.map(function (x) { return { am: "낮", pm: "저녁", nt: "밤" }[x]; }).join("·")); }
    return got;
  }

  function config() {
    return {
      key: "classpick", title: "아이엔", sub: "클래스픽 · 목표에 맞는 수업 찾기",
      hint: "몇 등급 올리고 싶어요? 맞는 수업 골라 드릴게요",
      principle: "지금 성적이랑 목표를 보고 수업을 골라요",
      greet: function () { return "안녕하세요, 저는 <b>아이엔</b>이에요. 목표에 맞는 수업을 대신 찾아 드릴게요. 버튼만 눌러도 되고, <b>“고1 수학 3등급인데 2등급 가고 싶어요”</b>처럼 한 번에 써도 알아들어요."; },
      recall: function (P) { var t = S(P); return "<b>" + E([gradeWord(P.g, P.m), P.subj, t.cur ? grLabel(t.cur, P) + (t.tgt && t.tgt < t.cur ? " → " + grLabel(t.tgt, P) : "") : "", P.m ? C().monName(+P.m) + "부터" : "", P.area].filter(Boolean).join(" · ")) + "</b>"; },
      inputHint: "직접 써도 돼요 (예: 해운대고 2학년, 주말만)",
      doneHint: "더 궁금한 걸 써 주세요 (예: 영어도 봐 줘, 토요일 빼고)",
      slots: slots, finish: finish, onAct: onAct, absorb: absorb,
      nluCtx: function (P) { return { schools: P.g ? schools(P) : [] }; },
      keep: function (P) { return {}; },
      onText: function (text, ex, P, api) { return false; }
    };
  }

  /* ───────── 붙이기 ───────── */
  var floating = null;
  function ensureFloating() {
    if (floating || !window.INAgent || !window.CP) return;
    floating = INAgent.create(config()).mount();
    document.addEventListener("click", function (e) {
      var t = e.target.closest(".in-panel [data-course]"); if (t && floating.isOpen()) floating.close();
    }, true);
  }
  function view() { return '<div class="wrap in-page"><div class="in-page-h"><a class="back" href="#/">← 처음으로</a></div><div id="in-here"></div></div>'; }
  function mount() {
    var el = document.getElementById("in-here"); if (!el || !window.INAgent) return;
    INAgent.create(config()).mount(el);
  }
  /* 첫 화면 위 절반 — 들어오자마자 아이엔이 질문부터 (항상 켜져 있음) */
  function mountTop(el) {
    if (!el || !window.INAgent || el.firstChild) return;
    INAgent.create(config()).mount(el);
  }
  function route(sub) { document.body.classList.toggle("in-hide-orb", sub === "find" || sub === "admin" || sub === "register" || sub === "gate"); }
  window.CPF = { view: view, mount: mount, mountTop: mountTop, ensureFloating: ensureFloating, route: route, _score: score, _recommend: recommend };
})();
