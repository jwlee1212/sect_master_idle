# 청운문 공동 작업 규칙

작업 전 git worktree list와 git status -sb로 경로와 브랜치를 확인한다. 현재 도구 전용 폴더가 아니면 해당 폴더로 이동한 뒤 작업한다. 기존 변경을 덮어쓰거나 다른 도구의 변경을 스테이징하지 않는다. 사용자 지시로 범위가 변경되면 먼저 이 표와 scripts/check-scope.mjs를 함께 갱신한다.

| 역할 | 폴더 | 브랜치 | 개발 / 미리보기 / 화면 검사 |
| --- | --- | --- | --- |
| 개발자 통합 | cheongunmun | main | 5173 / 4173 / 4179 |
| Codex | cheongunmun-codex | codex/m2a | 5174 / 4174 / 4180 |
| Antigravity | cheongunmun-antigravity | antigravity/m2a | 5175 / 4175 / 4181 |

## 파일별 편집 권한

- Codex는 src/engine, store, services, data, ui, audio와 tests, e2e, public/assets/audio, scripts/audio.mjs, docs/codex를 담당한다. React 마크업, 상호작용, 데이터와 테스트 기준 이미지도 포함한다.
- Antigravity는 src/render, src/styles, public/assets의 sprites·ui·fonts, scripts/art, 기존 atlas·build-ui-assets·doyun·trail 제작 스크립트와 docs/art를 담당한다. PixiJS 연출, CSS와 도트 리소스를 구현한다. 판정과 보상은 변경하지 않는다.
- 그 밖의 파일은 통합용 폴더에서 한 명이 관리한다. 기획서, 마일스톤, 공통 규칙, 패키지와 빌드 설정이 포함된다. 상대 영역은 읽기만 한다.

## M2A 인수인계

1. Codex가 연비의 영구 ID, 특성, 화면 상태, CSS 선택자와 리소스 경로를 docs/codex에 먼저 기록한다. 모집서 지급·저장, 6인 중 5인 편성, 연무장, 명단 및 입문 화면 동작을 구현한다.
2. Antigravity는 기존 도윤 규격에 맞춘 연비 초상화와 전투 8프레임, 모집·교체 화면 스타일과 전투 연출을 담당한다. 시안 및 연결 요청은 docs/art에 남긴다. 새 선택자나 데이터가 필요하면 상대 파일을 직접 수정하지 않는다.
3. 각 도구는 npm run check:scope 후 담당 파일만 명시해 커밋한다. 통합 요청에는 기준 커밋, 작업 커밋, 변경된 계약과 검사 결과를 기록한다. main에 직접 푸시하지 않는다.
4. 통합 담당은 사용자가 통합을 요청하면 최신 main 기준의 임시 통합 브랜치에서 Codex 기능과 Antigravity 시각 작업을 순서대로 병합한다. 타입 검사, 단위 테스트, 빌드, 모바일 화면 검사를 거쳐 결과를 확인하고 사용자 승인 범위에서 main에 반영한다. 기준 이미지 차이는 직접 검토한다.
5. 다음 회차는 각 작업 폴더에서 미커밋 변경이 없는지 확인하고 통합된 main에서 도구별 새 브랜치를 만든다. 진행 중 작업에 git reset, 일괄 stash, 강제 푸시를 사용하지 않는다.

## 환경

각 폴더에서 npm run dev 또는 npm run preview를 사용한다. 포트별 브라우저 저장 데이터는 서로 다르다. node_modules와 dist는 독립적이다. 원본 .env.local은 복사하지 않는다. 게임 실행에는 ElevenLabs 키가 필요 없다.

Git worktree는 작업 파일과 인덱스를 분리하며 커밋과 브랜치 목록은 공유한다. 새 PC에서는 main에서 두 worktree를 표의 폴더명과 브랜치로 만들고 각각 npm ci를 실행한다. 커밋 전 검사는 로컬 설정이며 권한 보안 장치가 아니다.
