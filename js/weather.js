// DWD CDC 2025. All arrays follow the chronological SMARD price index (including both autumn 02:00 hours).
const stationCache=new Map()
function stationData(site){
 if(!stationCache.has(site.id)){
  const bytes=Uint8Array.from(atob(site.data),ch=>ch.charCodeAt(0))
  if(bytes.length!==8760*6)throw Error('Unvollständige Wetterdatei')
  stationCache.set(site.id,new DataView(bytes.buffer))
 }
 return stationCache.get(site.id)
}
function weatherSites(){
 const lat=+$('#lat').value,lng=+$('#lng').value
 const list=(window.dwd2025||[]).map(site=>{
  const dy=site.lat-lat,dx=(site.lng-lng)*Math.cos(lat*Math.PI/180)
  return {site,km:111.2*Math.hypot(dx,dy)}
 }).sort((a,b)=>a.km-b.km)
 return list[0]?.km<=160?list:[]
}
function describeWeather(sites){
 if(!sites.length)return 'Keine geeigneten Stationsdaten verfügbar. Die Simulation nutzt synthetisches Wetter.'
 return 'Nächste DWD-Stationen · '+sites.slice(0,3).map(({site,km})=>site.name+' ('+Math.round(km)+' km)').join(', ')
}
function climateMonths(sites,year){
 return Array.from({length:12},(_,m)=>{
  let w=0,t=0,g=0,count=0
  for(const {site,km} of sites){
   const data=window.weatherHistory?.[site.id]
   if(!data||km>160)continue
   const [sun,air]=data,a=(year-2016)*12+m,b=108+m
   if(!sun[b]||sun[a]==null||air[a]==null||air[b]==null)continue
   const weight=1/Math.max(1,km*km)
   w+=weight;t+=weight*(air[a]-air[b]);g+=weight*sun[a]/sun[b]
   if(++count===3)break
  }
  return w?{temp:t/w,sun:g/w}:{temp:0,sun:1,fallback:year!==2025}
 })
}
function horizonAngle(azimuth,profile){
 const x=Math.max(0,Math.min(6,azimuth/45+3)),i=Math.min(5,Math.floor(x))
 return profile[i]+(profile[i+1]-profile[i])*(x-i)
}
function applyWeather(roofs,area,annual){
 const sites=weatherSites()
 let measured=false
 try{
  if(sites.length)measured=stationProfiles(sites,roofs,area,annual)
 }catch(err){console.warn('Wetterdaten nicht lesbar',err)}
 if(!measured){
  // Synthetic profiles are generated in local wall time.
  for(let i=2114;i<7154;i++){wp[i]=wp[i+1];pk[i]=pk[i+1]}
 }
 tot.weather=measured?(tot.year===2025?'DWD · Messdaten 2025':'DWD · Szenario '+tot.year+' · '+tot.missingMonths+' Ersatzmonate'):'Synthetisches Wetter'
 $('#weatherBadge').textContent=tot.weather
 $('#weatherInfo').textContent=measured?describeWeather(sites)+'. Temperatur und Strahlung sind räumlich gewichtet. Das gewählte Heizmodell bestimmt das Lastprofil der Wärmepumpe.':'Keine nutzbaren Messdaten. Ersatzweise wird mit synthetischem Wetter gerechnet.'
}
function stationProfiles(sites,roofs,area,annual,year=nv('weatherYear')||2025){
 const months=climateMonths(sites,year)
 tot.weatherInput={sites,roofs,area,annual};tot.year=year;tot.months=months;tot.missingMonths=months.filter(m=>m.fallback).length
 const horizon=[0,...Array.from({length:5},(_,i)=>nv('shade'+i)),0]
 const coefficient=nv('moduleTemp')/100,ac=nv('inverter')
 tot.shadeLoss=tot.clipLoss=0
 const temperatures=new Float32Array(H),ghi=new Float32Array(H),dhi=new Float32Array(H)
 const demand=new Float64Array(H)
 let total=0
 let month=0,nextMonth=31*24
 for(let i=0;i<H;i++){
  if(i>=nextMonth)nextMonth+=DIM[++month]*24
  let sum=0,count=0
  for(const {site,km} of sites){
   const data=stationData(site),p=i*6,t=data.getInt16(p,true)
   if(t===-32768)continue
   const weight=1/Math.max(1,km*km)
   temperatures[i]+=t*.1*weight
   ghi[i]+=data.getUint16(p+2,true)*weight
   dhi[i]+=data.getUint16(p+4,true)*weight
   sum+=weight
   if(++count===3)break
  }
  if(!sum)return false
  temperatures[i]/=sum;ghi[i]/=sum;dhi[i]/=sum
  const m=months[month]
  temperatures[i]+=m.temp;ghi[i]*=m.sun;dhi[i]*=m.sun
  demand[i]=Math.max(0,15-temperatures[i])
  total+=demand[i]
 }
 if(!total)return false
 const beam=new Float32Array(H)
 for(let i=0;i<H;i++){
  const h=civilHour[i],sun=tot.sun[Math.floor(i/24)]
  wp[i]=annual*(.85*demand[i]/total+.15/H)
  pk[i]=0
  if(sun.height(h)<=.02||!ghi[i])continue
  const elevation=Math.max(.02,sun.height(h+.5)),ha=sun.angle(h+.5)
  const eastWest=Math.cos(sun.dec)*Math.sin(ha)
  const south=Math.sin(sun.lat)*Math.cos(sun.dec)*Math.cos(ha)-Math.cos(sun.lat)*Math.sin(sun.dec)
  const direct=Math.min(1100,Math.max(0,ghi[i]-dhi[i])/elevation)
  const shaded=Math.asin(Math.min(1,elevation))*180/Math.PI<horizonAngle(Math.atan2(eastWest,south)*180/Math.PI,horizon)
  beam[i]=shaded?0:Math.min(1,direct/700)
  for(const roof of roofs){
   const cos=Math.cos(roof.t)
   const incidence=elevation*cos+Math.sin(roof.t)*(south*Math.cos(roof.z)+eastWest*Math.sin(roof.z))
   // Isotropic sky, ground albedo 0.2, simplified module heating and system losses.
   const tilted=direct*Math.max(0,incidence)+dhi[i]*(1+cos)/2+.2*ghi[i]*(1-cos)/2
   const energy=light=>roof.a/area*light/1000*.86*Math.max(0,1-coefficient*(temperatures[i]+.03125*light-25))
   const output=energy(shaded?tilted-direct*Math.max(0,incidence):tilted)
   if(shaded)tot.shadeLoss+=energy(tilted)-output
   pk[i]+=output
  }
  if(ac&&pk[i]>ac){tot.clipLoss+=pk[i]-ac;pk[i]=ac}
 }
 tot.wp=annual
 tot.outdoor=temperatures
 tot.beam=beam
 tot.irradiance=ghi
 tot.conditions=localConditions(sites)
 return true
}
