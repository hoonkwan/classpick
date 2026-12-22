// 클래스픽 검색용 정적 페이지 만들기 — 네이버·구글이 자바스크립트 없이 읽는 HTML.
// 사용: node scripts/build_seo_pages.cjs   (classpick 폴더에서. 외부 패키지 없음)
//
// 만드는 것
//   busan/index.html                    부산 구·군 고르기
//   busan/<구>/index.html               구 전체(권역별)
//   busan/<구>/<과목>/index.html         구 × 수학·영어·국어·과학
//   h/<구>/<번호>/index.html             학원·교습소 한 곳마다 한 쪽 (학원 이름으로 검색했을 때 나오도록)
//   sitemap.xml · robots.txt · css/seo.css
//
// 지키는 것 (법·검색 정책)
//   - 자료는 교육청(NEIS) 신고 자료 그대로. 지어낸 평점·후기·순위 없음.
//   - 「공식 페이지 아님 · 제휴 아님」을 모든 학원 쪽에 밝힌다(다른 학원 이름을 쓰는 페이지라 오인 방지).
//   - 010 휴대전화 번호는 싣지 않는다(교습소는 개인 번호인 경우가 많음).
//   - 운영사(교육인) 학원도 다른 학원과 같은 틀. 목록은 이름순.
//   - 정정·삭제 요청 창구를 모든 쪽에.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const BASE = "https://classpick.vercel.app";
const ROOT = path.resolve(__dirname, "..");
const DATA = path.join(ROOT, "data", "busan");
const GU = [["해운대구", "haeundae"], ["동래구", "dongnae"], ["수영구", "suyeong"], ["연제구", "yeonje"], ["부산진구", "busanjin"],
  ["남구", "nam"], ["금정구", "geumjeong"], ["북구", "buk"], ["사하구", "saha"], ["강서구", "gangseo"], ["기장군", "gijang"],
  ["사상구", "sasang"], ["서구", "seo"], ["동구", "dong"], ["영도구", "yeongdo"], ["중구", "jung"]];
const SUBJ = [["수학", "math", "수학"], ["영어", "english", "영어"], ["국어/논술", "korean", "국어·논술"], ["과학", "science", "과학"]];
const TODAY = new Date().toISOString().slice(0, 10);
const MAIL = "class-pick@naver.com";
const E = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const won = (v) => (v >= 10000 ? (Math.round(v / 1000) / 10).toString().replace(/\.0$/, "") + "만" : Number(v).toLocaleString("ko-KR")) + "원";
const LOWFEE = 50000;
const OWN = /교육인\(in\)학원|교육인학원|교육\(in\)학원/i;

const SRC = `자료 출처: 한국교육학술정보원 나이스 교육정보 개방포털 「학원교습소정보」(부산광역시교육청 신고 자료) · 목록 정리 ${TODAY}. 휴원·폐원·변경이 늦게 반영될 수 있어요. 클래스픽은 교육인(대표 윤훈관)이 운영해요.`;

function write(rel, html) {
  const f = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, html);
}

/* 검색어에 맞춘 짧은 지역 이름(12-21): 해운대구 → 해운대, 기장군 → 기장. 사람들이 '해운대 학원'처럼 찾는다. 중구·동구처럼 한 글자는 그대로. */
function short(gu) { return gu.length > 2 ? gu.replace(/[구군]$/, "") : gu; }
function shell({ title, desc, url, crumbs, body, ld, nav = "" }) {
  const bc = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs.map(([n, p], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: BASE + p })) };
  const lds = [bc].concat(ld || []).map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`).join("\n");
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${E(title)}</title>
<meta name="description" content="${E(desc)}">
<link rel="canonical" href="${E(BASE + url)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="클래스픽">
<meta property="og:title" content="${E(title)}"><meta property="og:description" content="${E(desc)}"><meta property="og:url" content="${E(BASE + url)}">
<meta property="og:image" content="${BASE}/assets/og/classpick.png">
<link rel="icon" href="/assets/seo-icon.svg">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="/css/explore.css"><link rel="stylesheet" href="/css/seo.css">
${lds}
</head>
<body>
<header class="xh"><div class="xw xh-in">
<a class="xh-brand" href="/"><b>클래스픽</b></a>
<nav class="xh-nav" aria-label="클래스픽 메뉴"><a href="/">아이엔 수업 찾기</a><a href="/explore.html">부산 학원 찾기</a><a href="/busan/"${nav === "busan" ? ' aria-current="page"' : ""}>구별 학원 목록</a></nav>
</div></header>
<main class="xw sp">
${body}
<p class="sp-src">${E(SRC)} 정정·삭제 요청: <a href="mailto:${MAIL}">${MAIL}</a></p>
</main>
<footer class="xfoot"><div class="xw">클래스픽 · <a href="/privacy.html"><b>개인정보처리방침</b></a> · <a href="/terms.html">이용약관</a></div></footer>
</body>
</html>
`;
}

const CSS = `.sp{padding:40px 0 64px}.sp-k{margin:0;font-size:13.5px;font-weight:700;color:var(--g)}
.sp h1{margin:8px 0 0;font-size:clamp(28px,3.6vw,40px);line-height:1.2;letter-spacing:-.045em;font-weight:800}
.sp-lead{margin:14px 0 0;max-width:42em;color:var(--ink2);line-height:1.75}
.sp-cta{display:inline-block;margin:18px 8px 0 0;padding:11px 18px;border-radius:6px;background:var(--g);color:#fff;font-weight:700;text-decoration:none}
.sp-cta.sub{background:#fff;color:var(--ink);border:1px solid var(--line2)}
.sp-nav{display:flex;flex-wrap:wrap;gap:6px;margin:26px 0 0;padding:16px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.sp-nav a{padding:6px 12px;border:1px solid var(--line2);border-radius:6px;text-decoration:none;font-size:14px;color:var(--ink2)}
.sp-nav a[aria-current=page]{background:var(--ink);border-color:var(--ink);color:#fff;font-weight:700}
.sp h2{margin:36px 0 10px;font-size:20px;letter-spacing:-.03em}.sp h2 small{font-size:14px;color:var(--sub);font-weight:600;margin-left:6px}
.sp-list{list-style:none;margin:0;padding:0;border-top:1px solid var(--ink)}
.sp-list li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:16px;padding:12px 2px;border-bottom:1px solid var(--line);font-size:14.5px}
.sp-list a{text-decoration:none}.sp-list a:hover b{text-decoration:underline}
.sp-list b{font-size:15.5px;letter-spacing:-.02em}.sp-list span{color:var(--sub);font-size:13px;margin-left:6px}
.sp-list p{margin:0;color:var(--ink2);font-size:13.5px}
.sp-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0 0}
.sp-grid a{display:block;padding:14px;border:1px solid var(--line);border-radius:8px;text-decoration:none}
.sp-grid a b{display:block;font-size:16px}.sp-grid a small{color:var(--sub)}
.sp-dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 40px;margin:24px 0 0;max-width:900px}
.sp-dl div{display:grid;grid-template-columns:7.5em minmax(0,1fr);gap:12px;padding:13px 0;border-top:1px solid var(--line)}
.sp-dl dt{color:var(--sub);font-size:14px}.sp-dl dd{margin:0;font-size:15px;font-weight:600;min-width:0;overflow-wrap:anywhere}
.sp-fee{font-variant-numeric:tabular-nums}.sp-fee em{font-style:normal;font-size:12px;font-weight:700;color:#92400E;margin-left:6px}
.sp-note{margin:10px 0 0;font-size:13px;color:var(--sub)}
.sp-mini{list-style:none;margin:0;padding:0;columns:2;gap:24px;font-size:14.5px}.sp-mini li{padding:6px 0;break-inside:avoid}.sp-mini span{color:var(--sub);font-size:12.5px}
.sp-faq details{border-top:1px solid var(--line);padding:12px 0}.sp-faq details:last-child{border-bottom:1px solid var(--line)}.sp-faq summary{cursor:pointer;font-weight:700;font-size:15px}.sp-faq p{margin:8px 0 0;color:var(--ink2);font-size:14.5px;line-height:1.7}
.sp-off{margin:28px 0 0;padding:14px 16px;background:var(--paper);border-radius:8px;font-size:13.5px;color:var(--ink2);line-height:1.7}
.sp-src{margin:40px 0 0;padding-top:16px;border-top:1px solid var(--line);font-size:12.5px;color:var(--sub);line-height:1.7}
@media(max-width:720px){.sp-mini{columns:1}.sp-list li{grid-template-columns:1fr;gap:4px}.sp-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sp-dl{grid-template-columns:1fr}}
`;

const idOf = (a) => crypto.createHash("sha1").update(a.n + "|" + a.addr).digest("hex").slice(0, 8);
const telOk = (t) => t && !/^01[016789]/.test(String(t).replace(/[^0-9]/g, ""));
const josa = (w, a, b) => { const s = (w || "").replace(/[\s\u200B-\u200D\uFEFF.!?)}\]]+$/g, ""); const ch = s.slice(-1), c = ch.charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 ? ((c - 0xAC00) % 28 ? a : b) : (/[013678lmnLMN]/.test(ch) ? a : b); };
const kakao = (a) => "https://map.kakao.com/?q=" + encodeURIComponent(a.addr.replace(/\s*,.*$/, "").replace(/\(.*?\)/g, "").trim() + " " + a.n);

function feeLines(a) {
  const out = [];
  for (const [k, l] of [["e", "초등"], ["m", "중등"], ["h", "고등"]]) {
    const r = a[k]; if (!r || r[0] == null) continue;
    out.push(`${l} ${won(r[0])}${r[1] && r[1] !== r[0] ? " ~ " + won(r[1]) : ""}${r[0] < LOWFEE ? "<em>확인 필요</em>" : ""}`);
  }
  if (!out.length && a.min) out.push(`신고 최저 ${won(a.min)}${a.min < LOWFEE ? "<em>확인 필요</em>" : ""}`);
  return out;
}

function main() {
  const idx = JSON.parse(fs.readFileSync(path.join(DATA, "index.json"), "utf8"));
  write("css/seo.css", CSS);
  write("assets/seo-icon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#0F766E"/><path d="M9 11h14M9 16h14M9 21h8" stroke="white" stroke-width="3" stroke-linecap="round"/></svg>`);
  const urls = [["/", "1.0"], ["/explore.html", "0.9"], ["/busan/", "0.9"]];
  const cards = []; let total = 0, nPages = 0;

  for (const [gu, slug] of GU) {
    const rows = JSON.parse(fs.readFileSync(path.join(DATA, gu + ".json"), "utf8")).filter((r) => r.n && r.addr);
    rows.sort((a, b) => a.n.localeCompare(b.n, "ko"));
    rows.forEach((a) => { a.id = idOf(a); a.url = `/h/${slug}/${a.id}/`; });
    total += rows.length; cards.push([gu, slug, rows.length]);
    const byB = {}; rows.forEach((a) => { if (a.b) (byB[a.b] = byB[a.b] || []).push(a); });
    const zones = (idx[gu] || {}).zones || [...new Set(rows.map((r) => r.z).filter(Boolean))];
    const nh = rows.filter((r) => r.k === "학원").length, nt = rows.length - nh;
    const cnt = Object.fromEntries(SUBJ.map((s) => [s[1], rows.filter((r) => (r.f || "").includes(s[0])).length]));
    const li = (a) => `<li><div><a href="${a.url}"><b>${E(a.n)}</b></a><span>${E(a.k || "")}</span></div><p>${E([a.z, a.f].filter(Boolean).join(" · "))}<br>${E(a.addr)}</p></li>`;
    const mini = (a) => `<li><a href="${a.url}">${E(a.n)}</a> <span>${E(a.f || "")}</span></li>`;
    const subjNav = (cur) => '<nav class="sp-nav" aria-label="과목">' + [[`/busan/${slug}/`, "전체", cur === ""]].concat(SUBJ.map((s) => [`/busan/${slug}/${s[1]}/`, s[2], cur === s[1]]))
      .map(([h, t, c]) => `<a href="${h}"${c ? ' aria-current="page"' : ""}>${E(t)}</a>`).join("") + "</nav>";

    // 구 전체
    const secs = zones.concat(["기타"]).map((z) => {
      const zr = rows.filter((r) => (r.z || "기타") === z); if (!zr.length) return "";
      return `<section><h2>${E(z)}<small>${zr.length.toLocaleString()}곳</small></h2><ul class="sp-list">${zr.map(li).join("")}</ul></section>`;
    }).join("");
    // 자주 묻는 질문 — 이 구 데이터로 계산한 사실만
    const zc = zones.map((z) => [z, rows.filter((r) => r.z === z).length]).filter((x) => x[1]).sort((x, y) => y[1] - x[1]);
    const withFee = rows.filter((r) => r.h && r.h[0] != null && r.h[0] >= LOWFEE).map((r) => r.h[0]).sort((x, y) => x - y);
    const med = withFee.length ? withFee[Math.floor(withFee.length / 2)] : 0;
    const FAQ = [
      [`${gu}에는 학원이 몇 곳 있나요?`, `교육청에 신고된 곳은 학원 ${nh.toLocaleString()}곳, 교습소 ${nt.toLocaleString()}곳으로 모두 ${rows.length.toLocaleString()}곳이에요(목록 정리 ${TODAY}).`],
      [`${gu}에서 학원이 가장 많은 동네는 어디인가요?`, zc.length ? `${zc.slice(0, 3).map(([z, n]) => `${z} ${n.toLocaleString()}곳`).join(", ")} 순이에요.` : ""],
      [`${gu} 수학·영어 학원은 몇 곳인가요?`, `수학 ${cnt.math.toLocaleString()}곳, 영어 ${cnt.english.toLocaleString()}곳, 국어·논술 ${cnt.korean.toLocaleString()}곳, 과학 ${cnt.science.toLocaleString()}곳이에요. 한 학원이 여러 과목을 신고한 경우 과목마다 따로 셌어요.`],
      [`${gu} 고등 학원비는 보통 얼마인가요?`, med ? `교육청에 고등 과정 교습비를 신고한 ${withFee.length.toLocaleString()}곳의 최저 신고액 가운데값은 월 ${won(med)}이에요. 신고액이라 실제 수강료·교재비와 다를 수 있으니 상담 때 확인하세요.` : ""],
    ].filter((x) => x[1]);
    const faqHtml = `<section class="sp-faq"><h2>자주 묻는 질문</h2>${FAQ.map(([q, a], i) => `<details${i === 0 ? " open" : ""}><summary>${E(q)}</summary><p>${E(a)}</p></details>`).join("")}</section>`;
    const faqLd = [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      { "@context": "https://schema.org", "@type": "ItemList", name: `부산 ${gu} 학원`, numberOfItems: rows.length, itemListElement: rows.slice(0, 100).map((r, i) => ({ "@type": "ListItem", position: i + 1, url: BASE + r.url, name: r.n })) }];
    write(`busan/${slug}/index.html`, shell({
      title: `${short(gu)} 학원 ${rows.length.toLocaleString()}곳 — 부산 ${gu} 학원·교습소 권역별 목록 | 클래스픽`,
      desc: `부산 ${gu} 학원 ${nh.toLocaleString()}곳과 교습소 ${nt.toLocaleString()}곳을 ${zones.slice(0, 4).join(", ")} 등 권역별로 정리했어요. 수학 ${cnt.math} · 영어 ${cnt.english} · 국어 ${cnt.korean} · 과학 ${cnt.science}곳. 교육청 신고 자료 기준.`,
      url: `/busan/${slug}/`, crumbs: [["부산 학원", "/busan/"], [gu, `/busan/${slug}/`]], nav: "busan", ld: faqLd,
      body: `<p class="sp-k">부산 ${E(gu)} · 학원과 교습소</p><h1>${E(short(gu))} 학원 ${rows.length.toLocaleString()}곳 — ${E(gu)} 권역별 목록</h1><p class="sp-lead">교육청에 신고된 ${E(gu)} 학원 ${nh.toLocaleString()}곳과 교습소 ${nt.toLocaleString()}곳을 권역별로 모았어요. 이름을 누르면 학원비·정원·같은 건물 학원을 볼 수 있어요.</p><a class="sp-cta" href="/explore.html?gu=${encodeURIComponent(gu)}">${E(gu)} 학원비 비교하기</a>${subjNav("")}${secs}${faqHtml}`,
    }));
    urls.push([`/busan/${slug}/`, "0.8"]); nPages++;

    for (const [key, sslug, word] of SUBJ) {
      const sr = rows.filter((r) => (r.f || "").includes(key)); if (!sr.length) continue;
      write(`busan/${slug}/${sslug}/index.html`, shell({
        title: `${short(gu)} ${word}학원 ${sr.length.toLocaleString()}곳 — 부산 ${gu} ${word} 학원·교습소 | 클래스픽`,
        desc: `부산 ${gu} ${word} 학원·교습소 ${sr.length.toLocaleString()}곳 목록. 권역, 세부 과목, 주소를 교육청 신고 자료 그대로 정리했어요.`,
        url: `/busan/${slug}/${sslug}/`, crumbs: [["부산 학원", "/busan/"], [gu, `/busan/${slug}/`], [word, `/busan/${slug}/${sslug}/`]], nav: "busan",
        body: `<p class="sp-k">부산 ${E(gu)} · ${E(word)}</p><h1>${E(gu)} ${E(word)}학원 ${sr.length.toLocaleString()}곳</h1><p class="sp-lead">교육청에 신고된 ${E(gu)}의 ${E(word)} 학원과 교습소예요. 이름순으로 정리했고, 이름을 누르면 학원비와 같은 건물 학원을 볼 수 있어요.</p><a class="sp-cta" href="/explore.html?gu=${encodeURIComponent(gu)}&amp;subj=${encodeURIComponent(key)}">${E(gu)} ${E(word)} 학원비 비교하기</a>${subjNav(sslug)}<ul class="sp-list">${sr.map(li).join("")}</ul>`,
      }));
      urls.push([`/busan/${slug}/${sslug}/`, "0.7"]); nPages++;
    }

    // 학원 한 곳마다
    for (const a of rows) {
      const fees = feeLines(a);
      const dong = a.d || "";
      const same = (byB[a.b] || []).filter((x) => x !== a).slice(0, 8);
      const first = (a.f || "").split(",")[0].trim();
      const near = rows.filter((x) => x !== a && x.z === a.z && first && (x.f || "").includes(first) && !same.includes(x)).slice(0, 6);
      const kind = a.k || "학원";
      const facts = [["구분", kind], ["분야", a.f], ["세부 과목", a.s], ["지역", [gu, dong, a.z].filter(Boolean).join(" · ")], ["주소", a.addr],
        ["정원", a.cap ? a.cap + "명" : ""], ["설립일", a.est], ["전화", telOk(a.tel) ? `<a href="tel:${E(String(a.tel).replace(/[^0-9]/g, ""))}">${E(a.tel)}</a>` : ""]]
        .filter((x) => x[1]).map(([k, v]) => `<div><dt>${E(k)}</dt><dd>${k === "전화" ? v : E(v)}</dd></div>`).join("");
      const ld = { "@context": "https://schema.org", "@type": "EducationalOrganization", name: a.n,
        address: { "@type": "PostalAddress", streetAddress: a.addr, addressLocality: gu, addressRegion: "부산광역시", addressCountry: "KR" } };
      if (telOk(a.tel)) ld.telephone = a.tel;
      const words = [first || "", kind].join("");
      write(`h/${slug}/${a.id}/index.html`, shell({
        title: `${a.n} — 부산 ${gu}${dong ? " " + dong : ""} ${first ? first + " " : ""}${kind} · 주소·학원비 | 클래스픽`,
        desc: `${a.n}(${kind}) · ${a.addr}.${a.s ? " 과목: " + a.s + "." : ""}${fees.length ? " 교육청 신고 교습비 " + fees[0].replace(/<[^>]+>/g, "") + "." : ""} 같은 건물·같은 권역 ${first || ""} 학원과 학원 사이 동선도 함께 볼 수 있어요.`,
        url: a.url, crumbs: [["부산 학원", "/busan/"], [gu, `/busan/${slug}/`], [a.n, a.url]], ld: [ld],
        body: `<p class="sp-k">부산 ${E(gu)}${dong ? " " + E(dong) : ""}${a.z ? " · " + E(a.z) : ""}</p><h1>${E(a.n)}</h1>
<p class="sp-lead">${E(a.n)}${josa(a.n, "은", "는")} 부산 ${E(gu)}${dong ? " " + E(dong) : ""}에 있는 ${E(a.f || "")} ${E(kind)}${/[가-힣]/.test(kind.slice(-1)) && (kind.slice(-1).charCodeAt(0) - 0xAC00) % 28 ? "이에요" : "예요"}. 아래 정보는 교육청 신고 자료를 그대로 옮긴 것이에요.</p>
<a class="sp-cta" href="/explore.html?gu=${encodeURIComponent(gu)}&amp;q=${encodeURIComponent(a.n)}">학원비 비교 · 동선에 담기</a><a class="sp-cta sub" href="${E(kakao(a))}" target="_blank" rel="noopener nofollow">카카오맵에서 위치 보기</a>
<dl class="sp-dl">${facts}</dl>
${fees.length ? `<h2>교육청 신고 교습비 <small>과정별 인당 월 금액</small></h2><p class="sp-fee">${fees.join("<br>")}</p><p class="sp-note">학원이 교육청에 신고한 과정별 금액이에요. 실제 수강료·교재비와 다를 수 있으니 상담 때 확인하세요. 5만원 미만은 회당·특강 금액일 수 있어 「확인 필요」로 표시했어요.</p>` : ""}
${a.fee ? `<h2>신고 과정</h2><p class="sp-note">${E(a.fee)}</p>` : ""}
${same.length ? `<h2>같은 건물 학원 <small>${E(a.b)}</small></h2><ul class="sp-mini">${same.map(mini).join("")}</ul>` : ""}
${near.length ? `<h2>${E(a.z)} ${E(first)} 학원 더 보기</h2><ul class="sp-mini">${near.map(mini).join("")}</ul>` : ""}
<p><a class="sp-cta sub" href="/busan/${slug}/">${E(gu)} 학원 전체 목록</a></p>
${OWN.test(a.n) ? `<p class="sp-off">이 학원은 클래스픽 운영사(교육인)가 직접 운영하는 학원이에요. 정보는 다른 학원과 똑같이 교육청 신고 자료를 그대로 옮겼어요.</p>` : `<p class="sp-off">이 페이지는 ${E(a.n)}의 공식 페이지가 아니며, 클래스픽과 제휴 관계도 아니에요. 학원 정보가 다르거나 이 페이지를 내리고 싶으시면 <a href="mailto:${MAIL}">${MAIL}</a> 로 학원 이름과 함께 알려 주세요.</p>`}`,
      }));
      urls.push([a.url, "0.6"]); nPages++;
    }
  }

  write("busan/index.html", shell({
    title: `부산 학원 ${total.toLocaleString()}곳 — 구별·과목별 목록 · 클래스픽`,
    desc: `부산 16개 구·군 학원·교습소 ${total.toLocaleString()}곳을 구별, 수학·영어·국어·과학 과목별로 정리했어요. 교육청 신고 자료 기준.`,
    url: "/busan/", crumbs: [["부산 학원", "/busan/"]], nav: "busan",
    body: `<p class="sp-k">부산 16개 구·군</p><h1>부산 학원 ${total.toLocaleString()}곳, 구별로 보기</h1><p class="sp-lead">부산광역시교육청에 신고된 학원과 교습소를 구·군별, 과목별로 정리했어요. 우리 동네 학원 목록을 고르고, 학원비와 동선은 학원 찾기에서 비교해 보세요.</p><a class="sp-cta" href="/explore.html">부산 학원비 비교하기</a><h2>구·군 고르기</h2><div class="sp-grid">${cards.map(([g, s, n]) => `<a href="/busan/${s}/"><b>${E(g)}</b><small>${n.toLocaleString()}곳</small></a>`).join("")}</div>`,
  }));
  nPages++;

  for (const sub of ["a", "t"]) {
    const d = path.join(ROOT, sub); if (!fs.existsSync(d)) continue;
    for (const n of fs.readdirSync(d).sort()) if (fs.existsSync(path.join(d, n, "index.html"))) urls.push([`/${sub}/${n}/`, "0.7"]);
  }
  urls.push(["/privacy.html", "0.2"], ["/terms.html", "0.2"]);
  fs.writeFileSync(path.join(ROOT, "sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + urls.map(([p, pr]) => `  <url><loc>${BASE}${encodeURI(p)}</loc><lastmod>${TODAY}</lastmod><priority>${pr}</priority></url>`).join("\n") + "\n</urlset>\n");
  fs.writeFileSync(path.join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /desk-guide.html\nDisallow: /ad-kit.html\n\nSitemap: ${BASE}/sitemap.xml\n`);
  console.log("pages", nPages, "academies", total, "sitemap urls", urls.length);
}
main();
