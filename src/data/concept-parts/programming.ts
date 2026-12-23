import type { Concept } from "./types";

export const PROGRAMMING_CONCEPTS: Concept[] = [
  {
    id: "c-pointer-array",
    subject: "프로그래밍 언어 활용",
    title: "C 포인터와 배열 — 주소·역참조·포인터 연산",
    summary:
      "포인터 선언·역참조(&, *), 배열과 포인터의 관계, 포인터 연산(증감·가감)을 실제 코드 출력 예시로 정리한다.",
    keywords: ["C언어", "포인터", "배열", "역참조", "주소", "포인터 연산", "이중 포인터", "&", "*"],
    relatedIds: ["c-increment-operator", "c-bit-operator", "memory-management"],
    body: `### 포인터 기본
- 포인터 변수는 **메모리 주소**를 저장한다. int *p: int형을 가리키는 포인터.
- **&x**: 변수 x의 주소. **\*p**: p가 가리키는 곳의 값(역참조).
- **이중 포인터(int \*\*pp)**: 포인터의 주소를 저장.
- 배열 이름 a는 **첫 원소의 주소(&a[0])** 와 같다. a[i] = *(a + i) = i[a].
- 포인터에 ±n을 하면 **n × (가리키는 자료형의 크기)** 만큼 주소가 이동한다. (int형이면 4바이트씩)`,
    examples: [
      {
        label: "예시 1 — 주소 계산 (int형 = 4Byte, a[0] 주소 = 10)",
        content: `#include <stdio.h>
int main() {
    int a[] = {14, 22, 30, 38};
    printf("%u, ", &a[2]);   // 10 + 2*4 = 18
    printf("%u", a);         // a = &a[0] = 10
    return 0;
}
출력: 18, 10`,
        note: "a[i]의 주소 = a의 주소 + i × sizeof(int). 기출에 자주 나오는 유형.",
      },
      {
        label: "예시 2 — 포인터 역참조와 연산",
        content: `int a = 10;
int *p = &a;
int **pp = &p;
printf("%d %d %d", a, *p, **pp);   // 10 10 10

int arr[5] = {10, 20, 30, 40, 50};
int *q = arr;                       // &arr[0]
printf("%d %d %d", *q, *(q+2), q[3]); // 10 30 40
q++;                                // arr+1 가리킴
printf("%d", *q);                   // 20
printf("%d", *(q+1) + *q);          // 30 + 20 = 50`,
      },
    ],
    mnemonic: "**&**=주소, **\***=역참조. a[i] = *(a+i). 포인터 ±n은 **n×자료형 크기**만큼 이동.",
  },
  {
    id: "c-increment-operator",
    subject: "프로그래밍 언어 활용",
    title: "증감 연산자(전위/후위) · 연산자 우선순위 · 형변환",
    summary:
      "x++와 ++x의 차이, 대입식 안에서의 증감 연산자 계산, 연산자 우선순위와 묵시적/명시적 형변환을 예시로 정리한다.",
    keywords: ["증감 연산자", "전위", "후위", "x++", "++x", "연산자 우선순위", "형변환", "묵시적 형변환", "명시적 형변환", "C언어", "Java"],
    relatedIds: ["c-pointer-array", "c-bit-operator", "java-traps", "python-traps"],
    body: `### 증감 연산자
- **후위(x++)**: **현재 값 사용 후** 1 증가.
- **전위(++x)**: **먼저 1 증가 후** 값 사용.
- 식 안에서는 \"값 사용 시점\"이 다르므로 대입문과 함께 자주 출제된다.

### 연산자 우선순위 (높음 → 낮음)
1. **단항**: ++, --, !, ~, (자료형)캐스트, * & (포인터/주소)
2. **산술**: * / % → + −
3. **시프트**: << >>
4. **관계**: < <= > >=
5. **동등**: == !=
6. **비트**: & → ^ → |
7. **논리**: && → ||
8. **조건(삼항)**: ? :
9. **대입**: =, +=, -=, *= 등 (오른쪽에서 왼쪽)
10. **콤마**: ,

### 형변환
- **묵시적(자동) 형변환**: 작은 타입 → 큰 타입(승격). int → long → float → double.
- **명시적(강제) 형변환**: (int)3.7 → 3 (소수점 버림). 실수 → 정수는 **버림**.

### 단락 평가(Short-circuit)
- **A && B**: A가 거짓이면 B 평가 안 함. **A || B**: A가 참이면 B 평가 안 함.
- 부호 연산: -10 % 3 == -1 (C/Java는 나누는 수의 부호가 아니라 피제수 부호), Python은 -10 % 3 == 2.`,
    examples: [
      {
        label: "예시 1 — x++와 --x (기출 그대로)",
        content: `int x = 5, y = 0, z = 0;
y = x++;   // y에 5 대입 후 x=6
z = --x;   // x를 5로 감소 후 z에 5 대입
printf("%d %d %d", x, y, z);
출력: 5 5 5`,
      },
      {
        label: "예시 2 — 후위/전위 조합",
        content: `int a = 10, b = 20;
int c = a++ + ++b;
// a++ : 10 사용 후 a=11
// ++b : b=21 로 증가 후 21 사용
// c = 10 + 21 = 31, a=11, b=21`,
      },
      {
        label: "예시 3 — 형변환",
        content: `int a = 7, b = 2;
double r = a / b;              // 정수 나눗셈 7/2 = 3 → r = 3.0
double r2 = (double)a / b;     // 7.0 / 2 = 3.5
int c = (int)3.9;              // 3 (버림)
printf("%.1f %.1f %d", r, r2, c); // 3.0 3.5 3`,
      },
    ],
    mnemonic: "후위 x++ = **쓰고 나서 증가**, 전위 ++x = **증가하고 나서 사용**. int끼리 /는 정수 나눗셈.",
  },
  {
    id: "c-bit-operator",
    subject: "프로그래밍 언어 활용",
    title: "비트 연산 · 시프트 연산 계산",
    summary:
      "AND(&)·OR(|)·XOR(^)·NOT(~)·시프트(<<, >>)를 2진수로 직접 계산하는 예시와 XOR 교환 트릭을 정리한다.",
    keywords: ["비트 연산", "시프트", "AND", "OR", "XOR", "NOT", "왼쪽 시프트", "오른쪽 시프트", "2의 보수"],
    relatedIds: ["c-pointer-array", "c-increment-operator", "ip-subnetting"],
    body: `### 비트 연산자 (비트 단위)
- **a & b (AND)**: 둘 다 1이면 1.
- **a | b (OR)**: 하나라도 1이면 1.
- **a ^ b (XOR)**: 서로 다르면 1(같으면 0).
- **~a (NOT)**: 비트 반전 — C 2의 보수 표현에서 ~a = −a − 1.
- **a << n (왼쪽 시프트)**: n비트 왼쪽 이동 = **a × 2^n**.
- **a >> n (오른쪽 시프트)**: n비트 오른쪽 이동 = **a ÷ 2^n** (정수, 부호 유지).
- **XOR 교환**: a ^= b; b ^= a; a ^= b; → a, b 값 교환(임시 변수 없이).`,
    examples: [
      {
        label: "예시 — a = 10, b = 6",
        content: `10 = 1010(2), 6 = 0110(2)

a & b  = 0010(2) = 2
a | b  = 1110(2) = 14
a ^ b  = 1100(2) = 12
~a     = -11   ( = -a - 1 )
a << 2 = 101000(2) = 40   (10 × 4)
a >> 1 = 0101(2) = 5      (10 ÷ 2)`,
      },
    ],
    mnemonic: "**<< n = ×2^n**, **>> n = ÷2^n**. XOR은 다르면 1. ~a = -a-1.",
  },
  {
    id: "java-traps",
    subject: "프로그래밍 언어 활용",
    title: "Java 문법 함정 — == vs equals · String · 상속 · 예외",
    summary:
      "Java의 문자열 비교(==와 equals), String 불변성, while 조건식에서 x-- > 0 같은 함정, static·상속·try-catch를 예시로 정리한다.",
    keywords: ["Java", "equals", "==", "String", "while", "x--", "상속", "static", "try-catch", "StringBuilder", "char"],
    relatedIds: ["overloading-overriding", "python-traps", "python-string-slice", "solid-oop", "c-increment-operator"],
    body: `### 문자열 비교 — == vs equals()
- **==**: **참조(주소)** 비교. 리터럴끼리 같은 객체를 공유하면 true지만 new String은 다른 객체 → false.
- **equals()**: **값(내용)** 비교. 문자열 비교는 반드시 equals().
- String은 **불변(immutable)** — 연산 시 새 객체 생성. 변경이 많으면 **StringBuilder**(멀티스레드 안전은 **StringBuffer**).

### Java 함정 포인트
- **while (x-- > 0)**: 조건 비교에 **증가 전 값** 사용 후 x 감소. 반복 횟수 계산 시 주의.
- **배열/문자열**: str.toCharArray()로 char 배열, str.length(), str.charAt(i), str.substring(a, b).
- **정수/실수 나눗셈**: int / int는 정수 나눗셈. (double) 캐스팅 필요.
- **static**: 클래스 변수/메서드 — 객체 생성 없이 접근. 인스턴스 멤버 접근 불가.
- **상속**: extends(클래스, 단일 상속), implements(인터페이스, 다중 구현). super.
- **예외 처리**: try-catch-finally. finally는 예외와 무관하게 실행. checked/unchecked 예외.
- **향상된 for문**: for (char c : s) — 배열·컬렉션 순회.`,
    examples: [
      {
        label: "예시 1 — while(x-- > 0) 결과 (기출 그대로)",
        content: `int x = 7, y = 0;
while (x-- > 0) {
    if (x % 3 == 0) continue;
    y++;
}
System.out.print(y);
// x: 7→6 (x=6, 6%3=0 continue)
//    6→5 (y=1)
//    5→4 (y=2)
//    4→3 (3%3=0 continue)
//    3→2 (y=3)
//    2→1 (y=4)
//    1→0 (0%3=0 continue)
//    0→-1 (조건 거짓 종료)
// 출력: 4`,
      },
      {
        label: "예시 2 — 문자열 비교와 문자 세기",
        content: `String a = "Java";
String b = "Java";
String c = new String("Java");
System.out.println(a == b);      // true  (리터럴 공유)
System.out.println(a == c);      // false (다른 객체)
System.out.println(a.equals(c)); // true  (내용 비교)

String str = "Message Queueing";
char s[] = str.toCharArray();
int r = 0;
for (char ch : s)
    if (ch == 'e') r++;
System.out.print(r);   // 'e'는 4개 → 4`,
      },
    ],
    mnemonic: "문자열 비교는 **equals()**, ==는 주소 비교. while(x-- > 0)은 **비교에 x의 원래 값 사용 후 감소**.",
  },
  {
    id: "overloading-overriding",
    subject: "프로그래밍 언어 활용",
    title: "오버로딩 vs 오버라이딩 · 객체지향 프로그래밍(Java)",
    summary:
      "오버로딩(컴파일 시 다형성)과 오버라이딩(실행 시 다형성)의 차이, 추상 클래스·인터페이스, 접근 제어자를 정리한다.",
    keywords: ["오버로딩", "오버라이딩", "Overloading", "Overriding", "다형성", "추상 클래스", "인터페이스", "상속", "접근 제어자", "static"],
    relatedIds: ["java-traps", "solid-oop", "gof-behavioral"],
    body: `### 오버로딩(Overloading) vs 오버라이딩(Overriding)
- **오버로딩**: **같은 클래스** 안에서 **이름이 같고 매개변수의 개수/타입/순서가 다른** 메서드를 여러 개 정의.
  - 반환형은 오버로딩 구분 기준이 아니다(매개변수만으로 구분).
  - **컴파일 시** 결정되는 **정적 다형성(컴파일 다형성)**. 생성자 오버로딩도 가능.
- **오버라이딩**: **상속 관계**에서 하위 클래스가 **상위 클래스의 메서드를 같은 시그니처로 재정의**.
  - 상위 메서드와 이름·매개변수·반환형 동일. 접근 제어자는 **더 완화**만 가능(좁힐 수 없음).
  - **실행 시(런타임)** 결정되는 **동적 다형성(실행 다형성)** — 동적 바인딩.
  - static·final·private 메서드는 오버라이딩 불가.

### 추상 클래스 vs 인터페이스
- **추상 클래스(abstract class)**: 추상 메서드(선언만) 포함 가능, **단일 상속**, 생성자·일반 필드 가짐, extends.
- **인터페이스(interface)**: 추상 메서드·상수만(Java 8부터 default/static 메서드 가능), **다중 구현**, implements.

### 접근 제어자 (좁음 → 넓음)
**private → default(같은 패키지) → protected(같은 패키지+하위 클래스) → public**.`,
    tables: [
      {
        caption: "오버로딩 vs 오버라이딩",
        headers: ["구분", "오버로딩", "오버라이딩"],
        rows: [
          ["관계", "같은 클래스 내", "상속 관계(상위–하위)"],
          ["조건", "이름 같고 매개변수 다름", "이름·매개변수·반환형 동일"],
          ["다형성", "컴파일 시(정적)", "실행 시(동적)"],
          ["바인딩", "정적 바인딩", "동적 바인딩"],
        ],
      },
    ],
    mnemonic: "오버로딩 = **같은 클래스, 매개변수 다름, 컴파일 시**. 오버라이딩 = **상속, 시그니처 동일, 실행 시**.",
  },
  {
    id: "python-string-slice",
    subject: "프로그래밍 언어 활용",
    title: "Python 문자열·리스트 슬라이싱과 내장 함수",
    summary:
      "0부터 시작하는 인덱스, 음수 인덱스, [start:end:step] 슬라이싱, 문자열/리스트 주요 함수를 예시 출력과 함께 정리한다.",
    keywords: ["Python", "파이썬", "문자열", "슬라이싱", "리스트", "인덱스", "음수 인덱스", "step", "reverse", "split", "join"],
    relatedIds: ["python-traps", "java-traps", "data-structures-overview"],
    body: `### 인덱스와 슬라이싱
- 인덱스는 **0부터 시작**. **음수 인덱스**는 뒤에서부터(-1이 마지막).
- **s[start:end:step]** — **start 이상, end 미만** (end는 포함하지 않음!).
- step이 양수면 앞→뒤, **음수면 뒤→앞**(s[::-1] = 뒤집기).
- 리스트(list)도 동일한 슬라이싱 사용.

### 자주 쓰는 문자열/리스트 함수
- 문자열: len(s), s.upper(), s.lower(), s.strip(), s.split(구분자), 구분자.join(리스트), s.replace(a,b), s.find(a), s.count(a), s.startswith(), s.isdigit().
- 리스트: append(x), extend(리스트), insert(i,x), pop(), remove(x), index(x), sort(), reverse(), len(), sum(), min(), max().
- sorted()는 새 리스트 반환, .sort()는 원본 정렬(in-place).`,
    examples: [
      {
        label: "예시 — s = \"Python\"",
        content: `s = "Python"
s[0]     → 'P'
s[-1]    → 'n'
s[1:4]   → 'yth'    (1번 이상 4번 미만)
s[:3]    → 'Pyt'
s[3:]    → 'hon'
s[::2]   → 'Pto'    (2칸씩)
s[::-1]  → 'nohtyP' (뒤집기)
len(s)   → 6`,
      },
      {
        label: "예시 — 리스트 슬라이싱과 컴프리헨션",
        content: `a = [1, 2, 3, 4, 5]
a[1:4]   → [2, 3, 4]
a[-2:]   → [4, 5]
a[::2]   → [1, 3, 5]
a[::-1]  → [5, 4, 3, 2, 1]

[x * x for x in range(5) if x % 2 == 0]  → [0, 4, 16]
list(range(1, 5)) → [1, 2, 3, 4]
list(range(5, 0, -1)) → [5, 4, 3, 2, 1]

b = a          # 같은 리스트 참조(복사 아님)
c = a[:]       # 복사(새 리스트)`,
      },
    ],
    mnemonic: "슬라이싱 s[start:end:step] — **end 미포함**, **step 음수면 역방향**. s[::-1] = 문자열 뒤집기.",
  },
  {
    id: "python-traps",
    subject: "프로그래밍 언어 활용",
    title: "Python 문법 함정 — 연산자 · range · mutable · is/== · f-string",
    summary:
      "Python의 /, //, **, % 연산, range 범위, 가변 객체 참조, is와 ==, 단락 평가, 들여쓰기 등 함정 포인트를 정리한다.",
    keywords: ["Python", "파이썬", "//", "**", "range", "is", "==", "mutable", "가변 객체", "f-string", "lambda", "indent"],
    relatedIds: ["python-string-slice", "java-traps", "c-increment-operator"],
    body: `### 연산자 함정
- **/**: 실수 나눗셈(7 / 2 = 3.5). **//**: 몫(7 // 2 = 3, **음수는 내림** → -7 // 2 = -4).
- **%**: 나머지(7 % 2 = 1, Python은 내림 몫 기준이라 -7 % 2 = 1).
- **거듭제곱 연산자**: 기호는 별표 두 개(2 ** 10 = 1024).
- 문자열: "+" 연결, "*" 반복("ab" * 2 = "abab").
- **and / or**는 마지막으로 평가된 값 반환(단락 평가).
- **is**는 객체 동일성(같은 객체인지), **==** 는 값 동등성. 정수/문자열 상수는 인터닝되지만 동적으로 만든 값은 다를 수 있다.

### 문법 · 자료형 함정
- **들여쓰기**로 블록 구분(중괄호 없음), 조건/반복문 끝에 **콜론(:)**.
- **range(start, stop, step)** — stop 미포함. range(5) → 0~4.
- **가변 객체(리스트·딕셔너리)**: b = a 는 같은 객체 참조(변경 시 둘 다 바뀜), 복사는 a[:], list(a), a.copy().
- **함수 기본 인자로 가변 객체 사용 금지** — 호출 간 값이 공유됨.
- **lambda**: 익명 함수(lambda x: x+1).
- **f-string**: f"{변수} {변수+1:.1f}" — 중괄호 안에 식, 서식 지정(%.2f 형태).
- **print(a, b, sep=', ', end='\\n')** — sep/end 옵션.
- **None** 비교는 is None, 진리값: 0·""·[]·None·False는 거짓.`,
    examples: [
      {
        label: "예시 — 연산 결과",
        content: `print(7 / 2)    # 3.5
print(7 // 2)   # 3
print(-7 // 2)  # -4
print(7 % 2)    # 1
print(2 ** 3)   # 8
print("ab" * 2) # abab
print("Hi " + "there") # Hi there

a = [1, 2, 3]
b = a
b.append(4)
print(a)       # [1, 2, 3, 4]
c = a[:]
c.append(5)
print(a)       # [1, 2, 3, 4] (c만 변경)`,
      },
      {
        label: "예시 — range/반복문",
        content: `for i in range(1, 5):
    print(i)      # 1, 2, 3, 4

for i in range(5, 0, -1):
    print(i)      # 5, 4, 3, 2, 1

total = 0
for i in range(1, 11):
    if i % 2 == 0:
        total += i
print(total)      # 2+4+6+8+10 = 30`,
      },
    ],
    mnemonic: "/는 실수, //는 몫(음수는 내림), **는 거듭제곱. range(start, stop, step)는 **stop 미포함**. `b=a`는 참조 공유.",
  },
  {
    id: "scheduling",
    subject: "프로그래밍 언어 활용",
    title: "프로세스 스케줄링 — FCFS·SJF·SRT·RR·HRN 계산",
    summary:
      "5가지 스케줄링 기법의 특징(선점/비선점)과 HRN 우선순위 공식, 실제 작업 집합으로 평균 대기·반환시간을 계산한다.",
    keywords: ["프로세스 스케줄링", "FCFS", "SJF", "SRT", "RR", "HRN", "선점", "비선점", "시간 할당량", "대기시간", "반환시간", "우선순위"],
    relatedIds: ["page-replacement", "deadlock", "memory-management", "concurrency-control", "unix-commands"],
    body: `### 스케줄링 기법
- **FCFS(First Come First Served)**: 도착 순서대로. **비선점**. 긴 작업이 앞에 있으면 **호위 효과(Convoy)**.
- **SJF(Shortest Job First)**: 실행시간이 **짧은** 작업 먼저. **비선점**. 평균 대기시간 최소(이론적)지만 **기아(Starvation)** 가능.
- **SRT(Shortest Remaining Time)**: SJF의 **선점** 버전. 남은 실행시간이 가장 짧은 작업 먼저(새로 도착한 작업이 더 짧으면 선점).
- **RR(Round Robin)**: **선점** — 시간 할당량(Time Quantum)만큼 실행 후 준비 큐 맨 뒤로. 시분할 시스템, 응답시간 빠름. Quantum이 작으면 문맥 교환 오버헤드↑.
- **HRN(Highest Response-ratio Next)**: **비선점**. 우선순위 = **(대기시간 + 서비스시간) / 서비스시간**. SJF 기아를 보완(대기할수록 우선순위↑).

### 계산 공식
- **반환시간(Turnaround)** = 완료시간 − 도착시간 = 대기시간 + 서비스시간
- **대기시간(Waiting)** = 완료시간 − 도착시간 − 서비스시간
- **HRN 우선순위** = (대기시간 + 서비스시간) / 서비스시간`,
    tables: [
      {
        caption: "스케줄링 기법 비교",
        headers: ["기법", "선점 여부", "선택 기준", "특징"],
        rows: [
          ["FCFS", "비선점", "도착 순서", "구현 간단, 호위 효과"],
          ["SJF", "비선점", "서비스시간 짧은 순", "평균 대기 최소, 기아 가능"],
          ["SRT", "선점", "남은 시간 짧은 순", "SJF 선점형, 문맥 교환 많음"],
          ["RR", "선점", "도착 순 + 시간 할당량", "공평·응답 빠름, 오버헤드"],
          ["HRN", "비선점", "우선순위 최댓값", "(대기+서비스)/서비스, 기아 보완"],
        ],
      },
    ],
    examples: [
      {
        label: "예시 — 모두 시각 0에 도착, 서비스시간 A=5, B=3, C=8, D=2",
        content: `[FCFS] A(0~5) → B(5~8) → C(8~16) → D(16~18)
 대기시간: A 0, B 5, C 8, D 16 → 평균 29/4 = 7.25
 반환시간: A 5, B 8, C 16, D 18 → 평균 47/4 = 11.75

[SJF] D(0~2) → B(2~5) → A(5~10) → C(10~18)
 대기시간: D 0, B 2, A 5, C 10 → 평균 17/4 = 4.25
 반환시간: D 2, B 5, A 10, C 18 → 평균 35/4 = 8.75

[HRN] FCFS로 A 먼저 실행(0~5). 시각 5에서 우선순위 계산:
  B: (5+3)/3 = 2.67   C: (5+8)/8 = 1.63   D: (5+2)/2 = 3.5  → D 선택(5~7)
 시각 7에서: B (7+3)/3 = 3.33, C (7+8)/8 = 1.88 → B 선택(7~10) → C(10~18)
 순서: A → D → B → C
 대기시간: A 0, D 5, B 7, C 10 → 평균 22/4 = 5.5

[RR, quantum=2] A(0~2) B(2~4) C(4~6) D(6~8 완료)
  → A(8~10) B(10~11 완료) C(11~13) A(13~14 완료) C(14~16) C(16~18 완료)
 반환시간: A 14, B 11, C 18, D 8 → 평균 51/4 = 12.75`,
        note: "반환시간 = 완료시각 − 도착시각(도착 0이면 완료시각). 대기시간 = 반환시간 − 서비스시간.",
      },
      {
        label: "예시 — SRT (선점) A(도착 0, 7), B(도착 2, 4), C(도착 4, 1)",
        content: `0~2: A 실행(남은 5)
2: B 도착(4) < A 남은 5 → B 실행(2~4, 남은 2)
4: C 도착(1) < B 남은 2 → C 실행(4~5, 완료)
5~7: B 실행(완료 7)
7~12: A 실행(완료 12)

완료: C 5, B 7, A 12
반환: C 1, B 5, A 12
대기: C 0, B 1, A 5`,
      },
    ],
    mnemonic: "HRN = **(대기+서비스)/서비스**. SJF·HRN·FCFS 비선점 / SRT·RR 선점. 반환=완료−도착, 대기=반환−서비스.",
  },
  {
    id: "page-replacement",
    subject: "프로그래밍 언어 활용",
    title: "페이지 교체 알고리즘 — FIFO · LRU · LFU · OPT",
    summary:
      "FIFO, LRU, LFU, OPT, NUR, SCR의 원리와 참조열 1,2,3,4,1,2,5,1,2,3,4,5 (프레임 3개) 계산 예시를 정리한다.",
    keywords: ["페이지 교체", "FIFO", "LRU", "LFU", "OPT", "NUR", "SCR", "페이지 폴트", "Belady", "참조열", "가상기억장치"],
    relatedIds: ["memory-management", "scheduling", "deadlock", "sorting"],
    body: `### 페이지 교체 알고리즘
- **FIFO(First-In First-Out)**: **가장 먼저 들어온** 페이지를 교체. 구현 간단하지만 **Belady의 모순(프레임이 많아지는데 페이지 폴트가 늘어나는 현상)** 발생 가능.
- **LRU(Least Recently Used)**: **가장 오래 사용되지 않은** 페이지 교체(최근 사용 시각 기준). 자주 쓰이는 성능 좋은 기법.
- **LFU(Least Frequently Used)**: **사용 빈도가 가장 적은** 페이지 교체. 초기 적재 페이지가 불리할 수 있음.
- **OPT(Optimal, 최적)**: **앞으로 가장 오래 사용되지 않을** 페이지 교체 — 이론상 최적(구현 불가, 성능 비교 기준).
- **NUR(Not Used Recently)**: 참조·변형 비트(0/1)를 이용해 최근에 사용하지 않은 페이지 교체.
- **SCR(Second Chance Replacement)**: FIFO 변형 — 참조 비트가 1이면 0으로 바꾸고 큐 뒤로(두 번째 기회).`,
    examples: [
      {
        label: "예시 — 참조열 1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5 (프레임 3개)",
        content: `[FIFO]
1(F) [1] → 2(F) [1,2] → 3(F) [1,2,3] → 4(F) [2,3,4] (1 제거)
1(F) [3,4,1] (2 제거) → 2(F) [4,1,2] (3 제거) → 5(F) [1,2,5] (4 제거)
1(H) → 2(H) → 3(F) [2,5,3] (1 제거) → 4(F) [5,3,4] (2 제거) → 5(H)
페이지 폴트 = 9회

[LRU]
1(F) [1] → 2(F) [1,2] → 3(F) [1,2,3] → 4(F) [2,3,4] (1: 가장 오래됨)
1(F) [3,4,1] (2 제거) → 2(F) [4,1,2] (3 제거) → 5(F) [1,2,5] (4 제거)
1(H) → 2(H) → 3(F) [1,2,3] (5 제거) → 4(F) [2,3,4] (1 제거) → 5(F) [3,4,5] (2 제거)
페이지 폴트 = 10회

[OPT]
1(F) [1] → 2(F) [1,2] → 3(F) [1,2,3] → 4(F) [1,2,4] (3: 가장 늦게 사용)
1(H) → 2(H) → 5(F) [1,2,5] (4 제거)
1(H) → 2(H) → 3(F) [3,2,5] (1 제거) → 4(F) [3,4,5] (2 제거) → 5(H)
페이지 폴트 = 7회

→ 폴트 수: OPT(7) < FIFO(9) < LRU(10)  (이 참조열은 FIFO가 LRU보다 적게 폴트)`,
        note: "FIFO는 프레임을 4개로 늘리면 폴트가 오히려 늘어나는 Belady의 모순이 나타나는 대표 알고리즘이다.",
      },
    ],
    mnemonic: "FIFO=먼저 들어온 것, LRU=오래 안 쓴 것, LFU=덜 쓴 것, OPT=앞으로 가장 늦게 쓸 것. Belady는 **FIFO**에서 발생.",
  },
  {
    id: "deadlock",
    subject: "프로그래밍 언어 활용",
    title: "교착상태(Deadlock) — 4가지 조건과 해결 기법",
    summary:
      "교착상태의 필요충분조건 4가지(상호배제·점유와 대기·비선점·환형대기)와 예방/회피(은행원 알고리즘)/탐지/회복을 정리한다.",
    keywords: ["교착상태", "Deadlock", "상호배제", "점유와 대기", "비선점", "환형 대기", "은행원 알고리즘", "안전 상태", "자원 할당 그래프", "기아"],
    relatedIds: ["scheduling", "concurrency-control", "page-replacement", "memory-management"],
    body: `### 교착상태의 4가지 필요충분조건
1. **상호배제(Mutual Exclusion)**: 자원을 한 번에 하나의 프로세스만 사용.
2. **점유와 대기(Hold and Wait)**: 자원을 보유한 채 다른 자원을 기다림.
3. **비선점(No Preemption)**: 할당된 자원을 강제로 빼앗을 수 없음.
4. **환형 대기(Circular Wait)**: 프로세스들이 원형으로 서로의 자원을 기다림.
→ 4가지가 **모두** 성립할 때 교착상태가 발생할 수 있다(필요조건).

### 해결 기법
- **예방(Prevention)**: 4조건 중 하나를 부정.
  - 상호배제 부정(가능한 공유), 점유와 대기 부정(전부 할당/전무 할당), **비선점 부정**(자원 선점 허용), **환형 대기 부정**(자원에 번호를 부여해 순서대로 요청).
- **회피(Avoidance)**: **은행원 알고리즘(Banker's Algorithm)** — **안전 상태(Safe State)** 인지 확인하며 자원 할당. 안전 순서열 존재해야 할당.
- **탐지(Detection)**: **자원 할당 그래프/대기 그래프**에서 사이클 탐지.
- **회복(Recovery)**: 프로세스 종료(희생자 선택), 자원 선점, 롤백.

### 관련 용어
- **기아(Starvation)**: 우선순위가 낮아 무한히 기다리는 현상(교착과 다름).
- **은행원 알고리즘**: 프로세스의 최대 요구량, 현재 할당량, 가용량을 이용해 안전성 검사.`,
    tables: [
      {
        caption: "교착상태 4조건과 부정 방법",
        headers: ["조건", "부정(예방) 방법"],
        rows: [
          ["상호배제", "자원을 가능한 한 공유(예: 읽기 전용 파일)"],
          ["점유와 대기", "필요한 자원을 전부 할당하거나 전혀 할당하지 않음"],
          ["비선점", "자원을 강제로 선점할 수 있게 함"],
          ["환형 대기", "자원에 번호를 부여해 번호 순서대로만 요청"],
        ],
      },
    ],
    mnemonic: "교착상태 4조건 = **상·점·비·환** (상호배제·점유와대기·비선점·환형대기). 회피 = **은행원 알고리즘(안전상태)**.",
  },
  {
    id: "osi-7-layer",
    subject: "프로그래밍 언어 활용",
    title: "OSI 7계층 — 계층별 프로토콜 · 장비 · 데이터 단위",
    summary:
      "물리→데이터링크→네트워크→전송→세션→표현→응용 7계층의 이름, 데이터 단위, 대표 프로토콜과 장비를 표로 정리한다.",
    keywords: ["OSI 7계층", "물리 계층", "데이터링크", "네트워크 계층", "전송 계층", "세션 계층", "표현 계층", "응용 계층", "프로토콜", "라우터", "스위치", "게이트웨이"],
    relatedIds: ["tcp-udp-protocols", "ip-subnetting", "network-topology-devices", "interface-eai-rest", "iot-network-newtech"],
    body: `### OSI 7계층 (하위 → 상위)
1. **물리 계층(Physical)**: 전기·기계적 신호로 **비트** 전송. 장비: **리피터, 허브**, 케이블. 프로토콜: RS-232, V.35.
2. **데이터링크 계층(Data Link)**: **프레임** 단위, 오류 검출·흐름 제어, MAC 주소. 장비: **브리지, 스위치, NIC**. 프로토콜: Ethernet, PPP, HDLC, MAC.
3. **네트워크 계층(Network)**: **패킷** 단위, **경로 선택(라우팅)**, IP 주소. 장비: **라우터, L3 스위치**. 프로토콜: **IP, ICMP, ARP, RARP, RIP, OSPF, BGP**.
4. **전송 계층(Transport)**: **세그먼트** 단위, **종단 간(End-to-End)** 신뢰성·흐름/오류 제어·포트. 장비: L4 스위치, 로드밸런서. 프로토콜: **TCP, UDP**.
5. **세션 계층(Session)**: 세션(대화) 설정·유지·종료, 동기점. 프로토콜: RPC, NetBIOS.
6. **표현 계층(Presentation)**: 데이터 형식 변환, **암호화·압축**. 프로토콜: JPEG, MPEG, ASCII.
7. **응용 계층(Application)**: 사용자 서비스. 프로토콜: **HTTP, FTP, SMTP, DNS, Telnet, SSH, DHCP, SNMP**. 장비: 게이트웨이, L7 스위치.

### 암기 포인트
- 하위 3계층(물·데·네)은 네트워크 지원, 4계층(전송)이 중간, 상위 3계층(세·표·응)은 사용자 서비스.
- 데이터 단위: **물리=비트, 데이터링크=프레임, 네트워크=패킷, 전송=세그먼트**.`,
    tables: [
      {
        caption: "OSI 7계층 한눈에 보기",
        headers: ["계층", "데이터 단위", "대표 프로토콜", "대표 장비"],
        rows: [
          ["7 응용", "데이터/메시지", "HTTP, FTP, SMTP, DNS, DHCP, SSH", "게이트웨이, L7 스위치"],
          ["6 표현", "데이터", "JPEG, MPEG, ASCII(암호화·압축)", "—"],
          ["5 세션", "데이터", "RPC, NetBIOS", "—"],
          ["4 전송", "세그먼트", "TCP, UDP", "L4 스위치, 로드밸런서"],
          ["3 네트워크", "패킷", "IP, ICMP, ARP, RIP, OSPF", "라우터, L3 스위치"],
          ["2 데이터링크", "프레임", "Ethernet, PPP, HDLC", "브리지, 스위치, NIC"],
          ["1 물리", "비트", "RS-232, V.35", "리피터, 허브"],
        ],
      },
    ],
    mnemonic: "**물·데·네·전·세·표·응** (하위→상위). 장비: 허브(1) 스위치(2) 라우터(3) 게이트웨이(7).",
  },
  {
    id: "ip-subnetting",
    subject: "프로그래밍 언어 활용",
    title: "IP 주소 · 서브네팅(CIDR) · IPv6",
    summary:
      "IPv4 클래스(A/B/C), 사설 IP, 서브넷마스크와 CIDR 표기법으로 네트워크·브로드캐스트·호스트 수를 계산하는 방법과 IPv6를 정리한다.",
    keywords: ["IP 주소", "IPv4", "IPv6", "서브네팅", "서브넷마스크", "CIDR", "사설 IP", "클래스", "네트워크 주소", "브로드캐스트"],
    relatedIds: ["osi-7-layer", "tcp-udp-protocols", "network-topology-devices", "c-bit-operator"],
    body: `### IPv4 주소
- 32비트, 8비트(옥텟) 4개를 점으로 구분. 예) 192.168.1.10
- **클래스 기반 주소**:
  - **A**: 0~127 (1.x.x.x), 기본 서브넷마스크 **255.0.0.0 (/8)**
  - **B**: 128~191 (128.x.x.x), **255.255.0.0 (/16)**
  - **C**: 192~223 (192.x.x.x), **255.255.255.0 (/24)**
  - D(224~239): 멀티캐스트, E(240~255): 실험용
- **사설 IP**: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16 — 인터넷에 직접 라우팅되지 않음.
- **루프백**: 127.0.0.1.

### 서브네팅 · CIDR
- **서브넷마스크**: 네트워크 비트 1, 호스트 비트 0. **CIDR(/n)**: 네트워크 비트 수.
- 호스트 비트 h = 32 − n.
  - **네트워크 주소**: 호스트 비트를 모두 0.
  - **브로드캐스트 주소**: 호스트 비트를 모두 1.
  - **사용 가능 호스트 수 = 2^h − 2** (네트워크·브로드캐스트 제외).
  - **서브넷 수 = 2^(n − 기본 네트워크 비트)**.

### IPv6
- **128비트**, 16비트씩 8그룹(콜론 구분), **주소 표기 단축(::)**, **IPSec 기본 내장**, 헤더 단순화, QoS·자동 설정. 40바이트 기본 헤더.
- IPv4 → IPv6 전환: **듀얼 스택, 터널링, 주소 변환(헤더 변환)**.`,
    tables: [
      {
        caption: "CIDR별 서브넷마스크와 호스트 수",
        headers: ["CIDR", "서브넷마스크", "호스트 비트", "전체 주소 수", "사용 가능 호스트"],
        rows: [
          ["/24", "255.255.255.0", "8", "256", "254"],
          ["/25", "255.255.255.128", "7", "128", "126"],
          ["/26", "255.255.255.192", "6", "64", "62"],
          ["/27", "255.255.255.224", "5", "32", "30"],
          ["/28", "255.255.255.240", "4", "16", "14"],
          ["/30", "255.255.255.252", "2", "4", "2"],
        ],
      },
    ],
    examples: [
      {
        label: "예시 — 192.168.10.0/26",
        content: `192.168.10.0 / 26 → 호스트 비트 32-26 = 6비트
블록 크기 = 2^6 = 64

서브넷 목록:
 1) 192.168.10.0   ~ 192.168.10.63   (네트워크 .0, 브로드캐스트 .63)
 2) 192.168.10.64  ~ 192.168.10.127
 3) 192.168.10.128 ~ 192.168.10.191
 4) 192.168.10.192 ~ 192.168.10.255

사용 가능 호스트: 2^6 - 2 = 62개 (범위 .1 ~ .62)
서브넷 수: 2^(26-24) = 4개`,
      },
    ],
    mnemonic: "CIDR /n → 호스트 비트 **32−n**, 주소 수 **2^(32−n)**, 사용 가능 **2^(32−n)−2**. IPv6 = **128비트**.",
  },
  {
    id: "tcp-udp-protocols",
    subject: "프로그래밍 언어 활용",
    title: "TCP vs UDP · 주요 프로토콜과 포트",
    summary:
      "TCP의 연결지향·신뢰성과 3-way/4-way 핸드셰이크, UDP의 비연결성, 응용 계층 프로토콜과 포트 번호를 정리한다.",
    keywords: ["TCP", "UDP", "3-way handshake", "4-way", "HTTP", "FTP", "SMTP", "DNS", "DHCP", "포트 번호", "ARP", "ICMP"],
    relatedIds: ["osi-7-layer", "ip-subnetting", "security-attacks", "interface-eai-rest", "network-topology-devices"],
    body: `### TCP (Transmission Control Protocol)
- **연결 지향(Connection-oriented)**, **신뢰성** 있는 전송(재전송·순서 보장), 흐름 제어·혼잡 제어.
- **3-way 핸드셰이크(연결 설정)**: Client → **SYN** → Server → **SYN+ACK** → Client → **ACK** → Server.
- **4-way 핸드셰이크(연결 해제)**: Client → **FIN** → Server → **ACK** → Server → **FIN** → Client → **ACK**.
- TCP 헤더 20~60바이트. 전화 통화에 비유. 스트림(바이트) 전송.

### UDP (User Datagram Protocol)
- **비연결형**, **비신뢰성**(재전송·순서 보장 없음), 오류 검사(체크섬)만. 헤더 **8바이트**로 가볍고 빠름.
- **실시간 스트리밍, VoIP, DNS, DHCP, SNMP, TFTP, 멀티캐스트** 등에 사용. 편지(데이터그램)에 비유.

### 주요 프로토콜 & 포트
- **TCP 기반**: HTTP(80), HTTPS(443), FTP(데이터 20/제어 21), SMTP(25), POP3(110), IMAP(143), Telnet(23), SSH(22).
- **UDP 기반**: DNS(53, TCP도 가능), DHCP(67/68), TFTP(69), SNMP(161/162), NTP(123).
- **네트워크 계층**: IP, **ICMP**(오류·진단, ping), **ARP**(IP → MAC), RARP(MAC → IP), IGMP(멀티캐스트), 라우팅(RIP, OSPF, BGP).`,
    tables: [
      {
        caption: "TCP vs UDP",
        headers: ["구분", "TCP", "UDP"],
        rows: [
          ["연결", "연결 지향(3-way handshake)", "비연결"],
          ["신뢰성", "신뢰성·순서 보장(재전송)", "신뢰성 없음(빠름)"],
          ["헤더", "20~60바이트", "8바이트"],
          ["속도", "느림", "빠름"],
          ["용도", "웹·파일·메일·원격 접속", "스트리밍·DNS·DHCP·SNMP·multicast"],
        ],
      },
    ],
    mnemonic: "TCP = **연결지향·신뢰성·3-way(SYN·SYN+ACK·ACK)**. UDP = **비연결·빠름·8바이트 헤더**. ARP=IP→MAC, ICMP=ping/오류.",
  },
  {
    id: "unix-commands",
    subject: "프로그래밍 언어 활용",
    title: "UNIX/Linux 기본 명령어 · 프로세스 · 파일 권한",
    summary:
      "UNIX/Linux 필수 명령어(파일·디렉터리·프로세스·권한·검색·압축), chmod 권한 표기, fork/exec/wait, 파이프·리다이렉션을 정리한다.",
    keywords: ["UNIX", "Linux", "리눅스 명령어", "chmod", "fork", "exec", "ps", "kill", "grep", "find", "파이프", "리다이렉션", "crontab", "tar"],
    relatedIds: ["memory-management", "scheduling", "security-solutions", "cloud-devops", "access-control"],
    body: `### 파일·디렉터리 명령어
- **ls**(목록), **cd**(이동), **pwd**(현재 경로), **mkdir**(디렉터리 생성), **rmdir**(빈 디렉터리 삭제), **rm**(파일/디렉터리 삭제, -r 재귀).
- **cp**(복사), **mv**(이동·이름 변경), **cat**(파일 내용 출력), **more/less**(페이지 단위), **head/tail**(앞/뒤 부분), **touch**(빈 파일 생성·타임스탬프 갱신).
- **chmod**(권한 변경), **chown**(소유자 변경), **chgrp**(그룹 변경), **umask**(기본 권한 마스크).
- **grep**(패턴 검색), **find**(파일 검색), **wc**(줄·단어·문자 수), **sort**, **cut**, **diff**.
- **tar**(묶기/풀기, -cvf/-xvf), **gzip/bzip2**(압축), **df**(디스크 사용량), **du**(디렉터리 크기), **mount**.

### 프로세스 명령어
- **ps**(프로세스 목록 — 보통 ps -ef), **top**, **kill**(시그널 전송, kill -9 강제), **pkill**.
- **fork()**: 자식 프로세스 생성(부모 프로세스 복사). **exec()**: 새 프로그램으로 이미지 교체. **wait()**: 자식 종료 대기. **exit()**: 종료.
- **crontab**: 주기적 작업 예약(분 시 일 월 요일).
- **&**(백그라운드 실행), **nohup**, **jobs**, **fg/bg**.

### 셸 기능
- **파이프(|)**: 앞 명령의 출력을 뒤 명령의 입력으로. 예) ls -l | grep txt
- **리다이렉션**: **>** 덮어쓰기, **>>** 추가, **<** 입력, **2>** 오류.
- **chmod 권한**: r=**4**, w=**2**, x=**1**. 755 = rwxr-xr-x(소유자 rwx, 그룹 r-x, 기타 r-x), 644 = rw-r--r--.
- 커널(하드웨어 관리), 셸(명령어 해석기: sh, bash, csh), 유틸리티(명령어).`,
    tables: [
      {
        caption: "자주 출제되는 명령어",
        headers: ["명령어", "기능"],
        rows: [
          ["ps", "현재 실행 중인 프로세스 목록"],
          ["kill", "프로세스에 시그널 전송(종료). -9는 강제 종료"],
          ["chmod", "파일 권한 변경(예: chmod 755 file)"],
          ["grep", "파일 내용에서 패턴 검색"],
          ["find", "조건에 맞는 파일 검색"],
          ["pwd", "현재 작업 디렉터리 출력"],
          ["fork/exec", "프로세스 생성 / 새 프로그램 실행"],
          ["tar", "파일 묶기·풀기"],
        ],
      },
    ],
    mnemonic: "권한 숫자 **r=4, w=2, x=1**. fork=생성, exec=실행 이미지 교체, wait=대기. |는 파이프, >는 덮어쓰기, >>는 추가.",
  },
  {
    id: "memory-management",
    subject: "프로그래밍 언어 활용",
    title: "메모리 관리 · 가상기억장치 · 배치 전략",
    summary:
      "First Fit/Best Fit/Worst Fit 배치 전략 계산, 내부·외부 단편화, 페이징과 세그먼테이션, 지역성·요구 페이징·스래싱을 정리한다.",
    keywords: ["메모리 관리", "가상기억장치", "배치 전략", "First Fit", "Best Fit", "Worst Fit", "단편화", "페이징", "세그먼테이션", "요구 페이징", "스래싱", "워킹셋", "지역성"],
    relatedIds: ["page-replacement", "scheduling", "deadlock", "unix-commands", "c-pointer-array"],
    body: `### 메모리 배치 기법 (연속 할당)
빈 기억공간에 프로그램(작업)을 적재할 때의 전략.
- **First Fit(최초 적합)**: 위에서부터 탐색해 **처음 만나는 충분한 크기의 공간**에 배치.
- **Best Fit(최적 적합)**: 요구 크기보다 **크거나 같은 공간 중 가장 작은 공간**에 배치(남는 공간 최소화).
- **Worst Fit(최악 적합)**: **가장 큰 공간**에 배치(남는 공간을 최대한 크게).
- **단편화**: **내부 단편화**(할당 공간 중 낭비), **외부 단편화**(빈 공간이 작게 흩어져 사용 불가). **통합(Compaction)** 으로 외부 단편화 해결.

### 가상기억장치
- 보조기억장치를 주기억장치처럼 사용. **페이징(고정 크기)** — 내부 단편화, **세그먼테이션(가변 크기, 논리 단위)** — 외부 단편화.
- **요구 페이징(Demand Paging)**: 필요한 페이지일 때 적재. **페이지 폴트** 시 보조기억장치에서 가져옴.
- **지역성(Locality)**: **시간 지역성**(최근 사용한 것을 다시), **공간 지역성**(인접한 것을 사용).
- **스래싱(Thrashing)**: 페이지 교체가 너무 많아 실제 작업보다 교체에 시간을 쓰는 현상. **워킹셋(Working Set)** 으로 완화.
- 페이지 교체: FIFO, LRU, LFU, OPT, NUR, SCR.`,
    examples: [
      {
        label: "예시 — 빈 공간 20K, 16K, 8K, 40K에 17K 프로그램 적재",
        content: `[First Fit] 20K에 적재 → 20K 공간에 17K 배치, 남는 내부 단편화 3K
[Best Fit]  20K(17K 이상 중 가장 작음)에 적재 → 내부 단편화 3K
[Worst Fit] 40K(가장 큼)에 적재 → 내부 단편화 40-17 = 23K

작업 후 빈 공간이 20K, 16K, 8K, 40K이고 17K를 적재할 때:
- Best Fit은 '17K 이상 중 최소'인 20K 선택 → 남는 공간 3K
- Worst Fit은 '가장 큰' 40K 선택 → 남는 공간 23K`,
        note: "남는 공간이 할당된 공간 내부에 생기면 내부 단편화, 별도의 빈 조각으로 남으면 외부 단편화다.",
      },
    ],
    mnemonic: "First=처음 맞는 곳, Best=가장 작게 남는 곳, Worst=가장 큰 곳. 페이징=고정(내부 단편화), 세그먼테이션=가변(외부 단편화).",
  },
];
