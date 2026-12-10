/* ============================================================
   제출 확인 — 학생 화면이 «선생님께 전송됨 ✓» 를 사실대로 말하는가 (선생님 2026-10-24)
   ------------------------------------------------------------
   «설문 결과가 나에게 전송이 안 됐어» — 실제로는 넘어와 있었다. 예전 보내기는 답을 안 읽는
   no-cors 라 학생도 선생님도 확인할 길이 없었다. 이제 서버 답을 읽는다.
     · 서버가 {ok:true, id, shortUrl} 로 답하면 «✓ 선생님께 전송됨» + 리포트 링크
     · 서버가 실패하거나 닿지 않으면 «⚠ 전송을 확인하지 못했어요» + 백업 코드를 펼친다
     · 어느 쪽이든 저절로는 한 번만 보낸다
   2026-12-10 (kmchc-4 · kmchc-9) 더한 것:
     · 화면이 ID 를 지어 함께 보낸다 → 실패 화면의 «다시 보내기» 는 **같은 ID · 같은 내용**으로 보낸다
       (서버는 같은 ID 의 같은 응답이면 새 줄을 안 만든다 — tests/read-api.js 가 서버 쪽을 본다)
     · 다음에 화면을 열면, 이 기기에서 못 보낸 제출을 첫 화면에서 알리고 다시 보낸다
     · 학생 화면은 학부모용 칸(진학 트랙 · 응답 신뢰도 · 상담 문답 · 방법론)을 숨긴다
     · 관리자 화면도 서버 답을 읽는다 — 저장을 확인한 뒤에만 «저장됨» 과 ?id= 링크, 아니면 ?d= 링크
   학생은 가상이다. 앱스크립트는 진짜로 부르지 않는다 — 가짜 답을 준다.

   실행:  PLAYWRIGHT_MODULE=… CHROMIUM_PATH=… node tests/send.js
   ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');

const PLAYWRIGHT = process.env.PLAYWRIGHT_MODULE || 'playwright';
const CHROMIUM = process.env.CHROMIUM_PATH || undefined;
const ROOT = path.join(__dirname, '..');
let chromium;
try { ({ chromium } = require(PLAYWRIGHT)); }
catch (e) { if (process.env.REQUIRE_BROWSER) { console.log('실패: playwright 를 찾지 못했다'); process.exit(1); } console.log('건너뜀: playwright 없음'); process.exit(0); }

let fail = 0;
const chk = (n, ok, extra) => { console.log((ok ? '  PASS  ' : '  FAIL  ') + n + (extra ? '  ' + extra : '')); if (!ok) fail++; };

function fakeAnswers() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'items_LIVE.json'), 'utf8'));
  const items = Array.isArray(raw) ? raw : (raw.items || []);
  let seed = 11; const rnd = n => { seed = (seed * 9301 + 49297) % 233280; return Math.floor(seed / 233280 * n); };
  const A = {};
  items.forEach(it => {
    const k = it.kind || (it.block === 'B' ? 'forced16' : it.block === 'C' ? 'misconception' : '');
    if (k === 'mostleast') { const m = rnd(3); A[it.id] = { most: m, least: (m + 1) % 3 }; }
    else if (k === 'misconception') A[it.id] = { t1: rnd((it.t1 || [0, 1]).length || 2), t2: rnd(2), conf: 1 + rnd(4) };
    else if (k === 'overclaim') A[it.id] = [];
    else if (k === 'forced16') A[it.id] = rnd(2);
    else if (k === 'scenario') A[it.id] = rnd((it.opts || [0, 1]).length || 2);
    else if (k === 'attention') A[it.id] = it.answer || 3;
    else A[it.id] = 1 + rnd(5);
  });
  return A;
}
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };

(async () => {
  const srv = http.createServer((q, s) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
  });
  await new Promise(r => srv.listen(0, r));
  const BASE = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch(CHROMIUM ? { executablePath: CHROMIUM } : {});
  const A = fakeAnswers();

  async function run(mode, keep) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const posts = [];
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
      const req = r.request(), u = req.url();
      if (/script\.google\.com\/macros/.test(u) && req.method() === 'POST') {
        posts.push(req.postData() || '');
        if (mode === 'down-then-ok' && posts.length > 1) mode = 'ok';
        if (mode === 'ok') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
          body: JSON.stringify({ ok: true, id: 'r0000test0000', shortUrl: 'https://chemistreal.github.io/KMChC/report.html?id=r0000test0000' }) });
        if (mode === 'err') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: false, error: 'x' }) });
        return r.abort();
      }
      return r.abort();
    });
    await page.goto(BASE + 'index.html');
    const A2 = Object.assign({}, A), lastId = Object.keys(A2).filter(k => typeof A2[k] === 'number')[0]; delete A2[lastId];
    await page.evaluate(a => { localStorage.setItem('kmchc_v2_progress', JSON.stringify({ meta: { name: '가상', grade: '중2' }, answers: a, elapsedMs: 900000, ts: Date.now() })); }, A2);
    await page.reload();
    await page.click('.resume .btn');
    await page.click('.opt[data-qid="' + lastId + '"]');
    await page.waitForSelector('#submitBtn:not([disabled])', { timeout: 15000 });
    await page.click('#submitBtn');
    await page.waitForFunction(() => { const b = document.getElementById('sendStatus'); return b && b.getAttribute('data-st') !== 'sending'; }, null, { timeout: 30000 });
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => { const b = document.getElementById('sendStatus'), bk = document.getElementById('backupStrip');
      return { st: b.getAttribute('data-st'), t: b.innerText, link: (b.querySelector('a') || {}).href || '', bkOpen: !!(bk && bk.open) }; });
    if (keep) return { r, posts, page };
    await page.close();
    return { r, posts };
  }

  const ok = await run('ok');
  chk('서버가 받으면 «✓ 선생님께 전송됨»', ok.r.st === 'ok' && /선생님께 전송됨/.test(ok.r.t), ok.r.st);
  chk('받으면 리포트 링크가 선다', /report\.html\?id=r0000test0000/.test(ok.r.link), ok.r.link);
  chk('한 번만 보낸다 · 이름·응답 원본이 실린다', ok.posts.length === 1 && /"name":"가상"/.test(ok.posts[0]) && /"answers":"eyJ/.test(ok.posts[0]), ok.posts.length + '번');
  const err = await run('err');
  chk('서버가 ok:false 면 «확인하지 못했어요» + 백업 코드를 펼친다', err.r.st === 'fail' && /확인하지 못했어요/.test(err.r.t) && err.r.bkOpen, JSON.stringify(err.r).slice(0, 120));
  const down = await run('down');
  chk('서버에 닿지 않아도 같다 · 저절로는 다시 보내지 않는다', down.r.st === 'fail' && down.r.bkOpen && down.posts.length === 1, down.posts.length + '번');

  /* ── ID 는 화면이 짓는다 · 다시 보내기는 같은 ID · 같은 내용 ── */
  {
    const b = JSON.parse(ok.posts[0]);
    chk('화면이 지은 ID 가 실린다(r + 영숫자)', /^r[0-9a-z]{8,24}$/.test(b.id || ''), b.id);
    chk('경로 · 문항판이 실린다', b.route === 'online' && /^i[0-9a-f]{8}$/.test(b.items_ver || ''), b.route + ' ' + b.items_ver);
    const x = await run('down-then-ok', true);
    chk('실패 화면에 «다시 보내기» 가 있다', await x.page.$('#resendBtn') !== null);
    await x.page.click('#resendBtn');
    await x.page.waitForFunction(() => { const b = document.getElementById('sendStatus'); return b && b.getAttribute('data-st') === 'ok'; }, null, { timeout: 15000 }).catch(() => {});
    const st2 = await x.page.evaluate(() => document.getElementById('sendStatus').getAttribute('data-st'));
    chk('다시 보내면 같은 ID · 같은 내용으로 간다', x.posts.length === 2 && x.posts[0] === x.posts[1], x.posts.length + '번');
    chk('다시 보내서 받으면 «✓ 선생님께 전송됨»', st2 === 'ok', st2);
    /* 학생 화면 — 학부모용 칸을 숨긴다 */
    const view = await x.page.evaluate(() => {
      const rep = document.getElementById('report');
      const secs = Array.from(rep.querySelectorAll('section.card'));
      const shown = secs.filter(s => s.offsetParent !== null).map(s => (s.querySelector('h3') || {}).textContent || '');
      return { cls: rep.className, n: secs.length, shown, note: !!rep.querySelector('.stu-note') };
    });
    chk('학생 화면은 rv-student 다', view.cls === 'rv-student', view.cls);
    chk('학부모용 넷(진학 트랙 · 응답 신뢰도 · 상담 문답 · 방법론)은 학생에게 안 보인다',
        !view.shown.some(t => /진학 트랙|응답 신뢰도|학부모 상담|방법론/.test(t)) && view.shown.length === view.n - 4, view.shown.length + '/' + view.n);
    chk('«자세한 리포트는 선생님이 부모님께» 안내가 있다', view.note);
    await x.page.close();
  }

  /* ── 못 보낸 제출은 다음에 열 때 첫 화면에서 다시 보낸다 ── */
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const posts = [];
    let up = false;
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
      const req = r.request();
      if (/script\.google\.com\/macros/.test(req.url()) && req.method() === 'POST') {
        posts.push(req.postData() || '');
        if (!up) return r.abort();
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: true, id: 'rx', dup: true }) });
      }
      return r.abort();
    });
    await page.goto(BASE + 'index.html');
    const A2 = Object.assign({}, A), lastId = Object.keys(A2).filter(k => typeof A2[k] === 'number')[0]; delete A2[lastId];
    await page.evaluate(a => { localStorage.setItem('kmchc_v2_progress', JSON.stringify({ meta: { name: '가상', grade: '중2' }, answers: a, elapsedMs: 900000, ts: Date.now() })); }, A2);
    await page.reload();
    const resumeT = await page.evaluate(() => (document.querySelector('.resume-t') || {}).textContent || '');
    chk('이어 하기 안내가 누구 것인지 말한다', /가상\(중2\) 학생이/.test(resumeT), resumeT.slice(0, 40));
    await page.click('.resume .btn');
    await page.click('.opt[data-qid="' + lastId + '"]');
    await page.waitForSelector('#submitBtn:not([disabled])', { timeout: 15000 });
    await page.click('#submitBtn');
    await page.waitForFunction(() => { const b = document.getElementById('sendStatus'); return b && b.getAttribute('data-st') === 'fail'; }, null, { timeout: 30000 });
    up = true;
    await page.goto(BASE + 'index.html');
    const btn = await page.$('#unsentBox button[data-rid]');
    chk('다음에 열면 «보내지 못한 진단» 을 알린다', !!btn);
    if (btn) {
      await btn.click();
      await page.waitForFunction(() => /전송됨/.test((document.querySelector('#unsentBox button[data-rid]') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
      const t = await page.evaluate(() => document.querySelector('#unsentBox button[data-rid]').textContent);
      chk('거기서 다시 보내면 같은 내용이 가고 «✓ 전송됨»', posts.length === 2 && posts[0] === posts[1] && /전송됨/.test(t), posts.length + '번 · ' + t);
      await page.goto(BASE + 'index.html');
      chk('보낸 뒤에는 다시 안 띄운다', !(await page.$('#unsentBox')));
    }
    /* 공용 기기: 하루 지난 이어 하기는 버린다 */
    await page.evaluate(a => { localStorage.setItem('kmchc_v2_progress', JSON.stringify({ meta: { name: '가상', grade: '중2' }, answers: a, elapsedMs: 9000, ts: Date.now() - 25 * 3600 * 1000 })); }, A2);
    await page.reload();
    chk('24시간 지난 이어 하기는 안 띄운다', !(await page.$('.resume .btn:not([data-rid])')) || !/진행하던/.test(await page.evaluate(() => (document.querySelector('.resume-t') || {}).textContent || '')));
    chk('첫 화면에 관리자 링크가 없다', !(await page.$('#introScreen a[href*="관리자"]')));
    const heads = await page.evaluate(() => { document.getElementById('nameIn').value = '가상'; document.getElementById('nameIn').dispatchEvent(new Event('input')); document.querySelector('.gbtn').click(); document.getElementById('startBtn').click(); return Array.from(document.querySelectorAll('#test .blk-head')).map(x => x.textContent.slice(0, 12)); });
    chk('설문에 블록 머리말이 넷 있다(개념 문항은 «정답이 있어요»)', heads.length === 4 && heads.some(h => /개념 문항/.test(h)), heads.join(' | '));
    await page.close();
  }

  /* ── 관리자 화면 — 저장을 확인한 뒤에만 «저장됨» 과 ?id= 링크 ── */
  async function admin(mode) {
    const page = await browser.newPage({ viewport: { width: 1024, height: 900 } });
    const posts = [];
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
      const req = r.request();
      if (/script\.google\.com\/macros/.test(req.url()) && req.method() === 'POST') {
        posts.push(req.postData() || '');
        if (mode === 'ok') {
          const id = JSON.parse(req.postData()).id;
          return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: true, id: id, shortUrl: 'https://x/report.html?id=' + id }) });
        }
        return r.abort();
      }
      return r.abort();
    });
    await page.goto(BASE + encodeURIComponent('관리자.html'));
    await page.fill('#an', '가상');
    await page.click('#sample');
    await page.click('#go');
    await page.waitForFunction(() => !/저장하는 중/.test((document.getElementById('status') || {}).textContent || ''), null, { timeout: 30000 });
    const r = await page.evaluate(() => ({ st: document.getElementById('status').textContent, link: (document.getElementById('shareUrl') || {}).value || '', resend: !!document.getElementById('resendBtn') }));
    await page.close();
    return { r, posts };
  }
  const ad = await admin('down');
  chk('관리자: 저장이 안 되면 «전송했습니다» 라고 하지 않는다', !/전송했습니다|저장됨/.test(ad.r.st) && /확인하지 못했습니다/.test(ad.r.st), ad.r.st.slice(0, 50));
  chk('관리자: 그때 링크는 응답을 품은 ?d= 링크(열린다)', /report\.html\?d=/.test(ad.r.link) && !/\?id=/.test(ad.r.link), ad.r.link.slice(0, 60));
  chk('관리자: 그때 «다시 보내기» 가 있다', ad.r.resend);
  const ao = await admin('ok');
  chk('관리자: 서버가 받으면 «저장됨 ✓»', /저장됨/.test(ao.r.st), ao.r.st.slice(0, 50));
  chk('관리자: 그때 링크는 짧은 ?id= 링크 · 이름은 # 뒤', /report\.html\?id=r[0-9a-z]+#n=/.test(ao.r.link), ao.r.link.replace(/^.*report/, 'report').slice(0, 60));
  chk('관리자: 종이 입력은 경로 omr 로 보낸다', JSON.parse(ao.posts[0]).route === 'omr');

  await browser.close(); srv.close();
  console.log(fail ? `\n실패 ${fail}건` : '\n학생 화면이 전송 결과를 사실대로 말한다.');
  process.exit(fail ? 1 : 0);
})();
