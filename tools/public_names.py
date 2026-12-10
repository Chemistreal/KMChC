#!/usr/bin/env python3
"""**공개 저장소에 남의 실명이 실려 있나**를 잰다.

왜 이 자가 있나
---------------
2026-08-11 에 네 저장소를 한꺼번에 재어 보니, 실명이 나온 곳은 여기 하나였다.

    exam            0곳 (나온 것은 '홍길동' 뿐이었다)
    DT              0곳 (109개가 걸렸지만 '옥텟규칙 · 몰질량' 같은 말이었다)
    study64-report  0곳
    KMChC           두 곳 — 아래

  ① 리포트링크생성기.html  열아홉 명. 이름·학년·유형에 **응답 원본까지.**
     한 파일에 33,462자, 그 화면 전체의 79%였다. 링크를 만들려고 시트에서
     한 번 붙여넣은 것이 그대로 굳었다. 지웠다 — **지워도 아무것도 안 깨진다.**
     이미 보낸 링크는 문자열이고, 이 화면이 스스로 안내하는 길은 붙여넣기다.

  ② report-data/*.json  쉰여덟 장 가운데 이름이 실린 것 쉰여섯, 사람 쉰셋.
     (나머지 둘은 이름 칸이 비었거나 `test` 다. 쉰셋은 이름 하나와
      그 뒤에 괄호를 단 것을 한 사람으로 센 값이다 — 같은 반 동명이인이라
      선생님이 손으로 갈라 적어 두셨다.)
     `{id, name, grade, answers, savedAt}` — 이건 **지우면 안 된다.**
     Apps Script 가 저장할 때마다 여기에 한 장씩 넣고, 학부모에게 간 링크
     (`report.html?id=…`)가 바로 이 파일을 읽는다. 지우면 이미 보낸 리포트가
     그 자리에서 깨진다. 그래서 이 자는 **여기는 안 막는다.**

     ⚠ 다만 이건 **막을 자리가 아니라 고칠 자리다.** 재어 보니 report.html 은
       이미 `?n=` 을 받게 되어 있고(1252줄), 파일에 이름이 없으면 주소의
       이름으로 넘어간다. 즉 **이름을 파일에서 빼고 링크에 실으면**, 공개 파일
       에는 익명 응답만 남고 이름은 링크를 쥔 사람만 본다. 화면은 안 고쳐도
       된다 — Apps Script 와 링크 만드는 곳만 고치면 된다.
       옛 쉰여덟 장은 이미 `&n=` 없이 나갔으니, 거기서 이름을 빼면 그 리포트만
       이름을 잃는다. 그 맞바꿈은 **사람이 정한다** → docs/공개된-이름.md.

이 자가 막는 것
---------------
`report-data/` **말고 다른 곳**에 실명이 나오면 빨간불. ①이 굳었을 때 이 자가
있었으면 그날 걸렸다. 없으면 여섯 달 뒤에 스무 번째가 조용히 붙는다.

한계 — **자는 자다.** 한글 두세 자를 다 사람 이름으로 볼 수는 없어서, 사람
이름이 놓이는 **꼴**만 본다. 그 꼴 밖에 적힌 이름은 이 자가 못 본다. 재는 것과
막는 것은 다르다. 지금 보는 꼴은 넷이다.

  ① 자료 칸 `"name"` · `"n"` · `"이름"` 에 든 값
  ② 따옴표 없는 키 `name:"…"` 바로 뒤에 학년(`grade:"중2"`)이 붙은 것
  ③ 화면 글 `○○○ 학생 · 중2`
  ④ **응답 원본(b64)** 이 report-data 의 실제 응답과 90% 넘게 같은 것
  ⑥ report-data 에 실린 이름이 다른 파일에 **낱말로** 나오는 것(꼴과 상관없이)

⚠ ②~④ 는 2026-12-10 에 더했다. 점검에서 리포트_고급_미리보기.html 과
  배포전점검.js 가 실제 학생 둘의 이름·응답을 **따옴표 없는 키 · 화면 글 ·
  b64** 로 품고 있었는데, ① 만 보던 이 자는 "적어 둔 자리 밖에는 실명이 없다" 로
  초록을 냈다. 이름을 b64 안에 넣으면 이름 칸이 없어도 그 학생의 응답은 그대로다 —
  그래서 ④ 는 이름이 아니라 **응답**으로 맞춘다.

그리고 report-data/ 안에서도 하나를 더 본다 —
  ⑤ 선생님이 「가」로 정한 날(2026-08-11) **뒤에** 이름을 싣고 올라온 옛 꼴(v1)
     파일. 저장소의 .gs 는 그날 고쳐졌는데 운영 Apps Script 가 옛 판으로 남아,
     그 뒤 제출이 모두 이름을 실은 채 올라왔다. 새 꼴(v2)이 한 장도 없으니 v2 만
     보던 자는 볼 것이 없어 초록이었다. ⑤ 는 **가장 최근 파일**이 여전히 옛
     꼴이면 빨간불이다 — 운영 서버가 아직 옛 판이라는 뜻이다. 이미 올라온 파일은
     **지우지 않고 세기만** 한다(이미 보낸 링크가 읽는다 · 「나」와 같은 물음이라
     선생님이 정한다).

    python3 tools/public_names.py           # 어디에 몇 명이 실려 있나
    python3 tools/public_names.py --check   # 적어 둔 자리 밖에 실명이 나오면 빨간불
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 자료 칸에 든 값만 본다. 문장 속 이름은 이 자가 못 본다(위 한계).
#
# ⚠ 값 **전체**가 이름일 때만 세면 안 된다. 처음에 `"…"` 로 닫아 두었더니
#   이름 뒤에 괄호를 단 한 장이 통째로 안 보였다. 같은 반에 같은 이름이
#   둘이라 손으로 갈라 적어 두신 것인데, 갈라 적을 만큼 신경 쓴 이름일수록
#   이 자한테서 숨는 꼴이었다. 그래서 **값 앞머리의 한글만** 본다.
NAME = re.compile(r'"(?:n|name|이름)"\s*:\s*"\s*([가-힣]{2,4})(?![가-힣])')
# ② 따옴표 없는 키. 그냥 `name:"…"` 만 보면 유형 이름(`name:"현상 탐험가"`)·
#   트랙 이름(`name:"과학고"`)이 줄줄이 걸린다 — 시끄러운 자는 아무도 안 본다.
#   사람 이름은 **학년과 붙어 다닌다.** 미리보기가 그랬다: `{name:"…",grade:"중2"}`.
NAME_BARE = re.compile(r'(?<![\w$"\'])(?:n|name|이름)\s*:\s*["\']\s*([가-힣]{2,4})'
                       r'(?![가-힣])[^"\'\n]{0,12}["\']\s*,\s*["\']?(?:g|grade|학년)["\']?\s*:'
                       r'\s*["\'](?:초|중|고)\d')
# ③ 화면 글. 리포트 머리의 `○○○ 학생 · 중2` 꼴.
NAME_TEXT = re.compile(r'([가-힣]{2,4}) 학생 · (?:초|중|고)\d')
# ④ 응답 원본 b64. data:…;base64, 그림은 뺀다.
B64 = re.compile(r'(?<!base64,)(?<![A-Za-z0-9+/])([A-Za-z0-9+/]{400,}={0,2})')

# 실명이 있어도 되는 자리와 **까닭.** 비워 두면 이 자는 늘 빨간불이고,
# 늘 빨간불이면 아무도 안 본다.
ALLOWED = {
    'report-data/': '학부모에게 간 report.html?id= 링크가 이 파일을 읽는다. '
                    '지우면 이미 보낸 리포트가 깨진다 — 고칠 자리이지 막을 자리가 아니다',
}

# 사람이 아닌데 걸리는 말. 걸린 것을 **눈으로 보고 하나씩** 적는다.
#
# ⚠ 처음에는 '…성 · …율 · …수 · …점 으로 끝나면 화학 용어' 같은 규칙으로
#   걸렀다. 그랬더니 그렇게 끝나는 **학생 넷**이 용어로 걸러져
#   쉰셋이 마흔아홉으로 줄었다. 실명을 세는 자가 실명을 못 보면 그 자는
#   없는 것보다 나쁘다 — 세었다는 안심만 준다. 그래서 짐작으로 거르지 않는다.
#   여기 적힌 것만 뺀다. 늘어나면 사람이 한 번 더 보게 된다.
NOT_A_PERSON = {
    '홍길동', '김철수', '이영희',            # 예시로 쓰는 이름
    '가상',                                  # 시험(tests/send.js · pdf.js)의 가상 학생 — 사람 이름이 아니다
    '테스트', '테스트갑', '가나중',          # .gs 의 testWrite · tests/read-api.js 의 가짜 학생
    '데모', '샘플학생',                      # report-data 에 시험 제출로 남은 «이름». 화면 낱말이기도 하다
    '문제지', '안내문', '오답노트', '해설', '챌린지', '일반화학',
}


def tracked():
    """git 이 아는 파일. **-z 로 받는다.**

    [한 번 틀렸던 곳] 처음에는 `git ls-files` 를 그냥 읽었다. git 은 한글 이름을
    따옴표에 넣어 `"\\352\\264\\200…"` 로 내주기 때문에, 그 이름의 파일이 통째로
    검사에서 빠졌다. 그래서 이 저장소에서 **가장 많이 실려 있던 화면**
    (리포트링크생성기.html, 열아홉 명)이 '0곳' 으로 나왔다.
    자가 못 본 것과 거기 없는 것은 다르다.

    [또 한 번] 그다음엔 `--cached` 만 보았다. 그래서 **아직 담지 않은 새 파일**
    은 안 보였고, 손에서는 초록인데 커밋하자마자 판이 빨간불이 났다 — 이 자를
    만들며 쓴 문서와 주석이 딱 그렇게 걸렸다. 담긴 것과 담을 것을 같이 본다."""
    out = subprocess.run(['git', 'ls-files', '-z',
                          '--cached', '--others', '--exclude-standard'],
                         cwd=ROOT, capture_output=True, text=True).stdout
    return sorted(set(f for f in out.split('\0') if f))


SKIP_EXT = ('.png', '.jpg', '.jpeg', '.gif', '.svg', '.pdf', '.woff', '.woff2',
            '.zip', '.ico')


def names_in(src):
    """이 글의 자료 칸에 실려 있다고 자가 보는 사람 이름들.

    tools/lie_check.py 가 이 함수에 참·거짓 예시를 먹인다. 위에 적어 둔 두 번의
    실수(사람을 용어로 삼킨 것 · 괄호 붙은 이름을 못 본 것)와 2026-12-10 의
    세 번째(따옴표 없는 키 · 화면 글을 못 본 것)가 거기 박혀 있다."""
    got = set(NAME.findall(src)) | set(NAME_BARE.findall(src)) | set(NAME_TEXT.findall(src))
    return {n for n in got if n not in NOT_A_PERSON}


def _decode_answers(b):
    """b64 한 덩이를 응답 사전으로 풀어 본다. 못 풀면 None."""
    import base64
    import json
    try:
        raw = base64.b64decode(b + '=' * (-len(b) % 4))
        j = json.loads(raw.decode('utf-8'))
    except Exception:
        return None
    if not isinstance(j, dict):
        return None
    j = {k: v for k, v in j.items() if not k.startswith('_')}
    return j if len(j) >= 30 else None


def known_answers():
    """report-data 의 실제 응답들 — {파일: 응답 사전}."""
    import json
    out = {}
    d = os.path.join(ROOT, 'report-data')
    if not os.path.isdir(d):
        return out
    for f in sorted(os.listdir(d)):
        try:
            j = json.load(open(os.path.join(d, f), encoding='utf-8'))
        except Exception:
            continue
        a = _decode_answers(str(j.get('answers') or ''))
        if a:
            out[f] = a
    return out


def known_names():
    """report-data 에 실린 이름들(값 앞머리의 한글). ⑥ 에 쓴다."""
    import json
    out = set()
    d = os.path.join(ROOT, 'report-data')
    if not os.path.isdir(d):
        return out
    for f in os.listdir(d):
        try:
            j = json.load(open(os.path.join(d, f), encoding='utf-8'))
        except Exception:
            continue
        m = re.match(r'\s*([가-힣]{2,4})(?![가-힣])', str(j.get('name', '')))
        if m and m.group(1) not in NOT_A_PERSON:
            out.add(m.group(1))
    return out


def known_names_in(src, names):
    """⑥ report-data 에 실린 이름이 이 글에 **낱말로** 나오는가(앞뒤가 한글이 아닐 때).

    tests/read-api.js 가 그랬다 — 시험용 시트 줄 `['r1', …, '○○○', '2', …]` 에
    실제 학생 이름을 썼다. 키도 학년도 없어 ①~③ 은 못 본다. 그래서 꼴이 아니라
    **이미 아는 이름**으로 맞춘다."""
    return {n for n in names if re.search(r'(?<![가-힣])' + re.escape(n) + r'(?![가-힣])', src)}


def same_answers(src, known, at_least=0.9):
    """이 글에 박힌 b64 가운데 실제 학생 응답과 **at_least 넘게 같은** 것의 수.

    글자 그대로 같은지가 아니라 **문항별로** 맞춘다. 미리보기에 박혀 있던 것은
    99문항 중 98문항이 같았다 — 한 칸만 달라도 글자 비교는 못 잡는다."""
    hits = 0
    for b in B64.findall(src):
        a = _decode_answers(b)
        if not a:
            continue
        for k in known.values():
            common = [q for q in a if q in k]
            if len(common) >= 30 and sum(1 for q in common if a[q] == k[q]) / len(common) >= at_least:
                hits += 1
                break
    return hits


def scan():
    """파일 → 그 안에서 자료 칸에 실린 사람 이름들(+ 실제 응답과 같은 b64 는
    `〔응답 b64 N개〕` 라는 표지로 함께 센다 — 이름이 없어도 그 학생의 것이다)."""
    hits = {}
    known = kn = None
    for f in tracked():
        if f.endswith(SKIP_EXT) or f.startswith('node_modules/'):
            continue
        try:
            s = open(os.path.join(ROOT, f), encoding='utf-8', errors='ignore').read()
        except OSError:
            continue
        ns = names_in(s)
        if not allowed_for(f):
            if kn is None:
                kn = known_names()
            ns = set(ns) | known_names_in(s, kn)
        if not allowed_for(f) and B64.search(s):
            if known is None:
                known = known_answers()
            n = same_answers(s, known)
            if n:
                ns = set(ns) | {'〔응답 b64 %d개〕' % n}
        if ns:
            hits[f] = ns
    return hits


def v2_with_names():
    """**앞으로 쌓이는 것**에 이름이 다시 들어갔는지 본다.

    2026-08-11 에 선생님이 「가」로 정하셨다 — 앞으로 저장되는 것부터 이름을
    파일에서 빼고 링크에 싣는다. Apps Script 가 `source: …-v2` 로 적는다.

    ALLOWED 는 `report-data/` 를 통째로 봐주기 때문에, 이 자리만은 따로 본다.
    안 그러면 어느 날 Apps Script 를 되돌려도 이 검사는 조용하다 —
    **적어 둔 자리는 안 보는 자리가 되기 쉽다.**

    옛 파일(v1)은 이름을 들고 있어야 한다. 이미 학부모 손에 간 링크가
    `&n=` 없이 나갔으므로, 거기서 이름을 빼면 그 리포트만 이름을 잃는다."""
    import json
    bad = []
    d = os.path.join(ROOT, 'report-data')
    if not os.path.isdir(d):
        return bad
    for f in sorted(os.listdir(d)):
        if not f.endswith('.json'):
            continue
        try:
            j = json.load(open(os.path.join(d, f), encoding='utf-8'))
        except Exception:
            continue
        if not str(j.get('source', '')).endswith('-v2'):
            continue
        got = [k for k in ('name', 'grade') if str(j.get(k, '')).strip()]
        if got:
            bad.append((f, got))
    return bad


# 선생님이 「가」로 정한 날의 **다음 날**. 이날부터 저장되는 것은 새 꼴(v2)이어야 한다.
DECIDED = '2026-08-12'


def late_v1():
    """⑤ 「가」 뒤에 이름을 싣고 올라온 옛 꼴 파일.

    돌려주는 것: (뒤에 올라온 옛 꼴 [(파일, savedAt)], 그중 **가장 최근 새 꼴보다도
    뒤**인 것). 둘째가 비어 있지 않으면 운영 서버가 아직(또는 다시) 옛 판이다.

    ⚠ 2026-12-10 점검에서 찾았다. 저장소의 .gs 는 08-11 에 고쳐졌는데 운영 Apps
      Script 는 옛 판이라, 그 뒤 제출 열네 장이 모두 이름을 실은 채 공개 저장소에
      올라왔다. 문서는 "했다", 자는 초록 — v2 가 0장이라 볼 것이 없어서였다.
      **볼 것이 없어서 초록인 자는 거짓말하는 자다.**
    지우지 않는다. 이미 보낸 링크가 이 파일을 읽고(옛 서버는 주소에 이름을 안
    싣는다), 이름을 빼는 것은 「나」와 같은 물음이라 선생님이 정한다."""
    import json
    d = os.path.join(ROOT, 'report-data')
    if not os.path.isdir(d):
        return [], []
    old, newest_v2 = [], ''
    for f in sorted(os.listdir(d)):
        if not f.endswith('.json'):
            continue
        try:
            j = json.load(open(os.path.join(d, f), encoding='utf-8'))
        except Exception:
            continue
        at = str(j.get('savedAt', ''))
        if str(j.get('source', '')).endswith('-v2'):
            newest_v2 = max(newest_v2, at)
            continue
        if at >= DECIDED and str(j.get('name', '')).strip():
            old.append((f, at))
    still = [x for x in old if x[1] > newest_v2]
    return old, still


def allowed_for(path):
    for pre, why in ALLOWED.items():
        if path.startswith(pre):
            return why
    return None


def main():
    check = '--check' in sys.argv
    hits = scan()
    ok, bad = {}, {}
    for f, ns in hits.items():
        (ok if allowed_for(f) else bad)[f] = ns

    for pre, why in ALLOWED.items():
        fs = [f for f in ok if f.startswith(pre)]
        names = set().union(*[ok[f] for f in fs]) if fs else set()
        print('  적어 둔 자리  %-16s %3d장 · 이름 %3d개' % (pre, len(fs), len(names)))
        print('                %s' % why)

    back = v2_with_names()
    if back:
        print('\n새로 쌓이는 파일(v2)에 이름이 **다시** 들어갔다 — %d장' % len(back))
        for f, ks in back[:8]:
            print('  report-data/%-34s %s' % (f, ' · '.join(ks)))
        print('\n선생님이 「가」로 정하신 것은 "앞으로 것부터 이름을 파일에서 빼고')
        print('링크에 싣는다" 였다. Apps Script 의 saveReportJsonToGithub_ 를 본다.')
        return 1 if check else 0
    print('  새로 쌓이는 파일(v2)  이름 없음 — 이름은 링크에 실린다')

    late, still = late_v1()
    if late:
        print('\n「가」(2026-08-11) 뒤에 이름을 싣고 올라온 옛 꼴(v1) 파일 — %d장' % len(late))
        print('  처음 %s · 마지막 %s' % (min(x[1] for x in late)[:10], max(x[1] for x in late)[:10]))
        print('  지우지 않는다 — 이미 보낸 링크가 읽는다. 이름을 뺄지는 「나」와 같은')
        print('  물음이라 선생님이 정한다(docs/공개된-이름.md).')
    if still:
        print('\n⚠ 가장 최근에 올라온 파일이 아직 **옛 꼴(v1 · 이름 있음)** 이다 — %d장이' % len(still))
        print('  새 꼴(v2) 이 마지막으로 올라온 뒤에 왔다. **운영 Apps Script 가 옛 판이다.**')
        print('  저장소의 .gs 를 배포해야 한다 → AUTODEPLOY.md 「지금 해야 할 일」.')
        if check:
            print('\nFAIL')
            return 1

    if not bad:
        print('\n적어 둔 자리 밖에는 실명이 없다.')
        return 0

    total = set().union(*bad.values())
    print('\n적어 두지 않은 자리에 실명이 실려 있다 — %d장 · 이름 %d개'
          % (len(bad), len(total)))
    for f, ns in sorted(bad.items(), key=lambda x: -len(x[1])):
        kb = os.path.getsize(os.path.join(ROOT, f)) / 1024
        print('  %3d명  %-42s %7.0fKB  %s'
              % (len(ns), f, kb, ' · '.join(sorted(ns)[:4])))
    print('\n이 저장소는 공개다 — 주소를 몰라도 GitHub 에서 그냥 읽힌다.')
    print('걷어내든지, 남겨야 할 까닭이 있으면 tools/public_names.py 의')
    print('ALLOWED 에 **까닭과 함께** 적는다. 사람이 아닌 말이 걸렸으면')
    print('NOT_A_PERSON 에 적는다.')
    return 1 if check else 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except BrokenPipeError:
        os._exit(0)
