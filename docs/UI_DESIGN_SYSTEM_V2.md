# 《장문인 키우기》 UI 디자인 시스템 v2 가이드

## 1. 스타일 계층 구조 (`src/styles/`)

`src/main.tsx`에서 아래 순서로 임포트한다.

1. `tokens.css` — 팔레트, 4px 그리드 간격, 폰트 스택, 레이어(`z-index`), Safe Area, 애니메이션 시간
2. `typography.css` — 로컬 OFL 폰트(`Jua`, `Galmuri11`) `@font-face` 및 가독성 외곽선 유틸리티
3. `animations.css` — 버튼 눌림, 드로어 슬라이드, 팝업, 카운트업, 합공 배너, 봉인 해제, `prefers-reduced-motion` + `.reduced-motion`
4. `ui-kit.css` — 7종 입체 버튼(`.gbtn`), 무협 패널(`.gpanel`), 9-slice 희귀도 프레임(`.frame`), 진행 게이지(`.pbar`), 재화칩(`.res-chip`), 알림 배지(`.nbadge`)
5. `battle.css` — 상단 플레이어 HUD, 관문 현판, 보스 체력바, 좌우 바로가기, 5인 파티 바, 두루마리 QuestBar, 중앙 비급 강조 하단 5탭
6. `screens.css` — 드로어, 수련, 비급 서가, 강호, 문파/연무장 비교, 장부 DPS 그래프, 장경각 뽑기, 경지 돌파 모달

## 2. 컬러 팔레트

| 토큰 | 값 | 용도 |
|---|---|---|
| `--ink` | `#292334` | 2px 도트 외곽선, 버튼 바닥 그림자 |
| `--teal-dark` | `#153E3B` | 상단/하단 HUD 기본 배경 |
| `--jade` / `--jade-light` | `#287B67` / `#54B99A` | 확인·적용 버튼, 성장 게이지 |
| `--wood` / `--wood-dark` | `#96613D` / `#55372D` | 드로어 헤더, 바로가기 버튼, 두루마리 축 |
| `--hanji` / `--hanji-light` | `#F6E4B6` / `#FFF3D1` | 드로어 본문, 카드, 보조 버튼 |
| `--gold` / `--gold-hi` | `#FFBE43` / `#FFE896` | 수련/강화 CTA, 전투력, 선택 강조 |
| `--vermilion` | `#D94B3D` | 보스 인장, 재도전, 경지 돌파, 알림 배지 |
| `--rare-purple` | `#AB73EB` | 장경각 비급 뽑기 전용 Special 버튼 |

## 3. 공통 컴포넌트 (`src/ui/components/`)

- **`GameButton`**: `variant` (`gold | jade | vermilion | paper | wooden | special`), `size` (`sm | md | lg`), `block`, `selected`, `recommended`, `notify`.
- **`GamePanel`**: `tone` (`hanji | wood | jade | scroll`).
- **`GameIcon`**: `public/assets/ui/icons/{name}.png` 픽셀 선명도 유지 렌더링.
- **`ResourceChip`**: 숫자 증가 시 300ms 카운트업 + 강조 팝 애니메이션.
- **`ProgressBar`**: `tone` (`hp | mp | stage | xp | boss | debt`).
- **`HeroPortrait`**: 캐릭터 초상화, 등급 프레임, 장착 절기 미니 아이콘, 예약 번호, 합공 배지, 전투 불능 오버레이.
- **`QuestBar`**: 실제 다음 미돌파 관문과 최초 돌파 보상(`stages.json`)을 연결한 두루마리 목표 바.
- **`RewardItem` / `NotificationBadge` / `GameModal` / `BottomNavigation`**.

## 4. 폰트 및 라이선스 (`public/assets/fonts/`)

- **Jua** (`jua-korean-400-normal.woff2`, `jua-latin-400-normal.woff2`) — SIL OFL 1.1 (`JUA-OFL-LICENSE.txt`)
- **Galmuri11** (`Galmuri11.woff2`, `Galmuri11-Bold.woff2`) — SIL OFL 1.1 (`GALMURI-OFL-LICENSE.txt`)

## 5. 전투 연출 분리 원칙

- 시각 효과(히트스톱, 화면 흔들림, 무공별 VFX, 코인 비행)는 `src/render/BattleStage.tsx`에서만 처리하며 `engine.step(dt, rawDt)`의 10ms 고정 시뮬레이션 틱과 판정에 영향을 주지 않는다.
- 상단 HUD의 `연출 / 간소 ON` 버튼 또는 OS `prefers-reduced-motion` 설정으로 화면 흔들림과 보조 파티클을 즉시 끌 수 있다.
