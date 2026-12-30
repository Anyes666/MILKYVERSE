"""Drop supplanted mesh and image data without re-encoding any animation sampler."""
def finish(a,where):
    g=a.g
    used=set()
    for m in g['meshes']:
        for p in m['primitives']:
            used.add(p['indices']);used.update(p['attributes'].values())
    for anim in g['animations']:
        for s in anim['samplers']:used.update([s['input'],s['output']])
    used.add(g['skins'][0]['inverseBindMatrices'])
    order=sorted(used);mapping={key:i for i,key in enumerate(order)}
    for m in g['meshes']:
        for p in m['primitives']:
            p['indices']=mapping[p['indices']];p['attributes']={k:mapping[v] for k,v in p['attributes'].items()}
    for anim in g['animations']:
        for s in anim['samplers']:
            for k in ['input','output']:s[k]=mapping[s[k]]
    g['skins'][0]['inverseBindMatrices']=mapping[g['skins'][0]['inverseBindMatrices']]
    g['accessors']=[g['accessors'][key] for key in order]
    rows=g['accessors']+g['images']
    data=bytearray();views=[];trans={}
    for row in rows:
        key=row['bufferView']
        if key not in trans:
            trans[key]=len(views)
            v=g['bufferViews'][key];off=v.get('byteOffset',0)
            data.extend(bytes((-len(data))%4))
            views.append(dict(v,byteOffset=len(data)))
            data.extend(a.binary[off:off+v['byteLength']])
        row['bufferView']=trans[key]
    g['bufferViews']=views;a.binary=data
    tris=sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes'] for p in m['primitives'])
    print(tris,'triangles',len(data),'buffer bytes')
    assert tris<90000
    a.save(where)
