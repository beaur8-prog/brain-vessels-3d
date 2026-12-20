# 뇌혈관 3D 아틀라스

**Brain Vessels 3D** · 한국어·영어로 뇌 구조와 혈관을 살펴보는 교육용 아틀라스입니다. 3D 모형을 돌려 원하는 부위를 찾고, 구조물을 숨겨 안쪽을 확인한 뒤 퀴즈로 복습할 수 있습니다. 처음 접하는 분에게는 혈류부터 뇌졸중 신호까지 이어지는 3분 가이드를 권합니다.

[아틀라스 열기](https://brain-vessels-3d.beaur8.chatgpt.site/) · [3분 가이드](https://brain-vessels-3d.beaur8.chatgpt.site/#guide) · [장기 비교](https://brain-vessels-3d.beaur8.chatgpt.site/#organs) · [119 안내](https://brain-vessels-3d.beaur8.chatgpt.site/#fast)

![간·신장·뇌의 혈관과 뇌경색 이후 달라질 수 있는 일상을 비교하는 가이드 화면](docs/organ-comparison.png)

## 다른 컴퓨터에서 시작하기

### 모형을 바로 보거나 설명 문구를 고칠 때

```sh
git clone https://github.com/beaur8-prog/brain-vessels-3d.git
cd brain-vessels-3d
```

1. 파일 탐색기에서 [atlas/index.html](atlas/index.html)을 최신 브라우저로 여세요. 약 14 MB인 이 파일 안에 모형 데이터와 화면 코드가 들어 있습니다. Git이 없으면 GitHub의 **Code → Download ZIP**으로 내려받아 압축을 푸세요.
2. **뇌혈관**과 **뇌 구조**를 전환해 보세요. 드래그하면 회전하고, 휠이나 두 손가락으로 확대할 수 있습니다. 가위 도구로 가려진 구조물을 확인할 수 있습니다.
3. **3분 가이드 → 장기 비교**에서 뇌를 선택하고 재활 설명과 연구 근거를 펼쳐 보세요. 독립 파일은 오프라인에서 동작하며 외부 문헌을 열 때 인터넷이 필요합니다.

HTML을 수정한 뒤 저장하고 브라우저를 새로 고치면 바로 확인할 수 있습니다. 한국어가 깨지지 않도록 UTF-8을 유지하세요. 파일 안에 길이가 수백만 자인 데이터 줄이 있으므로 전체 파일 자동 정렬은 끄는 편이 좋습니다.

### 배포와 같은 앱을 개발할 때

Node.js **22.13 이상**과 npm이 필요합니다. 이 버전은 Node.js 24에서 검증했습니다. 저장소 최상위 폴더에서 실행하세요.

```sh
npm ci
npm run dev
```

터미널에 표시된 주소를 여세요. 기본 주소는 [http://localhost:5173](http://localhost:5173/)입니다. **터미널을 닫거나 Ctrl+C를 누르면 서버가 종료됩니다.** 다음에 다시 접속할 때는 저장소 폴더에서 `npm run dev`를 실행하세요. 의존성이 바뀌었을 때는 `npm ci`를 다시 실행합니다.

| 로컬에서 바로 열기 | 확인할 내용 |
| --- | --- |
| [첫 화면](http://localhost:5173/) | 3D 뇌혈관과 뇌 구조, 구조물 검색과 퀴즈 |
| [3분 가이드](http://localhost:5173/#guide) | 9단계 학습과 이어보기 |
| [장기 비교](http://localhost:5173/#organs) | 간·신장·뇌 비교, 운동·언어·기억 사례와 재활 도식 |
| [응급 안내](http://localhost:5173/#fast) | 마지막 단계로 바로 이동 |

`atlas/index.html`을 고친 뒤 개발 서버에 예전 화면이 보이면 서버를 다시 시작하세요. 시작할 때 원본에서 웹용 파일을 생성합니다.

## 어떤 파일을 수정할까?

| 작업 | 원본과 검색할 이름 |
| --- | --- |
| 뇌와 혈관의 모양, 표시·숨기기 | [atlas/index.html](atlas/index.html)의 `drawBrain`, `drawTubes`. 가이드에도 별도 렌더러가 있으므로 함수가 속한 범위를 확인하세요. |
| 한글 이름, 풀이 이름, 영어 표기 | 같은 파일의 `naming33`, `term`, `applyLanguage` |
| 퀴즈와 해설 | `questions`, `pools`, `clinical19` |
| 3분 가이드와 장기 비교 | `publicTour36` 안의 `showOrgans`, `impact39`, `ability39`, `pathway39` |
| 참고문헌과 장면별 연결 | `guideRefs36`과 가이드의 `sources`. 기존 인덱스가 밀리지 않도록 새 자료는 끝에 추가하세요. |
| 웹용 분리와 초기 로딩 화면 | [prepare-atlas.mjs](scripts/prepare-atlas.mjs), [atlas-start.html](scripts/atlas-start.html), [atlas-start.css](scripts/atlas-start.css) |
| 요청 처리와 통계 | [worker/index.ts](worker/index.ts), [worker/traffic.ts](worker/traffic.ts), [db/schema.ts](db/schema.ts), [drizzle/](drizzle/) |

`npm run dev`와 `npm run build`는 원본 HTML에서 `atlas/shell.html`과 `public/atlas-shapes-*.js`를 만듭니다. 이 파일은 다음 실행 때 다시 생성되므로 수정 사항은 원본에 남기세요. 웹에서는 Worker가 첫 화면을 반환하고 해부 데이터와 뷰어를 별도로 불러옵니다. 세부 설정은 [vite.config.ts](vite.config.ts)에 있습니다.

## 수정 후 확인하기

```sh
npm test
npm run build
npm run start -- --port 8787
```

마지막 명령은 빌드한 Worker를 [로컬 주소](http://127.0.0.1:8787/#organs)에서 실행합니다. 공개 사이트와 연결된 운영 데이터베이스 없이 확인할 수 있습니다.

- **자동 검사** · `npm run test:atlas`는 내장 데이터, 스크립트 구문, 가이드의 문헌 연결과 고지를 확인합니다. `npm run test:traffic`은 임시 메모리 DB로 한국 시간 경계, 중복 집계와 제외 조건을 확인합니다. `npm test`가 두 검사를 모두 실행합니다.
- **화면 검사** · 휴대폰 세로·가로와 데스크톱에서 회전, 두 손가락 확대, 레이어 선택, 가위와 복원, 퀴즈 강조 표시를 확인하세요. 한글과 영어에서 장기 비교, 재활 설명, 출처, 119 이동도 살펴보세요.
- **의학 검토** · 이름과 기능을 변경할 때는 화면의 표시 위치, 좌우 방향, 설명, 퀴즈 정답을 출처와 함께 검토하세요. 임상 사례와 혈류 표시는 학습용 모식도입니다. 실제 환자의 진단, 치료 결정이나 수술 계획에 사용할 수 없습니다.

## 여러 PC에서 이어서 작업하기

다른 PC로 옮기기 전에 작업 브랜치를 원격에 올려 두세요. 처음 작업할 때의 예입니다.

```sh
git switch -c feature/guide-copy
git add atlas/index.html
git commit -m "장기 비교 설명 수정"
git push -u origin feature/guide-copy
```

다음 PC에서는 저장소를 복제한 뒤 `git fetch origin`, `git switch feature/guide-copy`, `git pull --ff-only` 순으로 최신 변경을 받으세요. HTML 파일이 크므로 양쪽에서 같은 부분을 동시에 바꾸기 전에 먼저 동기화하는 것이 좋습니다.

## 공개 사이트와 데이터 관리

- GitHub의 소스 기준은 **v39**입니다. GitHub에 푸시해도 운영 사이트는 자동으로 변경되지 않습니다. 배포할 때는 권한이 있는 Sites 프로젝트의 소스에 검토한 변경을 반영하고 기존 프로젝트 설정과 DB 연결을 유지하세요.
- [.openai/hosting.json](.openai/hosting.json)에는 로컬 개발에 필요한 바인딩 이름만 둡니다. 운영 프로젝트 ID, 비밀 키, 접속 기록과 DB 사본은 저장소에서 제외합니다. 원본 HTML은 지정된 운영 주소에서 통계에 동의한 경우에만 집계 요청을 보냅니다. [통계 처리와 보관 방식](docs/stats.md)을 참고하세요.
- **출처** 메뉴에서 구조별 문헌과 가이드의 근거를 확인할 수 있습니다. 글림프계의 흐름과 말단 혈관 예시는 단순화한 표현이며 가설과 관찰 결과를 구별해 읽어야 합니다.

## 이용 조건

[해부학 자료 및 저작자 고지](public/ATLAS-NOTICES.txt) · [소프트웨어 라이선스](public/THIRD-PARTY-NOTICES.txt) · [브라우저용 고지](docs/atlas-notices.html)

자료별 라이선스와 저작자 표시 조건이 다릅니다. 배포본에도 해당 고지를 유지하고, 자료를 교체할 때는 출처와 이용 조건을 함께 갱신하세요. 프로젝트 자체 코드와 콘텐츠에 대해서는 별도의 오픈소스 라이선스를 지정하지 않았습니다.
