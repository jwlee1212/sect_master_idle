# 《장문인 키우기》 스타터 프로젝트

`TypeScript + Vite + React + Zustand + PixiJS v8 + Vitest + Capacitor` 기반 100% 바이브 코딩용 모바일 게임 초기 세팅입니다.

## 빠른 시작 (Mac / Windows)

```bash
# 1. 의존성 설치
npm install

# 2. 타입 체크 & 핵심 회귀 테스트 (v0.4 5대 규칙)
npm run typecheck
npm test

# 3. 개발 서버 실행 (브라우저 모바일 뷰 390x844 권장)
npm run dev
```

## 기존 도트 에셋 연결
기존 `battle-v6/assets/` 폴더 안의 이미지(`heroes.png`, `enemies.png`, `bamboo.png`, `actors.png`, `icons/` 등)를 `public/assets/sprites/`와 `public/assets/ui/`에 복사해 두면 바로 불러와 쓸 수 있습니다.

## 모바일 앱 빌드 (iOS / Android)

```bash
# 최초 1회 네이티브 프로젝트 생성
npx cap add ios
npx cap add android

# 코드 수정 후 앱 동기화
npm run cap:sync

# Xcode / Android Studio 열기
npx cap open ios
npx cap open android
```
