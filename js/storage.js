$('#dayS').addEventListener('input',drawDay);
/* Speichern, Demo, Zurücksetzen */
const SK='enersim.v1',FE=()=>$$('#form input[id],#form select[id]').filter(e=>!e.hasAttribute('data-transient')&&!['nbSearch','nbList'].includes(e.id));
let signedIn=false
function captureInputs(){const o={hemsVersion:2,priceVersion:3,chargeChoice:$('#chg .chip[aria-pressed=true]')?.textContent};FE().forEach(e=>o[e.id]=e.type=='checkbox'?e.checked:e.value);return o}
function save(){if(signedIn||demoScene)return;try{localStorage.setItem(SK,JSON.stringify(captureInputs()))}catch(e){}}
function migratePrices(o){
 if(o.priceVersion>=3)return
 for(const [key,old,work,part] of [['cPv',1400,'installPV',400],['cBat',700,'installBat',100],['priceWall',2000,'installWall',1200],['pricePump',32000,'installPump',12000]]){
 if(o[key]==null)continue
 if(!o.priceVersion&&+o[key]===old&&(o[work]==null||+o[work]===part)){
 o[key]=S[key];o[work]=S[work]
 }else if(+o[key]!==S[key]){
 // Bis Version 2 enthielten individuelle Gesamtpreise bereits die Montage.
 o[work]=Math.min(+o[key],Number(o[work]||0))
 o[key]=+o[key]-o[work]
 }
 }
}
function load(){try{const draft=localStorage.getItem(SK);if(draft)restoreInputs(JSON.parse(draft))}catch(e){console.warn('Entwurf konnte nicht geladen werden',e)}}
function restoreInputs(input){
window.clearMeasurements?.()
const o={...input}
if(!o.timeStep)o.timeStep='60 Minuten'
for(const id of ['weatherYear','moduleTemp','inverter','riskDecay','riskDiscount','riskYear','riskCost','shade0','shade1','shade2','shade3','shade4'])if(!(id in o))o[id]=blankProject[id]
for(const field of $$('#form [data-guide]'))if(!(field.id in o))o[field.id]=blankProject[field.id]
const roofs=Object.keys(o).filter(k=>/^rf[1-9]\d*$/.test(k)).map(k=>Number(k.slice(2)))
if(roofs.length){
 $$('.roof').slice(1).forEach(el=>el.remove())
 roofN=1
 for(const n of roofs.filter(n=>n>1).slice(0,3)){
 roofN=n-1
 addRoof()
 }
}
migratePrices(o)
if(!(o.hemsVersion>=2)){
 let origins={}
 try{origins=JSON.parse(o.sources||'{}')||{}}catch{}
 const previous=[[150,0],[0,90],[800,0],[500,0],[750,0],[500,0],[800,60],[1200,0],[500,120],[600,120],[700,60]]
 managers.forEach((m,i)=>{
  if(i===3)return
  const a='hemStart'+i,b='hemFee'+i,c='hemExtra'+i
  const oldDefault=!o.hemsVersion&&!origins[a]&&!origins[b]&&Number(o[a])===previous[i][0]&&Number(o[b])===previous[i][1]
  const custom=!oldDefault&&(origins[a]||origins[b]||origins[c]||Number(o[c])>0||
   [a,b].some(key=>o[key]!=null&&o[key]!==''&&Number(o[key])!==Number(blankProject[key])))
  if(i===5)o.femsAuto=!custom
  for(const key of [a,b,c,'consider'+i]){
   if(!(key in o)||(!custom&&key!=='consider'+i))o[key]=blankProject[key]
   else if(o[key]===''&&!origins[key]&&key!==c)o[key]=blankProject[key]
  }
 })
}
if(!o.heatModel)o.heatModel='Feste JAZ'
for(const field of $$('#thermalSettings input,#thermalSettings select,#bidiFields input,#bidiFields select'))if(!(field.id in o))o[field.id]=blankProject[field.id]
// Preserve earlier project totals, including a deliberate zero subsidy.
for(const key of ['requiredControl','minSelf','cashReserve','fineSearch','offerOrigin','offerFee','hpThermal','investGoal','investLimit','investHems','fundOwner','fundSpeed','fundIncome','grant4','localAuto','localApproved','localClever','localCost','localDuty'])if(!(key in o))o[key]=blankProject[key]
if(!o.fundMode)o.fundMode=Number(o.grant3)>0?'Eigener Betrag':'Ohne Zuschuss'
if(o.manualLoads&&o.annual_other&&o.annual_office==null)o.annual_office='0'
if(typeof o.wbP==='string')o.wbP=parseFloat(o.wbP.replace(',','.'))
$('#offerExplanation').hidden=!o.offerOrigin
for(const e of FE()){
 const k=e.id
 if(!Object.hasOwn(o,k))continue
 if(e.type==='checkbox')e.checked=o[k]
 else e.value=o[k]
}
if(!o.sheetYear)$('#sheetYear').value=String(Math.min(2027,Math.max(2026,new Date().getFullYear())))
if(!Object.hasOwn(o,'manualFees'))$('#manualFees').checked=!!o.nb
restoreRegion()
applySheet()
// Restore dependent controls only once. The tariff checkbox follows the selected module.
for(const id of ['hasPv','hasBat','hasHp','hasWb'])$('#'+id).onchange({target:$('#'+id)})
previousModule=$('#m14').selectedIndex===3?1:$('#m14').selectedIndex
$$('#chg .chip').find(b=>b.textContent===o.chargeChoice)?.click()
$$('[data-r]').forEach(r=>{const e=$('#'+r.dataset.r);if(e)r.value=e.value})
$('#cap').dispatchEvent(new Event('input',{bubbles:true}))
 restoreGuide();refreshFunding();syncThermal();syncBidi();syncHems();displayLoads();pin();calc14a()
}
const DEMO={lat:49.0134,lng:12.1016,wohn:160,rf1:100,ru1:75,maxkwp:15.75,kwh:4500,preis:0.32,kwp:12,cap:10,heat:14000,jaz:3.5,hpP:6,nev:1,km:15000,evc:20};
$('#demo').onclick=()=>{restoreInputs(blankProject);$('#useHems').checked=false;syncHems();$('#manualLoads').checked=false;Object.entries(DEMO).forEach(([k,v])=>setVal(k,v));['hasHp','hasWb'].forEach(i=>{$('#'+i).checked=true;$('#'+i).dispatchEvent(new Event('change',{bubbles:true}))});$('#cap').dispatchEvent(new Event('input',{bubbles:true}));displayLoads();setVal('maxkwp',roofRated());restoreGuide();pin();calc14a();save();toast('Demoprojekt geladen (Beispieldaten, bearbeitbar).')};
initSheets()
$('#heatModel').addEventListener('change',syncThermal)
$('#emitter').addEventListener('change',()=>{
 const radiator=$('#emitter').value==='Heizkörper'
 setVal('vl',radiator?55:35)
 setVal('spread',radiator?10:5)
 save()
})
for(const id of ['bidi','futureGrid'])$('#'+id).addEventListener('change',syncBidi)
const blankProject=captureInputs()
setupGuideEvents()
$('#reset').onclick=()=>{if(signedIn){if(confirm('Aktuelle Eingaben zurücksetzen? Gespeicherte Projekte bleiben erhalten.'))restoreInputs(blankProject);return}try{localStorage.removeItem(SK)}catch(e){}location.reload()};
let tm;const sched=e=>{if(!e.target.closest('#form'))return;clearTimeout(tm);tm=setTimeout(()=>{save()},250)};
document.addEventListener('input',sched);document.addEventListener('change',sched);document.addEventListener('click',sched);
if(demoScene){
 const winter=demoScene==='winter',car=demoScene==='auto'
 restoreInputs({...blankProject,...DEMO,arrival:car?'07:00':'18:00',bidi:car,dyn:demoScene==='tarif',useHems:demoScene==='tarif'})
 $('#dayS').value=winter?15:demoScene==='tarif'?130:172
 $('#hHour').value=car?20:winter?8:12
}else load()
syncThermal();syncBidi();syncHems();displayLoads();pin();calc14a();
