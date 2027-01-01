const assert=require('node:assert/strict')
const vm=require('node:vm')
const read=name=>require('node:fs').readFileSync('js/'+name+'.js','utf8')
const guide=read('guide'),form=read('form')
const source={}
const {householdEstimate,usesHouseholdEstimate}=vm.runInNewContext(
 guide.slice(guide.indexOf('function householdEstimate'),guide.indexOf('function setupConstruction'))+';({householdEstimate,usesHouseholdEstimate})',
 {sourceMap:()=>source,nv:()=>3500})
assert.equal(householdEstimate(3),3500)
for(let n=2;n<=12;n++)assert.ok(householdEstimate(n)>householdEstimate(n-1))
assert.ok(usesHouseholdEstimate())
for(const origin of ['Import','Schnellcheck','Eigene Angabe']){
 source.kwh=origin
 assert.equal(usesHouseholdEstimate(),false)
}
const list=vm.runInNewContext(form.slice(form.indexOf('const hemCapabilities='),form.indexOf('function productLink'))+';managers')
assert.equal(new Set(list.filter(x=>x.url).map(x=>x.url)).size,10)
assert.equal(list[3].name,'Eigenes Angebot')
assert.equal(vm.runInNewContext(read('hems').split('\n')[0]+';shortNames.length'),list.length)
const net=form.slice(form.indexOf("{id:'netz'"),form.indexOf("{id:'tarife'"))
assert.ok(net.includes("tog('hp14'")&&net.includes("tog('wb14'"))
assert.ok(!net.includes("sel('m14'")&&!net.includes('id="nb"'))
console.log('Haushaltsrichtwerte, HEMS und Aufteilung der Netzangaben geprüft')
const hems=read('hems')
const prices={hemStart2:'',hemExtra2:'180',hemFee2:''}
const getPrice=vm.runInNewContext(hems.slice(hems.indexOf('function managerPrice'),hems.indexOf("$('#hems').addEventListener"))+';managerPrice',{
 $:selector=>({value:prices[selector.slice(1)]}),nv:key=>Number(prices[key])})
assert.equal(getPrice(2).priced,false)
prices.hemStart2='550'
assert.equal(getPrice(2).priced,false)
prices.hemFee2='0'
assert.equal(getPrice(2).priced,true)
assert.equal(getPrice(2).start,730)
assert.equal(list[1].fee,82.99)
assert.ok(list[4].caps.includes('lpp'))
assert.ok(!list[9].caps.includes('grid'))
assert.equal(list[8].variants[0][2],179.88)
assert.ok(list.filter(m=>m.url).every(m=>m.refs.length>0))
console.log('HEMS-Preisgrenzen, Funktionsprofile und Einbau geprüft')
const licenses=vm.runInNewContext(form.slice(form.indexOf('function femsLicenses'),form.indexOf('const hemHourly'))+';femsLicenses')
assert.equal(licenses(true,true,true),925.06)
assert.equal(licenses(true,false,false),232.87)
assert.equal(licenses(false,false,false),0)
for(const profile of list.filter(m=>m.url)){
 for(const value of [profile.start,profile.fee,profile.hours])assert.ok(Number.isFinite(value)&&value>=0)
}
console.log('10 vollständige Preisprofile und FEMS-Lizenzen geprüft')
