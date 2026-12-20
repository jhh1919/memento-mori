# 메인 화면 재설계 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 원 그래프를 주 단위 지도 + 남은 횟수 한 줄로 바꾸고, 명언을 의미 단위 줄바꿈의 큰 글씨로 보여준 뒤 오늘 한 줄로 잇는다.

**Architecture:** 계산은 순수 함수 모듈 `js/counts.js`(단위 테스트). 명언 줄바꿈은 데이터(`quotes.json`의 `lines`, `key`)로 두고 단위 테스트로 원문 보존을 검사. 화면은 기존 `app.js`의 tick/renderQuote를 고치고 지도는 canvas로 그린다.

**Tech Stack:** 빌드 없는 ES 모듈 PWA, node:test, Playwright(e2e).

**Spec:** docs/superpowers/specs/2026-12-20-dramatic-main-design.md

## Global Constraints
- 색은 기존 토큰만: --bg #1B2642, --surface #25324F, --ink #F4F2EE, --muted #A7B1C8, --line #36446A, --ash #4A577A, --dawn #FFB660.
- 글꼴 Pretendard 하나. 반복해서 움직이는 장식 금지. prefers-reduced-motion이면 애니메이션 없이 바로 그린다.
- 시각 기준은 서울(Asia/Seoul).
- `quotes.json`의 `ko`는 바꾸지 않는다.
- 서비스워커 VERSION 'mm-v9'.
- 커밋 작성자 jhh1919 / 223697510+jhh1919@users.noreply.github.com, 메시지 끝 두 줄 표기.

## Review Focus
- 마지막 날을 넘긴 사람: 지도 전부 재색, 이번 주 표시 없음, 횟수 줄은 "오늘도 덤으로 받은 하루입니다." (Task 1 테스트, Task 3 e2e)
- 생일 주간 첫날·마지막 날 경계: 지나간 주가 전체 주를 넘지 않는다. (Task 1)
- 2월 29일생의 "생일" 횟수: 평년에는 2월 28일로 센다(기존 앱 규칙과 같음). (Task 1)
- 작은 폰(360×740): 지도가 가로로 넘치지 않고, 명언 줄이 18자 이하라 한 줄씩 유지된다. (Task 2, Task 3)
- 하루 첫 화면에서만 차오르는 연출: 같은 날 다시 열면 바로 그려진다. (Task 3 e2e)

---

### Task 1: 계산 모듈 `js/counts.js`

**Files:**
- Create: `js/counts.js`
- Test: `tests/counts.test.mjs`

**Interfaces:**
- Produces:
  - `weeksGrid(birth: Date, end: Date, now: Date) -> { total: number, lived: number, current: number|null }` (current = lived 번째 칸 인덱스, 마지막 날 지나면 null, lived는 total 이하)
  - `countAnnual(month: number, day: number, now: Date, end: Date) -> number` ((now, end] 안 서울 0시의 그 월·일 개수. 2/29는 평년 2/28)
  - `countSundays(now: Date, end: Date) -> number`
  - `countFullMoons(now: Date, end: Date) -> number` (기준 2000-01-21T04:40Z, 주기 29.530588853일)
  - `dailyCount(now: Date, birth: Date, end: Date) -> { text: string, n: number|null }` (단위 순서: 봄, 여름, 가을, 겨울, 일요일, 보름달, 새해, 생일; 인덱스 = 서울 날짜의 1970-01-01부터 일수 mod 8; 문장 "{단위}은/는 이제 {n,천단위}번 남았습니다."; 지난 경우 { text: "오늘도 덤으로 받은 하루입니다.", n: null })

- [ ] **Step 1: 실패 테스트 작성** — 대표님 시안 값으로 고정:
  - birth 1979-11-24T13:15:00+09:00, end 2061-09-01T05:23:16.637Z, now 2026-12-19T09:00:00+09:00 → weeksGrid = { total: 4267, lived: 2455, current: 2455 }
  - 같은 값으로 countAnnual(3,1) = 35, countSundays = 1810 이내 ±1(실제 정답 계산값으로 고정), countFullMoons = 429 ±1(고정값)
  - now > end → weeksGrid.current === null, lived === total; dailyCount.text === "오늘도 덤으로 받은 하루입니다."
  - countAnnual(2,29, 2027-01-01, 2029-01-01) === 2 (2027·2028)
  - dailyCount: 받침 처리 — "봄은", "여름은", "가을은", "겨울은", "일요일은", "보름달은", "새해는", "생일은"; 숫자 천 단위 쉼표.
- [ ] **Step 2: 실행해 실패 확인** — `npm test` → counts 모듈 없음으로 FAIL
- [ ] **Step 3: 구현** — 서울 0시 = UTC 전날 15:00. 연 단위 반복은 now의 연도부터 end 연도까지 순회.
- [ ] **Step 4: `npm test` 전부 통과**
- [ ] **Step 5: 커밋** "feat: 주 단위 지도·남은 횟수 계산"

### Task 2: 명언 줄바꿈 데이터

**Files:**
- Modify: `data/quotes.json` (50개 모두 `lines`, `key` 추가)
- Test: `tests/quotes.test.mjs` (검사 추가)

**Interfaces:**
- Produces: 각 항목 `lines: string[]`, `key: [start, end]` (밝게 보일 줄의 반열린 범위)

- [ ] **Step 1: 실패 테스트** `명언 줄바꿈: 원문 보존·줄 길이·핵심 범위`:
  - 모든 항목 `Array.isArray(q.lines)`, `lines.join(' ').replace(/\s+/g,' ') === q.ko.replace(/\s+/g,' ')`
  - 모든 줄 `[...line].length <= 18`
  - `0 <= key[0] < key[1] <= lines.length`
- [ ] **Step 2: `npm test`로 FAIL 확인**
- [ ] **Step 3: 50개 줄 나누기** — 의미(주어/서술, 쉼표, 문장) 단위로 끊고, 핵심 줄은 그 명언의 결론 문장.
- [ ] **Step 4: `npm test` 및 `node scripts/validate-quotes.mjs` 통과**
- [ ] **Step 5: 커밋** "content: 명언 의미 단위 줄바꿈"

### Task 3: 메인 화면

**Files:**
- Modify: `index.html`, `css/app.css`, `js/app.js`, `tests/e2e.mjs`

**Interfaces:**
- Consumes: Task 1 함수들, Task 2 `lines`/`key`.
- Produces: DOM `#life-grid`(canvas, role="img", aria-label에 지나간 주·전체 주), `#grid-caption`, `#count-line`, `#quote-text > span.qline`(핵심 줄은 `.key`), 오늘 한 줄 라벨 "오늘, 무엇을 미루지 않겠습니까?"

- [ ] **Step 1: e2e 먼저 고치기** — 원·%·나이 칸 검사를 지우고 새 검사:
  - `#life-grid` 존재, aria-label에 "지나간 주"와 "전체" 포함, 화면 폭 안
  - `#grid-caption`이 `/^한 칸이 한 주입니다\. 지나간 주 [\d,]+ \/ 전체 [\d,]+ \(\d+(\.\d)?%\)$/`
  - `#count-line`이 `/이제 [\d,]+번 남았습니다\.$/`
  - `#quote-text .qline` 2개 이상, `.qline.key` 1개 이상, `.key` 색 = rgb(244, 242, 238), 나머지 = rgb(167, 177, 200)
  - `.today label` 텍스트 "오늘, 무엇을 미루지 않겠습니까?"
  - `.dial`, `#ring-lived`, `.facts` 없음
  - 같은 날 다시 열면 `document.documentElement.dataset.gridAnim === 'skip'`, 첫 화면은 'play' (reducedMotion이면 'skip')
  - 마지막 날 지난 프로필: `#count-line` = "오늘도 덤으로 받은 하루입니다."
- [ ] **Step 2: `node tests/e2e.mjs`로 FAIL 확인**
- [ ] **Step 3: 구현** — 원과 facts 마크업 제거, 지도 canvas(52열, devicePixelRatio, 칸 간격 1.6px), 하루 첫 화면 차오름(setting `gridAnimDay`, ~1.2초 requestAnimationFrame), 명언 줄 렌더, 라벨 문구 교체. 지도는 하루 1회 + 날짜가 바뀔 때만 다시 그림(tick마다 그리지 않음). 창 크기 바뀌면 다시 그림.
- [ ] **Step 4: `npm test` + `node tests/e2e.mjs` 전부 통과, 412×915·360×740 촬영해 눈으로 확인**
- [ ] **Step 5: 커밋** "design: 주 단위 지도·남은 횟수·오늘의 한 문장"

### Task 4: 배포

- [ ] `sw.js` VERSION 'mm-v9', 새 파일 `js/counts.js`를 캐시 목록에 추가
- [ ] e2e 재실행 통과 → main에 push → 1~2분 뒤 실제 주소의 sw.js에 mm-v9 확인
