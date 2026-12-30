// Local, conservative integration catalogue. Battery monitoring follows the hybrid inverter.
const hardware={
 pv:['Wechselrichter',{SMA:['Sunny Tripower 5.0 Smart Energy','Sunny Tripower 6.0 Smart Energy','Sunny Tripower 8.0 Smart Energy','Sunny Tripower 10.0 Smart Energy'],Fronius:['Symo GEN24 8.0 Plus','Symo GEN24 10.0 Plus']}],
 speicher:['Batteriespeicher',{BYD:['Battery-Box Premium HVS 7.7','Battery-Box Premium HVS 10.2','Battery-Box Premium HVS 12.8'],SMA:['Home Storage 6.5','Home Storage 9.8','Home Storage 13.1','Home Storage 16.4']}],
 wp:['Wärmepumpe',{Vaillant:['aroTHERM plus VWL /6','aroTHERM Split VWL /5'],Viessmann:['Vitocal 250-A','Vitocal 200-S','Vitocal 252-A']}],
 wb:['Wallbox',{'go-e':['Charger Gemini'],SMA:['eCharger EVC22-3AC-20'],Fronius:['Wattpilot (OCPP)']}]
}
const hwRefs={
 leafPV:'https://leaflet-hems.consolinno.de/1KL0001/v10.10/pv',
 leafF:'https://leaflet-hems.consolinno.de/1KL0001/v10.10/pv/fronius-hybrid',
 leafS:'https://leaflet-hems.consolinno.de/1KL0001/v10.00/pv/sma-hybrid',
 leafH:'https://leaflet-hems.consolinno.de/1KL0001/v10.10/warmepumpen',
 leafW:'https://leaflet-hems.consolinno.de/1KL0001/v10.10/wallboxen',
 sma:'https://files.sma.de/downloads/SMASmartHome-Compatibility-HM-20-TI-de-18.pdf',
 stp:'https://www.sma.de/produkte/hybrid-wechselrichter/sunny-tripower-smart-energy',
 cell:'https://files.sma.de/downloads/STPSE-Batteries-TI-de-12.pdf',
 byd:'https://www.fronius.com/de-de/germany/solarenergie/installateure-partner/technische-daten/alle-produkte/kompatible-batterien/kompatible-batterien/byd-battery-box-premium-hvshvm/byd-battery-box-premium-hvshvm',
 evS:'https://docs.evcc.io/de/meters/sma-smart-energy-hybrid-inverter/',
 evF:'https://docs.evcc.io/de/meters/fronius-symo-gen24-plus/',
 evG:'https://docs.evcc.io/en/chargers/go-e-charger-gemini/',
 evW:'https://docs.evcc.io/de/chargers/fronius-wattpilot-ocpp/',
 evC:'https://docs.evcc.io/en/chargers/sma-echarger-semp/',
 evV:'https://docs.evcc.io/de/heating/viessmann-heatpump-api/',
 cpS:'https://support.clever-pv.com/hc/de/articles/34326711822098-SMA',
 cpF:'https://support.clever-pv.com/hc/de/articles/34324522442258-Fronius',
 cpV:'https://support.clever-pv.com/hc/de/articles/34324674616978-Vaillant',
 cpH:'https://support.clever-pv.com/hc/de/articles/34324389949842-Viessmann',
 cpG:'https://support.clever-pv.com/hc/en-us/articles/34328173417362-Go-e-charger-v3-gemini'
}
const leafOrigin='https://leaflet-hems.consolinno.de'
const leafTypes={pv:'PV-Wechselrichter',hybrid:'Hybridsystem',ac:'AC-Speicher',wp:'Wärmepumpe',wb:'Wallbox'}
const leafFeatures={lan:'LAN / WLAN',bus:'RS485',relay:'Relais',phase:'Phasenumschaltung',ssg:'Solarspitzen (SSG)',lpc:'Bezugsbegrenzung (LPC)',lpp:'Einspeisebegrenzung (LPP)',dyn:'Dynamischer Tarif',pv:'PV-Überschuss'}
const initialHW=JSON.parse(JSON.stringify(hardware))
const leafChoices={pv:new Map(),speicher:new Map(),wp:new Map(),wb:new Map()}
const deviceTag=(brand,model)=>brand+'|'+model
function leafAdd(key,brand,model,row){
 const models=hardware[key][1][brand]??=[]
 if(!models.includes(model))models.push(model)
 leafChoices[key].set(deviceTag(brand,model),row)
}
for(const [i,row] of leafRows.entries()){
 row.ref='leafRow'+i
 hwRefs[row.ref]=leafOrigin+row.path
 const keys=row.type==='hybrid'?['pv','speicher']:row.type==='ac'?['speicher']:[row.type]
 for(const key of keys){
 for(const variant of row.variants){
 if(key==='speicher'&&variant.includes('PIKO MP'))continue
 const label=variant+(row.type==='hybrid'?' · Hybrid':row.type==='ac'?' · AC':'')
 leafAdd(key,row.make,label,row)
 }
 }
}
for(const [key,[,brands]] of Object.entries(initialHW)){
 for(const [b,models] of Object.entries(brands))for(const m of models){
 const alias=key==='pv'?(b==='Fronius'?'Fronius Hybrid':m.includes('10.0')?'SMA hybrid':null):key==='wp'&&b==='Vaillant'?'Vaillant':key==='wb'?(b==='go-e'?'go-e Charger':b==='SMA'?'SMA EV':null):null
 if(alias)leafAdd(key,b,m,leafRows.find(r=>r.brand===alias))
 }
}
function leafDevice(key){
 const item=selectedHardware(key)
 if(!item)return
 const direct=leafChoices[key].get(deviceTag(item.brand,item.model))
 if(direct)return direct
 const b=item.brand,m=item.model
 const alias=(key==='speicher'||key==='pv')?b==='SMA'&&m==='STP10.0-3SE-40'?'SMA hybrid':b==='Fronius'&&['Symo GEN24 Plus','Verto Plus'].includes(m)?'Fronius Hybrid':null:key==='wb'&&b==='go-e'&&m.startsWith('Charger V3 / Gemini')?'go-e Charger':null
 if(alias)return leafRows.find(r=>r.brand===alias)
}
function leafValues(row,model=''){
 const values={...row}
 if(row.brand==='Webasto'&&model)values.phase=model.startsWith('Next')?'nein':model.startsWith('Unite')?'ja (Unite)':row.phase
 return Object.entries(leafFeatures).filter(([k])=>values[k]!==undefined).map(([k,l])=>[l,values[k]])
}
function leafCard(r,model=''){
 const facts=leafValues(r,model).map(([k,v])=>'<span class="'+(v==='nein'?'no':v==='geplant'?'soon':'yes')+'">'+k+' · '+v+'</span>').join('')
 return '<b>Consolinno Leaflet · '+leafTypes[r.type]+'</b><div class="leafTags">'+facts+'</div>'+(r.note?'<p>'+r.note+'</p>':'')+'<a href="'+hwRefs[r.ref]+'" target="_blank" rel="noopener">Anschluss und Modellhinweise ↗</a>'
}
function leafDetails(){
 for(const key of hwKeys){
 const out=$('#leaf_'+key),item=selectedHardware(key),row=leafDevice(key)
 if(!out)continue
 out.hidden=!item
 out.innerHTML=!item?'':row?leafCard(row,item.model):key==='speicher'?'Batteriemodul: Die Leaflet-Funktionen richten sich nach dem angebundenen Wechselrichter.':'Keine direkte Modellzuordnung in der Leaflet-Liste. Regler und alternative Schnittstellen prüfen.'
 if(item)for(const i of [0,1,2]){
 const d=linked(i,key,item)
 if(d)out.insertAdjacentHTML('beforeend','<p><b>'+shortNames[i]+'</b> · '+deviceInfo(d)+' <a target="_blank" rel="noopener" href="'+hwRefs[d.ref]+'">Quelle ↗</a></p>')
 }
 }
}
function leafFit(){
 const rows=[],inv=leafDevice('pv'),cell=leafDevice('speicher'),pump=leafDevice('wp'),wall=leafDevice('wb')
 const capacity=nv('cap')+($('#hasBat').checked?nv('exBat'):0),hasCell=capacity>0
 const needHeat=$('#hasHp').checked&&nv('hemHeat')>0,needCar=$('#hasWb').checked&&nv('hemEV')>0
 const tariff=$('#dyn').checked||$('#variable').checked
 function add(key,ok,reason,r){
 const v=selectedHardware(key)
 rows.push({key,ok:!!ok,reason,ref:r?.ref,name:v?v.brand+' '+v.model:hardware[key][0]})
 }
 const label=(r,k)=>r[k]==='ja'?'ja':r[k]||'nicht ausgewiesen'
 const equipped=selectedHardware('speicher')
 let storage=null
 add('pv',inv,inv?'Einspeisebegrenzung: '+label(inv,'lpp')+(inv.brand==='WR ohne Kommunikation'?' · externer Zähler nötig':''):'Wechselrichter oder passende Schnittstelle auswählen',inv)
 if(hasCell){
 let msg='Speicher oder Hybridsystem auswählen'
 if(cell){
 const same=cell===inv&&$('#model_pv').value===$('#model_speicher').value
 if(cell.type==='ac'||same)storage=cell
 else msg='Hybridmodell muss mit der Wechselrichterauswahl übereinstimmen'
 }else if(equipped&&inv){
 const size=parseFloat(equipped.model.split(' ').pop())
 const match=(inv.brand==='SMA hybrid'&&/TRIPOWER|STP10\.0-3SE-40/i.test($('#model_pv').value))||(inv.brand==='Fronius Hybrid'&&equipped.brand==='BYD'&&/GEN24.*PLUS/i.test($('#model_pv').value))
 if(match&&Math.abs(size-capacity)<.051)storage=inv
 else msg='Batteriezuordnung und Gesamtkapazität prüfen'
 }
 if(storage)msg='Solarspitzen: '+label(storage,'ssg')+' · dynamischer Tarif: '+label(storage,'dyn')+' · LPC: '+label(storage,'lpc')
 add('speicher',storage,msg,storage||cell)
 }
 const heatSolar=pump?.pv==='ja',heatPrice=tariff&&pump?.dyn==='ja'
 if(needHeat)add('wp',heatSolar||heatPrice,pump?'PV-Überschuss: '+pump.pv+' · dynamischer Tarif: '+pump.dyn+' · LPC: '+pump.lpc+(!heatSolar&&!heatPrice?' · keine nutzbare Optimierung für diesen Tarif':''):'Anbindung oder passenden Regler auswählen',pump)
 if(needCar)add('wb',wall,wall?'Phasenumschaltung: '+leafValues(wall,$('#model_wb').value).find(([l])=>l==='Phasenumschaltung')[1]:'Wallbox nicht zugeordnet',wall)
 const canShift=!!(wantsReserve()&&storage?.ssg==='ja'&&inv)
 const phase=wall&&leafValues(wall,$('#model_wb').value).find(x=>x[0]==='Phasenumschaltung')?.[1]
 const switchable=!!(needCar&&nv('wbP')>=4.14&&$('#phaseAuto').checked&&(phase==='ja'||phase==='ja (Unite)'||phase==='ja (Gen3)'&&$('#genThree').checked&&!/1-phasig/.test($('#model_wb').value)))
 const grid=!!(storage?.dyn==='ja'&&tariff&&$('#gridAuto').checked)
 const lpp=!!(storage&&inv?.lpp==='ja'&&nv('lppDays'))
 const lpc=!!(needHeat&&pump?.lpc==='ja'&&nv('lpcDays'))
 const flexible=canShift||needCar||needHeat||grid||lpp
 const eligible=flexible&&rows.every(r=>r.ok)
 const status=!flexible?'Keine flexible Last':eligible?'Passend unter Bedingungen':rows.some(r=>r.ok)?'Teilweise belegt':'Nicht bestätigt'
 return {eligible,status,rows,canShift,heatSolar,heatPrice,switchable,grid,lpc,lpp,cellLpc:storage?.lpc==="ja"}
}
function leafCatalogue(){
 const el=$('#leafBrowser')
 el.innerHTML='<summary>Consolinno-Gerätekatalog · '+leafRows.length+' Einträge</summary><p>Offizielle <a href="'+leafOrigin+'/1KL0001/v10.10" target="_blank" rel="noopener">Kompatibilitätsliste v10.10 ↗</a>. Die Einträge umfassen Modelle, Baureihen und Schnittstellen. Wähle dein Gerät im jeweiligen Kapitel aus.</p><div class="f"><label class="fld">Suche<span class="in"><input type="text" placeholder="Hersteller oder Modell" id="leafQuery"></span></label>'+sel('leafKind','Geräteart',['Alle Geräte',...Object.values(leafTypes)],'Alle Geräte')+sel('leafFeature','Unterstützte Funktion',['Alle Funktionen',...Object.values(leafFeatures)],'Alle Funktionen')+'</div><p id="leafCount"></p><div id="leafList"></div>'
 function render(){
 const q=$('#leafQuery').value.toLowerCase().trim(),kind=Object.keys(leafTypes)[$('#leafKind').selectedIndex-1],feature=Object.keys(leafFeatures)[$('#leafFeature').selectedIndex-1]
 const list=leafRows.filter(r=>(!kind||r.type===kind)&&(!feature||r[feature]&&!['nein','geplant'].includes(r[feature]))&&[r.brand,r.make,r.model,...r.variants].join(' ').toLowerCase().includes(q))
 $('#leafCount').textContent=list.length+' von '+leafRows.length+' Einträgen'
 $('#leafList').innerHTML=list.map(r=>'<details class="as"><summary>'+r.make+' · '+r.model+' · '+leafTypes[r.type]+'</summary>'+leafCard(r)+'<p>'+r.variants.join(' · ')+'</p><a href="#'+(r.type==='hybrid'?'pv':r.type==='ac'?'speicher':r.type)+'">Zur Geräteauswahl →</a></details>').join('')
 }
 $('#leafQuery').oninput=render;$('#leafKind').onchange=render;$('#leafFeature').onchange=render
 el.ontoggle=()=>{if(el.open)render()}
}

const shortNames=['evcc','clever-PV','SMA','Eigenes Angebot','Consolinno']
const canonical=s=>s.toLowerCase().replace(/[^a-z0-9äöü+]/g,'')
const lookup=new Map()
const code=(i,k,b,m)=>[i,k,canonical(b),canonical(m)].join('|')
for(const [id,[i,k,b,m,f,url,n]] of moreDevices.entries()){
 const brands=hardware[k][1]
 const brand=Object.keys(brands).find(x=>canonical(x)===canonical(b))||b
 const list=brands[brand]??=[]
 const model=list.find(x=>canonical(x)===canonical(m))||m
 if(!list.includes(model))list.push(model)
 const ref='catalog'+id
 hwRefs[ref]=url
 lookup.set(code(i,k,b,m),{i,k,b:brand,m:model,f,ref,n})
}
function linked(i,k,item){
 if(!item)return
 const {brand:b,model:m}=item
 const find=(model,brand=b)=>lookup.get(code(i,k,brand,model))
 const direct=find(m)
 if(direct)return direct
 const energy=m.match(/Sunny Tripower (5|6|8|10)\.0 Smart Energy/i)||m.match(/STP\s?(5|6|8|10)\.0-3SE-40/i)
 if(k==='pv'||k==='speicher'){
 if(i===2&&b==='SMA'&&energy)return find('STP'+energy[1]+'.0-3SE-40')
 if(i===0){
 if(b==='SMA'&&(energy||/^SBSE/.test(m)))return find('Smart Energy Hybrid-Wechselrichter')
 if(b==='Fronius'&&/SYMO GEN24.*PLUS/i.test(m))return find('Symo GEN24 Plus')
 if(b==='Fronius'&&/VERTO PLUS/i.test(m))return find('Verto Plus')
 if(b==='RCT'&&/POWER STORAGE DC/.test(m))return find('Power')
 }
 if(i===1&&((b==='SMA'&&energy)||(b==='Fronius'&&/GEN24|VERTO/i.test(m))||leafChoices[k].has(deviceTag(b,m)))){
 const r=find('Herstelleranbindung · Modell prüfen')
 if(r)return {...r,n:'Herstelleranbindung · genaue Modellfreigabe prüfen · '+r.n}
 }
 }
 if(k==='wb'){
 if(i===1&&b==='go-e'&&/^Charger (Gemini|V3)( \(OCPP\))?$/.test(m))return find('Charger V3 / Gemini (via '+(m.includes('OCPP')?'OCPP':'Cloud')+')')
 if(i===1&&b==='Fronius'&&/Wattpilot/i.test(m))return find('Watt Pilot')
 if(i===0&&b==='Fronius'&&m==='Watt Pilot')return find('Wattpilot (OCPP)')
 if(i===0&&b==='SMA'&&m.includes('EVC22-3AC-20'))return find('eCharger (SEMP)')
 if(i===0&&b==='SMA'&&m.includes('EVC22-3AC-10'))return find('EV Charger (SEMP)')
 if(i===0&&b==='go-e'&&m.includes('V3 / Gemini'))return find('Charger Gemini'+(m.includes('OCPP')?' (OCPP)':''))
 }
 if(k==='wp'){
 if(i===0&&b==='Vaillant'&&m.includes('aroTHERM plus'))return find('aroTHERM plus (EEBus)')
 if(i===0&&b==='Viessmann'&&m.startsWith('Vitocal'))return find('Heatpump (API)')
 if(i===1&&b==='Vaillant'&&/aroTHERM|flexoTHERM|flexoCOMPACT/.test(m))return find('alle Vaillant Wärmepumpen mit Internetmodul in Deutschland')
 if(i===1&&b==='Viessmann'&&m.startsWith('Vitocal'))return find('alle mit ViCare verbundenen Wärmepumpen')
 if(i===1&&b==='Bosch')return find(m.replace(' (EEBus)',''))
 if(i===0&&b==='Bosch')return find(m+' (EEBus)')
 }
}
function deviceInfo(d){
 return [d.m,d.n,d.f.includes('P')?'Phasenwechsel':'',d.f.includes('G')?'Batteriesteuerung · Netzladefreigabe prüfen':'',d.f.includes('S')?'Prognoseladung':''].filter(Boolean).join(' · ')
}
function moreCatalogue(){
 const panel=$('#moreBrowser')
 panel.innerHTML='<summary>Gerätekatalog · evcc, clever-PV und SMA</summary><p>Durchsuche Messschnittstellen, Baureihen und Modelle. Wähle die Geräte in den jeweiligen Schritten aus. Die Listen sind lokal gespeichert. Einzelne Modelle erscheinen in mehreren Kategorien. Nimm bei einem Hybridgerät möglichst dieselbe Schnittstelle für PV und Speicher.</p><div class="f">'+sel('otherSystem','System',['Alle Systeme',...shortNames.slice(0,3)],'Alle Systeme')+sel('otherType','Kategorie',['Alle Kategorien',...hwKeys.map(k=>hardware[k][0])],'Alle Kategorien')+'<label>Suche<input type="search" id="otherQuery" placeholder="Modell oder Funktion"></label></div><p id="otherCount"></p><div id="otherList" style="max-height:24rem;overflow:auto"></div><p>Funktionsnachweise · <a target="_blank" rel="noopener" href="https://docs.evcc.io/de/features/battery/">evcc</a> · <a target="_blank" rel="noopener" href="https://clever-pv.com/de/batteriespeicher/">clever-PV</a> · <a target="_blank" rel="noopener" href="https://files.sma.de/downloads/DynTarif-BA-de-13.pdf">SMA</a></p>'
 function render(){
 const i=$('#otherSystem').selectedIndex-1,k=hwKeys[$('#otherType').selectedIndex-1],q=canonical($('#otherQuery').value)
 const found=[...lookup.values()].filter(d=>(i<0||i===d.i)&&(!k||k===d.k)&&canonical(d.b+deviceInfo(d)).includes(q))
 $('#otherCount').textContent=found.length+' Gerätezuordnungen'
 $('#otherList').innerHTML=found.map(d=>'<p><b>'+shortNames[d.i]+' · '+d.b+'</b> · <a href="#'+d.k+'">'+hardware[d.k][0]+'</a><br>'+deviceInfo(d)+' <a target="_blank" rel="noopener" href="'+hwRefs[d.ref]+'">Quelle ↗</a></p>').join('')
 }
 $('#otherQuery').oninput=render;$('#otherType').onchange=render;$('#otherSystem').onchange=render
 panel.ontoggle=()=>{if(panel.open)render()}
}

const hwKeys=Object.keys(hardware)
moreCatalogue()
leafCatalogue()
function populateModels(key,value=''){
 const brand=$('#brand_'+key).value,model=$('#model_'+key),list=hardware[key][1][brand]||[]
 model.innerHTML=['Noch offen / anderes Modell',...list].map(n=>'<option>'+n+'</option>').join('')
 model.selectedIndex=list.indexOf(value)+1
 model.disabled=!list.length
}
for(const key of hwKeys){
 const [title,makes]=hardware[key]
 const container=$(key==='wp'?'#hpBox':key==='wb'?'#wbBox':'#'+key)
 container.insertAdjacentHTML('beforeend','<div class="sub hwFields"><h3>'+title+' · Geräteauswahl</h3><div class="f">'+sel('brand_'+key,'Hersteller',['Noch offen / anderer Hersteller',...Object.keys(makes).sort((a,b)=>a.localeCompare(b,'de'))],'Noch offen / anderer Hersteller')+sel('model_'+key,'Modell oder Baureihe',['Noch offen / anderes Modell'],'Noch offen / anderes Modell')+'</div><p class="hint">'+(key==='speicher'?'BYD HVS und SMA Home Storage setzen die Kapazität automatisch. Bei Hybridsystemen und AC-Speichern bitte die Kapazität selbst eintragen.':'Die Auswahl dient der HEMS-Prüfung. Leistungswerte und Verbrauch bitte separat eintragen.')+' <a href="#hems">HEMS prüfen →</a></p></div>')
 populateModels(key)
 container.querySelector('.hwFields').insertAdjacentHTML('beforeend','<div class="leafInfo" hidden id="leaf_'+key+'"></div>')
 $('#brand_'+key).onchange=()=>{populateModels(key);leafDetails()}
}
$('#model_speicher').onchange=()=>{
 const el=$('#model_speicher')
 if(el.selectedIndex>0&&initialHW.speicher[1][$('#brand_speicher').value]?.includes(el.value)&&(!$('#hasBat').checked||nv('cap')>0)){
 setVal('cap',parseFloat(el.value.split(' ').pop()))
 $('#cap').dispatchEvent(new Event('input',{bubbles:true}))
 }
}
$('#leaf_speicher').insertAdjacentHTML('beforebegin','<button class="btn" type="button" id="leafCopy" hidden>Hybridsystem aus Photovoltaik übernehmen</button>')
$('#leafCopy').onclick=()=>{
 const id=selectedHardware('pv')
 if(!id)return
 $('#brand_speicher').value=id.brand
 populateModels('speicher',id.model)
 $('#model_speicher').dispatchEvent(new Event('change',{bubbles:true}))
}
function selectedHardware(key){
 const brand=$('#brand_'+key).value,model=$('#model_'+key).value
 return hardware[key][1][brand]?.includes(model)?{brand,model}:null
}
function hardwareFit(index){
 if(index===4)return leafFit()
 const rows=[],inv=selectedHardware('pv'),cell=selectedHardware('speicher'),pump=selectedHardware('wp'),wall=selectedHardware('wb')
 const capacity=nv('cap')+($('#hasBat').checked?nv('exBat'):0)
 const needHeat=$('#hasHp').checked&&nv('hemHeat')>0,needCar=$('#hasWb').checked&&nv('hemEV')>0
 const match=(k,d)=>linked(index,k,d)
 function add(key,item,d,reason){
 rows.push({key,ok:!!d,reason:reason||(d?deviceInfo(d):item?'Keine bestätigte Zuordnung':'Modell auswählen'),ref:d?.ref,name:item?item.brand+' '+item.model:hardware[key][0]})
 }
 const pv=match('pv',inv),hp=needHeat&&match('wp',pump),wb=needCar&&match('wb',wall)
 add('pv',inv,pv)
 let bat
 if(capacity>0){
 const module=cell&&initialHW.speicher[1][cell.brand]?.includes(cell.model)
 const paired=match('speicher',inv)
 let warning
 if(module){
 if(Math.abs(capacity-parseFloat(cell.model.split(' ').pop()))>.051)warning='Kapazität entspricht nicht dem gewählten Modul'
 else if(inv?.brand==='SMA'&&/Tripower.*Smart Energy|3SE-40/i.test(inv.model)||inv?.brand==='Fronius'&&cell.brand==='BYD'&&/GEN24.*Plus/i.test(inv.model))bat=paired
 }else{
 bat=match('speicher',cell)
 if(bat&&match('pv',cell)&&(!paired||paired.ref!==bat.ref)){bat=null;warning='Für ein Hybridsystem denselben Wechselrichter wählen'}
 }
 add('speicher',cell,bat,warning)
 }
 if(needHeat)add('wp',pump,hp)
 if(needCar)add('wb',wall,wb)
 const tariff=$('#dyn').checked||$('#variable').checked
 const grid=!!(bat?.f.includes('G')&&tariff&&$('#gridAuto').checked)
 const canShift=!!(bat?.f.includes('S')&&wantsReserve())
 const switchable=!!(wb&&wb.f.includes('P')&&$('#phaseAuto').checked&&nv('wbP')>=4.14)
 const flexible=needHeat||needCar||canShift||grid
 const eligible=flexible&&rows.every(r=>r.ok)
 const status=!flexible?'Keine flexible Last':eligible?'Passend unter Bedingungen':rows.some(r=>r.ok)?'Teilweise belegt':'Nicht bestätigt'
 return {eligible,status,rows,canShift,switchable,grid,heatSolar:!!hp,heatPrice:!!hp&&tariff&&index!==2}
}
function fitMarkup(){
 return '<h3>Kompatibilität deiner Anlage</h3><div class="hwCards">'+managers.map((m,i)=>{if(i===3)return "";
 const f=hardwareFit(i)
 return '<div class="dv"><b>'+productLink(m)+'</b><p class="st '+(f.eligible?'':'w')+'">'+f.status+'</p>'+f.rows.map(r=>'<p><a href="#'+r.key+'">'+r.name+'</a><br>'+(r.ok?'✓ ':'? ')+r.reason+(r.ref?' <a href="'+hwRefs[r.ref]+'" target="_blank" rel="noopener">Quelle ↗</a>':'')+'</p>').join('')+'</div>'
 }).join('')+'</div><p class="hint">Lokale Listen von evcc, clever-PV, SMA (TI-de-18) und Consolinno (Leaflet v10.10). AC-Speicher werden separat geprüft, Hybridgeräte als System. Die allgemeine Gerätefreigabe ersetzt keine Batterie- oder Firmwarefreigabe. Geprüft werden Messdaten und die gewünschten Steuerfunktionen. Bei 0 % entfällt die jeweilige Steuerung. Eine fehlende Bestätigung bedeutet keine nachgewiesene Inkompatibilität. Firmware, Zähler, Zugänge und Freigaben vor dem Kauf prüfen.</p>'
}

