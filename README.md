# 📚 정처기 필기 연습 웹앱

> **정보처리기사 필기** 연습문제·기출문제를 PC와 폰 어디서나 풀고,
> 틀린 문제를 모아 복습하고, **0원으로 AI 해설을 DB에 캐싱**해 두는 개인 학습 웹앱입니다.

- **Next.js 15 (App Router) + TypeScript + Tailwind CSS**
- **Supabase (Postgres + Auth)** — 무료 플랜
- **Vercel Hobby** — 무료 배포
- **AI 해설** — Google AI Studio 무료 티어 `gemini-2.5-flash` (선택). 한 번 생성/저장한 해설은 DB에서 **0ms · ₩0**으로 즉시 로딩

---

## ✨ 주요 기능

| 기능 | 설명 |
| --- | --- |
| 🔐 이메일/비밀번호 로그인 | Supabase Auth 회원가입·로그인. PC·폰에서 푼 문제/틀린 문제/오답 해결 상태가 자동 동기화 |
| 🏠 대시보드 | 진도·정답률·과목별 통계, 기준 필터(전체 / **2027년 개편 4과목 80문항** / **기존 5과목 100문항**), 회차 카드 목록 |
| 📖 학습 모드 | 보기 선택 즉시 정오답 표시 + DB 해설 즉시 열람. 해설이 없으면 AI 1회 생성 → DB 영구 저장, 또는 **프롬프트 복사 → 붙여넣기 저장** |
| ⏱ 실전 모드 | 타이머, OMR 문항 이동 네비게이터(모바일 모달/데스크톱 사이드바), 제출 후 **과목별 점수 · 과락(40점 미만) · 평균 60점 이상 합격 판정** |
| 📕 오답노트 (`/wrong`) | 내가 틀린 문제 모아보기, 오답만 다시 풀기, 해결 상태 표시(자동/수동) |
| 📥 데이터 임포트 (`/import`) | JSON 파일 업로드로 `exams`·`questions`·`explanations` upsert, 예시 JSON 다운로드, 현재 DB 데이터 내보내기 |
| 🐍 로컬 PDF 파서 | `scripts/parse_sinagong_pdf.py` — 개인 보유 시나공 기출 PDF를 JSON으로 변환 |
| 📱 반응형 | 모바일 우선 UI, 44px 이상 터치 타겟, 데스크톱 넓은 화면 최적화 |

---

## 🚀 초보자도 5분 만에 무료 배포하기

준비물: GitHub 계정, [Supabase](https://supabase.com) 계정(무료), [Vercel](https://vercel.com) 계정(무료).
(선택) [Google AI Studio](https://aistudio.google.com/apikey) 무료 API 키.

### STEP 1. Supabase 프로젝트 만들고 SQL 실행 (약 2분)

1. [supabase.com](https://supabase.com) → **New project** → 프로젝트 이름·DB 비밀번호를 정하고 **Free** 플랜 선택 → Region은 가까운 곳(예: Northeast Asia – Seoul) 선택.
2. 프로젝트가 준비되면 왼쪽 메뉴 **SQL Editor** → **New query**.
3. 이 저장소의 [`supabase/schema.sql`](./supabase/schema.sql) 내용을 **전부 복사해 붙여넣고 Run**.
   - `exams`, `questions`, `explanations`, `attempts`, `bookmarks` 테이블과 인덱스, RLS 정책이 만들어집니다.
4. 새 쿼리에서 [`supabase/seed.sql`](./supabase/seed.sql) 내용을 **전부 붙여넣고 Run**.
   - 직접 작성한 **오리지널 샘플 10문항**(2027 개편 샘플 5문항 + 기존 5과목 샘플 5문항)이 바로 추가됩니다.
   - 8문항은 해설 미리 포함, 2문항은 해설이 비어 있어 AI/수동 해설 저장 흐름을 바로 테스트할 수 있습니다.

### STEP 2. Supabase Auth(이메일 로그인) 설정 확인 (약 1분)

Supabase 대시보드 → 왼쪽 **Authentication**:

1. **Providers → Email**: Enabled 상태인지 확인 (기본 활성화).
2. **URL Configuration**:
   - **Site URL**: 배포 후의 Vercel 주소 (예: `https://my-jeongcheogi.vercel.app`)
   - **Redirect URLs**: 아래 두 개를 추가
     - `https://<내 Vercel 주소>/auth/callback`
     - `http://localhost:3000/auth/callback` (로컬 테스트용)
3. (선택) **Confirm email**:
   - **켜둔 경우(기본값)**: 회원가입 후 메일함의 인증 링크를 눌러야 로그인됩니다. (무료 플랜 메일 발송 횟수 제한에 주의)
   - **끈 경우**: 회원가입 즉시 로그인됩니다. 개인용도라면 끄고 쓰는 편이 편하지만, 공개 배포 시에는 켜 두는 것을 권장합니다.
4. 왼쪽 **Project Settings → API**에서 두 값을 복사해 둡니다.
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - ⚠️ `service_role` 키는 절대 프론트엔드·`NEXT_PUBLIC_*`·GitHub에 넣지 마세요.

### STEP 3. Vercel에 배포 (약 2분)

1. 이 코드를 GitHub 저장소에 올립니다(`csb0012/DATA_engineer` 등).
2. [vercel.com](https://vercel.com) → **Add New… → Project** → GitHub 저장소 **Import**.
3. Framework Preset은 **Next.js** 로 자동 감지됩니다. (Build Command `npm run build`, Output `.next` 그대로)
4. **Environment Variables**에 아래 2개(필수)를 입력합니다.

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon public key |
   | `GEMINI_API_KEY` *(선택)* | Google AI Studio 무료 키 (없어도 정상 동작) |

5. **Deploy** 클릭 → 1~2분 뒤 배포 완료!
6. 배포된 주소로 접속 → **회원가입** → 메일 인증(설정에 따라) → **로그인** → 대시보드에서 샘플 문제를 바로 풀어 보세요.
7. STEP 2의 **Site URL / Redirect URLs**에 실제 Vercel 주소를 다시 한번 확인해 주세요.

### STEP 4. (선택) Gemini 무료 키 발급 — AI 해설 자동 생성

1. [Google AI Studio → API key](https://aistudio.google.com/apikey) 접속 → **Create API key** (무료).
2. Vercel 프로젝트 → **Settings → Environment Variables** → `GEMINI_API_KEY` 추가 → **Redeploy**.
3. 이제 해설이 없는 문항에서 **✨ AI 해설 생성** 버튼을 누르면
   - `explanations` 테이블에 해설이 있는지 먼저 확인 → 있으면 즉시 반환 (0ms, ₩0)
   - 없으면 `gemini-2.5-flash`를 **딱 1회** 호출 → `explanations`에 **영구 저장** → 반환
4. 키가 없거나 호출이 실패해도 앱은 깨지지 않습니다. 화면에 **AI 질문 프롬프트 복사** 버튼과 **해설 붙여넣기 저장** 입력창이 나타나 ChatGPT·Gemini 웹에서 받은 해설을 저장할 수 있습니다.

---

## 💻 로컬에서 실행하기

```bash
# Node.js 18.18+ (Next.js 15는 Node 18.18 이상, 20 LTS 권장)
npm install

# .env.example 을 복사해 .env.local 을 만들고 값을 채웁니다.
cp .env.example .env.local

npm run dev        # http://localhost:3000
npm run build      # 프로덕션 빌드 검증
npm run start      # 빌드 결과 실행
```

> 환경변수가 없어도 `npm run build` 는 성공합니다(각 페이지가 설정 안내 화면을 표시).
> 실제로 앱을 사용하려면 `.env.local` 에 Supabase URL / anon key 를 넣어야 합니다.

---

## 📖 사용 방법

### 기준 필터 — 2027년 개편 대비

정처기 필기는 **2027년부터 4과목 80문항**으로 개편됩니다.

| 구분 | 과목 |
| --- | --- |
| 기존(5과목 100문항) | 소프트웨어 설계 · 소프트웨어 개발 · 데이터베이스 구축 · 프로그래밍 언어 활용 · 정보시스템 구축 관리 |
| **2027년 개편(4과목 80문항)** | **소프트웨어 개발 · 데이터베이스 구축 · 프로그래밍 언어 활용 · 정보시스템 구축 관리** |

- 모든 문항은 `standard_2027_subject` 컬럼으로 4과목 매핑을 가집니다. (예: 소프트웨어 설계 → 소프트웨어 개발)
- 대시보드 상단에서 **전체 / 2027년 개편 / 기존** 필터를 바꿀 수 있고, 2027 기준 회차는 개편 과목명으로 통계·채점됩니다.
- `/import` 로 새 회차를 올릴 때 `standard` 를 `"2027"` 또는 `"legacy"` 로 지정하세요.

### 풀이 모드

- **학습 모드**: 보기를 고르는 즉시 정오답이 표시되고 해설이 열립니다. 같은 문항은 한 번 답하면 잠기며, 문항 이동 그리드에서 초록(정답)/빨강(오답)/회색(미풀이)을 한눈에 볼 수 있습니다.
- **실전 모드**: 타이머(제한시간)가 흐르고, OMR 번호로 문항을 자유롭게 이동할 수 있습니다(모바일 상단 **OMR** 버튼 / 데스크톱 사이드바). **제출하면** 과목별 점수와 **과락(과목별 40점 미만)**, **평균 60점 이상** 기준으로 합격/불합격을 판정합니다. 시간이 끝나면 자동 제출됩니다.
- 모든 풀이는 `attempts` 테이블에 `(누가, 어떤 문제를, 몇 번 선택, 맞았는지, 모드, 시각)` 으로 기록됩니다.

### 오답노트 (`/wrong`)

- 한 번이라도 틀린 문항이 자동으로 모입니다.
- 상태 필터(전체/복습 필요/해결됨), 기준·과목 필터를 지원합니다.
- **다시 보기 · 해설** 로 해설을 바로 확인하거나 다시 풀 수 있고, **해결됨으로 표시** 로 수동 표시도 가능합니다(최근 풀이가 정답이면 자동으로 해결됨 처리).
- **복습 필요 N문항 다시 풀기** 로 오답만 집중 세션을 돌 수 있습니다.

### 데이터 임포트 / 내보내기 (`/import`)

- **JSON 파일 선택** 또는 붙여넣기 → 자동 검증(오류/경고 표시) → **DB에 업로드 (upsert)**.
- **예시 JSON 다운로드** 버튼으로 형식을 바로 받아볼 수 있습니다.
- **현재 DB 데이터 내보내기** 로 내 회차·문항·해설을 백업 JSON으로 내려받을 수 있습니다.
- 기존 해설은 기본적으로 보호되며, 체크박스를 켜야 덮어씁니다.

#### 업로드 JSON 형식

```json
{
  "exams": [
    {
      "id": "my-exam-01",
      "title": "내 연습 세트 1",
      "description": "직접 정리한 연습문제",
      "standard": "legacy",
      "year": 2024,
      "round": 1,
      "time_limit_minutes": 100,
      "is_sample": false
    }
  ],
  "questions": [
    {
      "id": "my-exam-01-q01",
      "exam_id": "my-exam-01",
      "question_no": 1,
      "subject": "소프트웨어 설계",
      "standard_2027_subject": "소프트웨어 개발",
      "question_text": "문제 내용",
      "code_block": null,
      "choices": ["보기1", "보기2", "보기3", "보기4"],
      "answer_index": 2,
      "explanation_hint": "힌트(선택)"
    }
  ],
  "explanations": [
    {
      "question_id": "my-exam-01-q01",
      "content": "**정답은 ③입니다.** 해설 내용...",
      "source": "import"
    }
  ]
}
```

- `answer_index` 는 **0=①, 1=②, 2=③, 3=④** 입니다.
- `standard` 는 `"legacy"` 또는 `"2027"`.
- `standard_2027_subject` 를 비우면 자동 매핑됩니다.
- 문항 객체에 `"explanation": "..."` 문자열을 넣어도 해설로 저장됩니다.

---

## 🐍 시나공 기출 PDF 변환 (로컬 전용)

> ⚠️ **저작권**: 개인적으로 보유한 교재/PDF를 **본인 학습용으로만** 변환하세요.
> 변환된 JSON과 원본 PDF는 **절대 공개 저장소에 커밋하지 마세요**(`.gitignore` 에 `*.private.json`, `/data/` 무시 규칙이 들어 있습니다).
> 공개 저장소에는 코드와 오리지널 샘플만 올라갑니다.

### 1. 설치

```bash
pip install pymupdf
```

### 2. PDF → JSON 변환

```bash
python scripts/parse_sinagong_pdf.py "내_시나공_기출_2024_1회.pdf" \
  --exam-id sinagong-2024-1 \
  --title "2024년 1회 기출 (시나공)" \
  --standard legacy --year 2024 --round 1 --time-limit 100 \
  --subject-ranges "1-20=소프트웨어 설계,21-40=소프트웨어 개발,41-60=데이터베이스 구축,61-80=프로그래밍 언어 활용,81-100=정보시스템 구축 관리" \
  --answers-file answers_2024_1.json \
  --out questions_2024_1.json
```

- **정답 지정** (필수): 다음 중 하나
  - `--answers-file answers.json` → `{ "1": 3, "2": 1, "3": 4, ... }` (1~4, 1=①) 또는 `[3, 1, 4, ...]`
  - `--answers "1:3,2:1,3:4,..."`
  - `--answers "③①④②..."` (문항 수와 길이가 같으면 순서대로 인식)
- **과목 구분**(선택): `--subject-ranges "1-20=소프트웨어 설계,..."`. 생략하면 문항 수를 과목 수로 균등 분할합니다(`--standard 2027` 이면 4과목).
- **페이지 범위**(선택): `--start-page 3 --end-page 40`. PDF 끝에 붙는 "정답 및 해설" 섹션은 자동으로 잘라 냅니다.
- 스크립트는 ①~④ 원문자(또는 `1) 2) 3) 4)`)로 보기를 분리합니다. 보기를 4개 찾지 못한 문항은 경고와 함께 건너뛰며, 결과 JSON에서 직접 보완할 수 있습니다.
- **코드 블록/도표**는 PDF 텍스트 추출 한계로 자동 인식되지 않습니다. 변환 후 JSON의 `code_block` 에 코드를 넣어 다시 업로드하세요(`question_text` 안의 코드는 그대로 텍스트로 들어갑니다).

### 3. 웹앱에 업로드

1. 웹앱에 로그인 → **데이터 임포트(`/import`)**.
2. 변환한 JSON 파일을 선택 → 검증 통과 확인 → **DB에 업로드 (upsert)**.
3. 대시보드에 새 회차가 나타납니다.

### 팁

- PDF가 **스캔 이미지**라면 텍스트가 추출되지 않습니다. OCR(예: `ocrmypdf`)을 먼저 적용하세요.
- 여러 회차를 한 번에 올리려면 각 회차 JSON의 `exams`/`questions`/`explanations` 배열을 합쳐 하나의 JSON으로 업로드해도 됩니다.
- 해설은 `/exam` 페이지에서 AI로 생성하거나, PDF의 해설을 붙여넣어 `explanations` 로 올리면 됩니다.

---

## 💰 0원 유지 주의사항

| 서비스 | 무료 조건 | 주의할 점 |
| --- | --- | --- |
| **Vercel Hobby** | 개인·비상업 프로젝트 무료 | 상업적 사용은 Pro 필요. 개인 학습용으로만 사용하세요 |
| **Supabase Free** | 500MB DB, Auth MAU 50,000 | **7일간 활동이 없으면 프로젝트가 일시정지(Pause)** 될 수 있음 → 대시보드에서 Restore. 한 번씩 앱에 들어오면 해제됩니다 |
| **Gemini 무료 티어** | `gemini-2.5-flash` 무료 할당량(분당/일일 요청 제한) | 해설은 **한 번 생성하면 DB에 저장**되어 이후 전 사용자에게 0원으로 제공됩니다. 연타로 생성을 누르지 마세요. 실패 시 프롬프트 복사 모드로 자동 전환됩니다 |

- 호스팅·DB·AI 모두 무료 범위 안에서 동작하며, **과금이 발생하는 기능은 없습니다**.
- 데이터가 커지면 Supabase DB 용량(무료 500MB)을 확인하세요. 문항 10,000개 + 해설 포함이어도 수 MB 수준이라 오래 사용할 수 있습니다.

---

## 🗄 데이터 구조 (Supabase)

| 테이블 | 역할 | RLS |
| --- | --- | --- |
| `exams` | 회차(모의고사/연습 세트). `standard` = `2027` \| `legacy` | 로그인 사용자 읽기/쓰기(임포트) |
| `questions` | 4지선다 문항 (`choices` JSON 배열 4개, `answer_index` 0~3, `standard_2027_subject` 매핑) | 로그인 사용자 읽기/쓰기(임포트) |
| `explanations` | 해설 캐시(문항당 1개, `source` = seed/manual/ai/import) | 로그인 사용자 읽기/쓰기 |
| `attempts` | 풀이 기록 (`user_id`, `question_id`, `mode`, `selected_index`, `is_correct`, `answered_at`) | **본인(`auth.uid()`)만** 읽기/쓰기 |
| `bookmarks` | 오답 해결 표시(`kind='resolved'`)·북마크 | **본인(`auth.uid()`)만** 읽기/쓰기 |

- `supabase/schema.sql` 은 여러 번 실행해도 안전합니다.
- `supabase/seed.sql` 도 여러 번 실행해도 안전하며, 기존 해설은 덮어쓰지 않습니다.

---

## 🔐 보안 · 저작권 주의사항

1. **이 저장소는 PUBLIC(공개)입니다.**
   - `.env`, `.env.local`, API 키, 비밀번호, `service_role` 키를 **절대 커밋하지 마세요.**
   - `.env.example` 에는 빈 값/예시만 있습니다. 실제 키는 Vercel 환경변수(또는 로컬 `.env.local`)에만 입력하세요.
2. **시나공 등 저작권이 있는 교재의 원문·PDF·변환 JSON**을 저장소에 올리지 마세요. 개인 학습용으로 본인 Supabase DB에만 올리는 것은 개인 이용 범위에서 관리하세요. 공개 저장소에는 **직접 작성한 오리지널 샘플 10문항**만 포함되어 있습니다.
3. `NEXT_PUBLIC_SUPABASE_ANON_KEY` 는 공개되어도 되는 키이지만, **RLS 정책이 켜져 있어야** 안전합니다. `schema.sql` 을 반드시 실행하세요.
4. 이 앱은 이메일/비밀번호를 직접 저장하지 않습니다. 인증은 Supabase Auth가 처리합니다.

---

## 🧰 트러블슈팅

| 증상 | 해결 |
| --- | --- |
| 페이지에 "Supabase 환경변수가 아직 설정되지 않았습니다" 표시 | `.env.local`(로컬) 또는 Vercel Environment Variables에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` 입력 후 재시작/재배포 |
| 회원가입 후 로그인이 안 됨 | 메일함(스팸함 포함)에서 인증 링크 클릭. 또는 Supabase Auth → Confirm email 끄기 |
| 인증 링크 클릭 후 `?error=auth` | Supabase **URL Configuration → Redirect URLs**에 `https://<도메인>/auth/callback` 추가 |
| 로그인은 되는데 문제가 안 보임 | Supabase SQL Editor에서 `supabase/seed.sql` 실행 여부 확인. 로그인 사용자만 읽을 수 있음(RLS) |
| "해설 없음"만 나옴 | `GEMINI_API_KEY` 미설정 → 프롬프트 복사 후 붙여넣기 저장 기능 사용. 키를 넣으면 자동 생성 |
| AI 해설 생성 실패(HTTP 429 등) | 무료 티어 할당량 초과. 잠시 후 재시도하거나 프롬프트 복사 모드 사용 |
| 테스트는 됐는데 이메일 인증 메일이 안 옴 | Supabase 무료 플랜 메일 발송 제한. 잠시 후 재시도 또는 Confirm email 끄기(개인용) |
| PDF 파서가 문항을 못 찾음 | 스캔 이미지 PDF는 OCR 필요. 또는 `--start-page`/`--end-page` 범위 지정 |
| Vercel 배포 후 수정이 반영 안 됨 | Vercel 프로젝트 → Deployments → 최신 배포가 GitHub 커밋과 연결됐는지 확인, 환경변수 변경 시 Redeploy |

---

## 📁 프로젝트 구조

```
├─ supabase/
│  ├─ schema.sql              # 테이블·인덱스·RLS 정책
│  └─ seed.sql                # 오리지널 샘플 10문항 + 해설 8개
├─ src/
│  ├─ app/
│  │  ├─ page.tsx             # 대시보드
│  │  ├─ login/page.tsx       # 로그인·회원가입
│  │  ├─ exam/[id]/page.tsx   # 학습/실전 모드 풀이
│  │  ├─ wrong/page.tsx       # 오답노트
│  │  ├─ import/page.tsx      # JSON 임포트/내보내기
│  │  ├─ auth/callback/route.ts
│  │  └─ api/explanations/
│  │     ├─ generate/route.ts # DB 캐시 → Gemini 1회 → DB 저장 (키 없으면 프롬프트)
│  │     └─ save/route.ts     # 수동/붙여넣기 해설 저장 (인증 필수)
│  ├─ components/             # QuestionCard, ExplanationPanel, ExamRunner, WrongNoteClient 등
│  ├─ lib/
│  │  ├─ supabase/            # client.ts / server.ts / middleware.ts
│  │  ├─ types.ts, format.ts, prompt.ts, attempts.ts, import-format.ts
│  └─ middleware.ts           # 세션 갱신
├─ scripts/parse_sinagong_pdf.py  # 로컬 PDF → JSON 변환 스크립트
├─ .env.example
└─ README.md
```

---

개인 학습용으로 자유롭게 사용하세요. 문제가 있으면 이슈 대신 코드의 README 트러블슈팅 표를 먼저 확인해 보세요. 🙌
