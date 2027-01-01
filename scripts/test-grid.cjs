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
const list=vm.runInNewContext(form.slice(form.indexOf('const managers='),form.indexOf('function productLink'))+';managers')
assert.equal(new Set(list.filter(x=>x.url).map(x=>x.url)).size,10)
assert.equal(list[3].name,'Eigenes Angebot')
assert.equal(vm.runInNewContext(read('hems').split('\n')[0]+';shortNames.length'),list.length)
const net=form.slice(form.indexOf("{id:'netz'"),form.indexOf("{id:'tarife'"))
assert.ok(net.includes("tog('hp14'")&&net.includes("tog('wb14'"))
assert.ok(!net.includes("sel('m14'")&&!net.includes('id="nb"'))
console.log('Haushaltsrichtwerte, HEMS und Aufteilung der Netzangaben geprüft')
