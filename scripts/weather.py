"""Generate data/weather-2025.js from DWD CDC. Run from repository root with a cache outside the repo."""
import base64, datetime as dt, json, re, struct, subprocess, sys, zipfile
from pathlib import Path

cache = Path(sys.argv[1])
cache.mkdir(parents=True, exist_ok=True)
base = 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/'

def fetch(file, url):
    path = cache / file
    if not path.exists():
        tmp = path.with_suffix('.partial')
        subprocess.run(['curl','-fsSL','--retry','2',base+url,'-o',str(tmp)],check=True)
        tmp.replace(path)
    return path

# The price series begins at 00:00 CET, or 23:00 UTC on the preceding day.
start = dt.datetime(2024,12,31,23)
hours = {(start+dt.timedelta(hours=i)).strftime('%Y%m%d%H').encode(): i for i in range(-1,8763)}

def read(path, solar):
    values = [[0.,0.,0.] for _ in range(8760)]
    with zipfile.ZipFile(path) as archive:
        with archive.open(next(n for n in archive.namelist() if n.startswith('produkt'))) as rows:
            for row in rows:
                if b';2025' not in row and b';20241231' not in row and b';20260101' not in row: continue
                cols = row.split(b';')
                stamp = cols[1].strip()
                i = hours.get(stamp[:10])
                if i is None: continue
                if solar:
                    # UTC interval end. Split hourly J/cm² by overlap with UTC clock hours.
                    diffuse, global_ = map(float,cols[4:6])
                    if not (0 <= diffuse <= 500 and 0 <= global_ <= 500): continue
                    minute = int(stamp[11:13])/60
                    for j,weight in [(i-1,1-minute),(i,minute)]:
                        if 0<=j<8760:
                            values[j][0]+=weight
                            values[j][1]+=global_*weight/.36
                            values[j][2]+=min(diffuse,global_)*weight/.36
                else:
                    t=float(cols[3])
                    if 0<=i<8760 and -60<t<60: values[i]=[1,t,0]
    return values

catalog=fetch('temp','air_temperature/historical/').read_text()
stations=fetch('stations','solar/ST_Stundenwerte_Beschreibung_Stationen.txt').read_text('latin1')
result=[]
for row in stations.splitlines()[2:]:
    a=row.split()
    if len(a)<7 or a[1]>'20250101' or a[2]<'20251231' or int(a[3])>950: continue
    n=a[0]
    matches=re.findall(r'stundenwerte_TU_'+n+r'_[0-9]{8}_([0-9]{8})_hist.zip',catalog)
    if not matches or max(matches)<'20251231': continue
    file=re.search(r'stundenwerte_TU_'+n+r'_[0-9]{8}_'+max(matches)+'_hist.zip',catalog)[0]
    solar=read(fetch(n+'.zip','solar/stundenwerte_ST_'+n+'_row.zip'),True)
    temp=read(fetch(n+'T.zip','air_temperature/historical/'+file),False)
    data=bytearray()
    missing=0
    for (weight,ghi,dhi),(ok,t,_) in zip(solar,temp):
        if not ok or weight<.95:
            missing+=1
            data.extend(struct.pack('<hHH',-32768,0,0))
        else:
            data.extend(struct.pack('<hHH',round(t*10),round(ghi/weight),round(dhi/weight)))
    print(n,row[61:102].strip(),missing,flush=True)
    if missing>876: continue
    result.append(dict(id=n,name=row[61:102].strip(),lat=float(a[4]),lng=float(a[5]),data=base64.b64encode(data).decode()))
assert len(result)>=20
Path('data/weather-2025.js').write_text('// Quelle: Deutscher Wetterdienst, CDC ST/TU 2025. Aufbereitung: scripts/weather.py\nwindow.dwd2025='+json.dumps(result,ensure_ascii=False)+';\n')
