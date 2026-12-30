"""Generate data/price-sheets.js from a Par14a checkout and the same Steckbriefe used by operators.py."""
from pathlib import Path
from decimal import Decimal, ROUND_HALF_UP
import csv,json,sys
base=Path(sys.argv[1])/'data'
extra=json.loads(Path(sys.argv[2]).read_text().split('window.STECKBRIEFE = ')[1].strip().rstrip(';'))
operators=dict(json.loads(Path('data/operators.js').read_text().split('window.gridOperators=')[1].strip().rstrip(';'))['names'])
def read(path):
    with path.open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))
def gross(value):
    if not value:return None
    return float((Decimal(value)*Decimal('1.19')).quantize(Decimal('.01'),rounding=ROUND_HALF_UP))
def windows(s):
    out=[]
    def minutes(t):
        h,m=map(int,t.split(':'))
        assert 0<=h<=24 and 0<=m<60 and (h<24 or m==0)
        return 60*h+m
    for part in s.split('|') if s else []:
        a,b=map(minutes,part.split('-'))
        assert a!=b
        out.extend([[a,b]] if a<b else [[a,1440],[0,b]])
    return [p for p in out if p[0]<p[1]]
data={}
for year in ('2026','2027'):
    yearData=data[year]={}
    periods={}
    for row in read(base/year/'m3_zeitfenster.csv'):
        q=int(row['quartal'])
        pair=[windows(row['ht']),windows(row['nt'])]
        used=set()
        for a,b in sum(pair,[]):
            assert not used.intersection(range(a,b)),row
            used.update(range(a,b))
        periods.setdefault(row['vnb_id'],{})[q]=pair
    for row in read(base/year/'preisblatt.csv'):
        k=row['vnb_id']
        name=extra['je_id'][k]['n'].replace('＆','&').strip()
        assert name in operators and name not in yearData
        q=periods.get(k,{})
        assert set(q)=={int(n) for n in row['m3_quartale_aktiv'].split(',') if n},k
        link=row['preisblatt_url'] or row['quelle_seite_url']
        assert link.startswith(('https://','http://'))
        values=[gross(row[field]) for field in ('std_arbeitspreis_ct_kwh','m1_reduzierung_eur_a','m2_arbeitspreis_ct_kwh','m2_grundpreis_eur_a','m3_ht_ct_kwh','m3_st_ct_kwh','m3_nt_ct_kwh')]
        yearData[name]=dict(zip(('ap','pausch','m2','gp','ht','st','nt'),values),q=q,url=link,draft=row['status']!='endgueltig',conflict='widerspr' in row['hinweise'].lower())
# Stadtwerke Kusel, final 12 Dec 2025, pp. 3–4. Prices in the PDF exclude VAT.
winter=[[[600,930],[1020,1155]],[[0,405],[1425,1440]]]
data['2026']['Stadtwerke Kusel GmbH']=dict(ap=gross('6.93'),pausch=gross('119.20'),m2=gross('2.77'),gp=None,ht=gross('8.44'),st=gross('6.93'),nt=gross('2.77'),q={1:winter,4:winter},url='https://stadtwerke.kusel.de/fileadmin/user_upload/Netze/Stromnetz/Netzentgelte/Preisblatt_endgueltige_NNE_2026_Kusel_20251212.pdf')
# Additional original sheets, in net ct/kWh and EUR/year. The Peißenberg sheet also gives rounded gross rates.
for k,url in json.loads(Path('scripts/extra-prices.json').read_text()).items():
    ap,m1,m2,ht,nt,quarters,high,low={
     '911':('8.54','131.28','3.42','11.38','3.42','1234','11:00-13:00|17:00-20:00','23:00-05:00'),
     '245':('6.20','113.73','2.48','8.55','1.10','1234','17:00-23:00','23:00-06:00'),
     '7087':('10.29','144.40','4.12','12.35','2.65','14','08:30-15:15|17:15-21:15','23:00-06:45'),
     '313':('7.60','124.20','3.04','9.88','3.04','14','17:00-19:15','02:15-05:00'),
     '512':('5.07','105.25','2.03','8.13','2.03','14','17:30-19:30','02:00-04:00'),
     '257':('9.77','140.50','3.91','14.22','1.95','1234','17:45-22:00','00:00-07:00'),
     '751':('7.21','121.30','2.89','7.93','2.66','14','07:30-20:45','23:30-05:30')
    }[k]
    name=extra['je_id'][k]['n'].replace('＆','&').strip()
    assert name in operators
    record=dict(ap=gross(ap),pausch=gross(m1),m2=gross(m2),gp=0,ht=gross(ht),st=gross(ap),nt=gross(nt),q={int(n):[windows(high),windows(low)] for n in quarters},draft=k in ['512','751'],url=url,archived=k in ['257','751'])
    if k=='512':record.update(ap=6.03,st=6.03,m2=2.42,nt=2.41,ht=9.67,pausch=125.25)
    data['2026'][name]=record
name='Freisinger Stadtwerke Versorgungs-GmbH'
assert name in operators
winter=[[[1050,1200]],[[0,360]]]
data['2026'][name]=dict(ap=gross('7.22'),pausch=gross('121.38'),m2=gross('2.89'),gp=0,ht=gross('10.11'),st=gross('7.22'),nt=gross('2.61'),q={1:winter,4:winter},url='https://www.freisinger-stadtwerke.de/de/Netze/Stromnetz/Netzdaten-Strom/Netzzugang-Entgelte/Preisblatt-finale-Netznutzungsentgelte-Strom-ab-01.01.2026.pdf')
# 2027 preliminary sheet leaves 17:15-17:30 unassigned.
data['2027'][name]=dict(ap=gross('8.39'),pausch=gross('130.15'),m2=gross('3.36'),gp=0,ht=gross('11.30'),st=gross('8.39'),nt=gross('3.35'),q={},draft=True,conflict=True,url='https://www.freisinger-stadtwerke.de/de/Netze/Stromnetz/Prefooter/Preisblatt-Strom-vorlaeufige-Netznutzungsentgelte-01.01.2027-Stand-30.10.2026.pdf')
for year,d in data.items():print(year,len(d),sum(bool(r['q']) for r in d.values()),sum(bool(r.get('draft')) for r in d.values()))
Path('data/price-sheets.js').write_text('// Par14a-Database (the78mole), https://github.com/the78mole/Par14a-Database, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ · bearbeitet, brutto, um weitere Originalpreisblätter ergänzt\nwindow.priceSheets='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
with Path('data/coverage.csv').open('w',encoding='utf-8-sig',newline='') as f:
    writer=csv.writer(f,delimiter=';',lineterminator='\n')
    writer.writerow(['Netzbetreiber','Jahr','Modul 1 und 2','Modul 3','Quelle'])
    for name in sorted(operators):
        for year,records in data.items():
            r=records.get(name,{})
            writer.writerow([name,year,'fehlt' if not r else 'vorläufig' if r.get('draft') else 'vorhanden',
                            'Widerspruch' if r.get('conflict') else 'vorhanden' if r.get('q') else 'fehlt',r.get('url','')])
