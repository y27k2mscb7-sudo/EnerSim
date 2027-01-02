const vm=require('node:vm')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const read=name=>fs.readFileSync('js/'+name+'.js','utf8')
const data={ru1:20,eta:21,maxkwp:12,kwp:8,exPv:2,nev:1,km:12000,wbP:11,evc:18}
const fields={hasPv:{checked:false},extraRoof:{checked:false},departure:{selectedIndex:7},arrival:{selectedIndex:18}}
const model={nv:id=>data[id],$:id=>fields[id.slice(1)],$$:()=>[{dataset:{roof:'1'}}]}
const roof=vm.runInNewContext(read('guide').split('function setupGuide()')[0]+';roofCapacity',model)
assert.equal(roof(),4.2)
fields.extraRoof.checked=true
assert.equal(roof(),12)
fields.extraRoof.checked=false
data.maxkwp=3
assert.equal(roof(),3)
const workweek=[[7,18],[7,18],[7,18],[7,18],[7,18],[0,0],[0,0]]
const drive=vm.runInNewContext(read('profiles')+';drivePlan',{...model,readWeek:()=>[workweek]})
const profile=drive()
assert.ok(Math.abs(profile.annual-2160)<0.001)
assert.equal(profile.schedule.length,365)
assert.equal(profile.series[12],0)
assert.ok(profile.series[3*24+12]>0)
const H=8760
const inputs={bP:4,bEta:92,dod:90,zeroSolar:true,limitSolar:true}
const packet={inputs,systems:[{kwp:4.2,cap:5,wp:true,ev:true}],ev:profile.series,
 wp:new Float32Array(H).fill(.25),load:new Float64Array(H).fill(.1),
 pk:Float32Array.from({length:H},(_,i)=>i%24===12?.8:0),
 gridRates:new Float64Array(H),spot2025:new Float32Array(H).fill(60)}
let computed
const worker=vm.createContext({postMessage:rows=>computed=rows[0],importScripts:()=>vm.runInContext(read('simulation'),worker)})
vm.runInContext(read('preview-worker'),worker)
worker.onmessage({data:packet})
const expected=vm.runInNewContext(read('simulation')+';sim(systems[0])',{...packet,H,nv:id=>inputs[id],$:x=>({checked:inputs[x.slice(1)]}),householdAt:i=>packet.load[i]})
for(const key of Object.keys(expected))assert.equal(computed[key],expected[key])
console.log('Dachgrenzen, Wochenprofil und Stundenbilanz des Workers geprüft')

// Quarter-hour profiles must also reach the off-thread advisor precomputation.
packet.intervals={load:new Float64Array(H*4).fill(.025),pv:new Float64Array(H*4)}
packet.intervals.pv[48]=.8
worker.onmessage({data:packet})
const detail=vm.runInNewContext(read('simulation')+';sim(systems[0])',{...packet,H,tot:{intervals:packet.intervals},nv:id=>inputs[id],$:x=>({checked:inputs[x.slice(1)]}),householdAt:i=>packet.load[i]})
assert.notEqual(detail.pv,expected.pv)
for(const key of Object.keys(detail))assert.equal(computed[key],detail[key])
