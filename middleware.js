/* 클래스픽 전체(/api 제외) 비공개 잠금.
 * - 열쇠: Vercel 환경변수 PREVIEW_KEY. 없으면 KEY_HASH(열쇠의 SHA-256 — 열쇠 자체는 코드에 없다)로 연다.
 * - 대표 한 사람만: https://classpick.vercel.app/?preview=<PREVIEW_KEY> 를 한 번 열면 30일 쿠키가 생긴다.
 *   도메인이 바뀌면 그 도메인에서 한 번 더 열어야 한다.
 * - ?preview=off 로 쿠키를 지운다.
 * - 오픈할 때: 이 파일을 지우거나 config.matcher 를 비우고 배포. */
export const config = {
  matcher: ["/((?!api/).*)"],
};

const COOKIE = "classpick_preview";
const KEY_HASH = "af54fef4679021577da547ce71a932da630663f3ad54c52bdd33a88489017fa3";
const MAX_AGE = 60 * 60 * 24 * 30;

async function sha(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function cookieOf(req, name) {
  const all = req.headers.get("cookie") || "";
  const hit = all.split(/;\s*/).find((p) => p.startsWith(name + "="));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : "";
}

const LOCKED = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>준비 중 — 클래스픽</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;color:#1d1d1f;background:#fff}main{text-align:center;padding:24px}img{width:96px;height:auto}h1{font-size:26px;letter-spacing:-.02em;margin:28px 0 8px}p{color:#6e6e73;margin:0 0 24px;line-height:1.6}a{display:inline-block;padding:12px 22px;border-radius:999px;background:#1d1d1f;color:#fff;text-decoration:none;font-weight:600}</style></head>
<body><main><div style="font-size:30px;font-weight:800;letter-spacing:-.03em">ClassPick</div><h1>오픈 준비 중입니다</h1><p>클래스픽은 곧 문을 엽니다.</p><a href="https://kyin.co.kr/">교육인 메인으로</a></main></body></html>`;

export default async function middleware(request) {
  const url = new URL(request.url);

  const key = process.env.PREVIEW_KEY || "";
  const ask = url.searchParams.get("preview");
  const want = key ? await sha("classpick:" + key) : KEY_HASH;

  if (ask !== null) {
    url.searchParams.delete("preview");
    const back = url.pathname + (url.search || "") + url.hash;
    if (ask === "off") {
      return new Response(null, { status: 302, headers: { Location: back, "Set-Cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`, "Cache-Control": "no-store" } });
    }
    if (want && (await sha("classpick:" + ask)) === want) {
      return new Response(null, { status: 302, headers: { Location: back, "Set-Cookie": `${COOKIE}=${want}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`, "Cache-Control": "no-store" } });
    }
  }

  if (want && cookieOf(request, COOKIE) === want) return; // 통과 → 원래 파일

  return new Response(LOCKED, {
    status: 404,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}
