# bassroom. v0.2

베이스 전용 React + TypeScript + Vite 웹 앱. 4·5·6현 자동/수동 튜닝, 커스텀 프리셋, 기준음·감도·허용 오차 설정, 로컬 마이크 처리 및 데모를 제공한다. UI는 기존 독자적 그래파이트 헤드스톡 시안을 유지한다.

## 개발

Node.js 20.19 이상 (권장 22 또는 24 LTS).

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run benchmark
npm run build
```

`dist/`가 웹 정적 배포 결과물이다. 브라우저에서 마이크를 사용하려면 실제 배포 사이트는 HTTPS를 사용해야 한다. 로컬 개발 서버는 `localhost` 예외가 적용된다. 앱은 사용자 요청으로만 마이크를 켜고 앱을 숨기거나 닫을 때 해제하며 녹음 파일 저장 및 서버 업로드를 하지 않는다.

개발 서버 주소는 일반적으로 `http://localhost:5173/`이다. 프로덕션 배포는 `npm run build` 이후 `dist/`만 정적 호스팅에 올린다. 별도의 Node.js 서버를 실행할 필요는 없다. PWA 및 마이크 테스트를 위해서는 HTTPS 배포 주소에 직접 접속한다.

## 설계

| 계층                           | 역할                                                   |
| ------------------------------ | ------------------------------------------------------ |
| `src/domain`                   | MIDI/주파수/센트, 배음 분석과 YIN 검출, 타입과 검증    |
| `src/application`              | 포트 인터페이스, 튜닝 세션, Zustand 상태 및 유스케이스 |
| `src/infrastructure`           | Web Audio, 브라우저 저장소, PWA 등록 및 SW             |
| `src/components` / `src/pages` | 튜너, 헤드스톡, 프리셋, 설정 React UI                  |
| `src/styles`                   | 공통 테마와 화면 별 CSS                                |
| `tests`                        | 합성 저음 벤치마크, 검출기·세션 테스트, 브라우저 검증  |
| `native`                       | 별도 의존성의 Capacitor iOS 래퍼                       |

PWA의 서비스 워커는 빌드 시 실제 Vite 출력 파일에 맞는 버전 해시와 캐시 목록을 생성한다. 첫 정상 로드 및 캐시 완료 이후 오프라인 사용을 목표로 하며 실제 기기의 설치·오프라인 동작은 테스트가 필요하다. `vite preview`는 프로덕션 서버가 아니라 로컬 확인용이다.

라우팅은 튜닝 화면을 유지하는 대화상자 상태로 처리한다. 페이지 수가 늘어날 때 React Router를 도입할 수 있도록 화면 컴포넌트를 분리했다. 독립적인 화면별 CSS를 사용하며 아직 CSS Modules 도입은 필수 사항이 아니다. 현재 PWA 플러그인은 별도 외부 패키지 대신 실제 빌드 자산 목록을 생성하는 단순 Vite 플러그인이다.

## iOS (다음 단계)

macOS, Xcode, 지원 Node 버전이 필요하다. 웹 빌드 완료 후:

```sh
cd native
npm install
npm run add:ios
npm run sync
npm run open
```

Xcode App Target의 Info에서 `NSMicrophoneUsageDescription`을 추가하고 물리 iPhone에서 권한 및 피치 정확도를 검증한다. 예시 설명: `베이스의 음정을 확인하기 위해 마이크를 사용합니다.` 앱 ID 및 Apple 서명 팀을 선택한 뒤 실기기와 TestFlight를 검토한다.

`AudioEngine` 포트 및 `createAudioEngine` 팩토리로 Swift AVAudioEngine 기반 구현체를 삽입할 수 있다. 현재 실제 네이티브 플러그인 및 iOS 빌드/서명/배포는 미완성이다. 네이티브 햅틱·오디오 인터럽션·백그라운드 복귀·설정 저장 어댑터도 실기기에서 후속 검증한다.

## 검증 범위

[저음 검출 개선과 검증 기록](docs/bassroom-pitch-validation.md)에 참고 논문, 합성 신호 구성과 측정 한계를 정리했다. `npm run benchmark`로 현재 검출기를 측정한다. 브라우저 테스트에서 `WEAK_BASS=1`을 설정하면 기본음이 없는 작은 E1 신호를 사용한다.

합성 신호를 이용한 단위 테스트는 일렉트릭 베이스/앰프/실내 노이즈 및 실제 iPhone 마이크 테스트를 대체하지 않는다. 낮은 기본음 검출은 마이크의 주파수 응답과 배음에 따라 오인할 수 있으므로 실연 테스트 후 알고리즘을 조정한다. 사용자 정의 프리셋 및 설정은 기기 데이터로 저장되며 기기 간 동기화는 하지 않는다.

### 브라우저 스모크 테스트

`tests/browser-smoke.cjs`는 프로덕션 빌드에 대해 반응형 UI, 데모, 프리셋 변경, 커스텀 저장, 모의 E1 마이크 입력, 설정 변경 및 오프라인 재로딩을 확인한다. Playwright를 개발 의존성으로 설치한 상태에서 Chrome 실행 파일 경로를 `CHROME_PATH` 환경 변수로 지정하거나 Playwright Chromium을 설치한다. `npm run preview`를 실행한 뒤 `node tests/browser-smoke.cjs`로 확인할 수 있다. 네트워크가 제한된 환경에서는 `INTERCEPT=1`로 정적 파일의 라우팅만 테스트하며 실제 서비스 워커 설치 및 오프라인 재접속은 생략한다.
