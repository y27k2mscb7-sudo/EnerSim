/* § 14a EnWG – Regeln getrennt von der Berechnung, damit Gesetzesänderungen an einer Stelle möglich sind */
const R14={quelle:'Grundlage: BNetzA-Festlegung BK8-22/010-A. Bitte mit dem Preisblatt deines Netzbetreibers abgleichen.',minKw:4.2,stichtag:'2024-01-01'};
const eur=v=>Math.round(v).toLocaleString('de-DE')+' €';
const nv=id=>{const v=parseFloat(String($('#'+id).value).replace(',','.'));return isNaN(v)?0:v};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const civilHour=spot2025.map((_,i)=>(i+(i>=2114&&i<7154?1:0))%24)
function tariffWindows(){
 const sheet=automaticSheet()
 if(sheet)return rateProfile(sheet)
 if(missingSheet())return null
 const mins=id=>{const [h,m]=$('#'+id).value.split(':').map(Number);return h*60+m}
 const a=mins('hiFrom'),b=mins('hiTo'),c=mins('loFrom'),d=mins('loTo')
 if(![a,b,c,d].every(Number.isFinite)||a===b||c===d)return null
 const within=(t,x,y)=>x<y?t>=x&&t<y:t>=x||t<y
 const rates=Array(24).fill(0),hi=nv('ap')-nv('ht'),lo=nv('ap')-nv('nt')
 for(let m=0;m<1440;m++){
 const h=within(m,a,b),l=within(m,c,d)
 if(h&&l)return null
 rates[Math.floor(m/60)]+=(h?hi:l?lo:0)/6000
 }
 return Float64Array.from(civilHour,h=>rates[h])
}
let gridRates=new Float64Array(8760)
function syncRates(){
 $('#dynBox').classList.toggle('hide',!$('#dyn').checked)
 $('#variable').checked=$('#m14').selectedIndex===3
 $('#varBox').classList.toggle('hide',!$('#variable').checked)
 $('#varHint').textContent=feeLabel()+' · '+providerName()+' · Standard '+nv('ap').toLocaleString('de-DE')+' ct/kWh · Pauschale '+nv('pausch').toLocaleString('de-DE')+' €/Jahr'
}
let previousModule=1
$('#variable').onchange=()=>{
 if($('#variable').checked)previousModule=$('#m14').selectedIndex
 $('#m14').selectedIndex=$('#variable').checked?3:previousModule
 $('#m14').dispatchEvent(new Event('change',{bubbles:true}))
}
function compareRates(r,cb,g14){
 const dynamic=$('#dyn').checked,variable=$('#variable').checked,eligible=window.G14.has
 const fixed=r.grid*nv('preis')+nv('grund')-r.paid*nv('fit')/100
 const market=dynamic?fixed-cb:0,network=variable&&eligible?r.network-nv('meterExtra'):0
 const base=fixed-(g14-network),delta=market+network
 const fmt=v=>v.toLocaleString('de-DE',{style:'currency',currency:'EUR'})
 const verdict=v=>Math.abs(v)<.005?'Kein Unterschied':fmt(Math.abs(v))+(v>0?' günstiger':' teurer')
 const row=(l,v)=>'<div class="row"><span>'+l+'</span><b>'+v+'</b></div>'
 $('#comparison').innerHTML='<h3>Tarifvergleich · Jahreskosten</h3><div class="decision" style="color:var('+(delta<-.005?'--err':'--g')+')">'+verdict(delta)+'</div>'+
 row('Festpreis mit Standardnetzentgelt',fmt(base))+
 (dynamic?row('Dynamischer Strompreis allein',verdict(market))+row('Börsenanteil inkl. MwSt.',fmt(r.spot))+row('Aufschläge für den Netzbezug',fmt(r.grid*nv('surcharge')/100)): '')+
 (variable?row('Modul 3 inkl. zusätzlicher Messkosten',eligible?verdict(network):'Nicht angerechnet – Anlage unter § 14a prüfen'):'')+
 row('Deine Auswahl',fmt(cb-g14))+
 '<p>Gleicher Netzbezug und gleiche Einspeisung in beiden Fällen. Die Grundentlastung aus Modul 1 bzw. 2 bleibt auf beiden Seiten gleich.</p>'+
 (dynamic?'<p>SMARD DE-LU 2025 · 8.760 Stunden · Börsenpreis × 1,19 plus '+nv('surcharge')+' ct/kWh brutto und '+fmt(nv('dynBase'))+' Grundpreis pro Jahr.</p>':'<p>Festpreis aktiv.</p>')+
 (variable&&automaticSheet()?sheetDescription(automaticSheet())+'<p>Zusatzkosten '+fmt(nv('meterExtra'))+'/Jahr.</p>':variable?'<p>Netzentgelt in ct/kWh · Standard '+nv('ap')+' · Hoch '+nv('ht')+' ('+$('#hiFrom').value+'–'+$('#hiTo').value+') · Niedrig '+nv('nt')+' ('+$('#loFrom').value+'–'+$('#loTo').value+'). Zusatzkosten '+fmt(nv('meterExtra'))+'/Jahr.</p>':'')+
 '<a href="#tarife">Tarifoptionen ändern →</a>'
}

function calc14a(network=null,heatPower=null){
 updateDrive();
 syncRates();
 const mi=$('#m14').selectedIndex;$('#n14Box').classList.toggle('hide',mi==0);
 const dev=[
  {k:'hp',name:'Wärmepumpe',on:$('#hasHp').checked,kw:nv('hpP'),kwh:heatPower??(nv('jaz')>0?nv('heat')/nv('jaz'):0),ste:$('#hp14').checked,d:$('#hpD').value},
  {k:'wb',name:'Wallbox',on:$('#hasWb').checked,kw:nv('wbP'),kwh:drivePlan().annual,ste:$('#wb14').checked,d:$('#wbD').value}];
 dev.forEach(x=>{let s,c='',ok=false;
  if(!x.on){s='Nicht vorhanden';c='n'}
  else if(!x.ste){s='Nicht als steuerbar angemeldet';c='n'}
  else if(x.kw<=R14.minKw){s='Leistung nicht über 4,2 kW';c='n'}
  else if(!x.d){s='Erfüllt, Datum fehlt';c='w';ok=true}
  else if(x.d>=R14.stichtag){s='Voraussetzungen erfüllt';ok=true}
  else{s='Bestandsanlage vor 2024, Wechsel prüfen';c='w';ok=true}
  x.ok=ok;x.s=s;$('#'+x.k+'St').textContent=s;$('#'+x.k+'St').className='st '+c});
 const el=dev.filter(x=>x.ok),auto=el.reduce((a,x)=>a+x.kwh,0);
 $('#v2auto').textContent='Automatisch aus deinen Angaben: '+Math.round(auto).toLocaleString('de-DE')+' kWh';
 const v2=$('#v2kwh').value!==''?nv('v2kwh'):auto;
 const has=el.length>0,ap=nv('ap');
 const m1=has?nv('pausch'):0;
 const s=automaticSheet(),missing=missingSheet(),available=!missing&&(!s||hasPeriods(s))
 const ready=available&&network!==null
 const m2=has&&!missing?v2*(s?ap-s.m2:ap*nv('red')/100)/100-($('#gpEr').checked?0:nv('gp')):0;
 const m3=has&&ready?network-nv('meterExtra'):0;
 const opts=[{l:'Modul 1',s:'Pauschale',v:m1},{l:'Modul 2',s:s?s.m2.toLocaleString('de-DE')+' ct/kWh': 'Arbeitspreis um '+nv('red')+' % reduziert',v:m2},{l:'Modul 1 + 3',s:!available?'Zeitprofil fehlt':!ready?'Nach Berechnung':'Pauschale plus zeitvariabel',v:m1+m3}];
 const meterOK=[true,!!$('#separateMeter')?.checked,!!$('#smartMeter')?.checked]
 const bi=has&&!missing?opts.slice(0,ready?3:2).reduce((b,o,i)=>meterOK[i]&&o.v>opts[b].v?i:b,0):-1;
 const sel=[-1,0,1,2][mi],red=[0,m1,m2,m1][mi],add=mi==3?m3:0,tot=red+add;
 const names=el.map(x=>x.name).join(' und ')||'keine';
 let tip='';
 if(!has)tip='Aktuell erfüllt keine Anlage die Voraussetzungen. Prüfe Leistung, Anmeldung und Status oben.';
 else if(missing)tip='Bitte eigene Netzentgelte eingeben.'
 else if(!available&&mi===3)tip='Für Modul 3 fehlen verlässliche Zeitfenster.'
 else if(!ready)tip='Der Vergleich erfolgt nach der Berechnung mit deinem Netzbezug.'
 else if(mi&&!meterOK[mi-1])tip='Voraussetzung für die gewählte Variante prüfen. Bei den bestätigten Zählern ist '+opts[bi].l+' am günstigsten.'
 else if(mi==0)tip=`Mit ${opts[bi].l} wären etwa ${eur(opts[bi].v)} pro Jahr möglich.`;
 else if(bi!=sel&&opts[bi].v>opts[sel].v)tip=`${opts[bi].l} wäre für deine Kombination etwa ${eur(opts[bi].v-opts[sel].v)} pro Jahr besser.`;
 else tip='Dein gewähltes Modell ist für deine Kombination die wirtschaftlich beste Option.';
 const row=(a,b,c)=>`<div class="row${c?' tot':''}"><span>${a}</span><b>${b}</b></div>`;
 $('#r14').innerHTML=`<div class="card" style="margin-top:18px"><div class="ch">${ico('bolt')}<div><h2>§ 14a EnWG – Deine Netzentgeltvorteile</h2><p>Netzentgeltvorteil nach § 14a EnWG, zusätzlich zu PV, Speicher, Wärmepumpe und Wallbox</p></div><span class="badge" style="margin-left:auto">${feeLabel()}</span></div>
 <div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr));margin:0 0 14px">${opts.map((o,i)=>`<div class="kpi${i==bi?' hl':''}"><div class="l">${o.l}${i==sel?' · gewählt':''}</div><div class="v">${missing||i===2&&!ready?'–':eur(o.v)}<small>/Jahr</small></div><div class="l" style="margin-top:4px">${o.s}${i==bi?' · beste Option':''}</div></div>`).join('')}</div>
 <p style="margin:0 0 8px;font-weight:600">${tip}</p>
 ${row('Gewähltes Modul',['Nicht genutzt','Modul 1','Modul 2','Modul 1 + Modul 3'][mi])}${row('Berücksichtigte steuerbare Verbraucher',names)}${row('Jährliche Netzentgeltreduzierung',missing?'–':eur(red))}${row('Zusätzliche Einsparung durch zeitvariable Netzentgelte',mi==3?ready?eur(add):'–':'nicht gewählt')}${row('Gesamte jährliche Einsparung durch § 14a EnWG',missing||mi===3&&!ready?'–':eur(tot),1)}
 <details class="as"><summary>Annahmen und Hinweise</summary><ul>
 <li>${R14.quelle}</li>
 <li>Die Pauschale wird einmal je Netzanschluss angesetzt, nicht je Gerät. Manche Quellen nennen sie je Gerät, das gilt es beim Netzbetreiber zu klären.</li>
 <li>Netzbetreiber: ${esc($('#nb').value||'nicht angegeben, Beispielwerte')}. Pauschale ${nv('pausch')} €, Arbeitspreis ${ap} ct/kWh.</li>
 <li>Verbrauch der steuerbaren Verbraucher: ${Math.round(v2).toLocaleString('de-DE')} kWh.</li>
 <li>Modul 2 braucht einen separaten Zählpunkt. Der Messstellenbetrieb ist nicht eingerechnet.</li>
 <li>Modul 3 braucht ein intelligentes Messsystem. Die Einsparung hängt davon ab, wie viel Verbrauch du in den Niedertarif verschiebst.</li>
 <li>Der Netzentgeltvorteil wird nur einmal in die Gesamtkosten eingerechnet.</li>
 </ul></details></div>`;
 window.G14={tot,opts,has,eligible:el};
}
for(const evName of ['input','change'])document.addEventListener(evName,e=>{if(e.target.closest('#form')&&e.target.id!=='variable')calc14a()});

