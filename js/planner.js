let preparedVariants
function takePrepared(){
 const batch=preparedVariants
 preparedVariants=null
 if(batch&&!window.projectMeasurements?.active()&&batch.key===JSON.stringify(captureInputs()))return batch.values
}
let previewTimer,previewToken=0,previewWorker,profileKey=''
function queuePreview(){
 if(!readyForPlanning){
  G('previewStats').textContent='Nach deiner ersten Eingabe erscheint hier die Betriebsvorschau.'
  return
 }
 const token=++previewToken
 clearTimeout(previewTimer)
 previewTimer=setTimeout(()=>{
  if(!document.body.classList.contains('planning')||G('form').hidden||demoScene)return
  if(!checkRoof()||G('form').querySelector('.bad')){
   G('previewStats').textContent='Bitte markierte Angaben prüfen.'
   return
  }
  const inputs=captureInputs()
  // Cache only profiles. Price, grants, size and budget can change independently.
  const key=JSON.stringify(Object.entries(inputs).filter(([id])=>/^(timeStep|shade|moduleTemp|inverter|weatherYear|lat|lng|wohn|rf\d|ru\d|rd\d|rn\d|kwh|manualLoads|annual_|heat|has|hp|jaz|zustand|emitter|vl|spread|hot|cop|tank|comfort|mass|frost|nev|km|evc|departure|arrival|weekPlan|wbP|chargeChoice|t1|t2|exPv)/.test(id)))
  if(profileKey!==key||window.projectMeasurements?.active?.()){build();profileKey=key}
  gridRates=tariffWindows()||new Float64Array(H)
  const base={kwp:inputs.hasPv?nv('exPv'):0,cap:inputs.hasBat?nv('exBat'):0,wp:inputs.hasHp&&inputs.hpStat==='Vorhanden',ev:inputs.hasWb&&inputs.wallStatus==='Vorhanden'}
  if(newConstruction()){base.wp=inputs.hasHp;base.ev=inputs.hasWb}
  const system={kwp:base.kwp+nv('kwp'),cap:base.cap+nv('cap'),wp:inputs.hasHp,ev:inputs.hasWb}
  const sizes=[0,5,8,10,15]
  const systems=[base,system,...sizes.map(c=>({...system,cap:base.cap+c}))]
  const precompute=step>=9&&!window.projectMeasurements?.active()&&window.Worker&&location.protocol!=='file:'
  if(precompute)investmentAdvice({cost:()=>0,collect:systems},true)
  const display=rows=>{
   if(token!==previewToken||G('form').hidden)return
   if(precompute)preparedVariants={key:JSON.stringify(inputs),values:new Map(rows.map((q,i)=>[variantKey(systems[i]),q]))}
   const [old,r,...stores]=rows.slice(0,7)
   const cost=q=>(inputs.dyn?q.spot+q.grid*nv('surcharge')/100+nv('dynBase'):q.grid*nv('preis')+nv('grund'))-q.paid*nv('fit')/100
   const extra=(system.wp&&!base.wp?nv('heat')*nv('oldHeatRate')/100:0)+(system.ev&&!base.ev?tot.ev*nv('oldCarRate')/100:0)
   G('previewStats').innerHTML='<b>'+eur(cost(old)-cost(r)+extra)+'/Jahr</b> · '+hNum(100*r.self/(r.L||1))+' % Autarkie<p class="hint">Betriebsvorschau vor Wartung, § 14a und HEMS. Genaue Bilanz im Ergebnis.</p>'
   G('cellCompare').innerHTML='<h3>Speicher im Vergleich</h3><div class="tableWrap"><table class="tb"><tr><th>Zubau</th><th>Autarkie</th><th>Vorteil/Jahr</th><th>Kauf inkl. Einbau</th></tr>'+stores.map((q,i)=>'<tr><td>'+sizes[i]+' kWh</td><td>'+hNum(q.self*100/(q.L||1))+' %</td><td>'+eur(cost(stores[0])-cost(q))+'</td><td>'+eur(sizes[i]*(nv('cBat')+nv('installBat')))+'</td></tr>').join('')+'</table></div><p class="hint">Vor Zuschüssen, Wartung, § 14a und HEMS. Von 8 auf 10 kWh ändern sich die jährlichen Einsparungen um '+eur(cost(stores[2])-cost(stores[3]))+'.</p>'
   G('heatOut').textContent='Strombedarf · '+n0(tot.wp)+' kWh im Jahr'
   G('curveGuide').replaceChildren()
   if(tot.thermal){
    const t=tot.thermal,auto=heatYear({...t.p,hpThermal:0}),cool=heatYear({...t.p,vl:Math.max(25,t.p.vl-5)})
    const pts=t.curve.slice().sort((a,b)=>a.bin-b.bin)
    G('curveGuide').innerHTML='<p>Auslegung '+hNum(auto.rating)+' kW · JAZ '+hNum(t.jaz)+(t.rating>1.3*auto.rating?' · Hohe Leistung, Angebot prüfen':'')+'</p><svg viewBox="0 0 310 85" role="img" aria-label="Vorlauftemperatur bei steigender Außentemperatur"><polyline fill="none" stroke="var(--g)" stroke-width="3" points="'+pts.map((p,i)=>(10+i*280/Math.max(1,pts.length-1))+','+(80-p.flow/p.hours)).join(' ')+'"/></svg><p class="hint">Heizkurve von '+pts[0]?.bin+' bis '+pts.at(-1)?.bin+' °C außen. Bei '+cool.p.vl+' °C Vorlauf statt '+t.p.vl+' °C ca. '+n0(t.electric-cool.electric)+' kWh weniger im Jahr. Wärmeabgabe prüfen.</p>'
   }
   renderTariffs(r)
  }
  const fallback=()=>display(systems.map(sys=>sim(sys)))
  if(!window.Worker||location.protocol==='file:')return fallback()
  previewWorker?.terminate()
  try{previewWorker=new Worker(document.body.dataset.root+'js/preview-worker.js?v=phase2')}catch{return fallback()}
  previewWorker.onmessage=e=>display(e.data)
  previewWorker.onerror=()=>{if(token===previewToken)fallback()}
  previewWorker.postMessage({systems,inputs,intervals:tot.intervals,pk,wp,ev,spot2025,gridRates,load:Float64Array.from({length:H},(_,i)=>householdAt(i))})
 },370)
}
function renderTariffs(r){
 const open=G('rateGuide').querySelector('details')?.open
 const fixed=r.grid*nv('preis')+nv('grund'),dynamic=r.spot+r.grid*nv('surcharge')/100+nv('dynBase')
 const valid=G14.has&&!missingSheet()&&tariffWindows()
 const relief=valid?nv('pausch')+r.network-nv('meterExtra'):0
 const rows=[['Festpreis',fixed],['Dynamisch',dynamic]]
 if(valid)rows.push(['Fest + Modul 1 und 3',fixed-relief],['Dynamisch + Modul 1 und 3',dynamic-relief])
 G('rateGuide').innerHTML='<details><summary>Bezugsvergleich 2025 · ohne Lastverschiebung</summary>'+rows.map(([name,value])=>'<p>'+name+' · '+eur(value)+' ('+eur(value-fixed)+' ggü. Festpreis)</p>').join('')+'<p class="hint">Bei Modul 3 Messsystem und Voraussetzungen prüfen. Ohne Preisblatt gelten Beispielwerte.</p></details>'
 if(open)G('rateGuide').querySelector('details').open=true
}
function setupResults(){
 if(demoScene)return
 addGuide(G('hReset'),guideButton('fullHouse','Vollbild'),'afterend')
 addGuide(G('annualGain'),'<a class="btn" href="#standort" id="editProject">Eingaben bearbeiten</a>','afterend')
 G('fullHouse').onclick=async()=>{
  const house=G('house3')
  if(document.fullscreenElement)return document.exitFullscreen()
  if(house.requestFullscreen&&!house.classList.contains('overlayHouse')){
   try{await house.requestFullscreen();return}catch{}
  }
  house.classList.toggle('overlayHouse')
  G('fullHouse').textContent=house.classList.contains('overlayHouse')?'Schließen':'Vollbild'
 }
 document.addEventListener('fullscreenchange',()=>G('fullHouse').textContent=document.fullscreenElement?'Schließen':'Vollbild')
 const views=fold('Ansichten und Etagen',G('hRoof').parentElement,G('floors'),G('floorNote'),G('carSetup'))
 G('house3').querySelector('.hTitle').after(views)
 G('house3').querySelector('.hTitle').append(G('fullHouse'))
 fold('Wetter und Bedienung',G('weatherTools'),G('weatherSource'),G('weatherSource').nextElementSibling)
 fold('Diagramm · Ladestand, Leistung und Preise',G('chargeDay'))
 addGuide(G('annualGain'),'<div id="briefResult" class="kpis"></div>','afterend')
 addGuide(G('projectResult'),'<div id="personalReview" class="card cc"></div>','beforebegin')
 const groups={bidiResult:'E-Mobilität und Rückspeisung',replayResult:'Messdaten',thermalResult:'Heizung und Gebäude',hemResult:'Energiemanagement',solarReport:'Photovoltaik und Einspeisung',comparison:'Stromtarife',kpis:'Energie und Verbrauch',r14:'Netzentgelte',cM:'Monatsbilanz',cD:'Tagesverlauf',cV:'Varianten A bis F',cO:'PV und Speicher ohne Budgetgrenze'}
 for(const [id,title] of Object.entries(groups)){
  const node=G(id)
  const group=fold(title,node.parentElement===G('res')?node:node.parentElement)
  group.dataset.panel=id
  group.addEventListener('toggle',()=>{if(group.open)window.dispatchEvent(new Event('resize'))})
 }
}
function showInsights(s){
 if(demoScene)return
 profileKey=''
 compactResults()
 const b=s.budget,r=s.hems?.focus?.r||s.r,w=s.advice.winner
 const card=(label,value)=>'<div class="kpi"><div class="l">'+label+'</div><strong>'+value+'</strong></div>'
 G('briefResult').innerHTML=card(b.gain<0?'Mehrkosten pro Monat im 1. Jahr':'Ersparnis pro Monat im 1. Jahr',hMoney(Math.abs(b.gain)/12))+card('Autarkie',hNum(100*r.self/(r.L||1))+' %')+card('Eigenverbrauch',hNum(100*r.self/(r.pv||1))+' %')+card('Amortisation',b.term)+card('Saldo nach '+s.life+' Jahren',eur(b.balance))
 G('briefResult').insertAdjacentHTML('beforeend','<div class="kpi" style="grid-column:1/-1"><strong>'+b.decision+'</strong><p>'+b.ceiling+'. Bei festen Zuschüssen, gleicher Ausstattung und unveränderten Gebühren.</p></div>')
 if(w){
  addGuide(G('applyAdvice'),'<p>Deine Planung · '+hMoney(b.gain)+'/Jahr<br>Empfehlung · '+hMoney(w.gain)+'/Jahr<br>Differenz · '+hMoney(w.gain-b.gain)+'/Jahr</p>','beforebegin')
  addGuide(G('applyAdvice'),guideButton('saveAlternative','Planung als Projekt sichern'),'afterend')
  G('saveAlternative').onclick=()=>{G('vName').value='';document.querySelector('.planActions .vaultOpen').click()}
 }
 const metrics={bidiResult:'V2H / V2G',thermalResult:n0(tot.wp)+' kWh Strom',hemResult:s.hems?.focus?.priced?eur(s.hems.focus.net)+'/Jahr':'Ohne Kostenvergleich',solarReport:n0(r.pv)+' kWh',comparison:eur(s.cb)+'/Jahr',kpis:n0(r.L)+' kWh',r14:eur(s.g14)+'/Jahr',cM:'12 Monate',cD:'24 Stunden',cO:hNum(s.eco.k)+' kWp',cV:'6 Varianten'}
 for(const d of $$('#res [data-panel]')){
  const id=d.dataset.panel
  d.hidden=G(id).hidden
  const head=d.querySelector('summary')
  head.dataset.name??=head.textContent
  head.textContent=head.dataset.name+' · '+(metrics[id]||'Import')
 }
 const opts=G14.opts.filter((_,i)=>G14.has&&!missingSheet()&&(i===0||i===1&&G('separateMeter').checked||i===2&&G('smartMeter').checked&&tariffWindows())).sort((a,b)=>b.v-a.v)
 const best=opts[0]
 const data=sourceMap()
 const labels={kwh:'Haushalt',preis:'Preis',kwp:'PV',cap:'Speicher',heat:'Wärmebedarf',km:'Fahrleistung',cPv:'PV-Kosten',cBat:'Speicherkosten',pricePump:'Heizung',priceWall:'Wallbox'}
 G('personalReview').innerHTML='<h3>Deine Entscheidung</h3><p>'+(!best||best.v<=0?'Kein positiver Modulvorteil mit bestätigten Zählern ermittelt.':best.l+' · höchster modellierter Vorteil '+eur(best.v)+' pro Jahr. Voraussetzungen und Messkosten prüfen.')+'</p>'+loanInfo(b.totals.net,b.gain)+'<details><summary>Herkunft der Eingaben</summary>'+Object.entries(labels).map(([id,label])=>'<p>'+label+' · '+esc(data[id]||(G('offerOrigin').value&&['kwp','cap','cPv','cBat','priceWall','pricePump'].includes(id)?'Angebotsplanung':String(blankProject[id])===G(id).value?'Standardwert':'Übernommen oder angepasst'))+'</p>').join('')+'</details><details><summary>Wie robust ist die Investition?</summary><div id="sensitivity"></div></details>'
 if(best&&best.v>0&&G14.opts.indexOf(best)+1!==G('m14').selectedIndex){
  addGuide(G('personalReview').querySelector('p'),guideButton('applyModule',best.l+' als Szenario berechnen'),'afterend')
  G('applyModule').onclick=()=>{
   G('scope_netz').value=G('scope_tarife').value='1'
   changeValue('m14',G('m14').options[G14.opts.indexOf(best)+1].value)
   save();showEnerSim()
  }
 }
 G('sensitivity').parentElement.ontoggle=e=>{if(e.target.open)showSensitivity(s)}
}
function sensitivityRows(s){
 const b=s.budget,life=s.life,price=nv('preis'),fit=nv('fit')/100
 const sys={kwp:s.kwp,cap:s.cap,wp:s.hp,ev:s.wb}
 const cost=q=>(G('dyn').checked?q.spot+q.grid*nv('surcharge')/100:q.grid*price)-q.paid*fit-(G('variable').checked&&G14.has?q.network:0)
 const base=cost(s.r)
 const difference=o=>base-cost(sim({...sys,...o}))
 const lowSolar=difference({kwp:s.kwp*.9})
 const old=wp
 let cold=0
 try{wp=old.map(v=>v*1.1);cold=difference({})}finally{wp=old}
 const year=nv('replaceYear'),loss=nv('degrade')/100
 let ageing=0
 for(let y=1;y<=life;y++){
  if(y===year)ageing-=nv('replaceCost')
  if(loss)ageing+=difference({cap:s.cap*(1-loss)**(y-1-(year&&y>=year?year-1:0))})
 }
 const rows=[['Grundrechnung',0],['Investition +10 %',-b.compare.gross*.1],['Ohne Zuschüsse',-(b.compare.gross-b.compare.net)],['Strombezugspreise −10 %',-b.powerDiff*.1*life],['PV-Leistung −10 %',lowSolar*life],['Heizstrom +10 %',cold*life],['Speicheralterung und Ersatz',ageing]]
 return rows.map(([l,v])=>[l,b.balance+v])
}
function showSensitivity(s){
 const rows=sensitivityRows(s)
 G('sensitivity').innerHTML='<p class="hint">Einzelne Näherungen zum Saldo nach '+s.life+' Jahren. Änderungen des ersten Jahres konstant fortgeschrieben. Förderung, Steuerstrategie und Wartung bleiben sonst gleich. Alterung und Ersatz unter Speicher einstellen.</p>'+rows.map(([l,v])=>'<p>'+l+' · '+eur(v)+'</p>').join('')
}
restoreGuide()
firstStepGuard()
setupResults()
function rateMap(){
 const cells=Array.from({length:12},()=>Array.from({length:24},()=>[0,0]))
 const starts=[0]
 for(const days of DIM)starts.push(starts.at(-1)+days*24)
 let low=0,high=0,negative=0
 spot2025.forEach((v,i)=>{
  if(v<spot2025[low])low=i
  if(v>spot2025[high])high=i
  if(v<0)negative++
  const month=starts.findIndex(end=>i<end)-1
  const cell=cells[month][civilHour[i]]
  cell[0]+=v/10;cell[1]++
 })
 const stamp=i=>new Date(Date.UTC(2024,11,31,23+i)).toLocaleString('de-DE',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' · '+hNum(spot2025[i]/10)+' ct/kWh'
 const graph=cells.map((row,m)=>'<div class="heatRow">'+MS[m]+row.map(([sum,n],h)=>{
  const price=sum/n,label=MS[m]+' · '+h+' Uhr · '+hNum(price)+' ct/kWh'
  return '<button style="background:hsl('+Math.max(0,Math.min(170,160-price*8))+' 65% 54%)" type="button" aria-label="'+label+'" title="'+label+'"></button>'
 }).join('')+'</div>').join('')
 G('rateGrid').innerHTML='<p class="hint">Börsenpreis DE-LU netto · stündliche Monatsmittel von 0 bis 23 Uhr. Grün günstig, rot teuer. Feld für Wert antippen.</p><div class="tableWrap">'+graph+'</div><output id="hourValue"></output><p>Minimum '+stamp(low)+'<br>Maximum '+stamp(high)+'<br>'+negative+' negative Stunden 2025</p>'
 G('rateGrid').onclick=e=>{if(e.target.title)G('hourValue').textContent=e.target.title}
}
function compactResults(){
 const project=G('projectResult'),table=project.querySelector('.hemTable')
 const notes=[table,table.nextElementSibling,table.nextElementSibling.nextElementSibling]
 fold('Material, Einbau und Förderungen',...notes)
 const costs=project.querySelector('.costRows')
 fold('Betriebskosten im Detail',costs)
 const graph=G('balanceGraph')
 fold('Amortisation und interaktiver 20-Jahres-Verlauf',graph)
 const fine=project.querySelector('.as')
 if(fine&&fine.nextElementSibling)fine.append(fine.nextElementSibling)
 const desc=G('advice').querySelector('.hint')
 if(desc)fold('Annahmen des Investitionsberaters',desc)
}
function heatControls(){
 const emitter=G('emitter')
 if(!emitter)return
 const label=field('emitter')
 G('thermalSettings').parentElement.before(label)

 emitter.addEventListener('change',()=>{
  if(emitter.selectedIndex<2)return
  const mixed=emitter.selectedIndex===2
  setVal('vl',mixed?45:50);setVal('spread',mixed?7:8)
  toast('Vorgeschlagene Vorlauftemperatur prüfen.')
 })
}
heatControls()
addGuide(G('rateGuide'),'<details class="gFold"><summary>Börsenpreise im Jahresverlauf</summary><div id="rateGrid"></div></details>','afterend')
G('rateGrid').parentElement.ontoggle=e=>{if(e.target.open&&!G('rateGrid').children.length)rateMap()}

// Build destinations on demand so optional analyses follow the latest run.
function setupResultPicker(){
 const trigger=G('resultToggle'),dialog=G('resultDialog'),list=G('resultList')
 const compact=matchMedia('(max-width:1199px)')
 const close=()=>{if(dialog.open)dialog.close()}
 G('resultClose').onclick=close
 dialog.onclose=()=>trigger.setAttribute('aria-expanded','false')
 dialog.onclick=e=>{
  if(e.target!==dialog)return
  const box=dialog.getBoundingClientRect()
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)close()
 }
 window.addEventListener('hashchange',close)
 compact.addEventListener('change',close)
 function jump(node){
  close()
  const section=node.closest('details')
  if(section)section.open=true
  const target=section?.querySelector('summary')||node
  if(!section)target.tabIndex=-1
  target.focus({preventScroll:true})
  requestAnimationFrame(()=>{
   if(G('res').hidden)return
   const header=document.querySelector('body > header')
   const top=getComputedStyle(header).position==='sticky'?header.getBoundingClientRect().bottom:0
   const offset=top+document.querySelector('.planActions').offsetHeight+12
   window.scrollBy({top:target.getBoundingClientRect().top-offset,behavior:'instant'})
  })
 }
 trigger.onclick=()=>{
  const b=snapshot.budget
  const groups=[
   ['Wirtschaftlichkeit',[
    ['annualGain',b.gain<0?'Mehrkosten':'Ersparnis',eur(Math.abs(b.gain))+' / Jahr'],
    ['projectResult','Kosten & Förderung',eur(b.totals.net)+' Eigenanteil'],
    ['balanceGraph','Amortisation',b.term],
    ['advice','Investitionsberater','Empfehlung']]],
   ['Beratung und Prüfung',[
    ['consultation','Systemprüfung und HTML-Bericht'],['consultMode','Gesprächsprotokoll'],
    ['longTerm','Datenqualität & Szenarien',eur(snapshot.risk.present)]]],
   ['Simulation und Verbrauch',[
    ['house3','3D-Haus'],['chargeDay','Live-Diagramm'],['kpis','Energie & Verbrauch'],
    ['cM','Monatsbilanz'],['cD','Tagesverlauf'],['replayResult','Messdaten']]],
   ['Anlage und Tarife',[
    ['solarReport','PV & Einspeisung'],['thermalResult','Heizung & Gebäude'],
    ['bidiResult','E-Auto & V2H'],['hemResult','HEMS-Vergleich'],
    ['comparison','Stromtarife'],['r14','Netzentgelte']]],
   ['Varianten',[
    ['personalReview','Entscheidung & Risiken'],['cV','Varianten A bis F'],['cO','PV & Speicher ohne Budgetgrenze']]]
  ]
  list.replaceChildren()
  for(const [name,items] of groups){
   const grid=document.createElement('div')
   for(const [id,label,metric] of items){
    const node=G(id)
    if(!node||node.closest('[hidden]')||!node.hasChildNodes())continue
    const button=document.createElement('button')
    button.type='button'
    button.dataset.jump=id
    button.textContent=label
    if(metric){
     const value=document.createElement('strong')
     value.textContent=metric
     button.append(value)
    }
    button.onclick=()=>jump(node)
    grid.append(button)
   }
   if(grid.childElementCount){
    const heading=document.createElement('h3')
    heading.textContent=name
    list.append(heading,grid)
   }
  }
  trigger.setAttribute('aria-expanded','true')
  dialog.showModal()
  dialog.scrollTop=0
 }
}
setupResultPicker()
