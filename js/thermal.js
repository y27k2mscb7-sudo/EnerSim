// Annual useful heat is an input. Only the retrofit scenario changes it.
function thermalFields(){
 return `${sel('heatModel','Berechnung',['Stundenmodell','Feste JAZ'],'Stundenmodell')}
 ${num('jaz','Jahresarbeitszahl','',1,7,.1,3.5)}
 </div><div id="thermalSettings">
 <h3>Heizkurve & Warmwasser</h3>
 ${sel('copMap','COP-Kennlinie bei W35',['Standard','Vaillant VWL 55/6 A','Vaillant VWL 75/6 A','Eigene Kennlinie'],'Standard')}
 <details class="as"><summary>Prüfpunkte und eigenes Datenblatt</summary>
 <p>Vaillant aroTHERM plus bei 2 / 7 / 10 °C außen und 35 °C Vorlauf · 55/6 A 3,9 / 4,8 / 5,3 · 75/6 A 4,1 / 4,8 / 5,2. Zwischenwerte linear, außerhalb Temperaturhub-Näherung. Heizleistung und elektrische Grenze separat eingeben. Beim Herstellerprofil setzt das Modell keinen zusätzlichen Abtauabschlag an.</p>
 <div class="f">${num('copCold','Eigenes A−7/W35','COP',1,8,.01,2.8)}${num('copMid','Eigenes A2/W35','COP',1,8,.01,3.8)}${num('copWarm','Eigenes A10/W35','COP',1,9,.01,5)}</div><p>Für A7/W35 gilt bei eigener Kennlinie das Feld COP unten.</p></details>
 <p>Luft/Wasser-Wärmepumpe · Wärmebedarf inklusive Warmwasser. Die Heizkurve verbindet 23 °C an der Heizgrenze mit dem Vorlauf bei −10 °C. Der Gebäudezustand bestimmt die Heizgrenze.</p>
 <div class="f">
 ${sel('emitter','Wärmeabgabe',['Fußbodenheizung','Heizkörper','Kombination','Unbekannt'],'Fußbodenheizung')}
 ${num('vl','Vorlauf bei −10 °C','°C',25,70,1,35)}
 ${num('spread','Spreizung zum Rücklauf','K',2,15,1,5)}
 ${num('copRef','COP bei A7/W35','',2,7,.1,4.5)}
 ${num('hotShare','Warmwasseranteil','%',0,100,1,15)}
 ${num('hotTemp','Warmwasser','°C',40,65,1,50)}
 ${num('frostLoss','Max. Abtauverlust','%',0,30,1,10)}
 ${num('tankL','Heizpuffer','Liter',0,3000,10,200)}
 ${num('massWh','Speichermasse je m²','Wh/K',10,200,5,50)}
 ${num('comfortK','Zulässige Überwärmung','K',0,3,.1,1)}
 </div>
 <h3>Varianten im Ergebnis</h3><p>Mehrkosten inklusive Einbau. Für die Batterie gilt die geplante Größe, bei 0 kWh testen wir 5 kWh. Die Preise je Einheit stammen aus der Kostenplanung.</p>
 <div class="f">
 ${num('controlCost','PV-Wärmesteuerung','€',0,50000,50,400)}
 ${num('retroPct','Weniger Raumwärme durch Dämmung','%',1,90,1,25)}
 ${num('retroCost','Dämmmaßnahmen','€',0,500000,100,12000)}
 ${num('solarPlus','Zusätzliche PV','kWp',.1,50,.1,3)}
 ${num('pumpPlus','Mehr Heizleistung','kW',.1,30,.1,2)}
 ${num('upgradeCost','Aufpreis größere Wärmepumpe','€',0,50000,100,1500)}
 </div>`
}
function syncThermal(){
 const fixed=$('#heatModel').value==='Feste JAZ'
 $('#thermalSettings').classList.toggle('hide',fixed)
 $('#jaz').closest('label').classList.toggle('hide',!fixed)
}
function heatParameters(outside){
 const limit=({'Unsaniert':17,'Vollsaniert':13,'Neubau / KfW-Standard':11})[$('#zustand').value]||15
 const p={outside,limit,radiators:$('#emitter').value==='Heizkörper',mass:nv('wohn')*nv('massWh')/1000}
 for(const id of ['heat','hpP','hpThermal','vl','spread','hotShare','hotTemp','copRef','frostLoss','tankL','comfortK'])p[id]=nv(id)
 const map=$('#copMap').value
 if(map==='Eigene Kennlinie')p.points=[[-7,nv('copCold')],[2,nv('copMid')],[7,p.copRef],[10,nv('copWarm')]]
 if(map.startsWith('Vaillant')){
  p.points=map.includes('55/')?[[2,3.9],[7,4.8],[10,5.3]]:[[2,4.1],[7,4.8],[10,5.2]]
  p.frostLoss=0
 }
 return p
}
function cop35(points,air){
 const edge=air<=points[0][0]?points[0]:points.at(-1)
 for(let i=1;i<points.length;i++){
  const [a,x]=points[i-1],[b,y]=points[i]
  if(air>=a&&air<=b)return x+(y-x)*(air-a)/(b-a)
 }
 return edge[1]*(45-edge[0])/Math.max(10,45-air)
}
// Calibrated temperature-lift approximation, not a manufacturer's performance map.
function heatYear(p,surplus=null){
 const n=p.outside.length,power=new Float64Array(n),space=new Float64Array(n)
 const water=p.heat*p.hotShare/100,room=p.heat-water
 let degrees=0,weights=0
 const tap=i=>[6,7,8,18,19,20].includes(civilHour[i])?4:1
 for(let i=0;i<n;i++){
  degrees+=space[i]=Math.max(0,p.limit-p.outside[i])
  weights+=tap(i)
 }
 const conductance=room/(degrees||1),rating=p.hpThermal||Math.max(1,conductance*(p.limit+10)+water/n)
 const building=p.mass*p.comfortK,tank=p.tankL*.001163*5
 const curve=[]
 const retention=Math.exp(-conductance/p.mass)
 let electric=0,rod=0,defrost=0,used=0,charged=0,b=0,t=0,standby=0,peak=0
 for(let i=0;i<n;i++)space[i]=degrees?space[i]*conductance:room/n
 for(let i=0;i<n;i++){
  const air=p.outside[i],fraction=Math.min(1,Math.max(0,(p.limit-air)/(p.limit+10)))
  const flow=23+(p.vl-23)*fraction**(p.radiators ? .78 : 1)
  const back=Math.max(20,flow-p.spread)
  const frost=1-p.frostLoss/100*Math.max(0,1-Math.abs(air-1)/6)
  const cop=temp=>p.points?Math.max(1,Math.min(9,cop35(p.points,air)*(temp+278.15)/310.65*Math.max(10,45-air)/Math.max(10,temp+12.5-air))*frost):Math.max(1.1,Math.min(7,p.copRef*(temp+278.15)/310.65*35.5/Math.max(10,temp-air+10))*frost)
  if(!surplus&&space[i]>0){
   const bin=Math.floor(air/5)*5
   const row=curve.find(x=>x.bin===bin)||{bin,hours:0,flow:0,back:0,cop:0}
   if(!row.hours)curve.push(row)
   row.hours++;row.flow+=flow;row.back+=back;row.cop+=cop((flow+back)/2)
  }
  const maxHeat=rating*Math.max(.55,Math.min(1.1,1+.012*(air-7)))*frost
  let time=1
  // Sequential compressor operation. Resistance heat covers unmet load.
  function deliver(load,temp,budget=Infinity){
   const c=cop(temp),rate=Math.min(maxHeat,p.hpP*c)
   const q=Math.min(load,rate*time,budget*c)
   time=Math.max(0,time-q/rate)
   power[i]+=q/c
   defrost+=q/c*(1-frost)
   if(budget===Infinity){rod+=load-q;power[i]+=load-q}
   return q
  }
  deliver(water*tap(i)/weights,p.hotTemp)
  b*=retention;t*=.985
  const loss=p.tankL*.000015*Math.max(0,flow-20)*(space[i]>0)
  standby+=loss
  const demand=space[i]+loss
  peak=Math.max(peak,demand)
  const pv=surplus?Math.max(0,surplus[i]):0
  let draw=0
  if(!pv){
   draw=Math.min(space[i],b+t)
   const fromBuffer=Math.min(t,draw)
   t-=fromBuffer;b-=draw-fromBuffer;used+=draw
  }
  deliver(demand-draw,(flow+back)/2)
  if(pv&&time>0){
   let future=0
   for(let j=i+1;j<Math.min(n,i+25);j++)if(surplus[j]<=0)future+=space[j]
   const need=Math.max(0,future-b-t),before=power[i]
   const fill=deliver(Math.min(need,Math.max(0,building-b)),(flow+back)/2+p.comfortK,pv)
   const extra=deliver(Math.min(need-fill,Math.max(0,tank-t)),flow+5,Math.max(0,pv-(power[i]-before)))
   b+=fill;t+=extra;charged+=fill+extra
  }
  electric+=power[i]
 }
 return {p,curve,power,electric,jaz:p.heat/electric,rod,defrost,used,charged,room,water,standby,peak,rating,building,tank}
}
function solarHeat(kwp,car,share=1){
 const base=tot.thermal
 const surplus=Float64Array.from(base.power,(v,i)=>share*(kwp*pk[i]-householdAt(i)-car[i]-v))
 return heatYear(base.p,surplus)
}
function showThermal(sys,bill,life){
 const box=$('#thermalResult'),base=tot.thermal
 box.hidden=!base
 if(!base)return null
 const car=Float64Array.from({length:H},(_,i)=>sys.ev?ev[i+(i>=2114&&i<7154?1:0)]:0)
 const p=base.p,hot=solarHeat(sys.kwp,car),existing=sys.cap-nv('cap'),size=nv('cap')||5
 const annual=(model,cap=existing,kwp=sys.kwp)=>bill(sim({...sys,cap,kwp,plan:{heat:model.power,car}}))
 const ref=annual(base),variants=[],batCost=size*(nv('cBat')+nv('installBat')),heatCost=nv('controlCost')
 function add(name,investment,cost){
  const saving=ref-cost
  variants.push({name,investment,saving,balance:life*(saving-investment*nv('wart')/100)-investment})
 }
 add('Batterie · '+hNum(size)+' kWh',batCost,annual(base,existing+size))
 add('Gebäude & Puffer',heatCost,annual(hot))
 add('Wärme vor Batterie',batCost+heatCost,annual(hot,existing+size))
 const insulated=base.room*(1-nv('retroPct')/100)+base.water
 add('Dämmung · −'+nv('retroPct')+' % Raumwärme',nv('retroCost'),annual(heatYear({...p,heat:insulated,hotShare:100*base.water/insulated,hpThermal:base.rating})))
 const more=Math.min(nv('solarPlus'),Math.floor((roofCapacity()-sys.kwp)*10+1e-6)/10)
 if(more>0)add('PV · +'+hNum(more)+' kWp',more*(nv('cPv')+nv('installPV')),annual(base,existing,sys.kwp+more))
 const larger=heatYear({...p,hpThermal:base.rating+nv('pumpPlus'),hpP:p.hpP*(1+nv('pumpPlus')/base.rating)})
 add('Wärmepumpe · +'+hNum(nv('pumpPlus'))+' kW',nv('upgradeCost'),annual(larger))
 const [bat,warm]=variants,diff=warm.balance-bat.balance
 const eur=x=>hNum(Math.round(x))+' €',energy=x=>hNum(Math.round(x))+' kWh'
 const verdict=(Math.abs(diff)<1?'Beide Speicheroptionen liegen gleichauf.':(diff>0?'Wärme':'Batterie')+' liegt nach '+life+' Jahren um '+eur(Math.abs(diff))+' vorn.')+
 (Math.max(bat.balance,warm.balance)<=0?' Keine der beiden Einzelvarianten erzielt einen positiven Saldo.':'')
 const stats=[['Strombedarf · JAZ',energy(base.electric)+' · '+hNum(base.jaz)],['Raumwärme / Warmwasser',energy(base.room)+' / '+energy(base.water)],['Heizleistung / Raumlastspitze inkl. Puffer',hNum(base.rating)+' / '+hNum(base.peak)+' kW'],['Heizstab / Abtauen (Strom)',energy(base.rod)+' / '+energy(base.defrost)],['Gebäude / Puffer (Kapazität)',hNum(base.building)+' / '+hNum(base.tank)+' kWh'],['Vorgeheizt / später genutzt',energy(hot.charged)+' / '+energy(hot.used)]]
 const note='Basis mit '+hNum(sys.kwp)+' kWp und '+hNum(existing)+' kWh Bestandsbatterie, ohne HEMS. Konstante Preise, '+hNum(nv('wart'))+' % Wartung pro Jahr auf Mehrkosten. Keine zusätzlichen Zuschüsse oder Tarifwechsel.'
 box.innerHTML=`<h2>Wärmepumpe · Stundenmodell</h2><p>${tot.weather} · Heizgrenze ${p.limit} °C · Vorlauf / Rücklauf bei −10 °C etwa ${p.vl} / ${Math.max(20,p.vl-p.spread)} °C</p>
 <div style="overflow:auto"><table><tbody>${stats.map(([a,b])=>`<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table></div>
 <details><summary>Heizkurve und mittlerer COP im Heizbetrieb</summary>
 <div style="overflow:auto"><table style="width:100%"><thead><tr><th>Außen ab</th><th>Stunden</th><th>Vorlauf</th><th>Rücklauf</th><th>COP</th></tr></thead><tbody>
 ${base.curve.sort((a,b)=>a.bin-b.bin).map(x=>`<tr><td>${x.bin} °C</td><td>${x.hours}</td><td>${hNum(x.flow/x.hours)} °C</td><td>${hNum(x.back/x.hours)} °C</td><td>${hNum(x.cop/x.hours)}</td></tr>`).join('')}</tbody></table></div>
 <p>Mittelwerte je 5 °C Außentemperatur. Der COP bezieht sich auf den Verdichter ohne Warmwasser und Heizstab.</p></details>
 <h3>Solarstrom speichern · Batterie oder Wärme?</h3><p><strong>${verdict}</strong></p><p>${note}</p>
 <div style="overflow:auto"><table style="width:100%;text-align:right"><thead><tr><th>Variante</th><th>Mehrkosten</th><th>Stromersparnis/Jahr</th><th>Saldo · ${life} Jahre</th></tr></thead><tbody>
 ${variants.map(v=>`<tr><td style="text-align:left">${v.name}</td><td>${eur(v.investment)}</td><td>${eur(v.saving)}</td><td>${eur(v.balance)}</td></tr>`).join('')}</tbody></table></div>
 <p>${more<=0?'Kein weiterer PV-Zubau innerhalb der Dach- oder Leistungsgrenze. ':''}Stromkosten berücksichtigen die entgangene Einspeisevergütung.</p>
 <details><summary>Wie wird gerechnet?</summary><p>Die Heizkurve folgt der Außentemperatur. Der COP hängt vom Temperaturhub ab. Abtauen wird zwischen −5 und +7 °C pauschal angesetzt. Die Stromwerte enthalten den Heizstab für die gesamte Restlast. Die größere Pumpe erhält proportional mehr elektrische Leistung.</p>
 <p>PV-Überschuss deckt bis zu 24 Stunden späteren Raumwärmebedarf. Gebäude und Puffer (+5 K) verlieren stündlich Wärme. Die Pufferbereitschaft benötigt zusätzlich ${energy(base.standby)} Wärme im Jahr. Modellwerte ohne Herstellerkennfeld oder raumweise Heizlastberechnung.</p></details>`
 return {stats,variants,verdict,note}
}
