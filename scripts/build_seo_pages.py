# -*- coding: utf-8 -*-
"""클래스픽 검색용 정적 페이지 만들기 (네이버·구글이 자바스크립트 없이 읽는 HTML)

data/busan/<구>.json → busan/index.html, busan/<구영문>/index.html, busan/<구영문>/<과목>/index.html
+ sitemap.xml · robots.txt

원칙
- 자료는 교육청(NEIS) 학원·교습소 신고 자료 그대로. 순위·추천·광고 순서 없음(이름순·권역순).
- 운영사(교육인) 학원도 다른 학원과 똑같이 이름순. 따로 위로 올리지 않는다(표시광고법·플랫폼 자사우대 우려).
- 학원비는 이 페이지에 쓰지 않는다(회당·특강 금액이 섞여 있어 오해 소지). 비교는 explore.html 에서 안내 문구와 함께.

사용: python scripts/build_seo_pages.py  (classpick 폴더에서)
"""
import json, os, html, datetime

BASE = "https://classpick.vercel.app"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "busan")
GU = [("해운대구", "haeundae"), ("동래구", "dongnae"), ("수영구", "suyeong"), ("연제구", "yeonje"), ("부산진구", "busanjin"),
      ("남구", "nam"), ("금정구", "geumjeong"), ("북구", "buk"), ("사하구", "saha"), ("강서구", "gangseo"), ("기장군", "gijang"),
      ("사상구", "sasang"), ("서구", "seo"), ("동구", "dong"), ("영도구", "yeongdo"), ("중구", "jung")]
SUBJ = [("수학", "math", "수학"), ("영어", "english", "영어"), ("국어/논술", "korean", "국어·논술"), ("과학", "science", "과학")]
TODAY = datetime.date.today().isoformat()
E = lambda s: html.escape(str(s if s is not None else ""), quote=True)

CSS = """
.sp{padding:44px 0 64px}.sp-k{margin:0;font-size:13.5px;font-weight:700;color:var(--g)}
.sp h1{margin:8px 0 0;font-size:clamp(28px,3.6vw,40px);line-height:1.2;letter-spacing:-.045em;font-weight:800}
.sp-lead{margin:14px 0 0;max-width:42em;color:var(--ink2);line-height:1.75}
.sp-cta{display:inline-block;margin-top:18px;padding:11px 18px;border-radius:6px;background:var(--g);color:#fff;font-weight:700;text-decoration:none}
.sp-nav{display:flex;flex-wrap:wrap;gap:6px;margin:26px 0 0;padding:16px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.sp-nav a{padding:6px 12px;border:1px solid var(--line2);border-radius:6px;text-decoration:none;font-size:14px;color:var(--ink2)}
.sp-nav a[aria-current=page]{background:var(--ink);border-color:var(--ink);color:#fff;font-weight:700}
.sp h2{margin:36px 0 10px;font-size:20px;letter-spacing:-.03em}
.sp-zone h2 small{font-size:14px;color:var(--sub);font-weight:600;margin-left:6px}
.sp-list{list-style:none;margin:0;padding:0;border-top:1px solid var(--ink)}
.sp-list li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:16px;padding:12px 2px;border-bottom:1px solid var(--line);font-size:14.5px}
.sp-list b{font-size:15.5px;letter-spacing:-.02em}.sp-list span{color:var(--sub);font-size:13px;margin-left:6px}
.sp-list p{margin:0;color:var(--ink2);font-size:13.5px}
.sp-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0 0}
.sp-grid a{display:block;padding:14px;border:1px solid var(--line);border-radius:8px;text-decoration:none}
.sp-grid a b{display:block;font-size:16px}.sp-grid a small{color:var(--sub)}
.sp-src{margin:40px 0 0;padding-top:16px;border-top:1px solid var(--line);font-size:12.5px;color:var(--sub);line-height:1.7}
@media(max-width:720px){.sp-list li{grid-template-columns:1fr;gap:4px}.sp-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
"""

SRC = ('자료 출처: 한국교육학술정보원 나이스 교육정보 개방포털(open.neis.go.kr) 「학원교습소정보」, 부산광역시교육청 신고 자료. '
       '목록 정리 {d}. 휴원·폐원·변경이 늦게 반영될 수 있으니 상담 전 학원에 확인하세요. '
       '클래스픽은 교육인(대표 윤훈관)이 운영하며, 교육인학원도 이 목록에 다른 학원과 같은 기준(이름순)으로 실려 있습니다. '
       '정정·삭제 요청: class-pick@naver.com')


def page(title, desc, path, crumbs, body, gu_name=None):
    url = BASE + path
    ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": BASE + p} for i, (n, p) in enumerate(crumbs)]}
    return f"""<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(title)}</title>
<meta name="description" content="{E(desc)}">
<link rel="canonical" href="{E(url)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="클래스픽">
<meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{E(url)}">
<meta property="og:image" content="{BASE}/assets/og/classpick.png">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='9' fill='%230F766E'/%3E%3Cpath d='M9 11h14M9 16h14M9 21h8' stroke='white' stroke-width='3' stroke-linecap='round'/%3E%3C/svg%3E">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="/css/explore.css">
<style>{CSS}</style>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
</head>
<body>
<header class="xh"><div class="xw xh-in">
<a class="xh-brand" href="/"><b>클래스픽</b></a>
<nav class="xh-nav" aria-label="클래스픽 메뉴"><a href="/">아이엔 수업 찾기</a><a href="/explore.html">부산 학원 찾기</a><a href="/busan/" {'aria-current="page"' if not gu_name else ''}>구별 학원 목록</a></nav>
</div></header>
<main class="xw sp">
{body}
<p class="sp-src">{E(SRC.format(d=TODAY))}</p>
</main>
<footer class="xfoot"><div class="xw">클래스픽 · <a href="/privacy.html">개인정보처리방침</a> · <a href="/terms.html">이용약관</a></div></footer>
</body>
</html>
"""


def li(a):
    meta = " · ".join(x for x in [a.get("z"), a.get("f")] if x)
    return (f'<li><div><b>{E(a["n"])}</b><span>{E(a.get("k", ""))}</span></div>'
            f'<p>{E(meta)}{(" — " + E(a.get("s"))) if a.get("s") else ""}<br>{E(a.get("addr", ""))}</p></li>')


def subj_nav(slug, cur):
    items = [(f"/busan/{slug}/", "전체", cur == "")] + [(f"/busan/{slug}/{s[1]}/", s[2], cur == s[1]) for s in SUBJ]
    return '<nav class="sp-nav" aria-label="과목">' + "".join(
        f'<a href="{h}"{" aria-current=page" if c else ""}>{E(t)}</a>' for h, t, c in items) + "</nav>"


def main():
    idx = json.load(open(os.path.join(DATA, "index.json"), encoding="utf-8"))
    urls = [("/", "1.0"), ("/explore.html", "0.9"), ("/busan/", "0.9")]
    total, cards = 0, []
    for gu, slug in GU:
        rows = json.load(open(os.path.join(DATA, gu + ".json"), encoding="utf-8"))
        rows = [r for r in rows if r.get("n")]
        rows.sort(key=lambda r: r["n"])
        total += len(rows)
        zones = (idx.get(gu) or {}).get("zones") or sorted({r.get("z") for r in rows if r.get("z")})
        nh = sum(1 for r in rows if r.get("k") == "학원"); nt = len(rows) - nh
        counts = {s[1]: sum(1 for r in rows if s[0] in (r.get("f") or "")) for s in SUBJ}
        cards.append((gu, slug, len(rows)))
        # 구 전체: 권역별 이름 목록
        sec = []
        for z in zones + ["기타"]:
            zr = [r for r in rows if (r.get("z") or "기타") == z]
            if not zr: continue
            sec.append(f'<section class="sp-zone"><h2>{E(z)}<small>{len(zr):,}곳</small></h2><ul class="sp-list">' + "".join(li(a) for a in zr) + "</ul></section>")
        title = f"부산 {gu} 학원 {len(rows):,}곳 — 권역별 목록 · 클래스픽"
        desc = f"부산 {gu} 학원 {nh:,}곳과 교습소 {nt:,}곳을 {', '.join(zones[:4])} 등 권역별로 정리했습니다. 수학 {counts['math']:,} · 영어 {counts['english']:,} · 국어 {counts['korean']:,} · 과학 {counts['science']:,}곳. 교육청 신고 자료 기준."
        body = (f'<p class="sp-k">부산 {E(gu)} · 학원과 교습소</p><h1>{E(gu)} 학원 {len(rows):,}곳</h1>'
                f'<p class="sp-lead">교육청에 신고된 {E(gu)} 학원 {nh:,}곳과 교습소 {nt:,}곳을 권역별로 모았습니다. 학원비·정원 비교와 학원 사이 동선은 클래스픽 학원 찾기에서 볼 수 있습니다.</p>'
                f'<a class="sp-cta" href="/explore.html?gu={E(gu)}">{E(gu)} 학원비 비교하기</a>' + subj_nav(slug, "") + "".join(sec))
        out = os.path.join(ROOT, "busan", slug); os.makedirs(out, exist_ok=True)
        open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(page(title, desc, f"/busan/{slug}/", [("부산 학원", "/busan/"), (gu, f"/busan/{slug}/")], body, gu))
        urls.append((f"/busan/{slug}/", "0.8"))
        # 과목별
        for key, sslug, label in SUBJ:
            sr = [r for r in rows if key in (r.get("f") or "")]
            if not sr: continue
            word = "국어·논술" if sslug == "korean" else label
            title = f"부산 {gu} {word}학원 {len(sr):,}곳 — 클래스픽"
            desc = f"부산 {gu} {word} 학원·교습소 {len(sr):,}곳 목록. 권역, 세부 과목, 주소를 교육청 신고 자료 그대로 정리했습니다."
            body = (f'<p class="sp-k">부산 {E(gu)} · {E(word)}</p><h1>{E(gu)} {E(word)}학원 {len(sr):,}곳</h1>'
                    f'<p class="sp-lead">교육청에 신고된 {E(gu)}의 {E(word)} 학원과 교습소입니다. 이름순으로 정리했으며, 학원비 비교와 동선은 학원 찾기에서 볼 수 있습니다.</p>'
                    f'<a class="sp-cta" href="/explore.html?gu={E(gu)}&amp;subj={E(key)}">{E(gu)} {E(word)} 학원비 비교하기</a>' + subj_nav(slug, sslug)
                    + '<ul class="sp-list">' + "".join(li(a) for a in sr) + "</ul>")
            out2 = os.path.join(out, sslug); os.makedirs(out2, exist_ok=True)
            open(os.path.join(out2, "index.html"), "w", encoding="utf-8").write(page(title, desc, f"/busan/{slug}/{sslug}/", [("부산 학원", "/busan/"), (gu, f"/busan/{slug}/"), (word, f"/busan/{slug}/{sslug}/")], body, gu))
            urls.append((f"/busan/{slug}/{sslug}/", "0.7"))
    # 부산 전체
    body = (f'<p class="sp-k">부산 16개 구·군</p><h1>부산 학원 {total:,}곳, 구별로 보기</h1>'
            f'<p class="sp-lead">부산광역시교육청에 신고된 학원과 교습소를 구·군별, 과목별로 정리했습니다. 우리 동네 학원 목록을 고르고, 학원비와 동선은 학원 찾기에서 비교해 보세요.</p>'
            '<a class="sp-cta" href="/explore.html">부산 학원비 비교하기</a><h2>구·군 고르기</h2><div class="sp-grid">'
            + "".join(f'<a href="/busan/{s}/"><b>{E(g)}</b><small>{n:,}곳</small></a>' for g, s, n in cards) + "</div>")
    os.makedirs(os.path.join(ROOT, "busan"), exist_ok=True)
    open(os.path.join(ROOT, "busan", "index.html"), "w", encoding="utf-8").write(
        page(f"부산 학원 {total:,}곳 — 구별·과목별 목록 · 클래스픽", f"부산 16개 구·군 학원·교습소 {total:,}곳을 구별, 수학·영어·국어·과학 과목별로 정리했습니다. 교육청 신고 자료 기준.", "/busan/", [("부산 학원", "/busan/")], body))
    for sub in ("a", "t"):  # 학원·선생님 소개 페이지
        d = os.path.join(ROOT, sub)
        if os.path.isdir(d):
            for n in sorted(os.listdir(d)):
                if os.path.isfile(os.path.join(d, n, "index.html")): urls.append((f"/{sub}/{n}/", "0.7"))
    for p in ("/privacy.html", "/terms.html"): urls.append((p, "0.2"))
    sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(
        f"  <url><loc>{BASE}{p}</loc><lastmod>{TODAY}</lastmod><priority>{pr}</priority></url>\n" for p, pr in urls) + "</urlset>\n"
    open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8").write(sm)
    open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8").write(
        "User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /desk-guide.html\nDisallow: /ad-kit.html\n\nSitemap: " + BASE + "/sitemap.xml\n")
    print("pages", len(urls), "total academies", total)


if __name__ == "__main__":
    main()
