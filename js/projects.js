;(()=>{
 const dialog=$('#vault'),status=$('#vStatus'),encoder=new TextEncoder()
 let creating=false,account=null,busy=false
 const random=n=>crypto.getRandomValues(new Uint8Array(n))
 const pack=bytes=>btoa(Array.from(new Uint8Array(bytes),b=>String.fromCharCode(b)).join(''))
 const unpack=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0))
 async function unlock(password,salt){
  const source=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},source,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 }
 // Large series are stored separately. Publish the reference only after the
 // IndexedDB transaction commits, keeping the previous project readable on failure.
 async function seriesStore(action,id,record){
  const db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('enersim.series',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('records')
   req.onsuccess=()=>resolve(req.result)
   req.onerror=()=>reject(req.error)
  })
  try{
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction('records',action==='get'?'readonly':'readwrite')
    const store=tx.objectStore('records')
    const req=action==='add'?store.add(record,id):store[action](id)
    tx.oncomplete=()=>resolve(req.result)
    tx.onabort=()=>reject(tx.error||Error('Messdaten konnten nicht verarbeitet werden.'))
   })
  }finally{db.close()}
 }
 async function storeSeries(a,values){
  const id=pack(random(18)),iv=random(12)
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(a.id+'|'+id)},a.key,encoder.encode(JSON.stringify(values)))
  await seriesStore('add',id,{iv,data})
  return id
 }
 async function readSeries(a,id){
  try{
   const {iv,data}=await seriesStore('get',id)
   const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:encoder.encode(a.id+'|'+id)},a.key,data)
   return JSON.parse(new TextDecoder().decode(bytes))
  }catch{
   throw Error('Messreihen nicht verfügbar. Das Projekt wurde nicht geöffnet. Prüfe das Browserprofil und die Websitedaten.')
  }
 }
 async function discardSeries(id){
  if(id)await seriesStore('delete',id)
 }
 async function write(a,projects){
  const iv=random(12)
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(a.id)},a.key,encoder.encode(JSON.stringify(projects)))
  const raw=JSON.stringify({salt:pack(a.salt),iv:pack(iv),data:pack(data)})
  if(localStorage.getItem(a.id)!==a.raw)throw Error('Das Konto wurde in einem anderen Tab geändert. Bitte erneut anmelden.')
  localStorage.setItem(a.id,raw)
  a.raw=raw
  a.projects=projects
 }
 async function perform(task){
  if(busy)return
  busy=true
  status.textContent='Bitte warten …'
  dialog.setAttribute('aria-busy','true')
  try{await task()}catch(e){
   status.textContent=e.name==='QuotaExceededError'?'Nicht gespeichert. Der Browserspeicher ist voll.':e.message
  }finally{busy=false;dialog.removeAttribute('aria-busy')}
 }
 $('#saveMeasurements').onclick=()=>$('.vaultOpen').click()
 $$('.vaultOpen').forEach(button=>button.onclick=()=>{
  status.textContent=''
  const series=window.projectMeasurements.label()
  $('#vSeries').hidden=!series
  $('#vSeries').textContent='Mit dieser Planung werden folgende Messreihen verschlüsselt gespeichert · '+series
  $('#vSave').hidden=!series&&!document.body.classList.contains('planning')
  dialog.showModal()
 })
 $('#vClose').onclick=()=>{if(!busy)dialog.close()}
 dialog.oncancel=e=>{if(busy)e.preventDefault()}
 dialog.onclose=()=>$('#vLogin').reset()
 $('#vMode').onclick=()=>{
  if(busy)return
  creating=!creating
  $('#vSubmit').textContent=creating?'Konto anlegen':'Anmelden'
  $('#vMode').textContent=creating?'Zur Anmeldung':'Konto anlegen'
  $('#vRepeatBox').hidden=!creating
  $('#vRepeat').required=creating
  $('#vPass').autocomplete=creating?'new-password':'current-password'
  status.textContent=''
 }
 $('#vLogin').onsubmit=e=>{
  e.preventDefault()
  perform(async()=>{
   if(!crypto.subtle)throw Error('Bitte Energy Simulation Tool über HTTPS öffnen.')
   const user=$('#vUser').value.trim().normalize('NFC'),password=$('#vPass').value
   if(!user||password.length<12)throw Error('Benutzername und mindestens 12 Zeichen für das Passwort eingeben.')
   if(creating&&password!==$('#vRepeat').value)throw Error('Die Passwörter stimmen nicht überein.')
   const id='enersim.vault.1.'+user.toLowerCase(),raw=localStorage.getItem(id)
   if(creating&&raw!==null)throw Error('Dieser Name ist bereits vergeben.')
   const record=raw?JSON.parse(raw):null,salt=record?unpack(record.salt):random(16)
   const a={id,raw,salt,key:await unlock(password,salt)}
   if(creating)await write(a,[])
   else{
    try{
     const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:unpack(record.iv),additionalData:encoder.encode(id)},a.key,unpack(record.data))
     a.projects=JSON.parse(new TextDecoder().decode(bytes))
    }catch{throw Error('Konto oder Passwort ungültig.')}
   }
   clearTimeout(tm)
   signedIn=true
   account=a
   $('#vLogin').reset()
   $('#vLogin').hidden=true
   $('#vPanel').hidden=false
   $('#vWelcome').textContent=user
   $$('.vaultOpen').forEach(b=>b.textContent='Meine Projekte · '+user)
   render()
   status.textContent=creating?'Konto angelegt.':'Angemeldet.'
  })
 }
 $('#vLogout').onclick=()=>{
  if(!busy&&confirm('Abmelden? Ungespeicherte Änderungen gehen verloren.'))location.reload()
 }
 window.addEventListener('pageshow',e=>{if(e.persisted&&signedIn)location.reload()})
 function metrics(){
  const {kwp,cap,r,budget,ct}=snapshot
  return [kwp+' kWp',cap+' kWh',n0(r.pv)+' kWh',n0(r.L)+' kWh',n0(r.grid)+' kWh',
   n0(100*r.self/(r.L||1))+' %',r.pv?n0(100*r.self/r.pv)+' %':'–',
   eur(budget.totals.net),eur(ct),eur(budget.summary.at(-3)[1]),eur(budget.summary.at(-2)[1]),budget.term,tot.weather]
 }
 function compare(){
  const list=$$('#vList input:checked').map(el=>account.projects[+el.value])
  const labels=['PV','Speicher','PV-Ertrag/Jahr','Verbrauch/Jahr','Netzbezug/Jahr','Autarkie','Eigenverbrauch','Investition nach Förderung','Stromkosten/Jahr','Betriebskosten im 1. Jahr','Ersparnis im 1. Jahr','Amortisation','Wetterprofil']
  $('#vCompare').innerHTML=list.length<2?'':'<p>Gespeicherte Ergebnisse · Beträge nach den Annahmen des jeweiligen Projekts</p><table><tr><th>Vergleich</th>'+list.map(p=>'<th>'+esc(p.name)+'</th>').join('')+'</tr>'+labels.map((label,i)=>'<tr class="'+(i===10?'gain':'')+'"><th>'+label+'</th>'+list.map(p=>'<td>'+esc(String(p.values[i]??'Synthetisches Wetter'))+'</td>').join('')+'</tr>').join('')+'</table>'
 }
 function render(){
  const list=account.projects
  $('#vList').innerHTML=(list.length?'<p>Für den Vergleich mindestens zwei Projekte markieren.</p>':'<p>Noch keine Projekte gespeichert.</p>')+
   list.map((p,i)=>'<div class="vrow entry"><label><input type="checkbox" value="'+i+'" '+(i<2?'checked':'')+'>'+esc(p.name)+'<small>'+new Date(p.time).toLocaleDateString('de-DE')+' · '+esc(p.values[0])+' · '+esc(p.values[1])+(p.series?' · Messdaten · '+esc(p.seriesLabel):'')+'</small></label><button data-open="'+i+'">Öffnen</button><button data-remove="'+i+'">Löschen</button></div>').join('')+
   '<a href="#planen" id="vPlan">Zum Rechner →</a>'
  $('#vPlan').onclick=()=>dialog.close()
  compare()
 }
 $('#vList').onchange=compare
 $('#vList').onclick=e=>{
  if(busy)return
  const {open,remove}=e.target.dataset
  if(open!==undefined){
   const p=account.projects[+open]
   if(!confirm('„'+p.name+'“ öffnen und die aktuellen Eingaben ersetzen?'))return
   perform(async()=>{
    const saved=p.series?await readSeries(account,p.series):null
    $('#quickNotice').hidden=true
    restoreInputs(p.inputs)
    if(saved)window.projectMeasurements.restore(saved)
    $('#vName').value=p.name
    dialog.close()
    if(location.hash==='#ergebnis')showEnerSim()
    else location.hash='ergebnis'
   })
  }
  if(remove!==undefined&&confirm('„'+account.projects[+remove].name+'“ endgültig löschen?'))perform(async()=>{
   const old=account.projects[+remove]
   await write(account,account.projects.filter((_,i)=>i!==+remove))
   render()
   await discardSeries(old.series)
   status.textContent='Projekt gelöscht.'
  })
 }
 $('#vSave').onsubmit=e=>{
  e.preventDefault()
  perform(async()=>{
   const name=$('#vName').value.trim()
   if(!name)throw Error('Bitte einen Projektnamen eingeben.')
   const old=account.projects.find(p=>p.name.toLowerCase()===name.toLowerCase())
   const rest=account.projects.filter(p=>p!==old)
   const saved=window.projectMeasurements.capture()
   if(old&&!confirm('„'+name+'“ aktualisieren? '+(old.series?(saved?'Die gespeicherten Messreihen werden ersetzt. ':'Die gespeicherten Messreihen werden entfernt. '):'')+'Für eine Variante einen neuen Namen eingeben.')){status.textContent='';return}
   if(invalidFields($('#form'))){dialog.close();return}
   run()
   if(location.hash==='#ergebnis'){showInsights(snapshot);renderScene(snapshot)}
   const p={name,time:Date.now(),inputs:captureInputs(),values:metrics()}
   if(saved){
    p.seriesLabel=window.projectMeasurements.label()
    p.series=await storeSeries(account,saved)
   }
   try{await write(account,[p,...rest])}
   catch(e){await discardSeries(p.series);throw e}
   render()
   await discardSeries(old?.series)
   status.textContent=(saved?'Mit Messreihen gespeichert. ':'Gespeichert. ')+'Für eine Variante einen neuen Namen wählen.'
  })
 }
})()
