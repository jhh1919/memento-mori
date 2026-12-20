// 화면 연결. 계산은 다른 모듈에 두고 여기서는 보여주기만 한다.
import { endDateFromLifespan, remaining, formatDHMS, formatYMDHMS, formatSeconds, percentLived } from './time.js';
import { QUESTIONS, FACTORS, estimate } from './survey.js';
import { createStore, todayKST, MAX_JOURNAL } from './store.js';
import { quoteIndexForDate } from './quotes.js';
import { weeksGrid, dailyCount } from './counts.js';
import { LIFETABLE_SOURCE } from './lifetable.js';
import { history, lastCheckup, isCheckupDue, nextCheckupDate, compareCheckup } from './checkup.js';

const DAY = 86400000;
const FORMATS = ['dhms', 'ymdhms', 'sec'];
const $ = id => document.getElementById(id);
const store = createStore(window.localStorage);
const nf = new Intl.NumberFormat('ko-KR');
const df = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' });

let quotes = [];
let timer = null;
let draft = null;          // 설정 화면에서 넘어온 프로필 초안 (설문 중)
let answers = {};
let qIndex = 0;
let checkupMode = false;   // 3개월 생활습관 점검 중인가
let justChanged = false;   // 방금 점검으로 기대수명이 바뀌었나(메인에 위젯 안내)

/* ---------- 화면 이동 ----------
   메인(처음이면 설정)이 맨 처음 자리(d=0)다. 다른 화면은 이동 기록을 하나씩 쌓아서
   폰의 뒤로가기가 앱을 끄지 않고 이전 화면으로 돌아가게 한다.
   (history라는 이름은 점검 기록 함수가 쓰므로 브라우저 기록은 window.history로 부른다.) */
let depth = 0;
const rootId = () => (store.getProfile() ? 'main' : 'setup');

function render(id, dir) {
  for (const s of document.querySelectorAll('main > section')) {
    const on = s.id === id;
    s.hidden = !on;
    s.classList.remove('enter', 'back');
    if (on && dir) { void s.offsetWidth; s.classList.add(dir); }   // 같은 효과를 다시 틀기 위해 한 번 비웠다가 붙인다
  }
  window.scrollTo(0, 0);
  if (id === 'main') startClock(); else stopClock();
}

// 앞으로 가기: 메인이면 맨 처음 자리로 되감고, 아니면 기록을 하나 쌓는다.
function show(id) {
  if (id === 'main') return home();
  depth++;
  window.history.pushState({ id, d: depth }, '');
  render(id, 'enter');
}
function home() {
  if (depth > 0) window.history.go(-depth);   // popstate에서 메인을 그린다
  else render(rootId(), 'back');
}
// 화면 안 "돌아가기"·"이전" 버튼: 쌓인 기록이 있으면 폰 뒤로가기와 똑같이 움직인다.
function back(fallback) {
  if (depth > 0) window.history.back();
  else render(fallback, 'back');
}
const prepare = { settings: () => renderSettings(), journal: () => renderJournal(), survey: () => renderQuestion() };
window.addEventListener('popstate', e => {
  depth = e.state?.d ?? 0;
  const id = depth === 0 ? rootId() : e.state.id;
  if (id !== 'survey' && id !== 'result') checkupMode = false;   // 설문을 벗어나면 점검 모드도 끝
  prepare[id]?.();
  render(id, 'back');
});

/* ---------- 처음 설정 ---------- */

function birthISO(date, time) {
  return `${date}T${time || '00:00'}:00+09:00`;
}

function fillSetup(p) {
  const f = $('setup-form');
  if (!p) return;
  f.name.value = p.name;
  const [d, t] = p.birthISO.split('T');
  f.birthDate.value = d;
  f.birthTime.value = p.birthTimeKnown ? t.slice(0, 5) : '';
  f.querySelector(`input[name=sex][value=${p.sex}]`).checked = true;
  f.querySelector(`input[name=method][value=${p.method}]`).checked = true;
  if (p.method === 'manual') f.years.value = Math.round(p.lifespanYears * 10) / 10;
  toggleManual();
}

function toggleManual() {
  $('manual-years').hidden = $('setup-form').method.value !== 'manual';
}

function onSetupSubmit(e) {
  e.preventDefault();
  const f = e.target;
  const err = $('setup-error');
  const fail = (msg, field) => { err.textContent = msg; field?.focus(); };
  const name = f.name.value.trim();
  const sex = f.sex.value;
  const date = f.birthDate.value;
  if (!name) return fail('이름 또는 별명을 입력하세요.', f.name);
  if (!date) return fail('생년월일을 입력하세요.', f.birthDate);
  if (new Date(birthISO(date, f.birthTime.value)) > new Date()) return fail('생년월일이 오늘보다 뒤입니다. 날짜를 다시 확인하세요.', f.birthDate);
  if (!sex) return fail('성별을 고르세요. 밝히고 싶지 않으면 "선택 안 함"을 고르면 됩니다.', f.querySelector('input[name=sex]'));
  err.textContent = '';
  draft = { name, birthISO: birthISO(date, f.birthTime.value), birthTimeKnown: !!f.birthTime.value, sex };

  if (f.method.value === 'manual') {
    const years = Number(f.years.value);
    const ageNow = (Date.now() - new Date(draft.birthISO).getTime()) / (365.2425 * DAY);
    if (!(years > 0 && years <= 130)) return fail('기대수명은 1~130세 사이로 입력하세요.', f.years);
    if (years <= ageNow) return fail(`지금 나이(${Math.floor(ageNow)}세)보다 큰 숫자를 입력하세요.`, f.years);
    saveProfile({ ...draft, method: 'manual', lifespanYears: years, endDateISO: endDateFromLifespan(draft.birthISO, years).toISOString() });
    show('main');
  } else {
    const prev = store.getProfile();
    answers = prev?.survey?.answers ? { ...prev.survey.answers } : {};
    checkupMode = false;
    qIndex = 0;
    renderQuestion();
    show('survey');
  }
}

function saveProfile(p) {
  store.saveProfile(p);
}

/* ---------- 설문 ---------- */

function renderQuestion() {
  const q = QUESTIONS[qIndex];
  $('survey-step').textContent = checkupMode
    ? `생활습관 점검 · 최근 3개월 기준 · ${qIndex + 1} / ${QUESTIONS.length}`
    : `질문 ${qIndex + 1} / ${QUESTIONS.length}`;
  $('survey-question').textContent = q.label;
  $('survey-back').textContent = qIndex === 0 ? (checkupMode ? '점검 그만두기' : '처음 설정으로') : '이전 질문';
  const body = $('survey-body');
  body.replaceChildren();

  if (q.type === 'number') {
    const a = answers.bmi || {};
    const wrap = document.createElement('div');
    wrap.className = 'pair';
    for (const [key, label, unit] of [['height', '키', 'cm'], ['weight', '몸무게', 'kg']]) {
      const l = document.createElement('label');
      l.className = 'field';
      l.textContent = `${label} (${unit})`;
      const input = document.createElement('input');
      Object.assign(input, { name: key, type: 'number', inputMode: 'decimal', min: key === 'height' ? 100 : 25, max: key === 'height' ? 230 : 300, value: a[key] || '' });
      l.append(input);
      wrap.append(l);
    }
    const next = button('다음', 'primary', () => {
      const h = Number(wrap.querySelector('[name=height]').value);
      const w = Number(wrap.querySelector('[name=weight]').value);
      answers.bmi = h >= 100 && h <= 230 && w >= 25 && w <= 300 ? { height: h, weight: w } : undefined;
      nextQuestion();
    });
    const skip = button('잘 모르겠음 (평균으로 계산)', 'text', () => { answers.bmi = undefined; nextQuestion(); });
    body.append(wrap, next, skip);
    return;
  }

  const list = document.createElement('div');
  list.className = 'options';
  for (const o of q.options) {
    const b = button(o.label, 'option', () => { answers[q.id] = o.value; nextQuestion(); });
    b.setAttribute('aria-pressed', String(answers[q.id] === o.value));
    list.append(b);
  }
  const u = button('잘 모르겠음 (평균으로 계산)', 'option unknown', () => { answers[q.id] = undefined; nextQuestion(); });
  list.append(u);
  body.append(list);
}

function button(text, cls, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
}

function nextQuestion() {
  if (qIndex < QUESTIONS.length - 1) { qIndex++; renderQuestion(); return; }
  renderResult();
  show('result');
}

let lastEstimate = null;
function renderResult() {
  const now = new Date();
  const r = estimate(draft, answers, now);
  lastEstimate = r;
  renderCompare(now);
  $('result-age').textContent = r.lifespanYears.toFixed(1);
  const ageNow = r.lifespanYears - r.baseYears - r.adjustYears;
  $('result-base').textContent = `같은 나이·성별 한국인 평균으로는 ${(ageNow + r.baseYears).toFixed(1)}세. 생활습관을 반영해 ${signed(r.adjustYears)}년.`;
  const rows = $('result-rows');
  rows.replaceChildren();
  for (const b of r.breakdown) {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    const answer = answerLabel(b.id);
    td1.innerHTML = '';
    td1.append(document.createTextNode(FACTORS[b.id].label.split(' (')[0]));
    const small = document.createElement('small');
    small.textContent = answer;
    td1.append(small);
    const td2 = document.createElement('td');
    td2.textContent = `${signed(b.years)}년`;
    if (b.years > 0.05) td2.className = 'up';   // 늘어난 항목만 새벽빛
    tr.append(td1, td2);
    rows.append(tr);
  }
  const sum = r.breakdown.reduce((s, b) => s + b.years, 0);
  const capped = Math.abs(sum - r.adjustYears) > 0.05;
  const note = $('result-note');
  note.textContent = '기준: 국가데이터처 2025년 생명표. 생활습관 효과는 미국 의료인 12만 명을 30년 넘게 추적한 연구의 위험비로 계산했습니다.'
    + (capped ? ` 항목들이 서로 겹치므로 합계는 ${signed(r.adjustYears)}년으로 조정했습니다.` : '') + ' 출처: ';
  const src = r.breakdown.find(b => b.url);   // 항목 모두 같은 연구라 출처는 한 번만
  if (src) { const a = document.createElement('a'); a.href = src.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = src.source; note.append(a); }
}

// 점검 결과: 지난 기대수명 → 이번, 습관이 바꾼 몫과 시간이 지나며 바뀐 몫.
function renderCompare(now) {
  const box = $('result-compare');
  $('result-step').textContent = checkupMode ? '생활습관 점검 결과' : '측정 결과';
  $('result-accept').textContent = checkupMode ? '이 기대수명으로 바꾸기' : '이 기대수명으로 정하기';
  box.replaceChildren();
  if (!checkupMode) { box.hidden = true; return; }
  const p = store.getProfile();
  const prev = lastCheckup(history(p, store.getCheckups()));
  const c = compareCheckup(draft, prev, answers, now);
  const delta = document.createElement('p');
  delta.className = 'delta';
  const fromYears = prev ? c.prevYears : p.lifespanYears;
  delta.append(`${fromYears.toFixed(1)}세 → ${c.nextYears.toFixed(1)}세`);
  const d = document.createElement('small');
  d.textContent = `${signed(c.nextYears - fromYears)}년`;
  delta.append(d);
  box.append(delta);
  const dl = document.createElement('dl');
  const row = (k, v, cls) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; if (cls) { dt.className = cls; dd.className = cls; } dl.append(dt, dd); };
  if (prev) {
    row('습관이 바꾼 몫', `${signed(c.habitYears)}년`);
    if (c.changed.length) for (const x of c.changed) row(`${x.label.split(' (')[0]} 바뀜`, `${signed(x.years)}년`, 'sub');
    else row('바뀐 습관 없음', '', 'sub');
    row('시간이 지나며 바뀐 몫', `${signed(c.ageYears)}년`);
  } else {
    row(p.method === 'manual' ? '직접 입력했던 값과 비교' : '첫 점검', '이번 결과가 기준점이 됩니다');
  }
  box.append(dl);
  box.hidden = false;
}

function answerLabel(id) {
  const a = answers[id];
  if (id === 'bmi') return a ? `체질량지수 ${(a.weight / (a.height / 100) ** 2).toFixed(1)}` : '잘 모르겠음';
  return a ? FACTORS[id].options[a].label : '잘 모르겠음';
}

function signed(n) {
  const v = Math.round(n * 10) / 10;
  return (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(1);
}

function acceptResult() {
  const r = lastEstimate;
  const before = store.getProfile();
  const saved = store.getCheckups();
  const seed = history(before, saved);
  if (!saved.length && seed.length) store.addCheckup(seed[0]);   // 처음 설문 결과를 첫 점이 되게 남긴다
  const at = new Date().toISOString();
  store.addCheckup({ at, answers: { ...answers }, lifespanYears: r.lifespanYears });
  justChanged = checkupMode;
  checkupMode = false;
  buzz();
  saveProfile({
    ...draft, method: 'survey', lifespanYears: r.lifespanYears, endDateISO: r.endDate.toISOString(),
    survey: { answers, adjustYears: r.adjustYears, baseYears: r.baseYears, at },
  });
  show('main');
}

function startCheckup() {
  const p = store.getProfile();
  if (!p) return render('setup');
  draft = { name: p.name, birthISO: p.birthISO, birthTimeKnown: p.birthTimeKnown, sex: p.sex };
  const last = lastCheckup(history(p, store.getCheckups()));
  answers = last ? structuredClone(last.answers) : {};
  checkupMode = true;
  qIndex = 0;
  renderQuestion();
  show('survey');
}

/* ---------- 메인 ---------- */

function startClock() {
  stopClock();
  const p = store.getProfile();
  if (!p) return render('setup');
  $('greeting').textContent = `${p.name}님`;
  renderBanner(p);
  renderQuote();
  renderToday();
  tick();
  renderLife(p, new Date(), true);
  timer = setInterval(tick, 1000);
}

/* ---------- 주 단위 지도와 남은 횟수 ---------- */

const GRID = { cols: 52, gap: 1.6, bg: '#1B2642', ash: 'rgba(74, 87, 122, 0.6)', dawn: '#FFB660', now: '#FFFFFF' };
let gridFrame = 0;

// 하루 첫 화면에서만 지나간 주가 위에서부터 차오른다. 움직임 줄이기면 바로 그린다.
function renderLife(p, now, maybeAnimate) {
  const birth = new Date(p.birthISO), end = new Date(p.endDateISO);
  const g = weeksGrid(birth, end, now);
  const pct = percentLived(birth, end, now);
  $('grid-caption').textContent = `한 칸이 한 주입니다. 지나간 주 ${nf.format(g.lived)} / 전체 ${nf.format(g.total)} (${pct}%)`;
  const c = dailyCount(now, birth, end);
  const line = $('count-line');
  line.textContent = c.text;
  if (c.n !== null) line.innerHTML = c.text.replace(`${nf.format(c.n)}번`, `<b>${nf.format(c.n)}번</b>`);

  const canvas = $('life-grid');
  canvas.setAttribute('aria-label', `주 단위 인생 지도. 지나간 주 ${nf.format(g.lived)}주, 남은 주 ${nf.format(g.total - g.lived)}주, 전체 ${nf.format(g.total)}주.`);
  const W = canvas.parentElement.clientWidth;
  if (!W) return;
  const today = todayKST(now);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const play = maybeAnimate && !reduce && store.getSetting('gridAnimDay', '') !== today;
  if (maybeAnimate) { document.documentElement.dataset.gridAnim = play ? 'play' : 'skip'; store.setSetting('gridAnimDay', today); }
  const cell = (W - (GRID.cols - 1) * GRID.gap) / GRID.cols, pitch = cell + GRID.gap;
  const rows = Math.ceil(g.total / GRID.cols), H = rows * pitch - GRID.gap, r = window.devicePixelRatio || 1;
  canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); canvas.style.height = `${H}px`;
  Object.assign(canvas.dataset, { cell: String(cell), gap: String(GRID.gap), total: String(g.total), lived: String(g.lived), current: String(g.current ?? -1), done: '0' });
  const x = canvas.getContext('2d');
  const draw = upto => {
    x.setTransform(r, 0, 0, r, 0, 0);
    x.fillStyle = GRID.bg; x.fillRect(0, 0, W, H);
    for (let i = 0; i < g.total; i++) {
      const px = (i % GRID.cols) * pitch, py = Math.floor(i / GRID.cols) * pitch;
      x.fillStyle = i < upto ? GRID.ash : GRID.dawn;
      x.fillRect(px, py, cell, cell);
    }
  };
  const finish = () => {
    draw(g.lived);
    if (g.current !== null) {
      const px = (g.current % GRID.cols) * pitch, py = Math.floor(g.current / GRID.cols) * pitch;
      x.fillStyle = GRID.dawn; x.fillRect(px - 1.5, py - 1.5, cell + 3, cell + 3);
      x.fillStyle = GRID.now; x.fillRect(px, py, cell, cell);
    }
    canvas.dataset.done = '1';
  };
  cancelAnimationFrame(gridFrame);
  if (!play) return finish();
  const t0 = performance.now(), ms = 1200;
  const step = t => {
    const k = Math.min(1, (t - t0) / ms), eased = 1 - Math.pow(1 - k, 3);
    if (k >= 1) return finish();
    draw(Math.floor(g.lived * eased));
    gridFrame = requestAnimationFrame(step);
  };
  gridFrame = requestAnimationFrame(step);
}

window.addEventListener('resize', () => {
  const p = store.getProfile();
  if (p && !$('main').hidden) renderLife(p, new Date(), false);
});

function renderBanner(p) {
  const box = $('checkup-banner'), text = $('checkup-banner-text'), btn = $('checkup-banner-btn');
  if (justChanged) {
    text.textContent = '기대수명이 바뀌었습니다. 위젯에도 반영하세요.';
    btn.textContent = '위젯 값 복사';
    btn.onclick = async () => { text.textContent = await copyWidget(); btn.hidden = true; justChanged = false; };
    btn.hidden = false; box.hidden = false;
    return;
  }
  const list = history(p, store.getCheckups());
  if (isCheckupDue(list, new Date())) {
    text.textContent = list.length ? '생활습관 점검할 때입니다 · 5문항, 1분' : '생활습관 점검으로 기대수명을 측정하세요 · 5문항, 1분';
    btn.textContent = '점검하기';
    btn.onclick = startCheckup;
    btn.hidden = false; box.hidden = false;
    return;
  }
  box.hidden = true;
}

function stopClock() {
  cancelAnimationFrame(gridFrame);
  if (timer) clearInterval(timer);
  timer = null;
}

function unitHTML(parts) {
  return parts.map(([n, u]) => `<span class="num">${n}</span><span class="unit">${u}</span>`).join('');
}
// 원 안에 두 줄: 큰 줄(일·년월일·초)과 작은 줄(시·분·초).
const lines = (big, small) => `<span class="line">${unitHTML(big)}</span>` + (small ? `<span class="line sub">${unitHTML(small)}</span>` : '');
const pad = n => String(n).padStart(2, '0');

function tick() {
  const p = store.getProfile();
  if (!p) return;
  const now = new Date();
  const birth = new Date(p.birthISO);
  const end = new Date(p.endDateISO);
  const r = remaining(now, end);
  const fmt = store.getSetting('format', 'dhms');
  const el = $('countdown');
  el.dataset.ms = String(r.ms);
  el.dataset.format = fmt;

  let html;
  if (fmt === 'ymdhms') {
    const t = r.overtime ? formatYMDHMS(end, now) : formatYMDHMS(now, end, { anchor: 'to' });
    html = lines([[t.y, '년'], [t.mo, '개월'], [t.d, '일']], [[pad(t.h), '시간'], [pad(t.m), '분'], [pad(t.s), '초']]);
  } else if (fmt === 'sec') {
    html = lines([[nf.format(formatSeconds(r.ms)), '초']]);
  } else {
    const t = formatDHMS(r.ms);
    html = lines([[nf.format(t.d), '일']], [[pad(t.h), '시간'], [pad(t.m), '분'], [pad(t.s), '초']]);
  }
  const label = r.overtime ? '덤으로 받은 시간 +' : '남은 시간';
  el.classList.toggle('long', fmt !== 'dhms');
  for (const b of document.querySelectorAll('.formats button')) b.setAttribute('aria-pressed', String(b.dataset.format === fmt));
  el.innerHTML = `<span class="label">${label}</span><span class="parts">${html}</span>`;
  el.setAttribute('aria-label', `${label} ${el.textContent.replace(label, '')}. 눌러서 표시 방식 바꾸기`);

  if (el.dataset.day !== todayKST(now)) {
    const first = !el.dataset.day;
    el.dataset.day = todayKST(now); renderQuote(); renderToday(); $('today-status').textContent = '';
    if (!first) renderLife(p, now, true);
  } else if ($('life-grid').dataset.done === '1' && String(weeksGrid(new Date(p.birthISO), new Date(p.endDateISO), now).lived) !== $('life-grid').dataset.lived) {
    renderLife(p, now, false);
  }
}

function setFormat(f) { store.setSetting('format', f); tick(); }
function cycleFormat() {
  const cur = store.getSetting('format', 'dhms');
  store.setSetting('format', FORMATS[(FORMATS.indexOf(cur) + 1) % FORMATS.length]);
  tick();
}

async function loadQuotes() {
  try {
    const res = await fetch('data/quotes.json', { cache: 'no-cache' });
    quotes = await res.json();
  } catch {
    quotes = [];
  }
  renderQuote();
}

function renderQuote() {
  if (!quotes.length) return;
  const q = quotes[quoteIndexForDate(todayKST(new Date()), quotes.length)];
  // 줄바꿈 데이터가 원문과 어긋나면(원문만 고친 경우) 원문 한 덩어리로 보여준다.
  const norm = t => String(t).replace(/\s+/g, ' ').trim();
  const ok = Array.isArray(q.lines) && q.lines.length && norm(q.lines.join(' ')) === norm(q.ko);
  const lines = ok ? q.lines : [q.ko];
  const [k0, k1] = ok && Array.isArray(q.key) ? q.key : [0, lines.length];
  const box = $('quote-text');
  box.replaceChildren(...lines.map((t, i) => {
    const s = document.createElement('span');
    s.className = i >= k0 && i < k1 ? 'qline key' : 'qline';
    s.textContent = t;
    return s;
  }));
  $('quote-author').textContent = q.author;
  const a = $('quote-source');
  a.textContent = q.source;
  a.href = q.url;
}

function daysLeftNow() {
  const p = store.getProfile();
  const r = remaining(new Date(), new Date(p.endDateISO));
  return r.overtime ? 0 : Math.floor(r.ms / DAY);
}

function renderToday() {
  const e = store.getTodayEntry(new Date());
  const ta = $('today-text');
  if (document.activeElement !== ta) ta.value = e ? e.text : '';
  $('today-count').textContent = `${ta.value.length} / ${MAX_JOURNAL}`;
}

function onTodaySubmit(e) {
  e.preventDefault();
  const text = $('today-text').value.trim();
  const status = $('today-status');
  if (!text) { status.textContent = '내용을 먼저 적어 주세요.'; return; }
  try {
    store.saveToday(text, new Date(), daysLeftNow());
    status.textContent = '오늘의 생각을 저장했습니다.';
    const btn = $('today-form').querySelector('button[type=submit]');
    btn.textContent = '저장됨 ✓';
    btn.classList.add('done');
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.textContent = '저장'; btn.classList.remove('done'); }, 1600);
    buzz();
  } catch (err) {
    status.textContent = err.message;
  }
}

/* ---------- 기록 ---------- */

function renderJournal() {
  const list = store.getJournal();
  const ol = $('entries');
  ol.replaceChildren();
  $('entries-empty').hidden = list.length > 0;
  for (const e of list) {
    const li = document.createElement('li');
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = `${df.format(new Date(e.date + 'T12:00:00+09:00'))}  그날 남은 날 ${nf.format(e.daysLeft)}일`;
    const p = document.createElement('p');
    p.textContent = e.text;
    li.append(meta, p);
    ol.append(li);
  }
}

/* ---------- 설정 ---------- */

function setStatus(msg) { $('settings-status').textContent = msg; }

function renderSettings() {
  const p = store.getProfile();
  const end = new Date(p.endDateISO);
  $('source-profile').textContent = `기대수명 ${p.lifespanYears.toFixed(1)}세 (${p.method === 'survey' ? '설문 측정' : '직접 입력'}), 예상 마지막 날 ${end.toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}`;
  const a = $('src-lifetable');
  a.textContent = LIFETABLE_SOURCE.label;
  a.href = LIFETABLE_SOURCE.url;
  setStatus('');
  renderTrend(p);
}

// 기대수명 변화 그래프: 점검 한 번에 점 하나, 시간 축은 실제 날짜 간격.
function renderTrend(p) {
  const list = [...history(p, store.getCheckups())].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const svg = $('lifespan-chart'), table = $('lifespan-table');
  const ymd = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric' });
  const next = nextCheckupDate(list);
  $('checkup-next').textContent = !list.length ? '아직 점검 기록이 없습니다. 점검을 하면 여기에 변화가 쌓입니다.'
    : (isCheckupDue(list, new Date()) ? '지금 점검할 때입니다.' : `다음 점검: ${ymd.format(next)}`)
      + (list.length === 1 ? ' 점검을 한 번 더 하면 변화가 선으로 보입니다.' : '');
  const NS = 'http://www.w3.org/2000/svg', el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
  svg.replaceChildren(svg.querySelector('title'));
  table.replaceChildren(...list.map(c => { const li = document.createElement('li'); li.textContent = `${ymd.format(new Date(c.at))}: ${c.lifespanYears.toFixed(1)}세`; return li; }));
  svg.toggleAttribute('hidden', list.length < 2);   // SVG에는 hidden 속성값이 없어 직접 붙인다. 점 하나로는 변화가 안 보이므로 그래프를 그리지 않는다
  if (list.length < 2) return;
  const W = 320, H = 150, L = 8, R = 52, T = 16, B = 26;
  const ys = list.map(c => c.lifespanYears), lo = Math.min(...ys), hi = Math.max(...ys), pad = Math.max(0.5, (hi - lo) * 0.15);
  const t0 = Date.parse(list[0].at), t1 = Date.parse(list[list.length - 1].at);
  const x = t => (t1 === t0 ? (L + W - R) / 2 : L + (t - t0) / (t1 - t0) * (W - L - R));
  const y = v => T + (hi + pad - v) / (hi - lo + 3 * pad) * (H - T - B);   // 아래쪽 여백을 넓게: 첫 값 글자가 선 아래 들어갈 자리
  svg.append(el('line', { class: 'axis', x1: L, x2: W - R, y1: H - B, y2: H - B }));
  if (list.length > 1) svg.append(el('path', { class: 'line', d: list.map((c, i) => `${i ? 'L' : 'M'}${x(Date.parse(c.at)).toFixed(1)} ${y(c.lifespanYears).toFixed(1)}`).join(' ') }));
  for (const c of list) {
    const cx = x(Date.parse(c.at)), cy = y(c.lifespanYears);
    const g = el('g', {});
    g.append(el('title', {}, `${ymd.format(new Date(c.at))} · ${c.lifespanYears.toFixed(1)}세`), el('circle', { class: 'hit', cx, cy, r: 14 }), el('circle', { class: 'dot', cx, cy, r: 5 }));
    svg.append(g);
  }
  const last = list[list.length - 1], first = list[0];
  svg.append(el('text', { class: 'value', x: x(Date.parse(last.at)) + 10, y: y(last.lifespanYears) + 4 }, `${last.lifespanYears.toFixed(1)}세`));
  const up = list.length > 1 && list[1].lifespanYears >= first.lifespanYears;   // 선이 올라가면 첫 값은 점 아래, 내려가면 점 위
  if (list.length > 1) svg.append(el('text', { x: x(t0), y: y(first.lifespanYears) + (up ? 20 : -12) }, `${first.lifespanYears.toFixed(1)}세`));
  const ym = t => { const d = new Date(t + 9 * 3600000); return `${d.getUTCFullYear()}.${d.getUTCMonth() + 1}`; };   // 한국 시각 기준 2026.12
  svg.append(el('text', { x: x(t0), y: H - 8, 'text-anchor': 'start' }, ym(t0)));
  svg.append(el('text', { x: x(t1), y: H - 8, 'text-anchor': 'end' }, ym(t1)));
}

function exportBackup() {
  const blob = new Blob([store.exportBackup()], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `memento-mori-backup-${todayKST(new Date())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  setStatus('백업 파일을 내보냈습니다. 다운로드 폴더를 확인하세요.');
}

// 의미 있는 순간(저장, 기대수명 변경)에만 짧게 진동한다. 진동을 지원하지 않는 폰은 그냥 넘어간다.
function buzz() { try { navigator.vibrate?.(10); } catch { /* 무시 */ } }

// 브라우저 기본 창 대신 앱과 같은 디자인의 확인 창.
function askConfirm(text, okLabel) {
  const d = $('confirm-dialog');
  $('confirm-text').textContent = text;
  $('confirm-ok').textContent = okLabel;
  return new Promise(resolve => {
    const done = v => { d.close(); $('confirm-ok').onclick = $('confirm-cancel').onclick = d.oncancel = null; resolve(v); };
    $('confirm-ok').onclick = () => done(true);
    $('confirm-cancel').onclick = () => done(false);
    d.oncancel = e => { e.preventDefault(); done(false); };   // 폰 뒤로가기·Esc는 취소
    d.showModal();
  });
}

async function importBackup(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  if (!(await askConfirm('백업 파일로 지금 기록과 설정을 모두 바꿉니다. 계속할까요?', '바꾸기'))) {
    setStatus('불러오기를 취소했습니다. 기존 기록은 그대로입니다.');
    return;
  }
  const r = store.importBackup(await file.text());
  setStatus(r.ok ? '백업을 불러왔습니다.' : `불러오지 못했습니다. ${r.error} 기존 기록은 그대로입니다.`);
  if (r.ok) { renderSettings(); setStatus('백업을 불러왔습니다.'); }
}

async function copyWidgetToStatus() { setStatus(await copyWidget()); }

async function copyWidget() {
  const p = store.getProfile();
  const value = JSON.stringify({ name: p.name, birth: p.birthISO, end: p.endDateISO });
  try {
    await navigator.clipboard.writeText(value);
    return '위젯용 값을 복사했습니다. 홈 화면 위젯의 연필 버튼을 눌러 붙여 넣으세요.';
  } catch {
    return `복사하지 못했습니다. 이 값을 직접 옮겨 적으세요: ${value}`;
  }
}

/* ---------- 시작 ---------- */

function bind() {
  $('setup-form').addEventListener('submit', onSetupSubmit);
  for (const r of document.querySelectorAll('input[name=method]')) r.addEventListener('change', toggleManual);
  $('survey-back').addEventListener('click', () => {
    if (qIndex > 0) { qIndex--; renderQuestion(); }
    else back(checkupMode ? 'main' : 'setup');
  });
  $('result-accept').addEventListener('click', acceptResult);
  $('result-retry').addEventListener('click', () => { qIndex = 0; back('survey'); });
  $('countdown').addEventListener('click', cycleFormat);
  for (const b of document.querySelectorAll('.formats button')) b.addEventListener('click', () => setFormat(b.dataset.format));
  $('today-form').addEventListener('submit', onTodaySubmit);
  $('today-text').addEventListener('input', e => { $('today-count').textContent = `${e.target.value.length} / ${MAX_JOURNAL}`; $('today-status').textContent = ''; });
  $('open-journal').addEventListener('click', () => { renderJournal(); show('journal'); });
  $('open-settings').addEventListener('click', () => { renderSettings(); show('settings'); });
  for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', home);
  $('edit-profile').addEventListener('click', () => { fillSetup(store.getProfile()); show('setup'); });
  $('export-backup').addEventListener('click', exportBackup);
  $('import-backup').addEventListener('change', importBackup);
  $('copy-widget').addEventListener('click', copyWidgetToStatus);
  $('start-checkup').addEventListener('click', startCheckup);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && timer) tick(); });
}

bind();
window.history.replaceState({ id: 'root', d: 0 }, '');
render(rootId(), '');
loadQuotes();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
