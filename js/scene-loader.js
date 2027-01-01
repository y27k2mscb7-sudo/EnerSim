// The renderer is only needed on the results screen.
const demoScene=window.parent!==window&&location.hash==='#ergebnis'&&new URLSearchParams(location.search).get('demo')
if(demoScene)document.body.classList.add('sample')
let sceneRuntime
async function renderScene(result){
 try{
  if(!window.dwdConditions){
   try{await loadPlanningScript('conditions-2025')}catch{console.warn('Wetterdarstellung ohne Niederschlagsdaten')}
   if(snapshot!==result||location.hash!=='#ergebnis')return
   if(tot.conditions)tot.conditions=localConditions(weatherSites())
  }
  if(!window.THREE){
   $('#hStats').textContent='3D-Haus wird geladen …'
   sceneRuntime??=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src=document.body.dataset.root+'vendor/three.min.js'
    script.onload=resolve;script.onerror=reject;document.head.append(script)
   })
   await sceneRuntime
  }
  if(location.hash!=='#ergebnis'||snapshot!==result)return
  updateHouse??=createEnergyHouse(THREE)
  updateHouse(result)
  if(demoScene){
   if(demoScene==='auto'){
    $('#carScene').value='2'
    $('#carScene').onchange()
    $('[data-car="toHome"]').click()
   }
   const notify=()=>parent.postMessage({houseHeight:document.querySelector('#house3').offsetHeight+24},location.origin==='null'?'*':location.origin)
   new ResizeObserver(notify).observe($('#house3'))
   notify()
  }
 }catch(e){
  sceneRuntime=null
  console.error(e)
  $('#hStats').textContent='3D-Ansicht konnte nicht geladen werden. Bitte lade die Seite erneut.'
 }
}
