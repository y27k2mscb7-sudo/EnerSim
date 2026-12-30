$('#dayS').addEventListener('input',drawDay);
/* Speichern, Demo, Zurücksetzen */
const SK='enersim.v1',FE=()=>$$('#form input[id],#form select[id]');
function save(){try{const o={priceVersion:3,chargeChoice:$('#chg .chip[aria-pressed=true]')?.textContent};FE().forEach(e=>o[e.id]=e.type=='checkbox'?e.checked:e.value);localStorage.setItem(SK,JSON.stringify(o))}catch(e){}}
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
function load(){try{const o=JSON.parse(localStorage.getItem(SK)||'{}');migratePrices(o);delete o.priceVersion;const choice=o.chargeChoice;delete o.chargeChoice;if(o.manualLoads&&o.annual_other&&o.annual_office==null)o.annual_office='0';Object.entries(o).forEach(([k,v])=>{const e=$('#'+k);if(!e)return;if(k.startsWith('model_')){populateModels(k.slice(6),v);return}if(e.type=='checkbox'){e.checked=v;e.dispatchEvent(new Event('change',{bubbles:true}))}else e.value=v});$$('#chg .chip').find(b=>b.textContent===choice)?.click();$$('[data-r]').forEach(r=>{const e=$('#'+r.dataset.r);if(e)r.value=e.value})}catch(e){}}
const DEMO={lat:49.0134,lng:12.1016,wohn:160,rf1:100,ru1:75,kwh:4500,preis:0.32,kwp:12,cap:10,heat:14000,jaz:3.5,hpP:6,nev:1,km:15000,evc:20};
$('#demo').onclick=()=>{for(const key of hwKeys){$('#brand_'+key).selectedIndex=0;populateModels(key)}$('#useHems').checked=false;syncHems();$('#manualLoads').checked=false;Object.entries(DEMO).forEach(([k,v])=>setVal(k,v));['hasHp','hasWb'].forEach(i=>{$('#'+i).checked=true;$('#'+i).dispatchEvent(new Event('change',{bubbles:true}))});$('#cap').dispatchEvent(new Event('input',{bubbles:true}));displayLoads();pin();calc14a();save();toast('Demoprojekt geladen (Beispieldaten, bearbeitbar).')};
$('#reset').onclick=()=>{try{localStorage.removeItem(SK)}catch(e){}location.reload()};
let tm;const sched=e=>{if(!e.target.closest('#form'))return;clearTimeout(tm);tm=setTimeout(()=>{save()},250)};
document.addEventListener('input',sched);document.addEventListener('change',sched);document.addEventListener('click',sched);
load();syncHems();displayLoads();pin();calc14a();
