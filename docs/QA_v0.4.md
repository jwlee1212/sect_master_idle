# v0.4 검증 방법

## 전투 애니메이션

`npm run atlas`는 원본 enemies.png의 적 4종을 256px 셀에 정렬하고 대기·이동·공격·피격마다 동작을 두 장씩 배치한다. 기존 자세에 높이와 상체 기울기 변화를 적용한다. 발 기준선은 셀 위에서 240px이다. 원본을 교체하면 scripts/atlas.mjs의 행과 열 경계를 먼저 확인한다.

## 모바일 화면

macOS에서 `npm ci`, `npx playwright install chromium`, `npm run test:visual` 순서로 실행한다. 320×640, 390×844, 430×932에서 난수와 시계를 고정하고 첫 전장과 장경각을 비교한다. 뽑기를 건너뛴 뒤 티켓 수와 음소거 전환도 검사한다. 변경된 화면을 검토한 후에만 `npm run test:visual -- --update-snapshots`로 기준을 갱신한다. 실기기의 노치와 백그라운드 복귀는 별도 검증한다.

## ElevenLabs

Node.js 22.9 이상과 FFmpeg가 필요하다. 프로젝트 루트의 .env.local에 ELEVENLABS_API_KEY를 설정하고 `npm run audio`를 실행한다. FFmpeg가 PATH에 없으면 FFMPEG 환경 변수에 실행 파일 경로를 지정한다. 신규 요청은 계정 크레딧을 사용한다. public/assets/audio에 있는 결과는 건너뛰고 .audio-cache에 보관한 원본은 재사용한다. 키와 원본 캐시는 커밋하지 않는다.

생성 후 개발 서버를 재시작하거나 다시 빌드한다. 첫 터치 후 전투 음악이 한 번만 시작되는지, 근접 공격과 합공이 구분되는지, 뽑기 건너뛰기와 정상 공개에서 봉인 해제음이 한 번씩 들리는지 확인한다. 음소거 상태로 백그라운드에 다녀와도 무음이 유지되어야 한다. MP3 부재 시 효과음은 기존 합성음을 사용한다.
