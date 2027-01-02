// Each candidate keeps the existing system. k and c are additions only.
function advisorRelief(sys){
 if(!$("#m14").selectedIndex)return {variable:false,value:()=>0}
 const devices=G14.eligible.filter(d=>d.k==='hp'?sys.wp:sys.ev)
 const module=$('#m14').selectedIndex
 const variable=devices.length>0&&module===3
 let fixed=0
 if(devices.length&&module){
  if(module===2){
   const auto=devices.reduce((s,d)=>s+d.kwh,0)
   const kwh=$('#v2kwh').value!==''&&devices.length===G14.eligible.length?nv('v2kwh'):auto
   const sheet=automaticSheet(),ap=nv('ap')
   fixed=kwh*(sheet?ap-sheet.m2:ap*nv('red')/100)/100-($('#gpEr').checked?0:nv('gp'))
  }else fixed=nv('pausch')-(variable?nv('meterExtra'):0)
 }
 return {variable,value:q=>fixed+(variable?q.network:0)}
}
function variantKey(o){return [o.kwp,o.cap,+o.wp,+o.ev].join('/')}
function stressBalance(balance,powerDiff,change,life){
 const factor=change?((1+change)**life-1)/change:life
 return balance-Math.abs(powerDiff)*factor*.2
}
function investmentAdvice({cost,life,fit,price,dynamic,extra,collect,prepared},preview=false){
 const limit=$('#noLimit')?.checked?Infinity:Math.max(0,nv('investLimit')-nv('cashReserve')),goal=$('#investGoal').selectedIndex
 const build=newConstruction()
 const existing={kwp:$('#hasPv').checked?nv('exPv'):0,cap:$('#hasBat').checked?nv('exBat'):0,
  wp:$('#hasHp').checked&&$('#hpStat').value==='Vorhanden',ev:$('#hasWb').checked&&$('#wallStatus').value==='Vorhanden'}
 const canHeat=$('#hasHp').checked&&!existing.wp,canCar=$('#hasWb').checked&&!existing.ev
 const old=sim(build?{...existing,wp:canHeat,ev:canCar}:existing),prior=cost(old)-(build?0:nv('priorRelief'))
 const roof=roofCapacity()
 const max=Math.max(0,Math.round((roof-existing.kwp)*100)/100)
 const sizes=[...new Set([0,2,4,6,8,10,12,14,16,18,20,25,30,nv('kwp'),Math.min(max,30)])].filter(v=>v<=max)
 const stores=[...new Set([0,2,5,8,10,15,20,25,30,nv('cap')])]
 if($('#fineSearch').checked){
  for(const [list,center,step,top] of [[sizes,nv('kwp'),.5,Math.min(max,30)],[stores,nv('cap'),1,30]]){
   for(const shift of [-2,-1,1,2]){
    const v=Math.round((center+shift*step)*100)/100
    if(v>0&&v<=top&&!list.includes(v))list.push(v)
   }
  }
 }
 const pumpCost=nv('pricePump')+nv('installPump'),pumpGrant=pumpFunding().amount
 const wallCost=nv('priceWall')+nv('installWall')
 const pvUnit=nv('cPv')+nv('installPV'),batUnit=nv('cBat')+nv('installBat')
 const change=nv('steig')/100,maintenance=nv('wart')/100
 const choice=$('#hemChoice').selectedIndex-1
 const offers=managers.map((m,i)=>({name:m.name,...managerPrice(i),index:i}))
  .filter(h=>h.priced&&$('#investHems').checked&&(choice>=0?h.index===choice:h.index!==3&&$('#consider'+h.index).checked))
 const required=['','car','heatSolar','switchable','grid','carPrice'][$('#requiredControl').selectedIndex]
 const options=[],groups=new Map()
 const sort=(a,b)=>a.score-b.score||b.balance-a.balance||a.net-b.net
 function assess(p,q,offer=null,controlAdjustment=0){
  const net=p.invest+(offer?Math.max(0,offer.start-nv('grant4')):0)
  if(net>limit+1e-7)return
  const gain=prior+controlAdjustment+p.avoided-cost(q)+p.relief.value(q)-p.gross*maintenance-nv('offerFee')-(offer?.fee||0)
  const powerDiff=cost(old)-cost(q)+(old.paid-q.paid)*fit
  const incremental=net-p.reference
  const flow=investmentFlow(gain,powerDiff,change,life,incremental)
  const balance=flow.balance,pay=flow.pay??Infinity
  const aut=q.self/(q.L||1)
  const stress=stressBalance(balance,powerDiff,change,life)
  const score=[-balance,pay,-aut,-gain,net,-stress][goal]
  const row={...p,offer,net,gain,aut,balance,pay,score,stress,powerDiff,grant:p.gross+(offer?.start||0)-net}
  if(offer||p.k||p.c||p.pump||p.wall)options.push(row)
  return row
 }
 for(const pump of canHeat?[false,true]:[false])for(const wall of canCar?[false,true]:[false]){
  if(build&&(pump!==canHeat||wall!==canCar))continue
  const avoided=build?(Number(pump)*pumpCost+Number(wall)*wallCost)*maintenance:(pump?nv('heat')*nv('oldHeatRate')/100:0)+(wall?tot.ev*nv('oldCarRate')/100:0)
  const devices={wp:existing.wp||pump,ev:existing.ev||wall}
  const relief=advisorRelief(devices)
  for(const k of sizes)for(const c of stores){
   const sys={...devices,kwp:existing.kwp+k,cap:existing.cap+c}
   if($('#skipPV')?.checked&&k||$('#skipBat')?.checked&&c)continue
   if(c&&!sys.kwp&&!dynamic&&!relief.variable)continue
   const grants=regionalFunding({k,c,wall}).grants
   const amounts=[k*pvUnit,c*batUnit,wall?wallCost:0,pump?pumpCost:0]
   const gross=amounts.reduce((a,b)=>a+b,0)
   const invest=amounts.reduce((a,v,i)=>a+Math.max(0,v-(i===3?pumpGrant:grants[i])),0)
   if(invest>limit+1e-7)continue
   if(collect){collect.push(sys);continue}
   const base=prepared?.get(variantKey(sys))??sim(sys)
   const reference=build?Math.max(0,amounts[2]-grants[2])+Math.max(0,amounts[3]-pumpGrant):0
   const row=assess({k,c,wall,pump,sys,gross,invest,avoided,relief,reference},base)
   if(!offers.some(o=>invest+Math.max(0,managerPrice(o.index,sys).start-nv('grant4'))<=limit))continue
   if(!sys.wp&&!sys.ev&&!sys.cap)continue
   const key=[pump,wall,!!sys.cap].join()
   if(!groups.has(key))groups.set(key,[])
   groups.get(key).push({...row,base})
  }
 }
 if(collect)return
 // Bound dispatch planning on mobile. Include the best affordable designs and the cheapest entry in each group.
 for(const rows of groups.values()){
  const pool=required==='car'||required==='heatSolar'?rows.filter(x=>x.sys.kwp>0):rows
  if(!pool.length)continue
  const shortlist=new Set([...pool.sort(sort).slice(0,2),pool.reduce((a,b)=>a.net<=b.net?a:b)])
  if(nv('minSelf'))shortlist.add(pool.reduce((a,b)=>a.aut>=b.aut?a:b))
  for(const p of shortlist){
   const variable=p.relief.variable
   const rate=i=>(dynamic?spot2025[i]*1.19/1000+extra:price)-(variable?gridRates[i]:0)
   const trials=hemsAnalysis(p.sys,p.base,q=>cost(q)-p.relief.value(q),fit,rate,offers.map(h=>h.index),variable)
   for(const offer of offers){
    const trial=trials?.get(offer.index)
    if(!trial||(required&&!trial.fit[required]))continue
    // Isolate the controller gain from the cost of the same network interventions.
    const adjusted=q=>cost(q)-p.relief.value(q)
    const correction=adjusted(trial.original)-adjusted(p.base)
    assess(p,trial.r,{...offer,...managerPrice(offer.index,p.sys)},correction)
   }
  }
 }
 const eligible=options.filter(p=>(!required||p.offer)&&p.aut*100+1e-8>=nv('minSelf')&&(goal!==5||p.stress>.005))
 const ranked=eligible.filter(p=>goal===2?p.aut>old.self/(old.L||1)+1e-8:p.balance>0.005&&(goal!==3||p.gain>0)).sort(sort)
 const winner=ranked[0]
 const title=$('#investGoal').value
 const message=required&&!eligible.length?'Keine passende Variante. HEMS-Auswahl, Geräte, Funktionsvorgabe, Mindestautarkie und Budget prüfen.':options.length?'Keine geprüfte Investition verbessert das Ziel unter den gewählten Bedingungen.':'Keine der geprüften Neuanschaffungen passt ins Budget.'
 const label=p=>[p.k?hNum(p.k)+' kWp PV':'',p.c?hNum(p.c)+' kWh Speicher':'',p.pump?'Wärmepumpe':'',p.wall?'Wallbox':'',p.offer?.name].filter(Boolean).join(' + ')
 const payText=p=>Number.isFinite(p.pay)?hNum(p.pay)+' Jahre':'Über '+life+' Jahre'
 const summary=winner?label(winner):'Bestand beibehalten'
 const details=(required?'Pflichtfunktion '+$('#requiredControl').value+'. ':'')+(nv('minSelf')?'Mindestautarkie '+hNum(nv('minSelf'))+' %. ':'')+(Number.isFinite(limit)&&nv('cashReserve')?'Reserve '+hMoney(nv('cashReserve'))+' bereits abgezogen. ':'')+(goal===5?'Für den Preisstresstest muss der Saldo auch bei ±20 % Bezugspreis positiv sein. ':'')+'PV-Zubau bis '+hNum(Math.min(max,30))+' kWp, Speicher bis 30 kWh in Stufen. Bestand bleibt erhalten. '+(offers.length?'HEMS für eine Vorauswahl je Geräte- und Speichergruppe mit individuellen Funktionsprofilen und vollständigen Preisangaben. ':'Ohne HEMS. ')+(goal===2?'Autarkie bezieht sich auf den jeweiligen Strombedarf. Auch unwirtschaftliche Varianten sind möglich.':'Nur positive Überschüsse über die Nutzungsdauer zählen.')+' Eigene Zuschüsse gelten als Festbeträge. Förderfähigkeit für die empfohlene Größe prüfen.'
 const metric=(name,value)=>'<div class="kpi"><div class="l">'+name+'</div><strong>'+value+'</strong></div>'
 if(preview)return {winner,title,summary,limit,message,count:options.length}
 const choices=investmentChoices(ranked,label)
 $('#advice').innerHTML=`<div class="ch"><div><h2>Investitionsberater</h2><p>${title} · ${Number.isFinite(limit)?'Budget '+hMoney(limit):'Ohne Budgetgrenze'} · ${life} Jahre</p></div></div>
 <h3 style="color:var(--g)">${summary}</h3>
 ${winner?`<div class="kpis">${metric('Eigenanteil',hMoney(winner.net))}${metric('Ersparnis im 1. Jahr',hMoney(winner.gain))}${metric('Überschuss nach '+life+' Jahren',hMoney(winner.balance))}${metric('Autarkie',hNum(winner.aut*100)+' %')}</div>
 <p>Amortisation · ${payText(winner)}. Zuschüsse · ${hMoney(winner.grant)}. ${Number.isFinite(limit)?'Restbudget '+hMoney(Math.max(0,limit-winner.net)):''}</p>
 ${winner.balance<0?'<p class="st w">Das Autarkieziel führt im Modell zu einem Verlust.</p>':''}
 <p>Empfohlener Zubau, getrennt von deiner aktuellen Simulation.</p>
 <button class="btn p" type="button" id="applyAdvice">Empfehlung übernehmen</button>
 ${ranked.length>1?'<details class="as"><summary>Weitere passende Kombinationen</summary>'+ranked.slice(1,4).map(p=>'<p><b>'+label(p)+'</b><br>Eigenanteil '+hMoney(p.net)+' · Überschuss '+hMoney(p.balance)+' · Autarkie '+hNum(p.aut*100)+' % · Amortisation '+payText(p)+' · erstes Jahr '+hMoney(p.gain)+'</p>').join('')+'</details>':''}`:'<p>'+message+'</p>'}
 ${choiceTable(choices,life)}
 <p class="hint">${options.length} Varianten im Budget. ${details}</p><a href="#standort">Budget und Ziel ändern →</a>`
 function apply(winner){
  const measurements=window.projectMeasurements?.capture()
  const previous=captureInputs()
  const next={...previous,kwp:winner.k,cap:winner.c,hasHp:winner.sys.wp,hasWb:winner.sys.ev,useHems:!!winner.offer}
  if(winner.offer)next.hemChoice=winner.offer.name
  function switchTo(values){
   restoreInputs(values)
   if(measurements)window.projectMeasurements.restore(measurements)
   save();showEnerSim()
  }
  switchTo(next)
  const undo=$('#applyAdvice')
  const back=undo||document.createElement('button')
  if(!undo){back.type='button';back.className='btn';$('#advice').append(back)}
  back.textContent='Übernahme rückgängig machen'
  back.onclick=()=>switchTo(previous)
  $('#advice').scrollIntoView({block:'start'})
 }
 if(winner)$('#applyAdvice').onclick=()=>apply(winner)
 for(const button of $$('#advice [data-choice]'))button.onclick=()=>apply(choices[Number(button.dataset.choice)].plan)
 return {winner,title,summary,limit,message,details,count:options.length,choices}
}
