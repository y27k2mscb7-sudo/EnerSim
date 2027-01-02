;(()=>{
const form=$('#offerForm'),rows=$('#offerRows'),files=$('#offerFiles'),drop=$('#offerDrop')
const status=$('#offerStatus'),output=$('#offerResult')
let library,busy=false,serial=0
function loadScript(path){
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src=document.body.dataset.root+path;script.onload=resolve;script.onerror=reject;document.head.append(script)
 })
}
async function pdfLines(file){
 library??=loadScript('vendor/pdf.js').then(async()=>{
  if(location.protocol==='file:')await loadScript('vendor/pdf.worker.js')
  else pdfjsLib.GlobalWorkerOptions.workerSrc=new URL(document.body.dataset.root+'vendor/pdf.worker.js',document.baseURI).href
 })
 await library
 const task=pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useWorkerFetch:false,stopAtErrors:true})
 const lines=[]
 try{
  const doc=await task.promise
  if(doc.numPages>80)throw Error('pages')
  for(let n=1;n<=doc.numPages;n++){
   const page=await doc.getPage(n),text=await page.getTextContent()
   let line='',y=null
   function flush(){
    if(line.trim())lines.push({n,text:line.replace(/\s+/g,' ').trim().slice(0,800)})
    line=''
   }
   for(const item of text.items){
    if(!item.str){if(item.hasEOL)flush();continue}
    if(Math.abs(y-item.transform[5])>3)flush()
    y=item.transform[5];line+=' '+item.str
    if(item.hasEOL)flush()
   }
   flush();page.cleanup()
  }
  return lines
 }finally{await task.destroy()}
}
function amount(s){
 const raw=s.replace(/\s/g,'')
 return Number(raw.includes(',')?raw.replaceAll('.','').replace(',','.'):/^\d{1,3}(\.\d{3})+$/.test(raw)?raw.replaceAll('.',''):raw)
}
function extract(lines){
 const hits={},evidence=[],modules=[]
 function add(key,value,line,weight=1){
  if(!(value>0&&Number.isFinite(value)))return
  const list=hits[key]??=[]
  if(list.length<30)list.push({value,line,weight})
 }
 lines.forEach((line,i)=>{
  const t=line.text,prev=lines[i-1],next=lines[i+1]
  const categories=[['pv',/photovoltaik|pv-anlage|kwp/i],['storage',/batteriespeicher|stromspeicher|speicher/i],['wall',/wallbox|ladestation/i],['pump',/wärmepumpe/i]].filter(([,pattern])=>pattern.test(t))
  const linePrice=t.match(/(\d{1,3}(?:[. ]\d{3})+|\d+)(?:([,.]\d{2}))?\s*(?:€|EUR)\s*$/i)
  if(categories.length===1&&linePrice&&/brutto/i.test(t)&&!/netto|je |pro |anzahlung|rabatt|gesamtbetrag|endbetrag|förder|zuschuss/i.test(t))
   add(categories[0][0]+'Price',amount(linePrice[1]+(linePrice[2]||'')),line)
  if((!categories.length||/gesamtbetrag|endbetrag|angebotssumme|zu zahlen/i.test(t))&&/gesamt(?:preis|summe|betrag|kosten|endbetrag)?\b|brutto(?:summe|betrag|preis)?|end(?:preis|summe|betrag)|angebotssumme|zu zahlen|zahlbetrag/i.test(t)&&!/(netto(?!.*brutto)|monatlich|rate pro|abschlag|zwischensumme|ersparnis)/i.test(t)){
   const combined=t+(!/\d/.test(t)&&next?.n===line.n?' '+next.text:'')
   const money=[...combined.matchAll(/(?:\d{1,3}(?:[. ]\d{3})+|\d+)(?:[,.]\d{1,2})?(?!\d|\s*%)/g)]
   if(money.length&&/€|EUR|brutto|endpreis|angebotssumme|gesamtpreis|gesamtbetrag/i.test(combined))
    add('price',amount(money.at(-1)[0]),{...line,text:combined},/brutto|endpreis|endbetrag|zu zahlen/i.test(t)?3:1)
  }
  const panel=t.match(/(?:^|\s)(\d{1,3})\s*(?:x|×|Stück|Stk\.?|(?:PV[- ]?)?Module?)\s*[^€]{0,80}?\b(\d{3})\s*Wp\b/i)
  if(panel&&+panel[1]>0&&+panel[2]>=150)modules.push({line,watts:Number(panel[1])*Number(panel[2])})
  const context=categories.length?t:(prev?.n===line.n?prev.text+' ':'')+t
  for(const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*kW\s*([ph]?)\b/gi)){
   const v=amount(m[1]),unit=m[2].toLowerCase()
   if(unit==='p'&&v<=100)add('pv',v,line,/gesamt|anlage|generator/i.test(t)?2:1)
   if(unit==='h'&&v<=100&&/speicher|batterie|akku/i.test(context)&&!/verbrauch|ertrag|pro jahr|\/a\b/i.test(t))add('storage',v,line,/nutzbar|netto/i.test(t)?3:1)
   if(!unit&&v<=50&&/wallbox|ladestation|ladepunkt/i.test(context))add('wall',v,line)
   if(!unit&&v<=60&&/wärmepumpe|heizleistung/i.test(context)&&!/wallbox|wechselrichter/i.test(t))add('pump',v,line)
  }
 })
 if(!hits.pv&&modules.length===1){
  const {watts,line}=modules[0]
  if(watts<=100000)add('pv',watts/1000,{...line,text:line.text+' (aus Stückzahl berechnet)'})
 }
 const values={}
 for(const [key,list] of Object.entries(hits)){
  list.sort((a,b)=>b.weight-a.weight)
  const {value,line}=list[0]
  values[key]=value
  evidence.push('S. '+line.n+' · '+line.text.slice(0,145)+(list.some(x=>x.value!==value)?' · Mehrere Werte gefunden, bitte prüfen.':''))
 }
 return {values,evidence}
}
function invalidate(){
 output.hidden=true;output.replaceChildren()
 form.hidden=!rows.childElementCount
}
function addCard(name,lines=[],warning=''){
 const {values:v,evidence}=extract(lines)
 const card=document.createElement('article')
 const field=(key,label,max,def='',min=0)=>`<label>${label}<input name="${key}" required type="number" step="any" min="${min}" max="${max}" value="${v[key]??def}" placeholder="Bitte prüfen"></label>`
 card.innerHTML=`<div class="ofHead"><b>ANGEBOT ${++serial}</b><button type="button" class="btn">Entfernen</button></div>
 <label>Anbieter oder Bezeichnung<input required name="title" maxlength="90"></label>
 <div class="offerFields">
 ${field('price','Brutto inkl. Einbau (€)',2000000,'',.01)}
 ${field('grant','Gesicherte Zuschüsse (€)',2000000,0)}
 ${field('pv','PV (kWp)',100,0)}
 ${field('storage','Nutzbarer Speicher (kWh)',100,0)}
 ${field('pump','Wärmepumpe (kW Wärme)',60,0)}
 ${field('jaz','JAZ (nur im Modus Feste JAZ)',7,3.5,1)}
 ${field('wall','Wallbox (kW)',50,0)}
 ${field('fee','Weitere Kosten (€/Jahr)',100000,0)}
 </div>
 <small>${esc(warning||'Automatisch erkannte Werte sind Vorschläge. Nicht erkannte Komponenten stehen auf 0. Im Stundenmodell wird die JAZ berechnet.')}</small>
 ${evidence.length?'<details><summary>Fundstellen im PDF</summary><ul>'+evidence.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></details>':''}
 <details ${Object.keys(v).some(k=>k.endsWith('Price'))?'open':''}><summary>Einzelpreise inkl. Einbau prüfen</summary>
 <small>Optionale Bruttobeträge. Leere Felder teilen sich den Restpreis nach den Standardkosten. Bei einem Paketpreis alle Felder leer lassen. Die Aufteilung in Material und Einbau wird geschätzt.</small>
 <div class="offerFields">${[['pv','PV mit Wechselrichter'],['storage','Speicher'],['wall','Wallbox'],['pump','Wärmepumpe']].map(([key,title])=>'<label>'+title+' (€)<input type="number" step="0.01" min="0" max="2000000" name="'+key+'Price" placeholder="Automatisch" value="'+(v[key+'Price']??'')+'"></label>').join('')}</div></details>
 <label class="ofCheck"><input name="confirm" type="checkbox" required>Preis und enthaltene Komponenten geprüft</label>`
 card.querySelector('[name=title]').value=name.slice(0,90)
 card.insertAdjacentHTML('beforeend','<button type="button" class="btn ofTransfer">In Detailplanung übernehmen →</button>')
 card.querySelector('.ofTransfer').onclick=()=>{
  const common=[...form.querySelectorAll('input,select')].filter(el=>!rows.contains(el))
  if(![...common,...card.querySelectorAll('input')].every(el=>el.reportValidity()))return
  const o=readOffer(card)
  if(o)transfer(o)
 }
 card.querySelector('button').onclick=()=>{card.remove();status.textContent='';invalidate()}
 rows.append(card);invalidate()
}
async function readFiles(input){
 if(busy)return
 busy=true
 const batch=Array.from(input)
 const messages=[]
 files.disabled=$('#offerCompare').disabled=$('#offerManual').disabled=$('#offerClear').disabled=true
 invalidate()
 try{
  for(const file of batch){
   if(rows.childElementCount>=8){messages.push('Maximal acht Angebote.');break}
   if(!/\.pdf$/i.test(file.name)||file.size>20*1024*1024){messages.push(file.name+' übersprungen. Nur PDF bis 20 MB.');continue}
   status.textContent='Lese '+file.name+' …'
   const name=file.name.replace(/\.pdf$/i,'')||'Angebot '+(serial+1)
   try{
    const lines=await pdfLines(file)
    addCard(name,lines,lines.length?'':'Kein lesbarer Text. Bei Scans bitte die Werte manuell eintragen.')
   }catch(error){
    addCard(name,[],error?.name==='PasswordException'?'Geschütztes PDF. Bitte Werte manuell eintragen.':error?.message==='pages'?'Über 80 Seiten. Bitte Werte manuell eintragen.':'PDF nicht lesbar. Bitte Werte manuell eintragen.')
   }
  }
 }finally{
  files.value='';busy=false
  files.disabled=$('#offerCompare').disabled=$('#offerManual').disabled=$('#offerClear').disabled=false
  status.textContent=messages.join(' ')+' '+rows.childElementCount+' Angebote erfasst. Bitte alle Werte prüfen.'
 }
}
window.invoiceReader={pdfLines,readFiles}
files.onchange=()=>readFiles(files.files)
drop.ondragover=e=>{e.preventDefault();drop.classList.add('drag')}
drop.ondragleave=()=>drop.classList.remove('drag')
drop.ondrop=e=>{e.preventDefault();drop.classList.remove('drag');readFiles(e.dataTransfer.files)}
$('#offerManual').onclick=()=>{
 if(rows.childElementCount>=8){status.textContent='Maximal acht Angebote.';return}
 addCard('Angebot '+(serial+1),[],'Bitte die Angaben aus dem Angebot übertragen.')
}
$('#offerClear').onclick=()=>{rows.replaceChildren();serial=0;status.textContent='';invalidate()}
form.oninput=e=>{
 const card=e.target.closest('article')
 if(card&&e.target.name!=='confirm')card.querySelector('[name=confirm]').checked=false
 status.textContent='';invalidate()
}
form.addEventListener('invalid',e=>{const box=e.target.closest('details');if(box)box.open=true},true)
let place={lat:blankProject.lat,lng:blankProject.lng}
$('#ofDir').innerHTML=$('#rd1').innerHTML
$('#ofPlace').textContent='Beispielstandort Mitteldeutschland. Die Übernahme nutzt Standort, erste Dachfläche, Verbrauch, Strompreis, Einspeisung, Wärme und Mobilität des aktuellen Entwurfs.'
$('#ofCopy').onclick=()=>{
 if(!currentArea()){status.textContent='Bitte in der Detailplanung einen Standort in Deutschland wählen.';return}
 place={lat:nv('lat'),lng:nv('lng')}
 for(const [target,key] of Object.entries({Load:'kwh',Roof:'ru1',Fit:'fit',Tilt:'rn1',Dir:'rd1',Heat:'heat',HeatRate:'oldHeatRate',Km:'km',CarRate:'oldCarRate',Maint:'wart',Rise:'steig',Model:'heatModel'}))$('#of'+target).value=$('#'+key).value
 $('#ofPrice').value=(nv('preis')*100).toFixed(2)
 $('#ofPlace').textContent=currentArea().name+' · Standort und Eingaben der ersten Dachfläche übernommen.'
 invalidate()
}
function readOffer(card){
 const o={title:card.querySelector('[name=title]').value.trim()||'Angebot'}
 for(const field of card.querySelectorAll('input[type=number]'))o[field.name]=field.valueAsNumber
 if(o.grant>o.price||!(o.pv||o.pump||o.wall)||o.storage&&!o.pv){
  status.textContent=o.title+' · Bitte Preis und Zuschüsse prüfen. Speicher werden hier nur mit neuer PV verglichen.'
  status.scrollIntoView({block:'center'});return
 }
 try{allocateOffer(o,blankProject)}catch(error){
  status.textContent=o.title+' · '+error.message
  status.scrollIntoView({block:'center'});return
 }
 return o
}
function allocateOffer(o,defaults){
 const parts=[['pv','cPv','installPV'],['storage','cBat','installBat'],['wall','priceWall','installWall'],['pump','pricePump','installPump']]
 const result={offerOrigin:'package',localAuto:false,fundMode:'Ohne Zuschuss'}
 const total=Math.round(o.price*100)
 let remaining=total
 const active=[]
 for(const [index,[key,material,install]] of parts.entries()){
  const quoted=o[key+'Price']
  if(!o[key]){
   if(quoted>0)throw Error('Einzelpreis ohne passende Komponente. Bitte die Einzelpreise prüfen.')
   continue
  }
  const units=index<2?o[key]:1
  const unitCost=Number(defaults[material])+Number(defaults[install])
  const cents=Number.isFinite(quoted)?Math.round(quoted*100):null
  if(cents!==null)remaining-=cents
  active.push({index,material,install,units,cents,weight:units*unitCost,share:defaults[material]/unitCost})
 }
 const missing=active.filter(p=>p.cents===null)
 if(remaining<0||(!missing.length&&remaining!==0))throw Error('Einzelpreise und Gesamtpreis passen nicht zusammen. Bitte korrigieren oder für die automatische Aufteilung Felder leeren.')
 let weight=missing.reduce((sum,p)=>sum+p.weight,0)
 for(const p of missing){
  p.cents=p===missing.at(-1)?remaining:Math.round(remaining*p.weight/weight)
  remaining-=p.cents;weight-=p.weight
 }
 let grant=Math.round(o.grant*100),left=total
 for(const p of active){
  const material=Math.round(p.cents*p.share)
  result[p.material]=Number((material/100/p.units).toFixed(6))
  result[p.install]=Number(((p.cents-material)/100/p.units).toFixed(6))
  const subsidy=left?Math.round(grant*p.cents/left):0
  result['grant'+p.index]=subsidy/100
  if(p.index===3&&subsidy)result.fundMode='Eigener Betrag'
  grant-=subsidy;left-=p.cents
 }
 return result
}
function transfer(o){
 let prices
 try{prices=allocateOffer(o,blankProject)}catch(error){
  status.textContent=error.message;status.scrollIntoView({block:'center'});return
 }
 if(o.pv/.21>nv('ofRoof')+.001&&!confirm('Für diese PV-Leistung reicht die angegebene Dachfläche im Modell nicht aus. Trotzdem zur Prüfung übernehmen?'))return
 const previous=captureInputs(),name=$('#vName').value
 const next={...offerInputs(o),...prices}
 restoreInputs(next);save()
 $('#vName').value=''
 $('#draftMessage').textContent=o.title+' · '+hMoney(o.price)+' inkl. Einbau übernommen. Fehlende Einzelpreise, Material- und Montageanteile sowie die Förderverteilung sind geschätzt. Prüfe Standort und Preise unter Wirtschaft.'+(o.pump?' Elektrische Leistungsaufnahme bitte separat prüfen.':'')
 $('#quickNotice').hidden=false
 $('#quickUndo').onclick=()=>{
  restoreInputs(previous);save();$('#vName').value=name
  $('#quickNotice').hidden=true
  location.hash='angebote'
 }
 location.hash='wirt'
}
function offerInputs(o){
 const roof=nv('ofRoof')
 return {...blankProject,...place,kwh:nv('ofLoad'),ru1:roof,rf1:Math.max(roof,10),maxkwp:Math.min(50,Math.ceil(roof*.21)),
  rd1:$('#ofDir').value,rn1:nv('ofTilt'),preis:nv('ofPrice')/100,fit:nv('ofFit'),heat:nv('ofHeat'),km:nv('ofKm'),
  oldHeatRate:nv('ofHeatRate'),oldCarRate:nv('ofCarRate'),wart:nv('ofMaint'),offerFee:o.fee,
  life:20,steig:nv('ofRise'),heatModel:$('#ofModel').value,jaz:o.jaz,hasHp:!!o.pump,hpThermal:o.pump,hasWb:!!o.wall,wbP:o.wall||blankProject.wbP,cap:o.storage,kwp:o.pv}
}
function evaluate(o){
 const values=offerInputs(o)
 const {heat,ru1:roof}=values
 const maintenance=values.wart/100,heatRate=values.oldHeatRate/100,carRate=values.oldCarRate/100
 return simulatePreview(values,({cost})=>{
  const sys={kwp:o.pv,cap:o.storage,wp:!!o.pump,ev:!!o.wall}
  const before=sim({kwp:0,cap:0,wp:false,ev:false}),after=sim(sys)
  const avoided=(o.pump?heat*heatRate:0)+(o.wall?tot.ev*carRate:0)
  const gain=cost(before)+avoided-cost(after)-o.price*maintenance-o.fee
  const investment=o.price-o.grant
  const powerDiff=cost(before)-cost(after)+(before.paid-after.paid)*values.fit/100
  const {balance:profit,pay}=investmentFlow(gain,powerDiff,values.steig/100,20,investment)
  const limit=priceLimit(o.price,profit,maintenance,20)
  const warnings=[],area=o.pv/.21
  if(area>roof+.001)warnings.push('Dachfläche reicht im Modell nicht aus. Modulbelegung prüfen.')
  if(o.storage){
   const noBattery=sim({...sys,cap:0})
   const value=cost(noBattery)-cost(after)
   warnings.push('Speicher spart gegenüber derselben Anlage ohne Speicher rund '+eur(value)+' pro Jahr.')
   const storageLimit=priceLimit(0,investmentFlow(value,value+(noBattery.paid-after.paid)*values.fit/100,values.steig/100,20,0).balance,maintenance,20)
   warnings.push('Preisgrenze für den Speicher bei gleichem Zuschuss und gleichen Gebühren '+hMoney(Math.max(0,storageLimit))+'.')
   if(o.storagePrice>storageLimit)warnings.push('Speicher günstiger anbieten lassen.')
   if(o.storage>o.pv*1.5)warnings.push('Großer Speicher im Verhältnis zur PV. Kleinere Variante anbieten lassen.')
  }

  if(o.pump)warnings.push('Heizleistung mit der Gebäudeheizlast abgleichen. '+(values.heatModel==='Feste JAZ'?'JAZ '+hNum(o.jaz):'Stundenmodell mit Standardkennlinie')+' · '+n0(tot.wp)+' kWh Strom/Jahr.')
  if(o.wall&&tot.trip.need>tot.ev+.01)warnings.push('Externes Laden erforderlich. Zusätzliche Kosten prüfen.')
  if(limit>=o.grant&&o.price>limit)warnings.push('Bei unverändertem Leistungsumfang mindestens '+hMoney(Math.ceil(o.price-limit))+' Preisnachlass verhandeln.')
  return {...o,investment,gain,profit,limit,area,warnings,valid:area<=roof+.001&&(!o.wall||o.wall>=3.7),
   pay:pay===null?'Über 20 J.':pay===0?'Sofort':hNum(Math.ceil(pay*10)/10)+' J.',aut:hNum(100*after.self/(after.L||1))+' %',grid:n0(after.grid)+' kWh'}
 })
}
function showComparison(results){
 results.sort((a,b)=>Number(b.valid)-Number(a.valid)||b.profit-a.profit||a.investment-b.investment)
 const [top,second]=results
 const best=top.valid&&top.profit>0
 const tied=best&&second?.valid&&Math.abs(top.profit-second.profit)<.01
 const title=!top.valid?'Dimensionierung überarbeiten':!best?'Kein positiver Überschuss in 20 Jahren':tied?'Gleichstand beim Überschuss':(results.length===1?'Einzelprüfung · ':'Empfehlung · ')+top.title
 const reason=!top.valid?'Kein Angebot erfüllt die Modellgrenzen für Dachfläche und Ladeleistung.':!best?'Lass Preis und Anlagengröße anpassen. Im Modell deckt keine passende Variante ihre Kosten.':
  'Nach Investition und laufenden Kosten bleiben im Modell '+hMoney(top.profit)+' über 20 Jahre.'+(second?.valid&&!tied?' Der Vorsprung vor '+second.title+' beträgt '+hMoney(top.profit-second.profit)+'.':'')
 const metrics=[
  ['Bruttopreis',o=>hMoney(o.price)],['Preisgrenze inkl. Einbau',o=>o.valid?limitText(o.limit,o.grant):'Modellgrenze prüfen'],['Eigenanteil',o=>hMoney(o.investment)],['PV / Speicher',o=>hNum(o.pv)+' kWp / '+hNum(o.storage)+' kWh'],
  ['Dachbedarf',o=>hNum(o.area)+' m²'],['Wärmepumpe',o=>o.pump?hNum(o.pump)+' kW':'–'],['Wallbox',o=>o.wall?hNum(o.wall)+' kW':'–'],
  ['Netzbezug/Jahr',o=>o.grid],['Autarkie Strom',o=>o.aut],['Ersparnis im 1. Jahr',o=>hMoney(o.gain)],['Amortisation',o=>o.pay],
  ['Saldo 20 Jahre',o=>hMoney(o.profit)],['Modellgrenzen',o=>o.valid?'Eingehalten':'Prüfen']]
 output.innerHTML=`<div class="eyebrow">ANGEBOTSPRÜFUNG · ${results.length} ${results.length===1?'ANGEBOT':'ANGEBOTE'}</div>
 <h3>${esc(title)}</h3><p>${esc(reason)}</p>
 <p>20 Jahre · ${hNum(nv('ofPrice'))} ct/kWh Bezug · ${hNum(nv('ofRise'))} % Preissteigerung pro Jahr · ${hNum(nv('ofFit'))} ct/kWh Einspeisung · ${hNum(nv('ofMaint'))} % Wartung · ${esc($('#ofModel').value)}</p>
 <p>Die Preisgrenze ist der Bruttopreis, bei dem der Saldo null beträgt. Der Zuschuss bleibt fest, die Wartung ändert sich mit dem Preis. <a href="${document.body.dataset.root}methodik/#referenzen">Rechenbeispiele ansehen →</a></p>
 <div class="hemTable" tabindex="0"><table><thead><tr><th>Vergleich</th>${results.map(o=>'<th style="white-space:normal;min-width:145px">'+esc(o.title)+'</th>').join('')}</tr></thead>
 <tbody>${metrics.map(([label,fn])=>'<tr><th scope="row">'+label+'</th>'+results.map(o=>'<td class="'+(best&&o.valid&&Math.abs(o.profit-top.profit)<.01?'ofBest':'')+'">'+fn(o)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>
 ${results.map((o,i)=>'<p><strong>'+esc(o.title)+'</strong> · '+(o.price===Math.min(...results.map(x=>x.price))?'Niedrigster Kaufpreis. ':'')+o.warnings.join(' ')+(o.wall&&o.wall<3.7?' Unter 3,7 kW außerhalb des Modells.':'')+'</p><button type="button" class="btn ofTransfer" data-offer="'+i+'">'+esc(o.title)+' in Detailplanung übernehmen →</button>').join('')}
 <p>Verglichen wird der Überschuss gegenüber dem bisherigen Haushalt. Bei Heizungswechsel und Laden zu Hause zählt auch der vermiedene Aufwand. Unterschiedliche Leistungen, Garantien und Ausführungsqualität bitte gesondert vergleichen.</p>
 <details><summary>Rechenweg und Grenzen</summary><p>35.040 Viertelstunden auf Basis der Stundenprofile 2025, 21 % Modulwirkungsgrad, eine Dachfläche, nur der Strombezug verteuert sich mit dem gewählten Satz und 20 Jahre ohne Abzinsung, Alterung oder Ersatzkäufe. Speicherleistung und Wirkungsgrad entsprechen der Standardplanung. Für E-Autos gelten 7–18 Uhr Abwesenheit und ein flexibles Ladefenster. Berechnet werden nur eingetragene Zuschüsse. Kein zusätzlicher HEMS- oder §14a-Bonus. Die Empfehlung ist eine Modellschätzung für Neuanlagen, keine technische Freigabe.</p></details>`
 for(const button of output.querySelectorAll('[data-offer]'))button.onclick=()=>transfer(results[Number(button.dataset.offer)])
 output.hidden=false;output.focus({preventScroll:true});output.scrollIntoView({block:'start'})
}
form.onsubmit=e=>{
 e.preventDefault()
 if(busy||!rows.childElementCount)return
 const offers=[]
 for(const card of rows.children){
  const o=readOffer(card)
  if(!o)return
  offers.push(o)
 }
 try{showComparison(offers.map(evaluate))}
 catch(error){console.error(error);status.textContent='Berechnung fehlgeschlagen. Bitte die Eingaben prüfen.';status.scrollIntoView()}
}
})()
