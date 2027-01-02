"""Generate GitHub Pages routes with Python's standard library. Run from repo root."""
from pathlib import Path
from html import escape
import json,re

def template(name):
    return Path('scripts/site',name+'.html').read_text()

base='https://y27k2mscb7-sudo.github.io/EnerSim/'
topics=json.loads(Path('scripts/site/topics.json').read_text())
examples=json.loads(Path('scripts/site/examples.json').read_text())

basics=json.loads(Path('scripts/site/basics.json').read_text())

def example(slug):
    data=examples[slug]
    peak=max(value for _,value in data['bars'])
    heading,*paragraphs=basics[slug]
    intro=f'<h2>{escape(heading)}</h2>'+''.join(f'<p>{escape(text)}</p>' for text in paragraphs)
    chart=f'<figure class="example" data-topic="{slug}" data-unit="{data["unit"]}"><small>RECHENBEISPIEL</small><h2>'+escape(data['title'])+'</h2>'
    for label,value in data['bars']:
        show_cents=data['unit']=='€' and any(isinstance(v,float) for _,v in data['bars'])
        number=(f'{value:,.2f}' if show_cents else f'{value:,}').translate(str.maketrans(',.','.,'))
        chart+=f'<div class="measure"><span>{escape(label)}</span><strong>{number} {escape(data["unit"])}</strong><i aria-hidden="true" style="--share:{100*value/peak:.3f}%"></i></div>'
    chart+='<figcaption>'+escape(data['note'])+'</figcaption></figure>'
    return intro+chart+'<p class="exampleContext">Die folgenden Zahlen beziehen sich auf das ursprüngliche Beispiel. Deine Änderungen gelten nur für die Grafik.</p>'+''.join(f'<h2>{escape(title)}</h2><p>{escape(body)}</p>' for title,body in data['sections'])

tools={
 'schnellcheck':('schnellcheck','Schnellcheck für dein Energiebudget','Finde mit wenigen Angaben eine erste Kombination aus Solaranlage, Speicher, Wärmepumpe und Wallbox.'),
 'verbrauchsanalyse':('datenimport','Verbrauch analysieren','Werte Rechnungen und Viertelstundenwerte aus. Vergleiche fünf Stromkostenszenarien mit deinem eigenen Verbrauch.'),
 'angebotspruefung':('angebote','Angebote prüfen','Vergleiche bis zu acht Installateursangebote nach Bruttopreis, Anlagengröße und Wirtschaftlichkeit.'),
 'rechner':('planen','Detailplanung','Simuliere Photovoltaik, Speicher, Heizung, Wallbox und Stromtarif für dein Einfamilienhaus.'),
 'projekte':('projekte','Meine Projekte','Öffne deine lokal gespeicherten Anlagenvarianten und vergleiche Kosten, Ersparnis und Amortisation.')
}
paths={'schnellcheck':'Schnellcheck','verbrauchsanalyse':'Verbrauch analysieren','angebotspruefung':'Angebote prüfen','rechner':'Detailplanung','projekte':'Meine Projekte'}
service={'ueber-uns':'Über uns','beratung':'Beratung','kontakt':'Kontakt','impressum':'Impressum','datenschutz':'Datenschutz','haftung':'Modellgrenzen'}
waiting={'beratung','kontakt','impressum','ueber-uns','datenschutz'}
urls=[]
def emit(slug,page):
    out=Path(slug,'index.html') if slug!='legacy' else Path('EnerSim.html')
    out.parent.mkdir(exist_ok=True)
    page=re.sub(r'((?:css/menu\.css|js/menu\.js))(?:\?v=[\w-]+)?',r'\1?v=nav-2',page)
    out.write_text('\n'.join(line.rstrip() for line in page.splitlines())+'\n')
    if slug not in waiting|{'legacy','projekte'}:urls.append(base+(slug+'/' if slug else ''))

def meta(slug,desc):
    tag='<meta name="description" content="'+escape(desc)+'">'
    if slug in waiting|{'legacy','projekte'}:return tag+'\n<meta name="robots" content="noindex,follow">'
    return tag+'\n<link rel="canonical" href="'+base+(slug+'/' if slug else '')+'">'

def link(url,label):
    return f'<a href="{url}">{escape(label)}</a>'

def navigation(root,app):
    def group(items):
        return '\n'.join(link(root+k+'/',v) for k,v in items.items())
    icons={
        'schnellcheck':'M13 2 4 14h7l-1 8 10-13h-8z',
        'verbrauchsanalyse':'M4 20V10m6 10V4m6 16v-7m5 7H2',
        'angebotspruefung':'M13 3H4v18h9M8 8h6M8 12h3m4 5 2 2 5-6M13 3l5 5v2',
        'rechner':'M3 11 12 3l9 8v10H3zM9 21v-7h6v7',
        'projekte':'M2 5h8l2 3h10v12H2zM2 11h20'}
    def action(k):
        icon=f'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{icons[k]}"/></svg>'
        label=icon+paths[k]
        if app and k=='projekte':
            return f'<button type="button" id="menuProjects">{label}</button>'
        href='#'+tools[k][0] if app else root+k+'/'
        return f'<a href="{href}">{label}</a>'
    anchors=''.join(action(k) for k in ['schnellcheck','rechner','verbrauchsanalyse','angebotspruefung','projekte'])
    menu=f"""<dialog id="siteMenu" aria-labelledby="menuTitle">
<div class="menuHead"><h2 id="menuTitle">Menü</h2><button type="button" id="menuClose" aria-label="Menü schließen" autofocus>×</button></div>
<nav aria-label="Hauptmenü">
<div class="menuHome">{link(root,'Startseite')}</div>
<div class="menuActions">{anchors}</div>
<details name="menuSection"><summary>Einstieg</summary>
{link(root+'#ablauf','So funktioniert’s')}{group({'demo':'3D-Beispiel','foerderungen':'Förderungen'})}</details>
<details name="menuSection"><summary>Energiewissen</summary>
{group({'wissen':'Alle Themen','netzdienlichkeit':'Netzdienlichkeit'})}
{group({k:t[1] for k,t in topics.items()})}</details>
<details name="menuSection"><summary>Hilfe &amp; Kontakt</summary>
{link(root+'#faq','Häufige Fragen')}{group({'methodik':'Methodik und Quellen',**{k:service[k] for k in ['beratung','kontakt','ueber-uns']}})}</details>
<div class="menuLegal">{group({k:service[k] for k in ['impressum','datenschutz','haftung']})}</div>
</nav></dialog>"""
    links='<div class="links">'+group({'methodik':'Methodik und Quellen',**service})+'</div>'
    foot='<footer class="wrap bottom">'+links+'<p>Energy Simulation Tool · Modellrechnung für Einfamilienhäuser in Deutschland</p></footer>'
    return menu,links,foot

def top(root,app):
    s=template('top')
    if not app:
        s=s.replace('href="#intro"',f'href="{root}"').replace('href="#planen"',f'href="{root}rechner/"').replace('<button type="button" class="vaultOpen">Meine Projekte</button>',f'<a class="account" href="{root}projekte/">Meine Projekte</a>')
    return s

def page(slug,title,desc,content,js=''):
    root='../' if slug else './'
    menu,_,footer=navigation(root,False)
    head=template('app').split('<body')[0].replace('@TITLE@',escape(title)+' · Energy Simulation Tool').replace('@META@',meta(slug,desc))
    head=re.sub('<link rel="stylesheet" href="css/(quick|offers|import|projects)\\.css[^"]*">','',head)
    head=head.replace('href="css/',f'href="{root}css/')
    if slug in examples:
        head=head.replace('</head>','<link rel="stylesheet" href="../css/wissen.css?v=2"><script defer src="../js/wissen.js?v=1"></script></head>')
    mast=top(root,False)
    if not slug:
        head=head.replace('</head>','<link rel="stylesheet" href="./css/night.css"><link rel="preload" as="image" href="./assets/haus-abend.jpg"></head>')
        mark='<svg width="48" height="34" viewBox="0 0 48 34" fill="#e1f9b9" aria-hidden="true"><path d="M12 1H34L21 22H0ZM30 12H48L35 33H17Z"/></svg>'
        mast=re.sub(r'<svg.*?</svg>',mark,mast,count=1)
        content=content.replace('@MAST@',mast)
    else:
        content=f'<div class="wrap">{mast}</div>\n'+content
    legacy='<script src="js/legacy-links.js"></script>' if not slug else ''
    emit(slug,head.replace('</head>',legacy+'</head>')+f"""<body data-root="{root}">
<div id="intro">{content.replace('@ROOT@',root)}
{footer}</div>{menu}
<script src="{root}js/menu.js?v=pages-1"></script><script src="{root}js/site.js"></script>{js}
</body></html>""")

def read(title,body,cta='',label='Zur Detailplanung'):
    return '<div class="wrap read"><div class="eyebrow">ENERGY SIMULATION TOOL</div><h1>'+title+'</h1>'+body+(f'<a class="pill" href="{cta}">{label} →</a>' if cta else '')+'</div>'

def listlinks(items):
    return '<div class="linkList">'+''.join(link('../'+k+'/',v[0]) for k,v in items.items())+'</div>'

icons=['M13 2 4 14h7l-1 8 10-13h-8z','M2 21V14H6V21ZM10 21V9H14V21ZM18 21V3H22V21Z','M14 21H4V2H15L19 6V10M14 2V7H19M7 10H12M7 14H10M20 16A4 4 0 1 1 12 16A4 4 0 1 1 20 16M19 19L23 23','M12 1V3M14 5A2 2 0 1 1 10 5A2 2 0 1 1 14 5M11 7L4 23M13 7L20 23M4 13Q12 20 20 13']
cards=''
for (slug,title),icon,desc,cta in zip(paths.items(),icons,[
 'Finde in etwa zwei Minuten eine erste Empfehlung für dein Budget.',
 'Nutze Rechnungen oder Smart-Meter-Daten für deinen Kostenvergleich.',
 'Vergleiche Preise und Anlagengrößen aus bis zu acht PDFs.',
 'Plane dein System mit Dach, Fahrzeiten, Heizung und Tarif.'],['Check starten','Daten einlesen','Angebote vergleichen','Haus planen']):
    cards+=f'<a href="{slug}/"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="{icon}"/></svg><h3>{title}</h3><p>{desc}</p><b>{cta} →</b></a>'
questions=link('netzdienlichkeit/','Was bedeutet Netzdienlichkeit für mein Haus?')+''.join(link(k+'/',topics[k][0]) for k in ['batteriespeicher-rechner','v2h-rechner','waermepumpen-rechner','dynamischer-stromtarif','hems-rechner'])
home=template('home').replace('@VISUAL@',template('visual')).replace('@PATHS@',cards).replace('@SAMPLE@',template('sample')).replace('@QUESTIONS@',questions).replace('@STEPS@',template('steps').replace('#planen','rechner/')).replace('@FAQ@',template('faq'))
page('','Energierechner für PV, Speicher, Wärmepumpe und E-Auto','Simuliere dein Energiesystem und vergleiche Investitionskosten, mögliche Zuschüsse und Ersparnisse für dein Haus.',home)
page('demo','Interaktives 3D-Energiehaus','Entdecke vier Beispielszenarien mit animierten Energieflüssen, Wetter und Tagesdiagramm.',read('Dein Haus im Energiefluss',template('sample').replace('id="sample"','id="sample" data-start="yes"')))
page('netzdienlichkeit','Netzdienlichkeit und § 14a EnWG','Was bedeutet Netzsteuerung für dein Haus? Vorteile, Kosten, Smart Meter und Steuerbox im Überblick.',read('Netzdienlichkeit im Alltag',template('grid').replace('@EXAMPLE@',example('netzdienlichkeit')),'../rechner/#netz','Geräte im Rechner prüfen'))
page('wissen','Energiewissen und Sektorenkopplung','Wie arbeiten PV, Wärmepumpe, Speicher und Wallbox zusammen? Erkunde den Beispieltag und die einzelnen Technologien.',read('Energiewissen für dein Zuhause',listlinks({'netzdienlichkeit':['Wie funktioniert Netzdienlichkeit im Alltag?'],**topics}))+template('sectors'),'<script src="../js/landing.js"></script>')
page('foerderungen','Förderungen für Heizung und Energiesystem','Vergleiche den Eigenanteil beim Heizungstausch und prüfe mögliche regionale Zuschüsse und Netzentgelte.',read('Welche Förderung passt zu deinem Vorhaben?','<p>Für PV, Batteriespeicher und Wallbox prüft die Detailplanung ausgewählte regionale Förderprogramme anhand des Standorts. Sie deckt nicht alle Gemeinden ab. Ein Betrag von 0 € schließt weitere Programme nicht aus.</p><p>Die KfW-Schätzung im Rechner hat den Stand Dezember 2026. Prüfe die aktuellen Bedingungen beim Fördergeber vor einer Beauftragung.</p>','../rechner/#wirt','Förderungen im Rechner prüfen')+template('funding'),'<script src="../js/payback.js"></script>')
page('methodik','Berechnungsmethodik und Datenquellen','So simuliert der Rechner Verbrauch, PV, dynamische Tarife und Speicher im Modelljahr 2025.',read('So entsteht deine Simulation',template('method'),'../rechner/'))
for slug,(title,short,step,h1,a,h2,b) in topics.items():
    path={'datenimport':'verbrauchsanalyse','angebote':'angebotspruefung'}.get(step)
    url='../'+path+'/' if path else '../rechner/#'+step
    body=f'<h2>{h1}</h2><p>{a}</p>{example(slug)}<h2>{h2}</h2><p>{b}</p><p><a href="../methodik/">So rechnet das Modell</a> · <a href="../wissen/">Alle Themen</a></p>'
    if slug=='14a-enwg-rechner':
        body+='<p><a href="https://www.bundesnetzagentur.de/DE/Vportal/Energie/SteuerbareVBE/Netzentgelt_table.html">Bundesnetzagentur · Voraussetzungen und Module</a></p>'
    page(slug,title,a,read(title,body,url,short if path else 'Im Rechner ausprobieren'))

for slug,body in {
 'ueber-uns':'<p>Energy Simulation Tool unterstützt Haushalte beim Vergleich von Investitionen in Strom, Wärme und Mobilität.</p><h2>In Vorbereitung</h2><p>Die Vorstellung der Betreiber folgt.</p>',
 'beratung':'<h2>In Vorbereitung</h2><p>Online-Termine sind noch nicht verfügbar. Für ein Beratungsgespräch kannst du im Ergebnis eine PDF-Zusammenfassung deiner Planung herunterladen.</p>',
 'kontakt':'<h2>In Vorbereitung</h2><p>Die Kontaktmöglichkeiten werden hier ergänzt.</p><p><a href="../#faq">Zu den häufigen Fragen</a></p>',
 'impressum':'<h2>In Vorbereitung</h2><p>Die Angaben zum Betreiber werden hier ergänzt.</p>',
 'datenschutz':'<p>Der Rechner verarbeitet Eingaben, CSV-Dateien und PDFs im Browser. Originaldateien werden nicht als Projekt gespeichert. Ein Gastentwurf bleibt lokal unverschlüsselt. Projekte und bestätigte Messreihen werden beim Speichern im lokalen Konto verschlüsselt. Sie sind an dieses Browserprofil gebunden.</p><p>Die Standortbestimmung ist optional. Du kannst einen Ort auch manuell auswählen. Das Löschen der Websitedaten entfernt lokale Projekte und Entwürfe.</p><p>Die Website wird über GitHub Pages ausgeliefert. <a href="https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement">Datenschutzhinweise von GitHub</a></p><h2>In Vorbereitung</h2><p>Die vollständige Datenschutzerklärung und die Angaben zum Verantwortlichen folgen.</p>',
 'haftung':'<p>Alle Ergebnisse sind unverbindliche Modellwerte. Wetter, Verbrauchsverhalten, Geräte, Angebote und Tarife können abweichen. Anbieter und Netzbetreiber müssen technische Voraussetzungen bestätigen.</p><p>Eine Empfehlung ersetzt keine Energieberatung, Fachplanung oder verbindliche Prüfung der Förderfähigkeit.</p><p><a href="../methodik/">Annahmen und Datenquellen</a></p>'
}.items():
    page(slug,service[slug],service[slug]+' für das Energy Simulation Tool',read(service[slug],body))

for slug,(entry,title,desc) in {**tools,'legacy':('intro','Energierechner','Plane die Energieversorgung deines Hauses.')}.items():
    root='./' if slug=='legacy' else '../'
    menu,links,footer=navigation(root,True)
    content=template('app').replace('@TOP@',top(root,True)).replace('@VISUAL@',template('visual')).replace('@FOOTER@',footer).replace('@LINKS@',links).replace('@MENU@',menu)
    content=content.replace('@ENTRY@',entry).replace('@TITLE@',title+' · Energy Simulation Tool').replace('@META@',meta(slug,desc)).replace('@ROOT@',root)
    content=re.sub(r'((?:src|href)=")((?:css|js|data|vendor)/)',lambda m:m[1]+root+m[2],content)
    content=re.sub(r'data-tool id="(\w+)"',lambda m:m[0]+(' hidden' if m[1]!=entry else ''),content)
    if slug=='legacy':content=content.replace('</head>','<script src="js/legacy-app.js"></script></head>')
    if slug=='rechner':
        content=content.replace('data/germany.js','data/overview.js')
        for name in ['operators','municipalities','price-sheets','weather-2025']:
            content=content.replace(f'<script src="../data/{name}.js"></script>','')
    content=re.sub(r'((?:src|href)="(?:\.\.?/)(?:js|css)/[\w.-]+)(?:\?[^"]*)?"',r'\1?v=guided-1"',content)
    content=content.replace('?v=guided-1','?v=retail-1')
    for asset in ('js/hems.js','css/guide.css'):
        content=content.replace(asset+'?v=retail-1',asset+'?v=horizon-1')
    content=content.replace('js/report.js?v=retail-1','js/report.js?v=offer-1').replace('js/guide.js?v=horizon-1','js/guide.js?v=offer-1').replace('js/guide.js?v=retail-1','js/guide.js?v=offer-1')
    content=re.sub(r'((?:js/(?:app|guide)\.js|css/guide\.css)\?v=)[\w-]+',r'\1chapters-1',content)
    content=content.replace('js/app.js?v=chapters-1','js/app.js?v=results-1').replace('css/guide.css?v=chapters-1','css/guide.css?v=results-1').replace('js/planner.js?v=retail-1','js/planner.js?v=results-1')
    content=re.sub(r'(js/(?:costs|offers|advisor|report|hems|planner)\.js\?v=)[\w-]+',r'\1beratung-1',content)
    content=re.sub(r'(js/(?:form|simulation|profiles|thermal|weather|analysis|results|planner|offers|costs|report|import|storage)\.js\?v=)[\w-]+',r'\1phase2-1',content)
    content=re.sub(r'(js/(?:form|advisor|consultation|guide|storage|results|quick|hems|planner)\.js\?v=)[\w-]+',r'\1phase3-1',content)
    content=re.sub(r'((?:js/(?:analysis|guide|costs|planner|report)\.js|css/guide\.css)\?v=)[\w-]+',r'\1quality-1',content)
    content=re.sub(r'((?:js/(?:analysis|costs)\.js|css/guide\.css)\?v=)quality-1',r'\1curves-1',content)
    emit(slug,content)
Path('sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('<url><loc>'+url+'</loc></url>\n' for url in urls)+'</urlset>\n')
