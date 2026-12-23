import type { Concept } from "./types";

export const DATABASE_CONCEPTS: Concept[] = [
  {
    id: "dbms-schema",
    subject: "데이터베이스 구축",
    title: "데이터베이스 기본 · 3단계 스키마 · 데이터 독립성",
    summary:
      "DBMS의 정의·기능, 3단계 스키마(외부·개념·내부)와 논리적/물리적 데이터 독립성, 데이터 언어(DDL/DML/DCL)를 정리한다.",
    keywords: ["데이터베이스", "DBMS", "스키마", "외부 스키마", "개념 스키마", "내부 스키마", "데이터 독립성", "논리적 독립성", "물리적 독립성", "데이터 언어"],
    relatedIds: ["er-diagram", "relational-keys", "db-design-distributed", "sql-classification"],
    body: `### 데이터베이스 & DBMS
- **데이터베이스**: 여러 사람이 공유하고 통합 관리하는 데이터의 집합. **실시간 접근성, 계속적인 변화, 내용에 의한 참조, 동시 공유**.
- **DBMS 필수 기능 3가지**: **정의(DDL) · 조작(DML) · 제어(DCL)**.
- **DBMS 장점**: 데이터 중복 최소화, 데이터 공유, 일관성·무결성 유지, 보안, 표준화, 논리적 독립성, 유지보수 용이.
- **단점**: 비용 증가, 복잡성, 성능 저하 가능, 백업·회복 복잡, 중앙 집중으로 인한 취약성.

### 3단계 스키마(데이터베이스 구조)
- **외부 스키마(External)**: 사용자·응용 프로그램이 보는 **부분 스키마**. 여러 개 존재.
- **개념 스키마(Conceptual)**: 모든 사용자 관점을 통합한 **전체적인 논리 구조**. 데이터베이스에 **하나만 존재**.
- **내부 스키마(Internal)**: 물리적 저장 구조·접근 경로(인덱스, 레코드 형식 등). **하나만 존재**.

### 데이터 독립성
- **논리적 데이터 독립성**: **외부 스키마 ↔ 개념 스키마**의 사상 변경 없이 개념 스키마를 변경(응용 프로그램 영향 X).
- **물리적 데이터 독립성**: **개념 스키마 ↔ 내부 스키마** 변경이 응용에 영향 X(저장 구조 변경 가능).
- 사상(Mapping): 외부/개념 사상, 개념/내부 사상.`,
    tables: [
      {
        caption: "스키마와 데이터 독립성",
        headers: ["스키마", "관점", "개수", "독립성"],
        rows: [
          ["외부 스키마", "사용자·응용 프로그램의 부분 관점", "여러 개", "← 논리적 독립성(개념 스키마 변경 영향 X)"],
          ["개념 스키마", "전체적인 논리 구조(통합)", "1개", "← 물리적 독립성(내부 스키마 변경 영향 X)"],
          ["내부 스키마", "물리적 저장 구조", "1개", "물리적 저장 장치와 연결"],
        ],
      },
    ],
    mnemonic: "DBMS 기능 = **정의(DDL)·조작(DML)·제어(DCL)**. 스키마: **외부(여러개)·개념(1)·내부(1)**. 논리적 독립성=외부↔개념, 물리적 독립성=개념↔내부.",
  },
  {
    id: "er-diagram",
    subject: "데이터베이스 구축",
    title: "데이터 모델 · E-R 다이어그램 표기법 · 관계 차수",
    summary:
      "데이터 모델의 3요소(구조·연산·제약), E-R 다이어그램 기호(개체·속성·관계), 카디널리티 1:1/1:N/M:N, 약한 개체·식별 관계를 정리한다.",
    keywords: ["E-R 다이어그램", "개체", "속성", "관계", "카디널리티", "차수", "약한 개체", "식별 관계", "데이터 모델", "다치 속성", "유도 속성"],
    relatedIds: ["dbms-schema", "relational-keys", "normalization-1to3", "db-design-distributed", "uml-diagrams"],
    body: `### 데이터 모델의 3가지 요소
- **구조(Structure)**: 데이터 구조·개념적 표현 — 개체, 속성, 관계.
- **연산(Operation)**: 데이터 처리 방법 — 검색·갱신 연산.
- **제약 조건(Constraint)**: 허용 가능한 데이터 상태·무결성 제약.
- 데이터 모델 유형: **개념적 데이터 모델(개체-관계 모델)**, **논리적 데이터 모델(관계·계층·네트워크)**, **물리적 데이터 모델**.

### E-R 다이어그램 기호
- **개체(Entity)**: **사각형**. **약한 개체**: 이중 사각형.
- **관계(Relationship)**: **마름모**. **약한 관계**: 이중 마름모.
- **속성(Attribute)**: **타원**.
  - **기본키**: 밑줄, **다치 속성**: 이중 타원, **유도(파생) 속성**: 점선 타원, **복합 속성**: 타원에서 다시 타원으로 연결.
- **연결선**: 개체–관계–개체 연결, 속성은 개체/관계와 선으로 연결. 카디널리티는 연결선에 1, N, M 표기.

### 관계의 종류
- **1:1**, **1:N**, **M:N** (카디널리티 비율).
- **약한 개체**: 다른 개체(소유 개체)에 존재 여부가 종속되는 개체 — **식별 관계**로 연결, 소유 개체의 키를 포함해 기본키 구성.
- **식별 관계 vs 비식별 관계**: 개체 A의 기본키를 개체 B의 기본키로 사용하면 **식별**, 일반 속성으로 받으면 **비식별**.
- **순환 관계(Hierarchical/Recursive)**: 한 개체가 자기 자신과 관계.`,
    tables: [
      {
        caption: "E-R 표기 정리",
        headers: ["요소", "표기"],
        rows: [
          ["개체 / 약한 개체", "사각형 / 이중 사각형"],
          ["관계 / 약한 관계", "마름모 / 이중 마름모"],
          ["속성", "타원"],
          ["기본키 속성", "밑줄 친 타원"],
          ["다치 속성(multivalued)", "이중 타원"],
          ["유도 속성(derived)", "점선 타원"],
          ["복합 속성(composite)", "타원-타원 연결"],
        ],
      },
    ],
    mnemonic: "**개체=사각형, 관계=마름모, 속성=타원**. 기본키=밑줄, 다치=이중 타원, 유도=점선 타원. 카디널리티 1:1, 1:N, M:N.",
  },
  {
    id: "relational-keys",
    subject: "데이터베이스 구축",
    title: "관계 데이터 모델 · 키(Key) · 무결성 제약조건",
    summary:
      "릴레이션 용어(튜플·속성·차수·카디널리티), 슈퍼키→후보키→기본키→대체키→외래키, 개체·참조·도메인 무결성을 정리한다.",
    keywords: ["릴레이션", "튜플", "속성", "차수", "카디널리티", "슈퍼키", "후보키", "기본키", "대체키", "외래키", "개체 무결성", "참조 무결성", "도메인 무결성"],
    relatedIds: ["er-diagram", "normalization-1to3", "relational-algebra", "anomaly-fd", "dbms-schema"],
    body: `### 관계 데이터 모델 용어
- **릴레이션(Relation)**: 데이터를 표 형태로 표현한 것. **릴레이션 스키마**(구조·속성 이름)와 **릴레이션 인스턴스**(실제 값들, 튜플의 집합).
- **튜플(Tuple)**: 행. **속성(Attribute)**: 열. **도메인(Domain)**: 속성이 가질 수 있는 값의 범위.
- **차수(Degree)**: 속성(열)의 수. **카디널리티(Cardinality)**: 튜플(행)의 수.
- **릴레이션의 특징**: 튜플은 중복되지 않는다(유일), 튜플 간 순서 없음, 속성 간 순서 없음, 속성은 원자값만.

### 키(Key)
- **슈퍼키(Super Key)**: 릴레이션의 튜플을 **유일하게 식별**할 수 있는 속성들의 집합(최소성 불필요).
- **후보키(Candidate Key)**: 유일성 + **최소성**을 만족하는 속성 집합.
- **기본키(Primary Key)**: 후보키 중에서 선택한 **대표 키** — 중복 불가, **NULL 불가**.
- **대체키(Alternate Key)**: 후보키이지만 기본키가 아닌 키(보조 키).
- **외래키(Foreign Key)**: 다른 릴레이션의 기본키를 참조하는 속성. 참조 무결성 유지, NULL 허용 가능(참조를 하지 않는 경우).

### 무결성 제약조건
- **개체 무결성**: 기본키는 **NULL일 수 없고**, 중복될 수 없다(유일).
- **참조 무결성**: 외래키는 **참조 릴레이션의 기본키 값과 같거나 NULL** 이어야 한다.
- **도메인 무결성**: 속성 값은 정의된 **도메인**의 값만 허용(타입·범위·형식).
- **키 무결성**: 한 릴레이션에 적어도 하나의 키가 있어야.
- **관계 무결성**: 관계 간의 제약(참조 등).`,
    tables: [
      {
        caption: "키의 종류",
        headers: ["키", "조건", "설명"],
        rows: [
          ["슈퍼키", "유일성 ○", "튜플을 유일하게 식별 가능(최소성 불필요)"],
          ["후보키", "유일성 ○ + 최소성 ○", "기본키가 될 수 있는 후보"],
          ["기본키", "후보키 중 선택", "NULL 불가, 중복 불가"],
          ["대체키", "후보키 중 기본키 제외", "보조 키"],
          ["외래키", "다른 릴레이션의 기본키 참조", "참조 무결성 유지, NULL 허용"],
        ],
      },
    ],
    mnemonic: "키: **슈퍼키(유일) → 후보키(유일+최소) → 기본키(선택) / 대체키(나머지) / 외래키(참조)**. 무결성 = 개체·참조·도메인.",
  },
  {
    id: "relational-algebra",
    subject: "데이터베이스 구축",
    title: "관계대수 연산자 — σ π ⋈ ÷ ∪ ∩ − ×",
    summary:
      "순수 관계 연산(σ 선택, π 프로젝트, ⋈ 조인, ÷ 디비전)과 일반 집합 연산(∪, ∩, −, ×), 조인 종류, 관계해석 기호를 예시와 함께 정리한다.",
    keywords: ["관계대수", "σ", "π", "⋈", "÷", "선택 연산", "프로젝트 연산", "조인", "디비전", "관계해석", "순수 관계 연산자", "일반 집합 연산자"],
    relatedIds: ["sql-select-order", "sql-join", "relational-keys", "view-index"],
    body: `### 관계대수(Relational Algebra) — 절차적 언어
"어떻게" 구하는지 연산 순서를 표현한다. **질의 결과는 릴레이션**이다.

### 순수 관계 연산자 4가지
- **σ (시그마, Selection 선택)**: 조건을 만족하는 **행(튜플)** 추출. σ_조건(R)
- **π (파이, Projection 프로젝트)**: 지정한 **열(속성)** 추출(중복 제거). π_속성(R)
- **⋈ (조인, Join)**: 공통 속성을 기준으로 두 릴레이션을 합침. **자연 조인**은 공통 속성 중복 제거.
- **÷ (디비전, Division)**: R(X, Y) ÷ S(Y) → S의 모든 Y 값을 가진 X 값 추출. **"모든 ~에 대해"**.

### 일반 집합 연산자 4가지
- **∪ 합집합**, **∩ 교집합**, **− 차집합**, **× 카테시안 제품(교차곱)**.
- 합집합·교집합·차집합은 **합병 가능(속성 수·도메인 동일)** 해야 함.

### 조인 종류
- **세타 조인(θ-join)**: 조건(>, <, ≥ 등)으로 조인.
- **동등 조인(Equi-join)**: 조건이 = 인 조인. 결과에 중복 속성 포함.
- **자연 조인(Natural join)**: 동등 조인 중 중복 속성 제거.
- **외부 조인(Outer join)**: 짝이 없는 튜플도 NULL로 포함(왼쪽/오른쪽/완전).`,
    tables: [
      {
        caption: "관계대수 기호",
        headers: ["기호", "이름", "역할"],
        rows: [
          ["σ", "선택(Selection)", "조건에 맞는 행(튜플) 추출"],
          ["π", "프로젝트(Projection)", "지정한 속성(열) 추출"],
          ["⋈", "조인(Join)", "공통 속성으로 두 릴레이션 연결"],
          ["÷", "디비전(Division)", "S의 모든 값과 짝이 되는 X 추출"],
          ["∪ / ∩ / −", "합집합 / 교집합 / 차집합", "일반 집합 연산(합병 가능 필요)"],
          ["×", "카테시안 제품", "두 릴레이션의 모든 조합"],
        ],
      },
    ],
    examples: [
      {
        label: "예시 — 디비전(÷) 연산",
        content: `R(학생, 과목)                  S(과목)
  김철수  DB                     DB
  김철수  OS                     OS
  이영희  DB

R ÷ S 결과: { 김철수 }
→ S의 모든 과목(DB, OS)을 수강한 학생 = 김철수`,
        note: "관계해석의 ∀(모든 것에 대하여), ∃(어떤 것에 대하여)와 함께 자주 출제된다.",
      },
    ],
    mnemonic: "순수 관계 연산 = **σ·π·⋈·÷** (선택·프로젝트·조인·디비전). \"시그마=행, 파이=열\".",
  },
  {
    id: "anomaly-fd",
    subject: "데이터베이스 구축",
    title: "이상현상 · 함수적 종속 · 정규화가 필요한 이유",
    summary:
      "삽입·삭제·갱신 이상현상, 함수적 종속(부분·이행·다치 종속), 결정자·후보키와 정규화의 목적을 정리한다.",
    keywords: ["이상현상", "삽입 이상", "삭제 이상", "갱신 이상", "함수적 종속", "부분 함수 종속", "이행 함수 종속", "다치 종속", "결정자", "정규화"],
    relatedIds: ["normalization-1to3", "normalization-bcnf-5nf", "relational-keys", "isolation-levels"],
    body: `### 이상현상(Anomaly)
중복이 많은 비정규 릴레이션에서 데이터를 조작할 때 발생하는 부작용.
- **삽입 이상(Insertion)**: 원하지 않는 데이터까지 함께 삽입해야 하거나, 삽입이 불가능(기본키 NULL).
- **삭제 이상(Deletion)**: 한 튜플을 삭제하면 함께 보존해야 할 정보까지 삭제됨.
- **갱신 이상(Update)**: 중복된 데이터 일부만 갱신되어 **불일치(모순)** 발생.

### 함수적 종속(Functional Dependency)
속성 X 값이 정해지면 Y 값이 **유일하게 결정**될 때 **X → Y** (X가 Y를 함수적으로 결정, X=결정자, Y=종속자).
- **완전 함수 종속**: X 전체(복합 속성)에만 종속.
- **부분 함수 종속**: X의 **일부**만으로도 종속(2NF 위반).
- **이행 함수 종속**: X → Y, Y → Z이면 X → Z (3NF 위반).
- **다치 종속(MVD)**: X →→ Y (4NF와 관련).
- **결정자**: 함수 종속 X → Y에서 X. **모든 결정자가 후보키**면 BCNF.

### 정규화의 목적
- 이상현상 제거, **데이터 중복 최소화**, 무결성 유지, 유연한 데이터 구조, 삽입·삭제·갱신 성능 개선.
- 단점: 테이블 분해로 **조인 증가 → 조회 성능 저하**(과도한 정규화 시 **반정규화** 고려).`,
    tables: [
      {
        caption: "이상현상 한눈에",
        headers: ["이상현상", "발생 예"],
        rows: [
          ["삽입 이상", "새 과목을 개설했는데 수강 학생이 없어 과목 정보를 입력할 수 없음"],
          ["삭제 이상", "마지막 수강생을 삭제하자 과목 정보까지 사라짐"],
          ["갱신 이상", "학과장이 바뀌자 일부 학생 행만 수정되어 학과장이 두 값으로 모순"],
        ],
      },
    ],
    mnemonic: "이상현상 = **삽·삭·갱**. 종속 = 부분(2NF 위반)·이행(3NF 위반)·다치(4NF). 결정자가 모두 후보키면 BCNF.",
  },
  {
    id: "normalization-1to3",
    subject: "데이터베이스 구축",
    title: "정규화 1NF → 2NF → 3NF (실제 테이블 분해 예시)",
    summary:
      "비정규형에서 1정규형·2정규형·3정규형으로 분해하는 과정을 실제 테이블 예시로 단계별로 따라간다.",
    keywords: ["정규화", "제1정규형", "제2정규형", "제3정규형", "1NF", "2NF", "3NF", "원자값", "부분 함수 종속", "이행 함수 종속"],
    relatedIds: ["anomaly-fd", "normalization-bcnf-5nf", "relational-keys", "er-diagram"],
    body: `### 제1정규형(1NF) — 원자값
릴레이션의 모든 속성이 **원자값**만 가져야 한다(반복 그룹·복합값 제거).
### 제2정규형(2NF) — 부분 함수 종속 제거
1NF를 만족하고, **기본키의 일부에만 종속되는 속성이 없어야** 한다(완전 함수 종속).
### 제3정규형(3NF) — 이행 함수 종속 제거
2NF를 만족하고, **기본키가 아닌 속성이 다른 비키 속성을 결정하지 않아야** 한다(비이행 종속). 즉 X → Y, Y → Z의 이행 종속 제거.`,
    tables: [
      {
        caption: "단계별 테이블 분해",
        headers: ["단계", "테이블", "위반 사항"],
        rows: [
          ["비정규", "수강(학번, 이름, 과목1, 성적1, 과목2, 성적2)", "반복 속성(과목1/과목2) — 1NF 위반"],
          ["1NF", "수강(학번, 이름, 과목, 성적, 학과, 학과장) PK(학번,과목)", "학번→이름·학과 (부분 종속) — 2NF 위반"],
          ["2NF", "학생(학번, 이름, 학과, 학과장) / 수강(학번, 과목, 성적)", "학번→학과→학과장 (이행 종속) — 3NF 위반"],
          ["3NF", "학생(학번, 이름, 학과) / 학과(학과, 학과장) / 수강(학번, 과목, 성적)", "이행 종속 제거 완료"],
        ],
      },
    ],
    examples: [
      {
        label: "실제 데이터로 따라가기",
        content: `[비정규형]
학번 | 이름   | 과목1 | 성적1 | 과목2 | 성적2 | 학과   | 학과장
100  | 김철수 | DB    | A     | OS    | B     | 컴퓨터 | 홍교수
200  | 이영희 | DB    | C     |       |       | 컴퓨터 | 홍교수

[1NF — 반복 그룹을 행으로 분리]
학번 | 이름   | 과목 | 성적 | 학과   | 학과장
100  | 김철수 | DB   | A    | 컴퓨터 | 홍교수
100  | 김철수 | OS   | B    | 컴퓨터 | 홍교수
200  | 이영희 | DB   | C    | 컴퓨터 | 홍교수
PK = (학번, 과목) → 이름·학과는 학번에만 종속(부분 종속) → 2NF 위반

[2NF — 부분 종속 제거]
학생(학번, 이름, 학과, 학과장): (100, 김철수, 컴퓨터, 홍교수), (200, 이영희, 컴퓨터, 홍교수)
수강(학번, 과목, 성적)        : (100, DB, A), (100, OS, B), (200, DB, C)
학생 테이블: 학번 → 학과 → 학과장 (이행 종속) → 3NF 위반

[3NF — 이행 종속 제거]
학생(학번, 이름, 학과)   : (100, 김철수, 컴퓨터), (200, 이영희, 컴퓨터)
학과(학과, 학과장)       : (컴퓨터, 홍교수)
수강(학번, 과목, 성적)   : (100, DB, A), (100, OS, B), (200, DB, C)`,
        note: "1NF=원자값, 2NF=부분 종속 제거, 3NF=이행 종속 제거. 키워드 '원-부-이'로 외운다.",
      },
    ],
    mnemonic: "1NF **원자값** → 2NF **부분 종속 제거** → 3NF **이행 종속 제거**. \"원·부·이\".",
  },
  {
    id: "normalization-bcnf-5nf",
    subject: "데이터베이스 구축",
    title: "BCNF · 4NF · 5NF 정규형 비교표",
    summary:
      "BCNF(모든 결정자가 후보키), 4NF(다치 종속 제거), 5NF(조인 종속 제거)와 1NF~5NF 전체 비교표를 정리한다.",
    keywords: ["BCNF", "4NF", "5NF", "보이스 코드", "다치 종속", "조인 종속", "정규형 비교", "PJNF"],
    relatedIds: ["normalization-1to3", "anomaly-fd", "relational-keys"],
    body: `### BCNF(Boyce-Codd Normal Form)
- 3NF를 만족하면서, **모든 결정자(Determinant)가 후보키**인 정규형.
- 3NF는 기본키가 아닌 속성이 기본키를 결정 못하게 하지만, **후보키 일부가 아닌 결정자**가 남을 수 있다 → BCNF에서 제거.
- 예: 강좌(학생, 과목, 교수)에서 (학생, 과목)→교수, **교수→과목** — 교수는 후보키가 아니므로 BCNF 위반(3NF는 만족).
  → (교수, 과목)과 (학생, 교수)로 분해.

### 제4정규형(4NF)
- BCNF를 만족하면서 **다치 종속(Multivalued Dependency)** 을 제거.
- 예: 사원(사원번호, 기술, 언어) — 한 사원이 여러 기술과 여러 언어를 **독립적으로** 가짐 (사원번호 →→ 기술, 사원번호 →→ 언어).
  → (사원번호, 기술), (사원번호, 언어)로 분해.

### 제5정규형(5NF, PJNF)
- 4NF를 만족하면서 **조인 종속(Join Dependency)** 제거 — 모든 조인이 후보키를 통해 손실 없이 재구성될 때까지 분해.

### 정규형 요약
- 정규화가 진행될수록 **중복은 줄고 테이블은 늘어남**(조인 증가). 실무에서는 성능을 위해 의도적으로 **반정규화**.`,
    tables: [
      {
        caption: "1NF ~ 5NF 한눈에",
        headers: ["정규형", "제거 대상", "핵심 조건"],
        rows: [
          ["1NF", "반복 그룹(비원자값)", "모든 속성이 원자값"],
          ["2NF", "부분 함수 종속", "기본키 전체에 완전 종속"],
          ["3NF", "이행 함수 종속", "비키 속성이 다른 비키 속성 결정 불가"],
          ["BCNF", "후보키가 아닌 결정자", "모든 결정자가 후보키"],
          ["4NF", "다치 종속", "다치 종속 제거"],
          ["5NF", "조인 종속", "조인 종속 제거(PJNF)"],
        ],
      },
    ],
    mnemonic: "1 원자값, 2 부분종속, 3 이행종속, **BCNF 결정자=후보키**, 4 다치종속, 5 조인종속.",
  },
  {
    id: "transaction-acid",
    subject: "데이터베이스 구축",
    title: "트랜잭션 — ACID 특성 · 연산자 · 상태",
    summary:
      "트랜잭션의 정의와 ACID(원자성·일관성·고립성·지속성), COMMIT/ROLLBACK, 트랜잭션 상태 전이를 정리한다.",
    keywords: ["트랜잭션", "ACID", "원자성", "일관성", "고립성", "격리성", "지속성", "COMMIT", "ROLLBACK", "트랜잭션 상태", "회복"],
    relatedIds: ["concurrency-control", "isolation-levels", "db-design-distributed", "sql-classification"],
    body: `**트랜잭션(Transaction)**: 데이터베이스의 **하나의 논리적 기능을 수행하기 위한 작업 단위**.

### ACID — 트랜잭션의 4가지 특성
- **원자성(Atomicity)**: 트랜잭션 연산은 **모두 완료되거나 전혀 수행되지 않아야**(All or Nothing). 실패 시 **ROLLBACK**.
- **일관성(Consistency)**: 트랜잭션이 완료된 후 데이터베이스는 **무결성 제약을 만족하는 정상 상태**로 유지.
- **고립성/격리성(Isolation)**: 트랜잭션 수행 중 다른 트랜잭션의 연산이 끼어들어 **오염되지 않게** 독립적으로 수행.
- **지속성/영속성(Durability)**: 완료(COMMIT)된 트랜잭션의 결과는 **영구히 반영**되어 시스템 장애에도 손실되지 않음.

### 트랜잭션 연산자
- **COMMIT**: 트랜잭션의 수행 결과를 데이터베이스에 **영구 반영**.
- **ROLLBACK**: 트랜잭션 실패 시 변경 내용을 **원래 상태로 복구**(이전 COMMIT까지).
- **SAVEPOINT**: 롤백할 위치를 지정하는 중간 저장점.

### 트랜잭션 상태
**활동(Active) → 부분 완료(Partially Committed) → 완료(Committed)** / 실패(Failed) → **철회(Aborted)**.`,
    tables: [
      {
        caption: "ACID 4가지",
        headers: ["특성", "의미", "관련 연산"],
        rows: [
          ["원자성(Atomicity)", "전부 실행 또는 전혀 실행 안 함", "COMMIT / ROLLBACK"],
          ["일관성(Consistency)", "수행 전·후 데이터 무결성 유지", "무결성 제약"],
          ["격리성(Isolation)", "다른 트랜잭션과 독립 수행", "병행제어(로킹)"],
          ["지속성(Durability)", "완료 결과는 영구 반영", "로그·회복"],
        ],
      },
    ],
    mnemonic: "ACID = **원·일·격·지** (원자성·일관성·격리성·지속성). 실패하면 ROLLBACK, 성공하면 COMMIT.",
  },
  {
    id: "concurrency-control",
    subject: "데이터베이스 구축",
    title: "병행제어 기법 — 로킹 · 2PL · 타임스탬프 · MVCC",
    summary:
      "병행제어의 목적, 로킹(로킹 단위·2단계 로킹), 타임스탬프 순서, 다중 버전(MVCC), 낙관적 검증, 교착상태 해결을 정리한다.",
    keywords: ["병행제어", "로킹", "2단계 로킹", "타임스탬프", "다중 버전", "MVCC", "낙관적 병행제어", "교착상태", "로킹 단위", "직렬화"],
    relatedIds: ["transaction-acid", "isolation-levels", "deadlock", "scheduling"],
    body: `### 병행제어(Concurrency Control)
여러 트랜잭션이 동시에 수행될 때 데이터 일관성을 유지하고, **병행 수행의 이점(처리량↑, 응답시간↓)** 을 살리는 기법. 목적: **직렬화 가능성, 무결성 유지, 교착상태 방지, 회복**.

- **로킹(Locking)**: 데이터 항목을 **잠금(Unlock 전까지 접근 제한)**.
  - **로킹 단위(Locking Granularity)**: 잠금 대상 범위(DB > 파일 > 레코드 > 필드). **단위가 클수록 관리 쉬움·병행수준 낮음**, **작을수록 병행수준 높음·오버헤드 큼**.
  - **2단계 로킹(2PL)**: 모든 잠금 연산 후 해제 연산(확장 단계→축소 단계) — 직렬화 보장.
- **타임스탬프 순서(Time Stamp Ordering)**: 트랜잭션에 시간 도장을 부여해 순서대로 처리(교착상태 X, 롤백 발생 가능).
- **다중 버전 병행제어(MVCC)**: 데이터의 여러 버전을 유지해 읽기와 쓰기 간 충돌 감소.
- **낙관적 병행제어(Optimistic)**: 트랜잭션 종료 시 검증(읽기→검증→쓰기 단계) — 충돌 시 롤백.

### 교착상태(Deadlock) 해결
- 예방: 타임스탬프, 2PL.
- 회피/탐지: **대기 그래프(Wait-for Graph)** 사이클 탐지, **자원 할당 그래프**.
- 회복: 희생자 선택 후 **롤백**.`,
    tables: [
      {
        caption: "로킹 단위와 병행성",
        headers: ["로킹 단위", "병행 수준", "관리(오버헤드)"],
        rows: [
          ["루게(큼) — DB/파일", "낮다", "쉽다(적다)"],
          ["작음 — 레코드/필드", "높다", "복잡하다(많다)"],
        ],
      },
    ],
    mnemonic: "로킹 단위↑ → 병행수준↓·오버헤드↓. 병행제어: **로킹, 타임스탬프, MVCC, 낙관적**. 2PL = 확장 후 축소.",
  },
  {
    id: "isolation-levels",
    subject: "데이터베이스 구축",
    title: "트랜잭션 격리수준 4단계 · 이상현상(더티리드 등)",
    summary:
      "READ UNCOMMITTED → READ COMMITTED → REPEATABLE READ → SERIALIZABLE와 Dirty Read·Non-repeatable Read·Phantom Read를 정리한다.",
    keywords: ["격리수준", "READ UNCOMMITTED", "READ COMMITTED", "REPEATABLE READ", "SERIALIZABLE", "Dirty Read", "Non-repeatable Read", "Phantom Read", "이상현상"],
    relatedIds: ["transaction-acid", "concurrency-control", "anomaly-fd"],
    body: `**격리수준(Isolation Level)** 은 트랜잭션 간 어느 정도까지 격리할지 정하는 수준. 수준이 높을수록 **일관성↑, 동시성↓**.

### 4단계 (낮음 → 높음)
1. **READ UNCOMMITTED**: 다른 트랜잭션이 **커밋하지 않은** 데이터도 읽음 → **Dirty Read** 발생.
2. **READ COMMITTED**: **커밋된** 데이터만 읽음 → Dirty Read 방지. **Non-repeatable Read**(같은 쿼리 결과가 달라짐) 발생.
3. **REPEATABLE READ**: 트랜잭션 내에서 같은 쿼리는 항상 같은 결과(읽은 행을 잠금/스냅샷) → **Phantom Read**(새로 삽입된 행이 나타남) 발생 가능.
4. **SERIALIZABLE**: 트랜잭션을 **직렬화**해 가장 엄격하게 격리 → 모든 이상현상 방지, 동시성 최저.

### 이상현상 3가지
- **Dirty Read**: 커밋되지 않은 데이터를 읽음(롤백되면 잘못된 값).
- **Non-repeatable Read**: 한 트랜잭션 안에서 같은 행을 다시 읽었을 때 값이 바뀜(다른 트랜잭션의 UPDATE).
- **Phantom Read**: 범위 조회 시 없던 행이 새로 나타남(다른 트랜잭션의 INSERT).`,
    tables: [
      {
        caption: "격리수준별 이상현상 발생 여부",
        headers: ["격리수준", "Dirty Read", "Non-repeatable Read", "Phantom Read"],
        rows: [
          ["READ UNCOMMITTED", "발생", "발생", "발생"],
          ["READ COMMITTED", "방지", "발생", "발생"],
          ["REPEATABLE READ", "방지", "방지", "발생"],
          ["SERIALIZABLE", "방지", "방지", "방지"],
        ],
      },
    ],
    mnemonic: "격리수준: **RU → RC → RR → S**. Dirty=커밋 전 읽기, Non-repeatable=UPDATE, Phantom=INSERT.",
  },
  {
    id: "sql-classification",
    subject: "데이터베이스 구축",
    title: "SQL 분류 — DDL · DML · DCL · TCL",
    summary:
      "DDL(CREATE/ALTER/DROP/TRUNCATE), DML(SELECT/INSERT/UPDATE/DELETE), DCL(GRANT/REVOKE), TCL(COMMIT/ROLLBACK)과 DELETE·TRUNCATE·DROP 차이를 정리한다.",
    keywords: ["SQL", "DDL", "DML", "DCL", "TCL", "CREATE", "ALTER", "DROP", "TRUNCATE", "GRANT", "REVOKE", "COMMIT", "ROLLBACK", "DELETE"],
    relatedIds: ["sql-select-order", "sql-join", "view-index", "transaction-acid", "dbms-schema"],
    body: `### DDL (Data Definition Language) — 데이터 정의어
데이터베이스 **구조(스키마)를 정의·변경·삭제**.
- **CREATE**: 생성(테이블·뷰·인덱스·사용자).
- **ALTER**: 구조 변경(컬럼 추가/수정/삭제, 제약조건).
- **DROP**: 객체(테이블) **완전 삭제**(구조+데이터, 롤백 불가).
- **TRUNCATE**: 테이블 **내용(행) 전체 삭제**, 구조는 유지, 자동 커밋(롤백 불가, DELETE보다 빠름).

### DML (Data Manipulation Language) — 데이터 조작어
데이터를 **조회·삽입·수정·삭제**.
- **SELECT**, **INSERT**, **UPDATE**, **DELETE**.
- DELETE는 행 단위 삭제, 롤백 가능(트랜잭션 내), TRUNCATE보다 느림.

### DCL (Data Control Language) — 데이터 제어어
권한·보안·무결성 제어.
- **GRANT**: 권한 부여. **REVOKE**: 권한 회수.
- 예) GRANT UPDATE ON STUDENT TO PARK; / REVOKE SELECT ON STUDENT FROM PARK CASCADE;

### TCL (Transaction Control Language) — 트랜잭션 제어어
- **COMMIT**, **ROLLBACK**, **SAVEPOINT**.`,
    tables: [
      {
        caption: "DELETE vs TRUNCATE vs DROP",
        headers: ["구분", "DELETE", "TRUNCATE", "DROP"],
        rows: [
          ["분류", "DML", "DDL", "DDL"],
          ["삭제 대상", "행(조건 지정 가능)", "모든 행", "테이블 구조 + 데이터"],
          ["롤백", "가능", "불가(자동 커밋)", "불가"],
          ["속도", "느림(행 단위)", "빠름", "빠름"],
        ],
      },
    ],
    mnemonic: "DDL=**CREATE·ALTER·DROP·TRUNCATE**, DML=**SELECT·INSERT·UPDATE·DELETE**, DCL=**GRANT·REVOKE**, TCL=**COMMIT·ROLLBACK·SAVEPOINT**.",
  },
  {
    id: "sql-select-order",
    subject: "데이터베이스 구축",
    title: "SQL SELECT 문법 · 실행 순서 · 집계/NULL 처리",
    summary:
      "SELECT 문의 절과 논리적 실행 순서(FROM→WHERE→GROUP BY→HAVING→SELECT→ORDER BY), 집계 함수, NULL, CASE, DISTINCT를 예시와 함께 정리한다.",
    keywords: ["SELECT", "실행 순서", "WHERE", "GROUP BY", "HAVING", "ORDER BY", "집계 함수", "COUNT", "SUM", "AVG", "NULL", "CASE", "DISTINCT"],
    relatedIds: ["sql-classification", "sql-join", "relational-algebra", "view-index"],
    body: `### SELECT 문 구조
SELECT [DISTINCT] 속성
FROM 테이블
WHERE 조건
GROUP BY 속성
HAVING 그룹조건
ORDER BY 속성 [ASC|DESC];

### 논리적 실행 순서 (자주 출제)
**FROM → (JOIN) → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY**
- **WHERE**는 **집계 전** 행을 필터링 — 집계 함수를 WHERE에 쓸 수 없다.
- **HAVING**은 **GROUP BY 후** 그룹을 필터링 — 집계 함수 사용 가능.
- **SELECT 별칭(ALIAS)** 은 ORDER BY에서 사용 가능, WHERE에서는 사용 불가.

### 집계 함수
- **COUNT(\*)**: NULL 포함 행 수, **COUNT(속성)**: NULL 제외 개수.
- **SUM, AVG, MIN, MAX**: NULL은 제외하고 계산.
- **NULL 처리**: IS NULL / IS NOT NULL, NVL/COALESCE(널 값 대체), NULL과 연산 결과는 NULL.

### 자주 쓰는 구문
- **DISTINCT**: 중복 행 제거.
- **LIKE**: %(0개 이상), _(1개) 패턴. 예) WHERE 이름 LIKE '김%'.
- **BETWEEN a AND b**, **IN (..)**, **IS NULL**.
- **CASE WHEN 조건 THEN 값 ... ELSE 값 END**.
- **ORDER BY** 기본 ASC(오름차순).`,
    examples: [
      {
        label: "예시 — 과목별 평균 90 이상인 과목",
        content: `SELECT 과목, AVG(성적) AS 평균
FROM 수강
WHERE 성적 IS NOT NULL
GROUP BY 과목
HAVING AVG(성적) >= 90
ORDER BY 평균 DESC;

실행 순서: FROM 수강 → WHERE(성적 NULL 제외) → GROUP BY 과목
         → HAVING(AVG>=90) → SELECT → ORDER BY`,
        note: "WHERE에는 AVG(성적)을 쓸 수 없고 HAVING에 써야 한다.",
      },
    ],
    mnemonic: "실행 순서: **FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY**. WHERE=행 조건(집계 전), HAVING=그룹 조건(집계 후).",
  },
  {
    id: "sql-join",
    subject: "데이터베이스 구축",
    title: "JOIN 종류 — INNER · LEFT · RIGHT · FULL · CROSS · SELF",
    summary:
      "JOIN의 종류별 결과 행 수를 실제 두 테이블 예시로 비교하고, NATURAL JOIN·셀프 조인·Oracle (+) 표기를 정리한다.",
    keywords: ["JOIN", "INNER JOIN", "LEFT OUTER JOIN", "RIGHT OUTER JOIN", "FULL OUTER JOIN", "CROSS JOIN", "SELF JOIN", "NATURAL JOIN", "등가 조인"],
    relatedIds: ["sql-select-order", "relational-algebra", "sql-classification"],
    body: `### JOIN 종류
- **INNER JOIN**: 두 테이블의 **연결 조건을 만족하는 행만** 반환(= JOIN, WHERE 조인).
- **LEFT OUTER JOIN**: **왼쪽 테이블의 모든 행** + 오른쪽이 없는 경우 NULL.
- **RIGHT OUTER JOIN**: **오른쪽 테이블의 모든 행** + 왼쪽이 없는 경우 NULL.
- **FULL OUTER JOIN**: 양쪽 모든 행, 짝이 없는 쪽은 NULL.
- **CROSS JOIN**: 두 테이블의 **모든 조합(카티션 곱)** — 조건 없음 (행 수 = A행 × B행).
- **SELF JOIN**: 같은 테이블을 **자기 자신과** 조인(별칭 사용, 예: 사원-관리자).
- **NATURAL JOIN**: 두 테이블의 **같은 이름의 모든 속성**으로 자동 자연 조인(중복 속성 제거).
- **등가 조인(Equi Join)**: = 조건. **비등가 조인**: >, <, BETWEEN 등.
- Oracle 문법: **WHERE A.컬럼 = B.컬럼(+)** — (+)가 붙은 쪽이 NULL로 채워지는 쪽(LEFT/RIGHT 구분).`,
    tables: [
      {
        caption: "예시 테이블",
        headers: ["고객.CID", "고객.이름", "주문.CID", "주문.상품"],
        rows: [
          ["1", "김", "1", "책"],
          ["2", "이", "2", "펜"],
          ["3", "박", "—", "—"],
        ],
      },
      {
        caption: "JOIN 결과 행 수 (위 예시)",
        headers: ["JOIN", "결과 행 수", "결과"],
        rows: [
          ["INNER JOIN", "2행", "(1,김,책), (2,이,펜)"],
          ["LEFT OUTER JOIN", "3행", "위 2행 + (3,박,NULL)"],
          ["RIGHT OUTER JOIN", "2행", "(1,김,책), (2,이,펜)"],
          ["FULL OUTER JOIN", "3행", "양쪽 합집합(짝 없는 쪽 NULL)"],
          ["CROSS JOIN", "6행", "3행 × 2행"],
        ],
      },
    ],
    mnemonic: "INNER=조건 만족 행만, LEFT=왼쪽 전부, RIGHT=오른쪽 전부, FULL=양쪽 전부, CROSS=곱(조건 없음), SELF=자기 조인, NATURAL=동일 컬럼 자동 조인.",
  },
  {
    id: "view-index",
    subject: "데이터베이스 구축",
    title: "뷰(View) · 인덱스(Index) · 트리거 · 저장 프로시저",
    summary:
      "뷰의 개념·장단점·갱신 불가 조건, 인덱스의 종류(B트리·클러스터/비클러스터)·장단점, 트리거와 저장 프로시저를 정리한다.",
    keywords: ["뷰", "View", "인덱스", "Index", "B트리", "클러스터링 인덱스", "트리거", "저장 프로시저", "시스템 카탈로그"],
    relatedIds: ["sql-select-order", "db-design-distributed", "sql-classification", "relational-algebra"],
    body: `### 뷰(View) — 가상 테이블
- 하나 이상의 기본 테이블로부터 유도되는 **가상 릴레이션**. 정의만 저장하고 데이터는 저장하지 않음(논리적 데이터 독립성).
- **장점**: 사용자의 **편의성**, **보안**(일부 속성/행만 노출), 논리적 독립성, 데이터 중복 감소.
- **단점**: 기본 테이블과의 종속성(정의 변경 시 영향), 갱신 제약, 성능 저하 가능(조인 등).
- **갱신 불가 조건**: **집계 함수(SUM 등)·GROUP BY·DISTINCT·JOIN·서브쿼리·UNION** 등이 포함된 뷰는 원칙적으로 갱신(INSERT/UPDATE/DELETE) 불가.
- 뷰는 정의 자체를 변경하는 것이 아니라 **CREATE OR REPLACE VIEW** / DROP VIEW.

### 인덱스(Index)
- 검색 속도를 높이기 위한 **보조 데이터 구조**.
- **B 트리 / B+ 트리** 인덱스가 대표적(균형 트리, 검색 O(log n)).
- **클러스터링 인덱스**: 기본키 순서로 **실제 데이터(행)를 정렬**해 저장 — 한 테이블에 하나(기본키).
- **비클러스터링 인덱스**: 별도 인덱스 구조가 행 위치(ROWID)를 가리킴 — 여러 개 가능.
- **장점**: 검색·정렬 속도 향상, 시스템 부하 감소. **단점**: 인덱스 저장 공간 필요, INSERT·UPDATE·DELETE 시 인덱스 갱신으로 **성능 저하**.
- 인덱스를 사용할 수 있는 조건: WHERE, ORDER BY, JOIN의 컬럼. 인덱스 컬럼을 변형하면 사용 불가.

### 트리거 · 저장 프로시저 · 시스템 카탈로그
- **트리거(Trigger)**: INSERT/UPDATE/DELETE 이벤트가 발생할 때 **자동으로 실행**되는 프로그램 — 다른 테이블 갱신·무결성 검사.
- **저장 프로시저(Stored Procedure)**: 데이터베이스에 저장해 호출하는 프로시저 — 성능 향상·재사용.
- **시스템 카탈로그**: DBMS가 스스로 관리하는 메타데이터(테이블·인덱스·권한 정보). **사용자가 SQL로 직접 갱신하지 않는다**(DBMS가 자동 갱신).`,
    tables: [
      {
        caption: "클러스터링 vs 비클러스터링 인덱스",
        headers: ["구분", "클러스터링 인덱스", "비클러스터링 인덱스"],
        rows: [
          ["데이터 정렬", "실제 행을 인덱스 순서로 정렬", "행은 그대로, 인덱스가 위치 참조"],
          ["개수", "테이블당 1개", "여러 개 가능"],
          ["예", "기본키", "보조 인덱스"],
        ],
      },
    ],
    mnemonic: "뷰 = 가상 테이블(집계·GROUP BY·JOIN·DISTINCT 포함 시 갱신 불가). 인덱스 = B트리, 검색↑·쓰기↓. 클러스터링 인덱스는 테이블당 1개.",
  },
  {
    id: "db-design-distributed",
    subject: "데이터베이스 구축",
    title: "데이터베이스 설계 순서 · 분산 DB 투명성 · 회복 기법",
    summary:
      "요구조건 분석→개념→논리→물리 설계, 반정규화, 분산 데이터베이스의 투명성(위치·중복·분할·장애·병행), 로그 기반 회복(UNDO/REDO/검사점)을 정리한다.",
    keywords: ["데이터베이스 설계", "반정규화", "분산 데이터베이스", "투명성", "위치 투명성", "중복 투명성", "분할 투명성", "장애 투명성", "회복", "로그", "검사점", "그림자 페이지"],
    relatedIds: ["dbms-schema", "er-diagram", "transaction-acid", "view-index", "structured-analysis"],
    body: `### 데이터베이스 설계 순서
1. **요구조건 분석** — 사용자·시스템 요구 파악.
2. **개념적 설계** — DBMS에 독립적인 정보 구조(개념 스키마). **E-R 다이어그램**.
3. **논리적 설계** — 특정 DBMS에 맞는 **논리 스키마(릴레이션 스키마)** 설계, **정규화**, 트랜잭션 인터페이스 정의.
4. **물리적 설계** — 저장 구조·접근 경로·인덱스·파티션·**반정규화**, 성능 고려(물리 스키마).
5. **구현(데이터베이스 생성)** — SQL로 DB 생성, 데이터 입력.

- **반정규화(Denormalization)**: 성능 향상을 위해 의도적으로 **중복 허용·테이블 통합/분할 축소·조인 감소** — 무결성 저하·갱신 이상 위험.

### 분산 데이터베이스(Distributed DB)
- 정의: 논리적으로는 하나의 시스템 같지만, **물리적으로 여러 노드(사이트)에 분산**된 데이터베이스.
- 구성: 분산 처리기, 분산 데이터베이스, 통신 네트워크, 분산 DBMS.
- **투명성(Transparency)** — 사용자가 분산 구조를 신경 쓰지 않게 함:
  - **위치 투명성(Location)**: 데이터가 어느 사이트에 있는지 몰라도 접근.
  - **중복 투명성(Replication)**: 데이터 중복 여부/사본 위치를 몰라도 사용.
  - **분할 투명성(Fragmentation)**: 테이블이 분할되어 있어도 하나의 테이블처럼 사용.
  - **장애 투명성(Failure)**: 일부 사이트 장애에도 트랜잭션 완료.
  - **병행 투명성(Concurrency)**: 여러 트랜잭션 동시 수행에도 일관성 유지.
- **장점**: 지역 자치성, 신뢰성·가용성, 병렬 처리, 확장성. **단점**: 복잡한 관리·보안, 통신 비용, 분산 트랜잭션·회복의 어려움.

### 회복(Recovery) 기법
장애(트랜잭션·시스템·미디어) 후 데이터베이스를 정상 상태로 복구.
- **로그(Log) 기반 회복**: 변경 전/후 이미지(백업)를 로그에 기록.
  - **즉시 갱신(Immediate Update)**: 변경 즉시 DB 반영 → 장애 시 **UNDO**(미완료 트랜잭션 되돌리기) + **REDO**(완료 트랜잭션 재적용).
  - **지연 갱신(Deferred Update)**: COMMIT 전까지 DB에 반영 X → 장애 시 **REDO**만 필요.
  - **검사점(Checkpoint)**: 회복 시 작업을 줄이기 위한 중간 지점.
- **그림자 페이지(Shadow Paging)**: 데이터 페이지와 그림자 페이지를 따로 두고 포인터 교체 — 로그 없이 회복.`,
    tables: [
      {
        caption: "분산 DB 투명성 5가지",
        headers: ["투명성", "의미"],
        rows: [
          ["위치 투명성", "데이터의 물리적 위치를 몰라도 접근"],
          ["중복 투명성", "복제(사본) 여부를 몰라도 사용"],
          ["분할 투명성", "분할된 테이블을 하나처럼 사용"],
          ["장애 투명성", "일부 장애에도 트랜잭션 완료"],
          ["병행 투명성", "동시 수행에도 일관성 유지"],
        ],
      },
    ],
    mnemonic: "설계 순서: **요구 → 개념(E-R) → 논리(정규화) → 물리(인덱스·반정규화)**. 회복: 로그 UNDO/REDO + 검사점, 그림자 페이지.",
  },
];
