# 《장문인 키우기》 v0.6.0 M1 · 이동형 강호 유람과 대숲 길목

`TypeScript + Vite + React + Zustand + PixiJS v8 + Vitest + Capacitor` 기반 세로형(9:16) 자동 전투 무협 수집 전략 RPG입니다. 1장 10개 관문과 제자 5인 편성(도윤·유진·백호·소연·아린), 무공 비급 수집·전수·합공, 1-1~1-2 이동형 대숲 유람 시제품을 지원합니다.

장문인은 플레이어 본인입니다. 새 제자 도윤이 첫 번째 칸의 비급과 예약을 이어받고 매 무리 시작 시 4초간 최대 체력 10% 보호막을 얻습니다. 전용 도트는 `node scripts/doyun.mjs`, 대숲 이정표·전경 소품은 `node scripts/trail.mjs`로 생성합니다.

## v0.6 개발 계획

[v0.6 기획서](docs/GAME_DESIGN_v0.6.md) · [1인 개발 마일스톤](docs/MILESTONES_v0.6.md)

## 빠른 시작 (Mac / Windows)

```bash
# 1. 의존성 설치
npm ci

# 2. 타입 체크, 회귀 테스트(140개), 배포 빌드
npm run typecheck
npm test
npm run build

# 3. 개발 서버 실행 (모바일 뷰 390x844 권장)
npm run dev
```

## v0.5.0 P0 주요 변경 사항

- 외공·내공·신법·절기를 각 5종으로 확장했습니다. 장경각에서 비급을 뽑고 서가에서 효과와 추천 제자를 확인하세요.
- 전장 하단 두루마리와 장부에서 성장 과제 30개의 진행도와 보상을 확인할 수 있습니다. 합공 도감에서 연계에 쓰이는 비급을 누르면 상세 화면으로 이동합니다.
- 합공은 7종입니다. 실전과 연무장에서 같은 판정을 사용하며 실전 기록만 도감에 남습니다.
- 접속 중과 방치 중의 순찰 단가를 통일했습니다. 관문 최초 보상, 신규 비급 보장, 공동 수련비, 등급별 숙련비도 조정했습니다.
- 기존 저장 파일은 첫 실행 때 변환합니다. 자세한 내용은 [1장 성장과 경제 검증](docs/QA_v0.5.md)을 참고하세요.

## v0.4.0 주요 변경 사항

- 적 4종에 8프레임 애니메이션을 적용하고 영웅과 발 기준선을 통일했습니다.
- ElevenLabs로 만든 전투 음악과 타격·합공·봉인 해제 효과음을 첫 터치부터 로컬에서 재생합니다. 게임 실행에 API 키는 필요 없습니다.
- [모바일 시각 회귀 테스트와 에셋 제작 방법](docs/QA_v0.4.md)을 참고하세요.

## v0.3.0 주요 변경 사항

- **UI 디자인 시스템 v2**: `tokens.css`, `typography.css`, `animations.css`, `ui-kit.css`, `battle.css`, `screens.css` 6계층 구조와 재사용 컴포넌트(`GameButton`, `GamePanel`, `GameIcon`, `ResourceChip`, `ProgressBar`, `HeroPortrait`, `QuestBar`, `RewardItem`, `NotificationBadge`, `GameModal`, `BottomNavigation`) 구축.
- **로컬 OFL 게임 폰트**: 상업용 임베딩이 허용된 `Jua`·`Galmuri11` WOFF2 및 공식 OFL 라이선스를 `public/assets/fonts/`에 로컬 탑재.
- **메인 전투 화면 & 상단 HUD**: 장문인 초상화, 문파명·경지, 순수 함수 기반 **전투력(`combatPower.ts`)**, 독립 카운트업 재화칩(은자·수련치·뽑기권), 무협 관문 현판 + 전용 **보스 체력바**, 좌우 바로가기, 합공 연계 표시 파티 바, 두루마리형 목표 바, 중앙 비급 강조 하단 5탭 적용.
- **8프레임 영웅 스프라이트 & 전투 타격감**: `heroes_v2.png`(5인×8프레임, 발 기준선 `y=240` 통일), 무공별 고유 VFX(파갑권·추혼침·삼재검법·매화검법·회춘결), 합공 기운 연결 빔, 시각 전용 히트스톱/미세 흔들림, 적 처치 연기·은화 비행 연출 적용(전투 시뮬레이션 판정 100% 분리).
- **장경각 비급 뽑기 개편**: 전용 도트 배경(`pavilion_bg.png`), 다단계 봉인 해제 연출(건너뛰기 지원), 단일 `doGacha()` 호출 보장으로 중복 차감 방지.
- **서브 화면 & 경지 돌파**: 수련 예상 전투력 증가량·경지 돌파 연출 모달, 비급 서가 2열 카드 그리드·다음 성 효과·전수 예약 안내, 강호 최초 보상 표시, 청운문 빚 상환 게이지·연무장 그래프 비교, 장부 기여도 막대 그래프 적용.

## 문서 안내

- 프로젝트 규칙서: `PROJECT_RULES.md`
- UI/UX 제작 및 검수 규칙서: `docs/UI_RULES.md`
- UI 디자인 시스템 v2 가이드: `docs/UI_DESIGN_SYSTEM_V2.md`
- v0.3.0 변경 내역: `docs/CHANGELOG_v0.3.md`
- v0.3.0 QA 검증 보고서: `docs/QA_v0.3.md`
- v0.4.0 검증 방법: `docs/QA_v0.4.md`

## 모바일 앱 빌드 (iOS / Android)

```bash
npx cap add ios
npx cap add android
npm run cap:sync
npx cap open ios
npx cap open android
```
