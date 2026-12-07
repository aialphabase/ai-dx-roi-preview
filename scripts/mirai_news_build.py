#!/usr/bin/env python3
"""ミライニュース（Web版）の記事データを、配信原稿のテキストから作る。

使い方:
  python3 scripts/mirai_news_build.py daily  2026-12-04   # 平日の通常配信 → news/data/2026-12-04.json
  python3 scripts/mirai_news_build.py fanda  2026-11-30   # 月曜ファンダ   → news/data/fanda-2026-11-30.json
  python3 scripts/mirai_news_build.py guide               # 前提知識ガイド → news/data/guide.json
  python3 scripts/mirai_news_build.py index               # data/ を見て index.json を作り直す

原稿の場所は環境変数 MIRAI_GENKO（既定 ~/Desktop/YouTube/配信原稿）。
画像は別に news/img/<日付>-daily.jpg などへ置く（このスクリプトは画像を作らない）。
"""
import glob, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'projects', 'mirai', 'news', 'data')
GENKO = os.path.expanduser(os.environ.get('MIRAI_GENKO', '~/Desktop/YouTube/配信原稿'))
GUIDE = os.path.join(os.path.dirname(GENKO), '前提知識コンテンツ一覧', '前提知識ガイド_簡潔版_v3_Discord装飾_短縮.txt')
YOUBI = '月火水木金土日'
EMOJI = re.compile('[\U0001F000-\U0001FAFF☀-➿️‍⃣]+')


def find(date, kind, tail):
    hits = glob.glob(os.path.join(GENKO, '%s_?_%s_%s' % (date, kind, tail)))
    if not hits:
        sys.exit('原稿が見つかりません: %s %s %s' % (date, kind, tail))
    return hits[0]


def youbi(path):
    return os.path.basename(path).split('_')[1]


def clean(s):
    return EMOJI.sub('', s).strip()


def save(name, obj):
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, name)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('書き出し:', os.path.relpath(p, ROOT))


def build_daily(date):
    path = find(date, '通常配信', '投稿本文.txt')
    lines = [l.rstrip() for l in open(path, encoding='utf-8').read().split('\n')]
    sec, lead, snap, points, advice = 'lead', [], [], [], []
    for l in lines:
        if not l.strip():
            continue
        if l.startswith('市場の定点観測'):
            sec = 'snap'; snap_title = l; continue
        if l.startswith('テラ君の注目ポイント'):
            sec = 'points'; continue
        if l.startswith('今日のおすすめアドバイス'):
            sec = 'advice'; continue
        if sec == 'advice' and (l.startswith('📚') or l.startswith('🗺') or l.startswith('http')):
            sec = 'end'; continue
        if sec == 'lead':
            if l.startswith('みなさん、こんにちは'):
                continue
            lead.append(l)
        elif sec == 'snap' and l.startswith('・'):
            m = re.match(r'・(.+?):\s*(.+?)(?:\((.*)\))?\s*$', clean(l))
            if m:
                note = m.group(3) or ''
                pct = re.search(r'([+\-−][0-9.]+)%', note)
                d = 0
                if pct:
                    d = 1 if pct.group(1)[0] == '+' else -1
                snap.append({'name': m.group(1), 'value': m.group(2).strip(), 'note': note, 'dir': d})
        elif sec == 'points':
            if l[0] in '①②③④⑤':
                points.append({'title': l, 'gaiyo': '', 'kankei': ''})
            elif l.startswith('・概要:') and points:
                points[-1]['gaiyo'] = l.split(':', 1)[1].strip()
            elif l.startswith('・私たちへの関係:') and points:
                points[-1]['kankei'] = l.split(':', 1)[1].strip()
        elif sec == 'advice':
            advice.append(clean(l).strip('「」'))
    lead_text = ' '.join(lead)
    m = re.search(r'『(.+?)』', lead_text)
    mo, da = int(date[5:7]), int(date[8:10])
    save(date + '.json', {
        'date': date, 'youbi': youbi(path), 'label': '%d月%d日（%s）' % (mo, da, youbi(path)),
        'headline': m.group(1) if m else '',
        'lead': re.sub(r'^.*?です。', '', lead_text, count=1) if m else lead_text,
        'snapshotTitle': '14時時点の現在地',
        'snapshot': snap, 'points': points, 'advice': ' '.join(advice),
        'image': 'img/%s-daily.jpg' % date,
    })


def build_fanda(date):
    path = find(date, 'ファンダ', '投稿本文.txt')
    parts = re.split(r'\n-{3,}\n', open(path, encoding='utf-8').read())
    if len(parts) < 4:
        sys.exit('ファンダ原稿の区切り(---)が4つに分かれません: %d' % len(parts))
    head, cal, deep, tail = parts[0], parts[1], parts[2], parts[3]

    intro = [l for l in head.split('\n') if l.strip() and not l.startswith('みなさん、こんにちは')]

    rows, notes, last, cal_lead = [], [], [], ''
    sec = 'cal'
    for l in cal.split('\n'):
        l = l.strip()
        if not l:
            continue
        if l.startswith('|'):
            c = [x.strip() for x in l.strip('|').split('|')]
            m = re.match(r'(\d+月\d+日\(.\))\s+(\S+)\s+(.*)$', c[0])
            name, detail = c[1], ''
            mm = re.match(r'(.+?)\((.*)\)$', c[1])
            if mm and ('予想' in mm.group(2) or '前回' in mm.group(2)):
                name, detail = mm.group(1).strip(), mm.group(2)
            rows.append({'day': m.group(1) if m else c[0], 'time': m.group(2) if m else '',
                         'region': m.group(3) if m else '', 'name': name, 'detail': detail,
                         'stars': c[2].count('★'), 'big': '大型' in c[2]})
        elif l.startswith('※'):
            notes.append(l[1:].strip())
        elif l.startswith('先週の結果'):
            sec = 'last'; last_lead = l
        elif sec == 'last' and l.startswith('・'):
            k, v = l[1:].split(':', 1)
            last.append({'name': k.strip(), 'text': v.strip()})
        elif not l.startswith('📅') and sec == 'cal':
            cal_lead = l

    blocks, title = [], ''
    cur = None
    for l in deep.split('\n'):
        l = l.rstrip()
        if not l.strip() or l.startswith('🔍'):
            continue
        if l.startswith('『') and not title:
            title = l.strip('『』'); continue
        if l.startswith('● '):
            cur = {'t': 'q', 'head': l[2:], 'body': ''}; blocks.append(cur)
        elif l.startswith('・'):
            cur = {'t': 'item', 'head': l[1:].rstrip(':'), 'body': ''}; blocks.append(cur)
        elif cur is not None and not cur['body'] and cur['t'] in ('q', 'item'):
            cur['body'] = l
        else:
            cur = None
            blocks.append({'t': 'p', 'body': l})
    for b in blocks:
        m = re.search(r'\(シナリオ([ABC])です.?\)$', b.get('body', ''))
        if b['t'] == 'item' and m:
            b['t'] = 'scenario'; b['abc'] = m.group(1)
            b['body'] = re.sub(r'\(シナリオ[ABC]です.?\)$', '', b['body']).strip()
            b['head'] = re.sub(r'場合$', '場合', b['head'])

    advice, manga_title, manga_text = '', '', ''
    for l in tail.split('\n'):
        l = l.strip()
        if l.startswith('「') and not advice:
            advice = l.strip('「」')
        m = re.match(r'今週の経済マンガは「(.+?)」です。(.*)$', l)
        if m:
            manga_title, manga_text = m.group(1), m.group(2)
    mo, da = int(date[5:7]), int(date[8:10])
    rng = re.search(r'今週\((.+?)\)', head)
    save('fanda-%s.json' % date, {
        'date': date, 'label': '%d月%d日（%s）' % (mo, da, youbi(path)),
        'range': rng.group(1) if rng else '',
        'intro': ' '.join(intro[:1]),
        'calendarLead': cal_lead, 'calendar': rows, 'notes': notes,
        'lastWeek': last,
        'deep': {'title': title, 'blocks': blocks},
        'advice': advice,
        'infographic': 'img/%s-fanda.jpg' % date,
        'manga': {'title': manga_title, 'text': manga_text, 'image': 'img/%s-manga.jpg' % date},
    })


def build_guide():
    boxes, cur, intro = [], None, []
    for l in open(GUIDE, encoding='utf-8').read().split('\n'):
        l = l.strip()
        m = re.match(r'\S+\s+\*\*([①-⑦])\s*(.+?)\*\*$', l)
        if m:
            cur = {'no': m.group(1), 'name': m.group(2), 'words': []}; boxes.append(cur); continue
        m = re.match(r'・\*\*(.+?)\*\*：(.+)$', l)
        if m and cur:
            cur['words'].append({'w': m.group(1), 'd': m.group(2)})
    save('guide.json', {'title': '前提知識ガイド', 'boxes': boxes})


def build_index():
    days = sorted(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(OUT, '20??-??-??.json')))
    fanda = sorted(os.path.basename(p)[6:-5] for p in glob.glob(os.path.join(OUT, 'fanda-*.json')))
    items = []
    for d in days:
        j = json.load(open(os.path.join(OUT, d + '.json'), encoding='utf-8'))
        items.append({'date': d, 'label': j['label'], 'headline': j['headline']})
    save('index.json', {'latest': days[-1] if days else None, 'days': items,
                        'fandaLatest': fanda[-1] if fanda else None, 'fanda': fanda})


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    if a[0] == 'daily':
        build_daily(a[1])
    elif a[0] == 'fanda':
        build_fanda(a[1])
    elif a[0] == 'guide':
        build_guide()
    elif a[0] == 'index':
        build_index()
    else:
        sys.exit(__doc__)
