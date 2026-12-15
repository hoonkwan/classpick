/* 아이엔 (IN) — 교육인 공통 대화형 도우미
 *
 *  대원칙: 이용자의 성적 향상. 아이엔은 「지금 성적 → 목표 → 점수가 새는 곳」을 먼저 묻고,
 *  그 차이를 메우는 순서로 추천한다. 이용자가 할 일은 최대한 줄이고, 아이엔이 대신 고른다.
 *   - 한 번에 질문 하나, 답은 버튼으로 (직접 써도 알아듣는다: "고1 수학 3등급인데 2등급 목표")
 *   - 한 문장에 여러 답이 들어 있으면 한꺼번에 채우고 남은 것만 묻는다
 *   - 이미 답한 건 다시 묻지 않는다 (같은 사이트 안에서는 다음 방문에도 기억)
 *   - 내 답을 누르면 그 답만 고칠 수 있다
 *   - 모르는 건 지어내지 않는다: 수업·교재가 없으면 없다고 말한다
 *
 *  사이트마다 INAgent.create({...}) 로 질문(slots)과 추천(finish)을 넘긴다.
 *  모든 답은 이 브라우저 localStorage 에만 저장된다.
 *
 *  사용:
 *    var a = INAgent.create({ key, title, sub, hint, slots, finish, absorb, onAct, theme });
 *    a.mount();            // 화면 오른쪽 아래 아이엔 + 대화창
 *    a.mount(el);          // el 안에 대화창을 바로 펼침 (전용 페이지)
 */
(function () {
  "use strict";
  var DAYS = ["월", "화", "수", "목", "금", "토", "일"];
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lget(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }

  /* ───────── 아이엔 얼굴 (kyin 아이엔과 같은 따뜻한 구슬) ───────── */
  function avatar(size, greet) {
    size = size || 56;
    return '<span class="inavatar' + (greet ? ' inavatar--greeting' : '') + '" style="width:' + size + 'px;height:' + Math.round(size * 1.16) + 'px" aria-hidden="true">'
      + '<span class="inavatar-shadow"></span>'
      + '<span class="inavatar-leg inavatar-leg--left"><i></i></span><span class="inavatar-leg inavatar-leg--right"><i></i></span>'
      + '<span class="inavatar-arm inavatar-arm--left"><i></i></span><span class="inavatar-arm inavatar-arm--right"><i></i></span>'
      + '<span class="inavatar-body"><span class="inavatar-shine"></span><span class="inavatar-face"><span class="inavatar-eyes"><i></i><i></i></span>'
      + '<span class="inavatar-cheek inavatar-cheek--left"></span><span class="inavatar-cheek inavatar-cheek--right"></span><span class="inavatar-smile"></span></span></span></span>';
  }

  /* ───────── 말 알아듣기 — 한 문장에서 학년·과목·등급·목표·요일·약점을 한꺼번에 꺼낸다 ───────── */
  var SUBJ_WORDS = [
    ["국어", /국어|문학|비문학|독서|화작|화법|작문|언매|언어와\s*매체|문법\s*국어/],
    ["영어", /영어|영단어|영문법|영독해|english/i],
    ["수학", /수학|미적|확통|확률과\s*통계|기하|공통\s*수학|공수|대수|수1|수2|수\s*[ⅠⅡ]/],
    ["탐구", /과학|사회|탐구|물리|화학|생명|생물|지구\s*과학|지구과|한국사|사탐|과탐|통합\s*과학|통합\s*사회/]
  ];
  var WEAK_WORDS = [
    ["concept", /개념|기초|기본기|공식/],
    ["time", /시간\s*(이|이\s*)?부족|시간\s*모자|속도|시간\s*안에|못\s*풀고\s*끝/],
    ["mistake", /실수|계산\s*실수|검토/],
    ["hard", /킬러|준킬러|고난도|어려운\s*문제|마지막\s*문제|상위\s*문항|1등급\s*문항/],
    ["essay", /서술형|논술형/],
    ["vocab", /단어|어휘|보카|voca/i],
    ["grammar", /어법|문법/],
    ["reading", /비문학|독서|독해|지문|빈칸|순서|삽입/],
    ["lit", /문학|고전\s*시가|현대시|소설/]
  ];
  function nlu(text, ctx) {
    var s = String(text || "").replace(/\s+/g, " ").trim(), o = {};
    if (!s) return o;
    ctx = ctx || {};
    /* 학년 (지금 학년 기준) */
    var m;
    if (/재수|삼수|반수|n\s*수|N\s*수|엔수/.test(s)) o.g = "N수";
    else if ((m = s.match(/예비\s*고\s*([1-3])/))) o.g = { "1": "중3", "2": "고1", "3": "고2" }[m[1]];
    else if ((m = s.match(/(중|고)(?:등학교|학교)?\s*([1-3])\s*(?:학년)?(?!\d)/))) o.g = m[1] + m[2];
    else if (/고삼/.test(s)) o.g = "고3";
    if (o.g === "고3" && ctx.g3AsN) o.g = "N수";
    /* 과목 */
    var subs = [];
    SUBJ_WORDS.forEach(function (x) { var i = s.search(x[1]); if (i >= 0) subs.push([i, x[0]]); });
    subs.sort(function (a, b) { return a[0] - b[0]; });
    if (subs.length) o.subj = uniq(subs.map(function (x) { return x[1]; }));
    /* 등급 — 「목표/까지/으로」가 붙은 쪽이 목표, 나머지는 지금. 표시가 없으면 큰 숫자가 지금 */
    var re = /([1-9])\s*등급/g, found = [];
    while ((m = re.exec(s))) {
      var before = s.slice(Math.max(0, m.index - 8), m.index), after = s.slice(m.index + m[0].length, m.index + m[0].length + 6);
      var tgt = /목표|원해|가고|올리|받고/.test(before) || /까지|으로|목표|이\s*목표|받고\s*싶|가고\s*싶|만들/.test(after);
      var cur = /지금|현재|요즘|최근|모의|평소|나와|받았|이번/.test(before) || /이에요|예요|이야|나와|정도|입니다|인데|이고|받았/.test(after);
      found.push({ n: +m[1], tgt: tgt && !cur, cur: cur && !tgt });
    }
    if (found.length === 1) { if (found[0].tgt) o.tgt = found[0].n; else o.cur = found[0].n; }
    else if (found.length > 1) {
      var t = found.filter(function (x) { return x.tgt; })[0], c = found.filter(function (x) { return x.cur; })[0];
      if (t) o.tgt = t.n; if (c) o.cur = c.n;
      var ns = found.map(function (x) { return x.n; });
      if (o.cur == null && o.tgt == null) { o.cur = Math.max.apply(null, ns); o.tgt = Math.min.apply(null, ns); }
      else if (o.cur == null) o.cur = Math.max.apply(null, ns.filter(function (n) { return n !== o.tgt; }).concat([o.tgt]));
      else if (o.tgt == null) o.tgt = Math.min.apply(null, ns.filter(function (n) { return n !== o.cur; }).concat([o.cur]));
      if (o.tgt === o.cur) delete o.tgt;
    }
    if ((m = s.match(/(\d{2,3})\s*점/))) o.score = +m[1];
    if (/(백|100)\s*점|만점/.test(s)) o.tgt = 1;
    /* 시험 목표 */
    if (/내신|학교\s*시험|중간|기말|서술형/.test(s)) o.goal = "naesin";
    if (/수능|모의|모고|정시|학평|평가원/.test(s)) o.goal = o.goal ? "both" : "suneung";
    if (/선행|미리|예습|다음\s*학년/.test(s)) o.goal = "ahead";
    if (/기초부터|처음부터\s*다시|노베|기본부터/.test(s)) o.goal = "basic";
    /* 약점 */
    var weak = [];
    WEAK_WORDS.forEach(function (x) { if (x[1].test(s)) weak.push(x[0]); });
    if (weak.indexOf("lit") >= 0 && /비문학/.test(s) && !/(^|[^비])문학/.test(s)) weak.splice(weak.indexOf("lit"), 1);
    if (weak.length) o.weak = weak;
    /* 동네 */
    if (/센텀|해운대|재송|우동|좌동|반여/.test(s)) o.area = "센텀";
    else if (/사직|동래|온천|명륜|미남/.test(s)) o.area = "사직";
    /* 언제부터 */
    if (/지금\s*바로|당장|이번\s*달|바로/.test(s)) o.m = "now";
    if (/겨울\s*방학|방학/.test(s)) o.m = 1;
    if ((m = s.match(/(1[0-2]|[1-9])\s*월\s*(부터|에|달)/))) o.m = +m[1];
    if (/신학기|새\s*학기/.test(s)) o.m = 3;
    /* 요일 */
    var days = [];
    var NOT = "\\s*(?:은|는)?\\s*(?:빼고|제외|말고|안\\s*돼|안\\s*되|불가|어려)";
    var noWeekday = new RegExp("평일" + NOT).test(s), noWeekend = new RegExp("주말" + NOT).test(s);
    if (noWeekday) days.push("토", "일"); else if (/주말/.test(s) && !noWeekend) days.push("토", "일");
    if (noWeekend) days.push("월", "화", "수", "목", "금"); else if (/평일/.test(s) && !noWeekday) days.push("월", "화", "수", "목", "금");
    var dre = /([월화수목금토일]{1,7})\s*(?:요일|만|에만|이랑|하고|,|·|\s*가능|\s*돼|\s*되)/g;
    while ((m = dre.exec(s.replace(/평일|주말/g, "  ")))) m[1].split("").forEach(function (d) { days.push(d); });
    var s2 = s.replace(/평일|주말/g, " ");
    if ((m = s2.match(/([월화수목금토일]+)\s*(?:요일)?\s*(?:은|는)?\s*(?:빼고|제외|말고|안\s*돼|안\s*되|불가)/))) {
      var no = m[1].split(""); days = days.filter(function (d) { return no.indexOf(d) < 0; }); if (!days.length) days = DAYS.filter(function (d) { return no.indexOf(d) < 0; });
    }
    if (days.length) o.d = uniq(days).sort(function (a, b) { return DAYS.indexOf(a) - DAYS.indexOf(b); });
    if (/상관\s*없|아무\s*때|언제든/.test(s)) o.any = true;
    /* 시간대 */
    var tb = [];
    if (/오전|아침|낮|점심/.test(s)) tb.push("am");
    if (/저녁|방과\s*후|학교\s*끝나고|하교/.test(s)) tb.push("pm");
    if (/밤|늦게|야간|10시|11시/.test(s)) tb.push("nt");
    if (tb.length) o.tb = tb;
    /* 학교 (사이트가 아는 학교 이름만) */
    (ctx.schools || []).forEach(function (sc) {
      var short = sc.replace(/등학교$|학교$/, "");
      if (s.indexOf(short) >= 0 || s.indexOf(sc) >= 0) o.sc = sc;
    });
    /* 남은 기간 (고3) */
    if ((m = s.match(/(\d{1,2})\s*(개월|달)/))) o.left = +m[1];
    return o;
  }

  /* ───────── 대화 엔진 ───────── */
  function create(cfg) {
    var KEY = "kyin:in:" + cfg.key + ":v1";
    var A = { cfg: cfg, P: lget(KEY, {}) || {}, mounted: false };
    var root = null, logEl = null, dockEl = null, inputEl = null, open = false, inline = false;
    var queue = Promise.resolve(), cur = null, editing = null, finished = false;

    function save() { lset(KEY, A.P); }
    function slotVal(s) { return s.get ? s.get(A.P) : A.P[s.id]; }
    function setSlot(s, v) { if (s.set) s.set(A.P, v); else A.P[s.id] = v; if (s.after) s.after(A.P, v); save(); }
    function clearSlot(s) { if (s.clear) s.clear(A.P); else delete A.P[s.id]; save(); }
    function slots() { return cfg.slots.filter(function (s) { return !s.skip || !s.skip(A.P); }); }
    function nextSlot() { var ss = slots(); for (var i = 0; i < ss.length; i++) if (slotVal(ss[i]) == null) return ss[i]; return null; }
    function byId(id) { return cfg.slots.filter(function (s) { return s.id === id; })[0]; }
    function txt(v, s) { return typeof v === "function" ? v(A.P, s) : v; }

    /* 말풍선 */
    function bubble(who, html, extra) {
      var d = document.createElement("div");
      d.className = "in-msg in-" + who + (extra && extra.cls ? " " + extra.cls : "");
      if (who === "in") d.innerHTML = '<div class="in-say">' + html + '</div>';
      else {
        d.innerHTML = (extra && extra.slot ? '<button type="button" class="in-mine" data-in-edit="' + esc(extra.slot) + '" title="이 답 고치기">' + html + '<i aria-hidden="true">고치기</i></button>' : '<div class="in-mine">' + html + '</div>');
      }
      logEl.appendChild(d);
      return d;
    }
    function scrollEnd() { var sc = root.querySelector(".in-log-wrap"); if (sc) sc.scrollTop = sc.scrollHeight; }
    function say(html, opt) {
      queue = queue.then(function () {
        return new Promise(function (ok) {
          var t = document.createElement("div"); t.className = "in-msg in-in in-typing"; t.innerHTML = '<div class="in-say"><i></i><i></i><i></i></div>';
          logEl.appendChild(t); scrollEnd();
          var wait = REDUCED || (opt && opt.now) ? 0 : Math.min(650, 220 + String(html).replace(/<[^>]+>/g, "").length * 6);
          setTimeout(function () { t.remove(); bubble("in", html, opt); scrollEnd(); ok(); }, wait);
        });
      });
      return queue;
    }
    function dock(html) { queue = queue.then(function () { dockEl.innerHTML = html || ""; scrollEnd(); var f = dockEl.querySelector("button"); if (f && open && !matchMedia("(hover:none)").matches) try { f.focus({ preventScroll: true }); } catch (e) {} }); return queue; }
    function chipsHTML(list, multi, sel) {
      return '<div class="in-chips' + (multi ? ' multi' : '') + '">' + list.map(function (c) {
        var on = multi && sel && sel.indexOf(c[0]) >= 0;
        return '<button type="button" class="in-chip' + (c[3] ? ' ' + c[3] : '') + '" data-in-' + (multi ? 'tog' : 'pick') + '="' + esc(c[0]) + '"' + (multi ? ' aria-pressed="' + on + '"' : '') + '><b>' + esc(c[1]) + '</b>' + (c[2] ? '<span>' + esc(c[2]) + '</span>' : '') + '</button>';
      }).join("") + '</div>' + (multi ? '<div class="in-next"><button type="button" class="in-go" data-in-multi>' + (sel && sel.length ? sel.length + "개 골랐어요 · 다음" : "상관없어요 · 다음") + '</button></div>' : '');
    }

    /* 질문 하나 */
    function ask(s, again) {
      cur = s; finished = false;
      var q = txt(s.ask, s), opts = txt(s.chips, s) || [];
      if (again) q = "다시 골라 주세요. " + q;
      say(q + (s.note ? '<small>' + esc(txt(s.note, s)) + '</small>' : ''));
      var sel = s.multi ? (slotVal(s) || []).slice() : null;
      A.tmp = sel;
      dock(chipsHTML(opts, s.multi, sel));
      if (inputEl) inputEl.placeholder = txt(s.hint, s) || cfg.inputHint || "직접 써도 돼요";
    }
    function step() {
      var s = nextSlot();
      if (s) return ask(s);
      cur = null; finished = true; dock("");
      if (inputEl) inputEl.placeholder = cfg.doneHint || "더 궁금한 걸 써 주세요 (예: 영어도 봐 줘)";
      queue = queue.then(function () { return cfg.finish(A.P, api); });
    }
    function labelOf(s, v) {
      if (s.label) return s.label(v, A.P);
      var opts = txt(s.chips, s) || [];
      if (Array.isArray(v)) return v.length ? v.map(function (x) { var o = opts.filter(function (c) { return c[0] === x; })[0]; return o ? o[1] : x; }).join(", ") : "상관없어요";
      var o = opts.filter(function (c) { return c[0] === v; })[0];
      return o ? o[1] : String(v);
    }
    function answer(s, v, fromText) {
      setSlot(s, v);
      if (!fromText) bubble("me", esc(labelOf(s, v)), { slot: s.id });
      dock("");
      var ack = s.ack ? s.ack(v, A.P) : "";
      if (ack) say(ack);
      if (editing && editing === s.id) editing = null;
      step();
    }

    /* 직접 쓴 말 */
    function heard(text) {
      bubble("me", esc(text)); scrollEnd();
      var ex = nlu(text, cfg.nluCtx ? cfg.nluCtx(A.P) : {});
      var before = JSON.stringify(A.P);
      var got = cfg.absorb ? cfg.absorb(ex, A.P, cur, text, api) : [];
      if (got === "handled") { save(); return; }
      got = got || [];
      /* 지금 묻는 질문에 대한 자유 답 (예: 학교 이름) */
      if (cur && slotVal(cur) == null && cur.parse) { var v = cur.parse(text, A.P, ex); if (v != null) { setSlot(cur, v); got.push(labelOf(cur, v)); } }
      if (cur && cur.multi && slotVal(cur) == null && ex.any) { setSlot(cur, []); got.push("요일·시간 상관없음"); }
      save();
      if (got.length && JSON.stringify(A.P) !== before) {
        dock("");
        say("좋아요. <b>" + esc(uniq(got).join(" · ")) + "</b>(으)로 이해했어요.");
        return step();
      }
      if (finished && cfg.onText && cfg.onText(text, ex, A.P, api)) return;
      say(cfg.confused || "제가 정확히 알아듣지 못했어요. 아래에서 골라 주시면 바로 이어갈게요.");
      if (cur) dock(chipsHTML(txt(cur.chips, cur) || [], cur.multi, A.tmp)); else if (finished) step();
    }

    /* 시작 */
    function start(fresh) {
      logEl.innerHTML = ""; dockEl.innerHTML = ""; queue = Promise.resolve(); cur = null; finished = false;
      var hadAny = Object.keys(A.P).length > 0;
      if (fresh) { A.P = cfg.keep ? cfg.keep(A.P) : {}; save(); hadAny = false; }
      say(txt(cfg.greet, null), { now: true });
      if (hadAny && !nextSlot()) {
        say("지난번에 말씀해 주신 조건을 기억하고 있어요. " + (cfg.recall ? cfg.recall(A.P) : ""));
        dock('<div class="in-chips"><button type="button" class="in-chip primary" data-in-act="resume"><b>그 조건으로 바로 보기</b></button><button type="button" class="in-chip" data-in-act="restart"><b>처음부터 다시</b></button></div>');
        return;
      }
      if (hadAny) say("지난번 이야기에서 이어갈게요.");
      step();
    }

    /* 화면 */
    function shellHTML() {
      return '<div class="in-head">' + avatar(44, true) + '<div class="in-head-t"><b>' + esc(cfg.title || "아이엔") + '</b><span>' + esc(cfg.sub || "") + '</span></div>'
        + '<button type="button" class="in-icon" data-in-act="restart" title="처음부터">↺</button>'
        + (inline ? '' : '<button type="button" class="in-icon" data-in-close title="닫기" aria-label="아이엔 닫기">✕</button>') + '</div>'
        + '<div class="in-log-wrap"><div class="in-principle">' + esc(cfg.principle || "지금 성적이랑 목표를 보고 골라 드려요") + '</div><div class="in-log" role="log" aria-live="polite"></div><div class="in-dock"></div></div>'
        + '<form class="in-input" autocomplete="off"><input type="text" aria-label="아이엔에게 직접 쓰기" placeholder="직접 써도 돼요"><button type="submit" aria-label="보내기">↑</button></form>'
        + '<p class="in-priv">답은 이 기기에만 저장돼요.</p>';
    }
    function bind() {
      logEl = root.querySelector(".in-log"); dockEl = root.querySelector(".in-dock"); inputEl = root.querySelector(".in-input input");
      root.querySelector(".in-input").addEventListener("submit", function (e) { e.preventDefault(); var v = inputEl.value.trim(); if (!v) return; inputEl.value = ""; heard(v); });
      root.addEventListener("click", function (e) {
        var t = e.target.closest("[data-in-pick],[data-in-tog],[data-in-multi],[data-in-act],[data-in-edit],[data-in-close]");
        if (!t || !root.contains(t)) return;
        if (t.hasAttribute("data-in-close")) return api.close();
        if (t.hasAttribute("data-in-pick") && cur) return answer(cur, cur.num ? +t.getAttribute("data-in-pick") : t.getAttribute("data-in-pick"));
        if (t.hasAttribute("data-in-tog") && cur) {
          var x = t.getAttribute("data-in-tog"), arr = A.tmp || (A.tmp = []), i = arr.indexOf(x);
          if (i >= 0) arr.splice(i, 1); else arr.push(x);
          t.setAttribute("aria-pressed", i < 0);
          var g = dockEl.querySelector("[data-in-multi]"); if (g) g.textContent = arr.length ? arr.length + "개 골랐어요 · 다음" : "상관없어요 · 다음";
          return;
        }
        if (t.hasAttribute("data-in-multi") && cur) { var opts = txt(cur.chips, cur).map(function (c) { return c[0]; }); var sel = (A.tmp || []).slice().sort(function (a, b) { return opts.indexOf(a) - opts.indexOf(b); }); return answer(cur, sel); }
        if (t.hasAttribute("data-in-edit")) {
          var s = byId(t.getAttribute("data-in-edit")); if (!s) return;
          editing = s.id; clearSlot(s); dock(""); ask(s, true); return;
        }
        var a = t.getAttribute("data-in-act");
        if (a === "restart") return start(true);
        if (a === "resume") { dock(""); return step(); }
        if (cfg.onAct) { dock(""); cfg.onAct(a, A.P, api, t); }
      });
      root.addEventListener("keydown", function (e) { if (e.key === "Escape" && !inline) api.close(); });
    }
    var launcher = null;
    function mount(el) {
      if (A.mounted) return api;
      A.mounted = true;
      if (el) {
        inline = true; root = document.createElement("section"); root.className = "in-agent in-inline" + (cfg.theme ? " in-t-" + cfg.theme : "");
        root.setAttribute("aria-label", (cfg.title || "아이엔") + " 대화"); root.innerHTML = shellHTML(); el.appendChild(root); bind(); open = true; start(false);
        return api;
      }
      launcher = document.createElement("div"); launcher.className = "in-launch" + (cfg.theme ? " in-t-" + cfg.theme : "");
      var seen = lget("kyin:in:hint:" + cfg.key, 0);
      launcher.innerHTML = '<button type="button" class="in-orb" aria-label="' + esc(cfg.title || "아이엔") + '에게 물어보기">' + avatar(58, !seen) + '</button>';
      document.body.appendChild(launcher);
      /* 12-14 대표 지시로 저절로 뜨는 말풍선은 끔 (cfg.hintPopup: true 일 때만) */
      if (!seen && cfg.hintPopup) {
        setTimeout(function () {
          if (open || lget("kyin:in:hint:" + cfg.key, 0) || (window.innerWidth && window.innerWidth <= 640)) return;
          if (!launcher || launcher.querySelector(".in-hint")) return;
          var hb = document.createElement("button");
          hb.type = "button"; hb.className = "in-hint";
          hb.innerHTML = esc(cfg.hint || "성적 올릴 길, 같이 찾아볼까요?") + '<i data-in-hint-x aria-label="닫기">✕</i>';
          launcher.appendChild(hb);
          setTimeout(function () { if (!open && hb && hb.parentNode) hb.remove(); }, 15000);
        }, 20000);
      }
      launcher.addEventListener("click", function (e) {
        if (e.target.closest("[data-in-hint-x]")) { e.stopPropagation(); lset("kyin:in:hint:" + cfg.key, 1); var h = launcher.querySelector(".in-hint"); if (h) h.remove(); return; }
        api.open();
      });
      root = document.createElement("section"); root.className = "in-agent in-panel" + (cfg.theme ? " in-t-" + cfg.theme : "");
      root.setAttribute("role", "dialog"); root.setAttribute("aria-label", (cfg.title || "아이엔") + " 대화"); root.hidden = true;
      root.innerHTML = shellHTML(); document.body.appendChild(root); bind();
      return api;
    }
    var started = false;
    var api = {
      P: function () { return A.P; }, save: save, say: say, dock: dock, step: step, start: start, nlu: nlu, avatar: avatar, esc: esc,
      chips: function (list) { return dock('<div class="in-chips">' + list.map(function (c) { return '<button type="button" class="in-chip' + (c.primary ? ' primary' : '') + '" data-in-act="' + esc(c.act) + '"' + (c.val != null ? ' data-val="' + esc(c.val) + '"' : '') + '><b>' + esc(c.label) + '</b>' + (c.sub ? '<span>' + esc(c.sub) + '</span>' : '') + '</button>'; }).join("") + '</div>'); },
      ask: function (id) { var s = byId(id); if (s) { clearSlot(s); ask(s); } },
      set: function (id, v) { var s = byId(id); if (s) setSlot(s, v); },
      clear: function (id) { var s = byId(id); if (s) clearSlot(s); },
      open: function (prefill) {
        if (inline) return;
        open = true; root.hidden = false; document.documentElement.classList.add("in-open");
        lset("kyin:in:hint:" + cfg.key, 1); var h = launcher && launcher.querySelector(".in-hint"); if (h) h.remove();
        if (launcher) launcher.classList.add("off");
        if (!started) { started = true; start(false); }
        if (prefill) heard(prefill);
        setTimeout(function () { scrollEnd(); if (!matchMedia("(hover:none)").matches) inputEl.focus(); }, 30);
      },
      close: function () { if (inline) return; open = false; root.hidden = true; document.documentElement.classList.remove("in-open"); if (launcher) { launcher.classList.remove("off"); var o = launcher.querySelector(".in-orb"); if (o) o.focus(); } },
      isOpen: function () { return open; },
      heard: function (t) { heard(t); }
    };
    A.api = api;
    api.mount = mount;
    return api;
  }

  window.INAgent = { create: create, nlu: nlu, avatar: avatar, esc: esc };
})();
