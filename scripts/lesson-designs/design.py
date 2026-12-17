"""Render the published lesson JSON in content/ into docs/lesson-designs/<slug>.md
(the 부록 A design template, filled in), adding the per-lesson ✍️ tips from tips.py.

Usage (from anywhere): python3 scripts/lesson-designs/design.py
Python 3 standard library only. Exits non-zero if a ✎ caption exceeds 24 chars x 3 lines."""
import json, re, sys, importlib, os

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(REPO, 'docs/lesson-designs')
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(__file__))
TIPS = importlib.import_module('tips').TIPS

BL = {'g1-2': '1–2학년', 'g3-4': '3–4학년', 'g5-6': '5–6학년'}
NOTE_KIND = {'tip': '팁', 'answer': '정답', 'misconception': '오개념 대처', 'materials': '준비물',
             'timing': '시간', 'safety': '안전', 'differentiation': '수준별 지도'}
CAM = {'front': '앞', 'iso': '비스듬히', 'top': '위', 'side-left': '왼쪽 옆', 'side-right': '오른쪽 옆', 'back': '뒤', 'overview': '전체'}
KIND = {'intro': '도입', 'observe': '관찰', 'assemble': '조립', 'experiment': '실험', 'explain': '정리', 'quiz': '확인 문제', 'wrapUp': '마무리'}
QTYPE = {'multipleChoice': '객관식', 'trueFalse': '○✕', 'ordering': '순서 맞추기', 'imageSelect': '사진 고르기'}
VKIND = {'categorical': '고르기', 'number': '수', 'count': '세기', 'rating': '느낌 점수'}
BUILD_UNIT = {'student': '1인 1세트', 'pair': '2인 1세트', 'group': '모둠 1세트'}
LAB = {'making': '만들기 실험실', 'insect': '곤충 실험실', 'plant': '식물 실험실', 'animal': '동물 실험실'}
ANCHOR = {'head': '머리', 'thorax': '가슴', 'abdomen': '배', 'antennae': '더듬이 2개', 'eyes': '눈', 'legs': '다리 전체',
          'cephalothorax': '머리가슴', 'pedipalps': '더듬이다리', 'spinnerets': '실젖',
          # bean (plant lab)
          'seed': '씨', 'seed-coat': '씨껍질', 'hilum': '배꼽', 'root': '뿌리', 'soil': '반투명한 흙', 'stem': '줄기',
          'cotyledons': '떡잎 2장', 'leaves': '본잎', 'flowers': '꽃', 'pods': '꼬투리', 'seeds': '열린 꼬투리 속 씨',
          # fish and bird (animal lab)
          'mouth': '입', 'gills': '아가미 덮개', 'body': '몸', 'scales': '몸 겉의 비늘', 'fins': '지느러미 전체',
          'fin-tail': '꼬리지느러미', 'beak': '부리', 'feathers': '몸과 날개의 깃털', 'wings': '날개 2개', 'tail': '꼬리',
          'feet': '발'}
SPECIMEN = {'procedural:insect?variant=ant': '곤충 — 개미 (날개 없음)', 'procedural:spider': '거미',
            'procedural:bean?stage=seed': '강낭콩 — 씨', 'procedural:bean?stage=germinating': '강낭콩 — 뿌리가 나온 씨',
            'procedural:bean?stage=sprout': '강낭콩 — 싹', 'procedural:bean?stage=seedling': '강낭콩 — 어린 강낭콩',
            'procedural:bean?stage=flowering': '강낭콩 — 꽃이 핀 강낭콩',
            'procedural:bean?stage=fruiting': '강낭콩 — 꼬투리가 달린 강낭콩',
            'procedural:fish': '물고기 (물속 배경)', 'procedural:bird': '새 (두 다리로 선 모습)'}

parts_ko = json.load(open(f'{REPO}/content/catalogs/making-parts.ko.json'))['names']
concepts = {c['id']: c for c in json.load(open(f'{REPO}/content/concepts.json'))['concepts']}


def eul_reul(word):
    """Object particle: 을 after a final consonant (받침), else 를."""
    c = word[-1:] if word else ''
    return '을' if '가' <= c <= '힣' and (ord(c) - 0xAC00) % 28 else '를'


def tx(v, band=None):
    if v is None: return ''
    if isinstance(v, str): return v
    if band and band in v: return v[band]
    return v.get('all', v.get('ko', next(iter(v.values()))))


def pname(pid):
    n = parts_ko.get(pid, pid)
    return tx(n)


class R:
    def __init__(self, L, slug):
        self.L, self.slug = L, slug
        self.bands = L['gradeBands']
        self.t = TIPS[slug]
        self.alias = self.t.get('alias', {})
        self.out = []
        self.used_tips = set()
        self.captions = []
        self.mc = {m['id']: m for m in L.get('misconceptions', [])}

    def w(self, s=''): self.out.append(s)

    def tip(self, key):
        lines = self.t['tips'].get(key)
        if not lines: return
        self.used_tips.add(key)
        self.w()
        self.w('> ✍️ **작성 팁**')
        for l in lines: self.w(f'> - {l}')
        self.w()

    def onlyb(self, el):
        b = el.get('bands') if isinstance(el, dict) else None
        if not b or set(b) >= set(self.bands): return ''
        return ' (' + ', '.join(BL[x] for x in b) + '만)'

    def bt(self, v, bands=None):
        """Single string if uniform across bands, else list of (label, text)."""
        bands = bands or self.bands
        vals = [(b, tx(v, b)) for b in bands]
        if len({x for _, x in vals}) == 1: return vals[0][1]
        return [(BL[b], x) for b, x in vals]

    def field(self, label, v, mark='', bands=None, indent=''):
        r = self.bt(v, bands)
        if isinstance(r, str):
            self.w(f'{indent}- {mark}{label}: {r}')
        else:
            self.w(f'{indent}- {mark}{label}:')
            for b, x in r: self.w(f'{indent}  - {b}: {x}')

    def cap(self, where, v, bands):
        for b in bands:
            self.captions.append((self.slug, where, b, tx(v, b)))

    def al(self, iid): return self.alias.get(iid, iid)

    def port(self, inst, port):
        if port.startswith('hole-'): return f'{self.al(inst)} {port[5:]}번 구멍'
        if port in ('hub', 'hub-0'): return f'{self.al(inst)} 가운데 구멍'
        if port.startswith('hub-'): return f'{self.al(inst)} 가운데에서 {port[4:]}칸 떨어진 구멍'
        if port == 'slot': return f'{self.al(inst)} 홈'
        if port == 'stack': return f'{self.al(inst)} 뒤에 겹쳐'
        m = re.match(r'([ab])(2?)-(\d+)', port)
        if m:
            rail = '앞' if m.group(1) == 'a' else '뒤'
            row = ' 둘째 줄' if m.group(2) else ''
            return f'{self.al(inst)} {rail} 레일{row} {m.group(3)}번 구멍'
        return f'{self.al(inst)} {port}'

    def goal(self, g, indent=''):
        if g.get('removeParts'):
            self.w(f'{indent}- 빼는 부품: ' + ', '.join(self.al(i) for i in g['removeParts']))
        if g.get('addParts'):
            self.w(f'{indent}- 새로 넣는 부품:')
            for p in g['addParts']:
                self.w(f'{indent}  - {self.al(p["instanceId"])} = {pname(p["partId"])}')
        groups = {}
        for c in g.get('connections', []):
            a = c['a']['instanceId']
            desc = self.port(c['b']['instanceId'], c['b']['portId'])
            if c.get('orient') == 1: desc += ' (세워서)'
            groups.setdefault(a, []).append(desc)
        if groups:
            self.w(f'{indent}- 연결:')
            for a, ds in groups.items():
                self.w(f'{indent}  - {self.al(a)} → ' + ' + '.join(ds))
        if g.get('camera'): self.w(f'{indent}- 화면 시점: {CAM.get(g["camera"], g["camera"])}')

    def hints(self, s):
        hs = s.get('hints') or []
        if not hs: return
        self.w('- 힌트:')
        for h in hs: self.w(f'  - {h["level"]}단계{self.onlyb(h)}: {tx(h["text"])}')

    def notes(self, ns, label='교사용 메모'):
        if not ns: return
        self.w(f'- {label}:')
        for n in ns:
            extra = ''
            if n.get('misconceptionId'): extra = f' (관련 오개념: {tx(self.mc[n["misconceptionId"]]["belief"])})'
            self.w(f'  - ({NOTE_KIND[n["kind"]]}){self.onlyb(n)} {tx(n["text"])}{extra}')

    def steptitle(self, s):
        r = self.bt(s['title'], s.get('bands') or self.bands)
        return r if isinstance(r, str) else ' / '.join(f'{b}: {x}' for b, x in r)

    def render(self):
        L = self.L
        title = tx(L['title'])
        self.w(f'# 수업 설계서 — {title}')
        self.w()
        if L['status'] != 'published':
            self.w('> ⚠️ **초안 — 아직 공개 전인 수업입니다.**')
            self.w('> 실제 사이트에는 보이지 않고, 미리보기 빌드에서만 열립니다. 아래 확인이 끝나기 전까지 내용이 바뀔 수 있습니다.')
            for l in self.t['pending']: self.w(f'> - {l}')
            self.w()
        kindword = '공개 레슨' if L['status'] == 'published' else '초안 레슨'
        self.w(f'[부록 A 템플릿](../content-authoring-guide.ko.md#부록-a-수업-설계-템플릿)을 실제 {kindword} `{L["id"]}`의 내용으로 모두 채운 예시입니다. 문장은 앱에 들어 있는 그대로 옮겼습니다. ✍️ 작성 팁은 왜 이렇게 썼는지 설명합니다. ✎ 칸은 발표 화면의 자막이 되며 한 줄 24자 × 3줄 안에 들어갑니다.')
        self.w()
        self.w('[← 수업 설계 예시 목록](README.md)')
        self.w()
        # 0
        self.w('## 0. 기본 정보')
        self.w(f'- 실험실: {LAB[L["labId"]]}')
        self.field('제목', L['title'])
        self.field('핵심 질문', L['keyQuestion'])
        self.field('요약 (교사용)', L['summary'])
        self.w('- 수준: ' + ', '.join(BL[b] for b in self.bands))
        self.w(f'- 기본 수업 시간: {L["defaultMinutes"]}분')
        steps = {s['id']: s for s in L['steps']}
        plans = []
        for p in L.get('sessionPlans', []):
            if p['minutes'] == L['defaultMinutes'] and not p.get('skipStepIds') and not p.get('durationOverrides'): continue
            bits = [f'{self.short(steps[k])} {v}분' for k, v in (p.get('durationOverrides') or {}).items()]
            bits += [f'{self.short(steps[k])} 건너뛰기' for k in p.get('skipStepIds') or []]
            plans.append(f'{p["minutes"]}분이면 ' + ', '.join(bits))
        self.w('- 다른 시간 계획: ' + ('; '.join(plans) if plans else '없음'))
        pre = L.get('prerequisites') or []
        self.w('- 먼저 하면 좋은 레슨: ' + (', '.join(self.lesson_title(x) for x in pre) if pre else '없음'))
        nxt = next((s.get('nextLessonId') for s in L['steps'] if s['kind'] == 'wrapUp'), None)
        self.w('- 다음 레슨: ' + (self.lesson_title(nxt) if nxt else '없음'))
        self.w('- 관련 개념: ' + ', '.join(tx(concepts[c]['name']) for c in L.get('concepts', [])))
        self.tip('info')
        # 1
        self.w('## 1. 학습 목표')
        self.w('| 번호 | 목표 | 해당 수준 |')
        self.w('|---|---|---|')
        for i, o in enumerate(L['objectives'], 1):
            r = self.bt(o['text'], o.get('bands') or self.bands)
            text = r if isinstance(r, str) else '<br>'.join(f'{b}: {x}' for b, x in r)
            self.w(f'| {i} | {text} | {self.onlyb(o).strip(" ()").replace("만", "") or "전체"} |')
        self.tip('objectives')
        # 2
        self.w('## 2. 교육과정 연결')
        self.w('| 학년군 | 교과 | 영역 | 성취기준 코드 | 핵심/심화 | 메모 |')
        self.w('|---|---|---|---|---|---|')
        for c in L['curriculumLinks']:
            note = tx(c.get('note'))
            m = re.search(r'\[[^\]]+\](?:~\[[^\]]+\])?', note)
            code = f'{m.group(0)} — 2차 자료로만 확인, 원문 미확인' if m else '미확인 — NCIC 원문 확인 필요'
            self.w(f'| {BL["g" + c["gradeGroup"]]} | {c["subject"]} | {c.get("area", "")} | {code} | {"핵심" if c["alignment"] == "core" else "심화"} | {note} |')
        self.tip('curriculum')
        # 3
        self.w('## 3. 준비물과 안전')
        k = L.get('kit')
        if k:
            self.w(f'- 모둠 단위: {BUILD_UNIT[k["buildUnit"]]}')
            self.w('- 키트 부품: ' + ', '.join(f'{pname(p["partId"])} {p["qty"]}개' for p in k['parts']))
            ex = k.get('extraMaterials') or []
            self.w('- 키트 밖 준비물: ' + (', '.join(f'{tx(e["name"])} {e.get("qty", "")}'.strip() for e in ex) if ex else '없음'))
        else:
            self.w('- 키트: 쓰지 않음 (화면의 3D 표본만으로 진행)')
        self.w('- 안전 수칙:')
        for s in L.get('safety', []): self.w(f'  - {tx(s)}')
        self.tip('kit')
        # 4
        self.w('## 4. 오개념')
        self.w('| 잘못된 생각 | 바른 설명 | 어느 단계에서 바로잡나 |')
        self.w('|---|---|---|')
        for m in L['misconceptions']:
            self.w(f'| {tx(m["belief"])} | {tx(m["correction"])} | {self.where_mc(m["id"])} |')
        self.tip('misconceptions')
        # 5
        self.w('## 5. 레슨 전체 교사용 메모')
        ns = L.get('teacherNotes') or []
        if ns:
            self.w('| 종류 | 내용 | 해당 수준 |')
            self.w('|---|---|---|')
            for n in ns:
                self.w(f'| {NOTE_KIND[n["kind"]]} | {tx(n["text"])} | {self.onlyb(n).strip(" ()").replace("만", "") or "전체"} |')
        else:
            self.w('없음')
        self.tip('notes')
        # 6
        self.w('## 6. 단계')
        total = 0
        for s in L['steps']:
            self.step(s)
        # 7
        self.w('## 7. 키트 값(🧪)과 남은 확인')
        for l in self.t['remaining']: self.w(f'- {l}')
        self.tip('remaining')
        missing = set(self.t['tips']) - self.used_tips
        assert not missing, (self.slug, missing)
        return '\n'.join(self.out) + '\n'

    def lesson_title(self, lid):
        lab, name = lid.split('/')
        L = json.load(open(f'{REPO}/content/labs/{lab}/{name}.json'))
        st = '' if L['status'] == 'published' else ' (아직 공개 전이라 운영 화면에서는 링크가 숨겨짐)'
        return tx(L['title']) + st

    def where_mc(self, mid):
        out = []
        for s in self.L['steps']:
            hit = mid in (s.get('misconceptionIds') or [])
            hit |= any(n.get('misconceptionId') == mid for n in s.get('teacherNotes') or [])
            if s['kind'] == 'quiz':
                qs = [q['id'] for q in s['items'] if q.get('misconceptionId') == mid]
                if qs: out.append('확인 문제 ' + ', '.join(self.qnum(q) for q in qs)); continue
            if s['kind'] == 'experiment' and mid == 'mc-sim-is-truth' and s.get('realVsSimNote'):
                out.append(self.short(s) + '(실제와 화면의 차이)'); continue
            if hit: out.append(self.short(s))
        return ', '.join(out)

    def short(self, s):
        name = KIND[s['kind']]
        same = [x for x in self.L['steps'] if x['kind'] == s['kind']]
        if len(same) > 1: name += f'({tx(s["title"], (s.get("bands") or self.bands)[0])})'
        return name

    def qnum(self, qid):
        q = next(s for s in self.L['steps'] if s['kind'] == 'quiz')
        return str([i['id'] for i in q['items']].index(qid) + 1) + '번'

    def step(self, s):
        kind = KIND[s['kind']]
        sb = s.get('bands') or self.bands
        self.w(f'### {kind} — {self.steptitle(s)}{self.onlyb(s)}')
        self.w(f'- 시간: {s["durationMin"]}분' + (' · 선택 단계' if s.get('optional') else ''))
        getattr(self, 'k_' + s['kind'])(s, sb)
        if s['kind'] != 'experiment':
            self.hints(s)
            self.notes(s.get('teacherNotes'))
        self.tip(s['id'])

    def pred(self, p, sb, label='예상해 봐요'):
        if not p: return
        self.field(label, p['question'], bands=sb)
        per = [(BL[b], ' / '.join(tx(c['text'], b) for c in p['choices'])) for b in sb]
        if len({x for _, x in per}) == 1:
            self.w('  - 보기: ' + per[0][1])
        else:
            self.w('  - 보기:')
            for b, x in per: self.w(f'    - {b}: {x}')

    def k_intro(self, s, sb):
        self.field('여는 질문(훅)', s['hook'], bands=sb)
        self.w(f'- 핵심 질문을 함께 보여 줄까요: {"예" if s.get("showKeyQuestion") else "아니요"}')

    def k_observe(self, s, sb):
        sub = s['subject']
        if sub['type'] == 'parts':
            self.w('- 무엇을 보나요: 키트 부품 — ' + ', '.join(pname(p) for p in sub['partIds']))
        elif sub['type'] == 'model':
            self.w(f'- 무엇을 보나요: 3D 표본 — {SPECIMEN[sub["model"]["src"]]}')
            self.field('모형 설명 (화면 읽기 프로그램용 대체 글)', sub['model'].get('alt'), bands=sb)
            hs = sub.get('hotspots') or []
            if hs:
                self.w('- 이름표 (V 키로 하나씩 보임):')
                self.w()
                self.w('  | 순서 | 이름 | 설명 | 가리키는 곳 |')
                self.w('  |---|---|---|---|')
                for i, h in enumerate(hs, 1):
                    lab = self.bt(h['label'], sb); desc = self.bt(h['description'], sb)
                    f = lambda r: r if isinstance(r, str) else '<br>'.join(f'{b}: {x}' for b, x in r)
                    self.w(f'  | {i} | {f(lab)} | {f(desc)} | {ANCHOR[h["anchor"].split(":")[1]]} |')
                self.w()
        elif sub['type'] == 'media':
            self.w('- 무엇을 보나요: 그림·사진')
            self.w()
            self.w('  | 번호 | 종류 | 캡션 | 화면 읽기 프로그램용 대체 글 |')
            self.w('  |---|---|---|---|')
            for i, m in enumerate(sub['media'], 1):
                cap = self.bt(m['caption'], sb) if m.get('caption') else '(없음)'
                alt = self.bt(m['alt'], sb) if m.get('alt') else '(없음)'
                f = lambda r: r if isinstance(r, str) else '<br>'.join(f'{b}: {x}' for b, x in r)
                self.w(f'  | {i} | `{m["id"]}` ({m["kind"]}) | {f(cap)} | {f(alt)} |')
            self.w()
        elif sub['type'] == 'assembly':
            self.w('- 무엇을 보나요: 3D 조립 모형 (앞 단계까지 만든 것)')
            sim = sub.get('simulation')
            if sim:
                one = lambda v, d: d if v is None else (lambda r: r if isinstance(r, str) else ' / '.join(x for _, x in r))(self.bt(v, sb))
                self.w(f'- 화면 조작: 「{one(sim.get("runLabel"), "실행")}」 / 「{one(sim.get("stopLabel"), "멈춤")}」 / 「처음 자리로」 — 주행 시뮬레이션({sim["scenarioId"]})')
        self.w('- 살펴볼 점:')
        for p in s.get('prompts') or []:
            r = self.bt(p, sb)
            if isinstance(r, str): self.w(f'  - {r}')
            else:
                for b, x in r: self.w(f'  - {b}: {x}')
        self.pred(s.get('prediction'), sb)

    def k_assemble(self, s, sb):
        self.field('안내문', s['instruction'], mark='✎ ', bands=sb)
        self.cap(f'{s["id"]} 안내문', s['instruction'], sb)
        self.goal(s['goal'])
        for o in s.get('goalOverride') or []:
            if o['kind'] == 'meshes':
                self.w(f'- 맞물림 확인: {self.al(o["a"]["bind"])}와 {self.al(o["b"]["bind"])}가 맞물려야 해요')
        self.w('- 확인 방법: ' + ('선생님이 확인' if s['check'] == 'teacher' else '화면이 자동 확인'))
        ce = s.get('commonErrors') or []
        if ce:
            self.w('- 자주 하는 실수:')
            for e in ce: self.w(f'  - {tx(e["text"])} → {tx(e["fix"])}')

    def k_experiment(self, s, sb):
        self.field('탐구 질문', s['question'], mark='✎ ', bands=sb)
        self.cap(f'{s["id"]} 탐구 질문', s['question'], sb)
        if s.get('setupInstruction'): self.field('실험 준비 안내', s['setupInstruction'], bands=sb)
        self.pred(s.get('prediction'), sb)
        v = s['variables']
        dvs = v['dependent']
        self.w('- 바꾸는 것:')
        for iv in v['independent']:
            self.w(f'  - {tx(iv["label"])}{self.onlyb(iv)} → ' + ' / '.join(tx(x['label']) for x in iv['values']))
        self.w('- 관찰하는 것:')
        for dv in dvs:
            vals = ' → ' + ' / '.join(tx(x['label']) for x in dv['values']) if dv.get('values') else ''
            unit = f', 단위: {dv["unit"]}' if dv.get('unit') else ''
            sim = ' (화면 시뮬레이션이 계산)' if dv.get('simOutput') else ''
            self.w(f'  - {tx(dv["label"])} ({VKIND[dv["kind"]]}{unit}){vals}{sim}')
        self.w('- 같게 하는 것:')
        for c in v['controlled']:
            r = self.bt(c, sb)
            if isinstance(r, str): self.w(f'  - {r}')
            else:
                for b, x in r: self.w(f'  - {b}: {x}')
        ivs = {iv['id']: iv for iv in v['independent']}
        dvmap = {d['id']: d for d in dvs}
        self.w('- 실험 목록:')
        for t in s['trials']:
            tb = t.get('bands') or sb
            flags = []
            if t.get('extension'): flags.append('확장 실험')
            self.w(f'  - **{tx(t["label"])}**{self.onlyb(t)}' + (f' — {", ".join(flags)}' if flags else ''))
            setv = [f'{tx(ivs[k]["label"])} = {tx(next(x for x in ivs[k]["values"] if x["id"] == val)["label"])}' for k, val in t['setup'].items()]
            self.w('    - 바꾸는 것의 값: ' + ', '.join(setv))
            self.field('안내문', t['instruction'], bands=tb, indent='    ')
            if t.get('setupGoal'):
                self.w('    - 부품 변화:')
                self.goal(t['setupGoal'], indent='      ')
            else:
                self.w('    - 부품 변화: 없음')
            for e in t['expected']:
                d = dvmap[e['variableId']]
                if 'value' not in e:
                    val = '정답 값 없음(실제로 재어 기록)'
                elif d.get('values'):
                    val = tx(next(x for x in d['values'] if x['id'] == e['value'])['label'])
                else:
                    val = f'{e["value"]}{d.get("unit", "")}' + (f' (±{e["tolerance"]})' if e.get('tolerance') else '')
                desc = self.bt(e.get('description'), tb) if e.get('description') else ''
                if isinstance(desc, list): desc = ' / '.join(f'{b}: {x}' for b, x in desc)
                self.w(f'    - 예상 결과 — {tx(d["label"])}: {val}' + (f' — "{desc}"' if desc else ''))
        self.w(f'- 기록 표를 쓰나요: {"예" if s.get("recordTable") else "아니요"}')
        self.w('- 반 운영: ' + {'all-same': '모두 같은 실험', 'jigsaw': '모둠별로 나누어 하기', None: '정하지 않음'}[s.get('classOrganization')])
        if s.get('simulation'):
            self.w('- 시뮬레이션: ' + self.t['sim'])
        if s.get('realVsSimNote'): self.field('실제와 화면의 차이', s['realVsSimNote'], bands=sb)
        self.hints(s)
        self.notes(s.get('teacherNotes'))

    def k_explain(self, s, sb):
        self.w('- 설명 문장:')
        self.table_lines(s['body'], sb)
        kt = s.get('keyTerms') or []
        if kt:
            self.w('- 핵심 낱말:')
            for k in kt: self.w(f'  - {tx(k["term"])}{self.onlyb(k)}: {tx(k["definition"])}')
        ids = s.get('misconceptionIds') or []
        if ids: self.w('- 바로잡을 오개념: ' + ' / '.join(tx(self.mc[i]['belief']) for i in ids))
        rw = s.get('realWorld') or []
        if rw:
            self.w('- 생활 속에서:')
            for r in rw:
                x = self.bt(r['text'], sb)
                self.w('  - ' + (x if isinstance(x, str) else ' / '.join(f'{b}: {t}' for b, t in x)))

    def table_lines(self, items, sb):
        multi = len(sb) > 1 and any(isinstance(self.bt(i, sb), list) for i in items)
        if not multi:
            for i in items: self.w(f'  - {tx(i)}')
            return
        self.w()
        self.w('  | ' + ' | '.join(BL[b] for b in sb) + ' |')
        self.w('  |' + '---|' * len(sb))
        for i in items:
            vals = [tx(i, b) for b in sb]
            if len(set(vals)) == 1: self.w('  | ' + ' | '.join([vals[0] + ' (공통)'] + ['〃'] * (len(sb) - 1)) + ' |')
            else: self.w('  | ' + ' | '.join(vals) + ' |')
        self.w()

    def k_quiz(self, s, sb):
        self.w('- 문항 (선생님이 정답 공개):')
        self.w()
        for i, q in enumerate(s['items'], 1):
            self.w(f'  **{i}번{self.onlyb(q)} — {QTYPE[q["type"]]}{" (여러 개 고르기)" if q.get("multiSelect") else ""}**')
            self.w()
            self.w(f'  - 문제: {tx(q["prompt"])}')
            if q['type'] == 'multipleChoice':
                ch = {c['id']: tx(c['text']) for c in q['choices']}
                self.w('  - 보기: ' + ' / '.join(ch.values()))
                self.w('  - 정답: ' + ', '.join(ch[a] for a in q['answer']))
            elif q['type'] == 'trueFalse':
                self.w('  - 정답: ' + ('○ (맞아요)' if q['answer'] else '✕ (아니에요)'))
            elif q['type'] == 'ordering':
                it = {c['id']: tx(c['text']) for c in q['items']}
                self.w('  - 항목 (화면에 나오는 순서): ' + ' / '.join(it.values()))
                if any('→' in t for t in it.values()):
                    self.w('  - 정답 순서: ' + ', '.join(f'{"①②③④⑤"[n]} {it[a]}' for n, a in enumerate(q['answer'])))
                else:
                    self.w('  - 정답 순서: ' + ' → '.join(it[a] for a in q['answer']))
            fb = q['feedback']
            self.w(f'  - 맞았을 때: {tx(fb["correct"])}')
            self.w(f'  - 틀렸을 때: {tx(fb["incorrect"])}')
            for cid, t in (fb.get('perChoice') or {}).items():
                ch = {c['id']: tx(c['text']) for c in q.get('choices', [])}
                name = ch.get(cid, cid)
                self.w(f'  - "{name}"{eul_reul(name)} 고르면: {tx(t)}')
            if q.get('misconceptionId'): self.w(f'  - 관련 오개념: {tx(self.mc[q["misconceptionId"]]["belief"])}')
            self.w()
        ids = [x['id'] for x in s['items']]
        self.w('- 40분 수업 핵심 문항: ' + ', '.join(f'{ids.index(x) + 1}번' for x in s.get('shortSessionItemIds') or []) + ' (수준에 맞는 문항만 화면에 나와요)')

    def k_wrapUp(self, s, sb):
        self.w('- 오늘 배운 것:')
        self.table_lines(s['takeaways'], sb)
        self.field('생각해 봐요', s.get('reflection'), bands=sb)
        self.field('집에서 해 봐요', s.get('homeConnection'), bands=sb)
        self.w(f'- 정리 정돈 안내를 보여 줄까요: {"예" if s.get("cleanupChecklist") else "아니요"}')
        self.w('- 다음 레슨: ' + (self.lesson_title(s['nextLessonId']) if s.get('nextLessonId') else '없음'))


def caplines(text, width=24):
    lines = 0
    for para in re.sub(r'\*\*|__|`', '', text).split('\n'):
        cur = 0; lines += 1
        for w in para.split(' '):
            if not w: continue
            if cur == 0: cur = len(w)
            elif cur + 1 + len(w) <= width: cur += 1 + len(w)
            else: lines += 1; cur = len(w)
            while cur > width: lines += 1; cur -= width
    return lines


os.makedirs(OUT, exist_ok=True)
bad = []
LESSONS = [('stable-tower-01', 'making/stable-tower-01'), ('seesaw-01', 'making/seesaw-01'),
           ('gear-spinner-01', 'making/gear-spinner-01'), ('insect-body-01', 'insect/insect-body-01'),
           ('rolling-car-01', 'making/rolling-car-01'), ('strong-bridge-01', 'making/strong-bridge-01'),
           ('crank-winch-01', 'making/crank-winch-01'), ('gear-car-01', 'making/gear-car-01'),
           ('pulley-crane-01', 'making/pulley-crane-01'), ('rubber-car-01', 'making/rubber-car-01'),
           ('cam-toy-01', 'making/cam-toy-01'), ('lever-lift-01', 'making/lever-lift-01'),
           ('bean-life-01', 'plant/bean-life-01'), ('fish-bird-01', 'animal/fish-bird-01'),
           ('toy-motorcycle-01', 'making/toy-motorcycle-01')]
for slug, path in LESSONS:
    L = json.load(open(f'{REPO}/content/labs/{path}.json'))
    r = R(L, slug)
    md = r.render()
    open(f'{OUT}/{slug}.md', 'w').write(md)
    for sl, where, b, t in r.captions:
        n = caplines(t)
        print(f'cap {sl:16} {where:22} {b} {n}' + ('  <-- OVER' if n > 3 else ''))
        if n > 3: bad.append((sl, where, b))
print('caption overflows:', bad)
if bad: sys.exit(1)
