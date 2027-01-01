document.querySelector('.planLinks').innerHTML=['pv','speicher','wp','wb'].map(id=>{
 const title=modules.find(m=>m.id===id).nav;
 return `<a href="#${id}" title="${title}" aria-label="${title}">${ico(({pv:'pv',speicher:'bat',wp:'hp',wb:'ev'})[id])}</a>`
}).join('');
$('#nav').innerHTML=modules.map(m=>`<a href="#${m.id}">${m.nav}</a>`).join('');
$('#kpis').innerHTML=demo.map(d=>`<div class="kpi${d[3]?' hl':''}"><div class="l">${d[0]}</div><div class="v">${d[1]}<small>${d[2]}</small></div></div>`).join('');
$('#kpis').insertAdjacentHTML('beforeend','<div class="kpi"><div class="l">Einsparung durch § 14a EnWG</div><div class="v"><span id="k14v">0</span><small>€</small></div></div><div class="kpi hl"><div class="l">Gesamteinsparung inkl. § 14a EnWG</div><div class="v"><span id="kTv">2.590</span><small>€</small></div></div>');

/* Dachflächen */
let roofN=0;const roofHtml=n=>`<div class="roof" data-roof="${n}"><h3><span>Dachfläche ${n}</span>${n>1?'<button type="button" class="btn" data-del="'+n+'">Entfernen</button>':''}</h3><div class="f">${num('rf'+n,'Dachfläche','m²',10,400,1,n==1?80:40)}${num('ru'+n,'Nutzbar für PV','m²',5,400,1,n==1?55:30)}${sel('rd'+n,'Ausrichtung',DIR,'Süd')}${num('rn'+n,'Neigung','°',0,90,1,35,{slider:1})}</div></div>`;
const addRoof=()=>{if($$('.roof').length>=4)return toast('Maximal 4 Dachflächen');roofN++;$('#roofs').insertAdjacentHTML('beforeend',roofHtml(roofN))};
addRoof();$('#addRoof').onclick=addRoof;

/* Chips */
const chips=(el,items,def,cb)=>{$(el).innerHTML=items.map(i=>`<button type="button" class="chip" aria-pressed="${i==def}">${i}</button>`).join('');$(el).onclick=e=>{const b=e.target.closest('.chip');if(!b)return;$$(el+' .chip').forEach(c=>c.setAttribute('aria-pressed',c==b));cb(b.textContent);if(el==='#batSizes')$('#cap').dispatchEvent(new Event('input',{bubbles:true}))}};
chips('#batSizes',['Keiner','5 kWh','8 kWh','10 kWh','15 kWh'],'8 kWh',t=>{const v=t=='Keiner'?0:parseFloat(t);setVal('cap',v)});
chips('#chg',['Tagsüber (PV-Überschuss)','Nachts (günstig)','Flexibel','Eigener Zeitraum'],'Flexibel',t=>{updateDrive();$('#chgT').classList.toggle('hide',t!='Eigener Zeitraum')});
$('#chgT').classList.add('hide');

/* Validierung */
function loadBreakdown(){
 const manual=$('#manualLoads').checked,base=nv('kwh'),items={}
 let sum=0,allocated=0
 for(const [id,name,share] of appliances){
 const input=$('#annual_'+id)
 const estimate=id==='other'?Math.round((base-allocated)*100)/100:Math.round(base*share*100)/100
 allocated+=estimate
 const own=manual&&input.value!==''
 const annual=own?nv(input.id):estimate
 items[id]={annual,own}
 sum+=annual
 }
 return {manual,items,total:manual?Math.round(sum*100)/100:base}
}
function displayLoads(){
 const values=loadBreakdown()
 $('#loadFields').classList.toggle('hide',!values.manual)
 $('[data-f="kwh"]>span').textContent=values.manual?'Basis für Schätzungen':'Jahresverbrauch Haushalt'
 for(const [id] of appliances){
 const el=$('#annual_'+id)
 if(!el.value)el.placeholder=values.items[id].annual.toLocaleString('de-DE',{maximumFractionDigits:2})
 }
 $('#loadSum').textContent=values.total.toLocaleString('de-DE')+' kWh'
}
function check(id){const r=rules[id],el=$('#'+id);if(!el||!r)return true;const w=el.closest('.fld'),v=el.value===''?NaN:+el.value;let m='';
 if((id.startsWith('annual_')||/^hem(Start|Fee)\d+$/.test(id))&&el.value===''&&!el.validity?.badInput)m='';else if(isNaN(v))m='Bitte eine Zahl eingeben.';else if(v<r.min||v>r.max)m=`Erlaubt sind Werte von ${r.min} bis ${r.max}.`;
 w.classList.toggle('bad',!!m);w.querySelector('.msg').textContent=m;return!m}
function setVal(id,v){const el=$('#'+id);if(!el)return;el.value=v;const r=$(`[data-r="${id}"]`);if(r)r.value=v;check(id)}
document.addEventListener('input',e=>{const t=e.target;
 if(t.dataset.r){setVal(t.dataset.r,t.value);return}
 if(t.type=='number'){check(t.id);const r=$(`[data-r="${t.id}"]`);if(r&&!isNaN(+t.value))r.value=t.value;
  if(t.id=='cap'){const s=t.value+' kWh';$$('#batSizes .chip').forEach(c=>c.setAttribute('aria-pressed',c.textContent==s||(+t.value==0&&c.textContent=='Keiner')))}}
 if(t.id&&t.id.startsWith('ru')||t.id&&t.id.startsWith('rf')){const n=t.id.slice(2);const f=+$('#rf'+n).value,u=+$('#ru'+n).value;const w=$('#ru'+n).closest('.fld');if(u>f){w.classList.add('bad');w.querySelector('.msg').textContent='Nutzbare Fläche darf nicht größer als die Dachfläche sein.'}}
 if(t.id=='lat'||t.id=='lng'){geoRequest++;pin()}});
for(const type of ['input','change'])$('#strom').addEventListener(type,e=>{
 if(e.target.dataset.r==='kwh')setVal('kwh',e.target.value)
 displayLoads()
})
document.addEventListener('click',e=>{const d=e.target.dataset.del;if(d){document.querySelector(`[data-roof="${d}"]`).remove()}});
[['hasPv','#pvEx'],['hasBat','#batEx']].forEach(([c,b])=>$('#'+c).onchange=e=>$(b).classList.toggle('hide',!e.target.checked));
$('#hasHp').onchange=e=>$('#hpBox').classList.toggle('hide',!e.target.checked);
$('#hasWb').onchange=e=>$('#wbBox').classList.toggle('hide',!e.target.checked);
$('#hasPv').onchange({target:$('#hasPv')});$('#hasBat').onchange({target:$('#hasBat')});

