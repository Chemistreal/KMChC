/* ============================================================
   리포트 엔진의 판정 규칙 검사 (순수 node — 브라우저 없음)
   ------------------------------------------------------------
   2026-12-10 점검에서 고친 판정을 지킨다. 실제 학생 응답은 쓰지 않는다 —
   규칙만 보려고 결과 객체(r)를 손으로 짓거나, 문항 표에서 가상 응답을 짓는다.

     ① 오개념 카드(kmchc-6) — 같은 군집에서 **틀린 답 하나**로는 «먼저 바로잡을
        오개념» 카드가 안 뜬다. 하나는 «한 번 헷갈림 · 확인해 보기» 로 가볍게.
        둘 이상이거나 확신하며 틀렸으면(굳은 오개념) 카드가 뜬다.
        «그것도 꽤 확신하며» 가 실제로 나간다(예전 conf>=4 는 늘 거짓이었다).
     ② 트랙(kmchc-5) — 한 문항이 적합도를 최대 4점 움직인다. 1·2위가 3점 안이면
        «공동», 70점 선에서 4점 안이면 «경계», «우선» 은 그 밖에서만.
     ③ 응답 신뢰도(kmchc-8) — 소요 시간은 응답 안의 _rt 에서 구한다(99*9 를 박지
        않는다). 시간이 없으면 과속을 판정하지 않는다. 문구는 원인별로 고른다.
        «고신뢰» 는 «모든 결과를 안심하고 신뢰» 라고 하지 않는다.
     ④ 학생 화면(kmchc-9) — 학부모용 네 칸에 aud-no-student 표지가 붙는다.
     ⑥ 해설 화면(kmchc-11) — 개념 문항에 맞음 / 헷갈림 / 아직 모름과 바른 개념.
     ⑤ 강의 짝(journey-7) — 13군집 모두 강의가 있고, 꼴이 맞는다.
        EXAM_DIR(exam 저장소 체크아웃)이 있으면 그 파일 · 절(#sNN)이 실제로 있는지 본다.
        REQUIRE_EXAM=1 이면 EXAM_DIR 이 없을 때 빨간불 — 건너뛴 것은 초록이 아니다.

   실행:  node tests/engine-rules.js
          EXAM_DIR=../exam REQUIRE_EXAM=1 node tests/engine-rules.js
   ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
let fail = 0;
const chk = (n, ok, extra) => { console.log((ok ? '  PASS  ' : '  FAIL  ') + n + (extra !== undefined && !ok ? '  → ' + extra : '')); if (!ok) fail++; };

/* report.html 의 엔진 덩이만 돌린다. 화면을 만지는 덩이는 뺀다(document 를 쓰는 것). */
function loadEngine(file) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const blocks = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1])
    .filter(b => /function computeV2|function renderReportV2|function itemKindOf|var ITEMS\s*=/.test(b));
  const ctx = { console, Math, JSON, Date, String, Number, Object, Array, isFinite };
  vm.createContext(ctx);
  blocks.forEach(b => vm.runInContext(b, ctx));
  return ctx;
}
const E = loadEngine('report.html');

/* ── ① 오개념 카드 ─────────────────────────────────────────── */
console.log('── 오개념 카드는 틀린 답 둘 이상(또는 확신한 오답)부터 ──');
{
  const base = { clusters: {}, entrenched: [] };
  const one = Object.assign({}, base, { clusters: { dissolve: { misc: 1, total: 3, band: '흔들림' } } });
  let h = E.misconceptionDetailHTML(one);
  chk('3문항 중 1개만 틀리면 «먼저 바로잡을» 카드가 안 뜬다', !/먼저 바로잡을 오개념/.test(h));
  chk('대신 «한 번 헷갈린 개념 · 확인해 보기» 로 적는다', /한 번 헷갈린 개념/.test(h));
  const two = Object.assign({}, base, { clusters: { dissolve: { misc: 2, total: 3, band: '교정필요' }, boiling: { misc: 1, total: 2, band: '흔들림' } } });
  h = E.misconceptionDetailHTML(two);
  chk('같은 군집에서 2개 틀리면 카드가 뜬다', /먼저 바로잡을 오개념/.test(h) && /3문항 가운데 <b>2문항<\/b>/.test(h));
  chk('그때 1개만 틀린 다른 군집은 «한 번 헷갈림» 으로 따로', /한 번 헷갈린 개념/.test(h) && h.indexOf('끓음의 기포') > h.indexOf('한 번 헷갈린'));
  const ent = Object.assign({}, base, { clusters: { combustion: { misc: 1, total: 3 } },
    entrenched: [{ cluster: 'combustion', label: '연소', pick: '줄어든다', conf: 3, correctPick: false }] });
  h = E.misconceptionDetailHTML(ent);
  chk('확신하며 틀린 것(굳은 오개념)은 하나라도 카드가 뜬다', /먼저 바로잡을 오개념/.test(h));
  chk('«그것도 꽤 확신하며» 가 실제로 나간다(conf 3)', /꽤 확신하며/.test(h));
  chk('카드에 관련 강의가 걸린다', /관련 강의/.test(h) && /chemistreal\.github\.io\/exam\/lec-037-/.test(h));
  h = E.misconceptionDetailHTML(base);
  chk('틀린 것이 없으면 «안정적»', /안정적/.test(h) && !/헷갈린/.test(h));
}

/* ── ② 트랙: 답 하나의 폭 ───────────────────────────────────── */
console.log('\n── 트랙은 답 하나의 폭(4점)으로 말한다 ──');
{
  const T = (fits) => fits.map((f, i) => ({ key: 'k' + i, name: ['과학고', '영재고', '의대 (장기 트랙)', '전국 자사고', '중등 올림피아드'][i], fit: f, level: E.fitBand(f)[0], color: 'x', gapKey: 'concept', demandKey: 'concept' }));
  const orig = E.trackScores2;
  const call = (fits) => { E.trackScores2 = () => T(fits); const c = E.trackCall({}); E.trackScores2 = orig; return c; };
  let c = call([85, 83, 60, 50, 40]);
  chk('1·2위가 2점 차면 «공동»', c.tie && !c.sure);
  c = call([85, 79, 60, 50, 40]);
  chk('6점 차 · 70점 선에서 멀면 «우선»', !c.tie && !c.edge && c.sure);
  c = call([85, 81, 60, 50, 40]);
  chk('4점 차면 공동은 아니지만 «우선» 도 아니다(5점부터)', !c.tie && !c.sure);
  c = call([71, 60, 55, 50, 40]);
  chk('71점은 «경계»', c.hasFit && c.edge && !c.sure);
  c = call([66, 60, 55, 50, 40]);
  chk('66점도 «경계»(답 하나로 70을 넘을 수 있다)', !c.hasFit && c.edge);
  c = call([74, 60, 55, 50, 40]);
  chk('74점은 경계 밖', c.hasFit && !c.edge && c.sure);
  E.trackScores2 = () => T([85, 83, 60, 50, 40]);
  const tx = E.trackCallText({});
  chk('공동이면 학부모 문답이 두 길을 함께 말한다', /과학고/.test(tx) && /영재고/.test(tx) && /함께/.test(tx));
  const fitHTML = E.trackFitHTML({ type: { axes: {} }, approach: { tally: {} }, anxiety: {}, interest: {}, efficacy: {}, metacog: {}, value: {} });
  chk('트랙 칸에 «공동 1순위» 배지 둘', (fitHTML.match(/공동 1순위/g) || []).length === 2);
  chk('트랙 칸에 «우선» 배지가 없다', !/>우선</.test(fitHTML));
  E.trackScores2 = orig;
}

/* ── ③ 응답 신뢰도 ─────────────────────────────────────────── */
console.log('\n── 응답 신뢰도: 시간은 _rt 에서, 문구는 원인별로 ──');
{
  chk('_rt 에서 소요 시간(초)을 구한다', E.rtElapsed({ _rt: { ans: { a: 1000, b: 905000 } } }) === 905);
  chk('_rt 가 없으면 null(종이 입력)', E.rtElapsed({ a: 1 }) === null);
  chk('네 시간이 넘는 값은 믿지 않는다', E.rtElapsed({ _rt: { ans: { a: 5 * 3600 * 1000 } } }) === null);
  const badge = v => E.validityBadge({ validity: Object.assign({ sd: 4, overclaim: 0, inconsistency: 0, attentionFail: false, straightLine: false, tooFast: false, secPerItem: 9 }, v) });
  let h = badge({ tag: '고신뢰' });
  chk('«고신뢰» 는 «모든 결과를 안심하고 신뢰» 라고 하지 않는다', !/안심하고 신뢰/.test(h) && /걸린 것이 없습니다/.test(h));
  h = badge({ tag: '신중 해석', attentionFail: true });
  chk('주의력 문항으로 걸리면 «끝까지 읽지 않았을 수» 로 말한다', /끝까지 읽지 않았을 수/.test(h) && !/높게 표현/.test(h));
  h = badge({ tag: '신중 해석', sd: 9, overclaim: 1 });
  chk('과장(SD · 과대주장)으로 걸리면 예전 문구 그대로', /높게 표현/.test(h));
  h = badge({ tag: '주의', inconsistency: 1 });
  chk('불일치 하나로 «주의» 면 그 까닭을 말한다', /어긋나게 답한/.test(h));
  h = badge({ tag: '고신뢰', secPerItem: null });
  chk('시간 정보가 없으면 «과속은 판정하지 않음»', /과속은 판정하지 않음/.test(h));

  // 가상 응답으로 엔진을 통째로 돌린다
  const items = E.ITEMS; let seed = 7; const rnd = n => { seed = (seed * 9301 + 49297) % 233280; return Math.floor(seed / 233280 * n); };
  const A = {};
  items.forEach(it => { const k = E.itemKindOf(it);
    if (k === 'attention') A[it.id] = it.answer || 3; else if (k === 'mostleast') A[it.id] = { most: 0, least: 1 };
    else if (k === 'scenario') A[it.id] = rnd(it.opts.length); else if (k === 'overclaim') A[it.id] = [];
    else if (k === 'forced16') A[it.id] = rnd(2); else if (k === 'misconception') A[it.id] = { t1: rnd(it.t1.length), t2: 0, conf: 2 };
    else A[it.id] = 1 + rnd(5); });
  const fast = Object.assign({}, A, { _rt: { ans: { x: 99 * 1000 } } });          // 99문항을 99초에
  let r = E.computeV2(fast, { name: '가상', grade: '중2' }, items);
  chk('주소·화면이 시간을 안 줘도 _rt 로 과속을 잡는다', r.validity.tooFast === true && r.elapsed === 99);
  r = E.computeV2(A, { name: '가상', grade: '중2' }, items);
  chk('시간이 아예 없으면 과속으로 치지 않는다', r.validity.tooFast === false && r.validity.secPerItem === null);

  /* ── ④ 학생 화면 표지 ── */
  const html = E.renderReportV2(r);
  const marked = [...html.matchAll(/<section class="card aud-no-student">[\s\S]*?<h3>([^<]*)<\/h3>/g)].map(m => m[1]);
  console.log('\n── 학생 화면에서 숨길 칸에 표지가 붙는다 ──');
  chk('학부모용 넷에 aud-no-student', marked.length === 4 && marked.every(t => /진학 트랙|응답 신뢰도|학부모 상담|방법론/.test(t)), marked.join(' | '));
}

/* ── ⑤ 강의 짝 ─────────────────────────────────────────────── */
console.log('\n── 오개념 군집마다 강의가 있다 ──');
{
  const C = E.CLUSTERS, keys = Object.keys(C);
  chk('군집 13개', keys.length === 13, keys.length);
  const bad = keys.filter(k => !Array.isArray(C[k].lec) || !C[k].lec.length ||
    !C[k].lec.every(x => /^lec-\d{3}-[a-z0-9-]+$/.test(x[0]) && /^(s\d\d)?$/.test(x[1] || '') && x[2]));
  chk('모두 강의 칸이 있고 꼴이 맞다(lec-NNN-이름 · #sNN · 글)', !bad.length, bad.join(' '));
  const dir = process.env.EXAM_DIR ? path.resolve(process.env.EXAM_DIR) : null;
  if (dir && fs.existsSync(dir)) {
    const miss = [];
    keys.forEach(k => C[k].lec.forEach(x => {
      const f = path.join(dir, x[0] + '.html');
      if (!fs.existsSync(f)) { miss.push(x[0] + '.html'); return; }
      if (x[1] && !fs.readFileSync(f, 'utf8').includes('id="' + x[1] + '"')) miss.push(x[0] + '#' + x[1]);
    }));
    chk('강의 파일과 절이 exam 저장소에 실제로 있다', !miss.length, miss.join(' '));
  } else if (process.env.REQUIRE_EXAM) {
    chk('강의 저장소(EXAM_DIR)가 있다 — 없으면 강의가 실제로 있는지 못 본다', false, String(process.env.EXAM_DIR));
  } else {
    console.log('  (EXAM_DIR 없음 — 강의 파일이 실제로 있는지는 판 «강의 짝» 이 본다)');
  }
}

/* ── ⑦ «집에서 한 가지»(kmchc-11) — 세 문장에서 열두 갈래로 ── */
console.log('\n── «집에서 한 가지» 가 학생마다 갈린다 ──');
{
  const mk = o => Object.assign({ metacog: { stage: 3 }, approach: { order: ['deep'], tally: {} }, entrenched: [], gaps: [], coping: { byItem: {} },
    type: { axes: {} }, anxiety: { ctx: {} }, interest: { stage: 3 }, efficacy: { stage: 3 }, value: { internalize: 80 }, concept: 90 }, o);
  chk('막혔을 때 «해설 먼저» → 붙잡아 보기', E.homeAction(mk({ coping: { byItem: { 'D-SC1': 'lookup' } } })) === E.HOME_TIPS.stuck);
  chk('실수를 «운 탓» → 어디서 틀렸나 적기', E.homeAction(mk({ coping: { byItem: { 'D-SC2': 'external' } } })) === E.HOME_TIPS.blame);
  chk('자신감이 가장 낮으면 → 작은 성공', E.homeAction(mk({ efficacy: { stage: 1 } })) === E.HOME_TIPS.efficacy);
  chk('굳은 오개념이 있으면 예전처럼 그 개념부터', /개념을 일상 예나/.test(E.homeAction(mk({ entrenched: [{ cluster: 'dissolve', label: '소멸' }] }))));
  chk('걸리는 것이 없으면 예전 문장(인정해 주세요)', /인정해 주세요/.test(E.homeAction(mk({}))));
}

/* ── ⑥ 해설 화면(kmchc-11) — 개념 문항에 맞음 / 헷갈림 / 아직 모름 ── */
console.log('\n── 해설 화면이 개념 문항의 맞음 · 헷갈림을 말한다 ──');
{
  const src = fs.readFileSync(path.join(ROOT, 'answers.html'), 'utf8');
  const blk = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(b => /function renderAnswersV2/.test(b))[0];
  const ctx = { console, Math, JSON, String, Number, Object, Array };
  vm.createContext(ctx); vm.runInContext(blk, ctx);
  const C1 = E.ITEMS.filter(it => it.block === 'C' && it.t2 && it.t2.some(o => o.m))[0];
  const key = C1.t1.findIndex(o => o.key), wrong = C1.t1.findIndex(o => !o.key && !o.u), unsure = C1.t1.findIndex(o => o.u);
  const okR = C1.t2.findIndex(o => !o.m), badR = C1.t2.findIndex(o => o.m);
  const card = a => { const h = ctx.renderAnswersV2({ [C1.id]: a }, [C1]); return h; };
  chk('맞은 답 · 맞은 이유 → «맞음»', />맞음</.test(card({ t1: key, t2: okR })) && !/바른 개념/.test(card({ t1: key, t2: okR })));
  chk('답은 맞았는데 이유가 오개념 → «헷갈림» + 그 까닭', /헷갈림/.test(card({ t1: key, t2: badR })) && /이유가 어긋났습니다/.test(card({ t1: key, t2: badR })));
  chk('오답 → «헷갈림» + 바른 개념 + 관련 강의', /헷갈림/.test(card({ t1: wrong, t2: okR })) && /바른 개념/.test(card({ t1: wrong })) && /lec-\d{3}-/.test(card({ t1: wrong })));
  if (unsure >= 0) chk('«잘 모르겠다» → 오답이 아니라 «아직 모름»', /아직 모름/.test(card({ t1: unsure })) && !/헷갈림/.test(card({ t1: unsure })));
}

console.log(fail ? `\n${fail}개 실패` : '\n판정 규칙이 정한 대로다.');
process.exit(fail ? 1 : 0);
