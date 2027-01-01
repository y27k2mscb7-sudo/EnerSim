const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const {carYear,carSchedule,carTargets}=vm.runInNewContext(fs.readFileSync('js/bidirectional.js','utf8')+';({carYear,carSchedule,carTargets})')
const hours=Array.from({length:8760},(_,i)=>(i+(i>=2114&&i<7154?1:0))%24)
const all=hours.slice(0,24)
for(const [dep,arr] of [[7,18],[18,7],[2,2],[2,15],[23,2]]){
 const steps=carSchedule(hours,dep,arr,all)
 assert.equal(steps.length,8760)
 assert.equal(new Set(steps.map(s=>s.i)).size,8760)
 assert.equal(steps.filter(s=>s.drive).length,365)
 assert.equal(steps.filter(s=>s.leave).length,365)
 assert(steps.every(s=>s.home||!s.canCharge))
}
const p={schedule:carSchedule(hours,7,7,all),capacity:80,minimum:.6,trip:5,inPower:11,outPower:5,inEff:.9,outEff:.9,wear:.05,
 efficiency:.9,cellPower:4,net:hours.map(h=>h===12?10:h===19?-2:0),rate:hours.map(()=>.35),
 spot:hours.map(()=>.1),network:hours.map(()=>0),feedLimit:Infinity,feedRate:hours.map(()=>1),fit:.08,
 limit:1,sell:hours.map(h=>h===20),reward:.25}
carTargets(p)
const regular=carYear(p,0,false,false),home=carYear(p,0,true,false),grid=carYear(p,0,true,true)
assert.equal(regular.home,0)
assert.equal(home.export,0)
assert.equal(home.home,730)
assert.equal(grid.export,365)
for(const r of [regular,home,grid,carYear(p,5,true,true)]){
 assert(r.lowest>=48-1e-8&&r.end<=80)
 assert.equal(r.missing,0)
 assert(Math.abs(r.wear-(r.home+r.export)*p.wear/p.outEff)<1e-7)
 assert(Math.abs(r.charge-r.loss-365*p.trip-r.home-r.export-(r.end-48))<1e-6)
}
assert.equal(carYear({...p,minimum:1},0,true,true).home,0)
assert.equal(carYear({...p,limit:0},0,true,true).export,0)
assert.equal(carYear({...p,schedule:carSchedule(hours,7,18,all)},0,true,true).home,0)
assert(carYear({...p,schedule:carSchedule(hours,7,18,[12])},0,true,true).missing>0)
console.log('V2H/V2G, Zeitumstellungen, Fahrreserve, Verluste und Energiesaldo geprüft')
// The 3D view must reconcile the full AC bus and the battery after each hour.
const traced=carYear({...p,solar:p.net.map(v=>Math.max(0,v))},2,true,true,true)
const s=traced.series
let soc=48,station=0
for(const {i,drive,home:connected} of p.schedule){
 const balance=s.pv[i]+s.g[i]+s.dis[i]+s.toHome[i]+s.toGrid[i]-s.l[i]-s.charge[i]-s.feed[i]
 assert(Math.abs(balance)<1e-5)
 station+=s.charge[i]*Math.sqrt(p.efficiency)-s.dis[i]/Math.sqrt(p.efficiency)
 assert(Math.abs(s.s[i]-station)<.001)
 assert.equal(s.plug[i],Number(connected))
 soc+=(drive?-p.trip:0)+s.inCar[i]*p.inEff-(s.toHome[i]+s.toGrid[i])/p.outEff
 assert(Math.abs(s.soc[i]-soc)<.001)
}
for(const [key,total] of [['g',traced.grid],['toGrid',traced.export],['toHome',traced.home],['inCar',traced.charge]]){
 assert(Math.abs(s[key].reduce((a,b)=>a+b)-total)<.001)
}
console.log('3D-Stundenwerte und Jahresbilanz geprüft')
