// A fresh planning session can collect intent and budget without loading nationwide data.
// Direct links, saved drafts and transfers still initialise against the full datasets.
let readyForPlanning=false,startingPlan,locationTouched=false
function loadPlanningScript(name){
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src=document.body.dataset.root+'data/'+name+'.js'
  script.onload=resolve
  script.onerror=()=>{script.remove();reject(new Error(name))}
  document.head.append(script)
 })
}
function startPlanning(){
 if(readyForPlanning)return Promise.resolve(true)
 if(startingPlan)return startingPlan
 const notice=G('planLoad')
 notice.hidden=false
 notice.textContent='Gemeinden, Wetterprofile und Preisblätter werden geladen …'
 startingPlan=Promise.all(['operators','municipalities','price-sheets','weather-2025'].map(loadPlanningScript)).then(()=>{
  regionCache=undefined
  window.rebuildCities?.()
  if(G('addr').value&&!G('geoConsent').checked)G('addr').dispatchEvent(new Event('input'))
  window.refreshOperators?.()
  restoreRegion();applySheet();pin()
  if(locationTouched)autoOperator()
  readyForPlanning=true
  calc14a();refreshGuide();queuePreview()
  notice.hidden=true
  return true
 }).catch(e=>{
  console.error(e);readyForPlanning=false;startingPlan=null
  notice.textContent='Planungsdaten konnten nicht geladen werden. Verbindung prüfen und erneut versuchen.'
  return false
 })
 return startingPlan
}
function firstStepGuard(){
 if(readyForPlanning)return
 addGuide(G('guideMode'),'<p id="planLoad" role="status" hidden></p>','afterend')
 G('weatherSites').textContent='Wetterprofil wird nach Auswahl geladen.'
 G('grantLocation').textContent='Standort auf der Karte prüfen oder suchen.'
 const activate=()=>startPlanning()
 G('form').addEventListener('focusin',activate,{once:true})
 G('livePlan').addEventListener('click',activate,{once:true})
 G('form').addEventListener('input',activate,{once:true})
 G('form').addEventListener('pointerdown',activate,{once:true})
 document.addEventListener('click',e=>{
  if(readyForPlanning)return
  const el=e.target.closest('button,a')
  if(!el||!el.matches('.vaultOpen,#nextStep,#go,#resultShortcut,#menuProjects,#demo,#standort a[href^="#"],#nav a'))return
  e.preventDefault();e.stopImmediatePropagation()
  startPlanning().then(ok=>{if(ok)el.click()})
 },true)
 if(location.hash&&location.hash!=='#standort')startPlanning()
}
function autoOperator(){
 if(G('nb').value&&G('nb').value!==G('autoNB').value||G('manualFees').checked)return
 const names=operatorMatches(nv('lat'),nv('lng'))
 if(names.length===1||G('autoNB').value){
  changeValue('nb',names.length===1?names[0]:'')
  G('autoNB').value=G('nb').value
 }
}
readyForPlanning=document.body.dataset.entry!=='planen'
if(!readyForPlanning){
 let draft=true
 try{draft=!!localStorage.getItem('enersim.v1')}catch{}
 if(draft||location.hash||location.protocol==='file:'){
  for(const name of ['operators','municipalities','price-sheets','weather-2025']){
   document.write('<script src="../data/'+name+'.js"><\/script>')
  }
  readyForPlanning=true
 }
}
