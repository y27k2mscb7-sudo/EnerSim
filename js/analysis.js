// Supplementary scenarios leave the project, tariffs and active meter profiles intact.
function riskFlow({life,net,gain,powerDiff,rise,effects=[],discount,replacement,year,price=1}){
 let balance=-net,present=-net
 const rows=[]
 for(let i=0;i<life;i++){
  const factor=price*(1+rise)**i
  const aging=effects[i]||{purchase:0,feed:0,cost:0}
  const cash=gain+powerDiff*(factor-1)+aging.purchase*factor+aging.feed-aging.cost-(i+1===year?replacement:0)
  balance+=cash;present+=cash/(1+discount)**(i+1)
  rows.push({cash,balance,present})
 }
 return {balance,present,rows}
}
function compareIntervals(series,model){
 let measured=0,expected=0,error=0
 if(series.start<0||series.start+series.data.length>model.length||!series.data.length)return null
 for(let i=0;i<series.data.length;i++){
  const actual=series.data[i],value=model[series.start+i]
  measured+=actual;expected+=value;error+=Math.abs(actual-value)
 }
 return {measured,expected,delta:expected-measured,percent:measured?(expected/measured-1)*100:null,mae:error/series.data.length}
}
function analysisTable(headers,rows){
 return '<div class="hemTable" tabindex="0"><table class="tb"><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
function intervalTrace(quarters){
 const trace=Object.fromEntries(['pv','cut','l','g','s','charge','dis','feed'].map(k=>[k,new Float64Array(H)]))
 return {...trace,quarters}
}
function intervalChart(trace,start){
 const keys=['load','pv','grid'],colors=['#e1922d','#36ad7b','#6895da']
 const peak=Math.max(.001,...keys.map(k=>Math.max(...trace[k].subarray(start,start+96))))
 const lines=keys.map((key,i)=>{
  const points=Array.from(trace[key].subarray(start,start+96),(v,j)=>[35+j*6,130-110*v/peak].join(','))
  return '<polyline points="'+points.join(' ')+'" fill="none" stroke="'+colors[i]+'" stroke-width="2.4"/>'
 })
 return '<svg viewBox="0 0 640 160" role="img" aria-label="Tagesverlauf in Wattstunden pro Viertelstunde" style="width:100%;display:block"><g fill="currentColor" font-size="12"><text x="35" y="13">'+n0(peak*1000)+' Wh</text>'+
  [0,6,12,18,24].map(h=>'<text x="'+(35+h*24)+'" y="150" text-anchor="middle">'+h+' Uhr</text>').join('')+
  '</g><path d="M35 20V130H611" fill="none" stroke="currentColor" opacity=".3"/>'+lines.join('')+'</svg>'+
  ['Verbrauch','PV','Netzbezug'].map((name,i)=>'<span style="border-left:4px solid '+colors[i]+';padding:0 10px 0 5px">'+name+'</span>').join('')
}
function measurementCheck(sys){
 if(!window.projectMeasurements?.active())return '<p>Für einen Soll-Ist-Vergleich unter <a href="#datenimport">Messdaten</a> Verbrauch, Netzbezug oder PV als CSV laden. Auch Teilzeiträume sind möglich.</p>'
 const {pv,load}=window.projectMeasurements.capture()
 const original={tot,wp,pk}
 try{
  tot={...tot,measuredLoad:null}
  const weather=tot.outdoor&&tot.weatherInput
  if(weather){
   const {sites,roofs,area,annual}=weather
   wp=new Float64Array(H);pk=new Float64Array(H)
   stationProfiles(sites,roofs,area,annual,2025)
   if(sys.wp&&tot.thermal)wp=heatYear(heatParameters(tot.outdoor)).power
  }else pk=tot.modelPV
  tot.intervals={load:splitHours(tot.modelLoad),pv:splitHours(pk)}
  const quarters={grid:new Float64Array(4*H),load:new Float64Array(4*H),pv:new Float64Array(4*H)}
  sim(sys,intervalTrace(quarters))
  const rows=[],notes=[]
  for(const [name,series,values] of [[load?.grid?'Netzbezug':'Verbrauch',load,load?.grid?quarters.grid:quarters.load],['PV',pv,quarters.pv]]){
   if(!series)continue
   const c=compareIntervals(series,values)
   if(c&&c.percent!==null&&Math.abs(c.percent)>=10){
    const reason=name==='PV'?'Ausrichtung, Verschattung und Wechselrichter prüfen.':name==='Verbrauch'?'Prüfe, ob Wärmepumpe und Fahrzeug im Jahresverbrauch schon enthalten sind.':'Prüfe die Batterieeinstellungen und den Umfang der angeschlossenen Verbraucher.'
    notes.push(name+' liegt im Modell '+hNum(Math.abs(c.percent))+' % '+(c.percent>0?'höher':'niedriger')+'. '+reason)
   }
   if(c)rows.push([name,series.data.length,hNum(c.measured),hNum(c.expected),hNum(c.delta),c.percent===null?'–':hNum(c.percent)+' %',n0(c.mae*1000)])
  }
  return analysisTable(['Reihe','Intervalle','Ist kWh','Modell kWh','Differenz kWh','Abweichung','Ø absolut Wh'],rows)+
   notes.map(note=>'<p>'+note+'</p>').join('')+
   '<p>Nur identische Viertelstunden 2025, ohne Hochrechnung. Modell minus Messung, mit den geplanten Anlagen ohne HEMS und ohne importierte Zeitprofile. Jahresverbrauch, Komponenten und Leistung können aus dem Import stammen. Für eine unabhängige Prüfung die ursprünglichen Planwerte und „Nur Rückblick“ verwenden.</p>'+
   (pv?.rating&&Math.abs(pv.rating-sys.kwp)>.01?'<p>Die PV-Leistung des Imports weicht von der geplanten Leistung ab.</p>':'')
 }finally{({tot,wp,pk}=original)}
}
// Final crossing of the nominal balance. A later replacement can undo an earlier crossing.
function lastingPayback(net,rows){
 let last=rows.length-1
 while(last>=0&&rows[last].balance>=-.005)last--
 if(last===rows.length-1)return null
 const debt=last<0?net:-rows[last].balance
 if(debt<.005)return 0
 return last+1+Math.min(1,debt/rows[last+1].cash)
}
function jointScenarios(base,gross,weather,selected){
 const current=weather.find(w=>w.year===selected)
 const usable=weather.filter(w=>!w.missing)
 const years=current&&usable.length>=2?[current,...usable.filter(w=>w!==current)]:[current]
 const results=[]
 for(const w of years){
  const gain=(w?.saving||0)-(current?.saving||0)
  const power=(w?.power||0)-(current?.power||0)
  for(const price of [.8,1,1.2])for(const change of [-.1,0,.1]){
   const net=Math.max(0,base.net+gross*change)
   const flow=riskFlow({...base,net,price,gain:base.gain+gain,powerDiff:base.powerDiff+power})
   results.push({year:w?.year,price,change,net,gainDelta:gain,powerDelta:power,balance:flow.balance,pay:lastingPayback(net,flow.rows)})
  }
 }
 const middle=results.find(x=>x.year===current?.year&&x.price===1&&!x.change)
 results.sort((a,b)=>(a.pay??Infinity)-(b.pay??Infinity)||b.balance-a.balance)
 return [results[0],middle,results.at(-1)].map((item,i)=>({...item,label:['Optimistisch','Deine Modellannahmen','Konservativ'][i]}))
}
// Keep the selected assumptions even when the project lifetime differs from the chart.
function scenarioLines(base,scenarios){
 return scenarios.map(({label,net,price,gainDelta,powerDelta})=>{
  const {rows}=riskFlow({...base,life:20,net,price,gain:base.gain+gainDelta,powerDiff:base.powerDiff+powerDelta})
  return {name:label,data:[-net,...rows.map(row=>row.balance)],cross:lastingPayback(net,rows)??-1}
 })
}
function dataQuality(s){
 const origin=sourceMap()||{},b=s.budget,rows=[]
 const source=id=>origin[id]||(String(blankProject[id])===G(id).value?'Standardwert':'Übernommen oder angepasst')
 const add=(name,value,note,step,known=false)=>rows.push({name,value,note,step,known})
 const measured=!!tot.meterLoad
 add('Haushaltsstrom',measured?'Messreihe aktiv':G('manualLoads').checked?'Geräteprofil':source('kwh'),
  measured?(tot.intervals?'Viertelstunden aus dem Import.':'Für die Stundenrechnung zusammengefasst.'):
  'Zeitverlauf modelliert. Für mehr Genauigkeit ein vollständiges Verbrauchsjahr als CSV für die Planung übernehmen.','datenimport',measured)
 add('Wetter',tot.weather,tot.outdoor?'Temperatur und Strahlung aus Stationsdaten, auf den Standort übertragen.':'Standort prüfen. Es wird ein Ersatzprofil verwendet.','standort',!!tot.outdoor&&!tot.missingMonths)
 if(s.kwp){
  const roofs=$$('.roof').map(r=>'ru'+r.dataset.roof).filter(id=>nv(id)>0)
  const drawn=roofs.filter(id=>origin[id]==='Bildauswertung'&&Number(origin[id+'Area'])===nv(id)).length
  add('Nutzbare Dachfläche',drawn?drawn+' von '+roofs.length+' Flächen im Bild vermessen':roofs.some(id=>origin[id]||source(id)!=='Standardwert')?'Eingabe oder Übernahme':'Standardwerte',
   'Flächen, Maßstab, Hindernisse und Verschattung am Dach prüfen.','gebaeude')
  add('PV-Erzeugung',tot.meterPV?'Messprofil je kWp':'Dachmodell',tot.meterPV?'Auf die geplante Leistung skaliert. Ausrichtung der Erweiterung prüfen.':'Ausrichtung, Neigung und Verluste mit dem Belegungsplan abgleichen.','pv',!!tot.meterPV)
 }
 if(s.hp)add('Wärmebedarf',source('heat'),newConstruction()?'Mit dem Energiebedarf aus der Gebäudeplanung abgleichen.':'Letzte Heizkostenabrechnung einlesen und Warmwasseranteil prüfen.',newConstruction()?'wp':'datenimport')
 const priceIds=[['cPv','installPV'],['cBat','installBat'],['priceWall','installWall'],['pricePump','installPump']].flatMap((ids,i)=>b.items[i].gross?ids:[])
 const standard=priceIds.filter(id=>source(id)==='Standardwert').length
 add('Anschaffung und Einbau',!b.totals.gross?'Keine Neuinvestition':G('offerOrigin').value?'Angebotsplanung':standard?'Richtwerte enthalten':'Übernommen oder angepasst',
  b.totals.gross?'Material, Montage und ggf. HEMS mit dem Angebot abgleichen. Aufteilungen können geschätzt sein.':'Bei Erweiterung auch Montage eintragen.','wirt')
 add('Regionale Förderung',b.region.total?'Schätzung enthalten':b.region.grants.some(Boolean)?'Eigener Betrag':b.region.possible.some(Boolean)?'Möglichkeit prüfen':'Kein Betrag angesetzt',
  'Programme und Fristen vor Auftrag prüfen. Ein Ansatz ist keine Zusage.','wirt')
 return rows
}
function reliability(s,central,cases){
 const weather=tot.meterPV?[]:cases
 const scenarios=jointScenarios(central,s.budget.compare.gross,weather,tot.year)
 const quality=dataQuality(s)
 const count=weather.filter(w=>!w.missing).length
 const assumptions=(count>=2?'Verglichen werden '+count+' vollständige DWD-Monatsprofile auf dem Stundenverlauf 2025 und dein gewähltes Wetter.':tot.meterPV?'Das importierte PV-Profil bleibt fest.':'Zu wenige vollständige Wetterjahre. Das aktuelle Wetterprofil bleibt fest.')+
 ' Strombezugspreis und Bruttoinvestition variieren um ±20 % bzw. ±10 %. Zuschüsse, Wartung und HEMS-Vorteil bleiben fest. Wettereffekte werden als jährliche Differenz zur Referenz vor HEMS und § 14a angesetzt.'
 const definition='Gezeigt wird der letzte Ausgleich der Mehrinvestition innerhalb von '+s.life+' Jahren, inklusive Alterung und Ersatz, vor Abzinsung. Schnellster und langsamster Verlauf, bei Gleichstand entscheidet der Endsaldo. Keine Wahrscheinlichkeiten. Die Grundrechnung bleibt unverändert.'
 for(const x of scenarios){
  x.term=x.pay===null?'Nicht in '+s.life+' Jahren':x.pay===0?'Sofort':hNum(Math.ceil(x.pay*10)/10)+' Jahre'
  x.inputs=(x.year?'Wetter '+x.year:'Festes Profil')+' · Strom '+Math.round(x.price*100)+' % · Kosten '+Math.round((1+x.change)*100)+' %'
 }
 s.reliability={scenarios,quality,assumptions,definition}
 return '<h3>Wann zahlt sich die Investition aus?</h3><div class="kpis">'+scenarios.map((x,i)=>
  '<div class="kpi'+(i===1?' hl':'')+'"><div class="l">'+x.label+'</div><strong>'+x.term+'</strong><p>'+x.inputs+'</p>Endsaldo '+hMoney(x.balance)+'</div>').join('')+
  '</div><p>'+definition+'</p><details><summary>Wie entstehen die Szenarien?</summary><p>'+assumptions+'</p></details>'+
  '<h3>Datenqualität und nächste Schritte</h3><div class="qualityList">'+quality.map(x=>
  '<a href="#'+x.step+'"><span>'+x.name+' ↗</span><strong class="'+(x.known?'observed':'')+'">'+esc(x.value)+'</strong><small>'+x.note+'</small></a>').join('')+'</div>'
}
function weatherCases(sys,cost,reference){
 const context=tot.weatherInput
 if(!context||!tot.outdoor)return []
 const original={tot,wp,pk},rows=[]
 const {sites,roofs,area,annual}=context
 try{
  for(let year=2016;year<=2025;year++){
   tot={...original.tot};pk=new Float64Array(H);wp=new Float64Array(H)
   if(!stationProfiles(sites,roofs,area,annual,year))continue
   if(sys.wp&&tot.thermal)wp=heatYear(heatParameters(tot.outdoor)).power
   if(tot.intervals)tot.intervals={...tot.intervals,pv:splitHours(pk)}
   const r=sim(sys)
   const before=sim(reference),saving=cost(before)-cost(r)
   const power=saving+(before.paid-r.paid)*nv("fit")/100
   rows.push({year,saving,power,pv:r.pv,grid:r.grid,bill:cost(r),missing:tot.missingMonths})
  }
  return rows
 }finally{({tot,wp,pk}=original)}
}
function renderAnalysis(s,sys,cost){
 const host=$('#longTerm'),b=s.budget
 const cases=weatherCases(sys,cost,b.reference)
 const valid=cases.filter(x=>!x.missing)
 const decay=nv('riskDecay')/100,loss=nv('degrade')/100,replace=nv('replaceYear')
 const effects=Array.from({length:Math.max(s.life,20)},(_,i)=>{
  const age=replace>0&&i+1>=replace?i+1-replace:i
  const kwp=sys.kwp-nv('kwp')*(1-(1-decay)**i),cap=sys.cap*(1-loss)**age
  const aged=kwp===sys.kwp&&cap===sys.cap?s.r:sim({...sys,kwp,cap})
  const feed=(aged.paid-s.r.paid)*nv('fit')/100
  return {feed,purchase:cost(s.r)-cost(aged)-feed,cost:sys.cap&&replace===i+1?nv('replaceCost'):0}
 })
 const central={life:s.life,net:b.compare.net,gain:b.gain,powerDiff:b.powerDiff,rise:nv('steig')/100,
  effects,discount:nv('riskDiscount')/100,
  replacement:nv('riskCost'),year:nv('riskYear')}
 const baseline=riskFlow(central)
 const prices=[.8,1,1.2].map(price=>[Math.round(price*100)+' %',riskFlow({...central,price})])
 const quarters=tot.intervals
 const trace=quarters?{load:new Float64Array(H*4),pv:new Float64Array(H*4),grid:new Float64Array(H*4)}:null
 if(trace)sim(sys,intervalTrace(trace))
 s.risk=baseline
 host.hidden=false
 host.innerHTML=`<h2>Wie robust ist deine Planung?</h2>
 ${reliability(s,central,cases)}
 <div class="kpis"><div class="kpi"><div class="l">Saldo mit Alterung und Ersatz</div><strong>${hMoney(baseline.balance)}</strong></div>
 <div class="kpi"><div class="l">Kapitalwert heute</div><strong>${hMoney(baseline.present)}</strong></div>
 <div class="kpi"><div class="l">Zeitschritt</div><strong>${quarters?'15':'60'} Minuten</strong></div></div>
 <p>${baseline.present<0?'Die abgezinsten Einsparungen decken den Eigenanteil nicht. Preis und Ersatzkosten prüfen.':'Die abgezinsten Einsparungen decken im mittleren Szenario den Eigenanteil.'} <a href="#wirt">Annahmen bearbeiten →</a></p>
 <details><summary>Strompreisrisiko und jährlicher Verlauf</summary>
 ${analysisTable(['Bezugspreis ab Jahr 1','Saldo nach '+s.life+' Jahren','Kapitalwert'],prices.map(([label,x])=>[label,hMoney(x.balance),hMoney(x.present)]))}
 <p>Separate Stressrechnung mit ${hNum(central.discount*100)} % Abzinsung und ${hNum(decay*100)} % jährlichem Ertragsverlust der neuen PV ab Jahr 2. Speicherkapazität sinkt um ${hNum(loss*100)} % jährlich. ${sys.cap&&replace&&replace<=s.life?'Speichertausch im Jahr '+replace+' für '+hMoney(nv('replaceCost'))+'.':''} Alterungseffekte werden jährlich vor HEMS berechnet. Steuerung und Netzentgelte bleiben unverändert. ${central.replacement&&central.year<=s.life?'Weiterer Ersatz im Jahr '+central.year+' für '+hMoney(central.replacement):'Kein weiterer Ersatzkauf innerhalb der Laufzeit.'} Strombezug steigt danach jährlich um ${hNum(central.rise*100)} %. Keine Eintrittswahrscheinlichkeiten. Die Grundrechnung bleibt unverändert.</p>
 ${analysisTable(['Jahr','Zahlungsstrom','Saldo','Abgezinst kumuliert'],baseline.rows.map((x,i)=>[i+1,hMoney(x.cash),hMoney(x.balance),hMoney(x.present)]))}</details>
 <details><summary>Wettervergleich 2016–2025${valid.length?' · '+n0(Math.min(...valid.map(x=>x.pv)))+' bis '+n0(Math.max(...valid.map(x=>x.pv)))+' kWh PV':''}</summary>
 ${cases.length?analysisTable(['Jahr','PV kWh','Netz kWh','Stromkosten','Ersatzmonate'],cases.map(x=>[x.year,n0(x.pv),n0(x.grid),hMoney(x.bill),x.missing])):'Kein geeignetes DWD-Profil verfügbar.'}
 <p>Monatliche DWD-Strahlung und Temperatur auf dem Stundenverlauf 2025. Fehlende Monate nutzen 2025. Nur vollständige Jahre zählen für die Spanne. Gleichbleibender Nutzwärmebedarf, Stromtarif und Haushalt, modellierte PV statt PV-Import. Ohne HEMS, Wartung und § 14a.</p></details>
 <details><summary>Verschattung und technische Verluste</summary>
 <p>${tot.meterPV?'Importierte PV hat Vorrang. Die folgenden Werte gelten nur für das Dachmodell. ':''}${tot.outdoor?'Horizontverlust '+n0(tot.shadeLoss*sys.kwp)+' kWh · Wechselrichterbegrenzung '+n0(tot.clipLoss*sys.kwp)+' kWh vor Abregelung.':'Bei Ersatzwetter sind Horizont und Wechselrichter nicht modelliert.'} ${tot.thermal?'COP-Profil · '+esc($('#copMap').value):''} <a href="#pv">Dachmodell bearbeiten →</a></p></details>
 ${trace?'<details><summary>Viertelstunden ansehen</summary><p>Haushalt und PV aus Messwerten oder interpolierten Stundenprofilen. Wärmepumpe, Auto, Tarife und Steuerbefehle stündlich. Ohne HEMS. Zeit in MEZ ohne Sommerzeit.</p><label>Tag 2025 <input id="intervalDay" type="number" min="1" max="365" value="1"></label><div id="intervalRows"></div></details>':''}
 <details><summary>Plan und Betrieb vergleichen</summary>${measurementCheck(sys)}</details>`
 const basic=investmentFlow(b.gain,b.powerDiff,central.rise,20,b.compare.net,true)
 balanceGraph(basic.series,b.compare,scenarioLines(central,s.reliability.scenarios))
 for(const details of host.querySelectorAll('details'))details.classList.add('as')
 if(trace){
  const day=$('#intervalDay')
  day.oninput=()=>{
   if(!day.value||!day.checkValidity())return
   const start=(day.valueAsNumber-1)*96
   $('#intervalRows').innerHTML=intervalChart(trace,start)+analysisTable(['MEZ','Verbrauch Wh','PV Wh','Netz Wh'],Array.from({length:96},(_,k)=>[String(Math.floor(k/4)).padStart(2,'0')+':'+['00','15','30','45'][k%4],...['load','pv','grid'].map(id=>n0(1000*trace[id][start+k]))]))
  }
  day.oninput()
 }
}
