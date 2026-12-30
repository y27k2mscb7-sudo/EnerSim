"""Generate lookup from BKG VG250 GEM (EPSG:25832). Requires pyproj and pyshp."""
import json,sys,shapefile
from pathlib import Path
from pyproj import Transformer
transform=Transformer.from_crs(25832,4326,always_xy=True).transform
def encode(n):
    v=n*2 if n>=0 else -2*n-1
    s=''
    while v>=32:
        s+=chr(95+(v&31))
        v>>=5
    return s+chr(63+v)
areas=[]
for row in shapefile.Reader(sys.argv[1]).iterShapeRecords():
    r=row.record
    if r.GF not in (4,):continue
    shape=row.shape
    x,y=transform(*zip(*shape.points))
    rings=[]
    for start,end in zip(shape.parts,list(shape.parts[1:])+[len(x)]):
        a=b=0
        parts=[]
        for i in range(start,end):
            u,v=round(x[i]*1e5),round(y[i]*1e5)
            parts.extend((encode(u-a),encode(v-b)))
            a,b=u,v
        rings.append(''.join(parts))
    areas.append([round(min(x),5),round(min(y),5),round(max(x),5),round(max(y),5),r.AGS,r.GEN,r.LKZ,rings])
print(len(areas))
Path('data/municipalities.js').write_text('// VG250 © GeoBasis-DE / BKG 2026, dl-de/by-2-0, transformed to WGS84 and compressed\nwindow.municipalAreas='+json.dumps(areas,ensure_ascii=False,separators=(',',':'))+';\n')
