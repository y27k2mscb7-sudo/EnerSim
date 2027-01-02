/* ---- Icons ---- */
const I={
loc:'<path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
home:'<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
bolt:'<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
pv:'<path d="M4 8h16l-2 9H6z"/><path d="M9.3 8 8.5 17M14.7 8l.8 9M5 12.5h14"/><path d="M12 17v4M8 21h8"/>',
bat:'<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10.5v3"/><path d="m11 9-2 3h3l-2 3"/>',
hp:'<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="12" cy="12" r="4"/><path d="M12 8v4l2.5 1.5"/>',
ev:'<path d="M5 15l1.6-5A2 2 0 0 1 8.5 8.5h7a2 2 0 0 1 1.9 1.5L19 15"/><rect x="3" y="15" width="18" height="4" rx="1.5"/><path d="m12.5 10.5-1.5 2h2l-1.5 2"/>'};
const ico=k=>`<span class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg></span>`;

/* ---- State & Feld-Helfer ---- */
const S={};const rules={};
const num=(id,label,unit,min,max,step,val,o={})=>{S[id]=val;rules[id]={min,max,label};
 return `<label class="fld" data-f="${id}"><span>${label}</span><span class="in"><input type="number" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" inputmode="decimal"><span class="u">${unit}</span></span>${o.slider?`<input type="range" data-r="${id}" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${label}">`:''}${o.hint?`<span class="hint">${o.hint}</span>`:''}<span class="msg"></span></label>`};
const driveHours=Array.from({length:24},(_,h)=>String(h).padStart(2,"0")+":00")
const sel=(id,label,opts,val)=>{S[id]=val;return `<label class="fld"><span>${label}</span><span class="in"><select id="${id}">${opts.map(o=>`<option${o==val?' selected':''}>${o}</option>`).join('')}</select></span></label>`};
const tog=(id,text,val)=>{S[id]=val;return `<label class="tog"><span class="sw"><input type="checkbox" id="${id}"${val?' checked':''}><i></i></span>${text}</label>`};
const sect=(id,icon,title,sub,body,wide)=>`<section class="card${wide?' wide':''}" id="${id}">${`<div class="ch">${ico(icon)}<div><h2>${title}</h2><p>${sub}</p></div></div>`}${body}</section>`;
const DIR=['Nord','Nordost','Ost','Südost','Süd','Südwest','West','Nordwest'];

/* ---- Module (jeder Abschnitt ist eine eigenständige Funktion) ---- */
const appliances=[
 ['wash','Waschmaschine',.045],['dry','Trockner',.07],['oven','Backofen',.055],
 ['fridge','Kühlschrank',.065],['tv','Fernseher',.04],['office','Büro · PC und Monitor',.04],['other','Übriger Haushalt',.685]
]
const hemCapabilities={
 heat:'PV-Wärme',heatPrice:'Wärme nach Preis',car:'PV-Laden',carPrice:'Auto nach Preis',
 phase:'Phasenwechsel',delay:'Ladung verschieben',grid:'Netzladung',lpc:'LPC',lpp:'LPP'
}
// Only the documented functions of the named configuration enter dispatch.
// Empty prices mean unknown, including for bundled gateways.
function femsLicenses(wp,ev,tariff){
 return ((wp?23287:0)+(ev?34472:0)+(tariff?34747:0))/100
}
const hemHourly=90
const managers=[
 {name:'evcc',url:'https://docs.evcc.io/de/features/optimizer/',start:150,fee:0,hours:1,basis:'Sponsortoken · vorhandener Rechner',
 caps:'heat heatPrice car carPrice phase grid lpc lpp',
 variants:[['Unbefristet',150,0],['Jahrestoken',0,50],['Ohne Token',0,0]],
 desc:'Open Source. Unbefristetes Sponsortoken 150 € oder 50 €/Jahr. Ohne tokenpflichtige Geräte auch kostenlos. Vorhandener Rechner vorausgesetzt. Optimizer experimentell.',
 refs:[['Netzbefehle','https://docs.evcc.io/de/external-limit/'],['Token','https://docs.evcc.io/de/sponsorship/'],['Hardware','https://docs.evcc.io/de/buyers-guide/']]},
 {name:'clever-PV',url:'https://clever-pv.com/de/',start:0,fee:82.99,hours:0,basis:'App · selbst eingerichtet',
 caps:'heat heatPrice car carPrice phase delay grid',
 desc:'CLEVER im deutschen App Store 82,99 €/Jahr oder 8,99 €/Monat. Keine zusätzliche Hardware bei kompatibler Anbindung. Der kostenlose Basistarif reicht für dieses Profil nicht.',
 variants:[['Jahresabo',0,82.99],['Monatsabo × 12',0,107.88]],
 refs:[['Speicher','https://clever-pv.com/de/post/ecoflow-ocean-2-energiemanagement/'],['App Store','https://apps.apple.com/de/app/clever-pv/id6448946545'],['Wallboxen','https://support.clever-pv.com/hc/de/articles/34325491505426-Unterst%C3%BCtzte-Wallboxen']]},
 {name:'SMA Sunny Home Manager 2.0',url:'https://www.sma.de/produkte/energiemanagement/sunny-home-manager',start:514.43,fee:0,hours:3,basis:'BaSBa · inkl. 19 % MwSt.',
 caps:'heat car carPrice phase delay grid',
 desc:'Mit SMA eCharger und passendem Speicher. Standardbetrieb ohne zusätzliche Servicegebühr angenommen. Optionalen Tarif und Montageangebot prüfen.',
 refs:[['BaSBa','https://basba.de/sma-sunny-home-manager-2-0.html'],['Dynamischer Tarif','https://files.sma.de/downloads/DynTarif-BA-de-13.pdf'],['Prognose','https://manuals.sma.de/HM-20/de-DE/8644254859.html'],['eCharger','https://www.sma.de/produkte/ladeloesungen-elektromobilitaet/sma-echarger']]},
 {name:'Eigenes Angebot',start:'',fee:'',caps:Object.keys(hemCapabilities).join(' '),desc:'Eigenes Szenario mit allen aktivierten Funktionen. Bitte nur bestätigte Funktionen aktivieren.'},
 {name:'Consolinno Leaflet HEMS',url:'https://consolinno.de/produkte/hems/',start:629,fee:0,hours:3,basis:'Tepto · Angebot mit 0 % MwSt.',
 caps:'heat car carPrice phase delay grid lpc lpp',
 desc:'Kein Pflichtabo, Updates enthalten. Steuersatz im Angebot prüfen. Solarspitzen nur mit passender Speicherfreigabe und iMSys. LPC und LPP abhängig von Schnittstelle und Gerät.',
 refs:[['Tepto','https://www.tepto.de/smart-meter-consolinno-leaflet-hems'],['Funktionsmatrix','https://leaflet-hems.consolinno.de/1KL0001/v10.10']]},
 {name:'FENECON FEMS',url:'https://www.fenecon.de/fems-dynamischer-stromtarif',start:577.59,fee:0,hours:2,basis:'App-Lizenzen · vorhandener FENECON-Speicher',
 caps:'heat car carPrice phase delay grid',
 desc:'FEMS im FENECON-Speicher enthalten. Netzdienliches Laden inklusive. Die automatische Auswahl addiert 347,47 € für den dynamischen Tarif, 344,72 € für die Wallbox und 232,87 € für Wärme (195,69 € netto). Bereits enthaltene Lizenzen abziehen. Tarif-App ohne laufende Lizenzkosten. Speicher nicht doppelt zählen.',
 refs:[['Wärmepreis','https://www.aceflex.de/produkt/fenecon-fems-app-heizstab-6-kw/'],['Ladepreis','https://elektronik-lochner.de/produkt/fenecon-fems-app-ac-ladestation/'],['Tarifpreis','https://elektronik-lochner.de/produkt/fenecon-fems-app-dynamischer-stromtarif-heim-2/'],['Phasenwechsel','https://docs.fenecon.de/fems/emobility_overview.html'],['AC-Laden','https://www.fenecon.de/fems-ac-ladestation'],['Wärme','https://www.fenecon.de/fems-power-to-heat'],['Ladeplanung','https://www.fenecon.de/fems-netzdienliche-beladung-hc']]},
 {name:'Solar Manager Connect 2',url:'https://www.solarmanager.ch/produkt/gateways/',start:689,fee:72,hours:3,basis:'Solar-Zentrale · Angebot mit 0 % MwSt.',
 caps:'heat heatPrice car carPrice phase grid',
 desc:'PREMIUM mit Aria 72 €/Jahr. Steuer und Versand im Warenkorb prüfen. BASIC 48 €/Jahr im ersten Jahr enthalten, drei Monate PREMIUM zum Test. Modell mit regulärem PREMIUM-Jahrespreis ohne Startgutschrift.',
 refs:[['Solar-Zentrale','https://www.solar-zentrale.com/produkt/solar-manager-connect-2-energie-management-system/'],['PV Komplett','https://pvkomplett.com/products/solar-manager-connect-2-energiemanagement-gateway'],['Batteriemodi','https://www.solarmanager.ch/aktives-batteriemanagement-neue-batteriemodi-von-solar-manager-fur-ausgewahlte-batterien/'],['Abos','https://www.solarmanager.ch/preise-und-abo-funktionen/'],['Tarife','https://www.solarmanager.ch/anwendungen/dynamische-stromtarife/'],['Phasenwechsel','https://www.solarmanager.ch/was-bringt-die-phasenumschaltung/']]},
 {name:'Loxone Miniserver',url:'https://www.loxone.com/dede/produkte/energiemanagement/',start:780.18,fee:0,hours:6,basis:'Herstellershop · inkl. Programmieraufwand beim Einbau',
 caps:'heat heatPrice car carPrice grid',
 desc:'Miniserver 100335 allein 655,61 € netto, hier mit 19 % MwSt. Kein Pflichtabo. Zusatzmodule und optionale Dienste bei Bedarf ergänzen.',
 refs:[['Shop','https://shop.loxone.com/dede/product/100335-miniserver'],['Dienste','https://www.loxone.com/dede/smart-home/eigenheim/was-kostet-ein-smart-home/']]},
 {name:'1KOMMA5° Heartbeat AI',url:'https://1komma5.com/de/heartbeat/',start:599,fee:179.88,hours:2,basis:'Hersteller · Nachrüstszenario von 2025',
 caps:'heat heatPrice car carPrice grid',
 desc:'Nachrüstung laut Mitteilung vom 14.11.2025 mit 599 € und 14,99 €/Monat (179,88 €/Jahr). Andere Pakete nennen 9,99 €/Monat für Energy Trader. Aktuellen Vertrag und Speicherfreigabe prüfen, keine Gebühren addieren.',
 variants:[['Nachrüstpreis von 2025 übernehmen',599,179.88]],
 refs:[['Nachrüstung','https://1komma5.com/de/magazin/pressemitteilungen/heartbeat-ai-verfuegbar-fuer-millionen-bestehender-energiesysteme/'],['Systemangebot','https://1komma5.com/de/solaranlage/energiemanager-pv-anlage/']]},
 {name:'Enpal.One+',url:'https://www.enpal.de/enpal-one',start:629,fee:0,hours:2,basis:'Schätzung · Paketanteil',
 caps:'heat car',
 desc:'Kein separater Händlerpreis belegt. Schätzung aus dem mittleren Gerätepreis von SMA, Consolinno und Solar Manager. Keine separate Jahresgebühr angenommen. Durch die Mehrkosten im Paket ersetzen. Handelsvergütung und Netzladung zum Wiederverkauf sind nicht als Haushaltsersparnis angesetzt.',
 refs:[['Vergütung','https://www.enpal.de/faq/wie-setzt-sich-meine-verguetung-zusammen']]},
 {name:'Kiwigrid Energy Manager RailX+',url:'https://kiwigrid.com/en/products/energy-manager-railxplus',start:666.58,fee:0,hours:3,basis:'Schätzung · RailX bei Lochner mit 0 % MwSt.',
 caps:'heat heatPrice car carPrice',
 desc:'Kein Einzelpreis für RailX+ belegt. Vergleichspreis des RailX, ohne separate Jahresgebühr kalkuliert. Lizenz und Hardware beim Systemanbieter prüfen. Keine pauschale Speicher-Netzladung unterstellt.',
 refs:[['RailX bei Lochner','https://elektronik-lochner.de/produkt/kiwigrid-energy-manager-railx/'],['Wärme','https://kiwigrid.com/de/artikel/kiwigrid-erhoeht-intelligenz-verbundener-waermepumpen-signifikant'],['Systeme','https://kiwigrid.com/de/kompatibilitaet/systeme']]}
]
function productLink(m){return m.url?'<a target="_blank" rel="noopener" href="'+m.url+'">'+m.name+' ↗</a>':m.name}
function hemsForm(){
 return sect('hems','bolt','Home Energy Management','Optionaler Vergleich mit deiner bisherigen Anlagenplanung',
 tog('useHems','Energiemanagement hinzufügen',0)+
 `<p>Was bringt es, das Auto zur günstigsten Stunde zu laden oder die Wärmepumpe bei Solarüberschuss laufen zu lassen? Energy Simulation Tool vergleicht dieselbe Anlage mit und ohne Steuerung.</p>
 <div class="dv" id="solarLaw">
 <h3>Solarspitzengesetz · Speicherladung verschieben</h3>
 <p>Wähle die Regeln, die für deine Anlage gelten. Sie wirken auch ohne HEMS. Bei einer Erweiterung wird hier die gesamte PV-Leistung gemeinsam betrachtet.</p>
 ${tog('limitSolar','Einspeisung am Netzanschluss auf 60 % der PV-Leistung begrenzen',0)}
 ${tog('zeroSolar','Keine Einspeisevergütung in Stunden mit negativem Börsenpreis',0)}
 <p class="hint">Die Grenze betrifft die Einspeisung nach Hausverbrauch und Speicherladung. Sie kann bis zur erfolgreichen Steuerungsprüfung gelten. Für die Nullvergütung gelten eigene Ausnahmen und Übergangsregeln. Inbetriebnahme, Messsystem und Vermarktungsform prüfen. <a target="_blank" rel="noopener" href="https://www.gesetze-im-internet.de/eeg_2014/__9.html">§ 9 EEG ↗</a> · <a target="_blank" rel="noopener" href="https://www.gesetze-im-internet.de/eeg_2014/__51.html">§ 51 EEG ↗</a> · <a target="_blank" rel="noopener" href="https://www.gesetze-im-internet.de/eeg_2014/__100.html">§ 100 EEG ↗</a></p>
 ${tog('shiftSolar','Prognosebasierte Speicherladung vergleichen',1)}
 <p id="solarHint" class="hint"></p>
 </div>
 <div id="hemBox" class="hide">
 <div class="f">${sel('hemChoice','System für den Detailvergleich',['Automatisch vergleichen',...managers.map(m=>m.name)],'Automatisch vergleichen')}
 ${num('hemYears','Vergleichszeitraum','Jahre',1,30,1,10)}
 ${num('hemEV','Verschiebbarer Ladestrom','%',0,100,1,100)}
 ${num('hemHeat','Flexibler Anteil Wärmepumpe','%',0,100,1,25)}</div>
 <p id="hemFit" class="st"></p>
 <p>Die Wallbox bleibt im <a href="#wb">gewählten Ladezeitraum</a>. Im Stundenmodell begrenzt der Anteil den nutzbaren PV-Überschuss zum Vorheizen. Bei fester JAZ gelten Zeitblöcke von sechs Stunden. Setze den Anteil auf 0, wenn sich ein Gerät nicht steuern lässt.</p>
 <details class="as dv"><summary>HEMS · Ladefunktionen und Netzbefehle</summary>
 ${tog('phaseAuto','Automatische Phasenumschaltung testen',1)}
 ${tog('gridAuto','Dynamische Netzladung testen (Freigabe und Messkonzept prüfen)',1)}
 <p class="hint">Nur bei bestätigter Gerätefunktion. Die Simulation nutzt Netzstrom ausschließlich für spätere Lasten im Haus. Bitte prüfe die Freigabe für dein Speichersystem.</p>
 <h3>Netzbefehle als Szenario</h3>
 <p>Trage eine angenommene Zahl von Eingriffstagen ein. Pro Tag gilt eine Stunde zur gewählten Ortszeit. Die Tage sind gleichmäßig über das Jahr verteilt. Bei der Zeitumstellung im Frühjahr wird die fehlende Stunde nachgeholt. 0 deaktiviert den jeweiligen Eingriff.</p>
 <div class="f">${num('lpcDays','Bezugsbegrenzung (LPC)','Tage/Jahr',0,365,1,0)}${num('lpcHour','Beginn LPC','Uhr',0,23,1,18)}${num('lpcMax','Leistungsgrenze je Gerät','kW',0,100,.1,4.2)}
 ${num('lppDays','Einspeisebegrenzung (LPP)','Tage/Jahr',0,365,1,0)}${num('lppHour','Beginn LPP','Uhr',0,23,1,12)}${num('lppMax','Restliche Einspeiseleistung','% der PV-Leistung',0,100,1,0)}</div>
 <p class="hint">Vereinfachter Stresstest ohne Ausgleichszahlungen. LPC begrenzt die elektrische Leistung der Wärmepumpe und die Netzladung des Speichers separat. LPP begrenzt die Einspeisung am Haus. Ohne HEMS wird Wärme nachgeholt, mit HEMS kann sie vorgezogen und Speicherplatz für die Mittagsspitze reserviert werden. Die §-14a-Entlastung bleibt separat.</p></details>
 <h3>10 HEMS im Kostenvergleich</h3>
 <p>Hersteller- und Shopangaben · 01.01.2027 · Deutschland. Die Profile setzen kompatible Geräte und die genannten Lizenzen voraus. Modelliert werden nur zugeordnete Funktionen. Fehlende Funktionen sind nicht zwingend technisch ausgeschlossen.</p>
 <p>Alle zehn Systeme starten mit anpassbaren Richtwerten. Preise ohne Versand. Angebote mit 0 % MwSt. setzen eine Berechtigung voraus. Prüfe vor dem Vergleich die Steuer im eigenen Angebot. Bei Paketlösungen nur die Mehrkosten eintragen. Leere Felder für Kauf oder Jahreskosten nehmen ein System aus der Wertung.</p>
 <details class="gFold"><summary>Wie wird der Einbau geschätzt?</summary><p>Für die Einrichtung im Zuge der Anlagenmontage rechnen wir mit rund 90 € pro Stunde, angelehnt an die <a target="_blank" rel="noopener" href="https://aek-gmbh.de/wp-content/uploads/2026/03/Preisliste_Elektro-2026.pdf">AEK-Preisliste 2026 ↗</a> (89,25 € brutto). Der Zeitaufwand je Gerät ist eine Modellannahme. Separate Anfahrt, Umbauten am Zählerschrank und Zusatzhardware bei Bedarf ergänzen. Bei enthaltener Montage 0 eintragen.</p></details>
 <div class="tarGrid">${managers.map((m,i)=>`<div class="dv">
 <h3>${productLink(m)}</h3>
 ${m.basis?'<p class="hint">'+m.basis+' · '+(m.hours?m.hours+' Std. Einrichtung geschätzt':'kein externer Einbau')+'</p>':''}<p>${m.desc}</p>
 ${i===5?tog('femsAuto','App-Preise nach aktiven Komponenten berechnen',1):''}
 <p class="hint">${m.caps.split(' ').map(k=>hemCapabilities[k]).join(' · ')}</p>
 <p>${(m.refs||[]).map(([label,url])=>'<a href="'+url+'" target="_blank" rel="noopener">'+label+' ↗</a>').join(' · ')}</p>
 ${m.variants?'<div class="gRow">'+m.variants.map(([label],j)=>'<button type="button" class="btn" data-hems-price="'+i+'-'+j+'">'+label+'</button>').join('')+'</div>':''}
 ${i!==3?tog('consider'+i,'Im Vergleich berücksichtigen',1):''}
 <div class="f">${num('hemStart'+i,'Kauf und Lizenzen','€',0,100000,.01,m.start)}${num('hemExtra'+i,'Einbau und Zubehör','€',0,100000,.01,(m.hours||0)*hemHourly)}${num('hemFee'+i,'Laufende Kosten','€/Jahr',0,10000,.01,m.fee)}</div>
 ${m.basis?'<div class="gRow"><strong id="hemTotal'+i+'"></strong><button class="btn" type="button" data-hem-reset="'+i+'">Richtwerte laden</button></div>':''}</div>`).join('')}</div>
 <p class="hint"><a href="https://docs.evcc.io/de/sponsorship/" target="_blank" rel="noopener">evcc-Sponsoring prüfen ↗</a> · Der Vergleich simuliert keine herstellerspezifischen Algorithmen.</p></div>`,true)
}

const modules=[
{id:'standort',nav:'Standort',render:()=>sect('standort','loc','Standort','Grundlage für Wetter- und Solarstrahlungsdaten',
 `<div class="f">${num('lat','Breitengrad','°',-90,90,0.0001,51.1657)}${num('lng','Längengrad','°',-180,180,0.0001,10.4515)}</div>
 <label class="fld" style="margin-top:14px"><span>Adresse (optional)</span><span class="in"><input type="text" id="addr" placeholder="Straße, Hausnummer, Ort"></span><span class="hint">Nur für den Bericht. Die Position legst du auf der Karte fest.</span></label>
 <div class="geoBar"><button class="btn" type="button" id="locate">◎ Mein Standort</button><button type="button" class="btn" id="geoHome">Deutschland</button></div>
<div class="geoFrame">
${typeof overviewMap==='string'?overviewMap:germanyMap}
<div class="geoTools"><button type="button" class="btn" id="zoomIn" aria-label="Vergrößern">+</button><span id="zoomLevel"></span><button type="button" class="btn" id="zoomOut" aria-label="Verkleinern">−</button></div></div>
<div id="geoInfo" role="status"></div><p class="hint" id="grantLocation"></p><p><a href="#wirt">Investitionsberater · Budget und Ziel festlegen →</a></p>
<div class="hint">Tippen setzt die Markierung. Mit + / − oder Mausrad zoomen und durch Ziehen verschieben. Die Ortung benötigt deine Freigabe. Koordinaten werden lokal gespeichert.</div>
<div class="sub"><strong>Wetterprofil 2025</strong><p id="weatherSites" aria-live="polite"></p><p class="hint">Quelle: <a href="https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/" target="_blank" rel="noopener">Deutscher Wetterdienst, Climate Data Center</a>. Die Simulation gewichtet stündliche Temperatur, Global- und Diffusstrahlung nach Entfernung. Fehlende Stunden werden über weitere Stationen ergänzt. Die Messwerte stammen aus der Region, nicht direkt von deinem Dach.</p></div>
<div class="hint">Grenzen (VG250, projiziert) © <a href="https://www.bkg.bund.de" target="_blank" rel="noopener">BKG</a> (2026) <a href="https://www.govdata.de/dl-de/by-2-0" target="_blank" rel="noopener">dl-de/by-2-0</a> · <a href="https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf" target="_blank" rel="noopener">Datenquellen</a></div>`)},
{id:'gebaeude',nav:'Gebäude & Dach',render:()=>sect('gebaeude','home','Gebäude und Dach','Hausdaten und Dachflächen für die Ertragsberechnung',
 `<div class="f">${sel('typ','Gebäudetyp',['Einfamilienhaus','Doppelhaushälfte','Reihenhaus'],'Einfamilienhaus')}${num('baujahr','Baujahr','',1850,2026,1,1995)}${num('wohn','Wohnfläche','m²',30,600,5,140)}${sel('zustand','Energetischer Zustand (optional)',['Unbekannt','Unsaniert','Teilsaniert','Vollsaniert','Neubau / KfW-Standard'],'Unbekannt')}</div>
 <div class="sub"><div class="ch" style="margin-bottom:12px"><div><h2 style="font-size:15px">Dachflächen</h2><p>Mehrere Flächen mit unterschiedlicher Ausrichtung möglich.</p></div><button type="button" class="btn" id="addRoof" style="margin-left:auto">+ Dachfläche</button></div><div id="roofs"></div></div>`,true)},
{id:'strom',nav:'Verbrauch',render:()=>sect('strom','bolt','Stromverbrauch','Haushalt und bestehende Anlagen',
 `<p><a href="#datenimport">Rechnungen und Messdaten importieren →</a></p><p id="measurementHint" role="status"></p><div class="f">${num('pers','Personen im Haushalt','',1,12,1,3)}${num('kwh','Jahresverbrauch Haushalt','kWh',500,20000,100,3500,{slider:1})}${num('preis','Aktueller Strompreis','€/kWh',0.01,2,'any',0.35)}</div>
 <div class="sub">
 ${tog('manualLoads','Jahresverbrauch einzelner Geräte eingeben',0)}
 <div class="dv hide" id="loadFields">
 <p>Trage deine Jahreswerte ein. Leere Felder verwenden die grauen Schätzwerte aus dem Haushaltsverbrauch oben. Für nicht vorhandene Geräte gib 0 ein.</p>
 <div class="f">${appliances.map(([id,name])=>num('annual_'+id,name,'kWh/Jahr',0,100000,.01,'')).join('')}</div>
 <p class="hint">Zum übrigen Haushalt zählen etwa Licht, Computer und Geschirrspüler. Wärmepumpe und Wallbox werden separat berechnet.</p>
 <div class="row tot"><span>Haushalt gesamt pro Jahr</span><output id="loadSum" aria-live="polite"></output></div>
 <div class="hint">Diese Summe ersetzt den Haushaltsverbrauch oben. Die Uhrzeiten werden anhand typischer Tagesabläufe modelliert.</div>
 </div></div>
 <div class="sub">${tog('hasPv','Bestehende Photovoltaikanlage vorhanden',0)}<div id="pvEx" class="f hide">${num('exPv','Bestehende PV-Leistung','kWp',0.5,50,0.1,5)}</div>${tog('hasBat','Bestehender Batteriespeicher vorhanden',0)}<div id="batEx" class="f hide">${num('exBat','Bestehende Speicherkapazität','kWh',1,50,0.5,5)}</div></div>`)},
{id:'pv',nav:'Photovoltaik',render:()=>sect('pv','pv','Photovoltaikanlage','Gewünschte Größe und Modultechnik',
 `<div class="f">${num('kwp','Gewünschte PV-Leistung','kWp',0,100,0.01,8,{slider:1})}${num('maxkwp','Maximale Dachleistung','kWp',0,100,0.01,11.55,{hint:'Gesamte Fläche einschließlich Bestand. Bei Bedarf manuell begrenzen.'})}${num('eta','Modulwirkungsgrad','%',12,26,0.1,21,{slider:1})}</div>
 <details class="as"><summary>Verschattung und Wechselrichter</summary>
 <p>Trage je Richtung den Höhenwinkel der Hindernisse über dem Horizont ein. Ein Hindernis wird zwischen benachbarten Richtungen interpoliert. Unterhalb der Linie entfällt die direkte Sonne auf allen Dachflächen.</p>
 <div class="f">${['Ost','Südost','Süd','Südwest','West'].map((name,i)=>num('shade'+i,name,'°',0,90,1,0)).join('')}
 ${num('moduleTemp','Temperaturverlust pro Grad','%',0,1,.01,.4)}
 ${num('inverter','AC-Leistung je kWp (0 = unbegrenzt)','kW',0,2,.01,0)}</div></details>
 <p class="hint" style="margin:12px 0 0">Ausrichtung und Neigung der Module übernimmt Energy Simulation Tool aus den Dachflächen. Die wirtschaftlich beste Größe schlägt die Simulation später vor.</p>`)},
{id:'speicher',nav:'Speicher',render:()=>sect('speicher','bat','Batteriespeicher','Kapazität und technische Eckwerte',
 `<div class="hint" style="font-weight:600;color:var(--ink);font-size:13px">Speichergröße</div><div class="sel" id="batSizes"></div>
 <div class="f" style="margin-top:14px">${num('cap','Kapazität','kWh',0,100,0.01,8,{slider:1})}${num('bEta','Wirkungsgrad','%',70,100,1,92)}${num('bP','Lade-/Entladeleistung','kW',0.5,20,0.5,4)}</div>`)},
{id:'wp',nav:'Heizung',render:()=>sect('wp','hp','Wärmepumpe','Zusätzlicher Stromverbraucher im System',
 `${tog('hasHp','Wärmepumpe vorhanden oder geplant',1)}<div id="hpBox"><div class="f">${sel('hpStat','Status',['Vorhanden','Geplant'],'Geplant')}${num('hpThermal','Heizleistung laut Angebot','kW Wärme',0,60,'any',0,{hint:'0 = automatische Auslegung im Stundenmodell.'})}${num('hpP','Elektrische Leistungsaufnahme','kW',0.5,15,0.1,3)}${num('heat','Jährlicher Wärmebedarf','kWh',2000,60000,500,18000,{slider:1})}${sel('alt','Bisheriger Energieträger',['Gas','Öl','Strom','Fernwärme'],'Gas')}${thermalFields()}</div></div>`)},
{id:'wb',nav:'E-Mobilität',render:()=>sect('wb','ev','Wallbox und Elektromobilität','Ladeverhalten für die Eigenverbrauchsberechnung',
 `${tog('hasWb','Wallbox vorhanden oder geplant',1)}<div id="wbBox"><div class="f">${sel('wallStatus','Status der Wallbox',['Vorhanden','Geplant'],'Geplant')}${num('wbP','Ladeleistung','kW',0.01,50,'any',11)}${num('nev','Anzahl Elektrofahrzeuge','',1,4,1,1)}${num('km','Jahresfahrleistung','km',1000,60000,500,12000,{slider:1})}${num('evc','Verbrauch Fahrzeug','kWh/100 km',10,35,0.5,18)}</div>
 <div class="sub"><strong>Tägliche Fahrzeiten</strong>
 <div class="f">${sel('departure','Abfahrt',driveHours,'07:00')}${sel('arrival','Rückkehr',driveHours,'18:00')}</div>
 <p class="hint">Ohne Wochenprofil gelten die Zeiten täglich für alle Fahrzeuge. Änderungen oben setzen den Wochenplan zurück. Gleiche Zeiten bedeuten ganztägig zu Hause. Geladen wird nur während der Standzeit im gewählten Ladefenster.</p>
 <div id="driveNote" aria-live="polite"></div></div>
 <div class="sub"><div style="font-weight:600;font-size:13px">Bevorzugter Ladezeitraum</div><div class="sel" id="chg"></div><div class="f" id="chgT" style="margin-top:12px"><label class="fld"><span>Von</span><span class="in"><input type="time" id="t1" value="18:00"></span></label><label class="fld"><span>Bis</span><span class="in"><input type="time" id="t2" value="07:00"></span></label></div></div>${bidiFields()}</div>`)}
,{id:'netz',nav:'Netzdienlichkeit',render:()=>sect('netz','bolt','Netzdienlichkeit','Messsystem und steuerbare Geräte am Netzanschluss (§ 14a EnWG)',
 `<p>Bei einem lokalen Engpass kann der Netzbetreiber die Bezugsleistung steuerbarer Geräte vorübergehend begrenzen. Ein HEMS kann die verfügbare Leistung im Haus verteilen. <a href="${document.body.dataset.root||'../'}netzdienlichkeit/" target="_blank" rel="noopener">Zählerschrank und Steuerung verstehen ↗</a></p>
 <div class="sub"><div class="f">
 <div class="dv"><h3><span>Wärmepumpe</span><span class="st" id="hpSt"></span></h3><div class="hint" id="hpInfo" style="margin:0 0 10px">Leistung und Verbrauch kommen aus dem Abschnitt Wärmepumpe.</div>${tog('hp14','Als steuerbare Verbrauchseinrichtung angemeldet',1)}<label class="fld"><span>Inbetriebnahme bzw. Anmeldedatum</span><span class="in"><input type="date" id="hpD"></span></label></div>
 <div class="dv"><h3><span>Wallbox</span><span class="st" id="wbSt"></span></h3><div class="hint" style="margin:0 0 10px">Leistung und Verbrauch kommen aus dem Abschnitt Wallbox.</div>${tog('wb14','Als steuerbare Verbrauchseinrichtung angemeldet',1)}<label class="fld"><span>Inbetriebnahme bzw. Anmeldedatum</span><span class="in"><input type="date" id="wbD"></span></label></div>
 </div><p class="hint">Mehrere steuerbare Verbraucher hinter demselben Netzanschluss werden gemeinsam betrachtet. Die Pauschale wird deshalb nur einmal angesetzt.</p></div>
 <p>Netzbetreiber, Preisblatt und Netzentgeltmodul wählst du unter <a href="#tarife">Stromtarif →</a></p>`,true)},
{id:'tarife',nav:'Stromtarif',render:()=>sect('tarife','bolt','Stromtarif und Netzentgelte','Strompreis und Netzentgelt lassen sich getrennt vergleichen.',
`<h3>Netzentgelte nach § 14a EnWG</h3>
${sel('m14','Netzentgeltmodul',['§ 14a EnWG nicht genutzt','Modul 1 – Pauschale Netzentgeltreduzierung','Modul 2 – Prozentuale Netzentgeltreduzierung (reduzierter Arbeitspreis)','Modul 3 – Zeitvariables Netzentgelt (nur in Kombination mit Modul 1)'],'§ 14a EnWG nicht genutzt')}
 <div class="hint">Modul 3 schließt die Pauschale aus Modul 1 automatisch ein. Modul 2 und Modul 3 lassen sich nicht kombinieren.</div>
 <div class="sub operatorPicker">
 <h3>Stromnetzbetreiber</h3>
 <div id="nbRegion" class="hint"></div><div id="nbSuggestions" aria-live="polite"></div>
 <p class="hint">Schätzung für die Gemeinde anhand deiner <a href="#standort">Standortmarkierung</a>. Prüfe den Anschluss auf deiner Stromrechnung oder bei <a href="https://www.vnbdigital.de/" target="_blank" rel="noopener">VNBdigital ↗</a>. Eine manuelle Auswahl bleibt beim Standortwechsel erhalten.</p>
 <div class="f">
 <label class="fld"><span>Bundesweit suchen</span><span class="in"><input type="search" id="nbSearch" placeholder="Name, Firmensitz oder Bundesland" autocomplete="off"></span></label>
 <label class="fld"><span>Netzbetreiber auswählen</span><span class="in"><select id="nbList"></select></span></label>
 </div>
 <label class="fld" style="margin-top:14px"><span>Gewählter Netzbetreiber oder eigene Eingabe</span><span class="in"><input type="text" id="nb" placeholder="Namen direkt eintragen" autocomplete="off"></span><span class="hint" id="nbH"></span></label>
 <div class="sub">
 ${sel('sheetYear','Preisjahr',['2026','2027'],'2026')}
 <div id="priceDetails" class="hint" aria-live="polite"></div>
 ${tog('manualFees','Eigene Netzentgelte und Zeitfenster verwenden',0)}
 <p class="hint">Tarife als Szenario für die 8.760 Stunden des Verbrauchsprofils 2025. Daten aus <a href="https://github.com/the78mole/Par14a-Database" target="_blank" rel="noopener">Par14a-Database (the78mole)</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, bearbeitet und ergänzt. Stand 30.12.2026. Automatisch ausgewertet, teilweise ungeprüft. Maßgeblich ist das Originalpreisblatt. <a href="data/coverage.csv" download>Abdeckung aller 809 Betreiber (CSV)</a></p>
 </div>
 <details><summary>Datenquelle und Genauigkeit</summary><p class="hint">Gemeindeschätzung für Niederspannung, Stand 30.09.2026. Netzgebiete können innerhalb einer Gemeinde abweichen. Suche nach Firmensitz bezieht sich auf den Sitz des Unternehmens. Quelle: <a href="https://energiewende-dashboard.org/netzbetreiber/karte/" target="_blank" rel="noopener">Energiewende-Dashboard, Matthias Bock</a>, MaStR der Bundesnetzagentur und VG250 © GeoBasis-DE / BKG 2025, bearbeitet · <a href="https://www.govdata.de/dl-de/by-2-0" target="_blank" rel="noopener">dl-de/by-2-0</a>.</p></details>
 </div>
 <div id="n14Box" class="hide">
 <div class="sub"><div class="f">
 ${num('pausch','Jährliche Pauschale (Modul 1)','€',0,300,.01,146.58,{hint:'Brutto pro Anschluss.'})}
 ${num('ap','Netzentgelt-Arbeitspreis','ct/kWh',1,50,.01,8.88,{hint:'Brutto. Im Stromtarif bereits enthalten.'})}
 ${num('red','Reduzierung Arbeitspreis (Modul 2)','%',0,100,1,60)}
 <label class="fld"><span>Verbrauch der steuerbaren Verbraucher</span><span class="in"><input type="number" id="v2kwh" min="0" step="100" placeholder="automatisch"><span class="u">kWh</span></span><span class="hint" id="v2auto"></span></label>
 ${num('gp','Netzentgelt-Grundpreis Zusatzzähler','€/Jahr',0,300,.01,65,{hint:'Brutto pro Jahr.'})}
 </div>${tog('gpEr','Grundpreis des Zusatzzählers entfällt bzw. wird erstattet (Modul 2)',1)}</div>
 </div>
 <h3>Strompreis und Zeitfenster</h3>
<div class="tarGrid"><div class="dv">
${tog('dyn','Dynamischen Strompreis hinzufügen',0)}
<p>8.760 Stundenpreise aus dem deutschen Marktgebiet DE-LU, Januar bis Dezember 2025. Durchschnitt an der Börse <b>8,93 ct/kWh netto</b>.</p>
<div id="dynBox" class="hide"><div class="f">
${num('surcharge','Aufschläge brutto','ct/kWh',0,100,.01,18,{hint:'Beispiel inkl. Standardnetzentgelt, Abgaben, Steuern und Anbieteraufschlag. Börsenpreis zzgl. 19 % MwSt. kommt hinzu.'})}
${num('dynBase','Dynamischer Grundpreis brutto','€/Jahr',0,2000,1,144,{hint:'Gesamter Jahresgrundpreis inkl. eventueller Messkosten.'})}</div></div>
<p class="hint">Historischer Rückblick mit deinem simulierten Netzbezug. Keine automatische Lastverschiebung. <a href="https://www.smard.de/home/downloadcenter/download-marktdaten/" target="_blank" rel="noopener">Bundesnetzagentur · SMARD</a> (Day-Ahead, Stundenmittel, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>).</p></div>
<div class="dv">${tog('variable','Variable Netzentgelte hinzufügen',0)}
<p>Modul 3 ergänzt Modul 1 und ersetzt eine Auswahl von Modul 2. Voraussetzung sind eine geeignete steuerbare Anlage und ein intelligentes Messsystem.</p>
<div id="varBox" class="hide"><p id="varHint"></p>
<div id="sheetPeriods"></div><div id="manualWindows">
<div class="f">${num('ht','Hochtarif brutto','ct/kWh',0,100,.01,16.59)}${num('nt','Niedertarif brutto','ct/kWh',0,100,.01,3.11)}
${[['hiFrom','Hochtarif ab','17:15'],['hiTo','Hochtarif bis','20:15'],['loFrom','Niedertarif ab','22:15'],['loTo','Niedertarif bis','06:30']].map(([id,l,t])=>'<label class="fld">'+l+'<span class="in"><input type="time" required id="'+id+'" value="'+t+'"></span></label>').join('')}
</div><p class="hint">Täglich, ganzjährig. In der übrigen Zeit gilt der Standardtarif. Der stündliche Netzbezug wird innerhalb der Stunde gleichmäßig verteilt. Messkosten nur einmal ansetzen.</p></div>${num('meterExtra','Zusatzkosten nur für Modul 3','€/Jahr',0,1000,1,0)}
</div></div></div>`,true)}
,{id:'wirt',nav:'Kosten & Förderung',render:()=>sect('wirt','bolt','Wirtschaftliche Annahmen','Beispielannahmen, bitte mit eigenen Angeboten ersetzen',
 `<div class="dv"><h3>Investitionsberater</h3>
<div class="f">${num('investLimit','Verfügbares Budget','€',0,1000000,1,25000)}
${sel('investGoal','Optimierungsziel',['Größter Überschuss','Schnellste Amortisation','Höchste Autarkie','Größte jährliche Ersparnis','Geringste Investition','Höchster Saldo im Preisstresstest'],'Größter Überschuss')}</div>
<p>Das Budget gilt für den Eigenanteil inklusive Einbau nach Zuschüssen. Vorhandene Geräte bleiben erhalten. Geplante Wärmepumpe und Wallbox werden jeweils mit und ohne Kauf verglichen.</p>
<details class="as"><summary>Vorgaben für die Optimierung</summary>
 <div class="f">${num('minSelf','Mindestautarkie','%',0,100,1,0)}
 ${num('cashReserve','Budgetreserve','€',0,1000000,1,0)}</div>
 ${sel('requiredControl','Erforderliche HEMS-Funktion',['Keine Vorgabe','PV-Laden','PV-Wärme','Phasenwechsel','Netzladung','Preissteuerung Auto'],'Keine Vorgabe')}
 ${tog('fineSearch','Zwischengrößen um die geplante PV und Batterie prüfen',0)}
 <p>Der Preisstresstest bewertet den niedrigsten Saldo bei −20 %, unverändertem und +20 % Bezugspreis. Die Reserve gilt bei festem Budget.</p></details>
 ${tog('investHems','HEMS als mögliche Investition prüfen',1)}
<p class="hint">Auch wenn dein aktuelles Projekt ohne HEMS rechnet, kann der Berater die hinterlegten Angebote vergleichen. Die Empfehlung ändert deine Eingaben erst beim Übernehmen.</p></div>
<div class="f">${sel('timeStep','Energiebilanz',['15 Minuten','60 Minuten'],'15 Minuten')}
 ${sel('weatherYear','Wetterszenario',Array.from({length:10},(_,i)=>String(2025-i)),'2025')}</div>
 <p class="hint">Monatswerte des Wetterjahrs auf dem Stundenverlauf 2025. Preise und Steuerung bleiben stündlich. Importierte Profile haben Vorrang.</p>
 <details class="as"><summary>Langfristige Risiken und Ersatzkäufe</summary><div class="f">
 ${num('riskDecay','PV-Ertragsverlust pro Jahr','%',0,5,.1,.4)}
 ${num('riskDiscount','Abzinsung pro Jahr','%',0,15,.1,3)}
 ${num('riskYear','Ersatzkauf im Betriebsjahr','Jahr',1,30,1,12)}
 ${num('riskCost','Zusätzlicher Ersatz ohne Speicher','€',0,200000,1,0)}
 </div></details>
 <div class='f'>${num('grund','Grundpreis Stromvertrag','€/Jahr',0,500,1,120)}${num('fit','Einspeisevergütung','ct/kWh',0,100,'any',8)}${num('wart','Wartung','% der Investition/Jahr',0,10,'any',1)}${num('offerFee','Weitere jährliche Kosten','€/Jahr',0,100000,'any',0)}${num('life','Nutzungsdauer','Jahre',5,30,1,20)}${num('steig','Strompreissteigerung (optional)','%/Jahr',0,10,0.1,0)}${num('dod','Entladetiefe Speicher','%',50,100,1,90)}</div><div class="sub"><h3>Material und Einbau</h3><input type="hidden" id="offerOrigin" value=""><p id="offerExplanation" class="hint" hidden>Aus einem Angebot übernommen. Paketpreise wurden nach den Standardkosten verteilt. Material und Montage sowie die Verteilung pauschaler Zuschüsse sind Schätzungen. Bei Änderungen bitte die Zuordnung prüfen.</p>
<p>Der Einbau kommt zum Materialpreis hinzu. Passe beide Beträge pro Komponente an. Bei Eigenmontage oder einem Komplettpreis kannst du den Einbau auf 0 € setzen. Bestand zählt nur im Betrieb.</p>
<div class="f pricePair">
${num('cPv','PV mit Wechselrichter · Material','€/kWp',0,20000000,'any',500)}
${num('installPV','PV · Einbau','€/kWp',0,20000000,'any',145)}
</div><div class="f pricePair">
${num('cBat','Speicher · Material','€/kWh',0,20000000,'any',300)}
${num('installBat','Speicher · Einbau','€/kWh',0,20000000,'any',43)}
</div><div class="f pricePair">
${num('priceWall','Wallbox · Material','€',0,20000000,'any',500)}
${num('installWall','Wallbox · Einbau','€',0,20000000,'any',300)}
</div><div class="f pricePair">
${num('pricePump','Wärmepumpe · Material','€',0,20000000,'any',12000)}
${num('installPump','Wärmepumpe · Einbau','€',0,20000000,'any',4500)}
</div>
<p class="hint">Material und Einbau sind anpassbare Beispielwerte. <a target="_blank" rel="noopener" href="https://www.adac.de/rund-ums-haus/energie/versorgung/solaranlage-mit-speicher/">PV und Speicher ↗</a> · <a target="_blank" rel="noopener" href="https://www.adac.de/rund-ums-fahrzeug/elektromobilitaet/laden/wallbox-kosten/">Wallbox ↗</a></p>
<h3>Einmalige Zuschüsse</h3>
<div class="dv">
<h3>Wärmepumpe · KfW 458</h3>
${sel('fundMode','Zuschuss für den Heizungstausch',['KfW-Schätzung','Eigener Betrag','Ohne Zuschuss'],'KfW-Schätzung')}
<div id="kfwOptions">
<p>Modell für ein Einfamilienhaus mit einer Wohneinheit, Stand 30.12.2026. Annahme für private Eigentümer bei förderfähigem Heizungstausch im Bestand. Bauantrag oder Bauanzeige müssen mindestens fünf Jahre zurückliegen. Als Näherung dient das Baujahr.</p>
<p>30 % Grundförderung auf Material und Einbau, höchstens auf 28.000 €. Bei nur teilweise förderfähigen Kosten bitte den eigenen Zuschuss eintragen. Ab Februar 2027 ändern sich die Konditionen.</p>
${tog('fundOwner','Ich bewohne mein Eigentum als Hauptwohnsitz',0)}
<div id="fundBonuses">
${tog('fundSpeed','Voraussetzungen für den Klimageschwindigkeitsbonus erfüllt (+16 Prozentpunkte)',0)}
<p class="hint">Austausch einer funktionstüchtigen Öl-, Kohle-, Gasetagen- oder Nachtspeicherheizung oder einer mindestens 20 Jahre alten Gas- oder Biomasseheizung. Fachgerechte Demontage und Entsorgung vorausgesetzt.</p>
${sel('fundIncome','Einkommensbonus',['Kein Bonus','10 %','30 %','40 %'],'Kein Bonus')}
<p class="hint">Maßgebliches zu versteuerndes Haushaltseinkommen bis 30.000 € → 40 %, bis 40.000 € → 30 %, bis 50.000 € → 10 %. Die Grenzen steigen einmalig um 10.000 € bei mindestens einem minderjährigen Kind mit Kindergeldanspruch im Haushalt. Gesamtgrenze 70 %, bei 40 % Einkommensbonus 80 %.</p>
</div></div>
<div id="pumpManual">${num('grant3','Eigener Zuschuss Wärmepumpe','€',0,2000000,.01,0)}</div>
<p id="fundPreview" class="st" aria-live="polite"></p>
<p class="hint">Keine Förderzusage. Voraussetzungen vor Beginn prüfen. <a href="https://www.kfw.de/458" target="_blank" rel="noopener">KfW 458 ↗</a> · <a href="https://meine.kfw.de/zuschussrechner/458" target="_blank" rel="noopener">KfW-Zuschussrechner ↗</a></p></div>
<div class="dv">
<h3>Regionale Förderungen</h3>
<div id="localInfo"></div>
<div id="localStuttgart" class="hide">
${num('localCost','Förderfähige PV-Begleitkosten im Einbau (netto)','€',0,100000,.01,0)}
${num('localDuty','Verpflichtende PV-Leistung','kWp',0,100,.1,0)}
</div>
<div id="localKleve" class="hide">${tog('localClever','CleverStrom-Kunde',0)}</div>
<div id="localConfirm" class="hide">${tog('localApproved','Standort und Voraussetzungen geprüft. Regionale Schätzung einrechnen.',0)}</div>
<p id="localPreview" class="st" aria-live="polite"></p>
${tog('localAuto','Regionale Schätzungen automatisch berücksichtigen',1)}
<p class="hint">Stand 30.12.2026 · Auswahl regionaler Programme, keine Live-Abfrage oder Förderzusage. Prüfe Fristen, Budget und Kombinierbarkeit vor Beauftragung. Gemeindegrenzen VG250 vom 31.12.2025, bearbeitet © <a href="https://www.bkg.bund.de" target="_blank" rel="noopener">BKG</a> 2026 · <a href="https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf" target="_blank" rel="noopener">Datenquellen</a> · <a href="https://www.govdata.de/dl-de/by-2-0" target="_blank" rel="noopener">dl-de/by-2-0</a>.</p>
</div>
<h3>Eigene Zuschüsse</h3>
<p>Ein Betrag über 0 € ersetzt die regionale Schätzung der jeweiligen Komponente. Für weitere kombinierbare Zuschüsse den Gesamtbetrag eintragen.</p>
<p>Für PV, Speicher und Wallbox gibt es für dieses Einfamilienhaus keinen einheitlichen Bundeszuschuss. <a href="https://www.kfw.de/270" target="_blank" rel="noopener">KfW 270 ↗</a> ist ein Kredit für erneuerbare Energien. Trage nur kombinierbare Zuschüsse ein, etwa aus <a href="https://www.foerderdatenbank.de/" target="_blank" rel="noopener">regionalen Programmen ↗</a>. Bei förderfähiger digitaler Anlagentechnik kommen laut <a href="https://www.bafa.de/SharedDocs/Downloads/DE/Energie/beg_em_foerderuebersicht.pdf?__blob=publicationFile&amp;v=13" target="_blank" rel="noopener">BAFA-Übersicht ↗</a> 15 % und gegebenenfalls 5 zusätzliche Prozentpunkte mit individuellem Sanierungsfahrplan infrage. Für ein HEMS nur den bestätigten Zuschuss ansetzen, falls dieser noch nicht im Kaufpreis enthalten ist.</p>
<div class="f">${['PV mit Wechselrichter','Speicher','Wallbox','HEMS'].map((l,i)=>num('grant'+(i===3?4:i),'Zuschuss '+l,'€',0,2000000,.01,0)).join('')}</div>
<h3>Vergleich vor der Investition</h3>
<p>Bei geplanter Wärmepumpe zählt der bisherige Heizaufwand je kWh Nutzwärme, bei geplanter Wallbox der bisherige Ladepreis für dasselbe E-Auto. Bestehende Geräte werden mit ihrem Stromverbrauch simuliert.</p>
<div class="f">
${num('oldHeatRate','Bisherige Wärmekosten','ct/kWh',0,200,0.1,12)}
${num('oldCarRate','Bisheriger Ladepreis','ct/kWh',0,200,0.1,50)}
${num('priorRelief','Bisherige Entlastung § 14a','€/Jahr',0,10000,1,0)}
</div></div>
`,true)}
,{id:'hems',nav:'Energiemanagement',render:hemsForm}
];

const demo=[['Empfohlene PV-Anlage','9,8','kWp',1],['Empfohlener Speicher','8','kWh',1],['PV-Ertrag pro Jahr','9.400','kWh'],['Jahresverbrauch gesamt','11.600','kWh'],
['Eigenverbrauch','5.900','kWh'],['Autarkiegrad','64','%'],['Eigenverbrauchsquote','63','%'],['Netzstrombezug','4.200','kWh'],
['Stromkosten ohne PV','4.060','€'],['Stromkosten mit Energiesystem','1.470','€'],['Jährliche Einsparung','2.590','€',1],['CO₂-Einsparung','3.350','kg']];

/* ---- Aufbau ---- */
let calculationRoot=document
const $=s=>calculationRoot.querySelector(s),$$=s=>[...calculationRoot.querySelectorAll(s)];
$('#form').innerHTML=modules.map(m=>m.render()).join('');
