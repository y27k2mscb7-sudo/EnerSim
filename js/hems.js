const shortNames=['evcc','clever-PV','SMA','Eigenes Angebot','Consolinno','FEMS','Solar Mgr.','Loxone','Heartbeat','Enpal','Kiwigrid']
function managerPrice(i,system){
 const read=id=>$('#'+id+i).value.trim()===''?null:nv(id+i)
 const auto=i===5&&$('#femsAuto').checked
 const purchase=auto?femsLicenses(system?.wp??$('#hasHp').checked,system?.ev??$('#hasWb').checked,$('#dyn').checked||$('#variable').checked):read('hemStart')
 const fee=read('hemFee')
 const start=purchase===null?null:Math.round((purchase+nv('hemExtra'+i))*100)/100
 return {start,fee,purchase,extra:nv('hemExtra'+i),priced:start!==null&&fee!==null}
}
$('#hems').addEventListener('click',event=>{
 const reset=event.target.dataset.hemReset
 if(reset!==undefined){
  const m=managers[reset]
  changeValue('hemStart'+reset,m.start)
  changeValue('hemExtra'+reset,m.hours*hemHourly)
  changeValue('hemFee'+reset,m.fee)
  if(reset==='5')changeValue('femsAuto',true)
  return
 }
 const id=event.target.dataset.hemsPrice
 if(!id)return
 const [i,j]=id.split('-').map(Number)
 const [,start,fee]=managers[i].variants[j]
 changeValue('hemStart'+i,start)
 changeValue('hemFee'+i,fee)
})
function updateManagerTotal(i){
 const price=managerPrice(i)
 if(i===5&&$('#femsAuto').checked)setVal('hemStart5',price.purchase)
 $('#hemTotal'+i).textContent=price.start===null?'Kaufpreis offen':hMoney(price.start)+' einmalig'
}
$('#hems').addEventListener('input',e=>{
 const hit=/^hem(Start|Extra)(\d+)$/.exec(e.target.id)
 if(!hit||hit[2]==='3')return
 if(e.target.id==='hemStart5')$('#femsAuto').checked=false
 updateManagerTotal(Number(hit[2]))
})
function syncHems(){
 const active=$('#useHems').checked
 $('#hemBox').classList.toggle('hide',!active)
 const heat=$('#hasHp').checked,car=$('#hasWb').checked
 $('#hemHeat').disabled=!heat;$('#hemEV').disabled=!car
 $('#hemFit').textContent=[car?'Wallbox':'',heat?'Wärmepumpe':''].filter(Boolean).join(' + ')||'Kein steuerbarer Verbraucher ausgewählt'

 $('#solarHint').textContent=wantsReserve()?'Bei vorhandenem Speicher wird eine spätere Ladung vor Erzeugungsspitzen getestet.':'Für den Vergleich eine der beiden Regeln und die Ladeverschiebung aktivieren.'
 const idx=$('#hemChoice').selectedIndex-1
 managers.forEach((m,i)=>{
 const toggle=$('#consider'+i)
 if(toggle){if(i===idx)toggle.checked=true;toggle.disabled=i===idx}
 const disabled=i===3?idx!==3:!toggle.checked&&idx!==i
 for(const field of ['hemStart','hemFee','hemExtra']){
  const input=$('#'+field+i)
  input.disabled=disabled
  if(field!=='hemExtra')input.placeholder='Angebot'
 }
 if(i!==3){
  updateManagerTotal(i)
  $('#hems [data-hem-reset="'+i+'"]').disabled=disabled
  if(i===5)$('#femsAuto').disabled=disabled
 }
 for(const button of $$('#hems [data-hems-price^="'+i+'-"]'))button.disabled=disabled
 })
}
$('#form').addEventListener('change',syncHems)
$('#batSizes').addEventListener('click',syncHems)
$('#hems').addEventListener('input',e=>{if(['hemEV','hemHeat'].includes(e.target.id))syncHems()})
const hMoney=v=>(Math.abs(v)<.005?0:v).toLocaleString('de-DE',{style:'currency',currency:'EUR'})
const hNum=v=>v.toLocaleString('de-DE',{maximumFractionDigits:2})
const hAuto=r=>100*r.self/(r.L||1),hShare=r=>100*r.self/(r.pv||1)
function hemsAnalysis(o,base,bill,fit,rate,preview=false,networkEligible=window.G14.has){
 const result=$('#hemResult')
 if(!preview){result.hidden=!$('#useHems').checked;if(result.hidden)return null}
 const years=nv('hemYears'),choice=$('#hemChoice').selectedIndex-1
 const amtEV=o.ev?nv('hemEV')/100:0,amtHeat=o.wp?nv('hemHeat')/100:0
 const evLimit=nv('wbP'),heatLimit=nv('hpP')
 const local=i=>i+(i>=2114&&i<7154?1:0)
 const originalHeat=Float64Array.from({length:H},(_,i)=>o.wp?wp[i]:0)
 const originalCar=Float64Array.from({length:H},(_,i)=>o.ev?ev[local(i)]:0)
 const prices=Float64Array.from({length:H},(_,i)=>rate(i)),solarRules=solarSettings()
 const eventHours=kind=>{
 const flags=new Uint8Array(H),n=nv(kind+'Days'),hour=nv(kind+'Hour')
 for(let k=0;k<n;k++){
 const day=Math.floor((k+.5)*365/n),index=day*24+hour
 flags[civilHour[index]===hour||index===2114?index:index-1]=1
 }
 return flags
 }
 const imports=eventHours('lpc'),exports=eventHours('lpp'),maxIn=nv('lpcMax')
 const limits=Float64Array.from(exports,x=>x?o.kwp*nv('lppMax')/100:Infinity)
 const control={limits,imports,maxIn}
 // Keep useful heat constant. Compare immediate recovery with anticipatory heating.
 function recover(load,early){
 const adjusted=load.slice()
 for(let i=0;i<H;i++)if(imports[i]&&adjusted[i]>maxIn){
 let left=adjusted[i]-maxIn
 for(const sign of early?[-1,1]:[1,-1]){
 for(let j=i+sign;j>=0&&j<H&&left>1e-9;j+=sign){
 if(imports[j])continue
 const add=Math.min(left,Math.max(0,heatLimit-adjusted[j]))
 adjusted[j]+=add;adjusted[i]-=add;left-=add
 }
 }
 if(left>1e-6)return null
 }
 return adjusted
 }
 const initial={car:originalCar,heat:recover(originalHeat,false),...control}
 if(!initial.heat){
 if(preview)return null
 result.innerHTML='<h3>LPC-Szenario nicht berechenbar</h3><p>Die Wärmepumpe kann die ausfallende Heizleistung nicht nachholen. Prüfe Leistung und Eingriffe im <a href="#hems">HEMS-Schritt</a>.</p>'
 return null
 }
 if(nv('lpcDays')||nv('lppDays'))base=sim({...o,plan:initial})
 const cache=new Map(),plain=bill(base)
 // Reallocate only the flexible energy inside a single availability window.
 let solarProfile
 function schedule(useCar,useHeat,mode="both",phase=false,carMode="both"){
 const key=[carMode,mode,phase,useCar,useHeat].join(':')
 if(cache.has(key))return cache.get(key)
 const heat=originalHeat.slice(),car=originalCar.slice()
 const net=Float64Array.from({length:H},(_,i)=>householdAt(i)+heat[i]+car[i]-o.kwp*pk[i])
 function shift(load,limit,fraction,block,policy="both"){
 let a=0
 while(a<H){
 const segment=block(a)
 let b=a+1
 while(b<H&&block(b)===segment)b++
 const slots=[];let pool=0
 for(let i=a;i<b;i++){
 if(!load[i]||load[i]>limit+1e-6)continue
 const move=load[i]*fraction
 load[i]-=move;net[i]-=move;pool+=move
 const room=Math.max(0,limit-load[i]),available=Math.max(0,-net[i])
 // Hourly duty cycle: below the minimum current, a charging pulse also draws mains power.
 const minimum=load===car&&limit>=4.14?(phase?1.38:4.14):0
 if(available>0&&available+load[i]<minimum){
 const pulse=minimum-load[i]
 const lost=solarRules.zero&&spot2025[i]<0?0:Math.min(available,solarRules.limit ? .6*o.kwp:Infinity)*fit
 slots.push({i,amount:pulse,price:(lost+(pulse-available)*prices[i])/pulse,solar:true})
 if(room>pulse)slots.push({i,amount:room-pulse,price:policy==='solar'?1e4:prices[i],solar:false,initial:move})
 continue
 }
 const solar=Math.min(room,available)
 const avoid=solarRules.zero&&spot2025[i]<0?solar:solarRules.limit?Math.min(solar,Math.max(0,-net[i]-.6*o.kwp)):0
 if(policy==='price'){slots.push({i,amount:room,price:prices[i]});continue}
 if(avoid>0)slots.push({i,amount:avoid,price:0,solar:true})
 if(solar>avoid)slots.push({i,amount:solar-avoid,price:fit,solar:true})
 if(room>solar)slots.push({i,amount:room-solar,price:policy==='solar'?1e4:prices[i],solar:false,initial:move})
 }
 slots.sort((x,y)=>x.price-y.price||Number(y.solar)-Number(x.solar)||x.i-y.i)
 if(policy==='solar'){
 const normal=slots.filter(x=>!x.solar)
 const remaining=Math.max(0,pool-slots.filter(x=>x.solar).reduce((a,x)=>a+x.amount,0))
 const total=normal.reduce((a,x)=>a+Math.min(x.initial,x.amount),0)
 if(total>0&&remaining<total)for(const slot of normal)slot.amount=Math.min(slot.initial,slot.amount)*remaining/total
 }
 for(const slot of slots){
 if(pool<=1e-10)break
 const amount=Math.min(pool,slot.amount)
 load[slot.i]+=amount;net[slot.i]+=amount;pool-=amount
 }
 a=b
 }
 }
 if(useHeat&&o.wp&&tot.thermal){
  if(mode!=='price'){
   solarProfile??=solarHeat(o.kwp,originalCar,amtHeat).power
   for(let i=0;i<H;i++)net[i]+=solarProfile[i]-heat[i]
   heat.set(solarProfile)
  }
 }else if(useHeat)shift(heat,heatLimit,amtHeat,i=>Math.floor(local(i)/6),mode)
 if(useCar){const start=tot.trip.away?tot.trip.arrive:evWin()[0]||0;shift(car,evLimit,amtEV,i=>Math.floor((local(i)-start)/24),carMode)}
 const plan={heat:recover(heat,false)||initial.heat,rawHeat:heat,car,...control}
 const r=sim({...o,plan}),gross=plain-bill(r)
 const out={r,gross,plan}
 cache.set(key,out);return out
 }
 const baseline={r:base,gross:0,plan:nv('lpcDays')||nv('lppDays')?initial:null}

 const best=arr=>arr.reduce((a,b)=>b.gross>a.gross+.001||Math.abs(b.gross-a.gross)<.001&&b.r.self>a.r.self?b:a)
 const benefitNames=['Wärmepumpe verschieben','Wallbox zeitlich steuern','Phasenumschaltung','Solarspitzen vermeiden','LPC · Bezug steuern','LPP · Einspeisung steuern','Dynamische Netzladung']
 function planFor(leaf){
 const leafPlans=[baseline]
 const carMode=leaf.carPrice?'both':'solar'
 if(leaf.car)leafPlans.push(schedule(true,false,'both',false,carMode))
 const heatMode=leaf.heatSolar?(leaf.heatPrice?'both':'solar'):'price'
 if(amtHeat&&(leaf.heatSolar||leaf.heatPrice)){
 leafPlans.push(schedule(false,true,heatMode))
 if(leaf.car)leafPlans.push(schedule(true,true,heatMode,false,carMode))
 }
 const canGrid=leaf.grid&&o.cap>0&&($('#dyn').checked||($('#variable').checked&&networkEligible))
 const phasePlans=leaf.switchable&&amtEV?[schedule(true,false,'both',true,carMode)]:[]
 if(phasePlans.length&&amtHeat&&(leaf.heatSolar||leaf.heatPrice))phasePlans.push(schedule(true,true,heatMode,true,carMode))
 function evaluate(plan){
 const r=sim({...o,plan})
 return {plan,r,gross:plain-bill(r)}
 }
 function improve(trial,k,patch){
 const candidate=evaluate({...trial.plan,...patch})
 if(candidate.gross<=trial.gross+.000001)return trial
 const parts=trial.parts.slice()
 parts[k]=candidate.gross-trial.gross
 return {...candidate,parts}
 }
 function optimize(t){
 const p=t.plan||initial,parts=benefitNames.map(()=>0)
 const heatOnly=p.rawHeat&&p.rawHeat.some((v,i)=>v!==originalHeat[i])?evaluate({...initial,heat:p.heat}).gross:0
 parts[0]=heatOnly
 const phaseIndex=phasePlans.indexOf(t)
 const regular=phaseIndex<0?t:schedule(true,phaseIndex===1,phaseIndex===1?heatMode:'both',false,carMode)
 parts[1]=regular.gross-heatOnly
 parts[2]=t.gross-regular.gross
 let trial={...t,plan:p,parts}
 if(leaf.canShift&&o.cap)trial=improve(trial,3,{delay:true})
 if(leaf.lpc){const heat= recover(p.rawHeat||originalHeat,true);if(heat)trial=improve(trial,4,{heat})}
 if(leaf.lpp)trial=improve(trial,5,{reserveExport:true})
 if(canGrid)trial=improve(trial,6,{buy:prices,cellLpc:leaf.cellLpc})
 return trial
 }
 return {...best([...leafPlans,...phasePlans].map(optimize)),available:[leaf.heatSolar,leaf.car,!!leaf.switchable,!!leaf.canShift,!!leaf.lpc,!!leaf.lpp,!!canGrid]}
 }
 const battery=o.cap>0,tariff=$('#dyn').checked||($('#variable').checked&&networkEligible)
 const plans=new Map()
 function simulateManager(i){
  const m=managers[i],caps=new Set(m.caps.split(' '))
  const car=!!amtEV&&tot.ev>0&&caps.has('car')
  const heat=!!amtHeat&&tot.wp>0&&caps.has('heat')
  const fitCheck={
   car,carPrice:car&&tariff&&caps.has('carPrice'),
   heatSolar:heat,heatPrice:heat&&tariff&&caps.has('heatPrice'),
   switchable:car&&caps.has('phase')&&evLimit>=4.14&&$('#phaseAuto').checked,
   canShift:battery&&caps.has('delay')&&wantsReserve()&&(i!==4||$('#smartMeter').checked),
   grid:battery&&tariff&&caps.has('grid')&&$('#gridAuto').checked,
   lpc:heat&&caps.has('lpc')&&nv('lpcDays')>0,
   cellLpc:nv('lpcDays')>0,lpp:battery&&caps.has('lpp')&&nv('lppDays')>0
  }
  const compatible=!!(fitCheck.canShift||fitCheck.grid||fitCheck.lpp||fitCheck.lpc||fitCheck.carPrice||fitCheck.heatPrice||o.kwp>0&&(car||heat))
  const key=JSON.stringify(fitCheck)
  if(!plans.has(key))plans.set(key,compatible?planFor(fitCheck):{...baseline,parts:benefitNames.map(()=>0),available:benefitNames.map(()=>false)})
  const trial=plans.get(key)
  const {start,fee,priced,purchase,extra}=managerPrice(i,o)
  const net=fee===null?null:trial.gross-fee
  const powerDiff=$('#dyn').checked?base.spot-trial.r.spot+(base.grid-trial.r.grid)*nv('surcharge')/100:(base.grid-trial.r.grid)*nv('preis')
  const change=nv('steig')/100
  const flow=priced?investmentFlow(net,powerDiff,change,years,start):null
  const balance=flow?.balance??null
  fitCheck.status=!compatible?'Keine passende Flexibilität':!priced?'Preis offen · Angebot ergänzen':'Funktionsprofil · Gerätefreigabe prüfen'
  return {...trial,index:i,m,compatible,fitCheck,start,fee,priced,purchase,extra,net,balance,powerDiff,change,pay:flow?.pay??null}
 }
 if(preview){
  const candidates=new Map()
  for(const i of preview){
   const trial=simulateManager(i)
   if(trial.compatible&&trial.priced)candidates.set(i,{r:trial.r,original:base,fit:trial.fitCheck})
  }
  return candidates
 }
 const options=managers.flatMap((m,i)=>i===choice||i!==3&&$('#consider'+i).checked?[simulateManager(i)]:[])
  .sort((a,b)=>Number(b.compatible)-Number(a.compatible)||Number(b.priced)-Number(a.priced)||(b.balance??b.gross)-(a.balance??a.gross))
 const top=options.find(x=>x.compatible&&x.priced&&x.index!==3)
 const chosen=options.find(x=>x.index===choice)
 const focus=chosen||top||options.find(x=>x.compatible)
 if(!focus){
  result.innerHTML='<h3>Keine passende Flexibilität</h3><p>Prüfe PV, Tarif, Ladefenster und steuerbare Geräte.</p><a href="#hems">HEMS-Einstellungen bearbeiten →</a>'
  return null
 }
 const rec=!top?'Keine Rangfolge ohne vollständige Produktkosten.':top.balance>.005?'Bestes vollständig bepreistes Profil über '+years+' Jahre: '+top.m.name+' ('+hMoney(top.balance)+').':'Über '+years+' Jahre ist keine der vollständig bepreisten Produktoptionen günstiger als der Betrieb ohne HEMS.'
 const managed=focus.r,fmtPay=x=>!x.priced?'Preis offen':x.pay===null?'Nicht im Vergleichszeitraum':x.pay===0?'Ab Betriebsbeginn':hNum(x.pay)+' Jahre'
 const rows=[['Autarkie',hAuto(base),hAuto(managed),'%'],['Eigenverbrauchsquote',hShare(base),hShare(managed),'%'],['Selbst genutzter Solarstrom',base.self,managed.self,'kWh'],['Netzbezug',base.grid,managed.grid,'kWh'],['Stromkosten',plain,bill(managed),'€'],...(focus.fee===null?[]:[['Kosten inkl. laufendem HEMS',plain,bill(managed)+focus.fee,'€']])]
 const leaf=focus.fitCheck,canGrid=focus.available[6]
 for(const x of options){
 let cents=0
 x.values=benefitNames.map((name,i)=>{
 const next=Math.round(100*x.parts.slice(0,i+1).reduce((a,b)=>a+b,0))
 const amount=(next-cents)/100;cents=next
 return x.compatible&&x.available[i]?amount:null
 })
 x.values.push(...[x.gross,x.fee===null?null:-x.fee,x.net].map(v=>x.compatible?v:null))
 }
 const labels=[...benefitNames,'Stromkostenvorteil','Laufende Kosten','Nettovorteil pro Jahr']
 const comparison='<h3>Jährliche Einsparungen im direkten Vergleich</h3><div class="hemTable"><table class="tb" id="featureCompare"><thead><tr><th>Funktion</th>'+options.map(x=>'<th>'+shortNames[x.index]+(x.compatible?'':'<br><small>Auswahl prüfen</small>')+'</th>').join('')+'</tr></thead><tbody>'+labels.map((l,i)=>{
 const max=Math.max(0,...options.map(x=>x.values[i]??0))
 return '<tr><td>'+l+'</td>'+options.map(x=>{
 const v=x.values[i],best=v===max&&v>0
 return '<td style="white-space:nowrap;'+(best?'color:var(--g);font-weight:700;background:rgba(78,225,171,.08)':v<0?'color:var(--err)':'')+'">'+(v===null?'–':hMoney(v))+'</td>'
 }).join('')+'</tr>'
 }).join('')+'</tbody></table></div><p class="hint">Grün markiert den höchsten positiven Beitrag je Zeile. Ein Strich bedeutet, dass die Funktion nicht angesetzt wird oder der Preis fehlt. 0 € bedeutet keinen zusätzlichen Vorteil im gewählten Plan. Die Beiträge hängen von der Reihenfolge ab. Alle Spalten nutzen dieselben Lasten und Preise. Die Investition folgt im Mehrjahresvergleich.</p>'
 const notes=[tot.thermal?'PV-Vorwärmung im Stundenmodell':leaf.heatPrice?'PV und Preis im 6-Stunden-Fenster':'PV im 6-Stunden-Fenster',leaf.carPrice?'PV und Preis im Ladefenster':'PV im Ladefenster',
 leaf.switchable?'1,38 statt 4,14 kW Mindestleistung':'Deaktiviert oder zu geringe Ladeleistung',
 leaf.canShift?'Prognosebasierte Ladung':'Keine aktive Regel oder kein Speicher',
 !nv('lpcDays')?'Keine Eingriffe':leaf.lpc?nv('lpcDays')+' Tage · Wärme vorziehen':canGrid?'Ladelimit im Netzladeplan enthalten':'Keine flexible Heizlast',
 !nv('lppDays')?'Keine Eingriffe':leaf.lpp?nv('lppDays')+' Tage · Speicherplatz freihalten':'Kein Speicher',
 canGrid?hNum(managed.gridCharge)+' kWh geladen · '+hNum(managed.gridDis)+' kWh genutzt':!$('#gridAuto').checked?'Deaktiviert':'Tarif, Kein Speicher']
 let cents=0
 focus.breakdown=benefitNames.map((name,i)=>{
 const next=Math.round(100*focus.parts.slice(0,i+1).reduce((a,b)=>a+b,0))
 const amount=(next-cents)/100;cents=next
 return [name,amount,focus.available[i]?notes[i]:'Im Profil oder Szenario inaktiv']
 })
 result.innerHTML=`<h3>Home Energy Management</h3><div class="hemHorizon"></div><b>${rec}</b>${comparison}
 <p>Detailvergleich für ${productLink(focus.m)} · ${focus.fitCheck.status}</p>
 ${focus.fitCheck.canShift?'<p>'+(focus.plan?.delay?'Verschobene Speicherladung gewählt.':'Sofortladung bleibt im Modell vorteilhaft oder gleichwertig.')+' Abregelung: '+hNum(base.cut)+' → '+hNum(managed.cut)+' kWh. Unvergütete Einspeisung: '+hNum(base.free)+' → '+hNum(managed.free)+' kWh.</p>':''}
 ${focus.priced&&focus.compatible?`<div class="decision" style="color:var(${focus.net<0?'--err':'--g'})">${hMoney(Math.abs(focus.net))} ${focus.net<0?'Mehrkosten':'Ersparnis'} pro Jahr</div>
 <p>${hMoney(focus.gross)} Stromersparnis abzüglich ${hMoney(focus.fee)} laufender Kosten. Einmalig ${hMoney(focus.start)}. Amortisation · ${fmtPay(focus)}.</p>`:
 `<p>${hMoney(focus.gross)} Stromersparnis vor Kosten. Gesamtberechnung ohne HEMS. ${focus.fitCheck.status}.</p>`}
 <h3>Was spart jede Funktion pro Jahr?</h3>
 <div class="hemTable"><table class="tb"><tr><th>Funktion</th><th>Modellannahme</th><th>Vorteil / Jahr</th></tr>
 ${focus.breakdown.map(([title,value,note])=>'<tr><td>'+title+'</td><td>'+note+'</td><td style="color:var('+(value<0?'--err':value>0?'--g':'--mut')+')">'+hMoney(value)+'</td></tr>').join('')}
 <tr><td colspan="2">Stromkostenvorteil</td><td>${hMoney(focus.gross)}</td></tr>
 <tr><td colspan="2">Laufende Kosten</td><td>${focus.fee===null?'Offen':hMoney(-focus.fee)}</td></tr>
 <tr><td colspan="2"><b>Jährlicher Nettovorteil</b></td><td><b>${focus.net===null?'Offen':hMoney(focus.net)}</b></td></tr></table></div>
 <p class="hint">Jede Zeile zeigt die Änderung gegenüber der vorherigen Stufe des gewählten Plans. Die Reihenfolge beeinflusst die Aufteilung. Negative Werte sind Mehrkosten. 0 € bedeutet keinen zusätzlichen Beitrag. Einmalige Kosten fließen in die Amortisation ein.</p>
 <p class="hint">${focus.compatible?'Stundenmodell mit idealer Prognose. Netzladung höchstens zwölf Stunden im Voraus bis zum nächsten PV-Überschuss, mit Speicherverlusten, ohne Wiederverkauf und ohne Alterungskosten. Ladeplanung mit 6 A Mindeststrom je Phase und 230 V. Innerhalb einer Stunde werden Energiemengen gemittelt, Schaltpausen entfallen. ':''}${nv('lpcDays')||nv('lppDays')?'Beide Vergleichsfälle enthalten die angenommenen Netzbefehle. Vorheizen und Freihalten von Speicherplatz setzen die Kenntnis der simulierten Eingriffszeiten voraus und sind keine zugesicherten Produkteigenschaften. Die übrigen Tabellen zeigen den Ausgangsfall ohne Eingriffe. LPC begrenzt auch die Netzladung im Ladeplan. Keine zusätzliche §-14a-Pauschale.':''}</p>
 <div class="hemTable"><table class="tb"><tr><th>Jahresvergleich</th><th>Ohne HEMS</th><th>Mit HEMS</th><th>Änderung</th></tr>
 ${rows.map(([l,a,b,u])=>'<tr><td>'+l+'</td><td>'+hNum(a)+' '+u+'</td><td>'+hNum(b)+' '+u+'</td><td>'+(b-a>.005?'+':'')+hNum(b-a)+' '+(u==='%'?'Prozentpunkte':u)+'</td></tr>').join('')}</table></div>
 <h3>Wirtschaftlichkeit nach ${years} Jahren</h3>
 <div class="hemTable"><table class="tb"><tr><th>System</th><th>Kauf inkl. Einbau</th><th>Gebühr/Jahr</th><th>Stromersparnis/Jahr</th><th>Netto/Jahr</th><th>Saldo nach Kauf</th><th>Kaufpreisgrenze</th></tr>
 ${options.map(x=>{
  const amount=v=>v===null?'Offen':hMoney(v)
  const status=x===top&&top.balance>.005?'Beste Bilanz':!x.priced?'Angebot ergänzen':''
  return '<tr><td>'+productLink(x.m)+(status?' <small>'+status+'</small>':'')+'</td><td>'+amount(x.start)+'</td><td>'+amount(x.fee)+'</td>'+
   (x.compatible?'<td>'+amount(x.gross)+'</td><td>'+amount(x.net)+'</td><td>'+amount(x.balance)+'</td><td>'+(!x.priced?'Offen':x.balance+x.start>0?hMoney(x.balance+x.start):'Kein Überschuss')+'</td>':'<td colspan="4">'+x.fitCheck.status+'</td>')+'</tr>'
 }).join('')}</table></div>
 <p>Strompreissteigerung ${hNum(nv('steig'))} % pro Jahr auf den Netzbezug. Richtwerte oder eigene Angaben. Enpal und RailX+ verwenden ohne eigenes Angebot geschätzte Paket- bzw. Vergleichspreise. Die Rangfolge berücksichtigt Funktionen, Einmalkosten und jährliche Gebühren vor Zuschüssen. Offene Preise bleiben außerhalb der Wertung. Bitte prüfe die Kompatibilität beim Hersteller.</p><p>Die Kaufpreisgrenze zeigt, wie viel du inklusive Einrichtung höchstens zahlen kannst, um nach ${years} Jahren die Kosten zu decken.</p><p class="hint">Gleiche Anlage, gleicher Energiebedarf und Tarif. Wir testen zeitlich verschobene Lade- und Heizpläne gegen den Ausgangsplan und behalten den günstigsten. Die aktivierten Zusatzfunktionen werden für jedes System stufenweise getestet. Ideale Kenntnis der simulierten Stundenwerte, gleichbleibende Gebühren und keine Finanzierung. Ergebnisse sind Potenziale, keine Produktgarantien. Die übrigen Ergebnistabellen zeigen den Ausgangsfall ohne HEMS.</p><a href="#hems">Annahmen ändern →</a>`
 drawHemsHorizon(result.querySelector(".hemHorizon"),options)
 return {focus,years,rec,rows,labels,fmtPay:fmtPay(focus),options}
}


// Same constant annual net benefit and upfront costs as the product comparison.
function hemsHorizon(options){
 const ranked=options.filter(x=>x.compatible&&x.priced).map(x=>{
  const flow=investmentFlow(x.net,x.powerDiff??0,x.change??0,20,x.start,true)
  const series=flow.series.map(v=>v-x.start)
  return {...x,pay:flow.pay,series,end:Math.round(series[20]*100)}
 }).sort((a,b)=>b.end-a.end||a.index-b.index)
 const winners=ranked.filter(x=>x.end>0&&x.end===ranked[0].end)
 return {ranked,winners}
}
function drawHemsHorizon(host,options){
 const {ranked,winners}=hemsHorizon(options)
 if(!ranked.length){
  host.textContent='Für den 20-Jahres-Vergleich fehlen passende flexible Verbraucher oder vollständige Kosten.'
  return
 }
 const colors=['#baff69','#60dcff','#ffbf69','#d5a5ff','#ff8597','#49e6b4','#8d9aff','#f8e456','#f088da','#57a7ff','#f4f9ff']
 const visible=new Set(ranked.map(x=>x.index))
 const excluded=options.filter(x=>!x.compatible||!x.priced)
 const name=x=>x.m.name
 const term=x=>x.pay===null?'Keine':x.pay>20?'Über 20 J.':x.pay===0?'Sofort':hNum(Math.ceil(x.pay*10)/10)+' J.'
 const leader=winners.length?winners.map(name).join(' · '):'Ohne HEMS'
 host.innerHTML=`
 <div class="hhTop"><div><span>Höchste Nettoersparnis nach 20 Jahren</span><strong>${leader}</strong></div><b>${hMoney(winners.length?winners[0].series[20]:0)}</b></div>
 <p class="hint">${winners.length?'':'Kein verglichenes System erzielt einen positiven Saldo. '}Die Linien starten mit den Kosten für Kauf und Einbau. Der Schnittpunkt mit 0 € zeigt die Amortisation. Grundlage sind jährliche Einsparungen nach Gebühren, vor Zuschüssen.</p>
 <div class="hhPlot"><svg role="img" aria-label="Kumulierter Saldo je HEMS in Euro von Jahr 0 bis 20. Einzelwerte stehen unter dem Regler."></svg></div>
 <label class="hhSlider">Jahr <output>20</output><input type="range" min="0" max="20" value="20" step="1" aria-label="Vergleichsjahr"></label>
 <div class="hhActions"><button type="button" class="btn">Alle zeigen</button><button type="button" class="btn">Beste drei</button></div>
 <div class="hhRow hhHead"><span>System</span><span>Amortisation</span><span>Jahr 20</span></div>
 ${ranked.map(x=>`<label class="hhRow" style="--line:${colors[x.index]}"><span><input type="checkbox" checked aria-label="${name(x)} im Diagramm"> ${name(x)}</span><span>${term(x)}</span><b></b></label>`).join('')}
 <p class="hint">Systeme antippen, um Linien ein- oder auszublenden. Die Rangfolge gilt für Jahr 20, unabhängig vom kürzeren oder längeren Zeitraum der Detailrechnung. Gleiche Verläufe können sich überdecken. Ein negatives Ergebnis bedeutet Mehrkosten gegenüber dem Betrieb ohne HEMS.</p>
 ${excluded.length?'<p class="hint">Ohne Kurve · '+excluded.map(x=>name(x)+' ('+x.fitCheck.status+')').join(', ')+'</p>':''}`
 const svg=host.querySelector('svg'),slider=host.querySelector('input[type=range]')
 const rows=Array.from(host.querySelectorAll('label.hhRow'))
 let highlight=null
 function render(){
  const year=Number(slider.value)
  host.querySelector('output').textContent=year
  host.querySelector('.hhHead span:last-child').textContent='Jahr '+year
  const shown=ranked.filter(x=>visible.has(x.index))
  const bounds=shown.flatMap(x=>x.series)
  const low=Math.min(0,...bounds),high=Math.max(0,...bounds)
  const raw=Math.max(1,(high-low)/5),base=10**Math.floor(Math.log10(raw))
  const step=[1,2,2.5,5,10].find(n=>n*base>=raw)*base
  const min=Math.floor(low/step),max=Math.max(min+1,Math.ceil(high/step))
  const y=v=>16+220*(max-v/step)/(max-min)
  const line=(x1,y1,x2,y2,stroke,attrs='')=>`<line x1="${x1}%" y1="${y1}" x2="${x2}%" y2="${y2}" stroke="${stroke}" ${attrs}/>`
  let plot=''
  for(let i=min;i<=max;i++){
   const pos=y(i*step)
   plot+=line(0,pos,100,pos,i?'#ffffff20':'#d0e7e5',i?'':'stroke-dasharray="5 3"')
   plot+='<text x="-8" y="'+(pos+4)+'" text-anchor="end">'+hNum(i*step)+' €</text>'
  }
  for(let t=0;t<=20;t+=5)plot+='<text x="'+5*t+'%" y="258" text-anchor="middle">'+t+'</text>'
  plot+=line(year*5,10,year*5,242,'#ffffff88')
  for(const x of shown.reverse().sort((a,b)=>Number(a.index===highlight)-Number(b.index===highlight))){
   const color=colors[x.index],active=x.index===highlight
   plot+='<g opacity="'+(highlight===null||active?1:.22)+'">'
   for(let t=1;t<=20;t++)plot+=line(5*(t-1),y(x.series[t-1]),5*t,y(x.series[t]),color,'stroke-width="'+(active?4:2)+'"')
   if(x.pay!==null&&x.pay<=20)plot+='<circle cx="'+5*x.pay+'%" cy="'+y(0)+'" r="4" fill="#10232a" stroke="'+color+'" stroke-width="2"/>'
   plot+='<circle cx="'+year*5+'%" cy="'+y(x.series[year])+'" r="4" fill="'+color+'"/></g>'
  }
  svg.innerHTML=plot
  rows.forEach((row,i)=>{
   const x=ranked[i],on=visible.has(x.index)
   const check=row.querySelector('input')
   check.checked=on
   check.disabled=on&&visible.size===1
   row.querySelector('b').textContent=hMoney(x.series[year])
  })
 }
 function selectYear(e){
  const box=svg.getBoundingClientRect()
  slider.value=Math.round(20*(e.clientX-box.left)/box.width)
  render()
 }
 svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);selectYear(e)}
 svg.onpointermove=e=>{if(e.buttons)selectYear(e)}
 slider.oninput=render
 rows.forEach((row,i)=>{
  const id=ranked[i].index
  row.onchange=()=>{
   if(visible.has(id))visible.delete(id)
   else visible.add(id)
   highlight=null;render()
  }
  row.onpointerenter=e=>{if(e.pointerType==='mouse'&&visible.has(id)){highlight=id;render()}}
  row.onpointerleave=()=>{highlight=null;render()}
 })
 host.querySelectorAll('button').forEach((btn,i)=>{
  btn.onclick=()=>{
   visible.clear()
   ranked.slice(0,i?3:ranked.length).forEach(x=>visible.add(x.index))
   render()
  }
 })
 render()
}
