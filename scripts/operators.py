"""Generate the local municipal lookup from the public Energiewende-Dashboard extracts."""
import json,sys
from pathlib import Path
def read(file,name):
    return json.loads(Path(file).read_text().split('window.'+name+' = ')[1].strip().rstrip(';'))
grid=read(sys.argv[1],'NETZ')
directory=read(sys.argv[2],'STECKBRIEFE')
def clean(s):return s.replace('＆','&').strip()
names={k:clean(v['n']) for k,v in directory['je_id'].items()}
meta={k:v['la'] for k,v in directory['je_id'].items()}
areas=[]
for group in ('ebenen','unbestimmt'):
    for feature in grid[group]['ns']['features']:
        p=feature['properties']
        if group=='ebenen':
            key=p['v']
            names.setdefault(key,clean(p['n']))
            meta[key]=(p.get('p','')+' '+meta.get(key,'')).strip()
            candidates=[names[key]]
        else:
            candidates=[names.get(v[3],clean(v[1])) for v in p.get('k',[])]
        for polygon in feature['geometry']['coordinates']:
            areas.append((candidates,polygon))
index={}
for key,name in names.items():index[name]=meta.get(key,'')
for options,_ in areas:
    for name in options:index.setdefault(name,'')
lookup={name:i for i,name in enumerate(index)}
# Integer deltas, signed variable-length encoding, precision 1e-5 degrees.
def code(n):
    v=n*2 if n>=0 else -2*n-1
    s=''
    while v>=32:
        s+=chr(95+(v&31))
        v>>=5
    return s+chr(63+v)
regions=[]
for options,poly in areas:
    if not options:continue
    rings=[]
    for ring in poly:
        x=y=0
        parts=[]
        for lon,lat in ring:
            a,b=round(lon*1e5),round(lat*1e5)
            parts.extend([code(a-x),code(b-y)])
            x,y=a,b
        rings.append(''.join(parts))
    xs,ys=zip(*poly[0])
    regions.append([min(xs),min(ys),max(xs),max(ys),[lookup[n] for n in options],rings])
data=dict(date=grid['stand'],names=list(index.items()),areas=regions)
print(len(index),len(regions))
Path('data/operators.js').write_text('// BNetzA MaStR und GeoBasis-DE / BKG VG250, bearbeitet über Energiewende-Dashboard, dl-de/by-2-0\nwindow.gridOperators='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
