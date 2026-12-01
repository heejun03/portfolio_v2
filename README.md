# 정희준 포트폴리오: 객체지향 개선

1차 과제에서 만든 GitHub Pages 포트폴리오의 **프로젝트·활동 목록**을 객체지향 구조로 바꾸고, **검색·종류 필터·정렬** 기능을 추가했습니다.

- 개선 버전 사이트: `https://heejun03.github.io/<이 저장소 이름>/` (Pages 설정 후)
- 이전 버전: [`before/index.html`](before/index.html) (1차 제출본 사본), 1차 저장소 `heejun03/porfolio`

## 실행 방법

| 목적 | 명령 |
| --- | --- |
| 페이지 보기 | `python3 -m http.server 8000` 실행 후 `http://localhost:8000` 접속 (또는 GitHub Pages) |
| 테스트 실행 | `node --test tests/domain.test.js` (Node.js 18 이상, 설치할 패키지 없음) |

`index.html`을 더블클릭해서 바로 열면(`file://`) 목록이 나오지 않습니다. 브라우저가 이 주소에서는 ES 모듈(`<script type="module">`)을 막기 때문이니, 위처럼 로컬 서버나 GitHub Pages로 열어야 합니다.

## 1. 무엇을, 왜 개선했나

| | 이전 방식 | 변경한 방식 |
| --- | --- | --- |
| 콘텐츠 | 프로젝트·활동 카드 5개를 HTML에 직접 작성 | `js/data.js` 배열 하나에 데이터만 작성 |
| 새 항목 추가 | 카드 HTML 약 15줄을 복사해서 고침. 태그·배지가 섞이기 쉬움 | 객체 하나 추가. 규칙에 어긋나면 등록 거부 |
| 규칙 | 없음 (빈 제목, 잘못된 기간도 그대로 표시) | 생성 시 검증하고 이후 변경 불가 |
| 탐색 | 스크롤만 가능 | 검색, 프로젝트/활동 필터, 최신·오래된·이름순 정렬, 초기화 |

활동이 늘어날수록 HTML을 복사하는 방식은 실수가 생기기 쉽고, 원하는 항목을 찾기도 어렵습니다. 그래서 **콘텐츠 관리**와 **검색·필터·정렬**을 개선 대상으로 골랐습니다. 소개, 학력, 자격증, 테마 전환 같은 나머지 부분은 이전과 똑같이 유지했습니다.

## 2. 주요 객체와 책임

| 객체 (파일) | 관리하는 정보 | 하는 일 (책임) |
| --- | --- | --- |
| `Period` (domain.js) | 시작, 종료 시점 | 형식(`2026`, `2026.03`) 검사, **종료 ≥ 시작** 규칙 유지, 정렬 기준값 제공 |
| `PortfolioItem` (domain.js) | 종류, 제목, 기간, 설명, 태그, 링크 | 생성 시 규칙 검사, 태그 정리, **검색어와 일치하는지 스스로 판단** |
| `ItemRepository` (domain.js) | 원본 항목 목록 | 등록 시 중복 거부, 잘못된 데이터만 골라 거부, **원본 대신 사본 제공** |
| `ItemQuery` (domain.js) | 검색어, 종류, 정렬 | 잘못된 조건 거부(이전 상태 유지), 조건을 적용한 **새 배열** 생성, 초기화 |
| `ItemCardView` (view.js) | 없음 | 항목 하나를 카드로 그림 |
| `ItemListView` (view.js) | 목록 영역, 개수 표시 영역 | 결과 목록, 개수, "결과 없음" 안내 표시 |
| `FilterController` (view.js) | 위 객체들의 참조 | 사용자 입력을 받아 각 객체에 요청하고, 오류를 알리고, 화면 컨트롤을 실제 상태와 맞춤 |

`main.js`는 객체를 만들고 연결하기만 합니다.

### 협력 흐름: 검색창에 "qa"를 입력했을 때

```mermaid
sequenceDiagram
    actor U as 사용자
    participant C as FilterController
    participant Q as ItemQuery
    participant R as ItemRepository
    participant I as PortfolioItem
    participant V as ItemListView
    U->>C: input 이벤트 ("qa")
    C->>Q: setKeyword("qa")
    C->>R: all()
    R-->>C: 원본의 사본 [5개]
    C->>Q: apply(사본)
    Q->>I: matchesKeyword("qa") (항목마다)
    I-->>Q: true / false
    Q-->>C: 새 결과 배열 [1개]
    C->>V: render(결과, 전체 5)
    V->>V: 항목마다 ItemCardView.render()
    C->>C: 컨트롤 동기화 (초기화 버튼 표시)
```

잘못된 요청이 오면 `ItemQuery`가 `ValidationError`를 던집니다. 이때 상태는 바뀌지 않고, `FilterController`가 오류를 받아 메시지를 띄운 뒤 화면 컨트롤을 `ItemQuery`의 기존 상태로 되돌립니다.

## 3. 지키는 규칙

1. **제목:** 비어 있거나 공백뿐이면 거부합니다. 60자를 넘어도 거부합니다. (`PortfolioItem`)
2. **종류:** `project`, `activity` 외에는 거부합니다. 링크는 `https://`로 시작해야 합니다. (`PortfolioItem`)
3. **기간:** 형식이 `YYYY` 또는 `YYYY.MM`이 아니면 거부합니다. 종료가 시작보다 빠르면 거부합니다. 연도만 쓴 종료는 그해 12월로 봅니다. (`Period`)
4. **중복:** 제목이 같으면(대소문자 무시) 중복 등록을 거부합니다. 여러 개를 한꺼번에 넣을 때는 잘못된 항목만 빼고 나머지는 등록합니다. (`ItemRepository`)
5. **원본 보호:** 검색·필터·정렬은 원본을 바꾸지 않습니다. 등록된 항목은 수정할 수 없습니다(불변). (`ItemRepository`, `ItemQuery`, `PortfolioItem`)
6. **잘못된 조건:** 정렬이나 종류 변경 요청이 잘못되면 거부하고 기존 유효 상태를 유지합니다. (`ItemQuery`)
7. **경계 처리:** 공백만 있는 검색어는 조건 없음으로 봅니다. 결과가 0개면 안내와 초기화 버튼을 보여 줍니다. 기간이 없는 항목은 항상 맨 뒤에 둡니다. (`ItemQuery`, `ItemListView`)

## 4. 중요한 설계 결정

### 결정 1. "원본, 조건, 표시"를 서로 다른 객체로 나눔

`ItemRepository`(원본), `ItemQuery`(조건), `ItemListView`(표시)로 나눴습니다. `ItemQuery.apply()`는 받은 배열을 건드리지 않고 **새 배열만 돌려줍니다**. 그래서 아무리 걸러도 원본은 그대로이고, 조건을 해제하면 원래 목록이 정확히 돌아옵니다(테스트 S4, 화면 확인 U4).

그리고 domain.js는 DOM을 전혀 쓰지 않아서, 브라우저 없이 Node.js로 규칙을 테스트할 수 있습니다.

- **다른 방법:** 화면의 카드 DOM을 `display:none`으로 숨기는 방식도 있습니다. 코드는 짧지만 "현재 조건"이 여러 DOM 요소에 흩어집니다. 그러면 초기화나 잘못된 요청 처리를 보장하기 어렵고, 테스트하려면 브라우저가 필요합니다.
- **비용:** 파일과 객체 수가 늘었습니다. 필터가 바뀔 때마다 목록을 다시 그립니다. 항목이 수십 개 수준이라 체감 차이는 없습니다.

### 결정 2. 상속 대신 하나의 `PortfolioItem` + `kind` 값, 그리고 불변 객체

처음에는 `Project`와 `Activity`를 `Experience`에서 상속받는 구조를 생각했습니다. 그런데 두 종류는 **데이터만 다르고 검색·표시·검증 동작은 똑같았습니다**. 상속을 쓰면 클래스만 늘고 재정의할 동작이 없습니다. 그래서 `kind` 필드로 구분했고, 종류는 정해진 값만 허용해서 규칙으로 보호합니다. 나중에 "수상"처럼 동작이 실제로 다른 종류가 생기면 그때 상속이나 공통 인터페이스를 검토하면 됩니다.

또 항목은 생성자에서 검증한 뒤 `Object.freeze`로 고정합니다. 덕분에 "검증을 통과한 상태"가 이후에 깨질 수 없습니다(테스트 S6). 상태를 바꾸는 객체는 `ItemQuery` 하나뿐이고, 상태는 private 필드(`#keyword` 등)에 두어 메서드를 통해서만 바뀝니다.

## 5. 확인 사례

**단위 테스트:** `tests/domain.test.js`에 25개가 있고 모두 통과했습니다. 전체 결과는 [`docs/test-result.txt`](docs/test-result.txt)에 있습니다. 대표 사례만 옮깁니다.

| 구분 | 입력 / 요청 | 예상 결과 | 실제 결과 |
| --- | --- | --- | --- |
| 정상 | 검색어 `algorithm` | 알고리즘 캠프 1개 (대소문자 무시, 태그 검색) | 통과 (N2) |
| 정상 | 종류 `activity` + 검색어 `멤버` | NC, N-cube 2개 | 통과 (N4) |
| 예외 | 제목 `"   "`로 항목 생성 | `ValidationError`, 생성 안 됨 | 통과 (E1) |
| 예외 | 기간 `2026.05 ~ 2026.03` | 거부 | 통과 (E2) |
| 경계 | 없는 검색어 | 빈 배열 (오류 아님) | 통과 (E7) |
| 경계 | 기간 없는 항목 + 최신순/오래된순 | 둘 다 맨 뒤 | 통과 (E9) |
| 상태 유지 | `oldest` 상태에서 `setSort("price")` | 거부, `oldest` 유지 | 통과 (S2) |
| 상태 유지 | 필터, 정렬 적용 후 `reset()` | 원본 순서 불변, 처음 결과로 복원 | 통과 (S4) |
| 상태 유지 | 정상 2개 + 잘못된 2개 일괄 등록 | 잘못된 2개만 거부, 정상 2개 등록 | 통과 (S7) |
| 확장 | `data.js` 형식의 새 프로젝트(2026.11) 추가 | `oop` 검색, 최신순 맨 앞 | 통과 (X1) |

**화면 확인 (재현 절차):** 로컬 서버로 연 페이지에서 실제로 조작했습니다(헤드리스 Chrome). 스크린샷은 `docs/` 폴더에 있습니다.

| # | 조작 | 예상 결과 | 실제 결과 |
| --- | --- | --- | --- |
| U1 | 페이지 열기 | 카드 5개, "5 / 5개 표시", 초기화 버튼 숨김 | 일치 (`1-default.png`) |
| U2 | 검색창에 `qa` 입력 | 모집중 카드 1개, 초기화 버튼 표시 | 일치 (`2-search.png`) |
| U3 | 이어서 "활동" 탭 클릭 | 0개, "조건에 맞는 항목이 없습니다" 안내 | 일치 (`3-empty.png`) |
| U4 | 안내 안의 "조건 초기화" 클릭 | 5개 복원, 검색창 비움, "전체" 선택 | 일치 |
| U5 | 정렬을 "오래된순"으로 | NC(2023)가 처음, 중고거래(기간 없음)가 마지막 | 일치 |
| U6 | 개발자 도구에서 정렬값 `price`를 넣고 change 발생 | 오류 메시지 표시, 정렬은 "오래된순" 유지, 목록 그대로 | 일치 (`4-invalid.png`) |
| U7 | 이어서 "프로젝트" 탭 클릭 | 오류 메시지 사라지고 2개 표시 | 일치 |
| U8 | 테마 버튼 클릭 (기존 기능) | 라이트 모드 전환 | 일치 |

개발자 도구 콘솔에서 `portfolio.query.snapshot()`을 입력하면 현재 조건 상태를 직접 확인할 수 있습니다.

**리팩터링 후에도 유지된 것:** 카드 5개의 제목, 설명, 세부 항목, 태그, 저장소 링크, "진행 중" 배지가 이전과 같습니다. 소개, 학력, 자격증, 연락처 섹션과 테마 전환, 스크롤 애니메이션도 그대로입니다. 바뀐 점은 두 가지입니다. 기존의 Activities와 Projects 두 섹션이 필터가 달린 한 섹션으로 합쳐졌고, 섹션이 합쳐지면서 카드 정보 줄에 종류(프로젝트/활동)와 기간이 함께 표시됩니다. 전후 화면은 `docs/0-before.png`와 `docs/1-default.png`에서 비교할 수 있습니다.

## 6. 새 항목을 추가하는 방법

`js/data.js`의 `ITEMS` 배열에 객체 하나를 추가하면 됩니다. 다른 파일은 고칠 필요가 없습니다.

```js
{ kind: "project", title: "새 프로젝트", period: { start: "2026.11", end: "2026.12" },
  description: "설명", tags: ["JavaScript"] }
```

규칙에 맞지 않으면 그 항목만 표시되지 않고, 브라우저 콘솔에 `[등록 거부] 제목: 이유`가 출력됩니다.

## 7. 이점, 비용, 한계

- **이점:** 콘텐츠 추가가 데이터 한 줄로 끝납니다. 규칙이 한곳(생성자)에 모여 있어서 잘못된 데이터가 화면까지 가지 않습니다. 원본과 조건이 분리되어 있어 초기화와 오류 처리가 확실합니다. 브라우저 없이 테스트할 수 있습니다.
- **비용:** HTML 하나였던 구조가 JS 4개 파일로 늘었습니다. ES 모듈을 써서 `file://`로는 열 수 없습니다.
- **한계:** 데이터는 아직 코드 파일(`data.js`) 안에 있고, 페이지에서 직접 추가하거나 저장하는 기능은 없습니다. 기간 정보가 연 단위라서 같은 해 항목끼리는 등록 순서대로 정렬됩니다. JavaScript가 꺼져 있으면 목록 대신 안내 문구만 보입니다.

## 파일 구조

```
index.html            개선된 페이지
css/style.css         스타일 (1차 스타일 + 검색 도구 스타일)
js/domain.js          Period, PortfolioItem, ItemRepository, ItemQuery (규칙·상태)
js/view.js            ItemCardView, ItemListView, FilterController (표시·요청 처리)
js/data.js            프로젝트·활동 데이터
js/main.js            객체 생성과 연결
tests/domain.test.js  단위 테스트 25개
before/index.html     개선 전 1차 제출본
docs/                 테스트 결과, 화면 확인 스크린샷
```

## 참고 자료

- 글꼴: [Pretendard](https://github.com/orioncactus/pretendard) (SIL OFL 1.1)
- [MDN: JavaScript 클래스, private 필드](https://developer.mozilla.org/ko/docs/Web/JavaScript/Reference/Classes), [Object.freeze](https://developer.mozilla.org/ko/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze), [Node.js test runner](https://nodejs.org/api/test.html)
- AI 도구(Claude)를 활용해 코드와 문서 초안을 작성했고, 설계와 동작을 직접 확인하고 수정했습니다.
