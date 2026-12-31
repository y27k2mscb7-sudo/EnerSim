/* Start-Button */
function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('on'),3200)}
function updatePayback(){
 const get=id=>document.getElementById(id);
 const money=n=>n.toLocaleString('de-DE')+' €';
 const alt=+get('altPrice').value, base=+get('yearSave').value, net=+get('netPart').value;
 const gain=base+net;
 const years=n=>(n/gain).toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1});
 get('altVal').textContent=money(alt);
 get('saveVal').textContent=money(base);
 get('netVal').textContent=money(net);
 get('payback').textContent=gain?'Mit Zuschuss nach '+years(19000-alt)+' Jahren statt nach '+years(25000-alt)+' Jahren':'Ohne jährliche Ersparnis amortisieren sich die Mehrkosten nicht.';
 get('fundDetail').textContent='Der Zuschuss von 6.000 € senkt die Mehrkosten von '+money(25000-alt)+' auf '+money(19000-alt)+'. Du sparst im Beispiel insgesamt '+money(gain)+' pro Jahr.';
}
document.querySelectorAll('#intro .example input').forEach(el=>el.addEventListener('input',updatePayback));
updatePayback();
let step=0
const formSteps=modules.map(m=>document.getElementById(m.id))
function invalidFields(scope){
 const mi=$('#m14').selectedIndex
 if(mi&&(scope.contains($('#nb'))||mi===3&&scope.contains($('#variable')))&&
    (missingSheet()||mi===3&&automaticSheet()&&!hasPeriods(automaticSheet()))){
  location.hash='netz'
  toast('Preisblatt oder Zeitfenster fehlen. Bitte eigene Werte aktivieren oder ein verfügbares Modul wählen.')
  return true
 }
 const bad=Object.keys(rules).map(k=>$('#'+k)).filter(el=>el&&scope.contains(el)&&!el.disabled&&!el.closest('.hide')&&!check(el.id))
 scope.querySelectorAll('.roof').forEach(r=>{const n=r.dataset.roof;if(nv('ru'+n)>nv('rf'+n))bad.push($('#ru'+n))})
 if(scope.contains($('#hems'))&&$('#useHems').checked&&!$('#hemChoice').selectedIndex&&![0,1,2,4].some(i=>$('#consider'+i).checked)){
 toast('Bitte mindestens ein HEMS oder ein eigenes Angebot auswählen.')
 bad.push($('#hemChoice'))
 }
 if(scope.contains($('#tarife'))&&$('#variable').checked&&!tariffWindows()){
 toast('Bitte beide Tarifzeiten vollständig und ohne Überschneidung eingeben.')
 bad.push($('#hiFrom'))
 }
 if(!bad.length)return false
 const el=bad[0],id=el.closest('section').id
 if(location.hash!=='#'+id)location.hash=id
 requestAnimationFrame(()=>{el.focus();el.scrollIntoView({block:'center'})})
 if(!['hiFrom','hemChoice'].includes(el.id))toast('Bitte die markierten Angaben prüfen.')
 return true
}
$('#nextStep').onclick=()=>{if(!invalidFields(formSteps[step]))location.hash=modules[step+1].id}
$('#prevStep').onclick=()=>location.hash=step?modules[step-1].id:'intro'
$('#form').onsubmit=e=>{e.preventDefault();(step===modules.length-1?$('#go'):$('#nextStep')).click()}
$('#pdfTop').onclick=()=>$('#pdf').click()
$('#resultShortcut').onclick=$('#go').onclick=()=>{
 if(invalidFields($('#form')))return
 clearTimeout(tm);save()
 location.hash='ergebnis'
}
function showEnerSim(){
 const target=location.hash.slice(1),result=target==='ergebnis'
 step=result?modules.length:target==='planen'?0:modules.findIndex(m=>m.id===target)
 document.body.classList.toggle('planning',step>=0)
 if(step<0){
 if(['datenimport','angebote','schnellcheck','ablauf','vorteile','sektorenkopplung','faq'].includes(target))document.getElementById(target).scrollIntoView()
 else window.scrollTo(0,0)
 return
 }
 positionPlanActions()
 const last=step===modules.length-1
 formSteps.forEach((el,i)=>el.hidden=i!==step)
 $('#form').hidden=result
 $('#res').hidden=!result
 $('#nextStep').hidden=result||last
 $('#go').hidden=!last
 $('#resultShortcut').hidden=result
 $('#pdfTop').hidden=$('#pdf').hidden=!result
 $('#demo').hidden=$('#reset').hidden=step!==0
 $('#prevStep').textContent=step?'← Zurück':'← Startseite'
 $('#nextStep').textContent=last||result?'Weiter':'Weiter · '+modules[step+1].nav+' →'
 $('#status').textContent=result?'Berechnung abgeschlossen':'Schritt '+(step+1)+' von '+modules.length
 $('#stepLabel').textContent=result?'DEIN ERGEBNIS':'SCHRITT '+(step+1)+' VON '+modules.length
 $('#progressFill').style.width=(result?100:100*(step+1)/modules.length)+'%'
 $('.planHead h1').textContent=result?'Dein Jahresvergleich':step===0?'Dein Energiesystem':modules[step].nav
 $('#nav').querySelectorAll('a').forEach((a,i)=>{
 if(i===step){a.setAttribute('aria-current','step');a.scrollIntoView({block:'nearest',inline:'nearest'})}
 else a.removeAttribute('aria-current')
 })
 if(result){if(invalidFields($('#form')))return;run()
 try{updateHouse??=createEnergyHouse(THREE);updateHouse(snapshot)}catch(e){console.error(e);$('#hStats').textContent='3D-Ansicht konnte nicht geladen werden.'}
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
