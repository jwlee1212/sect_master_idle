# 《장문인 키우기》 v0.3.0 QA 검증 보고서

## 1. 자동 검증 결과 (실행 완료)

| 항목 | 명령 | 결과 |
|---|---|---|
| TypeScript 엄격 타입 체크 | `npm run typecheck` | 통과 (에러 0건) |
| 기존 v0.2.0 회귀 테스트 | `npm test` | 7개 파일 107/107 통과 |
| 신규 v0.3.0 UI 시스템 테스트 | `npm test` (`tests/v03_ui_systems.test.ts`) | 7/7 통과 (합계 114/114) |
| 프로덕션 번들 빌드 | `npm run build` | 통과 (`vite build` 2.19s, 에러 0건) |

## 2. 신규 테스트 검증 항목 (`tests/v03_ui_systems.test.ts`)

- `calcHeroPower` / `calcPartyPower` 결정적 계산 및 수련·성급·경지 상승 시 단조 증가 검증
- `calcTrainingPowerDelta` / `calcBookStarPowerDelta` 예상 증가량과 실제 강화 후 전투력 차이 100% 일치 검증
- `formatAmount` / `formatPower` 소액·10만 이상 축약·0·음수 경계값 검증
- `analyzeComboLinks` 파갑권 → 추혼침 예약 순서 일치/역순 판별 검증
- 8종 전체 비급 효과 요약 및 합공 태그 안내 검증
- `doGacha()` 단일 호출 뽑기권 차감 및 0장 방어 검증
- 시각 전용 애니메이션/VFX 메타데이터 추가 후 `practice()` 20초 모의전 결정성 동일 검증

## 3. 환경 제약 및 수동 확인 필요 항목

- 현재 실행 환경에는 Chromium/Playwright 헤드리스 브라우저가 설치되어 있지 않아 자동 E2E 스크린샷 캡처 및 실기기 FPS 측정은 수행하지 못했습니다. (측정하지 않은 FPS 수치는 보고하지 않습니다.)
- 개발 서버(`npm run dev`) 또는 프로덕션 프리뷰(`npm run preview`)를 브라우저 모바일 뷰(`390×844`, `320×640`, `430×932`)에서 열어 아래 항목을 직접 확인하는 것을 권장합니다:
  1. 8프레임 영웅 동작 전환 및 발 바닥 정렬
  2. 보스 등장 시 전용 보스 체력바 및 강타 예고 집결 회피
  3. 장경각 뽑기 연출(1.75초) 중 건너뛰기 및 즉시 재뽑기
  4. 경지 돌파 모달 연출 및 새로고침 후 저장 복원
  5. iOS/Android 실기기 Safe Area(노치·홈 인디케이터) 및 백그라운드 일시정지

## 4. 향후 v0.4 개선 후보

- 적군 스프라이트(`enemies.png`) 역시 `heroes_v2.png`와 동일하게 8프레임 및 발 기준선(`y=240`) 통일 확장
- ElevenLabs 기반 전용 타격·합공·장경각 봉인 해제 MP3 SFX/BGM 교체
- Playwright 모바일 뷰포트(320~430px) 자동 시각 회귀 테스트 파이프라인 추가
