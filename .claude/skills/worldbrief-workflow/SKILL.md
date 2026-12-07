---
name: worldbrief-workflow
description: World Brief(지역별 뉴스·시세·엔지니어 소식·관심사 가이드 앱과 데이터 파이프라인)를 수정할 때 읽는 작업 규칙. 에디션 JSON 스키마, 수집 스크립트, 스케줄, 앱 탭, 요약 톤 변경 전에 사용.
---

# World Brief 작업 규칙
## 구성
- `scripts/` 수집·검증(`fetch-rss`, `fetch-market`, `fetch-tech`, `candidates`, `compose`, `build-index`, `validate`, `lib.mjs`·`rss.mjs`), 테스트 `scripts/tests/*.test.mjs`.
- `data/` 산출물: `editions/<id>.json`, `index.json`, `market.json`, `tech.json`, `guides.json`(관심사), `digest.json`.
- `docs/` `schema.md`(에디션 스키마), `regions.md`(지역 코드), `routine.md`(요약 루틴·톤). 요약 방식을 바꾸면 이 문서와 `validate.mjs` 를 같이 고친다.
- `app/` Expo 앱: 탭 오늘/흐름/가이드/엔지니어/시세 등(`src/app/(tabs)`), `src/lib/`(guides, digest, tech, time `cmpId`, parse), `src/store.tsx`. 데이터는 raw.githubusercontent JSON 을 읽고 SQLite/kv 로 캐시.
- 워크플로: `fetch-edition.yml`(수집, 하루 4회+보완 시각), `fetch-market.yml`(매시), `fetch-tech.yml`, `validate.yml`, `build-apk.yml`.

## 파이프라인 규칙
- 수집은 GitHub Actions(토큰 없음). **요약은 Claude 구독 스케줄 작업**(`50 6,10,14,18 * * *` KST)이 `data/editions/<id>.json`·`data/index.json`(ev 실행은 `digest.json` 도)에 쓴다. API 키를 쓰는 방식으로 바꾸지 않는다.
- 슬롯: am/md/pm/ev, 갱신 06:50·10:50·14:50·18:50 KST, 20~06시 갱신 없음, 시세는 06~20시 매시. 슬롯 판정은 `slotOfKstHour`(<9 am, <13 md, <17 pm, 그 외 ev), 앱은 `cmpId` 로 정렬. 바꾸면 스크립트·검증·앱·워크플로 cron 을 함께 고친다.
- 스키마(`schemaVersion`)를 바꾸면 `docs/schema.md`, `validate.mjs`, 앱 파서(`src/lib/parse.ts`)를 같이 고치고 기존 에디션 호환을 확인한다. 기존 에디션은 새 실행 전까지 옛 톤·형식 그대로다.
- 모든 기사·정보에는 기준 시각(KST)을 표시한다. 설명형 분량 제한은 `scripts/lib.mjs`.
- 수집 대상 사이트가 막히면(0건) 원인을 확인하고 우회로를 만들되 로봇 차단을 뚫는 방식은 쓰지 않는다. `probe/*` 브랜치는 실험용.

## 확인
- 루트: `npm test`, `npm run validate`. 앱(`app/`): `npm test`(jest), `npm run typecheck`, `npm run lint`.
- 앱 변경은 `build-apk.yml` 이 만든 APK 로 반영된다(머지 후 main 빌드 확인).

## 커밋 / PR (반드시)
- 작성자는 정회창 / hwet-j (`81364742+hwet-j@users.noreply.github.com`). 로컬 git 설정이 다르면 `-c user.name=정회창 -c user.email=81364742+hwet-j@users.noreply.github.com` 로 지정.
- Claude 표기 금지: Co-Authored-By, 세션 링크, "Generated with" 문구, 모델 이름을 커밋·PR·코드 주석에 넣지 않는다.
- 브랜치 이름에 "claude" 금지. main 에 직접 푸시하지 않고 브랜치 → PR.
- GitHub 는 `gh api` REST 만 사용(GraphQL·`gh pr` 불가). 원격 브랜치 삭제 금지.
- PR 생성: `gh api repos/hwet-j/world-brief/pulls -f title=… -f head=… -f base=main -f body=…`
- CI 실패는 원인 분석 후 수정. 재실행은 1회까지. 테스트를 끄거나 건너뛰지 않는다.
- 사용자가 "머지해줘"라고 할 때만 머지: `gh api -X PUT repos/hwet-j/world-brief/pulls/N/merge -f merge_method=squash -f commit_title=…`
- 머지 후 main 빌드는 머지 커밋의 `head_sha` 로 찾아서 기다린다.

## 응답 방식
- 짧게. 시간은 KST. 확인한 것과 못 한 것을 구분하고, 실기기 확인이 없으면 한 줄로 밝힌다.
- 공식 문서 기준으로 답한다. 개인정보를 외부 서비스로 보내지 않는다.
