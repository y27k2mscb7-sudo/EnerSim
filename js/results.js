function run(){
 build();gridRates=tariffWindows()||new Float64Array(H);
 const hp=$('#hasHp').checked,wb=$('#hasWb').checked,kwp=nv('kwp')+($('#hasPv').checked?nv('exPv'):0),cap=nv('cap')+($('#hasBat').checked?nv('exBat'):0);
 const price=nv('preis'),fit=nv('fit')/100,gr=nv('grund'),life=Math.max(1,nv('life'));
 const dynamic=$('#dyn').checked,extra=nv('surcharge')/100,dBase=nv('dynBase');
 const cost=r=>(dynamic?r.spot+r.grid*extra+dBase:r.grid*price+gr)-r.paid*fit,S=(k,c,w,e)=>sim({kwp:k,cap:c,wp:w,ev:e});
 const ser={cut:new Float32Array(H),dis:new Float32Array(H),charge:new Float32Array(H),feed:new Float32Array(H),pv:new Float32Array(H),l:new Float32Array(H),g:new Float32Array(H),s:new Float32Array(H)};
 const r=sim({kwp,cap,wp:hp,ev:wb},ser);SER=ser;calc14a(r.network,tot.wp);
 const g14=window.G14.tot, benefit=q=>g14+($('#variable').checked&&window.G14.has?q.network-r.network:0);
 compareRates(r,cost(r),g14);
 const r0=S(0,0,hp,wb),rp=S(kwp,0,hp,wb),c0=cost(r0),cp=cost(rp),cb=cost(r),ct=cb-g14,sav=c0-ct;
 const K=(l,v,u,h)=>`<div class='kpi${h?' hl':''}'><div class='l'>${l}</div><div class='v'>${v}<small>${u}</small></div></div>`;
 let warning=$('#driveWarning')
 if(!warning){warning=document.createElement('p');warning.id='driveWarning';warning.style.color='#ffbd68';$('#kpis').after(warning)}
 warning.hidden=!wb||tot.trip.need-tot.ev<.01
 warning.textContent='Extern zu laden: '+n0(tot.trip.need-tot.ev)+' kWh/Jahr. Diese Kosten fehlen im Vergleich. Bitte Ladefenster unter Wallbox prüfen.'
 $('#kpis').innerHTML=[K('PV-Jahresertrag',n0(r.pv),'kWh'),K('Spezifischer Ertrag',kwp?n0(r.pv/kwp):'0','kWh/kWp'),K('Gesamtverbrauch',n0(r.L),'kWh'),K('Haushalt',n0(tot.hh),'kWh'),K('Wärmepumpe',n0(hp?tot.wp:0),'kWh'),K('Wallbox',n0(wb?tot.ev:0),'kWh'),
 K('Eigenverbrauch',n0(r.self),'kWh'),K('Netzeinspeisung',n0(r.feed),'kWh'),K('Netzbezug',n0(r.grid),'kWh'),K('Autarkiegrad',n0(r.self/(r.L||1)*100),'%'),K('Eigenverbrauchsquote',r.pv?n0(r.self/r.pv*100):'0','%'),K('CO₂-Einsparung',n0((r0.grid-r.grid)*.38),'kg'),
 K('Stromkosten ohne PV',n0(c0),'€'),K('Stromkosten mit PV',n0(cp),'€'),K('Stromkosten mit Speicher',n0(cb),'€'),K('Einsparung § 14a EnWG',n0(g14),'€'),K('Gesamte Jahreskosten',n0(ct),'€',1),K('Stromersparnis ggü. gleicher Last ohne PV und Speicher',n0(sav),'€',1)].join('');
 // Monatschart
 const pm=Array(12).fill(0),lm=Array(12).fill(0);let d0=0;DIM.forEach((n,m)=>{for(let i=d0*24;i<(d0+n)*24;i++){pm[m]+=ser.pv[i];lm[m]+=ser.l[i]}d0+=n});
 const mx=Math.max(1,...pm,...lm);
 $('#cM').innerHTML=`<svg viewBox='0 0 640 220' style='width:100%;height:auto' role='img' aria-label='Monatliche PV-Erzeugung und Verbrauch'>${pm.map((v,m)=>{const x=30+m*51,a=v/mx*170,b=lm[m]/mx*170;return `<rect x='${x}' y='${190-a}' width='20' height='${a}' rx='3' fill='var(--g)'/><rect x='${x+22}' y='${190-b}' width='20' height='${b}' rx='3' fill='var(--load,#f08a24)'/><text x='${x+21}' y='208' font-size='10' text-anchor='middle' fill='currentColor'>${MS[m]}</text>`}).join('')}<text x='2' y='14' font-size='10' fill='currentColor'>${n0(mx)} kWh</text></svg>`;
 drawDay();
 // Varianten A bis F
 const vr=[['A Ohne PV',0,0,0,0,0],['B PV ohne Speicher',kwp,0,0,0,0],['C PV mit Speicher',kwp,cap,0,0,0],['D mit Wärmepumpe',kwp,cap,hp,0,0],['E mit Wärmepumpe und Wallbox',kwp,cap,hp,wb,0],['F Gesamtsystem inkl. § 14a',kwp,cap,hp,wb,1]].map(v=>{const q=S(v[1],v[2],v[3],v[4]),b=cost(S(0,0,v[3],v[4])),c=cost(q)-(v[5]?benefit(q):0);return `<tr><td>${v[0]}</td><td>${n0(q.L)}</td><td>${n0(q.grid)}</td><td>${n0(q.self)}</td><td>${n0(c)} €</td><td>${n0(b-c)} €</td></tr>`}).join('');
 $('#cV').innerHTML=`<table class='tb'><tr><th>Variante</th><th>Verbrauch kWh</th><th>Netzbezug kWh</th><th>Eigenverbrauch kWh</th><th>Jahreskosten</th><th>Einsparung*</th></tr>${vr}</table><p class='hint'>*gegenüber derselben Last ohne PV und Speicher. Der Umstieg von Gas, Öl oder Verbrenner ist nicht gegengerechnet.</p>`;
 // Optimierung
 let g=0;const gs=nv('steig')/100;for(let t=0;t<life;t++)g+=Math.pow(1+gs,t);g/=life;const all=[];
 for(const k of [...new Set([2,4,6,8,10,12,14,16,18,20,roofCapacity()])].filter(x=>x<=roofCapacity()))for(const c of [0,5,10,15,20]){const q=sim({kwp:k,cap:c,wp:hp,ev:wb}),inv=k*(nv('cPv')+nv('installPV'))+c*(nv('cBat')+nv('installBat')),ben=(c0-cost(q))*g+benefit(q),net=ben-inv/life-inv*nv('wart')/100,rest=ben-inv*nv('wart')/100;all.push({k,c,inv,aut:q.self/(q.L||1),net,pay:rest>0?inv/rest:0})}
 const eco=all.reduce((a,b)=>b.net>a.net?b:a),aut=all.reduce((a,b)=>b.aut>a.aut+1e-9||(Math.abs(b.aut-a.aut)<1e-9&&b.inv<a.inv)?b:a),pos=all.filter(x=>x.net>0),pool=pos.length?pos:all,chp=pool.reduce((a,b)=>b.inv<a.inv?b:a);
 const sys={kwp,cap,wp:hp,ev:wb}
 const useNetwork=$('#variable').checked&&window.G14.has
 const solar=showSolar(sys,r,q=>cost(q)-benefit(q),fit,ser)
 const hems=hemsAnalysis(sys,r,q=>cost(q)-benefit(q),fit,i=>(dynamic?spot2025[i]*1.19/1000+extra:price)-(useNetwork?gridRates[i]:0))
 let alt=null
 if(hems?.focus.plan){alt=Object.fromEntries(Object.keys(ser).map(key=>[key,new Float32Array(H)]));sim({...sys,plan:hems.focus.plan},alt)}
 $('#showPlan').hidden=!hems?.focus.compatible
 $('#housePlan').checked=!!hems?.focus.compatible
 const budget=projectCosts(hp,wb,S,cost,ct,hems?.focus.priced&&hems.focus.compatible?hems.focus:null,life,r)
 const advice=investmentAdvice({cost,life,fit,price,dynamic,extra,prepared:takePrepared()})
 const thermal=showThermal(sys,q=>cost(q)-benefit(q),life)
 window.renderReplay?.()
 const bidi=showBidi(sys,q=>cost(q)-benefit(q),i=>(dynamic?spot2025[i]*1.19/1000+extra:price)-(useNetwork?gridRates[i]:0),life)
 snapshot={bidi,thermal,advice,budget,solar,r,c0,cp,cb,ct,sav,kwp,cap,hp,wb,g14,pm,lm,eco,aut,chp,life,hems,alt};$('#openPDF').hidden=true;
 renderAnalysis(snapshot,sys,cost)
 renderConsultation(snapshot)
 const oc=(t,o,why)=>`<div class='kpi'><div class='l'>${t}</div><div class='v' style='font-size:20px'>${o.k} kWp + ${o.c} kWh</div><div class='l' style='margin-top:6px'>Investition ${n0(o.inv)} € · Autarkie ${n0(o.aut*100)} % · Nutzen ${n0(o.net)} €/Jahr${o.pay>0?' · Amortisation ca. '+o.pay.toFixed(1).replace('.',',')+' Jahre':''}</div><div class='hint'>${why}</div></div>`;
 const maxk=$$('.roof').reduce((s,x)=>s+nv('ru'+x.dataset.roof),0)*nv('eta')/100;
 $('#cO').innerHTML=`<div class='kpis' style='grid-template-columns:repeat(auto-fit,minmax(230px,1fr));margin:0'>${oc('Wirtschaftlichste Lösung',eco,'Höchster jährlicher Nutzen nach Abzug der auf '+life+' Jahre verteilten Investition und der Wartung.')}${oc('Höchste Autarkie',aut,'Größter Anteil des Verbrauchs aus eigener Erzeugung, unabhängig von den Kosten.')}${oc('Geringste Investitionskosten',chp,pos.length?'Günstigste Kombination, die sich noch rechnet.':'Keine Kombination rechnet sich, daher die günstigste.')}</div><p class='hint'>Verglichen werden PV-Stufen bis zur Dachgrenze und Speicher 0 bis 20 kWh für dein Verbrauchsprofil. Bestandsanlagen sind nicht eingerechnet. Auf deiner nutzbaren Dachfläche passen etwa ${maxk.toFixed(1).replace('.',',')} kWp. Netzentgeltvorteil und Strompreissteigerung sind enthalten.</p>`}
function drawDay(){if(!SER)return;const d=+$('#dayS').value-1,a=chargeDays[d],hours=chargeDays[d+1]-a,W=600,Hh=190,cp=(nv('cap')+($('#hasBat').checked?nv('exBat'):0))*nv('dod')/100;
 $('#dayL').textContent='Tag: '+new Date(2025,0,d+1).toLocaleDateString('de-DE',{day:'numeric',month:'long'});
 let mx=.5;for(let h=0;h<hours;h++)mx=Math.max(mx,SER.pv[a+h],SER.l[a+h],SER.g[a+h]);
 const X=h=>30+h*W/(hours-1),Y=v=>Hh-v/mx*(Hh-10),ln=(arr,c,sc,da)=>`<polyline fill='none' stroke='${c}' stroke-width='2.2' ${da||''} points='${Array.from({length:hours},(_,h)=>X(h).toFixed(1)+','+Y(arr[a+h]*sc).toFixed(1)).join(' ')}'/>`;
 $('#cD').innerHTML=`<svg viewBox='0 0 640 220' style='width:100%;height:auto' role='img' aria-label='Tagesverlauf'><line x1='30' x2='630' y1='${Hh}' y2='${Hh}' stroke='currentColor' opacity='.3'/>${[0,6,12,18,23].map(hour=>civilHour.indexOf(hour,a)-a).map(h=>`<text x='${X(h)}' y='208' font-size='10' text-anchor='${h===hours-1?'end':'middle'}' fill='currentColor'>${civilHour[a+h]}:00</text>`).join('')}<text x='2' y='14' font-size='10' fill='currentColor'>${mx.toFixed(1).replace('.',',')} kW</text>${ln(SER.l,'var(--load,#f08a24)',1)}${ln(SER.g,'var(--gridpower,#8a9499)',1)}${ln(SER.pv,'var(--g)',1)}${cp>0?ln(SER.s,'var(--battery,#3a7bd5)',mx/cp,`stroke-dasharray='5 3'`):''}</svg>`}
