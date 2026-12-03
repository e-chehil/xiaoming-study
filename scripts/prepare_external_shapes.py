"""Build Xu and Shengbi Mengma teaching data from immutable upstream files."""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
import re
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
SOURCE = {
    'xuma': ('forfudan/xuma', '5ec930582ff46c562508f5747250a69dee229bbf'),
    'sbmm': ('sbsrf/sbsrf', '1fc45eb39f6064407325d2bcf22cd745791a4505'),
    'yu': ('forfudan/yu', '35c072fd4a74ac4ba1cff9a09eece0b889735c79'),
}
FILES = {
    'xuma/cha/xuma_forfudan.csv': '991532aded3a4484f5d22560ca1be1cf347139aa99126434765864050635f81d',
    'xuma/schema/xuma_forfudan.words.dict.yaml': 'e526290cc9adc849d83d67277254626d596cc7daf145a731b95eb16d5aeda370',
    'sbmm/sbmm.dict.yaml': '3175eecd223e3bb0c10d7c4849b752945e0ce7ece6cc64fa6a1131cf3af7c78d',
    'sbmm/sbmm.extended.dict.yaml': 'd6921ec08150bdd358cd7d495ecbd1b89dc5acccead9f79efba11a49c4e158d1',
    'yu/src/public/zigen-sbmm.csv': '4852fdd4782d774e76c76d52050b3ac367cdd7a0e1b657e659f632e7169760e9',
    'yu/src/public/chaifen.csv': '57f4a3d33c55fedd0c5aa23313c9b3baa72cb5ae418c8201cc70e1fcf4101381',
}


def read(cache, path):
    target = cache / path
    if not target.is_file():
        name, local = path.split('/', 1)
        repo, commit = SOURCE[name]
        upstream = 'sbxlm/extra/' + local if name == 'sbmm' else local
        with urlopen(f'https://raw.githubusercontent.com/{repo}/{commit}/{upstream}', timeout=120) as response:
            data = response.read()
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    # Git checkouts on Windows may use CRLF; hashes bind normalized source bytes.
    data = target.read_bytes().replace(b'\r\n', b'\n')
    if hashlib.sha256(data).hexdigest() != FILES[path]:
        raise ValueError('Unexpected upstream file: ' + path)
    return data.decode('utf-8-sig')


def dictionary(source):
    for line in source.split('...\n', 1)[1].splitlines():
        fields = line.split('\t')
        if len(fields) >= 2:
            yield fields


def build_xuma(cache, priority):
    records, root_keys = {}, {}
    for row in csv.DictReader(io.StringIO(read(cache, 'xuma/cha/xuma_forfudan.csv'))):
        text, code, split = row['char'], row['code'], row['division']
        if not re.fullmatch('[a-zA-Z]+', code):
            continue
        # Named components such as {畏下} are one root, irrespective of label length.
        parts = re.findall(r'\{[^{}]+\}|.', split)
        if len(parts) == 1 and len(code) == 2:
            key = root_keys.setdefault(parts[0], code)
            if key != code:
                raise ValueError(f'Ambiguous root {parts[0]}: {code}/{key}')
        records[text] = [text, code, parts]
    words = {row[0]: row[1] for row in dictionary(read(cache, 'xuma/schema/xuma_forfudan.words.dict.yaml'))
             if re.fullmatch('[a-z]{4}', row[1])}
    return {'version': 1, 'id': 'xuma', 'name': '徐码', 'source': 'https://github.com/forfudan/xuma',
            'roots': [[key, code] for key, code in sorted(root_keys.items(), key=lambda item:item[1])],
            'characters': [records[g] for g in priority['characters'] if g in records],
            'words': [[word, words[word]] for word in priority['words'] if word in words]}


def build_sbmm(cache, priority):
    roots_by_shape = {}
    for root in csv.DictReader(io.StringIO(read(cache,'yu/src/public/zigen-sbmm.csv'))):
        previous = roots_by_shape.setdefault(root['font'],root)
        if previous['ma'] != root['ma']:
            raise ValueError('Ambiguous Mengma root: '+root['font'])
    roots = list(roots_by_shape.values())
    root_keys = {r['font']: r['ma'] for r in roots}
    splits = {r['char']:r['division'] for r in csv.DictReader(io.StringIO(read(cache,'yu/src/public/chaifen.csv')))}
    full = {}
    for text, code, *_ in dictionary(read(cache,'sbmm/sbmm.dict.yaml')):
        if len(text)==1 and re.fullmatch(r"""[a-z]{3}[,;/.']""",code):
            full.setdefault(text,code)
    verified = {}
    for glyph in priority['characters']:
        if glyph not in full:
            continue
        parts = splits.get(glyph, '')
        keys = [root_keys.get(part) for part in parts]
        if keys and all(keys):
            if len(keys)==1:
                prefix = keys[0][0]+keys[0][1]*2
            elif len(keys)==2:
                prefix = keys[0][0]+keys[1]
            else:
                prefix = ''.join(key[0] for key in keys[:3])
            if prefix == full[glyph][:3]:
                verified[glyph] = parts
    # Teach exact extended-dictionary word codes, including their final numeric stroke.
    wanted = set(priority['words'])
    words = {}
    for text, code, *_ in dictionary(read(cache,'sbmm/sbmm.extended.dict.yaml')):
        if text in wanted and re.fullmatch('[a-z]{4}[1-5]',code):
            words.setdefault(text,code)
    return {'version':1,'id':'sbmm','name':'声笔猛码','source':'https://sbxlm.github.io/sbmm/',
            'roots':[[r['font'],r['ma'],r['pinyin']] for r in roots],
            'characters':[[g,full[g],verified.get(g,'')] for g in priority['characters'] if g in full],
            'words':[[w,words[w]] for w in priority['words'] if w in words]}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=ROOT/'.local'/'external-shapes')
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    dest=ROOT/'public'/'data'
    priority=json.loads((dest/'shape-wangma-order.json').read_text('utf-8'))
    for build in [build_xuma,build_sbmm]:
        course=build(args.cache, priority)
        data=(json.dumps(course,ensure_ascii=False,separators=(',',':'))+'\n').encode('utf-8')
        path=dest/('shape-'+course['id']+'.json')
        if args.check:
            if path.read_bytes()!=data:
                raise ValueError('Regenerated course differs: '+course['id'])
        else:
            path.write_bytes(data)
        print(course['id'],len(course['roots']),len(course['characters']),len(course['words']),
              len(data),hashlib.sha256(data).hexdigest())


if __name__=='__main__':
    main()
