#!/usr/bin/env node
// 데이터 엔지니어링 도구의 최신 버전과 데이터 엔지니어 채용 동향을 모아 data/tech.json 에 저장한다 (AI·API 비용 없음).
//   버전: GitHub 릴리스 API (새 버전이면 changed:true, 며칠간 NEW 로 보이도록 changedAt 유지)
//   채용: Remotive·RemoteOK 공개 API 와 Hacker News 'Who is hiring' 에서 데이터 엔지니어 공고를 모아 기술 요구 빈도를 센다
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';
import { parseFeed } from './rss.mjs';

export const TECH_PATH = path.join(ROOT, 'data', 'tech.json');
export const TOOLS = [
  { id: 'spark', name: 'Apache Spark', repo: 'apache/spark' },
  { id: 'delta', name: 'Delta Lake', repo: 'delta-io/delta' },
  { id: 'iceberg', name: 'Apache Iceberg', repo: 'apache/iceberg' },
  { id: 'hudi', name: 'Apache Hudi', repo: 'apache/hudi' },
  { id: 'airflow', name: 'Apache Airflow', repo: 'apache/airflow' },
  { id: 'dbt', name: 'dbt Core', repo: 'dbt-labs/dbt-core' },
  { id: 'kafka', name: 'Apache Kafka', repo: 'apache/kafka' },
  { id: 'flink', name: 'Apache Flink', repo: 'apache/flink' },
  { id: 'dagster', name: 'Dagster', repo: 'dagster-io/dagster' },
  { id: 'trino', name: 'Trino', repo: 'trinodb/trino' },
  { id: 'duckdb', name: 'DuckDB', repo: 'duckdb/duckdb' },
  { id: 'polars', name: 'Polars', repo: 'pola-rs/polars' },
  { id: 'dbx-sdk', name: 'Databricks SDK (Python)', repo: 'databricks/databricks-sdk-py' },
  { id: 'terraform-dbx', name: 'Databricks Terraform', repo: 'databricks/terraform-provider-databricks' },
  { id: 'unity-catalog', name: 'Unity Catalog (OSS)', repo: 'unitycatalog/unitycatalog' },
  { id: 'mlflow', name: 'MLflow', repo: 'mlflow/mlflow' },
  { id: 'airbyte', name: 'Airbyte', repo: 'airbytehq/airbyte' },
  { id: 'dlt', name: 'dlt (data load tool)', repo: 'dlt-hub/dlt' },
  { id: 'gx', name: 'Great Expectations', repo: 'great-expectations/great_expectations' },
  { id: 'sqlmesh', name: 'SQLMesh', repo: 'TobikoData/sqlmesh' },
];

/** 엔지니어링 블로그 새 글(RSS). 일부가 막혀도 나머지로 진행 */
export const BLOG_FEEDS = [
  { source: 'Databricks Blog', url: 'https://www.databricks.com/feed' },
  { source: 'AWS Big Data Blog', url: 'https://aws.amazon.com/blogs/big-data/feed/' },
  { source: 'Data Engineering Weekly', url: 'https://www.dataengineeringweekly.com/feed' },
];
/** 커뮤니티(Hacker News) 인기글 검색어 */
export const HN_QUERY = 'databricks OR spark OR dbt OR iceberg OR airflow OR kafka OR "data engineering" OR duckdb';

/** 블로그 새 글 + HN 인기글을 {source,title,url,date} 목록으로 */
export function newsFrom(blogs, hnHits) {
  const out = [];
  for (const b of blogs) for (const it of b.items) out.push({ source: b.source, title: it.title.slice(0, 140), url: it.link, date: it.publishedAt });
  for (const h of hnHits ?? []) {
    const url = typeof h.url === 'string' && /^https:\/\//.test(h.url) ? h.url : `https://news.ycombinator.com/item?id=${h.objectID}`;
    if (!h.title) continue;
    out.push({ source: `Hacker News ▲${h.points ?? 0}`, title: String(h.title).slice(0, 140), url, date: typeof h.created_at === 'string' ? h.created_at.slice(0, 10) : null });
  }
  return out;
}
const NEW_DAYS = 7;
const strip = (s) => String(s ?? '').replace(/```[\s\S]*?```/g, ' ').replace(/[#*>`_\[\]]/g, '').replace(/\(https?:[^)]*\)/g, '').replace(/\s+/g, ' ').trim();

/** GitHub release JSON → 한 줄 항목 */
export function parseRelease(tool, j, prev, now = new Date()) {
  const version = typeof j?.tag_name === 'string' ? j.tag_name : typeof j?.name === 'string' ? j.name : null;
  if (!version) return null;
  const changed = !!prev && prev.version !== version;
  const changedAt = changed ? now.toISOString() : prev?.changedAt ?? null;
  const recent = changedAt && now - Date.parse(changedAt) < NEW_DAYS * 86_400_000;
  return {
    id: tool.id, name: tool.name, repo: tool.repo, version, prevVersion: changed ? prev.version : prev?.prevVersion ?? null,
    publishedAt: typeof j.published_at === 'string' ? j.published_at.slice(0, 10) : null, url: typeof j.html_url === 'string' && j.html_url.startsWith('https://') ? j.html_url : `https://github.com/${tool.repo}/releases`,
    notes: strip(j.body).slice(0, 360), changedAt: recent ? changedAt : null, isNew: !!recent,
  };
}

/** 태그 목록에서 정식(rc·alpha·beta·preview·snapshot 제외) 최신 버전 하나를 릴리스처럼 만든다 */
export function latestFromTags(tool, tags) {
  const ok = (Array.isArray(tags) ? tags : []).map((t) => t?.name).filter((n) => typeof n === 'string' && /\d/.test(n) && !/rc|alpha|beta|preview|snapshot|-m\d|dev|candidate/i.test(n));
  const key = (n) => (n.match(/\d+/g) ?? []).slice(0, 4).map(Number);
  const cmp = (a, b) => { const x = key(a); const y = key(b); for (let i = 0; i < 4; i++) { const d = (y[i] ?? -1) - (x[i] ?? -1); if (d) return d; } return 0; };
  ok.sort(cmp);
  return ok[0] ? { tag_name: ok[0], html_url: `https://github.com/${tool.repo}/releases/tag/${ok[0]}`, body: '' } : null;
}

// ── 채용 분석 ────────────────────────────────────────────────
export const SKILLS = [
  ['SQL', /\bsql\b/i], ['Python', /\bpython\b/i], ['Spark', /\bspark\b|pyspark/i], ['Databricks', /databricks/i], ['Airflow', /airflow/i], ['dbt', /\bdbt\b/i],
  ['Kafka', /kafka/i], ['Flink', /flink/i], ['Snowflake', /snowflake/i], ['BigQuery', /bigquery/i], ['Redshift', /redshift/i], ['AWS', /\baws\b|amazon web/i],
  ['Azure', /azure/i], ['GCP', /\bgcp\b|google cloud/i], ['Iceberg', /iceberg/i], ['Delta Lake', /delta lake|\bdelta\b/i], ['Terraform', /terraform/i], ['Kubernetes', /kubernetes|\bk8s\b/i],
  ['Docker', /docker/i], ['Scala', /\bscala\b/i], ['Java', /\bjava\b(?!script)/i], ['ETL/ELT', /\betl\b|\belt\b/i], ['데이터 모델링', /data model|dimensional|star schema|모델링/i],
  ['Glue', /\baws glue\b|\bglue\b/i], ['Fabric/Synapse', /fabric|synapse/i], ['CI/CD', /ci\/cd|github actions|jenkins/i], ['Streaming', /streaming|real-?time|실시간/i], ['MLOps/AI', /mlops|llm|machine learning|\bai\b/i],
];
export function skillsOf(text) { return SKILLS.filter(([, re]) => re.test(text)).map(([n]) => n); }
/** "3+ years", "2-4 years", "3년" 처럼 요구 경력(최소 년수)을 찾는다. 없으면 null */
export function minYears(text) {
  const m = /(\d{1,2})\s*(?:\+|-|–|to)?\s*(?:\d{1,2})?\s*\+?\s*(?:years?|yrs?)\b/i.exec(text) ?? /(\d{1,2})\s*년\s*(?:이상|차|\+)?/.exec(text);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 0 && n <= 20 ? n : null;
}
const isDE = (t) => /data engineer|데이터 ?엔지니어|analytics engineer|data platform|etl developer|big ?data|data pipeline|\betl\b/i.test(t);
/** 제목은 '엔지니어'류인데 본문에 데이터 파이프라인 기술이 있으면 데이터 엔지니어 공고로 본다 */
const isDEPost = (title, text) => isDE(`${title} ${text.slice(0, 300)}`) || (/engineer|developer/i.test(title) && /spark|airflow|dbt\b|databricks|snowflake|data warehouse|redshift|bigquery/i.test(text.slice(0, 2500)));
/** 3년차에 맞는 공고인지: 요구 경력이 2~5년이거나 명시가 없는 경우 */
export const fitsMid = (y) => y === null || (y >= 2 && y <= 5);

export function analyzeJobs(posts) {
  const mids = posts.filter((p) => fitsMid(p.years));
  const krMids = mids.filter((p) => p.kr);
  const count = (list) => {
    const c = new Map();
    for (const p of list) for (const s of p.skills) c.set(s, (c.get(s) ?? 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, count: n, pct: list.length ? Math.round((n / list.length) * 100) : 0 }));
  };
  const withYears = posts.filter((p) => p.years !== null);
  const yearsDist = {};
  for (const p of withYears) { const k = p.years >= 8 ? '8+' : String(p.years); yearsDist[k] = (yearsDist[k] ?? 0) + 1; }
  return { sample: posts.length, midSample: mids.length, krSample: posts.filter((p) => p.kr).length, krMidSample: krMids.length, skills: count(posts).slice(0, 18), midSkills: count(mids).slice(0, 18), krMidSkills: count(krMids).slice(0, 18), yearsDist };
}

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers: { 'User-Agent': 'world-brief-tech/1.0 (+https://github.com/hwet-j/world-brief)', Accept: 'application/json', ...headers }, signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
const clean = (html) => String(html ?? '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

async function collectPosts() {
  const posts = [];
  const add = (src, title, company, url, text, date, extra = {}) => {
    if (!extra.trusted && !isDEPost(String(title), text)) return;
    posts.push({ source: src, title: clean(title).slice(0, 120), company: clean(company).slice(0, 60), url, date, years: extra.years !== undefined ? extra.years : minYears(text), skills: skillsOf(`${title} ${text}`), kr: !!extra.kr });
  };
  const krHead = { 'Accept-Language': 'ko-KR,ko;q=0.9' };
  const tasks = [
    ['Remotive', async () => { const j = await getJson('https://remotive.com/api/remote-jobs?search=data%20engineer&limit=100'); for (const x of j.jobs ?? []) add('Remotive', x.title, x.company_name, x.url, clean(x.description), (x.publication_date ?? '').slice(0, 10)); }],
    ['RemoteOK', async () => { const j = await getJson('https://remoteok.com/api'); for (const x of j.slice?.(1) ?? []) add('RemoteOK', x.position ?? '', x.company ?? '', x.url, clean(`${x.description ?? ''} ${(x.tags ?? []).join(' ')}`), (x.date ?? '').slice(0, 10)); }],
    // 국내 공고: 점핏의 공개 목록 조회 주소를 가볍게(하루 3회, 1건 요청) 읽는다. 형식이 바뀌면 건너뛴다. (원티드는 접근을 막아(403) 쓰지 않는다)
    ['점핏', async () => {
      const j = await getJson('https://jumpit-api.saramin.co.kr/api/positions?keyword=%EB%8D%B0%EC%9D%B4%ED%84%B0%20%EC%97%94%EC%A7%80%EB%8B%88%EC%96%B4&sort=rsp_rate&page=1', krHead);
      const list = j?.result?.positions ?? [];
      if (!Array.isArray(list) || !list.length) throw new Error(`형식 확인 필요: ${Object.keys(j ?? {}).join(',')}`);
      for (const x of list) {
        const stacks = Array.isArray(x.techStacks) ? x.techStacks.join(' ') : '';
        const years = Number.isFinite(x.minCareer) ? x.minCareer : null;
        add('점핏', x.title ?? '', x.companyName ?? '', `https://jumpit.saramin.co.kr/position/${x.id}`, `${stacks} ${x.title ?? ''}`, (x.closedAt ?? '').slice(0, 10), { trusted: true, kr: true, years });
      }
    }],
    ['Arbeitnow', async () => { const j = await getJson('https://www.arbeitnow.com/api/job-board-api'); for (const x of j.data ?? []) add('Arbeitnow', x.title ?? '', x.company_name ?? '', x.url, clean(x.description), x.created_at ? new Date(x.created_at * 1000).toISOString().slice(0, 10) : ''); }],
    ['HN Who is hiring', async () => {
      const s = await getJson('https://hn.algolia.com/api/v1/search_by_date?query=%22who%20is%20hiring%22&tags=story,author_whoishiring&hitsPerPage=6');
      const hits = (s.hits ?? []).filter((h) => /who is hiring/i.test(h.title ?? '')).slice(0, 2); // 이번 달과 지난달 스레드
      if (!hits.length) throw new Error('스레드 없음');
      for (const hit of hits) {
        const t = await getJson(`https://hn.algolia.com/api/v1/items/${hit.objectID}`);
        for (const c of t.children ?? []) { const text = clean(c.text); add('HN', text.split('|').slice(0, 2).join(' | ').slice(0, 100), '', `https://news.ycombinator.com/item?id=${c.id}`, text, (c.created_at ?? '').slice(0, 10)); }
      }
    }],
  ];
  const used = [];
  for (const [name, fn] of tasks) {
    try { const before = posts.length; await fn(); console.log(`채용 ${name}: ${posts.length - before}건`); if (posts.length > before) used.push(name); } catch (e) { console.warn(`채용 ${name}: 건너뜀 (${e.message})`); }
  }
  return { posts, used };
}

async function main() {
  let prev = {};
  try { prev = JSON.parse(fs.readFileSync(TECH_PATH, 'utf8')); } catch { /* 첫 실행 */ }
  const gh = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, 'X-GitHub-Api-Version': '2022-11-28' } : {};
  const releases = [];
  await Promise.all(TOOLS.map(async (tool) => {
    const old = prev.releases?.find((x) => x.id === tool.id);
    try {
      let j;
      try { j = await getJson(`https://api.github.com/repos/${tool.repo}/releases/latest`, gh); } catch (e) {
        if (!String(e.message).includes('404')) throw e;
        j = latestFromTags(tool, await getJson(`https://api.github.com/repos/${tool.repo}/tags?per_page=60`, gh)); // 릴리스 없이 태그만 쓰는 프로젝트(Spark·Kafka·Flink)
      }
      const r = parseRelease(tool, j, old);
      if (r) { releases.push(r); console.log(`${tool.id}: ${r.version}${r.isNew ? ' (NEW)' : ''}`); }
    } catch (e) { console.warn(`${tool.id}: 건너뜀 (${e.message})`); if (old) releases.push({ ...old, stale: true }); }
  }));
  releases.sort((a, b) => TOOLS.findIndex((t) => t.id === a.id) - TOOLS.findIndex((t) => t.id === b.id));
  let jobs = prev.jobs ?? null;
  const { posts, used } = await collectPosts();
  if (posts.length >= 8) {
    const a = analyzeJobs(posts);
    const mids = [...posts.filter((p) => p.kr && fitsMid(p.years)).slice(0, 10), ...posts.filter((p) => !p.kr && fitsMid(p.years)).sort((x, y) => (y.date ?? '').localeCompare(x.date ?? '')).slice(0, 8)];
    jobs = { ...a, sources: used, postings: mids.map((p) => ({ title: p.title, company: p.company, url: p.url, date: p.date, years: p.years, skills: p.skills.slice(0, 8), source: p.source, kr: p.kr })) };
  } else console.warn(`채용 공고가 ${posts.length}건뿐이라 이전 분석을 유지해요`);
  let news = prev.news ?? [];
  try {
    const blogs = (await Promise.all(BLOG_FEEDS.map(async (f) => {
      try { const r = await fetch(f.url, { headers: { 'User-Agent': 'world-brief-bot' }, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return { source: f.source, items: parseFeed(await r.text(), 4) }; }
      catch (e) { console.warn(`블로그 ${f.source}: 건너뜀 (${e.message})`); return { source: f.source, items: [] }; }
    })));
    let hn = [];
    try { hn = (await getJson(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(HN_QUERY)}&tags=story&numericFilters=${encodeURIComponent(`created_at_i>${Math.floor(Date.now() / 1000) - 7 * 86400},points>=40`)}&hitsPerPage=8`)).hits ?? []; } catch (e) { console.warn(`HN: 건너뜀 (${e.message})`); }
    const fresh = newsFrom(blogs, hn);
    if (fresh.length >= 3) news = fresh; else console.warn(`새 글이 ${fresh.length}건뿐이라 이전 목록을 유지해요`);
  } catch (e) { console.warn(`새 글 수집 실패: ${e.message}`); }
  if (releases.length < 3 && !jobs) { console.error('수집된 것이 너무 적어요. 저장하지 않아요.'); process.exit(1); }
  fs.mkdirSync(path.dirname(TECH_PATH), { recursive: true });
  fs.writeFileSync(TECH_PATH, `${JSON.stringify({ schemaVersion: 1, updatedAt: new Date().toISOString(), releases, jobs, news })}\n`);
  console.log(`저장: 버전 ${releases.length}개, 채용 표본 ${jobs?.sample ?? 0}건`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) await main();
