"""Measure idle frame zero in GLB coordinates and compare with native Unity bake bounds."""
import argparse
import csv
from functools import lru_cache
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import shutil
import struct
import zlib

import numpy as np
from scipy.spatial.transform import Rotation
from prepare import Actor, MIRROR, SCHEMA, require


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def gallery(report, rows, native):
    selected = sorted((row for row in rows if row[0] in native),
                      key=lambda row: (not row[0].startswith('tide_'), row[0].isnumeric(), row[0]))
    panels = []
    views = ['待机正面', '斜后方', '睁眼', '半闭', '闭眼', '侧逆光']
    for row in selected:
        key = row[0]
        title = escape(row[1] or '场景模型')
        images = []
        for index, label in enumerate(views):
            name = f'{key}-{index}.png'
            if not (report/name).is_file():
                continue
            images.append(f'<figure><a href="{name}"><img loading="lazy" width="512" height="512" '
                          f'alt="{title} {key} {label}" src="{name}"></a><figcaption>{label}</figcaption></figure>')
        panels.append(f'<section id="{key}"><h2>{title} <code>{key}</code></h2>'
                      f'<p>{row[2]:,} 顶点　{row[3]:,} 三角面　{row[6]} 片段　待机高度 {row[8]:.4f}　'
                      f'外层倍率 {row[11]:g}　应用后 {row[12]:.4f}</p><div>{"".join(images)}</div></section>')
    html = """<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>回响谷 · Unity 角色抽检</title>
<style>
body{margin:0;background:#f8f6ee;color:#162e33;font:16px/1.6 "Microsoft YaHei",system-ui,sans-serif}
main{width:min(1490px,94%);margin:2.5rem auto}header,section{padding:1.3rem 0;border-bottom:1px solid #bdceca}
h1,h2,p{margin:.2rem 0}h1{font-size:clamp(24px,3vw,38px)}h2{font-size:22px}p,code{color:#415e63}
code{font-size:.85em;font-weight:400}a{color:#03615e}div{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;margin-top:1rem}
figure{margin:0;text-align:center}figcaption{font-size:14px;color:#485e60}img{width:100%;height:auto;display:block;border-radius:5px}
@media(max-width:1040px){div{grid-template-columns:repeat(3,1fr)}}@media(max-width:620px){div{grid-template-columns:repeat(2,1fr)}}
</style><main><header><h1>回响谷 · Unity 角色抽检</h1>"""
    html += (f'<p>全量 {len(rows)} 个模型，独立编辑器抽测 {len(native)} 个模型、'
             f'{sum(len(r["names"]) for r in native.values())} 个片段。选中图片可打开 512 × 512 原帧。</p>'
             '<p>统一使用待机首帧与正交相机。近景分别覆盖睁眼、52% 闭合、完全闭合和侧逆光。'
             '相机根据每个模型单独取景，身高以表内数据为准。</p>'
             '<p><a href="models.csv">全量尺寸与来源摘要</a>　<a href="native.json">抽测数据</a>　'
             '<a href="README.md">测试说明</a></p></header>')
    (report/'index.html').write_text(html+'\n'.join(panels)+'</main>', encoding='utf-8')


def pose_bounds(actor):
    glb = actor.doc
    nodes = [dict(n) for n in glb['nodes']]
    get = actor.data_at
    idle = next(a for a in glb['animations'] if a['name'].lower() == 'idle')
    for ch in idle['channels']:
        sampler = idle['samplers'][ch['sampler']]
        target = ch['target']
        n = len(get(sampler['input']))
        nodes[target['node']][target['path']] = get(sampler['output']).reshape(n, -1)[0]
    parent = {child: i for i, d in enumerate(nodes) for child in d.get('children', [])}

    @lru_cache(None)
    def world(i):
        node = nodes[i]
        local = np.eye(4)
        local[:3, :3] = Rotation.from_quat(node.get('rotation', [0, 0, 0, 1])).as_matrix() * node.get('scale', [1]*3)
        local[:3, 3] = node.get('translation', [0]*3)
        return world(parent[i]) @ local if i in parent else local

    bounds = []
    for i, node in enumerate(nodes):
        if 'mesh' not in node:
            continue
        mesh = glb['meshes'][node['mesh']]
        if 'skin' in node:
            skin = glb['skins'][node['skin']]
            inv = get(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
            transforms = np.array([world(j) for j in skin['joints']]) @ inv
        for prim in mesh['primitives']:
            attr = prim['attributes']
            position = get(attr['POSITION']).astype('f8')
            for t, w in zip(prim.get('targets', []), node.get('weights', mesh.get('weights', []))):
                position += get(t['POSITION']) * w
            if 'skin' in node:
                result = np.zeros_like(position)
                total = np.zeros((len(result), 1))
                for suffix in ('0', '1'):
                    if 'JOINTS_'+suffix not in attr:
                        continue
                    joints, weights = get(attr['JOINTS_'+suffix]), get(attr['WEIGHTS_'+suffix])
                    for j, w in zip(joints.T, weights.T):
                        used = w > 0
                        mat = transforms[j[used]]
                        p = np.einsum('nij,nj->ni', mat[:, :3, :3], position[used]) + mat[:, :3, 3]
                        result[used] += p * w[used, None]
                        total[used] += w[used, None]
                result /= total
            else:
                mat = world(i)
                result = position @ mat[:3, :3].T + mat[:3, 3]
            result *= MIRROR
            bounds.extend((result.min(axis=0), result.max(axis=0)))
    corners = np.array(bounds)
    require(np.isfinite(corners).all(), 'invalid idle bounds ' + actor.id)
    return np.stack([corners.min(axis=0), corners.max(axis=0)])


def audit(repo, packed, report, native=None):
    assets = repo/'game/assets'
    metadata = read(packed/'.tide-cache.json')
    native_rows = {r['id']: r for r in read(native/'native.json')} if native else {}
    native_cache = read(native.parent/'QaProject/Assets/Resources/Actors/.tide-cache.json') if native else {}
    moves = read(repo/'valley/art/party-moves.json') | read(repo/'valley/art/tide/party-moves.json')
    report.mkdir(parents=True, exist_ok=True)
    rows = []
    for key, item in sorted(metadata.items()):
        src = assets/(f'tide/catalog/{key}.glb' if key.isnumeric() else f'party-{key}.glb')
        blob = src.read_bytes()
        require(item['source'] == sha256(blob).hexdigest(), 'stale GLB ' + key)
        require(key.isnumeric() or key in moves, 'unknown party member ' + key)
        actor = Actor(blob, key)
        stats = item['stats']
        corners = pose_bounds(actor)
        size = corners[1] - corners[0]
        scale = moves[key]['scale'] if key in moves else 1
        stream = (packed/(key+'.tideactor')).read_bytes()
        require(stream.startswith(SCHEMA.encode()), 'format')
        raw = zlib.decompress(stream[8:], wbits=-15)
        n = struct.unpack_from('<I', raw)[0]
        meta = json.loads(raw[4:4+n])
        require([a['name'] for a in meta['clips']] == [a['name'] for a in actor.doc['animations']], key+' clip name')
        require([t['name'] for t in meta['nodes']] == [t['name'] for t in actor.doc['nodes']], key+' node name')
        for output, digest in item['outputs'].items():
            require(sha256((packed/output).read_bytes()).hexdigest() == digest, key+' packed output')
        error = ''
        if key in native_rows:
            sample = native_rows[key]
            require(item['source'] == native_cache[key]['source'], 'stale native sample '+key)
            require(item['outputs'] == native_cache[key]['outputs'], 'stale Unity inputs '+key)
            require(sample['names'] == stats['clips'], key+' Unity names')
            for field in ('vertices', 'triangles', 'meshes'):
                require(sample[field] == stats[field], key+' Unity '+field)
            require(sample['morphs'] == stats['shapes'], key+' Unity shapes')
            baked = np.array([[sample[bound][axis] for axis in 'xyz'] for bound in ('min', 'max')])
            error = round(float(np.max(np.abs(corners - baked))), 7)
            require(error < .001, key+' Unity idle bounds delta '+str(error))
        rows.append([key, moves.get(key, {}).get('name', ''), stats['vertices'], stats['triangles'],
                     stats['maxWeights'], stats['shapes'], len(stats['clips']),
                     *(round(float(x), 6) for x in [*size, corners[0, 1], scale, scale*size[1]]),
                     error, item['source']])
    require(len(rows) == 100 and len(moves) == 25, 'expected 25 party and 75 catalog models')
    with (report/'models.csv').open('w', encoding='utf-8-sig', newline='') as csvfile:
        writer = csv.writer(csvfile)
        writer.writerow(['id','角色名','顶点','三角面','单点最大权重数','形变数','片段数',
                         '待机宽X','待机高Y','待机深Z','待机最低Y','外层倍率','应用倍率后高度',
                         'Unity抽检六面最大偏差','GLB_SHA256'])
        writer.writerows(rows)
    if native:
        shutil.copyfile(native/'native.json', report/'native.json')
        for key in native_rows:
            for index in range(6):
                name = f'{key}-{index}.png'
                if (native/name).is_file():
                    shutil.copyfile(native/name, report/name)
        gallery(report, rows, native_rows)
    print('Actors', len(rows), 'Clips', sum(r[6] for r in rows), 'Native', len(native_rows),
          'Max native bound delta', max((r[-2] for r in rows if r[-2] != ''), default=None))


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[3]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--packed', type=Path, default=root/'Tide/Assets/Resources/Actors')
    parser.add_argument('--native', type=Path)
    parser.add_argument('--report', type=Path, default=root/'verification/valley/tide/unityimport')
    args = parser.parse_args()
    audit(root, args.packed, args.report, args.native)
