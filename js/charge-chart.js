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
 for(const {i,drive:depart} of carSchedule(civilHour,tot.trip.depart,tot.trip.arrive,[])){
  if(depart)energy=start
  const local=i+(i>=2114&&i<7154?1:0)
  energy=Math.min(capacity,energy+(plan?plan.car[i]:ev[local]))
  soc[i]=energy
 }
 return soc
}
function createChargeChart(clock){
 const panel=$('#chargeDay'),plot=$('#chargePlot'),svg=plot.querySelector('svg')
 const keys=[$('#chargeEV'),$('#chargeCell')]
 let previous,car,cell,tracks=[],start,count,current,width
 const left=40,right=18,top=14,height=152
 const x=h=>left+h*(width-left-right)/(count-1)
 const y=p=>top+height*(1-Math.max(0,Math.min(1,p)))
 const visible=t=>t.values&&t.button.getAttribute('aria-pressed')==='true'
 function draw(){
  if(panel.hidden||!plot.clientWidth||!count)return
  width=plot.clientWidth
  const timeLabels=width<480?[0,6,12,18,23]:[0,3,6,9,12,15,18,21,23]
  const grid=[0,25,50,75,100].map(p=>`<text x="33" y="${y(p/100)+4}" text-anchor="end">${p}%</text><path d="M${left} ${y(p/100)} H${width-right}" stroke="#345157"/>`).join('')
  const times=timeLabels.map(h=>{
   const pos=civilHour.indexOf(h,start)-start
   if(pos<0||pos>=count||width<570&&h===21)return ''
   return `<text x="${x(pos)}" y="188" text-anchor="middle">${String(h).padStart(2,'0')}h</text>`
  }).join('')
  const lines=tracks.filter(visible).map(t=>{
   const points=Array.from({length:count},(_,h)=>x(h)+','+y(t.values[start+h]/t.cap)).join(' ')
   return `<polyline points="${points}" stroke="${t.color}" stroke-width="2.6" stroke-linejoin="round" fill="none"/>`
  }).join('')
  const cursor=x(current-start)
  const markers=tracks.filter(visible).map(t=>`<circle cx="${cursor}" cy="${y(t.values[current]/t.cap)}" r="5" stroke="#092328" stroke-width="2" fill="${t.color}"/>`).join('')
  svg.setAttribute('viewBox','0 0 '+width+' 198')
  svg.innerHTML=grid+times+lines+`<path d="M${cursor} 6 V170" stroke="#e1f8fb" stroke-dasharray="4 3"/>`+markers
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
 for(const button of keys)button.onclick=()=>{
  const hiding=button.getAttribute('aria-pressed')==='true'
  if(hiding&&tracks.filter(visible).length===1)return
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
   tracks=[{button:keys[0],values:car,cap:capacity,color:'#57edff'},{button:keys[1],values:cell,cap:usable,color:'#cd9bff'}]
   keys[0].querySelector('span').textContent=(nv('nev')>1?'Fuhrpark':'Elektroauto')+(car&&!v?' · geschätzt':'')
   for(const t of tracks){
    t.button.hidden=!t.values
    t.button.setAttribute('aria-pressed','true')
   }
   const notes=[]
   if(car&&!v)notes.push('Schätzung ab der Abfahrtsreserve mit dem Ladeprofil der Hauptrechnung, ohne zusätzliche Ladeverluste.')
   if(data.wb&&!car)notes.push('Täglicher Fahrbedarf übersteigt die Akkukapazität.')
   if(!cell&&v)notes.push('Dieses Szenario enthält keinen Hausspeicher.')
   $('#chargeNote').textContent=notes.join(' ')
   panel.hidden=!car&&!cell
  }
  if(panel.hidden)return
  const day=+$('#dayS').value-1
  start=chargeDays[day];count=chargeDays[day+1]-start;current=i
  $('#chargeTime').textContent=time
  const spoken=[time]
  for(const t of tracks)if(t.values){
   const value=t.values[i]
   const label=Math.round(100*value/t.cap)+' % · '+hNum(value)+' kWh'
   t.button.querySelector('strong').textContent=label
   spoken.push(t.button.querySelector('span').textContent+' '+label)
  }
  plot.setAttribute('aria-valuemax',count-1)
  plot.setAttribute('aria-valuenow',current-start)
  plot.setAttribute('aria-valuetext',spoken.join(', '))
  draw()
 }
}
