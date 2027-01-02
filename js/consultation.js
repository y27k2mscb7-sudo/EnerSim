// Only select alternatives already simulated under the same budget and constraints.
function investmentChoices(ranked,label){
 if(!ranked.length)return []
 const selected=[],target=ranked[0]
 function add(reason,plan){
  if(plan&&!selected.some(x=>x.plan===plan))selected.push({reason,plan,name:label(plan)})
 }
 const best=(set,key)=>set.reduce((a,b)=>!a||key(b)>key(a)?b:a,null)
 add('Ziel',target)
 const subset=ranked.filter(x=>x.net<target.net&&x.balance>0&&
  (!x.k||x.k===target.k)&&(!x.c||x.c===target.c)&&(!x.wall||target.wall)&&
  (!x.pump||target.pump)&&(!x.offer||x.offer.index===target.offer?.index))
 add('Erste Etappe',best(subset,x=>x.balance))
 add('Günstigster Einstieg',best(ranked,x=>-x.net))
 add('Höchster Saldo',best(ranked,x=>x.balance))
 add('Größte Autarkie',best(ranked,x=>x.aut))
 add('Preisstresstest',best(ranked,x=>x.stress))
 return selected
}
function choiceTable(choices,life){
 if(!choices.length)return ''
 const first=choices.find(x=>x.reason==='Erste Etappe'),target=choices[0].plan
 const stage=first?'<p>Erste Etappe · '+esc(first.name)+'. Für den Ausbau zur Zielvariante kommen rechnerisch '+hMoney(target.net-first.plan.net)+' hinzu. Der Saldo verändert sich um '+hMoney(target.balance-first.plan.balance)+'. Gleicher Startzeitpunkt und heutige Paketpreise. Spätere Montage und Förderänderungen separat kalkulieren.</p>':''
 return '<h3>Investitionswege im Vergleich</h3>'+stage+analysisTable(['Priorität','Zubau','Eigenanteil','Autarkie','Saldo '+life+' J.','Preisrisiko¹','Planung'],choices.map(({reason,plan:p,name},i)=>
  [reason,esc(name),hMoney(p.net),hNum(p.aut*100)+' %',hMoney(p.balance),hMoney(p.stress),i?'<button class="btn" type="button" data-choice="'+i+'">Übernehmen</button>':'Ziel']))+
 '<p class="hint">¹ Niedrigster Saldo bei ±20 % Bezugspreis und unverändertem Tarif. Erfüllt eine Variante mehrere Ziele, erscheint sie einmal. Die Rangfolge gilt für die geprüften Größen und Steuerungen.</p>'
}
function interfaceStatus(source,target){
 if(!source||!target)return 'Offen · Schnittstellen ergänzen'
 return source===target?'Gleiche Angabe · Modell und Firmware prüfen':'Abweichend · Adapter oder andere Schnittstelle prüfen'
}
function equipmentRows(s){
 const rows=[],focus=s.hems?.focus,enabled=id=>$('#'+id).checked
 const add=(pair,ok,yes,no)=>rows.push([pair,ok?yes:no])
 if(s.kwp){
  const ac=nv('inverter')
  rows.push(['PV ↔ Wechselrichter',ac?hNum(ac*s.kwp)+' kW AC · '+n0((tot.clipLoss||0)*s.kwp)+' kWh modellierte Begrenzung':'Offen · AC-Grenze im Dachmodell ergänzen'])
 }
 if(s.cap)rows.push(['Speicher ↔ Wechselrichter',hNum(nv('bP'))+' kW Ladung · '+hNum(nv('dischargePower')||nv('bP'))+' kW Entladung. Spannung und BMS-Freigabe prüfen.'])
 if(s.hp&&tot.thermal)add('Wärmepumpe ↔ Gebäude',tot.thermal.rod<1,'Kein relevanter Heizstabeinsatz im Modell',n0(tot.thermal.rod)+' kWh Heizstab · Heizlast und Vorlauf prüfen')
 if(s.wb&&enabled('bidi'))add('Fahrzeug ↔ V2H',['biVehicle','biSystem','biLocal'].every(enabled),'Voraussetzungen laut Eingabe geprüft','Offen · Fahrzeug, Wallbox und Anschluss prüfen')
 if(enabled('useHems')){
  if(!focus)rows.push(['HEMS','Keine passende Steuerung im Modell'])
  else{
   const f=focus.fitCheck
   const check=(device,ok)=>add(focus.m.name+' ↔ '+device,ok,'Funktion im Modell aktiv · Freigabe prüfen','Im ausgewählten Profil oder Einsatzfall inaktiv')
   if(s.hp)check('PV-Wärme',s.kwp>0&&f.heatSolar)
   if(s.wb)check('PV-Laden',s.kwp>0&&f.car)
   if(s.wb&&enabled('phaseAuto'))check('Phasenwechsel',f.switchable)
   if(s.cap&&enabled('gridAuto'))check('Netzladung',f.grid)
   if(enabled('dyn')&&s.hp)check('Preissteuerung Heizung',f.heatPrice&&!tot.thermal)
   if(enabled('dyn')&&s.wb)check('Preissteuerung Auto',f.carPrice)
  }
 }
 if(enabled('dyn'))add('Tarif ↔ Messsystem',enabled('smartMeter'),'Intelligentes Messsystem laut Eingabe vorgesehen','Messsystem und Tarifvoraussetzungen klären')
 return rows
}
function briefData(s){
 const b=s.budget,active=s.hems?.focus?.priced&&s.hems.focus.compatible?s.hems.focus.r:s.r
 const plans=[{name:'Aktuelle Planung',net:b.compare.net,gain:b.gain,power:b.powerDiff,aut:active.self/(active.L||1)}]
 for(const {reason,name,plan:p} of s.advice.choices){
  plans.push({name:reason+' · '+name,net:p.net-p.reference,gain:p.gain,power:p.powerDiff,aut:p.aut})
 }
 return {plans,life:s.life,rise:nv('steig')/100,weather:tot.weather,checks:equipmentRows(s),
  project:hNum(s.kwp)+' kWp PV · '+hNum(s.cap)+' kWh Speicher · '+(s.hp?'mit':'ohne')+' Wärmepumpe · '+(s.wb?'mit':'ohne')+' Wallbox',
  goal:s.advice.title,advice:s.advice.winner?s.advice.summary:s.advice.message,
  risk:s.risk.present,discount:nv('riskDiscount'),time:tot.intervals?15:60}
}
// This function is embedded in the standalone file. No external runtime or network.
function reportRuntime(data){
 const get=id=>document.getElementById(id)
 const money=n=>n.toLocaleString('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:0})
 data.plans.forEach((p,i)=>get('variant').add(new Option(p.name,i)))
 function draw(){
  const p=data.plans[get('variant').selectedIndex],year=+get('year').value,price=+get('price').value
  let value=-p.net
  const series=[value]
  for(let i=0;i<data.life;i++)series.push(value+=p.gain+p.power*((1+price/100)*(1+data.rise)**i-1))
  get('caption').textContent='Jahr '+year+' · Bezugspreis '+(price>0?'+':'')+price+' %'
  get('amount').textContent=money(series[year])
  get('start').textContent=money(p.net)
  get('end').textContent=money(value)
  get('selected').textContent=p.name+' · '+(p.aut*100).toLocaleString('de-DE',{maximumFractionDigits:1})+' % Autarkie'
  const lo=Math.min(0,...series),hi=Math.max(0,...series),y=n=>150-135*(n-lo)/(hi-lo||1)
  get('curve').setAttribute('points',series.map((n,i)=>[10+580*i/data.life,y(n)].join(',')).join(' '))
  get('zero').setAttribute('d','M10 '+y(0)+'H590')
  get('marker').setAttribute('cx',10+580*year/data.life)
  get('marker').setAttribute('cy',y(series[year]))
 }
 for(const id of ['variant','price','year'])get(id).oninput=draw
 get('print').onclick=()=>window.print()
 draw()
}
function offlineReport(data,notes){
 const payload=JSON.stringify({plans:data.plans,life:data.life,rise:data.rise}).replaceAll('<','\\u003c')
 return `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
 <title>EnerSim · Energieberatung</title><style>
 body{margin:4vw auto;max-width:820px;padding:0 5vw;color:#143835;background:#f4f7f4;font:16px/1.55 system-ui}section{border:1px solid #cadaD6;background:white;padding:4%;border-radius:16px;margin:20px 0;break-inside:avoid}
 h1,h2,p{margin:8px 0}small{color:#41655c}b{color:#076850}strong{font-size:clamp(23px,5vw,36px)}select,input{width:100%;margin:8px 0;accent-color:#087960}select,button{font:inherit;padding:9px;border-radius:8px}article{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}svg{width:100%} @media print{label,button{display:none}body{margin:0;font-size:12px}section{padding:10px}}
 </style><body><b>ENERSIM · ENERGIEBERATUNG</b><h1>Deine Investitionsentscheidung</h1>
 <p>${esc(data.project)}</p><p>${esc(data.weather)} · ${data.time} Minuten</p>
 <section><small>Empfehlung · ${esc(data.goal)}</small><h2>${esc(data.advice)}</h2>
 <label>Variante<select id="variant"></select></label><p id="selected"></p>
 <article><div>Mehrinvestition<br><b id="start"></b></div><div>Saldo nach ${data.life} Jahren<br><b id="end"></b></div></article>
 <svg viewBox="0 0 600 165" role="img" aria-label="Saldo im Zeitverlauf"><path id="zero" stroke="#718784" stroke-dasharray="5 5"/><polyline id="curve" fill="none" stroke="#087960" stroke-width="4"/><circle id="marker" r="6" fill="#df732c"/></svg>
 <div aria-live="polite"><div id="caption"></div><strong id="amount"></strong></div>
 <label>Betriebsjahr<input id="year" type="range" min="0" max="${data.life}" value="${data.life}"></label>
 <label>Bezugspreis im ersten Jahr ändern (±30 %)<input id="price" type="range" min="-30" max="30" value="0"></label>
 <small>Nominale Grundrechnung gegenüber der Referenz mit ${hNum(data.rise*100)} % jährlicher Preisänderung. Ohne Finanzierung, Alterung oder Ersatzkäufe. Der Regler verändert die Kosten der bezogenen Energie bei gleicher Betriebsweise.</small></section>
 <section><h2>Aktuelle Planung</h2><p>Separater Kapitalwert mit Alterung und Ersatz bei ${hNum(data.discount)} % Abzinsung · ${hMoney(data.risk)}</p>
 ${data.checks.map(([a,b])=>'<p><b>'+esc(a)+'</b> · '+esc(b)+'</p>').join('')}
 <small>Modellwerte. Gerätefreigaben, Montage und Förderungen vor Auftrag prüfen.</small></section>
 ${notes?'<section><h2>Beratungsprotokoll</h2><pre>'+esc(notes)+'</pre></section>':''}
 <button id="print">Drucken / PDF</button><script>(${reportRuntime.toString()})(${payload})</script></body></html>`
}
function renderConsultation(s){
 const host=$('#consultation'),data=briefData(s)
 const consulting=$('#consultMode')?.open
 const profiles=(s.hems?.options||[]).map(x=>{
  const f=x.fitCheck,mark=ok=>ok?'aktiv':'–'
  return [esc(x.m.name),mark(s.kwp&&f.heatSolar),mark(s.kwp&&f.car),mark(f.switchable),mark(f.grid),mark(f.carPrice),mark(f.heatPrice&&!tot.thermal)]
 })
 const pairs=[]
 if(s.cap)pairs.push(['Speicher','Wechselrichter',['CAN','RS485','Herstellerschnittstelle']])
 if(s.hp)pairs.push(['Wärmepumpe','HEMS',['SG Ready','EEBUS','Modbus TCP','Hersteller-API']])
 if(s.wb)pairs.push(['Wallbox','HEMS',['OCPP 1.6','OCPP 2.0.1','Modbus TCP','EEBUS','Hersteller-API']])
 if(s.kwp)pairs.push(['Wechselrichter','HEMS',['SunSpec','Modbus TCP','EEBUS','Hersteller-API']])
 const selector=(name,list)=>'<label>'+name+'<select class="port"><option value="">Unbekannt</option>'+list.map(x=>'<option>'+x+'</option>').join('')+'</select></label>'
 host.hidden=false
 host.innerHTML=`<div class="ch"><div><h2>Systemprüfung und Beratung</h2><p>Aktuelle Planung · ${esc(data.project)}</p></div></div>
 <details class="as"><summary>Komponenten und Schnittstellen prüfen</summary>
 ${data.checks.length?analysisTable(['Kombination','Modellprüfung'],data.checks.map(row=>row.map(esc))):'<p>Keine aktiven Komponenten für die Prüfung.</p>'}
 ${profiles.length?analysisTable(['HEMS','PV-Wärme','PV-Laden','Phasenwechsel','Netzladung','Auto nach Preis','Wärme nach Preis'],profiles)+'<p class="hint">Aktiv bedeutet im Funktionsprofil für diesen Betrieb vorgesehen. Der Strich kennzeichnet nicht genutzte Funktionen.</p>':'<p class="hint"><a href="#hems">HEMS aktivieren</a>, um Funktionsprofile gegenüberzustellen.</p>'}
 ${pairs.map(([a,b,list])=>'<fieldset class="portPair"><legend>'+a+' ↔ '+b+'</legend><div class="f">'+selector(a,list)+selector(b,list)+'</div><output aria-live="polite"></output><label><input type="checkbox"> Herstellerfreigabe für diese Kombination geprüft</label></fieldset>').join('')}
 <p class="hint">Schnittstellen laut Datenblatt auswählen. Ein gemeinsames Protokoll allein belegt keine Kompatibilität. Geräteversion, Datenpunkte und Freigabe mit dem Fachbetrieb prüfen. Angaben gelten bis zur Neuberechnung und verändern die Simulation nicht.</p></details>
 <details id="consultMode" class="as"><summary>Beratungsmodus · Gespräch vorbereiten</summary>
 <p><b>Ziel</b> · ${esc(data.goal)}<br><b>Vorschlag</b> · ${esc(data.advice)}</p>
 <p>${s.advice.count} Varianten geprüft. ${esc(s.advice.details)}</p>
 <div id="reviewSteps">${['Verbrauch und Anlagenbestand abgeglichen','Angebot, Zuschüsse und Wartung geprüft','Preisrisiko und Ersatzkäufe besprochen','Offene Gerätefreigaben dokumentiert'].map(x=>'<label style="display:block"><input type="checkbox"> '+x+'</label>').join('')}</div>
 <label>Gesprächsziel<input id="consultAim" maxlength="160" placeholder="z. B. Eigenanteil unter 20.000 € halten"></label>
 <label>Beratungsnotizen und nächste Schritte<textarea id="consultNotes" rows="4" maxlength="3000" style="display:block;width:100%;box-sizing:border-box;font:inherit"></textarea></label>
 <p class="hint">Nur für dieses Ergebnis. Vor einer Neuberechnung bei Bedarf als Bericht sichern.</p>
 <label><input id="includeNotes" type="checkbox"> Gesprächsprotokoll einschließlich Notizen in die Datei aufnehmen</label></details>
 <p>Der interaktive Bericht enthält Kennzahlen, Alternativen und die Geräteprüfung. Adresse, Messreihen und hochgeladene Dokumente bleiben außen vor.</p>
 <div class="gRow"><button class="btn p" type="button" id="downloadBrief">HTML-Bericht herunterladen</button><button type="button" class="btn" id="previewBrief">Vorschau</button></div>
 <p class="hint">Datei im Browser öffnen und bei Bedarf selbst weitergeben. Der Bericht ist unverschlüsselt und funktioniert offline.</p>
 <iframe title="Berichtsvorschau" hidden sandbox="allow-scripts allow-modals" style="width:100%;height:65vh;border:0"></iframe>`
 $('#consultMode').open=!!consulting
 const frame=host.querySelector('iframe')
 const fields=Array.from(host.querySelectorAll('.portPair'))
 fields.forEach(box=>{
  const [a,b]=box.querySelectorAll('select'),confirmed=box.querySelector('input')
  function refresh(){
   const status=interfaceStatus(a.value,b.value)
   box.querySelector('output').textContent=status
   confirmed.disabled=!a.value||a.value!==b.value
   confirmed.checked=false
  }
  a.onchange=b.onchange=refresh;refresh()
 })
 host.oninput=()=>{frame.hidden=true;frame.removeAttribute('srcdoc')}
 function report(){
  const notes=$('#includeNotes').checked?$('#consultAim').value+'\n'+Array.from(host.querySelectorAll('#reviewSteps input'),x=>(x.checked?'Geprüft · ':'Offen · ')+x.parentElement.textContent.trim()).join('\n')+'\n\n'+$('#consultNotes').value:''
  const checks=data.checks.slice()
  fields.forEach((box,i)=>{
   const [a,b]=box.querySelectorAll('select')
   if(!a.value&&!b.value)return
   checks.push([pairs[i].slice(0,2).join(' ↔ '),[a.value||'offen',b.value||'offen'].join(' / ')+' · '+(box.querySelector('input').checked?'Freigabe laut Eingabe geprüft':interfaceStatus(a.value,b.value))])
  })
  return offlineReport({...data,checks},notes)
 }
 $('#previewBrief').onclick=()=>{
  frame.hidden=!frame.hidden
  if(!frame.hidden)frame.srcdoc=report()
 }
 $('#downloadBrief').onclick=()=>{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([report()],{type:'text/html;charset=utf-8'}))
  link.download='EnerSim-Beratung.html';host.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
 }
}
