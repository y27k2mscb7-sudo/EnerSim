function bidiFields(){
 return `<div class="sub" id="bidiFields">
 <div class="f">
 ${num('carKwh','Nutzbarer Akku je Auto','kWh',5,250,1,80)}
 ${num('carMin','Mindestens bei Abfahrt','%',0,100,1,60)}
 </div>
 ${tog('bidi','Bidirektionales Laden vergleichen · V2H',false)}
 <div id="bidiOptions" class="hide">
 <p>Vehicle-to-Home versorgt das Haus aus dem Auto. Der Vergleich nutzt die Fahrzeiten und das Ladefenster oben. Beispielwerte bitte durch Fahrzeugdaten und Angebot ersetzen.</p>
 <div class="f">
 ${num('carOut','Rückspeiseleistung','kW',.1,50,.1,7)}
 ${num('carInEff','Ladewirkungsgrad','%',50,100,1,93)}
 ${num('carOutEff','Entladewirkungsgrad','%',50,100,1,92)}
 ${num('carWear','Verschleiß je entnommener kWh','ct/kWh',0,100,.1,5)}
 ${num('biPrice','Bidirektionale Wallbox','€',0,100000,100,2500)}
 ${num('biInstall','Einbau und Steuerung','€',0,100000,100,1000)}
 ${num('biFee','Zusätzliche Betriebskosten','€/Jahr',0,5000,1,0)}
 </div>
 <h3>Persönliche Voraussetzungen</h3>
 ${tog('biVehicle','Fahrzeug, Software und Garantie für V2H geprüft',false)}
 ${tog('biSystem','Wallbox, Hausinstallation und Energiemanagement kompatibel',false)}
 ${tog('biLocal','Anschluss, Messkonzept und örtliche Vorgaben für V2H geklärt',false)}
 <p>Offene Punkte bleiben als Annahmen gekennzeichnet. <a href="https://www.adac.de/rund-ums-haus/energie/versorgung/bidirektionale-wallbox/" target="_blank" rel="noopener">Hinweise zur Kompatibilität ↗</a></p>
 ${tog('futureGrid','Zusätzlich Vehicle-to-Grid als Zukunftsszenario',false)}
 <div id="gridOptions" class="hide">
 <p>Eigene Vertragsannahmen für die Rückspeisung ins öffentliche Netz. Eine Vergütung ist nicht zugesichert.</p>
 <div class="f">
 ${num('carRate','Nettoerlös aus V2G','ct/kWh',0,500,.1,20)}
 ${num('carLimit','Erlaubte Einspeisung gesamt','kW',0,100,.1,4)}
 ${num('carFee','Zusätzliche V2G-Gebühr','€/Jahr',0,5000,1,0)}
 ${sel('carFrom','Vergütet ab',driveHours,'18:00')}
 ${sel('carUntil','Bis (gleiche Uhrzeit = ganztägig)',driveHours,'22:00')}
 </div>
 ${tog('gridVehicle','Fahrzeug und Ladehardware für V2G freigegeben',false)}
 ${tog('gridPermit','Netzbetreiber, Zähler, Vertrag und rechtliche Bedingungen für V2G geklärt',false)}
 </div></div></div>`
}
function syncBidi(){
 $('#bidiOptions').classList.toggle('hide',!$('#bidi').checked)
 $('#gridOptions').classList.toggle('hide',!$('#futureGrid').checked)
}
// One model day per local date. Use the first 02:00 in October and 03:00
// for a missing 02:00 in March. Rotate the year to start at a departure.
function carSchedule(hours,departure,arrival,windowHours,week){
 const days=[]
 hours.forEach((h,i)=>{if(!h)days.push(i)})
 const at=(d,h)=>{
  const end=days[d+1]??hours.length
  for(let i=days[d];i<end;i++)if(hours[i]>=h)return i
  return end
 }
 const stops=days.map((_,d)=>at(d,week?.[d]?.[0]??departure))
 const entries=[]
 for(let d=0;d<days.length;d++){
  const next=stops[d+1]??hours.length+stops[0]
  const [out,backHour]=week?.[d]||[departure,arrival]
  const back=backHour>=out?at(d,backHour):d+1<days.length?at(d+1,backHour):hours.length+at(0,backHour)
  let later=0
  for(let k=next-1;k>=stops[d];k--){
   const i=k%hours.length,home=k>=back,canCharge=home&&windowHours.includes(hours[i])
   entries[k-stops[0]]={i,home,canCharge,later,drive:k===stops[d],leave:k===next-1}
   if(canCharge)later++
  }
 }
 return entries
}
// Conservative dispatch. Only PV above the departure reserve can be returned.
// Grid charging covers driving requirements only. All variants use this rule.
function carYear(p,size,bidi,grid,trace=false){
 const series=trace?Object.fromEntries(['soc','s','plug','inCar','toHome','toGrid','g','feed','charge','dis','pv','cut','l'].map(key=>[key,new Float32Array(p.schedule.length)])):null
 const reserve=Math.max(p.minimum*p.capacity,p.trip)
 const cellEff=Math.sqrt(p.efficiency)
 let soc=reserve,station=0
 const r={grid:0,spot:0,network:0,paid:0,home:0,export:0,loss:0,wear:0,charge:0,missing:0,lowest:reserve,departures:0}
 for(const step of p.schedule){
  const {i,home,canCharge,later,drive,leave}=step
  if(drive)soc-=p.trip
  let surplus=Math.max(0,p.net[i]),need=Math.max(0,-p.net[i])
  const credit=p.feedRate[i]
  let charge=0
  if(canCharge){
   const required=Math.max(0,(reserve-soc)/p.inEff)
   const top=bidi?Math.min(p.capacity,reserve+(grid?p.futureGrid[i]:p.futureHome[i])):reserve
   const solar=Math.min(p.inPower,surplus,Math.max(0,(top-soc)/p.inEff))
   charge=Math.min(p.inPower,Math.max(solar,required-later*p.inPower))
   surplus-=solar;need+=charge-solar
   soc+=charge*p.inEff;r.charge+=charge;r.loss+=charge*(1-p.inEff)
  }
  // Serve demand and store surplus locally before making a grid sale.
  const fill=Math.min(p.cellPower,surplus,Math.max(0,size-station)/cellEff)
  const draw=Math.min(p.cellOut||p.cellPower,need,station*cellEff)
  station+=fill*cellEff-draw/cellEff
  surplus-=fill;need-=draw
  if(home&&bidi&&charge<1e-9){
   const usable=Math.min(p.outPower,Math.max(0,soc-reserve)*p.outEff)
   const local=p.rate[i]>p.wear/p.outEff?Math.min(usable,need):0
   need-=local
   const sale=grid&&p.sell[i]&&need<1e-9&&p.reward>p.wear/p.outEff?
    Math.min(usable-local,Math.max(0,p.limit-Math.min(surplus,p.feedLimit))):0
   const removed=(local+sale)/p.outEff
   soc-=removed;r.home+=local;r.export+=sale;r.wear+=removed*p.wear
   r.loss+=removed-local-sale
   if(series){series.toHome[i]=local;series.toGrid[i]=sale}
  }
  if(series){
   const cut=Math.max(0,surplus-p.feedLimit)
   series.s[i]=station;series.soc[i]=soc;series.plug[i]=Number(home);series.inCar[i]=charge
   series.g[i]=need;series.feed[i]=surplus-cut+series.toGrid[i]
   series.charge[i]=fill;series.dis[i]=draw
   series.pv[i]=p.solar[i]-cut;series.cut[i]=cut;series.l[i]=p.solar[i]-p.net[i]+charge
  }
  if(leave){
   r.lowest=Math.min(r.lowest,soc)
   r.departures++
   // Record any impossible departure and exclude that run from ranking.
   r.missing+=Math.max(0,reserve-soc)
   soc=Math.max(reserve,soc)
  }
  r.grid+=need;r.spot+=need*p.spot[i];r.network+=need*p.network[i]
  if(credit)r.paid+=Math.min(p.feedLimit,surplus)
 }
 if(series){
  const sum=key=>series[key].reduce((a,b)=>a+b,0)
  r.series=series
  r.house={grid:r.grid,feed:sum('feed'),pv:sum('pv'),L:sum('l'),dis:sum('dis'),charge:sum('charge')}
  r.house.dir=r.house.pv-r.house.feed+r.export-r.house.charge
 }
 r.end=soc;r.station=station
 return r
}
function carTargets(p){
 const home=new Float64Array(p.net.length),grid=new Float64Array(p.net.length)
 // Limit extra charging to potential use over the next 48 hours at home.
 for(let k=0;k<p.schedule.length;k++){
  const {i,canCharge}=p.schedule[k]
  if(!canCharge||p.net[i]<=0)continue
  const cost=p.wear/p.outEff+(p.feedRate[i]?p.fit:0)/(p.inEff*p.outEff)
  for(let j=k+1;j<Math.min(k+49,p.schedule.length);j++){
   const s=p.schedule[j],t=s.i
   if(!s.home)continue
   const demand=Math.max(0,-p.net[t])
   const use=p.rate[t]>cost?Math.min(p.outPower,demand):0
   const sale=p.sell[t]&&p.reward>cost&&use>=demand?Math.min(p.outPower-use,Math.max(0,p.limit-Math.max(0,p.net[t]))):0
   home[i]+=use/p.outEff
   grid[i]+=(use+sale)/p.outEff
  }
 }
 p.futureHome=home;p.futureGrid=grid
}
function showBidi(sys,bill,rate,life){
 const box=$('#bidiResult')
 box.hidden=!sys.ev||!$('#bidi').checked
 box.replaceChildren()
 if(box.hidden)return null
 const {depart,arrive,need}=tot.trip,trip=need/365,capacity=nv('carKwh')*nv('nev')
 const baseCap=sys.cap-nv('cap'),extra=nv('cap')||5,grid=$('#futureGrid').checked
 const from=$('#carFrom').selectedIndex,until=$('#carUntil').selectedIndex
 const solar=solarSettings(),series=fn=>Float64Array.from({length:H},(_,i)=>fn(i))
 const p={trip,capacity,minimum:nv('carMin')/100,inPower:nv('wbP'),outPower:nv('carOut'),
  inEff:nv('carInEff')/100,outEff:nv('carOutEff')/100,wear:nv('carWear')/100,
  efficiency:nv('bEta')/100,cellPower:nv('bP'),cellOut:nv('dischargePower'),schedule:carSchedule(civilHour,depart,arrive,evWin(),tot.trip.schedule),
  solar:series(i=>sys.kwp*pk[i]),net:series(i=>sys.kwp*pk[i]-householdAt(i)-(sys.wp?wp[i]:0)),rate:series(rate),
  spot:series(i=>spot2025[i]*1.19/1000),network:gridRates,fit:nv('fit')/100,
  feedLimit:solar.limit ? .6*sys.kwp : Infinity,feedRate:series(i=>!(solar.zero&&spot2025[i]<0)),
  reward:nv('carRate')/100,limit:nv('carLimit'),sell:series(i=>(civilHour[i]-from+24)%24<((until-from+24)%24||24))}
 const fail=msg=>{
  box.innerHTML='<h2>Bidirektionales Laden</h2><p>'+msg+'</p><a href="#wb">Fahrzeug und Ladezeiten prüfen →</a>'
  return {error:msg}
 }
 if(trip>capacity)return fail('Der Tagesbedarf von '+hNum(trip)+' kWh übersteigt den verfügbaren Fahrzeugakku. Zwischenladen wäre erforderlich.')
 carTargets(p)
 const standard=$('#wallStatus').value==='Geplant'?nv('priceWall')+nv('installWall'):0
 const premium=nv('biPrice')+nv('biInstall')-standard,stationCost=extra*(nv('cBat')+nv('installBat'))
 const variants=[]
 function add(name,cell,bi,v2g=false){
  const cap=baseCap+(cell?extra:0)
  const r=carYear(p,cap*nv('dod')/100,bi,v2g,true)
  const investment=(cell?stationCost:0)+(bi?premium:0)
  const annual=bill(r)+r.wear+(bi?nv('biFee'):0)+(v2g?nv('carFee'):0)-r.export*p.reward+investment*nv('wart')/100
  const saving=variants.length?variants[0].annual-annual:0
  variants.push({...r,cap,v2g,name,investment,annual,saving,balance:life*saving-investment})
 }
 add('Normales Laden',false,false)
 if(variants[0].missing>.001)return fail('Im Ladefenster fehlen über das Jahr '+hNum(variants[0].missing)+' kWh für die täglichen Abfahrten. Bitte Standzeit, Ladefenster oder Leistung erhöhen.')
 add('Hausspeicher',true,false)
 add('V2H',false,true)
 add('V2H + Hausspeicher',true,true)
 if(grid)add('Zukunft · V2H + V2G',false,true,true)
 const [,cell,car,both,future]=variants
 const delta=both.balance-car.balance
 const difference=Math.abs(delta)<.5?'keinen messbaren Kostenvorteil':eur(Math.abs(delta))+(delta>0?' mehr':' weniger')+' als V2H allein'
 const open=[['biVehicle','Fahrzeug und Garantie'],['biSystem','Installation und Steuerung'],['biLocal','Anschluss und Messkonzept']].filter(([id])=>!$('#'+id).checked).map(x=>x[1])
 const permitted=!open.length
 const best=variants.slice(0,4).filter((_,i)=>i<2||permitted).reduce((a,b)=>a.balance>=b.balance?a:b)
 const verdict='Mit V2H bringt ein zusätzlicher Hausspeicher mit '+hNum(extra)+' kWh über '+life+' Jahre '+difference+'. Unter den berücksichtigten Varianten schneidet „'+best.name+'“ am besten ab.'
 const notice=(permitted?'V2H laut eigenen Angaben geprüft.':'V2H nur hypothetisch. Offen sind '+open.join(', ')+'.')+
  (grid?' V2G bleibt außerhalb der Empfehlung. '+($('#gridVehicle').checked&&$('#gridPermit').checked?'Freigaben laut eigener Angabe geprüft.':'Technik oder Vertragsbedingungen noch offen.'):'')
 const details='Von '+hNum(capacity)+' kWh bleiben mindestens '+hNum(Math.max(trip,capacity*p.minimum))+' kWh für die Abfahrt reserviert. Niedrigster Ladestand bei Abfahrt mit V2H: '+hNum(100*car.lowest/capacity)+' %. '+n0(p.schedule.filter(s=>s.home).length)+' Stunden zu Hause.'
 const costs='Wallbox mit Einbau '+eur(nv('biPrice')+nv('biInstall'))+' abzüglich '+eur(standard)+' für die geplante Standardlösung. Hausspeicher inklusive Einbau '+eur(stationCost)+'. Bestand '+hNum(baseCap)+' kWh bleibt immer erhalten.'
 const note='V2H liefert '+n0(car.home)+' kWh ans Haus. Über die Laufzeit ist V2H allein gegenüber dem Hausspeicher allein um '+eur(Math.abs(car.balance-cell.balance))+(car.balance>=cell.balance?' günstiger.':' teurer.')+(future?' Das Zukunftsszenario liefert '+n0(future.export)+' kWh ins Netz für '+eur(future.export*p.reward)+'.':'')
 box.innerHTML=`<h2>Ersetzt das Auto den Hausspeicher?</h2>
 <p><strong>${verdict}</strong></p><p>${notice}</p><p>${details}</p>
 <div style="overflow:auto"><table style="width:100%"><thead><tr><th>Variante</th><th>Mehrkosten einmalig</th><th>Vorteil/Jahr</th><th>Saldo nach ${life} Jahren</th><th>Netzbezug</th></tr></thead><tbody>
 ${variants.map(v=>`<tr><td>${v.name}</td><td>${eur(v.investment)}</td><td>${eur(v.saving)}</td><td>${eur(v.balance)}</td><td>${n0(v.grid)} kWh</td></tr>`).join('')}</tbody></table></div>
 <p>${note}</p><p>${costs}</p>
 <details><summary>Energieflüsse und Annahmen</summary>
 <div style="overflow:auto"><table><thead><tr><th>Pro Jahr</th><th>Auto → Haus</th><th>Auto → Netz</th><th>Lade- und Entladeverluste im Auto</th><th>Zusatzverschleiß</th></tr></thead><tbody>
 ${variants.map(v=>`<tr><td>${v.name}</td><td>${n0(v.home)} kWh</td><td>${n0(v.export)} kWh</td><td>${n0(v.loss)} kWh</td><td>${eur(v.wear)}</td></tr>`).join('')}</tbody></table></div>
 <p>Entladungen an das Haus oder Netz kosten im Modell ${hNum(nv('carWear'))} ct je entnommener kWh zusätzlich. Beim Laden gehen ${hNum(100-nv('carInEff'))} % verloren, bei der Rückspeisung ${hNum(100-nv('carOutEff'))} %.</p>
 <p>Separater Stundenvergleich zum normalen Laden ohne neuen Hausspeicher. Die Hauptrechnung bleibt unverändert. Gleiche Tagesfahrleistung, alle Fahrzeuge mit gleichen Zeiten an einer gemeinsamen Wallbox. Ladung nur im Ladefenster, Rückspeisung während der gesamten Standzeit. Nur PV-Überschüsse oberhalb der Abfahrtsreserve sind rückspeisbar. Die Steuerung schätzt den Bedarf der nächsten 48 Stunden. Netzstrom deckt nur fehlende Fahrenergie.</p>
 <p>Der Jahresvorteil berücksichtigt Stromtarif, entgangene PV-Vergütung, Verschleiß, Gebühren und ${hNum(nv('wart'))} % Wartung auf Mehrkosten. Konstante Preise, keine zusätzlichen Förderungen, kein Restwert, keine Änderung der §14a-Einstufung. V2G nutzt die eigene Vergütung und Einspeisegrenze. Keine automatische Prüfung von Freigaben.</p></details>
 <a href="#wb">Annahmen ändern →</a>`
 return {verdict,notice,details,costs,note,variants,capacity,reserve:Math.max(trip,capacity*p.minimum)}
}
