/*****************************************************************
 *  화학 학습 진단 — 결과 수집 + 짧은 리포트 ID + GitHub 빠른 조회 (정리본)
 *
 *  이 코드 전체로 Apps Script 기존 코드를 교체하세요.
 *  (중복 정의를 제거하고, 시간 보호·자동 백필이 있는 정상 버전으로 통일했습니다.)
 *
 *  기능
 *  1. 결과 탭에 학생 응답 저장
 *  2. 각 행마다 ID 자동 생성 + 짧은 리포트 주소 자동 생성
 *  3. report.html?id=... 조회용 JSONP API 제공 (시트 폴백)
 *  4. 저장할 때 GitHub Pages용 report-data/ID.json 파일 생성 (빠른 경로)
 *  5. 기존 학생 행도 ID 생성 + GitHub JSON 발행 가능
 *
 *  GitHub 빠른 조회를 쓰려면 스크립트 속성에 아래 값을 넣으세요.
 *  - 이름: GITHUB_TOKEN
 *  - 값: GitHub fine-grained token (Chemistreal/KMChC, Contents = Read and write)
 *
 *  적용 후 반드시:
 *  [배포] → [배포 관리] → 활성 배포 연필 → 버전: "새 버전" → [배포]
 *  (새 배포가 아니라 새 *버전*이다 — 새 배포를 만들면 /exec 주소가 바뀌어 모든 화면이 깨진다)
 *
 *  ⚠ 2026-12-10 점검: 운영 중인 Apps Script 가 **옛 판**이었다. 2026-08-11 에 이
 *    파일을 고쳤지만(이름을 파일에서 뺀다 「가」) 배포가 안 돼, 그 뒤 제출이 모두
 *    이름을 실은 채 공개 저장소에 올라갔다. 배포했는지는 웹앱 주소를 그냥 열어
 *    맨 위 «서버 판» 줄로 확인한다(SERVER_VERSION). 하는 법: AUTODEPLOY.md 맨 위.
 *****************************************************************/

/* 배포 확인용 표지. 웹앱 주소를 그냥 열면(진단 화면) 맨 위에 뜬다.
   이 값이 안 보이거나 옛 날짜면 운영 서버는 아직 옛 판이다. */
var SERVER_VERSION = "2026-12-10 · 이름 없는 v2 저장 · 덮어쓰기 막음 · 열쇠 스위치";

var SHEET_ID   = "1KA_vEikeHCsDTp2EUujXlxWiTJdV23KgGv0jrbu_2Gs";
var SHEET_NAME = "결과";
var TOKEN      = "";

var REPORT_BASE_URL = "https://chemistreal.github.io/KMChC/report.html";
var REPORT_DATA_DIR = "report-data";

var GITHUB_OWNER  = "Chemistreal";
var GITHUB_REPO   = "KMChC";
var GITHUB_BRANCH = "main";

var HEADERS = [
  "ID", "짧은리포트주소",
  "시각", "이름", "학년", "구분",
  "흥미단계", "효능감단계", "메타인지단계", "가치내면화", "심층표층(lean)", "접근1순위", "유형", "개념직관",
  "보존", "입자", "변화",
  "현상불안", "기호불안", "정량불안", "실험불안", "일반불안",
  "신뢰도", "SD", "과대주장", "불일치", "주의력실패", "직선응답", "과속",
  "소요(초)", "응답원본",
  /* 2026-12-10 더함. 있는 시트에는 ensureSheet_ 가 맨 뒤에 붙인다(옛 줄은 빈칸).
     경로: online(학생 앱) · omr(종이 → 관리자 입력) · restore(백업 코드 복원).
       종이로 본 학생은 이유 단계 응답이 없는데 시트로는 구별이 안 됐다(kmchc-10).
     문항판: 화면이 품은 문항 표의 지문(i + 8자리). 문항이 바뀌면 값이 바뀌어
       옛 응답과 섞이지 않는다.
     굳은오개념: 확신하며 틀린 군집 이름(최대 셋). hub 학생 카드에 한 줄로 쓴다. */
  "경로", "문항판", "굳은오개념"
];

function ss_() {
  return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

function ensureSheet_(ss) {
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);

  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sh.setFrozenRows(1);
    return sh;
  }

  for (var i = 0; i < HEADERS.length; i++) {
    ensureHeaderAtEnd_(sh, HEADERS[i]);
  }

  sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight("bold");
  sh.setFrozenRows(1);
  return sh;
}

function getHeaders_(sh) {
  return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
}

function makeReportId_() {
  return "r" + Utilities.getUuid().replace(/-/g, "").slice(0, 16);
}

/* 받아 주는 리포트 ID 의 꼴. 서버가 짓는 것(r + 16자리 16진)과 관리자·학생 화면이
   짓는 것(r + 36진 시각 + 5자) 둘 다 맞는다. 이 꼴이 아니면 서버가 새로 짓는다 —
   ID 가 곧 report-data/<ID>.json 파일 이름이라 아무 글자나 받으면 안 된다. */
var REPORT_ID_RE = /^r[0-9a-z]{8,24}$/;

/* ── 열쇠 (2026-12-10) ───────────────────────────────────────────────
   «속성을 넣는 순간부터 잠긴다 · 안 넣으면 오늘 그대로» — exam 서버의
   ADMIN_TOKEN 과 같은 모양이다.

     Apps Script 편집기 → ⚙ 프로젝트 설정 → 스크립트 속성 → 추가
       이름: ADMIN_TOKEN    값: 선생님만 아는 긴 낱말

   넣으면
     · ?action=names (시트 전원의 이름 · ID · 리포트 링크) 는 &token=… 이 맞을 때만 답한다
     · ?action=get 은 이름 · 학년을 돌려주지 않는다(응답만).
       새 링크는 이름을 주소 # 뒤에 싣고, 옛 파일(v1)은 이름을 들고 있어
       학부모 화면은 그대로 이름이 뜬다.
   안 넣으면 둘 다 오늘 그대로다. 대신 get 이 **주소에 이름이 없는 링크에 이름을
   채워 준 횟수**를 센다(스크립트 속성 KM_GET_NAME_SERVED) — 잠그면 이름을 잃을
   링크가 실제로 몇 번 열리는지 보고 정하시라는 칸이다. 진단 화면에 뜬다.

   잠그지 않는 것: 학생 제출(doPost) · 리포트 응답 조회(get) — 막으면 이미 보낸
   링크와 학생 앱이 죽는다.

   ⚠ 왜 지금: 「가」는 «공개 파일에는 익명 응답만, 이름은 링크를 쥔 사람만» 이다.
     그런데 names 는 전원의 ID↔이름 표를, get 은 아무 ID 에나 이름을 준다. ID 는
     공개 저장소의 report-data 파일 이름으로 다 보인다 — 열쇠가 없으면 「가」·「나」
     를 해도 이 두 창구로 표가 그대로 나온다(security-6). */
function _adminToken_() {
  try { return String(PropertiesService.getScriptProperties().getProperty("ADMIN_TOKEN") || ""); }
  catch (e) { return ""; }        /* 못 읽으면 안 둔 것으로 본다 — 안 죽는다 */
}
function _adminOk_(p) {
  var want = _adminToken_();
  if (!want) return true;                                   /* 안 두면 오늘 그대로 */
  return String((p && (p.token || p.t)) || "") === want;
}
function _countUse_(key) {
  try {
    var P = PropertiesService.getScriptProperties();
    P.setProperty(key, String((Number(P.getProperty(key)) || 0) + 1));
  } catch (e) {}
}
/* get 의 답에서 이름·학년을 거를지 정한다. 잠겼으면 거르고, 안 잠겼으면 그대로
   주되 «주소에 이름이 없던 링크» 였으면 센다(report.html 은 이름을 들고 있으면 hn=1). */
function _nameGate_(res, p) {
  if (!res || !(res.name || res.grade)) return res;
  if (_adminToken_() && !_adminOk_(p)) {
    var o = {};
    for (var k in res) if (k !== "name" && k !== "grade") o[k] = res[k];
    return o;
  }
  if (!_adminToken_() && !(p && p.hn)) _countUse_("KM_GET_NAME_SERVED");
  return res;
}

/* 짧은 리포트 주소.
 *
 * ⚠ 2026-12-10 부터 이름은 주소의 **# 뒤**에 싣는다(journey-5):
 *     report.html?id=r…#n=홍길동&g=중2
 *   ? 뒤는 링크를 열 때마다 GitHub Pages 서버로 가고 접속 기록에 남는다. # 뒤는
 *   브라우저 밖으로 안 나간다. exam 성적표가 같은 까닭으로 # 뒤에 싣는다.
 *   report.html · answers.html 은 # 를 먼저 읽고, 없으면 ? 를 읽는다 — 이미 나간
 *   ?n= 링크도 그대로 열린다.
 *
 * ⚠ 2026-08-11 부터 **이름을 주소에 싣는다.** 저장소가 공개라, 예전에는
 *   report-data/<id>.json 에 이름이 들어가 주소를 모르는 사람도 GitHub 에서
 *   그냥 읽었다(쉰세 명). 이제 파일에는 익명 응답만 넣고(saveReportJsonToGithub_)
 *   이름은 여기 주소에 싣는다 — 그러면 **링크를 쥔 사람만** 이름을 본다.
 *
 *   report.html 은 안 고쳐도 된다. 원래부터 `name||nm` 로, 파일에 이름이
 *   없으면 주소의 이름으로 넘어가게 되어 있었다.
 *
 *   옛 링크(&n= 없음)는 옛 파일에 이름이 그대로 있으므로 계속 이름이 뜬다.
 */
function makeShortUrl_(id, name, grade) {
  var u = REPORT_BASE_URL + "?id=" + encodeURIComponent(id);
  var h = [];
  if (name)  h.push("n=" + encodeURIComponent(name));
  if (grade) h.push("g=" + encodeURIComponent(grade));
  return h.length ? (u + "#" + h.join("&")) : u;
}

function rowObjectFrom_(d) {
  if (!d.id) d.id = makeReportId_();
  var shortUrl = makeShortUrl_(d.id, d.name, d.grade);

  return {
    "ID": d.id || "",
    "짧은리포트주소": shortUrl,

    "시각": d.ts || new Date(),
    "이름": d.name || "",
    "학년": d.grade || "",
    "구분": d.demo ? "데모" : "실제",

    "흥미단계": zeroOK_(d.interest_stage),
    "효능감단계": zeroOK_(d.efficacy_stage),
    "메타인지단계": zeroOK_(d.metacog_stage),
    "가치내면화": zeroOK_(d.value_intern),
    "심층표층(lean)": zeroOK_(d.lean),
    "접근1순위": d.approach_top || "",
    "유형": d.type || "",
    "개념직관": zeroOK_(d.concept),

    "보존": d.intu_cons || "",
    "입자": d.intu_part || "",
    "변화": d.intu_chg || "",

    "현상불안": zeroOK_(d.ax_phenom),
    "기호불안": zeroOK_(d.ax_symbol),
    "정량불안": zeroOK_(d.ax_quant),
    "실험불안": zeroOK_(d.ax_lab),
    "일반불안": zeroOK_(d.ax_general),

    "신뢰도": d.validity_tag || "",
    "SD": zeroOK_(d.sd),
    "과대주장": zeroOK_(d.overclaim),
    "불일치": zeroOK_(d.inconsistency),
    "주의력실패": zeroOK_(d.attentionFail),
    "직선응답": zeroOK_(d.straightLine),
    "과속": zeroOK_(d.tooFast),

    "소요(초)": zeroOK_(d.elapsed),
    "응답원본": d.answers || "",

    "경로": d.route || "",
    "문항판": d.items_ver || "",
    "굳은오개념": d.misc_top || ""
  };
}

function zeroOK_(v) {
  return (v === 0 || v === "0") ? 0 : (v || "");
}

/* 받은 ID 를 그대로 믿지 않는다(2026-12-10 · kmchc-7 · kmchc-4).
 *
 *   ① 꼴이 아니면(REPORT_ID_RE) 버리고 서버가 새로 짓는다.
 *   ② 같은 ID 가 시트에 이미 있고 **응답이 같으면** 다시 보낸 것이다 —
 *      새 줄을 안 만들고 그 줄의 링크를 돌려준다(dup). 그래서 학생 화면이
 *      «다시 보내기» 를 눌러도 시트에 두 줄이 안 생긴다.
 *   ③ 같은 ID 인데 **응답이 다르면** 남의 리포트를 덮어쓰려는 것이다 —
 *      그 리포트는 그대로 두고, 이 제출은 새 ID 로 받는다(reissued).
 *      아무것도 버리지 않는다. 화면은 돌려받은 링크를 쓴다.
 *
 *   예전에는 받은 ID 로 report-data/<ID>.json 을 만들고 같은 이름의 파일이 있으면
 *   sha 를 붙여 **덮어썼다.** ID 는 공개 저장소 목록에 다 보이므로, 남의 ID 에
 *   다른 응답을 보내면 그 학부모 링크의 내용이 바뀌었다. */
function guardId_(d) {
  var id = String(d.id || "").trim();
  if (!id) return {};
  if (!REPORT_ID_RE.test(id)) { d.id = ""; return { reissued: true, why: "bad_id" }; }
  var found = findReportRowById_(id);
  if (!found) return {};
  if (answersKey_(found.answers) === answersKey_(d.answers)) {
    return { dup: true, id: id, row: found.row,
             shortUrl: found.link || makeShortUrl_(id, found.name, found.grade) };
  }
  d.id = "";
  return { reissued: true, why: "id_taken" };
}

/* 응답 원본(b64) 두 개가 같은 응답인지 맞춰 보는 열쇠. `_rt`(머문 시간)처럼 밑줄로
   시작하는 칸은 뺀다 — 같은 제출을 다시 보내도 그 값은 조금씩 다를 수 있다.
   못 풀면 글자 그대로 쓴다. */
function answersKey_(b64) {
  var raw = String(b64 || "");
  try {
    var txt = Utilities.newBlob(Utilities.base64Decode(raw)).getDataAsString("UTF-8");
    var o = JSON.parse(txt), keys = Object.keys(o).filter(function (k) { return k.charAt(0) !== "_"; }).sort();
    return JSON.stringify(keys.map(function (k) { return [k, o[k]]; }));
  } catch (e) {
    return raw;
  }
}

function appendData_(d) {
  var sh = ensureSheet_(ss_());
  var guard = guardId_(d);
  if (guard.dup) {
    return { id: guard.id, shortUrl: guard.shortUrl, row: guard.row, dup: true,
             github: { ok: true, skipped: true, reason: "already_saved" } };
  }
  var obj = rowObjectFrom_(d);
  var headers = getHeaders_(sh);

  var row = headers.map(function(h) {
    return Object.prototype.hasOwnProperty.call(obj, h) ? obj[h] : "";
  });

  sh.appendRow(row);
  SpreadsheetApp.flush();

  var github = publishReportJsonSafe_(obj["ID"], obj["이름"], obj["학년"], obj["응답원본"]);

  return {
    id: obj["ID"],
    shortUrl: obj["짧은리포트주소"],
    row: sh.getLastRow(),
    github: github,
    reissued: !!guard.reissued
  };
}

function doPost(e) {
  var lock = LockService.getScriptLock();

  try {
    lock.waitLock(20000);

    var d = JSON.parse((e && e.postData && e.postData.contents) || "{}");

    if (TOKEN && d.token !== TOKEN) {
      return jsonOut_({ ok: false, error: "forbidden" });
    }

    var saved = appendData_(d);

    return jsonOut_({
      ok: true,
      id: saved.id,
      shortUrl: saved.shortUrl,
      github: saved.github,
      dup: !!saved.dup,             // 이미 받은 제출을 다시 보냈다 — 새 줄 없음
      reissued: !!saved.reissued    // 받은 ID 를 못 써서 새 ID 로 받았다 — 화면은 이 id 를 쓴다
    });

  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });

  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}

function doGet(e) {
  var p = (e && e.parameter) || {};

  if (p.action === "get") {
    return getReportById_(p);
  }

  if (p.action === "names") {
    /* 전원의 이름·ID·링크를 한 번에 준다 — ADMIN_TOKEN 을 넣으면 열쇠가 있어야 답한다 */
    if (!_adminOk_(p)) {
      return jsonpOut_({ ok: false, error: "관리 열쇠가 필요합니다", needToken: true },
                       String(p.callback || "").trim());
    }
    return rosterOut_(p);
  }

  var L = ["[화학진단 수집 엔드포인트 진단]"];
  L.push("[OK] 서버 판: " + SERVER_VERSION);
  L.push(_adminToken_()
    ? "[OK] ADMIN_TOKEN 있음 — 명단(names)은 열쇠가 있어야 답하고, 조회(get)는 이름을 안 돌려준다."
    : "[안내] ADMIN_TOKEN 없음 — 명단·조회가 오늘 그대로 열려 있다. 조회가 이름을 채워 준 횟수: "
      + (Number(PropertiesService.getScriptProperties().getProperty("KM_GET_NAME_SERVED")) || 0) + "번");

  try {
    var ss = ss_();

    if (!ss) {
      L.push("[X] 스프레드시트를 찾지 못했습니다. SHEET_ID 확인 후 새 버전 재배포.");
    } else {
      L.push("[OK] 연결된 문서: " + ss.getName());

      var sh = ss.getSheetByName(SHEET_NAME);

      if (!sh) {
        L.push("[안내] '" + SHEET_NAME + "' 탭 없음 — 첫 제출 때 자동 생성됩니다.");
      } else {
        L.push("[OK] '" + SHEET_NAME + "' 탭에 현재 " + Math.max(0, sh.getLastRow() - 1) + "건 기록됨.");

        var headers = getHeaders_(sh);
        var idCol = headerIndex_(headers, ["ID", "id"]);
        var answerCol = headerIndex_(headers, ["응답원본", "answers", "answer"]);

        if (idCol >= 0) L.push("[OK] ID 열 확인됨.");
        else L.push("[X] ID 열 없음.");

        if (answerCol >= 0) L.push("[OK] 응답원본 열 확인됨.");
        else L.push("[X] 응답원본 열 없음.");
      }

      var ghToken = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
      if (ghToken) L.push("[OK] GITHUB_TOKEN 스크립트 속성 확인됨.");
      else L.push("[주의] GITHUB_TOKEN 없음 — 짧은 링크는 열리지만 GitHub 빠른 조회 파일은 생성되지 않습니다(JSONP 폴백으로 동작).");

      L.push("[OK] 엔드포인트 정상. 시크릿 창에서도 이 화면이 보이면 권한 정상.");
    }

  } catch (err) {
    L.push("[X] 오류: " + err);
  }

  return ContentService.createTextOutput(L.join("\n"));
}

function getReportById_(p) {
  var id = String(p.id || "").trim();
  var callback = String(p.callback || "").trim();

  if (!id) {
    return jsonpOut_({ ok: false, error: "missing_id" }, callback);
  }

  var cache = CacheService.getScriptCache();
  var cacheKey = "report:" + id;
  var cached = cache.get(cacheKey);

  if (cached) {
    return jsonpOut_(_nameGate_(JSON.parse(cached), p), callback);
  }

  var found = findReportRowById_(id);

  if (!found) {
    return jsonpOut_({ ok: false, error: "not_found" }, callback);
  }

  if (!found.answers) {
    return jsonpOut_(_nameGate_({
      ok: false,
      error: "empty_answers",
      id: id,
      name: found.name || "",
      grade: found.grade || ""
    }, p), callback);
  }

  var result = {
    ok: true,
    id: id,
    name: found.name || "",
    grade: found.grade || "",
    answers: found.answers || ""
  };

  cache.put(cacheKey, JSON.stringify(result), 21600);
  return jsonpOut_(_nameGate_(result, p), callback);
}

/* ── 명단 읽기 ────────────────────────────────────────────────────────
   ?action=names&callback=<함수명>  →  callback({ok:true, students:[...]})

   통합 셸(exam/hub.html)이 세 앱의 명단을 한 화면에 합쳐 보여 준다. 그런데
   여기만 읽을 창구가 없어서, KMChC 를 본 학생은 셸에 아예 안 나왔다 — 같은
   학생인데 파이널·DT 에서만 보이고 여기서는 안 보이니, 셸의 '이 학생의 전
   과목 기록' 이 반쪽이었다.

   응답 원본은 보내지 않는다. 셸에 필요한 것은 **누가 언제 봤고 리포트가
   어디 있나** 뿐이다. 문항 응답까지 실어 보내면 주소만 길어지고, 셸이 가질
   이유가 없는 것을 갖게 된다.

   개인 식별은 이름·학년까지다(이 시트에는 학교 열이 없다).

   2026-12-10: 진단 한 줄을 함께 싣는다(kmchc-11) — 유형 · 개념직관 · 보존/입자/
   변화 띠 · 신뢰도 · 굳은 오개념 이름 · 경로. hub 의 학생 카드에서 상담 때 DT
   기록 옆에 진단 한 줄을 보이려는 것이다. 응답 원본은 여전히 안 싣는다.
   이 창구는 ADMIN_TOKEN 을 넣으면 열쇠가 있어야 답한다(doGet). */
function rosterOut_(p) {
  var callback = String((p && p.callback) || "").trim();
  var out = [];

  try {
    var sh = ss_() && ss_().getSheetByName(SHEET_NAME);
    var lastRow = sh ? sh.getLastRow() : 0;

    if (sh && lastRow >= 2) {
      var lastCol = sh.getLastColumn();
      var headers = sh.getRange(1, 1, 1, lastCol).getValues()[0];
      var idCol    = headerIndex_(headers, ["ID", "id"]);
      var nameCol  = headerIndex_(headers, ["이름", "name"]);
      var gradeCol = headerIndex_(headers, ["학년", "grade"]);
      var kindCol  = headerIndex_(headers, ["구분"]);
      var timeCol  = headerIndex_(headers, ["시각", "time"]);
      var urlCol   = headerIndex_(headers, ["짧은리포트주소", "리포트주소", "short_url"]);
      var col = {
        type: headerIndex_(headers, ["유형"]), concept: headerIndex_(headers, ["개념직관"]),
        cons: headerIndex_(headers, ["보존"]), part: headerIndex_(headers, ["입자"]),
        chg: headerIndex_(headers, ["변화"]), validity: headerIndex_(headers, ["신뢰도"]),
        misc: headerIndex_(headers, ["굳은오개념"]), route: headerIndex_(headers, ["경로"])
      };
      var cell = function (r, k) { return col[k] >= 0 ? String(r[col[k]] === 0 ? 0 : (r[col[k]] || "")) : ""; };

      var rows = sh.getRange(2, 1, lastRow - 1, lastCol).getValues();

      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var nm = nameCol >= 0 ? String(r[nameCol] || "").trim() : "";
        if (!nm) continue;                       // 이름이 없으면 셸이 붙일 데가 없다
        var t = timeCol >= 0 ? r[timeCol] : null;
        out.push({
          id:    idCol   >= 0 ? String(r[idCol]   || "") : "",
          name:  nm,
          grade: gradeCol >= 0 ? String(r[gradeCol] || "") : "",
          kind:  kindCol  >= 0 ? String(r[kindCol]  || "") : "",
          link:  urlCol   >= 0 ? String(r[urlCol]   || "") : "",
          ts:    (t instanceof Date) ? t.getTime() : 0,
          type: cell(r, "type"), concept: cell(r, "concept"),
          cons: cell(r, "cons"), part: cell(r, "part"), chg: cell(r, "chg"),
          validity: cell(r, "validity"), misc: cell(r, "misc"), route: cell(r, "route")
        });
      }
    }
  } catch (err) {
    return jsonpOut_({ ok: false, error: String(err) }, callback);
  }

  return jsonpOut_({ ok: true, students: out, n: out.length }, callback);
}

function findReportRowById_(id) {
  var sh = ensureSheet_(ss_());
  var lastRow = sh.getLastRow();
  var lastCol = sh.getLastColumn();

  if (lastRow < 2) return null;

  var headers = sh.getRange(1, 1, 1, lastCol).getValues()[0];

  var idCol = headerIndex_(headers, ["ID", "id"]);
  var nameCol = headerIndex_(headers, ["이름", "name"]);
  var gradeCol = headerIndex_(headers, ["학년", "grade"]);
  var answerCol = headerIndex_(headers, ["응답원본", "answers", "answer"]);
  var linkCol = headerIndex_(headers, ["짧은리포트주소", "리포트주소", "short_url"]);

  if (idCol < 0) throw new Error("'ID' 열을 찾지 못했습니다.");
  if (answerCol < 0) throw new Error("'응답원본' 열을 찾지 못했습니다.");

  var idRange = sh.getRange(2, idCol + 1, lastRow - 1, 1);
  var finder = idRange.createTextFinder(id).matchEntireCell(true);
  var cells = finder.findAll();

  if (!cells || cells.length === 0) return null;

  var targetRow = cells[cells.length - 1].getRow();
  var row = sh.getRange(targetRow, 1, 1, lastCol).getValues()[0];

  return {
    id: String(row[idCol] || ""),
    name: nameCol >= 0 ? String(row[nameCol] || "") : "",
    grade: gradeCol >= 0 ? String(row[gradeCol] || "") : "",
    answers: answerCol >= 0 ? String(row[answerCol] || "") : "",
    link: linkCol >= 0 ? String(row[linkCol] || "") : "",
    row: targetRow
  };
}

function backfillOldReportIds() {
  var ss = ss_();
  var sh = ensureSheet_(ss);

  if (sh.getLastRow() < 2) {
    Logger.log("[안내] 기존 데이터 행이 없습니다.");
    return;
  }

  ensureHeaderAtEnd_(sh, "ID");
  ensureHeaderAtEnd_(sh, "짧은리포트주소");

  var values = sh.getDataRange().getValues();
  var headers = values[0];

  var idCol = headerIndex_(headers, ["ID", "id"]);
  var linkCol = headerIndex_(headers, ["짧은리포트주소", "리포트주소", "short_url"]);
  var answerCol = headerIndex_(headers, ["응답원본", "answers", "answer"]);
  /* 이름·학년은 이제 **주소에** 실린다(makeShortUrl_ 주석). 없으면 그냥 빈
     채로 두고 짧은 주소만 만든다 — 옛 파일에는 이름이 들어 있어서 그 리포트는
     그대로 이름이 뜬다. */
  var nameCol2  = headerIndex_(headers, ["이름", "name"]);
  var gradeCol2 = headerIndex_(headers, ["학년", "grade"]);

  if (idCol < 0) throw new Error("'ID' 열을 찾지 못했습니다.");
  if (linkCol < 0) throw new Error("'짧은리포트주소' 열을 찾지 못했습니다.");
  if (answerCol < 0) throw new Error("'응답원본' 열을 찾지 못했습니다.");

  var used = {};

  for (var r = 1; r < values.length; r++) {
    var oldId = String(values[r][idCol] || "").trim();
    if (oldId) used[oldId] = true;
  }

  var made = 0;
  var skipped = 0;
  var linked = 0;

  for (var r2 = 1; r2 < values.length; r2++) {
    var answerRaw = String(values[r2][answerCol] || "").trim();

    if (!answerRaw) {
      skipped++;
      continue;
    }

    var id = String(values[r2][idCol] || "").trim();

    if (!id) {
      do {
        id = makeReportId_();
      } while (used[id]);

      used[id] = true;
      sh.getRange(r2 + 1, idCol + 1).setValue(id);
      made++;
    }

    var nm2 = nameCol2  >= 0 ? String(values[r2][nameCol2]  || "").trim() : "";
    var gr2 = gradeCol2 >= 0 ? String(values[r2][gradeCol2] || "").trim() : "";
    sh.getRange(r2 + 1, linkCol + 1).setValue(makeShortUrl_(id, nm2, gr2));
    linked++;
  }

  SpreadsheetApp.flush();

  Logger.log("[OK] 기존 리포트 ID 생성 완료");
  Logger.log("새로 만든 ID 수: " + made);
  Logger.log("짧은 주소 생성/갱신 수: " + linked);
  Logger.log("응답원본 없음으로 건너뜀: " + skipped);
}

/* 시트에 있는데 report-data 에 파일이 **없는** 줄만 새로 발행한다.
 *
 * ⚠ 2026-12-10 부터 이미 있는 파일은 덮어쓰지 않는다(putGithubFile_). 예전에는
 *   이 함수를 돌리면 모든 파일을 새 꼴(v2, 이름 없음)로 다시 썼다 — 그러면 옛
 *   링크(주소에 이름이 없는 것)가 이름을 잃는다. 그것은 「나」이고 선생님이
 *   정할 일이다(docs/공개된-이름.md). */
function publishExistingReportsToGithub() {
  var token = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
  if (!token) throw new Error("GITHUB_TOKEN 스크립트 속성이 없습니다.");

  backfillOldReportIds();

  var sh = ensureSheet_(ss_());
  var values = sh.getDataRange().getValues();
  var headers = values[0];

  var idCol = headerIndex_(headers, ["ID", "id"]);
  var nameCol = headerIndex_(headers, ["이름", "name"]);
  var gradeCol = headerIndex_(headers, ["학년", "grade"]);
  var answerCol = headerIndex_(headers, ["응답원본", "answers", "answer"]);

  if (idCol < 0) throw new Error("ID 열 없음");
  if (answerCol < 0) throw new Error("응답원본 열 없음");

  var made = 0;
  var skipped = 0;
  var failed = 0;
  var existed = 0;
  var start = Date.now();

  for (var r = 1; r < values.length; r++) {
    if (Date.now() - start > 300000) {
      Logger.log("[안내] 실행 시간 보호를 위해 중단했습니다. 다시 실행하면 이어서 발행할 수 있습니다.");
      break;
    }

    var id = String(values[r][idCol] || "").trim();
    var answers = String(values[r][answerCol] || "").trim();

    if (!id || !answers) {
      skipped++;
      continue;
    }

    var name = nameCol >= 0 ? String(values[r][nameCol] || "") : "";
    var grade = gradeCol >= 0 ? String(values[r][gradeCol] || "") : "";

    try {
      if (saveReportJsonToGithub_(id, name, grade, answers) === "exists") { existed++; continue; }
      made++;
      Utilities.sleep(300);
    } catch (err) {
      failed++;
      Logger.log("[X] GitHub 발행 실패 row " + (r + 1) + " / ID " + id + " / " + err);
    }
  }

  Logger.log("[OK] 기존 리포트 GitHub JSON 발행 작업 완료");
  Logger.log("새로 발행: " + made);
  Logger.log("이미 있어 건드리지 않음: " + existed);
  Logger.log("건너뜀: " + skipped);
  Logger.log("실패: " + failed);
}

function publishReportJsonSafe_(id, name, grade, answers) {
  try {
    if (!answers) return { ok: false, skipped: true, reason: "empty_answers" };

    var token = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
    if (!token) return { ok: false, skipped: true, reason: "missing_github_token" };

    if (saveReportJsonToGithub_(id, name, grade, answers) === "exists") {
      return { ok: true, skipped: true, reason: "exists" };
    }
    return { ok: true };

  } catch (err) {
    Logger.log("[X] GitHub JSON 저장 실패: " + err);
    return { ok: false, error: String(err) };
  }
}

/* 저장소에 남기는 리포트 자료.
 *
 * ⚠ **이름과 학년을 여기 안 넣는다**(2026-08-11). 시트에는 그대로 있다.
 *
 *   저장소가 공개다. 예전 판(v1)은 이 파일에 실명을 넣었고, 그래서 여섯 주
 *   만에 쉰세 명의 이름·학년·응답이 주소를 몰라도 읽히는 자리에 쌓였다.
 *   이름은 makeShortUrl_ 가 **주소에** 싣는다 — 링크를 쥔 사람만 본다.
 *
 *   report.html 은 안 고친다. `name||nm` 로 파일에 이름이 없으면 주소의
 *   이름을 쓰게 원래부터 되어 있었다. 옛 파일(v1)은 이름을 그대로 들고
 *   있으므로 이미 보낸 링크도 그대로 열린다.
 */
function saveReportJsonToGithub_(id, name, grade, answers) {
  if (!id || !answers) return;

  /* name · grade 는 인자로 받지만 **파일에 안 싣는다.** 지키는 검사:
     tests/read-api.js «저장소 파일에 이름이 안 실린다» · tools/public_names.py ⑤ */
  var payloadObj = {
    id: id,
    answers: answers || "",
    savedAt: new Date().toISOString(),
    source: "KMChC-report-data-v2"
  };

  var path = REPORT_DATA_DIR + "/" + id + ".json";
  return putGithubFile_(path, JSON.stringify(payloadObj));
}

/* 파일을 **새로 만들기만** 한다. 같은 이름의 파일이 이미 있으면 손대지 않고
   "exists" 를 돌려준다(2026-12-10 · kmchc-7). 이미 학부모에게 간 리포트는 바뀌면
   안 된다. 꼭 덮어써야 하는 손작업이 생기면 opts.overwrite 를 명시한다. */
function putGithubFile_(path, text, opts) {
  var token = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
  if (!token) throw new Error("GITHUB_TOKEN 스크립트 속성이 없습니다.");

  var apiUrl = githubContentApiUrl_(path);
  var sha = githubGetFileSha_(path);
  if (sha && !(opts && opts.overwrite)) return "exists";

  var payload = {
    message: "Publish report data " + path,
    content: Utilities.base64Encode(Utilities.newBlob(text, "application/json").getBytes()),
    branch: GITHUB_BRANCH
  };

  if (sha) payload.sha = sha;

  var res = UrlFetchApp.fetch(apiUrl, {
    method: "put",
    contentType: "application/json",
    headers: githubHeaders_(),
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  var code = res.getResponseCode();
  if (code < 200 || code >= 300) {
    throw new Error("GitHub 저장 실패: " + code + " / " + res.getContentText());
  }
  return "created";
}

function githubGetFileSha_(path) {
  var apiUrl = githubContentApiUrl_(path) + "?ref=" + encodeURIComponent(GITHUB_BRANCH);

  var res = UrlFetchApp.fetch(apiUrl, {
    method: "get",
    headers: githubHeaders_(),
    muteHttpExceptions: true
  });

  var code = res.getResponseCode();
  if (code === 404) return "";
  if (code < 200 || code >= 300) {
    throw new Error("GitHub 파일 조회 실패: " + code + " / " + res.getContentText());
  }

  var obj = JSON.parse(res.getContentText());
  return obj.sha || "";
}

function githubContentApiUrl_(path) {
  return "https://api.github.com/repos/" + GITHUB_OWNER + "/" + GITHUB_REPO + "/contents/" + encodeGithubPath_(path);
}

function encodeGithubPath_(path) {
  return String(path).split("/").map(encodeURIComponent).join("/");
}

function githubHeaders_() {
  var token = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
  return {
    Authorization: "Bearer " + token,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28"
  };
}

function ensureHeaderAtEnd_(sh, headerName) {
  var lastCol = sh.getLastColumn();

  if (lastCol < 1) {
    sh.getRange(1, 1).setValue(headerName);
    sh.getRange(1, 1).setFontWeight("bold");
    return;
  }

  var headers = sh.getRange(1, 1, 1, lastCol).getValues()[0];

  for (var i = 0; i < headers.length; i++) {
    if (String(headers[i]).trim() === headerName) return;
  }

  sh.getRange(1, lastCol + 1).setValue(headerName);
  sh.getRange(1, lastCol + 1).setFontWeight("bold");
}

function headerIndex_(headers, names) {
  for (var n = 0; n < names.length; n++) {
    for (var i = 0; i < headers.length; i++) {
      if (String(headers[i]).trim() === names[n]) return i;
    }
  }
  return -1;
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function jsonpOut_(obj, callback) {
  var json = JSON.stringify(obj);

  if (/^[A-Za-z_$][0-9A-Za-z_$]*(\.[A-Za-z_$][0-9A-Za-z_$]*)*$/.test(callback || "")) {
    return ContentService
      .createTextOutput(callback + "(" + json + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return ContentService
    .createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

/* ===== 점검·유지보수용 함수 (수동 실행) ===== */

function testWrite() {
  var saved = appendData_({
    ts: new Date(),
    name: "테스트",
    grade: "중1",
    demo: 1,

    interest_stage: 2,
    efficacy_stage: 2,
    metacog_stage: 2,
    value_intern: 50,
    lean: 0,
    approach_top: "deep",
    type: "SBTM",
    concept: 50,

    intu_cons: "양호",
    intu_part: "흔들림",
    intu_chg: "양호",

    ax_phenom: 30,
    ax_symbol: 70,
    ax_quant: 50,
    ax_lab: 20,
    ax_general: 50,

    validity_tag: "고신뢰",
    sd: 4,
    overclaim: 0,
    inconsistency: 0,
    attentionFail: 0,
    straightLine: 0,
    tooFast: 0,

    elapsed: 600,
    answers: ""
  });

  Logger.log("[OK] 테스트 행 기록");
  Logger.log("ID: " + saved.id);
  Logger.log("짧은리포트주소: " + saved.shortUrl);
  Logger.log("GitHub: " + JSON.stringify(saved.github));
}

function checkSheetNames() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  Logger.log(ss.getSheets().map(function(s) { return s.getName(); }));
}

function testGetFirstId() {
  var sh = ensureSheet_(ss_());
  var values = sh.getDataRange().getValues();

  if (values.length < 2) {
    Logger.log("[안내] 데이터 행이 없습니다.");
    return;
  }

  var headers = values[0];
  var idCol = headerIndex_(headers, ["ID", "id"]);

  if (idCol < 0) {
    Logger.log("[X] ID 열 없음");
    return;
  }

  for (var r = 1; r < values.length; r++) {
    var id = String(values[r][idCol] || "").trim();

    if (id) {
      var found = findReportRowById_(id);
      Logger.log("[OK] 첫 번째 ID 조회 테스트");
      Logger.log("ID: " + id);
      Logger.log("이름: " + found.name);
      Logger.log("학년: " + found.grade);
      Logger.log("응답원본 길이: " + String(found.answers || "").length);
      Logger.log("짧은리포트주소: " + makeShortUrl_(id));
      return;
    }
  }

  Logger.log("[안내] ID가 있는 행이 없습니다.");
}

function testGithubToken() {
  var token = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
  if (!token) throw new Error("GITHUB_TOKEN 스크립트 속성이 없습니다.");

  var testId = "test_" + new Date().getTime();
  putGithubFile_(REPORT_DATA_DIR + "/" + testId + ".json", JSON.stringify({ ok: true, id: testId, savedAt: new Date().toISOString() }));
  Logger.log("[OK] GitHub 저장 테스트 성공: " + REPORT_DATA_DIR + "/" + testId + ".json");
}
