/* Start-Button */
function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('on'),3200)}
let step=0
const formSteps=modules.map(m=>document.getElementById(m.id))
function invalidFields(scope){
 if(scope.contains($('#kwp'))&&!checkRoof()){
  location.hash='pv'
  toast('Bitte Dachleistung oder zusätzliche Fläche bestätigen.')
  requestAnimationFrame(()=>$('#roofLimit').scrollIntoView({block:'center'}))
  return true
 }
 const invalid=[...scope.querySelectorAll('input[data-guide][type=number]')].find(x=>!x.validity.valid)
 if(invalid){
  location.hash=invalid.closest('section').id
  for(let parent=invalid.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true
  requestAnimationFrame(()=>{invalid.focus();invalid.reportValidity()})
  return true
 }
 const mi=$('#m14').selectedIndex
 if(mi&&(scope.contains($('#nb'))||mi===3&&scope.contains($('#variable')))&&
    (missingSheet()||mi===3&&automaticSheet()&&!hasPeriods(automaticSheet()))){
  location.hash='tarife'
  toast('Preisblatt oder Zeitfenster fehlen. Bitte eigene Werte aktivieren oder ein verfügbares Modul wählen.')
  return true
 }
 const bad=Object.keys(rules).map(k=>$('#'+k)).filter(el=>el&&scope.contains(el)&&!el.disabled&&!el.closest('.hide')&&!check(el.id))
 scope.querySelectorAll('.roof').forEach(r=>{const n=r.dataset.roof;if(nv('ru'+n)>nv('rf'+n))bad.push($('#ru'+n))})
 if(scope.contains($('#hems'))&&$('#useHems').checked&&!$('#hemChoice').selectedIndex&&!managers.some((m,i)=>i!==3&&$('#consider'+i).checked)){
 toast('Bitte mindestens ein HEMS oder ein eigenes Angebot auswählen.')
 bad.push($('#hemChoice'))
 }
 if(scope.contains($('#tarife'))&&$('#variable').checked&&!tariffWindows()){
 toast('Bitte beide Tarifzeiten vollständig und ohne Überschneidung eingeben.')
 bad.push($('#hiFrom'))
 }
 if(!bad.length)return false
 const el=bad[0].id==='preis'?G('centPrice'):bad[0],id=el.closest('section').id
 if(location.hash!=='#'+id)location.hash=id
 requestAnimationFrame(()=>{for(let p=el;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true
 el.focus();el.scrollIntoView({block:'center'})})
 if(!['hiFrom','hemChoice'].includes(el.id))toast('Bitte die markierten Angaben prüfen.')
 return true
}
$('#nextStep').onclick=()=>{if(!invalidFields(formSteps[step]))advance(1)}
$('#prevStep').onclick=()=>advance(-1)
$('#form').onsubmit=e=>{e.preventDefault();(!$('#go').hidden?$('#go'):$('#nextStep')).click()}
$('#pdfTop').onclick=()=>$('#pdf').click()
$('#resultShortcut').onclick=$('#go').onclick=()=>{
 if(invalidFields($('#form')))return
 clearTimeout(tm);save()
 location.hash='ergebnis'
}
function setupChapterPicker(){
 const trigger=$('#chapterToggle'),dialog=$('#chapterDialog'),list=$('#chapterList')
 const links=$$('#nav a')
 const compact=matchMedia('(max-width:1199px)')
 const entries=[...modules.map(m=>m.nav),'Ergebnis']
 const buttons=entries.map((name,i)=>{
  const button=document.createElement('button')
  button.type='button'
  button.innerHTML='<span></span><strong>'+name+'</strong>'
  if(modules[i]?.id==='hems')button.lastChild.textContent='Energie\u00admanagement'
  button.onclick=()=>{
   dialog.close()
   if(i===step){window.scrollTo(0,0);return}
   if(i===modules.length)$('#resultShortcut').click()
   else links[i].click()
  }
  list.append(button)
  return button
 })
 trigger.onclick=()=>{
  let number=0
  buttons.forEach((button,i)=>{
   const link=links[i],mark=link?.dataset.mark||''
   const skipped=link&&i!==step&&!included(modules[i].id)
   if(link&&!skipped)number++
   const state=i===step?'Aktuell':skipped?'Optional':mark==='!'?'Prüfen':mark==='✓'?'Geprüft':''
   button.dataset.mark=mark
   if(i===step)button.setAttribute('aria-current','step')
   else button.removeAttribute('aria-current')
   button.firstChild.textContent=(skipped?'–':link?String(number).padStart(2,'0'):'Ziel')+(state?' · '+state:'')
  })
  trigger.setAttribute('aria-expanded','true')
  dialog.showModal()
  buttons[step].focus({preventScroll:true})
  buttons[step].scrollIntoView({block:'nearest'})
 }
 $('#chapterClose').onclick=()=>dialog.close()
 dialog.onclose=()=>trigger.setAttribute('aria-expanded','false')
 dialog.onclick=e=>{
  if(e.target!==dialog)return
  const r=dialog.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
 }
 const close=()=>{if(dialog.open)dialog.close()}
 compact.addEventListener('change',close)
 window.addEventListener('hashchange',close)
}
setupChapterPicker()
function showEnerSim(){
 if(!readyForPlanning&&location.hash&&location.hash!=='#standort'){
  startPlanning().then(ok=>{if(ok)showEnerSim()})
  return
 }
 const target=location.hash.slice(1)||document.body.dataset.entry||'intro',result=target==='ergebnis'
 step=result?modules.length:target==='planen'?0:modules.findIndex(m=>m.id===target)
 document.body.classList.toggle('planning',step>=0)
 if(step<0){
 const tools=$$('[data-tool]')
 if(!tools.some(el=>el.id===target)){
  const routes={ablauf:'index.html#ablauf',vorteile:'foerderungen/index.html',sektorenkopplung:'wissen/index.html#sektorenkopplung',faq:'index.html#faq'}
  location.replace(document.body.dataset.root+(Object.hasOwn(routes,target)?routes[target]:'index.html'))
  return
 }
 tools.forEach(el=>el.hidden=el.id!==target)
 window.scrollTo(0,0)
 return
 }
 positionPlanActions()
 const last=!result&&nextModule(1)===null
 formSteps.forEach((el,i)=>el.hidden=i!==step)
 $('#form').hidden=result
 $('#res').hidden=!result
 $('#nextStep').hidden=result||last
 $('#go').hidden=!last
 $('#resultShortcut').hidden=result
 $('#resultToggle').hidden=!result||!!demoScene
 $('.planActions').classList.toggle('resultMode',result&&!demoScene)
 $('.chapterAll').textContent=result&&!demoScene?'Eingaben':'Alle Kapitel'
 $('#pdfTop').hidden=$('#pdf').hidden=!result
 $('#demo').hidden=$('#reset').hidden=step!==0
 $('#prevStep').textContent=step?'← Zurück':'← Startseite'
 $('#nextStep').textContent=last||result?'Weiter':'Weiter · '+nextModule(1).nav+' →'
 $('#status').textContent=result?'Berechnung abgeschlossen':'Schritt '+(step+1)+' von '+modules.length
 $('#stepLabel').textContent=result?'DEIN ERGEBNIS':'SCHRITT '+(step+1)+' VON '+modules.length
 $('#progressFill').style.width=(result?100:100*(step+1)/modules.length)+'%'
 $('.planHead h1').textContent=result?'Dein Jahresvergleich':step===0?'Dein Energiesystem':modules[step].nav
 $('#nav').querySelectorAll('a').forEach((a,i)=>{
 if(i===step){a.setAttribute('aria-current','step');a.scrollIntoView({block:'nearest',inline:'nearest'})}
 else a.removeAttribute('aria-current')
 })
 guideStep(result)
 if(result){if(invalidFields($('#form')))return;run()
 showInsights(snapshot)
 renderScene(snapshot)
 }
 if(step===0)redraw();syncHems()
 syncRates()
 window.scrollTo(0,0)
}
// The navigation wraps on narrow screens and scrolls away in short landscape views.
function positionPlanActions(){
 const header=$('body > header')
 if(!header)return
 const style=getComputedStyle(header)
 const offset=style.position==='sticky'?header.offsetHeight+(parseFloat(style.top)||0):0
 const root=document.documentElement.style
 root.setProperty('--plan-offset',offset+'px')
 root.setProperty('--actions-height',$('.planActions').offsetHeight+'px')
}
const planSizes=new ResizeObserver(positionPlanActions)
planSizes.observe($('body > header'))
planSizes.observe($('.planActions'))
window.addEventListener('resize',positionPlanActions)
window.addEventListener('hashchange',showEnerSim)
showEnerSim()
