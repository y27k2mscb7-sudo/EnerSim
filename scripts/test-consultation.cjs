const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync('js/'+name+'.js','utf8')
const ctx=vm.createContext({hNum:String,hMoney:String,esc:s=>String(s).replaceAll('<','&lt;')})
vm.runInContext(read('consultation')+'\n'+read('advisor'),ctx)
assert.equal(ctx.stressBalance(5000,1000,0,20),1000)
assert.equal(ctx.stressBalance(5000,-1000,0,20),1000)
assert.ok(ctx.stressBalance(5000,1000,.02,20)<1000)
assert.match(ctx.interfaceStatus('','CAN'),/Offen/)
assert.match(ctx.interfaceStatus('CAN','RS485'),/Abweichend/)
assert.match(ctx.interfaceStatus('CAN','CAN'),/prüfen/)
const winner={k:10,c:5,net:14000,balance:8000,aut:.8,stress:2000}
const pv={...winner,c:0,net:9000,balance:6000,aut:.6}
const other={...pv,k:7,balance:7100,net:8000}
const picks=ctx.investmentChoices([winner,pv,other],p=>String(p.k))
assert.equal(picks[1].reason,'Erste Etappe')
assert.equal(picks[1].plan,pv)
assert.equal(picks.length,3)
const injected='</script><img src=x onerror=alert(1)>'
const data={plans:[{name:injected,net:4000,aut:.5,gain:600,power:500}],life:10,rise:0,checks:[],address:'PRIVATE',raw:'SECRET'}
const html=ctx.offlineReport(data,injected)
assert.ok(!html.includes('<img')&&!html.includes('PRIVATE')&&!html.includes('SECRET'))
assert.ok(!html.includes('https://'))
const controls={}
for(const id of ['variant','year','price','amount','end','start','caption','selected','curve','zero','marker','print'])
 controls[id]={selectedIndex:0,add(){},setAttribute(){},value:0}
controls.year.value=10
vm.runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1],{document:{getElementById:id=>controls[id]},Option:function(){}})
assert.match(controls.amount.textContent,/2\.000/)
controls.price.value=-20
controls.price.oninput()
assert.match(controls.end.textContent,/1\.000/)
console.log('Investitionswege, Preisstress, Schnittstellen und isolierter Bericht geprüft')
