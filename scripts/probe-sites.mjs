// 임시 점검용(머지하지 않음): 공개 접근 가능 여부와 robots.txt 만 확인한다
const UA = { 'User-Agent': 'world-brief-tech/1.0 (+https://github.com/hwet-j/world-brief)', 'Accept-Language': 'ko-KR' };
const urls = ['https://www.catch.co.kr/robots.txt', 'https://www.catch.co.kr/', 'https://career.rememberapp.co.kr/robots.txt', 'https://career.rememberapp.co.kr/', 'https://www.linkedin.com/robots.txt'];
for (const u of urls) {
  try {
    const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(15000), redirect: 'follow' });
    const t = (await r.text()).slice(0, u.endsWith('robots.txt') ? 900 : 200).replace(/\s+/g, ' ');
    console.log(`PROBE ${u} -> ${r.status} ${r.headers.get('content-type')} :: ${t}`);
  } catch (e) { console.log(`PROBE ${u} -> 오류 ${e.message}`); }
}
