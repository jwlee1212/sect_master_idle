# 《장문인 키우기》 v0.3.0 변경 내역 (AI 개발자 인수인계용)

## 요약

v0.2.0의 코어 전투·진행·저장 안정성(기존 107개 테스트)을 100% 보존하면서 UI 디자인 시스템 v2, 로컬 OFL 폰트, 8프레임 영웅 스프라이트, PixiJS v8 타격감·무공별 VFX, 전체 화면 리디자인, 장경각 뽑기 개편을 완료했다.

## 신규 추가 파일

### 에셋 & 폰트
- `public/assets/sprites/heroes_v2.png` — 5인×8프레임(`2048×1280`, `256×256` 셀, 발 바닥 `y=240` 정렬) 투명 스프라이트 시트
- `public/assets/sprites/pavilion_bg.png` — 장경각 비급 뽑기 전용 9:16 도트 배경(`540×960`)
- `public/assets/fonts/Galmuri11.woff2`, `Galmuri11-Bold.woff2`, `GALMURI-OFL-LICENSE.txt`
- `public/assets/fonts/jua-korean-400-normal.woff2`, `jua-latin-400-normal.woff2`, `JUA-OFL-LICENSE.txt`

### 엔진 & 유틸리티
- `src/engine/combatPower.ts` — 순수 함수 기반 전투력 계산(`calcHeroPower`, `calcPartyPower`, `calcTrainingPowerDelta`, `calcBookStarPowerDelta`)
- `src/ui/utils/format.ts` — 재화·전투력 포맷, 비급 효과 요약, 합공 연계 분석(`analyzeComboLinks`)

### 디자인 시스템 v2 CSS
- `src/styles/tokens.css`, `src/styles/typography.css`, `src/styles/animations.css`, `src/styles/battle.css`, `src/styles/screens.css`

### 공통 React 컴포넌트
- `src/ui/components/GameButton.tsx`
- `src/ui/components/GamePanel.tsx`
- `src/ui/components/GameIcon.tsx`
- `src/ui/components/ResourceChip.tsx`
- `src/ui/components/ProgressBar.tsx`
- `src/ui/components/HeroPortrait.tsx`
- `src/ui/components/QuestBar.tsx`
- `src/ui/components/RewardItem.tsx`
- `src/ui/components/NotificationBadge.tsx`
- `src/ui/components/GameModal.tsx`
- `src/ui/components/BottomNavigation.tsx`

### 테스트 & 문서
- `tests/v03_ui_systems.test.ts` — 신규 7개 테스트(전투력, 강화 전후 델타, 포맷, 합공 상태, 뽑기 단일 차감, 시뮬레이션 비간섭)
- `docs/UI_DESIGN_SYSTEM_V2.md`, `docs/CHANGELOG_v0.3.md`, `docs/QA_v0.3.md`

## 수정된 기존 파일

- `package.json` — 버전 `0.2.0` → `0.3.0`
- `src/main.tsx` — 디자인 시스템 v2 CSS 6종 임포트
- `src/styles/ui-kit.css` — 입체 7종 버튼, 패널, 진행 게이지, 재화칩, 모달 시스템으로 확장
- `src/engine/battleEngine.ts` — `RuntimeHero`에 시각 전용 `atkTotal`, `ultAnim` 추가 및 `VfxItem`에 `combo_link`, `death_puff`, `skillId` 추가 (전투 수치·판정 변경 없음)
- `src/engine/skills.ts` — 무공별 `skillId` 태그 및 합공 발동 시 시각 전용 `combo_link` 빔 추가
- `src/render/BattleStage.tsx` — `heroes_v2.png` 8프레임 애니메이션, 발 앵커 `(0.5, 240/256)`, 캐릭터 시각 크기 상향, 시각 전용 히트스톱·흔들림, 무공별 VFX, 코인 비행 연출, `reducedMotion` 지원
- `src/ui/App.tsx`, `src/ui/components/ResourceBar.tsx`, `src/ui/components/PartyBar.tsx`
- `src/ui/screens/BattleScreen.tsx`, `TrainingScreen.tsx`, `BookScreen.tsx`, `StageScreen.tsx`, `SectScreen.tsx`, `LedgerScreen.tsx`
- `src/ui/GachaScreen.tsx`
- `README.md`

## 보호된 불변 규칙 (v0.2.0 그대로 유지)

- 10ms 고정 전투 틱, 피해 공식, 파갑 5.0초 경계, 합공 1회 제한 및 추가 침 연쇄 방지, 공격 대상 선택, 사망 처리
- 수련 비용/성장 수치, 비급 전수/숙련/뽑기 확률, 오프라인 12시간 정산 상한, `save_v1` 저장·백업·호환성, 편성 프리셋, 연무장 시뮬레이션
