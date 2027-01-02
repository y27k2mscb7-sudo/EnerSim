let updateHouse;let snapshot,reportURL
function makeReport(){
 const {r,cb,ct,kwp,cap,hp,wb,g14,pm,lm,eco,aut,chp,life}=snapshot
 const pages=[],ink='0.03 0.16 0.18',green='0.02 0.40 0.33',mut='0.25 0.36 0.38',light='0.93 0.96 0.95',lime='0.70 0.98 0.43',orange='0.92 0.53 0.16'
 const put=s=>pages[pages.length-1]+=s+'\n'
 const rect=(x,y,w,h,c)=>put(c+' rg '+x+' '+(842-y-h).toFixed(2)+' '+w+' '+h.toFixed(2)+' re f')
 const encode=s=>Array.from(String(s).normalize('NFC'),ch=>({ '−':45,'€':128,'–':150,'—':151,'→':62,'₂':50,' ':32 }[ch]??(ch.charCodeAt(0)<=255?ch.charCodeAt(0):63)).toString(16).padStart(2,'0')).join('')
 function text(x,y,s,size=11,b=false,color=ink){put('BT /F'+(b?2:1)+' '+size+' Tf '+color+' rg '+x+' '+(842-y)+' Td <'+encode(s)+'> Tj ET')}
 const metric=document.createElement('canvas').getContext('2d')
 function width(value,size,bold=false){
  metric.font=(bold?'bold ':'')+size+'px Arial, sans-serif'
  return metric.measureText(String(value)).width
 }
 function fitText(x,y,value,space,size=11,bold=false,color=ink){
  let str=String(value).replace(/\s+/g,' ')
  size=Math.max(9,Math.min(size,size*space/Math.max(1,width(str,size,bold))))
  if(width(str,size,bold)>space){
   str=str.slice(0,120)
   while(width(str+'...',size,bold)>space)str=str.slice(0,-1)
   str+='...'
  }
  text(x,y,str,size,bold,color)
 }
 function right(x,y,str,size,bold=false,color=ink){
  text(x-width(str,size,bold),y,str,size,bold,color)
 }
 function para(y,s){
  let line=''
  for(const word of String(s).split(/\s+/)){
   if(width(line+word,10.5)>506){fitText(42,y,line,510,10.5,false,mut);line='';y+=14}
   line+=word+' '
  }
  fitText(42,y,line,510,10.5,false,mut)
 }
 const money=v=>n0(Math.round(v)||0)+' €',energy=v=>n0(v)+' kWh',pct=v=>n0(v*100)+' %',dec=v=>v.toLocaleString('de-DE',{maximumFractionDigits:3})
 const verdict=v=>Math.abs(v)<.005?'Kosten gleich':Math.abs(v).toLocaleString('de-DE',{style:'currency',currency:'EUR'})+(v>0?' günstiger':' teurer')
 function page(title,sub){
  pages.push('')
  rect(0,0,595,65,ink)
  rect(42,22,4,22,lime)
  text(56,40,'Energy Simulation Tool',17,true,'1 1 1')
  right(553,39,'ENERGIEPLANUNG    /    '+new Date().toLocaleDateString('de-DE'),10,true,lime)
  fitText(42,108,title,510,24,true)
  fitText(42,133,sub,510,11,false,mut)
  rect(42,782,511,1,light)
  fitText(42,807,'Unverbindliche Modellrechnung   /   '+project,416,9,false,mut)
  text(495,807,pages.length+'  /  ',10,true)
 }
 const heading=(y,s)=>text(42,y,s,15,true,green)
 function rows(y,list){list.forEach(([l,v],i)=>{let top=y+i*29;if(i%2===0)rect(42,top,511,29,light);fitText(53,top+19,l,268);fitText(333,top+19,v,211,11,true)})}
 const variable=$('#variable').checked, dynamic=$('#dyn').checked,net=variable&&window.G14.has?r.network-nv('meterExtra'):0
 const base=r.grid*nv('preis')+nv('grund')-r.paid*nv('fit')/100,market=base-cb
 const budget=snapshot.budget,totals=budget.totals,build=newConstruction()
 const project=G('vName').value.trim()||G('addr').value.trim()||G('typ').value
 const manager=snapshot.hems?.focus
 const payback=budget.compare.net<.005?'Kein Mehrpreis':budget.term
 const saving=budget.gain>=0?'Ersparnis':'Mehrkosten'
 const units=[dec(nv('kwp'))+' kWp',dec(nv('cap'))+' kWh',dec(nv('wbP'))+' kW',nv('hpThermal')?dec(nv('hpThermal'))+' kW Wärme':dec(nv('hpP'))+' kW elektrisch',manager?.m.name]
 const header='UNVERBINDLICHE KALKULATION'
 page('Ihr Energiesystem',project+'   /   '+(build?'Neubau '+nv('completion'):'Bestandsgebäude')+'   /   '+header)
 rect(42,160,511,93,ink)
 rect(42,160,4,93,lime)
 text(60,186,saving+' im ersten Jahr',12,true,'1 1 1')
 fitText(60,222,hMoney(Math.abs(budget.gain)),226,26,true,lime)
 text(298,186,'Amortisation ab Inbetriebnahme',12,true,'1 1 1')
 fitText(298,222,payback,237,24,true,'1 1 1')
 heading(289,'01   Investition')
 const lines=budget.items.map((item,i)=>({...item,unit:units[i]})).filter(x=>x.gross>0||x.label.startsWith('HEMS'))
 if(!lines.length)lines.push({label:'Keine Neuanschaffung',unit:'',gross:0})
 lines.forEach(({label,unit,gross},i)=>{
  const y=314+23*i
  text(43,y,String(i+1).padStart(2,'0'),10,true,mut)
  fitText(68,y,label,177,11,true)
  fitText(252,y,unit,190,10,false,mut)
  right(551,y,hMoney(gross),11)
 })
 const start=319+23*lines.length
 rect(42,start,511,1,light)
 text(43,start+18,'Gesamtpreis inklusive Einbau',11);right(551,start+18,hMoney(totals.gross),11,true)
 text(43,start+38,'Abzüglich angesetzter Zuschüsse',11);right(551,start+38,hMoney(-totals.grant),11,true,green)
 rect(42,start+48,511,36,light)
 text(53,start+71,'Ihre Investition nach Förderung',14,true,green)
 right(542,start+71,hMoney(totals.net),15,true,green)
 const y=start+115
 heading(y,'02   Laufende Kosten im ersten Jahr')
 right(429,y,'Monatlich',10,true,mut);right(551,y,'Jährlich',10,true,mut)
 ;[[build?'Vergleichshaus':'Bisherige Kosten',budget.prior],['Mit Ihrer Planung',budget.annual],[saving,budget.gain<0?-budget.gain:budget.gain]].forEach(([label,v],i)=>{
  const top=y+25+i*24,color=i!==2?ink:budget.gain<0?'0.65 0.21 0.07':green
  text(43,top,label,12,i===2,color)
  for(const [x,amount] of [[429,v/12],[551,v]])right(x,top,hMoney(amount),12,i===2,color)
 })
 rect(42,y+89,511,1,light)
 text(43,y+113,'Saldo nach '+life+' Jahren inklusive Investition',12,true)
 right(551,y+113,hMoney(budget.balance),13,true,budget.balance<0?ink:green)
 const quote=G('loan').checked?loanQuote(totals.net):null
 if(quote?.principal>0){
  fitText(43,y+135,'Finanzierung · '+quote.months+' Monatsraten zu '+hMoney(quote.payment)+'   /   Laufende Kosten inklusive Rate im ersten Jahr · '+hMoney(budget.annual/12+quote.payment)+'/Monat',510,10,true,green)
 }
 para(y+(quote?.principal>0?155:138),(build?'Vergleich mit einem Neubau gleicher Nutzung. Amortisation und Saldo auf '+hMoney(budget.compare.net)+' Mehrinvestition.':'Vergleich mit dem Bestand. Kosten nach Einspeisevergütung inklusive Wartung und Gebühren.')+' Monatsmittel und Amortisation ohne Finanzierung.')
 fitText(43,746,budget.ceiling+' · Modellwert bei festem Zuschuss',510,10,true,green)
 page('Standort und Gebäude','01   Projektgrundlagen   /   02   Gebäude und Dach   /   03   Verbrauch')
 heading(178,'01   Standort und Planung')
 rows(195,[['Projekt',project],['Standort',G('addr').value.trim()||dec(nv('lat'))+'° N · '+dec(nv('lng'))+'° O'],['Wetterdaten',tot.weather]])
 heading(321,'02   Gebäude und Dach')
 const roofs=Array.from(document.querySelectorAll('#roofs .roof'),el=>{
  const n=el.dataset.roof
  return ['Dachfläche '+n+' · '+G('rd'+n).value+' · '+nv('rn'+n)+'°',dec(nv('rf'+n))+' m² · '+dec(nv('ru'+n))+' m² nutzbar']
 })
 rows(337,[['Gebäudetyp',G('typ').value+' · '+dec(nv('wohn'))+' m²'],[build?'Geplanter Bezug':'Baujahr',build?nv('completion'):nv('baujahr')],...roofs])
 heading(550,'03   Verbrauch pro Jahr')
 rows(566,[['Personen im Haushalt',nv('pers')],['Haushaltsstrom',energy(tot.hh)],...(hp?[['Wärmepumpe',energy(tot.wp)]]:[]),...(wb?[['Ladestrom',energy(tot.ev)]]:[]),['Strombedarf insgesamt',energy(r.L)]])
 para(735,(tot.intervals?'35.040 Viertelstunden.':'8.760 Stunden.')+' Technische Basiswerte vor einer zusätzlichen HEMS-Optimierung.')
 page('Photovoltaik und Speicher','04   Photovoltaik   /   05   Batteriespeicher   /   Jahresbilanz ohne HEMS')
 rows(165,[['PV-Leistung inklusive Bestand',dec(kwp)+' kWp'],['Speicherkapazität inklusive Bestand',dec(cap)+' kWh'],['Erzeugung im Jahr',energy(r.pv)],['Bezug aus dem Netz',energy(r.grid)]])
 heading(321,'Erzeugung und Verbrauch im Jahresverlauf')
 rect(42,341,10,10,green);text(59,350,'PV-Erzeugung',10);rect(155,341,10,10,orange);text(172,350,'Verbrauch',10)
 const max=Math.max(1,...pm,...lm)
 for(let i=0;i<12;i++){
 let x=45+i*42;[pm[i],lm[i]].forEach((v,j)=>{const h=140*v/max;rect(x+j*16,520-h,14,h,j?orange:green);text(x+j*16,515-Math.round(h),n0(v),6,true)})
 text(x+3,541,MS[i],9,true)}
 heading(590,'Autarkie und Eigenverbrauch')
 para(616,'Vom Strombedarf von '+energy(r.L)+' stammen '+energy(r.dir)+' direkt aus der PV-Anlage und '+energy(r.dis)+' aus dem Speicher. Zusammen entspricht das '+pct(r.self/(r.L||1))+' des Bedarfs. Den Rest liefert das Netz.')
 para(687,r.pv?'Vom erzeugten Solarstrom werden '+pct(r.self/r.pv)+' selbst genutzt. '+energy(r.feed)+' fließen ins Netz. Speicherverluste und Restladung erklären Abweichungen in der Bilanz.':'Ohne Solarerzeugung wird der gesamte Bedarf aus dem Netz gedeckt.')
 if(snapshot.solar){
 const a=snapshot.solar
 page('Solarspitzen und Batteriespeicher',a.title)
 heading(187,'Standardladung')
 rows(204,a.rows.map(([l,v])=>[l,energy(v)]))
 if(a.enabled){
 heading(390,'Prognosebasierte Ladung')
 rows(408,a.rows.map(([l,v,w])=>[l,energy(w)]))
 para(584,'Effekt der Ladeverschiebung allein: '+verdict(a.gain)+'. Der Bedarf bleibt gleich. Dieser Betrag ist nicht zum HEMS-Vorteil zu addieren.')
 }
 para(650,'Der Speicher kann Platz für spätere Überschüsse lassen. Die Simulation nutzt stündliche SMARD-Preise 2025 und modellierte PV-Werte. Die EEG-Regeln sind manuell gewählte Szenarien. Eine Verlängerung der Förderung ist nicht berücksichtigt.')
 para(737,snapshot.hems?.focus.plan?.delay?'Im gewählten HEMS-Plan wird die Ladung verschoben.':'Die Vergleichswerte sind ein separates technisches Szenario.')
 }
 if(hp||wb){
 page('Heizung und E-Mobilität','Anlagendaten und Verbrauchsannahmen vor der Optimierung')
 let next=178
 if(hp){
  heading(next,'06   Heizung · Wärmepumpe')
  rows(next+17,[['Status',G('hpStat').value],['Wärmebedarf inklusive Warmwasser',energy(nv('heat'))],['Elektrische Leistung',dec(nv('hpP'))+' kW'],['Berechnungsmodell',G('heatModel').value],['Jahresarbeitszahl',tot.wp?dec(nv('heat')/tot.wp):'–'],['Stromverbrauch pro Jahr',energy(tot.wp)]])
  next+=233
 }
 if(wb){
  heading(next,'07   E-Mobilität · Wallbox')
  rows(next+17,[['Status',G('wallStatus').value],['Ladeleistung',dec(nv('wbP'))+' kW'],['Anzahl Fahrzeuge',nv('nev')],['Fahrleistung je Fahrzeug',n0(nv('km'))+' km/Jahr'],['Verbrauch',dec(nv('evc'))+' kWh/100 km'],['Abfahrt / Ankunft',tot.trip.schedule?'Wochenprofil':G('departure').value+' / '+G('arrival').value],['Ladestrom pro Jahr',energy(tot.ev)]])
 }
 para(703,'Die technische Bilanz weist die elektrischen Verbraucher einzeln aus. Der Kostenvergleich berücksichtigt zusätzlich die bisherigen Heiz- und Mobilitätskosten, soweit im Rechner angesetzt.')
 }
 if(snapshot.thermal){
 const t=snapshot.thermal
 page('Wärmepumpe','Stundenmodell   /   PV-Überschuss und Investitionsvergleich')
 rows(170,t.stats)
 heading(375,'Batterie oder Wärme?')
 para(400,t.verdict)
 para(452,t.note)
 heading(525,'Mehrkosten / Ersparnis pro Jahr / Saldo nach '+life+' Jahren')
 rows(545,t.variants.map(v=>[v.name,[v.investment,v.saving,v.balance].map(money).join(' / ')]))
 }
 if(snapshot.bidi){
 const b=snapshot.bidi
 page('Bidirektionales Laden','Separater Vergleich zum normalen Laden ohne neuen Hausspeicher')
 if(b.error)para(185,b.error)
 else{
 para(175,b.verdict)
 para(240,b.notice)
 para(300,b.details)
 heading(367,'Mehrkosten / Jahresvorteil / Saldo nach '+life+' Jahren')
 rows(383,b.variants.map(v=>[v.name,[v.investment,v.saving,v.balance].map(money).join(' / ')]))
 para(555,b.costs)
 para(618,b.note)
 para(688,'Nur PV-Überschüsse oberhalb der Abfahrtsreserve. Inklusive Ladeverlusten, Verschleiß und Wartung. Konstante Preise. V2G ist eine separate Vertragsannahme. Technische und rechtliche Voraussetzungen individuell prüfen.')
 }
 }
 page('Netzdienlichkeit und Stromtarif','08   Netzdienlichkeit   /   09   Stromtarif   /   Stromkosten vor HEMS.')
 rows(154,[['Netzbezug zum gewählten Arbeitspreis',money(dynamic?r.spot+r.grid*nv('surcharge')/100:r.grid*nv('preis'))],['Grundpreis',money(dynamic?nv('dynBase'):nv('grund'))],['Gutschrift für Einspeisung',money(-r.paid*nv('fit')/100)],['Kosten vor § 14a',money(cb)],['Kostenänderung durch § 14a',money(-g14)],['Stromkosten nach Verrechnung',money(ct)]])
 fitText(43,348,'Intelligentes Messsystem · '+(G('smartMeter').checked?'ja / geplant':'nicht bestätigt')+'     /     Separater Zähler · '+(G('separateMeter').checked?'ja / geplant':'nicht bestätigt'),510,10,false,mut)
 heading(377,'Tarifvergleich bei gleichem Verbrauch')
 rows(395,[['Festpreis mit Standardnetzentgelt',money(base-g14+net)],['Dynamischer Strompreis allein',dynamic?verdict(market):'Nicht gewählt'],['Zeitvariables Netzentgelt allein',variable?(window.G14.has?verdict(net):'Nicht angerechnet'):'Nicht gewählt'],['Gesamtunterschied',verdict(market+net)]])
 para(545,'Referenz sind '+dec(nv('preis')*100)+' ct/kWh und '+money(nv('grund'))+' Grundpreis bei identischem Netzbezug. Die Grundentlastung nach § 14a bleibt in beiden Tarifen gleich. Dieser Vergleich ist bereits in den Jahreskosten berücksichtigt.')
 para(612,dynamic?'Für jede Stunde gilt der Börsenpreis von SMARD (DE-LU, 2025) plus 19 % MwSt. und '+dec(nv('surcharge'))+' ct/kWh Aufschlag. Der Verbrauch wird nicht automatisch in günstige Stunden verlegt.':'Der Festpreis gilt für jede bezogene Kilowattstunde. Die Einspeisevergütung beträgt '+dec(nv('fit'))+' ct/kWh.')
 para(681,'§ 14a EnWG   /   '+['Kein Modul','Modul 1','Modul 2','Modul 1 und 3'][$('#m14').selectedIndex]+'. '+(automaticSheet()?feeLabel()+' · '+providerName()+(variable?' · Zeitfenster je Quartal, Zusatzkosten '+money(nv('meterExtra')):''):variable?'Standard '+dec(nv('ap'))+' ct/kWh, Hochpreis '+dec(nv('ht'))+' ct/kWh ('+$('#hiFrom').value+'–'+$('#hiTo').value+'), Niedrigpreis '+dec(nv('nt'))+' ct/kWh ('+$('#loFrom').value+'–'+$('#loTo').value+'). Zusatzkosten '+money(nv('meterExtra'))+'.':'Die Höhe der Entlastung hängt von der Anmeldung und dem Preisblatt des Netzbetreibers ab.'))
 page('Kosten und Förderung','10   Neue Komponenten in Euro   /   Gesamtpreis = Material + Einbau')
 const positions=[185,261,328,400,474]
 budget.titles.forEach((v,i)=>text(positions[i],181,v,9,true,green))
 ;[...budget.items,budget.totals].forEach((item,j)=>{
 const y=206+j*27
 if(j%2===0)rect(42,y-16,511,26,light)
 fitText(48,y,item.label,132,10,true)
 budget.keys.forEach((key,i)=>text(positions[i],y,item[key]===null?'inkl.':n0(item[key]),9,i===4))
 })
 heading(386,'Amortisation ab Inbetriebnahme')
 para(410,'Mit Zuschüssen · '+payback+'   /   Ohne Zuschüsse · '+budget.without)
 rows(441,budget.summary.filter((_,i)=>i!==1).map(([l,v])=>[l,money(v)]))
 para(652,budget.assumption)
 para(718,budget.region.pdf+' '+budget.funding.label+(budget.notes.length?' Zuschüsse auf Investition begrenzt.':''))
 if(snapshot.hems){
 const {focus,years,rec,rows:compare,fmtPay,options}=snapshot.hems
 page('Energiemanagement','11   Ohne und mit '+focus.m.name+'   /   Betrachtung über '+years+' Jahre')
 para(175,rec)
 heading(230,'Jahreswerte ohne und mit Steuerung')
 rows(247,compare.map(([key,a,b,u])=>[key,hNum(a)+' '+u+'   /   '+hNum(b)+' '+u]))
 para(448,!focus.priced||!focus.compatible?focus.fitCheck.status+'. Gesamtberechnung ohne HEMS.':'Kauf und Installation: '+hMoney(focus.start)+'. Laufende Kosten: '+hMoney(focus.fee)+' pro Jahr. Jährlicher Vorteil nach Gebühren: '+hMoney(focus.net)+'. Amortisation: '+fmtPay+'.')
 heading(515,'Kosten und Saldo über '+years+' Jahre')
 ;['System','Einmalig','Jährlich','Saldo'].forEach((label,i)=>text([50,253,353,448][i],533,label,9,true,green))
 options.forEach((x,i)=>{
 const y=550+i*17
 text(50,y,x.m.name,10)
 text(253,y,x.start===null?'Offen':hMoney(x.start),9)
 text(353,y,x.fee===null?'Offen':hMoney(x.fee),9)
 text(448,y,x.compatible&&x.priced?hMoney(x.balance):x.compatible?'Offen':'Inaktiv',9,true)
 })
 para(735,'Richtwerte oder eigene Kosten. Enpal und RailX+ mit geschätzten Standardpreisen.')
 para(756,'Gerätefreigabe und Preise vor dem Kauf bestätigen lassen.')
 page('HEMS im Vergleich','Jährlicher Vorteil je Funktion in Euro · identische Anlage und Tarife')
 const blockSize=options.length>10?6:5
 for(let offset=0;offset<options.length;offset+=blockSize){
  const batch=options.slice(offset,offset+blockSize),top=174+(offset?275:0),col=337/batch.length
  batch.forEach((x,j)=>fitText(214+col*j,top,shortNames[x.index],col-3,10,true,green))
  snapshot.hems.labels.forEach((label,i)=>{
   const y=top+10+i*22
   if(i%2===0)rect(42,y,511,22,light)
   fitText(49,y+15,label,160,10,i===9)
   batch.forEach((x,j)=>{
    const v=x.values[i]
    fitText(214+col*j,y+15,v===null?'–':hNum(v),col-3,10,i===9,v<0?orange:ink)
   })
  })
 }
 para(710,'Ein Strich kennzeichnet nicht angesetzte Funktionen oder fehlende Preise. Jede Zeile zeigt den zusätzlichen Beitrag in Tabellenreihenfolge. Negative Beträge sind Mehrkosten. Die Einmalinvestition ist im mehrjährigen Saldo enthalten.')
 }
 page('Anhang A · Anlagenvarianten','Vergleich der simulierten Varianten und der untersuchten Anlagengrößen')
 const data=[['Variante','Bedarf','Netz','Eigenstrom','Kosten','Ersparnis'],...Array.from($('#cV').querySelectorAll('tr')).slice(1).map(tr=>Array.from(tr.querySelectorAll('td'),td=>td.textContent))]
 data.forEach((row,i)=>{const y=165+i*28;if(i%2===0)rect(42,y,511,28,i?light:ink);row.forEach((v,j)=>text([50,219,279,332,415,482][j],y+18,v,9,!i||j===0,i?ink:'1 1 1'))})
 para(388,'Bedarf, Netzbezug und Eigenstrom in kWh. Jede Zeile vergleicht dieselben Verbraucher mit und ohne Solaranlage. Kosten für Gas, Öl und Kraftstoff sind nicht berücksichtigt.')
 heading(455,'Drei Ziele für die Anlagengröße')
 ;[['Höchster jährlicher Nutzen',eco],['Höchste Autarkie',aut],['Geringste Investition in der Auswahl',chp]].forEach(([l,o],i)=>{
 const y=490+i*61;text(42,y,l,12,true);text(337,y,o.k+' kWp PV  /  '+o.c+' kWh Speicher',11,true,green)
 text(42,y+20,'Investition '+money(o.inv)+'     /     Autarkie '+pct(o.aut)+'     /     Nutzen '+money(o.net)+' pro Jahr',10,false,mut)})
 para(688,'Der Nutzen berücksichtigt die auf '+life+' Jahre verteilten Kosten von PV und Speicher sowie '+dec(nv('wart'))+' % Wartung pro Jahr. Die Ergebnisse beruhen auf Modellprofilen. Dachfläche, Tarife und Angebote vor der Investition prüfen.')
 const a=snapshot.advice,w=a.winner
 page('Anhang B · Investitionsberater',a.title+'   /   Budget '+(Number.isFinite(a.limit)?money(a.limit):'offen')+'   /   '+a.count+' Varianten im Budget')
 heading(182,'Empfohlener Zubau')
 para(210,a.summary)
 if(w)rows(265,[['Eigenanteil',money(w.net)],['Zuschüsse',money(w.grant)],['Budget übrig',Number.isFinite(a.limit)?money(a.limit-w.net):'Offen'],['Ersparnis im ersten Jahr',money(w.gain)],['Überschuss nach '+life+' Jahren',money(w.balance)],['Autarkie',pct(w.aut)],['Amortisation',Number.isFinite(w.pay)?hNum(w.pay)+' Jahre':'Über '+life+' Jahre']])
 else para(265,a.message)
 para(514,'Die Empfehlung ist ein eigenes Szenario. Die Kalkulation auf Seite 1 bezieht sich auf Ihre Auswahl. '+a.details)
 page(G('loan').checked?'Anhang C · Szenarien und Finanzierung':'Anhang C · Kostenrisiken','Einzelne Änderungen zum gewählten Projekt · Saldo nach '+life+' Jahren')
 rows(176,sensitivityRows(snapshot).map(([name,value])=>[name,money(value)]))
 para(416,'Näherung mit gleichbleibenden jährlichen Differenzen. Betriebsstrategie, Wartung und Förderung bleiben sonst gleich. Ersatz und Alterung nur im Szenario berücksichtigt.')
 if(G('loan').checked){
  heading(500,'Finanzierung')
  const note=document.createElement('div')
  note.innerHTML=loanInfo(snapshot.budget.totals.net,snapshot.budget.gain)
  para(535,note.textContent)
  if(quote?.principal>0)para(586,'Laufzeit · '+quote.months+' Monate   /   Sollzins · '+hNum(nv('interest'))+' % p. a.   /   Zinsen insgesamt · '+hMoney(quote.payment*quote.months-quote.principal))
 }
 if(snapshot.risk)para(695,'Langfristszenario mit PV- und Speicheralterung sowie eingetragenen Ersatzkäufen. Saldo '+money(snapshot.risk.balance)+' · Kapitalwert bei '+hNum(nv('riskDiscount'))+' % Abzinsung '+money(snapshot.risk.present)+'.')
 if(tot.trip.schedule)para(630,'Wochenprofil aktiv. Bei unterschiedlichen Fahrzeugen zeigt die 3D-Ansicht das erste Auto. V2H ist ein Flottenvergleich mit dem Fahrprofil des ersten Autos.')
 if(snapshot.reliability){
  const {scenarios,quality,assumptions,definition}=snapshot.reliability
  page('Anhang D · Datenqualität und Szenarien','Amortisation und Endsaldo nach '+life+' Jahren · ergänzend zur Grundrechnung')
  rows(155,scenarios.map(x=>[x.label,x.term+' / '+money(x.balance)]))
  scenarios.forEach((x,i)=>fitText(42,265+17*i,x.label+' · '+x.inputs,510,10.5,false,mut))
  para(325,definition+' '+assumptions)
  heading(470,'Datengrundlage')
  rows(488,quality.map(x=>[x.name,x.value]))
  para(712,'Prüfe Richtwerte anhand von Rechnungen und Angeboten. Regionale Zuschüsse vor der Beauftragung bestätigen lassen. Die Detailplanung zeigt je Datenquelle, wie du die Angaben verbessern kannst.')
 }
 // Add actual page count once all optional sections have been generated.
 pages.forEach((_,i)=>{
  pages[i]+='BT /F2 10 Tf '+ink+' rg 520 35 Td <'+encode(pages.length)+'> Tj ET\n'
 })
 const objs=['','<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(5+2*i)+' 0 R').join(' ')+'] >>',...['Helvetica','Helvetica-Bold'].map(f=>'<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' /Encoding /WinAnsiEncoding >>')]
 pages.forEach((p,i)=>objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(6+i*2)+' 0 R >>','<< /Length '+p.length+' >>\nstream\n'+p+'endstream'))
 let pdf='%PDF-1.4\n',xref='xref\n0 '+objs.length+'\n0000000000 65535 f \n'
 for(let i=1;i<objs.length;i++){xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=i+' 0 obj\n'+objs[i]+'\nendobj\n'}
 return new Blob([pdf+xref+'trailer\n<< /Size '+objs.length+' /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n'],{type:'application/pdf'})
}
$('#pdf').onclick=()=>{
 try{
 const blob=makeReport()
 if(reportURL)URL.revokeObjectURL(reportURL)
 reportURL=URL.createObjectURL(blob)
 const preview=$('#openPDF');preview.href=reportURL;preview.hidden=false
 const link=document.createElement('a');link.href=reportURL;link.download='Energy Simulation Tool - Energiebericht.pdf'
 document.body.append(link);link.click();link.remove()
 toast('PDF erstellt. Du kannst es auch direkt öffnen.')
 }catch(err){console.error(err);toast('PDF konnte nicht erstellt werden. Bitte erneut berechnen.')}
}

