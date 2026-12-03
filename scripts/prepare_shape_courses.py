"""Build the Yuhao-family teaching records from the pinned authors' releases."""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import urllib.request
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SOURCES = Path(__file__).with_name('prepare_shape_sources.json')
NAMES = {
    'light': '光华', 'star': '星陈', 'joy': '卿云', 'ming': '日月', 'ling': '灵明',
    'wafel': '吉旦饼', 'moling': '魔灵', 'xingyue': '星月', 'yueling': '月灵',
    'yaoling': '妖灵', 'weiyang': '未央',
}
RELEASES = {'light': 'guanghua', 'star': 'xingchen', 'joy': 'qingyun', 'ming': 'riyue', 'ling': 'lingming'}
RELEASE = 'v3.13.0'
ALPHA = re.compile(r'[a-zA-Z]+\Z')


def verified_inputs(cache):
    sources = json.loads(SOURCES.read_text(encoding='utf-8'))
    for source in sources:
        path = cache / source['path']
        if path.exists() and hashlib.sha256(path.read_bytes()).hexdigest() == source['sha256']:
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(source['url'], timeout=150) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != source['sha256']:
            raise ValueError(f"Source digest mismatch: {source['path']}")
        path.write_bytes(data)


def lexicon(text):
    """Read actual Rime dictionary rows, ignoring headers and unencoded entries."""
    rows = text.split('...\n', 1)[-1].splitlines()
    for line in rows:
        fields = line.split('\t')
        if len(fields) >= 2 and ALPHA.fullmatch(fields[1]):
            yield fields[0], fields[1]


def table(zip_file, path):
    return zip_file.read(path).decode('utf-8-sig').replace('\r\n', '\n')


def taking_code(scheme, keys):
    """Encode the ordered roots and preserve the roles' capitalization in teaching."""
    if scheme == 'wafel':
        selected = keys if len(keys) <= 2 else (keys[0], keys[1], keys[-1])
        code = ''.join(k[0] for k in selected)
        return code + (keys[-1][1] if len(code) < 3 else '')
    if len(keys) > 4:
        keys = [*keys[:3], keys[-1]]
    n = len(keys)
    first, last = keys[0], keys[-1]
    capitals = ''.join(k[0] for k in keys)
    if scheme in ('light', 'star', 'joy', 'xingyue'):
        if n < 4:
            capitals += last[1]
        if len(capitals) < 4 and scheme != 'joy':
            capitals += first[1]
        return capitals
    if scheme == 'ming':
        if n == 1:
            return first
        return (first[:-1] + capitals[1:] + last[1:])[:5]
    if scheme == 'moling':
        if n == 2:
            return (capitals + last[1:-1] + first[1:])[:4]
        return (capitals + last[1:])[:4]
    # Lingming and the three schemes which use its character-code rule.
    if n == 1:
        return first
    if len(first) == 2:
        if n == 2:
            return first[0] + last
        if n == 3:
            return capitals + last[1]
        return capitals
    if n == 2:
        return first[:2] + last[:2]
    return first[:2] + keys[1][0] + last[0]


def lesson_vocabulary():
    chars, words = set(), set()
    for filename in ('learning-runtime.json', 'traditional/learning-runtime.json'):
        raw = json.loads((ROOT / 'public/data' / filename).read_text(encoding='utf-8'))
        for item in raw['items']:
            text = item['text']
            if item['type'] in ('char', 'word'):
                chars.update(text)
                if item['type'] == 'word':
                    words.add(text)
    priority = json.loads((ROOT / 'public/data/shape-wangma-order.json').read_text(encoding='utf-8'))
    char_order = {char: rank for rank, char in enumerate(priority['characters'])}
    word_order = {word: rank for rank, word in enumerate(priority['words'])}
    # These names appear in the authors' worked examples or own word dictionaries.
    words.update(('宇浩', '吉旦饼', '吉旦餅'))
    return chars, words, char_order, word_order


def release_tables(cache, scheme):
    slug = RELEASES[scheme]
    with ZipFile(cache / f'{slug}_{RELEASE}.zip') as archive:
        base = f'schema/yuhao/yu{scheme}'
        full = list(lexicon(table(archive, base + '.full.dict.yaml')))
        words = []
        for suffix in ('_sc.words.dict.yaml', '_tc.words.dict.yaml'):
            words.extend(lexicon(table(archive, base + suffix)))
        return full, words


def partner_tables(cache, scheme):
    if scheme == 'wafel':
        with ZipFile(cache / 'into-v202410011800.zip') as archive:
            path = next(n for n in archive.namelist() if n.endswith('smyh.base.dict.yaml'))
            native = table(archive, path).split('...\n', 1)[1]
            primary = []
            for line in native.splitlines():
                fields = line.split('\t')
                if len(fields) >= 2:
                    # 1/2 indexes the selection keys and is stripped by the schema algebra.
                    code = fields[1].rstrip('12')
                    if ALPHA.fullmatch(code):
                        primary.append((fields[0], code))
            # The published word dictionary supplies an encoder and two entries.
            # Take their codes from the imported four-key dictionary. The base
            # table's digit-suffixed quick words have a separate selection gesture.
            full = dict(lexicon(table(archive, 'smyh.full.dict.yaml')))
            body = table(archive, 'smyh.words.dict.yaml').split('...\n', 1)[1]
            native_words = [line for line in body.splitlines() if line and not line.startswith('#')]
            if set(native_words) != {'吉旦饼', '吉旦餅'}:
                raise ValueError('Review the Wafel word dictionary')
            return primary, [(w, full[w[0]][0] + full[w[1]][0] + full[w[2]][:2]) for w in native_words]
    if scheme == 'moling':
        path = next((cache / scheme).rglob('output-encode.txt'))
        return list(lexicon(path.read_text(encoding='utf-8'))), []
    directory = cache / scheme
    full_path = next(directory.rglob('*.full.dict.yaml'))
    full = list(lexicon(full_path.read_text(encoding='utf-8-sig')))
    prefix = full_path.name.split('.')[0]
    words = []
    for suffix in ('_sc.words.dict.yaml', '_tc.words.dict.yaml'):
        path = full_path.with_name(prefix + suffix)
        if path.is_file():
            words.extend(lexicon(path.read_text(encoding='utf-8-sig')))
    return full, words


def make_resource(cache, scheme, vocabulary, divisions):
    with (cache / f'src/public/zigen-{scheme}.csv').open(encoding='utf-8-sig', newline='') as f:
        rows = list(csv.DictReader(f))
    roots = []
    for row in rows:
        glyph = row['font']
        key = row['ma']
        # The website spells the 月灵 root 禾 as ŝe. Its author's Rime dictionary
        # assigns the ASCII code she to this single-root character.
        if scheme == 'yueling' and glyph == '禾' and key == 'ŝe':
            key = 'she'
        if not ALPHA.fullmatch(key) or len(glyph) != 1:
            raise ValueError(f'{scheme}: invalid root {glyph!r}/{key!r}')
        record = [glyph, key[0].upper() + key[1:].lower()]
        if row.get('pinyin'):
            record.append(row['pinyin'].strip())
        roots.append(record)
    keys = {r[0]: r[1] for r in roots}
    if len(keys) != len(roots):
        raise ValueError(f'{scheme}: duplicate root')
    full, word_codes = (release_tables if scheme in RELEASES else partner_tables)(cache, scheme)
    valid = {}
    for char, code in full:
        if len(char) == 1:
            valid.setdefault(char, set()).add(code.lower())
    accepted_chars = vocabulary[0] | set(keys)
    chars = []
    for char, split in divisions.items():
        if char not in accepted_chars or char not in valid or not split or any(k not in keys for k in split):
            continue
        code = taking_code(scheme, [keys[k] for k in split])
        if code.lower() in valid[char]:
            chars.append([char, code, split])
    included = {c[0] for c in chars}
    words = {}
    for word, code in word_codes:
        if (word in vocabulary[1] or scheme == 'wafel') and all(c in included for c in word):
            words.setdefault(word, code)
    char_order, word_order = vocabulary[2:]
    chars.sort(key=lambda row: (char_order.get(row[0], len(char_order)), row[0]))
    ordered_words = sorted(words.items(), key=lambda row: (word_order.get(row[0], len(word_order)), row[0]))
    # Reward roots used in frequent characters, counting each root once per character.
    coverage = dict.fromkeys(keys, 0)
    for index, (_, _, split) in enumerate(chars):
        for root in set(split):
            coverage[root] += 1000000 // (index + 40)
    roots.sort(key=lambda r: (-coverage[r[0]], r[1], r[0]))
    source_group = 'docs' if scheme in RELEASES or scheme == 'wafel' else 'ime'
    if len(chars) < 2000:
        raise ValueError(f'{scheme}: only {len(chars)} verified characters')
    return {'version': 1, 'id': scheme, 'name': NAMES[scheme],
            'source': f'https://shurufa.app/{source_group}/{scheme}',
            'roots': roots, 'characters': chars, 'words': ordered_words}


def yima_resource(cache, vocabulary):
    directory = cache / 'yima/src/public/easy-code'
    zigen = json.loads((directory / 'zigen.json').read_text(encoding='utf-8'))
    records = json.loads((directory / 'chaifen.json').read_text(encoding='utf-8'))
    keys = {r['name']: r['key'] for r in zigen}
    if len(keys) != len(zigen) or any(len(k) != 1 or not ALPHA.fullmatch(v) for k, v in keys.items()):
        raise ValueError('Invalid Yima root mapping')
    roots = []
    for row in zigen:
        root = [row['name'], keys[row['name']].upper()]
        if row.get('rel'):
            root.append('例字 ' + row['rel'])
        roots.append(root)
    # This is the author's easyReformatHandler. A component can also denote the
    # two leading strokes or the last stroke. The author's chosen 2-key forms
    # are significant, and cannot be padded with a guessed third key.
    chars = [[r['name'], ''.join(keys[c] for c in r['comp']).upper(), r['comp']] for r in records]
    priority = vocabulary[2]
    chars.sort(key=lambda row: (priority.get(row[0], len(priority)), row[0]))
    if len(chars) != 8224 or sum(len(r[1]) == 2 for r in chars) != 693:
        raise ValueError('Unexpected Yima lessons')
    return {'version': 1, 'id': 'yima', 'name': '易码', 'source': 'https://yb6b.github.io/yima/easy-code/',
            'roots': roots, 'characters': chars, 'words': []}


def write_asset(target, encoded, check):
    if check:
        if target.read_bytes() != encoded:
            raise ValueError(f'Generated resource differs: {target.name}')
    else:
        target.write_bytes(encoded)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=ROOT / '.local/yu')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    verified_inputs(args.cache)
    vocabulary = lesson_vocabulary()
    with ZipFile(args.cache / f'lingming_{RELEASE}.zip') as archive:
        raw = table(archive, 'mabiao/chaifen/宇浩全息拆分.txt')
        divisions = {row['字符']: row['拆分'] for row in csv.DictReader(io.StringIO(raw))}
    yima_sources = args.cache / 'yima'
    for source, output in (('src/public/outi-yima.woff2', 'shape-yima.woff2'), ('LICENSE', 'shape-yima-LICENSE.txt')):
        write_asset(ROOT / 'public/data' / output, (yima_sources / source).read_bytes(), args.check)
    for scheme in (*NAMES, 'yima'):
        data = yima_resource(args.cache, vocabulary) if scheme == 'yima' else make_resource(args.cache, scheme, vocabulary, divisions)
        path = ROOT / f'public/data/shape-{scheme}.json'
        encoded = (json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf-8')
        write_asset(path, encoded, args.check)
        print(scheme, len(data['roots']),len(data['characters']),len(data['words']),len(encoded),flush=True)


if __name__ == '__main__':
    main()
