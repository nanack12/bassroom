# bassroom. v0.2

베이스 전용 React + TypeScript + Vite 웹 앱. 4·5·6현 자동/수동 튜닝, 커스텀 프리셋, 기준음·감도·허용 오차 설정, 로컬 마이크 처리 및 데모를 제공한다. 설정에서 헤드 모양과 도색, 지판, 하드웨어, 좌우 방향을 선택할 수 있다.

[bassroom. 웹 튜너 열기](https://nanack12.github.io/bassroom/)

iPhone에서는 Safari로 웹 튜너를 열고 공유 메뉴에서 홈 화면에 추가할 수 있다. `main`에 푸시하면 GitHub Actions가 같은 커밋에서 웹 앱과 Chrome 확장 프로그램을 빌드하고 두 결과물을 한 번에 GitHub Pages에 배포한다.

[Chrome 확장 프로그램 ZIP 다운로드](https://nanack12.github.io/bassroom/bassroom-chrome.zip). 압축을 풀고 `chrome://extensions`에서 개발자 모드를 켠 뒤 **압축해제된 확장 프로그램을 로드합니다**를 눌러 `manifest.json`이 들어 있는 폴더를 선택한다.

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

## iOS

`native/ios`에 Capacitor 8과 Swift Package Manager를 사용하는 Xcode 프로젝트가 있다. 배포 대상은 iOS 15 이상이며 빌드에는 macOS, Xcode 26 이상, Node.js 22 이상이 필요하다. 저장소 루트에서 다음 명령을 실행한다.

```sh
npm ci
npm --prefix native ci
npm run native:sync
npm --prefix native run open
```

`native:sync`는 웹 앱을 새로 빌드한 뒤 iOS 앱에 포함한다. Windows에서도 이 단계까지 실행할 수 있다. GitHub 기본 브랜치에 워크플로가 반영되면 Actions의 **Verify iOS build**를 수동으로 실행해 macOS에서 서명 없이 Release 빌드를 검증할 수 있다. 실기기에 설치하려면 Xcode에서 `App` 타깃의 Signing & Capabilities에 Apple 개발자 팀을 지정하고 `com.bassroom.tuner` 번들 ID의 등록 상태를 확인한다.

첫 실기기 빌드에서 마이크 권한 허용·거부, 4현 E1과 5현 B0 검출, 커스텀 기준음 잡기, 백그라운드 진입 시 마이크 해제, 복귀 후 재시작을 확인한다. 마이크 입력은 WKWebView의 `getUserMedia`로 받고 Web Audio로 처리한다. 이후 Xcode에서 Archive를 만든 뒤 TestFlight에 업로드한다.

App Store Connect에 입력할 공개 개인정보 처리방침 URL에는 [앱에 포함된 정책](public/privacy.html)을 배포한다. 앱 설정에서도 같은 문서를 열 수 있다. 배포 시점의 제출 SDK 요건은 [Apple 제출 요건](https://developer.apple.com/support/upcoming-requirements/)에서 확인한다.

## 검증 범위

[저음 검출 개선과 검증 기록](docs/bassroom-pitch-validation.md)에 참고 논문, 합성 신호 구성과 측정 한계를 정리했다. `npm run benchmark`로 현재 검출기를 측정한다. 브라우저 테스트에서 `WEAK_BASS=1`을 설정하면 기본음이 없는 작은 E1 신호를 사용한다.

합성 신호를 이용한 단위 테스트는 일렉트릭 베이스/앰프/실내 노이즈 및 실제 iPhone 마이크 테스트를 대체하지 않는다. 낮은 기본음 검출은 마이크의 주파수 응답과 배음에 따라 오인할 수 있으므로 실연 테스트 후 알고리즘을 조정한다. 사용자 정의 프리셋 및 설정은 기기 데이터로 저장되며 기기 간 동기화는 하지 않는다.

### 브라우저 스모크 테스트

`tests/browser-smoke.cjs`는 프로덕션 빌드에 대해 반응형 UI, 데모, 프리셋 변경, 커스텀 저장, 모의 E1 마이크 입력, 설정 변경 및 오프라인 재로딩을 확인한다. Playwright를 개발 의존성으로 설치한 상태에서 Chrome 실행 파일 경로를 `CHROME_PATH` 환경 변수로 지정하거나 Playwright Chromium을 설치한다. `npm run preview`를 실행한 뒤 `node tests/browser-smoke.cjs`로 확인할 수 있다. 네트워크가 제한된 환경에서는 `INTERCEPT=1`로 정적 파일의 라우팅만 테스트하며 실제 서비스 워커 설치 및 오프라인 재접속은 생략한다.
