/* ============================================================
   명단 읽기 창구 · 서버 창구 검사 (순수 node — 앱스크립트 흉내)
   ------------------------------------------------------------
   통합 셸(exam/hub.html)이 세 앱의 명단을 한 화면에 합쳐 보여 준다. 그런데
   여기만 읽을 창구가 없어서, KMChC 를 본 학생은 셸에 **아예 안 나왔다** —
   같은 학생인데 파이널·DT 에서만 보이니 '이 학생의 전 과목 기록' 이 반쪽이었다.

   ?action=names 로 명단을 준다. 여기서 지키는 것:
   - 창구가 doGet 에 실제로 걸려 있다(함수만 있고 안 걸면 없는 것과 같다)
   - 응답 원본을 내보내지 않는다. 셸에 필요한 것은 누가 언제 봤나뿐이다
   - 이름이 없는 줄은 빼고 준다(셸이 붙일 데가 없다)
   - 헤더 이름이 바뀌어도 견디게 후보를 여럿 본다(headerIndex_)
   - 읽기만 한다 — 이 창구가 시트를 고치면 안 된다

   실행:  node tests/read-api.js
   ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const GS = fs.readFileSync(path.join(ROOT, 'AppsScript_GitHub빠른조회_정리본.gs'), 'utf8');

let fail = 0;
const chk = (n, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log((ok ? '  PASS  ' : '  FAIL  ') + n +
    (ok ? '' : `  → ${JSON.stringify(got)} (기대 ${JSON.stringify(want)})`));
  if (!ok) fail++;
};
function cut(name) {
  const at = GS.search(new RegExp(`^function ${name}\\(`, 'm'));
  if (at < 0) throw new Error(`${name} 을 못 찾았다`);
  let d = 0;
  for (let j = GS.indexOf('{', at); j < GS.length; j++) {
    if (GS[j] === '{') d++;
    else if (GS[j] === '}') { d--; if (!d) return GS.slice(at, j + 1); }
  }
  throw new Error(`${name} 의 끝을 못 찾았다`);
}

console.log('── 창구가 실제로 걸려 있다 ──');
{
  chk('doGet 이 names 를 받는다(열쇠 스위치를 거쳐)',
      /if \(p\.action === "names"\) \{[\s\S]{0,200}?if \(!_adminOk_\(p\)\)[\s\S]{0,200}?return rosterOut_\(p\);/.test(GS), true);
  chk('리포트 조회는 그대로', /if \(p\.action === "get"\)/.test(GS), true);
  const fn = cut('rosterOut_');
  /* 응답 원본까지 실어 보내면 주소만 길어지고, 셸이 가질 이유가 없는 것을
     갖게 된다. 셸에 필요한 것은 누가 언제 봤고 리포트가 어디 있나뿐이다. */
  chk('응답 원본을 내보내지 않는다', /응답원본|answers/.test(fn), false);
  chk('시트를 고치지 않는다', /setValue|appendRow|getRange\([^)]*\)\.set/.test(fn), false);
  chk('헤더 이름 후보를 여럿 본다', /headerIndex_\(headers, \["이름", "name"\]\)/.test(fn), true);
  chk('JSONP 로 답한다', /jsonpOut_\(\{ ok: true, students: out/.test(fn), true);
  chk('실패도 JSONP 로 답한다', /jsonpOut_\(\{ ok: false, error/.test(fn), true);
}

console.log('\n── 시트를 읽어 명단을 만든다 ──');
{
  /* 앱스크립트를 그대로 못 돌리니 시트만 흉내 낸다. 실제 헤더 이름을 쓴다 —
     열 이름이 바뀌면 여기서 걸린다. */
  const HEAD = ['ID', '짧은리포트주소', '시각', '이름', '학년', '구분', '응답원본'];
  const ROWS = [
    ['r1', 'https://x/report.html?id=r1', new Date(2026, 2, 1), '테스트갑', '2', '중등', '1,2,3'],
    ['r2', 'https://x/report.html?id=r2', new Date(2026, 2, 2), '  가나중 ', '3', '중등', '4,5,6'],
    ['r3', '', '', '', '', '', '7,8,9'],                    // 이름이 없다 — 빼야 한다
  ];
  const sheet = {
    getLastRow: () => ROWS.length + 1,
    getLastColumn: () => HEAD.length,
    getRange: (r, c, nr, nc) => ({
      getValues: () => (r === 1 ? [HEAD] : ROWS.slice(r - 2, r - 2 + nr).map(x => x.slice(c - 1, c - 1 + nc))),
    }),
  };
  let out = null;
  const ctx = {
    console, Date,
    SHEET_NAME: '결과',
    ss_: () => ({ getSheetByName: n => (n === '결과' ? sheet : null) }),
    jsonpOut_: (obj) => { out = obj; return obj; },
  };
  vm.createContext(ctx);
  vm.runInContext([cut('headerIndex_'), cut('rosterOut_')].join('\n'), ctx);

  ctx.rosterOut_({ callback: 'cb' });
  chk('응답이 정상', out.ok, true);
  chk('이름 없는 줄은 뺀다', out.n, 2);
  chk('이름 앞뒤 공백을 턴다', out.students.map(s => s.name), ['테스트갑', '가나중']);
  chk('학년을 준다', out.students.map(s => s.grade), ['2', '3']);
  chk('리포트 주소를 준다', out.students[0].link, 'https://x/report.html?id=r1');
  chk('아이디를 준다', out.students[0].id, 'r1');
  chk('시각을 숫자로 준다', out.students[0].ts, new Date(2026, 2, 1).getTime());
  chk('시각이 없으면 0', out.students.every(s => typeof s.ts === 'number'), true);
  // 셸에 응답을 흘리면 안 된다
  chk('응답 원본이 안 실린다 (진단 한 줄은 실린다)',
      Object.keys(out.students[0]).sort(),
      ['chg', 'concept', 'cons', 'grade', 'id', 'kind', 'link', 'misc', 'name', 'part', 'route', 'ts', 'type', 'validity']);

  // 탭이 아직 없을 수도 있다(첫 제출 전). 그때도 죽지 않아야 한다.
  ctx.ss_ = () => ({ getSheetByName: () => null });
  ctx.rosterOut_({ callback: 'cb' });
  chk('탭이 없어도 안 죽는다', [out.ok, out.n], [true, 0]);

  // 시트를 못 읽는 상황에서도 셸이 기다리다 멈추면 안 된다
  ctx.ss_ = () => { throw new Error('권한 없음'); };
  ctx.rosterOut_({ callback: 'cb' });
  chk('읽기가 엎어져도 답은 한다', out.ok, false);
  chk('왜 안 됐는지 말한다', /권한 없음/.test(out.error), true);
}

/* ════════════════════════════════════════════════════════════════════
   서버 전체를 흉내 낸 시트·GitHub 위에서 돌린다 (2026-12-10)
   ────────────────────────────────────────────────────────────────────
   운영 Apps Script 가 넉 달 동안 옛 판이었다(kmchc-1). 배포는 여기서 못 하니,
   **배포할 판이 맞게 도는지**라도 여기서 지킨다.
     ① 저장소 파일(report-data)에 이름 · 학년이 안 실린다 (「가」)
     ② 이미 있는 파일은 덮어쓰지 않는다 (kmchc-7)
     ③ 같은 ID 로 같은 응답을 다시 보내면 새 줄이 안 생긴다 (kmchc-4)
     ④ 같은 ID 로 다른 응답이 오면 남의 리포트를 안 바꾸고 새 ID 로 받는다
     ⑤ ID 꼴이 아니면 서버가 새로 짓는다
     ⑥ ADMIN_TOKEN 을 넣으면 names 는 열쇠를 요구하고 get 은 이름을 안 준다 ·
        안 넣으면 오늘 그대로(대신 센다)
     ⑦ 새 링크는 이름을 # 뒤에 싣는다 (journey-5)
   ════════════════════════════════════════════════════════════════════ */
function makeServer(props) {
  const HEAD0 = [];
  const grid = [];                                   // 시트 칸(1행 = 머리줄)
  const gh = {};                                     // GitHub 파일: path → text
  const puts = [];
  const P = Object.assign({ GITHUB_TOKEN: 'x' }, props || {});
  const lastCol = () => grid.reduce((m, r) => Math.max(m, r.length), 0);
  const cellsOf = (r, c, nr, nc) => {
    const o = [];
    for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push((grid[r - 1 + i] || [])[c - 1 + j] ?? ''); o.push(row); }
    return o;
  };
  const range = (r, c, nr, nc) => ({
    getValues: () => cellsOf(r, c, nr || 1, nc || 1),
    setValue: v => { (grid[r - 1] = grid[r - 1] || [])[c - 1] = v; },
    setFontWeight: () => range(r, c, nr, nc),
    createTextFinder: txt => ({ matchEntireCell: () => ({ findAll: () => {
      const out = []; for (let i = 0; i < (nr || 1); i++) if (String((grid[r - 1 + i] || [])[c - 1]) === txt) out.push({ getRow: () => r + i });
      return out; } }) }),
  });
  const sheet = {
    getLastRow: () => grid.length, getLastColumn: () => lastCol(),
    getRange: range, appendRow: row => grid.push(row.slice()), setFrozenRows: () => {},
    getDataRange: () => ({ getValues: () => cellsOf(1, 1, grid.length, lastCol()) }),
  };
  const b64 = t => Buffer.from(t, 'utf8').toString('base64');
  const ctx = {
    console, Date, JSON, Math, String, Number, Object, Array, Buffer,
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet, insertSheet: () => sheet, getName: () => '가짜' }), flush: () => {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in P ? P[k] : null), setProperty: (k, v) => { P[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put: () => {} }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    Logger: { log: () => {} },
    ContentService: { MimeType: { JSON: 'json', JAVASCRIPT: 'js' },
      createTextOutput: t => ({ text: t, setMimeType() { return this; } }) },
    Utilities: {
      getUuid: (() => { let n = 0; return () => ('0000000000000000' + (++n).toString(16)).slice(-16) + '-aaaa-bbbb-cccc-dddddddddddd'; })(),
      base64Encode: bytes => Buffer.from(bytes).toString('base64'),
      base64Decode: t => Array.from(Buffer.from(t, 'base64')),
      newBlob: (x) => ({ getBytes: () => Array.from(Buffer.from(String(x), 'utf8')),
                         getDataAsString: () => Buffer.from(x).toString('utf8') }),
      sleep: () => {},
    },
    UrlFetchApp: { fetch: (url, o) => {
      const pth = decodeURIComponent(url.replace(/^.*\/contents\//, '').replace(/\?.*$/, ''));
      if ((o.method || 'get') === 'get') {
        return pth in gh ? { getResponseCode: () => 200, getContentText: () => JSON.stringify({ sha: 'sha-' + pth }) }
                         : { getResponseCode: () => 404, getContentText: () => '' };
      }
      const body = JSON.parse(o.payload);
      puts.push({ path: pth, sha: body.sha || '' });
      gh[pth] = Buffer.from(body.content, 'base64').toString('utf8');
      return { getResponseCode: () => 201, getContentText: () => '{}' };
    } },
  };
  vm.createContext(ctx);
  vm.runInContext(GS, ctx);
  const post = d => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(d) } }).text);
  const get = p => { const t = ctx.doGet({ parameter: p }).text; const m = /^cb\((.*)\);$/s.exec(t); return JSON.parse(m ? m[1] : t); };
  return { ctx, grid, gh, puts, P, post, get, b64, HEAD0 };
}
const ANS = o => Buffer.from(JSON.stringify(o), 'utf8').toString('base64');

console.log('\n── 저장: 이름은 파일에 안 싣는다 · 덮어쓰지 않는다 ──');
{
  const S = makeServer();
  const a1 = ANS({ 'A-IN1': 4, 'C1': { t1: 0 }, _rt: { dwell: 1 } });
  const r1 = S.post({ id: 'rabcdef0123', name: '테스트갑', grade: '중2', answers: a1, route: 'online', items_ver: 'i1234abcd' });
  chk('받았다', [r1.ok, r1.id], [true, 'rabcdef0123']);
  const f = JSON.parse(S.gh['report-data/rabcdef0123.json'] || '{}');
  chk('파일은 v2 꼴이다', f.source, 'KMChC-report-data-v2');
  chk('파일에 이름·학년이 없다(「가」)', ['name', 'grade'].filter(k => k in f), []);
  chk('링크는 이름을 # 뒤에 싣는다', /report\.html\?id=rabcdef0123#n=/.test(r1.shortUrl) && !/\?[^#]*n=/.test(r1.shortUrl), true);
  chk('시트에는 이름·경로·문항판이 남는다', (() => { const h = S.grid[0], row = S.grid[1]; return [row[h.indexOf('이름')], row[h.indexOf('경로')], row[h.indexOf('문항판')]]; })(), ['테스트갑', 'online', 'i1234abcd']);

  // ③ 같은 ID · 같은 응답(머문 시간만 다름) → 다시 보낸 것
  const rows0 = S.grid.length, puts0 = S.puts.length;
  const r2 = S.post({ id: 'rabcdef0123', name: '테스트갑', grade: '중2', answers: ANS({ 'A-IN1': 4, 'C1': { t1: 0 }, _rt: { dwell: 9 } }) });
  chk('같은 응답을 다시 보내면 «이미 받음»', [r2.ok, r2.dup, r2.id], [true, true, 'rabcdef0123']);
  chk('그때 시트에 새 줄이 안 생긴다', S.grid.length, rows0);
  chk('그때 파일도 안 건드린다', S.puts.length, puts0);

  // ④ 같은 ID · 다른 응답 → 남의 리포트를 안 바꾼다
  const before = S.gh['report-data/rabcdef0123.json'];
  const r3 = S.post({ id: 'rabcdef0123', name: '가나중', grade: '중1', answers: ANS({ 'A-IN1': 1, 'C1': { t1: 2 } }) });
  chk('남의 ID 에 다른 응답 → 새 ID 로 받는다', [r3.ok, r3.reissued, r3.id !== 'rabcdef0123'], [true, true, true]);
  chk('원래 리포트 파일은 그대로다', S.gh['report-data/rabcdef0123.json'], before);
  chk('어떤 파일도 sha 를 붙여 덮어쓰지 않았다', S.puts.filter(x => x.sha).length, 0);

  // ⑤ 꼴이 아닌 ID
  const r4 = S.post({ id: '../../index', name: '가나중', grade: '중1', answers: ANS({ 'A-IN1': 2 }) });
  chk('꼴이 아닌 ID 는 버리고 서버가 짓는다', /^r[0-9a-f]{16}$/.test(r4.id) && !!S.gh['report-data/' + r4.id + '.json'], true);
  chk('엉뚱한 경로에 파일이 안 생긴다', Object.keys(S.gh).every(k => /^report-data\/r[0-9a-z]+\.json$/.test(k)), true);

  // ② 손으로 돌리는 일괄 발행도 있는 파일은 안 건드린다
  const n0 = S.puts.length;
  S.ctx.publishExistingReportsToGithub();
  chk('일괄 발행은 없는 파일만 만든다(옛 파일의 이름을 지우지 않는다 — 「나」)', S.puts.length, n0);
}

console.log('\n── 열쇠 스위치 — 넣으면 잠기고, 안 넣으면 오늘 그대로 ──');
{
  const S = makeServer();
  S.post({ id: 'rkeytest01', name: '테스트갑', grade: '중2', answers: ANS({ 'A-IN1': 3 }) });
  let g = S.get({ action: 'get', id: 'rkeytest01', callback: 'cb' });
  chk('열쇠가 없으면 조회는 오늘 그대로(이름 포함)', [g.ok, g.name], [true, '테스트갑']);
  chk('그때 «주소에 이름 없는 링크에 이름을 채워 준 횟수» 를 센다', S.P.KM_GET_NAME_SERVED, '1');
  S.get({ action: 'get', id: 'rkeytest01', callback: 'cb', hn: '1' });
  chk('주소에 이름이 있던 링크(hn=1)는 안 센다', S.P.KM_GET_NAME_SERVED, '1');
  let n = S.get({ action: 'names', callback: 'cb' });
  chk('열쇠가 없으면 명단도 오늘 그대로', [n.ok, n.n], [true, 1]);

  S.P.ADMIN_TOKEN = 'secret-word';
  g = S.get({ action: 'get', id: 'rkeytest01', callback: 'cb' });
  chk('열쇠를 넣으면 조회는 응답만 — 이름·학년을 안 준다', [g.ok, 'name' in g, 'grade' in g, !!g.answers], [true, false, false, true]);
  g = S.get({ action: 'get', id: 'rkeytest01', callback: 'cb', token: 'secret-word' });
  chk('열쇠를 실으면 이름도 준다', g.name, '테스트갑');
  n = S.get({ action: 'names', callback: 'cb' });
  chk('열쇠를 넣으면 명단은 열쇠 없이 안 준다', [n.ok, n.needToken, 'students' in n], [false, true, false]);
  n = S.get({ action: 'names', callback: 'cb', token: 'wrong' });
  chk('틀린 열쇠도 안 된다', n.ok, false);
  n = S.get({ action: 'names', callback: 'cb', t: 'secret-word' });
  chk('맞는 열쇠면 준다(t= 도 받는다)', [n.ok, n.n], [true, 1]);
  const diag = S.ctx.doGet({ parameter: {} }).text;
  chk('진단 화면에 서버 판이 뜬다(배포 확인용)', /서버 판: 2026-12-10/.test(diag), true);
  chk('진단 화면이 잠금 여부를 말한다', /ADMIN_TOKEN 있음/.test(diag), true);
}

console.log('\n── 문자 링크도 이름을 # 뒤에 싣는다 ──');
{
  const SMS = fs.readFileSync(path.join(ROOT, 'AppsScript_문자발송.gs'), 'utf8');
  const c = { encodeURIComponent, String, KM_MSG_REPORT: '' };
  vm.createContext(c); vm.runInContext(SMS, c);
  const u = c.kmMsgLink_('', 'rabc12345', '테스트갑', '중2');
  chk('시트에 링크가 없을 때 만드는 꼴', /\?id=rabc12345#n=/.test(u) && !/\?[^#]*&n=/.test(u), true);
  chk('시트에 링크가 있으면 그대로 쓴다', c.kmMsgLink_('https://x/report.html?id=r1', 'r1', '테스트갑', '중2'), 'https://x/report.html?id=r1');
}

console.log(fail ? `\n${fail}개 실패` : '\n모두 통과');
process.exit(fail ? 1 : 0);
