"""Run after weather.py with the same cache directory. DWD CDC hourly N and RR."""
import base64, datetime as dt, json, re, struct, subprocess, sys, zipfile
from pathlib import Path

cache=Path(sys.argv[1])
base='https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/'
start=dt.datetime(2024,12,31,23)
hours={(start+dt.timedelta(hours=i)).strftime('%Y%m%d%H').encode(): i for i in range(8761)}

def fetch(file,url):
    path=cache/file
    if not path.exists():
        tmp=path.with_suffix('.partial')
        subprocess.run(['curl','-fsSL','--retry','2',base+url,'-o',str(tmp)],check=True)
        tmp.replace(path)
    return path

def rows(kind,code,station):
    catalog=fetch(kind,kind+'/historical/').read_text()
    files=re.findall('stundenwerte_'+code+'_'+station+r'_[0-9]{8}_[0-9]{8}_hist\.zip',catalog)
    file=max(files,key=lambda f:f.split('_')[4])
    with zipfile.ZipFile(fetch(file,kind+'/historical/'+file)) as z:
        with z.open(next(n for n in z.namelist() if n.startswith('produkt'))) as source:
            for line in source:
                if b';2025' not in line and b';2024123123' not in line: continue
                a=line.split(b';')
                i=hours.get(a[1].strip())
                if i is not None: yield i,a

result={}
for station in re.findall('"id": "([0-9]+)"',Path('data/weather-2025.js').read_text()):
    # Bits 0–3 cloud octas, 4–5 state, 6–15 precipitation in tenths of a mm.
    # Missing cloud and precipitation have independent markers.
    values=[15 | (1023<<6)]*8760
    for i,a in rows('cloudiness','N',station):
        cover=int(a[4])
        if i<8760 and 0<=cover<=8: values[i]=(values[i]&~15)|cover
    for end,a in rows('precipitation','RR',station):
        amount=round(float(a[3])*10)
        state={6:1,7:2,8:3}.get(int(a[5]),0)
        if end>0 and 0<=amount<1023:
            values[end-1]=(values[end-1]&15)|(state<<4)|(amount<<6)
    result[station]=base64.b64encode(struct.pack('<8760H',*values)).decode()
    print(station,sum((x&15)<=8 for x in values),sum(x>>6<1023 for x in values),flush=True)
assert len(result)==34
Path('data/conditions-2025.js').write_text('// Quelle: Deutscher Wetterdienst, CDC N/RR 2025. Aufbereitung: scripts/conditions.py\nwindow.dwdConditions='+json.dumps(result)+';\n')
