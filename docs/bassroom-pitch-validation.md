# bassroom. 저음 검출 개선과 검증 기록

2026-12-16 · 웹 엔진 · 기준 소스 `6006906`

## 무엇을 확인했나

4현 E1의 기본 주파수는 A4=440 Hz에서 약 41.20 Hz, 5현 B0는 약 30.87 Hz다. 녹음 레벨이 낮을 때, 기본음이 약할 때, 배음의 세기가 치우칠 때를 따로 시험했다. 특정 iPhone의 마이크 응답을 실측한 결과는 없다. 테스트에서는 베이스 개방현 한 개를 독립적으로 연주한다고 가정했다.

기존 검출기는 RMS가 0.0015 미만인 프레임을 기본 설정에서 분석 전에 버렸다. 충분히 큰 입력도 2배음이 압도적이면 반 주기가 진짜 주기처럼 보일 수 있었다. 반면 기본음이 없고 2·3배음이 충분한 조건에서는 기존 YIN 계열 코드도 잘 동작했다.

## 연구를 구현에 연결한 방법

| 연구 | 검토한 내용과 적용 범위 |
|---|---|
| [de Cheveigné & Kawahara, YIN](https://www.ee.columbia.edu/~dpwe/e6820/papers/deChevK02-yin.pdf) | 정규화 차이 함수와 주기 보간. 여러 배음이 뚜렷하지 않을 때 기존 시간 영역 검출기를 유지했다. |
| [McLeod & Wyvill, A Smarter Way to Find Pitch](https://quod.lib.umich.edu/cgi/p/pod/dod-idx/smarter-way-to-find-pitch.pdf?c=icmc%3Bidno%3Dbbp2372.2005.107%3Bformat%3Dpdf) | 주기성의 명확도를 따로 평가하는 접근을 비교했다. MPM 자체는 구현하지 않았다. |
| [Mauch & Dixon, pYIN](https://webspace.eecs.qmul.ac.uk/s.e.dixon/pub/2014/MauchDixon-PYIN-ICASSP2014.pdf) | 여러 후보와 시간 연속성을 고려하는 설계. 실시간 튜너에는 후보 비교와 연속 프레임 판정을 사용했다. 확률 분포나 HMM은 도입하지 않았다. |
| [Maher & Beauchamp, Two-Way Mismatch](https://ougfc.montana.edu/rmaher/publications/maher_jasa_0494_2254-2263.pdf) | 예측한 배음과 측정한 피크를 대조하는 방식을 참고했다. 후보가 설명하는 피크 에너지와 배음 차수를 함께 평가한다. |
| [Camacho & Harris, SWIPE 및 SWIPE′](https://www.audiolabs-erlangen.de/content/05_fau/professor/00_mueller/02_teaching/2024s_sarntal/01_group_F0/2008_CamachoH_SWIPE_JASA.pdf) | 낮은 부분음으로 잘못 판정하는 오류를 검토했다. 여기서는 일치한 배음 차수의 최대공약수가 1인 후보만 허용한다. |
| [Abe & Smith, FFT 피크 보간](https://aes.org/publications/elibrary/elibrary-page/?id=12913) | Hann 창, 제로 패딩과 로그 크기 포물선 보간으로 FFT 격자 사이의 피크 위치를 추정한다. 제로 패딩은 원래의 관측 시간을 늘리지는 않는다. |
| [Gonzalez & Brookes, PEFAC](https://www.phon.ucl.ac.uk/project/clear/documents/gonzalez2011eusipco.pdf) | 음성용 잡음 내성 연구에서 협대역 잡음과 배음 구조를 구별하는 접근을 참고했다. 전원 잡음 근처에서 추가 증거를 요구한다. |
| [Fonseca & Tavares, Finger Plucked Electric Bass](https://compmus.ime.usp.br/sbcm/2019/papers/sbcm-2019-18.pdf) | 핑거 베이스의 짧은 분석 구간과 저음 검출 지연의 관계를 검토했다. 이번 튜너는 연속된 저음 주기를 확보하는 데 우선순위를 뒀다. |
| [Kemp, On inharmonicity in bass guitar strings](https://research-repository.st-andrews.ac.uk/bitstream/handle/10023/19673/Kemp_2020_SNAS_Inharmonicity_CC.pdf?sequence=1) | 줄과 프렛에 따라 부분음이 정수배에서 벗어나는 현상을 고려했다. 안정된 피크가 3개 이상이면 차수별 편차를 제한적으로 보정한다. 개방현에서 늘 큰 편차가 생긴다고 가정하지 않았다. |
| [Smartphone recordings are comparable to “gold standard” recordings for acoustic measurements of voice](https://pmc.ncbi.nlm.nih.gov/articles/PMC10545813/) | 4개 기기의 저주파 응답과 거리에 따른 차이를 확인했다. 음성 녹음 연구이며 무앰프 베이스 튜닝 정확도를 직접 검증하지 않는다. |
| [Wagner 등, The Audience Microphone](https://www.ioa.org.uk/system/files/proceedings/a_wagner_the_audience_microphone_-_using_smartphones_as_receivers_for_occupied_room_acoustic_measurements.pdf) | 기종별 응답 범위를 검토했다. 80 Hz 이상에서 제시된 수치를 31~41 Hz까지 외삽하지 않았다. |

이 구현은 위 연구에서 검토한 기법을 조합한 자체 설계다. 감도, 후보 점수, 전원 잡음 폭과 보정 상한은 프로젝트에서 정한 경험값이다. 출력 confidence는 통계적으로 보정된 정답 확률이 아니다.

## 웹 엔진 변경

- `spectrum.ts`에서 평균을 제거하고 세 단계 이동평균 필터로 다운샘플링한 후 스펙트럼 피크와 에너지 집중도를 구한다.
- `harmonics.ts`는 여러 피크를 바탕으로 최대 12차까지 일치하는 부분음을 찾는다. 82.4 Hz 하나만으로 41.2 Hz를 단정하지 않는다. 목표음은 측정값을 끌어당기는 데 쓰지 않는다.
- `pitch.ts`는 여러 배음이 충분히 일치할 때 자동 감도의 입력 하한을 RMS 0.0015에서 0.000125까지 허용한다. 배음이 불명확하면 기존 YIN 계열 검출에 원래 문턱을 적용한다. 감도 '낮음'은 계속 0.005를 요구한다.
- 단독 50/60 Hz 부근(±0.2 Hz)의 피크는 전원 잡음으로 간주한다. 해당 주파수의 순음도 걸러질 수 있다. 모든 전원 잡음과 목소리, 두 현 동시 연주를 제거한다는 의미는 아니다.
- AudioWorklet은 약 171 ms를 수집하고 약 50 ms마다 갱신한다. 실제 지연에는 브라우저·기기 처리와 현 전환 시간이 더해진다. 대체 AnalyserNode의 창 길이는 샘플레이트에 맞춰 2의 거듭제곱으로 설정한다.
- 자동 현 변경은 두 프레임에 걸쳐 확인한다. 완료는 최근 원본과 중앙값이 모두 허용 범위에 들어온 상태로 500 ms 유지해야 한다. 중간에 무음·낮은 신뢰도·150 ms 초과 처리 공백이 발생하면 완료 타이머를 다시 시작한다.

## 재현 가능한 비교

프로젝트에서 `npm test`, `npm run benchmark`, `npm run build`를 실행한다. 비교 기준은 커밋 6006906의 `src/domain/pitch.ts`다. 과거 검출기와 변경 검출기에 동일한 배열을 입력했다. 각 신호 구간에서 추정 음이 있고 신뢰도 0.75 이상이면서 정답 오차가 ±3 cent 이내이면 성공으로 센다. 미검출도 분모에 포함한다. 이 결과는 한 구간의 주파수 추정이며 500 ms 연속 튜닝 완료율과 구분한다.

### 고정 조건 560개

`tests/signals.ts`의 7개 조건에 8개 음, 5가지 센트 오차, 44.1/48 kHz를 조합했다. 조건마다 80개다. 이 세트는 개발 중 판정 기준 조정에 사용했다.

| 입력 조건 | 이전 성공 | 변경 후 성공 |
|---|---:|---:|
| 깨끗한 입력 | 80 | 80 |
| 작은 입력과 약한 기본음 | 0 | 80 |
| 기본음 없이 2·3배음이 뚜렷함 | 80 | 80 |
| 2배음 우세, 약한 홀수 배음 | 0 | 80 |
| 잡음과 전원 험 혼합 | 4 | 80 |
| 부분음 간격이 조금씩 늘어남 | 0 | 80 |
| 첫 타격과 감쇠 | 74 | 80 |

깨끗한 입력의 95백분위 절대 오차는 0.161 → 0.571 cent, 기본음이 없는 조건에서는 0.238 → 1.021 cent였다. 두 조건 모두 ±3 cent 기준을 통과했지만 세부 오차가 커진 점은 남아 있다.

### 별도 무작위 합성 600개

`tests/stress.ts`의 고정 시드 7302001로 현별 100개를 만든다. 음정 ±48 cent, 12개 부분음, 줄을 튕기는 위치, 음량, 감쇠, 비조화성, 잡음, 전원 험과 60~180 Hz 범위의 저역 감쇠 기준을 바꿨다. 44.1/48/96 kHz에서 약 171 ms로 같은 길이의 신호를 비교했다. 실제 휴대폰의 전달함수나 방의 잔향을 측정해 복제한 모델은 아니다.

| 음 | 이전 성공 | 변경 후 성공 | 변경 후 미검출 | 변경 후 오차 초과 |
|---|---:|---:|---:|---:|
| B0 | 5 | 98 | 2 | 0 |
| E1 | 1 | 99 | 0 | 1 |
| A1 | 7 | 100 | 0 | 0 |
| D2 | 8 | 100 | 0 | 0 |
| G2 | 3 | 100 | 0 | 0 |
| C3 | 9 | 100 | 0 | 0 |
| 합계 | 33 | 597 | 2 | 1 |

백색 잡음, 저주파 성분이 많은 잡음, 50/60 Hz 험과 잡음, 짧은 타격음 각 80개에서 오검출은 80/320 → 0/320이었다. 이전 오검출 80개는 모두 전원 험 조건이었다. 실제 팬 소음이나 음성을 포함한 측정값은 아니다.

### 실제 검증에 필요한 자료

Chrome에서 모의 마이크로 일반 E1과 기본음 없이 2·3·4배음으로 만든 작은 E1을 각각 입력해 완료 표시를 확인했다. iPhone Safari, 실제 베이스, 내장 마이크의 자동 보정 동작은 아직 검증하지 않았다. [IDMT-SMT-Bass](https://www.idmt.fraunhofer.de/en/publications/datasets/bass.html)는 공개 녹음의 후보로 확인했으나 다운로드하지 못해 통계에 포함하지 않았다.

가장 유용한 실측은 앰프를 끈 베이스의 개방현 E·A·D·G를 각 3회씩 한 번에 한 현만 녹음하고, 같은 연주를 동시에 깨끗한 DI 입력으로 받아 안정 구간의 음정을 비교하는 것이다. 기종과 녹음 거리를 남기고, 첫 유효 검출까지 걸린 시간, ±3 cent 비율, 옥타브 오류, 무음 오검출과 500 ms 완료율을 분리해서 기록한다. 휴대폰 녹음만 있어도 끊김과 옥타브 오류는 재현할 수 있지만 독립된 참조가 없으면 절대 오차를 확정하기 어렵다.
