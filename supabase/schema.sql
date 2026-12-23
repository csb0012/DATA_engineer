-- ============================================================
-- 정보처리기사 필기 연습 웹앱 · Supabase 스키마 (schema.sql)
-- 사용법: Supabase 대시보드 > SQL Editor 에 이 파일 전체를 붙여넣고 실행(Run)하세요.
-- 여러 번 실행해도 안전합니다(idempotent).
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. exams : 회차(모의고사/연습 세트)
--    standard = '2027'  → 2027년 개편 4과목 80문항 기준
--    standard = 'legacy' → 기존 5과목 100문항 기준
-- ────────────────────────────────────────────────────────────
create table if not exists public.exams (
  id text primary key,
  title text not null,
  description text,
  standard text not null default 'legacy' check (standard in ('2027', 'legacy')),
  year integer,
  round integer,
  time_limit_minutes integer not null default 120,
  total_questions integer not null default 0,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────
-- 2. questions : 4지선다 문항
--    choices 는 JSON 배열(문자열 4개), answer_index 는 0~3 (0 = ①)
--    standard_2027_subject 는 2027년 개편 4과목으로의 매핑
--      (소프트웨어 설계 → 소프트웨어 개발 등)
-- ────────────────────────────────────────────────────────────
create table if not exists public.questions (
  id text primary key,
  exam_id text not null references public.exams(id) on delete cascade,
  question_no integer not null,
  subject text not null,
  standard_2027_subject text,
  question_text text not null,
  code_block text,
  choices jsonb not null,
  answer_index integer not null check (answer_index between 0 and 3),
  explanation_hint text,
  created_at timestamptz not null default now(),
  constraint questions_choices_check
    check (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) = 4),
  unique (exam_id, question_no)
);

create index if not exists questions_exam_id_idx on public.questions (exam_id);
create index if not exists questions_subject_idx on public.questions (subject);

-- ────────────────────────────────────────────────────────────
-- 3. explanations : 해설 캐시 (한 번 저장되면 모든 사용자에게 0원으로 즉시 제공)
--    source: seed(기본 제공) / manual(직접 붙여넣기) / ai(Gemini 생성) / import(가져오기)
-- ────────────────────────────────────────────────────────────
create table if not exists public.explanations (
  question_id text primary key references public.questions(id) on delete cascade,
  content text not null,
  source text not null default 'manual' check (source in ('seed', 'manual', 'ai', 'import')),
  model text,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────
-- 4. attempts : 풀이 기록 (누가 · 어떤 문제를 · 몇 번 선택 · 맞았는지)
--    mode: study(학습 모드) / mock(실전 모드) / review(오답 복습)
-- ────────────────────────────────────────────────────────────
create table if not exists public.attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  exam_id text not null references public.exams(id) on delete cascade,
  mode text not null default 'study' check (mode in ('study', 'mock', 'review')),
  selected_index integer not null check (selected_index between 0 and 3),
  is_correct boolean not null,
  session_id uuid,
  answered_at timestamptz not null default now()
);

create index if not exists attempts_user_id_idx on public.attempts (user_id);
create index if not exists attempts_user_question_idx on public.attempts (user_id, question_id);
create index if not exists attempts_exam_id_idx on public.attempts (exam_id);
create index if not exists attempts_answered_at_idx on public.attempts (answered_at desc);

-- ────────────────────────────────────────────────────────────
-- 5. bookmarks : 오답 해결 표시( kind='resolved' ) / 북마크( kind='bookmark' )
-- ────────────────────────────────────────────────────────────
create table if not exists public.bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  kind text not null default 'resolved' check (kind in ('bookmark', 'resolved')),
  created_at timestamptz not null default now(),
  primary key (user_id, question_id, kind)
);

create index if not exists bookmarks_user_id_idx on public.bookmarks (user_id);

-- ────────────────────────────────────────────────────────────
-- updated_at 자동 갱신 트리거
-- ────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists exams_set_updated_at on public.exams;
create trigger exams_set_updated_at
  before update on public.exams
  for each row execute function public.set_updated_at();

drop trigger if exists explanations_set_updated_at on public.explanations;
create trigger explanations_set_updated_at
  before update on public.explanations
  for each row execute function public.set_updated_at();

-- ────────────────────────────────────────────────────────────
-- Row Level Security (RLS)
--  · exams / questions / explanations : 로그인 사용자만 읽기(+임포트·해설 쓰기)
--  · attempts / bookmarks              : 본인(auth.uid()) 데이터만 읽기/쓰기
-- ────────────────────────────────────────────────────────────
alter table public.exams enable row level security;
alter table public.questions enable row level security;
alter table public.explanations enable row level security;
alter table public.attempts enable row level security;
alter table public.bookmarks enable row level security;

-- exams (로그인 사용자 읽기 + 개인 임포트를 위한 쓰기)
drop policy if exists "exams_select_authenticated" on public.exams;
create policy "exams_select_authenticated"
  on public.exams for select to authenticated using (true);

drop policy if exists "exams_insert_authenticated" on public.exams;
create policy "exams_insert_authenticated"
  on public.exams for insert to authenticated with check (true);

drop policy if exists "exams_update_authenticated" on public.exams;
create policy "exams_update_authenticated"
  on public.exams for update to authenticated using (true) with check (true);

drop policy if exists "exams_delete_authenticated" on public.exams;
create policy "exams_delete_authenticated"
  on public.exams for delete to authenticated using (true);

-- questions (로그인 사용자 읽기 + 개인 임포트를 위한 쓰기)
drop policy if exists "questions_select_authenticated" on public.questions;
create policy "questions_select_authenticated"
  on public.questions for select to authenticated using (true);

drop policy if exists "questions_insert_authenticated" on public.questions;
create policy "questions_insert_authenticated"
  on public.questions for insert to authenticated with check (true);

drop policy if exists "questions_update_authenticated" on public.questions;
create policy "questions_update_authenticated"
  on public.questions for update to authenticated using (true) with check (true);

drop policy if exists "questions_delete_authenticated" on public.questions;
create policy "questions_delete_authenticated"
  on public.questions for delete to authenticated using (true);

-- explanations (로그인 사용자 읽기/쓰기/수정)
drop policy if exists "explanations_select_authenticated" on public.explanations;
create policy "explanations_select_authenticated"
  on public.explanations for select to authenticated using (true);

drop policy if exists "explanations_insert_authenticated" on public.explanations;
create policy "explanations_insert_authenticated"
  on public.explanations for insert to authenticated with check (true);

drop policy if exists "explanations_update_authenticated" on public.explanations;
create policy "explanations_update_authenticated"
  on public.explanations for update to authenticated using (true) with check (true);

drop policy if exists "explanations_delete_authenticated" on public.explanations;
create policy "explanations_delete_authenticated"
  on public.explanations for delete to authenticated using (true);

-- attempts (본인 것만)
drop policy if exists "attempts_select_own" on public.attempts;
create policy "attempts_select_own"
  on public.attempts for select to authenticated using (auth.uid() = user_id);

drop policy if exists "attempts_insert_own" on public.attempts;
create policy "attempts_insert_own"
  on public.attempts for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "attempts_update_own" on public.attempts;
create policy "attempts_update_own"
  on public.attempts for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "attempts_delete_own" on public.attempts;
create policy "attempts_delete_own"
  on public.attempts for delete to authenticated using (auth.uid() = user_id);

-- bookmarks (본인 것만)
drop policy if exists "bookmarks_select_own" on public.bookmarks;
create policy "bookmarks_select_own"
  on public.bookmarks for select to authenticated using (auth.uid() = user_id);

drop policy if exists "bookmarks_insert_own" on public.bookmarks;
create policy "bookmarks_insert_own"
  on public.bookmarks for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "bookmarks_update_own" on public.bookmarks;
create policy "bookmarks_update_own"
  on public.bookmarks for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "bookmarks_delete_own" on public.bookmarks;
create policy "bookmarks_delete_own"
  on public.bookmarks for delete to authenticated using (auth.uid() = user_id);

-- 권한(GRANT) — RLS 정책이 허용한 범위 안에서만 동작합니다.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.exams to authenticated;
grant select, insert, update, delete on public.questions to authenticated;
grant select, insert, update, delete on public.explanations to authenticated;
grant select, insert, update, delete on public.attempts to authenticated;
grant select, insert, update, delete on public.bookmarks to authenticated;
grant usage, select on all sequences in schema public to authenticated;
