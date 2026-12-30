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
 tot.weather=measured?'DWD · Messdaten 2025':'Synthetisches Wetter'
 $('#weatherBadge').textContent=tot.weather
 $('#weatherInfo').textContent=measured?describeWeather(sites)+'. Temperatur und Strahlung sind räumlich gewichtet. Die Wärmepumpe folgt der Außentemperatur bei festem Jahresbedarf und vorgegebener JAZ.':'Keine nutzbaren Messdaten. Ersatzweise wird mit synthetischem Wetter gerechnet.'
}
function stationProfiles(sites,roofs,area,annual){
 const temperatures=new Float32Array(H),ghi=new Float32Array(H),dhi=new Float32Array(H)
 const demand=new Float64Array(H)
 let total=0
 for(let i=0;i<H;i++){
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
  beam[i]=Math.min(1,direct/700)
  for(const roof of roofs){
   const cos=Math.cos(roof.t)
   const incidence=elevation*cos+Math.sin(roof.t)*(south*Math.cos(roof.z)+eastWest*Math.sin(roof.z))
   // Isotropic sky, ground albedo 0.2, simplified module heating and system losses.
   const tilted=direct*Math.max(0,incidence)+dhi[i]*(1+cos)/2+.2*ghi[i]*(1-cos)/2
   const cell=temperatures[i]+.03125*tilted
   pk[i]+=roof.a/area*tilted/1000*.86*(1-.004*(cell-25))
  }
 }
 tot.wp=annual
 tot.outdoor=temperatures
 tot.beam=beam
 tot.irradiance=ghi
 tot.conditions=localConditions(sites)
 return true
}
