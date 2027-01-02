function solarSettings(){
 return {limit:$('#limitSolar').checked,zero:$('#zeroSolar').checked,shift:$('#shiftSolar').checked}
}
function wantsReserve(){
 const s=solarSettings()
 return s.shift&&(s.zero||s.limit)
}
// Stored energy required for upcoming surplus before local midnight.
// Grid purchases are never used to charge the battery.
function forecastRoom(o,limit,cp,P,E,zero,D=P){
 const reserve=new Float64Array(H)
 let room=0
 for(let i=H-1;i>=0;i--){
 if(i===H-1||civilHour[i]===23)room=0
 const j=i+(i>=2114&&i<7154?1:0)
 const load=householdAt(i)+(o.plan?o.plan.heat[i]+o.plan.car[i]:(o.wp?wp[i]:0)+(o.ev?ev[j]:0))
 const excess=o.kwp*pk[i]-load
 const priority=Math.min(P,Math.max(0,excess-(zero&&spot2025[i]<0?0:Math.min(limit,o.plan?.reserveExport?o.plan.limits[i]:Infinity))))
 reserve[i]=room
 room=Math.max(0,Math.min(cp,room+priority*E-Math.min(D,Math.max(0,-excess))/E))
 }
 return reserve
}
function showSolar(sys,before,bill,fit,ser){
 const section=$('#solarReport'),rules=solarSettings()
 section.hidden=!(rules.zero||rules.limit)
 if(section.hidden)return null
 const enabled=rules.shift&&sys.cap>0
 const alt=enabled?Object.fromEntries(Object.keys(ser).map(k=>[k,new Float32Array(H)])):ser
 const after=enabled?sim({...sys,delay:true},alt):before
 const gain=bill(before)-bill(after)
 const rows=[['Abgeregelte Energie',before.cut,after.cut],['Einspeisung ohne Vergütung',before.free,after.free],['Vergütete Einspeisung',before.paid,after.paid],['Speicherladung',before.charge,after.charge],['Netzbezug',before.grid,after.grid]]
 const title=(rules.limit?'Einspeisegrenze '+hNum(.6*sys.kwp)+' kW':'Keine Einspeisegrenze')+' · '+(rules.zero?'Nullvergütung bei negativen Stundenpreisen':'Reguläre Vergütung')
 let chart=''
 if(enabled){
 let diff=0,day=0
 for(let d=0;d<365;d++){
 let n=0
 for(let h=d*24;h<d*24+24;h++)n+=Math.abs(ser.charge[h]-alt.charge[h])
 if(n>diff){diff=n;day=d}
 }
 if(diff>.01){
 const x=h=>34+h*25,y=s=>148-120*s/(sys.cap*nv('dod')/100)
 const line=(series,color)=>'<polyline stroke="'+color+'" stroke-width="2.7" fill="none" points="'+Array.from({length:24},(_,h)=>x(h)+','+y(series.s[day*24+h])).join(' ')+'"/>'
 const date=new Date(2025,0,day+1).toLocaleDateString('de-DE',{day:'numeric',month:'long'})
 chart='<h3>Ladestand am '+date+'</h3><p>Tag mit der größten Änderung der Ladezeiten · <b style="color:#ffbd68">Sofort</b> / <b style="color:#acfa68">Mit Reserve</b> · nutzbare Kapazität</p><svg viewBox="0 0 640 181" width="100%" role="img" aria-label="Speicherfüllstand über 24 Stunden">'+[0,50,100].map(v=>'<text x="0" y="'+(151-1.2*v)+'" fill="currentColor" font-size="10">'+v+'%</text><path d="M34 '+(148-1.2*v)+'h575" stroke="#37585c"/>').join('')+line(ser,'#ffbd68')+line(alt,'#acfa68')+[0,6,12,18,23].map(h=>'<text x="'+x(h)+'" y="170" fill="currentColor" text-anchor="middle" font-size="12">'+civilHour[day*24+h]+':00</text>').join('')+'</svg>'
 }
 }
 section.innerHTML='<h3>Solarspitzen · '+(enabled?'Ladezeiten im Vergleich':'Auswirkungen auf die Einspeisung')+'</h3><p>'+title+'</p>'+
 (enabled?'<div class="decision">'+hMoney(Math.abs(gain))+(gain<-.005?' Mehrkosten':' Ersparnis')+' pro Jahr</div><p>Nur durch verschobene Speicherladung, bei unverändertem Verbrauch und vor HEMS-Kosten. Dieser Betrag darf nicht zum HEMS-Vorteil addiert werden.</p>':'<p>'+(sys.cap?'Ladeverschiebung deaktiviert.':'Kein Speicher vorhanden.')+'</p>')+
 '<div class="hemTable"><table class="tb"><tr><th>Jahreswerte</th><th>Standard</th>'+(enabled?'<th>Mit Reserve</th>':'')+'</tr>'+rows.map(([name,a,b])=>'<tr><td>'+name+'</td><td>'+hNum(a)+' kWh</td>'+(enabled?'<td>'+hNum(b)+' kWh</td>':'')+'</tr>').join('')+'</table></div>'+chart+
 '<p class="hint">Technisches Szenario, keine Zusage für ein Gerät. Stündliche Näherung mit SMARD 2025 und modellierter PV-Prognose. Keine Viertelstundenabrechnung oder spätere Verlängerung der Förderung. Für beide Varianten gelten dieselben Regeln.</p>'
 return {title,enabled,gain,rows}
}

function importsLimit(plan,i,power){return plan.imports[i]?plan.cellLpc?Math.min(power,plan.maxIn):0:power}
// Interpolate the slope inside each hour, keeping all four energies nonnegative
// and their sum equal to the hourly input. Meter readings bypass interpolation.
function splitHours(values){
 const q=new Float64Array(values.length*4)
 for(let i=0;i<values.length;i++){
  const v=values[i],slope=Math.max(-2*v,Math.min(2*v,((values[i+1]??v)-(values[i-1]??v))/2))
  for(let k=0;k<4;k++)q[i*4+k]=(v+slope*(k-1.5)/4)/4
 }
 return q
}
function sim(o,s){const E=Math.sqrt(nv('bEta')/100),cp=o.cap*nv('dod')/100,P=nv('bP'),D=nv('dischargePower')||P;let so=0,mains=0;const r={gridCharge:0,gridDis:0,pv:0,L:0,dir:0,dis:0,charge:0,feed:0,paid:0,free:0,cut:0,grid:0,spot:0,network:0};
 const rules=solarSettings(),fixedLimit=rules.limit ? .6*o.kwp : Infinity
 const plan=o.plan,buy=plan?.buy,delay=plan?.delay||o.delay
 const room=(delay||plan?.reserveExport)?forecastRoom(o,delay?fixedLimit:Infinity,cp,P,E,delay&&rules.zero,D):null
 const intervals=typeof tot!=='undefined'&&tot.intervals
 const steps=intervals?4:1
 const pending=buy?new Float64Array(H*steps):null
 const demandAt=(i,k)=> (intervals?intervals.load[k]:householdAt(i))+
  (plan?plan.heat[i]+plan.car[i]:(o.wp?wp[i]:0)+(o.ev?ev[i+(i>=2114&&i<7154?1:0)]:0))/steps
 const solarAt=(i,k)=>o.kwp*(intervals?intervals.pv[k]:pk[i])
 for(let slot=0;slot<H*steps;slot++){
  const i=Math.floor(slot/steps),p=solarAt(i,slot),l=demandAt(i,slot),d=Math.min(l,p)
  let sp=p-d,df=l-d,u=0,c=0
  const noPay=rules.zero&&spot2025[i]<0,limit=Math.min(fixedLimit,plan?.limits?.[i]??Infinity)/steps
  let purchased=0,fromGrid=0
  if(cp>0){
  const space=Math.max(0,(cp-so-mains)/E),mustStore=noPay?sp:Math.max(0,sp-limit)
  const permitted=room?Math.max(mustStore,space-room[i]/E):space
  c=Math.min(sp,P/steps,space,permitted);so+=c*E;sp-=c;u=Math.min(df,D/steps,so*E);so-=u/E;df-=u
  if(buy){
   // Buy only for identified demand before the next PV surplus. No resale.
   fromGrid=Math.max(0,Math.min(df,D/steps-u,mains*E,pending[slot]))
   df-=fromGrid;mains=Math.max(0,mains-fromGrid/E)
   if(!u&&!c&&!fromGrid&&!sp&&so<1e-8&&mains<1e-8){
    let budget=Math.min(space,importsLimit(plan,i,P)/steps)
    for(let t=slot+1;t<Math.min(H*steps,slot+12*steps+1)&&budget>1e-8;t++){
     const k=Math.floor(t/steps)
     const demand=demandAt(k,t)-solarAt(k,t)
     if(demand<0)break
     if(buy[k]>Math.max(0,buy[i]/(E*E))+.00001){
      const delivered=Math.min(budget*E*E,demand,D/steps)
      pending[t]=delivered;budget-=delivered/(E*E);purchased+=delivered/(E*E)
     }
    }
    mains+=purchased*E;df+=purchased
   }
   r.gridCharge+=purchased;r.gridDis+=fromGrid
  }}
  const cut=Math.max(0,sp-limit);sp-=cut
  r.cut+=cut;if(noPay)r.free+=sp;else r.paid+=sp
  r.pv+=p-cut;r.L+=l;r.dir+=d;r.dis+=u;r.charge+=c;r.feed+=sp;r.grid+=df;r.spot+=df*spot2025[i]*1.19/1000;r.network+=df*gridRates[i];
  if(s){
   if(slot%steps===0)s.pv[i]=s.cut[i]=s.l[i]=s.g[i]=s.charge[i]=s.dis[i]=s.feed[i]=0
   s.pv[i]+=p-cut;s.cut[i]+=cut;s.l[i]+=l;s.g[i]+=df;s.s[i]=so+mains
   s.charge[i]+=c+purchased;s.dis[i]+=u+fromGrid;s.feed[i]+=sp
   if(s.quarters){s.quarters.grid[slot]=df;s.quarters.pv[slot]=p-cut;s.quarters.load[slot]=l}
  }}
 r.self=r.dir+r.dis;return r}
