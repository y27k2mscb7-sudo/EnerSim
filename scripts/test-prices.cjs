const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const ctx=vm.createContext({window:{},civilHour:Array.from({length:8760},(_,i)=>(i+(i>=2114&&i<7154?1:0))%24)})
for(const path of ['data/price-sheets.js','js/price-sheets.js'])vm.runInContext(fs.readFileSync(path,'utf8'),ctx)
for(const [year,db] of Object.entries(ctx.window.priceSheets)){
 let count=0
 for(const s of Object.values(db)){
  assert([s.ap,s.pausch,s.m2].every(Number.isFinite))
  const profile=ctx.rateProfile(s)
  if(!profile){assert(s.conflict||!Object.keys(s.q).length);continue}
  assert([s.ht,s.st,s.nt].every(Number.isFinite))
  assert.equal(profile.length,8760)
  assert(profile.every(Number.isFinite))
  count++
 }
 console.log(year,Object.keys(db).length,count)
}
const db=ctx.window.priceSheets[2026]
const berlin=ctx.rateProfile(db['Stromnetz Berlin GmbH'])
assert(Math.abs(berlin[17]+.057825)<1e-10)
const kusel=ctx.rateProfile(db['Stadtwerke Kusel GmbH'])
assert(kusel[10]<0&&kusel[17]<0&&kusel[0]>0)
assert(kusel[2158]>0&&kusel[2159]===0&&kusel[6550]===0&&kusel[6551]>0)
