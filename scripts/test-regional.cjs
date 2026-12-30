const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const fields={}
const $=key=>fields[key]??={}
const ctx=vm.createContext({window:{},$,nv:k=>Number($('#'+k).value||0),hMoney:String,document:{addEventListener(){}}})
for(const path of ['data/municipalities.js','js/operators.js','js/regional.js']){
 const code=fs.readFileSync(path,'utf8')
 vm.runInContext(path==='js/operators.js'?code.split('function operatorMatches')[0]:code,ctx)
}
for(const [k,value] of Object.entries({kwp:8,cap:8,cPv:500,installPV:145,cBat:300,installBat:43,priceWall:500,installWall:300,wallStatus:'Geplant',wbP:11}))$('#'+k).value=value
$('#localAuto').checked=$('#hasWb').checked=true
function at(lat,lon){
 $('#lat').valueAsNumber=lat
 $('#lng').valueAsNumber=lon
 return ctx.regionalFunding()
}
assert.equal(at(49.0134,12.1016).total,800)
assert.equal(at(52.52,13.405).total,2000)
$('#grant1').value=350
assert.equal(ctx.regionalFunding().grants[1],350)
$('#grant1').value=0
assert.equal(at(50.1109,8.6821).total,1740.8)
$('#wallStatus').value='Vorhanden'
assert.equal(ctx.regionalFunding().total,1580.8)
$('#wallStatus').value='Geplant'
assert.equal(at(51.789,6.138).possible[2],0)
$('#installWall').value=1100
assert.equal(ctx.regionalFunding().possible[2],200)
assert.equal(ctx.regionalFunding().total,0)
assert.equal(at(47.661,9.176).possible[2],100)
assert.equal(at(48.7758,9.1829).possible[1],800)
assert.equal(at(52.39,13.064).total,0)
assert.equal(at(NaN,13).total,0)
console.log('Regional funding checks passed')
