// Quarter per chronological hour of the existing 2025 weather and SMARD series.
const gridQuarter=civilHour.map((_,i)=>i<90*24-1?1:i<181*24-1?2:i<273*24-1?3:4)
const sheetYear=()=>$('#sheetYear').value
const manualFees=()=>$('#manualFees').checked
const providerName=()=>$('#nb').value.trim()
function gridSheet(){
 const name=providerName(),alias={'Stromnetz Berlin':'Stromnetz Berlin GmbH','Stromnetz Hamburg':'Hamburger Energienetze GmbH'}
 const db=window.priceSheets?.[sheetYear()]
 const key=Object.hasOwn(alias,name)?alias[name]:name
 return db&&Object.hasOwn(db,key)?db[key]:null
}
function automaticSheet(){return manualFees()?null:gridSheet()}
function missingSheet(){return !!providerName()&&!manualFees()&&!gridSheet()}
function hasPeriods(s){return !!s&&!s.conflict&&Object.keys(s.q).length>0}
function feeLabel(){
 const s=automaticSheet()
 return s?'Preisblatt '+sheetYear()+(s.draft?' · vorläufig':''):manualFees()?'Eigene Werte':providerName()?'Preisblatt fehlt':'Beispielwerte'
}
function rateProfile(s){
 if(!hasPeriods(s))return null
 const quarters=[null]
 for(let q=1;q<=4;q++){
  const hours=new Float64Array(24)
  if(s.q[q]){
   hours.fill((s.ap-s.st)/100)
   s.q[q].forEach((ranges,j)=>{
    const difference=(s.st-(j?s.nt:s.ht))/6000
    for(const [a,b] of ranges)for(let m=a;m<b;m++)hours[Math.floor(m/60)]+=difference
   })
  }
  quarters.push(hours)
 }
 return Float64Array.from(civilHour,(hour,i)=>quarters[gridQuarter[i]][hour])
}
function windowsText(ranges){
 const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
 return ranges.map(([a,b])=>clock(a)+'–'+clock(b)).join(', ')||'–'
}
function sheetDescription(s){
 if(!hasPeriods(s))return '<p>Modul 3 · '+(s.conflict?'Widersprüchliche Angaben im Preisblatt.':'Keine vollständigen Zeitfenster verfügbar.')+' Für Modul 3 bitte eigene Werte eingeben.</p>'
 const fmt=n=>n.toFixed(2).replace('.',',')
 const groups=new Map()
 for(let q=1;q<=4;q++){
  const text=s.q[q]?'HT '+windowsText(s.q[q][0])+' · NT '+windowsText(s.q[q][1]):'Ganztägig Standardtarif'
  groups.set(text,[...groups.get(text)||[],'Q'+q])
 }
 return '<p>Modul 3 · Bruttopreise in ct/kWh<br>Hoch '+fmt(s.ht)+' · Standard '+fmt(s.st)+' · Niedrig '+fmt(s.nt)+'</p>'+
 [...groups].map(([text,quarters])=>'<p><b>'+quarters.join(', ')+'</b> · '+text+'</p>').join('')+'<p>Übrige Zeit zum Standardtarif. Der stündliche Netzbezug wird gleichmäßig auf die Minuten verteilt.</p>'
}
function applySheet(reset=false){
 const s=automaticSheet(),missing=missingSheet(),locked=!!s||missing
 const values={pausch:146.58,ap:8.88,red:60,gp:65,ht:16.59,nt:3.11}
 if(s)Object.assign(values,{pausch:s.pausch,ap:s.ap,gp:s.gp??0,ht:s.ht,nt:s.nt})
 for(const id of Object.keys(values)){
  const input=$('#'+id)
  input.disabled=locked
  if(s||reset||missing)input.value=missing?'':values[id]??''
  input.closest('.fld').classList.remove('bad')
 }
 $('#gpEr').disabled=locked
 if(locked||reset)$('#gpEr').checked=!s?.gp
 $('#red').closest('.fld').hidden=locked
 $('#manualWindows').hidden=locked
 $('#manualWindows').classList.toggle('hide',locked)
 $('#priceDetails').innerHTML=s?'<b>'+feeLabel()+'</b> · <a target="_blank" rel="noopener" href="'+esc(s.url)+'">Originalquelle ↗</a>'+
 (s.archived?' · Quelle beim letzten Abruf nicht mehr erreichbar.':'')+
 '<p>Brutto inkl. 19 % MwSt. · Modul 1: '+eurExact(s.pausch)+'/Jahr · Modul 2: '+s.m2.toFixed(2).replace('.',',')+' ct/kWh'+(s.gp===null?' · Grundpreis nicht ausgewiesen, mit 0 € angenommen.':' · Grundpreis '+eurExact(s.gp)+'/Jahr')+'</p>'+sheetDescription(s):
 missing?'<strong>Kein hinterlegtes Preisblatt für '+sheetYear()+'.</strong> Für § 14a bitte eigene Werte aktivieren und das Preisblatt des Betreibers verwenden.':
 manualFees()?'Eigene Preise und ganzjährige Zeitfenster. Bitte alle Werte prüfen.':'Wähle einen Netzbetreiber für die automatische Übernahme. Bis dahin gelten Beispielwerte.'
 $('#sheetPeriods').innerHTML=s?sheetDescription(s):missing?'Kein Zeitprofil verfügbar.':''
 if(reset){
  for(const [id,value] of Object.entries({hiFrom:'17:15',hiTo:'20:15',loFrom:'22:15',loTo:'06:30'}))$('#'+id).value=providerName()?'':value
 }
}
function eurExact(n){return n.toLocaleString('de-DE',{style:'currency',currency:'EUR'})}
function initSheets(){
 const year=new Date().getFullYear()
 $('#sheetYear').value=String(Math.min(2027,Math.max(2026,year)))
 const change=()=>{$('#manualFees').checked=false;applySheet(true)}
 $('#nb').addEventListener('input',change)
 $('#sheetYear').addEventListener('change',change)
 $('#manualFees').addEventListener('change',()=>applySheet())
 applySheet()
}
