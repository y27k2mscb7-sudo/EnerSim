// The house and chart use identical chronological indices, including 23/25-hour days.
const chargeDays=[]
civilHour.forEach((hour,i)=>{if(hour===0)chargeDays.push(i)})
chargeDays.push(civilHour.length)

// The main plan models charging demand, without tracking a traction battery.
// Anchor each driving day at the requested reserve and use its actual charge profile.
function estimatedCarCharge(capacity,plan){
 const drive=tot.trip.need/365
 if(drive>capacity)return null
 const start=Math.max(0,capacity*nv('carMin')/100-drive)
 const soc=new Float32Array(H)
 let energy=start
 for(const {i,drive:depart} of carSchedule(civilHour,tot.trip.depart,tot.trip.arrive,[],tot.trip.schedule)){
  if(depart)energy=start
  const local=i+(i>=2114&&i<7154?1:0)
  energy=Math.min(capacity,energy+(plan?plan.car[i]:ev[local]))
  soc[i]=energy
 }
 return soc
}
// Household and regular EV demand use local time. HEMS and V2H use chronological hours.
function chartLoads(data,series,plan){
 const household=Float32Array.from({length:H},(_,i)=>householdAt(i))
 const heat=data.hp?(plan?.heat??wp):null
 const wall=data.wb?(series.inCar??plan?.car??Float32Array.from({length:H},(_,i)=>ev[i+(i>=2114&&i<7154?1:0)])):null
 return {household,heat,wall}
}
// gridRates stores the saving against the standard fee in EUR/kWh.
function chartTariffs(){
 const rates=tariffWindows(),standard=nv('ap'),extra=nv('surcharge')
 const applied=!!rates&&$('#variable').checked&&window.G14.has
 const price=Float64Array.from(spot2025,(spot,i)=>spot*1.19/10+extra-(applied?100*rates[i]:0))
 const tariff=rates&&Float64Array.from(rates,delta=>standard-100*delta)
 return {price,tariff,applied}
}
function priceScale(tracks,start,count){
 let min=0,max=0
 for(const t of tracks)for(let i=start;i<start+count;i++){
  min=Math.min(min,t.values[i])
  max=Math.max(max,t.values[i])
 }
 // Four equal intervals with a labelled zero, even on days with negative prices.
 const step=[.1,.2,.5,1,2,2.5,5,7.5,10,15,20,25,30,40,50,75,100,150,200,250,500].find(n=>Math.ceil(max/n)-Math.floor(min/n)<=4)||Math.max(-min,max)
 const low=max===0&&min<0?-4*step:Math.floor(min/step)*step
 return {low,step}
}
function createChargeChart(clock){
 const panel=$('#chargeDay'),plot=$('#chargePlot'),svg=plot.querySelector('svg')
 const keys=[$('#chargeEV'),$('#chargeCell')]
 const power=[['chargePV','pv'],['chargeLoad','l'],['chargeGrid','g'],['chargeFeed','feed'],
  ['chargeHeat','heat'],['chargeWall','wall'],['chargeHouse','household']].map(([id,key])=>({button:$('#'+id),key}))
 const prices=[{button:$('#chargePrice'),key:'price',price:true},{button:$('#chargeTariff'),key:'tariff',price:true}]
 let previous,car,cell,tracks=[],start,count,current,width,right
 const left=38,top=31,height=185
 const x=h=>left+h*(width-left-right)/(count-1)
 const y=p=>top+height*(1-Math.max(0,Math.min(1,p)))
 const visible=t=>t.values&&t.button.getAttribute('aria-pressed')==='true'
 function draw(){
  if(panel.hidden||!plot.clientWidth||!count)return
  width=plot.clientWidth
  const timeLabels=width<480?[0,6,12,18,23]:[0,3,6,9,12,15,18,21,23]
  const shown=tracks.filter(visible)
  const money=prices.filter(visible)
  right=money.length?94:60
  const scale=priceScale(money,start,count)
  const ordinate=(t,i)=>y(t.price?(t.values[i]-scale.low)/(4*scale.step):t.values[i]/t.cap)
  // Use one scale for the entire day so that playback never shifts the axes.
  let peak=0
  for(const t of power)if(visible(t)){
   for(let h=start;h<start+count;h++)peak=Math.max(peak,t.values[h])
  }
  const step=[.1,.2,.25,.5,1,1.5,2,2.5,3,4,5,7.5,10,15,20,25,50].find(v=>4*v>=peak)??Math.ceil(peak/4)
  for(const t of power)t.cap=4*step
  const priceAxis=money.length?`<g class="priceScale"><text x="${width-2}" y="12" text-anchor="end">ct/kWh</text>${[0,1,2,3,4].map(k=>`<text x="${width-2}" y="${y(k/4)+4}" text-anchor="end">${hNum(scale.low+k*scale.step)}</text>`).join('')}</g>`:''
  const grid=priceAxis+[0,25,50,75,100].map(p=>`<text x="33" y="${y(p/100)+4}" text-anchor="end">${p}%</text><text x="${width-right+8}" y="${y(p/100)+4}">${hNum(step*p/25)} kW</text><path d="M${left} ${y(p/100)} H${width-right}" stroke="#345157"/>`).join('')
  const times=timeLabels.map(h=>{
   const pos=civilHour.indexOf(h,start)-start
   if(pos<0||pos>=count||width<570&&h===21)return ''
   return `<text x="${x(pos)}" y="238" text-anchor="middle">${String(h).padStart(2,'0')}h</text>`
  }).join('')
  const lines=shown.map(t=>{
   const points=Array.from({length:count},(_,h)=>{
    const point=x(h)+','+ordinate(t,start+h)
    return t.price&&h?x(h)+','+ordinate(t,start+h-1)+' '+point:point
   }).join(' ')
   return `<polyline points="${points}" stroke="${t.color}" data-curve="${t.button.id}" stroke-width="${t.key?2:2.7}" stroke-linejoin="round" fill="none"/>`
  }).join('')
  const cursor=x(current-start)
  const markers=shown.map(t=>`<circle cx="${cursor}" cy="${ordinate(t,current)}" r="5" stroke="#092328" stroke-width="2" fill="${t.color}"/>`).join('')
  svg.setAttribute('viewBox','0 0 '+width+' 248')
  if(!shown.length){
   svg.innerHTML='<text x="50%" y="50%" text-anchor="middle">Bitte eine Kurve einblenden</text>'
   return
  }
  svg.innerHTML=grid+times+lines+`<path d="M${cursor} 24 V220" stroke="#e1f8fb" stroke-dasharray="4 3"/>`+markers
 }
 function seek(h){
  clock.value=Math.max(0,Math.min(count-1,h))
  clock.dispatchEvent(new Event('input',{bubbles:true}))
 }
 function scrub(e){
  const pos=e.clientX-plot.getBoundingClientRect().left-left
  seek(Math.round(pos*(count-1)/(width-left-right)))
 }
 plot.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  plot.setPointerCapture(e.pointerId)
  scrub(e)
 }
 plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))scrub(e)}
 plot.onkeydown=e=>{
  const h=current-start
  const to={ArrowLeft:h-1,ArrowDown:h-1,ArrowRight:h+1,ArrowUp:h+1,Home:0,End:count-1}
  if(!Object.hasOwn(to,e.key))return
  e.preventDefault();seek(to[e.key])
 }
 for(const button of [...keys,...power.map(t=>t.button),...prices.map(t=>t.button)])button.onclick=()=>{
  const hiding=button.getAttribute('aria-pressed')==='true'
  button.setAttribute('aria-pressed',String(!hiding))
  draw()
 }
 new ResizeObserver(draw).observe(plot)
 return (data,v,series,plan,i,time)=>{
  const capacity=v?data.bidi.capacity:nv('nev')*nv('carKwh')
  const usable=(v?.cap??data.cap)*nv('dod')/100
  if(previous!==series){
   previous=series
   car=data.wb?(series.soc||estimatedCarCharge(capacity,plan)):null
   cell=usable>0?series.s:null
   const values={...series,...chartLoads(data,series,plan)}
   for(const t of power)t.values=values[t.key]
   const rates=chartTariffs()
   for(const t of prices)t.values=rates[t.key]
   const dynamic=$('#dyn').checked
   prices[0].button.querySelector('span').textContent='Dynamischer Strompreis'+(dynamic?'':' · Vorschau')
   prices[1].button.querySelector('span').textContent='Variables Netzentgelt'+(rates.applied?'':' · Vorschau')
   $('#chargeTariffNote').textContent='Preise in ct/kWh ohne Grundpreis. Der dynamische Preis enthält Börsenpreis, MwSt. und Aufschläge. '+
    (rates.applied?'Das variable Netzentgelt ist darin bereits berücksichtigt.':rates.tariff?'Das variable Netzentgelt wird nur zum Vergleich gezeigt.':'Für das variable Netzentgelt fehlen gültige Tarifzeiten.')+
    (rates.tariff?' Quelle für Netzentgelte · '+feeLabel()+'.':'')
   tracks=[{button:keys[0],values:car,cap:capacity},{button:keys[1],values:cell,cap:usable},...power,...prices]
   keys[0].querySelector('span').textContent=(nv('nev')>1?'Fuhrpark':'Elektroauto')+(car&&!v?' · geschätzt':'')
   for(const t of tracks){
    t.button.hidden=!t.values
    t.color=getComputedStyle(t.button).getPropertyValue('--line-color').trim()
   }
   const notes=[]
   if(car&&!v)notes.push('Schätzung ab der Abfahrtsreserve mit dem Ladeprofil der Hauptrechnung, ohne zusätzliche Ladeverluste.')
   if(data.wb&&!car)notes.push('Täglicher Fahrbedarf übersteigt die Akkukapazität.')
   if(!cell&&v)notes.push('Dieses Szenario enthält keinen Hausspeicher.')
   $('#chargeNote').textContent=notes.join(' ')
   panel.hidden=false
  }
  if(panel.hidden)return
  const day=+$('#dayS').value-1
  start=chargeDays[day];count=chargeDays[day+1]-start;current=i
  $('#chargeTime').textContent=time
  const spoken=[time]
  for(const t of tracks)if(t.values){
   const value=t.values[i]
   const label=t.price?hNum(value)+' ct/kWh':t.key?hNum(value)+' kW':Math.round(100*value/t.cap)+' % · '+hNum(value)+' kWh'
   t.button.querySelector('strong').textContent=label
   spoken.push(t.button.querySelector('span').textContent+' '+label)
  }
  plot.setAttribute('aria-valuemax',count-1)
  plot.setAttribute('aria-valuenow',current-start)
  plot.setAttribute('aria-valuetext',spoken.join(', '))
  draw()
 }
}
