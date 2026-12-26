# 《장문인 키우기》 프로젝트 규칙서 (AI 바이브 코딩 기준서)

> 1인 개발자가 Gemini, Codex, ElevenLabs를 활용해 개발과 검증을 진행한다. 현재 구현과 다음 버전의 설계를 구분한다.
> **사용법**: 새 코딩·기획·아트 세션을 열 때마다 이 문서를 최상단 컨텍스트로 제공한다.

---

## 1. 프로젝트 정체성 및 불변 규칙

- **게임명**: 《장문인 키우기》 (세로 9:16 방치형 수집 전략 RPG)
- **v0.6 핵심 경험**은 강호를 유람하며 제자를 모집하고, 비급을 전수해 합공을 만들고, 청운문에 돌아와 문파를 재건하는 것이다.
- [v0.6 기획서](docs/GAME_DESIGN_v0.6.md)와 [마일스톤](docs/MILESTONES_v0.6.md)을 개발 기준으로 삼는다. 기존 2인용 초안의 고정 명단·비급 중심 모집 규칙은 이 기준으로 대체한다.
  1. 장문인은 화면 밖 플레이어 본인이다. 초상화·아바타·전투 유닛으로 등장하지 않는다. v0.6은 도윤·유진·백호·소연·아린으로 시작하는 제자 5인 편성이다. 기존 계정의 제자와 비급을 보존한다.
  2. 주요 수집은 산문 영웅 모집, 보조 수집은 장경각 비급 뽑기다. 모집서와 비급권을 구분한다.
  3. 싱글 플레이, 로컬 저장, 1장 10관문에서 유람·영입·교체·재건을 먼저 검증한다.
  4. 분위기는 밝고 유쾌한 생활 무협(생활 코미디 7 : 진지한 무협 3).

---

## 2. 확정 기술 스택 및 아키텍처 경계

### 2.1 기술 스택

| 영역 | 확정 기술 | 비고 |
|---|---|---|
| 언어 · 빌드 | `TypeScript` + `Vite` | Strict 모드 필수 (`noImplicitAny`, `strictNullChecks`) |
| 전투 렌더링 | `PixiJS v8` (WebGL/WebGPU GPU 가속) | 60fps 기준, ADD 블렌딩·스프라이트 아틀라스·파티클 풀링 |
| UI · 상태 관리 | `React` + `Zustand` + 기존 `ui-kit` CSS | 5탭·드로어·팝업 상태 동기화 일원화 |
| 자동 검증 | `Vitest` | 전투 공식·합공 경계·오프라인 정산 회귀 테스트 |
| 스토어 패키징 | `Capacitor` (`@capacitor/ios`, `@capacitor/android`) | 웹 테스트 배포 + iOS/Android 스토어 빌드 겸용 |
| 추후 상용 SDK | `RevenueCat` (IAP), `@capacitor-community/admob` | 1장 검증 완료 후 단계적 연동 |

### 2.2 폴더 구조 및 의존성 금지 규칙

```text
cheongunmun/
├── PROJECT_RULES.md        # 본 문서 (AI 세션 필수 컨텍스트)
├── src/
│   ├── data/               # 순수 JSON 데이터 (heroes, books, stages, balance)
│   ├── engine/             # 순수 TS 전투·합공·수련·정산 로직 (React/DOM/Canvas 금지)
│   ├── store/              # Zustand 스토어 + save_v1 직렬화/로컬 저장
│   ├── render/             # Canvas 2D 전장·도트 스프라이트·VFX 렌더러
│   ├── ui/                 # React 컴포넌트 (HUD, 초상화, 수련, 장경각, 강호, 장부)
│   └── audio/              # 사운드 매니저 (BGM/SFX/Voice 재생·음소거·볼륨)
├── tests/                  # Vitest 단위/회귀 테스트
├── public/
│   └── assets/
│       ├── sprites/        # heroes, enemies, bamboo, actors 등 도트 시트
│       ├── ui/             # ui-kit 9-slice 패널, 버튼, 아이콘
│       └── audio/          # sfx/, bgm/, voice/ (ElevenLabs 산출물)
└── capacitor.config.ts
```

**하드 가드레일 (모든 AI 코딩 에이전트 필수 준수)**
1. **`src/engine/` 순수성 유지**: `src/engine/` 내부에서는 `window`, `document`, `React`, `Canvas`, `Audio`를 절대 참조하지 않는다. 모든 시간 판정은 인자로 전달된 `dt`(전투 누적 시간)로만 계산한다. (배속 무관 동일 판정 및 목인장 20초 동일 시드 비교 대련 보장)
2. **수치 하드코딩 금지**: 캐릭터 스탯, 비급 계수, 관문 웨이브, 수련 비용은 반드시 `src/data/*.json`에서 읽는다.
3. **UI의 로직 침범 금지**: `src/ui/`는 피해 계산·합공 판정·정산 수식을 직접 계산하지 않고 `src/store/` 액션과 계산된 상태만 호출한다.
4. **금지 브라우저 API**: `alert()`, `confirm()`, `prompt()` 사용 금지. 모든 확인·안내는 인게임 모달 또는 토스트로 구현한다. `localStorage`는 반드시 `try/catch`로 감싼다.

---

## 3. AI 3종 역할 분담 및 협업 규칙

작업 폴더, 편집 범위, 통합 절차는 [AGENTS.md](AGENTS.md)를 우선한다.

### 3.1 Antigravity (Gemini) — 기획 · 아트/UI 시안 · 멀티모달 검수 · 대용량 문맥 분석
- **담당 업무**
  - PixiJS 렌더링, CSS, 도트 리소스 및 시각 효과 구현.
  - 기획서 검토, 밸런스 검산, 스테이지·비급 데이터 테이블 초안 작성.
  - 도트 캐릭터·배경·아이콘·화면 UI 시안 생성 및 시각적 일관성 검수.
  - 실제 실행 화면 스크린샷을 보고 UI 겹침·가독성·톤앤매너 이탈 점검.
- **아트·UI 생성 고정 프롬프트 규칙**
  - 색상 팔레트 고정: `#1F5C55`(짙은 청록), `#262633`(2px 외곽선), `#31857B`(옥색), `#FFCB66`(금황), `#FFF2CE`(한지 크림), `#E85648`(홍색).
  - **담백한 실무 톤 강제 문구**: `"crisp 2D pixel-art, 2px dark outlines (#262633), clean flat 2-tone shading, NO soft airbrushed glows, NO lens flares, NO golden sparkle clutter, NO ornate 3D wood gradients"`.

### 3.2 GPT (ChatGPT / Codex) — 코어 코딩 · 테스트 작성 · 빌드 디버깅
- **담당 업무**
  - `src/engine/`, `src/store/`, `src/services/`, `src/ui/` TypeScript 구현 및 리팩터링.
  - `tests/` Vitest 단위 테스트 작성 및 엣지 케이스 검증.
  - Vite 빌드 오류, TypeScript 타입 에러, Capacitor iOS/Android 네이티브 설정 트러블슈팅.
- **바이브 코딩 프롬프트 규칙**
  - **1 프롬프트 = 1 모듈(또는 1 기능)**: 전투 로직 수정과 UI 레이아웃 수정을 한 번에 섞어 요청하지 않는다.
  - 요청 끝에는 항상 완료 조건을 붙인다: `"수정 후 npx tsc --noEmit 과 npm test 가 모두 통과하도록 검증하고, 변경된 파일 목록과 요약만 보고해줘."`
  - 데이터 구조 변경 시 `src/data/` JSON 스키마와 `src/services/saveService.ts`를 함께 갱신하게 지시한다.

### 3.3 ElevenLabs — 효과음(SFX) · BGM · 짧은 기합 보이스
- **담당 업무**
  - 전투 타격음·무공 효과음(SFX), UI 피드백음, 대나무 숲길/문파 루프 BGM, 제자 절기 발동 시 짧은 기합·한마디 보이스(선택).
- **오디오 제작 및 네이밍 규격**
  - **포맷**: iOS WebView + Android 호환성을 위해 **MP3 (44.1kHz, SFX 128kbps 모노 / BGM 160kbps 스테레오)**로 통일한다.
  - **후처리 필수**: 앞뒤 무음 구간 트리밍(특히 타격 SFX는 0ms 즉시 발음), 음량 정규화(`-14 LUFS` 기준, UI음은 전투음보다 `-4dB` 낮게).
  - **길이 제한**: 일반 타격/UI SFX `0.15~0.5초`, 절기 SFX `0.6~1.5초`, 보이스 `0.8~1.5초`.
  - **파일 네이밍 규칙**
    - `public/assets/audio/sfx/sfx_ui_click.mp3`, `sfx_ui_upgrade.mp3`, `sfx_ui_gacha_open.mp3`
    - `public/assets/audio/sfx/sfx_atk_slash.mp3`, `sfx_atk_dart.mp3`, `sfx_skill_pagap.mp3`, `sfx_skill_heal.mp3`, `sfx_combo_trigger.mp3`, `sfx_boss_slam.mp3`, `sfx_coin.mp3`
    - `public/assets/audio/bgm/bgm_bamboo_battle.mp3`, `bgm_sect_home.mp3`
    - `public/assets/audio/voice/vo_master_ult.mp3`, `vo_baekho_ult.mp3`, `vo_soyeon_ult.mp3`
  - **SFX 프롬프트 템플릿**: `"Clean punchy 2D martial arts RPG sound effect, [동작 묘사], dry studio mix, no background music, crisp attack, short decay under 1 second"`.

---

## 4. 핵심 게임 로직 및 세이브 데이터 불변 규칙

### 4.1 전투 및 합공 판정 (테스트 고정 대상)
- 피해 공식: `max(1, ATK * mult * (100 / (100 + effDEF)) * bonusMult)`
- `파갑`: 적중 순간부터 전투 시간 기준 **5.0초 미만** 유지(`effDEF = DEF * 0.4`, 동일 시각에는 파갑 부여를 먼저 처리).
- `틈새를 꿰는 침`: 파갑 중 `추혼침` 첫 유효타 적중 시 시전당 **정확히 1회** 추가 침 1발 발사(5성은 2발). 추가 침은 새 합공을 유발하지 않는다.
- `방패 너머 한 수`: 파갑 중 `삼재검법` 마지막 베기 적중 시 직선 뒤쪽 적 1명 추가 타격(5성 관통과 합산 시 최대 2명).

### 4.2 로컬 저장 예시 (`save_v1` 초기 발췌)

실제 저장 형식은 `src/engine/types.ts`와 `src/services/saveService.ts`를 따른다. v0.6 전환 시 기존 저장본을 보존하고 변환과 복구를 검증한다.
```json
{
  "version": 1,
  "savedAt": 1766700000000,
  "resources": { "silver": 32, "xp": 0, "tickets": 0, "debt": 30000 },
  "realm": 0,
  "train": { "sword": 0, "hp": 0, "qi": 0 },
  "stage": { "current": 1, "maxCleared": 0, "autoChallenge": true },
  "presets": { "active": 0, "list": [] },
  "books": {},
  "codex": { "needle": 0, "pierce": 0 },
  "patrol": { "lastSettledAt": 1766700000000, "silverFrac": 0, "xpFrac": 0 }
}
```
- **오프라인 정산**: `lastSettledAt` 기준으로 계산하되 **최대 12시간(43,200초)** 상한을 둔다. 수령 즉시 `lastSettledAt`을 갱신해 중복 지급을 원천 차단한다.
- **저장 시점**: 수련 강화, 비급 뽑기/전수/숙련, 관문 최초 돌파, 정산 수령, 앱 백그라운드 전환(`@capacitor/app`의 `appStateChange`) 시 즉시 저장한다.

---

## 5. 바이브 코딩 작업 루틴 (Definition of Done)

모든 코드 변경은 아래 4단계를 통과해야 완료로 본다.

1. **작업 전 커밋 확인**: 깨끗한 `git status`에서 시작한다. 기능이 꼬이면 고치려 들지 말고 바로 되돌린다.
2. **정적 검증**: `npx tsc --noEmit` 통과 (타입 에러 0건).
3. **핵심 회귀 테스트**: `npm test` 통과. 아래 5개 테스트는 삭제 금지.
   - 파갑 경계 테스트 (`3.0초` 부여 → `7.99초` 합공 발동 / `8.00초` 미발동)
   - 합공 1회 제한 및 추가 침 연쇄 방지 테스트
   - 13시간 복귀 시 12시간 상한 정산 + 즉시 재실행 시 중복 지급 0원 테스트
   - 편성 1↔2 전환 시 비급 복제 불가 및 기존 예약 정리 테스트
   - 1장 은자 검산 (시작 32 + 확정 550 = 582냥으로 수련 4/3/3 + 현판 100냥 충족)
4. **모바일 뷰 확인**: `390×844` 세로 화면에서 텍스트 줄바꿈 깨짐·버튼 겹침·상하단 Safe Area 침범 여부 확인.

**Git 커밋 접두사**: `feat:`(기능), `fix:`(버그), `data:`(밸런스/JSON), `art:`(스프라이트/UI), `audio:`(ElevenLabs 사운드), `test:`(검증).

---

## 6. 스토어 출시(Capacitor) 필수 체크리스트

- **안전 영역**: 상단 HUD와 하단 5탭에 `env(safe-area-inset-top)`, `env(safe-area-inset-bottom)` 패딩 적용.
- **화면 고정**: 세로 모드 고정(`portrait`), 핀치 줌·텍스트 선택·롱프레스 컨텍스트 메뉴 차단.
- **오디오 정책**: iOS Safari/WKWebView 제약 대응을 위해 첫 사용자 터치 시 `AudioContext` 언락, 앱 백그라운드 진입 시 BGM 일시정지 및 복귀 시 재개.
- **스토어 심사 대비**: 오프라인 실행 가능 여부 확인, 개인정보 처리방침 URL 준비(광고/결제 SDK 추가 시 필수), Android 64비트 `.aab` 및 iOS Xcode Archive 테스트 기기 실구동 검증.

---

## 7. 모바일 실기기 성능 및 발열 가드레일 (PixiJS v8 + Capacitor)

- **스프라이트 아틀라스**: 도트 캐릭터·VFX 프레임은 개별 PNG 대신 아틀라스 시트로 묶어 드로우콜을 최소화한다.
- **파티클 풀링**: 타격 스파크·은화·꽃잎 파티클은 매 프레임 `new` 생성하지 않고 풀(Pool)에서 재사용한다.
- **백그라운드 일시정지**: `@capacitor/app`의 `appStateChange`에서 `isActive === false`가 되면 PixiJS Ticker와 BGM을 즉시 정지하고 `save_v1`을 저장한다.
- **저사양 메모리 해제**: 씬 전환 시 사용하지 않는 임시 텍스처·필터는 `destroy()`로 해제한다.
