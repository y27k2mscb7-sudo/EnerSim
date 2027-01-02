// Retain the original controls so imports, saved projects and expert edits share one model.
const G=id=>document.getElementById(id)
const addGuide=(host,html,where='beforeend')=>host.insertAdjacentHTML(where,html)
const guideButton=(id,label)=>'<button type="button" class="btn" id="'+id+'">'+label+'</button>'
const guideCheck=(id,label)=>'<label class="gCheck"><input data-guide type="checkbox" id="'+id+'">'+label+'</label>'
const guideNum=(id,label,value,min=0,max=1000000)=>'<label class="fld"><span>'+label+'</span><span class="in"><input data-guide type="number" step="any" min="'+min+'" max="'+max+'" id="'+id+'" value="'+value+'"></span></label>'
function fold(title,...nodes){
 const d=document.createElement('details')
 d.className='gFold'
 d.innerHTML='<summary>'+title+'</summary>'
 nodes[0].before(d)
 d.append(...nodes)
 return d
}
const field=id=>G(id).closest('label')
const guideSections={pv:'PV-Zubau',speicher:'Speicher',wp:'Heizung',wb:'E-Mobilität',netz:'Netzdienlichkeit',tarife:'Stromtarif',hems:'HEMS'}
const visitedSteps=new Set()
function roofArea(){
 return $$('.roof').reduce((s,r)=>s+nv('ru'+r.dataset.roof),0)
}
function roofRated(){return Math.min(100,Math.floor(roofArea()*nv('eta')+1e-6)/100)}
function roofCapacity(){
 const existing=$('#hasPv').checked?nv('exPv'):0
 return Math.max(existing,$('#extraRoof')?.checked?Math.max(nv('kwp')+existing,nv('maxkwp')):Math.min(roofRated(),nv('maxkwp')))
}
function roofFree(){return Math.max(0,Math.round((roofCapacity()-(G('hasPv').checked?nv('exPv'):0))*100)/100)}
function checkRoof(){
 const free=roofFree(),over=nv('kwp')>free+1e-6
 G('roofLimit').classList.toggle('warn',over)
 G('roofLimit').textContent=hNum(roofArea())+' m² nutzbar · '+hNum(roofRated())+' kWp Dachpotenzial · '+hNum(free)+' kWp möglicher Zubau.'+(over?' Planung über der Grenze. Begrenzung prüfen oder rund '+Math.ceil((nv('kwp')-free)*100/Math.max(1,nv('eta')))+' m² zusätzlich einplanen.':'')
 return !over
}
function setupGuide(){
 addGuide(G('form'),'<div id="guideMode" class="gRow">'+guideButton('simpleMode','Standard')+guideButton('expertMode','Experte')+'<span class="hint">Alle Kapitel bleiben erreichbar.</span></div>','beforebegin')
 addGuide(G('standort'),'<input type="hidden" data-guide id="expertView" value="0"><input type="hidden" data-guide id="sources" value="{}"><input type="hidden" data-guide id="autoNB"><input type="hidden" data-guide id="weekPlan"><input data-guide type="checkbox" hidden id="skipPV"><input data-guide type="checkbox" hidden id="skipBat"><div id="intent"><strong>Was möchtest du planen?</strong><div class="gRow">'+Object.entries(guideSections).map(([k,v])=>guideButton('plan_'+k,v)).join('')+guideButton('everything','Alle Kapitel')+'</div><p class="hint">Die Auswahl steuert den Ablauf. Abgewählte neue Anlagen entfallen. Bestand bleibt erhalten. Tarife und HEMS aktivierst du im jeweiligen Kapitel.</p></div>','afterbegin')
 const start=G('intent')
 const goals=field('investLimit').closest('.dv')
 start.append(goals)
 fold('Budget und Optimierungsziel',goals)
 goals.parentElement.id='budgetGoal'
 for(const a of document.querySelectorAll('#wirt a[href="#standort"],#standort a[href="#wirt"]')){
  a.href='#standort'
  a.onclick=()=>{G('budgetGoal').open=true;setTimeout(()=>G('budgetGoal').scrollIntoView(),100)}
 }

 addGuide(goals.querySelector('.f'),guideCheck('noLimit','Kein festes Budget'),'afterend')
 addGuide(G('wirt').querySelector('.ch'),'<a href="#standort">Budget und Ziel ändern →</a><div id="costBrief"></div>','afterend')
 G('simpleMode').onclick=()=>{mode(false);save()}
 G('expertMode').onclick=()=>{mode(true);save()}
 for(const key of Object.keys(guideSections))G('plan_'+key).onclick=()=>selectScope(key,!included(key))
 G('everything').onclick=()=>{for(const k of Object.keys(guideSections))if(!included(k))selectScope(k,true)}
 for(const k of ['netz','tarife','hems'])addGuide(start,'<input type="hidden" data-guide value="1" id="scope_'+k+'">')
 for(const id of ['kwp','cap'])addGuide(start,'<input type="hidden" data-guide id="prior_'+id+'">')
 fold('Koordinaten manuell anpassen',field('lat').parentElement)
 fold('Wetterstationen und Datenquellen',G('weatherSites').parentElement)
 addGuide(field('addr'),guideCheck('geoConsent','Adressvorschläge aktivieren · Suchtext an Photon (komoot) senden')+'<div id="places" class="gRow" role="status"></div><small>Lokale Ortssuche · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></small>','afterend')
 G('geoConsent').setAttribute('data-transient','')
 field('addr').querySelector('.hint').textContent='Ort oder Adresse eingeben und einen Treffer auswählen. Nur die Kartenmarkierung bestimmt den Standort.'
 setupPlaces()
 addGuide(G('pv').querySelector('.ch'),'<div id="roofLimit" role="status"></div><div class="gRow">'+guideButton('fillRoof','Dach belegen')+guideButton('bestRoof','Wirtschaftliche Größe ermitteln')+'</div>','afterend')
 addGuide(G('pv'),guideCheck('extraRoof','Zusätzliche Fläche bestätigen · gleiche Ausrichtung wie das erfasste Dach annehmen'))
 G('fillRoof').onclick=()=>{G('extraRoof').checked=false;setVal('maxkwp',roofRated());changeValue('kwp',roofFree())}
 G('bestRoof').onclick=()=>{
  G('resultShortcut').click()
  if(location.hash==='#ergebnis')setTimeout(()=>{
   const section=G('cO').closest('details')
   section.open=true
   section.scrollIntoView()
  },300)
 }
 G('pv').append(G('solarLaw'))
 fold('Einspeisegrenze und Vergütung',G('solarLaw'))
 fold('Leistungsgrenze und Modulwirkungsgrad',field('maxkwp'),field('eta'))
 G('speicher').append(field('dod'))
 fold('Speichertechnik und Lebensdauer',field('bEta'),field('bP'),field('dod'))
 addGuide(G('speicher').lastElementChild,guideNum('dischargePower','Abweichende Entladeleistung in kW (0 = wie Laden)',0,0,50)+guideNum('degrade','Kapazitätsverlust pro Jahr (%)',0,0,20)+guideNum('replaceYear','Ersatz im Jahr (0 = keiner)',0,0,50)+guideNum('replaceCost','Ersatzkosten (€)',0))
 addGuide(G('speicher'),'<div id="cellCompare"></div>')
 addGuide(field('preis'),guideNum('centPrice','Strompreis in ct/kWh',35,1,200),'beforebegin')
 const importBar=G('strom').querySelector('a[href="#datenimport"]').parentElement
 importBar.innerHTML='<div class="gRow">'+guideButton('billImport','Rechnung hochladen')+guideButton('meterImport','Messdaten importieren')+guideButton('manualImport','Manuell eingeben')+'</div>'
 for(const [id,type] of [['billImport','power'],['meterImport','load']])G(id).onclick=()=>{changeValue('fileKind',type);location.hash='datenimport'}
 G('manualImport').onclick=()=>G('kwh').focus()
 addGuide(field('centPrice'),'<small id="priceNote" class="warn"></small>')
 G('centPrice').setAttribute('data-transient','')
 field('preis').hidden=true
 G('centPrice').oninput=()=>{G('preis').value=G('centPrice').value===''?'':String(nv('centPrice')/100)}
 addGuide(G('strom'),'<div id="loadGuide"></div>'+guideCheck('includesExtra','Mein Haushaltsverbrauch enthält Heizung oder Auto')+'<div id="deductBox" hidden>'+guideNum('deduct','Enthaltener Verbrauch in kWh',0,0,20000)+guideButton('subtract','Einmal vom Haushalt abziehen')+'<p class="hint">Nur bei Jahreswerten. Messreihen mit enthaltenen Lasten separat bereinigen.</p></div>')
 G('subtract').onclick=()=>{if(nv('kwh')-nv('deduct')<500||G('manualLoads').checked)return toast('Bitte Jahreswert und Geräteaufteilung prüfen.')
 changeValue('kwh',nv('kwh')-nv('deduct'));G('includesExtra').checked=false;G('deduct').value=0}
 fold('Heizkurve, Warmwasser und Varianten',G('thermalSettings'))
 fold('Leistung und Berechnungsmodell',field('hpThermal'),field('hpP'),field('heatModel'),field('jaz'))
 fold('Vertrag, Betriebskosten und Laufzeit',field('grund').parentElement)
 const pairs=[...G('wirt').querySelectorAll('.pricePair')]
 fold('Material und Einbau anpassen',...pairs)
 const own=field('grant0').parentElement
 fold('Eigene Zuschüsse und Voraussetzungen',own.previousElementSibling.previousElementSibling,own.previousElementSibling,own)
 const prev=field('oldHeatRate').parentElement
 fold('Bisherige Kosten im Vergleich',prev.previousElementSibling,prev)
 fold('Heizung · Förderannahmen prüfen',G('kfwOptions').parentElement)
 fold('Regionale Programme prüfen',G('localInfo').parentElement)
 fold('Netzbetreiber ändern',field('nbSearch').parentElement,field('nb'))
 addGuide(G('wirt'),'<details class="gFold"><summary>Finanzierung prüfen</summary>'+guideCheck('loan','Finanzierung berechnen')+guideNum('equity','Eigenkapital (€)',5000)+guideNum('interest','Sollzins pro Jahr (%)',4,0,50)+guideNum('loanTerm','Laufzeit (Jahre)',10,1,50)+'<div id="loanNote"></div></details>')
 addGuide(G('netz').querySelector('.ch'),guideCheck('separateMeter','Separater Zähler vorhanden oder eingeplant')+guideCheck('smartMeter','Intelligentes Messsystem vorhanden oder eingeplant'),'afterend')
 addGuide(G('tarife').querySelector('.ch'),'<div id="moduleGuide"></div><p id="moduleState"></p><div id="rateGuide"></div>','afterend')
 addGuide(G('hems').querySelector('.ch'),'<p id="controlsGuide"></p>','afterend')
 addGuide(G('form'),'<details id="livePlan" class="gFold"><summary>Deine Planung</summary><div id="liveValues" aria-live="polite"></div></details>','afterend')
 G('livePlan').open=matchMedia('(min-width:1100px)').matches
 const bar=G('nextStep').parentElement
 bar.classList.add('stepBar')
 G('standort').append(G('demo'),G('reset'))
 for(const h of G('wirt').querySelectorAll('h3'))if(['Eigene Zuschüsse','Vergleich vor der Investition'].includes(h.textContent))h.hidden=true
 setupRoofTools()
 setupHeat()
 setupConstruction()
 setupHouseholdDefaults()
 setupWeek()
}
function changeValue(id,value){
 const e=G(id)
 if(e.type==='checkbox')e.checked=value
 else e.value=value
 for(const type of ['input','change'])e.dispatchEvent(new Event(type,{bubbles:true}))
}
function mode(expert){
 G('expertView').value=+expert
 for(const d of G('form').querySelectorAll('details.gFold'))d.open=expert
 for(const id of ['simpleMode','expertMode'])G(id).setAttribute('aria-pressed',String((id==='expertMode')===expert))
}
function included(k){
 if(k==='pv'||k==='speicher')return !G(k==='pv'?'skipPV':'skipBat').checked
 if(k==='wp'||k==='wb')return G(k==='wp'?'hasHp':'hasWb').checked
 return !G('scope_'+k)||G('scope_'+k).value==='1'
}
function selectScope(k,on){
 if(k==='pv'||k==='speicher'){
  const id=k==='pv'?'kwp':'cap'
  if(!on)G('prior_'+id).value=G(id).value
  changeValue(id,on?G('prior_'+id).value||S[id]:0)
  G(k==='pv'?'skipPV':'skipBat').checked=!on
 }else if(k==='wp'||k==='wb'){
  if(!on&&G(k==='wp'?'hpStat':'wallStatus').value==='Vorhanden')return toast('Bestand bleibt aktiv. Ändere bei Bedarf zuerst den Status.')
  changeValue(k==='wp'?'hasHp':'hasWb',on)
 }else{
  G('scope_'+k).value=+on
  if(k==='hems')changeValue('investHems',on)
  if(!on){
   if(k==='hems')changeValue('useHems',false)
   if(k==='netz'||k==='tarife')changeValue('m14',G('m14').options[0].value)
   if(k==='tarife')for(const id of ['dyn','variable'])if(G(id).checked)changeValue(id,false)
  }
 }
 guideStep(false)
}
function nextModule(dir){
 for(let i=step+dir;i>=0&&i<modules.length;i+=dir)if(included(modules[i].id))return modules[i]
 return null
}
function advance(dir){
 if(dir>0)visitedSteps.add(modules[step].id)
 location.hash=nextModule(dir)?.id||'intro'
}
function restoreGuide(){
 syncBuilding()
 G('geoConsent').checked=false
 G('places').replaceChildren()
 G('aerial').value=''
 G('aerial').dispatchEvent(new Event('projectChanged',{bubbles:true}))
 mode(G('expertView').value==='1')
 G('centPrice').value=+(nv('preis')*100).toFixed(6)
 field('centPrice').classList.remove('bad');G('priceNote').textContent=''
 visitedSteps.clear()
 renderWeek()
 refreshGuide()
}
function guideStep(result){
 for(const id of ['guideMode','livePlan'])G(id).hidden=result
 G('nextStep').parentElement.classList.toggle('finished',result)
 const flow=modules.filter((m,i)=>included(m.id)||i===step)
 const at=flow.indexOf(modules[step])+1
 if(!result){
  G('stepLabel').textContent='SCHRITT '+at+' VON '+flow.length
  G('status').textContent='Schritt '+at+' von '+flow.length
  G('progressFill').style.width=100*at/flow.length+'%'
 }
 G('chapterName').textContent=result?'Ergebnis':modules[step].nav
 G('chapterCount').textContent=result?'Planung abgeschlossen':'Schritt '+at+' von '+flow.length
 G('chapterToggle').style.setProperty('--done',(result?100:100*at/flow.length)+'%')
 G('prevStep').textContent=result?'← Eingaben bearbeiten':step?'← Zurück':'← Startseite'
 refreshGuide()
 if(!result)queuePreview()
 if(!result&&step===0)G('nextStep').textContent='Weiter · Gebäude →'
}
function setupPlaces(){
 let time,request
 const address=G('addr'),box=G('places')
 function search(){
  clearTimeout(time);request?.abort();box.replaceChildren()
  const q=address.value.trim()
  if(q.length<3)return
  const add=(name,lat,lon)=>{
   const b=document.createElement('button')
   b.type='button';b.className='btn';b.textContent=name
   b.onclick=()=>{request?.abort();clearTimeout(time);address.value=name;choose(lat,lon,true);box.replaceChildren()}
   box.append(b)
  }
  const matches=new Map()
  for(const [w,s,e,n,id,name,state] of window.municipalAreas||[]){
   if(!name.toLowerCase().startsWith(q.toLowerCase())||matches.has(id))continue
   matches.set(id,true);add(name+' · '+state+' (ca.)',(s+n)/2,(w+e)/2)
   if(matches.size===4)break
  }
  if(!G('geoConsent').checked)return
  const {signal}=request=new AbortController()
  time=setTimeout(async()=>{
   try{
    const response=await fetch('https://photon.komoot.io/api/?lang=de&limit=5&countrycode=DE&q='+encodeURIComponent(q),{signal,referrerPolicy:'no-referrer'})
    if(!response.ok)throw Error()
    const {features}=await response.json()
    if(signal.aborted)return
    for(const f of features){
     const p=f.properties,[lon,lat]=f.geometry.coordinates
     if(p.countrycode?.toUpperCase()==='DE')add([...new Set([p.street||p.name,p.housenumber,p.postcode,p.city].filter(Boolean))].join(' '),lat,lon)
    }
    if(!box.children.length)box.textContent='Kein Treffer. Bitte auf der Karte markieren.'
   }catch{if(!signal.aborted)box.append('Adressdienst nicht erreichbar. Bitte Karte verwenden.')}
  },700)
 }
 document.addEventListener('projectChanged',()=>{clearTimeout(time);request?.abort()})
 address.addEventListener('input',search);G('geoConsent').onchange=search
}
// Public WMS layers in EPSG:3857. Keys match the municipal boundary dataset.
const aerialProviders={
 BW:{name:'Baden-Württemberg',url:'https://owsproxy.lgl-bw.de/owsproxy/ows/WMS_LGL-BW_ATKIS_DOP_20_C',layer:'IMAGES_DOP_20_RGB',
  attribution:'LGL-BW · www.lgl-bw.de',license:'by'},
 BY:{name:'Bayern',url:'https://geoservices.bayern.de/od/wms/dop/v1/dop40',layer:'by_dop40c',
  attribution:'Bayerische Vermessungsverwaltung',license:'cc'},
 BE:{name:'Berlin',url:'https://gdi.berlin.de/services/wms/dop_2025_fruehjahr',layer:'dop_2025',
  attribution:'Geoportal Berlin · DOP Frühjahr 2025',license:'zero'},
 BB:{name:'Brandenburg',url:'https://isk.geobasis-bb.de/mapproxy/dop20c/service/wms',layer:'bebb_dop20c',
  attribution:'GeoBasis-DE/LGB',license:'by'},
 HB:{name:'Bremen',url:'https://geodienste.bremen.de/wms_dop_lb',layer:'dop10_2025_HB,dop10_2025_BHV',
  attribution:'Landesamt GeoInformation Bremen',license:'cc'},
 HH:{name:'Hamburg',url:'https://geodienste.hamburg.de/wms_dop_zeitreihe_unbelaubt',layer:'dop_zeitreihe_unbelaubt',
  attribution:'Freie und Hansestadt Hamburg, Landesbetrieb Geoinformation und Vermessung (LGV) · Maxar Products. Dynamic Product © 2023 Maxar Technologies.',license:'by'},
 HE:{name:'Hessen',url:'https://www.gds-srv.hessen.de/cgi-bin/lika-services/ogc-free-images.ows',layer:'he_dop20_rgb',
  attribution:'Hessische Verwaltung für Bodenmanagement und Geoinformation',license:''},
 MV:{name:'Mecklenburg-Vorpommern',url:'https://www.geodaten-mv.de/dienste/adv_dop',layer:'mv_dop',
  attribution:'GeoBasis-DE/M-V',license:'cc'},
 NI:{name:'Niedersachsen',url:'https://opendata.lgln.niedersachsen.de/doorman/noauth/dop_wms',layer:'ni_dop20',
  attribution:'LGLN',license:'cc'},
 NW:{name:'Nordrhein-Westfalen',url:'https://www.wms.nrw.de/geobasis/wms_nw_dop',layer:'nw_dop_rgb',
  attribution:'Land NRW · Geobasis NRW',license:'zero'},
 RP:{name:'Rheinland-Pfalz',url:'https://geo4.service24.rlp.de/wms/rp_dop20.fcgi',layer:'rp_dop20',
  attribution:'GeoBasis-DE / LVermGeoRP · www.lvermgeo.rlp.de',license:'by'},
 SL:{name:'Saarland',url:'https://geoportal.saarland.de/freewms/truedop',layer:'sl_dop20_rgb',
  attribution:'GeoBasis DE/LVGL-SL',license:'by'},
 SN:{name:'Sachsen',url:'https://geodienste.sachsen.de/wms_geosn_dop-rgb/guest',layer:'sn_dop_020',
  attribution:'GeoBasis-DE / GeoSN',license:'sn'},
 ST:{name:'Sachsen-Anhalt',url:'https://www.geodatenportal.sachsen-anhalt.de/wss/service/ST_LVermGeo_DOP_WMS_OpenData/guest',layer:'lsa_lvermgeo_dop20_2',
  attribution:'GeoBasis-DE/LVermGeo LSA',license:'by'},
 SH:{name:'Schleswig-Holstein',url:'https://service.gdi-sh.de/WMS_SH_DOP20col_OpenGBD',layer:'sh_dop20_rgb',
  attribution:'GeoBasis-DE/LVermGeo SH',license:'cc'},
 TH:{name:'Thüringen',url:'https://www.geoproxy.geoportal-th.de/geoproxy/services/DOP',layer:'th_dop',
  attribution:'GDI-Th',license:'cc'},
}
function aerialCredit(service){
 const licenses={
  by:['dl-de/by-2-0','https://www.govdata.de/dl-de/by-2-0'],
  zero:['dl-de/zero-2-0','https://www.govdata.de/dl-de/zero-2-0'],
  cc:['CC BY 4.0','https://creativecommons.org/licenses/by/4.0/deed.de'],
  sn:['Nutzungsbedingungen','https://geoportal.sachsen.de/nutzungsbedingungen.html']
 }
 const [label,link]=licenses[service.license]||['Dienstinformationen',service.url+'?SERVICE=WMS&REQUEST=GetCapabilities']
 return '© '+service.attribution+' ('+new Date().getFullYear()+') · <a target="_blank" rel="noopener noreferrer" href="'+link+'">'+label+'</a> · Ausschnitt mit eigener Markierung'
}
function householdEstimate(n){
 return [0,1900,2800,3500,4100,4700][n]??4700+(n-5)*500
}
function setupHouseholdDefaults(){
 addGuide(field('kwh').parentElement,'<div class="gRow"><span id="kwhHint" class="hint" role="status"></span>'+guideButton('useEstimate','Richtwert verwenden')+'</div>','afterend')
 function estimate(){
  const n=nv('pers')
  if(!Number.isInteger(n)||n<1||n>12||G('manualLoads').checked)return
  setVal('kwh',householdEstimate(n))
  markSource('kwh','Personenzahl')
  displayLoads()
 }
 G('useEstimate').onclick=()=>{
  estimate()
  G('kwh').dispatchEvent(new Event('change',{bubbles:true}))
  refreshGuide();queuePreview();save()
 }
 G('strom').addEventListener('input',e=>{
  const id=e.target.dataset.r||e.target.id
  if(id==='kwh')markSource('kwh','Eigene Angabe')
  if(id==='pers'&&usesHouseholdEstimate())estimate()
 },true)
}
function usesHouseholdEstimate(){
 const source=sourceMap().kwh
 return source==='Personenzahl'||(!source&&nv('kwh')===3500)
}
function setupConstruction(){
 addGuide(G('intent'),'<div id="construction"><strong>Was planst du?</strong><div class="gRow">'+guideButton('retrofit','Bestandsgebäude')+guideButton('buildHouse','Neubau')+'</div><input data-guide type="hidden" id="constructionMode" value="existing"><input data-guide type="hidden" id="previousBuilding"><p id="buildHint" class="hint" hidden>Plane mit erwarteten Verbräuchen. Als Vergleich dient dasselbe Haus mit gleicher Heizung und Mobilität ohne PV, Speicher und HEMS. Das Budget umfasst alle Anschaffungen.</p></div>','beforebegin')
 addGuide(field('baujahr'),'<div id="buildInputs" hidden>'+guideNum('completion','Geplantes Bezugsjahr',new Date().getFullYear()+1,2025,2100)+guideNum('specificHeat','Raumwärme laut Planung (kWh/m² im Jahr)',35,0,500)+guideNum('hotPerson','Warmwasser pro Person (kWh/Jahr)',600,0,3000)+guideCheck('estimateNewHeat','Wärmebedarf aus Wohnfläche und Personen berechnen')+'<p class="hint" id="buildHeat"></p></div>','beforebegin')
 addGuide(G('roofs'),'<p id="newRoof" class="hint" hidden>Haus noch nicht gebaut? Lade einen maßstäblichen Dachplan als Bild oder trage die geplanten Flächen direkt ein.</p>','beforebegin')
 G('retrofit').onclick=()=>switchBuilding(false)
 G('buildHouse').onclick=()=>switchBuilding(true)
 G('form').addEventListener('input',e=>{
  if(!newConstruction())return
  const id=e.target.dataset.r||e.target.id
  if(id==='heat'&&e.isTrusted)G('estimateNewHeat').checked=false
  if(['wohn','pers','specificHeat','hotPerson','estimateNewHeat','heat'].includes(id))updateDesignHeat()
 },true)
}
function updateDesignHeat(){
 const heat=Math.round(nv('wohn')*nv('specificHeat')+nv('pers')*nv('hotPerson'))
 if(G('estimateNewHeat').checked){
  setVal('heat',heat)
  if(heat) setVal('hotShare',Math.min(rules.hotShare.max,Math.max(rules.hotShare.min,Math.round(100*nv('pers')*nv('hotPerson')/heat))))
  markSource('heat','Neubauplanung')
 }
 G('buildHeat').textContent='Schätzung inkl. Warmwasser · '+n0(heat)+' kWh/Jahr. Richtwerte durch Planungsdaten ersetzen. Eine direkte Angabe im Heizkapitel hat Vorrang.'
}
function syncBuilding(){
 const build=newConstruction()
 for(const id of ['buildHint','buildInputs','newRoof'])G(id).hidden=!build
 G('retrofit').setAttribute('aria-pressed',String(!build))
 G('buildHouse').setAttribute('aria-pressed',String(build))
 for(const id of ['baujahr','alt','hpStat','wallStatus','hasPv','hasBat'])field(id).hidden=build
 field('oldHeatRate').closest('details').hidden=build
 G('kfwOptions').hidden=build
 G('fundMode').options[0].disabled=build
 G('localAuto').closest('label').hidden=build
 G('zustand').disabled=build
 G('heatBasis').closest('details').hidden=build
 rules.heat.min=build?1:2000
 G('heat').min=rules.heat.min
 const slider=document.querySelector('[data-r="heat"]')
 slider.min=rules.heat.min
 slider.step=G('heat').step=build?1:500
 slider.value=G('heat').value
 check('heat')
 if(build)updateDesignHeat()
}
function switchBuilding(build){
 if(newConstruction()===build)return
 const keys=['zustand','hpStat','wallStatus','hasPv','hasBat','heat','hotShare','fundMode','grant3','localAuto','estimateNewHeat','sources']
 if(build){
  const values=captureInputs()
  G('previousBuilding').value=JSON.stringify(Object.fromEntries(keys.map(k=>[k,values[k]])))
  G('zustand').selectedIndex=4
  G('hpStat').value=G('wallStatus').value='Geplant'
  G('hasPv').checked=G('hasBat').checked=G('localAuto').checked=false
  G('fundMode').selectedIndex=2
  G('grant3').value=0
  G('estimateNewHeat').checked=true
 }else{
  const saved=JSON.parse(G('previousBuilding').value||'{}')
  for(const key of keys){
   const el=G(key)
   if(el.type==='checkbox')el.checked=saved[key]??blankProject[key]
   else el.value=saved[key]??blankProject[key]
  }
  G('previousBuilding').value=''
 }
 G('constructionMode').value=build?'new':'existing'
 syncBuilding()
 for(const id of ['hasPv','hasBat','fundMode'])G(id).dispatchEvent(new Event('change',{bubbles:true}))
 refreshFunding();calc14a();refreshGuide();queuePreview();save()
}
// North-up image coordinates. The longest drawn edge sets the row direction.
function moduleLayout(points,scale,pitch,usable,manual,landscape,holes=[]){
 const rows=[]
 let angle=0,longest=0
 points.forEach(([x,y],i)=>{
  const [u,v]=points[(i+1)%points.length],len=(u-x)**2+(v-y)**2
  if(len>longest){angle=Math.atan2(v-y,u-x);longest=len}
 })
 const degrees=manual==null?((angle*180/Math.PI+270)%180)-90:manual
 angle=degrees*Math.PI/180
 const cos=Math.cos(angle),sin=Math.sin(angle)
 const transform=poly=>poly.map(([x,y])=>[x*cos+y*sin,-x*sin+y*cos])
 const local=transform(points),excluded=holes.map(transform)
 const dx=(landscape?1.82:1.1)*scale,dy=(landscape?1.1:1.82)*scale*Math.cos(pitch*Math.PI/180)
 const layout={angle,degrees,dx,dy,rows}
 if(points.length<3||!(scale>1)||!Number.isFinite(scale)||pitch>=89||pitch<0||usable<2)return layout
 const xs=local.map(p=>p[0]),ys=local.map(p=>p[1])
 const left=Math.min(...xs),top=Math.min(...ys)
 const nx=Math.floor((Math.max(...xs)-left)/dx+1e-8),ny=Math.floor((Math.max(...ys)-top)/dy+1e-8)
 const x0=left+(Math.max(...xs)-left-nx*dx)/2,y0=top+(Math.max(...ys)-top-ny*dy)/2
 const limit=Math.min(200,Math.floor(usable/2))
 // Inset by a numerical tolerance so shared edges remain legal.
 function fits(x,y){
  const l=x+1e-5,r=x+dx-1e-5,t=y+1e-5,b=y+dy-1e-5
  const rect=[[l,t],[r,t],[r,b],[l,b]]
  if(!inPolygon(local,rect[0])||crosses(local,rect))return false
  return !excluded.some(h=>inPolygon(h,rect[0])||inPolygon(rect,h[0])||crosses(h,rect))
 }
 // Prefer the centred grid on ties. Try alternate origins around obstacles.
 const shifts=excluded.length?[0,-.25,.25,-.5,.5]:[0]
 if(!nx||!ny||nx*ny>50000)return layout
 for(const sx of shifts)for(const sy of shifts){
  const candidate=[]
  for(let j=sy>0?-1:0;j<=ny&&candidate.length<limit;j++)for(let i=sx>0?-1:0;i<=nx&&candidate.length<limit;i++){
   const x=x0+(i+sx)*dx,y=y0+(j+sy)*dy
   if(fits(x,y))candidate.push([x,y])
  }
  if(candidate.length>layout.rows.length)layout.rows=candidate
  if(candidate.length===limit)return layout
 }
 return layout
}
function optimizeLayout(points,scale,pitch,usable,holes){
 // Test both orientations along the six longest distinct edges.
 const edges=points.map(([x,y],i)=>{
  const [a,b]=points[(i+1)%points.length]
  return {length:Math.hypot(a-x,b-y),angle:((Math.atan2(b-y,a-x)*180/Math.PI+270)%180)-90}
 }).sort((a,b)=>b.length-a.length)
 const angles=[]
 for(const {angle} of edges){
  if(!angles.some(v=>Math.abs(v-angle)<.1))angles.push(angle)
  if(angles.length===6)break
 }
 let best=null
 for(const angle of angles.length?angles:[0])for(const landscape of [false,true]){
  const layout=moduleLayout(points,scale,pitch,usable,angle,landscape,holes)
  if(!best||layout.rows.length>best.rows.length)best={...layout,landscape}
 }
 return best
}
function polygonArea(poly){
 return Math.abs(poly.reduce((sum,[x,y],i)=>{
  const [u,v]=poly[(i+1)%poly.length]
  return sum+x*v-y*u
 },0))/2
}
function inPolygon(poly,[x,y]){
 let hit=false
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [a,b]=poly[i],[c,d]=poly[j]
  if((b>y)!==(d>y)&&x<a+(y-b)*(c-a)/(d-b))hit=!hit
 }
 return hit
}
function edgesMeet(a,b,c,d){
 const side=([x,y],[u,v],[p,q])=>(u-x)*(q-y)-(v-y)*(p-x)
 for(const i of [0,1]){
  if(Math.max(a[i],b[i])<Math.min(c[i],d[i])||Math.min(a[i],b[i])>Math.max(c[i],d[i]))return false
 }
 return side(a,b,c)*side(a,b,d)<=0&&side(c,d,a)*side(c,d,b)<=0
}
function crosses(poly,other){
 return poly.some((a,i)=>other.some((b,j)=>{
  const k=(i+1)%poly.length,l=(j+1)%other.length
  if(poly===other&&(i===j||k===j||i===l))return false
  return edgesMeet(a,poly[k],b,other[l])
 }))
}
function obstacleError(poly,roof,holes){
 if(poly.length<3||polygonArea(poly)<1||crosses(poly,poly))return 'Mindestens drei Eckpunkte ohne sich kreuzende Kanten setzen.'
 if(!inPolygon(roof,poly[0])||crosses(roof,poly))return 'Die Sperrfläche muss vollständig innerhalb der Dachkante liegen.'
 if(holes.some(h=>crosses(h,poly)||inPolygon(h,poly[0])||inPolygon(poly,h[0])))return 'Sperrflächen dürfen sich nicht berühren oder überlappen.'
 return ''
}
function setupRoofTools(){
 const building=field('typ')
 addGuide(building,'<div id="buildingChoices" class="gRow">'+Array.from(G('typ').options,(o,i)=>guideButton('homeType'+i,['⌂ ','◩ ','▦ '][i]+o.value)).join('')+'</div>','beforebegin')
 for(const [i,o] of Array.from(G('typ').options).entries())G('homeType'+i).onclick=()=>changeValue('typ',o.value)
 building.hidden=true
 addGuide(G('roofs'),'<p class="hint">Ausrichtung und Neigung je Fläche prüfen. Bei Doppel- und Reihenhäusern gilt die Planung für eine Wohneinheit.</p>','beforebegin')
 const target=G('gebaeude').querySelector('.sub')
 addGuide(target,'<div class="gRow">'+['Satteldach','Flachdach','Pultdach','Garage / Carport'].map((l,i)=>guideButton('shape'+i,['⌂ ','▭ ','◩ ','⊞ '][i]+l)).join('')+'</div><p class="hint">Vorlagen setzen Neigung und Ausrichtung. Satteldach ergänzt eine gegenüberliegende Fläche gleicher Größe.</p><details class="gFold"><summary>Dach auf dem Luftbild einzeichnen</summary><p>Norden oben. Die Bildbreite legt den Ausschnitt um deinen Standort fest. Bei eigenen Bildern den Maßstab selbst eintragen. Eckpunkte einer Dachseite antippen. Das Bild bleibt auf diesem Gerät und wird nicht gespeichert.</p><input type="file" accept="image/png,image/jpeg,image/webp" id="aerial" data-transient>'+guideNum('imageMeters','Bildbreite (m)',50,1,10000)+guideNum('blocked','Weitere, nicht eingezeichnete Sperrflächen (m²)',0,0,400)+'<canvas id="roofDraw" width="800" height="420" hidden></canvas><label>Ziel <select data-transient id="roofTarget"></select></label><p id="drawArea"></p>'+guideButton('undoPoint','Punkt entfernen')+guideButton('takeArea','Fläche übernehmen')+'</details>','beforebegin')
 for(let i=0;i<4;i++)G('shape'+i).onclick=()=>{
  if(i===3){if($$('.roof').length>=4)return toast('Maximal vier Flächen');G('addRoof').click();changeValue('rn'+roofN,0);G('rf'+roofN).focus();return}
  changeValue('rn1',[35,0,15][i])
  if(!i&&$$('.roof').length===1){
   addRoof()
   for(const k of ['rf','ru','rn'])changeValue(k+roofN,G(k+'1').value)
   changeValue('rd'+roofN,DIR[(G('rd1').selectedIndex+4)%8])
  }
 }
 const canvas=G('roofDraw'),ctx=canvas.getContext('2d')
 addGuide(canvas,`<div id="rowControls" hidden>
 <label class="gCheck"><input id="rowAuto" type="checkbox" checked data-transient>Automatisch belegen · Dachkanten, Hoch- und Querformat vergleichen</label>
 <label>Drehwinkel <output id="rowValue">0°</output><input type="range" id="rowAngle" data-transient min="-90" max="90" value="0" step="0.5"></label>
 <label class="gCheck"><input type="checkbox" data-transient id="rowLandscape">Module quer legen</label>
 <p class="hint">Der Regler dreht die Belegung im Bild. Himmelsrichtung und Neigung je Dachfläche unten wählen.</p></div>`,'afterend')
 G('rowAngle').oninput=()=>{G('rowAuto').checked=false;draw()}
 G('rowAuto').onchange=draw
 G('rowLandscape').onchange=()=>{G('rowAuto').checked=false;draw()}
 G('roofTarget').addEventListener('change',()=>{G('rowAuto').checked=true;draw()})

 let image,points=[],area=0,transfer=0,blocks=[],draft=[],kind=''
 const types=['Dachfenster','Schornstein','Gaube']
 addGuide(canvas,`<div id="roofTools" hidden>
 <div class="gRow">${types.map((t,i)=>guideButton('obstacle'+i,'+ '+t)).join('')}</div>
 <p class="hint" role="status" id="obHint"></p>
 <div id="obActions" hidden>${guideButton('obUndo','Punkt zurück')} ${guideButton('obDone','Sperrfläche übernehmen')} ${guideButton('obCancel','Abbrechen')}</div>
 <div id="obList"></div></div>`,'beforebegin')
 types.forEach((type,i)=>G('obstacle'+i).onclick=()=>{kind=type;draw()})
 G('obUndo').onclick=()=>{draft.pop();draw()}
 function endDraft(){kind='';draft=[];draw()}
 G('obCancel').onclick=endDraft
 G('obDone').onclick=()=>{
  if(!kind||obstacleError(draft,points,blocks.map(b=>b.poly)))return
  blocks.push({kind,poly:draft})
  endDraft()
 }
 function paintBlock(poly,label,color){
  if(!poly.length)return
  ctx.save()
  ctx.beginPath()
  for(const [x,y] of poly)ctx.lineTo(x,y)
  ctx.closePath();ctx.fillStyle=color+'88';ctx.fill()
  ctx.lineWidth=3;ctx.strokeStyle=color;ctx.stroke()
  ctx.fillStyle=color
  for(const [x,y] of poly)ctx.fillRect(x-4,y-4,8,8)
  const [x,y]=poly[0]
  ctx.font='bold 22px sans-serif';ctx.strokeStyle='#07191b';ctx.lineWidth=5
  ctx.strokeText(label,x+5,y-5);ctx.fillText(label,x+5,y-5)
  ctx.restore()
 }
 function drawTools(factor,error){
  G('roofTools').hidden=false
  const ready=points.length>=3&&polygonArea(points)>1&&!crosses(points,points)
  types.forEach((t,i)=>G('obstacle'+i).disabled=!ready||!!kind)
  G('obActions').hidden=!kind
  G('obDone').disabled=!!error
  G('obUndo').disabled=!draft.length
  G('undoPoint').disabled=!!kind||!!blocks.length||!points.length
  G('obHint').textContent=kind?kind+' · '+(error||'Weitere Ecken antippen oder Sperrfläche übernehmen.'):
   !ready?'Zuerst den Dachumriss ohne kreuzende Kanten einzeichnen.':
   blocks.length?'Für weitere Sperrflächen oben einen Typ wählen. Zum Ändern der Dachkante zuerst die Sperrflächen entfernen.':'Dach fertig? Typ wählen und die Ecken des Hindernisses inklusive gewünschtem Abstand antippen.'
  G('obList').replaceChildren()
  blocks.forEach(({kind,poly},i)=>{
   paintBlock(poly,String(i+1),'#ff9679')
   const line=document.createElement('div'),remove=document.createElement('button')
   line.className='gRow'
   remove.type='button';remove.className='btn';remove.textContent='Entfernen'
   remove.setAttribute('aria-label',kind+' '+(i+1)+' entfernen')
   remove.onclick=()=>{blocks.splice(i,1);draw()}
   line.append((i+1)+' · '+kind+' · '+hNum(polygonArea(poly)*factor)+' m² ',remove)
   G('obList').append(line)
  })
  if(kind)paintBlock(draft,'+','#ffdb71')
 }

 addGuide(G('aerial'),'<div id="aerialPanel"><p id="imageLocation"></p><a href="#standort">Standort ändern →</a><p class="hint">Bei Eingabe eines Orts bitte die Dachposition prüfen. Für ein bestimmtes Gebäude die vollständige Adresse auswählen.</p><select id="aerialSource" data-transient aria-label="Luftbilddienst"><option value="">Bundesland wählen</option></select><p class="hint" id="imageHost"></p><div id="ownMap" hidden><label>HTTPS-Adresse <input type="url" id="wmsUrl" data-transient></label><label>Ebene EPSG 3857 <input id="wmsLayer" data-transient></label></div>'+guideButton('getImage','Luftbild laden')+'<p class="hint" id="imageCredit" role="status"></p></div><p>Eigenes Bild vom Gerät</p>','beforebegin')
 addGuide(G('geoInfo'),'<p><a id="openRoofMap" href="#gebaeude">Dach am Standort auf dem Luftbild planen →</a></p>','afterend')
 G('openRoofMap').onclick=()=>{
  const panel=G('aerial').closest('details')
  panel.open=true
  setTimeout(()=>panel.scrollIntoView({block:'start'}),100)
 }
 const source=G('aerialSource'),credit=G('imageCredit'),canvasInfo=G('drawArea')
 for(const [key,provider] of Object.entries(aerialProviders))source.add(new Option(provider.name,key))
 source.add(new Option('Eigener WMS','custom'))
 let requestId=0,previousPoint='',timer
 function clearRoofImage(){
  G('rowControls').hidden=G('rowAuto').checked=true
  G('rowLandscape').checked=false
  requestId++
  clearTimeout(timer)
  image=null;points=[];area=0;blocks=[];kind='';draft=[]
  G('roofTools').hidden=true
  canvas.hidden=true
  G('takeArea').disabled=true
  G('getImage').removeAttribute('aria-busy')
  canvasInfo.textContent=credit.textContent=''
 }
 function describeSource(){
  const place=currentArea(),custom=source.value==='custom'
  G('ownMap').hidden=!custom
  G('getImage').disabled=!source.value
  G('imageLocation').textContent=place?place.name+' · '+aerialProviders[place.state].name+' · '+nv('lat')+'° N, '+nv('lng')+'° O':'Bundesland unklar. Markierung prüfen oder einen Dienst auswählen.'
  G('imageHost').textContent=custom?'Koordinaten an den eigenen Dienst senden':source.value?'Beim Laden erhält '+new URL(aerialProviders[source.value].url).hostname+' den Kartenausschnitt.':''
 }
 function syncImageLocation(force=false){
  const place=currentArea()
  const key=[G('lat').value,G('lng').value,place?.state].join('/')
  if(!force&&previousPoint===key)return
  previousPoint=key
  clearRoofImage()
  G('aerial').value=''
  source.value=place?.state||''
  describeSource()
 }
 source.onchange=()=>{clearRoofImage();describeSource()}
 document.addEventListener('operatorLocation',()=>syncImageLocation())
 G('aerial').addEventListener('projectChanged',()=>syncImageLocation(true))
 G('aerial').closest('details').addEventListener('toggle',()=>syncImageLocation())
 syncImageLocation()
 G('getImage').onclick=()=>{
  const provider=aerialProviders[source.value]
  const custom=source.value==='custom'
  if(!custom&&!provider)return
  const url=custom?G('wmsUrl').value:provider.url
  const layer=custom?G('wmsLayer').value:provider.layer
  const width=G('imageMeters')
  if(!width.value||!width.checkValidity()){width.focus();width.reportValidity();return toast('Bildbreite prüfen.')}
  if(!G('lat').value||!G('lng').value||nv('lat')<47||nv('lat')>56||nv('lng')<5||nv('lng')>16)return toast('Bitte einen Standort in Deutschland markieren.')
  let src
  try{src=new URL(url);if(src.protocol!=='https:'||!layer||src.username||src.password)throw Error()}catch{return toast('HTTPS-Adresse und Ebene prüfen.')}
  const rad=Math.PI/180,lat=nv('lat')*rad,R=6378137
  const x=R*nv('lng')*rad,y=R*Math.log(Math.tan(Math.PI/4+lat/2)),half=nv('imageMeters')/2/Math.cos(lat)
  const params={SERVICE:'WMS',REQUEST:'GetMap',VERSION:custom?'1.1.1':'1.3.0',[custom?'SRS':'CRS']:'EPSG:3857',LAYERS:layer,STYLES:'',WIDTH:800,HEIGHT:800,FORMAT:custom?'image/jpeg':'image/png',BBOX:[x-half,y-half,x+half,y+half].join(',')}
  for(const key of [...src.searchParams.keys()])if(Object.hasOwn(params,key.toUpperCase()))src.searchParams.delete(key)
  for(const [k,v] of Object.entries(params))src.searchParams.set(k,v)
  clearRoofImage()
  const ticket=requestId,picture=new Image()
  picture.referrerPolicy='no-referrer'
  credit.textContent='Luftbild wird geladen …'
  G('getImage').setAttribute('aria-busy','true')
  const fail=()=>{
   if(ticket!==requestId)return
   clearRoofImage()
   credit.textContent='Kein Luftbild erhalten. Bitte erneut versuchen, Standort prüfen oder ein eigenes Bild laden.'
   if(source.value==='ST')addGuide(credit,' <a href="https://www.lvermgeo.sachsen-anhalt.de/de/gdp-open-data.html" target="_blank" rel="noopener noreferrer">Open Data Sachsen-Anhalt ↗</a>')
  }
  timer=setTimeout(fail,25000)
  picture.onerror=fail
  picture.onload=()=>{
   if(ticket!==requestId)return
   if(picture.naturalWidth!==800||picture.naturalHeight!==800)return fail()
   clearTimeout(timer)
   G('getImage').removeAttribute('aria-busy')
   image=picture;points=[];canvas.hidden=false;canvas.width=canvas.height=800;draw()
   credit.innerHTML=custom?'Eigener Kartendienst':aerialCredit(provider)
  }
  picture.src=src.href
 }
 G('imageMeters').addEventListener('input',()=>{
  if(image instanceof Image||G('getImage').hasAttribute('aria-busy')){
   clearRoofImage()
   credit.textContent='Für den neuen Maßstab bitte erneut laden.'
  }
 })

 function targets(){
  const previous=G('roofTarget').value
  G('roofTarget').innerHTML=$$('.roof').map(r=>'<option value="'+r.dataset.roof+'">Dachfläche '+r.dataset.roof+'</option>').join('')
  if(G('rn'+previous))G('roofTarget').value=previous
  draw()
 }
 function draw(){
  if(!image)return
  ctx.drawImage(image,0,0,canvas.width,canvas.height)
  let sum=0
  ctx.beginPath()
  points.forEach(([x,y],i)=>{
   const [u,v]=points[(i+1)%points.length]
   sum+=x*v-u*y
   ctx.lineTo(x,y)
  })
  ctx.closePath();ctx.fillStyle='#beff6444';ctx.fill();ctx.strokeStyle='#bfff68';ctx.lineWidth=4;ctx.stroke()
  const pitch=nv('rn'+G('roofTarget').value)
  area=Math.abs(sum)/2*(nv('imageMeters')/canvas.width)**2/Math.cos(pitch*Math.PI/180)
  const factor=(nv('imageMeters')/canvas.width)**2/Math.cos(pitch*Math.PI/180)
  const holes=blocks.map(b=>b.poly)
  const error=obstacleError(draft,points,holes)
  if(kind&&!error)holes.push(draft)
  const reserved=holes.reduce((sum,h)=>sum+polygonArea(h)*factor,0)
  const usable=area-nv('blocked')-reserved
  const scale=canvas.width/nv('imageMeters')
  G('rowControls').hidden=false
  const layout=G('rowAuto').checked?optimizeLayout(points,scale,pitch,usable,holes):
   moduleLayout(points,scale,pitch,usable,Number(G('rowAngle').value),G('rowLandscape').checked,holes)
  if(G('rowAuto').checked)G('rowLandscape').checked=layout.landscape
  const modules=layout.rows.length
  if(G('rowAuto').checked)G('rowAngle').value=layout.degrees
  G('rowValue').textContent=hNum(layout.degrees)+'°'
  ctx.save()
  ctx.rotate(layout.angle)
  ctx.fillStyle='#135489bb'
  const gap=Math.min(1,layout.dx*.07,layout.dy*.07)
  for(const [x,y] of layout.rows)ctx.fillRect(x+gap,y+gap,layout.dx-2*gap,layout.dy-2*gap)
  ctx.restore()
  drawTools(factor,error)
  transfer=Math.floor(Math.min(usable,modules*2))
  G('takeArea').disabled=!!kind||crosses(points,points)||transfer<5||!(area>=10&&area<=400&&usable>=5&&usable<=area&&pitch>=0&&pitch<90&&nv('imageMeters')>0)
  G('drawArea').textContent=points.length<3?'Mindestens drei Dachpunkte setzen.':
   hNum(area)+' m² bei '+pitch+'° · '+hNum(reserved)+' m² eingezeichnete Sperrflächen · '+hNum(Math.max(0,usable))+' m² frei · ca. '+modules+' Module im '+(G('rowLandscape').checked?'Querformat':'Hochformat')+' · '+hNum(modules*2*nv('eta')/100)+' kWp bei rund 2 m² je Modul. Montageabstände vor Ort prüfen. '+
   (kind?'Vorschau · Sperrfläche übernehmen oder abbrechen.':G('takeArea').disabled?'Dachumriss prüfen. Erforderlich sind 10–400 m² Dachfläche und mindestens 5 m² belegbare Fläche.':
   'Übernahme mit '+transfer+' m². Unter Photovoltaik mit „Dach belegen“ die Leistung für alle Flächen setzen.')
 }
 G('takeArea').disabled=true
 G('aerial').onchange=async e=>{
  if(!e.target.files[0])return
  try{
   clearRoofImage()
   const ticket=requestId,bitmap=await createImageBitmap(e.target.files[0])
   if(ticket!==requestId){bitmap.close();return}
   credit.textContent='Eigener Bildausschnitt';image=bitmap;points=[]
   canvas.height=Math.round(800*image.height/image.width);canvas.hidden=false;draw()
  }catch{toast('Bild konnte nicht geöffnet werden.')}
 }
 canvas.onclick=e=>{if(!kind&&blocks.length)return;const r=canvas.getBoundingClientRect();(kind?draft:points).push([(e.clientX-r.left)*800/r.width,(e.clientY-r.top)*canvas.height/r.height]);draw()}
 G('undoPoint').onclick=()=>{points.pop();draw()}
 G('takeArea').onclick=()=>{
  const n=G('roofTarget').value
  changeValue('rf'+n,Math.round(area));changeValue('ru'+n,transfer)
  markSource('ru'+n,'Bildauswertung');markSource('ru'+n+'Area',transfer)
 }
 G('gebaeude').addEventListener('input',draw)
 new MutationObserver(targets).observe(G('roofs'),{childList:true})
 targets()
}
function setupHeat(){
 addGuide(field('heat'),'<details class="gFold"><summary>Wärmebedarf schätzen</summary><a href="#datenimport">Heizkostenabrechnung importieren →</a><p class="hint">Grobe Annahmen inkl. Warmwasser. Verbrauchswerte aus Abrechnung oder Energieausweis haben Vorrang.</p><label>Grundlage <select id="heatBasis" data-guide><option>Gebäude</option><option>Gas (kWh)</option><option>Öl (Liter)</option><option>Energieausweis (kWh/m²)</option></select></label>'+guideNum('fuel','Verbrauch bzw. Kennwert',0)+guideNum('util','Nutzungsgrad für Gas / Öl (%)',85,1,100)+guideButton('heatEstimate','Schätzung übernehmen')+'</details>','afterend')
 G('heatEstimate').onclick=()=>{
  const y=nv('baujahr'),area=nv('wohn'),fuel=nv('fuel')
  const space=[y<1980?170:y<2000?115:y<2010?80:50,180,110,65,35][G('zustand').selectedIndex]
  const heat=Math.round([area*space+nv('pers')*600,fuel*nv('util')/100,fuel*10*nv('util')/100,area*fuel][G('heatBasis').selectedIndex])
  if(heat<rules.heat.min||heat>rules.heat.max)return toast('Wärmebedarf außerhalb des Eingabebereichs. Bitte Angaben prüfen.')
  changeValue('heat',heat);markSource('heat','Schätzung')
 }
 addGuide(G('hpBox'),'<div id="heatOut"></div><div id="curveGuide"></div>')
}
function readWeek(){
 try{return JSON.parse($('#weekPlan')?.value||'[]')}catch{return []}
}
function renderWeek(){
 const week=readWeek()
 const days=['Mo','Di','Mi','Do','Fr','Sa','So']
 const base=[G('departure').selectedIndex,G('arrival').selectedIndex]
 const options=hour=>driveHours.map((h,i)=>'<option '+(hour===i?'selected':'')+'>'+h+'</option>').join('')
 G('weekGrid').innerHTML=Array.from({length:Math.min(4,nv('nev'))},(_,i)=>'<strong>Auto '+(i+1)+'</strong>'+days.map((d,j)=>{
  const [a,b]=week[i]?.[j]||base
  return '<div class="weekRow">'+d+[a,b].map((h,k)=>'<select aria-label="Auto '+(i+1)+' '+d+(k?' Rückkehr':' Abfahrt')+'" data-slot="'+[i,j,k].join(',')+'">'+options(h)+'</select>').join('')+'<span>'+driveHours.map((_,h)=>'<i class="'+((h-a+24)%24<(b-a+24)%24?'out':'in')+'"></i>').join('')+'</span></div>'
 }).join('')).join('')
}
function setupWeek(){
 addGuide(G('driveNote'),'<details class="gFold"><summary>Fahrprofile je Wochentag und Auto</summary><div class="gRow">'+['Pendeln','Homeoffice','Schicht','Zweitwagen','Täglich gleich'].map((v,i)=>guideButton('trip'+i,v)).join('')+'</div><p>Abfahrt und Rückkehr · Grün bedeutet zu Hause. Gleiche Zeiten stehen für ganztägige Verfügbarkeit. Kilometer und Verbrauch gelten pro Fahrzeug. Die 3D-Ansicht zeigt Auto 1. V2H vergleicht bei verschiedenen Zeiten eine gemeinsame Flotte mit dem Profil von Auto 1.</p><div id="weekGrid"></div></details>','afterend')
 addGuide(field('carMin'),guideNum('rangeMin','Reserve alternativ in km',0,0,1500)+guideButton('rangeApply','In Ladestand umrechnen'),'afterend')
 G('rangeApply').onclick=()=>{
  const pct=Math.ceil(nv('rangeMin')*nv('evc')/nv('carKwh'))
  if(pct>100||!Number.isFinite(pct))return toast('Reichweite übersteigt die Akkukapazität.')
  changeValue('carMin',pct)
 }
 for(let i=0;i<5;i++)G('trip'+i).onclick=()=>{
  const week=Array.from({length:Math.min(4,nv('nev'))},()=>Array.from({length:7},(_,d)=>[[7,18],[0,0],d%2?[14,22]:[6,14],[10,12]][i]))
  changeValue('weekPlan',i===4?'':JSON.stringify(week));renderWeek()
 }
 G('weekGrid').onchange=e=>{
  const [i,j,k]=e.target.dataset.slot.split(',').map(Number),week=readWeek()
  week[i]??=[];week[i][j]??=[G('departure').selectedIndex,G('arrival').selectedIndex]
  week[i][j][k]=e.target.selectedIndex;changeValue('weekPlan',JSON.stringify(week));renderWeek()
 }
}
setupGuide()
function sourceMap(){
 try{return JSON.parse(G('sources').value)}catch{return {}}
}
function markSource(id,origin){
 const map=sourceMap();map[id]=origin;G('sources').value=JSON.stringify(map)
}
function loanQuote(net){
 const principal=Math.max(0,net-nv('equity')),r=nv('interest')/1200,n=Math.round(nv('loanTerm')*12)
 if(n<=0)return null
 const payment=principal*(r?r/(1-(1+r)**-n):1/n)
 return {principal,payment,months:n}
}
function loanInfo(net,gain){
 if(!G('loan').checked)return ''
 const quote=loanQuote(net)
 if(!quote)return 'Laufzeit prüfen'
 const {principal,payment}=quote
 return '<p>Annuität ohne Gebühren · Kredit '+eur(principal)+' · Rate '+hMoney(payment)+'/Monat'+(gain==null?'':' · Ersparnis abzüglich Rate im ersten Jahr '+hMoney(gain/12-payment)+'/Monat')+'</p>'
}
function guideCosts(){
 const wall=G('hasWb').checked&&G('wallStatus').selectedIndex===1,pump=G('hasHp').checked&&G('hpStat').selectedIndex===1
 const grants=regionalFunding({k:nv('kwp'),c:nv('cap'),wall}).grants.concat(pump?pumpFunding().amount:0)
 let gross=0,net=0
 const rows=[['PV',nv('kwp'),'cPv','installPV'],['Speicher',nv('cap'),'cBat','installBat'],['Wallbox',+wall,'priceWall','installWall'],['Heizung',+pump,'pricePump','installPump']].map(([label,count,m,w],i)=>{
  const hardware=count*nv(m),install=count*nv(w),total=hardware+install
  gross+=total;net+=Math.max(0,total-(grants[i]||0))
  return '<tr><td>'+label+'</td><td>'+eur(hardware)+'</td><td>'+eur(install)+'</td><td>'+eur(total)+'</td></tr>'
 })
 const note='<p>Vorläufig ohne HEMS · Zuschüsse '+eur(gross-net)+' · Eigenanteil <b>'+eur(net)+'</b>'+(G('noLimit').checked?'':' · '+(net>nv('investLimit')?'Über Budget ':'Restbudget ')+eur(Math.abs(net-nv('investLimit'))))+'</p>'
 G('costBrief').innerHTML='<div class="tableWrap"><table class="tb"><tr><th>Neu</th><th>Material</th><th>Einbau</th><th>Gesamt</th></tr>'+rows.join('')+'</table></div>'+note
 G('loanNote').innerHTML=loanInfo(net)
 return note
}
function refreshGuide(){
 for(const k in guideSections)G('plan_'+k).setAttribute('aria-pressed',String(included(k)))
 for(const [i,a] of $$('#nav a').entries()){
  const id=modules[i].id
  const flag=G(id).querySelector('.bad')||id==='pv'&&!checkRoof()?'!':visitedSteps.has(id)?'✓':!included(id)?'–':''
  a.dataset.mark=flag
  a.title=flag==='!'?'Eingabe prüfen':flag==='✓'?'Geprüft':flag?'Optional':'Offen'
 }
 field('investLimit').hidden=G('noLimit').checked
 G('deductBox').hidden=!G('includesExtra').checked
 checkRoof()
 for(const [i,o] of Array.from(G('typ').options).entries())G('homeType'+i).setAttribute('aria-pressed',String(o.selected))
 const nPeople=nv('pers')
 const manual=G('manualLoads').checked
 const validPeople=Number.isInteger(nPeople)&&nPeople>=1&&nPeople<=12
 G('useEstimate').hidden=manual||usesHouseholdEstimate()||!validPeople
 G('kwhHint').textContent=manual?'Die eigenen Gerätewerte bestimmen den Verbrauch.':!validPeople?'Bitte 1 bis 12 Personen angeben.':
  (usesHouseholdEstimate()?'Automatischer Richtwert':'Eigener Verbrauch bleibt erhalten. Richtwert')+' für '+nPeople+' '+(nPeople===1?'Person':'Personen')+' · '+n0(householdEstimate(nPeople))+' kWh/Jahr ohne Wärmepumpe und E-Auto.'
 const openLoads=G('loadGuide').querySelector('details')?.open
 const loads=loadBreakdown()
 G('loadGuide').innerHTML='<p>Summe Haushalt · '+n0(loads.total)+' kWh'+(loads.manual?' · Änderung zur Basis '+n0(loads.total-nv('kwh'))+' kWh':'')+'</p>'+(loads.total/Math.max(1,nv('pers'))>2500||loads.total/Math.max(1,nv('pers'))<450?'<p class="warn">Verbrauch pro Person auffällig. Sind Heizung oder Auto enthalten?</p>':'')+'<details><summary>Verteilung auf Geräte</summary>'+appliances.map(([id,label])=>'<p>'+label+' · '+n0(loads.items[id].annual)+' kWh</p><meter min="0" max="'+Math.max(1,loads.total)+'" value="'+loads.items[id].annual+'"></meter>').join('')+'</details>'
 if(openLoads)G('loadGuide').querySelector('details').open=true
 G('moduleState').textContent=G('m14').value+' · Variable Netzentgelte wechseln zur Kombination 1 + 3. Ausschalten stellt die vorherige Auswahl wieder her.'
 const opts=window.G14?.opts
 if(opts){
  const valid=window.G14.has&&!missingSheet()
  G('moduleGuide').textContent=!valid?'Anlagendaten und Preisblatt prüfen.':opts.slice(0,2).map((o,i)=>o.l+' '+eur(o.v)+(i&&!G('separateMeter').checked?' (Zähler prüfen)':'')).join(' · ')+' pro Jahr vorläufig. Alle Varianten nach der Berechnung.'
 }
 G('controlsGuide').textContent='Mögliche Steuerung nach Freigabe · '+[included('wp')?'Wärmepumpe':'',included('wb')?'Laden und Phasenwechsel':'',nv('cap')||G('hasBat').checked?'Speicherladung':'',G('dyn').checked?'Strompreis':''].filter(Boolean).join(' · ')+'. Einspeiseregeln unter Photovoltaik.'
 G('liveValues').innerHTML='<p>'+hNum(nv('kwp'))+' kWp PV · '+hNum(nv('cap'))+' kWh Speicher neu</p><p>'+[included('wp')?'Wärmepumpe':'',included('wb')?'Wallbox':'',G('useHems').checked?'HEMS':''].filter(Boolean).join(' · ')+'</p>'+guideCosts()+'<div id="previewStats">Vorschau wird berechnet …</div>'
 const map=sourceMap()
 for(const label of $$('#form .fld')){
  const id=label.querySelector('input,select')?.id
  if(id)label.dataset.origin=map[id==='centPrice'?'preis':id]||''
 }
}
function setupGuideEvents(){
 const form=G('form')
 form.addEventListener('input',e=>{
  const id=e.target.dataset.r||e.target.id||''
  if(id==='departure'||id==='arrival')G('weekPlan').value=''
  if(['departure','arrival','nev'].includes(id))renderWeek()
  if(/^(ru\d+|eta)$/.test(id)){setVal('maxkwp',roofRated());G('extraRoof').checked=false}
  if((id==='kwp'||id==='cap')&&nv(id)>0)G(id==='kwp'?'skipPV':'skipBat').checked=false
  if(id==='centPrice'){
   field('centPrice').classList.toggle('bad',!check('preis'))
   G('priceNote').textContent=field('preis').querySelector('.msg').textContent
  }
  if(id==='nb')G('autoNB').value=''
  if(['lat','lng'].includes(id)){
   locationTouched=true
   if(readyForPlanning)queueMicrotask(autoOperator)
  }
  if(e.isTrusted&&id&&id!=='geoConsent'&&id!=='aerial')markSource(id==='centPrice'?'preis':id,'Eigene Angabe')
 })
 let pending
 for(const event of ['input','change','click'])form.addEventListener(event,e=>{
  if(e.target.closest('#places')||event==='click'&&!e.target.closest('button'))return
  clearTimeout(pending)
  pending=setTimeout(()=>{
   if(G('form').hidden)return
   if(e.target.dataset.del)setVal('maxkwp',roofRated())
   refreshGuide();queuePreview()
  },100)
 })
 G('addRoof').addEventListener('click',()=>setVal('maxkwp',roofRated()))
}
