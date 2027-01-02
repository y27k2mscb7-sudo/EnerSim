"""Monthly DWD ST/TU climatology. Raw downloads remain in an external cache."""
import calendar, concurrent.futures, json, re, subprocess, sys, zipfile
from pathlib import Path

cache = Path(sys.argv[1])
cache.mkdir(exist_ok=True, parents=True)
base = 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/'
sites = json.loads(Path('data/weather-2025.js').read_text().split('window.dwd2025=')[1].strip().rstrip(';'))

def fetch(url):
    path = cache / (url.split('/')[-1] or 'catalog')
    if not path.exists():
        subprocess.run(['curl','-fsSL','--max-time','90','--retry','2',base+url,'-o',str(path)+'.part'],check=True)
        Path(str(path)+'.part').replace(path)
    return path

catalog = fetch('air_temperature/historical/').read_text()
def aggregate(path, solar):
    sums, counts = [0.]*120, [0]*120
    with zipfile.ZipFile(path) as archive:
        with archive.open(next(n for n in archive.namelist() if n.startswith('produkt'))) as rows:
            for row in rows:
                if b';202' not in row and b';201' not in row: continue
                cols = row.split(b';')
                date = cols[1].strip()
                if not b'201601' <= date[:6] <= b'202512': continue
                i = (int(date[:4])-2016)*12+int(date[4:6])-1
                value = float(cols[5 if solar else 3])
                if (0 <= value <= 500 if solar else -60 < value < 60):
                    sums[i] += value
                    counts[i] += 1
    result = []
    for i, count in enumerate(counts):
        hours = calendar.monthrange(2016+i//12,1+i%12)[1]*24
        result.append(round(sums[i]/count*(hours/360 if solar else 1),2) if count >= .98*hours else None)
    return result

def station(site):
    sid = site['id']
    files = re.findall('stundenwerte_TU_'+sid+r'_\d{8}_\d{8}_hist.zip', catalog)
    try:
        sun = aggregate(fetch('solar/stundenwerte_ST_'+sid+'_row.zip'), True)
        air = aggregate(fetch('air_temperature/historical/'+max(files)), False)
        print(sid, sun[-1], air[-1], flush=True)
        return sid, [sun,air]
    except (ValueError, subprocess.CalledProcessError,zipfile.BadZipFile) as error:
        print(sid,error,flush=True)
        return sid,None

with concurrent.futures.ThreadPoolExecutor(5) as pool:
    records = {k:v for k,v in pool.map(station,sites) if v}
assert len(records)>=15
Path('data/weather-history.js').write_text('// DWD CDC ST/TU 2016–2025 · scripts/weather-history.py\nwindow.weatherHistory='+json.dumps(records,separators=(',',':'))+';\n')
