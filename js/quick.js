 // Run the synchronous engine against a detached form. Never save a preview as a project.
 function simulatePreview(values,evaluate=investmentAdvice){
  const copy=$('#form').cloneNode(true)
  const saved={hh,wp,ev,pk,tot,gridRates,regionCache}
  try{
   calculationRoot=copy
   $$('.roof').slice(1).forEach(el=>el.remove())
   for(const el of $$('input[id],select[id]')){
    if(!Object.hasOwn(values,el.id))continue
    if(el.type==='checkbox')el.checked=values[el.id]
    else el.value=values[el.id]
   }
   for(const chip of $$('#chg .chip'))chip.setAttribute('aria-pressed',String(chip.textContent===values.chargeChoice))
   for(const id of ['weatherBadge','weatherInfo'])if(!$('#'+id)){
    const label=document.createElement('span');label.id=id;copy.append(label)
   }
   gridRates=new Float64Array(H)
   build()
   const price=nv('preis'),fit=nv('fit')/100,base=nv('grund')
   const cost=r=>r.grid*price+base-r.paid*fit
   return evaluate({cost,life:nv('life'),fit,price,dynamic:false,extra:0},true)
  }finally{
   calculationRoot=document
   ;({hh,wp,ev,pk,tot,gridRates,regionCache}=saved)
  }
 }
;(()=>{
 const form=$('#quickForm'),answer=$('#quickAnswer'),city=$('#quickCity')
 const goal=$('#quickGoal')
 goal.innerHTML=$('#investGoal').innerHTML
 for(const [toggle,field] of [['Hp','Heat'],['Ev','Km']]){
  const update=()=>{$('#quick'+field+'Box').hidden=$('#quick'+field).disabled=!$('#quick'+toggle).checked}
  $('#quick'+toggle).onchange=update
  update()
 }
 const towns=new Map()
 let entries
 const normalize=s=>s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 window.rebuildCities=()=>{
 towns.clear()
 for(const area of window.municipalAreas||[]){
  const [w,s,e,n,id,name,state]=area
  const key=name+' · '+state+' · '+id
  const prior=towns.get(key)
  if(!prior||(e-w)*(n-s)>(prior[2]-prior[0])*(prior[3]-prior[1]))towns.set(key,area)
 }
 entries=[...towns].map(([key,area])=>({key,area,search:normalize(area[5])}))
 }
 rebuildCities()
 city.oninput=()=>{
  city.setCustomValidity('')
  const q=normalize(city.value)
  const list=q?entries.filter(x=>x.search.startsWith(q)).sort((a,b)=>a.search.length-b.search.length).slice(0,24):[]
  $('#quickCities').replaceChildren(...list.map(x=>new Option(x.key,x.key)))
 }
 function locationEstimate(){
  if(!city.value.trim())return {lat:blankProject.lat,lng:blankProject.lng}
  const exact=entries.filter(x=>x.search===normalize(city.value))
  const area=towns.get(city.value)|| (exact.length===1&&exact[0].area)
  if(area){
   // Find a representative interior point, even when the box centre lies outside.
   const [w,s,e,n,id]=area
   for(const count of [1,5,15,35]){
    const points=[]
    for(let i=0;i<count;i++)for(let j=0;j<count;j++){
     const x=(i+.5)/count,y=(j+.5)/count
     points.push({lng:+(w+x*(e-w)).toFixed(4),lat:+(s+y*(n-s)).toFixed(4),distance:(x-.5)**2+(y-.5)**2})
    }
    for(const {lat,lng} of points.sort((a,b)=>a.distance-b.distance)){
     if(grantMunicipality(lat,lng)?.id===id)return {lat,lng}
    }
   }
  }
  city.setCustomValidity('Bitte eine Gemeinde aus der Liste auswählen oder das Feld leer lassen.')
  city.reportValidity()
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const point=locationEstimate()
  if(!point)return
  const roof=nv('quickRoof')
  const values={...blankProject,...point,kwh:nv('quickKwh'),ru1:roof,rf1:Math.max(roof,10),maxkwp:Math.min(50,Math.ceil(roof*.21)),
   investLimit:nv('quickBudget'),investGoal:goal.value,hasHp:$('#quickHp').checked,hasWb:$('#quickEv').checked,
   heat:$('#quickHeat').disabled?blankProject.heat:nv('quickHeat'),km:$('#quickKm').disabled?blankProject.km:nv('quickKm')}
  let result
  try{result=simulatePreview(values)}catch(error){
   console.error(error)
   $('#quickError').textContent='Der Schnellcheck konnte nicht berechnet werden. Bitte lade die Seite neu.'
   return
  }
  $('#quickError').textContent=''
  const w=result.winner
  const row=(name,value)=>'<div><dt>'+name+'</dt><dd>'+value+'</dd></div>'
  const locationLabel=city.value.trim()?grantMunicipality(+point.lat,+point.lng).name:'Beispielstandort Mitteldeutschland'
  answer.innerHTML=`<div class="eyebrow">DEINE ERSTE EMPFEHLUNG</div>
   <h3>${esc(result.summary)}</h3>
   <p>${esc(locationLabel)} · ${esc(result.title)} · ${result.count} Varianten im Budget</p>
   ${w?`<dl>${row('Eigenanteil',hMoney(w.net))}${row('Angenommene Zuschüsse',hMoney(w.grant))}${row('Ersparnis im ersten Jahr',hMoney(w.gain))}${row('Amortisation',Number.isFinite(w.pay)?hNum(w.pay)+' Jahre':'Über 20 Jahre')}${row('Saldo nach 20 Jahren',hMoney(w.balance))}${row('Autarkie',hNum(w.aut*100)+' %')}${row('Saldo im Preisstresstest',hMoney(w.stress))}</dl>`:'<p>'+result.message+'</p>'}
   <p>Orientierungswerte mit Beispielkosten. Bei Übernahme startest du einen neuen Entwurf mit deinen Angaben. Nur empfohlene Anschaffungen werden aktiviert. Gespeicherte Projekte bleiben erhalten.</p>
   <button id="quickTransfer" type="button" class="pill">In Detailplanung übernehmen →</button>
   <button id="quickEdit" type="button" class="quickEdit">← Angaben ändern</button>`
  form.hidden=true;answer.hidden=false;answer.focus({preventScroll:true});answer.scrollIntoView({block:'nearest'})
  $('#quickEdit').onclick=()=>{answer.hidden=true;form.hidden=false;$('#quickKwh').focus()}
  $('#quickTransfer').onclick=()=>{
   const before=captureInputs(),name=$('#vName').value
   $('#vName').value=''
   const next={...values,sources:JSON.stringify({kwh:"Schnellcheck"}),hasHp:!!w?.pump,hasWb:!!w?.wall,kwp:w?.k||0,cap:w?.c||0,useHems:!!w?.offer}
   if(w?.offer)next.hemChoice=w.offer.name
   restoreInputs(next);save()
   $('#draftMessage').textContent='Schnellcheck übernommen. Prüfe die Beispielwerte und den Standort.'
   $('#quickNotice').hidden=false
   $('#quickUndo').onclick=()=>{restoreInputs(before);$('#vName').value=name;save();$('#quickNotice').hidden=true;location.hash='standort'}
   answer.hidden=true;form.hidden=false
   location.hash='standort'
  }
 }

})()
