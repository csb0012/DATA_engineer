#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
시나공 기출문제 PDF → 정보처리기사 필기 연습 웹앱용 JSON 변환 스크립트 (로컬 전용)

⚠️ 저작권 안내
  이 스크립트는 사용자가 개인적으로 구입/보유한 PDF를 본인 학습용으로 변환하기 위한
  도구입니다. 변환 결과(JSON)와 PDF 원본은 절대 공개 저장소(GitHub)에 커밋하지 마세요.
  Supabase DB(개인 프로젝트) 또는 본인 PC에만 보관하세요.

사용 예시
  pip install pymupdf
  python scripts/parse_sinagong_pdf.py 시나공_기출_2024_1회.pdf \
      --exam-id sinagong-2024-1 --title "2024년 1회 기출 (시나공)" \
      --standard legacy --year 2024 --round 1 --time-limit 100 \
      --answers-file answers_2024_1.json --out questions_2024_1.json

  답안 파일(answers_2024_1.json) 예:
    { "1": 3, "2": 1, "3": 4, ... }        (1~4, 1=①)
    [3, 1, 4, ...]                          (순서대로)
  또는 명령줄로 바로:
    --answers "1:3,2:1,3:4,..."
    --answers "③①④..."                      (문항 수와 길이가 같으면 순서대로 인식)

  과목 구분(기본값: 문항 수를 과목 수로 균등 분할):
    --subject-ranges "1-20=소프트웨어 설계,21-40=소프트웨어 개발,41-60=데이터베이스 구축,61-80=프로그래밍 언어 활용,81-100=정보시스템 구축 관리"

  변환한 JSON은 웹앱의 /import 페이지에서 업로드(upsert)하면 됩니다.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from dataclasses import dataclass, field
from typing import Any

# ── 2027 개편 과목 매핑 ─────────────────────────────────────────
SUBJECTS_2027 = [
    "소프트웨어 개발",
    "데이터베이스 구축",
    "프로그래밍 언어 활용",
    "정보시스템 구축 관리",
]
SUBJECTS_LEGACY = [
    "소프트웨어 설계",
    "소프트웨어 개발",
    "데이터베이스 구축",
    "프로그래밍 언어 활용",
    "정보시스템 구축 관리",
]
SUBJECT_2027_MAP = {
    "소프트웨어 설계": "소프트웨어 개발",
    "소프트웨어 개발": "소프트웨어 개발",
    "데이터베이스 구축": "데이터베이스 구축",
    "프로그래밍 언어 활용": "프로그래밍 언어 활용",
    "정보시스템 구축 관리": "정보시스템 구축 관리",
}

CIRCLED = "①②③④"
CIRCLED_TO_INDEX = {"①": 0, "②": 1, "③": 2, "④": 3}


@dataclass
class ParsedQuestion:
    number: int
    stem: str
    choices: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def import_pymupdf():
    try:
        import pymupdf as fitz  # PyMuPDF >= 1.24
        return fitz
    except Exception:
        pass
    try:
        import fitz  # 구버전 PyMuPDF
        return fitz
    except Exception:
        print(
            "PyMuPDF 가 설치되어 있지 않습니다.\n"
            "  pip install pymupdf\n"
            "명령으로 설치한 뒤 다시 실행해 주세요.",
            file=sys.stderr,
        )
        sys.exit(1)


def extract_pdf_text(pdf_path: str, start_page: int | None, end_page: int | None) -> str:
    fitz = import_pymupdf()
    doc = fitz.open(pdf_path)
    pages: list[str] = []
    first = max(0, (start_page - 1) if start_page else 0)
    last = min(len(doc), end_page if end_page else len(doc))
    for page_no in range(first, last):
        pages.append(doc[page_no].get_text("text"))
    doc.close()
    text = "\n".join(pages)
    # 눈에 보이지 않는 공백/제어문자 정리
    text = text.replace("\u00a0", " ").replace("\u200b", "").replace("\ufeff", "")
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    return text


def cut_answer_section(text: str) -> str:
    """본문 뒤에 붙는 '정답 및 해설' 섹션을 잘라낸다."""
    lines = text.split("\n")
    for i, line in enumerate(lines):
        stripped = line.strip()
        if re.match(r"^[\[【(]?\s*(정답\s*및\s*해설|정답\s*및\s*풀이|빠른\s*정답|정답표)\s*[\]】)]?$", stripped):
            if i > 5:  # 문서 앞부분 제목이 아닌 경우만
                return "\n".join(lines[:i])
        if re.match(r"^(정답\s*및\s*해설|빠른\s*정답)\s*[:：]", stripped) and i > 5:
            return "\n".join(lines[:i])
    return text


def find_question_starts(text: str) -> list[tuple[int, int]]:
    """
    'N.' 또는 'N．' 로 시작하는 줄 중 문항 번호가 1부터 순서대로 이어지는 것만
    (번호, 시작 위치) 로 반환한다. (연도 '2024.' 같은 오탐 방지)
    """
    candidates = [
        (m.start(), int(m.group(1)))
        for m in re.finditer(r"(?m)^\s*(\d{1,3})\s*[.．]\s*", text)
    ]
    starts: list[tuple[int, int]] = []
    expected = 1
    for pos, number in candidates:
        if number == expected:
            starts.append((pos, number))
            expected += 1
        # number < expected: 앞 문항 본문 안의 번호 목록 등 → 무시
    return starts


def clean_text(s: str) -> str:
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r"\s*\n\s*", " ", s)
    return s.strip()


def split_choices(block: str, number: int) -> ParsedQuestion:
    """
    문항 블록에서 문제 본문과 보기 4개를 분리한다.
    1순위: ①②③④ 원문자 마커
    2순위: 줄 시작의 1) 2) 3) 4) 또는 (1)(2)(3)(4)
    """
    warnings: list[str] = []

    # ── 1순위: ①②③④ ─────────────────────────────────────
    boundaries: list[tuple[int, str]] = []
    search_from = 0
    for marker in CIRCLED:
        idx = block.find(marker, search_from)
        if idx == -1:
            boundaries = []
            break
        boundaries.append((idx, marker))
        search_from = idx + 1

    if len(boundaries) == 4:
        stem = clean_text(block[: boundaries[0][0]])
        choices: list[str] = []
        for i in range(4):
            start = boundaries[i][0] + 1
            end = boundaries[i + 1][0] if i < 3 else len(block)
            choices.append(clean_text(block[start:end]))
        if any(not c for c in choices):
            warnings.append(f"문항 {number}: 빈 보기가 있습니다.")
        return ParsedQuestion(number=number, stem=stem, choices=choices, warnings=warnings)

    # ── 2순위: 1) 2) 3) 4) 또는 (1) ... ───────────────────
    pattern = re.compile(r"(?m)^\s*[\(（]?([1-4])[\)）]\s*")
    matches = list(pattern.finditer(block))
    by_num: dict[int, re.Match[str]] = {}
    for m in matches:
        n = int(m.group(1))
        if n not in by_num:
            by_num[n] = m
    if all(n in by_num for n in (1, 2, 3, 4)):
        ordered = [by_num[n] for n in (1, 2, 3, 4)]
        # 위치가 1→4 순서인지 확인
        if all(ordered[i].start() < ordered[i + 1].start() for i in range(3)):
            stem = clean_text(block[: ordered[0].start()])
            choices = []
            for i in range(4):
                start = ordered[i].end()
                end = ordered[i + 1].start() if i < 3 else len(block)
                choices.append(clean_text(block[start:end]))
            return ParsedQuestion(
                number=number, stem=stem, choices=choices, warnings=warnings
            )

    # ── 실패: 보기를 찾지 못함 ─────────────────────────────
    warnings.append(
        f"문항 {number}: 보기(①②③④ 또는 1)~4))를 찾지 못했습니다. 수동으로 수정이 필요합니다."
    )
    return ParsedQuestion(
        number=number, stem=clean_text(block), choices=[], warnings=warnings
    )


def parse_questions(text: str) -> list[ParsedQuestion]:
    starts = find_question_starts(text)
    if not starts:
        return []
    questions: list[ParsedQuestion] = []
    for i, (pos, number) in enumerate(starts):
        end = starts[i + 1][0] if i + 1 < len(starts) else len(text)
        block = text[pos:end]
        # 맨 앞의 문항 번호 'N.' 제거
        block = re.sub(r"^\s*\d{1,3}\s*[.．]\s*", "", block, count=1)
        questions.append(split_choices(block, number))
    return questions


def parse_subject_ranges(spec: str) -> list[tuple[int, int, string]]:
    ranges: list[tuple[int, int, string]] = []
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        m = re.match(r"^(\d+)\s*[-~]\s*(\d+)\s*=\s*(.+)$", part)
        if not m:
            raise ValueError(
                f"과목 범위 형식이 올바르지 않습니다: '{part}' "
                "(예: 1-20=소프트웨어 설계)"
            )
        ranges.append((int(m.group(1)), int(m.group(2)), m.group(3).strip()))
    return ranges


def default_subject_ranges(
    first_no: int, last_no: int, standard: str
) -> list[tuple[int, int, string]]:
    subjects = SUBJECTS_2027 if standard == "2027" else SUBJECTS_LEGACY
    total = last_no - first_no + 1
    if total <= 0:
        return []
    n = len(subjects)
    base = total // n
    remainder = total % n
    ranges: list[tuple[int, int, string]] = []
    cursor = first_no
    for i, subject in enumerate(subjects):
        size = base + (1 if i < remainder else 0)
        if size <= 0:
            continue
        ranges.append((cursor, cursor + size - 1, subject))
        cursor += size
    return ranges


def parse_answers_value(value: Any) -> dict[int, int]:
    """다양한 형태의 답안 입력을 {문항번호: 0-based index} 로 변환."""
    result: dict[int, int] = {}

    def to_index(v: Any) -> int | None:
        if isinstance(v, bool):
            return None
        if isinstance(v, int):
            return v - 1 if 1 <= v <= 4 else None
        if isinstance(v, str):
            s = v.strip()
            if s in CIRCLED_TO_INDEX:
                return CIRCLED_TO_INDEX[s]
            if s.isdigit() and 1 <= int(s) <= 4:
                return int(s) - 1
        return None

    if isinstance(value, dict):
        for k, v in value.items():
            try:
                no = int(str(k).strip())
            except ValueError:
                continue
            idx = to_index(v)
            if idx is not None:
                result[no] = idx
        return result

    if isinstance(value, list):
        for i, v in enumerate(value, start=1):
            idx = to_index(v)
            if idx is not None:
                result[i] = idx
        return result

    if isinstance(value, str):
        text = value.strip()
        # "1:3,2:1,..." 또는 "1=3 2=1"
        if re.search(r"\d+\s*[:=]\s*[1-4①②③④]", text):
            for m in re.finditer(r"(\d+)\s*[:=]\s*([1-4①②③④])", text):
                no = int(m.group(1))
                idx = to_index(m.group(2))
                if idx is not None:
                    result[no] = idx
            return result
        # 원문자 나열 "③①④..."
        chars = [c for c in text if c in CIRCLED_TO_INDEX]
        if chars and len(chars) == len(text.replace(" ", "").replace(",", "")):
            for i, c in enumerate(chars, start=1):
                result[i] = CIRCLED_TO_INDEX[c]
            return result
        # 숫자 나열 "3142..."
        digits = re.sub(r"[\s,]", "", text)
        if digits.isdigit() and all(c in "1234" for c in digits):
            for i, c in enumerate(digits, start=1):
                result[i] = int(c) - 1
            return result
        # 파일 경로로 해석 시도
        if os.path.exists(text):
            with open(text, "r", encoding="utf-8") as f:
                content = f.read()
            try:
                return parse_answers_value(json.loads(content))
            except json.JSONDecodeError:
                return parse_answers_value(content)
        raise ValueError(
            "답안 형식을 해석하지 못했습니다. 예: \"1:3,2:1,3:4\" 또는 JSON 파일 경로"
        )

    raise ValueError("답안 형식을 해석하지 못했습니다.")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="시나공 기출문제 PDF → 정보처리기사 필기 연습 웹앱 JSON 변환 (로컬 전용)"
    )
    parser.add_argument("pdf", help="PDF 파일 경로 (개인 보유 시나공 기출 PDF)")
    parser.add_argument("--out", default="questions.json", help="출력 JSON 경로")
    parser.add_argument("--exam-id", default=None, help="회차 id (영문/숫자/-/_. 예: sinagong-2024-1)")
    parser.add_argument("--title", default=None, help="회차 제목")
    parser.add_argument("--description", default="", help="회차 설명")
    parser.add_argument(
        "--standard",
        choices=["legacy", "2027"],
        default="legacy",
        help="기준: legacy(기존 5과목) 또는 2027(2027 개편 4과목)",
    )
    parser.add_argument("--year", type=int, default=None)
    parser.add_argument("--round", type=int, default=None)
    parser.add_argument("--time-limit", type=int, default=None, help="제한시간(분)")
    parser.add_argument(
        "--subject-ranges",
        default=None,
        help='과목 구분 예: "1-20=소프트웨어 설계,21-40=소프트웨어 개발,..." (생략 시 균등 분할)',
    )
    parser.add_argument(
        "--answers",
        default=None,
        help='정답: "1:3,2:1,..." / "③①④..." / 답안 JSON 파일 경로',
    )
    parser.add_argument("--answers-file", default=None, help="정답 JSON 파일 경로")
    parser.add_argument("--start-page", type=int, default=None, help="PDF 시작 페이지(1부터)")
    parser.add_argument("--end-page", type=int, default=None, help="PDF 끝 페이지(포함)")
    parser.add_argument(
        "--self-check",
        action="store_true",
        help="PDF 대신 샘플 텍스트로 파서만 점검",
    )
    args = parser.parse_args()

    if not os.path.exists(args.pdf):
        print(f"PDF 파일을 찾을 수 없습니다: {args.pdf}", file=sys.stderr)
        sys.exit(1)

    exam_id = args.exam_id or re.sub(
        r"[^a-zA-Z0-9_-]+", "-", os.path.splitext(os.path.basename(args.pdf))[0]
    ).strip("-") or "imported-exam"

    raw_text = extract_pdf_text(args.pdf, args.start_page, args.end_page)
    body = cut_answer_section(raw_text)
    parsed = parse_questions(body)

    if not parsed:
        print(
            "문항을 찾지 못했습니다. PDF가 스캔 이미지라면 텍스트 추출이 되지 않습니다(OCR 필요).\n"
            "또는 문항이 '1.' 형식이 아닌 다른 형식일 수 있습니다.",
            file=sys.stderr,
        )
        sys.exit(2)

    # ── 답안 ───────────────────────────────────────────────
    answers: dict[int, int] = {}
    answers_source = args.answers_file or args.answers
    if answers_source:
        try:
            with open(answers_source, "r", encoding="utf-8") as f:
                content = f.read()
            try:
                answers = parse_answers_value(json.loads(content))
            except json.JSONDecodeError:
                answers = parse_answers_value(content)
        except (OSError, UnicodeDecodeError, ValueError):
            try:
                answers = parse_answers_value(answers_source)
            except ValueError as e:
                print(str(e), file=sys.stderr)
                sys.exit(1)

    missing_answers = [q.number for q in parsed if q.number not in answers]
    if missing_answers:
        print(
            "정답이 없는 문항이 있습니다: "
            + ", ".join(str(n) for n in missing_answers[:30])
            + (" ..." if len(missing_answers) > 30 else "")
            + "\n--answers-file 로 정답 JSON(예: {\"1\": 3, \"2\": 1, ...})을 지정해 주세요.",
            file=sys.stderr,
        )
        sys.exit(2)

    # ── 과목 ───────────────────────────────────────────────
    first_no = parsed[0].number
    last_no = parsed[-1].number
    try:
        ranges = (
            parse_subject_ranges(args.subject_ranges)
            if args.subject_ranges
            else default_subject_ranges(first_no, last_no, args.standard)
        )
    except ValueError as e:
        print(str(e), file=sys.stderr)
        sys.exit(1)

    def subject_of(no: int) -> str:
        for start, end, subject in ranges:
            if start <= no <= end:
                return subject
        return "기타"

    # ── JSON 생성 ──────────────────────────────────────────
    question_items: list[dict[str, Any]] = []
    warnings: list[str] = []
    skipped: list[int] = []

    for q in parsed:
        warnings.extend(q.warnings)
        if len(q.choices) != 4 or any(not c.strip() for c in q.choices):
            skipped.append(q.number)
            continue
        subject = subject_of(q.number)
        question_items.append(
            {
                "id": f"{exam_id}-q{q.number:02d}",
                "exam_id": exam_id,
                "question_no": q.number,
                "subject": subject,
                "standard_2027_subject": SUBJECT_2027_MAP.get(subject, subject),
                "question_text": q.stem,
                "code_block": None,
                "choices": q.choices,
                "answer_index": answers[q.number],
                "explanation_hint": None,
            }
        )

    exam_item = {
        "id": exam_id,
        "title": args.title or exam_id,
        "description": args.description or "",
        "standard": args.standard,
        "year": args.year,
        "round": args.round,
        "time_limit_minutes": args.time_limit or (100 if args.standard == "2027" else 120),
        "total_questions": len(question_items),
        "is_sample": False,
    }

    payload = {
        "exams": [exam_item],
        "questions": question_items,
        "explanations": [],
    }

    out_dir = os.path.dirname(os.path.abspath(args.out))
    if out_dir and not os.path.exists(out_dir):
        os.makedirs(out_dir, exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(f"✅ 변환 완료: {args.out}")
    print(f"   회차 id   : {exam_id}")
    print(f"   기준      : {args.standard} ({'4과목' if args.standard == '2027' else '5과목'})")
    print(f"   문항 수   : {len(question_items)} (발견 {len(parsed)}문항)")
    print(f"   과목 구분 : {', '.join(f'{s}-{e}:{sub}' for s, e, sub in ranges)}")
    if skipped:
        print(
            f"   ⚠️ 건너뜀  : 문항 {', '.join(str(n) for n in skipped)} "
            "(보기를 4개 찾지 못함 — /import JSON에서 직접 보완 후 업로드하세요)",
            file=sys.stderr,
        )
    if warnings:
        print(f"   경고 {len(warnings)}건:")
        for w in warnings[:20]:
            print("     - " + w)
    print()
    print("다음 단계:")
    print("  1) 웹앱 로그인 → /import 페이지로 이동")
    print("  2) 위 JSON 파일을 업로드 (upsert)")
    print("  3) 코드 블록·수식이 깨진 문항은 JSON에서 code_block / question_text 를 다듬어 다시 업로드")
    print("  ⚠️ 변환된 JSON과 원본 PDF는 절대 GitHub 공개 저장소에 커밋하지 마세요.")


if __name__ == "__main__":
    main()
