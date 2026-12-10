/* ============================================================
   KMChC 엔진 동기화(드리프트) 검사
   ------------------------------------------------------------
   index/report/관리자/리포트_고급_미리보기 네 파일은 채점·리포트 엔진을
   각자 통째로 복제해서 품는다(단일 HTML 설계). 하나만 고치고 나머지를
   빠뜨리면 페이지마다 결과가 달라지는데 아무도 모른다.
   이 검사는 엔진 심볼을 파일별로 추출해 서로 다르면 실패시킨다.

   실행:  node tests/engine-sync.js
   ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

// 네 파일이 반드시 동일하게 품어야 하는 엔진 심볼(함수/데이터)
//
// ⚠ 2026-12-10 에 **열한 개만** 보고 있던 것을 넓혔다. 점검에서 band ·
//   trackScores2 · fitBand · validityBadge · CLUSTERS · ITEMS 가 빠져 있다는
//   것이 드러났다 — 학부모가 실제로 읽는 판정(띠 · 트랙 순위 · 신뢰도 문구 ·
//   오개념 카드)이 바로 이것들이다. 지금은 손으로 맞춰서 같을 뿐이었다.
//   그리고 이름을 적어 둔 것 말고도 **네 화면에 모두 있는 함수는 다 본다**
//   (아래 AUTO) — 목록에 안 적은 도우미가 갈라져도 걸린다.
const SYMBOLS = [
  'computeV2', 'renderReportV2', 'parentFAQHTML', 'typeStability',
  'TYPES', 'TYPE_INFO', 'TRACKS_V2', 'SIGNEXT', 'copeScene', 'esc', 'escT',
  'band', 'trackScores2', 'sigVals2', 'fitBand', 'validityBadge',
  'misconceptionDetailHTML', 'CLUSTERS', 'homeAction', 'summaryHTML',
  'roadmapHTML2', 'trackFitHTML', 'methodologyHTML', 'conceptMiniHTML'
];
// 화면마다 **일부러 다른** 것. 엔진이 아니라 그 화면의 껍데기다.
//   revealCards — 학생 앱(index)은 제 순서로 카드를 띄운다(분석 중 → 리포트)
//   burst · openAll · restore — 화면마다 붙인 장식·인쇄 도우미
//   ITEMS — 글자 그대로가 아니라 **풀어서** 본다(아래 문항 표). `var ITEMS = [` 와
//           `var ITEMS=[` 처럼 띄어쓰기만 다른 것을 드리프트로 세지 않는다.
const PAGE_OWN = new Set(['revealCards', 'burst', 'openAll', 'restore', 'ITEMS']);
// 엔진을 품는 파일들(리포트를 렌더하는 화면). answers.html은 일부만 공유하므로 제외.
const FILES = ['index.html', 'report.html', '관리자.html', '리포트_고급_미리보기.html'];

function readFile(f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); }

// 심볼 정의를 소스에서 추출: function NAME(){...} 또는 var NAME = ...;  (깊이 0에서 종료)
function extract(src, name) {
  let at = src.search(new RegExp('function\\s+' + name + '\\s*\\('));
  let isFn = at >= 0;
  if (!isFn) at = src.search(new RegExp('(?:var|let|const)\\s+' + name + '\\s*='));
  if (at < 0) return null;
  let i = src.indexOf(isFn ? '{' : '=', at);
  if (i < 0) return null;
  if (isFn) {
    let depth = 0, j = i;
    for (; j < src.length; j++) { const c = src[j]; if (c === '{') depth++; else if (c === '}' && --depth === 0) { j++; break; } }
    return src.slice(at, j);
  }
  // var/const: '=' 다음부터 깊이 0의 ';' 까지 (문자열/괄호 안의 ; 무시는 근사 — 괄호 깊이로 처리)
  let depth = 0, j = i + 1, inStr = null;
  for (; j < src.length; j++) {
    const c = src[j], p = src[j - 1];
    if (inStr) { if (c === inStr && p !== '\\') inStr = null; continue; }
    if (c === '"' || c === "'" || c === '`') { inStr = c; continue; }
    if (c === '{' || c === '[' || c === '(') depth++;
    else if (c === '}' || c === ']' || c === ')') depth--;
    else if (c === ';' && depth === 0) { j++; break; }
  }
  return src.slice(at, j);
}
function norm(s) { return s.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/[ \t]*\n[ \t]*/g, '\n').trim(); }

const srcs = {}; FILES.forEach(f => srcs[f] = readFile(f));
let fail = 0, checked = 0;
const ref = FILES[0];

SYMBOLS.forEach(sym => {
  const base = extract(srcs[ref], sym);
  /* ⚠ 여기가 **조용히 건너뛰던 자리**였다. 기준 파일에서 심볼 이름이 바뀌면
       '건너뜀' 만 찍고 종료 코드 0 으로 끝났다 — 그러면 그 심볼은 네 화면에서
       갈려도 아무도 모른다. 2026-08-10 에 같은 꼴로 두 번 데였다(브라우저 검사가
       설치보다 앞에 걸려 조용히 건너뛰었고, 그 사이 지운 화면을 재고 있었다).
       **건너뛴 것은 초록으로 세지 않는다.** 목록이 낡았으면 목록을 고치고,
       코드에서 없어졌으면 왜인지 본다 — 어느 쪽이든 사람이 봐야 한다.
       지금은 목록에 적은 것이 다 있어 이 줄은 안 탄다. */
  if (base == null) {
    console.log('  FAIL ' + sym + ' — 기준(' + ref + ')에 **없다**. '
                + '이름이 바뀌었으면 SYMBOLS 를 고치고, 없어졌으면 왜인지 본다');
    fail++; return;
  }
  const nb = norm(base);
  FILES.slice(1).forEach(f => {
    const cur = extract(srcs[f], sym);
    if (cur == null) { console.log('  FAIL ' + sym + ' — ' + f + '에 없음(기준엔 있음)'); fail++; return; }
    checked++;
    if (norm(cur) !== nb) {
      console.log('  FAIL ' + sym + ' — ' + f + ' ↔ ' + ref + ' 내용 다름(드리프트)');
      fail++;
    }
  });
});

/* ── AUTO: 네 화면 **모두에** 있는 함수 · 대문자 표는 같아야 한다 ──
   목록(SYMBOLS)은 사람이 적는다. 적는 것을 잊으면 그 도우미는 아무도 안 본다 —
   2026-08-10 부터 넉 달이 그랬다. 그래서 네 화면에 같은 이름으로 있는 것은
   목록에 없어도 맞춰 본다. 일부러 다른 것은 PAGE_OWN 에 까닭과 함께 적는다. */
function names(src) {
  const out = new Set(); let m;
  const re = /(?:^|[\s;{}])function\s+([A-Za-z_$][\w$]*)\s*\(/g;
  while ((m = re.exec(src))) out.add(m[1]);
  const re2 = /(?:^|\n)\s*var\s+([A-Z_][A-Z0-9_]*)\s*=/g;
  while ((m = re2.exec(src))) out.add(m[1]);
  return out;
}
const sets = FILES.map(f => names(srcs[f]));
const listed = new Set(SYMBOLS);
let auto = 0;
[...sets[0]].filter(n => sets.every(s => s.has(n)) && !listed.has(n) && !PAGE_OWN.has(n)).forEach(sym => {
  const nb = norm(extract(srcs[ref], sym) || '');
  FILES.slice(1).forEach(f => {
    checked++; auto++;
    if (norm(extract(srcs[f], sym) || '') !== nb) {
      console.log('  FAIL ' + sym + ' — ' + f + ' ↔ ' + ref + ' 내용 다름(드리프트 · 목록 밖 도우미)');
      fail++;
    }
  });
});

/* ── answers.html 의 CLUSTERS ──
   해설 화면은 엔진을 통째로 품지 않지만, 개념 문항의 «바른 개념 · 관련 강의» 를 보이려고
   CLUSTERS 를 옮겨 왔다(2026-12-10). 리포트와 다른 말을 하면 안 된다. */
{
  checked++;
  const a = extract(readFile('answers.html'), 'CLUSTERS');
  if (a == null || norm(a) !== norm(extract(srcs[ref], 'CLUSTERS') || '')) {
    console.log('  FAIL CLUSTERS — answers.html ↔ ' + ref + ' 다름(해설 화면의 «바른 개념» 이 리포트와 갈라졌다)');
    fail++;
  }
}

/* ── 문항 표: 화면에 박힌 ITEMS 와 items_LIVE.json · items.json 이 같은 문항인가 ──
   문항이 바뀌면 고칠 자리가 화면 다섯 + JSON 둘이다. 2026-12-10 에 재어 보니
   items.json 의 D-ML2~4 머리말이 옛 말(«가장 나 / 가장 아님»)로 남아 있었다 —
   분석 도구(README_analysis_pipeline.md)가 바로 그 파일을 읽는다.
   순서는 안 본다(화면은 블록 순, JSON 은 다른 순). 문항 id 별로 맞춘다. */
function byId(arr) { const o = {}; (arr || []).forEach(x => { o[x.id] = JSON.stringify(x, Object.keys(x).sort()); }); return o; }
function itemsIn(src) {
  const t = extract(src, 'ITEMS'); if (!t) return null;
  try { return JSON.parse(t.slice(t.indexOf('=') + 1).trim().replace(/;$/, '')); } catch (e) { return null; }
}
const LIVE = byId(JSON.parse(readFile('items_LIVE.json')));
// 네 화면끼리는 **순서까지** 같아야 한다(학생 앱이 이 순서로 블록을 늘어놓는다).
{
  const base = JSON.stringify(itemsIn(srcs[ref]));
  FILES.slice(1).forEach(f => {
    checked++;
    if (JSON.stringify(itemsIn(srcs[f])) !== base) { console.log('  FAIL ITEMS — ' + f + ' ↔ ' + ref + ' 문항 표 다름(순서 포함)'); fail++; }
  });
}
[['items.json', JSON.parse(readFile('items.json'))]]
  .concat(FILES.concat(['answers.html']).map(f => [f + ' (ITEMS)', itemsIn(readFile(f))]))
  .forEach(([nm, arr]) => {
    checked++;
    if (!arr) { console.log('  FAIL 문항 표 — ' + nm + ' 에서 못 읽었다'); fail++; return; }
    const o = byId(arr);
    const bad = Object.keys(LIVE).filter(k => o[k] !== LIVE[k]).concat(Object.keys(o).filter(k => !(k in LIVE)));
    if (bad.length) { console.log('  FAIL 문항 표 — ' + nm + ' ↔ items_LIVE.json 다름: ' + bad.slice(0, 6).join(' ')); fail++; }
  });

console.log('\n비교 ' + checked + '쌍 · 심볼 ' + SYMBOLS.length + '개 + 목록 밖 ' + (auto / (FILES.length - 1)) + '개 · 문항 표 ' + (FILES.length + 2) + '벌 · ' + (fail ? fail + '건 드리프트 ❌' : '전부 일치 ✅'));
process.exit(fail ? 1 : 0);
