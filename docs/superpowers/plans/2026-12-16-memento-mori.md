# 메멘토 모리 웹앱 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 휴대폰 홈 화면에 설치하는 메멘토 모리 웹앱(PWA)과 안드로이드 홈 화면 위젯을 만든다.

**Architecture:** 빌드 과정 없는 정적 사이트(HTML·CSS·ES 모듈 JS). 계산 로직은 DOM과 분리된 순수 함수 모듈로 두고 Node 내장 테스트로 검증한다. 화면은 `js/app.js` 하나가 묶는다. 개인 데이터는 `localStorage`에만 저장. 위젯은 Claude 앱 안드로이드 위젯(별도 아티팩트)으로, 같은 명언 선택 규칙을 복사해 쓴다.

**Tech Stack:** HTML/CSS/바닐라 JS(ES2022 모듈), Node 22 `node:test`, Playwright(사전 설치된 Chromium), GitHub Pages, android-widget-builder 스킬.

**Spec:** `docs/2026-12-15-memento-mori-design.md`

## Global Constraints

- 색: 배경 `#000`, 글자 `#fff`, 회색 `#8a8a8a`·`#3a3a3a`·`#1a1a1a`만. 다른 색 금지.
- 외부 서버로 데이터 전송 금지(분석 도구·외부 폰트 CDN 포함). 폰트는 시스템 폰트.
- 기대수명 설문 문항 ≤ 10. 근거 원문을 확인 못 한 요인은 문항과 계산에서 뺀다.
- 생활습관 가감 합계 상한: 남 12.2년, 여 14.0년, 선택 안 함 13.1년 (Li 외 2018).
- 생명표: 국가데이터처 2025년 생명표, 나이·성별 기대여명.
- 명언: 출시 50개. 각 항목에 `ko`, `author`, `source`, `url` 필수(외국어면 `original` 필수). 검증 기준은 설계문서 5-3.
- 예상 마지막 날(`endDate`)은 설문 재실시·직접 입력 변경 때만 바뀐다.
- 오늘의 생각: 하루 1개, 최대 300자, 당일만 수정.
- 화면 문구: "통계에 기반한 추정치이며 의학적 진단이 아닙니다."
- 신원 보호: 화면·저장소 어디에도 실명 없음. 커밋 작성자 이메일은 `223697510+jhh1919@users.noreply.github.com`.
- 시간대: `Asia/Seoul` 기준으로 "오늘" 판정.

## Review Focus

1. **앱을 백그라운드에 뒀다가 다시 열 때** — 카운트다운이 밀리지 않고 실제 시각과 맞아야 한다(매 틱마다 `Date.now()`로 다시 계산). → Task 2 테스트 `remaining은 now만으로 결정된다`.
2. **예상 마지막 날을 넘긴 경우** — 음수가 아니라 "덤으로 사는 시간"이 늘어나고 그래프 100%. → Task 2 테스트.
3. **2월 29일생, 월말생의 년·월·일 표시** — 년·개월 계산이 날짜를 넘기지 않아야 한다. → Task 2 테스트.
4. **깨진 백업 파일 불러오기** — 기존 데이터를 지우지 않고 오류만 알린다. → Task 5 테스트.
5. **명언 추가 후 재배포** — 서비스워커 캐시 때문에 옛 명언 목록이 남으면 안 된다(`quotes.json`은 네트워크 우선). → Task 7 e2e 테스트.

---

## File Structure

```
memento-mori/
  index.html                 화면 뼈대(설정·메인·기록·설문 섹션)
  manifest.webmanifest       설치 정보
  sw.js                      오프라인 캐시
  icons/icon.svg, icon-192.png, icon-512.png
  css/app.css
  js/time.js                 수명·남은 시간 계산 (순수 함수)
  js/lifetable.js            생명표 데이터 + 조회
  js/survey.js               설문 문항·추정 계산 (순수 함수)
  js/quotes.js               날짜별 명언 선택 (순수 함수)
  js/store.js                저장·백업 (storage 주입형)
  js/app.js                  화면 연결
  data/lifetable-2025.json   나이(0~100)·성별 기대여명
  data/survey-factors.json   요인별 가감 수치 + 출처
  data/quotes.json           명언 50개
  scripts/validate-quotes.mjs
  scripts/make-icons.mjs
  tests/*.test.mjs           node:test 단위 테스트
  tests/e2e.mjs              Playwright 화면 테스트
  widget/                    안드로이드 위젯 (Task 9)
```

---

### Task 1: 저장소 준비

**Files:** Create `package.json`, `.gitignore`, `README.md`(필명만, 설치 방법)

- [ ] **Step 1:** `git init`, `git config user.name "jhh1919"`, `git config user.email "223697510+jhh1919@users.noreply.github.com"`.
- [ ] **Step 2:** `package.json`: `"type": "module"`, scripts `"test": "node --test tests/"`, `"e2e": "node tests/e2e.mjs"`, `"validate": "node scripts/validate-quotes.mjs"`. 의존성 없음.
- [ ] **Step 3:** `npm test` → 테스트 0개로 통과 확인.
- [ ] **Step 4:** Commit `chore: 저장소 준비`.

### Task 2: 시간 계산 `js/time.js`

**Interfaces — Produces:**
- `endDateFromLifespan(birthISO: string, years: number) -> Date` — 생일 + 소수 연수(연 = 365.2425일).
- `remaining(now: Date, end: Date) -> { overtime: boolean, ms: number }` — `ms`는 절댓값.
- `formatDHMS(ms) -> {d, h, m, s}`; `formatYMDHMS(from: Date, to: Date) -> {y, mo, d, h, m, s}`(달력 기준); `formatSeconds(ms) -> number`.
- `percentLived(birth: Date, end: Date, now: Date) -> number` — 0~100, 소수 1자리, 넘으면 100.

- [ ] **Step 1: 실패하는 테스트 `tests/time.test.mjs`**
  - `endDateFromLifespan('1979-01-01T00:00:00+09:00', 80)` → `2058-12-31`~`2059-01-01` 사이(±1일).
  - `remaining은 now만으로 결정된다`: 같은 `now`면 몇 번 호출해도 같은 값.
  - end 1초 전 → `{overtime:false, ms:1000}`; end 5초 후 → `{overtime:true, ms:5000}`.
  - `formatDHMS(90061000)` → `{d:1,h:1,m:1,s:1}`.
  - `formatYMDHMS(2028-02-29, 2029-02-28)` → `{y:0, mo:11, d:30,...}`; `(2026-01-31, 2026-03-01)` → `{y:0, mo:1, d:1,...}`.
  - `percentLived` 생일=now → 0; now>end → 100; 중간 → 50.0.
- [ ] **Step 2:** `npm test` → FAIL 확인.
- [ ] **Step 3:** 구현. `formatYMDHMS`는 from에 년→월을 더해가며 to를 넘지 않는 최대값을 찾고 나머지를 일·시·분·초로.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: 수명 시간 계산`.

### Task 3: 생명표 `data/lifetable-2025.json` + `js/lifetable.js`

**Interfaces — Produces:** `lifeExpectancyAt(age: number, sex: 'M'|'F'|'X') -> number` (남은 연수). 정수 나이 사이는 선형 보간, 100 초과는 100 값.

- [ ] **Step 1: 데이터 확보.** 국가데이터처 2025년 생명표 "성 및 연령별 기대여명"(0~100세, 남·여·전체)을 KOSIS 또는 공공데이터포털에서 받는다. 이 환경에서 kosis.kr / data.go.kr 접속이 막히면 대표님께 호스트 허용을 요청한다. **값을 추정·기억으로 채우지 않는다.** JSON 형식: `{"source": "<url>", "year": 2025, "M": [e0..e100], "F": [...], "X": [...]}`.
- [ ] **Step 2: 실패하는 테스트 `tests/lifetable.test.mjs`**: 배열 길이 101; `lifeExpectancyAt(0,'M')`이 81.2±0.05, `(0,'F')` 86.9±0.05(보도 수치와 일치 확인); 나이가 늘면 값이 줄어듦; `(50.5,'M')`은 50과 51 사이.
- [ ] **Step 3:** 구현 (JSON은 `fetch`가 아닌 `import ... with { type: 'json' }`이 브라우저·Node 모두 되는지 확인. 안 되면 `.js`로 export).
- [ ] **Step 4:** PASS. **Step 5:** Commit `feat: 2025 생명표`.

### Task 4: 기대수명 설문 `js/survey.js` + `data/survey-factors.json`

**Interfaces — Consumes:** `lifeExpectancyAt`. **Produces:**
- `QUESTIONS: Array<{id, label, type:'choice'|'number', options?}>` — 길이 ≤ 10.
- `estimate(profile: {birthISO, sex}, answers: object, now: Date) -> { baseYears, adjustYears, breakdown: Array<{id, years, source}>, endDate: Date, lifespanYears }`.

- [ ] **Step 1: 수치 확인.** 각 요인의 "평균 대비" 가감 연수를 원문 표에서 확인해 `survey-factors.json`에 `{id, options:{값: 연수}, source, url, note}`로 기록. 우선 근거: 흡연 Jha 2013, 운동 Wen 2011, 5요인 Li 2018, 음주 Wood 2018. 수면·장수 가족력·만성질환·스트레스는 원문 수치를 찾으면 넣고, 못 찾으면 **빼고** 문항 수를 줄인다.
- [ ] **Step 2: 실패하는 테스트 `tests/survey.test.mjs`**
  - `QUESTIONS.length <= 10`; 모든 factor에 `url` 존재.
  - 모든 답이 "평균" → `adjustYears === 0`.
  - 모든 답이 최선/최악 → `|adjustYears|`가 상한(M 12.2, F 14.0, X 13.1) × 나이보정 이하.
  - 나이보정 `scale = min(1, e(age)/e(50))`: 70세는 50세보다 같은 답에서 `|adjustYears|`가 작다.
  - 같은 입력 → 같은 결과.
  - `endDate === endDateFromLifespan(birth, age + base + adjust)`.
- [ ] **Step 3:** 구현: `base = lifeExpectancyAt(age, sex)`; `raw = Σ 요인 연수`; `adjust = clamp(raw, ±cap) × scale`.
- [ ] **Step 4:** PASS. **Step 5:** Commit `feat: 기대수명 설문`.

### Task 5: 저장·백업 `js/store.js`

**Interfaces — Produces:** `createStore(storage: Storage-like)` →
`{ getProfile(), saveProfile(p), getJournal() -> Array<{date:'YYYY-MM-DD', text, daysLeft}>, saveToday(text, now, daysLeft), getSetting(k), setSetting(k,v), exportBackup() -> string, importBackup(json: string) -> {ok:boolean, error?:string} }`.
프로필 형식: `{name, birthISO, sex, method:'manual'|'survey', lifespanYears, endDateISO, survey?: {answers, breakdown}}`.

- [ ] **Step 1: 실패하는 테스트 `tests/store.test.mjs`** (Map 기반 가짜 storage)
  - `saveToday`를 같은 날 두 번 → 1개, 두 번째 내용. 다음 날 → 2개.
  - 300자 초과 → 저장 거부(throw).
  - 어제 기록은 `saveToday`로 바뀌지 않음.
  - export → 새 store에 import → 같은 데이터.
  - **깨진 JSON import → `{ok:false}`, 기존 데이터 그대로.**
- [ ] **Step 2–4:** FAIL → 구현(키 접두사 `mm:`, "오늘"은 `Asia/Seoul`) → PASS.
- [ ] **Step 5:** Commit `feat: 저장과 백업`.

### Task 6: 명언 선택 + 명언 50개

**Files:** `js/quotes.js`, `data/quotes.json`, `scripts/validate-quotes.mjs`, `tests/quotes.test.mjs`

**Interfaces — Produces:** `quoteIndexForDate(dateYMD: string, n: number) -> number`. 규칙(위젯도 그대로 복사): `day = 2026-01-01부터 경과 일수`, `cycle = floor(day/n)`, mulberry32(seed=cycle)로 0..n-1 Fisher–Yates 셔플, 결과 `order[day % n]`.

- [ ] **Step 1: 실패하는 테스트:** 같은 날짜 → 같은 값; 연속 n일 → 0..n-1이 정확히 한 번씩; 다른 cycle은 순서가 다름(n=50).
- [ ] **Step 2–4:** FAIL → 구현 → PASS.
- [ ] **Step 5: `validate-quotes.mjs`**: 필수 필드 누락, `url` 비https, `ko` 120자 초과(위젯용), 중복 문장 → 비 0 종료. `npm run validate`가 `npm test`에 포함되도록 `tests/quotes.test.mjs`에서 실행.
- [ ] **Step 6: 명언 50개 수집.** 설계문서 5-3 기준(원전 또는 원전 위치를 명시한 2차 자료, 잘못 알려진 인용 제외, 저작권 만료 저자 위주, 번역은 직접). 주제: 죽음·유한함·시간·오늘. 각 항목 `url`은 원문 확인 위치. 완료 후 대표님 점검용으로 저자·출처 목록을 보고.
- [ ] **Step 7:** `npm test` PASS. Commit `feat: 오늘의 명언 50개`.

### Task 7: 화면 + PWA

**Files:** `index.html`, `css/app.css`, `js/app.js`, `manifest.webmanifest`, `sw.js`, `icons/*`, `scripts/make-icons.mjs`, `tests/e2e.mjs`

**Interfaces — Consumes:** Task 2–6 전부.

- [ ] **Step 1: frontend-design 스킬을 읽고** 설계문서 6장(흑백, 고정폭 숫자, 요소 4개 이하, 애니메이션 없음)에 맞춰 화면을 만든다:
  - 설정(이름/별명·생년월일·태어난 시각 선택·성별 3택·방법 선택), 설문(한 화면에 한 문항, 버튼 선택, 결과에 요인별 가감표·출처 링크·고정 문구), 메인(설계문서 5-2 스케치), 기록 목록, 설정(수정·백업 내보내기/불러오기·위젯용 값 복사).
  - 카운트다운: `requestAnimationFrame`이 아닌 1초 `setInterval` + 매번 `Date.now()`로 재계산, `visibilitychange` 때 즉시 갱신. 숫자 탭 → 3형식 순환, 선택 저장.
  - 원형 그래프: SVG 원 2개(`stroke-dasharray`).
  - 넘긴 경우: "덤으로 사는 시간 +…", 그래프 100%.
  - "위젯용 값 복사": `{"name","birth","end"}` JSON을 클립보드로.
- [ ] **Step 2: PWA**: manifest(`display: standalone`, `background_color`/`theme_color` `#000`, 아이콘 192·512, `start_url: "./"`), `sw.js`: 앱 파일 캐시 우선, `data/quotes.json`은 네트워크 우선 후 캐시. 캐시 이름에 버전 문자열. `make-icons.mjs`: Playwright로 `icon.svg`(흑백 원 + 점 하나)를 PNG로.
- [ ] **Step 3: e2e `tests/e2e.mjs`** (로컬 `python3 -m http.server`, 휴대폰 화면 크기 390×844):
  - 처음 접속 → 설정 화면. 입력·직접 입력 80세 → 메인에 카운트다운, 2초 뒤 초 값이 줄어듦.
  - 숫자 탭 3번 → 형식 순환 후 원래대로, 새로고침 후 마지막 형식 유지.
  - 설문 완료 → 결과에 출처 링크 ≥1, 고정 문구 존재 → 메인 반영.
  - 오늘의 생각 저장 → 기록 목록에 표시.
  - 오프라인(`context.setOffline(true)`) 새로고침 → 메인·명언 표시.
  - **quotes.json 내용 변경 후 온라인 새로고침 → 새 목록 반영.**
  - 화면 스크린샷 저장(대표님 확인용).
- [ ] **Step 4:** `npm run e2e` PASS. **Step 5:** web-design-guidelines 스킬로 점검, 지적사항 수정 후 e2e 재실행.
- [ ] **Step 6:** Commit `feat: 화면과 PWA`.

### Task 8: GitHub Pages 배포

- [ ] **Step 1:** `offer_new_repository`로 `memento-mori` 저장소 생성 요청(공개). 대표님이 만들면 이어서 진행.
- [ ] **Step 2:** `add_repo`(push) 후 `git push -u origin main`.
- [ ] **Step 3:** Pages 켜기: `gh api -X POST repos/jhh1919/memento-mori/pages -f "source[branch]=main" -f "source[path]=/"`. 막히면 대표님께 Settings → Pages 클릭 순서를 안내.
- [ ] **Step 4:** `https://jhh1919.github.io/memento-mori/` 응답 200 확인. 커밋 기록에 개인 이메일 없음 확인: `git log --format='%ae' | sort -u` → noreply 주소 1개만.
- [ ] **Step 5:** 대표님 안내: 안드로이드 Chrome으로 열기 → 메뉴 ⋮ → "홈 화면에 추가/앱 설치".

### Task 9: 안드로이드 홈 화면 위젯

- [ ] **Step 1:** android-widget-builder 스킬을 로드하고 그 절차를 그대로 따른다(이 계획보다 스킬 지시가 우선).
- [ ] **Step 2:** 내용: 크기별 — 작음 `남은 N일 · P%`, 넓음/큼 + 살아온 비율 막대 + 오늘의 명언(`ko` 120자 이내). 상수: 이름, 생일, endDate(대표님 웹앱의 "위젯용 값 복사" 값), 명언 50개, `quoteIndexForDate` 규칙 복사. 탭 → `https://jhh1919.github.io/memento-mori/`. 흑백.
- [ ] **Step 3:** 같은 날짜에서 웹앱과 위젯의 명언 인덱스가 같은지 스킬의 check 단계에서 확인.
- [ ] **Step 4:** 게시 후 대표님께 추가 방법 안내(Claude 앱 → 해당 위젯 → 홈 화면에 추가).

### Task 10: 마무리 확인

- [ ] `npm test`, `npm run e2e` 전부 PASS 출력 확인.
- [ ] 설계문서 9장 확인 항목 중 휴대폰 실기 테스트(설치·비행기 모드)는 대표님 확인 목록으로 전달.
