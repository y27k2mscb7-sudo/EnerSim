function investmentFlow(gain,powerDiff,change,life,net,history=false){
 let total=0,pay=net<=0?0:null
 const series=history?[0]:null
 for(let year=0;year<life;year++){
  const income=gain+powerDiff*((1+change)**year-1)
  if(pay===null&&income>0&&total+income>=net)pay=year+(net-total)/income
  total+=income
  if(history)series.push(total)
 }
 return {balance:total-net,pay,series}
}
function priceLimit(gross,balance,rate,years){
 return gross+balance/(1+rate*years)
}

function newConstruction(){return $('#constructionMode')?.value==='new'}
// KfW 458, one dwelling, conditions on 30 December 2026.
function pumpFunding(){
 const mode=$('#fundMode').selectedIndex
 const planned=$('#hasHp').checked&&$('#hpStat').value==='Geplant'
 const base=Math.min(28000,nv('pricePump')+nv('installPump'))
 const owner=$('#fundOwner').checked
 const income=owner?[0,10,30,40][$('#fundIncome').selectedIndex]:0
 const speed=owner&&$('#fundSpeed').checked?16:0
 const rate=Math.min(income===40?80:70,30+income+speed)
 if(!planned)return {amount:0,label:'Kein Zuschuss für eine vorhandene oder nicht geplante Wärmepumpe.'}
 if(newConstruction()&&mode!==1)return {amount:0,label:'Neubau · nur bestätigte eigene Zuschüsse ansetzen.'}
 if(mode===2)return {amount:0,label:'Wärmepumpe ohne Zuschuss kalkuliert. Unter Wirtschaft → Einmalige Zuschüsse kannst du die KfW-Schätzung aktivieren.'}
 if(mode===1)return {amount:nv('grant3'),label:'Wärmepumpe mit eigenem Zuschuss.'}
 if(!nv('baujahr')||nv('baujahr')>2021)return {amount:0,label:'Kein automatischer Zuschuss laut Baujahr. Falls der Bauantrag mindestens fünf Jahre zurückliegt, eigenen Betrag eintragen.'}
 return {amount:Math.round(base*rate)/100,label:'KfW 458 · Schätzung (12/2026) · '+rate+' % von '+hMoney(base)+' · Förderfähigkeit angenommen.'}
}
function refreshFunding(){
 refreshRegion()
 const mode=$('#fundMode').selectedIndex
 $('#kfwOptions').classList.toggle('hide',mode!==0)
 $('#pumpManual').classList.toggle('hide',mode!==1)
 $('#fundBonuses').classList.toggle('hide',!$('#fundOwner').checked)
 const estimate=pumpFunding()
 $('#fundPreview').textContent=hMoney(estimate.amount)+' · '+estimate.label
}
for(const type of ['input','change'])$('#form').addEventListener(type,refreshFunding)
refreshFunding()
let balanceObserver
function balanceGraph(series,totals,scenarios){
 const box=$('#balanceGraph'),chart=$('#balancePlot'),slider=$('#balanceYear')
 const lines=[{cost:totals.net,name:'Mit Förderung',color:'#acfa68'},{cost:totals.gross,name:'Ohne Förderung',color:'#68e7ff'}]
 for(const line of lines){
 line.data=series.map(v=>v-line.cost)
 const i=line.data.findIndex(v=>v>=0)
 line.cross=i<=0?i:i-1-line.data[i-1]/(line.data[i]-line.data[i-1])
 }
 const term=t=>t<0?'Nicht innerhalb von 20 Jahren':t===0?'Sofort':'Nach '+hNum(Math.ceil(t*10)/10)+' Jahren'
 const label=v=>v<-.005?'Fehlbetrag':v>.005?'Überschuss':'Ausgeglichen'
 const euros=v=>hMoney(Math.abs(v))
 const colors=['#ffc36b','#c4a4ff','#ff8996']
 scenarios.forEach((line,i)=>lines.push({...line,color:colors[i]}))
 const cards=$('#balanceCards')
 cards.innerHTML=lines.map((l,i)=>'<button type="button" aria-pressed="true" style="--series:'+l.color+'"><b>'+l.name+'</b><span>'+term(l.cross)+'</span><strong id="balanceValue'+i+'"></strong><small id="balanceLabel'+i+'"></small></button>').join('')
 const buttons=[...cards.querySelectorAll('button')]
 buttons.forEach((button,i)=>{
  button.onclick=()=>{
   lines[i].hidden=!lines[i].hidden
   button.setAttribute('aria-pressed',String(!lines[i].hidden))
   draw()
  }
 })
 let left,right,width,y
 function select(year){
 slider.value=year
 const t=year===0?'Bei Inbetriebnahme':'Nach '+year+(year===1?' Jahr':' Jahren')
 $('#balanceTime').textContent=t
 slider.setAttribute('aria-valuetext',t)
 const x=left+width*year/20
 chart.querySelector('#yearLine').setAttribute('transform','translate('+x+' 0)')
 lines.forEach((l,i)=>{
 if(l.hidden)return
 const v=l.data[year]
 $('#balanceValue'+i).textContent=euros(v)
 $('#balanceLabel'+i).textContent=label(v)
 const dot=chart.querySelector('#balanceDot'+i)
 dot.setAttribute('cy',y(v))
 })
 }
 function draw(){
 const w=Math.max(150,Math.floor(chart.clientWidth)),top=17,bottom=228
 const visible=lines.filter(l=>!l.hidden)
 slider.disabled=!visible.length
 if(slider.disabled){
  chart.innerHTML='<text x="50%" y="50%" text-anchor="middle">Bitte eine Kurve einblenden.</text>'
  return
 }
 const all=visible.flatMap(l=>l.data),low=Math.min(...all,0),high=Math.max(...all,0)
 const unit=Math.max(1,(high-low)/4),base=10**Math.floor(Math.log10(unit)),step=[1,2,2.5,5,10].find(n=>n*base>=unit)*base
 const lo=Math.min(-step,Math.floor(low/step)*step),hi=Math.max(step,Math.ceil(high/step)*step)
 const tick=v=>new Intl.NumberFormat('de-DE',{notation:'compact',maximumFractionDigits:1}).format(v)+' €'
 left=Math.max(55,...[lo,hi].map(v=>tick(v).length*6.6+7));right=w-13;width=right-left
 const x=i=>left+width*i/20
 y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top)
 let svg='<rect x="'+left+'" y="'+top+'" width="'+width+'" height="'+(y(0)-top)+'" fill="#acfa6809"/>'
 for(let v=lo;v<=hi;v+=step){
 svg+='<path d="M'+left+' '+y(v)+'H'+right+'" stroke="'+(v===0?'#b9cecc':'#29464d')+'"/><text x="'+(left-7)+'" y="'+(y(v)+4)+'" text-anchor="end">'+tick(v)+'</text>'
 }
 for(let i=0;i<=20;i+=5)svg+='<text x="'+x(i)+'" y="249" text-anchor="middle">'+i+'</text>'
 for(const [i,l] of lines.entries()){
 if(l.hidden)continue
 svg+='<polyline fill="none" stroke="'+l.color+'" stroke-width="3" '+(i?'stroke-dasharray="'+['','6 5','12 4','3 3','10 4 2 4'][i]+'"':'')+' points="'+l.data.map((v,j)=>x(j)+','+y(v)).join(' ')+'"/>'
 if(l.cross>=0)svg+='<circle cx="'+x(l.cross)+'" cy="'+y(0)+'" r="'+(i?4:7)+'" fill="#0b2025" stroke="'+l.color+'" stroke-width="2.5"/>'
 }
 chart.innerHTML=svg+'<g id="yearLine"><path d="M0 8V232" stroke="#fff" stroke-dasharray="3 4"/>'+lines.map((l,i)=>l.hidden?'':'<circle id="balanceDot'+i+'" r="'+(i?4:7)+'" fill="'+l.color+'" stroke="#0a1c20"/>').join('')+'</g>'
 select(+slider.value)
 }
 slider.oninput=()=>select(+slider.value)
 function point(e){
 if(slider.disabled)return
 const year=Math.round((e.clientX-chart.getBoundingClientRect().left-left)*20/width)
 select(Math.max(0,Math.min(20,year)))
 }
 chart.onpointerdown=e=>{chart.setPointerCapture(e.pointerId);point(e)}
 chart.onpointermove=e=>{if(e.buttons||e.pointerType==='mouse')point(e)}
 balanceObserver?.disconnect()
 balanceObserver=new ResizeObserver(()=>{if(box.clientWidth)draw()})
 balanceObserver.observe(box)
 draw()
}
function limitText(limit,grant){
 return limit<grant?'Betriebskosten selbst bei voller Förderung ungedeckt':hMoney(limit)
}
function projectCosts(hp,wb,S,cost,ct,focus,life,r){
 const pump=hp&&$('#hpStat').value==='Geplant',wall=wb&&$('#wallStatus').value==='Geplant'
 const items=[],notes=[],funding=pumpFunding(),region=regionalFunding()
 function add(label,units,price,install,status){
 const line=id=>Math.round(units*nv(id)*100)/100
 const hardware=line(price),work=line(install),gross=hardware+work,grant=items.length===3?funding.amount:region.grants[items.length]
 if(grant>gross)notes.push(label+' – Zuschuss auf die Neuinvestition begrenzt.')
 if(region.applied[items.length])status+=' · regionale Schätzung'
 items.push({label,status,hardware,work,gross,grant:Math.min(gross,grant),net:Math.max(0,gross-grant)})
 }
 add('PV inkl. Wechselrichter',nv('kwp'),'cPv','installPV',hNum(nv('kwp'))+' kWp neu')
 add('Speicher',nv('cap'),'cBat','installBat',nv('cap')?hNum(nv('cap'))+' kWh neu':$('#hasBat').checked?'Bestand':'Entfällt')
 add('Wallbox',Number(wall),'priceWall','installWall',wall?'Neu':wb?'Bestand':'Entfällt')
 add('Wärmepumpe',Number(pump),'pricePump','installPump',pump?'Neu':hp?'Bestand':'Entfällt')
 const sum=k=>items.reduce((a,x)=>a+x[k],0)
 const maintenance=sum('gross')*nv('wart')/100+nv('offerFee')
 if(focus){
 const subsidy=Math.min(nv('grant4'),focus.start)
 if(nv('grant4')>focus.start)notes.push('HEMS – Zuschuss auf Kaufpreis begrenzt.')
 items.push({label:'HEMS inkl. Einrichtung',status:focus.m.name,hardware:focus.purchase,work:focus.extra,gross:focus.start,grant:subsidy,net:focus.start-subsidy})
 }
 const totals={label:'Gesamt',status:'',...Object.fromEntries(['hardware','work','gross','grant','net'].map(k=>[k,sum(k)]))}
 const build=newConstruction()
 const referenceGross=build?items[2].gross+items[3].gross:0
 const referenceNet=build?items[2].net+items[3].net:0
 const compare={net:Math.max(0,totals.net-referenceNet),gross:Math.max(0,totals.gross-referenceGross)}
 const reference={kwp:$("#hasPv").checked?nv("exPv"):0,cap:$("#hasBat").checked?nv("exBat"):0,wp:hp&&(build||!pump),ev:wb&&(build||!wall)}
 const before=S(reference.kwp,reference.cap,reference.wp,reference.ev)
 const heat=!build&&pump?nv('heat')*nv('oldHeatRate')/100:0
 const car=!build&&wall?tot.ev*nv('oldCarRate')/100:0
 const prior=cost(before)+heat+car+(build?referenceGross*nv('wart')/100:-nv('priorRelief'))
 const annual=ct+maintenance-(focus?.net||0)
 const gain=prior-annual
 const change=nv('steig')/100
 const after=focus?.r||r
 const powerDiff=cost(before)-cost(after)+(before.paid-after.paid)*nv('fit')/100
 const {pay,series}=investmentFlow(gain,powerDiff,change,life,compare.net,true)
 const path=series.slice(1).map(v=>v-compare.net)
 const raw=investmentFlow(gain,powerDiff,change,life,compare.gross).pay
 const limit=priceLimit(totals.gross,path.at(-1),nv('wart')/100,life)
 const verdict=path.at(-1)>.005?'Die Investition deckt ihre Kosten.':path.at(-1)<-.005?'Preis nachverhandeln oder Ausstattung prüfen.':'Die Investition liegt an der Kostengrenze.'
 const decision=verdict+' Saldo nach '+life+' Jahren '+hMoney(path.at(-1))+'.'
 const ceiling='Bruttopreisgrenze inkl. Einbau für das Gesamtpaket · '+limitText(limit,totals.grant)
 const term=t=>t===null?'Nicht in '+life+' Jahren':t===0?'Sofort':hNum(Math.ceil(t*10)/10)+' Jahre'
 const beyond=pay===null&&gain>0&&!change?' Bei unveränderter Ersparnis wären rechnerisch '+hNum(Math.ceil(compare.net/gain*10)/10)+' Jahre nötig. Das überschreitet die angenommene Nutzungsdauer.':''
 const summary=[[build?'Referenzhaus pro Jahr':'Bisherige Kosten pro Jahr',prior],['Davon bisherige Heizung und Ladung außerhalb des Stromvertrags',heat+car],['Stromkosten nach Umstellung inkl. § 14a',ct],[nv('offerFee')?'Wartung und weitere Kosten':'Wartung der neuen Komponenten',maintenance],...(focus?[['HEMS-Vorteil nach Gebühren',focus.net]]:[]),['Neue Betriebskosten im ersten Jahr',annual],['Ersparnis im ersten Jahr',gain],['Saldo nach '+life+' Jahren',path.at(-1)]]
 const assumption=(build?'Neubau '+nv('completion')+' · Referenzhaus mit gleicher Heizung und Mobilität ohne PV, Speicher und HEMS. Amortisation und Saldo beziehen sich auf '+hMoney(compare.net)+' Mehrinvestition.':'Vergleich mit dem Bestand zum selben Stromtarif.')+' Einmalige Zuschüsse gelten ab Start. Die Preissteigerung von '+hNum(nv('steig'))+' % pro Jahr gilt für den Strombezug. Übrige Preise bleiben konstant. Ohne Finanzierung, Abzinsung, Alterung oder Ersatzkäufe.'
 const fmt=v=>v===null?'inkl.':hMoney(v)
 const titles=['Material','Einbau','Gesamt','Zuschuss','Eigenanteil']
 const keys=['hardware','work','gross','grant','net']
 $('#projectResult').innerHTML=`<h3>Was kostet deine Anlage?</h3>
 <p><strong>${decision}</strong></p><p>${ceiling}. Bei festem Zuschuss und unveränderter Leistung variiert nur der wartungspflichtige Preis. Referenz und HEMS-Preis bleiben gleich.</p>
 <details><summary>Welche Annahmen bestimmen das Ergebnis?</summary><p>${assumption}</p><p>Wartung ${hNum(nv('wart'))} % pro Jahr · ${$('#dyn').checked?'Dynamischer Tarif':'Festtarif '+hNum(nv('preis')*100)+' ct/kWh'} · Einspeisung ${hNum(nv('fit'))} ct/kWh${hp?' · Wärmepumpe '+esc($('#heatModel').value):''}. ${tot.intervals?'35.040 Viertelstunden':'8.760 Stunden'} · ${tot.weather}.</p><a href="${document.body.dataset.root}methodik/#referenzen">Referenzrechnungen prüfen →</a></details>
 <div class="kpis">${[['Eigenanteil',fmt(totals.net)],['Förderung',fmt(totals.grant)],['Ersparnis im 1. Jahr',fmt(gain)],['Amortisation',term(pay)]].map(([l,v],i)=>'<div class="kpi '+(i===0||i===3?'hl':'')+'"><div class="l">'+l+'</div><strong>'+v+'</strong></div>').join('')}</div>
 <div class="hemTable"><table class="tb"><thead><tr><th>Komponente</th>${titles.map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${[...items,totals].map(x=>'<tr><td>'+x.label+'<small>'+x.status+'</small></td>'+keys.map(k=>'<td>'+fmt(x[k])+'</td>').join('')+'</tr>').join('')}</tbody></table></div>
 <p>${esc(region.summary)}</p><p>${funding.label} <a href="#wirt">Förderung prüfen →</a> ${focus?'Der HEMS-Zuschuss gilt nur für die Gesamtinvestition. Der Produktvergleich rechnet vor Zuschüssen.':''}</p>
 <p class="hint">${$('#offerOrigin').value?'Angebotskalkulation mit geschätzter Preisaufteilung. ':''}Nur neue Anschaffungen. Gesamtpreis = Material + Einbau. ${focus?'Beim HEMS umfasst Material den Kauf und Lizenzen, Einbau enthält auch Zubehör. ':''}${notes.join(' ')}</p>
 <h3>Wann zahlt sich die Investition aus?</h3>
 <p>${pay===null?'Die Einsparungen decken die Investition im Vergleich zur Referenz innerhalb der gewählten Laufzeit nicht.'+beyond:pay===0?'Keine Mehrinvestition.':'Im '+Math.ceil(pay)+'. Betriebsjahr decken die angesammelten Einsparungen die Investition im Vergleich zur Referenz.'} ${totals.grant?'Ohne Zuschüsse beträgt die Amortisationszeit im Modell '+(raw===null?'mehr als '+life+' Jahre':term(raw))+'.':''}</p>
 <div id="balanceGraph">
 <h3>Dein Saldo über 20 Jahre</h3>
 <p class="hint">Tippe auf die Karten, um Kurven ein- oder auszublenden. Die Kreise markieren die Amortisation. Bei den drei Szenarien zählt der letzte Ausgleich nach möglichen Ersatzkäufen.</p>
 <div id="balanceCards" role="group" aria-label="Kurven auswählen"></div>
 <svg id="balancePlot" role="img" aria-label="Saldo in Euro nach Betriebsjahren für Grundrechnung und drei Szenarien. Werte über den Jahresregler abrufen."></svg>
 <label for="balanceYear">Betriebsjahre <output id="balanceTime" for="balanceYear"></output></label>
 <input id="balanceYear" type="range" min="0" max="20" value="20" step="1" aria-label="Betriebsjahr im Kostenvergleich">
 <p class="hint">Wähle ein Jahr im Diagramm oder am Regler. Die Szenarien berücksichtigen Förderung, Alterung und Ersatz sowie die Annahmen aus „Datenqualität &amp; Szenarien“. ${totals.grant?'Der Abstand der beiden Grundrechnungen entspricht deinem Zuschuss von '+fmt(totals.grant)+'.':'Ohne eingetragene Förderung sind die beiden Grundrechnungen deckungsgleich. <a href="#wirt">Zuschuss eintragen →</a>'} ${life!==20?'Das Diagramm rechnet für 20 Jahre mit denselben Annahmen. Die übrige Bilanz nutzt deine gewählten '+life+' Jahre.':''}</p>
 </div>
 <div class="costRows">${summary.map(([l,v])=>'<div class="row"><span>'+l+'</span><b>'+fmt(v)+'</b></div>').join('')}</div>
 <details class="as"><summary>Jährlicher Saldo nach Investition</summary>${path.map((v,i)=>'<div class="row"><span>Jahr '+(i+1)+'</span><b>'+fmt(v)+'</b></div>').join('')}</details>
 <p class="hint">Der separate Stromkostenvergleich bezieht sich auf dieselben Verbraucher ohne PV und Speicher.</p>
 <a href="#wirt">Preise, Einbau und Förderungen anpassen →</a>`
 $('#annualGain').innerHTML='<h3>'+(gain<0?'Mehrkosten':'Ersparnis')+' im ersten Jahr</h3><strong>'+fmt(Math.abs(gain))+'</strong><p>'+(build?'Referenzhaus ':'Bisher ')+fmt(prior)+' · Mit deiner Anlage '+fmt(annual)+'</p><p>'+decision+'</p><p>Vergleich der jährlichen Betriebskosten einschließlich Wartung'+(focus?' und HEMS-Gebühren':'')+'. Die Investition und Förderungen findest du am Ende der Ergebnisse.</p>'
 if(build){
  $('#annualGain').insertAdjacentHTML('beforeend','<p>'+assumption+'</p>')
 }
 return {reference,ceiling,decision,compare,gain,annual,prior,powerDiff,balance:path.at(-1),region,funding,items,totals,summary,assumption,beyond,notes,term:term(pay),without:term(raw),titles,keys}
}

