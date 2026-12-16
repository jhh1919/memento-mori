const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY } });
  const ctx = await b.newContext({ ignoreHTTPSErrors: true });
  const p = await ctx.newPage();
  await p.goto('https://kosis.kr/statHtml/statHtml.do?orgId=101&tblId=DT_1B42&conn_path=I2', { timeout: 90000 });
  await p.waitForTimeout(30000); console.log(p.frames().map(f=>f.url()).join('\n'));
  const f = p.frames().find(f => f.url().includes('statHtmlContent')); if(!f){console.log('NOFRAME');process.exit(3);}
  const rows = await f.evaluate(() => {
    const t = document.querySelector('#mainTable');
    return t ? [...t.querySelectorAll('tr')].map(tr => [...tr.querySelectorAll('th,td')].map(c => c.innerText.trim())) : null;
  });
  fs.writeFileSync('dt1b42.json', JSON.stringify(rows));
  console.log(rows ? rows.length : 'no table');
  console.log(JSON.stringify(rows && rows.slice(0, 4)));
  console.log(JSON.stringify(rows && rows.slice(-3)));
  await b.close();
})();
