// 임시 점검용(머지하지 않음)
const UA = { 'User-Agent': 'world-brief-tech/1.0 (+https://github.com/hwet-j/world-brief)', 'Accept-Language': 'ko-KR' };
const get = async (u) => { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000), redirect: 'follow' }); return [r.status, await r.text()]; };
const [, robots] = await get('https://career.rememberapp.co.kr/robots.txt');
console.log('PROBE robots-tail', robots.slice(-500).replace(/\s+/g, ' '));
const sm = /Sitemap:\s*(\S+)/i.exec(robots)?.[1];
console.log('PROBE sitemap', sm);
if (sm) {
  const [st, xml] = await get(sm);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  console.log(`PROBE sitemap ${st} locs=${locs.length} sample=${locs.slice(0, 6).join(' , ')}`);
  const sub = locs.find((l) => /job|posting/i.test(l)) ?? locs[0];
  if (sub && sub.endsWith('.xml')) {
    const [s2, x2] = await get(sub);
    const l2 = [...x2.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    console.log(`PROBE sub ${sub} ${s2} locs=${l2.length} sample=${l2.slice(0, 5).join(' , ')}`);
    const one = l2.find((l) => /job\//.test(l));
    if (one) { const [s3, h] = await get(one); const title = /<title>([^<]*)/.exec(h)?.[1]; const ld = /application\/ld\+json[^>]*>([\s\S]{0,400})/.exec(h)?.[1]; console.log(`PROBE page ${one} ${s3} title=${title} ld=${(ld ?? '').replace(/\s+/g, ' ')}`); }
  }
}
