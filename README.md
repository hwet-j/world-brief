# world-brief

주요 국가의 뉴스·이슈를 **Claude Code 예약 작업**(하루 3회: 아침·오후·저녁)이 수집·요약해 이 저장소의 `data/` 에 올리고,
**앱(`app/`)은 이 JSON 을 읽어서 보여 주기만** 하는 세계 브리핑입니다. 앱은 직접 데이터를 수집하지 않고 API 비용도 쓰지 않습니다.

```
Claude Code 예약 작업 ──(수집·요약·검증)──▶ data/editions/*.json + data/index.json ──(git push)──▶ GitHub
                                                                                     │
                                          앱(app/) ◀──── raw.githubusercontent.com 읽기 ┘  (템플릿만 적용)
```

## 구조
- `data/editions/YYYY-MM-DD-am|md|pm|ev.json` — 한 번의 브리핑(회차). 스키마: [`docs/schema.md`](docs/schema.md)
- `data/market.json` — 환율(달러/원·엔/원·달러/엔)·주가(코스피·코스닥·삼성전자·SK하이닉스, S&P500·나스닥·다우·엔비디아·애플·마이크로소프트)와 최근 3개월 추이. `scripts/fetch-market.mjs` 가 갱신(깃허브 액션, 15분 간격 예약·실제 실행은 깃허브 사정에 따라 드물 수 있음)
- `data/tech.json` — 데이터 엔지니어링 도구(Spark·Delta·Iceberg·Airflow·dbt·Kafka·Flink 등) 최신 버전과 데이터 엔지니어 공고의 요구 기술 통계(3년차 기준). `scripts/fetch-tech.mjs` 가 갱신(깃허브 액션, 15분 간격 예약·실제 실행은 깃허브 사정에 따라 드물 수 있음)
- 회차의 `explainer` — 매 업데이트마다 '무슨 일 · 알아두면 좋은 것 · 어디에 영향'을 아주 쉽게 풀어 쓴 해설. 앱 오늘 화면 맨 위 '📖 오늘 소식, 아주 쉽게'
- `data/index.json` — 회차 목록(최신순). `scripts/build-index.mjs` 가 자동 생성
- `scripts/validate.mjs` — 회차 파일 검증 (스키마·출처 URL·길이·중복)
- `docs/routine.md` — 예약 작업이 따르는 **수집·요약 절차와 편집 원칙**
- `docs/regions.md` — 지역 목록과 권장 출처
- `app/` — 안드로이드 앱(Expo)

## 앱 (Android)
`app/` 은 Expo(React Native) 앱입니다. **저장소의 JSON 을 읽어 화면 템플릿에 적용**할 뿐이라 별도 서버도, AI API 비용도 없습니다.
- **내 관심사**(키워드를 직접 추가·삭제 → 캐시된 브리핑에서 그 주제 소식을 모아 보여 주고, 오늘 화면 상단에도 요약. 키워드는 기기에만 저장) · 오늘(최신 브리핑·지역별 요약) · 보관함(날짜별 회차, 검색) · 모아보기(주제별, 이슈 추적 타임라인, 지역 비교) · 저장(북마크+메모) · 설정
- 오프라인 읽기(SQLite 캐시), 변경 없으면 304(ETag), 새 브리핑 표시, 선택 알림(매일 정한 시각)
- 비공개 저장소로 바꾸면 설정에서 읽기 전용 GitHub 토큰을 입력하세요(기기 보안 저장소에만 저장)
- 개발: `cd app && npm install && npm test`, APK 는 GitHub Actions(**Build Android APK**)가 `app/` 변경 시 빌드해 Releases 에 올립니다

## 데이터 직접 확인
```bash
node scripts/validate.mjs        # 모든 회차 검증
node scripts/build-index.mjs     # data/index.json 재생성
npm test                         # 스크립트 테스트
```
앱이 읽는 주소: `https://raw.githubusercontent.com/hwet-j/world-brief/main/data/index.json`
