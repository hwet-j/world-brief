# 브리핑 데이터 스키마 (schemaVersion 1)

회차 파일 `data/editions/<id>.json` (id = `YYYY-MM-DD-am`·`-pm`·`-ev`, 한국 시간 기준 날짜).

```jsonc
{
  "schemaVersion": 1,
  "id": "2026-11-27-am",
  "date": "2026-11-27",                    // KST 날짜
  "slot": "am",                            // am(아침 7시 무렵) | md(점심 11시 무렵) | pm(오후 3시 무렵) | ev(저녁 7시 무렵)
  "generatedAt": "2026-11-27T07:15:00+09:00",
  "title": "11월 27일 아침 브리핑",
  "headline": ["핵심 한 줄", "핵심 한 줄", "핵심 한 줄"],   // 3~5개, 각 120자 이하
  "regions": [
    {
      "code": "KR",                        // docs/regions.md 의 코드
      "name": "대한민국", "flag": "🇰🇷",
      "summary": "이 지역의 오늘 분위기를 1~2문장으로",       // 240자 이하
      "items": [
        {
          "id": "kr-1",                    // 회차 안에서 유일, 소문자-숫자
          "topic": "politics",             // politics|economy|society|world|tech|security|energy|climate|health|culture|entertainment|game|sports|science|trivia|viral|other
          "title": "한국어 제목",           // 100자 이하
          "summary": "2~4문장 요약. 원문을 복사하지 말고 자신의 말로.",  // 600자 이하
          "whyItMatters": "왜 중요한지 1문장",                          // 200자 이하, 선택
          "background": "이 일이 나온 배경·맥락 1~3문장",                // 600자 이하, 선택 — 앱의 '배경'
          "easy": "쉽게 말하면 이런 뜻이에요 (어려운 말 없이 1~2문장)",     // 400자 이하, 선택 — 앱이 요약 위에 강조해 보여 줌
          "terms": [ { "term": "GW", "meaning": "이 소식에서는 데이터센터 전기 용량 단위. 1GW는 약 100만kW", "general": "전력의 단위. 1GW=10억W로 발전소 한 곳의 규모를 말할 때 쓴다" } ],  // 최대 5개, 선택 — 어려운 용어 풀이. meaning(≤300자)=이 소식에서의 뜻, general(≤200자, 선택)=분야와 무관한 일반적인 뜻
          "importance": 3,                 // 1(참고) 2(주요) 3(핵심)
          "confidence": "high",            // high(2곳 이상 확인) | medium(1곳 또는 발표 직후) | low(미확인·추정 포함)
          "publishedAt": "2026-11-26",     // 사건/기사 날짜(선택)
          "isUpdate": false,               // 이전 회차 이슈의 후속이면 true
          "tags": ["반도체", "관세"],       // 최대 5개, 이슈 추적에 사용
          "sources": [ { "name": "Reuters", "url": "https://…", "lang": "en" } ]   // 1~4개, https 만
        }
      ]
    }
  ],
  "themes": [ { "title": "AI 인프라 투자 경쟁", "summary": "오늘 소식들을 관통하는 큰 흐름 2~3문장", "items": ["kr-1", "us-4"] } ],   // 최대 6개, 선택 — 앱의 '오늘의 큰 흐름'
  "worldFlow": [ { "id": "us-tariffs", "title": "미국 관세·통상", "stage": "ongoing", "summary": "지금까지 상황 2~4문장(500자 이하)", "today": "오늘 달라진 점 1~2문장(300자 이하)", "items": ["us-1"] } ],   // 최대 8개, 선택 — 같은 id 를 회차마다 이어 쓰면 앱의 '세계 흐름' 탭이 날짜별 타임라인으로 쌓아 보여 줌. stage: new(새로 떠오름)|ongoing(진행 중)|cooling(가라앉는 중)
  "explainer": {                                    // 선택(권장) — 앱의 '📖 오늘 소식, 아주 쉽게'. 무슨 일 · 알아두면 좋은 것 · 어디에 영향을 주는지를 쉬운 말로
    "title": "오늘 소식, 아주 쉽게",                 // 40자 이하
    "lead": "오늘 가장 큰 소식 2~3가지와 읽는 법",     // 400자 이하
    "sections": [                                   // 1~8개
      { "id": "budget", "heading": "내년 예산 825조 원이 정해졌어요",   // 60자 이하
        "level": "must",                           // must(꼭 알아두면 좋아요) | good(알면 도움돼요) | fyi(참고만), 선택
        "happened": "🧩 무슨 일이에요?",              // 600자 이하
        "toKnow": "💡 알아두면 좋아요 (용어 풀이·배경)", // 600자 이하
        "impact": [ { "area": "내 지갑", "text": "달라질 수 있는 점 1문장" } ],   // 1~4개, area 16자 이하, text 240자 이하
        "items": ["kr-1", "kr-2"] }                // 관련 항목 id(최대 8개), 선택 — '관련 소식 보기'
    ],
    "closing": "꼭 알아둘 것 한 단락"                // 300자 이하, 선택
  },
  "recap": "어제는 …했고, 오늘은 …했어요 (어제와 이어서 본 흐름 1~3문장)",   // 600자 이하, 선택
  "watchlist": [ { "date": "2026-12-01", "title": "다음 주 주목할 일정", "region": "US" } ],   // 선택, 최대 8개
  "notes": "수집 한계·유의점 (선택)"
}
```

규칙
- 지역당 항목 1~16개 (비중이 큰 지역(KR·US)은 분야별로 많이), 회차당 지역 1~12개 (지금은 KR·US·BUZZ 수집), 항목 id 는 회차 안에서 유일.
- 출처 URL 은 `https://` 만, 같은 항목에 같은 URL 중복 금지.
- 텍스트에 HTML 을 넣지 않는다 (앱이 그대로 표시).
- 사실 확인이 안 된 내용은 `confidence: "low"` 로 두고 요약에 "미확인"을 밝힌다. 지어내지 않는다.

`data/index.json`: `{ "schemaVersion": 1, "updatedAt": "…", "latest": "<id>", "editions": [ { "id","date","slot","title","headline":[…],"regions":["KR",…],"itemCount":n,"path":"data/editions/<id>.json" } ] }` (최신순, 자동 생성)
