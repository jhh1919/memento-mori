// 화면 테스트. 로컬 서버를 띄우고 휴대폰 크기 브라우저로 실제 사용 흐름을 확인한다.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = new URL('..', import.meta.url).pathname;
const PORT = 8765;
const URL_ = `http://127.0.0.1:${PORT}/`;
const SHOTS = ROOT + 'test-results/';
mkdirSync(SHOTS, { recursive: true });

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
const results = [];
async function step(name, fn) {
  try { await fn(); results.push(['ok', name]); console.log('ok  ', name); }
  catch (e) { results.push(['FAIL', name]); console.log('FAIL', name, '\n   ', e.message.split('\n')[0]); }
}

await new Promise(r => setTimeout(r, 800));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, timezoneId: 'Asia/Seoul', locale: 'ko-KR' });
const page = await ctx.newPage();
page.setDefaultTimeout(5000);
const errors = [];
page.on('pageerror', e => errors.push(e.message));

try {
  await page.goto(URL_);

  await step('처음 접속하면 설정 화면', async () => {
    await page.locator('#setup').waitFor({ state: 'visible' });
  });

  await step('빈 칸으로 다음을 누르면 안내 문구', async () => {
    await page.click('#setup button[type=submit]');
    assert.notEqual((await page.textContent('#setup-error')).trim(), '');
  });

  await page.screenshot({ path: SHOTS + '1-setup.png' });

  await step('직접 80세 입력 → 메인에 카운트다운', async () => {
    await page.fill('input[name=name]', '디보트');
    await page.fill('input[name=birthDate]', '1979-03-15');
    await page.check('input[name=sex][value=M]');
    await page.check('input[name=method][value=manual]');
    await page.fill('input[name=years]', '80');
    await page.click('#setup button[type=submit]');
    await page.locator('#main').waitFor({ state: 'visible' });
    assert.match(await page.textContent('#greeting'), /디보트/);
  });

  await step('카운트다운 초가 줄어든다', async () => {
    const a = await page.getAttribute('#countdown', 'data-ms');
    await page.waitForTimeout(2200);
    const b = await page.getAttribute('#countdown', 'data-ms');
    assert.ok(Number(b) < Number(a), `${a} → ${b}`);
  });

  await step('카운트다운이 화면 밖으로 넘치지 않는다 (세 가지 형식 모두)', async () => {
    for (let i = 0; i < 3; i++) {
      const over = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth || [...document.querySelectorAll('#countdown span')].some(s => s.getBoundingClientRect().right > window.innerWidth));
      assert.equal(over, false, `형식 ${await page.getAttribute('#countdown', 'data-format')}`);
      await page.click('#countdown');
    }
  });

  await step('주 단위 지도·남은 횟수·오늘의 한 문장이 보인다', async () => {
    await page.waitForFunction(() => document.querySelector('#life-grid')?.dataset.done === '1');
    assert.match(await page.getAttribute('#life-grid', 'aria-label'), /지나간 주 [\d,]+.*전체 [\d,]+/);
    assert.match(await page.textContent('#grid-caption'), /^한 칸이 한 주입니다\. 지나간 주 [\d,]+ \/ 전체 [\d,]+ \(\d+(\.\d)?%\)$/);
    assert.match(await page.textContent('#count-line'), /이제 [\d,]+번 남았습니다\.$/);
    const w = await page.$eval('#life-grid', e => e.getBoundingClientRect().right);
    assert.ok(w <= await page.evaluate(() => window.innerWidth), '지도가 화면 밖으로');
    assert.ok(await page.locator('#quote-text .qline').count() >= 2, '명언 줄');
    assert.ok(await page.locator('#quote-text .qline.key').count() >= 1, '핵심 줄');
    assert.equal(await page.$eval('#quote-text .qline.key', e => getComputedStyle(e).color), 'rgb(244, 242, 238)');
    const soft = await page.$$eval('#quote-text .qline:not(.key)', els => els.map(e => getComputedStyle(e).color));
    for (const c of soft) assert.equal(c, 'rgb(167, 177, 200)');
    assert.equal((await page.textContent('.today label')).trim(), '오늘, 무엇을 미루지 않겠습니까?');
    for (const sel of ['.dial', '#ring-lived', '.facts', '#pct']) assert.equal(await page.locator(sel).count(), 0, '없어야 할 것 ' + sel);
    assert.ok((await page.textContent('#quote-text')).length > 3);
    assert.match(await page.getAttribute('#quote-source', 'href'), /^https:\/\//);
  });

  await page.screenshot({ path: SHOTS + '2-main.png', fullPage: true });

  await step('숫자를 누르면 표시 방식이 바뀌고, 새로고침해도 유지', async () => {
    const f0 = await page.getAttribute('#countdown', 'data-format');
    await page.click('#countdown');
    const f1 = await page.getAttribute('#countdown', 'data-format');
    assert.notEqual(f0, f1);
    assert.match(await page.textContent('#countdown'), /년/);
    await page.click('#countdown');
    await page.click('#countdown');
    assert.equal(await page.getAttribute('#countdown', 'data-format'), f0);
    await page.click('#countdown');
    await page.reload();
    await page.locator('#main').waitFor({ state: 'visible' });
    assert.equal(await page.getAttribute('#countdown', 'data-format'), f1);
  });

  await step('오늘의 생각 저장 → 기록 목록', async () => {
    await page.fill('#today-text', '오늘은 아이들과 저녁을 먹는다.');
    await page.click('#today-form button[type=submit]');
    await page.click('#open-journal');
    await page.locator('#journal').waitFor({ state: 'visible' });
    assert.match(await page.textContent('#entries'), /아이들과 저녁/);
    await page.click('#journal [data-go=main]');
  });

  await step('설문으로 기대수명 측정 → 출처와 고정 문구 → 메인 반영', async () => {
    const before = await page.getAttribute('#countdown', 'data-ms');
    await page.click('#open-settings');
    await page.click('#edit-profile');
    await page.check('input[name=method][value=survey]');
    await page.click('#setup button[type=submit]');
    await page.locator('#survey').waitFor({ state: 'visible' });
    for (let i = 0; i < 5; i++) {
      if (await page.locator('#survey input[name=height]').count()) {
        await page.fill('#survey input[name=height]', '175');
        await page.fill('#survey input[name=weight]', '70');
        await page.click('#survey .primary');
      } else {
        await page.locator('#survey .option').first().click();
      }
    }
    await page.locator('#result').waitFor({ state: 'visible' });
    assert.ok(await page.locator('#result a[href^="https://"]').count() >= 1);
    assert.match(await page.textContent('#result'), /통계에 기반한 추정치이며 의학적 진단이 아닙니다\./);
    await page.screenshot({ path: SHOTS + '3-result.png', fullPage: true });
    await page.click('#result-accept');
    await page.locator('#main').waitFor({ state: 'visible' });
    assert.notEqual(await page.getAttribute('#countdown', 'data-ms'), before);
  });

  await step('생활습관 점검: 지난 답이 미리 골라져 있고, 결과에 이전→이번과 습관 효과, 그래프에 점 2개', async () => {
    await page.click('#open-settings');
    await page.click('#start-checkup');
    await page.locator('#survey').waitFor({ state: 'visible' });
    assert.match(await page.textContent('#survey-step'), /최근 3개월/);
    for (let i = 0; i < 5; i++) {
      if (await page.locator('#survey input[name=height]').count()) {
        assert.equal(await page.inputValue('#survey input[name=height]'), '175');
        await page.click('#survey .primary');
      } else {
        const q = await page.textContent('#survey-question');
        assert.equal(await page.locator('#survey .option[aria-pressed=true]').count(), 1, '미리 골라진 답: ' + q);
        if (/운동|활동/.test(q)) await page.locator('#survey .option:not(.unknown)').last().click();
        else await page.locator('#survey .option[aria-pressed=true]').click();
      }
    }
    await page.locator('#result').waitFor({ state: 'visible' });
    const cmp = await page.textContent('#result-compare');
    assert.match(cmp, /세 → .*세/);
    assert.match(cmp, /습관이 바꾼 몫/);
    assert.match(cmp, /운동|활동/);
    await page.screenshot({ path: SHOTS + '4-checkup-result.png', fullPage: true });
    await page.click('#result-accept');
    await page.locator('#main').waitFor({ state: 'visible' });
    assert.match(await page.textContent('#checkup-banner'), /위젯/);
    await page.click('#open-settings');
    assert.equal(await page.locator('#lifespan-chart circle.dot').count(), 2);
    assert.match(await page.textContent('#checkup-next'), /다음 점검/);
    await page.screenshot({ path: SHOTS + '5-settings-chart.png', fullPage: true });
    await page.click('#settings [data-go=main]');
  });

  await step('3개월이 지나면 메인에 점검 안내가 뜬다', async () => {
    const c3 = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Seoul', locale: 'ko-KR', serviceWorkers: 'block' });
    const p3 = await c3.newPage();
    p3.setDefaultTimeout(5000);
    p3.on('pageerror', e => errors.push(e.message));
    const t0 = new Date('2026-12-17T09:00:00+09:00').getTime();
    await p3.clock.install({ time: t0 });
    await p3.goto(URL_);
    await p3.fill('input[name=name]', '디보트');
    await p3.fill('input[name=birthDate]', '1979-03-15');
    await p3.check('input[name=sex][value=M]');
    await p3.check('input[name=method][value=survey]');
    await p3.click('#setup button[type=submit]');
    for (let i = 0; i < 5; i++) {
      if (await p3.locator('#survey input[name=height]').count()) { await p3.fill('#survey input[name=height]', '175'); await p3.fill('#survey input[name=weight]', '70'); await p3.click('#survey .primary'); }
      else await p3.locator('#survey .option').first().click();
    }
    await p3.click('#result-accept');
    await p3.locator('#main').waitFor({ state: 'visible' });
    assert.equal(await p3.isVisible('#checkup-banner'), false, '방금 점검했으면 안내 없음');
    await p3.clock.setSystemTime(t0 + 92 * 86400000);
    await p3.reload();
    await p3.locator('#main').waitFor({ state: 'visible' });
    assert.match(await p3.textContent('#checkup-banner'), /점검할 때/);
    await p3.click('#checkup-banner button');
    await p3.locator('#survey').waitFor({ state: 'visible' });
    await c3.close();
  });

  await step('비행기 모드(오프라인)에서도 메인과 명언', async () => {
    await page.evaluate(() => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('서비스워커 없음')), 5000))]));
    await page.reload();
    await page.waitForTimeout(500);
    await ctx.setOffline(true);
    await page.reload();
    await page.locator('#main').waitFor({ state: 'visible' });
    assert.ok((await page.textContent('#quote-text')).length > 3);
    await ctx.setOffline(false);
  });

  await step('명언 목록을 바꿔 올리면 새 목록이 반영된다', async () => {
    const file = ROOT + 'data/quotes.json';
    const original = readFileSync(file, 'utf8');
    try {
      const list = JSON.parse(original).map((q, i) => ({ ...q, ko: `새 명언 ${i}` }));
      writeFileSync(file, JSON.stringify(list));
      await page.reload();
      await page.locator('#main').waitFor({ state: 'visible' });
      await page.waitForFunction(() => document.querySelector('#quote-text').textContent.startsWith('새 명언'), null, { timeout: 5000 });
    } finally {
      writeFileSync(file, original);
    }
  });

  await step('백업 불러오기는 확인을 거절하면 기존 기록을 지킨다', async () => {
    const before = await page.evaluate(() => localStorage.getItem('mm:journal'));
    await page.click('#open-settings');
    await page.setInputFiles('#import-backup', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'memento-mori', version: 1, profile: null, journal: [], settings: {} })) });
    await page.locator('#confirm-dialog').waitFor({ state: 'visible' });   // 5. 앱 디자인의 확인 창
    await page.click('#confirm-cancel');
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => localStorage.getItem('mm:journal')), before);
    assert.match(await page.textContent('#settings-status'), /취소/);
    await page.click('#settings [data-go=main]');
  });

  await step('글꼴은 Pretendard 하나로, 인터넷 없이도 불러온다', async () => {
    for (const sel of ['body', '.title', '.quote p', '#countdown']) {
      const fam = await page.$eval(sel, e => getComputedStyle(e).fontFamily).catch(() => null);
      if (fam !== null) assert.match(fam, /^"?Pretendard/, sel + ': ' + fam);
    }
    const loaded = await page.evaluate(async () => { await document.fonts.ready; await Promise.all(['200', '300', '400', '600'].map(w => document.fonts.load(w + ' 16px Pretendard', '가'))); return ['200', '300', '400', '600'].map(w => document.fonts.check(w + ' 16px Pretendard', '가')); });
    assert.deepEqual(loaded, [true, true, true, true]);
    const files = await page.evaluate(async () => (await caches.keys()).length ? (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).map(r => r.url)))).flat().filter(u => u.includes('fonts/')).length : 0);
    assert.equal(files, 4, '오프라인용 글꼴 캐시');
  });

  await step('자정이 지나면 오늘의 생각 칸이 새 날로 비워진다', async () => {
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Seoul', locale: 'ko-KR', serviceWorkers: 'block' });
    const p2 = await c2.newPage();
    p2.setDefaultTimeout(5000);
    p2.on('pageerror', e => errors.push(e.message));
    await p2.clock.install({ time: new Date('2026-12-16T23:59:50+09:00') });
    await p2.goto(URL_);
    await p2.fill('input[name=name]', '디보트');
    await p2.fill('input[name=birthDate]', '1979-03-15');
    await p2.check('input[name=sex][value=M]');
    await p2.check('input[name=method][value=manual]');
    await p2.fill('input[name=years]', '80');
    await p2.click('#setup button[type=submit]');
    await p2.locator('#main').waitFor({ state: 'visible' });
    await p2.fill('#today-text', '어제의 생각');
    await p2.click('#today-form button[type=submit]');
    await p2.locator('#today-text').blur();
    await p2.clock.runFor(20000);
    assert.equal(await p2.inputValue('#today-text'), '');
    await c2.close();
  });

  await step('디자인 보완 12개', async () => {
    const c4 = await browser.newContext({ viewport: { width: 360, height: 740 }, timezoneId: 'Asia/Seoul', locale: 'ko-KR', serviceWorkers: 'block' });
    const p4 = await c4.newPage();
    p4.setDefaultTimeout(5000);
    p4.on('pageerror', e => errors.push(e.message));
    await p4.goto(URL_);
    // 10. 첫 설정 문구와 안내 글 줄바꿈
    assert.doesNotMatch(await p4.textContent('#setup .lead'), /세 가지/, '10. 입력칸 수와 안 맞는 문구');
    assert.equal(await p4.$eval('#setup .field .hint', e => getComputedStyle(e).display), 'block', '10. 안내 글은 제목 아래 줄');
    await p4.fill('input[name=name]', '디보트');
    await p4.fill('input[name=birthDate]', '1979-11-24');
    await p4.check('input[name=sex][value=M]');
    await p4.click('#setup button[type=submit]');
    await p4.locator('#survey').waitFor({ state: 'visible' });
    const back = await p4.$eval('#survey-back', e => e.getBoundingClientRect().height);
    assert.ok(back >= 44, '5. 이전 질문 높이 ' + back);
    for (let i = 0; i < 5; i++) {
      if (await p4.locator('#survey input[name=height]').count()) { await p4.fill('#survey input[name=height]', '175'); await p4.fill('#survey input[name=weight]', '72'); await p4.click('#survey .primary'); }
      else await p4.locator('#survey .option').nth(1).click();
    }
    await p4.locator('#result').waitFor({ state: 'visible' });
    // 4. 출처는 한 번, "평균 대비" 설명
    assert.equal(await p4.locator('#result a[href^="https://"]').count(), 1, '4. 같은 출처 반복');
    assert.match(await p4.textContent('#result .breakdown caption'), /평균/, '4. 평균 대비 설명');
    await p4.click('#result-accept');
    await p4.locator('#main').waitFor({ state: 'visible' });
    // 1. 주인공은 원 안의 카운트다운 하나 (화면 전환 0.22초가 끝난 뒤 잰다)
    await p4.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'));
    const box = await p4.evaluate(() => ({ l: 0, r: window.innerWidth, t: -1e9, b: 1e9 }));
    for (const f of ['dhms', 'ymdhms', 'sec']) {
      await p4.click(`.formats [data-format=${f}]`);
      assert.equal(await p4.getAttribute('#countdown', 'data-format'), f, '7. 형식 버튼');
      assert.equal(await p4.getAttribute(`.formats [data-format=${f}]`, 'aria-pressed'), 'true', '7. 고른 형식 표시');
      const out = await p4.$$eval('#countdown .num, #countdown .unit', (els, b) => els.filter(e => { const r = e.getBoundingClientRect(); return r.left < b.l || r.right > b.r || r.top < b.t || r.bottom > b.b; }).length, box);
      assert.equal(out, 0, '1. 화면 밖으로 나간 숫자 (' + f + ')');
    }
    const big = await p4.$eval('#countdown .num', e => parseFloat(getComputedStyle(e).fontSize));
    const cap = await p4.$eval('#grid-caption', e => parseFloat(getComputedStyle(e).fontSize));
    assert.ok(big > cap * 2, `1. 카운트다운(${big}px)이 설명(${cap}px)보다 확실히 커야`);
    // 2. 중복 제거: 인사말에 "남은 시간" 없음, 남은 날 칸 대신 나이·기대수명
    assert.doesNotMatch(await p4.textContent('#greeting'), /남은 시간/, '2. 인사말 중복');
    assert.equal(await p4.locator('#days-left').count(), 0, '2. 남은 날 중복 칸');
    assert.equal(await p4.locator('.facts').count(), 0, '나이·기대수명 칸은 지도로 대체');
    // 5. 누르는 곳 44px 이상
    for (const sel of ['#open-settings', '#open-journal', '.formats button']) {
      const h = await p4.$eval(sel, e => e.getBoundingClientRect().height);
      assert.ok(h >= 44, `5. ${sel} 높이 ${h}`);
    }
    // 6. 설명 글씨 14px 이상
    for (const sel of ['#grid-caption', '#count-line', '.quote footer', '.today label', '.countdown .label']) {
      const fs = await p4.$eval(sel, e => parseFloat(getComputedStyle(e).fontSize));
      assert.ok(fs >= 14, `6. ${sel} ${fs}px`);
    }
    // 11. 앱 버튼은 밑줄 없음
    for (const sel of ['#open-settings', '#open-journal']) assert.match(await p4.$eval(sel, e => getComputedStyle(e).textDecorationLine), /none/, '11. ' + sel);
    // 8. 작은 폰에서도 오늘의 생각 제목이 첫 화면 가까이 (스크롤 한 번 이내)
    const todayTop = await p4.$eval('#today-form', e => e.getBoundingClientRect().top);
    assert.ok(todayTop < 740 * 1.6, '8. 오늘의 생각 위치 ' + todayTop);
    // 3. 날짜 마침표 중복 / 9. 점 하나면 그래프 대신 안내
    await p4.click('#open-settings');
    assert.doesNotMatch(await p4.textContent('#settings'), /\.\./, '3. 마침표 두 번');
    assert.equal(await p4.isVisible('#lifespan-chart'), false, '9. 점 하나 그래프');
    assert.match(await p4.textContent('#checkup-next'), /한 번 더/, '9. 안내 문구');
    const bh = await p4.$eval('#settings [data-go=main]', e => e.getBoundingClientRect().height);
    assert.ok(bh >= 44, '5. 돌아가기 높이 ' + bh);
    // 12. 생활습관 점검에서 지난 답은 흰 바탕
    await p4.click('#start-checkup');
    const bg = await p4.$eval('#survey .option[aria-pressed=true]', e => getComputedStyle(e).backgroundColor);
    assert.equal(bg, 'rgb(255, 182, 96)', '12. 고른 답 표시 (새벽빛)');
    await c4.close();
  });

  await step('apple-design 보완 7개와 새벽 색', async () => {
    const c5 = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Seoul', locale: 'ko-KR', serviceWorkers: 'block' });
    const p5 = await c5.newPage();
    p5.setDefaultTimeout(5000);
    p5.on('pageerror', e => errors.push(e.message));
    await p5.goto(URL_);
    await p5.fill('input[name=name]', '디보트');
    await p5.fill('input[name=birthDate]', '1979-11-24');
    await p5.check('input[name=sex][value=M]');
    await p5.check('input[name=method][value=manual]');
    await p5.click('#setup button[type=submit]');
    await p5.locator('#main').waitFor({ state: 'visible' });
    // 색: 새벽 남색 바탕, 남은 삶은 새벽빛, 지나간 삶은 재색
    assert.equal(await p5.$eval('body', e => getComputedStyle(e).backgroundColor), 'rgb(27, 38, 66)', '바탕색');
    await p5.waitForFunction(() => document.querySelector('#life-grid')?.dataset.done === '1');
    const px = await p5.evaluate(() => {
      const c = document.querySelector('#life-grid'), x = c.getContext('2d'), r = devicePixelRatio, cell = +c.dataset.cell, gap = +c.dataset.gap, total = +c.dataset.total;
      const at = i => { const col = i % 52, row = Math.floor(i / 52); return [...x.getImageData(Math.round((col * (cell + gap) + cell / 2) * r), Math.round((row * (cell + gap) + cell / 2) * r), 1, 1).data].slice(0, 3); };
      return { lived: at(0), left: at(total - 1), now: at(+c.dataset.current) };
    });
    assert.deepEqual(px.left, [255, 182, 96], '남은 주 = 새벽빛');
    assert.ok(px.lived[0] < 90 && px.lived[2] > px.lived[0], '지나간 주 = 재색 ' + px.lived);
    assert.deepEqual(px.now, [255, 255, 255], '이번 주 = 흰 칸');
    assert.equal(await p5.$eval('#today-form .primary', e => getComputedStyle(e).backgroundColor), 'rgb(255, 182, 96)', '주 버튼');
    // 1. 폰 뒤로가기는 이전 화면으로
    await p5.click('#open-settings');
    await p5.locator('#settings').waitFor({ state: 'visible' });
    assert.ok((await p5.$eval('#settings', e => getComputedStyle(e).animationName)).includes('enter'), '3. 들어오는 전환');
    await p5.click('#start-checkup');
    await p5.locator('#survey').waitFor({ state: 'visible' });
    await p5.goBack();
    await p5.locator('#settings').waitFor({ state: 'visible' });
    await p5.goBack();
    await p5.locator('#main').waitFor({ state: 'visible' });
    assert.ok((await p5.$eval('#main', e => getComputedStyle(e).animationName)).includes('back'), '3. 돌아오는 방향');
    await p5.click('#open-journal');
    await p5.locator('#journal').waitFor({ state: 'visible' });
    await p5.goBack();
    await p5.locator('#main').waitFor({ state: 'visible' });
    // 화면 안 "돌아가기" 뒤에도 이동 기록이 쌓이지 않는다
    await p5.click('#open-settings');
    await p5.click('#settings [data-go=main]');
    await p5.locator('#main').waitFor({ state: 'visible' });
    assert.equal(await p5.evaluate(() => window.history.state?.d ?? 0), 0, '1. 메인은 맨 처음 자리');
    // 2. 누르는 순간 반응
    const fmt = p5.locator('.formats button').nth(1);
    const b = await fmt.boundingBox();
    await p5.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await p5.mouse.down();
    await p5.waitForTimeout(150);
    const pressed = await fmt.evaluate(e => getComputedStyle(e).transform);
    await p5.mouse.up();
    assert.notEqual(pressed, 'none', '2. 눌림 효과');
    // 4. 저장하면 버튼이 저장됨으로
    await p5.fill('#today-text', '테스트');
    await p5.click('#today-form button[type=submit]');
    assert.match(await p5.textContent('#today-form button[type=submit]'), /저장됨/, '4. 저장 표시');
    // 6. 작은 글씨 자간
    assert.ok(parseFloat(await p5.$eval('#grid-caption', e => getComputedStyle(e).letterSpacing)) > 0, '6. 작은 글씨 자간');
    // 7. 고대비 설정
    const normal = await p5.$eval('.formats', e => getComputedStyle(e).borderTopColor);
    await p5.emulateMedia({ contrast: 'more' });
    assert.notEqual(await p5.$eval('.formats', e => getComputedStyle(e).borderTopColor), normal, '7. 고대비 선');
    // 3. 움직임 줄이기에서는 미끄러지지 않고 나타나기만
    await p5.emulateMedia({ contrast: 'no-preference', reducedMotion: 'reduce' });
    await p5.click('#open-settings');
    assert.equal(await p5.$eval('#settings', e => getComputedStyle(e).animationName), 'fade-in', '3. 움직임 줄이기');
    await c5.close();
  });

  await step('지도 차오름은 하루 첫 화면에서만, 지난 사람은 덤 문장', async () => {
    const c6 = await browser.newContext({ viewport: { width: 360, height: 740 } });
    const p6 = await c6.newPage();
    p6.on('pageerror', e => errors.push(e.message));
    await p6.goto(URL_);
    await p6.fill('input[name=name]', '디보트');
    await p6.fill('input[name=birthDate]', '1979-11-24');
    await p6.check('input[name=sex][value=M]');
    await p6.check('input[name=method][value=manual]');
    await p6.click('#setup button[type=submit]');
    await p6.locator('#main').waitFor({ state: 'visible' });
    assert.equal(await p6.evaluate(() => document.documentElement.dataset.gridAnim), 'play', '첫 화면은 차오름');
    await p6.reload();
    await p6.locator('#main').waitFor({ state: 'visible' });
    assert.equal(await p6.evaluate(() => document.documentElement.dataset.gridAnim), 'skip', '같은 날 다시 열면 바로');
    // 백그라운드에 있던 앱을 다음 날 다시 열면(날짜가 바뀐 tick) 그날 첫 차오름이 나온다
    await p6.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('mm:settings') || '{}'); s.gridAnimDay = '2000-01-01'; localStorage.setItem('mm:settings', JSON.stringify(s));
      document.querySelector('#countdown').dataset.day = '2000-01-01';
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert.equal(await p6.evaluate(() => document.documentElement.dataset.gridAnim), 'play', '다음 날 다시 열면 차오름');
    const over = await p6.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(over, false, '작은 폰 가로 넘침');
    await p6.evaluate(() => { const p = JSON.parse(localStorage.getItem('mm:profile')); p.endDateISO = '2001-01-01T00:00:00.000Z'; localStorage.setItem('mm:profile', JSON.stringify(p)); });
    await p6.reload();
    await p6.locator('#main').waitFor({ state: 'visible' });
    assert.equal((await p6.textContent('#count-line')).trim(), '오늘도 덤으로 받은 하루입니다.');
    await c6.close();
  });

  await step('페이지 오류 없음', async () => {
    assert.deepEqual(errors, []);
  });
} finally {
  await browser.close();
  server.kill();
}

const failed = results.filter(r => r[0] === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
