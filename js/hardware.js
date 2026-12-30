// Read-only reference catalogues.
const hardware={pv:['Wechselrichter'],speicher:['Batteriespeicher'],wp:['Wärmepumpe'],wb:['Wallbox']}
const hwRefs={}
const leafOrigin='https://leaflet-hems.consolinno.de'
const leafTypes={pv:'PV-Wechselrichter',hybrid:'Hybridsystem',ac:'AC-Speicher',wp:'Wärmepumpe',wb:'Wallbox'}
const leafFeatures={lan:'LAN / WLAN',bus:'RS485',relay:'Relais',phase:'Phasenumschaltung',ssg:'Solarspitzen (SSG)',lpc:'Bezugsbegrenzung (LPC)',lpp:'Einspeisebegrenzung (LPP)',dyn:'Dynamischer Tarif',pv:'PV-Überschuss'}
for(const [i,row] of leafRows.entries()){
 row.ref='leafRow'+i
 hwRefs[row.ref]=leafOrigin+row.path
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
function leafCatalogue(){
 const el=$('#leafBrowser')
 el.innerHTML='<summary>Consolinno-Gerätekatalog · '+leafRows.length+' Einträge</summary><p>Offizielle <a href="'+leafOrigin+'/1KL0001/v10.10" target="_blank" rel="noopener">Kompatibilitätsliste v10.10 ↗</a>. Die Einträge umfassen Modelle, Baureihen und Schnittstellen.</p><div class="f"><label class="fld">Suche<span class="in"><input type="text" placeholder="Hersteller oder Modell" id="leafQuery"></span></label>'+sel('leafKind','Geräteart',['Alle Geräte',...Object.values(leafTypes)],'Alle Geräte')+sel('leafFeature','Unterstützte Funktion',['Alle Funktionen',...Object.values(leafFeatures)],'Alle Funktionen')+'</div><p id="leafCount"></p><div id="leafList"></div>'
 function render(){
 const q=$('#leafQuery').value.toLowerCase().trim(),kind=Object.keys(leafTypes)[$('#leafKind').selectedIndex-1],feature=Object.keys(leafFeatures)[$('#leafFeature').selectedIndex-1]
 const list=leafRows.filter(r=>(!kind||r.type===kind)&&(!feature||r[feature]&&!['nein','geplant'].includes(r[feature]))&&[r.brand,r.make,r.model,...r.variants].join(' ').toLowerCase().includes(q))
 $('#leafCount').textContent=list.length+' von '+leafRows.length+' Einträgen'
 $('#leafList').innerHTML=list.map(r=>'<details class="as"><summary>'+r.make+' · '+r.model+' · '+leafTypes[r.type]+'</summary>'+leafCard(r)+'<p>'+r.variants.join(' · ')+'</p></details>').join('')
 }
 $('#leafQuery').oninput=render;$('#leafKind').onchange=render;$('#leafFeature').onchange=render
 el.ontoggle=()=>{if(el.open)render()}
}

const shortNames=['evcc','clever-PV','SMA','Eigenes Angebot','Consolinno']
const canonical=s=>s.toLowerCase().replace(/[^a-z0-9äöü+]/g,'')
const lookup=new Map()
const code=(i,k,b,m)=>[i,k,canonical(b),canonical(m)].join('|')
for(const [id,[i,k,b,m,f,url,n]] of moreDevices.entries()){
 const ref='catalog'+id
 hwRefs[ref]=url
 lookup.set(code(i,k,b,m),{i,k,b,m,f,ref,n})
}
function deviceInfo(d){
 return [d.m,d.n,d.f.includes('P')?'Phasenwechsel':'',d.f.includes('G')?'Batteriesteuerung · Netzladefreigabe prüfen':'',d.f.includes('S')?'Prognoseladung':''].filter(Boolean).join(' · ')
}
function moreCatalogue(){
 const panel=$('#moreBrowser')
 panel.innerHTML='<summary>Gerätekatalog · evcc, clever-PV und SMA</summary><p>Durchsuche Messschnittstellen, Baureihen und Modelle. Die Listen sind lokal gespeichert. Einzelne Modelle erscheinen in mehreren Kategorien. Nimm bei einem Hybridgerät möglichst dieselbe Schnittstelle für PV und Speicher.</p><div class="f">'+sel('otherSystem','System',['Alle Systeme',...shortNames.slice(0,3)],'Alle Systeme')+sel('otherType','Kategorie',['Alle Kategorien',...hwKeys.map(k=>hardware[k][0])],'Alle Kategorien')+'<label>Suche<input type="search" id="otherQuery" placeholder="Modell oder Funktion"></label></div><p id="otherCount"></p><div id="otherList" style="max-height:24rem;overflow:auto"></div><p>Funktionsnachweise · <a target="_blank" rel="noopener" href="https://docs.evcc.io/de/features/battery/">evcc</a> · <a target="_blank" rel="noopener" href="https://clever-pv.com/de/batteriespeicher/">clever-PV</a> · <a target="_blank" rel="noopener" href="https://files.sma.de/downloads/DynTarif-BA-de-13.pdf">SMA</a></p>'
 function render(){
 const i=$('#otherSystem').selectedIndex-1,k=hwKeys[$('#otherType').selectedIndex-1],q=canonical($('#otherQuery').value)
 const found=[...lookup.values()].filter(d=>(i<0||i===d.i)&&(!k||k===d.k)&&canonical(d.b+deviceInfo(d)).includes(q))
 $('#otherCount').textContent=found.length+' Gerätezuordnungen'
 $('#otherList').innerHTML=found.map(d=>'<p><b>'+shortNames[d.i]+' · '+d.b+'</b> · '+hardware[d.k][0]+'<br>'+deviceInfo(d)+' <a target="_blank" rel="noopener" href="'+hwRefs[d.ref]+'">Quelle ↗</a></p>').join('')
 }
 $('#otherQuery').oninput=render;$('#otherType').onchange=render;$('#otherSystem').onchange=render
 panel.ontoggle=()=>{if(panel.open)render()}
}

const hwKeys=Object.keys(hardware)
moreCatalogue()
leafCatalogue()
