/* ===== Simulationsengine (Stundenraster, synthetisches Ersatzprofil) ===== */
const H=8760,DIM=[31,28,31,30,31,30,31,31,30,31,30,31],MS=['Jan','Feb','Mrz','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
const rnd=s=>{const x=Math.sin(s*127.1+311.7)*43758.5453;return x-Math.floor(x)},n0=v=>Math.round(v).toLocaleString('de-DE');
let hh,wp,ev,pk,tot={hh:0,wp:0,ev:0},SER=null;
function evWin(){const t=($('#chg .chip[aria-pressed=true]')||{}).textContent||'',w=[];let a=0,b=24;
 if(t.startsWith('Tags')){a=9;b=16}else if(t.startsWith('Nachts')){a=22;b=30}else if(t.startsWith('Eigener')){a=parseInt($('#t1').value||'18');b=parseInt($('#t2').value||'07');if(b<=a)b+=24}
 for(let h=a;h<b;h++)w.push(h%24);return w}
function drivePlan(){
 const depart=$('#departure').selectedIndex,arrive=$('#arrival').selectedIndex
 const away=(arrive-depart+24)%24
 const hours=evWin().filter(h=>(h-depart+24)%24>=away)
 const need=nv('nev')*nv('km')*nv('evc')/100
 const weekly=typeof readWeek==='function'?readWeek():[]
 if(weekly.length){
  const series=new Float32Array(H),window=evWin(),schedule=[]
  const cars=Math.min(4,Math.max(1,Math.floor(nv('nev'))))
  for(let day=0;day<365;day++){
   const weekday=(day+2)%7
   for(let c=0;c<cars;c++){
    const [a,b]=weekly[c]?.[weekday]||[depart,arrive]
    const duration=(b-a+24)%24
    if(!c)schedule.push([a,b])
    const slots=window.filter(h=>(h-a+24)%24>=duration).map(h=>day*24+h).filter(i=>i!==2114)
    if(!slots.length)continue
    const unit=need/365/cars/slots.reduce((s,i)=>s+(i===7154?2:1),0)
    for(const i of slots)series[i]=Math.min(nv('wbP'),series[i]+unit)
   }
  }
  return {depart,arrive,away,hours,need,schedule,series,annual:series.reduce((a,b)=>a+b,0)-series[2114]+series[7154]}
 }
 const power=hours.length?Math.min(nv('wbP'),need/365/hours.length):0
 return {depart,arrive,away,hours,power,need,annual:power*hours.length*365}
}
function updateDrive(){
 const formatEnergy=v=>Math.round(v).toLocaleString("de-DE")
 const p=drivePlan(),missing=p.need-p.annual
 $('#driveNote').innerHTML='<b>'+(p.series?'Wochenplan aktiv':p.hours.length+' h Ladezeit pro Tag')+'</b> · '+formatEnergy(p.annual)+' kWh/Jahr zu Hause'+(missing>.01?'<p style="color:#ffbd68">Es fehlen '+formatEnergy(missing)+' kWh/Jahr. Ladefenster erweitern oder extern laden. Externe Ladekosten sind nicht enthalten.</p>':'')
}
// Each device profile integrates to its own annual demand, including the two clock changes.
function buildAppliances(){
 const {manual,items,total}=loadBreakdown()
 const profile={
 wash:h=>h>=8&&h<18?1:0,dry:h=>h>=10&&h<21?1:0,
 oven:h=>h===12||h===13?1:h===18||h===19?1.6:0,
 office:h=>h>=8&&h<18?1:.04,fridge:()=>1,tv:h=>h>=18&&h<=23?1:h>=12?.15:0
 }
 const baseline=hh.slice()
 if(manual)hh.fill(0)
 for(const [id] of appliances){
 const item=items[id],hours=new Float64Array(H)
 let weight=0
 for(let i=0;i<H;i++){
 hours[i]=manual&&profile[id]?profile[id](i%24):baseline[i]
 weight+=hours[i]*(i===2114?0:i===7154?2:1)
 }
 for(let i=0;i<H;i++){
 hours[i]=weight?hours[i]*item.annual/weight:0
 if(manual)hh[i]+=hours[i]
 }
 item.hours=hours
 }
 tot.hh=total;tot.devices=items
}
function householdAt(i){
 return tot.measuredLoad?.[i]??hh[i+(i>=2114&&i<7154?1:0)]
}
function build(){
 const lat=nv('lat')*Math.PI/180,rf=$$('.roof').map(r=>{const n=r.dataset.roof;return{a:nv('ru'+n),z:(DIR.indexOf($('#rd'+n).value)-4)*Math.PI/4,t:nv('rn'+n)*Math.PI/180}}),A=rf.reduce((s,x)=>s+x.a,0)||1;
 pk=new Float32Array(H);hh=new Float32Array(H);wp=new Float32Array(H);ev=new Float32Array(H);tot={hh:nv('kwh'),wp:0,ev:0};
 // Lokale Sonnenzeit mit Zeitgleichung und Sommerzeit für das Profiljahr 2025.
 const longitude=nv('lng')
 tot.sun=Array.from({length:365},(_,d)=>{
 const b=2*Math.PI*(d-80)/364
 const equation=(9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b))/60
 const dec=.4093*Math.sin(2*Math.PI*(285+d)/365)
 const noon=12+(15-longitude)/15-equation+(d>=88&&d<298?1:0)
 const angle=h=>(h-noon)*Math.PI/12
 const offset=Math.sin(lat)*Math.sin(dec),amplitude=Math.cos(lat)*Math.cos(dec)
 return {dec,angle,lat,halfDay:Math.acos(-offset/amplitude),height:h=>offset+amplitude*Math.cos(angle(h))}
 })
 const fallback=new Float32Array(H),hdd=[];let sh=0;
 for(let d=0;d<365;d++){const ta=9.5-10.5*Math.cos(2*Math.PI*(d-10)/365)+(rnd(d+400)-.5)*6;for(let h=0;h<24;h++)fallback[d*24+h]=ta+3*Math.cos((h-15)*Math.PI/12);hdd.push(Math.max(0,15-ta));sh+=hdd[d]}
 const bs=h=>h<5?.5:h<9?1.3:h<17?.8:h<23?1.4:.6,hp=h=>h<5?.6:h<10?1.4:h<17?.9:h<23?1.3:.6;let sb=0,sp=0;for(let h=0;h<24;h++){sb+=bs(h);sp+=hp(h)}
 const trip=tot.trip=drivePlan(),el=nv('heat')/Math.max(nv('jaz'),1);let sumH=0;
 for(let d=0;d<365;d++){const {dec,angle,height}=tot.sun[d],k=Math.min(1,(.62+.2*Math.cos(2*Math.PI*(d-172)/365))*(.55+.9*rnd(d))),df=Math.min(.95,Math.max(.15,1.1-k));
  for(let h=0;h<24;h++){const i=d*24+h,ha=angle(h),sE=height(h);
   if(sE>.02){const cE=Math.sqrt(1-sE*sE),ghi=1000*Math.pow(sE,1.15)*k;let c=(Math.sin(dec)-sE*Math.sin(lat))/(cE*Math.cos(lat));c=Math.max(-1,Math.min(1,c));const az=(ha<0?-1:1)*(Math.PI-Math.acos(c));let y=0;
    for(const x of rf){const ci=Math.max(0,sE*Math.cos(x.t)+cE*Math.sin(x.t)*Math.cos(az-x.z));y+=x.a/A*(ghi*(1-df)*ci/Math.max(sE,.05)+ghi*df*(1+Math.cos(x.t))/2+.2*ghi*(1-Math.cos(x.t))/2)}
    pk[i]=y/1000*.8}
   hh[i]=bs(h)/sb*(1+.12*Math.cos(2*Math.PI*(d-355)/365));sumH+=hh[i];
   wp[i]=(.85*el*hdd[d]/(sh||1)+.15*el/365)*hp(h)/sp;tot.wp+=wp[i];
   if(trip.series){ev[i]=trip.series[i];tot.ev+=ev[i]}else if(trip.hours.includes(h)){ev[i]=trip.power;tot.ev+=ev[i]}}}
 // Lokale Stunden 2025: Ende März entfällt 02 Uhr, Ende Oktober zählt sie doppelt.
 for(const series of [hh,wp,ev,pk]){
 if(series===ev&&trip.series){tot.ev=trip.annual;continue}
 const target=series===hh?nv('kwh'):series.reduce((a,b)=>a+b,0)
 const real=series.reduce((a,b)=>a+b,0)-series[2114]+series[7154]
 if(real>0)for(let i=0;i<H;i++)series[i]*=target/real
 }
 applyWeather(rf,A,el)
 buildAppliances()
 tot.modelPV=pk
 tot.modelLoad=Float64Array.from({length:H},(_,i)=>householdAt(i))
 if(calculationRoot===document)window.useMeasurements?.()
 if($('#timeStep').value==='15 Minuten'){
  tot.intervals={pv:tot.meterPV||splitHours(pk),load:tot.meterLoad||splitHours(tot.modelLoad)}
 }
 if($('#hasHp').checked&&$('#heatModel').value==='Stundenmodell'){
  tot.thermal=heatYear(heatParameters(tot.outdoor||fallback))
  wp=tot.thermal.power
  tot.wp=tot.thermal.electric
 }
}
