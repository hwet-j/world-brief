#!/usr/bin/env node
// 한국·미국의 공개 RSS 를 모은다 (AI·API 비용 없음).
//   node scripts/fetch-rss.mjs              → data/raw/<회차>.json 에 원본 기사 목록 저장 (요약 작업이 읽는다)
//   node scripts/fetch-rss.mjs --fallback   → 요약된 회차가 아직 없으면 원본으로 '제목만' 회차를 대신 만든다
// 같은 id 의 회차 파일(요약본)이 있으면 절대 덮어쓰지 않는다 (REPLACE=1 이면 허용).
import fs from 'node:fs';
import path from 'node:path';
import { EDITIONS_DIR, RAW_DIR, SLOT_START_HOUR, slotOfKstHour } from './lib.mjs';
import { pickCandidates } from './candidates.mjs';
import { buildEdition, extractLead, parseFeed } from './rss.mjs';

// topic: politics|economy|tech|society|world|culture. 접속·형식 오류가 나는 피드는 건너뛴다 (로그에 남음)
const f = (source, lang, topic, url, grep) => ({ source, lang, topic, url, ...(grep ? { grep } : {}) });
const DE_RE = /spark|databricks|delta lake|iceberg|hudi|airflow|dbt\b|kafka|flink|snowflake|redshift|athena|glue|emr\b|lake formation|kinesis|msk\b|s3 tables|fabric|synapse|data factory|event hubs|stream analytics|unity catalog|lakehouse|data warehouse|data lake|etl|elt|pipeline|trino|duckdb|polars|bigquery|dataflow|dagster|데이터 ?엔지니어|데이터 ?파이프라인|데이터 ?레이크|웨어하우스/i;
const REGION_FEEDS = {
  KR: { name: '대한민국', flag: '🇰🇷', feeds: [
    f('연합뉴스', 'ko', 'politics', 'https://www.yna.co.kr/rss/politics.xml'),
    f('연합뉴스', 'ko', 'economy', 'https://www.yna.co.kr/rss/economy.xml'),
    f('연합뉴스', 'ko', 'society', 'https://www.yna.co.kr/rss/society.xml'),
    f('연합뉴스', 'ko', 'world', 'https://www.yna.co.kr/rss/international.xml'),
    f('연합뉴스', 'ko', 'tech', 'https://www.yna.co.kr/rss/industry.xml'),
    f('한국경제', 'ko', 'politics', 'https://www.hankyung.com/feed/politics'),
    f('한국경제', 'ko', 'economy', 'https://www.hankyung.com/feed/economy'),
    f('한국경제', 'ko', 'tech', 'https://www.hankyung.com/feed/it'),
    f('한국경제', 'ko', 'world', 'https://www.hankyung.com/feed/international'),
    f('매일경제', 'ko', 'economy', 'https://www.mk.co.kr/rss/30100041/'),
    f('매일경제', 'ko', 'politics', 'https://www.mk.co.kr/rss/30200030/'),
    f('매일경제', 'ko', 'tech', 'https://www.mk.co.kr/rss/50700001/'),
    f('한겨레', 'ko', 'politics', 'https://www.hani.co.kr/rss/politics/'),
    f('한겨레', 'ko', 'economy', 'https://www.hani.co.kr/rss/economy/'),
    f('한겨레', 'ko', 'society', 'https://www.hani.co.kr/rss/society/'),
    f('경향신문', 'ko', 'politics', 'https://www.khan.co.kr/rss/rssdata/politic_news.xml'),
    f('경향신문', 'ko', 'economy', 'https://www.khan.co.kr/rss/rssdata/economy_news.xml'),
    f('경향신문', 'ko', 'tech', 'https://www.khan.co.kr/rss/rssdata/it_news.xml'),
    f('조선일보', 'ko', 'politics', 'https://www.chosun.com/arc/outboundfeeds/rss/category/politics/?outputType=xml'),
    f('조선일보', 'ko', 'economy', 'https://www.chosun.com/arc/outboundfeeds/rss/category/economy/?outputType=xml'),
    f('중앙일보', 'ko', 'politics', 'https://rss.joins.com/joins_politics_list.xml'),
    f('중앙일보', 'ko', 'economy', 'https://rss.joins.com/joins_money_list.xml'),
    f('동아일보', 'ko', 'politics', 'https://rss.donga.com/politics.xml'),
    f('동아일보', 'ko', 'economy', 'https://rss.donga.com/economy.xml'),
    f('SBS', 'ko', 'politics', 'https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=01&plink=RSSREADER'),
    f('SBS', 'ko', 'economy', 'https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=02&plink=RSSREADER'),
    f('SBS', 'ko', 'society', 'https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=03&plink=RSSREADER'),
    f('SBS', 'ko', 'world', 'https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=07&plink=RSSREADER'),
    f('JTBC', 'ko', 'politics', 'https://fs.jtbc.co.kr/RSS/politics.xml'),
    f('JTBC', 'ko', 'economy', 'https://fs.jtbc.co.kr/RSS/economy.xml'),
    f('KBS', 'ko', 'society', 'https://news.kbs.co.kr/rss/rss.xml'),
    f('오마이뉴스', 'ko', 'politics', 'https://rss.ohmynews.com/rss/ohmynews.xml'),
    f('전자신문', 'ko', 'tech', 'https://rss.etnews.com/Section901.xml'),
    f('ZDNet Korea', 'ko', 'tech', 'https://feeds.feedburner.com/zdkorea'),
    f('블로터', 'ko', 'tech', 'https://www.bloter.net/feed'),
  ] },
  US: { name: '미국', flag: '🇺🇸', feeds: [
    f('NPR', 'en', 'politics', 'https://feeds.npr.org/1014/rss.xml'),
    f('NPR', 'en', 'economy', 'https://feeds.npr.org/1006/rss.xml'),
    f('NPR', 'en', 'tech', 'https://feeds.npr.org/1019/rss.xml'),
    f('NPR', 'en', 'world', 'https://feeds.npr.org/1004/rss.xml'),
    f('NPR', 'en', 'society', 'https://feeds.npr.org/1001/rss.xml'),
    f('NYT', 'en', 'politics', 'https://rss.nytimes.com/services/xml/rss/nyt/Politics.xml'),
    f('NYT', 'en', 'economy', 'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml'),
    f('NYT', 'en', 'tech', 'https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml'),
    f('NYT', 'en', 'world', 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml'),
    f('PBS NewsHour', 'en', 'politics', 'https://www.pbs.org/newshour/feeds/rss/politics'),
    f('PBS NewsHour', 'en', 'economy', 'https://www.pbs.org/newshour/feeds/rss/economy'),
    f('PBS NewsHour', 'en', 'world', 'https://www.pbs.org/newshour/feeds/rss/world'),
    f('CNN', 'en', 'politics', 'https://rss.cnn.com/rss/cnn_allpolitics.rss'),
    f('CNN', 'en', 'economy', 'https://rss.cnn.com/rss/money_latest.rss'),
    f('CNN', 'en', 'tech', 'https://rss.cnn.com/rss/cnn_tech.rss'),
    f('CNN', 'en', 'world', 'https://rss.cnn.com/rss/cnn_world.rss'),
    f('Fox News', 'en', 'politics', 'https://moxie.foxnews.com/google-publisher/politics.xml'),
    f('Fox News', 'en', 'tech', 'https://moxie.foxnews.com/google-publisher/tech.xml'),
    f('Guardian US', 'en', 'politics', 'https://www.theguardian.com/us-news/us-politics/rss'),
    f('Guardian US', 'en', 'economy', 'https://www.theguardian.com/us/business/rss'),
    f('Guardian US', 'en', 'tech', 'https://www.theguardian.com/us/technology/rss'),
    f('Politico', 'en', 'politics', 'https://rss.politico.com/politics-news.xml'),
    f('The Hill', 'en', 'politics', 'https://thehill.com/feed/'),
    f('Axios', 'en', 'politics', 'https://api.axios.com/feed/'),
    f('CNBC', 'en', 'economy', 'https://www.cnbc.com/id/100003114/device/rss/rss.html'),
    f('CNBC', 'en', 'economy', 'https://www.cnbc.com/id/20910258/device/rss/rss.html'),
    f('CNBC', 'en', 'tech', 'https://www.cnbc.com/id/19854910/device/rss/rss.html'),
    f('WSJ', 'en', 'economy', 'https://feeds.a.dj.com/rss/RSSMarketsMain.xml'),
    f('WSJ', 'en', 'world', 'https://feeds.a.dj.com/rss/RSSWorldNews.xml'),
    f('WSJ', 'en', 'tech', 'https://feeds.a.dj.com/rss/RSSWSJD.xml'),
    f('The Verge', 'en', 'tech', 'https://www.theverge.com/rss/index.xml'),
    f('TechCrunch', 'en', 'tech', 'https://techcrunch.com/feed/'),
    f('Wired', 'en', 'tech', 'https://www.wired.com/feed/rss'),
    f('Ars Technica', 'en', 'tech', 'https://feeds.arstechnica.com/arstechnica/index'),
    f('MIT Technology Review', 'en', 'tech', 'https://www.technologyreview.com/feed/'),
  ] },
  PICK: { name: '나를 위한 정보', flag: '🎯', feeds: [
    // 30대 한국인 · 데이터 엔지니어 · 직장인 · 해외 진출을 꿈꾸는 사람에게 필요한 것: 데이터/AI 기술, 커리어, 재테크·세금·연금, 제도·정책
    f('Databricks', 'en', 'data', 'https://www.databricks.com/feed'),
    f('AWS Big Data', 'en', 'data', 'https://aws.amazon.com/blogs/big-data/feed/'),
    f('Netflix Tech', 'en', 'data', 'https://netflixtechblog.com/feed'),
    f('Uber Eng', 'en', 'data', 'https://www.uber.com/blog/engineering/rss/'),
    f('Confluent', 'en', 'data', 'https://www.confluent.io/blog/feed/'),
    f('카카오 테크', 'ko', 'data', 'https://tech.kakao.com/feed/'),
    f('우아한형제들', 'ko', 'data', 'https://techblog.woowahan.com/feed/'),
    f('네이버 D2', 'ko', 'data', 'https://d2.naver.com/d2.atom'),
    f('요즘IT', 'ko', 'career', 'https://yozm.wishket.com/magazine/feed/'),
    f('HBR', 'en', 'career', 'https://hbr.org/resources/images/rss/hbr.xml'),
    f('한국경제', 'ko', 'money', 'https://www.hankyung.com/feed/finance'),
    f('한국경제', 'ko', 'money', 'https://www.hankyung.com/feed/realestate'),
    f('매일경제', 'ko', 'money', 'https://www.mk.co.kr/rss/50200011/'),
    f('정책브리핑', 'ko', 'policy', 'https://www.korea.kr/rss/policy.xml'),
    f('연합뉴스', 'ko', 'policy', 'https://www.yna.co.kr/rss/economy.xml'),
    f('CNA', 'en', 'career', 'https://www.channelnewsasia.com/rssfeeds/8395986'),
  ] },
  JP: { name: '일본', flag: '🇯🇵', feeds: [
    f('Japan Times', 'en', 'world', 'https://www.japantimes.co.jp/feed/'),
    f('Japan Times', 'en', 'economy', 'https://www.japantimes.co.jp/business/feed/'),
    f('NHK World', 'en', 'world', 'https://www3.nhk.or.jp/nhkworld/en/news/feeds/'),
    f('Nikkei Asia', 'en', 'economy', 'https://asia.nikkei.com/rss/feed/nar'),
    f('Kyodo', 'en', 'world', 'https://english.kyodonews.net/rss/news.xml'),
  ] },
  GB: { name: '영국', flag: '🇬🇧', feeds: [
    f('BBC', 'en', 'world', 'https://feeds.bbci.co.uk/news/uk/rss.xml'),
    f('BBC', 'en', 'economy', 'https://feeds.bbci.co.uk/news/business/rss.xml'),
    f('BBC', 'en', 'tech', 'https://feeds.bbci.co.uk/news/technology/rss.xml'),
    f('Guardian UK', 'en', 'world', 'https://www.theguardian.com/uk-news/rss'),
    f('Guardian UK', 'en', 'economy', 'https://www.theguardian.com/uk/business/rss'),
  ] },
  CN: { name: '중국·대만·홍콩', flag: '🇨🇳', feeds: [
    f('SCMP', 'en', 'world', 'https://www.scmp.com/rss/4/feed'),
    f('SCMP', 'en', 'economy', 'https://www.scmp.com/rss/92/feed'),
    f('SCMP', 'en', 'tech', 'https://www.scmp.com/rss/36/feed'),
    f('Focus Taiwan', 'en', 'world', 'https://focustaiwan.tw/rss/aall.xml'),
  ] },
  DE: { name: '데이터 엔지니어링', flag: '🛠️', feeds: [
    // 클라우드·도구의 신기능·버전 소식과 엔지니어 글. grep 이 있으면 제목·소개문에 키워드가 있는 글만 남긴다.
    f('AWS What\'s New', 'en', 'release', 'https://aws.amazon.com/about-aws/whats-new/recent/feed/', DE_RE),
    f('AWS Big Data', 'en', 'data', 'https://aws.amazon.com/blogs/big-data/feed/'),
    f('Azure 업데이트', 'en', 'release', 'https://www.microsoft.com/releasecommunications/api/v2/azure/rss', DE_RE),
    f('Microsoft Fabric', 'en', 'release', 'https://blog.fabric.microsoft.com/en-us/blog/feed/'),
    f('Azure Data', 'en', 'data', 'https://techcommunity.microsoft.com/t5/s/gxcuf89792/rss/board?board.id=AzureDataBlog'),
    f('Databricks', 'en', 'release', 'https://www.databricks.com/feed'),
    f('Databricks 릴리스 노트', 'en', 'release', 'https://docs.databricks.com/aws/en/feed.xml'),
    f('Snowflake', 'en', 'release', 'https://www.snowflake.com/en/blog/feed/'),
    f('Google Cloud Data', 'en', 'release', 'https://cloudblog.withgoogle.com/products/data-analytics/rss/'),
    f('Apache Spark', 'en', 'release', 'https://spark.apache.org/news/rss.xml'),
    f('GitHub spark', 'en', 'release', 'https://github.com/apache/spark/releases.atom'),
    f('GitHub iceberg', 'en', 'release', 'https://github.com/apache/iceberg/releases.atom'),
    f('GitHub airflow', 'en', 'release', 'https://github.com/apache/airflow/releases.atom'),
    f('GitHub delta', 'en', 'release', 'https://github.com/delta-io/delta/releases.atom'),
    f('GitHub dbt-core', 'en', 'release', 'https://github.com/dbt-labs/dbt-core/releases.atom'),
    f('Data Engineering Weekly', 'en', 'data', 'https://www.dataengineeringweekly.com/feed'),
    f('Seattle Data Guy', 'en', 'data', 'https://seattledataguy.substack.com/feed'),
    f('Start Data Engineering', 'en', 'data', 'https://www.startdataengineering.com/index.xml'),
    f('Medium 데이터엔지니어링', 'en', 'data', 'https://medium.com/feed/tag/data-engineering'),
    f('dev.to', 'en', 'data', 'https://dev.to/feed/tag/dataengineering'),
    f('Hacker News', 'en', 'data', 'https://hnrss.org/newest?points=60&count=50', DE_RE),
    f('Reddit r/dataengineering', 'en', 'data', 'https://www.reddit.com/r/dataengineering/top/.rss?t=day'),
    f('카카오 테크', 'ko', 'data', 'https://tech.kakao.com/feed/', DE_RE),
    f('네이버 D2', 'ko', 'data', 'https://d2.naver.com/d2.atom', DE_RE),
    f('토스 테크', 'ko', 'data', 'https://toss.tech/rss.xml', DE_RE),
    f('당근 테크', 'ko', 'data', 'https://medium.com/feed/daangn', DE_RE),
    f('올리브영 테크', 'ko', 'data', 'https://oliveyoung.tech/rss.xml', DE_RE),
  ] },
  BUZZ: { name: '세상 이야기', flag: '🎲', feeds: [
    // 화제·가십·연예·게임·스포츠·과학·잡학. 접속이 안 되는 피드는 건너뛴다.
    f('연합뉴스', 'ko', 'entertainment', 'https://www.yna.co.kr/rss/entertainment.xml'),
    f('연합뉴스', 'ko', 'culture', 'https://www.yna.co.kr/rss/culture.xml'),
    f('연합뉴스', 'ko', 'sports', 'https://www.yna.co.kr/rss/sports.xml'),
    f('SBS', 'ko', 'entertainment', 'https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=14&plink=RSSREADER'),
    f('SBS', 'ko', 'sports', 'https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=09&plink=RSSREADER'),
    f('한국경제', 'ko', 'entertainment', 'https://www.hankyung.com/feed/entertainment'),
    f('한국경제', 'ko', 'sports', 'https://www.hankyung.com/feed/sports'),
    f('경향신문', 'ko', 'entertainment', 'https://www.khan.co.kr/rss/rssdata/culture_news.xml'),
    f('동아일보', 'ko', 'sports', 'https://rss.donga.com/sports.xml'),
    f('동아일보', 'ko', 'science', 'https://rss.donga.com/science.xml'),
    f('인벤', 'ko', 'game', 'https://www.inven.co.kr/webzine/news/rss.php'),
    f('디스이즈게임', 'ko', 'game', 'https://www.thisisgame.com/rss/'),
    f('BBC', 'en', 'entertainment', 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml'),
    f('BBC', 'en', 'science', 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml'),
    f('NPR', 'en', 'culture', 'https://feeds.npr.org/1008/rss.xml'),
    f('NPR', 'en', 'science', 'https://feeds.npr.org/1007/rss.xml'),
    f('Guardian', 'en', 'culture', 'https://www.theguardian.com/culture/rss'),
    f('Guardian', 'en', 'game', 'https://www.theguardian.com/games/rss'),
    f('Guardian', 'en', 'sports', 'https://www.theguardian.com/sport/rss'),
    f('Variety', 'en', 'entertainment', 'https://variety.com/feed/'),
    f('Page Six', 'en', 'entertainment', 'https://pagesix.com/feed/'),
    f('Polygon', 'en', 'game', 'https://www.polygon.com/rss/index.xml'),
    f('IGN', 'en', 'game', 'https://feeds.ign.com/ign/all'),
    f('Kotaku', 'en', 'game', 'https://kotaku.com/rss'),
    f('PC Gamer', 'en', 'game', 'https://www.pcgamer.com/rss/'),
    f('ESPN', 'en', 'sports', 'https://www.espn.com/espn/rss/news'),
    f('ScienceDaily', 'en', 'science', 'https://www.sciencedaily.com/rss/top.xml'),
    f('Space.com', 'en', 'science', 'https://www.space.com/feeds/all'),
    f('Ars Technica', 'en', 'science', 'https://feeds.arstechnica.com/arstechnica/science'),
    f('Atlas Obscura', 'en', 'trivia', 'https://www.atlasobscura.com/feeds/latest'),
    f('Smithsonian', 'en', 'trivia', 'https://www.smithsonianmag.com/rss/latest_articles/'),
    f('Mental Floss', 'en', 'trivia', 'https://www.mentalfloss.com/feed'),
    f('Reddit r/todayilearned', 'en', 'trivia', 'https://www.reddit.com/r/todayilearned/top/.rss?t=day'),
    f('Reddit r/popculturechat', 'en', 'viral', 'https://www.reddit.com/r/popculturechat/top/.rss?t=day'),
    f('Reddit r/worldnews', 'en', 'viral', 'https://www.reddit.com/r/worldnews/top/.rss?t=day'),
    f('Hacker News', 'en', 'viral', 'https://hnrss.org/frontpage?count=15'),
  ] },
};
const PER_FEED = 8;

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; world-brief-rss/1.0; +https://github.com/hwet-j/world-brief)', Accept: 'application/rss+xml, application/xml, text/xml, */*' }, signal: AbortSignal.timeout(20_000), redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

const slotId = (now = new Date()) => {
  const kst = new Date(now.getTime() + 9 * 3_600_000);
  return `${kst.toISOString().slice(0, 10)}-${slotOfKstHour(kst.getUTCHours())}`;
};

/** 위키백과 '어제 가장 많이 읽힌 문서'(+ 오늘의 역사) — 사람들이 무엇에 관심을 보였는지 보여 준다. 실패하면 빈 목록 */
async function wikiTrending() {
  const kst = new Date(Date.now() + 9 * 3_600_000 - 24 * 3_600_000);
  const [y, m, d] = kst.toISOString().slice(0, 10).split('-');
  const out = [];
  const SKIP = /^(Main Page|Special:|Wikipedia:|Portal:|Help:|File:|위키백과:|특수:|분류:|파일:|대문|포털:)/;
  for (const [lang, host, label] of [['ko', 'ko.wikipedia.org', '위키백과(한국어) 조회 급증'], ['en', 'en.wikipedia.org', 'Wikipedia 조회 급증']]) {
    try {
      const res = await fetch(`https://${host}/api/rest_v1/feed/featured/${y}/${m}/${d}`, { headers: { 'User-Agent': 'world-brief-rss/1.0 (https://github.com/hwet-j/world-brief)', Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const j = await res.json();
      const articles = (j.mostread?.articles ?? []).filter((a) => !SKIP.test(a.title ?? '')).slice(0, 10);
      for (const a of articles) {
        const link = a.content_urls?.desktop?.page;
        if (!link) continue;
        const desc = [a.description, a.extract].filter(Boolean).join(' — ');
        out.push({ title: `${a.normalizedtitle ?? a.title} (어제 조회 ${a.views?.toLocaleString?.('en-US') ?? '?'}회)`, link, description: desc.slice(0, 400), publishedAt: `${y}-${m}-${d}`, source: label, lang, topic: 'viral' });
      }
      for (const ev of (j.onthisday ?? []).slice(0, 4)) {
        const pg = ev.pages?.[0];
        const link = pg?.content_urls?.desktop?.page;
        if (!link || !ev.text) continue;
        out.push({ title: `${ev.year}년 오늘: ${ev.text.slice(0, 80)}`, link, description: ev.text.slice(0, 300), publishedAt: `${y}-${m}-${d}`, source: lang === 'ko' ? '위키백과(오늘의 역사)' : 'Wikipedia (On this day)', lang, topic: 'trivia' });
      }
      console.log(`BUZZ ${label}: ${out.length}건 누적`);
    } catch (e) { console.warn(`BUZZ ${label}: 건너뜀 (${e.message})`); }
  }
  return out;
}

async function collect() {
  const regions = {};
  for (const [code, r] of Object.entries(REGION_FEEDS)) {
    const items = [];
    const seen = new Set();
    await Promise.all(r.feeds.map(async (fd) => {
      try {
        let got = parseFeed(await fetchText(fd.url), fd.grep ? 60 : PER_FEED);
        if (fd.grep) got = got.filter((g) => fd.grep.test(`${g.title} ${g.description}`)).slice(0, PER_FEED);
        console.log(`${code} ${fd.source}/${fd.topic}: ${got.length}건`);
        return got.map((g) => ({ ...g, source: fd.source, lang: fd.lang, topic: fd.topic }));
      } catch (e) {
        console.warn(`${code} ${fd.source}/${fd.topic}: 건너뜀 (${e.message}) ${fd.url}`);
        return [];
      }
    })).then((lists) => lists.flat().forEach((it) => { if (!seen.has(it.link)) { seen.add(it.link); items.push(it); } }));
    if (code === 'BUZZ') for (const it of await wikiTrending()) if (!seen.has(it.link)) { seen.add(it.link); items.push(it); }
    regions[code] = { name: r.name, flag: r.flag, items };
    console.log(`== ${code}: 총 ${items.length}건`);
  }
  return regions;
}

/** 요약에 쓸 후보(한국·미국 상위 기사)의 본문 앞부분을 모은다. 접속·형식 오류는 건너뜀. 동시에 8건 */
async function enrich(regions, id) {
  const cands = Object.values(pickCandidates({ id, regions })).flat();
  let ok = 0;
  const queue = [...cands];
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (queue.length) {
      const it = queue.shift();
      try {
        const lead = extractLead(await fetchText(it.link), 900);
        if (lead.length >= 80) { it.excerpt = lead; ok++; }
      } catch { /* 본문을 못 받으면 RSS 소개문만 쓴다 */ }
    }
  }));
  for (const list of Object.values(regions)) for (const it of list.items) delete it.score;
  console.log(`본문 앞부분: ${ok}/${cands.length}건`);
}

const id = slotId();
const rawFile = path.join(RAW_DIR, `${id}.json`);
const editionFile = path.join(EDITIONS_DIR, `${id}.json`);
const fallback = process.argv.includes('--fallback');

// 회차 슬롯이 시작되기 전에 만든 임시 회차(예: 새벽에 미리 만든 아침 회차)는 정식 수집·요약이 교체한다.
// 슬롯 시작 이후에 만든 회차는 건드리지 않는다. 대체(fallback) 모드는 어떤 회차든 있으면 건드리지 않는다.
const slotStart = Date.parse(`${id.slice(0, 10)}T${String(SLOT_START_HOUR[id.slice(-2)]).padStart(2, '0')}:00:00+09:00`);
let existing = null;
if (fs.existsSync(editionFile)) { try { existing = JSON.parse(fs.readFileSync(editionFile, 'utf8')); } catch { existing = {}; } }
const interim = !!existing && Date.parse(existing.generatedAt) < slotStart;
if (existing && process.env.REPLACE !== '1' && (fallback || !interim)) {
  console.log(`${id} 회차가 이미 있어요${interim ? '(임시)' : ''} — 아무 것도 하지 않아요`);
  process.exit(0);
}

let regions;
if (fallback && fs.existsSync(rawFile)) {
  regions = JSON.parse(fs.readFileSync(rawFile, 'utf8')).regions;
} else {
  regions = await collect();
  const total = Object.values(regions).reduce((n, r) => n + r.items.length, 0);
  if (total < 20) { console.error(`수집된 기사가 ${total}건뿐이에요. 저장하지 않아요.`); process.exit(1); }
  await enrich(regions, id);
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.writeFileSync(rawFile, `${JSON.stringify({ id, collectedAt: new Date().toISOString(), regions }, null, 1)}\n`);
  console.log(`원본 저장: data/raw/${id}.json (${total}건)`);
  // 오래된 원본은 정리 (최근 6개만 유지)
  const olds = fs.readdirSync(RAW_DIR).filter((x) => x.endsWith('.json')).sort().slice(0, -6);
  for (const o of olds) fs.unlinkSync(path.join(RAW_DIR, o));
}

if (fallback) {
  // 요약본이 없을 때만: 제목·소개문만으로 대신 만든 회차
  const edition = buildEdition(regions);
  if (!edition.regions.length) { console.error('회차를 만들 지역이 없어요'); process.exit(1); }
  fs.mkdirSync(EDITIONS_DIR, { recursive: true });
  fs.writeFileSync(editionFile, `${JSON.stringify(edition, null, 2)}\n`);
  console.log(`${edition.id} 대체 회차(제목만) 저장: 지역 ${edition.regions.length}개`);
}
