;(()=>{
const type=$('#fileKind'),file=$('#meterFile'),review=$('#fileReview'),fields=$('#fileFields')
const status=$('#fileAlert'),preview=$('#filePreview'),active=$('#fileActive'),panel=$('#replayPanel')
let table,load,pv,version=0,fee=0
const isCSV=()=>['load','pv'].includes(type.value)
const field=id=>review.elements.namedItem(id)
const number=id=>field(id).valueAsNumber
const format=slot=>new Date(meterStart+slot*quarterMs).toLocaleString('de-DE',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'short'})
const summary=s=>format(s.start)+' – '+format(s.start+s.data.length)+' · '+n0(s.data.length)+' Viertelstunden · '+hNum(s.total)+' kWh'
function reset(){
 version++;table=null;file.value='';review.hidden=true;fields.replaceChildren()
 status.textContent=preview.textContent='';$('#fileOK').checked=false
 file.accept=isCSV()?'.csv,text/csv':'.pdf,application/pdf'
 $('#fileHelp').textContent=isCSV()?'2025 · Lückenlose Viertelstunden, auch Teilzeiträume. Datum und Uhrzeit in deutscher Ortszeit oder ISO mit UTC-Versatz. Intervallwerte oder mittlere Leistung, keine Zählerstände. Beispiel 01.01.2025 00:00;0,125 mit Kopfzeile.':'Text-PDF bis 20 MB. Bei Scans ohne Text bitte Werte manuell ergänzen.'
}
type.onchange=reset;$('#fileCancel').onclick=reset;reset()
function select(name,label,options,selected){
 return `<label>${label}<select name="${name}">${options.map(([key,text])=>`<option value="${key}" ${key===selected?'selected':''}>${esc(text)}</option>`).join('')}</select></label>`
}
function input(name,label,value='',source='',min=0,max=1000000){
 return `<label>${label}<input name="${name}" type="number" step="any" min="${min}" max="${max}" value="${value}"><small>${esc(source)}</small></label>`
}
function csvForm(){
 const headers=table.headers,options=headers.map((h,i)=>[i,h])
 const date=Math.max(0,headers.findIndex(h=>/zeitstempel|timestamp|datum|date|beginn|start/i.test(h)))
 const time=headers.findIndex((h,i)=>i!==date&&/^(uhrzeit|zeit|time)$/i.test(h))
 const columns=options.filter(([i])=>i!==date&&i!==time)
 const best=columns.find(([,h])=>(type.value==='pv'?/erzeug|pv|yield|produktion/i:/verbrauch|bezug|last|load|consumption/i).test(h))||columns[0]||options[1]
 const unit=['kWh','Wh','kW','W'].find(u=>new RegExp('\\b'+u+'\\b','i').test(best[1]))||'kWh'
 fields.innerHTML='<div class="quickGrid">'+select('date','Datum / Zeitstempel',options,date)+select('time','Separate Uhrzeit',[[-1,'Im Zeitstempel'],...options],time)+
 select('column','Messwert',options,best[0])+select('unit','Einheit',['kWh','Wh','kW','W'].map(u=>[u,u]),unit)+'</div>'+
 select('end','Zeitstempel bezeichnet',[[0,'Intervallbeginn'],[1,'Intervallende']],0)+
 (type.value==='pv'?input('rating','Installierte PV-Leistung (kWp)',nv('exPv'),'Für die Detailplanung wird der Ertrag pro kWp auf die gewählte Anlage skaliert.',.5,50):
 select('scope','Art des Verbrauchs',[['gross','Gesamtverbrauch vor PV-Abzug'],['grid','Nur Netzbezug nach Eigenverbrauch']],/bezug|import/i.test(best[1])?'grid':'gross'))+
 '<label><input name="plan" type="checkbox"> Vollständiges Jahr auch in die Detailplanung übernehmen</label>'+
 (type.value==='load'?'<div id="includedLoads" hidden><label><input type="checkbox" name="pump"> Wärmepumpe ist enthalten · separate Simulation ausschalten</label><label><input type="checkbox" name="car"> Wallbox ist enthalten · separate Simulation ausschalten</label></div>':'')
}
const labels={kwh:'Haushaltsstrom (kWh/Jahr)',preis:'Arbeitspreis brutto (€/kWh)',grund:'Grundpreis brutto (€/Jahr)',fuel:'Gasverbrauch (kWh/Jahr)',litres:'Heizölverbrauch (Liter/Jahr)',wohn:'Wohnfläche (m²)',baujahr:'Baujahr',specific:'Endenergie (kWh/m² pro Jahr)',area:'Bezugsfläche laut Ausweis (m²)'}
function pdfForm(lines){
 const kind=type.value,found=billFields(kind,lines)
 const keys={power:['kwh','preis','grund'],gas:['fuel'],oil:['litres'],cert:['wohn','baujahr','specific','area']}[kind]
 fields.innerHTML='<p>Nur geprüfte Jahreswerte übernehmen. Leere Felder bleiben unverändert. Rechnungszeitraum und Bruttopreise kontrollieren.</p>'+
 keys.map(k=>input(k,labels[k],found[k]?.value,found[k]?.source||'Nicht erkannt',rules[k]?.min,rules[k]?.max)).join('')+
 (kind==='oil'?input('density','Energie je Liter (kWh/l)',10,'Annahme prüfen. Liefermenge kann vom Jahresverbrauch abweichen.',1,20):'')+
 (kind!=='power'?input('eff','Nutzungsgrad der bisherigen Heizung (%)',85,'Schätzwert für die Umrechnung in Nutzwärme.',1,100):'')+
 (kind==='cert'?'<p>Endenergie nur bei passender Bezugsfläche und konventioneller Heizung umrechnen. Sonst Kennwert leer lassen.</p>':'')
 if(!Object.keys(found).length)status.textContent='Keine eindeutigen Werte erkannt. Bitte manuell ergänzen.'
}
file.onchange=async()=>{
 const selected=file.files[0]
 reset()
 if(!selected)return
 const token=version
 try{
  if(selected.size>20*1024*1024||!(isCSV()?/\.csv$/i:/\.pdf$/i).test(selected.name))throw Error('Dateityp prüfen. Maximal 20 MB.')
  if(type.value==='offer'){
   await window.invoiceReader.readFiles([selected])
   location.hash='angebote';return
  }
  status.textContent='Datei wird lokal gelesen …'
  if(isCSV()){
   const text=await selected.text()
   if(version!==token)return
   table=csvTable(text);csvForm()
  }else{
   const lines=await window.invoiceReader.pdfLines(selected)
   if(version!==token)return
   pdfForm(lines)
  }
  if(status.textContent.startsWith('Datei wird'))status.textContent=selected.name
  review.hidden=false;inspect()
 }catch(e){if(version===token)status.textContent=isCSV()?e.message:'PDF nicht lesbar. Bitte eine ungeschützte Text-PDF mit maximal 80 Seiten wählen.'}
}
function inspect(){
 preview.textContent=''
 try{
  if(isCSV()){
   const series=readMeter(table,{date:+field('date').value,time:+field('time').value,value:+field('column').value,unit:field('unit').value,end:field('end').value==='1'})
   series.grid=field('scope')?.value==='grid'
   const plan=field('plan')
   plan.disabled=!series.full||series.grid||!series.total
   if(plan.disabled)plan.checked=false
   series.plan=plan.checked
   if(type.value==='load'){
    $('#includedLoads').hidden=!series.plan
    series.pump=series.plan&&field('pump').checked
    series.car=series.plan&&field('car').checked
   }
   preview.textContent=summary(series)+(series.full?'':' · Teilzeitraum ohne Hochrechnung.')+(series.grid?' Nur Tarif- und Netzladevergleich, keine zusätzliche PV.':'')+
    (series.plan?(type.value==='load'?' Ersetzt das Haushaltsprofil und deaktiviert die Einzelgeräte-Eingabe. Bereits enthaltene Verbraucher oben markieren.':' Aktiviert die bestehende PV. Geplanten Zubau separat prüfen.'):' Nur im Rückblick.')
   if(type.value==='pv'){
    series.rating=number('rating')
    if(series.plan&&!series.rating)throw Error('Bitte PV-Leistung ergänzen.')
   }else if(series.plan&&(series.total<rules.kwh.min||series.total>rules.kwh.max))throw Error('Verbrauch außerhalb der Planungsgrenzen. Nur Rückblick auswählen.')
   return series
  }
  const values={}
  for(const key of ['kwh','preis','grund','wohn','baujahr'])if(field(key)?.value)values[key]=number(key)
  const kind=type.value
  if(kind==='oil'||kind==='gas'||(kind==='cert'&&field('specific').value)){
   const energy=kind==='gas'?number('fuel'):kind==='oil'?number('litres')*number('density'):number('specific')*number('area')
   const heat=Math.round(energy*number('eff')/100)
   if(!Number.isFinite(heat)||heat<rules.heat.min||heat>rules.heat.max)throw Error('Angaben prüfen. Nutzwärme muss zwischen 2.000 und 60.000 kWh/Jahr liegen.')
   values.heat=heat
   if(kind!=='cert')values.alt=kind==='gas'?'Gas':'Öl'
   preview.textContent='Geschätzte Nutzwärme · '+n0(heat)+' kWh/Jahr. Die Wärmepumpe wird nicht automatisch aktiviert.'
  }
  if(!Object.keys(values).length)throw Error('Bitte mindestens einen Planungswert angeben.')
  if(values.kwh)preview.textContent='Ersetzt das Haushaltsprofil. Bei PV den Gesamtverbrauch vor Eigenverbrauchsabzug prüfen. Separat simulierte Verbraucher vorher abziehen.'
  return values
 }catch(e){preview.textContent=e.message;return null}
}
review.oninput=e=>{
 if(e.target.id==='fileOK')return
 $('#fileOK').checked=false
 inspect()
}
function applyValues(values){
 if(values.kwh){
  if(load)load.plan=false
  $('#manualLoads').checked=false
 }
 for(const [key,value] of Object.entries(values)){setVal(key,value);markSource(key,"Import")}
 G("centPrice").value=+(nv("preis")*100).toFixed(6)
 displayLoads();refreshFunding();calc14a();save()
}
review.onsubmit=e=>{
 e.preventDefault()
 const data=inspect()
 if(!data||!$('#fileOK').checked)return
 if(type.value==='load'){
  if(data.plan){
   for(const [key,included] of [['hasHp',data.pump],['hasWb',data.car]])if(included){
    const toggle=$('#'+key)
    toggle.checked=false;toggle.onchange({target:toggle})
   }
   syncHems()
   applyValues({kwh:+data.total.toFixed(6)})
  }
  load=data
 }else if(type.value==='pv'){
  if(data.plan){
   $('#hasPv').checked=true;$('#hasPv').onchange({target:$('#hasPv')})
   applyValues({exPv:data.rating})
  }
  pv=data
 }else applyValues(data)
 reset();status.textContent='Übernommen. Bitte die übrigen Annahmen in der Detailplanung prüfen.'
 refresh()
}
function refresh(){
 active.replaceChildren()
 const names=[]
 for(const [name,data] of [['Verbrauch',load],['PV',pv]]){
  if(!data)continue
  if(name==='Verbrauch'&&($('#manualLoads').checked||Math.abs(nv('kwh')-data.total)>.00001))data.plan=false
  if(name==='PV'&&!$('#hasPv').checked)data.plan=false
  const p=document.createElement('p'),remove=document.createElement('button')
  p.textContent=name+' · '+summary(data)+(data.plan?' · Profil aktiv':' · Nur Rückblick')
  if(data.plan)names.push(name)
  remove.type='button';remove.className='btn';remove.textContent=name+'-Messreihe entfernen'
  remove.onclick=()=>{if(data===load)load=null;else pv=null;refresh();status.textContent='Messreihe entfernt. Bestätigte Planungswerte bleiben erhalten.'}
  active.append(p,remove)
 }
 $('#measurementHint').textContent=names.length?names.join(' und ')+' aus CSV · Zeitauflösung gemäß Planung. Viertelstunden im Rückblick.':''
 $('#saveMeasurements').hidden=!load&&!pv
 renderReplay()
}
// Keep full-resolution series out of ordinary form snapshots and guest drafts.
window.projectMeasurements={
 active(){return !!(load||pv)},
 capture(){
  const copy=s=>s?{...s,data:Array.from(s.data)}:null
  return load||pv?{load:copy(load),pv:copy(pv),fee}:null
 },
 restore(saved){
  const copy=s=>s?{...s,data:Float64Array.from(s.data)}:null
  load=copy(saved.load);pv=copy(saved.pv);fee=saved.fee
  refresh()
 },
 label(){return [load&&'Verbrauch',pv&&'PV'].filter(Boolean).join(' + ')}
}
window.clearMeasurements=()=>{
 load=pv=null;fee=0;reset();refresh()
}
window.useMeasurements=()=>{
 if(load?.plan&&!$('#manualLoads').checked&&Math.abs(nv('kwh')-load.total)<.00001){tot.measuredLoad=meterHours(load);tot.meterLoad=load.data}
 if(pv?.plan&&$('#hasPv').checked){pk=meterHours(pv).map(x=>x/pv.rating);tot.meterPV=pv.data.map(x=>x/pv.rating)}
}
function renderReplay(){
 const result=$('#replayResult')
 result.hidden=panel.hidden=!load
 panel.replaceChildren();result.replaceChildren()
 if(!load)return
 if(pv&&!load.grid&&(pv.start!==load.start||pv.data.length!==load.data.length)){
  panel.textContent=result.textContent='Die Zeiträume von Verbrauch und PV stimmen nicht überein. Bitte passend importieren oder eine Reihe entfernen.'
  return
 }
 const generation=load.grid?null:pv
 const opts={fixed:nv('preis'),base:nv('grund'),extra:nv('surcharge')/100,dynamicBase:nv('dynBase'),fit:nv('fit')/100,
  capacity:(nv('cap')+($('#hasBat').checked?nv('exBat'):0))*nv('dod')/100,power:nv('bP'),discharge:nv('dischargePower'),efficiency:nv('bEta')/100,fee}
 const results=replayMeter(load,generation,spot2025,opts)
 const names=['Festpreis ohne Speicher','Dynamisch ohne Speicher','Festpreis + Speicher','Dynamisch + Speicher','Dynamisch + Speicher + HEMS']
 const best=results.reduce((a,b)=>a.paid<=b.paid?a:b)
 const cash=v=>v.toLocaleString('de-DE',{style:'currency',currency:'EUR'})
 const delta=results[0].paid-results[4].paid
 const note=[load.plan?'Verbrauch':'',pv?.plan?'PV':''].filter(Boolean).join(' und ')
 const html=`<h2>Dein Stromkosten-Rückblick</h2><p>${note?note+' auch in der Detailplanung aktiv.':'Messwerte nur im Rückblick aktiv.'} Die Detailplanung enthält zusätzlich alle dort ausgewählten Anlagen.</p><p>${summary(load)} · ${generation?'Mit gemessener PV-Erzeugung':load.grid?'Nur Netzbezug, PV bleibt unberücksichtigt':'Ohne PV-Erzeugung'}</p>
 <p>Mit dynamischem Tarif, Speicher und HEMS hättest du im Modell <strong>${cash(results[4].paid)}</strong> bezahlt. Das sind ${cash(Math.abs(delta))} ${delta>=0?'weniger':'mehr'} als beim Festpreis ohne Speicher.</p>
 <div class="meterTable"><table><thead><tr><th>Variante</th><th>Netzbezug</th><th>Kosten</th><th>Ersparnis</th></tr></thead><tbody>
 ${results.map((r,i)=>`<tr class="${r===best?'best':''}"><td>${names[i]}</td><td>${hNum(r.grid)} kWh</td><td>${cash(r.paid)}</td><td>${cash(results[0].paid-r.paid)}</td></tr>`).join('')}</tbody></table></div>
 <p>Separater Rückblick nur mit importierten Reihen. DE-LU-Stundenpreise 2025 für je vier Messintervalle, 19 % MwSt. und ${hNum(opts.extra*100)} ct/kWh Aufschlag. Festpreis ${hNum(opts.fixed*100)} ct/kWh. Grundpreise anteilig aus ${hNum(opts.base)} € fest und ${hNum(opts.dynamicBase)} € dynamisch pro Jahr.</p>
 <p>Speicher anfangs leer · ${hNum(opts.capacity)} kWh nutzbar · ${opts.power} kW · ${hNum(opts.efficiency*100)} % Wirkungsgrad. ${generation?'Einspeisung zu '+hNum(opts.fit*100)+' ct/kWh. ':''}HEMS lädt für teurere Viertelstunden aus dem Netz mit bis zu 12 Stunden Vorschau und ${hNum(fee)} € Jahresgebühr. Keine Anschaffungskosten, §14a-Rabatte oder zusätzlichen Geräte. Modellvergleich, keine Abrechnung.</p>`
 panel.innerHTML=html+'<label>HEMS-Gebühr (€/Jahr)<input id="meterFee" type="number" min="0" max="10000" step="any" value="'+fee+'"></label><a href="#strom">Strompreis</a> · <a href="#speicher">Batterie</a> · <a href="#tarife">Tarif</a> · <a href="#ergebnis">Gesamtergebnis →</a>'
 result.innerHTML=html+'<a href="#datenimport">Messreihen und HEMS-Gebühr bearbeiten →</a>'
 $('#meterFee').onchange=e=>{if(e.target.value&&e.target.checkValidity()){fee=e.target.valueAsNumber;renderReplay()}else e.target.value=fee}
}
window.renderReplay=renderReplay
$('#form').addEventListener('change',()=>{if(load||pv)refresh()})
$('#strom').addEventListener('input',e=>{
 if(load?.plan&&['kwh','manualLoads'].includes(e.target.id||e.target.dataset.r))refresh()
})
window.addEventListener('hashchange',()=>{if(location.hash==='#datenimport')refresh()})
})()
