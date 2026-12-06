---
name: worldbrief-workflow
description: World Brief(뉴스·시세·엔지니어 소식 앱과 데이터 파이프라인)를 수정할 때 읽는 작업 규칙. 에디션 JSON, 수집 스크립트, 스케줄, 앱 탭 변경 전에 사용.
---

# World Brief 작업 규칙
- 구성: `scripts/`(수집·검증), `data/`(JSON), `docs/routine.md`(요약 루틴·톤 규칙), `app/`(Expo 앱, raw.githubusercontent JSON 을 읽음).
- 수집은 GitHub Actions (RSS·시세·기술 소식, 토큰 사용 없음). 요약은 Claude 구독 스케줄 작업이 `data/editions/<id>.json`, `data/index.json` 에 쓴다. API 키를 쓰지 않는다.
- 갱신 시각 하루 4회: 06:50 / 10:50 / 14:50 / 18:50 KST (am·md·pm·ev), 20~06시 갱신 없음. 시세는 06~20시 매시.
- 슬롯 id 규칙은 `scripts/lib.mjs` 의 `ID_RE`·`slotOfKstHour`, 앱은 `cmpId` 로 정렬. 바꾸면 앱·스크립트·검증을 함께 고친다.
- 데이터 파일: `market.json`, `tech.json`, `guides.json`(관심사), `digest.json`(ev 실행에서 생성). 스키마를 바꾸면 `scripts/validate.mjs` 도 같이.
- 요약 톤·분량은 `docs/routine.md` 를 따른다 (설명형 길이 제한은 `scripts/lib.mjs`). 기존 에디션은 새 실행 전까지 이전 톤 그대로.
- 모든 기사·정보에는 기준 시각을 표시한다.
- 확인: 루트와 `app/` 에서 test·typecheck·lint, `node scripts/validate.mjs`.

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
